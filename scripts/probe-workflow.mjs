#!/usr/bin/env node
/**
 * dsh-vibe-studio — 分支工作流自测（提案 0077 / 路径 A）
 *
 * 在**临时 git 仓**里跑两条分支，验证「最该零冲突」的那条链路：
 *   1. next-id 能看见别的分支已提交的号（不会各拿一个 0002）；
 *   2. 两个分支各加提案 / 版本分片、改不同源码 → `git merge` 零文档冲突；
 *   3. 合并后 `integrate` 分配版本、重生成索引，`--check` 从红转绿；
 *   4. 没用 next-id 的入站提案撞号时，integrate 只顺延入站那一侧、不改别的引用；
 *   5. 真正冲突（同文件同区域）仍由 git 报冲突，且冲突列表里**不再有文档**。
 *
 * 零依赖、零联网；不写本仓库（只读本仓库的 scripts/ 复制到临时目录）。
 */

import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
let checks = 0
let failures = 0

function check(name, condition, detail = '') {
  checks += 1
  if (condition) {
    console.log(`  ✓ ${name}`)
    return
  }
  failures += 1
  console.error(`  ✗ ${name}${detail === '' ? '' : ` —— ${detail}`}`)
}

/**
 * 钩子（pre-commit）会带 GIT_DIR 进来；临时仓里的 git / node 命令必须跑在临时仓里，
 * 不能被环境变量打回本仓（否则临时仓提交会跑本仓钩子、甚至改到本仓 index）。
 */
const CLEAN_GIT_ENV = { ...process.env }
for (const key of [
  'GIT_DIR',
  'GIT_WORK_TREE',
  'GIT_COMMON_DIR',
  'GIT_INDEX_FILE',
  'GIT_PREFIX',
  'GIT_OBJECT_DIRECTORY',
  'GIT_ALTERNATE_OBJECT_DIRECTORIES',
]) {
  delete CLEAN_GIT_ENV[key]
}

function git(repo, args) {
  const res = spawnSync('git', args, { cwd: repo, encoding: 'utf8', env: CLEAN_GIT_ENV })
  return { code: res.status, out: `${res.stdout ?? ''}${res.stderr ?? ''}`.trim() }
}

function runNode(repo, args) {
  const res = spawnSync(process.execPath, args, { cwd: repo, encoding: 'utf8', env: CLEAN_GIT_ENV })
  return { code: res.status, out: `${res.stdout ?? ''}${res.stderr ?? ''}`.trim() }
}

function write(repo, path, text) {
  const abs = resolve(repo, path)
  mkdirSync(dirname(abs), { recursive: true })
  writeFileSync(abs, text, 'utf8')
}

function read(repo, path) {
  return readFileSync(resolve(repo, path), 'utf8')
}

function commit(repo, message) {
  git(repo, ['add', '-A'])
  const res = git(repo, ['commit', '-m', message])
  if (res.code !== 0) throw new Error(`commit 失败：${res.out}`)
}

function fixture() {
  const repo = mkdtempSync(join(tmpdir(), 'dsh-vs-workflow-'))
  git(repo, ['init', '-q', '-b', 'main'])
  git(repo, ['config', 'user.email', 'probe@example.com'])
  git(repo, ['config', 'user.name', 'probe'])
  write(repo, 'package.json', JSON.stringify({ name: 'fixture', version: '0.1.0' }, null, 2) + '\n')
  write(repo, 'README.md', [
    '# fixture',
    '',
    '> **当前版本 v0.1.0**',
    '',
    '## 版本历史',
    '',
    '> 只留最近十条。',
    '',
    '- **v0.1.0**（2026-01-01）：初始版本。',
    '',
  ].join('\n'))
  write(repo, 'docs/changelog/v0.1.0.md', '---\nversion: 0.1.0\ndate: 2026-01-01\n---\n\n# v0.1.0（2026-01-01）\n\n初始版本。\n')
  write(repo, 'docs/changelog.md', '# 版本历史（完整记录）\n\n（生成物，先占位。）\n')
  write(repo, 'docs/changes/README.md', [
    '# 变更提案',
    '',
    '## 当前档位',
    '',
    '- 当前版本 **v0.1.0**。',
    '',
    '- **活跃提案**：无。',
    '',
    '## 索引',
    '',
    '| 编号 | 提案 | 状态 |',
    '|---|---|---|',
    '| [0001](0001-base.md) | 基线 | **done**（v0.1.0） |',
    '',
  ].join('\n'))
  write(repo, 'docs/changes/0001-base.md', '---\nstatus: done\ncreated: 2026-01-01\n---\n\n# 0001 基线\n\n> 一句话说明。\n')
  write(repo, 'docs/README.md', [
    '# 文档',
    '',
    '| 文档 | 内容 |',
    '|---|---|',
    '| [changes/](changes/README.md) | 提案 |',
    '| [changelog.md](changelog.md) | 版本 |',
    '',
  ].join('\n'))
  write(repo, 'src/x.js', 'export const value = 1\n')
  write(repo, 'docs/roadmap.md', '# 路线图\n\n| 编号 | 需求 | 状态 |\n|---|---|---|\n| R-1 | 基线 | done |\n')
  mkdirSync(resolve(repo, 'scripts'), { recursive: true })
  cpSync(resolve(ROOT, 'scripts/next-id.mjs'), resolve(repo, 'scripts/next-id.mjs'))
  cpSync(resolve(ROOT, 'scripts/integrate.mjs'), resolve(repo, 'scripts/integrate.mjs'))
  commit(repo, 'init')
  return repo
}

function proposalText(number, slug, summary) {
  return `---\nstatus: done\ncreated: 2026-02-01\nsummary: ${summary}\n---\n\n# ${number} ${slug}\n\n> 自测提案：${slug}。自行引用 [${number}](${number}-${slug}.md)。\n\n## 实施记录\n\n- 自测。\n`
}

function pendingText(slug, summary) {
  return `---\nsummary: ${summary}\n---\n\n# pending：${slug}（2026-02-01）\n\n一条自测版本记录。\n`
}

function main() {
  console.log('workflow probe：编号 → 双分支合并 → 集成 → 撞号顺延 → 真冲突')
  const repo = fixture()
  try {
    // 1. 分支 a 提交 0002，分支 b 从 main 起步时能看到 a 的号
    git(repo, ['checkout', '-q', '-b', 'a'])
    write(repo, 'docs/changes/0002-a.md', proposalText('0002', 'a', 'A 变更'))
    write(repo, 'docs/changelog/pending-a.md', pendingText('a', 'A 变更的一句话'))
    commit(repo, 'task a')
    git(repo, ['checkout', '-q', 'main'])
    git(repo, ['checkout', '-q', '-b', 'b'])
    const next = runNode(repo, ['scripts/next-id.mjs', '--kind', 'proposal'])
    check('next-id 看见分支 a 已占 0002，给出 0003', next.code === 0 && next.out.trim() === '0003', next.out)
    write(repo, 'docs/changes/0003-b.md', proposalText('0003', 'b', 'B 变更'))
    write(repo, 'docs/changelog/pending-b.md', pendingText('b', 'B 变更的一句话'))
    write(repo, 'src/x.js', 'export const value = 2\n')
    commit(repo, 'task b')

    // 2. 两条分支改不同文件 → 合并零文档冲突
    git(repo, ['checkout', '-q', 'main'])
    const mergeA = git(repo, ['merge', '--no-ff', '-m', 'merge a', 'a'])
    const mergeB = git(repo, ['merge', '--no-ff', '-m', 'merge b', 'b'])
    check('合并分支 a 成功（零冲突）', mergeA.code === 0, mergeA.out)
    check('合并分支 b 成功（零文档冲突）', mergeB.code === 0, mergeB.out)

    // 3. 集成前 --check 应该红（有 pending 分片）
    const before = runNode(repo, ['scripts/integrate.mjs', '--check'])
    check('集成前 --check 报「还没集成」', before.code === 1, before.out)
    const integrated = runNode(repo, ['scripts/integrate.mjs', '--no-gate', '--date', '2026-02-02'])
    check('integrate 成功', integrated.code === 0, integrated.out)
    check('pending 分片被分配成 v0.2.0 / v0.3.0 条目', existsSync(resolve(repo, 'docs/changelog/v0.2.0-a.md')) && existsSync(resolve(repo, 'docs/changelog/v0.3.0-b.md')))
    check('changelog 索引含两个新版本', read(repo, 'docs/changelog.md').includes('v0.3.0') && read(repo, 'docs/changelog.md').includes('v0.2.0'))
    check('README 横幅跟到 0.3.0', read(repo, 'README.md').includes('当前版本 v0.3.0'))
    check('README 横幅正文 = 最新版本摘要（不再停留在上一版）', read(repo, 'README.md').includes('当前版本 v0.3.0**（B 变更的一句话'))
    check('README 版本历史插入新条目', read(repo, 'README.md').includes('v0.3.0'))
    check('提案索引补上 0002 / 0003', read(repo, 'docs/changes/README.md').includes('[0002](0002-a.md)') && read(repo, 'docs/changes/README.md').includes('[0003](0003-b.md)'))
    const after = runNode(repo, ['scripts/integrate.mjs', '--check'])
    check('集成后 --check 绿', after.code === 0, after.out)

    // 4. 撞号：入站直接写 0002（没用 next-id），集成只顺延入站一侧
    git(repo, ['checkout', '-q', '-b', 'c'])
    write(repo, 'docs/changes/0002-c.md', proposalText('0002', 'c', 'C 变更'))
    write(repo, 'docs/changelog/pending-c.md', pendingText('c', 'C 变更的一句话'))
    commit(repo, 'task c')
    git(repo, ['checkout', '-q', 'main'])
    const mergeC = git(repo, ['merge', '--no-ff', '-m', 'merge c', 'c'])
    check('撞号分支仍能无文本冲突地合并（文件不同名）', mergeC.code === 0, mergeC.out)
    const renumber = runNode(repo, ['scripts/integrate.mjs', '--no-gate', '--date', '2026-02-03'])
    check('integrate 对入站 0002 顺延成功', renumber.code === 0, renumber.out)
    check('入站提案改名为 0004-c.md', existsSync(resolve(repo, 'docs/changes/0004-c.md')) && !existsSync(resolve(repo, 'docs/changes/0002-c.md')))
    const cText = read(repo, 'docs/changes/0004-c.md')
    check('入站文件里的自身引用同步改号', cText.includes('[0004](0004-c.md)'), cText.slice(0, 120))
    check('base 的 0002-a.md 未被误改', existsSync(resolve(repo, 'docs/changes/0002-a.md')))
    check('版本条目继续递增到 0.4.0', existsSync(resolve(repo, 'docs/changelog/v0.4.0-c.md')))

    // 4.5 R-83：--commit 在无新产物时跳过提交，有新分片时分配版本后自动提交、工作区回到干净。
    git(repo, ['add', '-A'])
    git(repo, ['commit', '-q', '-m', '集成结果落盘'])
    const commitNoop = runNode(repo, ['scripts/integrate.mjs', '--commit', '--no-gate', '--date', '2026-02-03'])
    check('无新产物时 --commit 跳过提交且不报错', commitNoop.code === 0 && commitNoop.out.includes('跳过提交'), commitNoop.out)
    write(repo, 'docs/changelog/pending-e.md', pendingText('e', 'E 变更的一句话'))
    commit(repo, 'task e 记录')
    const commitRun = runNode(repo, ['scripts/integrate.mjs', '--commit', '--no-gate', '--date', '2026-02-04'])
    check('--commit 分配版本后自动提交', commitRun.code === 0 && commitRun.out.includes('已提交'), commitRun.out)
    check('自动提交后工作区干净', git(repo, ['status', '--porcelain']).out === '', git(repo, ['status', '--porcelain']).out)

    // 5. 真冲突仍由 git 报，且冲突只应有源码
    git(repo, ['checkout', '-q', '-b', 'd'])
    write(repo, 'src/x.js', 'export const value = 40\n')
    commit(repo, 'task d')
    git(repo, ['checkout', '-q', 'main'])
    write(repo, 'src/x.js', 'export const value = 50\n')
    commit(repo, 'main changes x')
    const conflict = git(repo, ['merge', '--no-ff', '-m', 'merge d', 'd'])
    check('同区域改源码 → git 冲突', conflict.code !== 0, conflict.out)
    const status = git(repo, ['diff', '--name-only', '--diff-filter=U'])
    check('冲突列表只有源码、没有文档', status.code === 0 && status.out.split('\n').every((line) => line.trim() === '' || line.startsWith('src/')), status.out)
  } catch (err) {
    failures += 1
    console.error(`  ✗ 自测中断：${err.message}`)
  } finally {
    if (process.env.DSH_PROBE_KEEP === '1') console.error(`（保留临时仓：${repo}）`)
    else rmSync(repo, { recursive: true, force: true })
  }

  if (failures > 0) {
    console.error(`✖ workflow probe 未通过：${failures} 条失败 / ${checks} 条断言`)
    process.exit(1)
  }
  console.log(`✔ workflow probe 通过：${checks} 条断言`)
}

main()
