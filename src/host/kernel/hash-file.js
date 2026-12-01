/**
 * dsh-vibe-studio — 摘要原语（host kernel）
 *
 * 同一份 sha256 口径被两处共用：技能版本与乐观并发（`skill-files.js` 的整目录摘要 / 单文件摘要）
 * 与资源根同步（`sync` 能力的本地清单与同步基线）。两套哈希算法迟早漂移，所以只留这一份（INV-1）。
 *
 * 纪律：只读；不建目录、不写盘；读失败原样抛给调用方（是否降级由能力自己决定，INV-3）。
 */
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'

/** 字节摘要（sha256 hex）。 */
export function sha256Of(content) {
  return createHash('sha256').update(content).digest('hex')
}

/**
 * 分段摘要：按给定顺序把若干段喂进同一个 sha256。
 * 用于「相对路径 + 分隔符 + 内容」这种拼接口径（与逐次 update 等价）。
 * @param {Array<string | Buffer>} parts
 * @returns {string}
 */
export function sha256OfParts(parts) {
  const hash = createHash('sha256')
  for (const part of Array.isArray(parts) ? parts : []) hash.update(part)
  return hash.digest('hex')
}

/**
 * 文件摘要：`{ sha256, size }`。
 * @param {string} path
 */
export async function fileDigestOf(path) {
  const content = await readFile(path)
  return { sha256: sha256Of(content), size: content.length }
}
