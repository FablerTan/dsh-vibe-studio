/**
 * dsh-vibe-studio — host 半身组合根
 *
 * 只做装配：kernel（配置 / 任务 / 存储 / 资产根）+ 注册能力列表（projects / tasks / sketches）+ 由 kernel 挂路由。
 * 业务语义在 capabilities/<id>/**（能力纵切），跨能力契约在 host/kernel/**；
 * 本文件不承载任何业务规则（structure.md §3 组合根一行）。
 *
 * 一个子 fiber，按服务门控：
 *  - ctx.inject(['webServer']) → 注册能力路由：projects canonical 8 条 + 旧插件级 alias 4 条，
 *    tasks canonical 15 条、sketches 4 条、remote 5 条、sync 8 条（后四者无 alias）；缺 webServer 时不注册，
 *    插件照常加载。
 *  - subprocess 是**可选**服务（只有 git 步骤需要）：拿不到就降级（任务标 degraded），
 *    不因此不注册路由，也不等待一个可能永远不出现的服务。
 *
 * 永不 crash boot（INV-3）：取不到服务就静默返回；注册失败只记 warn；dispose 幂等。
 */
import { createProjectsCapability } from './host/capabilities/projects/index.js'
import { createRemoteCapability } from './host/capabilities/remote/index.js'
import { installAgentMcp } from './host/capabilities/projects/controller/agent-mcp.js'
import { createSkillsCapability } from './host/capabilities/skills/index.js'
import { installSkillGuard } from './host/capabilities/skills/controller/skill-guard.js'
import { createSkillTools } from './host/capabilities/skills/model/agent-tools.js'
import { createSketchesCapability } from './host/capabilities/sketches/index.js'
import { createSyncCapability } from './host/capabilities/sync/index.js'
import { createTasksCapability } from './host/capabilities/tasks/index.js'
import { createTodoTools } from './host/capabilities/tasks/controller/agent-tool.js'
import { projectContextOf } from './host/capabilities/projects/model/related.js'
import { createRecentStore } from './host/capabilities/projects/model/recent-store.js'
import { templatesRootOf } from './host/capabilities/projects/model/template.js'
import { createCapabilityRegistry } from './host/kernel/capability.js'
import { configSchemaOf, normalizeConfig } from './host/kernel/config.js'
import { createJobRunner } from './host/kernel/jobs.js'
import { contentRootOf } from './host/kernel/paths.js'
import { mountRoutes } from './host/kernel/routes.js'
import { createSessionBridge } from './host/kernel/session.js'
import { createStoragePaths } from './host/kernel/store.js'

/** 插件名 = 目录名 = 包名 = 路由前缀。 */
export const name = 'dsh-vibe-studio'

/** 能力命名空间基址：<ROUTE_BASE>/<capability>/... 是 canonical，旧插件级 URL 由能力声明为 alias。 */
const ROUTE_BASE = '/dsh-vibe-studio'

/** projects 的 job 命名空间（job 表仍只归 projects；任务 CRUD 是同步短写，不进 job 表）。 */
const CAPABILITY_ID = 'projects'

/** 插件配置 schema（DSH「插件」页据此生成 `config.projectParent` 表单；取不到时为 undefined）。 */
export const Config = configSchemaOf()

function warnOf(ctx) {
  return (message, error) => {
    const detail = error === null || error === undefined
      ? ''
      : ': ' + String(error !== null && typeof error === 'object' && error.message !== undefined ? error.message : error)
    ctx.logger?.('dsh-vibe-studio')?.warn?.(message + detail)
  }
}

/**
 * 取可选服务：服务不存在时返回 undefined，绝不抛。
 * Cordis 的 ctx.get(name) 默认 strict = true —— 服务未提供时会抛错；旧版本可能只接受一个参数。
 * 这条直接决定「缺 subprocess 时路由是否还能注册」：抛出会被 fiber 吞掉，表现为路由静默为零。
 */
function optionalService(ctx, name) {
  if (ctx === null || typeof ctx !== 'object') return undefined
  // 先读属性（Cordis 把服务挂成 ctx 上的属性）；未 provide 的服务在 Proxy 上可能直接抛，
  // 所以属性访问本身也要兜住。
  try {
    const direct = ctx[name]
    if (direct !== undefined && direct !== null) return direct
  } catch {
    /* 未提供的服务：继续尝试非 strict get */
  }
  try {
    if (typeof ctx.get === 'function') return ctx.get(name, false)
  } catch {
    /* 旧版本 / 未提供：按不可用处理 */
  }
  return undefined
}

/**
 * 告诉设置服务：本插件自带配置页面（「插件」页里本 bundle 的配置卡片），不要自动生成一页。
 * settings 是可选服务：没有它插件照常工作，只是没有配置表单（降级不致命）。
 */
function configureSettingsPresentation(ctx) {
  if (typeof ctx.inject !== 'function') return
  try {
    ctx.inject(['settings'], (scope) => {
      try {
        const settings = scope !== null && typeof scope === 'object' ? scope.settings : undefined
        const fiber = ctx.fiber
        if (settings === undefined || typeof settings.configure !== 'function' || fiber === undefined) return
        if (typeof scope.effect === 'function') {
          scope.effect(() => settings.configure({ auto: false }, fiber), 'dsh-vibe-studio: settings presentation')
          return
        }
        settings.configure({ auto: false }, fiber)
      } catch (error) {
        warnOf(ctx)('configure settings presentation failed', error)
      }
    })
  } catch (error) {
    warnOf(ctx)('inject settings failed', error)
  }
}

/**
 * host 半身入口。
 * @param {any} ctx Cordis 根上下文。
 * @param {Record<string, unknown>} [config] profile 补丁中 id 为 dsh-vibe-studio 的配置条目。
 */
export function apply(ctx, config) {
  if (ctx === null || typeof ctx !== 'object' || typeof ctx.effect !== 'function') return
  const pluginConfig = normalizeConfig(config)
  // 配置入口（「插件」页）走 DSH 设置表单：声明本插件自带页面，避免设置服务再自动生成一页。
  configureSettingsPresentation(ctx)
  // kernel：任务命名空间 / 本机存储路径 / 资产根。
  const jobs = createJobRunner({ capabilityId: CAPABILITY_ID })
  // R-115（提案 0114）：同步有自己的 job 命名空间，不占 projects 的写入串行位（INV-6）。
  const syncJobs = createJobRunner({ capabilityId: 'sync' })
  const storage = createStoragePaths({ pluginName: name })
  const templatesRoot = templatesRootOf()
  // 最近创建 / 纳管项目缓存：只补充发现范围，清单判定仍只看 manifest（INV-10）。
  const recentStore = createRecentStore({ file: storage.pathOf('recent.json') })
  // 会话交接（R-11）：会话服务是可选服务，懒取（宿主服务可能晚于路由注册就绪）。
  // 取不到时 operation 层把交接降级为 delivered=false，任务照常 done / failed（INV-3）。
  const sessionControllerOf = () => optionalService(ctx, 'sessionController')
  // 会话归属（v0.64.1）：宿主 Workspace 注册表（可选）。有它在，派单 / 交接建的会话才会进入
  // 左栏对应项目目录的分组；取不到时退回旧口径（create 只带 cwd，会话落「未分组」）。
  const workspaceRegistryOf = () => optionalService(ctx, 'workspaceRegistry')

  ctx.effect(() => {
    const warn = warnOf(ctx)
    const disposers = []
    // 0090 / R-91：技能直发 provider 退役（项目副本即发放事实，由宿主文件系统 provider 读取）；
    // 这里不再注册 skills provider，装配面因此少一个可选服务依赖。
    // R-34（提案 0034）：按项目 cwd 收窄 MCP 工具可见性。不依赖 webServer（缺 webServer 时过滤仍可用），
    // loader / workingDirectory / tools 任一缺失都静默空转（INV-3）；agent/created 监听在 teardown 时释放。
    const disposeAgentMcp = installAgentMcp(ctx, {
      loaderOf: () => optionalService(ctx, 'loader'),
      workingDirectoryOf: () => optionalService(ctx, 'workingDirectory'),
      warn,
    })
    /** 能力实例（teardown 时逐个 dispose：停调度器 / 退订事件）。 */
    const capabilities = []
    let child = null
    let toolsChild = null
    // 能力不依赖 webServer：先建能力（root ctx / 可选服务），路由在 webServer 子 fiber 里只做挂载。
    // R-88：工具也不依赖 GUI——没有 webServer 时 tasks / projects 能力与工具照常可用。
    let projectsCapability = null
    let skillsCapability = null
    /** R-115：资源根跨设备同步（syncEnabled 关闭时 operations 全部回 SYNC_DISABLED）。 */
    let syncCapability = null
    /** R-108：技能回写闸门的释放器（teardown 时退订事件 + 撤提示词段）。 */
    let disposeSkillGuard = () => {}
    let tasksCapability = null
    const subprocess = optionalService(ctx, 'subprocess')
    /**
     * 用户内容资源根（R-104 / 提案 0103）：每次读现取，`assetsRoot` 保存后无需重启；
     * 非法值只退回默认根并记一条 warn（同一个坏值只记一次，避免每次请求刷日志）。
     */
    let warnedAssetsRoot = null
    const contentRootOfLive = () => {
      const configured = pluginConfig.assetsRoot
      const picked = contentRootOf(configured)
      if (picked.fallback && warnedAssetsRoot !== configured) {
        warnedAssetsRoot = configured
        warn('配置 assetsRoot 不是绝对路径，已退回默认资源根：' + picked.root)
      }
      return picked.root
    }
    // R-28 / R-79：tasks ↔ projects 的读面互相注入，用晚绑定闭包（能力之间零 import，INV-1）。
    const readSkills = (projectRoot) => {
      if (projectsCapability === null) throw new Error('projects capability unavailable')
      return projectsCapability.operations.projectSkills({ path: projectRoot })
    }
    const readTasks = (query) => {
      if (tasksCapability === null) throw new Error('tasks capability unavailable')
      return tasksCapability.operations.list(query)
    }
    // R-107（提案 0105）/ R-110（提案 0108）：技能库能力。先建它、再用晚绑定闭包读 projects 的落点解析
    // （能力之间零 import）；落点可以是任意目录，`skillTargetAnyDir` 关掉即回到只认被管理项目。
    try {
      skillsCapability = createSkillsCapability({
        contentRootOf: contentRootOfLive,
        projectsOf: async () => (projectsCapability === null ? [] : projectsCapability.operations.projectSkillTargets()),
        projectTargetOf: async (path) => (projectsCapability === null
          ? { ok: false, code: 'SKILL_TARGET_NOT_FOUND', message: '项目能力不可用，无法定位技能落点。' }
          : projectsCapability.operations.projectSkillTarget({ path })),
        agentSkillWrite: () => pluginConfig.agentSkillWrite,
        workingDirectoryOf: () => optionalService(ctx, 'workingDirectory'),
        warn,
      })
      capabilities.push(skillsCapability)
    } catch (error) {
      skillsCapability = null
      warn('create skills capability failed', error)
    }
    try {
      tasksCapability = createTasksCapability({
        storage,
        ctx,
        config: pluginConfig,
        sessionControllerOf,
        workspaceRegistryOf,
        // R-32：工作树服务 / git 命令是可选服务；缺任意一个时工作树模式 fail-closed。
        worktreesOf: () => optionalService(ctx, 'worktrees'),
        subprocess,
        readSkills,
        warn,
      })
      capabilities.push(tasksCapability)
    } catch (error) {
      tasksCapability = null
      warn('create tasks capability failed', error)
    }
    try {
      projectsCapability = createProjectsCapability({
        routeBase: ROUTE_BASE,
        config: pluginConfig,
        templatesRoot,
        contentRootOf: contentRootOfLive,
        jobs,
        subprocess,
        recentStore,
        sessionControllerOf,
        workspaceRegistryOf,
        // R-34：全局 MCP 行读面（项目设置页的「MCP」区块用）；缺 loader 时只给空清单 + 错误。
        loaderOf: () => optionalService(ctx, 'loader'),
        readTasks: tasksCapability === null ? undefined : readTasks,
        // R-107 / M2：存量副本批量迁移——skills 的模式读面与迁移 operation 注入 projects
        // （能力之间零 import；skills 建不出来时这里缺省，设置页退回副本口径 + 动作给 503）。
        skillModesOf: skillsCapability === null
          ? undefined
          : async (input) => skillsCapability.operations.projectModes(input),
        skillMigrateOf: skillsCapability === null
          ? undefined
          : async (input) => skillsCapability.operations.projectMigrate(input),
      })
      capabilities.push(projectsCapability)
    } catch (error) {
      projectsCapability = null
      warn('create projects capability failed', error)
    }
    // R-37（提案 0037 A2）：界面示意图能力（项目内 .vibe-studio/sketch/** 存储 + 只读读面 + 显式保存）。
    // R-77（v0.64.0）：项目技能读面由组合根注入（与 readTasks 同一口径：能力之间不 import）；
    // 缺 projects 时只降级 `/` 检索，页面照常。构造失败只 warn，其余能力照常注册（INV-3）。
    try {
      capabilities.push(createSketchesCapability({
        readSkills: projectsCapability === null ? undefined : readSkills,
      }))
    } catch (error) {
      warn('create sketches capability failed', error)
    }
    // R-25（提案 0083）：局域网只读网关 + 桌面配对 admin。默认关闭（状态文件缺省 false），
    // 端口占用 / 绑定失败只 warn；listener 由能力的 dispose 关掉（INV-3）。
    let remoteCapability = null
    try {
      remoteCapability = createRemoteCapability({
        storage,
        webServerOf: () => optionalService(ctx, 'webServer'),
        warn,
      })
      capabilities.push(remoteCapability)
    } catch (error) {
      remoteCapability = null
      warn('create remote capability failed', error)
    }
    // R-115（提案 0114）：资源根 ↔ WebDAV 集合的双向同步。构造失败只 warn，其余能力照常（INV-3）。
    try {
      syncCapability = createSyncCapability({
        syncRootOf: () => storage.domainPathOf('sync'),
        contentRootOf: contentRootOfLive,
        enabledOf: () => pluginConfig.syncEnabled === true,
        jobs: syncJobs,
        warn,
      })
      capabilities.push(syncCapability)
    } catch (error) {
      syncCapability = null
      warn('create sync capability failed', error)
    }
    // R-111（提案 0109 / D97）：技能回写只靠提示词段——cwd 解析出的技能落点里至少一个已链接技能时注入
    // （R-110 起落点含任意目录）；0107 的标记与提交钩子校验已撤销；开关关闭 / 缺 systemPrompt 时静默不装。
    try {
      disposeSkillGuard = installSkillGuard(ctx, {
        enabledOf: () => pluginConfig.agentSkillGuard === true && pluginConfig.agentSkillWrite === true,
        contentRootOf: contentRootOfLive,
        projectTargetOf: async (cwd) => (projectsCapability === null
          ? { ok: false, code: 'SKILL_TARGET_NOT_FOUND', message: '项目能力不可用，无法定位技能落点。' }
          : projectsCapability.operations.projectSkillTarget({ path: cwd })),
        warn,
      })
    } catch (error) {
      warn('install skill guard failed', error)
    }
    // R-88（提案 0086）/ R-107（提案 0105）：agent 工具（发布待办 + 技能回写）。
    // 只在 tools 服务存在时注册；缺服务 / 重名只 warn（INV-3）。
    if (typeof ctx.inject === 'function') {
      const toolItems = []
      if (tasksCapability !== null) {
        try {
          toolItems.push(...createTodoTools({
            operations: tasksCapability.operations,
            projectContextOf: (cwd) => projectContextOf(cwd),
            workingDirectoryOf: () => optionalService(ctx, 'workingDirectory'),
            warn,
          }))
        } catch (error) {
          warn('set up todo tools failed', error)
        }
      }
      if (skillsCapability !== null) {
        try {
          toolItems.push(...createSkillTools({ operations: skillsCapability.operations }))
        } catch (error) {
          warn('set up skill tools failed', error)
        }
      }
      if (toolItems.length > 0) {
        toolsChild = ctx.inject(['tools'], (toolCtx) => {
          try {
            const tools = toolCtx?.tools
            if (tools === null || tools === undefined || typeof tools.register !== 'function') return
            for (const item of toolItems) {
              const dispose = tools.register(item.definition, item.options)
              if (typeof dispose === 'function') disposers.push(dispose)
            }
          } catch (error) {
            warn('register agent tools failed', error)
          }
        })
      }
    }
    // 能力只声明描述符；canonical / alias 路由统一由 kernel 生成并挂载（只挂一次）。
    if (typeof ctx.inject === 'function') {
      try {
        child = ctx.inject(['webServer'], (routeCtx) => {
          // 回调里的异常会被 fiber 吞掉（表现为"路由静默为零"），这里自己兜住并记 warn。
          try {
            const registry = createCapabilityRegistry({ warn })
            for (const capability of capabilities) registry.register(capability.descriptor)
            disposers.push(...mountRoutes(routeCtx.webServer, { registry, routeBase: ROUTE_BASE, warn }))
          } catch (error) {
            warn('set up routes failed', error)
          }
        })
      } catch (error) {
        warn('inject webServer failed', error)
      }
    }
    return () => {
      try {
        disposeAgentMcp()
      } catch {
        /* 幂等清理 */
      }
      try {
        disposeSkillGuard()
      } catch {
        /* 幂等清理 */
      }
      for (const capability of capabilities.splice(0)) {
        try {
          capability.dispose?.()
        } catch {
          /* 幂等清理 */
        }
      }
      for (const dispose of disposers.splice(0)) {
        try {
          dispose()
        } catch {
          /* 幂等清理 */
        }
      }
      try {
        toolsChild?.dispose?.()
      } catch {
        /* 幂等清理 */
      }
      try {
        child?.dispose?.()
      } catch {
        /* 幂等清理 */
      }
      jobs.dispose()
      syncJobs.dispose()
    }
  }, 'dsh-vibe-studio: project routes')
}
