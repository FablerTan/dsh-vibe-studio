/**
 * dsh-vibe-studio — client View：示意图画布 · SCREENS 段
 *
 * 窗栏 / 画面外壳（六型）/ 弹层 / popover 与整屏 vnode。
 * 结构迁移批次 3 起从 `sketch-canvas.js` 纯搬运而来（行为零变化）；段间调用靠同一 factory 作用域
 * （函数声明整体提升），段内不持有跨段状态。
 */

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
