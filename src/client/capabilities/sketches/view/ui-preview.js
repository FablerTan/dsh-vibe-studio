/**
 * dsh-vibe-studio — client View：只读 iframe 预览（R-59 / 提案 0055；R-61 / 提案 0057 加缩放舞台）
 *
 * 预览 = 真实浏览器渲染 AI 写的 HTML/CSS：`srcdoc` + `sandbox="allow-same-origin"`（**不给 allow-scripts**）。
 * 同源是为了让父页面能遍历 `contentDocument` 出元素树、点选 / 高亮 / 画占位；脚本被 CSP 与 sandbox 双重禁掉。
 * 所有检查器视觉（选中描边 / 占位虚线框）都注入到 iframe 运行时，**不写回页面文件**。
 *
 * 右栏窄（360~500px）时按栏宽渲染会把页面压成窄断点、纵向也只能看到一角，所以预览有「比例」维度：
 * iframe 按**档位宽度**布局（'fit' = 跟舱同宽 / 1280 / 1440），再整体 `transform: scale()` 缩进预览舱；
 * 「整页」档额外把实测页面高度也缩进来（一眼看全）。换算是纯函数 `uiPreviewLayoutOf`（use-ui-canvas.js），
 * 本文件只负责量尺寸、画舞台、接控件；缩放不改任何标注数据。
 */

/** 注入 iframe 的检查器样式（只影响预览，不影响真源）。 */
const UI_PREVIEW_CSS = `
[data-vs-selected] {
  outline: 2px solid #4c8dff !important;
  outline-offset: -2px !important;
  cursor: default !important;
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
 * 只读预览框：加载后解析元素树回传、拦截点击做选中、接收组件库拖放；按比例档缩放整页。
 * @param {{
 *   html: string, selection: string, items: Array,
 *   zoom?: { width?: string|number, page?: boolean }, onZoom?: Function,
 *   onSelect?: Function, onTree?: Function, onInsert?: Function,
 * }} props
 */
function UiPreview(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const previewHtml = uiPreviewHtmlOf(source.html)
  const selection = uiAsString(source.selection)
  const items = Array.isArray(source.items) ? source.items : []
  const zoom = uiZoomOf(source.zoom)
  const frameRef = useRef(null)
  const boxRef = useRef(null)
  const [box, setBox] = useState({ width: 0, height: 0 })
  const [pageHeight, setPageHeight] = useState(0)
  const callbacksRef = useRef({ onSelect: uiNoop, onTree: uiNoop, onInsert: uiNoop })
  callbacksRef.current = {
    onSelect: typeof source.onSelect === 'function' ? source.onSelect : uiNoop,
    onTree: typeof source.onTree === 'function' ? source.onTree : uiNoop,
    onInsert: typeof source.onInsert === 'function' ? source.onInsert : uiNoop,
  }
  const [ready, setReady] = useState(0)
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
    const onClick = (event) => {
      const target = event !== null && event !== undefined && typeof event.target?.closest === 'function'
        ? event.target.closest('[data-vs-id]')
        : null
      if (typeof event?.preventDefault === 'function') event.preventDefault()
      if (target !== null) callbacksRef.current.onSelect(target.getAttribute('data-vs-id') ?? '')
    }
    const onDragOver = (event) => {
      if (typeof event?.preventDefault === 'function') event.preventDefault()
      if (event?.dataTransfer !== null && event?.dataTransfer !== undefined) event.dataTransfer.dropEffect = 'copy'
    }
    const onDrop = (event) => {
      if (typeof event?.preventDefault === 'function') event.preventDefault()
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
    uiApplyPreviewDecorations(doc, selection, itemsRef.current)
    // 占位插入 / 移除会改页面高度：整页档跟着重测。
    const height = uiMeasurePageHeight(doc)
    if (height > 0) setPageHeight((current) => (Math.abs(current - height) >= 8 ? height : current))
  }, [ready, selection, ghostKey])

  const canFrame = typeof document !== 'undefined' && document !== null && typeof document.createElement === 'function'
  if (!canFrame) return h('div', { className: 'vibe-ui-no-preview', 'data-vibe-ui-no-preview': '' }, UI_TEXT.noPreview)

  const layout = uiPreviewLayoutOf({ zoom, boxWidth: box.width, boxHeight: box.height, pageHeight })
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
  return h('div', { className: 'vibe-ui-preview', 'data-vibe-ui-preview': '', 'data-zoom': String(zoom.width), 'data-zoom-page': zoom.page === true ? 'true' : 'false', ref: boxRef },
    h(UiZoomToolbar, { zoom, onZoom: source.onZoom }),
    h('div', { className: 'vibe-ui-zoom-center', 'data-vibe-ui-zoom': String(zoom.width), style: centerStyle },
      h('div', { className: 'vibe-ui-zoom-stage', 'data-vibe-ui-zoom-stage': '', 'data-scaled': layout.scaled ? 'true' : 'false', style: stageStyle },
        h('iframe', {
          ref: frameRef,
          className: 'vibe-ui-frame',
          title: '页面预览',
          sandbox: 'allow-same-origin',
          srcDoc: previewHtml,
          onLoad: () => setReady((value) => value + 1),
        }),
      ),
    ),
  )
}
