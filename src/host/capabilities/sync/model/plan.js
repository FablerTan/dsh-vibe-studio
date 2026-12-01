/**
 * dsh-vibe-studio — 三方比较（host sync Model 层，R-115 / 提案 0114）
 *
 * 纯函数：本地清单 + 远端清单 + 上次同步基线 → 差异分组。不碰 IO，探针直接喂形状断言。
 *
 * 判定表（`L` 本地 / `R` 远端 / `B` 基线）：
 *   L 有 · B 无 · R 无                     → push（新增）
 *   L 无 · B 无 · R 有                     → pull（新增；新设备首次同步就是这一列）
 *   L 与 R 都在 · 本地未改 · 远端未改        → identical（顺带把基线刷新到远端事实）
 *   本地未改 · 远端未改的判断依赖基线；没有基线时无法比内容 → 冲突 `no-baseline`
 *   本地改 · 远端未改                       → push
 *   本地未改 · 远端改                       → pull
 *   两边都改                               → conflicts `both-changed`
 *   L 删 · 远端未改                         → removeLocal（拉到快照目录，不物理删除）
 *   R 删 · 本地未改                         → removeRemote
 *   一边删一边改                            → conflicts `delete-vs-modify`
 *
 * `skills/.history/**` 是**只增目录**：永不产生删除方向，两边独有直接补；内容不同按冲突（版本目录名带
 * 时间戳，实际不会撞）。
 *
 * 远端 ETag 由服务端决定：基线里的 etag 为空（服务端当时没给）时退化成「只比 size」，
 * 这条限制写在 docs/content-sync.md，不在 UI 里暗示「一定能发现同尺寸改动」。
 */

/** 路径里是否落在只增的 `.history` 段。 */
export function isHistoryRel(rel) {
  return String(rel ?? '').split('/').includes('.history')
}

function asNumber(value) {
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 ? number : 0
}

function localView(entry) {
  if (entry === undefined) return null
  return { size: asNumber(entry.size), mtime: String(entry.mtime ?? ''), sha256: String(entry.sha256 ?? '') }
}

function remoteView(entry) {
  if (entry === undefined) return null
  return { size: asNumber(entry.size), mtime: String(entry.mtime ?? ''), etag: String(entry.etag ?? '') }
}

/** 本地相对基线的变化（摘要 + 尺寸都要一致才算没改）。 */
function localUnchanged(baseline, local) {
  if (baseline === undefined || local === undefined) return false
  return String(baseline.sha256 ?? '') !== ''
    && String(baseline.sha256) === String(local.sha256 ?? '')
    && asNumber(baseline.size) === asNumber(local.size)
}

/** 远端相对基线的变化（ETag 优先；服务端不给 ETag 时退化成尺寸比较）。 */
function remoteUnchanged(baseline, remote) {
  if (baseline === undefined || remote === undefined) return false
  const baseEtag = String(baseline.etag ?? '')
  const remoteEtag = String(remote.etag ?? '')
  if (baseEtag !== '' || remoteEtag !== '') {
    return baseEtag !== '' && remoteEtag !== '' && baseEtag === remoteEtag && asNumber(baseline.size) === asNumber(remote.size)
  }
  return asNumber(baseline.size) === asNumber(remote.size)
}

/**
 * @param {{
 *   local: Map<string, any>,
 *   remote: Map<string, any>,
 *   baseline: Map<string, any>,
 *   ignored?: Set<string>,
 * }} input
 */
export function buildPlan(input) {
  const record = input !== null && typeof input === 'object' ? input : {}
  const local = record.local instanceof Map ? record.local : new Map()
  const remote = record.remote instanceof Map ? record.remote : new Map()
  const baseline = record.baseline instanceof Map ? record.baseline : new Map()
  const ignored = record.ignored instanceof Set ? record.ignored : new Set()

  const push = []
  const pull = []
  const removeRemote = []
  const removeLocal = []
  const conflicts = []
  const identical = []
  const stale = []
  let historyUnion = 0

  const rels = new Set([...local.keys(), ...remote.keys(), ...baseline.keys()])
  for (const rel of [...rels].sort((left, right) => left.localeCompare(right))) {
    if (ignored.has(rel)) continue
    const left = local.get(rel)
    const right = remote.get(rel)
    const base = baseline.get(rel)
    if (left === undefined && right === undefined) {
      stale.push(rel)
      continue
    }
    const history = isHistoryRel(rel)
    if (history) {
      if (left !== undefined && right === undefined) {
        push.push({ rel, kind: 'add', size: asNumber(left.size) })
        historyUnion += 1
        continue
      }
      if (left === undefined && right !== undefined) {
        pull.push({ rel, kind: 'add', size: asNumber(right.size) })
        historyUnion += 1
        continue
      }
      if (localUnchanged(base, left) && remoteUnchanged(base, right)) {
        identical.push(rel)
        continue
      }
      if (localUnchanged(base, left)) {
        pull.push({ rel, kind: 'update', size: asNumber(right.size) })
        continue
      }
      if (remoteUnchanged(base, right)) {
        push.push({ rel, kind: 'update', size: asNumber(left.size) })
        continue
      }
      conflicts.push({
        rel,
        reason: base === undefined ? 'no-baseline' : 'both-changed',
        local: localView(left),
        remote: remoteView(right),
      })
      continue
    }
    if (left !== undefined && right !== undefined) {
      if (localUnchanged(base, left) && remoteUnchanged(base, right)) {
        identical.push(rel)
        continue
      }
      if (base === undefined) {
        conflicts.push({ rel, reason: 'no-baseline', local: localView(left), remote: remoteView(right) })
        continue
      }
      if (localUnchanged(base, left)) {
        pull.push({ rel, kind: 'update', size: asNumber(right.size) })
        continue
      }
      if (remoteUnchanged(base, right)) {
        push.push({ rel, kind: 'update', size: asNumber(left.size) })
        continue
      }
      conflicts.push({ rel, reason: 'both-changed', local: localView(left), remote: remoteView(right) })
      continue
    }
    if (left !== undefined) {
      if (base === undefined) {
        push.push({ rel, kind: 'add', size: asNumber(left.size) })
        continue
      }
      if (localUnchanged(base, left)) {
        removeLocal.push({ rel, size: asNumber(left.size) })
        continue
      }
      conflicts.push({
        rel,
        reason: 'delete-vs-modify',
        local: localView(left),
        remote: null,
      })
      continue
    }
    if (base === undefined) {
      pull.push({ rel, kind: 'add', size: asNumber(right.size) })
      continue
    }
    if (remoteUnchanged(base, right)) {
      removeRemote.push({ rel, size: asNumber(right.size) })
      continue
    }
    conflicts.push({
      rel,
      reason: 'delete-vs-modify',
      local: null,
      remote: remoteView(right),
    })
  }

  const notes = []
  if (historyUnion > 0) notes.push('.history 只增不删：' + historyUnion + ' 个版本文件按并集直接补齐')
  if (stale.length > 0) notes.push(stale.length + ' 条基线记录两边都已不存在，同步时自动清理')
  if (ignored.size > 0) notes.push(ignored.size + ' 个文件被跳过（超限 / 符号链接 / 读不到），不参与本次同步')

  return {
    push,
    pull,
    removeRemote,
    removeLocal,
    conflicts,
    identical,
    stale,
    notes,
    summary: {
      push: push.length,
      pull: pull.length,
      removeRemote: removeRemote.length,
      removeLocal: removeLocal.length,
      conflicts: conflicts.length,
      identical: identical.length,
    },
  }
}
