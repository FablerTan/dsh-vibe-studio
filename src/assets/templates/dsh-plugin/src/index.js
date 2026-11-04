/**
 * <id> — host 组合根（由 dsh-vibe-studio 于 <createdAt> 初始化）
 *
 * 只做装配：导出插件契约（name），按服务就绪时机注册能力。
 * 纪律：取不到服务时静默返回，永不 crash boot；业务逻辑放 src/host/ 或 src/client/。
 */
export const name = '<id>'

/**
 * host 半身入口。
 * @param {unknown} ctx Cordis 根上下文。
 * @param {Record<string, unknown>} [config] profile 补丁中的配置条目。
 */
export function apply(ctx, config) {
  // 空骨架：实现第一个能力时在这里按 ctx.inject([...]) 分面注册。
}
