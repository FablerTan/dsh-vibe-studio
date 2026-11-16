/**
 * dsh-vibe-studio — client kernel：光标点量测（R-82 / 提案 0079，v0.69.0 从 sketches 视图上移）
 *
 * 检索菜单要「贴在 `/` 那一行弹出」，就得知道光标在**定位包含块**里的坐标。量测做法是镜像：
 * 用与 textarea 同字体 / 同宽 / 同换行规则的隐藏 div 重排「光标前的文本 + 一个零宽标记」，
 * 读标记的 offsetLeft / offsetTop 就是光标相对文本内容左上角的偏移；再叠上输入框相对包含块的
 * 位置、边框与内边距，减掉输入框自己的 scrollLeft / scrollTop。
 *
 * v0.69.0 起这段 DOM 量测从 sketches 的 `view/ui-mention.js` 上移到 kernel（INV-1）：
 * 画布浮层与任务正文下拉都要贴符号，只是「包含块是谁」不同——由调用方用选择器指定
 * （sketches: `[data-vibe-ui-canvas]`；tasks: `[data-vibe-task-body]`）。
 * 包含块必须是 `position != static`（绝对定位的基准），并且是**内边距盒**：含 padding、不含 border。
 *
 * 除光标点，本函数还给「可视裁剪盒」（视口 ∩ 会裁切 / 滚动的祖先，换算到包含块坐标）：
 * 菜单朝上 / 朝下、限高都按它算，才不会弹到抽屉外面看不见。
 *
 * 纯算术在 `mention-anchor.js`；探针 / 非浏览器环境拿不到节点或尺寸时返回 null，调用方退回无锚点。
 */

/** 裁切判定：任一轴不是 visible 就认为这个祖先会裁（浏览器把另一轴的 visible 也算成 auto）。 */
function uiMentionClipOf(style) {
  if (style === null || style === undefined) return false
  const axes = [style.overflowX, style.overflowY, style.overflow]
  return axes.some((value) => typeof value === 'string' && value !== '' && value !== 'visible')
}

/** 两个矩形求交（左上 / 右下坐标）；没有交叠时宽高为 0，调用方据此退回包含块本体。 */
function uiMentionRectClipOf(box, rect) {
  return {
    left: Math.max(box.left, rect.left),
    top: Math.max(box.top, rect.top),
    right: Math.min(box.right, rect.right),
    bottom: Math.min(box.bottom, rect.bottom),
  }
}

/**
 * 量出光标点 + 可视裁剪盒（都在包含块的内边距盒坐标系里）。
 *
 * @param {any} node 正在输入的 textarea（或任何有 `value` / `getBoundingClientRect` 的输入）
 * @param {number} at 光标位置（字符下标）
 * @param {string} selector 定位包含块的选择器（绝对定位基准）
 * @param {string} [boundsSelector] 「可视裁剪盒」从谁的盒算起的选择器：缺省 = 包含块自己。
 *   任务正文传抽屉 `[data-vibe-task-drawer]`（包含块只是输入框壳，放不下的地方要靠抽屉算），
 *   这样 `bounds` 可能比包含块大、`inset` 也可能是负的（抽屉顶边在输入框壳上方）。
 * @returns {{
 *   x: number, y: number, lineHeight: number,
 *   bounds: { width: number, height: number },
 *   inset: { left: number, top: number },
 *   container: { width: number, height: number },
 * } | null} null = 量不出来（探针 / 缺 DOM / 缺包含块），调用方退回无锚点
 */
function uiMentionCaretOf(node, at, selector, boundsSelector) {
  if (node === null || node === undefined || typeof node.getBoundingClientRect !== 'function') return null
  if (typeof selector !== 'string' || selector === '' || typeof node.closest !== 'function') return null
  const container = node.closest(selector)
  if (container === null || container === undefined || typeof container.getBoundingClientRect !== 'function') return null
  const sourceNode = typeof boundsSelector === 'string' && boundsSelector !== ''
    ? node.closest(boundsSelector)
    : container
  const boundsNode = sourceNode !== null && sourceNode !== undefined && typeof sourceNode.getBoundingClientRect === 'function'
    ? sourceNode
    : container
  const doc = node.ownerDocument
  const view = doc !== null && doc !== undefined && doc.defaultView !== null && doc.defaultView !== undefined ? doc.defaultView : null
  if (view === null || typeof view.getComputedStyle !== 'function' || doc.body === null || doc.body === undefined) return null
  try {
    const rect = node.getBoundingClientRect()
    const base = container.getBoundingClientRect()
    const baseStyle = view.getComputedStyle(container)
    // 绝对定位的包含块 = 包含块的内边距盒：含 padding、不含 border，所以只减 border。
    const baseBorderLeft = Number.parseFloat(baseStyle.borderLeftWidth) || 0
    const baseBorderTop = Number.parseFloat(baseStyle.borderTopWidth) || 0
    const baseBorderRight = Number.parseFloat(baseStyle.borderRightWidth) || 0
    const baseBorderBottom = Number.parseFloat(baseStyle.borderBottomWidth) || 0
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
    const originLeft = base.left + baseBorderLeft
    const originTop = base.top + baseBorderTop
    const containerWidth = Math.max(base.width - baseBorderLeft - baseBorderRight, 0)
    const containerHeight = Math.max(base.height - baseBorderTop - baseBorderBottom, 0)
    // 可视裁剪盒：基准盒（缺省 = 包含块）∩ 视口 ∩ 每个会裁切 / 滚动的祖先（最多走 32 层，够用且不会绕进异常树）。
    const boundsBase = boundsNode.getBoundingClientRect()
    const documentElement = doc.documentElement
    const viewportWidth = typeof view.innerWidth === 'number' && view.innerWidth > 0
      ? view.innerWidth
      : (documentElement !== null && documentElement !== undefined ? documentElement.clientWidth : 0)
    const viewportHeight = typeof view.innerHeight === 'number' && view.innerHeight > 0
      ? view.innerHeight
      : (documentElement !== null && documentElement !== undefined ? documentElement.clientHeight : 0)
    let box = { left: boundsBase.left, top: boundsBase.top, right: boundsBase.right, bottom: boundsBase.bottom }
    if (viewportWidth > 0 && viewportHeight > 0) {
      box = uiMentionRectClipOf(box, { left: 0, top: 0, right: viewportWidth, bottom: viewportHeight })
    }
    let depth = 0
    for (let parent = boundsNode.parentElement; parent !== null && parent !== undefined && depth < 32; parent = parent.parentElement, depth += 1) {
      if (!uiMentionClipOf(view.getComputedStyle(parent))) continue
      if (typeof parent.getBoundingClientRect !== 'function') break
      box = uiMentionRectClipOf(box, parent.getBoundingClientRect())
    }
    const visibleWidth = Math.max(box.right - box.left, 0)
    const visibleHeight = Math.max(box.bottom - box.top, 0)
    const clipped = visibleWidth > 0 && visibleHeight > 0
    return {
      x: rect.left - originLeft + borderLeft + paddingLeft + offsetX - (node.scrollLeft || 0),
      y: rect.top - originTop + borderTop + paddingTop + offsetY - (node.scrollTop || 0),
      lineHeight: lineHeight > 0 ? lineHeight : 18,
      bounds: clipped ? { width: visibleWidth, height: visibleHeight } : { width: containerWidth, height: containerHeight },
      // 可视盒相对包含块内边距盒的偏移：任务正文里可以是负的（抽屉 / 视口比输入框壳更靠上或更靠左）。
      inset: clipped ? { left: box.left - originLeft, top: box.top - originTop } : { left: 0, top: 0 },
      container: { width: containerWidth, height: containerHeight },
    }
  } catch {
    /* 量测失败只影响位置：调用方退回无锚点（菜单还在，输入与写回不受影响） */
    return null
  }
}
