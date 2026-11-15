/**
 * dsh-vibe-studio — client View：标注检索浮层（R-78 / 提案 0074）
 *
 * `/` 技能与 `@` 页面的候选**不再排进文档流**（v0.64.0 的做法会把输入框下面的内容顶下去）：
 * 现在挂在画布根（`.vibe-ui-canvas`，`position: relative`）上绝对定位，坐标由输入框量出来，
 * 正好落在触发符号那一行旁边。挂画布根而不是输入框旁边，是因为下半区是滚动容器
 * （`.vibe-ui-stage-below` 有 `overflow: auto`），浮层留在里面会被裁在容器边缘。
 *
 * 分工：量测（DOM）在这里，夹取 / 上下翻转在 model/mention-anchor.js，键盘与写回在 ViewModel。
 */

/**
 * 检索下拉（读面一份，两处输入框共用）：`/` 列本项目技能，`@` 列同级其他页面。
 *
 * 选择用 `onMouseDown` 阻止默认行为：否则输入框先失焦、这一下点击会被吞掉。
 */
function UiMentionMenu(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const kind = source.kind === 'skill' ? 'skill' : 'page'
  const options = Array.isArray(source.options) ? source.options : []
  const index = Number.isInteger(source.index) ? source.index : 0
  const onPick = typeof source.onPick === 'function' ? source.onPick : uiNoop
  const onHover = typeof source.onHover === 'function' ? source.onHover : uiNoop
  // 读面降级说明（skillsError）：只在技能清单且不为空时多一行，正常路径不占位。
  const note = kind === 'skill' && typeof source.note === 'string' ? source.note : ''
  const text = UI_TEXT.mention
  return h('div', {
    className: 'vibe-ui-mention',
    'data-vibe-ui-mention': kind,
    role: 'listbox',
    'aria-label': kind === 'skill' ? text.skillTitle : text.pageTitle,
  },
  h('div', { className: 'vibe-ui-mention-head' },
    h('span', { className: 'vibe-ui-mention-title' }, kind === 'skill' ? text.skillTitle : text.pageTitle),
    h('span', { className: 'vibe-ui-mention-count' }, String(options.length)),
    h('span', { className: 'vibe-ui-mention-keys' }, text.hint),
  ),
  options.length === 0
    ? h('p', {
      className: 'vibe-ui-mention-empty',
      'data-vibe-ui-mention-empty': '',
      title: kind === 'skill' ? text.emptySkill : text.emptyPage,
    }, kind === 'skill' ? text.emptySkill : text.emptyPage)
    : h('ul', { className: 'vibe-ui-mention-list' }, options.map((option, at) => h('li', { key: option.id },
      h('button', {
        type: 'button',
        className: 'vibe-ui-mention-option',
        role: 'option',
        'aria-selected': at === index ? 'true' : 'false',
        'data-vibe-ui-mention-option': option.id,
        'data-active': at === index ? 'true' : 'false',
        title: option.hint === '' ? option.label : option.hint,
        onMouseDown: (event) => {
          if (event !== null && event !== undefined && typeof event.preventDefault === 'function') event.preventDefault()
        },
        onMouseEnter: () => onHover(at),
        onClick: () => onPick(at),
      },
      h('span', { className: 'vibe-ui-mention-label' }, option.label),
      h('code', { className: 'vibe-ui-mention-id' }, (kind === 'skill' ? UI_MENTION_TRIGGER_SKILL : UI_MENTION_TRIGGER_PAGE) + option.id),
      option.hint === '' ? null : h('span', { className: 'vibe-ui-mention-hint' }, option.hint),
      ))),
  ),
  note === '' ? null : h('p', { className: 'vibe-ui-mention-foot', 'data-vibe-ui-mention-note': '' }, note),
  h('p', { className: 'vibe-ui-mention-foot' }, kind === 'skill' ? text.skillHint : text.pageHint),
  )
}

/**
 * 把算式结果落成内联样式（数字 = px，React 与探针读同一份值）。
 * 朝上时钉 `bottom`、朝下时钉 `top`：菜单内容比上限矮时也贴着光标那一行（不留缝）。
 */
function uiMentionStyleOf(placement) {
  const style = {
    left: placement.left,
    width: placement.width,
    maxHeight: placement.maxHeight,
  }
  if (placement.placement === 'above') style.bottom = placement.bottom
  else style.top = placement.top
  return style
}

/**
 * 量出光标在画布坐标系里的位置（浮层贴符号的关键）。
 *
 * 做法是「镜像量测」：用与 textarea 同字体 / 同宽 / 同换行规则的隐藏 div 重排
 * 「光标前的文本 + 一个零宽标记」，读标记的 offsetLeft / offsetTop 就是光标相对文本内容左上角的偏移；
 * 再叠上输入框相对画布的位置、边框与内边距，减掉输入框自己的 scrollLeft / scrollTop。
 *
 * 探针 / 非浏览器环境没有真实布局：拿不到节点或其尺寸时返回 null，浮层退回画布左上（不挡输入）。
 *
 * @param {any} node 正在输入的 textarea
 * @param {number} at 光标位置（字符下标）
 * @returns {{ x: number, y: number, lineHeight: number, bounds: { width: number, height: number } } | null}
 */
function uiMentionAnchorOf(node, at) {
  if (node === null || node === undefined || typeof node.getBoundingClientRect !== 'function') return null
  const canvas = typeof node.closest === 'function' ? node.closest('[data-vibe-ui-canvas]') : null
  if (canvas === null || canvas === undefined || typeof canvas.getBoundingClientRect !== 'function') return null
  const doc = node.ownerDocument
  const view = doc !== null && doc !== undefined && doc.defaultView !== null && doc.defaultView !== undefined ? doc.defaultView : null
  if (view === null || typeof view.getComputedStyle !== 'function' || doc.body === null || doc.body === undefined) return null
  try {
    const rect = node.getBoundingClientRect()
    const base = canvas.getBoundingClientRect()
    const canvasStyle = view.getComputedStyle(canvas)
    // 绝对定位的包含块 = 画布的**内边距盒**：含 padding、不含 border，
    // 所以只减画布的边框（不减 padding），左右上下才对得上 left / bottom。
    const canvasBorderLeft = Number.parseFloat(canvasStyle.borderLeftWidth) || 0
    const canvasBorderTop = Number.parseFloat(canvasStyle.borderTopWidth) || 0
    const canvasBorderRight = Number.parseFloat(canvasStyle.borderRightWidth) || 0
    const canvasBorderBottom = Number.parseFloat(canvasStyle.borderBottomWidth) || 0
    const style = view.getComputedStyle(node)
    const paddingLeft = Number.parseFloat(style.paddingLeft) || 0
    const paddingTop = Number.parseFloat(style.paddingTop) || 0
    const paddingRight = Number.parseFloat(style.paddingRight) || 0
    const borderLeft = Number.parseFloat(style.borderLeftWidth) || 0
    const borderTop = Number.parseFloat(style.borderTopWidth) || 0
    const lineHeight = Number.parseFloat(style.lineHeight) || 0
    const text = typeof node.value === 'string' ? node.value : ''
    const caret = Number.isInteger(at) ? Math.min(Math.max(at, 0), text.length) : text.length
    // 镜像：宽度取输入框内容宽度，字体 / 换行规则照抄，才能得到同样的行内位置。
    const mirror = doc.createElement('div')
    mirror.setAttribute('aria-hidden', 'true')
    mirror.style.position = 'absolute'
    mirror.style.top = '0'
    mirror.style.left = '0'
    mirror.style.visibility = 'hidden'
    mirror.style.pointerEvents = 'none'
    mirror.style.boxSizing = 'border-box'
    mirror.style.width = String(Math.max((typeof node.clientWidth === 'number' ? node.clientWidth : rect.width) - paddingLeft - paddingRight, 0)) + 'px'
    mirror.style.padding = '0'
    mirror.style.border = '0'
    mirror.style.whiteSpace = 'pre-wrap'
    mirror.style.wordBreak = 'break-word'
    mirror.style.font = style.font
    mirror.style.fontFamily = style.fontFamily
    mirror.style.fontSize = style.fontSize
    mirror.style.fontWeight = style.fontWeight
    mirror.style.fontStyle = style.fontStyle
    mirror.style.letterSpacing = style.letterSpacing
    mirror.style.lineHeight = style.lineHeight
    mirror.appendChild(doc.createTextNode(text.slice(0, caret)))
    const marker = doc.createElement('span')
    marker.textContent = '\u200b'
    mirror.appendChild(marker)
    doc.body.appendChild(mirror)
    const offsetX = marker.offsetLeft
    const offsetY = marker.offsetTop
    doc.body.removeChild(mirror)
    return {
      x: rect.left - (base.left + canvasBorderLeft) + borderLeft + paddingLeft + offsetX - (node.scrollLeft || 0),
      y: rect.top - (base.top + canvasBorderTop) + borderTop + paddingTop + offsetY - (node.scrollTop || 0),
      lineHeight: lineHeight > 0 ? lineHeight : 18,
      bounds: {
        width: Math.max(base.width - canvasBorderLeft - canvasBorderRight, 0),
        height: Math.max(base.height - canvasBorderTop - canvasBorderBottom, 0),
      },
    }
  } catch {
    /* 量测失败只影响位置：浮层退回画布左上，输入与写回不受影响 */
    return null
  }
}

/**
 * 画布根上的检索浮层：位置来自 VM 记下的锚点（输入时量好），尺寸夹取在 model 里。
 * 没有检索态时什么都不渲染——两处输入框共用这一个浮层，不再各自排一份。
 */
function UiMentionLayer(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const ui = uiIsObject(source.ui) ? source.ui : null
  if (ui === null) return null
  const mention = uiIsObject(ui.mention) ? ui.mention : null
  if (mention === null) return null
  const anchor = uiIsObject(ui.mentionAnchor) ? ui.mentionAnchor : null
  const placement = uiMentionPlacementOf({
    caret: anchor,
    bounds: anchor !== null && uiIsObject(anchor.bounds) ? anchor.bounds : null,
  })
  const options = Array.isArray(ui.mentionOptions) ? ui.mentionOptions : []
  const index = Number.isInteger(ui.mentionIndex) ? ui.mentionIndex : 0
  const onPick = typeof ui.applyMention === 'function' ? ui.applyMention : uiNoop
  const onHover = (at) => {
    if (typeof ui.mentionMove === 'function') ui.mentionMove(at - index)
  }
  return h('div', {
    className: 'vibe-ui-mention-layer',
    'data-vibe-ui-mention-layer': placement.placement === 'above' ? 'above' : 'below',
    style: uiMentionStyleOf(placement),
  },
  h(UiMentionMenu, {
    kind: mention.kind,
    options,
    index,
    note: uiAsString(ui.skillsError),
    onPick,
    onHover,
  }),
  )
}
