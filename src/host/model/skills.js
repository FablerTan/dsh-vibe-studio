/**
 * dsh-vibe-studio — 可复制技能包（host Model 层，0008 / D19）
 *
 * 技能来源是内容资产 `src/assets/skills/`（随插件分发，D12）：
 *  - `catalog.json` 声明有哪些技能、适用哪些模板；
 *  - 名称 / 说明从各 `SKILL.md` 的 frontmatter 读取（不在 catalog 抄第二份）；
 *  - 复制时排除 `data/cache` / `node_modules`（缓存大且可再生）。
 *
 * 本文件只做只读解析与文件展开；落盘由 apply.js 按计划执行（INV-5 零覆盖）。
 */
import { readFile, readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** 技能资产根目录（始终相对本模块解析）。 */
export function skillsRootOf() {
  return fileURLToPath(new URL('../../assets/skills/', import.meta.url))
}

/** 复制时排除的路径片段：缓存与依赖。 */
const EXCLUDED_SEGMENTS = ['node_modules']
const EXCLUDED_PATHS = ['data/cache']

/** 技能 id 形态（与模板 id / 项目 id 一致的小写 kebab-case）。 */
const SKILL_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

/** 极简 YAML frontmatter 解析（只取单行标量；够 `name` / `description` / `whenToUse` 用）。 */
export function parseFrontmatter(text) {
  const match = String(text ?? '').match(/^---\r?\n([\s\S]*?)\r?\n---/)
  if (match === null) return {}
  const out = {}
  for (const line of match[1].split(/\r?\n/)) {
    const at = line.indexOf(':')
    if (at <= 0) continue
    const key = line.slice(0, at).trim()
    if (key === '' || key.startsWith('-')) continue
    let value = line.slice(at + 1).trim()
    if (value.length >= 2 && ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))) {
      value = value.slice(1, -1)
    }
    out[key] = value
  }
  return out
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
 * 读技能元数据（id + 名称 / 说明）。SKILL.md 不可读时用 id 兜底，不阻断。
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
