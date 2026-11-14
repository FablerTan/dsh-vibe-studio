/**
 * dsh-vibe-studio — client View：元素树（R-59 / 提案 0055）
 *
 * 树来自预览 iframe 解析出的 DOM（ViewModel 持有 rows）：点行 = 选中元素；
 * 把组件库 chip 拖到行上 = 在该元素之前插一条占位旁注（落到父元素 + 序号）。
 * 没有 data-vs-id 的元素不可标注，但仍显示（灰色），点了给「让 AI 补 id」的提示。
 *
 * v0.57.0（R-73 / 提案 0069）：**双击一行 = 聚焦**（等价于「选中 + 聚焦」，不多一步）；
 * 聚焦期间树仍显示全量，范围外的行淡化（`data-in-focus='false'`）——不折叠、不隐藏，
 * 否则「树也变了」会变成第二个困惑。
 */

/** 树最多渲染的行数（页面元素上限之外的保护，避免极端页面卡 UI）。 */
const UI_TREE_ROW_LIMIT = 2000

/**
 * @param {{ rows: Array, selection: string, focusScope?: string[],
 *   onSelect?: Function, onFocus?: Function, onMissingId?: Function, onInsert?: Function }} props
 */
function UiTree(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const rows = Array.isArray(source.rows) ? source.rows.slice(0, UI_TREE_ROW_LIMIT) : []
  const selection = uiAsString(source.selection)
  const focusScope = Array.isArray(source.focusScope) ? source.focusScope : []
  const onSelect = typeof source.onSelect === 'function' ? source.onSelect : uiNoop
  const onFocus = typeof source.onFocus === 'function' ? source.onFocus : uiNoop
  const onMissingId = typeof source.onMissingId === 'function' ? source.onMissingId : uiNoop
  const onInsert = typeof source.onInsert === 'function' ? source.onInsert : uiNoop

  if (rows.length === 0) {
    return h('div', { className: 'vibe-ui-hint', 'data-vibe-ui-tree-empty': '' },
      '还没有解析到元素：等预览加载完，或先把页面写成合法 HTML。')
  }
  return h('div', { className: 'vibe-ui-tree', 'data-vibe-ui-tree': '', role: 'tree' },
    rows.map((row) => h('div', {
      key: row.key,
      role: 'treeitem',
      className: 'vibe-ui-row',
      'data-vibe-ui-row': row.vsId !== '' ? row.vsId : row.key,
      'data-vs-id': row.vsId !== '' ? row.vsId : undefined,
      'data-selected': row.vsId !== '' && row.vsId === selection ? 'true' : 'false',
      'data-no-id': row.vsId === '' ? 'true' : 'false',
      // 聚焦期间：范围外的行淡化（没 id 的行既不标注也不聚焦，同样算范围外）。
      'data-in-focus': focusScope.length === 0 ? undefined : (focusScope.includes(row.vsId) ? 'true' : 'false'),
      style: { paddingLeft: String(8 + Math.min(row.depth, 24) * 12) + 'px' },
      onClick: () => (row.vsId !== '' ? onSelect(row.vsId) : onMissingId(row)),
      // 双击 = 聚焦（单击已经选中；无 id 的行与单击同一条提示）。
      onDoubleClick: () => (row.vsId !== '' ? onFocus(row.vsId) : onMissingId(row)),
      onDragOver: (event) => {
        if (typeof event?.preventDefault === 'function') event.preventDefault()
      },
      onDrop: (event) => {
        if (typeof event?.preventDefault === 'function') event.preventDefault()
        const component = event?.dataTransfer?.getData('application/x-vibe-ui-component') ?? ''
        if (component === '') return
        if (row.parentVsId === '') onInsert(component, { parent: 'body', index: 9999 })
        else onInsert(component, { parent: row.parentVsId, index: row.index })
      },
    },
    h('span', { className: 'vibe-ui-row-tag' }, '<' + row.tag + '>'),
    row.vsId !== '' ? h('span', { className: 'vibe-ui-row-id' }, row.vsId) : null,
    row.className !== '' ? h('span', { className: 'vibe-ui-row-cls' }, '.' + row.className) : null,
    row.text !== '' ? h('span', { className: 'vibe-ui-row-text' }, row.text) : null,
    )),
  )
}
