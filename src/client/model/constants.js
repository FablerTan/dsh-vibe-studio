/**
 * dsh-vibe-studio — client Model：身份常量与路由地址
 *
 * 左栏入口 id / 主面板 key / 路由前缀只有这一处定义；Model 层不碰 React、不碰 DOM
 * （structure.md §3 的落位四问）。
 */

/** 主面板 key = 左栏入口 id（两处必须相等，宿主靠它把图标与面板连起来）。 */
const PANEL_KEY = 'vibe-studio'

/** 左栏入口排序（shipped 全局面板之间给一个靠前但留余量的位置）。 */
const PANEL_ORDER = 30

/** host 路由前缀 = 插件名（D2）。 */
const ROUTE_BASE = '/dsh-vibe-studio'

/** 面板内页面：主页看板 / 创建子页 / 纳管子页。 */
const PAGE_HOME = 'home'
const PAGE_CREATE = 'create'
const PAGE_ADOPT = 'adopt'

/** 左栏入口显示名（宿主用它做可见文字 / 无障碍名 / 收起态提示）。 */
function panelLabel() {
  return '工作台'
}

/** 路由地址（相对当前 origin，同一 webServer）。 */
function apiUrl(path) {
  return ROUTE_BASE + path
}
