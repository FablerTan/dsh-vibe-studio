/**
 * dsh-vibe-studio — 关联项目声明与解析（host Model 层，R-88 / 提案 0086）
 *
 * 「关联项目」是项目自己的事实：写在项目锚点 `vibe-studio.json` 的可选 `related` 数组里，
 * 插件只读（INV-5 不放宽：工具只写本机任务库，不写项目目录）。
 *
 * 形状（未知字段由 manifest 原样保留，这里只读 `related`）：
 *   related: [{ "path": "../other-project", "id": "other-project", "label": "对方项目" }]
 *  - `path` 必填，相对项目根或绝对路径；
 *  - `id` / `label` 可选；`id` 给了就必须与目标 manifest 的 id 一致；
 *  - 目标必须是「被管理项目」（有可读 manifest），否则只记 issue、不作为可用目标。
 *
 * 纪律：
 *  - 纯读、容错：坏条目 / 不存在路径 / 未纳管 / id 不一致都只收敛成 issue，不抛给读面（INV-3）；
 *  - 目标解析只在 host 这一份（INV-1）：项目详情读面、agent 工具共用；
 *  - 不跟随符号链接做安全判断（只读 manifest，写入面不在这里）。
 */
import { dirname, resolve } from 'node:path'
import { readManifest } from './manifest.js'

/** 单项目最多声明多少条关联（防止把超大清单塞进 manifest / 读面）。 */
export const RELATED_MAX = 20

/** 向上找项目锚点的最大层数（会话 cwd 可能在项目子目录里）。 */
export const PROJECT_ROOT_MAX_DEPTH = 12

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null
}

function asString(value) {
  return typeof value === 'string' ? value : ''
}

function messageOf(error) {
  if (error === null || error === undefined) return ''
  if (typeof error === 'object' && typeof error.message === 'string' && error.message !== '') return error.message
  return String(error)
}

/**
 * 把 manifest 里的 `related` 归一化成条目 + issue。纯函数，不碰文件系统。
 * @param {unknown} raw
 * @returns {{ entries: Array<{ path: string, id: string | null, label: string | null }>, issues: Array<{ code: string, message: string }> }}
 */
export function normalizeRelatedEntries(raw) {
  if (raw === undefined || raw === null) return { entries: [], issues: [] }
  if (!Array.isArray(raw)) {
    return { entries: [], issues: [{ code: 'RELATED_INVALID', message: 'related 必须是数组。' }] }
  }
  const entries = []
  const issues = []
  for (const item of raw) {
    if (entries.length >= RELATED_MAX) {
      issues.push({ code: 'RELATED_TOO_MANY', message: '关联项目最多 ' + String(RELATED_MAX) + ' 条，多余条目已忽略。' })
      break
    }
    const record = asRecord(item)
    if (record === null) {
      issues.push({ code: 'RELATED_INVALID', message: 'related 的条目必须是对象。' })
      continue
    }
    const path = asString(record.path).trim()
    if (path === '') {
      issues.push({ code: 'RELATED_INVALID', message: 'related 的条目缺少 path。' })
      continue
    }
    const id = asString(record.id).trim()
    const label = asString(record.label).trim()
    entries.push({ path, id: id === '' ? null : id, label: label === '' ? null : label })
  }
  return { entries, issues }
}

/**
 * 解析项目的关联目标（读目标 manifest，逐条给可用状态）。
 * @param {string} root 来源项目根目录（绝对路径）
 * @param {unknown} raw manifest 里的 related 原值
 * @returns {Promise<{ related: Array<{ path: string, declaredPath: string, id: string, displayName: string, label: string, ok: boolean, error: string }>, relatedError: string }>}
 */
export async function resolveRelatedTargets(root, raw) {
  const base = asString(root).trim()
  if (base === '') return { related: [], relatedError: '项目路径缺失，无法解析关联项目。' }
  const normalized = normalizeRelatedEntries(raw)
  const related = []
  const issues = [...normalized.issues]
  const seen = new Set()
  for (const entry of normalized.entries) {
    const path = resolve(base, entry.path)
    if (path === resolve(base)) {
      issues.push({ code: 'RELATED_SELF', message: '关联项目不能指向项目自己：' + entry.path })
      continue
    }
    if (seen.has(path)) {
      issues.push({ code: 'RELATED_DUPLICATE', message: '关联项目重复声明：' + entry.path })
      continue
    }
    seen.add(path)
    let found = null
    let error = ''
    try {
      found = await readManifest(path)
    } catch (failure) {
      error = '目标项目的 vibe-studio.json 无法读取或格式不正确：' + messageOf(failure)
    }
    if (error === '' && found === null) error = '目标目录没有 vibe-studio.json（还不是被管理项目）。'
    if (error === '' && entry.id !== null && entry.id !== found.manifest.id) {
      error = '声明的 id 与目标项目 manifest 不一致（实际是 ' + found.manifest.id + '）。'
    }
    related.push({
      path,
      declaredPath: entry.path,
      id: found === null ? (entry.id ?? '') : found.manifest.id,
      displayName: found === null ? '' : found.manifest.displayName,
      label: entry.label ?? (found === null ? '' : found.manifest.displayName),
      ok: error === '',
      error,
    })
  }
  const relatedError = issues.length === 0
    ? ''
    : issues[0].message + (issues.length > 1 ? '（共 ' + String(issues.length) + ' 条问题）' : '')
  return { related, relatedError }
}

/**
 * 从任意目录向上找最近的被管理项目（锚点 `vibe-studio.json`，INV-10）。
 * @param {string} cwd
 * @param {{ maxDepth?: number }} [options]
 * @returns {Promise<{ ok: true, project: { id: string, displayName: string, path: string, raw: Record<string, unknown> } } | { ok: false, code: string, message: string }>}
 */
export async function findProjectOf(cwd, options) {
  const start = asString(cwd).trim()
  if (start === '') {
    return { ok: false, code: 'TODO_NOT_IN_PROJECT', message: '当前会话没有工作目录；无法定位项目。' }
  }
  const maxDepth = Number.isInteger(options?.maxDepth) && options.maxDepth >= 0
    ? options.maxDepth
    : PROJECT_ROOT_MAX_DEPTH
  let dir = resolve(start)
  for (let depth = 0; depth <= maxDepth; depth += 1) {
    let found = null
    try {
      found = await readManifest(dir)
    } catch (error) {
      return {
        ok: false,
        code: 'TODO_PROJECT_INVALID',
        message: '项目锚点无法读取或格式不正确：' + messageOf(error),
      }
    }
    if (found !== null) {
      return {
        ok: true,
        project: {
          id: found.manifest.id,
          displayName: found.manifest.displayName,
          path: dir,
          raw: found.raw,
        },
      }
    }
    const parent = dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  return {
    ok: false,
    code: 'TODO_NOT_IN_PROJECT',
    message: '当前会话不在被管理项目里（向上没有找到 vibe-studio.json）；请在工作台纳管该目录，或在项目根启动会话。',
  }
}

/**
 * 一次取齐「当前项目 + 关联目标」：agent 工具与项目详情读面共用。
 * @param {string} cwd
 * @returns {Promise<{ ok: true, project: { id: string, displayName: string, path: string }, related: Array<Record<string, any>>, relatedError: string } | { ok: false, code: string, message: string }>}
 */
export async function projectContextOf(cwd) {
  const found = await findProjectOf(cwd)
  if (found.ok !== true) return found
  const resolved = await resolveRelatedTargets(found.project.path, found.project.raw.related)
  return {
    ok: true,
    project: {
      id: found.project.id,
      displayName: found.project.displayName,
      path: found.project.path,
    },
    related: resolved.related,
    relatedError: resolved.relatedError,
  }
}
