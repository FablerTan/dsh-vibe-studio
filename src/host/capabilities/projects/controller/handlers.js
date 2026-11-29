/**
 * dsh-vibe-studio — 项目能力的 operation handlers（host Controller 层）
 *
 * canonical 7 条 operation（路径前缀由 kernel 拼：<routeBase>/projects）：
 *   list     GET  /projects                  项目清单（只读）
 *   item     GET  /projects/item?path=       单项目详情 + 差异计划 + 工作台读面 + MCP 分配（只读）
 *   plan     POST /projects/operations/plan  起 plan 任务，返回 jobId
 *   apply    POST /projects/operations/apply 起 apply 任务，返回 jobId
 *   mcp      POST /projects/operations/mcp   保存项目 MCP 分配（写项目内 .vibe-studio/mcp.json，R-34）
 *   skills   POST /projects/operations/skills 技能副本安装 / 更新 / 重置 / 删除 / 标记定制（0090 / R-91）
 *   jobState GET  /projects/jobs?job=&since= 任务状态 + 增量日志
 *   cancel   POST /projects/jobs/cancel      取消任务
 *
 * 旧插件级 URL（/project、/run、/state、/cancel）在能力描述符的 aliases 里指向**同一批 handler**；
 * 其中 /run 保留 action 字段，由 legacyRun 适配到 plan / apply（缺 / 非法 action 仍由 operation 层
 * 返回 INVALID_INPUT，文案与搬迁前一致）。
 */
import {
  asRecord,
  readJsonBody,
  requestUrl,
  sendError,
  sendFailure,
  sendOk,
} from '../../../kernel/http.js'

/** 请求体上限：入参只有几个字段，256 KiB 已是上限。 */
const MAX_BODY_BYTES = 256 * 1024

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
    try {
      sendOk(res, await operations.projects())
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  /** 工作台主页读面（R-70 / 提案 0066）：清单 + 跨项目待办 + 运行中会话（只读）。 */
  async function workbench(req, res) {
    if (req.method !== 'GET') return methodNotAllowed(res, 'GET')
    try {
      sendOk(res, await operations.workbench())
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  /**
   * 启动配置会话（R-106 / 提案 0104）：无请求体，目标目录与提示词都来自资源声明。
   * 读面在 `workbench()` 的 `configSession` 字段，这里只做写动作。
   */
  async function configSession(req, res) {
    if (req.method !== 'POST') return methodNotAllowed(res, 'POST')
    try {
      sendOk(res, await operations.startConfigSession())
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  async function item(req, res) {
    if (req.method !== 'GET') return methodNotAllowed(res, 'GET')
    const params = requestUrl(req).searchParams
    const raw = params.get('path')
    if (raw === null || raw.trim() === '') return badInput(res, '缺少 path 参数（目标项目目录的绝对路径）。')
    const skillsRaw = params.get('skills')
    // 预览与执行必须用同一份输入（D20 / R-30）：apply 会带 displayName，预览也必须能带，
    // 否则目标目录没有 manifest 时两次计划摘要永远对不上（填了显示名称必 PLAN_STALE）。
    const options = {
      template: params.get('template') ?? '',
      skills: skillsRaw === null ? [] : skillsRaw.split(',').map((item) => item.trim()).filter((item) => item !== ''),
      mergeManifest: params.get('mergeManifest') === '1',
      displayName: params.get('displayName') ?? '',
    }
    try {
      sendOk(res, await operations.project(raw, options))
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  /** canonical plan / apply：action 由路径表达，请求体只要 kind + input。 */
  async function runAction(action, req, res) {
    if (req.method !== 'POST') return methodNotAllowed(res, 'POST')
    const record = await readBody(req, res)
    if (record === undefined) return undefined
    try {
      const jobId = await operations.run({ action, kind: record.kind, input: record.input })
      sendOk(res, { jobId }, 202)
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  function plan(req, res) {
    return runAction('plan', req, res)
  }

  function apply(req, res) {
    return runAction('apply', req, res)
  }

  /**
   * 项目 MCP 分配（写，R-34 / 提案 0034）：`{ path, enabled: string[] | null }`。
   * 只读的 `mcp` 字段随 `GET /projects/item` 返回（不新增读路由）；本路由只在用户点击保存时调用。
   */
  async function mcp(req, res) {
    if (req.method !== 'POST') return methodNotAllowed(res, 'POST')
    const record = await readBody(req, res)
    if (record === undefined) return undefined
    try {
      sendOk(res, await operations.projectMcp(record))
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  /**
   * 技能管理（写，0090 / R-91）：`{ path, action, id, digest? }`。
   * 读面随 `GET /projects/item` 的 `skillsState` 返回；这里只在用户点击动作时调用。
   */
  async function skillsSync(req, res) {
    if (req.method !== 'POST') return methodNotAllowed(res, 'POST')
    const record = await readBody(req, res)
    if (record === undefined) return undefined
    try {
      sendOk(res, await operations.projectSkillSync(record))
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  /** 旧 /run：保留 action 字段，语义与搬迁前逐字一致。 */
  async function legacyRun(req, res) {
    if (req.method !== 'POST') return methodNotAllowed(res, 'POST')
    const record = await readBody(req, res)
    if (record === undefined) return undefined
    try {
      const jobId = await operations.run({ action: record.action, kind: record.kind, input: record.input })
      sendOk(res, { jobId }, 202)
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  async function jobState(req, res) {
    if (req.method !== 'GET') return methodNotAllowed(res, 'GET')
    const params = requestUrl(req).searchParams
    const job = params.get('job')
    if (job === null || job.trim() === '') return badInput(res, '缺少 job 参数。')
    const sinceRaw = params.get('since')
    const since = sinceRaw === null ? 0 : Number.parseInt(sinceRaw, 10)
    try {
      sendOk(res, operations.jobState(job.trim(), Number.isFinite(since) && since > 0 ? since : 0))
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  async function cancel(req, res) {
    if (req.method !== 'POST') return methodNotAllowed(res, 'POST')
    const record = await readBody(req, res)
    if (record === undefined) return undefined
    const jobId = typeof record.jobId === 'string' ? record.jobId.trim() : ''
    if (jobId === '') return badInput(res, '缺少 jobId。')
    try {
      sendOk(res, operations.cancelJob(jobId))
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  return { list, workbench, item, plan, apply, mcp, skillsSync, configSession, jobState, cancel, legacyRun }
}
