/**
 * dsh-vibe-studio — 同步的读写操作（host sync Controller 层，R-115 / INV-7）
 *
 * 页面（client）与探针共用这一层：状态 / 保存远端配置 / 测试连接 / 只看差异 / 执行推送拉取 / job 进度。
 * 业务语义只在这里：读哪份配置、基线怎么对齐、哪些项允许执行——视图与 handler 都不重复判断。
 *
 * 关键口径：
 *  - **计划只读**：`plan()` 只发 PROPFIND，不写本地、不建远端目录；
 *  - **执行=用户点击**：`apply()` 先重算一次差异，`planDigest` 对不上就整批 `SYNC_STALE`（INV-5）；
 *  - **基线对齐**：远端地址变了基线整体作废；基线里的 `url` 与当前远端不同就不参与比较；
 *  - **最后一次结果**只写本机 `last.v1.json`（可重建），不参与同步。
 */
import { join } from 'node:path'
import { modelError } from '../../../kernel/errors.js'
import { sha256Of } from '../../../kernel/hash-file.js'
import { readJsonFile, writeJsonFile } from '../../../kernel/json-file.js'
import { runApply } from '../model/apply.js'
import { baselineMatches, readBaseline, writeBaseline } from '../model/baseline.js'
import { scanLocalTree, SYNC_MAX_FILE_BYTES } from '../model/local-tree.js'
import { buildPlan } from '../model/plan.js'
import {
  basicAuthOf,
  clearRemote,
  publicRemoteOf,
  readRemote,
  writeRemote,
} from '../model/remote-config.js'
import { assertSafeRel, createWebdavClient, defaultWebdavRequest } from '../model/webdav.js'

/** 一次选择里最多允许的条目数（防止误传巨大数组把 job 卡死）。 */
const MAX_SELECTION_ITEMS = 20000

function asString(value) {
  return typeof value === 'string' ? value : ''
}

function asArray(value) {
  return Array.isArray(value) ? value : []
}

/** 本地 + 远端清单 → 计划摘要（执行前用它发现「差异已经变了」）。 */
export function planDigestOf(localFiles, remoteFiles) {
  const local = [...(localFiles instanceof Map ? localFiles : new Map()).entries()]
    .map(([rel, entry]) => rel + '\u0000' + asString(entry?.sha256) + '\u0000' + String(entry?.size ?? 0))
    .sort((left, right) => left.localeCompare(right))
  const remote = [...(remoteFiles instanceof Map ? remoteFiles : new Map()).entries()]
    .map(([rel, entry]) => rel + '\u0000' + asString(entry?.etag) + '\u0000' + String(entry?.size ?? 0))
    .sort((left, right) => left.localeCompare(right))
  return sha256Of(local.join('\n') + '\n--\n' + remote.join('\n'))
}

/**
 * @param {{
 *   syncRootOf: () => string,
 *   contentRootOf: () => string,
 *   enabledOf?: () => boolean,
 *   jobs: any,
 *   webdavRequest?: (input: any) => Promise<any>,
 *   digestOf?: (path: string) => Promise<{ sha256: string, size: number }>,
 *   now?: () => number,
 *   warn?: (message: string, error?: unknown) => void,
 * }} deps
 */
export function createOperations(deps) {
  const record = deps !== null && typeof deps === 'object' ? deps : {}
  const syncRootOf = typeof record.syncRootOf === 'function' ? record.syncRootOf : () => {
    throw new Error('sync capability 需要 syncRootOf')
  }
  const contentRootOf = typeof record.contentRootOf === 'function' ? record.contentRootOf : () => ''
  const enabledOf = typeof record.enabledOf === 'function' ? record.enabledOf : () => false
  const jobs = record.jobs
  const request = typeof record.webdavRequest === 'function' ? record.webdavRequest : defaultWebdavRequest
  const digestOfLocal = typeof record.digestOf === 'function' ? record.digestOf : undefined
  const now = typeof record.now === 'function' ? record.now : () => Date.now()

  const fileOf = (name) => join(syncRootOf(), name)
  const remoteFileOf = () => fileOf('remote.v1.json')
  const baselineFileOf = () => fileOf('baseline.v1.json')
  const lastRunFileOf = () => fileOf('last.v1.json')
  const backupsRootOf = () => fileOf('backups')

  function assertEnabled() {
    if (enabledOf() !== true) {
      throw modelError('SYNC_DISABLED', '同步已关闭：先在「插件」页打开 dsh-vibe-studio 的 syncEnabled。')
    }
  }

  async function requireRemote() {
    const { remote, error } = await readRemote({ file: remoteFileOf() })
    if (error !== null) throw modelError('SYNC_REMOTE_NOT_CONFIGURED', error.message)
    if (remote.url === '') throw modelError('SYNC_REMOTE_NOT_CONFIGURED', '还没有配置远端 WebDAV 集合地址。')
    if (remote.secret === '') throw modelError('SYNC_REMOTE_NOT_CONFIGURED', '还没有填写远端密码（建议用 NAS 的应用专用密码）。')
    return remote
  }

  function clientOf(remote) {
    return createWebdavClient({ url: remote.url, auth: basicAuthOf(remote), request })
  }

  async function remoteStateOf() {
    const { remote, error } = await readRemote({ file: remoteFileOf() })
    return { remote, error }
  }

  async function lastRunOf() {
    const { value } = await readJsonFile(lastRunFileOf(), { format: 'vibe-sync-last/v1' })
    return value
  }

  /** 读面：开关 + 远端（不含凭据）+ 基线事实 + 上次结果。 */
  async function state() {
    const { remote, error } = await remoteStateOf()
    const publicRemote = publicRemoteOf(remote)
    const enabled = enabledOf() === true
    const baselineRead = await readBaseline({ file: baselineFileOf() })
    const aligned = baselineMatches(baselineRead.baseline, publicRemote.url)
    const lastRun = await lastRunOf()
    return {
      format: 'vibe-sync-state/v1',
      enabled,
      remote: {
        ...publicRemote,
        configured: publicRemote.url !== '' && publicRemote.hasSecret,
        fallback: error === null ? '' : error.message,
      },
      baseline: {
        files: aligned ? baselineRead.baseline.files.size : 0,
        syncedAt: aligned ? baselineRead.baseline.syncedAt : '',
        stale: baselineRead.baseline.files.size > 0 && !aligned,
      },
      lastRun: {
        syncedAt: asString(lastRun.syncedAt),
        counts: lastRun.counts !== null && typeof lastRun.counts === 'object' ? lastRun.counts : null,
        failed: Array.isArray(lastRun.failed) ? lastRun.failed.length : 0,
      },
      backupsRoot: backupsRootOf(),
    }
  }

  /** 保存远端配置；地址变了 → 基线整体作废（不同集合不能拿来比）。 */
  async function remoteSave(input) {
    assertEnabled()
    const before = await remoteStateOf()
    const saved = await writeRemote({ file: remoteFileOf(), input, now: () => new Date(now()) })
    const urlChanged = asString(before.remote.url) !== saved.remote.url
    if (urlChanged) {
      await writeBaseline({ file: baselineFileOf(), url: saved.remote.url, syncedAt: '', files: new Map() })
    }
    return {
      remote: { ...saved.publicRemote, configured: saved.remote.url !== '' && saved.remote.secret !== '' },
      baselineReset: urlChanged,
    }
  }

  /** 清空远端配置（含凭据），基线一并作废。 */
  async function remoteClear() {
    assertEnabled()
    await clearRemote({ file: remoteFileOf() })
    await writeBaseline({ file: baselineFileOf(), url: '', syncedAt: '', files: new Map() })
    return { cleared: true }
  }

  /** 测试连接：只 PROPFIND Depth 0，不写盘、不建目录。 */
  async function connect() {
    assertEnabled()
    const remote = await requireRemote()
    const client = clientOf(remote)
    const meta = await client.stat('')
    return {
      format: 'vibe-sync-connect/v1',
      url: remote.url,
      reachable: true,
      exists: meta.exists === true,
      checkedAt: new Date(now()).toISOString(),
    }
  }

  /** 内部：一次完整的只读比较（返回计划 + 后续执行要用的原始清单）。 */
  async function computePlan() {
    const remote = await requireRemote()
    const client = clientOf(remote)
    const root = asString(contentRootOf())
    if (root === '') throw modelError('SYNC_LOCAL_ERROR', '读不到内容资源根：检查 DSH_HOME 与 assetsRoot 配置。')
    const local = await scanLocalTree({ root, digestOf: digestOfLocal })
    const remoteTree = await client.listTree()
    const baselineRead = await readBaseline({ file: baselineFileOf() })
    const aligned = baselineMatches(baselineRead.baseline, remote.url)
    const baseline = aligned ? baselineRead.baseline.files : new Map()
    const ignored = new Set(local.skipped.map((item) => item.rel))
    const groups = buildPlan({ local: local.files, remote: remoteTree.files, baseline, ignored })
    const digest = planDigestOf(local.files, remoteTree.files)
    // 集合根不存在时提前说清楚：这一步只读，真正的创建发生在执行（apply）里。
    const notes = Array.isArray(groups.notes) ? groups.notes.slice() : []
    if (remoteTree.exists !== true) {
      notes.unshift('远端集合还不存在：首次推送会先尝试创建它；NAS 的共享根通常不允许在 WebDAV 里新建目录，先在 NAS 上建好再推。')
    }
    const plan = {
      format: 'vibe-sync-plan/v1',
      remote: {
        url: remote.url,
        username: remote.username,
        exists: remoteTree.exists === true,
        reachable: true,
      },
      baseline: {
        files: baseline.size,
        syncedAt: aligned ? baselineRead.baseline.syncedAt : '',
        stale: baselineRead.baseline.files.size > 0 && !aligned,
      },
      local: { files: local.files.size, bytes: local.bytes, dirs: local.dirs },
      groups: {
        push: groups.push,
        pull: groups.pull,
        removeRemote: groups.removeRemote,
        removeLocal: groups.removeLocal,
        conflicts: groups.conflicts,
        identical: groups.identical,
      },
      summary: groups.summary,
      notes,
      skipped: local.skipped,
      baselineError: baselineRead.error === null ? '' : baselineRead.error.message,
      planDigest: digest,
      checkedAt: new Date(now()).toISOString(),
    }
    return { plan, client, remote, remoteTree, baseline, local }
  }

  /** 只读差异（不做任何写盘 / 建目录）。 */
  async function plan() {
    assertEnabled()
    const { plan: result } = await computePlan()
    return result
  }

  /** 选择信封归一化：字符串数组 + 冲突二选一，最多 MAX_SELECTION_ITEMS 条。 */
  function selectionOf(input) {
    const record = input !== null && typeof input === 'object' ? input : {}
    const listOf = (name) => {
      const value = asArray(record[name])
      if (value.length > MAX_SELECTION_ITEMS) throw modelError('SYNC_INVALID', '一次提交的条目过多。')
      return value.map((item) => assertSafeRel(item))
    }
    const conflicts = asArray(record.conflicts).map((item) => {
      const entry = item !== null && typeof item === 'object' ? item : {}
      const rel = assertSafeRel(entry.rel)
      if (entry.choose !== 'local' && entry.choose !== 'remote') {
        throw modelError('SYNC_CONFLICT', '冲突项必须选「用本地」或「用远端」：' + rel + '。')
      }
      return { rel, choose: entry.choose }
    })
    if (conflicts.length > MAX_SELECTION_ITEMS) throw modelError('SYNC_INVALID', '一次提交的条目过多。')
    return {
      push: listOf('push'),
      pull: listOf('pull'),
      removeRemote: listOf('removeRemote'),
      removeLocal: listOf('removeLocal'),
      conflicts,
    }
  }

  /**
   * 执行：重算差异 → 校验摘要 → 起 job。
   * @param {Record<string, unknown>} input `{ planDigest, push[], pull[], removeRemote[], removeLocal[], conflicts[] }`
   */
  async function apply(input) {
    assertEnabled()
    const selection = selectionOf(input)
    const total = selection.push.length + selection.pull.length + selection.removeRemote.length
      + selection.removeLocal.length + selection.conflicts.length
    if (total === 0) throw modelError('SYNC_INVALID', '没有选中任何项：先勾选要推送 / 拉取的文件。')
    const fresh = await computePlan()
    const expected = asString(input?.planDigest)
    if (expected !== '' && expected !== fresh.plan.planDigest) {
      throw modelError('SYNC_STALE', '差异在你确认之后变了：重新读取差异后再选一次。')
    }
    const jobId = jobs.start({
      kind: 'sync',
      action: 'apply',
      run: async ({ log, signal }) => {
        // 先给一行日志：任务一起来界面就有反馈，不必等第一个文件搬完。
        log('开始执行：推送 ' + selection.push.length + ' · 拉取 ' + selection.pull.length
          + ' · 远端删除 ' + selection.removeRemote.length + ' · 本地删除 ' + selection.removeLocal.length
          + (selection.conflicts.length > 0 ? ' · 冲突 ' + selection.conflicts.length : ''))
        // 会写远端时先保证集合根存在：建不了就整批中止（否则每个文件都会 409，白跑一趟）。
        const writesRemote = selection.push.length > 0 || selection.removeRemote.length > 0
          || selection.conflicts.some((item) => item.choose === 'local')
        if (writesRemote && fresh.remoteTree.exists !== true) {
          const made = await fresh.client.ensureRoot()
          log(made.created === true ? '已创建远端集合：' + fresh.remote.url : '远端集合已存在')
        }
        let outcome
        try {
          outcome = await runApply({
            client: fresh.client,
            root: asString(contentRootOf()),
            // runApply 只认「组名 → 条目数组」的扁平计划（groups 是 host 读面的嵌套形状）。
            plan: { ...fresh.plan.groups, planDigest: fresh.plan.planDigest },
            selection,
            baseline: fresh.baseline,
            remote: fresh.remoteTree.files,
            snapshotRoot: backupsRootOf(),
            signal,
            log,
            maxFileBytes: SYNC_MAX_FILE_BYTES,
            now,
          })
        } finally {
          await writeBaseline({
            file: baselineFileOf(),
            url: fresh.remote.url,
            syncedAt: new Date(now()).toISOString(),
            files: fresh.baseline,
          }).catch(() => undefined)
        }
        await writeJsonFile(lastRunFileOf(), {
          format: 'vibe-sync-last/v1',
          ...outcome.result,
        }).catch(() => undefined)
        return { result: outcome.result, degraded: outcome.ok !== true }
      },
    })
    return { jobId }
  }

  function jobState(jobId, since) {
    return jobs.state(jobId, since)
  }

  function cancelJob(jobId) {
    return jobs.cancel(jobId)
  }

  return {
    state,
    remoteSave,
    remoteClear,
    connect,
    plan,
    apply,
    jobState,
    cancelJob,
    // 探针用：纯函数口径
    planDigestOf,
  }
}
