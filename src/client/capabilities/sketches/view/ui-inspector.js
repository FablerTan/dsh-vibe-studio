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
  /** 选中元素写的跨页记号（R-94）：有就在卡片里给「目标 + 打开该页」，没有不占位。 */
  const selectedNav = uiIsObject(ui.selectedNav) ? ui.selectedNav : null
  /** 选中元素声明的覆盖层（R-100）：标注态只给入口，不在点击时抢着打开。 */
  const sceneInfo = uiIsObject(ui.sceneInfo) ? ui.sceneInfo : null
  const selectedOpens = sceneInfo === null ? null : uiSceneOpensTargetOf(sceneInfo, selection)
  // 检索（R-77）：`/` 技能 / `@` 页面；菜单只属于这一个输入框（field = 'prompt'）。
  const mention = uiIsObject(ui.mention) && ui.mention.field === 'prompt' ? ui.mention : null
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
        selectedNav === null
          ? null
          : h('div', {
            className: 'vibe-ui-nav-target',
            'data-vibe-ui-nav-target': selectedNav.id,
            'data-missing': selectedNav.exists === true ? 'false' : 'true',
          },
          h('span', { className: 'vibe-ui-nav-target-label' },
            UI_TEXT.nav.targetPrefix + (selectedNav.exists === true ? selectedNav.title : UI_TEXT.nav.missing)),
          h('button', {
            type: 'button',
            className: 'vibe-ui-mini vibe-ui-nav-open',
            'data-vibe-ui-nav-open': selectedNav.id,
            disabled: selectedNav.exists !== true,
            title: selectedNav.exists === true ? UI_TEXT.nav.openTitle : UI_TEXT.nav.missingTitle,
            onClick: () => {
              if (typeof ui.navigateTo === 'function') ui.navigateTo(selectedNav.id)
            },
          }, UI_TEXT.nav.open),
          ),
        selectedOpens === null
          ? null
          : h('div', {
            className: 'vibe-ui-nav-target vibe-ui-opens-target',
            'data-vibe-ui-opens-target': selectedOpens.id,
            'data-missing': selectedOpens.exists === true ? 'false' : 'true',
          },
          h('span', { className: 'vibe-ui-nav-target-label' },
            UI_TEXT.scene.overlayPrefix + '：' + (selectedOpens.exists === true ? selectedOpens.title : selectedOpens.id)),
          h('button', {
            type: 'button',
            className: 'vibe-ui-mini vibe-ui-overlay-open',
            'data-vibe-ui-overlay-open': selectedOpens.id,
            disabled: selectedOpens.exists !== true,
            title: UI_TEXT.scene.openOverlayTitle,
            onClick: () => {
              if (typeof ui.openOverlay === 'function') ui.openOverlay(selectedOpens.id)
            },
          }, UI_TEXT.scene.openOverlay),
          ),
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
            const at = uiInputCaretOf(event, text)
            ui.setPrompt(text)
            mentionInput('prompt', '', text, at, uiMentionAnchorOf(event?.target, at))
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
  // 场景（R-100）：目标在隐藏变体 / 未打开的覆盖层里时，给「所在场景」徽标，点一下切过去并选中。
  const sceneInfo = uiIsObject(ui.sceneInfo) ? ui.sceneInfo : null
  const sceneValue = uiIsObject(ui.scene) ? ui.scene : null
  const sceneBadgeOf = (vsId) => {
    const target = uiAsString(vsId)
    if (sceneInfo === null || target === '' || uiSceneVisibleOf(sceneInfo, target, sceneValue)) return null
    const meta = uiSceneTargetSceneOf(sceneInfo, target)
    return h('button', {
      type: 'button',
      className: 'vibe-ui-mini vibe-ui-scene-badge',
      'data-vibe-ui-annotation-scene': target,
      title: UI_TEXT.scene.jumpTitle,
      onClick: () => {
        if (typeof ui.activateSceneFor === 'function') ui.activateSceneFor(target)
        else ui.selectElement(target)
      },
    }, UI_TEXT.scene.inScene + '：' + (meta.label === '' ? '其他场景' : meta.label))
  }
  /** 选中元素（或占位父元素）时，若在隐藏场景里先切过去，否则只选中。 */
  const selectTargetOf = (target) => {
    if (typeof ui.activateSceneFor === 'function') ui.activateSceneFor(target)
    else ui.selectElement(target)
  }
  // 检索（R-77）：占位输入框各有一条提示词，菜单只属于正在输入的那一条（field = 'insert' + id）。
  const mention = uiIsObject(ui.mention) && ui.mention.field === 'insert' ? ui.mention : null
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
        sceneBadgeOf(item.kind === UI_KIND_INSERT ? item.parent : item.target),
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
            const at = uiInputCaretOf(event, text)
            ui.setItemPrompt(item.id, text)
            mentionInput('insert', item.id, text, at, uiMentionAnchorOf(event?.target, at))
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
          onClick: () => selectTargetOf(item.target),
        }, uiAsString(item.prompt) === '' ? '（还没有提示词）' : uiPromptBriefOf(item.prompt)),
      h('div', { className: 'vibe-ui-annotation-actions' },
        item.kind === UI_KIND_PROMPT
          ? h('button', {
            type: 'button',
            className: 'vibe-ui-mini',
            'data-vibe-ui-annotation-select': item.id,
            onClick: () => selectTargetOf(item.target),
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
