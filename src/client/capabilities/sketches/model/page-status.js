/**
 * dsh-vibe-studio — client Model：页面状态投影（R-93 / 提案 0092 路径 A）
 *
 * 唯一事实源：项目内 `.vibe-studio/sketch/index.json` 的 `statuses` 扁平映射：
 *   statuses[<页面 id>] = aligned | upgrade | new | draft | obsolete；没有键 = 未标注。
 *
 * 纪律（INV-1）：状态校验 / 单页状态 / 计数 / 按状态筛选 / 主树剔除 obsolete 只在这里；
 * host 只做 envelope，View 只按投影渲染。状态是**展示数据**：不碰页面 id / 旁注 / digest /
 * 保存 / 删除 / 发送协议，也不向上汇总、不自动推断。
 */

/** 单页状态：只认枚举值，其余（缺键 / 未知 / 坏值）一律当未标注。 */
function uiPageStatusOf(page) {
  const value = uiAsString(page?.status)
  return UI_PAGE_STATUS_VALUES.includes(value) ? value : ''
}

/** 状态定义（徽标 title / 页脚说明共用）；未标注给 null。 */
function uiPageStatusEntryOf(status) {
  const value = uiAsString(status)
  return UI_PAGE_STATUS_LIST.find((entry) => entry.id === value) ?? null
}

/** 状态中文名；未标注回「未标注」，未知值回空串（调用方不画徽标）。 */
function uiPageStatusLabelOf(status) {
  const value = uiAsString(status)
  if (value === '' || value === UI_PAGE_STATUS_UNSET) return UI_PAGE_STATUS_UNSET_LABEL
  return uiPageStatusEntryOf(value)?.label ?? ''
}

/** 状态定义长句；未标注说明「还没分类」，未知值回空串。 */
function uiPageStatusDefinitionOf(status) {
  const value = uiAsString(status)
  if (value === '' || value === UI_PAGE_STATUS_UNSET) return '还没分类；旧页面迁移前默认'
  return uiPageStatusEntryOf(value)?.definition ?? ''
}

/**
 * 计数：`all` = 清单全部页面，`unset` = 没有状态的页面，其余按五个状态。
 * 计数只做展示，不改变目录顺序。
 * @param {Array<Record<string, any>>} pages
 * @returns {Record<string, number>}
 */
function uiPageStatusCountsOf(pages) {
  const counts = { all: 0, unset: 0 }
  for (const entry of UI_PAGE_STATUS_VALUES) counts[entry] = 0
  for (const page of Array.isArray(pages) ? pages : []) {
    counts.all += 1
    const status = uiPageStatusOf(page)
    if (status === '') counts.unset += 1
    else counts[status] += 1
  }
  return counts
}

/**
 * 按状态筛选页面：`all` 返回全部，`unset` 返回没有状态的页面，其余按枚举。
 * 排序复用目录树的「标题 → id」同一套（INV-1），不按更新时间 / 状态。
 * @param {Array<Record<string, any>>} pages
 * @param {string} status
 * @returns {Array<Record<string, any>>}
 */
function uiPageStatusPagesOf(pages, status) {
  const filter = uiAsString(status)
  const rows = Array.isArray(pages) ? pages : []
  const filtered = rows.filter((page) => {
    const value = uiPageStatusOf(page)
    if (filter === UI_PAGE_STATUS_ALL) return true
    if (filter === UI_PAGE_STATUS_UNSET) return value === ''
    return UI_PAGE_STATUS_VALUES.includes(filter) && value === filter
  })
  return filtered.slice().sort(uiComparePageRows)
}

/**
 * 主目录树用的页面：已失效不进主树；父页被剔除时，未失效的子页按一级页显示（不隐藏）。
 * @param {Array<Record<string, any>>} pages
 * @returns {Array<Record<string, any>>}
 */
function uiPageMainPagesOf(pages) {
  return (Array.isArray(pages) ? pages : []).filter((page) => uiPageStatusOf(page) !== 'obsolete')
}

/** 按 id 找页面并返回状态（页态徽标用；找不到 / 坏 id = 未标注）。 */
function uiPageStatusForIdOf(pages, id) {
  const target = uiAsString(id)
  const page = (Array.isArray(pages) ? pages : []).find((entry) => uiAsString(entry?.id) === target)
  return page === undefined ? '' : uiPageStatusOf(page)
}

/** 筛选值的中文名：all / unset / 五状态。 */
function uiPageStatusFilterLabelOf(status) {
  const value = uiAsString(status)
  if (value === UI_PAGE_STATUS_ALL) return UI_PAGE_STATUS_ALL_LABEL
  return uiPageStatusLabelOf(value)
}

