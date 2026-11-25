/**
 * dsh-vibe-studio — sketches 能力 Model：HTTP 适配（client，R-59 / 提案 0055）
 *
 * 只经 host 的 canonical 路由通信（INV-2）：client 不碰文件系统、不拼绝对路径。
 * 走 kernel 的信封解析 `requestEnvelope`：成功 = { ok, value }，失败 = 带 code 的 StudioApiError。
 * 本文件不碰 React / DOM。
 *
 * 路由：
 *   GET  <base>/sketches?projectPath=…                          页面清单（只读、不返回 HTML 全文）
 *   GET  <base>/sketches/item?projectPath&id=…                  单页 HTML + 旁注 + digest（只读）
 *   POST <base>/sketches/operations/annotations/save            保存旁注（带两个 baseDigest）
 *   POST <base>/sketches/operations/pages/size                  保存 / 清除页面尺寸（带 baseSizeDigest）
 *   POST <base>/sketches/operations/pages/delete                删除页面（HTML + 旁注 / notes / size，带 htmlDigest）
 */

/** 拼某条 operation 的地址（相对 ROUTE_BASE；requestEnvelope 会经 apiUrl 补前缀）。 */
function uiApiPath(operation) {
  const suffix = UI_API_SUFFIX[operation] ?? ''
  return '/' + SKETCHES_CAPABILITY_ID + suffix
}

/** 读清单的完整地址（projectPath 必填；空值时给一个必然失败的地址，由调用方先挡）。 */
function uiListPath(projectPath) {
  return uiApiPath('list') + '?projectPath=' + encodeURIComponent(uiAsString(projectPath))
}

/** 读单页的完整地址。 */
function uiItemPath(projectPath, id) {
  return uiApiPath('item') +
    '?projectPath=' + encodeURIComponent(uiAsString(projectPath)) +
    '&id=' + encodeURIComponent(uiAsString(id))
}

/** 归一化清单条目（坏字段回落空串 / 0，不抛）；status 来自清单级 statuses，缺省 = 未标注。 */
function normalizeUiPageSummary(raw, statuses) {
  if (!uiIsObject(raw)) return null
  const id = uiAsString(raw.id).trim()
  if (id === '') return null
  const annotations = uiIsObject(raw.annotations) ? raw.annotations : {}
  const map = uiIsObject(statuses) ? statuses : {}
  const status = uiAsString(map[id])
  // 页面比例（画布标注 a-7 / R-95 读面延伸）：host 读 `<html data-vs-ratio>` 后按同一形状回传；
  // 坏形状只降级为未声明，不阻断清单（清单读面永远是「能列出来」优先）。
  const ratio = uiIsObject(raw.ratio) ? raw.ratio : {}
  const ratioValue = typeof ratio.ratio === 'number' && Number.isFinite(ratio.ratio) && ratio.ratio > 0
    ? ratio.ratio
    : 0
  // 设计说明摘要（R-99）：主页只画「说明 N」，正文进页态面板才读。
  const notes = uiIsObject(raw.notes) ? raw.notes : {}
  return {
    id,
    title: uiAsString(raw.title),
    notes: {
      count: Number.isInteger(notes.count) ? notes.count : 0,
      stale: notes.stale === true,
    },
    ratio: {
      declared: ratio.declared === true,
      ratio: ratioValue,
      raw: uiAsString(ratio.raw),
    },
    updatedAt: uiAsString(raw.updatedAt),
    htmlDigest: uiAsString(raw.htmlDigest),
    htmlBytes: Number.isInteger(raw.htmlBytes) ? raw.htmlBytes : 0,
    invalid: raw.invalid === true,
    status: UI_PAGE_STATUS_VALUES.includes(status) ? status : '',
    annotations: {
      count: Number.isInteger(annotations.count) ? annotations.count : 0,
      open: Number.isInteger(annotations.open) ? annotations.open : 0,
      digest: uiAsString(annotations.digest),
    },
  }
}

/** 归一化目录清单的 parents（只收 kebab 的两端；坏边忽略，建树时再判父页是否存在）。 */
function normalizeUiPageParents(raw) {
  const parents = {}
  if (!uiIsObject(raw)) return parents
  for (const [child, parent] of Object.entries(raw)) {
    if (isUiKebab(child) && isUiKebab(parent) && child !== parent) parents[child] = parent
  }
  return parents
}

/** 归一化状态映射：只收 kebab 页面 id + 五状态枚举；坏 key / 坏值丢弃，不抛。 */
function normalizeUiPageStatuses(raw) {
  const statuses = {}
  if (!uiIsObject(raw)) return statuses
  for (const [pageId, status] of Object.entries(raw)) {
    if (!isUiKebab(pageId)) continue
    if (!UI_PAGE_STATUS_VALUES.includes(uiAsString(status))) continue
    statuses[pageId] = uiAsString(status)
  }
  return statuses
}

/** 归一化目录清单读失败（非阻断：页面照常列出）。 */
function normalizeUiIndexError(raw) {
  if (!uiIsObject(raw)) return null
  return {
    code: uiAsString(raw.code) || 'SKETCH_INVALID',
    message: uiAsString(raw.message) || '目录清单读取失败。',
  }
}

/** 归一化清单响应（R-92 / R-93：增量 `parents` / `statuses` / `indexError`，页面字段不变）。 */
function normalizeUiPageList(value) {
  const record = uiIsObject(value) ? value : {}
  const statuses = normalizeUiPageStatuses(record.statuses)
  const pages = []
  for (const item of Array.isArray(record.pages) ? record.pages : []) {
    const summary = normalizeUiPageSummary(item, statuses)
    if (summary !== null) pages.push(summary)
  }
  return {
    pages,
    parents: normalizeUiPageParents(record.parents),
    statuses,
    indexError: normalizeUiIndexError(record.indexError),
  }
}

/**
 * 归一化技能条目（R-77：`/` 检索下拉的数据源）。
 * v0.66.0 / R-79 起实际逻辑在 kernel `skills.js`（与 tasks 共用同一份条目形状），这里只留能力内别名。
 */
function normalizeUiSkill(raw) {
  return normalizeSkillEntry(raw)
}

/** 归一化页面尺寸（R-101）：只认正整数宽高；坏形状 → null（页面照常打开）。 */
function normalizeUiSize(raw) {
  if (!uiIsObject(raw)) return null
  const width = Number(raw.width)
  const height = Number(raw.height)
  if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) return null
  return { width, height }
}

/** 归一化尺寸读失败（非阻断：页面照常打开，回落到声明 / 量测视口）。 */
function normalizeUiSizeError(raw) {
  if (!uiIsObject(raw)) return null
  return {
    code: uiAsString(raw.code) || 'SKETCH_INVALID',
    message: uiAsString(raw.message) || '尺寸结构不合法。',
  }
}

/** 归一化单页响应（坏旁注给 annotationsError；坏 HTML 仍返回文本 + invalid）。 */
function normalizeUiPageItem(value) {
  const record = uiIsObject(value) ? value : {}
  const page = uiIsObject(record.page) ? record.page : {}
  const annotationsError = uiIsObject(record.annotationsError)
    ? { code: uiAsString(record.annotationsError.code) || 'SKETCH_INVALID', message: uiAsString(record.annotationsError.message) || '旁注结构不合法。' }
    : null
  const skills = normalizeSkillList(record.skills)
  // 设计说明（R-99）：坏形状降级为 null；stale 以 host 判定为准，旧 host 时按页面摘要自己算。
  const notes = uiNormalizeNotes(record.notes)
  const pageDigest = uiAsString(page.digest)
  const notesError = uiIsObject(record.notesError)
    ? { code: uiAsString(record.notesError.code) || 'SKETCH_INVALID', message: uiAsString(record.notesError.message) || '说明结构不合法。' }
    : null
  return {
    page: {
      id: uiAsString(page.id),
      title: uiAsString(page.title),
      html: uiAsString(page.html),
      digest: uiAsString(page.digest),
      updatedAt: uiAsString(page.updatedAt),
      invalid: uiIsObject(page.invalid)
        ? { code: uiAsString(page.invalid.code) || 'SKETCH_INVALID', message: uiAsString(page.invalid.message) || '页面结构不合法。' }
        : null,
    },
    annotations: uiIsObject(record.annotations) ? record.annotations : null,
    annotationsDigest: uiAsString(record.annotationsDigest),
    annotationsUpdatedAt: uiAsString(record.annotationsUpdatedAt),
    annotationsError,
    // R-99：设计说明（只读旁路，不进入页面）
    notes,
    notesDigest: uiAsString(record.notesDigest),
    notesUpdatedAt: uiAsString(record.notesUpdatedAt),
    notesStale: record.notesStale === true || uiNotesStaleOf(notes, pageDigest),
    notesError,
    // R-101：页面尺寸（坏 / 缺 / 超限只给 sizeError，不阻断页面）
    size: normalizeUiSize(record.size),
    sizeDigest: uiAsString(record.sizeDigest),
    sizeUpdatedAt: uiAsString(record.sizeUpdatedAt),
    sizeError: normalizeUiSizeError(record.sizeError),
    // R-77：项目可引用的技能（缺读面 / 读失败时为空 + skillsError 说明；页面照常可读）。
    skills,
    skillsError: uiAsString(record.skillsError),
  }
}

/** 读清单（只读；缺目录时 host 返回空清单）。 */
function fetchUiPageList(input) {
  const settings = uiIsObject(input) ? input : {}
  return requestEnvelope(uiListPath(settings.projectPath), {
    method: 'GET',
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '读取页面清单失败',
  }).then(normalizeUiPageList)
}

/** 读单页（只读）。 */
function fetchUiPageItem(input) {
  const settings = uiIsObject(input) ? input : {}
  return requestEnvelope(uiItemPath(settings.projectPath, settings.id), {
    method: 'GET',
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '读取页面失败',
  }).then(normalizeUiPageItem)
}

/**
 * 保存旁注（只有用户点「保存」才调用；INV-5 收窄例外只覆盖 `.vibe-studio/sketch/*.annotations.json`）。
 * 两个 baseDigest：页面被 AI 改过 → 409 SKETCH_STALE；旁注被别的窗口改过 → 409 SKETCH_ANNOTATIONS_STALE。
 */
function saveUiAnnotations(input) {
  const settings = uiIsObject(input) ? input : {}
  return requestEnvelope(uiApiPath('saveAnnotations'), {
    method: 'POST',
    body: {
      projectPath: uiAsString(settings.projectPath),
      id: uiAsString(settings.id),
      annotations: settings.annotations,
      baseHtmlDigest: uiAsString(settings.baseHtmlDigest),
      baseAnnotationsDigest: uiAsString(settings.baseAnnotationsDigest),
    },
    fetchImpl: settings.fetchImpl,
    failureMessage: '保存注解失败',
  }).then((value) => {
    const record = uiIsObject(value) ? value : {}
    return { id: uiAsString(record.id), digest: uiAsString(record.digest), updatedAt: uiAsString(record.updatedAt) }
  })
}

/**
 * 保存 / 清除页面尺寸（R-101 / 提案 0100；只有用户点「应用 / 恢复默认」才调用）。
 * `size: null` = 删除本页 size.json；`baseSizeDigest` 来自上一次 item，冲突 → 409 SKETCH_SIZE_STALE。
 */
function saveUiSize(input) {
  const settings = uiIsObject(input) ? input : {}
  return requestEnvelope(uiApiPath('saveSize'), {
    method: 'POST',
    body: {
      projectPath: uiAsString(settings.projectPath),
      id: uiAsString(settings.id),
      size: settings.size === null || settings.size === undefined ? null : settings.size,
      baseSizeDigest: uiAsString(settings.baseSizeDigest),
    },
    fetchImpl: settings.fetchImpl,
    failureMessage: '保存尺寸失败',
  }).then((value) => {
    const record = uiIsObject(value) ? value : {}
    return {
      id: uiAsString(record.id),
      size: normalizeUiSize(record.size),
      digest: uiAsString(record.digest),
      updatedAt: uiAsString(record.updatedAt),
    }
  })
}

/**
 * 删除页面（R-76 / 提案 0072；INV-5 例外扩一格：只在用户两次点击后调用）。
 *
 * 带 `htmlDigest`（清单里那一版的摘要）：磁盘变了 → 409 SKETCH_STALE，刷新后重试，不会删掉 AI 刚写的新版本。
 * @returns {Promise<{ id: string, annotations: boolean, notes: boolean, size: boolean }>} annotations / notes / size = 是否连带删了
 */
function deleteUiPage(input) {
  const settings = uiIsObject(input) ? input : {}
  return requestEnvelope(uiApiPath('deletePage'), {
    method: 'POST',
    body: {
      projectPath: uiAsString(settings.projectPath),
      id: uiAsString(settings.id),
      htmlDigest: uiAsString(settings.htmlDigest),
    },
    fetchImpl: settings.fetchImpl,
    failureMessage: '删除页面失败',
  }).then((value) => {
    const record = uiIsObject(value) ? value : {}
    const deleted = uiIsObject(record.deleted) ? record.deleted : {}
    return {
      id: uiAsString(record.id),
      annotations: deleted.annotations === true,
      notes: deleted.notes === true,
      size: deleted.size === true,
    }
  })
}
