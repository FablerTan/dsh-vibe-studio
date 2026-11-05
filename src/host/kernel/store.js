/**
 * dsh-vibe-studio — 分域存储路径（host kernel）
 *
 * 本机数据只放在 profile 数据目录：<DSH_HOME 或 ~/.dsh>/storages/<插件名>/...
 * P0 先只提供「同一个根 + 同一层目录」的路径 helper，输出与搬迁前逐字符一致
 * （storages/<插件名>/recent.json）；按能力分域（<插件名>/<能力>/...）留到 R-22 的存储提案，
 * 届时必须带「旧路径读兼容 + 迁移探针」，不能静默换位置（INV-10 的缓存可重建口径）。
 */
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

/** 本机数据根：优先 DSH_HOME，否则 ~/.dsh（与本仓库其他插件一致）。 */
export function storageRootOf() {
  const env = typeof process.env.DSH_HOME === 'string' ? process.env.DSH_HOME.trim() : ''
  return env === '' ? join(homedir(), '.dsh') : resolve(env)
}

/**
 * 插件自己的存储目录 helper。
 * @param {{ pluginName: string }} options
 */
export function createStoragePaths(options) {
  const pluginName = options === null || typeof options !== 'object' ? '' : String(options.pluginName ?? '')
  if (pluginName.trim() === '') throw new Error('createStoragePaths 需要插件名')
  const root = storageRootOf()
  const base = join(root, 'storages', pluginName.trim())
  return {
    root,
    base,
    /** 插件存储目录下的文件路径（保持与搬迁前同层同形状）。 */
    pathOf(...parts) {
      return join(base, ...parts.map((part) => String(part)))
    },
  }
}
