/**
 * dsh-vibe-studio — 同步远端配置（host sync Model 层，R-115 / 提案 0114）
 *
 * 一个 WebDAV 集合 = 一个远端：`{ enabled, url, username, secret }`。存本机插件存储
 * (`storages/dsh-vibe-studio/sync/remote.v1.json`，权限 0600)，**不进 profile 配置**：
 * 凭据不该落进容易被分享 / 抄进别的 profile 的 `cordis.patch.yml`；URL + 用户名 + 凭据
 * 必须一起读写，拆两处会变成两套口径。
 *
 * 纪律：读面永远只回 `publicRemoteOf()`（`hasSecret` 布尔，不含明文）；坏文件只降级成
 * 「未配置」并带一条 error，不抛到路由（INV-3）。
 */
import { modelError } from '../../../kernel/errors.js'
import { readJsonFile, writeJsonFile } from '../../../kernel/json-file.js'

/** 配置格式（升级时按它判定要不要迁移）。 */
export const REMOTE_FORMAT = 'vibe-sync-remote/v1'

/** 凭据文件的权限位（仅当前用户可读写）。 */
const REMOTE_FILE_MODE = 0o600

/** 未配置时的默认值。 */
function emptyRemote() {
  return { format: REMOTE_FORMAT, enabled: false, url: '', username: '', secret: '', updatedAt: '' }
}

function asString(value) {
  return typeof value === 'string' ? value : ''
}

/**
 * 归一化远端地址：必须是 http/https 绝对 URL，不接受查询串 / 锚点；去掉尾部斜杠。
 * 空串 = 未配置（返回空串，不报错）。
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeRemoteUrl(value) {
  const raw = asString(value).trim()
  if (raw === '') return ''
  let parsed
  try {
    parsed = new URL(raw)
  } catch {
    throw modelError('SYNC_INVALID', '远端地址不是合法 URL：要写完整的 http(s)://主机/路径。')
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw modelError('SYNC_INVALID', '远端地址只支持 http / https（WebDAV 集合）。')
  }
  if (parsed.search !== '' || parsed.hash !== '') {
    throw modelError('SYNC_INVALID', '远端地址不能带查询串或锚点，只写集合目录。')
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, '')
}

/**
 * 把归一化后的地址拆成请求需要的两半：`origin`（协议 + 主机）与 `hrefBase`（编码后的路径，去尾斜杠）。
 * `basePath` 是**解码后**的路径，用来和 PROPFIND 返回的 href 对齐。
 * @param {string} url
 */
export function splitRemoteUrl(url) {
  const parsed = new URL(url)
  const pathname = parsed.pathname.replace(/\/+$/, '')
  let basePath
  try {
    basePath = decodeURIComponent(pathname)
  } catch {
    basePath = pathname
  }
  return {
    origin: parsed.origin,
    hrefBase: pathname === '/' ? '' : pathname,
    basePath,
  }
}

/** Basic 认证头里的 base64（空凭据 = 不带认证头）。 */
export function basicAuthOf(remote) {
  const username = asString(remote?.username)
  const secret = asString(remote?.secret)
  if (username === '' && secret === '') return ''
  return Buffer.from(username + ':' + secret, 'utf8').toString('base64')
}

/** 读面：不含凭据明文，只给 `hasSecret`。 */
export function publicRemoteOf(remote) {
  const value = remote !== null && typeof remote === 'object' ? remote : emptyRemote()
  return {
    enabled: value.enabled === true,
    url: asString(value.url),
    username: asString(value.username),
    hasSecret: asString(value.secret) !== '',
    updatedAt: asString(value.updatedAt),
  }
}

/** 归一化一条配置（坏字段只清空，不抛）。 */
function normalizeRemote(value) {
  const record = value !== null && typeof value === 'object' ? value : {}
  const url = asString(record.url)
  let normalizedUrl = ''
  try {
    normalizedUrl = normalizeRemoteUrl(url)
  } catch {
    normalizedUrl = ''
  }
  return {
    format: REMOTE_FORMAT,
    enabled: record.enabled === true && normalizedUrl !== '',
    url: normalizedUrl,
    username: asString(record.username).trim(),
    secret: asString(record.secret),
    updatedAt: asString(record.updatedAt),
  }
}

/**
 * 读远端配置。
 * @param {{ file: string }} input
 */
export async function readRemote(input) {
  const { value, error } = await readJsonFile(input?.file ?? '', emptyRemote())
  return { remote: normalizeRemote(value), error }
}

/**
 * 保存远端配置：`secret` 传空串 = 沿用原值（页面留空不覆盖）；`url` 传空串 = 清掉地址。
 * @param {{ file: string, input: Record<string, unknown>, now?: () => Date }} params
 */
export async function writeRemote(params) {
  const file = params?.file ?? ''
  const input = params?.input !== null && typeof params.input === 'object' ? params.input : {}
  const now = typeof params.now === 'function' ? params.now : () => new Date()
  const current = await readRemote({ file })
  const previous = current.remote
  const urlGiven = Object.prototype.hasOwnProperty.call(input, 'url')
  const next = normalizeRemote({
    url: urlGiven ? input.url : previous.url,
    username: Object.prototype.hasOwnProperty.call(input, 'username') ? input.username : previous.username,
    secret: typeof input.secret === 'string' && input.secret !== '' ? input.secret : previous.secret,
    enabled: Object.prototype.hasOwnProperty.call(input, 'enabled') ? input.enabled === true : previous.enabled,
    updatedAt: now().toISOString(),
  })
  await writeJsonFile(file, next, { mode: REMOTE_FILE_MODE })
  return { remote: next, publicRemote: publicRemoteOf(next) }
}

/** 清空远端配置（地址 / 用户名 / 凭据 / 开关一起清）。 */
export async function clearRemote(input) {
  const file = input?.file ?? ''
  const next = emptyRemote()
  next.updatedAt = new Date().toISOString()
  await writeJsonFile(file, next, { mode: REMOTE_FILE_MODE })
  return { remote: next, publicRemote: publicRemoteOf(next) }
}
