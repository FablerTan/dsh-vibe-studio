/**
 * dsh-vibe-studio — 界面页面 + 旁注存储（host Model 层，R-59 / 提案 0055 路径 A）
 *
 * 项目内存储域：`<项目根>/.vibe-studio/sketch/`（沿用既有目录，旧 `ui-sketch/*.json` 不读不删）：
 *   <kebab>.html                 真源：AI / 用户写的单文件 HTML，插件**只读**
 *   <kebab>.annotations.json    旁注：用户在面板里写的提示词 / 占位，**只有用户点保存时写**
 *   <kebab>.notes.json          设计说明（R-99 / 提案 0098）：AI / 用户写的只读说明，插件只读渲染
 *   <kebab>.size.json           页面像素尺寸（R-101 / 提案 0100）：插件只在用户点应用 / 恢复默认时写
 *
 * 纪律：
 *  - **只存不解释语义**：host 只看 envelope（HTML 里有没有 <html、旁注 format / page / items 形状）
 *    与体积 / 条数上限；元素树、规范问题、悬空判定都在 client（INV-1 的 host 半边）。
 *  - 读面（列表 / 单页 / 旁注）**零写入**：缺目录 = 空清单，绝不 mkdir、不刷新 mtime。
 *  - 写面只在用户点「保存」后发生（INV-5 例外：`.annotations.json` 与 `.size.json`）：
 *    `.html` / `index.json` / notes 永不写；目录 / 目标文件是符号链接一律拒绝；临时文件 + rename 原子写。
 *  - 删除是 R-76（v0.60.0）新增的**第二个收窄例外**：用户两次点击后，删 `<id>.html` 与同名旁注，
 *    带 `htmlDigest` 乐观并发校验（清单变了就 SKETCH_STALE），不递归、不跟随符号链接。
 *  - 两个 digest 是并发协议：`baseHtmlDigest` 对不上 → SKETCH_STALE（页面被 AI 改过）；
 *    `baseAnnotationsDigest` 对不上 → SKETCH_ANNOTATIONS_STALE（旁注被别的窗口 / AI 改过）。
 *  - 可预期失败一律 modelError(code, message)；message 面向用户、不含宿主绝对路径。
 */
import { createHash } from 'node:crypto'
import { lstat, mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { modelError } from '../../../kernel/errors.js'
import { assertAbsolutePath } from '../../../kernel/paths.js'

/** 项目内数据目录（与 status.json / modules.json / mcp.json 同层）。 */
export const SKETCH_DIR = '.vibe-studio'

/** 页面子目录（唯一允许写入的项目内路径，INV-5 例外）。 */
export const SKETCH_SUBDIR = 'sketch'

/** 页面真源扩展名（旧 `ui-sketch/*.json` 不参与清单）。 */
export const PAGE_EXT = '.html'

/** 旁注文件后缀（与页面同名，git diff 可读）。 */
export const ANNOTATIONS_EXT = '.annotations.json'

/** 设计说明文件后缀（R-99 / 提案 0098；只读，插件永不写）。 */
export const NOTES_EXT = '.notes.json'

/** 页面尺寸文件后缀（R-101 / 提案 0100；插件只在用户点应用 / 恢复默认时写）。 */
export const SIZE_EXT = '.size.json'

/** 项目级目录清单（R-92：AI / 用户写，插件只读；只描述父子，不描述页面内容）。 */
export const INDEX_FILE = 'index.json'

/** 目录清单契约标识（与 client `model/page-tree.js` 同值）。 */
export const INDEX_FORMAT = 'ui-html-index/v1'

/** 目录清单上限（字节）：只放 parents / statuses 映射，正常远小于此值。 */
export const MAX_INDEX_BYTES = 64 * 1024

/**
 * 页面状态枚举（R-93 / 提案 0092）：与 client constants 同值（探针断言），只描述单页与前端的关系。
 * 没有键 = 未标注；不把 'unset' 写进 index.json。
 */
export const PAGE_STATUS_VALUES = ['aligned', 'upgrade', 'new', 'draft', 'obsolete']

/** 旁注契约标识（与 client 的 model/ui-html.js 同值；只升一侧 = 每次保存都 400）。 */
export const ANNOTATIONS_FORMAT = 'ui-html-annotations/v1'

/** 单页 HTML 上限（字节）。 */
export const MAX_HTML_BYTES = 512 * 1024

/** 旁注文件上限（字节）。 */
export const MAX_ANNOTATIONS_BYTES = 256 * 1024

/** 设计说明文件上限（字节）。 */
export const MAX_NOTES_BYTES = 64 * 1024

/** 设计说明块数 / 单块标题 / 单块正文 / 摘要长度上限。 */
export const MAX_NOTE_BLOCKS = 50
export const MAX_NOTE_HEADING_LENGTH = 120
export const MAX_NOTE_BODY_LENGTH = 8000
export const MAX_NOTE_SUMMARY_LENGTH = 300

/** 设计说明契约标识（与 client 的 model/ui-html.js 同值）。 */
export const NOTES_FORMAT = 'ui-html-notes/v1'

/** 页面尺寸契约标识（与 client constants 同值；只升一侧 = 每次保存都 400）。 */
export const SIZE_FORMAT = 'ui-html-size/v1'

/** 尺寸文件上限（字节）：只放 format / page / width / height。 */
export const MAX_SIZE_BYTES = 4 * 1024

/** 尺寸范围（与 client UI_LAYOUT 同值；探针断言；越界拒绝而不是静默改写）。 */
export const SIZE_MIN_WIDTH = 280
export const SIZE_MAX_WIDTH = 1920
export const SIZE_MIN_HEIGHT = 240
export const SIZE_MAX_HEIGHT = 1440

/** 项目内页面份数上限。 */
export const MAX_PAGES = 50

/** 单页旁注条数上限。 */
export const MAX_ANNOTATIONS = 500

/** 页面 / 旁注 id 契约：小写 kebab-case，防路径穿越（不接受 `/`、`..`），最长 64。 */
export const PAGE_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/

/** id 长度上限（含）。 */
export const MAX_ID_LENGTH = 64

/** 单条提示词长度上限（字符）。 */
export const MAX_PROMPT_LENGTH = 2000

/** 插入占位的序号上限（防异常大的 index）。 */
export const MAX_INSERT_INDEX = 100000

const KINDS = ['prompt', 'insert']
const STATUSES = ['open', 'done']

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isEnoent(error) {
  return error !== null && typeof error === 'object' && error.code === 'ENOENT'
}

function isKebab(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= MAX_ID_LENGTH && PAGE_ID_PATTERN.test(value)
}

/** 文件字节的 sha256（hex）：读侧 = 磁盘字节，写侧 = 写入字节，同一份实现（INV-1）。 */
export function digestOf(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

/** 页面目录绝对路径。 */
export function sketchDirOf(projectRoot) {
  return join(projectRoot, SKETCH_DIR, SKETCH_SUBDIR)
}

/** 页面文件绝对路径（id 再校验一次，防越界路径）。 */
export function pagePathOf(projectRoot, id) {
  return join(sketchDirOf(projectRoot), assertPageId(id) + PAGE_EXT)
}

/** 旁注文件绝对路径。 */
export function annotationsPathOf(projectRoot, id) {
  return join(sketchDirOf(projectRoot), assertPageId(id) + ANNOTATIONS_EXT)
}

/** 设计说明文件绝对路径。 */
export function notesPathOf(projectRoot, id) {
  return join(sketchDirOf(projectRoot), assertPageId(id) + NOTES_EXT)
}

/** 页面尺寸文件绝对路径。 */
export function sizePathOf(projectRoot, id) {
  return join(sketchDirOf(projectRoot), assertPageId(id) + SIZE_EXT)
}

/** 目录清单绝对路径（固定文件名，不接受外部路径）。 */
export function indexPathOf(projectRoot) {
  return join(sketchDirOf(projectRoot), INDEX_FILE)
}

/**
 * id 入参校验（INVALID_INPUT：请求参数形状问题，不是文档契约问题）。
 * @param {unknown} value
 * @returns {string}
 */
export function assertPageId(value) {
  const id = typeof value === 'string' ? value : ''
  if (id === '') throw modelError('INVALID_INPUT', '缺少页面 id。')
  if (!isKebab(id)) {
    throw modelError('INVALID_INPUT', '页面 id 必须是小写 kebab-case（小写字母 / 数字 / 短横线，最长 64）。')
  }
  return id
}

/**
 * projectPath 校验：绝对路径、存在且是目录（码与文案对齐既有 projects 口径）。
 * @param {unknown} value
 * @returns {Promise<string>}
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
 * HTML 的 envelope 检查（不解析元素语义）：非空文本 + 含 `<html`。
 * @param {unknown} text
 * @returns {{ ok: true } | { ok: false, message: string }}
 */
export function inspectReadableHtml(text) {
  if (typeof text !== 'string' || text.trim() === '') {
    return { ok: false, message: '页面文件是空的。' }
  }
  if (!/<html[\s>]/i.test(text)) {
    return { ok: false, message: '页面不是 HTML 文档（缺少 <html> 根元素）。' }
  }
  return { ok: true }
}

/** 从 HTML 文本取标题（`<title>` 内容；没有则空串，由调用方回退文件名）。 */
export function titleOfHtml(text) {
  const match = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(typeof text === 'string' ? text : '')
  if (match === null) return ''
  return match[1].replace(/\s+/g, ' ').trim().slice(0, 200)
}

/**
 * 页面比例声明的上限（宽 / 高各自的最大整数）。
 * 与 client `model/ui-html.js` 的 `UI_RATIO_MAX` 同值：清单里的比例读数与画布头必须说同一件事（INV-1）。
 */
export const RATIO_MAX = 64

/**
 * 页面比例声明（画布标注 a-7 / R-95 读面延伸）：读 `<html data-vs-ratio="16:9">`，给主页列表一行读出这一页的形状。
 *
 * 只认 `<html>` 上的属性（body 上写了不算，整页形状不是某一块的）。语义与 client 的
 * `uiPageRatioOf` 完全一致：`auto` / 缺省 / 空串 = 未声明（declared=false）；写错 = declared 但 ratio=0，
 * 调用方按未声明渲染，画布打开时另给非阻断问题码 `BAD_RATIO`。
 *
 * @param {string} text HTML 文本
 * @returns {{ declared: boolean, ratio: number, raw: string }} ratio = 宽 / 高（16:9 → 1.78）
 */
export function ratioOfHtml(text) {
  const source = typeof text === 'string' ? text : ''
  const tag = /<html\b([^>]*)>/i.exec(source)
  if (tag === null) return { declared: false, ratio: 0, raw: '' }
  const attr = /\bdata-vs-ratio\s*=\s*("([^"]*)"|'([^']*)')/i.exec(tag[1])
  if (attr === null) return { declared: false, ratio: 0, raw: '' }
  const raw = (attr[2] !== undefined ? attr[2] : attr[3]).trim()
  if (raw === '' || raw.toLowerCase() === 'auto') return { declared: false, ratio: 0, raw }
  const match = /^(\d{1,2})\s*:\s*(\d{1,2})$/.exec(raw)
  if (match === null) return { declared: true, ratio: 0, raw }
  const width = Number(match[1])
  const height = Number(match[2])
  if (!(width >= 1 && width <= RATIO_MAX) || !(height >= 1 && height <= RATIO_MAX)) {
    return { declared: true, ratio: 0, raw }
  }
  return { declared: true, ratio: width / height, raw }
}

/** 从标签属性串里取一个属性值（单 / 双引号；没有 = 空串）。 */
function attributeOfTag(attrs, name) {
  const pattern = new RegExp('(?:^|\\s)' + name + '\\s*=\\s*("([^"]*)"|\'([^\']*)\')', 'i')
  const match = pattern.exec(typeof attrs === 'string' ? attrs : '')
  if (match === null) return ''
  return match[2] !== undefined ? match[2] : match[3]
}

/**
 * 页面场景计数（R-100 / 提案 0099）：只数「不同变体取值」与「覆盖层 id」，给主页卡片一行读数。
 *
 * 与 client `model/scene.js` 的口径一致但**不做完整校验**（那是画布的职责，INV-1）：
 * 这里只认 `轴=值` token、跳过 default、只数 `<dialog data-vs-overlay>`；坏 HTML 由调用方给 0。
 * 不新增路由、不改 `index.json`（D79 的 parents 只读不变）。
 *
 * @param {string} text HTML 文本
 * @returns {{ variants: number, overlays: number }}
 */
export function sceneOfHtml(text) {
  const source = typeof text === 'string' ? text : ''
  const pattern = /<([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g
  const variants = new Set()
  const overlays = new Set()
  let match
  while ((match = pattern.exec(source)) !== null) {
    const attrs = match[2]
    const variant = attributeOfTag(attrs, 'data-vs-variant').trim()
    for (const token of variant === '' ? [] : variant.split(/\s+/)) {
      const pair = /^([a-z0-9][a-z0-9-]{0,63})=([a-z0-9][a-z0-9-]{0,63})$/.exec(token)
      if (pair === null) continue
      if (pair[1] === 'default' || pair[2] === 'default') continue
      variants.add(pair[1] + '=' + pair[2])
    }
    const overlay = attributeOfTag(attrs, 'data-vs-overlay').trim()
    if (overlay !== '' && match[1].toLowerCase() === 'dialog') overlays.add(overlay)
  }
  return { variants: variants.size, overlays: overlays.size }
}

/**
 * 旁注单条的归一化 + 校验。
 * @param {unknown} raw
 * @param {number} index 用于报错定位（第几条）
 * @returns {Record<string, any>}
 */
function normalizeAnnotation(raw, index) {
  const where = '第 ' + String(index + 1) + ' 条旁注'
  if (!isRecord(raw)) throw modelError('SKETCH_INVALID', where + '不是对象。')
  if (!isKebab(raw.id)) throw modelError('SKETCH_INVALID', where + '缺少合法 id（小写 kebab-case）。')
  const kind = typeof raw.kind === 'string' ? raw.kind : ''
  if (!KINDS.includes(kind)) throw modelError('SKETCH_INVALID', where + '的 kind 必须是 prompt / insert。')
  const status = typeof raw.status === 'string' ? raw.status : ''
  if (!STATUSES.includes(status)) throw modelError('SKETCH_INVALID', where + '的 status 必须是 open / done。')
  const prompt = typeof raw.prompt === 'string' ? raw.prompt : ''
  if (prompt.length > MAX_PROMPT_LENGTH) {
    throw modelError('SKETCH_INVALID', where + '的提示词超过上限（' + String(MAX_PROMPT_LENGTH) + ' 字符）。')
  }
  const createdAt = typeof raw.createdAt === 'string' ? raw.createdAt : ''
  if (kind === 'prompt') {
    if (!isKebab(raw.target)) throw modelError('SKETCH_INVALID', where + '缺少 target（要标注的 data-vs-id）。')
    return { id: raw.id, kind, target: raw.target, prompt, status, createdAt }
  }
  if (!isKebab(raw.parent)) throw modelError('SKETCH_INVALID', where + '缺少 parent（要插入到哪个 data-vs-id 下）。')
  const indexValue = Number.isInteger(raw.index) ? raw.index : -1
  if (indexValue < 0 || indexValue > MAX_INSERT_INDEX) {
    throw modelError('SKETCH_INVALID', where + '的 index 必须是 0..' + String(MAX_INSERT_INDEX) + ' 的整数。')
  }
  if (!isKebab(raw.component)) throw modelError('SKETCH_INVALID', where + '缺少 component（组件库 id）。')
  return { id: raw.id, kind, parent: raw.parent, index: indexValue, component: raw.component, prompt, status, createdAt }
}

/**
 * 旁注文档的 envelope 校验 + 归一化序列化（**不校验元素是否存在**——那是 client 的悬空判定）。
 * 顺序即契约：对象 → format → page → items → 条数 → 逐条 → 体积。
 * @param {string} id 已校验的页面 id
 * @param {unknown} annotations 请求里的旁注文档
 * @param {string} baseHtmlDigest 已校验 = 磁盘页面摘要
 * @returns {{ text: string, document: Record<string, any> }}
 */
export function serializeSavableAnnotations(id, annotations, baseHtmlDigest) {
  if (!isRecord(annotations)) throw modelError('SKETCH_INVALID', 'annotations 必须是 JSON 对象。')
  if (annotations.format !== ANNOTATIONS_FORMAT) {
    throw modelError('SKETCH_INVALID', '旁注 format 必须是 ' + ANNOTATIONS_FORMAT + '。')
  }
  if (annotations.page !== id) {
    throw modelError('SKETCH_INVALID', '旁注 page 必须与页面 id 一致。')
  }
  if (!Array.isArray(annotations.items)) {
    throw modelError('SKETCH_INVALID', '旁注 items 必须是数组。')
  }
  if (annotations.items.length > MAX_ANNOTATIONS) {
    throw modelError('SKETCH_TOO_LARGE', '旁注条数超过上限（' + String(MAX_ANNOTATIONS) + ' 条）；请先清理不用的标注。')
  }
  const items = annotations.items.map((item, index) => normalizeAnnotation(item, index))
  const seen = new Set()
  for (const item of items) {
    if (seen.has(item.id)) throw modelError('SKETCH_INVALID', '旁注 id 重复：' + item.id + '。')
    seen.add(item.id)
  }
  const document = {
    format: ANNOTATIONS_FORMAT,
    page: id,
    baseHtmlDigest,
    updatedAt: new Date().toISOString(),
    items,
  }
  const text = JSON.stringify(document, null, 2) + '\n'
  if (Buffer.byteLength(text, 'utf8') > MAX_ANNOTATIONS_BYTES) {
    throw modelError('SKETCH_TOO_LARGE', '旁注文件超过上限（256 KB）；请精简提示词。')
  }
  return { text, document }
}

/**
 * 读旁注文件（只读）：不存在 = null；坏 JSON / 坏形状 = 给错误说明但不阻断页面打开。
 * @param {string} file
 * @returns {Promise<{ annotations: Record<string, any> | null, digest: string, updatedAt: string, error: { code: string, message: string } | null }>}
 */
async function readAnnotationsFile(file) {
  let bytes
  let info
  try {
    bytes = await readFile(file)
    info = await stat(file)
  } catch (error) {
    if (isEnoent(error)) return { annotations: null, digest: '', updatedAt: '', error: null }
    return {
      annotations: null,
      digest: '',
      updatedAt: '',
      error: { code: 'SKETCH_INVALID', message: '读取旁注文件失败；请检查文件权限。' },
    }
  }
  const digest = digestOf(bytes)
  const updatedAt = info.mtime.toISOString()
  let raw
  try {
    raw = JSON.parse(bytes.toString('utf8'))
  } catch {
    return { annotations: null, digest, updatedAt, error: { code: 'SKETCH_INVALID', message: '旁注文件不是合法 JSON。' } }
  }
  try {
    const normalized = serializeSavableAnnotationDocument(raw, file)
    return { annotations: normalized, digest, updatedAt, error: null }
  } catch (error) {
    return {
      annotations: null,
      digest,
      updatedAt,
      error: {
        code: 'SKETCH_INVALID',
        message: error !== null && typeof error === 'object' && typeof error.message === 'string'
          ? error.message
          : '旁注文件结构不合法。',
      },
    }
  }
}

/**
 * 读侧旁注文档归一：format / page / items 检查，但**不重写 digest / updatedAt**
 * （读面必须原样返回磁盘内容，不能因为一次读取就换掉 AI 写的 updatedAt）。
 * @param {unknown} raw
 * @param {string} filePath 用于从文件名推出 page id
 * @returns {Record<string, any>}
 */
function serializeSavableAnnotationDocument(raw, filePath) {
  if (!isRecord(raw)) throw modelError('SKETCH_INVALID', '旁注内容不是 JSON 对象。')
  if (raw.format !== ANNOTATIONS_FORMAT) {
    throw modelError('SKETCH_INVALID', '旁注 format 必须是 ' + ANNOTATIONS_FORMAT + '。')
  }
  const page = typeof raw.page === 'string' ? raw.page : ''
  if (!isKebab(page)) throw modelError('SKETCH_INVALID', '旁注 page 不是合法页面 id。')
  const fileName = filePath.split('/').pop() ?? ''
  if (fileName !== page + ANNOTATIONS_EXT) {
    throw modelError('SKETCH_INVALID', '旁注 page 必须与文件名一致。')
  }
  if (!Array.isArray(raw.items)) throw modelError('SKETCH_INVALID', '旁注 items 必须是数组。')
  if (raw.items.length > MAX_ANNOTATIONS) {
    throw modelError('SKETCH_TOO_LARGE', '旁注条数超过上限。')
  }
  const items = raw.items.map((item, index) => normalizeAnnotation(item, index))
  const seen = new Set()
  for (const item of items) {
    if (seen.has(item.id)) throw modelError('SKETCH_INVALID', '旁注 id 重复：' + item.id + '。')
    seen.add(item.id)
  }
  return {
    format: raw.format,
    page,
    baseHtmlDigest: typeof raw.baseHtmlDigest === 'string' ? raw.baseHtmlDigest : '',
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
    items,
  }
}

/**
 * 单条设计说明块（R-99 / 提案 0098）：纯文本，不渲染 HTML；标题 / 正文都可空，但不能同时为空。
 * @param {unknown} raw
 * @param {number} index 用于报错定位（第几块）
 * @returns {{ id: string, heading: string, body: string }}
 */
function normalizeNoteBlock(raw, index) {
  const where = '第 ' + String(index + 1) + ' 个说明块'
  if (!isRecord(raw)) throw modelError('SKETCH_INVALID', where + '不是对象。')
  const id = typeof raw.id === 'string' ? raw.id : ''
  if (id !== '' && !isKebab(id)) throw modelError('SKETCH_INVALID', where + '的 id 必须是小写 kebab-case。')
  const heading = typeof raw.heading === 'string' ? raw.heading : ''
  if (heading.length > MAX_NOTE_HEADING_LENGTH) {
    throw modelError('SKETCH_INVALID', where + '的标题超过上限（' + String(MAX_NOTE_HEADING_LENGTH) + ' 字符）。')
  }
  const body = typeof raw.body === 'string' ? raw.body : ''
  if (body.length > MAX_NOTE_BODY_LENGTH) {
    throw modelError('SKETCH_INVALID', where + '的正文超过上限（' + String(MAX_NOTE_BODY_LENGTH) + ' 字符）。')
  }
  if (heading.trim() === '' && body.trim() === '') {
    throw modelError('SKETCH_INVALID', where + '既没有标题也没有正文。')
  }
  return { id, heading, body }
}

/**
 * 设计说明文档的 envelope 校验（读面，不重写 updatedAt）：format / page / 文件名 / 摘要 / 块。
 * 与旁注同一口径：坏文件只让该页 `notesError`，不阻断页面。
 * @param {unknown} raw
 * @param {string} filePath 用于从文件名推出 page id
 * @returns {Record<string, any>}
 */
function normalizeNotesDocument(raw, filePath) {
  if (!isRecord(raw)) throw modelError('SKETCH_INVALID', '说明内容不是 JSON 对象。')
  if (raw.format !== NOTES_FORMAT) throw modelError('SKETCH_INVALID', '说明 format 必须是 ' + NOTES_FORMAT + '。')
  const page = typeof raw.page === 'string' ? raw.page : ''
  if (!isKebab(page)) throw modelError('SKETCH_INVALID', '说明 page 不是合法页面 id。')
  const fileName = filePath.split('/').pop() ?? ''
  if (fileName !== page + NOTES_EXT) throw modelError('SKETCH_INVALID', '说明 page 必须与文件名一致。')
  const summary = typeof raw.summary === 'string' ? raw.summary : ''
  if (summary.length > MAX_NOTE_SUMMARY_LENGTH) {
    throw modelError('SKETCH_INVALID', '说明摘要超过上限（' + String(MAX_NOTE_SUMMARY_LENGTH) + ' 字符）。')
  }
  if (!Array.isArray(raw.blocks)) throw modelError('SKETCH_INVALID', '说明 blocks 必须是数组。')
  if (raw.blocks.length > MAX_NOTE_BLOCKS) {
    throw modelError('SKETCH_TOO_LARGE', '说明块数超过上限（' + String(MAX_NOTE_BLOCKS) + ' 块）。')
  }
  const blocks = raw.blocks.map((item, index) => normalizeNoteBlock(item, index))
  const seen = new Set()
  for (const item of blocks) {
    if (item.id === '') continue
    if (seen.has(item.id)) throw modelError('SKETCH_INVALID', '说明块 id 重复：' + item.id + '。')
    seen.add(item.id)
  }
  return {
    format: NOTES_FORMAT,
    page,
    baseHtmlDigest: typeof raw.baseHtmlDigest === 'string' ? raw.baseHtmlDigest : '',
    summary,
    blocks,
  }
}

/**
 * 读设计说明文件（只读）：不存在 = null；坏 JSON / 坏形状 / 超限 / 符号链接只给错误说明，不抛。
 * @param {string} file
 * @returns {Promise<{ notes: Record<string, any> | null, digest: string, updatedAt: string, error: { code: string, message: string } | null }>}
 */
async function readNotesFile(file) {
  let info
  try {
    info = await lstat(file)
  } catch (error) {
    if (isEnoent(error)) return { notes: null, digest: '', updatedAt: '', error: null }
    return { notes: null, digest: '', updatedAt: '', error: { code: 'SKETCH_INVALID', message: '检查说明文件失败；请检查文件权限。' } }
  }
  if (info.isSymbolicLink()) {
    return { notes: null, digest: '', updatedAt: '', error: { code: 'INVALID_INPUT', message: '说明文件是符号链接：拒绝读取。' } }
  }
  if (!info.isFile()) {
    return { notes: null, digest: '', updatedAt: '', error: { code: 'INVALID_INPUT', message: '说明路径不是普通文件。' } }
  }
  const updatedAt = info.mtime.toISOString()
  if (info.size > MAX_NOTES_BYTES) {
    return { notes: null, digest: '', updatedAt, error: { code: 'SKETCH_TOO_LARGE', message: '说明文件超过上限（64 KB）；请精简。' } }
  }
  let bytes
  try {
    bytes = await readFile(file)
  } catch {
    return { notes: null, digest: '', updatedAt, error: { code: 'SKETCH_INVALID', message: '读取说明文件失败；请检查文件权限。' } }
  }
  const digest = digestOf(bytes)
  let raw
  try {
    raw = JSON.parse(bytes.toString('utf8'))
  } catch {
    return { notes: null, digest, updatedAt, error: { code: 'SKETCH_INVALID', message: '说明文件不是合法 JSON。' } }
  }
  try {
    return { notes: normalizeNotesDocument(raw, file), digest, updatedAt, error: null }
  } catch (error) {
    return {
      notes: null,
      digest,
      updatedAt,
      error: {
        code: error !== null && typeof error === 'object' && typeof error.code === 'string' ? error.code : 'SKETCH_INVALID',
        message: error !== null && typeof error === 'object' && typeof error.message === 'string'
          ? error.message
          : '说明文件结构不合法。',
      },
    }
  }
}

/** 说明摘要（清单用；读不到按 0 条，不报错；带 stale 供主页标记）。 */
async function readNotesSummary(file, pageDigest) {
  try {
    const bytes = await readFile(file)
    const raw = JSON.parse(bytes.toString('utf8'))
    const blocks = Array.isArray(raw?.blocks) ? raw.blocks : []
    const base = typeof raw?.baseHtmlDigest === 'string' ? raw.baseHtmlDigest : ''
    return {
      count: blocks.length,
      digest: digestOf(bytes),
      stale: base !== '' && pageDigest !== '' && base !== pageDigest,
    }
  } catch {
    return { count: 0, digest: '', stale: false }
  }
}
/**
 * 页面尺寸文档的 envelope 校验（读面，不重写 updatedAt）：format / page / 文件名 / 宽高范围。
 * 与旁注 / notes 同一口径：坏文件只让该页 `sizeError`，不阻断页面。
 * @param {unknown} raw
 * @param {string} filePath 用于从文件名推出 page id
 * @returns {{ format: string, page: string, width: number, height: number }}
 */
function normalizeSizeDocument(raw, filePath) {
  if (!isRecord(raw)) throw modelError('SKETCH_INVALID', '尺寸内容不是 JSON 对象。')
  if (raw.format !== SIZE_FORMAT) throw modelError('SKETCH_INVALID', '尺寸 format 必须是 ' + SIZE_FORMAT + '。')
  const page = typeof raw.page === 'string' ? raw.page : ''
  if (!isKebab(page)) throw modelError('SKETCH_INVALID', '尺寸 page 不是合法页面 id。')
  const fileName = filePath.split('/').pop() ?? ''
  if (fileName !== page + SIZE_EXT) throw modelError('SKETCH_INVALID', '尺寸 page 必须与文件名一致。')
  const width = raw.width
  const height = raw.height
  if (!Number.isInteger(width) || width < SIZE_MIN_WIDTH || width > SIZE_MAX_WIDTH) {
    throw modelError('SKETCH_INVALID', '尺寸 width 必须是 ' + String(SIZE_MIN_WIDTH) + '–' + String(SIZE_MAX_WIDTH) + ' 的整数。')
  }
  if (!Number.isInteger(height) || height < SIZE_MIN_HEIGHT || height > SIZE_MAX_HEIGHT) {
    throw modelError('SKETCH_INVALID', '尺寸 height 必须是 ' + String(SIZE_MIN_HEIGHT) + '–' + String(SIZE_MAX_HEIGHT) + ' 的整数。')
  }
  return { format: SIZE_FORMAT, page, width, height }
}

/**
 * 读页面尺寸文件（只读）：不存在 = null；坏 JSON / 坏形状 / 超限 / 符号链接只给错误说明，不抛。
 * @param {string} file
 * @returns {Promise<{ size: Record<string, any> | null, digest: string, updatedAt: string, error: { code: string, message: string } | null }>}
 */
async function readSizeFile(file) {
  let info
  try {
    info = await lstat(file)
  } catch (error) {
    if (isEnoent(error)) return { size: null, digest: '', updatedAt: '', error: null }
    return { size: null, digest: '', updatedAt: '', error: { code: 'SKETCH_INVALID', message: '检查尺寸文件失败；请检查文件权限。' } }
  }
  if (info.isSymbolicLink()) {
    return { size: null, digest: '', updatedAt: '', error: { code: 'INVALID_INPUT', message: '尺寸文件是符号链接：拒绝读取。' } }
  }
  if (!info.isFile()) {
    return { size: null, digest: '', updatedAt: '', error: { code: 'INVALID_INPUT', message: '尺寸路径不是普通文件。' } }
  }
  const updatedAt = info.mtime.toISOString()
  if (info.size > MAX_SIZE_BYTES) {
    return { size: null, digest: '', updatedAt, error: { code: 'SKETCH_TOO_LARGE', message: '尺寸文件超过上限（4 KB）；请删除后重设。' } }
  }
  let bytes
  try {
    bytes = await readFile(file)
  } catch {
    return { size: null, digest: '', updatedAt, error: { code: 'SKETCH_INVALID', message: '读取尺寸文件失败；请检查文件权限。' } }
  }
  const digest = digestOf(bytes)
  let raw
  try {
    raw = JSON.parse(bytes.toString('utf8'))
  } catch {
    return { size: null, digest, updatedAt, error: { code: 'SKETCH_INVALID', message: '尺寸文件不是合法 JSON。' } }
  }
  try {
    return { size: normalizeSizeDocument(raw, file), digest, updatedAt, error: null }
  } catch (error) {
    return {
      size: null,
      digest,
      updatedAt,
      error: {
        code: error !== null && typeof error === 'object' && typeof error.code === 'string' ? error.code : 'SKETCH_INVALID',
        message: error !== null && typeof error === 'object' && typeof error.message === 'string'
          ? error.message
          : '尺寸文件结构不合法。',
      },
    }
  }
}

/** 读一个页面文件（只读）：不存在 / 非普通文件 / 读失败都给稳定 code。 */
async function readPageFile(file) {
  let bytes
  let info
  try {
    info = await lstat(file)
  } catch (error) {
    if (isEnoent(error)) throw modelError('NOT_FOUND', '该页面不存在。')
    throw modelError('INVALID_INPUT', '检查页面文件失败；请检查文件权限。')
  }
  if (info.isSymbolicLink()) throw modelError('INVALID_INPUT', '页面文件是符号链接：拒绝读取。')
  if (!info.isFile()) throw modelError('INVALID_INPUT', '页面路径不是普通文件。')
  try {
    bytes = await readFile(file)
  } catch {
    throw modelError('INVALID_INPUT', '读取页面文件失败；请检查文件权限。')
  }
  return { bytes, info }
}

/**
 * 读项目级目录清单（只读、零写入，R-92 / R-93）：缺文件 = 空映射；坏 JSON / 错 format / 超限 / 符号链接
 * 只返回 `error`，不抛、不影响页面清单（INV-3）。这里只做 envelope 与单条边 / 状态的形状校验；
 * 父页是否存在 / 成环 / 深度在 client 的 `page-tree.js` 判定（INV-1：建树只有一处）；
 * 状态 key 指向不存在的页面由 client 按清单过滤（host 不猜页面是否存在）。
 * @param {string} projectRoot
 * @returns {Promise<{ parents: Record<string, string>, statuses: Record<string, string>, error: { code: string, message: string } | null }>}
 */
export async function readPageIndex(projectRoot) {
  const file = indexPathOf(projectRoot)
  let info
  try {
    info = await lstat(file)
  } catch (error) {
    if (isEnoent(error)) return { parents: {}, statuses: {}, error: null }
    return { parents: {}, statuses: {}, error: { code: 'INVALID_INPUT', message: '检查目录清单失败；请检查文件权限。' } }
  }
  if (info.isSymbolicLink()) {
    return { parents: {}, statuses: {}, error: { code: 'INVALID_INPUT', message: '目录清单是符号链接：拒绝读取。' } }
  }
  if (!info.isFile()) {
    return { parents: {}, statuses: {}, error: { code: 'INVALID_INPUT', message: '目录清单不是普通文件：拒绝读取。' } }
  }
  if (info.size > MAX_INDEX_BYTES) {
    return { parents: {}, statuses: {}, error: { code: 'SKETCH_TOO_LARGE', message: '目录清单超过上限（64 KB）；请精简 parents / statuses。' } }
  }
  let raw
  try {
    raw = JSON.parse((await readFile(file)).toString('utf8'))
  } catch {
    return { parents: {}, statuses: {}, error: { code: 'SKETCH_INVALID', message: '目录清单不是合法 JSON。' } }
  }
  if (!isRecord(raw) || raw.format !== INDEX_FORMAT) {
    return { parents: {}, statuses: {}, error: { code: 'SKETCH_INVALID', message: '目录清单 format 必须是 ' + INDEX_FORMAT + '。' } }
  }
  if (!isRecord(raw.parents)) {
    return { parents: {}, statuses: {}, error: { code: 'SKETCH_INVALID', message: '目录清单 parents 必须是对象。' } }
  }
  const parents = {}
  let invalidParents = 0
  for (const [child, parent] of Object.entries(raw.parents)) {
    if (!isKebab(child) || !isKebab(parent) || child === parent) {
      invalidParents += 1
      continue
    }
    parents[child] = parent
  }
  // statuses 是 v1 的可选追加字段（不是 v2）：缺省 = 全部未标注；坏形状只降级，不拖累 parents。
  const statuses = {}
  let invalidStatuses = 0
  let statusesNotObject = false
  if (raw.statuses !== undefined) {
    if (!isRecord(raw.statuses)) {
      statusesNotObject = true
    } else {
      for (const [pageId, status] of Object.entries(raw.statuses)) {
        if (!isKebab(pageId) || !PAGE_STATUS_VALUES.includes(status)) {
          invalidStatuses += 1
          continue
        }
        statuses[pageId] = status
      }
    }
  }
  const messages = []
  if (invalidParents > 0) {
    messages.push('目录清单有 ' + String(invalidParents) + ' 条父子关系不合法，已忽略。')
  }
  if (statusesNotObject) messages.push('statuses 必须是对象，已忽略。')
  if (invalidStatuses > 0) {
    messages.push('状态映射有 ' + String(invalidStatuses) + ' 条不合法，已忽略。')
  }
  return {
    parents,
    statuses,
    error: messages.length === 0
      ? null
      : { code: 'SKETCH_INVALID', message: messages.join('；') },
  }
}

/**
 * 列表（只读、零写入）：只认 `<id>.html`；旧 `.json` 与旁注文件忽略。
 * 坏 HTML 仍列出（invalid 标记），不影响其余条目。
 * 增量返回目录清单的 `parents` / `indexError`（R-92；缺文件 = `{}` + null，不新增路由）。
 * @param {string} projectRoot
 */
export async function listPages(projectRoot) {
  const dir = sketchDirOf(projectRoot)
  const index = await readPageIndex(projectRoot)
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return { pages: [], parents: index.parents, statuses: index.statuses, indexError: index.error }
  }
  const rows = []
  for (const entry of entries) {
    if (!entry.isFile() || entry.name.startsWith('.') || !entry.name.endsWith(PAGE_EXT)) continue
    const id = entry.name.slice(0, -PAGE_EXT.length)
    if (!isKebab(id)) continue
    const file = join(dir, entry.name)
    let bytes
    let info
    try {
      bytes = await readFile(file)
      info = await stat(file)
    } catch {
      continue
    }
    const html = bytes.toString('utf8')
    const inspected = inspectReadableHtml(html)
    const htmlDigest = digestOf(bytes)
    const annotations = await readAnnotationsSummary(join(dir, id + ANNOTATIONS_EXT))
    // 设计说明摘要（R-99）：只回条数 / 摘要 / 是否过期，不把正文塞进清单。
    const notes = await readNotesSummary(join(dir, id + NOTES_EXT), htmlDigest)
    rows.push({
      id,
      title: inspected.ok ? titleOfHtml(html) : '',
      // 画布标注 a-7：清单一行读出这一页的形状，主页条目在标题与子页数之间显示（未声明 = 读画布实测口径）。
      ratio: ratioOfHtml(html),
      // 场景计数（R-100）：主页卡片显示「N 态 · M 层」；坏 HTML 一律 0（不猜）。
      scene: inspected.ok ? sceneOfHtml(html) : { variants: 0, overlays: 0 },
      updatedAt: info.mtime.toISOString(),
      htmlDigest,
      htmlBytes: bytes.length,
      invalid: inspected.ok !== true,
      annotations,
      notes,
    })
    if (rows.length > MAX_PAGES) break
  }
  rows.sort((left, right) => (left.updatedAt === right.updatedAt
    ? left.id.localeCompare(right.id)
    : (left.updatedAt < right.updatedAt ? 1 : -1)))
  return { pages: rows.slice(0, MAX_PAGES), parents: index.parents, statuses: index.statuses, indexError: index.error }
}

/** 旁注摘要（清单用；读不到按空摘要，不报错）。 */
async function readAnnotationsSummary(file) {
  try {
    const bytes = await readFile(file)
    const raw = JSON.parse(bytes.toString('utf8'))
    const items = Array.isArray(raw?.items) ? raw.items : []
    let open = 0
    for (const item of items) {
      if (isRecord(item) && item.status === 'open') open += 1
    }
    return { count: items.length, open, digest: digestOf(bytes) }
  } catch {
    return { count: 0, open: 0, digest: '' }
  }
}

/**
 * 读单页（只读、零写入）：HTML + 旁注 + 两个 digest。
 * 坏旁注只给 `annotationsError`（不整页失败）；坏页面仍返回 html 文本，由 client 报问题。
 * @param {string} projectRoot
 * @param {string} id
 */
export async function readPage(projectRoot, id) {
  const file = pagePathOf(projectRoot, id)
  const { bytes, info } = await readPageFile(file)
  const html = bytes.toString('utf8')
  const digest = digestOf(bytes)
  const annotations = await readAnnotationsFile(annotationsPathOf(projectRoot, id))
  const notes = await readNotesFile(notesPathOf(projectRoot, id))
  const size = await readSizeFile(sizePathOf(projectRoot, id))
  const notesBase = notes.notes === null ? '' : notes.notes.baseHtmlDigest
  return {
    page: {
      id,
      title: titleOfHtml(html),
      html,
      digest,
      updatedAt: info.mtime.toISOString(),
      invalid: inspectReadableHtml(html).ok === true
        ? null
        : { code: 'SKETCH_INVALID', message: inspectReadableHtml(html).message },
    },
    annotations: annotations.annotations,
    annotationsDigest: annotations.digest,
    annotationsUpdatedAt: annotations.updatedAt,
    annotationsError: annotations.error,
    // 设计说明（R-99）：只读；baseHtmlDigest 与当前页面不一致时标 stale，供面板提示「可能过期」。
    notes: notes.notes,
    notesDigest: notes.digest,
    notesUpdatedAt: notes.updatedAt,
    notesStale: notesBase !== '' && notesBase !== digest,
    notesError: notes.error,
    // 页面尺寸（R-101）：坏 / 缺 / 超限只给 sizeError，页面照常打开。
    size: size.size,
    sizeDigest: size.digest,
    sizeUpdatedAt: size.updatedAt,
    sizeError: size.error,
  }
}

/**
 * 写面目录链检查：`.vibe-studio` 与 `sketch` 都必须是真目录（符号链接拒绝，不写穿）。
 * @param {string} projectRoot
 */
async function inspectWritableDir(projectRoot) {
  const vibeDir = join(projectRoot, SKETCH_DIR)
  const dir = sketchDirOf(projectRoot)
  for (const candidate of [vibeDir, dir]) {
    try {
      const info = await lstat(candidate)
      if (info.isSymbolicLink()) {
        throw modelError('INVALID_INPUT', '项目数据目录是符号链接：拒绝写入（避免写穿链接）。')
      }
      if (!info.isDirectory()) {
        throw modelError('INVALID_INPUT', '项目数据路径不是目录：无法写入旁注。')
      }
    } catch (error) {
      if (isEnoent(error)) return 'missing'
      throw error
    }
  }
  return 'ready'
}

/** 目标旁注文件状态：不存在 / 普通文件；符号链接与非普通文件一律拒绝覆盖。 */
async function currentAnnotationsOf(file) {
  let info
  try {
    info = await lstat(file)
  } catch (error) {
    if (isEnoent(error)) return { exists: false, digest: '' }
    throw modelError('INVALID_INPUT', '检查旁注文件失败；请检查文件权限。')
  }
  if (info.isSymbolicLink()) {
    throw modelError('INVALID_INPUT', '旁注文件是符号链接：拒绝写入（避免写穿链接）。')
  }
  if (!info.isFile()) {
    throw modelError('INVALID_INPUT', '旁注路径不是普通文件：拒绝覆盖。')
  }
  try {
    return { exists: true, digest: digestOf(await readFile(file)) }
  } catch {
    throw modelError('INVALID_INPUT', '读取旁注文件失败；请检查文件权限。')
  }
}

/** 目标尺寸文件状态：不存在 / 普通文件；符号链接与非普通文件一律拒绝覆盖。 */
async function currentSizeOf(file) {
  let info
  try {
    info = await lstat(file)
  } catch (error) {
    if (isEnoent(error)) return { exists: false, digest: '' }
    throw modelError('INVALID_INPUT', '检查尺寸文件失败；请检查文件权限。')
  }
  if (info.isSymbolicLink()) {
    throw modelError('INVALID_INPUT', '尺寸文件是符号链接：拒绝写入（避免写穿链接）。')
  }
  if (!info.isFile()) {
    throw modelError('INVALID_INPUT', '尺寸路径不是普通文件：拒绝覆盖。')
  }
  try {
    return { exists: true, digest: digestOf(await readFile(file)) }
  } catch {
    throw modelError('INVALID_INPUT', '读取尺寸文件失败；请检查文件权限。')
  }
}

/**
 * 保存旁注（仅用户点「保存」后调用，INV-5 例外）：
 *  - 页面必须存在且 `baseHtmlDigest` 与磁盘一致，否则 SKETCH_STALE；
 *  - 旁注文件若已存在，`baseAnnotationsDigest` 必须一致，否则 SKETCH_ANNOTATIONS_STALE；
 *  - envelope 校验（400 SKETCH_INVALID / SKETCH_TOO_LARGE）在碰磁盘前完成；
 *  - 目录 / 目标文件符号链接拒绝；同目录临时文件 + rename 原子写。
 * @param {string} projectRoot
 * @param {string} id
 * @param {unknown} annotations
 * @param {unknown} baseHtmlDigest
 * @param {unknown} baseAnnotationsDigest
 */
export async function saveAnnotations(projectRoot, id, annotations, baseHtmlDigest, baseAnnotationsDigest) {
  if (typeof baseHtmlDigest !== 'string' || baseHtmlDigest === '') {
    throw modelError('INVALID_INPUT', 'baseHtmlDigest 必须是非空字符串。')
  }
  if (typeof baseAnnotationsDigest !== 'string') {
    throw modelError('INVALID_INPUT', 'baseAnnotationsDigest 必须是字符串（首次保存传空串）。')
  }
  const pageFile = pagePathOf(projectRoot, id)
  const { bytes: pageBytes } = await readPageFile(pageFile)
  const currentHtmlDigest = digestOf(pageBytes)
  if (currentHtmlDigest !== baseHtmlDigest) {
    throw modelError('SKETCH_STALE', '页面已更新；请重新载入后再保存（不会自动覆盖）。')
  }
  const { text, document } = serializeSavableAnnotations(id, annotations, currentHtmlDigest)
  const dir = sketchDirOf(projectRoot)
  const file = annotationsPathOf(projectRoot, id)
  const dirState = await inspectWritableDir(projectRoot)
  const current = dirState === 'missing' ? { exists: false, digest: '' } : await currentAnnotationsOf(file)
  if (current.digest !== baseAnnotationsDigest) {
    throw modelError('SKETCH_ANNOTATIONS_STALE', '旁注已被其他窗口 / AI 修改；请重新载入后再保存。')
  }
  if (!current.exists && (await countPages(dir)) >= MAX_PAGES) {
    throw modelError('SKETCH_TOO_LARGE', '项目内页面已达上限（' + String(MAX_PAGES) + ' 个）。')
  }
  if (dirState === 'missing') {
    try {
      await mkdir(dir, { recursive: true })
    } catch {
      throw modelError('INVALID_INPUT', '创建草图目录失败；请检查项目目录权限。')
    }
  }
  const bytes = Buffer.from(text, 'utf8')
  const temp = join(dir, '.' + id + ANNOTATIONS_EXT + '.tmp-' + String(process.pid) + '-' + String(Date.now()))
  try {
    await writeFile(temp, bytes)
    await rename(temp, file)
  } catch {
    try {
      await rm(temp)
    } catch {
      /* 清理失败不影响结论 */
    }
    throw modelError('INVALID_INPUT', '写入旁注失败；请检查项目目录权限。')
  }
  let info
  try {
    info = await stat(file)
  } catch {
    info = null
  }
  const updatedAt = info === null ? document.updatedAt : info.mtime.toISOString()
  return { id, digest: digestOf(bytes), updatedAt }
}

/** 尺寸文档序列化（写面）：只写 format / page / width / height；上限在碰磁盘前检查。 */
function serializeSavableSize(id, size) {
  if (!isRecord(size)) throw modelError('SKETCH_INVALID', 'size 必须是 { width, height } 对象。')
  const document = normalizeSizeDocument({
    format: SIZE_FORMAT,
    page: id,
    width: size.width,
    height: size.height,
  }, id + SIZE_EXT)
  const text = JSON.stringify(document, null, 2) + '\n'
  if (Buffer.byteLength(text, 'utf8') > MAX_SIZE_BYTES) {
    throw modelError('SKETCH_TOO_LARGE', '尺寸文件超过上限（4 KB）。')
  }
  return { text, document }
}

/**
 * 保存 / 清除页面尺寸（仅用户点「应用 / 恢复默认」后调用，INV-5 例外）：
 *  - 页面必须存在（不存在 / 符号链接 → 稳定错误）；
 *  - 尺寸文件若已存在，`baseSizeDigest` 必须一致，否则 SKETCH_SIZE_STALE；
 *  - `size === null` = 删除文件（回默认视口）；
 *  - envelope / 范围校验在碰磁盘前完成；目录 / 目标文件符号链接拒绝；临时文件 + rename 原子写。
 * @param {string} projectRoot
 * @param {string} id
 * @param {unknown} size `{ width, height }` 或 null
 * @param {unknown} baseSizeDigest
 */
export async function saveSize(projectRoot, id, size, baseSizeDigest) {
  if (typeof baseSizeDigest !== 'string') {
    throw modelError('INVALID_INPUT', 'baseSizeDigest 必须是字符串（首次保存传空串）。')
  }
  // 页面必须存在：避免留下孤儿 size 文件；readPageFile 同时拒绝符号链接 / 非普通文件。
  await readPageFile(pagePathOf(projectRoot, id))
  const dir = sketchDirOf(projectRoot)
  const file = sizePathOf(projectRoot, id)
  const dirState = await inspectWritableDir(projectRoot)
  if (dirState === 'missing') throw modelError('NOT_FOUND', '该页面不存在。')
  const current = await currentSizeOf(file)
  if (current.digest !== baseSizeDigest) {
    throw modelError('SKETCH_SIZE_STALE', '尺寸已被其他窗口 / AI 修改；请重新载入后再保存。')
  }
  if (size === null || size === undefined) {
    if (current.exists) {
      try {
        await rm(file)
      } catch {
        throw modelError('INVALID_INPUT', '删除尺寸文件失败；请检查项目目录权限。')
      }
    }
    return { id, size: null, digest: '', updatedAt: '' }
  }
  const { text, document } = serializeSavableSize(id, size)
  const bytes = Buffer.from(text, 'utf8')
  const temp = join(dir, '.' + id + SIZE_EXT + '.tmp-' + String(process.pid) + '-' + String(Date.now()))
  try {
    await writeFile(temp, bytes)
    await rename(temp, file)
  } catch {
    try {
      await rm(temp)
    } catch {
      /* 清理失败不影响结论 */
    }
    throw modelError('INVALID_INPUT', '写入尺寸文件失败；请检查项目目录权限。')
  }
  let info = null
  try {
    info = await stat(file)
  } catch {
    info = null
  }
  return {
    id,
    size: document,
    digest: digestOf(bytes),
    updatedAt: info === null ? '' : info.mtime.toISOString(),
  }
}

/**
 * 删除一页（R-76 / 提案 0072；INV-5 例外扩一格：只在用户点「删除」并确认后调用）。
 *
 * 顺序即安全边界：
 *  1. 目录链 `lstat`：`.vibe-studio` / `sketch` 是符号链接 → 拒绝（与写旁注同一口径，不写穿链接）；
 *  2. 页面文件 `lstat`：不存在 → NOT_FOUND；符号链接 / 非普通文件 → INVALID_INPUT；
 *  3. 读字节算 digest，与入参不一致 → SKETCH_STALE（清单是旧的，不能删掉 AI 刚写的新版本）；
 *  4. `rm` 页面文件，再 `rm` 同名旁注 / notes / size（不存在 = 本来就没有；符号链接 / 非普通文件 → 跳过，不跟随）；
 *  5. 不递归删除、不碰 `<项目根>/.vibe-studio/sketch/` 以外的任何路径。
 *
 * @param {string} projectRoot
 * @param {string} id 已校验的页面 id
 * @param {unknown} htmlDigest 清单里那一版的 sha256
 * @returns {Promise<{ id: string, deleted: { html: true, annotations: boolean, notes: boolean, size: boolean } }>}
 */
export async function deletePage(projectRoot, id, htmlDigest) {
  if (typeof htmlDigest !== 'string' || htmlDigest === '') {
    throw modelError('INVALID_INPUT', 'htmlDigest 必须是非空字符串（取页面清单里的摘要）。')
  }
  const pageFile = pagePathOf(projectRoot, id)
  const dirState = await inspectWritableDir(projectRoot)
  if (dirState === 'missing') throw modelError('NOT_FOUND', '该页面不存在。')
  const { bytes } = await readPageFile(pageFile)
  if (digestOf(bytes) !== htmlDigest) {
    throw modelError('SKETCH_STALE', '页面已更新；请刷新清单后再删除（不会删掉新版本）。')
  }
  try {
    await rm(pageFile)
  } catch {
    throw modelError('INVALID_INPUT', '删除页面失败；请检查项目目录权限。')
  }
  const annotationsFile = annotationsPathOf(projectRoot, id)
  let annotationsDeleted = false
  try {
    const info = await lstat(annotationsFile)
    // 旁注文件是符号链接 / 非普通文件：跳过（页面已删，不因为旁注这一步把结果变成失败）。
    if (info.isFile() && !info.isSymbolicLink()) {
      await rm(annotationsFile)
      annotationsDeleted = true
    }
  } catch {
    /* ENOENT = 本来就没有旁注；其余错误同样不改变「页面已删掉」这个事实 */
    annotationsDeleted = false
  }
  const notesFile = notesPathOf(projectRoot, id)
  let notesDeleted = false
  try {
    const info = await lstat(notesFile)
    // 与旁注同一口径：符号链接 / 非普通文件跳过，不把「页面已删」变成失败。
    if (info.isFile() && !info.isSymbolicLink()) {
      await rm(notesFile)
      notesDeleted = true
    }
  } catch {
    notesDeleted = false
  }
  const sizeFile = sizePathOf(projectRoot, id)
  let sizeDeleted = false
  try {
    const info = await lstat(sizeFile)
    if (info.isFile() && !info.isSymbolicLink()) {
      await rm(sizeFile)
      sizeDeleted = true
    }
  } catch {
    sizeDeleted = false
  }
  return { id, deleted: { html: true, annotations: annotationsDeleted, notes: notesDeleted, size: sizeDeleted } }
}

/** 目录内页面数（只数普通 `<id>.html`；读不到按 0 计）。 */
async function countPages(dir) {
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return 0
  }
  let count = 0
  for (const entry of entries) {
    if (!entry.isFile() || entry.name.startsWith('.') || !entry.name.endsWith(PAGE_EXT)) continue
    count += 1
    if (count >= MAX_PAGES) return count
  }
  return count
}
