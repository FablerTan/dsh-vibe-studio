/**
 * dsh-vibe-studio — client View：项目工作台（R-28；v0.19.1 起单页 + 差异子页）
 *
 * 工作台**只有一个主页**（没有页内 tab）：页头 → 项目状态（AI 维护）。**项目详情不再渲染待办栏**
 * （用户明确「暂时不需要」；host 读面仍返回 `todos` / `todosError`，恢复只动这一层视图）。
 * **插件事实与补齐差异都不在主页**：动作区「设置」按钮打开
 * **设置弹层**（v0.19.2 起放补齐差异、v0.24.1 起插件事实也从主页移入；v0.59.0 / R-75 起入口
 * 从面板左下角浮动按钮搬到本弹层动作区；只读）。两层共用同一个 useProjectDetail 状态，切页不重新请求。
 *
 * 全部是展示：数据来自 host 只读路由 GET /projects/item，状态库只读；写盘仍在纳管子页（INV-5 / D24）。
 * 不重新实现技能落点（INV-1）；排版 / 颜色走 theme.js 的 vibe- 类名（D22 令牌）。
 */

/** 摘要行（键 / 值两列；key 只用于 React 列表）。 */
function DetailSummaryRows(props) {
  const rows = Array.isArray(props.rows) ? props.rows : []
  return h('div', { className: 'vibe-summary' }, rows.map((row) => h(Fragment, { key: row.key },
    h('span', { className: 'vibe-summary-key' }, row.label),
    h('span', { className: 'vibe-summary-value' }, row.value),
  )))
}

/** 元信息行：有 manifest 才画 manifest 相关行；缺字段用「—」而不是猜。 */
function detailRowsOf(detail, manifest, stateMeta, templates) {
  const rows = [
    { key: 'id', label: '项目 id', value: manifest !== null && manifest.id !== '' ? manifest.id : detail.dirName || '—' },
    { key: 'displayName', label: '显示名称', value: manifest !== null && manifest.displayName !== '' ? manifest.displayName : detail.dirName || '—' },
    { key: 'template', label: '模板', value: templateTextOf(templates, manifest === null ? '' : manifest.template) },
    { key: 'path', label: '绝对路径', value: detail.path },
    { key: 'state', label: '状态', value: stateMeta.label },
  ]
  if (manifest !== null) {
    rows.push(
      { key: 'createdAt', label: '创建时间', value: manifest.createdAt === '' ? '—' : manifest.createdAt },
      { key: 'skills', label: '技能', value: manifest.skills.length === 0 ? '未选择' : manifest.skills.join(' / ') },
      { key: 'git', label: 'git', value: manifestGitTextOf(manifest) },
      { key: 'schema', label: 'manifest', value: '第 ' + String(manifest.schema) + ' 版（vibe-studio.json）' },
    )
  }
  return rows
}

/** 只读补齐差异：host 的 adopt 差异计划；plan 为 null 时展示 host 的 warning，不阻断元信息。 */
function DetailDiffSection(props) {
  const detail = props.detail
  const plan = detail.plan
  if (plan === null || plan === undefined) {
    const reason = asString(detail.warning) || 'host 暂时无法生成补齐计划。'
    return h('div', { className: 'vibe-section', 'data-vibe-detail-diff': 'unavailable' },
      h('h3', { className: 'vibe-section-title' }, '补齐差异（只读预览，不会写盘）'),
      h(WarningBar, { warnings: [reason] }),
      h('p', { className: 'vibe-field-hint' },
        '常见原因是目标目录不在配置的项目父目录内、目录名不是合法 id，或模板缺失；不影响查看项目状态与元信息。'),
    )
  }
  const stats = planStats(plan)
  return h('div', { className: 'vibe-section', 'data-vibe-detail-diff': String(stats.write) },
    h('h3', { className: 'vibe-section-title' }, '补齐差异（只读预览，不会写盘）'),
    h('p', { className: 'vibe-meta' }, stats.write === 0
      ? '当前没有缺失文件（已有 ' + String(stats.skip) + ' 项会跳过；零覆盖）。'
      : '将补齐 ' + String(stats.write) + ' 项，已有 ' + String(stats.skip) + ' 项会跳过（零覆盖）。'),
    // R-31：冲突只在这里标出数量与去处；写盘入口仍只在纳管子页（本页只读）。
    stats.conflict === 0
      ? null
      : h('p', { className: 'vibe-meta', 'data-vibe-detail-conflicts': String(stats.conflict) },
        '其中 ' + String(stats.conflict) + ' 个文件内容不一致；去纳管子页可逐项确认覆盖。'),
    h(PlanFileRows, { rows: planRows(plan) }),
    h('p', { className: 'vibe-field-hint' },
      'manifest：' + manifestSummaryOf(plan.manifestAction) + '；git：' + gitSummaryOf(plan.git) +
        '；计划摘要：' + shortDigestOf(plan.digest) + '。'),
    h(WarningBar, { warnings: plan.warnings }),
  )
}

/** 页头：标题 / 副标题 + 返回 + 刷新（工作台主页与差异子页共用）。 */
function WorkspaceHeader(props) {
  return h('div', { className: 'vibe-head' },
    h('div', { className: 'vibe-heading' },
      h('h2', { className: 'vibe-title' }, props.title),
      h('p', { className: 'vibe-subtitle' }, props.subtitle),
    ),
    h('div', { className: 'vibe-actions' },
      h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onBack }, props.backLabel),
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        disabled: props.loading === true || props.refreshing === true,
        onClick: props.onRefresh,
        title: props.refreshTitle,
      }, h(Icon, { name: 'refresh' }), props.refreshing === true ? '刷新中…' : '刷新'),
    ),
  )
}

/** 状态库的一行（键 / 值）。 */
function WorkspaceRow(props) {
  return h('div', { className: 'vibe-ws-row' },
    h('span', { className: 'vibe-ws-row-key' }, props.label),
    h('span', { className: 'vibe-ws-row-value' }, props.children),
  )
}

/** 风险等级 -> 展示（只翻译，不判断严重性）。 */
function riskMetaOf(level) {
  if (level === 'low') return { label: '低', tone: 'muted' }
  if (level === 'high') return { label: '高', tone: 'warn' }
  return { label: '中', tone: 'muted' }
}

/**
 * 项目状态块（AI 维护）：有 / 未初始化 / 读不出来三态；
 * 项目里没有 project-status 技能副本时给补齐入口（v0.23.7：按 host 扫描的安装事实，不看 manifest 声明），
 * 一切都只读。
 */
function StatusBlock(props) {
  const status = props.status
  const statusError = asString(props.statusError)
  const skillState = asString(props.skillState)
  const skillLegacy = typeof props.skillLegacy === 'number' && props.skillLegacy > 0 ? props.skillLegacy : 0
  const nodes = []
  nodes.push(h('div', { className: 'vibe-ws-block-head' },
    h('h3', { className: 'vibe-section-title' }, '项目状态'),
    h(Badge, { tone: 'muted', title: '由 AI 通过 project-status 技能维护；插件只读' }, 'AI 维护'),
  ))
  if (status !== null) {
    const updatedText = statusUpdatedText(status.updatedAt)
    nodes.push(h('div', { className: 'vibe-ws-rows' },
      h(WorkspaceRow, { label: '阶段' }, status.stage === '' ? '—' : status.stage),
      h(WorkspaceRow, { label: '健康度' }, h(Badge, { tone: status.healthTone }, status.healthLabel)),
      h(WorkspaceRow, { label: '摘要' }, status.summary),
      status.focus === '' ? null : h(WorkspaceRow, { label: '当前焦点' }, status.focus),
      status.next.length === 0 ? null : h(WorkspaceRow, { label: '下一步' },
        h('ul', { className: 'vibe-ws-list' }, status.next.map((text, index) => h('li', { key: 'next-' + String(index) }, text)))),
      status.risks.length === 0 ? null : h(WorkspaceRow, { label: '风险' },
        h('ul', { className: 'vibe-ws-list' }, status.risks.map((risk, index) => h('li', { key: 'risk-' + String(index) },
          h(Badge, { tone: riskMetaOf(risk.level).tone, title: '风险等级：' + riskMetaOf(risk.level).label }, riskMetaOf(risk.level).label),
          h('span', { className: 'vibe-ws-risk-text' }, risk.text),
        )))),
      status.decisions.length === 0 ? null : h(WorkspaceRow, { label: '决策' },
        h('ul', { className: 'vibe-ws-list' }, status.decisions.map((decision, index) => h('li', { key: 'decision-' + String(index) },
          h(Badge, { tone: decision.status === 'open' ? 'warn' : 'muted' }, decision.status === 'open' ? '待定' : '已定'),
          h('span', { className: 'vibe-ws-risk-text' }, decision.text),
        )))),
      h(WorkspaceRow, { label: '更新于' },
        status.updatedAt + (updatedText === '' ? '' : '（' + updatedText + '）') +
          (status.revision > 0 ? ' · revision ' + String(status.revision) : '')),
    ))
    if (props.stale === true) {
      nodes.push(h(NoticeBar, null, '这份状态可能不是最新的（更新时间早于项目创建，或超过 14 天没更新）；让 DSH 用 project-status 技能刷新一下。'))
    }
  } else if (statusError !== '') {
    nodes.push(h(WarningBar, { warnings: ['状态库无法读取：' + statusError] }))
    nodes.push(h('p', { className: 'vibe-field-hint' },
      '让 DSH 用 project-status 技能按契约整份重建；不影响设置页里的插件事实与「补齐差异」。'))
  } else {
    nodes.push(h('div', { className: 'vibe-ws-empty' },
      '状态库还没有初始化：让 DSH 用 project-status 技能写一份（阶段 / 摘要 / 当前焦点 / 下一步 / 风险 / 待决决策）。'))
  }
  // 0090 / R-91：旧口径副本（`skills/` 与 `.dsh/skills` 链接）会压过 `.agents` 副本；
  // 这里只把事实摆出来，删不删由用户决定（插件不写项目文件）。
  if (skillLegacy > 0) {
    nodes.push(h('div', { className: 'vibe-ws-hint' },
      h('span', null, '项目里还留着 ' + String(skillLegacy) + ' 个旧口径技能条目（`skills/` 或 `.dsh/skills`）：`.dsh/skills` 链接优先级更高，会压过 `.agents/skills` 副本，确认无用后手工删除。')))
  }
  if (skillState === 'missing') {
    nodes.push(h('div', { className: 'vibe-ws-hint' },
      h('span', null, '项目里还没有 project-status 技能副本，状态库暂时没人维护。'),
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        onClick: () => {
          // v0.85.0（画布标注 settings-page）：设置弹层改成 Tab 分栏，这个入口直达「技能（本项目）」。
          if (typeof props.onOpenSettings === 'function') props.onOpenSettings('skills')
        },
      }, '去「设置 → 技能」安装'),
    ))
  }
  return h('div', {
    className: 'vibe-ws-block',
    'data-vibe-workspace-status': status === null ? (statusError === '' ? 'empty' : 'error') : 'ready',
  }, nodes)
}

/**
 * 插件事实块（manifest 元信息）：v0.24.1 起从工作台主页右栏整块移入「设置」页，
 * 放在补齐差异上方。仍是只读展示，缺字段用「—」而不是猜。
 */
function WorkspaceFacts(props) {
  const detail = props.detail
  const manifest = detail.manifest
  return h('div', {
    className: 'vibe-ws-block',
    'data-vibe-settings-facts': manifest === null ? 'no-manifest' : 'ready',
  },
  h('div', { className: 'vibe-ws-block-head' },
    h('h3', { className: 'vibe-section-title' }, '插件事实'),
    h(Badge, { tone: 'muted', title: '来自项目里的 vibe-studio.json（插件只读）' }, 'manifest'),
  ),
  h(DetailSummaryRows, { rows: detailRowsOf(detail, manifest, props.stateMeta, props.templates) }),
  )
}

/** 未纳管 / manifest 坏 / 刷新失败的提示条（工作台与设置页共用）。 */
function workspaceBarsOf(detail, failure) {
  const nodes = []
  if (failure !== null && failure !== undefined) {
    nodes.push(h('div', { className: 'vibe-stale', role: 'status' },
      '刷新失败：' + errorMessageOf(failure) + '（下面是上一次的结果）'))
  }
  if (detail.manifestError !== '') {
    nodes.push(h(WarningBar, { warnings: ['manifest 无法读取：' + detail.manifestError] }))
  }
  if (detail.managed !== true && detail.manifestError === '') {
    nodes.push(h(NoticeBar, null, '该目录还没有 vibe-studio.json（未纳管）；可在纳管子页补齐后接入。'))
  }
  return nodes
}

/** 读取失败态（两个页面共用）。 */
function WorkspaceFailure(props) {
  return h('div', null,
    h(ErrorBox, { error: props.failure, title: '读不到项目工作台', fallback: '读取项目详情失败。' }),
    h('div', { className: 'vibe-footer' },
      h('button', { type: 'button', className: buttonClass('primary'), onClick: props.onRetry }, '重试'),
      h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onBack }, props.backLabel),
    ),
  )
}

/**
 * 项目工作台主页（单页）：只有项目状态块（待办栏已移除，用户明确「暂时不需要」）；
 * 插件事实与补齐差异都在「设置」页。
 * 加载 / 失败态与详情页一致（可刷新 / 重试），数据全部来自同一个 useProjectDetail。
 */
function WorkspacePanel(props) {
  const detailSource = props.detail
  const state = detailSource.state
  const requestedPath = asString(detailSource.path)
  // state.path 是「这份状态对应的请求路径」：不一致说明 effect 还没跑（刚点卡）或正在换项目，
  // 此时旧项目的 detail / error 都不能冒充当前请求——先当加载中。
  const pendingPath = asString(state.path) !== requestedPath
  const detail = pendingPath ? null : state.detail
  const failure = pendingPath ? null : (state.error !== null && state.error !== undefined ? state.error : null)
  const loading = pendingPath || state.phase === 'loading' || state.phase === 'idle'
  const refreshing = state.phase === 'refreshing'
  const manifest = detail === null || detail === undefined ? null : detail.manifest
  const subtitle = detail === null || detail === undefined
    ? '读取项目状态…'
    : (manifest !== null && manifest.displayName !== '' ? manifest.displayName : detail.dirName) +
      '（' + (manifest !== null && manifest.id !== '' ? manifest.id : '未纳管') + '）'

  const header = h(WorkspaceHeader, {
    title: '项目工作台',
    subtitle,
    onBack: props.onBack,
    backLabel: '返回看板',
    onRefresh: detailSource.reload,
    refreshTitle: '重新读取项目状态与补齐差异（只读）',
    loading,
    refreshing,
  })

  let body
  if (detail === null && failure !== null) {
    body = h(WorkspaceFailure, { failure, onRetry: detailSource.reload, onBack: props.onBack, backLabel: '返回看板' })
  } else if (detail === null) {
    body = h('div', { className: 'vibe-loading', role: 'status', 'aria-live': 'polite' }, '正在读取项目工作台…')
  } else {
    const modules = modulesOfDetail(detail)
    const modulesSummary = modulesSummaryOf(modules)
    body = h('div', null,
      workspaceBarsOf(detail, failure),
      h('div', { className: 'vibe-ws-actions' },
        h('button', {
          type: 'button',
          className: buttonClass('secondary'),
          onClick: props.onModules,
          'data-vibe-open-modules': modules === null ? 'empty' : 'ready',
        }, h(Icon, { name: 'graph' }), modulesSummary === '' ? '功能图（未登记）' : '功能图 · ' + modulesSummary),
        // v0.59.0（R-75 / 提案 0071）：设置入口从面板外壳左下角搬到这里（项目级低频内容：
        // 插件事实 / 只读补齐差异 / 本项目 MCP 分配）。缺注入时不出现按钮，不拿空实现兜。
        typeof props.onSettings === 'function'
          ? h('button', {
            type: 'button',
            className: buttonClass('secondary'),
            onClick: props.onSettings,
            title: '插件事实 / 补齐差异 / 本项目 MCP 分配',
            'data-vibe-open-settings': '',
          }, h(Icon, { name: 'settings' }), '设置')
          : null,
        // v0.37.0（R-51 / 提案 0046）：界面示意图搬成左栏独立入口「UI/UX」，工作台不再有二级页按钮
        // （面板之间没有跳转服务，留着就是死入口）。
      ),
      // 待办栏已移除（用户明确「暂时不需要」）：状态块占满一行，不再套两栏网格。
      h(StatusBlock, {
        status: detail.status,
        statusError: detail.statusError,
        stale: statusStaleOf(detail.status, manifest),
        skillState: statusSkillStateOf(detail),
        skillLegacy: detail !== null && detail.skillsState !== null && detail.skillsState !== undefined
          ? detail.skillsState.legacy.links.length + detail.skillsState.legacy.copies.length
          : 0,
        onOpenSettings: props.onSettings,
      }),
    )
  }

  return h('div', {
    className: 'vibe-root',
    'data-vibe-studio-workspace': '',
    'data-vibe-page': 'project-workspace',
  },
  h('div', { className: 'vibe-page' }, header, h('div', { className: 'vibe-body' }, body)),
  )
}

/**
 * 设置弹层的 Tab 分栏（v0.85.0 / 画布标注 settings-page）：一次只渲染一个模块，默认「插件事实」。
 * 顺序与设计稿一致；id 同时用于 aria 关联与探针断言。
 */
const SETTINGS_TABS = [
  { id: 'facts', label: '插件事实' },
  { id: 'mcp', label: 'MCP（本项目）' },
  { id: 'skills', label: '技能（本项目）' },
  { id: 'diff', label: '补齐差异' },
]

/**
 * 项目详情的设置弹层（v0.19.2 起；v0.59.0 / R-75 起入口 = 项目详情动作区「设置」；
 * v0.85.0 起四个模块收进 Tab 分栏）。
 *
 * 低频 / 项目级内容放这里：**插件事实**（manifest 元信息，v0.24.1 起从主页移入）+
 * 本项目 MCP 分配 + **技能（本项目）**（0090：安装 / 更新 / 重置 / 删除 / 标记定制）+
 * **只读补齐差异**（统计 / 文件树 / manifest 与 git 动作 / 警告）+ 「去纳管子页补齐」。
 * 当前 tab 由组合根持有（props.tab / props.onTab）：关闭再打开回到「插件事实」，
 * 状态块「去设置安装」也能直接落到「技能」tab；组件本身不持状态（探针用纯函数渲染）。
 * 它不再是全局入口（没有项目就没有这个弹层），因此没有「先打开项目」的空态分支。
 * 复用项目详情同一份 detail（不额外请求）；设置弹层不写盘（写盘仍在纳管子页确认后）。
 */
function WorkspaceSettingsPanel(props) {
  const detailSource = props.detail
  const state = detailSource.state
  const requestedPath = asString(detailSource.path)
  const hasProject = requestedPath !== ''
  const pendingPath = asString(state.path) !== requestedPath
  const detail = pendingPath ? null : state.detail
  const failure = pendingPath ? null : (state.error !== null && state.error !== undefined ? state.error : null)
  const loading = hasProject && (pendingPath || state.phase === 'loading' || state.phase === 'idle')
  const refreshing = state.phase === 'refreshing'
  const manifest = detail === null || detail === undefined ? null : detail.manifest
  const projectLabel = manifest !== null && manifest.displayName !== '' ? manifest.displayName : (detail === null || detail === undefined ? '' : detail.dirName)
  const subtitle = hasProject
    ? (projectLabel === '' ? '项目级工具' : '项目：' + projectLabel + '（' + (manifest !== null && manifest.id !== '' ? manifest.id : '未纳管') + '）')
    : '项目级工具'

  const header = h(WorkspaceHeader, {
    title: '设置',
    subtitle,
    onBack: props.onBackWorkspace,
    backLabel: '返回项目详情',
    onRefresh: detailSource.reload,
    refreshTitle: '重新读取项目详情与补齐差异（只读）',
    loading,
    refreshing,
  })

  let body
  if (detail === null && failure !== null) {
    body = h(WorkspaceFailure, { failure, onRetry: detailSource.reload, onBack: props.onBackWorkspace, backLabel: '返回工作台' })
  } else if (detail === null) {
    body = h('div', { className: 'vibe-loading', role: 'status', 'aria-live': 'polite' }, '正在读取项目详情…')
  } else {
    const canAdopt = detail.plan !== null && detail.plan !== undefined
    const wantedTab = asString(props.tab)
    const activeTab = SETTINGS_TABS.some((item) => item.id === wantedTab) ? wantedTab : 'facts'
    const panelOf = (id, node) => h('div', {
      className: 'vibe-ws-panel',
      role: 'tabpanel',
      id: 'vibe-settings-panel-' + id,
      'aria-labelledby': 'vibe-settings-tab-' + id,
      'data-vibe-settings-panel': id,
    }, node)
    body = h('div', null,
      workspaceBarsOf(detail, failure),
      // v0.85.0（画布标注 settings-page）：四个模块从纵向堆叠改成 Tab 分栏，一次只渲染一个；
      // 当前 tab 由组合根持有（打开设置时重置 facts，状态块「去设置安装」直达 skills）。
      h('div', { className: 'vibe-ws-tabs', role: 'tablist', 'aria-label': '设置分区', 'data-vibe-settings-tabs': '' },
        SETTINGS_TABS.map((item) => h('button', {
          key: item.id,
          type: 'button',
          role: 'tab',
          id: 'vibe-settings-tab-' + item.id,
          className: 'vibe-ws-tab',
          'aria-selected': activeTab === item.id ? 'true' : 'false',
          'data-active': activeTab === item.id ? 'true' : 'false',
          'data-vibe-settings-tab': item.id,
          onClick() {
            if (typeof props.onTab === 'function') props.onTab(item.id)
          },
        }, item.label))),
      activeTab === 'facts'
        // v0.24.1：插件事实整块从工作台主页移到这里（补齐差异上方）。
        ? panelOf('facts', h('div', { className: 'vibe-ws-section', 'data-vibe-settings-facts-section': '' },
          h(WorkspaceFacts, { detail, stateMeta: detailStateOf(detail), templates: props.templates }),
        ))
        : null,
      // R-34（提案 0034）：项目 MCP 分配（全局 MCP 行按项目白名单收窄；只写 .vibe-studio/mcp.json）。
      activeTab === 'mcp' ? panelOf('mcp', h(McpSection, { panel: props.mcp })) : null,
      // R-91（提案 0090）：技能副本管理（安装 / 更新 / 重置 / 删除 / 标记定制）。
      activeTab === 'skills' ? panelOf('skills', h(SkillsSection, { panel: props.skills })) : null,
      activeTab === 'diff' ? panelOf('diff', h(DetailDiffSection, { detail })) : null,
      h('div', { className: 'vibe-footer' },
        canAdopt
          ? h('button', {
            type: 'button',
            className: buttonClass('primary'),
            onClick: () => props.onAdopt(detail.path),
            title: '带这个路径进入纳管子页：先生成差异预览，确认后才补齐',
          }, '去纳管子页补齐')
          : null,
      ),
    )
  }

  return h('div', { className: 'vibe-root', 'data-vibe-studio-settings': '' },
    h('div', { className: 'vibe-page' }, header, h('div', { className: 'vibe-body' }, body)),
  )
}
