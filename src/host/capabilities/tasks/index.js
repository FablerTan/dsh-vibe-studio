/**
 * dsh-vibe-studio — tasks 能力（host 侧纵切模块，R-22 / v0.16.0）
 *
 * 第二个能力：只向 kernel 注册一份描述符（7 条 canonical 路由，无旧 URL alias）。
 * controller / model 全在本目录内；跨能力只经 kernel（本能力不 import projects）。
 *
 * 依赖由组合根显式注入（描述符字段不扩，提案 0017 §1）：
 *  - storage：kernel createStoragePaths，任务库落在 <DSH_HOME>/storages/dsh-vibe-studio/tasks/；
 *  - now：可选时钟注入（探针 / 测试用），默认 new Date().toISOString()。
 * 缺 storage 时降级为自建一份默认路径（不 crash boot）；存储异常在 operation 层收敛为错误信封。
 */
import { createStoragePaths } from '../../kernel/store.js'
import { createHandlers } from './controller/handlers.js'
import { createOperations } from './controller/operations.js'

export const CAPABILITY_ID = 'tasks'

/** 缺 storage 时的兜底（正常组合根总会传入；这里只保证能力构造不抛到 boot）。 */
function fallbackStorage() {
  return createStoragePaths({ pluginName: 'dsh-vibe-studio' })
}

/**
 * @param {{ storage?: any, now?: () => string | Date }} [deps]
 */
export function createTasksCapability(deps) {
  const record = deps !== null && typeof deps === 'object' ? deps : {}
  const storage = record.storage !== undefined && record.storage !== null ? record.storage : fallbackStorage()
  const operations = createOperations({ storage, now: record.now })
  const handlers = createHandlers({ operations })

  return {
    operations,
    handlers,
    descriptor: {
      id: CAPABILITY_ID,
      label: '任务',
      version: 1,
      requires: ['webServer'],
      routes: [
        { id: 'list', method: 'GET', path: '', handler: handlers.list },
        { id: 'item', method: 'GET', path: '/item', handler: handlers.item },
        { id: 'create', method: 'POST', path: '/operations/create', handler: handlers.create },
        { id: 'update', method: 'POST', path: '/operations/update', handler: handlers.update },
        { id: 'move', method: 'POST', path: '/operations/move', handler: handlers.move },
        { id: 'delete', method: 'POST', path: '/operations/delete', handler: handlers.remove },
        { id: 'restore', method: 'POST', path: '/operations/restore', handler: handlers.restore },
      ],
      aliases: [],
    },
  }
}
