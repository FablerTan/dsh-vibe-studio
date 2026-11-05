/**
 * dsh-vibe-studio — client Model：项目功能台账的展示口径（R-29 / v0.23.0）
 *
 * 数据来自 host 的只读读面（`GET /projects/item` 的增量字段 `modules` / `modulesError`），
 * host 已经把形状校验与截断做完了（INV-1：判定只有一处）。本文件**只做展示口径**：
 * 分栏 / 分组 / 排序、统计与覆盖率文案、新鲜度提示、依赖计数。
 *
 * 纪律：不碰 React、不发请求、不 import 上层（structure.md §3）；坏数据一律降级成空态，不抛错。
 */

/** 分栏顺序：先 host 后 client（与 AGENTS §0 的地图一致），没写 side 的归「其它」放最后。 */
const MODULES_SIDE_ORDER = ['host', 'client', 'shared', 'other']

const MODULES_SIDE_LABEL = {
  host: 'host 半身',
  client: 'client 半身',
  shared: '共享',
  other: '其它',
}

/** 组内排序：入口 / 可调用能力在前，纯呈现最后（与台账 role 的排序语义一致）。 */
const MODULES_ROLE_ORDER = ['entry', 'service', 'adapter', 'pure', 'ui']

/** 台账新鲜度上限（天）：与状态库同口径，复用 project-status.js 的常量避免两份魔数漂移。 */
function modulesStaleDays() {
  return typeof STATUS_STALE_DAYS === 'number' ? STATUS_STALE_DAYS : 14
}

/** 非负整数兜底：host 给什么算什么，坏值一律 0。 */
function modulesCountOf(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0
}

/** 字符串数组兜底（坏条目丢弃；不改写内容）。 */
function modulesStringsOf(value) {
  return Array.isArray(value) ? value.filter((item) => typeof item === 'string' && item.trim() !== '') : []
}

/** 单条单元：只挑视图要用到的字段（多来的字段不往视图层带，少了的给安全默认值）。 */
function normalizeProjectModulesUnit(payload) {
  const record = asRecord(payload)
  if (record === undefined) return null
  const id = asString(record.id)
  if (id === '') return null
  return {
    id,
    whenToUse: asString(record.whenToUse),
    capability: asString(record.capability),
    kind: asString(record.kind),
    role: asString(record.role),
    level: asString(record.level) === 'stub' ? 'stub' : 'full',
    side: asString(record.side),
    entry: asString(record.entry),
    owns: modulesStringsOf(record.owns),
    exports: modulesStringsOf(record.exports),
    dependsOn: modulesStringsOf(record.dependsOn),
    guard: asString(record.guard),
    constraints: modulesStringsOf(record.constraints),
    keywords: modulesStringsOf(record.keywords),
    updatedIn: asString(record.updatedIn),
    detail: asString(record.detail),
  }
}

/**
 * 归一化 host 的 `modules` 载荷（白名单 + 类型兜底）。
 *
 * 与状态库同一口径：client Model 只信**字段形状**，语义由 host 判定（INV-1）。
 * 这里必须把视图要用到的字段逐个挑出来——白名单漏一个字段，视图就永远拿不到它
 * （v0.23.3 修的正是这个：归一化时整个 `modules` 被丢掉，工作台一直显示「功能图（未登记）」）。
 * `units` 不是数组 → 当作没登记（null）；是空数组 → 空台账（照实展示 0 个单元）。
 */
function normalizeProjectModules(payload) {
  const record = asRecord(payload)
  if (record === undefined) return null
  if (!Array.isArray(record.units)) return null
  const units = []
  for (const item of record.units) {
    const unit = normalizeProjectModulesUnit(item)
    if (unit !== null) units.push(unit)
  }
  const stats = asRecord(record.stats) ?? {}
  const coverage = asRecord(record.coverage)
  const uncovered = coverage === undefined ? [] : modulesStringsOf(coverage.uncovered)
  return {
    schema: modulesCountOf(record.schema),
    revision: modulesCountOf(record.revision),
    updatedAt: asString(record.updatedAt),
    units,
    stats: {
      units: modulesCountOf(stats.units) || units.length,
      full: modulesCountOf(stats.full) || units.filter((unit) => unit.level === 'full').length,
      stub: modulesCountOf(stats.stub) || units.filter((unit) => unit.level === 'stub').length,
      edges: modulesCountOf(stats.edges),
    },
    coverage: coverage === undefined ? null : {
      scanned: modulesCountOf(coverage.scanned),
      covered: modulesCountOf(coverage.covered),
      uncovered,
      uncoveredTotal: modulesCountOf(coverage.uncoveredTotal) || uncovered.length,
      truncated: coverage.truncated === true,
      skippedLinks: modulesCountOf(coverage.skippedLinks),
    },
    warnings: modulesStringsOf(record.warnings),
  }
}

/** 从 detail 里取 modules（缺字段 / 非对象一律 null，视图按空态处理）。 */
function modulesOfDetail(detail) {
  if (detail === null || detail === undefined || typeof detail !== 'object') return null
  const modules = detail.modules
  if (modules === null || modules === undefined || typeof modules !== 'object') return null
  return Array.isArray(modules.units) ? modules : null
}

/** 从 detail 里取 modulesError（恒为字符串，缺省空串）。 */
function modulesErrorOfDetail(detail) {
  if (detail === null || detail === undefined || typeof detail !== 'object') return ''
  return asString(detail.modulesError)
}

/** 每条单元被几条别的单元依赖（图上「被依赖 N」）。 */
function modulesDependentsOf(modules) {
  const counts = {}
  const units = modules === null || modules === undefined || !Array.isArray(modules.units) ? [] : modules.units
  for (const unit of units) {
    const deps = Array.isArray(unit.dependsOn) ? unit.dependsOn : []
    for (const dep of deps) {
      const id = asString(dep)
      if (id === '') continue
      counts[id] = (typeof counts[id] === 'number' ? counts[id] : 0) + 1
    }
  }
  return counts
}

/**
 * 分组：side（host / client / shared / other）→ capability → 按 role 排序。
 * @returns {Array<{ side: string, label: string, capabilities: Array<{ capability: string, units: Array<object> }> }>}
 */
function modulesGroupsOf(modules) {
  const units = modules === null || modules === undefined || !Array.isArray(modules.units) ? [] : modules.units
  const bySide = {}
  for (const unit of units) {
    const rawSide = asString(unit.side)
    const side = MODULES_SIDE_ORDER.includes(rawSide) ? rawSide : 'other'
    const capability = asString(unit.capability) !== '' ? asString(unit.capability) : '其它'
    if (bySide[side] === undefined) bySide[side] = {}
    if (bySide[side][capability] === undefined) bySide[side][capability] = []
    bySide[side][capability].push(unit)
  }
  const groups = []
  for (const side of MODULES_SIDE_ORDER) {
    const bucket = bySide[side]
    if (bucket === undefined) continue
    const capabilities = Object.keys(bucket).sort().map((capability) => ({
      capability,
      units: bucket[capability].slice().sort((left, right) => {
        const leftRank = MODULES_ROLE_ORDER.indexOf(asString(left.role))
        const rightRank = MODULES_ROLE_ORDER.indexOf(asString(right.role))
        const leftOrder = leftRank === -1 ? MODULES_ROLE_ORDER.length : leftRank
        const rightOrder = rightRank === -1 ? MODULES_ROLE_ORDER.length : rightRank
        if (leftOrder !== rightOrder) return leftOrder - rightOrder
        return asString(left.id).localeCompare(asString(right.id))
      }),
    }))
    groups.push({ side, label: MODULES_SIDE_LABEL[side], capabilities })
  }
  return groups
}

/** 统计条文案：'18 个单元 · 依赖 24 条 · 5 个 stub'。 */
function modulesStatsTextOf(modules) {
  if (modules === null || modules === undefined) return ''
  const stats = modules.stats !== null && typeof modules.stats === 'object' ? modules.stats : {}
  const count = typeof stats.units === 'number' ? stats.units : 0
  const edges = typeof stats.edges === 'number' ? stats.edges : 0
  const stub = typeof stats.stub === 'number' ? stats.stub : 0
  const parts = [count + ' 个单元', '依赖 ' + edges + ' 条']
  if (stub > 0) parts.push(stub + ' 个 stub')
  return parts.join(' · ')
}

/** 覆盖率文案：'覆盖率 78%（42/54 文件）· 未登记 12 个'，超限时补一句。 */
function modulesCoverageTextOf(coverage) {
  if (coverage === null || coverage === undefined || typeof coverage !== 'object') return ''
  const scanned = typeof coverage.scanned === 'number' ? coverage.scanned : 0
  const covered = typeof coverage.covered === 'number' ? coverage.covered : 0
  const total = typeof coverage.uncoveredTotal === 'number' ? coverage.uncoveredTotal : 0
  if (scanned === 0) return '没扫到代码文件（项目里还没有可统计的代码）'
  const percent = Math.round((covered / scanned) * 100)
  const parts = ['覆盖率 ' + percent + '%（' + covered + '/' + scanned + ' 文件）']
  if (total > 0) parts.push('未登记 ' + total + ' 个')
  if (coverage.truncated === true) parts.push('目录较大，只扫了前 ' + scanned + ' 个代码文件')
  return parts.join(' · ')
}

/** 未覆盖文件清单（最多 host 给的 30 条；空数组表示全覆盖或没数据）。 */
function modulesUncoveredOf(modules) {
  if (modules === null || modules === undefined) return []
  const coverage = modules.coverage
  if (coverage === null || coverage === undefined || !Array.isArray(coverage.uncovered)) return []
  return coverage.uncovered.map((item) => asString(item)).filter((item) => item !== '')
}

/**
 * 新鲜度：相对时间 + 是否可能过期（与状态库同口径：超过 N 天，或早于项目创建时间）。
 * @returns {{ stale: boolean, text: string }}
 */
function modulesFreshnessOf(modules, manifest, nowMs) {
  if (modules === null || modules === undefined) return { stale: false, text: '' }
  const at = Date.parse(asString(modules.updatedAt))
  if (Number.isNaN(at)) return { stale: false, text: '' }
  const now = typeof nowMs === 'number' && Number.isFinite(nowMs) ? nowMs : Date.now()
  const days = Math.floor((now - at) / (24 * 60 * 60 * 1000))
  const relative = days <= 0 ? '今天更新' : '更新于 ' + days + ' 天前'
  const created = manifest !== null && manifest !== undefined ? Date.parse(asString(manifest.createdAt)) : NaN
  const earlierThanProject = !Number.isNaN(created) && at < created
  const stale = earlierThanProject || now - at > modulesStaleDays() * 24 * 60 * 60 * 1000
  return { stale, text: stale ? relative + '（可能过期）' : relative }
}

/** 工作台入口按钮 / 摘要用的短文案：'18 个单元 · 覆盖率 78%'；未初始化时给空串。 */
function modulesSummaryOf(modules) {
  if (modules === null || modules === undefined) return ''
  const stats = modules.stats !== null && typeof modules.stats === 'object' ? modules.stats : {}
  const count = typeof stats.units === 'number' ? stats.units : 0
  const coverage = modules.coverage
  if (coverage === null || coverage === undefined || typeof coverage !== 'object') return count + ' 个单元'
  const scanned = typeof coverage.scanned === 'number' ? coverage.scanned : 0
  if (scanned === 0) return count + ' 个单元'
  const covered = typeof coverage.covered === 'number' ? coverage.covered : 0
  return count + ' 个单元 · 覆盖率 ' + Math.round((covered / scanned) * 100) + '%'
}

/** 单元徽标：level（full 不出徽标，只标 stub）+ 角色中文名。 */
function modulesUnitBadgesOf(unit) {
  const badges = []
  const role = asString(unit === null || unit === undefined ? '' : unit.role)
  const roleLabel = { entry: '入口', service: '能力', adapter: '适配', pure: '纯函数', ui: '界面' }
  if (role !== '' && roleLabel[role] !== undefined) badges.push(roleLabel[role])
  if (asString(unit.level) === 'stub') badges.push('stub')
  return badges
}

/** 依赖文案：'依赖 a-module, b-module'（空数组返回空串）。 */
function modulesDependsTextOf(unit) {
  const deps = unit !== null && unit !== undefined && Array.isArray(unit.dependsOn) ? unit.dependsOn : []
  return deps.map((dep) => asString(dep)).filter((dep) => dep !== '').join('、')
}
