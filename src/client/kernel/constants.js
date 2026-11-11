/**
 * dsh-vibe-studio — client kernel：插件身份与配置命名空间
 *
 * 这里只放**插件级**常量（面板 key / 排序 / 路由基址 / 配置命名空间）。
 * 页面 id 与能力的 operation 路径属于具体能力，放在 capabilities/<id>/constants.js，
 * 避免多个能力共用一份「页面 / 路由」大常量表。
 */

/** 主面板 key = 左栏入口 id（两处必须相等，宿主靠它把图标与面板连起来）。 */
const PANEL_KEY = 'vibe-studio'

/** 左栏入口排序（shipped 全局面板之间给一个靠前但留余量的位置）。 */
const PANEL_ORDER = 30

/** host 路由前缀 = 插件名（capability-architecture §3：canonical = <base>/<capability>/...）。 */
const ROUTE_BASE = '/dsh-vibe-studio'

/** 配置命名空间 = profile 里本插件的行 id（cordis.patch.yml 的 insert.id = 包名 = bundle 包名）。 */
const CONFIG_NAMESPACE = 'dsh-vibe-studio'

/** 「插件」页里本 bundle 的配置座位（keyed，key = bundle 包名）。 */
const CONFIG_SLOT = 'plugins.bundle.config'

/** 配置字段名（与 host Config schema 一一对应）。 */
const CONFIG_FIELD = 'projectParent'

/** 左栏入口显示名（宿主用它做可见文字 / 无障碍名 / 收起态提示）。 */
function panelLabel() {
  return '工作台'
}

/**
 * 任务面板 key = 第二个左栏入口 id（v0.18.0 / R-27）。
 * 与 `main` 面板 key 同名；与工作台 `vibe-studio` 并列注册，互不替换。
 */
const TASKS_PANEL_KEY = 'vibe-studio-tasks'

/** 左栏「任务」入口排序（紧跟工作台之后）。 */
const TASKS_PANEL_ORDER = 31

/** 左栏「任务」入口显示名。 */
function tasksPanelLabel() {
  return '任务'
}

/**
 * 示意图面板 key = 第三个左栏入口 id（v0.37.0 / R-51 / 提案 0046）。
 * 界面示意图由工作台二级页升为**模式级**（D38：有自己的数据与工作流），独立占一个入口；
 * 与 `main` 面板 key 同名，与前两个入口并列注册，互不替换。
 */
const SKETCHES_PANEL_KEY = 'vibe-studio-ux'

/** 左栏「UI/UX」入口排序（排在任务之后）。 */
const SKETCHES_PANEL_ORDER = 32

/** 左栏「UI/UX」入口显示名（界面示意图 / 画布工作台）。 */
function sketchesPanelLabel() {
  return 'UI/UX'
}

/** 相对路由基址的地址（旧插件级 URL 也用这个拼，但新代码一律走 capabilityUrl）。 */
function apiUrl(path) {
  return ROUTE_BASE + path
}

/** 能力命名空间地址：<base>/<capabilityId><path>。 */
function capabilityUrl(capabilityId, path) {
  return ROUTE_BASE + '/' + capabilityId + (typeof path === 'string' ? path : '')
}
