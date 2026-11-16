/**
 * dsh-vibe-studio — 配对码（host Controller 层，R-25 / 提案 0083 §3）
 *
 * 内存里的**一次性码**：6 位、TTL 120 秒、最多 5 次尝试；同一时刻只有一个有效码
 * （桌面每点一次「生成配对码」都会让旧码立刻失效）。
 *
 * 纪律：
 *  - 码只活在内存：进程重启即失效，不写盘（写盘的只有设备摘要，见 devices-store）。
 *  - 校验失败按次数累加，达到上限就锁死这个码——必须回桌面重新生成，防止 6 位码被穷举。
 *  - 这里不碰 token / 设备库：配对成功后由调用方生成 token 并落库（职责单一）。
 */
import {
  REMOTE_PAIR_MAX_ATTEMPTS,
  REMOTE_PAIR_TTL_MS,
  createPairCode,
} from '../model/protocol.js'

/**
 * @param {{ now?: () => number, ttlMs?: number, maxAttempts?: number, createCode?: () => string }} [options]
 */
export function createPairing(options) {
  const record = options !== null && typeof options === 'object' ? options : {}
  const now = typeof record.now === 'function' ? record.now : () => Date.now()
  const ttlMs = Number.isInteger(record.ttlMs) && record.ttlMs > 0 ? record.ttlMs : REMOTE_PAIR_TTL_MS
  const maxAttempts = Number.isInteger(record.maxAttempts) && record.maxAttempts > 0 ? record.maxAttempts : REMOTE_PAIR_MAX_ATTEMPTS
  const createCode = typeof record.createCode === 'function' ? record.createCode : createPairCode

  /** @type {{ code: string, expiresAt: number, attempts: number } | null} */
  let current = null

  /** 清掉过期码（读状态时顺带做，避免「显示有效其实早过期」）。 */
  function prune() {
    if (current === null) return
    if (current.expiresAt <= now()) current = null
  }

  return {
    ttlMs,
    maxAttempts,
    /** 生成新码（旧码立即失效）。 */
    start() {
      const code = String(createCode())
      const expiresAt = now() + ttlMs
      current = { code, expiresAt, attempts: 0 }
      return { code, expiresAt: new Date(expiresAt).toISOString(), ttlMs }
    },
    /** 当前码状态（不含码本身）。 */
    status() {
      prune()
      if (current === null) {
        return { active: false, expiresAt: '', remainingMs: 0, attemptsLeft: maxAttempts }
      }
      return {
        active: true,
        expiresAt: new Date(current.expiresAt).toISOString(),
        remainingMs: Math.max(0, current.expiresAt - now()),
        attemptsLeft: Math.max(0, maxAttempts - current.attempts),
      }
    },
    /** 当前码原文（只给 may-verify 的内部路径用，不进 admin 读面）。 */
    codeOf() {
      prune()
      return current === null ? undefined : current.code
    },
    /** 立刻作废（桌面点「取消」）。 */
    cancel() {
      const had = current !== null
      current = null
      return had
    },
    /**
     * 校验并消费：成功即作废；失败按原因给码。
     * @param {unknown} input
     * @returns {{ ok: true } | { ok: false, code: string, message: string }}
     */
    verify(input) {
      const code = typeof input === 'string' ? input.trim() : ''
      prune()
      if (current === null) {
        return { ok: false, code: 'REMOTE_PAIR_EXPIRED', message: '配对码已失效；请在桌面重新生成。' }
      }
      if (code !== '' && code === current.code) {
        current = null
        return { ok: true }
      }
      current.attempts += 1
      return outcomeOf()
    },
  }

  /** 失败后的统一出口：用尽次数就锁死，否则按「码不对」回。 */
  function outcomeOf() {
    if (current !== null && current.attempts >= maxAttempts) {
      current = null
      return { ok: false, code: 'REMOTE_PAIR_ATTEMPTS', message: '配对码尝试次数已用尽；请在桌面重新生成。' }
    }
    return { ok: false, code: 'REMOTE_PAIR_INVALID', message: '配对码不正确。' }
  }
}
