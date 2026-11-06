/**
 * dsh-vibe-studio — 项目待办聚合（host Model 层，R-28）
 *
 * 工作台「待办」tab 的**单一口径**只在这里一处（INV-1）：任务（待办 / 就绪 / 待复核）+ 状态库里的未决决策
 * + 补齐差异（write > 0）。面板只展示，不重算；将来 agent 工具复用同一函数。
 *
 * v0.25.0（R-33）：用户在工作台里「新建待办」= 任务面板「待办（backlog）」列的一张卡（单一台账，D27），
 * 因此 backlog 也进清单、排在**最前**（自己刚记的最容易看到）；backlog 才有数量上限（默认 20 条，
 * 超出记在 hidden 里由视图提示去任务面板），review / ready 等既有口径不变。
 *
 * 输入都已由调用方取好（任务读面由组合根注入，缺 / 读失败时 taskList 为 null）：
 * 本文件是纯函数，不读文件、不发请求、不判断项目是否被管理。
 */

/** 计划里的写入计数（files + links 里 action === 'write' 的条数）。 */
export function planWriteCountOf(plan) {
  if (plan === null || plan === undefined || typeof plan !== 'object') return 0
  let write = 0
  for (const group of [plan.files, plan.links]) {
    if (!Array.isArray(group)) continue
    for (const entry of group) {
      if (entry !== null && typeof entry === 'object' && entry.action === 'write') write += 1
    }
  }
  return write
}

/** 待办清单里 backlog 任务的默认上限（超出不静默丢：hidden 计数交给视图提示去任务面板）。 */
export const BACKLOG_TODO_LIMIT = 20

/** 任务条目：只收「待办 / 就绪 / 待复核」，标题缺失时退回 id。 */
function taskItemsOf(taskList) {
  const backlog = []
  const review = []
  const ready = []
  if (!Array.isArray(taskList)) return { backlog, review, ready }
  for (const item of taskList) {
    if (item === null || typeof item !== 'object') continue
    if (item.deletedAt !== null && item.deletedAt !== undefined) continue
    const id = typeof item.id === 'string' ? item.id.trim() : ''
    if (id === '') continue
    const group = typeof item.statusGroup === 'string' ? item.statusGroup : ''
    if (group !== 'backlog' && group !== 'review' && group !== 'ready') continue
    const title = typeof item.title === 'string' && item.title.trim() !== '' ? item.title.trim() : id
    const entry = { id: 'task:' + id, kind: 'task', taskId: id, title, statusGroup: group }
    if (group === 'backlog') backlog.push(entry)
    else if (group === 'review') review.push(entry)
    else ready.push(entry)
  }
  return { backlog, review, ready }
}

/** 决策条目：只收状态库里 status === 'open' 的决策。 */
function decisionItemsOf(status) {
  const out = []
  const decisions = status !== null && typeof status === 'object' && Array.isArray(status.decisions) ? status.decisions : []
  for (const item of decisions) {
    if (item === null || typeof item !== 'object' || item.status !== 'open') continue
    const text = typeof item.text === 'string' ? item.text.trim() : ''
    if (text === '') continue
    const id = typeof item.id === 'string' && item.id.trim() !== '' ? item.id.trim() : String(out.length + 1)
    out.push({ id: 'decision:' + id, kind: 'decision', decisionId: id, text })
  }
  return out
}

/** backlog 上限：非正数 / 非数字回落默认值（读面防护，不因上游坏参数整份失败）。 */
function backlogLimitOf(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 1) return BACKLOG_TODO_LIMIT
  return Math.floor(value)
}

/**
 * 组装待办清单。排序固定：待办 -> 待复核 -> 就绪 -> 决策 -> 差异
 * （先自己记的事项，再人工验收，再派活，再决策，最后补文件）。
 * @param {{ status?: any, plan?: any, taskList?: any, backlogLimit?: number }} [options]
 * @returns {{ items: Array<Record<string, unknown>>, counts: { todo: number, review: number, ready: number, decision: number, diff: number }, hidden: number }}
 */
export function buildProjectTodos(options) {
  const record = options !== null && typeof options === 'object' ? options : {}
  const status = record.status ?? null
  const limit = backlogLimitOf(record.backlogLimit)
  const { backlog, review, ready } = taskItemsOf(record.taskList)
  // 上限只截断展示，不截断计数：counts.todo 是真实数量，hidden 告诉视图「还有多少没画」。
  const visibleBacklog = backlog.length > limit ? backlog.slice(0, limit) : backlog
  const hidden = backlog.length - visibleBacklog.length
  const decisions = decisionItemsOf(status)
  const write = planWriteCountOf(record.plan)
  const diff = write > 0 ? [{ id: 'diff', kind: 'diff', write }] : []
  return {
    items: [...visibleBacklog, ...review, ...ready, ...decisions, ...diff],
    counts: {
      todo: backlog.length,
      review: review.length,
      ready: ready.length,
      decision: decisions.length,
      diff: diff.length,
    },
    hidden,
  }
}
