/**
 * dsh-vibe-studio — sketches 能力 View：组件库调色板（role 词表 → 可拖 chip）
 *
 * 两件事，都只落「意图」：
 * 1. 按下 chip 即把 `{kind:'palette', role, x, y}` 写进 SketchPanel 创建的共享 drag ref ——
 *    画布上的 window 级 pointermove 发现这种会话后走同一套落点计算，松手调 `editor.insertNode`；
 * 2. chip 单击（没拖动）= 兜底新增：插到选中元素（能装 children 时）或画面 root 的末尾。
 *
 * 不在这里做 DOM 测量、不写坐标：落点 / 插入线全由画布负责。
 */

/** 词表分组的中文名（仅展示；分组键仍取契约 SKETCH_ROLES 的键）。 */
const SKETCH_PALETTE_GROUP_LABELS = {
  layout: '布局',
  nav: '导航',
  text: '文本',
  data: '数据',
  form: '表单',
  action: '操作',
  feedback: '反馈',
}

/**
 * 兜底新增的宿主：选中元素能装 children → 它；否则它的父容器；都没有 → 画面 root。
 * @returns {{ screenId: string, hostElId: string, index: number } | null}
 */
function sketchFallbackHostOf(editor) {
  const doc = editor.document
  if (doc === null) return null
  const activeScreen = sketchActiveScreenOf(editor)
  if (activeScreen === null) return null
  const treeInfo = sketchTreeOf(doc, activeScreen.id)
  if (treeInfo === null || treeInfo.tree === null) return null
  const screenId = treeInfo.treeId
  const root = treeInfo.tree
  const selected = sketchSelectedOf(editor)
  if (selected !== null && isSketchObject(selected.screen) && asString(selected.screen.id) === screenId && isSketchObject(selected.el)) {
    const el = selected.el
    if (asString(el.id) !== asString(root.id) && sketchCanContain(el.role)) {
      return { screenId, hostElId: asString(el.id), index: Array.isArray(el.children) ? el.children.length : 0 }
    }
    const parent = findParentOf(root, asString(el.id))
    if (parent !== null) {
      const host = parent.parent
      return {
        screenId,
        hostElId: asString(host.id) === asString(root.id) ? '' : asString(host.id),
        index: Array.isArray(host.children) ? host.children.length : 0,
      }
    }
  }
  return { screenId, hostElId: '', index: Array.isArray(root.children) ? root.children.length : 0 }
}

/** 组件库：按 role 分组画 chips；按下开始拖，单击（未拖动）兜底新增到选中容器末尾。 */
function SketchPalette(props) {
  const editor = sketchSafeEditor(props.editor)
  const ownDragRef = useRef(null)
  const dragRef = props.dragRef !== null && props.dragRef !== undefined ? props.dragRef : ownDragRef
  const disabled = editor.mode === SKETCH_MODE_PREVIEW || editor.document === null
  const groups = sketchPaletteGroups()

  const onChipPointerDown = (event, role) => {
    if (disabled) return
    if (event !== null && event !== undefined && typeof event === 'object') {
      if (typeof event.button === 'number' && event.button !== 0) return
      // 按下即进入「可能拖动」状态：先挡掉文字选择，超过阈值后画布接管
      if (typeof event.preventDefault === 'function') event.preventDefault()
    }
    dragRef.current = {
      kind: 'palette',
      role: asString(role),
      x: event !== null && event !== undefined && typeof event.clientX === 'number' ? event.clientX : 0,
      y: event !== null && event !== undefined && typeof event.clientY === 'number' ? event.clientY : 0,
      moved: false,
      done: false,
    }
  }

  const onChipClick = (role) => {
    const session = dragRef.current
    dragRef.current = null
    // 刚拖过（画布已经 insertNode）→ 不再走兜底新增
    if (session !== null && session !== undefined && session.done === true) return
    if (disabled) {
      editor.flash('预览模式 / 没有打开草图时不能新增元素：先切回「编辑」。')
      return
    }
    const host = sketchFallbackHostOf(editor)
    if (host === null) {
      editor.flash('这一屏没有自己的元素树（状态变体）：切到它继承的画面再拖组件。')
      return
    }
    const changed = editor.insertNode({ screenId: host.screenId, hostElId: host.hostElId, index: host.index, role: asString(role) })
    if (changed === true) {
      editor.flash('新增 ' + asString(role) + ' → ' + (host.hostElId === '' ? '画面根' : host.hostElId) + ' 末尾')
    }
  }

  return h('div', { className: 'vibe-sk-palette', 'data-vibe-sk-palette': '' },
    disabled ? h('div', { className: 'vibe-sk-sec-hint' }, '预览模式 / 未打开草图：切回「编辑」才能拖组件。') : null,
    groups.map((group) => h('div', { key: asString(group.group), className: 'vibe-sk-pal-group' },
      h('div', { className: 'vibe-sk-pal-group-title' }, (SKETCH_PALETTE_GROUP_LABELS[group.group] || asString(group.group)) + ' · ' + asString(group.group)),
      h('div', { className: 'vibe-sk-chips' }, (Array.isArray(group.roles) ? group.roles : []).map((role) => h('span', {
        key: asString(role),
        className: 'vibe-sk-chip',
        'data-vibe-sk-role': asString(role),
        title: asString(role) + '：拖进画布放到任意容器里，或点一下加到选中容器末尾',
        onPointerDown: (event) => onChipPointerDown(event, role),
        onClick: () => onChipClick(role),
      }, asString(role)))),
    )),
  )
}
