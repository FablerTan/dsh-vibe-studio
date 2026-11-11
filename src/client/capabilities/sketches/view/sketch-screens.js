/**
 * dsh-vibe-studio — sketches 能力 View：左栏「画面列表 + 元素树」
 *
 * 画面列表：六型画面 + entry 标记 + state 变体关系（title 属性里带 target）；点一行 = `selectScreen`。
 * 元素树：当前画面的元素树（state 画面画它继承的 target 的树），点一行 = `selectElement`。
 * 纯展示 + 两个动作，不取数、不改 document。
 */

/** 画面行的辅助文案（title 属性：画面 id + 类型 + state 关系）。 */
function sketchScreenHintOf(screen) {
  const bits = [asString(screen.id), asString(screen.type)]
  if (screen.type === 'state') bits.push('state=' + asString(screen.state), 'target=' + asString(screen.target))
  if (screen.type === 'popover') bits.push('anchor=' + (asString(screen.anchor) || '未声明'))
  return bits.join(' · ')
}

/** 元素树的一行（递归；缩进用 padding，不嵌 DOM 层级以保持点击区域整行）。 */
function sketchTreeRowVNode(props) {
  const row = props.row
  const selected = props.selectedPath === props.path
  return h('button', {
    key: props.path,
    type: 'button',
    className: 'vibe-sk-tree-row',
    'data-vibe-sk-tree-el': asString(row.el.id),
    'data-active': selected ? 'true' : 'false',
    style: { paddingLeft: String(2 + props.depth * 10) + 'px' },
    title: props.path + ' · ' + sketchTypeLabelOf(row.el) + (asString(row.el.role) === '' ? '' : ' · role=' + asString(row.el.role)),
    'data-vibe-sk-tree-type': sketchTypeLabelOf(row.el),
    ...(asString(row.el.type) === 'screen' ? { 'data-vibe-sk-tree-slot': asString(row.el.screen) || '?' } : {}),
    onClick: () => props.onSelect(props.path),
  },
    h('span', { className: 'vibe-sk-tree-role' }, sketchTypeLabelOf(row.el)),
    h('span', { className: 'vibe-sk-tree-label' }, asString(row.el.label) === '' ? asString(row.el.id) : asString(row.el.label)),
    // 插槽：树里直接标出「显示哪一屏」，不用点开检查器也知道（悬空显示「？」）
    asString(row.el.type) === 'screen'
      ? h('span', { className: 'vibe-sk-tree-slot' }, '→ ' + (asString(row.el.screen) || '？'))
      : null,
  )
}

/** 递归收集元素行（先序；返回平铺数组，便于一次渲染）。 */
function sketchTreeRowsOf(root, depth, out) {
  const rows = out === undefined ? [] : out
  if (!isSketchObject(root)) return rows
  rows.push({ el: root, depth })
  for (const child of Array.isArray(root.children) ? root.children : []) {
    if (!isSketchObject(child)) continue
    sketchTreeRowsOf(child, depth + 1, rows)
  }
  return rows
}

/** 左栏两个页签共用的取数（当前文档 / 画面 / 元素树 / 选中路径）。 */
function sketchLeftRailData(editor) {
  const doc = editor.document
  const screens = doc !== null && Array.isArray(doc.screens) ? doc.screens.filter((screen) => isSketchObject(screen)) : []
  const activeId = doc === null ? '' : asString(editor.screenId)
  const selection = editor.selection
  const selectedPath = selection === null ? '' : asString(selection.screenId) + '/' + asString(selection.elId)
  const treeInfo = doc === null ? null : sketchTreeOf(doc, activeId)
  const treeRows = treeInfo !== null && treeInfo.tree !== null ? sketchTreeRowsOf(treeInfo.tree, 0) : []
  return { doc, screens, activeId, selectedPath, treeInfo, treeRows }
}

/**
 * 左栏「画面」页签的内容（R-48 / 提案 0043）：画面列表 + 「＋ 新画面」。
 * 页签条在 sketch-panel，本组件只画内容区；新建画面后由会话把页签切回这里。
 */
function SketchScreenList(props) {
  const editor = sketchSafeEditor(props.editor)
  const data = sketchLeftRailData(editor)
  const screenList = data.screens.length === 0
    ? h('div', { className: 'vibe-sk-sec-hint' }, data.doc === null ? '还没有打开草图。' : '这份草图没有画面：在右栏「新增画面」里加一屏。')
    : h('div', { className: 'vibe-sk-screens' }, data.screens.map((screen) => h('button', {
      key: asString(screen.id),
      type: 'button',
      className: 'vibe-sk-screen-btn',
      'data-vibe-sk-screen': asString(screen.id),
      'data-active': asString(screen.id) === data.activeId ? 'true' : 'false',
      title: sketchScreenHintOf(screen),
      onClick: () => editor.selectScreen(asString(screen.id)),
    },
      h('span', { className: 'vibe-sk-screen-type' }, asString(screen.type)),
      h('span', { className: 'vibe-sk-screen-title' }, asString(screen.title) || asString(screen.id)),
      data.doc !== null && asString(data.doc.entry) === asString(screen.id)
        ? h('span', { className: 'vibe-sk-screen-star', title: 'entry 画面（预览从这里开始）' }, '★')
        : h('span', { className: 'vibe-sk-screen-id' }, asString(screen.id)),
    )))

  return h('div', { className: 'vibe-sk-sec', 'data-vibe-sk-screens-section': '' },
    h('div', { className: 'vibe-sk-sec-head' },
      h('span', null, '画面（' + String(data.screens.length) + '）'),
      h('button', {
        type: 'button',
        className: 'vibe-sk-mini',
        'data-vibe-sk-add-screen': '',
        title: '新增一个 window 画面（类型可在右栏改）',
        onClick: () => editor.addScreen({ type: 'window', title: '' }),
      }, '＋ 新画面'),
    ),
    screenList,
  )
}

/**
 * 左栏「元素树」页签的内容（R-48）：当前画面的层级树（state 画面画它继承的 target 的树）。
 * 点一行 = 选中画布上那个元素；搜索词不跨页签保留（条件渲染的已知取舍）。
 */
function SketchLayerTree(props) {
  const editor = sketchSafeEditor(props.editor)
  const data = sketchLeftRailData(editor)
  const treeInfo = data.treeInfo

  let treeBody
  if (treeInfo === null) {
    treeBody = h('div', { className: 'vibe-sk-sec-hint' }, '没有当前画面。')
  } else if (treeInfo.tree === null) {
    treeBody = h('div', { className: 'vibe-sk-sec-hint' },
      treeInfo.screen !== null && treeInfo.screen.type === 'state'
        ? 'state 画面没有自己的 root：它继承「' + (asString(treeInfo.treeId) || '未设置 target') + '」的元素树；先给它选一个 target。'
        : '这屏没有元素树（root 缺失）。')
  } else {
    treeBody = h('div', { className: 'vibe-sk-tree' }, data.treeRows.map((row) => sketchTreeRowVNode({
      key: asString(row.el.id),
      row,
      depth: row.depth,
      path: String(treeInfo.treeId) + '/' + asString(row.el.id),
      selectedPath: data.selectedPath,
      onSelect: (path) => {
        const at = sketchPathOf(path)
        if (at === null) return
        editor.selectElement(at.screenId, at.elId)
      },
    })))
  }

  return h('div', { className: 'vibe-sk-sec', 'data-vibe-sk-tree-section': '' },
    h('div', { className: 'vibe-sk-sec-head' },
      h('span', null, '元素树'),
      h('span', { className: 'vibe-sk-sec-hint' }, treeInfo !== null && treeInfo.tree !== null ? String(data.treeRows.length) + ' 个元素' : ''),
    ),
    treeBody,
  )
}
