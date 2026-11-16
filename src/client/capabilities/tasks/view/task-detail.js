/**
 * dsh-vibe-studio — tasks 能力 View：详情抽屉（页内，不开新宿主座位）
 *
 * 纯展示 + 受控字段：草稿由 TaskBoardPanel 持有；本组件只报告用户的新值。
 * 字段：标题 / 正文（textarea，white-space: pre-wrap）/ 优先级 / 标签 / 项目 / 状态组 /
 * 活动时间线（最近 10 条，来自 GET /tasks/item）/ 删除（软删）与恢复 / 关闭。
 * v0.17.0（R-26）：「交给 DSH」派单按钮（未关联项目 / 已删除时禁用并说明）、
 * 投递失败兜底（会话已创建但简报失败）、「会话」小节（最近 sessionId + 打开会话）。
 * v0.62.0（画布标注 a-6）：多一个 `mode: 'create'` 的新建态——同一个组件、同一批字段，
 * 标题改成「新建任务」，状态改草稿（不发 move），隐藏派单 / 会话 / 活动时间线，
 * 主按钮换成「创建任务」+「取消」；不新增第二份新建表单（INV-1）。
 * 不写颜色值、不发请求（动作由 ViewModel / 组合根经 props 注入）。
 * R-84：工作树区的主按钮两段式——未合并时点它只合并（不碰会话）；合并成功后同一位置换成
 * 「跳转会话」，第二次点才打开这条任务的会话（合并完不再自动跳走）。
 * R-85（提案 0081）：新建态多一个可选 `seedProjectPath`（= 被拖进待办块的那个项目）：
 * 标题旁出现「来自项目卡拖动」徽标、项目字段下写出「已按拖动自动关联 <路径>」；用户把项目改选成别的值后
 * 这两处自动收起。纯展示，不发请求、不新增表单（INV-1）。
 */

/** 工作树 / 合并区（R-32）：只在任务真的有工作树事实时出现，旧任务 / 未开启时零渲染。 */
function worktreeSectionOf(task, props) {
  const worktree = task !== null && task !== undefined ? task.worktree : null
  if (worktree === null || worktree === undefined) return null
  const mergeStatus = asString(task.mergeStatus) === '' ? 'none' : asString(task.mergeStatus)
  const conflictFiles = Array.isArray(task.mergeConflictFiles) ? task.mergeConflictFiles : []
  const removed = asString(task.worktreeRemovedAt) !== ''
  // v0.65.1：复核会话只建一次——有 reviewSessionId 时按钮从「开」换成「打开」。
  const reviewSessionId = asString(task.reviewSessionId)
  // R-84：合并那一下只做合并；合并完成后主按钮换成「跳转会话」（第二次点才开会话，不自动跳）。
  const mergedSessionId = mergeStatus === 'merged' ? latestSessionIdOf(task) : ''
  const reviewBusy = props.reviewBusy === true
  const openSession = typeof props.openSession === 'function' ? props.openSession : null
  const onMerge = typeof props.onMerge === 'function' ? props.onMerge : null
  const onPreflight = typeof props.onPreflight === 'function' ? props.onPreflight : null
  const onReclaim = typeof props.onReclaim === 'function' ? props.onReclaim : null
  const onReview = typeof props.onReview === 'function' ? props.onReview : null
  const tone = mergeStatus === 'merged' ? 'ok' : (mergeStatus === 'conflict' ? 'warn' : 'muted')
  const label = mergeStatus === 'merged' ? DISPATCH_TEXT.mergeMerged : (mergeStatus === 'conflict' ? DISPATCH_TEXT.mergeConflict : DISPATCH_TEXT.mergePending)
  const confirmReclaim = () => {
    if (typeof globalThis.confirm === 'function') {
      if (globalThis.confirm('回收后工作树目录与任务分支会被删除（只处理已合并、干净、无运行会话的本插件检出）。继续？') !== true) return
    }
    if (onReclaim !== null) onReclaim(task)
  }
  return h('div', { className: 'vibe-task-field', 'data-vibe-task-worktree': task.id },
    h('div', { className: 'vibe-task-worktree-head' },
      h('h4', { className: 'vibe-section-title' }, DISPATCH_TEXT.worktreeTitle),
      h('span', { className: 'vibe-badge', 'data-tone': tone, 'data-vibe-task-merge-status': mergeStatus }, label),
      removed ? h('span', { className: 'vibe-field-hint' }, DISPATCH_TEXT.mergeReclaimed) : null,
    ),
    h('div', { className: 'vibe-task-worktree-row' },
      h('span', { className: 'vibe-field-label' }, '分支'),
      h('code', { className: 'vibe-code' }, worktree.branch),
    ),
    h('div', { className: 'vibe-task-worktree-row' },
      h('span', { className: 'vibe-field-label' }, '工作树'),
      h('code', { className: 'vibe-code vibe-task-worktree-path' }, worktree.path),
    ),
    h('div', { className: 'vibe-task-worktree-row' },
      h('span', { className: 'vibe-field-label' }, '基线'),
      h('code', { className: 'vibe-code' }, worktree.baseCommit.slice(0, 12)),
    ),
    conflictFiles.length === 0
      ? null
      : h('div', { className: 'vibe-task-worktree-conflicts', 'data-vibe-task-conflicts': String(conflictFiles.length) },
        h('span', { className: 'vibe-field-label' }, '冲突文件'),
        h('ul', { className: 'vibe-activity' }, conflictFiles.map((file) => h('li', { key: file, className: 'vibe-activity-row' }, file))),
      ),
    mergeStatus === 'merged' && task.mergeCommit !== null
      ? h('div', { className: 'vibe-field-hint' }, '合并提交：' + String(task.mergeCommit).slice(0, 12))
      : null,
    h('div', { className: 'vibe-task-worktree-actions' },
      // 第一段：未合并 → 主按钮「合并到当前分支」，只发合并、不碰会话（R-84）。
      mergeStatus === 'merged'
        ? (mergedSessionId === ''
          ? null
          : h('button', {
            type: 'button',
            className: buttonClass('primary'),
            'data-vibe-task-open-merged-session': mergedSessionId,
            disabled: openSession === null,
            title: openSession === null ? DISPATCH_TEXT.openSessionUnavailable : DISPATCH_TEXT.mergeOpenSessionTitle,
            onClick: openSession === null ? undefined : () => openSession(mergedSessionId),
          }, DISPATCH_TEXT.mergeOpenSession))
        : (removed
          ? null
          : (mergeStatus === 'conflict'
            ? (reviewSessionId === ''
              ? h('button', {
                type: 'button',
                className: buttonClass('primary'),
                'data-vibe-task-review': task.id,
                disabled: reviewBusy,
                onClick: onReview === null || reviewBusy ? undefined : () => onReview(task),
              }, reviewBusy ? DISPATCH_TEXT.reviewBusy : DISPATCH_TEXT.mergeReview)
              : h('button', {
                type: 'button',
                className: buttonClass('primary'),
                'data-vibe-task-open-review': reviewSessionId,
                disabled: openSession === null,
                title: openSession === null ? DISPATCH_TEXT.openSessionUnavailable : '打开已创建的复核会话',
                onClick: openSession === null ? undefined : () => openSession(reviewSessionId),
              }, DISPATCH_TEXT.reviewOpen))
            : h('button', {
              type: 'button',
              className: buttonClass('primary'),
              'data-vibe-task-merge': task.id,
              onClick: onMerge === null ? undefined : () => onMerge(task),
            }, DISPATCH_TEXT.merge))),
      mergeStatus === 'merged' || removed
        ? (removed ? null : h('button', {
          type: 'button',
          className: buttonClass('secondary'),
          'data-vibe-task-reclaim': task.id,
          onClick: confirmReclaim,
        }, DISPATCH_TEXT.mergeReclaim))
        : h('button', {
          type: 'button',
          className: buttonClass('secondary'),
          'data-vibe-task-preflight': task.id,
          onClick: onPreflight === null ? undefined : () => onPreflight(task),
        }, DISPATCH_TEXT.mergePreflight),
      mergeStatus === 'conflict'
        ? (reviewSessionId === ''
          ? h('span', { className: 'vibe-field-hint' }, DISPATCH_TEXT.reviewHint)
          : h('div', { className: 'vibe-field-hint', 'data-vibe-task-review-created': reviewSessionId },
            DISPATCH_TEXT.reviewCreatedHint,
            openSession === null
              ? h('span', { className: 'vibe-field-hint' }, '（' + DISPATCH_TEXT.openSessionUnavailable + '会话：' + reviewSessionId + '）')
              : null))
        : null,
    ),
  )
}

function TaskDetail(props) {
  const task = props.task
  const draft = props.draft
  // 新建态（a-6）：任务还不存在，删除 / 派单 / 会话 / 活动时间线都没有意义；字段与校验仍用这一份。
  const creating = asString(props.mode) === 'create'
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
  // R-85（提案 0081）：这次新建是被「把项目卡拖进待办块」带进来的吗？只在新建态、且预选值还没被改掉时
  // 才算 seeded——用户把项目改选成别的，来源说明与徽标一起自动收起（不留一句与现状矛盾的话）。
  const seededProjectPath = asString(props.seedProjectPath).trim()
  const seeded = creating && seededProjectPath !== '' && asString(draft.projectPath) === seededProjectPath
  // 容器不同、语义不同（R-74）：看板里是页内抽屉（dialog），详情弹层里卡片本身就是 dialog，
  // 这层退成带名字的 form 地标——不嵌套两层对话框，字段与布局完全不变。
  const role = asString(props.role) === '' ? 'dialog' : asString(props.role)
  const field = (label, control) => h('div', { className: 'vibe-task-field' },
    h('span', { className: 'vibe-field-label' }, label),
    control,
  )
  return h('aside', {
    className: 'vibe-task-drawer',
    'data-vibe-task-drawer': creating ? 'new' : task.id,
    ...(creating ? { 'data-vibe-task-create-mode': '' } : {}),
    role,
    'aria-label': creating
      ? '新建任务'
      : '任务详情：' + (task.title === '' ? '未命名任务' : task.title),
  },
    h('div', { className: 'vibe-task-drawer-head' },
      h('h3', { className: 'vibe-task-drawer-title' }, creating ? '新建任务' : (deleted ? '任务详情（已删除）' : '任务详情')),
      seeded
        ? h('span', { className: 'vibe-badge', 'data-tone': 'muted', 'data-vibe-task-seeded': '' }, '来自项目卡拖动')
        : null,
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
      ...(creating ? { placeholder: '任务标题（必填）' } : {}),
      spellCheck: false,
      autoComplete: 'off',
      onChange: (event) => props.onChange('title', taskEventValueOf(event)),
    })),
    // v0.66.0 / R-79：正文由 TaskBodyField 承载（同一份 kernel `/` 技能检索；只开 skill，@ 暂不接）。
    field('正文（纯文本）', h(TaskBodyField, {
      value: draft.body,
      projectPath: draft.projectPath,
      disabled: deleted,
      onChange: (text) => props.onChange('body', text),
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
        // 编辑态点状态 = 立刻 move（既有口径）；新建态只是草稿的初始分组，等「创建任务」一起提交。
        onChange: (event) => {
          const next = taskEventValueOf(event)
          if (creating) {
            props.onChange('statusGroup', next)
            return
          }
          props.onMove(task, next)
        },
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
    field('项目', h(Fragment, null,
      h('select', {
        className: 'vibe-select',
        'data-vibe-task-field': 'project',
        value: draft.projectPath,
        disabled: deleted,
        onChange: (event) => props.onChange('projectPath', taskEventValueOf(event)),
      }, projectOptions.map((option) => h('option', { key: option.value, value: option.value }, option.label))),
      // 预选值不是用户自己挑的，就必须写清来源（设计稿 --task-drag-create.html 的 link-note）。
      seeded
        ? h('p', { className: 'vibe-task-seeded-note', 'data-vibe-task-project-seeded': '' },
          '已按拖动自动关联 ', h('code', { className: 'vibe-code' }, seededProjectPath), '；改选别的项目即可')
        : null,
    )),
    creating ? null : h('div', { className: 'vibe-task-handoff' },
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
      creating
        ? h('button', { type: 'button', className: buttonClass('primary'), 'data-vibe-task-create': '', onClick: props.onSave }, '创建任务')
        : (deleted
          ? h('button', { type: 'button', className: buttonClass('primary'), 'data-vibe-task-restore': '', onClick: props.onRestore }, '恢复')
          : h('button', { type: 'button', className: buttonClass('primary'), 'data-vibe-task-save': '', onClick: props.onSave }, '保存修改')),
      creating
        ? h('button', { type: 'button', className: buttonClass('secondary'), 'data-vibe-task-cancel': '', onClick: props.onClose }, '取消')
        : (deleted
          ? null
          : h('button', { type: 'button', className: buttonClass('secondary'), 'data-vibe-task-delete': '', onClick: props.onDelete }, '删除')),
    ),
    creating ? null : h('div', { className: 'vibe-task-field', 'data-vibe-task-sessions': latestSessionId },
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
    creating ? null : worktreeSectionOf(task, props),
    creating ? null : h('div', { className: 'vibe-task-field' },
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
