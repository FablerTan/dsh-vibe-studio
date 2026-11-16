/**
 * dsh-vibe-studio — tasks 能力 View：任务详情弹层宿主（R-74 / 提案 0070；v0.62.0 加新建模式）
 *
 * 主页待办行点开 → 组合根挂进 `OverlayDialog`（`size: 'detail'`）→ 本组件：
 *  1. 用看板同一份 `useTasks`（写动作 / 409 自动重拉 / 派单会话都在那一处，不新增第三份写口径）；
 *  2. 挂载即 `openTask(seed)` 读单条：正文 / 标签 / 优先级 / 活动时间线都不在待办投影里；
 *  3. 详情到达后由 `taskDraftOf` 初始化草稿——只在「首次拿到这条任务」时同步一次，轮询不覆盖输入；
 *  4. 直接渲染现成的 `TaskDetail`（看板右侧抽屉同一组件），字段 / 校验 / 文案一份实现（INV-1）。
 *
 * v0.62.0（画布标注 a-6）：「＋ 新建任务」也走这个弹层——`mode: 'create'` 时**不读单条**，
 * 草稿从 `emptyTaskDraft` 起步，「创建任务」调同一个 `useTasks().create`（幂等 token / 错误提示照旧），
 * 成功后由组合根关弹层并重拉主页。主页待办块里的就地输入行（`WorkbenchComposer`）随之退役。
 * 新建是任务库里真实存在的一条，所以状态 / 优先级 / 标签 / 项目一次就能填完，不必先建后改。
 * R-85（提案 0081）：新建态多收一个可选 `seedProjectPath`——把项目卡拖进待办块时由组合根带上，
 * 草稿一开局就预选这个项目；空串时行为与原来完全一致（不新增第二个新建入口）。
 *
 * 与相邻文件的分工：本文件是**弹层宿主**（持有 hooks 与动作接线），
 * `task-detail.js` 是纯展示 + 受控字段，`task-board-panel.js` 是把同一个展示组件放进看板抽屉的那层。
 * 可见性判定复用看板那条 `tasksPageHidden`（同一份 DOM 读取，不写第二份）。
 */

function TaskDetailPanel(props) {
  const creating = asString(props.mode) === 'create'
  const taskId = asString(props.taskId).trim()
  const projects = Array.isArray(props.projects) ? props.projects : []
  const openSession = typeof props.openSession === 'function' ? props.openSession : null
  // 新建态不轮询任务清单（没有任何东西要靠刷新看）；编辑态保持看板那套 5s 静默重拉。
  const source = useTasks({ pollIntervalMs: creating ? 0 : props.pollIntervalMs, isHidden: tasksPageHidden })
  // R-85（提案 0081）：把项目卡拖进待办块时，组合根带上 `seedProjectPath`——新建态的草稿一开局就把它
  // 填进「项目」，用户不用再在下拉里找一次。空串（点「＋ 新建任务」进来的）与原来完全一致。
  const seedProjectPath = asString(props.seedProjectPath).trim()
  const [draft, setDraft] = useState(() => {
    const base = emptyTaskDraft('backlog')
    return seedProjectPath === '' ? base : { ...base, projectPath: seedProjectPath }
  })
  const [loadedId, setLoadedId] = useState('')
  // 新建态的本地表单提示（标题必填）；host 判定失败（长度 / 枚举）走 source.actionError 的 ErrorBox。
  const [issue, setIssue] = useState('')
  // 已用「完整任务」初始化过草稿的 id：种子只是首帧占位，详情回来后要换掉（否则标签 / 优先级一直是空的）。
  const [fullSynced, setFullSynced] = useState('')
  // 用户动过字段吗？动过就不再回填（不能拿网络回来的值覆盖正在输入的草稿）。
  const dirtyRef = useRef(false)
  // v0.65.1：创建复核会话是异步动作，等 host 回来的这段时间按钮必须禁用（防连点建多个会话）。
  const [reviewBusy, setReviewBusy] = useState(false)
  const closeRef = useRef(null)

  // 从主页行带过来的种子（待办投影只有 id / revision / 状态组 / 标题）：先渲染，再读单条补齐。
  const seedRevision = typeof props.revision === 'number' && Number.isFinite(props.revision) ? props.revision : 0
  const seedStatus = asString(props.statusGroup) === '' ? 'backlog' : asString(props.statusGroup)
  const seedTitle = asString(props.title)
  const openTaskOf = source.openTask
  // 种子**先归一化**再交给 useTasks：`openTask` 会把它原样塞进 `detail.task` 当首帧数据，
  // 而待办投影只有 id / revision / 状态组 / 标题——未归一化的对象缺 labels 等字段，
  // 后面 `taskDraftOf` / 详情渲染就会炸（v0.58.1 的真实事故：宿主错误边界把整页变成空白）。
  // 注意：种子是**每次现做**的对象，不能进依赖数组（否则每帧新身份 → effect 反复触发 → 无限重渲染）。
  const seedTaskOf = () => normalizeTask({ id: taskId, title: seedTitle, statusGroup: seedStatus, revision: seedRevision })

  useEffect(() => {
    if (creating) return
    if (taskId === '') return
    const seed = seedTaskOf()
    if (seed === null) return
    openTaskOf(seed)
  }, [creating, taskId, seedTitle, seedStatus, seedRevision, openTaskOf])

  // 无障碍：打开后焦点落到「关闭」（与看板抽屉同口径；拿不到真实 DOM 时静默跳过，探针不炸）。
  useEffect(() => {
    const node = closeRef.current
    if (node !== null && node !== undefined && typeof node.focus === 'function') node.focus()
  }, [taskId])

  const detail = creating ? null : source.detail
  const detailId = detail === null || detail === undefined ? '' : asString(detail.id)
  // 与看板一致：先用列表里的最新任务（写动作返回后会被替换），拿不到再退回详情里的那条。
  const found = creating ? undefined : source.tasks.find((item) => item.id === taskId)
  const loaded = found !== undefined
    ? found
    : (detail === null || detail === undefined ? null : detail.task)
  const seedTask = creating ? null : seedTaskOf()
  const viewTask = loaded === null || loaded === undefined
    ? (seedTask === null ? { id: taskId } : seedTask)
    : loaded
  const detailLoading = detail === null || detail === undefined ? false : detail.loading === true
  const taskReady = loaded !== null && loaded !== undefined && detailId === taskId

  // v0.65.1：复核会话完成后 host 自动把任务转「已完成」；状态下拉跟着任务库走，不停在旧值上。
  const loadedStatus = loaded === null || loaded === undefined ? '' : asString(loaded.statusGroup)
  useEffect(() => {
    if (creating === true || loadedStatus === '') return
    setDraft((current) => (current.statusGroup === loadedStatus ? current : { ...current, statusGroup: loadedStatus }))
  }, [creating, loadedStatus])

  // 草稿同步分两步（v0.58.1）：
  //  ① 首帧先用手上这条（可能只是待办投影的四字段种子）把标题画出来；
  //  ② 详情回来（loading=false）且用户还没动过字段时，换成完整任务的值——
  //     否则慢网下打开一条任务会看到空的标签 / 优先级（种子没有这些字段）。
  // 保存 / 删除 / 恢复 / 派单之后由各自动作的返回值再同步。
  useEffect(() => {
    if (creating) return
    if (loaded === null || loaded === undefined || detailId !== taskId) return
    if (loadedId !== taskId) {
      setDraft(taskDraftOf(loaded))
      setLoadedId(taskId)
      return
    }
    if (fullSynced === taskId) return
    if (detailLoading === true) return
    if (dirtyRef.current === true) {
      setFullSynced(taskId)
      return
    }
    setDraft(taskDraftOf(loaded))
    setFullSynced(taskId)
  }, [creating, loaded, detailId, taskId, loadedId, fullSynced, detailLoading])

  const changeDraft = (field, value) => {
    dirtyRef.current = true
    if (issue !== '') setIssue('')
    setDraft((current) => ({ ...current, [field]: value }))
  }
  const save = async () => {
    if (!taskReady) return
    const updated = await source.update(viewTask, draft)
    if (updated !== null && updated !== undefined) setDraft(taskDraftOf(updated))
  }
  // 新建（a-6）：标题客户端先拦一次（空标题不发请求），其余规则仍由 host 判定（INV-1）。
  const create = async () => {
    if (asString(draft.title).trim() === '') {
      setIssue('先填标题。')
      return
    }
    setIssue('')
    const created = await source.create(draft)
    if (created === null || created === undefined) return
    if (typeof props.onCreated === 'function') props.onCreated(created)
  }
  const moveTo = async (task, statusGroup) => {
    if (!taskReady) return
    const updated = await source.move(viewTask, statusGroup)
    if (updated !== null && updated !== undefined) {
      setDraft((current) => ({ ...current, statusGroup: updated.statusGroup }))
    }
  }
  const remove = async () => {
    if (!taskReady) return
    await source.remove(viewTask)
  }
  const restore = async () => {
    if (!taskReady) return
    const done = await source.restore(viewTask)
    if (done === true) setDraft(taskDraftOf(viewTask))
  }
  const merge = async (task) => {
    const result = await source.merge(task)
    if (result !== null && result !== undefined && result.task !== null && result.task !== undefined) {
      setDraft(taskDraftOf(result.task))
    }
  }
  const preflight = async (task) => {
    await source.preflightMerge(task)
  }
  const reclaim = async (task) => {
    const result = await source.reclaimWorktree(task)
    if (result !== null && result !== undefined && result.task !== null && result.task !== undefined) {
      setDraft(taskDraftOf(result.task))
    }
  }
  const review = async (task) => {
    // v0.65.1：正在创建时忽略重复点击；host 侧同样按 reviewSessionId 幂等（双保险）。
    if (reviewBusy) return
    setReviewBusy(true)
    try {
      const result = await source.reviewConflict(task)
      if (result !== null && result !== undefined && result.task !== null && result.task !== undefined) {
        setDraft(taskDraftOf(result.task))
      }
    } finally {
      setReviewBusy(false)
    }
  }
  const handoff = async () => {
    if (!taskReady) return
    const result = await source.handoff(viewTask)
    if (result !== null && result !== undefined && result.task !== null && result.task !== undefined) {
      setDraft(taskDraftOf(result.task))
    }
  }

  if (creating) {
    // 新建态：任务还不存在，所以不给删除 / 恢复 / 派单 / 会话 / 活动时间线；字段与校验仍是同一份 TaskDetail。
    const blank = normalizeTask({ id: 'new', statusGroup: draft.statusGroup })
    return h('div', { className: 'vibe-root', 'data-vibe-task-detail-panel': 'new' },
      source.actionError === null || source.actionError === undefined
        ? null
        : h(ErrorBox, { error: source.actionError, title: '新建任务失败', fallback: '新建任务失败；请重试。' }),
      issue === ''
        ? null
        : h('p', { className: 'vibe-field-hint', role: 'alert', 'data-vibe-task-issue': '' }, issue),
      h(TaskDetail, {
        task: blank === null ? { id: 'new' } : blank,
        draft,
        // 弹层卡片本身已是 role="dialog"：里面这层退成带名字的 form 地标，不嵌套两层对话框。
        role: 'form',
        mode: 'create',
        seedProjectPath,
        activity: [],
        loading: false,
        error: null,
        projects,
        openSession,
        handoffSession: null,
        closeRef,
        onChange: changeDraft,
        onHandoff: handoff,
        onMove: moveTo,
        onSave: create,
        onDelete: remove,
        onRestore: restore,
        onClose: props.onClose,
      }),
    )
  }

  if (taskId === '') {
    return h('div', { className: 'vibe-root', 'data-vibe-task-detail-panel': '' },
      h('p', { className: 'vibe-field-hint' }, '没拿到这条待办的 id；关掉弹层后重试。'),
    )
  }

  return h('div', { className: 'vibe-root', 'data-vibe-task-detail-panel': taskId },
    source.actionError === null || source.actionError === undefined
      ? null
      : h(ErrorBox, { error: source.actionError, title: '操作失败', fallback: '任务操作失败；请重试。' }),
    source.notice === '' ? null : h(NoticeBar, null, source.notice),
    h(TaskDetail, {
      task: viewTask,
      draft,
      // 弹层卡片本身已是 role="dialog"：里面这层退成带名字的 form 地标，不嵌套两层对话框。
      role: 'form',
      activity: detail === null || detail === undefined ? [] : detail.activity,
      loading: detail === null || detail === undefined ? false : detail.loading,
      error: detail === null || detail === undefined ? null : detail.error,
      projects,
      openSession,
      handoffSession: source.handoffSession,
      reviewBusy,
      closeRef,
      onChange: changeDraft,
      onHandoff: handoff,
      onMove: moveTo,
      onSave: save,
      onDelete: remove,
      onRestore: restore,
      onMerge: merge,
      onPreflight: preflight,
      onReclaim: reclaim,
      onReview: review,
      onClose: props.onClose,
    }),
  )
}
