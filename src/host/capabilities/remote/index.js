/**
 * dsh-vibe-studio — remote 能力（host 侧纵切模块，R-25 / 提案 0083 路径 A）
 *
 * 第四个能力：向 kernel 注册 5 条 canonical 路由（桌面 admin），并持有**第二个监听**——
 * 局域网只读网关（默认 `0.0.0.0:47800`）。协议契约见 `docs/remote-protocol.md`。
 *
 * 纪律：
 *  - 能力之间零 import：网关只按白名单**透传**已有读面，不 import projects / tasks / sketches；
 *  - 默认关闭：状态文件缺省 `enabled:false`，不监听端口就不产生新网络面（零行为变化）；
 *  - 永不 crash boot：状态 / 设备库读写失败、端口占用都只 `warn` 并保持关闭（INV-3）；
 *  - `dispose()` 关 listener + 作废配对码，由组合根统一调用。
 */
import { readFileSync } from 'node:fs'
import { createStoragePaths } from '../../kernel/store.js'
import { registerErrorStatus } from '../../kernel/http.js'
import { createGateway } from './controller/gateway.js'
import { createHandlers } from './controller/handlers.js'
import { createOperations } from './controller/operations.js'
import { createDevicesStore } from './model/devices-store.js'
import { createStateStore } from './model/state-store.js'
import { REMOTE_ERROR_STATUS } from './model/protocol.js'
import { createPairing } from './controller/pairing.js'

export const CAPABILITY_ID = 'remote'

/** 插件版本（health 里回给客户端比对；读不到就回空串，不因此失败）。 */
function pluginVersionOf() {
  try {
    const file = new URL('../../../../package.json', import.meta.url)
    const parsed = JSON.parse(readFileSync(file, 'utf8'))
    return typeof parsed.version === 'string' ? parsed.version : ''
  } catch {
    return ''
  }
}

/**
 * @param {{
 *   storage?: any,
 *   webServerOf?: () => any,
 *   warn?: (message: string, error?: unknown) => void,
 *   now?: () => number,
 *   createServer?: (handler: (req: any, res: any) => Promise<void>) => any,
 *   upstreamRequest?: (input: any) => Promise<any>,
 *   lanAddressesOf?: () => Array<{ address: string, label: string }>,
 * }} [deps]
 */
export function createRemoteCapability(deps) {
  const record = deps !== null && typeof deps === 'object' ? deps : {}
  const warn = typeof record.warn === 'function' ? record.warn : () => {}
  registerErrorStatus(REMOTE_ERROR_STATUS)

  const storage = record.storage ?? createStoragePaths({ pluginName: 'dsh-vibe-studio' })
  const fileOf = (name) => (typeof storage.domainPathOf === 'function'
    ? storage.domainPathOf(CAPABILITY_ID, name)
    : storage.pathOf(CAPABILITY_ID, name))
  const now = typeof record.now === 'function' ? record.now : () => Date.now()

  const stateStore = createStateStore({ file: fileOf('state.v1.json') })
  const devices = createDevicesStore({ file: fileOf('devices.v1.json'), now: () => new Date(now()) })
  const pairing = createPairing({ now })

  // 上游 origin 懒取：webServer 可能在网关之后才绑定端口；取不到就给 502，不在这里阻塞。
  const webServerOf = typeof record.webServerOf === 'function' ? record.webServerOf : () => undefined
  const upstreamOriginOf = () => {
    let server
    try {
      server = webServerOf()
    } catch {
      return undefined
    }
    if (server === null || server === undefined) return undefined
    try {
      // 宿主契约是 getOrigin()（listener 绑定前会抛）；旧对象上的 .origin 仅作兼容保留。
      const origin = typeof server.getOrigin === 'function' ? server.getOrigin() : server.origin
      return typeof origin === 'string' && origin !== '' ? origin : undefined
    } catch {
      // getOrigin() 在 listener 绑定前会抛：按「还没就绪」处理。
      return undefined
    }
  }

  const gateway = createGateway({
    stateOf: () => stateStore.read(),
    devices,
    pairing,
    upstreamOriginOf,
    pluginVersion: pluginVersionOf(),
    warn,
    now,
    createServer: record.createServer,
    upstreamRequest: record.upstreamRequest,
  })

  const operations = createOperations({
    stateStore,
    devices,
    pairing,
    gateway,
    lanAddressesOf: record.lanAddressesOf,
  })
  const handlers = createHandlers({ operations })

  // boot：按状态文件决定是否监听（默认关闭 = 什么都不做）。
  void gateway.apply().catch((error) => warn('远程网关启动失败', error))

  return {
    operations,
    handlers,
    gateway,
    stateStore,
    devices,
    pairing,
    descriptor: {
      id: CAPABILITY_ID,
      label: '手机访问',
      version: 1,
      requires: ['webServer'],
      routes: [
        { id: 'status', method: 'GET', path: '', handler: handlers.status },
        { id: 'enable', method: 'POST', path: '/operations/enable', handler: handlers.enable },
        { id: 'pairing', method: 'POST', path: '/operations/pairing', handler: handlers.pairing },
        { id: 'cancelPairing', method: 'POST', path: '/operations/pairing/cancel', handler: handlers.cancelPairing },
        { id: 'revoke', method: 'POST', path: '/operations/revoke', handler: handlers.revoke },
      ],
      aliases: [],
    },
    dispose() {
      return gateway.dispose()
    },
  }
}
