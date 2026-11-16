/**
 * dsh-vibe-studio — tasks 能力（host 侧纵切模块，R-22 / v0.16.0；R-26 起含自动派单调度器）
 *
 * 第二个能力：只向 kernel 注册一份描述符（canonical 路由，无旧 URL alias）。
 * controller / model 全在本目录内；跨能力只经 kernel（本能力不 import projects）。
 *
 * 依赖由组合根显式注入：
 *  - storage：kernel createStoragePaths，任务库落在 <DSH_HOME>/storages/dsh-vibe-studio/tasks/；
 *  - config：kernel normalizeConfig（autoDispatch / maxRunningSessions 实时读，D21）；
 *  - sessionControllerOf：宿主会话服务（懒取；缺服务时派单降级，不 crash boot）；
 *  - workspaceRegistryOf：宿主 Workspace 注册表（可选；有就派单会话直接归入项目目录分组，v0.64.1）；
 *  - ctx：订阅宿主会话事件（session/event 的 turn/end、api-session/status）；
 *  - now / timers / intervalMs：可选时钟与定时器注入（探针用，默认真实全局）；
 *  - warn：可选日志钩子；缺 storage 时降级为自建一份默认路径（不 crash boot）；
 *  - readSkills：可选的项目技能读面（R-79；组合根从 projects 能力注入，task 正文 `/` 检索用，
 *    本能力不 import projects；缺注入只降级成空清单 + skillsError）。
 */
import { registerErrorStatus } from '../../kernel/http.js'
import { createSessionBridge } from '../../kernel/session.js'
import { createStoragePaths } from '../../kernel/store.js'
import { createDispatcher } from './controller/dispatcher.js'
import { createHandlers } from './controller/handlers.js'
import { createOperations } from './controller/operations.js'
import { createDispatchTracker } from './controller/tracker.js'

export const CAPABILITY_ID = 'tasks'

/**
 * 本能力的「错误码 → HTTP 状态码」表（R-54 / 提案 0050）：词表随能力走，kernel 只合并与兜底。
 * 任务 CRUD / 存储 / 派单的错误码都在这里，加码不再动 kernel。
 */
export const TASK_ERROR_STATUS = {
  TASK_REVISION_CONFLICT: 409,
  STORE_STALE: 409,
  STORE_UNAVAILABLE: 503,
  TASK_PROJECT_REQUIRED: 400,
  TASK_PROJECT_UNAVAILABLE: 409,
  TASK_ALREADY_RUNNING: 409,
  TASK_CONCURRENCY_LIMIT: 409,
  TASK_PROJECT_CONCURRENCY_LIMIT: 409,
  WORKTREE_UNAVAILABLE: 503,
  WORKTREE_CREATE_FAILED: 500,
  WORKTREE_REQUIRED: 409,
  WORKTREE_DIRTY: 409,
  WORKTREE_BRANCH_MISSING: 409,
  WORKTREE_NOT_MERGED: 409,
  WORKTREE_UNSAFE_PATH: 409,
  WORKTREE_PARTIAL: 500,
  SOURCE_DIRTY: 409,
  MERGE_IN_PROGRESS: 409,
  MERGE_CONFLICT: 409,
  MERGE_TARGET_MOVED: 409,
  MERGE_ALREADY_DONE: 409,
  MERGE_NOT_CONFLICT: 409,
  GIT_UNAVAILABLE: 503,
  GIT_FAILED: 500,
  SESSION_PREPARE_FAILED: 500,
}

/** 缺 storage 时的兜底（正常组合根总会传入；这里只保证能力构造不抛到 boot）。 */
function fallbackStorage() {
  return createStoragePaths({ pluginName: 'dsh-vibe-studio' })
}

/**
 * @param {{ storage?: any, now?: () => string | Date, config?: any, sessionControllerOf?: () => unknown, workspaceRegistryOf?: () => unknown, ctx?: any, warn?: Function, timers?: any, intervalMs?: number }} [deps]
 */
export function createTasksCapability(deps) {
  const record = deps !== null && typeof deps === 'object' ? deps : {}
  registerErrorStatus(TASK_ERROR_STATUS)
  const storage = record.storage !== undefined && record.storage !== null ? record.storage : fallbackStorage()
  const config = record.config !== null && typeof record.config === 'object' ? record.config : {}
  // R-26：派单共享件（跟踪表 / 运行时暂停状态 / 会话桥）先建，再交给 operations 与调度器。
  const tracker = createDispatchTracker()
  const state = { paused: false }
  const bridge = createSessionBridge({
    sessionControllerOf: record.sessionControllerOf,
    workspaceRegistryOf: record.workspaceRegistryOf,
  })
  const holder = { dispatcher: null }
  const operations = createOperations({
    storage,
    now: record.now,
    config,
    bridge,
    tracker,
    state,
    worktreesOf: record.worktreesOf,
    subprocess: record.subprocess,
    // R-79：与 sketches 同一口径——技能从 projects 能力读，tasks 只消费注入的读面。
    readSkills: record.readSkills,
    warn: record.warn,
    notify: () => {
      try {
        holder.dispatcher?.notify?.()
      } catch {
        /* 调度器未就绪 / 已销毁：通知失败不影响写操作 */
      }
    },
  })
  const dispatcher = createDispatcher({
    operations,
    bridge,
    tracker,
    state,
    config,
    ctx: record.ctx,
    now: record.now,
    warn: record.warn,
    timers: record.timers,
    intervalMs: record.intervalMs,
  })
  holder.dispatcher = dispatcher
  dispatcher.start()
  const handlers = createHandlers({ operations })

  return {
    operations,
    handlers,
    dispatcher,
    /** 组合根 teardown：停定时器 + 退订事件（幂等）。 */
    dispose() {
      dispatcher.stop()
    },
    descriptor: {
      id: CAPABILITY_ID,
      label: '任务',
      version: 3,
      requires: ['webServer'],
      routes: [
        { id: 'list', method: 'GET', path: '', handler: handlers.list },
        { id: 'item', method: 'GET', path: '/item', handler: handlers.item },
        // R-79：任务正文 `/` 技能检索的项目技能清单（只读）
        { id: 'skills', method: 'GET', path: '/skills', handler: handlers.skills },
        { id: 'create', method: 'POST', path: '/operations/create', handler: handlers.create },
        { id: 'update', method: 'POST', path: '/operations/update', handler: handlers.update },
        { id: 'move', method: 'POST', path: '/operations/move', handler: handlers.move },
        { id: 'delete', method: 'POST', path: '/operations/delete', handler: handlers.remove },
        { id: 'restore', method: 'POST', path: '/operations/restore', handler: handlers.restore },
        { id: 'handoff', method: 'POST', path: '/operations/handoff', handler: handlers.handoff },
        { id: 'dispatch', method: 'POST', path: '/operations/dispatch', handler: handlers.dispatch },
        { id: 'worktreeStatus', method: 'GET', path: '/worktree/status', handler: handlers.worktreeStatus },
        { id: 'mergePreflight', method: 'GET', path: '/operations/merge/preflight', handler: handlers.mergePreflight },
        { id: 'merge', method: 'POST', path: '/operations/merge', handler: handlers.merge },
        { id: 'reclaim', method: 'POST', path: '/operations/reclaim', handler: handlers.reclaim },
        { id: 'reviewSession', method: 'POST', path: '/operations/review', handler: handlers.reviewSession },
      ],
      aliases: [],
    },
  }
}
