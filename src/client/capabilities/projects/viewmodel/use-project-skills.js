/**
 * dsh-vibe-studio — client ViewModel：技能区块（0090 / R-91）
 *
 * 状态来自 `detail.skillsState`（host 只读读面：基础库 ∪ 副本 + 版本状态）；
 * 动作只经 Model（`syncProjectSkill` → POST /projects/operations/skills）写，视图不直接发请求。
 * 成功后回调组合根重拉详情（与设置页其它内容同一份 detail，不额外请求）。
 * R-107 / M2：迁移的**计划**（含「有定制需确认覆盖」）只活在这一次会话里——detail 重拉后不带它，
 * 所以 `migration` 由本层自己持有，页面拿它决定要不要二次确认。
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
  const [migration, setMigration] = useState(null)

  useEffect(() => {
    setMigration(null)
    setNotice('')
    setError(null)
  }, [path])

  const run = useCallback((action, id, digest, options) => {
    const act = asString(action)
    const target = asString(id)
    if (act === '') return undefined
    const extra = options !== null && typeof options === 'object' ? options : {}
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
        force: extra.force === true,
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
        const nextMigration = next === null || next === undefined ? null : next.migration
        if (nextMigration !== null && nextMigration !== undefined) setMigration(nextMigration)
        const migrationText = act === 'migrate-plan' || act === 'migrate-links' ? skillMigrationTextOf(nextMigration) : ''
        setNotice(migrationText === '' ? skillActionNoticeOf(act, target) : migrationText)
        onSaved(next)
        return next
      })
      .catch((caught) => {
        setBusy('')
        setError({ message: errorMessageOf(caught, '技能操作失败。'), hint: errorHintOf(caught) })
        return undefined
      })
  }, [onSaved, path, settings.fetchImpl])

  return { path, skillsState, migration, busy, error, notice, run }
}
