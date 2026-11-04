#!/usr/bin/env node
/**
 * 项目审阅扫描器（project-review 技能）
 *
 * 用途：为「project-review」技能提供机械证据。只读扫描任意 Obsidian 插件仓库，默认输出 Markdown，--json 输出单个对象。
 * 用法：node <技能目录>/scripts/audit.mjs [--root <dir>] [--json] [--out <file>] [--top <n>] [--min-block <n>]
 *       安装到项目后也可写成 node scripts/audit.mjs ...
 *
 * 通用性：不绑定任何具体仓库。category 清单、阈值与白名单见 references/checks.md，报告章节见 references/report-template.md。
 * 约束：只读、零依赖（只用 Node 内置模块）、不联网；有 findings 也 exit 0，参数 / IO 错误 exit 2。
 * 输出确定性：findings 按固定 category 顺序 + file + line + title 排序；除生成时间外连跑两次输出一致。
 * 所有结果都是启发式线索，报告前必须人工复核。
 */
import { existsSync, readdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const CATEGORY_ORDER = [
	'long-file',
	'unused-export',
	'dead-file',
	'duplicate-block',
	'duplicate-export-name',
	'magic-literal',
	'layer-violation',
	'barrel',
	'root-clutter',
	'todo-marker',
	'doc-missing-file',
	'doc-map-missing',
];

const CATEGORY_LABEL = {
	'long-file': '超长文件',
	'unused-export': '无调用方导出',
	'dead-file': '死文件',
	'duplicate-block': '重复代码块',
	'duplicate-export-name': '同名导出',
	'magic-literal': '重复字面量',
	'layer-violation': '分层违规',
	barrel: 'barrel 文件',
	'root-clutter': '根目录杂项',
	'todo-marker': '遗留标记',
	'doc-missing-file': '文档断链',
	'doc-map-missing': '结构文档缺登记',
};

/** 全局排除目录：缓存、构建产物、技能目录都不参与扫描。 */
const EXCLUDED_DIRS = new Set(['.git', 'node_modules', '.dsh', 'skills', 'dist', 'build', 'coverage', '.scratch']);

/** 根目录允许清单：插件运行必需文件 + 构建配置 + 说明文件 + 标准目录。 */
const ROOT_ALLOWLIST = new Set([
	'main.js',
	'manifest.json',
	'versions.json',
	'styles.css',
	'data.json',
	'package.json',
	'package-lock.json',
	'pnpm-lock.yaml',
	'yarn.lock',
	'tsconfig.json',
	'version-bump.mjs',
	'.editorconfig',
	'.npmrc',
	'.nvmrc',
	'.gitignore',
	'.gitattributes',
	'README.md',
	'CHANGELOG.md',
	'CONTRIBUTING.md',
	'LICENSE',
	'SECURITY.md',
	'AGENTS.md',
	'CLAUDE.md',
	'.DS_Store',
	'src',
	'docs',
	'scripts',
	'skills',
	'.dsh',
	'.github',
	'.vscode',
	'test',
	'tests',
	'__tests__',
	'assets',
	'images',
	'locales',
	'i18n',
	'packages',
	'examples',
	'fixtures',
	'public',
	'static',
	'types',
	'bin',
	'node_modules',
	'.git',
]);

/** 构建 / 测试工具配置文件名不枚举，按模式放行。 */
const ROOT_ALLOWLIST_PATTERNS = [
	/^[A-Za-z0-9_.-]+\.config\.(?:mjs|cjs|js|ts|mts|cts|json)$/,
	/^tsconfig(?:\.[A-Za-z0-9_.-]+)?\.json$/,
	/^\.eslintrc(?:\.[A-Za-z0-9_.-]+)?$/,
	/^\.prettierrc(?:\.[A-Za-z0-9_.-]+)?$/,
	/^\.stylelintrc(?:\.[A-Za-z0-9_.-]+)?$/,
];

/** 常见约定俗成的同名导出，不报「同名导出」。 */
const DUPLICATE_EXPORT_DENYLIST = new Set(['Props', 'State', 'Options', 'Config', 'Entry']);

/** 扫描器自身：--root 指向技能目录时不回扫自己。 */
const SCANNER_SELF = 'project-review/scripts/audit.mjs';

/** 允许超长的已知例外：只降级提醒，不算结构问题。 */
const LONG_FILE_EXCEPTIONS = {
	'src/main.ts': '组合根：只做注册 / 装配',
};

/** 字面量扫描的噪声词：语言关键字与 typeof 结果，不当作配置值。 */
const MAGIC_NOISE = new Set([
	'string',
	'number',
	'boolean',
	'object',
	'function',
	'undefined',
	'symbol',
	'bigint',
	'true',
	'false',
	'null',
]);

const USAGE = [
	'用法：node <技能目录>/scripts/audit.mjs [--root <dir>] [--json] [--out <file>] [--top <n>] [--min-block <n>]',
	'',
	'  --root <dir>     扫描根目录；默认当前工作目录（仓库根），否则按脚本位置向上找 .git / manifest.json / package.json',
	'  --json           输出单个 JSON 对象（默认 Markdown）',
	'  --out <file>     把报告写入文件，stdout 只打印写入路径与计数',
	'  --top <n>        Markdown 各列表上限，默认 10',
	'  --min-block <n>  重复代码块最少行数，默认 8',
	'',
	'只读、零依赖。有 findings 也 exit 0；参数 / IO 错误 exit 2。',
].join('\n');

class UsageError extends Error {}

function cmp(a, b) {
	return a < b ? -1 : a > b ? 1 : 0;
}

function isPositiveInt(value) {
	return /^[1-9][0-9]*$/.test(value);
}

function parseArgs(argv) {
	const opts = { root: null, json: false, out: null, top: 10, minBlock: 8, help: false };
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i];
		const eq = arg.indexOf('=');
		const flag = eq > 0 ? arg.slice(0, eq) : arg;
		const inline = eq > 0 ? arg.slice(eq + 1) : null;
		const readValue = () => {
			if (inline !== null) return inline;
			const next = argv[++i];
			if (next === undefined) throw new UsageError(flag + ' 缺少参数值');
			return next;
		};
		if (flag === '--json') {
			opts.json = true;
		} else if (flag === '--root') {
			opts.root = readValue();
		} else if (flag === '--out') {
			opts.out = readValue();
		} else if (flag === '--top') {
			const raw = readValue();
			if (!isPositiveInt(raw)) throw new UsageError('--top 需要正整数，收到：' + raw);
			opts.top = Number(raw);
		} else if (flag === '--min-block') {
			const raw = readValue();
			if (!isPositiveInt(raw)) throw new UsageError('--min-block 需要正整数，收到：' + raw);
			opts.minBlock = Number(raw);
		} else if (flag === '--help' || flag === '-h') {
			opts.help = true;
		} else {
			throw new UsageError('未知参数：' + arg);
		}
	}
	return opts;
}

/** 仓库根标记：.git 或 manifest.json / package.json 任一。 */
function looksLikeRepoRoot(dir) {
	return (
		existsSync(path.join(dir, '.git')) ||
		existsSync(path.join(dir, 'manifest.json')) ||
		existsSync(path.join(dir, 'package.json'))
	);
}

/** 从某个目录向上找仓库根（找不到时返回起点）。 */
function findRepoRoot(startDir) {
	let dir = path.resolve(startDir);
	for (let i = 0; i < 8; i++) {
		if (looksLikeRepoRoot(dir)) return dir;
		const parent = path.dirname(dir);
		if (parent === dir) break;
		dir = parent;
	}
	return path.resolve(startDir);
}

/**
 * 默认扫描根：
 * 1. 当前工作目录像仓库根就用它 —— 技能目录常是软链接，按脚本真实路径会解析到技能来源仓库，容易扫错项目；
 * 2. 否则从脚本真实位置向上找 .git / manifest.json / package.json；
 * 3. 都找不到用脚本上两级。
 */
function defaultRepoRoot() {
	try {
		const cwd = process.cwd();
		if (looksLikeRepoRoot(cwd)) return cwd;
		// 在仓库子目录里执行时，先向上找仓库根（否则会退回脚本所在仓库，扫错项目）
		const fromCwd = findRepoRoot(cwd);
		if (looksLikeRepoRoot(fromCwd)) return fromCwd;
	} catch {
		// 拿不到 cwd 时退回脚本位置
	}
	let scriptPath;
	try {
		scriptPath = realpathSync(fileURLToPath(import.meta.url));
	} catch {
		scriptPath = fileURLToPath(import.meta.url);
	}
	const found = findRepoRoot(path.dirname(scriptPath));
	if (looksLikeRepoRoot(found)) return found;
	return path.resolve(path.dirname(scriptPath), '..', '..');
}

function isExcludedRel(rel) {
	const parts = rel.split('/');
	for (const part of parts) if (EXCLUDED_DIRS.has(part)) return true;
	if (/(^|\/)main\.js$/.test(rel)) return true;
	if (/\.log$/.test(rel)) return true;
	return false;
}

/** 遍历文件：不跟随符号链接（Dirent.isDirectory() 对符号链接为 false），不可读目录跳过。 */
function walkFiles(root) {
	const out = [];
	const stack = [{ abs: root, rel: '' }];
	while (stack.length) {
		const current = stack.pop();
		let entries;
		try {
			entries = readdirSync(current.abs, { withFileTypes: true });
		} catch {
			continue;
		}
		for (const entry of entries) {
			const rel = current.rel ? current.rel + '/' + entry.name : entry.name;
			if (isExcludedRel(rel)) continue;
			if (entry.isDirectory()) stack.push({ abs: path.join(current.abs, entry.name), rel });
			else if (entry.isFile()) out.push(rel);
		}
	}
	out.sort(cmp);
	return out;
}

function isCodeFile(rel) {
	if (/\.d\.ts$/.test(rel)) return false;
	return /\.(?:ts|tsx|js|jsx|mjs|cjs)$/.test(rel);
}

function isDocFile(rel) {
	return /\.md$/.test(rel);
}

function countLines(text) {
	if (!text) return 0;
	const parts = text.split('\n');
	if (parts.length > 0 && parts[parts.length - 1] === '') parts.pop();
	return parts.length;
}

function buildContext(root) {
	const repoRoot = findRepoRoot(root);
	const allFiles = walkFiles(root);
	const codeFiles = allFiles.filter(isCodeFile);
	const docFiles = allFiles.filter(isDocFile);
	const codeFileSet = new Set(codeFiles);
	const textCache = new Map();
	const lineCache = new Map();

	const readText = (rel) => {
		let text = textCache.get(rel);
		if (text === undefined) {
			try {
				text = readFileSync(path.join(root, rel), 'utf8');
			} catch {
				text = '';
			}
			textCache.set(rel, text);
		}
		return text;
	};
	const linesOf = (rel) => {
		let lines = lineCache.get(rel);
		if (!lines) {
			lines = readText(rel).split('\n').map((line) => line.replace(/\r$/, ''));
			lineCache.set(rel, lines);
		}
		return lines;
	};

	const fileLines = new Map();
	let codeLines = 0;
	for (const rel of codeFiles) {
		const n = countLines(readText(rel));
		fileLines.set(rel, n);
		codeLines += n;
	}
	let docLines = 0;
	for (const rel of docFiles) docLines += countLines(readText(rel));

	const ctx = {
		root,
		repoRoot,
		allFiles,
		codeFiles,
		docFiles,
		codeFileSet,
		hasSrcDir: existsSync(path.join(root, 'src')),
		isRepoRoot: looksLikeRepoRoot(root),
		readText,
		linesOf,
		fileLines,
		codeLines,
		docLines,
		importsByFile: new Map(),
		exports: [],
		identStats: new Map(),
		docIdentStats: new Map(),
	};

	for (const rel of codeFiles) {
		ctx.importsByFile.set(rel, parseImports(readText(rel)));
		ctx.exports.push(...parseExports(rel, linesOf(rel)));
	}
	buildIdentifierStats(ctx);
	return ctx;
}

function parseImports(text) {
	const out = [];
	const re = /(?:^[ \t]*import[ \t]+['"]([^'"]+)['"])|(?:\bfrom[ \t]*['"]([^'"]+)['"])|(?:\bimport[ \t]*\([ \t]*['"]([^'"]+)['"][ \t]*\))|(?:\brequire[ \t]*\([ \t]*['"]([^'"]+)['"][ \t]*\))/gm;
	let match;
	while ((match = re.exec(text))) {
		const spec = match[1] || match[2] || match[3] || match[4];
		if (!spec) continue;
		const line = text.slice(0, match.index).split('\n').length;
		out.push({ spec, line });
	}
	return out;
}

function parseExports(rel, lines) {
	const out = [];
	const patterns = [
		/^export\s+(?:async\s+)?function\s+([A-Za-z_$][A-Za-z0-9_$]*)/,
		/^export\s+(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)/,
		/^export\s+class\s+([A-Za-z_$][A-Za-z0-9_$]*)/,
		/^export\s+(?:interface|type|enum)\s+([A-Za-z_$][A-Za-z0-9_$]*)/,
	];
	for (let i = 0; i < lines.length; i++) {
		const text = lines[i].trim();
		if (!text.startsWith('export')) continue;
		if (/^export\s+default\b/.test(text)) continue;
		let matched = false;
		for (const pattern of patterns) {
			const match = pattern.exec(text);
			if (match) {
				out.push({ name: match[1], file: rel, line: i + 1, kind: 'declaration' });
				matched = true;
				break;
			}
		}
		if (matched) continue;
		const list = /^export\s+(?:type\s+)?\{([^}]*)\}/.exec(text);
		if (list && !/\bfrom\b/.test(text)) {
			for (const part of list[1].split(',')) {
				const piece = part.trim();
				if (!piece) continue;
				const asMatch = /\bas\s+([A-Za-z_$][A-Za-z0-9_$]*)$/.exec(piece);
				const name = asMatch ? asMatch[1] : piece;
				if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name)) out.push({ name, file: rel, line: i + 1, kind: 'reexport' });
			}
		}
	}
	return out;
}

function buildIdentifierStats(ctx) {
	for (const rel of ctx.codeFiles) {
		const text = ctx.readText(rel);
		const re = /[A-Za-z_$][A-Za-z0-9_$]*/g;
		let match;
		while ((match = re.exec(text))) {
			const name = match[0];
			let stat = ctx.identStats.get(name);
			if (!stat) {
				stat = { total: 0, files: new Map() };
				ctx.identStats.set(name, stat);
			}
			stat.total++;
			stat.files.set(rel, (stat.files.get(rel) || 0) + 1);
		}
	}
	for (const rel of ctx.docFiles) {
		const text = ctx.readText(rel);
		const re = /[A-Za-z_$][A-Za-z0-9_$]*/g;
		let match;
		while ((match = re.exec(text))) {
			ctx.docIdentStats.set(match[0], (ctx.docIdentStats.get(match[0]) || 0) + 1);
		}
	}
}

function resolveCodeSpec(ctx, rel, spec) {
	if (!spec.startsWith('.')) return null;
	const base = path.posix.normalize(path.posix.join(path.posix.dirname(rel), spec));
	const candidates = [
		base,
		base + '.ts',
		base + '.tsx',
		base + '.js',
		base + '.jsx',
		base + '.mjs',
		base + '.cjs',
		base.replace(/\.js$/, '.ts'),
		base.replace(/\.js$/, '.tsx'),
		base + '/index.ts',
		base + '/index.tsx',
		base + '/index.js',
	];
	for (const candidate of candidates) if (ctx.codeFileSet.has(candidate)) return candidate;
	return null;
}

/** 把 --root 下的相对路径换算成仓库根相对路径（--root 指向子树时例外 / 白名单仍按仓库路径判断）。 */
function repoRelative(ctx, rel) {
	const abs = path.resolve(ctx.root, rel);
	const reverse = path.relative(ctx.repoRoot, abs).split(path.sep).join('/');
	if (!reverse || reverse === '..' || reverse.startsWith('../') || path.isAbsolute(reverse)) return rel;
	return reverse;
}

/** 已知路径匹配：仓库路径、子树相对路径都能认（src/main.ts 与 main.ts 都算命中）。 */
function pathMatchesKnown(rel, repoRel, known) {
	if (rel === known || repoRel === known) return true;
	if (repoRel.endsWith('/' + known)) return true;
	if (known.endsWith('/' + repoRel)) return true;
	if (rel.endsWith('/' + known)) return true;
	if (known.endsWith('/' + rel)) return true;
	return false;
}

/** 仓库根相对的 src/ 路径；不在 src/ 下返回 null。 */
function srcRel(ctx, rel) {
	const repoRel = repoRelative(ctx, rel);
	if (repoRel === 'src' || repoRel.startsWith('src/')) return repoRel;
	return null;
}

/** 组合根（src/main.*）：业务域不允许反向依赖它。 */
function isSrcEntry(rel) {
	return /^src\/main\.(?:ts|tsx|js|jsx|mjs|cjs)$/.test(rel);
}

/**
 * 质量类扫描范围：src/ 下的代码文件。
 * --root 指向仓库子目录（或任意代码目录）时没有 src/ 可认，退化为扫描该根下全部代码；
 * 仓库根（.git / manifest.json / package.json）没有 src/ 时质量类不扫，避免把嵌套仓库的代码算进来。
 */
function qualityCodeFiles(ctx) {
	const inSrc = ctx.codeFiles.filter((rel) => srcRel(ctx, rel) !== null);
	if (inSrc.length > 0) return inSrc;
	if (ctx.isRepoRoot) return [];
	return ctx.codeFiles;
}

function isScannerSelf(ctx, rel) {
	return pathMatchesKnown(rel, repoRelative(ctx, rel), SCANNER_SELF);
}

function finding(category, severity, confidence, file, line, title, evidence, suggestion) {
	return { category, severity, confidence, file, line, title, evidence, suggestion };
}

function firstNumber(text) {
	const match = /[0-9]+/.exec(text);
	return match ? Number(match[0]) : 0;
}

function scanLongFiles(ctx) {
	const out = [];
	for (const rel of qualityCodeFiles(ctx)) {
		const n = ctx.fileLines.get(rel);
		if (n < 150) continue;
		const repoRel = repoRelative(ctx, rel);
		const exceptionKey = Object.keys(LONG_FILE_EXCEPTIONS).find((key) => pathMatchesKnown(rel, repoRel, key));
		const exception = exceptionKey ? LONG_FILE_EXCEPTIONS[exceptionKey] : null;
		if (exception) {
			out.push(
				finding(
					'long-file',
					'info',
					'mechanical',
					rel,
					1,
					'超长文件（已知例外）：' + n + ' 行',
					'行数 ' + n + '；已知例外，允许超长（' + exception + '）；理由见 references/checks.md。',
					'保持职责单一；出现可独立成文件的纯逻辑再搬。',
				),
			);
			continue;
		}
		const severity = n >= 500 ? 'high' : n >= 300 ? 'medium' : 'low';
		const level = n >= 500 ? '>=500 强拆信号' : n >= 300 ? '>=300 建议拆分' : '>=150 提示阈值';
		const suggestion =
			n >= 500
				? '强信号：文件明显混装多个职责，按模块边界拆域；先纯搬运（只移动文件 + 改 import），再改逻辑。'
				: n >= 300
					? '建议拆：单文件超过约 150 行多半混了两个职责；先把纯函数 / 子组件抽到相邻文件，构建通过后再继续。'
					: '提示：观察是否混了两个职责；下次改动该文件前评估是否顺带拆分。';
		const imports = ctx.importsByFile.get(rel) || [];
		out.push(
			finding(
				'long-file',
				severity,
				'mechanical',
				rel,
				1,
				'超长文件：' + n + ' 行',
				'行数 ' + n + '（' + level + '），import 依赖 ' + imports.length + ' 条。',
				suggestion,
			),
		);
	}
	return out;
}

function scanUnusedExports(ctx) {
	const out = [];
	const seen = new Set();
	const qualitySet = new Set(qualityCodeFiles(ctx));
	for (const entry of ctx.exports) {
		if (!qualitySet.has(entry.file)) continue;
		const key = entry.file + ':' + entry.line + ':' + entry.name;
		if (seen.has(key)) continue;
		seen.add(key);
		const stat = ctx.identStats.get(entry.name);
		const total = stat ? stat.total : 0;
		const self = stat ? stat.files.get(entry.file) || 0 : 0;
		const refsSelf = Math.max(0, self - 1);
		const refsOther = Math.max(0, total - self);
		if (refsOther > 0) continue;
		const docsMentions = ctx.docIdentStats.get(entry.name) || 0;
		if (refsSelf === 0) {
			out.push(
				finding(
					'unused-export',
					'medium',
					'high',
					entry.file,
					entry.line,
					'无调用方导出：' + entry.name,
					'全仓代码引用 0 次（本文件 0 / 其他文件 0）；文档提及 ' + docsMentions + ' 次。',
					'先 grep 全仓（src / docs / skills / 外部脚本）与动态调用、命令 id、数据文件引用，确认没有对外契约再删；删后跑 npm run build。',
				),
			);
		} else {
			out.push(
				finding(
					'unused-export',
					'low',
					'low',
					entry.file,
					entry.line,
					'仅自引用导出：' + entry.name,
					'仅本文件引用 ' + refsSelf + ' 次，其他文件 0 次；文档提及 ' + docsMentions + ' 次。',
					'导出可能多余（内部使用可直接去掉 export）；先确认没有外部消费者，再决定收敛为私有。',
				),
			);
		}
	}
	return out;
}

function scanDeadFiles(ctx) {
	const importers = new Map();
	for (const rel of ctx.codeFiles) {
		for (const imp of ctx.importsByFile.get(rel) || []) {
			const target = resolveCodeSpec(ctx, rel, imp.spec);
			if (!target || target === rel) continue;
			let set = importers.get(target);
			if (!set) {
				set = new Set();
				importers.set(target, set);
			}
			set.add(rel);
		}
	}
	const out = [];
	for (const rel of ctx.codeFiles) {
		const srcPath = srcRel(ctx, rel);
		if (!srcPath || isSrcEntry(srcPath)) continue;
		const count = importers.has(rel) ? importers.get(rel).size : 0;
		if (count > 0) continue;
		out.push(
			finding(
				'dead-file',
				'medium',
				'medium',
				rel,
				1,
				'疑似死文件：' + rel,
				'未被任何其他代码文件 import（静态 / 动态 / require 均 0）。',
				'先 grep 全仓文件名与导出名，确认没有 Obsidian 注册 / 命令 id / 动态加载等外部消费，再从版本库删除；删后跑 npm run build。',
			),
		);
	}
	return out;
}

function normalizeCodeLines(text) {
	const raw = text.split('\n');
	const out = [];
	let inStatement = false;
	for (let i = 0; i < raw.length; i++) {
		const line = raw[i].replace(/\r$/, '');
		const trimmed = line.trim();
		if (inStatement) {
			if (/\bfrom\s*['"][^'"]+['"]/.test(trimmed) || /^['"][^'"]+['"];?$/.test(trimmed) || /;\s*$/.test(trimmed)) inStatement = false;
			continue;
		}
		if (/^import\b/.test(trimmed)) {
			if (/\bfrom\s*['"][^'"]+['"]/.test(trimmed) || /^import\s+['"][^'"]+['"];?$/.test(trimmed) || /;\s*$/.test(trimmed)) continue;
			inStatement = true;
			continue;
		}
		if (/^export\s+(?:type\s+)?(?:\*|\{)/.test(trimmed)) {
			if (/\bfrom\b/.test(trimmed) || /\}\s*;?\s*$/.test(trimmed)) continue;
			inStatement = true;
			continue;
		}
		if (!trimmed) continue;
		// 纯注释行不参与查重：两处相同的注释块不算重复实现（行号仍映射回原文件）
		if (/^(?:\/\/|\/\*|\*)/.test(trimmed)) continue;
		out.push({ line: i + 1, text: trimmed.replace(/\s+/g, ' ') });
	}
	return out;
}

function scanDuplicateBlocks(ctx, minBlock) {
	const shingle = Math.min(6, minBlock);
	const qualityFiles = qualityCodeFiles(ctx);
	const seqs = new Map();
	for (const rel of qualityFiles) seqs.set(rel, normalizeCodeLines(ctx.readText(rel)));
	const index = new Map();
	for (const rel of qualityFiles) {
		const seq = seqs.get(rel);
		for (let i = 0; i + shingle <= seq.length; i++) {
			let key = '';
			for (let k = 0; k < shingle; k++) key += seq[i + k].text + '\n';
			let list = index.get(key);
			if (!list) {
				list = [];
				index.set(key, list);
			}
			if (list.length < 16) list.push({ file: rel, idx: i });
		}
	}
	const maxBlock = 160;
	const candidates = new Map();
	for (const list of index.values()) {
		if (list.length < 2) continue;
		for (let a = 0; a < list.length - 1; a++) {
			for (let b = a + 1; b < list.length; b++) {
				const p = list[a];
				const q = list[b];
				if (p.file === q.file && Math.abs(p.idx - q.idx) < shingle) continue;
				const sp = seqs.get(p.file);
				const sq = seqs.get(q.file);
				let start = p.idx;
				let qStart = q.idx;
				while (start > 0 && qStart > 0 && sp[start - 1].text === sq[qStart - 1].text) {
					start--;
					qStart--;
				}
				let end = p.idx + shingle;
				let qEnd = q.idx + shingle;
				while (
					end < sp.length &&
					qEnd < sq.length &&
					sp[end].text === sq[qEnd].text &&
					end - start < maxBlock
				) {
					end++;
					qEnd++;
				}
				if (p.file === q.file && start < qEnd && qStart < end) continue;
				const normLen = end - start;
				if (normLen < minBlock) continue;
				let key = '';
				for (let k = start; k < end; k++) key += sp[k].text + '\n';
				let candidate = candidates.get(key);
				if (!candidate) {
					candidate = { normLen, occurrences: new Map() };
					candidates.set(key, candidate);
				}
				candidate.occurrences.set(p.file + ':' + start, { file: p.file, idxStart: start, idxEnd: end });
				candidate.occurrences.set(q.file + ':' + qStart, { file: q.file, idxStart: qStart, idxEnd: qEnd });
			}
		}
	}
	const blocks = [];
	for (const candidate of candidates.values()) {
		const occ = Array.from(candidate.occurrences.values()).sort(
			(x, y) => cmp(x.file, y.file) || x.idxStart - y.idxStart,
		);
		const dedup = [];
		for (const item of occ) {
			const last = dedup[dedup.length - 1];
			if (last && last.file === item.file && item.idxStart < last.idxEnd) {
				if (item.idxEnd - item.idxStart > last.idxEnd - last.idxStart) dedup[dedup.length - 1] = item;
				continue;
			}
			dedup.push(item);
		}
		if (dedup.length < 2) continue;
		blocks.push({ normLen: candidate.normLen, occurrences: dedup, saved: candidate.normLen * (dedup.length - 1) });
	}
	blocks.sort(
		(x, y) =>
			y.saved - x.saved ||
			cmp(x.occurrences[0].file, y.occurrences[0].file) ||
			x.occurrences[0].idxStart - y.occurrences[0].idxStart,
	);
	const accepted = [];
	for (const block of blocks) {
		const contained = accepted.some((existing) =>
			block.occurrences.every((occ) =>
				existing.occurrences.some(
					(prev) => prev.file === occ.file && prev.idxStart <= occ.idxStart && prev.idxEnd >= occ.idxEnd,
				),
			),
		);
		if (contained) continue;
		accepted.push(block);
	}
	return accepted.map((block) => {
		const first = block.occurrences[0];
		const sameFile = block.occurrences.every((occ) => occ.file === first.file);
		const locations = block.occurrences.slice(0, 3).map((occ) => {
			const seq = seqs.get(occ.file);
			const endLine = seq[occ.idxEnd - 1].line;
			return occ.file + ':' + seq[occ.idxStart].line + '–' + endLine;
		});
		const more = block.occurrences.length > 3 ? ' 等 ' + block.occurrences.length + ' 处' : '';
		const note = sameFile ? '；同文件内重复，可能是 JSX / 表格结构，优先人工判断' : '';
		const firstSeq = seqs.get(first.file);
		return finding(
			'duplicate-block',
			'medium',
			sameFile ? 'low' : 'medium',
			first.file,
			firstSeq[first.idxStart].line,
			'重复代码块：' + block.normLen + ' 行 × ' + block.occurrences.length + ' 处',
			'归一化后 ' + block.normLen + ' 行，约可节省 ' + block.saved + ' 行；位置：' + locations.join('；') + more + note + '。',
			'先确认多处语义确实相同（不是巧合同形），再抽公共函数 / 组件；纯搬运与改逻辑分开提交。',
		);
	});
}

function scanDuplicateExportNames(ctx) {
	const byName = new Map();
	const qualitySet = new Set(qualityCodeFiles(ctx));
	for (const entry of ctx.exports) {
		if (entry.kind === 'reexport') continue;
		if (!qualitySet.has(entry.file)) continue;
		let list = byName.get(entry.name);
		if (!list) {
			list = [];
			byName.set(entry.name, list);
		}
		list.push(entry);
	}
	const out = [];
	for (const [name, list] of byName) {
		if (DUPLICATE_EXPORT_DENYLIST.has(name)) continue;
		const files = Array.from(new Set(list.map((entry) => entry.file))).sort(cmp);
		if (files.length < 2) continue;
		const first = list.find((entry) => entry.file === files[0]);
		const locations = list
			.slice(0, 4)
			.map((entry) => entry.file + ':' + entry.line)
			.join('；');
		const more = list.length > 4 ? ' 等 ' + list.length + ' 处' : '';
		out.push(
			finding(
				'duplicate-export-name',
				'low',
				'medium',
				files[0],
				first ? first.line : 1,
				'同名导出：' + name + '（' + files.length + ' 个文件）',
				'导出名 ' + name + ' 出现在 ' + files.length + ' 个文件：' + locations + more + '。',
				'确认是否该收敛为共享实现 / 公共工具；同名但语义不同则改名区分，避免调用方 import 时混淆。',
			),
		);
	}
	return out;
}

/** 合法的常量集中处：constants / config / schema / defaults 文件名或目录，不报重复字面量。 */
function isConcentrationPoint(ctx, rel) {
	const repoRel = repoRelative(ctx, rel);
	const base = path.posix.basename(repoRel).replace(/\.[^.]+$/, '');
	if (base === 'constants' || base === 'config' || base === 'schema' || base === 'defaults') return true;
	if (repoRel.indexOf('constants/') >= 0 || repoRel.indexOf('config/') >= 0) return true;
	if (repoRel.indexOf('/constants/') >= 0 || repoRel.indexOf('/config/') >= 0) return true;
	return false;
}

const BACKTICK = String.fromCharCode(96);

/**
 * 抽取一行里的字符串 / 数字字面量：跳过注释、import / require 说明符、跨行字符串。
 * 返回 [{ line, kind: 'string' | 'number', value }]。
 */
function extractLiterals(lines) {
	const out = [];
	let inBlockComment = false;
	for (let i = 0; i < lines.length; i++) {
		const raw = lines[i];
		let j = 0;
		while (j < raw.length) {
			if (inBlockComment) {
				const end = raw.indexOf('*/', j);
				if (end < 0) break;
				inBlockComment = false;
				j = end + 2;
				continue;
			}
			const ch = raw[j];
			const next = raw[j + 1];
			if (ch === '/' && next === '/') break;
			if (ch === '/' && next === '*') {
				inBlockComment = true;
				j += 2;
				continue;
			}
			if (ch === '"' || ch === "'" || ch === BACKTICK) {
				const quote = ch;
				let k = j + 1;
				let value = '';
				let closed = false;
				while (k < raw.length) {
					const c = raw[k];
					if (c === '\\') {
						value += raw[k + 1] || '';
						k += 2;
						continue;
					}
					if (c === quote) {
						closed = true;
						k++;
						break;
					}
					value += c;
					k++;
				}
				if (!closed) break;
				const prefix = raw.slice(0, j);
				const isSpecifier = /(?:\bfrom|\bimport|\brequire)\s*\(?\s*$/.test(prefix);
				if (!isSpecifier) out.push({ line: i + 1, kind: 'string', value });
				j = k;
				continue;
			}
			const prev = j > 0 ? raw[j - 1] : '';
			if (/[0-9]/.test(ch) && !/[A-Za-z_$0-9]/.test(prev)) {
				let k = j;
				let num = '';
				while (k < raw.length && /[0-9_.]/.test(raw[k])) {
					num += raw[k];
					k++;
				}
				if (!/[A-Za-z_$]/.test(raw[k] || '')) out.push({ line: i + 1, kind: 'number', value: num });
				j = k;
				continue;
			}
			j++;
		}
	}
	return out;
}

function scanMagicLiterals(ctx) {
	const byValue = new Map();
	for (const rel of qualityCodeFiles(ctx)) {
		if (isScannerSelf(ctx, rel)) continue;
		if (isConcentrationPoint(ctx, rel)) continue;
		for (const lit of extractLiterals(ctx.linesOf(rel))) {
			let label = null;
			if (lit.kind === 'number') {
				const digits = (lit.value.match(/[0-9]/g) || []).length;
				if (digits < 3) continue;
				label = lit.value;
			} else {
				if (lit.value.length < 4 || lit.value.length > 80) continue;
				if (!/^[A-Za-z0-9_$][A-Za-z0-9_$.:/-]*$/.test(lit.value)) continue;
				if (MAGIC_NOISE.has(lit.value)) continue;
				label = lit.value;
			}
			let entry = byValue.get(label);
			if (!entry) {
				entry = { files: new Set(), total: 0, locations: [] };
				byValue.set(label, entry);
			}
			entry.total++;
			entry.files.add(rel);
			if (entry.locations.length < 12) entry.locations.push({ file: rel, line: lit.line });
		}
	}
	const out = [];
	for (const [label, entry] of byValue) {
		if (entry.files.size < 2 || entry.total < 3) continue;
		const locations = entry.locations.slice().sort((a, b) => cmp(a.file, b.file) || a.line - b.line);
		const first = locations[0];
		const shown = locations.slice(0, 3).map((loc) => loc.file + ':' + loc.line);
		const more = entry.total > 3 ? ' 等 ' + entry.total + ' 处' : '';
		out.push(
			finding(
				'magic-literal',
				'info',
				'mechanical',
				first.file,
				first.line,
				'重复字面量：' + label,
				'跨 ' + entry.files.size + ' 个文件合计 ' + entry.total + ' 次；位置：' + shown.join('；') + more + '。',
				'确认是否为配置默认值 / 外部协议值的唯一出处；是就收敛到 constants / config / schema 等合法集中处，不是就在调用处引用该常量，避免默认值多处漂移。',
			),
		);
	}
	return out;
}

function scanLayerViolations(ctx) {
	const out = [];
	for (const rel of ctx.codeFiles) {
		const fromSrc = srcRel(ctx, rel);
		if (!fromSrc) continue;
		const fromIsEntry = isSrcEntry(fromSrc);
		const fromShared = fromSrc.startsWith('src/shared/');
		for (const imp of ctx.importsByFile.get(rel) || []) {
			const target = resolveCodeSpec(ctx, rel, imp.spec);
			if (!target) continue;
			const toSrc = srcRel(ctx, target);
			if (!toSrc) continue;
			if (isSrcEntry(toSrc)) {
				if (fromIsEntry) continue;
				out.push(
					finding(
						'layer-violation',
						'medium',
						'high',
						rel,
						imp.line,
						'分层违规：业务文件依赖组合根 src/main',
						'第 ' + imp.line + " 行 import '" + imp.spec + "' 解析为 " + toSrc + '；' + fromSrc + ' 反向依赖组合根。',
						'按本仓 docs/architecture.md 的依赖方向调整：抽窄接口 / 回调注入 / 下沉 shared，业务域不要回看组合根。',
					),
				);
				continue;
			}
			if (fromShared && !toSrc.startsWith('src/shared/')) {
				out.push(
					finding(
						'layer-violation',
						'medium',
						'high',
						rel,
						imp.line,
						'分层违规：shared 不再是叶子',
						'第 ' + imp.line + " 行 import '" + imp.spec + "' 解析为 " + toSrc + '；src/shared/ 只能依赖 shared 内部与第三方包。',
						'按本仓 docs/architecture.md 的依赖方向调整：把需要的实现下沉到 shared，或改成回调注入，shared 不反向 import 业务域。',
					),
				);
			}
		}
	}
	return out;
}

function scanBarrels(ctx) {
	const out = [];
	for (const rel of ctx.codeFiles) {
		const srcPath = srcRel(ctx, rel);
		if (!srcPath) continue;
		const base = path.posix.basename(rel);
		if (base !== 'index.ts' && base !== 'index.tsx') continue;
		out.push(
			finding(
				'barrel',
				'medium',
				'mechanical',
				rel,
				1,
				'barrel 文件：' + rel,
				'检测到 index.ts / index.tsx 聚合导出。',
				'删除 barrel，调用方直接 import 实际文件；单产物打包下 barrel 只会带来循环依赖与打包膨胀（若本仓结构文档明确允许 barrel，在报告里说明）。',
			),
		);
	}
	return out;
}

function isAllowedRootEntry(name) {
	if (ROOT_ALLOWLIST.has(name)) return true;
	for (const pattern of ROOT_ALLOWLIST_PATTERNS) if (pattern.test(name)) return true;
	return false;
}

function scanRootClutter(ctx) {
	// 只对项目根生效：--root 指向子目录或非项目目录时根条目本来就不适用允许清单
	if (!existsSync(path.join(ctx.root, 'manifest.json')) && !existsSync(path.join(ctx.root, 'package.json'))) return [];
	let entries;
	try {
		entries = readdirSync(ctx.root, { withFileTypes: true });
	} catch {
		return [];
	}
	const out = [];
	const names = entries.map((entry) => entry.name).sort(cmp);
	for (const name of names) {
		if (EXCLUDED_DIRS.has(name)) continue; // 依赖 / 构建产物目录不算根目录杂项
		if (isAllowedRootEntry(name)) continue;
		out.push(
			finding(
				'root-clutter',
				'info',
				'mechanical',
				name,
				1,
				'根目录杂项：' + name,
				'根条目不在白名单（插件运行必需文件 / 构建配置 / 说明文件 / 标准目录）。',
				'移到正确目录（docs/、scripts/、assets/ 等）或删除；临时文件不入库。',
			),
		);
	}
	return out;
}

function maskFencedCode(text) {
	const fence = String.fromCharCode(96, 96, 96);
	const pattern = fence + '[\\s\\S]*?' + fence;
	return text.replace(new RegExp(pattern, 'g'), (block) => block.replace(/[^\n]/g, ' '));
}

function scanTodoMarkers(ctx) {
	const out = [];
	const markerRe = /\b(?:TODO|FIXME|XXX|HACK)\b/;
	const files = ctx.codeFiles.concat(ctx.docFiles).sort(cmp);
	for (const rel of files) {
		if (isScannerSelf(ctx, rel)) continue;
		const text = isDocFile(rel) ? maskFencedCode(ctx.readText(rel)) : ctx.readText(rel);
		const lines = text.split('\n').map((line) => line.replace(/\r$/, ''));
		let count = 0;
		let firstLine = 0;
		const kinds = new Set();
		for (let i = 0; i < lines.length; i++) {
			const match = markerRe.exec(lines[i]);
			if (!match) continue;
			count++;
			if (!firstLine) firstLine = i + 1;
			kinds.add(match[0]);
		}
		if (count === 0) continue;
		out.push(
			finding(
				'todo-marker',
				'info',
				'mechanical',
				rel,
				firstLine,
				'遗留标记：' + count + ' 处',
				'共 ' + count + ' 处（' + Array.from(kinds).sort(cmp).join('、') + '），首处第 ' + firstLine + ' 行。',
				'逐条确认：过期的删除，仍有效的转 docs/roadmap.md（若本仓有需求账本）待办；只记录，不自动改。',
			),
		);
	}
	return out;
}

/** 需要检查相对链接的文档：docs/ 顶层 Markdown、docs/ 下各 README.md、根 README / AGENTS.md；历史提案不查。 */
function docLinkTargets(ctx) {
	const out = [];
	for (const rel of ctx.docFiles) {
		const repoRel = repoRelative(ctx, rel);
		if (repoRel.indexOf('docs/changes/') >= 0) continue;
		const isTopLevelDoc = /^docs\/[^/]+\.md$/.test(repoRel);
		const isDocsReadme = /^docs\/.+\/README\.md$/.test(repoRel);
		const isRootDoc = repoRel === 'README.md' || repoRel === 'AGENTS.md';
		if (!isTopLevelDoc && !isDocsReadme && !isRootDoc) continue;
		out.push(rel);
	}
	return out;
}

function scanDocLinks(ctx) {
	const out = [];
	const linkRe = /(!?)\[([^\]]*)\]\(\s*(<[^>\n]*>|[^)\s]+)(?:\s+['"][^'"\n]*['"])?\s*\)/g;
	for (const rel of docLinkTargets(ctx)) {
		const text = ctx.readText(rel);
		const masked = maskFencedCode(text);
		linkRe.lastIndex = 0;
		let match;
		while ((match = linkRe.exec(masked))) {
			let target = match[3];
			if (target.startsWith('<') && target.endsWith('>')) target = target.slice(1, -1);
			if (!target) continue;
			if (/[<>$]/.test(target)) continue;
			if (target.startsWith('#') || target.startsWith('/')) continue;
			if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(target)) continue;
			if (target.indexOf('{') >= 0) continue;
			const clean = target.split('#')[0].split('?')[0];
			if (!clean) continue;
			let decoded = clean;
			try {
				decoded = decodeURIComponent(clean);
			} catch {
				decoded = clean;
			}
			const abs = path.resolve(ctx.root, path.dirname(rel), decoded);
			if (existsSync(abs)) continue;
			const line = masked.slice(0, match.index).split('\n').length;
			out.push(
				finding(
					'doc-missing-file',
					'medium',
					'high',
					rel,
					line,
					'断链：' + target,
					'第 ' + line + ' 行相对链接解析为 ' + path.relative(ctx.root, abs) + '，目标不存在。',
					'核对文件是否改名 / 移动；文档跟随行为走，链接改用实际存在的相对路径。',
				),
			);
		}
	}
	return out;
}

/** 结构文档：取第一个存在的 docs/architecture.md 或 docs/development.md。 */
function findStructureDoc(ctx) {
	const candidates = ['docs/architecture.md', 'docs/development.md'];
	for (const candidate of candidates) {
		for (const rel of ctx.docFiles) {
			const repoRel = repoRelative(ctx, rel);
			if (repoRel === candidate || rel === candidate) return rel;
		}
	}
	return null;
}

/** 文档里是否提到某个名字：短名字按词边界匹配，避免 ui 命中 build 这类子串误判。 */
function docMentions(docText, token) {
	if (token.length >= 4) return docText.indexOf(token) >= 0;
	const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	return new RegExp('(^|[^A-Za-z0-9_$-])' + escaped + '($|[^A-Za-z0-9_$-])').test(docText);
}

function scanDocMap(ctx) {
	const docRel = findStructureDoc(ctx);
	if (!docRel) {
		return [
			finding(
				'doc-map-missing',
				'info',
				'low',
				'docs/architecture.md',
				1,
				'缺少结构文档',
				'docs/architecture.md 与 docs/development.md 都不存在，无法核对结构登记。',
				'新增 docs/architecture.md（脚手架保证的文档骨架），登记 src/ 顶层目录职责与依赖方向；若本仓结构文档另取名，请在 docs/README.md 索引里指出。',
			),
		];
	}
	const docText = ctx.readText(docRel);
	const dirs = new Set();
	const topFiles = new Set();
	for (const rel of ctx.allFiles) {
		const srcPath = srcRel(ctx, rel);
		if (!srcPath) continue;
		const rest = srcPath.slice('src/'.length);
		if (!rest) continue;
		const segments = rest.split('/');
		if (segments.length >= 2) dirs.add(segments[0]);
		else if (segments.length === 1 && isCodeFile(rest) && !isSrcEntry(srcPath)) topFiles.add(rest);
	}
	const out = [];
	for (const dir of Array.from(dirs).sort(cmp)) {
		const label = 'src/' + dir + '/';
		if (docMentions(docText, 'src/' + dir) || docMentions(docText, dir)) continue;
		out.push(
			finding(
				'doc-map-missing',
				'info',
				'low',
				label,
				1,
				'结构文档缺登记：' + label,
				'结构文档 ' + docRel + ' 未出现目录名 ' + dir + ' 或路径 src/' + dir + '。',
				'若该目录是稳定职责，补进 ' + docRel + ' 的目录 / 依赖说明；临时目录或过渡产物可在报告里说明后忽略。',
			),
		);
	}
	for (const file of Array.from(topFiles).sort(cmp)) {
		const label = 'src/' + file;
		if (docMentions(docText, file) || docMentions(docText, label)) continue;
		out.push(
			finding(
				'doc-map-missing',
				'info',
				'low',
				label,
				1,
				'结构文档缺登记：' + label,
				'结构文档 ' + docRel + ' 未出现文件名 ' + file + ' 或路径 ' + label + '。',
				'若该文件是稳定职责，补进 ' + docRel + ' 的结构说明；纯内部拆分产物可忽略。',
			),
		);
	}
	return out;
}

function scanRepo(root, opts) {
	const ctx = buildContext(root);
	const findings = [];
	findings.push(...scanLongFiles(ctx));
	findings.push(...scanUnusedExports(ctx));
	findings.push(...scanDeadFiles(ctx));
	findings.push(...scanDuplicateBlocks(ctx, opts.minBlock));
	findings.push(...scanDuplicateExportNames(ctx));
	findings.push(...scanMagicLiterals(ctx));
	findings.push(...scanLayerViolations(ctx));
	findings.push(...scanBarrels(ctx));
	findings.push(...scanRootClutter(ctx));
	findings.push(...scanTodoMarkers(ctx));
	findings.push(...scanDocLinks(ctx));
	findings.push(...scanDocMap(ctx));
	const categoryIndex = new Map(CATEGORY_ORDER.map((category, index) => [category, index]));
	findings.sort(
		(a, b) =>
			categoryIndex.get(a.category) - categoryIndex.get(b.category) ||
			cmp(a.file, b.file) ||
			a.line - b.line ||
			cmp(a.title, b.title),
	);
	return { ctx, findings };
}

function mdCell(value) {
	return String(value === undefined || value === null ? '' : value)
		.replace(/\|/g, '\\|')
		.replace(/\s+/g, ' ')
		.trim();
}

function groupByCategory(findings) {
	const map = new Map();
	for (const item of findings) {
		let list = map.get(item.category);
		if (!list) {
			list = [];
			map.set(item.category, list);
		}
		list.push(item);
	}
	return map;
}

function formatLocalTime(date) {
	const pad = (value) => (value < 10 ? '0' + value : String(value));
	return (
		date.getFullYear() +
		'-' +
		pad(date.getMonth() + 1) +
		'-' +
		pad(date.getDate()) +
		' ' +
		pad(date.getHours()) +
		':' +
		pad(date.getMinutes()) +
		':' +
		pad(date.getSeconds())
	);
}

function renderMarkdown(ctx, findings, opts, now) {
	const byCategory = groupByCategory(findings);
	const limit = opts.top;
	const lines = [];
	const push = (...items) => lines.push(...items);

	const qualityFiles = qualityCodeFiles(ctx);
	const qualityLines = qualityFiles.reduce((sum, rel) => sum + ctx.fileLines.get(rel), 0);
	const scopeName = ctx.hasSrcDir || ctx.isRepoRoot || qualityFiles.length === 0 ? 'src' : '该根下全部代码';

	push('# 项目审阅报告', '');
	push(
		'生成时间：' +
			formatLocalTime(now) +
			' / root：' +
			ctx.root +
			' / 全仓代码 ' +
			ctx.codeFiles.length +
			' 个文件、' +
			ctx.codeLines +
			' 行（含工具脚本）/ 质量类 ' +
			scopeName +
			'：' +
			qualityFiles.length +
			' 个文件、' +
			qualityLines +
			' 行 / 发现 ' +
			findings.length +
			' 条',
		'',
	);

	push('## 0. 概览', '');
	const longCount = (threshold) => qualityFiles.filter((rel) => ctx.fileLines.get(rel) >= threshold).length;
	push('| 指标 | 值 |', '|---|---|');
	push('| 全仓代码文件 | ' + ctx.codeFiles.length + ' |');
	push('| 全仓代码行数 | ' + ctx.codeLines + ' |');
	push('| 质量类扫描范围 | ' + scopeName + '：' + qualityFiles.length + ' 个文件 / ' + qualityLines + ' 行 |');
	push('| 文档文件 | ' + ctx.docFiles.length + ' |');
	push('| 文档行数 | ' + ctx.docLines + ' |');
	push('| ≥150 行代码文件 | ' + longCount(150) + ' |');
	push('| ≥300 行代码文件 | ' + longCount(300) + ' |');
	push('| ≥500 行代码文件 | ' + longCount(500) + ' |');
	push('');
	push('| category | 类别 | 数量 |', '|---|---|---|');
	for (const category of CATEGORY_ORDER) {
		const list = byCategory.get(category) || [];
		push('| ' + category + ' | ' + CATEGORY_LABEL[category] + ' | ' + list.length + ' |');
	}
	push('| 合计 | — | ' + findings.length + ' |', '');

	push('## 1. 超长文件', '');
	push(
		'阈值：≥150 提示、≥300 建议拆分、≥500 强信号；扫描范围为 src/ 下代码文件（工具脚本与文档不计入，构建产物 main.js 已排除）。默认例外只有 src/main.ts（组合根，降级 info）；项目可在报告里说明其它例外。按行数降序。',
		'',
	);
	const longFiles = (byCategory.get('long-file') || [])
		.slice()
		.sort((a, b) => firstNumber(b.title) - firstNumber(a.title) || cmp(a.file, b.file));
	if (longFiles.length === 0) {
		push('无（没有 ≥150 行的代码文件）。', '');
	} else {
		push('| 行数 | 文件 | 严重度 | 建议 |', '|---|---|---|---|');
		for (const item of longFiles.slice(0, limit)) {
			push(
				'| ' +
					firstNumber(item.title) +
					' | ' +
					mdCell(item.file) +
					' | ' +
					item.severity +
					' | ' +
					mdCell(item.suggestion) +
					' |',
			);
		}
		push('');
		if (longFiles.length > limit) push('另有 ' + (longFiles.length - limit) + ' 条未列出（--top ' + limit + '）。', '');
	}

	push('## 2. 无调用方导出与死文件', '');
	push('质量类扫描范围：src/。导出按词边界计数（注释 / 字符串里的同名提及也算引用），只能初筛，删除前必须人工 grep 复核。', '');
	push('### 无调用方导出', '');
	const unused = byCategory.get('unused-export') || [];
	if (unused.length === 0) {
		push('无（未发现 0 引用或仅自引用的导出；default export 已跳过）。', '');
	} else {
		push('| 位置 | 导出名 | 证据 | confidence | 建议 |', '|---|---|---|---|---|');
		for (const item of unused.slice(0, limit)) {
			const name = item.title.replace(/^[^：]*：/, '');
			push(
				'| ' +
					mdCell(item.file + ':' + item.line) +
					' | ' +
					mdCell(name) +
					' | ' +
					mdCell(item.evidence) +
					' | ' +
					item.confidence +
					' | ' +
					mdCell(item.suggestion) +
					' |',
			);
		}
		push('');
		if (unused.length > limit) push('另有 ' + (unused.length - limit) + ' 条未列出（--top ' + limit + '）。', '');
	}
	push('### 死文件', '');
	const dead = byCategory.get('dead-file') || [];
	if (dead.length === 0) {
		push('无（src 下所有文件都被其它代码 import；src/main.ts 作为入口已排除）。', '');
	} else {
		push('| 文件 | 证据 | confidence | 建议 |', '|---|---|---|---|');
		for (const item of dead.slice(0, limit)) {
			push(
				'| ' +
					mdCell(item.file) +
					' | ' +
					mdCell(item.evidence) +
					' | ' +
					item.confidence +
					' | ' +
					mdCell(item.suggestion) +
					' |',
			);
		}
		push('');
		if (dead.length > limit) push('另有 ' + (dead.length - limit) + ' 条未列出（--top ' + limit + '）。', '');
	}

	push('## 3. 重复实现', '');
	push('> 启发式结果（归一化 + 6 行 shingle + 极大块合并），报告前必须人工复核。', '');
	push('### 重复代码块', '');
	const dupBlocks = (byCategory.get('duplicate-block') || []).slice().sort((a, b) => {
		const matchA = /([0-9]+) 行 × ([0-9]+) 处/.exec(a.title);
		const matchB = /([0-9]+) 行 × ([0-9]+) 处/.exec(b.title);
		const savedA = matchA ? Number(matchA[1]) * (Number(matchA[2]) - 1) : 0;
		const savedB = matchB ? Number(matchB[1]) * (Number(matchB[2]) - 1) : 0;
		return savedB - savedA || cmp(a.file, b.file);
	});
	if (dupBlocks.length === 0) {
		push('无（≥' + opts.minBlock + ' 行的归一化重复块未发现）。', '');
	} else {
		push('| 重复块 | 位置与行数 | 证据 | confidence |', '|---|---|---|---|');
		for (const item of dupBlocks.slice(0, limit)) {
			push(
				'| ' +
					mdCell(item.title.replace(/^重复代码块：/, '')) +
					' | ' +
					mdCell(item.file + ':' + item.line) +
					' | ' +
					mdCell(item.evidence) +
					' | ' +
					item.confidence +
					' |',
			);
		}
		push('');
		if (dupBlocks.length > limit) push('另有 ' + (dupBlocks.length - limit) + ' 条未列出（--top ' + limit + '）。', '');
	}
	push('### 同名导出', '');
	const dupNames = byCategory.get('duplicate-export-name') || [];
	if (dupNames.length === 0) {
		push('无（没有同名导出出现在 2 个以上文件）。', '');
	} else {
		push('| 导出名 | 位置 | 证据 | confidence |', '|---|---|---|---|');
		for (const item of dupNames.slice(0, limit)) {
			push(
				'| ' +
					mdCell(item.title.replace(/^同名导出：/, '')) +
					' | ' +
					mdCell(item.file + ':' + item.line) +
					' | ' +
					mdCell(item.evidence) +
					' | ' +
					item.confidence +
					' |',
			);
		}
		push('');
		if (dupNames.length > limit) push('另有 ' + (dupNames.length - limit) + ' 条未列出（--top ' + limit + '）。', '');
	}
	push('### 重复字面量', '');
	const magic = byCategory.get('magic-literal') || [];
	if (magic.length === 0) {
		push('无（未发现跨 ≥2 个文件、合计 ≥3 次的重复字面量；import 说明符与注释已排除，constants / config / schema / defaults 视为合法集中处）。', '');
	} else {
		push('| 字面量 | 位置 | 证据 |', '|---|---|---|');
		for (const item of magic.slice(0, limit)) {
			push(
				'| ' +
					mdCell(item.title.replace(/^重复字面量：/, '')) +
					' | ' +
					mdCell(item.file + ':' + item.line) +
					' | ' +
					mdCell(item.evidence) +
					' |',
			);
		}
		push('');
		if (magic.length > limit) push('另有 ' + (magic.length - limit) + ' 条未列出（--top ' + limit + '）。', '');
	}

	push('## 4. 结构漂移', '');
	push(
		'规则：src/ 下非 main.ts 的文件不得 import 组合根 src/main；src/shared/ 只能依赖 shared 内部与第三方包；src/ 下不出现 barrel（index.ts / index.tsx）；根目录只放插件运行必需文件、构建配置、说明文件与标准目录。',
		'',
	);
	const structural = findings.filter(
		(item) =>
			item.category === 'layer-violation' || item.category === 'barrel' || item.category === 'root-clutter',
	);
	if (structural.length === 0) {
		push('无（分层依赖、barrel、根目录条目均未发现违规）。', '');
	} else {
		push('| 类别 | 位置 | 证据 | 严重度 | confidence |', '|---|---|---|---|---|');
		for (const item of structural.slice(0, limit)) {
			push(
				'| ' +
					CATEGORY_LABEL[item.category] +
					' | ' +
					mdCell(item.file + ':' + item.line) +
					' | ' +
					mdCell(item.title + '；' + item.evidence) +
					' | ' +
					item.severity +
					' | ' +
					item.confidence +
					' |',
			);
		}
		push('');
		if (structural.length > limit) push('另有 ' + (structural.length - limit) + ' 条未列出（--top ' + limit + '）。', '');
	}

	push('## 5. 遗留标记', '');
	push('扫描代码与文档中的 TODO / FIXME / XXX / HACK（文档代码块与技能目录已排除）；只记录，不自动改。', '');
	const todos = byCategory.get('todo-marker') || [];
	if (todos.length === 0) {
		push('无（TODO / FIXME / XXX / HACK 均未命中）。', '');
	} else {
		push('| 文件 | 处数 | 类型 | 首处 |', '|---|---|---|---|');
		for (const item of todos.slice(0, limit)) {
			const countMatch = /([0-9]+) 处/.exec(item.title);
			const kindsMatch = /（([^（）]*)）/.exec(item.evidence);
			push(
				'| ' +
					mdCell(item.file) +
					' | ' +
					(countMatch ? countMatch[1] : '?') +
					' | ' +
					mdCell(kindsMatch ? kindsMatch[1] : '') +
					' | ' +
					item.line +
					' |',
			);
		}
		push('');
		if (todos.length > limit) push('另有 ' + (todos.length - limit) + ' 条未列出（--top ' + limit + '）。', '');
	}

	push('## 6. 文档漂移', '');
	push('### 相对链接断链', '');
	push(
		'检查 docs/ 顶层 Markdown、docs/ 下各 README.md 与根 README / AGENTS.md 的相对链接；http / 锚点 / mailto / docs/changes/ 历史提案已跳过。',
		'',
	);
	const broken = byCategory.get('doc-missing-file') || [];
	if (broken.length === 0) {
		push('无（文档相对链接目标均存在）。', '');
	} else {
		push('| 文件 | 行 | 链接目标 | 解析结果 | confidence |', '|---|---|---|---|---|');
		for (const item of broken.slice(0, limit)) {
			push(
				'| ' +
					mdCell(item.file) +
					' | ' +
					item.line +
					' | ' +
					mdCell(item.title.replace(/^断链：/, '')) +
					' | ' +
					mdCell(item.evidence) +
					' | ' +
					item.confidence +
					' |',
			);
		}
		push('');
		if (broken.length > limit) push('另有 ' + (broken.length - limit) + ' 条未列出（--top ' + limit + '）。', '');
	}
	push('### 结构文档缺登记', '');
	push(
		'结构文档取第一个存在的 docs/architecture.md 或 docs/development.md；比对 src/ 顶层目录名与顶层代码文件名（不含 src/main.ts）。',
		'',
	);
	const mapMissing = byCategory.get('doc-map-missing') || [];
	if (mapMissing.length === 0) {
		push('无（src 顶层目录与文件都能在结构文档中找到）。', '');
	} else {
		push('| 位置 | 证据 | confidence |', '|---|---|---|');
		for (const item of mapMissing.slice(0, limit)) {
			push('| ' + mdCell(item.file) + ' | ' + mdCell(item.evidence) + ' | ' + item.confidence + ' |');
		}
		push('');
		if (mapMissing.length > limit) push('另有 ' + (mapMissing.length - limit) + ' 条未列出（--top ' + limit + '）。', '');
	}

	push('## 7. 建议重构批次', '');
	const batches = [
		{
			title: '批次 1：文档同步',
			categories: ['doc-missing-file', 'doc-map-missing'],
			detail:
				'只改文档：修断链、把稳定目录 / 文件登记进结构文档（docs/architecture.md 或 docs/development.md），并同步 docs/README.md 索引（若存在）。',
			verify:
				'npm run build && npm run check（项目有 lint 时加 npm run lint）；node <技能目录>/scripts/audit.mjs --json（确认 doc-* 计数下降）；git diff --stat',
			risk: '零代码风险；不要顺手改代码或用户可见文案。',
		},
		{
			title: '批次 2：死码清理',
			categories: ['unused-export', 'dead-file', 'todo-marker'],
			detail:
				'删无调用方导出与死文件，清理过期遗留标记；仍有效的标记转 docs/roadmap.md（若本仓有需求账本）。',
			verify:
				'先 grep -rn "<符号>" src docs skills 确认无对外契约；npm run build && npm run check（有 lint 时加 npm run lint）；node <技能目录>/scripts/audit.mjs --json',
			risk: '外部契约（Obsidian 动态调用 / 命令 id / 数据文件 / 文档示例）可能在使用；删导出前必须逐项确认。',
		},
		{
			title: '批次 3：纯搬运拆分',
			categories: ['long-file', 'barrel', 'layer-violation', 'root-clutter'],
			detail: '只移动文件 / 改 import：超长文件拆分、去 barrel、修分层方向、清根目录杂项。',
			verify:
				'npm run build && npm run check（有 lint 时加 npm run lint）；无行为改动时对比构建前后 main.js 是否一致；node <技能目录>/scripts/audit.mjs --json',
			risk: '行为必须不变（文案 / 命令 id / 时序不改）；一次提交别既搬又改；main.js 由构建生成，禁止手改。',
		},
		{
			title: '批次 4：收敛重复',
			categories: ['duplicate-block', 'duplicate-export-name', 'magic-literal'],
			detail: '抽公共实现 / 统一常量出处。',
			verify:
				'npm run build && npm run check（有 lint 时加 npm run lint）；node <技能目录>/scripts/audit.mjs --json',
			risk: '重复块可能只是形似而语义不同；字面量可能是外部协议值，收敛前确认。',
		},
	];
	const batchCount = (batch) => findings.filter((item) => batch.categories.indexOf(item.category) >= 0).length;
	push('建议顺序：按批次 1 → 4 逐批执行、逐批确认、逐批提交；每批完成后重跑扫描器复查。', '');
	push('验收命令模板：grep -rn "<符号或命令 id>" src docs skills；wc -l src 下改动文件（拆分前后总行数只减不增）。', '');
	for (const batch of batches) {
		push('### ' + batch.title + '（' + batchCount(batch) + ' 条）', '');
		push('- 内容：' + batch.detail);
		push('- 验证命令：' + batch.verify);
		push('- 风险：' + batch.risk, '');
	}
	push('> 重构前必须让用户确认批次；行为改动按本仓 AGENTS.md 的流程先登记需求与提案（若本仓有该流程）。');
	push('> 本报告是机器扫描结果，人工复核后才能作为改动依据。');
	push('');

	return lines.join('\n');
}

function main() {
	const opts = parseArgs(process.argv.slice(2));
	if (opts.help) {
		process.stdout.write(USAGE + '\n');
		return;
	}
	const root = path.resolve(opts.root === null ? defaultRepoRoot() : opts.root);
	if (!existsSync(root) || !statSync(root).isDirectory()) {
		throw new UsageError('root 不是目录：' + root);
	}
	const now = new Date();
	const result = scanRepo(root, opts);
	const payload = {
		root,
		generatedAt: now.toISOString(),
		metrics: {
			codeFiles: result.ctx.codeFiles.length,
			codeLines: result.ctx.codeLines,
			findings: result.findings.length,
		},
		findings: result.findings,
	};
	const output = opts.json ? JSON.stringify(payload, null, 2) + '\n' : renderMarkdown(result.ctx, result.findings, opts, now);
	if (opts.out !== null) {
		const outPath = path.resolve(opts.out);
		try {
			writeFileSync(outPath, output, 'utf8');
		} catch (error) {
			throw new UsageError('写入 --out 失败：' + outPath + '（' + (error instanceof Error ? error.message : String(error)) + '）');
		}
		process.stdout.write('已写入 ' + outPath + '；findings ' + result.findings.length + ' 条\n');
		return;
	}
	process.stdout.write(output);
}

try {
	main();
} catch (error) {
	const message = error instanceof Error ? error.message : String(error);
	process.stderr.write('audit.mjs: ' + message + '\n');
	process.exitCode = 2;
}
