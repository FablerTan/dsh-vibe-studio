/**
 * dsh-vibe-studio — client Model：标注检索浮层的坐标换算（R-78 / 提案 0074）
 *
 * 只做纯算术：把「光标点（画布坐标系）+ 画布尺寸」换算成浮层的 left / top / width / maxHeight，
 * 并决定贴在光标下方还是翻到上方。DOM 量测在 View（ui-mention.js），判据与夹取在这里，
 * 所以探针不需要真 DOM 也能断言边界行为。
 */

/** 浮层理想宽度（画布更窄时跟着缩，但不小于最小宽度）。 */
const UI_MENTION_WIDTH = 320
const UI_MENTION_MIN_WIDTH = 200
/** 与光标所在行的间距、画布内边距（画布自己有 8px padding）。 */
const UI_MENTION_GAP = 6
const UI_MENTION_INSET = 8
/** 高度：理想上限（列表自己再滚）与「空间够不够」的判据高度。 */
const UI_MENTION_MAX_HEIGHT = 240
const UI_MENTION_MIN_HEIGHT = 96

/** 数字兜底（NaN / 缺省 / 负数都当 0，避免把浮层算到画布外）。 */
function uiMentionNumberOf(value, fallback) {
  const number = typeof value === 'number' && Number.isFinite(value) ? value : fallback
  return number
}

/**
 * 由光标点算出浮层矩形。
 *
 * @param {{
 *   caret?: { x?: number, y?: number, lineHeight?: number },
 *   bounds?: { width?: number, height?: number },
 * }} input 光标点与画布尺寸（都是画布坐标）
 * @returns {{ left: number, top: number, width: number, maxHeight: number, placement: 'below' | 'above' }}
 */
function uiMentionPlacementOf(input) {
  const source = input !== null && typeof input === 'object' ? input : {}
  const caret = source.caret !== null && typeof source.caret === 'object' ? source.caret : {}
  const bounds = source.bounds !== null && typeof source.bounds === 'object' ? source.bounds : {}
  const x = Math.max(uiMentionNumberOf(caret.x, 0), 0)
  const y = Math.max(uiMentionNumberOf(caret.y, 0), 0)
  const lineHeight = Math.max(uiMentionNumberOf(caret.lineHeight, 18), 1)
  const boundsWidth = Math.max(uiMentionNumberOf(bounds.width, 0), 0)
  const boundsHeight = Math.max(uiMentionNumberOf(bounds.height, 0), 0)
  // 宽度：按画布可用宽度收；画布窄到放不下最小宽度时就用可用宽度（宁可窄，也别横向溢出）。
  const roomWidth = boundsWidth - UI_MENTION_INSET * 2
  const width = Math.max(Math.min(UI_MENTION_WIDTH, roomWidth > 0 ? roomWidth : UI_MENTION_MIN_WIDTH), UI_MENTION_MIN_WIDTH)
  const maxLeft = boundsWidth - width - UI_MENTION_INSET
  const left = Math.min(Math.max(x, UI_MENTION_INSET), maxLeft > UI_MENTION_INSET ? maxLeft : UI_MENTION_INSET)
  // 垂直：优先贴光标下方（读起来连续）；下方放不下判据高度、且上方更宽裕时翻上去。
  const below = y + lineHeight + UI_MENTION_GAP
  const spaceBelow = Math.max(boundsHeight - UI_MENTION_INSET - below, 0)
  const spaceAbove = Math.max(y - UI_MENTION_GAP - UI_MENTION_INSET, 0)
  const placement = spaceBelow >= UI_MENTION_MIN_HEIGHT || spaceBelow >= spaceAbove ? 'below' : 'above'
  const space = placement === 'below' ? spaceBelow : spaceAbove
  const maxHeight = Math.max(Math.min(UI_MENTION_MAX_HEIGHT, space), Math.min(UI_MENTION_MIN_HEIGHT, Math.max(space, 0)))
  const top = placement === 'below'
    ? below
    : Math.max(y - UI_MENTION_GAP - maxHeight, UI_MENTION_INSET)
  return {
    left: Math.round(left),
    top: Math.round(top),
    width: Math.round(width),
    maxHeight: Math.round(maxHeight),
    placement,
  }
}
