/**
 * dsh-vibe-studio — 能力注册表（host kernel）
 *
 * 一个能力 = 一份描述符：id（同时是路由前缀 / job 前缀 / 存储目录名）、label、version、
 * requires（依赖的宿主服务名）、routes（该能力的 canonical operation 列表）、aliases（旧的插件级 URL）。
 * 能力之间不互相 import，只经 kernel 注册；禁用某个能力时 boot 不崩、其余能力照常（INV-3）。
 *
 * 描述符校验失败 / id 重复都只 warn（首个生效），绝不抛到 boot。
 */

const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/

/**
 * 校验并归一化能力描述符。
 * @param {any} input
 */
export function defineCapability(input) {
  const record = input !== null && typeof input === 'object' ? input : {}
  const id = typeof record.id === 'string' ? record.id.trim() : ''
  if (!ID_PATTERN.test(id)) throw new Error('能力 id 必须是小写 kebab-case，实际：' + id)
  const routes = Array.isArray(record.routes) ? record.routes : []
  for (const route of routes) {
    if (route === null || typeof route !== 'object' || typeof route.handler !== 'function') {
      throw new Error('能力 ' + id + ' 的 routes 里有非法 operation（handler 必须是函数）')
    }
  }
  const aliases = Array.isArray(record.aliases) ? record.aliases : []
  for (const alias of aliases) {
    if (alias === null || typeof alias !== 'object' || typeof alias.handler !== 'function' || typeof alias.path !== 'string') {
      throw new Error('能力 ' + id + ' 的 aliases 里有非法条目（path / handler 必填）')
    }
  }
  return {
    id,
    label: typeof record.label === 'string' && record.label !== '' ? record.label : id,
    version: Number.isInteger(record.version) && record.version > 0 ? record.version : 1,
    requires: Array.isArray(record.requires) ? record.requires.filter((name) => typeof name === 'string') : [],
    enabled: record.enabled !== false,
    routes,
    aliases,
  }
}

/**
 * 能力注册表。
 * @param {{ warn?: (message: string, error?: unknown) => void }} [options]
 */
export function createCapabilityRegistry(options = {}) {
  const warn = typeof options.warn === 'function' ? options.warn : () => {}
  const byId = new Map()

  function register(input) {
    let capability
    try {
      capability = defineCapability(input)
    } catch (error) {
      warn('能力描述符无效，已跳过：' + (error !== null && typeof error === 'object' && error.message !== undefined ? error.message : String(error)))
      return undefined
    }
    const exists = byId.get(capability.id)
    if (exists !== undefined) {
      warn('能力 id 重复，保留首个：' + capability.id)
      return exists
    }
    byId.set(capability.id, capability)
    return capability
  }

  return {
    register,
    get: (id) => byId.get(id),
    list: () => [...byId.values()],
    enabled: () => [...byId.values()].filter((capability) => capability.enabled !== false),
  }
}
