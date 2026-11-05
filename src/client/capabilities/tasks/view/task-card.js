/**
 * dsh-vibe-studio — tasks 能力 View：任务卡
 *
 * 纯展示：标题 / 优先级点 / 标签（最多 2 个 + 「+n」）/ 项目短名；卡片右下角原生 <select>
 * 直接改状态组（P1 不做拖拽）；点卡片主体打开右侧抽屉（由 TaskBoardPanel 负责取详情）。
 * 不写颜色值；优先级颜色由 theme 的 data-priority 选择器决定。
 */

/** 优先级点（无 / 低 / 中 / 高 / 紧急；颜色走 CSS 变量）。 */
function TaskPriorityDot(props) {
  const priority = PRIORITY_LABELS[props.priority] === undefined ? 'none' : props.priority
  return h('span', {
    className: 'vibe-priority-dot',
    'data-priority': priority,
    title: '优先级：' + PRIORITY_LABELS[priority],
    'aria-hidden': 'true',
  })
}

function TaskCard(props) {
  const task = props.task
  const labels = task.labels.slice(0, 2)
  const more = task.labels.length - labels.length
  const projectName = projectShortNameOf(task.projectPath)
  return h('div', {
    className: 'vibe-task-card',
    'data-vibe-task': task.id,
    'data-vibe-task-column': task.statusGroup,
    role: 'group',
  },
    h('button', {
      type: 'button',
      className: 'vibe-task-open',
      'data-vibe-task-open': task.id,
      title: '打开任务详情（抽屉）',
      'aria-label': '打开任务详情：' + (task.title === '' ? '未命名任务' : task.title),
      onClick: () => props.onOpen(task),
    },
      h('span', { className: 'vibe-task-title' }, task.title === '' ? '（未命名任务）' : task.title),
      h('span', { className: 'vibe-task-meta' },
        h(TaskPriorityDot, { priority: task.priority }),
        projectName === '' ? null : h('span', { className: 'vibe-task-project', title: task.projectPath }, projectName),
        labels.map((label) => h('span', { key: label, className: 'vibe-task-label' }, label)),
        more > 0 ? h('span', { className: 'vibe-task-label' }, '+' + String(more)) : null,
      ),
    ),
    h('select', {
      className: 'vibe-select vibe-task-move',
      'data-vibe-task-move': task.id,
      'data-vibe-task-id': task.id,
      value: task.statusGroup,
      'aria-label': '移动任务：' + (task.title === '' ? '未命名任务' : task.title),
      onChange: (event) => props.onMove(task, taskEventValueOf(event)),
    }, TASK_STATUS_GROUPS.map((group) => h('option', { key: group, value: group }, STATUS_LABELS[group]))),
  )
}
