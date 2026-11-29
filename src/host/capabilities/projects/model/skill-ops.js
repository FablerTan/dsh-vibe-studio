/**
 * dsh-vibe-studio — 项目技能副本的落盘动作（host projects Model 层，0090 / R-91）
 *
 * 只在用户于技能区块点击动作时调用（INV-5 例外）：
 *  - install：从基础库复制一份新副本（目标已存在 = 冲突，不覆盖）；
 *  - update：把未定制的副本更新到基础库当前版本（内容摘要不一致 → 409；已定制 → 需 reset）；
 *  - reset：用基础库覆盖（用户显式确认；仍校验摘要防止并发覆盖）；
 *  - delete：删除副本目录（不跟随符号链接，幂等）；
 *  - mark：把副本版本改成「项目 id+基线」（声明本项目定制）。
 *
 * 路径安全：id 必须是 kebab-case，目标必须落在模板声明的技能落点之内；
 * 所有写动作都以读面给的内容摘要做乐观并发校验（与旁注 D46 同模式）。
 */
import { lstat, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve, sep } from 'node:path'
import { modelError } from '../../../kernel/errors.js'
import { withVersion } from '../../../kernel/skill-files.js'
import {
  SKILL_ID_PATTERN,
  digestOfSkillFiles,
  expandSkillFiles,
  parseSkillVersion,
  readSkillDigest,
  readSkillMeta,
} from './skills.js'

/** 解析副本目录；id 非法或其结果越出落点一律拒绝。 */
function targetOf(dir, id) {
  const value = typeof id === 'string' ? id.trim() : ''
  if (!SKILL_ID_PATTERN.test(value)) throw modelError('INVALID_INPUT', '技能 id 必须是小写 kebab-case。')
  const root = resolve(dir)
  const target = resolve(root, value)
  if (target !== join(root, value) || !target.startsWith(root + sep)) {
    throw modelError('SKILL_DIR_INVALID', '技能目标路径越界（只允许落在模板声明的技能目录内）。')
  }
  return target
}

/** lstat 包装：不存在返回 null，其它错误原样抛。 */
async function pathInfo(path) {
  try {
    return await lstat(path)
  } catch (error) {
    if (error !== null && typeof error === 'object' && error.code === 'ENOENT') return null
    throw error
  }
}

/** 把非领域错误包成稳定 code（保留可预期错误的 code）。 */
function writeFailure(error, message) {
  if (error !== null && typeof error === 'object' && typeof error.code === 'string' && /^[A-Z0-9_]+$/.test(error.code)) return error
  const detail = error !== null && typeof error === 'object' && typeof error.message === 'string'
    ? String(error.message).split('\n')[0]
    : ''
  return modelError('SKILL_WRITE_FAILED', message + (detail === '' ? '' : '（' + detail + '）'))
}

/** 写一个技能的全部文件；flag = wx 时零覆盖。 */
async function writeFiles(target, files, flag) {
  for (const file of files) {
    const full = join(target, file.rel)
    await mkdir(dirname(full), { recursive: true })
    await writeFile(full, file.content, flag === undefined ? 'utf8' : { flag, encoding: 'utf8' })
  }
}

/** 从下往上删掉空目录（更新后清理已不存在的 references 等）。 */
async function pruneEmptyDirs(dir) {
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const child = join(dir, entry.name)
    await pruneEmptyDirs(child)
    try {
      if ((await readdir(child)).length === 0) await rm(child, { recursive: true, force: true })
    } catch {
      /* 目录已消失：忽略 */
    }
  }
}

/** 安装一个基础库技能到项目（新目录，零覆盖）。 */
export async function installSkill(input) {
  const target = targetOf(input.dir, input.id)
  const info = await pathInfo(target)
  if (info !== null) {
    throw modelError('SKILL_EXISTS', '项目里已经有这个技能的副本；要更新请用「更新」，要覆盖定制请用「重置」。')
  }
  const files = await expandSkillFiles(input.skillsRoot, input.id)
  if (files.length === 0) throw modelError('SKILL_NOT_FOUND', '基础库里没有可复制的技能文件。')
  try {
    await writeFiles(target, files, 'wx')
  } catch (error) {
    await rm(target, { recursive: true, force: true }).catch(() => {})
    throw writeFailure(error, '写入技能副本失败')
  }
  return { id: input.id, digest: digestOfSkillFiles(files), changed: true }
}

/** 更新 / 重置一个已安装副本。 */
export async function updateSkill(input) {
  const target = targetOf(input.dir, input.id)
  const info = await pathInfo(target)
  if (info === null) throw modelError('SKILL_NOT_FOUND', '项目里没有这个技能的副本；先安装再更新。')
  if (info.isSymbolicLink() || !info.isDirectory()) {
    throw modelError('SKILL_DIR_INVALID', '技能副本不是真实目录（可能是旧版链接），请先手工清理。')
  }
  const currentDigest = await readSkillDigest(input.dir, input.id)
  if (typeof input.digest !== 'string' || input.digest === '' || input.digest !== currentDigest) {
    throw modelError('SKILL_STALE', '副本在读取后发生变化，请刷新后再试。')
  }
  const meta = await readSkillMeta(input.dir, input.id)
  const parsed = parseSkillVersion(meta.version)
  const modified = parsed.kind === 'fork' && input.projectId !== '' && parsed.projectId === input.projectId
  if (modified && input.overwrite !== true) {
    throw modelError('SKILL_LOCAL_CHANGED', '这个副本已被本项目定制；要覆盖请用「重置为插件版本」。')
  }
  const files = await expandSkillFiles(input.skillsRoot, input.id)
  if (files.length === 0) throw modelError('SKILL_NOT_FOUND', '基础库里没有可复制的技能文件。')
  const previous = await expandSkillFiles(input.dir, input.id)
  try {
    await writeFiles(target, files)
    const keep = new Set(files.map((file) => file.rel))
    for (const file of previous) {
      if (keep.has(file.rel)) continue
      await rm(join(target, file.rel), { force: true })
    }
    await pruneEmptyDirs(target)
  } catch (error) {
    throw writeFailure(error, '更新技能副本失败')
  }
  return { id: input.id, digest: digestOfSkillFiles(files), changed: true }
}

/** 删除一个副本（幂等；不跟随符号链接）。 */
export async function deleteSkill(input) {
  const target = targetOf(input.dir, input.id)
  const info = await pathInfo(target)
  if (info === null) return { id: input.id, changed: false }
  try {
    await rm(target, { recursive: true, force: true })
  } catch (error) {
    throw writeFailure(error, '删除技能副本失败')
  }
  return { id: input.id, changed: true }
}

/** 把副本标记为本项目定制：版本改成「项目 id+基线」（只改 frontmatter 一行）。 */
export async function markSkillCustom(input) {
  const target = targetOf(input.dir, input.id)
  const info = await pathInfo(target)
  if (info === null || info.isSymbolicLink() || !info.isDirectory()) {
    throw modelError('SKILL_NOT_FOUND', '项目里没有这个技能的副本，不能标记定制。')
  }
  if (!SKILL_ID_PATTERN.test(input.projectId)) {
    throw modelError('INVALID_INPUT', '项目 id 不合法，无法写入定制版本。')
  }
  const currentDigest = await readSkillDigest(input.dir, input.id)
  if (typeof input.digest !== 'string' || input.digest === '' || input.digest !== currentDigest) {
    throw modelError('SKILL_STALE', '副本在读取后发生变化，请刷新后再试。')
  }
  const meta = await readSkillMeta(input.dir, input.id)
  const parsed = parseSkillVersion(meta.version)
  if (parsed.kind === 'fork' && parsed.projectId === input.projectId) {
    return { id: input.id, digest: currentDigest, changed: false }
  }
  const baseline = parsed.kind === 'unknown'
    ? (typeof input.baseVersion === 'string' ? input.baseVersion : '')
    : parsed.version
  if (baseline === '') throw modelError('SKILL_INVALID', '这个副本没有可用的基线版本，无法标记定制。')
  let text
  try {
    text = await readFile(join(target, 'SKILL.md'), 'utf8')
  } catch (error) {
    throw writeFailure(error, '读取技能正文失败')
  }
  try {
    await writeFile(join(target, 'SKILL.md'), withVersion(text, input.projectId + '+' + baseline), 'utf8')
  } catch (error) {
    throw writeFailure(error, '写入定制版本失败')
  }
  return { id: input.id, digest: await readSkillDigest(input.dir, input.id), changed: true }
}
