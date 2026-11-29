/**
 * dsh-vibe-studio — 技能版本快照与恢复（host skills Model 层，R-107 / 提案 0105）
 *
 * 每次写入（用户 / agent）落一份**整目录快照**：
 *   `<contentRoot>/skills/.history/<id>/<versionId>/manifest.json` + `files/<rel>...`
 *
 * 口径（INV-1：版本清单只有这一份，不另写 `.audit.jsonl`）：
 *  - manifest 记时间 / 操作者 / 原因 / 动作 / 前后摘要 / 文件清单（增 / 改 / 删）/ 父版本；
 *  - 版本**不存 diff 文本**：diff 由 `版本快照 vs 父版本快照` 按需计算，避免磁盘随写入平方增长；
 *  - 恢复 = 把旧版本文件写回技能目录，并**生成一个新版本**（不吞历史、不重写旧 manifest）；
 *  - 保留策略：每技能版本总量 **50 MB**，超出淘汰最旧（至少留最新一份）。
 *
 * 坏 manifest / 坏版本目录只跳过（INV-3：版本列表坏一条不影响其余）。
 */
import { mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { digestOfContent, listSkillFiles, parseFrontmatter } from '../../../kernel/skill-files.js'
import {
  SKILL_VERSION_MAX_BYTES,
  historyRootOf,
  relOrNull,
  safeRelOf,
  safeSkillIdOf,
  skillDirOf,
  libraryRootOf,
} from './library-paths.js'

/** manifest 格式标识（读版本时按它判坏）。 */
export const VERSION_FORMAT = 'skill-version/v1'

/** 版本 id 前缀之外的随机后缀长度。 */
const VERSION_SUFFIX_LENGTH = 6

/** diff 单文件行数上限（超过只给摘要，避免一次请求返回巨大 JSON）。 */
const DIFF_MAX_LINES = 400

/** diff 计算的行数上限（LCS 是 O(n*m)，超过改走「整段替换」）。 */
const DIFF_LCS_MAX_CELLS = 250000

/** manifest 单文件大小上限（坏 / 超大 manifest 视为坏条目）。 */
const MANIFEST_MAX_BYTES = 256 * 1024

/** 时间戳片段：`YYYYMMDDTHHMMSSmmmZ`（可排序）。 */
function stampOf(date) {
  const iso = date.toISOString()
  return iso.replace(/[-:]/g, '').replace(/\.(\d{3})Z$/, '$1Z')
}

/**
 * 生成版本 id：`20261129T101010123Z-a1b2c3`（时间前缀可排序，后缀防同毫秒冲突）。
 * @param {Date} [date]
 */
export function versionIdOf(date = new Date()) {
  const suffix = Math.random().toString(16).slice(2, 2 + VERSION_SUFFIX_LENGTH).padEnd(VERSION_SUFFIX_LENGTH, '0')
  return stampOf(date) + '-' + suffix
}

/** 版本目录：`<history>/<id>/<versionId>`。 */
export function versionDirOf(contentRoot, id, versionId) {
  return join(historyRootOf(contentRoot), id, versionId)
}

/** 版本排序键（时间前缀）。 */
function versionOrderOf(version) {
  return String(version ?? '')
}

/** 版本身份校验：只收本模块生成形状的 id（防止路径穿越）。 */
export function safeVersionIdOf(value) {
  const id = typeof value === 'string' ? value.trim() : ''
  return /^\d{8}T\d{9}Z-[0-9a-f]{6}$/.test(id) ? id : ''
}

/** 递归算目录字节数（不跟随符号链接）。 */
async function dirBytesOf(dir) {
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return 0
  }
  let total = 0
  for (const entry of entries) {
    const full = join(dir, entry.name)
    if (entry.isSymbolicLink()) continue
    if (entry.isDirectory()) {
      total += await dirBytesOf(full)
      continue
    }
    try {
      total += (await stat(full)).size
    } catch {
      /* 已消失：忽略 */
    }
  }
  return total
}

/** 读一个 manifest；坏 / 超大 / 格式不对返回 null。 */
async function readManifestFile(path) {
  let text
  try {
    const info = await stat(path)
    if (info.size > MANIFEST_MAX_BYTES) return null
    text = await readFile(path, 'utf8')
  } catch {
    return null
  }
  let raw
  try {
    raw = JSON.parse(text)
  } catch {
    return null
  }
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null
  if (raw.format !== VERSION_FORMAT) return null
  const version = safeVersionIdOf(raw.version)
  if (version === '') return null
  const files = Array.isArray(raw.files)
    ? raw.files.filter((file) => file !== null && typeof file === 'object' && typeof file.rel === 'string')
    : []
  return {
    format: VERSION_FORMAT,
    skill: typeof raw.skill === 'string' ? raw.skill : '',
    version,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : '',
    operator: raw.operator === 'agent' ? 'agent' : 'user',
    reason: typeof raw.reason === 'string' ? raw.reason : '',
    action: typeof raw.action === 'string' ? raw.action : '',
    baseDigest: typeof raw.baseDigest === 'string' ? raw.baseDigest : '',
    digest: typeof raw.digest === 'string' ? raw.digest : '',
    parent: typeof raw.parent === 'string' ? raw.parent : '',
    restoredFrom: typeof raw.restoredFrom === 'string' ? raw.restoredFrom : '',
    counts: {
      added: Number.isInteger(raw.counts?.added) ? raw.counts.added : 0,
      modified: Number.isInteger(raw.counts?.modified) ? raw.counts.modified : 0,
      deleted: Number.isInteger(raw.counts?.deleted) ? raw.counts.deleted : 0,
      total: Number.isInteger(raw.counts?.total) ? raw.counts.total : files.length,
    },
    bytes: Number.isInteger(raw.bytes) ? raw.bytes : 0,
    files: files.map((file) => ({
      rel: String(file.rel),
      status: file.status === 'added' || file.status === 'deleted' || file.status === 'modified' ? file.status : 'unchanged',
      size: Number.isInteger(file.size) ? file.size : 0,
      binary: file.binary === true,
      sha256: typeof file.sha256 === 'string' ? file.sha256 : '',
    })),
  }
}

/** 版本摘要（列表用；不含文件内容）。 */
function summaryOf(manifest, snapshotBytes) {
  return {
    version: manifest.version,
    createdAt: manifest.createdAt,
    operator: manifest.operator,
    reason: manifest.reason,
    action: manifest.action,
    digest: manifest.digest,
    baseDigest: manifest.baseDigest,
    parent: manifest.parent,
    restoredFrom: manifest.restoredFrom,
    counts: manifest.counts,
    bytes: manifest.bytes,
    snapshotBytes,
    fileCount: manifest.files.length,
  }
}

/**
 * 列某技能的全部版本（新 → 旧）。
 * @param {string} contentRoot
 * @param {string} id
 */
export async function listVersions(contentRoot, id) {
  const skillId = safeSkillIdOf(id)
  if (skillId === '') return { versions: [], totalBytes: 0 }
  const dir = join(historyRootOf(contentRoot), skillId)
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return { versions: [], totalBytes: 0 }
  }
  const versions = []
  let totalBytes = 0
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.isSymbolicLink()) continue
    const version = safeVersionIdOf(entry.name)
    if (version === '') continue
    const manifest = await readManifestFile(join(dir, entry.name, 'manifest.json'))
    if (manifest === null) continue
    const snapshotBytes = await dirBytesOf(join(dir, entry.name))
    totalBytes += snapshotBytes
    versions.push(summaryOf(manifest, snapshotBytes))
  }
  versions.sort((left, right) => versionOrderOf(right.version).localeCompare(versionOrderOf(left.version)))
  return { versions, totalBytes }
}

/** 读一个完整 manifest（含文件清单）；坏条目返回 null。 */
export async function readVersionManifest(contentRoot, id, versionId) {
  const skillId = safeSkillIdOf(id)
  const version = safeVersionIdOf(versionId)
  if (skillId === '' || version === '') return null
  return await readManifestFile(join(versionDirOf(contentRoot, skillId, version), 'manifest.json'))
}

/**
 * 读一个版本快照里的全部文件（内容 + 大小 + 二进制标记）。
 * @returns {Promise<Array<{ rel: string, content: Buffer, size: number, binary: boolean }>>}
 */
export async function readSnapshotFiles(contentRoot, id, versionId) {
  const skillId = safeSkillIdOf(id)
  const version = safeVersionIdOf(versionId)
  if (skillId === '' || version === '') return []
  return await listSkillFiles(join(versionDirOf(contentRoot, skillId, version), 'files'))
}

/** 读快照里的单个文件内容；不存在 / 非法路径返回 null。 */
export async function readSnapshotFile(contentRoot, id, versionId, rel) {
  const safe = relOrNull(rel)
  if (safe === null || safe === '') return null
  const files = await readSnapshotFiles(contentRoot, id, versionId)
  return files.find((file) => file.rel === safe) ?? null
}

/** 由内容算文件状态（增 / 改 / 删），用于 manifest 的文件清单。 */
function filesStateOf(beforeFiles, afterFiles) {
  const before = new Map((Array.isArray(beforeFiles) ? beforeFiles : []).map((file) => [file.rel, file]))
  const after = new Map((Array.isArray(afterFiles) ? afterFiles : []).map((file) => [file.rel, file]))
  const rels = [...new Set([...before.keys(), ...after.keys()])].sort((left, right) => left.localeCompare(right))
  const files = []
  const counts = { added: 0, modified: 0, deleted: 0, total: 0 }
  for (const rel of rels) {
    const previous = before.get(rel)
    const next = after.get(rel)
    let status = 'unchanged'
    if (previous === undefined && next !== undefined) status = 'added'
    else if (previous !== undefined && next === undefined) status = 'deleted'
    else if (digestOfContent(previous.content) !== digestOfContent(next.content) || previous.binary !== next.binary) status = 'modified'
    if (status === 'added') counts.added += 1
    if (status === 'modified') counts.modified += 1
    if (status === 'deleted') counts.deleted += 1
    counts.total += 1
    const source = next ?? previous
    files.push({
      rel,
      status,
      size: source.size,
      binary: source.binary,
      sha256: digestOfContent(source.content),
    })
  }
  return { files, counts }
}

/**
 * 生成一份版本快照（写 `.history/<id>/<versionId>/`）。
 * **调用顺序**：先校验 → 本函数（快照 = 写入后的状态）→ 再写技能目录；
 * 写目录失败时调用方用内存里的 `beforeFiles` 回滚，不依赖旧快照。
 *
 * @param {{ contentRoot: string, id: string, operator?: 'user'|'agent', reason?: string, action?: string,
 *   digest: string, baseDigest?: string, beforeFiles?: Array<any>, afterFiles: Array<any>,
 *   restoredFrom?: string }} input
 * @returns {Promise<Record<string, any>>} 归一化后的 manifest
 */
export async function snapshotVersion(input) {
  const contentRoot = String(input?.contentRoot ?? '')
  const id = safeSkillIdOf(input?.id)
  if (id === '') throw new Error('snapshotVersion: 非法技能 id')
  const afterFiles = Array.isArray(input?.afterFiles) ? input.afterFiles : []
  const beforeFiles = Array.isArray(input?.beforeFiles) ? input.beforeFiles : []
  const version = versionIdOf(new Date())
  const previous = await listVersions(contentRoot, id)
  const parent = previous.versions.length === 0 ? '' : previous.versions[0].version
  const { files, counts } = filesStateOf(beforeFiles, afterFiles)
  const manifest = {
    format: VERSION_FORMAT,
    skill: id,
    version,
    createdAt: new Date().toISOString(),
    operator: input?.operator === 'agent' ? 'agent' : 'user',
    reason: typeof input?.reason === 'string' ? input.reason : '',
    action: typeof input?.action === 'string' ? input.action : 'save',
    baseDigest: typeof input?.baseDigest === 'string' ? input.baseDigest : '',
    digest: typeof input?.digest === 'string' ? input.digest : '',
    parent,
    restoredFrom: typeof input?.restoredFrom === 'string' ? input.restoredFrom : '',
    counts,
    bytes: afterFiles.reduce((sum, file) => sum + (Number.isInteger(file.size) ? file.size : file.content?.length ?? 0), 0),
    files,
  }
  const target = versionDirOf(contentRoot, id, version)
  const filesDir = join(target, 'files')
  try {
    await mkdir(filesDir, { recursive: true })
    for (const file of afterFiles) {
      const safe = relOrNull(file.rel)
      if (safe === null || safe === '') continue
      const full = join(filesDir, safe)
      await mkdir(join(full, '..'), { recursive: true })
      await writeFile(full, file.content)
    }
    await writeFile(join(target, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8')
  } catch (error) {
    await rm(target, { recursive: true, force: true }).catch(() => {})
    throw error
  }
  return manifest
}

/**
 * 淘汰旧版本：每技能版本总量超过上限时从最旧开始删，至少保留最新一份。
 * @returns {Promise<{ removed: string[], totalBytes: number }>}
 */
export async function pruneVersions(contentRoot, id, limitBytes = SKILL_VERSION_MAX_BYTES) {
  const skillId = safeSkillIdOf(id)
  if (skillId === '') return { removed: [], totalBytes: 0 }
  const listed = await listVersions(contentRoot, skillId)
  let totalBytes = listed.totalBytes
  const removed = []
  // 最旧在末尾；从末尾删，保留第一份（最新）。
  for (let index = listed.versions.length - 1; index >= 1 && totalBytes > limitBytes; index -= 1) {
    const entry = listed.versions[index]
    try {
      await rm(versionDirOf(contentRoot, skillId, entry.version), { recursive: true, force: true })
      totalBytes -= entry.snapshotBytes
      removed.push(entry.version)
    } catch {
      /* 删不掉就停：下一轮再试，不阻塞写入 */
      break
    }
  }
  return { removed, totalBytes }
}

/** 把文件内容切成行（保留行尾差异给 diff 判断）。 */
function linesOf(content) {
  return String(content).replace(/\r\n/g, '\n').split('\n')
}

/**
 * 行级 diff：先裁公共前后缀，再在预算内做 LCS；超预算按「整段替换」。
 * @returns {Array<{ op: ' '|'-'|'+', text: string }>}
 */
function lineDiff(beforeText, afterText) {
  const before = linesOf(beforeText)
  const after = linesOf(afterText)
  let head = 0
  while (head < before.length && head < after.length && before[head] === after[head]) head += 1
  let tail = 0
  while (
    tail < before.length - head
    && tail < after.length - head
    && before[before.length - 1 - tail] === after[after.length - 1 - tail]
  ) tail += 1
  const left = before.slice(head, before.length - tail)
  const right = after.slice(head, after.length - tail)
  const out = []
  for (let index = 0; index < head; index += 1) out.push({ op: ' ', text: before[index] })
  if (left.length * right.length <= DIFF_LCS_MAX_CELLS) {
    const rows = left.length + 1
    const cols = right.length + 1
    const table = new Uint32Array(rows * cols)
    for (let i = left.length - 1; i >= 0; i -= 1) {
      for (let j = right.length - 1; j >= 0; j -= 1) {
        table[i * cols + j] = left[i] === right[j]
          ? table[(i + 1) * cols + (j + 1)] + 1
          : Math.max(table[(i + 1) * cols + j], table[i * cols + (j + 1)])
      }
    }
    let i = 0
    let j = 0
    while (i < left.length && j < right.length) {
      if (left[i] === right[j]) {
        out.push({ op: ' ', text: left[i] })
        i += 1
        j += 1
      } else if (table[(i + 1) * cols + j] >= table[i * cols + (j + 1)]) {
        out.push({ op: '-', text: left[i] })
        i += 1
      } else {
        out.push({ op: '+', text: right[j] })
        j += 1
      }
    }
    while (i < left.length) {
      out.push({ op: '-', text: left[i] })
      i += 1
    }
    while (j < right.length) {
      out.push({ op: '+', text: right[j] })
      j += 1
    }
  } else {
    for (const line of left) out.push({ op: '-', text: line })
    for (const line of right) out.push({ op: '+', text: right.length > 0 ? line : line })
  }
  for (let index = 0; index < tail; index += 1) out.push({ op: ' ', text: before[before.length - tail + index] })
  return out
}

/**
 * 单版本 diff：与父版本快照比较（父版本不存在时视为空）。
 * 二进制文件只给状态，不给文本行。
 * @returns {Promise<{ version: string, parent: string, files: Array<Record<string, any>>, truncated: boolean }>}
 */
export async function versionDiff(contentRoot, id, manifest) {
  const parentFiles = manifest.parent === ''
    ? []
    : await readSnapshotFiles(contentRoot, id, manifest.parent)
  const currentFiles = await readSnapshotFiles(contentRoot, id, manifest.version)
  const parentByRel = new Map(parentFiles.map((file) => [file.rel, file]))
  const currentByRel = new Map(currentFiles.map((file) => [file.rel, file]))
  const out = []
  let truncated = false
  for (const entry of manifest.files) {
    if (entry.status === 'unchanged') continue
    const before = parentByRel.get(entry.rel)
    const after = currentByRel.get(entry.rel)
    const lines = []
    if (entry.binary) {
      out.push({ rel: entry.rel, status: entry.status, binary: true, added: 0, removed: 0, lines: [], truncated: false })
      continue
    }
    const beforeText = before === undefined ? '' : before.content.toString('utf8')
    const afterText = after === undefined ? '' : after.content.toString('utf8')
    let diff = lineDiff(beforeText, afterText)
    if (diff.length > DIFF_MAX_LINES) {
      diff = diff.slice(0, DIFF_MAX_LINES)
      truncated = true
    }
    for (const line of diff) {
      if (line.op === '+' || line.op === '-') lines.push(line)
    }
    out.push({
      rel: entry.rel,
      status: entry.status,
      binary: false,
      added: lines.filter((line) => line.op === '+').length,
      removed: lines.filter((line) => line.op === '-').length,
      lines: diff,
      truncated: diff.length >= DIFF_MAX_LINES,
    })
  }
  return { version: manifest.version, parent: manifest.parent, files: out, truncated }
}

/** 读技能正文里的元数据（列表 / 详情用；坏 frontmatter 只回落 id）。 */
export async function readSkillMetaOf(dir, id) {
  let text = ''
  try {
    text = await readFile(join(dir, 'SKILL.md'), 'utf8')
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

/** 技能目录的大小与文件数（详情用）。 */
export async function skillFootprintOf(dir) {
  const files = await listSkillFiles(dir)
  return { files: files.length, bytes: files.reduce((sum, file) => sum + file.size, 0) }
}

/** 中央库根下的技能目录；不跟随符号链接（技能目录本身是链接时视为不可写）。 */
export function safeLibrarySkillDir(contentRoot, id) {
  const skillId = safeSkillIdOf(id)
  if (skillId === '') return ''
  return skillDirOf(libraryRootOf(contentRoot), skillId)
}
