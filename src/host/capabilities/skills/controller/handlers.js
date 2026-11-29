/**
 * dsh-vibe-studio — skills 能力 HTTP 处理器（host Controller 层，R-107 / 提案 0105）
 *
 * 只做四件事：取 query / 读 JSON 体（带体量上限）、调 operation、套统一信封、把错误交给 kernel 的
 * `sendFailure`（状态码按能力自述码表）。业务校验一律在 operations，本文件不判断语义。
 */
import { readJsonBody, requestUrl, sendError, sendFailure, sendOk, statusOfCode } from '../../../kernel/http.js'

/** 普通读写体量上限（1 MB）。 */
const BODY_MAX_BYTES = 1024 * 1024

/** 文件保存 / 恢复的上限：base64 后约 1.34 倍，留足 8 MB 单文件的余量。 */
const BODY_MAX_WRITE_BYTES = 12 * 1024 * 1024

function queryOf(req) {
  const url = requestUrl(req)
  const out = {}
  for (const [key, value] of url.searchParams) out[key] = value
  return out
}

/** GET：query 直接作为入参信封。 */
function getHandler(operation) {
  return async function handleGet(req, res) {
    try {
      sendOk(res, await operation(queryOf(req)))
    } catch (error) {
      sendFailure(res, error)
    }
  }
}

/** POST：读 JSON 体 → operation → 信封；坏 JSON / 超限给稳定错误码。 */
function postHandler(operation, maxBytes = BODY_MAX_BYTES) {
  return async function handlePost(req, res) {
    const body = await readJsonBody(req, maxBytes)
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

/**
 * @param {{ operations: Record<string, Function> }} deps
 */
export function createHandlers(deps) {
  const operations = deps !== null && typeof deps === 'object' ? deps.operations : {}
  return {
    list: getHandler(() => operations.libraryList()),
    item: getHandler((query) => operations.libraryItem(query)),
    file: getHandler((query) => operations.libraryFile(query)),
    version: getHandler((query) => operations.libraryVersion(query)),
    project: getHandler((query) => operations.projectView(query)),
    catalog: getHandler(() => operations.libraryCatalog()),
    create: postHandler((input) => operations.libraryCreate(input)),
    importSeed: postHandler((input) => operations.libraryImport(input)),
    save: postHandler((input) => operations.librarySave(input), BODY_MAX_WRITE_BYTES),
    mkdir: postHandler((input) => operations.libraryMkdir(input)),
    rename: postHandler((input) => operations.libraryRename(input)),
    delete: postHandler((input) => operations.libraryDelete(input)),
    assign: postHandler((input) => operations.libraryAssign(input)),
    restore: postHandler((input) => operations.libraryRestore(input), BODY_MAX_WRITE_BYTES),
    link: postHandler((input) => operations.projectInstall(input)),
    unlink: postHandler((input) => operations.projectRemove(input)),
    convert: postHandler((input) => operations.projectConvert(input)),
    migrate: postHandler((input) => operations.projectMigrate(input)),
  }
}
