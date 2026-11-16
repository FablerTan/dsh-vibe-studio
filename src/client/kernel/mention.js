/**
 * dsh-vibe-studio — client kernel：检索交互的纯逻辑（R-79 / 提案 0075）
 *
 * v0.64.0（R-77）先在 UI/UX 标注输入里落地 `/` 技能与 `@` 页面检索；v0.66.0（R-79）把
 * 「什么时候算在检索 / 候选怎么排 / 选中后写回什么 / 键盘怎么走」上移到 kernel，**只有这一份实现**
 * （INV-1）：sketches 标注输入与 tasks 任务正文都消费它，各能力只决定「启用哪些触发符、候选从哪来、
 * 写回哪一段文本」。
 *
 * 口径（v0.69.0 / R-82 收紧 `/`，对齐 DSH 官方 composer 的 word-boundary 判据）：
 *  - `/` 只在「行首 / 空白之后 / 非词字符（标点、括号、引号）之后」开菜单；左侧是字母 / 数字 /
 *    下划线（含中文等 `\p{L}` 文字）时**不弹**——`用/project-ui` 那种紧贴中文的写法不再触发，
 *    要弹就先打一个空格（用户 2026-11-16 派单：「只在光标位置的 / 才会触发，且要保证前面无字符，
 *    空格 + / 也能触发」）。另加两个 URL 特例：`//` 的第二个斜杠、紧跟在非空白 `:` 之后的 `/` 不弹；
 *  - `@` 的口径不变（仍按 ASCII 记号集判边界）：页面引用常直接写在中文正文里，`看@dash` 仍触发，
 *    而 `user@host`、`a.b@c` 这类邮箱 / URL 里的 `@` 不弹；
 *  - 触发符到光标之间不允许空白（含中文全角空格）：打完一个词按空格就退出检索；
 *  - 候选种类由调用方按需开启：任务正文只开 `skill`，`@` 在那里就是普通字符；
 *  - 选中后插入的是**纯文本** `/技能id` / `@页面id`——它同时是人类可读的提示词与 AI 可读的引用，
 *    不写任何隐藏字段（旁注契约 `ui-html-annotations/v1` 与任务正文格式都不变）。
 */

/** 触发符 → 检索种类（菜单 / 候选都按这两个 value 分派）。 */
const MENTION_SYMBOLS = { skill: '/', page: '@' }

/** 允许开启的检索种类（顺序 = 符号顺序；调用方用 `kinds` 收窄）。 */
const MENTION_KIND_LIST = ['skill', 'page']

/** 检索下拉最多列出的候选数：再多就靠继续输入收窄，不让人滚列表找。 */
const MENTION_LIMIT = 8

/**
 * 词字符：字母 / 数字 / 下划线（`\p{L}` 也含中文、日文等文字）。
 * 左侧是词字符 = `/` 属于这个词的一部分（`用/`、`a/b`、`路/径`），不开检索。
 */
const MENTION_WORD_CHAR = /[\p{L}\p{N}_]/u

/**
 * `@` 左侧的记号字符（ASCII 字母数字与 `_.:/\\@-`）：邮箱 / URL / 路径里的 `@` 不算检索。
 * `@` 沿用上一版口径、也**不**套用 `/` 的 word-boundary：中文正文里直接写 `看@dash` 仍要能弹。
 */
const MENTION_AT_MARKER = /[A-Za-z0-9_.:/\\@-]/

/**
 * 共享菜单的默认文案（能力可整体覆盖；sketches 用自己的 `UI_TEXT.mention`，
 * tasks 用任务语境的文案，避免把「标注 / 页面」写进任务正文）。
 */
const MENTION_TEXT = {
  skillTitle: '本项目的技能',
  pageTitle: '同级其他页面',
  emptySkill: '没有匹配的技能：换个关键词；项目未纳管或没有可用技能时，这里会是空的。',
  emptyPage: '没有匹配的页面：本项目其他页面里没有这一页。',
  hint: '↑↓ 选择 · Enter 插入 · Esc 关闭',
  skillHint: '技能名会以 /技能id 的形式写进文本，AI 按它取用。',
  pageHint: '页面名会以 @页面id 的形式写进文本，方便 AI 对照同级页面。',
}

/** 记录兜底：非对象一律当空对象（缺字段走空串，不抛）。 */
function mentionRecordOf(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

/** 触发符 → 检索种类。 */
function uiMentionKindOf(symbol) {
  for (const kind of MENTION_KIND_LIST) {
    if (MENTION_SYMBOLS[kind] === symbol) return kind
  }
  return ''
}

/** 检索种类 → 触发符。 */
function uiMentionSymbolOf(kind) {
  return Object.prototype.hasOwnProperty.call(MENTION_SYMBOLS, kind) ? MENTION_SYMBOLS[kind] : ''
}

/**
 * 调用方允许的检索种类：没给 = 两种都开；给了 `kinds` 就只认列出的种类。
 * @param {unknown} kinds
 * @returns {string[]}
 */
function uiMentionKindsOf(kinds) {
  if (!Array.isArray(kinds)) return MENTION_KIND_LIST
  const allowed = []
  for (const kind of MENTION_KIND_LIST) {
    if (kinds.includes(kind)) allowed.push(kind)
  }
  return allowed
}

/** 空白判定：半角 / 全角空格、制表与换行都算「一个词结束」。 */
function uiMentionSpaceOf(char) {
  return char === '' || /\s/.test(char) || char === '　'
}

/**
 * 触发符左侧能不能是 `char`：行首 / 空白 / 标点都行，**词字符（字母 / 数字 / 下划线，含中文）之后不行**。
 *
 * `/` 用这套判据（对齐 DSH 官方 composer `ui-input-trigger` 的 word-boundary：WordChar 阻断，
 * 另留 `slash` 的两个 URL 特例）；`@` 仍是上一版的 ASCII 记号集口径（见 `MENTION_AT_MARKER`），
 * 因为页面引用常紧贴中文写在提示词里，本次只收紧用户点名的 `/`。
 *
 * @param {string} value 输入框全文
 * @param {number} index 触发符下标
 * @param {string} char 触发符本身
 * @returns {boolean} 这个位置算不算「一次检索的开头」
 */
function uiMentionBoundaryOf(value, index, char) {
  if (index <= 0) return true
  const prev = value.charAt(index - 1)
  if (uiMentionSpaceOf(prev)) return true
  if (char === '/') {
    if (MENTION_WORD_CHAR.test(prev)) return false
    // URL / 路径写着写着出现的斜杠不算一次检索：`//` 的第二个、`https:/` 这种协议分隔符。
    if (prev === '/') return false
    if (prev === ':' && index >= 2 && !uiMentionSpaceOf(value.charAt(index - 2))) return false
    return true
  }
  return !MENTION_AT_MARKER.test(prev)
}

/**
 * 从「文本 + 光标」判断当前是否处在一次检索里。
 *
 * @param {unknown} text 输入框全文
 * @param {unknown} caret 光标位置（越界会被夹到 [0, 长度]）
 * @param {{ kinds?: string[] }} [options] 允许的检索种类（缺省 = `/` 与 `@` 都开）
 * @returns {{ kind: 'skill' | 'page', query: string, start: number, end: number } | null}
 *   `start` / `end` 是触发符与光标的位置：插入时替换这一段
 */
function uiMentionOf(text, caret, options) {
  const value = asString(text)
  const raw = Number.isInteger(caret) ? caret : value.length
  const end = Math.max(0, Math.min(raw, value.length))
  const allowed = uiMentionKindsOf(mentionRecordOf(options).kinds)
  for (let index = end - 1; index >= 0; index -= 1) {
    const char = value[index]
    if (uiMentionSpaceOf(char)) return null
    const kind = uiMentionKindOf(char)
    if (kind === '') continue
    // 这个符号在当前场景没开（例如任务正文只开 `/`）：它不是检索的一部分。
    if (!allowed.includes(kind)) return null
    // 左侧是词字符 / URL 记号 = 这个符号属于正文（路径、分数、邮箱、URL），不是检索的开头；
    // 继续往左扫，让更早的那个 `/` 有机会成立（与 DSH 官方 detectTrigger 的扫描口径一致）。
    if (!uiMentionBoundaryOf(value, index, char)) continue
    return { kind, query: value.slice(index + 1, end), start: index, end }
  }
  return null
}

/** 插入用的记号：`/技能id` / `@页面id`。 */
function uiMentionTokenOf(kind, id) {
  const symbol = uiMentionSymbolOf(kind)
  const value = asString(id).trim()
  return symbol === '' || value === '' ? '' : symbol + value
}

/** 候选排序权重（越小越靠前）：id 前缀 → 名称前缀 → id 包含 → 名称包含 → 说明包含。 */
function uiMentionRankOf(option, query) {
  if (query === '') return 0
  const needle = query.toLowerCase()
  const id = asString(option?.id).toLowerCase()
  const label = asString(option?.label).toLowerCase()
  const hint = asString(option?.hint).toLowerCase()
  if (id.startsWith(needle)) return 0
  if (label.startsWith(needle)) return 1
  if (id.includes(needle)) return 2
  if (label.includes(needle)) return 3
  if (hint.includes(needle)) return 4
  return -1
}

/**
 * 下拉候选：技能来自 `sources.skills`，页面来自 `sources.pages`（**不含 `currentPageId`**）。
 *
 * @param {{ kind: string, query: string } | null} mention 当前检索态（null = 没在检索 → 空清单）
 * @param {{ skills?: Array<Record<string, any>>, pages?: Array<Record<string, any>>, currentPageId?: string }} sources
 * @returns {Array<{ id: string, label: string, hint: string }>} 已按匹配度排序并截断到上限
 */
function uiMentionOptionsOf(mention, sources) {
  const state = mention !== null && typeof mention === 'object' ? mention : null
  if (state === null) return []
  const query = asString(state.query).trim()
  const input = mentionRecordOf(sources)
  const raw = []
  if (state.kind === 'skill') {
    for (const skill of Array.isArray(input.skills) ? input.skills : []) {
      const id = asString(skill?.id).trim()
      if (id === '') continue
      raw.push({
        id,
        label: asString(skill?.name).trim() || id,
        hint: asString(skill?.description).trim(),
      })
    }
  } else if (state.kind === 'page') {
    const current = asString(input.currentPageId).trim()
    for (const page of Array.isArray(input.pages) ? input.pages : []) {
      const id = asString(page?.id).trim()
      if (id === '' || id === current) continue
      raw.push({
        id,
        label: asString(page?.title).trim() || id,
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
  return ranked.slice(0, MENTION_LIMIT).map((entry) => entry.option)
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
  const value = asString(text)
  const state = mention !== null && typeof mention === 'object' ? mention : null
  if (state === null) return null
  const token = uiMentionTokenOf(state.kind, asString(option?.id))
  if (token === '') return null
  const start = Math.max(0, Math.min(Number.isInteger(state.start) ? state.start : value.length, value.length))
  const end = Math.max(start, Math.min(Number.isInteger(state.end) ? state.end : value.length, value.length))
  const inserted = token + ' '
  const head = value.slice(0, start) + inserted
  return { text: head + value.slice(end), caret: head.length }
}

/**
 * 输入框光标位置（探针 / 老浏览器不给 `selectionStart` 时按「光标在末尾」处理）。
 * @param {any} event input 事件
 * @param {unknown} text 输入框当前全文
 * @returns {number}
 */
function uiInputCaretOf(event, text) {
  const at = event !== null && event !== undefined && event.target !== null && event.target !== undefined
    ? event.target.selectionStart
    : undefined
  return Number.isInteger(at) ? at : asString(text).length
}

/**
 * 检索菜单的键盘动作（↑↓ 选择 / Enter 或 Tab 插入 / Esc 关闭）。
 * 只认这四个键；其它键返回 false，调用方继续处理（例如 Ctrl/⌘+Enter 保存、普通换行）。
 *
 * @param {any} event keydown 事件
 * @param {Record<string, any> | null} mention 当前检索态（null = 没在检索）
 * @param {{ index: number, move: Function, apply: Function, close: Function }} actions
 * @returns {boolean} 是否已处理
 */
function uiMentionKeyOf(event, mention, actions) {
  if (mention === null) return false
  const key = event?.key
  const prevent = () => {
    if (event !== null && event !== undefined && typeof event.preventDefault === 'function') event.preventDefault()
  }
  if (key === 'ArrowDown' || key === 'ArrowUp') {
    prevent()
    actions.move(key === 'ArrowDown' ? 1 : -1)
    return true
  }
  if (key === 'Enter' || key === 'Tab') {
    // 没有候选时 apply 返回 false：不吞 Tab / Enter（否则菜单空着就 Tab 不出去、回车也打不出换行）。
    const handled = actions.apply(actions.index) !== false
    if (handled) prevent()
    return handled
  }
  if (key === 'Escape') {
    prevent()
    actions.close()
    return true
  }
  return false
}
