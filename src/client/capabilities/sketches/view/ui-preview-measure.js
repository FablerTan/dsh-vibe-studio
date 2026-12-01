/**
 * dsh-vibe-studio — client View：预览的量测口径（R-61 · R-73 · R-95 · R-101）
 *
 * 预览里所有「按像素算摆放 / 缩放」的输入都在这里：元素布局框、选中外框、整页高度、CSS 像素、
 * 页面固有外框。无 DOM / 文档形状漂移时一律给 0 / null，调用方据此退回既有摆放（不猜）。
 *
 * 从 ui-preview.js 拆出来（v0.106.0）：纯函数、不依赖 React，探针直接测。
 */

/** 量一个元素的布局尺寸（无 DOM / 形状漂移时给 0，调用方据此退回 100%）。 */
function uiMeasureBox(node) {
  if (node === null || node === undefined || typeof node.getBoundingClientRect !== 'function') return { width: 0, height: 0 }
  try {
    const rect = node.getBoundingClientRect()
    return {
      width: Math.max(0, Math.round(Number(rect.width) || 0)),
      height: Math.max(0, Math.round(Number(rect.height) || 0)),
    }
  } catch {
    return { width: 0, height: 0 }
  }
}

/**
 * 量一个元素在**页面坐标**里的外框（聚焦裁剪用；量不到 / 尺寸为 0 返回 null）。
 * 坐标取 `getBoundingClientRect()`：调用方负责先把 iframe 内部滚动归零，否则 rect 会带滚动偏移。
 * @param {any} node
 * @returns {{ left: number, top: number, width: number, height: number, tag: string } | null}
 */
function uiMeasureRect(node) {
  if (node === null || node === undefined || typeof node.getBoundingClientRect !== 'function') return null
  try {
    const rect = node.getBoundingClientRect()
    const width = Math.round(Number(rect.width) || 0)
    const height = Math.round(Number(rect.height) || 0)
    if (!(width > 0) || !(height > 0)) return null
    return {
      left: Math.round(Number(rect.left) || 0),
      top: Math.round(Number(rect.top) || 0),
      width,
      height,
      tag: String(node.tagName ?? '').toLowerCase(),
    }
  } catch {
    return null
  }
}

/** 两次量到的聚焦外框是否等价（省掉无意义的重渲染 / 重排）。 */
function uiSameFocusRect(previous, next) {
  if (previous === null || previous === undefined || next === null || next === undefined) {
    return previous === next
  }
  return previous.left === next.left
    && previous.top === next.top
    && previous.width === next.width
    && previous.height === next.height
    && previous.tag === next.tag
}

/** 量预览文档的整页高度（整页档用；量不到返回 0 → 退回滚动模式）。 */
function uiMeasurePageHeight(doc) {
  if (doc === null || doc === undefined) return 0
  try {
    const root = doc.documentElement
    const body = doc.body
    const values = [
      Number(root?.scrollHeight) || 0,
      Number(body?.scrollHeight) || 0,
      Math.round(Number(root?.getBoundingClientRect?.()?.height) || 0),
    ]
    return Math.max(0, Math.round(Math.max(...values)))
  } catch {
    return 0
  }
}

/**
 * 读一个计算样式的像素值（`getComputedStyle` 的 padding 等；坏值给 0）。
 * @param {unknown} value
 * @returns {number}
 */
function uiPxOf(value) {
  const number = Number.parseFloat(String(value === null || value === undefined ? '' : value))
  return Number.isFinite(number) ? number : 0
}

/**
 * 量页面**正文内容的固有外框**（提案 0058 / R-62）：`body` 子元素外框的并集 + body 自己的 padding。
 *
 * 为什么不用视口宽度：设计页常用 `max-width` 居中（本仓 `rightbar-ui.html` 版心 404），
 * 视口再宽内容也不变；反过来满宽页面在窄栏里会被 reflow 成很高，用视口量就会把横状页误判成竖状。
 * 所以调用方必须先把 iframe 摆到**固定宽视口**（`UI_LAYOUT.probeViewport`）再量。
 *
 * @param {Document | null | undefined} doc
 * @returns {{ width: number, height: number } | null} 量不到（无 body / 无可见子元素 / 形状漂移）返回 null
 */
function uiIntrinsicBoxOf(doc) {
  if (doc === null || doc === undefined) return null
  const body = doc.body
  if (body === null || body === undefined) return null
  try {
    const style = typeof doc.defaultView?.getComputedStyle === 'function' ? doc.defaultView.getComputedStyle(body) : null
    const padX = uiPxOf(style?.paddingLeft) + uiPxOf(style?.paddingRight)
    const padY = uiPxOf(style?.paddingTop) + uiPxOf(style?.paddingBottom)
    let box = null
    for (const child of Array.from(body.children ?? [])) {
      const tag = String(child?.tagName ?? '').toLowerCase()
      if (tag === 'script' || tag === 'style' || tag === 'link' || tag === 'meta') continue
      const rect = typeof child?.getBoundingClientRect === 'function' ? child.getBoundingClientRect() : null
      const width = Number(rect?.width) || 0
      const height = Number(rect?.height) || 0
      if (!(width > 0) || !(height > 0)) continue
      const left = Number(rect.left) || 0
      const top = Number(rect.top) || 0
      const right = left + width
      const bottom = top + height
      box = box === null
        ? { left, top, right, bottom }
        : {
          left: Math.min(box.left, left),
          top: Math.min(box.top, top),
          right: Math.max(box.right, right),
          bottom: Math.max(box.bottom, bottom),
        }
    }
    if (box === null) return null
    const width = Math.round(box.right - box.left + padX)
    const height = Math.round(box.bottom - box.top + padY)
    return width > 0 && height > 0 ? { width, height } : null
  } catch {
    /* iframe 文档形状漂移：当作量不到，画布退回既有摆放 */
    return null
  }
}
