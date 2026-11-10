/**
 * dsh-vibe-studio — sketches 能力 Model：HTTP 适配（读面 / 写面）
 *
 * 只经 host 的 canonical 路由通信（INV-2 / D38）：client 不碰文件系统、不拼绝对路径。
 * 走 kernel 的信封解析 `requestEnvelope`：成功 = { ok, value }，失败 = 带 code 的 StudioApiError。
 * 本文件不碰 React / DOM。
 *
 * 路由（提案 0037 §6.3）：
 *   GET  <base>/sketches?projectPath=…            读清单（只读、不返回全文）
 *   GET  <base>/sketches/item?projectPath&id=…    读单份（坏 JSON 也给 invalid，不整页失败）
 *   POST <base>/sketches/operations/save          保存（带 baseDigest，过期 409 SKETCH_STALE）
 */

/** 拼某条 operation 的地址（相对 ROUTE_BASE；requestEnvelope 会经 apiUrl 补前缀）。 */
function sketchApiPath(operation) {
  const suffix = SKETCH_API_SUFFIX[operation] ?? ''
  return '/' + SKETCHES_CAPABILITY_ID + suffix
}

/** 读清单的完整地址（projectPath 必填；空值时给一个必然失败的地址，由调用方先挡）。 */
function sketchListPath(projectPath) {
  return sketchApiPath('list') + '?projectPath=' + encodeURIComponent(String(projectPath || ''))
}

/** 读单份的完整地址。 */
function sketchItemPath(projectPath, id) {
  return sketchApiPath('item') +
    '?projectPath=' + encodeURIComponent(String(projectPath || '')) +
    '&id=' + encodeURIComponent(String(id || ''))
}

/** 归一化清单条目（坏字段回落空串 / 0，不抛）。 */
function normalizeSketchSummary(raw) {
  if (!isSketchObject(raw)) return null
  const id = asString(raw.id).trim()
  if (id === '') return null
  return {
    id,
    title: asString(raw.title),
    screens: Number.isInteger(raw.screens) ? raw.screens : 0,
    updatedAt: asString(raw.updatedAt),
    digest: asString(raw.digest),
    invalid: raw.invalid === true,
    invalidMessage: isSketchObject(raw.invalid) ? asString(raw.invalid.message) : '',
  }
}

/** 归一化清单响应。 */
function normalizeSketchList(value) {
  const record = isSketchObject(value) ? value : {}
  const sketches = []
  for (const item of Array.isArray(record.sketches) ? record.sketches : []) {
    const summary = normalizeSketchSummary(item)
    if (summary !== null) sketches.push(summary)
  }
  return { sketches }
}

/** 归一化单份草图的响应（坏 JSON 时 document 为 null + invalid 说明，编辑器给提示而非白屏）。 */
function normalizeSketchItem(value) {
  const record = isSketchObject(value) ? value : {}
  const invalid = isSketchObject(record.invalid)
    ? { message: asString(record.invalid.message) || '这份草图的内容不是合法 JSON。' }
    : null
  return {
    document: isSketchObject(record.document) ? record.document : null,
    digest: asString(record.digest),
    updatedAt: asString(record.updatedAt),
    invalid,
  }
}

/** 读清单（只读；缺目录时 host 返回空清单）。 */
function fetchSketchList(input) {
  const settings = isSketchObject(input) ? input : {}
  return requestEnvelope(sketchListPath(settings.projectPath), {
    method: 'GET',
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '读取界面示意图清单失败',
  }).then(normalizeSketchList)
}

/** 读单份草图。 */
function fetchSketchItem(input) {
  const settings = isSketchObject(input) ? input : {}
  return requestEnvelope(sketchItemPath(settings.projectPath, settings.id), {
    method: 'GET',
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '读取界面示意图失败',
  }).then(normalizeSketchItem)
}

/**
 * 保存（只有用户点「保存」才调用；INV-5 例外只覆盖 .vibe-studio/sketch/**）。
 * 带 baseDigest：磁盘内容已变 → host 返回 409 SKETCH_STALE，编辑器给「重新载入」而不是覆盖。
 */
function saveSketch(input) {
  const settings = isSketchObject(input) ? input : {}
  return requestEnvelope(sketchApiPath('save'), {
    method: 'POST',
    body: {
      projectPath: asString(settings.projectPath),
      id: asString(settings.id),
      document: settings.document,
      baseDigest: asString(settings.baseDigest),
    },
    fetchImpl: settings.fetchImpl,
    failureMessage: '保存界面示意图失败',
  }).then((value) => {
    const record = isSketchObject(value) ? value : {}
    return { id: asString(record.id), digest: asString(record.digest), updatedAt: asString(record.updatedAt) }
  })
}
