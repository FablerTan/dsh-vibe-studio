/**
 * dsh-vibe-studio — 项目技能的四态与软链接发放（host skills Model 层，R-107 / 提案 0105）
 *
 * 中央库是唯一正文来源；项目通过 `<project>/<skills.dir>/<id>` **软链接**使用它：
 *  - `linked`：符号链接且指向中央库当前目录（改一次、所有链接项目下次会话看到新内容）；
 *  - `copy`：真实目录（D78 的存量口径，M1 保持不动，M2 再批量迁移）；
 *  - `missing`：项目里没有这个技能；
 *  - `broken`：符号链接断了（目标被删 / 改名）。
 *
 * 平台不支持符号链接（Windows 权限 / 文件系统）时**降级为 copy**，不 500（风险表第 1 行）。
 * 副本 → 链接转换会先校验内容摘要；有项目定制（摘要不同）时必须显式 `force`，且先把副本备份到
 * `<contentRoot>/skills/.history/project-backups/`（不静默丢定制）。
 *
 * 批量迁移（M2）：先在项目技能落点里探一次软链接能力（平台 / 权限 / 文件系统），再逐个转；
 * 默认只出**计划**（`apply !== true` 时一字节都不写），有本项目定制的副本必须 `force` 才动，且先备份。
 *
 * 本文件只碰文件系统；项目清单 / 模板落点由组合根注入的 `projectTargetOf` 提供（能力之间零 import）。
 */
import { cp, lstat, mkdir, readlink, readdir, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { dirname, join, relative } from 'node:path'
import { modelError } from '../../../kernel/errors.js'
import { digestOfSkillFiles, listSkillFiles, pathInfo } from '../../../kernel/skill-files.js'
import { libraryRootOf, safeSkillIdOf, seedsRootOf, skillDirOf } from './library-paths.js'
import { versionIdOf } from './versions.js'
import { readSkillMeta } from './library.js'
import { importSeed } from './library-write.js'

/** 项目技能四态。 */
export const PROJECT_SKILL_STATES = ['linked', 'copy', 'missing', 'broken']

/** 目标目录里最多列出的技能数（防御异常大的目录）。 */
const MAX_PROJECT_SKILLS = 200

/** 软链接失败里可以降级为 copy 的错误码（其余照常抛）。 */
const SYMLINK_FALLBACK_CODES = new Set(['EPERM', 'EACCES', 'ENOSYS', 'EXDEV', 'EINVAL', 'UNKNOWN'])

/** 平台软链接探测的临时名字前缀（探测完立刻删；不是技能 id 形状，扫描会被忽略）。 */
const PROBE_LINK_PREFIX = '.vibe-studio-probe-'

/** 错误对象上的系统错误码（取不到给空串）。 */
function errorCodeOf(error) {
  return error !== null && typeof error === 'object' && typeof error.code === 'string' ? error.code : ''
}

/** 项目展示用相对路径（`skills.dir` 在项目内的相对形状）。 */
function relDirOf(project, skillsDir) {
  const root = typeof project?.path === 'string' ? project.path : ''
  if (root === '') return skillsDir
  return relative(root, skillsDir).split('\\').join('/')
}

/** 目录里的技能条目（目录或符号链接，名字必须是合法技能 id）。 */
async function entriesOf(skillsDir) {
  let entries
  try {
    entries = await readdir(skillsDir, { withFileTypes: true })
  } catch (error) {
    if (error !== null && typeof error === 'object' && (error.code === 'ENOENT' || error.code === 'ENOTDIR')) return []
    throw error
  }
  const out = []
  for (const entry of entries) {
    if (out.length >= MAX_PROJECT_SKILLS) break
    if (entry.name.startsWith('.')) continue
    if (!entry.isDirectory() && !entry.isSymbolicLink()) continue
    const id = safeSkillIdOf(entry.name)
    if (id === '' || id !== entry.name) continue
    out.push(id)
  }
  return out.sort()
}

/** 读项目里一个技能条目的状态。 */
async function entryStateOf({ project, contentRoot, id }) {
  const skillsDir = typeof project?.skillsDir === 'string' ? project.skillsDir : ''
  const target = join(skillsDir, id)
  const centralDir = skillDirOf(libraryRootOf(contentRoot), id)
  const centralExists = (await pathInfo(centralDir)) !== null
  let info
  try {
    info = await lstat(target)
  } catch {
    info = null
  }
  if (info === null) {
    return { id, state: 'missing', target, centralExists, digest: '', localDigest: '', name: id, version: '', path: '', linkTarget: '' }
  }
  if (info.isSymbolicLink()) {
    let resolved = ''
    try {
      resolved = await realpath(target)
    } catch {
      resolved = ''
    }
    const linkTarget = await readlink(target).catch(() => '')
    if (resolved === '') {
      return { id, state: 'broken', target, centralExists, digest: '', localDigest: '', name: id, version: '', path: target, linkTarget }
    }
    const isCentral = centralExists && resolved === (await realpath(centralDir).catch(() => ''))
    if (!isCentral) {
      // 指向别处的链接：内容不可信，按 broken 处理（页面给修复动作）。
      return { id, state: 'broken', target, centralExists, digest: '', localDigest: '', name: id, version: '', path: target, linkTarget }
    }
    const meta = await readSkillMeta(target, id)
    const files = await listSkillFiles(target)
    return {
      id,
      state: 'linked',
      target,
      centralExists: true,
      digest: files.length === 0 ? '' : digestOfSkillFiles(files),
      localDigest: '',
      name: meta.name,
      version: meta.version,
      path: target,
      linkTarget,
    }
  }
  if (!info.isDirectory()) {
    return { id, state: 'broken', target, centralExists, digest: '', localDigest: '', name: id, version: '', path: target, linkTarget: '' }
  }
  const meta = await readSkillMeta(target, id)
  const files = await listSkillFiles(target)
  return {
    id,
    state: 'copy',
    target,
    centralExists,
    digest: centralExists ? await digestOfDir(centralDir) : '',
    localDigest: files.length === 0 ? '' : digestOfSkillFiles(files),
    name: meta.name,
    version: meta.version,
    path: target,
    linkTarget: '',
  }
}

/** 目录摘要（目录缺失返回空串）。 */
async function digestOfDir(dir) {
  const files = await listSkillFiles(dir)
  return files.length === 0 ? '' : digestOfSkillFiles(files)
}

/**
 * 读一个项目的技能全貌：已安装条目 + 中央库里可安装但还没装的 id。
 * @param {{ project: Record<string, any>, contentRoot: string }} input
 */
export async function readProjectSkills(input) {
  const project = input?.project ?? {}
  const contentRoot = String(input?.contentRoot ?? '')
  const skillsDir = typeof project.skillsDir === 'string' ? project.skillsDir : ''
  // R-110 / 提案 0108：落点可以是任意目录，读面带上绝对落点 / 是否纳管 / 目录是否存在。
  const place = { skillsDir, managed: project.managed === true, exists: project.exists === true }
  if (skillsDir === '') {
    return { path: project.path ?? '', id: project.id ?? '', name: project.name ?? '', template: project.template ?? '', dir: '', ...place, entries: [], available: [], error: '模板没有声明技能落点。' }
  }
  const ids = await entriesOf(skillsDir)
  const entries = []
  for (const id of ids) entries.push(await entryStateOf({ project, contentRoot, id }))
  const centralIds = await listCentralIds(contentRoot)
  const available = centralIds.filter((id) => !ids.includes(id)).sort()
  return {
    path: String(project.path ?? ''),
    id: String(project.id ?? ''),
    name: String(project.name ?? ''),
    template: String(project.template ?? ''),
    dir: relDirOf(project, skillsDir),
    ...place,
    mode: modeOf(entries),
    entries,
    available,
    error: '',
  }
}

/** 发放模式：全链接 / 全副本 / 混合 / 还没装。 */
function modeOf(entries) {
  if (entries.length === 0) return 'none'
  const states = new Set(entries.map((entry) => entry.state))
  if (states.size === 1 && states.has('linked')) return 'link'
  if (states.size === 1 && states.has('copy')) return 'copy'
  return 'mixed'
}

/**
 * 轻量四态：只 `lstat` / `realpath`，不读任何文件内容（项目设置页显示发放模式用，随 `GET /projects/item` 走）。
 * @param {{ project: Record<string, any>, contentRoot: string, id: string }} input
 */
async function lightEntryOf(input) {
  const project = input?.project ?? {}
  const id = String(input?.id ?? '')
  const skillsDir = typeof project.skillsDir === 'string' ? project.skillsDir : ''
  const target = join(skillsDir, id)
  let info = null
  try {
    info = await lstat(target)
  } catch {
    info = null
  }
  if (info === null) return { id, state: 'missing', linkTarget: '' }
  if (info.isSymbolicLink()) {
    const resolved = await realpath(target).catch(() => '')
    const centralDir = skillDirOf(libraryRootOf(String(input?.contentRoot ?? '')), id)
    const centralResolved = await realpath(centralDir).catch(() => '')
    const isCentral = resolved !== '' && centralResolved !== '' && resolved === centralResolved
    return { id, state: isCentral ? 'linked' : 'broken', linkTarget: await readlink(target).catch(() => '') }
  }
  return { id, state: info.isDirectory() ? 'copy' : 'broken', linkTarget: '' }
}

/**
 * 项目发放模式（轻量读面）：`{ mode, entries: [{ id, state, linkTarget }] }`。
 * @param {{ project: Record<string, any>, contentRoot: string }} input
 */
export async function readProjectModes(input) {
  const project = input?.project ?? {}
  const contentRoot = String(input?.contentRoot ?? '')
  const skillsDir = typeof project.skillsDir === 'string' ? project.skillsDir : ''
  const base = {
    path: String(project.path ?? ''),
    id: String(project.id ?? ''),
    name: String(project.name ?? ''),
    dir: relDirOf(project, skillsDir),
    // R-110 / 提案 0108：落点可以是任意目录——页面要显示解析出的绝对路径、是否纳管、目录是否已存在。
    skillsDir,
    managed: project.managed === true,
    exists: project.exists === true,
  }
  if (skillsDir === '') return { ...base, mode: 'none', entries: [], error: '模板没有声明技能落点。' }
  const ids = await entriesOf(skillsDir)
  const entries = []
  for (const id of ids) entries.push(await lightEntryOf({ project, contentRoot, id }))
  return { ...base, mode: modeOf(entries), entries, error: '' }
}

/**
 * 平台软链接探测（迁移前先探：Windows 权限 / 网络盘 / 容器可能不支持）。
 * 在技能落点目录里建一个临时相对软链接再删掉，不碰任何技能内容。
 * @param {string} skillsDir
 * @returns {Promise<{ supported: boolean, code: string, message: string }>}
 */
export async function probeSymlinkSupport(skillsDir) {
  const dir = typeof skillsDir === 'string' ? skillsDir.trim() : ''
  if (dir === '') return { supported: false, code: 'SKILL_DIR_INVALID', message: '模板没有声明技能落点，无法迁移。' }
  const target = join(dir, PROBE_LINK_PREFIX + Date.now().toString(36))
  try {
    await mkdir(dir, { recursive: true })
    await symlink('.', target, 'dir')
  } catch (error) {
    const code = errorCodeOf(error) || 'UNKNOWN'
    return { supported: false, code, message: '这个文件系统 / 账号不支持创建符号链接（' + code + '）：迁移已中止，技能仍按副本使用。' }
  } finally {
    await rm(target, { force: true }).catch(() => {})
  }
  return { supported: true, code: '', message: '' }
}

/**
 * 迁移计划（**不写盘**）：把存量副本分成「可安全转」「有本项目定制需 force」「断链可修」「中央库没有的孤儿」。
 * 孤儿副本转链接会丢内容，所以永远不进迁移目标（页面提示手工处理）。
 * @param {{ project: Record<string, any>, contentRoot: string, ids?: string[] }} input
 */
export async function planProjectMigration(input) {
  const project = input?.project ?? {}
  const contentRoot = String(input?.contentRoot ?? '')
  const view = await readProjectSkills({ project, contentRoot })
  if (view.dir === '') throw modelError('SKILL_DIR_INVALID', '模板没有声明技能落点，无法迁移。')
  const wanted = Array.isArray(input?.ids)
    ? input.ids.map((id) => safeSkillIdOf(id)).filter((id) => id !== '')
    : []
  const entries = view.entries.filter((entry) => wanted.length === 0 || wanted.includes(entry.id))
  const candidates = []
  const customized = []
  const broken = []
  const importable = []
  const orphan = []
  for (const entry of entries) {
    if (entry.state === 'broken') {
      broken.push(entry.id)
      continue
    }
    if (entry.state !== 'copy') continue
    if (!entry.centralExists) {
      // 中央库没有，但种子库有 → 迁移时先导入再转链接（种子是只读资产，导入会生成版本）。
      if ((await pathInfo(join(seedsRootOf(), entry.id))) !== null) importable.push(entry.id)
      else orphan.push(entry.id)
      continue
    }
    if (entry.localDigest !== '' && entry.localDigest === entry.digest) candidates.push(entry.id)
    else customized.push(entry.id)
  }
  return {
    path: String(project.path ?? ''),
    id: String(project.id ?? ''),
    name: String(project.name ?? ''),
    dir: view.dir,
    mode: view.mode,
    candidates,
    customized,
    broken,
    importable,
    orphan,
    planned: candidates.length + broken.length + importable.length,
    needsForce: customized.length,
  }
}

/**
 * 批量把项目里的副本转成软链接（M2 迁移收口）。
 * - `apply !== true`：只出计划（含平台探测结果），不写盘；
 * - `apply === true`：先探测，再逐个转换（有定制的副本只有 `force` 才转，转换前备份）；
 * - 单个失败不中断整批（记进 `failed`），每条形如 `{ id, state, fallback, changed }`。
 * @param {{ project: Record<string, any>, contentRoot: string, ids?: string[], force?: boolean, apply?: boolean }} input
 */
export async function migrateProjectSkills(input) {
  const project = input?.project ?? {}
  const contentRoot = String(input?.contentRoot ?? '')
  const skillsDir = typeof project.skillsDir === 'string' ? project.skillsDir : ''
  if (skillsDir === '') throw modelError('SKILL_DIR_INVALID', '模板没有声明技能落点，无法迁移。')
  const plan = await planProjectMigration(input)
  const force = input?.force === true
  const symlink = await probeSymlinkSupport(skillsDir)
  const skipped = force ? [] : plan.customized
  const base = { ...plan, symlink, skipped }
  const targets = [...plan.candidates, ...plan.broken, ...plan.importable, ...(force ? plan.customized : [])]
  if (input?.apply !== true || targets.length === 0) {
    return { ...base, applied: [], failed: [], imported: [], changed: false }
  }
  if (!symlink.supported) throw modelError('SKILL_SYMLINK_UNSUPPORTED', symlink.message)
  const applied = []
  const failed = []
  const imported = []
  for (const id of targets) {
    try {
      await ensureCentral({ contentRoot, id, imported })
      const result = await convertProjectSkill({ project, contentRoot, id, to: 'link', force })
      applied.push({ id, state: result.state, fallback: result.fallback === true, changed: result.changed === true })
    } catch (error) {
      failed.push({ id, code: errorCodeOf(error) || 'UNKNOWN', message: String(error !== null && typeof error === 'object' ? error.message ?? '' : '') })
    }
  }
  const after = applied.length === 0 ? null : await readProjectModes({ project, contentRoot }).catch(() => null)
  return {
    ...base,
    applied,
    failed,
    imported,
    changed: applied.some((item) => item.changed === true),
    mode: after === null ? plan.mode : after.mode,
  }
}

/**
 * 转链接前保证中央库有正文：已有就跳过；没有但种子库里有时先导入（幂等，记进 `imported`）；
 * 两边都没有就拒绝这一条（副本原样保留，不丢内容）。
 */
async function ensureCentral(input) {
  const id = input.id
  if ((await pathInfo(skillDirOf(libraryRootOf(input.contentRoot), id))) !== null) return
  if ((await pathInfo(join(seedsRootOf(), id))) === null) {
    throw modelError('SKILL_NOT_FOUND', '中央库与种子库都没有这个技能，无法转链接（副本已保留）。')
  }
  await importSeed({ contentRoot: input.contentRoot, id, operator: 'user', reason: '存量副本迁移：先从种子导入中央库' })
  input.imported.push(id)
}

/** 中央库里的技能 id（只读目录，不读正文）。 */
async function listCentralIds(contentRoot) {
  const root = libraryRootOf(contentRoot)
  let entries
  try {
    entries = await readdir(root, { withFileTypes: true })
  } catch {
    return []
  }
  const ids = []
  for (const entry of entries) {
    if (entry.name.startsWith('.') || !entry.isDirectory()) continue
    const id = safeSkillIdOf(entry.name)
    if (id !== '' && id === entry.name) ids.push(id)
  }
  return ids.sort()
}

/** 单个技能在多项目里的状态（技能详情的「项目」页用）。 */
export async function readSkillProjects(input) {
  const projects = Array.isArray(input?.projects) ? input.projects : []
  const contentRoot = String(input?.contentRoot ?? '')
  const id = safeSkillIdOf(input?.id)
  const out = []
  for (const project of projects) {
    if (typeof project?.skillsDir !== 'string' || project.skillsDir === '') continue
    const entry = await entryStateOf({ project, contentRoot, id })
    out.push({
      path: String(project.path ?? ''),
      id: String(project.id ?? ''),
      name: String(project.name ?? ''),
      template: String(project.template ?? ''),
      state: entry.state,
      version: entry.version,
      linkTarget: entry.linkTarget,
    })
  }
  return out
}

/** 软链接一个中央库技能到项目（相对目标，项目整体移动不悬空）。 */
async function linkInto(skillsDir, contentRoot, id) {
  const centralDir = skillDirOf(libraryRootOf(contentRoot), id)
  const target = join(skillsDir, id)
  await mkdir(skillsDir, { recursive: true })
  const linkTarget = relative(skillsDir, centralDir)
  try {
    await symlink(linkTarget, target, 'dir')
    return { mode: 'linked', fallback: false, linkTarget }
  } catch (error) {
    const code = errorCodeOf(error)
    if (!SYMLINK_FALLBACK_CODES.has(code)) throw error
    await copyInto(skillsDir, centralDir, id)
    return { mode: 'copy', fallback: true, linkTarget: '' }
  }
}

/** 复制中央库技能到项目（不跟随符号链接；排除缓存目录由 listSkillFiles 负责）。 */
async function copyInto(skillsDir, centralDir, id) {
  const target = join(skillsDir, id)
  const files = await listSkillFiles(centralDir)
  if (files.length === 0) throw modelError('SKILL_NOT_FOUND', '中央库里这个技能没有文件可发放。')
  try {
    for (const file of files) {
      const full = join(target, file.rel)
      await mkdir(dirname(full), { recursive: true })
      await writeFile(full, file.content)
    }
  } catch (error) {
    await rm(target, { recursive: true, force: true }).catch(() => {})
    throw error
  }
  return { mode: 'copy', fallback: false, linkTarget: '' }
}

/**
 * 把中央库技能安装到项目。
 * @param {{ project: Record<string, any>, contentRoot: string, id: string, mode?: 'link' | 'copy' }} input
 */
export async function installIntoProject(input) {
  const project = input?.project ?? {}
  const contentRoot = String(input?.contentRoot ?? '')
  const id = safeSkillIdOf(input?.id)
  if (id === '') throw modelError('SKILL_INVALID', '技能 id 必须是小写 kebab-case。')
  const skillsDir = typeof project.skillsDir === 'string' ? project.skillsDir : ''
  if (skillsDir === '') throw modelError('SKILL_DIR_INVALID', '模板没有声明技能落点，无法安装。')
  const centralDir = skillDirOf(libraryRootOf(contentRoot), id)
  if ((await pathInfo(centralDir)) === null) throw modelError('SKILL_NOT_FOUND', '中央库里没有这个技能。')
  const target = join(skillsDir, id)
  if ((await pathInfo(target)) !== null) throw modelError('SKILL_EXISTS', '项目里已经有这个技能；要换模式请用「转换」。')
  const mode = input?.mode === 'copy' ? 'copy' : 'link'
  let result
  try {
    result = mode === 'copy' ? await copyInto(skillsDir, centralDir, id) : await linkInto(skillsDir, contentRoot, id)
  } catch (error) {
    throw modelError('SKILL_WRITE_FAILED', '安装技能到项目失败；未留下半成品。')
  }
  return {
    id,
    project: String(project.path ?? ''),
    state: result.mode === 'linked' ? 'linked' : 'copy',
    mode: result.mode,
    fallback: result.fallback,
    linkTarget: result.linkTarget,
  }
}

/** 从项目移除一个技能（链接只摘链接，副本整目录删；幂等）。 */
export async function removeFromProject(input) {
  const project = input?.project ?? {}
  const id = safeSkillIdOf(input?.id)
  if (id === '') throw modelError('SKILL_INVALID', '技能 id 必须是小写 kebab-case。')
  const skillsDir = typeof project.skillsDir === 'string' ? project.skillsDir : ''
  if (skillsDir === '') throw modelError('SKILL_DIR_INVALID', '模板没有声明技能落点。')
  const target = join(skillsDir, id)
  const info = await pathInfo(target)
  if (info === null) return { id, changed: false, state: 'missing' }
  try {
    await rm(target, { recursive: true, force: true })
  } catch {
    throw modelError('SKILL_WRITE_FAILED', '移除项目技能失败；检查目录权限后重试。')
  }
  return { id, changed: true, state: 'missing' }
}

/**
 * 副本 ↔ 链接转换。
 * - copy → linked：内容与中央库一致才允许；不一致需 `force`（先把副本备份到 `.history/project-backups/`）；
 * - linked → copy：摘链接后复制中央库内容；
 * - broken → linked：先清掉断链再建；
 * - missing → installed（按目标模式安装）。
 */
export async function convertProjectSkill(input) {
  const project = input?.project ?? {}
  const contentRoot = String(input?.contentRoot ?? '')
  const id = safeSkillIdOf(input?.id)
  if (id === '') throw modelError('SKILL_INVALID', '技能 id 必须是小写 kebab-case。')
  const skillsDir = typeof project.skillsDir === 'string' ? project.skillsDir : ''
  if (skillsDir === '') throw modelError('SKILL_DIR_INVALID', '模板没有声明技能落点。')
  const targetMode = input?.to === 'copy' ? 'copy' : 'link'
  const state = await entryStateOf({ project, contentRoot, id })
  if (state.state === 'missing') return await installIntoProject({ project, contentRoot, id, mode: targetMode })
  if (state.state === 'broken') {
    await rm(join(skillsDir, id), { recursive: true, force: true }).catch(() => {})
    return await installIntoProject({ project, contentRoot, id, mode: targetMode })
  }
  if (state.state === 'linked' && targetMode === 'link') {
    return { id, project: String(project.path ?? ''), state: 'linked', mode: 'linked', fallback: false, linkTarget: state.linkTarget, changed: false }
  }
  if (state.state === 'copy' && targetMode === 'copy') {
    return { id, project: String(project.path ?? ''), state: 'copy', mode: 'copy', fallback: false, linkTarget: '', changed: false }
  }

  if (targetMode === 'link') {
    const centralDigest = state.digest
    if (state.localDigest !== centralDigest && input?.force !== true) {
      throw modelError('SKILL_LOCAL_CHANGED', '项目副本与中央库内容不同（可能被本项目改过）；要转链接请先确认覆盖（会先备份副本）。')
    }
    if (state.localDigest !== centralDigest) {
      await backupProjectCopy({ contentRoot, project, id, skillsDir })
    }
    await rm(join(skillsDir, id), { recursive: true, force: true })
    const linked = await linkInto(skillsDir, contentRoot, id)
    return {
      id,
      project: String(project.path ?? ''),
      state: linked.mode === 'linked' ? 'linked' : 'copy',
      mode: linked.mode,
      fallback: linked.fallback,
      linkTarget: linked.linkTarget,
      changed: true,
    }
  }

  // linked → copy：先摘链接，再按中央库内容复制（失败时尽力恢复链接）。
  const linkTarget = state.linkTarget
  await rm(join(skillsDir, id), { recursive: true, force: true })
  try {
    const copied = await copyInto(skillsDir, skillDirOf(libraryRootOf(contentRoot), id), id)
    return { id, project: String(project.path ?? ''), state: 'copy', mode: copied.mode, fallback: false, linkTarget: '', changed: true }
  } catch (error) {
    await mkdir(skillsDir, { recursive: true }).catch(() => {})
    if (linkTarget !== '') await symlink(linkTarget, join(skillsDir, id), 'dir').catch(() => {})
    throw modelError('SKILL_WRITE_FAILED', '转换为副本失败；已尝试恢复原链接。')
  }
}

/** 转换前备份项目副本：`<contentRoot>/skills/.history/project-backups/<projectId>/<id>-<vid>/`。 */
async function backupProjectCopy(input) {
  const projectId = safeSkillIdOf(input?.project?.id) || 'project'
  const stamp = versionIdOf(new Date())
  const backupDir = join(libraryRootOf(input?.contentRoot), '.history', 'project-backups', projectId, input.id + '-' + stamp)
  try {
    await mkdir(dirname(backupDir), { recursive: true })
    await cp(join(input.skillsDir, input.id), backupDir, { recursive: true, force: false })
  } catch {
    throw modelError('SKILL_WRITE_FAILED', '备份项目副本失败；为避免丢定制，已中止转换。')
  }
  return { dir: backupDir, stamp }
}
