#!/usr/bin/env node
/**
 * dsh-vibe-studio — 功能台账检索质量自测（`docs/modules/retrieval.json`）
 *
 * 台账的`whenToUse`写得对不对，只有一个判据：**拿一句真实的活去查，能不能查到该用的那条**。
 * 本脚本把这件事变成可回归的数字：一组「查询 → 期望条目」用例，用与 `vibe-studio-modules` 技能
 * 一致的排序规则打分，输出 hit@1 / hit@3；低于基线即失败（棘轮：只许升不许降）。
 *
 * 为什么不用 grep（实测结论，见 docs/dev-loop-skills.md §5.4 / §10）：
 * 中文 grep 的召回已够（本仓库注释是中文），瓶颈在**精确率与排序**——"会话"会同时命中
 * 「会话桥」和「按钮文案里提到会话」。所以这里按角色加权排序，而不是比谁字面出现得多。
 *
 * 打分（零依赖，中日韩用二元组近似分词）：
 *   分数 = Σ 字段权重 × 查询与字段的二元组重合率 × 角色权重 × 层级权重
 *   whenToUse 权重最高（检索主键）；`role` 让 entry / service 排在 ui 之前。
 *
 * 用法：
 *   node scripts/eval-modules.mjs            # 跑用例，低于基线即退出 1
 *   node scripts/eval-modules.mjs --json     # 输出结构化结果（供工具 / 渲染消费）
 *   node scripts/eval-modules.mjs --verbose  # 打印每条用例的 top3，便于诊断为什么没命中
 *
 * 零第三方依赖；只读，不写盘。
 */

import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const LEDGER = 'docs/modules/index.json'
const CASES = 'docs/modules/retrieval.json'

/**
 * 检索质量基线（棘轮）：**只许上升**。
 * 降了就是台账的 `whenToUse` / `keywords` 被改坏了；要么改回来，要么按新基线重新测并说明理由。
 */
const BASELINE = { hit1: 27, hit3: 27 }

/** 字段权重：whenToUse 是检索主键，exports 只作辅助（多数条目还没核 exports）。 */
const FIELD_WEIGHT = { whenToUse: 1.6, keywords: 1, exports: 0.6, id: 0.8 }

/** 角色权重：先入口 / 能力，UI 最后看（与技能里的 role 排序一致）。 */
const ROLE_WEIGHT = { entry: 1.4, service: 1.2, adapter: 1.05, pure: 1, ui: 0.55 }

/** 层级权重：语义核完的条目略优先，避免"占位条目"抢排位。 */
const LEVEL_WEIGHT = { full: 1.05, stub: 1 }

function fail(lines) {
  for (const line of lines) console.error(`✖ ${line}`)
  process.exit(1)
}

function readJson(rel) {
  try {
    return JSON.parse(readFileSync(resolve(ROOT, rel), 'utf8'))
  } catch (err) {
    fail([`${rel} 读取 / 解析失败：${err.message}`])
  }
}

/** 归一：去掉标点与空白，保留汉字 / 字母 / 数字。 */
function normalize(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[^\p{Script=Han}a-z0-9]+/gu, '')
}

/**
 * 二元组集合（中文不分词的零依赖近似），**按字符种类分开**：
 * 汉字二元组承载"意图"，latin / 数字二元组多为路径与标识符（`.vibe-studio/modules.json` vs
 * `status.json` 会共享一串 `vibestudio` 前缀，那不代表同义）。分开后按权重合并，避免路径前缀刷分。
 */
function bigramsOf(text) {
  const t = normalize(text)
  const han = new Set()
  const latin = new Set()
  for (let i = 0; i + 2 <= t.length; i += 1) {
    const gram = t.slice(i, i + 2)
    if (/^\p{Script=Han}{2}$/u.test(gram)) han.add(gram)
    else if (!/\p{Script=Han}/u.test(gram)) latin.add(gram)
  }
  return { han, latin }
}

/** 汉字二元组权重：意图主要靠中文；latin 只作辅助（路径 / 标识符的偶然重合不该抢排位）。 */
const HAN_WEIGHT = 0.8

/** 查询词在被检索文本里的覆盖率（0–1）：汉字部分权重更高。 */
function coverage(queryGrams, text) {
  const field = bigramsOf(text)
  const ratio = (query, target) => {
    if (query.size === 0) return 0
    let hits = 0
    for (const gram of query) if (target.has(gram)) hits += 1
    return hits / query.size
  }
  const han = ratio(queryGrams.han, field.han)
  const latin = ratio(queryGrams.latin, field.latin)
  const hanWeight = queryGrams.han.size > 0 && queryGrams.latin.size > 0 ? HAN_WEIGHT : (queryGrams.han.size > 0 ? 1 : 0)
  return han * hanWeight + latin * (1 - hanWeight)
}

function scoreOf(queryGrams, unit) {
  const weighted =
    FIELD_WEIGHT.whenToUse * coverage(queryGrams, unit.whenToUse) +
    FIELD_WEIGHT.keywords * coverage(queryGrams, (unit.keywords ?? []).join(' ')) +
    FIELD_WEIGHT.exports * coverage(queryGrams, (unit.exports ?? []).join(' ')) +
    FIELD_WEIGHT.id * coverage(queryGrams, `${unit.id} ${unit.capability}`)
  return weighted * (ROLE_WEIGHT[unit.role] ?? 1) * (LEVEL_WEIGHT[unit.level ?? 'full'] ?? 1)
}

/** 按一句查询给全部条目排序。 */
export function rank(query, units) {
  const queryGrams = bigramsOf(query)
  return units
    .map((unit) => ({ id: unit.id, score: Number(scoreOf(queryGrams, unit).toFixed(4)) }))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
}

function main() {
  const argv = process.argv.slice(2)
  const opts = { json: argv.includes('--json'), verbose: argv.includes('--verbose') }
  for (const arg of argv) {
    if (arg === '--json' || arg === '--verbose') continue
    if (arg === '-h' || arg === '--help') {
      console.log('用法：node scripts/eval-modules.mjs [--json] [--verbose]')
      return
    }
    fail([`未知参数：${arg}`])
  }

  const ledger = readJson(LEDGER)
  if (!Array.isArray(ledger.units) || ledger.units.length === 0) fail([`${LEDGER} 的 units 必须是非空数组`])
  const casesDoc = readJson(CASES)
  if (casesDoc.schema !== 1) fail([`${CASES} 的 schema 必须是 1`])
  if (!Array.isArray(casesDoc.cases) || casesDoc.cases.length === 0) fail([`${CASES} 的 cases 必须是非空数组`])

  const units = ledger.units
  const known = new Set(units.map((unit) => unit.id))
  const problems = []
  const results = []
  let hit1 = 0
  let hit3 = 0

  for (const [index, testCase] of casesDoc.cases.entries()) {
    const at = `cases[${index}]`
    const query = typeof testCase?.query === 'string' ? testCase.query.trim() : ''
    const expect = Array.isArray(testCase?.expect) ? testCase.expect : []
    if (query.length < 4) problems.push(`${at} 的 query 太短（要写一句真实的活，不是关键词）`)
    if (expect.length === 0) problems.push(`${at} 的 expect 必须是非空数组`)
    for (const id of expect) {
      if (!known.has(id)) problems.push(`${at} 的 expect 引用了台账里不存在的条目：${id}`)
    }
    const ranked = rank(query, units).slice(0, 3)
    const top3 = ranked.map((row) => row.id)
    const first = top3[0]
    const ok1 = expect.includes(first)
    const ok3 = expect.some((id) => top3.includes(id))
    if (ok1) hit1 += 1
    if (ok3) hit3 += 1
    results.push({ query, expect, top3, hit1: ok1, hit3: ok3 })
  }

  const total = casesDoc.cases.length
  const coveredFull = new Set()
  for (const testCase of casesDoc.cases) for (const id of testCase.expect ?? []) coveredFull.add(id)
  const fullUnits = units.filter((unit) => (unit.level ?? 'full') === 'full').map((unit) => unit.id)
  const uncoveredFull = fullUnits.filter((id) => !coveredFull.has(id))

  if (problems.length > 0) fail([...problems, `${CASES} 校验未通过：${problems.length} 条问题`])

  if (opts.json) {
    console.log(JSON.stringify({ schema: 1, hit1, hit3, total, baseline: BASELINE, results, uncoveredFull }, null, 2))
    return
  }

  if (opts.verbose) {
    for (const row of results) {
      const mark = row.hit1 ? '✓' : row.hit3 ? '△' : '✖'
      console.log(`${mark} ${row.query}`)
      console.log(`   期望 ${row.expect.join(' / ')}`)
      console.log(`   实得 ${row.top3.join(' > ')}`)
    }
    console.log('')
  }

  const dropped = []
  if (hit1 < BASELINE.hit1) dropped.push(`hit@1 ${hit1}/${total} < 基线 ${BASELINE.hit1}`)
  if (hit3 < BASELINE.hit3) dropped.push(`hit@3 ${hit3}/${total} < 基线 ${BASELINE.hit3}`)

  if (dropped.length > 0) {
    fail([
      ...dropped.map((line) => `台账检索质量下降：${line}`),
      '修法：把没命中的用例用 --verbose 打出来，补强对应条目的 whenToUse / keywords；',
      '或者修正用例的 expect（多个条目都算对时，全列进去）。',
    ])
  }

  const note = uncoveredFull.length > 0 ? `；full 条目未覆盖 ${uncoveredFull.length} 条（${uncoveredFull.join(', ')}）` : ''
  console.log(`✔ 台账检索自测通过：hit@1 ${hit1}/${total}、hit@3 ${hit3}/${total}（基线 ${BASELINE.hit1}/${BASELINE.hit3}）${note}`)
}

main()
