/**
 * dsh-vibe-studio — client View：示意图检查器 · SCREEN 段
 *
 * 画面与草图级检查器（尺寸 / 入口 / 元信息）。
 * 结构迁移批次 3 起从 `sketch-inspector.js` 纯搬运而来（行为零变化）；段间靠同一 factory 作用域
 * （函数声明整体提升），不新增状态。
 */

/**
 * 折叠分组（R-46 / 提案 0041）：用原生 `<details>`（浏览器自带展开状态与键盘可达性），
 * 默认收起；标题常驻并带字段数徽标，避免「藏起来的字段像丢了」。
 */
function sketchFoldNode(id, title, count, children) {
  return h('details', { key: 'fold-' + id, className: 'vibe-sk-fold', 'data-vibe-sk-fold': id },
    h('summary', { className: 'vibe-sk-fold-head', 'data-vibe-sk-fold-head': id },
      h('span', { className: 'vibe-sk-fold-title' }, title),
      h('span', { className: 'vibe-sk-fold-count' }, String(count)),
    ),
    h('div', { className: 'vibe-sk-fold-body' }, children),
  )
}

/** 画面 / 草图的检查器（未选中元素时）。 */
function sketchScreenInspectorVNode(editor, ui) {
  const doc = editor.document
  const activeScreen = sketchActiveScreenOf(editor)
  const style = isSketchObject(doc.style) ? doc.style : {}
  const accent = isSketchObject(style.accent) ? style.accent : {}
  const screens = Array.isArray(doc.screens) ? doc.screens.filter((entry) => isSketchObject(entry)) : []
  const nodes = []

  const commitDocName = (value) => {
    const next = String(value).trim()
    if (!isSketchKebab(next)) {
      ui.setters.setDocNameError('name 必须是 kebab-case（同时是文件名）')
      return
    }
    ui.setters.setDocNameError('')
    editor.setMeta({ name: next })
  }
  const commitMeta = (fields) => editor.setMeta(fields)
  const commitAccent = (patch) => {
    const next = { ...accent, ...patch }
    for (const key of Object.keys(next)) {
      if (next[key] === undefined) delete next[key]
    }
    commitMeta({ accent: Object.keys(next).length > 0 ? next : undefined })
  }

  nodes.push(sketchSubHead('草图（顶层字段）', asString(doc.name), 'sub-doc'))
  nodes.push(h(SketchFieldText, {
    key: 'd-title',
    field: 'doc-title',
    label: 'title（人读的名字）',
    value: asString(doc.title),
    onCommit: (value) => commitMeta({ title: value }),
  }))
  nodes.push(h(SketchFieldText, {
    key: 'd-name',
    field: 'doc-name',
    label: 'name（kebab-case，同时是文件名）',
    value: asString(doc.name),
    error: ui.state.docNameError,
    onCommit: commitDocName,
  }))
  nodes.push(h('div', { key: 'd-style', className: 'vibe-sk-row2' },
    h(SketchFieldSelect, {
      key: 'd-density',
      field: 'doc-density',
      label: 'style.density',
      value: asString(style.density),
      options: sketchSelectOptions(['compact', 'comfortable', 'spacious']),
      onCommit: (value) => commitMeta({ density: value }),
    }),
    h(SketchFieldSelect, {
      key: 'd-radius',
      field: 'doc-radius',
      label: 'style.radius',
      value: asString(style.radius),
      options: sketchSelectOptions(['sharp', 'soft', 'round']),
      onCommit: (value) => commitMeta({ radius: value }),
    }),
  ))
  nodes.push(h(SketchFieldText, {
    key: 'd-accent',
    field: 'doc-accent',
    label: 'style.accent.hue（主色语义，如「蓝」）',
    value: asString(accent.hue),
    onCommit: (value) => commitAccent({ hue: value === '' ? undefined : value }),
  }))
  nodes.push(h(SketchFieldText, {
    key: 'd-accent-usage',
    field: 'doc-accent-usage',
    label: 'style.accent.usage（主色用在哪）',
    value: asString(accent.usage),
    onCommit: (value) => commitAccent({ usage: value === '' ? undefined : value }),
  }))
  nodes.push(h(SketchFieldArea, {
    key: 'd-reference',
    field: 'doc-reference',
    label: 'style.reference（一句风格参考）',
    value: asString(style.reference),
    rows: 2,
    onCommit: (value) => commitMeta({ reference: value }),
  }))

  if (activeScreen === null) {
    nodes.push(sketchSubHead('当前画面', null, 'sub-screen-none'))
    nodes.push(h('div', { key: 'no-screen', className: 'vibe-sk-inspector-hint' }, '没有当前画面：在左栏画面列表里选一屏，或用下面「新增画面」。'))
  } else {
    const screenId = asString(activeScreen.id)
    const writeScreen = (fields) => editor.setScreenFields({ screenId, fields })
    const stateTargets = screens.filter((entry) => asString(entry.type) !== 'state').map((entry) => asString(entry.id))
    nodes.push(sketchSubHead('当前画面', asString(activeScreen.type) + ' · ' + screenId, 'sub-screen'))
    nodes.push(h(SketchFieldText, {
      key: 's-title',
      field: 'screen-title',
      label: 'title',
      value: asString(activeScreen.title),
      onCommit: (value) => writeScreen({ title: value }),
    }))
    nodes.push(h(SketchFieldArea, {
      key: 's-intent',
      field: 'screen-intent',
      label: 'intent（一句话：这个画面解决什么）',
      value: asString(activeScreen.intent),
      rows: 2,
      onCommit: (value) => writeScreen({ intent: value }),
    }))
    nodes.push(h(SketchFieldSelect, {
      key: 's-size',
      field: 'screen-size',
      label: 'size（画布档位）',
      value: asString(activeScreen.size) || 'md',
      options: sketchSelectOptions(SKETCH_SCREEN_SIZES),
      onCommit: (value) => writeScreen({ size: value }),
    }))
    if (activeScreen.type === 'popover') {
      nodes.push(h(SketchFieldText, {
        key: 's-anchor',
        field: 'screen-anchor',
        label: 'anchor（"画面id/元素id"）',
        value: asString(activeScreen.anchor),
        hint: '预览时按这个元素的实际位置 + placement 定位弹层',
        onCommit: (value) => writeScreen({ anchor: String(value).trim() }),
      }))
      nodes.push(h(SketchFieldSelect, {
        key: 's-placement',
        field: 'screen-placement',
        label: 'placement',
        value: asString(activeScreen.placement) || 'bottom-start',
        options: sketchSelectOptions(SKETCH_PLACEMENTS),
        onCommit: (value) => writeScreen({ placement: value }),
      }))
    }
    if (activeScreen.type === 'state') {
      nodes.push(h(SketchFieldSelect, {
        key: 's-target',
        field: 'screen-target',
        label: 'target（被变体的画面）',
        value: asString(activeScreen.target),
        options: sketchSelectOptions(stateTargets, '（选画面）'),
        onCommit: (value) => writeScreen({ target: value }),
      }))
      nodes.push(h(SketchFieldSelect, {
        key: 's-state',
        field: 'screen-state',
        label: 'state',
        value: asString(activeScreen.state) || 'empty',
        options: sketchSelectOptions(SKETCH_STATE_KEYS),
        onCommit: (value) => writeScreen({ state: value }),
      }))
      nodes.push(h(SketchFieldText, {
        key: 's-applyto',
        field: 'screen-applyto',
        label: 'applyTo（元素 id，逗号分隔）',
        value: (Array.isArray(activeScreen.applyTo) ? activeScreen.applyTo : []).map((id) => asString(id)).join(', '),
        error: ui.state.applyToError,
        hint: '这些元素必须在 target 画面里声明了同名 states.<state>',
        onCommit: (value) => {
          const list = String(value).split(',').map((entry) => entry.trim()).filter((entry) => entry !== '')
          ui.setters.setApplyToError(list.length === 0 ? 'state 画面至少要声明一个 applyTo 元素 id' : '')
          writeScreen({ applyTo: list })
        },
      }))
    }
    nodes.push(h('div', { key: 's-actions', className: 'vibe-sk-actions' },
      h('button', {
        type: 'button',
        className: 'vibe-sk-btn',
        'data-vibe-sk-set-entry': '',
        disabled: asString(doc.entry) === screenId,
        title: '预览从这个画面开始',
        onClick: () => editor.setEntry(screenId),
      }, asString(doc.entry) === screenId ? '★ 当前 entry' : '设为 entry'),
      h('button', {
        type: 'button',
        className: 'vibe-sk-btn vibe-sk-btn--danger',
        'data-vibe-sk-remove-screen': '',
        disabled: screens.length <= 1,
        title: screens.length <= 1 ? '至少保留一个画面' : '删除这个画面（可从撤销里恢复）',
        onClick: () => editor.removeScreen(screenId),
      }, '删除画面'),
    ))
  }

  nodes.push(sketchSubHead('新增画面', '六型', 'sub-add-screen'))
  nodes.push(h('div', { key: 'add-row', className: 'vibe-sk-row2' },
    h(SketchFieldSelect, {
      key: 'add-type',
      field: 'screen-new-type',
      label: 'type',
      value: ui.state.newScreenType,
      options: sketchSelectOptions(SKETCH_SCREEN_TYPES),
      onCommit: (value) => ui.setters.setNewScreenType(value),
    }),
    h(SketchFieldText, {
      key: 'add-title',
      field: 'screen-new-title',
      label: 'title（可留空）',
      value: ui.state.newScreenTitle,
      onCommit: (value) => ui.setters.setNewScreenTitle(value),
    }),
  ))
  nodes.push(h('div', { key: 'add-btn', className: 'vibe-sk-actions' },
    h('button', {
      type: 'button',
      className: 'vibe-sk-btn',
      'data-vibe-sk-add-screen-confirm': '',
      onClick: () => {
        const changed = editor.addScreen({
          type: ui.state.newScreenType,
          title: ui.state.newScreenTitle,
          target: asString(doc.entry),
        })
        if (changed === true) ui.setters.setNewScreenTitle('')
      },
    }, '＋ 新增画面'),
    h('span', { className: 'vibe-sk-field-hint' }, '新增画面不会自动改 entry；state 画面会自动指向当前 entry。'),
  ))

  return h('div', { className: 'vibe-sk-inspector', 'data-vibe-sk-inspector': 'screen' }, nodes)
}
