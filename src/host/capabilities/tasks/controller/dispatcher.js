/**
 * dsh-vibe-studio — 任务派单调度器（host Controller 层，R-26 / 提案 0020 §5.1）
 *
 * 职责只有「谁、什么时候派」，不承载「怎么派」：派单写库仍走 operations.handoff，
 * 回写复核走 operations.reviewFromSession（同一 operation 层，INV-7）。
 *
 * 三条输入通道：
 *  - 任务写操作后的 kick（防抖 500ms）：新建 / 移动 / 编辑后立刻尝试补位；
 *  - 宿主会话事件：api-session/status（running 变化）、session/event 的 turn/end（完成）、session/disposed；
 *  - 30s 定时对账：list() 重建跟踪 + 补偿漏掉的事件（事件缺失也能工作）。
 *
 * 纪律：tick 串行防重入；所有异常只 warn；dispose 清理定时器与事件订阅；定时器 unref 不阻塞进程退出。
 */
import { subscribeSessionEvents } from '../../../kernel/session.js'
import { PRIORITY_RANK } from '../model/task.js'

const DEFAULT_INTERVAL_MS = 30000
const KICK_DEBOUNCE_MS = 500
const INITIAL_DELAY_MS = 3000
const STATUS_GRACE_MS = 2000
const BACKOFF_BASE_MS = 30000
const BACKOFF_MAX_MS = 300000

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null
}

function clampLimit(value, fallback = 8) {
  const number = Number(value)
  if (!Number.isInteger(number) || number < 1) return fallback
  return number > 10 ? 10 : number
}

function messageOf(error) {
  if (error === null || error === undefined) return ''
  if (typeof error === 'object' && typeof error.message === 'string') return error.message
  return String(error)
}

function codeOf(error) {
  return error !== null && typeof error === 'object' && typeof error.code === 'string' ? error.code : 'INTERNAL'
}

/**
 * @param {{ operations: any, bridge: any, tracker: any, state: { paused: boolean }, config?: any, ctx?: any, now?: () => string, warn?: Function, timers?: any, intervalMs?: number }} options
 */
export function createDispatcher(options = {}) {
  const settings = asRecord(options) ?? {}
  const operations = settings.operations
  const bridge = settings.bridge
  const tracker = settings.tracker
  const state = settings.state !== null && typeof settings.state === 'object' ? settings.state : { paused: false }
  const config = settings.config !== null && typeof settings.config === 'object' ? settings.config : {}
  const warn = typeof settings.warn === 'function' ? settings.warn : () => {}
  const timers = settings.timers !== null && typeof settings.timers === 'object'
    ? settings.timers
    : { setTimeout, clearTimeout, setInterval, clearInterval }
  const intervalMs = Number.isInteger(settings.intervalMs) && settings.intervalMs > 0
    ? settings.intervalMs
    : DEFAULT_INTERVAL_MS

  /** taskId → { until: number, failures: number }（进程内退避；重启即清空）。 */
  const backoff = new Map()
  const missingWarned = new Set()
  let tickPromise = null
  let kickTimer = null
  let intervalTimer = null
  let initialTimer = null
  let offEvents = () => {}
  let disposed = false

  function nowIso() {
    if (typeof settings.now === 'function') {
      const value = settings.now()
      if (typeof value === 'string' && value !== '') return value
      if (value instanceof Date && Number.isFinite(value.getTime())) return value.toISOString()
    }
    return new Date().toISOString()
  }

  function ageMsOf(startedAt) {
    const time = Date.parse(String(startedAt))
    if (!Number.isFinite(time)) return Number.POSITIVE_INFINITY
    return Date.now() - time
  }

  function limitOf() {
    return clampLimit(config.maxRunningSessions, 8)
  }

  function worktreeMode() {
    return config.worktreeMode === true
  }

  /** 同项目额度：工作树模式按配置上限；关闭时沿用「同项目 1 个」的旧口径。 */
  function projectHasCapacity(projectPath) {
    if (tracker === null) return true
    if (worktreeMode() !== true) return tracker.byProject(projectPath) === undefined
    return tracker.countByProject(projectPath) < clampLimit(config.maxRunningPerProject, 3)
  }

  function autoEnabled() {
    return config.autoDispatch !== false
  }

  function unref(timer) {
    if (timer !== null && typeof timer === 'object' && typeof timer.unref === 'function') timer.unref()
    return timer
  }

  /** 派单成功后由 operation 回调：登记跟踪表（占并发额度）。 */
  function register(info) {
    const record = asRecord(info) ?? {}
    if (typeof record.sessionId !== 'string' || record.sessionId === '') return null
    const entry = tracker.register({
      sessionId: record.sessionId,
      taskId: typeof record.taskId === 'string' ? record.taskId : '',
      projectPath: typeof record.projectPath === 'string' ? record.projectPath : '',
      startedAt: typeof record.startedAt === 'string' && record.startedAt !== '' ? record.startedAt : nowIso(),
      sawRunning: record.sawRunning === true,
    })
    if (entry !== null) backoff.delete(entry.taskId)
    return entry
  }

  /** v0.65.1：复核会话结束 / 对账时回写「已合并且已完成」；只按 git 事实，不猜完成。 */
  async function finishReview(sessionId) {
    if (typeof sessionId !== 'string' || sessionId === '') return null
    try {
      return await operations.reviewResolved({ sessionId })
    } catch (error) {
      warn('task dispatch: review resolve write failed', error)
      return null
    }
  }

  /** 完成回写：任务仍是「进行中」才转待复核；事件与对账共用。 */
  async function completeEntry(entry, reason) {
    if (entry === null || entry === undefined || entry.settled === true) return
    entry.settled = true
    try {
      await operations.reviewFromSession({ taskId: entry.taskId, sessionId: entry.sessionId, reason })
    } catch (error) {
      warn('task dispatch: review write failed', error)
    } finally {
      tracker.settle(entry.sessionId)
      // 结算后空出额度：尽快补位下一张就绪任务。
      kick()
    }
  }

  function backoffDelayOf(failures) {
    const exponent = Math.max(0, failures - 1)
    return Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * Math.pow(2, exponent))
  }

  function failTask(task, error) {
    const current = backoff.get(task.id) ?? { failures: 0 }
    const failures = current.failures + 1
    backoff.set(task.id, { failures, until: Date.now() + backoffDelayOf(failures) })
    try {
      void operations.recordDispatchFailure({
        id: task.id,
        code: codeOf(error),
        message: messageOf(error),
      })
    } catch {
      /* 审计失败不阻塞派单 */
    }
  }

  function backoffActive(taskId) {
    const entry = backoff.get(taskId)
    if (entry === undefined) return false
    if (entry.until <= Date.now()) return false
    return true
  }

  /** 一轮派单：并发未满 + 有可派的就绪任务时，逐个尝试。 */
  async function dispatchRound() {
    const limit = limitOf()
    let guard = 0
    while (tracker.count() < limit && guard < limit + 5) {
      guard += 1
      const listed = await operations.list({})
      const tasks = Array.isArray(listed.tasks) ? listed.tasks : []
      const candidates = tasks.filter((task) => (
        task !== null
        && task.deletedAt === null
        && task.statusGroup === 'ready'
        && typeof task.projectPath === 'string'
        && task.projectPath !== ''
        && tracker.byTask(task.id) === undefined
        && projectHasCapacity(task.projectPath)
        && backoffActive(task.id) === false
      ))
      if (candidates.length === 0) return
      candidates.sort((left, right) => {
        const byPriority = (PRIORITY_RANK[right.priority] ?? 0) - (PRIORITY_RANK[left.priority] ?? 0)
        if (byPriority !== 0) return byPriority
        const leftAt = typeof left.createdAt === 'string' ? left.createdAt : ''
        const rightAt = typeof right.createdAt === 'string' ? right.createdAt : ''
        if (leftAt === rightAt) return 0
        return leftAt < rightAt ? -1 : 1
      })
      const task = candidates[0]
      try {
        const result = await operations.handoff({ id: task.id, revision: task.revision }, { internal: true })
        const session = asRecord(result)?.session
        if (asRecord(session)?.delivered === true) {
          register({
            taskId: task.id,
            sessionId: asRecord(session).sessionId,
            projectPath: task.projectPath,
            startedAt: nowIso(),
          })
          continue
        }
        failTask(task, new Error(typeof asRecord(session)?.message === 'string' ? asRecord(session).message : '会话简报投递失败。'))
      } catch (error) {
        failTask(task, error)
      }
    }
  }

  /** 对账：用会话清单重建跟踪、补偿漏事件、认领重启前未结算的进行中任务。 */
  async function reconcile() {
    const sessions = await bridge.listSessions(AbortSignal.timeout(5000))
    if (sessions === null) return
    const byId = new Map()
    for (const session of sessions) byId.set(session.sessionId, session)

    for (const entry of tracker.list()) {
      const info = byId.get(entry.sessionId)
      if (info === undefined) {
        if (ageMsOf(entry.startedAt) > 60000) {
          if (!missingWarned.has(entry.sessionId)) {
            missingWarned.add(entry.sessionId)
            warn('task dispatch: session disappeared before completion', entry.sessionId)
          }
          tracker.settle(entry.sessionId)
        }
        continue
      }
      if (info.running === true) {
        entry.sawRunning = true
        continue
      }
      if (entry.sawRunning === true || ageMsOf(entry.startedAt) > 10000) await completeEntry(entry, 'reconciled')
    }

    const listed = await operations.list({})
    const tasks = Array.isArray(listed.tasks) ? listed.tasks : []
    for (const task of tasks) {
      if (task === null || task.deletedAt !== null || task.statusGroup !== 'in_progress') continue
      if (!Array.isArray(task.sessionIds) || task.sessionIds.length === 0) continue
      if (tracker.byTask(task.id) !== undefined) continue
      // 只认「最后一次状态变化是 dispatch」的任务：用户手动把旧卡拖回「进行中」时
      // 最新活动是 move，不能按「会话已结束」再把它弹回待复核（尊重人工操作）。
      const detail = await operations.item(task.id)
      const latest = Array.isArray(detail?.activity) && detail.activity.length > 0 ? detail.activity[0] : undefined
      if (latest === undefined || latest.verb !== 'dispatch') continue
      const sessionId = task.sessionIds[task.sessionIds.length - 1]
      const info = byId.get(sessionId)
      if (info === undefined) continue
      if (info.running === true) {
        tracker.register({ sessionId, taskId: task.id, projectPath: task.projectPath, startedAt: nowIso(), sawRunning: true })
        continue
      }
      const entry = tracker.register({ sessionId, taskId: task.id, projectPath: task.projectPath, startedAt: nowIso() })
      await completeEntry(entry, 'reconciled')
    }

    // v0.65.1：复核会话不在 tracker 里（不占派单额度），按 reviewSessionId 对账——
    // 会话已不在运行 / 已消失时用 git 事实校验分支是否已合入源检出；合入才回写 merged + done。
    for (const task of tasks) {
      if (task === null || task.deletedAt !== null) continue
      const reviewSessionId = typeof task.reviewSessionId === 'string' ? task.reviewSessionId : ''
      if (reviewSessionId === '' || task.mergeStatus !== 'conflict') continue
      const info = byId.get(reviewSessionId)
      if (info !== undefined && info.running === true) continue
      await finishReview(reviewSessionId)
    }
  }

  /** 一次调度（防重入）：对账 + 派单。 */
  function tick() {
    if (disposed) return Promise.resolve()
    if (tickPromise !== null) return tickPromise
    tickPromise = (async () => {
      try {
        await reconcile()
        if (!autoEnabled() || state.paused === true) return
        if (bridge.available() !== true) return
        await dispatchRound()
      } catch (error) {
        warn('task dispatch: tick failed', error)
      } finally {
        tickPromise = null
      }
    })()
    return tickPromise
  }

  /** 任务写操作后的触发（防抖；重复 kick 只留最后一次）。 */
  function kick() {
    if (disposed) return
    if (kickTimer !== null) timers.clearTimeout(kickTimer)
    kickTimer = unref(timers.setTimeout(() => {
      kickTimer = null
      void tick()
    }, KICK_DEBOUNCE_MS))
  }

  /** 宿主事件：running 变化 / 轮次结束 / 会话销毁。 */
  function handleStatus(sessionId, running) {
    const entry = tracker.get(sessionId)
    if (entry === undefined) return
    if (running === true) {
      entry.sawRunning = true
      return
    }
    if (entry.sawRunning !== true) return
    // 给 turn/end 一个先到的窗口：2s 后仍未结算再按「已结束」回写。
    unref(timers.setTimeout(() => {
      if (tracker.get(sessionId) === undefined) return
      void completeEntry(entry, 'stopped')
    }, STATUS_GRACE_MS))
  }

  function handleTurnEnd(sessionId, reason) {
    const entry = tracker.get(sessionId)
    if (entry === undefined) {
      // v0.65.1：不是派单会话 → 可能是复核会话；结束时按 git 事实回写任务状态。
      void finishReview(sessionId)
      return
    }
    void completeEntry(entry, typeof reason === 'string' && reason !== '' ? reason : 'completed')
  }

  function handleDisposed(sessionId) {
    const entry = tracker.get(sessionId)
    if (entry === undefined) {
      // 复核会话被关闭：仍按 git 事实校验一次（已合并就回写，未合并保持冲突态由人处理）。
      void finishReview(sessionId)
      return
    }
    // 会话被用户关闭：不猜完成，只释放额度；任务留在「进行中」由用户处理。
    tracker.settle(sessionId)
    warn('task dispatch: session disposed before completion', sessionId)
  }

  function start() {
    if (disposed) return
    offEvents = subscribeSessionEvents({
      ctx: settings.ctx,
      onStatus: handleStatus,
      onTurnEnd: handleTurnEnd,
      onDisposed: handleDisposed,
    })
    initialTimer = unref(timers.setTimeout(() => {
      initialTimer = null
      void tick()
    }, INITIAL_DELAY_MS))
    intervalTimer = unref(timers.setInterval(() => { void tick() }, intervalMs))
  }

  function stop() {
    if (disposed) return
    disposed = true
    if (kickTimer !== null) timers.clearTimeout(kickTimer)
    if (initialTimer !== null) timers.clearTimeout(initialTimer)
    if (intervalTimer !== null) timers.clearInterval(intervalTimer)
    kickTimer = null
    initialTimer = null
    intervalTimer = null
    try {
      offEvents()
    } catch {
      /* 幂等清理 */
    }
    offEvents = () => {}
  }

  /** 设置项 / 暂停状态变化后调用：立即尝试一轮。 */
  function notify() {
    kick()
  }

  return { start, stop, kick, notify, tick, register, reconcile }
}
