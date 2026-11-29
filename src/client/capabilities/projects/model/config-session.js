/**
 * dsh-vibe-studio — client Model：配置会话（R-106 / 提案 0104）
 *
 * 只有一个写动作：把「启动配置会话」交给 host（INV-2 / INV-7），并把回执归一。
 * 目标目录与提示词都在 host 的资源声明里，client 不拼路径、不带 prompt（不复制第二份事实）。
 * 本文件不碰 React / DOM。
 */

/**
 * 启动配置会话。
 * @param {{ fetchImpl?: Function, signal?: AbortSignal }} [options]
 * @returns {Promise<{ sessionId: string, cwd: string, delivered: boolean }>}
 */
async function startConfigSession(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const value = await requestEnvelope(PROJECTS_PATHS.session, {
    method: 'POST',
    body: {},
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '启动配置会话失败。',
  })
  const record = asRecord(value) ?? {}
  const sessionId = asString(record.sessionId).trim()
  if (sessionId === '') throw apiErrorOf('配置会话启动后没有返回会话 id。', 'INVALID_RESPONSE')
  return {
    sessionId,
    cwd: asString(record.cwd),
    delivered: record.delivered === true,
  }
}
