#!/usr/bin/env node
/**
 * ui-sketch 校验器 CLI（验证原型 A1，一次性验证物）
 *
 *   node validate.mjs [file.sketch.json] [--tree] [--self-test]
 *
 * 校验规则 / 受控词表 / 压缩树全部在 ./sketch-core.mjs（唯一实现源）；本文件只做 CLI 与自测。
 */
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validate, treeText } from './sketch-core.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const DEFAULT_FILE = resolve(HERE, 'workbench.sketch.json')

function report(doc, file) {
  const { errors, warnings, stats } = validate(doc)
  console.log(`\nui-sketch/v0 · ${doc.title || doc.name}  (${file})`)
  console.log(`screens=${stats.screens}  elements=${stats.elements}  depth=${stats.maxDepth}  actions=${stats.actions}`)
  console.log(`reachable: ${stats.reachable.join(', ') || '（无）'}`)
  for (const e of errors) console.log(`  ✘ ${e.where}: ${e.message}`)
  for (const w of warnings) console.log(`  ⚠ ${w.where}: ${w.message}`)
  console.log(
    errors.length
      ? `\n✘ 校验失败：${errors.length} 个错误 / ${warnings.length} 个警告\n`
      : `\n✔ 校验通过：0 个错误 / ${warnings.length} 个警告${warnings.length ? '（只报警，不阻断）' : ''}\n`,
  )
  return errors.length ? 1 : 0
}

function selfTest(baseFile) {
  const base = JSON.parse(readFileSync(baseFile, 'utf8'))
  const cases = []
  const mutation = (name, pick, expectLevel, expectPart) => {
    const doc = JSON.parse(JSON.stringify(base))
    pick(doc)
    const { errors, warnings } = validate(doc)
    const pool = expectLevel === 'error' ? errors : warnings
    const hit = pool.some((x) => `${x.where} ${x.message}`.includes(expectPart))
    cases.push({ name, ok: hit, expectLevel, expectPart, found: pool.map((x) => `${x.where}: ${x.message}`) })
  }

  mutation('孤立画面报警', (d) => {
    d.screens.push({
      id: 'orphan-settings',
      type: 'panel',
      title: '孤立面板',
      size: 'sm',
      intent: '没有任何入口指向这里',
      root: { id: 'orphan-frame', role: 'frame', label: '', hint: '孤立画面' },
    })
  }, 'warn', '孤立画面')

  mutation('拒绝平铺元素', (d) => {
    d.screens[0].root.elements = [{ id: 'flat-a', role: 'text', label: '平铺', hint: 'x' }]
  }, 'error', '禁止平铺')

  mutation('画面 id 必须 kebab-case', (d) => {
    d.screens[0].id = 'Workbench_2'
  }, 'error', 'kebab-case')

  mutation('未知 role 报警', (d) => {
    d.screens[0].root.children[0].children[0].role = 'grid-x'
  }, 'error', '受控词表')

  mutation('动作目标必须存在', (d) => {
    d.screens[0].root.children[0].children[1].children[0].actions[0].target = 'nope'
  }, 'error', '目标画面不存在')

  mutation('state 画面必须给 target', (d) => {
    d.screens.push({ id: 'broken-state', type: 'state', title: '坏状态', size: 'xl', state: 'empty', intent: 'x' })
  }, 'error', 'target 指向被变体的画面')

  mutation('popover 锚点必须存在', (d) => {
    d.screens.find((s) => s.id === 'project-filter').anchor = 'workbench/nope'
  }, 'error', '没有元素')

  mutation('元素必须有 hint', (d) => {
    delete d.screens[0].root.children[0].children[0].hint
  }, 'error', 'hint')

  const failed = cases.filter((c) => !c.ok)
  console.log('\n自测（对 baseline 做定向破坏，检查对应告警是否触发）:')
  for (const c of cases) {
    console.log(`  ${c.ok ? '✔' : '✘'} ${c.name} → 期望 ${c.expectLevel} 含 ${JSON.stringify(c.expectPart)}`)
    if (!c.ok) console.log(`      实际：${c.found.join(' | ') || '（无）'}`)
  }
  console.log(failed.length ? `\n✘ 自测失败 ${failed.length} 项\n` : `\n✔ 自测通过 ${cases.length}/${cases.length}\n`)
  return failed.length ? 1 : 0
}

const argv = process.argv.slice(2)
const flags = new Set(argv.filter((a) => a.startsWith('--')))
const fileArg = argv.find((a) => !a.startsWith('--'))
const file = fileArg ? resolve(process.cwd(), fileArg) : DEFAULT_FILE

if (flags.has('--self-test')) process.exit(selfTest(file))

let doc
try {
  doc = JSON.parse(readFileSync(file, 'utf8'))
} catch (e) {
  console.error(`无法读取 / 解析 ${file}: ${e.message}`)
  process.exit(1)
}

if (flags.has('--tree')) {
  const { errors } = validate(doc)
  if (errors.length) {
    console.error(`\n✘ 有 ${errors.length} 个错误，先修 JSON 再生成压缩树：`)
    for (const e of errors) console.error(`  ${e.where}: ${e.message}`)
    process.exit(1)
  }
  process.stdout.write(treeText(doc))
  process.exit(0)
}

process.exit(report(doc, file))
