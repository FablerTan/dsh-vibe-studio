/**
 * dsh-vibe-studio — client View：页面状态徽标 / 筛选 / 空态（R-93 / 提案 0092）
 *
 * 只画，不取数、不校验、不发请求：状态投影在 model/page-status.js，清单在 use-ui-panel.js。
 * 颜色只是辅助，徽标 / chip 都有文本；未标注不画徽标。
 */

/** 状态徽标；未标注 / 未知状态返回 null（避免旧页面一进来全是灰标签）。 */
function UiStatusBadge(props) {
  const source = uiIsObject(props) ? props : {}
  const entry = uiPageStatusEntryOf(uiAsString(source.status))
  if (entry === null) return null
  return h('span', {
    className: 'vibe-ui-status',
    'data-vibe-ui-status': entry.id,
    'data-vibe-ui-status-label': entry.label,
    title: entry.definition,
  }, entry.label)
}

/**
 * 主页状态 chip 行：全部 + 五状态 + 未标注，每个带数量。
 * 0 页的状态仍显示（状态表本身是说明，不让入口随数据消失）。
 * @param {{ counts?: Record<string, number>, value?: string, onSelect?: Function }} props
 */
function UiStatusFilter(props) {
  const source = uiIsObject(props) ? props : {}
  const counts = uiIsObject(source.counts) ? source.counts : {}
  const value = uiAsString(source.value) === '' ? UI_PAGE_STATUS_ALL : uiAsString(source.value)
  const onSelect = typeof source.onSelect === 'function' ? source.onSelect : uiNoop
  const countOf = (id) => {
    const count = Number.isInteger(counts[id]) ? counts[id] : 0
    return String(count)
  }
  const chips = [
    { id: UI_PAGE_STATUS_ALL, label: UI_PAGE_STATUS_ALL_LABEL, title: '回到目录树（含除已失效外的全部页面）' },
    ...UI_PAGE_STATUS_LIST.map((entry) => ({ id: entry.id, label: entry.label, title: entry.definition })),
    { id: UI_PAGE_STATUS_UNSET, label: UI_PAGE_STATUS_UNSET_LABEL, title: '还没分类；旧页面迁移前默认' },
  ]
  return h('div', {
    className: 'vibe-ui-status-filter',
    'data-vibe-ui-status-filter': '',
    role: 'group',
    'aria-label': '按页面状态筛选',
  },
  chips.map((chip) => h('button', {
    key: chip.id,
    type: 'button',
    className: value === chip.id ? 'vibe-ui-status-chip is-active' : 'vibe-ui-status-chip',
    'data-vibe-ui-status-chip': chip.id,
    'data-active': value === chip.id ? 'true' : 'false',
    'aria-pressed': value === chip.id ? 'true' : 'false',
    title: chip.title,
    onClick: () => onSelect(chip.id),
  },
  h('span', null, chip.label),
  h('span', { className: 'vibe-ui-status-count' }, countOf(chip.id)),
  )),
  )
}

/** 状态视图空态：说明 + 回目录（不把「暂无数据」当答案）。 */
function UiStatusEmpty(props) {
  const source = uiIsObject(props) ? props : {}
  const status = uiAsString(source.status)
  const onBack = typeof source.onBack === 'function' ? source.onBack : uiNoop
  return h('div', { className: 'vibe-ui-status-empty', 'data-vibe-ui-status-empty': status === '' ? 'all' : status },
  h('p', { className: 'vibe-ui-status-empty-title' }, UI_TEXT.home.statusView.empty),
  h('p', { className: 'vibe-ui-status-empty-hint' }, UI_TEXT.home.statusView.emptyHint),
  h('button', {
    type: 'button',
    className: 'vibe-ui-mini',
    'data-vibe-ui-status-back': '',
    onClick: onBack,
  }, UI_TEXT.home.statusView.back),
  )
}

