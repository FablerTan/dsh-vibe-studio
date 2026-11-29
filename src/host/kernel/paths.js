/**
 * dsh-vibe-studio — 路径与绝对路径校验（host kernel）
 *
 * 三个跨能力职责：
 *  1. 种子资产根定位：内容资产**出厂种子**固定在 src/assets/（模板 / 技能包，D12 / D91）。
 *     能力目录怎么挪都不影响这里：kernel 到 src 的深度稳定，所以这是全插件唯一允许
 *     「相对本模块」计算仓库路径的点。
 *  2. 用户资源根定位（R-104 / 提案 0103）：默认 `<DSH_HOME>/vibe-studio/`，可用配置 `assetsRoot`
 *     覆盖；与种子根形状对称（templates/ + skills/），读时合并、同 id 用户根赢。
 *  3. 用户输入路径校验：绝对路径判定（R-22 从 projects/model/discover.js 上移，
 *     行为与文案逐字不变）。projects 与 tasks 共用同一份实现（INV-1），
 *     错误一律 modelError('INVALID_INPUT', ...)，文案不包含具体路径。
 */
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { modelError } from './errors.js'
import { storageRootOf } from './store.js'

/** 内容资产**种子**根目录（包内 src/assets/，只读兜底）。 */
export function assetsRootOf() {
  return fileURLToPath(new URL('../../assets/', import.meta.url))
}

/** 用户资源根目录名（与插件同名，形状与包内 assets 对称）。 */
export const CONTENT_ROOT_DIRNAME = 'vibe-studio'

/** 默认用户资源根：`<DSH_HOME 或 ~/.dsh>/vibe-studio/`。 */
export function defaultContentRootOf() {
  return join(storageRootOf(), CONTENT_ROOT_DIRNAME)
}

/**
 * 解析用户资源根：配置值非空且是绝对路径时用它，否则退回默认根。
 * 返回 `fallback: true` 表示配置值被忽略了（调用方负责记一条 warn，不抛错：INV-3）。
 * @param {unknown} configured 配置 `assetsRoot` 的原始值
 */
export function contentRootOf(configured) {
  const raw = typeof configured === 'string' ? configured.trim() : ''
  if (raw === '') return { root: defaultContentRootOf(), fallback: false }
  if (!raw.startsWith('/')) return { root: defaultContentRootOf(), fallback: true }
  return { root: resolve(raw), fallback: false }
}

/**
 * 绝对路径校验（错误文案不包含具体路径）。返回 resolve() 后的路径。
 * @param {unknown} value
 * @param {string} field 字段名，用于错误文案
 */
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

/**
 * 可选绝对路径归一化：null / undefined / 空白串 → null；否则按绝对值校验并 resolve。
 * 非法形状（数字 / 相对路径）照常抛 INVALID_INPUT。
 * @param {unknown} value
 * @param {string} field
 */
export function normalizeAbsolutePath(value, field) {
  if (value === undefined || value === null) return null
  if (typeof value === 'string' && value.trim() === '') return null
  return assertAbsolutePath(value, field)
}
