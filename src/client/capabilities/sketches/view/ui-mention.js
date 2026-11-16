/**
 * dsh-vibe-studio — client View：标注检索浮层（R-78 / 提案 0074；v0.69.0 / R-82 量测上移 kernel）
 *
 * `/` 技能与 `@` 页面的候选**不排进文档流**（v0.64.0 的做法会把输入框下面的内容顶下去）：
 * 挂画布根（`.vibe-ui-canvas`，`position: relative`）绝对定位，坐标由输入框量出来，
 * 正好落在触发符号那一行旁边。挂画布根而不是输入框旁边，是因为下半区是滚动容器
 * （`.vibe-ui-stage-below` 有 `overflow: auto`），浮层留在里面会被裁在容器边缘。
 *
 * 分工（v0.69.0 起两份输入共用同一套）：
 *  - 量测（镜像 div + 可视裁剪盒）在 `kernel/mention-caret.js`，本文件只钉住「画布是包含块」；
 *  - 夹取 / 上下翻转在 `kernel/mention-anchor.js`（`uiMentionPlacementOf` / `uiMentionLayerOf`）；
 *  - 键盘与写回在 `kernel/mention-field.js`。
 */

/** 画布是标注输入框的定位包含块（菜单挂画布根绝对定位）。 */
const UI_MENTION_CANVAS = '[data-vibe-ui-canvas]'

/**
 * 量出光标在画布坐标系里的位置（浮层贴符号的关键）。
 * 量测本体在 kernel（两处输入共用），这里只负责「哪个元素是包含块」。
 *
 * @param {any} node 正在输入的 textarea
 * @param {number} at 光标位置（字符下标）
 * @returns {{ x: number, y: number, lineHeight: number, bounds: object, inset: object, container: object } | null}
 *   null = 量不出来（探针 / 缺 DOM），浮层退回画布左上（不挡输入）
 */
function uiMentionAnchorOf(node, at) {
  return uiMentionCaretOf(node, at, UI_MENTION_CANVAS)
}

/**
 * 画布根上的检索浮层：位置来自 VM 记下的锚点（输入时量好），尺寸夹取在 kernel。
 * 没有检索态时什么都不渲染——两处输入框各自有浮层，这里只画标注输入那一份。
 */
function UiMentionLayer(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const ui = uiIsObject(source.ui) ? source.ui : null
  if (ui === null) return null
  const mention = uiIsObject(ui.mention) ? ui.mention : null
  if (mention === null) return null
  const anchor = uiIsObject(ui.mentionAnchor) ? ui.mentionAnchor : null
  const layer = uiMentionLayerOf(anchor)
  const options = Array.isArray(ui.mentionOptions) ? ui.mentionOptions : []
  const index = Number.isInteger(ui.mentionIndex) ? ui.mentionIndex : 0
  const onPick = typeof ui.applyMention === 'function' ? ui.applyMention : uiNoop
  const onHover = (at) => {
    if (typeof ui.mentionMove === 'function') ui.mentionMove(at - index)
  }
  return h('div', {
    className: 'vibe-ui-mention-layer',
    'data-vibe-ui-mention-layer': layer.place,
    style: layer.style,
  },
  h(UiMentionMenu, {
    kind: mention.kind,
    options,
    index,
    note: uiAsString(ui.skillsError),
    // 标注语境的文案（kernel 只给通用缺省；v0.66.0 起菜单本体在 kernel，文案由能力给）
    text: UI_TEXT.mention,
    onPick,
    onHover,
  }),
  )
}
