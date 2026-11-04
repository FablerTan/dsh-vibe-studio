/**
 * dsh-project-init — host 半身（空骨架）
 *
 * 当前只导出插件契约，不注册任何工具 / HTTP 路由。规划（v1，尚未实现）：
 *  - HTTP 面：GET /dsh-project-init/catalog、POST /dsh-project-init/run、
 *    GET /dsh-project-init/state、POST /dsh-project-init/cancel；
 *  - agent 工具：project_init（action: catalog | scaffold | check），与面板共用同一 operation 层。
 *
 * 纪律：apply(ctx) 取不到服务时静默返回，**永不 crash boot**；零外部依赖（只用 node: 内置模块）。
 */

/** 插件名 = 目录名 = 包名。 */
export const name = 'dsh-project-init'

/**
 * host 半身入口（空骨架）。
 * @param {unknown} ctx - Cordis 根上下文。
 * @param {Record<string, unknown>} [config] - profile 补丁中 id 为 dsh-project-init 的配置条目。
 */
export function apply(ctx, config) {
  // 空骨架：不注册任何东西。实现 v1 时在此按 ctx.inject(['webServer'] / ['tools']) 分面注册。
}
