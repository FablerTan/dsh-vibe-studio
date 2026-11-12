#!/usr/bin/env node
/**
 * 技能接入同步（npm run skills:link）
 *
 * 约定：
 *   - skills/<name> 是**真实技能目录**（由 dsh-vibe-studio 创建 / 纳管时拷入；也允许手工放真实目录）；
 *     DSH 的发现目录 .dsh/skills/<name> 只放指向 ../../skills/<name> 的相对符号链接。
 *   - DSH 的发现目录 .dsh/skills/<name> 只放指向 ../../skills/<name> 的相对符号链接。
 *
 * 增删技能后跑一次本脚本：
 *   - skills/ 下新增 → .dsh/skills 补链接；
 *   - 链接目标不一致 → 重建；
 *   - skills/ 下已没有 → 删掉悬空链接；
 *   - 发现悬空 / 不合法条目 → 打印出来，交给用户处理（不擅自删真实目录）。
 *
 * Windows 无符号链接权限时不猜测，原样跳过并提示。
 */
import { existsSync, lstatSync, mkdirSync, readdirSync, readlinkSync, rmSync, statSync, symlinkSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const skillsDir = path.join(root, 'skills');
const linkDir = path.join(root, '.dsh', 'skills');
const expectedTarget = (name) => path.posix.join('..', '..', 'skills', name);

if (!existsSync(skillsDir)) {
	console.log('[skills:link] 没有 skills/ 目录，跳过');
	process.exit(0);
}

mkdirSync(linkDir, { recursive: true });

/** skills/<name> 指向的目录里有没有 SKILL.md（真实目录与符号链接都解析）。 */
function isSkillEntry(full) {
	try {
		if (!statSync(full).isDirectory()) return false;
	} catch {
		return false; // 悬空链接
	}
	return existsSync(path.join(full, 'SKILL.md'));
}

const names = [];
const broken = [];
for (const entry of readdirSync(skillsDir, { withFileTypes: true })) {
	const full = path.join(skillsDir, entry.name);
	if (isSkillEntry(full)) names.push(entry.name);
	else if (entry.isSymbolicLink()) broken.push(entry.name);
}

let created = 0;
let kept = 0;
let skipped = 0;
const removed = [];

for (const name of names.sort()) {
	const entry = path.join(linkDir, name);
	const target = expectedTarget(name);
	let exists = true;
	try {
		lstatSync(entry);
	} catch {
		exists = false;
	}

	if (exists) {
		if (!lstatSync(entry).isSymbolicLink()) {
			console.warn('[skills:link] ' + name + '：.dsh/skills 下是真实目录（非链接），保留不动');
			skipped += 1;
			continue;
		}
		if (readlinkSync(entry) === target) {
			kept += 1;
			continue;
		}
		rmSync(entry);
	}

	try {
		symlinkSync(target, entry, 'dir');
		created += 1;
	} catch (error) {
		console.warn('[skills:link] ' + name + '：创建符号链接失败（' + error.message + '），可改用手动复制');
		skipped += 1;
	}
}

const wanted = new Set(names);
for (const entry of readdirSync(linkDir, { withFileTypes: true })) {
	if (wanted.has(entry.name)) continue;
	const full = path.join(linkDir, entry.name);
	if (existsSync(full)) {
		console.warn('[skills:link] ' + entry.name + '：skills/ 下已没有该技能，但 .dsh/skills 下是真实目录，保留不动');
		skipped += 1;
		continue;
	}
	rmSync(full);
	removed.push(entry.name);
}

console.log(
	'[skills:link] 就绪：新增 ' +
		created +
		' · 已存在 ' +
		kept +
		' · 清理 ' +
		removed.length +
		(removed.length > 0 ? '（' + removed.join(', ') + '）' : '') +
		' · 跳过 ' +
		skipped,
);

if (broken.length > 0) {
	console.warn(
		'[skills:link] ! 以下 skills/ 条目是悬空链接（目标不存在）：' +
			broken.join(', ') +
			' —— 重新链到真实技能目录，或重新选择技能补齐副本',
	);
	process.exitCode = 1;
}
