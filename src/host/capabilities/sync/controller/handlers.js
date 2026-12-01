/**
 * dsh-vibe-studio — sync 能力 HTTP 处理器（host Controller 层，R-115）
 *
 * 只做四件事：取 query / 读 JSON 体（带体量上限）、调 operation、套统一信封、错误交给 kernel 的
 * `sendFailure`（状态码按能力自述码表）。业务判断一律在 operations（INV-7）。
 */
import { readJsonBody, requestUrl, sendError, sendFailure, sendOk, statusOfCode } from '../../../kernel/http.js'

/** 远端配置 / 选择信封的体量上限（选择数组可能上千条 rel）。 */
const BODY_MAX_BYTES = 4 * 1024 * 1024

function queryOf(req) {
  const url = requestUrl(req)
  const out = {}
  for (const [key, value] of url.searchParams) out[key] = value
  return out
}

function getHandler(operation) {
  return async function handleGet(req, res) {
    try {
      sendOk(res, await operation(queryOf(req)))
    } catch (error) {
      sendFailure(res, error)
    }
  }
}

function postHandler(operation) {
  return async function handlePost(req, res) {
    const body = await readJsonBody(req, BODY_MAX_BYTES)
    if (body.ok !== true) {
      sendError(res, statusOfCode(body.code), body.code, body.message)
      return
    }
    try {
      const input = body.value !== null && typeof body.value === 'object' && !Array.isArray(body.value) ? body.value : {}
      sendOk(res, await operation(input))
    } catch (error) {
      sendFailure(res, error)
    }
  }
}

/** @param {{ operations: Record<string, Function> }} deps */
export function createHandlers(deps) {
  const operations = deps !== null && typeof deps === 'object' ? deps.operations : {}
  return {
    state: getHandler(() => operations.state()),
    plan: getHandler(() => operations.plan()),
    remoteSave: postHandler((input) => operations.remoteSave(input)),
    remoteClear: postHandler(() => operations.remoteClear()),
    connect: postHandler(() => operations.connect()),
    apply: postHandler((input) => operations.apply(input)),
    // 与 projects 的 job 读面同一口径：`?job=<id>&since=<n>`。
    jobState: getHandler((query) => {
      const jobId = typeof query.job === 'string' ? query.job.trim() : ''
      if (jobId === '') throw Object.assign(new Error('缺少 job 参数。'), { code: 'INVALID_INPUT' })
      const since = Number.parseInt(query.since ?? '0', 10)
      return operations.jobState(jobId, Number.isFinite(since) && since > 0 ? since : 0)
    }),
    cancel: postHandler((input) => operations.cancelJob(input.jobId)),
  }
}
