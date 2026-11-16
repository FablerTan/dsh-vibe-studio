/**
 * dsh-vibe-studio — 任务领域模型（host Model 层，tasks 能力）
 *
 * 单一实现源（INV-1）：字段形状 / 枚举 / 校验 / id 生成 / 排序 / revision 规则只在这里一份；
 * client 只做必填提示与呈现，不重写规则。纯函数，不碰文件系统、不碰 ctx。
 *
 * 关键语义（提案 0017 §5.1）：
 *  - statusGroup 是语义字段（6 个状态组），**列只是视图**，任务不存 columnId；
 *  - priority 决定列表排序（urgent > high > medium > low > none），同优先级按 updatedAt 降序；
 *  - revision 从 1 起，任何字段变更 +1；id / createdAt / updatedAt / deletedAt 由服务端生成；
 *  - 软删除：deletedAt 非 null 即删除，默认不出现在 list；
 *  - 外部来源（R-23 预留）：source !== 'local' 时 externalId 必填，与 source 组成唯一键。
 */
import { randomUUID } from 'node:crypto'
import { modelError } from '../../../kernel/errors.js'
import { normalizeAbsolutePath } from '../../../kernel/paths.js'

/** 6 个状态组（列由 client 的默认视图决定，host 不认识列标题）。 */
export const STATUS_GROUPS = ['backlog', 'ready', 'in_progress', 'review', 'done', 'cancelled']

/** 5 个优先级（降序排序权重见 PRIORITY_RANK）。 */
export const PRIORITIES = ['none', 'low', 'medium', 'high', 'urgent']

/** 合并状态（R-32 / 提案 0032 B 段）：只描述「这次任务分支有没有合回源检出」。 */
export const MERGE_STATUSES = ['none', 'pending', 'conflict', 'merged']

/** 工作树模式创建的分支前缀：回收时只认这个前缀，避免误删用户自己的分支。 */
export const WORKTREE_BRANCH_PREFIX = 'vibe-task/'

/** 工作树事实归一化：只接受本插件创建时记录的四个字段；缺字段返回 null。 */
export function normalizeWorktreeFact(value) {
  if (value === undefined || value === null) return null
  if (typeof value !== 'object' || Array.isArray(value)) return null
  const path = typeof value.path === 'string' ? value.path.trim() : ''
  const branch = typeof value.branch === 'string' ? value.branch.trim() : ''
  const baseCommit = typeof value.baseCommit === 'string' ? value.baseCommit.trim() : ''
  const repositoryRoot = typeof value.repositoryRoot === 'string' ? value.repositoryRoot.trim() : ''
  if (path === '' || branch === '' || baseCommit === '' || repositoryRoot === '') return null
  return { path, branch, baseCommit, repositoryRoot }
}

/** 给旧任务补齐 R-32 执行事实（不改入参；字段不写回存储，直到下一次写操作）。 */
export function withTaskFacts(task) {
  if (task === null || typeof task !== 'object') return task
  return {
    ...task,
    worktree: normalizeWorktreeFact(task.worktree),
    mergeStatus: MERGE_STATUSES.includes(task.mergeStatus) ? task.mergeStatus : 'none',
    mergeCommit: typeof task.mergeCommit === 'string' && task.mergeCommit !== '' ? task.mergeCommit : null,
    mergedAt: typeof task.mergedAt === 'string' && task.mergedAt !== '' ? task.mergedAt : null,
    mergeConflictFiles: Array.isArray(task.mergeConflictFiles)
      ? task.mergeConflictFiles.filter((item) => typeof item === 'string' && item !== '')
      : [],
    worktreeRemovedAt: typeof task.worktreeRemovedAt === 'string' && task.worktreeRemovedAt !== '' ? task.worktreeRemovedAt : null,
    // v0.65.1：冲突态人工开过的复核会话（只记最近一次；旧任务天然没有，回落 null）。
    reviewSessionId: typeof task.reviewSessionId === 'string' && task.reviewSessionId.trim() !== ''
      ? task.reviewSessionId.trim()
      : null,
    // R-88：AI 发布待办的来源（旧任务没有，回落 null；坏值按 null 读，不拖垮列表）。
    origin: sanitizeOrigin(task.origin),
  }
}

/** 任务 id 形状（服务端生成）。 */
export const TASK_ID_PATTERN = /^t_[0-9a-f-]{36}$/

/** 字段上限（提案 0017 §5.1）。 */
export const TASK_LIMITS = {
  titleMax: 200,
  bodyMaxBytes: 65536,
  labelsMax: 20,
  labelMax: 32,
  clientTokenMax: 100,
  sourceMax: 64,
  externalIdMax: 200,
  externalUrlMax: 2048,
  activityTextMax: 200,
  sessionIdsMax: 20,
  originProjectIdMax: 80,
  originProjectPathMax: 4096,
  originSessionIdMax: 128,
  originToolMax: 64,
}

/** 优先级排序权重：数值越大越靠前。 */
export const PRIORITY_RANK = { none: 0, low: 1, medium: 2, high: 3, urgent: 4 }

/** 派单并发上限归一化（R-26 / R-32）：1..10，非法值回落到 8。 */
export function normalizeMaxRunningSessions(value) {
  const number = Number(value)
  if (!Number.isInteger(number) || number < 1) return 8
  return number > 10 ? 10 : number
}

/** 任务 id：t_ + uuid-v4。 */
export function newTaskId() {
  return 't_' + randomUUID()
}

/** 是否为合法的任务 id 形状。 */
export function isTaskId(value) {
  return typeof value === 'string' && TASK_ID_PATTERN.test(value)
}

function invalid(message) {
  return modelError('INVALID_INPUT', message)
}

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null
}

/** 从对象里取字符串数组并去重（sessionIds / assetIds 预留字段）。 */
function normalizeIdList(value, field) {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) throw invalid(field + ' 必须是字符串数组。')
  const seen = new Set()
  const list = []
  for (const item of value) {
    if (typeof item !== 'string') throw invalid(field + ' 必须是字符串数组。')
    const text = item.trim()
    if (text === '') continue
    if (seen.has(text)) continue
    seen.add(text)
    list.push(text)
  }
  return list
}

/** 标题：trim 后 1..200 个字符。 */
export function normalizeTitle(value) {
  if (typeof value !== 'string') throw invalid('标题（title）必须是非空字符串。')
  const title = value.trim()
  if (title === '') throw invalid('标题（title）不能为空。')
  if (title.length > TASK_LIMITS.titleMax) {
    throw invalid('标题（title）不能超过 ' + TASK_LIMITS.titleMax + ' 个字符。')
  }
  return title
}

/** 正文：纯文本，UTF-8 不超过 65536 字节；缺省为空串。 */
export function normalizeBody(value) {
  if (value === undefined || value === null) return ''
  if (typeof value !== 'string') throw invalid('正文（body）必须是字符串。')
  if (Buffer.byteLength(value, 'utf8') > TASK_LIMITS.bodyMaxBytes) {
    throw invalid('正文（body）不能超过 ' + TASK_LIMITS.bodyMaxBytes + ' 字节。')
  }
  return value
}

/** 状态组枚举；缺省用 fallback。 */
export function normalizeStatusGroup(value, fallback = 'backlog') {
  if (value === undefined || value === null) return fallback
  if (typeof value !== 'string' || !STATUS_GROUPS.includes(value)) {
    throw invalid('statusGroup 只能是：' + STATUS_GROUPS.join(' / ') + '。')
  }
  return value
}

/** 优先级枚举；缺省用 fallback。 */
export function normalizePriority(value, fallback = 'none') {
  if (value === undefined || value === null) return fallback
  if (typeof value !== 'string' || !PRIORITIES.includes(value)) {
    throw invalid('priority 只能是：' + PRIORITIES.join(' / ') + '。')
  }
  return value
}

/** 标签：去重、最多 20 个、单个 1..32 个字符。 */
export function normalizeLabels(value) {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) throw invalid('labels 必须是字符串数组。')
  const seen = new Set()
  const labels = []
  for (const item of value) {
    if (typeof item !== 'string') throw invalid('labels 必须是字符串数组。')
    const label = item.trim()
    if (label === '') throw invalid('labels 里不能有空标签。')
    if (label.length > TASK_LIMITS.labelMax) {
      throw invalid('单个标签不能超过 ' + TASK_LIMITS.labelMax + ' 个字符。')
    }
    if (seen.has(label)) continue
    seen.add(label)
    labels.push(label)
    if (labels.length > TASK_LIMITS.labelsMax) {
      throw invalid('标签最多 ' + TASK_LIMITS.labelsMax + ' 个。')
    }
  }
  return labels
}

/** 项目关联：null 或绝对路径（不校验存在性；项目可能临时不可读）。 */
export function normalizeProjectPath(value) {
  return normalizeAbsolutePath(value, 'projectPath')
}

/** 来源标识：默认 local；非 local 时由调用方要求 externalId。 */
export function normalizeSource(value) {
  if (value === undefined || value === null) return 'local'
  if (typeof value !== 'string' || value.trim() === '') throw invalid('source 必须是非空字符串。')
  const source = value.trim()
  if (source.length > TASK_LIMITS.sourceMax) {
    throw invalid('source 不能超过 ' + TASK_LIMITS.sourceMax + ' 个字符。')
  }
  return source
}

function normalizeOptionalText(value, field, max) {
  if (value === undefined || value === null) return null
  if (typeof value !== 'string') throw invalid(field + ' 必须是字符串。')
  const text = value.trim()
  if (text === '') return null
  if (text.length > max) throw invalid(field + ' 不能超过 ' + max + ' 个字符。')
  return text
}

/** 创建幂等键：字符串 ≤100 或 null（空白视为没有）。 */
export function normalizeClientToken(value) {
  return normalizeOptionalText(value, 'clientToken', TASK_LIMITS.clientTokenMax)
}

/**
 * R-88：任务来源（谁发布的）。只有 agent 工具会写；旧任务 / 手工任务为 null。
 * 严格校验用于写入；读面用 `sanitizeOrigin` 容错。
 * @param {unknown} value
 * @returns {null | { kind: 'agent' | 'user', sourceProjectId: string, sourceProjectPath: string, sourceSessionId: string | null, tool: string | null }}
 */
export function normalizeOrigin(value) {
  if (value === undefined || value === null) return null
  if (typeof value !== 'object' || Array.isArray(value)) throw invalid('origin 必须是对象。')
  const kind = value.kind === 'agent' || value.kind === 'user' ? value.kind : ''
  if (kind === '') throw invalid('origin.kind 只能是 agent 或 user。')
  const sourceProjectId = normalizeOptionalText(value.sourceProjectId, 'origin.sourceProjectId', TASK_LIMITS.originProjectIdMax)
  const sourceProjectPath = normalizeOptionalText(value.sourceProjectPath, 'origin.sourceProjectPath', TASK_LIMITS.originProjectPathMax)
  if (sourceProjectId === null || sourceProjectPath === null) {
    throw invalid('origin 缺少来源项目 id / 路径。')
  }
  return {
    kind,
    sourceProjectId,
    sourceProjectPath,
    sourceSessionId: normalizeOptionalText(value.sourceSessionId, 'origin.sourceSessionId', TASK_LIMITS.originSessionIdMax),
    tool: normalizeOptionalText(value.tool, 'origin.tool', TASK_LIMITS.originToolMax),
  }
}

/** 读面容错版 origin：坏值一律 null（不因旧数据 / 外部写入拖垮列表）。 */
export function sanitizeOrigin(value) {
  try {
    return normalizeOrigin(value)
  } catch {
    return null
  }
}

/** 活动审计里 from / to 的字符串摘要（数组 / 对象走 JSON，过长截断）。 */
export function summarizeActivityValue(value) {
  if (value === undefined || value === null) return ''
  const text = typeof value === 'string' ? value : JSON.stringify(value)
  if (typeof text !== 'string') return ''
  return text.length > TASK_LIMITS.activityTextMax ? text.slice(0, TASK_LIMITS.activityTextMax) + '…' : text
}

/** 深比较（字段值只有字符串 / 数组 / null，JSON 序列化足够）。 */
function sameValue(left, right) {
  return JSON.stringify(left) === JSON.stringify(right)
}

/**
 * 创建任务记录（纯函数）。非法入参抛 INVALID_INPUT。
 * @param {unknown} input 客户端创建入参
 * @param {{ now?: string, id?: string }} [options]
 */
export function createTaskRecord(input, options = {}) {
  const record = asRecord(input)
  if (record === null) throw invalid('请求体必须是 JSON 对象。')
  const now = typeof options.now === 'string' && options.now !== '' ? options.now : new Date().toISOString()
  const source = normalizeSource(record.source)
  const externalId = normalizeOptionalText(record.externalId, 'externalId', TASK_LIMITS.externalIdMax)
  if (source !== 'local' && externalId === null) {
    throw invalid('外部来源任务（source 非 local）必须提供 externalId。')
  }
  return {
    id: typeof options.id === 'string' && options.id !== '' ? options.id : newTaskId(),
    title: normalizeTitle(record.title),
    body: normalizeBody(record.body),
    statusGroup: normalizeStatusGroup(record.statusGroup),
    priority: normalizePriority(record.priority),
    labels: normalizeLabels(record.labels),
    projectPath: normalizeProjectPath(record.projectPath),
    source,
    externalId,
    externalUrl: normalizeOptionalText(record.externalUrl, 'externalUrl', TASK_LIMITS.externalUrlMax),
    origin: normalizeOrigin(record.origin),
    sessionIds: normalizeIdList(record.sessionIds, 'sessionIds'),
    assetIds: normalizeIdList(record.assetIds, 'assetIds'),
    clientToken: normalizeClientToken(record.clientToken),
    worktree: null,
    mergeStatus: 'none',
    mergeCommit: null,
    mergedAt: null,
    mergeConflictFiles: [],
    worktreeRemovedAt: null,
    reviewSessionId: null,
    revision: 1,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
  }
}

/**
 * 只校验 update patch 的字段形状（不产生变更对象）；供 controller 做写链外的同步预检。
 * 与 applyTaskUpdate 共用同一批归一化函数（INV-1，不产生第二套规则）。
 * @param {unknown} patch
 */
export function validateUpdatePatch(patch) {
  const record = asRecord(patch)
  if (record === null) throw invalid('patch 必须是 JSON 对象。')
  if (record.title !== undefined) normalizeTitle(record.title)
  if (record.body !== undefined) normalizeBody(record.body)
  if (record.priority !== undefined) normalizePriority(record.priority)
  if (record.labels !== undefined) normalizeLabels(record.labels)
  if (record.projectPath !== undefined) normalizeProjectPath(record.projectPath)
  return record
}

/**
 * 应用 update patch（只允许 title / body / priority / labels / projectPath）。
 * 无实质变化时返回原任务引用、changes 为空（不递增 revision、不记活动）。
 * @param {any} task
 * @param {unknown} patch
 * @param {{ now?: string }} [options]
 */
export function applyTaskUpdate(task, patch, options = {}) {
  const record = asRecord(patch)
  if (record === null) throw invalid('patch 必须是 JSON 对象。')
  const now = typeof options.now === 'string' && options.now !== '' ? options.now : new Date().toISOString()
  const next = { ...task }
  const changes = []

  if (record.title !== undefined) {
    const value = normalizeTitle(record.title)
    if (!sameValue(value, next.title)) {
      changes.push({ field: 'title', from: summarizeActivityValue(next.title), to: summarizeActivityValue(value) })
      next.title = value
    }
  }
  if (record.body !== undefined) {
    const value = normalizeBody(record.body)
    if (!sameValue(value, next.body)) {
      changes.push({ field: 'body', from: summarizeActivityValue(next.body), to: summarizeActivityValue(value) })
      next.body = value
    }
  }
  if (record.priority !== undefined) {
    const value = normalizePriority(record.priority)
    if (!sameValue(value, next.priority)) {
      changes.push({ field: 'priority', from: next.priority, to: value })
      next.priority = value
    }
  }
  if (record.labels !== undefined) {
    const value = normalizeLabels(record.labels)
    if (!sameValue(value, next.labels)) {
      changes.push({ field: 'labels', from: summarizeActivityValue(next.labels), to: summarizeActivityValue(value) })
      next.labels = value
    }
  }
  if (record.projectPath !== undefined) {
    const value = normalizeProjectPath(record.projectPath)
    if (!sameValue(value, next.projectPath)) {
      changes.push({ field: 'projectPath', from: summarizeActivityValue(next.projectPath), to: summarizeActivityValue(value) })
      next.projectPath = value
    }
  }

  if (changes.length === 0) return { task, changes }
  next.revision = task.revision + 1
  next.updatedAt = now
  return { task: next, changes }
}

/**
 * 移动状态组：同组视为成功但不变更（不递增 revision、不记活动）。
 * @param {any} task
 * @param {unknown} statusGroup
 * @param {{ now?: string }} [options]
 */
export function applyTaskMove(task, statusGroup, options = {}) {
  const target = normalizeStatusGroup(statusGroup)
  if (target === task.statusGroup) return { task, changed: false }
  const now = typeof options.now === 'string' && options.now !== '' ? options.now : new Date().toISOString()
  return {
    task: { ...task, statusGroup: target, revision: task.revision + 1, updatedAt: now },
    changed: true,
  }
}

/** 软删除：已删除时幂等返回当前任务。 */
export function applyTaskDelete(task, options = {}) {
  if (task.deletedAt !== null && task.deletedAt !== undefined) return { task, changed: false }
  const now = typeof options.now === 'string' && options.now !== '' ? options.now : new Date().toISOString()
  return {
    task: { ...task, deletedAt: now, revision: task.revision + 1, updatedAt: now },
    changed: true,
  }
}

/** 恢复：未删除时幂等返回当前任务。 */
export function applyTaskRestore(task, options = {}) {
  if (task.deletedAt === null || task.deletedAt === undefined) return { task, changed: false }
  const now = typeof options.now === 'string' && options.now !== '' ? options.now : new Date().toISOString()
  return {
    task: { ...task, deletedAt: null, revision: task.revision + 1, updatedAt: now },
    changed: true,
  }
}

/** 会话 id 追加：去重、最新在末尾、只留最近 20 个（R-26）。 */
function appendSessionId(list, sessionId) {
  const base = Array.isArray(list) ? list.filter((item) => typeof item === 'string' && item !== '') : []
  const next = base.filter((item) => item !== sessionId)
  next.push(sessionId)
  return next.length > TASK_LIMITS.sessionIdsMax ? next.slice(next.length - TASK_LIMITS.sessionIdsMax) : next
}

/**
 * 派单成功：追加 sessionIds，必要时把状态组推进到 in_progress，revision +1（R-26 / D28）。
 * 纯函数；任务已删除时抛 INVALID_INPUT（由 operation 层转 400 / 404 语义）。
 * @param {any} task
 * @param {string} sessionId
 * @param {{ now?: string }} [options]
 */
export function applyTaskDispatch(task, sessionId, options = {}) {
  if (typeof sessionId !== 'string' || sessionId.trim() === '') {
    throw invalid('派单必须带会话 id（sessionId）。')
  }
  if (task.deletedAt !== null && task.deletedAt !== undefined) {
    throw invalid('任务已删除，不能再派单。')
  }
  const now = typeof options.now === 'string' && options.now !== '' ? options.now : new Date().toISOString()
  const next = { ...withTaskFacts(task), sessionIds: appendSessionId(task.sessionIds, sessionId.trim()) }
  const worktree = normalizeWorktreeFact(options.worktree)
  if (worktree !== null) {
    next.worktree = worktree
    next.mergeStatus = 'none'
    next.mergeCommit = null
    next.mergedAt = null
    next.mergeConflictFiles = []
    next.worktreeRemovedAt = null
    // 重新派单建了新工作树：上一轮冲突复核会话不再指向本次分支。
    next.reviewSessionId = null
  }
  const moved = next.statusGroup !== 'in_progress'
  if (moved) next.statusGroup = 'in_progress'
  next.revision = task.revision + 1
  next.updatedAt = now
  return { task: next, moved }
}

/**
 * 自动回写复核：只有「未删除 + 进行中」的任务才转 review；其余情况原样返回（不猜完成）。
 * @param {any} task
 * @param {string} reason turn/end 的 reason.kind（completed / error / aborted / …）
 * @param {{ now?: string }} [options]
 */
export function applyTaskReview(task, reason, options = {}) {
  if (task.deletedAt !== null && task.deletedAt !== undefined) return { task, changed: false }
  if (task.statusGroup !== 'in_progress') return { task, changed: false }
  const now = typeof options.now === 'string' && options.now !== '' ? options.now : new Date().toISOString()
  const kind = typeof reason === 'string' && reason.trim() !== '' ? reason.trim() : 'completed'
  return {
    task: { ...task, statusGroup: 'review', revision: task.revision + 1, updatedAt: now },
    changed: true,
    reason: kind,
  }
}

/**
 * 合并成功 / 冲突回写（R-32）：只改合并执行事实，不替用户改状态组。
 * @param {any} task
 * @param {{ status: 'merged'|'conflict', commit?: string|null, at?: string, conflictFiles?: string[] }} result
 */
export function applyTaskMerge(task, result, options = {}) {
  const record = result !== null && typeof result === 'object' ? result : {}
  const status = record.status === 'merged' ? 'merged' : 'conflict'
  const now = typeof options.now === 'string' && options.now !== '' ? options.now : new Date().toISOString()
  const next = { ...withTaskFacts(task) }
  next.mergeStatus = status
  next.mergeConflictFiles = status === 'conflict'
    ? (Array.isArray(record.conflictFiles) ? record.conflictFiles.filter((item) => typeof item === 'string' && item !== '') : [])
    : []
  if (status === 'merged') {
    next.mergeCommit = typeof record.commit === 'string' && record.commit !== '' ? record.commit : null
    next.mergedAt = now
  } else {
    next.mergeCommit = null
    next.mergedAt = null
  }
  next.revision = task.revision + 1
  next.updatedAt = now
  return next
}

/** 回收工作树 / 分支成功：保留事实供追溯，只记「已回收」时间。 */
export function applyTaskReclaim(task, options = {}) {
  const now = typeof options.now === 'string' && options.now !== '' ? options.now : new Date().toISOString()
  return {
    ...withTaskFacts(task),
    worktreeRemovedAt: now,
    revision: task.revision + 1,
    updatedAt: now,
  }
}

/** 复核会话登记：追加 sessionId 与 reviewSessionId，不把已停在「待复核」的任务拖回进行中。 */
export function applyTaskReviewSession(task, sessionId, options = {}) {
  if (typeof sessionId !== 'string' || sessionId.trim() === '') {
    throw invalid('复核会话必须带会话 id（sessionId）。')
  }
  const now = typeof options.now === 'string' && options.now !== '' ? options.now : new Date().toISOString()
  return {
    ...withTaskFacts(task),
    sessionIds: appendSessionId(task.sessionIds, sessionId.trim()),
    reviewSessionId: sessionId.trim(),
    revision: task.revision + 1,
    updatedAt: now,
  }
}

/**
 * 复核会话解决合并后回写（v0.65.1）：只在「冲突态」时记成已合并且任务转「已完成」。
 * 纯函数；调用方必须先经 git 事实确认任务分支已包含在源检出当前分支里（不猜完成）。
 * @param {any} task
 * @param {{ commit?: string|null, now?: string }} [options]
 */
export function applyTaskReviewResolved(task, options = {}) {
  if (task.mergeStatus !== 'conflict') return { task, changed: false, moved: false }
  const now = typeof options.now === 'string' && options.now !== '' ? options.now : new Date().toISOString()
  const commit = typeof options.commit === 'string' && options.commit.trim() !== '' ? options.commit.trim() : null
  const next = {
    ...withTaskFacts(task),
    mergeStatus: 'merged',
    mergeCommit: commit,
    mergedAt: now,
    mergeConflictFiles: [],
  }
  // 合并已由复核会话提交：待复核不再有待办，转「已完成」；用户已手动移到其它组时不覆盖。
  const moved = next.statusGroup === 'review'
  if (moved) next.statusGroup = 'done'
  next.revision = task.revision + 1
  next.updatedAt = now
  return { task: next, changed: true, moved }
}

/** list 排序：priority 降序 → updatedAt 降序（返回新数组，不改入参）。 */
export function sortTasksForList(tasks) {
  return [...tasks].sort((left, right) => {
    const byPriority = (PRIORITY_RANK[right.priority] ?? 0) - (PRIORITY_RANK[left.priority] ?? 0)
    if (byPriority !== 0) return byPriority
    if (left.updatedAt === right.updatedAt) return 0
    return left.updatedAt < right.updatedAt ? 1 : -1
  })
}
