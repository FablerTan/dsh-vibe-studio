/**
 * dsh-vibe-studio — tasks 能力 View：任务卡
 *
 * 纯展示：标题 / 优先级点 / 标签（最多 2 个 + 「+n」）/ 项目短名；整卡可拖拽（v0.16.2，原生 HTML5 DnD），
 * 拖到其他列即改状态组；点卡片主体打开右侧抽屉（由 TaskBoardPanel 负责取详情）。
 * v0.17.0（R-26）：进行中 + 有会话 id 时在标题行加「已派单」小标记（判定在 model，View 只展示）。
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
  const dispatched = taskDispatchedOf(task)
  return h('div', {
    className: 'vibe-task-card',
    'data-vibe-task': task.id,
    'data-vibe-task-column': task.statusGroup,
    'data-dragging': props.dragging === true ? 'true' : 'false',
    draggable: true,
    role: 'group',
    title: '拖动到其他列可修改状态',
    onDragStart(event) {
      if (event !== null && typeof event === 'object' && event.dataTransfer !== null && event.dataTransfer !== undefined) {
        try { event.dataTransfer.effectAllowed = 'move' } catch { /* 非标准事件：忽略 */ }
        try { event.dataTransfer.setData('text/plain', task.id) } catch { /* 非标准事件：忽略 */ }
      }
      if (typeof props.onDragStart === 'function') props.onDragStart(task)
    },
    onDragEnd() {
      if (typeof props.onDragEnd === 'function') props.onDragEnd(task)
    },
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
      dispatched
        ? h('span', { className: 'vibe-task-dispatch', 'data-vibe-task-dispatch': task.id, title: '已派单到 DSH 会话：' + latestSessionIdOf(task) }, DISPATCH_TEXT.dispatched)
        : null,
      h('span', { className: 'vibe-task-meta' },
        h(TaskPriorityDot, { priority: task.priority }),
        projectName === '' ? null : h('span', { className: 'vibe-task-project', title: task.projectPath }, projectName),
        labels.map((label) => h('span', { key: label, className: 'vibe-task-label' }, label)),
        more > 0 ? h('span', { className: 'vibe-task-label' }, '+' + String(more)) : null,
      ),
    ),
  )
}
