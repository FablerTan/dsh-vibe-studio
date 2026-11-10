/**
 * dsh-vibe-studio — sketches 能力（host 侧纵切模块，R-37 / 提案 0037 A2）
 *
 * 第三个能力：只向 kernel 注册一份描述符（3 条 canonical 路由，无旧 URL alias）：
 *   list  GET  /sketches                  草图清单（只读）
 *   item  GET  /sketches/item             单条草图（只读；坏 JSON 仍 200 + invalid）
 *   save  POST /sketches/operations/save  保存（用户点保存才写项目内 .vibe-studio/sketch/**）
 *
 * 纪律：
 *  - host 只存不解释 ui-sketch 文档语义（role / 布局 / 动作 / 数据契约在 client 的
 *    model/sketch-contract.js），这里只做 envelope、体积 / 元素数上限与路径安全（INV-1 / INV-2）。
 *  - 写面是 INV-5 的新例外：仅 `.vibe-studio/sketch/**`、仅用户点击保存时；读面零写入。
 *  - 能力之间零 import；跨能力只经 kernel。单个能力构造失败只 warn（组合根兜住，INV-3）。
 */
import { createHandlers } from './controller/handlers.js'
import { createOperations } from './controller/operations.js'

export const CAPABILITY_ID = 'sketches'

/**
 * @param {{ projectRootOf?: (projectPath: unknown) => Promise<string> }} [deps]
 *   projectRootOf：projectPath → 项目根的可替换解析器（默认 = model 的绝对路径 / 存在 / 是目录校验）。
 */
export function createSketchesCapability(deps) {
  const record = deps !== null && typeof deps === 'object' ? deps : {}
  const operations = createOperations(record)
  const handlers = createHandlers({ operations })

  return {
    operations,
    handlers,
    descriptor: {
      id: CAPABILITY_ID,
      label: '界面示意图',
      version: 1,
      requires: ['webServer'],
      routes: [
        { id: 'list', method: 'GET', path: '', handler: handlers.list },
        { id: 'item', method: 'GET', path: '/item', handler: handlers.item },
        { id: 'save', method: 'POST', path: '/operations/save', handler: handlers.save },
      ],
      aliases: [],
    },
  }
}
