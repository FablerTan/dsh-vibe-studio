/**
 * dsh-vibe-studio — sketches 能力 View：右栏检查器
 *
 * 三种形态：
 * - 未选中元素 → 草图字段（`setMeta`：title / name / style.density / radius / accent / reference）
 *   + 当前画面字段（`setScreenFields`：title / intent / size / popover anchor·placement / state target·state·applyTo）
 *   + 画面动作（设为 entry / 删除画面 / 新增画面）；
 * - 选中元素 → id（kebab 校验，非法就地提示）、type（原语）、variant（原语内变体）、role（可选语义标签）、
 *   screen（仅画面插槽：显示哪一屏）、
 *   label / hint / emphasis / selected、layout（size / fill；容器另有 gap / justify / align / wrap）、
 *   data（仅 type=data：fields / sample JSON）、states（default 之外四个）、
 *   actions（trigger / do / target / note，可增删）、上移下移、删除元素；
 * - 预览模式 → 只给一句「这里不编辑」。
 *
 * 写入只经 editor 的动作（`setFields` / `setSizing` / `renameNode` / `setScreenFields` / `setMeta` / …），
 * View 从不直接改 document 对象。文本类字段用 defaultValue + onBlur / Enter 提交（避免每敲一个字压一次撤销栈），
 * select / checkbox 立即提交。
 */

/** 原语 id（检查器下拉；词表只在 model/sketch-elements.js 一份）。 */
const SKETCH_INSPECTOR_TYPES = sketchPrimitiveIds()

/** 下拉选项：字符串数组 → {value,label}[]（必要时加一个空值「不设置」）。 */
function sketchSelectOptions(values, noneLabel) {
  const out = []
  if (typeof noneLabel === 'string') out.push({ value: '', label: noneLabel })
  for (const value of Array.isArray(values) ? values : []) out.push({ value: asString(value), label: asString(value) })
  return out
}

/** 具名下拉选项：[{value,name}] → {value,label}[]（可加一个空值）。 */
function sketchNamedOptions(entries, noneLabel) {
  const out = []
  if (typeof noneLabel === 'string') out.push({ value: '', label: noneLabel })
  for (const entry of Array.isArray(entries) ? entries : []) out.push({ value: asString(entry.value), label: asString(entry.name) })
  return out
}

/**
 * `layout.sizing` 的选项文案（v3 / R-47）：一个元素只有一个占位意图。
 * 主轴 / 交叉轴按父容器方向叫名字（vstack = 纵向、hstack = 横向），免得用户对着 grow / stretch 猜；
 * 选项值仍从 model 的 SKETCH_SIZINGS 派生（词表只有一份）。root / zstack 子元素说清下一步该用什么。
 */
function sketchSizingCopy(parentType, isRoot) {
  const type = asString(parentType)
  const labels = {
    auto: '自动（按内容宽）',
    xs: '固定 xs（小）',
    sm: '固定 sm（较小）',
    md: '固定 md（中）',
    lg: '固定 lg（大）',
    grow: '占满主轴',
    stretch: '占满交叉轴',
    fill: '两个方向都占满',
  }
  let hint = '一个元素只选一个：auto = 按内容宽；xs~lg = 固定宽度档位；grow / stretch / fill = 沿父容器主轴 / 交叉轴 / 两轴占满'
  if (isRoot === true) {
    hint = 'root 本来就占满画面：不用 sizing；画布档位去改画面 size'
  } else if (type === 'vstack' || type === 'hstack') {
    const main = type === 'hstack' ? '横向' : '纵向'
    const cross = type === 'hstack' ? '纵向' : '横向'
    labels.grow = '占满' + main + '（主轴）'
    labels.stretch = '占满' + cross + '（交叉轴）'
    hint = 'grow = 沿父容器' + main + '撑满剩余空间；stretch = 沿' + cross + '撑满；只改布局占位，元素视觉大小不变'
      + '（要透明空白用 spacer / justify:between）'
  } else if (type === 'zstack') {
    labels.grow = '占满主轴（层叠里不生效）'
    labels.stretch = '占满交叉轴（层叠里不生效）'
    labels.fill = '两个方向都占满（层叠里不生效）'
    hint = '父容器是层叠（zstack）：只有 auto 与固定档位有效；位置用 zstack 的 layout.justify / layout.align 控制'
  }
  return { options: SKETCH_SIZINGS.map((value) => ({ value, label: labels[value] || value })), hint }
}

/** 文本输入（非受控：defaultValue + blur / Enter 提交；值变了就重挂载，撤销 / 重做能刷新）。 */
function SketchFieldText(props) {
  const value = props.value === undefined || props.value === null ? '' : String(props.value)
  const commit = (event) => {
    const target = event !== null && event !== undefined ? event.target : null
    if (target === null || target === undefined) return
    const next = typeof target.value === 'string' ? target.value : ''
    if (next !== value) props.onCommit(next)
  }
  return h('label', { className: 'vibe-sk-field' },
    h('span', { className: 'vibe-sk-field-label' }, props.label),
    h('input', {
      key: 'text-' + asString(props.field) + '-' + value,
      type: 'text',
      className: 'vibe-sk-input',
      'data-vibe-sk-field': asString(props.field),
      defaultValue: value,
      placeholder: props.placeholder === undefined ? '' : props.placeholder,
      spellCheck: false,
      autoComplete: 'off',
      onBlur: commit,
      onKeyDown: (event) => {
        if (event === null || event === undefined || event.key !== 'Enter') return
        const node = event.currentTarget
        if (node !== null && node !== undefined && typeof node.blur === 'function') node.blur()
      },
    }),
    props.error === undefined || props.error === '' || props.error === null
      ? (props.hint === undefined || props.hint === '' ? null : h('span', { className: 'vibe-sk-field-hint' }, props.hint))
      : h('span', { className: 'vibe-sk-field-error' }, props.error),
  )
}

/** 多行文本（hint / intent / sample JSON 用；同样 blur 提交）。 */
function SketchFieldArea(props) {
  const value = props.value === undefined || props.value === null ? '' : String(props.value)
  const commit = (event) => {
    const target = event !== null && event !== undefined ? event.target : null
    if (target === null || target === undefined) return
    const next = typeof target.value === 'string' ? target.value : ''
    if (next !== value) props.onCommit(next)
  }
  return h('label', { className: 'vibe-sk-field' },
    h('span', { className: 'vibe-sk-field-label' }, props.label),
    h('textarea', {
      key: 'area-' + asString(props.field) + '-' + value,
      className: 'vibe-sk-textarea',
      'data-vibe-sk-field': asString(props.field),
      defaultValue: value,
      placeholder: props.placeholder === undefined ? '' : props.placeholder,
      spellCheck: false,
      style: props.rows === undefined ? null : { minHeight: String(18 + Number(props.rows) * 16) + 'px' },
      onBlur: commit,
    }),
    props.error === undefined || props.error === '' || props.error === null
      ? (props.hint === undefined || props.hint === '' ? null : h('span', { className: 'vibe-sk-field-hint' }, props.hint))
      : h('span', { className: 'vibe-sk-field-error' }, props.error),
  )
}

/** 下拉选择（受控；立即提交）。 */
function SketchFieldSelect(props) {
  const options = Array.isArray(props.options) ? props.options : []
  const value = props.value === undefined || props.value === null ? '' : String(props.value)
  const known = options.some((option) => asString(option.value) === value)
  const list = known || value === '' ? options : options.concat([{ value, label: value + '（当前值不在词表里）' }])
  return h('label', { className: 'vibe-sk-field' },
    h('span', { className: 'vibe-sk-field-label' }, props.label),
    h('select', {
      className: 'vibe-sk-select',
      'data-vibe-sk-field': asString(props.field),
      disabled: props.disabled === true,
      value,
      onChange: (event) => {
        const target = event !== null && event !== undefined ? event.target : null
        if (target !== null && target !== undefined) props.onCommit(String(target.value))
      },
    }, list.map((option) => h('option', { key: asString(option.value), value: asString(option.value) }, asString(option.label)))),
    props.hint === undefined || props.hint === '' ? null : h('span', { className: 'vibe-sk-field-hint' }, props.hint),
  )
}

/** 勾选（受控；立即提交）。 */
function SketchFieldCheck(props) {
  return h('label', { className: 'vibe-sk-check' },
    h('input', {
      type: 'checkbox',
      'data-vibe-sk-field': asString(props.field),
      checked: props.checked === true,
      onChange: (event) => {
        const target = event !== null && event !== undefined ? event.target : null
        if (target !== null && target !== undefined) props.onCommit(target.checked === true)
      },
    }),
    h('span', null, props.label),
  )
}

/** 小节标题（带右侧说明；第三参数是 React key，便于作为数组子元素渲染）。 */
function sketchSubHead(text, extra, keyName) {
  return h('div', { key: keyName, className: 'vibe-sk-sub' }, h('span', null, text), extra === undefined || extra === null ? null : h('span', null, extra))
}

/** 画面里所有画面插槽的 id（switch 动作的 into 候选）。 */
function sketchSlotIdsInScreen(screen) {
  const out = []
  const walk = (node) => {
    if (node === null || node === undefined || typeof node !== 'object') return
    if (String(node.type) === 'screen' && node.id) out.push(String(node.id))
    for (const child of Array.isArray(node.children) ? node.children : []) walk(child)
  }
  if (screen !== null && screen !== undefined) walk(screen.root)
  return out
}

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

/** 右栏检查器：没有打开草图 / 预览模式 / 选中元素 / 未选中（画面 + 草图字段）四态。 */
function SketchInspector(props) {
  const editor = sketchSafeEditor(props.editor)
  const [idError, setIdError] = useState('')
  const [docNameError, setDocNameError] = useState('')
  const [dataFieldsError, setDataFieldsError] = useState('')
  const [dataSampleError, setDataSampleError] = useState('')
  const [applyToError, setApplyToError] = useState('')
  const [newScreenType, setNewScreenType] = useState('window')
  const [newScreenTitle, setNewScreenTitle] = useState('')

  const ui = {
    state: { idError, docNameError, dataFieldsError, dataSampleError, applyToError, newScreenType, newScreenTitle },
    setters: {
      setIdError,
      setDocNameError,
      setDataFieldsError,
      setDataSampleError,
      setApplyToError,
      setNewScreenType,
      setNewScreenTitle,
    },
  }

  if (editor.document === null) {
    return h('div', { className: 'vibe-sk-inspector', 'data-vibe-sk-inspector': 'empty' },
      h('div', { className: 'vibe-sk-inspector-hint' }, '没有打开草图：先在清单里选一份，或新建 / 导入 JSON。'),
    )
  }
  if (editor.mode === SKETCH_MODE_PREVIEW) {
    return h('div', { className: 'vibe-sk-inspector', 'data-vibe-sk-inspector': 'preview' },
      h('div', { className: 'vibe-sk-inspector-hint' }, '预览模式：这里不编辑。切回「编辑」可以改元素语义 / 数据 / 状态 / 动作。'),
      h('div', { className: 'vibe-sk-inspector-hint' }, '预览里点带 click / submit 动作的元素会弹层或跳转；Esc 或点遮罩关层。'),
    )
  }
  const selected = sketchSelectedOf(editor)
  if (selected !== null) return sketchElementInspectorVNode(editor, selected, ui)
  return sketchScreenInspectorVNode(editor, ui)
}
