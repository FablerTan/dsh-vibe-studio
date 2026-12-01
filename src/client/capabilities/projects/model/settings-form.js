/**
 * dsh-vibe-studio — client Model：插件配置卡片（config.projectParent）
 *
 * 配置读写走 DSH 设置服务（`ctx.configForms`）：它按宿主插件 Config schema 给出 volatile
 * 字段的当前值、revision 与写入队列；写盘与重载由宿主设置服务 / 配置编辑器负责
 * （INV-2：client 不直接读写 profile 文件）。本文件只做纯函数：取值、校验、写操作形状、状态归一化。
 */

/** 配置 form 快照里的当前父目录（未配置 / 快照未就绪时为空串）。 */
function configParentOf(snapshot) {
  if (snapshot === null || snapshot === undefined || typeof snapshot !== 'object') return ''
  const value = snapshot.value
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return ''
  return asString(value.projectParent).trim()
}

/** 配置表单状态：loading（还没读到）/ unavailable（宿主没提供该命名空间）/ ready。 */
function configStatusOf(snapshot) {
  if (snapshot === null || snapshot === undefined || typeof snapshot !== 'object') return 'loading'
  if (snapshot.status === 'unavailable') return 'unavailable'
  return snapshot.status === 'ready' ? 'ready' : 'loading'
}

/**
 * 父目录校验：面板只拦明显错误（空 / 非绝对路径）。
 * 目录是否存在、是否在配置目录之内等规则仍由 host 引擎判定（INV-1）。
 */
function parentPathIssueOf(input) {
  const value = asString(input).trim()
  if (value === '') return { ok: false, message: '请填写项目父目录的绝对路径。' }
  if (!value.startsWith('/')) return { ok: false, message: '项目父目录必须是绝对路径（以 / 开头）。' }
  return { ok: true, value }
}

/** 保存 config.projectParent 的设置写操作（设置服务按字段路径写 profile 配置）。 */
function saveParentOpsOf(value) {
  return [{ op: 'set', path: [CONFIG_FIELD], value }]
}

/** 清除 config.projectParent 的设置写操作（回到未配置状态，不写空串）。 */
function clearParentOpsOf() {
  return [{ op: 'unset', path: [CONFIG_FIELD] }]
}

/** 任务派单 / 工作树配置（R-32）：从同一个 config form 快照读四项。 */
function worktreeSettingsOf(snapshot) {
  const value = snapshot !== null && snapshot !== undefined && typeof snapshot === 'object' && snapshot.value !== null
    && typeof snapshot.value === 'object' && !Array.isArray(snapshot.value)
    ? snapshot.value
    : {}
  const number = (input, fallback, max) => {
    const parsed = Number(input)
    if (!Number.isInteger(parsed) || parsed < 1) return fallback
    return parsed > max ? max : parsed
  }
  return {
    autoDispatch: value.autoDispatch !== false,
    maxRunningSessions: number(value.maxRunningSessions, 8, 10),
    maxRunningPerProject: number(value.maxRunningPerProject, 3, 10),
    worktreeMode: value.worktreeMode === true,
    // R-83（提案 0080）：合并后集成成功即自动提交集成产物；只有显式 false 才关。
    integrateCommit: value.integrateCommit !== false,
  }
}

/** 保存任务派单 / 工作树配置的设置写操作（一次 mutate 写四项）。 */
function saveWorktreeOpsOf(settings) {
  const record = settings !== null && typeof settings === 'object' ? settings : {}
  return [
    { op: 'set', path: ['autoDispatch'], value: record.autoDispatch === true },
    { op: 'set', path: ['maxRunningSessions'], value: Number(record.maxRunningSessions) },
    { op: 'set', path: ['maxRunningPerProject'], value: Number(record.maxRunningPerProject) },
    { op: 'set', path: ['worktreeMode'], value: record.worktreeMode === true },
    { op: 'set', path: ['integrateCommit'], value: record.integrateCommit !== false },
  ]
}

/** 资源根同步开关（R-115）：同一个 config form 快照里的 `syncEnabled`（缺省关闭）。 */
function syncSettingsOf(snapshot) {
  const value = snapshot !== null && snapshot !== undefined && typeof snapshot === 'object' && snapshot.value !== null
    && typeof snapshot.value === 'object' && !Array.isArray(snapshot.value)
    ? snapshot.value
    : {}
  return { enabled: value.syncEnabled === true }
}

/** 保存资源根同步开关的设置写操作（与远端地址 / 凭据分开：那两样在本机 storage，不进 profile）。 */
function saveSyncOpsOf(settings) {
  const record = settings !== null && typeof settings === 'object' ? settings : {}
  return [{ op: 'set', path: ['syncEnabled'], value: record.enabled === true }]
}

/** 工作树运行时状态（host 的 /tasks/worktree/status；只读）。 */
async function fetchWorktreeStatus(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const value = await requestEnvelope('/tasks/worktree/status', {
    method: 'GET',
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '读取工作树服务状态失败。',
  })
  return normalizeWorktreeStatus(value)
}

/** 工作树状态归一化：坏值一律按「不可用」，避免把关闭误判成可以打开。 */
function normalizeWorktreeStatus(raw) {
  const record = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  return {
    enabled: record.enabled === true,
    available: record.available === true,
    service: record.service === true,
    subprocess: record.subprocess === true,
    maxRunningSessions: Number.isInteger(record.maxRunningSessions) ? record.maxRunningSessions : 8,
    maxRunningPerProject: Number.isInteger(record.maxRunningPerProject) ? record.maxRunningPerProject : 3,
  }
}

/** 保存 / 清除结果 → 一句话反馈（null 表示尚未操作）。 */
function configMessageOf(accepted, value) {
  if (accepted === true) {
    return value === '' ? '已清除：项目父目录回到未配置状态。' : '已保存：项目父目录 = ' + value + '（立即生效）。'
  }
  return '保存未生效：配置可能刚被其他地方改过，请重试。'
}
