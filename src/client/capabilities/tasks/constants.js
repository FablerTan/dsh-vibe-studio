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
  // v0.66.0（R-79）：按项目目录读技能清单（任务正文 `/` 检索的数据源；只读）
  skills: '/tasks/skills',
  create: '/tasks/operations/create',
  update: '/tasks/operations/update',
  move: '/tasks/operations/move',
  delete: '/tasks/operations/delete',
  restore: '/tasks/operations/restore',
  // v0.17.0（R-26）：派单（建会话 + 投递简报）与全局暂停开关
  handoff: '/tasks/operations/handoff',
  dispatch: '/tasks/operations/dispatch',
  // R-32（提案 0032 B 段）：工作树状态 / 合并预检 / 合并 / 回收 / 冲突复核
  worktreeStatus: '/tasks/worktree/status',
  mergePreflight: '/tasks/operations/merge/preflight',
  merge: '/tasks/operations/merge',
  reclaim: '/tasks/operations/reclaim',
  review: '/tasks/operations/review',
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
  worktreeTitle: '工作树',
  worktreeUnavailable: '宿主没有提供工作树服务；这条任务在项目目录里运行。',
  merge: '合并到当前分支',
  mergePreflight: '重新预检',
  mergeMerged: '已合并',
  mergeConflict: '有冲突',
  mergePending: '待合并',
  mergeReview: '开复核会话',
  reviewOpen: '打开复核会话',
  reviewBusy: '正在创建复核会话…',
  reviewHint: '冲突已回滚，源检出没有被写入；可自己处理，或开复核会话。',
  reviewCreatedHint: '已创建复核会话：解决冲突并提交这次合并后，任务会自动转为已完成。',
  mergeManual: '我自己处理',
  mergeReclaim: '回收工作树 / 分支',
  mergeReclaimed: '工作树已回收',
  // R-84：合并那一下只做合并；成功后主按钮换成「跳转会话」，第二次点才打开该任务的会话。
  mergeOpenSession: '跳转会话',
  mergeOpenSessionTitle: '合并已完成：点这里打开这条任务的会话（合并时不再自动跳转）',
  reviewOk: '已创建复核会话：在源检出里解决冲突并提交，完成后任务会自动转为已完成。',
  reviewReused: '已有复核会话：点「打开复核会话」继续处理。',
}

/** 任务正文检索的文案（v0.66.0 / R-79）：菜单标题 / 空态 / 键位提示由这一份给，视图不写第二份。 */
const TASK_MENTION_TEXT = {
  placeholder: '补充上下文、验收标准、链接…（输入 / 可检索本项目技能）',
  menu: {
    skillTitle: '本项目的技能',
    pageTitle: '同级其他页面',
    emptySkill: '没有匹配的技能：先给任务关联项目；项目未纳管或没有可用技能时，这里会是空的。',
    emptyPage: '',
    hint: '↑↓ 选择 · Enter 插入 · Esc 关闭',
    skillHint: '技能名会以 /技能id 的形式写进正文，派单后 AI 按它取用。',
    pageHint: '',
  },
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
  TASK_CONCURRENCY_LIMIT: '派单会话已达全局上限；等已有任务结束后再派。',
  TASK_PROJECT_CONCURRENCY_LIMIT: '同一项目的并行派单会话已达上限；等其中一个结束后再派。',
  WORKTREE_UNAVAILABLE: '宿主没有工作树服务：先在「插件」页启用「变更请求与工作树」，再开工作树模式。',
  WORKTREE_CREATE_FAILED: '创建工作树失败：看提示里的原因；任务没有投递，可重试。',
  WORKTREE_REQUIRED: '这条任务没有可合并 / 回收的工作树。',
  WORKTREE_BRANCH_MISSING: '任务分支已不存在：可能已被回收或删除；重新派单可重建。',
  WORKTREE_DIRTY: '任务工作树还有未提交改动：让会话先提交，再合并 / 回收。',
  WORKTREE_NOT_MERGED: '任务分支还没有合并到当前分支，不能回收。',
  WORKTREE_UNSAFE_PATH: '工作树路径不在源仓根下：拒绝回收。',
  WORKTREE_PARTIAL: '工作树已删除，但分支删除失败；按提示手动检查。',
  SOURCE_DIRTY: '源检出有未提交 / 未跟踪改动：先提交或清理，再合并。',
  MERGE_IN_PROGRESS: '源检出里已有进行中的合并：先处理完再试。',
  MERGE_CONFLICT: '合并冲突，已回滚源检出（不会提交冲突）。可开复核会话处理。',
  MERGE_TARGET_MOVED: '源检存在预检后被推进：重新预检再合并。',
  MERGE_ALREADY_DONE: '这条任务分支已经合并过。',
  MERGE_NOT_CONFLICT: '任务不在合并冲突态，不需要开复核会话。',
  GIT_UNAVAILABLE: '宿主没有 subprocess 服务，无法执行 git 合并 / 回收。',
  GIT_FAILED: 'git 操作失败：看提示里的 stderr。',
  SESSION_PREPARE_FAILED: '会话已创建，但投递前准备（工作树）失败；任务没有投递。',
}
registerErrorHints('tasks', TASK_ERROR_HINTS)
