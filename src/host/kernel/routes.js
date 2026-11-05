/**
 * dsh-vibe-studio — 路由挂载（host kernel）
 *
 * 只做一件事：把「能力注册表 + operation 注册表」翻译成宿主 webServer 的 exact 路由。
 *  - canonical：<routeBase>/<capabilityId><operation.path>（如 /dsh-vibe-studio/projects/item）；
 *  - alias：能力声明的旧插件级 URL（/dsh-vibe-studio/project 等），与 canonical 命中同一个 handler；
 *  - 不注册 prefix 兜底路由：宿主对 prefix 的匹配优先级没有契约保证，抢注册可能遮蔽 exact 路由，
 *    未知路径交给宿主 webServer 的 404（能力之外的路径本来就不该被插件接管）。
 *
 * 单条注册失败只 warn（INV-3：一个能力注册失败不拖垮其余路由）。
 */
import { sendError } from './http.js'
import { operationPathOf } from './operations.js'

/** 未知 operation 的兜底（仅用于直接调用校验，不注册成路由）。 */
export function notFoundHandler(req, res) {
  sendError(res, 404, 'NOT_FOUND', '未知的能力路由；请检查能力命名空间 /dsh-vibe-studio/<capability>/...。')
}

/**
 * 生成路由表（纯函数，探针直接断言）。
 * @param {{ registry: any, routeBase: string }} input
 */
export function createRouteTable(input) {
  const record = input !== null && typeof input === 'object' ? input : {}
  const registry = record.registry
  const routeBase = typeof record.routeBase === 'string' && record.routeBase !== '' ? record.routeBase : '/dsh-vibe-studio'
  const routes = []
  for (const capability of registry.enabled()) {
    for (const operation of capability.routes) {
      routes.push({
        kind: 'exact',
        path: operationPathOf(routeBase, capability.id, operation.path),
        method: operation.method,
        handler: operation.handler,
        capability: capability.id,
        operation: operation.id,
      })
    }
    for (const alias of capability.aliases) {
      routes.push({
        kind: 'exact',
        path: alias.path,
        method: alias.method,
        handler: alias.handler,
        capability: capability.id,
        operation: alias.operation,
        alias: true,
      })
    }
  }
  return routes
}

/**
 * 挂载全部路由，返回 dispose 列表。
 * @param {any} webServer
 * @param {{ registry: any, routeBase: string, warn?: (message: string, error?: unknown) => void }} input
 */
export function mountRoutes(webServer, input) {
  const record = input !== null && typeof input === 'object' ? input : {}
  const warn = typeof record.warn === 'function' ? record.warn : () => {}
  const disposers = []
  for (const route of createRouteTable({ registry: record.registry, routeBase: record.routeBase })) {
    try {
      const dispose = webServer.register(route)
      if (typeof dispose === 'function') disposers.push(dispose)
    } catch (error) {
      warn('注册路由失败：' + route.path, error)
    }
  }
  return disposers
}
