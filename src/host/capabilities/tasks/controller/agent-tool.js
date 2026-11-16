/**
 * dsh-vibe-studio — AI 发布待办工具（host Controller 层，R-88 / 提案 0086）
 *
 * 两个工具（全局注册，带 `vibe_` 前缀）：
 *  - `vibe_todo_publish`：把子任务发布到当前项目的一个**已声明关联项目**，写本机任务库并置「就绪」；
 *  - `vibe_todo_list`：回查本项目发布过的待办与派单状态。
 *
 * 边界：
 *  - 只写插件自有任务库（`tasks.operations.create`），**不写项目目录**；派单由现有调度器执行；
 *  - 目标必须来自当前项目 `related` 的健康条目（projects/model/related.js 解析）；
 *  - 只在「会话 cwd 落在被管理项目里」时可见（`ctx.tools.register(def, { when })`），
 *    非项目会话 / 缺 workingDirectory 时不可见（INV-3）；
 *  - 参数校验在 model/todo-publish.js；本文件只做上下文解析、调 operation、拼回执。
 */
import { modelError } from '../../../kernel/errors.js'
import { agentCwdOf } from '../../../kernel/session.js'
import {
  TODO_BODY_MAX_BYTES,
  TODO_DEDUPE_KEY_MAX,
  TODO_LIST_LIMIT_DEFAULT,
  TODO_LIST_LIMIT_MAX,
  TODO_PRIORITY_VALUES,
  TODO_TOOL_NAMES,
  externalIdOf,
  normalizeListArgs,
  normalizePublishArgs,
  publishCreateInputOf,
  publishedTasksOf,
  renderListText,
  renderPublishText,
  selectTarget,
} from '../model/todo-publish.js'

/** 上下文缓存时间：`when` 每个模型步都会评估，避免每步都读 manifest。 */
const CONTEXT_TTL_MS = 10000

/** 缓存条目上限（进程内；超了整表清空，避免长会话累积）。 */
const CONTEXT_CACHE_MAX = 50

const DISPATCH_FALLBACK = { enabled: true, paused: false, running: 0, limit: 1 }

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null
}

function asString(value) {
  return typeof value === 'string' ? value : ''
}

function messageOf(error) {
  if (error === null || error === undefined) return ''
  if (typeof error === 'object' && typeof error.message === 'string' && error.message !== '') return error.message
  return String(error)
}

/** 会话 id（Agent.session.id；旧宿主退回 header.id）。 */
function sessionIdOf(agent) {
  const session = asRecord(agent?.session) ?? {}
  const header = asRecord(session.header) ?? {}
  return asString(session.id) || asString(header.id)
}

/** 从 operations.list 的返回里取派单摘要（缺字段按「开 / 未暂停 / 0 / 1」兜底）。 */
function dispatchOf(listed) {
  const record = asRecord(listed)
  const dispatch = asRecord(record?.dispatch)
  if (dispatch === null) return { ...DISPATCH_FALLBACK }
  const running = Number.isInteger(dispatch.running) && dispatch.running >= 0 ? dispatch.running : 0
  const limit = Number.isInteger(dispatch.limit) && dispatch.limit > 0 ? dispatch.limit : 1
  return {
    enabled: dispatch.enabled !== false,
    paused: dispatch.paused === true,
    running,
    limit,
  }
}

function queuedNote(dispatch) {
  if (dispatch.enabled !== true) return '自动派单已关闭：任务停在就绪，打开派单后再开目标项目会话。'
  if (dispatch.paused === true) return '派单已暂停：任务停在就绪，恢复派单后再开目标项目会话。'
  return '自动派单已开启：调度器会在目标项目里开会话并投递简报；用 ' + TODO_TOOL_NAMES.list + ' 回查 sessionId。'
}

/**
 * @param {{
 *   operations: any,
 *   projectContextOf: (cwd: string) => Promise<any>,
 *   workingDirectoryOf: () => any,
 *   warn?: (message: string, error?: unknown) => void
 * }} deps
 * @returns {Array<{ definition: any, options: { when: Function } }>}
 */
export function createTodoTools(deps) {
  const record = asRecord(deps) ?? {}
  const operations = asRecord(record.operations)
  const projectContextOf = record.projectContextOf
  const workingDirectoryOf = record.workingDirectoryOf
  const warn = typeof record.warn === 'function' ? record.warn : () => {}
  if (operations === null || typeof operations.create !== 'function' || typeof operations.list !== 'function') return []
  if (typeof projectContextOf !== 'function') return []

  /** cwd → { at, value }（`when` 用；execute 总是 fresh，避免缓存挡住刚补的 related）。 */
  const contextCache = new Map()

  async function contextFor(agent, signal, fresh) {
    const cwd = await agentCwdOf(agent, workingDirectoryOf, signal)
    if (cwd === '') {
      return { ok: false, code: 'TODO_NOT_IN_PROJECT', message: '当前会话没有工作目录；无法定位项目。' }
    }
    if (fresh !== true) {
      const hit = contextCache.get(cwd)
      if (hit !== undefined && Date.now() - hit.at < CONTEXT_TTL_MS) return hit.value
    }
    let value
    try {
      value = await projectContextOf(cwd)
    } catch (error) {
      warn('解析项目 / 关联项目失败', error)
      value = {
        ok: false,
        code: 'TODO_PROJECT_INVALID',
        message: '解析项目 / 关联项目失败：' + messageOf(error),
      }
    }
    if (contextCache.size >= CONTEXT_CACHE_MAX) contextCache.clear()
    contextCache.set(cwd, { at: Date.now(), value })
    return value
  }

  /** 可见性条件：只让被管理项目的会话看到这套工具。异常一律 false（不拖垮模型步）。 */
  async function when(context) {
    try {
      const agent = asRecord(context)?.agent
      const signal = asRecord(context)?.signal
      const resolved = await contextFor(agent, signal, false)
      return resolved !== null && typeof resolved === 'object' && resolved.ok === true
    } catch {
      return false
    }
  }

  async function executePublish(rawArgs, exec) {
    if (typeof exec?.signal?.throwIfAborted === 'function') exec.signal.throwIfAborted()
    const context = await contextFor(exec?.agent, exec?.signal, true)
    if (context.ok !== true) throw modelError(context.code, context.message)
    const args = normalizePublishArgs(rawArgs)
    const target = selectTarget(args.target, context.related)
    const externalId = externalIdOf({
      sourceProjectId: context.project.id,
      targetProjectId: target.id,
      dedupeKey: args.dedupeKey,
    })
    const created = await operations.create(publishCreateInputOf({
      title: args.title,
      body: args.body,
      priority: args.priority,
      labels: args.labels,
      target,
      sourceProject: context.project,
      sessionId: sessionIdOf(exec?.agent),
      externalId,
      tool: TODO_TOOL_NAMES.publish,
    }))
    // 任务已写入；派单摘要读失败只降级成本地兜底，不让工具回执变成失败（避免模型重试）。
    let dispatch = { ...DISPATCH_FALLBACK }
    try {
      dispatch = dispatchOf(await operations.list({}))
    } catch (error) {
      warn('读取派单摘要失败（按兜底值返回发布回执）', error)
    }
    const task = asRecord(created?.task) ?? {}
    const sessionIds = Array.isArray(task.sessionIds) ? task.sessionIds : []
    const queued = dispatch.enabled === true && dispatch.paused !== true && sessionIds.length === 0
    return {
      taskId: asString(task.id),
      title: asString(task.title),
      created: created?.created !== false,
      target: {
        id: asString(target.id),
        label: asString(target.label) || asString(target.displayName) || asString(target.id),
        path: asString(target.path),
      },
      statusGroup: asString(task.statusGroup),
      queued,
      dispatch,
      note: queuedNote(dispatch),
    }
  }

  async function executeList(rawArgs, exec) {
    if (typeof exec?.signal?.throwIfAborted === 'function') exec.signal.throwIfAborted()
    const context = await contextFor(exec?.agent, exec?.signal, true)
    if (context.ok !== true) throw modelError(context.code, context.message)
    const args = normalizeListArgs(rawArgs)
    let targetPath = ''
    if (args.target !== '') {
      const target = selectTarget(args.target, context.related)
      targetPath = asString(target.path)
    }
    const listed = await operations.list({})
    const dispatch = dispatchOf(listed)
    const tasks = publishedTasksOf(listed?.tasks, {
      sourceProjectId: context.project.id,
      sourceProjectPath: context.project.path,
      targetPath,
      status: args.status,
      limit: args.limit,
      related: context.related,
    })
    return {
      tasks,
      dispatch,
      note: queuedNote(dispatch),
    }
  }

  const publishDefinition = {
    name: TODO_TOOL_NAMES.publish,
    description: '把一条待办发布到当前项目的关联项目（跨项目转交）。只写本机任务库，默认进「就绪」并由现有自动派单在目标项目里开会话；'
      + '目标必须在当前项目 vibe-studio.json 的 related 里声明且已被管理。'
      + '正文写清背景 / 要改什么 / 验收标准；对方会话会收到这条简报。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        target: {
          type: 'string',
          description: '关联项目的 manifest id。当前项目只有一个可用关联项目时可省略；多个时必须指定。',
        },
        title: {
          type: 'string',
          description: '一句话说明要做什么，最长 200 字符。',
        },
        body: {
          type: 'string',
          description: '任务正文：背景、要改什么、验收标准、约束；最长 ' + String(TODO_BODY_MAX_BYTES) + ' 字节。',
        },
        priority: {
          type: 'string',
          enum: TODO_PRIORITY_VALUES,
          description: '优先级，默认 medium。',
        },
        labels: {
          type: 'array',
          items: { type: 'string' },
          description: '可选标签，最多 20 个，每个最长 32 字符。',
        },
        dedupeKey: {
          type: 'string',
          description: '可选幂等键（字母 / 数字 / 点 / 下划线 / 连字符 / 斜杠，最长 ' + String(TODO_DEDUPE_KEY_MAX) + ' 字符）；同来源 + 同目标 + 同键只建一张。',
        },
      },
      required: ['title', 'body'],
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          taskId: { type: 'string' },
          title: { type: 'string' },
          created: { type: 'boolean', description: 'false = 命中 dedupeKey，返回既有任务。' },
          target: {
            type: 'object',
            additionalProperties: false,
            properties: {
              id: { type: 'string' },
              label: { type: 'string' },
              path: { type: 'string' },
            },
            required: ['id', 'label', 'path'],
          },
          statusGroup: { type: 'string' },
          queued: { type: 'boolean', description: '已进就绪且自动派单开、未暂停。' },
          dispatch: {
            type: 'object',
            additionalProperties: false,
            properties: {
              enabled: { type: 'boolean' },
              paused: { type: 'boolean' },
              running: { type: 'number' },
              limit: { type: 'number' },
            },
            required: ['enabled', 'paused', 'running', 'limit'],
          },
          note: { type: 'string' },
        },
        required: ['taskId', 'title', 'created', 'target', 'statusGroup', 'queued', 'dispatch', 'note'],
      },
      render(args, value) {
        return [{ type: 'text', text: renderPublishText(value) }]
      },
    },
    async execute(rawArgs, exec) {
      return executePublish(rawArgs, exec)
    },
  }

  const listDefinition = {
    name: TODO_TOOL_NAMES.list,
    description: '回查本项目通过 ' + TODO_TOOL_NAMES.publish + ' 发布过的待办（按来源项目过滤），用于确认是否已派单 / 在哪个会话 / 完成没有。'
      + '只读；不返回其他项目或人工创建的任务。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        target: { type: 'string', description: '只看某个关联项目（manifest id）；省略则看本项目发布到所有关联项目的待办。' },
        status: { type: 'string', description: '按状态组过滤：backlog / ready / in_progress / review / done / cancelled。' },
        limit: { type: 'integer', minimum: 1, maximum: TODO_LIST_LIMIT_MAX, description: '最多返回几条，默认 ' + String(TODO_LIST_LIMIT_DEFAULT) + '，上限 ' + String(TODO_LIST_LIMIT_MAX) + '。' },
      },
      required: [],
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          tasks: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                taskId: { type: 'string' },
                title: { type: 'string' },
                statusGroup: { type: 'string' },
                targetProjectId: { type: 'string' },
                targetProjectLabel: { type: 'string' },
                targetProjectPath: { type: 'string' },
                sessionId: { type: 'string' },
                updatedAt: { type: 'string' },
                createdAt: { type: 'string' },
              },
              required: ['taskId', 'title', 'statusGroup', 'targetProjectId', 'targetProjectLabel', 'targetProjectPath', 'sessionId', 'updatedAt', 'createdAt'],
            },
          },
          dispatch: {
            type: 'object',
            additionalProperties: false,
            properties: {
              enabled: { type: 'boolean' },
              paused: { type: 'boolean' },
              running: { type: 'number' },
              limit: { type: 'number' },
            },
            required: ['enabled', 'paused', 'running', 'limit'],
          },
          note: { type: 'string' },
        },
        required: ['tasks', 'dispatch', 'note'],
      },
      render(args, value) {
        return [{ type: 'text', text: renderListText(value) }]
      },
    },
    async execute(rawArgs, exec) {
      return executeList(rawArgs, exec)
    },
  }

  // 注册失败只 warn（工具缺服务 / 重名都不影响 boot）。
  return [
    { definition: publishDefinition, options: { when } },
    { definition: listDefinition, options: { when } },
  ]
}
