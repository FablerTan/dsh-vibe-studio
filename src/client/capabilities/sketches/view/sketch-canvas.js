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

/** 编辑会话（useSketchEditor 返回值）里 View 会调到的动作名；缺哪个补一个空实现（降级不炸）。 */
const SKETCH_EDITOR_ACTIONS = [
  'reloadList', 'openSketch', 'closeSketch', 'importText', 'newSketch',
  'selectScreen', 'selectElement', 'switchMode', 'enterPreviewScreen', 'runPreviewAction', 'trimLayers',
  'undo', 'redo',
  'moveNode', 'insertNode', 'insertPreset', 'removeNode', 'setFields', 'setSizing', 'renameNode',
  'setScreenFields', 'addScreen', 'removeScreen', 'setEntry', 'setMeta',
  'save', 'checkExternal', 'loadExternal', 'keepLocal', 'rebaseDigest', 'exportJson', 'copyTree', 'copyLocation', 'flash',
  'setLeftTab', 'setTopMenu',
  'requestSwitch', 'clearPendingSwitch', 'discardDraft',
]

/** 空实现（降级宿主 / 探针只给半个 editor 时用）。 */
function sketchNoop() {}

/**
 * 世界层「视觉 → 布局」系数（R-50 / 提案 0045）：画布按可用宽度缩放（`zoom` / `transform`）时，
 * `getBoundingClientRect()` 拿到的是视觉尺寸，而写回 `style.left / width` 用的是布局尺寸，两者差一个系数。
 * 用 `rect.width / offsetWidth` 实测，浏览器把缩放算进哪一边都不影响结论；未缩放时恒为 1。
 */
function sketchLayoutScaleOf(node, rect) {
  const visual = rect !== null && rect !== undefined && typeof rect.width === 'number' ? rect.width : 0
  const layout = node !== null && node !== undefined && typeof node.offsetWidth === 'number' ? node.offsetWidth : 0
  if (visual <= 0 || layout <= 0) return 1
  const scale = visual / layout
  return Number.isFinite(scale) && scale > 0 ? scale : 1
}

/**
 * 优先 useLayoutEffect：弹层锚定要在浏览器绘制前量宽 / 定位，否则会闪一下 (0,0)。
 * 宿主没给（探针的假 React / 旧宿主）就退 `useEffect`——两条路径的清理语义一致。
 */
const sketchLayoutEffect = (() => {
  try {
    if (typeof React !== 'undefined' && React !== null && typeof React.useLayoutEffect === 'function') return React.useLayoutEffect
  } catch {
    /* 拿不到就退 useEffect（不 crash boot） */
  }
  return useEffect
})()

/**
 * 归一化编辑会话：字段缺失回落默认值，动作缺失补空实现。
 * 返回的是**浅拷贝**（不改 hook 返回的对象），且 document / issues 等引用保持不变（useMemo 依赖稳定）。
 */
function sketchSafeEditor(editor) {
  const source = isSketchObject(editor) ? editor : {}
  const safe = {}
  for (const key of Object.keys(source)) safe[key] = source[key]
  for (const name of SKETCH_EDITOR_ACTIONS) {
    if (typeof safe[name] !== 'function') safe[name] = sketchNoop
  }
  safe.projectPath = asString(safe.projectPath)
  const rawList = isSketchObject(safe.list) ? safe.list : {}
  safe.list = {
    status: asString(rawList.status) || 'idle',
    sketches: Array.isArray(rawList.sketches) ? rawList.sketches : [],
    error: rawList.error === undefined ? null : rawList.error,
  }
  const rawItem = isSketchObject(safe.item) ? safe.item : {}
  safe.item = {
    status: asString(rawItem.status) || 'closed',
    id: asString(rawItem.id),
    digest: asString(rawItem.digest),
    updatedAt: asString(rawItem.updatedAt),
    invalid: isSketchObject(rawItem.invalid) ? rawItem.invalid : null,
    error: rawItem.error === undefined ? null : rawItem.error,
  }
  safe.document = isSketchObject(safe.document) ? safe.document : null
  safe.screenId = asString(safe.screenId)
  safe.selection = isSketchObject(safe.selection) ? safe.selection : null
  // 左栏页签（R-48）：未知值回落「画面」，保证降级时也有内容
  safe.leftTab = SKETCH_LEFT_TABS.some((tab) => tab.id === asString(safe.leftTab)) ? asString(safe.leftTab) : SKETCH_LEFT_TAB_SCREENS
  safe.activeLeftTab = safe.leftTab
  // 顶栏下拉（R-49）：未知值回落「都关着」
  safe.topMenu = SKETCH_TOP_MENUS.includes(asString(safe.topMenu)) ? asString(safe.topMenu) : ''
  // 切草稿 / 切项目前的二次确认（R-51）：只认 sketch / project 两种，其余按「没有」处理
  const rawPending = isSketchObject(safe.pendingSwitch) ? safe.pendingSwitch : null
  safe.pendingSwitch = rawPending !== null
    && (asString(rawPending.kind) === SKETCH_SWITCH_KIND_SKETCH || asString(rawPending.kind) === SKETCH_SWITCH_KIND_PROJECT)
    && asString(rawPending.id) !== ''
    ? { kind: asString(rawPending.kind), id: asString(rawPending.id) }
    : null
  safe.mode = safe.mode === SKETCH_MODE_PREVIEW ? SKETCH_MODE_PREVIEW : SKETCH_MODE_EDIT
  safe.layers = Array.isArray(safe.layers) ? safe.layers.map((id) => asString(id)).filter((id) => id !== '') : []
  const rawIssues = isSketchObject(safe.issues) ? safe.issues : {}
  // 数组保持引用不变（合并进 useMemo 依赖时不会被每次渲染打断）
  safe.issues = {
    errors: Array.isArray(rawIssues.errors) ? rawIssues.errors : [],
    warnings: Array.isArray(rawIssues.warnings) ? rawIssues.warnings : [],
    stats: isSketchObject(rawIssues.stats) ? rawIssues.stats : {},
  }
  const rawSave = isSketchObject(safe.saveState) ? safe.saveState : {}
  safe.saveState = {
    busy: rawSave.busy === true,
    error: rawSave.error === undefined ? null : rawSave.error,
    stale: isSketchObject(rawSave.stale) ? rawSave.stale : null,
  }
  safe.external = isSketchObject(safe.external) ? safe.external : null
  safe.notice = asString(safe.notice)
  safe.checking = safe.checking === true
  safe.canUndo = safe.canUndo === true
  safe.canRedo = safe.canRedo === true
  safe.dirty = safe.dirty === true
  safe.activeScreen = isSketchObject(safe.activeScreen) ? safe.activeScreen : null
  safe.activeScreenId = asString(safe.activeScreenId)
  safe.selected = isSketchObject(safe.selected) ? safe.selected : null
  return safe
}

/** 把 `"画面id/元素id"` 拆成两段（非法返回 null）。 */
function sketchPathOf(path) {
  const text = asString(path)
  const at = text.indexOf('/')
  if (at <= 0 || at >= text.length - 1) return null
  return { screenId: text.slice(0, at), elId: text.slice(at + 1) }
}

/**
 * 画布实际要渲染的树：state 画面没有自己的 root，继承 target 的 root。
 * @returns {{ screen: object, tree: object | null, treeId: string, stateKey: string, applyTo: Set<string> | null } | null}
 */
function sketchTreeOf(doc, screenId) {
  const screen = sketchScreenOf(doc, screenId)
  if (screen === null) return null
  if (screen.type === 'state') {
    const target = sketchScreenOf(doc, screen.target)
    const applyTo = Array.isArray(screen.applyTo) ? new Set(screen.applyTo.map((id) => asString(id))) : null
    if (target === null || !target.root) {
      return { screen, tree: null, treeId: asString(screen.target), stateKey: asString(screen.state), applyTo }
    }
    return { screen, tree: target.root, treeId: target.id, stateKey: asString(screen.state), applyTo }
  }
  if (!screen.root) return { screen, tree: null, treeId: screen.id, stateKey: '', applyTo: null }
  return { screen, tree: screen.root, treeId: screen.id, stateKey: '', applyTo: null }
}

/** 当前激活画面：编辑态 = editor.screenId；预览态 = 层栈顶。 */
function sketchActiveScreenOf(editor) {
  const doc = editor.document
  if (doc === null) return null
  const layers = Array.isArray(editor.layers) ? editor.layers : []
  const id = editor.mode === SKETCH_MODE_PREVIEW
    ? (layers.length ? layers[layers.length - 1] : '')
    : asString(editor.screenId)
  return sketchScreenOf(doc, id)
}

/**
 * 当前选中元素（屏 + 元素）：优先用 hook 算好的 editor.selected，缺了就按 selection 自己找。
 * @returns {{ screen: object, el: object } | null}
 */
function sketchSelectedOf(editor) {
  const selected = editor.selected
  if (isSketchObject(selected) && isSketchObject(selected.screen) && isSketchObject(selected.el)) return selected
  const selection = editor.selection
  if (selection === null || selection === undefined) return null
  const screen = sketchScreenOf(editor.document, asString(selection.screenId))
  if (screen === null || !screen.root) return null
  const el = findElementById(screen.root, asString(selection.elId))
  return el === null ? null : { screen, el }
}

/**
 * 把 issues 标到具体元素上：key = `画面id/元素id`，value = 'error' | 'warning'。
 * 路径口径与 validate() 的 where 同一份（elementIssuePaths）。
 */
function sketchIssueMarksOf(doc, issues) {
  const marks = new Map()
  if (doc === null) return marks
  const paths = elementIssuePaths(doc)
  const put = (entry, kind) => {
    const where = asString(entry !== null && entry !== undefined ? entry.where : '')
    if (where === '') return
    for (const [key, prefix] of paths) {
      const hit = where === prefix || where.indexOf(prefix + '.') === 0 || where.indexOf(prefix + '[') === 0
      if (hit && marks.get(key) !== 'error') marks.set(key, kind)
    }
  }
  const errors = issues !== null && issues !== undefined && Array.isArray(issues.errors) ? issues.errors : []
  const warnings = issues !== null && issues !== undefined && Array.isArray(issues.warnings) ? issues.warnings : []
  for (const entry of errors) put(entry, 'error')
  for (const entry of warnings) put(entry, 'warning')
  return marks
}

/**
 * 选中元素自己的校验提示（检查器顶部一行）。
 * @returns {{ errors: object[], warnings: object[] }}
 */
function sketchElementIssuesOf(doc, issues, screenId, elId) {
  const empty = { errors: [], warnings: [] }
  if (doc === null) return empty
  const prefix = elementIssuePaths(doc).get(asString(screenId) + '/' + asString(elId))
  if (prefix === undefined || prefix === null) return empty
  const pick = (list) => (Array.isArray(list) ? list : []).filter((entry) => {
    const where = asString(entry !== null && entry !== undefined ? entry.where : '')
    return where === prefix || where.indexOf(prefix + '.') === 0 || where.indexOf(prefix + '[') === 0
  })
  return { errors: pick(issues !== null && issues !== undefined ? issues.errors : []), warnings: pick(issues !== null && issues !== undefined ? issues.warnings : []) }
}

/** 尺寸档位吸附：宽度 / 父容器宽度的比例 → 档位（阈值来自 constants.SKETCH_SIZE_RATIO）。 */
function sketchTierOf(width, parentWidth) {
  const parent = typeof parentWidth === 'number' && parentWidth > 0 ? parentWidth : 0
  const ratio = parent > 0 ? width / parent : 1
  for (const step of SKETCH_SIZE_RATIO) {
    if (ratio <= step.max) return step.size
  }
  return 'lg'
}

/** popover 的 anchor 元素在文档里是否存在（不存在时预览画一个 anchor 占位）。 */
function sketchAnchorExists(doc, anchor) {
  const at = sketchPathOf(anchor)
  if (at === null) return false
  const screen = sketchScreenOf(doc, at.screenId)
  if (screen === null || !screen.root) return false
  return findElementById(screen.root, at.elId) !== null
}

// ---------------------------------------------------------------- role → 视觉

/** 数据型元素的占位行（空 / 坏 data 都兜住）。 */
function sketchRowsOf(el) {
  const data = isSketchObject(el !== null && el !== undefined ? el.data : null) ? el.data : {}
  try {
    const rows = sketchSampleRows(data)
    return Array.isArray(rows) ? rows.filter((row) => isSketchObject(row)) : []
  } catch {
    return []
  }
}

/** 列表：逐行（第一行标当前项）。 */
function sketchListFace(el) {
  const rows = sketchRowsOf(el)
  return h('div', { className: 'vibe-sk-face-list' }, rows.map((row, index) => {
    const values = Object.values(row)
    return h('div', { key: 'row-' + String(index), className: 'vibe-sk-face-list-row', 'data-current': index === 0 ? 'true' : 'false' },
      h('span', null, asString(values[0])),
      values.length > 1 ? h('span', { className: 'vibe-sk-face-list-meta' }, values.slice(1).map((value) => asString(value)).join(' · ')) : null,
    )
  }))
}

/** 表格：列名 + 1~3 行示例（状态 / 来源列画成小徽标）。 */
function sketchTableFace(el) {
  const rows = sketchRowsOf(el)
  const fields = sketchDataFields(el)
  const head = h('thead', { key: 'head' }, h('tr', null, fields.map((field) => h('th', { key: 'th-' + field }, field))))
  const body = h('tbody', { key: 'body' }, rows.map((row, index) => h('tr', { key: 'tr-' + String(index) },
    fields.map((field) => h('td', { key: 'td-' + field },
      field === '状态' || field === '来源'
        ? h('span', { className: 'vibe-sk-face-cell-badge' }, asString(row[field]))
        : asString(row[field]),
    )),
  )))
  return h('table', { className: 'vibe-sk-face-table' }, [head, body])
}

/** 键值对：两列。 */
function sketchKvFace(el) {
  const rows = sketchRowsOf(el)
  const fields = sketchDataFields(el)
  return h('div', { className: 'vibe-sk-face-kv' }, rows.map((row, index) => h('div', { key: 'kv-' + String(index), className: 'vibe-sk-face-kv-row' },
    h('span', { className: 'vibe-sk-face-kv-key' }, asString(row[fields[0]])),
    h('span', null, asString(row[fields[1]])),
  )))
}

/** 树：缩进 + 枝线（真实层级来自 sample 顺序，不反解析路径）。 */
function sketchTreeFace(el) {
  const rows = sketchRowsOf(el)
  const fields = sketchDataFields(el)
  return h('div', { className: 'vibe-sk-face-tree' }, rows.map((row, index) => h('div', { key: 'tree-' + String(index) },
    (index === rows.length - 1 ? '└─ ' : '├─ ') + asString(row[fields[0]]),
  )))
}

/** 图表：四根柱子（纯占位，不读任何数据值）。 */
function sketchChartFace() {
  const heights = [40, 68, 52, 84]
  return h('div', { className: 'vibe-sk-face-chart' }, heights.map((height, index) => h('i', {
    key: 'bar-' + String(index),
    style: { height: String(height) + '%' },
  })))
}

/** 视觉脸（face）→ 内容 vnode（容器不渲染自己的内容，只排 children）。 */
function sketchElementContent(el) {
  const label = el.label === undefined || el.label === null ? '' : String(el.label)
  switch (asString(sketchFaceOf(el) || '')) {
    case 'heading': return h('div', { className: 'vibe-sk-face-heading' }, label)
    case 'text': return h('div', { className: 'vibe-sk-face-text' }, label)
    case 'caption': return h('span', { className: 'vibe-sk-face-caption' }, label)
    case 'code': return h('code', { className: 'vibe-sk-face-code' }, label === '' ? '…' : label)
    case 'link': return h('span', { className: 'vibe-sk-face-link' }, label)
    case 'badge': return h('span', { className: 'vibe-sk-face-badge' }, label)
    case 'icon': return h('span', { className: 'vibe-sk-face-icon' }, label === '' ? '◇' : label)
    case 'avatar': return h('span', { className: 'vibe-sk-face-avatar' }, (label === '' ? 'A' : label).slice(0, 1))
    case 'image': return h('div', { className: 'vibe-sk-face-image' }, label === '' ? '图片' : label)
    case 'button': return h('span', { className: 'vibe-sk-face-btn' }, label === '' ? '按钮' : label)
    case 'icon-button': return h('span', { className: 'vibe-sk-face-btn vibe-sk-face-btn--icon' }, label === '' ? '×' : label)
    case 'dropdown': return h('span', { className: 'vibe-sk-face-btn' }, label === '' ? '下拉' : label)
    case 'divider': return h('div', { className: 'vibe-sk-face-hr' })
    case 'input': return h('div', { className: 'vibe-sk-face-input' }, label)
    case 'textarea': return h('div', { className: 'vibe-sk-face-input vibe-sk-face-input--area' }, label)
    case 'search': return h('div', { className: 'vibe-sk-face-input vibe-sk-face-input--search' }, label)
    case 'select': return h('div', { className: 'vibe-sk-face-input vibe-sk-face-input--select' }, label)
    case 'checkbox': return h('span', { className: 'vibe-sk-face-check' }, h('i', null), h('span', null, label))
    case 'radio': return h('span', { className: 'vibe-sk-face-radio' }, h('i', null), h('span', null, label))
    case 'switch': return h('span', { className: 'vibe-sk-face-switch' }, h('i', null), h('span', null, label))
    case 'slider': return h('div', { className: 'vibe-sk-face-slider' }, h('i', null))
    case 'progress': return h('div', { className: 'vibe-sk-face-progress' }, h('i', null))
    case 'skeleton': return h('div', { className: 'vibe-sk-face-skeleton' }, h('i', null), h('i', null), h('i', null))
    case 'alert': return h('div', { className: 'vibe-sk-face-alert' }, label === '' ? el.hint || '' : label)
    case 'toast': return h('div', { className: 'vibe-sk-face-toast' }, label)
    case 'tooltip': return h('div', { className: 'vibe-sk-face-toast' }, label)
    case 'empty-state': return h('div', { className: 'vibe-sk-face-empty' },
      h('strong', null, label === '' ? '还没有内容' : label),
      h('span', null, asString(el.hint)),
    )
    case 'list': return sketchListFace(el)
    case 'table': return sketchTableFace(el)
    case 'kv': return sketchKvFace(el)
    case 'tree': return sketchTreeFace(el)
    case 'chart': return sketchChartFace()
    case 'placeholder': return h('div', { className: 'vibe-sk-face-placeholder' }, label === '' ? '占位' : label)
    case 'spacer': return h('div', { className: 'vibe-sk-face-spacer' })
    default: return null
  }
}

/** 元素声明了 states.<state> 且落在 applyTo 里 → 画「状态卡」代替正常内容（与原型一致）。 */
function sketchStateCard(stateKey, state, el) {
  const label = state !== null && state !== undefined && typeof state === 'object' ? asString(state.label) : ''
  const hint = state !== null && state !== undefined && typeof state === 'object' ? asString(state.hint) : ''
  return h('div', { className: 'vibe-sk-state-card' },
    h('span', { className: 'vibe-sk-state-tag' }, SKETCH_STATE_LABELS[stateKey] || stateKey),
    h('div', { className: 'vibe-sk-state-label' }, label === '' ? asString(el.label) : label),
    hint === '' ? null : h('div', { className: 'vibe-sk-state-hint' }, hint),
  )
}

// ---------------------------------------------------------------- 元素 / 画面 vnode

/**
 * 画面插槽（type=screen）：把目标画面的 root **只读内嵌**进来。
 * A1（提案 0040）：最多两层、内嵌内容不可交互；未选 / 悬空 / 浮层画面 / 成环 / 超深都画占位卡，绝不递归爆栈。
 * 状态走 `data-vibe-sk-slot-state`（ok / missing / dangling / unsupported / cycle / deep），探针据此断言。
 */
function sketchSlotVNode(ctx, el, variantId, depth) {
  const slotDepth = typeof ctx.slotDepth === 'number' ? ctx.slotDepth : 0
  const chain = Array.isArray(ctx.slotChain) ? ctx.slotChain : []
  const overrides = isSketchObject(ctx.slotOverrides) ? ctx.slotOverrides : {}
  const resolved = sketchSlotStateOf(ctx.doc, el, { overrides, slotDepth, chain })
  const label = sketchSlotLabelOf(ctx.doc, el, resolved.overrideId)
  const classes = ['vibe-sk-slot', 'vibe-sk-slot--' + variantId]
  if (resolved.state !== 'ok') classes.push('vibe-sk-slot--' + resolved.state)
  const head = h('div', { key: 'head', className: 'vibe-sk-slot-head' },
    h('span', { key: 'kind', className: 'vibe-sk-slot-kind' }, '▷ ' + (resolved.screen !== null ? sketchScreenTitleOf(ctx.doc, resolved.wanted) : '画面插槽')),
    h('span', { key: 'sub', className: 'vibe-sk-slot-sub' }, label),
  )
  const body = []
  if (resolved.state !== 'ok') {
    body.push(h('div', { key: 'note', className: 'vibe-sk-slot-note', 'data-vibe-sk-slot-note': resolved.state }, resolved.note))
  } else {
    body.push(h('div', { key: 'nested', className: 'vibe-sk-slot-body', 'data-vibe-sk-nested': '1' },
      sketchElementVNode({
        mode: ctx.mode,
        doc: ctx.doc,
        treeId: String(ctx.treeId) + '⊃' + resolved.wanted,
        stateKey: '',
        applyTo: null,
        marks: ctx.marks,
        selectedPath: '',
        resizePath: '',
        resizeWidth: 0,
        nested: true,
        slotDepth: slotDepth + 1,
        slotChain: chain.concat([resolved.wanted]),
        slotOverrides: overrides,
      }, resolved.screen.root, 0),
    ))
  }
  return h('div', {
    key: 'slot',
    className: classes.join(' '),
    'data-vibe-sk-slot': resolved.wanted,
    'data-vibe-sk-slot-state': resolved.state,
    'data-vibe-sk-slot-label': label,
  }, [head].concat(body))
}

/**
 * 单个元素 wrapper：`data-vibe-sk-path` 是拖拽 / 选中 / 弹层锚定的唯一坐标（语义路径，不是像素坐标）。
 * @param {object} ctx 渲染上下文（见 SketchCanvas 里组装）
 */
function sketchElementVNode(ctx, el, depth, parentType) {
  if (!isSketchObject(el)) return null
  const nested = ctx.nested === true
  const path = String(ctx.treeId) + '/' + asString(el.id)
  const selected = nested !== true && ctx.mode === SKETCH_MODE_EDIT && ctx.selectedPath === path
  const type = asString(el.type)
  const primitive = sketchPrimitiveOf(type)
  const variantId = sketchVariantIdOf(el)
  const variant = sketchVariantOf(el)
  const classes = ['vibe-sk-el', 'vibe-sk-el--' + (type || 'unknown')]
  if (el.emphasis === 'primary' || el.emphasis === 'muted') classes.push('vibe-sk-el--em-' + el.emphasis)
  if (el.selected === true) classes.push('vibe-sk-el--selected')
  if (primitive !== null && primitive.canContain === true) classes.push('vibe-sk-el--container')
  if (nested) classes.push('vibe-sk-el--nested')
  const props = {
    key: path,
    className: classes.join(' '),
    'data-selected': selected ? 'true' : 'false',
    'data-vibe-sk-type': type,
    'data-vibe-sk-variant': variantId,
    'data-vibe-sk-role': asString(el.role),
    'data-vibe-sk-type-label': primitive === null
      ? '未知原语'
      : primitive.name + (variant !== null ? ' · ' + variant.name : ''),
  }
  // 内嵌子树的元素不可选中 / 不可拖拽 / 不可点（A1）：不给 data-vibe-sk-path，交互查询自然跳过它们。
  if (!nested) props['data-vibe-sk-path'] = path
  if (nested) props['data-vibe-sk-nested'] = '1'
  if (primitive !== null && primitive.canContain === true) props['data-vibe-sk-container'] = 'true'
  // 识别辅助：编辑态每个元素带「类型 / 变体 · 语义标签」，CSS 只在 hover / 选中时显示（画布不常驻标签）。
  if (!nested && ctx.mode === SKETCH_MODE_EDIT && depth > 0) {
    props['data-vibe-sk-badge'] = (variantId === '' ? type : type + '/' + variantId) + (el.role ? ' · ' + sketchTagNameOf(el.role) : '')
  }
  const mark = ctx.marks !== undefined && ctx.marks !== null ? ctx.marks.get(path) : undefined
  if (mark === 'error' || mark === 'warning') props['data-vibe-sk-el-issue'] = mark
  const actions = Array.isArray(el.actions) ? el.actions.filter((entry) => isSketchObject(entry)) : []
  if (!nested && ctx.mode === SKETCH_MODE_PREVIEW) {
    // 预览：带 click / submit 动作的元素自己接管点击（不用等冒泡到画布根，探针也更好点）
    const trigger = actions.find((entry) => entry.trigger === 'click' || entry.trigger === 'submit')
    if (trigger !== undefined && typeof ctx.onPreviewAction === 'function') {
      props['data-vibe-sk-action'] = asString(trigger.trigger)
      props.onClick = (event) => {
        if (event !== null && event !== undefined && typeof event.stopPropagation === 'function') event.stopPropagation()
        ctx.onPreviewAction(trigger, String(ctx.treeId))
      }
    }
  } else if (!nested && typeof ctx.onSelect === 'function') {
    // 编辑：点选（pointerdown 里也选一次；click 作为无障碍 / 探针的等价路径，幂等）
    props.onClick = (event) => {
      if (event !== null && event !== undefined && typeof event.stopPropagation === 'function') event.stopPropagation()
      ctx.onSelect(path)
    }
  }
  if (depth > 0) {
    const style = sketchSelfSizeStyle(el, parentType)
    if (ctx.resizePath === path && typeof ctx.resizeWidth === 'number' && ctx.resizeWidth > 0) {
      style.width = String(Math.round(ctx.resizeWidth)) + 'px'
      style.flex = '0 0 auto'
    }
    props.style = style
  }
  const children = []
  const face = asString(sketchFaceOf(el) || '')
  const isSlot = face === 'screen-outlet' || face === 'screen-tabs' || face === 'screen-card'
  const stateValue = ctx.stateKey !== '' && isSketchObject(el.states) ? el.states[ctx.stateKey] : undefined
  const inApplyTo = ctx.applyTo === null || ctx.applyTo === undefined || ctx.applyTo.has(asString(el.id))
  if (ctx.stateKey !== '' && ctx.stateKey !== 'default' && stateValue !== undefined && inApplyTo) {
    children.push(h(Fragment, { key: 'state' }, sketchStateCard(ctx.stateKey, stateValue, el)))
  } else if (isSlot) {
    children.push(sketchSlotVNode(ctx, el, asString(sketchVariantIdOf(el)) || 'outlet', depth))
  } else {
    const content = sketchElementContent(el)
    if (content !== null && content !== undefined) children.push(h(Fragment, { key: 'content' }, content))
  }
  if (Array.isArray(el.children) && el.children.length > 0) {
    children.push(h('div', { key: 'kids', className: 'vibe-sk-kids', style: sketchStackStyle(el) },
      el.children.map((child) => sketchElementVNode(ctx, child, depth + 1, type)),
    ))
  }
  if (!nested && selected && depth > 0 && typeof ctx.onHandlePointerDown === 'function') {
    children.push(h('div', {
      key: 'handle',
      className: 'vibe-sk-handle',
      'data-vibe-sk-handle': '',
      title: '拖动改宽度，松手吸附到尺寸档位（xs / sm / md / lg，只落意图）',
      onPointerDown: (event) => ctx.onHandlePointerDown(event, path),
    }))
  }
  return h('div', props, children)
}

/** 窗栏（window / panel / state 共用）：三个点 + 名字。 */
function sketchWinBar(text) {
  return h('div', { className: 'vibe-sk-winbar' },
    h('span', { className: 'vibe-sk-dots' }, h('i', null), h('i', null), h('i', null)),
    h('span', { className: 'vibe-sk-winbar-name' }, text),
  )
}

/**
 * 六型画面外壳：window（窗栏三点）/ page（page 条）/ panel（panel 条，宽 340）/
 * modal（居中卡片，档位宽）/ popover（交给 SketchPopoverBox 绝对定位）/ state（继承树 + 丝带）。
 */
function sketchScreenShellVNode(ctx, screen) {
  if (!isSketchObject(screen)) return null
  const type = asString(screen.type)
  const treeInfo = sketchTreeOf(ctx.doc, screen.id)
  const props = {
    key: 'screen-' + asString(screen.id),
    className: 'vibe-sk-screen vibe-sk-screen--' + type,
    'data-vibe-sk-screen-slot': asString(screen.id),
  }
  const width = sketchScreenWidth(screen)
  if (typeof width === 'number' && width > 0) props.style = { width: 'min(' + String(width) + 'px, 100%)' }
  const inner = []
  if (type === 'window') {
    inner.push(sketchWinBar('window · ' + (asString(screen.title) || asString(screen.id))))
  } else if (type === 'page') {
    inner.push(h('div', { key: 'bar', className: 'vibe-sk-pagebar' }, 'page · ' + (asString(screen.title) || asString(screen.id))))
  } else if (type === 'panel') {
    inner.push(sketchWinBar('panel · ' + (asString(screen.title) || asString(screen.id))))
  } else if (type === 'state') {
    const target = sketchScreenOf(ctx.doc, screen.target)
    inner.push(sketchWinBar('state · ' + (target !== null ? (asString(target.title) || asString(target.id)) : asString(screen.target))))
  }
  const body = []
  if (treeInfo !== null && treeInfo.tree !== null) {
    if (type === 'state') {
      body.push(h('div', { key: 'inherit', className: 'vibe-sk-state-note' },
        '继承 ' + String(treeInfo.treeId) + ' 的元素树（这里改的是它的结构 / 字段；applyTo 决定哪些元素显示状态变体）。'))
    }
    body.push(h(Fragment, { key: 'tree' }, sketchElementVNode({
      mode: ctx.mode,
      doc: ctx.doc,
      treeId: treeInfo.treeId,
      stateKey: treeInfo.stateKey,
      applyTo: treeInfo.applyTo,
      marks: ctx.marks,
      selectedPath: ctx.selectedPath,
      resizePath: ctx.resizePath,
      resizeWidth: ctx.resizeWidth,
      onHandlePointerDown: ctx.onHandlePointerDown,
      onSelect: ctx.onSelect,
      onPreviewAction: ctx.onPreviewAction,
      // 插槽上下文：屏幕根 = 第 0 层；预览里点 switch 用 slotOverrides 覆盖显示的画面
      slotDepth: 0,
      // 链从「当前画面」开始：插槽显示自己所在的这一屏 → 第一层就判成环
      slotChain: [asString(screen.id)],
      slotOverrides: ctx.slotOverrides,
    }, treeInfo.tree, 0)))
  } else if (type === 'state') {
    body.push(h('div', { key: 'no-target', className: 'vibe-sk-face-empty' },
      h('strong', null, '这个状态变体还没有可继承的画面'),
      h('span', null, '在右栏给它选一个 target（被变体的画面）。')))
  } else {
    body.push(h('div', { key: 'no-root', className: 'vibe-sk-face-empty' },
      h('strong', null, '这屏没有元素树'),
      h('span', null, 'root 缺失或不是对象：导出 JSON 修一下，或删掉这屏重建。')))
  }
  inner.push(h('div', { key: 'body', className: 'vibe-sk-screen-body' }, body))
  if (type === 'state') {
    const stateLabel = SKETCH_STATE_LABELS[asString(screen.state)] || asString(screen.state)
    inner.push(h('div', { key: 'ribbon', className: 'vibe-sk-state-ribbon' },
      'state 变体 · ' + stateLabel + ' · ' + asString(screen.id)))
  }
  return h('div', props, inner)
}

/** popover 画面：渲染成绝对定位盒子，位置由 anchor 元素实测矩形 + placement 算（只有 ref/effect 碰 DOM）。 */
function SketchPopoverBox(props) {
  const boxRef = useRef(null)
  const ctx = props.ctx
  const screen = props.screen
  const anchor = asString(screen.anchor)
  const placement = asString(screen.placement) || 'bottom-start'
  const signature = ctx.doc

  sketchLayoutEffect(() => {
    const node = boxRef.current
    if (typeof document === 'undefined' || node === null || node === undefined) return undefined
    if (typeof node.getBoundingClientRect !== 'function') return undefined
    const world = ctx.worldRef !== null && ctx.worldRef !== undefined ? ctx.worldRef.current : null
    if (world === null || world === undefined || typeof world.getBoundingClientRect !== 'function') return undefined
    const worldRect = world.getBoundingClientRect()
    let anchorRect = null
    if (anchor !== '' && typeof world.querySelector === 'function') {
      const found = world.querySelector('[data-vibe-sk-path="' + anchor + '"]')
      if (found !== null && found !== undefined && typeof found.getBoundingClientRect === 'function') {
        anchorRect = found.getBoundingClientRect()
      }
    }
    // 画布缩放（R-50）：实测矩形是视觉尺寸，写回样式要换成布局尺寸（未缩放时系数 = 1）
    const layoutScale = sketchLayoutScaleOf(world, worldRect)
    const width = typeof node.offsetWidth === 'number' && node.offsetWidth > 0 ? node.offsetWidth : 220
    const height = typeof node.offsetHeight === 'number' && node.offsetHeight > 0 ? node.offsetHeight : 0
    const anchorLeft = anchorRect === null ? 0 : (anchorRect.left - worldRect.left) / layoutScale
    const anchorRight = anchorRect === null ? 0 : (anchorRect.right - worldRect.left) / layoutScale
    const anchorTop = anchorRect === null ? 0 : (anchorRect.top - worldRect.top) / layoutScale
    const anchorBottom = anchorRect === null ? 0 : (anchorRect.bottom - worldRect.top) / layoutScale
    let left = 24
    let top = 24
    if (anchorRect !== null) {
      left = anchorLeft
      top = anchorBottom + 6
      if (placement.slice(-4) === '-end') left = anchorRight - width
      if (placement.indexOf('top') === 0) top = anchorTop - height - 6
      if (placement.indexOf('right') === 0) {
        left = anchorRight + 6
        top = anchorTop
      }
      if (placement.indexOf('left') === 0) {
        left = anchorLeft - width - 6
        top = anchorTop
      }
    }
    const worldWidth = typeof worldRect.width === 'number' && worldRect.width > 0
      ? worldRect.width / layoutScale
      : width + 16
    left = Math.min(Math.max(8, left), Math.max(8, worldWidth - width - 8))
    top = Math.max(8, top)
    node.style.left = String(Math.round(left)) + 'px'
    node.style.top = String(Math.round(top)) + 'px'
    return undefined
  }, [signature, anchor, placement, ctx.worldRef])

  return h('div', {
    className: 'vibe-sk-popover-box',
    'data-vibe-sk-popover': asString(screen.id),
    ref: boxRef,
    style: { position: 'absolute', left: '0px', top: '0px' },
  }, sketchScreenShellVNode(ctx, screen))
}

/** 画面 vnode 分派：popover 走绝对定位盒子，其余直接是外壳。 */
function sketchScreenVNode(ctx, screen) {
  if (!isSketchObject(screen)) return null
  if (screen.type === 'popover') {
    return h(SketchPopoverBox, { key: 'popover-' + asString(screen.id), ctx, screen })
  }
  return sketchScreenShellVNode(ctx, screen)
}

/** 预览层：半透明遮罩 + 一层画面（modal / panel 居中或右侧，popover 按锚点定位）。 */
function sketchOverlayVNode(ctx, screen, topmost) {
  const backdropProps = {
    key: 'backdrop',
    className: 'vibe-sk-backdrop',
    'data-vibe-sk-backdrop': '',
  }
  if (topmost && typeof ctx.onBackdrop === 'function') backdropProps.onClick = ctx.onBackdrop
  return h('div', {
    key: 'overlay-' + asString(screen.id),
    className: 'vibe-sk-overlay vibe-sk-overlay--' + asString(screen.type),
    'data-vibe-sk-overlay': asString(screen.id),
  },
    h('div', backdropProps),
    sketchScreenVNode(ctx, screen),
  )
}

/** 拖拽标签（元素用 label / id；调色板用 role）。 */
function sketchDragLabelOf(doc, screenId, elId) {
  const treeInfo = sketchTreeOf(doc, screenId)
  if (treeInfo === null || treeInfo.tree === null) return asString(elId)
  const el = findElementById(treeInfo.tree, asString(elId))
  if (el === null) return asString(elId)
  const label = asString(el.label)
  return (label === '' ? asString(el.id) : label) + ' · ' + sketchTypeLabelOf(el)
}

/** 父容器里直接子元素的 wrapper 节点（`.vibe-sk-kids` 是唯一的子元素容器）。 */
function sketchKidsNodeOf(hostNode) {
  if (hostNode === null || hostNode === undefined) return null
  const children = hostNode.children
  if (children === null || children === undefined || typeof children.length !== 'number') return null
  for (let index = 0; index < children.length; index += 1) {
    const node = children[index]
    if (node !== null && node !== undefined && node.classList !== undefined && typeof node.classList.contains === 'function' && node.classList.contains('vibe-sk-kids')) return node
  }
  return null
}

/** 容器里的元素 wrapper 列表（只认 `.vibe-sk-el`）。 */
function sketchElementNodesOf(kidsNode) {
  const out = []
  if (kidsNode === null || kidsNode === undefined) return out
  const children = kidsNode.children
  if (children === null || children === undefined || typeof children.length !== 'number') return out
  for (let index = 0; index < children.length; index += 1) {
    const node = children[index]
    if (node !== null && node !== undefined && node.classList !== undefined && typeof node.classList.contains === 'function' && node.classList.contains('vibe-sk-el')) out.push(node)
  }
  return out
}

/**
 * 落点计算（拖拽核心）：命中最近的容器祖先 → 目标容器 + 插入下标 + 插入线矩形。
 * 规则：叶子元素 → 落到它的父容器；role 不能装 children（sketchCanContain）→ 继续上溯；
 * 不允许落到自己 / 自己的子树；都上溯不到 → 画面 root。
 * @returns {{ screenId: string, hostElId: string, hostEl: object, hostNode: object, index: number, line: object | null } | null}
 */
function sketchDropOf(canvas, world, clientX, clientY, input) {
  if (typeof document === 'undefined' || canvas === null || canvas === undefined) return null
  const doc = input.doc
  const tree = input.tree
  if (!isSketchObject(doc) || !isSketchObject(tree)) return null
  const screenId = asString(input.screenId)
  const draggedPath = asString(input.draggedPath)
  const point = typeof document.elementFromPoint === 'function' ? document.elementFromPoint(clientX, clientY) : null
  if (point === null || point === undefined || typeof point.closest !== 'function') return null
  if (typeof canvas.contains === 'function' && canvas.contains(point) !== true) return null
  // 先收集「指针下元素 → 画面 root」的 ancestor 链：路径是 `画面id/元素id` 的平铺语义 id，
  // 不能靠字符串前缀判断父子，只能用这条 DOM 链（与渲染结构一一对应）。
  const chain = []
  let cursor = point.closest('[data-vibe-sk-path]')
  while (cursor !== null && cursor !== undefined) {
    chain.push(cursor)
    cursor = cursor.parentElement !== null && cursor.parentElement !== undefined && typeof cursor.parentElement.closest === 'function'
      ? cursor.parentElement.closest('[data-vibe-sk-path]')
      : null
  }
  const pathOfNode = (node) => (node !== null && node !== undefined && typeof node.getAttribute === 'function'
    ? asString(node.getAttribute('data-vibe-sk-path'))
    : '')
  let hostEl = null
  let hostNode = null
  for (let index = 0; index < chain.length; index += 1) {
    const candidate = chain[index]
    const path = pathOfNode(candidate)
    const at = sketchPathOf(path)
    if (at === null || at.screenId !== screenId) continue
    // 不允许落到自己或自己的子树：链上出现被拖元素 = 这个候选在它的子树里
    const inDragged = draggedPath !== '' && chain.slice(index).some((node) => pathOfNode(node) === draggedPath)
    if (inDragged) continue
    const el = findElementById(tree, at.elId)
    if (el === null || !sketchCanContain(el.type)) continue
    hostEl = el
    hostNode = candidate
    break
  }
  if (hostEl === null || hostNode === null || hostNode === undefined) {
    // 没命中有容器：落到画面 root（"不允许落到 root 之外"）
    hostEl = tree
    hostNode = world !== null && world !== undefined && typeof world.querySelector === 'function'
      ? world.querySelector('[data-vibe-sk-path="' + screenId + '/' + asString(tree.id) + '"]')
      : null
    if (hostNode === null || hostNode === undefined) return null
  }
  const kidsNode = sketchKidsNodeOf(hostNode)
  const childNodes = sketchElementNodesOf(kidsNode)
  const flow = asString(hostEl.type) === 'hstack' ? 'row' : 'column'
  let index = childNodes.length
  for (let cursor = 0; cursor < childNodes.length; cursor += 1) {
    const rect = childNodes[cursor].getBoundingClientRect()
    const middle = flow === 'row' ? rect.left + rect.width / 2 : rect.top + rect.height / 2
    const value = flow === 'row' ? clientX : clientY
    if (value < middle) {
      index = cursor
      break
    }
  }
  const worldRect = world !== null && world !== undefined && typeof world.getBoundingClientRect === 'function'
    ? world.getBoundingClientRect()
    : { left: 0, top: 0 }
  // 画布缩放（R-50）：下面的坐标都来自实测矩形（视觉），写进世界层要换成布局尺寸
  const layoutScale = sketchLayoutScaleOf(world, worldRect)
  let line = null
  const refNode = childNodes.length > 0 ? (childNodes[index] === undefined ? childNodes[childNodes.length - 1] : childNodes[index]) : null
  if (refNode !== null && refNode !== undefined && typeof refNode.getBoundingClientRect === 'function') {
    const rect = refNode.getBoundingClientRect()
    if (flow === 'row') {
      line = {
        left: (index < childNodes.length ? rect.left : rect.right) - worldRect.left - 1,
        top: rect.top - worldRect.top,
        width: 3,
        height: Math.max(8, rect.height),
      }
    } else {
      line = {
        left: rect.left - worldRect.left,
        top: (index < childNodes.length ? rect.top : rect.bottom) - worldRect.top - 1,
        width: Math.max(20, rect.width),
        height: 3,
      }
    }
  } else if (typeof hostNode.getBoundingClientRect === 'function') {
    const rect = hostNode.getBoundingClientRect()
    line = flow === 'row'
      ? { left: rect.left - worldRect.left, top: rect.top - worldRect.top, width: 3, height: Math.max(20, rect.height) }
      : { left: rect.left - worldRect.left, top: rect.top - worldRect.top, width: Math.max(20, rect.width), height: 3 }
  }
  if (line !== null && line !== undefined && layoutScale !== 1) {
    line = {
      left: line.left / layoutScale,
      top: line.top / layoutScale,
      width: line.width / layoutScale,
      height: line.height / layoutScale,
    }
  }
  return {
    screenId,
    hostElId: asString(hostEl.id) === asString(tree.id) ? '' : asString(hostEl.id),
    hostEl,
    hostNode,
    index,
    line,
  }
}

/** 拖动 / 缩放手势的 pointermove（window 级；拖到画布外也能跟手）。 */
function sketchPointerMove(ctx, dragRef, event, ui) {
  const session = dragRef.current
  if (session === null || session === undefined || session.done === true) return
  const clientX = typeof event.clientX === 'number' ? event.clientX : 0
  const clientY = typeof event.clientY === 'number' ? event.clientY : 0
  const editor = ctx.editor
  if (session.kind === 'resize') {
    const maxWidth = Math.max(60, typeof session.parentW === 'number' && session.parentW > 0 ? session.parentW : session.startW)
    const width = Math.min(Math.max(40, session.startW + (clientX - session.x)), maxWidth)
    session.width = width
    if (Math.abs(width - session.startW) >= 1) session.moved = true
    // 画布缩放（R-50）：宽度是视觉值，写回 DOM / 渲染层要换成布局值；吸附仍按视觉比例算
    const layoutScale = typeof session.layoutScale === 'number' && session.layoutScale > 0 ? session.layoutScale : 1
    const layoutWidth = width / layoutScale
    const node = session.node
    if (node !== null && node !== undefined && node.style !== undefined) {
      node.style.width = String(Math.round(layoutWidth)) + 'px'
      node.style.flex = '0 0 auto'
    }
    ui.setResizeState({ path: asString(session.screenId) + '/' + asString(session.elId), width: layoutWidth })
    ui.setDragHint({ x: clientX + 14, y: clientY + 16, text: '宽度 ' + String(Math.round(layoutWidth)) + 'px → 松手吸附到档位（' + sketchTierOf(width, session.parentW) + '）' })
    if (typeof event.preventDefault === 'function') event.preventDefault()
    return
  }
  const distance = Math.abs(clientX - session.x) + Math.abs(clientY - session.y)
  if (session.moved !== true) {
    if (distance < SKETCH_DRAG_THRESHOLD) return
    session.moved = true
    ui.setDragging(true)
  }
  // 拖动路径上必须 preventDefault：否则浏览器会把拖动当文字选择（用户明确要求）
  if (typeof event.preventDefault === 'function') event.preventDefault()
  const canvas = ctx.canvasRef !== null && ctx.canvasRef !== undefined ? ctx.canvasRef.current : null
  const world = ctx.worldRef !== null && ctx.worldRef !== undefined ? ctx.worldRef.current : null
  const screenId = session.kind === 'palette' ? asString(editor.screenId) : asString(session.screenId)
  const treeInfo = sketchTreeOf(editor.document, screenId)
  ui.setGhost({
    x: clientX + 12,
    y: clientY + 10,
    text: session.kind === 'palette'
      ? '＋ ' + (asString(session.name) || asString(session.type))
      : '↕ ' + sketchDragLabelOf(editor.document, session.screenId, session.elId),
  })
  const drop = treeInfo !== null && treeInfo.tree !== null && canvas !== null
    ? sketchDropOf(canvas, world, clientX, clientY, {
      doc: editor.document,
      screenId: treeInfo.treeId,
      tree: treeInfo.tree,
      draggedPath: session.kind === 'move' ? asString(session.screenId) + '/' + asString(session.elId) : '',
    })
    : null
  session.drop = drop
  ui.setDropRect(drop !== null && drop.line !== null && drop.line !== undefined ? drop.line : null)
  ui.setDragHint({
    x: clientX + 14,
    y: clientY + 16,
    text: drop === null
      ? '拖到画面里的容器上再松手'
      : '松手放到 ' + (drop.hostElId === '' ? '画面根' : drop.hostElId) + ' 第 ' + String(drop.index + 1) + ' 位',
  })
}

/** 手势结束：commit 意图（moveNode / insertNode / setSize），并清掉拖动视觉。 */
function sketchPointerUp(ctx, dragRef, ui) {
  const session = dragRef.current
  ui.setGhost(null)
  ui.setDropRect(null)
  ui.setDragHint(null)
  ui.setDragging(false)
  if (session === null || session === undefined || session.done === true) return
  const editor = ctx.editor
  if (session.kind === 'resize') {
    dragRef.current = null
    if (session.node !== null && session.node !== undefined && session.node.style !== undefined) {
      session.node.style.width = ''
      session.node.style.flex = ''
    }
    ui.setResizeState(null)
    // 只是点了一下手柄（没真的拖动）就不落一次「没变化」的撤销点
    if (session.moved !== true) return
    const tier = sketchTierOf(session.width, session.parentW)
    const treeInfo = sketchTreeOf(editor.document, asString(session.screenId))
    const target = treeInfo !== null && treeInfo.tree !== null ? findElementById(treeInfo.tree, asString(session.elId)) : null
    const currentSizing = target !== null ? sketchSizingOf(target) : ''
    if (currentSizing === tier) return
    const changed = editor.setSizing({ screenId: asString(session.screenId), elId: asString(session.elId), sizing: tier })
    if (changed === true) editor.flash('layout.sizing = ' + tier + '（意图档位，不是像素）')
    return
  }
  dragRef.current = null
  if (session.moved !== true) {
    // 没拖动：元素在 pointerdown 已经选中；调色板 chip 的 click 会走兜底新增。
    return
  }
  const drop = session.drop
  if (drop === undefined || drop === null) {
    editor.flash('没有可放置的位置：拖到画面里的元素或容器上再松手。')
    if (session.kind === 'palette') dragRef.current = { kind: 'palette', done: true }
    return
  }
  if (session.kind === 'palette') {
    dragRef.current = { kind: 'palette', done: true }
    const changed = editor.insertNode({ screenId: drop.screenId, hostElId: drop.hostElId, index: drop.index, type: asString(session.type), variant: asString(session.variant) })
    if (changed === true) {
      editor.flash('新增 ' + (asString(session.name) || asString(session.type)) + ' → ' + (drop.hostElId === '' ? '画面根' : drop.hostElId) + ' 第 ' + String(drop.index + 1) + ' 位')
    }
    return
  }
  const changed = editor.moveNode({ screenId: drop.screenId, elId: asString(session.elId), hostElId: drop.hostElId, index: drop.index })
  if (changed === true) {
    editor.flash('移动 ' + asString(session.elId) + ' → ' + (drop.hostElId === '' ? '画面根' : drop.hostElId) + ' 第 ' + String(drop.index + 1) + ' 位（只改顺序 / 容器）')
  }
}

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
