/**
 * dsh-vibe-studio — projects 能力（host 侧纵切模块）
 *
 * 一个能力只向 kernel 注册一份描述符：
 *   - id / label / version / requires；
 *   - routes：canonical operation（路径相对 <routeBase>/<id>）；
 *   - aliases：搬迁前的插件级 URL（/project、/run、/state、/cancel），与 canonical 同一 handler。
 * 能力的 controller / model 全在本目录内，互相只经相对路径引用；跨能力一律经 kernel。
 */
import { registerErrorStatus } from '../../kernel/http.js'
import { installAgentMcp } from './controller/agent-mcp.js'
import { createHandlers } from './controller/handlers.js'
import { createOperations } from './controller/operations.js'

export const CAPABILITY_ID = 'projects'

/**
 * 本能力的「错误码 → HTTP 状态码」表（R-54 / 提案 0050）：词表随能力走，kernel 只合并与兜底。
 * 加项目侧错误码只改这里，不再动 kernel。
 */
export const PROJECT_ERROR_STATUS = {
  NOT_A_PROJECT: 404,
  TARGET_EXISTS: 409,
  PLAN_STALE: 409,
  TEMPLATE_NOT_FOUND: 503,
  TEMPLATE_INVALID: 500,
  MANIFEST_INVALID: 409,
  MANIFEST_UNREADABLE: 500,
  // 0090 / R-91：技能副本管理（点击写；摘要守卫 / 零覆盖 / 定制保护）。
  SKILL_NOT_FOUND: 404,
  SKILL_EXISTS: 409,
  SKILL_STALE: 409,
  SKILL_LOCAL_CHANGED: 409,
  SKILL_INVALID: 500,
  SKILL_DIR_INVALID: 500,
  SKILL_WRITE_FAILED: 500,
  // R-107 / M2：技能库能力缺失时批量迁移不可用（提示重启 profile，而不是假装成功）。
  SKILL_MIGRATION_UNAVAILABLE: 503,
  SKILL_SYMLINK_UNSUPPORTED: 409,
  // R-106（提案 0104）：工作台「配置会话」——按资源声明在本插件配置目录开会话。
  CONFIG_SESSION_NOT_CONFIGURED: 404,
  CONFIG_SESSION_INVALID: 409,
}

/**
 * @param {{ routeBase: string, config: any, templatesRoot: string, jobs: any, subprocess?: unknown, recentStore?: unknown, sessionControllerOf?: () => unknown, workspaceRegistryOf?: () => unknown, readTasks?: (query: object) => Promise<any> }} deps
 *   readTasks：任务读面（R-28 项目工作台待办用），由组合根注入；缺省时待办为空（v0.27.0 / R-35）。
 */
export function createProjectsCapability(deps) {
  const record = deps !== null && typeof deps === 'object' ? deps : {}
  registerErrorStatus(PROJECT_ERROR_STATUS)
  const routeBase = typeof record.routeBase === 'string' && record.routeBase !== '' ? record.routeBase : '/dsh-vibe-studio'
  const operations = createOperations(record)
  const handlers = createHandlers({ operations })

  return {
    operations,
    handlers,
    // R-34：按项目 cwd 收窄 MCP 工具（agent/created 监听；组合根负责装配与释放）。
    installAgentMcp,
    descriptor: {
      id: CAPABILITY_ID,
      label: '项目',
      version: 1,
      requires: ['webServer'],
      routes: [
        { id: 'list', method: 'GET', path: '', handler: handlers.list },
        // R-70（提案 0066）：工作台主页读面（清单 + 跨项目待办 + 运行中会话）。
        { id: 'workbench', method: 'GET', path: '/workbench', handler: handlers.workbench },
        { id: 'item', method: 'GET', path: '/item', handler: handlers.item },
        { id: 'plan', method: 'POST', path: '/operations/plan', handler: handlers.plan },
        { id: 'apply', method: 'POST', path: '/operations/apply', handler: handlers.apply },
        // R-34（提案 0034）：保存项目 MCP 分配（写项目内 .vibe-studio/mcp.json；只读面在 item 的 mcp 字段）。
        { id: 'mcp', method: 'POST', path: '/operations/mcp', handler: handlers.mcp },
        // R-91（提案 0090）：技能副本安装 / 更新 / 重置 / 删除 / 标记定制（读面在 item 的 skillsState 字段）。
        { id: 'skills', method: 'POST', path: '/operations/skills', handler: handlers.skillsSync },
        // R-106（提案 0104）：启动配置会话（读面在 workbench 的 configSession 字段）。
        { id: 'configSession', method: 'POST', path: '/operations/session', handler: handlers.configSession },
        { id: 'jobState', method: 'GET', path: '/jobs', handler: handlers.jobState },
        { id: 'cancel', method: 'POST', path: '/jobs/cancel', handler: handlers.cancel },
      ],
      aliases: [
        { method: 'GET', path: routeBase + '/project', operation: 'item', handler: handlers.item },
        { method: 'POST', path: routeBase + '/run', operation: 'legacyRun', handler: handlers.legacyRun },
        { method: 'GET', path: routeBase + '/state', operation: 'jobState', handler: handlers.jobState },
        { method: 'POST', path: routeBase + '/cancel', operation: 'cancel', handler: handlers.cancel },
      ],
    },
  }
}
