/**
 * dsh-vibe-studio — operation 层（host Controller 层）
 *
 * 面板路由与未来的 project_init 工具**共用这一层**（INV-7）：参数形状、校验、
 * 结果信封只有一份；这里只做流程编排（预检 → 计划 → 摘要比对 → 起任务执行），
 * 模板、manifest、落盘的语义都在 ../model/。
 *
 * 契约纪律：**非法入参在 HTTP 层同步失败**（400/409/503），任务只承载长动作的进度与日志；
 * 只有执行期的意外才算任务 failed。
 */
import { applyPlan } from '../model/apply.js'
import { createSessionHandover } from './session-handover.js'
import { inspectProject, projectCardOf, scanProjects } from '../model/discover.js'
import { modelError } from '../../../kernel/errors.js'
import { assertAbsolutePath } from '../../../kernel/paths.js'
import { createGitRunner } from '../model/git.js'
import { isValidId } from '../model/manifest.js'
import { readProjectModules } from '../model/modules.js'
import { buildPlan } from '../model/plan.js'
import { listTemplates } from '../model/template.js'
import { loadSkillCatalog, skillsRootOf } from '../model/skills.js'
import { readProjectStatus } from '../model/status.js'
import { buildProjectTodos } from '../model/todos.js'

const TEMPLATE_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/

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
 *   templatesRoot: string,
 *   jobs: { start: Function, state: Function, cancel: Function },
 *   subprocess?: unknown,
 *   recentStore?: { add: Function, list: Function, remove: Function },
 *   sessionControllerOf?: () => unknown,
 * }} options
 */
export function createOperations(options) {
  const config = options.config ?? {}
  const templatesRoot = options.templatesRoot
  const skillsRoot = options.skillsRoot ?? skillsRootOf()
  const jobs = options.jobs
  const git = createGitRunner({ subprocess: options.subprocess })
  const recentStore = options.recentStore
  // 会话交接（R-11）：会话服务懒取（宿主可能晚于路由注册就绪），缺服务时任务照常收尾。
  const handover = createSessionHandover({ sessionControllerOf: options.sessionControllerOf })
  // 项目工作台（R-28）：任务读面由组合根注入（projects 不 import tasks 目录）；缺省时待办只含差异与决策。
  const readTasks = typeof options.readTasks === 'function' ? options.readTasks : null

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
    const templates = await listTemplates(templatesRoot)
    const skills = await loadSkillCatalog(skillsRoot)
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
   * 工作台待办（R-28）：任务读面缺失 / 读失败只降级任务项，差异与决策照常（INV-3）。
   * 任务读面由组合根注入的 readTasks 提供，本能力不 import tasks 目录（D26 / D30）。
   */
  async function todosOf(target, status, plan) {
    let taskList = null
    let todosError = ''
    if (readTasks === null) {
      todosError = '任务读面不可用（本部署缺 tasks 能力）：待办不含任务项。'
    } else {
      try {
        const listed = await readTasks({ project: target })
        taskList = Array.isArray(listed?.tasks) ? listed.tasks : []
      } catch {
        taskList = null
        todosError = '任务库读取失败：待办不含任务项。'
      }
    }
    return { todos: buildProjectTodos({ status, plan, taskList }), todosError }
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
    let plan = null
    let warning = ''
    try {
      const built = await buildPlan({ kind: 'adopt', input, config, templatesRoot, skillsRoot })
      plan = built.plan
    } catch (error) {
      warning = error !== null && typeof error === 'object' && typeof error.message === 'string'
        ? error.message
        : '无法生成补齐计划。'
    }
    // 项目工作台（R-28）：状态库只读 + 待办聚合 + 功能台账只读（R-29）；三者都降级，
    // 不影响元信息与差异预览（INV-3）。功能台账的覆盖率扫描也在 model 里，此处只取结果。
    const statusRead = await readProjectStatus(target)
    const modulesRead = await readProjectModules(target)
    const workbench = await todosOf(target, statusRead.status, plan)
    return {
      ...found,
      plan,
      ...(warning === '' ? {} : { warning }),
      status: statusRead.status,
      statusError: statusRead.statusError,
      ...workbench,
      modules: modulesRead.modules,
      modulesError: modulesRead.modulesError,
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
      templatesRoot,
      skillsRoot,
      ...(createdAt === '' ? {} : { now: () => createdAt }),
    })
    const plan = built.plan
    if (action === 'apply' && plan.digest !== digestInput) {
      throw modelError('PLAN_STALE', '目标目录或模板已变化，计划已过期；请重新生成计划。')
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
        const pending = plan.files.filter((file) => file.action === 'write').length
        logLine('计划就绪：待写 ' + pending + ' 个文件，跳过 ' + (plan.files.length - pending) + ' 个。')
        for (const warning of plan.warnings) logLine('警告：' + warning)
        if (action === 'plan') return { result: { plan } }
        logLine('开始执行计划：' + plan.target)
        try {
          const outcome = await applyPlan({ plan, contents: built.contents, log: logLine, signal, git, diagnostics })
          // 记入最近项目缓存（R-15）：落盘成功后才记，主页即使没配扫描目录也能看见它。
          if (recentStore !== undefined && recentStore !== null) {
            try {
              await recentStore.add(plan.target)
            } catch {
              /* 缓存失败不影响任务结果 */
            }
          }
          logLine('完成：写入 ' + outcome.changed + '，跳过 ' + outcome.skipped + (outcome.degraded ? '，已降级' : '') + '。')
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

  return { projects, project, run, jobState, cancelJob }
}
