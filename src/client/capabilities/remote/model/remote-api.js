/**
 * dsh-vibe-studio — remote 能力 Model：HTTP 适配与读面归一化（R-25 / 提案 0083）
 *
 * 只经 kernel `requestEnvelope` 访问 canonical 路径（INV-2）；不碰 React / DOM。
 * 归一化只做「坏字段回落」，不重算 host 的判定（开关 / 监听 / 设备状态都是 host 事实，INV-1）。
 */

function asNumber(value, fallback = 0) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

/** 地址条目归一：只留「像 IPv4」的字符串，label 可空。 */
function normalizeAddress(raw) {
  const record = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const address = asString(record.address).trim()
  if (address === '') return null
  return { address, label: asString(record.label).trim() }
}

/** 设备条目归一：id 缺失即丢（没有 id 就没法撤销）。 */
function normalizeDevice(raw) {
  const record = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const id = asString(record.id).trim()
  if (id === '') return null
  return {
    id,
    name: asString(record.name).trim() === '' ? '未命名设备' : asString(record.name).trim(),
    platform: asString(record.platform).trim(),
    createdAt: asString(record.createdAt),
    lastSeenAt: asString(record.lastSeenAt),
    revoked: record.revoked === true,
    revokedAt: asString(record.revokedAt),
  }
}

/** 配对码状态归一：缺 expiresAt 视为没有活动码。 */
function normalizePairing(raw) {
  const record = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const expiresAt = asString(record.expiresAt)
  const active = record.active === true && expiresAt !== ''
  return {
    active,
    expiresAt,
    remainingMs: Math.max(0, asNumber(record.remainingMs)),
    attemptsLeft: Math.max(0, asNumber(record.attemptsLeft)),
  }
}

/**
 * 状态读面归一（GET /remote）。
 * @returns {{
 *   protocol: number, enabled: boolean, port: number, defaultPort: number,
 *   listening: boolean, listeningPort: number,
 *   addresses: Array<{ address: string, label: string }>,
 *   pairing: { active: boolean, expiresAt: string, remainingMs: number, attemptsLeft: number },
 *   devices: Array<Record<string, any>>,
 *   error: string, stateError: string, devicesError: string,
 * }}
 */
function normalizeRemoteStatus(raw) {
  const record = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const devices = Array.isArray(record.devices) ? record.devices.map(normalizeDevice).filter((item) => item !== null) : []
  const addresses = Array.isArray(record.addresses) ? record.addresses.map(normalizeAddress).filter((item) => item !== null) : []
  return {
    protocol: asNumber(record.protocol, 1),
    enabled: record.enabled === true,
    port: asNumber(record.port, 47800),
    defaultPort: asNumber(record.defaultPort, 47800),
    listening: record.listening === true,
    listeningPort: asNumber(record.listeningPort),
    addresses,
    pairing: normalizePairing(record.pairing),
    devices,
    error: asString(record.error),
    stateError: asString(record.stateError),
    devicesError: asString(record.devicesError),
  }
}

/** App 里要填的地址：优先第一条局域网地址 + 真实监听端口；没有地址返回空串。 */
function remoteUrlOf(status) {
  const record = status !== null && typeof status === 'object' ? status : {}
  const addresses = Array.isArray(record.addresses) ? record.addresses : []
  const address = addresses.length === 0 ? '' : asString(addresses[0].address)
  if (address === '') return ''
  const port = asNumber(record.listeningPort) > 0 ? asNumber(record.listeningPort) : asNumber(record.port, 47800)
  return 'http://' + address + ':' + String(port)
}

/** 倒计时文案（m:ss）；过期或没有 expiresAt 返回空串。 */
function pairingCountdownOf(expiresAt, nowMs) {
  const deadline = Date.parse(asString(expiresAt))
  if (!Number.isFinite(deadline)) return ''
  const remain = deadline - (typeof nowMs === 'number' ? nowMs : Date.now())
  if (remain <= 0) return ''
  const totalSeconds = Math.floor(remain / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return String(minutes) + ':' + String(seconds).padStart(2, '0')
}

/** 读状态（只读）。 */
async function fetchRemoteStatus(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const value = await requestEnvelope(REMOTE_PATHS.status, {
    method: 'GET',
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '读取手机访问状态失败。',
  })
  return normalizeRemoteStatus(value)
}

/** 开 / 关网关（写：用户点击才发，INV-5）。 */
async function setRemoteEnabled(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const body = { enabled: settings.enabled === true }
  if (typeof settings.port === 'number') body.port = settings.port
  const value = await requestEnvelope(REMOTE_PATHS.enable, {
    method: 'POST',
    body,
    fetchImpl: settings.fetchImpl,
    failureMessage: settings.enabled === true ? '开启手机访问失败。' : '关闭手机访问失败。',
  })
  const record = value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
  return {
    enabled: record.enabled === true,
    listening: record.listening === true,
    port: asNumber(record.port, 47800),
    error: asString(record.error),
    status: normalizeRemoteStatus(record.state),
  }
}

/** 生成配对码（写：用户点击）。 */
async function startRemotePairing(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const value = await requestEnvelope(REMOTE_PATHS.pairing, {
    method: 'POST',
    body: {},
    fetchImpl: settings.fetchImpl,
    failureMessage: '生成配对码失败。',
  })
  const record = value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
  return { code: asString(record.code), expiresAt: asString(record.expiresAt), ttlMs: asNumber(record.ttlMs) }
}

/** 取消配对码（写：用户点击）。 */
async function cancelRemotePairing(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const value = await requestEnvelope(REMOTE_PATHS.cancelPairing, {
    method: 'POST',
    body: {},
    fetchImpl: settings.fetchImpl,
    failureMessage: '取消配对码失败。',
  })
  const record = value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
  return { cancelled: record.cancelled === true, pairing: normalizePairing(record.pairing) }
}

/** 撤销设备（单台 deviceId / 全部 all: true）。 */
async function revokeRemoteDevice(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const body = settings.all === true ? { all: true } : { deviceId: asString(settings.deviceId).trim() }
  const value = await requestEnvelope(REMOTE_PATHS.revoke, {
    method: 'POST',
    body,
    fetchImpl: settings.fetchImpl,
    failureMessage: '撤销设备失败。',
  })
  const record = value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
  return {
    revoked: asNumber(record.revoked),
    all: record.all === true,
    devices: Array.isArray(record.devices) ? record.devices.map(normalizeDevice).filter((item) => item !== null) : [],
  }
}
