/**
 * dsh-vibe-studio — projects 能力：页面 id 与 canonical 路由
 *
 * 页面 id 只在工作台面板内分页用（左栏仍只有一个「工作台」入口）。
 * client 只调 canonical 路径（<ROUTE_BASE>/projects/...）；旧插件级 URL 由 host 作为 alias 长期保留，
 * 但 client 不走 alias——这样 canonical 契约始终被真实流量覆盖（探针另有 parity 断言）。
 */
const PAGE_HOME = 'home'
const PAGE_CREATE = 'create'
const PAGE_ADOPT = 'adopt'
const PAGE_DETAIL = 'detail'

/** 相对 ROUTE_BASE 的 canonical 路径（与 host operation 一一对应）。 */
const PROJECTS_PATHS = {
  list: '/projects',
  item: '/projects/item',
  plan: '/projects/operations/plan',
  apply: '/projects/operations/apply',
  jobs: '/projects/jobs',
  cancel: '/projects/jobs/cancel',
}
