/**
 * dsh-vibe-studio — client ViewModel：主页看板的呈现态与动作
 *
 * 只经 Model 取数（fetchProjects），不直接发网络请求、不碰 DOM（structure.md §3）。
 * 状态机：loading（首次）→ ready | error；刷新时保留旧数据（refreshing），避免闪屏。
 */

function useDashboard() {
  const [state, setState] = useState({ phase: 'loading', data: null, error: null })
  const abortRef = useRef(null)

  const load = useCallback(async () => {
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
      const data = await fetchProjects(controller === null ? {} : { signal: controller.signal })
      setState({ phase: 'ready', data, error: null })
    } catch (error) {
      if (error !== null && typeof error === 'object' && error.name === 'AbortError') return
      setState((current) => ({ phase: 'error', data: current.data, error }))
    }
  }, [])

  useEffect(() => {
    load()
    return () => {
      const controller = abortRef.current
      if (controller !== null && controller !== undefined && typeof controller.abort === 'function') controller.abort()
    }
  }, [load])

  return { state, reload: load }
}
