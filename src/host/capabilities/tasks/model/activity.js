/**
 * dsh-vibe-studio — 任务活动审计（host Model 层，tasks 能力）
 *
 * 每次变更留一条活动（create / update / move / delete / restore），与任务同文件存放；
 * 上限 2000 条，超出丢弃最旧（提案 0017 §5.2）。纯函数 + 一个 id 生成，不碰文件系统。
 *
 * 顺序约定：磁盘 / 内存里按「旧 → 新」追加；读取某任务的时间线时返回**最新在前**，
 * 详情抽屉直接顺序渲染即可（最近 10 条）。
 */
import { randomUUID } from 'node:crypto'

/** 活动上限：保留最近 2000 条。 */
export const ACTIVITY_LIMIT = 2000

/** 合法动词（与任务操作一一对应；integrate 系为 R-81 合并后集成回执）。 */
export const ACTIVITY_VERBS = ['create', 'update', 'move', 'delete', 'restore', 'dispatch', 'dispatch_failed', 'completed', 'integrate', 'integrate_failed']

/** 活动 id：a_ + uuid-v4。 */
export function newActivityId() {
  return 'a_' + randomUUID()
}

/**
 * 生成一条活动记录。可选字段（field / from / to）没有值时省略，不写 undefined。
 * @param {{ taskId: string, verb: string, revision: number, at: string, field?: string, from?: string, to?: string, actor?: string }} input
 */
export function createActivityEntry(input) {
  const record = input !== null && typeof input === 'object' ? input : {}
  const entry = {
    id: newActivityId(),
    taskId: String(record.taskId ?? ''),
    verb: typeof record.verb === 'string' ? record.verb : 'update',
    at: typeof record.at === 'string' && record.at !== '' ? record.at : new Date().toISOString(),
    revision: Number.isInteger(record.revision) ? record.revision : 1,
    actor: typeof record.actor === 'string' && record.actor !== '' ? record.actor : 'local',
  }
  if (typeof record.field === 'string' && record.field !== '') entry.field = record.field
  if (record.from !== undefined && record.from !== null) entry.from = String(record.from)
  if (record.to !== undefined && record.to !== null) entry.to = String(record.to)
  return entry
}

/** 追加一条活动并裁剪到上限（返回新数组）。 */
export function appendActivity(list, entry) {
  return appendActivities(list, [entry])
}

/** 批量追加活动并裁剪到上限（返回新数组）。 */
export function appendActivities(list, entries) {
  const base = Array.isArray(list) ? list : []
  const extra = Array.isArray(entries) ? entries : []
  if (extra.length === 0) return [...base]
  const next = [...base, ...extra]
  return next.length > ACTIVITY_LIMIT ? next.slice(next.length - ACTIVITY_LIMIT) : next
}

/**
 * 某任务的活动时间线（最新在前，最多 limit 条）。
 * @param {any[]} list
 * @param {string} taskId
 * @param {number} [limit]
 */
export function activityForTask(list, taskId, limit = 10) {
  const all = Array.isArray(list) ? list : []
  const size = Number.isInteger(limit) && limit > 0 ? limit : 10
  return all.filter((entry) => entry !== null && typeof entry === 'object' && entry.taskId === taskId).slice(-size).reverse()
}
