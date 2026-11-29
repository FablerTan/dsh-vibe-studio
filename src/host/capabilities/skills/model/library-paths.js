/**
 * dsh-vibe-studio — skills 能力的路径与 id 规则（host Model 层，R-107 / 提案 0105）
 *
 * 中央库固定在 `<contentRoot>/skills/`；版本快照在 `<contentRoot>/skills/.history/`（不进技能目录，
 * 也不参与摘要）。用户根是**可写**的，包内种子（`src/assets/skills/`）只读。
 *
 * 路径安全是这一层唯一的职责：id 必须是 kebab-case 的单个目录名，技能内相对路径不允许绝对路径 /
 * `..` / 反斜杠 / NUL / 隐藏段（含 `.history`），保证任何文件动作都落在一个技能目录内（INV-5 反面）。
 */
import { join } from 'node:path'
import { assetsRootOf } from '../../../kernel/paths.js'

/** 中央库目录名（相对用户资源根）。 */
export const SKILLS_DIRNAME = 'skills'

/** 版本快照目录名（在中央库根下，与技能目录平级）。 */
export const HISTORY_DIRNAME = '.history'

/** 技能 id 形态（与模板 id / 项目 id 一致的小写 kebab-case）。 */
export const SKILL_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/

/** id 最大长度（防止超长目录名打爆文件系统）。 */
export const SKILL_ID_MAX = 64

/** 单文件上限（文本写入 / 二进制上传都按它拦）。 */
export const SKILL_FILE_MAX_BYTES = 8 * 1024 * 1024

/** 单个技能目录总量上限（含子目录；超过拒绝写入）。 */
export const SKILL_DIR_MAX_BYTES = 64 * 1024 * 1024

/** 单文件内联读取上限（超过只给元数据 + 下载，不塞进 JSON）。 */
export const SKILL_INLINE_MAX_BYTES = 2 * 1024 * 1024

/** 版本总量上限（每技能 50 MB，超出淘汰最旧）。 */
export const SKILL_VERSION_MAX_BYTES = 50 * 1024 * 1024

/** 中央库根：`<contentRoot>/skills`。 */
export function libraryRootOf(contentRoot) {
  return join(contentRoot, SKILLS_DIRNAME)
}

/** 版本快照根：`<contentRoot>/skills/.history`。 */
export function historyRootOf(contentRoot) {
  return join(libraryRootOf(contentRoot), HISTORY_DIRNAME)
}

/** 包内种子根：`src/assets/skills`（只读）。 */
export function seedsRootOf() {
  return join(assetsRootOf(), SKILLS_DIRNAME)
}

/** 校验技能 id；非法返回空串（调用方决定抛什么码）。 */
export function safeSkillIdOf(value) {
  const id = typeof value === 'string' ? value.trim() : ''
  if (id === '' || id.length > SKILL_ID_MAX) return ''
  return SKILL_ID_PATTERN.test(id) ? id : ''
}

/** 技能目录：根 + id（id 已校验）。 */
export function skillDirOf(root, id) {
  return join(root, id)
}

/**
 * 技能内相对路径归一：拒绝空、绝对、`..`、`.`、反斜杠、NUL、隐藏段。
 * 空串表示「技能根」（只用于少数允许根动作的入口）。
 * @param {unknown} value
 * @returns {string} 合法相对路径；非法返回空串（与「根」区分不开时调用方用 `null` 判断）
 */
export function safeRelOf(value) {
  if (value === undefined || value === null) return ''
  const raw = String(value).replace(/\\/g, '/').trim()
  if (raw === '') return ''
  if (raw.startsWith('/')) return ''
  const parts = raw.split('/')
  const out = []
  for (const part of parts) {
    if (part === '' || part === '.' || part === '..') return ''
    if (part.includes('\0')) return ''
    if (part.startsWith('.')) return ''
    out.push(part)
  }
  return out.join('/')
}

/** `safeRelOf` 的可判定版本：合法（含空串 = 根）返回归一化路径，非法返回 null。 */
export function relOrNull(value) {
  const normalized = safeRelOf(value)
  if (normalized !== '') return normalized
  const raw = value === undefined || value === null ? '' : String(value).trim()
  return raw === '' || raw === '.' ? '' : null
}
