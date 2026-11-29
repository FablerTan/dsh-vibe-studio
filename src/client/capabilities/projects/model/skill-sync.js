/**
 * dsh-vibe-studio — client Model：技能副本写动作（0090 / R-91）
 *
 * 只发一条请求：`POST /projects/operations/skills`（`{ path, action, id?, digest?, force? }`），
 * 返回 host 刷新后的整份技能状态（与 `GET /projects/item` 的 `skillsState` 同形状）。
 * 具体能做什么、怎么校验都在 host operation 层（INV-1 / INV-7）。
 * R-107 / M2：`migrate-plan` / `migrate-links` 两个动作走同一条路由；`force` 只对「覆盖有定制的副本」有意义。
 */

/** @param {{ path?: string, action?: string, id?: string, digest?: string, force?: boolean, fetchImpl?: Function, signal?: AbortSignal }} [options] */
async function syncProjectSkill(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const path = asString(settings.path).trim()
  const action = asString(settings.action).trim()
  if (path === '') throw apiErrorOf('缺少项目路径，无法操作技能。', 'INVALID_INPUT')
  if (action === '') throw apiErrorOf('缺少技能动作。', 'INVALID_INPUT')
  const payload = { path, action }
  const id = asString(settings.id).trim()
  if (id !== '') payload.id = id
  const digest = asString(settings.digest).trim()
  if (digest !== '') payload.digest = digest
  if (settings.force === true) payload.force = true
  const value = await requestEnvelope(PROJECTS_PATHS.skills, {
    method: 'POST',
    body: payload,
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '技能操作失败。',
  })
  const state = normalizeSkillsState(value)
  if (state === null) throw apiErrorOf('宿主没有返回技能状态；请刷新后重试。', 'INVALID_RESPONSE')
  return state
}
