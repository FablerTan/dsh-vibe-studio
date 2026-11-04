#!/usr/bin/env node
/**
 * <displayName> — 提交前检查（npm run check）
 *
 * 默认检查工作区；加 --staged 时额外检查暂存集（pre-commit 钩子使用）。
 * 覆盖本仓 AGENTS.md 的硬规则：
 *   - manifest.json / package.json / versions.json 版本三处一致
 *   - manifest 合规（社区目录规则：id / name / description / authorUrl / minAppVersion）
 *   - package.json 只有 devDependencies（不引入运行时依赖）
 *   - tsc -noEmit -skipLibCheck 通过
 *   - main.js 与当前源码的 esbuild 生产构建逐字节一致
 *   - skills/ 里每个技能都有 .dsh/skills/ 下的链接（且没有悬空链接）
 *   - docs/ 完整（索引 / roadmap / changes 模板）；索引覆盖所有顶层文档，索引与顶层文档的相对链接不悬空
 *   - 暂存集不含 .DS_Store / data.json / node_modules / 技能缓存
 *   - 源码或构建配置变动时，main.js 必须一起暂存且是最新构建
 *
 * 只读检查：构建在内存中完成（write: false），不会改写 main.js。
 */
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readdirSync, readFileSync, readlinkSync, statSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const stagedMode = process.argv.includes('--staged');

class CheckError extends Error {}

function assert(condition, message) {
	if (!condition) throw new CheckError(message);
}

/** staged 模式优先读索引内容（即本次提交会包含的版本），否则读工作区。 */
function readJson(file) {
	if (stagedMode) {
		try {
			return JSON.parse(execFileSync('git', ['show', `:${file}`], { cwd: root, encoding: 'utf8' }));
		} catch {
			// 索引里还没有这个文件（例如首次提交前）→ 退回工作区
		}
	}
	return JSON.parse(readFileSync(path.join(root, file), 'utf8'));
}

function checkVersions() {
	const pkg = readJson('package.json');
	const manifest = readJson('manifest.json');
	const versions = readJson('versions.json');

	assert(
		pkg.version === manifest.version,
		`package.json (${pkg.version}) 与 manifest.json (${manifest.version}) 版本不一致`,
	);
	assert(pkg.main === 'main.js', `package.json 的 main 必须是 main.js（当前 ${pkg.main}）`);

	const keys = Object.keys(versions);
	assert(keys.length > 0, 'versions.json 为空');
	const latest = keys[keys.length - 1];
	assert(
		latest === pkg.version,
		`versions.json 最新键 ${latest} 与当前版本 ${pkg.version} 不一致（只在 minAppVersion 变化时追加）`,
	);
	assert(
		versions[pkg.version] === manifest.minAppVersion,
		`versions.json[${pkg.version}] (${versions[pkg.version]}) 与 manifest.minAppVersion (${manifest.minAppVersion}) 不一致`,
	);
	assert(
		typeof manifest.isDesktopOnly === 'boolean',
		'manifest.json 必须显式写 isDesktopOnly（true / false）',
	);
	checkManifestRules(manifest);

	const runtimeDeps = [...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.peerDependencies ?? {})];
	assert(
		runtimeDeps.length === 0,
		`package.json 只能有 devDependencies，发现运行时依赖：${runtimeDeps.join(', ')}`,
	);

	return pkg.version;
}

/**
 * Obsidian 社区目录的 manifest 硬性规则：提交前拦住会被目录扫描打回的写法。
 * 参考 https://docs.obsidian.md/Reference/Manifest
 */
function checkManifestRules(manifest) {
	const id = manifest.id;
	assert(typeof id === 'string' && id.length > 0, 'manifest.json 缺少 id');
	assert(/^[a-z][a-z0-9-]*$/.test(id), `manifest id 只能包含小写字母 / 数字 / 连字符：${id}`);
	assert(!id.endsWith('plugin'), `manifest id 不能以 plugin 结尾：${id}`);
	assert(!id.includes('obsidian'), `manifest id 不能包含 obsidian（社区目录要求）：${id}`);

	const name = manifest.name;
	assert(typeof name === 'string' && name.length > 0, 'manifest.json 缺少 name');
	assert(!/obsidian/i.test(name), `manifest name 不能包含 Obsidian 及变体（社区目录要求）：${name}`);
	assert(!/plugin/i.test(name), `manifest name 不能包含 Plugin：${name}`);
	assert(/^[A-Za-z0-9 +()-]+$/.test(name), `manifest name 只允许 Basic Latin 与 - + ( ) 空格：${name}`);

	const description = manifest.description;
	assert(typeof description === 'string' && description.length > 0, 'manifest.json 缺少 description');
	assert(description.length <= 250, `manifest description 超过 250 字符（${description.length}）`);
	assert(description.trim().endsWith('.'), 'manifest description 必须以句号 "." 结尾');
	assert(/^[\x20-\x7E]+$/.test(description), 'manifest description 只允许 ASCII 可打印字符（不要 emoji / 全角标点）');
	assert(!/^this is a plugin/i.test(description), 'manifest description 不要以 "This is a plugin" 开头');

	assert(typeof manifest.author === 'string' && manifest.author.length > 0, 'manifest.json 缺少 author');
	if (manifest.authorUrl !== undefined) {
		assert(
			typeof manifest.authorUrl === 'string' && /^https:\/\/\S+$/.test(manifest.authorUrl),
			`manifest authorUrl 必须是 https URL：${manifest.authorUrl}`,
		);
	}
	assert(
		typeof manifest.minAppVersion === 'string' && /^\d+\.\d+\.\d+$/.test(manifest.minAppVersion),
		'manifest minAppVersion 必须是 x.y.z',
	);
}

function checkTypes() {
	const tsc = path.join(root, 'node_modules', 'typescript', 'bin', 'tsc');
	assert(existsSync(tsc), '找不到 node_modules/typescript，请先 npm install');
	try {
		execFileSync(process.execPath, [tsc, '-noEmit', '-skipLibCheck'], {
			cwd: root,
			stdio: 'pipe',
			encoding: 'utf8',
		});
	} catch (error) {
		const output = `${error.stdout ?? ''}${error.stderr ?? ''}`.trim();
		throw new CheckError(`tsc -noEmit -skipLibCheck 失败${output ? `:\n${output}` : ''}`);
	}
}

/** skills/<name> 指向的目录里有没有 SKILL.md（真实目录与符号链接都解析）。 */
function isSkillEntry(full) {
	try {
		if (!statSync(full).isDirectory()) return false;
	} catch {
		return false; // 悬空链接
	}
	return existsSync(path.join(full, 'SKILL.md'));
}

/** skills/<name> ↔ .dsh/skills/<name> 链接一致性（增删技能后跑 npm run skills:link）。 */
function checkSkillsLinks() {
	const skillsDir = path.join(root, 'skills');
	const linkDir = path.join(root, '.dsh', 'skills');
	if (!existsSync(skillsDir)) return 0;

	const names = [];
	const broken = [];
	for (const entry of readdirSync(skillsDir, { withFileTypes: true })) {
		const full = path.join(skillsDir, entry.name);
		if (isSkillEntry(full)) names.push(entry.name);
		else if (lstatSync(full).isSymbolicLink()) broken.push(entry.name);
	}
	assert(
		broken.length === 0,
		`以下 skills/ 条目是悬空链接（目标不存在）：${broken.join(', ')}（改回 --copy-skills 重建项目，或重新链到真实技能目录）`,
	);

	const missing = names.filter((name) => !existsSync(path.join(linkDir, name)));
	assert(missing.length === 0, `以下技能缺少 .dsh/skills 链接（跑 npm run skills:link）：${missing.join(', ')}`);

	if (!existsSync(linkDir)) return names.length;
	const dangling = readdirSync(linkDir, { withFileTypes: true })
		.filter((entry) => !existsSync(path.join(linkDir, entry.name)))
		.map((entry) => entry.name);
	assert(dangling.length === 0, `以下 .dsh/skills 条目指向不存在的目录（跑 npm run skills:link）：${dangling.join(', ')}`);

	for (const name of names) {
		const entry = path.join(linkDir, name);
		if (!lstatSync(entry).isSymbolicLink()) continue; // Windows 无符号链接权限时的复制回退
		const target = readlinkSync(entry);
		assert(
			target === path.posix.join('..', '..', 'skills', name),
			`${name} 的链接目标应为 ../../skills/${name}，实际 ${target}`,
		);
	}
	return names.length;
}

/** docs/ 一致性：必需文件在、docs/README.md 索引覆盖所有顶层文档、索引与顶层文档的相对 Markdown 链接不悬空（changes/ 提案不查链接）。 */
function checkDocs() {
	const docsDir = path.join(root, 'docs');
	if (!existsSync(docsDir)) {
		console.log('[check] 无 docs/（本次生成的项目没有文档骨架，例如旧项目）：跳过文档检查');
		return null;
	}
	const indexFile = path.join(docsDir, 'README.md');
	assert(existsSync(indexFile), 'docs/README.md 不存在：docs/ 的索引必须有（要么补上，要么整目录删除）');
	for (const rel of ['roadmap.md', 'changes/README.md', 'changes/template.md']) {
		assert(
			existsSync(path.join(docsDir, rel)),
			'docs/' + rel + ' 不存在（文档骨架不完整：roadmap 需求账本与 changes 提案是硬规则要求的）',
		);
	}

	const indexText = readFileSync(indexFile, 'utf8');
	const topLevel = readdirSync(docsDir, { withFileTypes: true })
		.filter((entry) => entry.isFile() && entry.name.endsWith('.md') && entry.name !== 'README.md')
		.map((entry) => entry.name)
		.sort();
	// 索引链接允许 ./ 前缀、#锚点、?查询串与 <...> 包裹：只看「指向哪个文件」，不做子串匹配。
	const indexTargets = new Set();
	for (const match of indexText.matchAll(/\]\(([^)\s]+)\)/g)) {
		const target = match[1]
			.replace(/^</, '')
			.replace(/>$/, '')
			.split('#')[0]
			.split('?')[0]
			.replace(/^\.\//, '');
		if (target.length > 0) indexTargets.add(target);
	}
	const unindexed = topLevel.filter((name) => !indexTargets.has(name));
	assert(
		unindexed.length === 0,
		'docs/README.md 索引未登记以下文档（新文档必须登记到索引）：' + unindexed.join(', '),
	);

	// 悬空链接检查：只看相对链接（跳过 http(s) / mailto / 纯锚点），锚点与查询串先剥掉。
	const scanned = ['README.md', ...topLevel, 'changes/README.md'].filter((rel) =>
		existsSync(path.join(docsDir, rel)),
	);
	const dead = [];
	for (const rel of scanned) {
		const text = readFileSync(path.join(docsDir, rel), 'utf8');
		for (const match of text.matchAll(/\]\(([^)\s]+)\)/g)) {
			// 与索引覆盖同一套写法：允许 <...> 包裹，只判断「指向哪个文件」。
			const raw = match[1].replace(/^</, '').replace(/>$/, '');
			if (/^(https?:|mailto:|#)/.test(raw)) continue;
			const target = raw.split('#')[0].split('?')[0];
			if (target.length === 0) continue;
			let resolved;
			try {
				// 链接相对于「所在文件」解析：docs/changes/README.md 里的 ../ 是相对 docs/changes/ 的。
				resolved = path.resolve(path.dirname(path.join(docsDir, rel)), decodeURIComponent(target));
			} catch {
				dead.push(rel + ' → ' + raw + '（链接无法解析）');
				continue;
			}
			if (!existsSync(resolved)) dead.push(rel + ' → ' + raw);
		}
	}
	assert(dead.length === 0, 'docs 里有悬空的相对链接（索引与顶层文档）：\n' + [...new Set(dead)].join('\n'));
	return topLevel.length;
}

async function buildMain() {
	let esbuild;
	let createBuildOptions;
	try {
		esbuild = await import('esbuild');
		({ createBuildOptions } = await import('../esbuild.config.mjs'));
	} catch (error) {
		throw new CheckError('找不到 node_modules（esbuild），先 npm install：' + error.message);
	}

	try {
		const result = await esbuild.build({
			...createBuildOptions(true),
			write: false,
			logLevel: 'silent',
		});
		const output = result.outputFiles?.find((file) => path.basename(file.path) === 'main.js');
		assert(output !== undefined, 'esbuild 未产出 main.js');
		return Buffer.from(output.contents);
	} catch (error) {
		if (error instanceof CheckError) throw error;
		throw new CheckError(`esbuild 构建失败：${error.message}`);
	}
}

function inGitRepo() {
	try {
		execFileSync('git', ['rev-parse', '--git-dir'], { cwd: root, stdio: 'pipe' });
		return true;
	} catch {
		return false;
	}
}

/** main.js 是否被 git 跟踪：决定「构建产物入库」还是「只作本地产物」的校验方式。 */
function isGitTracked(file) {
	try {
		execFileSync('git', ['ls-files', '--error-unmatch', file], { cwd: root, stdio: 'pipe' });
		return true;
	} catch {
		return false;
	}
}

function isGitIgnored(file) {
	try {
		execFileSync('git', ['check-ignore', '-q', file], { cwd: root, stdio: 'pipe' });
		return true;
	} catch {
		return false;
	}
}

function stagedFiles() {
	let output;
	try {
		output = execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'], {
			cwd: root,
			encoding: 'utf8',
		});
	} catch {
		throw new CheckError('--staged 只能在 git 仓库中运行');
	}
	return output.split('\0').filter(Boolean);
}

const FORBIDDEN = [
	{ pattern: /(^|\/)\.DS_Store$/, label: '.DS_Store' },
	{ pattern: /(^|\/)data\.json$/, label: 'data.json（本机运行时设置）' },
	{ pattern: /(^|\/)node_modules\//, label: 'node_modules/' },
	{ pattern: /(^|\/)skills\/[^/]+\/data\/cache\//, label: '技能缓存 skills/*/data/cache/' },
];

/** 读索引里的文件（首次提交前索引还没有就退回 HEAD）；都没有返回 null。 */
function readCommitted(file) {
	for (const ref of [':', 'HEAD:']) {
		try {
			return execFileSync('git', ['show', ref + file], { cwd: root });
		} catch {
			// 该 ref 下还没有这个文件，继续尝试下一个
		}
	}
	return null;
}

function checkStaged(files, builtMain, mainTracked) {
	const bad = [];
	for (const file of files) {
		for (const rule of FORBIDDEN) {
			if (rule.pattern.test(file)) bad.push(`${file}（${rule.label}）`);
		}
	}
	assert(bad.length === 0, `暂存集包含不应入库的文件：\n${bad.join('\n')}`);

	const staged = new Set(files);
	const sourceTouched = files.some(
		(file) => file.startsWith('src/') || file === 'esbuild.config.mjs' || file === 'tsconfig.json',
	);

	// 入库模式：已提交（索引 / HEAD）的产物若已过期，本次提交必须把它一起更新。
	// 按「索引内容」而不是「暂存集成员」判定：源码只改注释 / 格式时产物字节不变，重建没有 diff 可暂存，
	// 按成员判定会死锁（怎么都提交不了）。
	if (mainTracked && sourceTouched) {
		const committed = readCommitted('main.js');
		if (committed !== null && !committed.equals(builtMain)) {
			assert(staged.has('main.js'), 'main.js 不是最新构建，先 npm run build 再 git add main.js');
		}
	}

	if (staged.has('main.js')) {
		let stagedMain;
		try {
			stagedMain = execFileSync('git', ['show', ':main.js'], { cwd: root });
		} catch {
			throw new CheckError('无法读取暂存的 main.js');
		}
		assert(
			stagedMain.equals(builtMain),
			'暂存的 main.js 与当前源码构建结果不一致（先 npm run build 再 git add main.js）',
		);

		// 对称校验：产物已暂存、但源码 / 构建配置还有未暂存改动 → 提交里的产物与源码不一致。
		let unstaged = '';
		try {
			unstaged = execFileSync(
				'git',
				['diff', '--name-only', '--', 'src', 'esbuild.config.mjs', 'tsconfig.json'],
				{ cwd: root, encoding: 'utf8' },
			).trim();
		} catch {
			unstaged = '';
		}
		assert(unstaged === '', 'main.js 已暂存，但源码 / 构建配置还有未暂存改动（先 git add -A）：\n' + unstaged);
	}
}

async function main() {
	assert(existsSync(path.join(root, 'node_modules')), '找不到 node_modules，先 npm install');

	const version = checkVersions();
	console.log(`[check] 版本 ${version} 三处一致`);
	console.log('[check] 无运行时依赖，manifest 合规（id / name / 描述 / authorUrl / minAppVersion）');

	checkTypes();
	console.log('[check] tsc -noEmit -skipLibCheck 通过');

	const skillCount = checkSkillsLinks();
	console.log(`[check] skills 链接一致（${skillCount} 个技能）`);

	const docCount = checkDocs();
	if (docCount !== null) console.log(`[check] docs 索引与链接一致（顶层文档 ${docCount} 篇）`);

	const builtMain = await buildMain();
	const diskMain = path.join(root, 'main.js');
	assert(existsSync(diskMain), 'main.js 不存在（先 npm run build）');
	assert(readFileSync(diskMain).equals(builtMain), 'main.js 与当前源码构建结果不一致（先 npm run build）');

	const hasGit = inGitRepo();
	const mainTracked = hasGit && isGitTracked('main.js');
	if (!hasGit) {
		console.log('[check] main.js 与当前源码构建一致（非 git 仓库：跳过入库模式与暂存集检查）');
	} else if (mainTracked) {
		console.log('[check] main.js 与当前源码构建一致（构建产物入库模式）');
	} else if (isGitIgnored('main.js')) {
		console.log('[check] main.js 与当前源码构建一致（构建产物不入库模式，已 gitignore）');
	} else {
		// 首次提交前（main.js 还没进索引）或刚把 .gitignore 里的 main.js 删掉：这里只提示，
		// 真正「要不要一起提交」的判定在 --staged 阶段按本次提交是否包含 main.js 做。
		console.warn('[check] ! main.js 未入库且未被 .gitignore 忽略：若打算入库，提交时它必须和源码一起；若不打算入库，请把 main.js 加入 .gitignore');
		console.log('[check] main.js 与当前源码构建一致（待入库模式）');
	}

	if (stagedMode && hasGit) {
		const files = stagedFiles();
		checkStaged(files, builtMain, mainTracked);
		console.log(`[check] 暂存集检查通过（${files.length} 个文件）`);
	}

	console.log('[check] ✓ 全部通过');
}

try {
	await main();
} catch (error) {
	if (error instanceof CheckError) {
		console.error(`[check] ✗ ${error.message}`);
	} else {
		console.error(`[check] ✗ 未预期错误：${error?.stack ?? error}`);
	}
	process.exitCode = 1;
}
