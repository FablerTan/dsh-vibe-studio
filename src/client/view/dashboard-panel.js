/**
 * dsh-vibe-studio — client View：主页看板面板
 *
 * 纯展示：取数与刷新由 StudioPanel 的 useDashboard 注入（props.dashboard），
 * 本组件只渲染卡片 / 空态 / 错误态与两个入口按钮。
 * 排版 / 颜色走 theme.js 的 `vibe-` 类名（DSH 设计令牌），组件里不写颜色值。
 */
function DashboardPanel(props) {
  const dashboard = props.dashboard
  const state = dashboard.state
  const reload = dashboard.reload

  const data = state.data
  const loading = state.phase === 'loading'
  const refreshing = state.phase === 'refreshing'
  const failure = state.error !== null && state.error !== undefined ? state.error : null
  const emptyKind = data === null ? null : emptyKindOf(data)

  const header = h('div', { className: 'vibe-head' },
    h('div', { className: 'vibe-heading' },
      h('h2', { className: 'vibe-title' }, 'Vibe Studio'),
      h('p', { className: 'vibe-subtitle' }, '看见、创建、纳管由 Vibe Studio 管理的 vibe coding 项目。'),
    ),
    h('div', { className: 'vibe-actions' },
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        disabled: loading || refreshing,
        onClick: reload,
        title: '重新扫描项目目录',
      }, h(Icon, { name: 'refresh' }), refreshing ? '刷新中…' : '刷新'),
      h('button', { type: 'button', className: buttonClass('primary'), onClick: props.onCreate },
        h(Icon, { name: 'plus' }), '新建项目'),
      h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onAdopt },
        h(Icon, { name: 'folder' }), '纳管已有项目'),
    ),
  )

  const metaLine = data === null
    ? null
    : h('div', { className: 'vibe-meta' },
      data.parent === null
        ? (data.projects.length > 0
          ? '未配置扫描目录（config.projectParent；可在「插件」页配置）；下面是最近创建 / 纳管的项目'
          : '未配置扫描目录（config.projectParent；可在「插件」页配置）')
        : '扫描目录：' + data.parent,
      data.projects.length > 0 ? ' · ' + data.projects.length + ' 个项目' : '',
    )

  let body
  if (data === null && failure !== null) {
    body = h('div', { className: 'vibe-error', role: 'alert' },
      h('p', { className: 'vibe-error-title' }, '读不到项目清单'),
      h('p', { className: 'vibe-error-body' }, errorMessageOf(failure, '读取项目清单失败。')),
      h('p', { className: 'vibe-error-hint' }, errorHintOf(failure)),
      h('div', { className: 'vibe-footer' },
        h('button', { type: 'button', className: buttonClass('secondary'), onClick: reload }, '重试'),
      ),
    )
  } else if (data === null) {
    body = h('div', { className: 'vibe-loading', role: 'status', 'aria-live': 'polite' }, '正在读取项目清单…')
  } else if (emptyKind !== null) {
    body = h(EmptyState, { kind: emptyKind, onCreate: props.onCreate, onAdopt: props.onAdopt })
  } else {
    body = h('ul', { className: 'vibe-grid', 'aria-label': '项目列表' },
      data.projects.map((project) => h(ProjectCard, { key: project.path, project, onOpen: props.onOpen })),
    )
  }

  const warnings = data === null ? null : h(WarningBar, { warnings: data.warnings })
  const notice = asString(props.notice) === '' ? null : h(NoticeBar, { tone: 'ok' }, props.notice)

  const stale = data !== null && failure !== null
    ? h('div', { className: 'vibe-stale', role: 'status' },
      '刷新失败：' + errorMessageOf(failure) + '（下面是上一次的结果）',
    )
    : null

  return h('div', { className: 'vibe-root', 'data-vibe-studio-home': '' },
    h('div', { className: 'vibe-page' },
      header,
      metaLine,
      notice,
      warnings,
      stale,
      h('div', { className: 'vibe-body' }, body),
    ),
  )
}
