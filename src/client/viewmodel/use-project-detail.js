/**
 * dsh-vibe-studio — client ViewModel：项目详情子页状态（R-12）
 *
 * 只经 Model 取数（fetchProjectDetail → GET /project?path=，只读），不直接发网络请求、不碰 DOM。
 * 状态机：idle（未选项目）→ loading → ready | error；同一路径刷新时保留旧数据（refreshing），
 * **路径一变就丢弃旧项目的 detail**：否则新项目读取失败时，视图会把「旧数据 + 新路径」判成加载中。
 * 返回的 state 里带 path，视图据此判断「这份数据是不是当前请求的」。
 */

/**
 * @param {{ path?: string, fetchImpl?: Function }} [options]
 */
function useProjectDetail(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const path = asString(settings.path).trim()
  const fetchImpl = settings.fetchImpl
  const [state, setState] = useState({ path: '', phase: 'idle', detail: null, error: null })
  const abortRef = useRef(null)

  const load = useCallback(async () => {
    if (path === '') {
      setState({ path: '', phase: 'idle', detail: null, error: null })
      return
    }
    const previous = abortRef.current
    if (previous !== null && previous !== undefined && typeof previous.abort === 'function') previous.abort()
    const controller = typeof AbortController === 'function' ? new AbortController() : null
    abortRef.current = controller
    setState((current) => {
      const sameProject = current.path === path
      return {
        path,
        phase: sameProject && current.detail !== null ? 'refreshing' : 'loading',
        detail: sameProject ? current.detail : null,
        error: null,
      }
    })
    try {
      const detail = await fetchProjectDetail({
        path,
        fetchImpl,
        ...(controller === null ? {} : { signal: controller.signal }),
      })
      setState({ path, phase: 'ready', detail, error: null })
    } catch (error) {
      if (error !== null && typeof error === 'object' && error.name === 'AbortError') return
      setState((current) => ({
        path,
        phase: 'error',
        detail: current.path === path ? current.detail : null,
        error,
      }))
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
