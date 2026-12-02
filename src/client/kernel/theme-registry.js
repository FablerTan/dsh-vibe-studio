/**
 * dsh-vibe-studio — client kernel：主题注册表（R-116 / 提案 0115）
 *
 * 主题 = 一份 --vibe-* 覆盖表，不是一份完整 CSS。接口只做四件事：
 *   registerTheme / listThemes / applyTheme / resolvedTokenOf
 * 另外 themeCssText() 给样式注入器拼令牌块，activeThemeId() 给未来设置行读当前值。
 *
 * 设计约束：
 * - 所有主题的 CSS 一次注入；切换只改 document.body.dataset.vibeTheme，不重建 <style>、不闪。
 * - 令牌块必须生成 body / body[data-vibe-theme='id'] 选择器：宿主 --dsw-alias-* 定义在 body，
 *   CSS 自定义属性只向下继承，写到 :root / html 会全部落到 fallback（见 docs/client-theme.md）。
 * - 未知 id / 非法令牌 / 缺 document / 缺 localStorage 全部静默降级，绝不抛（INV-3）。
 * - 持久化键 dsh-vibe-studio/theme；启动只读，applyTheme(id, { persist: true }) 才写。
 */

const VIBE_THEME_STORAGE_KEY = 'dsh-vibe-studio/theme'
const VIBE_THEME_ID_PATTERN = /^[a-z0-9-]+$/

/** id → { id, label, description, tokens }（默认主题 dsh 永远第一位）。 */
const VIBE_THEME_REGISTRY = new Map()

/** 内存里的当前主题；有 document 时以 body.dataset.vibeTheme 为准。 */
let VIBE_ACTIVE_THEME_ID = 'dsh'

/** 注入器的刷新钩子：注册表不直接依赖 <style>，由 kernel/theme.js 装配时挂上。 */
let VIBE_THEME_STYLE_SINK = null

/** themeCssText 的缓存：注册新主题时失效。 */
let VIBE_THEME_CSS_CACHE = null

/** 安全 warn：探针 / 老宿主没有 console 时静默。 */
function themeWarn(message) {
  try {
    if (typeof console !== 'undefined' && console !== null && typeof console.warn === 'function') {
      console.warn('[dsh-vibe-studio] ' + message)
    }
  } catch {
    /* 日志失败不影响主题 */
  }
}

/** 令牌值只收单行文本，禁止注入 CSS 结构。 */
function isThemeTokenValue(value) {
  if (typeof value !== 'string') return false
  const text = value.trim()
  if (text === '' || text.indexOf('\n') >= 0 || text.indexOf('\r') >= 0) return false
  if (text.indexOf('{') >= 0 || text.indexOf('}') >= 0 || text.indexOf(';') >= 0) return false
  if (/!important/i.test(text)) return false
  return true
}

function isThemeTokenName(name) {
  return VIBE_THEME_TOKEN_NAMES.indexOf(name) >= 0
}

/** 只追加 / 覆盖非默认主题；dsh 保留给默认映射。返回是否注册成功。 */
function registerTheme(theme) {
  try {
    if (theme === null || typeof theme !== 'object') return false
    const id = typeof theme.id === 'string' ? theme.id.trim() : ''
    if (!VIBE_THEME_ID_PATTERN.test(id) || id === 'dsh') return false
    const tokens = {}
    const rawTokens = theme.tokens
    if (rawTokens !== null && typeof rawTokens === 'object') {
      for (const key of Object.keys(rawTokens)) {
        if (!isThemeTokenName(key)) {
          themeWarn('忽略未知主题令牌 ' + key)
          continue
        }
        const value = rawTokens[key]
        if (!isThemeTokenValue(value)) {
          themeWarn('忽略非法主题令牌值 ' + key)
          continue
        }
        tokens[key] = value.trim()
      }
    }
    VIBE_THEME_REGISTRY.set(id, {
      id,
      label: typeof theme.label === 'string' && theme.label.trim() !== '' ? theme.label.trim() : id,
      description: typeof theme.description === 'string' ? theme.description.trim() : '',
      tokens,
    })
    VIBE_THEME_CSS_CACHE = null
    refreshThemeStyle()
    return true
  } catch {
    return false
  }
}

/** 已注册主题的元信息（不含令牌表；默认主题永远第一）。 */
function listThemes() {
  const themes = []
  for (const theme of VIBE_THEME_REGISTRY.values()) {
    themes.push({ id: theme.id, label: theme.label, description: theme.description })
  }
  return themes
}

/** 读 body 上的主题标记；没有 document 时退回内存值。 */
function activeThemeId() {
  try {
    if (typeof document !== 'undefined' && document !== null && document.body) {
      const dataset = document.body.dataset
      const value = dataset !== null && dataset !== undefined ? dataset.vibeTheme : ''
      if (typeof value === 'string' && VIBE_THEME_REGISTRY.has(value)) return value
    }
  } catch {
    /* 读不到就退回内存值 */
  }
  return VIBE_ACTIVE_THEME_ID
}

/**
 * 切换主题：未知 id 回退 dsh；只改 body 的 data 属性，不重建样式表。
 * @param {string} id 主题 id
 * @param {{ persist?: boolean }} [options] persist 缺省 false（本轮不写 localStorage）
 * @returns {string} 实际生效的主题 id
 */
function applyTheme(id, options) {
  const requested = typeof id === 'string' ? id.trim() : ''
  const resolved = VIBE_THEME_REGISTRY.has(requested) ? requested : 'dsh'
  VIBE_ACTIVE_THEME_ID = resolved
  try {
    if (typeof document !== 'undefined' && document !== null && document.body) {
      const body = document.body
      if (body.dataset !== null && body.dataset !== undefined && typeof body.dataset === 'object') {
        body.dataset.vibeTheme = resolved
      } else if (typeof body.setAttribute === 'function') {
        body.setAttribute('data-vibe-theme', resolved)
      }
    }
  } catch {
    /* 没有 body / dataset 时内存值仍然生效（下次注入样式时补上） */
  }
  if (options !== null && options !== undefined && options.persist === true) {
    writePersistedThemeId(resolved)
  }
  return resolved
}

/** 生成全部主题的令牌 CSS：默认块在 body，主题覆盖块在 body[data-vibe-theme='id']。 */
function themeCssText() {
  if (VIBE_THEME_CSS_CACHE !== null) return VIBE_THEME_CSS_CACHE
  const blocks = []
  blocks.push('body {\n' + themeTokenLinesOf(VIBE_DEFAULT_THEME.tokens) + '\n}')
  for (const theme of VIBE_THEME_REGISTRY.values()) {
    if (theme.id === 'dsh') continue
    const lines = themeTokenLinesOf(theme.tokens)
    if (lines === '') continue
    blocks.push("body[data-vibe-theme='" + theme.id + "'] {\n" + lines + '\n}')
  }
  VIBE_THEME_CSS_CACHE = blocks.join('\n\n') + '\n'
  return VIBE_THEME_CSS_CACHE
}

function themeTokenLinesOf(tokens) {
  const lines = []
  for (const name of Object.keys(tokens)) {
    lines.push('  ' + name + ': ' + tokens[name] + ';')
  }
  return lines.join('\n')
}

/**
 * 读当前主题下某个令牌的解析值，给 iframe / SVG / canvas 这类拿不到父级变量的地方用。
 * 没有 document / getComputedStyle 时返回空串（调用方只丢高亮，不阻断预览）。
 */
function resolvedTokenOf(name) {
  try {
    if (typeof name !== 'string' || name.indexOf('--vibe-') !== 0) return ''
    if (typeof document === 'undefined' || document === null || !document.body) return ''
    const view =
      typeof getComputedStyle === 'function'
        ? getComputedStyle(document.body)
        : typeof window !== 'undefined' && window !== null && typeof window.getComputedStyle === 'function'
          ? window.getComputedStyle(document.body)
          : null
    if (view === null || view === undefined || typeof view.getPropertyValue !== 'function') return ''
    return String(view.getPropertyValue(name) || '').trim()
  } catch {
    return ''
  }
}

/** 注入器装配时挂刷新钩子；传 null 可摘掉（探针清理用）。 */
function setThemeStyleSink(sink) {
  VIBE_THEME_STYLE_SINK = typeof sink === 'function' ? sink : null
}

/** 注册表变化后让注入器重建样式文本；没有钩子时什么都不做。 */
function refreshThemeStyle() {
  if (typeof VIBE_THEME_STYLE_SINK !== 'function') return
  try {
    VIBE_THEME_STYLE_SINK()
  } catch {
    /* 注入失败不影响主题状态 */
  }
}

function readPersistedThemeId() {
  try {
    if (typeof localStorage === 'undefined' || localStorage === null) return ''
    const value = localStorage.getItem(VIBE_THEME_STORAGE_KEY)
    return typeof value === 'string' ? value.trim() : ''
  } catch {
    return ''
  }
}

function writePersistedThemeId(id) {
  try {
    if (typeof localStorage === 'undefined' || localStorage === null) return
    localStorage.setItem(VIBE_THEME_STORAGE_KEY, id)
  } catch {
    /* 隐私模式 / 配额满：持久化失败不影响本次切换 */
  }
}

// 默认主题最先注册；启动只读持久化键，不写（INV-5）。
VIBE_THEME_REGISTRY.set('dsh', VIBE_DEFAULT_THEME)
const VIBE_BOOT_THEME_ID = readPersistedThemeId()
if (VIBE_BOOT_THEME_ID !== '' && VIBE_THEME_REGISTRY.has(VIBE_BOOT_THEME_ID)) {
  applyTheme(VIBE_BOOT_THEME_ID)
}
