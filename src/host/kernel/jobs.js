/**
 * dsh-vibe-studio — 任务命名空间（host kernel）
 *
 * jobId = <capabilityId>:<action>-<uuid>（如 projects:plan-3f2a...）：能力可归属、日志一眼可辨，
 * 对客户端仍是不透明字符串。任务表本身（并发 / 取消 / 日志上限）仍由 kernel/job-table 提供，语义不变（D7 / INV-6）。
 */
import { randomUUID } from 'node:crypto'
import { createJobTable } from './job-table.js'

/**
 * @param {{ capabilityId: string, options?: { maxLines?: number, maxBytes?: number } }} input
 */
export function createJobRunner(input) {
  const record = input !== null && typeof input === 'object' ? input : {}
  const capabilityId = typeof record.capabilityId === 'string' && record.capabilityId !== '' ? record.capabilityId : 'job'
  const table = createJobTable(record.options)

  return {
    /** 起任务：注入带能力前缀的 jobId，其余透传。 */
    start(spec) {
      const request = spec !== null && typeof spec === 'object' ? spec : {}
      const action = typeof request.action === 'string' && request.action !== '' ? request.action : 'job'
      return table.start({ ...request, id: capabilityId + ':' + action + '-' + randomUUID() })
    },
    state: (id, since) => table.state(id, since),
    cancel: (id) => table.cancel(id),
    dispose: () => table.dispose(),
    get table() {
      return table
    },
  }
}
