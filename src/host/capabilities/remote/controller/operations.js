/**
 * dsh-vibe-studio — 远程网关的桌面读 / 写操作（host Controller 层，R-25 / INV-7）
 *
 * 弹层的所有动作都走这里：状态 / 开关 / 生成配对码 / 取消配对 / 撤销设备。
 * 面板（client）与探针共用同一套 operation，不在视图里复制校验与文案（INV-7）。
 *
 * 纪律：
 *  - 开关与端口只写 `remote/state.v1.json`（D76），写完立刻 `gateway.apply()` 起停监听。
 *  - 设备列表**不返回摘要**（只给 id / 名称 / 平台 / 时间 / 是否撤销）。
 *  - 任何一步失败都返回结构化原因，不抛到路由层（INV-3）。
 */
import { networkInterfaces } from 'node:os'
import { REMOTE_DEFAULT_PORT, REMOTE_PROTOCOL, isPrivateAddress } from '../model/protocol.js'

/** 本机可被局域网访问的 IPv4 地址（只列私有网段；回环不列）。 */
export function lanAddressesOf(interfacesOf = networkInterfaces) {
  const entries = []
  let table
  try {
    table = interfacesOf()
  } catch {
    return entries
  }
  for (const [name, list] of Object.entries(table ?? {})) {
    for (const item of Array.isArray(list) ? list : []) {
      if (item === null || typeof item !== 'object') continue
      if (item.family !== 'IPv4' && item.family !== 4) continue
      if (item.internal === true) continue
      if (!isPrivateAddress(item.address)) continue
      entries.push({ address: item.address, label: name })
    }
  }
  return entries
}

/**
 * @param {{
 *   stateStore: any,
 *   devices: any,
 *   pairing: any,
 *   gateway: any,
 *   lanAddressesOf?: () => Array<{ address: string, label: string }>,
 * }} deps
 */
export function createOperations(deps) {
  const record = deps !== null && typeof deps === 'object' ? deps : {}
  const stateStore = record.stateStore
  const devices = record.devices
  const pairing = record.pairing
  const gateway = record.gateway
  const addressesOf = typeof record.lanAddressesOf === 'function' ? record.lanAddressesOf : lanAddressesOf

  /** 设备读面：去掉摘要，只给桌面需要的事实。 */
  async function deviceViews() {
    const list = await devices.list()
    return list.map((device) => ({
      id: device.id,
      name: device.name,
      platform: device.platform,
      createdAt: device.createdAt,
      lastSeenAt: device.lastSeenAt,
      revoked: device.revokedAt !== '',
      revokedAt: device.revokedAt,
    }))
  }

  async function status() {
    const state = await stateStore.read()
    const listening = gateway.isListening()
    return {
      protocol: REMOTE_PROTOCOL,
      enabled: state.enabled,
      port: state.port,
      defaultPort: REMOTE_DEFAULT_PORT,
      listening,
      listeningPort: gateway.portOf(),
      addresses: addressesOf(),
      pairing: pairing.status(),
      devices: await deviceViews(),
      error: gateway.errorOf(),
      stateError: stateStore.errorOf(),
      devicesError: devices.errorOf(),
    }
  }

  /**
   * 开 / 关远程网关（可顺带改端口）。写状态成功后再起停监听；
   * 监听失败不回滚「开启」状态——桌面会看到 `listening:false` + `error` 并提示换端口。
   */
  async function enable(input) {
    const patch = input !== null && typeof input === 'object' ? input : {}
    const next = { enabled: patch.enabled === true }
    if (patch.port !== undefined) next.port = patch.port
    const written = await stateStore.write(next)
    const applied = await gateway.apply()
    return {
      enabled: applied.enabled,
      port: applied.port,
      listening: applied.listening,
      error: applied.error,
      stateWriteFailed: written.ok !== true,
      state: await status(),
    }
  }

  /** 生成一次性配对码（会作废旧码）。 */
  async function startPairing() {
    const state = await stateStore.read()
    if (state.enabled !== true) {
      const error = new Error('先打开「手机访问」，再生成配对码。')
      error.code = 'REMOTE_DISABLED'
      throw error
    }
    if (gateway.isListening() !== true) {
      const error = new Error(gateway.errorOf() !== '' ? gateway.errorOf() : '网关没有在监听；请先检查端口。')
      error.code = 'REMOTE_PORT_BUSY'
      throw error
    }
    return pairing.start()
  }

  function cancelPairing() {
    return { cancelled: pairing.cancel(), pairing: pairing.status() }
  }

  /** 撤销一台设备或全部；未知设备给稳定错误码（不静默成功）。 */
  async function revoke(input) {
    const patch = input !== null && typeof input === 'object' ? input : {}
    if (patch.all === true) {
      const count = await devices.revokeAll()
      return { revoked: count, all: true, devices: await deviceViews() }
    }
    const deviceId = typeof patch.deviceId === 'string' ? patch.deviceId.trim() : ''
    if (deviceId === '') {
      const error = new Error('缺少 deviceId（或传 all: true 撤销全部）。')
      error.code = 'INVALID_INPUT'
      throw error
    }
    const hit = await devices.revoke(deviceId)
    if (hit !== true) {
      const error = new Error('设备不存在（可能已被撤销或从未配对）。')
      error.code = 'REMOTE_DEVICE_UNKNOWN'
      throw error
    }
    return { revoked: 1, all: false, devices: await deviceViews() }
  }

  return { status, enable, startPairing, cancelPairing, revoke, deviceViews }
}
