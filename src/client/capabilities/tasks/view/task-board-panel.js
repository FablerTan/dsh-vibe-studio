/**
 * dsh-vibe-studio — tasks 能力 View：任务看板页（页头 + 筛选栏 + 5 列 + 抽屉）
 *
 * 唯一持有 tasks hooks 的组件（useTasks 在组件内部调用，不塞进 app.js 壳）：
 * 加载 / 刷新 / 筛选 / 列内新建草稿 / 详情抽屉草稿都在这层；子组件全部是受控纯展示。
 * 动作成功用返回值替换本地任务，409 / 网络失败由 ViewModel 自动重拉并给提示。
 * v0.16.2：卡片整卡拖拽到其他列即改状态（原生 HTML5 DnD，板级持有 draggingId / dragOverColumn）。
 * v0.17.0（R-26）：页头派单条（running/limit + 暂停）、抽屉「交给 DSH」、5s 轮询（间隔可注入；
 * 页面隐藏时跳过——可见性判定留在 View 层，不塞进 ViewModel）。
 * 不写颜色值（样式在 view/theme.js 的 .vibe-board-* / .vibe-task-* 块）。
 */

/** 页面是否隐藏（View 层的 DOM 读取；拿不到 document 时视为可见，探针不炸）。 */
function tasksPageHidden() {
  return typeof document !== 'undefined' && document !== null && document.hidden === true
}

function TaskBoardPanel(props) {
  const projects = Array.isArray(props.projects) ? props.projects : []
  const openSession = typeof props.openSession === 'function' ? props.openSession : null
  const source = useTasks({ pollIntervalMs: props.pollIntervalMs, isHidden: tasksPageHidden })
  const [filters, setFilters] = useState({ search: '', projectPath: '', priority: '', includeCancelled: false })
  const [composerColumn, setComposerColumn] = useState('')
  const [composerDraft, setComposerDraft] = useState(emptyTaskDraft('backlog'))
  const [composerIssues, setComposerIssues] = useState([])
  const [drawerDraft, setDrawerDraft] = useState(emptyTaskDraft('backlog'))
  // v0.16.2 拖拽：拖拽中的任务 id + 当前悬停列（列高亮由列组件按 dragOver 渲染）。
  const [draggingId, setDraggingId] = useState('')
  const [dragOverColumn, setDragOverColumn] = useState('')
  const closeRef = useRef(null)

  const detail = source.detail
  const detailId = detail === null || detail === undefined ? '' : detail.id
  const found = detail === null || detail === undefined
    ? undefined
    : source.tasks.find((task) => task.id === detail.id)
  const drawerTask = detail === null || detail === undefined
    ? null
    : (found === undefined ? detail.task : found)
  const drawerOpen = drawerTask !== null && drawerTask !== undefined
  // v0.65.0：复核会话完成后 host 自动把任务转「已完成」；抽屉状态下拉跟任务库走，不停在旧值上。
  const drawerStatus = drawerTask === null || drawerTask === undefined ? '' : asString(drawerTask.statusGroup)
  useEffect(() => {
    if (drawerOpen !== true || drawerStatus === '') return
    setDrawerDraft((current) => (current.statusGroup === drawerStatus ? current : { ...current, statusGroup: drawerStatus }))
  }, [drawerOpen, drawerStatus])

  // 无障碍：抽屉打开后焦点落到「关闭」按钮（拿不到真实 DOM 时静默跳过，探针不炸）。
  useEffect(() => {
    if (!drawerOpen) return
    const node = closeRef.current
    if (node !== null && node !== undefined && typeof node.focus === 'function') node.focus()
  }, [drawerOpen, detailId])

  const visible = filterTasks(source.tasks, filters)
  const columns = groupByColumn(visible, { includeCancelled: filters.includeCancelled })
  const loading = source.phase === 'loading' && source.tasks.length === 0
  const readError = source.error === undefined ? null : source.error
  const retryable = readError !== null && source.tasks.length === 0

  const changeFilters = (patch) => {
    setFilters((current) => ({ ...current, ...patch }))
    source.clearNotice()
  }

  const startComposer = (columnId) => {
    setComposerColumn(columnId)
    setComposerDraft(emptyTaskDraft(columnId))
    setComposerIssues([])
  }
  const changeComposer = (field, value) => {
    setComposerDraft((current) => ({ ...current, [field]: value }))
  }
  const cancelComposer = () => {
    setComposerColumn('')
    setComposerIssues([])
  }
  const submitComposer = async () => {
    const issues = taskFormIssues(composerDraft)
    setComposerIssues(issues)
    if (issues.length > 0) return
    const task = await source.create(composerDraft)
    if (task !== null) {
      setComposerColumn('')
      setComposerDraft(emptyTaskDraft('backlog'))
      setComposerIssues([])
    }
  }

  const openTask = (task) => {
    setDrawerDraft(taskDraftOf(task))
    source.openTask(task)
  }
  const changeDrawerDraft = (field, value) => {
    setDrawerDraft((current) => ({ ...current, [field]: value }))
  }
  const moveTaskTo = async (task, statusGroup) => {
    const updated = await source.move(task, statusGroup)
    if (updated !== null && updated !== undefined && updated.id === detailId) {
      setDrawerDraft((current) => ({ ...current, statusGroup: updated.statusGroup }))
    }
  }
  const startDrag = (task) => {
    setDraggingId(task.id)
    setDragOverColumn('')
  }
  const endDrag = () => {
    setDraggingId('')
    setDragOverColumn('')
  }
  const dragOverColumnOf = (columnId) => setDragOverColumn(columnId)
  const dragLeaveColumnOf = (columnId) => {
    setDragOverColumn((current) => (current === columnId ? '' : current))
  }
  // 放置：只认拖拽中的任务；同列 / 已清空则不发请求。
  const dropOnColumn = async (columnId) => {
    const task = source.tasks.find((item) => item.id === draggingId)
    setDraggingId('')
    setDragOverColumn('')
    if (task === undefined || task === null || task.statusGroup === columnId) return
    await moveTaskTo(task, columnId)
  }
  const saveDrawer = async () => {
    if (!drawerOpen) return
    const updated = await source.update(drawerTask, drawerDraft)
    if (updated !== null && updated !== undefined) setDrawerDraft(taskDraftOf(updated))
  }
  const deleteDrawer = async () => {
    if (!drawerOpen) return
    await source.remove(drawerTask)
  }
  const restoreDrawer = async () => {
    if (!drawerOpen) return
    const restored = await source.restore(drawerTask)
    if (restored === true) setDrawerDraft(taskDraftOf(drawerTask))
  }
  // 派单：成功后任务已转「进行中」+ 追加 sessionIds，同步抽屉草稿的状态组。
  const handoffDrawer = async () => {
    if (!drawerOpen) return
    const result = await source.handoff(drawerTask)
    if (result !== null && result.task !== null && result.task !== undefined) {
      setDrawerDraft(taskDraftOf(result.task))
    }
  }

  const dispatch = source.dispatch
  const dispatchVisible = dispatch.enabled === true || dispatch.limit > 0
  const dispatchBar = dispatchVisible
    ? h('div', {
      className: 'vibe-dispatch-bar',
      'data-vibe-dispatch': '',
      'data-paused': dispatch.paused === true ? 'true' : 'false',
    },
    h('span', { className: 'vibe-dispatch-count', 'data-vibe-dispatch-count': '' },
      DISPATCH_TEXT.barTitle + ' ' + String(dispatch.running) + '/' + String(dispatch.limit)),
    dispatch.paused === true
      ? h('span', { className: 'vibe-dispatch-state' }, DISPATCH_TEXT.paused)
      : null,
    h('button', {
      type: 'button',
      className: 'vibe-dispatch-toggle',
      'data-vibe-dispatch-toggle': '',
      'aria-pressed': dispatch.paused === true ? 'true' : 'false',
      title: dispatch.paused === true ? '继续自动派单' : '暂停自动派单（已派出的会话仍会回流）',
      onClick: () => source.setPaused(dispatch.paused !== true),
    }, dispatch.paused === true ? DISPATCH_TEXT.resume : DISPATCH_TEXT.pause),
    )
    : null

  const header = h('div', { className: 'vibe-head' },
    h('div', { className: 'vibe-heading' },
      h('h2', { className: 'vibe-title' }, '任务'),
      h('p', { className: 'vibe-subtitle' },
        '看板：5 个状态列，卡片可直接拖拽 / 派单给 DSH；点卡片打开详情抽屉。数据只存在本机，不写项目文件。'),
    ),
    dispatchBar === null ? null : h('div', { className: 'vibe-actions' }, dispatchBar),
  )

  let content
  if (loading) {
    content = h('div', { className: 'vibe-loading', role: 'status', 'aria-live': 'polite' }, '正在读取任务…')
  } else if (retryable) {
    content = h('div', null,
      h(ErrorBox, { error: readError, title: '读不到任务清单', fallback: '读取任务清单失败。' }),
      h('div', { className: 'vibe-footer' },
        h('button', { type: 'button', className: buttonClass('primary'), onClick: source.reload }, '重试'),
      ),
    )
  } else {
    content = h(Fragment, null,
      source.warning === '' ? null : h(WarningBar, { warnings: [source.warning] }),
      source.actionError === null || source.actionError === undefined
        ? null
        : h(ErrorBox, { error: source.actionError, title: '操作失败', fallback: '任务操作失败；请重试。' }),
      source.notice === '' ? null : h(NoticeBar, null, source.notice),
      source.tasks.length === 0
        ? h('div', { className: 'vibe-task-empty', 'data-vibe-task-empty': '' },
          '还没有任务：在任意列点「+ 新建」创建第一条。')
        : null,
      visible.length === 0 && source.tasks.length > 0
        ? h('div', { className: 'vibe-task-board-hint', 'data-vibe-task-filtered': '' },
          '当前筛选条件没有匹配的任务；清空搜索或切换项目 / 优先级试试。')
        : null,
      h('div', { className: 'vibe-board', role: 'group', 'aria-label': '任务看板', 'data-vibe-board': String(columns.length) },
        columns.map((column) => h(TaskColumn, {
          key: column.id,
          column,
          composer: composerColumn === column.id,
          draft: composerDraft,
          issues: composerIssues,
          draggingId,
          dragOver: dragOverColumn === column.id,
          onAdd: startComposer,
          onDraftChange: changeComposer,
          onSubmit: submitComposer,
          onCancel: cancelComposer,
          onOpen: openTask,
          onTaskDragStart: startDrag,
          onTaskDragEnd: endDrag,
          onDragOver: dragOverColumnOf,
          onDragLeave: dragLeaveColumnOf,
          onDrop: dropOnColumn,
        })),
      ),
    )
  }

  return h('div', { className: 'vibe-root', 'data-vibe-studio-tasks': '' },
    h('div', { className: 'vibe-page' },
      header,
      h(TaskFilters, {
        filters,
        projects,
        refreshing: source.phase === 'refreshing',
        onChange: changeFilters,
        onRefresh: source.reload,
      }),
      h('div', { className: 'vibe-body' }, content),
    ),
    drawerOpen
      ? h(TaskDetail, {
        task: drawerTask,
        draft: drawerDraft,
        activity: detail === null || detail === undefined ? [] : detail.activity,
        loading: detail === null || detail === undefined ? false : detail.loading,
        error: detail === null || detail === undefined ? null : detail.error,
        projects,
        openSession,
        handoffSession: source.handoffSession,
        closeRef,
        onChange: changeDrawerDraft,
        onHandoff: handoffDrawer,
        onMove: moveTaskTo,
        onSave: saveDrawer,
        onDelete: deleteDrawer,
        onRestore: restoreDrawer,
        onMerge: (task) => source.merge(task),
        onPreflight: (task) => source.preflightMerge(task),
        onReclaim: (task) => source.reclaimWorktree(task),
        onReview: (task) => source.reviewConflict(task),
        onClose: source.closeTask,
      })
      : null,
  )
}
