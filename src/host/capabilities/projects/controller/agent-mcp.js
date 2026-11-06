/**
 * dsh-vibe-studio — 按项目 cwd 收窄 MCP 工具（host Controller 层，R-34 / 提案 0034）
 *
 * 目标：项目 A 的会话看不到只属于项目 B 的 MCP 工具，项目 B 反之。做法是**只收窄可见性，不接管连接**：
 *  - 全局 MCP 行（profile 里的 `@deepseek-ai/dsh-mcp-client`）照常加载、照常连；
 *  - agent 创建时按 `cwd` 找到被管理项目（锚点是 `vibe-studio.json`，INV-10），读它的
 *    `.vibe-studio/mcp.json` 白名单，用 `ctx.tools.restrict({ deny })` 把不在白名单里的 `mcp__*` 工具
 *    从该 agent 的可见性里摘掉；`mcp-resources` 的三个工具用 `ctx.tools.guard()` 按 `server` 参数拦截。
 *
 * 纪律：
 *  - 纯读：本文件不写任何文件（写盘只在 operation 层用户点击保存时发生，INV-5）；
 *  - 永不 crash boot / agent 创建：`agent/created` 是 serial 监听（抛错会让创建失败），所以整条链路
 *    try/catch，缺服务（tools / workingDirectory / loader）或坏配置时静默降级为「不限制」（INV-3）；
 *  - 缺文件 / 坏文件 = 不限制，保持现状；`enabled: []` 才会真的屏蔽全部 MCP 工具；
 *  - 白名单粒度是 serverName；preset 内 scoped 注册的 MCP 行不归本机制管（restrict 只作用于全局工具，
 *    文档已说明）。
 */
import { readManifest } from '../model/manifest.js'
import {
  listGlobalMcpServers,
  readProjectMcp,
  resourceGuardOf,
  restrictionPlanOf,
} from '../model/mcp.js'

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null
}

function asString(value) {
  return typeof value === 'string' ? value : ''
}

function messageOf(error) {
  if (error === null || error === undefined) return ''
  if (typeof error === 'object' && typeof error.message === 'string' && error.message !== '') return error.message
  return String(error)
}

/**
 * 取 agent 的工作目录（只读）。优先 `workingDirectory.ensure`（宿主会话当前目录，含会话内改目录），
 * 退化为 session header 的 cwd；都拿不到 → 空串（不生效，不猜）。
 * @param {any} agent
 * @param {any} payload agent/created 的载荷（带 signal）
 * @param {() => any} workingDirectoryOf
 */
async function cwdOf(agent, payload, workingDirectoryOf) {
  const session = asRecord(agent.session) ?? {}
  const header = asRecord(session.header) ?? {}
  let cwd = asString(header.cwd)
  const workingDirectory = workingDirectoryOf()
  if (workingDirectory !== undefined && workingDirectory !== null && typeof workingDirectory.ensure === 'function') {
    try {
      const ensured = await workingDirectory.ensure(agent, asRecord(payload)?.signal)
      if (typeof ensured === 'string' && ensured !== '') cwd = ensured
    } catch {
      /* 取不到当前目录：退回 session header 的 cwd */
    }
  }
  return cwd
}

/**
 * 装 MCP 可见性限制（白名单里的 server 之外全部 deny）+ 资源工具守卫。
 *
 * 重算：MCP 重连 / 工具表变化会发 `tools/change`，此时先摘掉旧限制、按最新可见工具名重算再装
 * （restrict 的 deny 名单必须是当前已知工具名，否则会抛错）。agent 销毁时由 scope effect 释放。
 */
function installMcpRestriction(agent, payload, serverNames, enabled, warn) {
  const ctx = agent.ctx
  const tools = ctx.tools
  if (tools === null || tools === undefined) return
  let lift = null
  const apply = () => {
    try {
      if (typeof lift === 'function') {
        lift()
        lift = null
      }
    } catch {
      /* 旧限制摘除失败不影响重算 */
    }
    try {
      const schemas = typeof tools.schemas === 'function' ? tools.schemas() : []
      const toolNames = (Array.isArray(schemas) ? schemas : [])
        .map((schema) => asString(asRecord(schema)?.name))
        .filter((name) => name !== '')
      const plan = restrictionPlanOf({ toolNames, serverNames, enabled })
      if (plan === null || plan.deny.length === 0) return
      const registered = ctx.tools.restrict({ deny: plan.deny })
      if (typeof registered === 'function') lift = registered
    } catch (error) {
      warn('按项目收窄 MCP 工具失败（本项目按「不限制」继续）', error)
    }
  }
  apply()
  try {
    ctx.on('tools/change', () => apply())
  } catch {
    /* 宿主没有 tools/change：只在 agent 创建时收窄一次 */
  }
  try {
    ctx.effect(() => () => {
      try {
        if (typeof lift === 'function') lift()
      } catch {
        /* 幂等清理 */
      }
      lift = null
    }, 'dsh-vibe-studio: mcp restriction')
  } catch {
    /* 没有 effect 可用：限制随 agent scope 一起释放 */
  }
}

/** 资源工具守卫（`mcp-resources` 三件套按 `server` 参数拦截；随 agent scope 释放）。 */
function installResourceGuard(agent, enabled, warn) {
  const ctx = agent.ctx
  try {
    const tools = ctx.tools
    if (tools === null || tools === undefined || typeof tools.guard !== 'function') return
    const guard = resourceGuardOf(enabled)
    ctx.effect(() => tools.guard(guard), 'dsh-vibe-studio: mcp resource guard')
  } catch (error) {
    warn('MCP 资源工具守卫安装失败（资源读取不受本项目白名单限制）', error)
  }
}

/**
 * 把一个 agent 的 MCP 可见性按项目配置收窄。纯读、失败只 warn、永不抛（agent/created 是 serial 监听）。
 * @param {{ loaderOf?: () => any, workingDirectoryOf?: () => any, warn?: Function }} deps
 */
async function applyToAgent(payload, deps) {
  const record = asRecord(payload)
  const agent = asRecord(record?.agent)
  if (agent === null || typeof agent !== 'object') return
  const warn = typeof deps.warn === 'function' ? deps.warn : () => {}
  const workingDirectoryOf = typeof deps.workingDirectoryOf === 'function' ? deps.workingDirectoryOf : () => undefined
  const loaderOf = typeof deps.loaderOf === 'function' ? deps.loaderOf : () => undefined

  const cwd = await cwdOf(agent, record, workingDirectoryOf)
  if (cwd === '') return
  // 只对被管理项目生效：锚点仍是 vibe-studio.json（INV-10）；读不到 / 不合法都不生效。
  let found = null
  try {
    found = await readManifest(cwd)
  } catch {
    found = null
  }
  if (found === null) return
  const local = await readProjectMcp(cwd)
  if (local.enabled === null) return
  const listed = listGlobalMcpServers(loaderOf())
  const serverNames = listed.servers.map((item) => item.serverName)
  if (serverNames.length === 0) return
  installMcpRestriction(agent, record, serverNames, local.enabled, warn)
  installResourceGuard(agent, local.enabled, warn)
}

/**
 * 装配 agent 级 MCP 过滤（组合根调用；返回幂等 dispose）。
 *
 * 监听 `agent/created`（serial、prepend）：在首个 turn 组装之前装好限制。
 * 缺 `ctx.on` / 事件不被支持 → 返回空 dispose（能力不生效，boot 不受影响）。
 * @param {any} ctx 宿主根上下文
 * @param {{ loaderOf?: () => any, workingDirectoryOf?: () => any, warn?: (message: string, error?: unknown) => void }} [deps]
 * @returns {() => void}
 */
export function installAgentMcp(ctx, deps) {
  const settings = asRecord(deps) ?? {}
  if (ctx === null || typeof ctx !== 'object' || typeof ctx.on !== 'function') return () => {}
  const warn = typeof settings.warn === 'function' ? settings.warn : () => {}
  let dispose
  try {
    dispose = ctx.on('agent/created', (payload) => {
      // serial 监听：内部已全量兜底，这里再兜一层，绝不因本插件让会话创建失败（INV-3）。
      return applyToAgent(payload, settings).catch((error) => {
        warn('按项目收窄 MCP 工具失败', error)
      })
    }, { prepend: true })
  } catch (error) {
    warn('订阅 agent/created 失败（按项目 MCP 过滤未生效）', messageOf(error))
    return () => {}
  }
  return () => {
    try {
      if (typeof dispose === 'function') dispose()
    } catch {
      /* 幂等清理 */
    }
  }
}
