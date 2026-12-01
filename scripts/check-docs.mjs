#!/usr/bin/env node
/**
 * dsh-vibe-studio — 文档 ↔ 源码同步校验
 *
 * 把仓库级纪律「改动插件同步更新其 README / docs」机器化，十二件事：
 *   1. 配对：在**本次变更集合**（默认 = 相对 HEAD 的工作区 + 暂存区 + 未跟踪文件）里，
 *      若改了源码 / 装配面却没有同步触碰对应的面向读者的文档，则失败退出。
 *   2. 索引覆盖：`docs/*.md` 必须登记在 `docs/README.md` 的索引表里（新增文档不在索引 = 失败）。
 *   3. 链接：索引与顶层文档里的相对链接必须不悬空（目标存在；`changes/NNNN-*.md` 提案正文不查）。
 *      上级仓根优先取 `DSH_PLUGIN_REPO_ROOT`，否则由 `git rev-parse --git-common-dir` 回推插件根
 *      再取上一级——任务 worktree 比主检出深两层，写死 `ROOT/../..` 会把 `../../AGENTS.md` 判悬空（R-89）。
 *   4. 版本一致：`README.md` 顶部横幅的「当前版本 vX.Y.Z」必须等于 `package.json` 的 version（v0.45.1 起收紧了
 *      「出现过就算过」的旧判据——横幅曾落后两个版本仍全绿）。
 *   5. 头部流水棘轮：`mainline / structure / roadmap` 的版本 / 日期流水行不得超过预算（只许持平或下降）。
 *   6. 提案状态一致：每个 `docs/changes/NNNN-*.md` 都要登记在 `changes/README.md`，
 *      且 frontmatter 的 `status` 与索引行写的状态一致（两处说法不许漂）。
 *   7. **能力精确配对**：改了 `src/{host,client}/capabilities/<能力>/**`，台账里该能力的条目必须同变更变化
 *      （至少 `updatedIn`）——把"碰了任意一个 docs 文件"堵到"必须说明这个能力变了什么"。
 *   8. 易变计数禁令：断言条数 / 台账条数不属于任何文档，只属于脚本输出；`README` 的「版本历史」是唯一例外。
 *   9. `--allow` 留痕：豁免必须带理由（`--allow=<理由>`），且历史上每个「改了源码却没同步文档」的提交
 *      都必须在 commit message 里留下 `allow=<理由>` —— 豁免可以被查，才算豁免，否则就是绕过。
 *  10. **文档体量棘轮**：活文档有字节预算，只许持平或下降——超了就是把「已经发生的事」留在了活文档里，
 *      该搬进 `docs/roadmap-archive.md` / README「版本历史」/ 提案正文。
 *  11. **活文档事实 · 版本基线**：`docs/mainline.md` 的 `> 版本基线：vX.Y.Z` 与 `docs/roadmap.md` 的
 *      `> 当前版本 X.Y.Z` 必须等于 `package.json` 的 version（README 横幅由第 4 条守）。取不到该行也报错——
 *      静默跳过等于失去保护（2026-12-01 / R-114 / 提案 0113：mainline 曾落后 60 多个版本没人发现）。
 *  12. **活文档事实 · 能力枚举**：活文档里 `capabilities/{a,b,c}` 字面量的集合必须等于 `src/host/capabilities/`
 *      （及 `src/client/capabilities/`，两半身还要互相相等）。只认这个字面量、只扫活文档、跳过 README「版本历史」段；
 *      占位写法（`{...}`、`{a,b,c}`、`{<id>}` 这类不含任何真实能力名的）不算声明；
 *      要写历史枚举请在该行加 `<!-- gate:skip-live-facts -->` 或改写句子。
 *      **分支态（`--branch`）跳过这一条**：并行分支只写自己的分片、不碰 `roadmap` / `mainline` 这些共享账本
 *      （INV-8 / 提案 0077），能力目录与活文档的同步由合并点做。
 *
 * 用法：
 *   node scripts/check-docs.mjs                  # 相对 HEAD 检查（工作区 + 暂存区 + 未跟踪）
 *   node scripts/check-docs.mjs --staged         # 只查暂存集（pre-commit 用）
 *   node scripts/check-docs.mjs --base <ref>     # CI：相对某基线 ref 检查整条变更
 *   node scripts/check-docs.mjs --files a.js,b.md   # 显式传入变更集（自测）
 *   node scripts/check-docs.mjs --allow=<理由>   # 显式豁免「配对」错误（必须给理由，会打印出来并写进 commit）
 *
 * 纪律：零第三方依赖；git 不可用时失败退出（不做「静默放行」）。
 * 构建产物「由源码派生」，刻意不参与配对校验（GENERATED：lib/client.js 由 src/client/** 拼装）。
 * 索引 / 链接 / 版本是结构性问题，**不接受 --allow 豁免**，必须修到全绿。
 */

import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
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
 * 2026-11-05 完成一次性迁移（AGENTS 26 行诵读清零、mainline 14 → 1、structure 21 → 1、roadmap 38 → 3），预算降到目标 5。
 */
const HEADER_FLOW_BUDGET = {
  'AGENTS.md': 5,
  'docs/mainline.md': 5,
  'docs/structure.md': 5,
  'docs/roadmap.md': 5,
}
const HEADER_FLOW_TARGET = 5

/**
 * 文档体量预算（棘轮，单位字节）：**只许持平或下降**，且**只管活文档**。
 * 判据不是「文档不该长」，而是「活文档不该装历史」——超预算先问「这段属于档案 / 版本历史 / 提案吗」。
 * 只追加的档案**不进本表**（`docs/changelog.md` / `docs/decisions.md` / `docs/roadmap-archive.md`）：
 * 它们本来就是用来积累的，需要时 grep 一行，不参与「每次整份读」的成本。
 * 基线：2026-11-12 v0.40.0（提案 0051，需求池移档）、v0.41.0（提案 0052，版本历史 / 决策表外移）、
 * v0.42.0（提案 0053，structure §7 的逐版本迁移记录退役到提案 + changelog，27.4KB → 21.6KB，预算随之下调）。
 * 调整预算只允许「换更小的数」；确需扩容，先证明内容不是历史（并在提案里写明）。
 */
const DOC_SIZE_BUDGET = {
  'AGENTS.md': 20 * 1024,
  'README.md': 62 * 1024,
  'docs/roadmap.md': 12 * 1024,
  'docs/changes/README.md': 26 * 1024,
  'docs/mainline.md': 26 * 1024,
  'docs/structure.md': 23 * 1024,
}

/** 只追加的档案：不设体量预算（但仍受索引 / 链接 / 计数禁令约束）。 */
const APPEND_ONLY_ARCHIVES = ['docs/changelog.md', 'docs/decisions.md', 'docs/roadmap-archive.md']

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

/**
 * 提案状态一致性（frontmatter ↔ changes/README 索引行）
 * `--branch`：索引行由合并点（scripts/integrate.mjs）补，缺行只提醒不报错；状态漂移仍然报。
 */
const PROPOSAL_INDEX = 'docs/changes/README.md'
const PROPOSAL_DIR = 'docs/changes'

function checkProposalStatus(branchMode = false) {
  const problems = []
  const index = readOrNull(PROPOSAL_INDEX)
  if (index == null) return [`${PROPOSAL_INDEX} 不存在（提案索引缺失）`]
  let names = []
  try {
    names = readdirSync(resolve(ROOT, PROPOSAL_DIR))
      .filter((name) => /^\d{4}-[\w-]+\.md$/.test(name))
      .sort()
  } catch {
    return [`${PROPOSAL_DIR}/ 目录不存在`]
  }
  for (const name of names) {
    const id = name.slice(0, 4)
    if (!index.includes(`](${name})`)) {
      if (branchMode) continue
      problems.push(`${PROPOSAL_INDEX} 未登记提案 ${name}（新提案必须补一行）`)
      continue
    }
    const text = readOrNull(`${PROPOSAL_DIR}/${name}`) ?? ''
    const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)
    if (frontmatter == null) {
      problems.push(`${PROPOSAL_DIR}/${name} 缺 frontmatter（需要 --- status: ... ---）`)
      continue
    }
    const status = (/^status:\s*(\S+)/m.exec(frontmatter[1]) ?? [])[1]
    if (!status) {
      problems.push(`${PROPOSAL_DIR}/${name} 的 frontmatter 缺 status`)
      continue
    }
    const row = new RegExp(`^\\|\\s*\\[${id}\\]\\([^)]*\\)[^\\n]*$`, 'm').exec(index)
    if (row == null) {
      problems.push(`${PROPOSAL_INDEX} 里 ${id} 那行不是「| [NNNN](文件) | ...」形态`)
      continue
    }
    const cell = (row[0].split('|')[3] ?? '').replace(/[`*\s]/g, '')
    if (!cell.startsWith(status)) {
      problems.push(
        `提案 ${name} 的 frontmatter 写 ${status}，${PROPOSAL_INDEX} 索引行写 ${cell.slice(0, 16) || '(空)'} —— 两处状态不许漂`,
      )
    }
  }
  return problems
}

/** 提案重号：分支各自申请的号可能撞车，合并前就应该发现（合并点由 integrate 顺延）。 */
function checkProposalNumbers() {
  const problems = []
  let names = []
  try {
    names = readdirSync(resolve(ROOT, PROPOSAL_DIR))
      .filter((name) => /^\d{4}-[\w-]+\.md$/.test(name))
      .sort()
  } catch {
    return []
  }
  const byId = new Map()
  for (const name of names) {
    const id = name.slice(0, 4)
    if (!byId.has(id)) byId.set(id, [])
    byId.get(id).push(name)
  }
  for (const [id, files] of byId) {
    if (files.length > 1) {
      problems.push(`提案编号 ${id} 被 ${files.length} 份文件占用（${files.join(' / ')}）—— 合并点会顺延，提交前先改号`)
    }
  }
  return problems
}

/** 合并态不允许残留 pending 分片（integrate 没跑）。 */
function checkPendingFiles() {
  const problems = []
  for (const dir of ['docs/changelog', 'docs/changes']) {
    let names = []
    try {
      names = readdirSync(resolve(ROOT, dir))
    } catch {
      continue
    }
    for (const name of names) {
      if (/^pending-[\w-]+\.md$/.test(name)) {
        problems.push(`${dir}/${name} 是分支态分片 —— 合并后先跑 node scripts/integrate.mjs 分配编号 / 版本再提交`)
      }
    }
  }
  return problems
}

/** ---------- 能力精确配对（改某能力代码 → 台账里该能力的条目必须变） ---------- */

const CAPABILITY_SRC = /^src\/(?:host|client)\/capabilities\/([^/]+)\//
const LEDGER_FILE = 'docs/modules/index.json'

function gitShowHead(rel) {
  const res = spawnSync('git', ['show', `HEAD:${rel}`], { cwd: ROOT, encoding: 'utf8' })
  return res.status === 0 ? res.stdout : null
}

function parseLedger(text) {
  if (text == null) return null
  try {
    const doc = JSON.parse(text)
    if (!Array.isArray(doc.units)) return null
    const units = new Map()
    for (const unit of doc.units) if (unit && typeof unit.id === 'string') units.set(unit.id, unit)
    return units
  } catch {
    return null
  }
}

function checkCapabilityLedger(changed) {
  const capabilities = new Set()
  for (const file of changed) {
    const match = CAPABILITY_SRC.exec(file)
    if (match) capabilities.add(match[1])
  }
  if (capabilities.size === 0) return []
  const before = parseLedger(gitShowHead(LEDGER_FILE))
  const after = parseLedger(readOrNull(LEDGER_FILE))
  if (before == null || after == null) return [] // 台账缺失 / 首次落地：由 build-modules.mjs 报错

  const touched = new Set()
  for (const [id, unit] of after) {
    const old = before.get(id)
    if (old == null || JSON.stringify(old) !== JSON.stringify(unit)) touched.add(unit.capability)
  }
  for (const [id, unit] of before) if (!after.has(id)) touched.add(unit.capability)

  const problems = []
  for (const capability of capabilities) {
    if (touched.has(capability)) continue
    problems.push(
      `改了 ${capability} 能力的代码，却没动台账里该能力的条目 —— 至少更新受影响条目的 ` +
        `updatedIn / exports / constraints（${LEDGER_FILE}）；确实无语义变化就 bump updatedIn`,
    )
  }
  return problems
}

/** ---------- `--allow` 留痕（豁免必须可查） ---------- */

/** 引入本规则的那次提交：自举基线，不用硬编码 sha。 */
const ALLOW_AUDIT_BASE_FILE = 'docs/changes/0027-doc-gate-level-3.md'
/** 本次变更里「会让配对闸门亮红」的源码面（构建产物不算）。 */
const PAIRING_SOURCE = ['package.json', 'cordis.patch.yml']
const MAX_AUDIT_COMMITS = 200
/**
 * 历史豁免（登记制，逐条写清「文档在哪」；不许通配 / 不许 `true`）：
 * 配对审计只按 merge 提交分组，主线上「先代码、后文档」的两条提交不算同组，会被误判。
 * 每条 = { sha: 16 位以上的完整 sha, docs: 补文档的那条提交, why: 为什么不算违规 }。
 * 新增豁免必须同时在 commit message 里说明理由（同一套留痕口径）。
 */
const AUDIT_ALLOW = [
  {
    sha: 'd7c4766361e7fbbcad83d079e733fee47d967c3c',
    docs: 'f28a34b（docs: 发布 v0.85.0 项目设置 Tab 分栏）+ 960c2fd（页面稿标已对齐）',
    why: '项目设置弹层改 Tab 分栏：代码与发布文档是主线上前后两条提交，无 merge 分组',
  },
]

function gitOut(args) {
  const res = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' })
  return res.status === 0 ? res.stdout : null
}

function checkAllowAudit() {
  const baseOut = gitOut(['log', '--format=%H', '--reverse', '-n', '1', '--', ALLOW_AUDIT_BASE_FILE])
  const base = (baseOut ?? '').trim()
  if (base === '') return [] // 规则刚落地 / 浅克隆：没有基线就不追溯

  const range = `${base}^..HEAD`
  const shas = (gitOut(['rev-list', '--no-merges', '--max-count', String(MAX_AUDIT_COMMITS), range]) ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  if (shas.length === 0) return []

  /** 每个提交改过的文件（只读一次，下面按组判定复用）。 */
  const filesCache = new Map()
  const filesOf = (sha) => {
    if (filesCache.has(sha)) return filesCache.get(sha)
    const raw = gitOut(['show', '--name-only', '--format=%B%x00', sha])
    let files = []
    if (raw != null) {
      const [, ...rest] = raw.split('\u0000')
      files = (rest.join('\u0000') ?? '').split('\n').map((f) => f.trim()).filter(Boolean)
    }
    filesCache.set(sha, files)
    return files
  }
  const isDocs = (file) => file === 'README.md' || file.startsWith('docs/')

  // 一次任务 = 一条分支 = 一组合并提交之间的提交（R-83 配套）：代码与文档分两次提交不再算违规。
  // 直接落在主线上（不属于任何合并分支组）的提交仍逐条查；组里没动过文档的照样报。
  const docsInGroup = new Map()
  const merges = (gitOut(['rev-list', '--first-parent', '--merges', '--max-count', String(MAX_AUDIT_COMMITS), range]) ?? '')
    .split('\n').map((line) => line.trim()).filter(Boolean)
  for (const merge of merges) {
    const group = (gitOut(['rev-list', '--no-merges', `${merge}^1..${merge}`]) ?? '')
      .split('\n').map((line) => line.trim()).filter(Boolean)
    if (group.length === 0) continue
    if (!group.some((sha) => filesOf(sha).some(isDocs))) continue
    for (const sha of group) docsInGroup.set(sha, true)
  }

  const problems = []
  for (const sha of shas) {
    const raw = gitOut(['show', '--format=%B%x00', '-s', sha])
    const bodyRaw = raw == null ? '' : (raw.split('\u0000')[0] ?? '')
    const files = filesOf(sha)
    const touchedSource = files.some(
      (file) =>
        !GENERATED.includes(file) &&
        (file.startsWith('src/') || PAIRING_SOURCE.includes(file)),
    )
    const touchedDocs = files.some(isDocs)
    if (!touchedSource || touchedDocs || docsInGroup.get(sha) === true) continue
    if (/allow=/i.test(bodyRaw)) continue
    if (AUDIT_ALLOW.some((entry) => entry.sha === sha)) continue
    problems.push(
      `提交 ${sha} 改了源码却没同步任何文档，且 message 里没有 allow=<理由> —— ` +
        `豁免要留痕，否则没人能复核（补文档，或在提交说明里写清为什么不需要）`,
    )
  }
  return problems
}

/** ---------- 易变计数禁令（只属于脚本输出，不属于文档） ---------- */

const VOLATILE_COUNT = /\d+\s*(?:项断言|条功能单元|条单元|个源码文件)/
const VOLATILE_COUNT_FILES = [
  'AGENTS.md',
  'docs/structure.md',
  'docs/mainline.md',
  'docs/dev-loop-skills.md',
  'docs/README.md',
  // 2026-11-12（v0.40.0）：账本与提案索引也纳入——它们曾是这条禁令的盲区（roadmap 里躺着几十处「N 项断言」）
  'docs/roadmap.md',
  'docs/roadmap-archive.md',
  'docs/changes/README.md',
]
/** 历史断言条数只允许出现在这两处：README 的「版本历史」之下（最近十条）与完整档案 `docs/changelog.md`。 */
const README_HISTORY_HEADING = '## 版本历史'

function checkVolatileCounts() {
  const targets = VOLATILE_COUNT_FILES.map((rel) => [rel, readOrNull(rel)])

  // README 的「版本历史」是唯一允许写历史数字的地方（历史是当时的快照）。
  const readme = readOrNull('README.md')
  if (readme != null) {
    const cut = readme.indexOf(README_HISTORY_HEADING)
    targets.push(['README.md（「版本历史」之前）', cut >= 0 ? readme.slice(0, cut) : readme])
  }

  // 台账详解与项目技能也不许复述（条数以脚本输出为准）。
  const dirs = [
    ['docs/modules', (name) => name.endsWith('.md')],
    ['.agents/skills', (name) => name === 'SKILL.md'],
  ]
  for (const [dir, accept] of dirs) {
    const abs = resolve(ROOT, dir)
    if (!existsSync(abs)) continue
    const walk = (rel) => {
      for (const name of readdirSync(resolve(ROOT, rel))) {
        const child = `${rel}/${name}`
        const childAbs = resolve(ROOT, child)
        if (existsSync(childAbs) && statSync(childAbs).isDirectory()) walk(child)
        else if (accept(name)) targets.push([child, readOrNull(child)])
      }
    }
    walk(dir)
  }

  const problems = []
  for (const [label, text] of targets) {
    if (text == null) continue
    text.split('\n').forEach((line, i) => {
      if (!VOLATILE_COUNT.test(line)) return
      problems.push(
        `${label}:${i + 1} 复述了易变计数「${line.trim().slice(0, 36)}…」—— 断言条数 / 台账条数只以脚本输出为准`,
      )
    })
  }
  return problems
}

/** ---------- 文档体量棘轮（活文档只装「现在」，历史搬进存档 / 版本历史） ---------- */

function kb(bytes) {
  return `${(bytes / 1024).toFixed(1)}KB`
}

function checkDocSize() {
  const problems = []
  const notes = []
  for (const [rel, budget] of Object.entries(DOC_SIZE_BUDGET)) {
    const text = readOrNull(rel)
    if (text == null) {
      problems.push(`${rel} 不存在（体量预算检查的必读文件）`)
      continue
    }
    const size = Buffer.byteLength(text, 'utf8')
    if (size > budget) {
      problems.push(
        `${rel} 体量 ${kb(size)} > 预算 ${kb(budget)} —— 活文档不该装历史：把「已经发生的事」搬进 ` +
          `docs/roadmap-archive.md / docs/changelog.md / docs/decisions.md / 提案正文`,
      )
      continue
    }
    // 预算是「当前体积向上取整」，常态就在 95% 上下；只在快撞线时提醒，免得每次刷屏
    if (size > budget * 0.97) {
      notes.push(`${rel} 体量 ${kb(size)}/${kb(budget)}（已到预算 97%，下次加内容前先移档）`)
    }
  }
  return { problems, notes }
}

/** ---------- 活文档事实（版本基线 / 能力枚举，第 11 / 12 条 · 2026-12-01 / R-114 / 提案 0113） ---------- */

/** 只扫「描述现在」的活文档：提案 / changelog / archive / decisions 是快照，不参与对账。 */
const LIVE_FACT_DOCS = ['AGENTS.md', 'README.md', 'docs/mainline.md', 'docs/structure.md', 'docs/roadmap.md']

/** 要写历史枚举（例如「v0.15.0 时只有 capabilities/{projects}」）时在该行加这个标记。 */
const LIVE_FACT_SKIP = '<!-- gate:skip-live-facts -->'

/** 版本基线行：取不到也算错（静默跳过 = 失去保护）。 */
const VERSION_BASELINE = [
  ['docs/mainline.md', /^>\s*版本基线[：:]\s*v?(\d+\.\d+\.\d+)/m],
  ['docs/roadmap.md', /^>\s*当前版本\s*v?(\d+\.\d+\.\d+)/m],
]

/** 能力目录集合（只认目录、跳过`.` 开头的临时产物）；读不到返回 null。 */
function capabilityDirsOf(rel) {
  try {
    return readdirSync(resolve(ROOT, rel), { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort()
  } catch {
    return null
  }
}

function checkLiveFacts({ skipEnum = false } = {}) {
  const problems = []
  const notes = []

  // F1 版本基线 = package.json（README 横幅由第 4 条守）
  let version = ''
  try {
    version = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')).version ?? ''
  } catch {
    version = ''
  }
  if (version === '') problems.push('package.json 读不到 version —— 活文档版本基线无法对账')
  for (const [rel, pattern] of VERSION_BASELINE) {
    const text = readOrNull(rel)
    if (text == null) {
      problems.push(`${rel} 不存在（活文档事实检查的必读文件）`)
      continue
    }
    const hit = pattern.exec(text)
    if (hit == null) {
      problems.push(
        `${rel} 头部缺「版本基线 / 当前版本 vX.Y.Z」行 —— 该行与 package.json 对账，删不得；讲历史请改写成普通句子`,
      )
      continue
    }
    if (version !== '' && hit[1] !== version) {
      problems.push(`${rel} 版本基线 v${hit[1]} ≠ package.json ${version}（活文档只写现在）`)
    } else if (version !== '') {
      notes.push(`${rel} 版本基线 = ${version}`)
    }
  }

  // F2 能力枚举 = 源码目录（两半身还要互相相等）。分支态跳过：活文档是共享账本，由合并点同步。
  if (skipEnum) return { problems, notes }

  const hostDirs = capabilityDirsOf('src/host/capabilities')
  const clientDirs = capabilityDirsOf('src/client/capabilities')
  if (hostDirs == null || clientDirs == null) {
    problems.push('src/{host,client}/capabilities 目录读不到 —— 能力枚举无法对账')
  } else if (hostDirs.join(',') !== clientDirs.join(',')) {
    problems.push(`能力目录两半身不一致：host [${hostDirs.join(', ')}] vs client [${clientDirs.join(', ')}]`)
  }
  const expected = hostDirs ?? clientDirs ?? []
  const expectedText = expected.join(',')
  if (expected.length > 0) {
    let scanned = 0
    for (const rel of LIVE_FACT_DOCS) {
      let text = readOrNull(rel)
      if (text == null) continue
      // README 的「版本历史」允许写历史枚举（历史是当时的快照）。
      if (rel === 'README.md') {
        const cut = text.indexOf(README_HISTORY_HEADING)
        if (cut >= 0) text = text.slice(0, cut)
      }
      let inFence = false
      for (const [index, line] of text.split('\n').entries()) {
        if (/^\s*```/.test(line)) {
          inFence = !inFence
          continue
        }
        if (inFence) continue
        if (line.includes(LIVE_FACT_SKIP)) continue
        for (const match of line.matchAll(/capabilities\/\{([^}]*)\}/g)) {
          const names = match[1]
            .split(',')
            .map((name) => name.trim())
            .filter(Boolean)
            .sort()
          // 占位写法（`{...}` / `{<id>}` / `{a,b,c}`）不是声明：至少要有一个真实能力名才算。
          const isClaim = names.length > 0
            && names.every((name) => /^[a-z][a-z0-9-]*$/.test(name))
            && names.some((name) => expected.includes(name))
          if (!isClaim) continue
          scanned += 1
          if (names.join(',') !== expectedText) {
            problems.push(
              `${rel}:${index + 1} 能力枚举 {${names.join(', ')}} ≠ 源码目录 {${expectedText}} —— ` +
                `加 / 删能力时同变更改活文档（历史枚举请加 ${LIVE_FACT_SKIP}）`,
            )
          }
        }
      }
    }
    if (scanned > 0) notes.push(`活文档能力枚举 ${scanned} 处与 src/**/capabilities 一致：{${expectedText}}`)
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
  'docs/roadmap-archive.md',
  'docs/changelog.md',
  'docs/decisions.md',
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

/**
 * 上级仓（dsh-plugin）根：`DSH_PLUGIN_REPO_ROOT` 显式优先，否则由 `git-common-dir` 回推插件根
 * （linked worktree 与主检出共用同一个 `.git`），再取它的上一级。git 不可用 / 非仓库时退回脚本目录的上一级。
 */
function detectRepoRoot() {
  const explicit = (process.env.DSH_PLUGIN_REPO_ROOT ?? '').trim()
  if (explicit !== '') return resolve(explicit)
  const res = spawnSync('git', ['rev-parse', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' })
  const common = res.status === 0 ? (res.stdout ?? '').trim() : ''
  const pluginRoot = common === '' ? ROOT : resolve(ROOT, common, '..')
  const candidate = resolve(pluginRoot, '..', '..')
  return existsSync(resolve(candidate, 'AGENTS.md')) ? candidate : null
}

function parseArgs(argv) {
  const autoRoot = detectRepoRoot()
  const out = { staged: false, base: null, files: null, allow: null, allowError: null, branch: false, repoRoot: process.env.DSH_PLUGIN_REPO_ROOT ?? autoRoot }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--staged') out.staged = true
    else if (arg === '--branch') out.branch = true
    else if (arg === '--integrated') out.branch = false
    else if (arg === '--repo-root') out.repoRoot = resolve(argv[++i] ?? fail('--repo-root 需要一个目录参数'))
    else if (arg === '--allow') out.allowError = '--allow 必须带理由：--allow=<为什么这次不需要文档>'
    else if (arg.startsWith('--allow=')) out.allow = arg.slice('--allow='.length).trim()
    else if (arg === '--base') out.base = argv[++i] ?? fail('--base 需要一个 ref 参数')
    else if (arg === '--files') out.files = (argv[++i] ?? fail('--files 需要一个逗号分隔的列表')).split(',').map((s) => s.trim()).filter(Boolean)
    else if (arg === '-h' || arg === '--help') {
      console.log('用法：node scripts/check-docs.mjs [--branch | --integrated] [--repo-root <上级仓根>] [--staged] [--base <ref>] [--files a,b] [--allow=<理由>]')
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
/**
 * 跨仓链接解析（v0.68.0 / 提案 0077）：`../../AGENTS.md` 这类链接只在「插件目录在 self-made/ 下」成立，
 * 任务工作树（.agents/worktrees/...）里深度不同、必然悬空。给了 `--repo-root`（上级仓根）时，
 * 把逃出 ROOT 的目标按「相对源检出布局的同一位置」映射过去，检出放哪都能校验。
 */
function externalTargetOf(baseDir, target, repoRoot) {
  const direct = resolve(baseDir, target)
  if (repoRoot == null) return [direct]
  const sourceBase = resolve(ROOT, '../..')
  const relFromSourceBase = relative(sourceBase, direct).split('\\').join('/')
  if (relFromSourceBase.startsWith('..')) return [direct]
  return [direct, resolve(repoRoot, relFromSourceBase)]
}

function checkLinks(repoRoot = null) {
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
      const candidates = externalTargetOf(baseDir, target, repoRoot)
      if (!candidates.some((candidate) => existsSync(candidate))) {
        problems.push(`${rel} → ${target} 链接悬空（目标不存在）`)
      }
    }
  }
  return problems
}

function main() {
  const opts = parseArgs(process.argv.slice(2))
  if (opts.allowError) fail(opts.allowError)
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

  // 版本一致：README 顶部横幅是「当前版本」的单一来源（版本历史可能还没补最新一条，所以只查它）。
  const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8'))
  const readme = readFileSync(resolve(ROOT, 'README.md'), 'utf8')
  const banner = /当前版本 v(\d+\.\d+\.\d+)/.exec(readme)
  if (banner === null) {
    hardErrors.push('README.md 顶部横幅缺少「当前版本 vX.Y.Z」')
  } else if (banner[1] !== pkg.version) {
    hardErrors.push(`README.md 版本横幅 ${banner[1]} 与 package.json ${pkg.version} 不一致`)
  }
  if (!readme.includes(pkg.version)) {
    hardErrors.push(`package.json 版本 ${pkg.version} 未出现在 README.md（版本横幅或版本历史）`)
  }

  // 索引覆盖 + 链接不悬空（结构性问题，不接受 --allow 豁免）。
  // 分支态（--branch）：索引行 / 台账 index 由合并点 integrate 统一生成，这里只验分片本身。
  const branchMode = opts.branch === true
  const docsIndex = readOrNull(INDEX_FILE)
  if (docsIndex == null) hardErrors.push(`${INDEX_FILE} 不存在（文档索引缺失）`)
  else if (!branchMode) hardErrors.push(...checkIndex(docsIndex))
  hardErrors.push(...checkLinks(opts.repoRoot))

  // 头部版本流水棘轮（结构性问题，不接受 --allow 豁免）。
  const headerFlow = checkHeaderFlow()
  hardErrors.push(...headerFlow.problems)

  // 提案重号（两种模式都查）/ 状态一致 / 能力精确配对 / 易变计数禁令。
  hardErrors.push(...checkProposalNumbers())
  hardErrors.push(...checkProposalStatus(branchMode))
  if (!branchMode) {
    hardErrors.push(...checkCapabilityLedger(changed))
    hardErrors.push(...checkPendingFiles())
  }
  hardErrors.push(...checkVolatileCounts())
  hardErrors.push(...checkAllowAudit())

  // 文档体量棘轮（结构性问题，不接受 --allow 豁免）。
  const docSize = checkDocSize()
  hardErrors.push(...docSize.problems)

  // 活文档事实：版本基线 / 能力枚举（结构性问题，不接受 --allow 豁免）。
  const liveFacts = checkLiveFacts({ skipEnum: branchMode })
  hardErrors.push(...liveFacts.problems)

  for (const message of hardErrors) console.error(`✖ ${message}`)
  for (const note of [...headerFlow.notes, ...docSize.notes, ...liveFacts.notes]) console.log(`· ${note}`)

  const failed = hardErrors.length > 0 || warnings > 0 || (pairingErrors > 0 && opts.allow == null)
  if (!failed) {
    if (pairingErrors > 0) {
      console.warn(`⚠ --allow 豁免 ${pairingErrors} 条文档配对错误；理由：${opts.allow}`)
      console.warn(`  commit message 必须带一行 「allow=${opts.allow}」，否则下次运行 check-docs 会报这条提交`)
    }
    console.log(
      `✔ 文档校验通过（${branchMode ? '分支态' : '集成态'}，变更 ${changed.length} 个文件，版本 ${pkg.version}）`,
    )
    return
  }

  console.error(
    `✖ 文档校验未通过：${hardErrors.length + pairingErrors + warnings} 条问题` +
      `（结构性 ${hardErrors.length}、配对 ${pairingErrors}、警告 ${warnings}）`,
  )
  process.exit(1)
}

main()
