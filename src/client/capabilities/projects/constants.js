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
// v0.19.0（R-28）：项目详情升级为项目工作台（单页），页面 id 同步改名。
const PAGE_WORKSPACE = 'workspace'

/** 工作台的设置页（v0.19.2 起：面板左下角「设置」按钮打开；项目级低频内容放这里，例如只读补齐差异）。 */
const PAGE_SETTINGS = 'settings'

/** 功能图页（v0.23.0 / R-29 段二）：只读渲染项目内 `.vibe-studio/modules.json`。 */
const PAGE_MODULES = 'modules'

/** 项目状态库技能 id（内容资产；工作台据此判断「技能未安装」并给出补齐入口）。 */
const STATUS_SKILL_ID = 'project-status'

/** 相对 ROUTE_BASE 的 canonical 路径（与 host operation 一一对应）。 */
const PROJECTS_PATHS = {
  list: '/projects',
  item: '/projects/item',
  plan: '/projects/operations/plan',
  apply: '/projects/operations/apply',
  // R-34（提案 0034）：保存项目 MCP 分配的写路由（读面在 item 的 mcp 字段，不新增读路由）。
  mcp: '/projects/operations/mcp',
  jobs: '/projects/jobs',
  cancel: '/projects/jobs/cancel',
}
