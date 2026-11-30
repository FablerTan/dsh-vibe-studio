/**
 * dsh-vibe-studio — 技能回写提示词（host skills 能力，R-107 / 提案 0105；R-111 / 提案 0109 起只留提示词层）
 *
 * 回写依赖一层常驻提示词：给 `systemPrompt` 注册一段规则（按会话过滤：只有 cwd 能解析出**技能落点**、
 * 且落点里至少一个已链接技能时才注入；落点可以是任意目录，R-110 / 提案 0108）。
 * **不监听工具调用、不写 `.git/` 标记、不在提交时拦截**——0107 的提交钩子层已由 0109 撤销。
 *
 * 纪律：
 *  - 不订阅 `session/event`、不 steering：回合收尾与提交都不被插件打断；
 *  - 提示词组装是同步的，生效判定走 30s 缓存：第一次取不到结论先不注入，探测完下一轮生效；
 *  - 缺 `systemPrompt` 服务 / 判定失败时静默跳过（INV-3），不影响宿主启动。
 */
import { readProjectModes } from '../model/project-links.js'

/** 提示词段的稳定名字（同名注册「最近作用域胜出」，重装不会叠加）。 */
export const WRITEBACK_SECTION_NAME = 'vibe-studio:skill-writeback'

/** 段顺序：放在工具说明之后、交付物引用之前（5100 在宿主 5000 / 9000 之间）。 */
export const WRITEBACK_SECTION_ORDER = 5100

/** 提示词段正文：只有回写规则与收尾自检，不再提钩子 / `--no-verify`。 */
export const WRITEBACK_SECTION_TEXT = [
  '## 技能回写（vibe-studio）',
  '这个会话在技能落点目录里（被管理项目，或任意目录的 `.agents/skills`），技能以软链接指向中央技能库。',
  '- 解决了一个非平凡问题（踩坑、根因、绕过平台限制）后，用 `vibe_skill_record` 往相关技能的',
  '  `references/pitfalls.md` 追加一条：标题 / 症状 / 原因 / 解决 / 验证。',
  '- 要改技能正文或子文件（不是踩坑）时用 `vibe_skill_write`，`reason` 写清为什么改（≥ 8 个字符）。',
  '- 收尾（尤其提交前）自检：这次改动里有没有下次值得复用的经验？有就回写，没有就别写——',
  '  技能库是经验库，不是流水日志。',
].join('\n')

/** 生效判定的缓存时长：提示词组装是同步的，第一次取不到就先不注入，探测完下一轮生效。 */
const ELIGIBILITY_TTL_MS = 30_000

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null
}

function asString(value) {
  return typeof value === 'string' ? value : ''
}

/**
 * @param {any} ctx Cordis 上下文（可选 systemPrompt 服务）
 * @param {{
 *   enabledOf?: () => boolean,
 *   contentRootOf?: () => string,
 *   projectTargetOf?: (path: string) => Promise<Record<string, any>>,
 *   warn?: (message: string, error?: unknown) => void,
 * }} deps
 * @returns {() => void} dispose（幂等）
 */
export function installSkillGuard(ctx, deps) {
  const record = asRecord(deps) ?? {}
  const enabledOf = typeof record.enabledOf === 'function' ? record.enabledOf : () => false
  const contentRootOf = typeof record.contentRootOf === 'function' ? record.contentRootOf : () => ''
  const projectTargetOf = typeof record.projectTargetOf === 'function' ? record.projectTargetOf : null
  const warn = typeof record.warn === 'function' ? record.warn : () => {}

  if (projectTargetOf === null) return () => {}
  if (ctx === null || typeof ctx !== 'object') return () => {}

  /** cwd → { at, ok }：提示词段是同步组装的，只能吃缓存。 */
  const eligibility = new Map()
  const disposers = []
  let disposed = false
  let child = null

  /** 落点里至少有一个**已链接**技能才注入（`linked` 才有回写落点）。 */
  async function eligibleOf(cwd) {
    if (!enabledOf() || asString(cwd) === '') return { ok: false }
    const cached = eligibility.get(cwd)
    if (cached !== undefined && Date.now() - cached.at < ELIGIBILITY_TTL_MS) return cached
    let ok = false
    try {
      const target = await projectTargetOf(cwd)
      if (asRecord(target)?.ok === true) {
        const modes = await readProjectModes({ project: target, contentRoot: contentRootOf() })
        const entries = Array.isArray(modes?.entries) ? modes.entries : []
        ok = entries.some((entry) => entry.state === 'linked')
      }
    } catch (error) {
      warn('技能回写提示词：判定会话是否生效失败（按不生效处理）', error)
      ok = false
    }
    const next = { at: Date.now(), ok }
    eligibility.set(cwd, next)
    return next
  }

  /** 同步的提示词段正文：拿不到结论就返回空（宿主按空文本不注入）。 */
  function sectionTextOf(context) {
    if (disposed || !enabledOf()) return ''
    const session = asRecord(asRecord(context)?.session)
    const cwd = asString(asRecord(session?.header)?.cwd)
    if (cwd === '') return ''
    const cached = eligibility.get(cwd)
    if (cached === undefined) {
      void eligibleOf(cwd)
      return ''
    }
    if (Date.now() - cached.at >= ELIGIBILITY_TTL_MS) void eligibleOf(cwd)
    return cached.ok ? WRITEBACK_SECTION_TEXT : ''
  }

  // 提示词段（`systemPrompt` 是可选服务，取不到就静默不注入）。
  if (typeof ctx.inject === 'function') {
    try {
      child = ctx.inject(['systemPrompt'], (scope) => {
        try {
          const registry = asRecord(scope)?.systemPrompt
          if (registry === null || registry === undefined || typeof registry.section !== 'function') return
          const dispose = registry.section({
            name: WRITEBACK_SECTION_NAME,
            order: WRITEBACK_SECTION_ORDER,
            text: sectionTextOf,
          })
          if (typeof dispose === 'function') disposers.push(dispose)
        } catch (error) {
          warn('技能回写提示词：注册提示词段失败（不生效）', error)
        }
      })
    } catch (error) {
      warn('技能回写提示词：注入 systemPrompt 失败（不生效）', error)
    }
  }

  return () => {
    if (disposed) return
    disposed = true
    eligibility.clear()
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
  }
}
