/**
 * dsh-vibe-studio — tasks 能力 ViewModel：看板状态与动作
 *
 * 只经 Model 发请求（task-api），不直接 fetch、不碰 DOM（structure.md §3）。
 * 数据流（提案 0017 §5.5 + 提案 0020）：
 *  - 挂载时 list 一次；动作成功后用返回值替换本地任务（不整表重拉）；
 *  - 409（TASK_REVISION_CONFLICT）/ STORE_STALE / 网络失败 → 自动重拉 list + 可读提示；
 *  - v0.17.0 派单展示：list 里的 dispatch 元信息；手动 handoff / 暂停 setPaused；
 *  - v0.17.0 轮询：默认 5s quiet 重拉一次（自动派单 / 回流能被看见）；间隔可经 options.pollIntervalMs
 *    注入（探针传小值）；页面隐藏判定由 View 经 options.isHidden 注入（本层不读 DOM）；卸载时清理 interval。
 */

const TASKS_POLL_INTERVAL_MS = 5000

function useTasks(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const fetchImpl = settings.fetchImpl
  const pollIntervalMs = typeof settings.pollIntervalMs === 'number' && settings.pollIntervalMs >= 0
    ? settings.pollIntervalMs
    : TASKS_POLL_INTERVAL_MS
  // 页面可见性由 View 注入（ViewModel 不直接读 DOM）；缺省视为可见。
  const isHidden = typeof settings.isHidden === 'function' ? settings.isHidden : () => false
  const [state, setState] = useState({
    phase: 'loading',
    tasks: [],
    updatedAt: '',
    warning: '',
    dispatch: emptyDispatch(),
    error: null,
    actionError: null,
    notice: '',
    detail: null,
    handoffSession: null,
    mergeCheck: null,
  })
  const abortRef = useRef(null)
  const pollBusyRef = useRef(false)
  // v0.65.1：复核会话创建是「只建一次」的写动作；同一任务请求未返回前忽略重复点击（host 还会幂等）。
  const reviewBusyRef = useRef('')

  /** 重拉清单：quiet 时不清空已有卡片（刷新中保留旧数据，避免闪屏）。 */
  const load = useCallback(async (mode) => {
    const quiet = mode === 'quiet'
    const previous = abortRef.current
    if (previous !== null && previous !== undefined && typeof previous.abort === 'function') previous.abort()
    const controller = typeof AbortController === 'function' ? new AbortController() : null
    abortRef.current = controller
    setState((current) => ({
      ...current,
      phase: current.tasks.length === 0 && quiet !== true ? 'loading' : 'refreshing',
      error: null,
    }))
    try {
      const data = await fetchTaskList({
        fetchImpl,
        ...(controller === null ? {} : { signal: controller.signal }),
      })
      setState((current) => ({
        ...current,
        phase: 'ready',
        tasks: data.tasks,
        updatedAt: data.updatedAt,
        warning: data.warning,
        dispatch: data.dispatch,
        error: null,
      }))
      return data
    } catch (error) {
      if (error !== null && typeof error === 'object' && error.name === 'AbortError') return null
      setState((current) => ({ ...current, phase: 'error', error }))
      return null
    }
  }, [fetchImpl])

  useEffect(() => {
    load()
    return () => {
      const controller = abortRef.current
      if (controller !== null && controller !== undefined && typeof controller.abort === 'function') controller.abort()
    }
  }, [load])

  /**
   * 轮询：默认每 5s quiet 重拉一次（自动派单 / 完成回流由 host 推进，面板只负责看见）。
   * 页面隐藏时跳过；上一次还没回来不叠加请求；卸载 / 间隔变化时清理 interval（INV-3 不泄漏）。
   */
  useEffect(() => {
    if (pollIntervalMs <= 0 || typeof setInterval !== 'function') return undefined
    const timer = setInterval(() => {
      if (pollBusyRef.current) return
      if (isHidden() === true) return
      pollBusyRef.current = true
      load('quiet').finally(() => {
        pollBusyRef.current = false
      })
    }, pollIntervalMs)
    return () => {
      pollBusyRef.current = false
      if (typeof clearInterval === 'function') clearInterval(timer)
    }
  }, [pollIntervalMs, load, isHidden])

  /** 冲突 / 网络失败：提示 + 自动重拉（notice 在重拉过程中保留）。 */
  const refreshAfterConflict = useCallback(async (message) => {
    setState((current) => ({ ...current, actionError: null, notice: message }))
    await load('quiet')
  }, [load])

  /** 写动作统一入口：冲突类错误自动重拉，其余错误落到 actionError（界面显示 ErrorBox）。 */
  const runWrite = useCallback(async (work, conflictMessage) => {
    try {
      return await work()
    } catch (error) {
      const code = error !== null && typeof error === 'object' ? asString(error.code) : ''
      if (code === 'TASK_REVISION_CONFLICT' || code === 'STORE_STALE') {
        await refreshAfterConflict(conflictMessage)
        return null
      }
      if (code === 'NETWORK') {
        await refreshAfterConflict('连接不到插件 host 半身，已重新读取任务清单。')
        return null
      }
      setState((current) => ({ ...current, actionError: error, notice: '' }))
      return null
    }
  }, [refreshAfterConflict])

  /** 新建：成功用返回值替换 / 追加本地任务。 */
  const create = useCallback(async (draft) => {
    const input = taskCreateInputOf(draft)
    const withToken = { ...input, clientToken: newClientToken() }
    const result = await runWrite(() => createTask(withToken, { fetchImpl }), '任务已被修改，已刷新。')
    if (result === null) return null
    setState((current) => ({
      ...current,
      tasks: replaceTaskInList(current.tasks, result.task),
      actionError: null,
      notice: result.created === false ? '这条任务已经创建过（幂等命中）；已显示既有任务。' : '',
    }))
    return result.task
  }, [fetchImpl, runWrite])

  /** 编辑：只发变化字段；返回更新后的任务。 */
  const update = useCallback(async (task, draft) => {
    const patch = taskPatchOf(draft, task)
    if (patch === null) return task
    const result = await runWrite(
      () => updateTask({ id: task.id, revision: task.revision, patch, fetchImpl }),
      '该任务已被修改，已刷新。',
    )
    if (result === null) return null
    setState((current) => ({
      ...current,
      tasks: replaceTaskInList(current.tasks, result.task),
      actionError: null,
      notice: '',
    }))
    return result.task
  }, [fetchImpl, runWrite])

  /** 移动状态组（同组不发请求）。 */
  const move = useCallback(async (task, statusGroup) => {
    const group = asString(statusGroup)
    if (group === '' || group === task.statusGroup) return task
    const result = await runWrite(
      () => moveTask({ id: task.id, revision: task.revision, statusGroup: group, fetchImpl }),
      '该任务已被修改，已刷新。',
    )
    if (result === null) return null
    setState((current) => ({
      ...current,
      tasks: replaceTaskInList(current.tasks, result.task),
      actionError: null,
      notice: '',
    }))
    return result.task
  }, [fetchImpl, runWrite])

  /** 软删除：本地标记 deletedAt（默认筛选下卡片消失），并尽力重拉详情拿新 revision。 */
  const remove = useCallback(async (task) => {
    const result = await runWrite(
      () => deleteTask({ id: task.id, revision: task.revision, fetchImpl }),
      '该任务已被修改，已刷新。',
    )
    if (result === null) return false
    const stamp = result.deletedAt === '' ? new Date().toISOString() : result.deletedAt
    setState((current) => ({
      ...current,
      tasks: markTaskDeleted(current.tasks, task.id, stamp, result.revision),
      actionError: null,
      notice: '',
    }))
    try {
      const item = await fetchTaskItem({ id: task.id, fetchImpl })
      if (item.task !== null) {
        setState((current) => ({ ...current, tasks: replaceTaskInList(current.tasks, item.task) }))
      }
    } catch {
      /* 详情重拉失败不影响「已删除」的本地判定；恢复时以最新 revision 重试 */
    }
    return true
  }, [fetchImpl, runWrite])

  /** 恢复软删除。 */
  const restore = useCallback(async (task) => {
    const result = await runWrite(
      () => restoreTask({ id: task.id, revision: task.revision, fetchImpl }),
      '该任务已被修改，已刷新。',
    )
    if (result === null) return false
    setState((current) => ({
      ...current,
      tasks: replaceTaskInList(current.tasks, result.task),
      actionError: null,
      notice: '',
    }))
    return true
  }, [fetchImpl, runWrite])

  /**
   * 手动派单（R-26）：成功后用返回值替换本地任务，并记住会话结果（投递失败也能打开会话）。
   * 错误一律不自动重拉（TASK_ALREADY_RUNNING 等提示即可），走 actionError 给 ErrorBox。
   */
  const handoff = useCallback(async (task) => {
    if (task === null || task === undefined) return null
    setState((current) => ({ ...current, actionError: null, notice: '' }))
    try {
      const result = await handoffTask({ id: task.id, revision: task.revision, fetchImpl })
      setState((current) => ({
        ...current,
        tasks: replaceTaskInList(current.tasks, result.task),
        actionError: null,
        notice: result.session.delivered === true ? DISPATCH_TEXT.handoffOk : DISPATCH_TEXT.handoffFailed + '。',
        handoffSession: result.session,
      }))
      return result
    } catch (error) {
      setState((current) => ({ ...current, actionError: error, notice: '', handoffSession: null }))
      return null
    }
  }, [fetchImpl])

  /** 合并预检（R-32，只读）：把冲突 / 可合并结果放到动作错误或提示里。 */
  const preflightMerge = useCallback(async (task) => {
    if (task === null || task === undefined) return null
    setState((current) => ({ ...current, actionError: null, notice: '' }))
    try {
      const result = await preflightTaskMerge({ id: task.id, fetchImpl })
      setState((current) => ({
        ...current,
        tasks: replaceTaskInList(current.tasks, result.task),
        mergeCheck: result.check,
        actionError: null,
        notice: result.check.ok === true
          ? '预检通过：可以合并到 ' + (result.check.targetBranch === '' ? '当前分支' : result.check.targetBranch) + '。'
          : (result.check.conflictFiles.length === 0 ? (result.check.message || '预检未通过。') : '预检发现冲突：' + result.check.conflictFiles.join(' / ')),
      }))
      return result
    } catch (error) {
      setState((current) => ({ ...current, actionError: error, notice: '', mergeCheck: null }))
      return null
    }
  }, [fetchImpl])

  /** 手动合并（R-32）：成功 / 冲突都写回任务；冲突不弹 ErrorBox，停在可复核态。 */
  const merge = useCallback(async (task) => {
    if (task === null || task === undefined) return null
    setState((current) => ({ ...current, actionError: null, notice: '' }))
    try {
      const result = await mergeTask({ id: task.id, revision: task.revision, fetchImpl })
      setState((current) => ({
        ...current,
        tasks: replaceTaskInList(current.tasks, result.task),
        mergeCheck: result.check,
        actionError: null,
        notice: mergeNoticeOf(result),
      }))
      return result
    } catch (error) {
      const code = error !== null && typeof error === 'object' ? asString(error.code) : ''
      if (code === 'TASK_REVISION_CONFLICT' || code === 'STORE_STALE') {
        await refreshAfterConflict('任务已被修改，已刷新。')
        return null
      }
      setState((current) => ({ ...current, actionError: error, notice: '' }))
      return null
    }
  }, [fetchImpl, refreshAfterConflict])

  /** 回收工作树 / 分支（R-32，用户点击后）。 */
  const reclaimWorktree = useCallback(async (task) => {
    if (task === null || task === undefined) return null
    setState((current) => ({ ...current, actionError: null, notice: '' }))
    try {
      const result = await reclaimTaskWorktree({ id: task.id, revision: task.revision, fetchImpl })
      setState((current) => ({
        ...current,
        tasks: replaceTaskInList(current.tasks, result.task),
        actionError: null,
        notice: '工作树与任务分支已回收。',
      }))
      return result
    } catch (error) {
      const code = error !== null && typeof error === 'object' ? asString(error.code) : ''
      if (code === 'TASK_REVISION_CONFLICT' || code === 'STORE_STALE') {
        await refreshAfterConflict('任务已被修改，已刷新。')
        return null
      }
      setState((current) => ({ ...current, actionError: error, notice: '' }))
      return null
    }
  }, [fetchImpl, refreshAfterConflict])

  /** 冲突态开复核会话（R-32）：只由用户点击触发；已有复核会话时 host 回既有会话（v0.65.1 幂等）。 */
  const reviewConflict = useCallback(async (task) => {
    if (task === null || task === undefined) return null
    if (reviewBusyRef.current === task.id) return null
    reviewBusyRef.current = task.id
    setState((current) => ({ ...current, actionError: null, notice: '' }))
    try {
      const result = await reviewTaskConflict({ id: task.id, revision: task.revision, fetchImpl })
      const reused = result.session.reused === true
      setState((current) => ({
        ...current,
        tasks: replaceTaskInList(current.tasks, result.task),
        detail: current.detail !== null && current.detail.id === task.id
          ? { ...current.detail, task: result.task }
          : current.detail,
        actionError: null,
        notice: reused
          ? DISPATCH_TEXT.reviewReused
          : (result.session.delivered === true ? DISPATCH_TEXT.reviewOk : '复核会话已创建，但简报投递失败；可打开会话手动处理。'),
        handoffSession: result.session,
      }))
      return result
    } catch (error) {
      setState((current) => ({ ...current, actionError: error, notice: '' }))
      return null
    } finally {
      if (reviewBusyRef.current === task.id) reviewBusyRef.current = ''
    }
  }, [fetchImpl])

  /** 暂停 / 继续自动派单：成功用 host 返回的 dispatch 元信息更新页头。 */
  const setPaused = useCallback(async (paused) => {
    const next = paused === true
    try {
      const dispatch = await setDispatchPaused({ paused: next, fetchImpl })
      setState((current) => ({ ...current, dispatch, actionError: null, notice: '' }))
      return dispatch
    } catch (error) {
      setState((current) => ({ ...current, actionError: error }))
      return null
    }
  }, [fetchImpl])

  /** 打开抽屉：先用本地任务立即渲染，再只读拉详情与活动（失败只提示，不阻断）。 */
  const openTask = useCallback(async (task) => {
    setState((current) => ({
      ...current,
      detail: { id: task.id, loading: true, task, activity: [], error: null },
      mergeCheck: null,
    }))
    try {
      const item = await fetchTaskItem({ id: task.id, fetchImpl })
      setState((current) => {
        if (current.detail === null || current.detail.id !== task.id) return current
        const merged = item.task === null ? task : item.task
        return {
          ...current,
          tasks: item.task === null ? current.tasks : replaceTaskInList(current.tasks, item.task),
          detail: { id: task.id, loading: false, task: merged, activity: item.activity, error: null },
        }
      })
    } catch (error) {
      setState((current) => {
        if (current.detail === null || current.detail.id !== task.id) return current
        return { ...current, detail: { ...current.detail, loading: false, error } }
      })
    }
  }, [fetchImpl])

  /** 关闭抽屉。 */
  const closeTask = useCallback(() => {
    setState((current) => ({ ...current, detail: null }))
  }, [])

  /** 清掉一次性提示（用户切筛选 / 手动刷新时）。 */
  const clearNotice = useCallback(() => {
    setState((current) => ({ ...current, notice: '', actionError: null }))
  }, [])

  return {
    phase: state.phase,
    tasks: state.tasks,
    updatedAt: state.updatedAt,
    warning: state.warning,
    dispatch: state.dispatch,
    error: state.error,
    actionError: state.actionError,
    notice: state.notice,
    detail: state.detail,
    handoffSession: state.handoffSession,
    mergeCheck: state.mergeCheck,
    pollIntervalMs,
    reload: () => load(),
    create,
    update,
    move,
    remove,
    restore,
    handoff,
    preflightMerge,
    merge,
    reclaimWorktree,
    reviewConflict,
    setPaused,
    openTask,
    closeTask,
    clearNotice,
  }
}

/** 合并回执 → 提示：合并成功时把「集成」结论一起说清（R-81；未尝试集成 = 老项目 / 普通项目）。 */
function mergeNoticeOf(result) {
  const record = result !== null && typeof result === 'object' ? result : {}
  const task = record.task
  if (task === null || task === undefined || task.mergeStatus !== 'merged') {
    return '合并冲突，已回滚源检出；可点「开复核会话」处理。'
  }
  const base = '已合并到源检出当前分支。'
  const integrate = record.integrate
  if (integrate === null || integrate === undefined || integrate.attempted !== true) {
    return base + '确认后可把任务移到「已完成」。'
  }
  const tail = asString(integrate.tail)
  if (integrate.ok === true) return base + '集成完成' + (tail === '' ? '' : '：' + tail)
  return base + '但集成失败' + (tail === '' ? '' : '：' + tail) + '；请在源检出处理后再提交。'
}
