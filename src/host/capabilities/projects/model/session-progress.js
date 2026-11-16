/**
 * dsh-vibe-studio — 时间线进度（host Model，纯函数；R-80 / 提案 0076）
 *
 * 输入是**宿主 timeline 插件**的会话投影 wire view（`sessionController.projections()` 的
 * `values.timeline`）：`{ trees, activeTreeId, … }`，其中每个 task 形如
 * `{ id, parent, title, status, done: [完成数, 总数], timeShare, mode }`。
 *
 * 口径与官方 `measureAll`（`@deepseek-ai/dsh-timeline` 的 `src/tasks.ts`）对齐：
 *  - 叶子进度 = `status === 'done' ? 1 : done[0] / done[1]`；
 *  - 分组进度 = 子项按 `timeShare` 加权平均（除以兄弟 timeShare 总和，最大的那个归一为 1 不改变比值）；
 *  - 分组状态优先级 done > active > blocked > paused > pending（retired 不参与）；
 *  - 未完成的分组进度封顶 0.9999，避免显示 100%；
 *  - 分段进度条的四段 = done / active / pending / blocked，按同一权重聚合。
 *
 * 只读、不猜：没有 activeTreeId 命中的树、没有叶子任务、或数据形状不认识 → 返回 null，
 * 调用方据此**不渲染进度条**（需求：会话没有时间线就不显示）。
 */

/** 缓存/投影里最多看多少个任务（官方 timeline 自身上限 1000，这里留余量防坏数据）。 */
const MAX_TASKS = 2000

/** 进度条四段（与官方 timeline 的 progressStates 同序同名）。 */
const PROGRESS_PARTS = ['done', 'active', 'pending', 'blocked']

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null
}

function asString(value) {
  return typeof value === 'string' ? value : ''
}

function clamp01(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0
  return value < 0 ? 0 : value > 1 ? 1 : value
}

function positiveNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 1
}

function emptyPartsOf() {
  const parts = {}
  for (const key of PROGRESS_PARTS) parts[key] = 0
  return parts
}

/** 未完成部分的颜色归到哪一段：active / blocked 保持，其余（含 paused）归 pending。 */
function remainderPartOf(status) {
  return status === 'active' || status === 'blocked' ? status : 'pending'
}

/** 单个叶子的度量。 */
function leafOf(task) {
  const done = Array.isArray(task.done) ? task.done : []
  const completed = typeof done[0] === 'number' && Number.isFinite(done[0]) && done[0] > 0 ? done[0] : 0
  const total = typeof done[1] === 'number' && Number.isFinite(done[1]) && done[1] > 0 ? done[1] : 1
  const status = asString(task.status) === '' ? 'pending' : asString(task.status)
  const progress = status === 'done' ? 1 : clamp01(completed / total)
  const parts = emptyPartsOf()
  parts.done = progress
  if (progress < 1) parts[remainderPartOf(status)] = 1 - progress
  return { progress, status, parts, leaves: 1, doneLeaves: status === 'done' ? 1 : 0 }
}

/** 把子度量聚合成父分组（timeShare 加权；状态按官方优先级）。 */
function groupOf(children) {
  let weightSum = 0
  for (const child of children) weightSum += child.weight
  const parts = emptyPartsOf()
  let progress = 0
  let leaves = 0
  let doneLeaves = 0
  let allDone = true
  let hasActive = false
  let hasBlocked = false
  let hasPaused = false
  for (const child of children) {
    const share = weightSum > 0 ? child.weight / weightSum : 1 / children.length
    progress += share * child.measure.progress
    leaves += child.measure.leaves
    doneLeaves += child.measure.doneLeaves
    for (const key of PROGRESS_PARTS) parts[key] += share * child.measure.parts[key]
    const status = child.measure.status
    if (status !== 'done') allDone = false
    if (status === 'active') hasActive = true
    if (status === 'blocked') hasBlocked = true
    if (status === 'paused') hasPaused = true
  }
  const status = allDone
    ? 'done'
    : hasActive
      ? 'active'
      : hasBlocked
        ? 'blocked'
        : hasPaused
          ? 'paused'
          : 'pending'
  return {
    progress: status === 'done' ? 1 : Math.min(0.9999, clamp01(progress)),
    status,
    parts,
    leaves,
    doneLeaves,
  }
}

/**
 * 读一条时间线投影的进度；没有可显示的时间线时返回 null。
 * @param {unknown} view `values.timeline`（官方 timeline 的 wire view）
 * @returns {{ value: number, status: string, parts: Record<string, number>, done: number, total: number, title: string } | null}
 */
export function timelineProgressOf(view) {
  const record = asRecord(view)
  if (record === null) return null
  const trees = Array.isArray(record.trees) ? record.trees : []
  if (trees.length === 0) return null
  // 与官方 TaskDock 一致：只画 activeTreeId 命中的那一棵树；没有 active 树 = 没有可显示的时间线。
  const activeTreeId = asString(record.activeTreeId)
  if (activeTreeId === '') return null
  let tree = null
  for (const item of trees) {
    const entry = asRecord(item)
    if (entry !== null && asString(entry.id) === activeTreeId) {
      tree = entry
      break
    }
  }
  if (tree === null) return null
  const tasks = Array.isArray(tree.tasks) ? tree.tasks.slice(0, MAX_TASKS) : []
  if (tasks.length === 0) return null

  const byParent = new Map()
  const seen = new Set()
  for (const raw of tasks) {
    const task = asRecord(raw)
    if (task === null || asString(task.status) === 'retired') continue
    const id = asString(task.id)
    if (id === '' || seen.has(id)) continue
    seen.add(id)
    const parent = task.parent === null || task.parent === undefined ? '' : asString(task.parent)
    const siblings = byParent.get(parent)
    if (siblings === undefined) byParent.set(parent, [task])
    else siblings.push(task)
  }
  if (!byParent.has('')) return null

  // 防御环数据：已在当前递归链上的 id 直接按叶子算，避免坏投影把请求拖死。
  const visiting = new Set()
  const measureOf = (task) => {
    const id = asString(task.id)
    if (visiting.has(id)) return leafOf(task)
    visiting.add(id)
    const children = byParent.get(id)
    let measure
    if (children === undefined || children.length === 0) {
      measure = leafOf(task)
    } else {
      measure = groupOf(children.map((child) => ({ weight: positiveNumber(child.timeShare), measure: measureOf(child) })))
    }
    visiting.delete(id)
    return measure
  }
  const root = groupOf(byParent.get('').map((task) => ({ weight: positiveNumber(task.timeShare), measure: measureOf(task) })))
  if (root.leaves === 0) return null
  return {
    value: clamp01(root.progress),
    status: root.status,
    parts: root.parts,
    done: root.doneLeaves,
    total: root.leaves,
    title: asString(tree.title).trim(),
  }
}
