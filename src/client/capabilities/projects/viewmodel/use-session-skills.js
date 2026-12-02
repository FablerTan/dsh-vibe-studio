/**
 * dsh-vibe-studio — projects 能力 ViewModel：会话视图的技能弹窗状态（R-117 / 提案 0116）
 *
 * 只做三件事：读 `GET /skills/project?path=`、把点击翻成一次写动作、把结果翻成提示。
 * 四态判定与写盘规则都在 host（`skills/model/project-links.js`）；HTTP 封装**由组合根注入**
 * （`client` = skills 能力的同一份封装），本层不 import 别的能力（structure.md §3、INV-1）。
 *
 * 注入面（形状不对就整段降级：弹窗只说「技能库不可用」，不抛）：
 *   client.readProject(path) → 归一后的四态视图
 *   client.link / unlink / convert / migrate(body) → host 写面原样
 */

/** 空状态（视图不用判 null）。 */
const SESSION_SKILLS_EMPTY = { path: '', loading: false, error: null, view: null }

/** 需要二次确认的动作：删除与「覆盖转链接」（会丢本项目定制，host 先备份）。 */
const SESSION_SKILL_CONFIRM_ACTIONS = ['unlink', 'to-link-force']

/**
 * @param {{ path?: string, client?: any }} [input]
 */
function useSessionSkills(input) {
  const settings = input !== null && typeof input === 'object' ? input : {}
  const path = asString(settings.path).trim()
  const client = settings.client
  const [state, setState] = useState(SESSION_SKILLS_EMPTY)
  const [busy, setBusy] = useState('')
  const [pending, setPending] = useState(null)
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState(null)
  const [migration, setMigration] = useState(null)
  const abortRef = useRef(null)
  const usable = client !== undefined && client !== null && typeof client.readProject === 'function'

  const load = useCallback(async () => {
    if (path === '') {
      setState(SESSION_SKILLS_EMPTY)
      return null
    }
    if (!usable) {
      setState({ path, loading: false, error: { message: '技能库能力不可用：重启该 profile 的 GUI 后重试。', hint: '' }, view: null })
      return null
    }
    const previous = abortRef.current
    if (previous !== null && previous !== undefined && typeof previous.abort === 'function') previous.abort()
    const controller = typeof AbortController === 'function' ? new AbortController() : null
    abortRef.current = controller
    setState((current) => ({ path, loading: true, error: null, view: current.path === path ? current.view : null }))
    try {
      const view = await client.readProject(path)
      setState({ path, loading: false, error: null, view: view === undefined ? null : view })
      return view
    } catch (error) {
      if (error !== null && typeof error === 'object' && error.name === 'AbortError') return null
      setState({ path, loading: false, error: { message: errorMessageOf(error, '读取这个目录的技能状态失败。'), hint: errorHintOf(error), code: asString(error?.code) }, view: null })
      return null
    }
  }, [path, client, usable])

  useEffect(() => {
    load()
    return () => {
      const controller = abortRef.current
      if (controller !== null && controller !== undefined && typeof controller.abort === 'function') controller.abort()
    }
  }, [load])

  /** 统一的写动作：清提示 → 调注入的 API → 重读四态 → 给成功提示 / 失败提示。 */
  async function runAction(key, call, successText) {
    setBusy(key)
    setActionError(null)
    setNotice('')
    setMigration(null)
    try {
      await call()
      await load()
      setNotice(successText)
      return true
    } catch (error) {
      setActionError({ message: errorMessageOf(error, '更新这个目录的技能失败。'), hint: errorHintOf(error), code: asString(error?.code) })
      return false
    } finally {
      setBusy('')
    }
  }

  /**
   * 点一个行内动作。需要确认的动作第一次点击只把按钮切成「确认…」；
   * @param {string} action link / copy / unlink / to-link / to-copy / to-link-force
   * @param {{ id?: string, name?: string }} row
   * @param {{ confirmKey?: string }} [options]
   */
  async function runSkillAction(action, row, options) {
    const record = asRecord(row) ?? {}
    const id = asString(record.id)
    const request = sessionSkillRequestOf(action, path, id, false)
    if (request === null) return null
    const settingsLocal = options !== null && typeof options === 'object' ? options : {}
    const confirmKey = asString(settingsLocal.confirmKey)
    if (confirmKey !== '' && SESSION_SKILL_CONFIRM_ACTIONS.includes(asString(action)) && (pending === null || pending.key !== confirmKey)) {
      setPending({ key: confirmKey, action })
      return null
    }
    setPending(null)
    const call = () => {
      if (request.kind === 'link') return client.link(request.body)
      if (request.kind === 'unlink') return client.unlink(request.body)
      return client.convert(request.body)
    }
    const verb = action === 'unlink' ? '已移除 ' : (action === 'link' || action === 'copy' ? '已安装 ' : '已转换 ')
    return await runAction(action + ':' + id, call, verb + id + '。')
  }

  /** 批量转为链接第一步：只出计划（不写盘），把计划摊在弹窗里等确认。 */
  async function planMigration() {
    if (!usable || path === '' || typeof client.migrate !== 'function') return null
    setBusy('migrate:plan')
    setActionError(null)
    setNotice('')
    try {
      const plan = await client.migrate({ path, apply: false })
      setMigration(plan === undefined ? null : plan)
      return plan
    } catch (error) {
      setActionError({ message: errorMessageOf(error, '生成迁移计划失败。'), hint: errorHintOf(error), code: asString(error?.code) })
      return null
    } finally {
      setBusy('')
    }
  }

  /** 批量转为链接第二步：`apply: true` 真正写盘（有定制的副本要 force）。 */
  async function applyMigration(force) {
    if (!usable || path === '' || typeof client.migrate !== 'function') return null
    const record = asRecord(migration) ?? {}
    const planned = typeof record.planned === 'number' ? record.planned : 0
    const needsForce = typeof record.needsForce === 'number' ? record.needsForce : 0
    const useForce = force === true || needsForce === 0
    setBusy('migrate:apply')
    setActionError(null)
    setNotice('')
    try {
      const result = await client.migrate({ path, apply: true, force: useForce })
      const applied = Array.isArray(result?.applied) ? result.applied.length : 0
      const failed = Array.isArray(result?.failed) ? result.failed.length : 0
      setMigration(null)
      await load()
      setNotice(failed === 0
        ? '已把 ' + String(applied) + ' 个副本转为链接' + (planned === 0 ? '（没有待迁移的副本）。' : '。')
        : '转换完成 ' + String(applied) + ' 个，失败 ' + String(failed) + ' 个；失败的副本保持原样。')
      return result
    } catch (error) {
      setActionError({ message: errorMessageOf(error, '批量转为链接失败。'), hint: errorHintOf(error), code: asString(error?.code) })
      return null
    } finally {
      setBusy('')
    }
  }

  return {
    state: {
      path,
      usable,
      loading: state.loading,
      error: state.error,
      view: state.view,
      busy,
      pending,
      notice,
      actionError,
      migration,
    },
    actions: {
      refresh: load,
      runSkillAction,
      planMigration,
      applyMigration,
      clearNotice: () => setNotice(''),
      clearError: () => setActionError(null),
      clearPending: () => setPending(null),
      clearMigration: () => setMigration(null),
    },
  }
}
