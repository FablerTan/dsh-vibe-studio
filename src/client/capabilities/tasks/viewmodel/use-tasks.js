/**
 * dsh-vibe-studio — tasks 能力 ViewModel：看板状态与动作
 *
 * 只经 Model 发请求（task-api），不直接 fetch、不碰 DOM（structure.md §3）。
 * 数据流（提案 0017 §5.5）：
 *  - 挂载时 list 一次；动作成功后用返回值替换本地任务（不整表重拉）；
 *  - 409（TASK_REVISION_CONFLICT）/ STORE_STALE / 网络失败 → 自动重拉 list + 可读提示；
 *  - 不做轮询（单机单用户，刷新 / 切页 / 动作后即为最新）。
 */

function useTasks(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const fetchImpl = settings.fetchImpl
  const [state, setState] = useState({
    phase: 'loading',
    tasks: [],
    updatedAt: '',
    warning: '',
    error: null,
    actionError: null,
    notice: '',
    detail: null,
  })
  const abortRef = useRef(null)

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

  /** 打开抽屉：先用本地任务立即渲染，再只读拉详情与活动（失败只提示，不阻断）。 */
  const openTask = useCallback(async (task) => {
    setState((current) => ({
      ...current,
      detail: { id: task.id, loading: true, task, activity: [], error: null },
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
    error: state.error,
    actionError: state.actionError,
    notice: state.notice,
    detail: state.detail,
    reload: () => load(),
    create,
    update,
    move,
    remove,
    restore,
    openTask,
    closeTask,
    clearNotice,
  }
}
