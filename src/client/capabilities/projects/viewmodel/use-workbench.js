/**
 * dsh-vibe-studio — client ViewModel：工作台主页（R-70 / 提案 0066）
 *
 * 只经 Model 取数（`fetchWorkbench`），不直接 fetch、不碰 DOM（structure.md §3）。
 * 状态机：loading（首次）→ ready | error；刷新 / 轮询时保留旧数据（refreshing），避免闪屏。
 * 轮询：默认 5s 静默重拉（正在运行的会话与待办都会变）；页面隐藏时跳过，间隔与可见性都可注入（探针用）。
 */

const WORKBENCH_POLL_INTERVAL_MS = 5000

function useWorkbench(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const fetchImpl = settings.fetchImpl
  const pollIntervalMs = typeof settings.pollIntervalMs === 'number' && settings.pollIntervalMs >= 0
    ? settings.pollIntervalMs
    : WORKBENCH_POLL_INTERVAL_MS
  // 页面可见性由 View 注入（ViewModel 不读 DOM）；缺省视为可见。
  const isHidden = typeof settings.isHidden === 'function' ? settings.isHidden : () => false
  const [state, setState] = useState({ phase: 'loading', data: null, error: null })
  const abortRef = useRef(null)

  /** 重拉读面：quiet 时不清空已有数据（轮询 / 手动刷新都不闪屏）。 */
  const load = useCallback(async () => {
    // 有数据时一律按「刷新中」处理（保留旧数据），首次才显示 loading。
    const previous = abortRef.current
    if (previous !== null && previous !== undefined && typeof previous.abort === 'function') previous.abort()
    const controller = typeof AbortController === 'function' ? new AbortController() : null
    abortRef.current = controller
    setState((current) => ({
      phase: current.data === null ? 'loading' : 'refreshing',
      data: current.data,
      error: null,
    }))
    try {
      const data = await fetchWorkbench({
        fetchImpl,
        ...(controller === null ? {} : { signal: controller.signal }),
      })
      setState({ phase: 'ready', data, error: null })
      return data
    } catch (error) {
      if (error !== null && typeof error === 'object' && error.name === 'AbortError') return null
      setState((current) => ({ phase: 'error', data: current.data, error }))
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

  useEffect(() => {
    if (pollIntervalMs <= 0 || typeof setInterval !== 'function') return undefined
    const timer = setInterval(() => {
      if (isHidden() === true) return
      load()
    }, pollIntervalMs)
    return () => {
      if (typeof clearInterval === 'function') clearInterval(timer)
    }
  }, [load, pollIntervalMs, isHidden])

  return { state, reload: () => load() }
}
