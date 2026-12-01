/**
 * dsh-vibe-studio — 执行推送 / 拉取（host sync Model 层，R-115 / 提案 0114）
 *
 * 只做一件被用户点过的事：把「已勾选的项」搬到对侧。规则（INV-5 / INV-6）：
 *
 *  - **先快照**：只要本次会写本地（拉取 / 本地删除），先把整个内容根复制到
 *    `storages/dsh-vibe-studio/sync/backups/<时间戳>/`；快照失败 = 整批中止（不静默丢本地内容）。
 *  - **逐项失败不中断**：单个文件失败进 `failed`，其余继续；基线只更新成功项，重试从剩余项继续。
 *  - **乐观并发**：改动类 `PUT` 带 `If-Match`（远端当前 ETag），新增带 `If-None-Match: *`；
 *    远端在计划之后被改过 → 该项 `SYNC_STALE`，不覆盖别人的改动。
 *  - **本地删除 = 移进快照目录**，不物理删除；远端删除才真的 `DELETE`。
 *  - 每项写之前检查取消信号（取消 = 剩余项不执行，已完成项保留）。
 *
 * 不碰 HTTP 语义、不解析 XML（那是 webdav.js），也不决定「哪些项该做」（那是 plan.js）。
 */
import { mkdir, readdir, readFile, rename, rm, stat, copyFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve, sep } from 'node:path'
import { randomUUID } from 'node:crypto'
import { modelError } from '../../../kernel/errors.js'
import { sha256Of } from '../../../kernel/hash-file.js'
import { SYNC_IGNORED_NAMES } from './local-tree.js'

/** 保留的快照份数。 */
export const SNAPSHOT_KEEP = 5

/** 快照总量上限。 */
export const SNAPSHOT_MAX_BYTES = 256 * 1024 * 1024

function asString(value) {
  return typeof value === 'string' ? value : ''
}

function stampOf(now) {
  return new Date(now()).toISOString().replace(/[:.]/g, '-')
}

/** 目标路径必须落在根目录里（快照 / 拉取写盘前的最后一道校验）。 */
function withinRoot(root, path) {
  const base = resolve(root)
  const target = resolve(path)
  if (target === base) return target
  if (!target.startsWith(base + sep)) throw modelError('SYNC_PATH_INVALID', '写盘路径越出了内容根，已中止。')
  return target
}

/** 原子写：同目录临时文件 + rename。 */
async function writeAtomic(path, buffer) {
  await mkdir(dirname(path), { recursive: true })
  const tmp = path + '.' + randomUUID() + '.tmp'
  await writeFile(tmp, buffer)
  await rename(tmp, path)
}

/** 目录占用字节数（用于快照淘汰）。 */
async function treeBytes(dir) {
  let total = 0
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return 0
  }
  for (const entry of entries) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      total += await treeBytes(full)
      continue
    }
    if (!entry.isFile()) continue
    try {
      const info = await stat(full)
      total += info.size
    } catch {
      /* 读不到就不计入 */
    }
  }
  return total
}

/**
 * 把整个内容根复制到快照目录（不跟随符号链接；跳过系统垃圾文件）。
 * @param {{ root: string, destRoot: string, stamp: string }} input
 * @returns {Promise<string>} 快照目录绝对路径
 */
export async function createSnapshot(input) {
  const root = asString(input?.root)
  const destRoot = asString(input?.destRoot)
  const stamp = asString(input?.stamp)
  const dest = join(destRoot, stamp)
  async function copy(dir, prefix) {
    const entries = await readdir(dir, { withFileTypes: true })
    for (const entry of entries) {
      if (entry.isSymbolicLink() || SYNC_IGNORED_NAMES.has(entry.name)) continue
      const rel = prefix === '' ? entry.name : prefix + '/' + entry.name
      const from = join(dir, entry.name)
      const to = join(dest, rel)
      if (entry.isDirectory()) {
        await mkdir(to, { recursive: true })
        await copy(from, rel)
        continue
      }
      if (!entry.isFile()) continue
      await mkdir(dirname(to), { recursive: true })
      await copyFile(from, to)
    }
  }
  await mkdir(dest, { recursive: true })
  await copy(root, '')
  return dest
}

/**
 * 淘汰旧快照：保留最近 `keep` 份，且总量不超过 `maxBytes`。
 * @param {{ destRoot: string, keep?: number, maxBytes?: number }} input
 */
export async function pruneSnapshots(input) {
  const destRoot = asString(input?.destRoot)
  const keep = Number.isInteger(input?.keep) ? input.keep : SNAPSHOT_KEEP
  const maxBytes = Number.isFinite(input?.maxBytes) ? input.maxBytes : SNAPSHOT_MAX_BYTES
  let entries
  try {
    entries = await readdir(destRoot, { withFileTypes: true })
  } catch {
    return { removed: [] }
  }
  const dirs = entries
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort((left, right) => right.localeCompare(left))
  const removed = []
  let total = 0
  let kept = 0
  for (const name of dirs) {
    const full = join(destRoot, name)
    const size = await treeBytes(full)
    if (kept >= keep || total + size > maxBytes) {
      await rm(full, { recursive: true, force: true })
      removed.push(name)
      continue
    }
    total += size
    kept += 1
  }
  return { removed, kept }
}

/** 选择项的委派表：方向 → 对侧动作。 */
function itemsOf(selection) {
  const record = selection !== null && typeof selection === 'object' ? selection : {}
  const listOf = (value) => (Array.isArray(value) ? value.filter((item) => typeof item === 'string' && item !== '') : [])
  const conflicts = Array.isArray(record.conflicts)
    ? record.conflicts
      .filter((item) => item !== null && typeof item === 'object' && typeof item.rel === 'string' && (item.choose === 'local' || item.choose === 'remote'))
      .map((item) => ({ rel: item.rel, choose: item.choose }))
    : []
  return {
    push: listOf(record.push),
    pull: listOf(record.pull),
    removeRemote: listOf(record.removeRemote),
    removeLocal: listOf(record.removeLocal),
    conflicts,
  }
}

/**
 * 执行一批已选中的同步项。
 * @param {{
 *   client: any,
 *   root: string,
 *   plan: any,
 *   selection: any,
 *   baseline: Map<string, any>,
 *   remote: Map<string, any>,
 *   snapshotRoot: string,
 *   signal?: AbortSignal,
 *   log?: (line: string) => void,
 *   maxFileBytes?: number,
 *   now?: () => number,
 * }} input
 */
export async function runApply(input) {
  const record = input !== null && typeof input === 'object' ? input : {}
  const client = record.client
  const root = asString(record.root)
  const plan = record.plan !== null && typeof record.plan === 'object' ? record.plan : {}
  const selection = itemsOf(record.selection)
  const baseline = record.baseline instanceof Map ? record.baseline : new Map()
  const remote = record.remote instanceof Map ? record.remote : new Map()
  const snapshotRoot = asString(record.snapshotRoot)
  const signal = record.signal
  const log = typeof record.log === 'function' ? record.log : () => {}
  const maxFileBytes = Number.isFinite(record.maxFileBytes) ? record.maxFileBytes : 16 * 1024 * 1024
  const now = typeof record.now === 'function' ? record.now : () => Date.now()

  const pushSet = new Set((Array.isArray(plan.push) ? plan.push : []).map((item) => asString(item.rel)))
  const pullSet = new Set((Array.isArray(plan.pull) ? plan.pull : []).map((item) => asString(item.rel)))
  const removeRemoteSet = new Set((Array.isArray(plan.removeRemote) ? plan.removeRemote : []).map((item) => asString(item.rel)))
  const removeLocalSet = new Set((Array.isArray(plan.removeLocal) ? plan.removeLocal : []).map((item) => asString(item.rel)))
  const conflictMap = new Map((Array.isArray(plan.conflicts) ? plan.conflicts : []).map((item) => [asString(item.rel), item]))

  const failed = []
  const counts = { push: 0, pull: 0, removeRemote: 0, removeLocal: 0, conflictLocal: 0, conflictRemote: 0 }
  let snapshotDir = ''

  // 会写本地 → 先快照（失败即中止整批）。
  const writesLocal = selection.pull.length > 0 || selection.removeLocal.length > 0
    || selection.conflicts.some((item) => item.choose === 'remote')
  if (writesLocal && snapshotRoot !== '') {
    snapshotDir = await createSnapshot({ root, destRoot: snapshotRoot, stamp: stampOf(now) })
    log('已快照本地内容根：' + snapshotDir)
    await pruneSnapshots({ destRoot: snapshotRoot }).catch(() => undefined)
  }

  function ensureAlive() {
    if (signal !== undefined && signal !== null && signal.aborted === true) {
      throw modelError('CANCELLED', '已取消：已完成的项目保留，剩余项未执行。')
    }
  }

  function failItem(rel, error) {
    const code = error !== null && typeof error === 'object' && typeof error.code === 'string' ? error.code : 'SYNC_REMOTE_STATUS'
    const message = error !== null && typeof error === 'object' && typeof error.message === 'string' ? error.message : String(error)
    failed.push({ rel, code, message })
    log('✗ ' + rel + '：' + message)
  }

  async function readLocal(rel) {
    const path = withinRoot(root, join(root, rel))
    const info = await stat(path)
    if (info.size > maxFileBytes) {
      throw modelError('SYNC_FILE_TOO_LARGE', '单个文件超过上限（' + Math.round(maxFileBytes / (1024 * 1024)) + ' MB）。')
    }
    return readFile(path)
  }

  async function pushItem(rel, options) {
    const config = options !== null && typeof options === 'object' ? options : {}
    const conflict = config.force === true && conflictMap.has(rel)
    if (!pushSet.has(rel) && !conflict) throw modelError('SYNC_STALE', '这一项已不在最新差异里，刷新后再试。')
    const buffer = await readLocal(rel)
    const remoteEntry = remote.get(rel)
    const ifMatch = asString(remoteEntry?.etag)
    await client.ensureParent(rel)
    const outcome = await client.put(rel, buffer, remoteEntry === undefined || remoteEntry === null
      ? { ifNoneMatch: true }
      : { ifMatch })
    let etag = asString(outcome?.etag)
    if (etag === '') {
      const meta = await client.stat(rel).catch(() => null)
      etag = asString(meta?.etag)
    }
    baseline.set(rel, {
      sha256: sha256Of(buffer),
      size: buffer.length,
      etag,
      mtime: new Date(now()).toISOString(),
    })
    return { etag }
  }

  async function pullItem(rel, options) {
    const config = options !== null && typeof options === 'object' ? options : {}
    const conflict = config.force === true && conflictMap.has(rel)
    if (!pullSet.has(rel) && !conflict) throw modelError('SYNC_STALE', '这一项已不在最新差异里，刷新后再试。')
    const buffer = await client.get(rel)
    if (buffer.length > maxFileBytes) {
      throw modelError('SYNC_FILE_TOO_LARGE', '远端文件超过本机上限（' + Math.round(maxFileBytes / (1024 * 1024)) + ' MB）。')
    }
    const path = withinRoot(root, join(root, rel))
    await writeAtomic(path, buffer)
    baseline.set(rel, {
      sha256: sha256Of(buffer),
      size: buffer.length,
      etag: asString(remote.get(rel)?.etag),
      mtime: new Date(now()).toISOString(),
    })
    return { size: buffer.length }
  }

  async function removeRemoteItem(rel) {
    if (!removeRemoteSet.has(rel)) throw modelError('SYNC_STALE', '这一项已不在最新差异里，刷新后再试。')
    await client.remove(rel)
    baseline.delete(rel)
  }

  async function removeLocalItem(rel) {
    if (!removeLocalSet.has(rel)) throw modelError('SYNC_STALE', '这一项已不在最新差异里，刷新后再试。')
    const path = withinRoot(root, join(root, rel))
    const target = snapshotDir === '' ? '' : withinRoot(snapshotDir, join(snapshotDir, rel))
    if (target !== '') {
      await mkdir(dirname(target), { recursive: true })
      await rename(path, target)
    } else {
      await rm(path, { force: true })
    }
    baseline.delete(rel)
    return { movedTo: target }
  }

  for (const rel of selection.removeRemote) {
    ensureAlive()
    try {
      await removeRemoteItem(rel)
      counts.removeRemote += 1
      log('删除远端 ' + rel)
    } catch (error) {
      failItem(rel, error)
    }
  }

  for (const rel of selection.removeLocal) {
    ensureAlive()
    try {
      await removeLocalItem(rel)
      counts.removeLocal += 1
      log('删除本地 ' + rel + '（移到快照目录）')
    } catch (error) {
      failItem(rel, error)
    }
  }

  for (const rel of selection.push) {
    ensureAlive()
    try {
      await pushItem(rel)
      counts.push += 1
      log('推送 ' + rel)
    } catch (error) {
      failItem(rel, error)
    }
  }

  for (const rel of selection.pull) {
    ensureAlive()
    try {
      await pullItem(rel)
      counts.pull += 1
      log('拉取 ' + rel)
    } catch (error) {
      failItem(rel, error)
    }
  }

  for (const item of selection.conflicts) {
    ensureAlive()
    const rel = item.rel
    if (!conflictMap.has(rel)) {
      failItem(rel, modelError('SYNC_STALE', '这一项已不在最新冲突里，刷新后再试。'))
      continue
    }
    try {
      if (item.choose === 'local') {
        await pushItem(rel, { force: true })
        counts.conflictLocal += 1
        log('冲突·用本地 ' + rel)
      } else {
        await pullItem(rel, { force: true })
        counts.conflictRemote += 1
        log('冲突·用远端 ' + rel)
      }
    } catch (error) {
      failItem(rel, error)
    }
  }

  return {
    counts,
    failed,
    snapshot: snapshotDir,
    ok: failed.length === 0,
    result: {
      format: 'vibe-sync-result/v1',
      planDigest: asString(plan.planDigest),
      counts,
      failed,
      snapshot: snapshotDir,
      syncedAt: new Date(now()).toISOString(),
    },
  }
}
