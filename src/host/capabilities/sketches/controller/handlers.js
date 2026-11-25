/**
 * dsh-vibe-studio — sketches 能力的 operation handlers（host Controller 层，R-59 / 提案 0055）
 *
 * canonical 3 条 operation（路径前缀由 kernel 拼：<routeBase>/sketches）：
 *   list             GET  /sketches                              页面清单（只读，不返回 HTML 全文）
 *   item             GET  /sketches/item?projectPath=&id=        单页 HTML + 旁注 + digest（只读）
 *   saveAnnotations  POST /sketches/operations/annotations/save  保存旁注（用户点保存才写盘）
 *   saveSize         POST /sketches/operations/pages/size         保存 / 清除页面尺寸（用户点应用 / 恢复默认才写盘）
 *   deletePage       POST /sketches/operations/pages/delete      删除页面（HTML + 旁注 / notes / size，带 htmlDigest）
 *
 * 信封与 projects 同款：成功 `{ ok: true, value }`，失败 `{ ok: false, error: { code, message } }`。
 * 可预期失败的 code → 状态码由能力自述表（../index.js 的 SKETCH_ERROR_STATUS）+ kernel statusOfCode 决定；
 * 未知异常一律 500 INTERNAL，绝不抛穿 handler（INV-3）。
 */
import {
  asRecord,
  readJsonBody,
  requestUrl,
  sendError,
  sendFailure,
  sendOk,
} from '../../../kernel/http.js'

/** 请求体上限：旁注文档 ≤ 256 KB，这里留 1 MiB 给 envelope 与转义。 */
const MAX_BODY_BYTES = 1024 * 1024

function methodNotAllowed(res, allowed) {
  sendError(res, 405, 'METHOD_NOT_ALLOWED', '该地址只接受 ' + allowed + '。')
}

function badInput(res, message) {
  sendError(res, 400, 'INVALID_INPUT', message)
}

/**
 * @param {{ operations: { list: Function, item: Function, saveAnnotations: Function, saveSize: Function, deletePage: Function } }} options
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
      sendFailure(res, error)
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
    if (id === null || id.trim() === '') return badInput(res, '缺少 id 参数（页面 id）。')
    try {
      sendOk(res, await operations.item({ projectPath, id }))
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  async function saveAnnotations(req, res) {
    if (req.method !== 'POST') return methodNotAllowed(res, 'POST')
    const record = await readBody(req, res)
    if (record === undefined) return undefined
    try {
      sendOk(res, await operations.saveAnnotations(record))
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  async function saveSize(req, res) {
    if (req.method !== 'POST') return methodNotAllowed(res, 'POST')
    const record = await readBody(req, res)
    if (record === undefined) return undefined
    try {
      sendOk(res, await operations.saveSize(record))
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  async function deletePage(req, res) {
    if (req.method !== 'POST') return methodNotAllowed(res, 'POST')
    const record = await readBody(req, res)
    if (record === undefined) return undefined
    try {
      sendOk(res, await operations.deletePage(record))
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  return { list, item, saveAnnotations, saveSize, deletePage }
}
