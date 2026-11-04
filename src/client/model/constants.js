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

/** 面板内页面：主页看板 / 创建子页 / 纳管子页 / 项目详情子页。 */
const PAGE_HOME = 'home'
const PAGE_CREATE = 'create'
const PAGE_ADOPT = 'adopt'
const PAGE_DETAIL = 'detail'

/**
 * 配置命名空间 = profile 里本插件的行 id（`cordis.patch.yml` 的 `insert.id` = 包名 = bundle 包名），
 * 也就是 DSH 设置服务的 settings namespace；「插件」页里的配置卡片按它读写 `config.projectParent`。
 * 改这里必须同步 `cordis.patch.yml` 的 id（两处不相等时配置卡片静默不出现）。
 */
const CONFIG_NAMESPACE = 'dsh-vibe-studio'

/** 「插件」页里本 bundle 的配置座位（keyed，key = bundle 包名）。 */
const CONFIG_SLOT = 'plugins.bundle.config'

/** 配置字段名（与 host `Config` schema 一一对应，DSH 设置表单按字段写 profile 配置）。 */
const CONFIG_FIELD = 'projectParent'

/** 左栏底部动作座位（DSH `sidebar.footer.action`，list/root）：这里只放一个「设置」占位入口。 */
const FOOTER_ACTION_SLOT = 'sidebar.footer.action'

/** 左栏底部设置按钮的 list id（座位内唯一；与主面板 key 无关）。 */
const FOOTER_ACTION_ID = 'vibe-studio-settings'

/** 左栏底部设置按钮的排序（与宿主其它底部动作并列）。 */
const FOOTER_ACTION_ORDER = 40

/** 左栏入口显示名（宿主用它做可见文字 / 无障碍名 / 收起态提示）。 */
function panelLabel() {
  return '工作台'
}

/**
 * 左栏底部设置按钮的可见文字（宽栏显示；收起态只留图标）。
 * 本版只是占位：按钮不打开任何内容（2026-11-05 用户指定「暂时只是个占位，不添加内容」）。
 */
function footerActionLabel() {
  return '设置'
}

/** 路由地址（相对当前 origin，同一 webServer）。 */
function apiUrl(path) {
  return ROUTE_BASE + path
}
