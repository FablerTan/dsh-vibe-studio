#!/usr/bin/env node
/**
 * dsh-vibe-studio — 文档 ↔ 源码同步校验
 *
 * 把仓库级纪律「改动插件同步更新其 README / docs」机器化，五件事：
 *   1. 配对：在**本次变更集合**（默认 = 相对 HEAD 的工作区 + 暂存区 + 未跟踪文件）里，
 *      若改了源码 / 装配面却没有同步触碰对应的面向读者的文档，则失败退出。
 *   2. 索引覆盖：`docs/*.md` 必须登记在 `docs/README.md` 的索引表里（新增文档不在索引 = 失败）。
 *   3. 链接：索引与顶层文档里的相对链接必须不悬空（目标存在；`changes/NNNN-*.md` 提案正文不查）。
 *   4. 版本一致：`package.json` 的 version 必须出现在 `README.md`（版本横幅或版本历史）。
 *   5. 头部流水棘轮：`mainline / structure / roadmap` 的版本 / 日期流水行不得超过预算（只许持平或下降）。
 *
 * 用法：
 *   node scripts/check-docs.mjs                  # 相对 HEAD 检查（工作区 + 暂存区 + 未跟踪）
 *   node scripts/check-docs.mjs --staged         # 只查暂存集（pre-commit 用）
 *   node scripts/check-docs.mjs --base <ref>     # CI：相对某基线 ref 检查整条变更
 *   node scripts/check-docs.mjs --files a.js,b.md   # 显式传入变更集（自测）
 *   node scripts/check-docs.mjs --allow          # 显式豁免「配对」错误（纯代码微调；commit message 注明理由）
 *
 * 纪律：零第三方依赖；git 不可用时失败退出（不做「静默放行」）。
 * 构建产物「由源码派生」，刻意不参与配对校验（GENERATED：lib/client.js 由 src/client/** 拼装）。
 * 索引 / 链接 / 版本是结构性问题，**不接受 --allow 豁免**，必须修到全绿。
 */

import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** 构建产物：由源码派生，不参与配对校验（纯重建不该被迫带文档）。 */
const GENERATED = ['lib/client.js']

/** 源（精确路径或 'dir/**' 前缀）→ 同变更须带上的文档。 */
const MAP = [
  {
    sources: ['src/**'],
    docs: { mode: 'any', files: ['README.md', 'docs/**'] },
    severity: 'error',
    why: '源码改动至少同步一份面向读者的文档（README 或 docs/ 下任一文件）',
  },
  {
    sources: ['package.json', 'cordis.patch.yml'],
    docs: { mode: 'any', files: ['README.md', 'docs/**'] },
    severity: 'error',
    why: '装配 / 激活面（entry 路径、bundle 注入、脚本）改动会影响用法描述',
  },
  {
    sources: ['scripts/check-docs.mjs', 'AGENTS.md'],
    docs: { mode: 'any', files: ['AGENTS.md'] },
    severity: 'error',
    why: '校验闸门或纪律件本身变了，AGENTS.md 的验收说明必须同步',
  },
]

/** 文档索引（新增 docs/*.md 必须登记在这里）。 */
const INDEX_FILE = 'docs/README.md'

/**
 * 头部版本流水预算（棘轮）：每份顶层文档允许的「版本 / 日期流水型 `>` 行」上限。
 * **只允许持平或下降**：想加一行，必须先从同一文件里删掉一行（版本历史应搬进 README「版本历史」，
 * 那里是唯一允许累积流水的地方，不设上限）。
 * 2026-11-05 完成一次性迁移（mainline 14 → 1、structure 21 → 1、roadmap 38 → 3），预算降到目标 5。
 */
const HEADER_FLOW_BUDGET = {
  'docs/mainline.md': 5,
  'docs/structure.md': 5,
  'docs/roadmap.md': 5,
}
const HEADER_FLOW_TARGET = 5

/** 版本 / 日期流水行：以 `>` 开头，且含 semver 或以日期开头。 */
function isFlowLine(line) {
  return /^>\s/.test(line) && (/\d+\.\d+\.\d+/.test(line) || /^>\s*20\d\d-\d\d-\d\d/.test(line))
}

/** 头部流水棘轮：超预算即失败（不做一次性大手术，只锁住增长）。 */
function checkHeaderFlow() {
  const problems = []
  const notes = []
  for (const [rel, budget] of Object.entries(HEADER_FLOW_BUDGET)) {
    const text = readOrNull(rel)
    if (text == null) {
      problems.push(`${rel} 不存在（头部流水预算检查的必读文件）`)
      continue
    }
    const count = text.split('\n').filter(isFlowLine).length
    if (count > budget) {
      problems.push(
        `${rel} 头部版本流水 ${count} 行 > 预算 ${budget} —— 把旧行搬进 README「版本历史」，不要只往后追加`,
      )
    } else {
      notes.push(`${rel} 头部流水 ${count}/${budget}（目标 ${HEADER_FLOW_TARGET}）`)
    }
  }
  return { problems, notes }
}

/** 索引与顶层文档：相对链接必须不悬空（提案正文 `changes/NNNN-*.md` 不查）。 */
const LINK_CHECK_FILES = [
  'README.md',
  'AGENTS.md',
  INDEX_FILE,
  'docs/mainline.md',
  'docs/roadmap.md',
  'docs/structure.md',
  'docs/changes/README.md',
]

function fail(message) {
  console.error(`✖ ${message}`)
  process.exit(1)
}

function git(args) {
  const res = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' })
  if (res.error || res.status !== 0) {
    fail(`git ${args.join(' ')} 失败：${(res.error?.message ?? res.stderr ?? '').trim() || `exit ${res.status}`}`)
  }
  return res.stdout.split('\0').filter(Boolean)
}

function parseArgs(argv) {
  const out = { staged: false, base: null, files: null, allow: false }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--staged') out.staged = true
    else if (arg === '--allow') out.allow = true
    else if (arg === '--base') out.base = argv[++i] ?? fail('--base 需要一个 ref 参数')
    else if (arg === '--files') out.files = (argv[++i] ?? fail('--files 需要一个逗号分隔的列表')).split(',').map((s) => s.trim()).filter(Boolean)
    else if (arg === '-h' || arg === '--help') {
      console.log('用法：node scripts/check-docs.mjs [--staged] [--base <ref>] [--files a,b] [--allow]')
      process.exit(0)
    } else fail(`未知参数：${arg}`)
  }
  return out
}

function changedFiles(opts) {
  if (opts.files) return opts.files
  if (opts.staged) return git(['diff', '--cached', '--name-only', '-z'])
  if (opts.base) return git(['diff', '--name-only', '-z', opts.base])
  const tracked = git(['diff', '--name-only', '-z', 'HEAD'])
  const untracked = git(['ls-files', '--others', '--exclude-standard', '-z'])
  return [...new Set([...tracked, ...untracked])]
}

/** 条目命中判定：'dir/**' 前缀命中目录下任意文件；否则精确路径。 */
function hit(entry, file) {
  if (entry.endsWith('/**')) return file.startsWith(entry.slice(0, -2))
  return file === entry
}

/** 读文件，不存在返回 null（索引 / 链接检查需要区分「缺文件」而不是崩）。 */
function readOrNull(rel) {
  try {
    return readFileSync(resolve(ROOT, rel), 'utf8')
  } catch {
    return null
  }
}

/** 去掉围栏代码块，避免把示例命令 / 模板里的 `[文字](路径)` 当链接。 */
function stripFenced(text) {
  return text.replace(/^```[^\n]*\n[\s\S]*?^```/gm, '')
}

/** 索引覆盖：docs/*.md 全登记；根 README 的文档索引指向 docs/README.md。 */
function checkIndex(docsIndex) {
  const problems = []
  let names = []
  try {
    names = readdirSync(resolve(ROOT, 'docs'))
      .filter((name) => name.endsWith('.md') && name !== 'README.md')
      .sort()
  } catch {
    return ['docs/ 目录不存在（文档索引缺失）']
  }
  for (const name of names) {
    if (!docsIndex.includes(`](${name})`)) {
      problems.push(`${INDEX_FILE} 索引未登记 docs/${name}（新增文档必须登记一行）`)
    }
  }
  if (existsSync(resolve(ROOT, 'docs/changes/README.md')) && !docsIndex.includes('changes/README.md')) {
    problems.push(`${INDEX_FILE} 索引未登记 docs/changes/README.md`)
  }
  const rootReadme = readOrNull('README.md')
  if (rootReadme && !rootReadme.includes('docs/README.md')) {
    problems.push('根 README.md 的「文档索引」未指向 docs/README.md')
  }
  return problems
}

/** 链接：索引与顶层文档里的相对链接目标必须存在（跳过 http / mailto / 锚点 / 绝对路径）。 */
function checkLinks() {
  const problems = []
  for (const rel of LINK_CHECK_FILES) {
    const text = readOrNull(rel)
    if (text == null) {
      problems.push(`${rel} 不存在（索引 / 链接检查的必读文件）`)
      continue
    }
    const baseDir = dirname(resolve(ROOT, rel))
    for (const match of stripFenced(text).matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)) {
      let target = match[1].trim()
      if (!target || /^(https?:|mailto:|tel:|#|\/)/.test(target)) continue
      target = target.split('#')[0].split('?')[0]
      if (!target) continue
      if (!existsSync(resolve(baseDir, target))) {
        problems.push(`${rel} → ${target} 链接悬空（目标不存在）`)
      }
    }
  }
  return problems
}

function main() {
  const opts = parseArgs(process.argv.slice(2))
  const changed = changedFiles(opts)
  const changedSet = new Set(changed)

  let pairingErrors = 0
  let warnings = 0
  const hardErrors = []

  for (const rule of MAP) {
    const touchedSources = changed.filter(
      (file) => !GENERATED.includes(file) && rule.sources.some((entry) => hit(entry, file)),
    )
    if (touchedSources.length === 0) continue

    const docsPresent = rule.docs.files.some((entry) =>
      [...changedSet].some((file) => hit(entry, file)),
    )
    if (docsPresent) continue

    const where = rule.docs.files.join(' / ')
    const message = `改了 ${touchedSources.join(', ')} 却没有同步 ${where} —— ${rule.why}`
    if (rule.severity === 'error') {
      pairingErrors += 1
      console.error(`✖ ${message}`)
    } else {
      warnings += 1
      console.warn(`⚠ ${message}`)
    }
  }

  // 版本一致：package.json 的 version 必须出现在 README.md。
  const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8'))
  const readme = readFileSync(resolve(ROOT, 'README.md'), 'utf8')
  if (!readme.includes(pkg.version)) {
    hardErrors.push(`package.json 版本 ${pkg.version} 未出现在 README.md（版本横幅或版本历史）`)
  }

  // 索引覆盖 + 链接不悬空（结构性问题，不接受 --allow 豁免）。
  const docsIndex = readOrNull(INDEX_FILE)
  if (docsIndex == null) hardErrors.push(`${INDEX_FILE} 不存在（文档索引缺失）`)
  else hardErrors.push(...checkIndex(docsIndex))
  hardErrors.push(...checkLinks())

  // 头部版本流水棘轮（结构性问题，不接受 --allow 豁免）。
  const headerFlow = checkHeaderFlow()
  hardErrors.push(...headerFlow.problems)

  for (const message of hardErrors) console.error(`✖ ${message}`)
  for (const note of headerFlow.notes) console.log(`· ${note}`)

  const failed = hardErrors.length > 0 || warnings > 0 || (pairingErrors > 0 && !opts.allow)
  if (!failed) {
    if (pairingErrors > 0) {
      console.warn(`（--allow 显式豁免 ${pairingErrors} 条文档配对错误；请在 commit message 注明理由）`)
    }
    console.log(`✔ 文档校验通过（变更 ${changed.length} 个文件，版本 ${pkg.version}）`)
    return
  }

  console.error(
    `✖ 文档校验未通过：${hardErrors.length + pairingErrors + warnings} 条问题` +
      `（结构性 ${hardErrors.length}、配对 ${pairingErrors}、警告 ${warnings}）`,
  )
  process.exit(1)
}

main()
