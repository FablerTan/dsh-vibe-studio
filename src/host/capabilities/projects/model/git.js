/**
 * dsh-vibe-studio — git 步骤（host Model 层）
 *
 * 触发 git 的只有三件事：git init 与写 `.git/hooks/{pre-commit,post-commit}`（D14 / R-89 / R-109）。
 * 钩子正文**只有一份**：模板资产 `templates/dsh-plugin/scripts/githooks/*`——纳管 / 创建时按资产原样
 * 装进 `.git/hooks/`（不入库），项目里那份副本用模板自带的 `pnpm hooks:install` 重新同步。
 *
 * 外部命令一律经宿主 ctx.subprocess.spawn（不是 ctx.shell，那是沙箱 bash），
 * spec 形状照兄弟插件的真机实测用法：argv / cwd / stdio / graceMs / signal，
 * 输出在 handle.collected.stdout.readFrom(0).text。
 *
 * 缺 subprocess 服务时 available=false，引擎降级跳过 git 步骤
 * （任务仍 done，标 degraded），不把安装缺件变成创建失败。
 */
import { chmod, mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { assetsRootOf } from '../../../kernel/paths.js'

/** 钩子正文在资产根下的相对路径（唯一事实源）。 */
export const PRE_COMMIT_HOOK_ASSET = 'templates/dsh-plugin/scripts/githooks/pre-commit'

/** 提交后钩子（R-109 / 提案 0107）：提交落地后清掉「待回写技能」标记。 */
export const POST_COMMIT_HOOK_ASSET = 'templates/dsh-plugin/scripts/githooks/post-commit'

/**
 * @param {{ subprocess?: { spawn?: (spec: unknown) => any } }} [options]
 */
export { createGitRunner } from '../../../kernel/git.js'

/** 读钩子模板正文（模板资产缺失时抛错，由 apply 计入降级诊断，不静默放行）。 */
export async function preCommitHookText() {
  return readFile(join(assetsRootOf(), PRE_COMMIT_HOOK_ASSET), 'utf8')
}

/** 读提交后钩子正文（同上：缺资产抛错，由调用方计入降级）。 */
export async function postCommitHookText() {
  return readFile(join(assetsRootOf(), POST_COMMIT_HOOK_ASSET), 'utf8')
}

/** 写一个钩子（独占写入 `wx`，零覆盖；已存在由调用方先判定）。 */
async function installHook(target, name, text) {
  const hookPath = join(target, '.git', 'hooks', name)
  await mkdir(dirname(hookPath), { recursive: true })
  await writeFile(hookPath, text, { flag: 'wx', encoding: 'utf8' })
  await chmod(hookPath, 0o755)
  return hookPath
}

/**
 * 写提交前 hook（独占写入，零覆盖；已存在由调用方先判定）。
 * @param {string} target 项目目录
 */
export async function installPreCommitHook(target) {
  return installHook(target, 'pre-commit', await preCommitHookText())
}

/**
 * 写提交后 hook（独占写入，零覆盖；已存在由调用方先判定）。
 * @param {string} target 项目目录
 */
export async function installPostCommitHook(target) {
  return installHook(target, 'post-commit', await postCommitHookText())
}
