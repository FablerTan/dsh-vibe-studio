/**
 * dsh-vibe-studio — client View：工作台主页（R-70 / 提案 0066，设计稿 = .vibe-studio/sketch/vibe-studio-workbench.html）
 *
 * 跨项目一屏：左栏「正在运行的会话 + 全部项目」，右栏「待办」（按状态分组，进行中 / 已完成折叠）。
 * v0.55.0（R-71）：待办块头「任务管理」按钮打开完整看板弹层（这里只发一个回调，不自己渲染看板）。
 * 纯展示 + 页内局部状态（折叠 / 新建待办草稿 / 任务编辑弹层 / 瞬时提示）；
 * 取数与刷新由 useWorkbench 注入（props.workbench），写动作全部经组合根注入的回调（能力之间零 import）。
 *
 * 纪律：不重算聚合口径（host 一处，INV-1）；跳会话 / 打开项目 / 新建都只调注入回调；
 * 瞬时提示走浮层（坑库 P-1：提示不得改变既有元素的几何位置）；颜色 / 圆角走 theme.js 的令牌类名（D22）。
 */

/** 页面是否隐藏（View 层的 DOM 读取；拿不到 document 时视为可见，探针不炸）。 */
function workbenchPageHidden() {
  return typeof document !== 'undefined' && document !== null && document.hidden === true
}

/** 项目路径 / 名称的展示兜底（不猜 host 口径，只取已有字段）。 */
function workbenchProjectNameOf(todo) {
  const name = asString(todo.projectName).trim()
  return name === '' ? '未分配' : name
}

/** 分组：待办 / 待复核 / 就绪三组各画一个块；进行中 / 已完成 / 已取消只出计数。 */
const WORKBENCH_VISIBLE_GROUPS = [
  { key: 'backlog', label: '待办', action: '转就绪' },
  { key: 'review', label: '待复核', action: '查看' },
  { key: 'ready', label: '就绪', action: '派单' },
]

function WorkbenchTodoRow(props) {
  const todo = props.todo
  const busy = props.busy === true
  return h('li', { className: 'vibe-wb-row' },
    h('span', { className: 'vibe-wb-row-title' }, todo.title),
    h('span', { className: 'vibe-wb-row-project' }, workbenchProjectNameOf(todo)),
    h('button', {
      type: 'button',
      className: buttonClass('secondary'),
      'data-vibe-wb-todo-action': todo.statusGroup,
      'data-vibe-wb-task': todo.taskId,
      disabled: busy,
      onClick: () => props.onAction(todo),
    }, busy ? '处理中…' : props.actionLabel),
  )
}

/** 折叠组：进行中 / 已完成 / 已取消 —— 只给计数与展开，不在首屏铺行。 */
function WorkbenchCollapsedGroup(props) {
  const counts = props.counts
  const inProgress = counts.in_progress
  const done = counts.done
  const cancelled = counts.cancelled
  if (inProgress + done + cancelled === 0) return null
  return h('button', {
    type: 'button',
    className: 'vibe-wb-toggle',
    'data-vibe-wb-collapsed': props.open === true ? 'open' : 'closed',
    onClick: props.onToggle,
  },
    h('span', null, '进行中 ' + String(inProgress) + ' · 已完成 ' + String(done) +
      (cancelled === 0 ? '' : ' · 已取消 ' + String(cancelled))),
    h('span', { className: 'vibe-wb-toggle-hint' }, props.open === true
      ? h(Fragment, null, '收起', h(Icon, { name: 'chevron-up' }))
      : h(Fragment, null, '展开', h(Icon, { name: 'chevron-down' }))),
  )
}

/** 折叠展开后的行：只读，给标题 / 项目 / 时间（不提供写动作：进行中与已完成由任务库自己的流程推进）。 */
function WorkbenchQuietRow(props) {
  const todo = props.todo
  return h('li', { className: 'vibe-wb-row vibe-wb-row--quiet' },
    h('span', { className: 'vibe-wb-row-title' }, todo.title),
    h('span', { className: 'vibe-wb-row-project' }, workbenchProjectNameOf(todo)),
    h('span', { className: 'vibe-wb-row-time' }, todo.updatedAt === '' ? '' : todo.updatedAt.slice(0, 10)),
  )
}

function WorkbenchSessionRow(props) {
  const session = props.session
  const dirName = workbenchDirNameOf(session.cwd)
  const relative = workbenchRelativeText(session.updatedAt)
  return h('li', null,
    h('button', {
      type: 'button',
      className: 'vibe-wb-row vibe-wb-row--button',
      'data-vibe-wb-session': session.sessionId,
      title: session.cwd,
      onClick: () => props.onOpen(session),
    },
      h('span', { className: 'vibe-wb-badge vibe-wb-badge--run' },
        h('span', { className: 'vibe-wb-dot', 'aria-hidden': 'true' }),
        '运行中'),
      h('span', { className: 'vibe-wb-row-title' }, dirName === '' ? session.sessionId : dirName),
      h('span', { className: 'vibe-wb-row-project' }, session.projectName === '' ? '未分配' : session.projectName),
      h('span', { className: 'vibe-wb-row-time' }, relative),
      h('span', { className: 'vibe-wb-go' }, '打开会话 →'),
    ),
  )
}

function WorkbenchProjectRow(props) {
  const project = props.project
  return h('li', null,
    h('button', {
      type: 'button',
      className: 'vibe-wb-row vibe-wb-row--button vibe-wb-row--project',
      'data-vibe-wb-project': project.path,
      // 探针 / 调试定位用的稳定钩子（与旧项目卡同名，便于沿用既有断言）。
      'data-vibe-project': project.path,
      title: '打开项目详情（状态 + 此项目待办）',
      onClick: () => props.onOpen(project),
    },
      h('span', { className: 'vibe-wb-row-title' }, project.displayName),
      h(Badge, { tone: project.state === 'ready' ? 'ok' : project.state === 'invalid' ? 'warn' : 'muted' }, project.stateLabel),
      project.template === '' ? null : h('code', { className: 'vibe-wb-code' }, project.template),
      h('span', { className: 'vibe-wb-row-path' }, project.path),
    ),
  )
}

/** 新建待办：就地录标题（可选绑项目），写的是任务库（与 R-33 同口径，backlog 不自动派单）。 */
function WorkbenchComposer(props) {
  const draft = props.draft
  const projects = props.projects
  return h('div', { className: 'vibe-wb-composer', 'data-vibe-wb-composer': '' },
    h('input', {
      type: 'text',
      className: 'vibe-input',
      placeholder: '待办标题（保存进任务库的「待办」）',
      value: draft.title,
      spellCheck: false,
      autoComplete: 'off',
      'data-vibe-wb-composer-title': '',
      onChange: (event) => props.onChange({ title: eventValueOf(event) }),
    }),
    h('select', {
      className: 'vibe-select',
      value: draft.projectPath,
      'data-vibe-wb-composer-project': '',
      onChange: (event) => props.onChange({ projectPath: eventValueOf(event) }),
    },
      [{ value: '', label: '不关联项目' }].concat(
        projects.map((project) => ({ value: project.path, label: project.displayName })),
      ).map((option) => h('option', { key: 'opt-' + (option.value === '' ? 'none' : option.value), value: option.value }, option.label)),
    ),
    h('div', { className: 'vibe-wb-composer-actions' },
      h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onCancel }, '取消'),
      h('button', {
        type: 'button',
        className: buttonClass('primary'),
        disabled: draft.busy === true,
        onClick: props.onSave,
      }, draft.busy === true ? '保存中…' : '保存'),
    ),
    draft.error === '' || draft.error === undefined || draft.error === null
      ? null
      : h('p', { className: 'vibe-field-hint', role: 'alert' }, draft.error),
  )
}

/** 任务编辑弹层（查看 / 改标题与正文；转就绪也在这里做）。 */
function WorkbenchTaskDialog(props) {
  const editor = props.editor
  return h('div', { className: 'vibe-overlay', 'data-vibe-wb-task-dialog': editor.taskId },
    h('div', { className: 'vibe-overlay-scrim', 'aria-hidden': 'true', onClick: props.onClose }),
    h('div', {
      className: 'vibe-overlay-card',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': '任务详情',
    },
      h('div', { className: 'vibe-overlay-head' },
        h('h3', { className: 'vibe-section-title' }, '任务详情'),
        h(Badge, { tone: editor.statusGroup === 'ready' ? 'ok' : editor.statusGroup === 'review' ? 'warn' : 'muted' },
          WORKBENCH_VISIBLE_GROUPS.concat([{ key: 'in_progress', label: '进行中' }, { key: 'done', label: '已完成' }])
            .filter((group) => group.key === editor.statusGroup)
            .map((group) => group.label)[0] ?? editor.statusGroup),
        h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onClose }, '关闭'),
      ),
      h('label', { className: 'vibe-wb-field' },
        h('span', { className: 'vibe-field-label' }, '标题'),
        h('input', {
          type: 'text',
          className: 'vibe-input',
          value: editor.title,
          spellCheck: false,
          autoComplete: 'off',
          'data-vibe-wb-task-title': '',
          onChange: (event) => props.onChange({ title: eventValueOf(event) }),
        }),
      ),
      h('label', { className: 'vibe-wb-field' },
        h('span', { className: 'vibe-field-label' }, '正文'),
        h('textarea', {
          className: 'vibe-input vibe-wb-textarea',
          rows: 5,
          value: editor.body,
          'data-vibe-wb-task-body': '',
          onChange: (event) => props.onChange({ body: eventValueOf(event) }),
        }),
      ),
      editor.error === '' || editor.error === undefined || editor.error === null
        ? null
        : h('p', { className: 'vibe-field-hint', role: 'alert' }, editor.error),
      h('div', { className: 'vibe-wb-dialog-foot' },
        editor.statusGroup === 'backlog'
          ? h('button', {
            type: 'button',
            className: buttonClass('secondary'),
            disabled: editor.busy === true,
            onClick: props.onMoveReady,
          }, editor.busy === true ? '处理中…' : '转就绪')
          : null,
        h('button', {
          type: 'button',
          className: buttonClass('primary'),
          disabled: editor.busy === true,
          onClick: props.onSave,
        }, editor.busy === true ? '保存中…' : '保存'),
      ),
    ),
  )
}

/** 工作台主页。 */
function WorkbenchPanel(props) {
  const workbench = props.workbench
  const state = workbench.state
  const reload = workbench.reload
  const data = state.data
  const failure = state.error === null || state.error === undefined ? null : state.error
  const loading = data === null && state.phase === 'loading'
  const refreshing = state.phase === 'refreshing'
  const emptyKind = data === null ? null : emptyKindOf(data)
  const [collapsedOpen, setCollapsedOpen] = useState(false)
  const [composer, setComposer] = useState(null)
  const [editor, setEditor] = useState(null)
  const [busyTaskId, setBusyTaskId] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (notice === '') return undefined
    if (typeof setTimeout !== 'function') return undefined
    const timer = setTimeout(() => setNotice(''), 2600)
    return () => {
      if (typeof clearTimeout === 'function') clearTimeout(timer)
    }
  }, [notice])

  const failText = (error, fallback) => errorMessageOf(error, fallback)

  const runTodoAction = async (todo) => {
    if (busyTaskId !== '') return
    setBusyTaskId(todo.taskId)
    try {
      if (todo.statusGroup === 'backlog') {
        await props.onMoveTodo({ taskId: todo.taskId, revision: todo.revision, statusGroup: 'ready' })
        setNotice('已转就绪：' + todo.title)
      } else if (todo.statusGroup === 'review') {
        const task = await props.onReadTodo({ taskId: todo.taskId })
        if (task !== null && task !== undefined) {
          setEditor({
            taskId: todo.taskId,
            revision: typeof task.revision === 'number' ? task.revision : todo.revision,
            title: asString(task.title),
            body: asString(task.body),
            statusGroup: asString(task.statusGroup) === '' ? todo.statusGroup : asString(task.statusGroup),
            busy: false,
            error: '',
          })
        } else {
          setNotice('读不到这条任务（可能已被删除）。')
        }
      } else if (todo.statusGroup === 'ready') {
        const result = await props.onHandoffTodo({ taskId: todo.taskId, revision: todo.revision })
        const sessionId = result !== null && result !== undefined && result.session !== null && result.session !== undefined
          ? asString(result.session.sessionId)
          : ''
        if (sessionId !== '' && typeof props.onOpenSession === 'function') props.onOpenSession(sessionId)
        setNotice(sessionId === '' ? '已派单（会话创建后可在会话列表打开）' : '已派单给 DSH，正在打开会话…')
      }
      await reload()
    } catch (error) {
      setNotice(failText(error, '操作失败。'))
    } finally {
      setBusyTaskId('')
    }
  }

  const saveEditor = async () => {
    if (editor === null) return
    setEditor({ ...editor, busy: true, error: '' })
    try {
      await props.onSaveTodo({
        taskId: editor.taskId,
        revision: editor.revision,
        patch: { title: editor.title.trim(), body: editor.body },
      })
      setEditor(null)
      setNotice('已保存。')
      await reload()
    } catch (error) {
      setEditor({ ...editor, busy: false, error: failText(error, '保存失败。') })
    }
  }

  const moveEditorReady = async () => {
    if (editor === null) return
    setEditor({ ...editor, busy: true, error: '' })
    try {
      await props.onMoveTodo({ taskId: editor.taskId, revision: editor.revision, statusGroup: 'ready' })
      setEditor(null)
      setNotice('已转就绪。')
      await reload()
    } catch (error) {
      setEditor({ ...editor, busy: false, error: failText(error, '转就绪失败。') })
    }
  }

  const saveComposer = async () => {
    if (composer === null) return
    const title = asString(composer.title).trim()
    if (title === '') {
      setComposer({ ...composer, error: '先填标题。' })
      return
    }
    setComposer({ ...composer, busy: true, error: '' })
    try {
      await props.onNewTask({ title, projectPath: composer.projectPath })
      setComposer(null)
      setNotice('已加入待办。')
      await reload()
    } catch (error) {
      setComposer({ ...composer, busy: false, error: failText(error, '新建待办失败。') })
    }
  }

  const counts = data === null ? {} : data.counts
  const hidden = data === null ? {} : data.hidden
  const todoSum = counts.backlog + counts.review + counts.ready
  const projects = data === null ? [] : data.projects

  const header = h('div', { className: 'vibe-head' },
    h('div', { className: 'vibe-heading' },
      h('h2', { className: 'vibe-title' }, '工作台'),
      h('p', { className: 'vibe-subtitle' }, '跨项目一屏：左侧是正在运行的会话与项目，右侧是待办。'),
    ),
    h('div', { className: 'vibe-actions' },
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        disabled: loading || refreshing,
        onClick: reload,
        title: '重读待办与会话（只读）',
      }, h(Icon, { name: 'refresh' }), refreshing ? '刷新中…' : '刷新'),
      h('button', {
        type: 'button',
        className: buttonClass('primary'),
        onClick: props.onNew,
        title: '新建项目 / 纳管已有项目（弹层）',
      }, h(Icon, { name: 'plus' }), '新建项目'),
    ),
  )

  const metaLine = data === null
    ? null
    : h('div', { className: 'vibe-meta' },
      data.parent === null
        ? '未配置扫描目录（config.projectParent；可在「插件」页配置）'
        : '扫描目录：' + data.parent,
      data.projects.length > 0 ? ' · ' + String(data.projects.length) + ' 个项目' : '',
      ' · 待办 ' + String(todoSum) + ' · 运行中 ' + String(data.sessions.length),
    )

  const noticeLine = asString(props.notice) === '' ? null : h(NoticeBar, { tone: 'ok' }, props.notice)
  const staleLine = data !== null && failure !== null
    ? h('div', { className: 'vibe-stale', role: 'status' }, '刷新失败：' + errorMessageOf(failure) + '（下面是上一次的结果）')
    : null

  let body
  if (data === null && failure !== null) {
    body = h(ErrorBox, { error: failure, title: '读不到工作台数据', fallback: '读取工作台失败。' })
  } else if (loading) {
    body = h('div', { className: 'vibe-loading', role: 'status', 'aria-live': 'polite' }, '正在读取工作台…')
  } else if (data !== null) {
    const todoBlock = h('section', { className: 'vibe-wb-block', 'data-vibe-wb-todos': '' },
      h('div', { className: 'vibe-wb-block-head' },
        h('h3', { className: 'vibe-section-title' }, '待办'),
        h('span', { className: 'vibe-wb-count' }, String(todoSum)),
        h('div', { className: 'vibe-wb-block-actions' },
          // v0.55.0（R-71 / 提案 0067）：完整任务管理（五列看板 / 拖拽 / 筛选 / 详情抽屉 / 派单条）在弹层里。
          h('button', {
            type: 'button',
            className: buttonClass('secondary'),
            'data-vibe-wb-open-tasks': '',
            title: '打开任务管理：看板 / 拖拽 / 筛选 / 详情（弹层）',
            onClick: () => {
              if (typeof props.onOpenTasks === 'function') props.onOpenTasks()
            },
          }, '任务管理'),
          h('button', {
            type: 'button',
            className: buttonClass('secondary'),
            'data-vibe-wb-new-task': '',
            onClick: () => setComposer(composer === null ? { title: '', projectPath: '', busy: false, error: '' } : null),
          }, '＋ 新建任务'),
        ),
      ),
      data.todosError === '' ? null : h(WarningBar, { warnings: [data.todosError] }),
      composer === null
        ? null
        : h(WorkbenchComposer, {
          draft: composer,
          projects,
          onChange: (patch) => setComposer({ ...composer, ...patch, error: '' }),
          onCancel: () => setComposer(null),
          onSave: saveComposer,
        }),
      WORKBENCH_VISIBLE_GROUPS.map((group) => {
        const items = data.todos[group.key]
        return h('div', { key: 'group-' + group.key, className: 'vibe-wb-group', 'data-vibe-wb-group': group.key },
          h('div', { className: 'vibe-wb-group-head' },
            h('span', null, group.label),
            h('span', { className: 'vibe-wb-count' }, String(counts[group.key])),
          ),
          items.length === 0
            ? h('p', { className: 'vibe-field-hint' }, group.key === 'backlog' ? '没有待办。' : '没有' + group.label + '的任务。')
            : h('ul', { className: 'vibe-wb-rows' }, items.map((todo) => h(WorkbenchTodoRow, {
              key: todo.taskId,
              todo,
              actionLabel: group.action,
              busy: busyTaskId === todo.taskId,
              onAction: runTodoAction,
            }))),
          hidden[group.key] > 0
            ? h('p', { className: 'vibe-field-hint' }, '还有 ' + String(hidden[group.key]) + ' 条未展示（只在任务库里）。')
            : null,
        )
      }),
      h(WorkbenchCollapsedGroup, {
        counts,
        open: collapsedOpen,
        onToggle: () => setCollapsedOpen(!collapsedOpen),
      }),
      collapsedOpen === true
        ? h('ul', { className: 'vibe-wb-rows' },
          data.todos.in_progress.concat(data.todos.done, data.todos.cancelled)
            .map((todo) => h(WorkbenchQuietRow, { key: 'quiet-' + todo.taskId, todo })),
        )
        : null,
    )

    const sessionBlock = h('section', { className: 'vibe-wb-block', 'data-vibe-wb-sessions': '' },
      h('div', { className: 'vibe-wb-block-head' },
        h('h3', { className: 'vibe-section-title' }, '正在运行'),
        h('span', { className: 'vibe-wb-count' }, String(data.sessions.length)),
      ),
      data.sessionsError === '' ? null : h(WarningBar, { warnings: [data.sessionsError] }),
      data.sessions.length === 0
        ? h('p', { className: 'vibe-field-hint' }, '没有正在运行的会话。')
        : h('ul', { className: 'vibe-wb-rows' }, data.sessions.map((session) => h(WorkbenchSessionRow, {
          key: session.sessionId,
          session,
          onOpen: (item) => props.onOpenSession(item.sessionId),
        }))),
      data.sessionsHidden > 0
        ? h('p', { className: 'vibe-field-hint' }, '还有 ' + String(data.sessionsHidden) + ' 个运行中会话未展示。')
        : null,
    )

    const projectBlock = h('section', { className: 'vibe-wb-block', 'data-vibe-wb-projects': '' },
      h('div', { className: 'vibe-wb-block-head' },
        h('h3', { className: 'vibe-section-title' }, '全部项目'),
        h('span', { className: 'vibe-wb-count' }, String(data.projects.length)),
      ),
      emptyKind !== null
        ? h(EmptyState, { kind: emptyKind, onCreate: props.onNew })
        : h('ul', { className: 'vibe-wb-rows' }, data.projects.map((project) => h(WorkbenchProjectRow, {
          key: project.path,
          project,
          onOpen: props.onOpenProject,
        }))),
      data.warnings.length === 0 ? null : h(WarningBar, { warnings: data.warnings }),
    )

    body = h('div', { className: 'vibe-wb-main' },
      h('div', { className: 'vibe-wb-col vibe-wb-col--todos' }, todoBlock),
      h('div', { className: 'vibe-wb-col vibe-wb-col--rail' }, sessionBlock, projectBlock),
    )
  }

  // 页根必须是 `.vibe-root`（v0.57.3 / 标注 a-4）：它是 13px 正文档的来源，也是滚动层。
  // 别的页（创建 / 纳管 / 项目工作台 / 设置 / 功能图 / 任务看板）都这么套；这一页漏了，
  // 行标题这种「不写 font-size、靠继承」的文字就继承了宿主字号，看着比稿子大一号。
  return h('div', { className: 'vibe-root', 'data-vibe-workbench': '' },
    h('div', { className: 'vibe-page vibe-wb' },
      header,
      metaLine,
      noticeLine,
      staleLine,
      body,
      editor === null ? null : h(WorkbenchTaskDialog, {
        editor,
        onChange: (patch) => setEditor({ ...editor, ...patch, error: '' }),
        onClose: () => setEditor(null),
        onSave: saveEditor,
        onMoveReady: moveEditorReady,
      }),
      notice === '' ? null : h('div', { className: 'vibe-toast', role: 'status', 'data-vibe-wb-notice': '' }, notice),
    ),
  )
}
