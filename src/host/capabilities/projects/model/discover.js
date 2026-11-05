/**
 * dsh-vibe-studio — 项目发现（host Model 层）
 *
 * 发现 = 扫描配置的父目录、识别 manifest、给出状态。**只读**，零写入（INV-5）。
 * 清单的权威来源是项目内 manifest（INV-10），这里不维护第二份"被管理项目"名单；
 * 扫描结果只做进程内短缓存（可重建、不入库）。
 */
import { readdir, stat } from 'node:fs/promises'
import { join, resolve, sep } from 'node:path'
import { modelError } from '../../../kernel/errors.js'
import { readManifest } from './manifest.js'

/**
 * target 是否位于 parent 之内（含 parent 自身）。纯字符串运算，不碰文件系统。
 * @param {string} parent
 * @param {string} target
 */
export function isWithin(parent, target) {
  const from = resolve(parent)
  const to = resolve(target)
  if (to === from) return true
  return to.startsWith(from.endsWith(sep) ? from : from + sep)
}

/** 绝对路径校验（错误文案不包含具体路径）。 */
export function assertAbsolutePath(value, field) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw modelError('INVALID_INPUT', field + ' 必须是非空字符串。')
  }
  const path = value.trim()
  if (!path.startsWith('/')) {
    throw modelError('INVALID_INPUT', field + ' 必须是绝对路径。')
  }
  return resolve(path)
}

async function directoryOf(path) {
  try {
    const info = await stat(path)
    return info.isDirectory()
  } catch {
    return false
  }
}

/** 候选目录（未纳管的既有目录）上限：防止把超大父目录整个列给面板。 */
export const MAX_CANDIDATES = 100

/**
 * 扫描父目录下的项目。
 *
 * 返回两段清单（都是只读）：
 *  - projects：有可读 manifest 的项目（被管理；坏 manifest 标 invalid）；
 *  - candidates：**没有 manifest 的既有目录**，供纳管子页选择（R-10）。
 * 判定"谁是项目"仍然只看 manifest（INV-10），candidates 只是"还没被管理"的候选，
 * 不是第二份清单；纳管成功后再扫一次，它自然从 candidates 移到 projects。
 *
 * @param {{ parent: string | null }} options
 */
export async function scanProjects(options) {
  const parent = options.parent
  if (typeof parent !== 'string' || parent === '') {
    return { parent: null, projects: [], candidates: [], warnings: ['未配置项目父目录（config.projectParent）。'] }
  }
  const root = resolve(parent)
  if (!(await directoryOf(root))) {
    return { parent: root, projects: [], candidates: [], warnings: ['项目父目录不存在或不可读。'] }
  }
  let entries
  try {
    entries = await readdir(root, { withFileTypes: true })
  } catch {
    return { parent: root, projects: [], candidates: [], warnings: ['项目父目录不可读。'] }
  }
  const projects = []
  const candidates = []
  const warnings = []
  let candidateOverflow = false
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue
    const path = join(root, entry.name)
    try {
      const found = await readManifest(path)
      if (found === null) {
        // 没有 manifest = 既有但未纳管的目录，进候选清单（纳管子页用）。
        if (candidates.length < MAX_CANDIDATES) candidates.push({ dirName: entry.name, path })
        else candidateOverflow = true
        continue
      }
      projects.push({
        id: found.manifest.id,
        path,
        dirName: entry.name,
        displayName: found.manifest.displayName,
        template: found.manifest.template,
        state: 'ready',
      })
    } catch (error) {
      // 有 manifest 但形状不对：列出来并标 invalid，不因一个坏项目让整个清单失败。
      warnings.push('项目 ' + entry.name + ' 的 manifest 不合法：' + (error?.message ?? '未知原因'))
      projects.push({
        id: entry.name,
        path,
        dirName: entry.name,
        displayName: entry.name,
        template: '',
        state: 'invalid',
      })
    }
  }
  if (candidateOverflow) {
    warnings.push('候选目录超过 ' + MAX_CANDIDATES + ' 个，只列前 ' + MAX_CANDIDATES + ' 个；其余请直接填写目标路径。')
  }
  projects.sort((left, right) => left.dirName.localeCompare(right.dirName))
  candidates.sort((left, right) => left.dirName.localeCompare(right.dirName))
  return { parent: root, projects, candidates, warnings }
}

/**
 * 由单个目录读 manifest 生成一张项目卡（最近项目回退发现用，R-15）。
 * 目录不存在 / 没有 manifest / manifest 不合法时返回 null —— 缓存里的路径不能凭空算作项目。
 * @param {string} target
 */
export async function projectCardOf(target) {
  const path = resolve(target)
  let found = null
  try {
    found = await readManifest(path)
  } catch {
    return null
  }
  if (found === null) return null
  return {
    id: found.manifest.id,
    path,
    dirName: path.split(sep).filter(Boolean).pop() ?? '',
    displayName: found.manifest.displayName,
    template: found.manifest.template,
    state: 'ready',
  }
}

/**
 * 看一个具体目录：是否存在、被不被管理、manifest 是否合法。只读。
 * @param {{ target: string, parent?: string | null }} options
 */
export async function inspectProject(options) {
  const target = resolve(options.target)
  let info
  try {
    info = await stat(target)
  } catch {
    throw modelError('NOT_FOUND', '目标目录不存在。')
  }
  if (!info.isDirectory()) throw modelError('NOT_A_PROJECT', '目标不是目录。')
  let found = null
  let manifestError = ''
  try {
    found = await readManifest(target)
  } catch (error) {
    manifestError = error?.message ?? 'manifest 不合法'
  }
  return {
    path: target,
    managed: found !== null,
    manifest: found === null ? null : found.manifest,
    manifestError,
    dirName: target.split(sep).filter(Boolean).pop() ?? '',
  }
}
