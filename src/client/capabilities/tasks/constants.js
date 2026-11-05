/**
 * dsh-vibe-studio — tasks 能力：页面 id、canonical 路径与看板文案
 *
 * 页面 id 只在工作台面板内分页用（左栏仍只有一个「工作台」入口）。
 * 列的显示顺序与中文文案在**呈现层**（本文件），状态组的合法性与判定在 host model（INV-1）；
 * client 不重新实现枚举校验，只做「未知值回落」。
 */

/** 任务页 id（注册进 client kernel 的页面表）。 */
const PAGE_TASKS = 'tasks'

/** 相对插件路由基址的 canonical 路径（与 host task operation 一一对应）。 */
const TASKS_PATHS = {
  list: '/tasks',
  item: '/tasks/item',
  create: '/tasks/operations/create',
  update: '/tasks/operations/update',
  move: '/tasks/operations/move',
  delete: '/tasks/operations/delete',
  restore: '/tasks/operations/restore',
}

/** 默认 5 列（列只是视图；任务只存 statusGroup）。 */
const TASK_COLUMNS = [
  { id: 'backlog', label: '待办' },
  { id: 'ready', label: '就绪' },
  { id: 'in_progress', label: '进行中' },
  { id: 'review', label: '待复核' },
  { id: 'done', label: '已完成' },
]

/** 6 个状态组（第 6 个 cancelled 默认不进看板）。 */
const TASK_STATUS_GROUPS = ['backlog', 'ready', 'in_progress', 'review', 'done', 'cancelled']

/** 状态组 → 中文文案。 */
const STATUS_LABELS = {
  backlog: '待办',
  ready: '就绪',
  in_progress: '进行中',
  review: '待复核',
  done: '已完成',
  cancelled: '已取消',
}

/** 优先级值（降序排序用 PRIORITY_ORDER）。 */
const TASK_PRIORITIES = ['none', 'low', 'medium', 'high', 'urgent']

/** 优先级排序权重（数字越大越靠前）。 */
const PRIORITY_ORDER = { none: 0, low: 1, medium: 2, high: 3, urgent: 4 }

/** 优先级 → 中文文案。 */
const PRIORITY_LABELS = {
  none: '无',
  low: '低',
  medium: '中',
  high: '高',
  urgent: '紧急',
}
