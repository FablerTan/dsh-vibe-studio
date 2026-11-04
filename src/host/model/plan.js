/**
 * dsh-vibe-studio — 计划生成（host Model 层）
 *
 * 计划 = 只读的"将要发生什么"：目标目录、模板、将写 / 将跳过的文件、git 动作、警告。
 * **本模块零写入**（INV-5）：只读模板与目标目录现状，产出计划与摘要。
 *
 * 摘要 digest 覆盖文件相对路径、动作、内容哈希与 git 动作：
 * apply 必须带上同一摘要，服务端重算计划后比对，不一致即 PLAN_STALE。
 * 这样"用户看到的计划"与"真正执行的动作"是同一份（也顺手挡住计划与执行之间的目录变化）。
 */
import { createHash } from 'node:crypto'
import { lstat, readdir, stat } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { modelError } from './errors.js'
import { assertAbsolutePath, inspectProject, isWithin } from './discover.js'
import {
  MANIFEST_FILENAME,
  isValidId,
  normalizeManifest,
  serializeManifest,
} from './manifest.js'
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

/** 计划摘要：只覆盖"会落盘的事实"，不覆盖警告文案。 */
export function digestOfPlan(plan) {
  const canonical = {
    kind: plan.kind,
    target: plan.target,
    template: plan.template,
    // 只有会落盘的文件才把内容哈希计入摘要：skip 项不写盘，内容不构成事实。
    files: plan.files.map((file) => ({ rel: file.rel, action: file.action, sha256: file.sha256 ?? null })),
    manifest: { action: plan.manifest.action, sha256: plan.manifest.action === 'write' ? plan.manifest.sha256 : null },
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
 *   templatesRoot: string,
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
  const variables = deriveTemplateVariables({ id, displayName, createdAt, meta })
  const contents = new Map()
  const files = []
  for (const file of loaded.files) {
    const rendered = renderTemplate(file.content, variables)
    contents.set(file.rel, rendered)
    const fileExists = await exists(join(target, file.rel))
    files.push({
      rel: file.rel,
      action: fileExists ? 'skip' : 'write',
      ...(fileExists ? { reason: '已存在，零覆盖' } : { sha256: hashOf(rendered) }),
    })
  }

  const gitEnabled = input.git !== false
  const manifestObject = normalizeManifest({
    id,
    displayName,
    template,
    skills: Array.isArray(input.skills) ? input.skills.filter((item) => typeof item === 'string') : [],
    git: { enabled: gitEnabled, hooks: gitEnabled ? ['pre-commit'] : [] },
    createdAt,
  })
  const manifestText = serializeManifest(manifestObject)
  const manifestExists = await exists(join(target, MANIFEST_FILENAME))
  const warnings = []
  let manifestAction = 'write'
  if (manifestExists) {
    manifestAction = 'skip'
    const found = kind === 'adopt' ? await inspectProject({ target }) : null
    if (found !== null && found.manifest === null && found.manifestError !== '') {
      warnings.push('目标已有 manifest 但不合法，按零覆盖跳过：' + found.manifestError)
    }
  }

  const hasGit = await exists(join(target, '.git'))
  const hasHook = await exists(join(target, '.git', 'hooks', 'pre-commit'))
  const git = {
    enabled: gitEnabled,
    init: gitEnabled && !hasGit,
    hook: gitEnabled && !hasHook,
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
    manifest: { filename: MANIFEST_FILENAME, action: manifestAction, value: manifestObject, sha256: hashOf(manifestText) },
    git,
    warnings,
  }
  plan.digest = digestOfPlan(plan)
  return { plan, contents }
}
