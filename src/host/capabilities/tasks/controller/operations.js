/**
 * dsh-vibe-studio — 任务能力 operation 层（host Controller 层）
 *
 * 面板路由与未来的 agent 工具**共用这一层**（INV-7）：参数形状、校验、revision 判定、
 * 错误码、调用 model 只有一份。任务 CRUD 是同步短写，**不进 job 表**（INV-6）。
 *
 * 错误语义（提案 0017 §5.3）：
 *  - 形状 / 枚举 / 绝对路径 / labels / body 长度 / revision 必填 → 400 INVALID_INPUT；
 *  - 任务不存在 → 404 NOT_FOUND；
 *  - revision 不匹配 → 409 TASK_REVISION_CONFLICT；
 *  - 存储读写异常 → 503 STORE_UNAVAILABLE；写前发现文件被改且重放仍失败 → 409 STORE_STALE。
 *
 * 写语义：move 到同一状态组算成功但不递增 revision、不记活动；delete 已删除 / restore 未删除
 * 幂等返回当前任务。所有写操作先校验 revision。
 */
import { stat } from 'node:fs/promises'
import { modelError } from '../../../kernel/errors.js'
import { assertAbsolutePath } from '../../../kernel/paths.js'
import { activityForTask, appendActivities, createActivityEntry } from '../model/activity.js'
import {
  applyTaskDelete,
  applyTaskDispatch,
  applyTaskMerge,
  applyTaskMove,
  applyTaskReclaim,
  applyTaskRestore,
  applyTaskReview,
  applyTaskReviewResolved,
  applyTaskReviewSession,
  applyTaskUpdate,
  createTaskRecord,
  isTaskId,
  normalizeMaxRunningSessions,
  normalizeStatusGroup,
  sortTasksForList,
  validateUpdatePatch,
  withTaskFacts,
} from '../model/task.js'
import { createWorktreeService } from './worktree.js'
import {
  asRecord,
  assertRevision,
  findTask,
  normalizeProjectFilter,
  normalizeSince,
  requireRecord,
  requireRevision,
  requireTaskId,
} from './operations-input.js'
import { createWorktreeOperations } from './operations-worktree.js'
import { taskBriefTextOf } from '../model/task-brief.js'
import { createTaskStore, tasksFilePathOf } from '../model/task-store.js'

/** model 层可能抛出的稳定错误码（其余一律收敛为 STORE_UNAVAILABLE）。 */
const PASS_THROUGH_CODES = new Set([
  'INVALID_INPUT',
  'NOT_FOUND',
  'TASK_REVISION_CONFLICT',
  'STORE_STALE',
  'STORE_UNAVAILABLE',
])


/**
 * @param {{ storage: any, now?: () => string | Date, config?: any, bridge?: any, tracker?: any, state?: { paused: boolean }, notify?: Function, readSkills?: (projectRoot: string) => Promise<{ skills?: Array<Record<string, string>> }> }} options
 */
export function createOperations(options) {
  const record = options !== null && typeof options === 'object' ? options : {}
  const store = createTaskStore({ file: tasksFilePathOf(record.storage) })
  // R-26：派单相关依赖全部可选 —— 缺任意一项时降级（不派单、不崩 boot）。
  const config = record.config !== null && typeof record.config === 'object' ? record.config : {}
  const bridge = record.bridge !== null && typeof record.bridge === 'object' ? record.bridge : null
  const tracker = record.tracker !== null && typeof record.tracker === 'object' ? record.tracker : null
  const state = record.state !== null && typeof record.state === 'object' ? record.state : { paused: false }
  const notify = typeof record.notify === 'function' ? record.notify : () => {}
  const warn = typeof record.warn === 'function' ? record.warn : () => {}
  // R-79：项目技能读面（组合根从 projects 能力注入；tasks 不 import projects）。
  const readSkills = typeof record.readSkills === 'function' ? record.readSkills : null
  // R-32：工作树 adapter / 合并 / 回收；缺 worktrees 或 subprocess 时方法返回稳定错误，不 crash。
  const worktrees = createWorktreeService({
    worktreesOf: record.worktreesOf,
    subprocess: record.subprocess,
    tracker,
    now: record.now,
    warn: record.warn,
  })

  function timeNow() {
    if (typeof record.now === 'function') {
      const value = record.now()
      if (typeof value === 'string' && value !== '') return value
      if (value instanceof Date && Number.isFinite(value.getTime())) return value.toISOString()
    }
    return new Date().toISOString()
  }

  /** 派单元信息（list 响应增量字段，看板页头直接消费；R-26）。 */
  function dispatchMeta() {
    const worktreeStatus = worktrees.status()
    return {
      enabled: config.autoDispatch !== false,
      paused: state.paused === true,
      running: tracker === null ? 0 : tracker.count(),
      limit: normalizeMaxRunningSessions(config.maxRunningSessions),
      // R-32：客户端据此显示工作树状态；开关关闭时仍报告服务是否可用（配置卡要用）。
      worktree: {
        enabled: config.worktreeMode === true,
        available: worktreeStatus.available && worktreeStatus.subprocess,
        maxPerProject: config.maxRunningPerProject,
      },
    }
  }

  /** 派单并发门（R-32）：全局上限；工作树模式按同项目上限，普通模式保留同项目互斥。 */
  function assertDispatchCapacity(projectPath) {
    if (tracker === null) return
    const limit = normalizeMaxRunningSessions(config.maxRunningSessions)
    if (tracker.count() >= limit) {
      throw modelError('TASK_CONCURRENCY_LIMIT', '派单会话已达全局上限 ' + String(limit) + '；等已有任务结束后再派。')
    }
    if (config.worktreeMode === true) {
      const perProject = config.maxRunningPerProject
      if (tracker.countByProject(projectPath) >= perProject) {
        throw modelError('TASK_PROJECT_CONCURRENCY_LIMIT', '同一项目已有 ' + String(perProject) + ' 个派单会话在跑；等其中一个结束后再派。')
      }
      return
    }
    if (tracker.byProject(projectPath) !== undefined) {
      throw modelError('TASK_ALREADY_RUNNING', '同一项目已有派单会话在跑；工作树模式关闭时一次只允许一个。')
    }
  }

  /** 派单前确认项目目录存在且是目录（**不 mkdir**：派单不该凭空造目录）。 */
  async function assertProjectDirectory(projectPath) {
    let info
    try {
      info = await stat(projectPath)
    } catch {
      throw modelError('TASK_PROJECT_UNAVAILABLE', '任务关联的项目目录不存在或不可读；请检查路径后再派单。')
    }
    if (typeof info.isDirectory !== 'function' || info.isDirectory() !== true) {
      throw modelError('TASK_PROJECT_UNAVAILABLE', '任务关联的路径不是目录；请检查路径后再派单。')
    }
  }

  /** 存储 / model 异常收敛：已知稳定码原样抛出，其余按 STORE_UNAVAILABLE。 */
  async function storeCall(run) {
    try {
      return await run()
    } catch (error) {
      const code = error !== null && typeof error === 'object' && typeof error.code === 'string' ? error.code : ''
      if (PASS_THROUGH_CODES.has(code)) throw error
      throw modelError('STORE_UNAVAILABLE', '任务数据暂时不可用；请稍后重试。')
    }
  }

  /**
   * list：tasks 按 priority 降序 → updatedAt 降序；默认不含软删除。
   * @param {{ since?: string, includeDeleted?: boolean, project?: string }} [query]
   */
  async function list(query) {
    const params = asRecord(query) ?? {}
    const since = normalizeSince(params.since)
    const includeDeleted = params.includeDeleted === true
    const project = normalizeProjectFilter(params.project)
    const { data, warning } = await storeCall(() => store.read())
    const visible = data.tasks.map((task) => withTaskFacts(task)).filter((task) => {
      if (!includeDeleted && task.deletedAt !== null && task.deletedAt !== undefined) return false
      if (project !== undefined && task.projectPath !== project) return false
      if (since !== '' && !(typeof task.updatedAt === 'string' && task.updatedAt > since)) return false
      return true
    })
    const tasks = sortTasksForList(visible)
    const updatedAt = tasks.reduce(
      (max, task) => (typeof task.updatedAt === 'string' && task.updatedAt > max ? task.updatedAt : max),
      '',
    )
    return {
      tasks,
      updatedAt: updatedAt === '' ? timeNow() : updatedAt,
      dispatch: dispatchMeta(),
      ...(warning === '' ? {} : { warning }),
    }
  }

  /** item：单任务 + 最近 10 条活动（最新在前）。 */
  async function item(rawId) {
    const id = requireTaskId(rawId)
    const { data } = await storeCall(() => store.read())
    const task = findTask(data, id)
    return { task, activity: activityForTask(data.activity, id, 10) }
  }

  /**
   * 任务正文可引用的项目技能（只读、零写入；v0.66.0 / R-79）。
   * 与 sketches 的 `skillsOf` 同口径：缺注入 / 读失败只给 `skillsError`，不把任务详情打成失败。
   * @param {{ project?: unknown }} raw 项目目录绝对路径
   * @returns {Promise<{ path: string, skills: Array<Record<string, string>>, skillsError: string }>}
   */
  async function skills(raw) {
    const request = requireRecord(raw)
    const project = assertAbsolutePath(request.project, 'project')
    if (readSkills === null) {
      return { path: project, skills: [], skillsError: '技能读面不可用（本部署缺 projects 能力）：`/` 检索暂时不可用。' }
    }
    try {
      const value = await readSkills(project)
      return { path: project, skills: Array.isArray(value?.skills) ? value.skills : [], skillsError: '' }
    } catch {
      return { path: project, skills: [], skillsError: '技能清单读取失败：`/` 检索暂时不可用。' }
    }
  }

  /** create：clientToken 幂等（未删除任务）；外部来源按 source + externalId 幂等。 */
  async function create(raw) {
    const input = requireRecord(raw)
    // 纯预检放在写链外：非法入参不触达存储。
    const candidate = createTaskRecord(input, { now: timeNow() })
    const result = await storeCall(() => store.mutate((data) => {
      if (candidate.clientToken !== null) {
        const hit = data.tasks.find(
          (task) => task !== null && task.deletedAt === null && task.clientToken === candidate.clientToken,
        )
        if (hit !== undefined) return { next: null, result: { task: hit, created: false } }
      }
      if (candidate.source !== 'local') {
        const hit = data.tasks.find(
          (task) => task !== null
            && task.deletedAt === null
            && task.source === candidate.source
            && task.externalId === candidate.externalId,
        )
        if (hit !== undefined) return { next: null, result: { task: hit, created: false } }
      }
      const entry = createActivityEntry({
        taskId: candidate.id,
        verb: 'create',
        revision: candidate.revision,
        at: candidate.createdAt,
      })
      return {
        next: {
          schema: 1,
          tasks: [...data.tasks, candidate],
          activity: appendActivities(data.activity, [entry]),
        },
        result: { task: candidate, created: true },
      }
    }))
    // 新建可能直接落在「就绪」列：通知调度器尝试补位（R-26）。
    notify()
    return result
  }

  /** update：patch 只改传入字段；旧 revision → TASK_REVISION_CONFLICT。 */
  async function update(raw) {
    const input = requireRecord(raw)
    const id = requireTaskId(input.id)
    const revision = requireRevision(input.revision)
    // 写链外同步预检：非法 patch 不触达存储（也不会被存储故障改写成 503）。
    const patch = validateUpdatePatch(input.patch === undefined ? {} : input.patch)
    const result = await storeCall(() => store.mutate((data) => {
      const task = findTask(data, id)
      assertRevision(task, revision)
      const applied = applyTaskUpdate(task, patch, { now: timeNow() })
      if (applied.changes.length === 0) return { next: null, result: { task: applied.task } }
      const entries = applied.changes.map((change) => createActivityEntry({
        taskId: task.id,
        verb: 'update',
        field: change.field,
        from: change.from,
        to: change.to,
        revision: applied.task.revision,
        at: applied.task.updatedAt,
      }))
      return {
        next: {
          schema: 1,
          tasks: data.tasks.map((item) => (item.id === task.id ? applied.task : item)),
          activity: appendActivities(data.activity, entries),
        },
        result: { task: applied.task },
      }
    }))
    notify()
    return result
  }

  /** move：目标状态组与当前相同 → 成功但不变更。 */
  async function move(raw) {
    const input = requireRecord(raw)
    const id = requireTaskId(input.id)
    const revision = requireRevision(input.revision)
    const statusGroup = normalizeStatusGroup(input.statusGroup)
    const result = await storeCall(() => store.mutate((data) => {
      const task = findTask(data, id)
      assertRevision(task, revision)
      const moved = applyTaskMove(task, statusGroup, { now: timeNow() })
      if (moved.changed === false) return { next: null, result: { task: moved.task } }
      const entry = createActivityEntry({
        taskId: task.id,
        verb: 'move',
        field: 'statusGroup',
        from: task.statusGroup,
        to: statusGroup,
        revision: moved.task.revision,
        at: moved.task.updatedAt,
      })
      return {
        next: {
          schema: 1,
          tasks: data.tasks.map((item) => (item.id === task.id ? moved.task : item)),
          activity: appendActivities(data.activity, [entry]),
        },
        result: { task: moved.task },
      }
    }))
    // 拖进「就绪」= 纳入派单队列：立刻尝试补位（防抖在调度器里）。
    notify()
    return result
  }

  /** delete：软删除；已删除时幂等返回当前任务（不递增 revision）。 */
  async function remove(raw) {
    const input = requireRecord(raw)
    const id = requireTaskId(input.id)
    const revision = requireRevision(input.revision)
    const result = await storeCall(() => store.mutate((data) => {
      const task = findTask(data, id)
      assertRevision(task, revision)
      const deleted = applyTaskDelete(task, { now: timeNow() })
      if (deleted.changed === false) return { next: null, result: { id: task.id, deletedAt: task.deletedAt } }
      const entry = createActivityEntry({
        taskId: task.id,
        verb: 'delete',
        revision: deleted.task.revision,
        at: deleted.task.updatedAt,
      })
      return {
        next: {
          schema: 1,
          tasks: data.tasks.map((item) => (item.id === task.id ? deleted.task : item)),
          activity: appendActivities(data.activity, [entry]),
        },
        result: { id: deleted.task.id, deletedAt: deleted.task.deletedAt },
      }
    }))
    notify()
    return result
  }

  /** restore：未删除时幂等返回当前任务。 */
  async function restore(raw) {
    const input = requireRecord(raw)
    const id = requireTaskId(input.id)
    const revision = requireRevision(input.revision)
    const result = await storeCall(() => store.mutate((data) => {
      const task = findTask(data, id)
      assertRevision(task, revision)
      const restored = applyTaskRestore(task, { now: timeNow() })
      if (restored.changed === false) return { next: null, result: { task: restored.task } }
      const entry = createActivityEntry({
        taskId: task.id,
        verb: 'restore',
        revision: restored.task.revision,
        at: restored.task.updatedAt,
      })
      return {
        next: {
          schema: 1,
          tasks: data.tasks.map((item) => (item.id === task.id ? restored.task : item)),
          activity: appendActivities(data.activity, [entry]),
        },
        result: { task: restored.task },
      }
    }))
    notify()
    return result
  }

  /**
   * 派单（R-26）：建会话 + 投递任务简报；**成功才写库**，任何失败都不改任务。
   * - 前置失败（无项目 / 目录不存在 / 已有在跑会话 / 缺会话服务 / 建会话失败）→ 抛稳定错误码；
   * - 会话已建但简报投递失败 → 返回 delivered=false + sessionId，任务不变（面板可兜底打开）。
   * @param {unknown} raw
   * @param {{ internal?: boolean }} [options]
   */
  async function handoff(raw, options) {
    const input = requireRecord(raw)
    const id = requireTaskId(input.id)
    const revision = requireRevision(input.revision)
    const settings = options !== null && typeof options === 'object' ? options : {}
    const internal = settings.internal === true
    const { data } = await storeCall(() => store.read())
    const task = findTask(data, id)
    if (task.deletedAt !== null && task.deletedAt !== undefined) {
      throw modelError('INVALID_INPUT', '任务已删除，不能派单。')
    }
    assertRevision(task, revision)
    const projectPath = typeof task.projectPath === 'string' ? task.projectPath : ''
    if (projectPath === '') {
      throw modelError('TASK_PROJECT_REQUIRED', '任务未关联项目目录，无法派单；请先在任务详情里选择项目。')
    }
    if (tracker !== null && tracker.byTask(task.id) !== undefined) {
      throw modelError('TASK_ALREADY_RUNNING', '该任务已有正在运行的会话；等它结束后再派单。')
    }
    assertDispatchCapacity(projectPath)
    await assertProjectDirectory(projectPath)
    if (bridge === null || bridge.available() !== true) {
      throw modelError('SESSION_UNAVAILABLE', '宿主没有提供会话服务（sessionController）；无法创建会话。')
    }
    let createdWorktree = null
    let baseBranch = ''
    // R-81：项目带分支账本工具链时才在简报里补纪律（只读探测一次，不猜仓库名）。
    const integrator = config.worktreeMode === true ? await worktrees.integratorAvailable(projectPath) : false
    const prepare = async (sessionId) => {
      if (config.worktreeMode !== true) return { ok: true }
      if (worktrees.available() !== true) {
        return { ok: false, code: 'WORKTREE_UNAVAILABLE', message: '工作树模式已开启，但宿主没有提供工作树服务；请先在插件页启用「变更请求与工作树」。' }
      }
      const agent = await bridge.resolveAgent(sessionId)
      if (agent.ok !== true) return { ok: false, code: agent.code, message: agent.message }
      // 记录源检出当前分支只用于简报展示；真实合并目标在合并时由用户当前 checkout 决定。
      baseBranch = await worktrees.currentBranch(projectPath)
      const created = await worktrees.createFor(agent.agent, task.id, baseBranch)
      if (created.ok !== true) return { ok: false, code: created.code, message: created.message }
      createdWorktree = created.worktree
      return { ok: true, value: created.worktree }
    }
    const posted = await bridge.createAndPrompt({
      cwd: projectPath,
      text: (worktree) => taskBriefTextOf(task, { worktree: worktree ?? null, baseBranch, integrator }),
      prepare,
    })
    if (posted.delivered !== true) {
      if (posted.code === 'SESSION_CREATE_FAILED') {
        throw modelError('SESSION_CREATE_FAILED', posted.message === '' ? '创建会话失败；请稍后重试。' : posted.message)
      }
      return {
        task,
        session: {
          delivered: false,
          ...(typeof posted.sessionId === 'string' && posted.sessionId !== '' ? { sessionId: posted.sessionId } : {}),
          code: posted.code,
          message: posted.message,
        },
      }
    }
    const sessionId = posted.sessionId
    const dispatched = await storeCall(() => store.mutate((snapshot) => {
      const fresh = findTask(snapshot, id)
      assertRevision(fresh, revision)
      const applied = applyTaskDispatch(fresh, sessionId, { now: timeNow(), worktree: createdWorktree })
      const entries = []
      if (applied.moved === true) {
        entries.push(createActivityEntry({
          taskId: fresh.id,
          verb: 'move',
          field: 'statusGroup',
          from: fresh.statusGroup,
          to: 'in_progress',
          revision: applied.task.revision,
          at: applied.task.updatedAt,
        }))
      }
      entries.push(createActivityEntry({
        taskId: fresh.id,
        verb: 'dispatch',
        field: 'sessionId',
        to: sessionId,
        revision: applied.task.revision,
        at: applied.task.updatedAt,
      }))
      return {
        next: {
          schema: 1,
          tasks: snapshot.tasks.map((item) => (item.id === fresh.id ? applied.task : item)),
          activity: appendActivities(snapshot.activity, entries),
        },
        result: applied.task,
      }
    }))
    if (tracker !== null) {
      tracker.register({
        sessionId,
        taskId: dispatched.id,
        projectPath: dispatched.projectPath,
        startedAt: dispatched.updatedAt,
        sawRunning: false,
      })
    }
    if (internal !== true) notify()
    return { task: dispatched, session: { delivered: true, sessionId } }
  }

  /**
   * 暂停 / 继续派单（运行时开关，不写库；重启后跟随配置）。
   * @param {unknown} raw
   */
  async function dispatch(raw) {
    const input = requireRecord(raw)
    if (typeof input.paused !== 'boolean') {
      throw modelError('INVALID_INPUT', 'paused 必须是布尔值。')
    }
    state.paused = input.paused
    if (input.paused !== true) notify()
    return { dispatch: dispatchMeta() }
  }

  /**
   * 会话结束回写（内部 operation，R-26）：任务仍是「进行中」且会话匹配才转待复核。
   * @param {{ taskId?: unknown, sessionId?: unknown, reason?: unknown }} raw
   */
  async function reviewFromSession(raw) {
    const input = requireRecord(raw)
    const taskId = requireTaskId(input.taskId)
    const sessionId = typeof input.sessionId === 'string' ? input.sessionId : ''
    const reason = typeof input.reason === 'string' ? input.reason : ''
    return storeCall(() => store.mutate((snapshot) => {
      const task = findTask(snapshot, taskId)
      const sessions = Array.isArray(task.sessionIds) ? task.sessionIds : []
      if (sessions.length === 0) return { next: null, result: { task, changed: false } }
      if (sessionId !== '' && sessions[sessions.length - 1] !== sessionId) {
        return { next: null, result: { task, changed: false } }
      }
      const applied = applyTaskReview(task, reason, { now: timeNow() })
      if (applied.changed !== true) return { next: null, result: { task: applied.task, changed: false } }
      const entries = [
        createActivityEntry({
          taskId: task.id,
          verb: 'move',
          field: 'statusGroup',
          from: 'in_progress',
          to: 'review',
          revision: applied.task.revision,
          at: applied.task.updatedAt,
        }),
        createActivityEntry({
          taskId: task.id,
          verb: 'completed',
          field: 'reason',
          to: applied.reason,
          revision: applied.task.revision,
          at: applied.task.updatedAt,
        }),
      ]
      return {
        next: {
          schema: 1,
          tasks: snapshot.tasks.map((item) => (item.id === task.id ? applied.task : item)),
          activity: appendActivities(snapshot.activity, entries),
        },
        result: { task: applied.task, changed: true },
      }
    }))
  }

  /**
   * 记录一次派单失败（自动派单用；不改状态，只留活动 + 推进 revision）。
   * @param {{ id?: unknown, code?: unknown, message?: unknown }} raw
   */
  async function recordDispatchFailure(raw) {
    const input = requireRecord(raw)
    const id = requireTaskId(input.id)
    const code = typeof input.code === 'string' && input.code.trim() !== '' ? input.code.trim() : 'INTERNAL'
    const message = typeof input.message === 'string' ? input.message : ''
    return storeCall(() => store.mutate((snapshot) => {
      const task = findTask(snapshot, id)
      if (task.deletedAt !== null && task.deletedAt !== undefined) return { next: null, result: { task } }
      const now = timeNow()
      const nextTask = { ...task, revision: task.revision + 1, updatedAt: now }
      const entry = createActivityEntry({
        taskId: task.id,
        verb: 'dispatch_failed',
        field: 'dispatch',
        from: code,
        to: message === '' ? code : message.slice(0, 200),
        revision: nextTask.revision,
        at: now,
      })
      return {
        next: {
          schema: 1,
          tasks: snapshot.tasks.map((item) => (item.id === task.id ? nextTask : item)),
          activity: appendActivities(snapshot.activity, [entry]),
        },
        result: { task: nextTask },
      }
    }))
  }

  /**
   * 只读预检（R-32）：用户点「重新预检」/ 合并前都可调用；不写任务库、不写源检出。
   * @param {{ id?: unknown, revision?: unknown }} raw
   */
  // 工作树并行与手动合并（R-32 / R-84 / R-85）：动作多、只走用户点击，单独一个子工厂；
  // 对外形状不变（下面展开进来），主工厂只提供它要的 store / 容量 / 通知。
  const worktreeOperations = createWorktreeOperations({
    store,
    storeCall,
    worktrees,
    config,
    bridge,
    notify,
    warn,
    timeNow,
    item: (rawId) => item(rawId),
    move: (raw) => move(raw),
  })

  return {
    file: store.file,
    list,
    item,
    skills,
    create,
    update,
    move,
    remove,
    restore,
    handoff,
    dispatch,
    reviewFromSession,
    recordDispatchFailure,
    ...worktreeOperations,
  }
}
