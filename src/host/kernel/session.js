/**
 * dsh-vibe-studio — 会话桥（host kernel，R-26 / 提案 0020）
 *
 * R-21 时刻意没有建这个文件（「P0 没有第二个消费者」，提案 0016 §4.2.5）。
 * R-26 的自动派单是 `sessionController` 的第二个消费者：projects 的交接（R-11）与 tasks 的调度器
 * 必须共用同一份「建会话 + 投递 + 超时 + 错误收敛」实现（INV-1 / INV-7）。
 *
 * 纪律：
 *  - sessionController 是**可选**服务：取不到就返回 available()=false，调用方自行降级；
 *  - create / prompt / list 的任何异常与超时都收敛进返回值（code + message），不向上抛；
 *  - 本文件不碰任务 / 项目语义，也不生成任何文案；只做服务适配。
 *
 * 会话归属（v0.63.1）：宿主左栏的「项目目录」分组只看 `workspace.sessionIds`
 * （`ctx.workspaceRegistry` 的记录），而 `sessionController.create({ cwd })` 只建会话、**不加入任何
 * Workspace**；于是派单 / 交接出来的会话一直停在「未分组」，重启后才由 bootstrap 按 header.cwd 补登记。
 * 这里在 create 前解析 cwd 对应的 Workspace（没有就按目录 idempotent 建一个，与 DSH 自身
 * webhook 建会话的做法一致），改用 `create({ workspaceId })`：会话立即落在对应项目目录下，
 * header.cwd 仍是该目录（工作树只改运行时工作目录，不改 header），所以工作树模式也不破坏归属。
 */
import { randomUUID } from 'node:crypto'
import { realpath } from 'node:fs/promises'

/** create / prompt 的等待上限：交接或派单慢不该拖住调用方。 */
const DEFAULT_TIMEOUT_MS = 15000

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
 * 会话桥：懒取会话服务，提供「建 + 投递」「列清单」两件事。
 * @param {{ sessionControllerOf?: () => unknown, workspaceRegistryOf?: () => unknown, timeoutMs?: number }} [options]
 *   workspaceRegistryOf：宿主 `ctx.workspaceRegistry`（可选；取不到就沿用 `create({ cwd })`，只是会话不分组）。
 */
export function createSessionBridge(options = {}) {
  const settings = asRecord(options) ?? {}
  const sessionControllerOf = settings.sessionControllerOf
  const workspaceRegistryOf = settings.workspaceRegistryOf
  const timeoutMs = typeof settings.timeoutMs === 'number' && settings.timeoutMs > 0
    ? settings.timeoutMs
    : DEFAULT_TIMEOUT_MS

  /** 取可选会话服务（懒取：宿主服务可能晚于路由注册就绪）。 */
  function controllerOf() {
    if (typeof sessionControllerOf !== 'function') return undefined
    let service
    try {
      service = sessionControllerOf()
    } catch {
      return undefined
    }
    if (service === null || typeof service !== 'object') return undefined
    if (typeof service.create !== 'function' || typeof service.prompt !== 'function') return undefined
    return service
  }

  /** 取可选 Workspace 注册表（懒取；缺服务时调用方退回 cwd 建会话）。 */
  function workspaceRegistry() {
    if (typeof workspaceRegistryOf !== 'function') return undefined
    let registry
    try {
      registry = workspaceRegistryOf()
    } catch {
      return undefined
    }
    if (registry === null || typeof registry !== 'object') return undefined
    if (typeof registry.list !== 'function') return undefined
    return registry
  }

  /**
   * 解析 cwd 对应的 Workspace id；没有记录时按同一目录 idempotent 建一个。
   * 任何一步失败都返回空串（调用方退回「create({ cwd })」的旧路径），绝不因为这个可选能力抛给调用方。
   * @param {string} cwd
   * @returns {Promise<string>}
   */
  async function workspaceIdFor(cwd) {
    if (cwd === '') return ''
    const registry = workspaceRegistry()
    if (registry === undefined) return ''
    let canonical = ''
    try {
      canonical = await realpath(cwd)
    } catch {
      return ''
    }
    let workspaces = []
    try {
      const listed = registry.list()
      workspaces = Array.isArray(listed) ? listed : []
    } catch {
      return ''
    }
    for (const workspace of workspaces) {
      const record = asRecord(workspace)
      if (record === null) continue
      const path = asString(record.path)
      const id = asString(record.id)
      if (path !== '' && id !== '' && path === canonical) return id
    }
    if (typeof registry.create !== 'function') return ''
    try {
      const created = asRecord(await registry.create(canonical))
      return created === null ? '' : asString(created.id)
    } catch {
      return ''
    }
  }

  /** 会话服务是否可用（用于界面提示与调度器降级）。 */
  function available() {
    return controllerOf() !== undefined
  }

  /**
   * 解析会话对应的 Agent（R-32：工作树创建要 Agent）。
   * @param {string} sessionId
   * @returns {Promise<{ ok: boolean, agent?: unknown, code?: string, message?: string }>}
   */
  async function resolveAgent(sessionId) {
    const controller = controllerOf()
    if (controller === undefined || typeof controller.resolveAgent !== 'function') {
      return { ok: false, code: 'SESSION_AGENT_UNAVAILABLE', message: '宿主会话服务没有提供 resolveAgent；无法创建工作树。' }
    }
    try {
      const found = await controller.resolveAgent(sessionId)
      const record = asRecord(found) ?? {}
      if (record.error !== undefined && record.error !== null) {
        return { ok: false, code: 'SESSION_AGENT_UNAVAILABLE', message: messageOf(record.error) }
      }
      if (record.agent === undefined || record.agent === null) {
        return { ok: false, code: 'SESSION_AGENT_UNAVAILABLE', message: '会话服务没有返回 Agent。' }
      }
      return { ok: true, agent: record.agent }
    } catch (error) {
      return { ok: false, code: 'SESSION_AGENT_UNAVAILABLE', message: messageOf(error) }
    }
  }

  /**
   * 在 cwd 下建会话并投递一条文本（mode: queue）。
   * @param {{ cwd: string, text: string | ((prepared: unknown) => string), requestId?: string, prepare?: (sessionId: string) => Promise<{ ok?: boolean, code?: string, message?: string, value?: unknown }> }} input
   * @returns {Promise<{ delivered: boolean, sessionId?: string, code?: string, message?: string, prepared?: unknown }>}
   */
  async function createAndPrompt(input) {
    const request = asRecord(input) ?? {}
    const cwd = asString(request.cwd)
    const controller = controllerOf()
    if (controller === undefined) {
      return {
        delivered: false,
        code: 'SESSION_UNAVAILABLE',
        message: '宿主没有提供会话服务（sessionController）；本次未创建会话。',
      }
    }
    let sessionId = ''
    const workspaceId = await workspaceIdFor(cwd)
    try {
      // 有 Workspace 就按 workspaceId 建：会话创建即加入左栏对应项目目录（cwd 由宿主取 workspace.path）。
      // 缺 Workspace 服务 / 建记录失败时退回旧路径，分组只是退化，不阻塞派单或交接。
      const created = await controller.create(workspaceId === '' ? { cwd } : { workspaceId })
      const record = asRecord(created) ?? {}
      sessionId = asString(record.sessionId)
      if (sessionId === '') throw new Error('会话服务没有返回 sessionId')
    } catch (error) {
      return { delivered: false, code: 'SESSION_CREATE_FAILED', message: messageOf(error) }
    }
    let prepared = undefined
    if (typeof request.prepare === 'function') {
      let outcome
      try {
        outcome = await request.prepare(sessionId)
      } catch (error) {
        return { delivered: false, sessionId, code: 'SESSION_PREPARE_FAILED', message: messageOf(error) }
      }
      const record = asRecord(outcome) ?? {}
      if (record.ok === false) {
        return {
          delivered: false,
          sessionId,
          code: asString(record.code) === '' ? 'SESSION_PREPARE_FAILED' : asString(record.code),
          message: messageOf(record.message),
        }
      }
      prepared = record.value
    }
    const text = typeof request.text === 'function'
      ? asString(request.text(prepared))
      : asString(request.text)
    try {
      await controller.prompt({
        requestId: asString(request.requestId) === '' ? randomUUID() : asString(request.requestId),
        sessionId,
        mode: 'queue',
        content: [{ type: 'text', text }],
      }, AbortSignal.timeout(timeoutMs))
    } catch (error) {
      const timedOut = error !== null && typeof error === 'object' && error.name === 'TimeoutError'
      return {
        delivered: false,
        sessionId,
        code: timedOut ? 'SESSION_TIMEOUT' : 'SESSION_PROMPT_FAILED',
        message: messageOf(error),
      }
    }
    return { delivered: true, sessionId, ...(prepared === undefined ? {} : { prepared }) }
  }

  /**
   * 只读列出会话摘要（R-26 对账用；R-70 起也给工作台「正在运行」读面）。服务不支持 list 时返回 null（调用方退化为「只靠事件」）。
   * @param {AbortSignal} [signal]
   * @returns {Promise<Array<{ sessionId: string, running: boolean, cwd: string, updatedAt: number }> | null>}
   *   `updatedAt` 是宿主摘要里的最近活动时间（ms）；缺失按 0，调用方自行降级显示。
   */
  async function listSessions(signal) {
    const controller = controllerOf()
    if (controller === undefined || typeof controller.list !== 'function') return null
    let value
    try {
      value = await controller.list({}, signal ?? AbortSignal.timeout(timeoutMs))
    } catch {
      return null
    }
    const record = asRecord(value) ?? {}
    const items = Array.isArray(record.items) ? record.items : []
    const result = []
    for (const item of items) {
      const entry = asRecord(item)
      if (entry === null) continue
      const sessionId = asString(entry.sessionId)
      if (sessionId === '') continue
      // R-70：最近活动时间给工作台排序 / 相对时间用；坏值按 0（不因上游字段漂移整份失败）。
      const updatedAt = typeof entry.updatedAt === 'number' && Number.isFinite(entry.updatedAt) && entry.updatedAt > 0
        ? entry.updatedAt
        : 0
      result.push({ sessionId, running: entry.running === true, cwd: asString(entry.cwd), updatedAt })
    }
    return result
  }

  return { available, resolveAgent, createAndPrompt, listSessions }
}

/**
 * 订阅宿主会话事件（可选；宿主没发出事件时静默空转，调度器靠轮询对账兜底）。
 * @param {{ ctx?: any, onStatus?: (sessionId: string, running: boolean) => void, onTurnEnd?: (sessionId: string, reason: string) => void, onDisposed?: (sessionId: string) => void }} [options]
 * @returns {() => void} dispose（幂等）
 */
export function subscribeSessionEvents(options = {}) {
  const settings = asRecord(options) ?? {}
  const ctx = settings.ctx
  if (ctx === null || typeof ctx !== 'object' || typeof ctx.on !== 'function') return () => {}
  const disposes = []
  const on = (event, handler) => {
    try {
      const dispose = ctx.on(event, handler)
      if (typeof dispose === 'function') disposes.push(dispose)
    } catch {
      /* 事件名不认识 / 宿主版本差异：退化为轮询对账 */
    }
  }
  on('api-session/status', (sessionId, running) => {
    try {
      if (typeof settings.onStatus === 'function') settings.onStatus(asString(sessionId), running === true)
    } catch {
      /* 监听器异常不能影响宿主事件派发 */
    }
  })
  on('session/event', (session, event) => {
    const record = asRecord(event)
    if (record === null || record.type !== 'turn/end') return
    const data = asRecord(record.data) ?? {}
    const reason = asRecord(data.reason) ?? {}
    try {
      if (typeof settings.onTurnEnd === 'function') settings.onTurnEnd(asString(asRecord(session)?.id), asString(reason.kind))
    } catch {
      /* 同上 */
    }
  })
  on('session/disposed', (session) => {
    try {
      if (typeof settings.onDisposed === 'function') settings.onDisposed(asString(asRecord(session)?.id))
    } catch {
      /* 同上 */
    }
  })
  return () => {
    for (const dispose of disposes.splice(0)) {
      try {
        if (typeof dispose === 'function') dispose()
      } catch {
        /* 幂等清理 */
      }
    }
  }
}
