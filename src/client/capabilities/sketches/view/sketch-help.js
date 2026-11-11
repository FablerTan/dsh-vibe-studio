/**
 * dsh-vibe-studio — sketches 能力 View：帮助弹窗（由原语注册表派生，不手写词表）
 *
 * 组件库只有有限的几个原语（每个原语带若干变体）+ 24 个可选语义标签；新用户看不出
 * `type` / `variant` / `role` 的分工，所以这里给两张表：
 *   1. 原语与变体：`type` 决定怎么画（HStack / VStack / Text / Control / Data …）；
 *   2. 语义标签：`role` 只回答「这个元素是干什么的」，可空。
 * 词表与文案的唯一实现源是 model/sketch-elements.js（INV-1）；本文件只做展示。
 *
 * 弹窗由页壳（`sketch-panel.js`）用 `helpOpen` 状态控制；本文件不取数、不写盘、不碰 DOM 事件。
 */

/**
 * 原语帮助：按原语分组列出 `type`、中文名、一句用处与变体。
 * @returns {Array<{ group: string, label: string, entries: Array<{ type: string, name: string, use: string, variants: Array<{ id: string, name: string }> }> }>}
 */
function sketchHelpGroups() {
  return sketchPaletteGroups().map((group) => ({
    group: group.group,
    label: group.label,
    entries: group.types.map((type) => {
      const primitive = sketchPrimitiveOf(type)
      const variants = Object.keys(primitive.variants).map((id) => ({ id, name: primitive.variants[id].name }))
      return {
        type,
        name: primitive.name,
        use: primitive.canContain ? primitive.defaultHint : primitive.defaultHint,
        variants,
      }
    }),
  }))
}

/**
 * 语义标签帮助：按标签分组列出 `role`、中文名与一句用处。
 * @returns {Array<{ group: string, label: string, entries: Array<{ role: string, name: string, use: string }> }>}
 */
function sketchHelpTags() {
  return Object.keys(SKETCH_TAG_GROUPS).map((group) => ({
    group,
    label: SKETCH_PRIMITIVE_GROUPS[group] || group,
    entries: SKETCH_TAG_GROUPS[group].map((entry) => ({ role: entry.id, name: entry.name, use: entry.use })),
  }))
}

/** 帮助弹窗：遮罩 + 可滚动内容（原语表 + 语义标签表）；点遮罩 / 「关闭」都走 onClose。 */
function SketchHelpDialog(props) {
  const onClose = props !== null && props !== undefined && typeof props.onClose === 'function' ? props.onClose : sketchNoop
  const groups = sketchHelpGroups()
  const tagGroups = sketchHelpTags()
  const primitiveCount = groups.reduce((sum, group) => sum + group.entries.length, 0)
  const tagCount = tagGroups.reduce((sum, group) => sum + group.entries.length, 0)
  const stop = (event) => {
    if (event !== null && event !== undefined && typeof event.stopPropagation === 'function') event.stopPropagation()
  }
  return h('div', { className: 'vibe-sk-mask', 'data-vibe-sk-help-dialog': '', onClick: onClose },
    h('div', {
      className: 'vibe-sk-dialog vibe-sk-help',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': '组件帮助',
      onClick: stop,
    },
      h('h3', { className: 'vibe-sk-dialog-title' }, '组件帮助 · ' + String(primitiveCount) + ' 个原语 / ' + String(tagCount) + ' 个语义标签'),
      h('p', { className: 'vibe-sk-dialog-body' },
        '元素 = type（怎么画）+ variant（哪种形态）+ role（干什么用，可空）。type 只有 11 个；需要别的形态时先看变体，别急着造新组件。label 写屏幕上真实看到的文案，hint 写它在这里干什么。'),
      h('div', { className: 'vibe-sk-help-body', 'data-vibe-sk-help-body': '' },
        h('h4', { className: 'vibe-sk-help-section-title' }, '原语与变体（type / variant）'),
        groups.map((group) => h('section', { key: group.group, className: 'vibe-sk-help-group', 'data-vibe-sk-help-group': group.group },
          h('h4', { className: 'vibe-sk-help-group-title' }, group.label + '（' + String(group.entries.length) + '）'),
          h('table', { className: 'vibe-sk-help-table' },
            h('thead', null,
              h('tr', null,
                h('th', null, '原语（type）'),
                h('th', null, '中文名'),
                h('th', null, '用处'),
                h('th', null, '变体（variant）'),
              ),
            ),
            h('tbody', null,
              group.entries.map((entry) => h('tr', { key: entry.type, className: 'vibe-sk-help-row', 'data-vibe-sk-help-type': entry.type },
                h('td', { className: 'vibe-sk-help-role' }, entry.type),
                h('td', { className: 'vibe-sk-help-name' }, entry.name),
                h('td', { className: 'vibe-sk-help-use' }, entry.use),
                h('td', { className: 'vibe-sk-help-use' }, entry.variants.length > 0 ? entry.variants.map((variant) => variant.id + '（' + variant.name + '）').join(' · ') : '—'),
              )),
            ),
          ),
        )),
        h('h4', { className: 'vibe-sk-help-section-title' }, '语义标签（role，可空）'),
        tagGroups.map((group) => h('section', { key: 'tag-' + group.group, className: 'vibe-sk-help-group', 'data-vibe-sk-help-group': 'tag-' + group.group },
          h('h4', { className: 'vibe-sk-help-group-title' }, group.label + ' · ' + group.group + '（' + String(group.entries.length) + '）'),
          h('table', { className: 'vibe-sk-help-table' },
            h('thead', null,
              h('tr', null,
                h('th', null, '标签（role）'),
                h('th', null, '中文名'),
                h('th', null, '用处'),
              ),
            ),
            h('tbody', null,
              group.entries.map((entry) => h('tr', { key: entry.role, className: 'vibe-sk-help-row', 'data-vibe-sk-help-role': entry.role },
                h('td', { className: 'vibe-sk-help-role' }, entry.role),
                h('td', { className: 'vibe-sk-help-name' }, entry.name),
                h('td', { className: 'vibe-sk-help-use' }, entry.use),
              )),
            ),
          ),
        )),
      ),
      h('div', { className: 'vibe-sk-dialog-actions' },
        h('button', { type: 'button', className: buttonClass(), 'data-vibe-sk-help-close': '', onClick: onClose }, '关闭'),
      ),
    ),
  )
}
