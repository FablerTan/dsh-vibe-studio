/**
 * dsh-vibe-studio — client Model：项目详情（只读，R-12）
 *
 * 详情页的数据来自 host 既有的只读路由 `GET /project?path=`（与纳管预览同一条，D2 / D16 风格）：
 * 目录归属（managed）+ manifest + adopt 差异计划 + warning。**路由集合仍 5 条**，不新增端点。
 *
 * v0.19.0（R-28）起同一份详情还带项目工作台用的 `status` / `todos`（host 只读读面的增量字段）；
 * v0.23.0（R-29）起再带 `modules` / `modulesError`；v0.26.0（R-34）起再带 `mcp`（项目 MCP 分配）。
 * **白名单纪律**：本函数挑字段，新增的读面字段必须在这里挑出来，否则视图永远拿不到
 * （v0.23.3 修的正是漏挑 `modules` 导致工作台一直显示「功能图（未登记）」）。
 * 这里只做「归一化 + 展示口径」：manifest 是否可读、模板 / 技能 / git 字段怎么展示；
 * **不判断目录里有什么、哪些文件要补**——那是 host 引擎的结论（INV-1），面板只展示。
 */

/** manifest 里的字符串数组（坏条目跳过）。 */
function detailStringsOf(value) {
  return Array.isArray(value) ? value.filter((item) => typeof item === 'string' && item.trim() !== '') : []
}

/**
 * 详情页状态：以 manifest 是否可读为准（与主页卡片同一判定口径：host 说 managed 才算被管理，INV-10）。
 * 未知 / 空详情不猜语义，回落「未知」。
 */
function detailStateOf(detail) {
  if (detail === null || detail === undefined) return { label: '未知', tone: 'muted' }
  // manifest 坏了时 host 的 managed 也是 false，这里先判「有错误」再判「未纳管」，与主页卡片的「需修复」同口径。
  if (asString(detail.manifestError) !== '') return { label: '需修复', tone: 'warn' }
  if (detail.managed !== true) return { label: '未纳管', tone: 'muted' }
  return { label: '就绪', tone: 'ok' }
}

/** manifest → 详情页展示字段（缺字段给安全默认值，不猜业务语义）。 */
function normalizeDetailManifest(raw) {
  const record = asRecord(raw)
  if (record === undefined) return null
  const git = asRecord(record.git) ?? {}
  return {
    schema: typeof record.schema === 'number' ? record.schema : 0,
    id: asString(record.id),
    displayName: asString(record.displayName),
    template: asString(record.template),
    skills: detailStringsOf(record.skills),
    git: { enabled: git.enabled !== false, hooks: detailStringsOf(git.hooks) },
    createdAt: asString(record.createdAt),
  }
}

/** 技能状态枚举（host 判定；坏值按 unverified，不猜成「已同步」）。 */
const SKILL_STATUS_VALUES = ['missing', 'synced', 'outdated', 'modified', 'foreign', 'unverified', 'custom']

/** 发放模式枚举（R-107 / M2：host 技能库四态给的结论；坏值按副本）。 */
const SKILL_ENTRY_MODES = ['linked', 'copy', 'broken']

/** 单个技能条目归一化（0090 / R-91：版本 + 状态 + 摘要；M2 加发放模式）。 */
function normalizeSkillStateEntry(raw) {
  const record = asRecord(raw)
  if (record === undefined) return null
  const id = asString(record.id).trim()
  if (id === '') return null
  const status = asString(record.status)
  const mode = asString(record.mode)
  return {
    id,
    name: asString(record.name).trim() || id,
    description: asString(record.description),
    version: asString(record.version),
    baseVersion: asString(record.baseVersion),
    status: SKILL_STATUS_VALUES.includes(status) ? status : 'unverified',
    mode: SKILL_ENTRY_MODES.includes(mode) ? mode : 'copy',
    digest: asString(record.digest),
    installed: record.installed === true,
  }
}

/** 迁移回执归一化（R-107 / M2）：缺字段给安全默认值，视图不用判 null。 */
function normalizeSkillMigration(raw) {
  const record = asRecord(raw)
  if (record === undefined) return null
  const symlink = asRecord(record.symlink) ?? {}
  const idList = (value) => detailStringsOf(value)
  const applied = []
  for (const item of Array.isArray(record.applied) ? record.applied : []) {
    const entry = asRecord(item)
    if (entry === undefined) continue
    const id = asString(entry.id).trim()
    if (id === '') continue
    applied.push({ id, state: asString(entry.state) === 'linked' ? 'linked' : 'copy', fallback: entry.fallback === true })
  }
  const failed = []
  for (const item of Array.isArray(record.failed) ? record.failed : []) {
    const entry = asRecord(item)
    if (entry === undefined) continue
    const id = asString(entry.id).trim()
    if (id === '') continue
    failed.push({ id, code: asString(entry.code), message: asString(entry.message) })
  }
  return {
    path: asString(record.path),
    mode: asString(record.mode),
    applied,
    failed,
    imported: idList(record.imported),
    skipped: idList(record.skipped),
    candidates: idList(record.candidates),
    customized: idList(record.customized),
    broken: idList(record.broken),
    importable: idList(record.importable),
    orphan: idList(record.orphan),
    planned: typeof record.planned === 'number' ? record.planned : 0,
    needsForce: typeof record.needsForce === 'number' ? record.needsForce : 0,
    changed: record.changed === true,
    symlink: { supported: symlink.supported === true, code: asString(symlink.code), message: asString(symlink.message) },
  }
}

/**
 * 技能副本状态（0090 / R-91）：host 的 `skillsState` 是「基础库 ∪ 项目副本 + 版本状态 + 旧口径遗留」。
 * 缺字段 / 坏形状给 null（未知）——**不拿 manifest.skills 反推安装状态**：
 * 声明是创建时的记录，副本才是发放事实；视图只按 host 的结论决定提示与动作。
 * R-107 / M2：`mode` 不再是常量的副本口径，由技能库能力的四态给（link / copy / mixed / none）。
 */
function normalizeSkillsState(raw) {
  const record = asRecord(raw)
  if (record === undefined) return null
  const entries = []
  for (const item of Array.isArray(record.entries) ? record.entries : []) {
    const entry = normalizeSkillStateEntry(item)
    if (entry !== null) entries.push(entry)
  }
  const legacy = asRecord(record.legacy)
  const mode = asString(record.mode)
  const modes = ['link', 'copy', 'mixed', 'none']
  return {
    dir: asString(record.dir),
    mode: modes.includes(mode) ? mode : 'copy',
    linkError: asString(record.linkError),
    installed: detailStringsOf(record.installed),
    entries,
    defaults: detailStringsOf(record.defaults),
    migration: normalizeSkillMigration(record.migration),
    legacy: {
      links: legacy === undefined ? [] : detailStringsOf(legacy.links),
      copies: legacy === undefined ? [] : detailStringsOf(legacy.copies),
    },
    error: asString(record.error),
  }
}

/**
 * 归一化 `GET /project?path=` 的详情：目录归属（是否已被管理）+ manifest + 差异计划 + 警告。
 * plan 为 null 表示 host 无法生成补齐计划（例如目录在扫描目录之外 / 模板缺失）。
 */
function normalizeProjectDetail(payload) {
  const record = asRecord(payload)
  if (record === undefined) return null
  return {
    path: asString(record.path),
    dirName: asString(record.dirName),
    managed: record.managed === true,
    manifestError: asString(record.manifestError),
    manifest: normalizeDetailManifest(record.manifest),
    plan: normalizePlan(record.plan),
    warning: asString(record.warning),
    // 项目工作台（R-28）：状态库与待办是 host 读面的增量字段（不新增路由）。
    status: normalizeProjectStatus(record.status),
    statusError: asString(record.statusError),
    todos: normalizeProjectTodos(record.todos),
    todosError: asString(record.todosError),
    // 功能台账（R-29）：同样是增量字段；**必须在这里挑出来**，否则视图永远拿不到（v0.23.3 修）。
    modules: normalizeProjectModules(record.modules),
    modulesError: asString(record.modulesError),
    // 技能副本状态（v0.23.7）：同样是白名单字段——漏挑会让工作台退回「按 manifest 声明猜安装」的旧口径。
    skillsState: normalizeSkillsState(record.skillsState),
    // 项目 MCP 分配（R-34）：同样是增量字段；**必须在这里挑出来**，否则设置页的「MCP」区块永远显示不可用。
    mcp: normalizeProjectMcp(record.mcp),
  }
}

/** 读目标目录详情与差异计划（只读；INV-5）。 */
async function fetchProjectDetail(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const path = asString(settings.path).trim()
  if (path === '') throw apiErrorOf('缺少目标目录路径，无法生成差异计划。', 'INVALID_INPUT')
  // 预览必须带上「模板 / 技能 / 是否合并 manifest / 显示名称」，否则预览与执行会算出不同摘要（PLAN_STALE）。
  // displayName 是 R-30 补上的：apply 一直带它，预览此前漏传 → 目标目录没有 manifest 时填了显示名称必过期。
  const query = ['path=' + encodeURIComponent(path)]
  const template = asString(settings.template).trim()
  if (template !== '') query.push('template=' + encodeURIComponent(template))
  const skills = Array.isArray(settings.skills) ? settings.skills.filter((item) => typeof item === 'string' && item !== '') : []
  if (skills.length > 0) query.push('skills=' + encodeURIComponent(skills.join(',')))
  if (settings.mergeManifest === true) query.push('mergeManifest=1')
  const displayName = asString(settings.displayName).trim()
  if (displayName !== '') query.push('displayName=' + encodeURIComponent(displayName))
  const value = await requestEnvelope(PROJECTS_PATHS.item + '?' + query.join('&'), {
    method: 'GET',
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '读取项目详情失败。',
  })
  const detail = normalizeProjectDetail(value)
  if (detail === null) throw apiErrorOf('host 没有返回项目详情；请重试。', 'INVALID_RESPONSE')
  return detail
}

/** manifest 的 git 字段 → 一句话（只翻译，不判断状态：是否要 init / 写 hook 由 host 计划给）。 */
function manifestGitTextOf(manifest) {
  if (manifest === null || manifest === undefined) return ''
  if (manifest.git.enabled !== true) return '未启用（不 init、不写 hook）'
  const hooks = Array.isArray(manifest.git.hooks) ? manifest.git.hooks : []
  return hooks.length === 0 ? '启用（未声明 hook）' : '启用（hooks: ' + hooks.join(' / ') + '）'
}

/** 模板 id → 展示文案（label 来自 GET /projects 的只读 templates；未知 id 原样显示）。 */
function templateTextOf(templates, id) {
  const templateId = asString(id)
  const list = Array.isArray(templates) ? templates : []
  const found = list.find((item) => item !== null && typeof item === 'object' && item.id === templateId)
  if (templateId === '') return '未知'
  return found === undefined ? templateId : asString(found.label) + '（' + templateId + '）'
}
