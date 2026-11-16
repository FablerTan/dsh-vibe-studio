/**
 * dsh-vibe-studio — 任务工作树 adapter + 合并 / 回收（host Controller 层，R-32 / 提案 0032 B 段）
 *
 * 分工：
 *  - 创建 / 恢复工作树只经宿主 `ctx.worktrees`（INV-1，不自己跑 `git worktree add`）；
 *  - 合并 / 预检 / 回收是 git 操作（宿主没有「合回源检出」的服务），只经 `ctx.subprocess`；
 *  - 本文件不碰任务库、不决定状态组：读任务事实 → 返回结果 → operations 写库。
 *
 * 安全门（全部满足才合并 / 回收）：
 *  - 源检出与任务工作树都干净；源检出没有进行中的 merge / rebase；
 *  - 任务不在运行（tracker 没有该任务的会话）；
 *  - 合并目标就是源检出当前分支（用户拍板：合并到源检出当前分支）；
 *  - 预检记录目标 / 任务 HEAD，真实合并前再读一次，目标被推进就拒绝（不做「过期合并」）；
 *  - 同一项目同时只允许一个 merge（进程内锁）；冲突一律 `git merge --abort`，不提交冲突。
 *
 * R-81（提案 0078）：合并成功后的集成收尾。只对**项目根带 `scripts/integrate.mjs`**（分支账本工具链）
 * 的项目生效：合并后在源检出跑一次 `node scripts/integrate.mjs`，只写工作区、不 `git commit`。
 * 缺脚本 / 缺 subprocess / 超时 / 非零退出都只返回结果，不改「已合并」的 git 事实（INV-3 / INV-5 例外）。
 * R-83（提案 0080）：配置 `integrateCommit`（默认开）为真时追加 `--commit`，集成通过闸门后提交集成产物，
 * 源检出回到干净，下一次合并不会被 SOURCE_DIRTY 挡住；关掉即回到「只写工作区」。
 */
import { stat } from 'node:fs/promises'
import { join } from 'node:path'
import { modelError } from '../../../kernel/errors.js'
import { createGitRunner } from '../../../kernel/git.js'
import { MERGE_STATUSES, WORKTREE_BRANCH_PREFIX } from '../model/task.js'

const DEFAULT_MERGE_MESSAGE_PREFIX = '合并任务'

/** 分支账本工具链的集成脚本（相对项目根；缺失即视为普通项目，不自动集成）。 */
export const INTEGRATE_SCRIPT = 'scripts/integrate.mjs'
/** 集成脚本超时：写索引 + 跑集成态闸门通常 1~3 秒，留足余量但不无限等。 */
const INTEGRATE_TIMEOUT_MS = 120000
/** 集成输出上限（只用来截尾行给人看，不整段回传）。 */
const INTEGRATE_OUTPUT_MAX_BYTES = 64 * 1024
/** 回执尾行上限：前端 / 活动时间线里一句话放得下。 */
const INTEGRATE_TAIL_MAX = 300

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null
}

function textOf(value) {
  return typeof value === 'string' ? value : ''
}

function trimOf(value) {
  return textOf(value).trim()
}

function linesOf(text) {
  return textOf(text).split('\n').map((line) => line.trim()).filter((line) => line !== '')
}

function failure(code, message) {
  return { ok: false, code, message }
}

function gitFailure(result, fallback) {
  const detail = trimOf(result?.stderr) || trimOf(result?.stdout)
  return failure('GIT_FAILED', detail === '' ? fallback : fallback + '：' + detail)
}

/** 集成回执：取输出最后一条非空行（成功取 stdout，失败优先 stderr），截到一句话长度。 */
function tailLineOf(text) {
  const lines = linesOf(text)
  if (lines.length === 0) return ''
  const last = lines[lines.length - 1]
  return last.length > INTEGRATE_TAIL_MAX ? last.slice(0, INTEGRATE_TAIL_MAX) : last
}

/**
 * @param {{ worktreesOf?: () => unknown, subprocess?: unknown, tracker?: any, now?: () => string, warn?: Function }} options
 */
export function createWorktreeService(options = {}) {
  const settings = asRecord(options) ?? {}
  const worktreesOf = settings.worktreesOf
  const git = createGitRunner({ subprocess: settings.subprocess })
  /** 集成脚本用的同一份 subprocess 服务（可选；缺了只是不自动集成）。 */
  const spawn = settings.subprocess !== null && typeof settings.subprocess === 'object' && typeof settings.subprocess.spawn === 'function'
    ? settings.subprocess.spawn.bind(settings.subprocess)
    : null
  const tracker = settings.tracker !== null && typeof settings.tracker === 'object' ? settings.tracker : null
  const warn = typeof settings.warn === 'function' ? settings.warn : () => {}
  const now = typeof settings.now === 'function' ? settings.now : () => new Date().toISOString()
  /** projectPath → 正在执行的 merge Promise（单项目串行）。 */
  const mergeLocks = new Map()
  /** projectPath → 是否有 scripts/integrate.mjs（只读探测一次并缓存；分支任务的工作树共用源检出）。 */
  const integratorCache = new Map()

  function worktrees() {
    if (typeof worktreesOf !== 'function') return undefined
    let service
    try {
      service = worktreesOf()
    } catch {
      return undefined
    }
    if (service === null || typeof service !== 'object') return undefined
    if (typeof service.create !== 'function') return undefined
    return service
  }

  /** 工作树服务是否可用（配置卡前置 / 派单降级都读这一处）。 */
  function available() {
    return worktrees() !== undefined
  }

  /**
   * 为已创建的任务会话建工作树。
   * @param {unknown} agent 会话 Agent
   * @param {string} taskId
   * @param {string} [baseBranch] 仅用于简报显示；创建锚点始终是 HEAD
   */
  async function createFor(agent, taskId, baseBranch) {
    const service = worktrees()
    if (service === undefined) return failure('WORKTREE_UNAVAILABLE', '宿主没有提供工作树服务；本次不创建工作树。')
    const id = trimOf(taskId)
    const short = id.startsWith('t_') ? id.slice(2, 10) : id.slice(0, 8)
    const name = WORKTREE_BRANCH_PREFIX + (short === '' ? 'task' : short)
    try {
      const created = await service.create(agent, { name, from: 'HEAD' })
      const record = asRecord(created) ?? {}
      const path = trimOf(record.path)
      const branch = trimOf(record.branch)
      const baseCommit = trimOf(record.baseCommit)
      const repositoryRoot = trimOf(record.repositoryRoot)
      if (path === '' || branch === '' || baseCommit === '' || repositoryRoot === '') {
        return failure('WORKTREE_CREATE_FAILED', '工作树服务返回的字段不完整；本次不投递简报。')
      }
      return {
        ok: true,
        worktree: { path, branch, baseCommit, repositoryRoot },
        baseBranch: trimOf(baseBranch),
      }
    } catch (error) {
      return failure('WORKTREE_CREATE_FAILED', '创建工作树失败：' + (error?.message ?? String(error)))
    }
  }

  /** 汇总任务工作树事实；缺字段 / 已回收 / 分支前缀不对都拒绝。 */
  function worktreeOf(task) {
    const record = asRecord(task) ?? {}
    const worktree = asRecord(record.worktree)
    if (worktree === null) return null
    const path = trimOf(worktree.path)
    const branch = trimOf(worktree.branch)
    const repositoryRoot = trimOf(worktree.repositoryRoot)
    if (path === '' || branch === '' || repositoryRoot === '') return null
    if (!branch.startsWith(WORKTREE_BRANCH_PREFIX)) return null
    if (trimOf(record.worktreeRemovedAt) !== '') return null
    return { path, branch, baseCommit: trimOf(worktree.baseCommit), repositoryRoot }
  }

  async function statusOf(directory) {
    const result = await git.run(['status', '--porcelain'], directory)
    if (result.available !== true) return failure('GIT_UNAVAILABLE', '宿主没有提供 subprocess 服务；无法检查 git 状态。')
    if (result.exitCode !== 0) return gitFailure(result, '读取 git 状态失败')
    return { ok: true, dirty: trimOf(result.stdout) !== '' }
  }

  async function headOf(directory) {
    const result = await git.run(['rev-parse', 'HEAD'], directory)
    if (result.available !== true) return failure('GIT_UNAVAILABLE', '宿主没有提供 subprocess 服务。')
    if (result.exitCode !== 0) return gitFailure(result, '读取 HEAD 失败')
    return { ok: true, commit: trimOf(result.stdout) }
  }

  async function branchOf(directory) {
    const result = await git.run(['rev-parse', '--abbrev-ref', 'HEAD'], directory)
    if (result.available !== true) return failure('GIT_UNAVAILABLE', '宿主没有提供 subprocess 服务。')
    if (result.exitCode !== 0) return gitFailure(result, '读取当前分支失败')
    return { ok: true, branch: trimOf(result.stdout) }
  }

  async function mergeInProgress(directory) {
    const result = await git.run(['rev-parse', '-q', '--verify', 'MERGE_HEAD'], directory)
    return result.available === true && result.exitCode === 0
  }

  /**
   * 项目是否带分支账本工具链（只读探测 `scripts/integrate.mjs`，按项目缓存一次）。
   * 简报纪律段与合并后集成共用这一个判据（不猜、不看仓库名）。
   * @param {unknown} projectPath
   */
  async function integratorAvailable(projectPath) {
    const directory = trimOf(projectPath)
    if (directory === '') return false
    if (integratorCache.has(directory)) return integratorCache.get(directory) === true
    let available = false
    try {
      const info = await stat(join(directory, INTEGRATE_SCRIPT))
      available = typeof info.isFile === 'function' ? info.isFile() === true : true
    } catch {
      available = false
    }
    integratorCache.set(directory, available)
    return available
  }

  /**
   * 合并成功后跑一次集成（R-81）：默认只写源检出工作区；`commit === true` 时连同集成产物一起提交（R-83）。
   * 有超时与输出上限；返回 `attempted=false` 表示该项目没有工具链 / 没有 subprocess（静默跳过，不算失败）。
   * @param {unknown} task
   * @param {{ commit?: boolean }} [options]
   */
  async function integrateAfterMerge(task, options) {
    const commit = options !== null && typeof options === 'object' && options.commit === true
    const project = trimOf(asRecord(task)?.projectPath)
    if (project === '') return { attempted: false, reason: 'project-missing' }
    if (await integratorAvailable(project) !== true) return { attempted: false, reason: 'script-missing' }
    if (spawn === null) return { attempted: false, reason: 'subprocess-unavailable' }
    const startedAt = Date.now()
    try {
      const handle = spawn({
        argv: commit ? ['node', INTEGRATE_SCRIPT, '--commit'] : ['node', INTEGRATE_SCRIPT],
        cwd: project,
        stdio: {
          stdin: 'ignore',
          stdout: { maxBytes: INTEGRATE_OUTPUT_MAX_BYTES },
          stderr: { maxBytes: INTEGRATE_OUTPUT_MAX_BYTES },
        },
        graceMs: INTEGRATE_TIMEOUT_MS,
      })
      const outcome = await handle.done
      const stdout = handle?.collected?.stdout?.readFrom(0)?.text ?? ''
      const stderr = handle?.collected?.stderr?.readFrom(0)?.text ?? ''
      const exitCode = outcome !== null && typeof outcome === 'object' && Number.isInteger(outcome.exitCode)
        ? outcome.exitCode
        : -1
      const ok = exitCode === 0
      return {
        attempted: true,
        ok,
        exitCode,
        tail: tailLineOf(ok ? stdout : (stderr === '' ? stdout : stderr)) || (ok ? '集成完成。' : '集成脚本退出码 ' + String(exitCode)),
        durationMs: Date.now() - startedAt,
      }
    } catch (error) {
      // 超时 / 起不来：只回执，不抛（合并的 git 事实已经成立）。
      return {
        attempted: true,
        ok: false,
        exitCode: -1,
        tail: '集成脚本执行失败：' + trimOf(error?.message ?? String(error)),
        durationMs: Date.now() - startedAt,
      }
    }
  }

  /** 只读预检：不写源检出、不写工作树。 */
  async function preflight(task) {
    const record = asRecord(task) ?? {}
    const worktree = worktreeOf(record)
    if (worktree === null) return failure('WORKTREE_REQUIRED', '任务没有可合并的工作树（或已回收）。')
    if (MERGE_STATUSES.includes(record.mergeStatus) && record.mergeStatus === 'merged') {
      return failure('MERGE_ALREADY_DONE', '该任务分支已经合并过；如需再合并请重新派单。')
    }
    if (tracker !== null && tracker.byTask(trimOf(record.id)) !== undefined) {
      return failure('TASK_STILL_RUNNING', '任务会话还在运行；等它结束并自行提交后再合并。')
    }
    if (git.available !== true) return failure('GIT_UNAVAILABLE', '宿主没有提供 subprocess 服务；无法执行 git 合并。')
    const project = trimOf(record.projectPath)
    if (project === '') return failure('TASK_PROJECT_REQUIRED', '任务没有关联项目目录。')
    if (await mergeInProgress(project)) return failure('MERGE_IN_PROGRESS', '源检出里已有进行中的合并；先处理完再试。')
    const projectStatus = await statusOf(project)
    if (projectStatus.ok !== true) return projectStatus
    if (projectStatus.dirty) return failure('SOURCE_DIRTY', '源检出有未提交 / 未跟踪改动；先提交或清理，再合并。')
    const checkoutStatus = await statusOf(worktree.path)
    if (checkoutStatus.ok !== true) return checkoutStatus
    if (checkoutStatus.dirty) return failure('WORKTREE_DIRTY', '任务工作树有未提交改动；让任务会话先提交，再合并。')
    const targetBranch = await branchOf(project)
    if (targetBranch.ok !== true) return targetBranch
    const targetHead = await headOf(project)
    if (targetHead.ok !== true) return targetHead
    const taskHead = await headOf(worktree.path)
    if (taskHead.ok !== true) return taskHead
    const alreadyMerged = await git.run(['merge-base', '--is-ancestor', taskHead.commit, targetHead.commit], project)
    if (alreadyMerged.available !== true) return failure('GIT_UNAVAILABLE', '宿主没有提供 subprocess 服务。')
    if (alreadyMerged.exitCode === 0) return failure('MERGE_ALREADY_DONE', '任务分支已经包含在源检出当前分支里；不需要再合并。')
    const branchExists = await git.run(['rev-parse', '--verify', 'refs/heads/' + worktree.branch], project)
    if (branchExists.available !== true) return failure('GIT_UNAVAILABLE', '宿主没有提供 subprocess 服务。')
    if (branchExists.exitCode !== 0) return failure('WORKTREE_BRANCH_MISSING', '任务分支已不存在；可能已被回收或删除。')
    const merged = await git.run(['merge-tree', '--write-tree', '--no-messages', '--name-only', targetHead.commit, taskHead.commit], project)
    if (merged.available !== true) return failure('GIT_UNAVAILABLE', '宿主没有提供 subprocess 服务。')
    if (merged.exitCode === 1) {
      const conflictFiles = linesOf(merged.stdout).slice(1)
      return {
        ok: false,
        code: 'MERGE_CONFLICT',
        message: '预检发现冲突；真实合并会回滚，不会写入冲突。',
        conflictFiles,
        targetBranch: targetBranch.branch,
        targetCommit: targetHead.commit,
        taskCommit: taskHead.commit,
      }
    }
    if (merged.exitCode !== 0) return gitFailure(merged, '冲突预检失败（git merge-tree）')
    return {
      ok: true,
      clean: true,
      targetBranch: targetBranch.branch,
      targetCommit: targetHead.commit,
      taskCommit: taskHead.commit,
    }
  }

  function withProjectLock(project, run) {
    const previous = mergeLocks.get(project) ?? Promise.resolve()
    const current = previous.then(run, run)
    const tail = current.then(() => {}, () => {})
    mergeLocks.set(project, tail)
    void tail.then(() => {
      if (mergeLocks.get(project) === tail) mergeLocks.delete(project)
    })
    return current
  }

  /**
   * 执行合并：用户点击后调用。冲突时 `--abort` 并返回冲突文件。
   * @param {any} task
   */
  async function merge(task) {
    const record = asRecord(task) ?? {}
    const project = trimOf(record.projectPath)
    if (project === '') return failure('TASK_PROJECT_REQUIRED', '任务没有关联项目目录。')
    return withProjectLock(project, async () => {
      const checked = await preflight(record)
      if (checked.ok !== true) return checked
      const worktree = worktreeOf(record)
      if (worktree === null) return failure('WORKTREE_REQUIRED', '任务没有可合并的工作树。')
      // 预检与真实合并之间目标分支可能被推进：合并前再确认一次。
      const currentHead = await headOf(project)
      if (currentHead.ok !== true) return currentHead
      if (currentHead.commit !== checked.targetCommit) {
        return failure('MERGE_TARGET_MOVED', '源检出在预检后被推进；请重新预检再合并。')
      }
      const message = DEFAULT_MERGE_MESSAGE_PREFIX + ' ' + trimOf(record.id) + '：' + trimOf(record.title)
      const merged = await git.run(['merge', '--no-ff', '-m', message, worktree.branch], project)
      if (merged.available !== true) return failure('GIT_UNAVAILABLE', '宿主没有提供 subprocess 服务。')
      if (merged.exitCode === 0) {
        const head = await headOf(project)
        if (head.ok !== true) return head
        return {
          ok: true,
          status: 'merged',
          commit: head.commit,
          mergedAt: now(),
          targetBranch: checked.targetBranch,
          targetCommit: checked.targetCommit,
          taskCommit: checked.taskCommit,
        }
      }
      const conflicts = await git.run(['diff', '--name-only', '--diff-filter=U'], project)
      const conflictFiles = conflicts.available === true && conflicts.exitCode === 0 ? linesOf(conflicts.stdout) : []
      const aborted = await git.run(['merge', '--abort'], project)
      if (aborted.available !== true || aborted.exitCode !== 0) {
        warn('worktree merge: abort failed; source checkout may still be merging')
      }
      return {
        ok: false,
        code: 'MERGE_CONFLICT',
        message: '合并冲突，已回滚源检出（未提交冲突）。',
        status: 'conflict',
        conflictFiles,
        targetBranch: checked.targetBranch,
        targetCommit: checked.targetCommit,
        taskCommit: checked.taskCommit,
      }
    })
  }

  /**
   * 回收工作树 + 分支（用户点击后）：只处理本插件创建、已合并、干净、无运行中会话的检出。
   * @param {any} task
   */
  async function reclaim(task) {
    const record = asRecord(task) ?? {}
    const worktree = worktreeOf(record)
    if (worktree === null) return failure('WORKTREE_REQUIRED', '任务没有可回收的工作树（或已回收）。')
    if (tracker !== null && tracker.byTask(trimOf(record.id)) !== undefined) {
      return failure('TASK_STILL_RUNNING', '任务会话还在运行；不能回收。')
    }
    const project = trimOf(record.projectPath)
    if (project === '') return failure('TASK_PROJECT_REQUIRED', '任务没有关联项目目录。')
    if (git.available !== true) return failure('GIT_UNAVAILABLE', '宿主没有提供 subprocess 服务。')
    const checkoutStatus = await statusOf(worktree.path)
    if (checkoutStatus.ok !== true) return checkoutStatus
    if (checkoutStatus.dirty) return failure('WORKTREE_DIRTY', '工作树有未提交改动；不能回收。')
    const target = await headOf(project)
    if (target.ok !== true) return target
    const ancestor = await git.run(['merge-base', '--is-ancestor', worktree.branch, target.commit], project)
    if (ancestor.available !== true) return failure('GIT_UNAVAILABLE', '宿主没有提供 subprocess 服务。')
    if (ancestor.exitCode !== 0) return failure('WORKTREE_NOT_MERGED', '任务分支还没有合并到当前分支；不能回收。')
    // 只删记录里的路径与分支，且路径必须落在记录的源仓根之下（不碰用户自己的工作树）。
    if (!worktree.path.startsWith(worktree.repositoryRoot + '/') && worktree.path !== worktree.repositoryRoot) {
      return failure('WORKTREE_UNSAFE_PATH', '工作树路径不在源仓根下；拒绝回收。')
    }
    const removed = await git.run(['worktree', 'remove', worktree.path], project)
    if (removed.available !== true) return failure('GIT_UNAVAILABLE', '宿主没有提供 subprocess 服务。')
    if (removed.exitCode !== 0) return gitFailure(removed, '删除工作树失败（可能有未推送 / 未合并内容）')
    const branchDeleted = await git.run(['branch', '-d', worktree.branch], project)
    if (branchDeleted.available !== true) return failure('GIT_UNAVAILABLE', '宿主没有提供 subprocess 服务。')
    if (branchDeleted.exitCode !== 0) {
      return failure('WORKTREE_PARTIAL', '工作树已删除，但分支删除失败；可手动检查：' + (trimOf(branchDeleted.stderr) || worktree.branch))
    }
    return { ok: true, removedAt: now(), path: worktree.path, branch: worktree.branch }
  }

  /**
   * 只读校验：任务分支是否已包含在源检出当前分支里（v0.65.1：复核会话自行合并后回写状态用）。
   * 不写源检出、不改工作树、不删分支；分支不存在 / 目标推进都按「未合并」处理，由调用方保持冲突态。
   * @param {any} task
   */
  async function mergedIntoSource(task) {
    const record = asRecord(task) ?? {}
    const worktree = worktreeOf(record)
    if (worktree === null) return failure('WORKTREE_REQUIRED', '任务没有可校验的工作树（或已回收）。')
    const project = trimOf(record.projectPath)
    if (project === '') return failure('TASK_PROJECT_REQUIRED', '任务没有关联项目目录。')
    if (git.available !== true) return failure('GIT_UNAVAILABLE', '宿主没有提供 subprocess 服务。')
    const target = await headOf(project)
    if (target.ok !== true) return target
    const ancestor = await git.run(['merge-base', '--is-ancestor', worktree.branch, target.commit], project)
    if (ancestor.available !== true) return failure('GIT_UNAVAILABLE', '宿主没有提供 subprocess 服务。')
    if (ancestor.exitCode === 0) return { ok: true, merged: true, commit: target.commit, branch: worktree.branch }
    if (ancestor.exitCode === 1) return { ok: true, merged: false, commit: target.commit, branch: worktree.branch }
    return gitFailure(ancestor, '校验任务分支是否已合入失败')
  }

  /** 源检出当前分支（只读；简报展示用，合并目标仍以合并时为准）。 */
  async function currentBranch(directory) {
    const result = await branchOf(directory)
    return result.ok === true ? result.branch : ''
  }

  /** 配置卡 / 派单共用的能力状态（不触发任何写盘）。 */
  function status() {
    return {
      available: available(),
      subprocess: git.available === true,
    }
  }

  return {
    available,
    status,
    currentBranch,
    createFor,
    preflight,
    merge,
    reclaim,
    worktreeOf,
    mergedIntoSource,
    integratorAvailable,
    integrateAfterMerge,
  }
}
