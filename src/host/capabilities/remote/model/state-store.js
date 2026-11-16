/**
 * dsh-vibe-studio — 远程网关开关状态（host Model 层，R-25 / D76）
 *
 * 唯一的开关事实源：`<DSH_HOME>/storages/dsh-vibe-studio/remote/state.v1.json`
 * （`{ schema: 1, enabled: boolean, port: number }`）。
 *
 * 为什么不放插件 Config（D76）：DSH 配置表单是 profile 补丁，运行时改写要走 settings 服务，
 * 而插件拿不到自己那条 entry 的 ns；把开关同时放在 Config 与弹层又会变成两个事实源。
 *
 * 纪律：这是本机状态（可重建、不入库）；坏文件 / 读写失败一律降级为「默认关闭」并给 cause，
 * 绝不因为状态文件坏了让 host 半身加载失败（INV-3）。
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { REMOTE_DEFAULT_PORT } from './protocol.js'

const STATE_SCHEMA = 1

/** 端口合法区间：只接受非保留端口（1024..65535）。 */
export function normalizePort(raw) {
  const value = Number(raw)
  if (!Number.isInteger(value) || value < 1024 || value > 65535) return REMOTE_DEFAULT_PORT
  return value
}

/** 状态归一：只认 enabled / port，缺省是「关闭 + 默认端口」。 */
export function normalizeState(raw) {
  const record = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  return {
    enabled: record.enabled === true,
    port: normalizePort(record.port),
  }
}

/**
 * @param {{ file: string }} options 状态文件绝对路径
 */
export function createStateStore(options) {
  const file = options.file
  /** @type {{ enabled: boolean, port: number } | null} */
  let cached = null
  let error = ''

  async function load() {
    if (cached !== null) return cached
    let text = ''
    try {
      text = await readFile(file, 'utf8')
    } catch {
      // 没有状态文件 = 从没开过远程（默认关闭，不是错误）。
      cached = normalizeState(undefined)
      return cached
    }
    try {
      cached = normalizeState(JSON.parse(text))
    } catch {
      error = '远程状态文件不是合法 JSON；已按「关闭 + 默认端口」处理。'
      cached = normalizeState(undefined)
    }
    return cached
  }

  async function save(state) {
    try {
      await mkdir(dirname(file), { recursive: true })
      const payload = JSON.stringify({ schema: STATE_SCHEMA, enabled: state.enabled, port: state.port }, null, 2) + '\n'
      const temp = file + '.tmp'
      await writeFile(temp, payload, 'utf8')
      await rename(temp, file)
      error = ''
      return true
    } catch (cause) {
      error = '远程状态写入失败：' + (cause !== null && typeof cause === 'object' && cause.code !== undefined ? String(cause.code) : '未知错误')
      return false
    }
  }

  return {
    file,
    read: load,
    /** 合并写入（只认 enabled / port）；写失败不回滚内存值（下次读文件为准）。 */
    async write(patch) {
      const current = await load()
      const next = normalizeState({ ...current, ...(patch !== null && typeof patch === 'object' ? patch : {}) })
      cached = next
      const ok = await save(next)
      return { state: next, ok }
    },
    errorOf: () => error,
  }
}
