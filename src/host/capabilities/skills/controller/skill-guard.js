/**
 * dsh-vibe-studio — 技能回写闸门（host skills 能力，R-108 / 提案 0106 / D95）
 *
 * R-107 只解决了「能不能回写」（工具 + 原因门控 + 版本）；本文件补「会不会回写」的触发，分两层：
 *  - **A 提示词段**：给 `systemPrompt` 注册一段常驻规则（按会话过滤：只有被管理项目 + 有链接技能才注入）；
 *  - **B 回合收尾**：监听 `agent/turn-stopping`——这一轮**动过手**（改文件 / 跑命令）却没调用过
 *    `vibe_skill_record` / `vibe_skill_write`，就用一次 steering 把「把经验写回技能」塞回下一轮。
 *
 * 纪律：
 *  - `agent/turn-stopping` 是 **serial** 收尾钩子，抛错会破坏收尾：整条链路 try/catch，失败只 warn；
 *  - 每回合最多 steer 一次（免得「你去写 ↔ 没什么可写」死循环），模型可回「无需记录」再结束；
 *  - 不写任何文件、不新增路由 / operation：它只是「提示 + 一次投递」（INV-5 不受影响）；
 *  - 宿主缺 `systemPrompt` / `sessionController` / 事件总线时静默不装（INV-3）。
 */
import { agentCwdOf } from '../../../kernel/session.js'
import { readProjectModes } from '../model/project-links.js'

/** 提示词段的稳定名字（同名注册「最近作用域胜出」，重装不会叠加）。 */
export const WRITEBACK_SECTION_NAME = 'vibe-studio:skill-writeback'

/** 段顺序：放在工具说明之后、交付物引用之前（5100 在宿主 5000 / 9000 之间）。 */
export const WRITEBACK_SECTION_ORDER = 5100

/** 提示词段正文（A）。 */
export const WRITEBACK_SECTION_TEXT = [
  '## 技能回写（vibe-studio）',
  '这个会话在被管理的 vibe-studio 项目里，项目技能以软链接指向中央技能库。',
  '- 解决了一个非平凡问题（踩坑、根因、绕过平台限制）后，用 `vibe_skill_record` 往相关技能的',
  '  `references/pitfalls.md` 追加一条：标题 / 症状 / 原因 / 解决 / 验证。',
  '- 要改技能正文或子文件（不是踩坑）时用 `vibe_skill_write`，`reason` 写清为什么改（≥ 8 个字符）。',
  '- 没有可复用的经验就别写：技能库是经验库，不是流水日志。',
].join('\n')

/** 收尾提示正文（B）：允许模型明确拒绝。 */
export const NUDGE_TEXT = [
  '收尾检查（技能回写）：这一轮你改动过文件或命令，但还没有回写技能。',
  '若刚才解决的是可复用的坑（症状 / 根因 / 修法 / 验证），现在用 vibe_skill_record 记到相关技能的 references/pitfalls.md；',
  '确实没有可复用的经验，回复「无需记录」即可结束本轮。',
].join('')

/** 视为「动过手」的工具名（小写比较）。 */
export const WORK_TOOL_NAMES = ['edit', 'write', 'apply_patch', 'bash']

/** 视为「已回写」的工具名（小写比较）。 */
export const SKILL_WRITE_TOOL_NAMES = ['vibe_skill_record', 'vibe_skill_write']

/** 生效判定的缓存时长：提示词组装是同步的，第一次取不到就先不注入，探测完下一轮生效。 */
const ELIGIBILITY_TTL_MS = 30_000

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null
}

function asString(value) {
  return typeof value === 'string' ? value : ''
}

/** agent / session 上的会话 id（取不到给空串）。 */
export function sessionIdOf(agent) {
  const session = asRecord(asRecord(agent)?.session)
  const header = asRecord(session?.header)
  return asString(header?.id)
}

/** 一个回合的观察状态（`{ turn, work, wrote, steered }`）。 */
export function createGuardState(turn) {
  return { turn: typeof turn === 'number' && Number.isFinite(turn) ? turn : 0, work: false, wrote: false, steered: false }
}

/** 是否需要收尾提示：动过手、没回写、本回合还没提示过。 */
export function needsNudge(state) {
  const record = asRecord(state)
  if (record === null) return false
  return record.work === true && record.wrote !== true && record.steered !== true
}

/** 工具名归类：`'work'` / `'write'`（已回写）/ `''`。 */
export function toolKindOf(name) {
  const normalized = asString(name).trim().toLowerCase()
  if (normalized === '') return ''
  if (SKILL_WRITE_TOOL_NAMES.includes(normalized)) return 'write'
  if (WORK_TOOL_NAMES.includes(normalized)) return 'work'
  return ''
}

/**
 * @param {any} ctx Cordis 上下文（可选事件总线 / systemPrompt 服务）
 * @param {{
 *   enabledOf?: () => boolean,
 *   contentRootOf?: () => string,
 *   projectTargetOf?: (path: string) => Promise<Record<string, any>>,
 *   workingDirectoryOf?: () => any,
 *   steer?: (input: { sessionId: string, text: string }) => Promise<{ ok: boolean, code?: string, message?: string }>,
 *   warn?: (message: string, error?: unknown) => void,
 * }} deps
 * @returns {() => void} dispose（幂等）
 */
export function installSkillGuard(ctx, deps) {
  const record = asRecord(deps) ?? {}
  const enabledOf = typeof record.enabledOf === 'function' ? record.enabledOf : () => false
  const contentRootOf = typeof record.contentRootOf === 'function' ? record.contentRootOf : () => ''
  const projectTargetOf = typeof record.projectTargetOf === 'function' ? record.projectTargetOf : null
  const workingDirectoryOf = typeof record.workingDirectoryOf === 'function' ? record.workingDirectoryOf : () => undefined
  const steer = typeof record.steer === 'function' ? record.steer : null
  const warn = typeof record.warn === 'function' ? record.warn : () => {}

  if (projectTargetOf === null || steer === null) return () => {}
  if (ctx === null || typeof ctx !== 'object') return () => {}

  /** sessionId → 本回合观察状态。 */
  const states = new Map()
  /** cwd → { at, ok }：提示词段是同步组装的，只能吃缓存。 */
  const eligibility = new Map()
  const disposers = []
  let disposed = false
  let child = null

  function stateOf(sessionId, turn) {
    const current = states.get(sessionId)
    if (current !== undefined && current.turn === turn) return current
    const next = createGuardState(turn)
    states.set(sessionId, next)
    return next
  }

  /** 项目里至少有一个**已链接**技能才算生效（`linked` 才有回写落点）。 */
  async function eligibleOf(cwd) {
    if (!enabledOf() || asString(cwd) === '') return false
    const cached = eligibility.get(cwd)
    if (cached !== undefined && Date.now() - cached.at < ELIGIBILITY_TTL_MS) return cached.ok
    let ok = false
    try {
      const target = await projectTargetOf(cwd)
      if (asRecord(target)?.ok === true) {
        const view = await readProjectModes({ project: target, contentRoot: contentRootOf() })
        ok = (Array.isArray(view?.entries) ? view.entries : []).some((entry) => entry.state === 'linked')
      }
    } catch (error) {
      warn('技能回写闸门：判定项目是否生效失败（按不生效处理）', error)
      ok = false
    }
    eligibility.set(cwd, { at: Date.now(), ok })
    return ok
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
    if (Date.now() - cached.at >= ELIGIBILITY_TTL_MS) {
      void eligibleOf(cwd)
      return cached.ok ? WRITEBACK_SECTION_TEXT : ''
    }
    return cached.ok ? WRITEBACK_SECTION_TEXT : ''
  }

  function onSessionEvent(session, event) {
    try {
      const payload = asRecord(event)
      if (payload === null || disposed) return
      const sessionId = asString(asRecord(asRecord(session)?.header)?.id)
      if (sessionId === '') return
      if (payload.type === 'turn/end') {
        states.delete(sessionId)
        return
      }
      if (payload.type !== 'tool/call') return
      const data = asRecord(payload.data) ?? {}
      const state = stateOf(sessionId, data.turn)
      const kind = toolKindOf(data.name)
      if (kind === 'write') state.wrote = true
      else if (kind === 'work') state.work = true
    } catch {
      /* 监听器异常不能影响宿主事件派发 */
    }
  }

  async function onTurnStopping(payload) {
    try {
      if (disposed || !enabledOf()) return
      const request = asRecord(payload) ?? {}
      const agent = asRecord(request.agent)
      const sessionId = sessionIdOf(agent)
      if (sessionId === '') return
      const state = states.get(sessionId)
      if (state === undefined || state.steered === true || !needsNudge(state)) return
      const cwd = await agentCwdOf(agent, workingDirectoryOf, request.signal)
      if (!(await eligibleOf(cwd))) return
      // 先记「已提示」再投递：并发 / 重入时不会投两条。
      state.steered = true
      const result = await steer({ sessionId, text: NUDGE_TEXT })
      if (asRecord(result)?.ok !== true) {
        warn('技能回写闸门：收尾提示投递失败（不影响本轮收尾）', asString(asRecord(result)?.message))
      }
    } catch (error) {
      warn('技能回写闸门：收尾检查失败（已忽略）', error)
    }
  }

  if (typeof ctx.on === 'function') {
    for (const [event, handler] of [['session/event', onSessionEvent], ['agent/turn-stopping', onTurnStopping]]) {
      try {
        const dispose = ctx.on(event, handler)
        if (typeof dispose === 'function') disposers.push(dispose)
      } catch (error) {
        warn('技能回写闸门：订阅 ' + event + ' 失败（该层不生效）', error)
      }
    }
  }

  // A：提示词段（`systemPrompt` 是可选服务，取不到就只留 B）。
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
          warn('技能回写闸门：注册提示词段失败（A 层不生效）', error)
        }
      })
    } catch (error) {
      warn('技能回写闸门：注入 systemPrompt 失败（A 层不生效）', error)
    }
  }

  return () => {
    if (disposed) return
    disposed = true
    states.clear()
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

/** 探针 / 内部调用用的判定入口（不依赖 ctx）。 */
export function guardDecisionOf(input) {
  const request = asRecord(input) ?? {}
  if (request.enabled !== true) return { nudge: false, reason: 'disabled' }
  if (request.linked !== true) return { nudge: false, reason: 'no-linked-skill' }
  const state = createGuardState(request.turn)
  state.work = request.work === true
  state.wrote = request.wrote === true
  state.steered = request.steered === true
  if (!needsNudge(state)) return { nudge: false, reason: state.work !== true ? 'no-work' : (state.wrote === true ? 'already-wrote' : 'already-nudged') }
  return { nudge: true, reason: '' }
}
