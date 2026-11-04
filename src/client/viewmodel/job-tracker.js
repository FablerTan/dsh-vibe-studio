/**
 * dsh-vibe-studio — client ViewModel：任务跟踪器（创建 / 纳管共用）
 *
 * 写盘任务统一走 jobId + 增量日志轮询（INV-6）：起任务 → 轮询 state?job=&since= → 终态。
 * 抽成一份，避免创建子页与纳管子页各写一套轮询（两套必然漂移；INV-7 的精神）。
 *
 * 纪律：
 *  - token 由调用方持有（`isCurrent()`）：用户返回 / 取消 / 重新提交后，旧任务的结果一律不落地；
 *  - 日志按滚动窗口合并，不随行数无界增长；
 *  - 终态一定回调一次：done → onDone，failed → onFailure，cancelled → 返回 'cancelled'。
 * 本文件不碰 React、不碰 DOM（状态更新通过回调交给调用方）。
 */

const POLL_INTERVAL_MS = 700

function delay(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, typeof ms === 'number' && ms >= 0 ? ms : 0)
  })
}

/**
 * 起任务并轮询到终态。
 * @param {{
 *   action: 'plan' | 'apply',
 *   kind: 'create' | 'adopt',
 *   input: unknown,
 *   fetchImpl?: Function,
 *   pollIntervalMs?: number,
 *   isCurrent: () => boolean,
 *   onSnapshot?: (snapshot: any) => void,
 *   onDone?: (snapshot: any) => void,
 *   onFailure?: (failure: any) => void,
 * }} options
 * @returns {Promise<'done' | 'failed' | 'cancelled' | 'stale'>}
 */
async function trackJob(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const isCurrent = typeof settings.isCurrent === 'function' ? settings.isCurrent : () => true
  const pollIntervalMs = typeof settings.pollIntervalMs === 'number' && settings.pollIntervalMs >= 0
    ? settings.pollIntervalMs
    : POLL_INTERVAL_MS

  let jobId = ''
  try {
    const started = await startRun({
      action: settings.action,
      kind: settings.kind,
      input: settings.input,
      fetchImpl: settings.fetchImpl,
    })
    jobId = started.jobId
  } catch (failure) {
    if (!isCurrent()) return 'stale'
    if (typeof settings.onFailure === 'function') settings.onFailure(failure)
    return 'failed'
  }
  if (!isCurrent()) return 'stale'

  let since = 0
  let lines = []
  for (;;) {
    await delay(pollIntervalMs)
    if (!isCurrent()) return 'stale'
    let snapshot
    try {
      snapshot = await fetchJobState({ jobId, since, fetchImpl: settings.fetchImpl })
    } catch (failure) {
      if (!isCurrent()) return 'stale'
      if (typeof settings.onFailure === 'function') settings.onFailure(failure)
      return 'failed'
    }
    if (!isCurrent()) return 'stale'
    if (snapshot === null) continue
    since = snapshot.next
    lines = appendLines(lines, snapshot.lines)
    const merged = { ...snapshot, lines }
    if (typeof settings.onSnapshot === 'function') settings.onSnapshot(merged)
    if (!isJobTerminal(snapshot.status)) continue
    if (snapshot.status === 'failed') {
      if (typeof settings.onFailure === 'function') {
        settings.onFailure(snapshot.error === null ? { code: 'JOB_FAILED', message: '任务失败。' } : snapshot.error)
      }
      return 'failed'
    }
    if (snapshot.status === 'cancelled') return 'cancelled'
    if (typeof settings.onDone === 'function') settings.onDone(merged)
    return 'done'
  }
}
