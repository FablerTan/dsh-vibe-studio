/**
 * dsh-vibe-studio — 最小 WebDAV 客户端（host sync Model 层，R-115 / 提案 0114）
 *
 * 只实现「本地目录 ↔ 一个 WebDAV 集合」需要的最小方法集（INV-4：零第三方依赖）：
 *   PROPFIND（Depth 0 / 1）、GET、PUT、MKCOL、DELETE —— 仅 Basic 认证。
 *
 * 三条设计取舍：
 *  1. **不引 XML 库**：PROPFIND 的 207 响应按 `<response>` 块做**有界**正则解析，命名空间前缀随便叫
 *     （`d:` / `D:` / `lp1:` 都认）；只取 href / resourcetype / getcontentlength / getlastmodified / getetag
 *     这五个字段——多解析一个字段就要多一套容错，收益为零。
 *  2. **请求可注入**：`createWebdavClient({ request })`，默认实现走 `node:http(s)`；探针塞假实现即零联网
 *     （与 `remote` 能力的 `upstreamRequest` 同一纪律）。
 *  3. **失败收敛成能力错误码**：传输失败 → `SYNC_REMOTE_UNREACHABLE`；401/403 → `SYNC_AUTH_FAILED`；
 *     405/501 → `SYNC_REMOTE_UNSUPPORTED`；412 → `SYNC_STALE`；其余非预期 → `SYNC_REMOTE_STATUS`。
 *     不把 Node 的 `ECONNREFUSED` 之类的底层码漏给用户。
 *
 * 路径安全：服务端返回的 href 必须落在配置的集合路径之下，越界（`../` / 别的集合）直接中止，
 * 不「跟随跳转」也不做宽松匹配。
 */
import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { modelError } from '../../../kernel/errors.js'

/** 单请求超时（毫秒）。 */
export const WEBDAV_TIMEOUT_MS = 15000

/** 单响应上限（防服务端返回巨大文件撑爆内存；与能力侧的 16 MB 单文件上限分层）。 */
export const WEBDAV_MAX_RESPONSE_BYTES = 64 * 1024 * 1024

/** 远端目录数上限（防止把集合指到根目录后无限遍历）。 */
export const WEBDAV_MAX_DIRS = 5000

/** 每批并发的 PROPFIND 目录数。 */
export const WEBDAV_LIST_CONCURRENCY = 4

/** PROPFIND 请求体（只要同步用到的五个属性）。 */
export const PROPFIND_BODY = '<?xml version="1.0" encoding="utf-8"?>'
  + '<d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/><d:getcontentlength/>'
  + '<d:getlastmodified/><d:getetag/></d:prop></d:propfind>'

const XML_HEADERS = { 'content-type': 'application/xml; charset=utf-8' }

/** 可重试的方法（幂等读）；写方法不重试，避免半覆盖。 */
const RETRYABLE_METHODS = new Set(['PROPFIND', 'GET', 'HEAD'])

function asString(value) {
  return typeof value === 'string' ? value : ''
}

/** 带能力错误码的 Error。 */
function webdavError(code, message) {
  return modelError(code, message)
}

/** Node 传输层错误 → 能力错误码（文案面向用户，不含底层码）。 */
function transportErrorOf(error) {
  const code = asString(error?.code)
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') {
    return webdavError('SYNC_REMOTE_UNREACHABLE', '远端域名解析失败：检查地址拼写与网络。')
  }
  if (code === 'ECONNREFUSED') {
    return webdavError('SYNC_REMOTE_UNREACHABLE', '远端拒绝连接：确认 NAS 的 WebDAV 服务已启用、端口正确。')
  }
  if (code === 'ECONNRESET' || code === 'EPIPE' || code === 'ETIMEDOUT') {
    return webdavError('SYNC_REMOTE_UNREACHABLE', '与远端的连接中断或超时：稍后重试，或检查 NAS 是否在线。')
  }
  if (code.startsWith('CERT_') || code.includes('SELF_SIGNED') || code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE') {
    return webdavError('SYNC_REMOTE_UNREACHABLE', '远端的 HTTPS 证书无法校验：换用可信证书，或改用内网 http 集合。')
  }
  if (typeof error?.message === 'string' && error.message === 'RESPONSE_TOO_LARGE') {
    return webdavError('SYNC_REMOTE_STATUS', '远端响应超过上限（64 MB），已中止。')
  }
  return webdavError('SYNC_REMOTE_UNREACHABLE', '连不上远端：检查地址、网络与 NAS 状态。')
}

/**
 * 默认请求实现（`node:http(s)`）：返回 `{ status, headers, body }`，body 是 Buffer。
 * @param {{ url: string, method: string, headers?: Record<string, string>, body?: Buffer, timeoutMs?: number }} input
 */
export function defaultWebdavRequest(input) {
  const record = input !== null && typeof input === 'object' ? input : {}
  const timeoutMs = Number.isFinite(record.timeoutMs) ? record.timeoutMs : WEBDAV_TIMEOUT_MS
  return new Promise((resolve, reject) => {
    let parsed
    try {
      parsed = new URL(asString(record.url))
    } catch {
      reject(webdavError('SYNC_REMOTE_UNREACHABLE', '远端地址不合法。'))
      return
    }
    const requestFn = parsed.protocol === 'https:' ? httpsRequest : httpRequest
    let settled = false
    const settle = (fn, value) => {
      if (settled) return
      settled = true
      fn(value)
    }
    const req = requestFn(parsed, { method: asString(record.method) || 'GET', headers: record.headers ?? {}, timeout: timeoutMs }, (res) => {
      const chunks = []
      let size = 0
      res.on('data', (chunk) => {
        size += chunk.length
        if (size > WEBDAV_MAX_RESPONSE_BYTES) {
          req.destroy(new Error('RESPONSE_TOO_LARGE'))
          return
        }
        chunks.push(chunk)
      })
      res.on('end', () => {
        settle(resolve, { status: res.statusCode ?? 0, headers: res.headers ?? {}, body: Buffer.concat(chunks) })
      })
      res.on('error', (error) => settle(reject, transportErrorOf(error)))
    })
    req.on('timeout', () => {
      settle(reject, webdavError('SYNC_REMOTE_UNREACHABLE', '远端超时（' + Math.round(timeoutMs / 1000) + ' 秒）。'))
      req.destroy()
    })
    req.on('error', (error) => settle(reject, transportErrorOf(error)))
    if (record.body !== undefined && record.body !== null) req.write(record.body)
    req.end()
  })
}

/** 解 XML 文本里的五个预定义实体与数字实体（href 里常见 `&amp;` / 中文百分号编码）。 */
export function decodeXmlText(value) {
  return asString(value)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&(amp|lt|gt|quot|apos);/g, (match, name) => {
      if (name === 'amp') return '&'
      if (name === 'lt') return '<'
      if (name === 'gt') return '>'
      if (name === 'quot') return '"'
      return "'"
    })
    .replace(/&#(\d+);/g, (match, code) => {
      const point = Number(code)
      return Number.isFinite(point) && point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : match
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (match, code) => {
      const point = Number.parseInt(code, 16)
      return Number.isFinite(point) && point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : match
    })
}

/** 从一段 XML 里取第一个同名元素（忽略命名空间前缀）。 */
function elementOf(block, name) {
  const pattern = new RegExp('<(?:[A-Za-z0-9_]+:)?' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[A-Za-z0-9_]+:)?' + name + '>', 'i')
  const hit = pattern.exec(block)
  return hit === null ? '' : decodeXmlText(hit[1]).trim()
}

/** 判定元素是否存在（自闭合或空元素都算）。 */
function hasElement(block, name) {
  return new RegExp('<(?:[A-Za-z0-9_]+:)?' + name + '(?:\\s[^>]*)?/?>', 'i').test(block)
}

/**
 * 解析 PROPFIND 207 响应。
 * @param {string} xml
 * @returns {Array<{ href: string, isCollection: boolean, size: number, mtime: string, etag: string }>}
 */
export function parsePropfind(xml) {
  const text = asString(xml)
  const out = []
  const blockPattern = /<(?:[A-Za-z0-9_]+:)?response(?:\s[^>]*)?>([\s\S]*?)<\/(?:[A-Za-z0-9_]+:)?response>/gi
  let match
  while ((match = blockPattern.exec(text)) !== null) {
    const block = match[1]
    const href = elementOf(block, 'href')
    if (href === '') continue
    const rawSize = elementOf(block, 'getcontentlength')
    const size = /^\d+$/.test(rawSize) ? Number(rawSize) : 0
    out.push({
      href,
      isCollection: hasElement(block, 'collection'),
      size,
      mtime: elementOf(block, 'getlastmodified'),
      etag: elementOf(block, 'getetag'),
    })
  }
  return out
}

/** 逐段解码（不整体 decode：路径里的 `%2F` 不能变成分段符）。 */
function decodePath(path) {
  return asString(path)
    .split('/')
    .map((segment) => {
      try {
        return decodeURIComponent(segment)
      } catch {
        return segment
      }
    })
    .join('/')
}

/**
 * 远端 href → 集合内的相对路径（`''` = 集合本身）。
 * 落在集合之外 → `SYNC_PATH_INVALID`（不宽松匹配、不跟随）。
 * @param {string} href
 * @param {string} basePath 集合路径（解码后、去尾斜杠；根集合为 `''`）
 */
export function relOfHref(href, basePath) {
  const raw = asString(href)
  if (raw === '') return ''
  let pathname = raw
  if (/^https?:\/\//i.test(raw)) {
    try {
      pathname = new URL(raw).pathname
    } catch {
      throw webdavError('SYNC_PATH_INVALID', '远端返回了无法解析的地址，已中止。')
    }
  }
  const normalized = decodePath(pathname).replace(/\/+$/, '')
  const base = asString(basePath).replace(/\/+$/, '')
  if (base === '' || base === '/') {
    const rel = normalized.replace(/^\/+/, '')
    if (rel === '') return ''
    assertSafeRel(rel)
    return rel
  }
  if (normalized === base) return ''
  if (!normalized.startsWith(base + '/')) {
    throw webdavError('SYNC_PATH_INVALID', '远端返回了集合之外的路径，已中止：检查地址是否指到了别的目录。')
  }
  const rel = normalized.slice(base.length + 1)
  if (rel === '') return ''
  assertSafeRel(rel)
  return rel
}

/** 相对路径校验：非空、相对、无反斜杠 / NUL、无空段 / `.` / `..`（`.history` 这类点开头段允许）。 */
export function assertSafeRel(rel) {
  const value = asString(rel)
  if (value === '') throw modelError('SYNC_PATH_INVALID', '路径不能为空。')
  if (value.startsWith('/') || value.includes('\\') || value.includes('\0')) {
    throw modelError('SYNC_PATH_INVALID', '路径不合法：只允许集合内的相对路径。')
  }
  for (const segment of value.split('/')) {
    if (segment === '' || segment === '.' || segment === '..') {
      throw modelError('SYNC_PATH_INVALID', '路径不合法：不能包含空段、`.` 或 `..`。')
    }
  }
  return value
}

/** 相对路径 → URL 里的一段（逐段百分号编码）。 */
function encodeRel(rel) {
  return asString(rel).split('/').map((segment) => encodeURIComponent(segment)).join('/')
}

/** 取响应头（大小写不敏感）。 */
function headerOf(headers, name) {
  if (headers === null || typeof headers !== 'object') return ''
  const direct = headers[name]
  if (typeof direct === 'string') return direct
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === name && typeof value === 'string') return value
  }
  return ''
}

/** 状态码不在允许集合里 → 按语义抛能力错误码。 */
function expectStatus(response, allowed, context) {
  const status = Number(response?.status) || 0
  if (allowed.includes(status)) return
  if (status === 401 || status === 403) {
    throw webdavError('SYNC_AUTH_FAILED', '远端拒绝认证（' + status + '）：检查用户名与应用密码，以及该目录的读写权限。')
  }
  if (status === 404) {
    throw webdavError('SYNC_REMOTE_MISSING', '远端集合或路径不存在：确认地址指向一个存在的 WebDAV 目录。')
  }
  if (status === 405 || status === 501) {
    throw webdavError('SYNC_REMOTE_UNSUPPORTED', '远端不支持 ' + context + '：这个 WebDAV 服务不满足同步需要的最小方法集。')
  }
  if (status === 412) {
    throw webdavError('SYNC_STALE', '远端文件在计划之后被改过（412）：重新看差异后再试。')
  }
  if (status === 409) {
    throw webdavError('SYNC_REMOTE_STATUS', '远端冲突（409）：父目录不存在或命名不合法。')
  }
  if (status === 507) {
    throw webdavError('SYNC_REMOTE_STATUS', '远端空间不足（507）。')
  }
  throw webdavError('SYNC_REMOTE_STATUS', '远端返回意外状态 ' + status + '（' + context + '）。')
}

/**
 * 建一个指向某 WebDAV 集合的客户端。
 * @param {{
 *   url: string,
 *   auth?: string,
 *   request?: (input: any) => Promise<{ status: number, headers?: Record<string, any>, body?: Buffer }>,
 *   timeoutMs?: number,
 *   listConcurrency?: number,
 * }} input
 */
export function createWebdavClient(input) {
  const record = input !== null && typeof input === 'object' ? input : {}
  const url = asString(record.url)
  if (url === '') throw modelError('SYNC_REMOTE_NOT_CONFIGURED', '还没有配置远端 WebDAV 地址。')
  const request = typeof record.request === 'function' ? record.request : defaultWebdavRequest
  const auth = asString(record.auth)
  const timeoutMs = Number.isFinite(record.timeoutMs) ? record.timeoutMs : WEBDAV_TIMEOUT_MS
  const listConcurrency = Number.isInteger(record.listConcurrency) && record.listConcurrency > 0
    ? record.listConcurrency
    : WEBDAV_LIST_CONCURRENCY
  const { origin, hrefBase, basePath } = (() => {
    const parsed = new URL(url)
    const pathname = parsed.pathname.replace(/\/+$/, '')
    let decoded
    try {
      decoded = decodeURIComponent(pathname)
    } catch {
      decoded = pathname
    }
    return { origin: parsed.origin, hrefBase: pathname === '/' ? '' : pathname, basePath: decoded }
  })()

  function targetOf(rel) {
    const encoded = encodeRel(rel)
    return origin + hrefBase + (encoded === '' ? '' : '/' + encoded)
  }

  /** 集合根是否已确认可用（一次 MKCOL 探明后不再重复）。 */
  let rootReady = false
  /** 已确认存在的目录（避免逐文件重复 MKCOL 同一条路径）。 */
  const dirsReady = new Set()

  async function call(method, rel, options) {
    const config = options !== null && typeof options === 'object' ? options : {}
    const headers = { ...(config.headers ?? {}) }
    if (auth !== '') headers.authorization = 'Basic ' + auth
    if (config.depth !== undefined) headers.depth = String(config.depth)
    if (config.body !== undefined) headers['content-length'] = String(config.body.length)
    const attempts = RETRYABLE_METHODS.has(method) ? 2 : 1
    let lastError = null
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try {
        return await request({ url: targetOf(rel), method, headers, body: config.body, timeoutMs })
      } catch (error) {
        lastError = error
        if (error !== null && typeof error === 'object' && error.code === 'SYNC_REMOTE_UNREACHABLE') continue
        throw error
      }
    }
    throw lastError ?? webdavError('SYNC_REMOTE_UNREACHABLE', '连不上远端。')
  }

  async function stat(rel) {
    const response = await call('PROPFIND', rel, { depth: 0, headers: XML_HEADERS, body: Buffer.from(PROPFIND_BODY, 'utf8') })
    if (response.status === 404) return { exists: false, etag: '', size: 0, mtime: '' }
    expectStatus(response, [200, 207], 'PROPFIND')
    const entries = parsePropfind(response.body === undefined ? '' : response.body.toString('utf8'))
    const self = entries.find((entry) => relOfHref(entry.href, basePath) === asString(rel)) ?? entries[0]
    if (self === undefined) return { exists: true, etag: '', size: 0, mtime: '' }
    return { exists: true, etag: self.etag, size: self.size, mtime: self.mtime }
  }

  async function listTree() {
    const root = await call('PROPFIND', '', { depth: 0, headers: XML_HEADERS, body: Buffer.from(PROPFIND_BODY, 'utf8') })
    if (root.status === 404) return { exists: false, files: new Map(), dirs: 0 }
    expectStatus(root, [200, 207], 'PROPFIND')
    const files = new Map()
    let pending = ['']
    let dirs = 1
    while (pending.length > 0) {
      const batch = pending.splice(0, listConcurrency)
      const responses = await Promise.all(batch.map((dir) => call('PROPFIND', dir, {
        depth: 1,
        headers: XML_HEADERS,
        body: Buffer.from(PROPFIND_BODY, 'utf8'),
      })))
      for (let index = 0; index < batch.length; index += 1) {
        const response = responses[index]
        if (response.status === 404) continue
        expectStatus(response, [200, 207], 'PROPFIND')
        for (const entry of parsePropfind(response.body === undefined ? '' : response.body.toString('utf8'))) {
          const rel = relOfHref(entry.href, basePath)
          if (rel === '') continue
          // 每个 Depth:1 响应都把目录自己也算作一条：跳过它，否则会自引用入队（目录数暴涨）。
          if (entry.isCollection && rel === batch[index]) continue
          if (entry.isCollection) {
            dirs += 1
            if (dirs > WEBDAV_MAX_DIRS) {
              throw webdavError('SYNC_REMOTE_STATUS', '远端目录数超过上限（' + WEBDAV_MAX_DIRS + '），已中止：检查地址是否指到了过大的目录。')
            }
            pending.push(rel)
            continue
          }
          files.set(rel, { etag: entry.etag, size: entry.size, mtime: entry.mtime })
        }
      }
    }
    return { exists: true, files, dirs }
  }

  async function get(rel) {
    assertSafeRel(rel)
    const response = await call('GET', rel)
    if (response.status === 404) throw webdavError('SYNC_STALE', '远端文件在计划之后消失：重新看差异。')
    expectStatus(response, [200], 'GET')
    return response.body ?? Buffer.alloc(0)
  }

  async function put(rel, body, options) {
    assertSafeRel(rel)
    const config = options !== null && typeof options === 'object' ? options : {}
    const headers = { 'content-type': 'application/octet-stream' }
    if (asString(config.ifMatch) !== '') headers['if-match'] = asString(config.ifMatch)
    else if (config.ifNoneMatch === true) headers['if-none-match'] = '*'
    const response = await call('PUT', rel, { headers, body })
    if (response.status === 409 || response.status === 404) {
      // 父目录或集合根不存在：补齐后重试一次（首次推送的场景）。
      await ensureRoot()
      await ensureParent(rel)
      const retry = await call('PUT', rel, { headers, body })
      expectStatus(retry, [200, 201, 204], 'PUT')
      return { etag: headerOf(retry.headers, 'etag') }
    }
    expectStatus(response, [200, 201, 204], 'PUT')
    return { etag: headerOf(response.headers, 'etag') }
  }

  async function mkcol(rel) {
    const response = await call('MKCOL', rel)
    // 405 = 已存在（RFC 4918 允许服务端这样回），当作成功。
    if (response.status === 405) return { created: false }
    expectStatus(response, [200, 201, 204], 'MKCOL')
    return { created: true }
  }

  /**
   * 确保**集合根**存在：缺则创建（本客户端只做一次）。
   *
   * 为什么单列一步：`ensureParent` 只补文件上方那几段目录，集合根本身没人创建；
   * 集合根不存在时每个文件的 PUT 都会 409，症状正是「推送跑很久、每项都失败」。
   * MKCOL 一条请求就能判明：201/204 = 刚建好，405 = 已存在（多数实现如此回），
   * 403 = 服务端不允许创建（NAS 共享根就是这种情况，顶层目录得在 NAS 上建）。
   * @returns {Promise<{ created: boolean }>}
   */
  async function ensureRoot() {
    if (rootReady) return { created: false }
    const response = await call('MKCOL', '')
    if (response.status === 405) {
      // 405 有两种含义：集合已存在（多数实现），或服务端根本不允许在这里建目录
      // （NAS 的共享根就是后者——MKCOL 回 405，但集合并不存在）。用一次 PROPFIND 证伪。
      const check = await call('PROPFIND', '', { depth: 0, headers: XML_HEADERS, body: Buffer.from(PROPFIND_BODY, 'utf8') })
      if (check.status === 200 || check.status === 207) {
        rootReady = true
        return { created: false }
      }
      if (check.status === 404) {
        throw webdavError('SYNC_REMOTE_MISSING', '远端集合不存在，而这个 WebDAV 不允许直接新建它（MKCOL 405）：先在 NAS 上把该目录建好（共享根通常不能在 WebDAV 里新建），或把地址改成已存在共享下的子目录，例如 http://nas:5005/SiYuan/vibe-studio。')
      }
      expectStatus(check, [200, 207], 'PROPFIND')
    }
    if (response.status === 401) {
      throw webdavError('SYNC_AUTH_FAILED', '远端拒绝认证（401）：检查用户名与应用密码，以及该目录的读写权限。')
    }
    if (response.status === 403) {
      throw webdavError('SYNC_REMOTE_MISSING', '远端集合不存在，而这个 WebDAV 不允许直接新建它（403）：先在 NAS 上把该目录建好（共享根通常不能在 WebDAV 里新建），或把地址改成已存在共享下的子目录，例如 http://nas:5005/SiYuan/vibe-studio。')
    }
    if (response.status === 409) {
      throw webdavError('SYNC_REMOTE_MISSING', '远端集合的上级目录不存在（409）：先在 NAS 上按地址把目录建好，再同步。')
    }
    expectStatus(response, [200, 201, 204], 'MKCOL 集合根')
    rootReady = true
    return { created: true }
  }

  async function ensureParent(rel) {
    const segments = asString(rel).split('/')
    if (segments.length <= 1) return
    let current = ''
    for (const segment of segments.slice(0, -1)) {
      current = current === '' ? segment : current + '/' + segment
      if (dirsReady.has(current)) continue
      try {
        await mkcol(current)
        dirsReady.add(current)
      } catch (error) {
        if (error !== null && typeof error === 'object' && error.code === 'SYNC_REMOTE_MISSING') {
          dirsReady.add(current)
          continue
        }
        throw error
      }
    }
  }

  async function remove(rel) {
    assertSafeRel(rel)
    const response = await call('DELETE', rel)
    if (response.status === 404) return { removed: false }
    expectStatus(response, [200, 202, 204], 'DELETE')
    return { removed: true }
  }

  return { url, origin, basePath, stat, listTree, get, put, mkcol, ensureRoot, ensureParent, remove }
}
