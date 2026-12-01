/**
 * dsh-vibe-studio — host sketches Model：页面读面（只读）
 *
 * 旁注 / 设计说明 / 尺寸三个文件的只读解析，目录清单 index.json 的容错解析，页面清单与单页读取。
 * 全部零写入（INV-5）：坏文件只降级成错误说明，绝不阻断页面打开、也不重命名任何文件。
 *
 * 从 sketch.js 拆出来（v0.106.0）：常量与格式归一留在 sketch.js（单一来源），这里只放 IO。
 */

import { lstat, readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { modelError } from '../../../kernel/errors.js'
import {
  PAGE_EXT,
  ANNOTATIONS_EXT,
  NOTES_EXT,
  SIZE_EXT,
  INDEX_FORMAT,
  MAX_INDEX_BYTES,
  PAGE_STATUS_VALUES,
  ANNOTATIONS_FORMAT,
  MAX_NOTES_BYTES,
  MAX_NOTE_BLOCKS,
  MAX_NOTE_HEADING_LENGTH,
  MAX_NOTE_BODY_LENGTH,
  MAX_NOTE_SUMMARY_LENGTH,
  NOTES_FORMAT,
  SIZE_FORMAT,
  MAX_SIZE_BYTES,
  SIZE_MIN_WIDTH,
  SIZE_MAX_WIDTH,
  SIZE_MIN_HEIGHT,
  SIZE_MAX_HEIGHT,
  MAX_PAGES,
  MAX_ANNOTATIONS,
  isRecord,
  isEnoent,
  isKebab,
  digestOf,
  sketchDirOf,
  pagePathOf,
  annotationsPathOf,
  notesPathOf,
  sizePathOf,
  indexPathOf,
  inspectReadableHtml,
  titleOfHtml,
  ratioOfHtml,
  sceneOfHtml,
  normalizeAnnotation,
} from './sketch.js'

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
export function normalizeSizeDocument(raw, filePath) {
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
export async function readPageFile(file) {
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
