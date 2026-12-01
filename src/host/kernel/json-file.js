/**
 * dsh-vibe-studio — 本机 JSON 数据文件（host kernel）
 *
 * 插件的本机数据（任务库、页面存储、同步配置与基线）形状都是「一个 JSON 文件」：
 * 读不到 / 坏了要降级成默认值，写要原子（tmp + rename）且可选权限位（凭据 0600）。
 * 这套 IO 口径只在这里实现一次，能力只声明自己的格式与降级默认值。
 *
 * 纪律：只读写给定文件；缺目录由 writeJsonFile 自己 `mkdir -p`；读失败不抛（返回 fallback + error）。
 */
import { chmod, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { randomUUID } from 'node:crypto'

/**
 * 读一个 JSON 文件：不存在 / 解析失败 / 形状不是对象都不抛，返回 `{ value, error }`。
 * @param {string} file
 * @param {Record<string, unknown>} fallback
 * @returns {Promise<{ value: Record<string, any>, error: { code: string, message: string } | null }>}
 */
export async function readJsonFile(file, fallback) {
  const base = fallback !== null && typeof fallback === 'object' && !Array.isArray(fallback) ? fallback : {}
  let text
  try {
    text = await readFile(file, 'utf8')
  } catch (error) {
    if (error !== null && typeof error === 'object' && error.code === 'ENOENT') return { value: { ...base }, error: null }
    return { value: { ...base }, error: { code: 'READ_FAILED', message: '读取本机数据失败：' + file + '。' } }
  }
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    return { value: { ...base }, error: { code: 'BAD_JSON', message: '本机数据文件不是合法 JSON：' + file + '。' } }
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { value: { ...base }, error: { code: 'BAD_SHAPE', message: '本机数据文件不是 JSON 对象：' + file + '。' } }
  }
  return { value: parsed, error: null }
}

/**
 * 原子写一个 JSON 文件（tmp + rename；可选权限位）。
 * @param {string} file
 * @param {unknown} value
 * @param {{ mode?: number }} [options]
 */
export async function writeJsonFile(file, value, options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  await mkdir(dirname(file), { recursive: true })
  const tmp = file + '.' + randomUUID() + '.tmp'
  await writeFile(tmp, JSON.stringify(value, null, 2) + '\n', 'utf8')
  if (Number.isInteger(settings.mode)) {
    try {
      await chmod(tmp, settings.mode)
    } catch {
      /* 权限位失败不影响数据本身（Windows / 受限文件系统） */
    }
  }
  await rename(tmp, file)
}
