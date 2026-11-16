/**
 * dsh-vibe-studio — client View：工作台主页（R-70 / 提案 0066，设计稿 = .vibe-studio/sketch/vibe-studio-workbench.html）
 *
 * 跨项目一屏：左栏「正在运行的会话 + 全部项目」，右栏「待办」（按状态分组，进行中 / 已完成折叠）。
 * v0.55.0（R-71）：待办块头「任务管理」按钮打开完整看板弹层（这里只发一个回调，不自己渲染看板）。
 * v0.58.0（R-74）：待办行标题区本身就是按钮——点开单条详情弹层（详情只由 tasks 能力的 `TaskDetail` 渲染，
 * 主页自带的简化编辑器退役，这里不再持有任务草稿）；行内快动作仍只做本组动作。
 * v0.62.0（画布标注 a-6）：块头「＋ 新建任务」不再在块内展开输入行，改成**打开任务详情弹层的新建模式**
 * （同一份 `TaskDetail` / 同一份 `useTasks().create`）；`WorkbenchComposer` 与它的草稿状态一并退役，
 * 这一页因此不再持有任何任务草稿，只发回调。
 * 纯展示 + 页内局部状态（折叠 / 瞬时提示）；
 * 取数与刷新由 useWorkbench 注入（props.workbench），写动作全部经组合根注入的回调（能力之间零 import）。
 *
 * v0.67.0（R-80 / 提案 0076）：「正在运行」行改成官方会话列表的口径——状态点（ongoing 旋转环 /
 * warning 琥珀点）替代「运行中」徽标，标题优先显示会话名（无标题退回目录名），会话名与项目名之间
 * 画一条时间线分段进度条；会话没有时间线（`progress === null`）就不渲染进度条。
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
  // v0.58.0（R-74）：待复核原先只有一个「查看」按钮（打开主页自带的简化编辑器）；
  // 行标题区现在直接开详情弹层，这个按钮成了多余的第二个入口，删掉。
  { key: 'review', label: '待复核', action: '' },
  { key: 'ready', label: '就绪', action: '派单' },
]

/**
 * 待办行（R-74）：标题区 = 打开「任务详情」弹层的按钮（`data-vibe-wb-open-task`），
 * 快动作是它的兄弟节点——两个交互元素不嵌套，点快动作不会顺带开弹层。
 */
function WorkbenchTodoRow(props) {
  const todo = props.todo
  const busy = props.busy === true
  const actionLabel = asString(props.actionLabel)
  return h('li', { className: 'vibe-wb-row vibe-wb-row--todo' },
    h('button', {
      type: 'button',
      className: 'vibe-wb-row-main',
      'data-vibe-wb-open-task': todo.taskId,
      title: '打开任务详情（优先级 / 标签 / 活动时间线 / 交给 DSH）',
      // 组合根没接线时点了不炸（INV-3；接线漏传见 projects/pages.js 头部注释）。
      onClick: () => {
        if (typeof props.onOpen === 'function') props.onOpen(todo)
      },
    },
      h('span', { className: 'vibe-wb-row-title' }, todo.title),
      h('span', { className: 'vibe-wb-row-project' }, workbenchProjectNameOf(todo)),
    ),
    actionLabel === ''
      ? null
      : h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        'data-vibe-wb-todo-action': todo.statusGroup,
        'data-vibe-wb-task': todo.taskId,
        disabled: busy,
        onClick: () => props.onAction(todo),
      }, busy ? '处理中…' : actionLabel),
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

/** 状态点的读屏 / 悬停文案（与 DSH 官方会话列表同义；未读态先留好，等读面支持再接）。 */
const WORKBENCH_STATUS_LABELS = {
  ongoing: '运行中',
  warning: '等待你确认',
  done: '已完成（未读）',
  error: '运行失败（未读）',
  idle: '空闲',
}

/** 行首状态点：ongoing 是官方同款旋转环，其余是实心点（颜色由 theme.js 的 data-state 规则给）。 */
function WorkbenchSessionStatus(props) {
  const state = asString(props.status) === '' ? 'ongoing' : asString(props.status)
  const label = WORKBENCH_STATUS_LABELS[state] ?? '运行中'
  return h('span', {
    className: 'vibe-wb-state',
    'data-state': state,
    'data-vibe-wb-status': state,
    role: 'img',
    'aria-label': label,
    title: label,
  }, h('span', { className: 'vibe-wb-state-core', 'aria-hidden': 'true' }))
}

/**
 * 时间线进度条（R-80）：host 已按官方时间线的权重口径算好 `value / parts`，
 * 这里只把四段画出来；没有时间线时调用方根本不渲染本组件。
 */
function WorkbenchSessionProgress(props) {
  const progress = props.progress
  const percent = Math.round(progress.value * 100)
  const counts = progress.total > 0
    ? '（' + String(progress.done) + '/' + String(progress.total) + ' 个任务）'
    : ''
  const label = (progress.title === '' ? '时间线进度 ' : '时间线「' + progress.title + '」进度 ') +
    String(percent) + '%' + counts
  const parts = progress.parts ?? null
  return h('span', {
    className: 'vibe-wb-progress',
    role: 'progressbar',
    'data-vibe-wb-progress': progress.status,
    'aria-valuemin': 0,
    'aria-valuemax': 100,
    'aria-valuenow': percent,
    'aria-valuetext': label,
    'aria-label': label,
    title: label,
  },
    parts === null
      ? h('span', {
        className: 'vibe-wb-progress-fill',
        style: { width: String(percent) + '%' },
        'aria-hidden': 'true',
      })
      : ['done', 'active', 'pending', 'blocked'].map((key) => {
        const width = parts[key]
        return width <= 0 ? null : h('span', {
          key,
          'data-part': key,
          style: { width: String(width * 100) + '%' },
          'aria-hidden': 'true',
        })
      }),
  )
}

function WorkbenchSessionRow(props) {
  const session = props.session
  const dirName = workbenchDirNameOf(session.cwd)
  const fallback = dirName === '' ? session.sessionId : dirName
  // R-80：有会话标题就显示标题；没有标题退回目录名（原行为），再退回 sessionId。
  const title = asString(session.title) === '' ? fallback : session.title
  const relative = workbenchRelativeText(session.updatedAt)
  return h('li', null,
    h('button', {
      type: 'button',
      className: 'vibe-wb-row vibe-wb-row--button',
      'data-vibe-wb-session': session.sessionId,
      title: session.cwd,
      onClick: () => props.onOpen(session),
    },
      h(WorkbenchSessionStatus, { status: session.status }),
      h('span', { className: 'vibe-wb-row-title', title }, title),
      session.progress === null || session.progress === undefined
        ? null
        : h(WorkbenchSessionProgress, { progress: session.progress }),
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

  const counts = data === null ? {} : data.counts
  const hidden = data === null ? {} : data.hidden
  const todoSum = counts.backlog + counts.review + counts.ready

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
          // v0.62.0（画布标注 a-6）：不再就地展开输入行——点开任务详情弹层的新建模式，
          // 标题 / 正文 / 优先级 / 状态 / 标签 / 项目一次填完（写请求与幂等 token 都在弹层里，这里只发回调）。
          h('button', {
            type: 'button',
            className: buttonClass('secondary'),
            'data-vibe-wb-new-task': '',
            title: '新建任务：弹层里一次填完标题 / 正文 / 优先级 / 状态 / 标签 / 项目',
            onClick: () => {
              if (typeof props.onNewTask === 'function') props.onNewTask()
            },
          }, '＋ 新建任务'),
        ),
      ),
      data.todosError === '' ? null : h(WarningBar, { warnings: [data.todosError] }),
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
              // R-74：行标题区 → 组合根的单条详情弹层（详情由 tasks 能力渲染，这里不碰任务字段）。
              onOpen: props.onOpenTaskDetail,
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
  // 页根必须是 `.vibe-root`（v0.57.3 / 标注 a-4）：它是 13px 正文档的来源，也是滚动层。
  // 别的页（创建 / 纳管 / 项目工作台 / 设置 / 功能图 / 任务看板）都这么套；这一页漏了，
  // 行标题这种「不写 font-size、靠继承」的文字就继承了宿主字号，看着比稿子大一号。
  // v0.62.1：瞬时提示挪到页容器外——`.vibe-page.vibe-wb` 现在是尺寸容器（contain: layout），
  // 放在里面会让 `position: fixed` 改成相对这张卡定位，提示跑到内容底部而不是视口底部。
  return h('div', { className: 'vibe-root', 'data-vibe-workbench': '' },
    h('div', { className: 'vibe-page vibe-wb' },
      header,
      metaLine,
      noticeLine,
      staleLine,
      body,
    ),
    notice === '' ? null : h('div', { className: 'vibe-toast', role: 'status', 'data-vibe-wb-notice': '' }, notice),
  )
}
