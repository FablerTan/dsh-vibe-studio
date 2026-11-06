/**
 * dsh-vibe-studio — client ViewModel：项目 MCP 分配（R-34 / 提案 0034）
 *
 * 只经 Model（saveProjectMcp → POST /projects/operations/mcp）写；不直接发网络请求、不碰 DOM。
 * 状态：detail 里 host 给的 `mcp` 是「已保存值」，本 hook 只管「草稿 / 保存中 / 错误 / 成功提示」。
 * 保存成功后回调组合根重拉详情（与设置页其它内容同一份 detail，不额外请求）。
 */

/**
 * @param {{ path?: string, mcp?: object | null, onSaved?: (mcp: object) => void, fetchImpl?: Function }} [options]
 */
function useProjectMcp(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const path = asString(settings.path).trim()
  const mcp = settings.mcp === undefined ? null : settings.mcp
  const onSaved = typeof settings.onSaved === 'function' ? settings.onSaved : () => {}
  const [draft, setDraft] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')

  /** 进入编辑：未配置时默认全选（用户再取消不需要的）。 */
  const start = useCallback(() => {
    setDraft(mcpDraftOf(mcp))
    setError(null)
    setNotice('')
  }, [mcp])

  const cancel = useCallback(() => {
    setDraft(null)
    setError(null)
  }, [])

  const toggle = useCallback((serverName, checked) => {
    const name = asString(serverName)
    if (name === '') return
    setDraft((current) => {
      const base = Array.isArray(current) ? current.slice() : mcpDraftOf(mcp)
      const at = base.indexOf(name)
      if (checked === true && at < 0) base.push(name)
      if (checked !== true && at >= 0) base.splice(at, 1)
      return base
    })
  }, [mcp])

  const persist = useCallback((enabled) => {
    setBusy(true)
    setError(null)
    setNotice('')
    let pending
    try {
      pending = saveProjectMcp({ path, enabled, fetchImpl: settings.fetchImpl })
    } catch (caught) {
      setBusy(false)
      setError({ message: errorMessageOf(caught, '保存项目 MCP 分配失败。'), hint: errorHintOf(caught) })
      return undefined
    }
    return Promise.resolve(pending)
      .then((saved) => {
        setBusy(false)
        setDraft(null)
        setNotice(saved.enabled === null
          ? '已恢复「不限制」：本项目会话不再收窄 MCP 工具。'
          : '已保存：改动对之后新建的会话生效（进行中的会话保持原样）。')
        onSaved(saved)
        return saved
      })
      .catch((caught) => {
        setBusy(false)
        setError({ message: errorMessageOf(caught, '保存项目 MCP 分配失败。'), hint: errorHintOf(caught) })
        return undefined
      })
  }, [onSaved, path, settings.fetchImpl])

  const save = useCallback(() => {
    const enabled = Array.isArray(draft) ? draft : mcpDraftOf(mcp)
    return persist(enabled)
  }, [draft, mcp, persist])

  const restore = useCallback(() => persist(null), [persist])

  return {
    path,
    mcp,
    draft,
    busy,
    error,
    notice,
    start,
    cancel,
    toggle,
    save,
    restore,
  }
}
