/**
 * dsh-vibe-studio — client kernel ViewModel：检索状态机（R-79 / 提案 0075）
 *
 * 把「当前在检索 / 候选 / 高亮 / 锚点 / 插入后的光标」收成一份可复用 hook：
 * sketches 的标注输入与 tasks 的任务正文都调它，各自只提供**候选来源**与**写回哪一段文本**。
 * 触发判据 / 排序 / 记号 / 键盘在 `mention.js`（纯函数），本文件只持状态与回调。
 *
 * 调用约定：
 *  - `sources`：先由调用方 `useMemo` 钉住引用（如 `{ skills }` 或 `{ skills, pages, currentPageId }`），
 *    否则候选数组每帧新身份会让依赖它的回溯抖动；
 *  - `kinds`：允许的检索种类（`['skill']` / `['skill', 'page']`），缺省两种都开；
 *  - `textOf(mention)`：当前检索那一格已有的全文（写回时替换「触发符 … 光标」这一段）；
 *  - `commit(mention, applied)`：把 `applied.text` 写回对应字段（applied.caret 是插入后的光标）。
 *
 * 行为与 v0.64.0 的 sketches 内联实现一致：输入时刷新检索态、↑↓ 到头回绕、选中后清菜单并记
 * `mentionCaret`（seq 供 View 做一次光标复位）；Esc / 换元素 / 换页由调用方调 `mentionClose`。
 */
function useMentionField(config) {
  const settings = config !== null && typeof config === 'object' ? config : {}
  // 配置每帧重建（闭包捕获最新草稿 / 回调），但对外暴露的 input / move / close / apply 保持稳定。
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const [mention, setMention] = useState(null)
  const [mentionIndex, setMentionIndex] = useState(0)
  const [mentionAnchor, setMentionAnchor] = useState(null)
  const [mentionCaret, setMentionCaret] = useState({ seq: 0, field: '', id: '', at: 0 })
  const caretSeqRef = useRef(0)
  const sources = settings.sources
  const mentionOptions = useMemo(() => uiMentionOptionsOf(mention, sources), [mention, sources])

  /**
   * 输入时刷新检索态：`kinds` 决定这个输入框里哪些符号算触发符。
   * @param {string} field 输入框身份（sketches: 'prompt' / 'insert'；tasks: 'body'）
   * @param {string} id 同一身份下的细分 id（占位旁注 id；任务正文为空串）
   * @param {unknown} text 全文
   * @param {unknown} caret 光标位置
   * @param {{ x?: number, y?: number, bounds?: any } | null} anchor 可选锚点（画布浮层用；任务正文不用）
   */
  const mentionInput = useCallback((field, id, text, caret, anchor) => {
    const next = uiMentionOf(text, caret, { kinds: settingsRef.current.kinds })
    setMention(next === null ? null : { ...next, field: asString(field), id: asString(id) })
    setMentionAnchor(next === null ? null : (anchor !== null && typeof anchor === 'object' ? anchor : null))
    setMentionIndex(0)
  }, [])

  /** 关掉检索菜单（Esc / 换页 / 换元素 / 滚动导致锚点失效）。 */
  const mentionClose = useCallback(() => {
    setMention(null)
    setMentionAnchor(null)
    setMentionIndex(0)
  }, [])

  /** 键盘上下移动高亮项（到头回绕；没有候选时不动）。 */
  const mentionMove = useCallback((delta) => {
    const size = mentionOptions.length
    if (size === 0) return
    const step = Number.isInteger(delta) ? delta : 0
    setMentionIndex((previous) => ((previous + step) % size + size) % size)
  }, [mentionOptions.length])

  /**
   * 选中候选：把「触发符 … 光标」替换成 `/技能id` / `@页面id`，交给调用方写回，并记住新光标位置。
   * @param {number} [at] 候选下标（缺省 = 当前高亮项）
   * @returns {boolean} 是否真的写回了
   */
  const applyMention = useCallback((at) => {
    const state = mention
    if (state === null) return false
    const option = mentionOptions[Number.isInteger(at) ? at : mentionIndex]
    if (option === undefined) return false
    const current = settingsRef.current
    const text = typeof current.textOf === 'function' ? current.textOf(state) : ''
    const applied = uiMentionApplyOf(text, state, option)
    if (applied === null) return false
    if (typeof current.commit === 'function') current.commit(state, applied)
    setMention(null)
    setMentionAnchor(null)
    setMentionIndex(0)
    caretSeqRef.current += 1
    setMentionCaret({ seq: caretSeqRef.current, field: state.field, id: state.id, at: applied.caret })
    return true
  }, [mention, mentionIndex, mentionOptions])

  return {
    mention,
    mentionAnchor,
    mentionOptions,
    mentionIndex,
    mentionInput,
    mentionMove,
    mentionClose,
    applyMention,
    mentionCaret,
  }
}
