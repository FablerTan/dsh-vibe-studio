/**
 * dsh-vibe-studio — client kernel View：检索下拉菜单本体（R-79 / 提案 0075）
 *
 * 菜单**只负责画**：标题 / 计数 / 键位提示 / 候选行 / 空态 / 读面降级说明。
 * 触发判据、候选排序、键盘与写回在 kernel 的 `mention.js` + `mention-field.js`，
 * 摆在哪里（画布根浮层 / 任务正文输入框下方）由各能力的 View 决定。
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
