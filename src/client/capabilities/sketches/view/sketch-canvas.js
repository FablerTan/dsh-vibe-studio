/**
 * dsh-vibe-studio — sketches 能力 View：投影画布（编辑 / 预览两态）
 *
 * 职责（提案 0037 §8.1 / §8.2）：
 * - 把文档里的「意图字段」投影成画布：六型画面外壳 + type/variant → 视觉脸 + 子元素按 layout 排布；
 *   像素只来自 model/projection.js（`sketchSelfSizeStyle` / `sketchStackStyle` / `sketchScreenWidth`），
 *   本文件不往文档里写任何坐标；
 * - 编辑态：点选（`editor.selectElement`）、拖拽（只产 `moveNode` / `insertNode` 意图）、
 *   右边缘尺寸手柄（松手按 SKETCH_SIZE_RATIO 吸附 → `editor.setSizing`，落单值档位）；
 * - 预览态：按 `editor.layers` 渲染层栈（底图 + overlay），点遮罩 = `trimLayers`，
 *   点带 click/submit 动作的最近祖先 = `runPreviewAction`；弹层按 anchor 元素实测矩形 + placement 定位。
 *
 * 纪律：
 * - 顶层不碰 document / window（探针在 Node 里加载）；DOM 只在事件处理 / effect / ref 里，
 *   且都做 `typeof document === 'undefined'` 早退；
 * - 拖拽期间给画布根加 `data-sketch-drag="1"`（样式块里对该子树 user-select:none !important），
 *   并在 pointerdown / pointermove 的拖动路径上 preventDefault；松手 / 卸载 / 切预览时清掉；
 * - 拖动 DOM 时不重排 DOM（只画 ghost + 插入线），松手才 commit 意图。
 */

/**
 * 结构迁移批次 3 起本文件只留 `SketchCanvas` 组件；纯函数部分按职责拆到同目录四份：
 *   `sketch-canvas-context.js`（上下文 / 几何 / 选择 / 行数据）· `sketch-canvas-faces.js`（元素内容脸）·
 *   `sketch-canvas-screens.js`（窗栏 / 画面外壳 / 弹层）· `sketch-canvas-drag.js`（拖拽与放置）。
 * 拆分前后行为逐字节一致（client 探针 221 项不动）。
 */

/** 投影画布：编辑态画当前屏，预览态画层栈；拖拽 / 缩放 / 弹层锚定都在这里。 */
function SketchCanvas(props) {
  const editor = sketchSafeEditor(props.editor)
  const ownDragRef = useRef(null)
  const dragRef = props.dragRef !== null && props.dragRef !== undefined ? props.dragRef : ownDragRef
  const canvasRef = useRef(null)
  const worldRef = useRef(null)
  const ctxRef = useRef(null)
  const uiRef = useRef(null)
  const [ghost, setGhost] = useState(null)
  const [dropRect, setDropRect] = useState(null)
  const [dragHint, setDragHint] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [resizeState, setResizeState] = useState(null)
  // 画布可用宽度（R-50 / 提案 0045）：量到之前一律 0 = 不缩放（首帧 / 旧宿主 / 探针都走这条降级）
  const [canvasWidth, setCanvasWidth] = useState(0)

  const mode = editor.mode
  const doc = editor.document
  const layers = editor.layers
  const selection = editor.selection
  const selectedPath = selection === null ? '' : asString(selection.screenId) + '/' + asString(selection.elId)

  ctxRef.current = { editor, canvasRef, worldRef }
  uiRef.current = { setGhost, setDropRect, setDragHint, setDragging, setResizeState }

  const marks = useMemo(
    () => sketchIssueMarksOf(doc, editor.issues),
    [doc, editor.issues.errors, editor.issues.warnings],
  )

  // 量画布宽度（首帧 + 尺寸变化）：缺 DOM / 缺 ResizeObserver 时保持 0，行为与改动前一致。
  sketchLayoutEffect(() => {
    const node = canvasRef.current
    if (typeof document === 'undefined' || node === null || node === undefined) return undefined
    if (typeof node.getBoundingClientRect !== 'function') return undefined
    const measure = () => {
      const width = typeof node.clientWidth === 'number' ? node.clientWidth : 0
      if (width > 0) setCanvasWidth(width)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  // 适配缩放（R-50）：按「当前画面」的设计宽度算 —— 画布窄就整体缩小，够宽就保持 1:1。
  const fitScreen = mode === SKETCH_MODE_PREVIEW
    ? (doc === null ? null : sketchScreenOf(doc, layers.length > 0 ? layers[0] : editor.screenId))
    : sketchActiveScreenOf(editor)
  const fit = sketchCanvasFit(canvasWidth, fitScreen === null || fitScreen === undefined ? 0 : sketchScreenWidth(fitScreen))

  // window 级 pointer 监听只在挂载时装一次；内部一律读 ctxRef / dragRef，避免闭包过期。
  useEffect(() => {
    if (typeof window === 'undefined' || window === null || typeof window.addEventListener !== 'function') return undefined
    const onMove = (event) => {
      if (ctxRef.current === null || uiRef.current === null) return
      sketchPointerMove(ctxRef.current, dragRef, event, uiRef.current)
    }
    const onUp = () => {
      if (ctxRef.current === null || uiRef.current === null) return
      sketchPointerUp(ctxRef.current, dragRef, uiRef.current)
    }
    const onCancel = () => {
      dragRef.current = null
      if (uiRef.current === null) return
      uiRef.current.setGhost(null)
      uiRef.current.setDropRect(null)
      uiRef.current.setDragHint(null)
      uiRef.current.setDragging(false)
      uiRef.current.setResizeState(null)
    }
    window.addEventListener('pointermove', onMove, { passive: false })
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      dragRef.current = null
      const node = canvasRef.current
      if (node !== null && node !== undefined && typeof node.removeAttribute === 'function') node.removeAttribute('data-sketch-drag')
    }
  }, [dragRef])

  // 切预览 / 换屏时清掉拖拽会话（拖动中的属性由 dragging 状态与上面的 cleanup 兜住）
  useEffect(() => {
    dragRef.current = null
    setGhost(null)
    setDropRect(null)
    setDragHint(null)
    setDragging(false)
    setResizeState(null)
  }, [mode, editor.screenId, dragRef])

  /** 尺寸手柄按下：记录起始宽 / 父容器宽，拖动中只改 DOM 宽度，松手才 setSize。 */
  const onHandlePointerDown = (event, path) => {
    const at = sketchPathOf(path)
    if (at === null) return
    if (event !== null && event !== undefined && typeof event === 'object') {
      if (typeof event.preventDefault === 'function') event.preventDefault()
      if (typeof event.stopPropagation === 'function') event.stopPropagation()
    }
    const handle = event !== null && event !== undefined ? event.currentTarget : null
    const wrapper = handle !== null && handle !== undefined ? handle.parentElement : null
    const container = wrapper !== null && wrapper !== undefined ? wrapper.parentElement : null
    const startW = wrapper !== null && wrapper !== undefined && typeof wrapper.getBoundingClientRect === 'function' ? wrapper.getBoundingClientRect().width : 0
    const parentW = container !== null && container !== undefined && typeof container.getBoundingClientRect === 'function' ? container.getBoundingClientRect().width : 0
    // 画布缩放（R-50）：拖动中的宽度是视觉 px，写进 DOM 前要换成布局 px（未缩放时 = 1）
    const layoutScale = sketchLayoutScaleOf(wrapper, wrapper !== null && wrapper !== undefined && typeof wrapper.getBoundingClientRect === 'function' ? wrapper.getBoundingClientRect() : null)
    dragRef.current = {
      kind: 'resize',
      screenId: at.screenId,
      elId: at.elId,
      x: typeof event.clientX === 'number' ? event.clientX : 0,
      startW,
      parentW,
      layoutScale,
      width: startW,
      node: wrapper,
    }
  }

  /** 编辑态按下：选中元素 + 记一个「可能变成拖动」的会话（超过阈值才算拖动）。 */
  const onPointerDown = (event) => {
    const current = ctxRef.current !== null && ctxRef.current !== undefined ? ctxRef.current.editor : editor
    if (current.mode !== SKETCH_MODE_EDIT) return
    if (event === null || event === undefined || typeof event !== 'object') return
    if (typeof event.button === 'number' && event.button !== 0) return
    const target = event.target
    const node = target !== null && target !== undefined && typeof target.closest === 'function' ? target.closest('[data-vibe-sk-path]') : null
    if (node === null || node === undefined) {
      current.selectElement('', '')
      return
    }
    if (typeof event.preventDefault === 'function') event.preventDefault()
    const at = sketchPathOf(node.getAttribute('data-vibe-sk-path'))
    if (at === null) return
    current.selectElement(at.screenId, at.elId)
    dragRef.current = {
      kind: 'move',
      screenId: at.screenId,
      elId: at.elId,
      x: typeof event.clientX === 'number' ? event.clientX : 0,
      y: typeof event.clientY === 'number' ? event.clientY : 0,
      moved: false,
    }
  }

  /** 预览态点击：点最近的带 click / submit 动作的祖先元素 → runPreviewAction。 */
  const onClick = (event) => {
    const current = ctxRef.current !== null && ctxRef.current !== undefined ? ctxRef.current.editor : editor
    if (current.mode !== SKETCH_MODE_PREVIEW) return
    if (event === null || event === undefined || typeof event !== 'object') return
    const target = event.target
    if (target === null || target === undefined || typeof target.closest !== 'function') return
    let node = target.closest('[data-vibe-sk-path]')
    while (node !== null && node !== undefined) {
      const at = sketchPathOf(node.getAttribute('data-vibe-sk-path'))
      let el = null
      if (at !== null) {
        const screen = sketchScreenOf(current.document, at.screenId)
        if (screen !== null && screen.root) el = findElementById(screen.root, at.elId)
      }
      if (el !== null && Array.isArray(el.actions)) {
        const action = el.actions.find((entry) => isSketchObject(entry) && (entry.trigger === 'click' || entry.trigger === 'submit'))
        if (action !== undefined && action !== null) {
          if (typeof event.preventDefault === 'function') event.preventDefault()
          if (typeof event.stopPropagation === 'function') event.stopPropagation()
          current.runPreviewAction(action, at.screenId)
          return
        }
      }
      node = node.parentElement !== null && node.parentElement !== undefined && typeof node.parentElement.closest === 'function'
        ? node.parentElement.closest('[data-vibe-sk-path]')
        : null
    }
  }

  const renderCtx = {
    mode,
    doc,
    marks,
    slotOverrides: editor.slotOverrides !== null && editor.slotOverrides !== undefined && typeof editor.slotOverrides === 'object' ? editor.slotOverrides : {},
    selectedPath,
    resizePath: resizeState === null || resizeState === undefined ? '' : resizeState.path,
    resizeWidth: resizeState === null || resizeState === undefined ? 0 : resizeState.width,
    onHandlePointerDown,
    worldRef,
    editor,
    onSelect: (path) => {
      const at = sketchPathOf(path)
      if (at !== null) editor.selectElement(at.screenId, at.elId)
    },
    onPreviewAction: (action, screenId) => editor.runPreviewAction(action, screenId),
    onBackdrop: () => editor.trimLayers(editor.layers.length - 1),
  }

  const worldChildren = []
  if (doc === null) {
    worldChildren.push(h('div', { key: 'no-doc', className: 'vibe-sk-canvas-empty' }, '没有打开任何草图：回到清单里选一份，或新建 / 导入 JSON。'))
  } else if (mode === SKETCH_MODE_PREVIEW) {
    const baseId = layers.length > 0 ? layers[0] : editor.screenId
    const base = sketchScreenOf(doc, baseId)
    if (base === null) {
      worldChildren.push(h('div', { key: 'no-base', className: 'vibe-sk-canvas-empty' }, '预览层栈里的画面不存在：切回编辑模式重新选一屏。'))
    } else {
      if (base.type === 'popover' && !sketchAnchorExists(doc, base.anchor)) {
        worldChildren.push(h('div', { key: 'anchor-ghost', className: 'vibe-sk-anchor-ghost' }, 'anchor = ' + (asString(base.anchor) || '（未声明）')))
      }
      worldChildren.push(h(Fragment, { key: 'base' }, sketchScreenVNode(renderCtx, base)))
      for (let index = 1; index < layers.length; index += 1) {
        const screen = sketchScreenOf(doc, layers[index])
        if (screen === null) continue
        worldChildren.push(sketchOverlayVNode(renderCtx, screen, index === layers.length - 1))
      }
    }
  } else {
    const activeScreen = sketchActiveScreenOf(editor)
    if (activeScreen === null) {
      worldChildren.push(h('div', { key: 'no-screen', className: 'vibe-sk-canvas-empty' }, '（没有当前画面：在左栏画面列表里选一个）'))
    } else if (activeScreen.type !== 'state' && !activeScreen.root) {
      worldChildren.push(h('div', { key: 'bad-screen', className: 'vibe-sk-canvas-empty' }, '这屏没有 root（元素树根）：修 JSON 或删掉重建。'))
    } else {
      worldChildren.push(h(Fragment, { key: 'screen' }, sketchScreenVNode(renderCtx, activeScreen)))
    }
  }

  if (dropRect !== null && dropRect !== undefined) {
    worldChildren.push(h('div', {
      key: 'drop-line',
      className: 'vibe-sk-drop',
      'data-vibe-sk-drop': '',
      style: {
        left: String(Math.round(dropRect.left)) + 'px',
        top: String(Math.round(dropRect.top)) + 'px',
        width: String(Math.max(2, Math.round(dropRect.width))) + 'px',
        height: String(Math.max(2, Math.round(dropRect.height))) + 'px',
      },
    }))
  }

  const canvasProps = {
    className: 'vibe-sk-canvas',
    'data-vibe-sk-canvas': '',
    'data-mode': mode,
    ref: canvasRef,
    onPointerDown,
    onClick,
  }
  if (dragging) canvasProps['data-sketch-drag'] = '1'

  const overlay = []
  if (ghost !== null && ghost !== undefined) {
    overlay.push(h('div', {
      key: 'ghost',
      className: 'vibe-sk-ghost',
      'data-vibe-sk-ghost': '',
      style: { left: String(Math.round(ghost.x)) + 'px', top: String(Math.round(ghost.y)) + 'px' },
    }, ghost.text))
  }
  if (dragHint !== null && dragHint !== undefined) {
    overlay.push(h('div', {
      key: 'hint',
      className: 'vibe-sk-drag-hint',
      style: { left: String(Math.round(dragHint.x)) + 'px', top: String(Math.round(dragHint.y)) + 'px' },
    }, dragHint.text))
  }

  if (fit.scale !== 1) canvasProps['data-vibe-sk-fit'] = 'true'
  const worldProps = { className: 'vibe-sk-world', ref: worldRef }
  if (fit.scale !== 1) {
    // 内容按设计宽度排版，再整体缩到画布宽度：视觉宽度 = 画布宽度，所以不会出横向滚动条
    worldProps.style = { width: String(fit.neededWidth) + 'px', zoom: fit.scale }
    worldProps['data-vibe-sk-fit'] = 'true'
  }

  return h('div', canvasProps,
    h('div', worldProps, worldChildren),
    overlay,
  )
}
