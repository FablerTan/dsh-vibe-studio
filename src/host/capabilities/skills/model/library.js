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

import { lstat, mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises'
import { join, resolve, sep } from 'node:path'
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
  SKILL_INLINE_MAX_BYTES,
  historyRootOf,
  libraryRootOf,
  relOrNull,
  safeSkillIdOf,
  seedsRootOf,
  skillDirOf,
} from './library-paths.js'
import { listVersions } from './versions.js'

/** catalog 文件名。 */
export const CATALOG_FILENAME = 'catalog.json'

/** 技能主文件名（不可删除 / 重命名）。 */
export const SKILL_MAIN_FILE = 'SKILL.md'

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

export function asString(value) {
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
export async function writeCatalogEntry(contentRoot, id, templates) {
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
export async function removeCatalogEntry(contentRoot, id) {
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

/** 路径必须落在目录内（防 `..` 归一后越界）。 */
export function isWithin(dir, path) {
  const root = resolve(dir)
  const target = resolve(path)
  return target === root || target.startsWith(root + sep)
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
