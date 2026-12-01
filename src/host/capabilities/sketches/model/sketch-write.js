/**
 * dsh-vibe-studio — host sketches Model：页面写面（用户点击后才有）
 *
 * 保存旁注 / 保存尺寸 / 删除页面，以及它们的目录链与摘要守卫：`.vibe-studio` 与 `sketch` 必须是真目录
 * （符号链接一律拒绝，不写穿），两个 baseDigest 分别挡页面 / 旁注 / 尺寸的并发修改。
 * 写面只写 .annotations.json / .size.json，或按用户两次点击删除 <id>.html + 同名旁注 / 说明 / 尺寸。
 *
 * 从 sketch.js 拆出来（v0.106.0）：读面在 sketch-read.js，常量与格式归一留在 sketch.js。
 */

import { lstat, mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { modelError } from '../../../kernel/errors.js'
import {
  SKETCH_DIR,
  PAGE_EXT,
  ANNOTATIONS_EXT,
  SIZE_EXT,
  SIZE_FORMAT,
  MAX_SIZE_BYTES,
  MAX_PAGES,
  isRecord,
  isEnoent,
  digestOf,
  sketchDirOf,
  pagePathOf,
  annotationsPathOf,
  notesPathOf,
  sizePathOf,
  serializeSavableAnnotations,
} from './sketch.js'
import {
  normalizeSizeDocument,
  readPageFile,
} from './sketch-read.js'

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
