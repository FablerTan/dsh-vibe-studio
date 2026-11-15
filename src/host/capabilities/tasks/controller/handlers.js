/**
 * dsh-vibe-studio — tasks 能力的 operation handlers（host Controller 层）
 *
 * canonical operation（路径前缀由 kernel 拼：<routeBase>/tasks）：
 *   list     GET  /tasks                     任务清单（只读；since / includeDeleted / project；含 dispatch 元信息）
 *   item     GET  /tasks/item?id=            单任务 + 最近 10 条活动（只读）
 *   skills   GET  /tasks/skills?project=     项目技能清单（只读；任务正文 `/` 检索，R-79）
 *   create   POST /tasks/operations/create   建任务（clientToken 幂等）
 *   update   POST /tasks/operations/update   改字段（带 revision）
 *   move     POST /tasks/operations/move     改状态组（带 revision）
 *   delete   POST /tasks/operations/delete   软删除（带 revision）
 *   restore  POST /tasks/operations/restore  恢复（带 revision）
 *   handoff  POST /tasks/operations/handoff  派单：建会话 + 投递任务简报（带 revision，R-26）
 *   dispatch POST /tasks/operations/dispatch 暂停 / 继续自动派单（R-26）
 *   worktreeStatus GET /tasks/worktree/status 工作树服务 / subprocess / 开关状态（R-32，只读）
 *   mergePreflight GET /tasks/operations/merge/preflight?id= 只读冲突预检（R-32）
 *   merge     POST /tasks/operations/merge     手动合并到源检出当前分支（R-32）
 *   reclaim   POST /tasks/operations/reclaim   回收本插件创建的工作树 / 分支（R-32）
 *   review    POST /tasks/operations/review    冲突态人工开复核会话（R-32）
 *
 * 请求体上限 64 KiB；非 GET / POST 一律 405 METHOD_NOT_ALLOWED，与 projects handlers 同风格。
 * 这里只做 HTTP 适配（查参 / 读体 / 信封），语义与错误码都在 operation 层。
 */
import {
  asRecord,
  readJsonBody,
  requestUrl,
  sendError,
  sendFailure,
  sendOk,
} from '../../../kernel/http.js'

/** 请求体上限：任务正文最多 64 KiB，请求体同量级。 */
const MAX_BODY_BYTES = 64 * 1024

function methodNotAllowed(res, allowed) {
  sendError(res, 405, 'METHOD_NOT_ALLOWED', '该地址只接受 ' + allowed + '。')
}

function badInput(res, message) {
  sendError(res, 400, 'INVALID_INPUT', message)
}

/**
 * @param {{ operations: any }} options
 */
export function createHandlers(options) {
  const operations = options.operations

  async function readBody(req, res) {
    const body = await readJsonBody(req, MAX_BODY_BYTES)
    if (body.ok !== true) {
      sendError(res, body.code === 'BODY_TOO_LARGE' ? 413 : 400, body.code, body.message)
      return undefined
    }
    const record = asRecord(body.value)
    if (record === undefined) {
      badInput(res, '请求体必须是 JSON 对象。')
      return undefined
    }
    return record
  }

  async function list(req, res) {
    if (req.method !== 'GET') return methodNotAllowed(res, 'GET')
    const params = requestUrl(req).searchParams
    try {
      sendOk(res, await operations.list({
        since: params.get('since') ?? undefined,
        includeDeleted: params.get('includeDeleted') === '1',
        project: params.get('project') ?? undefined,
      }))
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  async function worktreeStatus(req, res) {
    if (req.method !== 'GET') return methodNotAllowed(res, 'GET')
    try {
      sendOk(res, await operations.worktreeStatus())
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  async function mergePreflight(req, res) {
    if (req.method !== 'GET') return methodNotAllowed(res, 'GET')
    const params = requestUrl(req).searchParams
    try {
      sendOk(res, await operations.mergePreflight({ id: params.get('id') ?? '' }))
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  async function item(req, res) {
    if (req.method !== 'GET') return methodNotAllowed(res, 'GET')
    const params = requestUrl(req).searchParams
    try {
      sendOk(res, await operations.item(params.get('id') ?? ''))
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  async function skills(req, res) {
    if (req.method !== 'GET') return methodNotAllowed(res, 'GET')
    const params = requestUrl(req).searchParams
    try {
      sendOk(res, await operations.skills({ project: params.get('project') ?? '' }))
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  /** 写操作共同外壳：POST + JSON 对象请求体 + 统一信封。 */
  function writeOperation(run) {
    return async function handler(req, res) {
      if (req.method !== 'POST') return methodNotAllowed(res, 'POST')
      const record = await readBody(req, res)
      if (record === undefined) return undefined
      try {
        sendOk(res, await run(record))
      } catch (error) {
        sendFailure(res, error)
      }
      return undefined
    }
  }

  const create = writeOperation((record) => operations.create(record))
  const update = writeOperation((record) => operations.update(record))
  const move = writeOperation((record) => operations.move(record))
  const remove = writeOperation((record) => operations.remove(record))
  const restore = writeOperation((record) => operations.restore(record))
  // R-26：手动派单与暂停 / 继续（自动调度器走同一 operation 层）。
  const handoff = writeOperation((record) => operations.handoff(record))
  const dispatch = writeOperation((record) => operations.dispatch(record))
  const merge = writeOperation((record) => operations.merge(record))
  const reclaim = writeOperation((record) => operations.reclaim(record))
  const reviewSession = writeOperation((record) => operations.reviewSession(record))

  return { list, item, skills, create, update, move, remove, restore, handoff, dispatch, worktreeStatus, mergePreflight, merge, reclaim, reviewSession }
}
