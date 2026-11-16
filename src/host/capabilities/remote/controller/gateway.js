/**
 * dsh-vibe-studio — 局域网只读网关（host Controller 层，R-25 / 提案 0083 路径 A）
 *
 * 自己起一个 `node:http` 监听（默认 `0.0.0.0:47800`），只做四件事：
 *  1. 来源校验：只接受私有网段 / 回环（公网地址一律 403）；
 *  2. 鉴权：除 `health` / `pair` 外都要求 Bearer token，服务端只比对摘要；
 *  3. 限流：按来源地址的分钟级令牌桶（未鉴权 / 已鉴权 / 配对三档）；
 *  4. 白名单透传：命中表里的 GET 转给回环上的插件路由，响应信封原样返回（INV-1）。
 *
 * 纪律：
 *  - 不改 DSH 的绑定、不在插件路由上加鉴权：网关只是读面的**第二个消费入口**。
 *  - 端口占用 / 绑定失败只 `warn` + 记为禁用，不抛到 boot（INV-3）；`dispose()` 一定关 listener。
 *  - 不猜数据：上游 502 / 超时 504 / 非 JSON 502，错误码都在 protocol.js 里。
 *  - 探针可注入 `createServer` / `upstreamRequest` / `now`，不依赖真实网络。
 */
import { createServer as createHttpServer, request as httpRequest } from 'node:http'
import { sendError, sendJson, statusOfCode } from '../../../kernel/http.js'
import {
  REMOTE_MAX_BODY_BYTES,
  REMOTE_MAX_RESPONSE_BYTES,
  REMOTE_PROTOCOL,
  REMOTE_RATE_LIMITS,
  REMOTE_UPSTREAM_TIMEOUT_MS,
  createToken,
  digestOf,
  isPrivateAddress,
  normalizeDeviceName,
  normalizePlatform,
  routeOf,
} from '../model/protocol.js'

/** 失败出口：错误码 → 状态码由能力自述表决定（kernel 只做兜底）。 */
function fail(res, code, message) {
  sendError(res, statusOfCode(code), code, message)
}

/** 读远端请求体（v1 只有 pair 用）：超上限直接 413，坏 JSON 400。 */
async function readBody(req, maxBytes) {
  const chunks = []
  let size = 0
  try {
    for await (const chunk of req) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      size += buffer.length
      if (size > maxBytes) return { ok: false, code: 'BODY_TOO_LARGE' }
      chunks.push(buffer)
    }
  } catch {
    return { ok: false, code: 'INVALID_INPUT' }
  }
  const text = Buffer.concat(chunks).toString('utf8').trim()
  if (text === '') return { ok: true, value: {} }
  try {
    const value = JSON.parse(text)
    return value !== null && typeof value === 'object' && !Array.isArray(value)
      ? { ok: true, value }
      : { ok: false, code: 'INVALID_INPUT' }
  } catch {
    return { ok: false, code: 'INVALID_INPUT' }
  }
}

/**
 * 默认上游实现：回环 HTTP GET。
 * @returns {Promise<{ status: number, body: string } | { error: 'timeout' | 'unavailable' }>}
 */
export function defaultUpstreamRequest(input) {
  const { url, timeoutMs, maxBytes } = input
  return new Promise((resolve) => {
    let settled = false
    const done = (value) => {
      if (settled) return
      settled = true
      resolve(value)
    }
    let request = null
    try {
      request = httpRequest(url, { method: 'GET', headers: { accept: 'application/json' } })
    } catch {
      done({ error: 'unavailable' })
      return
    }
    const timer = setTimeout(() => {
      try {
        request.destroy()
      } catch {
        /* 已结束 */
      }
      done({ error: 'timeout' })
    }, timeoutMs)
    if (typeof timer.unref === 'function') timer.unref()
    request.on('response', (response) => {
      let size = 0
      const chunks = []
      response.on('data', (chunk) => {
        size += chunk.length
        if (size > maxBytes) {
          try {
            request.destroy()
          } catch {
            /* 已结束 */
          }
          clearTimeout(timer)
          done({ error: 'unavailable' })
          return
        }
        chunks.push(chunk)
      })
      response.on('end', () => {
        clearTimeout(timer)
        done({ status: Number(response.statusCode) || 502, body: Buffer.concat(chunks).toString('utf8') })
      })
      response.on('error', () => {
        clearTimeout(timer)
        done({ error: 'unavailable' })
      })
    })
    request.on('error', () => {
      clearTimeout(timer)
      done({ error: 'unavailable' })
    })
    request.end()
  })
}

/**
 * @param {{
 *   stateOf: () => Promise<{ enabled: boolean, port: number }>,
 *   devices: any,
 *   pairing: any,
 *   upstreamOriginOf: () => string | undefined,
 *   pluginVersion?: string,
 *   warn?: (message: string, error?: unknown) => void,
 *   now?: () => number,
 *   createServer?: (handler: (req: any, res: any) => Promise<void>) => any,
 *   upstreamRequest?: (input: { url: string, timeoutMs: number, maxBytes: number }) => Promise<any>,
 * }} deps
 */
export function createGateway(deps) {
  const record = deps !== null && typeof deps === 'object' ? deps : {}
  const stateOf = record.stateOf
  const devices = record.devices
  const pairing = record.pairing
  const upstreamOriginOf = typeof record.upstreamOriginOf === 'function' ? record.upstreamOriginOf : () => undefined
  const pluginVersion = typeof record.pluginVersion === 'string' ? record.pluginVersion : ''
  const warn = typeof record.warn === 'function' ? record.warn : () => {}
  const now = typeof record.now === 'function' ? record.now : () => Date.now()
  const createServer = typeof record.createServer === 'function' ? record.createServer : (handler) => createHttpServer((req, res) => void handler(req, res))
  const upstreamRequest = typeof record.upstreamRequest === 'function' ? record.upstreamRequest : defaultUpstreamRequest

  /** @type {any} */
  let server = null
  let boundPort = 0
  let lastError = ''
  /** 限流桶：来源地址 → 窗口起点 + 三档计数。 */
  const buckets = new Map()
  let pruneCounter = 0

  /** 限流判定：返回 false 表示超限。 */
  function allow(key, kind, limit) {
    const stamp = now()
    let bucket = buckets.get(key)
    if (bucket === undefined || stamp - bucket.windowStart >= 60_000) {
      bucket = { windowStart: stamp, anonymous: 0, authorized: 0, pair: 0 }
      buckets.set(key, bucket)
    }
    const count = bucket[kind] ?? 0
    if (count >= limit) return false
    bucket[kind] = count + 1
    pruneCounter += 1
    if (pruneCounter % 128 === 0) {
      for (const [address, item] of buckets) {
        if (stamp - item.windowStart >= 120_000) buckets.delete(address)
      }
    }
    return true
  }

  /** 健康检查：不泄露任何项目 / 任务数据。 */
  function health(res) {
    sendJson(res, 200, {
      ok: true,
      value: {
        protocol: REMOTE_PROTOCOL,
        pluginVersion,
        now: new Date(now()).toISOString(),
      },
    })
  }

  /** 配对：校验码 → 发 token → 落设备库。 */
  async function pair(req, res) {
    const body = await readBody(req, REMOTE_MAX_BODY_BYTES)
    if (body.ok !== true) {
      if (body.code === 'BODY_TOO_LARGE') {
        fail(res, 'BODY_TOO_LARGE', '配对请求体超过上限。')
        return
      }
      fail(res, 'INVALID_INPUT', '配对请求必须是 JSON 对象。')
      return
    }
    const verdict = pairing.verify(body.value.code)
    if (verdict.ok !== true) {
      fail(res, verdict.code, verdict.message)
      return
    }
    const name = normalizeDeviceName(body.value.deviceName)
    const platform = normalizePlatform(body.value.platform)
    const token = createToken()
    const digest = digestOf(token)
    const id = 'dev-' + digest.slice(0, 8)
    const device = await devices.add({ id, name, platform, digest })
    if (device === undefined) {
      fail(res, 'REMOTE_STORE_UNAVAILABLE', '设备库写入失败；请检查数据目录权限后重试。')
      return
    }
    sendJson(res, 200, {
      ok: true,
      value: {
        protocol: REMOTE_PROTOCOL,
        token,
        device: { id: device.id, name: device.name, platform: device.platform, createdAt: device.createdAt },
      },
    })
  }

  /** Bearer token → 未撤销设备；失败已写好响应。 */
  async function authenticate(req, res) {
    const header = req.headers === undefined ? undefined : req.headers.authorization
    const match = typeof header === 'string' ? /^Bearer\s+(\S+)$/i.exec(header.trim()) : null
    if (match === null) {
      fail(res, 'REMOTE_UNAUTHORIZED', '缺少设备令牌；请在 App 里重新配对。')
      return undefined
    }
    const device = await devices.findActive(digestOf(match[1]))
    if (device === undefined) {
      fail(res, 'REMOTE_UNAUTHORIZED', '设备令牌无效或已被撤销；请在桌面重新配对。')
      return undefined
    }
    void devices.touch(device.id)
    return device
  }

  /** 白名单透传：上游信封原样返回（状态码也取自上游）。 */
  async function proxy(res, route, search) {
    const origin = upstreamOriginOf()
    if (typeof origin !== 'string' || origin === '') {
      fail(res, 'REMOTE_UPSTREAM_UNAVAILABLE', '网关连不上本机 DSH（端口还没就绪）；请稍后再试。')
      return
    }
    const result = await upstreamRequest({
      url: origin + route.upstream + search,
      timeoutMs: REMOTE_UPSTREAM_TIMEOUT_MS,
      maxBytes: REMOTE_MAX_RESPONSE_BYTES,
    })
    if (result === null || typeof result !== 'object' || result.error !== undefined) {
      if (result !== null && typeof result === 'object' && result.error === 'timeout') {
        fail(res, 'REMOTE_UPSTREAM_TIMEOUT', '本机 DSH 响应超时；请稍后重试。')
        return
      }
      fail(res, 'REMOTE_UPSTREAM_UNAVAILABLE', '本机 DSH 不可用；请确认 GUI 正在运行。')
      return
    }
    let payload
    try {
      payload = JSON.parse(result.body)
    } catch {
      fail(res, 'REMOTE_UPSTREAM_UNAVAILABLE', '本机 DSH 返回了无法识别的内容。')
      return
    }
    sendJson(res, Number.isInteger(result.status) ? result.status : 502, payload)
  }

  /** 单请求分发（探针直接调用它，不经过真实 socket）。 */
  async function handle(req, res) {
    try {
      const address = req.socket === undefined || req.socket === null ? '' : req.socket.remoteAddress
      if (!isPrivateAddress(address)) {
        fail(res, 'REMOTE_FORBIDDEN', '只接受局域网内的设备访问。')
        return
      }
      const url = new URL(typeof req.url === 'string' ? req.url : '/', 'http://remote.local')
      const route = routeOf(url.pathname)
      if (route === undefined || route.method !== req.method) {
        fail(res, 'REMOTE_PATH_NOT_ALLOWED', '远程只读接口不提供这个路径。')
        return
      }
      if (route.id === 'pair') {
        if (!allow(address, 'pair', REMOTE_RATE_LIMITS.pair)) {
          fail(res, 'REMOTE_RATE_LIMITED', '配对请求过于频繁；请一分钟后再试。')
          return
        }
        await pair(req, res)
        return
      }
      if (route.id === 'health') {
        if (!allow(address, 'anonymous', REMOTE_RATE_LIMITS.anonymous)) {
          fail(res, 'REMOTE_RATE_LIMITED', '请求过于频繁；请稍后重试。')
          return
        }
        health(res)
        return
      }
      const device = await authenticate(req, res)
      if (device === undefined) return
      if (!allow(address, 'authorized', REMOTE_RATE_LIMITS.authorized)) {
        fail(res, 'REMOTE_RATE_LIMITED', '请求过于频繁；请稍后重试。')
        return
      }
      await proxy(res, route, url.search)
    } catch (error) {
      warn('远程网关处理请求失败', error)
      try {
        fail(res, 'INTERNAL', '网关内部错误；请重试。')
      } catch {
        /* 响应已结束 */
      }
    }
  }

  function isListening() {
    return server !== null
  }

  /** 起监听；端口占用 / 绑定失败只记原因并保持关闭。 */
  async function start(port) {
    if (server !== null) {
      if (boundPort === port) return true
      await stop()
    }
    lastError = ''
    const instance = createServer(handle)
    const started = await new Promise((resolve) => {
      let settled = false
      const done = (ok, error) => {
        if (settled) return
        settled = true
        resolve({ ok, error })
      }
      try {
        instance.on('error', (error) => {
          if (boundPort === 0) done(false, error)
          else warn('远程网关运行期错误', error)
        })
        instance.listen(port, '0.0.0.0', () => done(true, undefined))
      } catch (error) {
        done(false, error)
      }
    })
    if (started.ok !== true) {
      const code = started.error !== null && started.error !== undefined && typeof started.error === 'object' ? started.error.code : undefined
      lastError = code === 'EADDRINUSE'
        ? '端口 ' + String(port) + ' 已被占用；换一个端口或关掉占用它的进程。'
        : '远程网关无法监听端口 ' + String(port) + '（' + String(code ?? '未知原因') + '）。'
      warn('远程网关未启动：' + lastError)
      try {
        instance.close?.(() => {})
      } catch {
        /* 没起来就不用关 */
      }
      return false
    }
    server = instance
    boundPort = port
    return true
  }

  /** 关监听（幂等；同时清限流桶）。 */
  async function stop() {
    if (server === null) return
    const instance = server
    server = null
    boundPort = 0
    buckets.clear()
    await new Promise((resolve) => {
      try {
        instance.close(() => resolve(undefined))
      } catch {
        resolve(undefined)
      }
      // close 回调在连接未断时可能迟迟不来：给它一个上限，别卡住 boot / dispose。
      const timer = setTimeout(() => resolve(undefined), 500)
      if (typeof timer.unref === 'function') timer.unref()
    })
  }

  /** 按状态起停（桌面开关 / boot 都走这一条路）。 */
  async function apply() {
    const state = await stateOf()
    if (state.enabled !== true) {
      await stop()
      return { enabled: false, listening: false, port: state.port, error: lastError }
    }
    const ok = await start(state.port)
    return { enabled: true, listening: ok, port: state.port, error: lastError }
  }

  return {
    handle,
    start,
    stop,
    apply,
    isListening,
    errorOf: () => lastError,
    /** admin 读面用：真实监听端口（没监听为 0）。 */
    portOf: () => boundPort,
    async dispose() {
      pairing.cancel()
      await stop()
    },
  }
}
