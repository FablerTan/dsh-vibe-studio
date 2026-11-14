/**
 * dsh-vibe-studio — 模板加载与渲染（host Model 层）
 *
 * 模板资产随插件分发在 src/assets/templates/<template-id>/（D12）。
 * 这里做四件事：列出模板、读模板元数据、把模板文件读成「相对路径 + 文本」、用占位符渲染。
 * 模板里不写逻辑：隐藏文件映射、占位符、路径安全都由本文件实现（INV-1）。
 *
 * 三条规则：
 *  - 模板内相对路径必须安全（拒绝绝对路径、..、盘符），否则拒绝整个模板；
 *  - 以 _ 开头的文件名映射为隐藏文件（_gitignore 映射为 .gitignore）；
 *  - 模板根目录的 template.json 是**元数据**（label / variables / skills 落点），引擎读取但**不安装**（D18）。
 */
import { readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { assetsRootOf } from '../../../kernel/paths.js'
import { modelError } from '../../../kernel/errors.js'

/** 模板元数据文件名（只在模板根；不写进目标项目）。 */
export const TEMPLATE_META_FILENAME = 'template.json'

/**
 * 模板根目录。**始终相对资产根解析**（kernel/paths 的 assetsRootOf），
 * 能力目录挪动不影响结果，也避免 index.js 用自己的 URL 算出仓库外的路径。
 */
export function templatesRootOf() {
  return join(assetsRootOf(), 'templates')
}

/**
 * 校验并归一化模板内相对路径。
 * @param {string} rel
 */
export function assertSafeRelPath(rel) {
  if (typeof rel !== 'string' || rel.trim() === '') {
    throw modelError('TEMPLATE_INVALID', '模板里出现空路径。')
  }
  const raw = rel.replace(/\\/g, '/').trim()
  if (raw.startsWith('/') || /^[a-zA-Z]:/.test(raw)) {
    throw modelError('TEMPLATE_INVALID', '模板里出现绝对路径，已拒绝。')
  }
  const parts = raw.split('/').filter((part) => part !== '')
  if (parts.length === 0 || parts.some((part) => part === '.' || part === '..')) {
    throw modelError('TEMPLATE_INVALID', '模板里出现越界路径（.. 或空段），已拒绝。')
  }
  return parts.join('/')
}

/**
 * 模板源文件名映射为目标文件名，两条规则：
 *  - 下划线开头转为点开头：_gitignore 变 .gitignore（隐藏文件）；
 *  - .tpl 结尾去掉后缀：AGENTS.md.tpl 变 AGENTS.md
 *    （AGENTS.md 这类文件名会被 agent 运行时当成项目指令，模板资产不能直接叫这个名字）。
 * @param {string} rel 已归一化的相对路径
 */
export function targetRelOf(rel) {
  const parts = rel.split('/')
  const base = parts.pop() ?? ''
  const mapped = base.startsWith('_') ? '.' + base.slice(1) : base.replace(/\.tpl$/, '')
  return [...parts, mapped].join('/')
}

/** 列模板 id（目录名，跳过隐藏目录）。 */
export async function listTemplateIds(templatesRoot) {
  let entries
  try {
    entries = await readdir(templatesRoot, { withFileTypes: true })
  } catch {
    return []
  }
  return entries
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort()
}

/** 模板元数据的默认值（缺 template.json 时按此降级，不阻断创建）。 */
export function defaultTemplateMeta(id) {
  return {
    id,
    label: id,
    description: '',
    variables: {},
    skills: { dir: '.agents/skills', mode: 'copy' },
  }
}

/**
 * 读模板元数据（0007 / D18）。缺失 / 损坏一律降级为默认值（只读、不抛）。
 * @param {string} templatesRoot
 * @param {string} id
 */
export async function loadTemplateMeta(templatesRoot, id) {
  let text
  try {
    text = await readFile(join(templatesRoot, id, TEMPLATE_META_FILENAME), 'utf8')
  } catch {
    return defaultTemplateMeta(id)
  }
  let raw
  try {
    raw = JSON.parse(text)
  } catch {
    return defaultTemplateMeta(id)
  }
  const record = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const variables = record.variables !== null && typeof record.variables === 'object' && !Array.isArray(record.variables)
    ? Object.fromEntries(Object.entries(record.variables).filter(([, value]) => typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'))
    : {}
  const skillsRaw = record.skills !== null && typeof record.skills === 'object' && !Array.isArray(record.skills) ? record.skills : {}
  const dir = typeof skillsRaw.dir === 'string' && skillsRaw.dir.trim() !== '' ? skillsRaw.dir.trim() : '.agents/skills'
  // 落点语义（0060 / R-64）：copy = 复制真实目录（Obsidian 模板）；provider = 由插件直接发放，项目内不落副本。
  const mode = skillsRaw.mode === 'provider' ? 'provider' : 'copy'
  const linkDir = typeof skillsRaw.linkDir === 'string' && skillsRaw.linkDir.trim() !== '' ? skillsRaw.linkDir.trim() : ''
  const linkTarget = typeof skillsRaw.linkTarget === 'string' && skillsRaw.linkTarget.trim() !== '' ? skillsRaw.linkTarget.trim() : ''
  return {
    id,
    label: typeof record.label === 'string' && record.label.trim() !== '' ? record.label.trim() : id,
    description: typeof record.description === 'string' ? record.description.trim() : '',
    variables,
    skills: { dir, mode, ...(linkDir === '' ? {} : { linkDir }), ...(linkTarget === '' ? {} : { linkTarget }) },
  }
}

/** 模板清单（只读；供 GET /projects 的 templates 字段，面板列模板用）。 */
export async function listTemplates(templatesRoot) {
  const ids = await listTemplateIds(templatesRoot)
  const out = []
  for (const id of ids) {
    const meta = await loadTemplateMeta(templatesRoot, id)
    out.push({ id, label: meta.label, description: meta.description })
  }
  return out
}

async function walk(dir, prefix, out) {
  const entries = await readdir(dir, { withFileTypes: true })
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue
    // 元数据只属于引擎，不安装进项目（D18）。
    if (prefix === '' && entry.name === TEMPLATE_META_FILENAME) continue
    const rel = assertSafeRelPath(prefix === '' ? entry.name : prefix + '/' + entry.name)
    if (entry.isDirectory()) {
      await walk(join(dir, entry.name), rel, out)
      continue
    }
    if (!entry.isFile()) continue
    const content = await readFile(join(dir, entry.name), 'utf8')
    out.push({ source: rel, rel: targetRelOf(rel), content })
  }
}

/**
 * 读一个模板（文件与元数据）。
 * @param {string} templatesRoot
 * @param {string} id
 */
export async function loadTemplate(templatesRoot, id) {
  const available = await listTemplateIds(templatesRoot)
  if (!available.includes(id)) {
    throw modelError('TEMPLATE_NOT_FOUND', '模板不存在：' + id + '（可用：' + (available.join(' / ') || '无') + '）。')
  }
  const root = join(templatesRoot, id)
  const info = await stat(root)
  if (!info.isDirectory()) throw modelError('TEMPLATE_NOT_FOUND', '模板目录不可用：' + id + '。')
  const files = []
  await walk(root, '', files)
  if (files.length === 0) throw modelError('TEMPLATE_INVALID', '模板是空的：' + id + '。')
  const meta = await loadTemplateMeta(templatesRoot, id)
  return { id, files, meta }
}

/**
 * 占位符渲染：把 <id> / <displayName> / <createdAt> 等换成变量值。
 * 未定义的占位符原样保留（不猜），由探针或人工发现。
 * @param {string} content
 * @param {Record<string, string>} variables
 */
export function renderTemplate(content, variables) {
  let out = content
  for (const [key, value] of Object.entries(variables)) {
    out = out.split('<' + key + '>').join(value)
  }
  return out
}
