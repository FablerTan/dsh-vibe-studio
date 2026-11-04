/**
 * dsh-vibe-studio — client Model：会话交接（R-11）
 *
 * 只做「状态归一 + 文案」：host 的 state.handover 是增量字段，旧 host 不发就不显示；
 * 不碰 React / 网络 / 宿主服务（打开会话由装配层注入的 openSession 负责）。
 */

/** 归一 host 的 handover（缺失 / 坏形状一律 null，旧 host 不因此报错）。 */
function normalizeHandover(payload) {
  const record = asRecord(payload)
  if (record === undefined) return null
  const delivered = record.delivered === true
  const outcome = asString(record.outcome) === 'failed' ? 'failed' : 'done'
  const code = asString(record.code)
  return {
    delivered,
    sessionId: asString(record.sessionId),
    target: asString(record.target),
    outcome,
    code: delivered ? '' : (code === '' ? 'SESSION_UNAVAILABLE' : code),
    message: asString(record.message),
  }
}

/** 未交接的原因（成功交接时为空串）。 */
function handoverIssueOf(handover) {
  if (handover === null || handover === undefined || handover.delivered === true) return ''
  return handover.message === ''
    ? '宿主没有完成会话交接（' + handover.code + '）。'
    : handover.message
}

/** 交接会话 id（未交接 / 缺 id 时为空串）。 */
function handoverSessionOf(handover) {
  if (handover === null || handover === undefined || handover.delivered !== true) return ''
  return asString(handover.sessionId)
}

/** 调用装配层注入的 openSession；返回是否真的打开了（缺服务 / 抛错都按 false 处理）。 */
function openHandoverOf(openSession, sessionId) {
  if (typeof openSession !== 'function') return false
  const id = asString(sessionId)
  if (id === '') return false
  try {
    return openSession(id) === true
  } catch {
    return false
  }
}
