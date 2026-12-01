/**
 * dsh-vibe-studio — sync 能力（host 侧纵切模块，R-115 / 提案 0114）
 *
 * 一个能力只向 kernel 注册一份描述符：id / label / version / requires / routes / 错误码表。
 * 路由前缀 `<base>/sync`，八条 operation（读面 3 条 + 写面 3 条 + job 2 条）。
 *
 * 与「关掉就下线」的关系（偏差记录见提案 §10）：`syncEnabled` 是 volatile 配置，保存后不重启也会生效，
 * 所以**描述符恒注册**、由 operations 在每个入口按开关回 `SYNC_DISABLED`；真正关掉时不会发任何网络请求。
 *
 * 纪律：不 import 其它能力（D38）；缺 webServer 时路由不挂载但能力对象照常可构造（INV-3）。
 */
import { registerErrorStatus } from '../../kernel/http.js'
import { createHandlers } from './controller/handlers.js'
import { createOperations } from './controller/operations.js'

export const CAPABILITY_ID = 'sync'

/** 本能力的「错误码 → HTTP 状态码」表（R-54：词表随能力走，kernel 只合并与兜底）。 */
export const SYNC_ERROR_STATUS = {
  SYNC_DISABLED: 403,
  SYNC_REMOTE_NOT_CONFIGURED: 409,
  SYNC_INVALID: 400,
  SYNC_PATH_INVALID: 400,
  SYNC_REMOTE_UNREACHABLE: 502,
  SYNC_AUTH_FAILED: 401,
  SYNC_REMOTE_MISSING: 404,
  SYNC_REMOTE_UNSUPPORTED: 502,
  SYNC_REMOTE_STATUS: 502,
  SYNC_STALE: 409,
  SYNC_CONFLICT: 409,
  SYNC_FILE_TOO_LARGE: 413,
  SYNC_TOO_LARGE: 413,
  SYNC_LOCAL_ERROR: 500,
  SYNC_WRITE_FAILED: 500,
}

/**
 * @param {{
 *   syncRootOf: () => string,
 *   contentRootOf: () => string,
 *   enabledOf?: () => boolean,
 *   jobs: any,
 *   webdavRequest?: (input: any) => Promise<any>,
 *   digestOf?: (path: string) => Promise<{ sha256: string, size: number }>,
 *   now?: () => number,
 *   warn?: (message: string, error?: unknown) => void,
 * }} deps
 */
export function createSyncCapability(deps) {
  registerErrorStatus(SYNC_ERROR_STATUS)
  const operations = createOperations(deps)
  const handlers = createHandlers({ operations })
  return {
    operations,
    handlers,
    descriptor: {
      id: CAPABILITY_ID,
      label: '同步',
      version: 1,
      requires: ['webServer'],
      routes: [
        { id: 'state', method: 'GET', path: '', handler: handlers.state },
        { id: 'plan', method: 'GET', path: '/plan', handler: handlers.plan },
        { id: 'remoteSave', method: 'POST', path: '/operations/remote', handler: handlers.remoteSave },
        // 清空走独立路径（不用 DELETE 同一条路径）：宿主路由表按 exact path 注册，同路径两个方法
        // 既容易在注册层撞车，也让探针的路径清单出现重复项。
        { id: 'remoteClear', method: 'POST', path: '/operations/remote/clear', handler: handlers.remoteClear },
        { id: 'connect', method: 'POST', path: '/operations/connect', handler: handlers.connect },
        { id: 'apply', method: 'POST', path: '/operations/apply', handler: handlers.apply },
        { id: 'jobState', method: 'GET', path: '/jobs', handler: handlers.jobState },
        { id: 'cancel', method: 'POST', path: '/jobs/cancel', handler: handlers.cancel },
      ],
      aliases: [],
    },
  }
}
