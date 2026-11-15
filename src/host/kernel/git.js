/**
 * dsh-vibe-studio — 外部 git 命令适配（host kernel）
 *
 * 项目初始化（git init / hook）与任务工作树（合并 / 回收）共用这一份 subprocess 适配；
 * 只跑 argv，不拼 shell、不读全局 git 配置。缺 subprocess 时 available=false，调用方自行降级。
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

