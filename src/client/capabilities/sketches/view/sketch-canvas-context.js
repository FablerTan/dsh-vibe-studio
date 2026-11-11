/**
 * dsh-vibe-studio — client View：示意图画布 · CONTEXT 段
 *
 * 编辑器上下文 / 几何换算 / 选择与问题标记 / 列表与树的行数据。
 * 结构迁移批次 3 起从 `sketch-canvas.js` 纯搬运而来（行为零变化）；段间调用靠同一 factory 作用域
 * （函数声明整体提升），段内不持有跨段状态。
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
