/**
 * dsh-vibe-studio — tasks 能力 View：看板列
 *
 * 纯展示：列头（文案 / 计数 / 「+ 新建」）+ 卡片 + 列内草稿卡 + 空列提示。
 * 渲染顺序按 model 的 groupByColumn 给（优先级降序 → updatedAt 降序）。不写颜色值。
 */

function TaskColumn(props) {
  const column = props.column
  return h('section', {
    className: 'vibe-board-col',
    'data-vibe-column': column.id,
    'aria-label': '任务列：' + column.label,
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
        onOpen: props.onOpen,
        onMove: props.onMove,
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
