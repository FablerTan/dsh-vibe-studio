/**
 * dsh-vibe-studio — client View：项目详情子页（R-12）
 *
 * 纯展示：详情数据与刷新动作来自 useProjectDetail（ViewModel），本文件不取数、不发请求、
 * 不做校验规则；全部状态与计划内容都是 host 只读路由 `GET /project?path=` 的结论（INV-1）。
 *
 * 页面只读：元信息 + 补齐差异预览；真正写盘的「确认补齐」仍留在纳管子页（INV-5）。
 * 排版 / 颜色走 theme.js 的 `vibe-` 类名（DSH 设计令牌），组件里不写颜色值。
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

/** 详情子页：头部（返回 / 刷新）+ 元信息 + 只读差异；加载 / 失败态同样有可读文案。 */
function DetailPanel(props) {
  const detailSource = props.detail
  const state = detailSource.state
  const requestedPath = asString(detailSource.path)
  // 刚点了另一张卡、effect 还没跑时：上一次的详情不能冒充这一次（先当加载中）。
  const loaded = state.detail
  const wrongPath = loaded !== null && loaded !== undefined && requestedPath !== '' && loaded.path !== requestedPath
  const detail = wrongPath ? null : loaded
  const failure = wrongPath ? null : (state.error !== null && state.error !== undefined ? state.error : null)
  const loading = state.phase === 'loading' || state.phase === 'idle' || wrongPath
  const refreshing = state.phase === 'refreshing'
  const manifest = detail === null || detail === undefined ? null : detail.manifest
  const stateMeta = detailStateOf(detail)
  const subtitle = detail === null || detail === undefined
    ? '读取项目元信息与只读补齐预览…'
    : (manifest !== null && manifest.displayName !== '' ? manifest.displayName : detail.dirName) +
      '（' + (manifest !== null && manifest.id !== '' ? manifest.id : '未纳管') + '）'

  const header = h('div', { className: 'vibe-head' },
    h('div', { className: 'vibe-heading' },
      h('h2', { className: 'vibe-title' }, '项目详情'),
      h('p', { className: 'vibe-subtitle' }, subtitle),
    ),
    h('div', { className: 'vibe-actions' },
      h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onBack }, '返回看板'),
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        disabled: loading || refreshing,
        onClick: detailSource.reload,
        title: '重新读取项目详情（只读）',
      }, h(Icon, { name: 'refresh' }), refreshing ? '刷新中…' : '刷新'),
    ),
  )

  let body
  if (detail === null && failure !== null) {
    body = h('div', null,
      h(ErrorBox, { error: failure, title: '读不到项目详情', fallback: '读取项目详情失败。' }),
      h('div', { className: 'vibe-footer' },
        h('button', { type: 'button', className: buttonClass('primary'), onClick: detailSource.reload }, '重试'),
        h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onBack }, '返回看板'),
      ),
    )
  } else if (detail === null) {
    body = h('div', { className: 'vibe-loading', role: 'status', 'aria-live': 'polite' }, '正在读取项目详情…')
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
    body = h('div', null,
      stale,
      manifestWarning,
      unmanaged,
      h('div', { className: 'vibe-panel', 'data-vibe-page': 'project-detail' },
        h(DetailSummaryRows, { rows: detailRowsOf(detail, manifest, stateMeta, props.templates) }),
      ),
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
        h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onBack }, '返回看板'),
      ),
    )
  }

  return h('div', { className: 'vibe-root', 'data-vibe-studio-detail': '' },
    h('div', { className: 'vibe-page' },
      header,
      h('div', { className: 'vibe-body' }, body),
    ),
  )
}
