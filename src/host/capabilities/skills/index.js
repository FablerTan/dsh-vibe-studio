/**
 * dsh-vibe-studio — skills 能力（host 侧纵切模块，R-107 / 提案 0105）
 *
 * 一个能力只向 kernel 注册一份描述符：
 *   - id / label / version / requires；
 *   - routes：canonical operation（路径相对 <routeBase>/skills）；
 *   - 错误码表：词表随能力走（kernel 只合并与兜底）。
 *
 * 读面四条（列表 / 详情 / 版本 / 项目）+ 目录一条（模板归属）+ 写面 12 条（create / import / save /
 * mkdir / rename / delete / assign / restore / link / unlink / convert / migrate）。页面与 agent 工具共用
 * `operations`（INV-7），本文件只装配。
 */
import { registerErrorStatus } from '../../kernel/http.js'
import { createHandlers } from './controller/handlers.js'
import { createOperations } from './controller/operations.js'

export const CAPABILITY_ID = 'skills'

/**
 * 本能力的「错误码 → HTTP 状态码」表（R-54 / 提案 0050）：加技能侧错误码只改这里。
 */
export const SKILL_ERROR_STATUS = {
  SKILL_NOT_FOUND: 404,
  SKILL_EXISTS: 409,
  SKILL_STALE: 409,
  SKILL_INVALID: 400,
  SKILL_PATH_INVALID: 400,
  SKILL_DELETE_PROTECTED: 409,
  SKILL_FILE_TOO_LARGE: 413,
  SKILL_TOO_LARGE: 413,
  SKILL_WRITE_FAILED: 500,
  SKILL_VERSION_NOT_FOUND: 404,
  // R-110 / 提案 0108：技能落点 = 任意目录；`SKILL_PROJECT_NOT_FOUND` 保留兼容旧客户端。
  SKILL_TARGET_NOT_FOUND: 404,
  SKILL_PROJECT_NOT_FOUND: 404,
  SKILL_DIR_INVALID: 409,
  SKILL_LOCAL_CHANGED: 409,
  SKILL_NOT_LINKED: 409,
  SKILL_REASON_REQUIRED: 400,
  SKILL_AGENT_DISABLED: 403,
  SKILL_NOT_IN_PROJECT: 409,
  // 迁移前先探软链接能力：平台 / 权限不支持时整批中止，技能继续按副本用（不静默降级成「搬一半」）。
  SKILL_SYMLINK_UNSUPPORTED: 409,
}

/**
 * @param {{
 *   contentRootOf: () => string,
 *   projectsOf?: () => Promise<Array<Record<string, any>>>,
 *   projectTargetOf?: (path: string) => Promise<Record<string, any>>,
 *   agentSkillWrite?: () => boolean,
 *   workingDirectoryOf?: () => any,
 *   warn?: (message: string, error?: unknown) => void,
 * }} deps
 */
export function createSkillsCapability(deps) {
  const record = deps !== null && typeof deps === 'object' ? deps : {}
  registerErrorStatus(SKILL_ERROR_STATUS)
  const operations = createOperations(record)
  const handlers = createHandlers({ operations })

  return {
    operations,
    handlers,
    descriptor: {
      id: CAPABILITY_ID,
      label: '技能',
      version: 1,
      requires: ['webServer'],
      routes: [
        { id: 'list', method: 'GET', path: '', handler: handlers.list },
        { id: 'item', method: 'GET', path: '/item', handler: handlers.item },
        { id: 'file', method: 'GET', path: '/file', handler: handlers.file },
        { id: 'version', method: 'GET', path: '/version', handler: handlers.version },
        { id: 'project', method: 'GET', path: '/project', handler: handlers.project },
        { id: 'catalog', method: 'GET', path: '/catalog', handler: handlers.catalog },
        { id: 'create', method: 'POST', path: '/operations/create', handler: handlers.create },
        { id: 'import', method: 'POST', path: '/operations/import', handler: handlers.importSeed },
        { id: 'save', method: 'POST', path: '/operations/save', handler: handlers.save },
        { id: 'mkdir', method: 'POST', path: '/operations/mkdir', handler: handlers.mkdir },
        { id: 'rename', method: 'POST', path: '/operations/rename', handler: handlers.rename },
        { id: 'delete', method: 'DELETE', path: '/operations/delete', handler: handlers.delete },
        { id: 'assign', method: 'POST', path: '/operations/assign', handler: handlers.assign },
        { id: 'restore', method: 'POST', path: '/operations/restore', handler: handlers.restore },
        { id: 'link', method: 'POST', path: '/operations/link', handler: handlers.link },
        { id: 'unlink', method: 'POST', path: '/operations/unlink', handler: handlers.unlink },
        { id: 'convert', method: 'POST', path: '/operations/convert', handler: handlers.convert },
        { id: 'migrate', method: 'POST', path: '/operations/migrate', handler: handlers.migrate },
      ],
      aliases: [],
    },
  }
}
