/**
 * dsh-vibe-studio — projects 能力 Model：会话视图「项目」的纯函数（R-117 / 提案 0116）
 *
 * 只做形状转换与动作表，不发请求、不碰 React / DOM：
 *  - `sessionProjectStateOf`：读面状态 → 视图场景（default / loading / unmanaged / unavailable / no-cwd）；
 *  - `sessionTodoRowsOf`：把 `GET /projects/item` 的 todos 增量字段切成「一屏 N 条」；
 *  - `sessionSkillsRowsOf` / `sessionSkillsLibraryEmptyOf`：把 `GET /skills/project` 的四态视图拼成行；
 *  - `sessionSkillActionsOf` / `sessionSkillRequestOf`：每个状态那一组动作，以及动作 → 注入的 API 调用。
 *
 * 技能语义（四态、能不能转、要不要备份）全部在 host（`skills/model/project-links.js`），
 * 本文件只按状态给按钮、按动作拼 body（INV-1 / INV-2）；HTTP 封装由组合根注入（能力之间零 import）。
 */

/** 场景 id（视图按它选分支；与页面稿的 state 轴同名）。 */
const SESSION_PROJECT_STATES = ['no-cwd', 'loading', 'unavailable', 'unmanaged', 'default']

/**
 * 读面状态 → 场景。
 * @param {{ path?: string, phase?: string, detail?: any }} input phase 来自 useProjectDetail（idle / loading / refreshing / ready / error）
 * @returns {string} SESSION_PROJECT_STATES 之一
 */
function sessionProjectStateOf(input) {
  const record = asRecord(input) !== undefined ? input : {}
  const path = asString(record.path).trim()
  const phase = asString(record.phase)
  const detail = asRecord(record.detail)
  if (path === '') return 'no-cwd'
  if (phase === 'error') return 'unavailable'
  if (phase === 'idle' || phase === 'loading') return 'loading'
  if (detail === undefined) return 'unavailable'
  return detail.managed === true ? 'default' : 'unmanaged'
}

/**
 * 待办行（只读）：host 已按「待办 → 待复核 → 就绪」排好，这里只截断，不重排。
 * @param {{ items?: any[], counts?: any, hidden?: number } | null} todos 详情里的 todos
 * @param {number} limit 一屏条数（默认 6）
 * @returns {{ rows: Array<{ id: string, title: string, statusGroup: string }>, hidden: number, counts: { todo: number, review: number, ready: number } }}
 */
function sessionTodoRowsOf(todos, limit) {
  const record = asRecord(todos)
  const cap = typeof limit === 'number' && Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 6
  const counts = asRecord(record === undefined ? {} : record.counts) ?? {}
  const countOf = (key) => (typeof counts[key] === 'number' && Number.isFinite(counts[key]) && counts[key] > 0 ? Math.floor(counts[key]) : 0)
  const source = record === undefined ? [] : record.items
  const rows = []
  for (const raw of Array.isArray(source) ? source : []) {
    const entry = asRecord(raw)
    if (entry === undefined) continue
    rows.push({
      id: asString(entry.id),
      title: asString(entry.title),
      statusGroup: asString(entry.statusGroup),
    })
  }
  const hidden = record !== undefined && typeof record.hidden === 'number' && record.hidden > 0 ? Math.floor(record.hidden) : 0
  return {
    rows: rows.length > cap ? rows.slice(0, cap) : rows,
    hidden: hidden + Math.max(0, rows.length - cap),
    counts: { todo: countOf('todo'), review: countOf('review'), ready: countOf('ready') },
  }
}

/** 状态组文案（与任务看板同词表；未知组原样显示）。 */
const SESSION_STATUS_TEXT = {
  backlog: '待办',
  ready: '就绪',
  in_progress: '进行中',
  review: '待复核',
  done: '完成',
  cancelled: '取消',
}

function sessionStatusTextOf(group) {
  const key = asString(group)
  return SESSION_STATUS_TEXT[key] ?? (key === '' ? '待办' : key)
}

/** 发放模式文案（与 host 的 mode 词表一致）。 */
function sessionSkillsModeTextOf(mode) {
  const key = asString(mode)
  if (key === 'link') return '链接模式'
  if (key === 'copy') return '副本模式'
  if (key === 'mixed') return '混合模式'
  return '还没装技能'
}

/**
 * 四态 → 动作集（与技能页「项目」区块同一组动作，R-107 / R-110 口径）。
 * `to-link-force` 是「覆盖转链接（先备份）」：只在副本上出现，点了要二次确认。
 * @param {string} state linked / copy / broken / missing
 * @returns {Array<{ action: string, label: string }>}
 */
function sessionSkillActionsOf(state) {
  const key = asString(state)
  if (key === 'linked') {
    return [{ action: 'to-copy', label: '转为副本' }, { action: 'unlink', label: '移除' }]
  }
  if (key === 'copy') {
    return [
      { action: 'to-link', label: '转为链接' },
      { action: 'to-link-force', label: '覆盖转链接（先备份）' },
      { action: 'unlink', label: '移除' },
    ]
  }
  if (key === 'broken') {
    return [{ action: 'to-link', label: '修复链接' }, { action: 'unlink', label: '移除' }]
  }
  return [{ action: 'link', label: '安装为链接' }, { action: 'copy', label: '安装为副本' }]
}

/**
 * 动作 → 注入 API 的调用描述（`kind` 由 ViewModel 映射到注入的客户端函数）。
 * @param {string} action link / copy / unlink / to-link / to-copy / to-link-force
 * @param {string} path 落点目录绝对路径
 * @param {string} id 技能 id
 * @param {boolean} [force] 转链接时覆盖本项目定制（host 先备份）
 * @returns {{ kind: string, body: Record<string, unknown> } | null}
 */
function sessionSkillRequestOf(action, path, id, force) {
  const dir = asString(path)
  const skillId = asString(id)
  if (dir === '' || skillId === '') return null
  const key = asString(action)
  if (key === 'link') return { kind: 'link', body: { path: dir, id: skillId, mode: 'link' } }
  if (key === 'copy') return { kind: 'link', body: { path: dir, id: skillId, mode: 'copy' } }
  if (key === 'unlink') return { kind: 'unlink', body: { path: dir, id: skillId } }
  if (key === 'to-link') return { kind: 'convert', body: { path: dir, id: skillId, to: 'link', force: force === true } }
  if (key === 'to-link-force') return { kind: 'convert', body: { path: dir, id: skillId, to: 'link', force: true } }
  if (key === 'to-copy') return { kind: 'convert', body: { path: dir, id: skillId, to: 'copy' } }
  return null
}

/**
 * 技能行：已装的四态条目在前（host 顺序），再补「中央库有、本目录还没装」的行（state=missing）。
 * @param {{ entries?: any[], available?: string[] } | null} view `GET /skills/project` 归一后的视图
 * @returns {Array<{ id: string, name: string, description: string, state: string, version: string, linkTarget: string }>}
 */
function sessionSkillsRowsOf(view) {
  const record = asRecord(view)
  const rows = []
  const seen = new Set()
  const entries = record === undefined ? [] : record.entries
  for (const raw of Array.isArray(entries) ? entries : []) {
    const entry = asRecord(raw)
    if (entry === undefined) continue
    const id = asString(entry.id)
    if (id === '') continue
    seen.add(id)
    rows.push({
      id,
      name: asString(entry.name) === '' ? id : asString(entry.name),
      description: '',
      state: ['linked', 'copy', 'missing', 'broken'].includes(asString(entry.state)) ? asString(entry.state) : 'missing',
      version: asString(entry.version),
      linkTarget: asString(entry.linkTarget),
    })
  }
  const available = record === undefined ? [] : record.available
  for (const id of Array.isArray(available) ? available : []) {
    const skillId = asString(id)
    if (skillId === '' || seen.has(skillId)) continue
    seen.add(skillId)
    rows.push({ id: skillId, name: skillId, description: '', state: 'missing', version: '', linkTarget: '' })
  }
  return rows
}

/**
 * 中央库为空：没有任何可装（available 空）且没有一条已链接的技能。
 * 这时弹窗只给「去技能页导入」引导，不列行（页面稿 library=empty）。
 * @param {{ entries?: any[], available?: any[] } | null} view
 */
function sessionSkillsLibraryEmptyOf(view) {
  const record = asRecord(view)
  if (record === undefined) return false
  const available = Array.isArray(record.available) ? record.available : []
  if (available.length > 0) return false
  const entries = Array.isArray(record.entries) ? record.entries : []
  return !entries.some((entry) => asString(asRecord(entry)?.state) === 'linked')
}
