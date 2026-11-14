/**
 * dsh-vibe-studio — 技能直发（host kernel，0060 / R-64）
 *
 * 插件按会话 cwd 直接向宿主的技能注册表提供技能，**项目内不再落副本**：
 *  - 只在「被管理项目」里发放：从 cwd 向上找到 `vibe-studio.json` 才提供（D-新 / INV-10）；
 *  - 技能清单来自模板 + `catalog.json`（与面板同一份资产口径，INV-1），正文每次按需重读；
 *  - rank 150 低于项目根（project-agents 200）：项目里若还留着旧副本，读到的仍是插件版本；
 *  - 资产变更后 `invalidate()`：改技能文本不必重启（注册表按 cwd 缓存，没有 TTL）；
 *  - 一切都是可选的：没有 `skills` 服务 / 资产缺失 / 解析失败只 warn，绝不抛（INV-3）。
 *
 * 本文件同时承载技能 frontmatter 的唯一解析实现（projects 的 model 从这里 import，不各写一份）。
 */
import { readFile } from 'node:fs/promises'
import { watch } from 'node:fs'
import { join, resolve, sep } from 'node:path'

/** 注册表里的 provider 名（同一层唯一）。 */
export const SKILL_PROVIDER_NAME = 'dsh-vibe-studio'

/**
 * 候选 rank：宿主文件系统 provider 的 project-agents 根是 200，这里压到 200 以下，
 * 让「插件版本」在项目还留着旧副本时胜出（与本仓 `.agents/skills/` 退役口径一致）。
 */
export const SKILL_PROVIDER_RANK = 150

/** 来源标记：技能随插件分发（prompt 可见的来源元数据，不是优先级）。 */
export const SKILL_PROVIDER_SOURCE = 'bundled'

/** 由插件发放的技能一律模型 / 用户都可调用（`/技能名` 仍然可用）。 */
const INVOCATION = Object.freeze({ modelInvocable: true, userInvocable: true })

/** 向上找项目根的层数上限：会话 cwd 是项目子目录时也能定位 manifest，但绝不无限爬。 */
const MAX_ASCEND = 8

/** 资产变更去抖（毫秒）：编辑器保存一次会触发多个事件。 */
const WATCH_DEBOUNCE_MS = 150

/** 技能 id 形态（与资产目录 / 模板 id 一致）。 */
const SKILL_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/

/**
 * 极简 YAML frontmatter 解析：只取单行标量（`name` / `description` / `whenToUse`），
 * 不引 YAML 依赖（INV-4）。技能资产的 frontmatter 由本仓维护，不需要完整 YAML。
 * @param {string} text
 * @returns {Record<string, string>}
 */
export function parseFrontmatter(text) {
  const match = String(text ?? '').match(/^---\r?\n([\s\S]*?)\r?\n---/)
  if (match === null) return {}
  const out = {}
  for (const line of match[1].split(/\r?\n/)) {
    const at = line.indexOf(':')
    if (at <= 0) continue
    const key = line.slice(0, at).trim()
    if (key === '' || key.startsWith('-')) continue
    let value = line.slice(at + 1).trim()
    if (value.length >= 2 && ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))) {
      value = value.slice(1, -1)
    }
    out[key] = value
  }
  return out
}

/** 去掉 frontmatter，只留正文（正文才是给模型看的指令）。 */
export function stripFrontmatter(text) {
  const match = String(text ?? '').match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/)
  const raw = String(text ?? '')
  if (match === null) return raw.trim()
  return raw.slice(match[0].length).trim()
}

function errorLine(error) {
  if (error === null || error === undefined) return '未知原因'
  return String(error.message ?? error).split('\n')[0]
}

function posixPath(path) {
  return path.split(sep).join('/')
}

/**
 * 从 cwd 向上找「被管理项目」的根目录：命中 `vibe-studio.json` 即停。
 * 只读、失败即 null（不抛）：不存在不是错误，读不出来也不该让技能发放崩掉。
 * @param {string} cwd
 * @param {(dir: string) => Promise<Record<string, any> | null>} readManifestAt
 * @returns {Promise<{ dir: string, manifest: Record<string, any> } | null>}
 */
async function findManagedProject(cwd, readManifestAt) {
  let dir
  try {
    dir = resolve(cwd)
  } catch {
    return null
  }
  for (let step = 0; step <= MAX_ASCEND; step += 1) {
    let found = null
    try {
      found = await readManifestAt(dir)
    } catch {
      found = null
    }
    if (found !== null && typeof found === 'object' && found.manifest !== null && typeof found.manifest === 'object') {
      return { dir, manifest: found.manifest }
    }
    const parent = resolve(dir, '..')
    if (parent === dir) break
    dir = parent
  }
  return null
}

/**
 * 造一个 provider：`list()` 按 cwd 决定发放哪些技能，`get()` 每次重读正文。
 *
 * @param {{
 *   skillsRoot: string,
 *   readManifestAt: (dir: string) => Promise<Record<string, any> | null>,
 *   skillCatalogOf: () => Promise<Array<{ id: string, name: string, description: string, whenToUse?: string, templates: string[] }>>,
 *   warn?: (message: string) => void,
 * }} deps
 */
export function createSkillsProvider(deps) {
  const warn = typeof deps?.warn === 'function' ? deps.warn : () => {}
  let warned = false
  const warnOnce = (message, error) => {
    if (warned) return
    warned = true
    warn('技能发放降级：' + message + '（' + errorLine(error) + '）')
  }

  /** 读一个技能目录的候选事实（缺 SKILL.md / frontmatter 不合规 → null，跳过该技能）。 */
  async function candidateOf(skillId) {
    const dir = join(deps.skillsRoot, skillId)
    const file = join(dir, 'SKILL.md')
    let text
    try {
      text = await readFile(file, 'utf8')
    } catch {
      return null
    }
    const meta = parseFrontmatter(text)
    const name = typeof meta.name === 'string' ? meta.name.trim() : ''
    const description = typeof meta.description === 'string' ? meta.description.trim() : ''
    if (!SKILL_ID_PATTERN.test(name) || description === '') return null
    const whenToUse = typeof meta.whenToUse === 'string' ? meta.whenToUse.trim() : ''
    return {
      name,
      description,
      ...(whenToUse === '' ? {} : { whenToUse }),
      invocation: INVOCATION,
      source: SKILL_PROVIDER_SOURCE,
      provider: SKILL_PROVIDER_NAME,
      rank: SKILL_PROVIDER_RANK,
      path: file,
      resourceBase: { kind: 'directory', path: posixPath(dir) },
      locator: file,
    }
  }

  return {
    name: SKILL_PROVIDER_NAME,
    /** 必须是 async：宿主注册表在带 signal 的调用上直接 `promise.then(...)`。 */
    async list(options) {
      const cwd = typeof options?.cwd === 'string' ? options.cwd.trim() : ''
      if (cwd === '') return []
      if (options?.signal?.aborted === true) return []
      let project = null
      try {
        project = await findManagedProject(cwd, deps.readManifestAt)
      } catch (error) {
        warnOnce('定位项目 manifest 失败', error)
        return []
      }
      if (project === null) return []
      const template = typeof project.manifest.template === 'string' ? project.manifest.template.trim() : ''
      if (template === '') return []
      let catalog
      try {
        catalog = await deps.skillCatalogOf()
      } catch (error) {
        warnOnce('读取技能 catalog 失败', error)
        return []
      }
      const candidates = []
      for (const skill of Array.isArray(catalog) ? catalog : []) {
        const id = typeof skill?.id === 'string' ? skill.id : ''
        if (id === '' || !SKILL_ID_PATTERN.test(id)) continue
        const templates = Array.isArray(skill.templates) ? skill.templates : []
        if (!templates.includes(template)) continue
        if (options?.signal?.aborted === true) return []
        let candidate = null
        try {
          candidate = await candidateOf(id)
        } catch (error) {
          warnOnce('读取技能 ' + id + ' 失败', error)
          candidate = null
        }
        if (candidate !== null) candidates.push(candidate)
      }
      return candidates
    },

    async get(candidate) {
      const file = typeof candidate?.locator === 'string' ? candidate.locator : ''
      if (file === '') return undefined
      let text
      try {
        text = await readFile(file, 'utf8')
      } catch {
        return undefined
      }
      const meta = parseFrontmatter(text)
      const name = typeof meta.name === 'string' ? meta.name.trim() : ''
      // 名称在发现与加载之间变了：视为过期选择，让注册表下次重新发现（不返回错名字的正文）。
      if (name !== candidate.name) return undefined
      const description = typeof meta.description === 'string' ? meta.description.trim() : ''
      if (description === '') return undefined
      const whenToUse = typeof meta.whenToUse === 'string' ? meta.whenToUse.trim() : ''
      return {
        name,
        description,
        ...(whenToUse === '' ? {} : { whenToUse }),
        invocation: INVOCATION,
        source: SKILL_PROVIDER_SOURCE,
        provider: SKILL_PROVIDER_NAME,
        path: file,
        resourceBase: { kind: 'directory', path: posixPath(dirOf(file)) },
        content: stripFrontmatter(text),
      }
    },
  }
}

function dirOf(file) {
  const at = file.lastIndexOf(sep)
  return at <= 0 ? file : file.slice(0, at)
}

/**
 * 盯住技能资产目录，变更后去抖调 `invalidate()`（注册表按 cwd 缓存且没有 TTL）。
 * 失败只 warn：没有 watcher 时技能仍可用，只是改完要重启。
 * @param {string} skillsRoot
 * @param {() => void} invalidate
 * @param {(message: string, error: unknown) => void} warn
 * @returns {() => void} 关闭 watcher 的幂等 disposer
 */
function watchSkills(skillsRoot, invalidate, warn) {
  let timer = null
  let watcher = null
  try {
    watcher = watch(skillsRoot, { recursive: true }, () => {
      if (timer !== null) clearTimeout(timer)
      timer = setTimeout(() => {
        timer = null
        try {
          invalidate()
        } catch (error) {
          warn('技能缓存失效失败', error)
        }
      }, WATCH_DEBOUNCE_MS)
      timer.unref?.()
    })
    watcher.on?.('error', (error) => warn('技能资产监听失败', error))
    // 不把宿主进程钉住：watcher 只是「改完技能后失效缓存」的触发器。
    watcher.unref?.()
  } catch (error) {
    warn('技能资产监听不可用（改完技能需要重启）', error)
    return () => {}
  }
  return () => {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
    try {
      watcher.close()
    } catch {
      /* 幂等关闭 */
    }
  }
}

/**
 * 把「插件直发技能」注册进宿主注册表（可选能力：没有 `skills` 服务就静默空转）。
 *
 * @param {any} ctx Cordis 上下文
 * @param {Parameters<typeof createSkillsProvider>[0]} deps
 * @returns {() => void} 幂等 disposer（关 watcher + 停 fiber）
 */
export function installSkillsProvider(ctx, deps) {
  const warn = typeof deps?.warn === 'function' ? deps.warn : () => {}
  if (ctx === null || typeof ctx !== 'object' || typeof ctx.inject !== 'function') return () => {}
  const provider = createSkillsProvider(deps)
  const unregisterFns = []
  let disposeWatch = null
  let fiber = null
  try {
    fiber = ctx.inject(['skills'], (scope) => {
      try {
        const skills = scope !== null && typeof scope === 'object' ? scope.skills : undefined
        if (skills === undefined || typeof skills.registerProvider !== 'function') return
        const unregister = skills.registerProvider((control) => {
          disposeWatch = watchSkills(
            deps.skillsRoot,
            () => control?.invalidate?.(),
            (message, error) => warn('技能直发降级：' + message + '（' + errorLine(error) + '）'),
          )
          try {
            control?.signal?.addEventListener?.('abort', () => {
              disposeWatch?.()
              disposeWatch = null
            })
          } catch {
            /* 信号不可用时由 disposer 兜底 */
          }
          return provider
        })
        if (typeof unregister === 'function') unregisterFns.push(unregister)
      } catch (error) {
        warn('技能注册失败（不影响面板与路由）', error)
      }
    })
  } catch (error) {
    warn('注入 skills 服务失败（不影响面板与路由）', error)
  }
  return () => {
    disposeWatch?.()
    disposeWatch = null
    for (const unregister of unregisterFns.splice(0)) {
      try {
        unregister()
      } catch {
        /* 幂等清理 */
      }
    }
    try {
      fiber?.dispose?.()
    } catch {
      /* 幂等清理 */
    }
  }
}
