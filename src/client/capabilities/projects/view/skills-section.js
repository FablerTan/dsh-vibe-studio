/**
 * dsh-vibe-studio — client View：设置页「技能（本项目）」区块（0090 / R-91）
 *
 * 只负责画：基础库 ∪ 项目副本的清单 / 版本 / 状态，以及安装 / 更新 / 重置 / 删除 / 标记定制动作；
 * R-107 / M2 起再画**发放模式**与「批量转为链接」入口（存量副本收敛到中央库软链接）。
 * 判定与写盘都在 host（INV-1 / INV-5）；视图不重算状态、不直接发请求（请求在 ViewModel）。
 * 排版走 theme.js 的 vibe- 类名（D22 令牌），组件里不写颜色值。
 */

/** 一行技能的版本 + 状态 + 动作。 */
function SkillRow(props) {
  const entry = props.entry
  const panel = props.panel
  const pending = props.pending
  const meta = skillStatusMetaOf(entry.status, entry.mode)
  const actions = skillActionsOf(entry)
  const buttons = actions.map((action) => {
    const working = panel.busy === action.action + ':' + entry.id
    const confirm = pending !== null && pending.action === action.action && pending.id === entry.id
    return h('button', {
      key: action.action,
      type: 'button',
      className: buttonClass(action.tone),
      disabled: panel.busy !== '',
      'data-vibe-skill-action': action.action + ':' + entry.id,
      onClick: () => props.onAction(action, entry),
    }, working ? '处理中…' : (confirm ? '确认' + action.label : action.label))
  })
  return h('div', {
    className: 'vibe-skill-row',
    'data-vibe-skill-row': entry.id,
    'data-vibe-skill-status': entry.status,
  },
  h('div', { className: 'vibe-skill-main' },
    h('span', { className: 'vibe-check-label' }, entry.name),
    h('span', { className: 'vibe-field-hint' }, entry.description),
    h('span', { className: 'vibe-field-hint', 'data-vibe-skill-version': entry.id },
      '版本 ' + skillVersionTextOf(entry)),
  ),
  h('div', { className: 'vibe-skill-actions' },
    h(Badge, { tone: meta.tone }, meta.label),
    ...buttons,
  ),
  )
}

/** 设置页「技能（本项目）」区块。 */
function SkillsSection(props) {
  const panel = props.panel
  if (panel === null || panel === undefined) return null
  const state = panel.skillsState
  const [pending, setPending] = useState(null)
  const modeMeta = skillModeMetaOf(asString(state?.mode))
  const head = h('div', { className: 'vibe-ws-section-head' },
    h('h3', { className: 'vibe-section-title' }, '技能（本项目）'),
    h(Badge, { tone: modeMeta.tone, title: '技能在项目内 .agents/skills：链接模式指向中央库，副本模式随项目入库' }, modeMeta.label),
  )
  if (state === null || state === undefined) {
    return h('div', { className: 'vibe-ws-section', 'data-vibe-skills-section': 'unavailable' },
      head,
      h('p', { className: 'vibe-field-hint' },
        '当前宿主没有返回技能状态（可能还没重启该 profile 的 GUI）：本项目按「没有副本」工作。'),
    )
  }
  const entries = Array.isArray(state.entries) ? state.entries : []
  const installed = Array.isArray(state.installed) ? state.installed : []
  const defaults = Array.isArray(state.defaults) ? state.defaults : []
  const missingDefaults = defaults.filter((id) => !installed.includes(id))
  const outdated = entries.filter((entry) => entry.status === 'outdated').length
  const modified = entries.filter((entry) => entry.status === 'modified').length
  const copies = entries.filter((entry) => entry.mode === 'copy' && entry.installed).length
  // 计划 / 回执由 ViewModel 持有（detail 重拉后不带 migration）；detail 自带时（首次进入）也认。
  const panelMigration = panel.migration === null || panel.migration === undefined ? null : panel.migration
  const migration = panelMigration !== null ? panelMigration : (state.migration === null || state.migration === undefined ? null : state.migration)
  const planned = migration === null ? 0 : migration.planned
  const needsForce = migration !== null && migration.customized.length > 0
  const confirmingMigrate = pending !== null && pending.action === 'migrate-links'
  const migrationText = skillMigrationTextOf(migration)
  const migrateDisabled = panel.busy !== '' || (migration === null && (state.mode === 'link' || state.mode === 'none'))
  const migrateLabel = panel.busy === 'migrate-plan:'
    ? '计划中…'
    : panel.busy === 'migrate-links:'
      ? '迁移中…'
      : confirmingMigrate
        ? '确认覆盖并迁移（先备份）'
        : migration === null
          ? '批量转为链接'
          : planned === 0 && !needsForce
            ? '再检查一次'
            : '批量转为链接'
  const migrate = () => {
    if (typeof panel.run !== 'function') return
    if (migration === null) {
      setPending(null)
      panel.run('migrate-plan', '', '')
      return
    }
    if (needsForce && !confirmingMigrate) {
      setPending({ action: 'migrate-links', id: '' })
      return
    }
    setPending(null)
    panel.run('migrate-links', '', '', { force: needsForce })
  }
  const messages = []
  if (panel.error !== null && panel.error !== undefined) {
    const text = typeof panel.error === 'string' ? panel.error : asString(panel.error.message)
    const hint = typeof panel.error === 'object' && panel.error !== null ? asString(panel.error.hint) : ''
    messages.push(h('div', { key: 'error', className: 'vibe-notice vibe-notice--warn', role: 'status', 'data-vibe-skill-error': '' },
      text + (hint === '' ? '' : ' ' + hint)))
  }
  if (panel.notice !== '') {
    messages.push(h('div', { key: 'notice', className: 'vibe-notice vibe-notice--ok', role: 'status', 'data-vibe-skill-notice': '' }, panel.notice))
  }
  if (state.error !== '') messages.push(h(WarningBar, { key: 'read', warnings: [state.error] }))
  if (state.linkError !== '') messages.push(h(WarningBar, { key: 'mode', warnings: [state.linkError] }))
  if (migrationText !== '') {
    messages.push(h('div', {
      key: 'migration',
      className: migration !== null && (migration.failed.length > 0 || migration.symlink.supported !== true)
        ? 'vibe-notice vibe-notice--warn'
        : 'vibe-notice vibe-notice--ok',
      role: 'status',
      'data-vibe-skill-migration': migration === null ? 'none' : (migration.changed ? 'applied' : 'plan'),
    }, migrationText))
  }
  const legacy = state.legacy !== null && state.legacy !== undefined ? state.legacy : { links: [], copies: [] }
  if (legacy.links.length > 0 || legacy.copies.length > 0) {
    messages.push(h(WarningBar, {
      key: 'legacy',
      warnings: [
        '检测到旧口径技能副本（'
          + (legacy.copies.length > 0 ? '`skills/` 下 ' + String(legacy.copies.length) + ' 个目录' : '')
          + (legacy.copies.length > 0 && legacy.links.length > 0 ? '、' : '')
          + (legacy.links.length > 0 ? '`.dsh/skills` 下 ' + String(legacy.links.length) + ' 个链接' : '')
          + '）：`.dsh/skills` 链接的优先级更高，会压过 `.agents/skills` 副本；确认无用后手工删除它们，管理器只认 `.agents`。',
      ],
    }))
  }
  if (entries.length === 0) {
    return h('div', { className: 'vibe-ws-section', 'data-vibe-skills-section': 'empty' },
      head, ...messages,
      h('p', { className: 'vibe-field-hint' }, '基础库不可读或没有技能资产：先检查插件安装是否完整。'),
    )
  }
  const actionOf = (action, entry) => {
    if (action.confirm === true && (pending === null || pending.action !== action.action || pending.id !== entry.id)) {
      setPending({ action: action.action, id: entry.id })
      return
    }
    setPending(null)
    if (typeof panel.run === 'function') panel.run(action.action, entry.id, entry.digest)
  }
  const rows = entries.map((entry) => h(SkillRow, {
    key: entry.id,
    entry,
    panel,
    pending,
    onAction: actionOf,
  }))
  return h('div', { className: 'vibe-ws-section', 'data-vibe-skills-section': 'ready' },
    head,
    ...messages,
    h('p', { className: 'vibe-ws-diff-line' },
      '已安装 ' + String(installed.length) + ' 个（副本 ' + String(copies) + ' 个）'
      + ' · 可更新 ' + String(outdated) + ' 个 · 已定制 ' + String(modified) + ' 个。'
      + modeMeta.hint),
    h('div', { className: 'vibe-skill-defaults', 'data-vibe-skills-migrate': state.mode },
      h('span', { className: 'vibe-field-hint' },
        '发放模式：' + modeMeta.label + '。链接不占项目体积，改一次所有链接项目都跟上；副本只在本项目生效。'),
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        disabled: migrateDisabled,
        'data-vibe-skills-migrate-button': '',
        onClick: migrate,
      }, migrateLabel),
    ),
    missingDefaults.length === 0
      ? null
      : h('div', { className: 'vibe-skill-defaults' },
        h('span', { className: 'vibe-field-hint' }, '模板默认技能还有 ' + String(missingDefaults.length) + ' 个没装：'),
        h('button', {
          type: 'button',
          className: buttonClass('primary'),
          disabled: panel.busy !== '',
          'data-vibe-skills-install-defaults': '',
          onClick: () => {
            setPending(null)
            if (typeof panel.run === 'function') panel.run('install-defaults', '', '')
          },
        }, panel.busy === 'install-defaults:' ? '安装中…' : '安装模板默认技能'),
      ),
    h('div', { className: 'vibe-skill-list' }, rows),
    h('p', { className: 'vibe-field-hint' },
      '改动副本正文后点「标记为定制」，版本会写成 `<项目 id>+<基线>`；已定制的副本不会被「更新」覆盖，只能显式「重置」。'
      + '链接条目的内容在中央库：去「技能」页改正文、看版本、恢复。'),
  )
}
