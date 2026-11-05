/**
 * dsh-vibe-studio — tasks 能力 View：筛选栏（搜索 / 项目 / 优先级 / 刷新 / 显示已取消）
 *
 * 纯展示：筛选值由 TaskBoardPanel 持有（受控），本组件只报告用户的新值；
 * 过滤在 model 的 filterTasks 里做（client 侧过滤，不额外发请求）。本文件不写颜色值。
 */

/** 从 React onChange 事件里取 value（探针直接传字符串时也能用）。 */
function taskEventValueOf(event) {
  const target = event !== null && typeof event === 'object' ? event.target : undefined
  return target !== undefined && target !== null ? target.value : event
}

/** 从 React onChange 事件里取 checked。 */
function taskEventCheckedOf(event) {
  const target = event !== null && typeof event === 'object' ? event.target : undefined
  return target !== undefined && target !== null ? target.checked === true : event === true
}

/** 优先级筛选选项（空值 = 全部）。 */
const TASK_PRIORITY_OPTIONS = [{ value: '', label: '全部优先级' }].concat(
  TASK_PRIORITIES.map((priority) => ({ value: priority, label: PRIORITY_LABELS[priority] })),
)

function TaskFilters(props) {
  const filters = props.filters
  const projects = Array.isArray(props.projects) ? props.projects : []
  const projectOptions = [{ value: '', label: '全部项目' }].concat(
    projects.map((project) => ({ value: project.path, label: project.displayName })),
  )
  return h('div', { className: 'vibe-task-filters', 'data-vibe-task-filters': '' },
    h('div', { className: 'vibe-task-filter' },
      h('span', { className: 'vibe-field-label' }, '搜索'),
      h('input', {
        type: 'search',
        className: 'vibe-input',
        'data-vibe-filter': 'search',
        value: filters.search,
        placeholder: '标题 / 正文 / 标签',
        spellCheck: false,
        autoComplete: 'off',
        onChange: (event) => props.onChange({ search: taskEventValueOf(event) }),
      }),
    ),
    h('div', { className: 'vibe-task-filter' },
      h('span', { className: 'vibe-field-label' }, '项目'),
      h('select', {
        className: 'vibe-select',
        'data-vibe-filter': 'project',
        value: filters.projectPath,
        onChange: (event) => props.onChange({ projectPath: taskEventValueOf(event) }),
      }, projectOptions.map((option) => h('option', { key: option.value, value: option.value }, option.label))),
    ),
    h('div', { className: 'vibe-task-filter' },
      h('span', { className: 'vibe-field-label' }, '优先级'),
      h('select', {
        className: 'vibe-select',
        'data-vibe-filter': 'priority',
        value: filters.priority,
        onChange: (event) => props.onChange({ priority: taskEventValueOf(event) }),
      }, TASK_PRIORITY_OPTIONS.map((option) => h('option', { key: option.value, value: option.value }, option.label))),
    ),
    h('div', { className: 'vibe-task-filter vibe-task-filter--check' },
      h('label', { className: 'vibe-check-row' },
        h('input', {
          type: 'checkbox',
          className: 'vibe-check',
          'data-vibe-filter': 'cancelled',
          checked: filters.includeCancelled === true,
          onChange: (event) => props.onChange({ includeCancelled: taskEventCheckedOf(event) }),
        }),
        h('span', { className: 'vibe-check-label' }, '显示已取消'),
      ),
    ),
    h('button', {
      type: 'button',
      className: buttonClass('secondary'),
      disabled: props.refreshing === true,
      title: '重新读取任务清单（只读）',
      onClick: props.onRefresh,
    }, h(Icon, { name: 'refresh' }), props.refreshing === true ? '刷新中…' : '刷新'),
  )
}
