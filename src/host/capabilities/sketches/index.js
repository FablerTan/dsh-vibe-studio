/**
 * dsh-vibe-studio — sketches 能力（host 侧纵切模块，R-59 / 提案 0055 路径 A）
 *
 * 第三个能力：只向 kernel 注册一份描述符（5 条 canonical 路由，无旧 URL alias）：
 *   list             GET  /sketches                              页面清单（只读）
 *   item             GET  /sketches/item                         单页 HTML + 旁注 + 尺寸 + 可引用技能（只读；R-77 / R-101 增量）
 *   saveAnnotations  POST /sketches/operations/annotations/save  保存旁注（用户点击才写）
 *   saveSize         POST /sketches/operations/pages/size         保存 / 清除页面尺寸（R-101，用户点击才写）
 *   deletePage       POST /sketches/operations/pages/delete      删除页面（R-76：HTML + 旁注 / notes / size，带 htmlDigest）
 *
 * 纪律：
 *  - host 只存不解释语义（元素树 / 规范问题 / 悬空判定在 client 的 model/ui-html.js），
 *    这里只做 envelope、体积 / 条数上限与路径安全（INV-1 / INV-2）。
 *  - 写面是 INV-5 的收窄例外：保存旁注（`.annotations.json`）、保存尺寸（`.size.json`，R-101 / D90）
 *    与删除页面（`.html` + 旁注 / notes / size，R-76 / D58）；其余时刻 `.html` / `index.json` / notes 永不写，读面零写入。
 *  - 能力之间零 import；跨能力只经 kernel。单个能力构造失败只 warn（组合根兜住，INV-3）。
 */
import { registerErrorStatus } from '../../kernel/http.js'
import { createHandlers } from './controller/handlers.js'
import { createOperations } from './controller/operations.js'

export const CAPABILITY_ID = 'sketches'

/**
 * 本能力的「错误码 → HTTP 状态码」表（R-54 / 提案 0050）：词表随能力走，kernel 只合并与兜底。
 */
export const SKETCH_ERROR_STATUS = {
  SKETCH_INVALID: 400,
  SKETCH_TOO_LARGE: 400,
  SKETCH_STALE: 409,
  SKETCH_ANNOTATIONS_STALE: 409,
  SKETCH_SIZE_STALE: 409,
}

/**
 * @param {{
 *   projectRootOf?: (projectPath: unknown) => Promise<string>,
 *   readSkills?: (projectRoot: string) => Promise<{ skills?: Array<Record<string, string>> }>,
 * }} [deps]
 *   projectRootOf：projectPath → 项目根的可替换解析器（默认 = model 的绝对路径 / 存在 / 是目录校验）。
 *   readSkills：项目技能读面（R-77；组合根从 projects 能力注入，本能力不 import 其它能力）。
 */
export function createSketchesCapability(deps) {
  const record = deps !== null && typeof deps === 'object' ? deps : {}
  registerErrorStatus(SKETCH_ERROR_STATUS)
  const operations = createOperations(record)
  const handlers = createHandlers({ operations })

  return {
    operations,
    handlers,
    descriptor: {
      id: CAPABILITY_ID,
      label: '界面示意图',
      version: 5,
      requires: ['webServer'],
      routes: [
        { id: 'list', method: 'GET', path: '', handler: handlers.list },
        { id: 'item', method: 'GET', path: '/item', handler: handlers.item },
        { id: 'saveAnnotations', method: 'POST', path: '/operations/annotations/save', handler: handlers.saveAnnotations },
        { id: 'saveSize', method: 'POST', path: '/operations/pages/size', handler: handlers.saveSize },
        { id: 'deletePage', method: 'POST', path: '/operations/pages/delete', handler: handlers.deletePage },
      ],
      aliases: [],
    },
  }
}
