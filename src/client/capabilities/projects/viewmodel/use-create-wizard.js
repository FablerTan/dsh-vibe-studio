/**
 * dsh-vibe-studio — client ViewModel：创建子页状态机（R-9）
 *
 * 流程（product-vision §2.2）：填表 → 生成计划（只读）→ 计划预览 → 确认执行 → 逐行日志 → 完成。
 * 阶段：form → planning → preview → applying → done | failed | cancelled。
 * 纪律：只有用户点击「生成计划 / 确认执行」才发写请求（INV-5）；执行必须带同一份计划摘要
 * （host 重算后比对，不一致即 PLAN_STALE）；轮询统一走 job-tracker（INV-6）。
 */

/** 步骤指示：1 填表 · 2 计划预览 · 3 执行日志。 */
function wizardStepOf(phase) {
  if (phase === 'form') return 1
  if (phase === 'planning' || phase === 'preview') return 2
  return 3
}

/**
 * @param {{ configuredParent?: string, onCreated?: Function, openSession?: Function, fetchImpl?: Function, pollIntervalMs?: number, defaultSkills?: string[] }} [options]
 */
function useCreateWizard(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const configuredParent = asString(settings.configuredParent)
  const pollIntervalMs = typeof settings.pollIntervalMs === 'number' && settings.pollIntervalMs >= 0
    ? settings.pollIntervalMs
    : POLL_INTERVAL_MS
  const [form, setForm] = useState(emptyCreateForm)
  const [phase, setPhase] = useState('form')
  const [issues, setIssues] = useState([])
  const [job, setJob] = useState(null)
  const [plan, setPlan] = useState(null)
  const [error, setError] = useState(null)
  // 会话交接（R-11）：handover 来自任务状态；opened 记录自动跳转是否真的发生。
  const [handover, setHandover] = useState(null)
  const [opened, setOpened] = useState(false)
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

  /**
   * 切模板：技能选择按新模板重算（模板映射的全集）。
   * R-91 起技能是真实副本，选错模板会把别的生态的技能拷进项目；这里只保留新模板可用的选择。
   */
  function setTemplate(value) {
    const templateId = asString(value)
    setForm((current) => {
      const available = filterSkillsForTemplate(settings.catalogSkills, templateId).map((skill) => skill.id)
      const kept = (Array.isArray(current.skills) ? current.skills : []).filter((id) => available.includes(id))
      return { ...current, template: templateId, skills: kept.length > 0 ? kept : available }
    })
    setIssues((current) => (current.length === 0 ? current : []))
  }

  function setGit(enabled) {
    setForm((current) => ({ ...current, git: enabled !== false }))
  }

  /** 勾选 / 取消一个技能（只改表单；技能是否可用、装到哪由 host 引擎决定，INV-1）。 */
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

  /** 回到填表：作废正在跑的任务轮询，保留已填内容（用户改了再生成计划）。 */
  function backToForm() {
    runToken.current += 1
    setJob(null)
    setPlan(null)
    setError(null)
    setIssues([])
    setHandover(null)
    setOpened(false)
    jumped.current = false
    setPhase('form')
  }

  /**
   * 清空表单（回到看板 / 再次进创建页时由组合根调用）。
   * R-28：可带 defaultSkills（组合根按实时技能目录给，例如 project-status）——新项目默认勾选，
   * 用户仍可取消；技能不在目录里时不预选，避免提交一个面板上看不见的技能。
   */
  function reset(next) {
    const value = next !== null && typeof next === 'object' ? next : {}
    const defaultSkills = Array.isArray(value.defaultSkills)
      ? value.defaultSkills.filter((item) => typeof item === 'string' && item.trim() !== '')
      : []
    backToForm()
    setForm(defaultSkills.length === 0
      ? emptyCreateForm()
      : { ...emptyCreateForm(), skills: [...defaultSkills] })
  }

  /** 起任务并轮询到终态；token 变化即视为本轮作废（用户返回 / 取消 / 重新提交）。 */
  async function track(action, input) {
    const token = runToken.current + 1
    runToken.current = token
    const isCurrent = () => runToken.current === token
    setError(null)
    setIssues([])
    setJob(null)
    setPhase(action === 'plan' ? 'planning' : 'applying')
    const outcome = await trackJob({
      action,
      kind: 'create',
      input,
      fetchImpl: settings.fetchImpl,
      pollIntervalMs,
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
        if (action === 'plan') {
          if (snapshot.plan === null) {
            setError({ code: 'INVALID_RESPONSE', message: 'host 没有返回计划内容；请重试。' })
            setPhase('failed')
            return
          }
          setPlan(snapshot.plan)
          setPhase('preview')
          return
        }
        setPlan(snapshot.plan)
        setPhase('done')
        // 成功交接（R-11）：默认自动打开交接会话；只跳一次，缺 uiWorkspace 时留给面板兜底。
        const note = snapshot.handover
        if (note !== null && note !== undefined && note.delivered === true && !jumped.current) {
          jumped.current = true
          setOpened(openHandoverOf(settings.openSession, note.sessionId))
        }
        if (typeof settings.onCreated === 'function') settings.onCreated(snapshot.plan)
      },
    })
    if (outcome === 'cancelled' && isCurrent()) setPhase('cancelled')
  }

  function submitPlan() {
    const value = normalizeCreateForm(form)
    const found = formIssuesOf(value, configuredParent)
    if (found.length > 0) {
      setIssues(found)
      setPhase('form')
      return
    }
    track('plan', planInputOf(value, configuredParent))
  }

  function submitApply() {
    if (plan === null) return
    track('apply', applyInputOf(form, plan, configuredParent))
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

  return {
    form,
    setField,
    setTemplate,
    setGit,
    toggleSkill,
    phase,
    step: wizardStepOf(phase),
    issues,
    plan,
    planRows: plan === null ? [] : planRows(plan),
    planStats: plan === null ? null : planStats(plan),
    job,
    error,
    handover,
    opened,
    openHandover,
    configuredParent,
    submitPlan,
    submitApply,
    cancel,
    backToForm,
    reset,
  }
}
