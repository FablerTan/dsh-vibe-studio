/**
 * dsh-vibe-studio — 任务能力：工作树并行与手动合并（host Controller 层，R-32 / R-84 / R-85）
 *
 * 工作树模式的预检 / 合并 / 回收、复核会话的开与收、集成回执入活动。全部是用户点击后才跑的动作，
 * git 事实与任务状态的分界：**git 成功即事实**，审计（活动）写不进去只 warn，不把合并报成失败。
 *
 * 从 operations.js 拆出来（v0.106.0）：这些动作共用任务工厂里的 store / 容量 / 通知，
 * 所以做成「吃 ctx 的子工厂」，主工厂只把返回的函数挂进 operation 表，对外形状不变。
 */
import { modelError } from '../../../kernel/errors.js'
import { appendActivities, createActivityEntry } from '../model/activity.js'
import {
  applyTaskMerge,
  applyTaskReclaim,
  applyTaskReview,
  applyTaskReviewResolved,
  applyTaskReviewSession,
  normalizeMaxRunningSessions,
  withTaskFacts,
} from '../model/task.js'
import {
  assertRevision,
  findTask,
  requireRecord,
  requireRevision,
  requireTaskId,
} from './operations-input.js'

/**
 * @param {{ store: any, storeCall: Function, worktrees: any, config: any, bridge: any,
 *   notify?: Function, warn?: Function, timeNow: Function,
 *   item?: Function, move?: Function }} ctx 主工厂的上下文（都是闭包引用，子工厂不自己取数）
 */
export function createWorktreeOperations(ctx) {
  const record = ctx
  const store = ctx.store
  const storeCall = ctx.storeCall
  const worktrees = ctx.worktrees
  const config = ctx.config
  const bridge = ctx.bridge
  const notify = typeof ctx.notify === 'function' ? ctx.notify : () => {}
  const warn = typeof ctx.warn === 'function' ? ctx.warn : () => {}
  const timeNow = ctx.timeNow
  const item = ctx.item
  const move = ctx.move

  async function mergePreflight(raw) {
    const input = requireRecord(raw)
    const id = requireTaskId(input.id)
    const { data } = await storeCall(() => store.read())
    const task = findTask(data, id)
    return { task, check: await worktrees.preflight(task) }
  }

  /**
   * 手动合并（R-32）：用户点击后才执行；冲突 `--abort` 并写 mergeStatus=conflict。
   * @param {{ id?: unknown, revision?: unknown }} raw
   */
  async function merge(raw) {
    const input = requireRecord(raw)
    const id = requireTaskId(input.id)
    const revision = requireRevision(input.revision)
    const { data } = await storeCall(() => store.read())
    const task = findTask(data, id)
    assertRevision(task, revision)
    const outcome = await worktrees.merge(task)
    if (outcome.ok !== true && outcome.code !== 'MERGE_CONFLICT') {
      throw modelError(outcome.code, outcome.message)
    }
    const updated = await storeCall(() => store.mutate((snapshot) => {
      const fresh = findTask(snapshot, id)
      assertRevision(fresh, revision)
      const next = applyTaskMerge(fresh, {
        status: outcome.ok === true ? 'merged' : 'conflict',
        commit: outcome.ok === true ? outcome.commit : null,
        conflictFiles: outcome.conflictFiles,
      }, { now: timeNow() })
      const entry = createActivityEntry({
        taskId: fresh.id,
        verb: outcome.ok === true ? 'merge' : 'merge_conflict',
        field: 'mergeStatus',
        from: fresh.mergeStatus,
        to: next.mergeStatus,
        revision: next.revision,
        at: next.updatedAt,
      })
      return {
        next: {
          schema: 1,
          tasks: snapshot.tasks.map((item) => (item.id === fresh.id ? next : item)),
          activity: appendActivities(snapshot.activity, [entry]),
        },
        result: { task: next, check: outcome },
      }
    }))
    notify()
    if (outcome.ok !== true) return updated
    // R-81：合并成功后由插件在源检出收尾（只写工作区、不提交）；结果记进活动，失败不回滚已合并。
    const integrate = await worktrees.integrateAfterMerge(task, { commit: config.integrateCommit !== false })
    if (integrate.attempted !== true) return updated
    const recorded = await recordIntegrate(id, integrate)
    return { ...updated, ...(recorded.task === null ? {} : { task: recorded.task }), integrate }
  }

  /**
   * 把集成结果记进任务活动（R-81）：不推进 revision、不改 mergeStatus（集成不是任务状态）。
   * 写活动失败只 warn —— 合并的 git 事实已成立，不能因为审计写不进去就报合并失败。
   */
  async function recordIntegrate(taskId, integrate) {
    try {
      return await storeCall(() => store.mutate((snapshot) => {
        const fresh = findTask(snapshot, taskId)
        const entry = createActivityEntry({
          taskId: fresh.id,
          verb: integrate.ok === true ? 'integrate' : 'integrate_failed',
          field: 'integrate',
          to: integrate.tail,
          revision: fresh.revision,
          at: timeNow(),
        })
        return {
          next: {
            schema: 1,
            tasks: snapshot.tasks,
            activity: appendActivities(snapshot.activity, [entry]),
          },
          result: { task: fresh },
        }
      }))
    } catch (error) {
      warn('record integrate activity failed', error)
      return { task: null }
    }
  }

  /**
   * 回收工作树 / 分支（R-32）：用户点击后才执行；只处理已合并、干净、无运行会话的本插件检出。
   * @param {{ id?: unknown, revision?: unknown }} raw
   */
  async function reclaim(raw) {
    const input = requireRecord(raw)
    const id = requireTaskId(input.id)
    const revision = requireRevision(input.revision)
    const { data } = await storeCall(() => store.read())
    const task = findTask(data, id)
    assertRevision(task, revision)
    const outcome = await worktrees.reclaim(task)
    if (outcome.ok !== true) throw modelError(outcome.code, outcome.message)
    const updated = await storeCall(() => store.mutate((snapshot) => {
      const fresh = findTask(snapshot, id)
      assertRevision(fresh, revision)
      const next = applyTaskReclaim(fresh, { now: timeNow() })
      const entry = createActivityEntry({
        taskId: fresh.id,
        verb: 'worktree_reclaim',
        field: 'worktree',
        to: outcome.path,
        revision: next.revision,
        at: next.updatedAt,
      })
      return {
        next: {
          schema: 1,
          tasks: snapshot.tasks.map((item) => (item.id === fresh.id ? next : item)),
          activity: appendActivities(snapshot.activity, [entry]),
        },
        result: { task: next },
      }
    }))
    notify()
    return updated
  }

  /**
   * 开复核会话（R-32 / v0.65.1）：只在冲突态、用户点击后创建；cwd = 源检出，投递冲突简报后登记会话。
   * 已经登记过复核会话时**不再建第二个**（按钮会变成「打开复核会话」），直接返回既有会话。
   * @param {{ id?: unknown, revision?: unknown }} raw
   */
  async function reviewSession(raw) {
    const input = requireRecord(raw)
    const id = requireTaskId(input.id)
    const revision = requireRevision(input.revision)
    const { data } = await storeCall(() => store.read())
    const task = findTask(data, id)
    assertRevision(task, revision)
    if (task.mergeStatus !== 'conflict') {
      throw modelError('MERGE_NOT_CONFLICT', '任务不在合并冲突态；不需要开复核会话。')
    }
    // v0.65.1：复核会话只建一次——重复点击返回既有会话（client 据此把按钮换成「打开复核会话」）。
    if (typeof task.reviewSessionId === 'string' && task.reviewSessionId !== '') {
      return { task, session: { delivered: true, sessionId: task.reviewSessionId, reused: true } }
    }
    const projectPath = typeof task.projectPath === 'string' ? task.projectPath : ''
    if (projectPath === '') throw modelError('TASK_PROJECT_REQUIRED', '任务未关联项目目录。')
    if (bridge === null || bridge.available() !== true) {
      throw modelError('SESSION_UNAVAILABLE', '宿主没有提供会话服务（sessionController）；无法创建复核会话。')
    }
    const files = Array.isArray(task.mergeConflictFiles) ? task.mergeConflictFiles : []
    // R-81：项目带分支账本工具链时，复核会话也要负责「解完冲突后集成」。
    const integrator = await worktrees.integratorAvailable(projectPath)
    const text = [
      '你被人工要求处理一次工作树合并冲突。',
      '任务：' + task.title + '（id: ' + task.id + '）',
      '源检出：' + projectPath,
      '任务分支：' + (task.worktree?.branch ?? '（未知）') + '（工作树：' + (task.worktree?.path ?? '（未知）') + '）',
      '冲突文件：' + (files.length === 0 ? '（未能列出；请查看 git status）' : files.join(' / ')),
      '',
      '要求：在源检出里重新合并该任务分支，解决冲突（保留双方意图），完成后提交这次合并；说明改了哪些文件、怎么验证。不要强推远端。',
      ...(integrator ? [
        '合并提交后，在源检出跑一次 `node scripts/integrate.mjs`（只写工作区、不自动提交）：它会把分支带来的提案撞号 / 版本记录 / 索引收尾；闸门红就把失败原因一起说明。',
      ] : []),
      '合并提交后本任务会自动转为已完成；如果无法解决，请说明卡在哪里，不要强推。',
    ].join('\n')
    const posted = await bridge.createAndPrompt({ cwd: projectPath, text })
    const postedSessionId = typeof posted.sessionId === 'string' ? posted.sessionId : ''
    if (postedSessionId === '') {
      if (posted.code === 'SESSION_CREATE_FAILED') {
        throw modelError('SESSION_CREATE_FAILED', posted.message === '' ? '创建复核会话失败。' : posted.message)
      }
      return { task, session: { delivered: false, code: posted.code, message: posted.message } }
    }
    // 会话已建就登记（投递失败也登记）：此后按钮只负责打开它，不再允许反复创建。
    const updated = await storeCall(() => store.mutate((snapshot) => {
      const fresh = findTask(snapshot, id)
      assertRevision(fresh, revision)
      const next = applyTaskReviewSession(fresh, postedSessionId, { now: timeNow() })
      const entry = createActivityEntry({
        taskId: fresh.id,
        verb: 'review_session',
        field: 'sessionId',
        to: postedSessionId,
        revision: next.revision,
        at: next.updatedAt,
      })
      return {
        next: {
          schema: 1,
          tasks: snapshot.tasks.map((item) => (item.id === fresh.id ? next : item)),
          activity: appendActivities(snapshot.activity, [entry]),
        },
        result: {
          task: next,
          session: {
            delivered: posted.delivered === true,
            sessionId: postedSessionId,
            reused: false,
            ...(posted.delivered === true ? {} : { code: posted.code, message: posted.message }),
          },
        },
      }
    }))
    notify()
    return updated
  }

  /**
   * 复核会话解决合并后回写（v0.65.1，内部 operation）：会话结束 / 对账时调用。
   * 只认「reviewSessionId 匹配 + 仍冲突」的任务，并用 git 事实（任务分支已在源检出当前分支里）
   * 作为「已完成」的唯一依据；不猜完成、不改用户文件。
   * @param {{ sessionId?: unknown }} raw
   */
  async function reviewResolved(raw) {
    const input = requireRecord(raw)
    const sessionId = typeof input.sessionId === 'string' ? input.sessionId.trim() : ''
    if (sessionId === '') return { task: null, changed: false }
    const { data } = await storeCall(() => store.read())
    const task = data.tasks.find((item) => (
      item !== null
      && typeof item === 'object'
      && typeof item.reviewSessionId === 'string'
      && item.reviewSessionId === sessionId
    ))
    if (task === undefined) return { task: null, changed: false }
    const normalized = withTaskFacts(task)
    if (normalized.mergeStatus !== 'conflict') return { task: normalized, changed: false }
    if (normalized.deletedAt !== null && normalized.deletedAt !== undefined) return { task: normalized, changed: false }
    const verified = await worktrees.mergedIntoSource(normalized)
    if (verified.ok !== true || verified.merged !== true) return { task: normalized, changed: false }
    const updated = await storeCall(() => store.mutate((snapshot) => {
      const fresh = findTask(snapshot, normalized.id)
      if (fresh.reviewSessionId !== sessionId || fresh.mergeStatus !== 'conflict') {
        return { next: null, result: { task: fresh, changed: false } }
      }
      const applied = applyTaskReviewResolved(fresh, { commit: verified.commit, now: timeNow() })
      if (applied.changed !== true) return { next: null, result: { task: applied.task, changed: false } }
      const entries = [
        createActivityEntry({
          taskId: fresh.id,
          verb: 'merge',
          field: 'mergeStatus',
          from: 'conflict',
          to: 'merged',
          revision: applied.task.revision,
          at: applied.task.updatedAt,
        }),
        ...(applied.moved === true
          ? [createActivityEntry({
            taskId: fresh.id,
            verb: 'move',
            field: 'statusGroup',
            from: 'review',
            to: 'done',
            revision: applied.task.revision,
            at: applied.task.updatedAt,
          })]
          : []),
      ]
      return {
        next: {
          schema: 1,
          tasks: snapshot.tasks.map((item) => (item.id === fresh.id ? applied.task : item)),
          activity: appendActivities(snapshot.activity, entries),
        },
        result: { task: applied.task, changed: true },
      }
    }))
    if (updated.changed === true) notify()
    return updated
  }

  /** 工作树 / subprocess / 开关状态（配置卡前置；不写盘）。 */
  async function worktreeStatus() {
    const status = worktrees.status()
    return {
      enabled: config.worktreeMode === true,
      available: status.available === true && status.subprocess === true,
      service: status.available === true,
      subprocess: status.subprocess === true,
      maxRunningSessions: normalizeMaxRunningSessions(config.maxRunningSessions),
      maxRunningPerProject: config.maxRunningPerProject,
    }
  }


  return { worktreeStatus, mergePreflight, merge, recordIntegrate, reclaim, reviewSession, reviewResolved }
}
