#!/usr/bin/env node
/**
 * <id> — 提交前检查（pnpm check）
 *
 * 只读检查：不改写任何文件、不联网、不需要安装依赖。
 * 覆盖 AGENTS.md 的硬性纪律：
 *   1. src/ 下每个 .js 都做语法检查（不再只查入口）
 *   2. 入口契约：入口导出 name（字符串）与 apply（函数），且 name 与 package.json 的 name 一致
 *   3. package.json：main / exports["."] 指向真实存在的文件；dsh.bundle.patch 存在；files[] 每项至少命中一个真实路径
 *   4. 零外部运行时依赖：dependencies 为空；peerDependencies 只允许宿主提供的 @deepseek-ai/schemastery
 *   5. docs/ 完整：必需文件在（README / roadmap / roadmap-archive / changes 两件）、索引覆盖所有顶层文档、
 *      索引与顶层文档的相对链接不悬空（没有 docs/ 时跳过）
 *   6. vibe-studio.json 存在时必须是可解析 JSON（它是项目锚点，删了会掉出 dsh-vibe-studio 的项目管理）
 *   7. --staged：暂存集不含 .DS_Store / node_modules / 技能缓存
 *   8. 活文档体量：docs/roadmap.md 超过 12KB 即红——活账本只装「现在」，历史搬进 docs/roadmap-archive.md
 *      （档案不设上限，它本来就是用来积累的）
 *
 * 用法：node scripts/check.mjs [--staged]
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const stagedMode = process.argv.includes('--staged')
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', '.pnpm-store'])
/** 宿主提供的包才允许声明为 peerDependency（不打包、不安装）。 */
const HOST_PEER_ALLOWLIST = new Set(['@deepseek-ai/schemastery'])

class CheckError extends Error {}

function assert(condition, message) {
	if (!condition) throw new CheckError(message)
}

function readText(rel) {
	return readFileSync(path.join(root, rel), 'utf8')
}

function readJson(rel) {
	const text = readText(rel)
	try {
		return JSON.parse(text)
	} catch (error) {
		throw new CheckError(`${rel} 不是合法 JSON：${error.message}`)
	}
}

/** 递归列出项目内所有文件（'/' 分隔的相对路径，跳过依赖与产物目录）。 */
let allFilesCache = null
function allFiles() {
	if (allFilesCache !== null) return allFilesCache
	const out = []
	const walk = (rel) => {
		for (const entry of readdirSync(path.join(root, rel), { withFileTypes: true })) {
			const child = rel === '' ? entry.name : rel + '/' + entry.name
			if (entry.isDirectory()) {
				if (!SKIP_DIRS.has(entry.name)) walk(child)
			} else if (entry.isFile()) {
				out.push(child)
			}
		}
	}
	walk('')
	allFilesCache = out.sort()
	return allFilesCache
}

/** 极简 glob：只支持 `**`（可跨目录，含零层）、`*`（不跨目录）、`?`。 */
function globToRegExp(glob) {
	const pattern = String(glob).replace(/\\/g, '/').replace(/^\.\//, '')
	let out = '^'
	for (let i = 0; i < pattern.length; i += 1) {
		const ch = pattern[i]
		if (ch === '*' && pattern[i + 1] === '*') {
			i += 1
			if (pattern[i + 1] === '/') {
				i += 1
				out += '(?:.*/)?' // `a/**/b` 允许零层目录：a/b 与 a/x/y/b 都算命中
			} else {
				out += '.*'
			}
		} else if (ch === '*') {
			out += '[^/]*'
		} else if (ch === '?') {
			out += '[^/]'
		} else if ('\\^$.*+?()[]{}|'.includes(ch)) {
			out += '\\' + ch
		} else {
			out += ch
		}
	}
	return new RegExp(out + '$')
}

function checkPackage() {
	const pkg = readJson('package.json')
	assert(typeof pkg.name === 'string' && pkg.name.length > 0, 'package.json 缺少 name')
	assert(Array.isArray(pkg.files) && pkg.files.length > 0, 'package.json 缺少 files（发布白名单）')

	const main = pkg.main
	assert(typeof main === 'string' && main.length > 0, 'package.json 缺少 main（应为 src/index.js）')
	assert(existsSync(path.join(root, main)), `package.json 的 main 指向不存在的文件：${main}`)
	const exported = pkg.exports !== null && typeof pkg.exports === 'object' ? pkg.exports['.'] : undefined
	assert(exported === './' + main, `package.json 的 exports["."] 必须是 "./${main}"（当前 ${exported}）`)

	const patch = pkg.dsh !== null && typeof pkg.dsh === 'object'
		? pkg.dsh.bundle !== null && typeof pkg.dsh.bundle === 'object' ? pkg.dsh.bundle.patch : undefined
		: undefined
	assert(typeof patch === 'string' && patch.length > 0, 'package.json 缺少 dsh.bundle.patch（没有它插件不会进 profile roster）')
	assert(existsSync(path.join(root, patch)), `dsh.bundle.patch 指向不存在的文件：${patch}`)

	const existing = allFiles()
	const stale = pkg.files.filter((glob) => !existing.some((rel) => globToRegExp(glob).test(rel)))
	assert(stale.length === 0, `package.json 的 files 里有不命中任何文件的条目：${stale.join(', ')}`)

	const runtime = Object.keys(pkg.dependencies ?? {})
	assert(runtime.length === 0, `不能有运行时依赖（host 只用 node: 内置）：${runtime.join(', ')}`)
	const peers = Object.keys(pkg.peerDependencies ?? {})
	const unexpected = peers.filter((name) => !HOST_PEER_ALLOWLIST.has(name))
	assert(
		unexpected.length === 0,
		`peerDependencies 只允许宿主提供的包（${[...HOST_PEER_ALLOWLIST].join(' / ')}）：${unexpected.join(', ')}`,
	)

	return { pkg, main }
}

function checkSyntax(files) {
	const failed = []
	for (const rel of files) {
		try {
			execFileSync(process.execPath, ['--check', path.join(root, rel)], { stdio: 'pipe' })
		} catch (error) {
			const detail = `${error.stdout ?? ''}${error.stderr ?? ''}`.trim()
			failed.push(detail === '' ? rel : `${rel}\n${detail}`)
		}
	}
	assert(failed.length === 0, '语法检查失败：\n' + failed.join('\n'))
	return files.length
}

async function checkEntry(pkg, main) {
	let mod
	try {
		mod = await import(pathToFileURL(path.join(root, main)).href)
	} catch (error) {
		throw new CheckError(`入口 ${main} 无法加载：${error?.message ?? error}`)
	}
	assert(typeof mod.name === 'string' && mod.name.length > 0, `入口 ${main} 必须导出 const name（插件名）`)
	assert(typeof mod.apply === 'function', `入口 ${main} 必须导出 apply(ctx)`)
	assert(
		mod.name === pkg.name,
		`入口导出的 name (${mod.name}) 与 package.json 的 name (${pkg.name}) 不一致（插件按包名装配，错位会加载失败）`,
	)
}

/** 项目锚点：存在就必须是合法 JSON（本文件不判断「谁被管理」，那是 dsh-vibe-studio 的事）。 */
function checkAnchor() {
	const rel = 'vibe-studio.json'
	if (!existsSync(path.join(root, rel))) return false
	readJson(rel)
	return true
}

/**
 * docs/ 一致性：必需文件在、docs/README.md 索引覆盖所有顶层文档、索引与顶层文档的相对链接不悬空。
 * 没有 docs/ 的旧项目直接跳过（删整目录是合法选择，只删其中一篇不是）。
 */
function checkDocs() {
	const docsDir = path.join(root, 'docs')
	if (!existsSync(docsDir)) {
		console.log('[check] 无 docs/：跳过文档检查（没有文档骨架的项目也能过，只是没有文档闸门）')
		return null
	}
	const indexRel = 'docs/README.md'
	assert(existsSync(path.join(root, indexRel)), 'docs/README.md 不存在：docs/ 的索引必须有（要么补上，要么整目录删除）')
	for (const rel of ['docs/roadmap.md', 'docs/roadmap-archive.md', 'docs/changes/README.md', 'docs/changes/template.md']) {
		assert(existsSync(path.join(root, rel)), `${rel} 不存在（文档骨架不完整：需求活账本 / 存档 / 提案模板是硬规则要求的）`)
	}

	const indexText = readText(indexRel)
	const topLevel = readdirSync(docsDir, { withFileTypes: true })
		.filter((entry) => entry.isFile() && entry.name.endsWith('.md') && entry.name !== 'README.md')
		.map((entry) => entry.name)
		.sort()
	// 索引链接允许 ./ 前缀、#锚点、?查询串与 <...> 包裹：只看「指向哪个文件」，不做子串匹配。
	const indexTargets = new Set()
	for (const match of indexText.matchAll(/\]\(([^)\s]+)\)/g)) {
		const target = match[1].replace(/^</, '').replace(/>$/, '').split('#')[0].split('?')[0].replace(/^\.\//, '')
		if (target.length > 0) indexTargets.add(target)
	}
	const unindexed = topLevel.filter((name) => !indexTargets.has(name))
	assert(unindexed.length === 0, 'docs/README.md 索引未登记以下文档（新文档必须登记到索引）：' + unindexed.join(', '))

	// 悬空链接：只看相对链接（跳过 http(s) / mailto / 纯锚点），锚点与查询串先剥掉。
	const scanned = [indexRel, ...topLevel.map((name) => 'docs/' + name), 'docs/changes/README.md'].filter((rel) =>
		existsSync(path.join(root, rel)),
	)
	const dead = []
	for (const rel of scanned) {
		for (const match of readText(rel).matchAll(/\]\(([^)\s]+)\)/g)) {
			const raw = match[1].replace(/^</, '').replace(/>$/, '')
			if (/^(https?:|mailto:|#)/.test(raw)) continue
			const target = raw.split('#')[0].split('?')[0]
			if (target.length === 0) continue
			let resolved
			try {
				// 相对「所在文件」解析：docs/changes/README.md 里的 ../ 是相对 docs/changes/ 的。
				resolved = path.resolve(path.dirname(path.join(root, rel)), decodeURIComponent(target))
			} catch {
				dead.push(`${rel} → ${raw}（链接无法解析）`)
				continue
			}
			if (!existsSync(resolved)) dead.push(`${rel} → ${raw}`)
		}
	}
	assert(dead.length === 0, 'docs 里有悬空的相对链接：\n' + [...new Set(dead)].join('\n'))
	return topLevel.length
}

/**
 * 活文档体量预算（只锁活账本）：roadmap 只装「现在」，历史搬进 roadmap-archive.md。
 * 只追加的档案（roadmap-archive）不设上限——它就是用来积累的。
 */
const DOC_SIZE_BUDGET = { 'docs/roadmap.md': 12 * 1024 }

function checkDocSize() {
	const notes = []
	for (const [rel, budget] of Object.entries(DOC_SIZE_BUDGET)) {
		const size = Buffer.byteLength(readText(rel), 'utf8')
		if (size > budget) {
			throw new CheckError(
				`${rel} 体量 ${(size / 1024).toFixed(1)}KB > 预算 ${(budget / 1024).toFixed(1)}KB —— ` +
					'活文档不该装历史：把已完成的项搬进 docs/roadmap-archive.md（或提案正文 / README 版本历史）',
			)
		}
		notes.push(`活文档体量 ${rel} ${(size / 1024).toFixed(1)}KB/${(budget / 1024).toFixed(1)}KB`)
	}
	return notes
}

function git(args, options = {}) {
	return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...options })
}

function inGitRepo() {
	try {
		git(['rev-parse', '--git-dir'])
		return true
	} catch {
		return false
	}
}

function stagedFiles() {
	if (!inGitRepo()) throw new CheckError('--staged 只能在 git 仓库中运行')
	const output = git(['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'])
	return output.split('\0').filter(Boolean)
}

const FORBIDDEN = [
	{ pattern: /(^|\/)\.DS_Store$/, label: '.DS_Store' },
	{ pattern: /(^|\/)node_modules\//, label: 'node_modules/' },
	{ pattern: /(^|\/)\.pnpm-store\//, label: '.pnpm-store/' },
	{ pattern: /(^|\/)skills\/[^/]+\/data\/cache\//, label: '技能缓存 skills/*/data/cache/' },
]

function checkStaged(files) {
	const bad = []
	for (const file of files) {
		for (const rule of FORBIDDEN) {
			if (rule.pattern.test(file)) bad.push(`${file}（${rule.label}）`)
		}
	}
	assert(bad.length === 0, '暂存集包含不应入库的文件：\n' + bad.join('\n'))
	return files.length
}

async function main() {
	const { pkg, main } = checkPackage()
	console.log(`[check] package.json 结构正确：main / exports / bundle patch / files / 零运行时依赖（${pkg.name}）`)

	const sources = allFiles().filter((rel) => rel.startsWith('src/') && rel.endsWith('.js'))
	assert(sources.length > 0, 'src/ 下没有任何 .js 文件（入口至少要有一个）')
	const checked = checkSyntax(sources)
	console.log(`[check] src 下语法检查通过（${checked} 个文件）`)

	await checkEntry(pkg, main)
	console.log('[check] 入口契约正确：导出 name / apply，且 name 与包名一致')

	if (checkAnchor()) console.log('[check] vibe-studio.json 可解析（项目锚点完好）')

	const docCount = checkDocs()
	if (docCount !== null) {
		console.log(`[check] docs 索引与链接一致（顶层文档 ${docCount} 篇）`)
		for (const note of checkDocSize()) console.log(`[check] ${note}`)
	}

	if (stagedMode) console.log(`[check] 暂存集检查通过（${checkStaged(stagedFiles())} 个文件）`)

	console.log('[check] ✓ 全部通过')
}

try {
	await main()
} catch (error) {
	if (error instanceof CheckError) console.error(`[check] ✗ ${error.message}`)
	else console.error(`[check] ✗ 未预期错误：${error?.stack ?? error}`)
	process.exitCode = 1
}
