/**
 * dsh-vibe-studio — 项目待办聚合（host Model 层，R-28）
 *
 * 工作台「待办」tab 的**单一口径**只在这里一处（INV-1）：任务（就绪 / 待复核）+ 状态库里的未决决策
 * + 补齐差异（write > 0）。面板只展示，不重算；将来 agent 工具复用同一函数。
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

/** 任务条目：只收「就绪 / 待复核」，标题缺失时退回 id。 */
function taskItemsOf(taskList) {
  const review = []
  const ready = []
  if (!Array.isArray(taskList)) return { review, ready }
  for (const item of taskList) {
    if (item === null || typeof item !== 'object') continue
    if (item.deletedAt !== null && item.deletedAt !== undefined) continue
    const id = typeof item.id === 'string' ? item.id.trim() : ''
    if (id === '') continue
    const group = typeof item.statusGroup === 'string' ? item.statusGroup : ''
    if (group !== 'review' && group !== 'ready') continue
    const title = typeof item.title === 'string' && item.title.trim() !== '' ? item.title.trim() : id
    const entry = { id: 'task:' + id, kind: 'task', taskId: id, title, statusGroup: group }
    if (group === 'review') review.push(entry)
    else ready.push(entry)
  }
  return { review, ready }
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

/**
 * 组装待办清单。排序固定：待复核 -> 就绪 -> 决策 -> 差异（先人工验收，再派活，再决策，最后补文件）。
 * @param {{ status?: any, plan?: any, taskList?: any }} [options]
 * @returns {{ items: Array<Record<string, unknown>>, counts: { review: number, ready: number, decision: number, diff: number } }}
 */
export function buildProjectTodos(options) {
  const record = options !== null && typeof options === 'object' ? options : {}
  const status = record.status ?? null
  const { review, ready } = taskItemsOf(record.taskList)
  const decisions = decisionItemsOf(status)
  const write = planWriteCountOf(record.plan)
  const diff = write > 0 ? [{ id: 'diff', kind: 'diff', write }] : []
  return {
    items: [...review, ...ready, ...decisions, ...diff],
    counts: { review: review.length, ready: ready.length, decision: decisions.length, diff: diff.length },
  }
}
