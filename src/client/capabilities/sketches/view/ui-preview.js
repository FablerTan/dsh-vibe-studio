/**
 * dsh-vibe-studio — client View：只读 iframe 预览（R-59 / 提案 0055；R-61 / 提案 0057 加缩放舞台）
 *
 * 预览 = 真实浏览器渲染 AI 写的 HTML/CSS：`srcdoc` + `sandbox="allow-same-origin"`（**不给 allow-scripts**）。
 * 同源是为了让父页面能遍历 `contentDocument` 出元素树、点选 / 高亮 / 画占位；脚本被 CSP 与 sandbox 双重禁掉。
 * 所有检查器视觉（选中描边 / 占位虚线框）都注入到 iframe 运行时，**不写回页面文件**。
 *
 * 竖状页面的摆放（提案 0058 / R-62）需要页面**固有**尺寸，而固有尺寸与右栏宽度无关：
 * 本文件因此多挂一个**隐藏的量测用 iframe**（固定 1280 宽），先在它里面量正文内容外框，
 * 再按固有宽/高摆一次量出「固有宽下的真实页高」，一起通过 `onMeasure` 交给画布判摆放。
 * 可见 iframe 只负责显示与点选，测量不靠它（否则就是「用摆好之后的宽度去量固有宽度」的死循环）。
 *
 * 右栏窄（360~500px）时按栏宽渲染会把页面压成窄断点、纵向也只能看到一角，所以预览有「比例」维度：
 * iframe 按**档位宽度**布局（'fit' = 跟舱同宽 / 1280 / 1440），再整体 `transform: scale()` 缩进预览舱；
 * 「整页」档额外把实测页面高度也缩进来（一眼看全）。换算是纯函数 `uiPreviewLayoutOf`（use-ui-canvas.js），
 * 本文件只负责量尺寸、画舞台、接控件；缩放不改任何标注数据。
 *
 * v0.57.0（`R-73` / 提案 0069）起多一个**聚焦**维度：`focus` 非空时 iframe 按页面固有宽渲染整页，
 * 舞台变成「元素外框 + padding」的裁剪窗口（`uiFocusStageOf` 换算），iframe 在窗口里平移到目标位置——
 * 只看选中那一块，DOM 一行不改（所以页面里的样式、断点、层级都是真的）。
 * v0.57.1 按画布标注收口：聚焦条**进流**（浮着会压画面）、窗口在舱里上下左右居中并向主题底色退让，
 * 比例读数 `86%` 与算式挂在条上（尺寸怎么来的不再靠猜）。
 */

/** 注入 iframe 的检查器样式（只影响预览，不影响真源）。 */
const UI_PREVIEW_CSS = `
[data-vs-selected] {
  outline: 2px solid #4c8dff !important;
  outline-offset: -2px !important;
  cursor: default !important;
}
[data-vibe-ui-nav="ok"] {
  cursor: pointer !important;
}
[data-vibe-ui-nav="ok"]:hover {
  outline: 2px solid #4c8dff !important;
  outline-offset: -2px !important;
  background-image: linear-gradient(rgba(76, 141, 255, 0.1), rgba(76, 141, 255, 0.1));
}
[data-vibe-ui-nav="missing"] {
  cursor: not-allowed !important;
}
[data-vibe-ui-nav="missing"]:hover {
  outline: 2px dashed #f25a5a !important;
  outline-offset: -2px !important;
}
[data-vibe-ui-ghost] {
  box-sizing: border-box;
  margin: 2px;
  padding: 6px 8px;
  border: 1px dashed #4c8dff;
  border-radius: 6px;
  background: rgba(76, 141, 255, 0.08);
  color: #2c62c9;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  line-height: 16px;
  pointer-events: none;
}
`

/**
 * 在预览文档里应用选中高亮 + 占位虚线框（运行时 DOM，不落盘）。
 * @param {Document} doc
 * @param {string} selection 选中的 data-vs-id
 * @param {Array<Record<string, any>>} items 旁注（只消费 insert）
 */
function uiApplyPreviewDecorations(doc, selection, items) {
  if (doc === null || doc === undefined || typeof doc.querySelectorAll !== 'function') return
  for (const element of Array.from(doc.querySelectorAll('[data-vs-selected]'))) {
    element.removeAttribute('data-vs-selected')
  }
  const selected = selection === '' ? null : doc.querySelector('[data-vs-id="' + selection + '"]')
  if (selected !== null) {
    selected.setAttribute('data-vs-selected', '')
    if (typeof selected.scrollIntoView === 'function') {
      try {
        selected.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      } catch {
        /* 老浏览器忽略参数即可 */
      }
    }
  }
  for (const ghost of Array.from(doc.querySelectorAll('[data-vibe-ui-ghost]'))) ghost.remove()
  for (const item of Array.isArray(items) ? items : []) {
    if (item.kind !== UI_KIND_INSERT) continue
    const parent = item.parent === 'body' ? doc.body : doc.querySelector('[data-vs-id="' + item.parent + '"]')
    if (parent === null || parent === undefined) continue
    const ghost = doc.createElement('div')
    ghost.setAttribute('data-vibe-ui-ghost', '')
    ghost.setAttribute('data-vibe-ui-ghost-component', uiAsString(item.component))
    ghost.textContent = '待补内容 · ' + uiComponentLabelOf(item.component)
    const reference = parent.children[item.index] ?? null
    parent.insertBefore(ghost, reference)
  }
}

/**
 * 交互态（R-94）给页面里的跳转元素挂提示：可跳 → 手型 + 悬停描边 + 目标标题；缺失 → 禁止光标。
 * 只改 iframe 运行时 DOM（title / data 属性），退出时按保存的原 title 还原，**不写页面文件**。
 * @param {Document} doc
 * @param {boolean} active 是否在交互态
 * @param {Record<string, string>} titles 页面 id → 标题
 */
function uiApplyNavHints(doc, active, titles) {
  if (doc === null || doc === undefined || typeof doc.querySelectorAll !== 'function') return
  const map = uiIsObject(titles) ? titles : {}
  for (const element of Array.from(doc.querySelectorAll('[data-vs-nav]'))) {
    const id = uiAsString(element.getAttribute('data-vs-nav'))
    if (id === '') continue
    const savedTitle = element.getAttribute('data-vibe-ui-nav-title')
    if (active !== true) {
      element.removeAttribute('data-vibe-ui-nav')
      if (savedTitle !== null) {
        element.setAttribute('title', savedTitle)
        element.removeAttribute('data-vibe-ui-nav-title')
      }
      continue
    }
    const known = Object.prototype.hasOwnProperty.call(map, id)
    element.setAttribute('data-vibe-ui-nav', known ? 'ok' : 'missing')
    if (savedTitle === null) {
      const current = element.getAttribute('title')
      element.setAttribute('data-vibe-ui-nav-title', current === null ? '' : current)
    }
    element.setAttribute('title', known
      ? '→ ' + uiAsString(map[id])
      : UI_TEXT.nav.missingTitle + '：' + id)
  }
}

/** 量一个元素的布局尺寸（无 DOM / 形状漂移时给 0，调用方据此退回 100%）。 */
function uiMeasureBox(node) {
  if (node === null || node === undefined || typeof node.getBoundingClientRect !== 'function') return { width: 0, height: 0 }
  try {
    const rect = node.getBoundingClientRect()
    return {
      width: Math.max(0, Math.round(Number(rect.width) || 0)),
      height: Math.max(0, Math.round(Number(rect.height) || 0)),
    }
  } catch {
    return { width: 0, height: 0 }
  }
}

/**
 * 量一个元素在**页面坐标**里的外框（聚焦裁剪用；量不到 / 尺寸为 0 返回 null）。
 * 坐标取 `getBoundingClientRect()`：调用方负责先把 iframe 内部滚动归零，否则 rect 会带滚动偏移。
 * @param {any} node
 * @returns {{ left: number, top: number, width: number, height: number, tag: string } | null}
 */
function uiMeasureRect(node) {
  if (node === null || node === undefined || typeof node.getBoundingClientRect !== 'function') return null
  try {
    const rect = node.getBoundingClientRect()
    const width = Math.round(Number(rect.width) || 0)
    const height = Math.round(Number(rect.height) || 0)
    if (!(width > 0) || !(height > 0)) return null
    return {
      left: Math.round(Number(rect.left) || 0),
      top: Math.round(Number(rect.top) || 0),
      width,
      height,
      tag: String(node.tagName ?? '').toLowerCase(),
    }
  } catch {
    return null
  }
}

/** 两次量到的聚焦外框是否等价（省掉无意义的重渲染 / 重排）。 */
function uiSameFocusRect(previous, next) {
  if (previous === null || previous === undefined || next === null || next === undefined) {
    return previous === next
  }
  return previous.left === next.left
    && previous.top === next.top
    && previous.width === next.width
    && previous.height === next.height
    && previous.tag === next.tag
}

/** 量预览文档的整页高度（整页档用；量不到返回 0 → 退回滚动模式）。 */
function uiMeasurePageHeight(doc) {
  if (doc === null || doc === undefined) return 0
  try {
    const root = doc.documentElement
    const body = doc.body
    const values = [
      Number(root?.scrollHeight) || 0,
      Number(body?.scrollHeight) || 0,
      Math.round(Number(root?.getBoundingClientRect?.()?.height) || 0),
    ]
    return Math.max(0, Math.round(Math.max(...values)))
  } catch {
    return 0
  }
}

/**
 * 读一个计算样式的像素值（`getComputedStyle` 的 padding 等；坏值给 0）。
 * @param {unknown} value
 * @returns {number}
 */
function uiPxOf(value) {
  const number = Number.parseFloat(String(value === null || value === undefined ? '' : value))
  return Number.isFinite(number) ? number : 0
}

/**
 * 量页面**正文内容的固有外框**（提案 0058 / R-62）：`body` 子元素外框的并集 + body 自己的 padding。
 *
 * 为什么不用视口宽度：设计页常用 `max-width` 居中（本仓 `rightbar-ui.html` 版心 404），
 * 视口再宽内容也不变；反过来满宽页面在窄栏里会被 reflow 成很高，用视口量就会把横状页误判成竖状。
 * 所以调用方必须先把 iframe 摆到**固定宽视口**（`UI_LAYOUT.probeViewport`）再量。
 *
 * @param {Document | null | undefined} doc
 * @returns {{ width: number, height: number } | null} 量不到（无 body / 无可见子元素 / 形状漂移）返回 null
 */
function uiIntrinsicBoxOf(doc) {
  if (doc === null || doc === undefined) return null
  const body = doc.body
  if (body === null || body === undefined) return null
  try {
    const style = typeof doc.defaultView?.getComputedStyle === 'function' ? doc.defaultView.getComputedStyle(body) : null
    const padX = uiPxOf(style?.paddingLeft) + uiPxOf(style?.paddingRight)
    const padY = uiPxOf(style?.paddingTop) + uiPxOf(style?.paddingBottom)
    let box = null
    for (const child of Array.from(body.children ?? [])) {
      const tag = String(child?.tagName ?? '').toLowerCase()
      if (tag === 'script' || tag === 'style' || tag === 'link' || tag === 'meta') continue
      const rect = typeof child?.getBoundingClientRect === 'function' ? child.getBoundingClientRect() : null
      const width = Number(rect?.width) || 0
      const height = Number(rect?.height) || 0
      if (!(width > 0) || !(height > 0)) continue
      const left = Number(rect.left) || 0
      const top = Number(rect.top) || 0
      const right = left + width
      const bottom = top + height
      box = box === null
        ? { left, top, right, bottom }
        : {
          left: Math.min(box.left, left),
          top: Math.min(box.top, top),
          right: Math.max(box.right, right),
          bottom: Math.max(box.bottom, bottom),
        }
    }
    if (box === null) return null
    const width = Math.round(box.right - box.left + padX)
    const height = Math.round(box.bottom - box.top + padY)
    return width > 0 && height > 0 ? { width, height } : null
  } catch {
    /* iframe 文档形状漂移：当作量不到，画布退回既有摆放 */
    return null
  }
}

/** 预览比例控件（自适应 / 1280 / 1440 + 整页开关）。 */
function UiZoomToolbar(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const zoom = uiZoomOf(source.zoom)
  const onZoom = typeof source.onZoom === 'function' ? source.onZoom : uiNoop
  return h('div', { className: 'vibe-ui-zoom-toolbar', 'data-vibe-ui-zoom-toolbar': '' },
    UI_ZOOM_WIDTH_LIST.map((width) => h('button', {
      key: 'zoom-' + String(width),
      type: 'button',
      className: 'vibe-ui-zoom-btn',
      'data-vibe-ui-zoom-option': String(width),
      'data-active': zoom.width === width ? 'true' : 'false',
      title: UI_TEXT.zoom.widthTitle,
      onClick: () => onZoom({ width, page: zoom.page }),
    }, width === 'fit' ? UI_TEXT.zoom.fit : String(width) + 'px')),
    h('button', {
      type: 'button',
      className: 'vibe-ui-zoom-btn',
      'data-vibe-ui-fit-page': '',
      'data-active': zoom.page === true ? 'true' : 'false',
      title: UI_TEXT.zoom.pageTitle,
      onClick: () => onZoom({ width: zoom.width, page: zoom.page !== true }),
    }, UI_TEXT.zoom.page),
  )
}

/**
 * 聚焦条（提案 0069 / R-73）：**在流里**坐在预览舱顶部，常驻说明「现在只看这一个元素」，并给出出口。
 *
 * 三件事必须一直可见（否则用户会以为页面只剩这一块）：退出（`← 整页` / `Esc`）、
 * 目标（`#id <tag>` + 实际尺寸）、比例档（`铺满` / `1:1` —— 叫「铺满」而不是「自适应」，
 * 免得与横状 C 态档位控件的「自适应」混）。
 *
 * v0.57.1 起它是预览舱的**第一行**而不是浮层（浮着会压住正在看的画面），并多一枚比例读数
 * `86%`：尺寸怎么来的要能一眼看到，不必去猜（算式挂在 `title` 上）。
 *
 * @param {{ focus?: string, tag?: string, width?: number, height?: number,
 *   ratio?: number, mode?: 'fit'|'actual', onExit?: Function, onZoom?: Function }} props
 */
function UiFocusBar(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const focus = uiAsString(source.focus)
  const tag = uiAsString(source.tag)
  const width = Math.round(Number(source.width) || 0)
  const height = Math.round(Number(source.height) || 0)
  // 0 = 还没量到（先不画一个假的 100%，否则读数会跳一下）。
  const ratio = Number(source.ratio) > 0 ? Number(source.ratio) : 0
  const percent = ratio > 0 ? Math.round(ratio * 100) : 0
  const mode = source.mode === 'actual' ? 'actual' : 'fit'
  const onExit = typeof source.onExit === 'function' ? source.onExit : uiNoop
  const onZoom = typeof source.onZoom === 'function' ? source.onZoom : uiNoop
  return h('div', { className: 'vibe-ui-focus-bar', 'data-vibe-ui-focus-bar': '' },
    h('button', {
      type: 'button',
      className: 'vibe-ui-focus-back',
      'data-vibe-ui-focus-exit': '',
      title: UI_TEXT.focus.backTitle,
      onClick: () => onExit(),
    }, '← ' + UI_TEXT.focus.back),
    h('code', { className: 'vibe-ui-focus-id', 'data-vibe-ui-focus-target': focus, title: UI_TEXT.focus.targetTitle }, '#' + focus),
    tag === '' ? null : h('span', { className: 'vibe-ui-focus-tag' }, '<' + tag + '>'),
    width > 0 && height > 0
      ? h('span', { className: 'vibe-ui-focus-size', 'data-vibe-ui-focus-size': '' }, String(width) + '×' + String(height))
      : null,
    percent > 0
      ? h('span', {
        className: 'vibe-ui-focus-scale',
        'data-vibe-ui-focus-scale': String(percent),
        title: UI_TEXT.focus.scaleTitle,
      }, String(percent) + '%')
      : null,
    h('div', { className: 'vibe-ui-focus-ratio' },
      [{ id: 'fit', label: UI_TEXT.focus.fit, title: UI_TEXT.focus.fitTitle },
        { id: 'actual', label: UI_TEXT.focus.actual, title: UI_TEXT.focus.actualTitle }].map((option) => h('button', {
        key: 'focus-zoom-' + option.id,
        type: 'button',
        className: 'vibe-ui-focus-ratio-btn',
        'data-vibe-ui-focus-zoom': option.id,
        'data-active': mode === option.id ? 'true' : 'false',
        title: option.title,
        onClick: () => onZoom(option.id),
      }, option.label)),
    ),
  )
}

/**
 * 只读预览框：加载后解析元素树回传、拦截点击做选中、接收组件库拖放；按比例档缩放整页。
 * @param {{
 *   html: string, selection: string, items: Array,
 *   zoom?: { width?: string|number, page?: boolean }, onZoom?: Function,
 *   layout?: 'stack' | 'side' | 'focus', onMeasure?: Function,
 *   onSelect?: Function, onTree?: Function, onInsert?: Function,
 *   focus?: string, focusZoom?: 'fit' | 'actual',
 *   onExitFocus?: Function, onFocusZoom?: Function, onFocusLost?: Function,
 *   interactive?: boolean, navTitles?: Record<string, string>, onNavigate?: Function,
 * }} props
 *
 * 交互态（R-94）：点击不选中，只认页面里的 `data-vs-nav`（换页交给画布）；不画选中描边 / 占位框，
 * 也不画档位控件（宽度档在交互条上）。`<a href>` 一律拦截，其余原生控件放行。
 *
 * `layout !== 'stack'`（竖状）时忽略档位：按页面固有宽渲染 + 整页缩进可用区域，比例控件也不画。
 */
function UiPreview(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const previewHtml = uiPreviewHtmlOf(source.html)
  const selection = uiAsString(source.selection)
  const items = Array.isArray(source.items) ? source.items : []
  const zoom = uiZoomOf(source.zoom)
  /** 聚焦的 data-vs-id（空 = 不聚焦）；聚焦比例档只认 'fit' / 'actual'。 */
  const focus = uiAsString(source.focus)
  const focusZoom = source.focusZoom === 'actual' ? 'actual' : 'fit'
  /** 交互态（R-94）：只认 data-vs-nav 的点击；不选中、不插入占位。 */
  const interactive = source.interactive === true
  const navTitles = uiIsObject(source.navTitles) ? source.navTitles : null
  const wholeLayout = source.layout === 'side' || source.layout === 'focus'
  const frameRef = useRef(null)
  const probeRef = useRef(null)
  const boxRef = useRef(null)
  const [box, setBox] = useState({ width: 0, height: 0 })
  const [pageHeight, setPageHeight] = useState(0)
  /** 固有尺寸（量测用 iframe 报上来）：{ width, height, renderWidth, renderHeight } | null */
  const [metrics, setMetrics] = useState(null)
  /** 聚焦目标在页面坐标里的外框（可见帧里量；null = 还没量到 / 量不到）。 */
  const [focusRect, setFocusRect] = useState(null)
  /**
   * 聚焦条在舱里实际占掉的高度（含 `UI_FOCUS.barGap`；0 = 没聚焦 / 还没量到）。
   * 聚焦条在流里之后它是舞台的「上方邻居」：铺满比例必须扣掉它，否则窗口会被挤出舱底。
   */
  const [barHeight, setBarHeight] = useState(0)
  const callbacksRef = useRef({ onSelect: uiNoop, onTree: uiNoop, onInsert: uiNoop, onMeasure: uiNoop, onFocusLost: uiNoop, onNavigate: uiNoop })
  callbacksRef.current = {
    onSelect: typeof source.onSelect === 'function' ? source.onSelect : uiNoop,
    onTree: typeof source.onTree === 'function' ? source.onTree : uiNoop,
    onInsert: typeof source.onInsert === 'function' ? source.onInsert : uiNoop,
    onMeasure: typeof source.onMeasure === 'function' ? source.onMeasure : uiNoop,
    onFocusLost: typeof source.onFocusLost === 'function' ? source.onFocusLost : uiNoop,
    onNavigate: typeof source.onNavigate === 'function' ? source.onNavigate : uiNoop,
  }
  /** 监听器只随「页面载入」重挂，所以交互态用 ref 读（切换交互态不重载 iframe）。 */
  const interactiveRef = useRef(false)
  interactiveRef.current = interactive
  const [ready, setReady] = useState(0)
  const [probeReady, setProbeReady] = useState(0)
  // 提示词逐字输入也会改 items：占位框只随「insert 条目的内容」重画，避免每次敲键都重排 iframe 装饰。
  const itemsRef = useRef(items)
  itemsRef.current = items
  const ghostKey = items
    .filter((item) => item.kind === UI_KIND_INSERT)
    .map((item) => item.id + ':' + item.parent + ':' + String(item.index) + ':' + item.component)
    .join('|')

  // 量预览舱（缩放的比例基准）：ResizeObserver 可用时跟拖栏 / 浮窗一起变；不可用就只量一次。
  useEffect(() => {
    const node = boxRef.current
    if (node === null || node === undefined) return undefined
    const measure = () => {
      const next = uiMeasureBox(node)
      setBox((current) => (current.width === next.width && current.height === next.height ? current : next))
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

  // 隐藏量测帧：固定 1280 视口量固有外框 → 再按固有宽/高量一次真实页高 → 交给画布判摆放。
  // 只在页面载入（或 HTML 变了）时跑，不跟档位 / 拖栏变：固有尺寸本来就不该随右栏宽度漂。
  useEffect(() => {
    const frame = probeRef.current
    if (frame === null || frame === undefined) return
    let doc = null
    try {
      doc = frame.contentDocument
    } catch {
      doc = null
    }
    if (doc === null || doc === undefined) return
    frame.style.width = String(UI_LAYOUT.probeViewport) + 'px'
    frame.style.height = '900px'
    const intrinsic = uiIntrinsicBoxOf(doc)
    if (intrinsic === null) {
      setMetrics(null)
      callbacksRef.current.onMeasure(null)
      return
    }
    frame.style.width = String(intrinsic.width) + 'px'
    frame.style.height = String(intrinsic.height) + 'px'
    const rendered = uiMeasurePageHeight(doc)
    const value = {
      width: intrinsic.width,
      height: intrinsic.height,
      renderWidth: intrinsic.width,
      renderHeight: rendered > 0 ? rendered : intrinsic.height,
    }
    setMetrics(value)
    callbacksRef.current.onMeasure(value)
  }, [previewHtml, probeReady])

  // 每次 iframe 载入（含 HTML 变了重新载入）都重新挂监听、重建元素树；顺带量整页高度。
  useEffect(() => {
    const frame = frameRef.current
    if (frame === null || frame === undefined) return undefined
    const doc = frame.contentDocument
    if (doc === null || doc === undefined || typeof doc.createElement !== 'function') return undefined
    const head = doc.head ?? doc.documentElement
    if (head !== null && head !== undefined && doc.querySelector('style[data-vibe-ui-inspector]') === null) {
      const style = doc.createElement('style')
      style.setAttribute('data-vibe-ui-inspector', '')
      style.textContent = UI_PREVIEW_CSS
      head.appendChild(style)
    }
    const closestOf = (selector) => (event !== null && event !== undefined && typeof event.target?.closest === 'function'
      ? event.target.closest(selector)
      : null)
    const onClick = (event) => {
      // 交互态（R-94）：只有 data-vs-nav 触发跳转；链接一律拦（不跳出预览 / 不联网），其余原生控件照常。
      if (interactiveRef.current === true) {
        const navNode = closestOf('[data-vs-nav]')
        if (navNode !== null) {
          if (typeof event?.preventDefault === 'function') event.preventDefault()
          if (typeof event?.stopPropagation === 'function') event.stopPropagation()
          callbacksRef.current.onNavigate(navNode.getAttribute('data-vs-nav') ?? '')
          return
        }
        if (closestOf('a[href]') !== null && typeof event?.preventDefault === 'function') event.preventDefault()
        return
      }
      const target = closestOf('[data-vs-id]')
      if (typeof event?.preventDefault === 'function') event.preventDefault()
      if (target !== null) callbacksRef.current.onSelect(target.getAttribute('data-vs-id') ?? '')
    }
    const onDragOver = (event) => {
      if (typeof event?.preventDefault === 'function') event.preventDefault()
      if (event?.dataTransfer !== null && event?.dataTransfer !== undefined) event.dataTransfer.dropEffect = 'copy'
    }
    const onDrop = (event) => {
      if (typeof event?.preventDefault === 'function') event.preventDefault()
      // 交互态不插占位：那是标注动作，属于标注模式（R-94）。
      if (interactiveRef.current === true) return
      const component = event?.dataTransfer?.getData('application/x-vibe-ui-component') ?? ''
      if (component === '') return
      const target = typeof event?.target?.closest === 'function' ? event.target.closest('[data-vs-id]') : null
      if (target !== null) {
        callbacksRef.current.onInsert(component, {
          parent: target.getAttribute('data-vs-id') ?? 'body',
          index: target.children.length,
        })
        return
      }
      callbacksRef.current.onInsert(component, { parent: 'body', index: 9999 })
    }
    doc.addEventListener('click', onClick, true)
    doc.addEventListener('dragover', onDragOver, true)
    doc.addEventListener('drop', onDrop, true)
    const built = uiBuildPageTree({ body: doc.body })
    callbacksRef.current.onTree(built.rows, built.ids)

    // 整页高度：载入后量一次，页面内容变了（AI 改页 / 插入占位 / 换档位导致重排）跟着重测。
    const measurePage = () => {
      const height = uiMeasurePageHeight(doc)
      // 容差 8px：压住 `100vh` 页面在「整页 ↔ 高度回写」之间的小幅来回。
      setPageHeight((current) => (height > 0 && Math.abs(current - height) >= 8 ? height : current))
    }
    measurePage()
    let observer = null
    if (typeof ResizeObserver === 'function' && doc.documentElement !== null && doc.documentElement !== undefined) {
      try {
        observer = new ResizeObserver(measurePage)
        observer.observe(doc.documentElement)
      } catch {
        observer = null
      }
    }
    return () => {
      doc.removeEventListener('click', onClick, true)
      doc.removeEventListener('dragover', onDragOver, true)
      doc.removeEventListener('drop', onDrop, true)
      if (observer !== null) {
        try {
          observer.disconnect()
        } catch {
          /* 清理失败不影响画布 */
        }
      }
    }
  }, [previewHtml, ready])

  // 选中 / 占位变化只改 iframe 运行时 DOM（不重载页面、不写文件）。
  useEffect(() => {
    const frame = frameRef.current
    if (frame === null || frame === undefined) return
    const doc = frame.contentDocument
    if (doc === null || doc === undefined) return
    // 交互态不画选中描边与占位框：那一层是标注视觉，留着会分不清「现在是看页面还是改页面」。
    uiApplyPreviewDecorations(
      doc,
      interactive === true ? '' : selection,
      interactive === true ? [] : itemsRef.current,
    )
    // 占位插入 / 移除会改页面高度：整页档跟着重测。
    const height = uiMeasurePageHeight(doc)
    if (height > 0) setPageHeight((current) => (Math.abs(current - height) >= 8 ? height : current))
  }, [ready, selection, ghostKey, interactive])

  // 交互态给页面里的跳转元素挂目标提示（手型 / 悬停描边 / 目标标题 / 缺失态）；
  // 退出时按保存的原 title 还原。只改 iframe 运行时 DOM，不写文件。
  const navKey = navTitles === null
    ? ''
    : Object.keys(navTitles).sort().map((id) => id + '=' + uiAsString(navTitles[id])).join('|')
  useEffect(() => {
    const frame = frameRef.current
    if (frame === null || frame === undefined) return
    let doc = null
    try {
      doc = frame.contentDocument
    } catch {
      doc = null
    }
    uiApplyNavHints(doc, interactive, navTitles)
  }, [previewHtml, ready, interactive, navKey])

  // 聚焦条占高（v0.57.1）：条子在流里，窄栏里它会折成两行，所以高度**量**而不是写死。
  // 量测时机 = 聚焦开关 / 舱尺寸变化（拖栏、浮窗）——条子折行只由舱宽决定，两者都覆盖到了。
  // 直接从舱里 `querySelector` 取节点，不给子组件穿 ref（那会让探针里的假 React 也背上转发逻辑）。
  useEffect(() => {
    const node = boxRef.current
    const bar = focus !== '' && node !== null && node !== undefined && typeof node.querySelector === 'function'
      ? node.querySelector('[data-vibe-ui-focus-bar]')
      : null
    const next = bar === null ? 0 : Math.round(uiMeasureBox(bar).height) + UI_FOCUS.barGap
    setBarHeight((current) => (current === next ? current : next))
  }, [focus, box.width, box.height])

  // 聚焦量测（提案 0069 / R-73）：在**可见帧**里量目标元素的外框，供裁剪窗口换算。
  // 量测时机 = 载入完成 / 装饰变化（占位插入会改布局）/ 聚焦目标变化 / iframe 自身尺寸变化
  // （ResizeObserver 盯 iframe：渲染宽度从「预览舱宽」切到「页面固有宽」时元素会重排）。
  // 目标不在页面里 → 交给画布退出聚焦（页面被 AI 改过 / 整页重写）。
  useEffect(() => {
    if (focus === '') {
      setFocusRect(null)
      return undefined
    }
    const frame = frameRef.current
    if (frame === null || frame === undefined) return undefined
    let doc = null
    try {
      doc = frame.contentDocument
    } catch {
      doc = null
    }
    if (doc === null || doc === undefined || doc.body === null || doc.body === undefined) return undefined
    const measure = () => {
      try {
        // iframe 内部滚动会让 rect 带上滚动偏移：量之前先归零（聚焦时代码把 iframe 摆成整页高，本就不该滚）。
        doc.documentElement.scrollTop = 0
        doc.body.scrollTop = 0
      } catch {
        /* 只读文档 / 老浏览器：量出来的坐标按当前滚动估，不阻断聚焦 */
      }
      const target = typeof doc.querySelector === 'function' ? doc.querySelector('[data-vs-id="' + focus + '"]') : null
      const rect = uiMeasureRect(target)
      if (rect === null) {
        callbacksRef.current.onFocusLost()
        return
      }
      setFocusRect((current) => (uiSameFocusRect(current, rect) ? current : rect))
    }
    measure()
    let observer = null
    if (typeof ResizeObserver === 'function') {
      try {
        observer = new ResizeObserver(measure)
        observer.observe(frame)
      } catch {
        observer = null
      }
    }
    return () => {
      if (observer === null) return
      try {
        observer.disconnect()
      } catch {
        /* 清理失败不影响画布 */
      }
    }
  }, [previewHtml, ready, focus, ghostKey, selection, pageHeight])

  const canFrame = typeof document !== 'undefined' && document !== null && typeof document.createElement === 'function'
  if (!canFrame) return h('div', { className: 'vibe-ui-no-preview', 'data-vibe-ui-no-preview': '' }, UI_TEXT.noPreview)

  // 竖状摆放：忽略档位，按固有宽渲染 + 整页缩进（页高取「固有宽下」的实测值，不用可见 iframe 的当前值）。
  const fitWidth = wholeLayout && metrics !== null ? metrics.renderWidth : 0
  // 聚焦渲染宽度 = 页面**固有宽**（与竖状 A/B 同口径）：元素尺寸与整页时一致，不会因为右栏窄被 reflow。
  const renderWidth = metrics !== null && metrics.width > 0 ? metrics.width : UI_LAYOUT.probeViewport
  // 优先级写死：聚焦 > 整页 / 档位（聚焦期间档位与整页档都不参与，退出后原档位照旧）。
  // 页高还没量到就不进聚焦（否则 iframe 高度为 0，画面是空的）：等下一轮测量再切，绝不猜。
  const focusLayout = focus !== '' && focusRect !== null && pageHeight > 0
    ? uiFocusStageOf({
      focusBox: focusRect,
      paneWidth: box.width,
      // 舱高扣掉聚焦条的占高：条子进流后舞台只剩它下面的空间（v0.57.1）。
      paneHeight: Math.max(0, box.height - barHeight),
      mode: focusZoom,
    })
    : null
  const focusActive = focusLayout !== null && focusLayout.clipped === true
  /**
   * 聚焦条上的比例读数：0 = 还没进裁剪态（不显示）。「1:1」恒为 1，「铺满」用换算结果——
   * 读数与真实缩放同源（不算第二遍），撞上下限时用户看到的就是 200% / 20%，一眼能对上调过什么。
   */
  const focusRatio = focusActive ? focusLayout.scale : 0
  const layout = focusActive
    ? focusLayout
    : uiPreviewLayoutOf({
      zoom,
      boxWidth: box.width,
      boxHeight: box.height,
      pageHeight: wholeLayout && metrics !== null ? metrics.renderHeight : pageHeight,
      fitWidth,
    })
  const measured = layout.width > 0 && layout.height > 0
  const stageStyle = {
    width: measured ? layout.width + 'px' : '100%',
    height: measured ? layout.height + 'px' : '100%',
  }
  if (layout.scaled) {
    stageStyle.transform = 'scale(' + String(layout.scale) + ')'
    stageStyle.transformOrigin = 'top left'
  }
  const centerStyle = measured
    ? { width: layout.scaledWidth + 'px', height: layout.scaledHeight + 'px' }
    : { width: '100%', height: '100%' }
  return h('div', {
    className: 'vibe-ui-preview',
    'data-vibe-ui-preview': '',
    'data-vibe-ui-preview-layout': wholeLayout ? 'whole' : 'scroll',
    'data-zoom': String(zoom.width),
    'data-zoom-page': zoom.page === true ? 'true' : 'false',
    'data-vibe-ui-focusing': focus !== '' ? 'true' : 'false',
    'data-vibe-ui-interactive': interactive === true ? 'true' : 'false',
    ref: boxRef,
  },
    // 竖状摆放时档位没有意义（恒为按固有宽整页缩），连控件都不画，免得压住页面内容。
    // 聚焦期间档位控件让位给聚焦条（退出聚焦后档位状态原样回来）。
    wholeLayout || focus !== '' || interactive === true ? null : h(UiZoomToolbar, { zoom, onZoom: source.onZoom }),
    focus === ''
      ? null
      : h(UiFocusBar, {
        focus,
        tag: focusRect === null ? '' : focusRect.tag,
        width: focusRect === null ? 0 : focusRect.width,
        height: focusRect === null ? 0 : focusRect.height,
        ratio: focusRatio,
        mode: focusActive ? focusLayout.mode : focusZoom,
        onExit: typeof source.onExitFocus === 'function' ? source.onExitFocus : uiNoop,
        onZoom: typeof source.onFocusZoom === 'function' ? source.onFocusZoom : uiNoop,
      }),
    // 量测帧：固定定位到视口外，不占布局、不进滚动区、不参与点选（只为量固有尺寸而存在）。
    h('iframe', {
      ref: probeRef,
      className: 'vibe-ui-probe-frame',
      'data-vibe-ui-probe-frame': '',
      title: '页面量测',
      'aria-hidden': 'true',
      tabIndex: -1,
      sandbox: 'allow-same-origin',
      srcDoc: previewHtml,
      onLoad: () => setProbeReady((value) => value + 1),
    }),
    h('div', { className: 'vibe-ui-zoom-center', 'data-vibe-ui-zoom': String(zoom.width), style: centerStyle },
      h('div', { className: 'vibe-ui-zoom-stage', 'data-vibe-ui-zoom-stage': '', 'data-scaled': layout.scaled ? 'true' : 'false', style: stageStyle },
        h('iframe', {
          ref: frameRef,
          className: 'vibe-ui-frame',
          title: '页面预览',
          sandbox: 'allow-same-origin',
          srcDoc: previewHtml,
          // 聚焦：iframe 仍是同一份文档（不重载），只是按整页尺寸绝对定位到窗口里、由舞台裁切。
          style: focusActive
            ? {
              position: 'absolute',
              left: String(focusLayout.offsetX) + 'px',
              top: String(focusLayout.offsetY) + 'px',
              width: String(renderWidth) + 'px',
              height: String(pageHeight) + 'px',
            }
            : undefined,
          onLoad: () => setReady((value) => value + 1),
        }),
      ),
    ),
  )
}
