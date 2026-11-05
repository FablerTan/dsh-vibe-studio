/**
 * dsh-vibe-studio — operation 注册表（host kernel）
 *
 * canonical 路由由「能力 + operation」生成：<routeBase>/<capabilityId><operation.path>。
 * 能力内部不再直接拼 webServer 的 path；旧的插件级 URL 走能力的 aliases，由 kernel 一起挂载，
 * alias 与 canonical 必须命中同一个 handler（否则就是两套校验，触红线 R-G）。
 *
 * operation id 是能力内唯一的短名（list / item / plan / apply / jobState / cancel），
 * 用于探针与后续工具复用；不接受跨能力的同名歧义（全名 = <capabilityId>.<id>）。
 */

/**
 * 规范化一条 operation 声明。
 * @param {string} capabilityId
 * @param {any} operation
 */
function normalizeOperation(capabilityId, operation) {
  const record = operation !== null && typeof operation === 'object' ? operation : {}
  const id = typeof record.id === 'string' ? record.id.trim() : ''
  const method = typeof record.method === 'string' ? record.method.trim().toUpperCase() : ''
  const path = typeof record.path === 'string' ? record.path : ''
  if (id === '' || method === '' || typeof record.handler !== 'function') return null
  if (path !== '' && !path.startsWith('/')) return null
  return { capabilityId, id, method, path, handler: record.handler }
}

/**
 * @param {{ warn?: (message: string, error?: unknown) => void }} [options]
 */
export function createOperationRegistry(options = {}) {
  const warn = typeof options.warn === 'function' ? options.warn : () => {}
  const byKey = new Map()

  function register(capabilityId, operation) {
    const entry = normalizeOperation(capabilityId, operation)
    if (entry === null) {
      warn('operation 声明无效，已跳过：' + capabilityId + '.' + String(operation === null || typeof operation !== 'object' ? '' : operation.id))
      return undefined
    }
    const key = entry.capabilityId + '.' + entry.id
    const exists = byKey.get(key)
    if (exists !== undefined) {
      warn('operation 重复注册，保留首个：' + key)
      return exists
    }
    byKey.set(key, entry)
    return entry
  }

  function registerCapability(capability) {
    const routes = capability !== null && typeof capability === 'object' && Array.isArray(capability.routes) ? capability.routes : []
    for (const route of routes) register(capability.id, route)
  }

  return {
    register,
    registerCapability,
    get: (capabilityId, id) => byKey.get(capabilityId + '.' + id),
    list: (capabilityId) => [...byKey.values()].filter((entry) => entry.capabilityId === capabilityId),
    size: () => byKey.size,
  }
}

/** canonical 路由路径：<routeBase>/<capabilityId><operation.path>。 */
export function operationPathOf(routeBase, capabilityId, path) {
  return routeBase + '/' + capabilityId + (typeof path === 'string' ? path : '')
}
