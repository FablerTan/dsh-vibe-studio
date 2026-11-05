/**
 * dsh-vibe-studio — 项目功能台账 .vibe-studio/modules.json（host Model 层，R-29）
 *
 * 功能台账是**项目自己的结构事实**（跟着项目走、随项目进 git、团队可见），由 AI 通过内容资产技能
 * `project-modules` 维护，插件**只读**（本文件不写盘，INV-5）。
 *
 * 两件事，一处实现（INV-1 / INV-3）：
 *  1. 只读解析 + 校验 + 归一：缺文件 = 未初始化（不是错误），坏文件 / 不支持的 schema = modulesError；
 *     单条单元非法只跳过那一条（计入 warnings），不整份失败。
 *  2. **只读覆盖率**（提案 0028 Q1 = B）：扫项目目录里的代码文件，按单元 `owns` / `entry` 匹配，
 *     算出"有多少文件没被任何单元覆盖"。结果**只用于展示，不参与任何判定**。
 *
 * 纪律：
 *  - 台账**不参与**「是否被管理」的判定（锚点仍是 vibe-studio.json，INV-10）；
 *  - `owns` 三种写法（`dir/**` / `dir/*.js` / 精确路径）的语义与 `scripts/build-modules.mjs`
 *    的 `expandOnce` 一致——本文件是项目侧的唯一实现，技能只描述契约；
 *  - 扫描有上限且**不跟随符号链接**（防止越出项目根），超限降级为 `truncated`。
 */
import { readFile, readdir, realpath } from 'node:fs/promises'
import { extname, join, relative, resolve, sep } from 'node:path'

/** 台账所在目录（项目内隐藏目录，与 manifest 同层；也是状态库的目录）。 */
export const MODULES_DIR = '.vibe-studio'

/** 台账文件名。 */
export const MODULES_FILENAME = 'modules.json'

/** 当前 schema 版本；读到别的版本只报不支持，不猜语义（与 status / manifest 同策略）。 */
export const MODULES_SCHEMA = 1

/** 归一化上限（超出截断，不因超长整份失败）。 */
const MAX_UNITS = 200
const MAX_TEXT = 120
const MAX_LIST = 16
const MAX_WARNINGS = 8

/** 覆盖率扫描上限（超限置 truncated，面板给提示）。 */
export const MAX_SCAN_FILES = 3000
export const MAX_SCAN_DEPTH = 10
/** 未覆盖清单最多回多少条（总数另给 uncoveredTotal）。 */
export const MAX_UNCOVERED = 30

const SIDES = ['host', 'client', 'shared']
const KINDS = ['kernel', 'controller', 'model', 'viewmodel', 'view', 'content-asset']
const ROLES = ['entry', 'service', 'adapter', 'pure', 'ui']

/** 扫描时跳过的目录（依赖 / 产物 / 缓存 / 自身数据都不算"项目的功能代码"）。 */
const SKIP_DIRS = new Set([
  '.git', 'node_modules', 'dist', 'build', 'out', 'lib', 'coverage',
  '.next', '.nuxt', '.venv', 'vendor', '.vibe-studio',
])

/** 参与覆盖率统计的代码扩展名白名单（文档 / 图片 / 数据不算）。 */
const CODE_EXTENSIONS = new Set([
  '.js', '.mjs', '.cjs', '.jsx', '.ts', '.tsx', '.vue', '.svelte',
  '.py', '.go', '.rs', '.java', '.kt', '.swift', '.rb', '.php', '.cs',
  '.c', '.h', '.cc', '.cpp', '.hpp', '.mm', '.scala', '.sh',
])

/** 台账绝对路径。 */
export function modulesPathOf(dir) {
  return join(dir, MODULES_DIR, MODULES_FILENAME)
}

/** 单行文本：trim + 截断；非字符串给空串。 */
function textOf(value, max = MAX_TEXT) {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  return trimmed.length > max ? trimmed.slice(0, max).trim() : trimmed
}

/** 字符串列表：丢弃坏条目、trim、去重、限长。 */
function stringListOf(value, max = MAX_LIST) {
  if (!Array.isArray(value)) return []
  const out = []
  for (const item of value) {
    const text = textOf(item)
    if (text === '' || out.includes(text)) continue
    out.push(text)
    if (out.length >= max) break
  }
  return out
}

/** 枚举：契约内取值保留，否则返回空串（由调用方决定跳过还是回落）。 */
function enumOf(value, allowed) {
  const text = typeof value === 'string' ? value.trim() : ''
  return allowed.includes(text) ? text : ''
}

/** revision：正整数保留，其余 0。 */
function revisionOf(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return 0
  return Math.floor(value)
}

/** 台账里的相对路径归一：去 `./`、统一分隔符、去尾部 `/`。 */
function pathPatternOf(value) {
  const text = textOf(value, 260).replace(/\\/g, '/')
  const trimmed = text.replace(/^\.\//, '').replace(/\/+$/, '')
  return trimmed
}

/**
 * 把一条单元编译成「文件相对路径 → 是否覆盖」的判定函数。
 * 语义与 `scripts/build-modules.mjs` 的 `expandOnce` 一致：
 *  - `dir/**`   → 该目录下任意深度的文件；
 *  - `dir/*.js` → 该目录**一层**里的 `.js` 文件；
 *  - 其它       → 精确文件。
 */
function matcherForPatterns(patterns) {
  if (!Array.isArray(patterns) || patterns.length === 0) return null
  return (rel) => {
    for (const pattern of patterns) {
      if (pattern.endsWith('/**')) {
        const base = pattern.slice(0, -3) // 去掉结尾的 '/**'
        if (rel.startsWith(base + '/') || rel === base) return true
        continue
      }
      if (pattern.endsWith('/*.js')) {
        const dir = pattern.slice(0, -5)
        if (!rel.startsWith(dir + '/')) continue
        const rest = rel.slice(dir.length + 1)
        if (rest !== '' && !rest.includes('/') && rest.endsWith('.js')) return true
        continue
      }
      if (rel === pattern) return true
    }
    return false
  }
}

/** 一条单元的覆盖判定：`owns` + `entry` 合起来算它「拥有」的文件。 */
function matcherOf(unit) {
  const patterns = []
  if (Array.isArray(unit.owns)) {
    for (const raw of unit.owns) {
      const pattern = pathPatternOf(raw)
      if (pattern !== '') patterns.push(pattern)
    }
  }
  const entry = pathPatternOf(unit.entry)
  if (entry !== '') patterns.push(entry)
  return matcherForPatterns(patterns)
}

/** 单条单元归一；非法（缺 id / whenToUse / 枚举）返回 null，由调用方计 skipped。 */
function unitOf(raw) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null
  const id = textOf(raw.id, 80)
  const whenToUse = textOf(raw.whenToUse)
  const capability = textOf(raw.capability, 40)
  const kind = enumOf(raw.kind, KINDS)
  const role = enumOf(raw.role, ROLES)
  if (id === '' || whenToUse === '' || capability === '' || kind === '' || role === '') return null
  const side = enumOf(raw.side, SIDES)
  const level = raw.level === 'stub' ? 'stub' : 'full'
  const unit = {
    id,
    whenToUse,
    capability,
    kind,
    role,
    level,
    entry: pathPatternOf(raw.entry),
    owns: Array.isArray(raw.owns) ? raw.owns.map(pathPatternOf).filter((item) => item !== '').slice(0, MAX_LIST) : [],
    exports: stringListOf(raw.exports),
    dependsOn: stringListOf(raw.dependsOn),
    guard: textOf(raw.guard, 200),
    constraints: stringListOf(raw.constraints),
    keywords: stringListOf(raw.keywords),
    updatedIn: textOf(raw.updatedIn, 40),
  }
  if (side !== '') unit.side = side
  if (typeof raw.detail === 'string' && raw.detail.trim() !== '') unit.detail = textOf(raw.detail, 200)
  return unit
}

/**
 * 只读覆盖率扫描（**只用于展示，不参与任何判定**）。
 * @param {string} rootDir 项目根
 * @param {Array<object>} units 归一后的单元
 * @returns {Promise<{scanned:number, covered:number, ratio:number, uncovered:string[], uncoveredTotal:number, truncated:boolean, skippedLinks:number}>}
 */
export async function scanCoverage(rootDir, units, options = {}) {
  const maxFiles = Number.isSafeInteger(options.maxFiles) && options.maxFiles > 0 ? options.maxFiles : MAX_SCAN_FILES
  const maxDepth = Number.isSafeInteger(options.maxDepth) && options.maxDepth > 0 ? options.maxDepth : MAX_SCAN_DEPTH
  const maxUncovered = Number.isSafeInteger(options.maxUncovered) && options.maxUncovered > 0 ? options.maxUncovered : MAX_UNCOVERED
  const empty = { scanned: 0, covered: 0, ratio: 0, uncovered: [], uncoveredTotal: 0, truncated: false, skippedLinks: 0 }
  let root
  try {
    root = await realpath(resolve(rootDir))
  } catch {
    return empty
  }
  const matchers = (Array.isArray(units) ? units : []).map(matcherOf).filter(Boolean)
  // 台账可声明「不算功能代码」的路径（内容资产 / 生成物 / vendored 代码），与单元覆盖同一套写法。
  const excluded = matcherForPatterns((Array.isArray(options.exclude) ? options.exclude : []).map(pathPatternOf).filter((item) => item !== ''))
  let scanned = 0
  let covered = 0
  let uncoveredTotal = 0
  let truncated = false
  let skippedLinks = 0
  const uncovered = []
  const stack = [{ dir: root, depth: 0 }]

  while (stack.length > 0) {
    const current = stack.pop()
    let entries
    try {
      entries = await readdir(current.dir, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      // 不跟随符号链接：目录可能指向项目外（只读扫描也不该越界）。
      if (entry.isSymbolicLink()) {
        skippedLinks += 1
        continue
      }
      const abs = join(current.dir, entry.name)
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name)) continue
        if (current.depth + 1 > maxDepth) {
          truncated = true
          continue
        }
        stack.push({ dir: abs, depth: current.depth + 1 })
        continue
      }
      if (!entry.isFile()) continue
      if (!CODE_EXTENSIONS.has(extname(entry.name).toLowerCase())) continue
      // 先剔掉台账声明的「不算功能代码」路径，再算扫描数——否则排除项会虚增分母。
      const rel = relative(root, abs).split(sep).join('/')
      if (excluded !== null && excluded(rel)) continue
      if (scanned >= maxFiles) {
        truncated = true
        break
      }
      scanned += 1
      if (matchers.length > 0 && matchers.some((match) => match(rel))) {
        covered += 1
        continue
      }
      uncoveredTotal += 1
      if (uncovered.length < maxUncovered) uncovered.push(rel)
    }
    if (truncated && scanned >= maxFiles) break
  }

  return {
    scanned,
    covered,
    ratio: scanned === 0 ? 0 : Math.round((covered / scanned) * 1000) / 1000,
    uncovered,
    uncoveredTotal,
    truncated,
    skippedLinks,
  }
}

/**
 * 读项目功能台账 + 只读覆盖率（永不抛）。
 * @param {string} dir 项目绝对路径
 * @returns {Promise<{ modules: null | Record<string, unknown>, modulesError: string }>}
 */
export async function readProjectModules(dir, options = {}) {
  let text
  try {
    text = await readFile(modulesPathOf(dir), 'utf8')
  } catch (error) {
    if (error !== null && typeof error === 'object' && error.code === 'ENOENT') {
      return { modules: null, modulesError: '' }
    }
    return { modules: null, modulesError: '读功能台账失败；请检查文件权限。' }
  }
  let raw
  try {
    raw = JSON.parse(text)
  } catch {
    return { modules: null, modulesError: '功能台账不是合法 JSON。' }
  }
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return { modules: null, modulesError: '功能台账不是 JSON 对象。' }
  }
  if (raw.schema !== MODULES_SCHEMA) {
    return { modules: null, modulesError: '功能台账的 schema 版本不受支持（当前支持 ' + MODULES_SCHEMA + '）。' }
  }
  const updatedAt = typeof raw.updatedAt === 'string' ? raw.updatedAt.trim() : ''
  if (updatedAt === '' || Number.isNaN(Date.parse(updatedAt))) {
    return { modules: null, modulesError: '功能台账缺少合法的 updatedAt（ISO 8601）。' }
  }
  if (!Array.isArray(raw.units)) {
    return { modules: null, modulesError: '功能台账缺少 units 数组。' }
  }

  const warnings = []
  const seen = new Set()
  const units = []
  let skipped = 0
  for (const item of raw.units) {
    const unit = unitOf(item)
    if (unit === null) {
      skipped += 1
      continue
    }
    if (seen.has(unit.id)) {
      if (warnings.length < MAX_WARNINGS) warnings.push('重复的单元 id 已跳过：' + unit.id)
      skipped += 1
      continue
    }
    seen.add(unit.id)
    units.push(unit)
    if (units.length >= MAX_UNITS) {
      if (warnings.length < MAX_WARNINGS) warnings.push('单元数超过上限 ' + MAX_UNITS + '，其余已忽略。')
      break
    }
  }

  // dependsOn 指向不存在的 id：保留原样（重构期常见），只给提示，不报错。
  for (const unit of units) {
    for (const dep of unit.dependsOn) {
      if (seen.has(dep)) continue
      if (warnings.length < MAX_WARNINGS) warnings.push(unit.id + ' 依赖了未知单元：' + dep)
    }
  }
  if (skipped > 0 && warnings.length < MAX_WARNINGS) {
    warnings.push('有 ' + String(skipped) + ' 条单元因缺字段 / 枚举非法被跳过。')
  }

  const exclude = Array.isArray(raw.exclude) ? raw.exclude : []
  const coverage = await scanCoverage(dir, units, { ...options, exclude })
  const edges = units.reduce((sum, unit) => sum + unit.dependsOn.length, 0)
  const full = units.filter((unit) => unit.level === 'full').length

  return {
    modules: {
      schema: MODULES_SCHEMA,
      revision: revisionOf(raw.revision),
      updatedAt,
      units,
      stats: { units: units.length, full, stub: units.length - full, edges },
      coverage,
      warnings,
    },
    modulesError: '',
  }
}
