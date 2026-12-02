/**
 * dsh-vibe-studio — projects 能力 View：会话视图「项目」（R-117 / 提案 0116）
 *
 * 宿主 `conversation.view` 的一页（与自带 chat / trajectory 并列，同一时刻只渲染激活的那个）：
 * 绑定**当前会话的实际工作目录**，只做两块——本项目待办（只读）+ 技能管理（按钮 + 同页弹窗）。
 *
 * 边界（D103）：读面型伴随视图放这里；编辑型（要边聊边看）仍走右栏 tab。
 * 项目 = 会话 cwd（R-85），解析在 kernel（`useSessionProject`，与画布同一份，INV-1）；
 * 待办读 `GET /projects/item` 的 todos 增量字段；技能走 skills 能力的项目面（D104），
 * HTTP 封装由组合根注入（`props.skillsClient`），本文件不发请求、不碰文件系统（INV-2 / INV-5）。
 */

/** 工具条上的分组计数（只在被管理项目出现；未知组不显示）。 */
function SessionProjectCounts(props) {
  const counts = props.counts === null || props.counts === undefined ? {} : props.counts
  const items = [
    { key: 'todo', label: '待办' },
    { key: 'ready', label: '就绪' },
    { key: 'review', label: '待复核' },
  ]
  return h('div', { className: 'vibe-sp-groups', 'data-vibe-sp-groups': '' },
    items.map((item) => {
      const value = typeof counts[item.key] === 'number' ? counts[item.key] : 0
      return h('span', { key: item.key, className: 'vibe-sp-chip', 'data-vibe-sp-count': item.key }, item.label + ' ' + String(value))
    }),
  )
}

/** 一条待办（只读：编辑 / 派单在左栏任务弹层）。 */
function SessionTodoRow(props) {
  const row = props.row
  const group = asString(row.statusGroup)
  return h('li', { className: 'vibe-sp-todo', 'data-vibe-sp-todo': asString(row.id), 'data-vibe-sp-todo-group': group },
    h('span', { className: 'vibe-sp-dot', 'data-vibe-sp-dot': group, 'aria-hidden': 'true' }),
    h('span', { className: 'vibe-sp-todo-title', title: asString(row.title) }, asString(row.title)),
    h('span', { className: 'vibe-sp-todo-group' }, sessionStatusTextOf(group)),
  )
}

/** 空态 / 错误态共用的「说明 + 动作」块（页面稿的 .blank）。 */
function SessionProjectBlank(props) {
  return h('div', { className: 'vibe-sp-blank', 'data-vibe-sp-blank': asString(props.kind) },
    h('h3', { className: 'vibe-sp-blank-title' }, props.title),
    props.body === undefined || props.body === null ? null : h('p', { className: 'vibe-sp-blank-body' }, props.body),
    props.actions === undefined || props.actions === null ? null : h('div', { className: 'vibe-sp-blank-actions' }, props.actions),
  )
}

/**
 * 会话视图「项目」本体。
 *
 * props：`sessionId`（宿主注入）、`sessions`（座位闭包捕获）、`skillsClient`（组合根注入）、
 * `onOpenWorkbench`（可选：「去纳管 / 打开工作台」用；拿不到就只给文字引导）。
 */
function SessionProjectView(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const project = useSessionProject({ sessionId: source.sessionId, sessions: source.sessions })
  const detail = useProjectDetail({ path: project.projectPath })
  const [skillsOpen, setSkillsOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const state = sessionProjectStateOf({ path: project.projectPath, phase: detail.state.phase, detail: detail.state.detail })
  const loaded = detail.state.detail
  const todos = sessionTodoRowsOf(loaded === null || loaded === undefined ? null : loaded.todos, SESSION_TODO_LIMIT)
  const skillsState = loaded === null || loaded === undefined ? null : loaded.skillsState
  const linkedCount = skillsState === null || skillsState === undefined
    ? 0
    : (Array.isArray(skillsState.entries) ? skillsState.entries : []).filter((entry) => asString(entry.mode) === 'linked').length

  function openWorkbench() {
    if (typeof source.onOpenWorkbench === 'function') {
      const opened = source.onOpenWorkbench()
      setNotice(opened === false ? '工作台面板暂时打不开：从左侧栏进入「工作台」手动操作。' : '')
      return
    }
    setNotice('从左侧栏进入「工作台」，在「全部项目」里点「纳管已有项目」填这个路径。')
  }

  const toolbar = h('div', { className: 'vibe-sp-bar', 'data-vibe-sp-bar': '' },
    state === 'default' ? h(SessionProjectCounts, { counts: todos.counts }) : null,
    state === 'unmanaged' ? h('span', { className: 'vibe-sp-chip vibe-sp-chip--muted', 'data-vibe-sp-unmanaged': '' }, '未纳管 · 非被管理项目') : null,
    state === 'unavailable' ? h(Badge, { tone: 'warn' }, '读面失败') : null,
    state === 'no-cwd' ? h(Badge, { tone: 'muted' }, '没有工作目录') : null,
    h('span', { className: 'vibe-sp-spacer' }),
    h('button', {
      type: 'button',
      className: buttonClass('secondary') + ' vibe-sp-skills-btn',
      'data-vibe-sp-skills-open': '',
      title: '管理这个目录的技能落点（链接 / 副本）',
      onClick() {
        setNotice('')
        setSkillsOpen(true)
      },
    }, '技能', linkedCount > 0 ? h(Badge, { tone: 'ok' }, '链接 ' + String(linkedCount)) : null),
    h('button', {
      type: 'button',
      className: buttonClass('secondary') + ' vibe-sp-refresh',
      'data-vibe-sp-refresh': '',
      disabled: detail.state.phase === 'loading' || detail.state.phase === 'refreshing',
      title: '重新读取这个目录',
      onClick() {
        setNotice('')
        if (typeof detail.reload === 'function') detail.reload()
      },
    }, detail.state.phase === 'loading' || detail.state.phase === 'refreshing' ? '刷新中…' : '刷新'),
  )

  let body
  if (state === 'loading') {
    body = h('section', { className: 'vibe-sp-card', 'data-vibe-sp-loading': '' },
      h('p', { className: 'vibe-sp-hint' }, '正在读取当前会话工作目录…'),
      h('div', { className: 'vibe-sp-skeleton', 'aria-hidden': 'true' }, h('span'), h('span')),
    )
  } else if (state === 'no-cwd') {
    body = h('section', { className: 'vibe-sp-card', 'data-vibe-sp-nocwd': '' },
      h(SessionProjectBlank, {
        kind: 'no-cwd',
        title: '这个会话还没有工作目录',
        body: '会话建立后宿主会给它一个工作目录；目录确认后打开这一页就能看到待办与技能。',
      }),
    )
  } else if (state === 'unavailable') {
    body = h('section', { className: 'vibe-sp-card', 'data-vibe-sp-error': '' },
      h(SessionProjectBlank, {
        kind: 'error',
        title: '读不到这个目录的项目详情',
        body: '插件 host 半身可能不可达（NETWORK）。会话与聊天不受影响，只影响本页的只读数据；技能弹窗仍可用。',
        actions: h('button', {
          type: 'button',
          className: buttonClass('primary'),
          'data-vibe-sp-retry': '',
          onClick() {
            if (typeof detail.reload === 'function') detail.reload()
          },
        }, '重试'),
      }),
      detail.state.error === null || detail.state.error === undefined
        ? null
        : h(ErrorBox, { error: detail.state.error, title: '读取项目详情失败', fallback: '读取这个目录的项目详情失败。' }),
    )
  } else if (state === 'unmanaged') {
    body = h('section', { className: 'vibe-sp-card', 'data-vibe-sp-todos': '', 'data-vibe-sp-unmanaged-todos': '' },
      h('div', { className: 'vibe-sp-card-head' },
        h('h2', { className: 'vibe-sp-card-title' }, '本项目待办'),
        h('span', { className: 'vibe-sp-hint' }, '未纳管目录没有待办'),
      ),
      h(SessionProjectBlank, {
        kind: 'unmanaged',
        title: '这个目录还没有 vibe-studio.json',
        body: h(Fragment, null,
          '待办按被管理项目归属，这个目录（', h('code', { className: 'vibe-sp-code' }, project.projectPath), '）里没有',
          h('code', { className: 'vibe-sp-code' }, 'vibe-studio.json'), '，所以这里是空的。技能管理不受影响：落点默认是这个目录的 ',
          h('code', { className: 'vibe-sp-code' }, '.agents/skills'), '。'),
        actions: h('button', {
          type: 'button',
          className: buttonClass('secondary'),
          'data-vibe-sp-adopt': '',
          onClick: openWorkbench,
        }, '去纳管这个目录'),
      }),
    )
  } else {
    body = h('section', { className: 'vibe-sp-card', 'data-vibe-sp-todos': '' },
      h('div', { className: 'vibe-sp-card-head' },
        h('h2', { className: 'vibe-sp-card-title' }, '本项目待办'),
        h('span', { className: 'vibe-sp-hint' }, '按状态组排 · 最近 ' + String(SESSION_TODO_LIMIT) + ' 条'),
        h('button', {
          type: 'button',
          className: buttonClass('secondary') + ' vibe-sp-ghost',
          'data-vibe-sp-todos-open': '',
          title: '打开左栏工作台（任务弹层在那里）',
          onClick: openWorkbench,
        }, '打开工作台'),
      ),
      todos.rows.length === 0
        ? h('p', { className: 'vibe-sp-hint', 'data-vibe-sp-todos-empty': '' }, '这个项目暂时没有待办（任务面板里的 backlog / ready / review 会出现在这里）。')
        : h('ul', { className: 'vibe-sp-todos', 'data-vibe-sp-todos-list': '' },
          todos.rows.map((row) => h(SessionTodoRow, { key: row.id, row })),
        ),
      todos.hidden > 0 ? h('p', { className: 'vibe-sp-hint' }, '还有 ' + String(todos.hidden) + ' 条没显示：去工作台任务弹层看全部。') : null,
      h('div', { className: 'vibe-sp-foot' },
        h('span', null, '只读 · 数据来自 GET /projects/item'),
        h('span', { className: 'vibe-sp-spacer' }),
        h('span', null, '项目 = 当前会话的工作目录'),
      ),
    )
  }

  return h('div', { className: 'vibe-sp-view', 'data-vibe-sp-view': '', 'data-vibe-sp-state': state },
    toolbar,
    notice === '' ? null : h(NoticeBar, null, notice),
    body,
    skillsOpen
      ? h(SessionSkillsDialog, {
        path: project.projectPath,
        state: state,
        client: source.skillsClient,
        onClose() {
          setSkillsOpen(false)
          if (typeof detail.reload === 'function') detail.reload()
        },
      })
      : null,
  )
}
