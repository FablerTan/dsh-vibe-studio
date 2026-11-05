/**
 * dsh-vibe-studio — client kernel：页面注册表
 *
 * 工作台只有一个壳（左栏一个「工作台」入口、main 一个面板），能力把自己的页面注册进来，
 * 壳只按当前 page id 调 render(props)——不再在 app.js 里写 if/else 链（加能力不用改组合根）。
 *
 * 注册是纯内存表，不是宿主副作用：能力模块加载时注册一次即可；未知 page id 回退默认页，
 * 默认页也没注册时返回 null，由壳兜底（INV-3：渲染失败不白屏）。
 */

/** @type {Map<string, (props: any) => any>} */
const CLIENT_PAGES = new Map()
let CLIENT_DEFAULT_PAGE = ''

/**
 * 注册一页。
 * @param {{ id: string, render: (props: any) => any }} page
 */
function registerPage(page) {
  if (page === null || typeof page !== 'object') return
  const id = asString(page.id)
  if (id === '' || typeof page.render !== 'function') return
  if (CLIENT_PAGES.has(id)) return
  CLIENT_PAGES.set(id, page.render)
}

/** 设置默认页（第一个注册的页面自动成为默认页）。 */
function setDefaultPage(id) {
  const pageId = asString(id)
  if (pageId === '' || !CLIENT_PAGES.has(pageId)) return
  CLIENT_DEFAULT_PAGE = pageId
}

/** 当前已注册的页面 id（探针 / 调试用）。 */
function pageIds() {
  return [...CLIENT_PAGES.keys()]
}

/** 按 page id 渲染；未知 id 回退默认页，没有默认页返回 null。 */
function renderPage(id, props) {
  const pageId = asString(id)
  const render = CLIENT_PAGES.get(pageId) ?? (CLIENT_DEFAULT_PAGE === '' ? undefined : CLIENT_PAGES.get(CLIENT_DEFAULT_PAGE))
  return typeof render === 'function' ? render(props) : null
}
