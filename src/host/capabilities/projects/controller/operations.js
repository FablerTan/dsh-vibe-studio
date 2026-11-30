/**
 * dsh-vibe-studio — operation 层（host Controller 层）
 *
 * 面板路由与未来的 project_init 工具**共用这一层**（INV-7）：参数形状、校验、
 * 结果信封只有一份；这里只做流程编排（预检 → 计划 → 摘要比对 → 起任务执行），
 * 模板、manifest、落盘的语义都在 ../model/。
 *
 * 契约纪律：**非法入参在 HTTP 层同步失败**（400/409/503），任务只承载长动作的进度与日志；
 * 只有执行期的意外才算任务 failed。覆盖授权（0031 / D35）同样在这里收口：
 * `overwrite` 的形状校验在 assertRequestShape，是否命中当前冲突集在重算计划之后校验。
 */
import { basename, join } from 'node:path'
import { applyPlan } from '../model/apply.js'
import { createSessionHandover } from './session-handover.js'
import { inspectProject, projectCardOf, scanProjects } from '../model/discover.js'
import { modelError } from '../../../kernel/errors.js'
import { assertAbsolutePath, defaultContentRootOf } from '../../../kernel/paths.js'
import { createGitRunner } from '../model/git.js'
import { rootsOf } from '../model/content.js'
import { isValidId } from '../model/manifest.js'
import {
  assertEnabledServers,
  listGlobalMcpServers,
  normalizeEnabledInput,
  readProjectMcpView,
  writeProjectMcp,
} from '../model/mcp.js'
import { readProjectModules } from '../model/modules.js'
import { resolveRelatedTargets } from '../model/related.js'
import { DEFAULT_TEMPLATE, buildPlan } from '../model/plan.js'
import { assertSafeRelPath, listTemplates, loadTemplateMeta } from '../model/template.js'
import { detectLegacySkillLinks, loadSkillCatalog, skillEntriesOf, skillEntriesStateOf, skillsRootOf } from '../model/skills.js'
import { deleteSkill, installSkill, markSkillCustom, updateSkill } from '../model/skill-ops.js'
import { readProjectStatus } from '../model/status.js'
import { AGENTS_SKILLS_REL, directoryExists, resolveSkillsRoot } from '../model/skills-target.js'
import { buildProjectTodos } from '../model/todos.js'
import { buildWorkbench } from '../model/workbench.js'
import { createSessionBridge } from '../../../kernel/session.js'
import { readConfigSession } from '../model/config-sessions.js'

const TEMPLATE_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/

/** 工作台读面里会话清单的等待上限（宿主会话服务慢不该拖住主页）。 */
const WORKBENCH_SESSION_TIMEOUT_MS = 5000

function parentOf(config) {
  const parent = config === null || typeof config !== 'object' ? undefined : config.projectParent
  return typeof parent === 'string' && parent.trim() !== '' ? parent.trim() : null
}

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function optionalString(value) {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : ''
}

/**
 * @param {{
 *   config: { projectParent?: string | null },
 *   templatesRoot: string（种子根；生效根列表由 contentRootOf 合成）,
 *   jobs: { start: Function, state: Function, cancel: Function },
 *   subprocess?: unknown,
 *   recentStore?: { add: Function, list: Function, remove: Function },
 *   sessionControllerOf?: () => unknown,
 *   workspaceRegistryOf?: () => unknown,
 *   loaderOf?: () => unknown,
 *   skillModesOf?: (input: { path: string }) => Promise<Record<string, any> | null>,
 *   skillMigrateOf?: (input: { path: string, ids?: string[], force?: boolean, apply?: boolean }) => Promise<Record<string, any>>,
 * }} options
 */
export function createOperations(options) {
  const config = options.config ?? {}
  const seedTemplatesRoot = options.templatesRoot
  const seedSkillsRoot = options.skillsRoot ?? skillsRootOf()
  /**
   * 用户内容资源根（R-104 / 提案 0103）：每次调用现读，`assetsRoot` 保存后无需重启即生效。
   * 缺省 / 非法时由 kernel 退回默认根（非法只降级，不抛：INV-3）。
   */
  const contentRoot = () => {
    const configured = typeof options.contentRootOf === 'function' ? options.contentRootOf() : defaultContentRootOf()
    return typeof configured === 'string' && configured.trim() !== '' ? configured.trim() : defaultContentRootOf()
  }
  /** 模板生效根：用户根在前，种子根兜底（同 id 用户根赢）。 */
  const templatesRoots = () => rootsOf([join(contentRoot(), 'templates'), seedTemplatesRoot])
  /** 技能生效根：用户根在前，种子根兜底。 */
  const skillsRoots = () => rootsOf([join(contentRoot(), 'skills'), seedSkillsRoot])
  const jobs = options.jobs
  const git = createGitRunner({ subprocess: options.subprocess })
  const recentStore = options.recentStore
  // 会话交接（R-11）：会话服务懒取（宿主可能晚于路由注册就绪），缺服务时任务照常收尾。
  const handover = createSessionHandover({
    sessionControllerOf: options.sessionControllerOf,
    workspaceRegistryOf: options.workspaceRegistryOf,
  })
  // 项目工作台（R-28 / R-35）：任务读面由组合根注入（projects 不 import tasks 目录）；缺省时待办为空。
  const readTasks = typeof options.readTasks === 'function' ? options.readTasks : null
  // 宿主配置加载器（可选服务）：读全局 MCP 行用（R-34）；拿不到时读面给空清单 + 错误，不影响其它字段。
  const loaderOf = typeof options.loaderOf === 'function' ? options.loaderOf : () => undefined
  // R-107（提案 0105）M2：技能库的轻量模式读面与批量迁移由组合根注入（能力之间零 import，INV-1）。
  // 缺省时技能状态退回「只有副本口径」，迁移动作给稳定错误码（不假装成功）。
  const skillModesOf = typeof options.skillModesOf === 'function' ? options.skillModesOf : null
  const skillMigrateOf = typeof options.skillMigrateOf === 'function' ? options.skillMigrateOf : null

  /**
   * 项目清单（只读）。
   *
   * 正常来源 = 扫描 config.projectParent；**再并入最近创建 / 纳管的项目**（R-15）：
   * 没配扫描目录、或项目落在扫描目录之外时，主页也能看见刚处理过的项目。
   * 缓存只是发现入口：每条都要能读到合法 manifest 才进清单（INV-10），
   * 读不到就从缓存里清掉，绝不凭缓存认定项目存在。
   */
  async function projects() {
    const scanned = await scanProjects({ parent: parentOf(config) })
    // 可用模板 / 技能目录（只读；面板下拉与多选用，D16 风格的读面增量字段）。
    const templates = await listTemplates(templatesRoots())
    const skills = await loadSkillCatalog(skillsRoots())
    if (recentStore === undefined || recentStore === null) return { ...scanned, templates, skills }
    const known = new Set(scanned.projects.map((item) => item.path))
    const extra = []
    for (const entry of await recentStore.list()) {
      if (known.has(entry.path)) continue
      const card = await projectCardOf(entry.path)
      if (card === null) {
        await recentStore.remove(entry.path)
        continue
      }
      extra.push({ ...card, recent: true })
    }
    return { ...scanned, templates, skills, projects: [...scanned.projects, ...extra] }
  }

  /**
   * 工作台待办（R-28 / R-35）：任务是唯一事实源，任务读面缺失 / 读失败只降级成空清单（INV-3）。
   * 状态库决策与补齐差异不进待办（它们在状态块 / 设置页各有原位）。
   * 任务读面由组合根注入的 readTasks 提供，本能力不 import tasks 目录（D26 / D30）。
   */
  async function todosOf(target) {
    let taskList = null
    let todosError = ''
    if (readTasks === null) {
      todosError = '任务读面不可用（本部署缺 tasks 能力）：待办为空。'
    } else {
      try {
        const listed = await readTasks({ project: target })
        taskList = Array.isArray(listed?.tasks) ? listed.tasks : []
      } catch {
        taskList = null
        todosError = '任务库读取失败：待办为空。'
      }
    }
    return { todos: buildProjectTodos({ taskList }), todosError }
  }

  /**
   * 项目技能状态（只读；0090 / R-91 起项目副本即发放事实）：
   *  - 基础库 = `src/assets/skills` 的 catalog（名称 / 说明 / 版本都从 SKILL.md frontmatter 读，INV-1）；
   *  - 项目副本 = 模板落点目录下的 `<id>/`；`entries` 是「基础库 ∪ 副本」的并集，
   *    状态 missing / synced / outdated / modified / foreign / unverified / custom；
   *  - 旧口径遗留（`.dsh/skills` 链接 / 根 `skills/` 副本）只提示，不自动清理（INV-5 最小写面）；
   *  - `skills` 是 `/` 检索要的「id + 名称 + 说明」（与状态面同一份 id 清单，不各算一遍）。
   * 模板元数据缺失 / 落点路径越界 → null（未知）；目录不可读 → 带 error 的形状（INV-1 / INV-3）。
   * @param {string} target
   * @param {{ manifest: Record<string, any> | null }} found
   */
  async function skillsStateOf(target, found) {
    const template = found.manifest !== null && typeof found.manifest.template === 'string' && found.manifest.template !== ''
      ? found.manifest.template
      : DEFAULT_TEMPLATE
    const meta = await loadTemplateMeta(templatesRoots(), template)
    let dir = ''
    try {
      dir = assertSafeRelPath(meta.skills.dir)
    } catch {
      return null
    }
    const projectId = found.manifest !== null && typeof found.manifest.id === 'string' ? found.manifest.id : ''
    let catalog = []
    let catalogError = ''
    try {
      catalog = await loadSkillCatalog(skillsRoots())
    } catch {
      catalog = []
      catalogError = '技能资产不可读，无法读取基础库版本。'
    }
    const skillDir = join(target, dir)
    const state = await skillEntriesStateOf({ skillsRoot: skillsRoots(), dir: skillDir, catalog, projectId })
    const legacy = await detectLegacySkillLinks(target)
    // R-107 / M2：副本 / 链接的发放模式由技能库能力的轻量读面给（只 lstat，不读正文）；
    // 拿不到就按副本口径，并留一句说明（降级不致命，INV-3）。
    const modes = await projectModesOf(target)
    const modeById = new Map()
    if (modes !== null) {
      for (const entry of Array.isArray(modes.entries) ? modes.entries : []) modeById.set(entry.id, entry.state)
    }
    const entries = state.entries.map((entry) => ({ ...entry, mode: linkModeOf(modeById.get(entry.id)) }))
    const defaults = catalog
      .filter((skill) => Array.isArray(skill.templates) && skill.templates.includes(template))
      .map((skill) => skill.id)
      .sort()
    // v0.64.0（R-77）：`/` 检索下拉要的是「id + 名称 + 说明」，与状态面同一份 id 清单（不各算一遍）。
    const skills = await skillEntriesOf(state.installed, catalog, skillDir)
    return {
      dir,
      mode: modes === null ? 'copy' : modes.mode,
      linkError: modes === null ? '技能库能力不可用：无法判断副本 / 链接模式。' : modes.error,
      installed: state.installed,
      entries,
      defaults,
      legacy,
      skills,
      error: state.error !== '' ? state.error : catalogError,
    }
  }

  /** 技能条目在项目里的发放模式（拿不到 / missing 时按副本口径显示，动作不变）。 */
  function linkModeOf(state) {
    if (state === 'linked') return 'linked'
    if (state === 'broken') return 'broken'
    return 'copy'
  }

  /** 轻量模式读面（缺技能库能力时返回 null，不抛）。 */
  async function projectModesOf(target) {
    if (skillModesOf === null) return null
    try {
      const view = await skillModesOf({ path: target })
      return view !== null && typeof view === 'object' ? view : null
    } catch {
      return null
    }
  }

  /**
   * 项目技能清单（只读，R-77 / v0.64.0）：UI/UX 标注编辑里 `/` 检索的数据源。
   *
   * 不新增路由（D16 / D20 / D30 口径：读面加字段是增量）：本项目**没有** HTTP 出口，
   * 由组合根注入给 sketches 能力，随 `GET /sketches/item` 一起返回（见 `sketches/controller/operations.js`）。
   * 未纳管目录（没有 manifest）→ 空清单：不知道模板就不猜「这个项目有哪些技能」（INV-10 同口径）。
   * @param {{ path?: unknown }} input 项目目录绝对路径（与其它 operation 同款入参信封）
   * @returns {Promise<{ path: string, template: string, mode: string, skills: Array<Record<string, string>>, error: string }>}
   */
  async function projectSkills(input) {
    const request = asRecord(input) ?? {}
    const target = assertAbsolutePath(request.path, 'path')
    const found = await inspectProject({ target, parent: parentOf(config) })
    if (found.manifest === null) return { path: target, template: '', mode: '', skills: [], error: '' }
    const template = typeof found.manifest.template === 'string' && found.manifest.template !== ''
      ? found.manifest.template
      : DEFAULT_TEMPLATE
    const state = await skillsStateOf(target, found)
    if (state === null) return { path: target, template, mode: '', skills: [], error: '模板的技能落点不合法，无法列出技能。' }
    return { path: target, template, mode: state.mode, skills: state.skills, error: state.error }
  }

  /**
   * 技能落点（R-107 / 提案 0105；R-110 / 提案 0108 起**任意目录**都能是落点）：给 skills 能力的
   * **内部 operation**（不注册 HTTP 路由）。skills 能力不 import projects 目录（D38），由组合根注入。
   *
   * 落点解析 ≠ 纳管判定（INV-10 不变）：有 `vibe-studio.json` → 模板 `skills.dir`（`managed: true`，行为不变）；
   * 没有 manifest → `<落点根>/.agents/skills`（`managed: false`），关掉 `skillTargetAnyDir` 即回到旧口径。
   * 入参可以是子目录：上溯找 manifest（有界 32 层，遇 git 根停），都没有就用最近的 git 根或目录本身。
   * @param {{ path?: unknown }} input
   */
  async function projectSkillTarget(input) {
    const request = asRecord(input)
    const target = assertAbsolutePath(request.path, 'path')
    const inspected = await inspectProject({ target, parent: parentOf(config) })
    const resolved = await resolveSkillsRoot(inspected.path)
    if (resolved.manifest === null) {
      if (config.skillTargetAnyDir === false) {
        return { ok: false, code: 'SKILL_TARGET_NOT_FOUND', message: '未纳管的目录不作技能落点（插件设置里已关闭 skillTargetAnyDir）。' }
      }
      const skillsDir = join(resolved.root, AGENTS_SKILLS_REL)
      return {
        ok: true,
        managed: false,
        exists: await directoryExists(skillsDir),
        id: '',
        name: basename(resolved.root),
        path: resolved.root,
        template: '',
        skillsDir,
      }
    }
    const template = typeof resolved.manifest.template === 'string' && resolved.manifest.template !== ''
      ? resolved.manifest.template
      : DEFAULT_TEMPLATE
    let meta
    try {
      meta = await loadTemplateMeta(templatesRoots(), template)
    } catch {
      return { ok: false, code: 'SKILL_DIR_INVALID', message: '模板不可读，无法确定技能落点。' }
    }
    let dir = ''
    try {
      dir = assertSafeRelPath(meta.skills.dir)
    } catch {
      return { ok: false, code: 'SKILL_DIR_INVALID', message: '模板的技能落点不合法，无法读写技能。' }
    }
    const skillsDir = join(resolved.root, dir)
    return {
      ok: true,
      managed: true,
      exists: await directoryExists(skillsDir),
      id: typeof resolved.manifest.id === 'string' ? resolved.manifest.id : '',
      name: typeof resolved.manifest.displayName === 'string' && resolved.manifest.displayName !== '' ? resolved.manifest.displayName : resolved.manifest.id,
      path: resolved.root,
      template,
      skillsDir,
    }
  }

  /** 全部被管理项目的技能落点（skills 能力列「这个技能用在哪些项目」用；单个失败跳过）。 */
  async function projectSkillTargets() {
    let listed
    try {
      listed = await projects()
    } catch {
      return []
    }
    const out = []
    for (const card of Array.isArray(listed?.projects) ? listed.projects : []) {
      if (typeof card?.path !== 'string' || card.path === '') continue
      try {
        const target = await projectSkillTarget({ path: card.path })
        if (target.ok === true) out.push(target)
      } catch {
        /* 单个项目解析失败不影响其余 */
      }
    }
    return out
  }

  /**
   * 技能管理写动作（0090 / R-91；INV-5 新例外：只在用户于技能区块点击时写）：
   *  - install：从基础库复制一份新副本（已存在 → SKILL_EXISTS）；
   *  - update / reset：更新到基础库当前版本（摘要不一致 → SKILL_STALE；已定制 → 需 reset）；
   *  - delete：删副本目录（幂等）；
   *  - mark：把版本改成 `<manifest.id>+<基线>`，声明本项目定制。
   * 成功返回该项目刷新后的整份技能状态（与 `GET /projects/item` 的 `skillsState` 同形状）。
   * @param {{ path?: unknown, action?: unknown, id?: unknown, digest?: unknown }} request
   */
  async function projectSkillSync(request) {
    const input = asRecord(request)
    const target = assertAbsolutePath(input.path, 'path')
    const action = typeof input.action === 'string' ? input.action.trim() : ''
    const id = typeof input.id === 'string' ? input.id.trim() : ''
    const isMigration = action === 'migrate-plan' || action === 'migrate-links'
    if (action !== 'install-defaults' && !isMigration && id === '') throw modelError('INVALID_INPUT', '缺少技能 id。')
    // R-107 / M2：存量副本批量迁移（先计划、再执行；执行时有本项目定制的副本必须 force，转换前备份）。
    // 语义都在技能库能力（INV-1 / INV-7），这里只做落点解析 + 刷新状态。
    if (isMigration) {
      if (skillMigrateOf === null) {
        throw modelError('SKILL_MIGRATION_UNAVAILABLE', '技能库能力不可用，无法迁移；请重启该 profile 的 GUI 后重试。')
      }
      const migration = await skillMigrateOf({
        path: target,
        force: input.force === true,
        apply: action === 'migrate-links',
      })
      const migrated = await inspectProject({ target, parent: parentOf(config) })
      if (migrated.manifest === null) throw modelError('NOT_A_PROJECT', '该目录不是被管理的项目（找不到合法的 vibe-studio.json）。')
      const refreshed = await skillsStateOf(target, migrated)
      if (refreshed === null) throw modelError('SKILL_DIR_INVALID', '模板的技能落点不合法，无法读取技能状态。')
      return { path: target, action, id: '', migration, ...refreshed }
    }
    const found = await inspectProject({ target, parent: parentOf(config) })
    if (found.manifest === null) {
      throw modelError('NOT_A_PROJECT', '该目录不是被管理的项目（找不到合法的 vibe-studio.json）。')
    }
    const template = typeof found.manifest.template === 'string' && found.manifest.template !== ''
      ? found.manifest.template
      : DEFAULT_TEMPLATE
    const meta = await loadTemplateMeta(templatesRoots(), template)
    let dir = ''
    try {
      dir = assertSafeRelPath(meta.skills.dir)
    } catch {
      throw modelError('SKILL_DIR_INVALID', '模板的技能落点不合法，无法写入技能。')
    }
    const skillDir = join(target, dir)
    const projectId = found.manifest.id
    const digest = typeof input.digest === 'string' ? input.digest.trim() : ''
    const catalog = await loadSkillCatalog(skillsRoots())
    const base = catalog.find((skill) => skill.id === id)
    if (action === 'install') {
      if (base === undefined) throw modelError('INVALID_INPUT', '基础库里没有这个技能，无法安装。')
      await installSkill({ skillsRoot: skillsRoots(), dir: skillDir, id })
    } else if (action === 'install-defaults') {
      // 老项目迁移入口：把模板映射里还没装的技能一次补齐（已有副本不动）。
      const defaults = catalog
        .filter((skill) => Array.isArray(skill.templates) && skill.templates.includes(template))
        .map((skill) => skill.id)
      const current = await skillEntriesStateOf({ skillsRoot: skillsRoots(), dir: skillDir, catalog, projectId })
      const missing = current.entries
        .filter((entry) => entry.status === 'missing' && defaults.includes(entry.id))
        .map((entry) => entry.id)
      for (const missingId of missing) {
        await installSkill({ skillsRoot: skillsRoots(), dir: skillDir, id: missingId })
      }
    } else if (action === 'update' || action === 'reset') {
      if (base === undefined) throw modelError('INVALID_INPUT', '基础库里没有这个技能，无法更新。')
      await updateSkill({ skillsRoot: skillsRoots(), dir: skillDir, id, digest, projectId, overwrite: action === 'reset' })
    } else if (action === 'delete') {
      await deleteSkill({ dir: skillDir, id })
    } else if (action === 'mark') {
      if (base === undefined) throw modelError('INVALID_INPUT', '只有基础库里的技能才能标记定制版本。')
      await markSkillCustom({ dir: skillDir, id, projectId, digest, baseVersion: base.version })
    } else {
      throw modelError('INVALID_INPUT', 'action 只能是 install / update / reset / delete / mark / migrate-plan / migrate-links。')
    }
    const state = await skillsStateOf(target, found)
    if (state === null) throw modelError('SKILL_DIR_INVALID', '模板的技能落点不合法，无法读取技能状态。')
    return { path: target, action, id, ...state }
  }

  /**
   * 工作台主页读面（R-70 / 提案 0066，只读）：项目清单 + 跨项目待办 + 运行中会话。
   *
   * 三处口径都复用既有实现（INV-1 / INV-7）：
   *  - 项目清单 / 模板 / 技能 / 候选 = 上面的 `projects()`；
   *  - 待办 = 注入的任务读面（`readTasks({})` 全量）+ `model/workbench.js` 分组；
   *  - 会话 = kernel 会话桥的 `listSessions()`（缺服务 / 读失败都给空清单 + 说明，INV-3）。
   *
   * @returns {Promise<Record<string, any>>} `{ ...清单, todos, counts, hidden, sessions, sessionsHidden, todosError, sessionsError, updatedAt }`
   */
  async function workbench() {
    const listed = await projects()
    let taskList = null
    let todosError = ''
    if (readTasks === null) {
      todosError = '任务读面不可用（本部署缺 tasks 能力）：待办为空。'
    } else {
      try {
        const all = await readTasks({})
        taskList = Array.isArray(all?.tasks) ? all.tasks : []
      } catch {
        taskList = null
        todosError = '任务库读取失败：待办为空。'
      }
    }
    const sessionBridge = createSessionBridge({
      sessionControllerOf: options.sessionControllerOf,
      workspaceRegistryOf: options.workspaceRegistryOf,
    })
    let sessions = []
    let sessionsError = ''
    if (!sessionBridge.available()) {
      sessionsError = '宿主没有提供会话服务：运行中会话不可用。'
    } else {
      // R-80：工作台要会话名 / 状态点 / 时间线进度，只有这里显式开补充读。
      const listedSessions = await sessionBridge.listSessions(AbortSignal.timeout(WORKBENCH_SESSION_TIMEOUT_MS), { enrich: true })
      if (listedSessions === null) {
        sessionsError = '会话清单读取失败：运行中会话不可用。'
      } else {
        sessions = listedSessions
      }
    }
    const aggregated = buildWorkbench({ projects: listed.projects, taskList, sessions })
    // R-106（提案 0104）：「配置会话」读面——项目根恒为资源根，只回 label / cwd / 可用性；
    // 提示词是资源层内容，不回给 client（也避免把长文本塞进工作台清单）。
    const declared = await readConfigSession(contentRoot())
    const configSession = declared.session === null
      ? null
      : {
        label: declared.session.label,
        cwd: declared.session.cwd,
        available: sessionBridge.available(),
        reason: sessionBridge.available() ? '' : '宿主没有提供会话服务。',
      }
    return {
      ...listed,
      ...aggregated,
      todosError,
      sessionsError,
      configSession,
      configSessionError: declared.error,
      updatedAt: new Date().toISOString(),
    }
  }

  /**
   * 启动配置会话（R-106 / 提案 0104；INV-5：只有用户点击才走到这里）。
   *
   * 只做三件事：读声明 → 校验资源根可用 → 在资源根建会话并投递首条提示词。
   * 声明缺失 / 坏 / 缺会话服务都抛带 code 的领域错误，由 HTTP 层映射（INV-3）。
   * @returns {Promise<{ sessionId: string, cwd: string, delivered: true }>}
   */
  async function startConfigSession() {
    const declared = await readConfigSession(contentRoot())
    if (declared.error !== '') throw modelError('CONFIG_SESSION_INVALID', declared.error)
    if (declared.session === null) {
      throw modelError('CONFIG_SESSION_NOT_CONFIGURED', '还没有配置会话：在资源配置目录放一份 session.json（或先配置 assetsRoot）。')
    }
    const bridge = createSessionBridge({
      sessionControllerOf: options.sessionControllerOf,
      workspaceRegistryOf: options.workspaceRegistryOf,
    })
    if (!bridge.available()) {
      throw modelError('SESSION_UNAVAILABLE', '宿主没有提供会话服务（sessionController）；本次没有创建会话。')
    }
    const posted = await bridge.createAndPrompt({ cwd: declared.session.cwd, text: declared.session.prompt })
    if (posted.delivered !== true) {
      const code = typeof posted.code === 'string' && posted.code !== '' ? posted.code : 'SESSION_CREATE_FAILED'
      const message = typeof posted.message === 'string' && posted.message !== '' ? posted.message : '创建配置会话失败。'
      throw modelError(code, message)
    }
    return { sessionId: posted.sessionId, cwd: declared.session.cwd, delivered: true }
  }

  /** 单项目详情 + 差异计划（只读；模板缺失时返回 plan=null 与 warning，不失败）。 */
  async function project(rawPath, options) {
    const target = assertAbsolutePath(rawPath, 'path')
    const found = await inspectProject({ target, parent: parentOf(config) })
    const extra = options !== null && typeof options === 'object' ? options : {}
    const input = { path: target }
    if (typeof extra.template === 'string' && extra.template.trim() !== '') input.template = extra.template.trim()
    if (Array.isArray(extra.skills) && extra.skills.length > 0) input.skills = extra.skills
    if (extra.mergeManifest === true) input.mergeManifest = true
    // 显示名称与 apply 同口径（R-30）：目标目录没有 manifest 时它进计划与摘要；
    // 已有 manifest 时 buildPlan 仍以 manifest 为准，这里只负责把输入透传过去。
    if (typeof extra.displayName === 'string' && extra.displayName.trim() !== '') input.displayName = extra.displayName.trim()
    let plan = null
    let warning = ''
    try {
      const built = await buildPlan({ kind: 'adopt', input, config, templatesRoot: templatesRoots(), skillsRoot: skillsRoots() })
      plan = built.plan
    } catch (error) {
      warning = error !== null && typeof error === 'object' && typeof error.message === 'string'
        ? error.message
        : '无法生成补齐计划。'
    }
    // 项目工作台（R-28）：状态库只读 + 待办任务投影（R-35）+ 功能台账只读（R-29）；三者都降级，
    // 不影响元信息与差异预览（INV-3）。功能台账的覆盖率扫描也在 model 里，此处只取结果。
    const statusRead = await readProjectStatus(target)
    const modulesRead = await readProjectModules(target)
    const workbench = await todosOf(target)
    // v0.23.7：技能副本状态是「安装事实」，与 manifest 的声明口径分开取（面板据此判断是否提示补齐）。
    const skillsState = await skillsStateOf(target, found)
    // R-34：项目 MCP 分配（全局 MCP 行脱敏清单 + 本项目白名单）；只读、坏文件只给 error（不限制）。
    const mcp = await readProjectMcpView(target, loaderOf())
    // R-88：关联项目声明（只读；坏条目只进 relatedError，不影响详情其余字段）。
    // raw 只用于解析 related，不随读面返回（响应不带整份 manifest 原文）。
    const { raw: rawManifest, ...publicFound } = found
    const relatedRead = await resolveRelatedTargets(target, rawManifest?.related)
    return {
      ...publicFound,
      plan,
      ...(warning === '' ? {} : { warning }),
      status: statusRead.status,
      statusError: statusRead.statusError,
      ...workbench,
      related: relatedRead.related,
      relatedError: relatedRead.relatedError,
      modules: modulesRead.modules,
      modulesError: modulesRead.modulesError,
      skillsState,
      mcp,
    }
  }

  /**
   * 入参预检：只做不读磁盘的形状校验，保证非法入参同步 400。
   * @param {string} action
   * @param {string} kind
   * @param {Record<string, unknown>} input
   */
  function assertRequestShape(action, kind, input) {
    if (action !== 'plan' && action !== 'apply') {
      throw modelError('INVALID_INPUT', 'action 只能是 plan 或 apply。')
    }
    if (kind !== 'create' && kind !== 'adopt') {
      throw modelError('INVALID_INPUT', 'kind 只能是 create 或 adopt。')
    }
    if (kind === 'create') {
      if (!isValidId(optionalString(input.id))) {
        throw modelError('INVALID_INPUT', '项目 id 必须是小写 kebab-case（如 my-plugin）。')
      }
      if (optionalString(input.displayName) === '') {
        throw modelError('INVALID_INPUT', '缺少项目显示名称（displayName）。')
      }
      if (optionalString(input.parent) !== '') assertAbsolutePath(input.parent, 'parent')
    } else {
      assertAbsolutePath(input.path, 'path')
    }
    const template = optionalString(input.template)
    if (template !== '' && !TEMPLATE_ID_PATTERN.test(template)) {
      throw modelError('INVALID_INPUT', 'template 不是合法模板 id。')
    }
    if (input.skills !== undefined) {
      if (!Array.isArray(input.skills) || input.skills.some((item) => typeof item !== 'string')) {
        throw modelError('INVALID_INPUT', 'skills 必须是字符串数组（技能 id 列表）。')
      }
    }
    if (input.mergeManifest !== undefined && typeof input.mergeManifest !== 'boolean') {
      throw modelError('INVALID_INPUT', 'mergeManifest 必须是布尔值。')
    }
    // 覆盖白名单（0031 / D35）：形状与路径在这里统一校验（INV-7），去重保序后写回 input；
    // 是否「命中当前冲突集」要等重算计划之后才知道（run 里校验），这里只做不读盘的形状校验。
    if (input.overwrite !== undefined) {
      if (!Array.isArray(input.overwrite) || input.overwrite.some((item) => typeof item !== 'string')) {
        throw modelError('INVALID_INPUT', 'overwrite 必须是字符串数组（要覆盖的相对路径列表）。')
      }
      const normalized = []
      for (const item of input.overwrite) {
        let rel
        try {
          rel = assertSafeRelPath(item)
        } catch {
          throw modelError('INVALID_INPUT', 'overwrite 里的路径越界或非法：' + item)
        }
        if (!normalized.includes(rel)) normalized.push(rel)
      }
      input.overwrite = normalized
    }
  }

  /**
   * 项目 MCP 分配（写，R-34 / 提案 0034）：只有用户在工作台设置页点「保存」才走到这里（INV-5）。
   *
   * 只写项目内 `.vibe-studio/mcp.json`（插件唯一可写的项目内文件），不写 profile、不改 manifest、
   * 不新增读路由（读面在 `GET /projects/item` 的 `mcp` 字段）。`enabled: null` = 删除文件、恢复「不限制」。
   * 未知 serverName 一律 INVALID_INPUT：只允许引用宿主 profile 里已配置的 MCP 行（不复制连接参数）。
   * @param {{ path?: unknown, enabled?: unknown }} request
   * @returns {Promise<{ servers: Array<any>, enabled: string[] | null, stale: string[], updatedAt: string, error: string }>}
   */
  async function projectMcp(request) {
    const input = asRecord(request)
    const target = assertAbsolutePath(input.path, 'path')
    if (!Object.prototype.hasOwnProperty.call(input, 'enabled')) {
      throw modelError('INVALID_INPUT', '缺少 enabled：传 serverName 数组（白名单）或 null（恢复不限制）。')
    }
    const enabled = normalizeEnabledInput(input.enabled)
    const found = await inspectProject({ target, parent: parentOf(config) })
    if (found.manifest === null) {
      throw modelError('NOT_A_PROJECT', '该目录不是被管理的项目（找不到合法的 vibe-studio.json）。')
    }
    if (enabled !== null) {
      const listed = listGlobalMcpServers(loaderOf())
      if (listed.error !== '') throw modelError('SERVICE_UNAVAILABLE', listed.error)
      assertEnabledServers(enabled, listed.servers)
    }
    await writeProjectMcp(target, enabled)
    return readProjectMcpView(target, loaderOf())
  }

  /**
   * 起任务：plan 生成只读计划；apply 先重算计划并比对摘要，再落盘。
   * @param {{ action: string, kind: string, input: unknown }} request
   */
  async function run(request) {
    const action = typeof request?.action === 'string' ? request.action : ''
    const kind = typeof request?.kind === 'string' ? request.kind : ''
    const input = asRecord(request?.input)
    assertRequestShape(action, kind, input)

    const digestInput = optionalString(input.planDigest)
    let createdAt = ''
    if (action === 'apply') {
      if (digestInput === '') {
        throw modelError('INVALID_INPUT', '缺少计划摘要（planDigest）；请先生成计划并确认，再执行。')
      }
      createdAt = optionalString(input.createdAt)
      if (createdAt === '') {
        throw modelError('INVALID_INPUT', '缺少计划变量（createdAt）；请重新生成计划并确认。')
      }
    }

    // 同步预检（读模板 + 读目标目录，只读）：失败在这里抛出，HTTP 层给稳定状态码。
    const built = await buildPlan({
      kind,
      input,
      config,
      templatesRoot: templatesRoots(),
      skillsRoot: skillsRoots(),
      ...(createdAt === '' ? {} : { now: () => createdAt }),
    })
    const plan = built.plan
    if (action === 'apply' && plan.digest !== digestInput) {
      throw modelError('PLAN_STALE', '目标目录或模板已变化，计划已过期；请重新生成计划。')
    }
    // 覆盖授权（0031 / D35）：白名单只在 apply 生效，且必须命中「当前计划里可覆盖的冲突项」。
    // 计划动作忽略 overwrite（预览永远只读）；命中校验失败同步 400，不起任务。
    const requestedOverwrite = action === 'apply' && Array.isArray(input.overwrite) ? input.overwrite : []
    if (requestedOverwrite.length > 0) {
      const overwritable = new Set(
        plan.files
          .filter((file) => file.action === 'conflict' && file.writable !== false)
          .map((file) => file.rel),
      )
      for (const rel of requestedOverwrite) {
        if (!overwritable.has(rel)) {
          throw modelError('INVALID_INPUT', '只能覆盖内容不一致的普通文件：' + rel)
        }
      }
    }

    return jobs.start({
      kind: action + '-' + kind,
      action,
      run: async ({ log, signal }) => {
        // 日志尾部（失败交接用）：任务体自己留最近 40 行，不依赖 job 表的读面。
        const recent = []
        const logLine = (line) => {
          recent.push(String(line))
          if (recent.length > 40) recent.shift()
          log(line)
        }
        // 诊断（失败交接用）：与 applyPlan 共用同一个数组，抛错时也能拿到已发生的 stderr。
        const diagnostics = []
        // 待写只数 action=write；冲突项的跳过量与其中被授权覆盖的量单独看（契约口径）。
        const pending = plan.files.filter((file) => file.action === 'write').length
        const overwriteSet = new Set(requestedOverwrite)
        const overwriteCount = plan.files.filter(
          (file) => file.action === 'conflict' && file.writable !== false && overwriteSet.has(file.rel),
        ).length
        logLine(
          '计划就绪：待写 ' + pending + ' 个文件（其中覆盖 ' + overwriteCount + ' 个），跳过 ' + (plan.files.length - pending) + ' 个。',
        )
        for (const warning of plan.warnings) logLine('警告：' + warning)
        if (action === 'plan') return { result: { plan } }
        logLine('开始执行计划：' + plan.target)
        try {
          const outcome = await applyPlan({
            plan,
            contents: built.contents,
            overwrite: requestedOverwrite,
            log: logLine,
            signal,
            git,
            diagnostics,
          })
          // 记入最近项目缓存（R-15）：落盘成功后才记，主页即使没配扫描目录也能看见它。
          if (recentStore !== undefined && recentStore !== null) {
            try {
              await recentStore.add(plan.target)
            } catch {
              /* 缓存失败不影响任务结果 */
            }
          }
          const overwrittenText = outcome.overwritten > 0 ? '（其中覆盖 ' + outcome.overwritten + ' 个）' : ''
          logLine('完成：写入 ' + outcome.changed + ' 个文件' + overwrittenText + '，跳过 ' + outcome.skipped + (outcome.degraded ? '，已降级' : '') + '。')
          // 成功交接（R-11）：建绑定目标目录的会话并投递结构化交接；失败只降级，不改任务结果。
          const delivered = await handover.deliver({ plan, outcome, diagnostics, logTail: recent })
          // 诊断只给交接用（stderr 可能很大），不进 state 的结果载荷。
          const publicOutcome = { ...outcome }
          delete publicOutcome.diagnostics
          return { result: { ...publicOutcome, plan }, degraded: outcome.degraded, handover: delivered }
        } catch (error) {
          const cancelled = signal.aborted === true
            || (error !== null && typeof error === 'object' && error.code === 'CANCELLED')
          if (!cancelled) {
            // 失败兜底（R-11）：同样交接，带失败阶段 + 错误 + stderr + 日志尾；交接不改任务终态。
            const delivered = await handover.deliver({
              plan,
              stage: 'apply',
              error: {
                code: error !== null && typeof error === 'object' && typeof error.code === 'string' ? error.code : 'INTERNAL',
                message: error !== null && typeof error === 'object' && typeof error.message === 'string' ? error.message : String(error),
              },
              diagnostics,
              logTail: recent,
            })
            if (error !== null && typeof error === 'object') error.handover = delivered
          }
          throw error
        }
      },
    })
  }

  function jobState(jobId, since) {
    return jobs.state(jobId, since)
  }

  function cancelJob(jobId) {
    return jobs.cancel(jobId)
  }

  return {
    projects,
    workbench,
    project,
    projectSkills,
    projectSkillSync,
    projectSkillTarget,
    projectSkillTargets,
    projectMcp,
    startConfigSession,
    run,
    jobState,
    cancelJob,
  }
}
