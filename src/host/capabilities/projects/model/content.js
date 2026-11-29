/**
 * dsh-vibe-studio — 内容资源根的合并视图（host projects Model 层，R-104 / 提案 0103）
 *
 * 内容资产分两层，本文件只做「多根 union + 同 id 用户赢」的通用部分：
 *  - 用户根：`<DSH_HOME>/vibe-studio/<kind>/`（可编辑、优先）；
 *  - 种子根：插件包 `src/assets/<kind>/`（只读兜底）。
 *
 * 模板与技能的语义留在 template.js / skills.js；这里只提供三件事：
 *  - `rootsOf(value)`：`string | string[]` → 去重后的非空根列表（顺序即优先级）；
 *  - `idsUnder(roots, accept)`：跨根列出 id，同 id 只出现一次（先出现的根赢），结果排序；
 *  - `dirUnder(roots, id)`：第一个真正含该 id 目录的绝对路径（找不到返回空串）。
 *
 * 纪律：只读、不建目录、不写盘；id 一律按「单个目录名」校验，含 `/`、`\`、`.`、`..` 一律拒绝
 * （用户根是用户手写的，路径穿越必须在这里拦住，INV-5 的反面）。
 */
import { lstat, readdir } from 'node:fs/promises'
import { join } from 'node:path'

/** 把 `string | string[]` 归一化为去重后的根列表；非字符串项丢弃。 */
export function rootsOf(value) {
  const raw = Array.isArray(value) ? value : [value]
  const out = []
  for (const item of raw) {
    const root = typeof item === 'string' ? item.trim() : ''
    if (root === '' || out.includes(root)) continue
    out.push(root)
  }
  return out
}

/** 目录判定（不跟随符号链接的失败都按「不是目录」处理）。 */
export async function isDir(path) {
  try {
    return (await lstat(path)).isDirectory()
  } catch {
    return false
  }
}

/** id 必须是单个安全的目录名。 */
export function safeIdOf(id) {
  const value = typeof id === 'string' ? id.trim() : ''
  if (value === '' || value === '.' || value === '..') return ''
  if (value.includes('/') || value.includes('\\') || value.includes('\0')) return ''
  return value
}

/**
 * 跨根列出目录 id：按根顺序收集，同 id 只记首个，最终排序（根为空时与只读种子完全一致）。
 * @param {string | string[]} roots
 * @param {(name: string, dir: string) => Promise<boolean> | boolean} accept
 */
export async function idsUnder(roots, accept) {
  const seen = new Set()
  for (const root of rootsOf(roots)) {
    let entries
    try {
      entries = await readdir(root, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith('.')) continue
      const id = safeIdOf(entry.name)
      if (id === '' || seen.has(id)) continue
      const dir = join(root, id)
      const ok = accept === undefined ? true : await accept(id, dir)
      if (ok === true) seen.add(id)
    }
  }
  return [...seen].sort()
}

/** 解析 id 的生效目录：第一个含该目录的根；找不到返回空串。 */
export async function dirUnder(roots, id) {
  const safe = safeIdOf(id)
  if (safe === '') return ''
  for (const root of rootsOf(roots)) {
    const dir = join(root, safe)
    if (await isDir(dir)) return dir
  }
  return ''
}
