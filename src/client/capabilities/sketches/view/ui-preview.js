/**
 * dsh-vibe-studio — client View：只读 iframe 预览（R-59 / 提案 0055）
 *
 * 预览 = 真实浏览器渲染 AI 写的 HTML/CSS：`srcdoc` + `sandbox="allow-same-origin"`（**不给 allow-scripts**）。
 * 同源是为了让父页面能遍历 `contentDocument` 出元素树、点选 / 高亮 / 画占位；脚本被 CSP 与 sandbox 双重禁掉。
 * 所有检查器视觉（选中描边 / 占位虚线框）都注入到 iframe 运行时，**不写回页面文件**。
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

/**
 * 只读预览框：加载后解析元素树回传、拦截点击做选中、接收组件库拖放。
 * @param {{ html: string, selection: string, items: Array, onSelect?: Function, onTree?: Function, onInsert?: Function }} props
 */
function UiPreview(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const previewHtml = uiPreviewHtmlOf(source.html)
  const selection = uiAsString(source.selection)
  const items = Array.isArray(source.items) ? source.items : []
  const frameRef = useRef(null)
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

  // 每次 iframe 载入（含 HTML 变了重新载入）都重新挂监听、重建元素树。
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
    return () => {
      doc.removeEventListener('click', onClick, true)
      doc.removeEventListener('dragover', onDragOver, true)
      doc.removeEventListener('drop', onDrop, true)
    }
  }, [previewHtml, ready])

  // 选中 / 占位变化只改 iframe 运行时 DOM（不重载页面、不写文件）。
  useEffect(() => {
    const frame = frameRef.current
    if (frame === null || frame === undefined) return
    const doc = frame.contentDocument
    if (doc === null || doc === undefined) return
    uiApplyPreviewDecorations(doc, selection, itemsRef.current)
  }, [ready, selection, ghostKey])

  const canFrame = typeof document !== 'undefined' && document !== null && typeof document.createElement === 'function'
  if (!canFrame) return h('div', { className: 'vibe-ui-no-preview', 'data-vibe-ui-no-preview': '' }, UI_TEXT.noPreview)
  return h('div', { className: 'vibe-ui-preview', 'data-vibe-ui-preview': '' },
    h('iframe', {
      ref: frameRef,
      className: 'vibe-ui-frame',
      title: '页面预览',
      sandbox: 'allow-same-origin',
      srcDoc: previewHtml,
      onLoad: () => setReady((value) => value + 1),
    }),
  )
}
