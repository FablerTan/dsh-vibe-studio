#!/usr/bin/env node
/**
 * dsh-vibe-studio — 功能台账校验（docs/modules/index.json）
 *
 * 台账回答三个问题：**有什么可复用的、什么时候用它、用它的红线是什么**。
 * 语义（whenToUse / role / constraints）由人 / AI 手写；**归属（files）由本脚本派生**，
 * 不落第二份生成物——渲染或工具需要展开结果时用 `--json` 现场取。
 *
 * 校验（任一失败即退出 1）：
 *   1. schema 结构：`schema: 1` + `units` 数组
 *   2. 每条单元：必填字段齐全、枚举合法、id 唯一、dependsOn 指向已存在 id
 *   3. owns 可解析：目录 / `*.js` / `**` / 精确文件，且目标存在；`entry` 必须在 `owns` 覆盖范围内
 *   4. **文件全覆盖**：`src/**\/*.js`（排除 `src/assets/**` 内容资产）每个文件恰好被一条单元覆盖
 *      —— 漏登记 = 红。这是台账"承重"的地方，不是装饰。
 *   5. `constraints` 只许引用**真实存在**的 `INV-n`（mainline.md）/ `Dn`（decisions.md）（写了个不存在的红线 = 红）
 *   6. `level: full` 必须完备：`exports` 非空 + `keywords` ≥ 2 + `updatedIn`（stub 允许留空）
 *   7. `detail`（详解 md）若声明则必须存在、且必须在 `docs/modules/` 下；数量不得低于基线（棘轮）
 *
 * 用法：
 *   node scripts/build-modules.mjs            # 校验（只读）
 *   node scripts/build-modules.mjs --check    # 同上（显式语义，供 pnpm check 调用）
 *   node scripts/build-modules.mjs --json     # 校验后输出展开结果（供渲染 / 工具消费）
 *   node scripts/build-modules.mjs --emit-project [--stdout]  # 派生项目侧台账 .vibe-studio/modules.json
 *
 * 零第三方依赖。**默认只读**；唯一的写盘路径是显式传 `--emit-project`（把本插件的台账投影成
 * 项目侧台账，供「功能图」页演示 / 自检），其余模式一律不写盘。
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const INDEX_FILE = 'docs/modules/index.json'

/**
 * 台账单元分片（v0.68.0 / 提案 0077）：一条单元一个文件，分支只写自己的分片；
 * `index.json` 变成**生成物**（`--emit-index`），下游（`--emit-project` / 功能图）仍读它。
 * 分片里可带 `order`（迁移时写入，决定聚合顺序）；聚合时剥掉，保持 index 与原格式一致。
 */
const UNITS_DIR = 'docs/modules/units'

/** 归属扫描范围：本插件的手写代码。内容资产（模板 / 技能文本）不是可复用代码，排除。 */
const SCAN_ROOTS = ['src']
const EXCLUDE_PREFIXES = ['src/assets/']

const REQUIRED_FIELDS = ['id', 'side', 'capability', 'kind', 'role', 'whenToUse']

/**
 * 详解 md 覆盖基线（棘轮）：**只许上升**。
 * 详解只给高频 / 易踩坑的条目写（见 dev-loop-skills §5.4 三层加载），所以不要求全覆盖，
 * 但已有的不许悄悄消失——降了就说明有人删了文档却没改台账。
 */
const DETAIL_BASELINE = 3
const ENUMS = {
  side: ['host', 'client', 'shared'],
  kind: ['kernel', 'controller', 'model', 'viewmodel', 'view', 'content-asset'],
  role: ['entry', 'service', 'adapter', 'pure', 'ui'],
  level: ['full', 'stub'],
}

/** 读分片目录；没有分片（或空）时返回 null，退回单文件台账（向后兼容）。 */
function readUnits() {
  const dir = resolve(ROOT, UNITS_DIR)
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return null
  const names = readdirSync(dir).filter((name) => name.endsWith('.json')).sort()
  if (names.length === 0) return null
  const units = []
  for (const name of names) {
    let raw
    try {
      raw = readFileSync(resolve(dir, name), 'utf8')
    } catch (err) {
      fail([`${UNITS_DIR}/${name} 读不到：${err.message}`])
    }
    let unit
    try {
      unit = JSON.parse(raw)
    } catch (err) {
      fail([`${UNITS_DIR}/${name} 不是合法 JSON：${err.message}`])
    }
    if (unit === null || typeof unit !== 'object' || Array.isArray(unit)) {
      fail([`${UNITS_DIR}/${name} 必须是一个单元对象`])
    }
    unit.__order = Number.isSafeInteger(unit.order) ? unit.order : Number.MAX_SAFE_INTEGER
    delete unit.order
    units.push(unit)
  }
  units.sort((a, b) => a.__order - b.__order || String(a.id).localeCompare(String(b.id)))
  return units.map((unit) => {
    const { __order, ...rest } = unit
    return rest
  })
}

function serializeIndex(units) {
  return JSON.stringify({ schema: 1, units }, null, 2) + '\n'
}

function loadLedger() {
  const units = readUnits()
  if (units != null) return { schema: 1, units }
  let raw
  try {
    raw = readFileSync(resolve(ROOT, INDEX_FILE), 'utf8')
  } catch {
    raw = null
  }
  if (raw == null) fail([`${INDEX_FILE} 不存在（功能台账缺失）`])
  let doc
  try {
    doc = JSON.parse(raw)
  } catch (err) {
    fail([`${INDEX_FILE} 不是合法 JSON：${err.message}`])
  }
  if (doc.schema !== 1) fail([`${INDEX_FILE} 的 schema 必须是 1（当前 ${JSON.stringify(doc.schema)}）`])
  if (!Array.isArray(doc.units) || doc.units.length === 0) fail([`${INDEX_FILE} 的 units 必须是非空数组`])
  return doc
}

function fail(lines) {
  for (const line of lines) console.error(`✖ ${line}`)
  process.exit(1)
}

function rel(abs) {
  return relative(ROOT, abs).split('\\').join('/')
}

/** 列出目录下所有 .js（递归）。 */
function walkDir(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const abs = join(dir, name)
    if (statSync(abs).isDirectory()) walkDir(abs, out)
    else if (name.endsWith('.js')) out.push(rel(abs))
  }
  return out
}

/** 展开 owns 里的一条：'dir/**' / 'dir/*.js' / 精确文件。 */
function expandOnce(pattern) {
  if (pattern.endsWith('/**')) {
    const abs = resolve(ROOT, pattern.slice(0, -2))
    return existsSync(abs) && statSync(abs).isDirectory() ? walkDir(abs) : null
  }
  if (pattern.endsWith('/*.js')) {
    const absDir = resolve(ROOT, pattern.slice(0, -5))
    if (!existsSync(absDir) || !statSync(absDir).isDirectory()) return null
    return readdirSync(absDir)
      .filter((name) => name.endsWith('.js'))
      .map((name) => rel(join(absDir, name)))
      .sort()
  }
  const abs = resolve(ROOT, pattern)
  return existsSync(abs) && statSync(abs).isFile() ? [pattern] : null
}

/**
 * 出现过的硬约束编号：`INV-n` 在 mainline.md（§2 硬约束），`Dn` 在 decisions.md（决策登记表）。
 * 台账的 constraints 只许引用这些编号（写了个不存在的红线 = 红）。
 * v0.41.0 / 提案 0052：决策表从 mainline §4 外移到 docs/decisions.md，两处都要读。
 */
function mainlineConstraintIds() {
  let mainline = null
  try {
    mainline = readFileSync(resolve(ROOT, 'docs/mainline.md'), 'utf8')
  } catch {
    return null // mainline 缺失时不阻塞台账校验（由 check-docs 报缺文件）
  }
  let decisions = ''
  try {
    decisions = readFileSync(resolve(ROOT, 'docs/decisions.md'), 'utf8')
  } catch {
    decisions = '' // 旧仓库没有 decisions.md：只校验 INV（向后兼容）
  }
  const ids = new Set()
  for (const match of mainline.matchAll(/INV-(\d+)/g)) ids.add(`INV-${match[1]}`)
  for (const match of mainline.matchAll(/\|\s*D(\d+)\s*\|/g)) ids.add(`D${match[1]}`)
  for (const match of decisions.matchAll(/\|\s*D(\d+)\s*\|/g)) ids.add(`D${match[1]}`)
  return ids
}

/**
 * 派生项目侧台账（`.vibe-studio/modules.json`）：把本插件的台账**投影**成项目侧形状，
 * 好让「功能图」页在本仓库自己身上也能看到东西（演示 / 自检用）。
 *
 * 为什么是派生而不是手写：本仓库的事实源只有 `docs/modules/index.json` 一份；
 * 手写第二份 = 两份真相（INV-10 的精神）。`source` 字段标明来源，便于将来加漂移检查。
 *
 * `updatedAt` / `revision` 取 git（台账文件最后一次提交时间 / 提交次数），保证同一份源码
 * 派生出逐字节相同的结果——不会因为"跑一次就变"而脏工作区。
 * 取的是 **author 时间（%aI）而不是 committer 时间**：`git commit --amend` 会刷新 committer 时间，
 * 那样派生物在每次 amend 后又会变一次，永远追不平。
 */
function emitProjectLedger(units, opts) {
  const git = (args) => {
    const res = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' })
    return res.status === 0 ? res.stdout.trim() : ''
  }
  const updatedAt = git(['log', '-1', '--format=%aI', '--', INDEX_FILE])
  const revision = Number.parseInt(git(['rev-list', '--count', 'HEAD', '--', INDEX_FILE]), 10)
  if (updatedAt === '') {
    fail(['派生项目台账需要 git 历史（读不到 ' + INDEX_FILE + ' 的最后提交时间）'])
  }
  const doc = {
    schema: 1,
    revision: Number.isSafeInteger(revision) && revision > 0 ? revision : 1,
    updatedAt,
    source: INDEX_FILE,
    note: '本文件由 node scripts/build-modules.mjs --emit-project 派生，别手改（事实源是 source 指向的那份）。',
    // 内容资产（模板 / 技能文本）不是功能单元，别让它们拉低覆盖率（D12）。
    // `scripts/**` 故意不排除：门禁脚本是真实代码，本来就该出现在「未登记」清单里。
    exclude: ['src/assets/**'],
    units: units.map((unit) => {
      const out = {
        id: unit.id,
        side: unit.side,
        capability: unit.capability,
        kind: unit.kind,
        role: unit.role,
        level: unit.level ?? 'full',
        whenToUse: unit.whenToUse,
        entry: unit.entry,
        owns: unit.owns,
        dependsOn: unit.dependsOn ?? [],
      }
      if (unit.exports !== undefined) out.exports = unit.exports
      if (unit.guard !== undefined) out.guard = unit.guard
      if (unit.constraints !== undefined) out.constraints = unit.constraints
      if (unit.keywords !== undefined) out.keywords = unit.keywords
      if (unit.detail !== undefined) out.detail = unit.detail
      if (unit.updatedIn !== undefined) out.updatedIn = unit.updatedIn
      return out
    }),
  }
  const text = JSON.stringify(doc, null, 2) + '\n'
  if (opts.stdout) {
    process.stdout.write(text)
    return
  }
  const target = resolve(ROOT, '.vibe-studio/modules.json')
  mkdirSync(resolve(ROOT, '.vibe-studio'), { recursive: true })
  writeFileSync(target, text, 'utf8')
  console.log(`✔ 已派生项目台账 .vibe-studio/modules.json（${doc.units.length} 条单元，revision ${doc.revision}）`)
}

function main() {
  const argv = process.argv.slice(2)
  const opts = {
    json: argv.includes('--json'),
    emitProject: argv.includes('--emit-project'),
    emitIndex: argv.includes('--emit-index'),
    allowStaleIndex: argv.includes('--allow-stale-index'),
    stdout: argv.includes('--stdout'),
  }
  for (const arg of argv) {
    if (['--check', '--json', '--emit-project', '--emit-index', '--allow-stale-index', '--stdout'].includes(arg)) continue
    if (arg === '-h' || arg === '--help') {
      console.log('用法：node scripts/build-modules.mjs [--check] [--json] [--emit-index] [--allow-stale-index] [--emit-project [--stdout]]')
      process.exit(0)
    }
    fail([`未知参数：${arg}`])
  }

  const doc = loadLedger()

  const problems = []
  const ids = new Set()
  const expanded = []
  const knownConstraints = mainlineConstraintIds()

  for (const [i, unit] of doc.units.entries()) {
    const at = `units[${i}]${unit?.id ? `（${unit.id}）` : ''}`
    if (!unit || typeof unit !== 'object') {
      problems.push(`${at} 不是对象`)
      continue
    }
    for (const field of REQUIRED_FIELDS) {
      if (typeof unit[field] !== 'string' || unit[field].trim() === '') problems.push(`${at} 缺必填字段 ${field}`)
    }
    for (const [field, allowed] of Object.entries(ENUMS)) {
      if (unit[field] != null && !allowed.includes(unit[field])) {
        problems.push(`${at} 的 ${field} 非法：${unit[field]}（允许 ${allowed.join(' / ')}）`)
      }
    }
    if (unit.level != null && !ENUMS.level.includes(unit.level)) problems.push(`${at} 的 level 非法：${unit.level}`)
    if (typeof unit.whenToUse === 'string' && unit.whenToUse.trim().length < 8) {
      problems.push(`${at} 的 whenToUse 太短（要写"什么时候用它"，不是"它是什么"）`)
    }
    if (ids.has(unit.id)) problems.push(`${at} 的 id 重复`)
    ids.add(unit.id)

    const owns = Array.isArray(unit.owns) ? unit.owns : []
    if (owns.length === 0) problems.push(`${at} 的 owns 必须是非空数组`)
    const files = []
    for (const pattern of owns) {
      const hit = expandOnce(pattern)
      if (hit == null) problems.push(`${at} 的 owns 无法解析：${pattern}`)
      else files.push(...hit)
    }
    const owned = [...new Set(files)].sort()
    if (typeof unit.entry === 'string' && unit.entry !== '' && !owned.includes(unit.entry)) {
      problems.push(`${at} 的 entry（${unit.entry}）不在 owns 覆盖范围内`)
    }
    if (Array.isArray(unit.constraints)) {
      for (const constraint of unit.constraints) {
        if (typeof constraint !== 'string' || !/^(INV-\d+|D\d+)$/.test(constraint)) {
          problems.push(`${at} 的 constraints 只允许 INV-n / Dn，实际 ${JSON.stringify(constraint)}`)
        } else if (knownConstraints != null && !knownConstraints.has(constraint)) {
          problems.push(`${at} 的 constraints 引用了不存在的编号：${constraint}（INV 在 mainline.md §2、D 在 decisions.md）`)
        }
      }
    }
    if (unit.detail != null) {
      if (typeof unit.detail !== 'string' || !unit.detail.startsWith('docs/modules/')) {
        problems.push(`${at} 的 detail 必须是 docs/modules/ 下的相对路径，实际 ${JSON.stringify(unit.detail)}`)
      } else if (!existsSync(resolve(ROOT, unit.detail))) {
        problems.push(`${at} 的 detail 指向的文件不存在：${unit.detail}`)
      }
    }
    if ((unit.level ?? 'full') === 'full') {
      if (!Array.isArray(unit.exports) || unit.exports.length === 0) {
        problems.push(`${at} 是 full，必须列 exports（可复用的导出名）；语义没核完就标 stub`)
      }
      if (!Array.isArray(unit.keywords) || unit.keywords.length < 2) {
        problems.push(`${at} 是 full，keywords 至少 2 个中文别名`)
      }
      if (typeof unit.updatedIn !== 'string' || unit.updatedIn.trim() === '') {
        problems.push(`${at} 是 full，要有 updatedIn（最近一次变更的版本）`)
      }
    }
    expanded.push({ ...unit, files: owned })
  }

  for (const unit of doc.units) {
    for (const dep of unit.dependsOn ?? []) {
      if (!ids.has(dep)) problems.push(`units（${unit.id}）的 dependsOn 指向不存在的 id：${dep}`)
    }
  }

  // 文件全覆盖：每个手写源码文件恰好归属一条单元。
  const targets = []
  for (const root of SCAN_ROOTS) {
    const abs = resolve(ROOT, root)
    if (existsSync(abs) && statSync(abs).isDirectory()) targets.push(...walkDir(abs))
  }
  const scanned = targets
    .filter((file) => !EXCLUDE_PREFIXES.some((prefix) => file.startsWith(prefix)))
    .sort()

  const ownerOf = new Map()
  for (const unit of expanded) {
    for (const file of unit.files) {
      if (ownerOf.has(file)) problems.push(`文件被两条单元同时覆盖：${file}（${ownerOf.get(file)} / ${unit.id}）`)
      else ownerOf.set(file, unit.id)
    }
  }
  for (const file of scanned) {
    if (!ownerOf.has(file)) problems.push(`源码文件未被任何单元覆盖：${file}（在 ${INDEX_FILE} 补登记或加 ignore）`)
  }

  if (problems.length > 0) {
    fail([...problems, `台账校验未通过：${problems.length} 条问题`])
  }

  const full = expanded.filter((unit) => (unit.level ?? 'full') === 'full').length
  const stub = expanded.length - full
  const withDetail = expanded.filter((unit) => typeof unit.detail === 'string' && unit.detail !== '').length
  if (withDetail < DETAIL_BASELINE) {
    fail([
      `详解 md 覆盖 ${withDetail} 条 < 基线 ${DETAIL_BASELINE}（棘轮只许上升）`,
      '要么把 detail 指向的 md 找回来，要么把 DETAIL_BASELINE 下调并写明理由。',
    ])
  }

  if (opts.emitIndex) {
    writeFileSync(resolve(ROOT, INDEX_FILE), serializeIndex(doc.units), 'utf8')
    console.log(`✔ 已生成 ${INDEX_FILE}（${doc.units.length} 条单元，来自 ${UNITS_DIR}/）`)
    return
  }

  // 分片模式下 index.json 是生成物：与分片不一致 = 忘了跑 --emit-index（分支态可显式放行）。
  if (readUnits() != null) {
    let actual = null
    try {
      actual = readFileSync(resolve(ROOT, INDEX_FILE), 'utf8')
    } catch {
      actual = null
    }
    if (!opts.allowStaleIndex && actual !== serializeIndex(doc.units)) {
      fail([
        `${INDEX_FILE} 与 ${UNITS_DIR}/ 不一致 —— 这是生成物，别手改；跑 node scripts/build-modules.mjs --emit-index`,
        '分支任务（还没合并）可以加 --allow-stale-index：索引由合并点的 scripts/integrate.mjs 统一重生成。',
      ])
    }
  }

  if (opts.emitProject) {
    emitProjectLedger(expanded, opts)
    return
  }

  if (opts.json) {
    console.log(JSON.stringify({ schema: 1, units: expanded }, null, 2))
    return
  }

  console.log(
    `✔ 台账校验通过（${expanded.length} 条单元 / ${scanned.length} 个源码文件全覆盖；` +
      `full ${full} / stub ${stub}；详解 md ${withDetail} 条 / 基线 ${DETAIL_BASELINE}）`,
  )
}

main()
