/**
 * dsh-vibe-studio — client View：项目功能图页（R-29 / v0.23.0）
 *
 * 只读渲染 `.vibe-studio/modules.json`（host 已经做过形状校验与截断）。四态：
 *  - 未初始化：教用户跑技能 `project-modules`（不发请求，数据本来就来自同一份 detail）；
 *  - 读到台账：分栏（host / client / 共享）→ 能力分组 → 单元卡；点卡片看 guard / 依赖 / 导出；
 *  - 坏文件：只显示 modulesError，项目事实与其余页面照常（INV-3）；
 *  - 加载 / 失败：与项目工作台同一套（共用 WorkspaceHeader / WorkspaceFailure）。
 *
 * 不画依赖连线（提案 0028 Q2 = A）：卡片显示「被依赖 N」，点开看列表，零布局算法、纯 DOM。
 * View 不取数、不发请求（structure.md §3）。
 */

/** 单元卡：id + 何时用 + 徽标 + 被依赖数（点一下选中）。 */
function ModulesUnitCard(props) {
  const unit = props.unit
  const badges = modulesUnitBadgesOf(unit)
  const dependents = props.dependents
  return h('button', {
    type: 'button',
    className: 'vibe-mod-card',
    'data-vibe-mod': asString(unit.id),
    'data-active': props.active ? 'true' : 'false',
    'aria-pressed': props.active ? 'true' : 'false',
    onClick: () => props.onSelect(asString(unit.id)),
  },
    h('span', { className: 'vibe-mod-id' }, asString(unit.id)),
    h('span', { className: 'vibe-mod-when' }, asString(unit.whenToUse)),
    h('span', { className: 'vibe-mod-meta' },
      badges.map((badge) => h('span', { key: badge, className: 'vibe-mod-badge', 'data-badge': badge }, badge)),
      dependents > 0 ? h('span', { className: 'vibe-mod-deps' }, '被依赖 ' + String(dependents)) : null,
    ),
  )
}

/** 选中单元的详情：guard / constraints / 依赖 / 导出 / 关键词。 */
function ModulesUnitDetail(props) {
  const unit = props.unit
  if (unit === null || unit === undefined) {
    return h('div', { className: 'vibe-mod-detail', 'data-vibe-mod-detail': 'empty' },
      h('p', { className: 'vibe-field-hint' }, '点任意一张卡片看它的红线、依赖与导出。'),
    )
  }
  const rows = []
  const dependsText = modulesDependsTextOf(unit)
  const guard = asString(unit.guard)
  const exportsText = Array.isArray(unit.exports) ? unit.exports.map((item) => asString(item)).filter((item) => item !== '').join('、') : ''
  const constraintsText = Array.isArray(unit.constraints) ? unit.constraints.map((item) => asString(item)).filter((item) => item !== '').join('、') : ''
  const keywordsText = Array.isArray(unit.keywords) ? unit.keywords.map((item) => asString(item)).filter((item) => item !== '').join('、') : ''
  if (guard !== '') rows.push({ key: 'guard', label: '降级边界', value: guard })
  if (constraintsText !== '') rows.push({ key: 'constraints', label: '硬约束', value: constraintsText })
  if (dependsText !== '') rows.push({ key: 'dependsOn', label: '依赖', value: dependsText })
  if (exportsText !== '') rows.push({ key: 'exports', label: '可复用导出', value: exportsText })
  if (keywordsText !== '') rows.push({ key: 'keywords', label: '别名', value: keywordsText })
  return h('div', { className: 'vibe-mod-detail', 'data-vibe-mod-detail': asString(unit.id) },
    h('div', { className: 'vibe-mod-detail-head' },
      h('span', { className: 'vibe-mod-id' }, asString(unit.id)),
      h('span', { className: 'vibe-mod-when' }, asString(unit.whenToUse)),
    ),
    rows.length === 0
      ? h('p', { className: 'vibe-field-hint' }, '这条单元还没写 guard / 依赖 / 导出（level: stub 时正常）。')
      : h('div', { className: 'vibe-ws-rows' }, rows.map((row) => h('div', { key: row.key, className: 'vibe-ws-row' },
        h('span', { className: 'vibe-ws-row-key' }, row.label),
        h('span', { className: 'vibe-ws-row-value' }, row.value),
      ))),
  )
}

/** 一个能力的单元网格。 */
function ModulesCapabilityBlock(props) {
  return h('div', { className: 'vibe-mod-cap', 'data-vibe-mod-cap': props.capability },
    h('h4', { className: 'vibe-mod-cap-title' }, props.capability),
    h('div', { className: 'vibe-mod-cards' }, props.units.map((unit) => h(ModulesUnitCard, {
      key: asString(unit.id),
      unit,
      dependents: typeof props.dependents[asString(unit.id)] === 'number' ? props.dependents[asString(unit.id)] : 0,
      active: asString(unit.id) === props.selectedId,
      onSelect: props.onSelect,
    }))),
  )
}

/** 一栏（host / client / 共享）。 */
function ModulesSideColumn(props) {
  return h('div', { className: 'vibe-mod-side', 'data-vibe-mod-side': props.group.side },
    h('h3', { className: 'vibe-mod-side-title' }, props.group.label),
    props.group.capabilities.map((entry) => h(ModulesCapabilityBlock, {
      key: entry.capability,
      capability: entry.capability,
      units: entry.units,
      dependents: props.dependents,
      selectedId: props.selectedId,
      onSelect: props.onSelect,
    })),
  )
}

function ModulesPanel(props) {
  const detailSource = props.detail
  const state = detailSource.state
  const requestedPath = asString(detailSource.path)
  const pendingPath = asString(state.path) !== requestedPath
  const detail = pendingPath ? null : state.detail
  const failure = pendingPath ? null : (state.error !== null && state.error !== undefined ? state.error : null)
  const loading = pendingPath || state.phase === 'loading' || state.phase === 'idle'
  const refreshing = state.phase === 'refreshing'
  const manifest = detail === null || detail === undefined ? null : detail.manifest
  const modules = modulesOfDetail(detail)
  const modulesError = modulesErrorOfDetail(detail)
  const selectedIdRaw = props.selectedId
  const [selectedId, setSelectedId] = useState(asString(selectedIdRaw))
  const selectUnit = useCallback((id) => setSelectedId(asString(id)), [])

  const subtitle = detail === null || detail === undefined
    ? '读取功能台账…'
    : (manifest !== null && manifest.displayName !== '' ? manifest.displayName : detail.dirName) + '（只读）'

  const header = h(WorkspaceHeader, {
    title: '功能图',
    subtitle,
    onBack: props.onBack,
    backLabel: '返回工作台',
    onRefresh: detailSource.reload,
    refreshTitle: '重新读取功能台账与覆盖率（只读）',
    loading,
    refreshing,
  })

  let body
  if (detail === null && failure !== null) {
    body = h(WorkspaceFailure, { failure, onRetry: detailSource.reload, onBack: props.onBack, backLabel: '返回工作台' })
  } else if (detail === null) {
    body = h('div', { className: 'vibe-loading', role: 'status', 'aria-live': 'polite' }, '正在读取功能台账…')
  } else if (modulesError !== '') {
    body = h('div', { className: 'vibe-section', 'data-vibe-modules-error': '' },
      h('h3', { className: 'vibe-section-title' }, '功能台账读不出来'),
      h('p', { className: 'vibe-meta' }, modulesError),
      h('p', { className: 'vibe-field-hint' },
        '项目事实与其它页面不受影响。修好 `.vibe-studio/modules.json` 后点「刷新」，或让 AI 按技能 `project-modules` 重建。'),
    )
  } else if (modules === null) {
    body = h('div', { className: 'vibe-section', 'data-vibe-modules-empty': '' },
      h('h3', { className: 'vibe-section-title' }, '还没有功能台账'),
      h('p', { className: 'vibe-meta' },
        '让 AI 维护 `.vibe-studio/modules.json`（技能 `project-modules`）后，这里会把项目拆成一张可读的功能地图。'),
      h('p', { className: 'vibe-field-hint' },
        '一句话触发：「按 project-modules 技能给这个项目登记功能模块」。登记完点「刷新」即可看到。'),
    )
  } else {
    const groups = modulesGroupsOf(modules)
    const dependents = modulesDependentsOf(modules)
    const freshness = modulesFreshnessOf(modules, manifest, props.nowMs)
    const units = modules.units
    const selectedUnit = units.find((unit) => asString(unit.id) === selectedId) ?? null
    const uncovered = modulesUncoveredOf(modules)
    const warnings = Array.isArray(modules.warnings) ? modules.warnings : []
    body = h('div', { 'data-vibe-modules-panel': String(units.length) },
      h('div', { className: 'vibe-mod-summary' },
        h('span', { className: 'vibe-mod-summary-main', 'data-vibe-modules-stats': '' }, modulesStatsTextOf(modules)),
        h('span', { className: 'vibe-mod-summary-coverage', 'data-vibe-modules-coverage': '' }, modulesCoverageTextOf(modules.coverage)),
        freshness.text !== ''
          ? h('span', {
            className: 'vibe-mod-summary-fresh',
            'data-vibe-modules-stale': freshness.stale ? 'true' : 'false',
          }, freshness.text)
          : null,
      ),
      groups.length === 0
        ? h('p', { className: 'vibe-field-hint' }, '台账里还没有单元。')
        : h('div', { className: 'vibe-mod-board' }, groups.map((group) => h(ModulesSideColumn, {
          key: group.side,
          group,
          dependents,
          selectedId,
          onSelect: selectUnit,
        }))),
      h(ModulesUnitDetail, { unit: selectedUnit }),
      uncovered.length > 0
        ? h('div', { className: 'vibe-section', 'data-vibe-modules-uncovered': String(uncovered.length) },
          h('h3', { className: 'vibe-section-title' }, '还没归到任何功能单元的文件'),
          h('ul', { className: 'vibe-ws-list' }, uncovered.map((file) => h('li', { key: file }, file))),
          h('p', { className: 'vibe-field-hint' },
            '补法：给相关单元加 `owns`（如 `src/tasks/**`），或为它们新登记一条单元。覆盖率只用于提示，不影响任何判断。'),
        )
        : null,
      warnings.length > 0
        ? h('div', { className: 'vibe-section', 'data-vibe-modules-warnings': String(warnings.length) },
          h('h3', { className: 'vibe-section-title' }, '台账里的小问题'),
          h('ul', { className: 'vibe-ws-list' }, warnings.map((line, index) => h('li', { key: 'warn-' + String(index) }, line))),
        )
        : null,
    )
  }

  // 页面根必须是滚动容器：`.vibe-root` 才是 `overflow: hidden auto` + `flex: 1 1 auto; min-height: 0`
  // 的那一层（面板外壳不滚）。少了它，内容一超出面板高度就被裁掉、也没有滚动条 ——
  // 功能图页的卡片数量本来就多，用户看到的就是「下方卡片永远摸不到」（v0.23.5 修）。
  return h('div', { className: 'vibe-root', 'data-vibe-studio-modules': '' },
    h('div', { className: 'vibe-page', 'data-vibe-page': 'modules' }, header, h('div', { className: 'vibe-body' }, body)),
  )
}
