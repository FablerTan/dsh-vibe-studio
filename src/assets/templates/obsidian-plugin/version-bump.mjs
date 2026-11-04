#!/usr/bin/env node
/**
 * 版本号同步（npm version patch|minor|major 时自动执行，见 package.json 的 version script）
 *
 * 把新版本号写进 manifest.json，并把 { "<新版本>": "<minAppVersion>" } 追加到 versions.json。
 * 之后由 scripts/check.mjs 校验三处一致。
 */
import { readFileSync, writeFileSync } from 'node:fs';

const targetVersion = process.env.npm_package_version;
if (targetVersion === undefined || targetVersion.length === 0) {
	console.error('[version] 没有 npm_package_version，请用 npm version 调用（不要直接 node version-bump.mjs）');
	process.exit(1);
}

const manifest = JSON.parse(readFileSync('manifest.json', 'utf8'));
const { minAppVersion } = manifest;
manifest.version = targetVersion;
writeFileSync('manifest.json', JSON.stringify(manifest, null, '\t') + '\n');

const versions = JSON.parse(readFileSync('versions.json', 'utf8'));
versions[targetVersion] = minAppVersion;
writeFileSync('versions.json', JSON.stringify(versions, null, '\t') + '\n');

console.log('[version] manifest.json / versions.json 已同步到 ' + targetVersion + '（minAppVersion ' + minAppVersion + '）');
