/**
 * dsh-vibe-studio — 工作台聚合（host Model，R-70 / 提案 0066）
 *
 * 纯函数：项目清单 + 全量任务 + 会话摘要 → 工作台主页读面（跨项目待办 / 正在运行的会话）。
 * 不读文件、不发请求、不判断项目是否被管理（调用方给的清单已是被管理项目）。
 *
 * 口径只在这里（INV-1）：
 *  - 待办 = 任务库按 `statusGroup` 分组（与 R-35 同源），条目带项目归属与项目名；
 *  - 「会话属于项目」= cwd 等于项目根，或在项目根之下（`/`/`\\` 前缀，防 `/a/bc` 误判成 `/a/b`）；
 *  - 只收 running 的会话；排序按最近活动倒序；
 *  - R-79 起会话行带展示事实：`title`（宿主 session-title 投影）、`status`（等待用户确认 = warning，
 *    其余 = ongoing）、`progress`（官方 timeline 投影按权重算出的分段进度，没有时间线 = null）。
 *
 * 上限：每组 30 条 / 会话 50 条，超出记 `hidden` 计数交给视图提示，不静默丢。
 */
import { timelineProgressOf } from './session-progress.js'

/** 每组待办上限（与项目页 backlog 20 分开：主页是跨项目视图，容得下多一点）。 */
export const WORKBENCH_TODO_LIMIT = 30

/** 会话条数上限。 */
export const WORKBENCH_SESSION_LIMIT = 50

/** 任务库状态组（视图按这个顺序铺：先「待办 / 待复核 / 就绪」，其余折叠）。 */
export const WORKBENCH_GROUPS = ['backlog', 'review', 'ready', 'in_progress', 'done', 'cancelled']

function asString(value) {
  return typeof value === 'string' ? value : ''
}

/** 路径尾段（项目展示名兜底；不做文件系统访问）。 */
function baseNameOf(value) {
  const text = asString(value).replace(/[\\/]+$/, '')
  const index = Math.max(text.lastIndexOf('/'), text.lastIndexOf('\\'))
  return index >= 0 ? text.slice(index + 1) : text
}

/** 项目展示名：显示名 → 目录名 → 路径尾段（与卡片命名同口径）。 */
export function projectLabelOf(project) {
  if (project === null || typeof project !== 'object') return ''
  const displayName = asString(project.displayName).trim()
  if (displayName !== '') return displayName
  const dirName = asString(project.dirName).trim()
  if (dirName !== '') return dirName
  return baseNameOf(project.path)
}

/** 会话 cwd 是否落在项目根下（等于根，或以「根 + 分隔符」开头）。 */
function belongsTo(root, cwd) {
  if (root === '' || cwd === '') return false
  if (cwd === root) return true
  return cwd.startsWith(root + '/') || cwd.startsWith(root + '\\')
}

/**
 * 会话 cwd → 归属项目；归不上返回 null。
 * 项目清单顺序即优先级：先命中者胜（扫描目录在前、最近项目在后）。
 * @param {string} cwd
 * @param {Array<Record<string, any>>} projects
 * @returns {Record<string, any> | null}
 */
export function projectOfCwd(cwd, projects) {
  const target = asString(cwd).replace(/[\\/]+$/, '')
  if (target === '') return null
  for (const project of Array.isArray(projects) ? projects : []) {
    if (project === null || typeof project !== 'object') continue
    const root = asString(project.path).replace(/[\\/]+$/, '')
    if (belongsTo(root, target)) return project
  }
  return null
}

/** 待办条目：只收非删除、id 合法的任务；标题缺失退回 id。 */
function todoEntryOf(task, project) {
  if (task === null || typeof task !== 'object') return null
  if (task.deletedAt !== null && task.deletedAt !== undefined) return null
  const id = asString(task.id).trim()
  if (id === '') return null
  const statusGroup = asString(task.statusGroup)
  if (!WORKBENCH_GROUPS.includes(statusGroup)) return null
  const projectPath = asString(task.projectPath).trim()
  return {
    id: 'task:' + id,
    kind: 'task',
    taskId: id,
    title: asString(task.title).trim() === '' ? id : asString(task.title).trim(),
    statusGroup,
    // R-36：写入时的乐观并发凭证；读不到按 0，视图据此禁用动作。
    revision: typeof task.revision === 'number' && Number.isFinite(task.revision) && task.revision > 0
      ? Math.floor(task.revision)
      : 0,
    projectPath,
    // 没关联项目 / 项目已不在清单里时给空串，视图显示「未分配」。
    projectName: project === null ? '' : projectLabelOf(project),
    updatedAt: asString(task.updatedAt),
  }
}

/** 按最近活动倒序；同一时间按 id 稳定排序。 */
function byRecent(left, right) {
  if (right.updatedAt !== left.updatedAt) return right.updatedAt.localeCompare(left.updatedAt)
  return left.id.localeCompare(right.id)
}

/**
 * 组装工作台主页读面。
 * @param {{ projects?: Array<Record<string, any>>, taskList?: any, sessions?: Array<Record<string, any>>, todoLimit?: number, sessionLimit?: number }} [options]
 * @returns {{
 *   todos: Record<string, Array<Record<string, any>>>, counts: Record<string, number>,
 *   hidden: Record<string, number>, sessions: Array<Record<string, any>>, sessionsHidden: number
 * }}
 */
export function buildWorkbench(options = {}) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const projects = Array.isArray(settings.projects) ? settings.projects : []
  const byPath = new Map()
  for (const project of projects) {
    if (project === null || typeof project !== 'object') continue
    const path = asString(project.path)
    if (path !== '' && !byPath.has(path)) byPath.set(path, project)
  }
  const groups = {}
  for (const key of WORKBENCH_GROUPS) groups[key] = []
  for (const task of Array.isArray(settings.taskList) ? settings.taskList : []) {
    const projectPath = asString(task?.projectPath).trim()
    const entry = todoEntryOf(task, projectPath === '' ? null : (byPath.get(projectPath) ?? null))
    if (entry !== null) groups[entry.statusGroup].push(entry)
  }
  const todoLimit = Number.isInteger(settings.todoLimit) && settings.todoLimit > 0 ? settings.todoLimit : WORKBENCH_TODO_LIMIT
  const todos = {}
  const counts = {}
  const hidden = {}
  for (const key of WORKBENCH_GROUPS) {
    const sorted = groups[key].slice().sort(byRecent)
    counts[key] = sorted.length
    todos[key] = sorted.slice(0, todoLimit)
    hidden[key] = Math.max(0, sorted.length - todoLimit)
  }
  const sessionLimit = Number.isInteger(settings.sessionLimit) && settings.sessionLimit > 0
    ? settings.sessionLimit
    : WORKBENCH_SESSION_LIMIT
  const sessions = []
  for (const session of Array.isArray(settings.sessions) ? settings.sessions : []) {
    if (session === null || typeof session !== 'object') continue
    if (session.running !== true) continue
    const sessionId = asString(session.sessionId).trim()
    if (sessionId === '') continue
    const project = projectOfCwd(session.cwd, projects)
    if (project === null) continue
    // R-79：只有 running 会话会进这一块；有等待用户确认的输入就从 ongoing 变 warning。
    const pendingInput = Array.isArray(session.pendingInput)
      ? session.pendingInput.filter((kind) => asString(kind) !== '')
      : []
    sessions.push({
      sessionId,
      title: asString(session.title).trim(),
      cwd: asString(session.cwd),
      updatedAt: typeof session.updatedAt === 'number' && Number.isFinite(session.updatedAt) && session.updatedAt > 0
        ? session.updatedAt
        : 0,
      status: pendingInput.length > 0 ? 'warning' : 'ongoing',
      pendingInput,
      // 官方 timeline 投影只在装了该插件时有值；没有 = null（视图不画进度条）。
      progress: timelineProgressOf(session.timeline),
      projectPath: asString(project.path),
      projectName: projectLabelOf(project),
    })
  }
  sessions.sort((left, right) => right.updatedAt - left.updatedAt || left.sessionId.localeCompare(right.sessionId))
  return {
    todos,
    counts,
    hidden,
    sessions: sessions.slice(0, sessionLimit),
    sessionsHidden: Math.max(0, sessions.length - sessionLimit),
  }
}
