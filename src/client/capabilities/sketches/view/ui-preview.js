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
 * 页面框（R-95 / 提案 0094）：iframe 的 CSS 视口 = 页面区里按页面比例内接出来的那块矩形（`uiFrameOf`），
 * 声明页不套整体缩放（文字不发虚）；自由尺寸 / 未声明页按给定像素等比缩进（只缩不放大），读数在页态头。
 * 宽度档（1280 / 1440 / 整页）已退役：视口由「页面声明比例 + 右栏宽度」决定。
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
[data-vibe-ui-scene-hidden] {
  display: none !important;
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
 * 场景应用（R-100 / 提案 0099）：只在**标注运行时**做，父页面按当前场景改 iframe 的运行时 DOM。
 *
 *  - 变体：`data-vs-variant` 不匹配的元素加 `data-vibe-ui-scene-hidden`（注入的 CSS 负责隐藏）；
 *  - 根属性：`<html data-vibe-ui-scene-state="empty">` 等，页面 CSS 可选用；
 *  - 覆盖层：匹配的 `<dialog data-vs-overlay>` 调 `showModal()`，其余已打开的回 `close()`。
 * 全部是运行时改动，**永不写页面文件**（INV-5）。
 * @param {Document} doc
 * @param {{ axes?: Record<string, string>, overlay?: string } | null | undefined} scene
 */
function uiApplySceneToDoc(doc, scene) {
  if (doc === null || doc === undefined || typeof doc.querySelectorAll !== 'function') return
  const root = doc.documentElement
  if (root !== null && root !== undefined) {
    for (const name of Array.from(root.attributes ?? [])) {
      const key = uiAsString(name.name)
      if (key.startsWith(UI_SCENE_ROOT_ATTR_PREFIX)) root.removeAttribute(key)
    }
    const attrs = uiSceneRootAttrsOf(scene)
    for (const key of Object.keys(attrs)) root.setAttribute(key, attrs[key])
  }
  for (const element of Array.from(doc.querySelectorAll('[data-vs-variant]'))) {
    if (uiSceneHiddenOf(element, scene)) element.setAttribute(UI_SCENE_HIDDEN_ATTR, '')
    else element.removeAttribute(UI_SCENE_HIDDEN_ATTR)
  }
  const overlay = uiAsString(scene?.overlay)
  for (const dialog of Array.from(doc.querySelectorAll('dialog[data-vs-overlay]'))) {
    const id = uiAsString(dialog.getAttribute('data-vs-overlay'))
    const shouldOpen = overlay !== '' && id === overlay
    const isOpen = dialog.open === true
    if (shouldOpen && !isOpen) {
      try {
        if (typeof dialog.showModal === 'function') dialog.showModal()
        else dialog.setAttribute('open', '')
      } catch {
        /* 老浏览器 / 已有 modal：降级成普通 open，不阻断页面 */
        try {
          dialog.setAttribute('open', '')
        } catch {
          /* 读不到 DOM 就当没这回事 */
        }
      }
    } else if (!shouldOpen && isOpen) {
      try {
        if (typeof dialog.close === 'function') dialog.close()
        else dialog.removeAttribute('open')
      } catch {
        /* 关闭失败不影响切换变体 */
      }
    }
  }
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
 *   interactive?: boolean, quickAnnotate?: boolean,
 *   navTitles?: Record<string, string>, onNavigate?: Function,
 *   scene?: { axes?: Record<string, string>, overlay?: string }, sceneKey?: string,
 *   sceneInfo?: Record<string, any>, onOpenOverlay?: Function, onCloseOverlay?: Function,
 * }} props
 *
 * 交互态（R-94）：点击不选中，只认页面里的 `data-vs-nav`（换页交给画布）；不画选中描边 / 占位框，
 * 也不画档位控件（宽度档在交互条上）。`<a href>` 一律拦截，其余原生控件放行。
 *
 * `layout !== 'stack'`（竖状）时忽略档位：按页面固有宽渲染 + 整页缩进可用区域，比例控件也不画。
 */
function UiPreview(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  /**
   * 运行时（R-98 / 提案 0097）：'annotate'（缺省，同源 + 剥脚本 + 元素树）或 'demo'（opaque + 跑脚本）。
   * 沉浸态（`immersive`）只改摆放：页面视口 = 舱尺寸，真 reflow，不内接比例、不整体缩放。
   */
  const runtime = uiRuntimeOf(source.runtime)
  const demo = runtime === UI_RUNTIME_DEMO
  const immersive = source.immersive === true || demo
  const previewHtml = uiPreviewHtmlOf(source.html, runtime)
  const selection = uiAsString(source.selection)
  const items = Array.isArray(source.items) ? source.items : []
  /** 页面比例（R-95）：声明值优先；没声明时用量测外框（旧口径）。两者都没有 = 还不画。 */
  const ratio = Number(source.ratio) > 0 ? Number(source.ratio) : 0
  const declaredRatio = Number(source.declaredRatio) > 0 ? Number(source.declaredRatio) : 0
  /** 用户拖出来的视口（null = 按声明 / 量测）；只存在内存，由画布按页面 id 记忆。沉浸态不认它（视口 = 舱）。 */
  const freeSize = immersive ? null : uiClampViewportSize(source.freeSize)
  const interactive = source.interactive === true
  /** 双击浮出标注框（R-96 / 提案 0095）：**只在 P 态**由画布打开；其它摆放双击只选中。 */
  const quickAnnotate = source.quickAnnotate === true
  const hoverEnabled = source.hoverEnabled === true
  /** 聚焦的 data-vs-id（空 = 不聚焦）；聚焦比例档只认 'fit' / 'actual'。 */
  const focus = uiAsString(source.focus)
  const focusZoom = source.focusZoom === 'actual' ? 'actual' : 'fit'
  const navTitles = uiIsObject(source.navTitles) ? source.navTitles : null
  /**
   * 当前场景（R-100）：变体轴值 + 覆盖层 id。由画布归一后传入；演示运行时一律不用（页面脚本自己管）。
   * 只改 iframe 运行时 DOM（隐藏属性 / 根属性 / showModal），不写页面文件。
   */
  const scene = uiIsObject(source.scene)
    ? { axes: uiIsObject(source.scene.axes) ? source.scene.axes : {}, overlay: uiAsString(source.scene.overlay) }
    : { axes: {}, overlay: '' }
  const sceneKey = uiAsString(source.sceneKey) !== '' ? uiAsString(source.sceneKey) : uiSceneKeyOf(scene)
  const frameRef = useRef(null)
  const probeRef = useRef(null)
  const boxRef = useRef(null)
  const dragRef = useRef(null)
  const [box, setBox] = useState({ width: 0, height: 0 })
  const [pageHeight, setPageHeight] = useState(0)
  /** 固有尺寸（量测用 iframe 报上来）：{ width, height, renderWidth, renderHeight } | null */
  const [metrics, setMetrics] = useState(null)
  /** 聚焦目标在页面坐标里的外框（可见帧里量；null = 还没量到 / 量不到）。 */
  const [focusRect, setFocusRect] = useState(null)
  /** 聚焦条占掉的高度（含 `UI_FOCUS.barGap`；0 = 没聚焦 / 还没量到）。 */
  const [barHeight, setBarHeight] = useState(0)
  /** P 态悬停提示：`{ left, top, rows }`（坐标相对预览舱）；null = 不显示。 */
  const [hover, setHover] = useState(null)
  const callbacksRef = useRef({
    onSelect: uiNoop, onTree: uiNoop, onInsert: uiNoop, onMeasure: uiNoop,
    onFocusLost: uiNoop, onNavigate: uiNoop, onFrame: uiNoop, onFreeSize: uiNoop, onQuickAnnotate: uiNoop,
    onOpenOverlay: uiNoop, onCloseOverlay: uiNoop,
  })
  callbacksRef.current = {
    onSelect: typeof source.onSelect === 'function' ? source.onSelect : uiNoop,
    onTree: typeof source.onTree === 'function' ? source.onTree : uiNoop,
    onInsert: typeof source.onInsert === 'function' ? source.onInsert : uiNoop,
    onMeasure: typeof source.onMeasure === 'function' ? source.onMeasure : uiNoop,
    onFocusLost: typeof source.onFocusLost === 'function' ? source.onFocusLost : uiNoop,
    onNavigate: typeof source.onNavigate === 'function' ? source.onNavigate : uiNoop,
    onFrame: typeof source.onFrame === 'function' ? source.onFrame : uiNoop,
    onFreeSize: typeof source.onFreeSize === 'function' ? source.onFreeSize : uiNoop,
    onQuickAnnotate: typeof source.onQuickAnnotate === 'function' ? source.onQuickAnnotate : uiNoop,
    onOpenOverlay: typeof source.onOpenOverlay === 'function' ? source.onOpenOverlay : uiNoop,
    onCloseOverlay: typeof source.onCloseOverlay === 'function' ? source.onCloseOverlay : uiNoop,
  }
  /** 监听器只随「页面载入」重挂，所以交互态 / 悬停开关用 ref 读（切换不重载 iframe）。 */
  const interactiveRef = useRef(false)
  interactiveRef.current = interactive
  const hoverEnabledRef = useRef(false)
  hoverEnabledRef.current = hoverEnabled
  const quickAnnotateRef = useRef(false)
  quickAnnotateRef.current = quickAnnotate
  const [ready, setReady] = useState(0)
  const [probeReady, setProbeReady] = useState(0)
  // 提示词逐字输入也会改 items：占位框只随「insert 条目的内容」重画，避免每次敲键都重排 iframe 装饰。
  const itemsRef = useRef(items)
  itemsRef.current = items
  const ghostKey = items
    .filter((item) => item.kind === UI_KIND_INSERT)
    .map((item) => item.id + ':' + item.parent + ':' + String(item.index) + ':' + item.component)
    .join('|')

  // 量预览舱（页面框的容纳区域）：ResizeObserver 可用时跟拖栏 / 浮窗一起变；不可用就只量一次。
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

  // 隐藏量测帧：只有「没声明比例」的页面才跑（声明页的形状已知，不用量）。
  // 固定 1280 视口量固有外框 → 再按固有宽/高量一次真实页高 → 交给画布判形状。
  useEffect(() => {
    // 演示运行时是 opaque 帧（读不到 contentDocument）：不量、不建树、不注入检查器视觉。
    if (demo) return undefined
    if (declaredRatio > 0) {
      setMetrics(null)
      callbacksRef.current.onMeasure(null)
      return undefined
    }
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
  }, [previewHtml, probeReady, declaredRatio])

  // 每次 iframe 载入（含 HTML 变了重新载入）都重新挂监听、重建元素树；顺带量整页高度。
  useEffect(() => {
    // 演示运行时读不到页面 DOM：不挂检查器监听、不建元素树（工具条在这一态不画，见 ui-canvas.js）。
    if (demo) return undefined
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
    /** 元素外框 → 预览舱坐标（悬停提示 / 浮动标注框都用这一套换算）。 */
    const paneSpotOf = (node) => {
      const rect = uiMeasureRect(node)
      const pane = boxRef.current
      const paneRect = pane !== null && pane !== undefined && typeof pane.getBoundingClientRect === 'function'
        ? pane.getBoundingClientRect()
        : null
      const frameRect = typeof frame.getBoundingClientRect === 'function' ? frame.getBoundingClientRect() : null
      if (rect === null || paneRect === null || frameRect === null) return null
      // iframe 在舞台上可能整体缩过（自由 / 量测页）：视觉 rect 是缩放后的，元素坐标要乘同一个比。
      const layoutWidth = Number(frame.offsetWidth) || 0
      const scale = layoutWidth > 0 && frameRect.width > 0 ? frameRect.width / layoutWidth : 1
      return {
        left: Math.round(frameRect.left - paneRect.left + rect.left * scale),
        top: Math.round(frameRect.top - paneRect.top + rect.top * scale),
        width: Math.round(rect.width * scale),
        height: Math.round(rect.height * scale),
      }
    }
    const onClick = (event) => {
      // 覆盖层遮罩（R-100）：点在 <dialog> 自身（不是内容里）且允许 scrim 时关闭；close 事件会同步回画布。
      const dialogNode = event?.target !== null && event?.target !== undefined && typeof event.target.closest === 'function'
        ? event.target.closest('dialog[data-vs-overlay]')
        : null
      if (dialogNode !== null && dialogNode === event.target && dialogNode.open === true) {
        const allowed = uiSceneDismissOf(dialogNode.getAttribute('data-vs-overlay-dismiss') ?? '')
        if (!allowed.includes('scrim')) return
        if (typeof event?.preventDefault === 'function') event.preventDefault()
        if (typeof event?.stopPropagation === 'function') event.stopPropagation()
        try {
          dialogNode.close()
        } catch {
          /* 老浏览器：没有 close 就当点空白 */
        }
        return
      }
      // 交互态（R-94）：覆盖层触发优先于跳转；其余只认 data-vs-nav，链接一律拦（不跳出预览 / 不联网）。
      if (interactiveRef.current === true) {
        const opensNode = closestOf('[data-vs-opens]')
        if (opensNode !== null) {
          if (typeof event?.preventDefault === 'function') event.preventDefault()
          if (typeof event?.stopPropagation === 'function') event.stopPropagation()
          callbacksRef.current.onOpenOverlay(opensNode.getAttribute('data-vs-opens') ?? '')
          return
        }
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
    // 双击页面元素：就地浮出标注输入框。**只在 P 态**（R-96 / 提案 0095）：
    // 其它摆放的「标注」面板常驻，浮层只会盖住画面；不浮出时仍按单击选中（手势不退化）。
    const onDoubleClick = (event) => {
      if (interactiveRef.current === true) return
      const target = closestOf('[data-vs-id]')
      if (target === null) return
      if (typeof event?.preventDefault === 'function') event.preventDefault()
      if (quickAnnotateRef.current !== true) return
      const spot = paneSpotOf(target)
      callbacksRef.current.onQuickAnnotate(target.getAttribute('data-vs-id') ?? '', spot === null ? null : {
        left: Math.min(spot.left, Math.max(0, box.width - 260)),
        top: spot.top + 8,
      })
    }
    // P 态悬停：临时显示这个元素已有的标注（只读；不写任何文件）。
    const onMouseOver = (event) => {
      if (hoverEnabledRef.current !== true) return
      const target = closestOf('[data-vs-id]')
      if (target === null) {
        setHover(null)
        return
      }
      const id = target.getAttribute('data-vs-id') ?? ''
      const rows = itemsRef.current
        .filter((item) => item.kind === UI_KIND_PROMPT && item.target === id)
        .map((item) => ({ id: item.id, text: uiAsString(item.prompt), status: item.status }))
      const spot = paneSpotOf(target)
      if (rows.length === 0 || spot === null) {
        setHover(null)
        return
      }
      setHover({
        left: Math.min(Math.max(0, spot.left + spot.width / 2), Math.max(0, box.width - 240)),
        top: spot.top + spot.height + 6,
        rows: rows.slice(0, 3),
        total: rows.length,
      })
    }
    const onMouseLeave = () => setHover(null)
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
    doc.addEventListener('dblclick', onDoubleClick, true)
    doc.addEventListener('mouseover', onMouseOver, true)
    doc.addEventListener('mouseleave', onMouseLeave, true)
    doc.addEventListener('dragover', onDragOver, true)
    doc.addEventListener('drop', onDrop, true)
    // 覆盖层关闭（R-100）：Esc / 点遮罩 / 关闭按钮都走原生 <dialog>，这里只把状态同步回画布。
    // 画布按「关的是不是当前打开的那一层」判断，切换覆盖层时的被动 close 不会把新的一层关掉。
    const overlayDialogs = typeof doc.querySelectorAll === 'function'
      ? Array.from(doc.querySelectorAll('dialog[data-vs-overlay]'))
      : []
    const onDialogClose = (event) => {
      const dialog = event?.currentTarget ?? null
      if (dialog === null) return
      callbacksRef.current.onCloseOverlay(dialog.getAttribute('data-vs-overlay') ?? '')
    }
    const onDialogCancel = (event) => {
      const dialog = event?.currentTarget ?? null
      const allowed = uiSceneDismissOf(dialog === null ? '' : (dialog.getAttribute('data-vs-overlay-dismiss') ?? ''))
      if (!allowed.includes('esc') && typeof event?.preventDefault === 'function') event.preventDefault()
    }
    for (const dialog of overlayDialogs) {
      dialog.addEventListener('close', onDialogClose)
      dialog.addEventListener('cancel', onDialogCancel)
    }
    const built = uiBuildPageTree({ body: doc.body }, { scene })
    callbacksRef.current.onTree(built.rows, built.ids)

    // 整页高度：聚焦裁剪要用（页面内容变高 / 变矮都跟着重测）。
    const measurePage = () => {
      const height = uiMeasurePageHeight(doc)
      // 容差 8px：压住 `100vh` 页面在「尺寸回写」之间的小幅来回。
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
      doc.removeEventListener('dblclick', onDoubleClick, true)
      doc.removeEventListener('mouseover', onMouseOver, true)
      doc.removeEventListener('mouseleave', onMouseLeave, true)
      doc.removeEventListener('dragover', onDragOver, true)
      doc.removeEventListener('drop', onDrop, true)
      for (const dialog of overlayDialogs) {
        dialog.removeEventListener('close', onDialogClose)
        dialog.removeEventListener('cancel', onDialogCancel)
      }
      if (observer !== null) {
        try {
          observer.disconnect()
        } catch {
          /* 清理失败不影响画布 */
        }
      }
    }
  }, [previewHtml, ready, box.width])

  // 场景切换（R-100 / 提案 0099）：改运行时 DOM（隐藏不匹配变体 / 根属性 / showModal）+ 重建当前场景的元素树。
  // 不重载 iframe（页面滚动与量测都保留）；场景键不变时（选中 / 旁注变化）不重跑。
  useEffect(() => {
    if (demo) return
    const frame = frameRef.current
    if (frame === null || frame === undefined) return
    let doc = null
    try {
      doc = frame.contentDocument
    } catch {
      doc = null
    }
    if (doc === null || doc === undefined || typeof doc.querySelectorAll !== 'function') return
    uiApplySceneToDoc(doc, scene)
    const built = uiBuildPageTree({ body: doc.body }, { scene })
    callbacksRef.current.onTree(built.rows, built.ids)
    const height = uiMeasurePageHeight(doc)
    if (height > 0) setPageHeight((current) => (Math.abs(current - height) >= 8 ? height : current))
  }, [previewHtml, ready, sceneKey])

  // 选中 / 占位变化只改 iframe 运行时 DOM（不重载页面、不写文件）。
  useEffect(() => {
    if (demo) return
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
    const height = uiMeasurePageHeight(doc)
    if (height > 0) setPageHeight((current) => (Math.abs(current - height) >= 8 ? height : current))
  }, [ready, selection, ghostKey, interactive])

  // 交互态给页面里的跳转元素挂目标提示（手型 / 悬停描边 / 目标标题 / 缺失态）；
  // 退出时按保存的原 title 还原。只改 iframe 运行时 DOM，不写文件。
  const navKey = navTitles === null
    ? ''
    : Object.keys(navTitles).sort().map((id) => id + '=' + uiAsString(navTitles[id])).join('|')
  useEffect(() => {
    if (demo) return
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

  // 聚焦条占高：条子在流里，窄栏里它会折成两行，所以高度**量**而不是写死。
  useEffect(() => {
    const node = boxRef.current
    const bar = focus !== '' && node !== null && node !== undefined && typeof node.querySelector === 'function'
      ? node.querySelector('[data-vibe-ui-focus-bar]')
      : null
    const next = bar === null ? 0 : Math.round(uiMeasureBox(bar).height) + UI_FOCUS.barGap
    setBarHeight((current) => (current === next ? current : next))
  }, [focus, box.width, box.height])

  // 聚焦量测（提案 0069 / R-73）：在**可见帧**里量目标元素的外框，供裁剪窗口换算。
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

  // 悬停提示只在 P 态有意义：切走（tab / 摆放 / 交互态）就收起，免得停在画面上。
  useEffect(() => {
    if (hoverEnabled !== true) setHover(null)
  }, [hoverEnabled])

  // 自由尺寸（R-95）：拖右 / 下 / 角改视口像素；拖动中铺遮罩，松手才恢复选中。
  useEffect(() => {
    if (typeof window === 'undefined' || window === null || typeof window.addEventListener !== 'function') return undefined
    const onMove = (event) => {
      const drag = dragRef.current
      if (drag === null) return
      const scale = drag.scale > 0 ? drag.scale : 1
      const dx = (Number(event.clientX) - drag.startX) / scale
      const dy = (Number(event.clientY) - drag.startY) / scale
      const width = drag.edge === 'b' ? drag.width : Math.round(drag.width + dx)
      const height = drag.edge === 'r' ? drag.height : Math.round(drag.height + dy)
      if (Math.abs(width - drag.lastWidth) < 2 && Math.abs(height - drag.lastHeight) < 2) return
      drag.lastWidth = width
      drag.lastHeight = height
      callbacksRef.current.onFreeSize({ width, height })
    }
    const stop = () => {
      dragRef.current = null
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
    }
  }, [])

  const canFrame = typeof document !== 'undefined' && document !== null && typeof document.createElement === 'function'
  if (!canFrame) return h('div', { className: 'vibe-ui-no-preview', 'data-vibe-ui-no-preview': '' }, UI_TEXT.noPreview)

  // 视口像素：自由尺寸优先，其次声明页（比例已定，宽高由框算），最后量测外框。
  const viewportWidth = freeSize !== null
    ? freeSize.width
    : declaredRatio > 0 ? 0 : (metrics !== null ? metrics.width : 0)
  const viewportHeight = freeSize !== null
    ? freeSize.height
    : declaredRatio > 0 ? 0 : (metrics !== null ? metrics.renderHeight : 0)
  const frame = uiFrameOf({
    // 沉浸 / 演示：视口 = 舱（fill），声明比例与自由尺寸都不参与（提案 0097 §4 口径 1）。
    mode: immersive ? 'fill' : freeSize !== null ? 'free' : (declaredRatio > 0 ? 'declared' : 'measured'),
    ratio,
    boxWidth: box.width,
    boxHeight: box.height,
    viewportWidth,
    viewportHeight,
  })
  const measured = frame.width > 0 && frame.height > 0
  // 先把页面框报给画布（页态头的视口读数用），再画舞台；报完不触发本组件的重渲染。
  useEffect(() => {
    callbacksRef.current.onFrame(measured
      ? { width: frame.width, height: frame.height, scale: frame.scale }
      : null)
  }, [measured, frame.width, frame.height, frame.scale])

  const renderWidth = immersive
    ? frame.width
    : freeSize !== null
      ? freeSize.width
      : declaredRatio > 0 ? frame.width : (metrics !== null ? metrics.width : 0)
  const focusLayout = focus !== '' && focusRect !== null && pageHeight > 0 && renderWidth > 0
    ? uiFocusStageOf({
      focusBox: focusRect,
      paneWidth: box.width,
      // 舱高扣掉聚焦条的占高：条子进流后舞台只剩它下面的空间（v0.57.1）。
      paneHeight: Math.max(0, box.height - barHeight),
      mode: focusZoom,
    })
    : null
  const focusActive = focusLayout !== null && focusLayout.clipped === true
  const focusRatio = focusActive ? focusLayout.scale : 0
  const stageWidth = focusActive ? focusLayout.width : (measured ? frame.width : 0)
  const stageHeight = focusActive ? pageHeight : (measured ? frame.height : 0)
  const stageScale = focusActive ? focusLayout.scale : frame.scale
  const centerStyle = focusActive
    ? { width: String(focusLayout.scaledWidth) + 'px', height: String(focusLayout.scaledHeight) + 'px' }
    : measured
      ? { width: String(frame.scaledWidth) + 'px', height: String(frame.scaledHeight) + 'px' }
      : { width: '100%', height: '100%' }
  const stageStyle = {
    width: stageWidth > 0 ? String(stageWidth) + 'px' : '100%',
    height: stageHeight > 0 ? String(stageHeight) + 'px' : '100%',
  }
  if (stageWidth > 0 && Math.abs(stageScale - 1) > 0.001) {
    stageStyle.transform = 'scale(' + String(stageScale) + ')'
    stageStyle.transformOrigin = 'top left'
  }
  // 沉浸态不拖尺寸（视口就是舱），演示态同理：拖柄只在四态摆放的自由尺寸页出现。
  const canResize = interactive !== true && demo !== true && immersive !== true && focus === '' && measured && stageWidth > 0
  const resizeHandles = !canResize ? null : ['r', 'b', 'c'].map((edge) => h('span', {
    key: 'grip-' + edge,
    className: 'vibe-ui-grip',
    'data-vibe-ui-grip': edge,
    title: UI_TEXT.freeSize.handleTitle,
    onPointerDown: (event) => {
      if (typeof event?.preventDefault === 'function') event.preventDefault()
      if (typeof event?.stopPropagation === 'function') event.stopPropagation()
      const scale = (focusActive ? 1 : frame.scale) > 0 ? (focusActive ? 1 : frame.scale) : 1
      dragRef.current = {
        edge,
        startX: Number(event.clientX) || 0,
        startY: Number(event.clientY) || 0,
        width: renderWidth > 0 ? renderWidth : frame.width,
        height: focusActive ? pageHeight : frame.height,
        lastWidth: renderWidth,
        lastHeight: frame.height,
        scale,
      }
    },
  }))
  return h('div', {
    className: 'vibe-ui-preview',
    'data-vibe-ui-preview': '',
    'data-vibe-ui-preview-layout': measured ? 'frame' : 'scroll',
    'data-vibe-ui-free': freeSize === null ? 'false' : 'true',
    'data-vibe-ui-focusing': focus !== '' ? 'true' : 'false',
    'data-vibe-ui-interactive': interactive === true ? 'true' : 'false',
    // 双运行时出口（R-98）：探针与样式块都按它分流（demo 不画检查器视觉）。
    'data-vibe-ui-runtime': runtime,
    'data-vibe-ui-immersive': immersive ? 'true' : 'false',
    // 双击浮出是否可用（R-96）：画布只在 P 态打开；这个属性也给探针一个可断言的出口。
    'data-vibe-ui-quick-annotate': quickAnnotate ? 'true' : 'false',
    'data-vibe-ui-dragging': 'false',
    ref: boxRef,
  },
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
    // 量测帧：只为「没声明比例」的页面而存在（声明页 / 演示态连挂都不挂，省一次渲染）。
    demo || declaredRatio > 0
      ? null
      : h('iframe', {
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
    h('div', { className: 'vibe-ui-zoom-center', 'data-vibe-ui-frame': '', style: centerStyle },
      h('div', { className: 'vibe-ui-zoom-stage', 'data-vibe-ui-zoom-stage': '', 'data-scaled': stageScale < 0.999 ? 'true' : 'false', style: stageStyle },
        h('iframe', {
          ref: frameRef,
          className: 'vibe-ui-frame',
          title: '页面预览',
          // 安全边界（R-98）：同一份 HTML 两种沙箱，绝不叠加 allow-scripts + allow-same-origin。
          sandbox: uiPreviewSandboxOf(runtime),
          srcDoc: previewHtml,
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
      resizeHandles,
    ),
    // P 态悬停提示：这个元素已有的标注（只读；位置按元素外框换算到预览舱坐标）。
    hover === null
      ? null
      : h('div', {
        className: 'vibe-ui-hover-tip',
        'data-vibe-ui-hover-tip': '',
        title: UI_TEXT.hover.title,
        style: { left: String(hover.left) + 'px', top: String(hover.top) + 'px' },
      },
      h('strong', null, UI_TEXT.hover.title),
      hover.rows.map((row) => h('p', { key: 'hover-' + row.id }, row.text === '' ? '（空提示词）' : row.text)),
      hover.total > hover.rows.length ? h('span', null, '还有 ' + String(hover.total - hover.rows.length) + ' 条…') : null,
      ),
  )
}

