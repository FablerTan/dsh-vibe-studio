/**
 * dsh-vibe-studio — client Model：技能副本状态文案 / 动作（0090 / R-91）
 *
 * 只做「状态 → 徽章 / 版本说明 / 可用动作」的映射；状态本身由 host 判定（INV-1），
 * 视图与探针共用这一份口径，不在渲染里再写一遍 switch。
 */

/**
 * 状态 → 徽章文案与 tone。
 * R-107 / M2：链接 / 断链的条目先按**发放模式**说话（版本状态对链接是恒定「已同步」，没有信息量）。
 */
function skillStatusMetaOf(status, mode) {
  if (mode === 'linked') return { label: '链接', tone: 'ok' }
  if (mode === 'broken') return { label: '断链', tone: 'warn' }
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

/** 发放模式 → 标题徽章与一句话说明（设置页技能区块顶部）。 */
function skillModeMetaOf(mode) {
  switch (mode) {
    case 'link': return { label: '链接模式', tone: 'ok', hint: '内容跟中央库走：改一次，所有链接项目下次会话都看到。' }
    case 'mixed': return { label: '混合模式', tone: 'warn', hint: '部分技能是链接、部分是副本；可以一键把副本转成链接。' }
    case 'none': return { label: '还没装技能', tone: 'muted', hint: '技能页可以安装（默认链接）或补齐模板默认技能。' }
    default: return { label: '副本模式', tone: 'muted', hint: '副本随项目入库，只在本项目生效；可以一键转成链接。' }
  }
}

/** 版本说明：副本版本（基础库版本不同时并列展示）。 */
function skillVersionTextOf(entry) {
  const version = asString(entry !== null && typeof entry === 'object' ? entry.version : '')
  const base = asString(entry !== null && typeof entry === 'object' ? entry.baseVersion : '')
  if (version === '') return base === '' ? '—' : '未安装（基础库 ' + base + '）'
  return base === '' || version === base ? version : version + '（基础库 ' + base + '）'
}

/**
 * 一条技能可用的动作；confirm = 二次确认（覆盖 / 删除）。
 * 链接条目没有「更新 / 重置 / 标记定制」（内容就在中央库）：只留「移除链接」，
 * 其余管理动作在技能页（那里能改内容、看版本、恢复）。
 */
function skillActionsOf(entry) {
  const status = asString(entry !== null && typeof entry === 'object' ? entry.status : '')
  const mode = asString(entry !== null && typeof entry === 'object' ? entry.mode : '')
  if (mode === 'linked') return [{ action: 'delete', label: '移除链接', tone: 'secondary', confirm: true }]
  if (mode === 'broken') return [{ action: 'delete', label: '清掉断链', tone: 'secondary', confirm: true }]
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
  if (action === 'delete') return '已移除 ' + name + '：本项目后续会话不再加载它（中央库内容不受影响）。'
  if (action === 'migrate-plan') return '迁移计划已生成：确认后再执行，不会自动改任何技能。'
  if (action === 'migrate-links') return '已把可迁移的副本转成链接。'
  return '技能状态已刷新。'
}

/**
 * 迁移计划 / 回执的一句话说明（R-107 / M2）：视图只渲染字符串，判定与计数都在 host。
 * @param {ReturnType<typeof normalizeSkillMigration>} migration
 */
function skillMigrationTextOf(migration) {
  const record = migration
  if (record === null || record === undefined || typeof record !== 'object') return ''
  const importable = Array.isArray(record.importable) ? record.importable : []
  const imported = Array.isArray(record.imported) ? record.imported : []
  const parts = []
  if (record.symlink.supported !== true) {
    parts.push('本机不支持符号链接（' + (record.symlink.code === '' ? 'UNKNOWN' : record.symlink.code) + '）：迁移已中止，技能继续按副本使用')
  }
  if (record.applied.length > 0) {
    const fallback = record.applied.filter((item) => item.fallback === true).length
    parts.push('已转 ' + String(record.applied.length) + ' 个为链接' + (fallback === 0 ? '' : '（其中 ' + String(fallback) + ' 个建链失败，已降级为副本）'))
  }
  if (imported.length > 0) parts.push('先从种子导入 ' + String(imported.length) + ' 个到中央库（' + imported.join('、') + '）')
  if (record.failed.length > 0) {
    parts.push('失败 ' + String(record.failed.length) + ' 个：' + record.failed.map((item) => item.id + '（' + item.code + '）').join('、'))
  }
  if (record.skipped.length > 0) {
    parts.push('跳过 ' + String(record.skipped.length) + ' 个有本项目定制的副本：' + record.skipped.join('、'))
  }
  if (record.orphan.length > 0) {
    parts.push('中央库与种子库都没有对应技能的副本 ' + String(record.orphan.length) + ' 个（' + record.orphan.join('、') + '）：转链接会丢内容，已跳过')
  }
  if (parts.length > 0) return parts.join('；') + '。'
  if (record.planned === 0 && record.customized.length === 0) return '没有需要迁移的副本：当前技能已是链接模式。'
  const tail = record.customized.length === 0
    ? '。'
    : '；另有 ' + String(record.customized.length) + ' 个有本项目定制，需确认覆盖（会先备份）。'
  const seedPart = importable.length === 0
    ? ''
    : '（其中 ' + String(importable.length) + ' 个先从种子导入：' + importable.join('、') + '）'
  return '计划：可安全转 ' + String(record.planned) + ' 个' + seedPart + tail
}
