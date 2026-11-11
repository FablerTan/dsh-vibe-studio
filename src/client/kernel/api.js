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

/**
 * 通用错误码 → 用户提示：只含跨能力机制（网络 / 信封 / job / 会话桥）自己的码。
 * 能力专属码由能力用 `registerErrorHints('能力 id', 表)` 自述（R-54 / 提案 0050）。
 */
const GENERIC_ERROR_HINTS = {
  NETWORK: '插件 host 半身可能未激活：确认本插件已装入当前 profile，并重启该 profile 的 GUI。',
  SERVICE_UNAVAILABLE: '宿主暂不可用或模板缺失；请稍后重试，或重新生成计划。',
  NOT_FOUND: '目标目录不存在：检查路径是否正确，或返回候选列表重选。',
  JOB_BUSY: '已有任务在运行：等它结束或先取消，再开始新的任务。',
  NO_FETCH: '当前 GUI 环境不支持 fetch；请升级宿主后重试。',
  INVALID_INPUT: '按提示修正输入后重试；格式与路径规则由 engine 判定。',
  SESSION_UNAVAILABLE: '宿主没有提供会话服务：确认 DSH 版本支持 sessionController 后重启该 profile 的 GUI。',
  SESSION_CREATE_FAILED: '创建 DSH 会话失败：任务未被改动，可稍后重试。',
  SESSION_PROMPT_FAILED: '会话已创建但简报投递失败：用「打开会话」查看，并手动粘贴任务说明。',
  SESSION_TIMEOUT: '会话服务响应超时：任务未被改动，可稍后重试。',
}

/** 能力自述的用户提示（装配时注册；kernel 只负责查表与兜底）。 */
const capabilityErrorHints = new Map()

/**
 * 注册一个能力的「错误码 → 用户提示」表（幂等；非法项跳过）。能力在自己的 constants.js 里声明并调用。
 * @param {string} owner 能力 id（仅用于分组 / 探针对照）
 * @param {Record<string, string>} hints
 */
function registerErrorHints(owner, hints) {
  if (typeof owner !== 'string' || owner === '' || hints === null || typeof hints !== 'object') return
  capabilityErrorHints.set(owner, hints)
}

/** 探针用快照：各能力自述的提示表（不含通用兜底）。 */
function errorHintsSnapshot() {
  const out = {}
  for (const [owner, hints] of capabilityErrorHints) out[owner] = { ...hints }
  return out
}

/** 失败时给用户的下一步提示（能力自述优先 → 通用码 → 兜底；不重复 host 的文案）。 */
function errorHintOf(error) {
  const code = error !== null && typeof error === 'object' && asString(error.code) !== '' ? error.code : ''
  if (code !== '') {
    for (const hints of capabilityErrorHints.values()) {
      if (Object.prototype.hasOwnProperty.call(hints, code)) return hints[code]
    }
    if (Object.prototype.hasOwnProperty.call(GENERIC_ERROR_HINTS, code)) return GENERIC_ERROR_HINTS[code]
  }
  return '可返回修改后重试；若持续失败，检查插件是否已随 profile 加载。'
}
