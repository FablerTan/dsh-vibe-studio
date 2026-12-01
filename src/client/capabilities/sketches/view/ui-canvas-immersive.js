/**
 * dsh-vibe-studio — client View：右栏画布的沉浸工作区 chrome（R-98 / 提案 0097）
 *
 * 左侧竖排工具条（一次只开一个工具，条子浮在页面上不占 iframe 像素）、右侧滑出面板、
 * 底部状态条（页面 / 视口 / 待处理 / 保存 / 演示 / 全屏 / 退出）。
 */

/**
 * 沉浸工作区左侧工具条（R-98 / 提案 0097 §4 口径 2）。
 *
 * 元素树 / 组件库 / 标注 / 尺寸 / 聚焦从**常驻面板**变成**工具**：一次只开一个，默认「选择」不开面板。
 * 条子绝对定位浮在页面上（不占 iframe 像素），顺序固定按 `UI_IMMERSIVE_TOOLS`（探针按它断言按钮集合）。
 * 演示运行时整条不画：那一态父页面读不到页面 DOM，结构 / 标注工具本来就没有对象。
 */
function UiImmersiveRail(props) {
  const source = uiIsObject(props) ? props : {}
  const tool = uiAsString(source.tool)
  const onPick = typeof source.onPick === 'function' ? source.onPick : uiNoop
  const onExit = typeof source.onExit === 'function' ? source.onExit : uiNoop
  const onFullscreen = typeof source.onFullscreen === 'function' ? source.onFullscreen : uiNoop
  return h('div', { className: 'vibe-ui-im-rail', 'data-vibe-ui-im-rail': '', role: 'toolbar', 'aria-label': UI_TEXT.immersive.panelTitle },
    UI_IMMERSIVE_TOOLS.map((entry) => h('button', {
      key: 'im-tool-' + entry.id,
      type: 'button',
      className: 'vibe-ui-im-tool',
      'data-vibe-ui-im-tool': entry.id,
      'data-active': tool === entry.id ? 'true' : 'false',
      'aria-pressed': tool === entry.id ? 'true' : 'false',
      title: entry.title,
      onClick: () => onPick(entry.id),
    }, entry.label)),
    h('span', { className: 'vibe-ui-im-rail-sep', 'aria-hidden': 'true' }),
    h('button', {
      type: 'button',
      className: 'vibe-ui-im-tool vibe-ui-im-rail-action',
      'data-vibe-ui-im-fullscreen': '',
      title: UI_TEXT.immersive.fullscreenTitle,
      onClick: (event) => onFullscreen(event),
    }, UI_TEXT.immersive.fullscreen),
    h('button', {
      type: 'button',
      className: 'vibe-ui-im-tool vibe-ui-im-rail-action',
      'data-vibe-ui-im-exit': '',
      title: UI_TEXT.immersive.exitTitle,
      onClick: () => onExit(),
    }, UI_TEXT.immersive.exit),
  )
}

/**
 * 沉浸工作区右侧滑出面板（R-98）：一次只开一个工具，收起时**不渲染**（零像素，页面才是铺满的）。
 * 内容全部复用既有子组件（元素树 / 组件库 / 选中卡 / 旁注列表），这里只做「按工具分派」。
 */
function UiImmersivePanel(props) {
  const source = uiIsObject(props) ? props : {}
  const ui = uiIsObject(source.ui) ? source.ui : null
  if (ui === null) return null
  const tool = uiAsString(source.tool)
  if (tool === '' || tool === 'select') return null
  const rows = Array.isArray(source.rows) ? source.rows : []
  const counts = uiIsObject(ui.counts) ? ui.counts : { count: 0, open: 0 }
  const focus = uiAsString(source.focus)
  const focusScope = Array.isArray(source.focusScope) ? source.focusScope : []
  const onClose = typeof source.onClose === 'function' ? source.onClose : uiNoop
  const onFocus = typeof source.onFocus === 'function' ? source.onFocus : uiNoop
  const onExitFocus = typeof source.onExitFocus === 'function' ? source.onExitFocus : uiNoop
  const viewport = uiIsObject(source.viewport) ? source.viewport : null
  const declared = uiIsObject(source.ratio) ? source.ratio : null
  const declaredRatio = declared !== null && Number(declared.ratio) > 0 ? uiAsString(declared.raw) : ''
  const viewportW = viewport === null ? 0 : Number(viewport.width) || 0
  const viewportH = viewport === null ? 0 : Number(viewport.height) || 0
  const entry = UI_IMMERSIVE_TOOLS.find((item) => item.id === tool)
  const title = entry === undefined ? tool : entry.label
  let body = null
  if (tool === 'annotate') {
    body = [
      ui.selection === ''
        ? h('p', { className: 'vibe-ui-im-hint', 'data-vibe-ui-im-hint': 'selection' }, UI_TEXT.immersive.emptySelection)
        : h(UiSelectionEditor, { key: 'im-selection', ui, focus, onFocus, onExitFocus }),
      h('div', { key: 'im-annotations', className: 'vibe-ui-im-block' },
        h('div', { className: 'vibe-ui-pane-head' },
          h('strong', null, UI_TEXT.tabs.annotations),
          h('span', null, String(counts.count) + ' 条'),
        ),
        h(UiAnnotationList, { ui }),
      ),
    ]
  } else if (tool === 'tree') {
    body = [
      h('div', { key: 'im-tree-head', className: 'vibe-ui-pane-head' },
        h('strong', null, UI_TEXT.tabs.tree),
        h('span', null, String(rows.length) + ' 个元素'),
      ),
      h(UiTree, {
        key: 'im-tree',
        rows,
        selection: ui.selection,
        focusScope,
        visible: true,
        navTitles: ui.pageTitles,
        onSelect: ui.selectElement,
        onFocus,
        onMissingId: () => ui.selectElement(''),
        onInsert: ui.insertComponent,
      }),
    ]
  } else if (tool === 'components') {
    body = [
      h(UiPalette, { key: 'im-palette', onInsert: ui.insertComponent, selection: ui.selection }),
    ]
  } else if (tool === 'size') {
    body = [
      h('div', { key: 'im-size', className: 'vibe-ui-im-size', 'data-vibe-ui-im-size': '' },
        h('div', { className: 'vibe-ui-im-size-row' },
          h('span', null, '视口'),
          h('code', null, viewportW > 0 && viewportH > 0 ? String(viewportW) + ' × ' + String(viewportH) : '—'),
        ),
        h('div', { className: 'vibe-ui-im-size-row' },
          h('span', null, '声明比例'),
          h('code', { 'data-vibe-ui-im-size-ratio': declaredRatio === '' ? 'auto' : declaredRatio }, declaredRatio === '' ? UI_TEXT.ratio.undeclared : declaredRatio),
        ),
        h('p', { className: 'vibe-ui-im-hint' }, UI_TEXT.immersive.sizeHint),
        viewportW > 0 ? null : h('p', { className: 'vibe-ui-im-hint' }, UI_TEXT.immersive.sizeUnknown),
      ),
    ]
  } else if (tool === 'focus') {
    body = [
      focus === ''
        ? h('p', { key: 'im-focus-none', className: 'vibe-ui-im-hint', 'data-vibe-ui-im-hint': 'focus' }, UI_TEXT.immersive.focusNone)
        : h('div', { key: 'im-focus-on', className: 'vibe-ui-im-focus', 'data-vibe-ui-im-focus': focus },
          h('code', null, '#' + focus),
          h('button', {
            type: 'button',
            className: 'vibe-ui-mini',
            'data-vibe-ui-im-focus-exit': '',
            title: UI_TEXT.focus.backTitle,
            onClick: () => onExitFocus(),
          }, UI_TEXT.focus.back),
        ),
      h('p', { key: 'im-focus-hint', className: 'vibe-ui-im-hint' }, UI_TEXT.immersive.focusHint),
    ]
  } else if (tool === 'notes') {
    body = [h(UiNotesBody, { key: 'im-notes', notes: ui.notes, error: ui.notesError, stale: ui.notesStale })]
  }
  return h('aside', {
    className: 'vibe-ui-im-panel',
    'data-vibe-ui-im-panel': tool,
    'aria-label': UI_TEXT.immersive.panelTitle + '：' + title,
  },
  h('div', { className: 'vibe-ui-im-panel-head' },
    h('strong', null, title),
    h('button', {
      type: 'button',
      className: 'vibe-ui-im-panel-close',
      'data-vibe-ui-im-panel-close': '',
      title: UI_TEXT.immersive.panelClose,
      'aria-label': UI_TEXT.immersive.panelClose,
      onClick: () => onClose(),
    }, '✕'),
  ),
  h('div', { className: 'vibe-ui-im-panel-body' }, body),
  )
}

/**
 * 沉浸工作区底部状态条（R-98）：页面 / 视口 / 待处理 / 保存 / 演示 / 全屏 / 退出。
 *
 * 演示态顶部不浮任何条（提案 §4 口径 3）——「演示中 / 不联网 / 工具不可用 / 退出演示」全在这条里，
 * 所以演示态即使左侧工具条不画，用户也永远有出口。
 */
function UiImmersiveStatus(props) {
  const source = uiIsObject(props) ? props : {}
  const ui = uiIsObject(source.ui) ? source.ui : null
  if (ui === null) return null
  const demo = uiAsString(source.runtime) === UI_RUNTIME_DEMO
  const counts = uiIsObject(ui.counts) ? ui.counts : { count: 0, open: 0 }
  const viewport = uiIsObject(source.viewport) ? source.viewport : null
  const viewportW = viewport === null ? 0 : Number(viewport.width) || 0
  const viewportH = viewport === null ? 0 : Number(viewport.height) || 0
  const title = uiAsString(ui.pageTitle) !== '' ? ui.pageTitle : '（未命名页面）'
  const onExit = typeof source.onExit === 'function' ? source.onExit : uiNoop
  const onToggleDemo = typeof source.onToggleDemo === 'function' ? source.onToggleDemo : uiNoop
  const onFullscreen = typeof source.onFullscreen === 'function' ? source.onFullscreen : uiNoop
  return h('div', {
    className: 'vibe-ui-im-status',
    'data-vibe-ui-im-status': '',
    'data-vibe-ui-runtime': demo ? UI_RUNTIME_DEMO : UI_RUNTIME_ANNOTATE,
  },
  h('div', { className: 'vibe-ui-im-status-left' },
    demo ? h('span', { className: 'vibe-ui-im-badge', 'data-vibe-ui-im-demo-badge': '' }, UI_TEXT.immersive.demoBadge) : null,
    h('span', { className: 'vibe-ui-im-status-title', 'data-vibe-ui-im-status-title': '' }, title),
    demo
      ? h('span', { className: 'vibe-ui-im-status-note', 'data-vibe-ui-im-demo-note': '' }, UI_TEXT.immersive.demoNote)
      : h('span', { className: 'vibe-ui-im-status-note', 'data-vibe-ui-im-note': '' }, UI_TEXT.immersive.annotateNote),
    demo ? h('span', { className: 'vibe-ui-im-status-blocked', 'data-vibe-ui-im-blocked': '' }, UI_TEXT.immersive.demoBlocked) : null,
  ),
  h('div', { className: 'vibe-ui-im-status-right' },
    // 场景栏（R-100）：沉浸态收在状态条里；演示态禁用。
    source.sceneBar ?? null,
    viewportW > 0 && viewportH > 0
      ? h('span', {
        className: 'vibe-ui-viewport',
        'data-vibe-ui-im-viewport': String(viewportW) + 'x' + String(viewportH),
        title: UI_TEXT.ratio.viewportTitle,
      }, String(viewportW) + ' × ' + String(viewportH))
      : null,
    demo
      ? null
      : h('span', { className: 'vibe-ui-im-count', 'data-vibe-ui-im-count': String(counts.open) },
        String(counts.open) + ' 条待处理'),
    demo
      ? null
      : h('button', {
        type: 'button',
        className: 'vibe-ui-mini',
        'data-vibe-ui-im-save': '',
        'data-vibe-ui-dirty': ui.dirty === true ? 'true' : 'false',
        disabled: ui.dirty !== true || ui.saving === true,
        title: (ui.dirty === true ? UI_TEXT.dirtyHint + ' · ' : '') + UI_TEXT.immersive.dirty,
        onClick: () => ui.save(),
      }, ui.saving === true ? '保存中…' : '保存'),
    demo
      ? h('button', {
        type: 'button',
        className: 'vibe-ui-mini vibe-ui-im-demo-toggle',
        'data-vibe-ui-im-demo-exit': '',
        title: UI_TEXT.immersive.demoExitTitle,
        onClick: () => onToggleDemo(),
      }, UI_TEXT.immersive.demoExit)
      : h('button', {
        type: 'button',
        className: 'vibe-ui-mini vibe-ui-im-demo-toggle',
        'data-vibe-ui-im-demo': '',
        title: UI_TEXT.immersive.demoTitle,
        onClick: () => onToggleDemo(),
      }, UI_TEXT.immersive.demo),
    h('button', {
      type: 'button',
      className: 'vibe-ui-mini',
      'data-vibe-ui-im-fullscreen': '',
      title: UI_TEXT.immersive.fullscreenTitle,
      onClick: (event) => onFullscreen(event),
    }, UI_TEXT.immersive.fullscreen),
    h('button', {
      type: 'button',
      className: 'vibe-ui-mini vibe-ui-im-exit',
      'data-vibe-ui-im-exit': '',
      title: UI_TEXT.immersive.exitTitle,
      onClick: () => onExit(),
    }, UI_TEXT.immersive.exit),
  ),
  )
}

/**
 * 右栏画布主体（页 / tab body；项目与页面由 props 里的会话上下文驱动）。
 *
 * DOM 只有一份，四态摆放（R-95）由根节点 `data-vibe-ui-layout`（s / t / s2 / p）+ `data-vibe-ui-tab` 交给 theme.js：
 *   stage
 *     ├── stage-preview → UiPreview（页面框按比例内接；点选 / 拖放 / 双击浮出 / 自由尺寸拖柄）
 *     └── stage-below
 *           ├── notices             （状态提示：旁注错误 / 页面结构问题 / 悬空 / 页面问题）
 *           ├── pane[tree]          （元素树 + 组件库一行 chip；P 态不放组件库）
 *           └── pane[annotations]   （选中卡 + 标注列表）
 *   vibe-ui-tabs                    （仅 P 态：页面 / 元素树 / 标注，切换上方内容）
 *   （交互态不额外挂任何画布内 chrome：退出在页态头 chip，退回归父级面包屑 —— v0.90.1）
 * @param {{ sessionId?: string, sessions?: any, fetchImpl?: Function, sendToSession?: Function }} props
