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
  /** 退出聚焦（只改预览渲染范围，不碰选择 / 不动数据）。 */
  const exitFocus = useCallback(() => {
    setFocus('')
    setFocusZoom('fit')
  }, [])

  const notify = typeof ui.notify === 'function' ? ui.notify : uiNoop

  /** 换场景后一起做的复位：退出聚焦 + 收起浮动标注框（场景动作在下面的 hook 里收口）。 */
  const onSceneSwap = useCallback(() => {
    exitFocus()
    setQuick(null)
  }, [exitFocus])

  // 场景（R-100 / 提案 0099）：状态与切换动作在 viewmodel/use-ui-canvas-scene.js。
  const { sceneInfo, sceneNow, sceneKey, sceneSummary, setScene, pickSceneAxis, pickSceneOverlay, closeSceneOverlay, activateSceneFor } = useUiCanvasScene({
    sceneInfo: ui.sceneInfo,
    pageId: ui.pageId,
    onSwap: onSceneSwap,
    selectElement: ui.selectElement,
  })

  /** 收起画布上所有浮动件（聚焦 / 浮动标注框 / 排版菜单 / 尺寸浮层 / 设计说明）：进交互与进沉浸共用。 */
  const collapseFloats = useCallback(() => {
    exitFocus()
    setQuick(null)
    setLayoutMenu(false)
    setNotesOpen(false)
    setSizeOpen(false)
    setSizeFormError('')
  }, [exitFocus])

  // 运行态（交互预览 / 沉浸 / 演示运行时）：状态与迁移在 viewmodel/use-ui-canvas-mode.js。
  const {
    interactive, immersive, runtime, imTool,
    setInteractive, setImmersive, setRuntime, setImTool,
    enterInteractive, exitInteractive, enterImmersive, exitImmersive,
    toggleDemo, pickImTool, onToggleHostFullscreen,
  } = useUiCanvasModes({ source, notify, collapseFloats })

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
