/**
 * dsh-vibe-studio — client Model：技能副本状态文案 / 动作（0090 / R-91）
 *
 * 只做「状态 → 徽章 / 版本说明 / 可用动作」的映射；状态本身由 host 判定（INV-1），
 * 视图与探针共用这一份口径，不在渲染里再写一遍 switch。
 */

/** 状态 → 徽章文案与 tone。 */
function skillStatusMetaOf(status) {
  switch (status) {
    case 'synced': return { label: '已同步', tone: 'ok' }
    case 'outdated': return { label: '可更新', tone: 'warn' }
    case 'modified': return { label: '已定制', tone: 'ok' }
    case 'foreign': return { label: '外来副本', tone: 'warn' }
    case 'unverified': return { label: '版本未确认', tone: 'warn' }
    case 'custom': return { label: '项目自有', tone: 'muted' }
    default: return { label: '未安装', tone: 'muted' }
  }
}

/** 版本说明：副本版本（基础库版本不同时并列展示）。 */
function skillVersionTextOf(entry) {
  const version = asString(entry !== null && typeof entry === 'object' ? entry.version : '')
  const base = asString(entry !== null && typeof entry === 'object' ? entry.baseVersion : '')
  if (version === '') return base === '' ? '—' : '未安装（基础库 ' + base + '）'
  return base === '' || version === base ? version : version + '（基础库 ' + base + '）'
}

/** 一条技能可用的动作；confirm = 二次确认（覆盖 / 删除）。 */
function skillActionsOf(entry) {
  const status = asString(entry !== null && typeof entry === 'object' ? entry.status : '')
  const actions = []
  if (status === 'missing') actions.push({ action: 'install', label: '安装', tone: 'primary' })
  if (status === 'outdated') actions.push({ action: 'update', label: '更新', tone: 'primary' })
  if (status === 'modified' || status === 'foreign' || status === 'unverified') {
    actions.push({ action: 'reset', label: '重置为插件版本', tone: 'secondary', confirm: true })
  }
  if (status === 'synced' || status === 'outdated' || status === 'foreign' || status === 'unverified') {
    actions.push({ action: 'mark', label: '标记为定制', tone: 'secondary' })
  }
  if (status !== 'missing') actions.push({ action: 'delete', label: '删除', tone: 'secondary', confirm: true })
  return actions
}

/** 动作 → 成功提示（视图只用一份文案）。 */
function skillActionNoticeOf(action, id) {
  const name = asString(id)
  if (action === 'install') return '已安装 ' + name + '：副本已写入 .agents/skills，后续会话可见。'
  if (action === 'install-defaults') return '已补齐模板默认技能：新会话按副本加载。'
  if (action === 'update') return '已更新 ' + name + ' 到基础库当前版本。'
  if (action === 'reset') return '已重置 ' + name + '：项目定制被基础库版本覆盖。'
  if (action === 'mark') return '已标记 ' + name + ' 为本项目定制：后续「更新」不会覆盖它。'
  if (action === 'delete') return '已删除 ' + name + ' 的副本：之后会话不再加载该技能。'
  return '技能状态已刷新。'
}