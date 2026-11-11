/**
 * dsh-vibe-studio — 界面示意图书稿存储（host Model 层，R-37 / 提案 0037 A2）
 *
 * 项目内存储域：<项目根>/.vibe-studio/sketch/<kebab-id>.json（每草图一文件，随项目走、可进 git）。
 *
 * 纪律：
 *  - **只存不解释文档语义**：host 不校验 role / 布局 / 动作 / 数据契约字段，那些规则在 client 的
 *    model/sketch-contract.js（INV-1 的 host 半边）；这里只看 envelope（format / name / screens 数组）
 *    与体积 / 元素数上限，落盘内容逐字节等于 `JSON.stringify(document, null, 2) + '\n'`（可 git diff）。
 *  - 读面（列表 / 读单条）**零写入**：缺目录 = 空清单，绝不 mkdir、不刷新 mtime；坏 JSON / 坏结构只给
 *    invalid 标记，不整页失败（INV-3）。
 *  - 写面只在用户点「保存」后发生（INV-5 例外，仅 `.vibe-studio/sketch/**`）：目录 / 目标文件是符号链接
 *    一律拒绝（不写穿）；临时文件 + rename 原子写；baseDigest 与磁盘协议摘要不一致 → SKETCH_STALE，
 *    不自动覆盖（对齐 PLAN_STALE / TASK_REVISION_CONFLICT 口径）。
 *  - 上限：单文件 ≤ 512 KB、项目内草图 ≤ 50 份、单草图元素 ≤ 500 个；超限抛 SKETCH_TOO_LARGE，不截断静默写坏。
 *  - 可预期失败一律 modelError(code, message)；message 面向用户、不含宿主绝对路径。
 */
import { createHash } from 'node:crypto'
import { lstat, mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { modelError } from '../../../kernel/errors.js'
import { assertAbsolutePath } from '../../../kernel/paths.js'

/** 项目内数据目录（与 status.json / modules.json / mcp.json 同层）。 */
export const SKETCH_DIR = '.vibe-studio'

/** 草图子目录（唯一允许写入的项目内路径，INV-5 例外）。 */
export const SKETCH_SUBDIR = 'sketch'

/**
 * 冻结的文档格式标识（v0.34.1 起 `ui-sketch/v3`，与 client 的 model/sketch-contract.js 同值）；
 * 只做 envelope 校验，不校验语义字段。旧 `ui-sketch/v1` / `v2` 文档写面直接拒绝（「直接升级、
 * 旧版本不做兼容」），读面仍原样返回、由 client 报「旧格式不再支持」。
 * 两侧常量必须同变更：只升一侧 = 每次保存都 400（v0.32.1 就是这么坏的）。
 */
export const SKETCH_FORMAT = 'ui-sketch/v3'

/** 单文件上限：512 KB（序列化后的字节数）。 */
export const MAX_BYTES = 512 * 1024

/** 项目内草图份数上限。 */
export const MAX_SKETCHES = 50

/** 单草图元素数上限（对 screens[i].root 递归数 children）。 */
export const MAX_ELEMENTS = 500

/** 草图 id 契约：小写 kebab-case，防路径穿越（不接受 `/`、`..`），最长 64。 */
export const SKETCH_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/

/** 草图 id 长度上限（含）。 */
export const MAX_ID_LENGTH = 64

/** 「root 缺失」占位：契约规定 root 缺失计 1 个元素。 */
const MISSING = Object.freeze({ missing: true })

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isEnoent(error) {
  return error !== null && typeof error === 'object' && error.code === 'ENOENT'
}

/** 文件字节的 sha256（hex）：读侧 = 磁盘字节，写侧 = 写入字节，同一份实现（INV-1）。 */
export function digestOf(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

/** 草图目录绝对路径。 */
export function sketchesDirOf(projectRoot) {
  return join(projectRoot, SKETCH_DIR, SKETCH_SUBDIR)
}

/**
 * 草图文件绝对路径。id 在这里再校验一次（防止外部调用绕开 operation 层拼出越界路径）。
 * @param {string} projectRoot
 * @param {string} id
 */
export function sketchPathOf(projectRoot, id) {
  return join(sketchesDirOf(projectRoot), assertSketchId(id) + '.json')
}

/**
 * id 入参校验（错误码 INVALID_INPUT：这是请求参数形状问题，不是文档契约问题）。
 * @param {unknown} value
 * @returns {string} 归一化后的 id
 */
export function assertSketchId(value) {
  const id = typeof value === 'string' ? value : ''
  if (id === '') throw modelError('INVALID_INPUT', '缺少草图 id。')
  if (id.length > MAX_ID_LENGTH || !SKETCH_ID_PATTERN.test(id)) {
    throw modelError('INVALID_INPUT', '草图 id 必须是小写 kebab-case（小写字母 / 数字 / 短横线，最长 64）。')
  }
  return id
}

/**
 * projectPath 校验：绝对路径、存在且是目录（码与文案对齐既有 projects 口径）。
 * @param {unknown} value
 * @returns {Promise<string>} resolve 后的项目根
 */
export async function assertProjectRoot(value) {
  const target = assertAbsolutePath(value, 'projectPath')
  let info
  try {
    info = await stat(target)
  } catch {
    throw modelError('NOT_FOUND', '目标目录不存在。')
  }
  if (!info.isDirectory()) throw modelError('NOT_A_PROJECT', '目标不是目录。')
  return target
}

/**
 * 读侧文档归一（host 只看 envelope，不解释语义）：
 * 不是对象 / 没有 format / screens 不是数组 → invalid；否则原样返回 document。
 * @param {string} text 文件文本
 * @returns {{ ok: true, document: Record<string, any> } | { ok: false, message: string }}
 */
export function inspectReadableDocument(text) {
  let raw
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, message: '草图不是合法 JSON。' }
  }
  if (!isRecord(raw)) return { ok: false, message: '草图内容不是 JSON 对象。' }
  if (typeof raw.format !== 'string' || raw.format.trim() === '') {
    return { ok: false, message: '草图缺少 format 字段。' }
  }
  if (!Array.isArray(raw.screens)) return { ok: false, message: '草图 screens 不是数组。' }
  return { ok: true, document: raw }
}

/** 列表摘要：title + 画面数（invalid 时由调用方给空值）。 */
function summaryOf(document) {
  return {
    title: typeof document.title === 'string' ? document.title : '',
    screens: Array.isArray(document.screens) ? document.screens.length : 0,
  }
}

/**
 * 元素数：对每个 screens[i].root 递归数节点（只认 `children` 数组，不认 role、不猜其他字段）。
 * screens[i] 不是对象或 root 缺失计 1；超过上限即提前返回（防御超大文档的无效遍历）。
 * @param {unknown[]} screens
 * @returns {number}
 */
export function countElements(screens) {
  const stack = []
  for (const screen of Array.isArray(screens) ? screens : []) {
    stack.push(isRecord(screen) && screen.root !== undefined ? screen.root : MISSING)
  }
  let count = 0
  while (stack.length > 0) {
    const node = stack.pop()
    count += 1
    if (count > MAX_ELEMENTS) return count
    if (node === MISSING || node === null || typeof node !== 'object') continue
    const children = Array.isArray(node.children) ? node.children : []
    for (const child of children) stack.push(child)
  }
  return count
}

/**
 * 保存前的 envelope 校验 + 序列化（**不校验文档语义字段**）。
 * 顺序即契约：document 形状 → format → name → screens → 体积 → 元素数。
 * @param {string} id 已校验的草图 id
 * @param {unknown} document 请求里的文档
 * @returns {string} 固定格式的落盘文本
 */
export function serializeSavableDocument(id, document) {
  if (!isRecord(document)) throw modelError('SKETCH_INVALID', 'document 必须是 JSON 对象。')
  if (document.format !== SKETCH_FORMAT) {
    throw modelError('SKETCH_INVALID', '草图 format 必须是 ' + SKETCH_FORMAT + '。')
  }
  const name = typeof document.name === 'string' ? document.name : ''
  if (!SKETCH_ID_PATTERN.test(name) || name.length > MAX_ID_LENGTH || name !== id) {
    throw modelError('SKETCH_INVALID', '草图 name 必须与 id 一致，且为小写 kebab-case（最长 64）。')
  }
  if (!Array.isArray(document.screens) || document.screens.length === 0) {
    throw modelError('SKETCH_INVALID', '草图 screens 必须是非空数组。')
  }
  let text
  try {
    text = JSON.stringify(document, null, 2) + '\n'
  } catch {
    throw modelError('SKETCH_INVALID', '草图无法序列化为 JSON（可能包含循环引用）。')
  }
  if (Buffer.byteLength(text, 'utf8') > MAX_BYTES) {
    throw modelError('SKETCH_TOO_LARGE', '草图超过单文件上限（512 KB）；请精简后再保存。')
  }
  if (countElements(document.screens) > MAX_ELEMENTS) {
    throw modelError('SKETCH_TOO_LARGE', '草图元素数超过上限（500 个）；请精简后再保存。')
  }
  return text
}

/**
 * 列表（只读，零写入）：缺目录 → 空清单；坏文件 → invalid: true，不影响其余条目。
 * @param {string} projectRoot
 * @returns {Promise<{ sketches: Array<{ id: string, title: string, screens: number, updatedAt: string, digest: string, invalid: boolean }> }>}
 */
export async function listSketches(projectRoot) {
  const dir = sketchesDirOf(projectRoot)
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    // 缺目录 = 空清单；目录不可读同样按空清单降级（读面没有错误通道，不能整页失败）。
    return { sketches: [] }
  }
  const rows = []
  for (const entry of entries) {
    if (!entry.isFile() || entry.name.startsWith('.') || !entry.name.endsWith('.json')) continue
    const id = entry.name.slice(0, -'.json'.length)
    if (id.length > MAX_ID_LENGTH || !SKETCH_ID_PATTERN.test(id)) continue
    const file = join(dir, entry.name)
    let bytes
    let info
    try {
      bytes = await readFile(file)
      info = await stat(file)
    } catch {
      // 单个文件读失败只跳过它，不影响清单其余条目。
      continue
    }
    const digest = digestOf(bytes)
    const inspected = inspectReadableDocument(bytes.toString('utf8'))
    const summary = inspected.ok ? summaryOf(inspected.document) : { title: '', screens: 0 }
    rows.push({
      id,
      title: summary.title,
      screens: summary.screens,
      updatedAt: info.mtime.toISOString(),
      digest,
      invalid: inspected.ok !== true,
    })
  }
  rows.sort((left, right) => (left.updatedAt === right.updatedAt
    ? left.id.localeCompare(right.id)
    : (left.updatedAt < right.updatedAt ? 1 : -1)))
  return { sketches: rows.slice(0, MAX_SKETCHES) }
}

/**
 * 读单条（只读，零写入）：
 *  - 文件不存在 → NOT_FOUND；
 *  - 坏 JSON / 坏结构 → 仍成功返回，document=null + invalid（不抛，不整页失败）；
 *  - 正常 → document + 文件字节 digest + mtime ISO。
 * @param {string} projectRoot
 * @param {string} id
 * @returns {Promise<{ document: Record<string, any> | null, digest: string, updatedAt: string, invalid?: { code: string, message: string } }>}
 */
export async function readSketch(projectRoot, id) {
  const file = sketchPathOf(projectRoot, id)
  let bytes
  let info
  try {
    bytes = await readFile(file)
    info = await stat(file)
  } catch (error) {
    if (isEnoent(error)) throw modelError('NOT_FOUND', '该草图不存在。')
    throw modelError('INVALID_INPUT', '读取草图文件失败；请检查文件权限。')
  }
  const digest = digestOf(bytes)
  const updatedAt = info.mtime.toISOString()
  const inspected = inspectReadableDocument(bytes.toString('utf8'))
  if (!inspected.ok) {
    return {
      document: null,
      digest,
      updatedAt,
      invalid: { code: 'SKETCH_INVALID', message: inspected.message },
    }
  }
  return { document: inspected.document, digest, updatedAt }
}

/**
 * 写面目录链检查：`.vibe-studio` 与 `sketch` 都必须是真目录（符号链接拒绝，不写穿）。
 * 上层不存在直接按 missing 返回（mkdir -p 会一次建出两级）。
 * @param {string} projectRoot
 * @returns {Promise<'missing' | 'ready'>}
 */
async function inspectWritableDir(projectRoot) {
  const vibeDir = join(projectRoot, SKETCH_DIR)
  const dir = sketchesDirOf(projectRoot)
  for (const candidate of [vibeDir, dir]) {
    try {
      const info = await lstat(candidate)
      if (info.isSymbolicLink()) {
        throw modelError('INVALID_INPUT', '项目数据目录是符号链接：拒绝写入（避免写穿链接）。')
      }
      if (!info.isDirectory()) {
        throw modelError('INVALID_INPUT', '项目数据路径不是目录：无法写入草图。')
      }
    } catch (error) {
      // 上层不存在：下层不可能先存在，直接按 missing。
      if (isEnoent(error)) return 'missing'
      throw error
    }
  }
  return 'ready'
}

/** 目标文件当前状态：不存在 / 普通文件字节；符号链接与非普通文件一律拒绝覆盖。 */
async function currentTargetOf(file) {
  let info
  try {
    info = await lstat(file)
  } catch (error) {
    if (isEnoent(error)) return { exists: false, bytes: null }
    throw modelError('INVALID_INPUT', '检查草图文件失败；请检查文件权限。')
  }
  if (info.isSymbolicLink()) {
    throw modelError('INVALID_INPUT', '草图文件是符号链接：拒绝写入（避免写穿链接）。')
  }
  if (!info.isFile()) {
    throw modelError('INVALID_INPUT', '草图路径不是普通文件：拒绝覆盖。')
  }
  try {
    return { exists: true, bytes: await readFile(file) }
  } catch {
    throw modelError('INVALID_INPUT', '读取草图文件失败；请检查文件权限。')
  }
}

/** 目录内已有草图份数（只数普通 `*.json`，跳过隐藏文件；读不到按 0 计）。 */
async function countSketchFiles(dir) {
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return 0
  }
  let count = 0
  for (const entry of entries) {
    if (!entry.isFile() || entry.name.startsWith('.') || !entry.name.endsWith('.json')) continue
    count += 1
    if (count >= MAX_SKETCHES) return count
  }
  return count
}

/**
 * 保存（仅用户点「保存」后调用，INV-5 例外）：
 *  - envelope 校验（400 SKETCH_INVALID / SKETCH_TOO_LARGE）→ baseDigest 形状；
 *  - 磁盘协议摘要 != baseDigest → 409 SKETCH_STALE（不自动覆盖）；
 *  - 新建时检查 50 份上限；目录 / 目标文件符号链接拒绝；
 *  - 同目录临时文件 + rename 原子写，失败清理临时文件。
 * @param {string} projectRoot 已解析的项目根
 * @param {string} id 已校验的草图 id
 * @param {unknown} document 待保存文档
 * @param {unknown} baseDigest 打开时读到的 sha256；'' 表示「期望文件不存在」
 * @returns {Promise<{ id: string, digest: string, updatedAt: string }>}
 */
export async function saveSketch(projectRoot, id, document, baseDigest) {
  // 先做纯内存校验：非法 envelope / 超限不碰磁盘（测试断言「磁盘无文件」）。
  const text = serializeSavableDocument(id, document)
  if (typeof baseDigest !== 'string') {
    throw modelError('INVALID_INPUT', 'baseDigest 必须是字符串（新建时传空串）。')
  }
  const dir = sketchesDirOf(projectRoot)
  const file = sketchPathOf(projectRoot, id)
  const dirState = await inspectWritableDir(projectRoot)
  const current = dirState === 'missing' ? { exists: false, bytes: null } : await currentTargetOf(file)
  const currentDigest = current.exists ? digestOf(current.bytes) : ''
  if (currentDigest !== baseDigest) {
    throw modelError('SKETCH_STALE', 'AI 已更新该草图；请重新载入后再保存（不会自动覆盖磁盘内容）。')
  }
  if (!current.exists && (await countSketchFiles(dir)) >= MAX_SKETCHES) {
    throw modelError('SKETCH_TOO_LARGE', '项目内草图已达上限（' + String(MAX_SKETCHES) + ' 份）；请先删除不用的草图。')
  }
  if (dirState === 'missing') {
    try {
      await mkdir(dir, { recursive: true })
    } catch {
      throw modelError('INVALID_INPUT', '创建草图目录失败；请检查项目目录权限。')
    }
  }
  const bytes = Buffer.from(text, 'utf8')
  const temp = join(dir, '.' + id + '.json.tmp-' + String(process.pid) + '-' + String(Date.now()))
  try {
    await writeFile(temp, bytes)
    await rename(temp, file)
  } catch {
    try {
      await rm(temp)
    } catch {
      /* 清理失败不影响结论 */
    }
    throw modelError('INVALID_INPUT', '写入草图失败；请检查项目目录权限。')
  }
  // updatedAt 与读面同源：取写入后的文件 mtime（拿不到才退化为当前时间）。
  let info
  try {
    info = await stat(file)
  } catch {
    info = null
  }
  const updatedAt = info === null ? new Date().toISOString() : info.mtime.toISOString()
  return { id, digest: digestOf(bytes), updatedAt }
}
