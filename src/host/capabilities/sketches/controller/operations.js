/**
 * dsh-vibe-studio — sketches 能力的 operation 层（host Controller 层，R-37 / 提案 0037 A2）
 *
 * 面板路由与将来的 `sketch_*` agent 工具**共用这一层**（INV-7）：入参形状、路径解析、
 * 错误码与结果信封只有一份；这里只做编排，存储语义全在 ../model/sketch.js。
 *
 * 每个 operation = `(input) => Promise<value>`，input 形状与 HTTP 层解耦：
 *   list  { projectPath }
 *   item  { projectPath, id }
 *   save  { projectPath, id, document, baseDigest }
 *
 * 依赖注入：`projectRootOf(projectPath)` 负责 projectPath → 项目根（默认 = model 的
 * assertProjectRoot：绝对路径 / 存在 / 是目录）；探针或后续工具可替换它，能力内部不硬编码。
 */
import { asRecord } from '../../../kernel/http.js'
import {
  assertProjectRoot,
  assertSketchId,
  listSketches,
  readSketch,
  saveSketch,
} from '../model/sketch.js'

/**
 * @param {{ projectRootOf?: (projectPath: unknown) => Promise<string> }} [options]
 */
export function createOperations(options) {
  const record = options !== null && typeof options === 'object' ? options : {}
  const projectRootOf = typeof record.projectRootOf === 'function' ? record.projectRootOf : assertProjectRoot

  /**
   * 草图清单（只读、零写入）。
   * @param {{ projectPath?: unknown }} input
   */
  async function list(input) {
    const request = asRecord(input) ?? {}
    const projectRoot = await projectRootOf(request.projectPath)
    return listSketches(projectRoot)
  }

  /**
   * 单条草图（只读、零写入）：坏 JSON 仍 200，返回 document=null + invalid。
   * @param {{ projectPath?: unknown, id?: unknown }} input
   */
  async function item(input) {
    const request = asRecord(input) ?? {}
    const projectRoot = await projectRootOf(request.projectPath)
    const id = assertSketchId(request.id)
    return readSketch(projectRoot, id)
  }

  /**
   * 保存（写面，仅用户点击保存后调用）。
   * @param {{ projectPath?: unknown, id?: unknown, document?: unknown, baseDigest?: unknown }} input
   */
  async function save(input) {
    const request = asRecord(input) ?? {}
    const projectRoot = await projectRootOf(request.projectPath)
    const id = assertSketchId(request.id)
    return saveSketch(projectRoot, id, request.document, request.baseDigest)
  }

  return { list, item, save }
}
