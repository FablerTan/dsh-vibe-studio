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
export function createGitRunner(options = {}) {
  const subprocess = options.subprocess
  const spawn = subprocess !== null && typeof subprocess === 'object' && typeof subprocess.spawn === 'function'
    ? subprocess.spawn.bind(subprocess)
    : null

  /**
   * 跑一条 git 命令（不抛：失败通过 exitCode / stderr 表达）。
   * @param {string[]} argv 不含 git 前缀
   * @param {string} cwd 宿主 spec 必填
   * @param {AbortSignal} [signal]
   */
  async function run(argv, cwd, signal) {
    if (spawn === null) {
      return { available: false, exitCode: null, stdout: '', stderr: 'subprocess 服务不可用' }
    }
    try {
      const handle = spawn({
        argv: ['git', ...argv],
        cwd,
        stdio: {
          stdin: 'ignore',
          stdout: { maxBytes: 256 * 1024 },
          stderr: { maxBytes: 256 * 1024 },
        },
        graceMs: 30000,
        ...(signal === undefined ? {} : { signal }),
      })
      const outcome = await handle.done
      const stdout = handle?.collected?.stdout?.readFrom(0)?.text ?? ''
      const stderr = handle?.collected?.stderr?.readFrom(0)?.text ?? ''
      const exitCode = outcome !== null && typeof outcome === 'object' && Number.isInteger(outcome.exitCode)
        ? outcome.exitCode
        : -1
      return { available: true, exitCode, stdout, stderr }
    } catch (error) {
      return { available: true, exitCode: -1, stdout: '', stderr: String(error?.message ?? error) }
    }
  }

  return { available: spawn !== null, run }
}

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
