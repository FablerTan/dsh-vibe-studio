/**
 * dsh-vibe-studio — client View：预览文档的运行时注入（R-94 · R-97 · R-100）
 *
 * 三个纯 DOM 动作，全部只改 iframe 里的**运行时文档**，永不写页面文件（INV-5）：
 * 选中高亮 + 占位虚线框 + 跳转目标 title、交互态的跳转提示、场景应用（变体轴属性 / 覆盖层 dialog）。
 *
 * 从 ui-preview.js 拆出来（v0.106.0）：这些函数与 React 无关、也不碰量测，放在一起才好读。
 */

/**
 * 在预览文档里应用选中高亮 + 占位虚线框（运行时 DOM，不落盘）。
 * @param {Document} doc
 * @param {string} selection 选中的 data-vs-id
 * @param {Array<Record<string, any>>} items 旁注（只消费 insert）
 */
function uiApplyPreviewDecorations(doc, selection, items) {
  if (doc === null || doc === undefined || typeof doc.querySelectorAll !== 'function') return
  for (const element of Array.from(doc.querySelectorAll('[data-vs-selected]'))) {
    element.removeAttribute('data-vs-selected')
  }
  const selected = selection === '' ? null : doc.querySelector('[data-vs-id="' + selection + '"]')
  if (selected !== null) {
    selected.setAttribute('data-vs-selected', '')
    if (typeof selected.scrollIntoView === 'function') {
      try {
        selected.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      } catch {
        /* 老浏览器忽略参数即可 */
      }
    }
  }
  for (const ghost of Array.from(doc.querySelectorAll('[data-vibe-ui-ghost]'))) ghost.remove()
  for (const item of Array.isArray(items) ? items : []) {
    if (item.kind !== UI_KIND_INSERT) continue
    const parent = item.parent === 'body' ? doc.body : doc.querySelector('[data-vs-id="' + item.parent + '"]')
    if (parent === null || parent === undefined) continue
    const ghost = doc.createElement('div')
    ghost.setAttribute('data-vibe-ui-ghost', '')
    ghost.setAttribute('data-vibe-ui-ghost-component', uiAsString(item.component))
    ghost.textContent = '待补内容 · ' + uiComponentLabelOf(item.component)
    const reference = parent.children[item.index] ?? null
    parent.insertBefore(ghost, reference)
  }
}

/**
 * 交互态（R-94）给页面里的跳转元素挂提示：可跳 → 手型 + 悬停描边 + 目标标题；缺失 → 禁止光标。
 * 只改 iframe 运行时 DOM（title / data 属性），退出时按保存的原 title 还原，**不写页面文件**。
 * @param {Document} doc
 * @param {boolean} active 是否在交互态
 * @param {Record<string, string>} titles 页面 id → 标题
 */
function uiApplyNavHints(doc, active, titles) {
  if (doc === null || doc === undefined || typeof doc.querySelectorAll !== 'function') return
  const map = uiIsObject(titles) ? titles : {}
  for (const element of Array.from(doc.querySelectorAll('[data-vs-nav]'))) {
    const id = uiAsString(element.getAttribute('data-vs-nav'))
    if (id === '') continue
    const savedTitle = element.getAttribute('data-vibe-ui-nav-title')
    if (active !== true) {
      element.removeAttribute('data-vibe-ui-nav')
      if (savedTitle !== null) {
        element.setAttribute('title', savedTitle)
        element.removeAttribute('data-vibe-ui-nav-title')
      }
      continue
    }
    const known = Object.prototype.hasOwnProperty.call(map, id)
    element.setAttribute('data-vibe-ui-nav', known ? 'ok' : 'missing')
    if (savedTitle === null) {
      const current = element.getAttribute('title')
      element.setAttribute('data-vibe-ui-nav-title', current === null ? '' : current)
    }
    element.setAttribute('title', known
      ? '→ ' + uiAsString(map[id])
      : UI_TEXT.nav.missingTitle + '：' + id)
  }
}

/**
 * 场景应用（R-100 / 提案 0099）：只在**标注运行时**做，父页面按当前场景改 iframe 的运行时 DOM。
 *
 *  - 变体：`data-vs-variant` 不匹配的元素加 `data-vibe-ui-scene-hidden`（注入的 CSS 负责隐藏）；
 *  - 根属性：`<html data-vibe-ui-scene-state="empty">` 等，页面 CSS 可选用；
 *  - 覆盖层：匹配的 `<dialog data-vs-overlay>` 调 `showModal()`，其余已打开的回 `close()`。
 * 全部是运行时改动，**永不写页面文件**（INV-5）。
 * @param {Document} doc
 * @param {{ axes?: Record<string, string>, overlay?: string } | null | undefined} scene
 */
function uiApplySceneToDoc(doc, scene) {
  if (doc === null || doc === undefined || typeof doc.querySelectorAll !== 'function') return
  const root = doc.documentElement
  if (root !== null && root !== undefined) {
    for (const name of Array.from(root.attributes ?? [])) {
      const key = uiAsString(name.name)
      if (key.startsWith(UI_SCENE_ROOT_ATTR_PREFIX)) root.removeAttribute(key)
    }
    const attrs = uiSceneRootAttrsOf(scene)
    for (const key of Object.keys(attrs)) root.setAttribute(key, attrs[key])
  }
  for (const element of Array.from(doc.querySelectorAll('[data-vs-variant]'))) {
    if (uiSceneHiddenOf(element, scene)) element.setAttribute(UI_SCENE_HIDDEN_ATTR, '')
    else element.removeAttribute(UI_SCENE_HIDDEN_ATTR)
  }
  const overlay = uiAsString(scene?.overlay)
  for (const dialog of Array.from(doc.querySelectorAll('dialog[data-vs-overlay]'))) {
    const id = uiAsString(dialog.getAttribute('data-vs-overlay'))
    const shouldOpen = overlay !== '' && id === overlay
    const isOpen = dialog.open === true
    if (shouldOpen && !isOpen) {
      try {
        if (typeof dialog.showModal === 'function') dialog.showModal()
        else dialog.setAttribute('open', '')
      } catch {
        /* 老浏览器 / 已有 modal：降级成普通 open，不阻断页面 */
        try {
          dialog.setAttribute('open', '')
        } catch {
          /* 读不到 DOM 就当没这回事 */
        }
      }
    } else if (!shouldOpen && isOpen) {
      try {
        if (typeof dialog.close === 'function') dialog.close()
        else dialog.removeAttribute('open')
      } catch {
        /* 关闭失败不影响切换变体 */
      }
    }
  }
}
