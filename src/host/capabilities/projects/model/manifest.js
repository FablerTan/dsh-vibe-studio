/**
 * dsh-vibe-studio — 项目锚点 vibe-studio.json（host Model 层）
 *
 * 项目内 manifest 随项目入库（D13），是"被插件管理的项目"的唯一判定依据（INV-10）：
 *  - 只校验**形状与必填**（schema 版本、id 形态、displayName、template、skills、git），
 *    业务规则（模板里有什么、id 怎么推导）不在这里重复（INV-1）；
 *  - 未知字段原样保留，便于前向兼容；
 *  - 写入独占（wx）由调用方决定：创建用独占、纳管补齐也用独占，零覆盖。
 */
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { modelError } from '../../../kernel/errors.js'

/** 项目内 manifest 文件名（建议名落定后随提案确认）。 */
export const MANIFEST_FILENAME = 'vibe-studio.json'

/** 当前 schema 版本；读到更高版本只读展示，不猜测语义。 */
export const MANIFEST_SCHEMA = 1

/** id 形态：小写 kebab-case，且不得为空。 */
export const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/

/** 模板 id 形态。 */
export const TEMPLATE_PATTERN = /^[a-z0-9][a-z0-9-]*$/

export function manifestPathOf(dir) {
  return join(dir, MANIFEST_FILENAME)
}

export function isValidId(value) {
  return typeof value === 'string' && ID_PATTERN.test(value)
}

/**
 * 归一化任意来源的 manifest（幂等）。
 * @param {Record<string, unknown>} raw
 */
export function normalizeManifest(raw) {
  const record = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const extra = {}
  for (const [key, value] of Object.entries(record)) {
    if (['schema', 'id', 'displayName', 'template', 'skills', 'git', 'createdAt'].includes(key)) continue
    extra[key] = value
  }
  const gitRaw = record.git !== null && typeof record.git === 'object' ? record.git : {}
  return {
    ...extra,
    schema: MANIFEST_SCHEMA,
    id: record.id,
    displayName: record.displayName,
    template: record.template,
    skills: Array.isArray(record.skills) ? record.skills.filter((item) => typeof item === 'string') : [],
    git: {
      enabled: gitRaw.enabled !== false,
      hooks: Array.isArray(gitRaw.hooks) ? gitRaw.hooks.filter((item) => typeof item === 'string') : [],
    },
    createdAt: record.createdAt,
  }
}

/**
 * 校验 manifest 形状与必填。
 * @param {unknown} raw
 * @returns {{ manifest: ReturnType<typeof normalizeManifest> }}
 */
export function validateManifest(raw) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    throw modelError('MANIFEST_INVALID', 'manifest 不是 JSON 对象。')
  }
  const manifest = normalizeManifest(/** @type {Record<string, unknown>} */ (raw))
  if (manifest.schema !== MANIFEST_SCHEMA) {
    throw modelError('MANIFEST_INVALID', 'manifest 的 schema 版本不受支持（当前支持 ' + MANIFEST_SCHEMA + '）。')
  }
  if (!isValidId(manifest.id)) {
    throw modelError('MANIFEST_INVALID', 'manifest 的 id 必须是小写 kebab-case（如 my-plugin）。')
  }
  if (typeof manifest.displayName !== 'string' || manifest.displayName.trim() === '') {
    throw modelError('MANIFEST_INVALID', 'manifest 缺少 displayName。')
  }
  if (typeof manifest.template !== 'string' || !TEMPLATE_PATTERN.test(manifest.template)) {
    throw modelError('MANIFEST_INVALID', 'manifest 的 template 不是合法模板 id。')
  }
  if (typeof manifest.createdAt !== 'string' || manifest.createdAt.trim() === '') {
    throw modelError('MANIFEST_INVALID', 'manifest 缺少 createdAt。')
  }
  return { manifest }
}

export function serializeManifest(manifest) {
  return JSON.stringify(manifest, null, 2) + '\n'
}

/**
 * 读项目 manifest。
 * @param {string} dir
 * @returns {Promise<null | { raw: Record<string, unknown>, manifest: ReturnType<typeof normalizeManifest> }>}
 */
export async function readManifest(dir) {
  let text
  try {
    text = await readFile(manifestPathOf(dir), 'utf8')
  } catch (error) {
    if (error !== null && typeof error === 'object' && error.code === 'ENOENT') return null
    throw modelError('MANIFEST_UNREADABLE', '读取项目 manifest 失败；请检查文件权限。')
  }
  let raw
  try {
    raw = JSON.parse(text)
  } catch {
    throw modelError('MANIFEST_INVALID', 'manifest 不是合法 JSON。')
  }
  const { manifest } = validateManifest(raw)
  return { raw: /** @type {Record<string, unknown>} */ (raw), manifest }
}

/**
 * 写 manifest（默认独占：目标已存在则失败，零覆盖）。
 * @param {string} dir
 * @param {ReturnType<typeof normalizeManifest>} manifest
 */
export async function writeManifest(dir, manifest) {
  await writeFile(manifestPathOf(dir), serializeManifest(manifest), { flag: 'wx', encoding: 'utf8' })
}

/**
 * 覆盖写 manifest：只在用户显式确认「合并 skills」时由 apply 使用（0008 / D19）。
 * 普通写入仍走 writeManifest 的独占（wx）语义，零覆盖。
 */
export async function writeManifestForce(dir, manifest) {
  await writeFile(manifestPathOf(dir), serializeManifest(manifest), 'utf8')
}
