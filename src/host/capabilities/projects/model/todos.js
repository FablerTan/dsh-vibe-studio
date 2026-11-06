/**
 * dsh-vibe-studio — 项目待办 = 任务面板的只读投影（host Model 层，R-28 / R-35）
 *
 * 「待办」块**只有一个事实源：任务库**（任务面板里的 backlog / review / ready）。
 * 状态库里的未决决策与补齐差异**不进待办**（v0.27.0 / R-35 起；此前三者平铺成一条清单，
 * 与任务面板的「待办」列同名却不同义）：决策在「项目状态」块的「决策」行、差异在「设置」页，
 * 各有原位，不在这里再抄一份。待办只回答「任务面板里本项目有哪些待我做 / 待验收 / 可派单」。
 *
 * 口径只在 host 这一处（INV-1），client 只展示、不重算；将来 agent 工具复用同一函数。
 * backlog 有数量上限（默认 20 条，超出记在 hidden 里由视图提示去任务面板）。
 *
 * v0.28.0（R-36）：条目带 `revision`（读面增量，D16）——工作台行内编辑 / 转就绪要带它做乐观并发；
 * 正文不投影（编辑时才按 taskId 取单条任务），避免读面被 64KB 正文撑大。
 *
 * 输入已由调用方取好（任务读面由组合根注入，缺 / 读失败时 taskList 为 null）：
 * 本文件是纯函数，不读文件、不发请求、不判断项目是否被管理。
 */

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
    // v0.28.0（R-36）：revision 供工作台写入时做乐观并发（读不到按 0，视图据此禁用动作）。
    const revision = typeof item.revision === 'number' && Number.isFinite(item.revision) && item.revision > 0
      ? Math.floor(item.revision)
      : 0
    const entry = { id: 'task:' + id, kind: 'task', taskId: id, title, statusGroup: group, revision }
    if (group === 'backlog') backlog.push(entry)
    else if (group === 'review') review.push(entry)
    else ready.push(entry)
  }
  return { backlog, review, ready }
}

/** backlog 上限：非正数 / 非数字回落默认值（读面防护，不因上游坏参数整份失败）。 */
function backlogLimitOf(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 1) return BACKLOG_TODO_LIMIT
  return Math.floor(value)
}

/**
 * 组装待办清单（任务库投影）。排序固定：待办 -> 待复核 -> 就绪
 * （先自己记的事项，再人工验收，最后派活）。
 * @param {{ taskList?: any, backlogLimit?: number }} [options]
 * @returns {{ items: Array<Record<string, unknown>>, counts: { todo: number, review: number, ready: number }, hidden: number }}
 *   条目形状：`{ id, kind: 'task', taskId, title, statusGroup, revision }`（v0.28.0 / R-36 起带 revision）。
 */
export function buildProjectTodos(options) {
  const record = options !== null && typeof options === 'object' ? options : {}
  const limit = backlogLimitOf(record.backlogLimit)
  const { backlog, review, ready } = taskItemsOf(record.taskList)
  // 上限只截断展示，不截断计数：counts.todo 是真实数量，hidden 告诉视图「还有多少没画」。
  const visibleBacklog = backlog.length > limit ? backlog.slice(0, limit) : backlog
  const hidden = backlog.length - visibleBacklog.length
  return {
    items: [...visibleBacklog, ...review, ...ready],
    counts: {
      todo: backlog.length,
      review: review.length,
      ready: ready.length,
    },
    hidden,
  }
}
