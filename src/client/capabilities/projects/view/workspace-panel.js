/**
 * dsh-vibe-studio — client View：项目工作台（R-28，原「项目详情子页」升级）
 *
 * 页内三个 tab：概览（AI 维护的项目状态 + 插件事实 manifest）/ 待办（host 聚合的单一清单）/
 * 差异（只读补齐预览）。全部是展示：数据来自 host 只读路由 GET /projects/item，状态库只读；
 * 真正写盘的「确认补齐」仍在纳管子页（INV-5 / D24）。
 *
 * 不重算待办口径、不重新实现技能落点（INV-1）；排版 / 颜色走 theme.js 的 vibe- 类名（D22 令牌）。
 */

/** tab 定义（顺序即展示顺序；计数由页面按数据算）。 */
const WORKSPACE_TABS = [
  { id: 'overview', label: '概览' },
  { id: 'todos', label: '待办' },
  { id: 'diff', label: '差异' },
]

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
        '常见原因是目标目录不在配置的项目父目录内、目录名不是合法 id，或模板缺失；不影响查看上面的元信息。'),
    )
  }
  const stats = planStats(plan)
  return h('div', { className: 'vibe-section', 'data-vibe-detail-diff': String(stats.write) },
    h('h3', { className: 'vibe-section-title' }, '补齐差异（只读预览，不会写盘）'),
    h('p', { className: 'vibe-meta' }, stats.write === 0
      ? '当前没有缺失文件（已有 ' + String(stats.skip) + ' 项会跳过；零覆盖）。'
      : '将补齐 ' + String(stats.write) + ' 项，已有 ' + String(stats.skip) + ' 项会跳过（零覆盖）。'),
    h(PlanFileRows, { rows: planRows(plan) }),
    h('p', { className: 'vibe-field-hint' },
      'manifest：' + manifestSummaryOf(plan.manifestAction) + '；git：' + gitSummaryOf(plan.git) +
        '；计划摘要：' + shortDigestOf(plan.digest) + '。'),
    h(WarningBar, { warnings: plan.warnings }),
  )
}

/** 页内 tab（不是能力导航：这里只切当前页面内的分区）。 */
function WorkspaceTabs(props) {
  const tabs = Array.isArray(props.tabs) ? props.tabs : []
  return h('div', { className: 'vibe-tabs', role: 'tablist', 'aria-label': '项目工作台分区', 'data-vibe-workspace-tabs': '' },
    tabs.map((tab) => h('button', {
      key: tab.id,
      type: 'button',
      role: 'tab',
      className: 'vibe-tab',
      'data-vibe-workspace-tab': tab.id,
      'data-active': props.active === tab.id ? 'true' : 'false',
      'aria-selected': props.active === tab.id ? 'true' : 'false',
      onClick: () => {
        if (typeof props.onSelect === 'function') props.onSelect(tab.id)
      },
    },
      tab.label,
      tab.count === undefined || tab.count === null
        ? null
        : h('span', { className: 'vibe-tab-count', 'data-vibe-tab-count': String(tab.count) }, String(tab.count)),
    )),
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
 * 缺 project-status 技能时给补齐入口，一切都只读。
 */
function StatusBlock(props) {
  const status = props.status
  const statusError = asString(props.statusError)
  const skillMissing = props.skillMissing === true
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
      '让 DSH 用 project-status 技能按契约整份重建；不影响下面的插件事实与「差异」tab。'))
  } else {
    nodes.push(h('div', { className: 'vibe-ws-empty' },
      '状态库还没有初始化：让 DSH 用 project-status 技能写一份（阶段 / 摘要 / 当前焦点 / 下一步 / 风险 / 待决决策）。'))
  }
  if (skillMissing) {
    nodes.push(h('div', { className: 'vibe-ws-hint' },
      h('span', null, '项目里还没有 project-status 技能（内容资产），状态库暂时没人维护。'),
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        onClick: () => {
          if (typeof props.onAdopt === 'function') props.onAdopt()
        },
      }, '去纳管子页补齐技能'),
    ))
  }
  return h('div', {
    className: 'vibe-ws-block',
    'data-vibe-workspace-status': status === null ? (statusError === '' ? 'empty' : 'error') : 'ready',
  }, nodes)
}

/** 待办清单（host 算好的单一清单；这里只画，不重排、不增删）。 */
function WorkspaceTodos(props) {
  const todos = props.todos
  const items = todos === null || todos === undefined ? [] : todos.items
  const nodes = []
  if (asString(props.todosError) !== '') nodes.push(h(NoticeBar, null, props.todosError))
  if (items.length === 0) {
    nodes.push(h('div', { className: 'vibe-ws-empty' },
      '没有待办事项：任务面板里的「就绪 / 待复核」、状态库里的未决决策、以及补齐差异会自动出现在这里。'))
  } else {
    nodes.push(h('div', { className: 'vibe-ws-todos', 'data-vibe-workspace-todos': String(items.length) },
      items.map((item) => {
        const meta = todoMetaOf(item)
        return h('div', { key: item.id, className: 'vibe-ws-todo', 'data-vibe-todo': item.kind },
          h(Badge, { tone: meta.tone }, meta.label),
          h('span', { className: 'vibe-ws-todo-text' }, todoTextOf(item)),
          meta.hint === '' ? null : h('span', { className: 'vibe-ws-todo-hint' }, meta.hint),
        )
      })))
  }
  return h('div', { className: 'vibe-ws-section', 'data-vibe-workspace-panel': 'todos' }, nodes)
}

/** 项目工作台：页头 + 三 tab；加载 / 失败态与详情页一致（可刷新 / 重试）。 */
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
  const stateMeta = detailStateOf(detail)
  const [tab, setTab] = useState('overview')
  // 换项目（path 变化）回到「概览」：tab 是页内状态，不跨项目复用。
  useEffect(() => {
    setTab('overview')
  }, [requestedPath])

  const subtitle = detail === null || detail === undefined
    ? '读取项目状态与只读补齐预览…'
    : (manifest !== null && manifest.displayName !== '' ? manifest.displayName : detail.dirName) +
      '（' + (manifest !== null && manifest.id !== '' ? manifest.id : '未纳管') + '）'

  const header = h('div', { className: 'vibe-head' },
    h('div', { className: 'vibe-heading' },
      h('h2', { className: 'vibe-title' }, '项目工作台'),
      h('p', { className: 'vibe-subtitle' }, subtitle),
    ),
    h('div', { className: 'vibe-actions' },
      h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onBack }, '返回看板'),
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        disabled: loading || refreshing,
        onClick: detailSource.reload,
        title: '重新读取项目状态与详情（只读）',
      }, h(Icon, { name: 'refresh' }), refreshing ? '刷新中…' : '刷新'),
    ),
  )

  let body
  if (detail === null && failure !== null) {
    body = h('div', null,
      h(ErrorBox, { error: failure, title: '读不到项目工作台', fallback: '读取项目详情失败。' }),
      h('div', { className: 'vibe-footer' },
        h('button', { type: 'button', className: buttonClass('primary'), onClick: detailSource.reload }, '重试'),
        h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onBack }, '返回看板'),
      ),
    )
  } else if (detail === null) {
    body = h('div', { className: 'vibe-loading', role: 'status', 'aria-live': 'polite' }, '正在读取项目工作台…')
  } else {
    const stale = failure === null
      ? null
      : h('div', { className: 'vibe-stale', role: 'status' },
        '刷新失败：' + errorMessageOf(failure) + '（下面是上一次的结果）')
    const manifestWarning = detail.manifestError === ''
      ? null
      : h(WarningBar, { warnings: ['manifest 无法读取：' + detail.manifestError] })
    const unmanaged = detail.managed === true || detail.manifestError !== ''
      ? null
      : h(NoticeBar, null, '该目录还没有 vibe-studio.json（未纳管）；可在纳管子页补齐后接入。')
    const canAdopt = detail.plan !== null && detail.plan !== undefined
    const skillMissing = statusSkillMissingOf(manifest)
    const writeCount = planStats(detail.plan).write
    const tabItems = WORKSPACE_TABS.map((item) => {
      if (item.id === 'todos') return { ...item, count: detail.todos.items.length }
      if (item.id === 'diff') return { ...item, count: writeCount }
      return { ...item, count: undefined }
    })
    let panel
    if (tab === 'todos') {
      panel = h(WorkspaceTodos, { todos: detail.todos, todosError: detail.todosError })
    } else if (tab === 'diff') {
      panel = h('div', { className: 'vibe-ws-section', 'data-vibe-workspace-panel': 'diff' },
        h(DetailDiffSection, { detail }),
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
    } else {
      panel = h('div', { className: 'vibe-workspace-grid', 'data-vibe-workspace-panel': 'overview' },
        h(StatusBlock, {
          status: detail.status,
          statusError: detail.statusError,
          stale: statusStaleOf(detail.status, manifest),
          skillMissing,
          onAdopt: () => props.onAdopt(detail.path, [STATUS_SKILL_ID]),
        }),
        h('div', { className: 'vibe-ws-block', 'data-vibe-page': 'project-workspace' },
          h('div', { className: 'vibe-ws-block-head' },
            h('h3', { className: 'vibe-section-title' }, '插件事实'),
            h(Badge, { tone: 'muted', title: '来自项目里的 vibe-studio.json（插件只读）' }, 'manifest'),
          ),
          h(DetailSummaryRows, { rows: detailRowsOf(detail, manifest, stateMeta, props.templates) }),
        ),
      )
    }
    body = h('div', null,
      stale,
      manifestWarning,
      unmanaged,
      h(WorkspaceTabs, { tabs: tabItems, active: tab, onSelect: setTab }),
      panel,
    )
  }

  return h('div', { className: 'vibe-root', 'data-vibe-studio-workspace': '' },
    h('div', { className: 'vibe-page' },
      header,
      h('div', { className: 'vibe-body' }, body),
    ),
  )
}
