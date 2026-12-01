/**
 * dsh-vibe-studio — sync 能力的视图模型纯函数（client Model 层，R-115）
 *
 * 只做「形状归一化 + 选择状态 + 提交信封」三件事，全部纯函数（不碰 React / fetch），
 * 探针直接断言。判定「哪些项该做」在 host（plan.js）；这里只决定「用户选了哪些」。
 */

/** 空状态（视图不用判 null）。 */
function emptySyncState() {
  return {
    loading: true,
    error: null,
    enabled: false,
    remote: { url: '', username: '', hasSecret: false, configured: false, updatedAt: '', fallback: '' },
    baseline: { files: 0, syncedAt: '', stale: false },
    lastRun: { syncedAt: '', counts: null, failed: 0 },
    backupsRoot: '',
  }
}

/** 空差异。 */
function emptySyncPlan() {
  return { loading: false, error: null, data: null }
}

/** 空选择：分组 → { rel: true }，冲突 → { rel: 'local' | 'remote' | '' }。 */
function emptySyncSelection() {
  return { push: {}, pull: {}, removeRemote: {}, removeLocal: {}, conflicts: {} }
}

function countOf(map) {
  return Object.keys(map !== null && typeof map === 'object' ? map : {}).length
}

/** 计划读面有两种传法：包着 `data` 的归一结果，或直接是 host 读面本体。 */
function syncPlanDataOf(plan) {
  const wrapper = asRecord(plan)
  if (wrapper === undefined) return {}
  const data = asRecord(wrapper.data)
  return data === undefined ? wrapper : data
}

/** 归一化 host 状态读面。 */
function normalizeSyncState(value) {
  const record = asRecord(value)
  if (record === undefined) return { ...emptySyncState(), loading: false }
  const remote = asRecord(record.remote) ?? {}
  const baseline = asRecord(record.baseline) ?? {}
  const lastRun = asRecord(record.lastRun) ?? {}
  const counts = asRecord(lastRun.counts)
  return {
    loading: false,
    error: null,
    enabled: record.enabled === true,
    remote: {
      url: asString(remote.url),
      username: asString(remote.username),
      hasSecret: remote.hasSecret === true,
      configured: remote.configured === true,
      updatedAt: asString(remote.updatedAt),
      fallback: asString(remote.fallback),
    },
    baseline: {
      files: Number(baseline.files) || 0,
      syncedAt: asString(baseline.syncedAt),
      stale: baseline.stale === true,
    },
    lastRun: {
      syncedAt: asString(lastRun.syncedAt),
      counts: counts === undefined ? null : counts,
      failed: Number(lastRun.failed) || 0,
    },
    backupsRoot: asString(record.backupsRoot),
  }
}

function normalizeEntry(item, kind) {
  const record = asRecord(item)
  if (record === undefined) return null
  const rel = asString(record.rel)
  if (rel === '') return null
  const entry = { rel, size: Number(record.size) || 0 }
  if (kind === 'push' || kind === 'pull') entry.kind = asString(record.kind) === 'add' ? 'add' : 'update'
  if (kind === 'conflicts') {
    entry.reason = asString(record.reason) || 'both-changed'
    const local = asRecord(record.local)
    const remote = asRecord(record.remote)
    entry.local = local === undefined ? null : { size: Number(local.size) || 0, mtime: asString(local.mtime) }
    entry.remote = remote === undefined ? null : { size: Number(remote.size) || 0, mtime: asString(remote.mtime) }
  }
  return entry
}

function normalizeGroup(value, kind) {
  const out = []
  for (const item of Array.isArray(value) ? value : []) {
    const entry = normalizeEntry(item, kind)
    if (entry !== null) out.push(entry)
  }
  return out
}

/** 归一化 host 差异读面（结构坏的行丢掉，不整页失败）。 */
function normalizeSyncPlan(value) {
  const record = asRecord(value)
  if (record === undefined) return { loading: false, error: null, data: null }
  const groups = asRecord(record.groups) ?? {}
  const summary = asRecord(record.summary) ?? {}
  const local = asRecord(record.local) ?? {}
  const remote = asRecord(record.remote) ?? {}
  const baseline = asRecord(record.baseline) ?? {}
  return {
    loading: false,
    error: null,
    data: {
      planDigest: asString(record.planDigest),
      checkedAt: asString(record.checkedAt),
      remote: { url: asString(remote.url), username: asString(remote.username), exists: remote.exists === true },
      local: { files: Number(local.files) || 0, bytes: Number(local.bytes) || 0, dirs: Number(local.dirs) || 0 },
      baseline: { files: Number(baseline.files) || 0, syncedAt: asString(baseline.syncedAt), stale: baseline.stale === true },
      groups: {
        push: normalizeGroup(groups.push, 'push'),
        pull: normalizeGroup(groups.pull, 'pull'),
        removeRemote: normalizeGroup(groups.removeRemote, 'removeRemote'),
        removeLocal: normalizeGroup(groups.removeLocal, 'removeLocal'),
        conflicts: normalizeGroup(groups.conflicts, 'conflicts'),
        identical: normalizeGroup(groups.identical, 'identical'),
      },
      summary: {
        push: Number(summary.push) || 0,
        pull: Number(summary.pull) || 0,
        removeRemote: Number(summary.removeRemote) || 0,
        removeLocal: Number(summary.removeLocal) || 0,
        conflicts: Number(summary.conflicts) || 0,
        identical: Number(summary.identical) || 0,
      },
      notes: (Array.isArray(record.notes) ? record.notes : []).filter((note) => typeof note === 'string' && note !== ''),
      skipped: (Array.isArray(record.skipped) ? record.skipped : [])
        .map((item) => asRecord(item))
        .filter((item) => item !== undefined && asString(item.rel) !== '')
        .map((item) => ({ rel: asString(item.rel), code: asString(item.code), message: asString(item.message) })),
      baselineError: asString(record.baselineError),
    },
  }
}

/**
 * 默认选择：新增 / 修改 / 拉取默认勾选；删除默认不勾；冲突没有默认侧（必须人选）。
 * @param {{ groups?: any } | null} plan
 */
function initialSyncSelectionOf(plan) {
  const groups = asRecord(asRecord(plan)?.groups) ?? {}
  const pick = (value) => {
    const out = {}
    for (const item of Array.isArray(value) ? value : []) {
      const rel = asString(asRecord(item)?.rel)
      if (rel !== '') out[rel] = true
    }
    return out
  }
  const conflicts = {}
  for (const item of Array.isArray(groups.conflicts) ? groups.conflicts : []) {
    const rel = asString(asRecord(item)?.rel)
    if (rel !== '') conflicts[rel] = ''
  }
  return {
    push: pick(groups.push),
    pull: pick(groups.pull),
    removeRemote: {},
    removeLocal: {},
    conflicts,
  }
}

/** 切换一个普通分组的勾选。 */
function toggleSyncSelection(selection, group, rel) {
  const base = selection !== null && typeof selection === 'object' ? selection : emptySyncSelection()
  const value = asString(rel)
  if (value === '' || !['push', 'pull', 'removeRemote', 'removeLocal'].includes(group)) return base
  const current = base[group] !== null && typeof base[group] === 'object' ? base[group] : {}
  const next = { ...current }
  if (next[value] === true) delete next[value]
  else next[value] = true
  return { ...base, [group]: next }
}

/** 给一个冲突项选一侧（local / remote；已选同一侧 = 取消？不：冲突必须选一侧，重复点保持）。 */
function chooseSyncConflict(selection, rel, side) {
  const base = selection !== null && typeof selection === 'object' ? selection : emptySyncSelection()
  const value = asString(rel)
  const choice = side === 'local' || side === 'remote' ? side : ''
  const conflicts = { ...(base.conflicts !== null && typeof base.conflicts === 'object' ? base.conflicts : {}) }
  if (value !== '' && choice !== '') conflicts[value] = choice
  return { ...base, conflicts }
}

/** 冲突里还没选一侧的项（有序：按计划里的顺序）。 */
function unresolvedSyncConflictsOf(plan, selection) {
  const groups = asRecord(syncPlanDataOf(plan).groups) ?? {}
  const choices = asRecord(asRecord(selection)?.conflicts) ?? {}
  const out = []
  for (const item of Array.isArray(groups.conflicts) ? groups.conflicts : []) {
    const rel = asString(asRecord(item)?.rel)
    if (rel === '') continue
    const choice = asString(choices[rel])
    if (choice !== 'local' && choice !== 'remote') out.push(rel)
  }
  return out
}

/** 选择计数（按钮文案 / 状态条）。 */
function syncSelectionCountsOf(selection) {
  const record = selection !== null && typeof selection === 'object' ? selection : emptySyncSelection()
  const conflicts = countOf(record.conflicts)
  return {
    push: countOf(record.push),
    pull: countOf(record.pull),
    removeRemote: countOf(record.removeRemote),
    removeLocal: countOf(record.removeLocal),
    conflicts,
  }
}

/**
 * 组装执行信封：推送方向 = 勾选的 push + 远端删除删除 + 选「用本地」的冲突；
 * 拉取方向 = 勾选的 pull + 本地删除 + 选「用远端」的冲突。
 * @param {{ data?: any } | null} plan
 * @param {any} selection
 * @param {'push'|'pull'} action
 */
function syncApplyPayloadOf(plan, selection, action) {
  const data = syncPlanDataOf(plan)
  const groups = asRecord(data.groups) ?? {}
  const selected = asRecord(selection) ?? {}
  const chosenOf = (group) => {
    const marks = asRecord(selected[group]) ?? {}
    const out = []
    for (const item of Array.isArray(groups[group]) ? groups[group] : []) {
      const rel = asString(asRecord(item)?.rel)
      if (rel !== '' && marks[rel] === true) out.push(rel)
    }
    return out
  }
  const push = action === 'push' ? chosenOf('push') : []
  const pull = action === 'pull' ? chosenOf('pull') : []
  const removeRemote = action === 'push' ? chosenOf('removeRemote') : []
  const removeLocal = action === 'pull' ? chosenOf('removeLocal') : []
  const conflicts = []
  const choices = asRecord(selected.conflicts) ?? {}
  for (const item of Array.isArray(groups.conflicts) ? groups.conflicts : []) {
    const rel = asString(asRecord(item)?.rel)
    const choice = asString(choices[rel])
    if (rel === '') continue
    if (action === 'push' && choice === 'local') conflicts.push({ rel, choose: 'local' })
    if (action === 'pull' && choice === 'remote') conflicts.push({ rel, choose: 'remote' })
  }
  const total = push.length + pull.length + removeRemote.length + removeLocal.length + conflicts.length
  return {
    planDigest: asString(data.planDigest),
    push,
    pull,
    removeRemote,
    removeLocal,
    conflicts,
    total,
  }
}

/** 字节数 → 人读（B / KB / MB / GB）。 */
function formatSyncBytes(value) {
  const bytes = Number(value)
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B'
  if (bytes < 1024) return Math.round(bytes) + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(bytes < 10240 ? 1 : 0) + ' KB'
  if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
  return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB'
}

/** job 状态是否终态。 */
function isSyncJobTerminal(status) {
  return SYNC_JOB_TERMINAL[asString(status)] === true
}

/** 归一化 job 读面（host 保证形状，仍防御式丢坏行）。 */
function normalizeSyncJob(value) {
  const record = asRecord(value)
  if (record === undefined) return null
  const lines = []
  for (const line of Array.isArray(record.lines) ? record.lines : []) {
    // host 的日志行是 `{ n, text }`（带行号，便于 since 增量读）；字符串形状留着给旧 host / 探针。
    if (typeof line === 'string') {
      lines.push(line)
      continue
    }
    const entry = asRecord(line)
    const text = entry === undefined ? '' : asString(entry.text)
    if (text !== '') lines.push(text)
  }
  const result = asRecord(record.result)
  const error = asRecord(record.error)
  const counts = result === undefined ? null : asRecord(result.counts)
  return {
    jobId: asString(record.jobId),
    status: asString(record.status) || 'running',
    next: typeof record.next === 'number' && record.next > 0 ? record.next : 0,
    lines,
    counts: counts === undefined ? null : counts,
    snapshot: result === undefined ? '' : asString(result.snapshot),
    failed: result === undefined ? [] : (Array.isArray(result.failed) ? result.failed : []),
    error: error === undefined ? null : { code: asString(error.code) || 'JOB_FAILED', message: asString(error.message) || '同步失败。' },
    degraded: record.degraded === true,
    finishedAt: asString(record.finishedAt),
  }
}
