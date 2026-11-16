#!/usr/bin/env node
/**
 * dsh-vibe-studio — 合并点集成（提案 0077 / 路径 A）
 *
 * 单主仓库时代，每个分支都手改同一批「账本」；并行分支必然撞车。这里把「写入者」收敛成一个：
 * **分支只写事实分片，合并成功后由本脚本在源检出统一收尾**（只有它分配编号 / 版本、生成索引）。
 *
 * 做四件事：
 *   1. 撞号顺延：本仓库里出现两份同号提案（入站那一侧）时，改名 + 重写入站文件里的引用；
 *   2. 版本落盘：把分支写的 `docs/changelog/pending-*.md` 分配成 `vX.Y.Z-*.md`；
 *   3. 重生成：`docs/changelog.md`（版本索引）、`docs/changes/README.md`（索引 / 活跃提案 / 当前版本）、
 *      `README.md`（版本横幅 + 最近十条）、`docs/README.md`（文档索引缺行）、
 *      `docs/modules/index.json`、`.vibe-studio/modules.json`、`lib/client.js`；
 *   4. 跑集成态闸门（`check-docs --integrated` + 台账 + 产物），并打印还需要人补的编辑项
 *      （roadmap 行 / 决策登记 / README 版本历史摘要）。
 *
 * 用法：
 *   node scripts/integrate.mjs                 # 写盘（默认不 commit）
 *   node scripts/integrate.mjs --check         # 只读：还需要集成吗？
 *   node scripts/integrate.mjs --bump patch    # 版本只升 patch（默认 minor）
 *   node scripts/integrate.mjs --date 2026-11-16 --repo-root <上级仓根>
 *   node scripts/integrate.mjs --commit        # 写盘后 git add -A && commit
 *
 * 支持 `--root <path>` 便于 `scripts/probe-workflow.mjs` 在临时仓里自测。
 */

import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const SCRIPT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function fail(messages) {
  for (const message of Array.isArray(messages) ? messages : [messages]) console.error(`✖ ${message}`)
  process.exit(1)
}

function parseArgs(argv) {
  const out = {
    check: false,
    commit: false,
    bump: 'minor',
    date: new Date().toISOString().slice(0, 10),
    root: SCRIPT_ROOT,
    incomingFrom: '',
    repoRoot: process.env.DSH_PLUGIN_REPO_ROOT ?? (existsSync(resolve(SCRIPT_ROOT, '../..', 'AGENTS.md')) ? resolve(SCRIPT_ROOT, '../..') : ''),
    gate: true,
  }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--check') out.check = true
    else if (arg === '--commit') out.commit = true
    else if (arg === '--bump') out.bump = argv[++i] ?? 'minor'
    else if (arg === '--date') out.date = argv[++i] ?? out.date
    else if (arg === '--root') out.root = resolve(argv[++i] ?? SCRIPT_ROOT)
    else if (arg === '--incoming-from') out.incomingFrom = argv[++i] ?? ''
    else if (arg === '--repo-root') out.repoRoot = argv[++i] ?? ''
    else if (arg === '--no-gate') out.gate = false
    else if (arg === '-h' || arg === '--help') {
      console.log('用法：node scripts/integrate.mjs [--check] [--commit] [--bump minor|patch] [--date YYYY-MM-DD] [--root <path>] [--incoming-from <ref>] [--repo-root <上级仓根>] [--no-gate]')
      process.exit(0)
    } else fail(`未知参数：${arg}`)
  }
  if (!['minor', 'patch'].includes(out.bump)) fail('--bump 只支持 minor / patch')
  return out
}

function git(root, args) {
  const res = spawnSync('git', args, { cwd: root, encoding: 'utf8' })
  return res.status === 0 ? res.stdout : null
}

function read(root, path) {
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

function frontmatterOf(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text ?? '')
  if (match == null) return { data: {}, body: text ?? '' }
  const data = {}
  for (const line of match[1].split('\n')) {
    const row = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line)
    // 模板里的行内注释（`status: done  # 用户当轮指定`）不是值的一部分。
    if (row != null) data[row[1]] = row[2].replace(/\s+#.*$/, '').trim()
  }
  return { data, body: text.slice(match[0].length) }
}

function firstHeading(body) {
  const match = /^#\s+(.+)$/m.exec(body ?? '')
  return match == null ? '' : match[1].trim()
}

function firstQuote(body) {
  const match = /^>\s+(.+)$/m.exec(body ?? '')
  return match == null ? '' : match[1].trim()
}

function compareVersion(a, b) {
  const pa = String(a).split('.').map(Number)
  const pb = String(b).split('.').map(Number)
  for (let i = 0; i < 3; i += 1) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0)
  }
  return 0
}

function bumpVersion(version, bump) {
  const [major, minor, patch] = String(version).split('.').map(Number)
  return bump === 'patch' ? `${major}.${minor}.${patch + 1}` : `${major}.${minor + 1}.0`
}

function maxVersion(values) {
  let max = '0.0.0'
  for (const value of values) if (/^\d+\.\d+\.\d+$/.test(value) && compareVersion(value, max) > 0) max = value
  return max
}

/** 读提案：`docs/changes/NNNN-*.md`。 */
function loadProposals(root) {
  const out = []
  for (const name of listDir(root, 'docs/changes').sort()) {
    const match = /^(\d{4})-([\w-]+)\.md$/.exec(name)
    if (match == null) continue
    const text = read(root, `docs/changes/${name}`)
    const { data, body } = frontmatterOf(text)
    out.push({
      file: name,
      number: match[1],
      slug: match[2] ?? '',
      status: (data.status ?? '').trim(),
      created: (data.created ?? '').trim(),
      requires: (data.requires ?? '').trim(),
      title: firstHeading(body),
      summary: (data.summary ?? '').trim() || firstQuote(body) || (data.issue ?? '').trim(),
      text,
    })
  }
  return out
}

/** 读版本条目：`docs/changelog/vX.Y.Z-*.md`。 */
function loadEntries(root) {
  const out = []
  for (const name of listDir(root, 'docs/changelog').sort()) {
    const match = /^v(\d+\.\d+\.\d+)(?:-([\w-]+))?\.md$/.exec(name)
    if (match == null) continue
    const text = read(root, `docs/changelog/${name}`)
    const { data, body } = frontmatterOf(text)
    out.push({
      file: name,
      version: match[1],
      slug: match[2] ?? '',
      date: (data.date ?? '').trim() || (body.match(/（(\d{4}-\d{2}-\d{2})）/) ?? [])[1] || '',
      summary: (data.summary ?? '').trim(),
      text,
    })
  }
  out.sort((a, b) => compareVersion(b.version, a.version))
  return out
}

/** 入站文件：合并提交相对第一父提交，否则工作区改动。 */
function incomingFiles(root, explicit) {
  const ref = explicit !== '' ? explicit : (git(root, ['rev-parse', '--verify', '--quiet', 'HEAD^2']) == null ? null : 'HEAD^1')
  const out = ref == null ? git(root, ['diff', '--name-only', 'HEAD']) : git(root, ['diff', '--name-only', ref, 'HEAD'])
  return new Set((out ?? '').split('\n').map((line) => line.trim()).filter(Boolean))
}

function renamedFrom(actions, path) {
  return actions.some((action) => action.from === path)
}

function nextFreeNumber(proposals) {
  let max = 0
  for (const proposal of proposals) max = Math.max(max, Number.parseInt(proposal.number, 10) || 0)
  return max + 1
}

/**
 * 入站文件里的**自身引用**：只改「旧号 + 旧 slug」的文件路径与配套链接标签。
 * 不能见号就改：入站提案可能引用 base 里另一份同号提案（那是另一件事）。
 */
function renumberText(text, oldNumber, newNumber, slug) {
  if (slug === '') return text
  const own = `${oldNumber}-${slug}`
  const next = `${newNumber}-${slug}`
  return text
    .replace(new RegExp(own, 'g'), next)
    .replace(new RegExp(`\\[${oldNumber}\\]\\(${next}\\.md\\)`, 'g'), `[${newNumber}](${next}.md)`)
    .replace(new RegExp(`^#\\s+${oldNumber}(?=\\s)`, 'm'), `# ${newNumber}`)
}

/** 撞号：入站那一侧顺延（base 一侧保持不动，避免改历史）。 */
function resolveDuplicateProposals(root, proposals, incoming) {
  const actions = []
  const byNumber = new Map()
  for (const proposal of proposals) {
    if (!byNumber.has(proposal.number)) byNumber.set(proposal.number, [])
    byNumber.get(proposal.number).push(proposal)
  }
  let max = nextFreeNumber(proposals) - 1
  for (const [number, group] of [...byNumber].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (group.length < 2) continue
    const keep = group.filter((proposal) => !incoming.has(`docs/changes/${proposal.file}`))
    const moving = group.filter((proposal) => incoming.has(`docs/changes/${proposal.file}`))
    if (keep.length === 0 || moving.length === 0) {
      return { actions, problem: `提案编号 ${number} 重复（${group.map((p) => p.file).join(' / ')}），但无法判断哪一侧是入站；请先 --incoming-from <ref>` }
    }
    for (const proposal of moving) {
      max += 1
      const newNumber = String(max).padStart(4, '0')
      const newFile = `${newNumber}-${proposal.slug}.md`
      actions.push({ kind: 'renumber-proposal', from: `docs/changes/${proposal.file}`, to: `docs/changes/${newFile}`, oldNumber: number, newNumber, slug: proposal.slug })
    }
  }
  return { actions, problem: '' }
}

/** 把引用改写应用到入站文件（已改名的文件自身也包含在内）。 */
function rewriteIncomingReferences(root, actions, incoming) {
  const rewritten = new Map()
  for (const action of actions) {
    const text = read(root, action.to) ?? read(root, action.from)
    rewritten.set(action.to, renumberText(text, action.oldNumber, action.newNumber, action.slug))
  }
  const renamedFrom = new Set(actions.map((action) => action.from))
  for (const file of incoming) {
    if (renamedFrom.has(file)) continue
    if (!file.endsWith('.md')) continue
    const text = read(root, file)
    if (text == null) continue
    let next = text
    for (const action of actions) next = renumberText(next, action.oldNumber, action.newNumber, action.slug)
    if (next !== text) rewritten.set(file, next)
  }
  return rewritten
}

function assignPendingVersions(root, proposals, entries, opts) {
  const actions = []
  let version = maxVersion([...entries.map((entry) => entry.version), readPackageVersion(root)])
  const pendings = listDir(root, 'docs/changelog').filter((name) => /^pending-[\w-]+\.md$/.test(name)).sort()
  for (const name of pendings) {
    version = bumpVersion(version, opts.bump)
    const slug = name.slice('pending-'.length, -'.md'.length)
    actions.push({ kind: 'assign-version', from: `docs/changelog/${name}`, to: `docs/changelog/v${version}-${slug}.md`, version, slug })
  }
  return actions
}

function readPackageVersion(root) {
  try {
    return JSON.parse(read(root, 'package.json') ?? '{}').version ?? '0.0.0'
  } catch {
    return '0.0.0'
  }
}

/** 生成 `docs/changelog.md`：只做版本索引，正文在 changelog/ 的单文件里。 */
function changelogIndexText(entries) {
  const lines = [
    '# 版本历史（完整记录）',
    '',
    '> 本文件由 `node scripts/integrate.mjs` 生成：**每条版本记录在 [`changelog/`](changelog/) 下单独一个文件**（只追加、不改旧条目）。',
    '> 分支任务只写 `changelog/pending-*.md` 分片，版本号由合并点分配；根 [README.md](../README.md)「版本历史」只留最近十条。',
    '> 断言条数 / 台账条数这类历史数字只允许出现在这两处（当时的快照），别的地方一律复述即红。',
    '',
    '## 索引',
    '',
  ]
  for (const entry of entries) lines.push(`- [v${entry.version}](changelog/${entry.file})（${entry.date || '日期缺'}）`)
  return lines.join('\n') + '\n'
}

/** 生成 `docs/changes/README.md` 的索引 / 活跃提案 / 当前版本（保留表头与正文，只重写这几处）。 */
function rewriteChangesIndex(text, proposals, version) {
  const lines = text.split('\n')
  const out = []
  const rows = new Map()
  let lastRow = -1
  for (const proposal of proposals) rows.set(proposal.number, proposal)
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    const match = /^\|\s*\[(\d{4})\]\([^)]*\)\s*\|/.exec(line)
    if (match != null) {
      const proposal = rows.get(match[1])
      if (proposal != null) {
        const cells = line.split('|')
        const current = (cells[3] ?? '').trim()
        const statusMatch = /^\*\*([\w-]+)\*\*(.*)$/.exec(current)
        const suffix = statusMatch == null ? '' : statusMatch[2]
        cells[3] = ` **${proposal.status}**${suffix} `
        lines[i] = cells.join('|')
      }
      lastRow = i
    }
  }
  // 追加缺行（按编号插入到表末）
  const present = new Set(lines.join('\n').match(/\|\s*\[(\d{4})\]/g)?.map((cell) => /\d{4}/.exec(cell)[0]) ?? [])
  const missing = proposals.filter((proposal) => !present.has(proposal.number))
  if (missing.length > 0 && lastRow >= 0) {
    const newRows = missing
      .sort((a, b) => a.number.localeCompare(b.number))
      .map((proposal) => `| [${proposal.number}](${proposal.file}) | ${(proposal.summary || proposal.title || '（待补一句话）').replace(/\|/g, '\\|').slice(0, 120)} | **${proposal.status}** |`)
    lines.splice(lastRow + 1, 0, ...newRows)
    lastRow += newRows.length
  }
  // 活跃提案行
  const active = proposals.filter((proposal) => proposal.status === 'draft' || proposal.status === 'approved')
  const activeLine = active.length === 0
    ? '- **活跃提案**：无。'
    : '- **活跃提案**：' + active.map((proposal) => `[${proposal.number}](${proposal.file})（\`${proposal.status}\`）`).join('、') + '。'
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].startsWith('- **活跃提案**')) {
      let end = i
      while (end + 1 < lines.length && /^\s{2}\S/.test(lines[end + 1])) end += 1
      lines.splice(i, end - i + 1, activeLine)
      break
    }
  }
  // 当前版本
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].startsWith('- 当前版本')) {
      lines[i] = lines[i].replace(/v\d+\.\d+\.\d+/, `v${version}`)
      break
    }
  }
  return lines.join('\n')
}

/** 重写 README 的版本横幅 + 最近十条（最新一条来自条目 frontmatter 的 summary）。 */
function rewriteReadme(text, entries, version) {
  let out = text.replace(/当前版本 v\d+\.\d+\.\d+/, `当前版本 v${version}`)
  out = out.replace(/当前版本 \d+\.\d+\.\d+/, `当前版本 ${version}`)
  const newest = entries[0]
  if (newest == null || newest.version !== version || newest.summary === '') return out
  // 横幅正文 = 最新版本摘要（否则升级版本号后横幅还在讲上一版，README 第一屏就撒谎）。
  // 从「> **当前版本」行替换到「版本历史见下）：」收尾；没有收尾标记时只换横幅那一行，
  // 更早版本的要点原样保留在下面。没有横幅（老仓 / 探针 fixture）时退回「只换版本号」。
  const bannerLines = out.split('\n')
  const bannerAt = bannerLines.findIndex((line) => (
    /^>\s*\*\*当前版本 v\d+\.\d+\.\d+\*\*/.test(line) || /^>\s*当前版本 v\d+\.\d+\.\d+/.test(line)
  ))
  if (bannerAt >= 0) {
    let stop = bannerAt
    for (let i = bannerAt; i < bannerLines.length && bannerLines[i].startsWith('>'); i += 1) {
      if (bannerLines[i].includes('版本历史见下')) {
        stop = i
        break
      }
    }
    const head = `> **当前版本 v${version}**（${newest.summary}）`
    const replacement = stop > bannerAt
      ? [head, '> 版本历史见下（README 只留最近十条）；以下是仍然生效的近期改动：']
      : [head]
    bannerLines.splice(bannerAt, stop - bannerAt + 1, ...replacement)
    out = bannerLines.join('\n')
  }
  if (out.includes(`- **v${version}**`)) return out
  const lines = out.split('\n')
  const start = lines.findIndex((line) => line.trim() === '## 版本历史')
  if (start < 0) return out
  let end = start + 1
  while (end < lines.length && !lines[end].startsWith('## ')) end += 1
  const bulletAt = (from, to) => {
    for (let i = from; i < to; i += 1) if (lines[i].startsWith('- **v')) return i
    return -1
  }
  const firstBullet = bulletAt(start, end)
  if (firstBullet < 0) return out
  lines.splice(firstBullet, 0, `- **v${version}**（${newest.date || '日期缺'}）：${newest.summary}`)
  end += 1
  // 只留最近十条：第 11 条开始整块删掉
  const bullets = []
  for (let i = start; i < end; i += 1) if (lines[i].startsWith('- **v')) bullets.push(i)
  for (let n = bullets.length - 1; n >= 10; n -= 1) {
    const from = bullets[n]
    const to = n + 1 < bullets.length ? bullets[n + 1] : end
    lines.splice(from, to - from)
    end -= to - from
  }
  return lines.join('\n')
}

/** 文档索引：docs/*.md 没登记就补一行（描述取首个引用块或 H1）。 */
function rewriteDocsIndex(text, root) {
  let out = text
  for (const name of listDir(root, 'docs').sort()) {
    if (!name.endsWith('.md') || name === 'README.md') continue
    if (out.includes(`](${name})`)) continue
    const doc = read(root, `docs/${name}`)
    const desc = (firstQuote(doc) || firstHeading(doc) || '').replace(/\|/g, '\\|').slice(0, 90)
    const row = `| [${name}](${name}) | ${desc} |`
    const lines = out.split('\n')
    // 只往「文档索引」那张表里补，别插到后面的维护约定 / 文档地图表。
    let header = lines.findIndex((line) => /^\|\s*文档\s*\|\s*内容\s*\|/.test(line))
    if (header < 0) continue
    let last = header
    while (last + 1 < lines.length && lines[last + 1].startsWith('|')) last += 1
    lines.splice(last + 1, 0, row)
    out = lines.join('\n')
  }
  return out
}

function run(root, command) {
  return spawnSync(process.execPath, command, { cwd: root, encoding: 'utf8' })
}

function main() {
  const opts = parseArgs(process.argv.slice(2))
  const root = opts.root
  if (!existsSync(root)) fail(`--root 不存在：${root}`)

  const proposals = loadProposals(root)
  const entries = loadEntries(root)
  const incoming = incomingFiles(root, opts.incomingFrom)
  const pendings = listDir(root, 'docs/changelog').filter((name) => /^pending-[\w-]+\.md$/.test(name)).sort()
  const duplicates = new Map()
  for (const proposal of proposals) {
    if (!duplicates.has(proposal.number)) duplicates.set(proposal.number, [])
    duplicates.get(proposal.number).push(proposal)
  }
  const duplicateNumbers = [...duplicates].filter(([, group]) => group.length > 1).map(([number]) => number)
  const packageVersion = readPackageVersion(root)
  const version = maxVersion([...entries.map((entry) => entry.version), packageVersion])

  if (opts.check) {
    const problems = []
    if (pendings.length > 0) problems.push(`有 ${pendings.length} 个待分配版本的分片（docs/changelog/pending-*）—— 跑 node scripts/integrate.mjs`)
    if (duplicateNumbers.length > 0) problems.push(`提案重号：${duplicateNumbers.join(' / ')} —— 跑 node scripts/integrate.mjs 顺延入站那一侧`)
    const expected = {
      'docs/changelog.md': changelogIndexText(entries),
      'docs/changes/README.md': rewriteChangesIndex(read(root, 'docs/changes/README.md') ?? '', proposals, version),
      'README.md': rewriteReadme(read(root, 'README.md') ?? '', entries, version),
      'docs/README.md': rewriteDocsIndex(read(root, 'docs/README.md') ?? '', root),
    }
    for (const [path, text] of Object.entries(expected)) {
      if (read(root, path) !== text) problems.push(`${path} 与生成结果不一致（索引 / 横幅 / 历史该重生成）`)
    }
    if (problems.length > 0) fail([...problems, '集成未完成：先跑 node scripts/integrate.mjs'])
    console.log(`✔ 集成态已是最新（版本 ${version}，提案 ${proposals.length} 份，版本条目 ${entries.length} 条）`)
    return
  }

  // ---- 写盘 ----
  const log = []
  const duplicate = resolveDuplicateProposals(root, proposals, incoming)
  if (duplicate.problem !== '') fail(duplicate.problem)
  const renumbered = rewriteIncomingReferences(root, duplicate.actions, incoming)
  for (const action of duplicate.actions) {
    renameSync(resolve(root, action.from), resolve(root, action.to))
    log.push(`提案 ${action.oldNumber} → ${action.newNumber}：${action.from} → ${action.to}（入站侧顺延）`)
  }
  for (const [path, text] of renumbered) {
    if (renamedFrom(duplicate.actions, path)) continue
    writeFileSync(resolve(root, path), text, 'utf8')
  }

  const versionActions = assignPendingVersions(root, proposals, entries, { ...opts, bump: opts.bump })
  for (const action of versionActions) {
    const text = read(root, action.from) ?? ''
    const { body } = frontmatterOf(text)
    const head = /^#\s+(.+)$/m.exec(body) ?? []
    const title = head[1] ?? action.slug
    const nextBody = body.replace(/^#\s+.+$/m, `# v${action.version}（${opts.date}）`)
    const front = `---\nversion: ${action.version}\ndate: ${opts.date}\n---\n\n`
    const summary = /^summary:\s*(.+)$/m.exec(text)?.[1]?.trim() ?? ''
    const frontWithSummary = summary === ''
      ? front
      : `---\nversion: ${action.version}\ndate: ${opts.date}\nsummary: ${summary}\n---\n\n`
    writeFileSync(resolve(root, action.to), frontWithSummary + nextBody.trimStart(), 'utf8')
    rmSync(resolve(root, action.from))
    log.push(`版本 ${action.from} → ${action.to}（${title}）`)
  }

  // 重新读（renumber / 版本落盘后）
  const proposalsAfter = loadProposals(root)
  const entriesAfter = loadEntries(root)
  const newestVersion = entriesAfter.length > 0 ? entriesAfter[0].version : packageVersion
  const finalVersion = newestVersion

  const writes = {
    'docs/changelog.md': changelogIndexText(entriesAfter),
    'docs/changes/README.md': rewriteChangesIndex(read(root, 'docs/changes/README.md') ?? '', proposalsAfter, finalVersion),
    'README.md': rewriteReadme(read(root, 'README.md') ?? '', entriesAfter, finalVersion),
    'docs/README.md': rewriteDocsIndex(read(root, 'docs/README.md') ?? '', root),
  }
  for (const [path, text] of Object.entries(writes)) {
    if (read(root, path) === text) continue
    writeFileSync(resolve(root, path), text, 'utf8')
    log.push(`重生成 ${path}`)
  }

  // package.json 版本：与最新版本条目对齐
  if (packageVersion !== finalVersion) {
    const pkg = JSON.parse(read(root, 'package.json'))
    pkg.version = finalVersion
    writeFileSync(resolve(root, 'package.json'), JSON.stringify(pkg, null, 2) + '\n', 'utf8')
    log.push(`package.json 版本 ${packageVersion} → ${finalVersion}`)
  }

  // 台账 / 产物（探针 / 轻量仓里可能没有这两个脚本：能跑就跑，跑不了就跳过）
  const artifacts = [
    ['scripts/build-modules.mjs', ['--emit-index'], 'docs/modules/index.json'],
    ['scripts/build-modules.mjs', ['--emit-project'], '.vibe-studio/modules.json'],
    ['scripts/build-client.mjs', [], 'lib/client.js'],
  ]
  for (const [script, args, label] of artifacts) {
    if (!existsSync(resolve(root, script))) continue
    const result = run(root, [script, ...args])
    if (result.status !== 0) fail(`${label} 重生成失败：\n${result.stderr || result.stdout}`)
    log.push(`重生成 ${label}`)
  }

  for (const line of log) console.log(`· ${line}`)
  console.log(`✔ 集成完成（版本 ${finalVersion}）。还需要人补：roadmap 行 / 决策登记（如有）/ README 版本历史的详细段（如需要）。`)

  if (opts.gate) {
    const commands = [
      ['scripts/check-docs.mjs', '--integrated', ...(opts.repoRoot === '' ? [] : ['--repo-root', opts.repoRoot])],
      ['scripts/build-modules.mjs', '--check'],
      ['scripts/build-client.mjs', '--check'],
    ]
    for (const command of commands) {
      if (!existsSync(resolve(root, command[0]))) continue
      const result = run(root, command)
      process.stdout.write(result.stdout ?? '')
      process.stderr.write(result.stderr ?? '')
      if (result.status !== 0) fail(`集成后闸门未通过：${command.join(' ')}`)
    }
  }

  if (opts.commit) {
    const add = spawnSync('git', ['add', '-A'], { cwd: root, encoding: 'utf8' })
    if (add.status !== 0) fail(`git add 失败：${add.stderr}`)
    // 已经集成过 / 本次没有任何产出的情形：没有暂存改动就不提交（否则空提交会被当成失败）。
    const staged = spawnSync('git', ['diff', '--cached', '--quiet'], { cwd: root, encoding: 'utf8' })
    if (staged.status === 0) {
      console.log('· 工作区没有集成改动，跳过提交')
    } else {
      const message = `chore(release): 集成入站变更并重生成账本（v${finalVersion}）`
      const commit = spawnSync('git', ['commit', '-m', message], { cwd: root, encoding: 'utf8' })
      if (commit.status !== 0) fail(`git commit 失败：${commit.stderr}`)
      console.log(`✔ 已提交：${message}`)
    }
  }
}

main()
