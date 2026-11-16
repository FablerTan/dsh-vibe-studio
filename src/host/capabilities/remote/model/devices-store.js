/**
 * dsh-vibe-studio — 远程设备库（host Model 层，R-25 / 提案 0083）
 *
 * `<DSH_HOME>/storages/dsh-vibe-studio/remote/devices.v1.json`：
 * `{ schema: 1, devices: [{ id, name, platform, digest, createdAt, lastSeenAt, revokedAt }] }`
 *
 * 纪律：
 *  - 只存 token 的 `sha256`（`digest`），不存明文；文件泄漏也无法反推 token。
 *  - 坏文件 / 读失败 → 空库 + `errorOf()` 说明；写入失败只记错不抛（设备库坏了不能拖垮 boot，INV-3）。
 *  - 撤销是**软标记**（`revokedAt`），保留记录便于桌面显示「已撤销」；只有 `revokeAll` 之外不做物理删除。
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

const DEVICES_SCHEMA = 1

/** 设备上限：家庭 / 办公局域网够用，也给文件大小一个上界。 */
export const REMOTE_DEVICE_LIMIT = 32

function normalizeDevice(raw) {
  const record = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const id = typeof record.id === 'string' ? record.id.trim() : ''
  const digest = typeof record.digest === 'string' ? record.digest.trim() : ''
  if (id === '' || !/^[a-f0-9]{64}$/.test(digest)) return null
  return {
    id,
    name: typeof record.name === 'string' && record.name.trim() !== '' ? record.name.trim() : '未命名设备',
    platform: typeof record.platform === 'string' && record.platform !== '' ? record.platform : 'unknown',
    digest,
    createdAt: typeof record.createdAt === 'string' ? record.createdAt : '',
    lastSeenAt: typeof record.lastSeenAt === 'string' ? record.lastSeenAt : '',
    revokedAt: typeof record.revokedAt === 'string' ? record.revokedAt : '',
  }
}

function normalizeDevices(raw) {
  const record = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const list = Array.isArray(record.devices) ? record.devices : []
  const seen = new Set()
  const devices = []
  for (const item of list) {
    const device = normalizeDevice(item)
    if (device === null || seen.has(device.id)) continue
    seen.add(device.id)
    devices.push(device)
    if (devices.length >= REMOTE_DEVICE_LIMIT) break
  }
  return devices
}

/**
 * @param {{ file: string, now?: () => Date }} options 设备库绝对路径与可选时钟（探针用）
 */
export function createDevicesStore(options) {
  const file = options.file
  const now = typeof options.now === 'function' ? options.now : () => new Date()
  /** @type {ReturnType<typeof normalizeDevice>[] | null} */
  let cached = null
  let error = ''

  async function load() {
    if (cached !== null) return cached
    let text = ''
    try {
      text = await readFile(file, 'utf8')
    } catch {
      cached = []
      return cached
    }
    try {
      cached = normalizeDevices(JSON.parse(text))
    } catch {
      error = '远程设备库不是合法 JSON；已按空库处理（重新配对即可，旧 token 全部失效）。'
      cached = []
    }
    return cached
  }

  async function save(devices) {
    try {
      await mkdir(dirname(file), { recursive: true })
      const payload = JSON.stringify({ schema: DEVICES_SCHEMA, devices }, null, 2) + '\n'
      const temp = file + '.tmp'
      await writeFile(temp, payload, 'utf8')
      await rename(temp, file)
      error = ''
      return true
    } catch (cause) {
      error = '远程设备库写入失败：' + (cause !== null && typeof cause === 'object' && cause.code !== undefined ? String(cause.code) : '未知错误')
      return false
    }
  }

  return {
    file,
    /** 全部设备（含已撤销），按创建时间倒序（新的在前）。 */
    async list() {
      const devices = [...(await load())]
      return devices.sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
    },
    /** 按 token 摘要找**未撤销**设备；找不到返回 undefined。 */
    async findActive(digest) {
      const target = typeof digest === 'string' ? digest : ''
      if (target === '') return undefined
      const devices = await load()
      return devices.find((device) => device.digest === target && device.revokedAt === '')
    },
    /** 记一次在线（同一设备 60 秒内不重复写盘）。 */
    async touch(id) {
      const devices = await load()
      const device = devices.find((item) => item.id === id)
      if (device === undefined) return false
      const stamp = now().toISOString()
      if (device.lastSeenAt !== '') {
        const last = Date.parse(device.lastSeenAt)
        if (Number.isFinite(last) && Date.now() - last < 60_000) return true
      }
      device.lastSeenAt = stamp
      await save(devices)
      return true
    },
    /** 新增一台设备（id 由调用方给，摘要已算好）；超上限时挤掉最早的一台。 */
    async add(input) {
      const devices = await load()
      const stamp = now().toISOString()
      const device = normalizeDevice({ ...input, createdAt: stamp, lastSeenAt: '', revokedAt: '' })
      if (device === null) return undefined
      const next = [device, ...devices.filter((item) => item.id !== device.id)]
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
        .slice(0, REMOTE_DEVICE_LIMIT)
      cached = next
      const ok = await save(next)
      return ok ? device : undefined
    },
    /** 撤销一台设备（软标记）；返回是否命中。 */
    async revoke(id) {
      const devices = await load()
      const device = devices.find((item) => item.id === id)
      if (device === undefined) return false
      if (device.revokedAt === '') {
        device.revokedAt = now().toISOString()
        await save(devices)
      }
      return true
    },
    /** 撤销全部；返回本次新撤销的台数。 */
    async revokeAll() {
      const devices = await load()
      const stamp = now().toISOString()
      let changed = 0
      for (const device of devices) {
        if (device.revokedAt !== '') continue
        device.revokedAt = stamp
        changed += 1
      }
      if (changed > 0) await save(devices)
      return changed
    },
    errorOf: () => error,
  }
}
