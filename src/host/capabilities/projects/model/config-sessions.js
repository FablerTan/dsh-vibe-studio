/**
 * dsh-vibe-studio — 「配置会话」声明（host projects Model 层，R-106 / 提案 0104）
 *
 * 只读一个文件：`<contentRoot>/session.json`。语义（用户 2026-11-29 定的口径）：
 *  - **项目根 = 本插件的配置目录**（R-104 用户资源根，默认 `<DSH_HOME>/vibe-studio/`，
 *    `assetsRoot` 可改位置）；声明不接受自定义目录，避免把「去哪开会话」变成第二份路径配置。
 *  - 声明只决定**首条提示词**与展示用 label：连「怎么改资源」这句话本身都是资源层内容，
 *    插件代码里不出现模板 / 技能 / 具体项目的名字。
 *  - 缺文件 = 未配置（工作台不出现「配置会话」按钮），不算错误。
 *  - 坏 JSON / 坏字段 = `{ session: null, error }`，由调用方降级（按钮禁用 + 原因），绝不抛（INV-3）。
 *
 * 纪律：只读、不建目录、不写盘（INV-5）；本文件不碰会话服务、不生成任何文案。
 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

/** 声明文件名（与资源根同目录）。 */
export const CONFIG_SESSION_FILE = 'session.json'

function asString(value) {
  return typeof value === 'string' ? value : ''
}

/** 缺省 label（只在声明没写 label 时用；不是第二份清单）。 */
const DEFAULT_LABEL = '配置会话'

/**
 * 读并校验配置会话声明。
 * @param {string} contentRoot 用户资源根绝对路径（调用方已归一）
 * @returns {Promise<{ session: { label: string, prompt: string, cwd: string } | null, error: string }>}
 *   `session === null && error === ''` = 未配置；`error !== ''` = 声明坏了（可读原因，不含路径）。
 */
export async function readConfigSession(contentRoot) {
  const root = asString(contentRoot).trim()
  if (root === '') return { session: null, error: '资源配置目录不可用，无法读取配置会话声明。' }
  let text
  try {
    text = await readFile(join(root, CONFIG_SESSION_FILE), 'utf8')
  } catch (error) {
    // 没有声明文件 = 未配置（不是错误）；其余读失败才降级成可读原因。
    if (error !== null && typeof error === 'object' && error.code === 'ENOENT') return { session: null, error: '' }
    return { session: null, error: 'session.json 读取失败，请检查资源配置目录的权限。' }
  }
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    return { session: null, error: 'session.json 不是合法 JSON。' }
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { session: null, error: 'session.json 必须是一个 JSON 对象。' }
  }
  const prompt = asString(parsed.prompt).trim()
  if (prompt === '') return { session: null, error: 'session.json 缺少非空的 prompt（首条提示词）。' }
  const label = asString(parsed.label).trim()
  return { session: { label: label === '' ? DEFAULT_LABEL : label, prompt, cwd: root }, error: '' }
}
