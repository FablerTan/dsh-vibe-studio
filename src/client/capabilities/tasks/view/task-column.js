/**
 * dsh-vibe-studio — tasks 能力 View：看板列
 *
 * 纯展示：列头（文案 / 计数 / 「+ 新建」）+ 卡片 + 列内草稿卡 + 空列提示。
 * v0.16.2：整列是拖拽放置目标（dragover / drop → 由 TaskBoardPanel 调 move），悬停时高亮。
 * 渲染顺序按 model 的 groupByColumn 给（优先级降序 → updatedAt 降序）。不写颜色值。
 */

function TaskColumn(props) {
  const column = props.column
  return h('section', {
    className: 'vibe-board-col',
    'data-vibe-column': column.id,
    'data-drag-over': props.dragOver === true ? 'true' : 'false',
    'aria-label': '任务列：' + column.label,
    onDragOver(event) {
      if (event !== null && typeof event === 'object' && typeof event.preventDefault === 'function') event.preventDefault()
      if (typeof props.onDragOver === 'function') props.onDragOver(column.id)
    },
    onDragLeave(event) {
      const current = event === null || typeof event !== 'object' ? null : event.currentTarget
      const next = event === null || typeof event !== 'object' ? null : event.relatedTarget
      if (current !== null && current !== undefined && next !== null && next !== undefined && typeof current.contains === 'function' && current.contains(next)) return
      if (typeof props.onDragLeave === 'function') props.onDragLeave(column.id)
    },
    onDrop(event) {
      if (event !== null && typeof event === 'object' && typeof event.preventDefault === 'function') event.preventDefault()
      if (typeof props.onDrop === 'function') props.onDrop(column.id)
    },
  },
    h('div', { className: 'vibe-board-col-head' },
      h('h3', { className: 'vibe-board-col-title' }, column.label),
      h('span', { className: 'vibe-board-count', 'aria-label': '任务数' }, String(column.tasks.length)),
      h('button', {
        type: 'button',
        className: 'vibe-board-add',
        'data-vibe-column-add': column.id,
        title: '在本列新建任务',
        onClick: () => props.onAdd(column.id),
      }, '+ 新建'),
    ),
    h('div', { className: 'vibe-board-col-body', 'data-vibe-column-body': column.id },
      column.tasks.length === 0
        ? h('div', { className: 'vibe-task-empty-col' }, '暂无任务')
        : null,
      column.tasks.map((task) => h(TaskCard, {
        key: task.id,
        task,
        dragging: props.draggingId === task.id,
        onDragStart: props.onTaskDragStart,
        onDragEnd: props.onTaskDragEnd,
        onOpen: props.onOpen,
      })),
      props.composer === true
        ? h(TaskComposer, {
          columnId: column.id,
          draft: props.draft,
          issues: props.issues,
          onChange: props.onDraftChange,
          onSubmit: props.onSubmit,
          onCancel: props.onCancel,
        })
        : null,
    ),
  )
}
