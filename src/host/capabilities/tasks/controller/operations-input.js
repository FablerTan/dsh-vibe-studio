/**
 * dsh-vibe-studio — 任务能力的入参校验与查找（host Controller 层）
 *
 * 面板路由与以后的 agent 工具共用这一份（INV-7）：请求体形状、任务 id 形状、revision 必填、
 * 任务查找与 revision 比对、since / project 过滤项的归一。都是纯函数 + 一个 model 查找。
 *
 * 从 operations.js 拆出来（v0.106.0）：校验规则只有一份，改动时不必滚过整个工厂。
 */
import { modelError } from '../../../kernel/errors.js'
import { assertAbsolutePath } from '../../../kernel/paths.js'
import { isTaskId, withTaskFacts } from '../model/task.js'

export function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null
}

export function requireRecord(value) {
  const record = asRecord(value)
  if (record === null) throw modelError('INVALID_INPUT', '请求体必须是 JSON 对象。')
  return record
}

/** 任务 id：非空字符串且形状合法；缺 / 形状不对都是 400（不存在由查找给 404）。 */
export function requireTaskId(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw modelError('INVALID_INPUT', '缺少任务 id。')
  }
  const id = value.trim()
  if (!isTaskId(id)) throw modelError('INVALID_INPUT', '任务 id 形状不合法。')
  return id
}

/** 写请求必须带当前 revision（≥1 的整数）。 */
export function requireRevision(value) {
  if (!Number.isInteger(value) || value < 1) {
    throw modelError('INVALID_INPUT', '缺少 revision（必须是 ≥1 的整数）；写操作必须带上任务当前版本。')
  }
  return value
}

export function findTask(data, id) {
  const task = data.tasks.find((item) => item !== null && typeof item === 'object' && item.id === id)
  if (task === undefined) throw modelError('NOT_FOUND', '任务不存在或已被移除。')
  return withTaskFacts(task)
}

export function assertRevision(task, revision) {
  if (task.revision !== revision) {
    throw modelError(
      'TASK_REVISION_CONFLICT',
      '任务已被其他窗口修改（当前 revision ' + String(task.revision) + '）；请刷新后重试。',
    )
  }
}

/** since：可选 ISO 时间；合法则归一化为 UTC ISO（保证字符串比较与时间比较一致）。 */
export function normalizeSince(value) {
  if (value === undefined || value === null || value === '') return ''
  if (typeof value !== 'string') throw modelError('INVALID_INPUT', 'since 必须是 ISO 时间字符串。')
  const time = Date.parse(value)
  if (!Number.isFinite(time)) throw modelError('INVALID_INPUT', 'since 必须是合法的 ISO 时间。')
  return new Date(time).toISOString()
}

/** project：可选绝对路径（任务只存路径，不校验存在性）。 */
export function normalizeProjectFilter(value) {
  if (value === undefined || value === null || value === '') return undefined
  return assertAbsolutePath(value, 'project')
}
