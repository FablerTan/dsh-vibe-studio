/**
 * dsh-vibe-studio — client View：示意图画布 · FACES 段
 *
 * 元素内容脸（列表 / 表格 / KV / 树 / 图表 / 状态卡 / 插槽）与元素 vnode。
 * 结构迁移批次 3 起从 `sketch-canvas.js` 纯搬运而来（行为零变化）；段间调用靠同一 factory 作用域
 * （函数声明整体提升），段内不持有跨段状态。
 */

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
