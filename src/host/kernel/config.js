/**
 * dsh-vibe-studio — 插件配置聚合（host kernel）
 *
 * 一个根 Config，字段按能力段聚合；P0 仍只有扁平 projectParent（用户可见面不变）。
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
    const field = z.string()
    return z.object({ projectParent: typeof field.volatile === 'function' ? field.volatile() : field })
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
