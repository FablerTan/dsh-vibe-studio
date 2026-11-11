#!/usr/bin/env node
/**
 * dsh-vibe-studio — 项目诊断扫描器（`project-diagnose` 技能的机械取证层）
 *
 * 用途：为「项目诊断」技能提供**只读**证据：依赖方向 / 契约双写 / 入口体量 / 文件体量 /
 * 文档事实对账 / 涟漪半径。**只产出候选**，判定与提案由技能流程 + 人完成。
 *
 * 用法：
 *   node <技能目录>/scripts/diagnose.mjs                 # 人读 Markdown（默认）
 *   node <技能目录>/scripts/diagnose.mjs --json          # 单个 JSON 对象
 *   node <技能目录>/scripts/diagnose.mjs --root <dir>    # 指定项目根（默认从 cwd 向上找 package.json / vibe-studio.json）
 *   node <技能目录>/scripts/diagnose.mjs --top <n>       # 每类最多展示 n 条（默认 15）
 *   node <技能目录>/scripts/diagnose.mjs --since <n>     # 涟漪半径统计最近 n 次提交（默认 20）
 *
 * 约束（与仓库纪律一致）：
 *   - 只读：不写任何文件，不跑构建，不联网；findings 不改变 exit code（0），参数 / IO 错误才 exit 2；
 *   - 零依赖：只用 `node:` 内置模块；
 *   - 不重写既有闸门：`pnpm check` / `build-modules --check` / `build-client --check` 的结果由技能流程
 *     录入报告，本脚本**不重复实现**它们的检查（INV-1 / 红线 R-K）；
 *   - 确定性：findings 按 category → file → line 排序；JSON 除 `generatedAt` 外连跑两次一致。
 *
 * 类别与判定口径见技能目录的 `references/checks.md`，报告章节见 `references/report-template.md`。
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join, posix, resolve } from 'node:path'
import process from 'node:process'

const SKIP_DIRS = new Set([
  '.git',
  'node_modules',
  '.pnpm-store',
  'dist',
  'build',
  'coverage',
  '.cache',
  '.tmp',
  'tmp',
  '.scratch',
  '.vscode',
  '.idea',
  'out',
])

const CODE_EXT = /\.(?:js|mjs|cjs|ts|tsx|jsx)$/
const DOC_EXT = /\.md$/

/** ---------------------------------------------------------------- 基础工具 */

function parseArgs(argv) {
  const args = { json: false, root: '', top: 15, since: 20, help: false, only: '' }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--json') args.json = true
    else if (arg === '--help' || arg === '-h') args.help = true
    else if (arg === '--root') args.root = String(argv[(i += 1)] ?? '')
    else if (arg === '--top') args.top = clampInt(argv[(i += 1)], 15, 1, 100)
    else if (arg === '--since') args.since = clampInt(argv[(i += 1)], 20, 1, 200)
    else if (arg === '--only') args.only = String(argv[(i += 1)] ?? '')
    else throw new Error(`未知参数：${arg}（--help 看用法）`)
  }
  return args
}

function clampInt(raw, fallback, min, max) {
  const value = Number.parseInt(String(raw ?? ''), 10)
  if (!Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, value))
}

/** 从 cwd 向上找项目根（package.json / vibe-studio.json 任一）。 */
function findRoot(start) {
  let dir = resolve(start)
  for (let i = 0; i < 12; i += 1) {
    if (existsSync(join(dir, 'package.json')) || existsSync(join(dir, 'vibe-studio.json'))) return dir
    const parent = dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  return resolve(start)
}

function toPosix(value) {
  return value.split(/[\\/]/).join('/')
}

function walk(root, rel, out = []) {
  const abs = join(root, rel)
  if (!existsSync(abs)) return out
  const entries = readdirSync(abs, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))
  for (const entry of entries) {
    if (entry.isSymbolicLink()) continue
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue
      walk(root, posix.join(rel, entry.name), out)
      continue
    }
    if (!entry.isFile()) continue
    out.push(posix.join(rel, entry.name))
  }
  return out
}

function readText(root, rel) {
  try {
    return readFileSync(join(root, rel), 'utf8')
  } catch {
    return null
  }
}

function lineOf(text, index) {
  let line = 1
  for (let i = 0; i < index && i < text.length; i += 1) if (text.charCodeAt(i) === 10) line += 1
  return line
}

function lineText(text, index) {
  const start = text.lastIndexOf('\n', Math.max(0, index - 1)) + 1
  const end = text.indexOf('\n', index)
  return text.slice(start, end === -1 ? undefined : end).trim()
}

function matchAll(text, re) {
  const out = []
  if (!re.global) re = new RegExp(re.source, `${re.flags}g`)
  re.lastIndex = 0
  let match = re.exec(text)
  while (match !== null) {
    out.push(match)
    if (match[0] === '') re.lastIndex += 1
    match = re.exec(text)
  }
  return out
}

function uniq(values) {
  return [...new Set(values)]
}

function sortFindings(findings) {
  return findings.sort((a, b) => {
    if (a.category !== b.category) return a.category < b.category ? -1 : 1
    if (a.file !== b.file) return a.file < b.file ? -1 : 1
    return (a.line ?? 0) - (b.line ?? 0)
  })
}

function finding(category, severity, confidence, file, line, evidence, why) {
  return { category, severity, confidence, file, line, evidence, why }
}

/** ---------------------------------------------------------------- git */

function gitLog(root, since) {
  const result = spawnSync(
    'git',
    ['log', `-n${since}`, '--name-only', '--pretty=format:--%H'],
    { cwd: root, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 },
  )
  if (result.error || result.status !== 0) return null
  const commits = []
  let current = null
  for (const rawLine of (result.stdout ?? '').split('\n')) {
    const line = rawLine.trim()
    if (line === '') continue
    if (line.startsWith('--')) {
      current = { hash: line.slice(2), files: [] }
      commits.push(current)
      continue
    }
    if (current !== null) current.files.push(toPosix(line))
  }
  return commits
}

/** ---------------------------------------------------------------- 1 依赖方向 */

const CAP_IN_HOST = /^src\/host\/capabilities\/([^/]+)\//
const CAP_IN_CLIENT = /^src\/client\/capabilities\/([^/]+)\//
const KERNEL_HOST = 'src/host/kernel/'
const KERNEL_CLIENT = 'src/client/kernel/'

function capabilityOf(rel) {
  const host = CAP_IN_HOST.exec(rel)
  if (host !== null) return host[1]
  if (rel.startsWith(KERNEL_HOST)) return 'kernel'
  return null
}

function collectImports(text) {
  const specs = []
  for (const re of [/from\s+'([^']+)'/g, /from\s+"([^"]+)"/g, /import\s+'([^']+)'/g, /import\s+"([^"]+)"/g]) {
    for (const match of matchAll(text, re)) specs.push({ spec: match[1], index: match.index })
  }
  return specs
}

function checkDepDirection(root) {
  const findings = []
  const files = walk(root, 'src/host').filter((rel) => CODE_EXT.test(rel))
  let imports = 0
  let cross = 0
  let kernelToCapability = 0
  for (const rel of files) {
    const text = readText(root, rel)
    if (text === null) continue
    if (!CODE_EXT.test(rel)) continue
    const current = capabilityOf(rel)
    if (current === null) continue
    for (const { spec, index } of collectImports(text)) {
      if (!spec.startsWith('.')) continue
      imports += 1
      const target = toPosix(posix.normalize(posix.join(posix.dirname(rel), spec)))
      const targetCap = capabilityOf(target)
      if (targetCap === null) continue
      if (current === 'kernel' && targetCap !== 'kernel') {
        kernelToCapability += 1
        findings.push(
          finding(
            'dep-direction',
            'high',
            'mechanical',
            rel,
            lineOf(text, index),
            `${spec} → ${target}`,
            'kernel 反向 import 能力（docs/structure.md §3 只允许能力 → kernel）',
          ),
        )
        continue
      }
      if (current !== 'kernel' && targetCap !== 'kernel' && targetCap !== current) {
        cross += 1
        findings.push(
          finding(
            'dep-direction',
            'high',
            'mechanical',
            rel,
            lineOf(text, index),
            `${spec} → ${target}`,
            `能力 ${current} 直接 import 能力 ${targetCap}（应经组合根注入 / kernel 契约）`,
          ),
        )
      }
    }
  }

  // client model 层：不 import React、不 import 上层（view / viewmodel）
  // 只看真实 import / require，不扫注释（模型文件里常写「本文件不碰 React」的纪律说明）
  const clientModels = walk(root, 'src/client').filter((rel) => rel.includes('/model/') && CODE_EXT.test(rel))
  for (const rel of clientModels) {
    const text = readText(root, rel)
    if (text === null) continue
    for (const { spec, index } of collectImports(text)) {
      if (spec === 'react' || spec.startsWith('react/')) {
        findings.push(
          finding('dep-direction', 'high', 'mechanical', rel, lineOf(text, index), spec, 'client Model 不 import React（docs/structure.md §3）'),
        )
      }
      if (/\/(?:view|viewmodel)\//.test(spec)) {
        findings.push(
          finding('dep-direction', 'high', 'mechanical', rel, lineOf(text, index), spec, 'client Model 不 import 上层（view / viewmodel）'),
        )
      }
    }
    for (const match of matchAll(text, /require\(\s*['"]react['"]\s*\)/g)) {
      findings.push(
        finding('dep-direction', 'high', 'mechanical', rel, lineOf(text, match.index), lineText(text, match.index), 'client Model 不 require React（docs/structure.md §3）'),
      )
    }
  }

  const status = findings.length > 0 ? 'fail' : 'pass'
  return {
    id: 'dep-direction',
    title: '依赖方向',
    status,
    note:
      findings.length === 0
        ? `${imports} 条相对 import：跨能力 0、kernel → 能力 0；client Model 层 0 处 React / 上层引用`
        : `跨能力 import ${cross} 处、kernel → 能力 ${kernelToCapability} 处`,
    findings: sortFindings(findings),
    metrics: { imports, crossCapability: cross, kernelToCapability },
  }
}

/** ---------------------------------------------------------------- 2 契约双写 */

function halves(root) {
  const host = walk(root, 'src/host').filter((rel) => CODE_EXT.test(rel))
  const client = walk(root, 'src/client').filter((rel) => CODE_EXT.test(rel))
  return { host, client }
}

function probeText(root) {
  const probes = walk(root, 'scripts').filter((rel) => /probe-.*\.mjs$/.test(rel))
  return probes.map((rel) => readText(root, rel) ?? '').join('\n')
}

function literalsOf(text, pattern) {
  return matchAll(text, pattern).map((match) => ({ value: match[2] ?? match[1], index: match.index }))
}

function collectRouteLiterals(root, files) {
  const byValue = new Map()
  for (const rel of files) {
    const text = readText(root, rel)
    if (text === null) continue
    for (const match of matchAll(text, /'(\/[a-z][a-z0-9/_-]*)'/g)) {
      const value = match[1]
      if (value === '/') continue
      if (!byValue.has(value)) byValue.set(value, [])
      byValue.get(value).push({ file: rel, line: lineOf(text, match.index), text: lineText(text, match.index) })
    }
  }
  return byValue
}

function collectEnums(root, files) {
  const enums = []
  for (const rel of files) {
    const text = readText(root, rel)
    if (text === null) continue
    // 只认「纯字符串数组」：内容里出现 { } ( ) 的一律跳过（那是对像表 / 列视图，不是枚举）
    for (const match of matchAll(text, /(?:const|export\s+const)\s+([A-Z][A-Z0-9_]+)\s*=\s*\[([^\]{}([\]]*)\]/g)) {
      const values = matchAll(match[2], /'([^']+)'|"([^"]+)"/g).map((item) => item[1] ?? item[2])
      if (values.length < 4) continue
      if (values.some((value) => /[,{}()]/.test(value))) continue
      enums.push({ name: match[1], values, file: rel, line: lineOf(text, match.index) })
    }
  }
  return enums
}

/** 名字族匹配：同名，或一侧名字是另一侧的后缀（STATUS_GROUPS ↔ TASK_STATUS_GROUPS）。 */
function sameEnumFamily(a, b) {
  if (a === b) return true
  return a.length >= 6 && b.length >= 6 && (a.endsWith(b) || b.endsWith(a))
}

function checkContractDuplication(root) {
  const findings = []
  const { host, client } = halves(root)
  const probes = probeText(root)
  const hostRoute = collectRouteLiterals(root, host)
  const clientRoute = collectRouteLiterals(root, client)

  // (a) 格式类常量：两侧同名常量必须同值，并有跨半身断言
  const formatConsts = new Map()
  for (const [side, files] of [['host', host], ['client', client]]) {
    for (const rel of files) {
      const text = readText(root, rel)
      if (text === null) continue
      for (const match of matchAll(text, /(?:export\s+const|const)\s+([A-Z][A-Z0-9_]*FORMAT)\s*=\s*'([^']+)'/g)) {
        if (!formatConsts.has(match[1])) formatConsts.set(match[1], [])
        formatConsts.get(match[1]).push({ side, value: match[2], file: rel, line: lineOf(text, match.index) })
      }
    }
  }
  for (const [name, entries] of [...formatConsts.entries()].sort()) {
    const sides = uniq(entries.map((entry) => entry.side))
    if (sides.length < 2) continue
    const values = uniq(entries.map((entry) => entry.value))
    const asserted = probes.includes(name)
    if (values.length > 1) {
      findings.push(
        finding('contract-duplication', 'high', 'mechanical', entries[0].file, entries[0].line, `${name}：${entries.map((entry) => `${entry.side}=${entry.value}`).join(' / ')}`, '两侧同值常量已漂移：写面会被拒（历史事故 v0.32.1）'),
      )
    } else if (!asserted) {
      findings.push(
        finding('contract-duplication', 'medium', 'mechanical', entries[0].file, entries[0].line, `${name} = ${values[0]}（无跨半身断言）`, '两侧同值但探针没有同值断言，下一次只改一侧无人拦'),
      )
    }
  }

  // (b) 路由 / 协议字面量：host 与 client 各写一份
  for (const [value, entries] of [...hostRoute.entries()].sort()) {
    if (!clientRoute.has(value)) continue
    const covered = probes.includes(value)
    findings.push(
      finding(
        'contract-duplication',
        covered ? 'low' : 'medium',
        'high',
        entries[0].file,
        entries[0].line,
        `${value}（host ${entries.length} 处 / client ${clientRoute.get(value).length} 处）`,
        covered ? '字面量双写，行为已有探针覆盖（可记录，不必解耦）' : '字面量双写且探针没有覆盖，任一侧改动可能静默失效',
      ),
    )
  }

  // (c) 枚举数组：两侧各写一份
  const hostEnums = collectEnums(root, host)
  const clientEnums = collectEnums(root, client)
  for (const hostEnum of hostEnums) {
    for (const clientEnum of clientEnums) {
      if (!sameEnumFamily(hostEnum.name, clientEnum.name)) continue
      const shared = hostEnum.values.filter((value) => clientEnum.values.includes(value))
      if (shared.length < 3) continue
      if (shared.length !== hostEnum.values.length || shared.length !== clientEnum.values.length) {
        findings.push(
          finding(
            'contract-duplication',
            'medium',
            'medium',
            hostEnum.file,
            hostEnum.line,
            `${hostEnum.name}（host ${hostEnum.values.length}）vs ${clientEnum.name}（client ${clientEnum.values.length}）`,
            `枚举值与另一侧不一致（交集 ${shared.length}）：两侧可独立改动，需人工确认是真漂移还是有意收窄`,
          ),
        )
        continue
      }
      const covered = shared.some((value) => probes.includes(`'${value}'`))
      findings.push(
        finding(
          'contract-duplication',
          covered ? 'low' : 'medium',
          'high',
          hostEnum.file,
          hostEnum.line,
          `${hostEnum.name}（${shared.length} 项）与客户端同名枚举同值`,
          covered ? '枚举双写，行为已有探针覆盖（可记录）' : '枚举双写且探针没有覆盖',
        ),
      )
    }
  }

  // (d) kernel 词表：能力专属错误码 / 文案进了 kernel
  const kernelFiles = [...walk(root, KERNEL_HOST), ...walk(root, KERNEL_CLIENT)].filter((rel) => CODE_EXT.test(rel))
  const kernelCodes = new Map()
  for (const rel of kernelFiles) {
    const text = readText(root, rel)
    if (text === null) continue
    // 两种写法都抓：引号字面量（client 文案分支）+ 对象字面量的裸键（host 状态码表）
    const bareKeys = /^\s{0,4}((?:TASK|SKETCH|MCP|PROJECT)_[A-Z0-9_]+)\s*:/gm
    for (const match of [...matchAll(text, /'((?:TASK|SKETCH|MCP|PROJECT)_[A-Z0-9_]+)'/g), ...matchAll(text, bareKeys)]) {
      const code = match[1]
      const prefix = code.split('_')[0]
      if (!kernelCodes.has(`${prefix}:${rel}`)) kernelCodes.set(`${prefix}:${rel}`, { prefix, file: rel, codes: [], lines: [] })
      const entry = kernelCodes.get(`${prefix}:${rel}`)
      entry.codes.push(code)
      entry.lines.push(lineOf(text, match.index))
    }
  }
  for (const entry of [...kernelCodes.values()].sort((a, b) => (a.file < b.file ? -1 : 1))) {
    const codes = uniq(entry.codes)
    findings.push(
      finding(
        'contract-duplication',
        codes.length >= 3 ? 'medium' : 'low',
        'mechanical',
        entry.file,
        entry.lines[0],
        `${codes.length} 个 ${entry.prefix}_ 专属错误码：${codes.slice(0, 6).join(', ')}${codes.length > 6 ? ' …' : ''}`,
        '能力专属语义进 kernel：每加一个能力都要改 kernel（docs/structure.md §3 要求 kernel 只放跨能力机制）',
      ),
    )
  }

  sortFindings(findings)
  const counted = findings.filter((item) => item.severity === 'medium' || item.severity === 'high')
  return {
    id: 'contract-duplication',
    title: '契约双写',
    status: findings.some((item) => item.severity === 'high' || item.severity === 'medium') ? 'fail' : 'pass',
    note: `${findings.length} 条候选；其中需要计数（medium / high）${counted.length} 条`,
    findings,
    metrics: { total: findings.length, counted: counted.length },
  }
}

/** ---------------------------------------------------------------- 3 入口体量 */

function changeCounts(root, since) {
  const commits = gitLog(root, since)
  if (commits === null) return null
  const counts = new Map()
  for (const commit of commits) {
    for (const file of uniq(commit.files)) counts.set(file, (counts.get(file) ?? 0) + 1)
  }
  return { commits, counts }
}

function checkEntryFat(root, since) {
  const changes = changeCounts(root, since)
  const findings = []
  const entries = ['src/index.js', 'src/client/app.js']
  const detail = []
  for (const rel of entries) {
    const text = readText(root, rel)
    if (text === null) continue
    const lines = text.split('\n').length
    const changed = changes?.counts.get(rel) ?? 0
    detail.push({ file: rel, lines, changed })
    if (rel === 'src/index.js') continue
    if (lines >= 600 && changed >= 6) {
      findings.push(
        finding(
          'entry-fat',
          'high',
          'high',
          rel,
          1,
          `${lines} 行；最近 ${since} 次提交里被改 ${changed} 次`,
          '组合根体量大且改动频繁：人工确认其中有多少是业务判断（装配层本应只做注册）',
        ),
      )
    } else if (lines >= 400) {
      findings.push(
        finding('entry-fat', 'medium', 'medium', rel, 1, `${lines} 行；最近 ${since} 次提交里被改 ${changed} 次`, '组合根偏胖：确认是否混入业务状态 / 流程'),
      )
    }
  }
  if (changes === null) {
    findings.push(finding('entry-fat', 'info', 'mechanical', 'git', 0, '没有 git 历史', '无 git 时跳过改动频次，只报体量'))
  }
  return {
    id: 'entry-fat',
    title: '入口与组合根',
    status: detail.length === 0 ? 'n-a' : findings.some((item) => item.severity === 'high' || item.severity === 'medium') ? 'fail' : 'pass',
    note: detail.map((item) => `${item.file} ${item.lines} 行 / 近 ${since} 次提交改 ${item.changed} 次`).join('；'),
    findings,
    metrics: { entries: detail, highCount: findings.filter((item) => item.severity === 'high').length },
  }
}

/** ---------------------------------------------------------------- 4 文件体量 / 层位 */

function checkFileLayer(root, top) {
  const findings = []
  const files = walk(root, 'src').filter((rel) => CODE_EXT.test(rel) && !rel.startsWith('src/assets/'))
  const sized = []
  for (const rel of files) {
    const text = readText(root, rel)
    if (text === null) continue
    const lines = text.split('\n').length
    sized.push({ rel, lines })
    if (lines >= 800) {
      findings.push(finding('file-layer', 'high', 'mechanical', rel, 1, `${lines} 行`, '单文件体量很大：按职责拆，不按行数拆（体量大 ≠ 耦合）'))
    } else if (lines >= 500) {
      findings.push(finding('file-layer', 'medium', 'mechanical', rel, 1, `${lines} 行`, '单文件偏大：确认是否混了两个以上职责'))
    } else if (lines >= 300) {
      findings.push(finding('file-layer', 'low', 'mechanical', rel, 1, `${lines} 行`, '记录：接近拆分阈值'))
    }
  }
  sized.sort((a, b) => b.lines - a.lines)
  const findingsSorted = findings.sort((a, b) => b.line - a.line).slice(0, top)
  return {
    id: 'file-layer',
    title: '文件体量',
    status: sized.length === 0 ? 'n-a' : 'pass',
    note: `扫描 ${sized.length} 个源码文件；>500 行 ${sized.filter((item) => item.lines > 500).length} 个、>800 行 ${sized.filter((item) => item.lines > 800).length} 个（不参与耦合总评，进「拆分批次」）`,
    findings: findingsSorted,
    metrics: { scanned: sized.length, over500: sized.filter((item) => item.lines > 500).length, over800: sized.filter((item) => item.lines > 800).length, top: sized.slice(0, 5) },
  }
}

/** ---------------------------------------------------------------- 5 文档事实对账 */

/**
 * 文档事实对账的扫描范围：
 * - `README.md`（**去掉「版本历史」段**：带版本号 / 日期的记录是当时的快照，不参与退役）
 * - `AGENTS.md`、`docs/*.md`（`docs/changes/**` 是历史；需求账本有两份——活文档 `docs/roadmap.md`
 *   与历史快照 `docs/roadmap-archive.md`——账本行里的数字是快照，快照文档整份跳过）
 * - `src/assets/skills/` 下的 md（事实源；`.agents/skills/` 是副本，不重复扫）
 */
function docTargets(root) {
  const out = []
  const push = (rel) => {
    if (existsSync(join(root, rel)) && !out.includes(rel)) out.push(rel)
  }
  push('README.md')
  push('AGENTS.md')
  for (const rel of walk(root, 'docs')) {
    if (!DOC_EXT.test(rel)) continue
    if (rel.startsWith('docs/changes/')) continue
    push(rel)
  }
  for (const rel of walk(root, 'src/assets/skills')) {
    if (DOC_EXT.test(rel)) push(rel)
  }
  return out
}

function readPackageVersion(root) {
  const text = readText(root, 'package.json')
  if (text === null) return null
  try {
    return JSON.parse(text).version ?? null
  } catch {
    return null
  }
}

/** 历史 / 迁移语境的说明不是腐化：同段在讲旧版本时不报。 */
const HISTORICAL = /迁移|旧格式|不再兼容|不再被读|不再支持|升级前|历史上|当年|已废弃/
/** 账本行（带 R-号）里的数字是快照。 */
const LEDGER_LINE = /R-\d/
/** README「版本历史」之前才是「描述现在」。 */
function liveText(text) {
  const cut = text.indexOf('\n## 版本历史')
  return cut === -1 ? text : text.slice(0, cut)
}

/** 记录类文档（调研稿 / 规划稿 / 设计稿 / 日期快照）整份不入「描述现在」的对账。 */
function isRecordDoc(text) {
  return /调研稿|规划稿|设计稿|快照/.test(text.split('\n').slice(0, 20).join('\n'))
}

/**
 * 每行是否处于「历史章节」：版本历史 / 迁移路线 / 已落地条目及其续行。
 * 文档里的带版本号记录是当时的快照，不该被判成腐化（docs/dev-loop-skills.md §4.2 规则 4）。
 */
function historyMask(live) {
  const lines = live.split('\n')
  const mask = []
  let history = false
  for (const line of lines) {
    if (/^#{1,6}\s/.test(line)) history = /(迁移|历史|版本历史|变更记录|升级路线)/.test(line)
    else if (/^\s*\d+\.\s+\*\*v\d/.test(line) || /^\s*[-*]\s*\*\*v\d/.test(line)) history = true
    else if (/^\s*\d+\.\s+\*\*/.test(line)) history = false
    mask.push(history)
  }
  return mask
}

function countPrimitives(root) {
  const rel = 'src/client/capabilities/sketches/model/sketch-elements.js'
  const text = readText(root, rel)
  if (text === null) return null
  const start = text.indexOf('const SKETCH_PRIMITIVES = {')
  if (start === -1) return null
  const block = text.slice(start)
  let count = 0
  for (const line of block.split('\n')) {
    if (line === '}') break
    if (/^ {2}[a-z][a-z0-9]*: \{/.test(line)) count += 1
  }
  return count
}

function countTags(root) {
  const rel = 'src/client/capabilities/sketches/model/sketch-elements.js'
  const text = readText(root, rel)
  if (text === null) return null
  const start = text.indexOf('const SKETCH_TAG_GROUPS = {')
  if (start === -1) return null
  const block = text.slice(start)
  const end = block.indexOf('\n}\n')
  const body = end === -1 ? block : block.slice(0, end)
  return matchAll(body, /^\s*\{ id: '/gm).length
}


/** 已交付的 R 号：活跃账本 + 历史快照两份都要读（只读活跃账本会漏掉搬进存档的老需求）。 */
const ROADMAP_LEDGERS = ['docs/roadmap.md', 'docs/roadmap-archive.md']

function roadmapDoneIds(root) {
  const done = new Set()
  for (const rel of ROADMAP_LEDGERS) {
    const text = readText(root, rel)
    if (text === null) continue
    for (const match of matchAll(text, /R-(\d+)[^\n]*✅/g)) done.add(match[1])
  }
  return done
}

function checkDocClaim(root) {
  const findings = []
  const targets = docTargets(root)
  const version = readPackageVersion(root)
  const primitives = countPrimitives(root)
  const tags = countTags(root)

  // (a) 格式常量：源码常量族（如 ui-sketch/v3）与文档声明
  const families = new Map()
  for (const rel of walk(root, 'src').filter((item) => CODE_EXT.test(item))) {
    const text = readText(root, rel)
    if (text === null) continue
    for (const match of matchAll(text, /[A-Z][A-Z0-9_]*FORMAT\s*=\s*'([a-z-]+\/v\d+)'/g)) {
      const [family, versionPart] = match[1].split('/v')
      families.set(family, { current: Number(versionPart), value: match[1] })
    }
  }

  let recordDocs = 0
  for (const rel of targets) {
    const text = readText(root, rel)
    if (text === null) continue
    const live = rel === 'README.md' ? liveText(text) : text
    const recordDoc = isRecordDoc(text)
    if (recordDoc) recordDocs += 1
    const mask = historyMask(live)
    const isHistoryLine = (index) => {
      const line = lineOf(live, index)
      return mask[line - 1] === true
    }
    // 账本是快照（只看头部版本号；需求状态行里的数字不参与对账）
    const ledgerDoc = ROADMAP_LEDGERS.includes(rel)
    if (recordDoc) continue

    // (a) 格式版本
    for (const [family, info] of ledgerDoc ? [] : [...families.entries()].sort()) {
      const escaped = family.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      for (const match of matchAll(live, new RegExp(`${escaped}/v(\\d+)`, 'g'))) {
        const found = Number(match[1])
        if (found === info.current) continue
        if (HISTORICAL.test(lineText(live, match.index))) continue
        if (LEDGER_LINE.test(lineText(live, match.index))) continue
        if (isHistoryLine(match.index)) continue
        findings.push(
          finding('doc-claim', 'medium', 'mechanical', rel, lineOf(text, match.index), `${family}/v${found}（源码是 ${info.value}）`, `文档把当前格式写成 v${found}，源码常量是 v${info.current}`),
        )
      }
    }

    // (b) 版本基线 / 当前版本（只看头部 40 行，避免版本历史噪音）
    if (version !== null) {
      const head = live.split('\n').slice(0, 40).join('\n')
      for (const match of matchAll(head, /(版本基线|当前版本)[^\n]{0,24}?v?(\d+\.\d+\.\d+)/g)) {
        if (match[2] === version) continue
        findings.push(
          finding('doc-claim', 'medium', 'mechanical', rel, lineOf(text, match.index), `${match[1]} ${match[2]}（package.json ${version}）`, '文档声明的版本与 package.json 不一致'),
        )
      }
    }

    // (c) 枚举计数：原语 / 语义标签 / 技能
    const countChecks = [
      { label: '原语', actual: primitives, re: /(\d+)\s*个原语/g },
      { label: '语义标签', actual: tags, re: /(\d+)\s*个(?:语义标签|标签)/g },
    ]
    for (const check of ledgerDoc ? [] : countChecks) {
      if (check.actual === null) continue
      for (const match of matchAll(live, check.re)) {
        const declared = Number(match[1])
        if (declared === check.actual) continue
        if (HISTORICAL.test(lineText(live, match.index))) continue
        if (isHistoryLine(match.index)) continue
        findings.push(
          finding(
            'doc-claim',
            check.info === true ? 'info' : 'medium',
            'high',
            rel,
            lineOf(text, match.index),
            `${declared} 个${check.label}（源码注册表 ${check.actual} 个）`,
            check.info === true ? '「技能」可能指不同集合（资产 catalog / 项目副本），人工确认' : `文档声明的${check.label}个数与源码注册表不一致`,
          ),
        )
      }
    }
  }

  // (d) 绝对化措辞：唯一可写 / 全部只读 / 只有一份 …（结构性文档，逐条人工复核）
  const ABSOLUTE = /唯一(?:可写|写入口|实现源|数据源)|全部只读|插件只读|只有一份|不再有第二/g
  const absoluteTargets = targets.filter((rel) => !rel.startsWith('src/assets/skills/'))
  const absoluteSeen = new Set()
  let absoluteTotal = 0
  for (const rel of absoluteTargets) {
    if (absoluteTotal >= 20) break
    const text = readText(root, rel)
    if (text === null) continue
    if (isRecordDoc(text)) continue
    const live = rel === 'README.md' ? liveText(text) : text
    const absMask = historyMask(live)
    let perDoc = 0
    for (const match of matchAll(live, ABSOLUTE)) {
      if (perDoc >= 2 || absoluteTotal >= 20) break
      const line = lineOf(text, match.index)
      if (absMask[line - 1] === true) continue
      if (absoluteSeen.has(`${rel}:${line}`)) continue
      absoluteSeen.add(`${rel}:${line}`)
      perDoc += 1
      absoluteTotal += 1
      findings.push(
        finding('doc-claim', 'info', 'low', rel, line, lineText(live, match.index).slice(0, 120), '绝对化措辞：核对是否有后加例外（INV-5 例外 / 新决策），人工复核'),
      )
    }
  }

  // (e) 状态词滞后：文档说「待提案 / 未立项」，但同一文件引用的 R 号在 roadmap 已 ✅
  const doneIds = roadmapDoneIds(root)
  for (const rel of targets) {
    if (ROADMAP_LEDGERS.includes(rel)) continue
    const text = readText(root, rel)
    if (text === null) continue
    const live = rel === 'README.md' ? liveText(text) : text
    const ids = uniq(matchAll(live, /R-(\d+)/g).map((match) => match[1]))
    const done = ids.filter((id) => doneIds.has(id))
    if (done.length === 0) continue
    const statusMask = historyMask(live)
    for (const match of matchAll(live, /(待提案|未立项|待开工)/g)) {
      if (statusMask[lineOf(live, match.index) - 1] === true) continue
      findings.push(
        finding('doc-claim', 'info', 'low', rel, lineOf(text, match.index), lineText(live, match.index).slice(0, 120), `同文件引用的 R-${done.join(' / R-')} 在 roadmap 已 ✅：状态词可能过期`),
      )
    }
  }

  // 去重：同一位置同一证据只留一条
  const deduped = []
  const seen = new Set()
  for (const item of sortFindings(findings)) {
    const key = `${item.category}:${item.file}:${item.line}:${item.evidence}`
    if (seen.has(key)) continue
    seen.add(key)
    deduped.push(item)
  }
  const counted = deduped.filter((item) => item.severity === 'medium' || item.severity === 'high')
  return {
    id: 'doc-claim',
    title: '源码与文档一致性',
    status: targets.length === 0 ? 'n-a' : counted.length > 0 ? 'fail' : 'pass',
    note: `${deduped.length} 条候选（medium / high ${counted.length} 条；info 需人工复核）；口径：格式常量 / 版本基线 / 枚举计数 / 绝对化措辞 / 状态词；扫描 ${targets.length} 份文档（跳过提案正文、记录类文档 ${recordDocs} 份、版本历史与迁移路线章节）`,
    findings: deduped,
    metrics: { total: deduped.length, counted: counted.length, docsScanned: targets.length, recordDocs },
  }
}

/** ---------------------------------------------------------------- 6 涟漪半径 */

function checkRipple(root, since) {
  const changes = changeCounts(root, since)
  if (changes === null || changes.commits.length === 0) {
    return { id: 'ripple', title: '涟漪半径', status: 'n-a', note: '没有 git 历史：跳过', findings: [], metrics: {} }
  }
  const perCommit = changes.commits.map((commit) => {
    const files = uniq(commit.files)
    const dirs = uniq(files.map((file) => posix.dirname(file)))
    const categories = []
    const has = (pattern) => files.some((file) => pattern.test(file))
    if (has(/^lib\//)) categories.push('生成物')
    if (has(/^(?:docs\/modules\/index\.json|\.vibe-studio\/modules\.json)$/)) categories.push('台账')
    if (has(/^scripts\/probe-/)) categories.push('探针')
    if (has(/^(?:README\.md|AGENTS\.md|docs\/)/)) categories.push('文档')
    if (has(/^package\.json$/)) categories.push('版本号')
    return { hash: commit.hash.slice(0, 7), files: files.length, dirs: dirs.length, categories, sample: files.slice(0, 6) }
  })
  const sizes = perCommit.map((item) => item.files).sort((a, b) => a - b)
  const median = sizes.length === 0 ? 0 : sizes[Math.floor((sizes.length - 1) / 2)]
  const max = sizes.length === 0 ? 0 : sizes[sizes.length - 1]
  const policyCategories = uniq(perCommit.flatMap((item) => item.categories))
  return {
    id: 'ripple',
    title: '涟漪半径',
    status: 'pass',
    note: `最近 ${since} 次提交：文件数中位数 ${median}、最大 ${max}；必备同改类别 ${policyCategories.join(' / ') || '无'}（这些是仓库纪律要求的**政策耦合**，不计入耦合总评）`,
    findings: [
      finding('ripple', 'info', 'mechanical', 'git', 0, `中位数 ${median} 文件 / 最大 ${max} 文件`, '一次改动的文件数；命中必备同改类别的是政策耦合，不是设计缺陷'),
    ],
    metrics: { since, commits: perCommit.length, medianFiles: median, maxFiles: max, policyCategories, perCommit },
  }
}

/** ---------------------------------------------------------------- 6' 既有闸门 / 台账（只引用，不重写） */

function stubGate() {
  return {
    id: 'doc-gate',
    title: '既有闸门状态',
    status: 'n-a',
    note: '由技能流程运行 `pnpm check`（或至少 `node scripts/check-docs.mjs`）并把退出码与摘要录入报告；本脚本不重复实现，也不重跑构建（INV-1 / 红线 R-K）',
    findings: [],
    metrics: {},
  }
}

function stubInventory() {
  return {
    id: 'inventory',
    title: '文件归属与台账覆盖',
    status: 'n-a',
    note: '由技能流程运行 `node scripts/build-modules.mjs --check` 并把结果录入报告；本脚本不重写台账校验',
    findings: [],
    metrics: {},
  }
}

/** ---------------------------------------------------------------- 总评 */

function summarize(checks) {
  const dep = checks.find((check) => check.id === 'dep-direction')?.metrics ?? {}
  const contract = checks.find((check) => check.id === 'contract-duplication')?.metrics ?? {}
  const entry = checks.find((check) => check.id === 'entry-fat')?.metrics ?? {}
  const fileLayer = checks.find((check) => check.id === 'file-layer')?.metrics ?? {}
  const doc = checks.find((check) => check.id === 'doc-claim')?.metrics ?? {}
  const ripple = checks.find((check) => check.id === 'ripple')?.metrics ?? {}

  const points = []
  if ((dep.crossCapability ?? 0) > 0) points.push({ item: 'M1 跨能力 import', value: 3 })
  if ((dep.kernelToCapability ?? 0) > 0) points.push({ item: 'M2 kernel → 能力', value: 3 })
  const contractPoints = Math.min(3, contract.counted ?? 0)
  if (contractPoints > 0) points.push({ item: 'M3 契约双写（无断言）', value: contractPoints })
  if ((entry.highCount ?? 0) > 0) points.push({ item: 'M4 组合根体量 + 改动频次', value: 2 })

  const total = points.reduce((sum, item) => sum + item.value, 0)
  const verdict = total >= 3 ? 'coupling-high' : total >= 1 ? 'coupling-watch' : 'healthy'
  return {
    verdict,
    mustPropose: verdict === 'coupling-high',
    points: total,
    breakdown: points,
    metrics: {
      crossCapabilityImports: dep.crossCapability ?? null,
      kernelToCapabilityImports: dep.kernelToCapability ?? null,
      unassertedContract: contract.counted ?? null,
      entryHigh: entry.highCount ?? null,
      fileLayerOver500: fileLayer.over500 ?? null,
      docMismatch: doc.counted ?? null,
      rippleMedianFiles: ripple.medianFiles ?? null,
    },
  }
}

/** ---------------------------------------------------------------- 渲染 */

const VERDICT_LABEL = {
  healthy: '结构健康（0 分）：未发现计权耦合',
  'coupling-watch': '结构健康，但有解耦候选（1–2 分）：提案可选',
  'coupling-high': '有真实解耦热点（≥ 3 分）：必须产出解耦提案（针对热点，不做全面重构）',
}

function renderMarkdown(report, top) {
  const lines = []
  lines.push('# 项目诊断报告')
  lines.push('')
  lines.push(`- 项目根：\`${report.root}\``)
  lines.push(`- 生成时间：${report.generatedAt}`)
  lines.push(`- 总评：**${VERDICT_LABEL[report.summary.verdict]}**（${report.summary.points} 分）`)
  if (report.summary.breakdown.length > 0) {
    lines.push(`- 计分项：${report.summary.breakdown.map((item) => `${item.item} +${item.value}`).join('；')}`)
  }
  lines.push('')
  lines.push('| 检查 | 状态 | 摘要 |')
  lines.push('|---|---|---|')
  for (const check of report.checks) {
    lines.push(`| ${check.title}（\`${check.id}\`） | ${check.status} | ${String(check.note).replace(/\|/g, '\\|')} |`)
  }
  lines.push('')
  for (const check of report.checks) {
    lines.push(`## ${check.title}（\`${check.id}\`）— ${check.status}`)
    lines.push('')
    lines.push(check.note)
    lines.push('')
    if (check.findings.length === 0) {
      lines.push('（无候选）')
      lines.push('')
      continue
    }
    lines.push('| 严重度 | 置信度 | 位置 | 证据 | 判断依据 |')
    lines.push('|---|---|---|---|---|')
    for (const item of check.findings.slice(0, top)) {
      const where = item.line > 0 ? `${item.file}:${item.line}` : item.file
      lines.push(`| ${item.severity} | ${item.confidence} | \`${where}\` | ${String(item.evidence).replace(/\|/g, '\\|')} | ${String(item.why).replace(/\|/g, '\\|')} |`)
    }
    if (check.findings.length > top) lines.push(`| … | | | 还有 ${check.findings.length - top} 条（--top 调整） | |`)
    lines.push('')
  }
  lines.push('## 下一步')
  lines.push('')
  lines.push('- 逐条复核：脚本只给候选，措辞 / 职责类判定必须人工确认（见 `references/checks.md` 的「误报排除」）。')
  lines.push('- 既有闸门：把 `pnpm check` 与 `node scripts/build-modules.mjs --check` 的退出码与摘要补进「既有闸门状态」「文件归属」两节。')
  if (report.summary.mustPropose) {
    lines.push('- **耦合偏高**：按 `references/report-template.md` 产出解耦提案（≥ 2 条路径），再走项目自己的提案流程。')
  } else {
    lines.push('- 未达耦合阈值：只出报告；体量类问题进「拆分批次」建议，不单独出提案。')
  }
  return `${lines.join('\n')}\n`
}

/** ---------------------------------------------------------------- main */

function main() {
  const args = parseArgs(process.argv.slice(2))
  if (args.help) {
    console.log('用法：node diagnose.mjs [--root <dir>] [--json] [--top <n>] [--since <n>]')
    return
  }
  const root = args.root === '' ? findRoot(process.cwd()) : resolve(args.root)
  if (!existsSync(root)) throw new Error(`项目根不存在：${root}`)

  const builders = [
    ['dep-direction', () => checkDepDirection(root)],
    ['contract-duplication', () => checkContractDuplication(root)],
    ['entry-fat', () => checkEntryFat(root, args.since)],
    ['file-layer', () => checkFileLayer(root, args.top)],
    ['doc-claim', () => checkDocClaim(root)],
    ['ripple', () => checkRipple(root, args.since)],
    ['doc-gate', () => stubGate()],
    ['inventory', () => stubInventory()],
  ]
  const checks = builders
    .filter(([id]) => args.only === '' || args.only === id)
    .map(([, build]) => build())
  const report = {
    schema: 1,
    root,
    generatedAt: new Date().toISOString(),
    checks,
    summary: summarize(checks),
  }
  if (args.json) console.log(JSON.stringify(report, null, 2))
  else console.log(renderMarkdown(report, args.top))
}

try {
  main()
} catch (error) {
  console.error(`diagnose 失败：${error instanceof Error ? error.message : String(error)}`)
  process.exit(2)
}
