#!/usr/bin/env node
/**
 * dsh-vibe-studio — 全局编号分配（提案 0077 / 分支并行账本治理）
 *
 * 分支任务**不能**再靠「数当前目录里最大的号 + 1」推断编号：两个分支读到的是各自起点上的
 * 旧快照，会同时拿走同一个号（6087b59 / 8834243 两次真实合并就是这么撞的）。
 * 本脚本把**所有可见事实源**一次性算进来，并留出合并点兜底：
 *
 *   - 工作区（未提交的分片也算占用）；
 *   - 所有本地分支 `refs/heads/**`（含派单工作树里的 `vibe-task/*`），逐个 ref 读树；
 *   - 提案：`docs/changes/NNNN-*.md`
 *   - 需求：`docs/roadmap.md` / `docs/roadmap-archive.md` 的 `R-<n>`、`docs/roadmap/items/R-<n>*`
 *   - 决策：`docs/decisions.md` 表里的 `| Dn |`、`docs/decisions/Dn-*`
 *   - 版本：`package.json`、`docs/changelog/vX.Y.Z*`、`docs/changelog.md` 的 `- **vX.Y.Z**`
 *
 * 只读、零依赖。合并后若仍有撞号，由 `scripts/integrate.mjs` 顺延（单写者兜底）。
 *
 * 用法：
 *   node scripts/next-id.mjs --kind proposal            # 输出 0077
 *   node scripts/next-id.mjs --kind requirement         # 输出 R-81
 *   node scripts/next-id.mjs --kind decision            # 输出 D68
 *   node scripts/next-id.mjs --kind version [--bump minor|patch]   # 输出 0.68.0
 *   node scripts/next-id.mjs --kind proposal --check 0077          # 已占用 → 退出 1
 *   node scripts/next-id.mjs --kind proposal --json                # 结构化输出
 *   node scripts/next-id.mjs --root <仓库根> ...                    # 自测 / 临时仓用
 */

import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const SCRIPT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const KINDS = ['proposal', 'requirement', 'decision', 'version']

function fail(message) {
  console.error(`✖ ${message}`)
  process.exit(2)
}

function parseArgs(argv) {
  const out = { kind: '', check: '', bump: 'minor', json: false, root: SCRIPT_ROOT }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--kind') out.kind = argv[++i] ?? ''
    else if (arg === '--check') out.check = argv[++i] ?? ''
    else if (arg === '--bump') out.bump = argv[++i] ?? 'minor'
    else if (arg === '--json') out.json = true
    else if (arg === '--root') out.root = resolve(argv[++i] ?? SCRIPT_ROOT)
    else if (arg === '-h' || arg === '--help') {
      console.log('用法：node scripts/next-id.mjs --kind proposal|requirement|decision|version [--bump minor|patch] [--check <id>] [--json] [--root <path>]')
      process.exit(0)
    } else fail(`未知参数：${arg}`)
  }
  if (!KINDS.includes(out.kind)) fail(`--kind 必须是 ${KINDS.join(' / ')}`)
  if (!['minor', 'patch'].includes(out.bump)) fail('--bump 只支持 minor / patch')
  return out
}

function git(root, args) {
  const res = spawnSync('git', args, { cwd: root, encoding: 'utf8' })
  if (res.status !== 0) return null
  return res.stdout
}

/** 本地分支 + 当前 HEAD（工作区单独扫，未提交分片也算占用）。 */
function listRefs(root) {
  const out = git(root, ['for-each-ref', '--format=%(refname)', 'refs/heads'])
  const refs = (out ?? '').split('\n').map((line) => line.trim()).filter(Boolean)
  return ['HEAD', ...refs.filter((ref) => ref !== 'HEAD')]
}

function filesAt(root, ref, paths) {
  const out = git(root, ['ls-tree', '-r', '--name-only', ref, '--', ...paths])
  if (out == null) return []
  return out.split('\n').map((line) => line.trim()).filter(Boolean)
}

function showAt(root, ref, path) {
  const out = git(root, ['show', `${ref}:${path}`])
  return out == null ? null : out
}

function readText(root, path) {
  try {
    return readFileSync(resolve(root, path), 'utf8')
  } catch {
    return null
  }
}

function listDir(root, dir) {
  try {
    return readdirSync(resolve(root, dir))
  } catch {
    return []
  }
}

/** 记录一次占用：id → 来源列表（便于 --check 解释为什么被占用）。 */
function record(used, id, source) {
  const key = String(id)
  if (!used.has(key)) used.set(key, [])
  const list = used.get(key)
  if (!list.includes(source)) list.push(source)
}

function collect(root) {
  const used = { proposal: new Map(), requirement: new Map(), decision: new Map(), version: new Map() }
  const refs = listRefs(root)

  // 工作区（含未提交分片）
  for (const name of listDir(root, 'docs/changes')) {
    const match = /^(\d{4})-[\w-]+\.md$/.exec(name)
    if (match) record(used.proposal, match[1], `工作区 docs/changes/${name}`)
  }
  for (const name of listDir(root, 'docs/changelog')) {
    const match = /^v(\d+\.\d+\.\d+)[\w-]*\.md$/.exec(name)
    if (match) record(used.version, match[1], `工作区 docs/changelog/${name}`)
  }
  for (const name of listDir(root, 'docs/roadmap/items')) {
    const match = /^R-(\d+)/.exec(name)
    if (match) record(used.requirement, match[1], `工作区 docs/roadmap/items/${name}`)
  }
  for (const name of listDir(root, 'docs/decisions')) {
    const match = /^D(\d+)/.exec(name)
    if (match) record(used.decision, match[1], `工作区 docs/decisions/${name}`)
  }
  scanText(root, used, readText(root, 'docs/roadmap.md'), 'docs/roadmap.md（工作区）')
  scanText(root, used, readText(root, 'docs/roadmap-archive.md'), 'docs/roadmap-archive.md（工作区）')
  scanText(root, used, readText(root, 'docs/decisions.md'), 'docs/decisions.md（工作区）')
  scanText(root, used, readText(root, 'docs/changelog.md'), 'docs/changelog.md（工作区）')
  scanText(root, used, readText(root, 'README.md'), 'README.md（工作区）')
  scanText(root, used, readText(root, 'package.json'), 'package.json（工作区）')

  // 各分支 ref
  for (const ref of refs) {
    const files = filesAt(root, ref, ['docs/changes', 'docs/roadmap.md', 'docs/roadmap-archive.md', 'docs/decisions.md', 'docs/changelog.md', 'docs/changelog', 'docs/roadmap', 'docs/decisions', 'package.json'])
    for (const file of files) {
      const proposal = /^docs\/changes\/(\d{4})-[\w-]+\.md$/.exec(file)
      if (proposal) record(used.proposal, proposal[1], `${ref}:${file}`)
      const version = /^docs\/changelog\/v(\d+\.\d+\.\d+)[\w-]*\.md$/.exec(file)
      if (version) record(used.version, version[1], `${ref}:${file}`)
      const item = /^docs\/roadmap\/items\/R-(\d+)/.exec(file)
      if (item) record(used.requirement, item[1], `${ref}:${file}`)
      const decision = /^docs\/decisions\/D(\d+)/.exec(file)
      if (decision) record(used.decision, decision[1], `${ref}:${file}`)
    }
    for (const path of ['docs/roadmap.md', 'docs/roadmap-archive.md', 'docs/decisions.md', 'docs/changelog.md', 'README.md', 'package.json']) {
      if (files.includes(path)) scanText(root, used, showAt(root, ref, path), `${ref}:${path}`)
    }
  }
  return used
}

function scanText(root, used, text, source) {
  if (text == null) return
  for (const match of text.matchAll(/\bR-(\d+)\b/g)) record(used.requirement, match[1], source)
  for (const match of text.matchAll(/\|\s*D(\d+)\s*\|/g)) record(used.decision, match[1], source)
  for (const match of text.matchAll(/^- \*\*v(\d+\.\d+\.\d+)\*\*/gm)) record(used.version, match[1], source)
  for (const match of text.matchAll(/^# v(\d+\.\d+\.\d+)/gm)) record(used.version, match[1], source)
  for (const match of text.matchAll(/"version"\s*:\s*"(\d+\.\d+\.\d+)"/g)) record(used.version, match[1], source)
}

function maxOf(map) {
  let max = 0
  for (const key of map.keys()) {
    const value = Number.parseInt(key, 10)
    if (Number.isSafeInteger(value) && value > max) max = value
  }
  return max
}

function compareVersion(a, b) {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < 3; i += 1) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0)
  }
  return 0
}

function nextOf(used, kind, bump) {
  if (kind === 'version') {
    let max = '0.0.0'
    for (const key of used.version.keys()) if (compareVersion(key, max) > 0) max = key
    const [major, minor, patch] = max.split('.').map(Number)
    return bump === 'patch' ? `${major}.${minor}.${patch + 1}` : `${major}.${minor + 1}.0`
  }
  const max = maxOf(used[kind])
  if (kind === 'proposal') return String(max + 1).padStart(4, '0')
  if (kind === 'requirement') return `R-${max + 1}`
  return `D${max + 1}`
}

function normalize(kind, raw) {
  const text = String(raw).trim()
  if (kind === 'proposal') {
    if (!/^\d{4}$/.test(text)) fail(`提案编号必须是 4 位数字，实际 ${JSON.stringify(raw)}`)
    return text
  }
  if (kind === 'requirement') {
    const match = /^R-?(\d+)$/i.exec(text)
    if (match == null) fail(`需求编号必须是 R-<n>，实际 ${JSON.stringify(raw)}`)
    return match[1]
  }
  if (kind === 'decision') {
    const match = /^D-?(\d+)$/i.exec(text)
    if (match == null) fail(`决策编号必须是 D<n>，实际 ${JSON.stringify(raw)}`)
    return match[1]
  }
  const match = /^v?(\d+\.\d+\.\d+)$/.exec(text)
  if (match == null) fail(`版本号必须是 x.y.z，实际 ${JSON.stringify(raw)}`)
  return match[1]
}

function main() {
  const opts = parseArgs(process.argv.slice(2))
  const root = opts.root
  if (!existsSync(root)) fail(`--root 不存在：${root}`)
  if (opts.kind !== 'version' && opts.bump !== 'minor') {
    // bump 只对 version 有意义；显式传了也不报错，保持脚本可组合
  }
  const used = collect(root)
  if (opts.check !== '') {
    const id = normalize(opts.kind, opts.check)
    const sources = used[opts.kind].get(id) ?? []
    if (sources.length > 0) {
      console.error(`✖ ${opts.kind} ${id} 已被占用：\n  - ${sources.join('\n  - ')}`)
      process.exit(1)
    }
    console.log(`✔ ${opts.kind} ${opts.check} 可用`)
    return
  }
  const next = nextOf(used, opts.kind, opts.bump)
  if (opts.json) {
    console.log(JSON.stringify({ kind: opts.kind, next, used: used[opts.kind].size }, null, 2))
    return
  }
  console.log(next)
}

main()
