/**
 * dsh-vibe-studio — sketches 能力的 operation 层（host Controller 层，R-59 / 提案 0055）
 *
 * 面板路由与将来的 `sketch_*` agent 工具**共用这一层**（INV-7）：入参形状、路径解析、
 * 错误码与结果信封只有一份；这里只做编排，存储语义全在 ../model/sketch.js。
 *
 * 每个 operation = `(input) => Promise<value>`：
 *   list             { projectPath }
 *   item             { projectPath, id }
 *   saveAnnotations  { projectPath, id, annotations, baseHtmlDigest, baseAnnotationsDigest }
 *   deletePage       { projectPath, id, htmlDigest }（R-76：删 HTML + 同名旁注）
 *
 * 依赖注入：`projectRootOf(projectPath)` 负责 projectPath → 项目根（默认 = model 的
 * assertProjectRoot）；探针或后续工具可替换它，能力内部不硬编码。
 */
import { asRecord } from '../../../kernel/http.js'
import {
  assertPageId,
  assertProjectRoot,
  deletePage as deletePageInStore,
  listPages,
  readPage,
  saveAnnotations as saveAnnotationsInStore,
} from '../model/sketch.js'

/**
 * @param {{ projectRootOf?: (projectPath: unknown) => Promise<string> }} [options]
 */
export function createOperations(options) {
  const record = options !== null && typeof options === 'object' ? options : {}
  const projectRootOf = typeof record.projectRootOf === 'function' ? record.projectRootOf : assertProjectRoot

  /** 页面清单（只读、零写入）。 */
  async function list(input) {
    const request = asRecord(input) ?? {}
    const projectRoot = await projectRootOf(request.projectPath)
    return listPages(projectRoot)
  }

  /** 单页（只读、零写入）：坏旁注只给 annotationsError；坏 HTML 仍返回文本 + invalid。 */
  async function item(input) {
    const request = asRecord(input) ?? {}
    const projectRoot = await projectRootOf(request.projectPath)
    const id = assertPageId(request.id)
    return readPage(projectRoot, id)
  }

  /** 保存旁注（写面，仅用户点击保存后调用；`.html` 永不写）。 */
  async function saveAnnotations(input) {
    const request = asRecord(input) ?? {}
    const projectRoot = await projectRootOf(request.projectPath)
    const id = assertPageId(request.id)
    return saveAnnotationsInStore(
      projectRoot,
      id,
      request.annotations,
      request.baseHtmlDigest,
      request.baseAnnotationsDigest,
    )
  }

  /** 删除页面（写面，仅用户两次点击后调用；带 htmlDigest 乐观并发校验）。 */
  async function deletePage(input) {
    const request = asRecord(input) ?? {}
    const projectRoot = await projectRootOf(request.projectPath)
    const id = assertPageId(request.id)
    return deletePageInStore(projectRoot, id, request.htmlDigest)
  }

  return { list, item, saveAnnotations, deletePage }
}
