/**
 * dsh-vibe-studio — 可复制技能包与项目副本状态（host projects Model 层，0008 / D19；0090 / R-91 改写）
 *
 * 技能来源是内容资产 `src/assets/skills/`（随插件分发，D12）：
 *  - `catalog.json` 声明有哪些基础技能、默认适用哪些模板；
 *  - 名称 / 说明 / **版本**从各 `SKILL.md` 的 frontmatter 读取（不在 catalog 抄第二份，INV-1）；
 *  - 复制时排除 `data/cache` / `node_modules`（缓存大且可再生）。
 *
 * 0090 起技能复制进项目 `.agents/skills/<id>/`，项目副本是**发放事实**；
 * 本文件负责「基础库解析 + 副本状态 + 内容摘要」，落盘由 skill-ops.js 执行（INV-5 点击后写）。
 */
import { createHash } from 'node:crypto'
import { lstat, readFile, readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { assetsRootOf } from '../../../kernel/paths.js'
// frontmatter 的唯一解析实现（0090 起从 kernel 迁入本目录，不各写一份）。
import { parseFrontmatter } from './skill-text.js'

/** 技能资产根目录（始终相对资产根解析）。 */
export function skillsRootOf() {
  return join(assetsRootOf(), 'skills')
}

/** 复制时排除的路径片段：缓存与依赖。 */
const EXCLUDED_SEGMENTS = ['node_modules']
const EXCLUDED_PATHS = ['data/cache']

/** 项目内技能落点最多列出的副本数（只读展示用；超出截断，不影响「有没有装」的判定）。 */
const MAX_INSTALLED_SKILLS = 100

/** 技能 id 形态（与模板 id / 项目 id 一致的小写 kebab-case）。 */
export const SKILL_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/

/** 基础库版本形态：`1.0.0`。 */
const SKILL_VERSION_PATTERN = /^\d+\.\d+\.\d+$/

/** 项目定制版本形态：`<manifest.id>+<基线版本>`（例 `dsh-video-studio+1.0.0`）。 */
const FORK_VERSION_PATTERN = /^([a-z0-9][a-z0-9-]*)\+(\d+\.\d+\.\d+)$/

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

async function isDirectory(path) {
  try {
    return (await stat(path)).isDirectory()
  } catch {
    return false
  }
}

/** 技能目录判定：目录里有 `SKILL.md`。 */
async function readSkillDirs(skillsRoot) {
  let entries
  try {
    entries = await readdir(skillsRoot, { withFileTypes: true })
  } catch {
    return []
  }
  const out = []
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith('.') || !SKILL_ID_PATTERN.test(entry.name)) continue
    if (await isDirectorySKill(join(skillsRoot, entry.name))) out.push(entry.name)
  }
  return out.sort()
}

async function isDirectorySKill(dir) {
  try {
    await stat(join(dir, 'SKILL.md'))
    return true
  } catch {
    return false
  }
}

/**
 * 解析技能版本：基础版 `1.0.0` / 项目定制版 `<id>+1.0.0` / 不可识别。
 * 版本只做追溯与漂移提示，**不参与优先级**（0090 §6.2）。
 * @param {unknown} raw
 * @returns {{ kind: 'base' | 'fork' | 'unknown', projectId: string, version: string }}
 */
export function parseSkillVersion(raw) {
  const value = typeof raw === 'string' ? raw.trim() : ''
  if (SKILL_VERSION_PATTERN.test(value)) return { kind: 'base', projectId: '', version: value }
  const fork = value.match(FORK_VERSION_PATTERN)
  if (fork !== null) return { kind: 'fork', projectId: fork[1], version: fork[2] }
  return { kind: 'unknown', projectId: '', version: '' }
}

/** semver 三段比较：左小返回 -1，相等 0，左大 1（非法输入按 0.0.0）。 */
export function compareVersions(left, right) {
  const a = String(left).split('.').map((part) => Number.parseInt(part, 10) || 0)
  const b = String(right).split('.').map((part) => Number.parseInt(part, 10) || 0)
  for (let index = 0; index < 3; index += 1) {
    if (a[index] !== b[index]) return a[index] < b[index] ? -1 : 1
  }
  return 0
}

/** 技能目录内容摘要：按相对路径排序后对 `rel\0content\0` 取 sha256（乐观并发用）。 */
export function digestOfSkillFiles(files) {
  const hash = createHash('sha256')
  const ordered = [...(Array.isArray(files) ? files : [])].sort((left, right) => left.rel.localeCompare(right.rel))
  for (const file of ordered) {
    hash.update(file.rel)
    hash.update('\0')
    hash.update(file.content)
    hash.update('\0')
  }
  return hash.digest('hex')
}

/** 读一个技能目录的内容摘要；目录缺失返回空串。 */
export async function readSkillDigest(skillsRoot, id) {
  const files = await expandSkillFiles(skillsRoot, id)
  return files.length === 0 ? '' : digestOfSkillFiles(files)
}

/**
 * 项目内已安装的技能副本（只读）：落点目录下有 `SKILL.md` 的子目录即视为安装。
 *
 * 发现规则与插件资产目录（readSkillDirs）一致，但对象是**项目自己的落点**：
 * 副本可能由创建 / 纳管或技能区块写入，也可能被手工补齐，
 * 所以「装没装」必须以目录里的副本为准，不能拿 manifest.skills 的声明反推。
 * 目录不存在 = 没装（不是错误）；读失败给 error，让调用方按「未知」降级而不是猜（INV-3）。
 *
 * @param {string} dir 技能落点绝对路径（模板 skills.dir 相对项目根解析后）
 * @returns {Promise<{ installed: string[], error: string }>}
 */
export async function detectInstalledSkills(dir) {
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch (error) {
    if (error !== null && typeof error === 'object' && (error.code === 'ENOENT' || error.code === 'ENOTDIR')) {
      return { installed: [], error: '' }
    }
    return { installed: [], error: '技能落点目录不可读。' }
  }
  const installed = []
  for (const entry of entries) {
    if (installed.length >= MAX_INSTALLED_SKILLS) break
    if (!entry.isDirectory() && !entry.isSymbolicLink()) continue
    if (entry.name.startsWith('.') || !SKILL_ID_PATTERN.test(entry.name)) continue
    if (await isDirectorySKill(join(dir, entry.name))) installed.push(entry.name)
  }
  return { installed: installed.sort(), error: '' }
}

/**
 * 读技能元数据（id + 名称 / 说明 / 版本）。SKILL.md 不可读时用 id 兜底，不阻断。
 * @param {string} skillsRoot
 * @param {string} id
 */
export async function readSkillMeta(skillsRoot, id) {
  let text = ''
  try {
    text = await readFile(join(skillsRoot, id, 'SKILL.md'), 'utf8')
  } catch {
    /* 缺 SKILL.md：只给 id 兜底 */
  }
  const front = parseFrontmatter(text)
  return {
    id,
    name: typeof front.name === 'string' && front.name.trim() !== '' ? front.name.trim() : id,
    description: typeof front.description === 'string' ? front.description.trim() : '',
    whenToUse: typeof front.whenToUse === 'string' ? front.whenToUse.trim() : '',
    version: typeof front.version === 'string' ? front.version.trim() : '',
  }
}

/**
 * 读技能目录 + catalog（只读）。坏条目跳过；catalog 缺失时退回「按目录发现（不限定模板）」。
 * @param {string} skillsRoot
 */
export async function loadSkillCatalog(skillsRoot) {
  const ids = await readSkillDirs(skillsRoot)
  let raw = null
  try {
    raw = JSON.parse(await readFile(join(skillsRoot, 'catalog.json'), 'utf8'))
  } catch {
    raw = null
  }
  const record = asRecord(raw)
  const listed = Array.isArray(record.skills) ? record.skills : []
  const byId = new Map()
  for (const item of listed) {
    const entry = asRecord(item)
    const id = typeof entry.id === 'string' ? entry.id.trim() : ''
    if (id === '' || !ids.includes(id)) continue
    const templates = Array.isArray(entry.templates)
      ? entry.templates.filter((value) => typeof value === 'string' && value.trim() !== '').map((value) => value.trim())
      : []
    byId.set(id, templates)
  }
  // catalog 缺失（或列全被跳过）时，按目录发现、不限定模板，避免「资产在但面板看不到」。
  const ordered = byId.size > 0 ? [...byId.keys()] : ids
  const out = []
  for (const id of ordered) {
    const meta = await readSkillMeta(skillsRoot, id)
    out.push({ ...meta, templates: byId.get(id) ?? [] })
  }
  return out
}

/**
 * 技能 id 清单 → 下拉可展示条目（R-77 / v0.64.0：UI/UX 标注编辑里的 `/` 检索）。
 *
 * 元数据优先取插件技能包（与技能区块同一份 catalog 口径，INV-1），
 * 不在包里的 id 回落到**项目落点**里的 `SKILL.md`：老项目可能留着手工副本，
 * 只存在于项目里的技能也要能显示名称 / 说明（读失败只给 id 兜底，不抛）。
 *
 * @param {string[]} ids 要展示的技能 id（顺序即展示顺序）
 * @param {Array<{ id: string, name: string, description: string, whenToUse?: string, version?: string, templates?: string[] }>} catalog 插件技能包目录（`loadSkillCatalog`）
 * @param {string} localDir 项目技能落点绝对路径（不在 catalog 里的 id 从这里读元数据；空串 = 只给 id）
 * @returns {Promise<Array<{ id: string, name: string, description: string, whenToUse: string, version: string }>>}
 */
export async function skillEntriesOf(ids, catalog, localDir) {
  const byId = new Map()
  for (const item of Array.isArray(catalog) ? catalog : []) {
    const entry = asRecord(item)
    const id = typeof entry.id === 'string' ? entry.id.trim() : ''
    if (id === '' || byId.has(id)) continue
    byId.set(id, {
      id,
      name: typeof entry.name === 'string' && entry.name.trim() !== '' ? entry.name.trim() : id,
      description: typeof entry.description === 'string' ? entry.description.trim() : '',
      whenToUse: typeof entry.whenToUse === 'string' ? entry.whenToUse.trim() : '',
      version: typeof entry.version === 'string' ? entry.version.trim() : '',
    })
  }
  const out = []
  const seen = new Set()
  const root = typeof localDir === 'string' ? localDir : ''
  for (const raw of Array.isArray(ids) ? ids : []) {
    const id = typeof raw === 'string' ? raw.trim() : ''
    if (id === '' || seen.has(id)) continue
    seen.add(id)
    const known = byId.get(id)
    if (known !== undefined) {
      out.push(known)
      continue
    }
    out.push(root === '' ? { id, name: id, description: '', whenToUse: '', version: '' } : await readSkillMeta(root, id))
  }
  return out
}

/**
 * 一个已安装副本的状态：`missing`（基础库里但没装）/ `synced` / `outdated` / `modified` /
 * `foreign` / `unverified` / `custom`（不在基础库里的项目自有技能）。
 * @param {{ skillsRoot: string, dir: string, id: string, base: Record<string, any> | undefined, projectId: string }} input
 */
async function installedEntryOf(input) {
  const meta = await readSkillMeta(input.dir, input.id)
  const files = await expandSkillFiles(input.dir, input.id)
  const digest = files.length === 0 ? '' : digestOfSkillFiles(files)
  const baseVersion = input.base !== undefined && typeof input.base.version === 'string' ? input.base.version : ''
  let status = 'custom'
  if (input.base !== undefined) {
    const parsed = parseSkillVersion(meta.version)
    if (parsed.kind === 'fork' && parsed.projectId === input.projectId) {
      status = 'modified'
    } else if (parsed.kind === 'fork') {
      status = 'foreign'
    } else if (parsed.kind === 'base' && baseVersion !== '') {
      const order = compareVersions(parsed.version, baseVersion)
      if (order < 0) {
        status = 'outdated'
      } else if (order > 0) {
        status = 'unverified'
      } else {
        const baseFiles = await expandSkillFiles(input.skillsRoot, input.id)
        status = digest !== '' && digest === digestOfSkillFiles(baseFiles) ? 'synced' : 'unverified'
      }
    } else {
      status = 'unverified'
    }
  }
  return {
    id: input.id,
    name: meta.name,
    description: meta.description,
    whenToUse: meta.whenToUse,
    version: meta.version,
    baseVersion,
    status,
    digest,
    installed: true,
  }
}

/**
 * 技能区块读面：基础库全部条目 + 项目副本状态（union，按 id 排序）。
 * 未安装的基础库技能也给条目（status = missing），这样面板能直接展示「可安装」。
 * @param {{ skillsRoot: string, dir: string, catalog: Array<Record<string, any>>, projectId: string }} input
 */
export async function skillEntriesStateOf(input) {
  const detected = await detectInstalledSkills(input.dir)
  const catalog = Array.isArray(input.catalog) ? input.catalog : []
  const byId = new Map()
  for (const item of catalog) {
    const id = typeof item?.id === 'string' ? item.id.trim() : ''
    if (id !== '' && !byId.has(id)) byId.set(id, item)
  }
  const entries = []
  for (const id of detected.installed) {
    entries.push(await installedEntryOf({ skillsRoot: input.skillsRoot, dir: input.dir, id, base: byId.get(id), projectId: input.projectId }))
  }
  for (const [id, base] of byId.entries()) {
    if (detected.installed.includes(id)) continue
    entries.push({
      id,
      name: typeof base.name === 'string' && base.name.trim() !== '' ? base.name : id,
      description: typeof base.description === 'string' ? base.description : '',
      whenToUse: typeof base.whenToUse === 'string' ? base.whenToUse : '',
      version: '',
      baseVersion: typeof base.version === 'string' ? base.version : '',
      status: 'missing',
      digest: '',
      installed: false,
    })
  }
  entries.sort((left, right) => left.id.localeCompare(right.id))
  return { installed: detected.installed, entries, error: detected.error }
}

/**
 * 旧口径遗留（只读提示，不自动清理）：`.dsh/skills/<id>` 相对链接（rank 100，会压过 `.agents/skills`）
 * 与项目根 `skills/<id>/` 真实副本（v0.82.0 之前 Obsidian 模板的落点）。
 * @param {string} target 项目根
 */
export async function detectLegacySkillLinks(target) {
  const links = []
  const linkDir = join(target, '.dsh', 'skills')
  try {
    const entries = await readdir(linkDir, { withFileTypes: true })
    for (const entry of entries) {
      if (entry.name.startsWith('.') || !SKILL_ID_PATTERN.test(entry.name)) continue
      let info = null
      try {
        info = await lstat(join(linkDir, entry.name))
      } catch {
        info = null
      }
      if (info !== null && info.isSymbolicLink()) links.push(entry.name)
    }
  } catch {
    /* 没有遗留目录不是错误 */
  }
  const copies = []
  const legacyDir = join(target, 'skills')
  try {
    const entries = await readdir(legacyDir, { withFileTypes: true })
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith('.') || !SKILL_ID_PATTERN.test(entry.name)) continue
      if (await isDirectorySKill(join(legacyDir, entry.name))) copies.push(entry.name)
    }
  } catch {
    /* 没有遗留目录不是错误 */
  }
  return { links: links.sort(), copies: copies.sort() }
}

/**
 * 展开一个技能的文件（相对技能目录的路径 + 文本内容），排除缓存 / 依赖。
 * @param {string} skillsRoot
 * @param {string} id
 */
export async function expandSkillFiles(skillsRoot, id) {
  const root = join(skillsRoot, id)
  const out = []
  async function walk(dir, prefix) {
    let entries
    try {
      entries = await readdir(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.') || entry.name === '.DS_Store') continue
      if (EXCLUDED_SEGMENTS.includes(entry.name)) continue
      const rel = prefix === '' ? entry.name : prefix + '/' + entry.name
      if (EXCLUDED_PATHS.includes(rel)) continue
      const full = join(dir, entry.name)
      if (entry.isDirectory()) {
        await walk(full, rel)
        continue
      }
      if (!entry.isFile()) continue
      out.push({ rel, content: await readFile(full, 'utf8') })
    }
  }
  await walk(root, '')
  out.sort((left, right) => left.rel.localeCompare(right.rel))
  return out
}

/** 技能文件在目标项目里的相对路径：`<dir>/<id>/<rel>`。 */
export function skillTargetRelOf(dir, id, rel) {
  return [dir, id, rel].filter((part) => part !== '').join('/')
}