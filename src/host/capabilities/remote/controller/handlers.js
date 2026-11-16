/**
 * dsh-vibe-studio — 远程网关的 admin 路由（host Controller 层，R-25 / 提案 0083）
 *
 * 五条 canonical 路由，只挂在 DSH 的回环 webServer 上（桌面弹层用）：
 *   GET  /remote                              状态（开关 / 端口 / 地址 / 设备 / 配对码）
 *   POST /remote/operations/enable            开 / 关（可带 port）
 *   POST /remote/operations/pairing           生成配对码
 *   POST /remote/operations/pairing/cancel    取消配对码
 *   POST /remote/operations/revoke            撤销设备（deviceId）或全部（all: true）
 *
 * 纪律：
 *  - 这五条**只接受回环来源**：即使 DSH 被绑到局域网，也不许远程配对（配对必须在桌面发生）。
 *  - handler 只做形状校验 + 调 operations + 统一信封；业务在 operations（INV-7）。
 *  - 请求体上限 8 KB；方法不匹配 405。
 */
import {
  asRecord,
  readJsonBody,
  sendFailure,
  sendOk,
} from '../../../kernel/http.js'
import { isLoopbackAddress } from '../model/protocol.js'

const MAX_BODY_BYTES = 8 * 1024

/**
 * @param {{ operations: any, isLoopback?: (address: string) => boolean }} deps
 */
export function createHandlers(deps) {
  const record = deps !== null && typeof deps === 'object' ? deps : {}
  const operations = record.operations
  const isLoopback = typeof record.isLoopback === 'function' ? record.isLoopback : isLoopbackAddress

  /** 回环守卫：非回环来源一律 403（不区分路径，先拦源头）。 */
  function guard(req, res) {
    const address = req.socket === undefined || req.socket === null ? '' : req.socket.remoteAddress
    if (isLoopback(address)) return true
    sendFailure(res, Object.assign(new Error('手机访问的配对与开关只能在桌面（本机）操作。'), { code: 'REMOTE_FORBIDDEN' }))
    return false
  }

  function methodOf(req) {
    return req.method === 'GET' || req.method === 'POST' ? req.method : ''
  }

  function wrongMethod(res, expected) {
    res.writeHead(405, { 'content-type': 'application/json; charset=utf-8', allow: expected })
    res.end(JSON.stringify({ ok: false, error: { code: 'METHOD_NOT_ALLOWED', message: '请使用 ' + expected + '。' } }))
  }

  async function readBody(req, res) {
    const body = await readJsonBody(req, MAX_BODY_BYTES)
    if (body.ok !== true) {
      sendFailure(res, Object.assign(new Error(body.message), { code: body.code }))
      return undefined
    }
    const value = asRecord(body.value)
    if (value === undefined) {
      sendFailure(res, Object.assign(new Error('请求体必须是 JSON 对象。'), { code: 'INVALID_INPUT' }))
      return undefined
    }
    return value
  }

  /** GET /remote（也接受 /remote/item 之外没有其它读路径）。 */
  async function status(req, res) {
    if (!guard(req, res)) return undefined
    if (methodOf(req) !== 'GET') return wrongMethod(res, 'GET')
    try {
      sendOk(res, await operations.status())
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  async function enable(req, res) {
    if (!guard(req, res)) return undefined
    if (methodOf(req) !== 'POST') return wrongMethod(res, 'POST')
    const body = await readBody(req, res)
    if (body === undefined) return undefined
    try {
      sendOk(res, await operations.enable({ enabled: body.enabled === true, port: body.port }))
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  async function pairing(req, res) {
    if (!guard(req, res)) return undefined
    if (methodOf(req) !== 'POST') return wrongMethod(res, 'POST')
    try {
      sendOk(res, await operations.startPairing())
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  async function cancelPairing(req, res) {
    if (!guard(req, res)) return undefined
    if (methodOf(req) !== 'POST') return wrongMethod(res, 'POST')
    try {
      sendOk(res, operations.cancelPairing())
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  async function revoke(req, res) {
    if (!guard(req, res)) return undefined
    if (methodOf(req) !== 'POST') return wrongMethod(res, 'POST')
    const body = await readBody(req, res)
    if (body === undefined) return undefined
    try {
      sendOk(res, await operations.revoke({ deviceId: body.deviceId, all: body.all === true }))
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  return { status, enable, pairing, cancelPairing, revoke }
}
