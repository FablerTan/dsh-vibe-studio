/**
 * dsh-vibe-studio — client Model：计划预览的呈现数据（只读）
 *
 * host 的 plan 结果原样进来，这里只做「展示所需的结构化」：文件树行、写入 / 跳过 / 冲突统计、
 * git 动作与警告列表。**不复制引擎的判定**：哪些文件要写、跳过理由、摘要都由 host 算（INV-1），
 * 面板只负责画出来。
 *
 * v0.24.0（R-31）：同名但内容不同的文件由 host 标成 `conflict`，并带 `writable`（false = 不是普通
 * 文件、不可覆盖）；这里只拆出统计与可勾选清单，**不自己读盘、不比内容**（INV-1）。
 */

/** 文件动作 → 展示文案与色调（未知动作原样显示）。 */
const FILE_ACTION_META = {
  write: { label: '新建', tone: 'ok' },
  skip: { label: '跳过', tone: 'muted' },
  conflict: { label: '冲突', tone: 'warn' },
  link: { label: '链接', tone: 'ok' },
  update: { label: '更新', tone: 'warn' },
}

function fileActionMeta(action) {
  const meta = FILE_ACTION_META[action]
  if (meta !== undefined) return meta
  return { label: asString(action) || '未知', tone: 'muted' }
}

/** 归一化 host 的计划（坏条目跳过；结构缺失时给安全的默认值）。 */
function normalizePlan(payload) {
  const record = asRecord(payload)
  if (record === undefined) return null
  const files = []
  for (const item of Array.isArray(record.files) ? record.files : []) {
    const file = asRecord(item)
    if (file === undefined) continue
    const rel = asString(file.rel)
    if (rel === '') continue
    const action = asString(file.action) || 'write'
    const meta = fileActionMeta(action)
    // writable 只对冲突项有意义（host 给事实）；缺省 true = 普通文件、可覆盖。
    files.push({ rel, action, label: meta.label, tone: meta.tone, reason: asString(file.reason), writable: file.writable !== false })
  }
  const links = []
  for (const item of Array.isArray(record.links) ? record.links : []) {
    const link = asRecord(item)
    if (link === undefined) continue
    const rel = asString(link.rel)
    if (rel === '') continue
    const action = asString(link.action) || 'write'
    const target = asString(link.target)
    links.push({
      rel,
      target,
      action,
      label: action === 'skip' ? '跳过' : '链接',
      tone: action === 'skip' ? 'muted' : 'ok',
      reason: target === '' ? '' : '-> ' + target,
    })
  }
  const manifest = asRecord(record.manifest) ?? {}
  const git = asRecord(record.git) ?? {}
  const variables = asRecord(record.variables) ?? {}
  return {
    id: asString(record.id),
    displayName: asString(record.displayName),
    target: asString(record.target),
    template: asString(record.template),
    digest: asString(record.digest),
    createdAt: asString(variables.createdAt),
    files,
    links,
    skills: asStringList(record.skills),
    manifestAction: asString(manifest.action) || 'write',
    git: { enabled: git.enabled === true, init: git.init === true, hook: git.hook === true },
    warnings: asStringList(record.warnings),
  }
}

/**
 * 写入 / 跳过 / 冲突统计。
 * `skip` 只算「安全跳过」（内容一致 / 已存在等），**不含冲突**；冲突单独一项（R-31）。
 * links 仍只有 write / skip（符号链接不提供覆盖，§2 非目标）。
 */
function planStats(plan) {
  const files = plan !== null && plan !== undefined && Array.isArray(plan.files) ? plan.files : []
  const links = plan !== null && plan !== undefined && Array.isArray(plan.links) ? plan.links : []
  let write = 0
  let conflict = 0
  for (const entry of files) {
    if (entry.action === 'write') write += 1
    else if (entry.action === 'conflict') conflict += 1
  }
  for (const entry of links) {
    if (entry.action === 'write') write += 1
  }
  const total = files.length + links.length
  return { write, skip: total - write - conflict, conflict, total }
}

/**
 * 计划里的冲突项清单（只取 action === 'conflict'）：`{ rel, reason, writable }`。
 * 纯展示数据；是否真覆盖由 host 在 apply 时按白名单与摘要复核（INV-1 / INV-5）。
 */
function conflictsOf(plan) {
  const files = plan !== null && plan !== undefined && Array.isArray(plan.files) ? plan.files : []
  const out = []
  for (const file of files) {
    if (file === null || typeof file !== 'object' || file.action !== 'conflict') continue
    const rel = asString(file.rel)
    if (rel === '') continue
    out.push({ rel, reason: asString(file.reason), writable: file.writable !== false })
  }
  return out
}

/** 由相对路径列表构造目录树（纯函数，探针直接断言）。 */
function buildFileTree(files) {
  const root = { name: '', path: '', children: [], file: null }
  for (const file of files) {
    const parts = file.rel.split('/')
    let node = root
    let path = ''
    for (const part of parts) {
      path = path === '' ? part : path + '/' + part
      let child = node.children.find((item) => item.name === part)
      if (child === undefined) {
        child = { name: part, path, children: [], file: null }
        node.children.push(child)
      }
      node = child
    }
    node.file = file
  }
  return root.children
}

function flattenTree(nodes, depth, out) {
  for (const node of nodes) {
    const file = node.file
    out.push({
      key: node.path,
      name: node.name,
      path: node.path,
      depth,
      isDir: node.children.length > 0,
      action: file === null ? '' : file.action,
      label: file === null ? '' : file.label,
      tone: file === null ? 'muted' : file.tone,
      reason: file === null ? '' : file.reason,
    })
    flattenTree(node.children, depth + 1, out)
  }
  return out
}

/** 计划 → 拍平的行（View 按 depth 缩进渲染，探针按数组断言）。 */
function planRows(plan) {
  const files = plan !== null && plan !== undefined && Array.isArray(plan.files) ? plan.files : []
  const links = plan !== null && plan !== undefined && Array.isArray(plan.links) ? plan.links : []
  return flattenTree(buildFileTree([...files, ...links]), 0, [])
}
