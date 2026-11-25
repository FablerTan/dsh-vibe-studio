/**
 * dsh-vibe-studio — sketches 能力 ViewModel：右栏画布的会话绑定（client，R-60 / 提案 0056）
 *
 * 纯函数（探针直接测）：`uiAspectOf`（未声明页的旧竖横判据）、`uiShapeOf` / `uiCanvasLayoutOfFour`
 * （R-95 四态）、`uiFrameOf`（页面框内接 / 缩放）、`uiFocusStageOf`（聚焦裁剪）。
 *
 * 只负责一件与「宿主会话」有关的事：项目 = 当前会话的**实际工作目录**（R-85 / 提案 0081）。
 * 工作树模式下派单会话的 header `cwd` 仍是源检出（DSH 的会话 header 不可变），宿主工作树服务只改
 * `workingDirectory` 投影；画布跟随这个投影，才会在工作树里看到 / 标注工作树那一份页面。
 * v0.60.0（R-76 / 提案 0072）起**不再读 `/projects` 清单**：没有「手选项目」、没有 `managed` 判定、
 * 也没有「上次打开页」记忆——换会话就是换项目，tab 每次落在主页（全部页面）。
 * 页面 / 旁注 / 删除的数据与协议在 use-ui-panel.js。
 *
 * 不碰 React 之外的宿主服务、不读写项目文件（INV-2 / INV-5）；缺服务一律安全降级。
 */

/** 画布记忆（模块级、一次 GUI 会话内有效）：每个页面的手动排版 / 场景（都不落盘）。 */
const uiCanvasMemory = {
  /** 手动排版（R-96 / 提案 0095）：页面 id → `'s' | 't' | 's2' | 'p'`；没有键 = 自动。 */
  layout: {},
  /** 场景（R-100 / 提案 0099）：页面 id → `{ axes, overlay }`；只在内存，切页 / 重开 tab / 换项目清空。 */
  scene: {},
}

/**
 * 固有外框 → 「竖状 / 横状」（提案 0058 / R-62）。纯函数：输入是 `uiIntrinsicBoxOf` 量出来的内容外框。
 *
 * 判据读 `UI_LAYOUT`：**先看宽**（超过 `intrinsicWidth` 说明是横状版心，再高也不竖着切），
 * **再看比例**（高 / 宽 ≥ `ratio`）。量不到 / 非法输入一律按横状（= 维持既有摆放，永不因为量不到就变形）。
 *
 * @param {{ width?: number, height?: number } | null | undefined} box
 * @returns {'portrait' | 'landscape'}
 */
function uiAspectOf(box) {
  const record = uiIsObject(box) ? box : {}
  const width = Number(record.width) || 0
  const height = Number(record.height) || 0
  if (!(width > 0) || !(height > 0)) return 'landscape'
  if (width > UI_LAYOUT.intrinsicWidth) return 'landscape'
  return height / width >= UI_LAYOUT.ratio ? 'portrait' : 'landscape'
}

/**
 * 页面形状（R-95 / 提案 0094）：输入是归一后的比例 `r = 宽 / 高`（声明值或量测外框）。
 * `r < UI_LAYOUT.tallRatio` 算竖页（9:16 = 0.56），否则方 / 宽页；非法输入给空串（调用方按未知处理，不猜）。
 *
 * @param {number} ratio
 * @returns {'tall' | 'wide' | ''}
 */
function uiShapeOf(ratio) {
  const value = Number(ratio)
  if (!Number.isFinite(value) || !(value > 0)) return ''
  return value < UI_LAYOUT.tallRatio ? 'tall' : 'wide'
}

/**
 * 四态摆放（R-95 / 提案 0094）：**先看右栏宽度、再看页面形状**。
 *
 *   内宽 ≥ 660 且竖页 → `s`  （页面左，右侧上下「元素树 / 标注」）
 *   内宽 ≥ 660 且方 / 宽 → `t`（页面上，下方左右「元素树 | 标注」）
 *   内宽 < 660 且方 / 宽 → `s2`（上页面 / 中元素树 / 下标注）
 *   内宽 < 660 且竖页   → `p`  （页面铺满 + 底部三 tab）
 *
 * 形状或宽度还不知道 → `s2`（三段堆叠：不动左右分栏，也不假装页面能铺满）。
 *
 * @param {{ shape?: string, containerWidth?: number }} input
 * @returns {'s' | 't' | 's2' | 'p'}
 */
function uiCanvasLayoutOfFour(input) {
  const record = uiIsObject(input) ? input : {}
  const shape = record.shape === 'tall' ? 'tall' : record.shape === 'wide' ? 'wide' : ''
  const width = Number(record.containerWidth) || 0
  if (!(width > 0) || shape === '') return 's2'
  if (width >= UI_LAYOUT.sideRail) return shape === 'tall' ? 's' : 't'
  return shape === 'tall' ? 'p' : 's2'
}

/**
 * 页面尺寸钳制（R-95 / R-101）：像素夹在 `UI_LAYOUT` 的边界里；宽高任一非法 → null（整条作废）。
 * @param {{ width?: number, height?: number } | null | undefined} input
 * @returns {{ width: number, height: number } | null}
 */
function uiClampViewportSize(input) {
  const record = uiIsObject(input) ? input : {}
  const width = Math.round(Number(record.width) || 0)
  const height = Math.round(Number(record.height) || 0)
  if (!(width > 0) || !(height > 0)) return null
  return {
    width: Math.min(UI_LAYOUT.freeMaxWidth, Math.max(UI_LAYOUT.freeMinWidth, width)),
    height: Math.min(UI_LAYOUT.freeMaxHeight, Math.max(UI_LAYOUT.freeMinHeight, height)),
  }
}

/**
 * 页面尺寸 → 实际视口（R-101；纯函数）：
 *  - 没尺寸 / 非法 → null（回落到声明比例 / 量测）；
 *  - 声明比例页只取高、宽按当前比例推导；推导宽超过 1920 时反过来压高；
 *  - 自适应页宽高都用。
 * @param {{ size?: { width?: number, height?: number } | null, ratio?: number }} input
 * @returns {{ width: number, height: number } | null}
 */
function uiSizeViewportOf(input) {
  const record = uiIsObject(input) ? input : {}
  const size = uiClampViewportSize(record.size)
  if (size === null) return null
  const ratio = Number(record.ratio)
  if (!(ratio > 0) || !Number.isFinite(ratio)) return size
  const minHeight = Math.max(UI_LAYOUT.freeMinHeight, Math.ceil(UI_LAYOUT.freeMinWidth / ratio))
  const maxHeight = Math.min(UI_LAYOUT.freeMaxHeight, Math.floor(UI_LAYOUT.freeMaxWidth / ratio))
  if (!(maxHeight >= minHeight)) return null
  const height = Math.min(maxHeight, Math.max(minHeight, size.height))
  const width = Math.min(UI_LAYOUT.freeMaxWidth, Math.max(UI_LAYOUT.freeMinWidth, Math.round(height * ratio)))
  return { width, height }
}

/**
 * 手动排版值（R-96 / 提案 0095；纯函数）：只认四态字符串，其它（含 `auto` / 空 / 坏值）→ 空串 = 自动。
 *
 * 为什么要再归一化一次：内存表是模块级的，值可能来自旧版本 / 未来版本的别的写法；
 * 不认的值一律按「自动」，不猜、也不写坏画面（INV-3）。
 *
 * @param {unknown} value
 * @returns {'s' | 't' | 's2' | 'p' | ''}
 */
function uiManualLayoutValueOf(value) {
  const id = uiAsString(value)
  return id === 's' || id === 't' || id === 's2' || id === 'p' ? id : ''
}

/** 读某页的手动排版（内存；没有 / 非法 → 空串 = 自动）。 */
function uiManualLayoutOf(pageId) {
  const id = uiAsString(pageId)
  if (id === '') return ''
  return uiManualLayoutValueOf(uiCanvasMemory.layout[id])
}

/**
 * 记 / 清某页的手动排版（只写内存；空串 = 回自动）。
 * @param {string} pageId
 * @param {unknown} layout
 */
function uiSetManualLayout(pageId, layout) {
  const id = uiAsString(pageId)
  if (id === '') return
  const next = uiManualLayoutValueOf(layout)
  if (next === '') {
    delete uiCanvasMemory.layout[id]
    return
  }
  uiCanvasMemory.layout[id] = next
}

/**
 * 场景记忆（R-100 / 提案 0099）：只存「页面 id → { axes, overlay }」，不落盘。
 * 切页 / 重开 tab / 换项目清空（与提案 §6.1 同口径）；归一化在画布按当前 HTML 再做一次，
 * 所以这里只做形状兜底，不校验轴值是否存在（页面可能刚被 AI 改过）。
 * @param {unknown} pageId
 * @returns {{ axes: Record<string, string>, overlay: string }}
 */
function uiSceneMemoryOf(pageId) {
  const id = uiAsString(pageId)
  const saved = id === '' ? undefined : uiCanvasMemory.scene[id]
  const record = uiIsObject(saved) ? saved : {}
  const axes = {}
  if (uiIsObject(record.axes)) {
    for (const axis of Object.keys(record.axes)) {
      const value = uiAsString(record.axes[axis])
      if (/^[a-z0-9][a-z0-9-]*$/.test(axis) && /^[a-z0-9][a-z0-9-]*$/.test(value)) axes[axis] = value
    }
  }
  return { axes, overlay: uiAsString(record.overlay) }
}

/**
 * 记某个页面的场景（只写内存；空场景 = 删除这一页的记忆）。
 * @param {unknown} pageId
 * @param {{ axes?: Record<string, string>, overlay?: string } | null} scene
 */
function uiSetSceneMemory(pageId, scene) {
  const id = uiAsString(pageId)
  if (id === '') return
  const record = uiIsObject(scene) ? scene : null
  if (record === null) {
    delete uiCanvasMemory.scene[id]
    return
  }
  uiCanvasMemory.scene[id] = uiSceneMemoryOf({})
  const axes = uiIsObject(record.axes) ? record.axes : {}
  for (const axis of Object.keys(axes)) {
    const value = uiAsString(axes[axis])
    if (/^[a-z0-9][a-z0-9-]*$/.test(axis) && /^[a-z0-9][a-z0-9-]*$/.test(value)) uiCanvasMemory.scene[id].axes[axis] = value
  }
  uiCanvasMemory.scene[id].overlay = uiAsString(record.overlay)
}

/** 清某个页面（或全部）的场景记忆；切页 / 换项目时调用。 */
function uiClearSceneMemory(pageId) {
  const id = uiAsString(pageId)
  if (id === '') {
    for (const key of Object.keys(uiCanvasMemory.scene)) delete uiCanvasMemory.scene[key]
    return
  }
  delete uiCanvasMemory.scene[id]
}

/**
 * 双击浮出标注框只在 **P 态**（R-96 / 提案 0095）：其它摆放的「标注」面板常驻，
 * 浮层只会盖住正在看的画面。悬停提示（`ui-canvas.js` 的 `hoverEnabled`）用同一口径。
 *
 * @param {unknown} layout
 * @returns {boolean}
 */
function uiQuickAnnotateOf(layout) {
  return uiAsString(layout) === 'p'
}

/**
 * Esc 分层退出（R-98 / 提案 0097；R-100 / 提案 0099 插入覆盖层；纯函数）：一次按键只退一层。
 *
 *   演示 → 覆盖层 → 工具面板 → 沉浸 → 交互预览 → 尺寸浮层 → 「排版」菜单 → 说明面板 → 浮动标注框 → 聚焦
 *
 * 先退演示是因为它是「最外面」的一层语义（页面脚本在跑，工具都不可用）；覆盖层紧跟在演示之后：
 * 它是当前页最上面的一层内容，关掉它才回到屏幕，再按一次才轮到工具 / 沉浸。
 * @param {{ immersive?: boolean, runtime?: string, tool?: string, interactive?: boolean,
 *   overlay?: string, size?: boolean, layoutMenu?: boolean, notes?: boolean, quick?: boolean, focus?: string }} input
 * @returns {'demo'|'overlay'|'tool'|'immersive'|'interactive'|'size'|'layoutMenu'|'notes'|'quick'|'focus'|''} 空串 = 没有可退的层
 */
function uiEscapeLayerOf(input) {
  const record = uiIsObject(input) ? input : {}
  if (record.immersive === true && uiAsString(record.runtime) === UI_RUNTIME_DEMO) return 'demo'
  if (uiAsString(record.overlay) !== '') return 'overlay'
  if (record.immersive === true) {
    const tool = uiAsString(record.tool)
    if (tool !== '' && tool !== 'select') return 'tool'
    return 'immersive'
  }
  if (record.interactive === true) return 'interactive'
  if (record.size === true) return 'size'
  if (record.layoutMenu === true) return 'layoutMenu'
  // 设计说明是只读浮层：排在排版菜单之后、浮动标注框之前，一次 Esc 只收它。
  if (record.notes === true) return 'notes'
  if (record.quick === true) return 'quick'
  if (uiAsString(record.focus) !== '') return 'focus'
  return ''
}

/**
 * 页面框（R-95 / 提案 0094；纯函数，探针直接测）：**页面区里那块真实视口**。
 *
 * 三种输入，一个出口：
 *  - 声明比例（`mode: 'declared'`）：宽 / 高在页面区里取最大内接矩形（`w = min(框宽, 框高 × r)`），
 *    视口就是这块像素，`scale = 1`（不再整体缩放，文字不发虚）；
 *  - 自定义尺寸（`mode: 'free'`，R-101 起来自每页 size.json）与量测回落（`mode: 'measured'`）：
 *    视口 = 给定像素，等比缩进页面区（只缩不放大），`scale` 就是显示缩放比。
 *
 * 页面区尺寸未知（还没量到）→ 全 0 / scale 1，调用方不画（不猜）。
 *
 * @param {{ mode?: 'declared'|'free'|'measured', ratio?: number, boxWidth?: number, boxHeight?: number,
 *   viewportWidth?: number, viewportHeight?: number }} input
 * @returns {{ mode: string, width: number, height: number, scale: number, scaledWidth: number, scaledHeight: number }}
 */
function uiFrameOf(input) {
  const record = uiIsObject(input) ? input : {}
  const empty = { mode: '', width: 0, height: 0, scale: 1, scaledWidth: 0, scaledHeight: 0 }
  const boxWidth = Number(record.boxWidth) > 0 ? Number(record.boxWidth) : 0
  const boxHeight = Number(record.boxHeight) > 0 ? Number(record.boxHeight) : 0
  if (!(boxWidth > 0) || !(boxHeight > 0)) return empty
  // 沉浸（R-98 / 提案 0097）：页面视口 = 舱尺寸，真 reflow、不内接、不整体缩放。
  // 这不是第四种「档位」，只是同一出口的另一种填法：宽高都取舱值，scale 恒 1。
  if (record.mode === 'fill') {
    return {
      mode: 'fill',
      width: boxWidth,
      height: boxHeight,
      scale: 1,
      scaledWidth: boxWidth,
      scaledHeight: boxHeight,
    }
  }
  const fixedWidth = Number(record.viewportWidth) > 0 ? Math.round(Number(record.viewportWidth)) : 0
  const fixedHeight = Number(record.viewportHeight) > 0 ? Math.round(Number(record.viewportHeight)) : 0
  if (fixedWidth > 0 && fixedHeight > 0) {
    const mode = record.mode === 'free' ? 'free' : 'measured'
    const scale = Math.min(1, boxWidth / fixedWidth, boxHeight / fixedHeight)
    return {
      mode,
      width: fixedWidth,
      height: fixedHeight,
      scale,
      scaledWidth: Math.max(1, Math.round(fixedWidth * scale)),
      scaledHeight: Math.max(1, Math.round(fixedHeight * scale)),
    }
  }
  const ratio = Number(record.ratio) > 0 && Number.isFinite(Number(record.ratio)) ? Number(record.ratio) : 0
  if (!(ratio > 0)) return empty
  const width = Math.min(boxWidth, boxHeight * ratio)
  const height = width / ratio
  return {
    mode: 'declared',
    width: Math.max(1, Math.round(width)),
    height: Math.max(1, Math.round(height)),
    scale: 1,
    scaledWidth: Math.max(1, Math.round(width)),
    scaledHeight: Math.max(1, Math.round(height)),
  }
}

/**
 * 聚焦舞台换算（提案 0069 / R-73；纯函数，探针直接测）：
 * 「选中元素的外框 + 预览舱尺寸」→「裁剪窗口尺寸 / 缩放比 / iframe 平移量」。
 *
 * 与 `uiFrameOf` **刻意分开**：那个函数回答「整页视口怎么放进页面区」，
 * 这个回答「只露元素那一块」——掺在一起会让三态 / 自由尺寸分支的边界条件互相纠缠。
 * 复用的是**舞台 DOM 与 transform 机制**（`.vibe-ui-zoom-center` / `.vibe-ui-zoom-stage`），不是函数。
 *
 * @param {{
 *   focusBox?: { left?: number, top?: number, width?: number, height?: number } | null,
 *   paneWidth?: number, paneHeight?: number,
 *   mode?: 'fit' | 'actual', padding?: number, maxScale?: number, minScale?: number,
 * }} input
 * @returns {{
 *   clipped: boolean, mode: 'fit' | 'actual', scale: number,
 *   width: number, height: number, scaledWidth: number, scaledHeight: number,
 *   offsetX: number, offsetY: number, scaled: boolean,
 * }}
 *   `width` / `height` = 裁剪窗口（元素外框 + 两侧 padding）的**未缩放**尺寸；
 *   `offsetX` / `offsetY` = iframe 在窗口坐标系里的位置（`padding - 元素左上角`），
 *   因为窗口本身再整体 `scale()`，所以这里不用乘缩放比；
 *   `clipped: false` = 量不到（没元素外框 / 没预览舱尺寸）→ 调用方退回整页，绝不猜。
 */
function uiFocusStageOf(input) {
  const record = uiIsObject(input) ? input : {}
  const box = uiIsObject(record.focusBox) ? record.focusBox : null
  const mode = record.mode === 'actual' ? 'actual' : 'fit'
  const empty = {
    clipped: false, mode, scale: 1, width: 0, height: 0, scaledWidth: 0, scaledHeight: 0, offsetX: 0, offsetY: 0, scaled: false,
  }
  if (box === null) return empty
  const width = Math.max(0, Math.round(Number(box.width) || 0))
  const height = Math.max(0, Math.round(Number(box.height) || 0))
  const paneWidth = Number(record.paneWidth) > 0 ? Number(record.paneWidth) : 0
  const paneHeight = Number(record.paneHeight) > 0 ? Number(record.paneHeight) : 0
  if (!(width > 0) || !(height > 0) || !(paneWidth > 0) || !(paneHeight > 0)) return empty
  const padding = Number.isFinite(record.padding) && record.padding >= 0 ? Number(record.padding) : UI_FOCUS.padding
  const maxScale = Number(record.maxScale) > 0 ? Number(record.maxScale) : UI_FOCUS.maxScale
  const minScale = Number(record.minScale) > 0 ? Number(record.minScale) : UI_FOCUS.minScale
  const innerWidth = width + padding * 2
  const innerHeight = height + padding * 2
  const fitScale = Math.min(paneWidth / innerWidth, paneHeight / innerHeight)
  // 「1:1」恒为 1；「铺满」夹在 [minScale, maxScale] 之间（小按钮不放到满屏、大块不会缩成看不见）。
  const scale = mode === 'actual' ? 1 : Math.min(maxScale, Math.max(minScale, fitScale))
  return {
    clipped: true,
    mode,
    scale,
    width: innerWidth,
    height: innerHeight,
    scaledWidth: Math.round(innerWidth * scale),
    scaledHeight: Math.round(innerHeight * scale),
    offsetX: padding - (Number(box.left) || 0),
    offsetY: padding - (Number(box.top) || 0),
    scaled: Math.abs(scale - 1) > 0.001,
  }
}

/**
 * 选中变化后该不该退出聚焦（提案 0069 / R-73；纯函数）。
 *
 * 规则写死成一条：**选中的元素不在聚焦范围内 → 退出聚焦**（用户 2026-11-15 拍板「自动退出」）。
 * 少了这条，预览只看一块、选中却在别处，高亮 / 提示词 / 预览三处不同源。
 *
 * @param {{ focus?: string, focusScope?: string[], selection?: string }} input
 * @returns {string} 下一个聚焦 id（空串 = 退出）；与输入相同 = 不动
 */
function uiFocusAfterSelect(input) {
  const record = uiIsObject(input) ? input : {}
  const focus = uiAsString(record.focus)
  if (focus === '') return ''
  const selection = uiAsString(record.selection)
  if (selection === '' || selection === focus) return focus
  const scope = Array.isArray(record.focusScope) ? record.focusScope : []
  return scope.includes(selection) ? focus : ''
}

/**
 * 从 sessions 服务读某个会话的摘要 `cwd`（DSH 的 header 原始项目目录；工作树派单时仍是源检出）。
 * @param {any} sessions `ctx.sessions`（缺服务时 undefined）
 * @param {string} sessionId
 * @returns {string} 绝对路径；缺服务 / 缺会话 / 坏字段都返回空串
 */
function uiSessionCwdOf(sessions, sessionId) {
  const id = asString(sessionId)
  if (id === '' || sessions === null || sessions === undefined) return ''
  try {
    const list = sessions.list
    if (list === null || list === undefined || typeof list.getSnapshot !== 'function') return ''
    const snapshot = list.getSnapshot()
    const byId = snapshot === null || typeof snapshot !== 'object' ? null : snapshot.byId
    if (byId === null || byId === undefined || typeof byId !== 'object') return ''
    const summary = byId[id]
    return summary === null || summary === undefined || typeof summary !== 'object' ? '' : asString(summary.cwd)
  } catch {
    /* 宿主服务形状漂移：按「没有 cwd」处理，主页给「没有工作目录」空态 */
    return ''
  }
}

/**
 * 会话当前工作目录的**实时投影**（宿主 `workingDirectory`，工作树派单时从源检出切到工作树检出）。
 *
 * 只读；`sessions.binding(id)` 是宿主 client 会话服务上的公开方法（官方 ui-chat 的 `file-path.ts` 同款用法）。
 * 缺服务 / 未 materialize / 旧宿主没有这个投影都返回 null（调用方回退 header `cwd`），绝不抛（INV-3）。
 * @param {any} sessions `ctx.sessions`（缺服务时 undefined）
 * @param {string} sessionId
 * @returns {{ getSnapshot: Function, subscribe?: Function } | null} 有 `getSnapshot` 才算可用
 */
function uiSessionWorkingDirectoryOf(sessions, sessionId) {
  const id = asString(sessionId)
  if (id === '' || sessions === null || sessions === undefined) return null
  if (typeof sessions.binding !== 'function') return null
  let binding
  try {
    binding = sessions.binding(id)
  } catch {
    return null
  }
  const session = uiIsObject(binding) ? binding.session : null
  const projections = session === null ? null : uiIsObject(session.projections) ? session.projections : null
  if (projections === null || typeof projections.faceOf !== 'function') return null
  let face
  try {
    face = projections.faceOf('workingDirectory')
  } catch {
    return null
  }
  return face !== null && typeof face === 'object' && typeof face.getSnapshot === 'function' ? face : null
}

/**
 * 会话列表摘要里带的 `workingDirectory` 投影值（`projectionsBySession[id].values.workingDirectory`）。
 *
 * `sessions.binding` 不可用（会话未 materialize / 旧宿主）时的第二来源：列表快照里投影值随会话更新，
 * 但读不到「写入瞬时」，只作回退；读不出来返回空串。
 * @param {any} sessions
 * @param {string} sessionId
 * @returns {string}
 */
function uiSessionProjectedCwdOf(sessions, sessionId) {
  const id = asString(sessionId)
  if (id === '' || sessions === null || sessions === undefined) return ''
  try {
    const list = sessions.list
    if (list === null || list === undefined || typeof list.getSnapshot !== 'function') return ''
    const snapshot = list.getSnapshot()
    const bySession = snapshot === null || typeof snapshot !== 'object' ? null : snapshot.projectionsBySession
    if (bySession === null || bySession === undefined || typeof bySession !== 'object') return ''
    const entry = bySession[id]
    const values = entry === null || entry === undefined || typeof entry !== 'object' ? null : entry.values
    if (values === null || typeof values !== 'object') return ''
    return asString(values.workingDirectory)
  } catch {
    return ''
  }
}

/**
 * 项目路径 = 会话的**实际工作目录**（R-85 / 提案 0081）：先读 `workingDirectory` 投影（工作树派单 = 工作树检出），
 * 再读列表快照里的同值投影，最后回退会话摘要的 header `cwd`（普通会话与 v0.60.0 行为一致）。
 * @param {any} sessions
 * @param {string} sessionId
 * @returns {string} 绝对路径；都读不到返回空串（主页给「没有工作目录」空态）
 */
function uiSessionProjectPathOf(sessions, sessionId) {
  const face = uiSessionWorkingDirectoryOf(sessions, sessionId)
  if (face !== null) {
    try {
      const current = asString(face.getSnapshot())
      if (current !== '') return current
    } catch {
      /* 投影坏了按「没有」处理，走下一来源 */
    }
  }
  const projected = uiSessionProjectedCwdOf(sessions, sessionId)
  if (projected !== '') return projected
  return uiSessionCwdOf(sessions, sessionId)
}

/** 项目展示名 = 路径尾段（不再读 `/projects` 清单：项目就是会话的工作目录）。 */
function uiProjectNameOf(projectPath) {
  const target = asString(projectPath).replace(/[\\/]+$/, '')
  if (target === '') return ''
  const parts = target.split(/[\\/]/).filter((part) => part !== '')
  return parts.length > 0 ? parts[parts.length - 1] : target
}

/**
 * 会话绑定：项目 = 当前会话的实际工作目录（D58 / 提案 0072 的「只跟会话 cwd」按 R-85 细化）。
 *
 * v0.59.0 之前这里还有「清单 → 手选覆盖 / managed 判定 / 上次打开页记忆」三件套；现在全部退役：
 * 换会话就是换项目，主页每次都是落点（不再自动进上次那页）。
 * 订阅 `workingDirectory` 投影：会话被工作树服务切走 / 切回时画布自动换项目，不必关开 tab；
 * 订阅失败只退化成「不跟随」（projectPath 每次渲染仍按投影 + 回退计算，绝不抛）。
 * @param {{ sessionId?: string, sessions?: any }} input
 */
function useUiCanvasCwd(input) {
  const settings = uiIsObject(input) ? input : {}
  const sessionId = asString(settings.sessionId)
  const sessions = settings.sessions
  const [projectPath, setProjectPath] = useState(() => uiSessionProjectPathOf(sessions, sessionId))
  useEffect(() => {
    // 首帧 state 初始化时投影可能还没同步到位：挂载后再对一次。
    setProjectPath(uiSessionProjectPathOf(sessions, sessionId))
    const recompute = () => {
      setProjectPath(uiSessionProjectPathOf(sessions, sessionId))
    }
    // 两个来源都尽量订阅：投影面（写入即推送）+ 会话列表快照（投影值随清单刷新）。
    // 没有 subscribe 的来源直接跳过；订阅失败只退化成「不跟随」，不影响首帧算出来的项目。
    const sources = [uiSessionWorkingDirectoryOf(sessions, sessionId)]
    const list = sessions !== null && typeof sessions === 'object' ? sessions.list : undefined
    if (list !== null && list !== undefined && typeof list === 'object') sources.push(list)
    const unsubscribes = []
    for (const source of sources) {
      if (source === null || source === undefined || typeof source.subscribe !== 'function') continue
      try {
        const unsubscribe = source.subscribe(recompute)
        if (typeof unsubscribe === 'function') unsubscribes.push(unsubscribe)
      } catch {
        /* 单个来源订阅失败不影响其它来源 */
      }
    }
    if (unsubscribes.length === 0) return undefined
    return () => {
      for (const unsubscribe of unsubscribes.splice(0)) {
        try {
          unsubscribe()
        } catch {
          /* 幂等清理 */
        }
      }
    }
  }, [sessionId, sessions])
  return { sessionId, projectPath, projectName: uiProjectNameOf(projectPath) }
}
