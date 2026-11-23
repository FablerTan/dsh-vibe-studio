/**
 * dsh-vibe-studio — client Model：项目清单（只读）
 *
 * 数据只经 GET /dsh-vibe-studio/projects 取（INV-2）；归一化是防御式的：
 * 坏条目跳过，不让一张坏卡拖垮整板。判定口径（什么算项目）由 host 的发现引擎负责（INV-1）。
 */

/** 项目状态 → 展示文案与色调。未知状态原样显示，不猜语义。 */
const STATE_META = {
  ready: { label: '就绪', tone: 'ok' },
  invalid: { label: '需修复', tone: 'warn' },
}

function stateMeta(state) {
  const meta = STATE_META[state]
  if (meta !== undefined) return meta
  return { label: typeof state === 'string' && state !== '' ? state : '未知', tone: 'muted' }
}

function asStringList(value) {
  return Array.isArray(value) ? value.filter((item) => typeof item === 'string' && item.trim() !== '') : []
}

/**
 * 归一化 host 的 projects 返回值。
 *
 * `candidates` 是 host 扫描出的「既有但未纳管」目录（纳管子页的选择列表，R-10）；
 * 它与 projects 互斥、只用于选择，不构成第二份"被管理项目"清单（INV-10）。
 */
function normalizeProjects(payload) {
  const record = asRecord(payload) ?? {}
  const parent = asString(record.parent).trim() !== '' ? asString(record.parent) : null
  const projects = []
  for (const item of Array.isArray(record.projects) ? record.projects : []) {
    const entry = asRecord(item)
    if (entry === undefined) continue
    const path = asString(entry.path)
    if (path === '') continue
    const state = asString(entry.state)
    projects.push({
      id: asString(entry.id) || asString(entry.dirName) || path,
      dirName: asString(entry.dirName),
      displayName: asString(entry.displayName) || asString(entry.dirName) || path,
      path,
      template: asString(entry.template),
      state,
      stateLabel: stateMeta(state).label,
      // host 标明"来自最近创建 / 纳管缓存"（没配扫描目录时也能看见的项目），卡片给个提示。
      recent: entry.recent === true,
    })
  }
  const candidates = []
  for (const item of Array.isArray(record.candidates) ? record.candidates : []) {
    const entry = asRecord(item)
    if (entry === undefined) continue
    const path = asString(entry.path)
    const dirName = asString(entry.dirName)
    if (path === '') continue
    candidates.push({ dirName: dirName === '' ? path : dirName, path })
  }
  // 可用模板目录（只读；模板下拉用。模板本身的内容与规则由 host 引擎决定，INV-1）。
  const templates = []
  for (const item of Array.isArray(record.templates) ? record.templates : []) {
    const entry = asRecord(item)
    if (entry === undefined) continue
    const id = asString(entry.id)
    if (id === '') continue
    templates.push({ id, label: asString(entry.label) || id, description: asString(entry.description) })
  }
  // 可用技能目录（只读；技能多选用。名称 / 说明来自各 SKILL.md frontmatter，INV-1）。
  const skills = []
  for (const item of Array.isArray(record.skills) ? record.skills : []) {
    const entry = asRecord(item)
    if (entry === undefined) continue
    const id = asString(entry.id)
    if (id === '') continue
    skills.push({
      id,
      name: asString(entry.name) || id,
      description: asString(entry.description),
      whenToUse: asString(entry.whenToUse),
      version: asString(entry.version),
      templates: asStringList(entry.templates),
    })
  }
  return { parent, projects, candidates, templates, skills, warnings: asStringList(record.warnings) }
}

/**
 * 空态分类：没有项目时该给哪种引导。
 * - no-parent：没配扫描目录（host 明确回了 parent:null），先指路配置；
 * - no-projects：目录可读但没有被管理的项目，引导新建 / 纳管。
 * @returns {'no-parent' | 'no-projects' | null}
 */
function emptyKindOf(payload) {
  if (payload.projects.length > 0) return null
  return payload.parent === null ? 'no-parent' : 'no-projects'
}

/** 按模板过滤技能：模板为空时按默认 dsh-plugin 过滤；templates 为空的技能视为通用。 */
function filterSkillsForTemplate(skills, template) {
  const chosen = asString(template) === '' ? 'dsh-plugin' : asString(template)
  return (Array.isArray(skills) ? skills : []).filter((skill) => {
    const templates = Array.isArray(skill.templates) ? skill.templates : []
    return templates.length === 0 || templates.includes(chosen)
  })
}

/** 读项目清单（只读；INV-5）。 */
async function fetchProjects(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const value = await requestEnvelope('/projects', {
    method: 'GET',
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '读取项目清单失败。',
  })
  return normalizeProjects(value)
}
