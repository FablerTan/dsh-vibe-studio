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
 *
 * v0.85.3（画布标注 `a-1` / rightbar-ui）：预览与树是**同一份选中**，两边双向同步——
 * 在预览里点元素后，树把那一行选中并**滚进可视区**（v0.85.3 前只高亮、不滚动，
 * 行在折叠区外时看起来像没选中）；树点行仍由画布选中、预览侧自己滚到元素。
 * 滚动只动树容器自己的 `scrollTop`，不用 `scrollIntoView`：后者会连带滚外层画布 / 宿主右栏。
 */

/** 树最多渲染的行数（页面元素上限之外的保护，避免极端页面卡 UI）。 */
const UI_TREE_ROW_LIMIT = 2000

/** 滚进可视区时上下各留一点余量（贴边会被 0.5px 外框压掉半行）。 */
const UI_TREE_REVEAL_PAD = 4

/**
 * 把元素树滚到选中的那一行（预览 → 树同步的落点）。
 *
 * 只调整树容器自己的 `scrollTop`，不调 `scrollIntoView`：后者会把外层画布 / 宿主右栏一起滚，
 * 用户会以为整块面板「跳了一下」。容器不可见（窄栏切到别的分段）时高度为 0，直接不滚，
 * 等分段切回来再由 `visible` 触发的 effect 补一次。
 *
 * @param {any} container 树容器（`.vibe-ui-tree`）
 * @param {string} vsId 选中的 data-vs-id
 * @returns {boolean} 是否真的滚了
 */
function uiRevealTreeRow(container, vsId) {
  if (container === null || container === undefined || typeof container.querySelector !== 'function') return false
  const id = uiAsString(vsId)
  if (id === '') return false
  const row = container.querySelector('[data-vs-id="' + id + '"]')
  if (row === null || row === undefined) return false
  if (typeof container.getBoundingClientRect !== 'function' || typeof row.getBoundingClientRect !== 'function') return false
  const box = container.getBoundingClientRect()
  const target = row.getBoundingClientRect()
  const viewTop = Number(box?.top) || 0
  const viewBottom = Number(box?.bottom) || 0
  const rowTop = Number(target?.top) || 0
  const rowBottom = Number(target?.bottom) || 0
  // 不可见（display: none / 折叠）时 rect 全 0：别据 0 高度算出一个假位移。
  if (!(viewBottom > viewTop)) return false
  let delta = 0
  if (rowTop < viewTop + UI_TREE_REVEAL_PAD) delta = rowTop - viewTop - UI_TREE_REVEAL_PAD
  else if (rowBottom > viewBottom - UI_TREE_REVEAL_PAD) delta = rowBottom - viewBottom + UI_TREE_REVEAL_PAD
  if (delta === 0) return false
  container.scrollTop = Math.max(0, (Number(container.scrollTop) || 0) + delta)
  return true
}

/**
 * @param {{ rows: Array, selection: string, focusScope?: string[],
 *   visible?: boolean, navTitles?: Record<string, string>,
 *   onSelect?: Function, onFocus?: Function, onMissingId?: Function, onInsert?: Function }} props
 *   visible：树容器此刻是否真的可见（窄栏只在「元素」分段可见）；不可见时不滚，切回来补滚。
 *   navTitles：页面 id → 标题（R-94）：带 data-vs-nav 的行尾显示「↗ 目标标题」，只读，点行仍只选中。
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
  const visible = source.visible !== false
  const navTitles = uiIsObject(source.navTitles) ? source.navTitles : {}
  const treeRef = useRef(null)

  // 选中变化（在预览里点了元素 / 标注列表跳过来）→ 树把这一行滚进可视区。
  // 行是先有 DOM 再有 effect：同一帧里面板从别的分段切回「元素」也能滚到。
  useEffect(() => {
    if (!visible) return
    uiRevealTreeRow(treeRef.current, selection)
  }, [selection, rows.length, visible])

  if (rows.length === 0) {
    return h('div', { className: 'vibe-ui-hint', 'data-vibe-ui-tree-empty': '' },
      '还没有解析到元素：等预览加载完，或先把页面写成合法 HTML。')
  }
  return h('div', { ref: treeRef, className: 'vibe-ui-tree', 'data-vibe-ui-tree': '', role: 'tree' },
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
    // 跨页记号（R-94）：只读提示「这一块点了会去哪」，点行仍然只是选中。
    uiAsString(row.nav) === ''
      ? null
      : h('span', {
        className: 'vibe-ui-row-nav',
        'data-vibe-ui-row-nav': uiAsString(row.nav),
        title: UI_TEXT.nav.treeFlagTitle,
      }, '\u2197 ' + (uiAsString(navTitles[uiAsString(row.nav)]) || uiAsString(row.nav))),
    row.text !== '' ? h('span', { className: 'vibe-ui-row-text' }, row.text) : null,
    )),
  )
}
