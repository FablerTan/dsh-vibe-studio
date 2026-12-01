/**
 * dsh-vibe-studio — sketches 能力的 operation 层（host Controller 层，R-59 / 提案 0055）
 *
 * 面板路由与将来的 `sketch_*` agent 工具**共用这一层**（INV-7）：入参形状、路径解析、
 * 错误码与结果信封只有一份；这里只做编排，存储语义在 ../model/sketch.js（常量 / 格式归一）、
 * ../model/sketch-read.js（只读解析）与 ../model/sketch-write.js（用户点击后才写）。
 *
 * 每个 operation = `(input) => Promise<value>`：
 *   list             { projectPath }
 *   item             { projectPath, id }
 *   saveAnnotations  { projectPath, id, annotations, baseHtmlDigest, baseAnnotationsDigest }
 *   saveSize         { projectPath, id, size, baseSizeDigest }（R-101：写 / 删同名 size.json）
 *   deletePage       { projectPath, id, htmlDigest }（R-76：删 HTML + 同名旁注 / notes / size）
 *
 * 依赖注入：`projectRootOf(projectPath)` 负责 projectPath → 项目根（默认 = model 的
 * assertProjectRoot）；探针或后续工具可替换它，能力内部不硬编码。
 * `readSkills(projectRoot)` 由组合根注入（R-77 / v0.64.0）：返回这个项目可引用的技能清单，
 * 随 `item` 一起返回 `skills` / `skillsError`，**不新增路由**（D16 / D20 / D30 的读面增量口径）；
 * 缺注入 / 读失败都只降级成空清单（INV-3），不影响页面读取。
 */
import { asRecord } from '../../../kernel/http.js'
import { assertPageId, assertProjectRoot } from '../model/sketch.js'
import { listPages, readPage } from '../model/sketch-read.js'
import {
  deletePage as deletePageInStore,
  saveAnnotations as saveAnnotationsInStore,
  saveSize as saveSizeInStore,
} from '../model/sketch-write.js'

/**
 * @param {{
 *   projectRootOf?: (projectPath: unknown) => Promise<string>,
 *   readSkills?: (projectRoot: string) => Promise<{ skills?: Array<Record<string, string>> }>,
 * }} [options]
 */
export function createOperations(options) {
  const record = options !== null && typeof options === 'object' ? options : {}
  const projectRootOf = typeof record.projectRootOf === 'function' ? record.projectRootOf : assertProjectRoot
  // R-77：项目技能读面（组合根注入，projects 能力不 import）。缺注入 = `/` 检索为空，页面照读。
  const readSkills = typeof record.readSkills === 'function' ? record.readSkills : null

  /**
   * 这个项目可引用的技能（只读、零写入）。读面失败只给 `skillsError`：技能检索坏了不该让页面打不开。
   * @param {string} projectRoot
   * @returns {Promise<{ skills: Array<Record<string, string>>, skillsError: string }>}
   */
  async function skillsOf(projectRoot) {
    if (readSkills === null) {
      return { skills: [], skillsError: '技能读面不可用（本部署缺 projects 能力）：`/` 只能检索页面。' }
    }
    try {
      const value = await readSkills(projectRoot)
      const list = Array.isArray(value?.skills) ? value.skills : []
      return { skills: list, skillsError: '' }
    } catch {
      return { skills: [], skillsError: '技能清单读取失败：`/` 检索暂时不可用。' }
    }
  }

  /** 页面清单（只读、零写入）。 */
  async function list(input) {
    const request = asRecord(input) ?? {}
    const projectRoot = await projectRootOf(request.projectPath)
    return listPages(projectRoot)
  }

  /**
   * 单页（只读、零写入）：坏旁注只给 annotationsError；坏 HTML 仍返回文本 + invalid。
   * v0.64.0（R-77）起增量返回 `skills` / `skillsError`（标注编辑的 `/` 检索用；页面读取不受影响）。
   */
  async function item(input) {
    const request = asRecord(input) ?? {}
    const projectRoot = await projectRootOf(request.projectPath)
    const id = assertPageId(request.id)
    const page = await readPage(projectRoot, id)
    return { ...page, ...(await skillsOf(projectRoot)) }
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

  /** 保存 / 清除页面尺寸（写面，仅用户点应用 / 恢复默认后调用；带 baseSizeDigest 校验）。 */
  async function saveSize(input) {
    const request = asRecord(input) ?? {}
    const projectRoot = await projectRootOf(request.projectPath)
    const id = assertPageId(request.id)
    return saveSizeInStore(projectRoot, id, request.size, request.baseSizeDigest)
  }

  /** 删除页面（写面，仅用户两次点击后调用；带 htmlDigest 乐观并发校验）。 */
  async function deletePage(input) {
    const request = asRecord(input) ?? {}
    const projectRoot = await projectRootOf(request.projectPath)
    const id = assertPageId(request.id)
    return deletePageInStore(projectRoot, id, request.htmlDigest)
  }

  return { list, item, saveAnnotations, saveSize, deletePage }
}
