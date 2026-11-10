/**
 * dsh-vibe-studio — sketches 能力的 operation handlers（host Controller 层，R-37 / 提案 0037 A2）
 *
 * canonical 3 条 operation（路径前缀由 kernel 拼：<routeBase>/sketches）：
 *   list  GET  /sketches                   草图清单（只读，不返回全文）
 *   item  GET  /sketches/item?projectPath=&id=  单条草图（坏 JSON 仍 200，给 invalid）
 *   save  POST /sketches/operations/save   保存（用户点保存才写盘，INV-5 例外）
 *
 * 信封与 projects 同款：成功 `{ ok: true, value }`，失败 `{ ok: false, error: { code, message } }`。
 * 可预期失败的 code → 状态码映射收在本层（400 / 404 / 409），未知异常一律 500 INTERNAL，
 * 绝不抛穿 handler（INV-3）。
 */
import {
  asRecord,
  readJsonBody,
  requestUrl,
  sendError,
  sendOk,
} from '../../../kernel/http.js'

/** 请求体上限：文档本身 ≤ 512 KB（超出的有效文档走 SKETCH_TOO_LARGE），这里留 1 MiB 给 envelope 与转义。 */
const MAX_BODY_BYTES = 1024 * 1024

/** 本能力可预期错误的 code → HTTP 状态码；其余（含未知异常）一律 500 INTERNAL。 */
const STATUS_BY_CODE = {
  INVALID_INPUT: 400,
  SKETCH_INVALID: 400,
  SKETCH_TOO_LARGE: 400,
  NOT_FOUND: 404,
  NOT_A_PROJECT: 404,
  SKETCH_STALE: 409,
}

function methodNotAllowed(res, allowed) {
  sendError(res, 405, 'METHOD_NOT_ALLOWED', '该地址只接受 ' + allowed + '。')
}

function badInput(res, message) {
  sendError(res, 400, 'INVALID_INPUT', message)
}

/** 统一失败出口：可预期 code 按上面映射；未知异常不回显内部细节。 */
function sendFailureOf(res, error) {
  const code = error !== null && typeof error === 'object' && typeof error.code === 'string' ? error.code : 'INTERNAL'
  if (code === 'INTERNAL' || STATUS_BY_CODE[code] === undefined) {
    sendError(res, 500, 'INTERNAL', '内部错误；请稍后重试。')
    return
  }
  const message = typeof error.message === 'string' && error.message !== '' ? error.message : '请求失败；请重试。'
  sendError(res, STATUS_BY_CODE[code], code, message)
}

/**
 * @param {{ operations: { list: Function, item: Function, save: Function } }} options
 */
export function createHandlers(options) {
  const operations = options.operations

  /** 读请求体：非法 JSON / 超大 / 非对象分别给稳定错误码（body 非对象按 SKETCH_INVALID）。 */
  async function readBody(req, res) {
    const body = await readJsonBody(req, MAX_BODY_BYTES)
    if (body.ok !== true) {
      sendError(res, body.code === 'BODY_TOO_LARGE' ? 413 : 400, body.code, body.message)
      return undefined
    }
    const record = asRecord(body.value)
    if (record === undefined) {
      sendError(res, 400, 'SKETCH_INVALID', '请求体必须是 JSON 对象。')
      return undefined
    }
    return record
  }

  async function list(req, res) {
    if (req.method !== 'GET') return methodNotAllowed(res, 'GET')
    const raw = requestUrl(req).searchParams.get('projectPath')
    if (raw === null || raw.trim() === '') return badInput(res, '缺少 projectPath 参数（目标项目目录的绝对路径）。')
    try {
      sendOk(res, await operations.list({ projectPath: raw }))
    } catch (error) {
      sendFailureOf(res, error)
    }
    return undefined
  }

  async function item(req, res) {
    if (req.method !== 'GET') return methodNotAllowed(res, 'GET')
    const params = requestUrl(req).searchParams
    const projectPath = params.get('projectPath')
    if (projectPath === null || projectPath.trim() === '') {
      return badInput(res, '缺少 projectPath 参数（目标项目目录的绝对路径）。')
    }
    const id = params.get('id')
    if (id === null || id.trim() === '') return badInput(res, '缺少 id 参数（草图 id）。')
    try {
      sendOk(res, await operations.item({ projectPath, id }))
    } catch (error) {
      sendFailureOf(res, error)
    }
    return undefined
  }

  async function save(req, res) {
    if (req.method !== 'POST') return methodNotAllowed(res, 'POST')
    const record = await readBody(req, res)
    if (record === undefined) return undefined
    try {
      sendOk(res, await operations.save(record))
    } catch (error) {
      sendFailureOf(res, error)
    }
    return undefined
  }

  return { list, item, save }
}
