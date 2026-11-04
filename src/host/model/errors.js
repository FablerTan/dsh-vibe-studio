/**
 * dsh-vibe-studio — 领域错误（host Model 层）
 *
 * 引擎里可预期的失败一律抛带 code 的 Error；Controller 层按 code 映射 HTTP 状态、
 * 任务层按 code 落进任务 error。message 面向用户、可自纠，**不含宿主路径**。
 */

/**
 * @param {string} code 稳定错误码（INVALID_INPUT / TARGET_EXISTS / ...）
 * @param {string} message 面向用户的中文文案
 */
export function modelError(code, message) {
  const error = new Error(message)
  error.code = code
  return error
}
