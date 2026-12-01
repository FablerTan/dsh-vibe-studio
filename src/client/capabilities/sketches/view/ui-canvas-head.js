/**
 * dsh-vibe-studio — client View：右栏画布的页态头与浮层件（R-95 · R-99 · R-100 · R-101）
 *
 * 场景栏（UiSceneBar：变体轴 + 覆盖层开关）、尺寸浮层（UiSizePop）、页态顶栏（UiPageHead：
 * 返回 / 标题 / 面包屑 / 交互与沉浸入口 / 比例与尺寸读数 / 排版菜单 / 设计说明）。
 */

/**
 * 场景栏（R-100 / 提案 0099）：当前屏的变体轴 + 覆盖层开关。
 *
 * 只在页面声明了 `data-vs-variant` / `data-vs-overlay` 时出现（普通页零变化）；
 * 切换只调 ViewModel 改内存，预览那边按场景改运行时 DOM，**不重载 iframe、不写文件**。
 * 演示运行时禁用：那一态父页面读不到页面 DOM，页面脚本自己开关 <dialog>。
 *
 * @param {{ info?: Record<string, any> | null, scene?: { axes?: Record<string, string>, overlay?: string } | null,
 *   disabled?: boolean, compact?: boolean, onPickAxis?: Function, onPickOverlay?: Function }} props
 */
function UiSceneBar(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const info = uiIsObject(source.info) ? source.info : null
  if (info === null || info.hasScene !== true) return null
  const scene = uiIsObject(source.scene) ? source.scene : {}
  const axes = uiIsObject(scene.axes) ? scene.axes : {}
  const overlay = uiAsString(scene.overlay)
  const disabled = source.disabled === true
  const compact = source.compact === true
  const onPickAxis = typeof source.onPickAxis === 'function' ? source.onPickAxis : uiNoop
  const onPickOverlay = typeof source.onPickOverlay === 'function' ? source.onPickOverlay : uiNoop
  const nodes = [h('span', { key: 'scene-label', className: 'vibe-ui-scene-label' }, UI_TEXT.scene.bar)]
  const list = Array.isArray(info.axes) ? info.axes : []
  for (const entry of list) {
    const axis = uiAsString(entry.axis)
    if (axis === '') continue
    nodes.push(h('span', { key: 'axis-label-' + axis, className: 'vibe-ui-scene-axis-label' }, uiSceneAxisLabelOf(axis)))
    const values = Array.isArray(entry.values) ? entry.values : []
    for (const value of values) {
      const id = uiAsString(value.value)
      if (id === '') continue
      nodes.push(h('button', {
        key: 'axis-' + axis + '-' + id,
        type: 'button',
        className: 'vibe-ui-scene-value',
        'data-vibe-ui-scene-axis': axis,
        'data-vibe-ui-scene-value': id,
        'data-active': ((uiAsString(axes[axis]) || UI_SCENE_DEFAULT) === id) ? 'true' : 'false',
        disabled,
        title: disabled ? UI_TEXT.scene.demoHint : UI_TEXT.scene.axisTitle,
        onClick: () => onPickAxis(axis, id),
      }, uiSceneValueLabelOf(info, axis, id)))
    }
  }
  const overlays = Array.isArray(info.overlays) ? info.overlays : []
  if (overlays.length > 0) {
    nodes.push(h('span', { key: 'overlay-sep', className: 'vibe-ui-scene-sep', 'aria-hidden': 'true' }))
    nodes.push(h('span', { key: 'overlay-label', className: 'vibe-ui-scene-axis-label' }, UI_TEXT.scene.overlayPrefix))
    nodes.push(h('button', {
      key: 'overlay-screen',
      type: 'button',
      className: 'vibe-ui-scene-value',
      'data-vibe-ui-overlay-option': '',
      'data-active': overlay === '' ? 'true' : 'false',
      disabled,
      title: UI_TEXT.scene.screenTitle,
      onClick: () => onPickOverlay(''),
    }, UI_TEXT.scene.screen))
    for (const entry of overlays) {
      const id = uiAsString(entry.id)
      if (id === '') continue
      const title = uiAsString(entry.title) !== '' ? uiAsString(entry.title) : id
      nodes.push(h('button', {
        key: 'overlay-' + id,
        type: 'button',
        className: 'vibe-ui-scene-value',
        'data-vibe-ui-overlay-option': id,
        'data-active': overlay === id ? 'true' : 'false',
        disabled,
        title: disabled ? UI_TEXT.scene.demoHint : title,
        onClick: () => onPickOverlay(id),
      }, title))
    }
  }
  return h('div', {
    className: compact ? 'vibe-ui-scene-bar vibe-ui-scene-bar-compact' : 'vibe-ui-scene-bar',
    'data-vibe-ui-scene-bar': '',
    'data-disabled': disabled ? 'true' : 'false',
    title: disabled ? UI_TEXT.scene.demoHint : undefined,
  }, nodes)
}

/**
 * 页面尺寸浮层（R-101 / 提案 0100）：声明比例页只填高（宽只读推导）；自适应页填宽高。
 * 只画表单与本地校验；保存动作 / stale / 保存中状态都由画布传入。
 */
function UiSizePop(props) {
  const source = uiIsObject(props) ? props : {}
  const ratio = uiIsObject(source.ratio) ? source.ratio : null
  const declaredRatio = ratio !== null && Number(ratio.ratio) > 0 ? Number(ratio.ratio) : 0
  const draft = uiIsObject(source.draft) ? source.draft : {}
  const width = uiAsString(draft.width)
  const height = uiAsString(draft.height)
  const viewport = uiIsObject(source.viewport) ? source.viewport : null
  const scale = viewport !== null && Number(viewport.scale) > 0 ? Number(viewport.scale) : 0
  const size = uiIsObject(source.size) ? source.size : null
  const saving = source.saving === true
  const error = uiIsObject(source.error) ? source.error : null
  const errorText = uiAsString(source.formError) !== ''
    ? uiAsString(source.formError)
    : (error === null ? '' : uiAsString(error.message))
  const heightNumber = Number(height)
  const derivedWidth = declaredRatio > 0 && Number.isFinite(heightNumber) && heightNumber > 0
    ? Math.round(heightNumber * declaredRatio)
    : 0
  const onDraft = typeof source.onDraft === 'function' ? source.onDraft : uiNoop
  const onApply = typeof source.onApply === 'function' ? source.onApply : uiNoop
  const onReset = typeof source.onReset === 'function' ? source.onReset : uiNoop
  const onClose = typeof source.onClose === 'function' ? source.onClose : uiNoop
  const hasSize = size !== null && Number(size.width) > 0 && Number(size.height) > 0
  const heightField = h('label', { className: 'vibe-ui-size-field', 'data-vibe-ui-size-field': 'height' },
    h('span', { className: 'vibe-ui-size-label' }, UI_TEXT.size.height),
    h('span', { className: 'vibe-ui-size-input-wrap' },
      h('input', {
        type: 'text',
        inputMode: 'numeric',
        value: height,
        'data-vibe-ui-size-input': 'height',
        'aria-label': '页面视口高度（像素）',
        onChange: (event) => onDraft({ height: uiAsString(event?.target?.value) }),
        onKeyDown: (event) => {
          if (event?.key !== 'Enter') return
          if (typeof event.preventDefault === 'function') event.preventDefault()
          onApply()
        },
      }),
      h('span', { className: 'vibe-ui-size-unit' }, 'px'),
    ),
  )
  const widthField = h('label', { className: 'vibe-ui-size-field', 'data-vibe-ui-size-field': 'width' },
    h('span', { className: 'vibe-ui-size-label' }, UI_TEXT.size.width),
    h('span', { className: 'vibe-ui-size-input-wrap' },
      h('input', {
        type: 'text',
        inputMode: 'numeric',
        value: width,
        'data-vibe-ui-size-input': 'width',
        'aria-label': '页面视口宽度（像素）',
        onChange: (event) => onDraft({ width: uiAsString(event?.target?.value) }),
        onKeyDown: (event) => {
          if (event?.key !== 'Enter') return
          if (typeof event.preventDefault === 'function') event.preventDefault()
          onApply()
        },
      }),
      h('span', { className: 'vibe-ui-size-unit' }, 'px'),
    ),
  )
  const derivedField = h('div', { className: 'vibe-ui-size-field', 'data-vibe-ui-size-derived': '' },
    h('span', { className: 'vibe-ui-size-label' }, UI_TEXT.size.widthAuto),
    h('div', { className: 'vibe-ui-size-derived-box' },
      h('span', { className: 'vibe-ui-size-derived-value' }, derivedWidth > 0 ? String(derivedWidth) : '—'),
      h('span', { className: 'vibe-ui-size-unit' }, 'px'),
      h('span', { className: 'vibe-ui-size-auto' }, UI_TEXT.size.autoTag),
    ),
  )
  return h('div', {
    className: 'vibe-ui-size-pop',
    'data-vibe-ui-size-pop': '',
    role: 'dialog',
    'aria-modal': 'false',
    'aria-label': UI_TEXT.size.popTitle,
  },
  h('div', { className: 'vibe-ui-size-pop-head' },
    h('b', { className: 'vibe-ui-size-title' }, UI_TEXT.size.popTitle),
    h('span', { className: 'vibe-ui-size-source' }, declaredRatio > 0 ? uiAsString(ratio.raw) : UI_TEXT.size.sourceAuto),
    hasSize ? h('span', { className: 'vibe-ui-size-custom' }, declaredRatio > 0 ? UI_TEXT.size.customDeclared : UI_TEXT.size.customAuto) : null,
    h('button', {
      type: 'button',
      className: 'vibe-ui-size-close',
      'data-vibe-ui-size-close': '',
      title: UI_TEXT.size.closeTitle,
      'aria-label': UI_TEXT.size.closeTitle,
      onClick: onClose,
    }, '✕'),
  ),
  h('div', { className: 'vibe-ui-size-body' },
    declaredRatio > 0
      ? h('div', null,
        h('div', { className: 'vibe-ui-size-row' }, heightField, derivedField),
        h('p', { className: 'vibe-ui-size-hint' }, UI_TEXT.size.hintDeclared),
      )
      : h('div', null,
        h('div', { className: 'vibe-ui-size-row' }, widthField, h('span', { className: 'vibe-ui-size-times', 'aria-hidden': 'true' }, '×'), heightField),
        h('p', { className: 'vibe-ui-size-hint' }, UI_TEXT.size.hintAuto),
      ),
    errorText === '' ? null : h('p', { className: 'vibe-ui-size-error', 'data-vibe-ui-size-error': '' }, errorText),
  ),
  h('div', { className: 'vibe-ui-size-foot' },
    h('p', { className: 'vibe-ui-size-note' }, UI_TEXT.size.saveNote),
    h('p', { className: 'vibe-ui-size-note' }, UI_TEXT.size.fitNote
      + (scale > 0 && scale < 0.999 ? ' 当前显示 ' + String(Math.round(scale * 100)) + '%。' : '')),
    h('div', { className: 'vibe-ui-size-acts' },
      h('button', { type: 'button', className: 'vibe-ui-size-reset', 'data-vibe-ui-size-reset': '', disabled: saving, title: UI_TEXT.size.resetTitle, onClick: onReset }, UI_TEXT.size.reset),
      h('button', { type: 'button', className: 'vibe-ui-size-cancel', 'data-vibe-ui-size-cancel': '', disabled: saving, title: UI_TEXT.size.cancelTitle, onClick: onClose }, UI_TEXT.size.cancel),
      h('button', { type: 'button', className: 'vibe-ui-size-apply', 'data-vibe-ui-size-apply': '', disabled: saving, title: UI_TEXT.size.applyTitle, onClick: onApply }, saving ? UI_TEXT.size.saving : UI_TEXT.size.apply),
    ),
  ),
  )
}
/**
 * 页态顶栏（R-76 / 提案 0072）：`← 主页` + 页面标题 + 刷新 / 检查更新 / 重新载入 / 发送 / 保存。
 *
 * 项目 / 页面两个下拉已退役：项目 = 会话实际工作目录（主页头里只读显示），跨页切换回主页点卡片。
 * v0.47.0（R-62）起不画「浮窗 / 回右栏」按钮：摆放已按页面比例自适应，浮窗只是把问题换个地方藏。
 */
function UiPageHead(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const ui = uiIsObject(source.ui) ? source.ui : null
  if (ui === null) return null
  const onEnterInteractive = typeof source.onEnterInteractive === 'function' ? source.onEnterInteractive : uiNoop
  const onExitInteractive = typeof source.onExitInteractive === 'function' ? source.onExitInteractive : uiNoop
  /** 沉浸工作区入口（R-98）：进页面后页面铺满，元素树 / 标注变工具。 */
  const onEnterImmersive = typeof source.onEnterImmersive === 'function' ? source.onEnterImmersive : uiNoop
  /** 交互态（R-97）：页态头**照常渲染**，只把入口 chip 的文案 / 回调原地切成「■ 退出交互」。 */
  const interactive = source.interactive === true
  const counts = uiIsObject(ui.counts) ? ui.counts : { count: 0, open: 0 }
  const currentTitle = uiAsString(ui.pageTitle) !== '' ? ui.pageTitle : '（未命名页面）'
  const trail = Array.isArray(ui.pageTrail)
    ? ui.pageTrail.filter((node) => uiIsObject(node) && uiAsString(node.id) !== '').slice(0, 8)
    : []
  const openPage = typeof ui.openPage === 'function' ? ui.openPage : uiNoop
  const pageStatus = uiAsString(ui.pageStatus)
  const titleNode = h('span', { className: 'vibe-ui-canvas-title', 'data-vibe-ui-page-title': '' }, currentTitle)
  const titleWithStatus = h('span', {
    className: 'vibe-ui-page-title-line',
    'data-vibe-ui-page-status': pageStatus === '' ? undefined : pageStatus,
  }, titleNode, h(UiStatusBadge, { status: pageStatus }))
  let titleArea = titleWithStatus
  if (trail.length > 0) {
    const crumbs = []
    for (const node of trail) {
      const id = uiAsString(node.id)
      const label = uiAsString(node.title) !== '' ? uiAsString(node.title) : id
      crumbs.push(h('button', {
        key: 'crumb-' + id,
        type: 'button',
        className: 'vibe-ui-crumb',
        'data-vibe-ui-crumb': id,
        title: '打开父页：' + label,
        onClick: () => openPage(id),
      }, label))
      crumbs.push(h('span', { key: 'sep-' + id, className: 'vibe-ui-crumb-sep' }, '/'))
    }
    crumbs.push(titleWithStatus)
    titleArea = h('span', {
      className: 'vibe-ui-breadcrumb',
      'data-vibe-ui-breadcrumb': '',
      title: trail.map((node) => (uiAsString(node.title) !== '' ? uiAsString(node.title) : uiAsString(node.id))).join(' / ') + ' / ' + currentTitle,
    }, ...crumbs)
  }
  const ratio = uiIsObject(source.ratio) ? source.ratio : null
  const size = uiIsObject(source.size) ? source.size : null
  const viewport = uiIsObject(source.viewport) ? source.viewport : null
  const sizeOpen = source.sizeOpen === true
  const onToggleSize = typeof source.onToggleSize === 'function' ? source.onToggleSize : uiNoop
  const onCloseSize = typeof source.onCloseSize === 'function' ? source.onCloseSize : uiNoop
  const declared = ratio !== null && Number(ratio.ratio) > 0
  const ratioChip = h('span', {
    className: 'vibe-ui-ratio-chip',
    'data-vibe-ui-ratio-chip': declared ? uiAsString(ratio.raw) : 'auto',
    title: declared ? UI_TEXT.ratio.chipTitle : UI_TEXT.ratio.undeclaredTitle,
  }, declared ? uiAsString(ratio.raw) : UI_TEXT.ratio.undeclared)
  // 手动排版（R-96 / 提案 0095）：只对「自适应」页出现——声明了比例的页，形状是设计意图，
  // 不让浏览偏好盖过它。菜单自绘（不用原生 select：探针断言页态顶栏零下拉）。
  const layoutAllowed = source.layoutAllowed === true
  const layoutValue = uiAsString(source.layout)
  const layoutManual = uiManualLayoutValueOf(source.layoutManual)
  const layoutAuto = uiManualLayoutValueOf(source.layoutAuto)
  const layoutMenuOpen = layoutAllowed === true && source.layoutMenu === true
  const onToggleLayout = typeof source.onToggleLayout === 'function' ? source.onToggleLayout : uiNoop
  const onPickLayout = typeof source.onPickLayout === 'function' ? source.onPickLayout : uiNoop
  const layoutLabelOf = (id) => {
    const key = uiManualLayoutValueOf(id)
    return key === '' ? UI_TEXT.layout.auto : UI_TEXT.layout[key]
  }
  const layoutChip = !layoutAllowed
    ? null
    : h('button', {
      type: 'button',
      className: 'vibe-ui-layout-chip',
      'data-vibe-ui-layout-chip': layoutManual === '' ? 'auto' : layoutManual,
      'data-open': layoutMenuOpen ? 'true' : 'false',
      'aria-haspopup': 'true',
      'aria-expanded': layoutMenuOpen ? 'true' : 'false',
      title: UI_TEXT.layout.chipTitle,
      onClick: () => onToggleLayout(),
    }, UI_TEXT.layout.chip + '：' + layoutLabelOf(layoutValue) + ' \u25be')
  const layoutHintOf = (id) => {
    const key = uiManualLayoutValueOf(id)
    return key === '' ? UI_TEXT.layout.autoTitle : UI_TEXT.layout[key + 'Title']
  }
  // 自动判出来的那一项标「推荐」：手动值与它不同时，用户仍能看到「不选的话会是哪个」。
  const layoutMenu = !layoutMenuOpen
    ? null
    : h('div', {
      className: 'vibe-ui-layout-menu',
      'data-vibe-ui-layout-menu': '',
      role: 'group',
      'aria-label': UI_TEXT.layout.menuTitle,
      title: UI_TEXT.layout.menuTitle,
    }, [['', 'auto'], ['s', 's'], ['t', 't'], ['s2', 's2'], ['p', 'p']].map(([id, key]) => h('button', {
      key: 'layout-option-' + key,
      type: 'button',
      className: 'vibe-ui-layout-option',
      'data-vibe-ui-layout-option': key,
      'data-active': layoutValue === id ? 'true' : 'false',
      'aria-pressed': layoutValue === id ? 'true' : 'false',
      title: layoutHintOf(id),
      onClick: () => onPickLayout(id),
    },
    h('span', { className: 'vibe-ui-layout-option-check', 'aria-hidden': 'true' }, layoutValue === id ? '\u2713' : ''),
    h('span', { className: 'vibe-ui-layout-option-name' }, layoutLabelOf(id)),
    h('span', { className: 'vibe-ui-layout-option-hint' }, id === '' && layoutAuto !== ''
      ? '按当前判据：' + layoutLabelOf(layoutAuto)
      : layoutHintOf(id)),
    id !== '' && layoutAuto === id
      ? h('span', { className: 'vibe-ui-layout-option-tag', 'data-vibe-ui-layout-recommended': id }, UI_TEXT.layout.recommended)
      : null,
    )))
  const viewportW = viewport === null ? 0 : Number(viewport.width) || 0
  const viewportH = viewport === null ? 0 : Number(viewport.height) || 0
  const sizeLabel = viewportW > 0 && viewportH > 0 ? String(viewportW) + ' × ' + String(viewportH) : ''
  // 页面尺寸（R-101）：一颗 chip 同时是读数与入口；自定义时带提醒色圆点，打开时描边。
  const sizeChip = h('button', {
    type: 'button',
    className: 'vibe-ui-size-chip',
    'data-vibe-ui-size-chip': size === null ? 'auto' : 'custom',
    'data-vibe-ui-size-open': sizeOpen ? 'true' : 'false',
    'aria-haspopup': 'dialog',
    'aria-expanded': sizeOpen ? 'true' : 'false',
    title: UI_TEXT.size.chipTitle,
    onClick: () => onToggleSize(),
  },
  size === null ? null : h('span', { className: 'vibe-ui-size-dot', 'aria-hidden': 'true' }),
  h('span', { className: 'vibe-ui-size-label' }, UI_TEXT.size.chip + (sizeLabel === '' ? '' : ' ' + sizeLabel)),
  h('span', { className: 'vibe-ui-size-caret', 'aria-hidden': 'true' }, ' \u25be'),
  )
  const sizePop = sizeOpen
    ? h(UiSizePop, {
      ratio,
      viewport,
      size,
      draft: source.sizeDraft,
      formError: source.sizeFormError,
      saving: source.sizeSaving === true,
      error: source.sizeError,
      onDraft: source.onSizeDraft,
      onApply: source.onApplySize,
      onReset: source.onResetSize,
      onClose: onCloseSize,
    })
    : null
  // 设计说明（R-99）：只读 notes.json；有说明或坏说明才出 chip，面板是浮层（不占预览几何）。
  const notesCount = uiNotesCountOf(ui.notes)
  const notesError = uiIsObject(ui.notesError) ? ui.notesError : null
  const notesStale = ui.notesStale === true
  const notesOpen = source.notesOpen === true
  const onToggleNotes = typeof source.onToggleNotes === 'function' ? source.onToggleNotes : uiNoop
  const hasNotes = notesCount > 0 || notesError !== null
  const notesChip = !hasNotes
    ? null
    : h('button', {
      type: 'button',
      className: 'vibe-ui-mini vibe-ui-notes-chip',
      'data-vibe-ui-notes-chip': notesError !== null ? 'error' : String(notesCount),
      'data-open': notesOpen ? 'true' : 'false',
      'data-warn': notesError !== null || notesStale ? 'true' : 'false',
      'aria-haspopup': 'dialog',
      'aria-expanded': notesOpen ? 'true' : 'false',
      title: notesError !== null ? UI_TEXT.notes.chipEmptyTitle : UI_TEXT.notes.chipTitle,
      onClick: () => onToggleNotes(),
    }, UI_TEXT.notes.chip + (notesCount > 0 ? ' ' + String(notesCount) : ' !'))
  return h('div', { className: 'vibe-ui-canvas-head', 'data-vibe-ui-head': '' },
    h('div', { className: 'vibe-ui-canvas-head-row' },
      h('button', {
        type: 'button',
        className: 'vibe-ui-mini vibe-ui-back',
        'data-vibe-ui-home-link': '',
        title: UI_TEXT.backHomeTitle,
        onClick: () => ui.closePage(),
      }, '\u2190 ' + UI_TEXT.backHome),
      titleArea,
      ratioChip,
      sizeChip,
      layoutChip,
      notesChip,
      // 交互预览开关（R-94 / R-97）：**同一颗 chip 原地切换**——进入后变「■ 退出交互」。
      // 不新增一行、不改页态头高度：交互态不改布局是 R-97 的核心口径（页面框像素与摆放都不动）。
      interactive === true
        ? h('button', {
          type: 'button',
          className: 'vibe-ui-mini vibe-ui-interactive-exit',
          'data-vibe-ui-nav-exit': '',
          title: UI_TEXT.nav.exitChipTitle,
          onClick: () => onExitInteractive(),
        }, UI_TEXT.nav.exitChip)
        : h('button', {
          type: 'button',
          className: 'vibe-ui-mini vibe-ui-interactive-enter',
          'data-vibe-ui-interactive-enter': '',
          title: UI_TEXT.nav.enterTitle,
          onClick: () => onEnterInteractive(),
        }, UI_TEXT.nav.enter),
      // 沉浸工作区（R-98 / 提案 0097）：页面铺满整块画布，元素树与标注收进工具条 / 滑出面板。
      h('button', {
        type: 'button',
        className: 'vibe-ui-mini vibe-ui-immersive-enter',
        'data-vibe-ui-immersive-enter': '',
        title: UI_TEXT.immersive.enterTitle,
        onClick: () => onEnterImmersive(),
      }, UI_TEXT.immersive.enter),
      h('button', {
        type: 'button',
        className: 'vibe-ui-mini',
        'data-vibe-ui-refresh': '',
        title: '重读页面清单（AI 刚写的页面立刻可见）',
        onClick: () => ui.reloadList(),
      }, '刷新'),
      h('button', {
        type: 'button',
        className: 'vibe-ui-mini',
        'data-vibe-ui-check': '',
        title: '读磁盘版本，变了先看差异',
        onClick: () => ui.checkUpdates(),
      }, '检查更新'),
      h('button', {
        type: 'button',
        className: 'vibe-ui-mini',
        'data-vibe-ui-reload': '',
        title: '丢弃本地草稿，按磁盘版本重读',
        onClick: () => ui.reloadPage(),
      }, '重新载入'),
      h('button', {
        type: 'button',
        className: 'vibe-ui-mini vibe-ui-send',
        'data-vibe-ui-send': '',
        disabled: counts.open === 0 || ui.sending === true || ui.saving === true,
        // 未保存草稿时先保存再发送（按钮文案同步变「保存并发送」），避免 AI 改完页面后草稿保存撞 409。
        title: counts.open === 0
          ? '本页没有待处理标注：先选中元素写提示词'
          : (ui.dirty === true
            ? '先保存旁注，再把页面位置与标注发给中栏会话'
            : '把页面位置与待处理标注发给中栏会话（AI 按标注改页面）'),
        onClick: () => ui.sendAnnotations(ui.sceneSummary),
      },
      ui.sending === true ? '发送中…' : (ui.dirty === true ? '保存并发送' : '发送给会话')
        + (counts.open > 0 ? '（' + String(counts.open) + '）' : ''),
      ),
      h('button', {
        type: 'button',
        className: buttonClass('primary'),
        'data-vibe-ui-save': '',
        'data-vibe-ui-dirty': ui.dirty === true ? 'true' : 'false',
        disabled: ui.dirty !== true || ui.saving === true,
        // 未保存提示不单独占一行（v0.48.0 / R-63：那行一出现就把画布整体推下去），改挂在这颗按钮上。
        title: (ui.dirty === true ? UI_TEXT.dirtyHint + ' · ' : '') + '只写 .annotations.json（页面 HTML 永不写）',
        onClick: () => ui.save(),
      },
      ui.saving === true ? '保存中…' : '保存' + (counts.open > 0 ? '（' + String(counts.open) + '）' : ''),
      ui.dirty === true ? h('span', { className: 'vibe-ui-save-dot', 'data-vibe-ui-save-dot': '' }) : null,
      ),
    ),
    sizePop,
    // 场景栏（R-100）：有变体 / 覆盖层才占一行；普通页零变化。
    source.sceneBar ?? null,
    layoutMenu,
  )
}
