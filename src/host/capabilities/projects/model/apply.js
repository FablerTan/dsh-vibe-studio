/**
 * dsh-vibe-studio — 执行计划（host Model 层）
 *
 * 严格按计划落盘：只写计划里 action=write 的文件（独占写入，EEXIST 即跳过并记警告），
 * 跳过项一律不动（零覆盖）。每写一项前检查 AbortSignal —— 取消后不再产生新文件。
 * 幂等：同一份计划重复执行，第二次全部命中"已存在"，changed 为 0。
 *
 * 副作用边界：只在 plan.target 之内写；git 只做 init 与 hook（D14）；不碰父目录。
 */
import { mkdir, symlink, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { modelError } from '../../../kernel/errors.js'
import { installPreCommitHook } from './git.js'
import { writeManifest, writeManifestForce } from './manifest.js'

function cancelled() {
  return modelError('CANCELLED', '任务已取消。')
}

function firstLine(text) {
  const line = String(text ?? '').split('\n').map((part) => part.trim()).find((part) => part !== '')
  return line === undefined ? '未知原因' : line
}

/**
 * 执行计划。
 * @param {{
 *   plan: Record<string, any>,
 *   contents: Map<string, string>,
 *   log?: (line: string) => void,
 *   signal?: AbortSignal,
 *   git?: { available: boolean, run: (argv: string[], cwd: string, signal?: AbortSignal) => Promise<any> },
 * }} options
 */
export async function applyPlan(options) {
  const plan = options.plan
  const contents = options.contents
  const log = typeof options.log === 'function' ? options.log : () => {}
  const signal = options.signal
  const git = options.git
  const target = plan.target
  const warnings = Array.isArray(plan.warnings) ? [...plan.warnings] : []
  // 诊断（R-11 失败交接用）：git 等外部步骤的原始 stderr / 退出码，供会话定位；
  // 调用方传入同一个数组，即使后续抛错（任务失败）也能拿到已发生的诊断。
  const diagnostics = Array.isArray(options.diagnostics) ? options.diagnostics : []
  let changed = 0
  let skipped = 0
  let degraded = false

  if (signal?.aborted === true) throw cancelled()
  // 目标可能已存在（纳管 / 二次执行）：recursive 让「已存在」不再是错误。
  await mkdir(target, { recursive: true })

  for (const entry of plan.files) {
    if (signal?.aborted === true) throw cancelled()
    if (entry.action === 'skip') {
      skipped += 1
      log('跳过 ' + entry.rel + '（' + (entry.reason ?? '已存在') + '）')
      continue
    }
    const text = contents.get(entry.rel)
    if (typeof text !== 'string') {
      skipped += 1
      warnings.push(entry.rel + ' 缺少模板内容，已跳过')
      continue
    }
    const path = join(target, entry.rel)
    await mkdir(dirname(path), { recursive: true })
    try {
      await writeFile(path, text, { flag: 'wx', encoding: 'utf8' })
      changed += 1
      log('写入 ' + entry.rel)
    } catch (error) {
      if (error !== null && typeof error === 'object' && error.code === 'EEXIST') {
        skipped += 1
        warnings.push(entry.rel + ' 已存在，未覆盖')
        log('跳过 ' + entry.rel + '（已存在，未覆盖）')
        continue
      }
      throw error
    }
  }

  // —— 技能发现链接（相对符号链接；建链失败降级为 warning，不阻断任务）——
  for (const link of Array.isArray(plan.links) ? plan.links : []) {
    if (signal?.aborted === true) throw cancelled()
    if (link.action === 'skip') {
      skipped += 1
      log('跳过链接 ' + link.rel + '（已存在）')
      continue
    }
    const path = join(target, link.rel)
    await mkdir(dirname(path), { recursive: true })
    try {
      await symlink(link.target, path, 'dir')
      changed += 1
      log('创建链接 ' + link.rel + ' -> ' + link.target)
    } catch (error) {
      if (error !== null && typeof error === 'object' && error.code === 'EEXIST') {
        skipped += 1
        warnings.push(link.rel + ' 已存在，未覆盖链接')
        continue
      }
      degraded = true
      warnings.push('创建技能链接失败：' + link.rel + '（' + firstLine(error?.message) + '）；可运行项目内 npm run skills:link 重试')
      log('创建技能链接失败：' + link.rel)
    }
  }

  if (plan.manifest.action === 'write') {
    if (signal?.aborted === true) throw cancelled()
    try {
      await writeManifest(target, plan.manifest.value)
      changed += 1
      log('写入 ' + plan.manifest.filename)
    } catch (error) {
      if (error !== null && typeof error === 'object' && error.code === 'EEXIST') {
        skipped += 1
        warnings.push(plan.manifest.filename + ' 已存在，未覆盖')
      } else {
        throw error
      }
    }
  } else if (plan.manifest.action === 'update') {
    // 只在用户显式勾选「合并 skills」时出现（D19）；模板文件仍零覆盖。
    if (signal?.aborted === true) throw cancelled()
    await writeManifestForce(target, plan.manifest.value)
    changed += 1
    log('更新 ' + plan.manifest.filename + '（合并 skills）')
  } else {
    skipped += 1
    log('跳过 ' + plan.manifest.filename + '（已存在，零覆盖）')
  }

  let initialized = false
  let hookWritten = false
  if (plan.git.enabled) {
    if (git === undefined || git.available !== true) {
      degraded = true
      warnings.push('未注入 subprocess 服务，已跳过 git 步骤（仓库与 hook 需手动补）。')
      diagnostics.push({ step: 'git-init', message: 'subprocess 服务不可用' })
      log('跳过 git（subprocess 服务不可用）')
    } else {
      if (plan.git.init) {
        if (signal?.aborted === true) throw cancelled()
        const result = await git.run(['init', '-b', 'main'], target, signal)
        if (result.available === false) {
          degraded = true
          warnings.push('git 不可用，已跳过仓库初始化。')
          diagnostics.push({ step: 'git-init', message: 'git 不可用' })
          log('跳过 git init（git 不可用）')
        } else if (result.exitCode !== 0) {
          degraded = true
          warnings.push('git init 失败：' + firstLine(result.stderr))
          diagnostics.push({ step: 'git-init', exitCode: result.exitCode, stderr: result.stderr })
          log('git init 失败：' + firstLine(result.stderr))
        } else {
          initialized = true
          log('git init 完成（分支 main）')
        }
      } else if (plan.git.hook) {
        initialized = true
      }
      if (plan.git.hook && (initialized || !plan.git.init)) {
        if (signal?.aborted === true) throw cancelled()
        try {
          await installPreCommitHook(target)
          hookWritten = true
          log('写入 .git/hooks/pre-commit')
        } catch (error) {
          if (error !== null && typeof error === 'object' && error.code === 'EEXIST') {
            warnings.push('.git/hooks/pre-commit 已存在，未覆盖')
            log('跳过 .git/hooks/pre-commit（已存在，未覆盖）')
          } else {
            degraded = true
            warnings.push('写入提交前 hook 失败：' + firstLine(error?.message))
            diagnostics.push({ step: 'git-hook', message: firstLine(error?.message) })
            log('写入提交前 hook 失败')
          }
        }
      }
    }
  }

  for (const warning of warnings) log('警告：' + warning)
  return { changed, skipped, warnings, degraded, diagnostics, git: { available: git?.available === true, initialized, hookWritten } }
}
