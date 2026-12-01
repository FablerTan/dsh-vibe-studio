/**
 * dsh-vibe-studio — client Model：任务（job）状态与请求
 *
 * 写盘任务走 jobId + 增量日志（INV-6）：起任务 → 轮询 state?job=&since= → 终态取结果。
 * 日志只在内存里保留最近 LOG_MAX_LINES 行（与 host 侧上限同量级，防止 UI 无界增长）。
 * 本文件不碰 React（轮询循环在 ViewModel 里）。
 */

/** 任务终态（host 状态机：queued → running → done | failed | cancelled）。 */
const JOB_TERMINAL_STATUS = { done: true, failed: true, cancelled: true }

/** 日志在 client 内存里的行数上限。 */
const LOG_MAX_LINES = 400

function isJobTerminal(status) {
  return JOB_TERMINAL_STATUS[asString(status)] === true
}

/** 归一化 state 信封（host 已保证形状，这里仍然防御式丢坏行）。 */
function normalizeJob(payload) {
  const record = asRecord(payload)
  if (record === undefined) return null
  const lines = []
  for (const line of Array.isArray(record.lines) ? record.lines : []) {
    // host 的日志行是 `{ n, text }`（带行号，便于 since 增量读）；字符串形状留着给旧 host / 探针。
    if (typeof line === 'string') {
      lines.push(line)
      continue
    }
    const entry = asRecord(line)
    const text = entry === undefined ? '' : asString(entry.text)
    if (text !== '') lines.push(text)
  }
  const result = asRecord(record.result)
  const plan = result === undefined ? null : normalizePlan(result.plan)
  const error = asRecord(record.error)
  const changed = result === undefined ? 0 : Number(result.changed)
  const skipped = result === undefined ? 0 : Number(result.skipped)
  // 覆盖数（R-31 / D35）：host 的 apply 结果才有；旧 host / plan 任务按 0 处理。
  const overwritten = result === undefined ? 0 : Number(result.overwritten)
  return {
    jobId: asString(record.jobId),
    status: asString(record.status) || 'running',
    next: typeof record.next === 'number' && record.next > 0 ? record.next : 0,
    lines,
    truncated: record.truncated === true,
    plan,
    outcome: result === undefined
      ? null
      : {
        changed: Number.isFinite(changed) ? changed : 0,
        skipped: Number.isFinite(skipped) ? skipped : 0,
        overwritten: Number.isFinite(overwritten) ? overwritten : 0,
      },
    error: error === undefined
      ? null
      : { code: asString(error.code) || 'JOB_FAILED', message: asString(error.message) || '任务失败。' },
    degraded: record.degraded === true,
    // 会话交接（R-11）：host 增量字段；旧 host 不发时为 null。
    handover: normalizeHandover(record.handover),
    finishedAt: asString(record.finishedAt),
  }
}

/** 增量日志合并（滚动窗口，超上限丢最旧的）。 */
function appendLines(current, incoming) {
  const base = Array.isArray(current) ? current : []
  const extra = Array.isArray(incoming) ? incoming : []
  if (extra.length === 0) return base
  const merged = base.concat(extra)
  return merged.length > LOG_MAX_LINES ? merged.slice(merged.length - LOG_MAX_LINES) : merged
}

/**
 * 起任务：canonical 路径由 action 决定（POST /projects/operations/plan|apply → { jobId }，202）。
 * 请求体不再带 action（由路径表达）；旧插件级 /run 只是 host 的 alias，client 不调。
 */
async function startRun(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const path = asString(settings.action) === 'apply' ? PROJECTS_PATHS.apply : PROJECTS_PATHS.plan
  const value = await requestEnvelope(path, {
    method: 'POST',
    body: { kind: settings.kind, input: settings.input },
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '无法启动任务。',
  })
  const record = asRecord(value) ?? {}
  const jobId = asString(record.jobId)
  if (jobId === '') throw apiErrorOf('host 没有返回 jobId；任务未启动。', 'INVALID_RESPONSE')
  return { jobId }
}

/** 轮询任务状态与增量日志：GET /projects/jobs?job=&since=。 */
async function fetchJobState(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const jobId = asString(settings.jobId)
  if (jobId === '') throw apiErrorOf('缺少 jobId，无法查询任务状态。', 'INVALID_INPUT')
  const since = typeof settings.since === 'number' && settings.since > 0 ? settings.since : 0
  const value = await requestEnvelope(PROJECTS_PATHS.jobs + '?job=' + encodeURIComponent(jobId) + '&since=' + String(since), {
    method: 'GET',
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '读取任务状态失败。',
  })
  return normalizeJob(value)
}

/** 取消任务（幂等；取消是尽力而为，失败不阻塞 UI）。 */
async function requestCancel(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const jobId = asString(settings.jobId)
  if (jobId === '') return { jobId: '', status: '' }
  const value = await requestEnvelope(PROJECTS_PATHS.cancel, {
    method: 'POST',
    body: { jobId },
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '取消任务失败。',
  })
  const record = asRecord(value) ?? {}
  return { jobId: asString(record.jobId) || jobId, status: asString(record.status) }
}
