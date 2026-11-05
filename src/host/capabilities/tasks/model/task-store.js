/**
 * dsh-vibe-studio — 任务本机存储（host Model 层，tasks 能力）
 *
 * 文件：<DSH_HOME>/storages/dsh-vibe-studio/tasks/tasks.v1.json（kernel/store 的 domainPathOf）；
 * 形状：{ schema: 1, tasks: [], activity: [] }。任务数据不可重建（与 recent.json 不同），
 * 所以读写错误必须显式：读失败 → STORE_UNAVAILABLE，写前发现文件被改 → STORE_STALE。
 *
 * 纪律（提案 0017 §5.2）：
 *  - 懒加载 + 按 mtimeMs / size 变化重读；**读接口零写入**；
 *  - 原子写：mkdir -p → *.tmp → rename；
 *  - 坏文件：读取时返回空库 + warning、**不重命名**；下一次写操作前才把坏文件
 *    rename 成 tasks.v1.json.corrupt-<ISO>，再写新库；
 *  - 进程内写链串行化「读 → 改 → 写」；写前比对加载时的 stamp，变了就重读并重放一次变更
 *    （revision 随之重新判定），仍变 → STORE_STALE；
 *  - 跨进程（两个 profile 指向同一 DSH_HOME）仍可能最后写赢，已知限制见提案 §7。
 */
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { modelError } from '../../../kernel/errors.js'

/** 文件 schema 版本。 */
export const TASKS_SCHEMA = 1

/** 数据文件名（分域目录 tasks/ 下）。 */
export const TASKS_FILENAME = 'tasks.v1.json'

/** 坏文件提示（面向用户，不含宿主绝对路径）。 */
export const CORRUPT_WARNING =
  '任务数据文件无法解析；已按空库展示。下一次写入前会把原文件备份为 tasks.v1.json.corrupt-*，再写新库。'

/**
 * 任务库文件路径：<插件存储目录>/tasks/tasks.v1.json。
 * @param {{ domainPathOf: Function } | undefined} storage kernel createStoragePaths 的返回值
 */
export function tasksFilePathOf(storage) {
  if (storage === null || storage === undefined || typeof storage.domainPathOf !== 'function') {
    throw modelError('STORE_UNAVAILABLE', '任务存储未装配；请重启该 profile 的 GUI 后重试。')
  }
  return storage.domainPathOf('tasks', TASKS_FILENAME)
}

function emptyState() {
  return { schema: TASKS_SCHEMA, tasks: [], activity: [] }
}

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null
}

/** 解析文件内容；schema 不认识 / 形状不对一律当作坏文件（返回 null）。 */
function normalizeState(raw) {
  const record = asRecord(raw)
  if (record === null) return null
  if (record.schema !== TASKS_SCHEMA) return null
  if (!Array.isArray(record.tasks) || !Array.isArray(record.activity)) return null
  return {
    schema: TASKS_SCHEMA,
    tasks: record.tasks.filter((item) => asRecord(item) !== null),
    activity: record.activity.filter((item) => asRecord(item) !== null),
  }
}

function storeUnavailable() {
  return modelError('STORE_UNAVAILABLE', '任务数据暂时不可用；请检查本机存储目录权限后重试。')
}

function isStaleStamp(left, right) {
  if (left === null || right === null) return true
  if (left.missing !== right.missing) return true
  if (left.missing === true) return false
  return left.mtimeMs !== right.mtimeMs || left.size !== right.size
}

/**
 * @param {{ file: string }} options 任务库文件绝对路径
 */
export function createTaskStore(options) {
  const file = options !== null && typeof options === 'object' && typeof options.file === 'string' && options.file !== ''
    ? options.file
    : ''
  if (file === '') throw modelError('STORE_UNAVAILABLE', '任务存储未装配；请重启该 profile 的 GUI 后重试。')

  /** @type {null | { schema: number, tasks: any[], activity: any[] }} */
  let cache = null
  /** 加载时记录的文件 stamp（缺失时 missing=true）。 */
  let stamp = null
  let corrupt = false
  let warning = ''
  /** 进程内写链：同一时刻只有一个「读 → 改 → 写」。 */
  let chain = Promise.resolve()

  async function statOf() {
    try {
      const info = await stat(file)
      return { missing: false, mtimeMs: info.mtimeMs, size: info.size }
    } catch (error) {
      if (error !== null && typeof error === 'object' && error.code === 'ENOENT') return { missing: true, mtimeMs: 0, size: 0 }
      throw storeUnavailable()
    }
  }

  async function readIntoCache(info) {
    if (info.missing) {
      cache = emptyState()
      stamp = info
      corrupt = false
      warning = ''
      return cache
    }
    let text = ''
    try {
      text = await readFile(file, 'utf8')
    } catch (error) {
      if (error !== null && typeof error === 'object' && error.code === 'ENOENT') {
        cache = emptyState()
        stamp = { missing: true, mtimeMs: 0, size: 0 }
        corrupt = false
        warning = ''
        return cache
      }
      throw storeUnavailable()
    }
    let parsed = null
    try {
      parsed = JSON.parse(text)
    } catch {
      parsed = null
    }
    const normalized = normalizeState(parsed)
    cache = normalized ?? emptyState()
    corrupt = normalized === null
    warning = corrupt ? CORRUPT_WARNING : ''
    stamp = info
    return cache
  }

  /** 读快照：命中缓存则零 IO；文件变化则重读。 */
  async function loadWithStamp() {
    const info = await statOf()
    if (cache !== null && !isStaleStamp(stamp, info)) return { data: cache, stamp, corrupt }
    const data = await readIntoCache(info)
    return { data, stamp, corrupt }
  }

  /** 只读快照（list / item 用；绝不写盘）。 */
  async function read() {
    const snapshot = await loadWithStamp()
    return { data: snapshot.data, warning, corrupt: snapshot.corrupt }
  }

  /** 把坏文件备份成 tasks.v1.json.corrupt-<ISO>；EACCES 等写故障 → STORE_UNAVAILABLE。 */
  async function backupCorruptFile() {
    const suffix = new Date().toISOString().replace(/[:.]/g, '-')
    try {
      await rename(file, file + '.corrupt-' + suffix)
    } catch (error) {
      if (error === null || typeof error !== 'object' || error.code !== 'ENOENT') throw storeUnavailable()
    }
    cache = emptyState()
    stamp = { missing: true, mtimeMs: 0, size: 0 }
    corrupt = false
    warning = ''
  }

  async function writeState(data) {
    try {
      await mkdir(dirname(file), { recursive: true })
      const payload = JSON.stringify(
        { schema: TASKS_SCHEMA, tasks: data.tasks ?? [], activity: data.activity ?? [] },
        null,
        2,
      ) + '\n'
      const temp = file + '.tmp'
      await writeFile(temp, payload, 'utf8')
      await rename(temp, file)
    } catch {
      throw storeUnavailable()
    }
    try {
      stamp = await statOf()
    } catch {
      stamp = { missing: true, mtimeMs: 0, size: 0 }
    }
    cache = { schema: TASKS_SCHEMA, tasks: data.tasks ?? [], activity: data.activity ?? [] }
    corrupt = false
    warning = ''
  }

  function runMutation(fn, data) {
    const outcome = fn(data)
    if (outcome === null || typeof outcome !== 'object') {
      throw modelError('INTERNAL', '任务写操作没有返回结果。')
    }
    return outcome
  }

  async function mutateOnce(fn) {
    let snapshot = await loadWithStamp()
    let outcome = runMutation(fn, snapshot.data)
    // next 为空表示「幂等命中 / 无变化」：不写盘、不推进 mtime。
    if (outcome.next === null || outcome.next === undefined) return outcome.result
    if (snapshot.corrupt) {
      await backupCorruptFile()
      await writeState(outcome.next)
      return outcome.result
    }
    const info = await statOf()
    if (isStaleStamp(snapshot.stamp, info)) {
      // 加载后被别的写入方改过：重读 + 重放一次（revision 重新判定）。
      snapshot = await loadWithStamp()
      outcome = runMutation(fn, snapshot.data)
      if (outcome.next === null || outcome.next === undefined) return outcome.result
      const after = await statOf()
      if (isStaleStamp(snapshot.stamp, after)) {
        throw modelError('STORE_STALE', '任务数据已被其他窗口修改；请刷新后重试。')
      }
      if (snapshot.corrupt) await backupCorruptFile()
    }
    await writeState(outcome.next)
    return outcome.result
  }

  /**
   * 串行执行一次变更：fn(data) → { next, result }；next 为 null 表示不写盘。
   * @param {(data: { schema: number, tasks: any[], activity: any[] }) => { next: any, result: any }} fn
   */
  function mutate(fn) {
    const run = () => mutateOnce(fn)
    const next = chain.then(run, run)
    chain = next.then(() => undefined, () => undefined)
    return next
  }

  return { file, read, mutate }
}
