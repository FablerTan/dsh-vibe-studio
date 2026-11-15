/**
 * dsh-vibe-studio — client View：选中元素编辑器 / 标注列表 / 组件库（R-59 / 提案 0055）
 *
 * v0.45.0（R-60 / 提案 0056）起拆成三段独立组件，由右栏画布按容器宽度摆放：
 * 窄栏 = 底部常驻「选中元素」+ 分段切「标注 / 组件」；宽栏 = 右列「选中元素」+ 分段内容。
 * 只报告用户动作，数据与校验全在 ViewModel / Model。
 */

/** 旁注种类中文名。 */
function uiKindLabelOf(kind) {
  return kind === UI_KIND_INSERT ? '占位' : '提示词'
}

/** 提示词单行摘要（列表用；完整内容在输入框里）。 */
function uiPromptBriefOf(prompt) {
  const text = uiAsString(prompt).replace(/\s+/g, ' ').trim()
  return text.length > 72 ? text.slice(0, 72) + '…' : text
}

/**
 * 输入框光标位置（探针 / 老浏览器不给 `selectionStart` 时按「光标在末尾」处理）。
 * 检索判据本身在 model/mention.js，这里只负责把位置取出来。
 * @param {any} event input 事件
 * @param {unknown} text 输入框当前全文
 * @returns {number}
 */
function uiInputCaretOf(event, text) {
  const at = event !== null && event !== undefined && event.target !== null && event.target !== undefined
    ? event.target.selectionStart
    : undefined
  return Number.isInteger(at) ? at : uiAsString(text).length
}

/**
 * 检索菜单的键盘动作（↑↓ 选择 / Enter 或 Tab 插入 / Esc 关闭）。
 * 只认这四个键；其它键返回 false，调用方继续处理（例如 Ctrl/⌘+Enter 保存）。
 *
 * @param {any} event keydown 事件
 * @param {Record<string, any> | null} mention 当前检索态（null = 没在检索）
 * @param {{ index: number, move: Function, apply: Function, close: Function }} actions
 * @returns {boolean} 是否已处理
 */
function uiMentionKeyOf(event, mention, actions) {
  if (mention === null) return false
  const key = event?.key
  const prevent = () => {
    if (event !== null && event !== undefined && typeof event.preventDefault === 'function') event.preventDefault()
  }
  if (key === 'ArrowDown' || key === 'ArrowUp') {
    prevent()
    actions.move(key === 'ArrowDown' ? 1 : -1)
    return true
  }
  if (key === 'Enter' || key === 'Tab') {
    // 没有候选时 apply 返回 false：不吞 Tab / Enter（否则菜单空着就 Tab 不出去、回车也打不出换行）。
    const handled = actions.apply(actions.index) !== false
    if (handled) prevent()
    return handled
  }
  if (key === 'Escape') {
    prevent()
    actions.close()
    return true
  }
  return false
}

/**
 * 检索下拉（R-77 / v0.64.0）：`/` 列本项目技能，`@` 列同级其他页面。
 *
 * 画在输入框**之后的文档流里**（不是绝对定位浮层）：画布的下半区是滚动容器，
 * 浮层会被裁在容器边缘，贴着输入框往下排反而总能看全；键盘由输入框的 onKeyDown 驱动，这里只画。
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
 * 选中元素（信息 + 提示词输入 + 聚焦开关）。
 *
 * v0.57.0（R-73 / 提案 0069）：卡片底部多一颗「聚焦 / 退出聚焦」——与提示词同屏，
 * 选中后不用离开这一块去别处找入口。不可聚焦的情形（没选中 / 选中 body / 元素不在树里）
 * 按钮置灰并给原因，**不隐藏**：入口忽隐忽现比置灰更难预期。
 *
 * @param {{ ui: Record<string, any>, focus?: string, onFocus?: Function, onExitFocus?: Function }} props
 */
function UiSelectionEditor(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const ui = uiIsObject(source.ui) ? source.ui : null
  // 插入记号后把光标放到记号之后（hooks 在早退之前，保证每次渲染的调用顺序一致）。
  const promptRef = useRef(null)
  const caret = ui !== null && uiIsObject(ui.mentionCaret) ? ui.mentionCaret : null
  useEffect(() => {
    const node = promptRef.current
    if (node === null || node === undefined || caret === null) return
    if (caret.field !== 'prompt' || !Number.isInteger(caret.at)) return
    try {
      node.focus()
      node.setSelectionRange(caret.at, caret.at)
    } catch {
      /* 探针 / 没有 setSelectionRange 的环境：光标停在末尾也不影响写回 */
    }
  }, [caret?.seq])
  if (ui === null) return null
  const selection = uiAsString(ui.selection)
  const focus = uiAsString(source.focus)
  const onFocus = typeof source.onFocus === 'function' ? source.onFocus : uiNoop
  const onExitFocus = typeof source.onExitFocus === 'function' ? source.onExitFocus : uiNoop
  const focused = focus !== '' && focus === selection
  const cannotFocus = selection === '' || selection === 'body' || ui.selectedRow === null || ui.selectedRow === undefined
  const row = ui.selectedRow
  // 检索（R-77）：`/` 技能 / `@` 页面；菜单只属于这一个输入框（field = 'prompt'）。
  const mention = uiIsObject(ui.mention) && ui.mention.field === 'prompt' ? ui.mention : null
  const mentionOptions = Array.isArray(ui.mentionOptions) ? ui.mentionOptions : []
  const mentionIndex = Number.isInteger(ui.mentionIndex) ? ui.mentionIndex : 0
  const mentionInput = typeof ui.mentionInput === 'function' ? ui.mentionInput : uiNoop
  const mentionMove = typeof ui.mentionMove === 'function' ? ui.mentionMove : uiNoop
  const mentionClose = typeof ui.mentionClose === 'function' ? ui.mentionClose : uiNoop
  const applyMention = typeof ui.applyMention === 'function' ? ui.applyMention : uiNoop
  return h('div', { className: 'vibe-ui-section', 'data-vibe-ui-selection': '' },
    h('p', { className: 'vibe-ui-section-title' }, '选中元素'),
    selection === ''
      ? h('p', { className: 'vibe-ui-hint', 'data-vibe-ui-no-selection': '' }, UI_TEXT.emptyPage)
      : h('div', { className: 'vibe-ui-element', 'data-vibe-ui-selected': selection },
        h('div', null, h('code', null, selection)),
        row !== null && row !== undefined
          ? h('div', { className: 'vibe-ui-element-meta' }, '<' + row.tag + '>' + (row.className === '' ? '' : ' .' + row.className))
          : null,
        h('textarea', {
          className: 'vibe-ui-textarea',
          'data-vibe-ui-prompt': '',
          ref: (node) => {
            promptRef.current = node
          },
          placeholder: '写提示词：这里要什么、改成什么、别动什么（/ 技能 · @ 页面 · Ctrl/⌘+Enter 保存）',
          value: uiAsString(ui.promptOfSelection),
          onInput: (event) => {
            const text = uiAsString(event?.target?.value)
            ui.setPrompt(text)
            mentionInput('prompt', '', text, uiInputCaretOf(event, text))
          },
          onChange: (event) => ui.setPrompt(uiAsString(event?.target?.value)),
          onKeyDown: (event) => {
            if (uiMentionKeyOf(event, mention, {
              index: mentionIndex,
              move: mentionMove,
              apply: applyMention,
              close: mentionClose,
            })) return
            if (event?.key === 'Enter' && (event.metaKey === true || event.ctrlKey === true)) {
              if (typeof event.preventDefault === 'function') event.preventDefault()
              ui.save()
            }
          },
        }),
        mention === null
          ? null
          : h(UiMentionMenu, {
            kind: mention.kind,
            options: mentionOptions,
            index: mentionIndex,
            note: uiAsString(ui.skillsError),
            onPick: (at) => applyMention(at),
            onHover: (at) => mentionMove(at - mentionIndex),
          }),
        h('div', { className: 'vibe-ui-focus-actions', 'data-vibe-ui-focus-actions': '' },
          h('button', {
            type: 'button',
            className: 'vibe-ui-mini vibe-ui-focus-btn',
            'data-vibe-ui-focus-enter': focused ? undefined : '',
            'data-vibe-ui-focus-exit': focused ? '' : undefined,
            'data-state': focused ? 'on' : 'off',
            disabled: cannotFocus,
            title: cannotFocus
              ? (selection === 'body' ? UI_TEXT.focus.body : UI_TEXT.focus.noId)
              : (focused ? UI_TEXT.focus.backTitle : UI_TEXT.focus.enterTitle),
            onClick: () => (focused ? onExitFocus() : onFocus(selection)),
          }, (focused ? '⤡ ' + UI_TEXT.focus.exit : '⤢ ' + UI_TEXT.focus.enter)),
        ),
        h('p', { className: 'vibe-ui-hint' }, '空着 = 删除这条提示词；保存后写在 .annotations.json，页面 HTML 不变。'),
      ),
  )
}

/**
 * 本页标注列表（提示词 / 占位，可完成 / 重开 / 删除）。
 * @param {{ ui: Record<string, any> }} props
 */
function UiAnnotationList(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const ui = uiIsObject(source.ui) ? source.ui : null
  // 占位输入框的 DOM 句柄（按旁注 id 记）：插入记号后把光标放到记号之后。hooks 在早退之前。
  const promptRefs = useRef({})
  const caret = ui !== null && uiIsObject(ui.mentionCaret) ? ui.mentionCaret : null
  useEffect(() => {
    if (caret === null || caret.field !== 'insert' || !Number.isInteger(caret.at)) return
    const node = promptRefs.current[caret.id]
    if (node === null || node === undefined) return
    try {
      node.focus()
      node.setSelectionRange(caret.at, caret.at)
    } catch {
      /* 探针 / 没有 setSelectionRange 的环境：不影响写回 */
    }
  }, [caret?.seq])
  if (ui === null) return null
  const items = Array.isArray(ui.items) ? ui.items : []
  const danglingIds = new Set((Array.isArray(ui.dangling) ? ui.dangling : []).map((item) => item.id))
  // 检索（R-77）：占位输入框各有一条提示词，菜单只属于正在输入的那一条（field = 'insert' + id）。
  const mention = uiIsObject(ui.mention) && ui.mention.field === 'insert' ? ui.mention : null
  const mentionOptions = Array.isArray(ui.mentionOptions) ? ui.mentionOptions : []
  const mentionIndex = Number.isInteger(ui.mentionIndex) ? ui.mentionIndex : 0
  const mentionInput = typeof ui.mentionInput === 'function' ? ui.mentionInput : uiNoop
  const mentionMove = typeof ui.mentionMove === 'function' ? ui.mentionMove : uiNoop
  const mentionClose = typeof ui.mentionClose === 'function' ? ui.mentionClose : uiNoop
  const applyMention = typeof ui.applyMention === 'function' ? ui.applyMention : uiNoop
  /** 这一行的占位输入框是不是正在检索（field = 'insert' 且 id 对得上）。 */
  const rowMentionOf = (entry) => (mention !== null && uiAsString(mention.id) === uiAsString(entry.id) ? mention : null)
  if (items.length === 0) {
    return h('div', { className: 'vibe-ui-section', 'data-vibe-ui-annotations-section': '' },
      h('p', { className: 'vibe-ui-section-title' }, '本页标注（0）'),
      h('p', { className: 'vibe-ui-hint', 'data-vibe-ui-no-annotations': '' }, '本页还没有标注：选中元素写提示词，或从组件库拖一个占位。'),
    )
  }
  return h('div', { className: 'vibe-ui-section', 'data-vibe-ui-annotations-section': '' },
    h('p', { className: 'vibe-ui-section-title' }, '本页标注（' + String(items.length) + '）'),
    h('ul', { className: 'vibe-ui-annotations', 'data-vibe-ui-annotations': '' },
      items.map((item) => h('li', {
        key: item.id,
        className: 'vibe-ui-annotation',
        'data-vibe-ui-annotation': item.id,
        'data-kind': item.kind,
        'data-status': item.status,
        'data-dangling': danglingIds.has(item.id) ? 'true' : 'false',
      },
      h('div', { className: 'vibe-ui-annotation-head' },
        h(Badge, { tone: item.status === UI_STATUS_DONE ? 'ok' : 'muted' }, uiKindLabelOf(item.kind)),
        h('code', null, item.kind === UI_KIND_INSERT ? '@' + item.parent : item.target),
        danglingIds.has(item.id) ? h(Badge, { tone: 'warn' }, '悬空') : null,
        item.status === UI_STATUS_DONE ? h(Badge, { tone: 'ok' }, '已完成') : null,
      ),
      item.kind === UI_KIND_INSERT
        ? h('div', { className: 'vibe-ui-element-meta' }, '在父元素第 ' + String(item.index + 1) + ' 个位置插入「' + uiComponentLabelOf(item.component) + '」')
        : null,
      item.kind === UI_KIND_INSERT
        ? h('textarea', {
          className: 'vibe-ui-textarea',
          'data-vibe-ui-annotation-prompt': item.id,
          ref: (node) => {
            if (node === null || node === undefined) delete promptRefs.current[item.id]
            else promptRefs.current[item.id] = node
          },
          placeholder: '写这里要加什么（/ 技能 · @ 页面）',
          value: uiAsString(item.prompt),
          onInput: (event) => {
            const text = uiAsString(event?.target?.value)
            ui.setItemPrompt(item.id, text)
            mentionInput('insert', item.id, text, uiInputCaretOf(event, text))
          },
          onChange: (event) => ui.setItemPrompt(item.id, uiAsString(event?.target?.value)),
          onKeyDown: (event) => {
            uiMentionKeyOf(event, rowMentionOf(item), {
              index: mentionIndex,
              move: mentionMove,
              apply: applyMention,
              close: mentionClose,
            })
          },
        })
        : h('p', {
          className: 'vibe-ui-annotation-prompt',
          onClick: () => ui.selectElement(item.target),
        }, uiAsString(item.prompt) === '' ? '（还没有提示词）' : uiPromptBriefOf(item.prompt)),
      rowMentionOf(item) === null
        ? null
        : h(UiMentionMenu, {
          kind: mention.kind,
          options: mentionOptions,
          index: mentionIndex,
          note: uiAsString(ui.skillsError),
          onPick: (at) => applyMention(at),
          onHover: (at) => mentionMove(at - mentionIndex),
        }),
      h('div', { className: 'vibe-ui-annotation-actions' },
        item.kind === UI_KIND_PROMPT
          ? h('button', {
            type: 'button',
            className: 'vibe-ui-mini',
            'data-vibe-ui-annotation-select': item.id,
            onClick: () => ui.selectElement(item.target),
          }, '选中元素')
          : null,
        item.status === UI_STATUS_OPEN
          ? h('button', {
            type: 'button',
            className: 'vibe-ui-mini',
            'data-vibe-ui-annotation-done': item.id,
            onClick: () => ui.markDone(item.id),
          }, '标记完成')
          : h('button', {
            type: 'button',
            className: 'vibe-ui-mini',
            'data-vibe-ui-annotation-reopen': item.id,
            onClick: () => ui.reopenItem(item.id),
          }, '重新打开'),
        h('button', {
          type: 'button',
          className: 'vibe-ui-mini',
          'data-vibe-ui-annotation-remove': item.id,
          onClick: () => ui.removeItem(item.id),
        }, '删除'),
      ),
      )),
    ),
  )
}

/**
 * 组件库：占位模板 chip（拖或点）。组件库只是便利清单，不限制页面写法。
 * @param {{ onInsert?: Function, selection?: string }} props
 */
function UiPalette(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const onInsert = typeof source.onInsert === 'function' ? source.onInsert : uiNoop
  const selection = uiAsString(source.selection)
  return h('div', { className: 'vibe-ui-section', 'data-vibe-ui-palette': '' },
    h('p', { className: 'vibe-ui-section-title' }, '组件库（插入占位，不写 HTML）'),
    h('div', { className: 'vibe-ui-palette' },
      UI_COMPONENT_LIST.map((component) => h('button', {
        key: component.id,
        type: 'button',
        className: 'vibe-ui-chip',
        draggable: true,
        'data-vibe-ui-component': component.id,
        title: component.prompt,
        onDragStart: (event) => {
          if (event?.dataTransfer !== null && event?.dataTransfer !== undefined) {
            event.dataTransfer.setData('application/x-vibe-ui-component', component.id)
            event.dataTransfer.effectAllowed = 'copy'
          }
        },
        onClick: () => onInsert(component.id, { parent: selection !== '' ? selection : 'body', index: 9999 }),
      }, component.label)),
    ),
    h('p', { className: 'vibe-ui-hint' }, '拖到左侧元素 / 页面元素上，或先选中元素再点组件：只插一条「这里要加什么」的占位。'),
  )
}
