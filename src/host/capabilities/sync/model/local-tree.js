/**
 * dsh-vibe-studio — 本地清单（host sync Model 层，R-115 / 提案 0114）
 *
 * 把整个 `<contentRoot>` 扫成「相对路径 → 内容摘要」，作为三方比较的本地一列。
 * 与技能库的目录遍历（`kernel/skill-files.js`）口径不同：这里**不排除点开头目录**
 * （`.agents/skills` 与 `skills/.history` 都是要同步的内容），只排除操作系统垃圾文件。
 *
 * 纪律：
 *  - 不跟随符号链接（内容根里的链接不参与同步，避免把集合之外的东西读进来 / 写出去）；
 *  - 单文件与整树都有上限：超限进 `skipped` / 直接抛 `SYNC_TOO_LARGE`，**不静默截断**；
 *  - 只读，不建目录、不写盘。
 */
import { lstat, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { modelError } from '../../../kernel/errors.js'
import { fileDigestOf } from '../../../kernel/hash-file.js'

/** 单文件上限（技能单文件上限是 8 MB；这里给到 16 MB 以覆盖二进制资源）。 */
export const SYNC_MAX_FILE_BYTES = 16 * 1024 * 1024

/** 整树上限。 */
export const SYNC_MAX_TOTAL_BYTES = 256 * 1024 * 1024

/** 操作系统垃圾文件（同步没有意义，两边都忽略）。 */
export const SYNC_IGNORED_NAMES = new Set(['.DS_Store', 'Thumbs.db', 'Thumbs.db:encryptable', 'desktop.ini'])

/**
 * 扫描本地内容根。
 * @param {{
 *   root: string,
 *   maxFileBytes?: number,
 *   maxTotalBytes?: number,
 *   digestOf?: (path: string) => Promise<{ sha256: string, size: number }>,
 * }} input
 * @returns {Promise<{
 *   root: string,
 *   files: Map<string, { sha256: string, size: number, mtime: string }>,
 *   skipped: Array<{ rel: string, code: string, message: string }>,
 *   bytes: number,
 *   dirs: number,
 * }>}
 */
export async function scanLocalTree(input) {
  const record = input !== null && typeof input === 'object' ? input : {}
  const root = typeof record.root === 'string' ? record.root : ''
  if (root === '') throw modelError('SYNC_LOCAL_ERROR', '读不到内容资源根：检查 DSH_HOME 与 assetsRoot 配置。')
  const maxFileBytes = Number.isFinite(record.maxFileBytes) ? record.maxFileBytes : SYNC_MAX_FILE_BYTES
  const maxTotalBytes = Number.isFinite(record.maxTotalBytes) ? record.maxTotalBytes : SYNC_MAX_TOTAL_BYTES
  const digestOf = typeof record.digestOf === 'function' ? record.digestOf : fileDigestOf
  const files = new Map()
  const skipped = []
  let bytes = 0
  let dirs = 0

  async function walk(dir, prefix) {
    let entries
    try {
      entries = await readdir(dir, { withFileTypes: true })
    } catch (error) {
      const code = error !== null && typeof error === 'object' ? String(error.code ?? '') : ''
      if (code === 'ENOENT') return
      throw modelError('SYNC_LOCAL_ERROR', '读内容根目录失败：' + (prefix === '' ? '根目录' : prefix) + '。')
    }
    for (const entry of entries) {
      const rel = prefix === '' ? entry.name : prefix + '/' + entry.name
      if (SYNC_IGNORED_NAMES.has(entry.name)) continue
      const full = join(dir, entry.name)
      if (entry.isSymbolicLink()) {
        skipped.push({ rel, code: 'SYNC_LOCAL_ERROR', message: '符号链接不参与同步。' })
        continue
      }
      if (entry.isDirectory()) {
        dirs += 1
        await walk(full, rel)
        continue
      }
      if (!entry.isFile()) continue
      let info
      try {
        info = await lstat(full)
      } catch {
        skipped.push({ rel, code: 'SYNC_LOCAL_ERROR', message: '读不到文件状态。' })
        continue
      }
      if (info.size > maxFileBytes) {
        skipped.push({
          rel,
          code: 'SYNC_FILE_TOO_LARGE',
          message: '单个文件超过上限（' + Math.round(maxFileBytes / (1024 * 1024)) + ' MB），已跳过。',
        })
        continue
      }
      if (bytes + info.size > maxTotalBytes) {
        throw modelError('SYNC_TOO_LARGE', '内容根超过上限（' + Math.round(maxTotalBytes / (1024 * 1024)) + ' MB），先清理不再使用的版本或二进制资源。')
      }
      let digest
      try {
        digest = await digestOf(full)
      } catch {
        skipped.push({ rel, code: 'SYNC_LOCAL_ERROR', message: '读不到文件内容。' })
        continue
      }
      files.set(rel, {
        sha256: digest.sha256,
        size: digest.size,
        mtime: info.mtime instanceof Date ? info.mtime.toISOString() : '',
      })
      bytes += digest.size
    }
  }

  await walk(root, '')
  return { root, files, skipped, bytes, dirs }
}
