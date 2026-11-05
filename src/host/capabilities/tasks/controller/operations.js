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
import { modelError } from '../../../kernel/errors.js'
import { assertAbsolutePath } from '../../../kernel/paths.js'
import { activityForTask, appendActivities, createActivityEntry } from '../model/activity.js'
import {
  applyTaskDelete,
  applyTaskMove,
  applyTaskRestore,
  applyTaskUpdate,
  createTaskRecord,
  isTaskId,
  normalizeStatusGroup,
  sortTasksForList,
  validateUpdatePatch,
} from '../model/task.js'
import { createTaskStore, tasksFilePathOf } from '../model/task-store.js'

/** model 层可能抛出的稳定错误码（其余一律收敛为 STORE_UNAVAILABLE）。 */
const PASS_THROUGH_CODES = new Set([
  'INVALID_INPUT',
  'NOT_FOUND',
  'TASK_REVISION_CONFLICT',
  'STORE_STALE',
  'STORE_UNAVAILABLE',
])

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null
}

function requireRecord(value) {
  const record = asRecord(value)
  if (record === null) throw modelError('INVALID_INPUT', '请求体必须是 JSON 对象。')
  return record
}

/** 任务 id：非空字符串且形状合法；缺 / 形状不对都是 400（不存在由查找给 404）。 */
function requireTaskId(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw modelError('INVALID_INPUT', '缺少任务 id。')
  }
  const id = value.trim()
  if (!isTaskId(id)) throw modelError('INVALID_INPUT', '任务 id 形状不合法。')
  return id
}

/** 写请求必须带当前 revision（≥1 的整数）。 */
function requireRevision(value) {
  if (!Number.isInteger(value) || value < 1) {
    throw modelError('INVALID_INPUT', '缺少 revision（必须是 ≥1 的整数）；写操作必须带上任务当前版本。')
  }
  return value
}

function findTask(data, id) {
  const task = data.tasks.find((item) => item !== null && typeof item === 'object' && item.id === id)
  if (task === undefined) throw modelError('NOT_FOUND', '任务不存在或已被移除。')
  return task
}

function assertRevision(task, revision) {
  if (task.revision !== revision) {
    throw modelError(
      'TASK_REVISION_CONFLICT',
      '任务已被其他窗口修改（当前 revision ' + String(task.revision) + '）；请刷新后重试。',
    )
  }
}

/** since：可选 ISO 时间；合法则归一化为 UTC ISO（保证字符串比较与时间比较一致）。 */
function normalizeSince(value) {
  if (value === undefined || value === null || value === '') return ''
  if (typeof value !== 'string') throw modelError('INVALID_INPUT', 'since 必须是 ISO 时间字符串。')
  const time = Date.parse(value)
  if (!Number.isFinite(time)) throw modelError('INVALID_INPUT', 'since 必须是合法的 ISO 时间。')
  return new Date(time).toISOString()
}

/** project：可选绝对路径（任务只存路径，不校验存在性）。 */
function normalizeProjectFilter(value) {
  if (value === undefined || value === null || value === '') return undefined
  return assertAbsolutePath(value, 'project')
}

/**
 * @param {{ storage: any, now?: () => string | Date }} options
 */
export function createOperations(options) {
  const record = options !== null && typeof options === 'object' ? options : {}
  const store = createTaskStore({ file: tasksFilePathOf(record.storage) })

  function timeNow() {
    if (typeof record.now === 'function') {
      const value = record.now()
      if (typeof value === 'string' && value !== '') return value
      if (value instanceof Date && Number.isFinite(value.getTime())) return value.toISOString()
    }
    return new Date().toISOString()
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
    const visible = data.tasks.filter((task) => {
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

  /** create：clientToken 幂等（未删除任务）；外部来源按 source + externalId 幂等。 */
  async function create(raw) {
    const input = requireRecord(raw)
    // 纯预检放在写链外：非法入参不触达存储。
    const candidate = createTaskRecord(input, { now: timeNow() })
    return storeCall(() => store.mutate((data) => {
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
  }

  /** update：patch 只改传入字段；旧 revision → TASK_REVISION_CONFLICT。 */
  async function update(raw) {
    const input = requireRecord(raw)
    const id = requireTaskId(input.id)
    const revision = requireRevision(input.revision)
    // 写链外同步预检：非法 patch 不触达存储（也不会被存储故障改写成 503）。
    const patch = validateUpdatePatch(input.patch === undefined ? {} : input.patch)
    return storeCall(() => store.mutate((data) => {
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
  }

  /** move：目标状态组与当前相同 → 成功但不变更。 */
  async function move(raw) {
    const input = requireRecord(raw)
    const id = requireTaskId(input.id)
    const revision = requireRevision(input.revision)
    const statusGroup = normalizeStatusGroup(input.statusGroup)
    return storeCall(() => store.mutate((data) => {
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
  }

  /** delete：软删除；已删除时幂等返回当前任务（不递增 revision）。 */
  async function remove(raw) {
    const input = requireRecord(raw)
    const id = requireTaskId(input.id)
    const revision = requireRevision(input.revision)
    return storeCall(() => store.mutate((data) => {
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
  }

  /** restore：未删除时幂等返回当前任务。 */
  async function restore(raw) {
    const input = requireRecord(raw)
    const id = requireTaskId(input.id)
    const revision = requireRevision(input.revision)
    return storeCall(() => store.mutate((data) => {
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
  }

  return { file: store.file, list, item, create, update, move, remove, restore }
}
