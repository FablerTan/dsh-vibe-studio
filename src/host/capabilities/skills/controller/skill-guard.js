/**
 * dsh-vibe-studio — 技能回写校验（host skills 能力，R-109 / 提案 0107 / D96）
 *
 * 0106 的 B 层（回合收尾 `agent/turn-stopping` steer 一次）在实机上会误伤纯调研回合，且时机不对：
 * 「这次改动要不要沉淀经验」真正能判定的是**提交那一刻**。本文件把校验挪到提交钩子：
 *  - **A 提示词段**：给 `systemPrompt` 注册常驻规则（按会话过滤：只有被管理项目 + 有链接技能才注入）；
 *  - **待回写标记**：会话里用文件修改类工具（`edit` / `write` / `apply_patch`）改过项目文件，
 *    就在 `<git-common-dir>/vibe-studio-skill-writeback` 落一个标记；调过 `vibe_skill_record` /
 *    `vibe_skill_write` 就删掉。模板钩子 `pre-commit` 见到标记拒绝提交、`post-commit` 提交落地后清掉。
 *
 * 纪律：
 *  - 不监听收尾、不 steering：回合结束不再被打断（B 层随本提案撤销，`steerSession` 一并删除）；
 *  - 标记只写 `.git/`（不进工作区、不入库），项目不是 git 仓库 / 缺服务时静默跳过（INV-3）；
 *  - `bash` 不记：跑探针、查状态不该产生待回写标记（间接改文件属于已知漏检，提案已登记）；
 *  - 不写项目正文、不新增路由 / operation / 工具契约。
 */
import { lstat, readFile, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { readProjectModes } from '../model/project-links.js'

/** 提示词段的稳定名字（同名注册「最近作用域胜出」，重装不会叠加）。 */
export const WRITEBACK_SECTION_NAME = 'vibe-studio:skill-writeback'

/** 段顺序：放在工具说明之后、交付物引用之前（5100 在宿主 5000 / 9000 之间）。 */
export const WRITEBACK_SECTION_ORDER = 5100

/** 待回写标记的文件名（落在 `<git-common-dir>/` 下，模板钩子按同名读取）。 */
export const MARKER_FILE_NAME = 'vibe-studio-skill-writeback'

/** 提示词段正文（A）。 */
export const WRITEBACK_SECTION_TEXT = [
  '## 技能回写（vibe-studio）',
  '这个会话在被管理的 vibe-studio 项目里，项目技能以软链接指向中央技能库。',
  '- 解决了一个非平凡问题（踩坑、根因、绕过平台限制）后，用 `vibe_skill_record` 往相关技能的',
  '  `references/pitfalls.md` 追加一条：标题 / 症状 / 原因 / 解决 / 验证。',
  '- 要改技能正文或子文件（不是踩坑）时用 `vibe_skill_write`，`reason` 写清为什么改（≥ 8 个字符）。',
  '- 提交前有钩子校验：这一轮用 `edit` / `write` / `apply_patch` 改过文件却没回写，`git commit` 会被',
  '  `.git/hooks/pre-commit` 拒绝；确实没有可复用经验时用 `git commit --no-verify` 并在提交信息里说明原因。',
  '- 没有可复用的经验就别写：技能库是经验库，不是流水日志。',
].join('\n')

/** 视为「动过手」的工具名（只认文件修改类；`bash` 不算，见文件头）。 */
export const WORK_TOOL_NAMES = ['edit', 'write', 'apply_patch']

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

/**
 * 解析项目的 **git 公共目录**（不 spawn git）：`.git` 是目录就是它；是文件（worktree / submodule）
 * 则读 `gitdir:` 指向，再读该目录的 `commondir` 回到共享的 `.git`。都不是 → 空串（不写标记）。
 * @param {string} projectPath
 * @returns {Promise<string>}
 */
export async function resolveGitCommonDir(projectPath) {
  const base = asString(projectPath)
  if (base === '') return ''
  const gitPath = join(base, '.git')
  let stat = null
  try {
    stat = await lstat(gitPath)
  } catch {
    return ''
  }
  if (stat.isDirectory()) return gitPath
  if (!stat.isFile()) return ''
  let text = ''
  try {
    text = await readFile(gitPath, 'utf8')
  } catch {
    return ''
  }
  const match = /^gitdir:\s*(.+)$/m.exec(text)
  if (match === null) return ''
  const gitdir = resolve(base, match[1].trim())
  try {
    const common = (await readFile(join(gitdir, 'commondir'), 'utf8')).trim()
    if (common !== '') return resolve(gitdir, common)
  } catch {
    /* 普通 gitdir 文件（submodule 等）没有 commondir：就把 gitdir 当公共目录 */
  }
  return gitdir
}

/**
 * 待回写标记的绝对路径（项目不是 git 仓库 → 空串）。
 * @param {string} projectPath
 * @returns {Promise<string>}
 */
export async function markerPathOf(projectPath) {
  const dir = await resolveGitCommonDir(projectPath)
  return dir === '' ? '' : join(dir, MARKER_FILE_NAME)
}

/**
 * 写标记（幂等覆盖）。内容一行，便于排错时看出是谁留下的。
 * @param {string} markerPath
 * @param {{ sessionId?: string, cwd?: string, at?: string }} [info]
 * @returns {Promise<boolean>}
 */
export async function writeMarker(markerPath, info = {}) {
  const path = asString(markerPath)
  if (path === '') return false
  const at = asString(info.at) === '' ? new Date().toISOString() : asString(info.at)
  const line = 'session=' + asString(info.sessionId) + ' at=' + at + ' cwd=' + asString(info.cwd) + '\n'
  await writeFile(path, line, 'utf8')
  return true
}

/**
 * 删标记（不存在也算成功）。
 * @param {string} markerPath
 * @returns {Promise<boolean>}
 */
export async function clearMarker(markerPath) {
  const path = asString(markerPath)
  if (path === '') return false
  try {
    await rm(path, { force: true })
  } catch {
    return false
  }
  return true
}

/** 工具名归类：`'work'`（文件修改）/ `'write'`（已回写技能）/ `''`。 */
export function toolKindOf(name) {
  const normalized = asString(name).trim().toLowerCase()
  if (normalized === '') return ''
  if (SKILL_WRITE_TOOL_NAMES.includes(normalized)) return 'write'
  if (WORK_TOOL_NAMES.includes(normalized)) return 'work'
  return ''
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

  /** cwd → { at, ok, projectPath }：提示词段是同步组装的，只能吃缓存；标记写入复用同一份。 */
  const eligibility = new Map()
  /** projectPath → 标记路径（稳定值，解析一次）。 */
  const markers = new Map()
  const disposers = []
  let disposed = false
  let child = null

  /** 项目里至少有一个**已链接**技能才算生效（`linked` 才有回写落点）。 */
  async function eligibleOf(cwd) {
    if (!enabledOf() || asString(cwd) === '') return { ok: false, projectPath: '' }
    const cached = eligibility.get(cwd)
    if (cached !== undefined && Date.now() - cached.at < ELIGIBILITY_TTL_MS) return cached
    let view = { ok: false, projectPath: '' }
    try {
      const target = await projectTargetOf(cwd)
      if (asRecord(target)?.ok === true) {
        const modes = await readProjectModes({ project: target, contentRoot: contentRootOf() })
        const linked = (Array.isArray(modes?.entries) ? modes.entries : []).some((entry) => entry.state === 'linked')
        view = { ok: linked, projectPath: asString(target.path) }
      }
    } catch (error) {
      warn('技能回写校验：判定项目是否生效失败（按不生效处理）', error)
      view = { ok: false, projectPath: '' }
    }
    const next = { at: Date.now(), ok: view.ok, projectPath: view.projectPath }
    eligibility.set(cwd, next)
    return next
  }

  /** 项目标记路径（空串 = 不是 git 仓库 / 解析失败）。 */
  async function markerOf(projectPath) {
    const cached = markers.get(projectPath)
    if (cached !== undefined) return cached
    let path = ''
    try {
      path = await markerPathOf(projectPath)
    } catch (error) {
      warn('技能回写校验：解析 .git 目录失败（不落标记）', error)
      path = ''
    }
    markers.set(projectPath, path)
    return path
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

  /** 标记维护：动过文件 → 写；回写技能 → 删。整条链路吞异常（事件监听不能影响宿主）。 */
  function track(cwd, sessionId, kind) {
    void (async () => {
      try {
        const view = await eligibleOf(cwd)
        if (!view.ok) return
        const path = await markerOf(view.projectPath)
        if (path === '') return
        if (kind === 'work') await writeMarker(path, { sessionId, cwd })
        else await clearMarker(path)
      } catch (error) {
        warn('技能回写校验：维护待回写标记失败（已忽略）', error)
      }
    })()
  }

  function onSessionEvent(session, event) {
    try {
      if (disposed) return
      const payload = asRecord(event)
      if (payload === null || payload.type !== 'tool/call') return
      const header = asRecord(asRecord(session)?.header) ?? {}
      const cwd = asString(header.cwd)
      if (cwd === '') return
      const kind = toolKindOf(asRecord(payload.data)?.name)
      if (kind === '') return
      track(cwd, asString(header.id), kind)
    } catch {
      /* 监听器异常不能影响宿主事件派发 */
    }
  }

  if (typeof ctx.on === 'function') {
    try {
      const dispose = ctx.on('session/event', onSessionEvent)
      if (typeof dispose === 'function') disposers.push(dispose)
    } catch (error) {
      warn('技能回写校验：订阅 session/event 失败（待回写标记不生效）', error)
    }
  }

  // A：提示词段（`systemPrompt` 是可选服务，取不到就只有标记这一层）。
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
          warn('技能回写校验：注册提示词段失败（A 层不生效）', error)
        }
      })
    } catch (error) {
      warn('技能回写校验：注入 systemPrompt 失败（A 层不生效）', error)
    }
  }

  return () => {
    if (disposed) return
    disposed = true
    eligibility.clear()
    markers.clear()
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

/** 探针 / 内部调用用的判定入口（不依赖 ctx）：工具名 → 该维护哪种标记。 */
export function markerActionOf(name) {
  const kind = toolKindOf(name)
  if (kind === 'work') return 'write'
  if (kind === 'write') return 'clear'
  return ''
}
