/**
 * dsh-vibe-studio — 项目状态库 .vibe-studio/status.json（host Model 层，R-28）
 *
 * 状态库是**项目自己的事实**（跟着项目走、可进 git、团队可见），由 AI 通过内容资产技能
 * `project-status` 维护，插件**只读**（本文件不写盘，INV-5）。
 *
 * 纪律（INV-1 / INV-10）：
 *  - 形状校验只在这里一处；技能只描述契约，不携带校验器；
 *  - 状态库**不参与**「是否被管理」的判定（锚点仍是 vibe-studio.json），也不复制 manifest 字段；
 *  - 只读解析，永不抛：缺文件 = 未初始化（不是错误），坏文件 / 不支持的 schema = statusError。
 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

/** 状态库所在目录（项目内隐藏目录，与 manifest 同层）。 */
export const STATUS_DIR = '.vibe-studio'

/** 状态库文件名。 */
export const STATUS_FILENAME = 'status.json'

/** 当前 schema 版本；读到更高版本只读展示（不猜语义），与 manifest 同策略。 */
export const STATUS_SCHEMA = 1

/** 各字段的展示上限（超出截断；只截展示，不因超长整份失败）。 */
const MAX_STAGE = 40
const MAX_SUMMARY = 400
const MAX_FOCUS = 120
const MAX_ITEM = 120
const MAX_NEXT = 10
const MAX_RISKS = 10
const MAX_DECISIONS = 10

const HEALTH_VALUES = ['ok', 'attention', 'blocked']
const RISK_LEVELS = ['low', 'medium', 'high']

/** 状态库绝对路径。 */
export function statusPathOf(dir) {
  return join(dir, STATUS_DIR, STATUS_FILENAME)
}

/** 单行文本归一化：trim + 截断；非字符串给空串。 */
function textOf(value, max) {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed
}

/** 字符串列表归一化：坏条目丢弃、trim 后截断、去重、限长。 */
function stringListOf(value, max) {
  if (!Array.isArray(value)) return []
  const out = []
  for (const item of value) {
    const text = textOf(item, MAX_ITEM)
    if (text === '' || out.includes(text)) continue
    out.push(text)
    if (out.length >= max) break
  }
  return out
}

/** 健康度：契约内取值保留，其余按 unknown（不猜语义）。 */
function healthOf(value) {
  const health = typeof value === 'string' ? value.trim() : ''
  return HEALTH_VALUES.includes(health) ? health : 'unknown'
}

/** 风险列表：字符串按 medium 处理；对象取 text + level。 */
function risksOf(value) {
  if (!Array.isArray(value)) return []
  const out = []
  for (const item of value) {
    let text = ''
    let level = 'medium'
    if (typeof item === 'string') {
      text = textOf(item, MAX_ITEM)
    } else if (item !== null && typeof item === 'object') {
      text = textOf(item.text, MAX_ITEM)
      const raw = typeof item.level === 'string' ? item.level.trim() : ''
      if (RISK_LEVELS.includes(raw)) level = raw
    }
    if (text === '') continue
    out.push({ text, level })
    if (out.length >= MAX_RISKS) break
  }
  return out
}

/** 决策列表：只保留 open / decided（缺省按 open）；id 缺省用下标。 */
function decisionsOf(value) {
  if (!Array.isArray(value)) return []
  const out = []
  for (let index = 0; index < value.length; index += 1) {
    const item = value[index]
    if (item === null || typeof item !== 'object') continue
    const text = textOf(item.text, MAX_ITEM)
    if (text === '') continue
    const rawId = typeof item.id === 'string' ? item.id.trim() : ''
    const id = rawId === '' ? String(index + 1) : rawId.slice(0, 40)
    const status = typeof item.status === 'string' && item.status.trim() === 'decided' ? 'decided' : 'open'
    out.push({ id, text, status })
    if (out.length >= MAX_DECISIONS) break
  }
  return out
}

/** revision 归一化：正整数保留，其余按 0（AI 没写就不展示）。 */
function revisionOf(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return 0
  return Math.floor(value)
}

/**
 * 读项目状态库（只读；永不抛）。
 * @param {string} dir 项目绝对路径
 * @returns {Promise<{ status: null | Record<string, unknown>, statusError: string }>}
 */
export async function readProjectStatus(dir) {
  let text
  try {
    text = await readFile(statusPathOf(dir), 'utf8')
  } catch (error) {
    if (error !== null && typeof error === 'object' && error.code === 'ENOENT') {
      return { status: null, statusError: '' }
    }
    return { status: null, statusError: '读取状态库失败；请检查文件权限。' }
  }
  let raw
  try {
    raw = JSON.parse(text)
  } catch {
    return { status: null, statusError: '状态库不是合法 JSON。' }
  }
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return { status: null, statusError: '状态库不是 JSON 对象。' }
  }
  if (raw.schema !== STATUS_SCHEMA) {
    return { status: null, statusError: '状态库的 schema 版本不受支持（当前支持 ' + STATUS_SCHEMA + '）。' }
  }
  const updatedAt = typeof raw.updatedAt === 'string' ? raw.updatedAt.trim() : ''
  if (updatedAt === '' || Number.isNaN(Date.parse(updatedAt))) {
    return { status: null, statusError: '状态库缺少合法的 updatedAt（ISO 8601）。' }
  }
  const summary = textOf(raw.summary, MAX_SUMMARY)
  if (summary === '') {
    return { status: null, statusError: '状态库缺少 summary。' }
  }
  return {
    status: {
      schema: STATUS_SCHEMA,
      revision: revisionOf(raw.revision),
      updatedAt,
      stage: textOf(raw.stage, MAX_STAGE),
      health: healthOf(raw.health),
      summary,
      focus: textOf(raw.focus, MAX_FOCUS),
      next: stringListOf(raw.next, MAX_NEXT),
      risks: risksOf(raw.risks),
      decisions: decisionsOf(raw.decisions),
    },
    statusError: '',
  }
}
