/**
 * dsh-vibe-studio — sketches 能力 Model：标注输入里的 `/` 技能 / `@` 页面检索（R-77 / v0.64.0）
 *
 * 两件事只有这一份实现（INV-1）：**什么时候算在检索**（`uiMentionOf`）与**选中候选后写回什么**
 * （`uiMentionApplyOf`）。下拉里列什么、怎么排序是 `uiMentionOptionsOf`，输入是「文本 + 光标」，
 * 输出是纯数据；本文件不碰 DOM / React / HTTP，探针直接测。
 *
 * 口径：
 *  - 触发符左侧必须是「行首 / 空白 / 非 ASCII 的正文」（`/`、`@`）：中文没有词间空格，
 *    `用/project-ui 的口径` 这种紧贴中文的写法也要能弹；而 `a/b`、`user@host`、`https://x` 这类
 *    **路径 / 邮箱 / URL** 里的符号不弹（左侧是 ASCII 记号字符）；
 *  - 触发符到光标之间不允许空白（含中文全角空格）：打完一个词按空格就退出检索；
 *  - 选中后插入的是**纯文本** `/技能id` / `@页面id`——它同时是人类可读的提示词与 AI 可读的引用，
 *    不写任何隐藏字段（旁注契约 `ui-html-annotations/v1` 不变）。
 */

/** 触发符 → 检索种类（与 constants.js 的 UI_MENTION_TRIGGER_* 同值）。 */
function uiMentionKindOf(symbol) {
  if (symbol === '/') return 'skill'
  if (symbol === '@') return 'page'
  return ''
}

/** 检索种类 → 触发符。 */
function uiMentionSymbolOf(kind) {
  return kind === 'skill' ? '/' : (kind === 'page' ? '@' : '')
}

/** 空白判定：半角 / 全角空格、制表与换行都算「一个词结束」。 */
function uiMentionSpaceOf(char) {
  return char === '' || /\s/.test(char) || char === '　'
}

/**
 * 触发符左侧能不能是 `char`：行首 / 空白 / 非 ASCII 正文都行（中文没有词间空格），
 * 但路径 / 邮箱 / URL 里的 `a/b`、`user@host`、`https://x` 不弹（左侧是 ASCII 记号字符）。
 */
function uiMentionBoundaryOf(char) {
  if (uiMentionSpaceOf(char)) return true
  return !/[A-Za-z0-9_.:/\\@-]/.test(char)
}

/**
 * 从「文本 + 光标」判断当前是否处在一次检索里。
 *
 * @param {unknown} text 输入框全文
 * @param {unknown} caret 光标位置（越界会被夹到 [0, 长度]）
 * @returns {{ kind: 'skill' | 'page', query: string, start: number, end: number } | null}
 *   `start` / `end` 是触发符与光标的位置：插入时替换这一段
 */
function uiMentionOf(text, caret) {
  const value = uiAsString(text)
  const raw = Number.isInteger(caret) ? caret : value.length
  const end = Math.max(0, Math.min(raw, value.length))
  for (let index = end - 1; index >= 0; index -= 1) {
    const char = value[index]
    if (uiMentionSpaceOf(char)) return null
    const kind = uiMentionKindOf(char)
    if (kind === '') continue
    // 左侧是 ASCII 记号字符 = 路径 / 邮箱 / URL 的一部分，不是检索。
    if (!uiMentionBoundaryOf(index === 0 ? '' : value[index - 1])) return null
    return { kind, query: value.slice(index + 1, end), start: index, end }
  }
  return null
}

/** 插入用的记号：`/技能id` / `@页面id`。 */
function uiMentionTokenOf(kind, id) {
  const symbol = uiMentionSymbolOf(kind)
  const value = uiAsString(id).trim()
  return symbol === '' || value === '' ? '' : symbol + value
}

/** 候选排序权重（越小越靠前）：id 前缀 → 名称前缀 → id 包含 → 名称包含 → 说明包含。 */
function uiMentionRankOf(option, query) {
  if (query === '') return 0
  const needle = query.toLowerCase()
  const id = uiAsString(option?.id).toLowerCase()
  const label = uiAsString(option?.label).toLowerCase()
  const hint = uiAsString(option?.hint).toLowerCase()
  if (id.startsWith(needle)) return 0
  if (label.startsWith(needle)) return 1
  if (id.includes(needle)) return 2
  if (label.includes(needle)) return 3
  if (hint.includes(needle)) return 4
  return -1
}

/**
 * 下拉候选：技能来自项目（`skills`），页面来自本级清单（`pages`，**不含当前页**——同级「其他页面」）。
 *
 * @param {{ kind: string, query: string } | null} mention 当前检索态（null = 没在检索 → 空清单）
 * @param {{ skills?: Array<Record<string, any>>, pages?: Array<Record<string, any>>, currentPageId?: string }} sources
 * @returns {Array<{ id: string, label: string, hint: string }>} 已按匹配度排序并截断到上限
 */
function uiMentionOptionsOf(mention, sources) {
  const state = uiIsObject(mention) ? mention : null
  if (state === null) return []
  const query = uiAsString(state.query).trim()
  const input = uiIsObject(sources) ? sources : {}
  const raw = []
  if (state.kind === 'skill') {
    for (const skill of Array.isArray(input.skills) ? input.skills : []) {
      const id = uiAsString(skill?.id).trim()
      if (id === '') continue
      raw.push({
        id,
        label: uiAsString(skill?.name).trim() || id,
        hint: uiAsString(skill?.description).trim(),
      })
    }
  } else if (state.kind === 'page') {
    const current = uiAsString(input.currentPageId).trim()
    for (const page of Array.isArray(input.pages) ? input.pages : []) {
      const id = uiAsString(page?.id).trim()
      if (id === '' || id === current) continue
      raw.push({
        id,
        label: uiAsString(page?.title).trim() || id,
        hint: id,
      })
    }
  }
  const ranked = []
  raw.forEach((option, index) => {
    const rank = uiMentionRankOf(option, query)
    if (rank < 0) return
    ranked.push({ option, rank, index })
  })
  ranked.sort((left, right) => (left.rank - right.rank) || (left.index - right.index))
  return ranked.slice(0, UI_MENTION_LIMIT).map((entry) => entry.option)
}

/**
 * 选中候选后的写回：把「触发符 … 光标」这一段替换成记号 + 一个空格。
 * 中间插入（光标后面还有字）也不吞后面的内容。
 *
 * @param {unknown} text 输入框全文
 * @param {{ kind: string, start: number, end: number } | null} mention 当前检索态
 * @param {{ id: string } | null} option 选中的候选
 * @returns {{ text: string, caret: number } | null} null = 没法插入（缺检索态 / 候选 / 记号）
 */
function uiMentionApplyOf(text, mention, option) {
  const value = uiAsString(text)
  const state = uiIsObject(mention) ? mention : null
  if (state === null) return null
  const token = uiMentionTokenOf(state.kind, uiAsString(option?.id))
  if (token === '') return null
  const start = Math.max(0, Math.min(Number.isInteger(state.start) ? state.start : value.length, value.length))
  const end = Math.max(start, Math.min(Number.isInteger(state.end) ? state.end : value.length, value.length))
  const inserted = token + ' '
  const head = value.slice(0, start) + inserted
  return { text: head + value.slice(end), caret: head.length }
}
