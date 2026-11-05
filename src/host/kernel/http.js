/**
 * dsh-vibe-studio — HTTP 共用件（host Controller 层）
 *
 * 统一 JSON 信封（{ ok:true, value } / { ok:false, error:{ code, message } }）、
 * 带体量上限的请求体读取、错误码到状态码的映射。
 * 这一层不知道任何业务：项目、计划、执行的语义留在 controller / model。
 */

/** 成功与失败响应一律禁缓存（项目状态与任务日志都是活的）。 */
export const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
}

/** 稳定错误码 → HTTP 状态码。未知码按 500 兜底。 */
const STATUS_BY_CODE = {
  INVALID_INPUT: 400,
  BODY_TOO_LARGE: 413,
  JOB_BUSY: 409,
  JOB_NOT_FOUND: 404,
  NOT_FOUND: 404,
  NOT_A_PROJECT: 404,
  TARGET_EXISTS: 409,
  PLAN_STALE: 409,
  CANCELLED: 409,
  TEMPLATE_NOT_FOUND: 503,
  TEMPLATE_INVALID: 500,
  MANIFEST_INVALID: 409,
  MANIFEST_UNREADABLE: 500,
  SERVICE_UNAVAILABLE: 503,
  TASK_REVISION_CONFLICT: 409,
  STORE_STALE: 409,
  STORE_UNAVAILABLE: 503,
  // R-26 任务派单（提案 0020）：前置失败 4xx，会话服务失败 5xx。
  TASK_PROJECT_REQUIRED: 400,
  TASK_PROJECT_UNAVAILABLE: 409,
  TASK_ALREADY_RUNNING: 409,
  SESSION_UNAVAILABLE: 503,
  SESSION_CREATE_FAILED: 502,
  SESSION_PROMPT_FAILED: 502,
  SESSION_TIMEOUT: 504,
  INTERNAL: 500,
}

export function statusOfCode(code) {
  return STATUS_BY_CODE[code] ?? 500
}

export function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : undefined
}

export function nonEmptyString(value) {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined
}

export function requestUrl(req) {
  return new URL(req.url ?? '/', 'http://localhost')
}

export function sendJson(res, status, payload) {
  const body = Buffer.from(JSON.stringify(payload), 'utf8')
  res.writeHead(status, { ...JSON_HEADERS, 'content-length': String(body.length) })
  res.end(body)
}

export function sendOk(res, value, status = 200) {
  sendJson(res, status, { ok: true, value })
}

/** message 面向用户、可自纠，且不含宿主路径。 */
export function sendError(res, status, code, message) {
  sendJson(res, status, { ok: false, error: { code, message } })
}

/** 统一失败出口：按错误码选状态码；未知码不回显内部细节。 */
export function sendFailure(res, error) {
  const code = error !== null && typeof error === 'object' && typeof error.code === 'string' ? error.code : 'INTERNAL'
  if (code === 'INTERNAL') {
    sendError(res, 500, 'INTERNAL', '内部错误；请稍后重试。')
    return
  }
  const message = error !== null && typeof error === 'object' && typeof error.message === 'string'
    ? error.message
    : '请求失败；请重试。'
  sendError(res, statusOfCode(code), code, message)
}

/**
 * 读请求体并解析 JSON。
 * @param {any} req
 * @param {number} maxBytes
 * @returns {Promise<{ ok: true, value: unknown } | { ok: false, code: string, message: string }>}
 */
export async function readJsonBody(req, maxBytes) {
  const declared = Number(req.headers === undefined ? Number.NaN : req.headers['content-length'])
  if (Number.isFinite(declared) && declared > maxBytes) {
    if (typeof req.destroy === 'function') req.destroy()
    return { ok: false, code: 'BODY_TOO_LARGE', message: '请求体超过上限（' + maxBytes + ' 字节）。' }
  }
  const chunks = []
  let size = 0
  try {
    for await (const chunk of req) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      size += buffer.length
      if (size > maxBytes) {
        if (typeof req.destroy === 'function') req.destroy()
        return { ok: false, code: 'BODY_TOO_LARGE', message: '请求体超过上限（' + maxBytes + ' 字节）。' }
      }
      chunks.push(buffer)
    }
  } catch {
    return { ok: false, code: 'INVALID_INPUT', message: '读取请求体失败；请重试。' }
  }
  const text = Buffer.concat(chunks).toString('utf8').trim()
  if (text === '') return { ok: true, value: {} }
  try {
    return { ok: true, value: JSON.parse(text) }
  } catch {
    return { ok: false, code: 'INVALID_INPUT', message: '请求体必须是 JSON。' }
  }
}
