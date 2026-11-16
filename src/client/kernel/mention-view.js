/**
 * dsh-vibe-studio — client kernel View：检索下拉菜单本体（R-79 / 提案 0075）
 *
 * 菜单**只负责画**：标题 / 计数 / 键位提示 / 候选行 / 空态 / 读面降级说明。
 * 触发判据、候选排序、键盘与写回在 kernel 的 `mention.js` + `mention-field.js`，
 * 摆在哪里（画布根浮层 / 任务正文输入框下方）由各能力的 View 决定。
 *
 * 预选（`index`）既是语义（`aria-selected` / `data-active`）也是视觉：高亮配色在 kernel 基础块
 * （`.vibe-ui-mention-option[data-active='true']`，品牌色底 + 左侧指示条，v0.69.0 起），
 * 本组件另外把高亮行滚进列表可视区——否则候选多时 `↑↓` 会移出视野，看不出选的是哪条。
 *
 * 文案由调用方用 `text` 整体覆盖（缺省 `MENTION_TEXT`）：sketches 用标注语境，
 * tasks 用任务正文语境，组件本身不写死「标注 / 页面」。
 *
 * 选择用 `onMouseDown` 阻止默认行为：否则输入框先失焦、这一下点击会被吞掉。
 */
function UiMentionMenu(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const kind = source.kind === 'skill' ? 'skill' : 'page'
  const options = Array.isArray(source.options) ? source.options : []
  const index = Number.isInteger(source.index) ? source.index : 0
  const onPick = typeof source.onPick === 'function' ? source.onPick : mentionNoop
  const onHover = typeof source.onHover === 'function' ? source.onHover : mentionNoop
  const override = source.text !== null && typeof source.text === 'object' ? source.text : {}
  const text = { ...MENTION_TEXT, ...override }
  // 读面降级说明（skillsError）：只在技能清单且不为空时多一行，正常路径不占位。
  const note = kind === 'skill' && typeof source.note === 'string' ? source.note : ''
  const listRef = useRef(null)

  // 预选要「看得见」：候选比列表可视高度多时，`↑↓` 把高亮行滚回来。
  // 只挪列表自己的 scrollTop（不调 scrollIntoView），免得连带滚动抽屉 / 画布这些祖先。
  useEffect(() => {
    const list = listRef.current
    if (list === null || list === undefined || typeof list.querySelector !== 'function') return
    const active = list.querySelector('[data-active="true"]')
    if (active === null || active === undefined || typeof active.getBoundingClientRect !== 'function') return
    const box = list.getBoundingClientRect()
    const row = active.getBoundingClientRect()
    if (row.top < box.top) list.scrollTop -= box.top - row.top
    else if (row.bottom > box.bottom) list.scrollTop += row.bottom - box.bottom
  }, [index, options.length])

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
    : h('ul', { className: 'vibe-ui-mention-list', ref: (node) => { listRef.current = node } }, options.map((option, at) => h('li', { key: option.id },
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
      h('code', { className: 'vibe-ui-mention-id' }, (kind === 'skill' ? MENTION_SYMBOLS.skill : MENTION_SYMBOLS.page) + option.id),
      option.hint === '' ? null : h('span', { className: 'vibe-ui-mention-hint' }, option.hint),
      ))),
  ),
  note === '' ? null : h('p', { className: 'vibe-ui-mention-foot', 'data-vibe-ui-mention-note': '' }, note),
  h('p', { className: 'vibe-ui-mention-foot' }, kind === 'skill' ? text.skillHint : text.pageHint),
  )
}

/** 菜单回调的缺省值（避免每个调用方都写一次）。 */
function mentionNoop() {}
