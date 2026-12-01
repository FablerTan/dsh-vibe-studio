/**
 * dsh-vibe-studio — 插件配置聚合（host kernel）
 *
 * 一个根 Config，字段按能力段聚合（扁平键：projectParent / tasks / 资源根）。
 * 加第二个能力的配置段时在这里加字段，不要在能力里各导一份 Config（一个 bundle 只能有一个根 Config）。
 *
 * schemastery 用 createRequire 软取：解析不到（或宿主副本过旧、没有 volatile 扩展）时降级为
 * 「不导出 Config」——插件照常工作，只是「插件」页不出现配置表单，绝不因此让 host 半身加载失败（INV-3）。
 */
import { createRequire } from 'node:module'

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
 * 插件配置 schema：P0 唯一字段 projectParent（volatile，保存后 Loader 就地提交）。
 * @returns {unknown} 取不到 schemastery 时为 undefined。
 */
export function configSchemaOf() {
  const z = schemasteryOf()
  if (z === null) return undefined
  try {
    /** volatile 字段由 Loader 就地提交（D21）；宿主副本过旧时退化为普通字段。 */
    const volatileOf = (field) => (typeof field.volatile === 'function' ? field.volatile() : field)
    return z.object({
      projectParent: volatileOf(z.string()),
      /**
       * R-104（提案 0103）：用户内容资源根（放模板与技能副本的上游，可编辑）。
       * 空 = 默认 `<DSH_HOME>/vibe-studio/`；非法（相对路径）只降级回默认根，不阻断 boot。
       * 配置卡片暂不渲染这一格（随 R-105 的技能管理页一起做）。
       */
      assetsRoot: volatileOf(z.string()),
      // R-26：自动派单开关与并发上限（保存即生效，无需重启）。
      autoDispatch: volatileOf(z.boolean().default(true)),
      maxRunningSessions: volatileOf(z.natural().min(1).max(10).default(8)),
      // R-32（提案 0032 B 段）：同项目并行派单上限；只有工作树模式打开时生效。
      maxRunningPerProject: volatileOf(z.natural().min(1).max(10).default(3)),
      // R-32：工作树模式默认关；开启前必须检测到宿主工作树服务（host 保存 / 派单时再校验）。
      worktreeMode: volatileOf(z.boolean().default(false)),
      // R-83（提案 0080）：合并后集成成功即自动提交集成产物（默认开；关掉 = 只写工作区）。
      integrateCommit: volatileOf(z.boolean().default(true)),
      /**
       * R-107（提案 0105 / D93）：agent 回写技能。默认开；关掉后 `vibe_skill_*` 写工具不再出现在项目会话里。
       * 写入仍强制 `reason`（≥ 8 字符）、版本快照与页面恢复（安全网不随开关关闭）。
       */
      agentSkillWrite: volatileOf(z.boolean().default(true)),
      /**
       * R-111（提案 0109 / D97）：技能回写提示词——被管理项目里常驻一段「解决完问题回写技能」的规则。
       * 默认开；关掉后不注入（回写不再有钩子 / 标记等其它层）。R-108 的收尾 steering 与 R-109 的
       * 提交钩子校验均已撤销。
       */
      agentSkillGuard: volatileOf(z.boolean().default(true)),
      /**
       * R-110（提案 0108 / D98）：技能落点放开到任意目录——没有 `vibe-studio.json` 的目录也按
       * `<目录>/.agents/skills` 当作落点。默认开；关掉即回到「只认被管理项目」的旧口径（回滚杠杆）。
       * 只影响技能落点，不改变「被管理项目」的判定（INV-10）。
       */
      skillTargetAnyDir: volatileOf(z.boolean().default(true)),
      /**
       * R-115（提案 0114）：资源根跨设备同步（WebDAV）。默认关；关掉后 `sync` 能力的每个 operation
       * 都回 `SYNC_DISABLED`（路由仍注册：volatile 配置保存后不重启也能开，回滚杠杆是「关掉即不可用」）。
       */
      syncEnabled: volatileOf(z.boolean().default(false)),
    })
  } catch {
    return undefined
  }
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
 * 只取本插件认识的配置键；每次读取都解析最新值（返回对象用 getter）。
 * @param {any} config
 */
export function normalizeConfig(config) {
  const record = config !== null && typeof config === 'object' && !Array.isArray(config) ? config : {}
  function rawOf(key) {
    try {
      return configValueOf(record[key])
    } catch {
      return undefined
    }
  }

  return {
    get projectParent() {
      const value = rawOf('projectParent')
      return typeof value === 'string' && value.trim() !== '' ? value.trim() : null
    },
    /** 用户内容资源根（R-104）：空 = 用默认根（由 kernel/paths.contentRootOf 决定）。 */
    get assetsRoot() {
      const value = rawOf('assetsRoot')
      return typeof value === 'string' && value.trim() !== '' ? value.trim() : null
    },
    /** 自动派单（R-26）：缺省开启；只有显式 false 才关闭。 */
    get autoDispatch() {
      const value = rawOf('autoDispatch')
      return value === undefined || value === null ? true : value !== false
    },
    /** 派单并发上限（R-26）：1..10，缺省 8（R-32 B 段）。 */
    get maxRunningSessions() {
      const number = Number(rawOf('maxRunningSessions'))
      if (!Number.isInteger(number) || number < 1) return 8
      return number > 10 ? 10 : number
    },
    /** 同项目派单并发上限（R-32）：1..10，缺省 3；工作树模式关闭时不生效。 */
    get maxRunningPerProject() {
      const number = Number(rawOf('maxRunningPerProject'))
      if (!Number.isInteger(number) || number < 1) return 3
      return number > 10 ? 10 : number
    },
    /** 工作树模式（R-32）：缺省关闭；只有显式 true 才开启。 */
    get worktreeMode() {
      return rawOf('worktreeMode') === true
    },
    /** 合并后自动提交集成产物（R-83）：缺省开启；只有显式 false 才关闭。 */
    get integrateCommit() {
      const value = rawOf('integrateCommit')
      return value === undefined || value === null ? true : value !== false
    },
    /** agent 回写技能（R-107）：缺省开启；只有显式 false 才关闭。 */
    get agentSkillWrite() {
      const value = rawOf('agentSkillWrite')
      return value === undefined || value === null ? true : value !== false
    },
    /** 技能回写提示词（R-111）：缺省开启；只有显式 false 才关闭。 */
    get agentSkillGuard() {
      const value = rawOf('agentSkillGuard')
      return value === undefined || value === null ? true : value !== false
    },
    /** 技能落点放开到任意目录（R-110）：缺省开启；只有显式 false 才回到「只认被管理项目」。 */
    get skillTargetAnyDir() {
      const value = rawOf('skillTargetAnyDir')
      return value === undefined || value === null ? true : value !== false
    },
    /** 资源根跨设备同步（R-115）：缺省关闭；只有显式 true 才开启（关着时 sync 的全部 operation 回 SYNC_DISABLED）。 */
    get syncEnabled() {
      return rawOf('syncEnabled') === true
    },
  }
}
