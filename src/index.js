/**
 * dsh-vibe-studio — host 半身组合根
 *
 * 本文件只做装配：导出插件契约（name）、按服务就绪时机注册/摘除 HTTP 路由、
 * 注入插件配置。项目、计划、模板、落盘的语义都在 host/model/ 与 host/controller/。
 *
 * 一个子 fiber，按服务门控：
 *  - ctx.inject(['webServer']) → 注册 5 条 /dsh-vibe-studio/* 路由；缺 webServer 时不注册。
 *  - subprocess 是**可选**服务（只有 git 步骤需要）：拿不到就降级（任务标 degraded），
 *    不因此不注册路由，也不等待一个可能永远不出现的服务。
 *
 * 永不 crash boot（INV-3）：取不到服务就静默返回；注册失败只记 warn；dispose 幂等。
 */
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { createOperations } from './host/controller/operations.js'
import { createRoutes } from './host/controller/routes.js'
import { createJobTable } from './host/model/job-table.js'
import { createRecentStore } from './host/model/recent-store.js'
import { templatesRootOf } from './host/model/template.js'

/** 插件名 = 目录名 = 包名 = 路由前缀。 */
export const name = 'dsh-vibe-studio'

/**
 * 宿主自带的 schemastery（DSH 用它校验插件 Config、并把 volatile 字段投影成设置表单）。
 *
 * 用 `createRequire` 软取而不是静态 import：解析不到（或宿主副本过旧、没有 volatile 扩展）时
 * 降级为「不导出 Config」——插件照常工作，只是「插件」页不出现配置表单，绝不因此让 host
 * 半身加载失败（INV-3）。包在 package.json 的 `peerDependencies` 里声明，profile 的模块解析
 * 会把它指向宿主安装里的副本（而不是仓库根的开发副本）。
 */
function schemasteryOf() {
  const usable = (value) => value !== null
    && (typeof value === 'object' || typeof value === 'function')
    && typeof value.object === 'function'
  try {
    const require = createRequire(import.meta.url)
    const loaded = require('@deepseek-ai/schemastery')
    if (usable(loaded)) return loaded
    if (loaded !== null && typeof loaded === 'object' && usable(loaded.default)) return loaded.default
    return null
  } catch {
    return null
  }
}

/**
 * 插件配置 schema：唯一字段 `projectParent`。
 *
 * `.volatile()` 让它成为「就地生效」的字段（DSH 设置表单只投影 volatile 字段，保存后 Loader
 * 把新值提交到运行中的 fiber，不重挂插件）。`normalizeConfig` 的 getter 每次读取都解析最新值，
 * 因此「插件」页保存后下一次 `/projects` 就按新目录扫描，无需重启 GUI。
 */
function configSchemaOf() {
  const z = schemasteryOf()
  if (z === null) return undefined
  try {
    const field = z.string()
    return z.object({ projectParent: typeof field.volatile === 'function' ? field.volatile() : field })
  } catch {
    return undefined
  }
}

/** 插件配置 schema（DSH「插件」页据此生成 `config.projectParent` 表单；取不到时为 undefined）。 */
export const Config = configSchemaOf()

/**
 * 本机缓存目录（R-15 / D13）：优先 `DSH_HOME`，否则 `~/.dsh`；
 * 缓存写 `storages/<插件名>/recent.json`（与本仓库其他插件一致），不入库、可重建。
 */
function storageRootOf() {
  const env = typeof process.env.DSH_HOME === 'string' ? process.env.DSH_HOME.trim() : ''
  return env === '' ? join(homedir(), '.dsh') : resolve(env)
}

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

/** 读配置值：volatile 字段是 { get() } 引用（Loader 就地提交），普通字段就是值本身。 */
function configValueOf(value) {
  if (value !== null && typeof value === 'object' && typeof value.get === 'function') {
    try {
      return value.get()
    } catch {
      return undefined
    }
  }
  return value
}

/**
 * 只取本插件认识的配置键；**每次读取都解析最新值**。
 *
 * 返回对象故意用 getter：`projectParent` 在「插件」页保存后由 Loader 提交到运行中的 volatile
 * 引用，operation 层每次请求重新读，立即生效（不重挂插件、不重启 GUI）。
 */
function normalizeConfig(config) {
  const record = config !== null && typeof config === 'object' && !Array.isArray(config) ? config : {}
  return {
    get projectParent() {
      let raw
      try {
        raw = record.projectParent
      } catch {
        return null
      }
      const value = configValueOf(raw)
      return typeof value === 'string' && value.trim() !== '' ? value.trim() : null
    },
  }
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
  const jobs = createJobTable()
  const templatesRoot = templatesRootOf()
  // 最近创建 / 纳管项目缓存：只补充发现范围，清单判定仍只看 manifest（INV-10）。
  const recentStore = createRecentStore({ file: join(storageRootOf(), 'storages', name, 'recent.json') })
  // 会话交接（R-11）：会话服务是可选服务，懒取（宿主服务可能晚于路由注册就绪）。
  // 取不到时 operation 层把交接降级为 delivered=false，任务照常 done / failed（INV-3）。
  const sessionControllerOf = () => optionalService(ctx, 'sessionController')

  ctx.effect(() => {
    const warn = warnOf(ctx)
    const disposers = []
    let child = null
    if (typeof ctx.inject === 'function') {
      try {
        child = ctx.inject(['webServer'], (routeCtx) => {
          // 回调里的异常会被 fiber 吞掉（表现为"路由静默为零"），这里自己兜住并记 warn。
          try {
            // subprocess 是可选依赖：有就交给 git 步骤，没有则引擎降级。
            const subprocess = optionalService(routeCtx, 'subprocess')
            const operations = createOperations({
              config: pluginConfig,
              templatesRoot,
              jobs,
              subprocess,
              recentStore,
              sessionControllerOf,
            })
            for (const route of createRoutes({ operations })) {
              try {
                disposers.push(routeCtx.webServer.register(route))
              } catch (error) {
                warn('register route ' + route.path + ' failed', error)
              }
            }
          } catch (error) {
            warn('set up routes failed', error)
          }
        })
      } catch (error) {
        warn('inject webServer failed', error)
      }
    }
    return () => {
      for (const dispose of disposers.splice(0)) {
        try {
          dispose()
        } catch {
          /* 幂等清理 */
        }
      }
      try {
        child?.dispose?.()
      } catch {
        /* 幂等清理 */
      }
      jobs.dispose()
    }
  }, 'dsh-vibe-studio: project routes')
}
