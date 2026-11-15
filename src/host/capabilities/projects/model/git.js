/**
 * dsh-vibe-studio — git 步骤（host Model 层）
 *
 * 触发 git 的只有两件事：git init 与写 .git/hooks/pre-commit（D14）。
 * 外部命令一律经宿主 ctx.subprocess.spawn（不是 ctx.shell，那是沙箱 bash），
 * spec 形状照兄弟插件的真机实测用法：argv / cwd / stdio / graceMs / signal，
 * 输出在 handle.collected.stdout.readFrom(0).text。
 *
 * 缺 subprocess 服务时 available=false，引擎降级跳过 git 步骤
 * （任务仍 done，标 degraded），不把安装缺件变成创建失败。
 */
import { chmod, mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

/** 提交前闸门：优先 pnpm check，没有 pnpm 时退到 node --check（不静默放行）。 */
export const PRE_COMMIT_HOOK = [
  '#!/bin/sh',
  '# 由 dsh-vibe-studio 写入：提交前跑项目的检查闸门。',
  '# 想改检查内容就直接改这个文件；想临时跳过请用 git commit --no-verify 并说明原因。',
  'set -e',
  'if [ ! -f package.json ]; then',
  '  exit 0',
  'fi',
  'if command -v pnpm >/dev/null 2>&1; then',
  '  exec pnpm check',
  'fi',
  'if [ -f src/index.js ]; then',
  '  exec node --check src/index.js',
  'fi',
  'exit 0',
  '',
].join('\n')

/**
 * @param {{ subprocess?: { spawn?: (spec: unknown) => any } }} [options]
 */
export { createGitRunner } from '../../../kernel/git.js'

/**
 * 写提交前 hook（独占写入，零覆盖；已存在由调用方先判定）。
 * @param {string} target 项目目录
 */
export async function installPreCommitHook(target) {
  const hookPath = join(target, '.git', 'hooks', 'pre-commit')
  await mkdir(dirname(hookPath), { recursive: true })
  await writeFile(hookPath, PRE_COMMIT_HOOK, { flag: 'wx', encoding: 'utf8' })
  await chmod(hookPath, 0o755)
  return hookPath
}
