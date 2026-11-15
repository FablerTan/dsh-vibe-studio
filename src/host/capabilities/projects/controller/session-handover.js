/**
 * dsh-vibe-studio — 会话交接适配器（host Controller 层，R-11；R-26 起复用 kernel 会话桥）
 *
 * 只做一件事：把「计划 + 执行结果 / 失败信息」变成宿主会话——
 *   kernel/session.js 的 createAndPrompt({ cwd: 目标目录, text: 结构化交接 })。
 *
 * 纪律（INV-3 / INV-6）：
 *  - sessionController 是**可选**服务：取不到就返回 delivered=false，绝不让任务改判；
 *  - create / prompt 的任何异常与超时都收敛进返回值（code + message），不向 job 体抛；
 *  - 交接失败最多让状态里多一条 handover，任务的 done / failed 与 changed / skipped 完全不变。
 */
import { createSessionBridge } from '../../../kernel/session.js'
import { failureHandoverTextOf, successHandoverTextOf } from '../model/handover.js'

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

/**
 * @param {{ sessionControllerOf?: () => unknown, workspaceRegistryOf?: () => unknown, timeoutMs?: number }} [options]
 */
export function createSessionHandover(options = {}) {
  const settings = asRecord(options)
  const bridge = createSessionBridge({
    sessionControllerOf: settings.sessionControllerOf,
    workspaceRegistryOf: settings.workspaceRegistryOf,
    timeoutMs: settings.timeoutMs,
  })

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
    const text = failed ? failureHandoverTextOf(job) : successHandoverTextOf(job)
    const posted = await bridge.createAndPrompt({ cwd: target, text })
    if (posted.delivered === true) {
      return { delivered: true, sessionId: posted.sessionId, outcome, target }
    }
    return {
      delivered: false,
      ...(posted.sessionId === undefined || posted.sessionId === '' ? {} : { sessionId: posted.sessionId }),
      outcome,
      target,
      code: posted.code,
      message: posted.message,
    }
  }

  return { deliver }
}
