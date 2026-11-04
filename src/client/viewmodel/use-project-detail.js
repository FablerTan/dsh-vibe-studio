/**
 * dsh-vibe-studio — client ViewModel：项目详情子页状态（R-12）
 *
 * 只经 Model 取数（fetchProjectDetail → GET /project?path=，只读），不直接发网络请求、不碰 DOM。
 * 状态机：idle（未选项目）→ loading → ready | error；刷新时保留旧数据（refreshing），避免闪屏。
 * 路径变化即重新拉取；返回主页不清空（再次打开同一项目由 app.js 显式 reload，见 openProject）。
 */

/**
 * @param {{ path?: string, fetchImpl?: Function }} [options]
 */
function useProjectDetail(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const path = asString(settings.path).trim()
  const fetchImpl = settings.fetchImpl
  const [state, setState] = useState({ phase: 'idle', detail: null, error: null })
  const abortRef = useRef(null)

  const load = useCallback(async () => {
    if (path === '') {
      setState({ phase: 'idle', detail: null, error: null })
      return
    }
    const previous = abortRef.current
    if (previous !== null && previous !== undefined && typeof previous.abort === 'function') previous.abort()
    const controller = typeof AbortController === 'function' ? new AbortController() : null
    abortRef.current = controller
    setState((current) => ({
      phase: current.detail === null ? 'loading' : 'refreshing',
      detail: current.detail,
      error: null,
    }))
    try {
      const detail = await fetchProjectDetail({
        path,
        fetchImpl,
        ...(controller === null ? {} : { signal: controller.signal }),
      })
      setState({ phase: 'ready', detail, error: null })
    } catch (error) {
      if (error !== null && typeof error === 'object' && error.name === 'AbortError') return
      setState((current) => ({ phase: 'error', detail: current.detail, error }))
    }
  }, [path, fetchImpl])

  useEffect(() => {
    load()
    return () => {
      const controller = abortRef.current
      if (controller !== null && controller !== undefined && typeof controller.abort === 'function') controller.abort()
    }
  }, [load])

  return { state, reload: load, path }
}
