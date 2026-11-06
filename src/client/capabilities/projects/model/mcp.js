/**
 * dsh-vibe-studio — client Model：项目 MCP 分配（R-34 / 提案 0034）
 *
 * 只做「归一化 + 请求形状 + 展示口径」：
 *  - 读：`GET /projects/item` 的增量字段 `mcp`（host 只读读面，不新增路由）；
 *  - 写：`POST /projects/operations/mcp`（`{ path, enabled }`；`enabled: null` = 恢复不限制）。
 * 不判断宿主 MCP 行怎么配（那是 profile 的事），也不重算 host 的白名单校验（INV-1）。
 */

/** 单个全局 MCP server 的展示归一化（缺 serverName 的坏条目跳过）。 */
function normalizeMcpServer(raw) {
  const record = asRecord(raw)
  if (record === undefined) return null
  const serverName = asString(record.serverName).trim()
  if (serverName === '') return null
  return {
    serverName,
    transport: asString(record.transport) === 'streamable-http' ? 'streamable-http' : 'stdio',
    target: asString(record.target),
  }
}

/**
 * 归一化 host 的 `mcp` 字段。
 * 旧 host 没有该字段 → null（视图按「不可用」降级，不猜语义）；`enabled` 坏形状 → null（按不限制）。
 */
function normalizeProjectMcp(raw) {
  const record = asRecord(raw)
  if (record === undefined) return null
  const servers = []
  for (const item of Array.isArray(record.servers) ? record.servers : []) {
    const server = normalizeMcpServer(item)
    if (server !== null) servers.push(server)
  }
  let enabled = null
  if (Array.isArray(record.enabled)) {
    enabled = []
    for (const item of record.enabled) {
      const name = asString(item).trim()
      if (name === '' || enabled.includes(name)) continue
      enabled.push(name)
    }
  } else if (record.enabled !== null && record.enabled !== undefined) {
    // 既不是数组也不是 null：按「不限制」展示（host 坏形状不锁死用户会话）。
    enabled = null
  }
  const stale = []
  for (const item of Array.isArray(record.stale) ? record.stale : []) {
    const name = asString(item).trim()
    if (name !== '' && !stale.includes(name)) stale.push(name)
  }
  return {
    servers,
    enabled,
    stale,
    updatedAt: asString(record.updatedAt),
    error: asString(record.error),
  }
}

/** 区块状态 → 文案 / tone（视图与探针共用同一口径）。 */
function mcpStateOf(mcp) {
  if (mcp === null || mcp === undefined) return { id: 'unavailable', label: '不可用', tone: 'muted' }
  if (mcp.error !== '' && mcp.servers.length === 0) return { id: 'unreadable', label: '读取失败', tone: 'warn' }
  if (mcp.enabled === null) return { id: 'unrestricted', label: '不限制', tone: 'muted' }
  if (mcp.enabled.length === 0) return { id: 'blocked', label: '全部屏蔽', tone: 'warn' }
  return { id: 'assigned', label: '已分配 ' + String(mcp.enabled.length) + ' 个', tone: 'ok' }
}

/** 草稿初值：未配置 = 全部 server（开始分配时全选）；已配置 = 白名单副本。 */
function mcpDraftOf(mcp) {
  if (mcp === null || mcp === undefined) return []
  if (mcp.enabled === null) return mcp.servers.map((server) => server.serverName)
  // 已不存在的 server 不进草稿：保存时 host 会按「未知 serverName」拒绝（stale 只在界面上提示）。
  const stale = new Set(mcp.stale)
  return mcp.enabled.filter((name) => !stale.has(name))
}

/** server 行的一句话：name · transport · 目标（目标缺省不显示）。 */
function mcpServerLineOf(server) {
  if (server === null || server === undefined) return ''
  const parts = [server.serverName, server.transport]
  if (server.target !== '') parts.push(server.target)
  return parts.join(' · ')
}

/** 保存请求体：enabled 只发字符串数组或 null（与 host 的 `normalizeEnabledInput` 同口径）。 */
function mcpPayloadOf(path, enabled) {
  const target = asString(path).trim()
  if (target === '') throw apiErrorOf('缺少项目路径，无法保存 MCP 分配。', 'INVALID_INPUT')
  if (enabled === null) return { path: target, enabled: null }
  const list = []
  for (const item of Array.isArray(enabled) ? enabled : []) {
    const name = asString(item).trim()
    if (name !== '' && !list.includes(name)) list.push(name)
  }
  return { path: target, enabled: list }
}

/** 保存项目 MCP 分配（只有用户点击保存才会走到这里，INV-5）。 */
async function saveProjectMcp(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const payload = mcpPayloadOf(settings.path, settings.enabled)
  const value = await requestEnvelope(PROJECTS_PATHS.mcp, {
    method: 'POST',
    body: payload,
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '保存项目 MCP 分配失败。',
  })
  const mcp = normalizeProjectMcp(value)
  if (mcp === null) throw apiErrorOf('宿主没有返回 MCP 分配结果；请重试。', 'INVALID_RESPONSE')
  return mcp
}
