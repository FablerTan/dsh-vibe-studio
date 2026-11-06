/**
 * dsh-vibe-studio — client ViewModel：纳管子页状态机（R-10）
 *
 * 流程（product-vision §2.4）：选既有目录 → 差异预览（只读）→ 确认补齐（零覆盖）→ 逐行日志 → 完成。
 * 阶段与创建子页同名：form → planning → preview → applying → done | failed | cancelled
 * （因此步骤指示可以直接复用 wizardStepOf）。
 *
 * 与创建子页的差别只在第一步：
 *  - 预览不发 `POST /run`，而是读 `GET /project?path=`（host 的详情读面包了 adopt 差异计划，只读）；
 *  - 只有「确认补齐」才发 `POST /run { action: 'apply', kind: 'adopt' }`，并带同一份摘要 + createdAt（INV-5）。
 * 目录是否存在 / 目录名能否当 id / 哪些文件要补全部由 host 引擎判定（INV-1）。
 *
 * R-31（v0.24.0）：预览里同名但内容不一致的文件由 host 标成 `conflict`，这里维护「勾选覆盖的 rel 集合」
 * （默认空 = 不覆盖，与旧行为逐字一致）；确认时才把白名单传给 apply。是否真覆盖由 host 复核（INV-1）。
 */

/**
 * @param {{ onAdopted?: Function, openSession?: Function, fetchImpl?: Function, pollIntervalMs?: number }} [options]
 */
function useAdoptWizard(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const [form, setForm] = useState(emptyAdoptForm)
  const [phase, setPhase] = useState('form')
  const [issues, setIssues] = useState([])
  const [detail, setDetail] = useState(null)
  const [job, setJob] = useState(null)
  const [error, setError] = useState(null)
  // 会话交接（R-11）：handover 来自任务状态；opened 记录自动跳转是否真的发生。
  const [handover, setHandover] = useState(null)
  const [opened, setOpened] = useState(false)
  // 覆盖选择（R-31）：只存勾选的冲突 rel；空数组 = 不覆盖任何冲突（默认，向后兼容）。
  const [overwrite, setOverwrite] = useState([])
  const jumped = useRef(false)
  const runToken = useRef(0)

  function setField(name, value) {
    setForm((current) => {
      const next = { ...current }
      next[name] = value
      return next
    })
    setIssues((current) => (current.length === 0 ? current : []))
  }

  /** 勾选 / 取消一个技能（只改表单；已有 manifest 时默认不合并，见 setMergeManifest）。 */
  function toggleSkill(id, checked) {
    setForm((current) => {
      const currentSkills = Array.isArray(current.skills) ? current.skills : []
      const next = checked === false
        ? currentSkills.filter((item) => item !== id)
        : (currentSkills.includes(id) ? currentSkills : [...currentSkills, id])
      return { ...current, skills: next }
    })
    setIssues((current) => (current.length === 0 ? current : []))
  }

  /** 切换「同时合并 manifest.skills」：预览阶段立即按新口径重新生成计划（只读）。 */
  function setMergeManifest(enabled) {
    const next = { ...normalizeAdoptForm(form), mergeManifest: enabled === true }
    setForm((current) => ({ ...current, mergeManifest: enabled === true }))
    if (phase === 'preview' || phase === 'planning') runScan(next)
  }

  /** 当前计划里的冲突项（host 的事实；不可覆盖项也在清单里，只是不能勾）。 */
  function currentConflicts() {
    const currentPlan = detail === null ? null : detail.plan
    return currentPlan === null ? [] : conflictsOf(currentPlan)
  }

  /** 勾选 / 取消一个冲突项：只接受 host 标成冲突且 writable 的 rel（其他一律忽略）。 */
  function toggleOverwrite(rel) {
    const target = asString(rel)
    if (target === '') return
    const item = currentConflicts().find((entry) => entry.rel === target)
    if (item === undefined || item.writable !== true) return
    setOverwrite((current) => {
      const list = Array.isArray(current) ? current : []
      if (list.includes(target)) return list.filter((entry) => entry !== target)
      return [...list, target]
    })
  }

  /** 全选 / 清空可覆盖的冲突项（不可覆盖项永远不进入白名单）。 */
  function setAllOverwrite(checked) {
    if (checked === true) {
      setOverwrite(currentConflicts().filter((entry) => entry.writable === true).map((entry) => entry.rel))
      return
    }
    setOverwrite([])
  }

  /** 点候选目录：把绝对路径写进表单，并丢掉上一轮的详情 / 错误。 */
  function selectCandidate(path) {
    setForm((current) => ({ ...current, path: asString(path) }))
    setIssues([])
    setDetail(null)
    setJob(null)
    setError(null)
    setPhase('form')
  }

  /** 回到选择：作废在跑的轮询，保留已填路径（用户改完再生成预览）。 */
  function backToForm() {
    runToken.current += 1
    setJob(null)
    setDetail(null)
    setError(null)
    setIssues([])
    setHandover(null)
    setOpened(false)
    // 覆盖选择绑定的是上一份计划：离开预览必须丢弃（R-31）。
    setOverwrite([])
    jumped.current = false
    setPhase('form')
  }

  function reset() {
    backToForm()
    setForm(emptyAdoptForm())
  }

  /**
   * 预填表单（R-28 项目工作台「补齐技能」用）：只填 path / skills，不预览、不写盘（INV-5）。
   * 预选的技能仍由用户可在纳管子页取消；复制与落点由引擎决定（INV-1）。
   */
  function prefill(next) {
    const value = next !== null && typeof next === 'object' ? next : {}
    backToForm()
    const path = asString(value.path).trim()
    const skills = Array.isArray(value.skills)
      ? value.skills.filter((item) => typeof item === 'string' && item.trim() !== '')
      : []
    setForm({
      ...emptyAdoptForm(),
      ...(path === '' ? {} : { path }),
      ...(skills.length === 0 ? {} : { skills }),
    })
  }

  /** 只读：读目标目录详情 + 差异计划（GET /project?path=）；不写盘（INV-5）。 */
  async function submitScan() {
    return runScan(normalizeAdoptForm(form))
  }

  /** 按给定表单值生成差异预览（提交与「切换合并 manifest」共用）。 */
  async function runScan(value) {
    const found = adoptIssuesOf(value)
    if (found.length > 0) {
      setIssues(found)
      setPhase('form')
      return
    }
    const token = runToken.current + 1
    runToken.current = token
    const isCurrent = () => runToken.current === token
    setIssues([])
    setError(null)
    setJob(null)
    setDetail(null)
    setPhase('planning')
    let next
    try {
      next = await fetchProjectDetail({
        path: value.path,
        template: value.template,
        skills: value.skills,
        mergeManifest: value.mergeManifest,
        // 显示名称也要进预览（R-30）：它在「目录没有 manifest」时参与计划与摘要，
        // 漏传会让预览摘要与 apply 摘要对不上（填了显示名称必 PLAN_STALE）。
        displayName: value.displayName,
        fetchImpl: settings.fetchImpl,
      })
    } catch (failure) {
      if (!isCurrent()) return
      setError(failure)
      setPhase('failed')
      return
    }
    if (!isCurrent()) return
    setDetail(next)
    // 新一轮计划 = 新的冲突集合：上一轮的覆盖选择必须清空（R-31，包括切换合并 manifest 的重扫）。
    setOverwrite([])
    if (next.plan === null) {
      // host 无法生成补齐计划（目录名不是合法 id / 模板缺失等）：原样展示它的说明。
      setError({ code: 'PLAN_UNAVAILABLE', message: next.warning === '' ? '目标目录无法生成补齐计划；请检查目录名或模板。' : next.warning })
      setPhase('failed')
      return
    }
    setPhase('preview')
  }

  /** 确认补齐：起 apply 任务并轮询到终态（必须带预览里的同一份摘要与 createdAt）。 */
  function submitApply() {
    if (detail === null || detail.plan === null) return
    const token = runToken.current + 1
    runToken.current = token
    const isCurrent = () => runToken.current === token
    setError(null)
    setIssues([])
    setJob(null)
    setPhase('applying')
    trackJob({
      action: 'apply',
      kind: 'adopt',
      input: adoptApplyInputOf(form, detail.plan, overwrite),
      fetchImpl: settings.fetchImpl,
      pollIntervalMs: settings.pollIntervalMs,
      isCurrent,
      onSnapshot: (snapshot) => {
        setJob(snapshot)
        if (snapshot.handover !== null && snapshot.handover !== undefined) setHandover(snapshot.handover)
      },
      onFailure: (failure) => {
        setError(failure)
        setPhase('failed')
      },
      onDone: (snapshot) => {
        setPhase('done')
        // 成功交接（R-11）：默认自动打开交接会话；只跳一次，缺 uiWorkspace 时留给面板兜底。
        const note = snapshot.handover
        if (note !== null && note !== undefined && note.delivered === true && !jumped.current) {
          jumped.current = true
          setOpened(openHandoverOf(settings.openSession, note.sessionId))
        }
        if (typeof settings.onAdopted === 'function') settings.onAdopted(snapshot.plan)
      },
    }).then((outcome) => {
      if (outcome === 'cancelled' && isCurrent()) setPhase('cancelled')
    })
  }

  /** 打开交接会话（失败态按钮；成功后已自动跳转过就不必再点）。 */
  function openHandover() {
    const note = handover
    if (note === null || note === undefined || note.delivered !== true) return
    setOpened(openHandoverOf(settings.openSession, note.sessionId))
  }

  async function cancel() {
    const current = job
    runToken.current += 1
    if (current !== null && current !== undefined && current.jobId !== '') {
      try {
        await requestCancel({ jobId: current.jobId, fetchImpl: settings.fetchImpl })
      } catch {
        /* 取消是尽力而为：失败也不阻塞 UI */
      }
    }
    setPhase(current === null || current === undefined ? 'form' : 'cancelled')
  }

  const plan = detail === null ? null : detail.plan
  const conflicts = plan === null ? [] : conflictsOf(plan)

  return {
    form,
    setField,
    toggleSkill,
    setMergeManifest,
    selectCandidate,
    phase,
    step: wizardStepOf(phase),
    issues,
    detail,
    plan,
    planRows: plan === null ? [] : planRows(plan),
    planStats: plan === null ? null : planStats(plan),
    // 覆盖授权（R-31）：勾选集合 + 冲突清单 + 两个动作；View 只负责画 checkbox。
    overwrite,
    conflicts,
    toggleOverwrite,
    setAllOverwrite,
    job,
    error,
    handover,
    opened,
    openHandover,
    submitScan,
    submitApply,
    cancel,
    backToForm,
    reset,
    prefill,
  }
}
