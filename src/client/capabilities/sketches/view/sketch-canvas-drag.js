/**
 * dsh-vibe-studio — client View：示意图画布 · DRAG 段
 *
 * 拖拽与放置：落点计算 / 指针移动 / 松手提交。
 * 结构迁移批次 3 起从 `sketch-canvas.js` 纯搬运而来（行为零变化）；段间调用靠同一 factory 作用域
 * （函数声明整体提升），段内不持有跨段状态。
 */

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
