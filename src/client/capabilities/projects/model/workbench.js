/**
 * dsh-vibe-studio — client Model：工作台主页读面（只读，R-70 / 提案 0066）
 *
 * 数据只经 `GET /projects/workbench`（INV-2）。归一化是防御式的：坏条目跳过，不让一条坏数据拖垮整页；
 * 分组 / 归属 / 排序口径全部在 host（INV-1），这里只把读面字段翻成视图要的形状，**不重算语义**。
 */

/** 任务状态组（与 host `model/workbench.js` 同序；cancelled 不展示，只计数）。 */
const WORKBENCH_GROUPS = ['backlog', 'review', 'ready', 'in_progress', 'done', 'cancelled']

/** 数值兜底：只收非负整数，坏值按 0（视图据此禁用动作 / 不显示时间）。 */
function workbenchCountOf(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0
}

/** 0–1 的比例兜底：0 是合法值（刚开始），坏值返回 null 让调用方决定退路。 */
function workbenchFractionOf(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  return value < 0 ? 0 : value > 1 ? 1 : value
}

/** 会话状态点（与 DSH 官方 StateDot 同名；host 目前给 ongoing / warning）。 */
const WORKBENCH_SESSION_STATUSES = ['ongoing', 'warning', 'done', 'error', 'idle']

/** 状态兜底：缺字段 / 坏值按运行中（工作台这块只收 running 会话）。 */
function workbenchStatusOf(value) {
  const status = asString(value)
  return WORKBENCH_SESSION_STATUSES.includes(status) ? status : 'ongoing'
}

/**
 * 时间线进度归一（R-80）：`{ value, status, parts, done, total, title }`。
 * host 已经按官方权重算好；这里只做夹取 / 缺段兜底，不重算口径（INV-1）。
 */
function normalizeWorkbenchProgress(raw) {
  const entry = asRecord(raw)
  if (entry === null || entry === undefined) return null
  const value = workbenchFractionOf(entry.value)
  if (value === null) return null
  const rawParts = asRecord(entry.parts)
  const parts = rawParts === null || rawParts === undefined
    ? null
    : {
      done: workbenchFractionOf(rawParts.done) ?? 0,
      active: workbenchFractionOf(rawParts.active) ?? 0,
      pending: workbenchFractionOf(rawParts.pending) ?? 0,
      blocked: workbenchFractionOf(rawParts.blocked) ?? 0,
    }
  return {
    value,
    status: asString(entry.status) === '' ? 'pending' : asString(entry.status),
    parts,
    done: workbenchCountOf(entry.done),
    total: workbenchCountOf(entry.total),
    title: asString(entry.title).trim(),
  }
}

/** 待办条目归一：taskId / 标题 / revision / 项目归属。 */
function normalizeWorkbenchTodo(raw, group) {
  const entry = asRecord(raw)
  if (entry === null) return null
  const taskId = asString(entry.taskId).trim()
  if (taskId === '') return null
  return {
    taskId,
    title: asString(entry.title).trim() === '' ? taskId : asString(entry.title).trim(),
    statusGroup: group,
    revision: workbenchCountOf(entry.revision),
    projectPath: asString(entry.projectPath),
    projectName: asString(entry.projectName),
    updatedAt: asString(entry.updatedAt),
  }
}

/** 会话条目归一：只信任 sessionId；R-80 起带上标题 / 状态 / 时间线进度。 */
function normalizeWorkbenchSession(raw) {
  const entry = asRecord(raw)
  if (entry === null || entry === undefined) return null
  const sessionId = asString(entry.sessionId).trim()
  if (sessionId === '') return null
  return {
    sessionId,
    title: asString(entry.title).trim(),
    cwd: asString(entry.cwd),
    // host 只给 running 会话；状态点沿用 DSH 官方语义（等待确认 = warning）。
    status: workbenchStatusOf(entry.status),
    pendingInput: Array.isArray(entry.pendingInput)
      ? entry.pendingInput.filter((kind) => asString(kind) !== '')
      : [],
    progress: normalizeWorkbenchProgress(entry.progress),
    projectPath: asString(entry.projectPath),
    projectName: asString(entry.projectName),
    updatedAt: typeof entry.updatedAt === 'number' && Number.isFinite(entry.updatedAt) ? entry.updatedAt : 0,
  }
}

/**
 * 归一化读面。项目清单部分复用 `normalizeProjects`（同一份字段口径），
 * 额外带上 todos / counts / hidden / sessions 与两段错误说明。
 * @param {unknown} payload
 */
function normalizeWorkbench(payload) {
  const listed = normalizeProjects(payload)
  const record = asRecord(payload) ?? {}
  const rawTodos = asRecord(record.todos) ?? {}
  const rawCounts = asRecord(record.counts) ?? {}
  const rawHidden = asRecord(record.hidden) ?? {}
  const todos = {}
  const counts = {}
  const hidden = {}
  for (const group of WORKBENCH_GROUPS) {
    const items = []
    for (const raw of Array.isArray(rawTodos[group]) ? rawTodos[group] : []) {
      const entry = normalizeWorkbenchTodo(raw, group)
      if (entry !== null) items.push(entry)
    }
    todos[group] = items
    counts[group] = workbenchCountOf(rawCounts[group])
    hidden[group] = workbenchCountOf(rawHidden[group])
  }
  const sessions = []
  for (const raw of Array.isArray(record.sessions) ? record.sessions : []) {
    const entry = normalizeWorkbenchSession(raw)
    if (entry !== null) sessions.push(entry)
  }
  return {
    ...listed,
    todos,
    counts,
    hidden,
    sessions,
    sessionsHidden: workbenchCountOf(record.sessionsHidden),
    todosError: asString(record.todosError),
    sessionsError: asString(record.sessionsError),
    // R-106（提案 0104）：配置会话读面（未配置 = null；坏声明 = 空 + 说明）。
    configSession: normalizeConfigSession(record.configSession),
    configSessionError: asString(record.configSessionError),
  }
}

/** 配置会话读面归一（R-106）：只信任 label / cwd；cwd 缺失按未配置处理。 */
function normalizeConfigSession(raw) {
  const entry = asRecord(raw)
  if (entry === undefined || entry === null) return null
  const cwd = asString(entry.cwd).trim()
  if (cwd === '') return null
  const label = asString(entry.label).trim()
  return {
    label: label === '' ? '配置会话' : label,
    cwd,
    available: entry.available === true,
    reason: asString(entry.reason),
  }
}

/** 读工作台读面（只读；INV-5）。 */
async function fetchWorkbench(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const value = await requestEnvelope('/projects/workbench', {
    method: 'GET',
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '读取工作台失败。',
  })
  return normalizeWorkbench(value)
}

/** 相对时间（最近活动）：只在有合法时间戳时给文案，读不到给空串（不猜）。 */
function workbenchRelativeText(updatedAt) {
  if (typeof updatedAt !== 'number' || !Number.isFinite(updatedAt) || updatedAt <= 0) return ''
  const diff = Date.now() - updatedAt
  if (diff < 0) return '刚刚'
  const minutes = Math.floor(diff / 60000)
  if (minutes < 1) return '刚刚'
  if (minutes < 60) return String(minutes) + ' 分钟前'
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return String(hours) + ' 小时前'
  return String(Math.floor(hours / 24)) + ' 天前'
}

/** 目录尾段（会话行标题：宿主 list 不返回会话标题，用 cwd 目录名代替）。 */
function workbenchDirNameOf(cwd) {
  const text = asString(cwd).replace(/[\\/]+$/, '')
  const index = Math.max(text.lastIndexOf('/'), text.lastIndexOf('\\'))
  return index >= 0 ? text.slice(index + 1) : text
}
