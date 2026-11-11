/**
 * dsh-vibe-studio — client View：示意图检查器 · FIELDS 段
 *
 * 字段控件（文本 / 多行 / 下拉 / 复选）+ 选项与尺寸文案 + 折叠分组。
 * 结构迁移批次 3 起从 `sketch-inspector.js` 纯搬运而来（行为零变化）；段间靠同一 factory 作用域
 * （函数声明整体提升），不新增状态。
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
