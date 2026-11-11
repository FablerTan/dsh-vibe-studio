/**
 * dsh-vibe-studio — client View：示意图检查器 · ELEMENT 段
 *
 * 元素检查器（按原语给字段 / 布局 / 数据 / 状态 / 动作）。
 * 结构迁移批次 3 起从 `sketch-inspector.js` 纯搬运而来（行为零变化）；段间靠同一 factory 作用域
 * （函数声明整体提升），不新增状态。
 */

/** 元素的检查器（选中态）。 */
function sketchElementInspectorVNode(editor, selected, ui) {
  const doc = editor.document
  const screen = selected.screen
  const el = selected.el
  const screenId = asString(screen.id)
  const elId = asString(el.id)
  const issues = sketchElementIssuesOf(doc, editor.issues, screenId, elId)
  const layout = isSketchObject(el.layout) ? el.layout : {}
  const data = isSketchObject(el.data) ? el.data : {}
  const states = isSketchObject(el.states) ? el.states : {}
  const actions = Array.isArray(el.actions) ? el.actions.filter((entry) => isSketchObject(entry)) : []
  const screenIds = (Array.isArray(doc.screens) ? doc.screens : []).map((entry) => asString(entry !== null && entry !== undefined ? entry.id : '')).filter((id) => id !== '')
  const parent = screen.root ? findParentOf(screen.root, elId) : null
  const isRoot = screen.root !== null && screen.root !== undefined && asString(screen.root.id) === elId
  const parentType = parent !== null && parent !== undefined && parent.parent !== undefined && parent.parent !== null ? asString(parent.parent.type) : ''
  // 尺寸 / 弹性是单值（v3）：文案按父容器方向命名（vstack 纵向 / hstack 横向）；root / zstack 说清下一步。
  const sizingCopy = sketchSizingCopy(parentType, isRoot)

  const write = (fields) => editor.setFields({ screenId, elId, fields })
  const patchLayout = (patch) => {
    const next = {}
    for (const key of Object.keys(layout)) next[key] = layout[key]
    for (const key of Object.keys(patch)) {
      if (patch[key] === undefined) delete next[key]
      else next[key] = patch[key]
    }
    write({ layout: Object.keys(next).length > 0 ? next : undefined })
  }
  const patchData = (patch) => {
    const next = {}
    for (const key of Object.keys(data)) next[key] = data[key]
    for (const key of Object.keys(patch)) {
      if (patch[key] === undefined) delete next[key]
      else next[key] = patch[key]
    }
    write({ data: Object.keys(next).length > 0 ? next : undefined })
  }
  const commitId = (value) => {
    const nextId = String(value).trim()
    if (nextId === elId) {
      ui.setters.setIdError('')
      return
    }
    if (!isSketchKebab(nextId)) {
      ui.setters.setIdError('id 必须是 kebab-case（小写字母 / 数字 / 短横线，字母开头）')
      return
    }
    ui.setters.setIdError('')
    editor.renameNode({ screenId, elId, nextId })
  }
  const commitDataFields = (value) => {
    const fields = String(value).split(',').map((entry) => entry.trim()).filter((entry) => entry !== '')
    if (fields.length === 0) {
      ui.setters.setDataFieldsError('至少写一个列名 / 字段名（逗号分隔）')
      return
    }
    ui.setters.setDataFieldsError('')
    patchData({ fields })
  }
  const commitDataSample = (value) => {
    let parsed
    try {
      parsed = JSON.parse(String(value))
    } catch (error) {
      ui.setters.setDataSampleError('sample 不是合法 JSON：' + (error !== null && typeof error === 'object' && error.message ? error.message : String(error)))
      return
    }
    if (!Array.isArray(parsed) || parsed.length === 0 || parsed.some((row) => !isSketchObject(row))) {
      ui.setters.setDataSampleError('sample 必须是非空的对象数组（键 = fields 里的字段名）')
      return
    }
    ui.setters.setDataSampleError('')
    patchData({ sample: parsed })
  }
  const commitState = (key, on) => {
    const next = {}
    for (const name of Object.keys(states)) next[name] = states[name]
    if (on) {
      const current = isSketchObject(next[key]) ? next[key] : {}
      next[key] = { label: asString(current.label) || asString(SKETCH_STATE_LABELS[key]) || key }
    } else {
      delete next[key]
    }
    write({ states: Object.keys(next).length > 0 ? next : undefined })
  }
  const commitStateLabel = (key, value) => {
    if (!isSketchObject(states[key])) return
    const next = {}
    for (const name of Object.keys(states)) next[name] = states[name]
    next[key] = { ...next[key], label: String(value) }
    write({ states: next })
  }
  const commitAction = (index, patch) => {
    const next = actions.map((entry) => ({ ...entry }))
    next[index] = { ...next[index], ...patch }
    if (next[index].do === 'close') delete next[index].target
    if (next[index].do !== 'switch') delete next[index].into
    write({ actions: next })
  }
  const removeAction = (index) => {
    const next = actions.filter((entry, cursor) => cursor !== index).map((entry) => ({ ...entry }))
    write({ actions: next.length > 0 ? next : undefined })
  }
  const addAction = () => {
    const next = actions.map((entry) => ({ ...entry }))
    const target = screenIds.find((id) => id !== screenId) || screenIds[0] || ''
    next.push({ trigger: 'click', do: 'open', target })
    write({ actions: next })
  }
  const moveBy = (delta) => {
    if (parent === null || isRoot) return
    const host = parent.parent
    const hostId = asString(host.id) === asString(screen.root.id) ? '' : asString(host.id)
    const total = Array.isArray(host.children) ? host.children.length : 0
    if (delta < 0 && parent.index <= 0) return
    if (delta > 0 && parent.index >= total - 1) return
    const index = delta > 0 ? parent.index + 2 : parent.index - 1
    editor.moveNode({ screenId, elId, hostElId: hostId, index })
  }

  const primitive = sketchPrimitiveOf(el.type)
  const variantId = sketchVariantIdOf(el)
  const variant = sketchVariantOf(el)
  const canContain = primitive !== null && primitive.canContain === true
  const nodes = []
  nodes.push(h('div', { key: 'head', className: 'vibe-sk-item-head' },
    h('span', { className: 'vibe-sk-role-tag' }, sketchTypeLabelOf(el)),
    primitive !== null ? h('span', { className: 'vibe-sk-item-id' }, primitive.name + (variant !== null ? ' · ' + variant.name : '')) : null,
    asString(el.role) === '' ? null : h('span', { className: 'vibe-sk-item-id' }, 'role=' + asString(el.role) + '（' + sketchTagNameOf(el.role) + '）'),
    h('span', { className: 'vibe-sk-item-id' }, elId),
    h('span', { className: 'vibe-sk-item-id' }, asString(screen.id)),
  ))

  if (issues.errors.length > 0 || issues.warnings.length > 0) {
    const issueNodes = []
    issues.errors.slice(0, 2).forEach((entry, index) => issueNodes.push(h('span', { key: 'ie-' + String(index), className: 'vibe-sk-field-error' }, '✘ ' + asString(entry.message))))
    issues.warnings.slice(0, 2).forEach((entry, index) => issueNodes.push(h('span', { key: 'iw-' + String(index), className: 'vibe-sk-field-hint' }, '⚠ ' + asString(entry.message))))
    nodes.push(h('div', { key: 'issues', className: 'vibe-sk-field', 'data-vibe-sk-el-issues': '' }, issueNodes))
  }

  // 主入口（R-46）：hint 放到第一屏——它是压缩树里 AI 唯一必读的语义字段。
  const copyBrief = () => {
    if (copyText(sketchElementBrief(screen.id, el), 'sketch-element.txt', 'text/plain') !== true) {
      editor.flash('复制失败：剪贴板不可用，可手动从上面的文本框复制。')
    }
  }
  nodes.push(h('div', { key: 'hint-block', className: 'vibe-sk-hint-block', 'data-vibe-sk-hint-block': '' },
    h('div', { className: 'vibe-sk-hint-title' }, '这里要什么（hint）'),
    h(SketchFieldArea, {
      key: 'f-hint',
      field: 'hint',
      label: '一句人话：谁在用、他要做什么、点了会怎样',
      value: asString(el.hint),
      rows: 4,
      onCommit: (value) => write({ hint: value }),
    }),
    h('div', { key: 'hint-foot', className: 'vibe-sk-hint-foot' },
      h('button', {
        key: 'copy',
        type: 'button',
        className: 'vibe-sk-btn',
        'data-vibe-sk-copy-hint': '',
        title: '只复制这一个元素：画面 / 元素 · 文案 · hint',
        onClick: copyBrief,
      }, '复制这条给 AI'),
      h('span', { key: 'note', className: 'vibe-sk-hint-note' }, '这段话会随压缩树一起给 AI'),
    ),
  ))
  // 其余字段收进默认折叠的分组：字段集合与改动前完全一致，只是不再一列平铺。
  const contentNodes = []
  contentNodes.push(h(SketchFieldText, {
    key: 'f-id',
    field: 'id',
    label: 'id（kebab-case，画面内唯一）',
    value: elId,
    error: ui.state.idError,
    onCommit: commitId,
  }))
  contentNodes.push(h(SketchFieldSelect, {
    key: 'f-type',
    field: 'type',
    label: 'type（原语）',
    value: asString(el.type),
    options: sketchNamedOptions(SKETCH_INSPECTOR_TYPES.map((type) => ({ value: type, name: sketchPrimitiveOf(type).name + ' · ' + type }))),
    onCommit: (value) => {
      const nextPrimitive = sketchPrimitiveOf(value)
      if (nextPrimitive === null) return
      if (nextPrimitive.canContain !== true && Array.isArray(el.children) && el.children.length > 0) {
        editor.flash('type=' + value + ' 不能装子元素：先把 children 移走，或留成 hstack / vstack / zstack。')
        return
      }
      const nextVariant = typeof nextPrimitive.defaultVariant === 'string' ? nextPrimitive.defaultVariant : ''
      const defaultTag = sketchDefaultTagOf(value, nextVariant)
      write({
        type: value,
        variant: nextVariant === '' ? undefined : nextVariant,
        role: defaultTag === '' ? undefined : defaultTag,
      })
    },
  }))
  if (primitive !== null && sketchVariantOptions(el.type).length > 0) {
    contentNodes.push(h(SketchFieldSelect, {
      key: 'f-variant',
      field: 'variant',
      label: 'variant（原语内的形态）',
      value: variantId,
      options: sketchNamedOptions(sketchVariantOptions(el.type)),
      onCommit: (value) => write({ variant: value === '' ? undefined : value }),
    }))
  }
  contentNodes.push(h(SketchFieldSelect, {
    key: 'f-role',
    field: 'role',
    label: 'role（语义标签，可空）',
    value: asString(el.role),
    options: sketchNamedOptions(sketchTagOptions().flatMap((group) => group.tags), '（不设置）'),
    onCommit: (value) => write({ role: value === '' ? undefined : value }),
  }))
  if (asString(el.type) === 'screen') {
    const slotCandidates = sketchSlotScreensOf(doc)
    contentNodes.push(h(SketchFieldSelect, {
      key: 'f-screen',
      field: 'screen',
      label: 'screen（这块区域显示哪一屏）',
      value: asString(el.screen),
      options: sketchNamedOptions(slotCandidates.map((entry) => ({ value: entry.id, name: entry.title + ' · ' + entry.id })), '（未选择）'),
      hint: '可选：' + (slotCandidates.length > 0 ? slotCandidates.map((entry) => entry.id).join(' / ') : '还没有可引用的画面（先加 window / panel / page 画面）')
        + '；点别的组件用 do=switch + into 指向这个插槽即可切换',
      onCommit: (value) => write({ screen: value === '' ? undefined : value }),
    }))
  }
  contentNodes.push(h(SketchFieldText, {
    key: 'f-label',
    field: 'label',
    label: 'label（屏幕上看到的真实文案；容器可为空）',
    value: asString(el.label),
    onCommit: (value) => write({ label: value }),
  }))
  contentNodes.push(h(SketchFieldArea, {
    key: 'f-hint',
    field: 'hint',
    label: 'hint（一句人话：这个元素是干什么的）',
    value: asString(el.hint),
    rows: 2,
    onCommit: (value) => write({ hint: value }),
  }))

  contentNodes.push(h('div', { key: 'row-em', className: 'vibe-sk-row2' },
    h(SketchFieldSelect, {
      key: 'f-emphasis',
      field: 'emphasis',
      label: 'emphasis',
      value: asString(el.emphasis) || 'normal',
      options: sketchSelectOptions(SKETCH_EMPHASIS),
      onCommit: (value) => write({ emphasis: value }),
    }),
    h('div', { key: 'f-selected', style: { display: 'flex', alignItems: 'flex-end', paddingBottom: '4px' } },
      h(SketchFieldCheck, {
        field: 'selected',
        label: 'selected（当前项）',
        checked: el.selected === true,
        onCommit: (value) => write({ selected: value === true ? true : undefined }),
      }),
    ),
  ))

  nodes.push(h('div', { key: 'row-sizing', className: 'vibe-sk-row2' },
    h(SketchFieldSelect, {
      key: 'f-sizing',
      field: 'sizing',
      label: '尺寸 / 弹性（一个元素只选一个）',
      value: sketchSizingOf(el),
      options: sizingCopy.options,
      disabled: isRoot,
      onCommit: (value) => editor.setSizing({ screenId, elId, sizing: value }),
      hint: sizingCopy.hint,
    }),
  ))
  const layoutNodes = []
  if (canContain) {
    layoutNodes.push(h('div', { key: 'row-gap', className: 'vibe-sk-row2' },
      h(SketchFieldSelect, {
        key: 'f-gap',
        field: 'gap',
        label: 'layout.gap（间距档位）',
        value: asString(layout.gap) || 'sm',
        options: sketchSelectOptions(SKETCH_GAPS),
        onCommit: (value) => patchLayout({ gap: value }),
      }),
      h(SketchFieldSelect, {
        key: 'f-justify',
        field: 'justify',
        label: 'layout.justify（主轴）',
        value: asString(layout.justify) || 'start',
        options: sketchSelectOptions(SKETCH_JUSTIFIES),
        hint: 'between = 一组贴两端（不用插 Spacer）',
        onCommit: (value) => patchLayout({ justify: value }),
      }),
    ))
    layoutNodes.push(h('div', { key: 'row-cross', className: 'vibe-sk-row2' },
      h(SketchFieldSelect, {
        key: 'f-align',
        field: 'align',
        label: 'layout.align（交叉轴）',
        value: asString(layout.align) || 'stretch',
        options: sketchSelectOptions(SKETCH_CROSS_ALIGNS),
        onCommit: (value) => patchLayout({ align: value }),
      }),
      h('div', { key: 'f-wrap', style: { display: 'flex', alignItems: 'flex-end', paddingBottom: '4px' } },
        h(SketchFieldCheck, {
          field: 'wrap',
          label: 'wrap（仅 hstack：放不下换行）',
          checked: layout.wrap === true,
          onCommit: (value) => {
            if (asString(el.type) !== 'hstack') return
            patchLayout({ wrap: value === true ? true : undefined })
          },
        }),
      ),
    ))
  }

  const dataNodes = []
  if (asString(el.type) === 'data') {
    dataNodes.push(sketchSubHead('数据形状', variantId, 'sub-data'))
    dataNodes.push(h(SketchFieldSelect, {
      key: 'f-data-shape',
      field: 'variant-data',
      label: 'variant（数据形状）',
      value: variantId,
      options: sketchNamedOptions(sketchVariantOptions('data')),
      onCommit: (value) => {
        const next = { variant: value }
        if (!isSketchObject(el.data)) next.data = JSON.parse(JSON.stringify(SKETCH_DATA_PRESETS[value] || SKETCH_DATA_PRESETS.list))
        write(next)
      },
    }))
    dataNodes.push(h(SketchFieldText, {
      key: 'f-data-fields',
      field: 'data-fields',
      label: 'data.fields（逗号分隔）',
      value: (Array.isArray(data.fields) ? data.fields : []).map((field) => asString(field)).join(', '),
      error: ui.state.dataFieldsError,
      onCommit: commitDataFields,
    }))
    dataNodes.push(h(SketchFieldArea, {
      key: 'f-data-sample',
      field: 'data-sample',
      label: 'data.sample（1~2 条真实示例，JSON 对象数组）',
      value: JSON.stringify(Array.isArray(data.sample) ? data.sample : [], null, 1),
      rows: 5,
      error: ui.state.dataSampleError,
      onCommit: commitDataSample,
    }))
  }

  const stateNodes = []
  stateNodes.push(sketchSubHead('预留状态', 'states.<key> = { label }', 'sub-states'))
  for (const key of SKETCH_STATE_KEYS) {
    if (key === 'default') continue
    const stateValue = isSketchObject(states[key]) ? states[key] : null
    stateNodes.push(h('div', { key: 'state-' + key, className: 'vibe-sk-state-row' },
      h('input', {
        type: 'checkbox',
        className: 'vibe-sk-check',
        'data-vibe-sk-field': 'states-' + key,
        checked: stateValue !== null,
        onChange: (event) => {
          const target = event !== null && event !== undefined ? event.target : null
          commitState(key, target !== null && target !== undefined && target.checked === true)
        },
      }),
      h('span', { className: 'vibe-sk-state-key' }, key),
      h('input', {
        key: 'state-label-' + key + '-' + (stateValue === null ? '' : asString(stateValue.label)),
        type: 'text',
        className: 'vibe-sk-input',
        'data-vibe-sk-field': 'states-' + key + '-label',
        defaultValue: stateValue === null ? '' : asString(stateValue.label),
        placeholder: SKETCH_STATE_LABELS[key],
        disabled: stateValue === null,
        onBlur: (event) => {
          const target = event !== null && event !== undefined ? event.target : null
          if (target !== null && target !== undefined) commitStateLabel(key, target.value)
        },
      }),
    ))
  }

  const slotIds = sketchSlotIdsInScreen(screen)
  const actionNodes = []
  actionNodes.push(sketchSubHead('动作（trigger → do → target）', String(actions.length) + ' 条', 'sub-actions'))
  actions.forEach((action, index) => {
    const targetSelect = action.do !== 'close'
      ? h(SketchFieldSelect, {
        key: 'act-target-' + String(index),
        field: 'action-target-' + String(index),
        label: 'target',
        value: asString(action.target),
        options: sketchSelectOptions(screenIds, '（选画面）'),
        onCommit: (value) => commitAction(index, { target: value }),
      })
      : null
    actionNodes.push(h('div', { key: 'act-' + String(index), className: 'vibe-sk-act-row' },
      h('div', { className: 'vibe-sk-act-top' },
        h(SketchFieldSelect, {
          key: 'act-trigger-' + String(index),
          field: 'action-trigger-' + String(index),
          label: 'trigger',
          value: asString(action.trigger),
          options: sketchSelectOptions(SKETCH_TRIGGERS),
          onCommit: (value) => commitAction(index, { trigger: value }),
        }),
        h(SketchFieldSelect, {
          key: 'act-do-' + String(index),
          field: 'action-do-' + String(index),
          label: 'do',
          value: asString(action.do),
          options: sketchSelectOptions(SKETCH_DOINGS),
          onCommit: (value) => commitAction(index, { do: value }),
        }),
      ),
      targetSelect,
      action.do === 'switch'
        ? h(SketchFieldSelect, {
          key: 'act-into-' + String(index),
          field: 'action-into-' + String(index),
          label: 'into（被切换的插槽）',
          value: asString(action.into),
          options: sketchNamedOptions(slotIds.map((id) => ({ value: id, name: id })), slotIds.length > 0 ? '（选插槽）' : '（本画面还没有画面插槽）'),
          onCommit: (value) => commitAction(index, { into: value === '' ? undefined : value }),
        })
        : null,
      h(SketchFieldText, {
        key: 'act-note-' + String(index),
        field: 'action-note-' + String(index),
        label: 'note（可选）',
        value: asString(action.note),
        onCommit: (value) => commitAction(index, { note: value === '' ? undefined : value }),
      }),
      h('button', {
        type: 'button',
        className: 'vibe-sk-btn vibe-sk-btn--danger',
        'data-vibe-sk-action-remove': String(index),
        onClick: () => removeAction(index),
      }, '删除动作'),
    ))
  })
  actionNodes.push(h('div', { key: 'act-add', className: 'vibe-sk-actions' },
    h('button', { type: 'button', className: 'vibe-sk-btn', 'data-vibe-sk-action-add': '', onClick: addAction }, '＋ 加动作'),
  ))

  // 折叠分组（默认收起）：内容 / 布局（仅容器）/ 数据（仅数据块）/ 状态 / 动作
  nodes.push(sketchFoldNode('content', '内容（id / type / label / role / 强调）', contentNodes.length, contentNodes))
  if (layoutNodes.length > 0) nodes.push(sketchFoldNode('layout', '布局（gap / justify / align / wrap）', layoutNodes.length, layoutNodes))
  if (dataNodes.length > 0) nodes.push(sketchFoldNode('data', '数据（字段 + 示例行）', dataNodes.length, dataNodes))
  nodes.push(sketchFoldNode('states', '状态（空 / 加载中 / 错误 / 禁用）', stateNodes.length, stateNodes))
  nodes.push(sketchFoldNode('actions', '动作（trigger → do → target）', actionNodes.length, actionNodes))

  nodes.push(h('div', { key: 'move', className: 'vibe-sk-actions' },
    h('button', {
      type: 'button',
      className: 'vibe-sk-btn',
      'data-vibe-sk-move-up': '',
      disabled: parent === null || isRoot || parent.index <= 0,
      title: '在同容器里上移一位（拖拽的键盘替代路径）',
      onClick: () => moveBy(-1),
    }, '↑ 上移'),
    h('button', {
      type: 'button',
      className: 'vibe-sk-btn',
      'data-vibe-sk-move-down': '',
      disabled: parent === null || isRoot || parent.index >= (Array.isArray(parent.parent.children) ? parent.parent.children.length : 0) - 1,
      title: '在同容器里下移一位（拖拽的键盘替代路径）',
      onClick: () => moveBy(1),
    }, '↓ 下移'),
    h('button', {
      type: 'button',
      className: 'vibe-sk-btn vibe-sk-btn--danger',
      'data-vibe-sk-remove-el': '',
      disabled: isRoot,
      title: isRoot ? '画面 root 不能删' : '删除这个元素（可从撤销里恢复）',
      onClick: () => editor.removeNode({ screenId, elId }),
    }, '删除元素'),
  ))

  return h('div', { className: 'vibe-sk-inspector', 'data-vibe-sk-inspector': 'element' }, nodes)
}
