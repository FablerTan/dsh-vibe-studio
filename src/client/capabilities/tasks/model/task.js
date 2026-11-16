/**
 * dsh-vibe-studio — tasks 能力 Model：任务归一化 / 分组 / 筛选 / 表单草稿（纯函数）
 *
 * 纪律（structure.md §3）：本文件不碰 React、不发请求、不读宿主服务；
 * **只做防御式归一化与呈现辅助**——合法状态组 / 优先级的判定在 host model（INV-1），
 * 这里只把未知值回落成安全默认值，并在表单上给「必填」提示（不重写 host 规则）。
 */

/** 字符串数组（去空、去重）。 */
function taskStringListOf(value) {
  const list = []
  for (const item of Array.isArray(value) ? value : []) {
    if (typeof item !== 'string') continue
    const text = item.trim()
    if (text !== '' && !list.includes(text)) list.push(text)
  }
  return list
}

/** 状态组归一化：未知值回落 backlog（判定归 host，client 只兜底显示）。 */
function taskStatusGroupOf(value) {
  const group = asString(value)
  return TASK_STATUS_GROUPS.includes(group) ? group : 'backlog'
}

/** 优先级归一化：未知值回落 none。 */
function taskPriorityOf(value) {
  const priority = asString(value)
  return TASK_PRIORITIES.includes(priority) ? priority : 'none'
}

/** 工作树事实归一化：四个字段齐全才认，否则 null（旧 host / 旧任务天然没有）。 */
function taskWorktreeOf(value) {
  const record = asRecord(value)
  if (record === undefined) return null
  const path = asString(record.path).trim()
  const branch = asString(record.branch).trim()
  const baseCommit = asString(record.baseCommit).trim()
  const repositoryRoot = asString(record.repositoryRoot).trim()
  if (path === '' || branch === '' || baseCommit === '' || repositoryRoot === '') return null
  return { path, branch, baseCommit, repositoryRoot }
}

/** 单条任务归一化；缺少 id 的坏条目返回 null（不让一条坏数据拖垮整板）。 */
function normalizeTask(raw) {
  const record = asRecord(raw)
  if (record === undefined) return null
  const id = asString(record.id)
  if (id === '') return null
  return {
    id,
    title: asString(record.title),
    body: asString(record.body),
    statusGroup: taskStatusGroupOf(record.statusGroup),
    priority: taskPriorityOf(record.priority),
    labels: taskStringListOf(record.labels),
    projectPath: asString(record.projectPath).trim() === '' ? null : asString(record.projectPath).trim(),
    source: asString(record.source) || 'local',
    externalId: asString(record.externalId) || null,
    externalUrl: asString(record.externalUrl) || null,
    sessionIds: taskStringListOf(record.sessionIds),
    assetIds: taskStringListOf(record.assetIds),
    clientToken: asString(record.clientToken) || null,
    worktree: taskWorktreeOf(record.worktree),
    mergeStatus: ['none', 'pending', 'conflict', 'merged'].includes(asString(record.mergeStatus)) ? asString(record.mergeStatus) : 'none',
    mergeCommit: asString(record.mergeCommit) || null,
    mergedAt: asString(record.mergedAt) || null,
    mergeConflictFiles: taskStringListOf(record.mergeConflictFiles),
    worktreeRemovedAt: asString(record.worktreeRemovedAt) || null,
    // v0.65.1：冲突态复核会话（有值 = 按钮换成「打开复核会话」，不再允许重复创建）。
    reviewSessionId: asString(record.reviewSessionId) || null,
    revision: Number.isInteger(record.revision) && record.revision > 0 ? record.revision : 1,
    deletedAt: asString(record.deletedAt) === '' ? null : asString(record.deletedAt),
    createdAt: asString(record.createdAt),
    updatedAt: asString(record.updatedAt),
  }
}

/** 活动归一化（详情时间线用）。 */
function normalizeActivity(raw) {
  const record = asRecord(raw)
  if (record === undefined) return null
  const id = asString(record.id)
  if (id === '') return null
  return {
    id,
    taskId: asString(record.taskId),
    verb: asString(record.verb),
    field: asString(record.field),
    from: asString(record.from),
    to: asString(record.to),
    at: asString(record.at),
    revision: Number.isInteger(record.revision) && record.revision > 0 ? record.revision : 0,
    actor: asString(record.actor) || 'local',
  }
}

/** 派单元信息默认值（旧 host / 缺字段时安全回落：关闭、未暂停、0/0）。 */
function emptyDispatch() {
  return { enabled: false, paused: false, running: 0, limit: 0 }
}

/**
 * 派单元信息归一化（v0.17.0 / 提案 0020）：list 响应里的 dispatch 是可选字段，
 * 缺省 / 坏值一律回落为「关闭、未暂停、0/0」，界面据此隐藏派单条。
 */
function normalizeDispatch(raw) {
  const record = asRecord(raw)
  if (record === undefined) return emptyDispatch()
  const limit = Number.isInteger(record.limit) && record.limit >= 0 ? record.limit : 0
  const running = Number.isInteger(record.running) && record.running >= 0 ? record.running : 0
  return {
    enabled: record.enabled === true,
    paused: record.paused === true,
    running,
    limit,
  }
}

/** 列表响应归一化：{ tasks, updatedAt, warning?, dispatch? }。 */
function normalizeTaskList(payload) {
  const record = asRecord(payload) ?? {}
  const tasks = []
  for (const item of Array.isArray(record.tasks) ? record.tasks : []) {
    const task = normalizeTask(item)
    if (task !== null) tasks.push(task)
  }
  return {
    tasks,
    updatedAt: asString(record.updatedAt),
    warning: asString(record.warning),
    dispatch: normalizeDispatch(record.dispatch),
  }
}

/** 合并预检结果归一化（只读展示；冲突文件列表去空）。 */
function normalizeMergeCheck(raw) {
  const record = asRecord(raw)
  if (record === undefined) return { ok: false, code: '', message: '', conflictFiles: [], targetBranch: '', targetCommit: '', taskCommit: '' }
  return {
    ok: record.ok === true,
    code: asString(record.code),
    message: asString(record.message),
    conflictFiles: taskStringListOf(record.conflictFiles),
    targetBranch: asString(record.targetBranch),
    targetCommit: asString(record.targetCommit),
    taskCommit: asString(record.taskCommit),
  }
}

/** 合并后集成回执归一化（R-81；缺字段 / 老 host = 未尝试）。 */
function normalizeIntegrate(raw) {
  const record = asRecord(raw)
  if (record === undefined) return { attempted: false, ok: false, exitCode: 0, tail: '', durationMs: 0 }
  return {
    attempted: record.attempted === true,
    ok: record.ok === true,
    exitCode: Number.isInteger(record.exitCode) ? record.exitCode : 0,
    tail: asString(record.tail),
    durationMs: Number.isFinite(record.durationMs) ? record.durationMs : 0,
  }
}

/** 派单会话结果归一化（200 也算成功；delivered=false 表示会话建成但简报投递失败）。 */
function normalizeHandoffSession(raw) {
  const record = asRecord(raw)
  if (record === undefined) {
    return { delivered: false, sessionId: '', code: '', message: '', reused: false }
  }
  return {
    delivered: record.delivered === true,
    sessionId: asString(record.sessionId),
    code: asString(record.code),
    message: asString(record.message),
    // v0.65.1：重复点「开复核会话」时 host 回既有会话（reused=true），视图据此提示而不是当新建成功。
    reused: record.reused === true,
  }
}

/** 最近一个派单会话 id（sessionIds 末条；没有则空串）。 */
function latestSessionIdOf(task) {
  if (task === null || task === undefined || !Array.isArray(task.sessionIds)) return ''
  return task.sessionIds.length === 0 ? '' : task.sessionIds[task.sessionIds.length - 1]
}

/** 是否「已派单」：进行中 + 有会话 id（提案 0020 §5.8 的派生规则，不落库）。 */
function taskDispatchedOf(task) {
  return task !== null && task !== undefined && task.statusGroup === 'in_progress' && latestSessionIdOf(task) !== ''
}

/** 详情响应归一化：{ task, activity }（activity 可能是坏条目，逐条跳过）。 */
function normalizeTaskItem(payload) {
  const record = asRecord(payload) ?? {}
  const activity = []
  for (const item of Array.isArray(record.activity) ? record.activity : []) {
    const entry = normalizeActivity(item)
    if (entry !== null) activity.push(entry)
  }
  return { task: normalizeTask(record.task), activity }
}

/** 优先级权重（未知值按 0）。 */
function taskPriorityRank(priority) {
  const rank = PRIORITY_ORDER[priority]
  return typeof rank === 'number' ? rank : 0
}

/** 排序：优先级降序 → updatedAt 降序（与 host list 同一口径）。 */
function sortTasks(tasks) {
  return (Array.isArray(tasks) ? tasks : []).slice().sort((left, right) => {
    const rank = taskPriorityRank(right.priority) - taskPriorityRank(left.priority)
    if (rank !== 0) return rank
    return asString(right.updatedAt).localeCompare(asString(left.updatedAt))
  })
}

/**
 * 按列分组：默认 5 列；includeCancelled 时追加「已取消」列。
 * cancelled 任务默认不出现（§5.5），deleted 任务由筛选层先剔掉。
 */
function groupByColumn(tasks, options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const columns = TASK_COLUMNS.map((column) => ({ id: column.id, label: column.label, tasks: [] }))
  if (settings.includeCancelled === true) {
    columns.push({ id: 'cancelled', label: STATUS_LABELS.cancelled, tasks: [] })
  }
  const byId = new Map(columns.map((column) => [column.id, column]))
  for (const task of sortTasks(tasks)) {
    const column = byId.get(task.statusGroup)
    if (column !== undefined) column.tasks.push(task)
  }
  return columns
}

/** 搜索命中：标题 / 正文 / 标签（子串、大小写不敏感）。 */
function taskMatchesSearch(task, needle) {
  const text = needle.trim().toLowerCase()
  if (text === '') return true
  const haystack = [task.title, task.body].concat(task.labels).join('\n').toLowerCase()
  return haystack.includes(text)
}

/**
 * 筛选：已删除 / 已取消默认排除；再按搜索 / 项目 / 优先级过滤（结果保持排序）。
 * @param {any[]} tasks
 * @param {{ search?: string, projectPath?: string, priority?: string, includeCancelled?: boolean, includeDeleted?: boolean }} [filters]
 */
function filterTasks(tasks, filters) {
  const settings = filters !== null && typeof filters === 'object' ? filters : {}
  const projectPath = asString(settings.projectPath)
  const priority = asString(settings.priority)
  const includeCancelled = settings.includeCancelled === true
  const includeDeleted = settings.includeDeleted === true
  const result = []
  for (const task of Array.isArray(tasks) ? tasks : []) {
    if (task.deletedAt !== null && includeDeleted !== true) continue
    if (task.statusGroup === 'cancelled' && includeCancelled !== true) continue
    if (projectPath !== '' && (task.projectPath === null ? '' : task.projectPath) !== projectPath) continue
    if (priority !== '' && task.priority !== priority) continue
    if (!taskMatchesSearch(task, asString(settings.search))) continue
    result.push(task)
  }
  return result
}

/** 本地列表替换（同 id 覆盖，否则追加），返回新数组（不原地改）。 */
function replaceTaskInList(tasks, task) {
  const list = Array.isArray(tasks) ? tasks : []
  const next = list.slice()
  const index = next.findIndex((item) => item.id === task.id)
  if (index >= 0) next[index] = task
  else next.push(task)
  return next
}

/** 软删除后的本地标记（host delete 只回 { id, deletedAt }，revision 按「每次变更 +1」推进）。 */
function markTaskDeleted(tasks, id, deletedAt, revision) {
  const stamp = asString(deletedAt)
  const nextRevision = typeof revision === 'number' && revision > 0 ? revision : null
  return (Array.isArray(tasks) ? tasks : []).map((task) => {
    if (task.id !== id) return task
    return {
      ...task,
      deletedAt: stamp === '' ? new Date(0).toISOString() : stamp,
      revision: nextRevision === null ? task.revision + 1 : nextRevision,
      updatedAt: stamp === '' ? task.updatedAt : stamp,
    }
  })
}

/** 空草稿（新任务）。 */
function emptyTaskDraft(statusGroup) {
  const group = asString(statusGroup)
  const normalized = TASK_STATUS_GROUPS.includes(group) && group !== 'cancelled' ? group : 'backlog'
  return { title: '', body: '', statusGroup: normalized, priority: 'none', labels: '', projectPath: '' }
}

/** 任务 → 编辑草稿（标签用逗号串给输入框）。 */
function taskDraftOf(task) {
  // v0.58.1 回归修复：入参不一定来自 normalizeTask——详情弹层在「清单还没回来」的首帧
  // 只有待办投影给的四字段种子（无 labels），`task.labels.join` 会抛异常，而宿主会把
  // 整个面板渲染成空 div（slot 错误边界）。草稿一律按防御式取值。
  const record = asRecord(task) ?? {}
  return {
    title: asString(record.title),
    body: asString(record.body),
    statusGroup: taskStatusGroupOf(record.statusGroup),
    priority: taskPriorityOf(record.priority),
    labels: taskStringListOf(record.labels).join(', '),
    projectPath: record.projectPath === null || record.projectPath === undefined ? '' : asString(record.projectPath),
  }
}

/** 表单必填提示（只判标题；长度 / 枚举 / 路径规则仍由 host 判定，INV-1）。 */
function taskFormIssues(draft) {
  const issues = []
  const title = asString(draft.title).trim()
  if (title === '') issues.push({ field: 'title', message: '请填写任务标题。' })
  else if (title.length > 200) issues.push({ field: 'title', message: '任务标题最多 200 个字符。' })
  return issues
}

/** 标签输入（逗号 / 空白分隔）→ 去重数组。 */
function parseTaskLabels(text) {
  const labels = []
  for (const piece of asString(text).split(/[,，\s]+/)) {
    const label = piece.trim()
    if (label !== '' && !labels.includes(label)) labels.push(label)
  }
  return labels
}

/** 新建入参：只传用户填了的字段（空 body / 空项目路径不传）。 */
function taskCreateInputOf(draft) {
  const input = {
    title: asString(draft.title).trim(),
    statusGroup: taskStatusGroupOf(draft.statusGroup),
    priority: taskPriorityOf(draft.priority),
    labels: parseTaskLabels(draft.labels),
  }
  const body = asString(draft.body)
  if (body.trim() !== '') input.body = body
  const projectPath = asString(draft.projectPath).trim()
  if (projectPath !== '') input.projectPath = projectPath
  return input
}

/** 编辑补丁：只带发生变化的字段；无变化返回 null（不发空请求）。 */
function taskPatchOf(draft, task) {
  const patch = {}
  const title = asString(draft.title).trim()
  if (title !== task.title) patch.title = title
  const body = asString(draft.body)
  if (body !== task.body) patch.body = body
  const priority = taskPriorityOf(draft.priority)
  if (priority !== task.priority) patch.priority = priority
  const labels = parseTaskLabels(draft.labels)
  if (labels.join('\n') !== task.labels.join('\n')) patch.labels = labels
  const projectPath = asString(draft.projectPath).trim() === '' ? null : asString(draft.projectPath).trim()
  if (projectPath !== task.projectPath) patch.projectPath = projectPath
  return Object.keys(patch).length === 0 ? null : patch
}

/** 项目短名（路径最后一段；卡片上显示，不占整行）。 */
function projectShortNameOf(path) {
  const text = asString(path).trim().replace(/[\\/]+$/, '')
  if (text === '') return ''
  const index = Math.max(text.lastIndexOf('/'), text.lastIndexOf('\\'))
  return index < 0 ? text : text.slice(index + 1)
}

/** 创建幂等键（单机单用户；同 token 的未删除任务已存在时 host 返回既有任务）。 */
let clientTokenSeq = 0
function newClientToken() {
  clientTokenSeq += 1
  return 'ct_' + Date.now().toString(36) + '_' + clientTokenSeq.toString(36) + '_' + Math.random().toString(36).slice(2, 8)
}

/** 活动 → 一句话（时间线展示；field / from / to 由 host 记录，这里只翻译）。 */
function activityTextOf(activity) {
  if (activity === null || activity === undefined) return ''
  const verb = asString(activity.verb)
  const label = verb === 'create' ? '创建'
    : verb === 'update' ? '修改'
      : verb === 'move' ? '移动'
        : verb === 'delete' ? '删除'
          : verb === 'restore' ? '恢复'
            : verb === 'dispatch' ? '派单'
              : verb === 'dispatch_failed' ? '派单失败'
                : verb === 'completed' ? '完成回流'
                  : verb === 'integrate' ? '合并后集成'
                    : verb === 'integrate_failed' ? '合并后集成失败'
                      : verb
  const field = asString(activity.field)
  const from = STATUS_LABELS[asString(activity.from)] ?? asString(activity.from)
  const to = STATUS_LABELS[asString(activity.to)] ?? asString(activity.to)
  // R-81：集成回执的 to 是脚本最后一行（版本 / 失败原因），直接缀在文案后。
  if (verb === 'integrate' || verb === 'integrate_failed') return label + (to === '' ? '' : '：' + to)
  if (verb === 'move' || field === 'statusGroup') {
    return label + '：' + (from === '' ? '—' : from) + ' → ' + (to === '' ? '—' : to)
  }
  if (field !== '') return label + ' · ' + field
  return label
}
