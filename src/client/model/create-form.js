/**
 * dsh-vibe-studio — client Model：创建表单
 *
 * 这里只判「有没有填」（表单必填项），**不校验格式**：id 是否合法、路径是否存在 / 是否越界、
 * 目标目录是否已存在，全部由 host 引擎判定并返回稳定错误码（INV-1 / INV-7）。
 * 面板只负责把用户输入整理成 host 的 plan / apply 入参。
 */

/** 创建表单的初始值。 */
function emptyCreateForm() {
  return { id: '', displayName: '', parent: '', template: '', skills: [], git: true }
}

function normalizeCreateForm(raw) {
  const record = asRecord(raw) ?? {}
  return {
    id: asString(record.id).trim(),
    displayName: asString(record.displayName).trim(),
    parent: asString(record.parent).trim(),
    template: asString(record.template).trim(),
    skills: Array.isArray(record.skills) ? record.skills.filter((item) => typeof item === 'string' && item.trim() !== '') : [],
    git: record.git !== false,
  }
}

/**
 * 必填项校验（只判有没有填，格式交给引擎）。
 * @param {unknown} form
 * @param {string} configuredParent profile 里配置的父目录（空串 = 没配）
 * @returns {{ field: string, message: string }[]}
 */
function formIssuesOf(form, configuredParent) {
  const value = normalizeCreateForm(form)
  const hasConfiguredParent = asString(configuredParent).trim() !== ''
  const issues = []
  if (value.id === '') {
    issues.push({ field: 'id', message: '请填写项目名称（目录名 = 包名 = 插件 id，规则由引擎校验）。' })
  }
  if (value.displayName === '') {
    issues.push({ field: 'displayName', message: '请填写显示名称（卡片与 manifest 展示用）。' })
  }
  if (value.parent === '' && !hasConfiguredParent) {
    issues.push({ field: 'parent', message: '请填写目标父目录（绝对路径），或在 profile 里配置 config.projectParent。' })
  }
  return issues
}

/** 表单 → plan 入参（parent 未填时不传，交给 host 用配置值）。 */
function planInputOf(form, configuredParent) {
  const value = normalizeCreateForm(form)
  const hasConfiguredParent = asString(configuredParent).trim() !== ''
  const input = { id: value.id, displayName: value.displayName, git: value.git }
  if (value.parent !== '' && (!hasConfiguredParent || value.parent !== asString(configuredParent))) {
    input.parent = value.parent
  }
  // 模板由面板下拉给；空串表示用引擎默认模板（dsh-plugin），不传字段。
  if (value.template !== '') input.template = value.template
  if (value.skills.length > 0) input.skills = value.skills
  return input
}

/** 表单 + 已确认的计划 → apply 入参（带摘要与 createdAt，INV-5 的确认同一份计划）。 */
function applyInputOf(form, plan, configuredParent) {
  const input = planInputOf(form, configuredParent)
  input.planDigest = plan !== null && plan !== undefined ? asString(plan.digest) : ''
  input.createdAt = plan !== null && plan !== undefined ? asString(plan.createdAt) : ''
  return input
}
