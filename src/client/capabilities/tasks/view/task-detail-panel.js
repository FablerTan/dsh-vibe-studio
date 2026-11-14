/**
 * dsh-vibe-studio — tasks 能力 View：单条任务详情弹层宿主（R-74 / 提案 0070）
 *
 * 主页待办行点开 → 组合根挂进 `OverlayDialog`（`size: 'detail'`）→ 本组件：
 *  1. 用看板同一份 `useTasks`（写动作 / 409 自动重拉 / 派单会话都在那一处，不新增第三份写口径）；
 *  2. 挂载即 `openTask(seed)` 读单条：正文 / 标签 / 优先级 / 活动时间线都不在待办投影里；
 *  3. 详情到达后由 `taskDraftOf` 初始化草稿——只在「首次拿到这条任务」时同步一次，轮询不覆盖输入；
 *  4. 直接渲染现成的 `TaskDetail`（看板右侧抽屉同一组件），字段 / 校验 / 文案一份实现（INV-1）。
 *
 * 与相邻文件的分工：本文件是**弹层宿主**（持有 hooks 与动作接线），
 * `task-detail.js` 是纯展示 + 受控字段，`task-board-panel.js` 是把同一个展示组件放进看板抽屉的那层。
 * 可见性判定复用看板那条 `tasksPageHidden`（同一份 DOM 读取，不写第二份）。
 */

function TaskDetailPanel(props) {
  const taskId = asString(props.taskId).trim()
  const projects = Array.isArray(props.projects) ? props.projects : []
  const openSession = typeof props.openSession === 'function' ? props.openSession : null
  const source = useTasks({ pollIntervalMs: props.pollIntervalMs, isHidden: tasksPageHidden })
  const [draft, setDraft] = useState(emptyTaskDraft('backlog'))
  const [loadedId, setLoadedId] = useState('')
  // 已用「完整任务」初始化过草稿的 id：种子只是首帧占位，详情回来后要换掉（否则标签 / 优先级一直是空的）。
  const [fullSynced, setFullSynced] = useState('')
  // 用户动过字段吗？动过就不再回填（不能拿网络回来的值覆盖正在输入的草稿）。
  const dirtyRef = useRef(false)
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
    if (taskId === '') return
    const seed = seedTaskOf()
    if (seed === null) return
    openTaskOf(seed)
  }, [taskId, seedTitle, seedStatus, seedRevision, openTaskOf])

  // 无障碍：打开后焦点落到「关闭」（与看板抽屉同口径；拿不到真实 DOM 时静默跳过，探针不炸）。
  useEffect(() => {
    const node = closeRef.current
    if (node !== null && node !== undefined && typeof node.focus === 'function') node.focus()
  }, [taskId])

  const detail = source.detail
  const detailId = detail === null || detail === undefined ? '' : asString(detail.id)
  // 与看板一致：先用列表里的最新任务（写动作返回后会被替换），拿不到再退回详情里的那条。
  const found = source.tasks.find((item) => item.id === taskId)
  const loaded = found !== undefined
    ? found
    : (detail === null || detail === undefined ? null : detail.task)
  const seedTask = seedTaskOf()
  const viewTask = loaded === null || loaded === undefined
    ? (seedTask === null ? { id: taskId } : seedTask)
    : loaded
  const detailLoading = detail === null || detail === undefined ? false : detail.loading === true
  const taskReady = loaded !== null && loaded !== undefined && detailId === taskId

  // 草稿同步分两步（v0.58.1）：
  //  ① 首帧先用手上这条（可能只是待办投影的四字段种子）把标题画出来；
  //  ② 详情回来（loading=false）且用户还没动过字段时，换成完整任务的值——
  //     否则慢网下打开一条任务会看到空的标签 / 优先级（种子没有这些字段）。
  // 保存 / 删除 / 恢复 / 派单之后由各自动作的返回值再同步。
  useEffect(() => {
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
  }, [loaded, detailId, taskId, loadedId, fullSynced, detailLoading])

  const changeDraft = (field, value) => {
    dirtyRef.current = true
    setDraft((current) => ({ ...current, [field]: value }))
  }
  const save = async () => {
    if (!taskReady) return
    const updated = await source.update(viewTask, draft)
    if (updated !== null && updated !== undefined) setDraft(taskDraftOf(updated))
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
  const handoff = async () => {
    if (!taskReady) return
    const result = await source.handoff(viewTask)
    if (result !== null && result !== undefined && result.task !== null && result.task !== undefined) {
      setDraft(taskDraftOf(result.task))
    }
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
      closeRef,
      onChange: changeDraft,
      onHandoff: handoff,
      onMove: moveTo,
      onSave: save,
      onDelete: remove,
      onRestore: restore,
      onClose: props.onClose,
    }),
  )
}
