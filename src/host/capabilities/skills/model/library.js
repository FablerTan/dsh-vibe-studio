/**
 * dsh-vibe-studio — 中央技能库（host skills Model 层，R-107 / 提案 0105）
 *
 * 管的是**整个技能文件夹**，不是单个 `SKILL.md`：
 *  - 读：文件树（目录 / 文件 / 大小 / 文本或二进制）、单个文件内容、整目录摘要、模板归属；
 *  - 写：文件新建 / 保存 / 追加、子目录新建、文件与目录重命名、文件与目录删除、
 *    二进制上传、技能新建（空壳或从种子导入）、技能删除、模板归属；
 *  - 版本：每次写入先落整目录快照（versions.js），写失败用内存里的旧内容回滚；
 *  - 种子：`src/assets/skills/` 只读，中央库缺该 id 时列表仍展示（`editable: false`），
 *    用户「导入」后才可编辑（D91 的读时合并口径不变，INV-1）。
 *
 * 路径安全（INV-5 的反面）：所有相对路径必须落在技能目录内，拒绝绝对路径 / `..` / 反斜杠 / NUL /
 * 隐藏段 / 符号链接祖先；`SKILL.md` 不可删除 / 重命名（只能改内容）；技能根删除只走显式入口。
 *
 * 本文件不碰 HTTP / React，也不 import 其它能力（D38）。
 */
import { cp, lstat, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { modelError } from '../../../kernel/errors.js'
import {
  digestOfSkillFiles,
  isBinaryFile,
  listSkillFiles,
  parseFrontmatter,
  pathInfo,
  readSkillTree,
} from '../../../kernel/skill-files.js'
import {
  SKILL_DIR_MAX_BYTES,
  SKILL_FILE_MAX_BYTES,
  SKILL_INLINE_MAX_BYTES,
  historyRootOf,
  libraryRootOf,
  relOrNull,
  safeRelOf,
  safeSkillIdOf,
  seedsRootOf,
  skillDirOf,
} from './library-paths.js'
import {
  listVersions,
  pruneVersions,
  readSnapshotFiles,
  readVersionManifest,
  snapshotVersion,
} from './versions.js'

/** catalog 文件名。 */
export const CATALOG_FILENAME = 'catalog.json'

/** 技能主文件名（不可删除 / 重命名）。 */
export const SKILL_MAIN_FILE = 'SKILL.md'

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function asString(value) {
  return typeof value === 'string' ? value : ''
}

/** 目录判定（不跟随符号链接；符号链接目录按「不是目录」处理）。 */
async function isRealDir(path) {
  try {
    const info = await lstat(path)
    return info.isDirectory() && !info.isSymbolicLink()
  } catch {
    return false
  }
}

/** 技能目录判定：真实目录 + 有 `SKILL.md`。 */
async function isSkillDir(dir) {
  if (!(await isRealDir(dir))) return false
  try {
    const info = await stat(join(dir, SKILL_MAIN_FILE))
    return info.isFile()
  } catch {
    return false
  }
}

/** 列一个根下的技能 id（不含隐藏目录 / 不支持符号链接）。 */
async function idsUnder(root) {
  let entries
  try {
    entries = await readdir(root, { withFileTypes: true })
  } catch {
    return []
  }
  const ids = []
  for (const entry of entries) {
    if (entry.name.startsWith('.') || !entry.isDirectory()) continue
    const id = safeSkillIdOf(entry.name)
    if (id === '' || id !== entry.name) continue
    if (await isSkillDir(join(root, id))) ids.push(id)
  }
  return ids
}

/**
 * 读 skill 的 `SKILL.md` 元数据（缺文件只回落 id）。
 * @param {string} dir
 * @param {string} id
 */
export async function readSkillMeta(dir, id) {
  let text = ''
  try {
    text = await readFile(join(dir, SKILL_MAIN_FILE), 'utf8')
  } catch {
    /* 缺 SKILL.md：只给 id 兜底 */
  }
  const front = parseFrontmatter(text)
  const name = typeof front.name === 'string' && front.name.trim() !== '' ? front.name.trim() : id
  return {
    id,
    name,
    description: typeof front.description === 'string' ? front.description.trim() : '',
    whenToUse: typeof front.whenToUse === 'string' ? front.whenToUse.trim() : '',
    version: typeof front.version === 'string' ? front.version.trim() : '',
  }
}

/**
 * 读 catalog：用户根优先，缺省回落种子；同 id 首个声明生效。
 * 坏 JSON 只丢该根（`error` 给页面提示），不抛。
 * @param {string} contentRoot
 */
export async function readCatalog(contentRoot) {
  const roots = [libraryRootOf(contentRoot), seedsRootOf()]
  const layers = []
  const errors = []
  for (const root of roots) {
    let raw = null
    try {
      raw = JSON.parse(await readFile(join(root, CATALOG_FILENAME), 'utf8'))
    } catch (error) {
      if (error !== null && typeof error === 'object' && error.code !== 'ENOENT') {
        errors.push('catalog.json 不可读（' + root.split(sep).pop() + '）')
      }
      raw = null
    }
    const record = asRecord(raw)
    const listed = Array.isArray(record.skills) ? record.skills : []
    const map = new Map()
    for (const item of listed) {
      const entry = asRecord(item)
      const id = safeSkillIdOf(asString(entry.id))
      if (id === '' || map.has(id)) continue
      const templates = Array.isArray(entry.templates)
        ? entry.templates.filter((value) => typeof value === 'string' && value.trim() !== '').map((value) => value.trim())
        : []
      map.set(id, templates)
    }
    layers.push({ root, map, record })
  }
  const merged = new Map()
  for (const layer of layers) {
    for (const [id, templates] of layer.map) if (!merged.has(id)) merged.set(id, templates)
  }
  return {
    user: layers[0],
    seed: layers[1],
    /** @type {Map<string, string[]>} */
    templatesById: merged,
    error: errors.join('；'),
  }
}

/** 写用户 catalog 的条目（保留未知字段；同 id 覆盖模板归属）。 */
async function writeCatalogEntry(contentRoot, id, templates) {
  const root = libraryRootOf(contentRoot)
  const file = join(root, CATALOG_FILENAME)
  let raw = {}
  try {
    raw = asRecord(JSON.parse(await readFile(file, 'utf8')))
  } catch {
    raw = {}
  }
  const listed = Array.isArray(raw.skills) ? raw.skills.filter((item) => asRecord(item).id !== id) : []
  listed.push({ id, templates })
  const next = {
    version: Number.isInteger(raw.version) && raw.version > 0 ? raw.version : 1,
    skills: listed,
  }
  await mkdir(root, { recursive: true })
  await writeFile(file, JSON.stringify(next, null, 2) + '\n', 'utf8')
  return next
}

/** 从用户 catalog 删掉一个条目（不存在时静默）。 */
async function removeCatalogEntry(contentRoot, id) {
  const file = join(libraryRootOf(contentRoot), CATALOG_FILENAME)
  let raw
  try {
    raw = asRecord(JSON.parse(await readFile(file, 'utf8')))
  } catch {
    return
  }
  const listed = Array.isArray(raw.skills) ? raw.skills.filter((item) => asRecord(item).id !== id) : []
  await writeFile(file, JSON.stringify({ ...raw, skills: listed }, null, 2) + '\n', 'utf8')
}

/**
 * 中央库列表：用户根 ∪ 种子根（同 id 用户赢）。
 * @param {string} contentRoot
 */
export async function listLibrary(contentRoot) {
  const libraryRoot = libraryRootOf(contentRoot)
  const seedRoot = seedsRootOf()
  const catalog = await readCatalog(contentRoot)
  const userIds = await idsUnder(libraryRoot)
  const seedIds = await idsUnder(seedRoot)
  const ids = [...new Set([...userIds, ...seedIds])].sort((left, right) => left.localeCompare(right))
  const skills = []
  for (const id of ids) {
    const userDir = join(libraryRoot, id)
    const editable = userIds.includes(id)
    const dir = editable ? userDir : join(seedRoot, id)
    const meta = await readSkillMeta(dir, id)
    const files = await listSkillFiles(dir)
    const versions = await listVersions(contentRoot, id)
    const updatedAt = await mtimeOf(dir)
    skills.push({
      ...meta,
      source: editable ? 'user' : 'seed',
      editable,
      templates: catalog.templatesById.get(id) ?? [],
      fileCount: files.length,
      bytes: files.reduce((sum, file) => sum + file.size, 0),
      digest: files.length === 0 ? '' : digestOfSkillFiles(files),
      versionCount: versions.versions.length,
      versionBytes: versions.totalBytes,
      updatedAt,
    })
  }
  return { skills, catalogError: catalog.error }
}

/** 目录最近修改时间（取 `SKILL.md`，缺则取目录本身）。 */
async function mtimeOf(dir) {
  for (const target of [join(dir, SKILL_MAIN_FILE), dir]) {
    try {
      return (await stat(target)).mtime.toISOString()
    } catch {
      /* 继续 */
    }
  }
  return ''
}

/** 解析技能的生效目录（用户根优先）；找不到返回空串。 */
export async function resolveSkillDir(contentRoot, id) {
  const skillId = safeSkillIdOf(id)
  if (skillId === '') return ''
  const userDir = skillDirOf(libraryRootOf(contentRoot), skillId)
  if (await isSkillDir(userDir)) return userDir
  const seedDir = join(seedsRootOf(), skillId)
  if (await isSkillDir(seedDir)) return seedDir
  return ''
}

/**
 * 技能详情：文件树 + 版本摘要 + 模板归属。
 * @param {string} contentRoot
 * @param {string} id
 */
export async function readSkillDetail(contentRoot, id) {
  const skillId = safeSkillIdOf(id)
  if (skillId === '') throw modelError('SKILL_INVALID', '技能 id 必须是小写 kebab-case。')
  const dir = await resolveSkillDir(contentRoot, skillId)
  if (dir === '') throw modelError('SKILL_NOT_FOUND', '中央库里没有这个技能；可以先从种子导入或新建。')
  const editable = await isRealDir(skillDirOf(libraryRootOf(contentRoot), skillId))
  const meta = await readSkillMeta(dir, skillId)
  const { tree, files } = await readSkillTree(dir)
  const versions = await listVersions(contentRoot, skillId)
  const catalog = await readCatalog(contentRoot)
  return {
    ...meta,
    source: editable ? 'user' : 'seed',
    editable,
    templates: catalog.templatesById.get(skillId) ?? [],
    tree,
    fileCount: files.length,
    bytes: files.reduce((sum, file) => sum + file.size, 0),
    digest: files.length === 0 ? '' : digestOfSkillFiles(files),
    versions: versions.versions,
    versionBytes: versions.totalBytes,
    historyRootReady: Boolean(await pathInfo(historyRootOf(contentRoot))),
  }
}

/**
 * 读单个文件（文本给 utf8，二进制给 base64；超过内联上限只给元数据）。
 * @param {string} contentRoot
 * @param {string} id
 * @param {string} rel
 */
export async function readSkillFile(contentRoot, id, rel) {
  const skillId = safeSkillIdOf(id)
  const safe = relOrNull(rel)
  if (skillId === '' || safe === null || safe === '') {
    throw modelError('SKILL_PATH_INVALID', '文件路径不合法：只允许技能目录内的相对路径。')
  }
  const dir = await resolveSkillDir(contentRoot, skillId)
  if (dir === '') throw modelError('SKILL_NOT_FOUND', '中央库里没有这个技能。')
  const full = join(dir, safe)
  if (!isWithin(dir, full)) throw modelError('SKILL_PATH_INVALID', '文件路径越界。')
  let info
  try {
    info = await lstat(full)
  } catch {
    throw modelError('SKILL_NOT_FOUND', '这个文件不存在，可能刚被改名或删除。')
  }
  if (info.isSymbolicLink()) throw modelError('SKILL_PATH_INVALID', '不跟随符号链接。')
  if (!info.isFile()) throw modelError('SKILL_INVALID', '目标不是文件。')
  const content = await readFile(full)
  const binary = isBinaryFile(safe, content)
  const files = await listSkillFiles(dir)
  const out = {
    rel: safe,
    size: content.length,
    binary,
    digest: digestOfSkillFiles(files),
    fileDigest: digestOfSkillFiles([{ rel: safe, content }]),
    inline: content.length <= SKILL_INLINE_MAX_BYTES,
    content: '',
    encoding: binary ? 'base64' : 'utf8',
    truncated: false,
  }
  if (out.inline) out.content = binary ? content.toString('base64') : content.toString('utf8')
  else out.truncated = true
  return out
}

/** 路径必须落在目录内（防 `..` 归一后越界）。 */
function isWithin(dir, path) {
  const root = resolve(dir)
  const target = resolve(path)
  return target === root || target.startsWith(root + sep)
}

/** 逐段检查祖先不要是符号链接（避免绕过技能目录边界）。 */
async function assertNoSymlinkAncestors(dir, rel) {
  const parts = rel.split('/')
  let current = resolve(dir)
  for (let index = 0; index < parts.length; index += 1) {
    current = join(current, parts[index])
    if (!isWithin(dir, current)) throw modelError('SKILL_PATH_INVALID', '文件路径越界。')
    let info
    try {
      info = await lstat(current)
    } catch {
      return
    }
    if (index < parts.length - 1 && info.isSymbolicLink()) {
      throw modelError('SKILL_PATH_INVALID', '路径中间存在符号链接；技能目录内不允许链接。')
    }
  }
}

/** 可写技能目录：必须是中央库里的真实目录（种子 / 链接 / 缺失都拒绝）。 */
async function writableSkillDir(contentRoot, id) {
  const skillId = safeSkillIdOf(id)
  if (skillId === '') throw modelError('SKILL_INVALID', '技能 id 必须是小写 kebab-case。')
  const dir = skillDirOf(libraryRootOf(contentRoot), skillId)
  let info
  try {
    info = await lstat(dir)
  } catch {
    throw modelError('SKILL_NOT_FOUND', '中央库里没有这个技能；先从种子导入或新建。')
  }
  if (info.isSymbolicLink()) throw modelError('SKILL_INVALID', '中央库里的技能目录是符号链接，不能写。')
  if (!info.isDirectory()) throw modelError('SKILL_INVALID', '中央库里的技能路径不是目录。')
  return dir
}

/** 读目录当前摘要（写入前做乐观并发校验）。 */
export async function readDirDigest(dir) {
  const files = await listSkillFiles(dir)
  return files.length === 0 ? '' : digestOfSkillFiles(files)
}

/** 用内存里的文件清单同步整个目录（写失败回滚用；不跟随符号链接）。 */
async function syncTree(dir, files) {
  const wanted = new Map(files.map((file) => [file.rel, file]))
  const existing = await listSkillFiles(dir)
  for (const file of existing) {
    if (!wanted.has(file.rel)) await rm(join(dir, file.rel), { force: true }).catch(() => {})
  }
  for (const file of files) {
    const full = join(dir, file.rel)
    await mkdir(dirname(full), { recursive: true })
    await writeFile(full, file.content)
  }
  await pruneEmptyDirs(dir)
}

/** 从下往上删掉空目录（恢复旧版本后清理已不存在的 references 等）。 */
async function pruneEmptyDirs(dir) {
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.isSymbolicLink()) continue
    const child = join(dir, entry.name)
    await pruneEmptyDirs(child)
    try {
      if ((await readdir(child)).length === 0) await rm(child, { recursive: true, force: true })
    } catch {
      /* 目录已消失：忽略 */
    }
  }
}

/** 摘要不一致就抛 409（写入路径的唯一并发校验点）。 */
function assertFreshDigest(expected, current) {
  if (typeof expected !== 'string' || expected !== current) {
    throw modelError('SKILL_STALE', '技能在读取后发生了变化，请刷新后再试。')
  }
}

/**
 * 写一个文件（保存 / 追加 / 新建 / 上传）。
 *
 * @param {{ contentRoot: string, id: string, rel: string, content: string | Buffer,
 *   encoding?: 'utf8' | 'base64', append?: boolean, createOnly?: boolean,
 *   baseDigest: string, operator?: 'user' | 'agent', reason?: string, action?: string }} input
 */
export async function writeSkillFile(input) {
  const dir = await writableSkillDir(input?.contentRoot, input?.id)
  const safe = relOrNull(input?.rel)
  if (safe === null || safe === '') throw modelError('SKILL_PATH_INVALID', '文件路径不合法：只允许技能目录内的相对路径。')
  await assertNoSymlinkAncestors(dir, safe)
  const before = await listSkillFiles(dir)
  const currentDigest = before.length === 0 ? '' : digestOfSkillFiles(before)
  assertFreshDigest(input?.baseDigest, currentDigest)

  const target = join(dir, safe)
  let existing = null
  try {
    existing = await lstat(target)
  } catch {
    existing = null
  }
  if (existing !== null && existing.isSymbolicLink()) throw modelError('SKILL_PATH_INVALID', '不跟随符号链接。')
  if (existing !== null && existing.isDirectory()) throw modelError('SKILL_INVALID', '目标是一个目录；要覆盖请先删除目录。')
  if (existing !== null && input.createOnly === true) {
    throw modelError('SKILL_EXISTS', '同名文件已存在；请直接打开编辑，不要重复新建。')
  }

  const rawContent = input?.encoding === 'base64'
    ? Buffer.from(String(input?.content ?? ''), 'base64')
    : Buffer.from(String(input?.content ?? ''), 'utf8')
  const buffer = input?.append === true && existing !== null
    ? Buffer.concat([await readFile(target), rawContent])
    : rawContent
  if (buffer.length > SKILL_FILE_MAX_BYTES) {
    throw modelError('SKILL_FILE_TOO_LARGE', '单个文件超过上限（' + Math.floor(SKILL_FILE_MAX_BYTES / 1024 / 1024) + ' MB）。')
  }
  const totalBytes = before.reduce((sum, file) => sum + (file.rel === safe ? 0 : file.size), 0) + buffer.length
  if (totalBytes > SKILL_DIR_MAX_BYTES) {
    throw modelError('SKILL_TOO_LARGE', '技能目录超过上限（' + Math.floor(SKILL_DIR_MAX_BYTES / 1024 / 1024) + ' MB）。')
  }

  const binary = isBinaryFile(safe, buffer)
  const after = before.filter((file) => file.rel !== safe)
  after.push({ rel: safe, content: buffer, size: buffer.length, binary })
  after.sort((left, right) => left.rel.localeCompare(right.rel))
  const digest = digestOfSkillFiles(after)

  const manifest = await snapshotVersion({
    contentRoot: input.contentRoot,
    id: input.id,
    operator: input.operator,
    reason: input.reason,
    action: input.action ?? (existing === null ? 'create' : 'save'),
    baseDigest: currentDigest,
    digest,
    beforeFiles: before,
    afterFiles: after,
  })
  try {
    await mkdir(dirname(target), { recursive: true })
    if (input.createOnly === true) await writeFile(target, buffer, { flag: 'wx' })
    else await writeFile(target, buffer)
  } catch (error) {
    await syncTree(dir, before).catch(() => {})
    await rm(join(historyRootOf(input.contentRoot), String(input.id), manifest.version), { recursive: true, force: true }).catch(() => {})
    throw modelError('SKILL_WRITE_FAILED', '写入技能文件失败；已回滚到写入前的状态。')
  }
  await pruneVersions(input.contentRoot, input.id)
  return { id: input.id, rel: safe, digest, version: manifest.version, action: manifest.action, binary }
}

/**
 * 新建目录（技能内的子目录）。
 * @param {{ contentRoot: string, id: string, rel: string, baseDigest: string, operator?: string, reason?: string }} input
 */
export async function createDirectory(input) {
  const dir = await writableSkillDir(input?.contentRoot, input?.id)
  const safe = relOrNull(input?.rel)
  if (safe === null || safe === '') throw modelError('SKILL_PATH_INVALID', '目录路径不合法。')
  await assertNoSymlinkAncestors(dir, safe)
  const before = await listSkillFiles(dir)
  const currentDigest = before.length === 0 ? '' : digestOfSkillFiles(before)
  assertFreshDigest(input?.baseDigest, currentDigest)
  const target = join(dir, safe)
  const info = await pathInfo(target)
  if (info !== null) throw modelError('SKILL_EXISTS', '同名文件或目录已存在。')
  const manifest = await snapshotVersion({
    contentRoot: input.contentRoot,
    id: input.id,
    operator: input.operator,
    reason: input.reason,
    action: 'mkdir',
    baseDigest: currentDigest,
    digest: currentDigest,
    beforeFiles: before,
    afterFiles: before,
  })
  try {
    await mkdir(target, { recursive: true })
  } catch (error) {
    await rm(join(historyRootOf(input.contentRoot), String(input.id), manifest.version), { recursive: true, force: true }).catch(() => {})
    throw modelError('SKILL_WRITE_FAILED', '新建目录失败；技能内容未改动。')
  }
  await pruneVersions(input.contentRoot, input.id)
  return { id: input.id, rel: safe, version: manifest.version, action: 'mkdir' }
}

/**
 * 删除文件 / 子目录 / 技能根。
 * - `SKILL.md` 永远受保护；包含 `SKILL.md` 的目录也受保护（不能借删目录绕过）；
 * - 技能根删除只由页面在用户确认后调用（agent 入口不暴露）。
 */
export async function deleteEntry(input) {
  const dir = await writableSkillDir(input?.contentRoot, input?.id)
  const safe = relOrNull(input?.rel)
  if (safe === null) throw modelError('SKILL_PATH_INVALID', '删除路径不合法。')
  const before = await listSkillFiles(dir)
  const currentDigest = before.length === 0 ? '' : digestOfSkillFiles(before)
  assertFreshDigest(input?.baseDigest, currentDigest)

  if (safe === '') {
    // 技能根：整目录删除（版本快照一并清掉；已转链接的项目会断链，由项目视图修复）。
    await rm(dir, { recursive: true, force: true })
    await rm(join(historyRootOf(input.contentRoot), String(input.id)), { recursive: true, force: true }).catch(() => {})
    await removeCatalogEntry(input.contentRoot, input.id).catch(() => {})
    return { id: input.id, rel: '', digest: '', version: '', action: 'delete-skill' }
  }
  if (safe === SKILL_MAIN_FILE) {
    throw modelError('SKILL_DELETE_PROTECTED', '`SKILL.md` 不能删除或改名；只能修改内容。')
  }
  const protectedPrefix = safe + '/'
  if (before.some((file) => file.rel === safe || file.rel.startsWith(protectedPrefix))) {
    const target = join(dir, safe)
    const info = await pathInfo(target)
    if (info !== null && info.isDirectory()) {
      const inside = before.some((file) => file.rel.startsWith(protectedPrefix))
      if (inside) throw modelError('SKILL_DELETE_PROTECTED', '这个目录里包含受保护的文件（如 `SKILL.md`），不能整目录删除。')
    }
  }
  const target = join(dir, safe)
  const info = await pathInfo(target)
  if (info === null) throw modelError('SKILL_NOT_FOUND', '目标文件或目录不存在。')
  if (info.isSymbolicLink()) throw modelError('SKILL_PATH_INVALID', '不跟随符号链接。')
  const after = before.filter((file) => file.rel !== safe && !file.rel.startsWith(safe + '/'))
  const digest = after.length === 0 ? '' : digestOfSkillFiles(after)
  const manifest = await snapshotVersion({
    contentRoot: input.contentRoot,
    id: input.id,
    operator: input.operator,
    reason: input.reason,
    action: 'delete',
    baseDigest: currentDigest,
    digest,
    beforeFiles: before,
    afterFiles: after,
  })
  try {
    await rm(target, { recursive: true, force: true })
  } catch (error) {
    await syncTree(dir, before).catch(() => {})
    throw modelError('SKILL_WRITE_FAILED', '删除失败；已回滚到删除前的状态。')
  }
  await pruneVersions(input.contentRoot, input.id)
  return { id: input.id, rel: safe, digest, version: manifest.version, action: 'delete' }
}

/**
 * 重命名 / 移动文件、子目录，或（`from === ''`）重命名整个技能。
 */
export async function renameEntry(input) {
  const dir = await writableSkillDir(input?.contentRoot, input?.id)
  const from = relOrNull(input?.from)
  const to = relOrNull(input?.to)
  if (from === null || to === null || to === '') throw modelError('SKILL_PATH_INVALID', '重命名路径不合法。')
  const before = await listSkillFiles(dir)
  const currentDigest = before.length === 0 ? '' : digestOfSkillFiles(before)
  assertFreshDigest(input?.baseDigest, currentDigest)

  if (from === '') {
    // 技能根重命名：新 id 不能与现有技能 / 种子冲突。
    const nextId = safeSkillIdOf(input?.to)
    if (nextId === '') throw modelError('SKILL_INVALID', '技能 id 必须是小写 kebab-case。')
    const targetDir = skillDirOf(libraryRootOf(input.contentRoot), nextId)
    if ((await pathInfo(targetDir)) !== null) throw modelError('SKILL_EXISTS', '同名技能已存在。')
    if ((await pathInfo(join(seedsRootOf(), nextId))) !== null) throw modelError('SKILL_EXISTS', '种子库里已有同名技能，请换一个 id。')
    try {
      await rename(dir, targetDir)
      await rm(join(historyRootOf(input.contentRoot), String(input.id)), { recursive: true, force: true }).catch(() => {})
      await removeCatalogEntry(input.contentRoot, input.id).catch(() => {})
    } catch (error) {
      throw modelError('SKILL_WRITE_FAILED', '重命名技能失败；原目录仍在。')
    }
    return { id: nextId, from: '', to: nextId, digest: currentDigest, version: '', action: 'rename-skill' }
  }

  if (from === SKILL_MAIN_FILE) throw modelError('SKILL_DELETE_PROTECTED', '`SKILL.md` 不能删除或改名；只能修改内容。')
  if (to === SKILL_MAIN_FILE) throw modelError('SKILL_DELETE_PROTECTED', '不能把别的文件改名成 `SKILL.md`。')
  if (before.some((file) => file.rel === from || file.rel.startsWith(from + '/'))) {
    const info = await pathInfo(join(dir, from))
    if (info !== null && info.isDirectory() && before.some((file) => file.rel.startsWith(from + '/'))) {
      throw modelError('SKILL_DELETE_PROTECTED', '目录里有 `SKILL.md`，不能整目录改名。')
    }
  }
  await assertNoSymlinkAncestors(dir, to)
  const source = join(dir, from)
  const target = join(dir, to)
  const info = await pathInfo(source)
  if (info === null) throw modelError('SKILL_NOT_FOUND', '源文件或目录不存在。')
  if (info.isSymbolicLink()) throw modelError('SKILL_PATH_INVALID', '不跟随符号链接。')
  if ((await pathInfo(target)) !== null) throw modelError('SKILL_EXISTS', '目标路径已存在。')

  const after = before
    .filter((file) => file.rel !== from && !file.rel.startsWith(from + '/'))
    .concat(before
      .filter((file) => file.rel === from || file.rel.startsWith(from + '/'))
      .map((file) => ({ ...file, rel: to + file.rel.slice(from.length) })))
    .sort((left, right) => left.rel.localeCompare(right.rel))
  const digest = digestOfSkillFiles(after)
  const manifest = await snapshotVersion({
    contentRoot: input.contentRoot,
    id: input.id,
    operator: input.operator,
    reason: input.reason,
    action: 'rename',
    baseDigest: currentDigest,
    digest,
    beforeFiles: before,
    afterFiles: after,
  })
  try {
    await mkdir(dirname(target), { recursive: true })
    await rename(source, target)
  } catch (error) {
    await syncTree(dir, before).catch(() => {})
    throw modelError('SKILL_WRITE_FAILED', '重命名失败；已回滚到重命名前的状态。')
  }
  await pruneVersions(input.contentRoot, input.id)
  return { id: input.id, from, to, digest, version: manifest.version, action: 'rename' }
}

/** 默认 SKILL.md 内容（新建技能用）。 */
function defaultSkillText(id, name, description) {
  const label = name === '' ? id : name
  return [
    '---',
    'name: ' + label,
    'description: ' + description,
    'version: 0.1.0',
    '---',
    '',
    '# ' + label,
    '',
    description,
    '',
  ].join('\n')
}

/**
 * 新建技能（空壳或从种子导入）。目标 id 已存在（用户根或种子）都拒绝。
 */
export async function createSkill(input) {
  const contentRoot = input?.contentRoot
  const id = safeSkillIdOf(input?.id)
  if (id === '') throw modelError('SKILL_INVALID', '技能 id 必须是小写 kebab-case（字母 / 数字 / 连字符）。')
  const libraryRoot = libraryRootOf(contentRoot)
  const target = skillDirOf(libraryRoot, id)
  if ((await pathInfo(target)) !== null) throw modelError('SKILL_EXISTS', '中央库里已有同名技能。')
  const fromSeed = input?.fromSeed === true
  // 种子冲突只挡「新建」：从种子导入本来就该有同名种子（否则「导入」永远 409）。
  if (!fromSeed && (await pathInfo(join(seedsRootOf(), id))) !== null) {
    throw modelError('SKILL_EXISTS', '种子库里已有同名技能；请用「从种子导入」再编辑。')
  }
  const sourceDir = fromSeed ? join(seedsRootOf(), safeSkillIdOf(input?.seedId) || id) : ''
  if (fromSeed && (await pathInfo(sourceDir)) === null) throw modelError('SKILL_NOT_FOUND', '种子库里没有这个技能。')
  try {
    await mkdir(target, { recursive: true })
    if (fromSeed) await cp(sourceDir, target, { recursive: true, force: false, errorOnExist: false })
    else await writeFile(join(target, SKILL_MAIN_FILE), defaultSkillText(id, asString(input?.name), asString(input?.description)), 'utf8')
  } catch (error) {
    await rm(target, { recursive: true, force: true }).catch(() => {})
    throw modelError('SKILL_WRITE_FAILED', '新建技能失败；未留下部分目录。')
  }
  const files = await listSkillFiles(target)
  const digest = files.length === 0 ? '' : digestOfSkillFiles(files)
  const manifest = await snapshotVersion({
    contentRoot,
    id,
    operator: input?.operator,
    reason: input?.reason,
    action: fromSeed ? 'import' : 'create',
    baseDigest: '',
    digest,
    beforeFiles: [],
    afterFiles: files,
  })
  const templates = Array.isArray(input?.templates)
    ? input.templates.filter((value) => typeof value === 'string' && value.trim() !== '').map((value) => value.trim())
    : []
  await writeCatalogEntry(contentRoot, id, templates).catch(() => {})
  await pruneVersions(contentRoot, id)
  return { id, digest, version: manifest.version, action: manifest.action, editable: true, templates }
}

/** 从种子导入到中央库（已存在拒绝）。 */
export async function importSeed(input) {
  const id = safeSkillIdOf(input?.id)
  if (id === '') throw modelError('SKILL_INVALID', '技能 id 必须是小写 kebab-case。')
  const target = skillDirOf(libraryRootOf(input?.contentRoot), id)
  if ((await pathInfo(target)) !== null) throw modelError('SKILL_EXISTS', '中央库里已有这个技能；直接编辑即可。')
  const source = join(seedsRootOf(), id)
  if ((await pathInfo(source)) === null) throw modelError('SKILL_NOT_FOUND', '种子库里没有这个技能。')
  return await createSkill({
    contentRoot: input?.contentRoot,
    id,
    fromSeed: true,
    seedId: id,
    operator: input?.operator,
    reason: asString(input?.reason) || '从插件种子导入到中央库',
    templates: input?.templates,
  })
}

/** 设置模板归属（写用户 catalog；不动技能内容）。 */
export async function assignTemplates(input) {
  const id = safeSkillIdOf(input?.id)
  if (id === '') throw modelError('SKILL_INVALID', '技能 id 必须是小写 kebab-case。')
  if ((await resolveSkillDir(input?.contentRoot, id)) === '') throw modelError('SKILL_NOT_FOUND', '没有这个技能。')
  const templates = Array.isArray(input?.templates)
    ? [...new Set(input.templates.filter((value) => typeof value === 'string' && value.trim() !== '').map((value) => value.trim()))].sort()
    : []
  await writeCatalogEntry(input?.contentRoot, id, templates)
  return { id, templates }
}

/**
 * 恢复到一个旧版本：把旧版本文件写回技能目录，并生成一个新版本。
 * 快照缺失 / 坏 manifest → SKILL_VERSION_NOT_FOUND（不猜）。
 */
export async function restoreVersion(input) {
  const contentRoot = input?.contentRoot
  const id = safeSkillIdOf(input?.id)
  if (id === '') throw modelError('SKILL_INVALID', '技能 id 必须是小写 kebab-case。')
  const manifest = await readVersionManifest(contentRoot, id, input?.version)
  if (manifest === null) throw modelError('SKILL_VERSION_NOT_FOUND', '这个版本不存在或清单损坏，无法恢复。')
  const snapshot = await readSnapshotFiles(contentRoot, id, manifest.version)
  if (snapshot.length === 0) throw modelError('SKILL_VERSION_NOT_FOUND', '这个版本没有可恢复的文件快照。')
  const dir = skillDirOf(libraryRootOf(contentRoot), id)
  const before = (await pathInfo(dir)) !== null ? await listSkillFiles(dir) : []
  const currentDigest = before.length === 0 ? '' : digestOfSkillFiles(before)
  assertFreshDigest(input?.baseDigest, currentDigest)
  const digest = digestOfSkillFiles(snapshot)
  const next = await snapshotVersion({
    contentRoot,
    id,
    operator: input?.operator,
    reason: asString(input?.reason) || '恢复到版本 ' + manifest.version,
    action: 'restore',
    baseDigest: currentDigest,
    digest,
    beforeFiles: before,
    afterFiles: snapshot,
    restoredFrom: manifest.version,
  })
  try {
    await mkdir(dir, { recursive: true })
    await syncTree(dir, snapshot)
  } catch (error) {
    await syncTree(dir, before).catch(() => {})
    await rm(join(historyRootOf(contentRoot), id, next.version), { recursive: true, force: true }).catch(() => {})
    throw modelError('SKILL_WRITE_FAILED', '恢复失败；已回滚到恢复前的状态。')
  }
  await pruneVersions(contentRoot, id)
  return { id, digest, version: next.version, action: 'restore', restoredFrom: manifest.version }
}

/** 相对路径拼接（项目展示用）。 */
export function relativeOf(from, to) {
  return relative(from, to)
}
