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

/** 项目详情的设置弹层（v0.19.2 起；v0.59.0 / R-75 起入口在项目详情动作区「设置」；项目级低频内容放这里，例如只读补齐差异）。 */
const PAGE_SETTINGS = 'settings'

/** 功能图页（v0.23.0 / R-29 段二）：只读渲染项目内 `.vibe-studio/modules.json`。 */
const PAGE_MODULES = 'modules'

/**
 * 会话视图「项目」（R-117 / 提案 0116）：宿主 `conversation.view` 座位（list / session，
 * 同时只渲染激活的那个，与自带 chat / trajectory 并列）。标签固定两字：宿主 tab 单元约 88px。
 */
const SESSION_PROJECT_SLOT = 'conversation.view'
const SESSION_PROJECT_VIEW_ID = 'vibe-project'
const SESSION_PROJECT_VIEW_ORDER = 50
const SESSION_PROJECT_VIEW_LABEL = '项目'

/** 待办一屏条数（用户 2026-12-02 拍板 6）：超出的记成 hidden，去工作台任务弹层看全部。 */
const SESSION_TODO_LIMIT = 6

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
  // R-91（提案 0090）：技能副本安装 / 更新 / 重置 / 删除 / 标记定制（读面在 item 的 skillsState 字段）。
  skills: '/projects/operations/skills',
  // R-106（提案 0104）：启动配置会话（读面在 workbench 的 configSession 字段）。
  session: '/projects/operations/session',
  jobs: '/projects/jobs',
  cancel: '/projects/jobs/cancel',
}


/**
 * 项目能力的「错误码 → 用户提示」表（R-54 / 提案 0050）：词表随能力走，kernel 只放通用兜底。
 * 加项目侧错误码只改这里 + host 的 PROJECT_ERROR_STATUS。
 */
const PROJECT_ERROR_HINTS = {
  PLAN_STALE: '目录或模板在预览后发生变化：请重新生成计划再执行。',
  PLAN_UNAVAILABLE: '目标目录暂时无法生成补齐计划：看上面的警告（常见原因是目录名不是合法 id，或模板缺失）。',
  TARGET_EXISTS: '目标目录已存在且非空：换一个项目名称，或改用「纳管已有项目」。',
  NOT_A_PROJECT: '该路径不是目录：请填写项目目录的绝对路径。',
  TEMPLATE_NOT_FOUND: '宿主暂不可用或模板缺失；请稍后重试，或重新生成计划。',
  // 0090 / R-91：技能副本管理（点击写）。
  SKILL_EXISTS: '项目里已经有这个技能的副本：请用「更新 / 重置」，不要重复安装。',
  SKILL_STALE: '技能副本在读取后被改过：刷新项目详情后再操作。',
  SKILL_LOCAL_CHANGED: '这个副本已被本项目定制（版本带项目前缀）：要覆盖请用「重置为插件版本」。',
  SKILL_NOT_FOUND: '项目或基础库里没有这个技能：刷新后重试。',
  SKILL_INVALID: '这个副本没有可用的基线版本，不能标记为定制。',
  SKILL_DIR_INVALID: '技能落点路径不合法：检查模板声明的 skills.dir。',
  SKILL_WRITE_FAILED: '写技能副本失败：检查目录权限后重试。',
  // R-107 / M2：存量副本批量迁移
  SKILL_MIGRATION_UNAVAILABLE: '技能库能力不可用（本部署缺 skills 能力）：重启该 profile 的 GUI 后重试。',
  SKILL_SYMLINK_UNSUPPORTED: '这个文件系统 / 账号不支持符号链接：迁移已中止，技能继续按副本使用（副本模式照常可用）。',
  // R-106（提案 0104）：配置会话
  CONFIG_SESSION_NOT_CONFIGURED: '还没有配置会话：在资源配置目录放一份 session.json（或先配置 assetsRoot）。',
  CONFIG_SESSION_INVALID: '配置会话声明不可用：检查 session.json（需要非空的 prompt）。',
}
registerErrorHints('projects', PROJECT_ERROR_HINTS)
