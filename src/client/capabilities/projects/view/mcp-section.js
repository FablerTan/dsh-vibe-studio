/**
 * dsh-vibe-studio — client View：设置页「MCP（本项目）」区块（R-34 / 提案 0034）
 *
 * 只负责画：全局 MCP 清单（来自 host 只读读面的脱敏字段）、本项目白名单勾选、
 * 「为本项目分配 / 保存 / 取消 / 恢复不限制」动作。规则（哪些能勾、白名单怎么校验）都在 host；
 * 这里不重算、不发请求（请求在 ViewModel）。排版走 theme.js 的 vibe- 类名（D22 令牌）。
 *
 * 四种形态：不可用（旧 host 没有 mcp 字段）/ 读取失败 / 未配置（不限制）/ 已配置（白名单）。
 */

/** 一行 server：勾选框 + 名称 + transport / 目标说明。 */
function McpServerRow(props) {
  const server = props.server
  const checked = props.checked === true
  const editable = props.editable === true
  return h('label', {
    key: server.serverName,
    className: 'vibe-check-row',
    'data-vibe-mcp-server': server.serverName,
  },
  h('input', {
    type: 'checkbox',
    className: 'vibe-check',
    'data-vibe-mcp-check': server.serverName,
    checked,
    disabled: !editable,
    onChange(event) {
      const target = event !== null && typeof event === 'object' ? event.target : undefined
      const next = target !== undefined && target !== null ? target.checked === true : event === true
      if (typeof props.onToggle === 'function') props.onToggle(server.serverName, next)
    },
  }),
  h('span', null,
    h('span', { className: 'vibe-check-label' }, server.serverName),
    h('span', { className: 'vibe-field-hint', 'data-vibe-mcp-server-meta': server.serverName },
      mcpServerLineOf(server)),
  ),
  )
}

/**
 * 设置页「MCP（本项目）」区块。
 * @param {{ mcp: object | null, panel: object }} props mcp 是 detail.mcp（归一化后）；panel 是 useProjectMcp 的返回值
 */
function McpSection(props) {
  const panel = props.panel
  if (panel === null || panel === undefined) return null
  const mcp = panel.mcp === undefined ? null : panel.mcp
  const state = mcpStateOf(mcp)
  const draft = Array.isArray(panel.draft) ? panel.draft : null
  const editing = draft !== null
  const busy = panel.busy === true
  const servers = mcp === null ? [] : mcp.servers
  const stale = mcp === null ? [] : mcp.stale
  const checkedOf = (serverName) => {
    if (editing) return draft.includes(serverName)
    if (mcp === null || mcp.enabled === null) return true
    return mcp.enabled.includes(serverName)
  }

  const head = h('div', { className: 'vibe-ws-section-head' },
    h('h3', { className: 'vibe-section-title' }, 'MCP（本项目）'),
    h(Badge, { tone: state.tone }, state.label),
  )

  const messages = []
  if (panel.error !== null && panel.error !== undefined && panel.error !== '') {
    const errorText = typeof panel.error === 'string'
      ? panel.error
      : asString(panel.error.message)
    const hintText = typeof panel.error === 'object' && panel.error !== null ? asString(panel.error.hint) : ''
    messages.push(h('div', { key: 'error', className: 'vibe-notice vibe-notice--warn', role: 'status', 'data-vibe-mcp-error': '' },
      errorText + (hintText === '' ? '' : ' ' + hintText)))
  }
  if (panel.notice !== '') {
    messages.push(h('div', { key: 'notice', className: 'vibe-notice vibe-notice--ok', role: 'status', 'data-vibe-mcp-notice': '' }, panel.notice))
  }
  if (mcp !== null && mcp.error !== '') {
    messages.push(h(WarningBar, { key: 'read', warnings: [mcp.error] }))
  }

  if (mcp === null) {
    return h('div', { className: 'vibe-ws-section', 'data-vibe-mcp': 'unavailable' },
      head,
      h('p', { className: 'vibe-field-hint' },
        '当前宿主版本没有返回 MCP 分配读面（可能还没重启该 profile 的 GUI）：本项目按「不限制」工作。'),
    )
  }

  if (servers.length === 0) {
    return h('div', { className: 'vibe-ws-section', 'data-vibe-mcp': 'empty' },
      head,
      ...messages,
      h(NoticeBar, null,
        '当前 profile 没有配置 MCP server：先在 profile 的 cordis.patch.yml 里加 @deepseek-ai/dsh-mcp-client 行' +
        '（一条连一台），重启 GUI 后这里会出现可选清单。'),
      h('p', { className: 'vibe-field-hint' },
        '本区块只负责「本项目看得到哪些 server」，不负责添加 server，也不复制连接参数与密钥。'),
    )
  }

  const rows = servers.map((server) => h(McpServerRow, {
    key: server.serverName,
    server,
    checked: checkedOf(server.serverName),
    editable: editing && !busy,
    onToggle: panel.toggle,
  }))

  const actions = []
  if (editing) {
    actions.push(h('button', {
      key: 'save',
      type: 'button',
      className: buttonClass('primary'),
      'data-vibe-mcp-save': '',
      disabled: busy,
      title: '保存到 .vibe-studio/mcp.json（只写这一个文件）',
      onClick() {
        if (typeof panel.save === 'function') panel.save()
      },
    }, busy ? '保存中…' : '保存分配'))
    actions.push(h('button', {
      key: 'cancel',
      type: 'button',
      className: buttonClass('secondary'),
      'data-vibe-mcp-cancel': '',
      disabled: busy,
      onClick() {
        if (typeof panel.cancel === 'function') panel.cancel()
      },
    }, '取消'))
  } else if (mcp.enabled === null) {
    actions.push(h('button', {
      key: 'start',
      type: 'button',
      className: buttonClass('primary'),
      'data-vibe-mcp-start': '',
      disabled: busy,
      title: '为本项目选择可见的 MCP server',
      onClick() {
        if (typeof panel.start === 'function') panel.start()
      },
    }, '为本项目分配'))
  } else {
    actions.push(h('button', {
      key: 'edit',
      type: 'button',
      className: buttonClass('primary'),
      'data-vibe-mcp-start': '',
      disabled: busy,
      title: '调整本项目的 MCP 分配',
      onClick() {
        if (typeof panel.start === 'function') panel.start()
      },
    }, '调整分配'))
  }
  if (!editing && mcp.enabled !== null) {
    actions.push(h('button', {
      key: 'restore',
      type: 'button',
      className: buttonClass('secondary'),
      'data-vibe-mcp-restore': '',
      disabled: busy,
      title: '删除本项目的 MCP 配置，恢复「不限制」',
      onClick() {
        if (typeof panel.restore === 'function') panel.restore()
      },
    }, '恢复不限制'))
  }

  const hint = editing
    ? '勾选本项目需要的 server；取消勾选表示该 server 的工具在本项目会话里不可见。保存后对之后新建的会话生效。'
    : (mcp.enabled === null
      ? '未配置：本项目不限制，所有 MCP 工具都可见（与现状一致）。为本项目分配后只保留勾选的 server。'
      : '已按白名单收窄：只有勾选的 server 的工具在本项目会话里可见；其余 MCP 工具会被隐藏。')

  return h('div', { className: 'vibe-ws-section', 'data-vibe-mcp': state.id },
    head,
    ...messages,
    stale.length === 0
      ? null
      : h(WarningBar, {
        warnings: ['白名单里有已不存在的 server：' + stale.join('、') + '（保存时会被丢弃；可在「调整分配」后保存）。'],
      }),
    h('p', { className: 'vibe-ws-diff-line' }, hint),
    h('div', { className: 'vibe-mcp-list' }, rows),
    h('div', { className: 'vibe-mcp-actions' }, actions),
    h('p', { className: 'vibe-field-hint' },
      '配置写入项目内 .vibe-studio/mcp.json（schema 1，随项目入库）；只存 serverName 白名单，' +
      '不复制连接参数，也不含密钥。改动只影响「之后新建的会话」，进行中的会话保持创建时的快照。'),
  )
}
