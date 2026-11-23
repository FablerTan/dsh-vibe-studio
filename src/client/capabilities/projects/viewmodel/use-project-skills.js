/**
 * dsh-vibe-studio — client ViewModel：技能区块（0090 / R-91）
 *
 * 状态来自 `detail.skillsState`（host 只读读面：基础库 ∪ 副本 + 版本状态）；
 * 动作只经 Model（`syncProjectSkill` → POST /projects/operations/skills）写，视图不直接发请求。
 * 成功后回调组合根重拉详情（与设置页其它内容同一份 detail，不额外请求）。
 */

/**
 * @param {{ path?: string, skillsState?: object | null, onSaved?: Function, fetchImpl?: Function }} [options]
 */
function useProjectSkills(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const path = asString(settings.path).trim()
  const skillsState = settings.skillsState === undefined ? null : settings.skillsState
  const onSaved = typeof settings.onSaved === 'function' ? settings.onSaved : () => {}
  const [busy, setBusy] = useState('')
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')

  const run = useCallback((action, id, digest) => {
    const act = asString(action)
    const target = asString(id)
    if (act === '') return undefined
    setBusy(act + ':' + target)
    setError(null)
    setNotice('')
    let pending
    try {
      pending = syncProjectSkill({
        path,
        action: act,
        id: target,
        digest: asString(digest),
        fetchImpl: settings.fetchImpl,
      })
    } catch (caught) {
      setBusy('')
      setError({ message: errorMessageOf(caught, '技能操作失败。'), hint: errorHintOf(caught) })
      return undefined
    }
    return Promise.resolve(pending)
      .then((next) => {
        setBusy('')
        setNotice(skillActionNoticeOf(act, target))
        onSaved(next)
        return next
      })
      .catch((caught) => {
        setBusy('')
        setError({ message: errorMessageOf(caught, '技能操作失败。'), hint: errorHintOf(caught) })
        return undefined
      })
  }, [onSaved, path, settings.fetchImpl])

  return { path, skillsState, busy, error, notice, run }
}