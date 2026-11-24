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
      // 交互预览入口（R-94）：有未保存标注时点了只提示，不写盘（守卫在画布）。
      h('button', {
        type: 'button',
        className: 'vibe-ui-mini vibe-ui-interactive-enter',
        'data-vibe-ui-interactive-enter': '',
        title: UI_TEXT.nav.enterTitle,
        onClick: () => onEnterInteractive(),
      }, UI_TEXT.nav.enter),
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
        onClick: () => ui.sendAnnotations(),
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
 * 以前占文档流，一出现就把 stage 压低；竖状摆放的整页比例用舱高算（`uiPreviewLayoutOf`），
 * 高度一变整页重新缩放——用户看到的是「元素上下弹动」。现在它们住在面板里
 * （宽栏右列顶部 / 窄栏下半顶部 / focus 抽屉），预览舱高度与提示条数无关。
 * `focus` 态抽屉收起时，警告态落在「标注」悬浮球与分段按钮上（见 UiCanvas 的 data-warn）。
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

/** 分段按钮（元素 / 标注 / 组件）。`warn=true` 时「标注」带警告态（抽屉打开时与提示文字一起出现）。 */
function UiCanvasSegments(props) {
  const segment = uiAsString(props.segment)
  const counts = uiIsObject(props.counts) ? props.counts : { count: 0, open: 0 }
  const warn = props.warn === true
  const options = [
    { id: 'tree', label: UI_TEXT.segments.tree, badge: 0 },
    { id: 'annotations', label: UI_TEXT.segments.annotations, badge: counts.count },
    { id: 'palette', label: UI_TEXT.segments.palette, badge: 0 },
  ]
  return h('div', { className: 'vibe-ui-segments', 'data-vibe-ui-segments': '' },
    options.map((option) => h('button', {
      key: option.id,
      type: 'button',
      className: 'vibe-ui-seg',
      'data-vibe-ui-segment': option.id,
      'data-active': segment === option.id ? 'true' : 'false',
      'data-warn': warn && option.id === 'annotations' ? 'true' : 'false',
      'aria-selected': segment === option.id ? 'true' : 'false',
      onClick: () => props.onSelect(option.id),
    }, option.label + (option.badge > 0 ? ' ' + String(option.badge) : ''))),
  )
}

/**
 * 预览里点中一个元素后，下方面板应该切到哪个分段（v0.85.3 / 画布标注 a-1）。
 *
 * 预览与元素树是同一份选中：C 态（stack）树只在「元素」分段可见，选完不切过去
 * 就只看到预览描边、看不到树定位；A 态（side）树常驻、B 态（focus）有自己的抽屉路径，都不切。
 *
 * @param {'stack'|'side'|'focus'} layout
 * @param {string} segment 当前分段
 * @returns {string}
 */
function uiSegmentAfterPreviewSelect(layout, segment) {
  return layout === 'stack' ? 'tree' : segment
}

/**
 * 交互条（R-94 / 提案 0093）：交互态里唯一的 chrome。
 *
 * 四块与页面稿一致：`← 返回「上一页标题」`（访问栈非空才出现）/ 当前位置面包屑（父级可点）/
 * 宽度档 1280 · 1440 + 缩放读数 / 退出。与聚焦条同口径**在流里**：不浮在画面上，窄栏折行也行。
 * @param {{ ui?: any, width?: number, scale?: number, onWidth?: Function, onExit?: Function }} props
 */
function UiNavBar(props) {
  const source = uiIsObject(props) ? props : {}
  const ui = uiIsObject(source.ui) ? source.ui : null
  if (ui === null) return null
  const currentTitle = uiAsString(ui.pageTitle) !== '' ? ui.pageTitle : '（未命名页面）'
  const trail = Array.isArray(ui.pageTrail)
    ? ui.pageTrail.filter((node) => uiIsObject(node) && uiAsString(node.id) !== '').slice(0, 8)
    : []
  const previousTitle = uiAsString(ui.navPreviousTitle)
  const width = Number(source.width) > 0 ? Number(source.width) : UI_NAV_WIDTH_LIST[0]
  const scale = Number(source.scale) > 0 ? Number(source.scale) : 0
  const percent = scale > 0 ? Math.round(scale * 100) : 0
  const navigateTo = typeof ui.navigateTo === 'function' ? ui.navigateTo : uiNoop
  const goBack = typeof ui.goBack === 'function' ? ui.goBack : uiNoop
  const onWidth = typeof source.onWidth === 'function' ? source.onWidth : uiNoop
  const onExit = typeof source.onExit === 'function' ? source.onExit : uiNoop
  const crumbs = []
  for (const node of trail) {
    const id = uiAsString(node.id)
    const label = uiAsString(node.title) !== '' ? uiAsString(node.title) : id
    crumbs.push(h('button', {
      key: 'nav-crumb-' + id,
      type: 'button',
      className: 'vibe-ui-nav-crumb',
      'data-vibe-ui-nav-crumb': id,
      title: '跳到父页：' + label,
      onClick: () => navigateTo(id),
    }, label))
    crumbs.push(h('span', { key: 'nav-sep-' + id, className: 'vibe-ui-nav-sep' }, '/'))
  }
  crumbs.push(h('span', {
    key: 'nav-current',
    className: 'vibe-ui-nav-current',
    'data-vibe-ui-nav-current': '',
  }, currentTitle))
  return h('div', { className: 'vibe-ui-nav-bar', 'data-vibe-ui-nav-bar': '', title: UI_TEXT.nav.barTitle },
    previousTitle === ''
      ? null
      : h('button', {
        type: 'button',
        className: 'vibe-ui-mini vibe-ui-nav-back',
        'data-vibe-ui-nav-back': '',
        title: UI_TEXT.nav.backTitle,
        onClick: () => goBack(),
      }, '\u2190 ' + UI_TEXT.nav.backLabel + '\u300c' + previousTitle + '\u300d'),
    h('nav', { className: 'vibe-ui-nav-crumbs', 'data-vibe-ui-nav-crumbs': '', 'aria-label': '页面位置' }, ...crumbs),
    h('div', { className: 'vibe-ui-nav-right', 'data-vibe-ui-nav-right': '' },
      h('div', { className: 'vibe-ui-nav-widths', 'data-vibe-ui-nav-widths': '' },
        UI_NAV_WIDTH_LIST.map((value) => h('button', {
          key: 'nav-width-' + String(value),
          type: 'button',
          className: 'vibe-ui-nav-width',
          'data-vibe-ui-nav-width': String(value),
          'data-active': width === value ? 'true' : 'false',
          title: UI_TEXT.nav.widthTitle,
          onClick: () => onWidth(value),
        }, String(value) + 'px')),
      ),
      percent > 0
        ? h('span', {
          className: 'vibe-ui-nav-scale',
          'data-vibe-ui-nav-scale': String(percent),
          title: UI_TEXT.nav.scaleTitle,
        }, String(percent) + '%')
        : null,
      h('button', {
        type: 'button',
        className: 'vibe-ui-mini vibe-ui-nav-exit',
        'data-vibe-ui-nav-exit': '',
        title: UI_TEXT.nav.exitTitle,
        onClick: () => onExit(),
      }, UI_TEXT.nav.exit),
    ),
  )
}

/**
 * 右栏画布主体（页 / tab body；项目与页面由 props 里的会话上下文驱动）。
 *
 * DOM 只有一份，三种摆放由根节点 `data-vibe-ui-layout` + `data-sheet-open` 交给 theme.js：
 *   stage
 *     ├── stage-preview → UiPreview（iframe 撑满，点选 / 拖放；竖状时按固有宽整页缩）
 *     └── stage-below
 *           ├── sheet-head          （仅 focus：把手 + 标题 + ✕）
 *           ├── notices             （状态提示：旁注错误 / 页面结构问题 / 悬空 / 页面问题）
 *           ├── segments            （stack 窄栏顶行 / side 隐藏 / focus 抽屉里的分段）
 *           ├── pane[tree]          （stack 窄：分段其一；stack 宽：左列常驻；side：右列常驻）
 *           ├── pane[annotations]   （分段内容 / side 常驻 / focus 抽屉内容）
 *           ├── pane[palette]       （分段内容 / side 压一行 chip）
 *           └── selection-card      （底部常驻 / side 右列底行 / focus 抽屉底部）
 *   vibe-ui-balls                   （仅 focus：右下三个悬浮球）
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
  const [segment, setSegment] = useState('tree')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [zoom, setZoom] = useUiCanvasZoom()
  /**
   * 交互预览（R-94）：交互态只在内存，不落盘、不跨 tab；进入要求「没有未保存标注」，退出即丢访问栈。
   * 宽度档也只在交互态内（1280 / 1440），不写进 `uiCanvasMemory` 的档位记忆。
   */
  const [interactive, setInteractive] = useState(false)
  const [navWidth, setNavWidth] = useState(() => UI_NAV_WIDTH_LIST[0])
  /** 被预览页面的固有外框（由 UiPreview 的隐藏量测帧报上来）；量不到为 null → 维持横状摆放。 */
  const [pageBox, setPageBox] = useState(null)
  /** 画布内宽（判 A / B 态用；容器查询判不了「属性 + 宽度」的组合，所以这里量一次）。 */
  const [canvasWidth, setCanvasWidth] = useState(0)
  /**
   * 聚焦（提案 0069 / R-73）：`focus` = 只渲染的 `data-vs-id`（空 = 整页），`focusZoom` = 比例档。
   * 只活在内存里，**故意不写进 `uiCanvasMemory`**：切页 / 重开 GUI 就回整页，不记忆（用户拍板）。
   */
  const [focus, setFocus] = useState('')
  const [focusZoom, setFocusZoom] = useState('fit')
  const rootRef = useRef(null)
  /** 元素树行：预览 iframe 解析后回传；空数组 = 还没解析到（探针环境也没有 DOM）。 */
  const rows = ui.tree === null || ui.tree === undefined || !Array.isArray(ui.tree.rows) ? [] : ui.tree.rows
  /** 聚焦范围：目标自身 + 全部后代的 id（树行淡化 / 自动退出判定都用它）。 */
  const focusScope = useMemo(() => (focus === '' ? [] : uiSubtreeIdsOf(rows, focus)), [focus, rows])

  const exitFocus = useCallback(() => {
    setFocus('')
    setFocusZoom('fit')
  }, [])

  const notifyError = typeof ui.notify === 'function' ? ui.notify : uiNoop
  const clearNavStack = typeof ui.clearNavStack === 'function' ? ui.clearNavStack : uiNoop
  /** 进交互预览：有未保存标注只提示（不自动写盘）；顺手退聚焦、清选中、收抽屉。 */
  const enterInteractive = useCallback(() => {
    if (ui.dirty === true) {
      notifyError('error', UI_TEXT.nav.blocked.enterDirty)
      return
    }
    exitFocus()
    ui.selectElement('')
    setSheetOpen(false)
    setInteractive(true)
  }, [exitFocus, notifyError, ui.dirty, ui.selectElement])
  /** 退交互预览：停在当前页的标注模式（刚跳到的子页可直接标注），访问栈丢弃。 */
  const exitInteractive = useCallback(() => {
    setInteractive(false)
    clearNavStack()
  }, [clearNavStack])
  const enterFocus = useCallback((id) => {
    const target = uiAsString(id)
    // `body` 合成 id 不能聚焦：整页就是它，聚焦它等于没聚焦（按钮也置灰，这里兜一次）。
    if (target === '' || target === 'body') return
    setFocus(target)
  }, [])

  const setFocusMode = useCallback((mode) => {
    setFocusZoom(mode === 'actual' ? 'actual' : 'fit')
  }, [])

  // 右栏宽度：拖栏 / 浮窗 / 全屏都会改它，跟随重算 A / B。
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

  const aspect = uiAspectOf(pageBox)
  const uiLayout = uiCanvasLayoutOf({ aspect, containerWidth: canvasWidth })

  // 抽屉只在 focus 态有意义：换摆放时收起，免得切回来莫名其妙开着。
  useEffect(() => {
    if (uiLayout !== 'focus') setSheetOpen(false)
  }, [uiLayout])

  // Esc：**先退交互预览，再收抽屉（B 态），最后退聚焦**（优先级写死，免得一次按键连退两层）。
  useEffect(() => {
    if (interactive !== true && sheetOpen !== true && focus === '') return undefined
    if (typeof document === 'undefined' || document === null) return undefined
    const onKeyDown = (event) => {
      if (event?.key !== 'Escape') return
      if (interactive === true) {
        exitInteractive()
        return
      }
      if (sheetOpen === true) {
        setSheetOpen(false)
        return
      }
      exitFocus()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [interactive, sheetOpen, focus, exitFocus, exitInteractive])

  // 交互态不属于某一个页面：换项目 / 回主页就退出（访问栈一并丢弃）。
  const projectPathRef = useRef(ui.projectPath)
  useEffect(() => {
    if (projectPathRef.current === ui.projectPath) return
    projectPathRef.current = ui.projectPath
    setInteractive(false)
    clearNavStack()
  }, [clearNavStack, ui.projectPath])
  useEffect(() => {
    if (ui.pageId !== '') return
    setInteractive(false)
    clearNavStack()
  }, [clearNavStack, ui.pageId])

  // 聚焦的自动退出（提案 0069 §2 目标 5）：这三处**静默**，因为发起动作的就是用户自己
  // （选中别的元素 / 切页 / 重新载入），再弹一条 toast 只会盖在刚聚焦的内容上。
  useEffect(() => {
    const next = uiFocusAfterSelect({ focus, focusScope, selection: ui.selection })
    if (next === focus) return
    setFocus(next)
    setFocusZoom('fit')
  }, [focus, focusScope, ui.selection])

  useEffect(() => {
    exitFocus()
  }, [ui.pageId, exitFocus])

  // 页面 HTML 变了（重新载入 / AI 改页后应用新版本）：元素坐标可能全变，直接回整页。
  const htmlRef = useRef('')
  useEffect(() => {
    const html = uiAsString(ui.html)
    const first = htmlRef.current === ''
    htmlRef.current = html
    if (first || html === '') return
    exitFocus()
  }, [ui.html, exitFocus])

  // 页面里找不到聚焦的元素（被 AI 删了 / 整页重写）：这一处要给提示——用户什么都没动，画面自己跳回去了。
  const notify = typeof ui.notify === 'function' ? ui.notify : uiNoop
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

  // 选中元素：focus 态顺手把抽屉拉到「标注」（B 态的核心路径，省一次找球）；
  // stack 态把下方面板切到「元素」——预览里点中的元素要在树里看得见（v0.85.3 / 画布标注 a-1）。
  const selectElement = useCallback((id) => {
    const target = uiAsString(id)
    ui.selectElement(target)
    if (target === '') return
    if (uiLayout === 'focus') {
      setSegment('annotations')
      setSheetOpen(true)
      return
    }
    setSegment((current) => uiSegmentAfterPreviewSelect(uiLayout, current))
  }, [ui, uiLayout])

  const onBall = (id) => {
    const name = uiAsString(id)
    if (sheetOpen === true && segment === name) {
      setSheetOpen(false)
      return
    }
    setSegment(name)
    setSheetOpen(true)
  }

  const view = ui.pageId === '' ? 'home' : 'page'
  const counts = uiIsObject(ui.counts) ? ui.counts : { count: 0, open: 0 }
  const danglingCount = Array.isArray(ui.dangling) ? ui.dangling.length : 0
  /** 交互条上的缩放读数：栏内宽 ÷ 渲染宽度（和 iframe 实际缩放同一套口径，不做第二套换算）。 */
  const navScale = canvasWidth > 0 && navWidth > 0 ? canvasWidth / navWidth : 0
  /** 交互态的预览档：只用桌面断点两档 + 纵向滚动（没有「自适应 / 整页」）。 */
  const navZoom = { width: navWidth, page: false }

  return h('div', {
    className: 'vibe-ui-canvas',
    'data-vibe-ui-canvas': '',
    'data-vibe-ui-view': view,
    'data-vibe-ui-layout': uiLayout,
    'data-vibe-ui-aspect': aspect,
    // 聚焦（提案 0069）：值 = 正在只渲染的 data-vs-id（空串 = 整页）；比例档一并落属性，样式与探针都读它。
    'data-vibe-ui-focus': focus,
    'data-vibe-ui-focus-zoom': focusZoom,
    'data-segment': segment,
    'data-sheet-open': sheetOpen === true ? 'true' : 'false',
    'data-dirty': ui.dirty === true ? 'true' : 'false',
    // 交互预览（R-94）：true 时只剩交互条 + 铺满的预览（下方区 / 悬浮球都收起）。
    'data-vibe-ui-interactive': interactive === true ? 'true' : 'false',
    ref: rootRef,
  },
  // 主页（R-76）：项目头 + 全部页面 + 删除；瞬时提示挂同一个浮层（`data-vibe-ui-toast`），不占文档流。
  view === 'home'
    ? h('div', { className: 'vibe-ui-home-wrap', 'data-vibe-ui-home-wrap': '' },
      h(UiCanvasToast, { message: ui.message, onDismiss: ui.clearMessage }),
      h(UiHome, {
        ui,
        projectPath: canvas.projectPath,
        projectName: canvas.projectName,
      }),
    )
    : interactive === true
      ? h(UiNavBar, {
        ui,
        width: navWidth,
        scale: navScale,
        onWidth: setNavWidth,
        onExit: exitInteractive,
      })
      : h(UiPageHead, { ui, onEnterInteractive: enterInteractive }),
  view === 'page' && interactive !== true ? h(UiCanvasBanners, { ui }) : null,
  view === 'page'
    ? h('div', { className: 'vibe-ui-stage', 'data-vibe-ui-stage': '' },
      h('div', { className: 'vibe-ui-stage-preview', 'data-vibe-ui-preview-col': '' },
        // 瞬时提示浮层挂**在预览舱里**（不是画布根）：顶部一行是顶栏按钮，浮层不能盖住它们；
        // 提示说的也正是「这个页面刚发生了什么」，浮在页面内容顶部比浮在工具栏上更贴题。
        h(UiCanvasToast, { message: ui.message, onDismiss: ui.clearMessage }),
        h(UiPreview, {
          html: ui.html,
          selection: ui.selection,
          items: ui.items,
          // 交互态按桌面断点渲染 + 纵向滚动；标注态沿用用户选的比例档。
          zoom: interactive === true ? navZoom : zoom,
          layout: interactive === true ? 'stack' : uiLayout,
          interactive,
          navTitles: ui.pageTitles,
          onNavigate: ui.navigateTo,
          onZoom: setZoom,
          onMeasure,
          onSelect: selectElement,
          onTree: ui.onTreeBuilt,
          onInsert: ui.insertComponent,
          focus: interactive === true ? '' : focus,
          focusZoom,
          onExitFocus: exitFocus,
          onFocusZoom: setFocusMode,
          onFocusLost,
        }),
      ),
      interactive === true
        ? null
        : h('div', {
          className: 'vibe-ui-stage-below',
          'data-vibe-ui-below': '',
        // 浮层锚在光标上（R-78）：这一区滚动后锚点就旧了，收起它比让它飘在别的行旁边更诚实。
        onScrollCapture: () => {
          if (uiIsObject(ui.mention) && typeof ui.mentionClose === 'function') ui.mentionClose()
        },
      },
        h('div', { className: 'vibe-ui-sheet-head', 'data-vibe-ui-sheet-head': '' },
          h('span', { className: 'vibe-ui-sheet-grip' }),
          h('span', { className: 'vibe-ui-sheet-title' }, UI_TEXT.sheetTitle),
          h('button', {
            type: 'button',
            className: 'vibe-ui-sheet-close',
            'data-vibe-ui-sheet-close': '',
            title: UI_TEXT.sheetClose,
            onClick: () => setSheetOpen(false),
          }, '✕'),
        ),
        // 状态提示住在面板里（不是 stage 之前）：提示条数变化不再改预览舱高度（R-69 / 提案 0065）。
        h(UiCanvasNotices, { ui }),
        h(UiCanvasSegments, { segment, counts, warn: danglingCount > 0, onSelect: setSegment }),
        h('div', { className: 'vibe-ui-pane', 'data-vibe-ui-pane': 'tree' },
          h('div', { className: 'vibe-ui-pane-head' },
            h('strong', null, '元素树'),
            h('span', null, String(rows.length) + ' 个元素'),
            // 双击是快捷方式，但没人会猜：树头写一句（只在没聚焦时留，聚焦后聚焦条已经在说这件事）。
            focus === '' ? h('span', { className: 'vibe-ui-focus-hint', 'data-vibe-ui-focus-hint': '' }, UI_TEXT.focus.treeHint) : null,
          ),
          h(UiTree, {
            rows,
            selection: ui.selection,
            focusScope,
            // 树此刻是否真的可见：窄栏看分段、B 态看抽屉；不可见时先不滚，切回来再补（v0.85.3）。
            visible: uiLayout === 'side'
              ? true
              : uiLayout === 'stack'
                ? segment === 'tree'
                : sheetOpen === true && segment === 'tree',
            navTitles: ui.pageTitles,
            onSelect: ui.selectElement,
            onFocus: enterFocus,
            onMissingId: () => ui.selectElement(''),
            onInsert: ui.insertComponent,
          }),
        ),
        h('div', { className: 'vibe-ui-pane', 'data-vibe-ui-pane': 'annotations' },
          h(UiAnnotationList, { ui }),
        ),
        h('div', { className: 'vibe-ui-pane', 'data-vibe-ui-pane': 'palette' },
          h(UiPalette, { onInsert: ui.insertComponent, selection: ui.selection }),
        ),
        h('div', { className: 'vibe-ui-selection-card', 'data-vibe-ui-selection-card': '' },
          h(UiSelectionEditor, { ui, focus, onFocus: enterFocus, onExitFocus: exitFocus }),
        ),
      ),
    )
    : null,
    // 竖状窄栏的三个悬浮球（CSS 只在 focus 态显示：同一份 DOM，不另做一套入口）；交互态不画。
    interactive === true ? null : h('div', { className: 'vibe-ui-balls', 'data-vibe-ui-balls': '' },
      UI_BALL_LIST.map((ball) => h('button', {
        key: 'ball-' + ball.id,
        type: 'button',
        className: 'vibe-ui-ball',
        'data-vibe-ui-ball': ball.id,
        'data-active': sheetOpen === true && segment === ball.id ? 'true' : 'false',
        // 抽屉收起时这是悬空状态的可见信号：配色 + 「!」角标（状态不靠颜色单打），文案进 aria-label。
        'data-warn': ball.id === 'annotations' && danglingCount > 0 ? 'true' : 'false',
        title: ball.title,
        'aria-label': ball.id === 'annotations' && danglingCount > 0 ? ball.title + '（有悬空标注）' : ball.title,
        onClick: () => onBall(ball.id),
      },
      ball.label,
      ball.id === 'annotations' && danglingCount > 0
        ? h('span', { className: 'vibe-ui-ball-warn', 'data-vibe-ui-ball-warn': '', 'aria-hidden': 'true' }, '!')
        : null,
      ball.id === 'annotations' && counts.count > 0
        ? h('span', { className: 'vibe-ui-ball-dot', 'data-vibe-ui-ball-dot': '' }, String(counts.count))
        : null,
      )),
    ),
    // 检索浮层（R-78）：挂画布根，绝对定位贴住触发符号；没有检索态时组件返回 null。交互态不画。
    interactive === true ? null : h(UiMentionLayer, { ui }),
  )
}