#!/usr/bin/env node
/**
 * dsh-project-init — 文档 ↔ 源码同步校验
 *
 * 把仓库级纪律「改动插件同步更新其 README / docs」机器化：在**本次变更集合**
 * （默认 = 相对 HEAD 的工作区 + 暂存区 + 未跟踪文件）里，若改了源码 / 装配面
 * 却没有同步触碰对应的面向读者的文档，则失败退出，防止只写代码不更新文档。
 *
 * 用法：
 *   node scripts/check-docs.mjs                  # 相对 HEAD 检查（工作区 + 暂存区 + 未跟踪）
 *   node scripts/check-docs.mjs --staged         # 只查暂存集（pre-commit 用）
 *   node scripts/check-docs.mjs --base <ref>     # CI：相对某基线 ref 检查整条变更
 *   node scripts/check-docs.mjs --files a.js,b.md   # 显式传入变更集（自测）
 *   node scripts/check-docs.mjs --allow          # 显式豁免（确属纯代码微调；须在 commit message 注明理由）
 *
 * 两件事：
 *   1. 配对：源码 / 装配面 → 同一次变更里必须出现的文档（下表 MAP；新增源文件 / 目录时同步维护）。
 *   2. 版本一致：package.json 的 version 必须出现在 README.md（版本横幅或版本历史）。
 *
 * 纪律：零第三方依赖；git 不可用时失败退出（不做「静默放行」）。
 * 构建产物「由源码派生」，刻意不参与配对校验（GENERATED；当前无产物，接构建链后登记 lib/client.js）。
 */

import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** 构建产物：由源码派生，不参与配对校验（纯重建不该被迫带文档）。 */
const GENERATED = []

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

function main() {
  const opts = parseArgs(process.argv.slice(2))
  const changed = changedFiles(opts)
  const changedSet = new Set(changed)

  let errors = 0
  let warnings = 0

  const pairingViolations = []
  for (const rule of MAP) {
    const touchedSources = changed.filter(
      (file) => !GENERATED.includes(file) && rule.sources.some((entry) => hit(entry, file)),
    )
    if (touchedSources.length === 0) continue

    const docsPresent = rule.docs.files.some((entry) =>
      [...changedSet].some((file) => hit(entry, file)),
    )
    if (docsPresent) continue

    pairingViolations.push({ rule, touchedSources })
  }

  for (const { rule, touchedSources } of pairingViolations) {
    const where = rule.docs.files.join(' / ')
    const message = `改了 ${touchedSources.join(', ')} 却没有同步 ${where} —— ${rule.why}`
    if (rule.severity === 'error') {
      errors += 1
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
    errors += 1
    console.error(`✖ package.json 版本 ${pkg.version} 未出现在 README.md（版本横幅或版本历史）`)
  }

  if (errors + warnings === 0) {
    console.log(`✔ 文档校验通过（变更 ${changed.length} 个文件，版本 ${pkg.version}）`)
    return
  }

  if (opts.allow && warnings === 0) {
    console.warn(`（--allow 显式豁免 ${errors} 条文档配对错误；请在 commit message 注明理由）`)
    return
  }

  console.error(`✖ 文档校验未通过：${errors} 条错误、${warnings} 条警告`)
  process.exit(1)
}

main()
