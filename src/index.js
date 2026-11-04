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

/** 只取本插件认识的配置键；缺省 / 类型不对走默认值。 */
function normalizeConfig(config) {
  const record = config !== null && typeof config === 'object' && !Array.isArray(config) ? config : {}
  const parent = typeof record.projectParent === 'string' && record.projectParent.trim() !== ''
    ? record.projectParent.trim()
    : null
  return { projectParent: parent }
}

/**
 * host 半身入口。
 * @param {any} ctx Cordis 根上下文。
 * @param {Record<string, unknown>} [config] profile 补丁中 id 为 dsh-vibe-studio 的配置条目。
 */
export function apply(ctx, config) {
  if (ctx === null || typeof ctx !== 'object' || typeof ctx.effect !== 'function') return
  const pluginConfig = normalizeConfig(config)
  const jobs = createJobTable()
  const templatesRoot = templatesRootOf()
  // 最近创建 / 纳管项目缓存：只补充发现范围，清单判定仍只看 manifest（INV-10）。
  const recentStore = createRecentStore({ file: join(storageRootOf(), 'storages', name, 'recent.json') })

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
