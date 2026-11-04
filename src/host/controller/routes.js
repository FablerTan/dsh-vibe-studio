/**
 * dsh-vibe-studio — HTTP 路由（host Controller 层）
 *
 * 5 条 exact 路由（前缀 = 插件名；D2 修订版）：
 *   GET  /dsh-vibe-studio/projects            项目清单（只读）
 *   GET  /dsh-vibe-studio/project?path=<abs>   单项目详情 + 差异计划（只读）
 *   POST /dsh-vibe-studio/run                起 plan / apply 任务，返回 jobId
 *   GET  /dsh-vibe-studio/state?job=&since=  任务状态 + 增量日志
 *   POST /dsh-vibe-studio/cancel             取消任务
 *
 * 宿主 webServer 的 (kind, path) 必须唯一，所以同路径读写统一由 req.method 分派。
 */
import {
  asRecord,
  readJsonBody,
  requestUrl,
  sendFailure,
  sendOk,
  sendError,
} from './http.js'

/** 请求体上限：入参只有几个字段，256 KiB 已是上限。 */
const MAX_BODY_BYTES = 256 * 1024

export const ROUTE_PATHS = {
  projects: '/dsh-vibe-studio/projects',
  project: '/dsh-vibe-studio/project',
  run: '/dsh-vibe-studio/run',
  state: '/dsh-vibe-studio/state',
  cancel: '/dsh-vibe-studio/cancel',
}

function methodNotAllowed(res, allowed) {
  sendError(res, 405, 'METHOD_NOT_ALLOWED', '该地址只接受 ' + allowed + '。')
}

function badInput(res, message) {
  sendError(res, 400, 'INVALID_INPUT', message)
}

/**
 * @param {{ operations: any }} options
 */
export function createRoutes(options) {
  const operations = options.operations

  async function handleProjects(req, res) {
    if (req.method !== 'GET') return methodNotAllowed(res, 'GET')
    try {
      sendOk(res, await operations.projects())
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  async function handleProject(req, res) {
    if (req.method !== 'GET') return methodNotAllowed(res, 'GET')
    const params = requestUrl(req).searchParams
    const raw = params.get('path')
    if (raw === null || raw.trim() === '') return badInput(res, '缺少 path 参数（目标项目目录的绝对路径）。')
    const skillsRaw = params.get('skills')
    const options = {
      template: params.get('template') ?? '',
      skills: skillsRaw === null ? [] : skillsRaw.split(',').map((item) => item.trim()).filter((item) => item !== ''),
      mergeManifest: params.get('mergeManifest') === '1',
    }
    try {
      sendOk(res, await operations.project(raw, options))
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  async function handleRun(req, res) {
    if (req.method !== 'POST') return methodNotAllowed(res, 'POST')
    const body = await readJsonBody(req, MAX_BODY_BYTES)
    if (body.ok !== true) return sendError(res, body.code === 'BODY_TOO_LARGE' ? 413 : 400, body.code, body.message)
    const record = asRecord(body.value)
    if (record === undefined) return badInput(res, '请求体必须是 JSON 对象。')
    try {
      const jobId = await operations.run({ action: record.action, kind: record.kind, input: record.input })
      sendOk(res, { jobId }, 202)
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  async function handleState(req, res) {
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

  async function handleCancel(req, res) {
    if (req.method !== 'POST') return methodNotAllowed(res, 'POST')
    const body = await readJsonBody(req, MAX_BODY_BYTES)
    if (body.ok !== true) return sendError(res, body.code === 'BODY_TOO_LARGE' ? 413 : 400, body.code, body.message)
    const record = asRecord(body.value)
    if (record === undefined) return badInput(res, '请求体必须是 JSON 对象。')
    const jobId = typeof record.jobId === 'string' ? record.jobId.trim() : ''
    if (jobId === '') return badInput(res, '缺少 jobId。')
    try {
      sendOk(res, operations.cancelJob(jobId))
    } catch (error) {
      sendFailure(res, error)
    }
    return undefined
  }

  return [
    { kind: 'exact', path: ROUTE_PATHS.projects, handler: handleProjects },
    { kind: 'exact', path: ROUTE_PATHS.project, handler: handleProject },
    { kind: 'exact', path: ROUTE_PATHS.run, handler: handleRun },
    { kind: 'exact', path: ROUTE_PATHS.state, handler: handleState },
    { kind: 'exact', path: ROUTE_PATHS.cancel, handler: handleCancel },
  ]
}
