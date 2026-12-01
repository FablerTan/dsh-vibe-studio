/**
 * dsh-vibe-studio — skills 能力的 operation 层（host Controller 层，R-107 / 提案 0105）
 *
 * 三组作用域，参数形状 / 校验 / 错误码只有这一份（INV-7：页面动作与 agent 工具共用）：
 *  - **库作用域**：列表 / 详情 / 文件内容 / 版本 / 新建 / 导入 / 保存 / 目录 / 重命名 / 删除 / 归属 / 恢复；
 *  - **项目作用域**：项目技能四态 / 安装 / 移除 / 副本↔链接转换 / 存量副本批量迁移（项目清单与落点由组合根注入，
 *    能力之间零 import）；
 *  - **agent 作用域**：在项目会话里读写**已链接**技能；三重门控（`agentSkillWrite` + 被管理项目 + 已链接技能），
 *    `reason` 必填且 ≥ 8 个字符，带 `baseDigest` 乐观并发。
 *
 * 所有写动作都先快照再落盘（versions.js），失败回滚；错误一律 `modelError`（错误码表在 index.js）。
 */
import { modelError } from '../../../kernel/errors.js'
import { agentCwdOf } from '../../../kernel/session.js'
import {
  listLibrary,
  readSkillDetail,
  readSkillFile,
  readCatalog,
  resolveSkillDir,
} from '../model/library.js'
import {
  assignTemplates,
  createDirectory,
  createSkill,
  deleteEntry,
  importSeed,
  renameEntry,
  restoreVersion,
  writeSkillFile,
} from '../model/library-write.js'
import {
  readProjectSkills,
  readSkillProjects,
  installIntoProject,
  removeFromProject,
  convertProjectSkill,
  readProjectModes,
  migrateProjectSkills,
} from '../model/project-links.js'
import { listVersions, readSnapshotFile, readVersionManifest, versionDiff } from '../model/versions.js'

/** 写入原因的最小长度（提案 0105 拍板：≥ 8 个字符）。 */
export const REASON_MIN_LENGTH = 8

/** 原因最大长度（版本清单 / 回执里别塞长文）。 */
export const REASON_MAX_LENGTH = 500

/** 版本列表默认 / 最大条数。 */
const VERSION_LIST_LIMIT = 50

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function asString(value) {
  return typeof value === 'string' ? value : ''
}

/** 必填字符串（去空白后非空）。 */
function requiredString(value, field) {
  const text = asString(value).trim()
  if (text === '') throw modelError('INVALID_INPUT', field + ' 必须是非空字符串。')
  return text
}

/** 写入原因：agent 写必填且 ≥ 8 字符；页面写可选（缺省由调用方给默认文案）。 */
export function normalizeReason(value, options = {}) {
  const text = asString(value).trim()
  const required = options.required === true
  if (text === '') {
    if (required) {
      throw modelError('SKILL_REASON_REQUIRED', '写技能必须写明原因（至少 ' + REASON_MIN_LENGTH + ' 个字符）：为什么改、改了什么。')
    }
    return ''
  }
  if (text.length < REASON_MIN_LENGTH) {
    if (required) {
      throw modelError('SKILL_REASON_REQUIRED', '原因太短：至少 ' + REASON_MIN_LENGTH + ' 个字符，写清为什么改。')
    }
    return text.slice(0, REASON_MAX_LENGTH)
  }
  return text.slice(0, REASON_MAX_LENGTH)
}

/** 摘要必填（写入并发校验的唯一凭据）。 */
function requiredDigest(value) {
  const text = asString(value).trim()
  if (text === '') throw modelError('SKILL_STALE', '缺少内容摘要：请刷新技能详情后重试。')
  return text
}

/**
 * @param {{
 *   contentRootOf: () => string,
 *   projectsOf?: () => Promise<Array<Record<string, any>>>,
 *   projectTargetOf?: (path: string) => Promise<Record<string, any>>,
 *   agentSkillWrite?: () => boolean,
 *   workingDirectoryOf?: () => any,
 *   warn?: (message: string, error?: unknown) => void,
 * }} deps
 */
export function createOperations(deps) {
  const record = asRecord(deps)
  const contentRootOf = typeof record.contentRootOf === 'function' ? record.contentRootOf : () => ''
  const projectsOf = typeof record.projectsOf === 'function' ? record.projectsOf : async () => []
  const projectTargetOf = typeof record.projectTargetOf === 'function' ? record.projectTargetOf : async () => ({ ok: false, code: 'SKILL_PROJECT_NOT_FOUND', message: '项目能力不可用。' })
  const agentSkillWrite = typeof record.agentSkillWrite === 'function' ? record.agentSkillWrite : () => false
  const workingDirectoryOf = typeof record.workingDirectoryOf === 'function' ? record.workingDirectoryOf : () => undefined
  const warn = typeof record.warn === 'function' ? record.warn : () => {}

  const contentRoot = () => {
    const root = asString(contentRootOf()).trim()
    if (root === '') throw modelError('SKILL_INVALID', '没有可用的用户资源根。')
    return root
  }

  /** 解析技能落点（注入的 projects operation；失败给稳定错误码）。落点可以是任意目录（R-110）。 */
  async function projectOf(path) {
    const target = requiredString(path, 'path')
    let info
    try {
      info = await projectTargetOf(target)
    } catch (error) {
      warn('解析技能落点失败', error)
      throw modelError('SKILL_TARGET_NOT_FOUND', '解析技能落点失败；确认这个目录存在且可读。')
    }
    const value = asRecord(info)
    if (value.ok !== true) {
      throw modelError(asString(value.code) || 'SKILL_TARGET_NOT_FOUND', asString(value.message) || '这个目录不是可用的技能落点。')
    }
    return value
  }

  /** 项目技能详情（含「这个技能在哪些项目里」）。 */
  async function libraryItem(input) {
    const request = asRecord(input)
    const id = requiredString(request.id, 'id')
    const detail = await readSkillDetail(contentRoot(), id)
    let projects = []
    try {
      const list = await projectsOf()
      projects = await readSkillProjects({ contentRoot: contentRoot(), id, projects: Array.isArray(list) ? list : [] })
    } catch (error) {
      warn('读取项目使用情况失败（技能详情照常返回）', error)
    }
    return { ...detail, projects }
  }

  /** 版本列表 / 单版本（含 diff 与指定文件内容）。 */
  async function libraryVersion(input) {
    const request = asRecord(input)
    const id = requiredString(request.id, 'id')
    const version = asString(request.version).trim()
    if (version === '') {
      const listed = await listVersions(contentRoot(), id)
      return { id, versions: listed.versions.slice(0, VERSION_LIST_LIMIT), totalBytes: listed.totalBytes, version: '', manifest: null, diff: null, file: null }
    }
    const listed = await listVersions(contentRoot(), id)
    const summary = listed.versions.find((entry) => entry.version === version)
    if (summary === undefined) throw modelError('SKILL_VERSION_NOT_FOUND', '这个版本不存在或清单损坏。')
    const manifest = await readVersionManifest(contentRoot(), id, version)
    if (manifest === null) throw modelError('SKILL_VERSION_NOT_FOUND', '这个版本的清单损坏。')
    let diff = null
    if (asString(request.diff) !== 'none') {
      try {
        diff = await versionDiff(contentRoot(), id, manifest)
      } catch (error) {
        warn('计算版本差异失败（只返回清单）', error)
      }
    }
    let file = null
    const rel = asString(request.rel).trim()
    if (rel !== '') {
      const found = await readSnapshotFile(contentRoot(), id, version, rel)
      if (found !== null) {
        file = {
          rel: found.rel,
          size: found.size,
          binary: found.binary,
          encoding: found.binary ? 'base64' : 'utf8',
          content: found.binary ? found.content.toString('base64') : found.content.toString('utf8'),
        }
      }
    }
    return { id, versions: [], totalBytes: listed.totalBytes, version, manifest: { ...manifest, files: manifest.files }, diff, file }
  }

  /** 页面写入的默认原因（用户没填时用，保证版本清单可读）。 */
  function pageReasonOf(value, action, rel) {
    const reason = normalizeReason(value, { required: false })
    if (reason !== '') return reason
    const target = rel === undefined || rel === '' ? '技能目录' : rel
    return '用户在技能页' + action + '（' + target + '）'
  }

  /**
   * 解析 agent 所在技能落点（三重门控的第一、二重）。`when` 与各 agent operation 共用；
   * 失败抛 modelError，由调用方（工具的 `when` / `execute`）兜住。
   * 落点可以是任意目录（R-110）：不再要求 `vibe-studio.json`。
   * @param {{ agent?: any, signal?: any }} exec
   */
  async function agentContextOf(exec) {
    if (agentSkillWrite() !== true) {
      throw modelError('SKILL_AGENT_DISABLED', 'agent 回写技能已关闭（插件设置里可开启 agentSkillWrite）。')
    }
    const cwd = await agentCwdOf(asRecord(exec).agent, workingDirectoryOf, asRecord(exec).signal)
    if (cwd === '') throw modelError('SKILL_NOT_IN_PROJECT', '当前会话没有工作目录，无法定位技能落点。')
    const project = await projectOf(cwd)
    const view = await readProjectSkills({ project, contentRoot: contentRoot() })
    return {
      project: {
        path: asString(project.path),
        id: asString(project.id),
        name: asString(project.name),
        template: asString(project.template),
        managed: project.managed === true,
        dir: asString(project.skillsDir),
      },
      entries: view.entries,
    }
  }

  return {
    // —— 库作用域 ——
    async libraryList() {
      const listed = await listLibrary(contentRoot())
      return { root: 'skills', skills: listed.skills, catalogError: listed.catalogError }
    },

    libraryItem,

    async libraryFile(input) {
      const request = asRecord(input)
      return await readSkillFile(contentRoot(), requiredString(request.id, 'id'), asString(request.rel))
    },

    libraryVersion,

    async libraryCatalog() {
      const catalog = await readCatalog(contentRoot())
      return { templates: [...catalog.templatesById.entries()].map(([id, templates]) => ({ id, templates })), error: catalog.error }
    },

    async libraryCreate(input) {
      const request = asRecord(input)
      const id = requiredString(request.id, 'id')
      return await createSkill({
        contentRoot: contentRoot(),
        id,
        name: asString(request.name),
        description: asString(request.description),
        templates: request.templates,
        operator: 'user',
        reason: pageReasonOf(request.reason, '新建技能', id),
      })
    },

    async libraryImport(input) {
      const request = asRecord(input)
      const id = requiredString(request.id, 'id')
      return await importSeed({
        contentRoot: contentRoot(),
        id,
        operator: 'user',
        reason: pageReasonOf(request.reason, '导入种子', id),
      })
    },

    async librarySave(input) {
      const request = asRecord(input)
      const id = requiredString(request.id, 'id')
      const rel = requiredString(request.rel, 'rel')
      const baseDigest = requiredDigest(request.baseDigest)
      const encoding = request.encoding === 'base64' ? 'base64' : 'utf8'
      return await writeSkillFile({
        contentRoot: contentRoot(),
        id,
        rel,
        content: asString(request.content),
        encoding,
        append: request.append === true,
        createOnly: request.createOnly === true,
        baseDigest,
        operator: request.operator === 'agent' ? 'agent' : 'user',
        reason: pageReasonOf(request.reason, request.createOnly === true ? '新建文件' : '保存文件', rel),
        action: request.createOnly === true ? 'create' : (request.append === true ? 'append' : 'save'),
      })
    },

    async libraryMkdir(input) {
      const request = asRecord(input)
      const id = requiredString(request.id, 'id')
      const rel = requiredString(request.rel, 'rel')
      return await createDirectory({
        contentRoot: contentRoot(),
        id,
        rel,
        baseDigest: requiredDigest(request.baseDigest),
        operator: 'user',
        reason: pageReasonOf(request.reason, '新建目录', rel),
      })
    },

    async libraryRename(input) {
      const request = asRecord(input)
      const id = requiredString(request.id, 'id')
      return await renameEntry({
        contentRoot: contentRoot(),
        id,
        from: asString(request.from),
        to: requiredString(request.to, 'to'),
        baseDigest: requiredDigest(request.baseDigest),
        operator: 'user',
        reason: pageReasonOf(request.reason, '重命名', asString(request.from) || id),
      })
    },

    async libraryDelete(input) {
      const request = asRecord(input)
      const id = requiredString(request.id, 'id')
      return await deleteEntry({
        contentRoot: contentRoot(),
        id,
        rel: asString(request.rel),
        baseDigest: requiredDigest(request.baseDigest),
        operator: 'user',
        reason: pageReasonOf(request.reason, asString(request.rel) === '' ? '删除技能' : '删除文件', asString(request.rel)),
      })
    },

    async libraryAssign(input) {
      const request = asRecord(input)
      return await assignTemplates({ contentRoot: contentRoot(), id: requiredString(request.id, 'id'), templates: request.templates })
    },

    async libraryRestore(input) {
      const request = asRecord(input)
      const id = requiredString(request.id, 'id')
      return await restoreVersion({
        contentRoot: contentRoot(),
        id,
        version: requiredString(request.version, 'version'),
        baseDigest: requiredDigest(request.baseDigest),
        operator: 'user',
        reason: pageReasonOf(request.reason, '恢复版本', asString(request.version)),
      })
    },

    // —— 项目作用域 ——
    async projectView(input) {
      const request = asRecord(input)
      const project = await projectOf(request.path)
      return await readProjectSkills({ project, contentRoot: contentRoot() })
    },

    async projectInstall(input) {
      const request = asRecord(input)
      const project = await projectOf(request.path)
      return await installIntoProject({ project, contentRoot: contentRoot(), id: requiredString(request.id, 'id'), mode: request.mode === 'copy' ? 'copy' : 'link' })
    },

    async projectRemove(input) {
      const request = asRecord(input)
      const project = await projectOf(request.path)
      return await removeFromProject({ project, contentRoot: contentRoot(), id: requiredString(request.id, 'id') })
    },

    async projectConvert(input) {
      const request = asRecord(input)
      const project = await projectOf(request.path)
      return await convertProjectSkill({
        project,
        contentRoot: contentRoot(),
        id: requiredString(request.id, 'id'),
        to: request.to === 'copy' ? 'copy' : 'link',
        force: request.force === true,
      })
    },

    /** 项目发放模式（轻量四态：只 lstat，不读正文；给项目设置页显示用）。 */
    async projectModes(input) {
      const request = asRecord(input)
      const project = await projectOf(request.path)
      return await readProjectModes({ project, contentRoot: contentRoot() })
    },

    /**
     * 存量副本批量迁移：`apply !== true` 只出计划（含软链接平台探测结果），
     * `apply: true` 才开始转（有本项目定制的副本必须 `force`，转换前会自动备份）。
     */
    async projectMigrate(input) {
      const request = asRecord(input)
      const project = await projectOf(request.path)
      return await migrateProjectSkills({
        project,
        contentRoot: contentRoot(),
        ids: Array.isArray(request.ids) ? request.ids : [],
        force: request.force === true,
        apply: request.apply === true,
      })
    },

    // —— agent 作用域 ——
    agentProject: agentContextOf,

    /** agent：列当前项目已链接技能。 */
    async agentList(exec) {
      const context = await agentContextOf(exec)
      const linked = context.entries.filter((entry) => entry.state === 'linked')
      return {
        project: context.project,
        skills: linked.map((entry) => ({
          id: entry.id,
          name: entry.name,
          version: entry.version,
          digest: entry.digest,
        })),
        note: linked.length === 0 ? '这个技能落点还没有已链接的技能；请先在技能页「项目」里安装为链接。' : '',
      }
    },

    /** agent：读一个技能（树 + 指定文件内容）。 */
    async agentGet(input, exec) {
      const request = asRecord(input)
      const context = await agentContextOf(exec)
      const id = requiredString(request.id, 'id')
      const entry = context.entries.find((item) => item.id === id)
      if (entry === undefined) {
        // 中央库有、项目没装：引导先装链接；中央库也没有才是真的找不到（两种拒绝口径分开）。
        if ((await resolveSkillDir(contentRoot(), id)) !== '') {
          throw modelError('SKILL_NOT_LINKED', '这个技能还没装到当前技能落点；请先在技能页「项目」里安装为链接。')
        }
        throw modelError('SKILL_NOT_FOUND', '中央库里没有这个技能。')
      }
      if (entry.state !== 'linked') throw modelError('SKILL_NOT_LINKED', '这个技能在这个落点里是副本（copy），不是链接；agent 只写链接模式的技能。')
      const detail = await readSkillDetail(contentRoot(), id)
      let file = null
      const rel = asString(request.rel).trim()
      if (rel !== '') file = await readSkillFile(contentRoot(), id, rel)
      return { project: context.project, skill: { id, name: detail.name, version: detail.version, digest: detail.digest }, tree: detail.tree, file }
    },

    /**
     * agent：写一个技能文件（写 / 追加 / 新建 / 删除 / 重命名 / 二进制）。
     * `reason` 必填且 ≥ 8 字符；只允许已链接技能；`baseDigest` 缺失按「不校验并发」处理。
     */
    async agentWrite(input, exec) {
      const request = asRecord(input)
      const context = await agentContextOf(exec)
      const id = requiredString(request.id, 'id')
      const entry = context.entries.find((item) => item.id === id)
      if (entry === undefined) {
        if ((await resolveSkillDir(contentRoot(), id)) !== '') {
          throw modelError('SKILL_NOT_LINKED', '这个技能还没装到当前技能落点；请先在技能页「项目」里安装为链接。')
        }
        throw modelError('SKILL_NOT_FOUND', '中央库里没有这个技能。')
      }
      if (entry.state !== 'linked') throw modelError('SKILL_NOT_LINKED', '这个技能在这个落点里是副本（copy），不是链接；agent 只写链接模式的技能。')
      const reason = normalizeReason(request.reason, { required: true })
      const action = asString(request.action) || 'write'
      const rel = asString(request.rel).trim()
      const baseDigest = asString(request.baseDigest).trim()
      const digest = baseDigest === '' ? entry.digest : baseDigest
      const common = { contentRoot: contentRoot(), id, baseDigest: digest, operator: 'agent', reason }
      let result
      if (action === 'delete') {
        result = await deleteEntry({ ...common, rel })
      } else if (action === 'rename') {
        result = await renameEntry({ ...common, from: rel, to: requiredString(request.to, 'to') })
      } else {
        if (rel === '') throw modelError('SKILL_PATH_INVALID', '缺少要写的文件路径（rel）。')
        result = await writeSkillFile({
          ...common,
          rel,
          content: asString(request.content),
          encoding: request.encoding === 'base64' ? 'base64' : 'utf8',
          append: action === 'append',
          createOnly: action === 'create',
          action: action === 'append' ? 'append' : (action === 'create' ? 'create' : 'save'),
        })
      }
      return {
        project: context.project,
        skill: id,
        action: result.action,
        rel: result.rel ?? rel,
        version: result.version,
        digest: result.digest,
        reason,
        note: '已写入中央库；所有链接到这个技能的项目下一次会话看到新内容。误写可在技能页「版本」里恢复。',
      }
    },

    /**
     * 工具可见性（`when`）：开关开 + 能解析出技能落点 + **落点里至少一个链接技能**。
     * R-110 / 提案 0108 §6 的收紧点：只有副本（copy）的落点不再出现工具（以前会出现但写不了）。
     */
    async agentVisible(exec) {
      if (agentSkillWrite() !== true) return false
      try {
        const context = await agentContextOf(exec)
        return context.entries.some((entry) => entry.state === 'linked')
      } catch {
        return false
      }
    },

    /** 供探针 / 内部调用：当前技能是否有用户可编辑的中央库目录。 */
    async resolveDir(id) {
      return await resolveSkillDir(contentRoot(), id)
    },
  }
}
