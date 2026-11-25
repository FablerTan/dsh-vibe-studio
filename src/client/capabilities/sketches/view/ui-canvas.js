/**
 * dsh-vibe-studio — client View：右栏 UI/UX 画布（R-60 / 提案 0056）
 *
 * 一个 tab body，**三种摆放**（同一份 DOM，靠根节点 `data-vibe-ui-layout` 属性换摆放，样式见 theme.js）：
 *
 *   stack（横状页面 / 量不到固有尺寸）：顶栏 → 预览 → 窄栏单列分段 / 宽栏（>=560px）上预览 + 下两列；
 *   side （竖状 + 右栏够宽，>=660）：顶栏 → 预览在左、右侧列常驻「元素树 / 标注 / 组件 / 选中卡」；
 *   focus（竖状 + 右栏窄）：顶栏 → 预览铺满 → 右下三个悬浮球 → 底部抽屉（分段 + 内容 + 选中卡）。
 *
 * 摆放判据是「页面固有比例 + 右栏宽度」，纯函数在 viewmodel/use-ui-canvas.js（`uiAspectOf` /
 * `uiCanvasLayoutOf`），固有尺寸由 UiPreview 用隐藏量测帧报上来（`onMeasure`）。
 * 预览 / 元素树 / 检查器 / 组件库都是既有子组件，本文件只做「壳 + 摆放 + 动作接线」。
 *
 * 布局只有一个 DOM：宽窄两态靠 *同一份* 子元素 + 容器查询改 grid / flex（见 theme.js），
 * 所以这里不出现「窄栏一套、宽栏另一套」的重复定义（v0.45.1 修的正是这个：同文件里两份
 * `UiCanvas` 后面那份覆盖前面那份，而它的类名样式表里没有，预览里留出一大片空白）。
 *
 * 状态与协议在 viewmodel/use-ui-panel.js（页面 / 旁注 / 两个 digest / 删除页面）与
 * viewmodel/use-ui-canvas.js（会话实际工作目录 → 项目）；本文件不取数、不校验。
 *
 * v0.60.0（R-76 / 提案 0072）起 tab 打开即**项目主页**（`view: 'home'`，全部前端页面 + 删除，见 ui-home.js），
 * 点卡片才进页态；项目和页面两个顶栏下拉退役。
 *
 * v0.57.0（R-73 / 提案 0069）起多一层**聚焦**：选中一个元素（或双击元素树的一行）后预览只渲染它，
 * 状态就落在这个文件的 `focus` / `focusZoom` 上——聚焦不改摆放、不写盘、不记忆；
 * 选中聚焦范围外的元素、切页、重新载入、页面里元素消失都会自动退出（规则由 `uiFocusAfterSelect` 收口）。
 *
 * v0.48.0（R-63）起**瞬时消息**变成浮层 `UiCanvasToast`（顶部居中，不占高），「有未保存的标注」那行
 * 变成「保存」按钮上的黄点。v0.53.0（R-69 / 提案 0065）起**状态提示**（旁注错误 / 页面结构问题 / 悬空 /
 * 页面问题）也离开预览前的文档流，改住在下方面板里（`UiCanvasNotices`）：预览舱高度与提示条数无关，
 * 竖状摆放按舱高算的整页缩放就不会因提示出现 / 收掉而重算。待应用版本 / 差异仍留在顶部——
 * 那是用户点「检查更新 / 看差异」主动拉起的评审面，不是自发冒出来的状态。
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

/**
 * 顶部横幅（流内）：待应用版本 / 差异。
 *
 * 保留在 `stage` 之前的流里是有意的（R-69 未搬它们）：这两条都是用户点「检查更新 / 看差异」
 * **主动拉起**的评审面，出现时用户本来就在看它，不是随页面状态自己冒出来的提示。
 */
function UiCanvasBanners(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const ui = uiIsObject(source.ui) ? source.ui : null
  if (ui === null) return null
  const pending = ui.pending
  const diff = ui.diff
  const hasAny = (pending !== null && pending !== undefined) || (diff !== null && diff !== undefined)
  if (!hasAny) return null
  return h('div', { className: 'vibe-ui-banners', 'data-vibe-ui-banners': '' },
    pending !== null && pending !== undefined
      ? h('div', { className: 'vibe-ui-banner', 'data-tone': 'warn', 'data-vibe-ui-pending': '' },
        h('span', null, '磁盘上的页面已更新（AI / 外部改动）。本地草稿不会被自动覆盖：看差异后点「重新载入」应用新版本。'),
        h('div', { className: 'vibe-ui-banner-actions' },
          h('button', { type: 'button', className: 'vibe-ui-mini', 'data-vibe-ui-show-diff': '', onClick: () => ui.checkUpdates() }, '看差异'),
          h('button', { type: 'button', className: 'vibe-ui-mini', 'data-vibe-ui-apply-pending': '', onClick: () => ui.applyPending() }, '重新载入（丢弃本地草稿）'),
        ),
      )
      : null,
    diff !== null && diff !== undefined
      ? h('div', { className: 'vibe-ui-diff', 'data-vibe-ui-diff': '' },
        h('div', { className: 'vibe-ui-meta' }, '新增 ' + String(diff.summary.add) + ' 行 · 删除 ' + String(diff.summary.del) + ' 行'),
        diff.rows.map((row, index) => h('div', {
          key: 'diff-' + String(index),
          className: 'vibe-ui-diff-row',
          'data-kind': row.kind,
        }, (row.kind === 'add' ? '+ ' : row.kind === 'del' ? '- ' : '  ') + row.text)),
      )
      : null,
  )
}

/**
 * 状态提示（**面板内**，常驻可读）：旁注错误 / 页面结构问题 / 悬空 / 页面问题。
 *
 * v0.53.0（R-69 / 提案 0065）起从 `stage` 之前搬进 `.vibe-ui-stage-below`：它们随页面状态出现 / 消失，
 * 以前占文档流，一出现就把 stage 压低，预览舱高度一变整页重新缩放——用户看到的是「元素上下弹动」。
 * 现在它们住在下方面板的 grid 首行（S / S2 / T 常驻，P 态切到面板 tab 时可见），预览舱高度与提示条数无关。
 * 悬空警告同时落在「标注」tab 的「!」角标上（见 UiCanvasTabs 的 data-warn）。
 */
function UiCanvasNotices(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const ui = uiIsObject(source.ui) ? source.ui : null
  if (ui === null) return null
  const problems = Array.isArray(ui.problems) ? ui.problems : []
  const errors = problems.filter((problem) => problem.level === 'error')
  const dangling = Array.isArray(ui.dangling) ? ui.dangling : []
  const item = ui.item
  const ready = item !== null && item !== undefined && item.status === 'ready'
  const page = ready && uiIsObject(item.page) ? item.page : null
  const annotationsError = ready && item.annotationsError !== null && item.annotationsError !== undefined ? item.annotationsError : null
  const pageInvalid = page !== null && page.invalid !== null && page.invalid !== undefined ? page.invalid : null
  const hasAny = annotationsError !== null || pageInvalid !== null || dangling.length > 0 || problems.length > 0
  if (!hasAny) return null
  return h('div', { className: 'vibe-ui-notices', 'data-vibe-ui-notices': '' },
    annotationsError !== null
      ? h('div', { className: 'vibe-ui-banner', 'data-tone': 'error', 'data-vibe-ui-annotations-error': '' },
        h('span', null, '旁注文件有问题：' + uiAsString(annotationsError.message) + '（不会整页失败；修好后点「重新载入」）'),
      )
      : null,
    pageInvalid !== null
      ? h('div', { className: 'vibe-ui-banner', 'data-tone': 'error', 'data-vibe-ui-page-invalid': '' },
        h('span', null, '页面结构问题：' + uiAsString(pageInvalid.message)),
      )
      : null,
    dangling.length > 0
      ? h('div', { className: 'vibe-ui-banner', 'data-tone': 'warn', 'data-vibe-ui-dangling': '' },
        h('span', null, String(dangling.length) + ' 条标注的目标元素已不在页面里（悬空）：原提示词保留，可重挂或删除。'),
      )
      : null,
    problems.length > 0
      ? h('div', { className: 'vibe-ui-problems', 'data-vibe-ui-problems': '', 'data-has-error': errors.length > 0 ? 'true' : 'false' },
        problems.map((problem, index) => h('span', {
          key: 'problem-' + String(index),
          className: 'vibe-ui-problem',
          'data-level': problem.level,
        }, (problem.level === 'error' ? '错误：' : '提示：') + problem.message)),
      )
      : null,
  )
}

/**
 * 设计说明正文（R-99 / 提案 0098）：只读纯文本，不注入页面 DOM。
 * 摘要 + 块 + stale / 错误横幅；没有正文时给一句空态（说明文件缺失不是错误）。
 */
function UiNotesBody(props) {
  const source = uiIsObject(props) ? props : {}
  const notes = uiIsObject(source.notes) ? source.notes : null
  const error = uiIsObject(source.error) ? source.error : null
  const stale = source.stale === true
  const nodes = []
  if (error !== null) {
    nodes.push(h('div', {
      key: 'note-error',
      className: 'vibe-ui-notes-banner',
      'data-tone': 'error',
      'data-vibe-ui-notes-error': '',
    }, UI_TEXT.notes.errorPrefix + uiAsString(error.message) + UI_TEXT.notes.errorHint))
  }
  if (stale) {
    nodes.push(h('div', {
      key: 'note-stale',
      className: 'vibe-ui-notes-banner',
      'data-tone': 'warn',
      'data-vibe-ui-notes-stale': '',
    }, UI_TEXT.notes.stale))
  }
  if (notes !== null && uiAsString(notes.summary) !== '') {
    nodes.push(h('div', { key: 'note-summary', className: 'vibe-ui-notes-summary', 'data-vibe-ui-notes-summary': '' },
      h('span', { className: 'vibe-ui-notes-label' }, UI_TEXT.notes.summaryLabel),
      h('p', { className: 'vibe-ui-notes-text' }, notes.summary),
    ))
  }
  const blocks = notes !== null && Array.isArray(notes.blocks) ? notes.blocks : []
  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index]
    if (!uiIsObject(block)) continue
    nodes.push(h('section', {
      key: 'note-block-' + String(index),
      className: 'vibe-ui-notes-block',
      'data-vibe-ui-note-block': uiAsString(block.id) === '' ? String(index) : block.id,
    },
    uiAsString(block.heading) === '' ? null : h('h3', null, block.heading),
    uiAsString(block.body) === '' ? null : h('p', { className: 'vibe-ui-notes-text' }, block.body),
    ))
  }
  if (nodes.length === 0) {
    nodes.push(h('p', { key: 'note-empty', className: 'vibe-ui-notes-empty', 'data-vibe-ui-notes-empty': '' }, UI_TEXT.notes.empty))
  }
  return h('div', { className: 'vibe-ui-notes-body', 'data-vibe-ui-notes-body': '' }, nodes)
}

/** 设计说明抽屉（R-99）：页态里的只读浮层；不改变预览几何，Esc / ✕ 收起。 */
function UiNotesPanel(props) {
  const source = uiIsObject(props) ? props : {}
  const onClose = typeof source.onClose === 'function' ? source.onClose : uiNoop
  return h('aside', {
    className: 'vibe-ui-notes-panel',
    'data-vibe-ui-notes-panel': '',
    role: 'dialog',
    'aria-label': UI_TEXT.notes.panelTitle,
  },
  h('div', { className: 'vibe-ui-notes-head' },
    h('strong', null, UI_TEXT.notes.panelTitle),
    h('span', { className: 'vibe-ui-notes-readonly' }, UI_TEXT.notes.readOnly),
    h('button', {
      type: 'button',
      className: 'vibe-ui-im-panel-close',
      'data-vibe-ui-notes-close': '',
      title: UI_TEXT.notes.close,
      'aria-label': UI_TEXT.notes.close,
      onClick: () => onClose(),
    }, '✕'),
  ),
  h(UiNotesBody, { notes: source.notes, error: source.error, stale: source.stale }),
  )
}
/** 提示停留时长（成功短、失败长：让用户读完原因；数字只在 constants.js 一份）。 */
function uiToastHoldOf(tone) {
  return uiAsString(tone) === 'error' ? UI_TOAST.holdErrorMs : UI_TOAST.holdMs
}

/**
 * 瞬时提示浮层（提案 0059 / R-63）：预览区顶部居中的一条 toast，**绝对定位、不占文档流**，
 * 所以出现与消失都不推动预览 / 面板 / 悬浮球 / 按钮（v0.48.0 之前它是流内横幅，一出现就把
 * 整个 stage 推下去，操作时目标一直在动）；挂在预览舱里也保证它不会盖住顶栏按钮。
 *
 * 计时靠 `message.seq`：同一条文案再来一次也会重挂计时器（连点两次「重新载入」照样再显示 4 秒）。
 * 气泡面 `pointer-events: none`（照宿主 Toast 的口径：提示不拦点击），只有 ✕ 接收点击；
 * 拿不到 `setTimeout`（Node 探针 / 极端降级）就不自动消失，仍可手关。
 * @param {{ message?: any, onDismiss?: Function, holdMs?: number }} props
 */
function UiCanvasToast(props) {
  const source = uiIsObject(props) ? props : {}
  const message = uiIsObject(source.message) ? source.message : null
  const seq = message !== null && Number.isInteger(message.seq) ? message.seq : 0
  const tone = message === null ? 'ok' : (uiAsString(message.tone) || 'ok')
  const text = message === null ? '' : uiAsString(message.text)
  const holdMs = Number.isFinite(source.holdMs) ? source.holdMs : uiToastHoldOf(tone)
  const dismiss = typeof source.onDismiss === 'function' ? source.onDismiss : uiNoop
  const dismissRef = useRef(dismiss)
  useEffect(() => {
    dismissRef.current = dismiss
  }, [dismiss])
  useEffect(() => {
    if (message === null || typeof setTimeout !== 'function') return undefined
    const timer = setTimeout(() => dismissRef.current(), holdMs + UI_TOAST.fadeMs)
    return () => {
      clearTimeout(timer)
    }
  }, [seq, message === null, holdMs])
  if (message === null) return null
  return h('div', { className: 'vibe-ui-toast-layer', 'data-vibe-ui-toast-layer': '' },
    h('div', {
      className: 'vibe-ui-toast',
      role: 'status',
      'aria-live': 'polite',
      'data-vibe-ui-toast': '',
      'data-tone': tone,
      // 停留时长由 JS 一处给出，样式的淡出延迟读同一个自定义属性（两处各写一份必然漂移）。
      style: { '--vibe-ui-toast-hold': String(holdMs) + 'ms' },
    },
    h('span', { className: 'vibe-ui-toast-text' }, text),
    h('button', {
      type: 'button',
      className: 'vibe-ui-toast-close',
      title: UI_TEXT.toastClose,
      'aria-label': UI_TEXT.toastClose,
      'data-vibe-ui-toast-close': '',
      onClick: () => dismiss(),
    }, '✕'),
    ),
  )
}

/**
 * P 态底部三 tab（R-95 / 提案 0094）：页面 / 元素树 / 标注。
 *
 * 只在小栏竖页（`p`）出现，CSS 按 `data-vibe-ui-layout='p'` 显示；切换只改内存态，
 * 不重载 iframe（回到「页面」时滚动位置还在）、不写任何文件。
 * @param {{ tab?: string, counts?: any, warn?: boolean, onSelect?: Function }} props
 */
function UiCanvasTabs(props) {
  const source = uiIsObject(props) ? props : {}
  const tab = uiAsString(source.tab)
  const counts = uiIsObject(source.counts) ? source.counts : { count: 0, open: 0 }
  const warn = source.warn === true
  const onSelect = typeof source.onSelect === 'function' ? source.onSelect : uiNoop
  const options = [
    { id: 'page', label: UI_TEXT.tabs.page, badge: 0 },
    { id: 'tree', label: UI_TEXT.tabs.tree, badge: 0 },
    { id: 'annotations', label: UI_TEXT.tabs.annotations, badge: counts.count },
  ]
  return h('nav', { className: 'vibe-ui-tabs', 'data-vibe-ui-tabs': '', 'aria-label': '画布内容' },
    options.map((option) => h('button', {
      key: 'tab-' + option.id,
      type: 'button',
      className: 'vibe-ui-tab',
      'data-vibe-ui-tab-button': option.id,
      'data-active': tab === option.id ? 'true' : 'false',
      'data-warn': warn && option.id === 'annotations' ? 'true' : 'false',
      'aria-selected': tab === option.id ? 'true' : 'false',
      onClick: () => onSelect(option.id),
    },
    option.label + (option.badge > 0 ? ' ' + String(option.badge) : ''),
    option.id === 'annotations' && warn
      ? h('span', {
        className: 'vibe-ui-tab-warn',
        'data-vibe-ui-tab-warn': '',
        'aria-hidden': 'true',
      }, '!')
      : null,
    )),
  )
}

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
 */
function UiCanvas(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const canvas = useUiCanvasCwd({
    sessionId: source.sessionId,
    sessions: source.sessions,
  })
  const ui = useUiPanel({
    projectPath: canvas.projectPath,
    fetchImpl: source.fetchImpl,
    sendToSession: source.sendToSession,
  })
  /** P 态底部 tab（页面 / 元素树 / 标注）；只在小栏竖页有意义，切页回「页面」。 */
  const [tab, setTab] = useState('page')
  /**
   * 交互预览（R-94 / R-97）：交互态只在内存，不落盘、不跨 tab；退出即回标注模式。
   * R-97 起交互态**只切预览里页面的点击语义**：页态头、四态摆放、页面框像素、面板全都不动
   * （进入本身只读，所以也不再拦未保存草稿；真正跳转时才由 `uiNavGuardOf` 的 DIRTY 挡住）。
   */
  const [interactive, setInteractive] = useState(false)
  /**
   * 沉浸工作区（R-98 / 提案 0097）：只活在内存，不落盘、不记忆；切页保持沉浸、回主页退出。
   * `runtime` = 双运行时（标注 / 演示）：演示态页面脚本真执行，但工具不可用。
   */
  const [immersive, setImmersive] = useState(false)
  const [runtime, setRuntime] = useState(UI_RUNTIME_ANNOTATE)
  /** 当前工具（左条高亮 + 右侧面板内容）：'select' = 不开面板。 */
  const [imTool, setImTool] = useState('select')
  /** 量测用隐藏帧报上来的固有外框（只对「没声明比例」的页面有意义；量不到为 null）。 */
  const [pageBox, setPageBox] = useState(null)
  /** 画布内宽（四态判据用；容器查询判不了「属性 + 宽度」的组合，所以这里量一次）。 */
  const [canvasWidth, setCanvasWidth] = useState(0)
  /** 页面框（UiPreview 按页面区 + 比例算出来）：只用于页态头的只读视口读数。 */
  const [frame, setFrame] = useState(null)
  /**
   * 聚焦（提案 0069 / R-73）：`focus` = 只渲染的 `data-vs-id`（空 = 整页），`focusZoom` = 比例档。
   * 只活在内存里，**故意不写进记忆**：切页 / 重开 GUI 就回整页，不记忆（用户拍板）。
   */
  const [focus, setFocus] = useState('')
  const [focusZoom, setFocusZoom] = useState('fit')
  /** 页面尺寸浮层（R-101）：展开态 / 草稿 / 本地校验都只活在当前画布；尺寸本身来自 item.size。 */
  const [sizeOpen, setSizeOpen] = useState(false)
  const [sizeDraft, setSizeDraft] = useState({ width: '', height: '' })
  const [sizeFormError, setSizeFormError] = useState('')
  /** 手动排版（R-96 / 提案 0095）：空串 = 自动；按页面 id 记内存，切页读回 / 重开 tab 清空。 */
  const [manualLayout, setManualLayout] = useState('')
  /** 「排版」菜单展开态：只活在内存，点外 / Esc / 选完都收起。 */
  const [layoutMenu, setLayoutMenu] = useState(false)
  /** P 态双击元素后的浮动标注框：`{ id, left, top }`（坐标相对预览舱）。 */
  const [quick, setQuick] = useState(null)
  /** 设计说明抽屉（R-99）：只读浮层；只活在内存，切页 / 回主页 / 进沉浸收起。 */
  const [notesOpen, setNotesOpen] = useState(false)
  const rootRef = useRef(null)
  const rows = ui.tree === null || ui.tree === undefined || !Array.isArray(ui.tree.rows) ? [] : ui.tree.rows
  const focusScope = useMemo(() => (focus === '' ? [] : uiSubtreeIdsOf(rows, focus)), [focus, rows])
  const counts = uiIsObject(ui.counts) ? ui.counts : { count: 0, open: 0 }
  const danglingCount = Array.isArray(ui.dangling) ? ui.dangling.length : 0
  /**
   * 场景（R-100 / 提案 0099）：`{ axes, overlay }` 只活在内存，按页面 id 记（切页 / 换项目清空）。
   * 场景声明从页面 HTML 解析（`ui.sceneInfo`，ViewModel 算一次），这里只做归一与切换动作。
   */
  const [scene, setScene] = useState(() => ({ axes: {}, overlay: '' }))
  const sceneInfo = uiIsObject(ui.sceneInfo)
    ? ui.sceneInfo
    : { axes: [], overlays: [], targets: {}, issues: [], hasScene: false }
  const sceneNow = useMemo(() => uiSceneNormalizeOf(scene, sceneInfo), [scene, sceneInfo])
  const sceneKey = uiSceneKeyOf(sceneNow)
  const sceneSummary = useMemo(() => uiSceneSummaryOf(sceneInfo, sceneNow), [sceneInfo, sceneNow])
  const sceneNowRef = useRef(sceneNow)
  sceneNowRef.current = sceneNow
  const sceneInfoRef = useRef(sceneInfo)
  sceneInfoRef.current = sceneInfo

  const exitFocus = useCallback(() => {
    setFocus('')
    setFocusZoom('fit')
  }, [])

  const notify = typeof ui.notify === 'function' ? ui.notify : uiNoop

  /**
   * 应用一个场景（只写内存 + 退出聚焦 / 收起浮动框）：归一后存记忆；覆盖层开关也走这里。
   * 场景切换不重载 iframe、不写任何文件（INV-5）。
   */
  const applyScene = useCallback((next) => {
    const normalized = uiSceneNormalizeOf(next, sceneInfoRef.current)
    uiSetSceneMemory(ui.pageId, normalized)
    setScene(normalized)
    exitFocus()
    setQuick(null)
  }, [exitFocus, ui.pageId])

  /** 切某个轴的值（其它轴保持）。 */
  const pickSceneAxis = useCallback((axis, value) => {
    const axisId = uiAsString(axis)
    if (axisId === '') return
    const current = sceneNowRef.current
    applyScene({ axes: { ...current.axes, [axisId]: uiAsString(value) }, overlay: current.overlay })
  }, [applyScene])

  /** 打开 / 关闭覆盖层（空串 = 回屏幕）；覆盖层不换页、不写历史。 */
  const pickSceneOverlay = useCallback((id) => {
    const current = sceneNowRef.current
    applyScene({ axes: current.axes, overlay: uiAsString(id) })
  }, [applyScene])

  /** 原生 <dialog> 自己关了（Esc / 点遮罩）：只同步状态，且只认「关的就是当前这一层」。 */
  const closeSceneOverlay = useCallback((id) => {
    const current = sceneNowRef.current
    const target = uiAsString(id)
    if (target !== '' && current.overlay !== target) return
    applyScene({ axes: current.axes, overlay: '' })
  }, [applyScene])

  /** 标注面板「所在场景」：切到目标所在场景并选中它（只改运行时 DOM）。 */
  const activateSceneFor = useCallback((vsId) => {
    const target = uiAsString(vsId)
    const next = uiSceneForTargetOf(sceneInfoRef.current, target)
    if (next !== null) applyScene(next)
    ui.selectElement(target)
  }, [applyScene, ui.selectElement])
  /**
   * 进入交互（R-97 / 提案 0096）：**不再拦未保存草稿**——进入本身只读、也不改布局，
   * 拦在这里只会让「面板就在眼前却先进不去」；真正跳转时仍由 `uiNavGuardOf` 的 DIRTY 挡住。
   */
  const enterInteractive = useCallback(() => {
    // 只清「预览的渲染范围 / 浮层」，**不动选中**：面板还在、还能继续标注，选中的上下文不该丢。
    exitFocus()
    setQuick(null)
    setLayoutMenu(false)
    setNotesOpen(false)
    setSizeOpen(false)
    setSizeFormError('')
    setInteractive(true)
  }, [exitFocus])
  const exitInteractive = useCallback(() => {
    setInteractive(false)
  }, [])
  /**
   * 进沉浸（R-98）：页面铺满整块画布，工具条 / 滑出面板 / 状态条全部浮在上面（不占 iframe 像素）。
   * 交互预览与浮层都收起：沉浸的「真交互」由演示运行时负责，不留两套点击语义。
   */
  const enterImmersive = useCallback(() => {
    setInteractive(false)
    setQuick(null)
    setLayoutMenu(false)
    setNotesOpen(false)
    setSizeOpen(false)
    setSizeFormError('')
    setRuntime(UI_RUNTIME_ANNOTATE)
    setImTool('select')
    setImmersive(true)
  }, [])
  /** 退沉浸：回四态摆放的编辑面，演示运行时一并退出（下次进来从标注态开始）。 */
  const exitImmersive = useCallback(() => {
    setImmersive(false)
    setRuntime(UI_RUNTIME_ANNOTATE)
    setImTool('select')
  }, [])
  /**
   * 切运行时（R-98）：切换即重载 iframe——演示里滚动 / 输入状态不保留（首版进契约之外的取舍）。
   * 进演示时收面板：那一态父页面读不到页面 DOM，工具本来就没有对象。
   */
  const toggleDemo = useCallback(() => {
    setRuntime((current) => (current === UI_RUNTIME_DEMO ? UI_RUNTIME_ANNOTATE : UI_RUNTIME_DEMO))
    setImTool('select')
  }, [])
  /** 点工具：同一颗再点一次就收起（不占像素）；「选择」永远是「收起面板」。 */
  const pickImTool = useCallback((id) => {
    const next = uiAsString(id)
    const known = UI_IMMERSIVE_TOOLS.some((entry) => entry.id === next)
    if (!known) return
    setImTool((current) => (current === next || next === 'select' ? 'select' : next))
  }, [])
  /** 宿主全屏（探测式）：拿不到 sidebarRight 的 commandTarget / toggleFullscreen 就只做 tab 内沉浸。 */
  const onToggleHostFullscreen = useCallback((event) => {
    const toggle = typeof source.onToggleHostFullscreen === 'function' ? source.onToggleHostFullscreen : null
    const element = event?.currentTarget ?? event?.target ?? null
    let done = false
    if (toggle !== null) {
      try {
        done = toggle(element) === true
      } catch {
        done = false
      }
    }
    if (done !== true) notify('ok', UI_TEXT.immersive.fullscreenUnavailable)
  }, [source.onToggleHostFullscreen, notify])
  const enterFocus = useCallback((id) => {
    const target = uiAsString(id)
    // `body` 合成 id 不能聚焦：整页就是它，聚焦它等于没聚焦（按钮也置灰，这里兜一次）。
    if (target === '' || target === 'body') return
    setFocus(target)
  }, [])

  const setFocusMode = useCallback((mode) => {
    setFocusZoom(mode === 'actual' ? 'actual' : 'fit')
  }, [])

  // 右栏宽度：拖栏 / 浮窗 / 全屏都会改它，跟随重算四态。
  useEffect(() => {
    const node = rootRef.current
    if (node === null || node === undefined) return undefined
    const measure = () => {
      const width = Math.max(0, Math.round((Number(node.clientWidth) || 0) - UI_CANVAS_PADDING_X))
      setCanvasWidth((current) => (current === width ? current : width))
    }
    measure()
    if (typeof ResizeObserver !== 'function') return undefined
    let observer = null
    try {
      observer = new ResizeObserver(measure)
      observer.observe(node)
    } catch {
      return undefined
    }
    return () => {
      try {
        observer.disconnect()
      } catch {
        /* 清理失败不影响画布 */
      }
    }
  }, [])

  /**
   * 页面比例（R-95）：声明优先（`<html data-vs-ratio>`），没声明才用量测外框（旧口径，兼容老页面）。
   * 判定顺序与文案都在 constants / model 里，这里只组合。
   */
  const declared = useMemo(() => uiPageRatioOf(ui.html), [ui.html])
  const measuredRatio = pageBox !== null && Number(pageBox.width) > 0 && Number(pageBox.height) > 0
    ? Number(pageBox.width) / Number(pageBox.height)
    : 0
  const ratio = declared.ratio > 0 ? declared.ratio : measuredRatio
  // 形状：声明页按 r < 0.6 判；未声明页沿用旧判据（固有宽 ≤ 720 且 高/宽 ≥ 1.25），老页面零回归。
  const shape = declared.ratio > 0
    ? uiShapeOf(declared.ratio)
    : (uiAspectOf(pageBox) === 'portrait' ? 'tall' : 'wide')
  const layoutAuto = uiCanvasLayoutOfFour({ shape, containerWidth: canvasWidth })
  // 手动排版只对自适应页生效：声明了比例的页，形状是设计意图（页面改成声明后立即回自动，内存值留着不删）。
  const layoutManualAllowed = declared.declared !== true
  const layoutManualNow = layoutManualAllowed ? uiManualLayoutValueOf(manualLayout) : ''
  const uiLayout = layoutManualNow === '' ? layoutAuto : layoutManualNow
  /** 双击浮出标注框只在 P 态（R-96）：另一个开关是悬停提示，同一口径。 */
  const quickAnnotate = uiQuickAnnotateOf(uiLayout)

  // 手动排版按页面 id 记忆；尺寸浮层是逐页的，切页就收起（不把上一页的草稿带过去）。
  useEffect(() => {
    setManualLayout(uiManualLayoutOf(ui.pageId))
    setSizeOpen(false)
    setSizeFormError('')
  }, [ui.pageId])

  const closeSize = useCallback(() => {
    setSizeOpen(false)
    setSizeFormError('')
  }, [])

  /** 打开 / 收起尺寸浮层：打开时用已存尺寸，没有就用当前 frame 的像素做草稿。 */
  const toggleSize = useCallback(() => {
    if (sizeOpen) {
      closeSize()
      return
    }
    const saved = uiIsObject(ui.size) ? ui.size : null
    const base = saved !== null ? saved : (frame !== null ? { width: frame.width, height: frame.height } : null)
    setSizeDraft({ width: base !== null ? String(base.width) : '', height: base !== null ? String(base.height) : '' })
    setSizeFormError('')
    setSizeOpen(true)
  }, [closeSize, frame, sizeOpen, ui.size])

  const draftSize = useCallback((patch) => {
    setSizeFormError('')
    setSizeDraft((current) => ({ ...current, ...patch }))
  }, [])

  /** 应用尺寸：声明页只认高（宽按比例算），自适应页宽高都校验；落盘走 panel.saveSize。 */
  const applySize = useCallback(() => {
    const widthValue = Number(sizeDraft.width)
    const heightValue = Number(sizeDraft.height)
    const declaredRatio = declared.ratio > 0 ? declared.ratio : 0
    let next = null
    if (declaredRatio > 0) {
      const minHeight = Math.max(UI_LAYOUT.freeMinHeight, Math.ceil(UI_LAYOUT.freeMinWidth / declaredRatio))
      const maxHeight = Math.min(UI_LAYOUT.freeMaxHeight, Math.floor(UI_LAYOUT.freeMaxWidth / declaredRatio))
      if (!Number.isInteger(heightValue) || heightValue < minHeight || heightValue > maxHeight) {
        setSizeFormError(UI_TEXT.size.invalidDeclared)
        return
      }
      next = uiSizeViewportOf({ size: { width: Math.round(heightValue * declaredRatio), height: heightValue }, ratio: declaredRatio })
      if (next === null) {
        setSizeFormError(UI_TEXT.size.invalidDeclared)
        return
      }
    } else {
      if (!Number.isInteger(widthValue) || !Number.isInteger(heightValue)) {
        setSizeFormError(UI_TEXT.size.invalidNumber)
        return
      }
      const clamped = uiClampViewportSize({ width: widthValue, height: heightValue })
      if (clamped === null || clamped.width !== widthValue) {
        setSizeFormError(UI_TEXT.size.invalidWidth)
        return
      }
      if (clamped.height !== heightValue) {
        setSizeFormError(UI_TEXT.size.invalidHeight)
        return
      }
      next = clamped
    }
    const save = typeof ui.saveSize === 'function' ? ui.saveSize : null
    if (save === null) return
    setSizeFormError('')
    Promise.resolve(save(next)).then((ok) => {
      if (ok === true) closeSize()
      else setSizeFormError(UI_TEXT.size.saveFailed)
    })
  }, [closeSize, declared.ratio, sizeDraft.height, sizeDraft.width, ui.saveSize])

  const resetSize = useCallback(() => {
    const save = typeof ui.saveSize === 'function' ? ui.saveSize : null
    if (save === null) return
    Promise.resolve(save(null)).then((ok) => {
      if (ok === true) closeSize()
      else setSizeFormError(UI_TEXT.size.saveFailed)
    })
  }, [closeSize, ui.saveSize])
  /** 选一项手动排版：空串 = 回自动；只写内存，选完收菜单。 */
  const pickLayout = useCallback((layout) => {
    const next = uiManualLayoutValueOf(layout)
    uiSetManualLayout(ui.pageId, next)
    setManualLayout(next)
    setLayoutMenu(false)
  }, [ui.pageId])

  // Esc：**先退交互预览，再收「排版」菜单，再收浮动标注框，最后退聚焦**（优先级写死，免得一次按键连退两层）。
  // v0.91.0（R-98）把沉浸插在最前：演示 → 工具面板 → 沉浸 → 交互 → 排版菜单 → 浮动标注框 → 聚焦。
  useEffect(() => {
    if (interactive !== true && sizeOpen !== true && layoutMenu !== true && notesOpen !== true && quick === null
      && focus === '' && immersive !== true && sceneNow.overlay === '') return undefined
    if (typeof document === 'undefined' || document === null) return undefined
    const onKeyDown = (event) => {
      if (event?.key !== 'Escape') return
      // 分层顺序只写在 uiEscapeLayerOf 一处（纯函数，探针直接测）。
      const layer = uiEscapeLayerOf({
        immersive,
        runtime,
        tool: imTool,
        interactive,
        overlay: sceneNow.overlay,
        size: sizeOpen,
        layoutMenu,
        notes: notesOpen,
        quick: quick !== null,
        focus,
      })
      if (layer === 'demo') {
        toggleDemo()
        return
      }
      // 覆盖层（R-100）：先关最上面那一层，再轮到工具 / 沉浸 / 交互。
      if (layer === 'overlay') {
        closeSceneOverlay(sceneNow.overlay)
        return
      }
      if (layer === 'tool') {
        setImTool('select')
        return
      }
      if (layer === 'immersive') {
        exitImmersive()
        return
      }
      if (layer === 'interactive') {
        exitInteractive()
        return
      }
      if (layer === 'size') {
        closeSize()
        return
      }
      if (layer === 'layoutMenu') {
        setLayoutMenu(false)
        return
      }
      if (layer === 'notes') {
        setNotesOpen(false)
        return
      }
      if (layer === 'quick') {
        setQuick(null)
        return
      }
      if (layer === 'focus') exitFocus()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [interactive, sizeOpen, closeSize, layoutMenu, notesOpen, quick, focus, exitFocus, exitInteractive, immersive, runtime, imTool, exitImmersive, toggleDemo,
    sceneNow.overlay, closeSceneOverlay])

  // 尺寸浮层：点别处就收（浮层与 chip 自己的点击不算）。目标元素没有 closest 的环境（老宿主 / 探针）不装监听。
  useEffect(() => {
    if (sizeOpen !== true || typeof document === 'undefined' || document === null) return undefined
    const onPointerDown = (event) => {
      const target = event?.target
      if (target !== null && target !== undefined && typeof target.closest === 'function'
        && (target.closest('[data-vibe-ui-size-pop]') !== null || target.closest('[data-vibe-ui-size-chip]') !== null)) return
      closeSize()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
    }
  }, [sizeOpen, closeSize])

  // 「排版」菜单：点别处就收（菜单与 chip 自己的点击不算）。目标元素没有 closest 的环境（老宿主 / 探针）不装监听。
  useEffect(() => {
    if (layoutMenu !== true || typeof document === 'undefined' || document === null) return undefined
    const onPointerDown = (event) => {
      const target = event?.target
      if (target !== null && target !== undefined && typeof target.closest === 'function'
        && (target.closest('[data-vibe-ui-layout-menu]') !== null || target.closest('[data-vibe-ui-layout-chip]') !== null)) return
      setLayoutMenu(false)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
    }
  }, [layoutMenu])

  // 交互态不属于某一个页面：换项目 / 回主页就退出。
  const projectPathRef = useRef(ui.projectPath)
  useEffect(() => {
    if (projectPathRef.current === ui.projectPath) return
    projectPathRef.current = ui.projectPath
    setInteractive(false)
    setImmersive(false)
    setNotesOpen(false)
    setSizeOpen(false)
    setSizeFormError('')
    setRuntime(UI_RUNTIME_ANNOTATE)
    // 场景是逐页的：换项目连记忆一起清（R-100）。
    uiClearSceneMemory('')
  }, [ui.projectPath])
  useEffect(() => {
    if (ui.pageId !== '') return
    setInteractive(false)
    setSizeOpen(false)
    setSizeFormError('')
    // 回主页 = 没有页面可沉浸：沉浸与演示都退掉（否则再进页面会落在演示态）。
    setImmersive(false)
    setRuntime(UI_RUNTIME_ANNOTATE)
  }, [ui.pageId])

  // 聚焦的自动退出（提案 0069 §2 目标 5）：选中别的元素 / 切页 / 重新载入，静默退出。
  useEffect(() => {
    const next = uiFocusAfterSelect({ focus, focusScope, selection: ui.selection })
    if (next === focus) return
    setFocus(next)
    setFocusZoom('fit')
  }, [focus, focusScope, ui.selection])

  // 场景记忆（R-100）：切页读回（离开这一页就清掉，等于下次默认）；重开 tab / 换项目同样清空。
  useEffect(() => {
    setScene(uiSceneMemoryOf(ui.pageId))
    return () => uiClearSceneMemory(ui.pageId)
  }, [ui.pageId])

  // 场景切换后：选中若被隐藏（变体不匹配 / 覆盖层未打开）就清空；仍可见则保留（提案 §6.2）。
  useEffect(() => {
    if (ui.selection === '') return
    if (uiSceneVisibleOf(sceneInfo, ui.selection, sceneNow)) return
    ui.selectElement('')
  }, [sceneInfo, sceneKey, ui.selection, ui.selectElement])

  // 切页：回整页、收浮动框与排版菜单、tab 回「页面」（P 态不记得上次看的是哪个 tab）。
  // 沉浸态切页保留沉浸（换一页继续看），但运行时回标注：演示是逐页的，脚本状态不该跨页带走。
  useEffect(() => {
    exitFocus()
    setQuick(null)
    setLayoutMenu(false)
    setNotesOpen(false)
    setTab('page')
    setRuntime(UI_RUNTIME_ANNOTATE)
    setImTool('select')
  }, [ui.pageId, exitFocus])

  // 摆放切出 P（含手动换成别的 / 栏宽变化）：浮动标注框没有落点了，直接收起（R-96）。
  useEffect(() => {
    if (uiQuickAnnotateOf(uiLayout) === true) return
    setQuick(null)
  }, [uiLayout])

  // 页面 HTML 变了（重新载入 / AI 改页后应用新版本）：元素坐标可能全变，直接回整页。
  const htmlRef = useRef('')
  useEffect(() => {
    const html = uiAsString(ui.html)
    const first = htmlRef.current === ''
    htmlRef.current = html
    if (first || html === '') return
    exitFocus()
    setQuick(null)
  }, [ui.html, exitFocus])

  const onFocusLost = useCallback(() => {
    exitFocus()
    notify('ok', UI_TEXT.focus.lost)
  }, [exitFocus, notify])

  const onMeasure = useCallback((value) => {
    const box = uiIsObject(value) ? value : null
    setPageBox((current) => {
      if (box === null) return current === null ? current : null
      if (current !== null && current.width === box.width && current.height === box.height
        && current.renderHeight === box.renderHeight) return current
      return box
    })
  }, [])

  const onFrame = useCallback((value) => {
    const next = uiIsObject(value) ? value : null
    setFrame((current) => {
      if (next === null) return current === null ? current : null
      if (current !== null && current.width === next.width && current.height === next.height
        && current.scale === next.scale) return current
      return next
    })
  }, [])

  const selectElement = useCallback((id) => {
    const target = uiAsString(id)
    ui.selectElement(target)
  }, [ui])

  /**
   * 双击页面元素：选中它并就地浮出标注输入框（**只在 P 态**；R-96 / 提案 0095）。
   * 其它摆放不浮出：标注面板常驻，浮层只会盖住画面（预览那边也拦了一层，见 `quickAnnotate` 开关）。
   */
  const onQuickAnnotate = useCallback((id, place) => {
    const target = uiAsString(id)
    if (target === '' || uiQuickAnnotateOf(uiLayout) !== true) return
    ui.selectElement(target)
    const spot = uiIsObject(place) ? place : {}
    setQuick({
      id: target,
      left: Math.max(0, Math.round(Number(spot.left) || 0)),
      top: Math.max(0, Math.round(Number(spot.top) || 0)),
    })
  }, [ui, uiLayout])

  /**
   * 给 View 用的 ui 面（R-100）：在 ViewModel 返回值上补当前场景、场景声明与三个动作。
   * 场景是「内容控制」，与四态摆放 / 沉浸 / 交互 / 演示并列但不互斥（不做第四种视图）。
   */
  const uiView = useMemo(() => ({
    ...ui,
    sceneInfo,
    scene: sceneNow,
    sceneKey,
    sceneSummary,
    openOverlay: pickSceneOverlay,
    closeOverlay: closeSceneOverlay,
    activateSceneFor,
  }), [ui, sceneInfo, sceneNow, sceneKey, sceneSummary, pickSceneOverlay, closeSceneOverlay, activateSceneFor])
  const sceneBar = h(UiSceneBar, {
    info: sceneInfo,
    scene: sceneNow,
    onPickAxis: pickSceneAxis,
    onPickOverlay: pickSceneOverlay,
  })
  const sceneBarImmersive = h(UiSceneBar, {
    info: sceneInfo,
    scene: sceneNow,
    compact: true,
    disabled: runtime === UI_RUNTIME_DEMO,
    onPickAxis: pickSceneAxis,
    onPickOverlay: pickSceneOverlay,
  })

  // 三个视图（R-98 加第三个）：home = 项目主页；page = 四态编辑面；immersive = 沉浸工作区。
  const view = ui.pageId === '' ? 'home' : immersive === true ? 'immersive' : 'page'
  return h('div', {
    className: 'vibe-ui-canvas',
    'data-vibe-ui-canvas': '',
    'data-vibe-ui-view': view,
    // 双运行时（R-98）：demo 只可能出现在沉浸态；四态编辑面恒为 annotate。
    'data-vibe-ui-runtime': view === 'immersive' ? runtime : UI_RUNTIME_ANNOTATE,
    'data-vibe-ui-im-tool': view === 'immersive' ? imTool : 'select',
    'data-vibe-ui-layout': uiLayout,
    // 手动排版（R-96）：auto = 没手动指定；其余是用户选的态（探针与样式都有出口）。
    'data-vibe-ui-layout-manual': layoutManualNow === '' ? 'auto' : layoutManualNow,
    // 双击浮出标注只在 P 态（R-96）：预览根上同值，这里给探针一个画布级的出口。
    'data-vibe-ui-quick-annotate': quickAnnotate ? 'true' : 'false',
    'data-vibe-ui-aspect': shape,
    'data-vibe-ui-tab': tab,
    'data-vibe-ui-ratio': declared.declared ? uiAsString(declared.raw) : 'auto',
    'data-vibe-ui-focus': focus,
    'data-vibe-ui-focus-zoom': focusZoom,
    'data-dirty': ui.dirty === true ? 'true' : 'false',
    'data-vibe-ui-interactive': interactive === true ? 'true' : 'false',
    'data-vibe-ui-notes': notesOpen ? 'true' : 'false',
    // 当前场景（R-100）：探针 / 样式都有出口；场景栏是否出现看页面声明，不看这里。
    'data-vibe-ui-scene': sceneKey,
    'data-vibe-ui-scene-overlay': sceneNow.overlay,
    ref: rootRef,
  },
  // 主页（R-76）：项目头 + 全部页面 + 删除；瞬时提示挂同一个浮层，不占文档流。
  view === 'home'
    ? h('div', { className: 'vibe-ui-home-wrap', 'data-vibe-ui-home-wrap': '' },
      h(UiCanvasToast, { message: ui.message, onDismiss: ui.clearMessage }),
      h(UiHome, {
        ui,
        projectPath: canvas.projectPath,
        projectName: canvas.projectName,
      }),
    )
    : view === 'page'
      ? h(UiPageHead, {
        ui: uiView,
        sceneBar,
        interactive,
        onEnterInteractive: enterInteractive,
        onExitInteractive: exitInteractive,
        onEnterImmersive: enterImmersive,
        notesOpen,
        onToggleNotes: () => setNotesOpen((open) => open !== true),
      ratio: declared,
      size: ui.size,
      viewport: frame,
      sizeOpen,
      sizeDraft,
      sizeFormError,
      sizeSaving: ui.sizeSaving === true,
      sizeError: ui.sizeError,
      onToggleSize: toggleSize,
      onSizeDraft: draftSize,
      onApplySize: applySize,
      onResetSize: resetSize,
      onCloseSize: closeSize,
      // 手动排版（R-96）：只对自适应页开入口；菜单与选中都在画布这一层收口。
      layoutAllowed: layoutManualAllowed,
      layout: uiLayout,
      layoutManual: layoutManualNow,
      layoutAuto,
      layoutMenu,
        onToggleLayout: () => setLayoutMenu((open) => open !== true),
        onPickLayout: pickLayout,
      })
      : null,
  // 交互态不改布局（R-97）：横幅照画。
  view === 'page' ? h(UiCanvasBanners, { ui }) : null,
  view === 'page'
    ? h('div', { className: 'vibe-ui-stage', 'data-vibe-ui-stage': '' },
      h('div', { className: 'vibe-ui-stage-preview', 'data-vibe-ui-preview-col': '' },
        // 瞬时提示浮层挂**在预览舱里**：顶部一行是顶栏按钮，浮层不能盖住它们。
        h(UiCanvasToast, { message: ui.message, onDismiss: ui.clearMessage }),
        h(UiPreview, {
          html: ui.html,
          selection: ui.selection,
          items: ui.items,
          ratio,
          declaredRatio: declared.ratio,
          size: ui.size,
          interactive,
          scene: sceneNow,
          sceneKey,
          sceneInfo,
          onOpenOverlay: pickSceneOverlay,
          onCloseOverlay: closeSceneOverlay,
          navTitles: ui.pageTitles,
          onNavigate: ui.navigateTo,
          onMeasure,
          onFrame,
          onSelect: selectElement,
          onTree: ui.onTreeBuilt,
          onInsert: ui.insertComponent,
          onQuickAnnotate,
          quickAnnotate,
          hoverEnabled: uiQuickAnnotateOf(uiLayout) && interactive !== true,
          focus: interactive === true ? '' : focus,
          focusZoom,
          onExitFocus: exitFocus,
          onFocusZoom: setFocusMode,
          onFocusLost,
        }),
        // P 态双击元素后的浮动标注框：钉在点中的位置附近（坐标相对预览舱）；其它摆放一律不挂（R-96）。
        quick === null || interactive === true || quickAnnotate !== true
          ? null
          : h('div', {
            className: 'vibe-ui-quick',
            'data-vibe-ui-quick': quick.id,
            style: { left: String(quick.left) + 'px', top: String(quick.top) + 'px' },
          },
          h('button', {
            type: 'button',
            className: 'vibe-ui-quick-close',
            'data-vibe-ui-quick-close': '',
            title: '收起标注框',
            onClick: () => setQuick(null),
          }, '✕'),
          h(UiSelectionEditor, { ui: uiView, focus: '', onFocus: enterFocus, onExitFocus: exitFocus }),
          ),
      ),
      // 下方面板在交互态**照画**（R-97）：元素树 / 标注 / 保存 / 发送都还能用。
      h('div', {
        className: 'vibe-ui-stage-below',
        'data-vibe-ui-below': '',
        // 浮层锚在光标上（R-78）：这一区滚动后锚点就旧了，收起它比让它飘在别的行旁边更诚实。
        onScrollCapture: () => {
          if (uiIsObject(ui.mention) && typeof ui.mentionClose === 'function') ui.mentionClose()
        },
      },
        // 状态提示住在面板里（不是 stage 之前）：提示条数变化不再改预览舱高度（R-69 / 提案 0065）。
        h(UiCanvasNotices, { ui }),
        h('div', { className: 'vibe-ui-pane', 'data-vibe-ui-pane': 'tree' },
          h('div', { className: 'vibe-ui-pane-head' },
            h('strong', null, UI_TEXT.tabs.tree),
            h('span', null, String(rows.length) + ' 个元素'),
            // 双击是快捷方式，但没人会猜：树头写一句（只在没聚焦时留）。
            focus === '' ? h('span', { className: 'vibe-ui-focus-hint', 'data-vibe-ui-focus-hint': '' }, UI_TEXT.focus.treeHint) : null,
          ),
          h(UiTree, {
            rows,
            selection: ui.selection,
            focusScope,
            // 树此刻是否真的可见：P 态看 tab；其它态树常驻。
            visible: uiLayout === 'p' ? tab === 'tree' : true,
            navTitles: ui.pageTitles,
            onSelect: ui.selectElement,
            onFocus: enterFocus,
            onMissingId: () => ui.selectElement(''),
            onInsert: ui.insertComponent,
          }),
          // 组件库压成一行 chip（P 态先不放：组件库整体还没定怎么做方便操作）。
          uiLayout === 'p' ? null : h(UiPalette, { onInsert: ui.insertComponent, selection: ui.selection }),
        ),
      h('div', { className: 'vibe-ui-pane', 'data-vibe-ui-pane': 'annotations' },
        h('div', { className: 'vibe-ui-pane-head' },
          h('strong', null, UI_TEXT.tabs.annotations),
          h('span', null, String(counts.count) + ' 条'),
        ),
        ui.selection === '' ? null : h(UiSelectionEditor, { ui: uiView, focus, onFocus: enterFocus, onExitFocus: exitFocus }),
        h(UiAnnotationList, { ui: uiView }),
      ),
      ),
    )
    : null,
  // 设计说明抽屉（R-99）：页态只读浮层，不占预览几何；沉浸态走左侧「说明」工具。
  view === 'page' && notesOpen === true
    ? h(UiNotesPanel, {
      notes: ui.notes,
      error: ui.notesError,
      stale: ui.notesStale,
      onClose: () => setNotesOpen(false),
    })
    : null,
  // P 态底部三 tab（页面 / 元素树 / 标注）；CSS 只在 data-vibe-ui-layout='p' 显示。交互态照画（R-97）。
  view === 'page'
    ? h(UiCanvasTabs, {
      tab,
      counts,
      warn: danglingCount > 0,
      onSelect: (next) => {
        setTab(next === 'tree' || next === 'annotations' ? next : 'page')
        setQuick(null)
      },
    })
    : null,
  // 沉浸工作区（R-98 / 提案 0097）：页面 iframe 铺满整块画布，chrome 全部浮在上面。
  // 演示态只留底部状态条（顶部零浮层）：工具条 / 面板都不画，出口在状态条里。
  view === 'immersive'
    ? h('div', { className: 'vibe-ui-im-shell', 'data-vibe-ui-im': '' },
      h(UiCanvasToast, { message: ui.message, onDismiss: ui.clearMessage }),
      h('div', { className: 'vibe-ui-stage-preview vibe-ui-im-screen', 'data-vibe-ui-im-screen': '' },
        h(UiPreview, {
          html: ui.html,
          // 演示态点选 / 高亮都不做：父页面读不到页面 DOM，传空串让装饰层也早退。
          selection: runtime === UI_RUNTIME_DEMO ? '' : ui.selection,
          scene: sceneNow,
          sceneKey,
          sceneInfo,
          onOpenOverlay: pickSceneOverlay,
          onCloseOverlay: closeSceneOverlay,
          items: ui.items,
          ratio,
          declaredRatio: declared.ratio,
          size: null,
          immersive: true,
          runtime,
          interactive: false,
          navTitles: ui.pageTitles,
          onNavigate: ui.navigateTo,
          onMeasure,
          onFrame,
          onSelect: selectElement,
          onTree: ui.onTreeBuilt,
          onInsert: ui.insertComponent,
          focus: runtime === UI_RUNTIME_DEMO ? '' : focus,
          focusZoom,
          onExitFocus: exitFocus,
          onFocusZoom: setFocusMode,
          onFocusLost,
        }),
      ),
      runtime === UI_RUNTIME_DEMO
        ? null
        : h(UiImmersiveRail, {
          tool: imTool,
          onPick: pickImTool,
          onExit: exitImmersive,
          onFullscreen: onToggleHostFullscreen,
        }),
      runtime === UI_RUNTIME_DEMO
        ? null
        : h(UiImmersivePanel, {
          ui: uiView,
          tool: imTool,
          rows,
          focusScope,
          focus,
          viewport: frame,
          ratio: declared,
          onClose: () => setImTool('select'),
          onFocus: enterFocus,
          onExitFocus: exitFocus,
        }),
      h(UiImmersiveStatus, {
        ui,
        runtime,
        viewport: frame,
        sceneBar: sceneBarImmersive,
        onExit: exitImmersive,
        onToggleDemo: toggleDemo,
        onFullscreen: onToggleHostFullscreen,
      }),
    )
    : null,
  // 检索浮层（R-78）：挂画布根，绝对定位贴住触发符号；没有检索态时组件返回 null。交互态照旧（R-97）。
  h(UiMentionLayer, { ui }),
  )
}
