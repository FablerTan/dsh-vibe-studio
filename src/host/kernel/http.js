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

/**
 * 通用错误码 → HTTP 状态码：只含跨能力机制（信封 / 请求体 / job / 会话桥）自己产生的码。
 * 能力专属码由能力在装配时用 `registerErrorStatus` 自述（R-54 / 提案 0050）——kernel 不写业务词表，
 * 加能力不再改这里。
 */
export const GENERIC_STATUS_BY_CODE = {
  INVALID_INPUT: 400,
  BODY_TOO_LARGE: 413,
  JOB_BUSY: 409,
  JOB_NOT_FOUND: 404,
  NOT_FOUND: 404,
  CANCELLED: 409,
  SERVICE_UNAVAILABLE: 503,
  SESSION_UNAVAILABLE: 503,
  SESSION_CREATE_FAILED: 502,
  SESSION_PROMPT_FAILED: 502,
  SESSION_TIMEOUT: 504,
  INTERNAL: 500,
}

/** 能力自述的「错误码 → 状态码」表（装配时注册；kernel 只负责合并与兜底）。 */
const capabilityStatusByCode = new Map()

/**
 * 注册一个能力的错误码表（幂等；非法项跳过）。能力在自己的 index.js 里声明并调用，kernel 不感知语义。
 * @param {Record<string, number>} codes
 */
export function registerErrorStatus(codes) {
  if (codes === null || typeof codes !== 'object') return
  for (const [code, status] of Object.entries(codes)) {
    if (code === '' || !Number.isInteger(status)) continue
    capabilityStatusByCode.set(code, status)
  }
}

/** 错误码 → 状态码：先查能力表，再回通用表；未注册的码 500 兜底。 */
export function statusOfCode(code) {
  return capabilityStatusByCode.get(code) ?? GENERIC_STATUS_BY_CODE[code] ?? 500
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
