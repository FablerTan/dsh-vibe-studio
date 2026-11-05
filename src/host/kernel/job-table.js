/**
 * dsh-vibe-studio — 内存任务表（host Model 层）
 *
 * 一个写入任务同一时刻只允许一个（D7）：start 时若有运行中任务抛 JOB_BUSY。
 * 状态机 queued → running → done | failed | cancelled，终态不可再变；
 * cancel 幂等。任务状态与日志都只在内存（INV-6 / D7），插件 dispose 时清空并中止。
 *
 * 任务体是"进程内异步函数"（不是子进程）：参数 { log, signal }，
 * 每写一行日志调 log(...)；取消时 signal.aborted 置真，任务体应在每次写盘前检查。
 */
import { randomUUID } from 'node:crypto'
import { createLogBuffer } from './log-buffer.js'

/** 工程内稳定的错误码（Controller 层据此映射 HTTP 状态）。 */
export function jobError(code, message) {
  const error = new Error(message)
  error.code = code
  return error
}

/**
 * @param {{ maxLines?: number, maxBytes?: number }} [options] 日志缓冲上限
 */
export function createJobTable(options = {}) {
  /** @type {Map<string, any>} */
  const jobs = new Map()
  let activeId = null

  /**
   * 起一个任务并立即返回 jobId。
   * @param {{ kind?: string, action?: string, run: (ctx: { log: (line: unknown) => void, signal: AbortSignal }) => Promise<any> }} spec
   */
  function start(spec) {
    if (activeId !== null) throw jobError('JOB_BUSY', '已有任务在运行，请等它结束或先取消。')
    // jobId 由 kernel/jobs 生成（带能力前缀）；独立使用时退回纯 UUID（探针直用）。
    const id = typeof spec.id === 'string' && spec.id !== '' ? spec.id : randomUUID()
    const controller = new AbortController()
    const job = {
      id,
      kind: typeof spec.kind === 'string' && spec.kind !== '' ? spec.kind : 'job',
      action: typeof spec.action === 'string' ? spec.action : '',
      status: 'running',
      startedAt: new Date().toISOString(),
      finishedAt: /** @type {string | undefined} */ (undefined),
      buffer: createLogBuffer(options),
      controller,
      result: /** @type {unknown} */ (undefined),
      error: /** @type {{ code: string, message: string } | undefined} */ (undefined),
      degraded: false,
      handover: /** @type {unknown} */ (undefined),
    }
    jobs.set(id, job)
    activeId = id
    const log = (line) => {
      job.buffer.push(line)
    }
    // 任务体异步执行；任何异常都收敛进任务状态，不向宿主抛未捕获 Promise。
    Promise.resolve().then(async () => {
      try {
        const outcome = await spec.run({ log, signal: controller.signal })
        if (job.status !== 'cancelled') {
          job.result = outcome === undefined ? undefined : outcome.result
          job.degraded = outcome !== null && typeof outcome === 'object' && outcome.degraded === true
          // 交接结果（R-11）：成功时由任务体给出，随 state 读面返回；旧客户端忽略该字段。
          job.handover = outcome !== null && typeof outcome === 'object' && outcome.handover !== undefined
            ? outcome.handover
            : undefined
          job.status = 'done'
        }
      } catch (error) {
        if (job.status !== 'cancelled' && !controller.signal.aborted) {
          job.status = 'failed'
          job.error = {
            code: error !== null && typeof error === 'object' && typeof error.code === 'string' ? error.code : 'INTERNAL',
            message: error !== null && typeof error === 'object' && typeof error.message === 'string' ? error.message : String(error),
          }
          // 失败兜底交接（R-11）：任务体把交接挂在 error 上，这里只搬进任务状态，不改变任务终态。
          if (error !== null && typeof error === 'object' && error.handover !== undefined) {
            job.handover = error.handover
          }
        }
      } finally {
        job.finishedAt = new Date().toISOString()
        if (activeId === id) activeId = null
      }
    })
    return id
  }

  function jobOf(id) {
    const job = jobs.get(String(id))
    if (job === undefined) throw jobError('JOB_NOT_FOUND', '任务不存在或已被清理。')
    return job
  }

  /**
   * 读任务状态与增量日志。
   * @param {string} id
   * @param {number} [since]
   */
  function state(id, since = 0) {
    const job = jobOf(id)
    const read = job.buffer.read(since)
    return {
      jobId: job.id,
      kind: job.kind,
      action: job.action,
      status: job.status,
      startedAt: job.startedAt,
      finishedAt: job.finishedAt ?? null,
      ...(read.truncated ? { truncated: true } : {}),
      firstN: read.firstN,
      next: read.next,
      lines: read.lines,
      ...(job.result === undefined ? {} : { result: job.result }),
      ...(job.error === undefined ? {} : { error: job.error }),
      ...(job.handover === undefined ? {} : { handover: job.handover }),
      ...(job.degraded ? { degraded: true } : {}),
    }
  }

  /**
   * 取消任务：立刻置终态并中止任务体；重复取消幂等。
   * @param {string} id
   */
  function cancel(id) {
    const job = jobOf(id)
    if (job.status === 'running' || job.status === 'queued') {
      job.status = 'cancelled'
      job.finishedAt = new Date().toISOString()
      if (activeId === job.id) activeId = null
      job.controller.abort()
    }
    return { jobId: job.id, status: job.status }
  }

  /** 插件卸载：中止全部任务并清空（不落盘，无需回滚）。 */
  function dispose() {
    for (const job of jobs.values()) {
      try {
        job.controller.abort()
      } catch {
        /* 幂等清理 */
      }
    }
    jobs.clear()
    activeId = null
  }

  return { start, state, cancel, dispose }
}
