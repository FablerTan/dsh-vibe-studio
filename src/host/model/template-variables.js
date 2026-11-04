/**
 * dsh-vibe-studio — 模板变量派生（host Model 层，0007 / D18）
 *
 * 模板之间「哪里不同」由资产里的 template.json 表达；这里只提供**通用派生变量**
 * （类名 / 版本 / 年份 / 日期 / 许可证年份等），模板不用就忽略。纯函数，可单测、不读磁盘。
 * 未定义的占位符由 renderTemplate 原样保留，探针负责发现残留。
 */

/** id → PascalCase；保证以 Plugin 结尾（Obsidian 模板的类名约定）。 */
export function classNameOf(id) {
  const words = String(id ?? '')
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
  let name = words.join('')
  if (name === '') name = 'Sample'
  if (!name.endsWith('Plugin')) name += 'Plugin'
  return name
}

/** .gitignore 里关于 main.js 的段落（Obsidian 模板用；默认产物不入库）。 */
export function mainJsSectionOf() {
  return [
    '# 构建产物：官方建议 main.js 不入版本库，随 GitHub Release 作为附件发布。',
    '# 若要改成「仓库内提交 main.js」：删掉下面这一行；scripts/check.mjs 会按 git 是否跟踪它自动切换校验方式。',
    'main.js',
  ].join('\n')
}

function datePartsOf(createdAt) {
  const date = new Date(createdAt)
  if (Number.isNaN(date.getTime())) return null
  const pad = (value) => String(value).padStart(2, '0')
  return {
    year: String(date.getFullYear()),
    today: String(date.getFullYear()) + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()),
  }
}

/**
 * 派生模板变量（全部转成字符串，未定义占位符保持原样由探针发现）。
 *
 * 优先级：模板元数据的 variables > 引擎内置默认值；id / displayName / createdAt 永远以计划为准。
 * @param {{ id: string, displayName: string, createdAt: string, meta?: any }} options
 * @returns {Record<string, string>}
 */
export function deriveTemplateVariables(options) {
  const input = options !== null && typeof options === 'object' ? options : {}
  const meta = input.meta !== null && typeof input.meta === 'object' ? input.meta : {}
  const override = meta.variables !== null && typeof meta.variables === 'object' ? meta.variables : {}
  const parts = datePartsOf(input.createdAt)
  const now = new Date()
  const fallbackYear = String(now.getFullYear())
  const pad = (value) => String(value).padStart(2, '0')
  const fallbackToday = String(now.getFullYear()) + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate())
  const raw = {
    className: classNameOf(input.id),
    version: '0.1.0',
    minAppVersion: '1.7.2',
    author: 'unknown',
    authorUrl: 'https://github.com/unknown',
    description: 'A new plugin created with dsh-vibe-studio.',
    isDesktopOnly: 'false',
    year: parts === null ? fallbackYear : parts.year,
    today: parts === null ? fallbackToday : parts.today,
    mainJsSection: mainJsSectionOf(),
    skillsSource: '（未选择技能）',
    skillsMode: '（未安装）',
    ...override,
    id: String(input.id ?? ''),
    displayName: String(input.displayName ?? ''),
    createdAt: String(input.createdAt ?? ''),
  }
  const out = {}
  for (const [key, value] of Object.entries(raw)) out[key] = String(value)
  return out
}
