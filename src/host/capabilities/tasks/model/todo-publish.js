/**
 * dsh-vibe-studio — AI 发布待办的入参模型（host Model 层，R-88 / 提案 0086）
 *
 * 纯函数：只做工具入参归一化 / 目标选择 / 幂等键拼装 / 列表过滤与可读摘要，
 * 不碰文件系统、不碰 ctx、不直接写任务库（写盘仍走 tasks controller 的 create / list）。
 *
 * 约束（INV-7）：
 *  - 字段校验复用 `model/task.js` 的 normalizeTitle / normalizeBody / normalizePriority / normalizeLabels，
 *    工具只额外加「发布待办」自己的上限（正文 16 KiB、dedupeKey 80 字符）；
 *  - 目标必须来自当前项目 `related` 里的健康条目（路由与授权边界）；不支持发布到自己；
 *  - 幂等复用任务库既有外部来源键（source + externalId），不另造去重表。
 */
import { randomUUID } from 'node:crypto'
import { modelError } from '../../../kernel/errors.js'
import {
  PRIORITIES,
  STATUS_GROUPS,
  normalizeBody,
  normalizeLabels,
  normalizePriority,
  normalizeTitle,
} from './task.js'

/** 两个工具的稳定名字（全局注册，带 `vibe_` 前缀避免与其他插件重名）。 */
export const TODO_TOOL_NAMES = {
  publish: 'vibe_todo_publish',
  list: 'vibe_todo_list',
}

/** 工具正文上限：任务库允许 64 KiB，但简报只投前 8 KiB；工具层收窄到 16 KiB，逼模型写清重点。 */
export const TODO_BODY_MAX_BYTES = 16 * 1024

/** 幂等键上限（与任务 externalId 上限 200 一起校验）。 */
export const TODO_DEDUPE_KEY_MAX = 80

/** 列表上限。 */
export const TODO_LIST_LIMIT_MAX = 20
export const TODO_LIST_LIMIT_DEFAULT = 10

/** 发布待办写入的任务来源标识。 */
export const TODO_TASK_SOURCE = 'agent'

const DEDUPE_KEY_PATTERN = /^[A-Za-z0-9._/-]+$/

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null
}

function asString(value) {
  return typeof value === 'string' ? value : ''
}

function invalid(message) {
  return modelError('INVALID_INPUT', message)
}

/**
 * 发布工具入参。
 * @param {unknown} raw
 * @returns {{ target: string, title: string, body: string, priority: string, labels: string[], dedupeKey: string | null }}
 */
export function normalizePublishArgs(raw) {
  const record = asRecord(raw)
  if (record === null) throw invalid('参数必须是 JSON 对象。')
  const targetRaw = record.target
  if (targetRaw !== undefined && targetRaw !== null && typeof targetRaw !== 'string') {
    throw invalid('target 必须是字符串（关联项目 id）。')
  }
  const target = typeof targetRaw === 'string' ? targetRaw.trim() : ''
  const title = normalizeTitle(record.title)
  const body = normalizeBody(record.body)
  if (body.trim() === '') throw invalid('正文（body）不能为空；请写清背景、要改什么与验收标准。')
  if (Buffer.byteLength(body, 'utf8') > TODO_BODY_MAX_BYTES) {
    throw invalid('正文（body）不能超过 ' + String(TODO_BODY_MAX_BYTES) + ' 字节；把细节留给对方仓库的提案 / 文档。')
  }
  const priority = normalizePriority(record.priority, 'medium')
  const labels = normalizeLabels(record.labels)
  let dedupeKey = null
  if (record.dedupeKey !== undefined && record.dedupeKey !== null) {
    if (typeof record.dedupeKey !== 'string') throw invalid('dedupeKey 必须是字符串。')
    const text = record.dedupeKey.trim()
    if (text !== '') {
      if (text.length > TODO_DEDUPE_KEY_MAX) {
        throw invalid('dedupeKey 不能超过 ' + String(TODO_DEDUPE_KEY_MAX) + ' 个字符。')
      }
      if (!DEDUPE_KEY_PATTERN.test(text)) {
        throw invalid('dedupeKey 只能包含字母、数字、点、下划线、连字符、斜杠。')
      }
      dedupeKey = text
    }
  }
  return { target, title, body, priority, labels, dedupeKey }
}

/**
 * 查询工具入参。
 * @param {unknown} raw
 * @returns {{ target: string, status: string, limit: number }}
 */
export function normalizeListArgs(raw) {
  const record = raw === undefined || raw === null ? {} : asRecord(raw)
  if (record === null) throw invalid('参数必须是 JSON 对象。')
  const targetRaw = record.target
  if (targetRaw !== undefined && targetRaw !== null && typeof targetRaw !== 'string') {
    throw invalid('target 必须是字符串（关联项目 id）。')
  }
  const target = typeof targetRaw === 'string' ? targetRaw.trim() : ''
  const statusRaw = record.status
  if (statusRaw !== undefined && statusRaw !== null && statusRaw !== '' && !STATUS_GROUPS.includes(statusRaw)) {
    throw invalid('status 只能是：' + STATUS_GROUPS.join(' / ') + '。')
  }
  const status = typeof statusRaw === 'string' ? statusRaw : ''
  let limit = TODO_LIST_LIMIT_DEFAULT
  if (record.limit !== undefined && record.limit !== null) {
    if (!Number.isInteger(record.limit) || record.limit < 1) throw invalid('limit 必须是正整数。')
    limit = Math.min(TODO_LIST_LIMIT_MAX, record.limit)
  }
  return { target, status, limit }
}

/** 可读的关联目标清单（错误信息与工具回执共用）。 */
export function relatedSummaryOf(related) {
  const items = Array.isArray(related) ? related : []
  if (items.length === 0) return '（未声明关联项目）'
  return items.map((item) => {
    const id = asString(item.id)
    const label = asString(item.label) || asString(item.displayName)
    const suffix = item.ok === true ? '' : '（不可用：' + (asString(item.error) || '未知原因') + '）'
    return (id === '' ? asString(item.path) : id) + (label === '' ? '' : '（' + label + '）') + suffix
  }).join('、')
}

/**
 * 从 `related` 里选目标：必须健康、必须是当前项目的关联项目。
 * @param {string} target 声明的目标 id（空串 = 自动选唯一的健康目标）
 * @param {Array<Record<string, any>>} related
 * @returns {Record<string, any>}
 */
export function selectTarget(target, related) {
  const items = Array.isArray(related) ? related : []
  const wanted = asString(target).trim()
  if (wanted !== '') {
    const hit = items.find((item) => asString(item.id) === wanted)
    if (hit === undefined) {
      throw modelError('TODO_TARGET_UNKNOWN', '目标项目「' + wanted + '」不在当前项目的关联项目里。可用的关联项目：' + relatedSummaryOf(items) + '。')
    }
    if (hit.ok !== true) {
      throw modelError('TODO_TARGET_UNHEALTHY', '目标项目「' + wanted + '」不可用：' + (asString(hit.error) || '未知原因') + '。')
    }
    return hit
  }
  const healthy = items.filter((item) => item.ok === true)
  if (healthy.length === 1) return healthy[0]
  if (healthy.length > 1) {
    throw modelError('TODO_TARGET_REQUIRED', '当前项目有多个可用的关联项目，请用 target 指定一个：' + relatedSummaryOf(healthy) + '。')
  }
  if (items.length > 0) {
    throw modelError('TODO_NO_HEALTHY_RELATED', '当前项目的关联项目都不可用：' + relatedSummaryOf(items) + '。')
  }
  throw modelError('TODO_NO_RELATED', '当前项目还没有声明关联项目。请在 vibe-studio.json 里加 "related": [{ "path": "../目标项目" }]，再用 target 指定或省略。')
}

/**
 * 幂等键：同一来源项目 + 目标项目 + dedupeKey 只建一张任务。
 * 没有 dedupeKey 时用随机 uuid（等价于不去重），但仍满足任务库「外部来源必须有 externalId」。
 * @param {{ sourceProjectId: string, targetProjectId: string, dedupeKey: string | null }} input
 */
export function externalIdOf(input) {
  const sourceProjectId = asString(input?.sourceProjectId).trim()
  const targetProjectId = asString(input?.targetProjectId).trim()
  const dedupeKey = input?.dedupeKey === null || input?.dedupeKey === undefined
    ? ''
    : asString(input.dedupeKey).trim()
  if (sourceProjectId === '' || targetProjectId === '') throw invalid('发布待办缺少来源 / 目标项目。')
  const suffix = dedupeKey === '' ? randomUUID() : dedupeKey
  const externalId = 'todo:' + sourceProjectId + ':' + targetProjectId + ':' + suffix
  if (externalId.length > 200) {
    throw invalid('dedupeKey 太长，拼出的幂等键超过 200 个字符；请缩短 dedupeKey。')
  }
  return externalId
}

/**
 * 任务创建入参（交给 tasks operations.create；字段校验仍在那里再走一遍）。
 * @param {{ title: string, body: string, priority: string, labels: string[], target: Record<string, any>, sourceProject: { id: string, path: string }, sessionId: string, externalId: string, tool: string }} input
 */
export function publishCreateInputOf(input) {
  return {
    title: input.title,
    body: input.body,
    priority: input.priority,
    labels: input.labels,
    statusGroup: 'ready',
    projectPath: input.target.path,
    source: TODO_TASK_SOURCE,
    externalId: input.externalId,
    origin: {
      kind: 'agent',
      sourceProjectId: input.sourceProject.id,
      sourceProjectPath: input.sourceProject.path,
      ...(input.sessionId === '' ? {} : { sourceSessionId: input.sessionId }),
      tool: input.tool,
    },
  }
}

/**
 * 过滤「本项目发布过的待办」。
 * @param {Array<Record<string, any>>} tasks 任务库全量
 * @param {{ sourceProjectId: string, sourceProjectPath?: string, targetPath?: string, status?: string, limit?: number, related?: Array<Record<string, any>> }} options
 */
export function publishedTasksOf(tasks, options) {
  const sourceProjectId = asString(options?.sourceProjectId).trim()
  const sourceProjectPath = asString(options?.sourceProjectPath).trim()
  const targetPath = asString(options?.targetPath).trim()
  const status = asString(options?.status)
  const limit = Number.isInteger(options?.limit) && options.limit > 0 ? options.limit : TODO_LIST_LIMIT_DEFAULT
  const related = Array.isArray(options?.related) ? options.related : []
  const byPath = new Map()
  for (const item of related) {
    if (item !== null && typeof item === 'object' && typeof item.path === 'string') byPath.set(item.path, item)
  }
  const matched = []
  for (const task of Array.isArray(tasks) ? tasks : []) {
    if (task === null || typeof task !== 'object') continue
    if (task.deletedAt !== null && task.deletedAt !== undefined) continue
    const origin = asRecord(task.origin)
    if (origin === null || origin.kind !== 'agent' || asString(origin.sourceProjectId) !== sourceProjectId) continue
    if (sourceProjectPath !== '' && asString(origin.sourceProjectPath) !== sourceProjectPath) continue
    if (targetPath !== '' && asString(task.projectPath) !== targetPath) continue
    if (status !== '' && asString(task.statusGroup) !== status) continue
    const target = byPath.get(asString(task.projectPath))
    const sessionIds = Array.isArray(task.sessionIds) ? task.sessionIds.filter((id) => typeof id === 'string' && id !== '') : []
    matched.push({
      taskId: asString(task.id),
      title: asString(task.title),
      statusGroup: asString(task.statusGroup),
      targetProjectId: target === undefined ? '' : asString(target.id),
      targetProjectLabel: target === undefined ? '' : (asString(target.label) || asString(target.displayName)),
      targetProjectPath: asString(task.projectPath),
      sessionId: sessionIds.length === 0 ? '' : sessionIds[sessionIds.length - 1],
      updatedAt: asString(task.updatedAt),
      createdAt: asString(task.createdAt),
    })
  }
  matched.sort((left, right) => {
    if (right.updatedAt !== left.updatedAt) return right.updatedAt.localeCompare(left.updatedAt)
    return left.taskId.localeCompare(right.taskId)
  })
  return matched.slice(0, limit)
}

/** 发布回执的可读文本。 */
export function renderPublishText(value) {
  const target = asString(value?.target?.label) || asString(value?.target?.id) || '目标项目'
  const title = asString(value?.title)
  const taskId = asString(value?.taskId)
  const lines = [
    '已向「' + target + '」发布待办：' + title + '（taskId: ' + taskId + '）。',
    value?.created === false ? '这是重复发布：命中 dedupeKey，返回既有任务。' : '',
    value?.statusGroup === 'ready' ? '状态：就绪，等待自动派单。' : '状态：' + asString(value?.statusGroup) + '。',
    value?.queued === true
      ? '自动派单已开启：调度器会在目标项目里开会话并投递简报；之后用 ' + TODO_TOOL_NAMES.list + ' 回查 sessionId。'
      : '自动派单未开启或已暂停：任务先停在就绪，恢复派单后再开目标项目会话。',
  ]
  return lines.filter((line) => line !== '').join('\n')
}

/** 列表回执的可读文本。 */
export function renderListText(value) {
  const tasks = Array.isArray(value?.tasks) ? value.tasks : []
  if (tasks.length === 0) return '本项目还没有通过工具发布过待办（或没有匹配当前筛选的任务）。'
  const lines = ['本项目发布过的待办（' + String(tasks.length) + ' 条）：']
  for (const task of tasks) {
    const target = asString(task.targetProjectLabel) || asString(task.targetProjectId) || asString(task.targetProjectPath)
    lines.push('- ' + asString(task.title) + '（' + asString(task.taskId) + '）→ ' + target + ' · ' + asString(task.statusGroup)
      + (asString(task.sessionId) === '' ? '' : ' · 会话 ' + task.sessionId))
  }
  return lines.join('\n')
}

/** 参数 schema 用到的稳定枚举（避免工具定义里再抄一份）。 */
export const TODO_PRIORITY_VALUES = [...PRIORITIES]
