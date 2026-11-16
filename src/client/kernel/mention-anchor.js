/**
 * dsh-vibe-studio — client kernel：检索浮层的坐标换算（R-78 / 提案 0074；R-79 上移 kernel；R-82 加可视裁剪盒）
 *
 * 只做纯算术：把「光标点 + 可视裁剪盒 + 包含块尺寸」换算成浮层的 left / top / width / maxHeight，
 * 并决定朝上还是朝下（v0.65.1 起默认朝上：输入框住在画布下半区，上方能给的高度更多）。
 *
 * 坐标系一律是**包含块的内边距盒**（绝对定位的包含块就是它）：朝下给 `top`、朝上给 `bottom`，
 * 这样菜单内容比上限矮时也贴着光标那一行，不会在中间留一条缝。
 *
 * v0.69.0（R-82）起多了两个可选入参，让任务正文（下拉挂在输入框这个「小包含块」里、又要按抽屉的
 * 可视区域限高）复用同一份算式：
 *  - `inset`：可视裁剪盒左上角相对包含块内边距盒的偏移（缺省 `{0,0}` = 老语义，画布就是这种情况；
 *    任务正文的裁剪盒是抽屉，所以这里可能是负数——抽屉顶边在输入框壳上方）；
 *  - `container`：包含块自身尺寸（朝上时 `bottom` 要从包含块底边算起；缺省取 `bounds`）。
 *
 * DOM 量测在 `mention-caret.js`，判据与夹取在这里，所以探针不需要真 DOM 也能断言边界行为。
 */

/** 浮层理想宽度（画布更窄时跟着缩，但不小于最小宽度）。 */
const UI_MENTION_WIDTH = 320
const UI_MENTION_MIN_WIDTH = 200
/** 与光标所在行的间距、可视盒内边距。 */
const UI_MENTION_GAP = 6
const UI_MENTION_INSET = 8
/** 高度：理想上限（列表自己再滚）与「这一侧放不放得下」的判据高度。 */
const UI_MENTION_MAX_HEIGHT = 240
const UI_MENTION_MIN_HEIGHT = 96

/** 数字兜底（NaN / 缺省 / 负数都当 0，避免把浮层算到可视盒外）。 */
function uiMentionNumberOf(value, fallback) {
  const number = typeof value === 'number' && Number.isFinite(value) ? value : fallback
  return number
}

/** 取 `{left, top}` 形状的偏移（缺省 / 坏形状都当 0；**允许负数**：可视盒可能比包含块更靠上 / 靠左）。 */
function uiMentionOffsetOf(value) {
  const source = value !== null && typeof value === 'object' ? value : {}
  return {
    left: uiMentionNumberOf(source.left, 0),
    top: uiMentionNumberOf(source.top, 0),
  }
}

/**
 * 由光标点算出浮层矩形。
 *
 * @param {{
 *   caret?: { x?: number, y?: number, lineHeight?: number },
 *   bounds?: { width?: number, height?: number },
 *   inset?: { left?: number, top?: number },
 *   container?: { width?: number, height?: number },
 * }} input 光标点、可视裁剪盒、包含块尺寸（都是包含块内边距盒坐标）
 * @returns {{ left: number, top: number, bottom: number, width: number, maxHeight: number, placement: 'below' | 'above' }}
 *   `top` 只在朝下时有值、`bottom` 只在朝上有值（另一个是 null）
 */
function uiMentionPlacementOf(input) {
  const source = input !== null && typeof input === 'object' ? input : {}
  const caret = source.caret !== null && typeof source.caret === 'object' ? source.caret : {}
  const bounds = source.bounds !== null && typeof source.bounds === 'object' ? source.bounds : {}
  const inset = uiMentionOffsetOf(source.inset)
  const x = Math.max(uiMentionNumberOf(caret.x, 0), 0)
  const y = Math.max(uiMentionNumberOf(caret.y, 0), 0)
  const lineHeight = Math.max(uiMentionNumberOf(caret.lineHeight, 18), 1)
  const boundsWidth = Math.max(uiMentionNumberOf(bounds.width, 0), 0)
  const boundsHeight = Math.max(uiMentionNumberOf(bounds.height, 0), 0)
  const boundsLeft = inset.left
  const boundsTop = inset.top
  const containerHeight = Math.max(uiMentionNumberOf(source.container !== null && typeof source.container === 'object' ? source.container.height : undefined, boundsHeight), 0)
  // 宽度：按可视盒可用宽度收；窄到放不下最小宽度时就用可用宽度（宁可窄，也别横向溢出）。
  const roomWidth = boundsWidth - UI_MENTION_INSET * 2
  const width = Math.max(Math.min(UI_MENTION_WIDTH, roomWidth > 0 ? roomWidth : UI_MENTION_MIN_WIDTH), UI_MENTION_MIN_WIDTH)
  const minLeft = boundsLeft + UI_MENTION_INSET
  const maxLeft = boundsLeft + boundsWidth - width - UI_MENTION_INSET
  const left = Math.min(Math.max(x, minLeft), maxLeft > minLeft ? maxLeft : minLeft)
  // 垂直：**默认朝上**（输入框在下半区，往上给的高度更多，一屏能看全更多候选）；
  // 上方放不下判据高度、且下方更宽裕时才翻到光标下方。
  const below = y + lineHeight + UI_MENTION_GAP
  const spaceBelow = Math.max(boundsTop + boundsHeight - UI_MENTION_INSET - below, 0)
  const spaceAbove = Math.max(y - UI_MENTION_GAP - (boundsTop + UI_MENTION_INSET), 0)
  const placement = spaceAbove >= UI_MENTION_MIN_HEIGHT || spaceAbove >= spaceBelow ? 'above' : 'below'
  const space = placement === 'above' ? spaceAbove : spaceBelow
  const maxHeight = Math.max(Math.min(UI_MENTION_MAX_HEIGHT, space), Math.min(UI_MENTION_MIN_HEIGHT, Math.max(space, 0)))
  // 朝上时底边贴着光标上一行（bottom = 包含块底边到光标上一行的距离），朝下时顶边贴着光标下一行。
  // 朝上给 bottom（底边钉在光标上一行，菜单多高都不留缝）；朝下给 top。
  const anchorBottom = Math.max(containerHeight - (y - UI_MENTION_GAP), 0)
  return {
    left: Math.round(left),
    width: Math.round(width),
    maxHeight: Math.round(maxHeight),
    placement,
    top: placement === 'below' ? Math.round(below) : null,
    bottom: placement === 'above' ? Math.round(anchorBottom) : null,
  }
}

/**
 * 锚点 → 浮层落位与内联样式（sketches 画布浮层与 tasks 正文下拉共用这一份）。
 * 朝上钉 `bottom`、朝下钉 `top`：菜单内容比上限矮时也贴着光标那一行（不留缝）。
 *
 * @param {{ x?: number, y?: number, lineHeight?: number, bounds?: any, inset?: any, container?: any } | null} anchor
 *   `mention-caret.js` 量出来的锚点；null = 没量到（按 0,0 落位，调用方自己决定要不要渲染）
 * @returns {{ place: 'above' | 'below', style: { left: number, width: number, maxHeight: number, top?: number, bottom?: number } }}
 */
function uiMentionLayerOf(anchor) {
  const source = anchor !== null && typeof anchor === 'object' ? anchor : {}
  const placement = uiMentionPlacementOf({
    caret: source,
    bounds: source.bounds,
    inset: source.inset,
    container: source.container,
  })
  const style = {
    left: placement.left,
    width: placement.width,
    maxHeight: placement.maxHeight,
  }
  if (placement.placement === 'above') style.bottom = placement.bottom
  else style.top = placement.top
  return { place: placement.placement, style }
}
