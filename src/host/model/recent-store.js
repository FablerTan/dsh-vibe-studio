/**
 * dsh-vibe-studio — 最近创建 / 纳管项目缓存（host Model 层，只读发现的补充）
 *
 * 用途（R-15）：项目在创建 / 纳管成功后记一条路径，主页就能在「没配扫描目录
 * （config.projectParent）」或项目落在扫描目录之外时**仍然看见刚处理过的项目**；
 * 重启 GUI 后也不会消失（落盘 `~/.dsh/storages/dsh-vibe-studio/recent.json`）。
 *
 * 纪律：
 *  - 这是**本机缓存，不入库、可重建**（D13）：唯一锚点仍是项目内的
 *    `vibe-studio.json`（INV-10）。清单里的卡片必须能读到合法 manifest 才出现；
 *    读不到（被删 / 被移走）就从缓存里清掉，绝不凭缓存"认定"项目存在。
 *  - 只影响发现范围，不影响"谁是项目"的判定；写入失败一律吞掉，缓存坏了不拖垮主流程。
 *  - 进程内只保留最近 RECENT_LIMIT 条，新的在前（同一路径只留最新一条）。
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

/** 缓存里最多保留多少个路径（足够覆盖"最近做完的项目"，又不会无限增长）。 */
export const RECENT_LIMIT = 50

/** 缓存文件 schema（前向兼容：读到不认识的结构按空处理）。 */
const RECENT_SCHEMA = 1

function normalizeEntries(raw) {
  const record = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const list = Array.isArray(record.projects) ? record.projects : []
  const seen = new Set()
  const entries = []
  for (const item of list) {
    const entry = item !== null && typeof item === 'object' && !Array.isArray(item) ? item : {}
    if (typeof entry.path !== 'string' || entry.path.trim() === '') continue
    const path = resolve(entry.path.trim())
    if (seen.has(path)) continue
    seen.add(path)
    entries.push({ path, at: typeof entry.at === 'string' ? entry.at : '' })
    if (entries.length >= RECENT_LIMIT) break
  }
  return entries
}

/**
 * @param {{ file: string }} options 缓存文件绝对路径
 */
export function createRecentStore(options) {
  const file = options.file
  /** @type {null | { path: string, at: string }[]} */
  let entries = null

  async function load() {
    if (entries !== null) return entries
    let text = ''
    try {
      text = await readFile(file, 'utf8')
    } catch {
      entries = []
      return entries
    }
    try {
      entries = normalizeEntries(JSON.parse(text))
    } catch {
      // 坏缓存：按空处理，下次写入时覆盖（可重建，不阻塞启动）。
      entries = []
    }
    return entries
  }

  async function save() {
    try {
      await mkdir(dirname(file), { recursive: true })
      const payload = JSON.stringify({ schema: RECENT_SCHEMA, projects: entries ?? [] }, null, 2) + '\n'
      const temp = file + '.tmp'
      await writeFile(temp, payload, 'utf8')
      await rename(temp, file)
    } catch {
      /* 缓存写入失败不影响功能（下次再试；清单仍以扫描结果为准）。 */
    }
  }

  /** 记一条最近创建 / 纳管的项目路径（去重、新的在前、超上限截断）。 */
  async function add(path) {
    if (typeof path !== 'string' || path.trim() === '') return
    const target = resolve(path.trim())
    const list = await load()
    entries = [{ path: target, at: new Date().toISOString() }, ...list.filter((item) => item.path !== target)]
      .slice(0, RECENT_LIMIT)
    await save()
  }

  /** 最近的项目路径（新的在前）。 */
  async function list() {
    return [...(await load())]
  }

  /** 从缓存里移除一个路径（manifest 已不存在时清理）。 */
  async function remove(path) {
    if (typeof path !== 'string' || path.trim() === '') return
    const target = resolve(path.trim())
    const list = await load()
    const next = list.filter((item) => item.path !== target)
    if (next.length === list.length) return
    entries = next
    await save()
  }

  return { file, add, list, remove }
}
