/**
 * dsh-vibe-studio — sync 能力：页面状态机（client ViewModel 层，R-115）
 *
 * 取数与状态：状态读面 → 差异 → 用户勾选 / 解冲突 → 起 job → 轮询进度 → 终态刷新差异。
 * 「哪些项该做」是 host 的判定（host/plan.js）；本层只记录用户的选择并组装提交信封。
 *
 * 口径：
 *  - 冲突没有默认侧：没选完时「推送 / 拉取」都禁用（并把原因写在 notice 里）；
 *  - 删除默认不勾（拉取 / 推送都可能删东西，默认保守）；
 *  - job 终态后自动重取一次差异（基线已更新），长日志按上限截断。
 */
function useSync() {
  const [page, setPage] = useState(emptySyncState())
  const [plan, setPlan] = useState(emptySyncPlan())
  const [selection, setSelection] = useState(emptySyncSelection())
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState(null)
  const [job, setJob] = useState({ id: '', status: '', lines: [], error: null, counts: null, snapshot: '', failed: [] })
  const [dialogOpen, setDialogOpen] = useState(false)
  const [draft, setDraft] = useState({ url: '', username: '', secret: '' })
  const sinceRef = useRef(0)
  const pollFailsRef = useRef(0)

  function failureOf(error, fallback) {
    return {
      message: errorMessageOf(error, fallback),
      hint: errorHintOf(error),
      code: error !== null && typeof error === 'object' ? asString(error.code) : '',
    }
  }

  async function loadPlan() {
    setPlan((previous) => ({ ...previous, loading: true, error: null }))
    try {
      const value = await syncApi.readPlan()
      const next = normalizeSyncPlan(value)
      setPlan(next)
      setSelection(next.data === null ? emptySyncSelection() : initialSyncSelectionOf(next.data))
    } catch (error) {
      setPlan({ loading: false, error: failureOf(error, '读取差异失败。'), data: null })
    }
  }

  async function loadState() {
    setBusy('state')
    try {
      const value = await syncApi.readState()
      const next = normalizeSyncState(value)
      setPage(next)
      setDraft({ url: next.remote.url, username: next.remote.username, secret: '' })
      if (next.enabled && next.remote.configured) await loadPlan()
    } catch (error) {
      setPage({ ...emptySyncState(), loading: false, error: failureOf(error, '读取同步状态失败。') })
    } finally {
      setBusy('')
    }
  }

  async function refresh() {
    setNotice('')
    setActionError(null)
    await loadState()
  }

  async function saveRemote() {
    setBusy('remote')
    setActionError(null)
    try {
      const value = await syncApi.saveRemote({ url: draft.url, username: draft.username, secret: draft.secret, enabled: true })
      const record = asRecord(value) ?? {}
      setDialogOpen(false)
      setNotice(record.baselineReset === true
        ? '远端地址变了：同步基线已作废，下一次按首次同步对比。'
        : '远端配置已保存。')
      await loadState()
    } catch (error) {
      setActionError(failureOf(error, '保存远端配置失败。'))
    } finally {
      setBusy('')
    }
  }

  async function testConnection() {
    setBusy('connect')
    setActionError(null)
    try {
      const value = await syncApi.connect()
      const record = asRecord(value) ?? {}
      setNotice(record.exists === true
        ? '连接成功：集合存在。'
        : '连接成功，但集合还不存在：首次推送会尝试创建；NAS 共享根通常要先在 NAS 上建好目录。')
    } catch (error) {
      setActionError(failureOf(error, '测试连接失败。'))
    } finally {
      setBusy('')
    }
  }

  async function clearRemote() {
    setBusy('remote')
    setActionError(null)
    try {
      await syncApi.clearRemote()
      setDialogOpen(false)
      setNotice('远端配置已清空（含凭据），同步基线已作废。')
      await loadState()
    } catch (error) {
      setActionError(failureOf(error, '清空远端配置失败。'))
    } finally {
      setBusy('')
    }
  }

  function toggle(group, rel) {
    setSelection((previous) => toggleSyncSelection(previous, group, rel))
  }

  function choose(rel, side) {
    setSelection((previous) => chooseSyncConflict(previous, rel, side))
  }

  function setGroup(group, on) {
    setSelection((previous) => {
      const data = plan.data
      const groups = asRecord(data?.groups) ?? {}
      const marks = {}
      for (const item of Array.isArray(groups[group]) ? groups[group] : []) {
        const rel = asString(asRecord(item)?.rel)
        if (rel !== '' && on === true) marks[rel] = true
      }
      return { ...previous, [group]: marks }
    })
  }

  async function run(action) {
    const unresolved = unresolvedSyncConflictsOf(plan, selection)
    if (unresolved.length > 0) {
      setNotice('还有 ' + unresolved.length + ' 个冲突没选一侧：每个冲突选「用本地」或「用远端」后才能执行。')
      return
    }
    const payload = syncApplyPayloadOf(plan, selection, action)
    if (payload.total === 0) {
      setNotice('没有选中任何项：先勾选要' + (action === 'push' ? '推送' : '拉取') + '的文件。')
      return
    }
    setBusy(action)
    setActionError(null)
    // 起任务前 host 还要重算一次差异（会发网络请求），先给一句在途提示，别让界面像卡死。
    setNotice('正在重新比对差异并启动任务…')
    try {
      const value = await syncApi.apply(payload)
      const jobId = asString(asRecord(value)?.jobId)
      sinceRef.current = 0
      pollFailsRef.current = 0
      setJob({ id: jobId, status: 'running', lines: [], error: null, counts: null, snapshot: '', failed: [] })
      setNotice(action === 'push' ? '开始推送…（逐项日志在下方）' : '开始拉取…（先做本地快照）')
    } catch (error) {
      setActionError(failureOf(error, '启动同步失败。'))
    } finally {
      setBusy('')
    }
  }

  async function cancel() {
    const jobId = asString(job.id)
    if (jobId === '') return
    try {
      await syncApi.cancelJob(jobId)
      setNotice('已请求取消：已完成的项目保留，剩余项不再执行。')
    } catch (error) {
      setActionError(failureOf(error, '取消失败。'))
    }
  }

  // 首屏：读状态（开启且已配置时顺带读差异）。
  useEffect(() => {
    void loadState()
  }, [])

  // 执行中轮询：自驱循环（每一轮自己续下一轮），只有终态或卸载才停。
  // 曾经的写法是「setTimeout 只排一次 + 依赖 [job.id, job.status, job.lines.length]」：
  // 首轮恰好没有新日志时这三个依赖都没变，effect 不会重跑 → 计时器不再续期，
  // 界面就永久停在「（还没有执行日志）」，即使后台任务早就跑完了。
  useEffect(() => {
    const jobId = asString(job.id)
    if (jobId === '' || isSyncJobTerminal(job.status)) return undefined
    let disposed = false
    let timer = null
    const tick = async () => {
      if (disposed) return
      try {
        const value = await syncApi.readJob(jobId, sinceRef.current)
        if (disposed) return
        const next = normalizeSyncJob(value)
        if (next !== null) {
          pollFailsRef.current = 0
          sinceRef.current = next.next
          setJob((previous) => {
            const lines = previous.lines.concat(next.lines)
            return {
              ...previous,
              status: next.status,
              lines: lines.length > SYNC_LOG_MAX_LINES ? lines.slice(lines.length - SYNC_LOG_MAX_LINES) : lines,
              error: next.error,
              counts: next.counts,
              snapshot: next.snapshot,
              failed: next.failed,
            }
          })
          if (next.status === 'done') {
            setNotice('同步完成：' + (next.failed.length > 0 ? '有 ' + next.failed.length + ' 项失败，看日志。' : '全部成功。'))
            void loadPlan()
            return
          }
          if (isSyncJobTerminal(next.status)) {
            setNotice(next.status === 'failed' ? '同步失败：看错误与日志。' : '同步已取消。')
            return
          }
        }
      } catch (error) {
        if (disposed) return
        pollFailsRef.current += 1
        // 偶发抖动（宿主忙 / 代理超时）不该直接判任务失败：连续失败到上限才收摊。
        if (pollFailsRef.current >= SYNC_POLL_MAX_FAILURES) {
          setJob((previous) => ({ ...previous, status: 'failed', error: failureOf(error, '读取同步进度失败。') }))
          setNotice('读取同步进度连续失败：任务可能仍在跑，点「重新读取差异」确认结果。')
          return
        }
      }
      if (!disposed) timer = setTimeout(tick, SYNC_POLL_INTERVAL_MS)
    }
    timer = setTimeout(tick, SYNC_POLL_INTERVAL_MS)
    return () => {
      disposed = true
      if (timer !== null) clearTimeout(timer)
    }
  }, [job.id, job.status])

  const unresolved = unresolvedSyncConflictsOf(plan, selection)
  const countsOfSelection = syncSelectionCountsOf(selection)
  const pushPayload = syncApplyPayloadOf(plan, selection, 'push')
  const pullPayload = syncApplyPayloadOf(plan, selection, 'pull')

  return {
    state: {
      page,
      plan,
      selection,
      busy,
      notice,
      actionError,
      job,
      dialogOpen,
      draft,
      unresolved,
      selectionCounts: countsOfSelection,
      pushTotal: pushPayload.total,
      pullTotal: pullPayload.total,
      running: asString(job.id) !== '' && !isSyncJobTerminal(job.status),
    },
    actions: {
      refresh,
      refreshPlan: loadPlan,
      openRemote: () => {
        setDraft({ url: page.remote.url, username: page.remote.username, secret: '' })
        setDialogOpen(true)
      },
      closeRemote: () => setDialogOpen(false),
      setDraftField: (field, value) => setDraft((previous) => ({ ...previous, [asString(field)]: asString(value) })),
      saveRemote,
      testConnection,
      clearRemote,
      toggle,
      choose,
      setGroup,
      run,
      cancel,
    },
  }
}
