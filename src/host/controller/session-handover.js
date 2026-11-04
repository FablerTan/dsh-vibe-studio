/**
 * dsh-vibe-studio — 会话交接适配器（host Controller 层，R-11）
 *
 * 只做一件事：把「计划 + 执行结果 / 失败信息」变成宿主会话——
 *   ctx.sessionController.create({ cwd: 目标目录 }) → prompt(结构化交接, mode: 'queue')。
 *
 * 纪律（INV-3 / INV-6）：
 *  - sessionController 是**可选**服务：取不到就返回 delivered=false，绝不让任务改判；
 *  - create / prompt 的任何异常与超时都收敛进返回值（code + message），不向 job 体抛；
 *  - 交接失败最多让状态里多一条 handover，任务的 done / failed 与 changed / skipped 完全不变。
 */
import { randomUUID } from 'node:crypto'
import { failureHandoverTextOf, successHandoverTextOf } from '../model/handover.js'

/** create / prompt 的等待上限：交接慢不该拖住任务收尾。 */
const DEFAULT_TIMEOUT_MS = 15000

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function messageOf(error) {
  if (error === null || error === undefined) return ''
  if (typeof error === 'object' && typeof error.message === 'string' && error.message !== '') return error.message
  return String(error)
}

/**
 * @param {{ sessionControllerOf?: () => unknown, timeoutMs?: number }} [options]
 */
export function createSessionHandover(options = {}) {
  const settings = asRecord(options)
  const sessionControllerOf = settings.sessionControllerOf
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

  /**
   * 投递一次交接（成功与失败都走这里；调用方保证只调一次）。
   * @param {{ plan?: object, outcome?: object, error?: { code?: unknown, message?: unknown }, diagnostics?: unknown[], logTail?: unknown[], stage?: string }} input
   * @returns {Promise<{ delivered: boolean, sessionId?: string, outcome: 'done' | 'failed', target: string, code?: string, message?: string }>}
   */
  async function deliver(input) {
    const job = asRecord(input)
    const plan = asRecord(job.plan)
    const failed = job.error !== undefined && job.error !== null
    const outcome = failed ? 'failed' : 'done'
    const target = typeof plan.target === 'string' ? plan.target : ''
    const controller = controllerOf()
    if (controller === undefined) {
      return {
        delivered: false,
        outcome,
        target,
        code: 'SESSION_UNAVAILABLE',
        message: '宿主没有提供会话服务（sessionController）；本次未创建交接会话。',
      }
    }

    let sessionId = ''
    try {
      const created = await controller.create({ cwd: target })
      const record = asRecord(created)
      sessionId = typeof record.sessionId === 'string' ? record.sessionId : ''
      if (sessionId === '') throw new Error('会话服务没有返回 sessionId')
    } catch (error) {
      return { delivered: false, outcome, target, code: 'SESSION_CREATE_FAILED', message: messageOf(error) }
    }

    const text = failed ? failureHandoverTextOf(job) : successHandoverTextOf(job)
    try {
      await controller.prompt({
        requestId: randomUUID(),
        sessionId,
        mode: 'queue',
        content: [{ type: 'text', text }],
      }, AbortSignal.timeout(timeoutMs))
    } catch (error) {
      const timedOut = error !== null && typeof error === 'object' && error.name === 'TimeoutError'
      return {
        delivered: false,
        sessionId,
        outcome,
        target,
        code: timedOut ? 'SESSION_TIMEOUT' : 'SESSION_PROMPT_FAILED',
        message: messageOf(error),
      }
    }

    return { delivered: true, sessionId, outcome, target }
  }

  return { deliver }
}
