/**
 * dsh-vibe-studio — sketches 能力 Model：差异对比 v1（只读）
 *
 * 用途：AI 直接改了项目内 `.vibe-studio/sketch/<id>.json` 后，编辑器按 digest 发现变化，
 * 给「AI 已更新」横幅 + 一份**只读差异清单**，由用户决定「重新载入 / 保留本地」。
 * v1 不做逐条接受 / 合并（提案 0037 §9.4 默认值）；
 * 差异按「画面 + 元素」聚合到可读的行，不生成 patch、不回写。
 * 纯函数：不碰 React / DOM / 网络。
 */

/** 文档 → 画面索引（元素按 id 平铺）。 */
function sketchIndexDoc(doc) {
  const screens = new Map()
  for (const screen of Array.isArray(doc && doc.screens) ? doc.screens : []) {
    if (!screen || !screen.id) continue
    const elements = new Map()
    if (screen.root) {
      for (const el of flattenElements(screen.root)) {
        if (el && el.id) elements.set(el.id, el)
      }
    }
    screens.set(screen.id, { screen, elements })
  }
  return screens
}

/** 画面自身的字段（排除 root：元素差异单独比）。 */
function sketchScreenShapeOf(screen) {
  const copy = {}
  for (const [key, value] of Object.entries(screen || {})) {
    if (key === 'root') continue
    copy[key] = value
  }
  return JSON.stringify(copy)
}

/** 差异行的元素标识：type/variant（v2 的唯一判别字段）。 */
function sketchDiffElementRow(screenId, elId, el, change) {
  return {
    screenId,
    elId,
    type: String((el && el.type) || ''),
    variant: sketchVariantIdOf(el),
    change,
  }
}

/**
 * 比较两份文档。
 * @returns {{ meta: string[], screens: Array<{id: string, change: string}>, elements: Array<{screenId: string, elId: string, type: string, variant: string, change: string}>, counts: {screens: number, elements: number} }}
 */
function diffSketchDocuments(previous, next) {
  const before = sketchIndexDoc(previous)
  const after = sketchIndexDoc(next)
  const meta = []
  for (const key of ['format', 'name', 'title', 'entry', 'style']) {
    if (JSON.stringify((previous || {})[key]) !== JSON.stringify((next || {})[key])) meta.push(key)
  }
  const screens = []
  const elements = []
  for (const [id, entry] of after) {
    if (!before.has(id)) {
      screens.push({ id, change: 'added' })
      for (const elId of entry.elements.keys()) elements.push(sketchDiffElementRow(id, elId, entry.elements.get(elId), 'added'))
      continue
    }
    const old = before.get(id)
    if (sketchScreenShapeOf(old.screen) !== sketchScreenShapeOf(entry.screen)) screens.push({ id, change: 'changed' })
    for (const [elId, el] of entry.elements) {
      const oldEl = old.elements.get(elId)
      if (!oldEl) elements.push(sketchDiffElementRow(id, elId, el, 'added'))
      else if (JSON.stringify(oldEl) !== JSON.stringify(el)) elements.push(sketchDiffElementRow(id, elId, el, 'changed'))
    }
    for (const [elId, el] of old.elements) {
      if (entry.elements.has(elId)) continue
      elements.push(sketchDiffElementRow(id, elId, el, 'removed'))
    }
  }
  for (const [id] of before) {
    if (after.has(id)) continue
    screens.push({ id, change: 'removed' })
  }
  return { meta, screens, elements, counts: { screens: screens.length, elements: elements.length } }
}

/** 差异的一句话摘要（横幅 / 提示用）。 */
function sketchDiffSummary(diff) {
  const safe = diff !== null && typeof diff === 'object' ? diff : { meta: [], counts: { screens: 0, elements: 0 } }
  const parts = []
  if (Array.isArray(safe.meta) && safe.meta.length) parts.push('文档字段 ' + safe.meta.join('/'))
  if (safe.counts.screens) parts.push('画面 ' + String(safe.counts.screens) + ' 处')
  if (safe.counts.elements) parts.push('元素 ' + String(safe.counts.elements) + ' 处')
  return parts.length ? '差异：' + parts.join(' · ') : '差异：没有结构变化'
}

/** 差异 → 供问题面板渲染的行（去掉内部 change 之外的字段）。 */
function sketchDiffRows(diff) {
  const safe = diff !== null && typeof diff === 'object' ? diff : {}
  const rows = []
  if (Array.isArray(safe.meta)) {
    for (const key of safe.meta) rows.push({ kind: 'doc', text: '文档字段 ' + key + ' 变了' })
  }
  for (const screen of Array.isArray(safe.screens) ? safe.screens : []) {
    rows.push({ kind: 'screen', text: '画面 ' + screen.id + '：' + ({ added: '新增', removed: '删除', changed: '修改' }[screen.change] || screen.change) })
  }
  for (const el of Array.isArray(safe.elements) ? safe.elements : []) {
    rows.push({ kind: 'element', text: '元素 ' + el.screenId + '/' + el.elId + '（' + (el.variant === '' ? el.type : el.type + '/' + el.variant) + '）：' + ({ added: '新增', removed: '删除', changed: '修改' }[el.change] || el.change) })
  }
  return rows
}
