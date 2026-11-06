/**
 * dsh-vibe-studio — client Model：纳管表单（R-10）
 *
 * 纳管 = 把「已存在但没有 manifest」的目录接进来：补齐缺失文件、写 manifest，零覆盖。
 * 这里只做两件事：表单必填判定（只判有没有填）、把表单整理成 host 的 apply 入参；
 * `GET /project?path=` 的只读详情归一化在 model/project-detail.js（详情页与纳管预览共用）。
 *
 * **不校验路径形态、不判断目录里有什么**：目录是否存在、是不是目录、目录名能否当 id、
 * 模板是否可用、哪些文件要补，全部由 host 引擎判定（INV-1）；面板只展示结论。
 */

/** 纳管表单初始值（path 可由候选列表点选，也可手填绝对路径）。 */
function emptyAdoptForm() {
  return { path: '', displayName: '', template: '', skills: [], mergeManifest: false }
}

function normalizeAdoptForm(raw) {
  const record = asRecord(raw) ?? {}
  return {
    path: asString(record.path).trim(),
    displayName: asString(record.displayName).trim(),
    template: asString(record.template).trim(),
    skills: Array.isArray(record.skills) ? record.skills.filter((item) => typeof item === 'string' && item.trim() !== '') : [],
    mergeManifest: record.mergeManifest === true,
  }
}

/**
 * 必填项校验（只判有没有填；路径是否合法 / 目录是否存在交给引擎）。
 * @param {unknown} form
 * @returns {{ field: string, message: string }[]}
 */
function adoptIssuesOf(form) {
  const value = normalizeAdoptForm(form)
  if (value.path === '') {
    return [{ field: 'path', message: '请从候选列表选择目录，或填写目标目录的绝对路径。' }]
  }
  return []
}

/**
 * 覆盖白名单归一化（R-31）：只要非空字符串 rel，去重；非数组 / 空数组合法地表示「不覆盖」。
 * @param {unknown} value
 * @returns {string[]}
 */
function normalizeOverwriteList(value) {
  const out = []
  for (const item of Array.isArray(value) ? value : []) {
    if (typeof item !== 'string') continue
    const rel = item.trim()
    if (rel === '' || out.includes(rel)) continue
    out.push(rel)
  }
  return out
}

/**
 * 表单 + 已确认的差异计划 → apply 入参（带同一份摘要与 createdAt，INV-5）。
 * 显示名称只在「目标目录没有 manifest」时有意义（host 用它写新 manifest）；
 * 已纳管的目录以 manifest 为准，host 会忽略它。
 * `overwrite`（R-31）是用户在预览里勾选的冲突 rel 白名单；为空时不带这个字段（默认零覆盖）。
 * @param {unknown} form
 * @param {{ digest?: string, createdAt?: string } | null} plan
 * @param {unknown} [overwrite]
 */
function adoptApplyInputOf(form, plan, overwrite) {
  const value = normalizeAdoptForm(form)
  const input = { path: value.path }
  if (value.displayName !== '') input.displayName = value.displayName
  // 目标目录已有 manifest 时 host 以 manifest 的模板为准；这里只在用户显式选择时传。
  if (value.template !== '') input.template = value.template
  if (value.skills.length > 0) input.skills = value.skills
  if (value.mergeManifest === true) input.mergeManifest = true
  const overwriteList = normalizeOverwriteList(overwrite)
  if (overwriteList.length > 0) input.overwrite = overwriteList
  input.planDigest = plan !== null && plan !== undefined ? asString(plan.digest) : ''
  input.createdAt = plan !== null && plan !== undefined ? asString(plan.createdAt) : ''
  return input
}
