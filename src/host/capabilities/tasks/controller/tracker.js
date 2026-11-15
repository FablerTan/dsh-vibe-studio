/**
 * dsh-vibe-studio — 派单跟踪表（host Controller 层，R-26）
 *
 * 只记「本插件派出去、还没结算」的会话；用户自己开的会话不进这里（不占并发额度）。
 * 纯内存：重启后由调度器用 sessionController.list() 对账重建（提案 0020 §5.1 / §7）。
 */

/**
 * @returns {{ register: Function, get: Function, byTask: Function, byProject: Function, list: Function, count: Function, settle: Function, clear: Function }}
 */
export function createDispatchTracker() {
  /** @type {Map<string, { sessionId: string, taskId: string, projectPath: string, startedAt: string, sawRunning: boolean, settled: boolean }>} */
  const entries = new Map()

  function register(info) {
    const record = info !== null && typeof info === 'object' ? info : {}
    const sessionId = typeof record.sessionId === 'string' ? record.sessionId : ''
    if (sessionId === '') return null
    const entry = {
      sessionId,
      taskId: typeof record.taskId === 'string' ? record.taskId : '',
      projectPath: typeof record.projectPath === 'string' ? record.projectPath : '',
      startedAt: typeof record.startedAt === 'string' ? record.startedAt : '',
      sawRunning: record.sawRunning === true,
      settled: false,
    }
    entries.set(sessionId, entry)
    return entry
  }

  function get(sessionId) {
    return entries.get(sessionId)
  }

  function byTask(taskId) {
    for (const entry of entries.values()) {
      if (entry.taskId === taskId) return entry
    }
    return undefined
  }

  function byProject(projectPath) {
    if (typeof projectPath !== 'string' || projectPath === '') return undefined
    for (const entry of entries.values()) {
      if (entry.projectPath === projectPath) return entry
    }
    return undefined
  }

  function countByProject(projectPath) {
    if (typeof projectPath !== 'string' || projectPath === '') return 0
    let count = 0
    for (const entry of entries.values()) {
      if (entry.projectPath === projectPath) count += 1
    }
    return count
  }

  function list() {
    return [...entries.values()]
  }

  function count() {
    return entries.size
  }

  function settle(sessionId) {
    const entry = entries.get(sessionId)
    if (entry !== undefined) entry.settled = true
    entries.delete(sessionId)
  }

  function clear() {
    entries.clear()
  }

  return { register, get, byTask, byProject, countByProject, list, count, settle, clear }
}
