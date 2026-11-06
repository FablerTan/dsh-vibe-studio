/**
 * dsh-vibe-studio — client Model：项目工作台的状态库与待办（R-28）
 *
 * 数据来自 host 的只读 `GET /projects/item`（status / statusError / todos / todosError）；
 * 这里只做**展示口径**：健康度徽标、相对时间、新鲜度提示、待办文案。
 * 待办口径（哪些算待办、排序）由 host `model/todos.js` 一处算好，本文件**不重算**（INV-1）。
 * v0.28.0（R-36）：待办条目带 `revision`（写入用）；行内编辑只做标题 / 正文的草稿与补丁
 * （只判「有没有填 / 有没有改」，长度与枚举仍由 host 判定）。
 */

/** 健康度 -> 徽标文案与色调（未知值不猜语义）。 */
const STATUS_HEALTH_META = {
  ok: { label: '正常', tone: 'ok' },
  attention: { label: '需关注', tone: 'warn' },
  blocked: { label: '受阻', tone: 'warn' },
  unknown: { label: '未知', tone: 'muted' },
}

/** 超过这个天数没更新就提示「可能过期」。 */
const STATUS_STALE_DAYS = 14

function statusHealthMeta(health) {
  const meta = STATUS_HEALTH_META[asString(health)]
  return meta === undefined ? STATUS_HEALTH_META.unknown : meta
}

/** 中文条目：字符串 trim + 截断（host 已截断，这里防御二手数据）。 */
function statusLineOf(value, max) {
  const text = asString(value)
  if (text.trim() === '') return ''
  const trimmed = text.trim()
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed
}

/** 状态库归一化（host 已校验；缺字段给安全默认值，不猜业务语义）。 */
function normalizeProjectStatus(payload) {
  const record = asRecord(payload)
  if (record === undefined) return null
  const revision = typeof record.revision === 'number' && record.revision > 0 ? Math.floor(record.revision) : 0
  const next = []
  for (const item of Array.isArray(record.next) ? record.next : []) {
    const text = statusLineOf(item, 200)
    if (text !== '') next.push(text)
  }
  const risks = []
  for (const item of Array.isArray(record.risks) ? record.risks : []) {
    const entry = asRecord(item)
    if (entry === undefined) continue
    const text = statusLineOf(entry.text, 200)
    if (text === '') continue
    const level = asString(entry.level)
    risks.push({ text, level: level === 'low' || level === 'high' ? level : 'medium' })
  }
  const decisions = []
  for (const item of Array.isArray(record.decisions) ? record.decisions : []) {
    const entry = asRecord(item)
    if (entry === undefined) continue
    const text = statusLineOf(entry.text, 200)
    if (text === '') continue
    decisions.push({
      id: asString(entry.id),
      text,
      status: asString(entry.status) === 'decided' ? 'decided' : 'open',
    })
  }
  const health = asString(record.health)
  return {
    schema: typeof record.schema === 'number' ? record.schema : 0,
    revision,
    updatedAt: asString(record.updatedAt),
    stage: statusLineOf(record.stage, 60),
    health,
    healthLabel: statusHealthMeta(health).label,
    healthTone: statusHealthMeta(health).tone,
    summary: statusLineOf(record.summary, 400),
    focus: statusLineOf(record.focus, 200),
    next,
    risks,
    decisions,
  }
}

/**
 * 更新时间的相对文案（纯函数；nowMs 由调用方注入，探针可断言固定值）。
 * 解析失败给空串（工作台整块降级，不显示错的值）。
 */
function statusUpdatedText(updatedAt, nowMs) {
  const at = Date.parse(asString(updatedAt))
  if (Number.isNaN(at)) return ''
  const now = typeof nowMs === 'number' && Number.isFinite(nowMs) ? nowMs : Date.now()
  const diff = now - at
  if (diff < 60 * 1000) return '刚刚'
  const minutes = Math.floor(diff / 60000)
  if (minutes < 60) return String(minutes) + ' 分钟前'
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return String(hours) + ' 小时前'
  return String(Math.floor(hours / 24)) + ' 天前'
}

/**
 * 新鲜度提示（只做提示、不做真假判断）：
 *  - 早于项目创建时间 -> 多半没跟着项目演进；
 *  - 超过 STATUS_STALE_DAYS 天没更新 -> 可能过期。
 */
function statusStaleOf(status, manifest, nowMs) {
  if (status === null || status === undefined) return false
  const at = Date.parse(asString(status.updatedAt))
  if (Number.isNaN(at)) return false
  const created = manifest !== null && manifest !== undefined ? Date.parse(asString(manifest.createdAt)) : NaN
  if (!Number.isNaN(created) && at < created) return true
  const now = typeof nowMs === 'number' && Number.isFinite(nowMs) ? nowMs : Date.now()
  return now - at > STATUS_STALE_DAYS * 24 * 60 * 60 * 1000
}

/** 待办条目 -> 徽标 / 色调 / 去处提示（kind 与 statusGroup 都由 host 判定；v0.27.0 起只有任务）。 */
function todoMetaOf(item) {
  const kind = item !== null && typeof item === 'object' ? asString(item.kind) : ''
  if (kind === 'task') {
    const group = asString(item.statusGroup)
    if (group === 'backlog') return { label: '待办', tone: 'muted', hint: '在「任务」面板继续编辑或派单' }
    return group === 'review'
      ? { label: '待复核', tone: 'warn', hint: '在「任务」面板验收' }
      : { label: '就绪', tone: 'ok', hint: '在「任务」面板派单' }
  }
  return { label: '待办', tone: 'muted', hint: '' }
}

/** 待办条目 -> 一句话（只有任务：用标题）。 */
function todoTextOf(item) {
  if (item === null || item === undefined || typeof item !== 'object') return ''
  if (asString(item.kind) !== 'task') return ''
  return asString(item.title)
}

/**
 * 待办归一化（host 已排序；本文件只过滤坏条目、不重排）。
 * v0.27.0（R-35）：待办 = 任务库投影，只认 `kind: 'task'`；决策 / 差异不再进清单
 * （旧 host 多给的 decision / diff 条目在这里丢掉，面板不出现「待决策」行）。
 */
function normalizeProjectTodos(payload) {
  const empty = { items: [], counts: { todo: 0, review: 0, ready: 0 }, hidden: 0 }
  const record = asRecord(payload)
  if (record === undefined) return empty
  const items = []
  for (const raw of Array.isArray(record.items) ? record.items : []) {
    const entry = asRecord(raw)
    if (entry === undefined) continue
    if (asString(entry.kind) !== 'task') continue
    items.push({
      id: asString(entry.id),
      kind: 'task',
      taskId: asString(entry.taskId),
      title: asString(entry.title),
      statusGroup: asString(entry.statusGroup),
      // v0.28.0（R-36）：写入要带 revision；旧 host 没这个字段 → 0（视图据此禁用动作）。
      revision: typeof entry.revision === 'number' && Number.isFinite(entry.revision) && entry.revision > 0
        ? Math.floor(entry.revision)
        : 0,
    })
  }
  const counts = asRecord(record.counts) ?? {}
  const countOf = (key) => (typeof counts[key] === 'number' && counts[key] > 0 ? Math.floor(counts[key]) : 0)
  return {
    items,
    counts: {
      todo: countOf('todo'),
      review: countOf('review'),
      ready: countOf('ready'),
    },
    // v0.25.0（R-33）：backlog 超过上限时 host 只画前 N 条，hidden 是没画的条数（视图提示去任务面板）。
    hidden: typeof record.hidden === 'number' && record.hidden > 0 ? Math.floor(record.hidden) : 0,
  }
}

/**
 * 行内编辑草稿（v0.28.0 / R-36）：工作台只改标题 + 正文，其余字段仍去任务面板。
 * @param {any} task 单条任务（`fetchTaskItem` 的返回值）
 */
function todoDraftOf(task) {
  const record = task !== null && typeof task === 'object' ? task : {}
  return { title: asString(record.title), body: asString(record.body) }
}

/** 行内编辑必填提示（只判标题；长度等仍由 host 判定，INV-1）。 */
function todoFormIssues(draft) {
  const issues = []
  if (asString(draft !== null && typeof draft === 'object' ? draft.title : '').trim() === '') {
    issues.push({ field: 'title', message: '请填写任务标题。' })
  }
  return issues
}

/** 行内编辑补丁：只带发生变化的字段；无变化返回 null（不发空请求）。 */
function todoPatchOf(draft, task) {
  const record = task !== null && typeof task === 'object' ? task : {}
  const patch = {}
  const title = asString(draft !== null && typeof draft === 'object' ? draft.title : '').trim()
  if (title !== asString(record.title)) patch.title = title
  const body = asString(draft !== null && typeof draft === 'object' ? draft.body : '')
  if (body !== asString(record.body)) patch.body = body
  return Object.keys(patch).length === 0 ? null : patch
}

/** 这一行要不要给「转就绪」动作：就绪不用再转（同组 move 会因旧 revision 变成 409 噪音）。 */
function todoCanMoveReady(item) {
  const group = item !== null && typeof item === 'object' ? asString(item.statusGroup) : ''
  return group === 'backlog' || group === 'review'
}

/**
 * project-status 技能副本状态：'installed' / 'missing' / 'unknown'。
 *
 * 只看 host 扫描的项目技能落点（detail.skillsState.installed），**不再拿 manifest.skills 声明反推安装**：
 * 副本可以由纳管子页复制，也可能被手工补齐（v0.23.7 按用户反馈修正——旧口径对
 * 「manifest 未声明、但项目里已有副本」的项目会误报「还没有 project-status 技能」）。
 * 落点扫描缺失 / 失败 / 项目未纳管时返回 'unknown'：视图不显示「未安装」结论（不猜，INV-1 / INV-3）。
 * @param {ReturnType<typeof normalizeProjectDetail> | null} detail
 */
function statusSkillStateOf(detail) {
  if (detail === null || detail === undefined) return 'unknown'
  if (detail.manifest === null || detail.manifest === undefined) return 'unknown'
  const state = detail.skillsState
  if (state === null || state === undefined) return 'unknown'
  if (asString(state.error) !== '') return 'unknown'
  const installed = Array.isArray(state.installed) ? state.installed : []
  return installed.includes(STATUS_SKILL_ID) ? 'installed' : 'missing'
}
