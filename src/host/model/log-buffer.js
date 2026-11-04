/**
 * dsh-vibe-studio — 有界日志缓冲（host Model 层）
 *
 * 任务日志只在内存里：行号从 1 单调递增，保留最近 maxLines 行或 maxBytes 字节
 * （先到为准，超出丢最旧并记 dropped）。前端用 since 游标增量取，
 * 被截断时返回 truncated 与 firstN，避免"看起来没日志"。
 *
 * 只依赖 node: 内置（这里其实只用 Buffer）。
 */

/**
 * @param {{ maxLines?: number, maxBytes?: number }} [options]
 */
export function createLogBuffer(options = {}) {
  const maxLines = Number.isInteger(options.maxLines) && options.maxLines > 0 ? options.maxLines : 2000
  const maxBytes = Number.isInteger(options.maxBytes) && options.maxBytes > 0 ? options.maxBytes : 256 * 1024
  /** @type {{ n: number, text: string, bytes: number }[]} */
  const entries = []
  let bytes = 0
  let nextN = 1
  let dropped = 0

  function trim() {
    while (entries.length > maxLines || (bytes > maxBytes && entries.length > 1)) {
      const removed = entries.shift()
      if (removed === undefined) return
      bytes -= removed.bytes
      dropped += 1
    }
  }

  return {
    /**
     * 追加一行（末尾换行会被去掉，日志行不带换行符）。
     * @param {unknown} text
     * @returns {number} 该行的行号
     */
    push(text) {
      const line = String(text === null || text === undefined ? '' : text).replace(/\r?\n$/, '')
      const entry = { n: nextN, text: line, bytes: Buffer.byteLength(line, 'utf8') }
      nextN += 1
      entries.push(entry)
      bytes += entry.bytes
      trim()
      return entry.n
    },
    /**
     * 增量读：返回行号大于 since 的行。
     * @param {number} [since]
     */
    read(since = 0) {
      const from = Number.isInteger(since) && since >= 0 ? since : 0
      const firstN = entries.length === 0 ? nextN : entries[0].n
      const lines = entries.filter((entry) => entry.n > from).map((entry) => ({ n: entry.n, text: entry.text }))
      return {
        lines,
        firstN,
        next: nextN,
        // 客户端游标落后于缓冲窗口：中间有行已被丢弃。
        truncated: from > 0 && from < firstN - 1,
      }
    },
    get length() {
      return entries.length
    },
    get dropped() {
      return dropped
    },
  }
}
