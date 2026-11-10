/**
 * dsh-vibe-studio — sketches 能力 Model：撤销栈（快照式）
 *
 * 提案 0037 §8.1 原本设想「命令日志（reorder/reparent/resize/align/set 字段）」，
 * 落地时改为**快照栈**：文档上限 512 KB、单图 ≤500 元素，快照成本可控；
 * 命令日志需要每个命令写逆操作，反而更容易在拖拽 / 改字段混用时丢状态（记录为与提案的偏差）。
 *
 * 快照 = { doc, screenId, selection }；每次 commit 前由 ViewModel 深拷贝一份，
 * 撤销 / 重做只换引用，不原地改历史条目。纯函数：不碰 React / DOM / 网络。
 */

/** 建一个只有当前状态的撤销栈。 */
function createSketchHistory(snapshot) {
  return { entries: snapshot === undefined ? [] : [snapshot], index: snapshot === undefined ? -1 : 0 }
}

/**
 * 压入一份新快照（丢弃当前位置之后的重做分支；超过上限丢最早的）。
 * @param {{ entries: any[], index: number }} history
 * @param {any} snapshot
 */
function pushSketchSnapshot(history, snapshot) {
  const entries = history.entries.slice(0, history.index + 1)
  entries.push(snapshot)
  while (entries.length > SKETCH_HISTORY_LIMIT) entries.shift()
  return { entries, index: entries.length - 1 }
}

/** 撤销一步：返回 { history, snapshot }；无可撤销时返回 null。 */
function undoSketch(history) {
  if (!history || history.index <= 0) return null
  const index = history.index - 1
  return { history: { entries: history.entries, index }, snapshot: history.entries[index] }
}

/** 重做一步：返回 { history, snapshot }；无可重做时返回 null。 */
function redoSketch(history) {
  if (!history || history.index >= history.entries.length - 1) return null
  const index = history.index + 1
  return { history: { entries: history.entries, index }, snapshot: history.entries[index] }
}

/** 当前快照 / 可撤销 / 可重做（View 只读这三个值）。 */
function sketchHistoryState(history) {
  const safe = history && Array.isArray(history.entries) ? history : { entries: [], index: -1 }
  return {
    snapshot: safe.entries[safe.index] ?? null,
    canUndo: safe.index > 0,
    canRedo: safe.index < safe.entries.length - 1,
    index: safe.index,
    size: safe.entries.length,
  }
}
