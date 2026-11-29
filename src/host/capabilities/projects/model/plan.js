/**
 * dsh-vibe-studio — 计划生成（host Model 层）
 *
 * 计划 = 只读的"将要发生什么"：目标目录、模板、将写 / 将跳过的文件、技能文件与链接、git 动作、警告。
 * **本模块零写入**（INV-5）：只读模板、技能资产与目标目录现状，产出计划与摘要。
 *
 * 摘要 digest 覆盖文件相对路径、动作、内容哈希、现有内容哈希、链接目标与 git 动作：
 * apply 必须带上同一摘要，服务端重算计划后比对，不一致即 PLAN_STALE。
 * 这样"用户看到的计划"与"真正执行的动作"是同一份（也顺手挡住计划与执行之间的目录变化）。
 *
 * 内容冲突（0031 / D35）：同名且已存在的文件做只读比对，把「已存在」拆成三种事实——
 * 内容一致（skip）/ 内容不一致（conflict，可授权覆盖）/ 不是普通文件（conflict，不可覆盖）。
 * 默认仍零覆盖：计划只给事实，覆盖与否由用户在预览里逐项勾选、apply 带白名单决定。
 *
 * 技能（0008 / D19，0060 / R-64 起按模板分两种口径）：
 *  - 0090 / R-91 起三个模板都 `copy`：把所选技能复制成真实目录（排除缓存），项目副本即发放事实；
 *    模板若声明 `skills.linkDir` 仍会建相对发现链接（当前没有模板使用）。
 * 纳管已有 manifest 的项目默认不动 manifest（skip），只有用户显式 `mergeManifest: true` 时才合并 skills（计划标 update）。
 */
import { createHash } from 'node:crypto'
import { lstat, readdir, readFile, stat } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'
import { modelError } from '../../../kernel/errors.js'
import { assertAbsolutePath } from '../../../kernel/paths.js'
import { inspectProject, isWithin } from './discover.js'
import {
  MANIFEST_FILENAME,
  isValidId,
  normalizeManifest,
  serializeManifest,
} from './manifest.js'
import { expandSkillFiles, loadSkillCatalog, skillTargetRelOf, skillsRootOf } from './skills.js'
import { rootsOf } from './content.js'
import { loadTemplate, renderTemplate } from './template.js'
import { deriveTemplateVariables } from './template-variables.js'

/** 默认模板（DSH 插件最小骨架）。 */
export const DEFAULT_TEMPLATE = 'dsh-plugin'

async function exists(path) {
  try {
    await lstat(path)
    return true
  } catch {
    return false
  }
}

/**
 * 中央库（用户根，不含种子）里的技能目录；没有返回空串（R-107 / 提案 0105）。
 * 只认真实目录：符号链接 / 缺失 / 没有 `SKILL.md` 都按「不在中央库」处理（回退复制）。
 */
async function centralSkillDirOf(userSkillsRoot, id) {
  if (typeof userSkillsRoot !== 'string' || userSkillsRoot === '') return ''
  const dir = join(userSkillsRoot, id)
  try {
    const info = await lstat(dir)
    if (!info.isDirectory() || info.isSymbolicLink()) return ''
    await stat(join(dir, 'SKILL.md'))
    return dir
  } catch {
    return ''
  }
}

async function isDirectory(path) {
  try {
    return (await stat(path)).isDirectory()
  } catch {
    return false
  }
}

async function isEmptyDirectory(path) {
  try {
    return (await readdir(path)).length === 0
  } catch {
    return false
  }
}

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function optionalString(value) {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : ''
}

function hashOf(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}

function hashOfBytes(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

/** 内容比对读取上限：超过就只判「内容不一致」、不读内容（计划阶段不读大文件）。 */
const MAX_COMPARE_BYTES = 1024 * 1024

/**
 * 同名文件判定（模板文件与技能文件共用这一份口径，INV-1）：
 *  - 不存在 → write；
 *  - 非普通文件（符号链接 / 目录 / FIFO…）→ conflict 且 writable=false，不读内容；
 *  - 普通文件 → 读内容算 sha256（≤ 1 MiB）：一致 → skip；不一致 → conflict。
 *    **不论大小是否相同都读**：`existingSha256` 进摘要，预览后内容被改（哪怕改成同大小）也会
 *    PLAN_STALE，不会覆盖用户没见过的内容（D35）。
 *  - 超过上限 / 读失败 → 只降级为「未比对内容」，绝不让计划失败（INV-3）；apply 退化为比大小。
 * @param {string} path 目标文件绝对路径
 * @param {string} rendered 计划要写入的渲染内容
 * @returns {Promise<Record<string, any>>}
 */
async function describeExistingFile(path, rendered) {
  let info = null
  try {
    info = await lstat(path)
  } catch {
    info = null
  }
  const sha256 = hashOf(rendered)
  if (info === null) return { action: 'write', sha256 }
  const size = typeof info.size === 'number' ? info.size : 0
  if (!info.isFile()) {
    return {
      action: 'conflict',
      sha256,
      size,
      writable: false,
      reason: '已存在但不是普通文件，不能覆盖',
    }
  }
  if (size > MAX_COMPARE_BYTES) {
    return { action: 'conflict', sha256, size, writable: true, reason: '文件较大，未比对内容' }
  }
  let existing = null
  try {
    existing = await readFile(path)
  } catch {
    existing = null
  }
  if (existing === null) {
    return { action: 'conflict', sha256, size, writable: true, reason: '文件不可读，未比对内容' }
  }
  const existingSha256 = hashOfBytes(existing)
  if (existingSha256 === sha256) return { action: 'skip', reason: '已存在，内容一致' }
  return {
    action: 'conflict',
    sha256,
    existingSha256,
    size,
    writable: true,
    reason: '已存在，内容不一致',
  }
}

/** 去重并保持顺序。 */
function uniqueStrings(values) {
  const out = []
  for (const value of values) {
    if (typeof value === 'string' && value !== '' && !out.includes(value)) out.push(value)
  }
  return out
}

/** 有序列表的集合相等（skills 顺序按声明顺序稳定）。 */
function sameSkills(left, right) {
  return left.length === right.length && left.every((item, index) => item === right[index])
}

/** 计划摘要：只覆盖"会落盘的事实"，不覆盖警告文案。 */
export function digestOfPlan(plan) {
  const manifestWrites = plan.manifest.action === 'write' || plan.manifest.action === 'update'
  const canonical = {
    kind: plan.kind,
    target: plan.target,
    template: plan.template,
    // 只有会落盘的文件才把内容哈希计入摘要；skip 项不写盘，内容不构成事实。
    // existingSha256 只对冲突项存在：冲突文件的内容一变，摘要就变 → apply 判 PLAN_STALE。
    files: plan.files.map((file) => ({
      rel: file.rel,
      action: file.action,
      sha256: file.sha256 ?? null,
      existingSha256: file.existingSha256 ?? null,
    })),
    links: (Array.isArray(plan.links) ? plan.links : []).map((link) => ({ rel: link.rel, target: link.target, action: link.action })),
    manifest: { action: plan.manifest.action, sha256: manifestWrites ? plan.manifest.sha256 : null },
    git: plan.git,
  }
  return hashOf(JSON.stringify(canonical))
}

/**
 * 生成计划。
 * @param {{
 *   kind: 'create' | 'adopt',
 *   input: Record<string, unknown>,
 *   config: { projectParent?: string | null },
 *   templatesRoot: string | string[]（生效根列表；用户根在前）,
 *   skillsRoot?: string | string[],
 *   now?: () => string,
 * }} options
 * @returns {Promise<{ plan: Record<string, any>, contents: Map<string, string> }>}
 */
export async function buildPlan(options) {
  const kind = options.kind
  if (kind !== 'create' && kind !== 'adopt') {
    throw modelError('INVALID_INPUT', 'kind 只能是 create 或 adopt。')
  }
  const input = asRecord(options.input)
  const config = options.config ?? {}
  const now = typeof options.now === 'function' ? options.now : () => new Date().toISOString()
  const configuredParent = optionalString(config.projectParent) === ''
    ? null
    : resolve(optionalString(config.projectParent))
  // 技能根列表（R-104）：调用方给的就是生效根；缺省退回种子根。
  const givenSkillsRoots = rootsOf(options.skillsRoot)
  const skillsRoot = givenSkillsRoots.length > 0 ? givenSkillsRoots : rootsOf(skillsRootOf())

  let target
  let id
  let displayName
  let template
  let createdAt
  let parent = configuredParent

  if (kind === 'create') {
    id = optionalString(input.id)
    if (!isValidId(id)) {
      throw modelError('INVALID_INPUT', '项目 id 必须是小写 kebab-case（如 my-plugin）。')
    }
    displayName = optionalString(input.displayName)
    if (displayName === '') throw modelError('INVALID_INPUT', '缺少项目显示名称（displayName）。')
    const parentInput = optionalString(input.parent) === '' ? null : assertAbsolutePath(input.parent, 'parent')
    parent = parentInput ?? configuredParent
    if (parent === null) {
      throw modelError('INVALID_INPUT', '未配置项目父目录：请在输入里给出 parent，或配置 config.projectParent。')
    }
    if (configuredParent !== null && parentInput !== null && !isWithin(configuredParent, parentInput)) {
      throw modelError('INVALID_INPUT', '目标位置必须在配置的项目父目录内。')
    }
    if (!(await isDirectory(parent))) {
      throw modelError('INVALID_INPUT', '目标父目录不存在；请先创建父目录。')
    }
    target = join(parent, id)
    if (!isWithin(parent, target)) {
      throw modelError('INVALID_INPUT', '目标路径越界，已拒绝。')
    }
    let info = null
    try {
      info = await stat(target)
    } catch {
      info = null
    }
    if (info !== null) {
      if (!info.isDirectory() || !(await isEmptyDirectory(target))) {
        throw modelError('TARGET_EXISTS', '目标目录已存在且非空；请换一个项目名，或对已有目录使用「纳管」。')
      }
    }
    template = optionalString(input.template) || DEFAULT_TEMPLATE
    createdAt = now()
  } else {
    target = assertAbsolutePath(input.path, 'path')
    const found = await inspectProject({ target, parent: configuredParent })
    if (configuredParent !== null && !isWithin(configuredParent, target)) {
      throw modelError('INVALID_INPUT', '目标位置必须在配置的项目父目录内。')
    }
    if (found.manifest !== null) {
      id = found.manifest.id
      displayName = found.manifest.displayName
      template = found.manifest.template
      createdAt = found.manifest.createdAt
      parent = resolve(target, '..')
    } else {
      id = found.dirName
      if (!isValidId(id)) {
        throw modelError('INVALID_INPUT', '目录名不是合法项目 id（小写 kebab-case）；请改名后重试。')
      }
      displayName = optionalString(input.displayName) || id
      template = optionalString(input.template) || DEFAULT_TEMPLATE
      createdAt = now()
      parent = resolve(target, '..')
    }
  }

  const loaded = await loadTemplate(options.templatesRoot, template)
  const meta = loaded.meta
  const skillsDir = meta.skills.dir
  // 落点语义（0090 / R-91）：三个模板都复制真实目录（项目副本即发放事实）；
  // 模板若声明 linkDir 仍会建发现链接（当前没有模板使用，保留通用支持）。
  const linkDir = typeof meta.skills.linkDir === 'string' ? meta.skills.linkDir : ''
  const linkBase = typeof meta.skills.linkTarget === 'string' && meta.skills.linkTarget !== ''
    ? meta.skills.linkTarget
    : '../../' + skillsDir

  // —— 技能选择与 manifest 口径（B 加强版：默认不改 manifest，显式 mergeManifest 才合并）——
  const catalog = await loadSkillCatalog(skillsRoot)
  const requestedSkills = uniqueStrings(
    Array.isArray(input.skills) ? input.skills.map((item) => (typeof item === 'string' ? item.trim() : '')) : [],
  )
  const unknownSkills = requestedSkills.filter((skillId) => !catalog.some((skill) => skill.id === skillId))
  if (unknownSkills.length > 0) {
    throw modelError('INVALID_INPUT', '未知技能：' + unknownSkills.join(' / ') + '（可用：' + (catalog.map((skill) => skill.id).join(' / ') || '无') + '）。')
  }

  const manifestExists = await exists(join(target, MANIFEST_FILENAME))
  const found = kind === 'adopt' ? await inspectProject({ target }) : null
  const existingValid = found !== null && found.manifest !== null
  const existingSkills = existingValid ? found.manifest.skills : []
  const mergeManifest = input.mergeManifest === true
  const warnings = []
  let finalSkills
  let installSkills
  let manifestAction = 'write'

  if (manifestExists) {
    if (existingValid) {
      finalSkills = mergeManifest ? uniqueStrings([...existingSkills, ...requestedSkills]) : existingSkills
      manifestAction = mergeManifest && !sameSkills(finalSkills, existingSkills) ? 'update' : 'skip'
      if (!mergeManifest && requestedSkills.some((skillId) => !existingSkills.includes(skillId))) {
        warnings.push('所选技能未合并进 manifest（未勾选「同时合并 manifest.skills」）；技能目录仍会补齐，manifest 保持不变。')
      }
      // 补齐已声明技能 + 本次新增（零覆盖）。
      installSkills = uniqueStrings([...existingSkills, ...requestedSkills])
    } else {
      finalSkills = requestedSkills
      manifestAction = 'skip'
      if (found !== null && found.manifest === null && found.manifestError !== '') {
        warnings.push('目标已有 manifest 但不合法，按零覆盖跳过：' + found.manifestError)
      }
      installSkills = requestedSkills
    }
  } else {
    finalSkills = requestedSkills
    manifestAction = 'write'
    installSkills = requestedSkills
  }

  // 中央库已有的技能 → 项目里建相对软链接（R-107）；种子 / 未导入的仍复制真实目录。
  const skillRoots = rootsOf(skillsRoot)
  const centralRoot = skillRoots.length > 0 ? skillRoots[0] : ''
  const centralIds = new Set()
  for (const skillId of installSkills) {
    if ((await centralSkillDirOf(centralRoot, skillId)) !== '') centralIds.add(skillId)
  }

  const variables = deriveTemplateVariables({ id, displayName, createdAt, meta })
  variables.skillsSource = installSkills.length === 0 ? '（未选择技能）' : 'dsh-vibe-studio 内置技能（src/assets/skills）'
  variables.skillsMode = installSkills.length === 0
    ? '（未安装）'
    : centralIds.size > 0
      ? '中央库已有的技能用相对软链接（共用正文）；其余拷贝真实目录'
      : linkDir === ''
        ? '拷贝真实目录（随项目入库）'
        : '拷贝真实目录 + ' + linkDir + ' 相对链接'

  const contents = new Map()
  const files = []
  for (const file of loaded.files) {
    const rendered = renderTemplate(file.content, variables)
    contents.set(file.rel, rendered)
    files.push({ rel: file.rel, ...(await describeExistingFile(join(target, file.rel), rendered)) })
  }

  /** 计划里的链接（中央库技能 + 模板声明 linkDir 的发现链接；同一 rel 只留首条）。 */
  const links = []
  const linkedRels = new Set()

  // —— 技能文件（R-107：中央库已有的技能建**相对软链接**；其余仍复制真实目录）——
  // 链接 = 项目共用中央库正文（改一次、所有链接项目下一次会话看到新内容）；种子 / 未导入的技能仍复制。
  for (const skillId of installSkills) {
    if (centralIds.has(skillId)) {
      const centralDir = join(centralRoot, skillId)
      const rel = skillTargetRelOf(skillsDir, skillId, '')
      const linkExists = await exists(join(target, rel))
      links.push({ rel, target: relative(join(target, skillsDir), centralDir), action: linkExists ? 'skip' : 'write' })
      linkedRels.add(rel)
      continue
    }
    const expanded = await expandSkillFiles(skillsRoot, skillId)
    if (expanded.length === 0) {
      warnings.push('技能 ' + skillId + ' 没有可复制文件（目录缺失或为空），已跳过。')
      continue
    }
    for (const skillFile of expanded) {
      const rel = skillTargetRelOf(skillsDir, skillId, skillFile.rel)
      contents.set(rel, skillFile.content)
      files.push({ rel, ...(await describeExistingFile(join(target, rel), skillFile.content)) })
    }
  }

  // 冲突汇总（0031 / D35）：只给事实与默认口径，覆盖与否由用户在预览里逐项决定。
  const conflictCount = files.filter((file) => file.action === 'conflict').length
  if (conflictCount > 0) {
    warnings.push(
      '发现 ' + conflictCount + ' 个同名文件与模板内容不一致：默认不覆盖；如需覆盖，请在预览里逐项勾选。',
    )
  }

  // —— 技能发现链接（模板声明 linkDir 时；相对链接，项目整体移动不悬空）——
  if (linkDir !== '') {
    for (const skillId of installSkills) {
      const rel = linkDir + '/' + skillId
      if (linkedRels.has(rel)) continue
      const linkTarget = linkBase + '/' + skillId
      const linkExists = await exists(join(target, rel))
      links.push({ rel, target: linkTarget, action: linkExists ? 'skip' : 'write' })
      linkedRels.add(rel)
    }
  }

  const gitEnabled = input.git !== false
  const manifestObject = normalizeManifest({
    id,
    displayName,
    template,
    skills: finalSkills,
    git: { enabled: gitEnabled, hooks: gitEnabled ? ['pre-commit', 'post-commit'] : [] },
    createdAt,
  })
  const manifestText = serializeManifest(manifestObject)

  const hasGit = await exists(join(target, '.git'))
  const hasHook = await exists(join(target, '.git', 'hooks', 'pre-commit'))
  const hasPostHook = await exists(join(target, '.git', 'hooks', 'post-commit'))
  const git = {
    enabled: gitEnabled,
    init: gitEnabled && !hasGit,
    hook: gitEnabled && !hasHook,
    postHook: gitEnabled && !hasPostHook,
  }

  const plan = {
    kind,
    id,
    displayName,
    template,
    templateLabel: meta.label,
    parent: parent === null ? null : parent,
    target,
    variables,
    files,
    links,
    skills: finalSkills,
    manifest: { filename: MANIFEST_FILENAME, action: manifestAction, value: manifestObject, sha256: hashOf(manifestText) },
    git,
    warnings,
  }
  plan.digest = digestOfPlan(plan)
  return { plan, contents }
}
