/**
 * dsh-vibe-studio — client ViewModel：创建子页状态机（R-9）
 *
 * 流程（product-vision §2.2）：填表 → 生成计划（只读）→ 计划预览 → 确认执行 → 逐行日志 → 完成。
 * 阶段：form → planning → preview → applying → done | failed | cancelled。
 * 纪律：只有用户点击「生成计划 / 确认执行」才发写请求（INV-5）；执行必须带同一份计划摘要
 * （host 重算后比对，不一致即 PLAN_STALE）；轮询用增量日志并保证终态一定被处理（INV-6）。
 */

const POLL_INTERVAL_MS = 700

function delay(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, typeof ms === 'number' && ms >= 0 ? ms : 0)
  })
}

/** 步骤指示：1 填表 · 2 计划预览 · 3 执行日志。 */
function wizardStepOf(phase) {
  if (phase === 'form') return 1
  if (phase === 'planning' || phase === 'preview') return 2
  return 3
}

/**
 * @param {{ configuredParent?: string, onCreated?: Function, fetchImpl?: Function, pollIntervalMs?: number }} [options]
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
  const runToken = useRef(0)

  function setField(name, value) {
    setForm((current) => {
      const next = { ...current }
      next[name] = value
      return next
    })
    setIssues((current) => (current.length === 0 ? current : []))
  }

  function setGit(enabled) {
    setForm((current) => ({ ...current, git: enabled !== false }))
  }

  /** 回到填表：作废正在跑的任务轮询，保留已填内容（用户改了再生成计划）。 */
  function backToForm() {
    runToken.current += 1
    setJob(null)
    setPlan(null)
    setError(null)
    setIssues([])
    setPhase('form')
  }

  function reset() {
    backToForm()
    setForm(emptyCreateForm())
  }

  /** 起任务并轮询到终态；token 变化即视为本轮作废（用户返回 / 取消 / 重新提交）。 */
  async function track(action, input) {
    const token = runToken.current + 1
    runToken.current = token
    setError(null)
    setIssues([])
    setJob(null)
    setPhase(action === 'plan' ? 'planning' : 'applying')
    let jobId = ''
    try {
      const started = await startRun({ action, kind: 'create', input, fetchImpl: settings.fetchImpl })
      jobId = started.jobId
    } catch (failure) {
      if (token !== runToken.current) return
      setError(failure)
      setPhase('failed')
      return
    }
    if (token !== runToken.current) return
    let since = 0
    for (;;) {
      await delay(pollIntervalMs)
      if (token !== runToken.current) return
      let snapshot
      try {
        snapshot = await fetchJobState({ jobId, since, fetchImpl: settings.fetchImpl })
      } catch (failure) {
        if (token !== runToken.current) return
        setError(failure)
        setPhase('failed')
        return
      }
      if (token !== runToken.current) return
      if (snapshot === null) continue
      since = snapshot.next
      setJob((current) => ({
        ...snapshot,
        lines: appendLines(current === null || current === undefined ? [] : current.lines, snapshot.lines),
      }))
      if (!isJobTerminal(snapshot.status)) continue
      if (snapshot.status === 'failed') {
        setError(snapshot.error === null ? { code: 'JOB_FAILED', message: '任务失败。' } : snapshot.error)
        setPhase('failed')
        return
      }
      if (snapshot.status === 'cancelled') {
        setPhase('cancelled')
        return
      }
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
      if (typeof settings.onCreated === 'function') settings.onCreated()
      return
    }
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
    setGit,
    phase,
    step: wizardStepOf(phase),
    issues,
    plan,
    planRows: plan === null ? [] : planRows(plan),
    planStats: plan === null ? null : planStats(plan),
    job,
    error,
    configuredParent,
    submitPlan,
    submitApply,
    cancel,
    backToForm,
    reset,
  }
}
