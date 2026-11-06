/**
 * dsh-vibe-studio — 项目 MCP 分配（host Model 层，R-34 / 提案 0034）
 *
 * 一个项目可以「只让某些全局 MCP server 的工具在本项目会话里可见」：
 *  - 事实源一：宿主 profile 里的 MCP 行（`@deepseek-ai/dsh-mcp-client`，一条一行，全局注册工具）；
 *  - 事实源二：项目内 `.vibe-studio/mcp.json`（schema 1，只存 `serverName` 白名单，**不复制连接参数 / 密钥**）。
 *
 * 纪律：
 *  - 缺文件 = 不限制（零行为变化）；`enabled: []` = 屏蔽全部 MCP 工具；坏文件 = 不限制 + error（INV-3）。
 *  - 本文件是「项目 MCP 分配」的唯一实现源：文件校验、全局行读取、工具名 → server 归属、过滤计划都只在这里
 *    （INV-1）；面板只展示结论，不重算规则。
 *  - 写盘只发生在用户点击「保存」之后（INV-5），且只写项目内 `.vibe-studio/mcp.json` 这一个文件
 *    （mainline 新决策：这是插件唯一可写的项目内文件；status / modules 仍只读）。
 *  - 全局行 → 面板展示字段**脱敏**：只给 serverName / transport / 目标（命令 basename 或 URL host），
 *    绝不回传 env / headers / args（密钥可能藏在里面）。
 */
import { lstat, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { modelError } from '../../../kernel/errors.js'

/** 项目内数据目录（与 status.json / modules.json 同层）。 */
export const MCP_DIR = '.vibe-studio'

/** 项目 MCP 分配文件名。 */
export const MCP_FILENAME = 'mcp.json'

/** 当前 schema 版本；读到更高版本按坏文件处理（不猜语义）。 */
export const MCP_SCHEMA = 1

/** 白名单上限（防御性；正常项目远小于这个数）。 */
export const MAX_ENABLED = 64

/** 宿主 MCP 客户端插件包名（全局行的识别依据）。 */
export const MCP_CLIENT_PACKAGE = '@deepseek-ai/dsh-mcp-client'

/** `mcp-resources` 提供的共享资源工具：按调用参数（server）做守卫，不能靠工具名过滤。 */
export const RESOURCE_TOOL_NAMES = Object.freeze([
  'list_mcp_resources',
  'list_mcp_resource_templates',
  'read_mcp_resource',
])

/** serverName 契约与宿主 mcp-client 一致（`[A-Za-z0-9_-]{1,32}`）。 */
const SERVER_NAME_PATTERN = /^[A-Za-z0-9_-]{1,32}$/

/** 展示字段长度上限。 */
const MAX_TARGET_TEXT = 120

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null
}

function asString(value) {
  return typeof value === 'string' ? value : ''
}

function isEnoent(error) {
  return error !== null && typeof error === 'object' && error.code === 'ENOENT'
}

/** 项目 MCP 分配文件绝对路径。 */
export function mcpPathOf(dir) {
  return join(dir, MCP_DIR, MCP_FILENAME)
}

/**
 * 文件内容归一化：schema 对、enabled 是字符串数组 → `{ enabled, updatedAt }`；否则 null（坏文件）。
 * @param {unknown} raw JSON.parse 的结果
 */
export function normalizeMcpFile(raw) {
  const record = asRecord(raw)
  if (record === null) return null
  if (record.schema !== MCP_SCHEMA) return null
  if (!Array.isArray(record.enabled)) return null
  const enabled = []
  for (const item of record.enabled) {
    if (typeof item !== 'string') return null
    const name = item.trim()
    if (name === '' || enabled.includes(name)) continue
    if (!SERVER_NAME_PATTERN.test(name)) return null
    enabled.push(name)
    if (enabled.length > MAX_ENABLED) return null
  }
  return { enabled, updatedAt: asString(record.updatedAt) }
}

/** 坏文件的统一形状：不限制（enabled=null）+ 面向用户的错误。 */
function unreadable(message) {
  return { enabled: null, updatedAt: '', error: message }
}

/**
 * 读项目的 MCP 分配（只读，永不抛）。
 * - 缺文件 → `{ enabled: null, updatedAt: '', error: '' }`（不限制，保持现状）
 * - 坏文件 → `{ enabled: null, updatedAt: '', error: '...' }`（同样不限制，只提示）
 * @param {string} dir 项目目录
 * @returns {Promise<{ enabled: string[] | null, updatedAt: string, error: string }>}
 */
export async function readProjectMcp(dir) {
  let text
  try {
    text = await readFile(mcpPathOf(dir), 'utf8')
  } catch (error) {
    if (isEnoent(error)) return { enabled: null, updatedAt: '', error: '' }
    return unreadable('读取项目 MCP 配置失败；请检查文件权限。')
  }
  let raw
  try {
    raw = JSON.parse(text)
  } catch {
    return unreadable('MCP 配置不是合法 JSON。')
  }
  const parsed = normalizeMcpFile(raw)
  if (parsed === null) {
    return unreadable('MCP 配置形状不支持：需要 schema: 1 与 enabled 字符串数组（serverName 白名单）。')
  }
  return { enabled: parsed.enabled, updatedAt: parsed.updatedAt, error: '' }
}

/** 展示目标：stdio 取命令 basename，streamable-http 取 URL host（绝不回显 env / headers / args）。 */
function targetOf(transport, config) {
  if (transport === 'streamable-http') {
    const url = asString(config.url).trim()
    if (url === '') return ''
    try {
      return new URL(url).host.slice(0, MAX_TARGET_TEXT)
    } catch {
      return url.slice(0, MAX_TARGET_TEXT)
    }
  }
  const command = asString(config.command).trim()
  return command === '' ? '' : basename(command).slice(0, MAX_TARGET_TEXT)
}

/**
 * 读宿主全局 MCP 行（只读、脱敏）。
 *
 * 数据来自 `ctx.loader.entries()`（host 的 Cordis 配置加载器，plugin-inventory 用同一条读面）。
 * 拿不到 loader / 枚举失败 → `{ servers: [], error }`，面板据此提示「无法读取全局 MCP 清单」，不影响项目其它内容。
 * @param {any} loader `ctx.loader`（可选服务）
 * @returns {{ servers: Array<{ serverName: string, transport: 'stdio' | 'streamable-http', target: string }>, error: string }}
 */
export function listGlobalMcpServers(loader) {
  if (loader === null || loader === undefined || typeof loader.entries !== 'function') {
    return { servers: [], error: '宿主没有提供配置加载器（loader）：无法读取全局 MCP 清单。' }
  }
  let entries
  try {
    entries = loader.entries()
  } catch {
    return { servers: [], error: '读取宿主插件条目失败：无法列出全局 MCP 清单。' }
  }
  const servers = []
  const seen = new Set()
  for (const entry of Array.isArray(entries) ? entries : []) {
    const options = asRecord(entry === null || entry === undefined ? undefined : entry.options)
    if (options === null || asString(options.name) !== MCP_CLIENT_PACKAGE) continue
    const config = asRecord(options.config) ?? {}
    const serverName = asString(config.serverName).trim()
    if (!SERVER_NAME_PATTERN.test(serverName) || seen.has(serverName)) continue
    seen.add(serverName)
    const transport = asString(config.transport) === 'streamable-http' ? 'streamable-http' : 'stdio'
    servers.push({ serverName, transport, target: targetOf(transport, config) })
  }
  servers.sort((left, right) => left.serverName.localeCompare(right.serverName))
  return { servers, error: '' }
}

/**
 * 白名单校验（写盘前）：只接受当前全局清单里的 serverName（未知 = INVALID_INPUT，不猜）。
 * @param {string[]} enabled 已归一化的白名单
 * @param {Array<{ serverName: string }>} servers 全局清单
 * @returns {string[]} 同一个数组（便于链式）
 */
export function assertEnabledServers(enabled, servers) {
  const known = new Set((Array.isArray(servers) ? servers : []).map((item) => item.serverName))
  const unknown = enabled.filter((name) => !known.has(name))
  if (unknown.length > 0) {
    throw modelError('INVALID_INPUT', '未知的 MCP serverName：' + unknown.join('、') + '（只能引用宿主 profile 里已配置的 MCP 行）。')
  }
  return enabled
}

/** 入参形状归一化：null（恢复不限制）或字符串数组；其它 → INVALID_INPUT。 */
export function normalizeEnabledInput(value) {
  if (value === null) return null
  if (!Array.isArray(value)) {
    throw modelError('INVALID_INPUT', 'enabled 必须是字符串数组（serverName 白名单），或 null（恢复不限制）。')
  }
  const enabled = []
  for (const item of value) {
    if (typeof item !== 'string') {
      throw modelError('INVALID_INPUT', 'enabled 里只能放 serverName 字符串。')
    }
    const name = item.trim()
    if (name === '' || enabled.includes(name)) continue
    if (!SERVER_NAME_PATTERN.test(name)) {
      throw modelError('INVALID_INPUT', 'serverName 非法：' + name + '（允许字母 / 数字 / 下划线 / 短横线，最长 32）。')
    }
    enabled.push(name)
    if (enabled.length > MAX_ENABLED) {
      throw modelError('INVALID_INPUT', 'enabled 最多 ' + String(MAX_ENABLED) + ' 项。')
    }
  }
  return enabled
}

/** 项目内数据目录检查：存在且是符号链接 → 拒绝（不写穿）；不存在 → 建出来。 */
async function ensureMcpDir(dir) {
  const mcpDir = join(dir, MCP_DIR)
  try {
    const info = await lstat(mcpDir)
    if (info.isSymbolicLink()) {
      throw modelError('INVALID_INPUT', '项目数据目录是符号链接：拒绝写入（避免写穿链接）。')
    }
    if (!info.isDirectory()) {
      throw modelError('INVALID_INPUT', '项目数据目录不是目录：无法写入 MCP 配置。')
    }
  } catch (error) {
    if (isEnoent(error)) {
      await mkdir(mcpDir, { recursive: true })
      return
    }
    throw error
  }
}

/** 目标文件检查：已存在且是符号链接 → 拒绝覆盖（不写穿）。 */
async function assertWritableTarget(file) {
  let info
  try {
    info = await lstat(file)
  } catch (error) {
    if (isEnoent(error)) return
    throw modelError('INVALID_INPUT', '检查 MCP 配置文件失败；请检查文件权限。')
  }
  if (info.isSymbolicLink()) {
    throw modelError('INVALID_INPUT', 'MCP 配置文件是符号链接：拒绝覆盖（避免写穿链接）。')
  }
  if (!info.isFile()) {
    throw modelError('INVALID_INPUT', 'MCP 配置路径不是普通文件：拒绝覆盖。')
  }
}

/**
 * 写项目的 MCP 分配（用户点击保存后才调用，INV-5）。
 * - `enabled === null` → 删除文件（恢复「不限制」）；删除失败（非 ENOENT）→ INVALID_INPUT。
 * - 否则原子写（同目录 `.tmp` → rename），内容 `{ schema: 1, enabled, updatedAt }`。
 * @param {string} dir 项目目录
 * @param {string[] | null} enabled 已归一化、已校验的白名单
 * @returns {Promise<{ enabled: string[] | null, updatedAt: string }>}
 */
export async function writeProjectMcp(dir, enabled) {
  const file = mcpPathOf(dir)
  if (enabled === null) {
    try {
      await rm(file)
    } catch (error) {
      if (!isEnoent(error)) {
        throw modelError('INVALID_INPUT', '删除项目 MCP 配置失败；请检查文件权限。')
      }
    }
    return { enabled: null, updatedAt: '' }
  }
  await ensureMcpDir(dir)
  await assertWritableTarget(file)
  const record = { schema: MCP_SCHEMA, enabled: enabled.slice(), updatedAt: new Date().toISOString() }
  const temp = join(dirname(file), '.' + MCP_FILENAME + '.tmp-' + String(process.pid) + '-' + String(Date.now()))
  try {
    await writeFile(temp, JSON.stringify(record, null, 2) + '\n', 'utf8')
    await rename(temp, file)
  } catch {
    try {
      await rm(temp)
    } catch {
      /* 清理失败不影响结论 */
    }
    throw modelError('INVALID_INPUT', '写入项目 MCP 配置失败；请检查文件权限。')
  }
  return { enabled: record.enabled, updatedAt: record.updatedAt }
}

/**
 * 工具名 → 所属 serverName（`mcp__<serverName>__<rawTool>`）。
 * serverName 可含 `_` / `-`，所以按已知清单做最长前缀匹配，不靠切分猜。
 * @param {string} toolName
 * @param {string[]} serverNames 已知 serverName 清单
 * @returns {string} 归属的 serverName；无法归属（不是 MCP 工具 / 未知 server）→ 空串
 */
export function mcpServerOfTool(toolName, serverNames) {
  const name = asString(toolName)
  if (!name.startsWith('mcp__')) return ''
  let matched = ''
  for (const serverName of Array.isArray(serverNames) ? serverNames : []) {
    if (typeof serverName !== 'string' || serverName === '') continue
    if (serverName.length <= matched.length) continue
    if (name.startsWith('mcp__' + serverName + '__')) matched = serverName
  }
  return matched
}

/**
 * 过滤计划（纯函数）：给定「当前可见工具名 + 全局 serverName 清单 + 项目白名单」，
 * 算出要 `ctx.tools.restrict({ deny })` 的 MCP 工具名。
 *
 * 纪律：只拒绝**能归属到已知 server 且不在白名单**的 MCP 工具；无法归属的名字（宿主版本差异）不碰，
 * 避免 `restrict` 因未知工具名抛错而让整次过滤失效。
 * @param {{ toolNames?: string[], serverNames?: string[], enabled?: string[] | null }} input
 * @returns {{ deny: string[], allowed: Set<string> } | null} enabled 为 null（不限制）→ null
 */
export function restrictionPlanOf(input) {
  const record = asRecord(input) ?? {}
  const enabled = Array.isArray(record.enabled) ? record.enabled : null
  if (enabled === null) return null
  const toolNames = Array.isArray(record.toolNames) ? record.toolNames.filter((item) => typeof item === 'string') : []
  const serverNames = Array.isArray(record.serverNames)
    ? record.serverNames.filter((item) => typeof item === 'string')
    : []
  const allowed = new Set(enabled)
  const deny = []
  for (const toolName of toolNames) {
    if (!toolName.startsWith('mcp__')) continue
    const server = mcpServerOfTool(toolName, serverNames)
    if (server === '' || allowed.has(server)) continue
    deny.push(toolName)
  }
  return { deny, allowed }
}

/**
 * `mcp-resources` 三工具的调用守卫：只放行白名单内 server 的资源读取（按 `arguments.server` 判断）。
 * 不带 server 参数的调用同样拒绝——白名单生效时资源访问必须显式指名允许的 server。
 * @param {Set<string> | string[]} allowed 允许的 serverName
 * @returns {(execution: any) => string | undefined} `ctx.tools.guard` 的回调
 */
export function resourceGuardOf(allowed) {
  const allowedSet = allowed instanceof Set ? allowed : new Set(Array.isArray(allowed) ? allowed : [])
  return (execution) => {
    const exec = asRecord(execution) ?? {}
    const name = asString(exec.name)
    if (!RESOURCE_TOOL_NAMES.includes(name)) return undefined
    const args = asRecord(exec.arguments) ?? {}
    const server = asString(args.server).trim()
    if (server !== '' && allowedSet.has(server)) return undefined
    return '本项目没有启用该 MCP server 的资源读取；请在项目设置的「MCP」区块勾选它。'
  }
}

/**
 * 读面聚合：全局清单（脱敏）+ 项目白名单 + 缺失项（白名单里已不存在的 server）+ 错误。
 * 供 `GET /projects/item` 的增量字段 `mcp` 与写操作的回包共用（同一口径，INV-1 / INV-7）。
 * @param {string} dir 项目目录
 * @param {any} loader `ctx.loader`（可选服务）
 * @returns {Promise<{ servers: Array<any>, enabled: string[] | null, stale: string[], updatedAt: string, error: string }>}
 */
export async function readProjectMcpView(dir, loader) {
  const listed = listGlobalMcpServers(loader)
  const local = await readProjectMcp(dir)
  const known = new Set(listed.servers.map((item) => item.serverName))
  const stale = local.enabled === null ? [] : local.enabled.filter((name) => !known.has(name))
  const error = [listed.error, local.error].filter((item) => item !== '').join(' ')
  return {
    servers: listed.servers,
    enabled: local.enabled,
    stale,
    updatedAt: local.updatedAt,
    error,
  }
}
