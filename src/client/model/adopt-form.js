/**
 * dsh-vibe-studio — client Model：纳管表单与目标目录详情（R-10）
 *
 * 纳管 = 把「已存在但没有 manifest」的目录接进来：补齐缺失文件、写 manifest，零覆盖。
 * 这里只做三件事：表单必填判定（只判有没有填）、把表单整理成 host 的 apply 入参、
 * 归一化 `GET /project?path=` 的只读详情。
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
 * 表单 + 已确认的差异计划 → apply 入参（带同一份摘要与 createdAt，INV-5）。
 * 显示名称只在「目标目录没有 manifest」时有意义（host 用它写新 manifest）；
 * 已纳管的目录以 manifest 为准，host 会忽略它。
 * @param {unknown} form
 * @param {{ digest?: string, createdAt?: string } | null} plan
 */
function adoptApplyInputOf(form, plan) {
  const value = normalizeAdoptForm(form)
  const input = { path: value.path }
  if (value.displayName !== '') input.displayName = value.displayName
  // 目标目录已有 manifest 时 host 以 manifest 的模板为准；这里只在用户显式选择时传。
  if (value.template !== '') input.template = value.template
  if (value.skills.length > 0) input.skills = value.skills
  if (value.mergeManifest === true) input.mergeManifest = true
  input.planDigest = plan !== null && plan !== undefined ? asString(plan.digest) : ''
  input.createdAt = plan !== null && plan !== undefined ? asString(plan.createdAt) : ''
  return input
}

/**
 * 归一化 `GET /project?path=` 的详情：目录归属（是否已被管理）+ 差异计划 + 警告。
 * plan 为 null 表示 host 无法生成补齐计划（例如目录名不是合法 id / 模板缺失）。
 */
function normalizeProjectDetail(payload) {
  const record = asRecord(payload)
  if (record === undefined) return null
  const manifestRaw = asRecord(record.manifest)
  return {
    path: asString(record.path),
    dirName: asString(record.dirName),
    managed: record.managed === true,
    manifestError: asString(record.manifestError),
    manifest: manifestRaw === undefined
      ? null
      : {
        id: asString(manifestRaw.id),
        displayName: asString(manifestRaw.displayName),
        template: asString(manifestRaw.template),
      },
    plan: normalizePlan(record.plan),
    warning: asString(record.warning),
  }
}

/** 读目标目录详情与差异计划（只读；INV-5）。 */
async function fetchProjectDetail(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const path = asString(settings.path).trim()
  if (path === '') throw apiErrorOf('缺少目标目录路径，无法生成差异计划。', 'INVALID_INPUT')
  // 预览必须带上「模板 / 技能 / 是否合并 manifest」，否则预览与执行会算出不同摘要（PLAN_STALE）。
  const query = ['path=' + encodeURIComponent(path)]
  const template = asString(settings.template).trim()
  if (template !== '') query.push('template=' + encodeURIComponent(template))
  const skills = Array.isArray(settings.skills) ? settings.skills.filter((item) => typeof item === 'string' && item !== '') : []
  if (skills.length > 0) query.push('skills=' + encodeURIComponent(skills.join(',')))
  if (settings.mergeManifest === true) query.push('mergeManifest=1')
  const value = await requestEnvelope('/project?' + query.join('&'), {
    method: 'GET',
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '读取目标目录详情失败。',
  })
  const detail = normalizeProjectDetail(value)
  if (detail === null) throw apiErrorOf('host 没有返回目标目录详情；请重试。', 'INVALID_RESPONSE')
  return detail
}
