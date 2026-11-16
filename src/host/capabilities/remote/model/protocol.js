/**
 * dsh-vibe-studio — 远程网关协议（host Model 层，R-25 / 提案 0083）
 *
 * 协议事实源是 `docs/remote-protocol.md`；本文件只把它的**常量与纯判定**落成代码：
 * 端点表、错误码 → 状态码、来源网段、token / 配对码生成与摘要。
 *
 * 纪律：
 *  - 白名单是**唯一**的可用范围：不在表里的路径不存在（含所有写路由），网关不猜、不转发；
 *  - 透传保形：`value` / `error` 原样给客户端，不在这里补字段（INV-1，聚合口径仍只在 host 读面）；
 *  - 协议版本写进路径（`/remote/v1`），只在 v1 内做增量（见协议文档 §7）。
 */
import { createHash, randomBytes, randomInt } from 'node:crypto'

export const REMOTE_CAPABILITY_ID = 'remote'

/** 协议版本（health 里回给客户端比对用）。 */
export const REMOTE_PROTOCOL = 1

/** 远端路径前缀。 */
export const REMOTE_BASE = '/remote/v1'

/** 默认监听端口与绑定地址（只绑局域网口，不动 DSH 的 webServer.host）。 */
export const REMOTE_DEFAULT_PORT = 47800
export const REMOTE_DEFAULT_BIND = '0.0.0.0'

/** 配对码：6 位、120 秒、最多 5 次尝试、一次性。 */
export const REMOTE_PAIR_CODE_DIGITS = 6
export const REMOTE_PAIR_TTL_MS = 120_000
export const REMOTE_PAIR_MAX_ATTEMPTS = 5

/** 上游超时与响应上限（防止一个慢请求拖住网关）。 */
export const REMOTE_UPSTREAM_TIMEOUT_MS = 8_000
export const REMOTE_MAX_RESPONSE_BYTES = 4 * 1024 * 1024

/** 远端请求体上限（v1 只有 pair 带体）。 */
export const REMOTE_MAX_BODY_BYTES = 8 * 1024

/** 限流：未鉴权 / 已鉴权 / 配对各自的每分钟上限（按来源地址计数）。 */
export const REMOTE_RATE_LIMITS = {
  anonymous: 30,
  authorized: 120,
  pair: 10,
}

/** 能力自述的错误码 → HTTP 状态码（kernel 只合并，不写业务词表）。 */
export const REMOTE_ERROR_STATUS = {
  REMOTE_DISABLED: 503,
  REMOTE_UNAUTHORIZED: 401,
  REMOTE_FORBIDDEN: 403,
  REMOTE_PATH_NOT_ALLOWED: 403,
  REMOTE_PAIR_INVALID: 401,
  REMOTE_PAIR_EXPIRED: 410,
  REMOTE_PAIR_ATTEMPTS: 429,
  REMOTE_RATE_LIMITED: 429,
  REMOTE_UPSTREAM_UNAVAILABLE: 502,
  REMOTE_UPSTREAM_TIMEOUT: 504,
  REMOTE_DEVICE_UNKNOWN: 404,
  REMOTE_PORT_BUSY: 409,
  REMOTE_STORE_UNAVAILABLE: 503,
}

/**
 * 远端端点表：`auth` = 是否需要 Bearer token；`upstream` = 透传到的插件路由（null = 网关自答）。
 * 顺序即文档 §4 的顺序；`routeOf` 只做精确匹配（v1 没有前缀路由）。
 */
export const REMOTE_ROUTES = [
  { id: 'health', path: REMOTE_BASE + '/health', method: 'GET', auth: false, upstream: null },
  { id: 'pair', path: REMOTE_BASE + '/pair', method: 'POST', auth: false, upstream: null },
  { id: 'overview', path: REMOTE_BASE + '/overview', method: 'GET', auth: true, upstream: '/dsh-vibe-studio/projects/workbench' },
  { id: 'projects', path: REMOTE_BASE + '/projects', method: 'GET', auth: true, upstream: '/dsh-vibe-studio/projects' },
  { id: 'project', path: REMOTE_BASE + '/projects/item', method: 'GET', auth: true, upstream: '/dsh-vibe-studio/projects/item' },
  { id: 'tasks', path: REMOTE_BASE + '/tasks', method: 'GET', auth: true, upstream: '/dsh-vibe-studio/tasks' },
  { id: 'task', path: REMOTE_BASE + '/tasks/item', method: 'GET', auth: true, upstream: '/dsh-vibe-studio/tasks/item' },
  { id: 'sketches', path: REMOTE_BASE + '/sketches', method: 'GET', auth: true, upstream: '/dsh-vibe-studio/sketches' },
  { id: 'sketch', path: REMOTE_BASE + '/sketches/item', method: 'GET', auth: true, upstream: '/dsh-vibe-studio/sketches/item' },
]

/** 按路径取端点（精确匹配；未命中返回 undefined。调用方据此回 REMOTE_PATH_NOT_ALLOWED）。 */
export function routeOf(pathname) {
  const target = typeof pathname === 'string' ? pathname : ''
  return REMOTE_ROUTES.find((route) => route.path === target)
}

/** 去掉 IPv4-mapped 前缀并小写。 */
function bareAddress(raw) {
  let address = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  if (address.startsWith('::ffff:')) address = address.slice(7)
  return address
}

const PRIVATE_V4 = [/^10\./, /^192\.168\./, /^172\.(1[6-9]|2\d|3[01])\./]

/** 是否回环（127/8、::1、以及 IPv4-mapped 形式）。 */
export function isLoopbackAddress(raw) {
  const address = bareAddress(raw)
  return address === '::1' || address.startsWith('127.')
}

/** 是否私有网段 / 回环（含 IPv6 ULA 与链路本地）；公网地址一律 false。 */
export function isPrivateAddress(raw) {
  const address = bareAddress(raw)
  if (address === '') return false
  if (isLoopbackAddress(address)) return true
  if (address.startsWith('fe80:') || address.startsWith('fec0:')) return true
  // fc00::/7（ULA）：fc 或 fd 开头。
  if (/^f[cd][0-9a-f]{2}:/.test(address)) return true
  return PRIVATE_V4.some((pattern) => pattern.test(address))
}

/** 新设备 token（32 字节，base64url 43 字符）；服务端只存摘要。 */
export function createToken() {
  return randomBytes(32).toString('base64url')
}

/** token 摘要（设备库只存这个，文件泄漏也无法反推 token）。 */
export function digestOf(token) {
  return createHash('sha256').update(String(token), 'utf8').digest('hex')
}

/** 6 位配对码（保留前导零）。 */
export function createPairCode() {
  return String(randomInt(0, 10 ** REMOTE_PAIR_CODE_DIGITS)).padStart(REMOTE_PAIR_CODE_DIGITS, '0')
}

/** 设备名归一：去首尾空白、压空白、上限 60 字；空则回退平台名。 */
export function normalizeDeviceName(raw, fallback = '未命名设备') {
  const text = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : ''
  const value = text === '' ? fallback : text
  return value.length > 60 ? value.slice(0, 60) : value
}

/** 平台归一：只收短标识（ios / ipados / …），非法回退 `unknown`。 */
export function normalizePlatform(raw) {
  const text = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  return /^[a-z][a-z0-9-]{0,15}$/.test(text) ? text : 'unknown'
}
