/**
 * dsh-vibe-studio — 分域存储路径（host kernel）
 *
 * 本机数据只放在 profile 数据目录：<DSH_HOME 或 ~/.dsh>/storages/<插件名>/...
 *  - pathOf(...)：插件根下的扁平文件（recent.json），输出与搬迁前逐字符一致；
 *  - domainPathOf(capabilityId, ...)：按能力分域（<插件名>/<能力>/...），R-22 起 tasks 使用。
 * 两者都只拼路径、不碰文件系统；分域目录由写入方自己 mkdir -p（任务库是新建文件，无旧路径迁移）。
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
    /**
     * 能力分域路径：<插件存储目录>/<能力 id>/<...parts>（R-22）。
     * 能力 id 必须是非空字符串；不校验 id 字符集（能力注册表已校验）。
     */
    domainPathOf(capabilityId, ...parts) {
      const domain = String(capabilityId ?? '').trim()
      if (domain === '') throw new Error('domainPathOf 需要能力 id')
      return join(base, domain, ...parts.map((part) => String(part)))
    },
  }
}
