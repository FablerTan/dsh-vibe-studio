/**
 * dsh-vibe-studio — client kernel：HTTP 信封与错误（各能力共用）
 *
 * client 只经 host 路由通信（INV-2）；所有调用共用同一个信封解析：
 * 成功 = { ok: true, value }，失败 = { ok: false, error: { code, message } }。
 * 网络 / 契约 / 服务端三类失败都收敛成带 code 的 StudioApiError，UI 只按 code 选文案。
 * 本文件不碰 React、不碰 DOM。
 */

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : undefined
}

function asString(value) {
  return typeof value === 'string' ? value : ''
}

/** client 侧错误（code 来自 host 错误信封或本文件的网络 / 契约分类）。 */
class StudioApiError extends Error {
  constructor(message, code) {
    super(message)
    this.name = 'StudioApiError'
    this.code = typeof code === 'string' && code !== '' ? code : 'UNKNOWN'
  }
}

function apiErrorOf(message, code) {
  return new StudioApiError(message, code)
}

function isAbortError(error) {
  return error !== null && typeof error === 'object' && error.name === 'AbortError'
}

/**
 * 发一次请求并按信封解析，返回 value。
 * @param {string} path 相对路由前缀的路径（如 /projects）
 * @param {{ method?: string, body?: unknown, fetchImpl?: Function, signal?: AbortSignal, failureMessage?: string }} [options]
 */
async function requestEnvelope(path, options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const fetchImpl = settings.fetchImpl ?? (typeof fetch === 'function' ? fetch : undefined)
  if (typeof fetchImpl !== 'function') {
    throw apiErrorOf('当前环境没有 fetch，无法访问插件 host 半身。', 'NO_FETCH')
  }
  const failureMessage = asString(settings.failureMessage) || '请求失败；请稍后重试。'
  const hasBody = settings.body !== undefined
  const headers = { accept: 'application/json' }
  if (hasBody) headers['content-type'] = 'application/json'
  const init = { method: asString(settings.method) || 'GET', headers }
  if (hasBody) init.body = JSON.stringify(settings.body)
  if (settings.signal !== undefined) init.signal = settings.signal

  let response
  try {
    response = await fetchImpl(apiUrl(path), init)
  } catch (error) {
    if (isAbortError(error)) throw error
    throw apiErrorOf(failureMessage + '：插件 host 半身不可达。', 'NETWORK')
  }
  if (response === null || typeof response !== 'object' || typeof response.json !== 'function') {
    throw apiErrorOf(failureMessage + '：响应无法解析。', 'INVALID_RESPONSE')
  }
  let body
  try {
    body = await response.json()
  } catch {
    throw apiErrorOf(failureMessage + '：响应不是合法 JSON。', 'INVALID_RESPONSE')
  }
  const envelope = asRecord(body)
  if (envelope === undefined) throw apiErrorOf(failureMessage + '：响应不是合法信封。', 'INVALID_RESPONSE')
  if (envelope.ok !== true) {
    const failure = asRecord(envelope.error) ?? {}
    throw apiErrorOf(asString(failure.message) || failureMessage, asString(failure.code) || 'UNKNOWN')
  }
  return envelope.value
}

/** 面向用户的错误文案（不外泄内部细节）。 */
function errorMessageOf(error, fallback) {
  if (error instanceof StudioApiError && error.message !== '') return error.message
  if (error !== null && typeof error === 'object' && typeof error.message === 'string' && error.message !== '') {
    return error.message
  }
  return asString(fallback) || '操作失败；请稍后重试。'
}

/** 失败时给用户的下一步提示（按错误码分流，不重复 host 的文案）。 */
function errorHintOf(error) {
  const code = error !== null && typeof error === 'object' && asString(error.code) !== '' ? error.code : ''
  if (code === 'NETWORK') {
    return '插件 host 半身可能未激活：确认本插件已装入当前 profile，并重启该 profile 的 GUI。'
  }
  if (code === 'SERVICE_UNAVAILABLE' || code === 'TEMPLATE_NOT_FOUND') return '宿主暂不可用或模板缺失；请稍后重试，或重新生成计划。'
  if (code === 'PLAN_STALE') return '目录或模板在预览后发生变化：请重新生成计划再执行。'
  if (code === 'TARGET_EXISTS') return '目标目录已存在且非空：换一个项目名称，或改用「纳管已有项目」。'
  if (code === 'NOT_FOUND') return '目标目录不存在：检查路径是否正确，或返回候选列表重选。'
  if (code === 'NOT_A_PROJECT') return '该路径不是目录：请填写项目目录的绝对路径。'
  if (code === 'PLAN_UNAVAILABLE') return '目标目录暂时无法生成补齐计划：看上面的警告（常见原因是目录名不是合法 id，或模板缺失）。'
  if (code === 'JOB_BUSY') return '已有任务在运行：等它结束或先取消，再开始新的任务。'
  if (code === 'NO_FETCH') return '当前 GUI 环境不支持 fetch；请升级宿主后重试。'
  if (code === 'INVALID_INPUT') return '按提示修正输入后重试；格式与路径规则由 engine 判定。'
  // 任务能力（v0.16.0）：冲突类由 ViewModel 自动重拉，这里给用户可执行的下一步。
  if (code === 'TASK_REVISION_CONFLICT') return '该任务已被修改：已自动刷新，请确认最新内容后重试。'
  if (code === 'STORE_STALE') return '任务库刚被写入过：已自动刷新，请重试。'
  if (code === 'STORE_UNAVAILABLE') return '任务库暂时不可读写：检查 DSH 主目录权限后重试。'
  return '可返回修改后重试；若持续失败，检查插件是否已随 profile 加载。'
}
