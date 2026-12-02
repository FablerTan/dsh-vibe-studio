/**
 * dsh-vibe-studio — skills 能力：HTTP 适配（client Model 层，R-107 / 提案 0105）
 *
 * 只把 host 的 canonical 路由包成函数；不归一化业务字段（归一化在 skill-view.js），
 * 不碰 React / DOM。所有失败都已经是 kernel 的 StudioApiError（带 code）。
 */

/** 拼 query（跳过空值）。 */
function withQuery(path, params) {
  const query = Object.entries(params === null || params === undefined ? {} : params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => encodeURIComponent(key) + '=' + encodeURIComponent(String(value)))
    .join('&')
  return query === '' ? path : path + '?' + query
}

const skillApi = {
  /** 中央库列表（含种子兜底条目）。 */
  readLibrary(options) {
    return requestEnvelope(SKILLS_PATHS.list, options)
  },
  /** 技能详情（文件树 / 版本摘要 / 模板归属 / 使用它的项目）。 */
  readSkill(id, options) {
    return requestEnvelope(withQuery(SKILLS_PATHS.item, { id }), options)
  },
  /** 单个文件内容（文本 utf8 / 二进制 base64）。 */
  readFile(id, rel, options) {
    return requestEnvelope(withQuery(SKILLS_PATHS.file, { id, rel }), options)
  },
  /** 版本列表（不带 version）或单版本（带 version；可选 rel 取快照里的文件）。 */
  readVersion(id, version, options) {
    return requestEnvelope(withQuery(SKILLS_PATHS.version, { id, version }), options)
  },
  /** 项目技能四态（需要项目绝对路径）。 */
  readProject(path, options) {
    return requestEnvelope(withQuery(SKILLS_PATHS.project, { path }), options)
  },
  /** 模板归属目录（现有技能声明了哪些模板）。 */
  readCatalog(options) {
    return requestEnvelope(SKILLS_PATHS.catalog, options)
  },
  create(input) {
    return requestEnvelope(SKILLS_PATHS.create, { method: 'POST', body: input })
  },
  importSeed(input) {
    return requestEnvelope(SKILLS_PATHS.importSeed, { method: 'POST', body: input })
  },
  save(input) {
    return requestEnvelope(SKILLS_PATHS.save, { method: 'POST', body: input })
  },
  mkdir(input) {
    return requestEnvelope(SKILLS_PATHS.mkdir, { method: 'POST', body: input })
  },
  rename(input) {
    return requestEnvelope(SKILLS_PATHS.rename, { method: 'POST', body: input })
  },
  remove(input) {
    return requestEnvelope(SKILLS_PATHS.remove, { method: 'DELETE', body: input })
  },
  assign(input) {
    return requestEnvelope(SKILLS_PATHS.assign, { method: 'POST', body: input })
  },
  restore(input) {
    return requestEnvelope(SKILLS_PATHS.restore, { method: 'POST', body: input })
  },
  link(input) {
    return requestEnvelope(SKILLS_PATHS.link, { method: 'POST', body: input })
  },
  unlink(input) {
    return requestEnvelope(SKILLS_PATHS.unlink, { method: 'POST', body: input })
  },
  convert(input) {
    return requestEnvelope(SKILLS_PATHS.convert, { method: 'POST', body: input })
  },
  /** 存量副本批量转为链接（R-117）：`apply !== true` 只出计划，不写盘。 */
  migrate(input) {
    return requestEnvelope(SKILLS_PATHS.migrate, { method: 'POST', body: input })
  },
}
