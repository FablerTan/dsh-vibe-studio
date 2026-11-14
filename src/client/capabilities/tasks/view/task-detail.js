/**
 * dsh-vibe-studio — tasks 能力 View：详情抽屉（页内，不开新宿主座位）
 *
 * 纯展示 + 受控字段：草稿由 TaskBoardPanel 持有；本组件只报告用户的新值。
 * 字段：标题 / 正文（textarea，white-space: pre-wrap）/ 优先级 / 标签 / 项目 / 状态组 /
 * 活动时间线（最近 10 条，来自 GET /tasks/item）/ 删除（软删）与恢复 / 关闭。
 * v0.17.0（R-26）：「交给 DSH」派单按钮（未关联项目 / 已删除时禁用并说明）、
 * 投递失败兜底（会话已创建但简报失败）、「会话」小节（最近 sessionId + 打开会话）。
 * 不写颜色值、不发请求（动作由 ViewModel / 组合根经 props 注入）。
 */

function TaskDetail(props) {
  const task = props.task
  const draft = props.draft
  const projects = Array.isArray(props.projects) ? props.projects : []
  const activity = Array.isArray(props.activity) ? props.activity : []
  const deleted = task.deletedAt !== null && task.deletedAt !== undefined
  const openSession = typeof props.openSession === 'function' ? props.openSession : null
  const handoffSession = props.handoffSession !== null && typeof props.handoffSession === 'object'
    ? props.handoffSession
    : null
  const latestSessionId = latestSessionIdOf(task)
  const hasProject = task.projectPath !== null && task.projectPath !== undefined && asString(task.projectPath) !== ''
  const handoffDisabled = deleted || !hasProject
  const projectOptions = [{ value: '', label: '不关联项目' }].concat(
    projects.map((project) => ({ value: project.path, label: project.displayName })),
  )
  // 容器不同、语义不同（R-74）：看板里是页内抽屉（dialog），详情弹层里卡片本身就是 dialog，
  // 这层退成带名字的 form 地标——不嵌套两层对话框，字段与布局完全不变。
  const role = asString(props.role) === '' ? 'dialog' : asString(props.role)
  const field = (label, control) => h('div', { className: 'vibe-task-field' },
    h('span', { className: 'vibe-field-label' }, label),
    control,
  )
  return h('aside', {
    className: 'vibe-task-drawer',
    'data-vibe-task-drawer': task.id,
    role,
    'aria-label': '任务详情：' + (task.title === '' ? '未命名任务' : task.title),
  },
    h('div', { className: 'vibe-task-drawer-head' },
      h('h3', { className: 'vibe-task-drawer-title' }, deleted ? '任务详情（已删除）' : '任务详情'),
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        'data-vibe-task-close': '',
        ref: props.closeRef,
        onClick: props.onClose,
      }, '关闭'),
    ),
    deleted ? h(NoticeBar, null, '该任务已删除；可点「恢复」放回看板。') : null,
    props.error === null || props.error === undefined
      ? null
      : h(ErrorBox, { error: props.error, title: '读取任务详情失败', fallback: '任务详情读取失败。' }),
    field('标题', h('input', {
      type: 'text',
      className: 'vibe-input',
      'data-vibe-task-field': 'title',
      value: draft.title,
      disabled: deleted,
      spellCheck: false,
      autoComplete: 'off',
      onChange: (event) => props.onChange('title', taskEventValueOf(event)),
    })),
    field('正文（纯文本）', h('textarea', {
      className: 'vibe-task-body-input',
      'data-vibe-task-field': 'body',
      value: draft.body,
      disabled: deleted,
      rows: 5,
      placeholder: '补充上下文、验收标准、链接…',
      onChange: (event) => props.onChange('body', taskEventValueOf(event)),
    })),
    h('div', { className: 'vibe-task-row' },
      field('优先级', h('select', {
        className: 'vibe-select',
        'data-vibe-task-field': 'priority',
        value: draft.priority,
        disabled: deleted,
        onChange: (event) => props.onChange('priority', taskEventValueOf(event)),
      }, TASK_PRIORITIES.map((priority) => h('option', { key: priority, value: priority }, PRIORITY_LABELS[priority])))),
      field('状态', h('select', {
        className: 'vibe-select',
        'data-vibe-task-field': 'status',
        value: draft.statusGroup,
        disabled: deleted,
        onChange: (event) => props.onMove(task, taskEventValueOf(event)),
      }, TASK_STATUS_GROUPS.map((group) => h('option', { key: group, value: group }, STATUS_LABELS[group])))),
    ),
    field('标签（逗号分隔）', h('input', {
      type: 'text',
      className: 'vibe-input',
      'data-vibe-task-field': 'labels',
      value: draft.labels,
      disabled: deleted,
      placeholder: 'ui, bug, v0.16',
      spellCheck: false,
      autoComplete: 'off',
      onChange: (event) => props.onChange('labels', taskEventValueOf(event)),
    })),
    field('项目', h('select', {
      className: 'vibe-select',
      'data-vibe-task-field': 'project',
      value: draft.projectPath,
      disabled: deleted,
      onChange: (event) => props.onChange('projectPath', taskEventValueOf(event)),
    }, projectOptions.map((option) => h('option', { key: option.value, value: option.value }, option.label)))),
    h('div', { className: 'vibe-task-handoff' },
      h('button', {
        type: 'button',
        className: buttonClass(deleted ? 'secondary' : 'primary'),
        'data-vibe-task-handoff': task.id,
        disabled: handoffDisabled,
        title: hasProject ? '在项目目录创建 DSH 会话并投递任务简报' : DISPATCH_TEXT.handoffNoProject,
        onClick: handoffDisabled ? undefined : props.onHandoff,
      }, DISPATCH_TEXT.handoff),
      handoffDisabled
        ? h('span', { className: 'vibe-field-hint', 'data-vibe-task-handoff-hint': '' },
          deleted ? DISPATCH_TEXT.handoffDeleted : DISPATCH_TEXT.handoffNoProject)
        : null,
      handoffSession !== null && handoffSession.delivered !== true
        ? h('div', { className: 'vibe-task-handoff-failed', 'data-vibe-task-handoff-failed': '' },
          h('span', null, DISPATCH_TEXT.handoffFailed +
            (handoffSession.message === '' ? '' : '：' + handoffSession.message)),
          handoffSession.sessionId === ''
            ? null
            : h('button', {
              type: 'button',
              className: buttonClass('secondary'),
              'data-vibe-task-open-failed-session': handoffSession.sessionId,
              disabled: openSession === null,
              title: openSession === null ? DISPATCH_TEXT.openSessionUnavailable : '打开已创建的会话',
              onClick: openSession === null ? undefined : () => openSession(handoffSession.sessionId),
            }, DISPATCH_TEXT.openSession),
        )
        : null,
    ),
    h('div', { className: 'vibe-task-actions' },
      deleted
        ? h('button', { type: 'button', className: buttonClass('primary'), 'data-vibe-task-restore': '', onClick: props.onRestore }, '恢复')
        : h('button', { type: 'button', className: buttonClass('primary'), 'data-vibe-task-save': '', onClick: props.onSave }, '保存修改'),
      deleted
        ? null
        : h('button', { type: 'button', className: buttonClass('secondary'), 'data-vibe-task-delete': '', onClick: props.onDelete }, '删除'),
    ),
    h('div', { className: 'vibe-task-field', 'data-vibe-task-sessions': latestSessionId },
      h('h4', { className: 'vibe-section-title' }, DISPATCH_TEXT.sessionsTitle),
      latestSessionId === ''
        ? h('span', { className: 'vibe-field-hint' }, DISPATCH_TEXT.noSessions)
        : h('div', { className: 'vibe-task-session-row' },
          h('code', { className: 'vibe-code' }, latestSessionId),
          h('button', {
            type: 'button',
            className: buttonClass('secondary'),
            'data-vibe-task-open-session': latestSessionId,
            disabled: openSession === null,
            title: openSession === null ? DISPATCH_TEXT.openSessionUnavailable : '打开该派单会话',
            onClick: openSession === null ? undefined : () => openSession(latestSessionId),
          }, DISPATCH_TEXT.openSession),
          openSession === null
            ? h('span', { className: 'vibe-field-hint' }, DISPATCH_TEXT.openSessionUnavailable)
            : null,
        ),
    ),
    h('div', { className: 'vibe-task-field' },
      h('h4', { className: 'vibe-section-title' }, '活动时间线'),
      activity.length === 0
        ? h('span', { className: 'vibe-field-hint' }, props.loading === true ? '正在读取活动…' : '（暂无活动）')
        : h('ul', { className: 'vibe-activity', 'data-vibe-activity': String(activity.length) },
          activity.map((entry) => h('li', { key: entry.id, className: 'vibe-activity-row' },
            activityTextOf(entry) + (entry.at === '' ? '' : ' · ' + entry.at),
          )),
        ),
    ),
  )
}
