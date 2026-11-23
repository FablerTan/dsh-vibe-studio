/**
 * dsh-vibe-studio — sketches 能力 Model：页面目录树（client，R-92 / 提案 0091 路径 C）
 *
 * 唯一事实源：项目内 `.vibe-studio/sketch/index.json`（`ui-html-index/v1`）的 `parents` 扁平映射：
 *   parents[<子页 id>] = <父页 id>；没有登记 = 一级页。
 *
 * 纪律（INV-1）：建树 / 环检测 / 深度上限 / 同级排序只在这里；host 只做 envelope，View 只按行渲染。
 * 目录是**展示数据**：页面 id、旁注、`htmlDigest`、删除与发送协议都不因它改变。
 * 坏边（父页不存在 / 自环 / 成环 / 超深）只丢那一条，页面按一级显示，不隐藏、不报错。
 */

/** 目录树深度上限（防御坏数据；正常 UI 到 3~4 层已经很多）。 */
const UI_PAGE_TREE_MAX_DEPTH = 8

/** 同级排序键：标题优先，缺标题回退 id（不按 mtime，目录顺序要稳定）。 */
function uiPageSortKeyOf(page) {
  const title = uiAsString(page?.title).trim()
  return title === '' ? uiAsString(page?.id) : title
}

/** 同级比较：标题（中文 collation）→ id 兜底，保证同标题也能稳定排序。 */
function uiComparePageRows(left, right) {
  const byTitle = uiPageSortKeyOf(left).localeCompare(uiPageSortKeyOf(right), 'zh')
  if (byTitle !== 0) return byTitle
  return uiAsString(left?.id).localeCompare(uiAsString(right?.id))
}

/**
 * 由清单 + parents 建目录树。
 * @param {Array<Record<string, any>>} pages 清单条目（id / title / ...）
 * @param {Record<string, string>} parents 子页 id → 父页 id
 * @returns {{ roots: Array<{ id: string, page: Record<string, any>, depth: number, children: Array<any> }> }}
 */
function uiPageTreeOf(pages, parents) {
  const rows = Array.isArray(pages) ? pages : []
  const pageById = new Map()
  for (const page of rows) {
    const id = uiAsString(page?.id)
    if (!isUiKebab(id) || pageById.has(id)) continue
    pageById.set(id, page)
  }
  // 只保留两端都在清单里的边；父页不存在 = 这条边无效（页面按一级，不隐藏）。
  const effective = {}
  if (uiIsObject(parents)) {
    for (const [child, parent] of Object.entries(parents)) {
      if (!isUiKebab(child) || !isUiKebab(parent) || child === parent) continue
      if (!pageById.has(child) || !pageById.has(parent)) continue
      effective[child] = parent
    }
  }
  const ids = [...pageById.keys()].sort()
  // 成环：按 id 排序依次走父链，回到自己就丢掉**起点**这条边（确定性，不整份目录失败）。
  for (const id of ids) {
    const seen = new Set([id])
    let current = effective[id]
    let guard = 0
    while (typeof current === 'string' && guard <= ids.length) {
      if (seen.has(current)) {
        delete effective[id]
        break
      }
      seen.add(current)
      current = effective[current]
      guard += 1
    }
  }
  // 深度上限：超深的节点自己升为一级页（避免递归渲染 / 数据异常把面板拖死）。
  for (const id of ids) {
    let depth = 0
    let current = id
    const seen = new Set([id])
    while (effective[current] !== undefined && depth <= UI_PAGE_TREE_MAX_DEPTH) {
      depth += 1
      if (depth > UI_PAGE_TREE_MAX_DEPTH) break
      current = effective[current]
      if (seen.has(current)) break
      seen.add(current)
    }
    if (depth > UI_PAGE_TREE_MAX_DEPTH) delete effective[id]
  }
  const childrenOf = new Map()
  for (const id of ids) childrenOf.set(id, [])
  const roots = []
  for (const id of ids) {
    const parent = effective[id]
    if (parent === undefined) roots.push(id)
    else childrenOf.get(parent).push(id)
  }
  const sortIds = (list) => list.slice().sort((left, right) => uiComparePageRows(pageById.get(left), pageById.get(right)))
  const build = (id, depth) => ({
    id,
    page: pageById.get(id),
    depth,
    children: sortIds(childrenOf.get(id)).map((child) => build(child, depth + 1)),
  })
  return { roots: sortIds(roots).map((id) => build(id, 0)) }
}

/**
 * 把树摊平成可见行（折叠的分组不展开子页）；View 按 `depth` 缩进、按 `childCount` 画折叠箭头。
 * @param {{ roots?: Array<any> } | null} tree
 * @param {Record<string, boolean>} collapsed 分组 id → 是否折叠
 * @returns {Array<{ id: string, page: Record<string, any>, depth: number, childCount: number, collapsed: boolean }>}
 */
function uiPageRowsOf(tree, collapsed) {
  const collapsedIds = new Set()
  if (uiIsObject(collapsed)) {
    for (const [id, value] of Object.entries(collapsed)) {
      if (value === true && isUiKebab(id)) collapsedIds.add(id)
    }
  }
  const rows = []
  const walk = (nodes) => {
    for (const node of Array.isArray(nodes) ? nodes : []) {
      const childCount = Array.isArray(node?.children) ? node.children.length : 0
      const isCollapsed = collapsedIds.has(uiAsString(node?.id))
      rows.push({ id: uiAsString(node?.id), page: node?.page, depth: Number.isInteger(node?.depth) ? node.depth : 0, childCount, collapsed: isCollapsed })
      if (!isCollapsed) walk(node?.children)
    }
  }
  walk(uiIsObject(tree) ? tree.roots : [])
  return rows
}

/**
 * 当前页的祖先链（根 → 直接父级，不含当前页）；用于页态面包屑。
 * 未知页 / 链断在缺页处就停；不猜。
 * @param {string} pageId
 * @param {Array<Record<string, any>>} pages
 * @param {Record<string, string>} parents
 * @returns {Array<{ id: string, title: string }>}
 */
function uiPageTrailOf(pageId, pages, parents) {
  const id = uiAsString(pageId)
  const rows = Array.isArray(pages) ? pages : []
  const pageById = new Map()
  for (const page of rows) {
    const rowId = uiAsString(page?.id)
    if (isUiKebab(rowId) && !pageById.has(rowId)) pageById.set(rowId, page)
  }
  if (!isUiKebab(id) || !pageById.has(id) || !uiIsObject(parents)) return []
  const trail = []
  const seen = new Set([id])
  let current = parents[id]
  while (typeof current === 'string' && trail.length < UI_PAGE_TREE_MAX_DEPTH) {
    if (!isUiKebab(current) || seen.has(current) || !pageById.has(current)) break
    seen.add(current)
    const parent = pageById.get(current)
    trail.push({ id: current, title: uiAsString(parent?.title).trim() === '' ? current : uiAsString(parent.title) })
    current = parents[current]
  }
  return trail.reverse()
}
