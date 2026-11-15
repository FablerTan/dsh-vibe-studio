/**
 * dsh-vibe-studio — tasks 能力：canonical 路径与看板文案
 *
 * R-70（提案 0066）起任务不再是独立左栏面板；v0.55.0（R-71 / 提案 0067）起看板以工作台弹层回归，
 * 呈现都由工作台承载（不注册页面 / 座位）。状态组的合法性与判定在 host model（INV-1）；
 * client 不重新实现枚举校验，只做「未知值回落」。
 */

/** 看板弹层的 overlay kind（组合根 `StudioPanel` 的弹层状态用它分派；不注册页面、不占座位）。 */
const OVERLAY_TASKS = 'tasks'

/**
 * 单条任务详情弹层的 overlay kind（R-74 / 提案 0070）。
 * 主页待办行点开 → 组合根挂 `OverlayDialog(size: 'detail')` → `TaskDetailPanel`；
 * 与看板弹层共用 `TaskDetail` 这一份详情实现，只是容器不同（弹层 vs 看板右侧抽屉）。
 */
const OVERLAY_TASK = 'task-detail'

/**
 * 新建任务弹层的 overlay kind（画布标注 a-6 / v0.62.0）。
 * 工作台待办块头的「＋ 新建任务」点开的就是这个弹层：与详情弹层同一个 `TaskDetailPanel`，
 * 只是 `mode: 'create'`（不再在待办块里就地展开输入行）。尺寸档复用 `--detail`。
 */
const OVERLAY_TASK_CREATE = 'task-create'

/** 相对插件路由基址的 canonical 路径（与 host task operation 一一对应）。 */
const TASKS_PATHS = {
  list: '/tasks',
  item: '/tasks/item',
  create: '/tasks/operations/create',
  update: '/tasks/operations/update',
  move: '/tasks/operations/move',
  delete: '/tasks/operations/delete',
  restore: '/tasks/operations/restore',
  // v0.17.0（R-26）：派单（建会话 + 投递简报）与全局暂停开关
  handoff: '/tasks/operations/handoff',
  dispatch: '/tasks/operations/dispatch',
}

/** 派单相关文案（呈现层；派单规则 / 简报内容在 host，client 只展示，INV-1）。 */
const DISPATCH_TEXT = {
  barTitle: '派单',
  paused: '已暂停',
  pause: '暂停',
  resume: '继续',
  handoff: '交给 DSH',
  handoffNoProject: '先关联项目目录，才能派单给 DSH 会话。',
  handoffDeleted: '已删除的任务不能派单。',
  handoffOk: '已派单：任务已转到「进行中」，可在下面打开会话。',
  handoffFailed: '会话已创建，简报投递失败',
  sessionsTitle: '会话',
  noSessions: '还没有派单会话。',
  openSession: '打开会话',
  openSessionUnavailable: '宿主没有提供会话服务；可复制会话 id 手动打开。',
  dispatched: '已派单',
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


/**
 * 任务能力的「错误码 → 用户提示」表（R-54 / 提案 0050）：词表随能力走，kernel 只放通用兜底。
 * 任务 CRUD / 存储 / 派单的错误码都在这里，加码不再动 kernel。
 */
const TASK_ERROR_HINTS = {
  TASK_REVISION_CONFLICT: '该任务已被修改：已自动刷新，请确认最新内容后重试。',
  STORE_STALE: '任务库刚被写入过：已自动刷新，请重试。',
  STORE_UNAVAILABLE: '任务库暂时不可读写：检查 DSH 主目录权限后重试。',
  TASK_PROJECT_REQUIRED: '任务还没有关联项目目录：在抽屉的项目下拉里选一个项目，再点「交给 DSH」。',
  TASK_PROJECT_UNAVAILABLE: '项目目录不存在或不是目录：检查路径后重试（派单不会创建目录）。',
  TASK_ALREADY_RUNNING: '该任务已有在跑的派单会话：等它结束（会自动转「待复核」），或先暂停派单。',
}
registerErrorHints('tasks', TASK_ERROR_HINTS)
