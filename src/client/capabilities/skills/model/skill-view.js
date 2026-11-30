/**
 * dsh-vibe-studio — skills 能力：读面归一与展示口径（client Model 层，R-107 / 提案 0105）
 *
 * 纯函数：坏值降级、字段取形、字节 / 时间 / 状态文案。判定（四态、摘要、版本是否可恢复）在 host，
 * 这里只把 host 的结论翻成视图要的形状，**不重算语义**（INV-1）。
 */

/** 非负整数兜底。 */
function skillCountOf(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0
}

/** 字节数 → 可读文本（1 位小数；0 给 0 B）。 */
function bytesTextOf(value) {
  const bytes = skillCountOf(value)
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / 1024 / 1024).toFixed(1) + ' MB'
}

/** ISO 时间 → 本地可读（坏值原样返回空串）。 */
function timeTextOf(value) {
  const text = asString(value)
  if (text === '') return ''
  const date = new Date(text)
  if (Number.isNaN(date.getTime())) return text
  try {
    return date.toLocaleString('zh-CN', { hour12: false })
  } catch {
    return text
  }
}

/** 技能列表 / 详情共用的头部字段。 */
function normalizeSkill(raw) {
  const entry = asRecord(raw)
  if (entry === undefined) return null
  const id = asString(entry.id).trim()
  if (id === '') return null
  const templates = Array.isArray(entry.templates)
    ? entry.templates.filter((value) => typeof value === 'string' && value.trim() !== '').map((value) => value.trim())
    : []
  return {
    id,
    name: asString(entry.name).trim() === '' ? id : asString(entry.name).trim(),
    description: asString(entry.description).trim(),
    whenToUse: asString(entry.whenToUse).trim(),
    version: asString(entry.version).trim(),
    source: entry.source === 'seed' ? 'seed' : 'user',
    editable: entry.editable === true,
    templates,
    fileCount: skillCountOf(entry.fileCount),
    bytes: skillCountOf(entry.bytes),
    digest: asString(entry.digest),
    versionCount: skillCountOf(entry.versionCount),
    versionBytes: skillCountOf(entry.versionBytes),
    updatedAt: asString(entry.updatedAt),
  }
}

/** 文件树条目归一（目录 / 文件 / 符号链接；坏条目跳过）。 */
function normalizeTreeEntry(raw, index) {
  const entry = asRecord(raw)
  if (entry === undefined) return null
  const rel = asString(entry.rel).trim()
  if (rel === '') return null
  const type = entry.type === 'dir' || entry.type === 'symlink' ? entry.type : 'file'
  const name = rel.split('/').pop() ?? rel
  return {
    key: rel + ':' + String(index),
    rel,
    name,
    type,
    depth: rel.split('/').length - 1,
    size: skillCountOf(entry.size),
    binary: entry.binary === true,
  }
}

function normalizeTree(raw) {
  return (Array.isArray(raw) ? raw : []).map((entry, index) => normalizeTreeEntry(entry, index)).filter((entry) => entry !== null)
}

/** 版本摘要归一（列表 / diff 共用）。 */
function normalizeVersion(raw) {
  const entry = asRecord(raw)
  if (entry === undefined) return null
  const version = asString(entry.version).trim()
  if (version === '') return null
  const counts = asRecord(entry.counts) ?? {}
  return {
    version,
    createdAt: asString(entry.createdAt),
    operator: entry.operator === 'agent' ? 'agent' : 'user',
    reason: asString(entry.reason),
    action: asString(entry.action),
    parent: asString(entry.parent),
    restoredFrom: asString(entry.restoredFrom),
    digest: asString(entry.digest),
    counts: {
      added: skillCountOf(counts.added),
      modified: skillCountOf(counts.modified),
      deleted: skillCountOf(counts.deleted),
      total: skillCountOf(counts.total),
    },
    bytes: skillCountOf(entry.bytes),
    snapshotBytes: skillCountOf(entry.snapshotBytes),
    fileCount: skillCountOf(entry.fileCount),
  }
}

/** 「这个技能在某个项目里」的归一。 */
function normalizeUse(raw) {
  const entry = asRecord(raw)
  if (entry === undefined) return null
  const path = asString(entry.path).trim()
  if (path === '') return null
  const state = ['linked', 'copy', 'missing', 'broken'].includes(asString(entry.state)) ? asString(entry.state) : 'missing'
  return {
    path,
    id: asString(entry.id).trim(),
    name: asString(entry.name).trim() === '' ? path : asString(entry.name).trim(),
    template: asString(entry.template).trim(),
    state,
    version: asString(entry.version).trim(),
    linkTarget: asString(entry.linkTarget),
  }
}

/** 项目技能四态视图（`GET /skills/project`）。 */
function normalizeProjectView(raw) {
  const entry = asRecord(raw)
  if (entry === undefined) return null
  const entries = (Array.isArray(entry.entries) ? entry.entries : [])
    .map((item) => normalizeUse({ ...(asRecord(item) ?? {}), path: asString(asRecord(item)?.path) || asString(entry.path) }))
    .filter((item) => item !== null)
  return {
    path: asString(entry.path),
    id: asString(entry.id),
    name: asString(entry.name),
    template: asString(entry.template),
    dir: asString(entry.dir),
    // R-110 / 提案 0108：落点可以是任意目录，页面要显示解析出的绝对路径与是否存在。
    skillsDir: asString(entry.skillsDir),
    managed: entry.managed === true,
    exists: entry.exists === true,
    mode: asString(entry.mode) === 'link' ? 'link' : (asString(entry.mode) === 'copy' ? 'copy' : (asString(entry.mode) === 'mixed' ? 'mixed' : 'none')),
    entries,
    available: (Array.isArray(entry.available) ? entry.available : []).filter((id) => typeof id === 'string' && id !== ''),
    error: asString(entry.error),
  }
}

/** 文件内容归一（文本 / 二进制 / 超内联上限）。 */
function normalizeFileContent(raw) {
  const entry = asRecord(raw)
  if (entry === undefined) return null
  const rel = asString(entry.rel).trim()
  if (rel === '') return null
  const binary = entry.binary === true
  return {
    rel,
    size: skillCountOf(entry.size),
    binary,
    digest: asString(entry.digest),
    inline: entry.inline !== false,
    encoding: binary ? 'base64' : 'utf8',
    content: asString(entry.content),
    truncated: entry.truncated === true,
  }
}

/** 单版本详情归一（manifest + diff + 指定文件）。 */
function normalizeVersionDetail(raw) {
  const entry = asRecord(raw)
  if (entry === undefined) return null
  const manifest = asRecord(entry.manifest)
  const diff = asRecord(entry.diff)
  const files = (Array.isArray(diff?.files) ? diff.files : []).map((file) => {
    const item = asRecord(file) ?? {}
    return {
      rel: asString(item.rel),
      status: ['added', 'modified', 'deleted'].includes(asString(item.status)) ? asString(item.status) : 'modified',
      binary: item.binary === true,
      added: skillCountOf(item.added),
      removed: skillCountOf(item.removed),
      lines: (Array.isArray(item.lines) ? item.lines : []).map((line) => ({
        op: ['+', '-', ' '].includes(asString(asRecord(line)?.op)) ? asString(asRecord(line)?.op) : ' ',
        text: asString(asRecord(line)?.text),
      })),
      truncated: item.truncated === true,
    }
  })
  return {
    version: asString(entry.version),
    totalBytes: skillCountOf(entry.totalBytes),
    manifest: manifest === undefined
      ? null
      : {
        version: asString(manifest.version),
        createdAt: asString(manifest.createdAt),
        operator: manifest.operator === 'agent' ? 'agent' : 'user',
        reason: asString(manifest.reason),
        action: asString(manifest.action),
        restoredFrom: asString(manifest.restoredFrom),
        counts: normalizeVersion(manifest)?.counts ?? { added: 0, modified: 0, deleted: 0, total: 0 },
        files: (Array.isArray(manifest.files) ? manifest.files : []).map((file) => ({
          rel: asString(asRecord(file)?.rel),
          status: asString(asRecord(file)?.status),
          size: skillCountOf(asRecord(file)?.size),
          binary: asRecord(file)?.binary === true,
        })).filter((file) => file.rel !== ''),
      },
    diff: files,
    diffTruncated: diff?.truncated === true,
    file: normalizeFileContent(entry.file),
  }
}

/** 四态展示口径。 */
function skillStateMetaOf(state) {
  return SKILL_PROJECT_STATE_META[asString(state)] ?? SKILL_PROJECT_STATE_META.missing
}

/** 来源展示口径。 */
function skillSourceMetaOf(source) {
  return SKILL_SOURCE_META[asString(source)] ?? SKILL_SOURCE_META.seed
}

/** 操作者文案。 */
function skillOperatorTextOf(operator) {
  return SKILL_OPERATOR_META[asString(operator)] ?? '用户'
}

/** 版本动作文案。 */
function skillActionTextOf(action) {
  const map = {
    create: '新建技能',
    import: '从种子导入',
    save: '保存文件',
    append: '追加内容',
    'create-file': '新建文件',
    mkdir: '新建目录',
    rename: '重命名',
    'rename-skill': '重命名技能',
    delete: '删除条目',
    'delete-skill': '删除技能',
    restore: '恢复版本',
  }
  const key = asString(action)
  return map[key] ?? (key === '' ? '写入' : key)
}

/** 变更摘要（+2 / ~1 / -3）。 */
function skillChangeTextOf(counts) {
  const value = asRecord(counts) ?? {}
  const parts = []
  if (skillCountOf(value.added) > 0) parts.push('+' + skillCountOf(value.added))
  if (skillCountOf(value.modified) > 0) parts.push('~' + skillCountOf(value.modified))
  if (skillCountOf(value.deleted) > 0) parts.push('-' + skillCountOf(value.deleted))
  return parts.length === 0 ? '无文件变化' : parts.join(' ')
}

/** 相对路径的展示名（详情头用）。 */
function skillRelLabelOf(rel) {
  const text = asString(rel)
  const parts = text.split('/')
  return parts[parts.length - 1] ?? text
}
