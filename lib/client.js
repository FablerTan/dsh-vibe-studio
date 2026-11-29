/* 生成文件，请勿手改：由 scripts/build-client.mjs 从 src/client/** 拼装（零第三方依赖）。 */
window.__ModuleLoader__.load({
  id: "dsh-vibe-studio",
  factory(require) {
    const React = require("react")
    const { createElement: h, Fragment, useCallback, useEffect, useMemo, useRef, useState } = React

    // ==== src/client/kernel/constants.js ====
    /**
     * dsh-vibe-studio — client kernel：插件身份与配置命名空间
     *
     * 这里只放**插件级**常量（面板 key / 排序 / 路由基址 / 配置命名空间）。
     * 页面 id 与能力的 operation 路径属于具体能力，放在 capabilities/<id>/constants.js，
     * 避免多个能力共用一份「页面 / 路由」大常量表。
     */

    /** 主面板 key = 左栏入口 id（两处必须相等，宿主靠它把图标与面板连起来）。 */
    const PANEL_KEY = 'vibe-studio'

    /** 左栏入口排序（shipped 全局面板之间给一个靠前但留余量的位置）。 */
    const PANEL_ORDER = 30

    /** host 路由前缀 = 插件名（capability-architecture §3：canonical = <base>/<capability>/...）。 */
    const ROUTE_BASE = '/dsh-vibe-studio'

    /** 配置命名空间 = profile 里本插件的行 id（cordis.patch.yml 的 insert.id = 包名 = bundle 包名）。 */
    const CONFIG_NAMESPACE = 'dsh-vibe-studio'

    /** 「插件」页里本 bundle 的配置座位（keyed，key = bundle 包名）。 */
    const CONFIG_SLOT = 'plugins.bundle.config'

    /** 配置字段名（与 host Config schema 一一对应）。 */
    const CONFIG_FIELD = 'projectParent'

    /** 左栏入口显示名（宿主用它做可见文字 / 无障碍名 / 收起态提示）。 */
    function panelLabel() {
      return '工作台'
    }

    /**
     * v0.45.0（R-60 / 提案 0056）起 UI/UX 不再占左栏座位：界面搬进宿主**右栏 tab**
     * （与当前会话同屏），座位身份在 `capabilities/sketches/constants.js`（`UI_CANVAS_TAB_*`）。
     * 这里只剩两个模式级左栏入口：工作台 / 任务。
     */

    /** 相对路由基址的地址（旧插件级 URL 也用这个拼，但新代码一律走 capabilityUrl）。 */
    function apiUrl(path) {
      return ROUTE_BASE + path
    }

    /** 能力命名空间地址：<base>/<capabilityId><path>。 */
    function capabilityUrl(capabilityId, path) {
      return ROUTE_BASE + '/' + capabilityId + (typeof path === 'string' ? path : '')
    }

    // ==== src/client/kernel/api.js ====
    /**
     * dsh-vibe-studio — client kernel：HTTP 信封与错误（各能力共用）
     *
     * client 只经 host 路由通信（INV-2）；所有调用共用同一个信封解析：
     * 成功 = { ok: true, value }，失败 = { ok: false, error: { code, message } }。
     * 网络 / 契约 / 服务端三类失败都收敛成带 code 的 StudioApiError，UI 只按 code 选文案。
     * 本文件不碰 React、不碰 DOM。
     */

    function asRecord(value) {
      return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : undefined
    }

    function asString(value) {
      return typeof value === 'string' ? value : ''
    }

    /** client 侧错误（code 来自 host 错误信封或本文件的网络 / 契约分类）。 */
    class StudioApiError extends Error {
      constructor(message, code) {
        super(message)
        this.name = 'StudioApiError'
        this.code = typeof code === 'string' && code !== '' ? code : 'UNKNOWN'
      }
    }

    function apiErrorOf(message, code) {
      return new StudioApiError(message, code)
    }

    function isAbortError(error) {
      return error !== null && typeof error === 'object' && error.name === 'AbortError'
    }

    /**
     * 发一次请求并按信封解析，返回 value。
     * @param {string} path 相对路由前缀的路径（如 /projects）
     * @param {{ method?: string, body?: unknown, fetchImpl?: Function, signal?: AbortSignal, failureMessage?: string }} [options]
     */
    async function requestEnvelope(path, options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const fetchImpl = settings.fetchImpl ?? (typeof fetch === 'function' ? fetch : undefined)
      if (typeof fetchImpl !== 'function') {
        throw apiErrorOf('当前环境没有 fetch，无法访问插件 host 半身。', 'NO_FETCH')
      }
      const failureMessage = asString(settings.failureMessage) || '请求失败；请稍后重试。'
      const hasBody = settings.body !== undefined
      const headers = { accept: 'application/json' }
      if (hasBody) headers['content-type'] = 'application/json'
      const init = { method: asString(settings.method) || 'GET', headers }
      if (hasBody) init.body = JSON.stringify(settings.body)
      if (settings.signal !== undefined) init.signal = settings.signal

      let response
      try {
        response = await fetchImpl(apiUrl(path), init)
      } catch (error) {
        if (isAbortError(error)) throw error
        throw apiErrorOf(failureMessage + '：插件 host 半身不可达。', 'NETWORK')
      }
      if (response === null || typeof response !== 'object' || typeof response.json !== 'function') {
        throw apiErrorOf(failureMessage + '：响应无法解析。', 'INVALID_RESPONSE')
      }
      let body
      try {
        body = await response.json()
      } catch {
        throw apiErrorOf(failureMessage + '：响应不是合法 JSON。', 'INVALID_RESPONSE')
      }
      const envelope = asRecord(body)
      if (envelope === undefined) throw apiErrorOf(failureMessage + '：响应不是合法信封。', 'INVALID_RESPONSE')
      if (envelope.ok !== true) {
        const failure = asRecord(envelope.error) ?? {}
        throw apiErrorOf(asString(failure.message) || failureMessage, asString(failure.code) || 'UNKNOWN')
      }
      return envelope.value
    }

    /** 面向用户的错误文案（不外泄内部细节）。 */
    function errorMessageOf(error, fallback) {
      if (error instanceof StudioApiError && error.message !== '') return error.message
      if (error !== null && typeof error === 'object' && typeof error.message === 'string' && error.message !== '') {
        return error.message
      }
      return asString(fallback) || '操作失败；请稍后重试。'
    }

    /**
     * 通用错误码 → 用户提示：只含跨能力机制（网络 / 信封 / job / 会话桥）自己的码。
     * 能力专属码由能力用 `registerErrorHints('能力 id', 表)` 自述（R-54 / 提案 0050）。
     */
    const GENERIC_ERROR_HINTS = {
      NETWORK: '插件 host 半身可能未激活：确认本插件已装入当前 profile，并重启该 profile 的 GUI。',
      SERVICE_UNAVAILABLE: '宿主暂不可用或模板缺失；请稍后重试，或重新生成计划。',
      NOT_FOUND: '目标目录不存在：检查路径是否正确，或返回候选列表重选。',
      JOB_BUSY: '已有任务在运行：等它结束或先取消，再开始新的任务。',
      NO_FETCH: '当前 GUI 环境不支持 fetch；请升级宿主后重试。',
      INVALID_INPUT: '按提示修正输入后重试；格式与路径规则由 engine 判定。',
      SESSION_UNAVAILABLE: '宿主没有提供会话服务：确认 DSH 版本支持 sessionController 后重启该 profile 的 GUI。',
      SESSION_CREATE_FAILED: '创建 DSH 会话失败：任务未被改动，可稍后重试。',
      SESSION_PROMPT_FAILED: '会话已创建但简报投递失败：用「打开会话」查看，并手动粘贴任务说明。',
      SESSION_TIMEOUT: '会话服务响应超时：任务未被改动，可稍后重试。',
    }

    /** 能力自述的用户提示（装配时注册；kernel 只负责查表与兜底）。 */
    const capabilityErrorHints = new Map()

    /**
     * 注册一个能力的「错误码 → 用户提示」表（幂等；非法项跳过）。能力在自己的 constants.js 里声明并调用。
     * @param {string} owner 能力 id（仅用于分组 / 探针对照）
     * @param {Record<string, string>} hints
     */
    function registerErrorHints(owner, hints) {
      if (typeof owner !== 'string' || owner === '' || hints === null || typeof hints !== 'object') return
      capabilityErrorHints.set(owner, hints)
    }

    /** 探针用快照：各能力自述的提示表（不含通用兜底）。 */
    function errorHintsSnapshot() {
      const out = {}
      for (const [owner, hints] of capabilityErrorHints) out[owner] = { ...hints }
      return out
    }

    /** 失败时给用户的下一步提示（能力自述优先 → 通用码 → 兜底；不重复 host 的文案）。 */
    function errorHintOf(error) {
      const code = error !== null && typeof error === 'object' && asString(error.code) !== '' ? error.code : ''
      if (code !== '') {
        for (const hints of capabilityErrorHints.values()) {
          if (Object.prototype.hasOwnProperty.call(hints, code)) return hints[code]
        }
        if (Object.prototype.hasOwnProperty.call(GENERIC_ERROR_HINTS, code)) return GENERIC_ERROR_HINTS[code]
      }
      return '可返回修改后重试；若持续失败，检查插件是否已随 profile 加载。'
    }

    // ==== src/client/kernel/skills.js ====
    /**
     * dsh-vibe-studio — client kernel：技能条目的归一化（R-79 / 提案 0075）
     *
     * 技能清单来自 host 的只读读面（projects 的 `projectSkills`）——sketches 随 `GET /sketches/item`
     * 增量拿到，tasks 走 `GET /tasks/skills`。两边消费的是**同一个条目形状**，归一化只留这一份：
     * 缺 id 的条目跳过、缺名称回落 id，坏条目不让整份清单失败（INV-1 / INV-3）。
     *
     * 本文件不碰 React / DOM / HTTP。
     */

    /**
     * @param {unknown} raw 单条技能（host 读面原样）
     * @returns {{ id: string, name: string, description: string, whenToUse: string } | null}
     */
    function normalizeSkillEntry(raw) {
      const record = asRecord(raw)
      if (record === undefined) return null
      const id = asString(record.id).trim()
      if (id === '') return null
      return {
        id,
        name: asString(record.name).trim() || id,
        description: asString(record.description).trim(),
        whenToUse: asString(record.whenToUse).trim(),
      }
    }

    /**
     * @param {unknown} raw 技能数组
     * @returns {Array<{ id: string, name: string, description: string, whenToUse: string }>}
     */
    function normalizeSkillList(raw) {
      const list = []
      for (const item of Array.isArray(raw) ? raw : []) {
        const skill = normalizeSkillEntry(item)
        if (skill !== null) list.push(skill)
      }
      return list
    }

    // ==== src/client/kernel/mention.js ====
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

    // ==== src/client/kernel/mention-caret.js ====
    /**
     * dsh-vibe-studio — client kernel：光标点量测（R-82 / 提案 0079，v0.69.0 从 sketches 视图上移）
     *
     * 检索菜单要「贴在 `/` 那一行弹出」，就得知道光标在**定位包含块**里的坐标。量测做法是镜像：
     * 用与 textarea 同字体 / 同宽 / 同换行规则的隐藏 div 重排「光标前的文本 + 一个零宽标记」，
     * 读标记的 offsetLeft / offsetTop 就是光标相对文本内容左上角的偏移；再叠上输入框相对包含块的
     * 位置、边框与内边距，减掉输入框自己的 scrollLeft / scrollTop。
     *
     * v0.69.0 起这段 DOM 量测从 sketches 的 `view/ui-mention.js` 上移到 kernel（INV-1）：
     * 画布浮层与任务正文下拉都要贴符号，只是「包含块是谁」不同——由调用方用选择器指定
     * （sketches: `[data-vibe-ui-canvas]`；tasks: `[data-vibe-task-body]`）。
     * 包含块必须是 `position != static`（绝对定位的基准），并且是**内边距盒**：含 padding、不含 border。
     *
     * 除光标点，本函数还给「可视裁剪盒」（视口 ∩ 会裁切 / 滚动的祖先，换算到包含块坐标）：
     * 菜单朝上 / 朝下、限高都按它算，才不会弹到抽屉外面看不见。
     *
     * 纯算术在 `mention-anchor.js`；探针 / 非浏览器环境拿不到节点或尺寸时返回 null，调用方退回无锚点。
     */

    /** 裁切判定：任一轴不是 visible 就认为这个祖先会裁（浏览器把另一轴的 visible 也算成 auto）。 */
    function uiMentionClipOf(style) {
      if (style === null || style === undefined) return false
      const axes = [style.overflowX, style.overflowY, style.overflow]
      return axes.some((value) => typeof value === 'string' && value !== '' && value !== 'visible')
    }

    /** 两个矩形求交（左上 / 右下坐标）；没有交叠时宽高为 0，调用方据此退回包含块本体。 */
    function uiMentionRectClipOf(box, rect) {
      return {
        left: Math.max(box.left, rect.left),
        top: Math.max(box.top, rect.top),
        right: Math.min(box.right, rect.right),
        bottom: Math.min(box.bottom, rect.bottom),
      }
    }

    /**
     * 量出光标点 + 可视裁剪盒（都在包含块的内边距盒坐标系里）。
     *
     * @param {any} node 正在输入的 textarea（或任何有 `value` / `getBoundingClientRect` 的输入）
     * @param {number} at 光标位置（字符下标）
     * @param {string} selector 定位包含块的选择器（绝对定位基准）
     * @param {string} [boundsSelector] 「可视裁剪盒」从谁的盒算起的选择器：缺省 = 包含块自己。
     *   任务正文传抽屉 `[data-vibe-task-drawer]`（包含块只是输入框壳，放不下的地方要靠抽屉算），
     *   这样 `bounds` 可能比包含块大、`inset` 也可能是负的（抽屉顶边在输入框壳上方）。
     * @returns {{
     *   x: number, y: number, lineHeight: number,
     *   bounds: { width: number, height: number },
     *   inset: { left: number, top: number },
     *   container: { width: number, height: number },
     * } | null} null = 量不出来（探针 / 缺 DOM / 缺包含块），调用方退回无锚点
     */
    function uiMentionCaretOf(node, at, selector, boundsSelector) {
      if (node === null || node === undefined || typeof node.getBoundingClientRect !== 'function') return null
      if (typeof selector !== 'string' || selector === '' || typeof node.closest !== 'function') return null
      const container = node.closest(selector)
      if (container === null || container === undefined || typeof container.getBoundingClientRect !== 'function') return null
      const sourceNode = typeof boundsSelector === 'string' && boundsSelector !== ''
        ? node.closest(boundsSelector)
        : container
      const boundsNode = sourceNode !== null && sourceNode !== undefined && typeof sourceNode.getBoundingClientRect === 'function'
        ? sourceNode
        : container
      const doc = node.ownerDocument
      const view = doc !== null && doc !== undefined && doc.defaultView !== null && doc.defaultView !== undefined ? doc.defaultView : null
      if (view === null || typeof view.getComputedStyle !== 'function' || doc.body === null || doc.body === undefined) return null
      try {
        const rect = node.getBoundingClientRect()
        const base = container.getBoundingClientRect()
        const baseStyle = view.getComputedStyle(container)
        // 绝对定位的包含块 = 包含块的内边距盒：含 padding、不含 border，所以只减 border。
        const baseBorderLeft = Number.parseFloat(baseStyle.borderLeftWidth) || 0
        const baseBorderTop = Number.parseFloat(baseStyle.borderTopWidth) || 0
        const baseBorderRight = Number.parseFloat(baseStyle.borderRightWidth) || 0
        const baseBorderBottom = Number.parseFloat(baseStyle.borderBottomWidth) || 0
        const style = view.getComputedStyle(node)
        const paddingLeft = Number.parseFloat(style.paddingLeft) || 0
        const paddingTop = Number.parseFloat(style.paddingTop) || 0
        const paddingRight = Number.parseFloat(style.paddingRight) || 0
        const borderLeft = Number.parseFloat(style.borderLeftWidth) || 0
        const borderTop = Number.parseFloat(style.borderTopWidth) || 0
        const lineHeight = Number.parseFloat(style.lineHeight) || 0
        const text = typeof node.value === 'string' ? node.value : ''
        const caret = Number.isInteger(at) ? Math.min(Math.max(at, 0), text.length) : text.length
        // 镜像：宽度取输入框内容宽度，字体 / 换行规则照抄，才能得到同样的行内位置。
        const mirror = doc.createElement('div')
        mirror.setAttribute('aria-hidden', 'true')
        mirror.style.position = 'absolute'
        mirror.style.top = '0'
        mirror.style.left = '0'
        mirror.style.visibility = 'hidden'
        mirror.style.pointerEvents = 'none'
        mirror.style.boxSizing = 'border-box'
        mirror.style.width = String(Math.max((typeof node.clientWidth === 'number' ? node.clientWidth : rect.width) - paddingLeft - paddingRight, 0)) + 'px'
        mirror.style.padding = '0'
        mirror.style.border = '0'
        mirror.style.whiteSpace = 'pre-wrap'
        mirror.style.wordBreak = 'break-word'
        mirror.style.font = style.font
        mirror.style.fontFamily = style.fontFamily
        mirror.style.fontSize = style.fontSize
        mirror.style.fontWeight = style.fontWeight
        mirror.style.fontStyle = style.fontStyle
        mirror.style.letterSpacing = style.letterSpacing
        mirror.style.lineHeight = style.lineHeight
        mirror.appendChild(doc.createTextNode(text.slice(0, caret)))
        const marker = doc.createElement('span')
        marker.textContent = '\u200b'
        mirror.appendChild(marker)
        doc.body.appendChild(mirror)
        const offsetX = marker.offsetLeft
        const offsetY = marker.offsetTop
        doc.body.removeChild(mirror)
        const originLeft = base.left + baseBorderLeft
        const originTop = base.top + baseBorderTop
        const containerWidth = Math.max(base.width - baseBorderLeft - baseBorderRight, 0)
        const containerHeight = Math.max(base.height - baseBorderTop - baseBorderBottom, 0)
        // 可视裁剪盒：基准盒（缺省 = 包含块）∩ 视口 ∩ 每个会裁切 / 滚动的祖先（最多走 32 层，够用且不会绕进异常树）。
        const boundsBase = boundsNode.getBoundingClientRect()
        const documentElement = doc.documentElement
        const viewportWidth = typeof view.innerWidth === 'number' && view.innerWidth > 0
          ? view.innerWidth
          : (documentElement !== null && documentElement !== undefined ? documentElement.clientWidth : 0)
        const viewportHeight = typeof view.innerHeight === 'number' && view.innerHeight > 0
          ? view.innerHeight
          : (documentElement !== null && documentElement !== undefined ? documentElement.clientHeight : 0)
        let box = { left: boundsBase.left, top: boundsBase.top, right: boundsBase.right, bottom: boundsBase.bottom }
        if (viewportWidth > 0 && viewportHeight > 0) {
          box = uiMentionRectClipOf(box, { left: 0, top: 0, right: viewportWidth, bottom: viewportHeight })
        }
        let depth = 0
        for (let parent = boundsNode.parentElement; parent !== null && parent !== undefined && depth < 32; parent = parent.parentElement, depth += 1) {
          if (!uiMentionClipOf(view.getComputedStyle(parent))) continue
          if (typeof parent.getBoundingClientRect !== 'function') break
          box = uiMentionRectClipOf(box, parent.getBoundingClientRect())
        }
        const visibleWidth = Math.max(box.right - box.left, 0)
        const visibleHeight = Math.max(box.bottom - box.top, 0)
        const clipped = visibleWidth > 0 && visibleHeight > 0
        return {
          x: rect.left - originLeft + borderLeft + paddingLeft + offsetX - (node.scrollLeft || 0),
          y: rect.top - originTop + borderTop + paddingTop + offsetY - (node.scrollTop || 0),
          lineHeight: lineHeight > 0 ? lineHeight : 18,
          bounds: clipped ? { width: visibleWidth, height: visibleHeight } : { width: containerWidth, height: containerHeight },
          // 可视盒相对包含块内边距盒的偏移：任务正文里可以是负的（抽屉 / 视口比输入框壳更靠上或更靠左）。
          inset: clipped ? { left: box.left - originLeft, top: box.top - originTop } : { left: 0, top: 0 },
          container: { width: containerWidth, height: containerHeight },
        }
      } catch {
        /* 量测失败只影响位置：调用方退回无锚点（菜单还在，输入与写回不受影响） */
        return null
      }
    }

    // ==== src/client/kernel/mention-anchor.js ====
    /**
     * dsh-vibe-studio — client kernel：检索浮层的坐标换算（R-78 / 提案 0074；R-79 上移 kernel；R-82 加可视裁剪盒）
     *
     * 只做纯算术：把「光标点 + 可视裁剪盒 + 包含块尺寸」换算成浮层的 left / top / width / maxHeight，
     * 并决定朝上还是朝下（v0.65.1 起默认朝上：输入框住在画布下半区，上方能给的高度更多）。
     *
     * 坐标系一律是**包含块的内边距盒**（绝对定位的包含块就是它）：朝下给 `top`、朝上给 `bottom`，
     * 这样菜单内容比上限矮时也贴着光标那一行，不会在中间留一条缝。
     *
     * v0.69.0（R-82）起多了两个可选入参，让任务正文（下拉挂在输入框这个「小包含块」里、又要按抽屉的
     * 可视区域限高）复用同一份算式：
     *  - `inset`：可视裁剪盒左上角相对包含块内边距盒的偏移（缺省 `{0,0}` = 老语义，画布就是这种情况；
     *    任务正文的裁剪盒是抽屉，所以这里可能是负数——抽屉顶边在输入框壳上方）；
     *  - `container`：包含块自身尺寸（朝上时 `bottom` 要从包含块底边算起；缺省取 `bounds`）。
     *
     * DOM 量测在 `mention-caret.js`，判据与夹取在这里，所以探针不需要真 DOM 也能断言边界行为。
     */

    /** 浮层理想宽度（画布更窄时跟着缩，但不小于最小宽度）。 */
    const UI_MENTION_WIDTH = 320
    const UI_MENTION_MIN_WIDTH = 200
    /** 与光标所在行的间距、可视盒内边距。 */
    const UI_MENTION_GAP = 6
    const UI_MENTION_INSET = 8
    /** 高度：理想上限（列表自己再滚）与「这一侧放不放得下」的判据高度。 */
    const UI_MENTION_MAX_HEIGHT = 240
    const UI_MENTION_MIN_HEIGHT = 96

    /** 数字兜底（NaN / 缺省 / 负数都当 0，避免把浮层算到可视盒外）。 */
    function uiMentionNumberOf(value, fallback) {
      const number = typeof value === 'number' && Number.isFinite(value) ? value : fallback
      return number
    }

    /** 取 `{left, top}` 形状的偏移（缺省 / 坏形状都当 0；**允许负数**：可视盒可能比包含块更靠上 / 靠左）。 */
    function uiMentionOffsetOf(value) {
      const source = value !== null && typeof value === 'object' ? value : {}
      return {
        left: uiMentionNumberOf(source.left, 0),
        top: uiMentionNumberOf(source.top, 0),
      }
    }

    /**
     * 由光标点算出浮层矩形。
     *
     * @param {{
     *   caret?: { x?: number, y?: number, lineHeight?: number },
     *   bounds?: { width?: number, height?: number },
     *   inset?: { left?: number, top?: number },
     *   container?: { width?: number, height?: number },
     * }} input 光标点、可视裁剪盒、包含块尺寸（都是包含块内边距盒坐标）
     * @returns {{ left: number, top: number, bottom: number, width: number, maxHeight: number, placement: 'below' | 'above' }}
     *   `top` 只在朝下时有值、`bottom` 只在朝上有值（另一个是 null）
     */
    function uiMentionPlacementOf(input) {
      const source = input !== null && typeof input === 'object' ? input : {}
      const caret = source.caret !== null && typeof source.caret === 'object' ? source.caret : {}
      const bounds = source.bounds !== null && typeof source.bounds === 'object' ? source.bounds : {}
      const inset = uiMentionOffsetOf(source.inset)
      const x = Math.max(uiMentionNumberOf(caret.x, 0), 0)
      const y = Math.max(uiMentionNumberOf(caret.y, 0), 0)
      const lineHeight = Math.max(uiMentionNumberOf(caret.lineHeight, 18), 1)
      const boundsWidth = Math.max(uiMentionNumberOf(bounds.width, 0), 0)
      const boundsHeight = Math.max(uiMentionNumberOf(bounds.height, 0), 0)
      const boundsLeft = inset.left
      const boundsTop = inset.top
      const containerHeight = Math.max(uiMentionNumberOf(source.container !== null && typeof source.container === 'object' ? source.container.height : undefined, boundsHeight), 0)
      // 宽度：按可视盒可用宽度收；窄到放不下最小宽度时就用可用宽度（宁可窄，也别横向溢出）。
      const roomWidth = boundsWidth - UI_MENTION_INSET * 2
      const width = Math.max(Math.min(UI_MENTION_WIDTH, roomWidth > 0 ? roomWidth : UI_MENTION_MIN_WIDTH), UI_MENTION_MIN_WIDTH)
      const minLeft = boundsLeft + UI_MENTION_INSET
      const maxLeft = boundsLeft + boundsWidth - width - UI_MENTION_INSET
      const left = Math.min(Math.max(x, minLeft), maxLeft > minLeft ? maxLeft : minLeft)
      // 垂直：**默认朝上**（输入框在下半区，往上给的高度更多，一屏能看全更多候选）；
      // 上方放不下判据高度、且下方更宽裕时才翻到光标下方。
      const below = y + lineHeight + UI_MENTION_GAP
      const spaceBelow = Math.max(boundsTop + boundsHeight - UI_MENTION_INSET - below, 0)
      const spaceAbove = Math.max(y - UI_MENTION_GAP - (boundsTop + UI_MENTION_INSET), 0)
      const placement = spaceAbove >= UI_MENTION_MIN_HEIGHT || spaceAbove >= spaceBelow ? 'above' : 'below'
      const space = placement === 'above' ? spaceAbove : spaceBelow
      const maxHeight = Math.max(Math.min(UI_MENTION_MAX_HEIGHT, space), Math.min(UI_MENTION_MIN_HEIGHT, Math.max(space, 0)))
      // 朝上时底边贴着光标上一行（bottom = 包含块底边到光标上一行的距离），朝下时顶边贴着光标下一行。
      // 朝上给 bottom（底边钉在光标上一行，菜单多高都不留缝）；朝下给 top。
      const anchorBottom = Math.max(containerHeight - (y - UI_MENTION_GAP), 0)
      return {
        left: Math.round(left),
        width: Math.round(width),
        maxHeight: Math.round(maxHeight),
        placement,
        top: placement === 'below' ? Math.round(below) : null,
        bottom: placement === 'above' ? Math.round(anchorBottom) : null,
      }
    }

    /**
     * 锚点 → 浮层落位与内联样式（sketches 画布浮层与 tasks 正文下拉共用这一份）。
     * 朝上钉 `bottom`、朝下钉 `top`：菜单内容比上限矮时也贴着光标那一行（不留缝）。
     *
     * @param {{ x?: number, y?: number, lineHeight?: number, bounds?: any, inset?: any, container?: any } | null} anchor
     *   `mention-caret.js` 量出来的锚点；null = 没量到（按 0,0 落位，调用方自己决定要不要渲染）
     * @returns {{ place: 'above' | 'below', style: { left: number, width: number, maxHeight: number, top?: number, bottom?: number } }}
     */
    function uiMentionLayerOf(anchor) {
      const source = anchor !== null && typeof anchor === 'object' ? anchor : {}
      const placement = uiMentionPlacementOf({
        caret: source,
        bounds: source.bounds,
        inset: source.inset,
        container: source.container,
      })
      const style = {
        left: placement.left,
        width: placement.width,
        maxHeight: placement.maxHeight,
      }
      if (placement.placement === 'above') style.bottom = placement.bottom
      else style.top = placement.top
      return { place: placement.placement, style }
    }

    // ==== src/client/kernel/mention-field.js ====
    /**
     * dsh-vibe-studio — client kernel ViewModel：检索状态机（R-79 / 提案 0075）
     *
     * 把「当前在检索 / 候选 / 高亮 / 锚点 / 插入后的光标」收成一份可复用 hook：
     * sketches 的标注输入与 tasks 的任务正文都调它，各自只提供**候选来源**与**写回哪一段文本**。
     * 触发判据 / 排序 / 记号 / 键盘在 `mention.js`（纯函数），本文件只持状态与回调。
     *
     * 调用约定：
     *  - `sources`：先由调用方 `useMemo` 钉住引用（如 `{ skills }` 或 `{ skills, pages, currentPageId }`），
     *    否则候选数组每帧新身份会让依赖它的回溯抖动；
     *  - `kinds`：允许的检索种类（`['skill']` / `['skill', 'page']`），缺省两种都开；
     *  - `textOf(mention)`：当前检索那一格已有的全文（写回时替换「触发符 … 光标」这一段）；
     *  - `commit(mention, applied)`：把 `applied.text` 写回对应字段（applied.caret 是插入后的光标）。
     *
     * 行为与 v0.64.0 的 sketches 内联实现一致：输入时刷新检索态、↑↓ 到头回绕、选中后清菜单并记
     * `mentionCaret`（seq 供 View 做一次光标复位）；Esc / 换元素 / 换页由调用方调 `mentionClose`。
     */
    function useMentionField(config) {
      const settings = config !== null && typeof config === 'object' ? config : {}
      // 配置每帧重建（闭包捕获最新草稿 / 回调），但对外暴露的 input / move / close / apply 保持稳定。
      const settingsRef = useRef(settings)
      settingsRef.current = settings
      const [mention, setMention] = useState(null)
      const [mentionIndex, setMentionIndex] = useState(0)
      const [mentionAnchor, setMentionAnchor] = useState(null)
      const [mentionCaret, setMentionCaret] = useState({ seq: 0, field: '', id: '', at: 0 })
      const caretSeqRef = useRef(0)
      const sources = settings.sources
      const mentionOptions = useMemo(() => uiMentionOptionsOf(mention, sources), [mention, sources])

      /**
       * 输入时刷新检索态：`kinds` 决定这个输入框里哪些符号算触发符。
       * @param {string} field 输入框身份（sketches: 'prompt' / 'insert'；tasks: 'body'）
       * @param {string} id 同一身份下的细分 id（占位旁注 id；任务正文为空串）
       * @param {unknown} text 全文
       * @param {unknown} caret 光标位置
       * @param {{ x?: number, y?: number, bounds?: any } | null} anchor 可选锚点（画布浮层用；任务正文不用）
       */
      const mentionInput = useCallback((field, id, text, caret, anchor) => {
        const next = uiMentionOf(text, caret, { kinds: settingsRef.current.kinds })
        setMention(next === null ? null : { ...next, field: asString(field), id: asString(id) })
        setMentionAnchor(next === null ? null : (anchor !== null && typeof anchor === 'object' ? anchor : null))
        setMentionIndex(0)
      }, [])

      /** 关掉检索菜单（Esc / 换页 / 换元素 / 滚动导致锚点失效）。 */
      const mentionClose = useCallback(() => {
        setMention(null)
        setMentionAnchor(null)
        setMentionIndex(0)
      }, [])

      /** 键盘上下移动高亮项（到头回绕；没有候选时不动）。 */
      const mentionMove = useCallback((delta) => {
        const size = mentionOptions.length
        if (size === 0) return
        const step = Number.isInteger(delta) ? delta : 0
        setMentionIndex((previous) => ((previous + step) % size + size) % size)
      }, [mentionOptions.length])

      /**
       * 选中候选：把「触发符 … 光标」替换成 `/技能id` / `@页面id`，交给调用方写回，并记住新光标位置。
       * @param {number} [at] 候选下标（缺省 = 当前高亮项）
       * @returns {boolean} 是否真的写回了
       */
      const applyMention = useCallback((at) => {
        const state = mention
        if (state === null) return false
        const option = mentionOptions[Number.isInteger(at) ? at : mentionIndex]
        if (option === undefined) return false
        const current = settingsRef.current
        const text = typeof current.textOf === 'function' ? current.textOf(state) : ''
        const applied = uiMentionApplyOf(text, state, option)
        if (applied === null) return false
        if (typeof current.commit === 'function') current.commit(state, applied)
        setMention(null)
        setMentionAnchor(null)
        setMentionIndex(0)
        caretSeqRef.current += 1
        setMentionCaret({ seq: caretSeqRef.current, field: state.field, id: state.id, at: applied.caret })
        return true
      }, [mention, mentionIndex, mentionOptions])

      return {
        mention,
        mentionAnchor,
        mentionOptions,
        mentionIndex,
        mentionInput,
        mentionMove,
        mentionClose,
        applyMention,
        mentionCaret,
      }
    }

    // ==== src/client/kernel/mention-view.js ====
    /**
     * dsh-vibe-studio — client kernel View：检索下拉菜单本体（R-79 / 提案 0075）
     *
     * 菜单**只负责画**：标题 / 计数 / 键位提示 / 候选行 / 空态 / 读面降级说明。
     * 触发判据、候选排序、键盘与写回在 kernel 的 `mention.js` + `mention-field.js`，
     * 摆在哪里（画布根浮层 / 任务正文输入框下方）由各能力的 View 决定。
     *
     * 预选（`index`）既是语义（`aria-selected` / `data-active`）也是视觉：高亮配色在 kernel 基础块
     * （`.vibe-ui-mention-option[data-active='true']`，品牌色底 + 左侧指示条，v0.69.0 起），
     * 本组件另外把高亮行滚进列表可视区——否则候选多时 `↑↓` 会移出视野，看不出选的是哪条。
     *
     * 文案由调用方用 `text` 整体覆盖（缺省 `MENTION_TEXT`）：sketches 用标注语境，
     * tasks 用任务正文语境，组件本身不写死「标注 / 页面」。
     *
     * 选择用 `onMouseDown` 阻止默认行为：否则输入框先失焦、这一下点击会被吞掉。
     */
    function UiMentionMenu(props) {
      const source = props !== null && typeof props === 'object' ? props : {}
      const kind = source.kind === 'skill' ? 'skill' : 'page'
      const options = Array.isArray(source.options) ? source.options : []
      const index = Number.isInteger(source.index) ? source.index : 0
      const onPick = typeof source.onPick === 'function' ? source.onPick : mentionNoop
      const onHover = typeof source.onHover === 'function' ? source.onHover : mentionNoop
      const override = source.text !== null && typeof source.text === 'object' ? source.text : {}
      const text = { ...MENTION_TEXT, ...override }
      // 读面降级说明（skillsError）：只在技能清单且不为空时多一行，正常路径不占位。
      const note = kind === 'skill' && typeof source.note === 'string' ? source.note : ''
      const listRef = useRef(null)

      // 预选要「看得见」：候选比列表可视高度多时，`↑↓` 把高亮行滚回来。
      // 只挪列表自己的 scrollTop（不调 scrollIntoView），免得连带滚动抽屉 / 画布这些祖先。
      useEffect(() => {
        const list = listRef.current
        if (list === null || list === undefined || typeof list.querySelector !== 'function') return
        const active = list.querySelector('[data-active="true"]')
        if (active === null || active === undefined || typeof active.getBoundingClientRect !== 'function') return
        const box = list.getBoundingClientRect()
        const row = active.getBoundingClientRect()
        if (row.top < box.top) list.scrollTop -= box.top - row.top
        else if (row.bottom > box.bottom) list.scrollTop += row.bottom - box.bottom
      }, [index, options.length])

      return h('div', {
        className: 'vibe-ui-mention',
        'data-vibe-ui-mention': kind,
        role: 'listbox',
        'aria-label': kind === 'skill' ? text.skillTitle : text.pageTitle,
      },
      h('div', { className: 'vibe-ui-mention-head' },
        h('span', { className: 'vibe-ui-mention-title' }, kind === 'skill' ? text.skillTitle : text.pageTitle),
        h('span', { className: 'vibe-ui-mention-count' }, String(options.length)),
        h('span', { className: 'vibe-ui-mention-keys' }, text.hint),
      ),
      options.length === 0
        ? h('p', {
          className: 'vibe-ui-mention-empty',
          'data-vibe-ui-mention-empty': '',
          title: kind === 'skill' ? text.emptySkill : text.emptyPage,
        }, kind === 'skill' ? text.emptySkill : text.emptyPage)
        : h('ul', { className: 'vibe-ui-mention-list', ref: (node) => { listRef.current = node } }, options.map((option, at) => h('li', { key: option.id },
          h('button', {
            type: 'button',
            className: 'vibe-ui-mention-option',
            role: 'option',
            'aria-selected': at === index ? 'true' : 'false',
            'data-vibe-ui-mention-option': option.id,
            'data-active': at === index ? 'true' : 'false',
            title: option.hint === '' ? option.label : option.hint,
            onMouseDown: (event) => {
              if (event !== null && event !== undefined && typeof event.preventDefault === 'function') event.preventDefault()
            },
            onMouseEnter: () => onHover(at),
            onClick: () => onPick(at),
          },
          h('span', { className: 'vibe-ui-mention-label' }, option.label),
          h('code', { className: 'vibe-ui-mention-id' }, (kind === 'skill' ? MENTION_SYMBOLS.skill : MENTION_SYMBOLS.page) + option.id),
          option.hint === '' ? null : h('span', { className: 'vibe-ui-mention-hint' }, option.hint),
          ))),
      ),
      note === '' ? null : h('p', { className: 'vibe-ui-mention-foot', 'data-vibe-ui-mention-note': '' }, note),
      h('p', { className: 'vibe-ui-mention-foot' }, kind === 'skill' ? text.skillHint : text.pageHint),
      )
    }

    /** 菜单回调的缺省值（避免每个调用方都写一次）。 */
    function mentionNoop() {}

    // ==== src/client/kernel/pages.js ====
    /**
     * dsh-vibe-studio — client kernel：页面注册表
     *
     * 工作台只有一个壳（左栏一个「工作台」入口、main 一个面板），能力把自己的页面注册进来，
     * 壳只按当前 page id 调 render(props)——不再在 app.js 里写 if/else 链（加能力不用改组合根）。
     *
     * 注册是纯内存表，不是宿主副作用：能力模块加载时注册一次即可；未知 page id 回退默认页，
     * 默认页也没注册时返回 null，由壳兜底（INV-3：渲染失败不白屏）。
     */

    /** @type {Map<string, (props: any) => any>} */
    const CLIENT_PAGES = new Map()
    let CLIENT_DEFAULT_PAGE = ''

    /**
     * 注册一页。
     * @param {{ id: string, render: (props: any) => any }} page
     */
    function registerPage(page) {
      if (page === null || typeof page !== 'object') return
      const id = asString(page.id)
      if (id === '' || typeof page.render !== 'function') return
      if (CLIENT_PAGES.has(id)) return
      CLIENT_PAGES.set(id, page.render)
    }

    /** 设置默认页（第一个注册的页面自动成为默认页）。 */
    function setDefaultPage(id) {
      const pageId = asString(id)
      if (pageId === '' || !CLIENT_PAGES.has(pageId)) return
      CLIENT_DEFAULT_PAGE = pageId
    }

    /** 当前已注册的页面 id（探针 / 调试用）。 */
    function pageIds() {
      return [...CLIENT_PAGES.keys()]
    }

    /** 按 page id 渲染；未知 id 回退默认页，没有默认页返回 null。 */
    function renderPage(id, props) {
      const pageId = asString(id)
      const render = CLIENT_PAGES.get(pageId) ?? (CLIENT_DEFAULT_PAGE === '' ? undefined : CLIENT_PAGES.get(CLIENT_DEFAULT_PAGE))
      return typeof render === 'function' ? render(props) : null
    }

    // ==== src/client/kernel/capabilities.js ====
    /**
     * dsh-vibe-studio — client kernel：能力导航注册表
     *
     * 工作台只有一个面板外壳，能力把自己的导航元数据注册进来：id（与 host 能力 id 同名）、
     * label（导航按钮文案）、order（升序）、home（点导航后落到的页面）、pages（本能力拥有的页面 id）。
     * 壳按 listCapabilities() 渲染导航、按 capabilityOfPage() 给当前页找归属，加能力不再改壳的 if/else。
     *
     * 纯内存表：不碰 React / DOM / 网络；校验失败 / 重复 id 只忽略（首个生效），绝不抛到 boot（INV-3）。
     */

    /** 能力 id 必须是小写 kebab-case（与 host 能力注册表同一口径）。 */
    const CAPABILITY_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/

    /** @type {Map<string, { id: string, label: string, order: number, panel: string, home: string, pages: string[] }>} */
    const CLIENT_CAPABILITIES = new Map()

    /**
     * 校验并归一化一份能力导航描述。
     * @param {any} input
     * @returns {{ id: string, label: string, order: number, panel: string, home: string, pages: string[] } | null}
     */
    function normalizeCapability(input) {
      const record = asRecord(input)
      if (record === undefined) return null
      const id = asString(record.id).trim()
      const label = asString(record.label).trim()
      const home = asString(record.home).trim()
      const order = typeof record.order === 'number' && Number.isFinite(record.order) ? record.order : 100
      // 面板归属：缺省 = 工作台（保持旧能力注册向后兼容）；值域与能力 id 同一口径。
      const rawPanel = asString(record.panel).trim()
      const panel = rawPanel === '' ? PANEL_KEY : rawPanel
      const pages = []
      for (const page of Array.isArray(record.pages) ? record.pages : []) {
        const pageId = asString(page).trim()
        if (pageId !== '' && !pages.includes(pageId)) pages.push(pageId)
      }
      if (!CAPABILITY_ID_PATTERN.test(id)) return null
      if (!CAPABILITY_ID_PATTERN.test(panel)) return null
      if (label === '' || home === '' || pages.length === 0) return null
      if (!pages.includes(home)) return null
      return { id, label, order, panel, home, pages }
    }

    /**
     * 注册一个能力的导航元数据（纯内存；幂等由「重复 id 保留首个」保证）。
     * @param {{ id: string, label: string, order?: number, home: string, pages: string[] }} input
     * @returns {boolean} 是否真的注册成功
     */
    function registerCapability(input) {
      const descriptor = normalizeCapability(input)
      if (descriptor === null) return false
      if (CLIENT_CAPABILITIES.has(descriptor.id)) return false
      CLIENT_CAPABILITIES.set(descriptor.id, descriptor)
      return true
    }

    /** 全部能力，按 order 升序（同 order 按 id 稳定排序）。 */
    function listCapabilities() {
      return [...CLIENT_CAPABILITIES.values()].sort((left, right) => {
        if (left.order !== right.order) return left.order - right.order
        return left.id.localeCompare(right.id)
      })
    }

    /**
     * 某个面板拥有的能力（按 order 排序）。
     * 工作台 / 任务面板各自只挂自己的能力；单能力面板不渲染能力导航。
     * @param {string} panelKey
     * @returns {Array<{ id: string, label: string, order: number, panel: string, home: string, pages: string[] }>}
     */
    function capabilitiesForPanel(panelKey) {
      const key = asString(panelKey)
      if (key === '') return []
      return listCapabilities().filter((capability) => capability.panel === key)
    }

    /** 当前页属于哪个能力（找不到返回 null，壳据此不点亮任何导航）。 */
    function capabilityOfPage(pageId) {
      const id = asString(pageId)
      if (id === '') return null
      for (const capability of CLIENT_CAPABILITIES.values()) {
        if (capability.pages.includes(id)) return capability
      }
      return null
    }

    // ==== src/client/kernel/theme.js ====
    /**
     * dsh-vibe-studio — client kernel：样式注入器 + 基础样式块
     *
     * 目标：面板和宿主 DSH GUI 看起来是同一套 UI——字号 / 行高 / 圆角 / 间距 / 深浅色都跟随
     * 宿主的 `--dsw-*` / `--dsh-*` 设计令牌（hero 截图里的「插件」页即这套规格）。
     *
     * 为什么是「注入一张样式表」而不是内联样式：
     * - 宿主按钮 / 卡片 / 输入框的 hover、active、focus-visible、disabled 都是伪类状态，
     *   内联 style 表达不了；插件私有样式表可以，且不引第三方 CSS / 图标包（INV-4 零依赖）。
     * - 每个 `var()` 都带中性 fallback，拿不到宿主令牌时仍可读（深色主题的取值作兜底）。
     *
     * 能力纵切（v0.16.0）：本文件只放**跨能力的基础块**（页面骨架 / 按钮 / 徽标 / 提示条 / 表单 /
     * 行内代码 / 滚动条 / 外壳与能力导航）。各能力用 registerStyleBlock(id, css) 追加自己的片段，
     * 注入器把它们重组进同一个 <style data-dsh-vibe-studio-style> 标签（保持单标签，HMR 安全）。
     *
     * 约束：类名统一 `vibe-` 前缀；不写死颜色值 / 不写内联主题色；document 缺失时静默跳过（Node 探针）。
     */

    /** 样式表注入标记（同一次会话只插一次；HMR 重复执行也安全）。 */
    const STYLE_ATTR = 'data-dsh-vibe-studio-style'

    /** 各能力注册的样式片段（按注册顺序拼接；同 id 覆盖）。 */
    const STYLE_BLOCKS = new Map()

    /** 基础样式块：能力无关的通用分节（类名 / 取值逐字沿用 v0.15.0 的 theme.js）。 */
    const BASE_STYLES = `
    /* ---------- 页面骨架（对齐 DSH 插件页：标题 20/28、副标题 13/20、内容最大 960） ---------- */
    .vibe-shell {
      position: relative;
      display: flex;
      flex-direction: column;
      height: 100%;
      min-height: 0;
    }
    /* macOS 桌面端（DSH 桌面 preload 在 html 上设 data-platform='darwin'，窗口用 hiddenInset
       标题栏）：主面板顶部要让出窗口 chrome 的顶带——DSH 在根元素发布
       --dsh-frame-top-clearance（48px，全屏也不收回），左栏收起时这条带左边还有红绿灯与
       「重新打开 / 新建会话」原生按钮。入口型主面板（插件管理器等）都按它做顶部内边距；
       本插件三个入口（工作台 / 任务 / UI/UX）同样整体下移，标题行不再压到原生按钮下面。
       变量只在桌面端存在：Web / Windows 不生效（Windows 由框架的 caption 行让位），探针里也没有。 */
    html[data-platform='darwin'] .vibe-shell {
      box-sizing: border-box;
      padding-top: var(--dsh-frame-top-clearance, 0px);
    }
    .vibe-root {
      box-sizing: border-box;
      flex: 1 1 auto;
      min-height: 0;
      padding: 0 clamp(20px, 4vw, 48px) 56px;
      overflow: hidden auto;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-size: 13px;
      line-height: 20px;
      -webkit-font-smoothing: antialiased;
    }
    .vibe-page {
      box-sizing: border-box;
      width: 100%;
      max-width: 960px;
      margin: 0 auto;
    }
    .vibe-head {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      padding-top: 28px;
    }
    .vibe-heading { flex: 1 1 260px; min-width: 0; }
    .vibe-title {
      margin: 0;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-size: 20px;
      font-weight: 500;
      line-height: 28px;
    }
    .vibe-subtitle {
      margin: 4px 0 0;
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-size: 13px;
      line-height: 20px;
    }
    .vibe-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    /* 字号四档 11 / 13 / 15 / 20 是设计基线（project-ui/design.md §6，稿子
       .vibe-studio/sketch/vibe-studio-workbench.html 已按此对齐）：caption 11 / body 13 /
       title 15 / display 20。下面的 meta / section-title / field-hint 从 12 / 14 / 12 归到基线。 */
    .vibe-meta {
      margin-top: 12px;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      line-height: 16px;
      word-break: break-all;
    }
    .vibe-body { margin-top: 20px; }
    .vibe-section { margin-top: 24px; }
    .vibe-section-title {
      margin: 0 0 8px;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-size: 15px;
      font-weight: 500;
      line-height: 22px;
    }
    .vibe-footer { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 20px; }

    /* ---------- 能力导航（壳内「项目 / 任务」分段控件，v0.16.0） ---------- */
    .vibe-capnav {
      box-sizing: border-box;
      display: inline-flex;
      flex: 0 0 auto;
      align-self: flex-start;
      align-items: center;
      gap: 2px;
      margin: 12px clamp(20px, 4vw, 48px) 0;
      padding: 2px;
      border-radius: var(--dsw-radius-md, 12px);
      background: var(--dsw-alias-bg-layer-1, #232324);
    }
    .vibe-capnav-btn {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      height: 28px;
      padding: 0 12px;
      border: 0;
      border-radius: var(--dsw-radius-sm, 8px);
      background: transparent;
      color: var(--dsw-alias-label-tertiary, #adb2b8);
      font: inherit;
      font-size: 12px;
      line-height: 18px;
      white-space: nowrap;
      cursor: pointer;
      transition: color var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1));
    }
    @media (hover: hover) {
      .vibe-capnav-btn:hover[data-active="false"] { color: var(--dsw-alias-label-primary, #f9fafb); }
    }
    .vibe-capnav-btn[data-active="true"] {
      background: var(--dsw-alias-bg-layer-3, #353638);
      box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-l3, #ffffff29);
      color: var(--dsw-alias-label-primary, #f9fafb);
      cursor: default;
    }

    /* ---------- 按钮（对齐 DSH 的 _button_ 基类：高 32、圆角 12、字号 13；主按钮白底反色） ---------- */
    .vibe-btn {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      height: 32px;
      padding: 0 12px;
      border: 0;
      border-radius: var(--dsw-radius-md, 12px);
      background: transparent;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font: inherit;
      font-size: 13px;
      line-height: 20px;
      white-space: nowrap;
      cursor: pointer;
      user-select: none;
      transition: background var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1));
    }
    .vibe-btn svg { display: block; flex: 0 0 auto; }
    .vibe-btn--primary {
      background: var(--dsw-alias-button-primary-fill, #f9fafb);
      color: var(--dsw-alias-label-primary-foreground, #0f1115);
      font-weight: 500;
    }
    @media (hover: hover) {
      .vibe-btn--primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover, #ebeef2); }
      .vibe-btn--secondary:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); }
    }
    .vibe-btn--secondary {
      background: transparent;
      box-shadow: inset 0 0 0 var(--dsh-hairline-width, 0.5px) var(--dsw-alias-border-l3, #ffffff29);
    }
    .vibe-btn--secondary:active:not(:disabled) { background: var(--dsw-alias-interactive-bg-active, #ffffff24); }
    .vibe-btn:disabled { opacity: 0.4; cursor: not-allowed; }

    .vibe-btn:focus-visible,
    .vibe-capnav-btn:focus-visible,
    .vibe-input:focus-visible,
    .vibe-select:focus-visible {
      outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #7aaaff));
      outline-offset: 2px;
    }

    /* ---------- 状态徽标（对齐 DSH 状态标签：高 18、字号 10、胶囊） ---------- */
    .vibe-badge {
      box-sizing: border-box;
      display: inline-flex;
      flex: 0 0 auto;
      align-items: center;
      height: 18px;
      padding: 0 7px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 500;
      line-height: 1;
      white-space: nowrap;
    }
    .vibe-badge[data-tone="ok"] {
      background: var(--dsw-alias-state-success-tertiary, #233c2c);
      color: var(--dsw-alias-state-success-secondary, #4ed17e);
    }
    .vibe-badge[data-tone="warn"] {
      background: var(--dsw-alias-state-warn-tertiary, #27241f);
      color: var(--dsw-alias-state-warn-secondary, #f7ad31);
    }
    .vibe-badge[data-tone="muted"] {
      background: var(--dsw-alias-bg-layer-3, #353638);
      color: var(--dsw-alias-label-secondary, #cfd3d6);
    }

    /* ---------- 提示条 / 空态 / 错误态（状态色用 color-mix 叠在页面上） ---------- */
    .vibe-notice {
      margin-top: 12px;
      padding: 10px 12px;
      border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 32%, transparent);
      border-radius: var(--dsw-radius-md, 12px);
      background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 10%, transparent);
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-size: 13px;
      line-height: 20px;
    }
    .vibe-notice--ok {
      border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary, #22c55e) 32%, transparent);
      background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #22c55e) 10%, transparent);
    }
    .vibe-notice--warn {
      border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 32%, transparent);
      background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 10%, transparent);
    }
    .vibe-notice > div + div { margin-top: 4px; }
    .vibe-empty {
      margin-top: 16px;
      padding: 40px 24px;
      border: 0.5px dashed var(--dsw-alias-border-l3, #ffffff29);
      border-radius: var(--dsw-radius-xl, 20px);
      text-align: center;
    }
    .vibe-empty-title {
      margin: 0;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-size: 15px;
      font-weight: 500;
      line-height: 22px;
    }
    .vibe-empty-body {
      max-width: 560px;
      margin: 8px auto 0;
      color: var(--dsw-alias-label-tertiary, #adb2b8);
      font-size: 13px;
      line-height: 20px;
    }
    .vibe-empty-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 16px; }
    .vibe-loading {
      padding: 28px 4px;
      color: var(--dsw-alias-label-tertiary, #adb2b8);
      font-size: 13px;
      line-height: 20px;
    }
    .vibe-error {
      margin-top: 14px;
      padding: 16px;
      border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 35%, transparent);
      border-radius: var(--dsw-radius-lg, 16px);
      background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 8%, transparent);
    }
    .vibe-error-title {
      margin: 0;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-size: 14px;
      font-weight: 500;
      line-height: 20px;
    }
    .vibe-error-body {
      margin: 6px 0 0;
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-size: 13px;
      line-height: 20px;
    }
    .vibe-error-hint {
      margin: 6px 0 0;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 12px;
      line-height: 18px;
    }
    .vibe-stale {
      margin-top: 12px;
      color: var(--dsw-alias-state-error-primary, #f25a5a);
      font-size: 12px;
      line-height: 18px;
    }

    /* ---------- 表单（对齐 DSH 输入框：高 32、圆角 12、layer-1 底 + 0.5px 描边） ---------- */
    .vibe-form { display: flex; flex-direction: column; gap: 14px; max-width: 640px; margin-top: 20px; }
    .vibe-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
    .vibe-field-label {
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-size: 12px;
      font-weight: 500;
      line-height: 18px;
    }
    .vibe-field-hint {
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      line-height: 16px;
    }
    .vibe-input,
    .vibe-select {
      box-sizing: border-box;
      width: 100%;
      height: 32px;
      padding: 0 10px;
      border: 0.5px solid var(--dsw-alias-border-l4, #fff3);
      border-radius: var(--dsw-radius-md, 12px);
      outline: none;
      background: var(--dsw-alias-bg-layer-1, #232324);
      color: var(--dsw-alias-label-primary, #f9fafb);
      font: inherit;
      font-size: 13px;
      line-height: 20px;
      transition: border-color var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1));
    }
    .vibe-input::placeholder { color: var(--dsw-alias-label-caption, #81858c); }
    .vibe-input:focus,
    .vibe-select:focus { border-color: var(--dsw-alias-label-caption, #81858c); }
    .vibe-input:disabled,
    .vibe-select:disabled { opacity: 0.5; cursor: not-allowed; }
    .vibe-select {
      appearance: none;
      padding-right: 30px;
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12' fill='none'%3E%3Cpath d='M3 4.5L6 7.5L9 4.5' stroke='%2381858C' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
      background-position: right 10px center;
      background-repeat: no-repeat;
      cursor: pointer;
    }
    .vibe-check-row {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      margin: 0 -6px;
      padding: 4px 6px;
      border-radius: var(--dsw-radius-sm, 8px);
      cursor: pointer;
    }
    @media (hover: hover) {
      .vibe-check-row:hover { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); }
    }
    .vibe-check {
      flex: 0 0 auto;
      width: 16px;
      height: 16px;
      margin: 2px 0 0;
      accent-color: var(--dsw-alias-brand-primary, #f9fafb);
      cursor: pointer;
    }
    .vibe-check-label { color: var(--dsw-alias-label-primary, #f9fafb); font-size: 13px; font-weight: 500; line-height: 20px; }
    .vibe-text {
      overflow-wrap: anywhere;
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
      font-size: 12px;
      line-height: 18px;
    }
    .vibe-issues {
      margin: 0;
      padding: 0 0 0 18px;
      color: var(--dsw-alias-state-error-primary, #f25a5a);
      font-size: 12px;
      line-height: 18px;
    }

    /* ---------- 行内代码 / 等宽文本 ---------- */
    .vibe-mono {
      color: var(--dsw-alias-label-tertiary, #adb2b8);
      font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
      font-size: 12px;
      line-height: 18px;
    }
    .vibe-code {
      padding: 1px 5px;
      border-radius: var(--dsw-radius-xs, 4px);
      background: var(--dsw-alias-bg-layer-3, #353638);
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
      font-size: 0.94em;
    }

    /* ---------- 滚动条（跟随 DSH 细滚动条；能力块可自行追加自己的滚动容器） ---------- */
    .vibe-root { scrollbar-width: thin; scrollbar-color: var(--dsw-alias-scrollbar-bg-l2, #545557) transparent; }
    .vibe-root::-webkit-scrollbar { width: 5px; height: 5px; }
    .vibe-root::-webkit-scrollbar-thumb { border-radius: 999px; background: var(--dsw-alias-scrollbar-bg-l2, #545557); }
    .vibe-root::-webkit-scrollbar-thumb:hover { background: var(--dsw-alias-scrollbar-hover-l2, #65676b); }
    .vibe-root::-webkit-scrollbar-track { background: transparent; }

    /* ---------- 检索下拉菜单（R-79：kernel 共享；sketches 画布浮层与 tasks 正文都用它） ----------
       菜单本体不负责定位：画布浮层的 .vibe-ui-mention-layer 在 sketches 样式块里，
       任务正文的 .vibe-task-mention 在 tasks 样式块里；这里只管菜单自己的卡面 / 列表 / 行。 */
    .vibe-ui-mention {
      display: flex;
      flex-direction: column;
      min-height: 0;
      /* 高度上限由外部浮层 / 下拉壳的内联 max-height 决定，列表在里面自己滚 */
      max-height: inherit;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
      border-radius: var(--dsw-radius-sm, 8px);
      background: var(--dsw-alias-bg-layer-2, #2a2b2d);
      box-shadow: var(--dsw-shadow-lv3, 0 8px 24px #00000059);
      overflow: hidden;
    }
    .vibe-ui-mention-head {
      display: flex;
      align-items: baseline;
      gap: 6px;
      padding: 6px 8px 4px;
      border-bottom: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
    }
    .vibe-ui-mention-title {
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-size: 11px;
      font-weight: 500;
    }
    .vibe-ui-mention-count {
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
    }
    .vibe-ui-mention-keys {
      margin-left: auto;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      line-height: 15px;
    }
    .vibe-ui-mention-list {
      flex: 1 1 auto;
      min-height: 0;
      margin: 0;
      padding: 4px;
      overflow: hidden auto;
      list-style: none;
    }
    .vibe-ui-mention-option {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 4px 8px;
      width: 100%;
      box-sizing: border-box;
      padding: 5px 6px;
      border: 0;
      border-radius: 6px;
      background: transparent;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font: inherit;
      font-size: 12px;
      line-height: 16px;
      text-align: left;
      cursor: pointer;
    }
    .vibe-ui-mention-option[data-active='true'] {
      /* 预选必须一眼可辨（v0.69.0 / R-82）：只换 bg-layer-3 在深色主题里几乎看不出来，
         现在给品牌色 16% 底 + 左侧 2px 指示条，两处输入的菜单共用这一条口径。 */
      background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 16%, transparent);
      box-shadow: inset 2px 0 0 var(--dsw-alias-state-business-primary, #7aaaff);
    }
    .vibe-ui-mention-label {
      flex: 1 1 auto;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vibe-ui-mention-id {
      flex: 0 0 auto;
      color: var(--dsw-alias-state-business-primary, #4c8dff);
      font-family: var(--dsh-font-family-code-default, ui-monospace, monospace);
      font-size: 11px;
    }
    .vibe-ui-mention-hint {
      flex: 0 0 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      line-height: 15px;
    }
    .vibe-ui-mention-empty {
      margin: 0;
      padding: 8px;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      line-height: 16px;
    }
    .vibe-ui-mention-foot {
      margin: 0;
      padding: 4px 8px 6px;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      line-height: 15px;
    }
    `

    /** 当前注入的 <style> 节点（document 变化时按 data 属性重新查找，不缓存跨文档节点）。 */
    let styleElement = null

    /** 组装完整样式文本：基础块 + 各能力块（注册顺序）。 */
    function styleTextOf() {
      const parts = [BASE_STYLES]
      for (const css of STYLE_BLOCKS.values()) {
        if (typeof css === 'string' && css.trim() !== '') parts.push(css)
      }
      return parts.join('\n')
    }

    /** 找到（或创建）插件唯一的样式标签；拿不到 document 时返回 null。 */
    function ensureStyleElement() {
      try {
        if (typeof document === 'undefined' || document === null) return null
        if (typeof document.querySelector !== 'function' || typeof document.createElement !== 'function') return null
        if (styleElement !== null && styleElement !== undefined) {
          // 节点仍挂在文档上（isConnected 不可用的旧宿主按存在的意思处理）
          if (styleElement.isConnected !== false) return styleElement
          styleElement = null
        }
        let tag = document.querySelector('style[' + STYLE_ATTR + ']')
        if (tag === null || tag === undefined) {
          tag = document.createElement('style')
          tag.setAttribute(STYLE_ATTR, '')
          const parent = document.head !== null && document.head !== undefined ? document.head : document.body
          if (parent === null || parent === undefined || typeof parent.appendChild !== 'function') return null
          parent.appendChild(tag)
        }
        styleElement = tag
        return tag
      } catch {
        /* 样式注入失败不影响功能：组件仍有语义与默认排版 */
        return null
      }
    }

    /**
     * 注册一段能力样式（幂等：同 id 覆盖为最新片段，重组整个标签的 textContent）。
     * @param {string} id 能力 id / 片段 id
     * @param {string} css 该能力的样式文本
     * @returns {boolean} 是否真的写进了样式标签（Node 探针 / 无 document 宿主返回 false）
     */
    function registerStyleBlock(id, css) {
      const blockId = asString(id).trim()
      if (blockId === '' || typeof css !== 'string') return false
      STYLE_BLOCKS.set(blockId, css)
      const tag = ensureStyleElement()
      if (tag === null) return false
      try {
        tag.textContent = styleTextOf()
        return true
      } catch {
        /* 写 textContent 失败也静默（不 crash boot） */
        return false
      }
    }

    /** 按钮类名（主按钮 / 次要按钮；hover / focus / disabled 由样式表负责）。 */
    function buttonClass(variant) {
      return variant === 'primary' ? 'vibe-btn vibe-btn--primary' : 'vibe-btn vibe-btn--secondary'
    }

    // ==== src/client/kernel/ui.js ====
    /**
     * dsh-vibe-studio — client kernel：通用 UI 组件（只负责画出来）
     *
     * v0.16.0（R-22 / 路径 A1）从 projects 能力上移到 kernel：Badge / Icon / PanelIcon / EmptyState /
     * Field / Select / NoticeBar / WarningBar / ErrorBox / Toggle。
     * v0.59.0（R-75 / 提案 0071）撤掉面板外壳左下角「设置」浮动按钮（PanelSettingsButton）：设置入口
     * 搬进项目详情弹层的动作区，外壳不再挂滚动层之外的按钮。
     * **函数名逐字不变**，projects 的调用点无需改动（拼接式构建，函数在同一 factory 作用域里可见）。
     *
     * 全部是函数组件 + React.createElement（无 JSX，未接编译链）；不取数、不发请求、不读宿主服务。
     * 排版 / 颜色走 kernel theme 的 `vibe-` 类名（DSH 设计令牌），本文件不写颜色值。
     */

    /** 受控输入取新值：只认字符串（其它回落空串），View 不直接读 DOM。 */
    function eventValueOf(event) {
      const target = event !== null && typeof event === 'object' ? event.target : null
      return target !== null && typeof target === 'object' && typeof target.value === 'string' ? target.value : ''
    }

    /** 状态徽标（项目状态 / 文件动作共用；色调由 data-tone 决定）。 */
    function Badge(props) {
      return h('span', {
        className: 'vibe-badge',
        'data-tone': TONE_NAMES.includes(props.tone) ? props.tone : 'muted',
        title: props.title,
      }, props.children)
    }

    /** 徽标允许的色调（未知色调回落 muted，不把宿主样式打散）。 */
    const TONE_NAMES = ['ok', 'warn', 'muted']

    /**
     * 左栏入口图标：自绘 2×2 看板方块，不引图标包、不读宿主服务。
     * 笔触固定 1（16 viewBox）：与宿主左栏图标（`dsw-icon-*-outline-regular`，同 viewBox、同为 stroke 1）
     * 等重；**选中态只由宿主改颜色，不靠加粗**（v0.25.2 用户反馈：选中的 logo 别加粗，和 DSH 其他图标一致）。
     */
    function PanelIcon(props) {
      const size = typeof props.size === 'number' && props.size > 0 ? props.size : 18
      const active = props.active === true
      return h('svg', {
        'data-vibe-studio-icon': '',
        'data-active': active ? 'true' : 'false',
        width: size,
        height: size,
        viewBox: '0 0 16 16',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        focusable: 'false',
      },
        h('rect', { x: 1.6, y: 1.6, width: 5.4, height: 5.4, rx: 1.4 }),
        h('rect', { x: 9, y: 1.6, width: 5.4, height: 5.4, rx: 1.4, opacity: 0.6 }),
        h('rect', { x: 1.6, y: 9, width: 5.4, height: 5.4, rx: 1.4, opacity: 0.6 }),
        h('rect', { x: 9, y: 9, width: 5.4, height: 5.4, rx: 1.4 }),
      )
    }

    /**
     * 左栏「UI/UX」入口图标（v0.37.0 / R-51 / 提案 0046）：画框 + 三个图元笔触（示意图 / 画布语义）。
     * 与 PanelIcon 同尺寸 / 同笔触（固定 1，选中态不加粗），只用 currentColor。
     */
    function SketchesPanelIcon(props) {
      const size = typeof props.size === 'number' && props.size > 0 ? props.size : 18
      const active = props.active === true
      return h('svg', {
        'data-vibe-studio-sketches-icon': '',
        'data-active': active ? 'true' : 'false',
        width: size,
        height: size,
        viewBox: '0 0 16 16',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        focusable: 'false',
      },
        h('rect', { x: 2, y: 2.4, width: 12, height: 11.2, rx: 1.6 }),
        h('path', { d: 'M4.4 5.6h3.2' }),
        h('path', { d: 'M4.4 8h5.6' }),
        h('rect', { x: 4.4, y: 10.2, width: 3.2, height: 2.2, rx: 0.6, opacity: 0.65 }),
        h('rect', { x: 9.2, y: 10.2, width: 2.4, height: 2.2, rx: 0.6, opacity: 0.65 }),
      )
    }

    /** 小图标：加号 / 刷新 / 文件夹 / 齿轮 / 功能图 / 收起展开（与 DSH 工具栏按钮同一笔触，避免引图标包）。 */
    function Icon(props) {
      const name = asString(props.name)
      const paths = name === 'plus'
        ? ['M8 3.5v9', 'M3.5 8h9']
        : name === 'refresh'
          ? ['M13.2 8a5.2 5.2 0 1 1-1.6-3.8', 'M13.6 2.6v4h-4']
          : name === 'settings'
            ? [
              'M8 5.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5',
              'M8 3.4v2.1', 'M8 10.5v2.1', 'M3.4 8h2.1', 'M10.5 8h2.1',
              'M4.8 4.8l1.5 1.5', 'M9.7 9.7l1.5 1.5', 'M4.8 11.2l1.5-1.5', 'M9.7 6.3l1.5-1.5',
            ]
            : name === 'graph'
              ? [
                'M3.6 2.2a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8',
                'M12.4 5.2a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8',
                'M3.6 11a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8',
                'M4.9 4.3l6 2.1',
                'M4.5 5.2l.4 5.6',
              ]
              : name === 'image'
                ? [
                  'M2.6 3.4h10.8v9.2H2.6z',
                  'M2.6 10.2l3.2-3 2.6 2.4 2.2-2.2 3.2 3.2',
                  'M10.6 5.6a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8',
                ]
                : name === 'chevron-down'
                ? ['M4 6.2l4 4 4-4']
                : name === 'chevron-up'
                  ? ['M4 9.8l4-4 4 4']
                  : ['M2.2 4.6a1.2 1.2 0 0 1 1.2-1.2h2.4l1.3 1.6h5.5a1.2 1.2 0 0 1 1.2 1.2v5.6a1.2 1.2 0 0 1-1.2 1.2H3.4a1.2 1.2 0 0 1-1.2-1.2z', 'M8 7.2v3.6', 'M6.2 9h3.6']
      return h('svg', {
        width: 14,
        height: 14,
        viewBox: '0 0 16 16',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.5,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        focusable: 'false',
      }, paths.map((d, index) => h('path', { key: 'p-' + String(index), d })))
    }

    /** 主页空态：没配目录 / 没有项目两种引导（v0.14.0 起只有一个「新建项目」入口）。 */
    function EmptyState(props) {
      const kind = props.kind
      const title = kind === 'no-parent' ? '还没配置项目目录' : '还没有被管理的项目'
      const body = kind === 'no-parent'
        ? h(Fragment, null,
          '在左栏「插件」页打开本插件（', h('code', { className: 'vibe-code' }, 'dsh-vibe-studio'),
          '）的配置，填「项目父目录」（', h('code', { className: 'vibe-code' }, 'config.projectParent'),
          '，绝对路径）；保存后立即生效，回到这里点「刷新」。已经建好的项目可以在「新建项目」页头切到',
          '「纳管已有项目」接进来，接进来的项目会出现在「最近」里。')
        : h(Fragment, null,
          '「被管理」的唯一依据是项目里有 ', h('code', { className: 'vibe-code' }, 'vibe-studio.json'),
          '。新建项目会按模板生成骨架与锚点；在「新建项目」页头切到「纳管已有项目」可以把已有项目接进来，',
          '只补齐缺失文件、零覆盖。')
      return h('div', { className: 'vibe-empty' },
        h('p', { className: 'vibe-empty-title' }, title),
        h('p', { className: 'vibe-empty-body' }, body),
        h('div', { className: 'vibe-empty-actions' },
          h('button', {
            type: 'button',
            className: buttonClass('primary'),
            title: '打开新建项目弹层（填表 → 计划预览 → 执行日志；页头可切到纳管已有项目）',
            onClick: props.onCreate,
          }, h(Icon, { name: 'plus' }), '新建项目'),
        ),
      )
    }

    /** 文本输入（受控；data-vibe-field 供探针定位）。 */
    function Field(props) {
      const field = asString(props.field)
      return h('label', { className: 'vibe-field' },
        h('span', { className: 'vibe-field-label' }, props.label),
        h('input', {
          type: 'text',
          'data-vibe-field': field,
          className: 'vibe-input',
          value: props.value,
          placeholder: props.placeholder,
          spellCheck: false,
          autoComplete: 'off',
          onChange(event) {
            const target = event !== null && typeof event === 'object' ? event.target : undefined
            props.onChange(target !== undefined && target !== null ? target.value : event)
          },
        }),
        props.hint === undefined || props.hint === '' ? null : h('span', { className: 'vibe-field-hint' }, props.hint),
      )
    }

    /** 下拉选择（受控；data-vibe-field 供探针定位）。 */
    function Select(props) {
      const options = Array.isArray(props.options) ? props.options : []
      const field = asString(props.field)
      return h('label', { className: 'vibe-field' },
        h('span', { className: 'vibe-field-label' }, props.label),
        h('select', {
          'data-vibe-field': field,
          className: 'vibe-select',
          value: props.value,
          onChange(event) {
            const target = event !== null && typeof event === 'object' ? event.target : undefined
            props.onChange(target !== undefined && target !== null ? target.value : event)
          },
        }, options.map((option) => h('option', { key: option.value, value: option.value }, option.label))),
        props.hint === undefined || props.hint === '' ? null : h('span', { className: 'vibe-field-hint' }, props.hint),
      )
    }

    /** 蓝色提示条。 */
    function NoticeBar(props) {
      return h('div', {
        className: props.tone === 'ok' ? 'vibe-notice vibe-notice--ok' : 'vibe-notice',
        role: 'status',
        'aria-live': 'polite',
      }, props.children)
    }

    /** 黄色警告条（host 的 warnings 原样展示）。 */
    function WarningBar(props) {
      const warnings = Array.isArray(props.warnings) ? props.warnings : []
      if (warnings.length === 0) return null
      return h('div', { className: 'vibe-notice vibe-notice--warn', role: 'status' },
        warnings.map((warning, index) => h('div', { key: 'warn-' + String(index) }, '警告：' + warning)),
      )
    }

    /** 红色错误框：文案取 host 的 message，提示按 code 分流。 */
    function ErrorBox(props) {
      const error = props.error
      const code = error !== null && typeof error === 'object' ? asString(error.code) : ''
      return h('div', { className: 'vibe-error', role: 'alert', 'data-vibe-error': code },
        h('p', { className: 'vibe-error-title' }, asString(props.title) || '操作失败'),
        h('p', { className: 'vibe-error-body' }, errorMessageOf(error, props.fallback)),
        h('p', { className: 'vibe-error-hint' }, errorHintOf(error)),
      )
    }

    /** 勾选项（默认值由 Model 给，View 只报告用户的新值）。 */
    function Toggle(props) {
      return h('label', { className: 'vibe-check-row' },
        h('input', {
          type: 'checkbox',
          className: 'vibe-check',
          'data-vibe-field': asString(props.field),
          checked: props.checked === true,
          onChange(event) {
            const target = event !== null && typeof event === 'object' ? event.target : undefined
            props.onChange(target !== undefined && target !== null ? target.checked === true : event === true)
          },
        }),
        h('span', null,
          h('span', { className: 'vibe-check-label' }, props.label),
          props.hint === undefined || props.hint === '' ? null : h('div', { className: 'vibe-field-hint' }, props.hint),
        ),
      )
    }

    // ==== src/client/capabilities/projects/constants.js ====
    /**
     * dsh-vibe-studio — projects 能力：页面 id 与 canonical 路由
     *
     * 页面 id 只在工作台面板内分页用（左栏仍只有一个「工作台」入口）。
     * client 只调 canonical 路径（<ROUTE_BASE>/projects/...）；旧插件级 URL 由 host 作为 alias 长期保留，
     * 但 client 不走 alias——这样 canonical 契约始终被真实流量覆盖（探针另有 parity 断言）。
     */
    const PAGE_HOME = 'home'
    const PAGE_CREATE = 'create'
    const PAGE_ADOPT = 'adopt'
    // v0.19.0（R-28）：项目详情升级为项目工作台（单页），页面 id 同步改名。
    const PAGE_WORKSPACE = 'workspace'

    /** 项目详情的设置弹层（v0.19.2 起；v0.59.0 / R-75 起入口在项目详情动作区「设置」；项目级低频内容放这里，例如只读补齐差异）。 */
    const PAGE_SETTINGS = 'settings'

    /** 功能图页（v0.23.0 / R-29 段二）：只读渲染项目内 `.vibe-studio/modules.json`。 */
    const PAGE_MODULES = 'modules'

    /** 项目状态库技能 id（内容资产；工作台据此判断「技能未安装」并给出补齐入口）。 */
    const STATUS_SKILL_ID = 'project-status'

    /** 相对 ROUTE_BASE 的 canonical 路径（与 host operation 一一对应）。 */
    const PROJECTS_PATHS = {
      list: '/projects',
      item: '/projects/item',
      plan: '/projects/operations/plan',
      apply: '/projects/operations/apply',
      // R-34（提案 0034）：保存项目 MCP 分配的写路由（读面在 item 的 mcp 字段，不新增读路由）。
      mcp: '/projects/operations/mcp',
      // R-91（提案 0090）：技能副本安装 / 更新 / 重置 / 删除 / 标记定制（读面在 item 的 skillsState 字段）。
      skills: '/projects/operations/skills',
      // R-106（提案 0104）：启动配置会话（读面在 workbench 的 configSession 字段）。
      session: '/projects/operations/session',
      jobs: '/projects/jobs',
      cancel: '/projects/jobs/cancel',
    }


    /**
     * 项目能力的「错误码 → 用户提示」表（R-54 / 提案 0050）：词表随能力走，kernel 只放通用兜底。
     * 加项目侧错误码只改这里 + host 的 PROJECT_ERROR_STATUS。
     */
    const PROJECT_ERROR_HINTS = {
      PLAN_STALE: '目录或模板在预览后发生变化：请重新生成计划再执行。',
      PLAN_UNAVAILABLE: '目标目录暂时无法生成补齐计划：看上面的警告（常见原因是目录名不是合法 id，或模板缺失）。',
      TARGET_EXISTS: '目标目录已存在且非空：换一个项目名称，或改用「纳管已有项目」。',
      NOT_A_PROJECT: '该路径不是目录：请填写项目目录的绝对路径。',
      TEMPLATE_NOT_FOUND: '宿主暂不可用或模板缺失；请稍后重试，或重新生成计划。',
      // 0090 / R-91：技能副本管理（点击写）。
      SKILL_EXISTS: '项目里已经有这个技能的副本：请用「更新 / 重置」，不要重复安装。',
      SKILL_STALE: '技能副本在读取后被改过：刷新项目详情后再操作。',
      SKILL_LOCAL_CHANGED: '这个副本已被本项目定制（版本带项目前缀）：要覆盖请用「重置为插件版本」。',
      SKILL_NOT_FOUND: '项目或基础库里没有这个技能：刷新后重试。',
      SKILL_INVALID: '这个副本没有可用的基线版本，不能标记为定制。',
      SKILL_DIR_INVALID: '技能落点路径不合法：检查模板声明的 skills.dir。',
      SKILL_WRITE_FAILED: '写技能副本失败：检查目录权限后重试。',
      // R-106（提案 0104）：配置会话
      CONFIG_SESSION_NOT_CONFIGURED: '还没有配置会话：在资源配置目录放一份 session.json（或先配置 assetsRoot）。',
      CONFIG_SESSION_INVALID: '配置会话声明不可用：检查 session.json（需要非空的 prompt）。',
    }
    registerErrorHints('projects', PROJECT_ERROR_HINTS)

    // ==== src/client/capabilities/projects/model/projects.js ====
    /**
     * dsh-vibe-studio — client Model：项目清单（只读）
     *
     * 数据只经 GET /dsh-vibe-studio/projects 取（INV-2）；归一化是防御式的：
     * 坏条目跳过，不让一张坏卡拖垮整板。判定口径（什么算项目）由 host 的发现引擎负责（INV-1）。
     */

    /** 项目状态 → 展示文案与色调。未知状态原样显示，不猜语义。 */
    const STATE_META = {
      ready: { label: '就绪', tone: 'ok' },
      invalid: { label: '需修复', tone: 'warn' },
    }

    function stateMeta(state) {
      const meta = STATE_META[state]
      if (meta !== undefined) return meta
      return { label: typeof state === 'string' && state !== '' ? state : '未知', tone: 'muted' }
    }

    function asStringList(value) {
      return Array.isArray(value) ? value.filter((item) => typeof item === 'string' && item.trim() !== '') : []
    }

    /**
     * 归一化 host 的 projects 返回值。
     *
     * `candidates` 是 host 扫描出的「既有但未纳管」目录（纳管子页的选择列表，R-10）；
     * 它与 projects 互斥、只用于选择，不构成第二份"被管理项目"清单（INV-10）。
     */
    function normalizeProjects(payload) {
      const record = asRecord(payload) ?? {}
      const parent = asString(record.parent).trim() !== '' ? asString(record.parent) : null
      const projects = []
      for (const item of Array.isArray(record.projects) ? record.projects : []) {
        const entry = asRecord(item)
        if (entry === undefined) continue
        const path = asString(entry.path)
        if (path === '') continue
        const state = asString(entry.state)
        projects.push({
          id: asString(entry.id) || asString(entry.dirName) || path,
          dirName: asString(entry.dirName),
          displayName: asString(entry.displayName) || asString(entry.dirName) || path,
          path,
          template: asString(entry.template),
          state,
          stateLabel: stateMeta(state).label,
          // host 标明"来自最近创建 / 纳管缓存"（没配扫描目录时也能看见的项目），卡片给个提示。
          recent: entry.recent === true,
        })
      }
      const candidates = []
      for (const item of Array.isArray(record.candidates) ? record.candidates : []) {
        const entry = asRecord(item)
        if (entry === undefined) continue
        const path = asString(entry.path)
        const dirName = asString(entry.dirName)
        if (path === '') continue
        candidates.push({ dirName: dirName === '' ? path : dirName, path })
      }
      // 可用模板目录（只读；模板下拉用。模板本身的内容与规则由 host 引擎决定，INV-1）。
      const templates = []
      for (const item of Array.isArray(record.templates) ? record.templates : []) {
        const entry = asRecord(item)
        if (entry === undefined) continue
        const id = asString(entry.id)
        if (id === '') continue
        templates.push({ id, label: asString(entry.label) || id, description: asString(entry.description) })
      }
      // 可用技能目录（只读；技能多选用。名称 / 说明来自各 SKILL.md frontmatter，INV-1）。
      const skills = []
      for (const item of Array.isArray(record.skills) ? record.skills : []) {
        const entry = asRecord(item)
        if (entry === undefined) continue
        const id = asString(entry.id)
        if (id === '') continue
        skills.push({
          id,
          name: asString(entry.name) || id,
          description: asString(entry.description),
          whenToUse: asString(entry.whenToUse),
          version: asString(entry.version),
          templates: asStringList(entry.templates),
        })
      }
      return { parent, projects, candidates, templates, skills, warnings: asStringList(record.warnings) }
    }

    /**
     * 空态分类：没有项目时该给哪种引导。
     * - no-parent：没配扫描目录（host 明确回了 parent:null），先指路配置；
     * - no-projects：目录可读但没有被管理的项目，引导新建 / 纳管。
     * @returns {'no-parent' | 'no-projects' | null}
     */
    function emptyKindOf(payload) {
      if (payload.projects.length > 0) return null
      return payload.parent === null ? 'no-parent' : 'no-projects'
    }

    /** 按模板过滤技能：模板为空时按默认 dsh-plugin 过滤；templates 为空的技能视为通用。 */
    function filterSkillsForTemplate(skills, template) {
      const chosen = asString(template) === '' ? 'dsh-plugin' : asString(template)
      return (Array.isArray(skills) ? skills : []).filter((skill) => {
        const templates = Array.isArray(skill.templates) ? skill.templates : []
        return templates.length === 0 || templates.includes(chosen)
      })
    }

    /** 读项目清单（只读；INV-5）。 */
    async function fetchProjects(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const value = await requestEnvelope('/projects', {
        method: 'GET',
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '读取项目清单失败。',
      })
      return normalizeProjects(value)
    }

    // ==== src/client/capabilities/projects/model/plan-preview.js ====
    /**
     * dsh-vibe-studio — client Model：计划预览的呈现数据（只读）
     *
     * host 的 plan 结果原样进来，这里只做「展示所需的结构化」：文件树行、写入 / 跳过 / 冲突统计、
     * git 动作与警告列表。**不复制引擎的判定**：哪些文件要写、跳过理由、摘要都由 host 算（INV-1），
     * 面板只负责画出来。
     *
     * v0.24.0（R-31）：同名但内容不同的文件由 host 标成 `conflict`，并带 `writable`（false = 不是普通
     * 文件、不可覆盖）；这里只拆出统计与可勾选清单，**不自己读盘、不比内容**（INV-1）。
     */

    /** 文件动作 → 展示文案与色调（未知动作原样显示）。 */
    const FILE_ACTION_META = {
      write: { label: '新建', tone: 'ok' },
      skip: { label: '跳过', tone: 'muted' },
      conflict: { label: '冲突', tone: 'warn' },
      link: { label: '链接', tone: 'ok' },
      update: { label: '更新', tone: 'warn' },
    }

    function fileActionMeta(action) {
      const meta = FILE_ACTION_META[action]
      if (meta !== undefined) return meta
      return { label: asString(action) || '未知', tone: 'muted' }
    }

    /** 归一化 host 的计划（坏条目跳过；结构缺失时给安全的默认值）。 */
    function normalizePlan(payload) {
      const record = asRecord(payload)
      if (record === undefined) return null
      const files = []
      for (const item of Array.isArray(record.files) ? record.files : []) {
        const file = asRecord(item)
        if (file === undefined) continue
        const rel = asString(file.rel)
        if (rel === '') continue
        const action = asString(file.action) || 'write'
        const meta = fileActionMeta(action)
        // writable 只对冲突项有意义（host 给事实）；缺省 true = 普通文件、可覆盖。
        files.push({ rel, action, label: meta.label, tone: meta.tone, reason: asString(file.reason), writable: file.writable !== false })
      }
      const links = []
      for (const item of Array.isArray(record.links) ? record.links : []) {
        const link = asRecord(item)
        if (link === undefined) continue
        const rel = asString(link.rel)
        if (rel === '') continue
        const action = asString(link.action) || 'write'
        const target = asString(link.target)
        links.push({
          rel,
          target,
          action,
          label: action === 'skip' ? '跳过' : '链接',
          tone: action === 'skip' ? 'muted' : 'ok',
          reason: target === '' ? '' : '-> ' + target,
        })
      }
      const manifest = asRecord(record.manifest) ?? {}
      const git = asRecord(record.git) ?? {}
      const variables = asRecord(record.variables) ?? {}
      return {
        id: asString(record.id),
        displayName: asString(record.displayName),
        target: asString(record.target),
        template: asString(record.template),
        digest: asString(record.digest),
        createdAt: asString(variables.createdAt),
        files,
        links,
        skills: asStringList(record.skills),
        manifestAction: asString(manifest.action) || 'write',
        git: { enabled: git.enabled === true, init: git.init === true, hook: git.hook === true },
        warnings: asStringList(record.warnings),
      }
    }

    /**
     * 写入 / 跳过 / 冲突统计。
     * `skip` 只算「安全跳过」（内容一致 / 已存在等），**不含冲突**；冲突单独一项（R-31）。
     * links 仍只有 write / skip（符号链接不提供覆盖，§2 非目标）。
     */
    function planStats(plan) {
      const files = plan !== null && plan !== undefined && Array.isArray(plan.files) ? plan.files : []
      const links = plan !== null && plan !== undefined && Array.isArray(plan.links) ? plan.links : []
      let write = 0
      let conflict = 0
      for (const entry of files) {
        if (entry.action === 'write') write += 1
        else if (entry.action === 'conflict') conflict += 1
      }
      for (const entry of links) {
        if (entry.action === 'write') write += 1
      }
      const total = files.length + links.length
      return { write, skip: total - write - conflict, conflict, total }
    }

    /**
     * 计划里的冲突项清单（只取 action === 'conflict'）：`{ rel, reason, writable }`。
     * 纯展示数据；是否真覆盖由 host 在 apply 时按白名单与摘要复核（INV-1 / INV-5）。
     */
    function conflictsOf(plan) {
      const files = plan !== null && plan !== undefined && Array.isArray(plan.files) ? plan.files : []
      const out = []
      for (const file of files) {
        if (file === null || typeof file !== 'object' || file.action !== 'conflict') continue
        const rel = asString(file.rel)
        if (rel === '') continue
        out.push({ rel, reason: asString(file.reason), writable: file.writable !== false })
      }
      return out
    }

    /** 由相对路径列表构造目录树（纯函数，探针直接断言）。 */
    function buildFileTree(files) {
      const root = { name: '', path: '', children: [], file: null }
      for (const file of files) {
        const parts = file.rel.split('/')
        let node = root
        let path = ''
        for (const part of parts) {
          path = path === '' ? part : path + '/' + part
          let child = node.children.find((item) => item.name === part)
          if (child === undefined) {
            child = { name: part, path, children: [], file: null }
            node.children.push(child)
          }
          node = child
        }
        node.file = file
      }
      return root.children
    }

    function flattenTree(nodes, depth, out) {
      for (const node of nodes) {
        const file = node.file
        out.push({
          key: node.path,
          name: node.name,
          path: node.path,
          depth,
          isDir: node.children.length > 0,
          action: file === null ? '' : file.action,
          label: file === null ? '' : file.label,
          tone: file === null ? 'muted' : file.tone,
          reason: file === null ? '' : file.reason,
        })
        flattenTree(node.children, depth + 1, out)
      }
      return out
    }

    /** 计划 → 拍平的行（View 按 depth 缩进渲染，探针按数组断言）。 */
    function planRows(plan) {
      const files = plan !== null && plan !== undefined && Array.isArray(plan.files) ? plan.files : []
      const links = plan !== null && plan !== undefined && Array.isArray(plan.links) ? plan.links : []
      return flattenTree(buildFileTree([...files, ...links]), 0, [])
    }

    // ==== src/client/capabilities/projects/model/create-form.js ====
    /**
     * dsh-vibe-studio — client Model：创建表单
     *
     * 这里只判「有没有填」（表单必填项），**不校验格式**：id 是否合法、路径是否存在 / 是否越界、
     * 目标目录是否已存在，全部由 host 引擎判定并返回稳定错误码（INV-1 / INV-7）。
     * 面板只负责把用户输入整理成 host 的 plan / apply 入参。
     */

    /** 创建表单的初始值。 */
    function emptyCreateForm() {
      return { id: '', displayName: '', parent: '', template: '', skills: [], git: true }
    }

    function normalizeCreateForm(raw) {
      const record = asRecord(raw) ?? {}
      return {
        id: asString(record.id).trim(),
        displayName: asString(record.displayName).trim(),
        parent: asString(record.parent).trim(),
        template: asString(record.template).trim(),
        skills: Array.isArray(record.skills) ? record.skills.filter((item) => typeof item === 'string' && item.trim() !== '') : [],
        git: record.git !== false,
      }
    }

    /**
     * 必填项校验（只判有没有填，格式交给引擎）。
     * @param {unknown} form
     * @param {string} configuredParent profile 里配置的父目录（空串 = 没配）
     * @returns {{ field: string, message: string }[]}
     */
    function formIssuesOf(form, configuredParent) {
      const value = normalizeCreateForm(form)
      const hasConfiguredParent = asString(configuredParent).trim() !== ''
      const issues = []
      if (value.id === '') {
        issues.push({ field: 'id', message: '请填写项目名称（目录名 = 包名 = 插件 id，规则由引擎校验）。' })
      }
      if (value.displayName === '') {
        issues.push({ field: 'displayName', message: '请填写显示名称（卡片与 manifest 展示用）。' })
      }
      if (value.parent === '' && !hasConfiguredParent) {
        issues.push({ field: 'parent', message: '请填写目标父目录（绝对路径），或在 profile 里配置 config.projectParent。' })
      }
      return issues
    }

    /** 表单 → plan 入参（parent 未填时不传，交给 host 用配置值）。 */
    function planInputOf(form, configuredParent) {
      const value = normalizeCreateForm(form)
      const hasConfiguredParent = asString(configuredParent).trim() !== ''
      const input = { id: value.id, displayName: value.displayName, git: value.git }
      if (value.parent !== '' && (!hasConfiguredParent || value.parent !== asString(configuredParent))) {
        input.parent = value.parent
      }
      // 模板由面板下拉给；空串表示用引擎默认模板（dsh-plugin），不传字段。
      if (value.template !== '') input.template = value.template
      if (value.skills.length > 0) input.skills = value.skills
      return input
    }

    /** 表单 + 已确认的计划 → apply 入参（带摘要与 createdAt，INV-5 的确认同一份计划）。 */
    function applyInputOf(form, plan, configuredParent) {
      const input = planInputOf(form, configuredParent)
      input.planDigest = plan !== null && plan !== undefined ? asString(plan.digest) : ''
      input.createdAt = plan !== null && plan !== undefined ? asString(plan.createdAt) : ''
      return input
    }

    // ==== src/client/capabilities/projects/model/adopt-form.js ====
    /**
     * dsh-vibe-studio — client Model：纳管表单（R-10）
     *
     * 纳管 = 把「已存在但没有 manifest」的目录接进来：补齐缺失文件、写 manifest，零覆盖。
     * 这里只做两件事：表单必填判定（只判有没有填）、把表单整理成 host 的 apply 入参；
     * `GET /project?path=` 的只读详情归一化在 model/project-detail.js（详情页与纳管预览共用）。
     *
     * **不校验路径形态、不判断目录里有什么**：目录是否存在、是不是目录、目录名能否当 id、
     * 模板是否可用、哪些文件要补，全部由 host 引擎判定（INV-1）；面板只展示结论。
     */

    /** 纳管表单初始值（path 可由候选列表点选，也可手填绝对路径）。 */
    function emptyAdoptForm() {
      return { path: '', displayName: '', template: '', skills: [], mergeManifest: false }
    }

    function normalizeAdoptForm(raw) {
      const record = asRecord(raw) ?? {}
      return {
        path: asString(record.path).trim(),
        displayName: asString(record.displayName).trim(),
        template: asString(record.template).trim(),
        skills: Array.isArray(record.skills) ? record.skills.filter((item) => typeof item === 'string' && item.trim() !== '') : [],
        mergeManifest: record.mergeManifest === true,
      }
    }

    /**
     * 必填项校验（只判有没有填；路径是否合法 / 目录是否存在交给引擎）。
     * @param {unknown} form
     * @returns {{ field: string, message: string }[]}
     */
    function adoptIssuesOf(form) {
      const value = normalizeAdoptForm(form)
      if (value.path === '') {
        return [{ field: 'path', message: '请从候选列表选择目录，或填写目标目录的绝对路径。' }]
      }
      return []
    }

    /**
     * 覆盖白名单归一化（R-31）：只要非空字符串 rel，去重；非数组 / 空数组合法地表示「不覆盖」。
     * @param {unknown} value
     * @returns {string[]}
     */
    function normalizeOverwriteList(value) {
      const out = []
      for (const item of Array.isArray(value) ? value : []) {
        if (typeof item !== 'string') continue
        const rel = item.trim()
        if (rel === '' || out.includes(rel)) continue
        out.push(rel)
      }
      return out
    }

    /**
     * 表单 + 已确认的差异计划 → apply 入参（带同一份摘要与 createdAt，INV-5）。
     * 显示名称只在「目标目录没有 manifest」时有意义（host 用它写新 manifest）；
     * 已纳管的目录以 manifest 为准，host 会忽略它。
     * `overwrite`（R-31）是用户在预览里勾选的冲突 rel 白名单；为空时不带这个字段（默认零覆盖）。
     * @param {unknown} form
     * @param {{ digest?: string, createdAt?: string } | null} plan
     * @param {unknown} [overwrite]
     */
    function adoptApplyInputOf(form, plan, overwrite) {
      const value = normalizeAdoptForm(form)
      const input = { path: value.path }
      if (value.displayName !== '') input.displayName = value.displayName
      // 目标目录已有 manifest 时 host 以 manifest 的模板为准；这里只在用户显式选择时传。
      if (value.template !== '') input.template = value.template
      if (value.skills.length > 0) input.skills = value.skills
      if (value.mergeManifest === true) input.mergeManifest = true
      const overwriteList = normalizeOverwriteList(overwrite)
      if (overwriteList.length > 0) input.overwrite = overwriteList
      input.planDigest = plan !== null && plan !== undefined ? asString(plan.digest) : ''
      input.createdAt = plan !== null && plan !== undefined ? asString(plan.createdAt) : ''
      return input
    }

    // ==== src/client/capabilities/projects/model/mcp.js ====
    /**
     * dsh-vibe-studio — client Model：项目 MCP 分配（R-34 / 提案 0034）
     *
     * 只做「归一化 + 请求形状 + 展示口径」：
     *  - 读：`GET /projects/item` 的增量字段 `mcp`（host 只读读面，不新增路由）；
     *  - 写：`POST /projects/operations/mcp`（`{ path, enabled }`；`enabled: null` = 恢复不限制）。
     * 不判断宿主 MCP 行怎么配（那是 profile 的事），也不重算 host 的白名单校验（INV-1）。
     */

    /** 单个全局 MCP server 的展示归一化（缺 serverName 的坏条目跳过）。 */
    function normalizeMcpServer(raw) {
      const record = asRecord(raw)
      if (record === undefined) return null
      const serverName = asString(record.serverName).trim()
      if (serverName === '') return null
      return {
        serverName,
        transport: asString(record.transport) === 'streamable-http' ? 'streamable-http' : 'stdio',
        target: asString(record.target),
      }
    }

    /**
     * 归一化 host 的 `mcp` 字段。
     * 旧 host 没有该字段 → null（视图按「不可用」降级，不猜语义）；`enabled` 坏形状 → null（按不限制）。
     */
    function normalizeProjectMcp(raw) {
      const record = asRecord(raw)
      if (record === undefined) return null
      const servers = []
      for (const item of Array.isArray(record.servers) ? record.servers : []) {
        const server = normalizeMcpServer(item)
        if (server !== null) servers.push(server)
      }
      let enabled = null
      if (Array.isArray(record.enabled)) {
        enabled = []
        for (const item of record.enabled) {
          const name = asString(item).trim()
          if (name === '' || enabled.includes(name)) continue
          enabled.push(name)
        }
      } else if (record.enabled !== null && record.enabled !== undefined) {
        // 既不是数组也不是 null：按「不限制」展示（host 坏形状不锁死用户会话）。
        enabled = null
      }
      const stale = []
      for (const item of Array.isArray(record.stale) ? record.stale : []) {
        const name = asString(item).trim()
        if (name !== '' && !stale.includes(name)) stale.push(name)
      }
      return {
        servers,
        enabled,
        stale,
        updatedAt: asString(record.updatedAt),
        error: asString(record.error),
      }
    }

    /** 区块状态 → 文案 / tone（视图与探针共用同一口径）。 */
    function mcpStateOf(mcp) {
      if (mcp === null || mcp === undefined) return { id: 'unavailable', label: '不可用', tone: 'muted' }
      if (mcp.error !== '' && mcp.servers.length === 0) return { id: 'unreadable', label: '读取失败', tone: 'warn' }
      if (mcp.enabled === null) return { id: 'unrestricted', label: '不限制', tone: 'muted' }
      if (mcp.enabled.length === 0) return { id: 'blocked', label: '全部屏蔽', tone: 'warn' }
      return { id: 'assigned', label: '已分配 ' + String(mcp.enabled.length) + ' 个', tone: 'ok' }
    }

    /** 草稿初值：未配置 = 全部 server（开始分配时全选）；已配置 = 白名单副本。 */
    function mcpDraftOf(mcp) {
      if (mcp === null || mcp === undefined) return []
      if (mcp.enabled === null) return mcp.servers.map((server) => server.serverName)
      // 已不存在的 server 不进草稿：保存时 host 会按「未知 serverName」拒绝（stale 只在界面上提示）。
      const stale = new Set(mcp.stale)
      return mcp.enabled.filter((name) => !stale.has(name))
    }

    /** server 行的一句话：name · transport · 目标（目标缺省不显示）。 */
    function mcpServerLineOf(server) {
      if (server === null || server === undefined) return ''
      const parts = [server.serverName, server.transport]
      if (server.target !== '') parts.push(server.target)
      return parts.join(' · ')
    }

    /** 保存请求体：enabled 只发字符串数组或 null（与 host 的 `normalizeEnabledInput` 同口径）。 */
    function mcpPayloadOf(path, enabled) {
      const target = asString(path).trim()
      if (target === '') throw apiErrorOf('缺少项目路径，无法保存 MCP 分配。', 'INVALID_INPUT')
      if (enabled === null) return { path: target, enabled: null }
      const list = []
      for (const item of Array.isArray(enabled) ? enabled : []) {
        const name = asString(item).trim()
        if (name !== '' && !list.includes(name)) list.push(name)
      }
      return { path: target, enabled: list }
    }

    /** 保存项目 MCP 分配（只有用户点击保存才会走到这里，INV-5）。 */
    async function saveProjectMcp(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const payload = mcpPayloadOf(settings.path, settings.enabled)
      const value = await requestEnvelope(PROJECTS_PATHS.mcp, {
        method: 'POST',
        body: payload,
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '保存项目 MCP 分配失败。',
      })
      const mcp = normalizeProjectMcp(value)
      if (mcp === null) throw apiErrorOf('宿主没有返回 MCP 分配结果；请重试。', 'INVALID_RESPONSE')
      return mcp
    }

    // ==== src/client/capabilities/projects/model/project-detail.js ====
    /**
     * dsh-vibe-studio — client Model：项目详情（只读，R-12）
     *
     * 详情页的数据来自 host 既有的只读路由 `GET /project?path=`（与纳管预览同一条，D2 / D16 风格）：
     * 目录归属（managed）+ manifest + adopt 差异计划 + warning。**路由集合仍 5 条**，不新增端点。
     *
     * v0.19.0（R-28）起同一份详情还带项目工作台用的 `status` / `todos`（host 只读读面的增量字段）；
     * v0.23.0（R-29）起再带 `modules` / `modulesError`；v0.26.0（R-34）起再带 `mcp`（项目 MCP 分配）。
     * **白名单纪律**：本函数挑字段，新增的读面字段必须在这里挑出来，否则视图永远拿不到
     * （v0.23.3 修的正是漏挑 `modules` 导致工作台一直显示「功能图（未登记）」）。
     * 这里只做「归一化 + 展示口径」：manifest 是否可读、模板 / 技能 / git 字段怎么展示；
     * **不判断目录里有什么、哪些文件要补**——那是 host 引擎的结论（INV-1），面板只展示。
     */

    /** manifest 里的字符串数组（坏条目跳过）。 */
    function detailStringsOf(value) {
      return Array.isArray(value) ? value.filter((item) => typeof item === 'string' && item.trim() !== '') : []
    }

    /**
     * 详情页状态：以 manifest 是否可读为准（与主页卡片同一判定口径：host 说 managed 才算被管理，INV-10）。
     * 未知 / 空详情不猜语义，回落「未知」。
     */
    function detailStateOf(detail) {
      if (detail === null || detail === undefined) return { label: '未知', tone: 'muted' }
      // manifest 坏了时 host 的 managed 也是 false，这里先判「有错误」再判「未纳管」，与主页卡片的「需修复」同口径。
      if (asString(detail.manifestError) !== '') return { label: '需修复', tone: 'warn' }
      if (detail.managed !== true) return { label: '未纳管', tone: 'muted' }
      return { label: '就绪', tone: 'ok' }
    }

    /** manifest → 详情页展示字段（缺字段给安全默认值，不猜业务语义）。 */
    function normalizeDetailManifest(raw) {
      const record = asRecord(raw)
      if (record === undefined) return null
      const git = asRecord(record.git) ?? {}
      return {
        schema: typeof record.schema === 'number' ? record.schema : 0,
        id: asString(record.id),
        displayName: asString(record.displayName),
        template: asString(record.template),
        skills: detailStringsOf(record.skills),
        git: { enabled: git.enabled !== false, hooks: detailStringsOf(git.hooks) },
        createdAt: asString(record.createdAt),
      }
    }

    /** 技能状态枚举（host 判定；坏值按 unverified，不猜成「已同步」）。 */
    const SKILL_STATUS_VALUES = ['missing', 'synced', 'outdated', 'modified', 'foreign', 'unverified', 'custom']

    /** 单个技能条目归一化（0090 / R-91：版本 + 状态 + 摘要）。 */
    function normalizeSkillStateEntry(raw) {
      const record = asRecord(raw)
      if (record === undefined) return null
      const id = asString(record.id).trim()
      if (id === '') return null
      const status = asString(record.status)
      return {
        id,
        name: asString(record.name).trim() || id,
        description: asString(record.description),
        version: asString(record.version),
        baseVersion: asString(record.baseVersion),
        status: SKILL_STATUS_VALUES.includes(status) ? status : 'unverified',
        digest: asString(record.digest),
        installed: record.installed === true,
      }
    }

    /**
     * 技能副本状态（0090 / R-91）：host 的 `skillsState` 是「基础库 ∪ 项目副本 + 版本状态 + 旧口径遗留」。
     * 缺字段 / 坏形状给 null（未知）——**不拿 manifest.skills 反推安装状态**：
     * 声明是创建时的记录，副本才是发放事实；视图只按 host 的结论决定提示与动作。
     */
    function normalizeSkillsState(raw) {
      const record = asRecord(raw)
      if (record === undefined) return null
      const entries = []
      for (const item of Array.isArray(record.entries) ? record.entries : []) {
        const entry = normalizeSkillStateEntry(item)
        if (entry !== null) entries.push(entry)
      }
      const legacy = asRecord(record.legacy)
      return {
        dir: asString(record.dir),
        mode: 'copy',
        installed: detailStringsOf(record.installed),
        entries,
        defaults: detailStringsOf(record.defaults),
        legacy: {
          links: legacy === undefined ? [] : detailStringsOf(legacy.links),
          copies: legacy === undefined ? [] : detailStringsOf(legacy.copies),
        },
        error: asString(record.error),
      }
    }

    /**
     * 归一化 `GET /project?path=` 的详情：目录归属（是否已被管理）+ manifest + 差异计划 + 警告。
     * plan 为 null 表示 host 无法生成补齐计划（例如目录在扫描目录之外 / 模板缺失）。
     */
    function normalizeProjectDetail(payload) {
      const record = asRecord(payload)
      if (record === undefined) return null
      return {
        path: asString(record.path),
        dirName: asString(record.dirName),
        managed: record.managed === true,
        manifestError: asString(record.manifestError),
        manifest: normalizeDetailManifest(record.manifest),
        plan: normalizePlan(record.plan),
        warning: asString(record.warning),
        // 项目工作台（R-28）：状态库与待办是 host 读面的增量字段（不新增路由）。
        status: normalizeProjectStatus(record.status),
        statusError: asString(record.statusError),
        todos: normalizeProjectTodos(record.todos),
        todosError: asString(record.todosError),
        // 功能台账（R-29）：同样是增量字段；**必须在这里挑出来**，否则视图永远拿不到（v0.23.3 修）。
        modules: normalizeProjectModules(record.modules),
        modulesError: asString(record.modulesError),
        // 技能副本状态（v0.23.7）：同样是白名单字段——漏挑会让工作台退回「按 manifest 声明猜安装」的旧口径。
        skillsState: normalizeSkillsState(record.skillsState),
        // 项目 MCP 分配（R-34）：同样是增量字段；**必须在这里挑出来**，否则设置页的「MCP」区块永远显示不可用。
        mcp: normalizeProjectMcp(record.mcp),
      }
    }

    /** 读目标目录详情与差异计划（只读；INV-5）。 */
    async function fetchProjectDetail(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const path = asString(settings.path).trim()
      if (path === '') throw apiErrorOf('缺少目标目录路径，无法生成差异计划。', 'INVALID_INPUT')
      // 预览必须带上「模板 / 技能 / 是否合并 manifest / 显示名称」，否则预览与执行会算出不同摘要（PLAN_STALE）。
      // displayName 是 R-30 补上的：apply 一直带它，预览此前漏传 → 目标目录没有 manifest 时填了显示名称必过期。
      const query = ['path=' + encodeURIComponent(path)]
      const template = asString(settings.template).trim()
      if (template !== '') query.push('template=' + encodeURIComponent(template))
      const skills = Array.isArray(settings.skills) ? settings.skills.filter((item) => typeof item === 'string' && item !== '') : []
      if (skills.length > 0) query.push('skills=' + encodeURIComponent(skills.join(',')))
      if (settings.mergeManifest === true) query.push('mergeManifest=1')
      const displayName = asString(settings.displayName).trim()
      if (displayName !== '') query.push('displayName=' + encodeURIComponent(displayName))
      const value = await requestEnvelope(PROJECTS_PATHS.item + '?' + query.join('&'), {
        method: 'GET',
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '读取项目详情失败。',
      })
      const detail = normalizeProjectDetail(value)
      if (detail === null) throw apiErrorOf('host 没有返回项目详情；请重试。', 'INVALID_RESPONSE')
      return detail
    }

    /** manifest 的 git 字段 → 一句话（只翻译，不判断状态：是否要 init / 写 hook 由 host 计划给）。 */
    function manifestGitTextOf(manifest) {
      if (manifest === null || manifest === undefined) return ''
      if (manifest.git.enabled !== true) return '未启用（不 init、不写 hook）'
      const hooks = Array.isArray(manifest.git.hooks) ? manifest.git.hooks : []
      return hooks.length === 0 ? '启用（未声明 hook）' : '启用（hooks: ' + hooks.join(' / ') + '）'
    }

    /** 模板 id → 展示文案（label 来自 GET /projects 的只读 templates；未知 id 原样显示）。 */
    function templateTextOf(templates, id) {
      const templateId = asString(id)
      const list = Array.isArray(templates) ? templates : []
      const found = list.find((item) => item !== null && typeof item === 'object' && item.id === templateId)
      if (templateId === '') return '未知'
      return found === undefined ? templateId : asString(found.label) + '（' + templateId + '）'
    }

    // ==== src/client/capabilities/projects/model/skill-state.js ====
    /**
     * dsh-vibe-studio — client Model：技能副本状态文案 / 动作（0090 / R-91）
     *
     * 只做「状态 → 徽章 / 版本说明 / 可用动作」的映射；状态本身由 host 判定（INV-1），
     * 视图与探针共用这一份口径，不在渲染里再写一遍 switch。
     */

    /** 状态 → 徽章文案与 tone。 */
    function skillStatusMetaOf(status) {
      switch (status) {
        case 'synced': return { label: '已同步', tone: 'ok' }
        case 'outdated': return { label: '可更新', tone: 'warn' }
        case 'modified': return { label: '已定制', tone: 'ok' }
        case 'foreign': return { label: '外来副本', tone: 'warn' }
        case 'unverified': return { label: '版本未确认', tone: 'warn' }
        case 'custom': return { label: '项目自有', tone: 'muted' }
        default: return { label: '未安装', tone: 'muted' }
      }
    }

    /** 版本说明：副本版本（基础库版本不同时并列展示）。 */
    function skillVersionTextOf(entry) {
      const version = asString(entry !== null && typeof entry === 'object' ? entry.version : '')
      const base = asString(entry !== null && typeof entry === 'object' ? entry.baseVersion : '')
      if (version === '') return base === '' ? '—' : '未安装（基础库 ' + base + '）'
      return base === '' || version === base ? version : version + '（基础库 ' + base + '）'
    }

    /** 一条技能可用的动作；confirm = 二次确认（覆盖 / 删除）。 */
    function skillActionsOf(entry) {
      const status = asString(entry !== null && typeof entry === 'object' ? entry.status : '')
      const actions = []
      if (status === 'missing') actions.push({ action: 'install', label: '安装', tone: 'primary' })
      if (status === 'outdated') actions.push({ action: 'update', label: '更新', tone: 'primary' })
      if (status === 'modified' || status === 'foreign' || status === 'unverified') {
        actions.push({ action: 'reset', label: '重置为插件版本', tone: 'secondary', confirm: true })
      }
      if (status === 'synced' || status === 'outdated' || status === 'foreign' || status === 'unverified') {
        actions.push({ action: 'mark', label: '标记为定制', tone: 'secondary' })
      }
      if (status !== 'missing') actions.push({ action: 'delete', label: '删除', tone: 'secondary', confirm: true })
      return actions
    }

    /** 动作 → 成功提示（视图只用一份文案）。 */
    function skillActionNoticeOf(action, id) {
      const name = asString(id)
      if (action === 'install') return '已安装 ' + name + '：副本已写入 .agents/skills，后续会话可见。'
      if (action === 'install-defaults') return '已补齐模板默认技能：新会话按副本加载。'
      if (action === 'update') return '已更新 ' + name + ' 到基础库当前版本。'
      if (action === 'reset') return '已重置 ' + name + '：项目定制被基础库版本覆盖。'
      if (action === 'mark') return '已标记 ' + name + ' 为本项目定制：后续「更新」不会覆盖它。'
      if (action === 'delete') return '已删除 ' + name + ' 的副本：之后会话不再加载该技能。'
      return '技能状态已刷新。'
    }

    // ==== src/client/capabilities/projects/model/skill-sync.js ====
    /**
     * dsh-vibe-studio — client Model：技能副本写动作（0090 / R-91）
     *
     * 只发一条请求：`POST /projects/operations/skills`（`{ path, action, id?, digest? }`），
     * 返回 host 刷新后的整份技能状态（与 `GET /projects/item` 的 `skillsState` 同形状）。
     * 具体能做什么、怎么校验都在 host operation 层（INV-1 / INV-7）。
     */

    /** @param {{ path?: string, action?: string, id?: string, digest?: string, fetchImpl?: Function, signal?: AbortSignal }} [options] */
    async function syncProjectSkill(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const path = asString(settings.path).trim()
      const action = asString(settings.action).trim()
      if (path === '') throw apiErrorOf('缺少项目路径，无法操作技能。', 'INVALID_INPUT')
      if (action === '') throw apiErrorOf('缺少技能动作。', 'INVALID_INPUT')
      const payload = { path, action }
      const id = asString(settings.id).trim()
      if (id !== '') payload.id = id
      const digest = asString(settings.digest).trim()
      if (digest !== '') payload.digest = digest
      const value = await requestEnvelope(PROJECTS_PATHS.skills, {
        method: 'POST',
        body: payload,
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '技能操作失败。',
      })
      const state = normalizeSkillsState(value)
      if (state === null) throw apiErrorOf('宿主没有返回技能状态；请刷新后重试。', 'INVALID_RESPONSE')
      return state
    }

    // ==== src/client/capabilities/projects/model/project-status.js ====
    /**
     * dsh-vibe-studio — client Model：项目工作台的状态库与待办（R-28）
     *
     * 数据来自 host 的只读 `GET /projects/item`（status / statusError / todos / todosError）；
     * 这里只做**展示口径**：健康度徽标、相对时间、新鲜度提示、待办文案。
     * 待办口径（哪些算待办、排序）由 host `model/todos.js` 一处算好，本文件**不重算**（INV-1）。
     * v0.28.0（R-36）：待办条目带 `revision`（写入用）；行内编辑只做标题 / 正文的草稿与补丁
     * （只判「有没有填 / 有没有改」，长度与枚举仍由 host 判定）。
     */

    /** 健康度 -> 徽标文案与色调（未知值不猜语义）。 */
    const STATUS_HEALTH_META = {
      ok: { label: '正常', tone: 'ok' },
      attention: { label: '需关注', tone: 'warn' },
      blocked: { label: '受阻', tone: 'warn' },
      unknown: { label: '未知', tone: 'muted' },
    }

    /** 超过这个天数没更新就提示「可能过期」。 */
    const STATUS_STALE_DAYS = 14

    function statusHealthMeta(health) {
      const meta = STATUS_HEALTH_META[asString(health)]
      return meta === undefined ? STATUS_HEALTH_META.unknown : meta
    }

    /** 中文条目：字符串 trim + 截断（host 已截断，这里防御二手数据）。 */
    function statusLineOf(value, max) {
      const text = asString(value)
      if (text.trim() === '') return ''
      const trimmed = text.trim()
      return trimmed.length > max ? trimmed.slice(0, max) : trimmed
    }

    /** 状态库归一化（host 已校验；缺字段给安全默认值，不猜业务语义）。 */
    function normalizeProjectStatus(payload) {
      const record = asRecord(payload)
      if (record === undefined) return null
      const revision = typeof record.revision === 'number' && record.revision > 0 ? Math.floor(record.revision) : 0
      const next = []
      for (const item of Array.isArray(record.next) ? record.next : []) {
        const text = statusLineOf(item, 200)
        if (text !== '') next.push(text)
      }
      const risks = []
      for (const item of Array.isArray(record.risks) ? record.risks : []) {
        const entry = asRecord(item)
        if (entry === undefined) continue
        const text = statusLineOf(entry.text, 200)
        if (text === '') continue
        const level = asString(entry.level)
        risks.push({ text, level: level === 'low' || level === 'high' ? level : 'medium' })
      }
      const decisions = []
      for (const item of Array.isArray(record.decisions) ? record.decisions : []) {
        const entry = asRecord(item)
        if (entry === undefined) continue
        const text = statusLineOf(entry.text, 200)
        if (text === '') continue
        decisions.push({
          id: asString(entry.id),
          text,
          status: asString(entry.status) === 'decided' ? 'decided' : 'open',
        })
      }
      const health = asString(record.health)
      return {
        schema: typeof record.schema === 'number' ? record.schema : 0,
        revision,
        updatedAt: asString(record.updatedAt),
        stage: statusLineOf(record.stage, 60),
        health,
        healthLabel: statusHealthMeta(health).label,
        healthTone: statusHealthMeta(health).tone,
        summary: statusLineOf(record.summary, 400),
        focus: statusLineOf(record.focus, 200),
        next,
        risks,
        decisions,
      }
    }

    /**
     * 更新时间的相对文案（纯函数；nowMs 由调用方注入，探针可断言固定值）。
     * 解析失败给空串（工作台整块降级，不显示错的值）。
     */
    function statusUpdatedText(updatedAt, nowMs) {
      const at = Date.parse(asString(updatedAt))
      if (Number.isNaN(at)) return ''
      const now = typeof nowMs === 'number' && Number.isFinite(nowMs) ? nowMs : Date.now()
      const diff = now - at
      if (diff < 60 * 1000) return '刚刚'
      const minutes = Math.floor(diff / 60000)
      if (minutes < 60) return String(minutes) + ' 分钟前'
      const hours = Math.floor(minutes / 60)
      if (hours < 24) return String(hours) + ' 小时前'
      return String(Math.floor(hours / 24)) + ' 天前'
    }

    /**
     * 新鲜度提示（只做提示、不做真假判断）：
     *  - 早于项目创建时间 -> 多半没跟着项目演进；
     *  - 超过 STATUS_STALE_DAYS 天没更新 -> 可能过期。
     */
    function statusStaleOf(status, manifest, nowMs) {
      if (status === null || status === undefined) return false
      const at = Date.parse(asString(status.updatedAt))
      if (Number.isNaN(at)) return false
      const created = manifest !== null && manifest !== undefined ? Date.parse(asString(manifest.createdAt)) : NaN
      if (!Number.isNaN(created) && at < created) return true
      const now = typeof nowMs === 'number' && Number.isFinite(nowMs) ? nowMs : Date.now()
      return now - at > STATUS_STALE_DAYS * 24 * 60 * 60 * 1000
    }

    /** 待办条目 -> 徽标 / 色调 / 去处提示（kind 与 statusGroup 都由 host 判定；v0.27.0 起只有任务）。 */
    function todoMetaOf(item) {
      const kind = item !== null && typeof item === 'object' ? asString(item.kind) : ''
      if (kind === 'task') {
        const group = asString(item.statusGroup)
        if (group === 'backlog') return { label: '待办', tone: 'muted', hint: '在「任务」面板继续编辑或派单' }
        return group === 'review'
          ? { label: '待复核', tone: 'warn', hint: '在「任务」面板验收' }
          : { label: '就绪', tone: 'ok', hint: '在「任务」面板派单' }
      }
      return { label: '待办', tone: 'muted', hint: '' }
    }

    /** 待办条目 -> 一句话（只有任务：用标题）。 */
    function todoTextOf(item) {
      if (item === null || item === undefined || typeof item !== 'object') return ''
      if (asString(item.kind) !== 'task') return ''
      return asString(item.title)
    }

    /**
     * 待办归一化（host 已排序；本文件只过滤坏条目、不重排）。
     * v0.27.0（R-35）：待办 = 任务库投影，只认 `kind: 'task'`；决策 / 差异不再进清单
     * （旧 host 多给的 decision / diff 条目在这里丢掉，面板不出现「待决策」行）。
     */
    function normalizeProjectTodos(payload) {
      const empty = { items: [], counts: { todo: 0, review: 0, ready: 0 }, hidden: 0 }
      const record = asRecord(payload)
      if (record === undefined) return empty
      const items = []
      for (const raw of Array.isArray(record.items) ? record.items : []) {
        const entry = asRecord(raw)
        if (entry === undefined) continue
        if (asString(entry.kind) !== 'task') continue
        items.push({
          id: asString(entry.id),
          kind: 'task',
          taskId: asString(entry.taskId),
          title: asString(entry.title),
          statusGroup: asString(entry.statusGroup),
          // v0.28.0（R-36）：写入要带 revision；旧 host 没这个字段 → 0（视图据此禁用动作）。
          revision: typeof entry.revision === 'number' && Number.isFinite(entry.revision) && entry.revision > 0
            ? Math.floor(entry.revision)
            : 0,
        })
      }
      const counts = asRecord(record.counts) ?? {}
      const countOf = (key) => (typeof counts[key] === 'number' && counts[key] > 0 ? Math.floor(counts[key]) : 0)
      return {
        items,
        counts: {
          todo: countOf('todo'),
          review: countOf('review'),
          ready: countOf('ready'),
        },
        // v0.25.0（R-33）：backlog 超过上限时 host 只画前 N 条，hidden 是没画的条数（视图提示去任务面板）。
        hidden: typeof record.hidden === 'number' && record.hidden > 0 ? Math.floor(record.hidden) : 0,
      }
    }

    /**
     * 行内编辑草稿（v0.28.0 / R-36）：工作台只改标题 + 正文，其余字段仍去任务面板。
     * @param {any} task 单条任务（`fetchTaskItem` 的返回值）
     */
    function todoDraftOf(task) {
      const record = task !== null && typeof task === 'object' ? task : {}
      return { title: asString(record.title), body: asString(record.body) }
    }

    /** 行内编辑必填提示（只判标题；长度等仍由 host 判定，INV-1）。 */
    function todoFormIssues(draft) {
      const issues = []
      if (asString(draft !== null && typeof draft === 'object' ? draft.title : '').trim() === '') {
        issues.push({ field: 'title', message: '请填写任务标题。' })
      }
      return issues
    }

    /** 行内编辑补丁：只带发生变化的字段；无变化返回 null（不发空请求）。 */
    function todoPatchOf(draft, task) {
      const record = task !== null && typeof task === 'object' ? task : {}
      const patch = {}
      const title = asString(draft !== null && typeof draft === 'object' ? draft.title : '').trim()
      if (title !== asString(record.title)) patch.title = title
      const body = asString(draft !== null && typeof draft === 'object' ? draft.body : '')
      if (body !== asString(record.body)) patch.body = body
      return Object.keys(patch).length === 0 ? null : patch
    }

    /** 这一行要不要给「转就绪」动作：就绪不用再转（同组 move 会因旧 revision 变成 409 噪音）。 */
    function todoCanMoveReady(item) {
      const group = item !== null && typeof item === 'object' ? asString(item.statusGroup) : ''
      return group === 'backlog' || group === 'review'
    }

    /**
     * project-status 技能副本状态：'installed' / 'missing' / 'unknown'。
     *
     * 只看 host 扫描的项目技能落点（detail.skillsState.installed），**不再拿 manifest.skills 声明反推安装**：
     * 副本可以由纳管子页复制，也可能被手工补齐（v0.23.7 按用户反馈修正——旧口径对
     * 「manifest 未声明、但项目里已有副本」的项目会误报「还没有 project-status 技能」）。
     * 落点扫描缺失 / 失败 / 项目未纳管时返回 'unknown'：视图不显示「未安装」结论（不猜，INV-1 / INV-3）。
     * @param {ReturnType<typeof normalizeProjectDetail> | null} detail
     */
    function statusSkillStateOf(detail) {
      if (detail === null || detail === undefined) return 'unknown'
      if (detail.manifest === null || detail.manifest === undefined) return 'unknown'
      const state = detail.skillsState
      if (state === null || state === undefined) return 'unknown'
      if (asString(state.error) !== '') return 'unknown'
      const installed = Array.isArray(state.installed) ? state.installed : []
      return installed.includes(STATUS_SKILL_ID) ? 'installed' : 'missing'
    }

    // ==== src/client/capabilities/projects/model/project-modules.js ====
    /**
     * dsh-vibe-studio — client Model：项目功能台账的展示口径（R-29 / v0.23.0）
     *
     * 数据来自 host 的只读读面（`GET /projects/item` 的增量字段 `modules` / `modulesError`），
     * host 已经把形状校验与截断做完了（INV-1：判定只有一处）。本文件**只做展示口径**：
     * 分栏 / 分组 / 排序、统计与覆盖率文案、新鲜度提示、依赖计数。
     *
     * 纪律：不碰 React、不发请求、不 import 上层（structure.md §3）；坏数据一律降级成空态，不抛错。
     */

    /** 分栏顺序：先 host 后 client（与 AGENTS §0 的地图一致），没写 side 的归「其它」放最后。 */
    const MODULES_SIDE_ORDER = ['host', 'client', 'shared', 'other']

    const MODULES_SIDE_LABEL = {
      host: 'host 半身',
      client: 'client 半身',
      shared: '共享',
      other: '其它',
    }

    /** 组内排序：入口 / 可调用能力在前，纯呈现最后（与台账 role 的排序语义一致）。 */
    const MODULES_ROLE_ORDER = ['entry', 'service', 'adapter', 'pure', 'ui']

    /** 台账新鲜度上限（天）：与状态库同口径，复用 project-status.js 的常量避免两份魔数漂移。 */
    function modulesStaleDays() {
      return typeof STATUS_STALE_DAYS === 'number' ? STATUS_STALE_DAYS : 14
    }

    /** 非负整数兜底：host 给什么算什么，坏值一律 0。 */
    function modulesCountOf(value) {
      return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0
    }

    /** 字符串数组兜底（坏条目丢弃；不改写内容）。 */
    function modulesStringsOf(value) {
      return Array.isArray(value) ? value.filter((item) => typeof item === 'string' && item.trim() !== '') : []
    }

    /** 单条单元：只挑视图要用到的字段（多来的字段不往视图层带，少了的给安全默认值）。 */
    function normalizeProjectModulesUnit(payload) {
      const record = asRecord(payload)
      if (record === undefined) return null
      const id = asString(record.id)
      if (id === '') return null
      return {
        id,
        whenToUse: asString(record.whenToUse),
        capability: asString(record.capability),
        kind: asString(record.kind),
        role: asString(record.role),
        level: asString(record.level) === 'stub' ? 'stub' : 'full',
        side: asString(record.side),
        entry: asString(record.entry),
        owns: modulesStringsOf(record.owns),
        exports: modulesStringsOf(record.exports),
        dependsOn: modulesStringsOf(record.dependsOn),
        guard: asString(record.guard),
        constraints: modulesStringsOf(record.constraints),
        keywords: modulesStringsOf(record.keywords),
        updatedIn: asString(record.updatedIn),
        detail: asString(record.detail),
      }
    }

    /**
     * 归一化 host 的 `modules` 载荷（白名单 + 类型兜底）。
     *
     * 与状态库同一口径：client Model 只信**字段形状**，语义由 host 判定（INV-1）。
     * 这里必须把视图要用到的字段逐个挑出来——白名单漏一个字段，视图就永远拿不到它
     * （v0.23.3 修的正是这个：归一化时整个 `modules` 被丢掉，工作台一直显示「功能图（未登记）」）。
     * `units` 不是数组 → 当作没登记（null）；是空数组 → 空台账（照实展示 0 个单元）。
     */
    function normalizeProjectModules(payload) {
      const record = asRecord(payload)
      if (record === undefined) return null
      if (!Array.isArray(record.units)) return null
      const units = []
      for (const item of record.units) {
        const unit = normalizeProjectModulesUnit(item)
        if (unit !== null) units.push(unit)
      }
      const stats = asRecord(record.stats) ?? {}
      const coverage = asRecord(record.coverage)
      const uncovered = coverage === undefined ? [] : modulesStringsOf(coverage.uncovered)
      return {
        schema: modulesCountOf(record.schema),
        revision: modulesCountOf(record.revision),
        updatedAt: asString(record.updatedAt),
        units,
        stats: {
          units: modulesCountOf(stats.units) || units.length,
          full: modulesCountOf(stats.full) || units.filter((unit) => unit.level === 'full').length,
          stub: modulesCountOf(stats.stub) || units.filter((unit) => unit.level === 'stub').length,
          edges: modulesCountOf(stats.edges),
        },
        coverage: coverage === undefined ? null : {
          scanned: modulesCountOf(coverage.scanned),
          covered: modulesCountOf(coverage.covered),
          uncovered,
          uncoveredTotal: modulesCountOf(coverage.uncoveredTotal) || uncovered.length,
          truncated: coverage.truncated === true,
          skippedLinks: modulesCountOf(coverage.skippedLinks),
        },
        warnings: modulesStringsOf(record.warnings),
      }
    }

    /** 从 detail 里取 modules（缺字段 / 非对象一律 null，视图按空态处理）。 */
    function modulesOfDetail(detail) {
      if (detail === null || detail === undefined || typeof detail !== 'object') return null
      const modules = detail.modules
      if (modules === null || modules === undefined || typeof modules !== 'object') return null
      return Array.isArray(modules.units) ? modules : null
    }

    /** 从 detail 里取 modulesError（恒为字符串，缺省空串）。 */
    function modulesErrorOfDetail(detail) {
      if (detail === null || detail === undefined || typeof detail !== 'object') return ''
      return asString(detail.modulesError)
    }

    /** 每条单元被几条别的单元依赖（图上「被依赖 N」）。 */
    function modulesDependentsOf(modules) {
      const counts = {}
      const units = modules === null || modules === undefined || !Array.isArray(modules.units) ? [] : modules.units
      for (const unit of units) {
        const deps = Array.isArray(unit.dependsOn) ? unit.dependsOn : []
        for (const dep of deps) {
          const id = asString(dep)
          if (id === '') continue
          counts[id] = (typeof counts[id] === 'number' ? counts[id] : 0) + 1
        }
      }
      return counts
    }

    /**
     * 分组：side（host / client / shared / other）→ capability → 按 role 排序。
     * @returns {Array<{ side: string, label: string, capabilities: Array<{ capability: string, units: Array<object> }> }>}
     */
    function modulesGroupsOf(modules) {
      const units = modules === null || modules === undefined || !Array.isArray(modules.units) ? [] : modules.units
      const bySide = {}
      for (const unit of units) {
        const rawSide = asString(unit.side)
        const side = MODULES_SIDE_ORDER.includes(rawSide) ? rawSide : 'other'
        const capability = asString(unit.capability) !== '' ? asString(unit.capability) : '其它'
        if (bySide[side] === undefined) bySide[side] = {}
        if (bySide[side][capability] === undefined) bySide[side][capability] = []
        bySide[side][capability].push(unit)
      }
      const groups = []
      for (const side of MODULES_SIDE_ORDER) {
        const bucket = bySide[side]
        if (bucket === undefined) continue
        const capabilities = Object.keys(bucket).sort().map((capability) => ({
          capability,
          units: bucket[capability].slice().sort((left, right) => {
            const leftRank = MODULES_ROLE_ORDER.indexOf(asString(left.role))
            const rightRank = MODULES_ROLE_ORDER.indexOf(asString(right.role))
            const leftOrder = leftRank === -1 ? MODULES_ROLE_ORDER.length : leftRank
            const rightOrder = rightRank === -1 ? MODULES_ROLE_ORDER.length : rightRank
            if (leftOrder !== rightOrder) return leftOrder - rightOrder
            return asString(left.id).localeCompare(asString(right.id))
          }),
        }))
        groups.push({ side, label: MODULES_SIDE_LABEL[side], capabilities })
      }
      return groups
    }

    /** 统计条文案：'18 个单元 · 依赖 24 条 · 5 个 stub'。 */
    function modulesStatsTextOf(modules) {
      if (modules === null || modules === undefined) return ''
      const stats = modules.stats !== null && typeof modules.stats === 'object' ? modules.stats : {}
      const count = typeof stats.units === 'number' ? stats.units : 0
      const edges = typeof stats.edges === 'number' ? stats.edges : 0
      const stub = typeof stats.stub === 'number' ? stats.stub : 0
      const parts = [count + ' 个单元', '依赖 ' + edges + ' 条']
      if (stub > 0) parts.push(stub + ' 个 stub')
      return parts.join(' · ')
    }

    /** 覆盖率文案：'覆盖率 78%（42/54 文件）· 未登记 12 个'，超限时补一句。 */
    function modulesCoverageTextOf(coverage) {
      if (coverage === null || coverage === undefined || typeof coverage !== 'object') return ''
      const scanned = typeof coverage.scanned === 'number' ? coverage.scanned : 0
      const covered = typeof coverage.covered === 'number' ? coverage.covered : 0
      const total = typeof coverage.uncoveredTotal === 'number' ? coverage.uncoveredTotal : 0
      if (scanned === 0) return '没扫到代码文件（项目里还没有可统计的代码）'
      const percent = Math.round((covered / scanned) * 100)
      const parts = ['覆盖率 ' + percent + '%（' + covered + '/' + scanned + ' 文件）']
      if (total > 0) parts.push('未登记 ' + total + ' 个')
      if (coverage.truncated === true) parts.push('目录较大，只扫了前 ' + scanned + ' 个代码文件')
      return parts.join(' · ')
    }

    /** 未覆盖文件清单（最多 host 给的 30 条；空数组表示全覆盖或没数据）。 */
    function modulesUncoveredOf(modules) {
      if (modules === null || modules === undefined) return []
      const coverage = modules.coverage
      if (coverage === null || coverage === undefined || !Array.isArray(coverage.uncovered)) return []
      return coverage.uncovered.map((item) => asString(item)).filter((item) => item !== '')
    }

    /**
     * 新鲜度：相对时间 + 是否可能过期（与状态库同口径：超过 N 天，或早于项目创建时间）。
     * @returns {{ stale: boolean, text: string }}
     */
    function modulesFreshnessOf(modules, manifest, nowMs) {
      if (modules === null || modules === undefined) return { stale: false, text: '' }
      const at = Date.parse(asString(modules.updatedAt))
      if (Number.isNaN(at)) return { stale: false, text: '' }
      const now = typeof nowMs === 'number' && Number.isFinite(nowMs) ? nowMs : Date.now()
      const days = Math.floor((now - at) / (24 * 60 * 60 * 1000))
      const relative = days <= 0 ? '今天更新' : '更新于 ' + days + ' 天前'
      const created = manifest !== null && manifest !== undefined ? Date.parse(asString(manifest.createdAt)) : NaN
      const earlierThanProject = !Number.isNaN(created) && at < created
      const stale = earlierThanProject || now - at > modulesStaleDays() * 24 * 60 * 60 * 1000
      return { stale, text: stale ? relative + '（可能过期）' : relative }
    }

    /** 工作台入口按钮 / 摘要用的短文案：'18 个单元 · 覆盖率 78%'；未初始化时给空串。 */
    function modulesSummaryOf(modules) {
      if (modules === null || modules === undefined) return ''
      const stats = modules.stats !== null && typeof modules.stats === 'object' ? modules.stats : {}
      const count = typeof stats.units === 'number' ? stats.units : 0
      const coverage = modules.coverage
      if (coverage === null || coverage === undefined || typeof coverage !== 'object') return count + ' 个单元'
      const scanned = typeof coverage.scanned === 'number' ? coverage.scanned : 0
      if (scanned === 0) return count + ' 个单元'
      const covered = typeof coverage.covered === 'number' ? coverage.covered : 0
      return count + ' 个单元 · 覆盖率 ' + Math.round((covered / scanned) * 100) + '%'
    }

    /** 单元徽标：level（full 不出徽标，只标 stub）+ 角色中文名。 */
    function modulesUnitBadgesOf(unit) {
      const badges = []
      const role = asString(unit === null || unit === undefined ? '' : unit.role)
      const roleLabel = { entry: '入口', service: '能力', adapter: '适配', pure: '纯函数', ui: '界面' }
      if (role !== '' && roleLabel[role] !== undefined) badges.push(roleLabel[role])
      if (asString(unit.level) === 'stub') badges.push('stub')
      return badges
    }

    /** 依赖文案：'依赖 a-module, b-module'（空数组返回空串）。 */
    function modulesDependsTextOf(unit) {
      const deps = unit !== null && unit !== undefined && Array.isArray(unit.dependsOn) ? unit.dependsOn : []
      return deps.map((dep) => asString(dep)).filter((dep) => dep !== '').join('、')
    }

    // ==== src/client/capabilities/projects/model/settings-form.js ====
    /**
     * dsh-vibe-studio — client Model：插件配置卡片（config.projectParent）
     *
     * 配置读写走 DSH 设置服务（`ctx.configForms`）：它按宿主插件 Config schema 给出 volatile
     * 字段的当前值、revision 与写入队列；写盘与重载由宿主设置服务 / 配置编辑器负责
     * （INV-2：client 不直接读写 profile 文件）。本文件只做纯函数：取值、校验、写操作形状、状态归一化。
     */

    /** 配置 form 快照里的当前父目录（未配置 / 快照未就绪时为空串）。 */
    function configParentOf(snapshot) {
      if (snapshot === null || snapshot === undefined || typeof snapshot !== 'object') return ''
      const value = snapshot.value
      if (value === null || typeof value !== 'object' || Array.isArray(value)) return ''
      return asString(value.projectParent).trim()
    }

    /** 配置表单状态：loading（还没读到）/ unavailable（宿主没提供该命名空间）/ ready。 */
    function configStatusOf(snapshot) {
      if (snapshot === null || snapshot === undefined || typeof snapshot !== 'object') return 'loading'
      if (snapshot.status === 'unavailable') return 'unavailable'
      return snapshot.status === 'ready' ? 'ready' : 'loading'
    }

    /**
     * 父目录校验：面板只拦明显错误（空 / 非绝对路径）。
     * 目录是否存在、是否在配置目录之内等规则仍由 host 引擎判定（INV-1）。
     */
    function parentPathIssueOf(input) {
      const value = asString(input).trim()
      if (value === '') return { ok: false, message: '请填写项目父目录的绝对路径。' }
      if (!value.startsWith('/')) return { ok: false, message: '项目父目录必须是绝对路径（以 / 开头）。' }
      return { ok: true, value }
    }

    /** 保存 config.projectParent 的设置写操作（设置服务按字段路径写 profile 配置）。 */
    function saveParentOpsOf(value) {
      return [{ op: 'set', path: [CONFIG_FIELD], value }]
    }

    /** 清除 config.projectParent 的设置写操作（回到未配置状态，不写空串）。 */
    function clearParentOpsOf() {
      return [{ op: 'unset', path: [CONFIG_FIELD] }]
    }

    /** 任务派单 / 工作树配置（R-32）：从同一个 config form 快照读四项。 */
    function worktreeSettingsOf(snapshot) {
      const value = snapshot !== null && snapshot !== undefined && typeof snapshot === 'object' && snapshot.value !== null
        && typeof snapshot.value === 'object' && !Array.isArray(snapshot.value)
        ? snapshot.value
        : {}
      const number = (input, fallback, max) => {
        const parsed = Number(input)
        if (!Number.isInteger(parsed) || parsed < 1) return fallback
        return parsed > max ? max : parsed
      }
      return {
        autoDispatch: value.autoDispatch !== false,
        maxRunningSessions: number(value.maxRunningSessions, 8, 10),
        maxRunningPerProject: number(value.maxRunningPerProject, 3, 10),
        worktreeMode: value.worktreeMode === true,
        // R-83（提案 0080）：合并后集成成功即自动提交集成产物；只有显式 false 才关。
        integrateCommit: value.integrateCommit !== false,
      }
    }

    /** 保存任务派单 / 工作树配置的设置写操作（一次 mutate 写四项）。 */
    function saveWorktreeOpsOf(settings) {
      const record = settings !== null && typeof settings === 'object' ? settings : {}
      return [
        { op: 'set', path: ['autoDispatch'], value: record.autoDispatch === true },
        { op: 'set', path: ['maxRunningSessions'], value: Number(record.maxRunningSessions) },
        { op: 'set', path: ['maxRunningPerProject'], value: Number(record.maxRunningPerProject) },
        { op: 'set', path: ['worktreeMode'], value: record.worktreeMode === true },
        { op: 'set', path: ['integrateCommit'], value: record.integrateCommit !== false },
      ]
    }

    /** 工作树运行时状态（host 的 /tasks/worktree/status；只读）。 */
    async function fetchWorktreeStatus(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const value = await requestEnvelope('/tasks/worktree/status', {
        method: 'GET',
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '读取工作树服务状态失败。',
      })
      return normalizeWorktreeStatus(value)
    }

    /** 工作树状态归一化：坏值一律按「不可用」，避免把关闭误判成可以打开。 */
    function normalizeWorktreeStatus(raw) {
      const record = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
      return {
        enabled: record.enabled === true,
        available: record.available === true,
        service: record.service === true,
        subprocess: record.subprocess === true,
        maxRunningSessions: Number.isInteger(record.maxRunningSessions) ? record.maxRunningSessions : 8,
        maxRunningPerProject: Number.isInteger(record.maxRunningPerProject) ? record.maxRunningPerProject : 3,
      }
    }

    /** 保存 / 清除结果 → 一句话反馈（null 表示尚未操作）。 */
    function configMessageOf(accepted, value) {
      if (accepted === true) {
        return value === '' ? '已清除：项目父目录回到未配置状态。' : '已保存：项目父目录 = ' + value + '（立即生效）。'
      }
      return '保存未生效：配置可能刚被其他地方改过，请重试。'
    }

    // ==== src/client/capabilities/projects/model/handover.js ====
    /**
     * dsh-vibe-studio — client Model：会话交接（R-11）
     *
     * 只做「状态归一 + 文案」：host 的 state.handover 是增量字段，旧 host 不发就不显示；
     * 不碰 React / 网络 / 宿主服务（打开会话由装配层注入的 openSession 负责）。
     */

    /** 归一 host 的 handover（缺失 / 坏形状一律 null，旧 host 不因此报错）。 */
    function normalizeHandover(payload) {
      const record = asRecord(payload)
      if (record === undefined) return null
      const delivered = record.delivered === true
      const outcome = asString(record.outcome) === 'failed' ? 'failed' : 'done'
      const code = asString(record.code)
      return {
        delivered,
        sessionId: asString(record.sessionId),
        target: asString(record.target),
        outcome,
        code: delivered ? '' : (code === '' ? 'SESSION_UNAVAILABLE' : code),
        message: asString(record.message),
      }
    }

    /** 未交接的原因（成功交接时为空串）。 */
    function handoverIssueOf(handover) {
      if (handover === null || handover === undefined || handover.delivered === true) return ''
      return handover.message === ''
        ? '宿主没有完成会话交接（' + handover.code + '）。'
        : handover.message
    }

    /** 交接会话 id（未交接 / 缺 id 时为空串）。 */
    function handoverSessionOf(handover) {
      if (handover === null || handover === undefined || handover.delivered !== true) return ''
      return asString(handover.sessionId)
    }

    /** 调用装配层注入的 openSession；返回是否真的打开了（缺服务 / 抛错都按 false 处理）。 */
    function openHandoverOf(openSession, sessionId) {
      if (typeof openSession !== 'function') return false
      const id = asString(sessionId)
      if (id === '') return false
      try {
        return openSession(id) === true
      } catch {
        return false
      }
    }

    // ==== src/client/capabilities/projects/model/job.js ====
    /**
     * dsh-vibe-studio — client Model：任务（job）状态与请求
     *
     * 写盘任务走 jobId + 增量日志（INV-6）：起任务 → 轮询 state?job=&since= → 终态取结果。
     * 日志只在内存里保留最近 LOG_MAX_LINES 行（与 host 侧上限同量级，防止 UI 无界增长）。
     * 本文件不碰 React（轮询循环在 ViewModel 里）。
     */

    /** 任务终态（host 状态机：queued → running → done | failed | cancelled）。 */
    const JOB_TERMINAL_STATUS = { done: true, failed: true, cancelled: true }

    /** 日志在 client 内存里的行数上限。 */
    const LOG_MAX_LINES = 400

    function isJobTerminal(status) {
      return JOB_TERMINAL_STATUS[asString(status)] === true
    }

    /** 归一化 state 信封（host 已保证形状，这里仍然防御式丢坏行）。 */
    function normalizeJob(payload) {
      const record = asRecord(payload)
      if (record === undefined) return null
      const lines = []
      for (const line of Array.isArray(record.lines) ? record.lines : []) {
        if (typeof line === 'string') lines.push(line)
      }
      const result = asRecord(record.result)
      const plan = result === undefined ? null : normalizePlan(result.plan)
      const error = asRecord(record.error)
      const changed = result === undefined ? 0 : Number(result.changed)
      const skipped = result === undefined ? 0 : Number(result.skipped)
      // 覆盖数（R-31 / D35）：host 的 apply 结果才有；旧 host / plan 任务按 0 处理。
      const overwritten = result === undefined ? 0 : Number(result.overwritten)
      return {
        jobId: asString(record.jobId),
        status: asString(record.status) || 'running',
        next: typeof record.next === 'number' && record.next > 0 ? record.next : 0,
        lines,
        truncated: record.truncated === true,
        plan,
        outcome: result === undefined
          ? null
          : {
            changed: Number.isFinite(changed) ? changed : 0,
            skipped: Number.isFinite(skipped) ? skipped : 0,
            overwritten: Number.isFinite(overwritten) ? overwritten : 0,
          },
        error: error === undefined
          ? null
          : { code: asString(error.code) || 'JOB_FAILED', message: asString(error.message) || '任务失败。' },
        degraded: record.degraded === true,
        // 会话交接（R-11）：host 增量字段；旧 host 不发时为 null。
        handover: normalizeHandover(record.handover),
        finishedAt: asString(record.finishedAt),
      }
    }

    /** 增量日志合并（滚动窗口，超上限丢最旧的）。 */
    function appendLines(current, incoming) {
      const base = Array.isArray(current) ? current : []
      const extra = Array.isArray(incoming) ? incoming : []
      if (extra.length === 0) return base
      const merged = base.concat(extra)
      return merged.length > LOG_MAX_LINES ? merged.slice(merged.length - LOG_MAX_LINES) : merged
    }

    /**
     * 起任务：canonical 路径由 action 决定（POST /projects/operations/plan|apply → { jobId }，202）。
     * 请求体不再带 action（由路径表达）；旧插件级 /run 只是 host 的 alias，client 不调。
     */
    async function startRun(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const path = asString(settings.action) === 'apply' ? PROJECTS_PATHS.apply : PROJECTS_PATHS.plan
      const value = await requestEnvelope(path, {
        method: 'POST',
        body: { kind: settings.kind, input: settings.input },
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '无法启动任务。',
      })
      const record = asRecord(value) ?? {}
      const jobId = asString(record.jobId)
      if (jobId === '') throw apiErrorOf('host 没有返回 jobId；任务未启动。', 'INVALID_RESPONSE')
      return { jobId }
    }

    /** 轮询任务状态与增量日志：GET /projects/jobs?job=&since=。 */
    async function fetchJobState(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const jobId = asString(settings.jobId)
      if (jobId === '') throw apiErrorOf('缺少 jobId，无法查询任务状态。', 'INVALID_INPUT')
      const since = typeof settings.since === 'number' && settings.since > 0 ? settings.since : 0
      const value = await requestEnvelope(PROJECTS_PATHS.jobs + '?job=' + encodeURIComponent(jobId) + '&since=' + String(since), {
        method: 'GET',
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '读取任务状态失败。',
      })
      return normalizeJob(value)
    }

    /** 取消任务（幂等；取消是尽力而为，失败不阻塞 UI）。 */
    async function requestCancel(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const jobId = asString(settings.jobId)
      if (jobId === '') return { jobId: '', status: '' }
      const value = await requestEnvelope(PROJECTS_PATHS.cancel, {
        method: 'POST',
        body: { jobId },
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '取消任务失败。',
      })
      const record = asRecord(value) ?? {}
      return { jobId: asString(record.jobId) || jobId, status: asString(record.status) }
    }

    // ==== src/client/capabilities/projects/model/workbench.js ====
    /**
     * dsh-vibe-studio — client Model：工作台主页读面（只读，R-70 / 提案 0066）
     *
     * 数据只经 `GET /projects/workbench`（INV-2）。归一化是防御式的：坏条目跳过，不让一条坏数据拖垮整页；
     * 分组 / 归属 / 排序口径全部在 host（INV-1），这里只把读面字段翻成视图要的形状，**不重算语义**。
     */

    /** 任务状态组（与 host `model/workbench.js` 同序；cancelled 不展示，只计数）。 */
    const WORKBENCH_GROUPS = ['backlog', 'review', 'ready', 'in_progress', 'done', 'cancelled']

    /** 数值兜底：只收非负整数，坏值按 0（视图据此禁用动作 / 不显示时间）。 */
    function workbenchCountOf(value) {
      return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0
    }

    /** 0–1 的比例兜底：0 是合法值（刚开始），坏值返回 null 让调用方决定退路。 */
    function workbenchFractionOf(value) {
      if (typeof value !== 'number' || !Number.isFinite(value)) return null
      return value < 0 ? 0 : value > 1 ? 1 : value
    }

    /** 会话状态点（与 DSH 官方 StateDot 同名；host 目前给 ongoing / warning）。 */
    const WORKBENCH_SESSION_STATUSES = ['ongoing', 'warning', 'done', 'error', 'idle']

    /** 状态兜底：缺字段 / 坏值按运行中（工作台这块只收 running 会话）。 */
    function workbenchStatusOf(value) {
      const status = asString(value)
      return WORKBENCH_SESSION_STATUSES.includes(status) ? status : 'ongoing'
    }

    /**
     * 时间线进度归一（R-80）：`{ value, status, parts, done, total, title }`。
     * host 已经按官方权重算好；这里只做夹取 / 缺段兜底，不重算口径（INV-1）。
     */
    function normalizeWorkbenchProgress(raw) {
      const entry = asRecord(raw)
      if (entry === null || entry === undefined) return null
      const value = workbenchFractionOf(entry.value)
      if (value === null) return null
      const rawParts = asRecord(entry.parts)
      const parts = rawParts === null || rawParts === undefined
        ? null
        : {
          done: workbenchFractionOf(rawParts.done) ?? 0,
          active: workbenchFractionOf(rawParts.active) ?? 0,
          pending: workbenchFractionOf(rawParts.pending) ?? 0,
          blocked: workbenchFractionOf(rawParts.blocked) ?? 0,
        }
      return {
        value,
        status: asString(entry.status) === '' ? 'pending' : asString(entry.status),
        parts,
        done: workbenchCountOf(entry.done),
        total: workbenchCountOf(entry.total),
        title: asString(entry.title).trim(),
      }
    }

    /** 待办条目归一：taskId / 标题 / revision / 项目归属。 */
    function normalizeWorkbenchTodo(raw, group) {
      const entry = asRecord(raw)
      if (entry === null) return null
      const taskId = asString(entry.taskId).trim()
      if (taskId === '') return null
      return {
        taskId,
        title: asString(entry.title).trim() === '' ? taskId : asString(entry.title).trim(),
        statusGroup: group,
        revision: workbenchCountOf(entry.revision),
        projectPath: asString(entry.projectPath),
        projectName: asString(entry.projectName),
        updatedAt: asString(entry.updatedAt),
      }
    }

    /** 会话条目归一：只信任 sessionId；R-80 起带上标题 / 状态 / 时间线进度。 */
    function normalizeWorkbenchSession(raw) {
      const entry = asRecord(raw)
      if (entry === null || entry === undefined) return null
      const sessionId = asString(entry.sessionId).trim()
      if (sessionId === '') return null
      return {
        sessionId,
        title: asString(entry.title).trim(),
        cwd: asString(entry.cwd),
        // host 只给 running 会话；状态点沿用 DSH 官方语义（等待确认 = warning）。
        status: workbenchStatusOf(entry.status),
        pendingInput: Array.isArray(entry.pendingInput)
          ? entry.pendingInput.filter((kind) => asString(kind) !== '')
          : [],
        progress: normalizeWorkbenchProgress(entry.progress),
        projectPath: asString(entry.projectPath),
        projectName: asString(entry.projectName),
        updatedAt: typeof entry.updatedAt === 'number' && Number.isFinite(entry.updatedAt) ? entry.updatedAt : 0,
      }
    }

    /**
     * 归一化读面。项目清单部分复用 `normalizeProjects`（同一份字段口径），
     * 额外带上 todos / counts / hidden / sessions 与两段错误说明。
     * @param {unknown} payload
     */
    function normalizeWorkbench(payload) {
      const listed = normalizeProjects(payload)
      const record = asRecord(payload) ?? {}
      const rawTodos = asRecord(record.todos) ?? {}
      const rawCounts = asRecord(record.counts) ?? {}
      const rawHidden = asRecord(record.hidden) ?? {}
      const todos = {}
      const counts = {}
      const hidden = {}
      for (const group of WORKBENCH_GROUPS) {
        const items = []
        for (const raw of Array.isArray(rawTodos[group]) ? rawTodos[group] : []) {
          const entry = normalizeWorkbenchTodo(raw, group)
          if (entry !== null) items.push(entry)
        }
        todos[group] = items
        counts[group] = workbenchCountOf(rawCounts[group])
        hidden[group] = workbenchCountOf(rawHidden[group])
      }
      const sessions = []
      for (const raw of Array.isArray(record.sessions) ? record.sessions : []) {
        const entry = normalizeWorkbenchSession(raw)
        if (entry !== null) sessions.push(entry)
      }
      return {
        ...listed,
        todos,
        counts,
        hidden,
        sessions,
        sessionsHidden: workbenchCountOf(record.sessionsHidden),
        todosError: asString(record.todosError),
        sessionsError: asString(record.sessionsError),
        // R-106（提案 0104）：配置会话读面（未配置 = null；坏声明 = 空 + 说明）。
        configSession: normalizeConfigSession(record.configSession),
        configSessionError: asString(record.configSessionError),
      }
    }

    /** 配置会话读面归一（R-106）：只信任 label / cwd；cwd 缺失按未配置处理。 */
    function normalizeConfigSession(raw) {
      const entry = asRecord(raw)
      if (entry === undefined || entry === null) return null
      const cwd = asString(entry.cwd).trim()
      if (cwd === '') return null
      const label = asString(entry.label).trim()
      return {
        label: label === '' ? '配置会话' : label,
        cwd,
        available: entry.available === true,
        reason: asString(entry.reason),
      }
    }

    /** 读工作台读面（只读；INV-5）。 */
    async function fetchWorkbench(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const value = await requestEnvelope('/projects/workbench', {
        method: 'GET',
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '读取工作台失败。',
      })
      return normalizeWorkbench(value)
    }

    /** 相对时间（最近活动）：只在有合法时间戳时给文案，读不到给空串（不猜）。 */
    function workbenchRelativeText(updatedAt) {
      if (typeof updatedAt !== 'number' || !Number.isFinite(updatedAt) || updatedAt <= 0) return ''
      const diff = Date.now() - updatedAt
      if (diff < 0) return '刚刚'
      const minutes = Math.floor(diff / 60000)
      if (minutes < 1) return '刚刚'
      if (minutes < 60) return String(minutes) + ' 分钟前'
      const hours = Math.floor(minutes / 60)
      if (hours < 24) return String(hours) + ' 小时前'
      return String(Math.floor(hours / 24)) + ' 天前'
    }

    /** 目录尾段（会话行标题：宿主 list 不返回会话标题，用 cwd 目录名代替）。 */
    function workbenchDirNameOf(cwd) {
      const text = asString(cwd).replace(/[\\/]+$/, '')
      const index = Math.max(text.lastIndexOf('/'), text.lastIndexOf('\\'))
      return index >= 0 ? text.slice(index + 1) : text
    }

    // ==== src/client/capabilities/projects/model/config-session.js ====
    /**
     * dsh-vibe-studio — client Model：配置会话（R-106 / 提案 0104）
     *
     * 只有一个写动作：把「启动配置会话」交给 host（INV-2 / INV-7），并把回执归一。
     * 目标目录与提示词都在 host 的资源声明里，client 不拼路径、不带 prompt（不复制第二份事实）。
     * 本文件不碰 React / DOM。
     */

    /**
     * 启动配置会话。
     * @param {{ fetchImpl?: Function, signal?: AbortSignal }} [options]
     * @returns {Promise<{ sessionId: string, cwd: string, delivered: boolean }>}
     */
    async function startConfigSession(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const value = await requestEnvelope(PROJECTS_PATHS.session, {
        method: 'POST',
        body: {},
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '启动配置会话失败。',
      })
      const record = asRecord(value) ?? {}
      const sessionId = asString(record.sessionId).trim()
      if (sessionId === '') throw apiErrorOf('配置会话启动后没有返回会话 id。', 'INVALID_RESPONSE')
      return {
        sessionId,
        cwd: asString(record.cwd),
        delivered: record.delivered === true,
      }
    }

    // ==== src/client/capabilities/projects/viewmodel/job-tracker.js ====
    /**
     * dsh-vibe-studio — client ViewModel：任务跟踪器（创建 / 纳管共用）
     *
     * 写盘任务统一走 jobId + 增量日志轮询（INV-6）：起任务 → 轮询 state?job=&since= → 终态。
     * 抽成一份，避免创建子页与纳管子页各写一套轮询（两套必然漂移；INV-7 的精神）。
     *
     * 纪律：
     *  - token 由调用方持有（`isCurrent()`）：用户返回 / 取消 / 重新提交后，旧任务的结果一律不落地；
     *  - 日志按滚动窗口合并，不随行数无界增长；
     *  - 终态一定回调一次：done → onDone，failed → onFailure，cancelled → 返回 'cancelled'。
     * 本文件不碰 React、不碰 DOM（状态更新通过回调交给调用方）。
     */

    const POLL_INTERVAL_MS = 700

    function delay(ms) {
      return new Promise((resolve) => {
        setTimeout(resolve, typeof ms === 'number' && ms >= 0 ? ms : 0)
      })
    }

    /**
     * 起任务并轮询到终态。
     * @param {{
     *   action: 'plan' | 'apply',
     *   kind: 'create' | 'adopt',
     *   input: unknown,
     *   fetchImpl?: Function,
     *   pollIntervalMs?: number,
     *   isCurrent: () => boolean,
     *   onSnapshot?: (snapshot: any) => void,
     *   onDone?: (snapshot: any) => void,
     *   onFailure?: (failure: any) => void,
     * }} options
     * @returns {Promise<'done' | 'failed' | 'cancelled' | 'stale'>}
     */
    async function trackJob(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const isCurrent = typeof settings.isCurrent === 'function' ? settings.isCurrent : () => true
      const pollIntervalMs = typeof settings.pollIntervalMs === 'number' && settings.pollIntervalMs >= 0
        ? settings.pollIntervalMs
        : POLL_INTERVAL_MS

      let jobId = ''
      try {
        const started = await startRun({
          action: settings.action,
          kind: settings.kind,
          input: settings.input,
          fetchImpl: settings.fetchImpl,
        })
        jobId = started.jobId
      } catch (failure) {
        if (!isCurrent()) return 'stale'
        if (typeof settings.onFailure === 'function') settings.onFailure(failure)
        return 'failed'
      }
      if (!isCurrent()) return 'stale'

      let since = 0
      let lines = []
      for (;;) {
        await delay(pollIntervalMs)
        if (!isCurrent()) return 'stale'
        let snapshot
        try {
          snapshot = await fetchJobState({ jobId, since, fetchImpl: settings.fetchImpl })
        } catch (failure) {
          if (!isCurrent()) return 'stale'
          if (typeof settings.onFailure === 'function') settings.onFailure(failure)
          return 'failed'
        }
        if (!isCurrent()) return 'stale'
        if (snapshot === null) continue
        since = snapshot.next
        lines = appendLines(lines, snapshot.lines)
        const merged = { ...snapshot, lines }
        if (typeof settings.onSnapshot === 'function') settings.onSnapshot(merged)
        if (!isJobTerminal(snapshot.status)) continue
        if (snapshot.status === 'failed') {
          if (typeof settings.onFailure === 'function') {
            settings.onFailure(snapshot.error === null ? { code: 'JOB_FAILED', message: '任务失败。' } : snapshot.error)
          }
          return 'failed'
        }
        if (snapshot.status === 'cancelled') return 'cancelled'
        if (typeof settings.onDone === 'function') settings.onDone(merged)
        return 'done'
      }
    }

    // ==== src/client/capabilities/projects/viewmodel/use-workbench.js ====
    /**
     * dsh-vibe-studio — client ViewModel：工作台主页（R-70 / 提案 0066）
     *
     * 只经 Model 取数（`fetchWorkbench`），不直接 fetch、不碰 DOM（structure.md §3）。
     * 状态机：loading（首次）→ ready | error；刷新 / 轮询时保留旧数据（refreshing），避免闪屏。
     * 轮询：默认 5s 静默重拉（正在运行的会话与待办都会变）；页面隐藏时跳过，间隔与可见性都可注入（探针用）。
     */

    const WORKBENCH_POLL_INTERVAL_MS = 5000

    function useWorkbench(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const fetchImpl = settings.fetchImpl
      const pollIntervalMs = typeof settings.pollIntervalMs === 'number' && settings.pollIntervalMs >= 0
        ? settings.pollIntervalMs
        : WORKBENCH_POLL_INTERVAL_MS
      // 页面可见性由 View 注入（ViewModel 不读 DOM）；缺省视为可见。
      const isHidden = typeof settings.isHidden === 'function' ? settings.isHidden : () => false
      const [state, setState] = useState({ phase: 'loading', data: null, error: null })
      const abortRef = useRef(null)

      /** 重拉读面：quiet 时不清空已有数据（轮询 / 手动刷新都不闪屏）。 */
      const load = useCallback(async () => {
        // 有数据时一律按「刷新中」处理（保留旧数据），首次才显示 loading。
        const previous = abortRef.current
        if (previous !== null && previous !== undefined && typeof previous.abort === 'function') previous.abort()
        const controller = typeof AbortController === 'function' ? new AbortController() : null
        abortRef.current = controller
        setState((current) => ({
          phase: current.data === null ? 'loading' : 'refreshing',
          data: current.data,
          error: null,
        }))
        try {
          const data = await fetchWorkbench({
            fetchImpl,
            ...(controller === null ? {} : { signal: controller.signal }),
          })
          setState({ phase: 'ready', data, error: null })
          return data
        } catch (error) {
          if (error !== null && typeof error === 'object' && error.name === 'AbortError') return null
          setState((current) => ({ phase: 'error', data: current.data, error }))
          return null
        }
      }, [fetchImpl])

      useEffect(() => {
        load()
        return () => {
          const controller = abortRef.current
          if (controller !== null && controller !== undefined && typeof controller.abort === 'function') controller.abort()
        }
      }, [load])

      useEffect(() => {
        if (pollIntervalMs <= 0 || typeof setInterval !== 'function') return undefined
        const timer = setInterval(() => {
          if (isHidden() === true) return
          load()
        }, pollIntervalMs)
        return () => {
          if (typeof clearInterval === 'function') clearInterval(timer)
        }
      }, [load, pollIntervalMs, isHidden])

      return { state, reload: () => load() }
    }

    // ==== src/client/capabilities/projects/viewmodel/use-project-detail.js ====
    /**
     * dsh-vibe-studio — client ViewModel：项目详情子页状态（R-12）
     *
     * 只经 Model 取数（fetchProjectDetail → GET /project?path=，只读），不直接发网络请求、不碰 DOM。
     * 状态机：idle（未选项目）→ loading → ready | error；同一路径刷新时保留旧数据（refreshing），
     * **路径一变就丢弃旧项目的 detail**：否则新项目读取失败时，视图会把「旧数据 + 新路径」判成加载中。
     * 返回的 state 里带 path，视图据此判断「这份数据是不是当前请求的」。
     */

    /**
     * @param {{ path?: string, fetchImpl?: Function }} [options]
     */
    function useProjectDetail(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const path = asString(settings.path).trim()
      const fetchImpl = settings.fetchImpl
      const [state, setState] = useState({ path: '', phase: 'idle', detail: null, error: null })
      const abortRef = useRef(null)

      const load = useCallback(async () => {
        if (path === '') {
          setState({ path: '', phase: 'idle', detail: null, error: null })
          return
        }
        const previous = abortRef.current
        if (previous !== null && previous !== undefined && typeof previous.abort === 'function') previous.abort()
        const controller = typeof AbortController === 'function' ? new AbortController() : null
        abortRef.current = controller
        setState((current) => {
          const sameProject = current.path === path
          return {
            path,
            phase: sameProject && current.detail !== null ? 'refreshing' : 'loading',
            detail: sameProject ? current.detail : null,
            error: null,
          }
        })
        try {
          const detail = await fetchProjectDetail({
            path,
            fetchImpl,
            ...(controller === null ? {} : { signal: controller.signal }),
          })
          setState({ path, phase: 'ready', detail, error: null })
        } catch (error) {
          if (error !== null && typeof error === 'object' && error.name === 'AbortError') return
          setState((current) => ({
            path,
            phase: 'error',
            detail: current.path === path ? current.detail : null,
            error,
          }))
        }
      }, [path, fetchImpl])

      useEffect(() => {
        load()
        return () => {
          const controller = abortRef.current
          if (controller !== null && controller !== undefined && typeof controller.abort === 'function') controller.abort()
        }
      }, [load])

      return { state, reload: load, path }
    }

    // ==== src/client/capabilities/projects/viewmodel/use-project-mcp.js ====
    /**
     * dsh-vibe-studio — client ViewModel：项目 MCP 分配（R-34 / 提案 0034）
     *
     * 只经 Model（saveProjectMcp → POST /projects/operations/mcp）写；不直接发网络请求、不碰 DOM。
     * 状态：detail 里 host 给的 `mcp` 是「已保存值」，本 hook 只管「草稿 / 保存中 / 错误 / 成功提示」。
     * 保存成功后回调组合根重拉详情（与设置页其它内容同一份 detail，不额外请求）。
     */

    /**
     * @param {{ path?: string, mcp?: object | null, onSaved?: (mcp: object) => void, fetchImpl?: Function }} [options]
     */
    function useProjectMcp(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const path = asString(settings.path).trim()
      const mcp = settings.mcp === undefined ? null : settings.mcp
      const onSaved = typeof settings.onSaved === 'function' ? settings.onSaved : () => {}
      const [draft, setDraft] = useState(null)
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState(null)
      const [notice, setNotice] = useState('')

      /** 进入编辑：未配置时默认全选（用户再取消不需要的）。 */
      const start = useCallback(() => {
        setDraft(mcpDraftOf(mcp))
        setError(null)
        setNotice('')
      }, [mcp])

      const cancel = useCallback(() => {
        setDraft(null)
        setError(null)
      }, [])

      const toggle = useCallback((serverName, checked) => {
        const name = asString(serverName)
        if (name === '') return
        setDraft((current) => {
          const base = Array.isArray(current) ? current.slice() : mcpDraftOf(mcp)
          const at = base.indexOf(name)
          if (checked === true && at < 0) base.push(name)
          if (checked !== true && at >= 0) base.splice(at, 1)
          return base
        })
      }, [mcp])

      const persist = useCallback((enabled) => {
        setBusy(true)
        setError(null)
        setNotice('')
        let pending
        try {
          pending = saveProjectMcp({ path, enabled, fetchImpl: settings.fetchImpl })
        } catch (caught) {
          setBusy(false)
          setError({ message: errorMessageOf(caught, '保存项目 MCP 分配失败。'), hint: errorHintOf(caught) })
          return undefined
        }
        return Promise.resolve(pending)
          .then((saved) => {
            setBusy(false)
            setDraft(null)
            setNotice(saved.enabled === null
              ? '已恢复「不限制」：本项目会话不再收窄 MCP 工具。'
              : '已保存：改动对之后新建的会话生效（进行中的会话保持原样）。')
            onSaved(saved)
            return saved
          })
          .catch((caught) => {
            setBusy(false)
            setError({ message: errorMessageOf(caught, '保存项目 MCP 分配失败。'), hint: errorHintOf(caught) })
            return undefined
          })
      }, [onSaved, path, settings.fetchImpl])

      const save = useCallback(() => {
        const enabled = Array.isArray(draft) ? draft : mcpDraftOf(mcp)
        return persist(enabled)
      }, [draft, mcp, persist])

      const restore = useCallback(() => persist(null), [persist])

      return {
        path,
        mcp,
        draft,
        busy,
        error,
        notice,
        start,
        cancel,
        toggle,
        save,
        restore,
      }
    }

    // ==== src/client/capabilities/projects/viewmodel/use-project-skills.js ====
    /**
     * dsh-vibe-studio — client ViewModel：技能区块（0090 / R-91）
     *
     * 状态来自 `detail.skillsState`（host 只读读面：基础库 ∪ 副本 + 版本状态）；
     * 动作只经 Model（`syncProjectSkill` → POST /projects/operations/skills）写，视图不直接发请求。
     * 成功后回调组合根重拉详情（与设置页其它内容同一份 detail，不额外请求）。
     */

    /**
     * @param {{ path?: string, skillsState?: object | null, onSaved?: Function, fetchImpl?: Function }} [options]
     */
    function useProjectSkills(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const path = asString(settings.path).trim()
      const skillsState = settings.skillsState === undefined ? null : settings.skillsState
      const onSaved = typeof settings.onSaved === 'function' ? settings.onSaved : () => {}
      const [busy, setBusy] = useState('')
      const [error, setError] = useState(null)
      const [notice, setNotice] = useState('')

      const run = useCallback((action, id, digest) => {
        const act = asString(action)
        const target = asString(id)
        if (act === '') return undefined
        setBusy(act + ':' + target)
        setError(null)
        setNotice('')
        let pending
        try {
          pending = syncProjectSkill({
            path,
            action: act,
            id: target,
            digest: asString(digest),
            fetchImpl: settings.fetchImpl,
          })
        } catch (caught) {
          setBusy('')
          setError({ message: errorMessageOf(caught, '技能操作失败。'), hint: errorHintOf(caught) })
          return undefined
        }
        return Promise.resolve(pending)
          .then((next) => {
            setBusy('')
            setNotice(skillActionNoticeOf(act, target))
            onSaved(next)
            return next
          })
          .catch((caught) => {
            setBusy('')
            setError({ message: errorMessageOf(caught, '技能操作失败。'), hint: errorHintOf(caught) })
            return undefined
          })
      }, [onSaved, path, settings.fetchImpl])

      return { path, skillsState, busy, error, notice, run }
    }

    // ==== src/client/capabilities/projects/viewmodel/use-create-wizard.js ====
    /**
     * dsh-vibe-studio — client ViewModel：创建子页状态机（R-9）
     *
     * 流程（product-vision §2.2）：填表 → 生成计划（只读）→ 计划预览 → 确认执行 → 逐行日志 → 完成。
     * 阶段：form → planning → preview → applying → done | failed | cancelled。
     * 纪律：只有用户点击「生成计划 / 确认执行」才发写请求（INV-5）；执行必须带同一份计划摘要
     * （host 重算后比对，不一致即 PLAN_STALE）；轮询统一走 job-tracker（INV-6）。
     */

    /** 步骤指示：1 填表 · 2 计划预览 · 3 执行日志。 */
    function wizardStepOf(phase) {
      if (phase === 'form') return 1
      if (phase === 'planning' || phase === 'preview') return 2
      return 3
    }

    /**
     * @param {{ configuredParent?: string, onCreated?: Function, openSession?: Function, fetchImpl?: Function, pollIntervalMs?: number, defaultSkills?: string[] }} [options]
     */
    function useCreateWizard(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const configuredParent = asString(settings.configuredParent)
      const pollIntervalMs = typeof settings.pollIntervalMs === 'number' && settings.pollIntervalMs >= 0
        ? settings.pollIntervalMs
        : POLL_INTERVAL_MS
      const [form, setForm] = useState(emptyCreateForm)
      const [phase, setPhase] = useState('form')
      const [issues, setIssues] = useState([])
      const [job, setJob] = useState(null)
      const [plan, setPlan] = useState(null)
      const [error, setError] = useState(null)
      // 会话交接（R-11）：handover 来自任务状态；opened 记录自动跳转是否真的发生。
      const [handover, setHandover] = useState(null)
      const [opened, setOpened] = useState(false)
      const jumped = useRef(false)
      const runToken = useRef(0)

      function setField(name, value) {
        setForm((current) => {
          const next = { ...current }
          next[name] = value
          return next
        })
        setIssues((current) => (current.length === 0 ? current : []))
      }

      /**
       * 切模板：技能选择按新模板重算（模板映射的全集）。
       * R-91 起技能是真实副本，选错模板会把别的生态的技能拷进项目；这里只保留新模板可用的选择。
       */
      function setTemplate(value) {
        const templateId = asString(value)
        setForm((current) => {
          const available = filterSkillsForTemplate(settings.catalogSkills, templateId).map((skill) => skill.id)
          const kept = (Array.isArray(current.skills) ? current.skills : []).filter((id) => available.includes(id))
          return { ...current, template: templateId, skills: kept.length > 0 ? kept : available }
        })
        setIssues((current) => (current.length === 0 ? current : []))
      }

      function setGit(enabled) {
        setForm((current) => ({ ...current, git: enabled !== false }))
      }

      /** 勾选 / 取消一个技能（只改表单；技能是否可用、装到哪由 host 引擎决定，INV-1）。 */
      function toggleSkill(id, checked) {
        setForm((current) => {
          const currentSkills = Array.isArray(current.skills) ? current.skills : []
          const next = checked === false
            ? currentSkills.filter((item) => item !== id)
            : (currentSkills.includes(id) ? currentSkills : [...currentSkills, id])
          return { ...current, skills: next }
        })
        setIssues((current) => (current.length === 0 ? current : []))
      }

      /** 回到填表：作废正在跑的任务轮询，保留已填内容（用户改了再生成计划）。 */
      function backToForm() {
        runToken.current += 1
        setJob(null)
        setPlan(null)
        setError(null)
        setIssues([])
        setHandover(null)
        setOpened(false)
        jumped.current = false
        setPhase('form')
      }

      /**
       * 清空表单（回到看板 / 再次进创建页时由组合根调用）。
       * R-28：可带 defaultSkills（组合根按实时技能目录给，例如 project-status）——新项目默认勾选，
       * 用户仍可取消；技能不在目录里时不预选，避免提交一个面板上看不见的技能。
       */
      function reset(next) {
        const value = next !== null && typeof next === 'object' ? next : {}
        const defaultSkills = Array.isArray(value.defaultSkills)
          ? value.defaultSkills.filter((item) => typeof item === 'string' && item.trim() !== '')
          : []
        backToForm()
        setForm(defaultSkills.length === 0
          ? emptyCreateForm()
          : { ...emptyCreateForm(), skills: [...defaultSkills] })
      }

      /** 起任务并轮询到终态；token 变化即视为本轮作废（用户返回 / 取消 / 重新提交）。 */
      async function track(action, input) {
        const token = runToken.current + 1
        runToken.current = token
        const isCurrent = () => runToken.current === token
        setError(null)
        setIssues([])
        setJob(null)
        setPhase(action === 'plan' ? 'planning' : 'applying')
        const outcome = await trackJob({
          action,
          kind: 'create',
          input,
          fetchImpl: settings.fetchImpl,
          pollIntervalMs,
          isCurrent,
          onSnapshot: (snapshot) => {
            setJob(snapshot)
            if (snapshot.handover !== null && snapshot.handover !== undefined) setHandover(snapshot.handover)
          },
          onFailure: (failure) => {
            setError(failure)
            setPhase('failed')
          },
          onDone: (snapshot) => {
            if (action === 'plan') {
              if (snapshot.plan === null) {
                setError({ code: 'INVALID_RESPONSE', message: 'host 没有返回计划内容；请重试。' })
                setPhase('failed')
                return
              }
              setPlan(snapshot.plan)
              setPhase('preview')
              return
            }
            setPlan(snapshot.plan)
            setPhase('done')
            // 成功交接（R-11）：默认自动打开交接会话；只跳一次，缺 uiWorkspace 时留给面板兜底。
            const note = snapshot.handover
            if (note !== null && note !== undefined && note.delivered === true && !jumped.current) {
              jumped.current = true
              setOpened(openHandoverOf(settings.openSession, note.sessionId))
            }
            if (typeof settings.onCreated === 'function') settings.onCreated(snapshot.plan)
          },
        })
        if (outcome === 'cancelled' && isCurrent()) setPhase('cancelled')
      }

      function submitPlan() {
        const value = normalizeCreateForm(form)
        const found = formIssuesOf(value, configuredParent)
        if (found.length > 0) {
          setIssues(found)
          setPhase('form')
          return
        }
        track('plan', planInputOf(value, configuredParent))
      }

      function submitApply() {
        if (plan === null) return
        track('apply', applyInputOf(form, plan, configuredParent))
      }

      /** 打开交接会话（失败态按钮；成功后已自动跳转过就不必再点）。 */
      function openHandover() {
        const note = handover
        if (note === null || note === undefined || note.delivered !== true) return
        setOpened(openHandoverOf(settings.openSession, note.sessionId))
      }

      async function cancel() {
        const current = job
        runToken.current += 1
        if (current !== null && current !== undefined && current.jobId !== '') {
          try {
            await requestCancel({ jobId: current.jobId, fetchImpl: settings.fetchImpl })
          } catch {
            /* 取消是尽力而为：失败也不阻塞 UI */
          }
        }
        setPhase(current === null || current === undefined ? 'form' : 'cancelled')
      }

      return {
        form,
        setField,
        setTemplate,
        setGit,
        toggleSkill,
        phase,
        step: wizardStepOf(phase),
        issues,
        plan,
        planRows: plan === null ? [] : planRows(plan),
        planStats: plan === null ? null : planStats(plan),
        job,
        error,
        handover,
        opened,
        openHandover,
        configuredParent,
        submitPlan,
        submitApply,
        cancel,
        backToForm,
        reset,
      }
    }

    // ==== src/client/capabilities/projects/viewmodel/use-adopt-wizard.js ====
    /**
     * dsh-vibe-studio — client ViewModel：纳管子页状态机（R-10）
     *
     * 流程（product-vision §2.4）：选既有目录 → 差异预览（只读）→ 确认补齐（零覆盖）→ 逐行日志 → 完成。
     * 阶段与创建子页同名：form → planning → preview → applying → done | failed | cancelled
     * （因此步骤指示可以直接复用 wizardStepOf）。
     *
     * 与创建子页的差别只在第一步：
     *  - 预览不发 `POST /run`，而是读 `GET /project?path=`（host 的详情读面包了 adopt 差异计划，只读）；
     *  - 只有「确认补齐」才发 `POST /run { action: 'apply', kind: 'adopt' }`，并带同一份摘要 + createdAt（INV-5）。
     * 目录是否存在 / 目录名能否当 id / 哪些文件要补全部由 host 引擎判定（INV-1）。
     *
     * R-31（v0.24.0）：预览里同名但内容不一致的文件由 host 标成 `conflict`，这里维护「勾选覆盖的 rel 集合」
     * （默认空 = 不覆盖，与旧行为逐字一致）；确认时才把白名单传给 apply。是否真覆盖由 host 复核（INV-1）。
     */

    /**
     * @param {{ onAdopted?: Function, openSession?: Function, fetchImpl?: Function, pollIntervalMs?: number }} [options]
     */
    function useAdoptWizard(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const [form, setForm] = useState(emptyAdoptForm)
      const [phase, setPhase] = useState('form')
      const [issues, setIssues] = useState([])
      const [detail, setDetail] = useState(null)
      const [job, setJob] = useState(null)
      const [error, setError] = useState(null)
      // 会话交接（R-11）：handover 来自任务状态；opened 记录自动跳转是否真的发生。
      const [handover, setHandover] = useState(null)
      const [opened, setOpened] = useState(false)
      // 覆盖选择（R-31）：只存勾选的冲突 rel；空数组 = 不覆盖任何冲突（默认，向后兼容）。
      const [overwrite, setOverwrite] = useState([])
      const jumped = useRef(false)
      const runToken = useRef(0)

      function setField(name, value) {
        setForm((current) => {
          const next = { ...current }
          next[name] = value
          return next
        })
        setIssues((current) => (current.length === 0 ? current : []))
      }

      /** 勾选 / 取消一个技能（只改表单；已有 manifest 时默认不合并，见 setMergeManifest）。 */
      function toggleSkill(id, checked) {
        setForm((current) => {
          const currentSkills = Array.isArray(current.skills) ? current.skills : []
          const next = checked === false
            ? currentSkills.filter((item) => item !== id)
            : (currentSkills.includes(id) ? currentSkills : [...currentSkills, id])
          return { ...current, skills: next }
        })
        setIssues((current) => (current.length === 0 ? current : []))
      }

      /** 切换「同时合并 manifest.skills」：预览阶段立即按新口径重新生成计划（只读）。 */
      function setMergeManifest(enabled) {
        const next = { ...normalizeAdoptForm(form), mergeManifest: enabled === true }
        setForm((current) => ({ ...current, mergeManifest: enabled === true }))
        if (phase === 'preview' || phase === 'planning') runScan(next)
      }

      /** 当前计划里的冲突项（host 的事实；不可覆盖项也在清单里，只是不能勾）。 */
      function currentConflicts() {
        const currentPlan = detail === null ? null : detail.plan
        return currentPlan === null ? [] : conflictsOf(currentPlan)
      }

      /** 勾选 / 取消一个冲突项：只接受 host 标成冲突且 writable 的 rel（其他一律忽略）。 */
      function toggleOverwrite(rel) {
        const target = asString(rel)
        if (target === '') return
        const item = currentConflicts().find((entry) => entry.rel === target)
        if (item === undefined || item.writable !== true) return
        setOverwrite((current) => {
          const list = Array.isArray(current) ? current : []
          if (list.includes(target)) return list.filter((entry) => entry !== target)
          return [...list, target]
        })
      }

      /** 全选 / 清空可覆盖的冲突项（不可覆盖项永远不进入白名单）。 */
      function setAllOverwrite(checked) {
        if (checked === true) {
          setOverwrite(currentConflicts().filter((entry) => entry.writable === true).map((entry) => entry.rel))
          return
        }
        setOverwrite([])
      }

      /** 点候选目录：把绝对路径写进表单，并丢掉上一轮的详情 / 错误。 */
      function selectCandidate(path) {
        setForm((current) => ({ ...current, path: asString(path) }))
        setIssues([])
        setDetail(null)
        setJob(null)
        setError(null)
        setPhase('form')
      }

      /** 回到选择：作废在跑的轮询，保留已填路径（用户改完再生成预览）。 */
      function backToForm() {
        runToken.current += 1
        setJob(null)
        setDetail(null)
        setError(null)
        setIssues([])
        setHandover(null)
        setOpened(false)
        // 覆盖选择绑定的是上一份计划：离开预览必须丢弃（R-31）。
        setOverwrite([])
        jumped.current = false
        setPhase('form')
      }

      function reset() {
        backToForm()
        setForm(emptyAdoptForm())
      }

      /**
       * 预填表单（R-28 项目工作台「补齐技能」用）：只填 path / skills，不预览、不写盘（INV-5）。
       * 预选的技能仍由用户可在纳管子页取消；复制与落点由引擎决定（INV-1）。
       */
      function prefill(next) {
        const value = next !== null && typeof next === 'object' ? next : {}
        backToForm()
        const path = asString(value.path).trim()
        const skills = Array.isArray(value.skills)
          ? value.skills.filter((item) => typeof item === 'string' && item.trim() !== '')
          : []
        setForm({
          ...emptyAdoptForm(),
          ...(path === '' ? {} : { path }),
          ...(skills.length === 0 ? {} : { skills }),
        })
      }

      /** 只读：读目标目录详情 + 差异计划（GET /project?path=）；不写盘（INV-5）。 */
      async function submitScan() {
        return runScan(normalizeAdoptForm(form))
      }

      /** 按给定表单值生成差异预览（提交与「切换合并 manifest」共用）。 */
      async function runScan(value) {
        const found = adoptIssuesOf(value)
        if (found.length > 0) {
          setIssues(found)
          setPhase('form')
          return
        }
        const token = runToken.current + 1
        runToken.current = token
        const isCurrent = () => runToken.current === token
        setIssues([])
        setError(null)
        setJob(null)
        setDetail(null)
        setPhase('planning')
        let next
        try {
          next = await fetchProjectDetail({
            path: value.path,
            template: value.template,
            skills: value.skills,
            mergeManifest: value.mergeManifest,
            // 显示名称也要进预览（R-30）：它在「目录没有 manifest」时参与计划与摘要，
            // 漏传会让预览摘要与 apply 摘要对不上（填了显示名称必 PLAN_STALE）。
            displayName: value.displayName,
            fetchImpl: settings.fetchImpl,
          })
        } catch (failure) {
          if (!isCurrent()) return
          setError(failure)
          setPhase('failed')
          return
        }
        if (!isCurrent()) return
        setDetail(next)
        // 新一轮计划 = 新的冲突集合：上一轮的覆盖选择必须清空（R-31，包括切换合并 manifest 的重扫）。
        setOverwrite([])
        if (next.plan === null) {
          // host 无法生成补齐计划（目录名不是合法 id / 模板缺失等）：原样展示它的说明。
          setError({ code: 'PLAN_UNAVAILABLE', message: next.warning === '' ? '目标目录无法生成补齐计划；请检查目录名或模板。' : next.warning })
          setPhase('failed')
          return
        }
        setPhase('preview')
      }

      /** 确认补齐：起 apply 任务并轮询到终态（必须带预览里的同一份摘要与 createdAt）。 */
      function submitApply() {
        if (detail === null || detail.plan === null) return
        const token = runToken.current + 1
        runToken.current = token
        const isCurrent = () => runToken.current === token
        setError(null)
        setIssues([])
        setJob(null)
        setPhase('applying')
        trackJob({
          action: 'apply',
          kind: 'adopt',
          input: adoptApplyInputOf(form, detail.plan, overwrite),
          fetchImpl: settings.fetchImpl,
          pollIntervalMs: settings.pollIntervalMs,
          isCurrent,
          onSnapshot: (snapshot) => {
            setJob(snapshot)
            if (snapshot.handover !== null && snapshot.handover !== undefined) setHandover(snapshot.handover)
          },
          onFailure: (failure) => {
            setError(failure)
            setPhase('failed')
          },
          onDone: (snapshot) => {
            setPhase('done')
            // 成功交接（R-11）：默认自动打开交接会话；只跳一次，缺 uiWorkspace 时留给面板兜底。
            const note = snapshot.handover
            if (note !== null && note !== undefined && note.delivered === true && !jumped.current) {
              jumped.current = true
              setOpened(openHandoverOf(settings.openSession, note.sessionId))
            }
            if (typeof settings.onAdopted === 'function') settings.onAdopted(snapshot.plan)
          },
        }).then((outcome) => {
          if (outcome === 'cancelled' && isCurrent()) setPhase('cancelled')
        })
      }

      /** 打开交接会话（失败态按钮；成功后已自动跳转过就不必再点）。 */
      function openHandover() {
        const note = handover
        if (note === null || note === undefined || note.delivered !== true) return
        setOpened(openHandoverOf(settings.openSession, note.sessionId))
      }

      async function cancel() {
        const current = job
        runToken.current += 1
        if (current !== null && current !== undefined && current.jobId !== '') {
          try {
            await requestCancel({ jobId: current.jobId, fetchImpl: settings.fetchImpl })
          } catch {
            /* 取消是尽力而为：失败也不阻塞 UI */
          }
        }
        setPhase(current === null || current === undefined ? 'form' : 'cancelled')
      }

      const plan = detail === null ? null : detail.plan
      const conflicts = plan === null ? [] : conflictsOf(plan)

      return {
        form,
        setField,
        toggleSkill,
        setMergeManifest,
        selectCandidate,
        phase,
        step: wizardStepOf(phase),
        issues,
        detail,
        plan,
        planRows: plan === null ? [] : planRows(plan),
        planStats: plan === null ? null : planStats(plan),
        // 覆盖授权（R-31）：勾选集合 + 冲突清单 + 两个动作；View 只负责画 checkbox。
        overwrite,
        conflicts,
        toggleOverwrite,
        setAllOverwrite,
        job,
        error,
        handover,
        opened,
        openHandover,
        submitScan,
        submitApply,
        cancel,
        backToForm,
        reset,
        prefill,
      }
    }

    // ==== src/client/capabilities/projects/view/theme.js ====
    /**
     * dsh-vibe-studio — client View：projects 能力专属样式块
     *
     * v0.16.0（R-22 / 路径 A1）把「样式注入器 + 基础样式块」上移到 kernel/theme.js；
     * 本文件只保留项目能力专属分节（项目卡 / 步骤指示 / 创建·纳管模式切换 / 设置卡 /
     * 计划摘要 / 候选目录 / 文件树与日志），经 registerStyleBlock('projects', CSS) 追加进同一个样式标签。
     *
     * 类名统一 `vibe-` 前缀；颜色 / 圆角 / 字体消费宿主 `--dsw-*` / `--dsh-*` 令牌并带 fallback，
     * 不写死颜色值、不引第三方 CSS / 图标包（INV-4 / D22）。
     */

    const PROJECTS_STYLES = `
    /* ---------- 项目卡（对齐 DSH 设置卡：圆角 20、settings-card-fill + 0.5px 描边） ---------- */
    .vibe-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 8px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .vibe-card-item { display: flex; min-width: 0; }
    .vibe-card {
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: 4px;
      width: 100%;
      min-width: 0;
      padding: 14px 16px;
      border: 0.5px solid var(--dsw-alias-settings-card-stroke, #fff3);
      border-radius: var(--dsw-radius-xl, 20px);
      background: var(--dsw-alias-settings-card-fill, #2c2c2e);
      color: var(--dsw-alias-label-primary, #f9fafb);
      font: inherit;
      text-align: left;
      appearance: none;
      cursor: pointer;
      transition: border-color var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1)),
        background var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1));
    }
    @media (hover: hover) {
      .vibe-card:hover {
        border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 45%, transparent);
        background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 7%, var(--dsw-alias-settings-card-fill, #2c2c2e));
      }
    }
    .vibe-card:focus-visible {
      outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #7aaaff));
      outline-offset: 2px;
    }
    .vibe-card-top { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .vibe-card-name {
      flex: 1 1 auto;
      min-width: 0;
      overflow: hidden;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-size: 14px;
      font-weight: 500;
      line-height: 20px;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vibe-card-meta {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
      color: var(--dsw-alias-label-tertiary, #adb2b8);
      font-size: 12px;
      line-height: 18px;
    }
    .vibe-card-path {
      overflow-wrap: anywhere;
      color: var(--dsw-alias-label-caption, #81858c);
      font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
      font-size: 11px;
      line-height: 16px;
    }

    /* ---------- 步骤指示（对齐 DSH 分段控件：深色轨道 + 亮色选中胶囊） ---------- */
    .vibe-steps {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      margin-top: 16px;
      padding: 2px;
      border-radius: var(--dsw-radius-md, 12px);
      background: var(--dsw-alias-bg-layer-1, #232324);
    }
    .vibe-step {
      display: inline-flex;
      align-items: center;
      height: 28px;
      padding: 0 12px;
      border-radius: var(--dsw-radius-sm, 8px);
      color: var(--dsw-alias-label-tertiary, #adb2b8);
      font-size: 12px;
      line-height: 18px;
      white-space: nowrap;
    }
    .vibe-step[data-active="true"] {
      background: var(--dsw-alias-bg-layer-3, #353638);
      box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-l3, #ffffff29);
      color: var(--dsw-alias-label-primary, #f9fafb);
    }
    .vibe-step-arrow { padding: 0 2px; color: var(--dsw-alias-label-caption, #81858c); font-size: 11px; }

    /* ---------- 创建 / 纳管模式切换（合并入口后的分段控件，视觉同步骤控件） ---------- */
    .vibe-switch {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      padding: 2px;
      border-radius: var(--dsw-radius-md, 12px);
      background: var(--dsw-alias-bg-layer-1, #232324);
    }
    .vibe-switch-item {
      box-sizing: border-box;
      height: 28px;
      padding: 0 12px;
      border: 0;
      border-radius: var(--dsw-radius-sm, 8px);
      background: transparent;
      color: var(--dsw-alias-label-tertiary, #adb2b8);
      font: inherit;
      font-size: 12px;
      line-height: 18px;
      white-space: nowrap;
      cursor: pointer;
      transition: color var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1));
    }
    @media (hover: hover) {
      .vibe-switch-item:hover[data-active="false"] { color: var(--dsw-alias-label-primary, #f9fafb); }
    }
    .vibe-switch-item[data-active="true"] {
      background: var(--dsw-alias-bg-layer-3, #353638);
      box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-l3, #ffffff29);
      color: var(--dsw-alias-label-primary, #f9fafb);
      cursor: default;
    }
    .vibe-switch-item:focus-visible,
    .vibe-candidate:focus-visible {
      outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #7aaaff));
      outline-offset: 2px;
    }

    /* ---------- 设置卡（「插件」页的本 bundle 配置卡片） ---------- */
    .vibe-settings { display: flex; flex-direction: column; gap: 10px; max-width: 640px; }
    .vibe-settings-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .vibe-settings-divider { width: 100%; margin: 4px 0; border: 0; border-top: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f); }
    .vibe-settings-check { display: flex; align-items: center; gap: 8px; color: var(--dsw-alias-label-secondary, #c7cbd1); font-size: 12px; line-height: 18px; }
    .vibe-settings-check input { flex: 0 0 auto; }
    .vibe-settings-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; }
    .vibe-settings-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
    .vibe-config-callout { display: flex; flex-direction: column; gap: 4px; padding: 10px 12px; border: 0.5px solid var(--dsw-alias-border-l2, #ffffff1f); border-radius: var(--dsw-radius-md, 12px); background: var(--dsw-alias-bg-layer-1, #232324); color: var(--dsw-alias-label-secondary, #c7cbd1); font-size: 12px; line-height: 18px; }
    .vibe-config-callout strong { color: var(--dsw-alias-label-primary, #f9fafb); font-weight: 500; }

    /* ---------- 计划摘要（DSH 卡片里的「键 / 值」两列） ---------- */
    .vibe-panel {
      margin-top: 16px;
      padding: 14px 16px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      border-radius: var(--dsw-radius-lg, 16px);
      background: var(--dsw-alias-bg-layer-1, #232324);
    }
    .vibe-summary {
      display: grid;
      grid-template-columns: max-content minmax(0, 1fr);
      gap: 6px 18px;
      font-size: 13px;
      line-height: 20px;
    }
    .vibe-summary-key { color: var(--dsw-alias-label-tertiary, #adb2b8); white-space: nowrap; }
    .vibe-summary-value {
      min-width: 0;
      overflow-wrap: anywhere;
      color: var(--dsw-alias-label-primary, #f9fafb);
    }

    /* ---------- 候选目录（可点击卡片，选中用蓝色描边） ---------- */
    .vibe-candidates {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
      gap: 8px;
      margin-top: 10px;
    }
    .vibe-candidate {
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      padding: 10px 12px;
      border: 0.5px solid var(--dsw-alias-border-l3, #ffffff29);
      border-radius: var(--dsw-radius-md, 12px);
      background: var(--dsw-alias-bg-layer-1, #232324);
      color: var(--dsw-alias-label-primary, #f9fafb);
      font: inherit;
      text-align: left;
      cursor: pointer;
      transition: background var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1)),
        border-color var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1));
    }
    @media (hover: hover) {
      .vibe-candidate:hover { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); }
    }
    .vibe-candidate[data-active="true"] {
      border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 60%, transparent);
      background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 12%, transparent);
    }
    .vibe-candidate-name {
      overflow: hidden;
      font-size: 13px;
      font-weight: 500;
      line-height: 20px;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vibe-candidate-path {
      overflow-wrap: anywhere;
      color: var(--dsw-alias-label-caption, #81858c);
      font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
      font-size: 11px;
      line-height: 16px;
    }
    .vibe-candidate-hint { margin-top: 8px; color: var(--dsw-alias-label-caption, #81858c); font-size: 12px; line-height: 18px; }

    /* ---------- 文件树 / 任务日志（对齐 DSH 代码块：markdown-code-block 底 + 圆角 12） ---------- */
    .vibe-tree {
      box-sizing: border-box;
      max-height: 300px;
      margin-top: 8px;
      padding: 8px;
      overflow: auto;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      border-radius: var(--dsw-radius-md, 12px);
      background: var(--dsw-alias-markdown-code-block, #1b1b1c);
    }
    .vibe-tree-row {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
      padding: 2px 6px;
      border-radius: 6px;
      font-size: 12px;
      line-height: 18px;
    }
    .vibe-tree-name {
      overflow: hidden;
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
      font-size: 11.5px;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vibe-tree-note {
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      line-height: 16px;
      white-space: nowrap;
    }
    .vibe-log {
      box-sizing: border-box;
      max-height: 280px;
      margin-top: 12px;
      padding: 10px 12px;
      overflow: auto;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      border-radius: var(--dsw-radius-md, 12px);
      background: var(--dsw-alias-markdown-code-block, #1b1b1c);
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
      font-size: 11.5px;
      line-height: 18px;
      white-space: pre-wrap;
      word-break: break-all;
    }
    .vibe-log-empty { color: var(--dsw-alias-label-caption, #81858c); }
    .vibe-log-line { opacity: 0.92; }

    /* ---------- 滚动条（项目块自己的滚动容器，跟随 DSH 细滚动条） ---------- */
    .vibe-tree,
    .vibe-log { scrollbar-width: thin; scrollbar-color: var(--dsw-alias-scrollbar-bg-l2, #545557) transparent; }
    .vibe-tree::-webkit-scrollbar,
    .vibe-log::-webkit-scrollbar { width: 5px; height: 5px; }
    .vibe-tree::-webkit-scrollbar-thumb,
    .vibe-log::-webkit-scrollbar-thumb { border-radius: 999px; background: var(--dsw-alias-scrollbar-bg-l2, #545557); }
    .vibe-tree::-webkit-scrollbar-thumb:hover,
    .vibe-log::-webkit-scrollbar-thumb:hover { background: var(--dsw-alias-scrollbar-hover-l2, #65676b); }
    .vibe-tree::-webkit-scrollbar-track,
    .vibe-log::-webkit-scrollbar-track { background: transparent; }

    /* ---------- 项目工作台（R-28；v0.19.1 起单页 + 差异子页：状态块 / 区块标题） ----------
     * v0.24.1：上排两栏 = 状态块 + 待办块（待办不再整宽），插件事实块移到「设置」页。
     * 待办栏已移除（用户明确「暂时不需要」）：状态块单列占满，待办清单样式一并退役。 */
    .vibe-ws-section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 8px;
    }
    .vibe-ws-diff-line {
      margin: 0;
      color: var(--dsw-alias-label-tertiary, #adb2b8);
      font-size: 13px;
      line-height: 20px;
    }
    .vibe-ws-block {
      box-sizing: border-box;
      min-width: 0;
      padding: 14px 16px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      border-radius: var(--dsw-radius-lg, 16px);
      background: var(--dsw-alias-bg-layer-1, #232324);
    }
    .vibe-ws-block-head { display: flex; align-items: center; gap: 8px; }
    /* v0.24.1：事实块（设置页）里「标题 + 摘要行」的间距。 */
    .vibe-ws-block .vibe-summary { margin-top: 8px; }
    .vibe-ws-rows { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; }
    .vibe-ws-row {
      display: grid;
      grid-template-columns: max-content minmax(0, 1fr);
      gap: 12px;
      font-size: 13px;
      line-height: 20px;
    }
    .vibe-ws-row-key { color: var(--dsw-alias-label-tertiary, #adb2b8); white-space: nowrap; }
    .vibe-ws-row-value {
      min-width: 0;
      overflow-wrap: anywhere;
      color: var(--dsw-alias-label-primary, #f9fafb);
    }
    .vibe-ws-list { display: flex; flex-direction: column; gap: 4px; margin: 0; padding-left: 16px; }
    .vibe-ws-risk-text { margin-left: 6px; }
    .vibe-ws-empty {
      margin-top: 10px;
      color: var(--dsw-alias-label-tertiary, #adb2b8);
      font-size: 13px;
      line-height: 20px;
    }
    .vibe-ws-hint {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      margin-top: 12px;
      padding-top: 10px;
      border-top: 0.5px dashed var(--dsw-alias-border-l3, #ffffff29);
      color: var(--dsw-alias-label-tertiary, #adb2b8);
      font-size: 12px;
      line-height: 18px;
    }
    .vibe-ws-section { margin-top: 16px; }
    /* R-34（提案 0034）：设置页「MCP」区块 —— server 勾选列表与动作行（复用 .vibe-check-row，不新增颜色）。 */
    .vibe-mcp-list { display: flex; flex-direction: column; gap: 2px; margin-top: 10px; }
    .vibe-mcp-list .vibe-field-hint { margin-top: 2px; }
    .vibe-mcp-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }

    /* v0.85.0（画布标注 settings-page）：设置弹层的 Tab 分栏。
       轨道复用 DSH 分段控件口径（layer-1 底 + layer-3 选中胶囊 + 0.5px 描边），
       一次只渲染一个模块；面板里的第一个区块不再额外吃顶部间距。 */
    .vibe-ws-tabs {
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 2px;
      margin: 4px 0 12px;
      padding: 2px;
      border-radius: var(--dsw-radius-md, 12px);
      background: var(--dsw-alias-bg-layer-1, #232324);
    }
    .vibe-ws-tab {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      height: 28px;
      padding: 0 12px;
      border: 0;
      border-radius: var(--dsw-radius-sm, 8px);
      background: transparent;
      color: var(--dsw-alias-label-tertiary, #adb2b8);
      font: inherit;
      font-size: 12px;
      line-height: 18px;
      white-space: nowrap;
      cursor: pointer;
      transition: color var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1)),
        background var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1));
    }
    @media (hover: hover) {
      .vibe-ws-tab:hover[data-active="false"] { color: var(--dsw-alias-label-primary, #f9fafb); }
    }
    .vibe-ws-tab[data-active="true"] {
      background: var(--dsw-alias-bg-layer-3, #353638);
      box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-l3, #ffffff29);
      color: var(--dsw-alias-label-primary, #f9fafb);
      cursor: default;
    }
    .vibe-ws-tab:focus-visible {
      outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #7aaaff));
      outline-offset: 2px;
    }
    .vibe-ws-panel > :first-child { margin-top: 0; }

    /* v0.23.0（R-29 段二）：功能图页 —— 分栏 / 能力分组 / 单元卡 / 选中详情。 */
    .vibe-ws-actions { display: flex; flex-wrap: wrap; gap: 8px; margin: 4px 0 12px; }
    .vibe-mod-summary {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 12px;
      padding: 10px 12px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      border-radius: var(--dsw-radius-md, 12px);
      background: var(--dsw-alias-bg-layer-1, #232324);
      font-size: 12px;
      line-height: 18px;
    }
    .vibe-mod-summary-main { color: var(--dsw-alias-label-primary, #f9fafb); font-weight: 500; }
    .vibe-mod-summary-coverage { color: var(--dsw-alias-label-secondary, #cfd3d8); }
    .vibe-mod-summary-fresh { color: var(--dsw-alias-label-caption, #81858c); }
    .vibe-mod-summary-fresh[data-vibe-modules-stale='true'] { color: var(--dsw-alias-label-warning, #d9a04a); }
    .vibe-mod-board {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 12px;
      margin-top: 12px;
      align-items: start;
    }
    .vibe-mod-side {
      display: flex;
      flex-direction: column;
      gap: 10px;
      min-width: 0;
    }
    .vibe-mod-side-title {
      margin: 0;
      font-size: 12px;
      line-height: 18px;
      font-weight: 600;
      color: var(--dsw-alias-label-caption, #81858c);
      text-transform: none;
    }
    .vibe-mod-cap { display: flex; flex-direction: column; gap: 6px; }
    .vibe-mod-cap-title {
      margin: 0;
      font-size: 12px;
      line-height: 18px;
      font-weight: 500;
      color: var(--dsw-alias-label-secondary, #cfd3d8);
    }
    .vibe-mod-cards { display: flex; flex-direction: column; gap: 6px; }
    .vibe-mod-card {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 10px 12px;
      text-align: left;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      border-radius: var(--dsw-radius-md, 12px);
      background: var(--dsw-alias-bg-layer-1, #232324);
      color: inherit;
      cursor: pointer;
    }
    .vibe-mod-card:hover { border-color: var(--dsw-alias-border-l2, #ffffff24); }
    .vibe-mod-card[data-active='true'] {
      border-color: var(--dsw-alias-brand-primary, #4d6bfe);
      background: var(--dsw-alias-bg-layer-2, #2a2a2c);
    }
    .vibe-mod-id { font-size: 13px; line-height: 18px; font-weight: 500; color: var(--dsw-alias-label-primary, #f9fafb); }
    .vibe-mod-when { font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary, #cfd3d8); overflow-wrap: anywhere; }
    .vibe-mod-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .vibe-mod-badge {
      padding: 0 6px;
      border-radius: 999px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      font-size: 11px;
      line-height: 16px;
      color: var(--dsw-alias-label-caption, #81858c);
    }
    .vibe-mod-badge[data-badge='stub'] { color: var(--dsw-alias-label-warning, #d9a04a); }
    .vibe-mod-deps { font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-caption, #81858c); }
    /* v0.23.6：功能图页的纵向布局 = 可滚看板 + 底部固定详情卡（卡片是滚动层之外的兄弟节点）。 */
    .vibe-mod-shell {
      display: flex;
      flex: 1 1 auto;
      flex-direction: column;
      height: 100%;
      min-height: 0;
    }
    .vibe-mod-dock {
      box-sizing: border-box;
      flex: 0 0 auto;
      padding: 10px clamp(20px, 4vw, 48px) 16px;
      border-top: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
    }
    .vibe-mod-shell > .vibe-root { padding-bottom: 24px; }
    .vibe-mod-detail {
      margin-top: 12px;
      padding: 12px 14px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      border-radius: var(--dsw-radius-md, 12px);
      background: var(--dsw-alias-bg-layer-1, #232324);
    }
    .vibe-mod-dock .vibe-mod-detail { margin-top: 0; }
    .vibe-mod-detail[data-collapsed='true'] { padding-top: 10px; padding-bottom: 10px; }
    .vibe-mod-detail-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
    }
    .vibe-mod-detail[data-collapsed='true'] .vibe-mod-detail-head { align-items: center; }
    .vibe-mod-detail-head-main {
      display: flex;
      flex: 1 1 auto;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
    }
    .vibe-mod-detail-toggle {
      box-sizing: border-box;
      display: inline-flex;
      flex: 0 0 auto;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      padding: 0;
      border: 0;
      border-radius: var(--dsw-radius-sm, 8px);
      background: transparent;
      color: var(--dsw-alias-label-tertiary, #adb2b8);
      cursor: pointer;
      transition: background var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1)),
        color var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1));
    }
    @media (hover: hover) {
      .vibe-mod-detail-toggle:hover {
        background: var(--dsw-alias-interactive-bg-hover, #ffffff14);
        color: var(--dsw-alias-label-primary, #f9fafb);
      }
    }
    .vibe-mod-detail-toggle:focus-visible {
      outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #7aaaff));
      outline-offset: 2px;
    }
    .vibe-mod-detail-body {
      max-height: 30vh;
      margin-top: 10px;
      overflow: hidden auto;
      scrollbar-width: thin;
      scrollbar-color: var(--dsw-alias-scrollbar-bg-l2, #545557) transparent;
    }
    .vibe-mod-detail-body::-webkit-scrollbar { width: 5px; height: 5px; }
    .vibe-mod-detail-body::-webkit-scrollbar-thumb { border-radius: 999px; background: var(--dsw-alias-scrollbar-bg-l2, #545557); }
    .vibe-mod-detail-body::-webkit-scrollbar-thumb:hover { background: var(--dsw-alias-scrollbar-hover-l2, #65676b); }
    .vibe-mod-detail-body::-webkit-scrollbar-track { background: transparent; }
    /* ---------- 工作台主页（R-70 / 提案 0066）：跨项目待办 + 运行中会话 + 全部项目 ---------- */
    /* 稿子 .vibe-studio/sketch/vibe-studio-workbench.html 的设计宽度是 1280（标注 a-4）：
       只放宽工作台这一页，其他 .vibe-page 仍是 960，别把设置页 / 任务页一起拉宽。
       v0.62.1：这一页同时是**尺寸容器**。宿主把插件页放进宽度可调的面板里，而 @media 量的是
       整个窗口——面板被拖窄时窗口没变，原来永远不会走到「堆叠」那一步，左栏被压到几十像素、
       待办行折成两行（用户截图）。container-type 让下面的 @container 按**页面自身宽度**判断。 */
    .vibe-page.vibe-wb { max-width: 1280px; container-type: inline-size; }
    .vibe-wb-main {
      display: grid;
      /* v0.62.1：待办列 400 → 440（用户「稍微加宽待办的模块长度」）。440 只在放得下两栏时生效：
         容器 ≤ 900 会走下面的堆叠，那时待办吃满一列，比 440 更宽。 */
      grid-template-columns: minmax(0, 1fr) 440px;
      grid-template-areas: "rail todos";
      align-items: start;
      gap: 24px;
      margin-top: 16px;
    }
    .vibe-wb-col--todos { grid-area: todos; min-width: 0; }
    .vibe-wb-col--rail { grid-area: rail; display: flex; flex-direction: column; gap: 24px; min-width: 0; }
    @media (max-width: 1023px) {
      .vibe-wb-main { grid-template-columns: minmax(0, 1fr); grid-template-areas: "todos" "rail"; }
    }
    /* v0.62.1：面板窄于 900 → 待办在上（吃满一列）、正在运行 / 全部项目在下。
       两栏在 900 以下时左栏只剩几十像素（截图里左栏被裁就是这个），堆叠后两栏都是完整宽度。 */
    @container (max-width: 900px) {
      .vibe-wb-main { grid-template-columns: minmax(0, 1fr); grid-template-areas: "todos" "rail"; }
    }
    .vibe-wb-block { min-width: 0; }
    .vibe-wb-block-head { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
    .vibe-wb-block-actions { margin-left: auto; display: flex; align-items: center; gap: 8px; }
    .vibe-wb-count {
      color: var(--dsw-alias-label-caption, #8b8f96);
      font-size: 11px;
      line-height: 16px;
    }
    .vibe-wb-group { margin-top: 12px; }
    .vibe-wb-group-head {
      display: flex;
      align-items: baseline;
      gap: 8px;
      margin-bottom: 4px;
      color: var(--dsw-alias-label-caption, #8b8f96);
      font-size: 11px;
      line-height: 16px;
      font-weight: 500;
    }
    .vibe-wb-rows {
      margin: 8px 0 0;
      padding: 0;
      list-style: none;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
      border-radius: var(--dsw-radius-md, 12px);
      background: var(--dsw-alias-bg-layer-2, #202124);
      overflow: hidden;
    }
    .vibe-wb-rows > li + li { border-top: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f); }
    .vibe-wb-row {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      padding: 8px 12px;
      /* 行内文字（尤其 .vibe-wb-row-title）不写 font-size，靠继承正文档 13/20。
         页根带 .vibe-root 才有这个基数；这里再钉一遍，宿主换了外层字号也不会把行标题放大（a-4）。 */
      font-size: 13px;
      line-height: 20px;
    }
    .vibe-wb-row--button {
      width: 100%;
      border: 0;
      background: transparent;
      color: inherit;
      font: inherit;
      text-align: left;
      cursor: pointer;
      transition: background 0.16s ease;
    }
    @media (hover: hover) {
      .vibe-wb-row--button:hover { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); }
    }
    .vibe-wb-row--button:active { background: var(--dsw-alias-interactive-bg-active, #ffffff24); }
    .vibe-wb-row--button:focus-visible {
      outline: 2px solid var(--dsw-focus-ring-color, #7aaaff);
      outline-offset: -2px;
    }
    /* v0.58.0（R-74 / 提案 0070）：待办行的标题区本身就是「打开任务详情」的按钮。
       行容器不再给左右内边距，改由按钮吃满（点行即开详情）；快动作按钮与它并列、不嵌套。
       v0.62.1（用户反馈「每一个待办都只显示一行，不要第二行」）：这一行**钉死一行**——
       标题（过长省略）/ 项目名 / 快动作按钮三项并排。原来 .vibe-wb-row（flex-wrap: wrap）
       和 .vibe-wb-row-main（也是 wrap）两层都会折行，400px 待办列里按钮和项目名各折一行，
       于是同一个列表里能同时看到「标题+项目名 / 按钮」和「标题 / 项目名+按钮」两种折法。 */
    .vibe-wb-row--todo { padding-left: 0; padding-right: 8px; gap: 8px; flex-wrap: nowrap; }
    /* 快动作按钮不参与收缩（不换行、不压字），宽度不够时让标题与项目名去省略。 */
    .vibe-wb-row--todo > .vibe-btn { flex: 0 0 auto; white-space: nowrap; }
    .vibe-wb-row-main {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      flex: 1 1 auto;
      flex-wrap: nowrap;
      gap: 8px;
      min-width: 0;
      padding: 8px 12px;
      border: 0;
      border-radius: var(--dsw-radius-md, 12px);
      background: transparent;
      color: inherit;
      font: inherit;
      text-align: left;
      cursor: pointer;
      transition: background 0.16s ease;
    }
    @media (hover: hover) {
      .vibe-wb-row-main:hover { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); }
    }
    .vibe-wb-row-main:active { background: var(--dsw-alias-interactive-bg-active, #ffffff24); }
    .vibe-wb-row-main:focus-visible {
      outline: 2px solid var(--dsw-focus-ring-color, #7aaaff);
      outline-offset: -2px;
    }
    .vibe-wb-row--quiet { color: var(--dsw-alias-label-secondary, #b6bcc5); }
    .vibe-wb-row-title {
      flex: 1 1 160px;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    /* v0.62.1：项目名也允许被压缩 + 省略号——它和标题同处一行，空间不够时先由这两段文字让位，
       快动作按钮保持完整（窄左栏里的会话 / 项目行同样受益：名字不再顶出容器）。 */
    .vibe-wb-row-project {
      flex: 0 1 auto;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      color: var(--dsw-alias-label-caption, #8b8f96);
      font-size: 11px;
      line-height: 16px;
      white-space: nowrap;
    }
    .vibe-wb-row-time {
      color: var(--dsw-alias-label-caption, #8b8f96);
      font-size: 11px;
      line-height: 16px;
      white-space: nowrap;
    }
    .vibe-wb-row-path {
      flex: 1 1 100%;
      color: var(--dsw-alias-label-caption, #8b8f96);
      font-size: 11px;
      line-height: 16px;
      overflow-wrap: anywhere;
    }
    .vibe-wb-go {
      margin-left: auto;
      color: var(--dsw-alias-label-secondary, #b6bcc5);
      font-size: 11px;
      line-height: 16px;
      white-space: nowrap;
    }
    @media (hover: hover) {
      .vibe-wb-row--button:hover .vibe-wb-go { color: var(--dsw-alias-label-primary, #f1f2f4); }
    }
    /* v0.67.0（R-80 / 提案 0076）：行首状态点沿用 DSH 官方会话列表语义——
       ongoing 是旋转环（label-tertiary），warning / done / error / idle 是实心点；
       颜色只消费宿主令牌并带 fallback，不写死主题色（D22 / INV-4）。 */
    .vibe-wb-state {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex: 0 0 auto;
      width: 14px;
      height: 14px;
      color: var(--dsw-alias-label-tertiary, #8b8f96);
    }
    .vibe-wb-state[data-state='warning'] { color: var(--dsw-alias-state-warn-primary, #f5b83d); }
    .vibe-wb-state[data-state='done'] { color: var(--dsw-alias-state-success-primary, #4ed17e); }
    .vibe-wb-state[data-state='error'] { color: var(--dsw-alias-state-error-primary, #f06a6a); }
    .vibe-wb-state[data-state='idle'] { color: var(--dsw-alias-state-idle-primary, #8b8f96); }
    .vibe-wb-state-core {
      display: block;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: currentColor;
    }
    /* 运行中不用实心点，跟官方一样是一圈「呼吸」的旋转环。 */
    .vibe-wb-state[data-state='ongoing'] .vibe-wb-state-core {
      width: 10px;
      height: 10px;
      background: transparent;
      border: 1.5px solid currentColor;
      border-right-color: transparent;
      animation: vibe-wb-state-spin 1.5s linear infinite;
    }
    @keyframes vibe-wb-state-spin { to { transform: rotate(360deg); } }
    /* 时间线进度条：与官方 timeline 的 Progress 同款分段（done 绿 / active 蓝 / pending 底色 / blocked 斜纹），
       夹在会话名与项目名之间；没有时间线时 DOM 里根本没有这个元素（R-80）。 */
    .vibe-wb-progress {
      display: flex;
      flex: 0 1 clamp(56px, 22%, 112px);
      min-width: 56px;
      height: 6px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
      border-radius: 8px;
      background: var(--dsw-alias-bg-layer-1, #17181a);
      overflow: hidden;
      isolation: isolate;
    }
    .vibe-wb-progress > span {
      display: block;
      flex: none;
      height: 100%;
      transition: width 320ms cubic-bezier(0.2, 0.8, 0.2, 1);
    }
    .vibe-wb-progress > [data-part='done'] { background: var(--dsw-alias-state-success-primary, #4ed17e); }
    .vibe-wb-progress > [data-part='active'] {
      background: var(--dsw-alias-state-business-primary, var(--dsw-alias-link, #7aaaff));
    }
    .vibe-wb-progress > [data-part='pending'] { background: var(--dsw-alias-bg-base, #121316); }
    .vibe-wb-progress > [data-part='blocked'] {
      background: repeating-linear-gradient(
        135deg,
        color-mix(in srgb, var(--dsw-alias-label-secondary, #b6bcc5) 22%, var(--dsw-alias-bg-base, #121316)) 0 3px,
        var(--dsw-alias-bg-base, #121316) 3px 6px
      );
    }
    .vibe-wb-progress-fill { background: var(--dsw-alias-link, #7aaaff); }
    .vibe-wb-code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
      color: var(--dsw-alias-label-caption, #8b8f96);
    }
    .vibe-wb-toggle {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      width: 100%;
      height: 36px;
      margin-top: 12px;
      padding: 0 12px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
      border-radius: var(--dsw-radius-sm, 8px);
      background: transparent;
      color: var(--dsw-alias-label-secondary, #b6bcc5);
      font: inherit;
      font-size: 13px;
      cursor: pointer;
      transition: background 0.16s ease, color 0.16s ease;
    }
    @media (hover: hover) {
      .vibe-wb-toggle:hover { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); color: var(--dsw-alias-label-primary, #f1f2f4); }
    }
    .vibe-wb-toggle:active { background: var(--dsw-alias-interactive-bg-active, #ffffff24); }
    .vibe-wb-toggle:focus-visible {
      outline: 2px solid var(--dsw-focus-ring-color, #7aaaff);
      outline-offset: 2px;
    }
    .vibe-wb-toggle-hint { display: inline-flex; align-items: center; gap: 4px; color: var(--dsw-alias-label-caption, #8b8f96); font-size: 11px; }
    /* ---------- 拖动态（R-85 / 提案 0081，稿子 vibe-studio-workbench--task-drag.html） ----------
       ① 拖动中的项目行：整行变淡 + 虚线内框 + grabbing（行高不变，列表不抖）；
       ② 待办块在拖动期间换成居中投放区（A1「替换」）：板内容整块不渲染，投放区在流内用 min-height 撑住，
          松手取消后板原样回来。指针进入待办区 → 虚线变实线 + 底色加深。
       颜色全走宿主令牌（D22），底色用带透明度的 currentColor 近似稿子的 #ffffff05 / #7aaaff14。 */
    .vibe-wb-row--project[data-dragging='true'] {
      opacity: 0.55;
      box-shadow: inset 0 0 0 1px var(--dsw-alias-link, #7aaaff);
      cursor: grabbing;
    }
    /* 拖动中徽标：只是提示「这一行正在被拖」，不改行高（.vibe-badge 自带 18px 高度）。 */
    .vibe-wb-drag-badge {
      background: color-mix(in srgb, var(--dsw-alias-link, #7aaaff) 22%, transparent);
      color: var(--dsw-alias-link, #7aaaff);
    }
    .vibe-wb-dropzone {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 360px;
      margin-top: 12px;
      padding: 24px;
      border: 1px dashed var(--dsw-alias-link, #7aaaff);
      border-radius: var(--dsw-radius-l, 12px);
      background: color-mix(in srgb, var(--dsw-alias-link, #7aaaff) 6%, transparent);
      color: var(--dsw-alias-link, #7aaaff);
      text-align: center;
      transition: background 160ms ease, border-color 160ms ease;
    }
    .vibe-wb-dropzone[data-vibe-wb-dropzone='over'] {
      border-style: solid;
      background: color-mix(in srgb, var(--dsw-alias-link, #7aaaff) 14%, transparent);
    }
    .vibe-wb-dropzone-illustration { width: 96px; height: 72px; }
    .vibe-wb-dropzone-title {
      margin: 0;
      color: var(--dsw-alias-label-primary, #f1f2f4);
      font-size: 15px;
      line-height: 22px;
      font-weight: 500;
    }
    .vibe-wb-dropzone-desc {
      margin: 0;
      color: var(--dsw-alias-label-secondary, #b6bcc5);
      font-size: 13px;
      line-height: 20px;
    }
    .vibe-wb-dropzone-project { color: var(--dsw-alias-label-primary, #f1f2f4); font-weight: 500; }
    .vibe-wb-dropzone-hint {
      margin: 4px 0 0;
      color: var(--dsw-alias-label-caption, #8b8f96);
      font-size: 11px;
      line-height: 16px;
    }
    .vibe-wb-field { display: grid; gap: 4px; margin-top: 12px; }
    .vibe-wb-textarea {
      height: auto;
      min-height: 96px;
      padding: 8px;
      resize: vertical;
      font: inherit;
    }
    .vibe-wb-dialog-foot { display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; }

    /* 弹层壳（新建 / 项目详情 / 设置 / 功能图共用；状态页稿见 .vibe-studio/sketch/） */
    .vibe-overlay {
      position: fixed;
      inset: 0;
      z-index: 40;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .vibe-overlay-scrim { position: absolute; inset: 0; background: #000000a6; }
    .vibe-overlay-card {
      position: relative;
      width: 880px;
      max-width: 100%;
      max-height: 100%;
      overflow: auto;
      padding: 16px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
      border-radius: var(--dsw-radius-xl, 20px);
      background: var(--dsw-alias-settings-card-fill, #2c2c2e);
      color: var(--dsw-alias-label-primary, #f1f2f4);
      box-shadow: 0 24px 64px #00000080;
    }
    .vibe-overlay-card--narrow { width: 560px; }
    .vibe-overlay-card--page { width: 960px; }
    /* v0.55.0（R-71 / 提案 0067）：看板档——定宽定高，卡片自己当纵向 flex 容器，
       内容区（.vibe-root）吃满剩余高度；抽屉的绝对定位基准也是这张卡片。 */
    .vibe-overlay-card--board {
      display: flex;
      flex-direction: column;
      width: min(1280px, 100%);
      height: min(86vh, 100%);
      max-height: 100%;
      overflow: hidden;
    }
    /* v0.58.0（R-74 / 提案 0070）：单条任务详情档——高度定死，内容区（.vibe-root）当唯一滚动容器。
       详情本体是看板抽屉那个组件（TaskDetail），复位规则在 tasks 样式块（.vibe-overlay-card--detail .vibe-task-drawer）。 */
    .vibe-overlay-card--detail {
      display: flex;
      flex-direction: column;
      width: min(640px, 100%);
      height: min(86vh, 100%);
      max-height: 100%;
      overflow: hidden;
    }
    .vibe-overlay-head { display: flex; align-items: center; gap: 8px; }
    .vibe-overlay-head .vibe-section-title { margin: 0; }
    .vibe-overlay-head .vibe-btn { margin-left: auto; }
    .vibe-overlay-body { margin-top: 8px; }
    .vibe-toast {
      position: fixed;
      left: 50%;
      bottom: 24px;
      z-index: 60;
      transform: translateX(-50%);
      padding: 8px 16px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
      border-radius: 999px;
      background: rgba(32, 33, 36, 0.96);
      color: var(--dsw-alias-label-primary, #f1f2f4);
      font-size: 13px;
      line-height: 20px;
      box-shadow: 0 8px 24px #00000080;
    }
    @media (prefers-reduced-motion: reduce) {
      .vibe-wb-row--button, .vibe-wb-row-main, .vibe-wb-toggle { transition: none; }
      .vibe-wb-state[data-state='ongoing'] .vibe-wb-state-core { animation: none; }
      .vibe-wb-progress > span { transition: none; }
      .vibe-toast { transition: none; }
    }

    `

    registerStyleBlock('projects', PROJECTS_STYLES)

    // ==== src/client/capabilities/projects/view/components.js ====
    /**
     * dsh-vibe-studio — client View：projects 能力专属组件（只负责画出来）
     *
     * v0.16.0（R-22 / 路径 A1）把通用组件（Badge / Icon / PanelIcon / EmptyState / Field / Select /
     * NoticeBar / WarningBar / ErrorBox / Toggle）上移到 kernel/ui.js（v0.59.0 起 PanelSettingsButton 已退役）；
     * 本文件只留项目能力专属组件与辅助函数（项目卡 / 候选目录 / 模板下拉 / 技能多选 / 计划文件行 /
     * 日志 / 交接提示 / 步骤指示 / 模式切换）——**函数名逐字不变**，调用点无需改动。
     *
     * 全部是函数组件 + React.createElement（无 JSX，未接编译链）；不取数、不发请求、不读宿主服务。
     * 排版 / 颜色走 theme.js 的 `vibe-` 类名（DSH 设计令牌），本文件不写颜色值。
     * 文案只做展示，错误文案与提示分别来自 Model 的 errorMessageOf / errorHintOf。
     */

    /**
     * 一张项目卡：显示名 / 模板与 id / 绝对路径 / 状态；最近创建或纳管的带「最近」标记。
     * 卡片本体是原生 <button>（列表语义留在外层 <li>）→ 打开项目详情子页（R-12），
     * Enter / 空格由 button 原生处理；View 只发「打开某个路径」的意图，取数与页面切换由组合根 / ViewModel 负责。
     */
    function ProjectCard(props) {
      const project = props.project
      const meta = stateMeta(project.state)
      return h('li', { className: 'vibe-card-item' },
        h('button', {
          type: 'button',
          className: 'vibe-card',
          title: '查看项目详情',
          'aria-label': '查看项目详情：' + project.displayName,
          'data-vibe-project': project.path,
          onClick() {
            if (typeof props.onOpen === 'function') props.onOpen(project.path)
          },
        },
          h('div', { className: 'vibe-card-top' },
            h('div', { className: 'vibe-card-name', title: project.displayName }, project.displayName),
            project.recent === true
              ? h(Badge, { tone: 'muted', title: '最近创建或纳管（来自本机缓存；配置扫描目录后可长期列出）' }, '最近')
              : null,
            h(Badge, { tone: meta.tone, title: '项目状态：' + meta.label }, meta.label),
          ),
          h('div', { className: 'vibe-card-meta' },
            h('span', { className: 'vibe-mono' }, project.template === '' ? '未知模板' : project.template),
            h('span', { 'aria-hidden': 'true' }, '·'),
            h('code', { className: 'vibe-code' }, project.id),
          ),
          h('div', { className: 'vibe-card-path', title: project.path }, project.path),
        ),
      )
    }

    /**
     * 候选目录列表（host 扫出的「既有但未纳管」目录，R-10）。
     * 点某一项把它的绝对路径填进表单；判定谁是项目仍由 host/引擎负责，这里只是选择器。
     */
    function CandidateList(props) {
      const candidates = Array.isArray(props.candidates) ? props.candidates : []
      const selected = asString(props.selected)
      if (candidates.length === 0) {
        return h('div', { className: 'vibe-candidate-hint', 'data-vibe-candidates': '0' },
          '扫描目录下没有可纳管的候选目录（或 profile 里没配 config.projectParent）；可在下面直接填写目标目录的绝对路径。')
      }
      return h('div', { className: 'vibe-candidates', 'data-vibe-candidates': String(candidates.length) },
        candidates.map((candidate) => h('button', {
          key: candidate.path,
          type: 'button',
          className: 'vibe-candidate',
          'data-active': candidate.path === selected ? 'true' : 'false',
          'data-vibe-candidate': candidate.path,
          title: candidate.path,
          onClick: () => props.onSelect(candidate.path),
        },
          h('span', { className: 'vibe-candidate-name' }, candidate.dirName),
          h('span', { className: 'vibe-candidate-path' }, candidate.path),
        )),
      )
    }

    /** 模板下拉：值空表示用引擎默认模板；templates 来自 GET /projects（只读，INV-1）。 */
    function TemplateSelect(props) {
      const templates = Array.isArray(props.templates) ? props.templates : []
      if (templates.length === 0) return null
      const options = templates.map((template) => ({
        value: template.id,
        label: template.label + '（' + template.id + '）',
      }))
      const value = asString(props.value) === '' ? templates[0].id : props.value
      return h(Select, {
        field: 'template',
        label: '模板',
        value,
        options,
        hint: props.hint,
        onChange: props.onChange,
      })
    }

    /** 技能多选（选项来自 GET /projects 的 skills；复制与落点由引擎决定，面板只收集选择）。 */
    function SkillPicker(props) {
      const skills = Array.isArray(props.skills) ? props.skills : []
      const selected = Array.isArray(props.selected) ? props.selected : []
      const label = asString(props.label) || '技能'
      if (skills.length === 0) {
        return h('div', { className: 'vibe-field', 'data-vibe-skills': '0' },
          h('span', { className: 'vibe-field-label' }, label),
          h('span', { className: 'vibe-field-hint' }, '当前模板没有可选的技能。'),
        )
      }
      return h('div', { className: 'vibe-field', 'data-vibe-skills': String(skills.length) },
        h('span', { className: 'vibe-field-label' }, label),
        skills.map((skill) => h('label', { key: skill.id, className: 'vibe-check-row' },
          h('input', {
            type: 'checkbox',
            className: 'vibe-check',
            'data-vibe-skill': skill.id,
            checked: selected.includes(skill.id),
            onChange(event) {
              const target = event !== null && typeof event === 'object' ? event.target : undefined
              props.onToggle(skill.id, target !== undefined && target !== null ? target.checked === true : event === true)
            },
          }),
          h('span', null,
            h('span', { className: 'vibe-check-label' }, skill.name),
            skill.description === '' ? null : h('div', { className: 'vibe-field-hint' }, skill.description),
          ),
        )),
        props.hint === undefined || props.hint === '' ? null : h('span', { className: 'vibe-field-hint' }, props.hint),
      )
    }

    /** manifest 动作 → 一句话（write / update / skip）。 */
    function manifestSummaryOf(action) {
      if (action === 'update') return '更新 vibe-studio.json（合并 skills）'
      if (action === 'write') return '写入 vibe-studio.json'
      return '已存在，跳过（零覆盖）'
    }

    /** 计划文件树（拍平行 + 缩进；目录行只有名字）。 */
    function PlanFileRows(props) {
      const rows = Array.isArray(props.rows) ? props.rows : []
      if (rows.length === 0) {
        return h('div', { className: 'vibe-tree' }, h('div', { className: 'vibe-log-empty' }, '（计划里没有文件）'))
      }
      return h('div', { className: 'vibe-tree', role: 'list', 'data-vibe-plan-rows': String(rows.length) },
        rows.map((row) => h('div', {
          key: row.key,
          className: 'vibe-tree-row',
          style: { paddingLeft: 6 + row.depth * 14 },
          role: 'listitem',
          'data-vibe-row': row.path,
        },
          h('span', { className: 'vibe-tree-name' }, row.isDir ? row.name + '/' : row.name),
          row.label === '' ? null : h(Badge, { tone: row.tone, title: row.reason === '' ? row.label : row.reason }, row.label),
          row.reason === '' ? null : h('span', { className: 'vibe-tree-note' }, row.reason),
        )),
      )
    }

    /** 任务日志：只读、只追加、自动滚到底；行数由 ViewModel 截断（INV-6）。 */
    function LogPanel(props) {
      const lines = Array.isArray(props.lines) ? props.lines : []
      const boxRef = useRef(null)
      const count = lines.length
      useEffect(() => {
        const node = boxRef.current
        if (node !== null && node !== undefined && typeof node.scrollHeight === 'number') {
          node.scrollTop = node.scrollHeight
        }
      }, [count])
      return h('div', {
        className: 'vibe-log',
        ref: boxRef,
        role: 'log',
        'aria-live': 'polite',
        'data-vibe-log': String(count),
      },
        count === 0
          ? h('div', { className: 'vibe-log-empty' }, '（暂无日志）')
          : lines.map((line, index) => h('div', { key: 'line-' + String(index), className: 'vibe-log-line' }, line)),
      )
    }

    /** 会话交接提示（R-11）：成功 / 降级各一句话；「打开交接会话」按钮由子页决定放哪。 */
    function HandoverNotice(props) {
      const handover = props.handover
      if (handover === null || handover === undefined) return null
      if (handover.delivered !== true) {
        return h(WarningBar, { warnings: ['未交接：' + handoverIssueOf(handover)] })
      }
      const sessionId = handoverSessionOf(handover)
      const opened = props.opened === true
      return h(NoticeBar, { tone: 'ok' },
        '已交接给会话 ' + sessionId + (opened ? '，正在打开…' : '（可在左栏会话列表打开）') + '。')
    }

    /** 三步指示：创建页是「填表 → 计划预览 → 执行日志」，纳管页换成同名三步。 */
    function Stepper(props) {
      const step = typeof props.step === 'number' && props.step > 0 ? props.step : 1
      const items = Array.isArray(props.items) && props.items.length > 0
        ? props.items
        : ['填表', '计划预览', '执行日志']
      const nodes = []
      for (let index = 0; index < items.length; index += 1) {
        if (index > 0) nodes.push(h('span', { key: 'arrow-' + String(index), className: 'vibe-step-arrow', 'aria-hidden': 'true' }, '›'))
        nodes.push(h('span', {
          key: 'step-' + String(index),
          className: 'vibe-step',
          'data-active': index + 1 === step ? 'true' : 'false',
        }, items[index]))
      }
      return h('div', { className: 'vibe-steps', 'data-vibe-step': String(step) }, nodes)
    }

    /**
     * 创建 / 纳管模式切换（v0.14.0 入口合并）。
     *
     * 主页把「新建项目」「纳管已有项目」两个按钮合并成一个「新建项目」入口后，两套向导仍在同一处并列可达：
     * 创建子页 / 纳管子页各自的页头都放这个分段控件，点另一个模式只切页（重置向导由组合根负责）。
     * 当前模式那一段没有 onClick（点了不会清空已填内容）。
     */
    function PageSwitch(props) {
      const active = asString(props.active)
      const item = (page, label, handler) => h('button', {
        type: 'button',
        role: 'tab',
        className: 'vibe-switch-item',
        'data-vibe-switch': page,
        'data-active': active === page ? 'true' : 'false',
        'aria-selected': active === page ? 'true' : 'false',
        onClick: active === page ? undefined : handler,
      }, label)
      return h('div', { className: 'vibe-switch', role: 'tablist', 'aria-label': '项目入口' },
        item(PAGE_CREATE, '新建项目', props.onCreate),
        item(PAGE_ADOPT, '纳管已有项目', props.onAdopt),
      )
    }

    /** git 动作 → 一句话（plan 里是布尔事实，这里只翻译成中文展示）。 */
    function gitSummaryOf(git) {
      if (git === null || git === undefined || git.enabled !== true) return '不启用（不 init、不写 hook）'
      const parts = []
      parts.push(git.init === true ? 'git init' : '已有 .git')
      parts.push(git.hook === true ? '写提交前检查 hook' : '已有 hook')
      return parts.join(' + ')
    }

    /** 计划摘要里的短摘要串（只用于展示；执行时由 host 重算比对）。 */
    function shortDigestOf(digest) {
      const text = asString(digest)
      return text === '' ? '（无）' : text.slice(0, 12) + '…'
    }

    /** 目标目录（计划缺失时给空串）。 */
    function targetPathOf(plan) {
      return plan === null || plan === undefined ? '' : asString(plan.target)
    }

    /** 当前任务日志行（没有任务时为空数组）。 */
    function logLinesOf(wizard) {
      const job = wizard.job
      return job === null || job === undefined || !Array.isArray(job.lines) ? [] : job.lines
    }

    // ==== src/client/capabilities/projects/view/settings-card.js ====
    /**
     * dsh-vibe-studio — client View：「插件」页里本 bundle 的「项目父目录」配置卡片
     *
     * 只负责画：当前值来自注入的配置 form 快照（ConfigForms.get），动作调用 form.mutate
     * （写 profile 配置由宿主设置服务 / 配置编辑器负责）。不取网络数据、不直接读写宿主文件；
     * 路径规则文案来自 Model（settings-form.js）。
     * 排版 / 颜色走 theme.js 的 `vibe-` 类名（DSH 设计令牌），组件里不写颜色值与内联样式。
     */

    /** 设置服务传输失败 → 一句话（原样带上原因，不吞异常）。 */
    function configErrorTextOf(error) {
      if (error !== null && typeof error === 'object' && typeof error.message === 'string' && error.message !== '') {
        return error.message
      }
      return '未知错误'
    }

    function ProjectParentCard(props) {
      const form = props.form
      const usable = form !== null && form !== undefined
        && typeof form.getSnapshot === 'function'
        && typeof form.subscribe === 'function'
        && typeof form.mutate === 'function'
      const [snapshot, setSnapshot] = useState(() => (usable ? form.getSnapshot() : null))
      useEffect(() => (usable ? form.subscribe(() => setSnapshot(form.getSnapshot())) : undefined), [form])
      const [draft, setDraft] = useState(null)
      const [busy, setBusy] = useState(false)
      const [message, setMessage] = useState('')
      // R-32：任务派单 / 工作树配置与运行时状态（工作树服务不可用时开关灰置）。
      const [taskDraft, setTaskDraft] = useState(null)
      const [taskMessage, setTaskMessage] = useState('')
      const [taskBusy, setTaskBusy] = useState(false)
      const [worktreeStatus, setWorktreeStatus] = useState(null)
      const [statusError, setStatusError] = useState('')
      useEffect(() => {
        let live = true
        const run = async () => {
          try {
            const status = await fetchWorktreeStatus({})
            if (live) setWorktreeStatus(status)
          } catch (error) {
            if (live) {
              setWorktreeStatus({ enabled: false, available: false, service: false, subprocess: false, maxRunningSessions: 8, maxRunningPerProject: 3 })
              setStatusError(configErrorTextOf(error))
            }
          }
        }
        run()
        return () => { live = false }
      }, [])

      if (!usable) {
        return h('div', { className: 'vibe-field-hint', 'data-vibe-config': 'project-parent' },
          '当前页面没有拿到插件配置表单（宿主没有提供服务）；工作台其余功能不受影响。')
      }

      const status = configStatusOf(snapshot)
      const saved = configParentOf(snapshot)
      const value = draft === null ? saved : draft
      const writable = snapshot !== null && snapshot !== undefined && snapshot.writable === true
      const disabled = busy || !writable
      const effectiveTaskSettings = taskDraft === null ? worktreeSettingsOf(snapshot) : taskDraft
      const worktreeReady = worktreeStatus !== null && worktreeStatus.available === true

      const finish = (accepted, shownValue) => {
        setBusy(false)
        setMessage(configMessageOf(accepted, shownValue))
        if (accepted === true) setDraft(null)
      }

      const run = (ops, shownValue) => {
        setBusy(true)
        setMessage('')
        let pending
        try {
          pending = form.mutate(ops, snapshot.revision)
        } catch (error) {
          setBusy(false)
          setMessage('保存失败：' + configErrorTextOf(error))
          return
        }
        Promise.resolve(pending)
          .then((accepted) => finish(accepted, shownValue))
          .catch((error) => {
            setBusy(false)
            setMessage('保存失败：' + configErrorTextOf(error))
          })
      }

      const save = () => {
        const checked = parentPathIssueOf(value)
        if (checked.ok !== true) {
          setMessage(checked.message)
          return
        }
        run(saveParentOpsOf(checked.value), checked.value)
      }

      const clear = () => run(clearParentOpsOf(), '')

      if (status === 'loading') {
        return h('div', { className: 'vibe-field-hint', 'data-vibe-config': 'project-parent', role: 'status' }, '正在读取插件配置…')
      }
      if (status === 'unavailable') {
        return h('div', { className: 'vibe-field-hint', 'data-vibe-config': 'project-parent' },
          '当前 DSH 没有提供本插件的配置表单（需要带插件配置能力的版本）；可在 profile 里直接写 config.projectParent。')
      }

      return h('div', { className: 'vibe-settings', 'data-vibe-config': 'project-parent' },
        h('span', { className: 'vibe-field-label' }, '项目父目录（config.projectParent）'),
        h('input', {
          type: 'text',
          'data-vibe-config-input': CONFIG_FIELD,
          className: 'vibe-input',
          value,
          disabled,
          placeholder: '/Users/me/projects',
          spellCheck: false,
          autoComplete: 'off',
          onChange(event) {
            const target = event !== null && typeof event === 'object' ? event.target : undefined
            setDraft(target !== undefined && target !== null ? asString(target.value) : asString(event))
            setMessage('')
          },
        }),
        h('span', { className: 'vibe-field-hint' },
          '保存后立即生效：主页按这个目录扫描项目，创建项目时也用它作为默认目标位置（目录必须已存在，路径规则由引擎判）。'),
        saved === '' ? h('span', { className: 'vibe-field-hint' }, '当前未配置：保存后主页就能全量列出该目录下的项目。') : null,
        h('div', { className: 'vibe-settings-actions' },
          h('button', {
            type: 'button',
            'data-vibe-config-save': CONFIG_FIELD,
            className: buttonClass('primary'),
            disabled,
            onClick: save,
          }, busy ? '保存中…' : '保存'),
          h('button', {
            type: 'button',
            className: buttonClass('secondary'),
            disabled,
            onClick: clear,
          }, '清除配置'),
        ),
        message === '' ? null : h('div', { className: 'vibe-field-hint', role: 'status', 'data-vibe-config-message': '' }, message),
        h('hr', { className: 'vibe-settings-divider' }),
        h('div', { className: 'vibe-settings', 'data-vibe-config': 'tasks' },
          h('span', { className: 'vibe-field-label' }, '任务派单'),
          h('label', { className: 'vibe-settings-check' },
            h('input', {
              type: 'checkbox',
              'data-vibe-config-input': 'autoDispatch',
              checked: effectiveTaskSettings.autoDispatch,
              disabled: taskBusy || !writable,
              onChange: (event) => changeTaskSetting('autoDispatch', taskTargetOf(event).checked === true),
            }),
            h('span', null, '自动派单（就绪列自动建会话）'),
          ),
          h('div', { className: 'vibe-settings-grid' },
            taskNumberField('全局并发上限（maxRunningSessions）', 'maxRunningSessions', 1, 10, effectiveTaskSettings.maxRunningSessions),
            taskNumberField('同项目并发上限（maxRunningPerProject）', 'maxRunningPerProject', 1, 10, effectiveTaskSettings.maxRunningPerProject),
          ),
          h('span', { className: 'vibe-field-hint' },
            '工作树模式关闭时同项目仍一次只允许 1 个；打开后按上面的同项目上限并行。'),
          h('hr', { className: 'vibe-settings-divider' }),
          h('div', { className: 'vibe-settings', 'data-vibe-config': 'worktree' },
            h('div', { className: 'vibe-settings-check' },
              h('input', {
                type: 'checkbox',
                'data-vibe-config-input': 'worktreeMode',
                checked: effectiveTaskSettings.worktreeMode,
                disabled: taskBusy || !writable || (worktreeReady !== true && effectiveTaskSettings.worktreeMode !== true),
                onChange: (event) => changeTaskSetting('worktreeMode', taskTargetOf(event).checked === true),
              }),
              h('span', null, '工作树模式：一个任务一个检出，同项目多会话并行'),
            ),
            worktreeReady === true
              ? h('span', { className: 'vibe-field-hint', 'data-vibe-worktree-ready': '' },
                'DSH 工作树服务可用；打开后派单会创建独立分支与目录，合并由你在任务详情手动触发。')
              : h('div', { className: 'vibe-config-callout', 'data-vibe-worktree-prerequisite': '' },
                h('strong', null, '需要先启用 DSH 工作树'),
                h('span', null, '当前没有检测到宿主工作树服务（或 subprocess）。先到「插件」页启用「变更请求与工作树」套件，再回来打开这个开关。'),
                statusError === '' ? null : h('span', { className: 'vibe-field-hint' }, '状态读取失败：' + statusError),
              ),
            h('div', { className: 'vibe-settings-check' },
              h('input', {
                type: 'checkbox',
                'data-vibe-config-input': 'integrateCommit',
                checked: effectiveTaskSettings.integrateCommit,
                disabled: taskBusy || !writable || effectiveTaskSettings.worktreeMode !== true,
                onChange: (event) => changeTaskSetting('integrateCommit', taskTargetOf(event).checked === true),
              }),
              h('span', null, '合并成功后自动提交集成结果（R-83）'),
            ),
            h('span', { className: 'vibe-field-hint' },
              '开着：合并 → 集成 → 通过闸门后自动提交一条「chore(release): 集成 vX.Y.Z」，源检出保持干净、可以接着合并下一个任务。'
              + '关掉：只写工作区，下次合并前需要你自己提交这些集成改动。'),
            h('div', { className: 'vibe-settings-actions' },
              h('button', {
                type: 'button',
                'data-vibe-config-save': 'tasks',
                className: buttonClass('primary'),
                disabled: taskBusy || !writable,
                onClick: saveTaskSettings,
              }, taskBusy ? '保存中…' : '保存派单设置'),
            ),
            taskMessage === '' ? null : h('div', { className: 'vibe-field-hint', role: 'status', 'data-vibe-config-message': 'tasks' }, taskMessage),
          ),
        ),
      )

      function taskTargetOf(event) {
        const target = event !== null && typeof event === 'object' ? event.target : undefined
        return target !== undefined && target !== null ? target : {}
      }

      function changeTaskSetting(field, value) {
        setTaskMessage('')
        setTaskDraft((current) => ({ ...(current === null ? effectiveTaskSettings : current), [field]: value }))
      }

      function taskNumberField(label, field, min, max, value) {
        return h('label', { className: 'vibe-settings-field' },
          h('span', { className: 'vibe-field-label' }, label),
          h('input', {
            type: 'number',
            min,
            max,
            className: 'vibe-input',
            'data-vibe-config-input': field,
            value,
            disabled: taskBusy || !writable,
            onChange: (event) => {
              const parsed = Number(taskTargetOf(event).value)
              changeTaskSetting(field, Number.isInteger(parsed) ? Math.min(max, Math.max(min, parsed)) : min)
            },
          }),
        )
      }

      function saveTaskSettings() {
        const next = taskDraft === null ? effectiveTaskSettings : taskDraft
        if (next.worktreeMode === true && worktreeReady !== true) {
          setTaskMessage('工作树服务不可用：先启用 DSH 工作树，再打开这个开关。')
          return
        }
        setTaskBusy(true)
        setTaskMessage('')
        let pending
        try {
          pending = form.mutate(saveWorktreeOpsOf(next), snapshot.revision)
        } catch (error) {
          setTaskBusy(false)
          setTaskMessage('保存失败：' + configErrorTextOf(error))
          return
        }
        Promise.resolve(pending)
          .then((accepted) => {
            setTaskBusy(false)
            if (accepted === true) {
              setTaskDraft(null)
              setTaskMessage('已保存：派单并发与工作树设置立即生效。')
            } else {
              setTaskMessage('保存未生效：配置可能刚被其他地方改过，请重试。')
            }
          })
          .catch((error) => {
            setTaskBusy(false)
            setTaskMessage('保存失败：' + configErrorTextOf(error))
          })
      }
    }

    // ==== src/client/capabilities/projects/view/workbench-panel.js ====
    /**
     * dsh-vibe-studio — client View：工作台主页（R-70 / 提案 0066，设计稿 = .vibe-studio/sketch/vibe-studio-workbench.html）
     *
     * 跨项目一屏：左栏「正在运行的会话 + 全部项目」，右栏「待办」（按状态分组，进行中 / 已完成折叠）。
     * v0.55.0（R-71）：待办块头「任务管理」按钮打开完整看板弹层（这里只发一个回调，不自己渲染看板）。
     * v0.58.0（R-74）：待办行标题区本身就是按钮——点开单条详情弹层（详情只由 tasks 能力的 `TaskDetail` 渲染，
     * 主页自带的简化编辑器退役，这里不再持有任务草稿）；行内快动作仍只做本组动作。
     * v0.62.0（画布标注 a-6）：块头「＋ 新建任务」不再在块内展开输入行，改成**打开任务详情弹层的新建模式**
     * （同一份 `TaskDetail` / 同一份 `useTasks().create`）；`WorkbenchComposer` 与它的草稿状态一并退役，
     * 这一页因此不再持有任何任务草稿，只发回调。
     * 纯展示 + 页内局部状态（折叠 / 瞬时提示）；
     * 取数与刷新由 useWorkbench 注入（props.workbench），写动作全部经组合根注入的回调（能力之间零 import）。
     *
     * v0.67.0（R-80 / 提案 0076）：「正在运行」行改成官方会话列表的口径——状态点（ongoing 旋转环 /
     * warning 琥珀点）替代「运行中」徽标，标题优先显示会话名（无标题退回目录名），会话名与项目名之间
     * 画一条时间线分段进度条；会话没有时间线（`progress === null`）就不渲染进度条。
     *
     * R-85（提案 0081）：「全部项目」的每一行可以拖（原生 HTML5 DnD，写法与任务看板同构）；
     * 拖动期间待办块**整块变成投放区**（板内容退场，正中「拖到这里创建新待办」+ 将关联的项目名 + 取消方式）。
     * 松手在待办块内 = 打开「新建任务」弹层并预选这个项目（只发 `onNewTask({ projectPath })`，弹层仍归组合根）；
     * 松手在别处 / Esc / 拖回原处 = 取消，不弹层、不写盘。拖动本身零请求（INV-5），外来拖动（如桌面文件）不激活投放区。
     *
     * 纪律：不重算聚合口径（host 一处，INV-1）；跳会话 / 打开项目 / 新建都只调注入回调；
     * 瞬时提示走浮层（坑库 P-1：提示不得改变既有元素的几何位置）；颜色 / 圆角走 theme.js 的令牌类名（D22）。
     */

    /** 页面是否隐藏（View 层的 DOM 读取；拿不到 document 时视为可见，探针不炸）。 */
    function workbenchPageHidden() {
      return typeof document !== 'undefined' && document !== null && document.hidden === true
    }

    /** 项目路径 / 名称的展示兜底（不猜 host 口径，只取已有字段）。 */
    function workbenchProjectNameOf(todo) {
      const name = asString(todo.projectName).trim()
      return name === '' ? '未分配' : name
    }

    /**
     * 项目卡拖动的 DataTransfer MIME（R-85）：源（项目行）与落点（待办块）共用这一份常量。
     * 落点只认这个类型——从桌面拖文件进来不会激活投放区，避免「这里能丢文件」的误读。
     */
    const WORKBENCH_PROJECT_DRAG_MIME = 'application/x-vibe-studio-project'

    /** 分组：待办 / 待复核 / 就绪三组各画一个块；进行中 / 已完成 / 已取消只出计数。 */
    const WORKBENCH_VISIBLE_GROUPS = [
      { key: 'backlog', label: '待办', action: '转就绪' },
      // v0.58.0（R-74）：待复核原先只有一个「查看」按钮（打开主页自带的简化编辑器）；
      // 行标题区现在直接开详情弹层，这个按钮成了多余的第二个入口，删掉。
      { key: 'review', label: '待复核', action: '' },
      { key: 'ready', label: '就绪', action: '派单' },
    ]

    /**
     * 待办行（R-74）：标题区 = 打开「任务详情」弹层的按钮（`data-vibe-wb-open-task`），
     * 快动作是它的兄弟节点——两个交互元素不嵌套，点快动作不会顺带开弹层。
     */
    function WorkbenchTodoRow(props) {
      const todo = props.todo
      const busy = props.busy === true
      const actionLabel = asString(props.actionLabel)
      return h('li', { className: 'vibe-wb-row vibe-wb-row--todo' },
        h('button', {
          type: 'button',
          className: 'vibe-wb-row-main',
          'data-vibe-wb-open-task': todo.taskId,
          title: '打开任务详情（优先级 / 标签 / 活动时间线 / 交给 DSH）',
          // 组合根没接线时点了不炸（INV-3；接线漏传见 projects/pages.js 头部注释）。
          onClick: () => {
            if (typeof props.onOpen === 'function') props.onOpen(todo)
          },
        },
          h('span', { className: 'vibe-wb-row-title' }, todo.title),
          h('span', { className: 'vibe-wb-row-project' }, workbenchProjectNameOf(todo)),
        ),
        actionLabel === ''
          ? null
          : h('button', {
            type: 'button',
            className: buttonClass('secondary'),
            'data-vibe-wb-todo-action': todo.statusGroup,
            'data-vibe-wb-task': todo.taskId,
            disabled: busy,
            onClick: () => props.onAction(todo),
          }, busy ? '处理中…' : actionLabel),
      )
    }

    /** 折叠组：进行中 / 已完成 / 已取消 —— 只给计数与展开，不在首屏铺行。 */
    function WorkbenchCollapsedGroup(props) {
      const counts = props.counts
      const inProgress = counts.in_progress
      const done = counts.done
      const cancelled = counts.cancelled
      if (inProgress + done + cancelled === 0) return null
      return h('button', {
        type: 'button',
        className: 'vibe-wb-toggle',
        'data-vibe-wb-collapsed': props.open === true ? 'open' : 'closed',
        onClick: props.onToggle,
      },
        h('span', null, '进行中 ' + String(inProgress) + ' · 已完成 ' + String(done) +
          (cancelled === 0 ? '' : ' · 已取消 ' + String(cancelled))),
        h('span', { className: 'vibe-wb-toggle-hint' }, props.open === true
          ? h(Fragment, null, '收起', h(Icon, { name: 'chevron-up' }))
          : h(Fragment, null, '展开', h(Icon, { name: 'chevron-down' }))),
      )
    }

    /** 折叠展开后的行：只读，给标题 / 项目 / 时间（不提供写动作：进行中与已完成由任务库自己的流程推进）。 */
    function WorkbenchQuietRow(props) {
      const todo = props.todo
      return h('li', { className: 'vibe-wb-row vibe-wb-row--quiet' },
        h('span', { className: 'vibe-wb-row-title' }, todo.title),
        h('span', { className: 'vibe-wb-row-project' }, workbenchProjectNameOf(todo)),
        h('span', { className: 'vibe-wb-row-time' }, todo.updatedAt === '' ? '' : todo.updatedAt.slice(0, 10)),
      )
    }

    /** 状态点的读屏 / 悬停文案（与 DSH 官方会话列表同义；未读态先留好，等读面支持再接）。 */
    const WORKBENCH_STATUS_LABELS = {
      ongoing: '运行中',
      warning: '等待你确认',
      done: '已完成（未读）',
      error: '运行失败（未读）',
      idle: '空闲',
    }

    /** 行首状态点：ongoing 是官方同款旋转环，其余是实心点（颜色由 theme.js 的 data-state 规则给）。 */
    function WorkbenchSessionStatus(props) {
      const state = asString(props.status) === '' ? 'ongoing' : asString(props.status)
      const label = WORKBENCH_STATUS_LABELS[state] ?? '运行中'
      return h('span', {
        className: 'vibe-wb-state',
        'data-state': state,
        'data-vibe-wb-status': state,
        role: 'img',
        'aria-label': label,
        title: label,
      }, h('span', { className: 'vibe-wb-state-core', 'aria-hidden': 'true' }))
    }

    /**
     * 时间线进度条（R-80）：host 已按官方时间线的权重口径算好 `value / parts`，
     * 这里只把四段画出来；没有时间线时调用方根本不渲染本组件。
     */
    function WorkbenchSessionProgress(props) {
      const progress = props.progress
      const percent = Math.round(progress.value * 100)
      const counts = progress.total > 0
        ? '（' + String(progress.done) + '/' + String(progress.total) + ' 个任务）'
        : ''
      const label = (progress.title === '' ? '时间线进度 ' : '时间线「' + progress.title + '」进度 ') +
        String(percent) + '%' + counts
      const parts = progress.parts ?? null
      return h('span', {
        className: 'vibe-wb-progress',
        role: 'progressbar',
        'data-vibe-wb-progress': progress.status,
        'aria-valuemin': 0,
        'aria-valuemax': 100,
        'aria-valuenow': percent,
        'aria-valuetext': label,
        'aria-label': label,
        title: label,
      },
        parts === null
          ? h('span', {
            className: 'vibe-wb-progress-fill',
            style: { width: String(percent) + '%' },
            'aria-hidden': 'true',
          })
          : ['done', 'active', 'pending', 'blocked'].map((key) => {
            const width = parts[key]
            return width <= 0 ? null : h('span', {
              key,
              'data-part': key,
              style: { width: String(width * 100) + '%' },
              'aria-hidden': 'true',
            })
          }),
      )
    }

    function WorkbenchSessionRow(props) {
      const session = props.session
      const dirName = workbenchDirNameOf(session.cwd)
      const fallback = dirName === '' ? session.sessionId : dirName
      // R-80：有会话标题就显示标题；没有标题退回目录名（原行为），再退回 sessionId。
      const title = asString(session.title) === '' ? fallback : session.title
      const relative = workbenchRelativeText(session.updatedAt)
      return h('li', null,
        h('button', {
          type: 'button',
          className: 'vibe-wb-row vibe-wb-row--button',
          'data-vibe-wb-session': session.sessionId,
          title: session.cwd,
          onClick: () => props.onOpen(session),
        },
          h(WorkbenchSessionStatus, { status: session.status }),
          h('span', { className: 'vibe-wb-row-title', title }, title),
          session.progress === null || session.progress === undefined
            ? null
            : h(WorkbenchSessionProgress, { progress: session.progress }),
          h('span', { className: 'vibe-wb-row-project' }, session.projectName === '' ? '未分配' : session.projectName),
          h('span', { className: 'vibe-wb-row-time' }, relative),
          h('span', { className: 'vibe-wb-go' }, '打开会话 →'),
        ),
      )
    }

    /**
     * 拖动态投放区的插画（R-85）：两张斜放的项目卡 + 中间一个虚线「＋」，与宿主官方文件拖入提示同一套
     * 视觉语言（官方是整屏遮罩 + 插画 + 一句主文案，这里收窄成待办块自己的投放区）。
     * 纯装饰：`aria-hidden`，颜色走 currentColor，由 theme.js 的令牌类名决定（D22）。
     */
    function WorkbenchDropIllustration() {
      return h('svg', {
        className: 'vibe-wb-dropzone-illustration',
        viewBox: '0 0 96 72',
        'aria-hidden': 'true',
        focusable: 'false',
      },
        h('g', { transform: 'rotate(-14 30 40)' },
          h('rect', {
            x: 7, y: 25, width: 40, height: 40, rx: 10,
            fill: 'currentColor', fillOpacity: 0.18, stroke: 'currentColor', strokeOpacity: 0.4,
          }),
        ),
        h('g', { transform: 'rotate(12 66 36)' },
          h('rect', {
            x: 47, y: 18, width: 38, height: 42, rx: 9,
            fill: 'currentColor', fillOpacity: 0.1, stroke: 'currentColor', strokeOpacity: 0.2,
          }),
        ),
        h('circle', {
          cx: 48, cy: 41, r: 14,
          fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeDasharray: '3 3',
        }),
        h('path', {
          d: 'M48 34v14M41 41h14',
          stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round',
        }),
      )
    }

    /**
     * 拖动态的投放区（R-85 / 提案 0081，设计稿 `.vibe-studio/sketch/vibe-studio-workbench--task-drag.html`）：
     * 拖动项目卡期间**替换**待办板（A1），在流内撑住高度，松手取消后板原样回来。
     * 纯展示：只报告 `over` 状态与项目名，落点动作在 WorkbenchPanel 的 drop 里。
     */
    function WorkbenchDropZone(props) {
      const projectName = asString(props.projectName).trim()
      return h('div', {
        className: 'vibe-wb-dropzone',
        'data-vibe-wb-dropzone': props.over === true ? 'over' : 'ready',
        role: 'status',
        'aria-live': 'polite',
      },
        h(WorkbenchDropIllustration, null),
        h('p', { className: 'vibe-wb-dropzone-title' }, '拖到这里创建新待办'),
        h('p', { className: 'vibe-wb-dropzone-desc' },
          '松手即打开「新建任务」，并自动关联 ',
          h('span', { className: 'vibe-wb-dropzone-project', 'data-vibe-wb-drop-project': '' },
            projectName === '' ? '这个项目' : projectName),
        ),
        h('p', { className: 'vibe-wb-dropzone-hint' }, '拖到其他位置松开或按 Esc 取消'),
      )
    }

    /**
     * 项目行（R-85 起可拖）：整行是「打开项目详情」的按钮，同时也是一张可拖动的项目卡——
     * 按住拖到右侧待办块 = 用这个项目新建待办（松手才行动，拖动本身不写盘）。
     * 拖动中的行：`data-dragging="true"`（样式在 theme.js）+ 「拖动中」徽标。
     */
    function WorkbenchProjectRow(props) {
      const project = props.project
      const dragging = props.dragging === true
      return h('li', { 'data-vibe-wb-project-item': project.path },
        h('button', {
          type: 'button',
          className: 'vibe-wb-row vibe-wb-row--button vibe-wb-row--project',
          'data-vibe-wb-project': project.path,
          // 探针 / 调试定位用的稳定钩子（与旧项目卡同名，便于沿用既有断言）。
          'data-vibe-project': project.path,
          'data-dragging': dragging ? 'true' : 'false',
          draggable: true,
          title: '打开项目详情（状态 + 此项目待办）；按住拖到右侧待办 = 用这个项目新建待办',
          onClick: () => props.onOpen(project),
          onDragStart: (event) => {
            if (typeof props.onDragStart === 'function') props.onDragStart(project, event)
          },
          onDragEnd: () => {
            if (typeof props.onDragEnd === 'function') props.onDragEnd()
          },
        },
          h('span', { className: 'vibe-wb-row-title' }, project.displayName),
          h(Badge, { tone: project.state === 'ready' ? 'ok' : project.state === 'invalid' ? 'warn' : 'muted' }, project.stateLabel),
          dragging
            ? h('span', { className: 'vibe-badge vibe-wb-drag-badge', 'data-vibe-wb-dragging': '' }, '拖动中')
            : null,
          project.template === '' ? null : h('code', { className: 'vibe-wb-code' }, project.template),
          h('span', { className: 'vibe-wb-row-path' }, project.path),
        ),
      )
    }

    /** 工作台主页。 */
    function WorkbenchPanel(props) {
      const workbench = props.workbench
      const state = workbench.state
      const reload = workbench.reload
      const data = state.data
      const failure = state.error === null || state.error === undefined ? null : state.error
      const loading = data === null && state.phase === 'loading'
      const refreshing = state.phase === 'refreshing'
      const emptyKind = data === null ? null : emptyKindOf(data)
      const [collapsedOpen, setCollapsedOpen] = useState(false)
      const [busyTaskId, setBusyTaskId] = useState('')
      const [notice, setNotice] = useState('')
      // R-106（提案 0104）：配置会话按钮的忙碌态（建会话 + 投递是短动作，按钮内提示即可）。
      const [startingSession, setStartingSession] = useState(false)
      // R-85：拖动中的项目卡（{ path, name }）；null = 没有拖动。纯前端状态，不发请求、不写盘。
      // 拖动源与落点都在本页，落点判据是「块上的 dragover / drop」，不靠坐标（提案 0081 路径 A）。
      const [dragProject, setDragProject] = useState(null)
      const [dragOverTodos, setDragOverTodos] = useState(false)

      useEffect(() => {
        if (notice === '') return undefined
        if (typeof setTimeout !== 'function') return undefined
        const timer = setTimeout(() => setNotice(''), 2600)
        return () => {
          if (typeof clearTimeout === 'function') clearTimeout(timer)
        }
      }, [notice])

      // R-85：拖动态的兜底清理——源行中途被重渲染、指针跑出窗口时，dragend 不一定落在源行上。
      // 只在拖动期间挂监听；拿不到 document / window 时静默跳过（探针环境就是这样）。
      useEffect(() => {
        if (dragProject === null) return undefined
        const doc = typeof document === 'undefined' ? null : document
        const win = typeof window === 'undefined' ? null : window
        const onKey = (event) => {
          if (event !== null && typeof event === 'object' && event.key === 'Escape') setDragProject(null)
        }
        const onDragEnd = () => setDragProject(null)
        if (doc !== null && typeof doc.addEventListener === 'function') doc.addEventListener('keydown', onKey)
        if (win !== null && typeof win.addEventListener === 'function') win.addEventListener('dragend', onDragEnd)
        return () => {
          if (doc !== null && typeof doc.removeEventListener === 'function') doc.removeEventListener('keydown', onKey)
          if (win !== null && typeof win.removeEventListener === 'function') win.removeEventListener('dragend', onDragEnd)
        }
      }, [dragProject])

      // 起拖：写 MIME（Firefox 必须 setData 才真的开始拖），并记录这次拖的是哪个项目。
      const startProjectDrag = (project, event) => {
        const record = project !== null && typeof project === 'object' ? project : {}
        const path = asString(record.path).trim()
        if (path === '') return
        const transfer = event !== null && typeof event === 'object' ? event.dataTransfer : null
        if (transfer !== null && transfer !== undefined && typeof transfer.setData === 'function') {
          transfer.setData(WORKBENCH_PROJECT_DRAG_MIME, path)
          transfer.effectAllowed = 'copy'
        }
        setDragProject({ path, name: asString(record.displayName) })
        setDragOverTodos(false)
      }
      const endProjectDrag = () => {
        setDragProject(null)
        setDragOverTodos(false)
      }
      // 落点：只有「本页正在拖项目卡」才认；外来拖动（例如从桌面拖文件）不 preventDefault，也不激活投放区。
      const dragOverTodosOf = (event) => {
        if (dragProject === null) return
        if (event !== null && typeof event === 'object' && typeof event.preventDefault === 'function') event.preventDefault()
        const transfer = event !== null && typeof event === 'object' ? event.dataTransfer : null
        if (transfer !== null && transfer !== undefined) transfer.dropEffect = 'copy'
        if (dragOverTodos !== true) setDragOverTodos(true)
      }
      const dragLeaveTodosOf = (event) => {
        if (dragProject === null) return
        const current = event !== null && typeof event === 'object' ? event.currentTarget : null
        const next = event !== null && typeof event === 'object' ? event.relatedTarget : null
        if (current !== null && current !== undefined && next !== null && next !== undefined
          && typeof current.contains === 'function' && current.contains(next)) return
        if (dragOverTodos === true) setDragOverTodos(false)
      }
      const dropOnTodos = (event) => {
        if (event !== null && typeof event === 'object' && typeof event.preventDefault === 'function') event.preventDefault()
        const dragged = dragProject
        setDragProject(null)
        setDragOverTodos(false)
        if (dragged === null) return
        // 组合根按项目路径打开「新建任务」弹层（同一个弹层 / 同一份 useTasks().create，不新增表单）。
        if (typeof props.onNewTask === 'function') props.onNewTask({ projectPath: dragged.path })
      }

      const failText = (error, fallback) => errorMessageOf(error, fallback)

      // R-106：配置会话 = 在本插件配置目录开会话；目标目录与首条提示词全在 host 的资源声明里，
      // 这里只发动作、打开返回的会话，不拼路径、不带提示词（INV-2 / INV-7）。
      const startConfigSessionNow = async () => {
        if (startingSession) return
        if (typeof props.onStartConfigSession !== 'function') return
        setStartingSession(true)
        try {
          const result = await props.onStartConfigSession()
          const sessionId = result !== null && result !== undefined ? asString(result.sessionId) : ''
          if (sessionId !== '' && typeof props.onOpenSession === 'function') props.onOpenSession(sessionId)
          setNotice(sessionId === '' ? '配置会话已启动' : '已打开配置会话')
          await reload()
        } catch (error) {
          setNotice(failText(error, '启动配置会话失败。'))
        } finally {
          setStartingSession(false)
        }
      }

      const runTodoAction = async (todo) => {
        if (busyTaskId !== '') return
        setBusyTaskId(todo.taskId)
        try {
          if (todo.statusGroup === 'backlog') {
            await props.onMoveTodo({ taskId: todo.taskId, revision: todo.revision, statusGroup: 'ready' })
            setNotice('已转就绪：' + todo.title)
          } else if (todo.statusGroup === 'ready') {
            const result = await props.onHandoffTodo({ taskId: todo.taskId, revision: todo.revision })
            const sessionId = result !== null && result !== undefined && result.session !== null && result.session !== undefined
              ? asString(result.session.sessionId)
              : ''
            if (sessionId !== '' && typeof props.onOpenSession === 'function') props.onOpenSession(sessionId)
            setNotice(sessionId === '' ? '已派单（会话创建后可在会话列表打开）' : '已派单给 DSH，正在打开会话…')
          }
          await reload()
        } catch (error) {
          setNotice(failText(error, '操作失败。'))
        } finally {
          setBusyTaskId('')
        }
      }

      const counts = data === null ? {} : data.counts
      const hidden = data === null ? {} : data.hidden
      const todoSum = counts.backlog + counts.review + counts.ready
      // 未配置 = null（按钮不出现）；声明坏了 = 空 + 说明（按钮不出现、给一行告警）。
      const configSession = data === null ? null : (data.configSession ?? null)

      const header = h('div', { className: 'vibe-head' },
        h('div', { className: 'vibe-heading' },
          h('h2', { className: 'vibe-title' }, '工作台'),
          h('p', { className: 'vibe-subtitle' }, '跨项目一屏：左侧是正在运行的会话与项目，右侧是待办。'),
        ),
        h('div', { className: 'vibe-actions' },
          // R-106（提案 0104）：配置会话——资源声明驱动，项目根 = 本插件配置目录（R-104 用户资源根）。
          configSession === null ? null : h('button', {
            type: 'button',
            className: buttonClass('secondary'),
            'data-vibe-wb-config-session': '',
            disabled: startingSession || configSession.available !== true,
            title: configSession.available === true
              ? '在配置目录开会话：' + configSession.cwd
              : '配置会话暂不可用：' + (configSession.reason === '' ? '先检查资源声明' : configSession.reason),
            onClick: startConfigSessionNow,
          }, startingSession ? '启动中…' : '配置会话'),
          // R-25（提案 0083）：手机访问入口（局域网只读网关的桌面配对 / 开关；弹层，不占座位）。
          h('button', {
            type: 'button',
            className: buttonClass('secondary'),
            'data-vibe-wb-remote': '',
            onClick: () => {
              if (typeof props.onOpenRemote === 'function') props.onOpenRemote()
            },
            title: '手机访问：在 iPhone / iPad 上只读查看工作台（局域网配对）',
          }, '手机访问'),
          h('button', {
            type: 'button',
            className: buttonClass('secondary'),
            disabled: loading || refreshing,
            onClick: reload,
            title: '重读待办与会话（只读）',
          }, h(Icon, { name: 'refresh' }), refreshing ? '刷新中…' : '刷新'),
          h('button', {
            type: 'button',
            className: buttonClass('primary'),
            onClick: props.onNew,
            title: '新建项目 / 纳管已有项目（弹层）',
          }, h(Icon, { name: 'plus' }), '新建项目'),
        ),
      )

      const metaLine = data === null
        ? null
        : h('div', { className: 'vibe-meta' },
          data.parent === null
            ? '未配置扫描目录（config.projectParent；可在「插件」页配置）'
            : '扫描目录：' + data.parent,
          data.projects.length > 0 ? ' · ' + String(data.projects.length) + ' 个项目' : '',
          ' · 待办 ' + String(todoSum) + ' · 运行中 ' + String(data.sessions.length),
        )

      const noticeLine = asString(props.notice) === '' ? null : h(NoticeBar, { tone: 'ok' }, props.notice)
      const configSessionLine = data !== null && asString(data.configSessionError) !== ''
        ? h(WarningBar, { warnings: [data.configSessionError] })
        : null
      const staleLine = data !== null && failure !== null
        ? h('div', { className: 'vibe-stale', role: 'status' }, '刷新失败：' + errorMessageOf(failure) + '（下面是上一次的结果）')
        : null

      let body
      if (data === null && failure !== null) {
        body = h(ErrorBox, { error: failure, title: '读不到工作台数据', fallback: '读取工作台失败。' })
      } else if (loading) {
        body = h('div', { className: 'vibe-loading', role: 'status', 'aria-live': 'polite' }, '正在读取工作台…')
      } else if (data !== null) {
        // R-85：这一块同时是**项目卡的落点**（整块，含块头与下方空白）。拖动项目卡期间板内容退场、
        // 换成居中投放区（设计稿 `.vibe-studio/sketch/vibe-studio-workbench--task-drag.html`）。
        const todoBlock = h('section', {
          className: 'vibe-wb-block',
          'data-vibe-wb-todos': '',
          'data-vibe-wb-drop': dragProject === null ? 'off' : (dragOverTodos === true ? 'over' : 'ready'),
          onDragOver: dragOverTodosOf,
          onDragLeave: dragLeaveTodosOf,
          onDrop: dropOnTodos,
        },
          h('div', { className: 'vibe-wb-block-head' },
            h('h3', { className: 'vibe-section-title' }, '待办'),
            h('span', { className: 'vibe-wb-count' }, String(todoSum)),
            h('div', { className: 'vibe-wb-block-actions' },
              // v0.55.0（R-71 / 提案 0067）：完整任务管理（五列看板 / 拖拽 / 筛选 / 详情抽屉 / 派单条）在弹层里。
              // R-85：拖动中禁用——这两个按钮此刻点了没有意义，也不该抢走投放区的注意力。
              h('button', {
                type: 'button',
                className: buttonClass('secondary'),
                'data-vibe-wb-open-tasks': '',
                disabled: dragProject !== null,
                title: '打开任务管理：看板 / 拖拽 / 筛选 / 详情（弹层）',
                onClick: () => {
                  if (typeof props.onOpenTasks === 'function') props.onOpenTasks()
                },
              }, '任务管理'),
              // v0.62.0（画布标注 a-6）：不再就地展开输入行——点开任务详情弹层的新建模式，
              // 标题 / 正文 / 优先级 / 状态 / 标签 / 项目一次填完（写请求与幂等 token 都在弹层里，这里只发回调）。
              h('button', {
                type: 'button',
                className: buttonClass('secondary'),
                'data-vibe-wb-new-task': '',
                disabled: dragProject !== null,
                title: '新建任务：弹层里一次填完标题 / 正文 / 优先级 / 状态 / 标签 / 项目',
                onClick: () => {
                  if (typeof props.onNewTask === 'function') props.onNewTask()
                },
              }, '＋ 新建任务'),
            ),
          ),
          data.todosError === '' ? null : h(WarningBar, { warnings: [data.todosError] }),
          dragProject !== null
            ? h(WorkbenchDropZone, { over: dragOverTodos, projectName: dragProject.name })
            : h(Fragment, null,
              WORKBENCH_VISIBLE_GROUPS.map((group) => {
            const items = data.todos[group.key]
            return h('div', { key: 'group-' + group.key, className: 'vibe-wb-group', 'data-vibe-wb-group': group.key },
              h('div', { className: 'vibe-wb-group-head' },
                h('span', null, group.label),
                h('span', { className: 'vibe-wb-count' }, String(counts[group.key])),
              ),
              items.length === 0
                ? h('p', { className: 'vibe-field-hint' }, group.key === 'backlog' ? '没有待办。' : '没有' + group.label + '的任务。')
                : h('ul', { className: 'vibe-wb-rows' }, items.map((todo) => h(WorkbenchTodoRow, {
                  key: todo.taskId,
                  todo,
                  actionLabel: group.action,
                  busy: busyTaskId === todo.taskId,
                  onAction: runTodoAction,
                  // R-74：行标题区 → 组合根的单条详情弹层（详情由 tasks 能力渲染，这里不碰任务字段）。
                  onOpen: props.onOpenTaskDetail,
                }))),
              hidden[group.key] > 0
                ? h('p', { className: 'vibe-field-hint' }, '还有 ' + String(hidden[group.key]) + ' 条未展示（只在任务库里）。')
                : null,
            )
              }),
              h(WorkbenchCollapsedGroup, {
                counts,
                open: collapsedOpen,
                onToggle: () => setCollapsedOpen(!collapsedOpen),
              }),
              collapsedOpen === true
                ? h('ul', { className: 'vibe-wb-rows' },
                  data.todos.in_progress.concat(data.todos.done, data.todos.cancelled)
                    .map((todo) => h(WorkbenchQuietRow, { key: 'quiet-' + todo.taskId, todo })),
                )
                : null,
            ),
        )

        const sessionBlock = h('section', { className: 'vibe-wb-block', 'data-vibe-wb-sessions': '' },
          h('div', { className: 'vibe-wb-block-head' },
            h('h3', { className: 'vibe-section-title' }, '正在运行'),
            h('span', { className: 'vibe-wb-count' }, String(data.sessions.length)),
          ),
          data.sessionsError === '' ? null : h(WarningBar, { warnings: [data.sessionsError] }),
          data.sessions.length === 0
            ? h('p', { className: 'vibe-field-hint' }, '没有正在运行的会话。')
            : h('ul', { className: 'vibe-wb-rows' }, data.sessions.map((session) => h(WorkbenchSessionRow, {
              key: session.sessionId,
              session,
              onOpen: (item) => props.onOpenSession(item.sessionId),
            }))),
          data.sessionsHidden > 0
            ? h('p', { className: 'vibe-field-hint' }, '还有 ' + String(data.sessionsHidden) + ' 个运行中会话未展示。')
            : null,
        )

        const projectBlock = h('section', { className: 'vibe-wb-block', 'data-vibe-wb-projects': '' },
          h('div', { className: 'vibe-wb-block-head' },
            h('h3', { className: 'vibe-section-title' }, '全部项目'),
            h('span', { className: 'vibe-wb-count' }, String(data.projects.length)),
          ),
          emptyKind !== null
            ? h(EmptyState, { kind: emptyKind, onCreate: props.onNew })
            : h('ul', { className: 'vibe-wb-rows' }, data.projects.map((project) => h(WorkbenchProjectRow, {
              key: project.path,
              project,
              // R-85：拖动源。拖动不改点击语义（没有位移的点击仍打开项目详情）。
              dragging: dragProject !== null && dragProject.path === project.path,
              onOpen: props.onOpenProject,
              onDragStart: startProjectDrag,
              onDragEnd: endProjectDrag,
            }))),
          data.warnings.length === 0 ? null : h(WarningBar, { warnings: data.warnings }),
        )

        body = h('div', { className: 'vibe-wb-main' },
          h('div', { className: 'vibe-wb-col vibe-wb-col--todos' }, todoBlock),
          h('div', { className: 'vibe-wb-col vibe-wb-col--rail' }, sessionBlock, projectBlock),
        )
      }

      // 页根必须是 `.vibe-root`（v0.57.3 / 标注 a-4）：它是 13px 正文档的来源，也是滚动层。
      // 别的页（创建 / 纳管 / 项目工作台 / 设置 / 功能图 / 任务看板）都这么套；这一页漏了，
      // 行标题这种「不写 font-size、靠继承」的文字就继承了宿主字号，看着比稿子大一号。
      // 页根必须是 `.vibe-root`（v0.57.3 / 标注 a-4）：它是 13px 正文档的来源，也是滚动层。
      // 别的页（创建 / 纳管 / 项目工作台 / 设置 / 功能图 / 任务看板）都这么套；这一页漏了，
      // 行标题这种「不写 font-size、靠继承」的文字就继承了宿主字号，看着比稿子大一号。
      // v0.62.1：瞬时提示挪到页容器外——`.vibe-page.vibe-wb` 现在是尺寸容器（contain: layout），
      // 放在里面会让 `position: fixed` 改成相对这张卡定位，提示跑到内容底部而不是视口底部。
      return h('div', { className: 'vibe-root', 'data-vibe-workbench': '' },
        h('div', { className: 'vibe-page vibe-wb' },
          header,
          metaLine,
          noticeLine,
          configSessionLine,
          staleLine,
          body,
        ),
        notice === '' ? null : h('div', { className: 'vibe-toast', role: 'status', 'data-vibe-wb-notice': '' }, notice),
      )
    }

    // ==== src/client/capabilities/projects/view/mcp-section.js ====
    /**
     * dsh-vibe-studio — client View：设置页「MCP（本项目）」区块（R-34 / 提案 0034）
     *
     * 只负责画：全局 MCP 清单（来自 host 只读读面的脱敏字段）、本项目白名单勾选、
     * 「为本项目分配 / 保存 / 取消 / 恢复不限制」动作。规则（哪些能勾、白名单怎么校验）都在 host；
     * 这里不重算、不发请求（请求在 ViewModel）。排版走 theme.js 的 vibe- 类名（D22 令牌）。
     *
     * 四种形态：不可用（旧 host 没有 mcp 字段）/ 读取失败 / 未配置（不限制）/ 已配置（白名单）。
     */

    /** 一行 server：勾选框 + 名称 + transport / 目标说明。 */
    function McpServerRow(props) {
      const server = props.server
      const checked = props.checked === true
      const editable = props.editable === true
      return h('label', {
        key: server.serverName,
        className: 'vibe-check-row',
        'data-vibe-mcp-server': server.serverName,
      },
      h('input', {
        type: 'checkbox',
        className: 'vibe-check',
        'data-vibe-mcp-check': server.serverName,
        checked,
        disabled: !editable,
        onChange(event) {
          const target = event !== null && typeof event === 'object' ? event.target : undefined
          const next = target !== undefined && target !== null ? target.checked === true : event === true
          if (typeof props.onToggle === 'function') props.onToggle(server.serverName, next)
        },
      }),
      h('span', null,
        h('span', { className: 'vibe-check-label' }, server.serverName),
        h('span', { className: 'vibe-field-hint', 'data-vibe-mcp-server-meta': server.serverName },
          mcpServerLineOf(server)),
      ),
      )
    }

    /**
     * 设置页「MCP（本项目）」区块。
     * @param {{ mcp: object | null, panel: object }} props mcp 是 detail.mcp（归一化后）；panel 是 useProjectMcp 的返回值
     */
    function McpSection(props) {
      const panel = props.panel
      if (panel === null || panel === undefined) return null
      const mcp = panel.mcp === undefined ? null : panel.mcp
      const state = mcpStateOf(mcp)
      const draft = Array.isArray(panel.draft) ? panel.draft : null
      const editing = draft !== null
      const busy = panel.busy === true
      const servers = mcp === null ? [] : mcp.servers
      const stale = mcp === null ? [] : mcp.stale
      const checkedOf = (serverName) => {
        if (editing) return draft.includes(serverName)
        if (mcp === null || mcp.enabled === null) return true
        return mcp.enabled.includes(serverName)
      }

      const head = h('div', { className: 'vibe-ws-section-head' },
        h('h3', { className: 'vibe-section-title' }, 'MCP（本项目）'),
        h(Badge, { tone: state.tone }, state.label),
      )

      const messages = []
      if (panel.error !== null && panel.error !== undefined && panel.error !== '') {
        const errorText = typeof panel.error === 'string'
          ? panel.error
          : asString(panel.error.message)
        const hintText = typeof panel.error === 'object' && panel.error !== null ? asString(panel.error.hint) : ''
        messages.push(h('div', { key: 'error', className: 'vibe-notice vibe-notice--warn', role: 'status', 'data-vibe-mcp-error': '' },
          errorText + (hintText === '' ? '' : ' ' + hintText)))
      }
      if (panel.notice !== '') {
        messages.push(h('div', { key: 'notice', className: 'vibe-notice vibe-notice--ok', role: 'status', 'data-vibe-mcp-notice': '' }, panel.notice))
      }
      if (mcp !== null && mcp.error !== '') {
        messages.push(h(WarningBar, { key: 'read', warnings: [mcp.error] }))
      }

      if (mcp === null) {
        return h('div', { className: 'vibe-ws-section', 'data-vibe-mcp': 'unavailable' },
          head,
          h('p', { className: 'vibe-field-hint' },
            '当前宿主版本没有返回 MCP 分配读面（可能还没重启该 profile 的 GUI）：本项目按「不限制」工作。'),
        )
      }

      if (servers.length === 0) {
        return h('div', { className: 'vibe-ws-section', 'data-vibe-mcp': 'empty' },
          head,
          ...messages,
          h(NoticeBar, null,
            '当前 profile 没有配置 MCP server：先在 profile 的 cordis.patch.yml 里加 @deepseek-ai/dsh-mcp-client 行' +
            '（一条连一台），重启 GUI 后这里会出现可选清单。'),
          h('p', { className: 'vibe-field-hint' },
            '本区块只负责「本项目看得到哪些 server」，不负责添加 server，也不复制连接参数与密钥。'),
        )
      }

      const rows = servers.map((server) => h(McpServerRow, {
        key: server.serverName,
        server,
        checked: checkedOf(server.serverName),
        editable: editing && !busy,
        onToggle: panel.toggle,
      }))

      const actions = []
      if (editing) {
        actions.push(h('button', {
          key: 'save',
          type: 'button',
          className: buttonClass('primary'),
          'data-vibe-mcp-save': '',
          disabled: busy,
          title: '保存到 .vibe-studio/mcp.json（只写这一个文件）',
          onClick() {
            if (typeof panel.save === 'function') panel.save()
          },
        }, busy ? '保存中…' : '保存分配'))
        actions.push(h('button', {
          key: 'cancel',
          type: 'button',
          className: buttonClass('secondary'),
          'data-vibe-mcp-cancel': '',
          disabled: busy,
          onClick() {
            if (typeof panel.cancel === 'function') panel.cancel()
          },
        }, '取消'))
      } else if (mcp.enabled === null) {
        actions.push(h('button', {
          key: 'start',
          type: 'button',
          className: buttonClass('primary'),
          'data-vibe-mcp-start': '',
          disabled: busy,
          title: '为本项目选择可见的 MCP server',
          onClick() {
            if (typeof panel.start === 'function') panel.start()
          },
        }, '为本项目分配'))
      } else {
        actions.push(h('button', {
          key: 'edit',
          type: 'button',
          className: buttonClass('primary'),
          'data-vibe-mcp-start': '',
          disabled: busy,
          title: '调整本项目的 MCP 分配',
          onClick() {
            if (typeof panel.start === 'function') panel.start()
          },
        }, '调整分配'))
      }
      if (!editing && mcp.enabled !== null) {
        actions.push(h('button', {
          key: 'restore',
          type: 'button',
          className: buttonClass('secondary'),
          'data-vibe-mcp-restore': '',
          disabled: busy,
          title: '删除本项目的 MCP 配置，恢复「不限制」',
          onClick() {
            if (typeof panel.restore === 'function') panel.restore()
          },
        }, '恢复不限制'))
      }

      const hint = editing
        ? '勾选本项目需要的 server；取消勾选表示该 server 的工具在本项目会话里不可见。保存后对之后新建的会话生效。'
        : (mcp.enabled === null
          ? '未配置：本项目不限制，所有 MCP 工具都可见（与现状一致）。为本项目分配后只保留勾选的 server。'
          : '已按白名单收窄：只有勾选的 server 的工具在本项目会话里可见；其余 MCP 工具会被隐藏。')

      return h('div', { className: 'vibe-ws-section', 'data-vibe-mcp': state.id },
        head,
        ...messages,
        stale.length === 0
          ? null
          : h(WarningBar, {
            warnings: ['白名单里有已不存在的 server：' + stale.join('、') + '（保存时会被丢弃；可在「调整分配」后保存）。'],
          }),
        h('p', { className: 'vibe-ws-diff-line' }, hint),
        h('div', { className: 'vibe-mcp-list' }, rows),
        h('div', { className: 'vibe-mcp-actions' }, actions),
        h('p', { className: 'vibe-field-hint' },
          '配置写入项目内 .vibe-studio/mcp.json（schema 1，随项目入库）；只存 serverName 白名单，' +
          '不复制连接参数，也不含密钥。改动只影响「之后新建的会话」，进行中的会话保持创建时的快照。'),
      )
    }

    // ==== src/client/capabilities/projects/view/skills-section.js ====
    /**
     * dsh-vibe-studio — client View：设置页「技能（本项目）」区块（0090 / R-91）
     *
     * 只负责画：基础库 ∪ 项目副本的清单 / 版本 / 状态，以及安装 / 更新 / 重置 / 删除 / 标记定制动作。
     * 判定与写盘都在 host（INV-1 / INV-5）；视图不重算状态、不直接发请求（请求在 ViewModel）。
     * 排版走 theme.js 的 vibe- 类名（D22 令牌），组件里不写颜色值。
     */

    /** 一行技能的版本 + 状态 + 动作。 */
    function SkillRow(props) {
      const entry = props.entry
      const panel = props.panel
      const pending = props.pending
      const meta = skillStatusMetaOf(entry.status)
      const actions = skillActionsOf(entry)
      const buttons = actions.map((action) => {
        const working = panel.busy === action.action + ':' + entry.id
        const confirm = pending !== null && pending.action === action.action && pending.id === entry.id
        return h('button', {
          key: action.action,
          type: 'button',
          className: buttonClass(action.tone),
          disabled: panel.busy !== '',
          'data-vibe-skill-action': action.action + ':' + entry.id,
          onClick: () => props.onAction(action, entry),
        }, working ? '处理中…' : (confirm ? '确认' + action.label : action.label))
      })
      return h('div', {
        className: 'vibe-skill-row',
        'data-vibe-skill-row': entry.id,
        'data-vibe-skill-status': entry.status,
      },
      h('div', { className: 'vibe-skill-main' },
        h('span', { className: 'vibe-check-label' }, entry.name),
        h('span', { className: 'vibe-field-hint' }, entry.description),
        h('span', { className: 'vibe-field-hint', 'data-vibe-skill-version': entry.id },
          '版本 ' + skillVersionTextOf(entry)),
      ),
      h('div', { className: 'vibe-skill-actions' },
        h(Badge, { tone: meta.tone }, meta.label),
        ...buttons,
      ),
      )
    }

    /** 设置页「技能（本项目）」区块。 */
    function SkillsSection(props) {
      const panel = props.panel
      if (panel === null || panel === undefined) return null
      const state = panel.skillsState
      const [pending, setPending] = useState(null)
      const head = h('div', { className: 'vibe-ws-section-head' },
        h('h3', { className: 'vibe-section-title' }, '技能（本项目）'),
        h(Badge, { tone: 'muted', title: '技能副本在项目内 .agents/skills；基础库随插件分发' }, '基础库 + 副本'),
      )
      if (state === null || state === undefined) {
        return h('div', { className: 'vibe-ws-section', 'data-vibe-skills-section': 'unavailable' },
          head,
          h('p', { className: 'vibe-field-hint' },
            '当前宿主没有返回技能状态（可能还没重启该 profile 的 GUI）：本项目按「没有副本」工作。'),
        )
      }
      const entries = Array.isArray(state.entries) ? state.entries : []
      const installed = Array.isArray(state.installed) ? state.installed : []
      const defaults = Array.isArray(state.defaults) ? state.defaults : []
      const missingDefaults = defaults.filter((id) => !installed.includes(id))
      const outdated = entries.filter((entry) => entry.status === 'outdated').length
      const modified = entries.filter((entry) => entry.status === 'modified').length
      const messages = []
      if (panel.error !== null && panel.error !== undefined) {
        const text = typeof panel.error === 'string' ? panel.error : asString(panel.error.message)
        const hint = typeof panel.error === 'object' && panel.error !== null ? asString(panel.error.hint) : ''
        messages.push(h('div', { key: 'error', className: 'vibe-notice vibe-notice--warn', role: 'status', 'data-vibe-skill-error': '' },
          text + (hint === '' ? '' : ' ' + hint)))
      }
      if (panel.notice !== '') {
        messages.push(h('div', { key: 'notice', className: 'vibe-notice vibe-notice--ok', role: 'status', 'data-vibe-skill-notice': '' }, panel.notice))
      }
      if (state.error !== '') messages.push(h(WarningBar, { key: 'read', warnings: [state.error] }))
      const legacy = state.legacy !== null && state.legacy !== undefined ? state.legacy : { links: [], copies: [] }
      if (legacy.links.length > 0 || legacy.copies.length > 0) {
        messages.push(h(WarningBar, {
          key: 'legacy',
          warnings: [
            '检测到旧口径技能副本（'
              + (legacy.copies.length > 0 ? '`skills/` 下 ' + String(legacy.copies.length) + ' 个目录' : '')
              + (legacy.copies.length > 0 && legacy.links.length > 0 ? '、' : '')
              + (legacy.links.length > 0 ? '`.dsh/skills` 下 ' + String(legacy.links.length) + ' 个链接' : '')
              + '）：`.dsh/skills` 链接的优先级更高，会压过 `.agents/skills` 副本；确认无用后手工删除它们，管理器只认 `.agents`。',
          ],
        }))
      }
      if (entries.length === 0) {
        return h('div', { className: 'vibe-ws-section', 'data-vibe-skills-section': 'empty' },
          head, ...messages,
          h('p', { className: 'vibe-field-hint' }, '基础库不可读或没有技能资产：先检查插件安装是否完整。'),
        )
      }
      const actionOf = (action, entry) => {
        if (action.confirm === true && (pending === null || pending.action !== action.action || pending.id !== entry.id)) {
          setPending({ action: action.action, id: entry.id })
          return
        }
        setPending(null)
        if (typeof panel.run === 'function') panel.run(action.action, entry.id, entry.digest)
      }
      const rows = entries.map((entry) => h(SkillRow, {
        key: entry.id,
        entry,
        panel,
        pending,
        onAction: actionOf,
      }))
      return h('div', { className: 'vibe-ws-section', 'data-vibe-skills-section': 'ready' },
        head,
        ...messages,
        h('p', { className: 'vibe-ws-diff-line' },
          '已安装 ' + String(installed.length) + ' 个 · 可更新 ' + String(outdated) + ' 个 · 已定制 ' + String(modified) + ' 个。'
          + '技能副本在项目内 .agents/skills，随项目入库；基础库随插件升级，但副本只在点「更新」时同步。'),
        missingDefaults.length === 0
          ? null
          : h('div', { className: 'vibe-skill-defaults' },
            h('span', { className: 'vibe-field-hint' }, '模板默认技能还有 ' + String(missingDefaults.length) + ' 个没装：'),
            h('button', {
              type: 'button',
              className: buttonClass('primary'),
              disabled: panel.busy !== '',
              'data-vibe-skills-install-defaults': '',
              onClick: () => {
                setPending(null)
                if (typeof panel.run === 'function') panel.run('install-defaults', '', '')
              },
            }, panel.busy === 'install-defaults:' ? '安装中…' : '安装模板默认技能'),
          ),
        h('div', { className: 'vibe-skill-list' }, rows),
        h('p', { className: 'vibe-field-hint' },
          '改动副本正文后点「标记为定制」，版本会写成 `<项目 id>+<基线>`；已定制的副本不会被「更新」覆盖，只能显式「重置」。'),
      )
    }

    // ==== src/client/capabilities/projects/view/workspace-panel.js ====
    /**
     * dsh-vibe-studio — client View：项目工作台（R-28；v0.19.1 起单页 + 差异子页）
     *
     * 工作台**只有一个主页**（没有页内 tab）：页头 → 项目状态（AI 维护）。**项目详情不再渲染待办栏**
     * （用户明确「暂时不需要」；host 读面仍返回 `todos` / `todosError`，恢复只动这一层视图）。
     * **插件事实与补齐差异都不在主页**：动作区「设置」按钮打开
     * **设置弹层**（v0.19.2 起放补齐差异、v0.24.1 起插件事实也从主页移入；v0.59.0 / R-75 起入口
     * 从面板左下角浮动按钮搬到本弹层动作区；只读）。两层共用同一个 useProjectDetail 状态，切页不重新请求。
     *
     * 全部是展示：数据来自 host 只读路由 GET /projects/item，状态库只读；写盘仍在纳管子页（INV-5 / D24）。
     * 不重新实现技能落点（INV-1）；排版 / 颜色走 theme.js 的 vibe- 类名（D22 令牌）。
     */

    /** 摘要行（键 / 值两列；key 只用于 React 列表）。 */
    function DetailSummaryRows(props) {
      const rows = Array.isArray(props.rows) ? props.rows : []
      return h('div', { className: 'vibe-summary' }, rows.map((row) => h(Fragment, { key: row.key },
        h('span', { className: 'vibe-summary-key' }, row.label),
        h('span', { className: 'vibe-summary-value' }, row.value),
      )))
    }

    /** 元信息行：有 manifest 才画 manifest 相关行；缺字段用「—」而不是猜。 */
    function detailRowsOf(detail, manifest, stateMeta, templates) {
      const rows = [
        { key: 'id', label: '项目 id', value: manifest !== null && manifest.id !== '' ? manifest.id : detail.dirName || '—' },
        { key: 'displayName', label: '显示名称', value: manifest !== null && manifest.displayName !== '' ? manifest.displayName : detail.dirName || '—' },
        { key: 'template', label: '模板', value: templateTextOf(templates, manifest === null ? '' : manifest.template) },
        { key: 'path', label: '绝对路径', value: detail.path },
        { key: 'state', label: '状态', value: stateMeta.label },
      ]
      if (manifest !== null) {
        rows.push(
          { key: 'createdAt', label: '创建时间', value: manifest.createdAt === '' ? '—' : manifest.createdAt },
          { key: 'skills', label: '技能', value: manifest.skills.length === 0 ? '未选择' : manifest.skills.join(' / ') },
          { key: 'git', label: 'git', value: manifestGitTextOf(manifest) },
          { key: 'schema', label: 'manifest', value: '第 ' + String(manifest.schema) + ' 版（vibe-studio.json）' },
        )
      }
      return rows
    }

    /** 只读补齐差异：host 的 adopt 差异计划；plan 为 null 时展示 host 的 warning，不阻断元信息。 */
    function DetailDiffSection(props) {
      const detail = props.detail
      const plan = detail.plan
      if (plan === null || plan === undefined) {
        const reason = asString(detail.warning) || 'host 暂时无法生成补齐计划。'
        return h('div', { className: 'vibe-section', 'data-vibe-detail-diff': 'unavailable' },
          h('h3', { className: 'vibe-section-title' }, '补齐差异（只读预览，不会写盘）'),
          h(WarningBar, { warnings: [reason] }),
          h('p', { className: 'vibe-field-hint' },
            '常见原因是目标目录不在配置的项目父目录内、目录名不是合法 id，或模板缺失；不影响查看项目状态与元信息。'),
        )
      }
      const stats = planStats(plan)
      return h('div', { className: 'vibe-section', 'data-vibe-detail-diff': String(stats.write) },
        h('h3', { className: 'vibe-section-title' }, '补齐差异（只读预览，不会写盘）'),
        h('p', { className: 'vibe-meta' }, stats.write === 0
          ? '当前没有缺失文件（已有 ' + String(stats.skip) + ' 项会跳过；零覆盖）。'
          : '将补齐 ' + String(stats.write) + ' 项，已有 ' + String(stats.skip) + ' 项会跳过（零覆盖）。'),
        // R-31：冲突只在这里标出数量与去处；写盘入口仍只在纳管子页（本页只读）。
        stats.conflict === 0
          ? null
          : h('p', { className: 'vibe-meta', 'data-vibe-detail-conflicts': String(stats.conflict) },
            '其中 ' + String(stats.conflict) + ' 个文件内容不一致；去纳管子页可逐项确认覆盖。'),
        h(PlanFileRows, { rows: planRows(plan) }),
        h('p', { className: 'vibe-field-hint' },
          'manifest：' + manifestSummaryOf(plan.manifestAction) + '；git：' + gitSummaryOf(plan.git) +
            '；计划摘要：' + shortDigestOf(plan.digest) + '。'),
        h(WarningBar, { warnings: plan.warnings }),
      )
    }

    /** 页头：标题 / 副标题 + 返回 + 刷新（工作台主页与差异子页共用）。 */
    function WorkspaceHeader(props) {
      return h('div', { className: 'vibe-head' },
        h('div', { className: 'vibe-heading' },
          h('h2', { className: 'vibe-title' }, props.title),
          h('p', { className: 'vibe-subtitle' }, props.subtitle),
        ),
        h('div', { className: 'vibe-actions' },
          h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onBack }, props.backLabel),
          h('button', {
            type: 'button',
            className: buttonClass('secondary'),
            disabled: props.loading === true || props.refreshing === true,
            onClick: props.onRefresh,
            title: props.refreshTitle,
          }, h(Icon, { name: 'refresh' }), props.refreshing === true ? '刷新中…' : '刷新'),
        ),
      )
    }

    /** 状态库的一行（键 / 值）。 */
    function WorkspaceRow(props) {
      return h('div', { className: 'vibe-ws-row' },
        h('span', { className: 'vibe-ws-row-key' }, props.label),
        h('span', { className: 'vibe-ws-row-value' }, props.children),
      )
    }

    /** 风险等级 -> 展示（只翻译，不判断严重性）。 */
    function riskMetaOf(level) {
      if (level === 'low') return { label: '低', tone: 'muted' }
      if (level === 'high') return { label: '高', tone: 'warn' }
      return { label: '中', tone: 'muted' }
    }

    /**
     * 项目状态块（AI 维护）：有 / 未初始化 / 读不出来三态；
     * 项目里没有 project-status 技能副本时给补齐入口（v0.23.7：按 host 扫描的安装事实，不看 manifest 声明），
     * 一切都只读。
     */
    function StatusBlock(props) {
      const status = props.status
      const statusError = asString(props.statusError)
      const skillState = asString(props.skillState)
      const skillLegacy = typeof props.skillLegacy === 'number' && props.skillLegacy > 0 ? props.skillLegacy : 0
      const nodes = []
      nodes.push(h('div', { className: 'vibe-ws-block-head' },
        h('h3', { className: 'vibe-section-title' }, '项目状态'),
        h(Badge, { tone: 'muted', title: '由 AI 通过 project-status 技能维护；插件只读' }, 'AI 维护'),
      ))
      if (status !== null) {
        const updatedText = statusUpdatedText(status.updatedAt)
        nodes.push(h('div', { className: 'vibe-ws-rows' },
          h(WorkspaceRow, { label: '阶段' }, status.stage === '' ? '—' : status.stage),
          h(WorkspaceRow, { label: '健康度' }, h(Badge, { tone: status.healthTone }, status.healthLabel)),
          h(WorkspaceRow, { label: '摘要' }, status.summary),
          status.focus === '' ? null : h(WorkspaceRow, { label: '当前焦点' }, status.focus),
          status.next.length === 0 ? null : h(WorkspaceRow, { label: '下一步' },
            h('ul', { className: 'vibe-ws-list' }, status.next.map((text, index) => h('li', { key: 'next-' + String(index) }, text)))),
          status.risks.length === 0 ? null : h(WorkspaceRow, { label: '风险' },
            h('ul', { className: 'vibe-ws-list' }, status.risks.map((risk, index) => h('li', { key: 'risk-' + String(index) },
              h(Badge, { tone: riskMetaOf(risk.level).tone, title: '风险等级：' + riskMetaOf(risk.level).label }, riskMetaOf(risk.level).label),
              h('span', { className: 'vibe-ws-risk-text' }, risk.text),
            )))),
          status.decisions.length === 0 ? null : h(WorkspaceRow, { label: '决策' },
            h('ul', { className: 'vibe-ws-list' }, status.decisions.map((decision, index) => h('li', { key: 'decision-' + String(index) },
              h(Badge, { tone: decision.status === 'open' ? 'warn' : 'muted' }, decision.status === 'open' ? '待定' : '已定'),
              h('span', { className: 'vibe-ws-risk-text' }, decision.text),
            )))),
          h(WorkspaceRow, { label: '更新于' },
            status.updatedAt + (updatedText === '' ? '' : '（' + updatedText + '）') +
              (status.revision > 0 ? ' · revision ' + String(status.revision) : '')),
        ))
        if (props.stale === true) {
          nodes.push(h(NoticeBar, null, '这份状态可能不是最新的（更新时间早于项目创建，或超过 14 天没更新）；让 DSH 用 project-status 技能刷新一下。'))
        }
      } else if (statusError !== '') {
        nodes.push(h(WarningBar, { warnings: ['状态库无法读取：' + statusError] }))
        nodes.push(h('p', { className: 'vibe-field-hint' },
          '让 DSH 用 project-status 技能按契约整份重建；不影响设置页里的插件事实与「补齐差异」。'))
      } else {
        nodes.push(h('div', { className: 'vibe-ws-empty' },
          '状态库还没有初始化：让 DSH 用 project-status 技能写一份（阶段 / 摘要 / 当前焦点 / 下一步 / 风险 / 待决决策）。'))
      }
      // 0090 / R-91：旧口径副本（`skills/` 与 `.dsh/skills` 链接）会压过 `.agents` 副本；
      // 这里只把事实摆出来，删不删由用户决定（插件不写项目文件）。
      if (skillLegacy > 0) {
        nodes.push(h('div', { className: 'vibe-ws-hint' },
          h('span', null, '项目里还留着 ' + String(skillLegacy) + ' 个旧口径技能条目（`skills/` 或 `.dsh/skills`）：`.dsh/skills` 链接优先级更高，会压过 `.agents/skills` 副本，确认无用后手工删除。')))
      }
      if (skillState === 'missing') {
        nodes.push(h('div', { className: 'vibe-ws-hint' },
          h('span', null, '项目里还没有 project-status 技能副本，状态库暂时没人维护。'),
          h('button', {
            type: 'button',
            className: buttonClass('secondary'),
            onClick: () => {
              // v0.85.0（画布标注 settings-page）：设置弹层改成 Tab 分栏，这个入口直达「技能（本项目）」。
              if (typeof props.onOpenSettings === 'function') props.onOpenSettings('skills')
            },
          }, '去「设置 → 技能」安装'),
        ))
      }
      return h('div', {
        className: 'vibe-ws-block',
        'data-vibe-workspace-status': status === null ? (statusError === '' ? 'empty' : 'error') : 'ready',
      }, nodes)
    }

    /**
     * 插件事实块（manifest 元信息）：v0.24.1 起从工作台主页右栏整块移入「设置」页，
     * 放在补齐差异上方。仍是只读展示，缺字段用「—」而不是猜。
     */
    function WorkspaceFacts(props) {
      const detail = props.detail
      const manifest = detail.manifest
      return h('div', {
        className: 'vibe-ws-block',
        'data-vibe-settings-facts': manifest === null ? 'no-manifest' : 'ready',
      },
      h('div', { className: 'vibe-ws-block-head' },
        h('h3', { className: 'vibe-section-title' }, '插件事实'),
        h(Badge, { tone: 'muted', title: '来自项目里的 vibe-studio.json（插件只读）' }, 'manifest'),
      ),
      h(DetailSummaryRows, { rows: detailRowsOf(detail, manifest, props.stateMeta, props.templates) }),
      )
    }

    /** 未纳管 / manifest 坏 / 刷新失败的提示条（工作台与设置页共用）。 */
    function workspaceBarsOf(detail, failure) {
      const nodes = []
      if (failure !== null && failure !== undefined) {
        nodes.push(h('div', { className: 'vibe-stale', role: 'status' },
          '刷新失败：' + errorMessageOf(failure) + '（下面是上一次的结果）'))
      }
      if (detail.manifestError !== '') {
        nodes.push(h(WarningBar, { warnings: ['manifest 无法读取：' + detail.manifestError] }))
      }
      if (detail.managed !== true && detail.manifestError === '') {
        nodes.push(h(NoticeBar, null, '该目录还没有 vibe-studio.json（未纳管）；可在纳管子页补齐后接入。'))
      }
      return nodes
    }

    /** 读取失败态（两个页面共用）。 */
    function WorkspaceFailure(props) {
      return h('div', null,
        h(ErrorBox, { error: props.failure, title: '读不到项目工作台', fallback: '读取项目详情失败。' }),
        h('div', { className: 'vibe-footer' },
          h('button', { type: 'button', className: buttonClass('primary'), onClick: props.onRetry }, '重试'),
          h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onBack }, props.backLabel),
        ),
      )
    }

    /**
     * 项目工作台主页（单页）：只有项目状态块（待办栏已移除，用户明确「暂时不需要」）；
     * 插件事实与补齐差异都在「设置」页。
     * 加载 / 失败态与详情页一致（可刷新 / 重试），数据全部来自同一个 useProjectDetail。
     */
    function WorkspacePanel(props) {
      const detailSource = props.detail
      const state = detailSource.state
      const requestedPath = asString(detailSource.path)
      // state.path 是「这份状态对应的请求路径」：不一致说明 effect 还没跑（刚点卡）或正在换项目，
      // 此时旧项目的 detail / error 都不能冒充当前请求——先当加载中。
      const pendingPath = asString(state.path) !== requestedPath
      const detail = pendingPath ? null : state.detail
      const failure = pendingPath ? null : (state.error !== null && state.error !== undefined ? state.error : null)
      const loading = pendingPath || state.phase === 'loading' || state.phase === 'idle'
      const refreshing = state.phase === 'refreshing'
      const manifest = detail === null || detail === undefined ? null : detail.manifest
      const subtitle = detail === null || detail === undefined
        ? '读取项目状态…'
        : (manifest !== null && manifest.displayName !== '' ? manifest.displayName : detail.dirName) +
          '（' + (manifest !== null && manifest.id !== '' ? manifest.id : '未纳管') + '）'

      const header = h(WorkspaceHeader, {
        title: '项目工作台',
        subtitle,
        onBack: props.onBack,
        backLabel: '返回看板',
        onRefresh: detailSource.reload,
        refreshTitle: '重新读取项目状态与补齐差异（只读）',
        loading,
        refreshing,
      })

      let body
      if (detail === null && failure !== null) {
        body = h(WorkspaceFailure, { failure, onRetry: detailSource.reload, onBack: props.onBack, backLabel: '返回看板' })
      } else if (detail === null) {
        body = h('div', { className: 'vibe-loading', role: 'status', 'aria-live': 'polite' }, '正在读取项目工作台…')
      } else {
        const modules = modulesOfDetail(detail)
        const modulesSummary = modulesSummaryOf(modules)
        body = h('div', null,
          workspaceBarsOf(detail, failure),
          h('div', { className: 'vibe-ws-actions' },
            h('button', {
              type: 'button',
              className: buttonClass('secondary'),
              onClick: props.onModules,
              'data-vibe-open-modules': modules === null ? 'empty' : 'ready',
            }, h(Icon, { name: 'graph' }), modulesSummary === '' ? '功能图（未登记）' : '功能图 · ' + modulesSummary),
            // v0.59.0（R-75 / 提案 0071）：设置入口从面板外壳左下角搬到这里（项目级低频内容：
            // 插件事实 / 只读补齐差异 / 本项目 MCP 分配）。缺注入时不出现按钮，不拿空实现兜。
            typeof props.onSettings === 'function'
              ? h('button', {
                type: 'button',
                className: buttonClass('secondary'),
                onClick: props.onSettings,
                title: '插件事实 / 补齐差异 / 本项目 MCP 分配',
                'data-vibe-open-settings': '',
              }, h(Icon, { name: 'settings' }), '设置')
              : null,
            // v0.37.0（R-51 / 提案 0046）：界面示意图搬成左栏独立入口「UI/UX」，工作台不再有二级页按钮
            // （面板之间没有跳转服务，留着就是死入口）。
          ),
          // 待办栏已移除（用户明确「暂时不需要」）：状态块占满一行，不再套两栏网格。
          h(StatusBlock, {
            status: detail.status,
            statusError: detail.statusError,
            stale: statusStaleOf(detail.status, manifest),
            skillState: statusSkillStateOf(detail),
            skillLegacy: detail !== null && detail.skillsState !== null && detail.skillsState !== undefined
              ? detail.skillsState.legacy.links.length + detail.skillsState.legacy.copies.length
              : 0,
            onOpenSettings: props.onSettings,
          }),
        )
      }

      return h('div', {
        className: 'vibe-root',
        'data-vibe-studio-workspace': '',
        'data-vibe-page': 'project-workspace',
      },
      h('div', { className: 'vibe-page' }, header, h('div', { className: 'vibe-body' }, body)),
      )
    }

    /**
     * 设置弹层的 Tab 分栏（v0.85.0 / 画布标注 settings-page）：一次只渲染一个模块，默认「插件事实」。
     * 顺序与设计稿一致；id 同时用于 aria 关联与探针断言。
     */
    const SETTINGS_TABS = [
      { id: 'facts', label: '插件事实' },
      { id: 'mcp', label: 'MCP（本项目）' },
      { id: 'skills', label: '技能（本项目）' },
      { id: 'diff', label: '补齐差异' },
    ]

    /**
     * 项目详情的设置弹层（v0.19.2 起；v0.59.0 / R-75 起入口 = 项目详情动作区「设置」；
     * v0.85.0 起四个模块收进 Tab 分栏）。
     *
     * 低频 / 项目级内容放这里：**插件事实**（manifest 元信息，v0.24.1 起从主页移入）+
     * 本项目 MCP 分配 + **技能（本项目）**（0090：安装 / 更新 / 重置 / 删除 / 标记定制）+
     * **只读补齐差异**（统计 / 文件树 / manifest 与 git 动作 / 警告）+ 「去纳管子页补齐」。
     * 当前 tab 由组合根持有（props.tab / props.onTab）：关闭再打开回到「插件事实」，
     * 状态块「去设置安装」也能直接落到「技能」tab；组件本身不持状态（探针用纯函数渲染）。
     * 它不再是全局入口（没有项目就没有这个弹层），因此没有「先打开项目」的空态分支。
     * 复用项目详情同一份 detail（不额外请求）；设置弹层不写盘（写盘仍在纳管子页确认后）。
     */
    function WorkspaceSettingsPanel(props) {
      const detailSource = props.detail
      const state = detailSource.state
      const requestedPath = asString(detailSource.path)
      const hasProject = requestedPath !== ''
      const pendingPath = asString(state.path) !== requestedPath
      const detail = pendingPath ? null : state.detail
      const failure = pendingPath ? null : (state.error !== null && state.error !== undefined ? state.error : null)
      const loading = hasProject && (pendingPath || state.phase === 'loading' || state.phase === 'idle')
      const refreshing = state.phase === 'refreshing'
      const manifest = detail === null || detail === undefined ? null : detail.manifest
      const projectLabel = manifest !== null && manifest.displayName !== '' ? manifest.displayName : (detail === null || detail === undefined ? '' : detail.dirName)
      const subtitle = hasProject
        ? (projectLabel === '' ? '项目级工具' : '项目：' + projectLabel + '（' + (manifest !== null && manifest.id !== '' ? manifest.id : '未纳管') + '）')
        : '项目级工具'

      const header = h(WorkspaceHeader, {
        title: '设置',
        subtitle,
        onBack: props.onBackWorkspace,
        backLabel: '返回项目详情',
        onRefresh: detailSource.reload,
        refreshTitle: '重新读取项目详情与补齐差异（只读）',
        loading,
        refreshing,
      })

      let body
      if (detail === null && failure !== null) {
        body = h(WorkspaceFailure, { failure, onRetry: detailSource.reload, onBack: props.onBackWorkspace, backLabel: '返回工作台' })
      } else if (detail === null) {
        body = h('div', { className: 'vibe-loading', role: 'status', 'aria-live': 'polite' }, '正在读取项目详情…')
      } else {
        const canAdopt = detail.plan !== null && detail.plan !== undefined
        const wantedTab = asString(props.tab)
        const activeTab = SETTINGS_TABS.some((item) => item.id === wantedTab) ? wantedTab : 'facts'
        const panelOf = (id, node) => h('div', {
          className: 'vibe-ws-panel',
          role: 'tabpanel',
          id: 'vibe-settings-panel-' + id,
          'aria-labelledby': 'vibe-settings-tab-' + id,
          'data-vibe-settings-panel': id,
        }, node)
        body = h('div', null,
          workspaceBarsOf(detail, failure),
          // v0.85.0（画布标注 settings-page）：四个模块从纵向堆叠改成 Tab 分栏，一次只渲染一个；
          // 当前 tab 由组合根持有（打开设置时重置 facts，状态块「去设置安装」直达 skills）。
          h('div', { className: 'vibe-ws-tabs', role: 'tablist', 'aria-label': '设置分区', 'data-vibe-settings-tabs': '' },
            SETTINGS_TABS.map((item) => h('button', {
              key: item.id,
              type: 'button',
              role: 'tab',
              id: 'vibe-settings-tab-' + item.id,
              className: 'vibe-ws-tab',
              'aria-selected': activeTab === item.id ? 'true' : 'false',
              'data-active': activeTab === item.id ? 'true' : 'false',
              'data-vibe-settings-tab': item.id,
              onClick() {
                if (typeof props.onTab === 'function') props.onTab(item.id)
              },
            }, item.label))),
          activeTab === 'facts'
            // v0.24.1：插件事实整块从工作台主页移到这里（补齐差异上方）。
            ? panelOf('facts', h('div', { className: 'vibe-ws-section', 'data-vibe-settings-facts-section': '' },
              h(WorkspaceFacts, { detail, stateMeta: detailStateOf(detail), templates: props.templates }),
            ))
            : null,
          // R-34（提案 0034）：项目 MCP 分配（全局 MCP 行按项目白名单收窄；只写 .vibe-studio/mcp.json）。
          activeTab === 'mcp' ? panelOf('mcp', h(McpSection, { panel: props.mcp })) : null,
          // R-91（提案 0090）：技能副本管理（安装 / 更新 / 重置 / 删除 / 标记定制）。
          activeTab === 'skills' ? panelOf('skills', h(SkillsSection, { panel: props.skills })) : null,
          activeTab === 'diff' ? panelOf('diff', h(DetailDiffSection, { detail })) : null,
          h('div', { className: 'vibe-footer' },
            canAdopt
              ? h('button', {
                type: 'button',
                className: buttonClass('primary'),
                onClick: () => props.onAdopt(detail.path),
                title: '带这个路径进入纳管子页：先生成差异预览，确认后才补齐',
              }, '去纳管子页补齐')
              : null,
          ),
        )
      }

      return h('div', { className: 'vibe-root', 'data-vibe-studio-settings': '' },
        h('div', { className: 'vibe-page' }, header, h('div', { className: 'vibe-body' }, body)),
      )
    }

    // ==== src/client/capabilities/projects/view/modules-panel.js ====
    /**
     * dsh-vibe-studio — client View：项目功能图页（R-29 / v0.23.0）
     *
     * 只读渲染 `.vibe-studio/modules.json`（host 已经做过形状校验与截断）。四态：
     *  - 未初始化：教用户跑技能 `project-modules`（不发请求，数据本来就来自同一份 detail）；
     *  - 读到台账：分栏（host / client / 共享）→ 能力分组 → 单元卡；点卡片看 guard / 依赖 / 导出；
     *  - 坏文件：只显示 modulesError，项目事实与其余页面照常（INV-3）；
     *  - 加载 / 失败：与项目工作台同一套（共用 WorkspaceHeader / WorkspaceFailure）。
     *
     * 不画依赖连线（提案 0028 Q2 = A）：卡片显示「被依赖 N」，点开看列表，零布局算法、纯 DOM。
     * v0.23.6：页根改成 `.vibe-mod-shell` = 上段滚动看板（`.vibe-root`）+ 下段固定详情卡
     * （`.vibe-mod-dock`，滚动层之外的兄弟节点）；详情卡右上角可收起 / 展开。
     * View 不取数、不发请求（structure.md §3）。
     */

    /** 单元卡：id + 何时用 + 徽标 + 被依赖数（点一下选中）。 */
    function ModulesUnitCard(props) {
      const unit = props.unit
      const badges = modulesUnitBadgesOf(unit)
      const dependents = props.dependents
      return h('button', {
        type: 'button',
        className: 'vibe-mod-card',
        'data-vibe-mod': asString(unit.id),
        'data-active': props.active ? 'true' : 'false',
        'aria-pressed': props.active ? 'true' : 'false',
        onClick: () => props.onSelect(asString(unit.id)),
      },
        h('span', { className: 'vibe-mod-id' }, asString(unit.id)),
        h('span', { className: 'vibe-mod-when' }, asString(unit.whenToUse)),
        h('span', { className: 'vibe-mod-meta' },
          badges.map((badge) => h('span', { key: badge, className: 'vibe-mod-badge', 'data-badge': badge }, badge)),
          dependents > 0 ? h('span', { className: 'vibe-mod-deps' }, '被依赖 ' + String(dependents)) : null,
        ),
      )
    }

    /**
     * 选中单元的详情：guard / constraints / 依赖 / 导出 / 关键词。
     *
     * v0.23.6：详情卡从滚动内容里移到面板底部固定区（由 ModulesPanel 放兄弟节点），
     * 右上角加收起按钮——滚动看卡片时详情不动，收起后只留一行标题（省出看板高度）。
     * 收起状态只影响展示，不取数、不改选中项（View 无业务状态）。
     */
    function ModulesUnitDetail(props) {
      const unit = props.unit
      const collapsed = props.collapsed === true
      const onToggle = typeof props.onToggle === 'function' ? props.onToggle : null
      const toggleButton = onToggle === null
        ? null
        : h('button', {
          type: 'button',
          className: 'vibe-mod-detail-toggle',
          'data-vibe-mod-detail-toggle': '',
          'data-collapsed': collapsed ? 'true' : 'false',
          'aria-expanded': collapsed ? 'false' : 'true',
          title: collapsed ? '展开详情' : '收起详情',
          'aria-label': collapsed ? '展开详情' : '收起详情',
          onClick: onToggle,
        }, h(Icon, { name: collapsed ? 'chevron-up' : 'chevron-down' }))
      if (unit === null || unit === undefined) {
        return h('div', {
          className: 'vibe-mod-detail',
          'data-vibe-mod-detail': 'empty',
          'data-collapsed': collapsed ? 'true' : 'false',
        },
          h('div', { className: 'vibe-mod-detail-head' },
            h('div', { className: 'vibe-mod-detail-head-main' },
              h('span', { className: 'vibe-mod-id' }, '功能单元详情'),
            ),
            toggleButton,
          ),
          collapsed ? null : h('div', { className: 'vibe-mod-detail-body' },
            h('p', { className: 'vibe-field-hint' }, '点任意一张卡片看它的红线、依赖与导出。'),
          ),
        )
      }
      const rows = []
      const dependsText = modulesDependsTextOf(unit)
      const guard = asString(unit.guard)
      const exportsText = Array.isArray(unit.exports) ? unit.exports.map((item) => asString(item)).filter((item) => item !== '').join('、') : ''
      const constraintsText = Array.isArray(unit.constraints) ? unit.constraints.map((item) => asString(item)).filter((item) => item !== '').join('、') : ''
      const keywordsText = Array.isArray(unit.keywords) ? unit.keywords.map((item) => asString(item)).filter((item) => item !== '').join('、') : ''
      if (guard !== '') rows.push({ key: 'guard', label: '降级边界', value: guard })
      if (constraintsText !== '') rows.push({ key: 'constraints', label: '硬约束', value: constraintsText })
      if (dependsText !== '') rows.push({ key: 'dependsOn', label: '依赖', value: dependsText })
      if (exportsText !== '') rows.push({ key: 'exports', label: '可复用导出', value: exportsText })
      if (keywordsText !== '') rows.push({ key: 'keywords', label: '别名', value: keywordsText })
      return h('div', {
        className: 'vibe-mod-detail',
        'data-vibe-mod-detail': asString(unit.id),
        'data-collapsed': collapsed ? 'true' : 'false',
      },
        h('div', { className: 'vibe-mod-detail-head' },
          h('div', { className: 'vibe-mod-detail-head-main' },
            h('span', { className: 'vibe-mod-id' }, asString(unit.id)),
            h('span', { className: 'vibe-mod-when' }, asString(unit.whenToUse)),
          ),
          toggleButton,
        ),
        collapsed
          ? null
          : h('div', { className: 'vibe-mod-detail-body' },
            rows.length === 0
              ? h('p', { className: 'vibe-field-hint' }, '这条单元还没写 guard / 依赖 / 导出（level: stub 时正常）。')
              : h('div', { className: 'vibe-ws-rows' }, rows.map((row) => h('div', { key: row.key, className: 'vibe-ws-row' },
                h('span', { className: 'vibe-ws-row-key' }, row.label),
                h('span', { className: 'vibe-ws-row-value' }, row.value),
              ))),
          ),
      )
    }

    /** 一个能力的单元网格。 */
    function ModulesCapabilityBlock(props) {
      return h('div', { className: 'vibe-mod-cap', 'data-vibe-mod-cap': props.capability },
        h('h4', { className: 'vibe-mod-cap-title' }, props.capability),
        h('div', { className: 'vibe-mod-cards' }, props.units.map((unit) => h(ModulesUnitCard, {
          key: asString(unit.id),
          unit,
          dependents: typeof props.dependents[asString(unit.id)] === 'number' ? props.dependents[asString(unit.id)] : 0,
          active: asString(unit.id) === props.selectedId,
          onSelect: props.onSelect,
        }))),
      )
    }

    /** 一栏（host / client / 共享）。 */
    function ModulesSideColumn(props) {
      return h('div', { className: 'vibe-mod-side', 'data-vibe-mod-side': props.group.side },
        h('h3', { className: 'vibe-mod-side-title' }, props.group.label),
        props.group.capabilities.map((entry) => h(ModulesCapabilityBlock, {
          key: entry.capability,
          capability: entry.capability,
          units: entry.units,
          dependents: props.dependents,
          selectedId: props.selectedId,
          onSelect: props.onSelect,
        })),
      )
    }

    function ModulesPanel(props) {
      const detailSource = props.detail
      const state = detailSource.state
      const requestedPath = asString(detailSource.path)
      const pendingPath = asString(state.path) !== requestedPath
      const detail = pendingPath ? null : state.detail
      const failure = pendingPath ? null : (state.error !== null && state.error !== undefined ? state.error : null)
      const loading = pendingPath || state.phase === 'loading' || state.phase === 'idle'
      const refreshing = state.phase === 'refreshing'
      const manifest = detail === null || detail === undefined ? null : detail.manifest
      const modules = modulesOfDetail(detail)
      const modulesError = modulesErrorOfDetail(detail)
      const selectedIdRaw = props.selectedId
      const [selectedId, setSelectedId] = useState(asString(selectedIdRaw))
      const selectUnit = useCallback((id) => setSelectedId(asString(id)), [])
      // v0.23.6：底部详情卡的收起状态（默认展开；只影响展示，不重新取数）。
      const [detailCollapsed, setDetailCollapsed] = useState(false)
      const toggleDetailCollapsed = useCallback(() => setDetailCollapsed((value) => value !== true), [])

      const subtitle = detail === null || detail === undefined
        ? '读取功能台账…'
        : (manifest !== null && manifest.displayName !== '' ? manifest.displayName : detail.dirName) + '（只读）'

      const header = h(WorkspaceHeader, {
        title: '功能图',
        subtitle,
        onBack: props.onBack,
        backLabel: '返回工作台',
        onRefresh: detailSource.reload,
        refreshTitle: '重新读取功能台账与覆盖率（只读）',
        loading,
        refreshing,
      })

      let body
      // 详情卡固定在面板底部（滚动层之外），只有读到台账、真的有单元时才出现。
      let detailDock = null
      if (detail === null && failure !== null) {
        body = h(WorkspaceFailure, { failure, onRetry: detailSource.reload, onBack: props.onBack, backLabel: '返回工作台' })
      } else if (detail === null) {
        body = h('div', { className: 'vibe-loading', role: 'status', 'aria-live': 'polite' }, '正在读取功能台账…')
      } else if (modulesError !== '') {
        body = h('div', { className: 'vibe-section', 'data-vibe-modules-error': '' },
          h('h3', { className: 'vibe-section-title' }, '功能台账读不出来'),
          h('p', { className: 'vibe-meta' }, modulesError),
          h('p', { className: 'vibe-field-hint' },
            '项目事实与其它页面不受影响。修好 `.vibe-studio/modules.json` 后点「刷新」，或让 AI 按技能 `project-modules` 重建。'),
        )
      } else if (modules === null) {
        body = h('div', { className: 'vibe-section', 'data-vibe-modules-empty': '' },
          h('h3', { className: 'vibe-section-title' }, '还没有功能台账'),
          h('p', { className: 'vibe-meta' },
            '让 AI 维护 `.vibe-studio/modules.json`（技能 `project-modules`）后，这里会把项目拆成一张可读的功能地图。'),
          h('p', { className: 'vibe-field-hint' },
            '一句话触发：「按 project-modules 技能给这个项目登记功能模块」。登记完点「刷新」即可看到。'),
        )
      } else {
        const groups = modulesGroupsOf(modules)
        const dependents = modulesDependentsOf(modules)
        const freshness = modulesFreshnessOf(modules, manifest, props.nowMs)
        const units = modules.units
        const selectedUnit = units.find((unit) => asString(unit.id) === selectedId) ?? null
        const uncovered = modulesUncoveredOf(modules)
        const warnings = Array.isArray(modules.warnings) ? modules.warnings : []
        body = h('div', { 'data-vibe-modules-panel': String(units.length) },
          h('div', { className: 'vibe-mod-summary' },
            h('span', { className: 'vibe-mod-summary-main', 'data-vibe-modules-stats': '' }, modulesStatsTextOf(modules)),
            h('span', { className: 'vibe-mod-summary-coverage', 'data-vibe-modules-coverage': '' }, modulesCoverageTextOf(modules.coverage)),
            freshness.text !== ''
              ? h('span', {
                className: 'vibe-mod-summary-fresh',
                'data-vibe-modules-stale': freshness.stale ? 'true' : 'false',
              }, freshness.text)
              : null,
          ),
          groups.length === 0
            ? h('p', { className: 'vibe-field-hint' }, '台账里还没有单元。')
            : h('div', { className: 'vibe-mod-board' }, groups.map((group) => h(ModulesSideColumn, {
              key: group.side,
              group,
              dependents,
              selectedId,
              onSelect: selectUnit,
            }))),
          uncovered.length > 0
            ? h('div', { className: 'vibe-section', 'data-vibe-modules-uncovered': String(uncovered.length) },
              h('h3', { className: 'vibe-section-title' }, '还没归到任何功能单元的文件'),
              h('ul', { className: 'vibe-ws-list' }, uncovered.map((file) => h('li', { key: file }, file))),
              h('p', { className: 'vibe-field-hint' },
                '补法：给相关单元加 `owns`（如 `src/tasks/**`），或为它们新登记一条单元。覆盖率只用于提示，不影响任何判断。'),
            )
            : null,
          warnings.length > 0
            ? h('div', { className: 'vibe-section', 'data-vibe-modules-warnings': String(warnings.length) },
              h('h3', { className: 'vibe-section-title' }, '台账里的小问题'),
              h('ul', { className: 'vibe-ws-list' }, warnings.map((line, index) => h('li', { key: 'warn-' + String(index) }, line))),
            )
            : null,
        )
        detailDock = h('div', { className: 'vibe-mod-dock', 'data-vibe-mod-dock': '' },
          h('div', { className: 'vibe-page' },
            h(ModulesUnitDetail, {
              unit: selectedUnit,
              collapsed: detailCollapsed,
              onToggle: toggleDetailCollapsed,
            }),
          ),
        )
      }

      // 页面根是「可滚内容 + 底部固定详情卡」的 flex 壳（v0.23.6）：
      // `.vibe-root` 仍是唯一的滚动层（外壳不滚，v0.23.5 约束不变），详情卡是它的**兄弟节点**，
      // 所以上下滚动时卡片不动；卡片右上角可收起，收起后只占一行。
      return h('div', { className: 'vibe-mod-shell', 'data-vibe-studio-modules': '' },
        h('div', { className: 'vibe-root' },
          h('div', { className: 'vibe-page', 'data-vibe-page': 'modules' }, header, h('div', { className: 'vibe-body' }, body)),
        ),
        detailDock,
      )
    }

    // ==== src/client/capabilities/projects/view/create-panel.js ====
    /**
     * dsh-vibe-studio — client View：创建子页（R-9）
     *
     * 三个阶段一块画：填表 / 计划预览 / 执行日志（含完成、失败、已取消的收尾态）。
     * 所有状态与动作来自 useCreateWizard（ViewModel）；本文件不取数、不发请求、不做校验规则。
     * 排版 / 颜色走 theme.js 的 `vibe-` 类名（DSH 设计令牌），组件里不写颜色值与内联样式。
     */

    /** 目标位置摘要：父目录 + 目录名（没配父目录时给出填空提示）。 */
    function targetPreviewOf(form, configuredParent) {
      const name = form.id === '' ? '（项目名称）' : form.id
      return asString(configuredParent) === '' ? '' : asString(configuredParent) + '/' + name
    }

    /** 阶段一：填表。 */
    function CreateFormSection(props) {
      const wizard = props.wizard
      const form = wizard.form
      const issues = Array.isArray(wizard.issues) ? wizard.issues : []
      const parentConfigured = wizard.configuredParent !== ''
      return h('div', null,
        h('div', { className: 'vibe-form', 'data-vibe-page': 'create-form' },
          h(Field, {
            field: 'id',
            label: '项目名称',
            value: form.id,
            placeholder: 'my-plugin',
            hint: '目录名 = 包名 = 插件 id；格式由引擎校验（小写 kebab-case），面板不重复实现规则。',
            onChange: (value) => wizard.setField('id', value),
          }),
          h(Field, {
            field: 'displayName',
            label: '显示名称',
            value: form.displayName,
            placeholder: '我的插件',
            hint: '只写进 manifest 用作卡片展示名，不污染项目元数据。',
            onChange: (value) => wizard.setField('displayName', value),
          }),
          h(TemplateSelect, {
            templates: props.templates,
            value: form.template,
            hint: '模板内容与文件规则由引擎与资产决定（INV-1）；默认 DSH 插件，选 Obsidian 插件会生成其骨架与 docs。',
            onChange: (value) => wizard.setTemplate(value),
          }),
          h(SkillPicker, {
            skills: filterSkillsForTemplate(props.skills, form.template),
            selected: form.skills,
            label: '技能（可选）',
            hint: '勾选会把技能复制成真实副本到项目的 .agents/skills（随项目入库）；创建后可在项目详情的「设置 → 技能」里安装 / 更新 / 删除。',
            onToggle: wizard.toggleSkill,
          }),
          parentConfigured
            ? h('div', { className: 'vibe-field' },
              h('span', { className: 'vibe-field-label' }, '目标位置'),
              h('div', { className: 'vibe-text' }, targetPreviewOf(form, wizard.configuredParent)),
              h('span', { className: 'vibe-field-hint' }, '父目录取自「插件」页里的配置（config.projectParent，保存立即生效）；目录名 = 项目名称。'),
            )
            : h(Field, {
              field: 'parent',
              label: '目标位置（父目录绝对路径）',
              value: form.parent,
              placeholder: '/Users/me/projects',
              hint: '可以在左栏「插件」页给本插件配置项目父目录；没配置时必须在这里填绝对路径（父目录必须已存在）。',
              onChange: (value) => wizard.setField('parent', value),
            }),
          h(Toggle, {
            field: 'git',
            label: '启用 git（git init + 提交前检查 hook）',
            checked: form.git,
            hint: '默认启用；hook 直接写入 .git/hooks/pre-commit，不入库。',
            onChange: wizard.setGit,
          }),
        ),
        issues.length === 0
          ? null
          : h('ul', { className: 'vibe-issues', role: 'alert' },
            issues.map((issue) => h('li', { key: issue.field }, issue.message)),
          ),
        h('div', { className: 'vibe-footer' },
          h('button', { type: 'button', className: buttonClass('primary'), onClick: wizard.submitPlan }, '生成计划'),
          h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onBack }, '取消'),
        ),
      )
    }

    /** 阶段二：计划预览（只读，确认后才允许执行）。 */
    function CreatePreviewSection(props) {
      const wizard = props.wizard
      const plan = wizard.plan
      if (plan === null || plan === undefined) return null
      const stats = wizard.planStats === null || wizard.planStats === undefined
        ? { write: 0, skip: 0, total: 0 }
        : wizard.planStats
      return h('div', null,
        h('div', { className: 'vibe-panel', 'data-vibe-page': 'create-preview' },
          h('div', { className: 'vibe-summary' },
            h('span', { className: 'vibe-summary-key' }, '目标目录'),
            h('span', { className: 'vibe-summary-value' }, plan.target),
            h('span', { className: 'vibe-summary-key' }, '模板'),
            h('span', { className: 'vibe-summary-value' }, plan.template),
            h('span', { className: 'vibe-summary-key' }, '文件'),
            h('span', { className: 'vibe-summary-value' }, '将写入 ' + String(stats.write) + ' 个，跳过 ' + String(stats.skip) + ' 个（零覆盖）'),
            h('span', { className: 'vibe-summary-key' }, '技能'),
            h('span', { className: 'vibe-summary-value' }, plan.skills.length === 0 ? '未选择' : plan.skills.join(' / ')),
            h('span', { className: 'vibe-summary-key' }, 'manifest'),
            h('span', { className: 'vibe-summary-value' }, manifestSummaryOf(plan.manifestAction)),
            h('span', { className: 'vibe-summary-key' }, 'git'),
            h('span', { className: 'vibe-summary-value' }, gitSummaryOf(plan.git)),
            h('span', { className: 'vibe-summary-key' }, '计划摘要'),
            h('span', { className: 'vibe-summary-value' }, shortDigestOf(plan.digest) + '（执行时由 host 重算比对）'),
          ),
        ),
        h('div', { className: 'vibe-section' },
          h('h3', { className: 'vibe-section-title' }, '将写入的文件树'),
          h(PlanFileRows, { rows: wizard.planRows }),
        ),
        h(WarningBar, { warnings: plan.warnings }),
        h('div', { className: 'vibe-footer' },
          h('button', { type: 'button', className: buttonClass('primary'), onClick: wizard.submitApply }, '确认执行'),
          h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onBackForm }, '返回修改'),
        ),
      )
    }

    /** 任务运行中：进度 + 逐行日志 + 取消。 */
    function CreateRunningSection(props) {
      const wizard = props.wizard
      return h('div', null,
        h('div', { className: 'vibe-loading', role: 'status', 'aria-live': 'polite', 'data-vibe-page': 'create-running' }, props.title),
        h(LogPanel, { lines: logLinesOf(wizard) }),
        h('div', { className: 'vibe-footer' },
          h('button', { type: 'button', className: buttonClass('secondary'), onClick: wizard.cancel }, '取消任务'),
        ),
      )
    }

    /** 完成态。 */
    function CreateDoneSection(props) {
      const wizard = props.wizard
      const job = wizard.job
      const outcome = job === null || job === undefined ? null : job.outcome
      const changed = outcome === null ? 0 : outcome.changed
      const skipped = outcome === null ? 0 : outcome.skipped
      const degraded = job !== null && job !== undefined && job.degraded === true
      const target = targetPathOf(wizard.plan)
      const handover = wizard.handover
      const hasHandover = handover !== null && handover !== undefined && handover.delivered === true
      return h('div', null,
        h(NoticeBar, { tone: 'ok' },
          '已创建：写入 ' + String(changed) + ' 个文件，跳过 ' + String(skipped) + ' 个' +
            (degraded ? '；git 步骤已降级（宿主没有 subprocess）' : '') + '。',
        ),
        h(HandoverNotice, { handover, opened: wizard.opened }),
        target === '' ? null : h('div', { className: 'vibe-meta' }, '目标目录：' + target),
        h(LogPanel, { lines: logLinesOf(wizard) }),
        h('div', { className: 'vibe-footer' },
          hasHandover ? h('button', { type: 'button', className: buttonClass('secondary'), onClick: wizard.openHandover }, '打开交接会话') : null,
          h('button', { type: 'button', className: buttonClass('primary'), onClick: props.onHome }, '回到看板'),
          h('button', { type: 'button', className: buttonClass('secondary'), onClick: wizard.reset }, '再建一个'),
        ),
      )
    }

    /** 失败态：host 的 message + 按 code 的提示 + 日志。 */
    function CreateFailedSection(props) {
      const wizard = props.wizard
      const handover = wizard.handover
      const hasHandover = handover !== null && handover !== undefined && handover.delivered === true
      return h('div', null,
        h(ErrorBox, { error: wizard.error, title: '创建失败', fallback: '任务失败；请返回修改后重试。' }),
        h(HandoverNotice, { handover, opened: wizard.opened }),
        h(LogPanel, { lines: logLinesOf(wizard) }),
        h('div', { className: 'vibe-footer' },
          hasHandover ? h('button', { type: 'button', className: buttonClass('secondary'), onClick: wizard.openHandover }, '打开交接会话') : null,
          h('button', { type: 'button', className: buttonClass('primary'), onClick: wizard.backToForm }, '返回修改'),
          h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onHome }, '回到看板'),
        ),
      )
    }

    /** 已取消：写盘已停，已写入的文件交给用户处理。 */
    function CreateCancelledSection(props) {
      const wizard = props.wizard
      return h('div', null,
        h(NoticeBar, null, '已取消：不再产生新的写盘；已写入的文件保留在目标目录，可在看板里查看。'),
        h(LogPanel, { lines: logLinesOf(wizard) }),
        h('div', { className: 'vibe-footer' },
          h('button', { type: 'button', className: buttonClass('primary'), onClick: wizard.backToForm }, '返回修改'),
          h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onHome }, '回到看板'),
        ),
      )
    }

    /** 创建子页：按阶段装配上面的分块。 */
    function CreatePanel(props) {
      const wizard = props.wizard
      const phase = wizard.phase

      let section
      if (phase === 'planning') {
        section = h(CreateRunningSection, { wizard, title: '正在生成计划（只读，不写盘）…' })
      } else if (phase === 'preview') {
        section = h(CreatePreviewSection, { wizard, onBackForm: wizard.backToForm })
      } else if (phase === 'applying') {
        section = h(CreateRunningSection, { wizard, title: '正在执行计划：逐行输出见下…' })
      } else if (phase === 'done') {
        section = h(CreateDoneSection, { wizard, onHome: props.onBack })
      } else if (phase === 'failed') {
        section = h(CreateFailedSection, { wizard, onHome: props.onBack })
      } else if (phase === 'cancelled') {
        section = h(CreateCancelledSection, { wizard, onHome: props.onBack })
      } else {
        section = h(CreateFormSection, { wizard, onBack: props.onBack, templates: props.templates, skills: props.skills })
      }

      return h('div', { className: 'vibe-root', 'data-vibe-studio-create': '' },
        h('div', { className: 'vibe-page' },
          h('div', { className: 'vibe-head' },
            h('div', { className: 'vibe-heading' },
              h('h2', { className: 'vibe-title' }, '新建项目'),
              h('p', { className: 'vibe-subtitle' }, '填表 → 计划预览（只读）→ 确认执行并逐行看日志；写盘只发生在你确认之后。'),
            ),
            h('div', { className: 'vibe-actions' },
              h(PageSwitch, { active: PAGE_CREATE, onAdopt: props.onAdopt }),
              h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onBack }, '返回看板'),
            ),
          ),
          h(Stepper, { step: wizard.step }),
          h('div', { className: 'vibe-body' }, section),
        ),
      )
    }

    // ==== src/client/capabilities/projects/view/adopt-panel.js ====
    /**
     * dsh-vibe-studio — client View：纳管子页（R-10）
     *
     * 三个阶段一块画：选目录 / 差异预览 / 补齐日志（含完成、失败、已取消的收尾态）。
     * 所有状态与动作来自 useAdoptWizard（ViewModel）；本文件不取数、不发请求、不做校验规则。
     * 与创建子页共用 LogPanel / PlanFileRows / Stepper / ErrorBox 与同一套任务轮询。
     * R-31（v0.24.0）：预览里多一块「内容不一致」逐项勾选（默认不勾、不可覆盖项禁用）；
     * 只有用户勾选并确认后，apply 才带 overwrite 白名单。
     * 排版 / 颜色走 theme.js 的 `vibe-` 类名（DSH 设计令牌），组件里不写颜色值与内联样式。
     */

    /** 归属一句话：目标目录是否已被管理（判定来自 host 的 inspectProject）。 */
    function ownershipTextOf(detail) {
      if (detail === null || detail === undefined) return ''
      if (detail.managed === true) return '已纳管（默认只补缺失项，已有内容零覆盖）'
      return '未纳管（补齐后将写入 vibe-studio.json）'
    }

    /** 阶段一：选目标目录（候选列表点选，或手填绝对路径）。 */
    function AdoptFormSection(props) {
      const wizard = props.wizard
      const form = wizard.form
      const issues = Array.isArray(wizard.issues) ? wizard.issues : []
      const configuredParent = asString(props.configuredParent)
      return h('div', null,
        h('div', { className: 'vibe-form', 'data-vibe-page': 'adopt-form' },
          h('div', { className: 'vibe-field' },
            h('span', { className: 'vibe-field-label' }, '候选目录（已存在但还没被管理）'),
            h('div', { className: 'vibe-field-hint' },
              configuredParent === ''
                ? '还没配置项目父目录（config.projectParent）；可在左栏「插件」页给本插件配置，或在下面直接填写目标目录的绝对路径。'
                : '来自扫描目录 ' + configuredParent + '；点一项自动填入目标路径。',
            ),
            h(CandidateList, {
              candidates: props.candidates,
              selected: form.path,
              onSelect: wizard.selectCandidate,
            }),
            h('div', { className: 'vibe-footer' },
              h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onRescan }, '重新扫描'),
            ),
          ),
          h(Field, {
            field: 'path',
            label: '目标目录（绝对路径）',
            value: form.path,
            placeholder: '/Users/me/projects/my-plugin',
            hint: '目录必须已存在；是否存在、目录名能否当 id 由引擎判定（面板不重复实现规则）。',
            onChange: (value) => wizard.setField('path', value),
          }),
          h(Field, {
            field: 'displayName',
            label: '显示名称（可选）',
            value: form.displayName,
            placeholder: '我的插件',
            hint: '只对还没有 manifest 的目录生效，留空则用目录名；已纳管项目以 manifest 为准。',
            onChange: (value) => wizard.setField('displayName', value),
          }),
          h(TemplateSelect, {
            templates: props.templates,
            value: form.template,
            hint: '目标目录已有 manifest 时以 manifest 的模板为准；否则用这里选的模板生成补齐计划。',
            onChange: (value) => wizard.setField('template', value),
          }),
          h(SkillPicker, {
            skills: filterSkillsForTemplate(props.skills, form.template),
            selected: form.skills,
            label: '技能（可选）',
            hint: '勾选会把技能复制成真实副本到 .agents/skills；已有 manifest 时默认不改 manifest，勾选合并才写 skills。',
            onToggle: wizard.toggleSkill,
          }),
        ),
        issues.length === 0
          ? null
          : h('ul', { className: 'vibe-issues', role: 'alert' },
            issues.map((issue) => h('li', { key: issue.field }, issue.message)),
          ),
        h('div', { className: 'vibe-footer' },
          h('button', { type: 'button', className: buttonClass('primary'), onClick: wizard.submitScan }, '生成差异预览'),
          h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onBack }, '取消'),
        ),
      )
    }

    /**
     * 内容不一致（冲突）区块（R-31）：同名但内容不同的文件逐项勾选是否覆盖。
     * 默认不勾（零覆盖）；不可覆盖项（host 给 writable === false：符号链接 / 目录等）禁用并说明原因。
     * 这里只收集用户选择，是否真覆盖由 host 在 apply 时按白名单 + 摘要复核（INV-1 / INV-5）。
     */
    function AdoptConflictSection(props) {
      const conflicts = Array.isArray(props.conflicts) ? props.conflicts : []
      if (conflicts.length === 0) return null
      const selected = Array.isArray(props.selected) ? props.selected : []
      const writable = conflicts.filter((item) => item.writable === true)
      const selectedCount = writable.filter((item) => selected.includes(item.rel)).length
      const allSelected = writable.length > 0 && selectedCount === writable.length
      return h('div', {
        className: 'vibe-section',
        'data-vibe-conflicts': String(conflicts.length),
      },
        h('h3', { className: 'vibe-section-title' }, '内容不一致（' + String(conflicts.length) + '）'),
        h('p', { className: 'vibe-field-hint' },
          '这些同名文件已经存在且内容与模板不同；默认不覆盖。勾选后点「确认补齐」才会用模板内容替换（不可恢复，建议先提交或备份）。',
        ),
        h('label', { className: 'vibe-check-row' },
          h('input', {
            type: 'checkbox',
            className: 'vibe-check',
            checked: allSelected,
            disabled: writable.length === 0,
            'data-vibe-overwrite-all': '',
            onChange(event) {
              const target = event !== null && typeof event === 'object' ? event.target : undefined
              if (typeof props.onToggleAll !== 'function') return
              props.onToggleAll(target !== undefined && target !== null ? target.checked === true : event === true)
            },
          }),
          h('span', null,
            h('span', { className: 'vibe-check-label' }, '全选可覆盖的冲突项'),
            h('div', { className: 'vibe-field-hint' },
              writable.length === 0
                ? '没有可覆盖的冲突项（都不是普通文件）；请手动处理。'
                : '已选 ' + String(selectedCount) + ' / ' + String(writable.length) + ' 项',
            ),
          ),
        ),
        h('div', null, conflicts.map((item) => {
          const writableItem = item.writable === true
          return h('label', { key: item.rel, className: 'vibe-check-row' },
            h('input', {
              type: 'checkbox',
              className: 'vibe-check',
              checked: selected.includes(item.rel),
              disabled: writableItem !== true,
              title: writableItem
                ? '勾选后确认补齐将用模板内容覆盖 ' + item.rel
                : '不是普通文件（符号链接 / 目录等），不能覆盖；请手动处理',
              'data-vibe-conflict': item.rel,
              'data-vibe-conflict-writable': writableItem ? 'true' : 'false',
              onChange() {
                if (typeof props.onToggle === 'function') props.onToggle(item.rel)
              },
            }),
            h('span', null,
              h('span', { className: 'vibe-check-label' }, item.rel),
              item.reason === '' ? null : h('div', { className: 'vibe-field-hint' }, item.reason),
            ),
          )
        })),
      )
    }

    /** 阶段二：差异预览（只读；默认零覆盖，冲突项需逐项勾选后才会被覆盖）。 */
    function AdoptPreviewSection(props) {
      const wizard = props.wizard
      const plan = wizard.plan
      if (plan === null || plan === undefined) return null
      const detail = wizard.detail
      const stats = wizard.planStats === null || wizard.planStats === undefined
        ? { write: 0, skip: 0, conflict: 0, total: 0 }
        : wizard.planStats
      const conflicts = Array.isArray(wizard.conflicts) ? wizard.conflicts : []
      const overwrite = Array.isArray(wizard.overwrite) ? wizard.overwrite : []
      const conflictCount = stats.conflict > 0 ? stats.conflict : 0
      const overwriteCount = conflicts.filter((item) => item.writable === true && overwrite.includes(item.rel)).length
      const applyLabel = conflictCount === 0
        ? '确认补齐'
        : (overwriteCount > 0 ? '确认补齐并覆盖 ' + String(overwriteCount) + ' 个' : '确认补齐（不覆盖冲突）')
      const statsText = '将写入 ' + String(stats.write) + ' 个，跳过 ' + String(stats.skip) + ' 个' +
        (conflictCount > 0
          ? '（其中 ' + String(conflictCount) + ' 个内容不一致，需你确认是否覆盖）'
          : '（零覆盖）')
      const manifestError = detail === null || detail === undefined ? '' : asString(detail.manifestError)
      return h('div', null,
        h('div', { className: 'vibe-panel', 'data-vibe-page': 'adopt-preview' },
          h('div', { className: 'vibe-summary' },
            h('span', { className: 'vibe-summary-key' }, '目标目录'),
            h('span', { className: 'vibe-summary-value' }, plan.target),
            h('span', { className: 'vibe-summary-key' }, '归属'),
            h('span', { className: 'vibe-summary-value' }, ownershipTextOf(detail)),
            h('span', { className: 'vibe-summary-key' }, '项目 id'),
            h('span', { className: 'vibe-summary-value' }, plan.id),
            h('span', { className: 'vibe-summary-key' }, '显示名称'),
            h('span', { className: 'vibe-summary-value' }, plan.displayName),
            h('span', { className: 'vibe-summary-key' }, '模板'),
            h('span', { className: 'vibe-summary-value' }, plan.template),
            h('span', { className: 'vibe-summary-key' }, '文件'),
            h('span', { className: 'vibe-summary-value' }, statsText),
            h('span', { className: 'vibe-summary-key' }, '技能'),
            h('span', { className: 'vibe-summary-value' }, plan.skills.length === 0 ? '未选择' : plan.skills.join(' / ')),
            h('span', { className: 'vibe-summary-key' }, 'manifest'),
            h('span', { className: 'vibe-summary-value' }, manifestSummaryOf(plan.manifestAction)),
            h('span', { className: 'vibe-summary-key' }, 'git'),
            h('span', { className: 'vibe-summary-value' }, gitSummaryOf(plan.git)),
            h('span', { className: 'vibe-summary-key' }, '计划摘要'),
            h('span', { className: 'vibe-summary-value' }, shortDigestOf(plan.digest) + '（执行时由 host 重算比对）'),
          ),
        ),
        detail !== null && detail !== undefined && detail.managed === true
          ? h(Toggle, {
            field: 'mergeManifest',
            label: '同时合并 manifest.skills（默认不改 manifest）',
            checked: wizard.form.mergeManifest === true,
            hint: '勾选后计划把 manifest 标成「更新」并合并 skills；模板文件仍零覆盖。切换会重新生成计划。',
            onChange: wizard.setMergeManifest,
          })
          : null,
        h(AdoptConflictSection, {
          conflicts,
          selected: overwrite,
          onToggle: wizard.toggleOverwrite,
          onToggleAll: wizard.setAllOverwrite,
        }),
        h('div', { className: 'vibe-section' },
          h('h3', { className: 'vibe-section-title' }, '补齐计划（只写缺失文件）'),
          h(PlanFileRows, { rows: wizard.planRows }),
        ),
        manifestError === '' ? null : h(WarningBar, { warnings: ['manifest 无法读取：' + manifestError] }),
        h(WarningBar, { warnings: plan.warnings }),
        h('div', { className: 'vibe-footer' },
          h('button', { type: 'button', className: buttonClass('primary'), onClick: wizard.submitApply }, applyLabel),
          h('button', { type: 'button', className: buttonClass('secondary'), onClick: wizard.backToForm }, '返回重选'),
        ),
      )
    }

    /** 任务运行中：进度 + 逐行日志 + 取消。 */
    function AdoptRunningSection(props) {
      const wizard = props.wizard
      return h('div', null,
        h('div', { className: 'vibe-loading', role: 'status', 'aria-live': 'polite', 'data-vibe-page': 'adopt-running' }, props.title),
        h(LogPanel, { lines: logLinesOf(wizard) }),
        h('div', { className: 'vibe-footer' },
          h('button', { type: 'button', className: buttonClass('secondary'), onClick: wizard.cancel }, '取消任务'),
        ),
      )
    }

    /** 完成态。 */
    function AdoptDoneSection(props) {
      const wizard = props.wizard
      const job = wizard.job
      const outcome = job === null || job === undefined ? null : job.outcome
      const changed = outcome === null ? 0 : outcome.changed
      const skipped = outcome === null ? 0 : outcome.skipped
      // 覆盖数（R-31）：>0 时完成态写「其中覆盖 K 个」；否则保持原来的「（零覆盖）」文案。
      const overwritten = outcome === null || typeof outcome.overwritten !== 'number' ? 0 : outcome.overwritten
      const degraded = job !== null && job !== undefined && job.degraded === true
      const target = targetPathOf(wizard.plan)
      const handover = wizard.handover
      const hasHandover = handover !== null && handover !== undefined && handover.delivered === true
      return h('div', null,
        h(NoticeBar, { tone: 'ok' },
          '已纳管：写入 ' + String(changed) + ' 个文件' +
            (overwritten > 0 ? '（其中覆盖 ' + String(overwritten) + ' 个）' : '') +
            '，跳过 ' + String(skipped) + ' 个' + (overwritten > 0 ? '' : '（零覆盖）') +
            (degraded ? '；git 步骤已降级（宿主没有 subprocess）' : '') + '。',
        ),
        h(HandoverNotice, { handover, opened: wizard.opened }),
        target === '' ? null : h('div', { className: 'vibe-meta' }, '目标目录：' + target),
        h(LogPanel, { lines: logLinesOf(wizard) }),
        h('div', { className: 'vibe-footer' },
          hasHandover ? h('button', { type: 'button', className: buttonClass('secondary'), onClick: wizard.openHandover }, '打开交接会话') : null,
          h('button', { type: 'button', className: buttonClass('primary'), onClick: props.onHome }, '回到看板'),
          h('button', { type: 'button', className: buttonClass('secondary'), onClick: wizard.reset }, '再纳管一个'),
        ),
      )
    }

    /** 失败态：host 的 message + 按 code 的提示 + 日志。 */
    function AdoptFailedSection(props) {
      const wizard = props.wizard
      const handover = wizard.handover
      const hasHandover = handover !== null && handover !== undefined && handover.delivered === true
      return h('div', null,
        h(ErrorBox, { error: wizard.error, title: '纳管失败', fallback: '任务失败；请返回重选后重试。' }),
        h(HandoverNotice, { handover, opened: wizard.opened }),
        h(LogPanel, { lines: logLinesOf(wizard) }),
        h('div', { className: 'vibe-footer' },
          hasHandover ? h('button', { type: 'button', className: buttonClass('secondary'), onClick: wizard.openHandover }, '打开交接会话') : null,
          h('button', { type: 'button', className: buttonClass('primary'), onClick: wizard.backToForm }, '返回重选'),
          h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onHome }, '回到看板'),
        ),
      )
    }

    /** 已取消：补齐已停，已写入的文件交给用户处理。 */
    function AdoptCancelledSection(props) {
      const wizard = props.wizard
      return h('div', null,
        h(NoticeBar, null, '已取消：不再产生新的写盘；已写入的文件保留在目标目录，可在看板里查看。'),
        h(LogPanel, { lines: logLinesOf(wizard) }),
        h('div', { className: 'vibe-footer' },
          h('button', { type: 'button', className: buttonClass('primary'), onClick: wizard.backToForm }, '返回重选'),
          h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onHome }, '回到看板'),
        ),
      )
    }

    /** 纳管子页：按阶段装配上面的分块。 */
    function AdoptPanel(props) {
      const wizard = props.wizard
      const phase = wizard.phase

      let section
      if (phase === 'planning') {
        section = h(AdoptRunningSection, { wizard, title: '正在读取目标目录并生成补齐计划（只读，不写盘）…' })
      } else if (phase === 'preview') {
        section = h(AdoptPreviewSection, { wizard })
      } else if (phase === 'applying') {
        section = h(AdoptRunningSection, { wizard, title: '正在补齐缺失文件：逐行输出见下…' })
      } else if (phase === 'done') {
        section = h(AdoptDoneSection, { wizard, onHome: props.onBack })
      } else if (phase === 'failed') {
        section = h(AdoptFailedSection, { wizard, onHome: props.onBack })
      } else if (phase === 'cancelled') {
        section = h(AdoptCancelledSection, { wizard, onHome: props.onBack })
      } else {
        section = h(AdoptFormSection, {
          wizard,
          candidates: props.candidates,
          configuredParent: props.configuredParent,
          templates: props.templates,
          skills: props.skills,
          onRescan: props.onRescan,
          onBack: props.onBack,
        })
      }

      return h('div', { className: 'vibe-root', 'data-vibe-studio-adopt': '' },
        h('div', { className: 'vibe-page' },
          h('div', { className: 'vibe-head' },
            h('div', { className: 'vibe-heading' },
              h('h2', { className: 'vibe-title' }, '纳管已有项目'),
              h('p', { className: 'vibe-subtitle' }, '选既有目录 → 差异预览（只读）→ 确认后补齐；默认只补缺失文件，冲突项需逐项勾选才会覆盖。'),
            ),
            h('div', { className: 'vibe-actions' },
              h(PageSwitch, { active: PAGE_ADOPT, onCreate: props.onCreate }),
              h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onBack }, '返回看板'),
            ),
          ),
          h(Stepper, { step: wizard.step, items: ['选目录', '差异预览', '补齐日志'] }),
          h('div', { className: 'vibe-body' }, section),
        ),
      )
    }

    // ==== src/client/capabilities/projects/pages.js ====
    /**
     * dsh-vibe-studio — projects 能力：页面注册（client）
     *
     * R-70（提案 0066）起工作台只有**一个主页**：跨项目待办 + 运行中会话 + 全部项目（左栏入口一个）。
     * 原创建 / 纳管 / 项目工作台 / 功能图 / 设置不再注册成页面，改由组合根的弹层状态承载
     * （`PAGE_CREATE` / `PAGE_ADOPT` / `PAGE_WORKSPACE` / `PAGE_MODULES` / `PAGE_SETTINGS` 复用为弹层 id）。
     *
     * **接线纪律**：组合根的 pageProps 新增字段后必须在这里显式传给对应组件——
     * 这一层漏传不会报错，只会让按钮点了没反应（v0.23.4 的 onModules 就是这么漏的）。
     */
    const PROJECT_PAGES = [
      {
        id: PAGE_HOME,
        render: (props) => h(WorkbenchPanel, {
          workbench: props.workbench,
          notice: props.notice,
          // 弹层入口（组合根注入；缺一个就是点了没反应）。
          onNew: props.onNew,
          onOpenProject: props.onOpenProject,
          onOpenSession: props.onOpenSession,
          // R-106（提案 0104）：配置会话（资源声明驱动；按钮由视图按读面决定是否出现）。
          onStartConfigSession: props.onStartConfigSession,
          // v0.55.0（R-71）：任务管理弹层（原五列看板回归）。
          onOpenTasks: props.onOpenTasks,
          // R-25（提案 0083）：手机访问弹层（局域网只读网关的开关 / 配对 / 撤销）。
          onOpenRemote: props.onOpenRemote,
          // v0.58.0（R-74）：点待办行 → 单条详情弹层（详情由 tasks 能力渲染；主页不再自带编辑器，
          // 所以这里不再需要 onReadTodo / onSaveTodo —— 读单条与保存都在弹层宿主里走 useTasks）。
          onOpenTaskDetail: props.onOpenTaskDetail,
          // 待办：新建 = 打开任务详情弹层的新建模式（a-6，组合根的 openNewTask），移动 / 派单是行内快动作。
          onNewTask: props.onNewTask,
          onMoveTodo: props.onMoveTodo,
          onHandoffTodo: props.onHandoffTodo,
        }),
      },
    ]

    for (const page of PROJECT_PAGES) registerPage(page)
    setDefaultPage(PAGE_HOME)

    // 能力元数据：projects 只属于工作台面板（单能力面板不渲染壳内导航，R-27）。
    registerCapability({
      id: 'projects',
      label: '项目',
      order: 10,
      panel: PANEL_KEY,
      home: PAGE_HOME,
      pages: [PAGE_HOME],
    })

    // ==== src/client/capabilities/tasks/constants.js ====
    /**
     * dsh-vibe-studio — tasks 能力：canonical 路径与看板文案
     *
     * R-70（提案 0066）起任务不再是独立左栏面板；v0.55.0（R-71 / 提案 0067）起看板以工作台弹层回归，
     * 呈现都由工作台承载（不注册页面 / 座位）。状态组的合法性与判定在 host model（INV-1）；
     * client 不重新实现枚举校验，只做「未知值回落」。
     */

    /** 看板弹层的 overlay kind（组合根 `StudioPanel` 的弹层状态用它分派；不注册页面、不占座位）。 */
    const OVERLAY_TASKS = 'tasks'

    /**
     * 单条任务详情弹层的 overlay kind（R-74 / 提案 0070）。
     * 主页待办行点开 → 组合根挂 `OverlayDialog(size: 'detail')` → `TaskDetailPanel`；
     * 与看板弹层共用 `TaskDetail` 这一份详情实现，只是容器不同（弹层 vs 看板右侧抽屉）。
     */
    const OVERLAY_TASK = 'task-detail'

    /**
     * 新建任务弹层的 overlay kind（画布标注 a-6 / v0.62.0）。
     * 工作台待办块头的「＋ 新建任务」点开的就是这个弹层：与详情弹层同一个 `TaskDetailPanel`，
     * 只是 `mode: 'create'`（不再在待办块里就地展开输入行）。尺寸档复用 `--detail`。
     */
    const OVERLAY_TASK_CREATE = 'task-create'

    /** 相对插件路由基址的 canonical 路径（与 host task operation 一一对应）。 */
    const TASKS_PATHS = {
      list: '/tasks',
      item: '/tasks/item',
      // v0.66.0（R-79）：按项目目录读技能清单（任务正文 `/` 检索的数据源；只读）
      skills: '/tasks/skills',
      create: '/tasks/operations/create',
      update: '/tasks/operations/update',
      move: '/tasks/operations/move',
      delete: '/tasks/operations/delete',
      restore: '/tasks/operations/restore',
      // v0.17.0（R-26）：派单（建会话 + 投递简报）与全局暂停开关
      handoff: '/tasks/operations/handoff',
      dispatch: '/tasks/operations/dispatch',
      // R-32（提案 0032 B 段）：工作树状态 / 合并预检 / 合并 / 回收 / 冲突复核
      worktreeStatus: '/tasks/worktree/status',
      mergePreflight: '/tasks/operations/merge/preflight',
      merge: '/tasks/operations/merge',
      reclaim: '/tasks/operations/reclaim',
      review: '/tasks/operations/review',
    }

    /** 派单相关文案（呈现层；派单规则 / 简报内容在 host，client 只展示，INV-1）。 */
    const DISPATCH_TEXT = {
      barTitle: '派单',
      paused: '已暂停',
      pause: '暂停',
      resume: '继续',
      handoff: '交给 DSH',
      handoffNoProject: '先关联项目目录，才能派单给 DSH 会话。',
      handoffDeleted: '已删除的任务不能派单。',
      handoffOk: '已派单：任务已转到「进行中」，可在下面打开会话。',
      handoffFailed: '会话已创建，简报投递失败',
      sessionsTitle: '会话',
      noSessions: '还没有派单会话。',
      openSession: '打开会话',
      openSessionUnavailable: '宿主没有提供会话服务；可复制会话 id 手动打开。',
      dispatched: '已派单',
      worktreeTitle: '工作树',
      worktreeUnavailable: '宿主没有提供工作树服务；这条任务在项目目录里运行。',
      merge: '合并到当前分支',
      mergePreflight: '重新预检',
      mergeMerged: '已合并',
      mergeConflict: '有冲突',
      mergePending: '待合并',
      mergeReview: '开复核会话',
      reviewOpen: '打开复核会话',
      reviewBusy: '正在创建复核会话…',
      reviewHint: '冲突已回滚，源检出没有被写入；可自己处理，或开复核会话。',
      reviewCreatedHint: '已创建复核会话：解决冲突并提交这次合并后，任务会自动转为已完成。',
      mergeManual: '我自己处理',
      mergeReclaim: '回收工作树 / 分支',
      mergeReclaimed: '工作树已回收',
      // R-84：合并那一下只做合并；成功后主按钮换成「跳转会话」，第二次点才打开该任务的会话。
      mergeOpenSession: '跳转会话',
      mergeOpenSessionTitle: '合并已完成：点这里打开这条任务的会话（合并时不再自动跳转）',
      reviewOk: '已创建复核会话：在源检出里解决冲突并提交，完成后任务会自动转为已完成。',
      reviewReused: '已有复核会话：点「打开复核会话」继续处理。',
    }

    /** 任务正文检索的文案（v0.66.0 / R-79）：菜单标题 / 空态 / 键位提示由这一份给，视图不写第二份。 */
    const TASK_MENTION_TEXT = {
      placeholder: '补充上下文、验收标准、链接…（输入 / 可检索本项目技能）',
      menu: {
        skillTitle: '本项目的技能',
        pageTitle: '同级其他页面',
        emptySkill: '没有匹配的技能：先给任务关联项目；项目未纳管或没有可用技能时，这里会是空的。',
        emptyPage: '',
        hint: '↑↓ 选择 · Enter 插入 · Esc 关闭',
        skillHint: '技能名会以 /技能id 的形式写进正文，派单后 AI 按它取用。',
        pageHint: '',
      },
    }

    /** 默认 5 列（列只是视图；任务只存 statusGroup）。 */
    const TASK_COLUMNS = [
      { id: 'backlog', label: '待办' },
      { id: 'ready', label: '就绪' },
      { id: 'in_progress', label: '进行中' },
      { id: 'review', label: '待复核' },
      { id: 'done', label: '已完成' },
    ]

    /** 6 个状态组（第 6 个 cancelled 默认不进看板）。 */
    const TASK_STATUS_GROUPS = ['backlog', 'ready', 'in_progress', 'review', 'done', 'cancelled']

    /** 状态组 → 中文文案。 */
    const STATUS_LABELS = {
      backlog: '待办',
      ready: '就绪',
      in_progress: '进行中',
      review: '待复核',
      done: '已完成',
      cancelled: '已取消',
    }

    /** 优先级值（降序排序用 PRIORITY_ORDER）。 */
    const TASK_PRIORITIES = ['none', 'low', 'medium', 'high', 'urgent']

    /** 优先级排序权重（数字越大越靠前）。 */
    const PRIORITY_ORDER = { none: 0, low: 1, medium: 2, high: 3, urgent: 4 }

    /** 优先级 → 中文文案。 */
    const PRIORITY_LABELS = {
      none: '无',
      low: '低',
      medium: '中',
      high: '高',
      urgent: '紧急',
    }


    /**
     * 任务能力的「错误码 → 用户提示」表（R-54 / 提案 0050）：词表随能力走，kernel 只放通用兜底。
     * 任务 CRUD / 存储 / 派单的错误码都在这里，加码不再动 kernel。
     */
    const TASK_ERROR_HINTS = {
      TASK_REVISION_CONFLICT: '该任务已被修改：已自动刷新，请确认最新内容后重试。',
      STORE_STALE: '任务库刚被写入过：已自动刷新，请重试。',
      STORE_UNAVAILABLE: '任务库暂时不可读写：检查 DSH 主目录权限后重试。',
      TASK_PROJECT_REQUIRED: '任务还没有关联项目目录：在抽屉的项目下拉里选一个项目，再点「交给 DSH」。',
      TASK_PROJECT_UNAVAILABLE: '项目目录不存在或不是目录：检查路径后重试（派单不会创建目录）。',
      TASK_ALREADY_RUNNING: '该任务已有在跑的派单会话：等它结束（会自动转「待复核」），或先暂停派单。',
      TASK_CONCURRENCY_LIMIT: '派单会话已达全局上限；等已有任务结束后再派。',
      TASK_PROJECT_CONCURRENCY_LIMIT: '同一项目的并行派单会话已达上限；等其中一个结束后再派。',
      WORKTREE_UNAVAILABLE: '宿主没有工作树服务：先在「插件」页启用「变更请求与工作树」，再开工作树模式。',
      WORKTREE_CREATE_FAILED: '创建工作树失败：看提示里的原因；任务没有投递，可重试。',
      WORKTREE_REQUIRED: '这条任务没有可合并 / 回收的工作树。',
      WORKTREE_BRANCH_MISSING: '任务分支已不存在：可能已被回收或删除；重新派单可重建。',
      WORKTREE_DIRTY: '任务工作树还有未提交改动：让会话先提交，再合并 / 回收。',
      WORKTREE_NOT_MERGED: '任务分支还没有合并到当前分支，不能回收。',
      WORKTREE_UNSAFE_PATH: '工作树路径不在源仓根下：拒绝回收。',
      WORKTREE_PARTIAL: '工作树已删除，但分支删除失败；按提示手动检查。',
      SOURCE_DIRTY: '源检出有未提交 / 未跟踪改动：先提交或清理，再合并。',
      MERGE_IN_PROGRESS: '源检出里已有进行中的合并：先处理完再试。',
      MERGE_CONFLICT: '合并冲突，已回滚源检出（不会提交冲突）。可开复核会话处理。',
      MERGE_TARGET_MOVED: '源检存在预检后被推进：重新预检再合并。',
      MERGE_ALREADY_DONE: '这条任务分支已经合并过。',
      MERGE_NOT_CONFLICT: '任务不在合并冲突态，不需要开复核会话。',
      GIT_UNAVAILABLE: '宿主没有 subprocess 服务，无法执行 git 合并 / 回收。',
      GIT_FAILED: 'git 操作失败：看提示里的 stderr。',
      SESSION_PREPARE_FAILED: '会话已创建，但投递前准备（工作树）失败；任务没有投递。',
    }
    registerErrorHints('tasks', TASK_ERROR_HINTS)

    // ==== src/client/capabilities/tasks/model/task.js ====
    /**
     * dsh-vibe-studio — tasks 能力 Model：任务归一化 / 分组 / 筛选 / 表单草稿（纯函数）
     *
     * 纪律（structure.md §3）：本文件不碰 React、不发请求、不读宿主服务；
     * **只做防御式归一化与呈现辅助**——合法状态组 / 优先级的判定在 host model（INV-1），
     * 这里只把未知值回落成安全默认值，并在表单上给「必填」提示（不重写 host 规则）。
     */

    /** 字符串数组（去空、去重）。 */
    function taskStringListOf(value) {
      const list = []
      for (const item of Array.isArray(value) ? value : []) {
        if (typeof item !== 'string') continue
        const text = item.trim()
        if (text !== '' && !list.includes(text)) list.push(text)
      }
      return list
    }

    /** 状态组归一化：未知值回落 backlog（判定归 host，client 只兜底显示）。 */
    function taskStatusGroupOf(value) {
      const group = asString(value)
      return TASK_STATUS_GROUPS.includes(group) ? group : 'backlog'
    }

    /** 优先级归一化：未知值回落 none。 */
    function taskPriorityOf(value) {
      const priority = asString(value)
      return TASK_PRIORITIES.includes(priority) ? priority : 'none'
    }

    /** 工作树事实归一化：四个字段齐全才认，否则 null（旧 host / 旧任务天然没有）。 */
    function taskWorktreeOf(value) {
      const record = asRecord(value)
      if (record === undefined) return null
      const path = asString(record.path).trim()
      const branch = asString(record.branch).trim()
      const baseCommit = asString(record.baseCommit).trim()
      const repositoryRoot = asString(record.repositoryRoot).trim()
      if (path === '' || branch === '' || baseCommit === '' || repositoryRoot === '') return null
      return { path, branch, baseCommit, repositoryRoot }
    }

    /** 单条任务归一化；缺少 id 的坏条目返回 null（不让一条坏数据拖垮整板）。 */
    function normalizeTask(raw) {
      const record = asRecord(raw)
      if (record === undefined) return null
      const id = asString(record.id)
      if (id === '') return null
      return {
        id,
        title: asString(record.title),
        body: asString(record.body),
        statusGroup: taskStatusGroupOf(record.statusGroup),
        priority: taskPriorityOf(record.priority),
        labels: taskStringListOf(record.labels),
        projectPath: asString(record.projectPath).trim() === '' ? null : asString(record.projectPath).trim(),
        source: asString(record.source) || 'local',
        externalId: asString(record.externalId) || null,
        externalUrl: asString(record.externalUrl) || null,
        sessionIds: taskStringListOf(record.sessionIds),
        assetIds: taskStringListOf(record.assetIds),
        clientToken: asString(record.clientToken) || null,
        worktree: taskWorktreeOf(record.worktree),
        mergeStatus: ['none', 'pending', 'conflict', 'merged'].includes(asString(record.mergeStatus)) ? asString(record.mergeStatus) : 'none',
        mergeCommit: asString(record.mergeCommit) || null,
        mergedAt: asString(record.mergedAt) || null,
        mergeConflictFiles: taskStringListOf(record.mergeConflictFiles),
        worktreeRemovedAt: asString(record.worktreeRemovedAt) || null,
        // v0.65.1：冲突态复核会话（有值 = 按钮换成「打开复核会话」，不再允许重复创建）。
        reviewSessionId: asString(record.reviewSessionId) || null,
        revision: Number.isInteger(record.revision) && record.revision > 0 ? record.revision : 1,
        deletedAt: asString(record.deletedAt) === '' ? null : asString(record.deletedAt),
        createdAt: asString(record.createdAt),
        updatedAt: asString(record.updatedAt),
      }
    }

    /** 活动归一化（详情时间线用）。 */
    function normalizeActivity(raw) {
      const record = asRecord(raw)
      if (record === undefined) return null
      const id = asString(record.id)
      if (id === '') return null
      return {
        id,
        taskId: asString(record.taskId),
        verb: asString(record.verb),
        field: asString(record.field),
        from: asString(record.from),
        to: asString(record.to),
        at: asString(record.at),
        revision: Number.isInteger(record.revision) && record.revision > 0 ? record.revision : 0,
        actor: asString(record.actor) || 'local',
      }
    }

    /** 派单元信息默认值（旧 host / 缺字段时安全回落：关闭、未暂停、0/0）。 */
    function emptyDispatch() {
      return { enabled: false, paused: false, running: 0, limit: 0 }
    }

    /**
     * 派单元信息归一化（v0.17.0 / 提案 0020）：list 响应里的 dispatch 是可选字段，
     * 缺省 / 坏值一律回落为「关闭、未暂停、0/0」，界面据此隐藏派单条。
     */
    function normalizeDispatch(raw) {
      const record = asRecord(raw)
      if (record === undefined) return emptyDispatch()
      const limit = Number.isInteger(record.limit) && record.limit >= 0 ? record.limit : 0
      const running = Number.isInteger(record.running) && record.running >= 0 ? record.running : 0
      return {
        enabled: record.enabled === true,
        paused: record.paused === true,
        running,
        limit,
      }
    }

    /** 列表响应归一化：{ tasks, updatedAt, warning?, dispatch? }。 */
    function normalizeTaskList(payload) {
      const record = asRecord(payload) ?? {}
      const tasks = []
      for (const item of Array.isArray(record.tasks) ? record.tasks : []) {
        const task = normalizeTask(item)
        if (task !== null) tasks.push(task)
      }
      return {
        tasks,
        updatedAt: asString(record.updatedAt),
        warning: asString(record.warning),
        dispatch: normalizeDispatch(record.dispatch),
      }
    }

    /** 合并预检结果归一化（只读展示；冲突文件列表去空）。 */
    function normalizeMergeCheck(raw) {
      const record = asRecord(raw)
      if (record === undefined) return { ok: false, code: '', message: '', conflictFiles: [], targetBranch: '', targetCommit: '', taskCommit: '' }
      return {
        ok: record.ok === true,
        code: asString(record.code),
        message: asString(record.message),
        conflictFiles: taskStringListOf(record.conflictFiles),
        targetBranch: asString(record.targetBranch),
        targetCommit: asString(record.targetCommit),
        taskCommit: asString(record.taskCommit),
      }
    }

    /** 合并后集成回执归一化（R-81；缺字段 / 老 host = 未尝试）。 */
    function normalizeIntegrate(raw) {
      const record = asRecord(raw)
      if (record === undefined) return { attempted: false, ok: false, exitCode: 0, tail: '', durationMs: 0 }
      return {
        attempted: record.attempted === true,
        ok: record.ok === true,
        exitCode: Number.isInteger(record.exitCode) ? record.exitCode : 0,
        tail: asString(record.tail),
        durationMs: Number.isFinite(record.durationMs) ? record.durationMs : 0,
      }
    }

    /** 派单会话结果归一化（200 也算成功；delivered=false 表示会话建成但简报投递失败）。 */
    function normalizeHandoffSession(raw) {
      const record = asRecord(raw)
      if (record === undefined) {
        return { delivered: false, sessionId: '', code: '', message: '', reused: false }
      }
      return {
        delivered: record.delivered === true,
        sessionId: asString(record.sessionId),
        code: asString(record.code),
        message: asString(record.message),
        // v0.65.1：重复点「开复核会话」时 host 回既有会话（reused=true），视图据此提示而不是当新建成功。
        reused: record.reused === true,
      }
    }

    /** 最近一个派单会话 id（sessionIds 末条；没有则空串）。 */
    function latestSessionIdOf(task) {
      if (task === null || task === undefined || !Array.isArray(task.sessionIds)) return ''
      return task.sessionIds.length === 0 ? '' : task.sessionIds[task.sessionIds.length - 1]
    }

    /** 是否「已派单」：进行中 + 有会话 id（提案 0020 §5.8 的派生规则，不落库）。 */
    function taskDispatchedOf(task) {
      return task !== null && task !== undefined && task.statusGroup === 'in_progress' && latestSessionIdOf(task) !== ''
    }

    /** 详情响应归一化：{ task, activity }（activity 可能是坏条目，逐条跳过）。 */
    function normalizeTaskItem(payload) {
      const record = asRecord(payload) ?? {}
      const activity = []
      for (const item of Array.isArray(record.activity) ? record.activity : []) {
        const entry = normalizeActivity(item)
        if (entry !== null) activity.push(entry)
      }
      return { task: normalizeTask(record.task), activity }
    }

    /** 优先级权重（未知值按 0）。 */
    function taskPriorityRank(priority) {
      const rank = PRIORITY_ORDER[priority]
      return typeof rank === 'number' ? rank : 0
    }

    /** 排序：优先级降序 → updatedAt 降序（与 host list 同一口径）。 */
    function sortTasks(tasks) {
      return (Array.isArray(tasks) ? tasks : []).slice().sort((left, right) => {
        const rank = taskPriorityRank(right.priority) - taskPriorityRank(left.priority)
        if (rank !== 0) return rank
        return asString(right.updatedAt).localeCompare(asString(left.updatedAt))
      })
    }

    /**
     * 按列分组：默认 5 列；includeCancelled 时追加「已取消」列。
     * cancelled 任务默认不出现（§5.5），deleted 任务由筛选层先剔掉。
     */
    function groupByColumn(tasks, options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const columns = TASK_COLUMNS.map((column) => ({ id: column.id, label: column.label, tasks: [] }))
      if (settings.includeCancelled === true) {
        columns.push({ id: 'cancelled', label: STATUS_LABELS.cancelled, tasks: [] })
      }
      const byId = new Map(columns.map((column) => [column.id, column]))
      for (const task of sortTasks(tasks)) {
        const column = byId.get(task.statusGroup)
        if (column !== undefined) column.tasks.push(task)
      }
      return columns
    }

    /** 搜索命中：标题 / 正文 / 标签（子串、大小写不敏感）。 */
    function taskMatchesSearch(task, needle) {
      const text = needle.trim().toLowerCase()
      if (text === '') return true
      const haystack = [task.title, task.body].concat(task.labels).join('\n').toLowerCase()
      return haystack.includes(text)
    }

    /**
     * 筛选：已删除 / 已取消默认排除；再按搜索 / 项目 / 优先级过滤（结果保持排序）。
     * @param {any[]} tasks
     * @param {{ search?: string, projectPath?: string, priority?: string, includeCancelled?: boolean, includeDeleted?: boolean }} [filters]
     */
    function filterTasks(tasks, filters) {
      const settings = filters !== null && typeof filters === 'object' ? filters : {}
      const projectPath = asString(settings.projectPath)
      const priority = asString(settings.priority)
      const includeCancelled = settings.includeCancelled === true
      const includeDeleted = settings.includeDeleted === true
      const result = []
      for (const task of Array.isArray(tasks) ? tasks : []) {
        if (task.deletedAt !== null && includeDeleted !== true) continue
        if (task.statusGroup === 'cancelled' && includeCancelled !== true) continue
        if (projectPath !== '' && (task.projectPath === null ? '' : task.projectPath) !== projectPath) continue
        if (priority !== '' && task.priority !== priority) continue
        if (!taskMatchesSearch(task, asString(settings.search))) continue
        result.push(task)
      }
      return result
    }

    /** 本地列表替换（同 id 覆盖，否则追加），返回新数组（不原地改）。 */
    function replaceTaskInList(tasks, task) {
      const list = Array.isArray(tasks) ? tasks : []
      const next = list.slice()
      const index = next.findIndex((item) => item.id === task.id)
      if (index >= 0) next[index] = task
      else next.push(task)
      return next
    }

    /** 软删除后的本地标记（host delete 只回 { id, deletedAt }，revision 按「每次变更 +1」推进）。 */
    function markTaskDeleted(tasks, id, deletedAt, revision) {
      const stamp = asString(deletedAt)
      const nextRevision = typeof revision === 'number' && revision > 0 ? revision : null
      return (Array.isArray(tasks) ? tasks : []).map((task) => {
        if (task.id !== id) return task
        return {
          ...task,
          deletedAt: stamp === '' ? new Date(0).toISOString() : stamp,
          revision: nextRevision === null ? task.revision + 1 : nextRevision,
          updatedAt: stamp === '' ? task.updatedAt : stamp,
        }
      })
    }

    /** 空草稿（新任务）。 */
    function emptyTaskDraft(statusGroup) {
      const group = asString(statusGroup)
      const normalized = TASK_STATUS_GROUPS.includes(group) && group !== 'cancelled' ? group : 'backlog'
      return { title: '', body: '', statusGroup: normalized, priority: 'none', labels: '', projectPath: '' }
    }

    /** 任务 → 编辑草稿（标签用逗号串给输入框）。 */
    function taskDraftOf(task) {
      // v0.58.1 回归修复：入参不一定来自 normalizeTask——详情弹层在「清单还没回来」的首帧
      // 只有待办投影给的四字段种子（无 labels），`task.labels.join` 会抛异常，而宿主会把
      // 整个面板渲染成空 div（slot 错误边界）。草稿一律按防御式取值。
      const record = asRecord(task) ?? {}
      return {
        title: asString(record.title),
        body: asString(record.body),
        statusGroup: taskStatusGroupOf(record.statusGroup),
        priority: taskPriorityOf(record.priority),
        labels: taskStringListOf(record.labels).join(', '),
        projectPath: record.projectPath === null || record.projectPath === undefined ? '' : asString(record.projectPath),
      }
    }

    /** 表单必填提示（只判标题；长度 / 枚举 / 路径规则仍由 host 判定，INV-1）。 */
    function taskFormIssues(draft) {
      const issues = []
      const title = asString(draft.title).trim()
      if (title === '') issues.push({ field: 'title', message: '请填写任务标题。' })
      else if (title.length > 200) issues.push({ field: 'title', message: '任务标题最多 200 个字符。' })
      return issues
    }

    /** 标签输入（逗号 / 空白分隔）→ 去重数组。 */
    function parseTaskLabels(text) {
      const labels = []
      for (const piece of asString(text).split(/[,，\s]+/)) {
        const label = piece.trim()
        if (label !== '' && !labels.includes(label)) labels.push(label)
      }
      return labels
    }

    /** 新建入参：只传用户填了的字段（空 body / 空项目路径不传）。 */
    function taskCreateInputOf(draft) {
      const input = {
        title: asString(draft.title).trim(),
        statusGroup: taskStatusGroupOf(draft.statusGroup),
        priority: taskPriorityOf(draft.priority),
        labels: parseTaskLabels(draft.labels),
      }
      const body = asString(draft.body)
      if (body.trim() !== '') input.body = body
      const projectPath = asString(draft.projectPath).trim()
      if (projectPath !== '') input.projectPath = projectPath
      return input
    }

    /** 编辑补丁：只带发生变化的字段；无变化返回 null（不发空请求）。 */
    function taskPatchOf(draft, task) {
      const patch = {}
      const title = asString(draft.title).trim()
      if (title !== task.title) patch.title = title
      const body = asString(draft.body)
      if (body !== task.body) patch.body = body
      const priority = taskPriorityOf(draft.priority)
      if (priority !== task.priority) patch.priority = priority
      const labels = parseTaskLabels(draft.labels)
      if (labels.join('\n') !== task.labels.join('\n')) patch.labels = labels
      const projectPath = asString(draft.projectPath).trim() === '' ? null : asString(draft.projectPath).trim()
      if (projectPath !== task.projectPath) patch.projectPath = projectPath
      return Object.keys(patch).length === 0 ? null : patch
    }

    /** 项目短名（路径最后一段；卡片上显示，不占整行）。 */
    function projectShortNameOf(path) {
      const text = asString(path).trim().replace(/[\\/]+$/, '')
      if (text === '') return ''
      const index = Math.max(text.lastIndexOf('/'), text.lastIndexOf('\\'))
      return index < 0 ? text : text.slice(index + 1)
    }

    /** 创建幂等键（单机单用户；同 token 的未删除任务已存在时 host 返回既有任务）。 */
    let clientTokenSeq = 0
    function newClientToken() {
      clientTokenSeq += 1
      return 'ct_' + Date.now().toString(36) + '_' + clientTokenSeq.toString(36) + '_' + Math.random().toString(36).slice(2, 8)
    }

    /** 活动 → 一句话（时间线展示；field / from / to 由 host 记录，这里只翻译）。 */
    function activityTextOf(activity) {
      if (activity === null || activity === undefined) return ''
      const verb = asString(activity.verb)
      const label = verb === 'create' ? '创建'
        : verb === 'update' ? '修改'
          : verb === 'move' ? '移动'
            : verb === 'delete' ? '删除'
              : verb === 'restore' ? '恢复'
                : verb === 'dispatch' ? '派单'
                  : verb === 'dispatch_failed' ? '派单失败'
                    : verb === 'completed' ? '完成回流'
                      : verb === 'integrate' ? '合并后集成'
                        : verb === 'integrate_failed' ? '合并后集成失败'
                          : verb
      const field = asString(activity.field)
      const from = STATUS_LABELS[asString(activity.from)] ?? asString(activity.from)
      const to = STATUS_LABELS[asString(activity.to)] ?? asString(activity.to)
      // R-81：集成回执的 to 是脚本最后一行（版本 / 失败原因），直接缀在文案后。
      if (verb === 'integrate' || verb === 'integrate_failed') return label + (to === '' ? '' : '：' + to)
      if (verb === 'move' || field === 'statusGroup') {
        return label + '：' + (from === '' ? '—' : from) + ' → ' + (to === '' ? '—' : to)
      }
      if (field !== '') return label + ' · ' + field
      return label
    }

    // ==== src/client/capabilities/tasks/model/task-api.js ====
    /**
     * dsh-vibe-studio — tasks 能力 Model：HTTP 适配（只经 kernel requestEnvelope）
     *
     * 所有调用走 canonical 路径 <ROUTE_BASE>/tasks/...（INV-2）；client 不发第二套校验，
     * 参数形状与错误码以 host operation 契约为准（提案 0017 §5.3）。本文件不碰 React / DOM。
     */

    /** 列表查询串（since / includeDeleted / project 都是 host 支持的读参数）。 */
    function taskListPathOf(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const query = []
      if (settings.includeDeleted === true) query.push('includeDeleted=1')
      const since = asString(settings.since).trim()
      if (since !== '') query.push('since=' + encodeURIComponent(since))
      const project = asString(settings.project).trim()
      if (project !== '') query.push('project=' + encodeURIComponent(project))
      return TASKS_PATHS.list + (query.length === 0 ? '' : '?' + query.join('&'))
    }

    /** 读任务清单（只读；INV-5）。 */
    async function fetchTaskList(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const value = await requestEnvelope(taskListPathOf(settings), {
        method: 'GET',
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '读取任务清单失败。',
      })
      return normalizeTaskList(value)
    }

    /** 读单条任务与最近活动（只读）。 */
    async function fetchTaskItem(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const id = asString(settings.id).trim()
      if (id === '') throw apiErrorOf('缺少任务 id，无法读取任务详情。', 'INVALID_INPUT')
      const value = await requestEnvelope(TASKS_PATHS.item + '?id=' + encodeURIComponent(id), {
        method: 'GET',
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '读取任务详情失败。',
      })
      return normalizeTaskItem(value)
    }

    /**
     * 按项目目录读技能清单（v0.66.0 / R-79，只读）：任务正文 `/` 检索的数据源。
     * 空目录在客户端先挡（不发请求）；host 读失败也回 200 + `skillsError`，这里仍按成功返回。
     * @param {{ projectPath?: string, fetchImpl?: Function, signal?: AbortSignal }} [options]
     * @returns {Promise<{ path: string, skills: Array<Record<string, string>>, skillsError: string }>}
     */
    async function fetchTaskSkills(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const projectPath = asString(settings.projectPath).trim()
      if (projectPath === '') throw apiErrorOf('缺少项目目录，无法读取技能清单。', 'INVALID_INPUT')
      const value = await requestEnvelope(TASKS_PATHS.skills + '?project=' + encodeURIComponent(projectPath), {
        method: 'GET',
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '读取项目技能失败。',
      })
      const record = asRecord(value) ?? {}
      return {
        path: asString(record.path),
        skills: normalizeSkillList(record.skills),
        skillsError: asString(record.skillsError),
      }
    }

    /** 新建（clientToken 幂等；created=false 表示命中既有任务）。 */
    async function createTask(input, options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const value = await requestEnvelope(TASKS_PATHS.create, {
        method: 'POST',
        body: input !== null && typeof input === 'object' ? input : {},
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '新建任务失败。',
      })
      const record = asRecord(value) ?? {}
      const task = normalizeTask(record.task)
      if (task === null) throw apiErrorOf('host 没有返回新建的任务；请重试。', 'INVALID_RESPONSE')
      return { task, created: record.created !== false }
    }

    /** 更新（只带发生变化的字段；revision 不匹配时 host 返回 409）。 */
    async function updateTask(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const value = await requestEnvelope(TASKS_PATHS.update, {
        method: 'POST',
        body: { id: asString(settings.id), revision: settings.revision, patch: settings.patch ?? {} },
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '保存任务失败。',
      })
      const task = normalizeTask(asRecord(value)?.task)
      if (task === null) throw apiErrorOf('host 没有返回更新后的任务；请重试。', 'INVALID_RESPONSE')
      return { task }
    }

    /** 移动状态组（同状态组由 ViewModel 先短路，不发请求）。 */
    async function moveTask(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const value = await requestEnvelope(TASKS_PATHS.move, {
        method: 'POST',
        body: { id: asString(settings.id), revision: settings.revision, statusGroup: asString(settings.statusGroup) },
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '移动任务失败。',
      })
      const task = normalizeTask(asRecord(value)?.task)
      if (task === null) throw apiErrorOf('host 没有返回移动后的任务；请重试。', 'INVALID_RESPONSE')
      return { task }
    }

    /** 软删除（host 回 { id, deletedAt }；revision 由本地按规则推进，详情以重拉为准）。 */
    async function deleteTask(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const value = await requestEnvelope(TASKS_PATHS.delete, {
        method: 'POST',
        body: { id: asString(settings.id), revision: settings.revision },
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '删除任务失败。',
      })
      const record = asRecord(value) ?? {}
      return {
        id: asString(record.id),
        deletedAt: asString(record.deletedAt),
        revision: Number.isInteger(record.revision) && record.revision > 0 ? record.revision : null,
      }
    }


    /** 手动派单（R-26）：建 DSH 会话 + 投递任务简报；失败不改任务（host 语义）。 */
    async function handoffTask(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const value = await requestEnvelope(TASKS_PATHS.handoff, {
        method: 'POST',
        body: { id: asString(settings.id), revision: settings.revision },
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '派单失败。',
      })
      const record = asRecord(value) ?? {}
      const task = normalizeTask(record.task)
      if (task === null) throw apiErrorOf('host 没有返回派单后的任务；请重试。', 'INVALID_RESPONSE')
      return { task, session: normalizeHandoffSession(record.session) }
    }

    /** 暂停 / 继续自动派单（进程内开关；host 返回最新 dispatch 元信息）。 */
    async function setDispatchPaused(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const value = await requestEnvelope(TASKS_PATHS.dispatch, {
        method: 'POST',
        body: { paused: settings.paused === true },
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '切换派单状态失败。',
      })
      const record = asRecord(value) ?? {}
      return normalizeDispatch(record.dispatch)
    }

    /** 工作树预检（只读）：返回 host 的 check 结果（clean / conflictFiles / targetBranch…）。 */
    async function preflightTaskMerge(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const id = asString(settings.id).trim()
      if (id === '') throw apiErrorOf('缺少任务 id，无法预检合并。', 'INVALID_INPUT')
      const value = await requestEnvelope(TASKS_PATHS.mergePreflight + '?id=' + encodeURIComponent(id), {
        method: 'GET',
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '合并预检失败。',
      })
      const record = asRecord(value) ?? {}
      const task = normalizeTask(record.task)
      if (task === null) throw apiErrorOf('host 没有返回任务；请重试。', 'INVALID_RESPONSE')
      return { task, check: normalizeMergeCheck(record.check) }
    }

    /** 手动合并到源检出当前分支（R-32）：冲突时 host 已 --abort，task.mergeStatus=conflict。 */
    async function mergeTask(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const value = await requestEnvelope(TASKS_PATHS.merge, {
        method: 'POST',
        body: { id: asString(settings.id), revision: settings.revision },
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '合并失败。',
      })
      const record = asRecord(value) ?? {}
      const task = normalizeTask(record.task)
      if (task === null) throw apiErrorOf('host 没有返回合并后的任务；请重试。', 'INVALID_RESPONSE')
      // R-81：合并成功时 host 会顺带在源检出跑 integrate；老 host 没有这个字段 = 未尝试。
      return { task, check: normalizeMergeCheck(record.check), integrate: normalizeIntegrate(record.integrate) }
    }

    /** 合并后回收本插件创建的工作树 / 分支（R-32）。 */
    async function reclaimTaskWorktree(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const value = await requestEnvelope(TASKS_PATHS.reclaim, {
        method: 'POST',
        body: { id: asString(settings.id), revision: settings.revision },
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '回收工作树失败。',
      })
      const task = normalizeTask(asRecord(value)?.task)
      if (task === null) throw apiErrorOf('host 没有返回回收后的任务；请重试。', 'INVALID_RESPONSE')
      return { task }
    }

    /** 冲突态人工开复核会话（R-32）：只在用户点击后调用。 */
    async function reviewTaskConflict(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const value = await requestEnvelope(TASKS_PATHS.review, {
        method: 'POST',
        body: { id: asString(settings.id), revision: settings.revision },
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '开复核会话失败。',
      })
      const record = asRecord(value) ?? {}
      const task = normalizeTask(record.task)
      if (task === null) throw apiErrorOf('host 没有返回任务；请重试。', 'INVALID_RESPONSE')
      return { task, session: normalizeHandoffSession(record.session) }
    }

    /** 恢复软删除（host 回 { task }）。 */
    async function restoreTask(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const value = await requestEnvelope(TASKS_PATHS.restore, {
        method: 'POST',
        body: { id: asString(settings.id), revision: settings.revision },
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '恢复任务失败。',
      })
      const task = normalizeTask(asRecord(value)?.task)
      if (task === null) throw apiErrorOf('host 没有返回恢复后的任务；请重试。', 'INVALID_RESPONSE')
      return { task }
    }

    // ==== src/client/capabilities/tasks/viewmodel/use-tasks.js ====
    /**
     * dsh-vibe-studio — tasks 能力 ViewModel：看板状态与动作
     *
     * 只经 Model 发请求（task-api），不直接 fetch、不碰 DOM（structure.md §3）。
     * 数据流（提案 0017 §5.5 + 提案 0020）：
     *  - 挂载时 list 一次；动作成功后用返回值替换本地任务（不整表重拉）；
     *  - 409（TASK_REVISION_CONFLICT）/ STORE_STALE / 网络失败 → 自动重拉 list + 可读提示；
     *  - v0.17.0 派单展示：list 里的 dispatch 元信息；手动 handoff / 暂停 setPaused；
     *  - v0.17.0 轮询：默认 5s quiet 重拉一次（自动派单 / 回流能被看见）；间隔可经 options.pollIntervalMs
     *    注入（探针传小值）；页面隐藏判定由 View 经 options.isHidden 注入（本层不读 DOM）；卸载时清理 interval。
     */

    const TASKS_POLL_INTERVAL_MS = 5000

    function useTasks(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const fetchImpl = settings.fetchImpl
      const pollIntervalMs = typeof settings.pollIntervalMs === 'number' && settings.pollIntervalMs >= 0
        ? settings.pollIntervalMs
        : TASKS_POLL_INTERVAL_MS
      // 页面可见性由 View 注入（ViewModel 不直接读 DOM）；缺省视为可见。
      const isHidden = typeof settings.isHidden === 'function' ? settings.isHidden : () => false
      const [state, setState] = useState({
        phase: 'loading',
        tasks: [],
        updatedAt: '',
        warning: '',
        dispatch: emptyDispatch(),
        error: null,
        actionError: null,
        notice: '',
        detail: null,
        handoffSession: null,
        mergeCheck: null,
      })
      const abortRef = useRef(null)
      const pollBusyRef = useRef(false)
      // v0.65.1：复核会话创建是「只建一次」的写动作；同一任务请求未返回前忽略重复点击（host 还会幂等）。
      const reviewBusyRef = useRef('')

      /** 重拉清单：quiet 时不清空已有卡片（刷新中保留旧数据，避免闪屏）。 */
      const load = useCallback(async (mode) => {
        const quiet = mode === 'quiet'
        const previous = abortRef.current
        if (previous !== null && previous !== undefined && typeof previous.abort === 'function') previous.abort()
        const controller = typeof AbortController === 'function' ? new AbortController() : null
        abortRef.current = controller
        setState((current) => ({
          ...current,
          phase: current.tasks.length === 0 && quiet !== true ? 'loading' : 'refreshing',
          error: null,
        }))
        try {
          const data = await fetchTaskList({
            fetchImpl,
            ...(controller === null ? {} : { signal: controller.signal }),
          })
          setState((current) => ({
            ...current,
            phase: 'ready',
            tasks: data.tasks,
            updatedAt: data.updatedAt,
            warning: data.warning,
            dispatch: data.dispatch,
            error: null,
          }))
          return data
        } catch (error) {
          if (error !== null && typeof error === 'object' && error.name === 'AbortError') return null
          setState((current) => ({ ...current, phase: 'error', error }))
          return null
        }
      }, [fetchImpl])

      useEffect(() => {
        load()
        return () => {
          const controller = abortRef.current
          if (controller !== null && controller !== undefined && typeof controller.abort === 'function') controller.abort()
        }
      }, [load])

      /**
       * 轮询：默认每 5s quiet 重拉一次（自动派单 / 完成回流由 host 推进，面板只负责看见）。
       * 页面隐藏时跳过；上一次还没回来不叠加请求；卸载 / 间隔变化时清理 interval（INV-3 不泄漏）。
       */
      useEffect(() => {
        if (pollIntervalMs <= 0 || typeof setInterval !== 'function') return undefined
        const timer = setInterval(() => {
          if (pollBusyRef.current) return
          if (isHidden() === true) return
          pollBusyRef.current = true
          load('quiet').finally(() => {
            pollBusyRef.current = false
          })
        }, pollIntervalMs)
        return () => {
          pollBusyRef.current = false
          if (typeof clearInterval === 'function') clearInterval(timer)
        }
      }, [pollIntervalMs, load, isHidden])

      /** 冲突 / 网络失败：提示 + 自动重拉（notice 在重拉过程中保留）。 */
      const refreshAfterConflict = useCallback(async (message) => {
        setState((current) => ({ ...current, actionError: null, notice: message }))
        await load('quiet')
      }, [load])

      /** 写动作统一入口：冲突类错误自动重拉，其余错误落到 actionError（界面显示 ErrorBox）。 */
      const runWrite = useCallback(async (work, conflictMessage) => {
        try {
          return await work()
        } catch (error) {
          const code = error !== null && typeof error === 'object' ? asString(error.code) : ''
          if (code === 'TASK_REVISION_CONFLICT' || code === 'STORE_STALE') {
            await refreshAfterConflict(conflictMessage)
            return null
          }
          if (code === 'NETWORK') {
            await refreshAfterConflict('连接不到插件 host 半身，已重新读取任务清单。')
            return null
          }
          setState((current) => ({ ...current, actionError: error, notice: '' }))
          return null
        }
      }, [refreshAfterConflict])

      /** 新建：成功用返回值替换 / 追加本地任务。 */
      const create = useCallback(async (draft) => {
        const input = taskCreateInputOf(draft)
        const withToken = { ...input, clientToken: newClientToken() }
        const result = await runWrite(() => createTask(withToken, { fetchImpl }), '任务已被修改，已刷新。')
        if (result === null) return null
        setState((current) => ({
          ...current,
          tasks: replaceTaskInList(current.tasks, result.task),
          actionError: null,
          notice: result.created === false ? '这条任务已经创建过（幂等命中）；已显示既有任务。' : '',
        }))
        return result.task
      }, [fetchImpl, runWrite])

      /** 编辑：只发变化字段；返回更新后的任务。 */
      const update = useCallback(async (task, draft) => {
        const patch = taskPatchOf(draft, task)
        if (patch === null) return task
        const result = await runWrite(
          () => updateTask({ id: task.id, revision: task.revision, patch, fetchImpl }),
          '该任务已被修改，已刷新。',
        )
        if (result === null) return null
        setState((current) => ({
          ...current,
          tasks: replaceTaskInList(current.tasks, result.task),
          actionError: null,
          notice: '',
        }))
        return result.task
      }, [fetchImpl, runWrite])

      /** 移动状态组（同组不发请求）。 */
      const move = useCallback(async (task, statusGroup) => {
        const group = asString(statusGroup)
        if (group === '' || group === task.statusGroup) return task
        const result = await runWrite(
          () => moveTask({ id: task.id, revision: task.revision, statusGroup: group, fetchImpl }),
          '该任务已被修改，已刷新。',
        )
        if (result === null) return null
        setState((current) => ({
          ...current,
          tasks: replaceTaskInList(current.tasks, result.task),
          actionError: null,
          notice: '',
        }))
        return result.task
      }, [fetchImpl, runWrite])

      /** 软删除：本地标记 deletedAt（默认筛选下卡片消失），并尽力重拉详情拿新 revision。 */
      const remove = useCallback(async (task) => {
        const result = await runWrite(
          () => deleteTask({ id: task.id, revision: task.revision, fetchImpl }),
          '该任务已被修改，已刷新。',
        )
        if (result === null) return false
        const stamp = result.deletedAt === '' ? new Date().toISOString() : result.deletedAt
        setState((current) => ({
          ...current,
          tasks: markTaskDeleted(current.tasks, task.id, stamp, result.revision),
          actionError: null,
          notice: '',
        }))
        try {
          const item = await fetchTaskItem({ id: task.id, fetchImpl })
          if (item.task !== null) {
            setState((current) => ({ ...current, tasks: replaceTaskInList(current.tasks, item.task) }))
          }
        } catch {
          /* 详情重拉失败不影响「已删除」的本地判定；恢复时以最新 revision 重试 */
        }
        return true
      }, [fetchImpl, runWrite])

      /** 恢复软删除。 */
      const restore = useCallback(async (task) => {
        const result = await runWrite(
          () => restoreTask({ id: task.id, revision: task.revision, fetchImpl }),
          '该任务已被修改，已刷新。',
        )
        if (result === null) return false
        setState((current) => ({
          ...current,
          tasks: replaceTaskInList(current.tasks, result.task),
          actionError: null,
          notice: '',
        }))
        return true
      }, [fetchImpl, runWrite])

      /**
       * 手动派单（R-26）：成功后用返回值替换本地任务，并记住会话结果（投递失败也能打开会话）。
       * 错误一律不自动重拉（TASK_ALREADY_RUNNING 等提示即可），走 actionError 给 ErrorBox。
       */
      const handoff = useCallback(async (task) => {
        if (task === null || task === undefined) return null
        setState((current) => ({ ...current, actionError: null, notice: '' }))
        try {
          const result = await handoffTask({ id: task.id, revision: task.revision, fetchImpl })
          setState((current) => ({
            ...current,
            tasks: replaceTaskInList(current.tasks, result.task),
            actionError: null,
            notice: result.session.delivered === true ? DISPATCH_TEXT.handoffOk : DISPATCH_TEXT.handoffFailed + '。',
            handoffSession: result.session,
          }))
          return result
        } catch (error) {
          setState((current) => ({ ...current, actionError: error, notice: '', handoffSession: null }))
          return null
        }
      }, [fetchImpl])

      /** 合并预检（R-32，只读）：把冲突 / 可合并结果放到动作错误或提示里。 */
      const preflightMerge = useCallback(async (task) => {
        if (task === null || task === undefined) return null
        setState((current) => ({ ...current, actionError: null, notice: '' }))
        try {
          const result = await preflightTaskMerge({ id: task.id, fetchImpl })
          setState((current) => ({
            ...current,
            tasks: replaceTaskInList(current.tasks, result.task),
            mergeCheck: result.check,
            actionError: null,
            notice: result.check.ok === true
              ? '预检通过：可以合并到 ' + (result.check.targetBranch === '' ? '当前分支' : result.check.targetBranch) + '。'
              : (result.check.conflictFiles.length === 0 ? (result.check.message || '预检未通过。') : '预检发现冲突：' + result.check.conflictFiles.join(' / ')),
          }))
          return result
        } catch (error) {
          setState((current) => ({ ...current, actionError: error, notice: '', mergeCheck: null }))
          return null
        }
      }, [fetchImpl])

      /** 手动合并（R-32）：成功 / 冲突都写回任务；冲突不弹 ErrorBox，停在可复核态。 */
      const merge = useCallback(async (task) => {
        if (task === null || task === undefined) return null
        setState((current) => ({ ...current, actionError: null, notice: '' }))
        try {
          const result = await mergeTask({ id: task.id, revision: task.revision, fetchImpl })
          setState((current) => ({
            ...current,
            tasks: replaceTaskInList(current.tasks, result.task),
            mergeCheck: result.check,
            actionError: null,
            notice: mergeNoticeOf(result),
          }))
          return result
        } catch (error) {
          const code = error !== null && typeof error === 'object' ? asString(error.code) : ''
          if (code === 'TASK_REVISION_CONFLICT' || code === 'STORE_STALE') {
            await refreshAfterConflict('任务已被修改，已刷新。')
            return null
          }
          setState((current) => ({ ...current, actionError: error, notice: '' }))
          return null
        }
      }, [fetchImpl, refreshAfterConflict])

      /** 回收工作树 / 分支（R-32，用户点击后）。 */
      const reclaimWorktree = useCallback(async (task) => {
        if (task === null || task === undefined) return null
        setState((current) => ({ ...current, actionError: null, notice: '' }))
        try {
          const result = await reclaimTaskWorktree({ id: task.id, revision: task.revision, fetchImpl })
          setState((current) => ({
            ...current,
            tasks: replaceTaskInList(current.tasks, result.task),
            actionError: null,
            notice: '工作树与任务分支已回收。',
          }))
          return result
        } catch (error) {
          const code = error !== null && typeof error === 'object' ? asString(error.code) : ''
          if (code === 'TASK_REVISION_CONFLICT' || code === 'STORE_STALE') {
            await refreshAfterConflict('任务已被修改，已刷新。')
            return null
          }
          setState((current) => ({ ...current, actionError: error, notice: '' }))
          return null
        }
      }, [fetchImpl, refreshAfterConflict])

      /** 冲突态开复核会话（R-32）：只由用户点击触发；已有复核会话时 host 回既有会话（v0.65.1 幂等）。 */
      const reviewConflict = useCallback(async (task) => {
        if (task === null || task === undefined) return null
        if (reviewBusyRef.current === task.id) return null
        reviewBusyRef.current = task.id
        setState((current) => ({ ...current, actionError: null, notice: '' }))
        try {
          const result = await reviewTaskConflict({ id: task.id, revision: task.revision, fetchImpl })
          const reused = result.session.reused === true
          setState((current) => ({
            ...current,
            tasks: replaceTaskInList(current.tasks, result.task),
            detail: current.detail !== null && current.detail.id === task.id
              ? { ...current.detail, task: result.task }
              : current.detail,
            actionError: null,
            notice: reused
              ? DISPATCH_TEXT.reviewReused
              : (result.session.delivered === true ? DISPATCH_TEXT.reviewOk : '复核会话已创建，但简报投递失败；可打开会话手动处理。'),
            handoffSession: result.session,
          }))
          return result
        } catch (error) {
          setState((current) => ({ ...current, actionError: error, notice: '' }))
          return null
        } finally {
          if (reviewBusyRef.current === task.id) reviewBusyRef.current = ''
        }
      }, [fetchImpl])

      /** 暂停 / 继续自动派单：成功用 host 返回的 dispatch 元信息更新页头。 */
      const setPaused = useCallback(async (paused) => {
        const next = paused === true
        try {
          const dispatch = await setDispatchPaused({ paused: next, fetchImpl })
          setState((current) => ({ ...current, dispatch, actionError: null, notice: '' }))
          return dispatch
        } catch (error) {
          setState((current) => ({ ...current, actionError: error }))
          return null
        }
      }, [fetchImpl])

      /** 打开抽屉：先用本地任务立即渲染，再只读拉详情与活动（失败只提示，不阻断）。 */
      const openTask = useCallback(async (task) => {
        setState((current) => ({
          ...current,
          detail: { id: task.id, loading: true, task, activity: [], error: null },
          mergeCheck: null,
        }))
        try {
          const item = await fetchTaskItem({ id: task.id, fetchImpl })
          setState((current) => {
            if (current.detail === null || current.detail.id !== task.id) return current
            const merged = item.task === null ? task : item.task
            return {
              ...current,
              tasks: item.task === null ? current.tasks : replaceTaskInList(current.tasks, item.task),
              detail: { id: task.id, loading: false, task: merged, activity: item.activity, error: null },
            }
          })
        } catch (error) {
          setState((current) => {
            if (current.detail === null || current.detail.id !== task.id) return current
            return { ...current, detail: { ...current.detail, loading: false, error } }
          })
        }
      }, [fetchImpl])

      /** 关闭抽屉。 */
      const closeTask = useCallback(() => {
        setState((current) => ({ ...current, detail: null }))
      }, [])

      /** 清掉一次性提示（用户切筛选 / 手动刷新时）。 */
      const clearNotice = useCallback(() => {
        setState((current) => ({ ...current, notice: '', actionError: null }))
      }, [])

      return {
        phase: state.phase,
        tasks: state.tasks,
        updatedAt: state.updatedAt,
        warning: state.warning,
        dispatch: state.dispatch,
        error: state.error,
        actionError: state.actionError,
        notice: state.notice,
        detail: state.detail,
        handoffSession: state.handoffSession,
        mergeCheck: state.mergeCheck,
        pollIntervalMs,
        reload: () => load(),
        create,
        update,
        move,
        remove,
        restore,
        handoff,
        preflightMerge,
        merge,
        reclaimWorktree,
        reviewConflict,
        setPaused,
        openTask,
        closeTask,
        clearNotice,
      }
    }

    /** 合并回执 → 提示：合并成功时把「集成」结论一起说清（R-81；未尝试集成 = 老项目 / 普通项目）。 */
    function mergeNoticeOf(result) {
      const record = result !== null && typeof result === 'object' ? result : {}
      const task = record.task
      if (task === null || task === undefined || task.mergeStatus !== 'merged') {
        return '合并冲突，已回滚源检出；可点「开复核会话」处理。'
      }
      const base = '已合并到源检出当前分支。'
      const integrate = record.integrate
      if (integrate === null || integrate === undefined || integrate.attempted !== true) {
        return base + '确认后可把任务移到「已完成」。'
      }
      const tail = asString(integrate.tail)
      if (integrate.ok === true) return base + '集成完成' + (tail === '' ? '' : '：' + tail)
      return base + '但集成失败' + (tail === '' ? '' : '：' + tail) + '；请在源检出处理后再提交。'
    }

    // ==== src/client/capabilities/tasks/viewmodel/use-task-skills.js ====
    /**
     * dsh-vibe-studio — tasks 能力 ViewModel：任务正文可引用的项目技能（v0.66.0 / R-79）
     *
     * 任务正文里的 `/` 检索要列「这个任务所属项目的技能」。数据源是 host 的只读路由
     * `GET /tasks/skills?project=<绝对路径>`（组合根把 projects 的 `projectSkills` 注入 tasks，
     * 与 sketches 的技能清单同源，不在这边重算模板 / 安装落点）。
     *
     * 降级口径（INV-3）：
     *  - 没关联项目 → 不发请求，`skills: []` + 一句「先关联项目」；
     *  - 换项目时保留上一次的 `projectPath`，渲染层按当前草稿项目决定要不要显示旧候选（避免串项目）；
     *  - 请求失败 / host 读面不可用 → 空清单 + `error`，只让检索菜单给空态，不影响任务正文与保存。
     */
    function useTaskSkills(input) {
      const settings = input !== null && typeof input === 'object' ? input : {}
      const projectPath = asString(settings.projectPath).trim()
      const fetchImpl = settings.fetchImpl
      const [state, setState] = useState({ projectPath: '', skills: [], error: '' })

      useEffect(() => {
        if (projectPath === '') {
          setState({ projectPath: '', skills: [], error: '' })
          return undefined
        }
        let alive = true
        // 先清旧项目的候选：慢网下不把上一个项目的技能列到新项目里。
        setState({ projectPath, skills: [], error: '' })
        fetchTaskSkills({ projectPath, fetchImpl })
          .then((value) => {
            if (!alive) return
            setState({ projectPath, skills: value.skills, error: value.skillsError })
          })
          .catch((error) => {
            if (!alive) return
            setState({ projectPath, skills: [], error: errorMessageOf(error, '读取项目技能失败。') })
          })
        return () => {
          alive = false
        }
      }, [projectPath, fetchImpl])

      // 只在「读回来的就是当前项目」时给候选；切换项目的在途窗口里先给空。
      const ready = state.projectPath === projectPath
      return {
        projectPath,
        skills: ready ? state.skills : [],
        error: projectPath === '' ? '先给任务关联项目，才能在正文里检索技能。' : (ready ? state.error : '正在读取项目技能…'),
      }
    }

    // ==== src/client/capabilities/tasks/view/theme.js ====
    /**
     * dsh-vibe-studio — tasks 能力 View：看板样式块
     *
     * v0.16.0（R-22）：经 kernel registerStyleBlock('tasks', CSS) 追加进插件唯一的样式标签；
     * 基础骨架 / 按钮 / 表单 / 徽标 / 提示条在 kernel/theme.js，本文件只放任务看板专属类。
     * 颜色 / 圆角 / 字体消费宿主 `--dsw-*` / `--dsh-*` 令牌并带 fallback（INV-4 / D22）。
     */

    const TASKS_STYLES = `
    /* ---------- 看板：5 列横向滚动（cancelled 由筛选打开时变 6 列） ---------- */
    .vibe-board {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      margin-top: 16px;
      padding-bottom: 10px;
      overflow-x: auto;
      overflow-y: visible;
    }
    .vibe-board-col {
      box-sizing: border-box;
      display: flex;
      flex: 0 0 216px;
      flex-direction: column;
      gap: 6px;
      width: 216px;
      min-height: 120px;
      padding: 8px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      border-radius: var(--dsw-radius-lg, 16px);
      background: var(--dsw-alias-bg-layer-1, #232324);
    }
    .vibe-board-col-head {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
    }
    .vibe-board-col-title {
      flex: 1 1 auto;
      min-width: 0;
      margin: 0;
      overflow: hidden;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-size: 12px;
      font-weight: 500;
      line-height: 18px;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vibe-board-count {
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      line-height: 16px;
    }
    .vibe-board-add {
      box-sizing: border-box;
      flex: 0 0 auto;
      height: 22px;
      padding: 0 6px;
      border: 0;
      border-radius: var(--dsw-radius-sm, 8px);
      background: transparent;
      color: var(--dsw-alias-label-tertiary, #adb2b8);
      font: inherit;
      font-size: 11px;
      line-height: 16px;
      white-space: nowrap;
      cursor: pointer;
    }
    @media (hover: hover) {
      .vibe-board-add:hover { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); color: var(--dsw-alias-label-primary, #f9fafb); }
    }
    .vibe-board-add:focus-visible,
    .vibe-task-card:focus-visible,
    .vibe-task-open:focus-visible {
      outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #7aaaff));
      outline-offset: 2px;
    }

    /* ---------- 填满可用高度（v0.16.1）：页头 / 筛选固定，看板吃满剩余空间，列内独立滚动 ---------- */
    .vibe-root[data-vibe-studio-tasks] {
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .vibe-root[data-vibe-studio-tasks] .vibe-page {
      display: flex;
      flex: 1 1 auto;
      flex-direction: column;
      min-height: 0;
      padding-bottom: 8px;
    }
    .vibe-root[data-vibe-studio-tasks] .vibe-head,
    .vibe-root[data-vibe-studio-tasks] .vibe-task-filters,
    .vibe-root[data-vibe-studio-tasks] .vibe-task-empty,
    .vibe-root[data-vibe-studio-tasks] .vibe-task-board-hint { flex: 0 0 auto; }
    .vibe-root[data-vibe-studio-tasks] .vibe-body {
      display: flex;
      flex: 1 1 auto;
      flex-direction: column;
      min-height: 0;
    }
    .vibe-root[data-vibe-studio-tasks] .vibe-board {
      flex: 1 1 auto;
      align-items: stretch;
      min-height: 200px;
      overflow-x: auto;
      overflow-y: hidden;
    }
    .vibe-root[data-vibe-studio-tasks] .vibe-board-col {
      align-self: stretch;
      height: auto;
      min-height: 0;
      max-height: 100%;
    }
    .vibe-board-col-body {
      display: flex;
      flex: 1 1 auto;
      flex-direction: column;
      gap: 6px;
      min-height: 0;
      overflow: hidden auto;
      padding-right: 2px;
    }

    /* ---------- 弹层宿主（v0.55.0 / R-71 / 提案 0067）：看板挂在 OverlayDialog 的 --board 尺寸档里 ----------
       卡片自己定高（min(1280px, 100vw-48px) × min(86vh, 100%)），看板吃满卡片剩余高度；
       弹层里不要页面级内边距与 960px 居中上限，否则 5 列会被再压窄。 */
    .vibe-overlay-card--board .vibe-root[data-vibe-studio-tasks] {
      flex: 1 1 auto;
      min-height: 0;
      padding: 0;
      overflow: hidden;
    }
    .vibe-overlay-card--board .vibe-page {
      width: 100%;
      max-width: none;
    }
    /* 详情抽屉仍 absolute，基准是卡片（.vibe-overlay-card--board 已 position: relative）；
       贴卡片圆角，不把卡片的描边切出直角。 */
    .vibe-overlay-card--board .vibe-task-drawer {
      border-radius: 0 var(--dsw-radius-xl, 20px) var(--dsw-radius-xl, 20px) 0;
    }

    /* ---------- 弹层宿主（v0.58.0 / R-74 / 提案 0070）：单条任务详情挂在 --detail 尺寸档里 ----------
       同一个 TaskDetail，在看板里是叠在列上的抽屉（absolute / 左边框 / 自身底色），
       在弹层里则是卡片的唯一内容：不再叠加、不再自带边框与底色，高度由卡片决定。 */
    .vibe-overlay-card--detail .vibe-root[data-vibe-task-detail-panel] {
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-height: 0;
      padding: 0;
      overflow: hidden;
    }
    .vibe-overlay-card--detail .vibe-task-drawer {
      position: static;
      flex: 1 1 auto;
      width: 100%;
      min-height: 0;
      padding: 0;
      border-left: 0;
      background: transparent;
      box-shadow: none;
    }

    .vibe-task-worktree-head {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .vibe-task-worktree-row {
      display: flex;
      align-items: baseline;
      gap: 8px;
      min-width: 0;
    }
    .vibe-task-worktree-row .vibe-field-label {
      flex: 0 0 48px;
    }
    .vibe-task-worktree-path {
      overflow-wrap: anywhere;
      word-break: break-all;
    }
    .vibe-task-worktree-conflicts {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .vibe-task-worktree-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    /* ---------- 任务卡（标题 / 优先级点 / 标签 / 项目短名 / 状态下拉） ---------- */
    .vibe-task-card {
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: 6px;
      width: 100%;
      padding: 8px;
      border: 0.5px solid var(--dsw-alias-border-l3, #ffffff29);
      border-radius: var(--dsw-radius-md, 12px);
      background: var(--dsw-alias-settings-card-fill, #2c2c2e);
    }
    .vibe-task-open {
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: 4px;
      width: 100%;
      padding: 0;
      border: 0;
      background: transparent;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font: inherit;
      text-align: left;
      cursor: pointer;
    }
    .vibe-task-title {
      overflow-wrap: anywhere;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-size: 12.5px;
      font-weight: 500;
      line-height: 18px;
    }
    .vibe-task-meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px;
      min-width: 0;
    }
    .vibe-priority-dot {
      flex: 0 0 auto;
      width: 6px;
      height: 6px;
      border-radius: 999px;
      background: var(--dsw-alias-label-caption, #81858c);
    }
    .vibe-priority-dot[data-priority="low"] { background: var(--dsw-alias-state-success-secondary, #4ed17e); }
    .vibe-priority-dot[data-priority="medium"] { background: var(--dsw-alias-state-business-primary, #7aaaff); }
    .vibe-priority-dot[data-priority="high"] { background: var(--dsw-alias-state-warn-secondary, #f7ad31); }
    .vibe-priority-dot[data-priority="urgent"] { background: var(--dsw-alias-state-error-primary, #f25a5a); }
    .vibe-task-project {
      overflow: hidden;
      max-width: 100%;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 10.5px;
      line-height: 16px;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vibe-task-label {
      flex: 0 0 auto;
      padding: 0 6px;
      border-radius: 999px;
      background: var(--dsw-alias-bg-layer-3, #353638);
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-size: 10px;
      line-height: 16px;
    }
    /* ---------- 拖拽改状态（v0.16.2）：整卡可拖、整列可放置，悬停列高亮 ---------- */
    .vibe-task-card { cursor: grab; }
    .vibe-task-card[data-dragging="true"] { opacity: 0.55; cursor: grabbing; }
    .vibe-board-col,
    .vibe-task-card { transition: border-color 0.12s ease, background-color 0.12s ease, opacity 0.12s ease; }
    .vibe-board-col[data-drag-over="true"] {
      border-color: var(--dsw-alias-state-business-primary, #7aaaff);
      background: var(--dsw-alias-bg-layer-2, #1f2022);
    }
    .vibe-task-empty-col {
      padding: 6px 2px;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      line-height: 16px;
    }

    /* ---------- 列内新建草稿卡 ---------- */
    .vibe-task-composer {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 8px;
      border: 0.5px dashed var(--dsw-alias-border-l3, #ffffff29);
      border-radius: var(--dsw-radius-md, 12px);
    }
    .vibe-task-composer .vibe-input { height: 28px; font-size: 12px; }
    .vibe-task-composer-actions { display: flex; flex-wrap: wrap; gap: 6px; }
    .vibe-task-composer-actions .vibe-btn { height: 26px; padding: 0 8px; font-size: 11px; }

    /* ---------- 筛选栏 ---------- */
    .vibe-task-filters {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: 10px;
      margin-top: 16px;
    }
    .vibe-task-filter {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 132px;
    }
    .vibe-task-filter .vibe-input,
    .vibe-task-filter .vibe-select { height: 28px; font-size: 12px; }
    .vibe-task-filter--check { min-width: 0; justify-content: flex-end; }
    .vibe-task-filter--check .vibe-check-label { font-size: 12px; }
    .vibe-task-empty { margin-top: 12px; color: var(--dsw-alias-label-caption, #81858c); font-size: 12px; line-height: 18px; }
    .vibe-task-board-hint { margin-top: 8px; color: var(--dsw-alias-label-caption, #81858c); font-size: 12px; line-height: 18px; }

    /* ---------- 详情抽屉（页内，不占新宿主座位） ---------- */
    .vibe-task-drawer {
      position: absolute;
      top: 0;
      right: 0;
      bottom: 0;
      z-index: 2;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: 10px;
      width: min(420px, 100%);
      padding: 16px;
      overflow: hidden auto;
      border-left: 0.5px solid var(--dsw-alias-border-l3, #ffffff29);
      background: var(--dsw-alias-bg-layer-2, #1f2022);
      box-shadow: -8px 0 24px var(--dsw-alias-bg-layer-1, #232324);
    }
    .vibe-task-drawer-head { display: flex; align-items: center; gap: 8px; }
    .vibe-task-drawer-title {
      flex: 1 1 auto;
      min-width: 0;
      margin: 0;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-size: 14px;
      font-weight: 500;
      line-height: 22px;
    }
    .vibe-task-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
    /* R-85（提案 0081）：预选项目的来源说明（项目卡拖进待办块带来的）。与看板同色调，不写死主题色（D22）。 */
    .vibe-task-seeded-note {
      margin: 0;
      padding: 6px 8px;
      border-radius: var(--dsw-radius-sm, 8px);
      background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 12%, transparent);
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-size: 11px;
      line-height: 16px;
      overflow-wrap: anywhere;
    }
    .vibe-task-seeded-note .vibe-code { color: var(--dsw-alias-label-primary, #f9fafb); }
    .vibe-task-field .vibe-input,
    .vibe-task-field .vibe-select { height: 30px; font-size: 12px; }
    .vibe-task-body-input {
      box-sizing: border-box;
      width: 100%;
      min-height: 96px;
      padding: 8px 10px;
      border: 0.5px solid var(--dsw-alias-border-l4, #fff3);
      border-radius: var(--dsw-radius-md, 12px);
      outline: none;
      resize: vertical;
      background: var(--dsw-alias-bg-layer-1, #232324);
      color: var(--dsw-alias-label-primary, #f9fafb);
      font: inherit;
      font-size: 12px;
      line-height: 18px;
      white-space: pre-wrap;
    }
    .vibe-task-body-field { position: relative; min-width: 0; }
    /* 正文的技能检索下拉（v0.66.0 / R-79）不占文档流、不顶动表单。
       v0.69.0 / R-82：菜单改「贴 / 那一行」弹出——left / width / maxHeight / top|bottom 由 kernel
       量测后写成内联样式（uiMentionLayerOf），本块只留定位壳；菜单本体样式在 kernel 基础块
       （.vibe-ui-mention*）。量不到锚点（探针 / 老浏览器）时 data-vibe-task-mention-place="none"
       退回「输入框下方整宽」，行为与 v0.68.0 相同。 */
    .vibe-task-mention {
      position: absolute;
      z-index: 30;
      display: flex;
      flex-direction: column;
      min-height: 0;
    }
    .vibe-task-mention[data-vibe-task-mention-place='none'] {
      top: calc(100% + 4px);
      left: 0;
      right: 0;
      max-height: 240px;
    }
    .vibe-task-row { display: flex; flex-wrap: wrap; gap: 8px; }
    .vibe-task-row > .vibe-task-field { flex: 1 1 140px; }
    .vibe-task-body-text {
      margin: 0;
      overflow-wrap: anywhere;
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-size: 12px;
      line-height: 18px;
      white-space: pre-wrap;
    }
    .vibe-task-actions { display: flex; flex-wrap: wrap; gap: 8px; }
    .vibe-activity {
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .vibe-activity-row {
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      line-height: 16px;
    }

    /* ---------- 派单（v0.17.0 / R-26）：页头计数 + 暂停、卡片「已派单」、抽屉会话 / 兜底 ---------- */
    .vibe-dispatch-bar {
      box-sizing: border-box;
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      padding: 4px 8px;
      border: 0.5px solid var(--dsw-alias-border-l3, #ffffff29);
      border-radius: var(--dsw-radius-md, 12px);
      background: var(--dsw-alias-bg-layer-1, #232324);
    }
    .vibe-dispatch-count {
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-size: 12px;
      line-height: 18px;
      white-space: nowrap;
    }
    .vibe-dispatch-state {
      color: var(--dsw-alias-state-warn-secondary, #f7ad31);
      font-size: 11px;
      line-height: 16px;
      white-space: nowrap;
    }
    .vibe-dispatch-toggle {
      box-sizing: border-box;
      height: 24px;
      padding: 0 8px;
      border: 0.5px solid var(--dsw-alias-border-l3, #ffffff29);
      border-radius: var(--dsw-radius-sm, 8px);
      background: transparent;
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font: inherit;
      font-size: 11px;
      line-height: 16px;
      white-space: nowrap;
      cursor: pointer;
    }
    @media (hover: hover) {
      .vibe-dispatch-toggle:hover { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); color: var(--dsw-alias-label-primary, #f9fafb); }
    }
    .vibe-dispatch-toggle:focus-visible,
    .vibe-task-open-session:focus-visible {
      outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #7aaaff));
      outline-offset: 2px;
    }
    .vibe-task-dispatch {
      align-self: flex-start;
      padding: 0 6px;
      border-radius: 999px;
      background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 18%, transparent);
      color: var(--dsw-alias-state-business-primary, #7aaaff);
      font-size: 10px;
      font-weight: 500;
      line-height: 16px;
      white-space: nowrap;
    }
    .vibe-task-handoff {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding-top: 8px;
      border-top: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
    }
    .vibe-task-session-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
    .vibe-task-session-row .vibe-code {
      overflow: hidden;
      max-width: 100%;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vibe-task-handoff-failed {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      padding: 8px 10px;
      border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 32%, transparent);
      border-radius: var(--dsw-radius-md, 12px);
      background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 10%, transparent);
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-size: 12px;
      line-height: 18px;
    }

    /* ---------- 看板自己的滚动条（横向） ---------- */
    .vibe-board { scrollbar-width: thin; scrollbar-color: var(--dsw-alias-scrollbar-bg-l2, #545557) transparent; }
    .vibe-board::-webkit-scrollbar { width: 5px; height: 5px; }
    .vibe-board::-webkit-scrollbar-thumb { border-radius: 999px; background: var(--dsw-alias-scrollbar-bg-l2, #545557); }
    .vibe-board::-webkit-scrollbar-thumb:hover { background: var(--dsw-alias-scrollbar-hover-l2, #65676b); }
    .vibe-board::-webkit-scrollbar-track { background: transparent; }
    `

    registerStyleBlock('tasks', TASKS_STYLES)

    // ==== src/client/capabilities/tasks/view/task-card.js ====
    /**
     * dsh-vibe-studio — tasks 能力 View：任务卡
     *
     * 纯展示：标题 / 优先级点 / 标签（最多 2 个 + 「+n」）/ 项目短名；整卡可拖拽（v0.16.2，原生 HTML5 DnD），
     * 拖到其他列即改状态组；点卡片主体打开右侧抽屉（由 TaskBoardPanel 负责取详情）。
     * v0.17.0（R-26）：进行中 + 有会话 id 时在标题行加「已派单」小标记（判定在 model，View 只展示）。
     * 不写颜色值；优先级颜色由 theme 的 data-priority 选择器决定。
     */

    /** 优先级点（无 / 低 / 中 / 高 / 紧急；颜色走 CSS 变量）。 */
    function TaskPriorityDot(props) {
      const priority = PRIORITY_LABELS[props.priority] === undefined ? 'none' : props.priority
      return h('span', {
        className: 'vibe-priority-dot',
        'data-priority': priority,
        title: '优先级：' + PRIORITY_LABELS[priority],
        'aria-hidden': 'true',
      })
    }

    function TaskCard(props) {
      const task = props.task
      const labels = task.labels.slice(0, 2)
      const more = task.labels.length - labels.length
      const projectName = projectShortNameOf(task.projectPath)
      const dispatched = taskDispatchedOf(task)
      return h('div', {
        className: 'vibe-task-card',
        'data-vibe-task': task.id,
        'data-vibe-task-column': task.statusGroup,
        'data-dragging': props.dragging === true ? 'true' : 'false',
        draggable: true,
        role: 'group',
        title: '拖动到其他列可修改状态',
        onDragStart(event) {
          if (event !== null && typeof event === 'object' && event.dataTransfer !== null && event.dataTransfer !== undefined) {
            try { event.dataTransfer.effectAllowed = 'move' } catch { /* 非标准事件：忽略 */ }
            try { event.dataTransfer.setData('text/plain', task.id) } catch { /* 非标准事件：忽略 */ }
          }
          if (typeof props.onDragStart === 'function') props.onDragStart(task)
        },
        onDragEnd() {
          if (typeof props.onDragEnd === 'function') props.onDragEnd(task)
        },
      },
        h('button', {
          type: 'button',
          className: 'vibe-task-open',
          'data-vibe-task-open': task.id,
          title: '打开任务详情（抽屉）',
          'aria-label': '打开任务详情：' + (task.title === '' ? '未命名任务' : task.title),
          onClick: () => props.onOpen(task),
        },
          h('span', { className: 'vibe-task-title' }, task.title === '' ? '（未命名任务）' : task.title),
          dispatched
            ? h('span', { className: 'vibe-task-dispatch', 'data-vibe-task-dispatch': task.id, title: '已派单到 DSH 会话：' + latestSessionIdOf(task) }, DISPATCH_TEXT.dispatched)
            : null,
          h('span', { className: 'vibe-task-meta' },
            h(TaskPriorityDot, { priority: task.priority }),
            projectName === '' ? null : h('span', { className: 'vibe-task-project', title: task.projectPath }, projectName),
            labels.map((label) => h('span', { key: label, className: 'vibe-task-label' }, label)),
            more > 0 ? h('span', { className: 'vibe-task-label' }, '+' + String(more)) : null,
          ),
        ),
      )
    }

    // ==== src/client/capabilities/tasks/view/task-column.js ====
    /**
     * dsh-vibe-studio — tasks 能力 View：看板列
     *
     * 纯展示：列头（文案 / 计数 / 「+ 新建」）+ 卡片 + 列内草稿卡 + 空列提示。
     * v0.16.2：整列是拖拽放置目标（dragover / drop → 由 TaskBoardPanel 调 move），悬停时高亮。
     * 渲染顺序按 model 的 groupByColumn 给（优先级降序 → updatedAt 降序）。不写颜色值。
     */

    function TaskColumn(props) {
      const column = props.column
      return h('section', {
        className: 'vibe-board-col',
        'data-vibe-column': column.id,
        'data-drag-over': props.dragOver === true ? 'true' : 'false',
        'aria-label': '任务列：' + column.label,
        onDragOver(event) {
          if (event !== null && typeof event === 'object' && typeof event.preventDefault === 'function') event.preventDefault()
          if (typeof props.onDragOver === 'function') props.onDragOver(column.id)
        },
        onDragLeave(event) {
          const current = event === null || typeof event !== 'object' ? null : event.currentTarget
          const next = event === null || typeof event !== 'object' ? null : event.relatedTarget
          if (current !== null && current !== undefined && next !== null && next !== undefined && typeof current.contains === 'function' && current.contains(next)) return
          if (typeof props.onDragLeave === 'function') props.onDragLeave(column.id)
        },
        onDrop(event) {
          if (event !== null && typeof event === 'object' && typeof event.preventDefault === 'function') event.preventDefault()
          if (typeof props.onDrop === 'function') props.onDrop(column.id)
        },
      },
        h('div', { className: 'vibe-board-col-head' },
          h('h3', { className: 'vibe-board-col-title' }, column.label),
          h('span', { className: 'vibe-board-count', 'aria-label': '任务数' }, String(column.tasks.length)),
          h('button', {
            type: 'button',
            className: 'vibe-board-add',
            'data-vibe-column-add': column.id,
            title: '在本列新建任务',
            onClick: () => props.onAdd(column.id),
          }, '+ 新建'),
        ),
        h('div', { className: 'vibe-board-col-body', 'data-vibe-column-body': column.id },
          column.tasks.length === 0
            ? h('div', { className: 'vibe-task-empty-col' }, '暂无任务')
            : null,
          column.tasks.map((task) => h(TaskCard, {
            key: task.id,
            task,
            dragging: props.draggingId === task.id,
            onDragStart: props.onTaskDragStart,
            onDragEnd: props.onTaskDragEnd,
            onOpen: props.onOpen,
          })),
          props.composer === true
            ? h(TaskComposer, {
              columnId: column.id,
              draft: props.draft,
              issues: props.issues,
              onChange: props.onDraftChange,
              onSubmit: props.onSubmit,
              onCancel: props.onCancel,
            })
            : null,
        ),
      )
    }

    // ==== src/client/capabilities/tasks/view/task-composer.js ====
    /**
     * dsh-vibe-studio — tasks 能力 View：列内新建草稿卡
     *
     * 纯展示：草稿与校验提示由 TaskBoardPanel 持有（受控）；标题回车即存（P1 无拖拽、无富文本）。
     * 只提示必填，长度 / 枚举规则由 host 判定（INV-1）。不写颜色值。
     */

    function TaskComposer(props) {
      const draft = props.draft
      const issues = Array.isArray(props.issues) ? props.issues : []
      return h('div', { className: 'vibe-task-composer', 'data-vibe-composer': props.columnId },
        h('input', {
          type: 'text',
          className: 'vibe-input',
          'data-vibe-task-draft': props.columnId,
          value: draft.title,
          placeholder: '任务标题（回车保存）',
          spellCheck: false,
          autoComplete: 'off',
          onChange: (event) => props.onChange('title', taskEventValueOf(event)),
          onKeyDown(event) {
            const key = event !== null && typeof event === 'object' ? event.key : ''
            if (key !== 'Enter') return
            if (typeof event.preventDefault === 'function') event.preventDefault()
            props.onSubmit()
          },
        }),
        h('div', { className: 'vibe-task-composer-actions' },
          h('button', { type: 'button', className: buttonClass('primary'), onClick: props.onSubmit }, '保存'),
          h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onCancel }, '取消'),
        ),
        issues.length === 0
          ? null
          : h('ul', { className: 'vibe-issues', role: 'alert' },
            issues.map((issue) => h('li', { key: issue.field }, issue.message)),
          ),
      )
    }

    // ==== src/client/capabilities/tasks/view/task-filters.js ====
    /**
     * dsh-vibe-studio — tasks 能力 View：筛选栏（搜索 / 项目 / 优先级 / 刷新 / 显示已取消）
     *
     * 纯展示：筛选值由 TaskBoardPanel 持有（受控），本组件只报告用户的新值；
     * 过滤在 model 的 filterTasks 里做（client 侧过滤，不额外发请求）。本文件不写颜色值。
     */

    /** 从 React onChange 事件里取 value（探针直接传字符串时也能用）。 */
    function taskEventValueOf(event) {
      const target = event !== null && typeof event === 'object' ? event.target : undefined
      return target !== undefined && target !== null ? target.value : event
    }

    /** 从 React onChange 事件里取 checked。 */
    function taskEventCheckedOf(event) {
      const target = event !== null && typeof event === 'object' ? event.target : undefined
      return target !== undefined && target !== null ? target.checked === true : event === true
    }

    /** 优先级筛选选项（空值 = 全部）。 */
    const TASK_PRIORITY_OPTIONS = [{ value: '', label: '全部优先级' }].concat(
      TASK_PRIORITIES.map((priority) => ({ value: priority, label: PRIORITY_LABELS[priority] })),
    )

    function TaskFilters(props) {
      const filters = props.filters
      const projects = Array.isArray(props.projects) ? props.projects : []
      const projectOptions = [{ value: '', label: '全部项目' }].concat(
        projects.map((project) => ({ value: project.path, label: project.displayName })),
      )
      return h('div', { className: 'vibe-task-filters', 'data-vibe-task-filters': '' },
        h('div', { className: 'vibe-task-filter' },
          h('span', { className: 'vibe-field-label' }, '搜索'),
          h('input', {
            type: 'search',
            className: 'vibe-input',
            'data-vibe-filter': 'search',
            value: filters.search,
            placeholder: '标题 / 正文 / 标签',
            spellCheck: false,
            autoComplete: 'off',
            onChange: (event) => props.onChange({ search: taskEventValueOf(event) }),
          }),
        ),
        h('div', { className: 'vibe-task-filter' },
          h('span', { className: 'vibe-field-label' }, '项目'),
          h('select', {
            className: 'vibe-select',
            'data-vibe-filter': 'project',
            value: filters.projectPath,
            onChange: (event) => props.onChange({ projectPath: taskEventValueOf(event) }),
          }, projectOptions.map((option) => h('option', { key: option.value, value: option.value }, option.label))),
        ),
        h('div', { className: 'vibe-task-filter' },
          h('span', { className: 'vibe-field-label' }, '优先级'),
          h('select', {
            className: 'vibe-select',
            'data-vibe-filter': 'priority',
            value: filters.priority,
            onChange: (event) => props.onChange({ priority: taskEventValueOf(event) }),
          }, TASK_PRIORITY_OPTIONS.map((option) => h('option', { key: option.value, value: option.value }, option.label))),
        ),
        h('div', { className: 'vibe-task-filter vibe-task-filter--check' },
          h('label', { className: 'vibe-check-row' },
            h('input', {
              type: 'checkbox',
              className: 'vibe-check',
              'data-vibe-filter': 'cancelled',
              checked: filters.includeCancelled === true,
              onChange: (event) => props.onChange({ includeCancelled: taskEventCheckedOf(event) }),
            }),
            h('span', { className: 'vibe-check-label' }, '显示已取消'),
          ),
        ),
        h('button', {
          type: 'button',
          className: buttonClass('secondary'),
          disabled: props.refreshing === true,
          title: '重新读取任务清单（只读）',
          onClick: props.onRefresh,
        }, h(Icon, { name: 'refresh' }), props.refreshing === true ? '刷新中…' : '刷新'),
      )
    }

    // ==== src/client/capabilities/tasks/view/task-body-field.js ====
    /**
     * dsh-vibe-studio — tasks 能力 View：任务正文输入 + `/` 技能检索（v0.66.0 / R-79；v0.69.0 / R-82 贴符号弹出）
     *
     * 正文仍是普通受控 `<textarea>`（纯文本，派单后原样进任务简报）。输入 `/` 时在**光标那一行**旁展开
     * **同一份** kernel 检索菜单（`UiMentionMenu`），状态机是 kernel 的 `useMentionField`：
     * 触发判据 / 候选排序 / ↑↓ / Enter / Tab / Esc / 写回 / 光标复位都不在这里重写。
     *
     * 与 UI/UX 标注输入的区别（有意为之）：
     *  - 只开 `skill`：`@` 页面检索暂不接（用户 2026-11-16 明确），`@` 在正文里就是普通字符；
     *  - 包含块是输入框自己的壳 `[data-vibe-task-body]`（`position: relative`），浮层挂在壳里绝对定位；
     *    可视裁剪盒由 kernel 量测（视口 ∩ 抽屉等裁切祖先），所以朝上 / 朝下与限高都按「现在能看见的地方」算；
     *  - 量不出锚点（探针 / 极端环境）时不传锚点，菜单退回 CSS 兜底「输入框下方整宽」——仍是原来那种样子；
     *  - 候选来源是任务所属项目的技能（`useTaskSkills` → `GET /tasks/skills`）。
     */

    /** 正文只开 `skill`（`@` 页面检索暂不接）：检索判据与 hook 都吃这一份。 */
    const TASK_BODY_KINDS = ['skill']
    /** 正文输入框的定位包含块：绝对定位的基准（见 tasks 样式块 `.vibe-task-body-field`）。 */
    const TASK_BODY_CONTAINER = '[data-vibe-task-body]'
    /** 可视裁剪盒的基准：任务详情抽屉 / 新建任务弹层里的同一个 `aside`（滚动容器，超出的部分会被裁）。 */
    const TASK_BODY_BOUNDS = '[data-vibe-task-drawer]'

    /**
     * 量出 `/` 在正文壳坐标系里的位置（菜单贴符号弹出）；没在检索 / 量不出来（探针没有真实 DOM）返回 null。
     *
     * 量的是**触发符**而不是光标：继续输入关键词时光标往右走，菜单不该跟着漂。
     *
     * @param {any} event input / change 事件
     * @param {string} text 输入框全文
     * @param {number} caret 光标位置
     * @returns {{ x: number, y: number, lineHeight: number, bounds: object, inset: object, container: object } | null}
     */
    function taskBodyAnchorOf(event, text, caret) {
      const state = uiMentionOf(text, caret, { kinds: TASK_BODY_KINDS })
      if (state === null) return null
      const target = event !== null && event !== undefined ? event.target : null
      return uiMentionCaretOf(target, state.start, TASK_BODY_CONTAINER, TASK_BODY_BOUNDS)
    }

    function TaskBodyField(props) {
      const source = props !== null && typeof props === 'object' ? props : {}
      const value = asString(source.value)
      const disabled = source.disabled === true
      const onChange = typeof source.onChange === 'function' ? source.onChange : taskBodyNoop
      const skills = useTaskSkills({ projectPath: source.projectPath })
      const sources = useMemo(() => ({ skills: skills.skills }), [skills.skills])
      const mention = useMentionField({
        kinds: TASK_BODY_KINDS,
        sources,
        textOf: () => value,
        commit: (state, applied) => onChange(applied.text),
      })
      const bodyRef = useRef(null)

      // 插入记号后把光标放到空格之后（只认 body 这一格；探针没有真实 DOM 时静默跳过）。
      useEffect(() => {
        const caret = mention.mentionCaret
        if (caret.seq <= 0 || caret.field !== 'body' || !Number.isInteger(caret.at)) return
        const node = bodyRef.current
        if (node === null || node === undefined) return
        try {
          node.focus()
          node.setSelectionRange(caret.at, caret.at)
        } catch {
          /* 探针 / 没有 setSelectionRange 的环境：光标停在末尾也不影响写回 */
        }
      }, [mention.mentionCaret.seq])

      const layer = mention.mention === null ? null : uiMentionLayerOf(mention.mentionAnchor)

      return h('div', { className: 'vibe-task-body-field', 'data-vibe-task-body': '' },
        h('textarea', {
          className: 'vibe-task-body-input',
          'data-vibe-task-field': 'body',
          ref: (node) => {
            bodyRef.current = node
          },
          value,
          disabled,
          rows: 5,
          placeholder: TASK_MENTION_TEXT.placeholder,
          onChange: (event) => {
            const text = taskEventValueOf(event)
            onChange(text)
            const caret = uiInputCaretOf(event, text)
            // v0.69.0：在检索里才量触发符的位置（贴 `/` 弹菜单用）；量不出来就是 null，菜单走 CSS 兜底。
            mention.mentionInput('body', '', text, caret, taskBodyAnchorOf(event, text, caret))
          },
          // 点走 / 切到别的字段时收起：菜单是这一格的临时选择，不该留在屏幕上。
          onBlur: () => mention.mentionClose(),
          onKeyDown: (event) => {
            uiMentionKeyOf(event, mention.mention, {
              index: mention.mentionIndex,
              move: mention.mentionMove,
              apply: mention.applyMention,
              close: mention.mentionClose,
            })
          },
        }),
        layer === null
          ? null
          : h('div', {
            className: 'vibe-task-mention',
            'data-vibe-task-mention': '',
            // 实机一眼能看出走的是哪条分支：贴符号（above / below）还是没量到锚点的兜底。
            'data-vibe-task-mention-place': mention.mentionAnchor === null ? 'none' : layer.place,
            style: mention.mentionAnchor === null ? null : layer.style,
          },
          h(UiMentionMenu, {
            kind: 'skill',
            options: mention.mentionOptions,
            index: mention.mentionIndex,
            note: skills.error,
            text: TASK_MENTION_TEXT.menu,
            onPick: (at) => mention.applyMention(at),
            onHover: (at) => mention.mentionMove(at - mention.mentionIndex),
          }),
          ),
      )
    }

    /** 缺省回调（组件被单独渲染时也不炸）。 */
    function taskBodyNoop() {}

    // ==== src/client/capabilities/tasks/view/task-detail.js ====
    /**
     * dsh-vibe-studio — tasks 能力 View：详情抽屉（页内，不开新宿主座位）
     *
     * 纯展示 + 受控字段：草稿由 TaskBoardPanel 持有；本组件只报告用户的新值。
     * 字段：标题 / 正文（textarea，white-space: pre-wrap）/ 优先级 / 标签 / 项目 / 状态组 /
     * 活动时间线（最近 10 条，来自 GET /tasks/item）/ 删除（软删）与恢复 / 关闭。
     * v0.17.0（R-26）：「交给 DSH」派单按钮（未关联项目 / 已删除时禁用并说明）、
     * 投递失败兜底（会话已创建但简报失败）、「会话」小节（最近 sessionId + 打开会话）。
     * v0.62.0（画布标注 a-6）：多一个 `mode: 'create'` 的新建态——同一个组件、同一批字段，
     * 标题改成「新建任务」，状态改草稿（不发 move），隐藏派单 / 会话 / 活动时间线，
     * 主按钮换成「创建任务」+「取消」；不新增第二份新建表单（INV-1）。
     * 不写颜色值、不发请求（动作由 ViewModel / 组合根经 props 注入）。
     * R-84：工作树区的主按钮两段式——未合并时点它只合并（不碰会话）；合并成功后同一位置换成
     * 「跳转会话」，第二次点才打开这条任务的会话（合并完不再自动跳走）。
     * R-85（提案 0081）：新建态多一个可选 `seedProjectPath`（= 被拖进待办块的那个项目）：
     * 标题旁出现「来自项目卡拖动」徽标、项目字段下写出「已按拖动自动关联 <路径>」；用户把项目改选成别的值后
     * 这两处自动收起。纯展示，不发请求、不新增表单（INV-1）。
     */

    /** 工作树 / 合并区（R-32）：只在任务真的有工作树事实时出现，旧任务 / 未开启时零渲染。 */
    function worktreeSectionOf(task, props) {
      const worktree = task !== null && task !== undefined ? task.worktree : null
      if (worktree === null || worktree === undefined) return null
      const mergeStatus = asString(task.mergeStatus) === '' ? 'none' : asString(task.mergeStatus)
      const conflictFiles = Array.isArray(task.mergeConflictFiles) ? task.mergeConflictFiles : []
      const removed = asString(task.worktreeRemovedAt) !== ''
      // v0.65.1：复核会话只建一次——有 reviewSessionId 时按钮从「开」换成「打开」。
      const reviewSessionId = asString(task.reviewSessionId)
      // R-84：合并那一下只做合并；合并完成后主按钮换成「跳转会话」（第二次点才开会话，不自动跳）。
      const mergedSessionId = mergeStatus === 'merged' ? latestSessionIdOf(task) : ''
      const reviewBusy = props.reviewBusy === true
      const openSession = typeof props.openSession === 'function' ? props.openSession : null
      const onMerge = typeof props.onMerge === 'function' ? props.onMerge : null
      const onPreflight = typeof props.onPreflight === 'function' ? props.onPreflight : null
      const onReclaim = typeof props.onReclaim === 'function' ? props.onReclaim : null
      const onReview = typeof props.onReview === 'function' ? props.onReview : null
      const tone = mergeStatus === 'merged' ? 'ok' : (mergeStatus === 'conflict' ? 'warn' : 'muted')
      const label = mergeStatus === 'merged' ? DISPATCH_TEXT.mergeMerged : (mergeStatus === 'conflict' ? DISPATCH_TEXT.mergeConflict : DISPATCH_TEXT.mergePending)
      const confirmReclaim = () => {
        if (typeof globalThis.confirm === 'function') {
          if (globalThis.confirm('回收后工作树目录与任务分支会被删除（只处理已合并、干净、无运行会话的本插件检出）。继续？') !== true) return
        }
        if (onReclaim !== null) onReclaim(task)
      }
      return h('div', { className: 'vibe-task-field', 'data-vibe-task-worktree': task.id },
        h('div', { className: 'vibe-task-worktree-head' },
          h('h4', { className: 'vibe-section-title' }, DISPATCH_TEXT.worktreeTitle),
          h('span', { className: 'vibe-badge', 'data-tone': tone, 'data-vibe-task-merge-status': mergeStatus }, label),
          removed ? h('span', { className: 'vibe-field-hint' }, DISPATCH_TEXT.mergeReclaimed) : null,
        ),
        h('div', { className: 'vibe-task-worktree-row' },
          h('span', { className: 'vibe-field-label' }, '分支'),
          h('code', { className: 'vibe-code' }, worktree.branch),
        ),
        h('div', { className: 'vibe-task-worktree-row' },
          h('span', { className: 'vibe-field-label' }, '工作树'),
          h('code', { className: 'vibe-code vibe-task-worktree-path' }, worktree.path),
        ),
        h('div', { className: 'vibe-task-worktree-row' },
          h('span', { className: 'vibe-field-label' }, '基线'),
          h('code', { className: 'vibe-code' }, worktree.baseCommit.slice(0, 12)),
        ),
        conflictFiles.length === 0
          ? null
          : h('div', { className: 'vibe-task-worktree-conflicts', 'data-vibe-task-conflicts': String(conflictFiles.length) },
            h('span', { className: 'vibe-field-label' }, '冲突文件'),
            h('ul', { className: 'vibe-activity' }, conflictFiles.map((file) => h('li', { key: file, className: 'vibe-activity-row' }, file))),
          ),
        mergeStatus === 'merged' && task.mergeCommit !== null
          ? h('div', { className: 'vibe-field-hint' }, '合并提交：' + String(task.mergeCommit).slice(0, 12))
          : null,
        h('div', { className: 'vibe-task-worktree-actions' },
          // 第一段：未合并 → 主按钮「合并到当前分支」，只发合并、不碰会话（R-84）。
          mergeStatus === 'merged'
            ? (mergedSessionId === ''
              ? null
              : h('button', {
                type: 'button',
                className: buttonClass('primary'),
                'data-vibe-task-open-merged-session': mergedSessionId,
                disabled: openSession === null,
                title: openSession === null ? DISPATCH_TEXT.openSessionUnavailable : DISPATCH_TEXT.mergeOpenSessionTitle,
                onClick: openSession === null ? undefined : () => openSession(mergedSessionId),
              }, DISPATCH_TEXT.mergeOpenSession))
            : (removed
              ? null
              : (mergeStatus === 'conflict'
                ? (reviewSessionId === ''
                  ? h('button', {
                    type: 'button',
                    className: buttonClass('primary'),
                    'data-vibe-task-review': task.id,
                    disabled: reviewBusy,
                    onClick: onReview === null || reviewBusy ? undefined : () => onReview(task),
                  }, reviewBusy ? DISPATCH_TEXT.reviewBusy : DISPATCH_TEXT.mergeReview)
                  : h('button', {
                    type: 'button',
                    className: buttonClass('primary'),
                    'data-vibe-task-open-review': reviewSessionId,
                    disabled: openSession === null,
                    title: openSession === null ? DISPATCH_TEXT.openSessionUnavailable : '打开已创建的复核会话',
                    onClick: openSession === null ? undefined : () => openSession(reviewSessionId),
                  }, DISPATCH_TEXT.reviewOpen))
                : h('button', {
                  type: 'button',
                  className: buttonClass('primary'),
                  'data-vibe-task-merge': task.id,
                  onClick: onMerge === null ? undefined : () => onMerge(task),
                }, DISPATCH_TEXT.merge))),
          mergeStatus === 'merged' || removed
            ? (removed ? null : h('button', {
              type: 'button',
              className: buttonClass('secondary'),
              'data-vibe-task-reclaim': task.id,
              onClick: confirmReclaim,
            }, DISPATCH_TEXT.mergeReclaim))
            : h('button', {
              type: 'button',
              className: buttonClass('secondary'),
              'data-vibe-task-preflight': task.id,
              onClick: onPreflight === null ? undefined : () => onPreflight(task),
            }, DISPATCH_TEXT.mergePreflight),
          mergeStatus === 'conflict'
            ? (reviewSessionId === ''
              ? h('span', { className: 'vibe-field-hint' }, DISPATCH_TEXT.reviewHint)
              : h('div', { className: 'vibe-field-hint', 'data-vibe-task-review-created': reviewSessionId },
                DISPATCH_TEXT.reviewCreatedHint,
                openSession === null
                  ? h('span', { className: 'vibe-field-hint' }, '（' + DISPATCH_TEXT.openSessionUnavailable + '会话：' + reviewSessionId + '）')
                  : null))
            : null,
        ),
      )
    }

    function TaskDetail(props) {
      const task = props.task
      const draft = props.draft
      // 新建态（a-6）：任务还不存在，删除 / 派单 / 会话 / 活动时间线都没有意义；字段与校验仍用这一份。
      const creating = asString(props.mode) === 'create'
      const projects = Array.isArray(props.projects) ? props.projects : []
      const activity = Array.isArray(props.activity) ? props.activity : []
      const deleted = task.deletedAt !== null && task.deletedAt !== undefined
      const openSession = typeof props.openSession === 'function' ? props.openSession : null
      const handoffSession = props.handoffSession !== null && typeof props.handoffSession === 'object'
        ? props.handoffSession
        : null
      const latestSessionId = latestSessionIdOf(task)
      const hasProject = task.projectPath !== null && task.projectPath !== undefined && asString(task.projectPath) !== ''
      const handoffDisabled = deleted || !hasProject
      const projectOptions = [{ value: '', label: '不关联项目' }].concat(
        projects.map((project) => ({ value: project.path, label: project.displayName })),
      )
      // R-85（提案 0081）：这次新建是被「把项目卡拖进待办块」带进来的吗？只在新建态、且预选值还没被改掉时
      // 才算 seeded——用户把项目改选成别的，来源说明与徽标一起自动收起（不留一句与现状矛盾的话）。
      const seededProjectPath = asString(props.seedProjectPath).trim()
      const seeded = creating && seededProjectPath !== '' && asString(draft.projectPath) === seededProjectPath
      // 容器不同、语义不同（R-74）：看板里是页内抽屉（dialog），详情弹层里卡片本身就是 dialog，
      // 这层退成带名字的 form 地标——不嵌套两层对话框，字段与布局完全不变。
      const role = asString(props.role) === '' ? 'dialog' : asString(props.role)
      const field = (label, control) => h('div', { className: 'vibe-task-field' },
        h('span', { className: 'vibe-field-label' }, label),
        control,
      )
      return h('aside', {
        className: 'vibe-task-drawer',
        'data-vibe-task-drawer': creating ? 'new' : task.id,
        ...(creating ? { 'data-vibe-task-create-mode': '' } : {}),
        role,
        'aria-label': creating
          ? '新建任务'
          : '任务详情：' + (task.title === '' ? '未命名任务' : task.title),
      },
        h('div', { className: 'vibe-task-drawer-head' },
          h('h3', { className: 'vibe-task-drawer-title' }, creating ? '新建任务' : (deleted ? '任务详情（已删除）' : '任务详情')),
          seeded
            ? h('span', { className: 'vibe-badge', 'data-tone': 'muted', 'data-vibe-task-seeded': '' }, '来自项目卡拖动')
            : null,
          h('button', {
            type: 'button',
            className: buttonClass('secondary'),
            'data-vibe-task-close': '',
            ref: props.closeRef,
            onClick: props.onClose,
          }, '关闭'),
        ),
        deleted ? h(NoticeBar, null, '该任务已删除；可点「恢复」放回看板。') : null,
        props.error === null || props.error === undefined
          ? null
          : h(ErrorBox, { error: props.error, title: '读取任务详情失败', fallback: '任务详情读取失败。' }),
        field('标题', h('input', {
          type: 'text',
          className: 'vibe-input',
          'data-vibe-task-field': 'title',
          value: draft.title,
          disabled: deleted,
          ...(creating ? { placeholder: '任务标题（必填）' } : {}),
          spellCheck: false,
          autoComplete: 'off',
          onChange: (event) => props.onChange('title', taskEventValueOf(event)),
        })),
        // v0.66.0 / R-79：正文由 TaskBodyField 承载（同一份 kernel `/` 技能检索；只开 skill，@ 暂不接）。
        field('正文（纯文本）', h(TaskBodyField, {
          value: draft.body,
          projectPath: draft.projectPath,
          disabled: deleted,
          onChange: (text) => props.onChange('body', text),
        })),
        h('div', { className: 'vibe-task-row' },
          field('优先级', h('select', {
            className: 'vibe-select',
            'data-vibe-task-field': 'priority',
            value: draft.priority,
            disabled: deleted,
            onChange: (event) => props.onChange('priority', taskEventValueOf(event)),
          }, TASK_PRIORITIES.map((priority) => h('option', { key: priority, value: priority }, PRIORITY_LABELS[priority])))),
          field('状态', h('select', {
            className: 'vibe-select',
            'data-vibe-task-field': 'status',
            value: draft.statusGroup,
            disabled: deleted,
            // 编辑态点状态 = 立刻 move（既有口径）；新建态只是草稿的初始分组，等「创建任务」一起提交。
            onChange: (event) => {
              const next = taskEventValueOf(event)
              if (creating) {
                props.onChange('statusGroup', next)
                return
              }
              props.onMove(task, next)
            },
          }, TASK_STATUS_GROUPS.map((group) => h('option', { key: group, value: group }, STATUS_LABELS[group])))),
        ),
        field('标签（逗号分隔）', h('input', {
          type: 'text',
          className: 'vibe-input',
          'data-vibe-task-field': 'labels',
          value: draft.labels,
          disabled: deleted,
          placeholder: 'ui, bug, v0.16',
          spellCheck: false,
          autoComplete: 'off',
          onChange: (event) => props.onChange('labels', taskEventValueOf(event)),
        })),
        field('项目', h(Fragment, null,
          h('select', {
            className: 'vibe-select',
            'data-vibe-task-field': 'project',
            value: draft.projectPath,
            disabled: deleted,
            onChange: (event) => props.onChange('projectPath', taskEventValueOf(event)),
          }, projectOptions.map((option) => h('option', { key: option.value, value: option.value }, option.label))),
          // 预选值不是用户自己挑的，就必须写清来源（设计稿 --task-drag-create.html 的 link-note）。
          seeded
            ? h('p', { className: 'vibe-task-seeded-note', 'data-vibe-task-project-seeded': '' },
              '已按拖动自动关联 ', h('code', { className: 'vibe-code' }, seededProjectPath), '；改选别的项目即可')
            : null,
        )),
        creating ? null : h('div', { className: 'vibe-task-handoff' },
          h('button', {
            type: 'button',
            className: buttonClass(deleted ? 'secondary' : 'primary'),
            'data-vibe-task-handoff': task.id,
            disabled: handoffDisabled,
            title: hasProject ? '在项目目录创建 DSH 会话并投递任务简报' : DISPATCH_TEXT.handoffNoProject,
            onClick: handoffDisabled ? undefined : props.onHandoff,
          }, DISPATCH_TEXT.handoff),
          handoffDisabled
            ? h('span', { className: 'vibe-field-hint', 'data-vibe-task-handoff-hint': '' },
              deleted ? DISPATCH_TEXT.handoffDeleted : DISPATCH_TEXT.handoffNoProject)
            : null,
          handoffSession !== null && handoffSession.delivered !== true
            ? h('div', { className: 'vibe-task-handoff-failed', 'data-vibe-task-handoff-failed': '' },
              h('span', null, DISPATCH_TEXT.handoffFailed +
                (handoffSession.message === '' ? '' : '：' + handoffSession.message)),
              handoffSession.sessionId === ''
                ? null
                : h('button', {
                  type: 'button',
                  className: buttonClass('secondary'),
                  'data-vibe-task-open-failed-session': handoffSession.sessionId,
                  disabled: openSession === null,
                  title: openSession === null ? DISPATCH_TEXT.openSessionUnavailable : '打开已创建的会话',
                  onClick: openSession === null ? undefined : () => openSession(handoffSession.sessionId),
                }, DISPATCH_TEXT.openSession),
            )
            : null,
        ),
        h('div', { className: 'vibe-task-actions' },
          creating
            ? h('button', { type: 'button', className: buttonClass('primary'), 'data-vibe-task-create': '', onClick: props.onSave }, '创建任务')
            : (deleted
              ? h('button', { type: 'button', className: buttonClass('primary'), 'data-vibe-task-restore': '', onClick: props.onRestore }, '恢复')
              : h('button', { type: 'button', className: buttonClass('primary'), 'data-vibe-task-save': '', onClick: props.onSave }, '保存修改')),
          creating
            ? h('button', { type: 'button', className: buttonClass('secondary'), 'data-vibe-task-cancel': '', onClick: props.onClose }, '取消')
            : (deleted
              ? null
              : h('button', { type: 'button', className: buttonClass('secondary'), 'data-vibe-task-delete': '', onClick: props.onDelete }, '删除')),
        ),
        creating ? null : h('div', { className: 'vibe-task-field', 'data-vibe-task-sessions': latestSessionId },
          h('h4', { className: 'vibe-section-title' }, DISPATCH_TEXT.sessionsTitle),
          latestSessionId === ''
            ? h('span', { className: 'vibe-field-hint' }, DISPATCH_TEXT.noSessions)
            : h('div', { className: 'vibe-task-session-row' },
              h('code', { className: 'vibe-code' }, latestSessionId),
              h('button', {
                type: 'button',
                className: buttonClass('secondary'),
                'data-vibe-task-open-session': latestSessionId,
                disabled: openSession === null,
                title: openSession === null ? DISPATCH_TEXT.openSessionUnavailable : '打开该派单会话',
                onClick: openSession === null ? undefined : () => openSession(latestSessionId),
              }, DISPATCH_TEXT.openSession),
              openSession === null
                ? h('span', { className: 'vibe-field-hint' }, DISPATCH_TEXT.openSessionUnavailable)
                : null,
            ),
        ),
        creating ? null : worktreeSectionOf(task, props),
        creating ? null : h('div', { className: 'vibe-task-field' },
          h('h4', { className: 'vibe-section-title' }, '活动时间线'),
          activity.length === 0
            ? h('span', { className: 'vibe-field-hint' }, props.loading === true ? '正在读取活动…' : '（暂无活动）')
            : h('ul', { className: 'vibe-activity', 'data-vibe-activity': String(activity.length) },
              activity.map((entry) => h('li', { key: entry.id, className: 'vibe-activity-row' },
                activityTextOf(entry) + (entry.at === '' ? '' : ' · ' + entry.at),
              )),
            ),
        ),
      )
    }

    // ==== src/client/capabilities/tasks/view/task-board-panel.js ====
    /**
     * dsh-vibe-studio — tasks 能力 View：任务看板页（页头 + 筛选栏 + 5 列 + 抽屉）
     *
     * 唯一持有 tasks hooks 的组件（useTasks 在组件内部调用，不塞进 app.js 壳）：
     * 加载 / 刷新 / 筛选 / 列内新建草稿 / 详情抽屉草稿都在这层；子组件全部是受控纯展示。
     * 动作成功用返回值替换本地任务，409 / 网络失败由 ViewModel 自动重拉并给提示。
     * v0.16.2：卡片整卡拖拽到其他列即改状态（原生 HTML5 DnD，板级持有 draggingId / dragOverColumn）。
     * v0.17.0（R-26）：页头派单条（running/limit + 暂停）、抽屉「交给 DSH」、5s 轮询（间隔可注入；
     * 页面隐藏时跳过——可见性判定留在 View 层，不塞进 ViewModel）。
     * 不写颜色值（样式在 view/theme.js 的 .vibe-board-* / .vibe-task-* 块）。
     */

    /** 页面是否隐藏（View 层的 DOM 读取；拿不到 document 时视为可见，探针不炸）。 */
    function tasksPageHidden() {
      return typeof document !== 'undefined' && document !== null && document.hidden === true
    }

    function TaskBoardPanel(props) {
      const projects = Array.isArray(props.projects) ? props.projects : []
      const openSession = typeof props.openSession === 'function' ? props.openSession : null
      const source = useTasks({ pollIntervalMs: props.pollIntervalMs, isHidden: tasksPageHidden })
      const [filters, setFilters] = useState({ search: '', projectPath: '', priority: '', includeCancelled: false })
      const [composerColumn, setComposerColumn] = useState('')
      const [composerDraft, setComposerDraft] = useState(emptyTaskDraft('backlog'))
      const [composerIssues, setComposerIssues] = useState([])
      const [drawerDraft, setDrawerDraft] = useState(emptyTaskDraft('backlog'))
      // v0.16.2 拖拽：拖拽中的任务 id + 当前悬停列（列高亮由列组件按 dragOver 渲染）。
      const [draggingId, setDraggingId] = useState('')
      const [dragOverColumn, setDragOverColumn] = useState('')
      const closeRef = useRef(null)

      const detail = source.detail
      const detailId = detail === null || detail === undefined ? '' : detail.id
      const found = detail === null || detail === undefined
        ? undefined
        : source.tasks.find((task) => task.id === detail.id)
      const drawerTask = detail === null || detail === undefined
        ? null
        : (found === undefined ? detail.task : found)
      const drawerOpen = drawerTask !== null && drawerTask !== undefined
      // v0.65.1：复核会话完成后 host 自动把任务转「已完成」；抽屉状态下拉跟任务库走，不停在旧值上。
      const drawerStatus = drawerTask === null || drawerTask === undefined ? '' : asString(drawerTask.statusGroup)
      useEffect(() => {
        if (drawerOpen !== true || drawerStatus === '') return
        setDrawerDraft((current) => (current.statusGroup === drawerStatus ? current : { ...current, statusGroup: drawerStatus }))
      }, [drawerOpen, drawerStatus])

      // 无障碍：抽屉打开后焦点落到「关闭」按钮（拿不到真实 DOM 时静默跳过，探针不炸）。
      useEffect(() => {
        if (!drawerOpen) return
        const node = closeRef.current
        if (node !== null && node !== undefined && typeof node.focus === 'function') node.focus()
      }, [drawerOpen, detailId])

      const visible = filterTasks(source.tasks, filters)
      const columns = groupByColumn(visible, { includeCancelled: filters.includeCancelled })
      const loading = source.phase === 'loading' && source.tasks.length === 0
      const readError = source.error === undefined ? null : source.error
      const retryable = readError !== null && source.tasks.length === 0

      const changeFilters = (patch) => {
        setFilters((current) => ({ ...current, ...patch }))
        source.clearNotice()
      }

      const startComposer = (columnId) => {
        setComposerColumn(columnId)
        setComposerDraft(emptyTaskDraft(columnId))
        setComposerIssues([])
      }
      const changeComposer = (field, value) => {
        setComposerDraft((current) => ({ ...current, [field]: value }))
      }
      const cancelComposer = () => {
        setComposerColumn('')
        setComposerIssues([])
      }
      const submitComposer = async () => {
        const issues = taskFormIssues(composerDraft)
        setComposerIssues(issues)
        if (issues.length > 0) return
        const task = await source.create(composerDraft)
        if (task !== null) {
          setComposerColumn('')
          setComposerDraft(emptyTaskDraft('backlog'))
          setComposerIssues([])
        }
      }

      const openTask = (task) => {
        setDrawerDraft(taskDraftOf(task))
        source.openTask(task)
      }
      const changeDrawerDraft = (field, value) => {
        setDrawerDraft((current) => ({ ...current, [field]: value }))
      }
      const moveTaskTo = async (task, statusGroup) => {
        const updated = await source.move(task, statusGroup)
        if (updated !== null && updated !== undefined && updated.id === detailId) {
          setDrawerDraft((current) => ({ ...current, statusGroup: updated.statusGroup }))
        }
      }
      const startDrag = (task) => {
        setDraggingId(task.id)
        setDragOverColumn('')
      }
      const endDrag = () => {
        setDraggingId('')
        setDragOverColumn('')
      }
      const dragOverColumnOf = (columnId) => setDragOverColumn(columnId)
      const dragLeaveColumnOf = (columnId) => {
        setDragOverColumn((current) => (current === columnId ? '' : current))
      }
      // 放置：只认拖拽中的任务；同列 / 已清空则不发请求。
      const dropOnColumn = async (columnId) => {
        const task = source.tasks.find((item) => item.id === draggingId)
        setDraggingId('')
        setDragOverColumn('')
        if (task === undefined || task === null || task.statusGroup === columnId) return
        await moveTaskTo(task, columnId)
      }
      const saveDrawer = async () => {
        if (!drawerOpen) return
        const updated = await source.update(drawerTask, drawerDraft)
        if (updated !== null && updated !== undefined) setDrawerDraft(taskDraftOf(updated))
      }
      const deleteDrawer = async () => {
        if (!drawerOpen) return
        await source.remove(drawerTask)
      }
      const restoreDrawer = async () => {
        if (!drawerOpen) return
        const restored = await source.restore(drawerTask)
        if (restored === true) setDrawerDraft(taskDraftOf(drawerTask))
      }
      // 派单：成功后任务已转「进行中」+ 追加 sessionIds，同步抽屉草稿的状态组。
      const handoffDrawer = async () => {
        if (!drawerOpen) return
        const result = await source.handoff(drawerTask)
        if (result !== null && result.task !== null && result.task !== undefined) {
          setDrawerDraft(taskDraftOf(result.task))
        }
      }

      const dispatch = source.dispatch
      const dispatchVisible = dispatch.enabled === true || dispatch.limit > 0
      const dispatchBar = dispatchVisible
        ? h('div', {
          className: 'vibe-dispatch-bar',
          'data-vibe-dispatch': '',
          'data-paused': dispatch.paused === true ? 'true' : 'false',
        },
        h('span', { className: 'vibe-dispatch-count', 'data-vibe-dispatch-count': '' },
          DISPATCH_TEXT.barTitle + ' ' + String(dispatch.running) + '/' + String(dispatch.limit)),
        dispatch.paused === true
          ? h('span', { className: 'vibe-dispatch-state' }, DISPATCH_TEXT.paused)
          : null,
        h('button', {
          type: 'button',
          className: 'vibe-dispatch-toggle',
          'data-vibe-dispatch-toggle': '',
          'aria-pressed': dispatch.paused === true ? 'true' : 'false',
          title: dispatch.paused === true ? '继续自动派单' : '暂停自动派单（已派出的会话仍会回流）',
          onClick: () => source.setPaused(dispatch.paused !== true),
        }, dispatch.paused === true ? DISPATCH_TEXT.resume : DISPATCH_TEXT.pause),
        )
        : null

      const header = h('div', { className: 'vibe-head' },
        h('div', { className: 'vibe-heading' },
          h('h2', { className: 'vibe-title' }, '任务'),
          h('p', { className: 'vibe-subtitle' },
            '看板：5 个状态列，卡片可直接拖拽 / 派单给 DSH；点卡片打开详情抽屉。数据只存在本机，不写项目文件。'),
        ),
        dispatchBar === null ? null : h('div', { className: 'vibe-actions' }, dispatchBar),
      )

      let content
      if (loading) {
        content = h('div', { className: 'vibe-loading', role: 'status', 'aria-live': 'polite' }, '正在读取任务…')
      } else if (retryable) {
        content = h('div', null,
          h(ErrorBox, { error: readError, title: '读不到任务清单', fallback: '读取任务清单失败。' }),
          h('div', { className: 'vibe-footer' },
            h('button', { type: 'button', className: buttonClass('primary'), onClick: source.reload }, '重试'),
          ),
        )
      } else {
        content = h(Fragment, null,
          source.warning === '' ? null : h(WarningBar, { warnings: [source.warning] }),
          source.actionError === null || source.actionError === undefined
            ? null
            : h(ErrorBox, { error: source.actionError, title: '操作失败', fallback: '任务操作失败；请重试。' }),
          source.notice === '' ? null : h(NoticeBar, null, source.notice),
          source.tasks.length === 0
            ? h('div', { className: 'vibe-task-empty', 'data-vibe-task-empty': '' },
              '还没有任务：在任意列点「+ 新建」创建第一条。')
            : null,
          visible.length === 0 && source.tasks.length > 0
            ? h('div', { className: 'vibe-task-board-hint', 'data-vibe-task-filtered': '' },
              '当前筛选条件没有匹配的任务；清空搜索或切换项目 / 优先级试试。')
            : null,
          h('div', { className: 'vibe-board', role: 'group', 'aria-label': '任务看板', 'data-vibe-board': String(columns.length) },
            columns.map((column) => h(TaskColumn, {
              key: column.id,
              column,
              composer: composerColumn === column.id,
              draft: composerDraft,
              issues: composerIssues,
              draggingId,
              dragOver: dragOverColumn === column.id,
              onAdd: startComposer,
              onDraftChange: changeComposer,
              onSubmit: submitComposer,
              onCancel: cancelComposer,
              onOpen: openTask,
              onTaskDragStart: startDrag,
              onTaskDragEnd: endDrag,
              onDragOver: dragOverColumnOf,
              onDragLeave: dragLeaveColumnOf,
              onDrop: dropOnColumn,
            })),
          ),
        )
      }

      return h('div', { className: 'vibe-root', 'data-vibe-studio-tasks': '' },
        h('div', { className: 'vibe-page' },
          header,
          h(TaskFilters, {
            filters,
            projects,
            refreshing: source.phase === 'refreshing',
            onChange: changeFilters,
            onRefresh: source.reload,
          }),
          h('div', { className: 'vibe-body' }, content),
        ),
        drawerOpen
          ? h(TaskDetail, {
            task: drawerTask,
            draft: drawerDraft,
            activity: detail === null || detail === undefined ? [] : detail.activity,
            loading: detail === null || detail === undefined ? false : detail.loading,
            error: detail === null || detail === undefined ? null : detail.error,
            projects,
            openSession,
            handoffSession: source.handoffSession,
            closeRef,
            onChange: changeDrawerDraft,
            onHandoff: handoffDrawer,
            onMove: moveTaskTo,
            onSave: saveDrawer,
            onDelete: deleteDrawer,
            onRestore: restoreDrawer,
            onMerge: (task) => source.merge(task),
            onPreflight: (task) => source.preflightMerge(task),
            onReclaim: (task) => source.reclaimWorktree(task),
            onReview: (task) => source.reviewConflict(task),
            onClose: source.closeTask,
          })
          : null,
      )
    }

    // ==== src/client/capabilities/tasks/view/task-detail-panel.js ====
    /**
     * dsh-vibe-studio — tasks 能力 View：任务详情弹层宿主（R-74 / 提案 0070；v0.62.0 加新建模式）
     *
     * 主页待办行点开 → 组合根挂进 `OverlayDialog`（`size: 'detail'`）→ 本组件：
     *  1. 用看板同一份 `useTasks`（写动作 / 409 自动重拉 / 派单会话都在那一处，不新增第三份写口径）；
     *  2. 挂载即 `openTask(seed)` 读单条：正文 / 标签 / 优先级 / 活动时间线都不在待办投影里；
     *  3. 详情到达后由 `taskDraftOf` 初始化草稿——只在「首次拿到这条任务」时同步一次，轮询不覆盖输入；
     *  4. 直接渲染现成的 `TaskDetail`（看板右侧抽屉同一组件），字段 / 校验 / 文案一份实现（INV-1）。
     *
     * v0.62.0（画布标注 a-6）：「＋ 新建任务」也走这个弹层——`mode: 'create'` 时**不读单条**，
     * 草稿从 `emptyTaskDraft` 起步，「创建任务」调同一个 `useTasks().create`（幂等 token / 错误提示照旧），
     * 成功后由组合根关弹层并重拉主页。主页待办块里的就地输入行（`WorkbenchComposer`）随之退役。
     * 新建是任务库里真实存在的一条，所以状态 / 优先级 / 标签 / 项目一次就能填完，不必先建后改。
     * R-85（提案 0081）：新建态多收一个可选 `seedProjectPath`——把项目卡拖进待办块时由组合根带上，
     * 草稿一开局就预选这个项目；空串时行为与原来完全一致（不新增第二个新建入口）。
     *
     * 与相邻文件的分工：本文件是**弹层宿主**（持有 hooks 与动作接线），
     * `task-detail.js` 是纯展示 + 受控字段，`task-board-panel.js` 是把同一个展示组件放进看板抽屉的那层。
     * 可见性判定复用看板那条 `tasksPageHidden`（同一份 DOM 读取，不写第二份）。
     */

    function TaskDetailPanel(props) {
      const creating = asString(props.mode) === 'create'
      const taskId = asString(props.taskId).trim()
      const projects = Array.isArray(props.projects) ? props.projects : []
      const openSession = typeof props.openSession === 'function' ? props.openSession : null
      // 新建态不轮询任务清单（没有任何东西要靠刷新看）；编辑态保持看板那套 5s 静默重拉。
      const source = useTasks({ pollIntervalMs: creating ? 0 : props.pollIntervalMs, isHidden: tasksPageHidden })
      // R-85（提案 0081）：把项目卡拖进待办块时，组合根带上 `seedProjectPath`——新建态的草稿一开局就把它
      // 填进「项目」，用户不用再在下拉里找一次。空串（点「＋ 新建任务」进来的）与原来完全一致。
      const seedProjectPath = asString(props.seedProjectPath).trim()
      const [draft, setDraft] = useState(() => {
        const base = emptyTaskDraft('backlog')
        return seedProjectPath === '' ? base : { ...base, projectPath: seedProjectPath }
      })
      const [loadedId, setLoadedId] = useState('')
      // 新建态的本地表单提示（标题必填）；host 判定失败（长度 / 枚举）走 source.actionError 的 ErrorBox。
      const [issue, setIssue] = useState('')
      // 已用「完整任务」初始化过草稿的 id：种子只是首帧占位，详情回来后要换掉（否则标签 / 优先级一直是空的）。
      const [fullSynced, setFullSynced] = useState('')
      // 用户动过字段吗？动过就不再回填（不能拿网络回来的值覆盖正在输入的草稿）。
      const dirtyRef = useRef(false)
      // v0.65.1：创建复核会话是异步动作，等 host 回来的这段时间按钮必须禁用（防连点建多个会话）。
      const [reviewBusy, setReviewBusy] = useState(false)
      const closeRef = useRef(null)

      // 从主页行带过来的种子（待办投影只有 id / revision / 状态组 / 标题）：先渲染，再读单条补齐。
      const seedRevision = typeof props.revision === 'number' && Number.isFinite(props.revision) ? props.revision : 0
      const seedStatus = asString(props.statusGroup) === '' ? 'backlog' : asString(props.statusGroup)
      const seedTitle = asString(props.title)
      const openTaskOf = source.openTask
      // 种子**先归一化**再交给 useTasks：`openTask` 会把它原样塞进 `detail.task` 当首帧数据，
      // 而待办投影只有 id / revision / 状态组 / 标题——未归一化的对象缺 labels 等字段，
      // 后面 `taskDraftOf` / 详情渲染就会炸（v0.58.1 的真实事故：宿主错误边界把整页变成空白）。
      // 注意：种子是**每次现做**的对象，不能进依赖数组（否则每帧新身份 → effect 反复触发 → 无限重渲染）。
      const seedTaskOf = () => normalizeTask({ id: taskId, title: seedTitle, statusGroup: seedStatus, revision: seedRevision })

      useEffect(() => {
        if (creating) return
        if (taskId === '') return
        const seed = seedTaskOf()
        if (seed === null) return
        openTaskOf(seed)
      }, [creating, taskId, seedTitle, seedStatus, seedRevision, openTaskOf])

      // 无障碍：打开后焦点落到「关闭」（与看板抽屉同口径；拿不到真实 DOM 时静默跳过，探针不炸）。
      useEffect(() => {
        const node = closeRef.current
        if (node !== null && node !== undefined && typeof node.focus === 'function') node.focus()
      }, [taskId])

      const detail = creating ? null : source.detail
      const detailId = detail === null || detail === undefined ? '' : asString(detail.id)
      // 与看板一致：先用列表里的最新任务（写动作返回后会被替换），拿不到再退回详情里的那条。
      const found = creating ? undefined : source.tasks.find((item) => item.id === taskId)
      const loaded = found !== undefined
        ? found
        : (detail === null || detail === undefined ? null : detail.task)
      const seedTask = creating ? null : seedTaskOf()
      const viewTask = loaded === null || loaded === undefined
        ? (seedTask === null ? { id: taskId } : seedTask)
        : loaded
      const detailLoading = detail === null || detail === undefined ? false : detail.loading === true
      const taskReady = loaded !== null && loaded !== undefined && detailId === taskId

      // v0.65.1：复核会话完成后 host 自动把任务转「已完成」；状态下拉跟着任务库走，不停在旧值上。
      const loadedStatus = loaded === null || loaded === undefined ? '' : asString(loaded.statusGroup)
      useEffect(() => {
        if (creating === true || loadedStatus === '') return
        setDraft((current) => (current.statusGroup === loadedStatus ? current : { ...current, statusGroup: loadedStatus }))
      }, [creating, loadedStatus])

      // 草稿同步分两步（v0.58.1）：
      //  ① 首帧先用手上这条（可能只是待办投影的四字段种子）把标题画出来；
      //  ② 详情回来（loading=false）且用户还没动过字段时，换成完整任务的值——
      //     否则慢网下打开一条任务会看到空的标签 / 优先级（种子没有这些字段）。
      // 保存 / 删除 / 恢复 / 派单之后由各自动作的返回值再同步。
      useEffect(() => {
        if (creating) return
        if (loaded === null || loaded === undefined || detailId !== taskId) return
        if (loadedId !== taskId) {
          setDraft(taskDraftOf(loaded))
          setLoadedId(taskId)
          return
        }
        if (fullSynced === taskId) return
        if (detailLoading === true) return
        if (dirtyRef.current === true) {
          setFullSynced(taskId)
          return
        }
        setDraft(taskDraftOf(loaded))
        setFullSynced(taskId)
      }, [creating, loaded, detailId, taskId, loadedId, fullSynced, detailLoading])

      const changeDraft = (field, value) => {
        dirtyRef.current = true
        if (issue !== '') setIssue('')
        setDraft((current) => ({ ...current, [field]: value }))
      }
      const save = async () => {
        if (!taskReady) return
        const updated = await source.update(viewTask, draft)
        if (updated !== null && updated !== undefined) setDraft(taskDraftOf(updated))
      }
      // 新建（a-6）：标题客户端先拦一次（空标题不发请求），其余规则仍由 host 判定（INV-1）。
      const create = async () => {
        if (asString(draft.title).trim() === '') {
          setIssue('先填标题。')
          return
        }
        setIssue('')
        const created = await source.create(draft)
        if (created === null || created === undefined) return
        if (typeof props.onCreated === 'function') props.onCreated(created)
      }
      const moveTo = async (task, statusGroup) => {
        if (!taskReady) return
        const updated = await source.move(viewTask, statusGroup)
        if (updated !== null && updated !== undefined) {
          setDraft((current) => ({ ...current, statusGroup: updated.statusGroup }))
        }
      }
      const remove = async () => {
        if (!taskReady) return
        await source.remove(viewTask)
      }
      const restore = async () => {
        if (!taskReady) return
        const done = await source.restore(viewTask)
        if (done === true) setDraft(taskDraftOf(viewTask))
      }
      const merge = async (task) => {
        const result = await source.merge(task)
        if (result !== null && result !== undefined && result.task !== null && result.task !== undefined) {
          setDraft(taskDraftOf(result.task))
        }
      }
      const preflight = async (task) => {
        await source.preflightMerge(task)
      }
      const reclaim = async (task) => {
        const result = await source.reclaimWorktree(task)
        if (result !== null && result !== undefined && result.task !== null && result.task !== undefined) {
          setDraft(taskDraftOf(result.task))
        }
      }
      const review = async (task) => {
        // v0.65.1：正在创建时忽略重复点击；host 侧同样按 reviewSessionId 幂等（双保险）。
        if (reviewBusy) return
        setReviewBusy(true)
        try {
          const result = await source.reviewConflict(task)
          if (result !== null && result !== undefined && result.task !== null && result.task !== undefined) {
            setDraft(taskDraftOf(result.task))
          }
        } finally {
          setReviewBusy(false)
        }
      }
      const handoff = async () => {
        if (!taskReady) return
        const result = await source.handoff(viewTask)
        if (result !== null && result !== undefined && result.task !== null && result.task !== undefined) {
          setDraft(taskDraftOf(result.task))
        }
      }

      if (creating) {
        // 新建态：任务还不存在，所以不给删除 / 恢复 / 派单 / 会话 / 活动时间线；字段与校验仍是同一份 TaskDetail。
        const blank = normalizeTask({ id: 'new', statusGroup: draft.statusGroup })
        return h('div', { className: 'vibe-root', 'data-vibe-task-detail-panel': 'new' },
          source.actionError === null || source.actionError === undefined
            ? null
            : h(ErrorBox, { error: source.actionError, title: '新建任务失败', fallback: '新建任务失败；请重试。' }),
          issue === ''
            ? null
            : h('p', { className: 'vibe-field-hint', role: 'alert', 'data-vibe-task-issue': '' }, issue),
          h(TaskDetail, {
            task: blank === null ? { id: 'new' } : blank,
            draft,
            // 弹层卡片本身已是 role="dialog"：里面这层退成带名字的 form 地标，不嵌套两层对话框。
            role: 'form',
            mode: 'create',
            seedProjectPath,
            activity: [],
            loading: false,
            error: null,
            projects,
            openSession,
            handoffSession: null,
            closeRef,
            onChange: changeDraft,
            onHandoff: handoff,
            onMove: moveTo,
            onSave: create,
            onDelete: remove,
            onRestore: restore,
            onClose: props.onClose,
          }),
        )
      }

      if (taskId === '') {
        return h('div', { className: 'vibe-root', 'data-vibe-task-detail-panel': '' },
          h('p', { className: 'vibe-field-hint' }, '没拿到这条待办的 id；关掉弹层后重试。'),
        )
      }

      return h('div', { className: 'vibe-root', 'data-vibe-task-detail-panel': taskId },
        source.actionError === null || source.actionError === undefined
          ? null
          : h(ErrorBox, { error: source.actionError, title: '操作失败', fallback: '任务操作失败；请重试。' }),
        source.notice === '' ? null : h(NoticeBar, null, source.notice),
        h(TaskDetail, {
          task: viewTask,
          draft,
          // 弹层卡片本身已是 role="dialog"：里面这层退成带名字的 form 地标，不嵌套两层对话框。
          role: 'form',
          activity: detail === null || detail === undefined ? [] : detail.activity,
          loading: detail === null || detail === undefined ? false : detail.loading,
          error: detail === null || detail === undefined ? null : detail.error,
          projects,
          openSession,
          handoffSession: source.handoffSession,
          reviewBusy,
          closeRef,
          onChange: changeDraft,
          onHandoff: handoff,
          onMove: moveTo,
          onSave: save,
          onDelete: remove,
          onRestore: restore,
          onMerge: merge,
          onPreflight: preflight,
          onReclaim: reclaim,
          onReview: review,
          onClose: props.onClose,
        }),
      )
    }

    // ==== src/client/capabilities/remote/constants.js ====
    /**
     * dsh-vibe-studio — remote 能力（client）：常量、路径与文案
     *
     * R-25（提案 0083）：桌面「手机访问」弹层——开关 / 局域网地址 / 配对码 / 设备列表 / 撤销。
     * 不占左栏座位，也不注册页面：从工作台页头点开一个弹层（D38 功能级工具的落法）。
     * 校验与状态判定都在 host（INV-1）；这里只放路径与呈现文案。
     */

    /** 弹层 kind（组合根 `StudioPanel` 的状态机用它分派；与 tasks 的 OVERLAY_* 同一口径）。 */
    const OVERLAY_REMOTE = 'remote'

    /** 相对插件路由基址的 canonical 路径（与 host remote operation 一一对应）。 */
    const REMOTE_PATHS = {
      status: '/remote',
      enable: '/remote/operations/enable',
      pairing: '/remote/operations/pairing',
      cancelPairing: '/remote/operations/pairing/cancel',
      revoke: '/remote/operations/revoke',
    }

    /** 弹层文案（视图不写第二份）。 */
    const REMOTE_TEXT = {
      title: '手机访问',
      subtitle: '在同一个局域网里用 iPhone / iPad 只读查看工作台；不改 DSH 的绑定，也没有任何写入口。',
      switchOn: '已开启',
      switchOff: '已关闭',
      enable: '开启',
      disable: '关闭',
      enableHint: '开启后本机多监听一个局域网端口（默认 47800）；关闭即释放。',
      addressTitle: '在 App 里填这个地址',
      addressFallback: '没有找到局域网地址：确认本机已连 Wi-Fi / 有线网络。',
      noAddressHint: '只能在同一局域网访问；跨网段 / 公网不可用。',
      pairingTitle: '配对码',
      pairingIdle: '点「生成配对码」得到 6 位数字；120 秒内有效、最多试 5 次、用一次就作废。',
      pairingActive: '在 App 里输入这个码（只配对一次）：',
      pairingRemaining: '剩余 ',
      pairingExpired: '配对码已失效：重新生成。',
      pairingCancel: '取消配对码',
      pairingBusy: '正在生成…',
      devicesTitle: '已配对设备',
      devicesEmpty: '还没有设备。配对成功后这里会出现它，随时可以撤销。',
      deviceRevoked: '已撤销',
      revoke: '撤销',
      revokeConfirm: '撤销后这台设备立刻失效，需要重新配对。',
      revokeAll: '全部撤销',
      lastSeen: '最近在线',
      neverSeen: '还没连过',
      errorTitle: '网关没在监听',
      readOnly: '只读：App 里看不到任何写按钮，服务端也只放行白名单 GET。',
      refresh: '刷新',
    }

    /** 远程网关错误码 → 用户提示（R-54：词表随能力走，kernel 只留通用兜底）。 */
    const REMOTE_ERROR_HINTS = {
      REMOTE_DISABLED: '先打开「手机访问」开关，再生成配对码。',
      REMOTE_UNAUTHORIZED: '这台设备的令牌无效或已被撤销：在 App 里删掉网关后重新配对。',
      REMOTE_FORBIDDEN: '来源不在局域网内：确认手机与电脑连的是同一个 Wi-Fi。',
      REMOTE_PATH_NOT_ALLOWED: '远程只提供只读接口；写操作请在桌面完成。',
      REMOTE_PAIR_INVALID: '配对码不对：核对桌面上的 6 位数字后重试。',
      REMOTE_PAIR_EXPIRED: '配对码过期或已用过：回桌面点「生成配对码」。',
      REMOTE_PAIR_ATTEMPTS: '尝试次数用尽：回桌面重新生成配对码。',
      REMOTE_RATE_LIMITED: '请求太频繁：等一分钟再试。',
      REMOTE_UPSTREAM_UNAVAILABLE: '网关连不上本机 DSH：确认 GUI 正在运行（或端口还没就绪，稍后再试）。',
      REMOTE_UPSTREAM_TIMEOUT: '本机 DSH 响应超时：稍后重试。',
      REMOTE_DEVICE_UNKNOWN: '设备不存在：列表已刷新，请重选。',
      REMOTE_PORT_BUSY: '端口被占用：换一个端口，或关掉占用它的程序。',
      REMOTE_STORE_UNAVAILABLE: '数据目录不可写：检查 DSH 主目录权限。',
    }
    registerErrorHints('remote', REMOTE_ERROR_HINTS)

    // ==== src/client/capabilities/remote/model/remote-api.js ====
    /**
     * dsh-vibe-studio — remote 能力 Model：HTTP 适配与读面归一化（R-25 / 提案 0083）
     *
     * 只经 kernel `requestEnvelope` 访问 canonical 路径（INV-2）；不碰 React / DOM。
     * 归一化只做「坏字段回落」，不重算 host 的判定（开关 / 监听 / 设备状态都是 host 事实，INV-1）。
     */

    function asNumber(value, fallback = 0) {
      return typeof value === 'number' && Number.isFinite(value) ? value : fallback
    }

    /** 地址条目归一：只留「像 IPv4」的字符串，label 可空。 */
    function normalizeAddress(raw) {
      const record = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
      const address = asString(record.address).trim()
      if (address === '') return null
      return { address, label: asString(record.label).trim() }
    }

    /** 设备条目归一：id 缺失即丢（没有 id 就没法撤销）。 */
    function normalizeDevice(raw) {
      const record = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
      const id = asString(record.id).trim()
      if (id === '') return null
      return {
        id,
        name: asString(record.name).trim() === '' ? '未命名设备' : asString(record.name).trim(),
        platform: asString(record.platform).trim(),
        createdAt: asString(record.createdAt),
        lastSeenAt: asString(record.lastSeenAt),
        revoked: record.revoked === true,
        revokedAt: asString(record.revokedAt),
      }
    }

    /** 配对码状态归一：缺 expiresAt 视为没有活动码。 */
    function normalizePairing(raw) {
      const record = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
      const expiresAt = asString(record.expiresAt)
      const active = record.active === true && expiresAt !== ''
      return {
        active,
        expiresAt,
        remainingMs: Math.max(0, asNumber(record.remainingMs)),
        attemptsLeft: Math.max(0, asNumber(record.attemptsLeft)),
      }
    }

    /**
     * 状态读面归一（GET /remote）。
     * @returns {{
     *   protocol: number, enabled: boolean, port: number, defaultPort: number,
     *   listening: boolean, listeningPort: number,
     *   addresses: Array<{ address: string, label: string }>,
     *   pairing: { active: boolean, expiresAt: string, remainingMs: number, attemptsLeft: number },
     *   devices: Array<Record<string, any>>,
     *   error: string, stateError: string, devicesError: string,
     * }}
     */
    function normalizeRemoteStatus(raw) {
      const record = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
      const devices = Array.isArray(record.devices) ? record.devices.map(normalizeDevice).filter((item) => item !== null) : []
      const addresses = Array.isArray(record.addresses) ? record.addresses.map(normalizeAddress).filter((item) => item !== null) : []
      return {
        protocol: asNumber(record.protocol, 1),
        enabled: record.enabled === true,
        port: asNumber(record.port, 47800),
        defaultPort: asNumber(record.defaultPort, 47800),
        listening: record.listening === true,
        listeningPort: asNumber(record.listeningPort),
        addresses,
        pairing: normalizePairing(record.pairing),
        devices,
        error: asString(record.error),
        stateError: asString(record.stateError),
        devicesError: asString(record.devicesError),
      }
    }

    /** App 里要填的地址：优先第一条局域网地址 + 真实监听端口；没有地址返回空串。 */
    function remoteUrlOf(status) {
      const record = status !== null && typeof status === 'object' ? status : {}
      const addresses = Array.isArray(record.addresses) ? record.addresses : []
      const address = addresses.length === 0 ? '' : asString(addresses[0].address)
      if (address === '') return ''
      const port = asNumber(record.listeningPort) > 0 ? asNumber(record.listeningPort) : asNumber(record.port, 47800)
      return 'http://' + address + ':' + String(port)
    }

    /** 倒计时文案（m:ss）；过期或没有 expiresAt 返回空串。 */
    function pairingCountdownOf(expiresAt, nowMs) {
      const deadline = Date.parse(asString(expiresAt))
      if (!Number.isFinite(deadline)) return ''
      const remain = deadline - (typeof nowMs === 'number' ? nowMs : Date.now())
      if (remain <= 0) return ''
      const totalSeconds = Math.floor(remain / 1000)
      const minutes = Math.floor(totalSeconds / 60)
      const seconds = totalSeconds % 60
      return String(minutes) + ':' + String(seconds).padStart(2, '0')
    }

    /** 读状态（只读）。 */
    async function fetchRemoteStatus(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const value = await requestEnvelope(REMOTE_PATHS.status, {
        method: 'GET',
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '读取手机访问状态失败。',
      })
      return normalizeRemoteStatus(value)
    }

    /** 开 / 关网关（写：用户点击才发，INV-5）。 */
    async function setRemoteEnabled(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const body = { enabled: settings.enabled === true }
      if (typeof settings.port === 'number') body.port = settings.port
      const value = await requestEnvelope(REMOTE_PATHS.enable, {
        method: 'POST',
        body,
        fetchImpl: settings.fetchImpl,
        failureMessage: settings.enabled === true ? '开启手机访问失败。' : '关闭手机访问失败。',
      })
      const record = value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
      return {
        enabled: record.enabled === true,
        listening: record.listening === true,
        port: asNumber(record.port, 47800),
        error: asString(record.error),
        status: normalizeRemoteStatus(record.state),
      }
    }

    /** 生成配对码（写：用户点击）。 */
    async function startRemotePairing(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const value = await requestEnvelope(REMOTE_PATHS.pairing, {
        method: 'POST',
        body: {},
        fetchImpl: settings.fetchImpl,
        failureMessage: '生成配对码失败。',
      })
      const record = value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
      return { code: asString(record.code), expiresAt: asString(record.expiresAt), ttlMs: asNumber(record.ttlMs) }
    }

    /** 取消配对码（写：用户点击）。 */
    async function cancelRemotePairing(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const value = await requestEnvelope(REMOTE_PATHS.cancelPairing, {
        method: 'POST',
        body: {},
        fetchImpl: settings.fetchImpl,
        failureMessage: '取消配对码失败。',
      })
      const record = value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
      return { cancelled: record.cancelled === true, pairing: normalizePairing(record.pairing) }
    }

    /** 撤销设备（单台 deviceId / 全部 all: true）。 */
    async function revokeRemoteDevice(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const body = settings.all === true ? { all: true } : { deviceId: asString(settings.deviceId).trim() }
      const value = await requestEnvelope(REMOTE_PATHS.revoke, {
        method: 'POST',
        body,
        fetchImpl: settings.fetchImpl,
        failureMessage: '撤销设备失败。',
      })
      const record = value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
      return {
        revoked: asNumber(record.revoked),
        all: record.all === true,
        devices: Array.isArray(record.devices) ? record.devices.map(normalizeDevice).filter((item) => item !== null) : [],
      }
    }

    // ==== src/client/capabilities/remote/viewmodel/use-remote.js ====
    /**
     * dsh-vibe-studio — remote 能力 ViewModel：手机访问弹层状态与动作（R-25 / 提案 0083）
     *
     * 只经 Model 发请求（remote-api），不直接 fetch、不碰 DOM（structure.md §3）。
     * 数据流：
     *  - 弹层挂载时读一次状态（只读）；动作成功后用回包替换本地状态，不整页重拉；
     *  - 配对码倒计时由 1s tick 驱动，过期后自动隐藏（host 的 TTL 才是判定方，这里只做展示）；
     *  - 所有写动作（开关 / 生成码 / 撤销）都来自用户点击（INV-5）。
     */

    function useRemote(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const fetchImpl = settings.fetchImpl
      const [state, setState] = useState({
        phase: 'loading',
        status: null,
        error: null,
        actionError: null,
        notice: '',
        busy: '',
        code: '',
        codeExpiresAt: '',
        tick: Date.now(),
      })

      const load = useCallback(async () => {
        setState((current) => ({ ...current, phase: current.status === null ? 'loading' : 'refreshing', error: null }))
        try {
          const status = await fetchRemoteStatus({ fetchImpl })
          setState((current) => ({ ...current, phase: 'ready', status, error: null }))
          return status
        } catch (error) {
          setState((current) => ({ ...current, phase: 'ready', error, status: current.status }))
          return null
        }
      }, [fetchImpl])

      useEffect(() => {
        void load()
      }, [load])

      // 配对码倒计时：只在有码时起 1s tick（弹层关掉就随组件卸载清理）。
      const pairingActive = state.status !== null
        && state.status.pairing !== undefined
        && (state.status.pairing.active === true || state.code !== '')
      useEffect(() => {
        if (pairingActive !== true) return undefined
        const timer = setInterval(() => {
          setState((current) => ({ ...current, tick: Date.now() }))
        }, 1000)
        return () => clearInterval(timer)
      }, [pairingActive])

      /** 开关：写状态 + 起停监听都由 host 做；失败回滚成可读提示。 */
      const toggle = useCallback(async (nextEnabled) => {
        setState((current) => ({ ...current, busy: 'toggle', actionError: null, notice: '' }))
        try {
          const result = await setRemoteEnabled({ enabled: nextEnabled === true, fetchImpl })
          setState((current) => ({
            ...current,
            busy: '',
            status: result.status,
            notice: result.enabled === true
              ? (result.listening === true ? '已开启手机访问。' : '开关已保存，但网关没有在监听：' + (result.error === '' ? '检查端口后重试。' : result.error))
              : '已关闭手机访问：局域网端口已释放。',
          }))
          return result
        } catch (error) {
          setState((current) => ({ ...current, busy: '', actionError: error }))
          return null
        }
      }, [fetchImpl])

      const generate = useCallback(async () => {
        setState((current) => ({ ...current, busy: 'pairing', actionError: null, notice: '' }))
        try {
          const result = await startRemotePairing({ fetchImpl })
          setState((current) => ({
            ...current,
            busy: '',
            code: result.code,
            codeExpiresAt: result.expiresAt,
            notice: '',
            status: current.status === null
              ? current.status
              : {
                ...current.status,
                pairing: { active: true, expiresAt: result.expiresAt, remainingMs: result.ttlMs, attemptsLeft: 5 },
              },
          }))
          return result
        } catch (error) {
          setState((current) => ({ ...current, busy: '', actionError: error }))
          return null
        }
      }, [fetchImpl])

      const cancelPairing = useCallback(async () => {
        setState((current) => ({ ...current, busy: 'pairing', actionError: null }))
        try {
          await cancelRemotePairing({ fetchImpl })
          setState((current) => ({
            ...current,
            busy: '',
            code: '',
            codeExpiresAt: '',
            notice: '已作废当前的配对码。',
            status: current.status === null
              ? current.status
              : { ...current.status, pairing: { active: false, expiresAt: '', remainingMs: 0, attemptsLeft: 5 } },
          }))
          return true
        } catch (error) {
          setState((current) => ({ ...current, busy: '', actionError: error }))
          return false
        }
      }, [fetchImpl])

      const revoke = useCallback(async (input) => {
        const record = input !== null && typeof input === 'object' ? input : {}
        setState((current) => ({ ...current, busy: 'revoke', actionError: null, notice: '' }))
        try {
          const result = await revokeRemoteDevice({
            deviceId: record.deviceId,
            all: record.all === true,
            fetchImpl,
          })
          setState((current) => ({
            ...current,
            busy: '',
            notice: result.all === true
              ? '已撤销全部设备：它们需要重新配对。'
              : '已撤销这台设备：它的令牌立刻失效。',
            status: current.status === null ? current.status : { ...current.status, devices: result.devices },
          }))
          return result
        } catch (error) {
          setState((current) => ({ ...current, busy: '', actionError: error }))
          return null
        }
      }, [fetchImpl])

      const status = state.status
      const expiresAt = state.codeExpiresAt !== '' ? state.codeExpiresAt : (status === null ? '' : status.pairing.expiresAt)
      const countdown = pairingCountdownOf(expiresAt, state.tick)
      return {
        state,
        status,
        url: status === null ? '' : remoteUrlOf(status),
        code: state.code,
        countdown,
        pairingActive: status !== null && (status.pairing.active === true || state.code !== ''),
        reload: load,
        toggle,
        generate,
        cancelPairing,
        revoke,
      }
    }

    // ==== src/client/capabilities/remote/view/theme.js ====
    /**
     * dsh-vibe-studio — remote 能力 View：手机访问弹层样式块
     *
     * 经 kernel registerStyleBlock('remote', CSS) 追加进插件唯一的样式标签；
     * 基础骨架 / 按钮 / 提示条在 kernel/theme.js，本文件只放手机访问专属类。
     * 颜色 / 圆角 / 字体消费宿主 `--dsw-*` / `--dsh-*` 令牌并带 fallback（INV-4 / D22）。
     */

    const REMOTE_STYLES = `
    /* ---------- 手机访问弹层（R-25 / 提案 0083） ---------- */
    .vibe-remote {
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding: 4px 2px 8px;
    }
    .vibe-remote-sub {
      margin: 0;
      color: var(--dsw-alias-label-secondary, #b9bcc2);
      font-size: 12px;
      line-height: 18px;
    }
    .vibe-remote-section {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 12px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      border-radius: var(--dsw-radius-lg, 16px);
      background: var(--dsw-alias-bg-layer-1, #232324);
    }
    .vibe-remote-title {
      margin: 0;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-size: 13px;
      font-weight: 500;
      line-height: 20px;
    }
    .vibe-remote-row {
      display: flex;
      align-items: flex-start;
      gap: 10px;
    }
    .vibe-remote-row-main {
      display: flex;
      flex: 1 1 auto;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }
    .vibe-remote-label {
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-size: 13px;
      font-weight: 500;
      line-height: 20px;
    }
    .vibe-remote-hint {
      margin: 0;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      line-height: 16px;
    }
    .vibe-remote-url {
      display: block;
      padding: 8px 10px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      border-radius: var(--dsw-radius-md, 10px);
      background: var(--dsw-alias-bg-layer-2, #1b1b1c);
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
      font-size: 13px;
      line-height: 18px;
      overflow-wrap: anywhere;
      user-select: all;
    }
    .vibe-remote-code {
      display: flex;
      align-items: baseline;
      gap: 10px;
    }
    .vibe-remote-code-value {
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
      font-size: 28px;
      font-weight: 600;
      letter-spacing: 0.18em;
      line-height: 36px;
      user-select: all;
    }
    .vibe-remote-code-remaining {
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 12px;
      line-height: 18px;
    }
    .vibe-remote-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .vibe-remote-device {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 8px 0;
      border-top: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
    }
    .vibe-remote-device:first-of-type {
      border-top: 0;
      padding-top: 0;
    }
    .vibe-remote-device-main {
      display: flex;
      flex: 1 1 auto;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }
    .vibe-remote-device-name {
      display: flex;
      align-items: center;
      gap: 6px;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-size: 12px;
      font-weight: 500;
      line-height: 18px;
      overflow-wrap: anywhere;
    }
    .vibe-remote-device[data-revoked="true"] .vibe-remote-device-name {
      color: var(--dsw-alias-label-caption, #81858c);
      text-decoration: line-through;
    }
    .vibe-remote-device-meta {
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      line-height: 16px;
      overflow-wrap: anywhere;
    }
    .vibe-remote-foot {
      margin: 0;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      line-height: 16px;
    }
    `
    registerStyleBlock('remote', REMOTE_STYLES)

    // ==== src/client/capabilities/remote/view/remote-panel.js ====
    /**
     * dsh-vibe-studio — remote 能力 View：手机访问弹层（R-25 / 提案 0083）
     *
     * 只读呈现 + 三类写动作（开关 / 生成配对码 / 撤销设备），全部来自用户点击（INV-5）。
     * 不发请求、不做校验：动作与状态都在 ViewModel（useRemote），文案在 constants。
     */

    /** ISO 时间 → 本地短时间（只做展示；解析失败给空串）。 */
    function remoteTimeOf(iso) {
      const stamp = Date.parse(asString(iso))
      if (!Number.isFinite(stamp)) return ''
      const date = new Date(stamp)
      const pad = (value) => String(value).padStart(2, '0')
      return String(date.getMonth() + 1) + '-' + pad(date.getDate()) + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes())
    }

    /** 一台已配对设备：名称 / 平台 / 时间 / 撤销按钮。 */
    function RemoteDeviceRow(props) {
      const device = props.device
      const remote = props.remote
      const busy = remote.state.busy !== ''
      const created = remoteTimeOf(device.createdAt)
      const seen = device.lastSeenAt === '' ? REMOTE_TEXT.neverSeen : REMOTE_TEXT.lastSeen + ' ' + remoteTimeOf(device.lastSeenAt)
      const meta = [device.platform, created === '' ? '' : '配对于 ' + created, seen].filter((item) => item !== '').join(' · ')
      return h('div', {
        className: 'vibe-remote-device',
        'data-vibe-remote-device': device.id,
        'data-revoked': device.revoked === true ? 'true' : 'false',
      },
      h('div', { className: 'vibe-remote-device-main' },
        h('span', { className: 'vibe-remote-device-name' },
          device.name,
          device.revoked === true ? h(Badge, { tone: 'muted' }, REMOTE_TEXT.deviceRevoked) : null,
        ),
        h('span', { className: 'vibe-remote-device-meta' }, meta),
      ),
      device.revoked === true
        ? null
        : h('button', {
          type: 'button',
          className: buttonClass('secondary'),
          disabled: busy,
          title: REMOTE_TEXT.revokeConfirm,
          onClick: () => void remote.revoke({ deviceId: device.id }),
        }, REMOTE_TEXT.revoke),
      )
    }

    /** 弹层主体：开关 / 地址 / 配对码 / 设备列表 / 只读说明。 */
    function RemotePanel(props) {
      const remote = props.remote
      const state = remote.state
      const status = remote.status
      const busy = state.busy !== ''
      const loading = state.phase === 'loading'
      const enabled = status !== null && status.enabled === true
      const listening = status !== null && status.listening === true
      const devices = status === null ? [] : status.devices
      const liveDevices = devices.filter((device) => device.revoked !== true)
      const warnings = []
      if (status !== null && status.error !== '') warnings.push(status.error)
      if (status !== null && status.stateError !== '') warnings.push(status.stateError)
      if (status !== null && status.devicesError !== '') warnings.push(status.devicesError)

      return h('div', { className: 'vibe-remote', 'data-vibe-remote': '' },
        h('p', { className: 'vibe-remote-sub' }, REMOTE_TEXT.subtitle),
        state.error === null ? null : h(ErrorBox, {
          title: '读取手机访问状态失败',
          error: state.error,
          fallback: '读取手机访问状态失败。',
        }),
        state.actionError === null ? null : h(ErrorBox, {
          title: '操作失败',
          error: state.actionError,
          fallback: '操作失败；请重试。',
        }),
        state.notice === '' ? null : h(NoticeBar, { tone: 'ok' }, state.notice),

        h('section', { className: 'vibe-remote-section', 'data-vibe-remote-switch': '' },
          h('div', { className: 'vibe-remote-row' },
            h('div', { className: 'vibe-remote-row-main' },
              h('span', { className: 'vibe-remote-label' }, enabled ? REMOTE_TEXT.switchOn : REMOTE_TEXT.switchOff),
              h('span', { className: 'vibe-remote-hint' }, REMOTE_TEXT.enableHint),
            ),
            h('button', {
              type: 'button',
              className: buttonClass(enabled ? 'secondary' : 'primary'),
              'data-vibe-remote-toggle': enabled ? 'on' : 'off',
              disabled: busy || loading,
              onClick: () => void remote.toggle(enabled !== true),
            }, busy && state.busy === 'toggle'
              ? '保存中…'
              : (enabled ? REMOTE_TEXT.disable : REMOTE_TEXT.enable)),
          ),
          h(WarningBar, { warnings }),
        ),

        h('section', { className: 'vibe-remote-section', 'data-vibe-remote-address': '' },
          h('h3', { className: 'vibe-remote-title' }, REMOTE_TEXT.addressTitle),
          remote.url === ''
            ? h('p', { className: 'vibe-remote-hint' }, REMOTE_TEXT.addressFallback)
            : h('code', { className: 'vibe-remote-url', 'data-vibe-remote-url': '' }, remote.url),
          h('p', { className: 'vibe-remote-hint' }, REMOTE_TEXT.noAddressHint),
        ),

        h('section', { className: 'vibe-remote-section', 'data-vibe-remote-pairing': '' },
          h('h3', { className: 'vibe-remote-title' }, REMOTE_TEXT.pairingTitle),
          remote.code !== ''
            ? h('div', { className: 'vibe-remote-code' },
              h('code', { className: 'vibe-remote-code-value', 'data-vibe-remote-code': '' }, remote.code),
              h('span', { className: 'vibe-remote-code-remaining' },
                remote.countdown === ''
                  ? REMOTE_TEXT.pairingExpired
                  : REMOTE_TEXT.pairingRemaining + remote.countdown),
            )
            : h('p', { className: 'vibe-remote-hint' },
              remote.pairingActive && remote.countdown !== ''
                ? '已有一个配对码（生成新的会作废它）：' + REMOTE_TEXT.pairingRemaining + remote.countdown
                : REMOTE_TEXT.pairingIdle),
          h('div', { className: 'vibe-remote-actions' },
            h('button', {
              type: 'button',
              className: buttonClass('primary'),
              'data-vibe-remote-generate': '',
              disabled: busy || loading || enabled !== true || listening !== true,
              title: enabled === true ? '' : '先开启手机访问',
              onClick: () => void remote.generate(),
            }, state.busy === 'pairing' ? REMOTE_TEXT.pairingBusy : '生成配对码'),
            remote.pairingActive
              ? h('button', {
                type: 'button',
                className: buttonClass('secondary'),
                disabled: busy,
                onClick: () => void remote.cancelPairing(),
              }, REMOTE_TEXT.pairingCancel)
              : null,
          ),
        ),

        h('section', { className: 'vibe-remote-section', 'data-vibe-remote-devices': '' },
          h('div', { className: 'vibe-remote-row' },
            h('div', { className: 'vibe-remote-row-main' },
              h('h3', { className: 'vibe-remote-title' }, REMOTE_TEXT.devicesTitle),
              h('span', { className: 'vibe-remote-hint' }, String(liveDevices.length) + ' 台在用的设备'),
            ),
            liveDevices.length > 1
              ? h('button', {
                type: 'button',
                className: buttonClass('secondary'),
                disabled: busy,
                onClick: () => void remote.revoke({ all: true }),
              }, REMOTE_TEXT.revokeAll)
              : null,
          ),
          devices.length === 0
            ? h('p', { className: 'vibe-remote-hint' }, REMOTE_TEXT.devicesEmpty)
            : h('div', null, devices.map((device) => h(RemoteDeviceRow, { key: device.id, device, remote }))),
        ),

        h('p', { className: 'vibe-remote-foot' }, REMOTE_TEXT.readOnly),
      )
    }

    /** 弹层宿主：自己拿 ViewModel（弹层开关在组合根，数据在这里，避免把钩子提到组合根顶部）。 */
    function RemoteOverlay() {
      const remote = useRemote({})
      return h(RemotePanel, { remote })
    }

    // ==== src/client/capabilities/sketches/constants.js ====
    /**
     * dsh-vibe-studio — sketches 能力：常量（client，R-59 / 提案 0055；R-60 / 提案 0056 起进右栏 tab）
     *
     * 只放「页面 / 路由 / 存储约定 / 组件库 / 座位身份」这类取值；规范判定与树投影在
     * model/ui-html.js（唯一实现源），HTTP 在 model/ui-api.js，行级差异在 model/text-diff.js。
     * v0.45.0（R-60）起本能力**不再占左栏座位**：界面以宿主右栏 tab 承载（`sidebar.right.pane.tab`，
     * keyed/session、risk=none，纯增量注册），与当前会话同屏；项目跟随会话的**实际工作目录**（工作树派单 = 工作树检出，R-85）。
     */

    /** 能力 id（与 host 能力 id / 路由前缀同名）。client 侧不再注册能力描述符（不占座位），路由仍按它拼。 */
    const SKETCHES_CAPABILITY_ID = 'sketches'

    /**
     * 右栏 tab 类型身份（R-60 / 提案 0056 §4.1）。
     * 两阶段注册：`sidebarRightTabs.register({ id, kind })` 声明类型，body / title 座位以 **id** 为 key；
     * 打开时按 **kind** 调 `openTab`。两处必须同值（漂移 = 开卡空白）。
     */
    const UI_CANVAS_TAB_ID = 'dsh-vibe-studio-ui'

    /** 打开时用的 kind（`ctx.sidebarRight.openTab('vibe-ui')` / `openTabFromTarget('vibe-ui', target)`）。 */
    const UI_CANVAS_TAB_KIND = 'vibe-ui'

    /** 宿主座位名：右栏 tab body（keyed/session，key = 类型 id）。 */
    const UI_CANVAS_TAB_SLOT = 'sidebar.right.pane.tab'

    /** 宿主座位名：会话头部动作条（list/session）——一键打开画布。 */
    const UI_SESSION_ACTION_SLOT = 'conversation.session.header.actions'

    /** 会话头部按钮的注册 id。 */
    const UI_SESSION_ACTION_ID = 'ui-canvas'

    /** canonical 路由（相对 <base>/sketches）：读面两条 + 写面三条（旁注 / 尺寸 / 删除页面）。 */
    const UI_API_SUFFIX = {
      list: '',
      item: '/item',
      saveAnnotations: '/operations/annotations/save',
      saveSize: '/operations/pages/size',
      deletePage: '/operations/pages/delete',
    }

    /** 项目内存储目录（相对项目根；与 host model 同一约定，INV-5 收窄例外）。 */
    const UI_STORE_DIR = '.vibe-studio/sketch'

    /** 项目级目录清单（R-92：AI / 用户写，插件只读；与 host `INDEX_FILE` 同名同格式）。 */
    const UI_INDEX_FILE = 'index.json'
    const UI_INDEX_FORMAT = 'ui-html-index/v1'

    /** 上限（与 host 护栏同口径；client 侧只用于提前提示，最终以 host 判定为准）。 */
    const UI_LIMITS = {
      htmlBytes: 512 * 1024,
      pages: 50,
      annotations: 500,
      prompt: 2000,
      notesBytes: 64 * 1024,
      sizeBytes: 4 * 1024,
      noteBlocks: 50,
      noteHeading: 120,
      noteBody: 8000,
      noteSummary: 300,
    }

    /** 标注输入的检索触发符（R-77 / v0.64.0；v0.66.0 / R-79 起共享实现在 kernel）。
     *  这里只留能力内别名：`/` 检索本项目技能，`@` 检索同级其他页面。 */
    const UI_MENTION_TRIGGER_SKILL = MENTION_SYMBOLS.skill
    const UI_MENTION_TRIGGER_PAGE = MENTION_SYMBOLS.page

    /** 检索下拉最多列出的候选数（与 kernel 同一份上限）。 */
    const UI_MENTION_LIMIT = MENTION_LIMIT

    /**
     * 双运行时（R-98 / 提案 0097）：同一份页面 HTML，两种执行口径。
     *
     *  - 标注（annotate）= 现状：同源 iframe、剥离 <script>、CSP 禁脚本 → 父页面能遍历 contentDocument
     *    出元素树、点选高亮、挂旁注；
     *  - 演示（demo）= 真实交互：opaque iframe（不给 allow-same-origin）+ 允许内联脚本，CSP 仍禁联网 /
     *    表单 / frame → 页面脚本真执行，但父页面读不到页面 DOM（所以元素树与标注在这一态不可用）。
     *
     * 两值必须与实现同源（model/ui-html.js 的 uiRuntimeOf 只认这两个），漂移 = 两边各跑一半。
     */
    const UI_RUNTIME_ANNOTATE = 'annotate'
    const UI_RUNTIME_DEMO = 'demo'
    const UI_RUNTIME_LIST = [
      { id: UI_RUNTIME_ANNOTATE, label: '标注', title: '标注运行时：页面脚本不执行，可点选 / 元素树 / 旁注' },
      { id: UI_RUNTIME_DEMO, label: '演示', title: '演示运行时：页面脚本真实执行，工具不可用' },
    ]

    /**
     * 沉浸工作区左侧工具条（R-98 / 提案 0097 §4 口径 2）：元素树 / 组件库 / 标注 / 尺寸 / 聚焦
     * 从常驻面板变成**工具**——一次只开一个，右侧滑出，关掉后页面像素不变。
     */
    const UI_IMMERSIVE_TOOLS = [
      { id: 'select', label: '选择', title: '点页面里的元素选中它；不占面板，选中后去「标注」写提示词' },
      { id: 'annotate', label: '标注', title: '选中元素 + 旁注列表：写提示词、标完成、保存' },
      { id: 'tree', label: '结构', title: '页面的元素树：点一行选中，双击只渲染那一块' },
      { id: 'components', label: '组件', title: '组件库：拖到页面 / 元素树上插一条「这里要加什么」的占位旁注' },
      { id: 'size', label: '尺寸', title: '页面声明的比例与当前视口像素（只读）' },
      { id: 'focus', label: '聚焦', title: '只看选中的那一块；Esc / 「← 整页」退出' },
      { id: 'notes', label: '说明', title: '这一页的设计说明（只读）：写在 <id>.notes.json，插件不写 HTML' },
    ]

    /** 旁注种类 / 状态（与 host 校验同值）。 */
    const UI_KIND_PROMPT = 'prompt'
    const UI_KIND_INSERT = 'insert'
    const UI_STATUS_OPEN = 'open'
    const UI_STATUS_DONE = 'done'

    /** 旁注文档契约标识（与 host ANNOTATIONS_FORMAT 同值；只升一侧 = 每次保存都 400）。 */
    const UI_ANNOTATIONS_FORMAT = 'ui-html-annotations/v1'

    /** 设计说明契约标识（R-99 / 提案 0098；与 host NOTES_FORMAT 同值）。 */
    const UI_NOTES_FORMAT = 'ui-html-notes/v1'

    /** 设计说明文件后缀（与 host NOTES_EXT 同值；只读，插件永不写）。 */
    const UI_NOTES_EXT = '.notes.json'

    /** 页面尺寸契约标识 / 文件后缀（与 host SIZE_FORMAT / SIZE_EXT 同值）。 */
    const UI_SIZE_FORMAT = 'ui-html-size/v1'
    const UI_SIZE_EXT = '.size.json'

    /**
     * 页面状态（R-93 / 提案 0092）：只描述单页与当前前端的关系，不向上汇总、不自动推断。
     * - 五个状态写进 index.json 的 statuses；没有键 = 未标注（不把 'unset' 写进文件）；
     * - host 的 PAGE_STATUS_VALUES 必须与 UI_PAGE_STATUS_VALUES 同值（探针断言）。
     * 筛选值额外有 'all'（目录树）与 'unset'（未标注）；展示文案只在这里一份。
     */
    const UI_PAGE_STATUS_ALL = 'all'
    const UI_PAGE_STATUS_UNSET = 'unset'
    const UI_PAGE_STATUS_LIST = [
      { id: 'upgrade', label: '待实现', definition: '现有页面待升级：当前前端还是旧版' },
      { id: 'new', label: '待新增', definition: '当前前端还没有这一页 / 入口 / 状态页' },
      { id: 'draft', label: '草稿', definition: '方向未定，仍在讨论，先别排期' },
      { id: 'aligned', label: '已对齐', definition: '与当前前端一致，不需要再改代码' },
      { id: 'obsolete', label: '已失效', definition: '已被取代或放弃，不再实现' },
    ]
    const UI_PAGE_STATUS_VALUES = UI_PAGE_STATUS_LIST.map((entry) => entry.id)
    const UI_PAGE_STATUS_ALL_LABEL = '全部'
    const UI_PAGE_STATUS_UNSET_LABEL = '未标注'

    /**
     * 组件库 = 占位模板（拖到元素树 / 页面上只插一条「这里要加什么」的旁注，不伪造 HTML）。
     * 不是限制：任何合规 HTML 都能打开；新增组件只改这一份清单（INV-1）。
     */
    const UI_COMPONENT_LIST = [
      { id: 'card', label: '卡片', prompt: '这里需要一张卡片：标题 / 一句摘要 / 关键状态。' },
      { id: 'list', label: '列表', prompt: '这里需要列表：每行主信息 + 右侧状态徽标。' },
      { id: 'table', label: '表格', prompt: '这里需要表格：列名写在 thead，并给 1~2 行真实示例数据。' },
      { id: 'form', label: '表单', prompt: '这里需要表单：字段 + 主按钮 + 取消。' },
      { id: 'nav', label: '导航', prompt: '这里需要导航：3~5 个项目，标出当前项。' },
      { id: 'toolbar', label: '工具条', prompt: '这里需要工具条：搜索 / 筛选 + 主操作按钮。' },
      { id: 'empty', label: '空态', prompt: '这里需要空态：一句说明 + 一个主操作。' },
      { id: 'modal', label: '弹层', prompt: '这里需要弹层：标题 + 内容 / 表单 + 底部按钮。' },
    ]

    /** 预览 / 树 / 检查器的固定文案。 */
    const UI_TEXT = {
      title: 'UI/UX',
      guide: '显示并标注正在和 agent 对齐的 HTML 页面',
      subtitle: '页面由 AI 直接写成单文件 HTML；选中元素写提示词、拖入占位，AI 按旁注改页面。',
      emptyList: '这个项目还没有前端页面。让 AI 按 ui-html/v1 规范新建一页，再回来刷新。',
      emptyNoProject: '这个会话没有工作目录：无法定位项目。打开一个在项目目录下的会话再试。',
      /** 主页（R-76 / 提案 0072）：项目头动作 + 删除措辞（删除是两步：展开确认 → 再点删除）。 */
      home: {
        refresh: '刷新',
        refreshTitle: '重读页面清单（AI 刚写的页面立刻可见）',
        newPage: '新建页面',
        newPageTitle: '复制「让 AI 新建一页」的指令（不自动建文件）',
        copyInstruction: '复制「让 AI 新建一页」的指令',
        copied: '已复制指令：发给 AI 就会按 ui-html/v1 新建一页。',
        copyFailed: '复制失败：请手动把规范与路径发给 AI。',
        loading: '正在读取页面清单…',
        statusView: {
          kicker: '按状态查看',
          back: '回目录',
          empty: '这个状态还没有页面。',
          emptyHint: '回到目录树，或在 ' + UI_INDEX_FILE + ' 的 statuses 里补上状态。',
          obsoleteNote: '已失效页已从主目录树移出，只在这里查阅；保留是为了对照历史。',
        },
      },
      delete: {
        action: '删除',
        title: '删除这一页（HTML + 同名旁注）',
        confirm: '连同旁注一起删掉？',
        confirmTitle: '再点一次「删除」才真的删（不可撤销）',
        cancel: '取消',
        deleting: '删除中…',
        done: '已删除页面：',
      },
      /** 页态顶栏的返回入口（R-76：页面下拉退役，回主页只能靠它）。 */
      backHome: '主页',
      backHomeTitle: '回到主页（这个会话项目的全部页面）',
      list: '页面',
      emptyPage: '在左侧元素树或页面上选中一个元素，再写提示词。',
      /**
       * 比例声明 / 视口读数 / 自由尺寸（R-95 / 提案 0094；v0.88.0 起主页列表也读它）：文案只在这里一份。
       *
       * v0.89.0（R-96 / 提案 0095）起「没声明」的读数改叫**自适应**（页面自己铺满画布给的视口，
       * 画布按实测外框摆放）；0094 当时叫「未声明」是为了跟**已退役的档位控件**「自适应」区分，
       * 那个档位不会再回来（docs/sketches.md 的档位退役段仍有效），所以这里可以恢复这个说法。
       * 数据里仍是 `auto`（`data-vibe-ui-ratio-chip` / `declared: false` 不变），只改给人看的字。
       */
      ratio: {
        chipTitle: '页面在 HTML 里声明的比例（data-vs-ratio）；「自适应」= 没声明，按实测外框摆放，可手动改排版',
        homeTitle: '这一页在 HTML 里声明的比例（data-vs-ratio）；打开页面可看当前视口像素',
        homeAria: '页面比例 ',
        homeAriaUndeclared: '页面比例自适应',
        undeclared: '自适应',
        undeclaredTitle: '这一页没有声明比例：画布按实测内容外框摆放；页态头的「排版」可以手动指定',
        viewportTitle: '页面 CSS 视口的真实像素；声明比例下由右栏宽度决定宽或高',
      },
      /**
       * 页面尺寸（R-101 / 提案 0100）：页态头「尺寸」chip + 浮层。
       * 声明比例页只填高（宽按当前比例推导）；自适应页填宽高；应用写本页 size.json。
       */
      size: {
        chip: '尺寸',
        chipTitle: '页面 CSS 视口的像素尺寸：点开直接填；应用后写入同目录 <id>.size.json，页面 HTML / 旁注 / index.json 不写',
        custom: '自定义',
        popTitle: '页面尺寸',
        sourceAuto: '自适应',
        customAuto: '自定义宽高',
        customDeclared: '自定义高度',
        width: '宽',
        height: '高',
        widthAuto: '宽（自动）',
        autoTag: '按比例',
        hintAuto: '宽高都可设。范围：宽 280–1920 · 高 240–1440 px。',
        hintDeclared: '只改高就够了。可设 240–1080 px。',
        saveNote: '应用后写入本页 size.json；页面 / 旁注 / index.json 不写。',
        fitNote: '放不下时等比缩小，像素值不变。',
        apply: '应用',
        cancel: '取消',
        reset: '恢复默认',
        saving: '保存中…',
        applyTitle: '应用（Enter）：写入本页 size.json',
        cancelTitle: '取消（Esc）',
        resetTitle: '清掉本页 size.json 里的尺寸：声明比例页回到按比例内接，自适应页回到按实测外框',
        closeTitle: '关闭（Esc）',
        invalidNumber: '请填整数像素。',
        invalidWidth: '宽需在 280–1920 之间。',
        invalidHeight: '高需在 240–1440 之间。',
        invalidDeclared: '高超出这一页按声明比例允许的范围。',
        saveFailed: '尺寸没保存成功：看提示里的原因，稍后再试。',
        saved: '尺寸已保存（本页 size.json；页面 HTML 未改动）。',
        resetDone: '已恢复默认尺寸（删掉本页 size.json）。',
      },
      /**
       * 手动排版（R-96 / 提案 0095）：**只对自适应页**出现，选项 = 自动 + 四态。
       * 手动值只记在 GUI 内存（与自由尺寸同口径），不写页面、不写 `index.json`。
       */
      layout: {
        chip: '排版',
        chipTitle: '自适应页的摆放是按实测外框判的，猜错时可以手动指定；只记在内存，切页记住、重开 tab 清空',
        menuTitle: '手动排版（只对这一页有效）',
        auto: '自动',
        autoTitle: '按右栏宽度 + 页面形状判，和原来的自动摆放一致',
        recommended: '推荐',
        s: '页面在左',
        sTitle: 'S：页面在左，右侧上下「元素树 / 标注」',
        t: '页面上',
        tTitle: 'T：页面上，下方左右「元素树 | 标注」',
        s2: '三段堆叠',
        s2Title: 'S2：上页面 / 中元素树 / 下标注',
        p: '铺满',
        pTitle: 'P：页面铺满，底部三 tab（页面 / 元素树 / 标注）',
      },
      /** 四态摆放（R-95）：底部 tab（只在小栏 P 态出现）。 */
      tabs: { page: '页面', tree: '元素树', annotations: '标注' },
      /**
       * 设计说明（R-99 / 提案 0098）：只读 notes.json，插件渲染在面板里；不注入页面 HTML。
       * 文案只在这里一份，View 不写第二份字面量。
       */
      notes: {
        chip: '说明',
        chipTitle: '只读设计说明：写在同目录 <id>.notes.json，插件只读渲染，不写页面 HTML',
        chipEmptyTitle: '说明文件有问题：点开看原因',
        panelTitle: '设计说明',
        close: '收起说明',
        readOnly: '只读 · 由 AI / 用户写 notes.json，插件不写',
        summaryLabel: '摘要',
        empty: '这一页还没有设计说明。需要时让 AI 在 ' + UI_STORE_DIR + '/<id>.notes.json 里补。',
        stale: '页面已改，说明可能过期（notes 里的 baseHtmlDigest 与当前页面不一致）。',
        errorPrefix: '说明文件有问题：',
        errorHint: '（页面与旁注不受影响；改好 notes.json 后点「重新载入」）',
      },
      hover: { title: '这个元素已有的标注（悬停临时显示，不写到任何文件）' },
      /** 标注输入的 `/` `@` 检索（R-77）：标题 / 空态 / 键位提示都在这，视图不写第二份文案。 */
      mention: {
        skillTitle: '本项目的技能',
        pageTitle: '同级其他页面',
        emptySkill: '没有匹配的技能：换个关键词；项目未纳管或没有可用技能时，这里会是空的。',
        emptyPage: '没有匹配的页面：本项目其他页面里没有这一页。',
        hint: '↑↓ 选择 · Enter 插入 · Esc 关闭',
        skillHint: '技能名会以 /技能id 的形式写进提示词，AI 按它取用。',
        pageHint: '页面名会以 @页面id 的形式写进提示词，方便 AI 对照同级页面。',
      },
      toastClose: '关闭提示',
      /** 未保存提示不再占一行（会把画布整体推下去），改挂在「保存」按钮上（标题 + 黄点）。 */
      dirtyHint: '有未保存的标注（只写 .annotations.json）',
      saveHint: '保存只写项目内 ' + UI_STORE_DIR + '/<id>.annotations.json（用户点保存才写；页面 HTML 永不写）。',
      missingId: '这个元素没有 data-vs-id，不能标注。让 AI 给它加一个（kebab-case，全页唯一）。',
      noPreview: '当前环境无法创建独立预览框：HTML 文本仍然可读，元素树来自页面源码。',
      /**
       * 聚焦（提案 0069 / R-73）。比例档叫「铺满 / 1:1」，**不叫「自适应」**：
       * 横状 C 态的档位控件已有「自适应」，两处同名会分不清是哪一个。
       */
      /**
       * 跨页跳转 / 交互预览（R-94 / 提案 0093）：只认页面里的 data-vs-nav，不执行脚本。
       * 交互态只在内存；所有失败文案在这里一份，视图不写第二份。
       * v0.90.1 起「返回上一页」的访问栈退役：退回归页态头的父级面包屑（用户当轮指定）。
       */
      nav: {
        enter: '▶ 交互',
        enterTitle: '进入交互预览：页面里的跳转元素变成可点，排版 / 尺寸 / 面板都不变，Esc 退出',
        /** 交互态里页态头那颗 chip 原位换文（R-97 / 提案 0096）：不新增行、不改头高度。 */
        exitChip: '■ 退出交互',
        exitChipTitle: '退出交互预览（Esc）：回到当前页的标注模式，排版与尺寸一直没变',
        missing: '目标缺失',
        missingTitle: '目标页面不在清单里：检查 data-vs-nav 或刷新清单',
        targetPrefix: '↗ 跳转目标：',
        open: '打开该页',
        openTitle: '在画布内打开目标页（与交互预览里点到它等价；不写任何文件）',
        treeFlagTitle: '这一块写了 data-vs-nav：交互预览里点它会换页',
        blocked: {
          DIRTY: '有未保存的标注：先点「保存」再跳转（不会自动写盘）。',
          LOADING: '页面还在载入：稍等一下再跳转。',
          NO_TARGET: '这个元素没有写可用的 data-vs-nav：无法跳转。',
          missing: '目标页面不存在：',
          missingHint: '（检查 data-vs-nav 拼写，或在主页刷新清单）',
        },
      },
      focus: {
        enter: '聚焦',
        exit: '退出聚焦',
        enterTitle: '只渲染这个元素，并按它的大小缩放（页面文件不变）',
        back: '整页',
        backTitle: '回到整页预览（Esc）',
        fit: '铺满',
        fitTitle: '按预览舱大小缩放这个元素（放大上限 2×）',
        actual: '1:1',
        actualTitle: '按真实像素显示这个元素（不缩放）',
        targetTitle: '现在只看这一个元素：页面 HTML 与旁注都不变',
        /**
         * 比例读数（v0.57.1 按画布标注补）：「尺寸到底按什么算」必须是能点开看的一句话，
         * 否则用户只能看到一块不知为何这样大的画面。数字与 `uiFocusStageOf` 严格同一套。
         */
        scaleTitle: '比例 = min(舱宽 ÷ 窗口宽, 舱高 ÷ 窗口高)；窗口 = 元素外框 + 两侧 12px 留白，'
          + '再夹在 20%–200% 之间：撞到 200% 说明元素本身很小（不再放大），撞到 20% 说明它很大（不再缩小）。'
          + '想按真实像素看就切「1:1」。',
        noId: '这个元素没有 data-vs-id，不能聚焦（也不能标注）：让 AI 给它加一个。',
        body: 'body 不能聚焦：先在页面里选中一块再聚焦。',
        autoExit: '已退出聚焦：选中的元素不在聚焦范围内。',
        lost: '已退出聚焦：页面里找不到这个元素（页面可能被改了）。',
        treeHint: '双击聚焦',
      },
      /**
       * 沉浸工作区 + 双运行时（R-98 / 提案 0097）。文案只在这里一份：View 不写第二份字面量，
       * 探针按这里的值断言按钮集合与禁用原因。
       */
      /**
       * 场景栏 / 覆盖层（R-100 / 提案 0099）：一屏一文件里的变体与 <dialog> 覆盖层。
       * 文案只在这里一份；View 不写第二份字面量，探针按这里的值断言。
       */
      scene: {
        bar: '场景',
        screen: '屏幕',
        overlayPrefix: '覆盖层',
        openOverlay: '打开覆盖层',
        openOverlayTitle: '在当前页上打开这个覆盖层（原生 <dialog>，Esc / 点遮罩关闭）',
        closeOverlay: '关闭覆盖层',
        closeOverlayTitle: '回到屏幕（覆盖层只是当前页的一层，不换页、不写文件）',
        inScene: '所在场景',
        jumpTitle: '切到元素所在的场景并选中它（只改运行时 DOM）',
        demoHint: '演示运行时由页面脚本控制：场景栏不可用',
        demoDisabled: '演示中',
        demoDisabledTitle: '演示运行时读不到页面 DOM，也不注入场景隐藏属性；页面脚本自己开关 <dialog>',
        screenTitle: '回到屏幕（关闭覆盖层）',
        axisTitle: '切换变体：只改预览里的运行时属性，不写页面文件',
        empty: '这一页没有变体或覆盖层',
      },
      immersive: {
        enter: '⤢ 沉浸',
        enterTitle: '进入沉浸工作区：页面铺满整块画布，元素树 / 组件 / 标注变成左侧工具条 + 右侧滑出面板',
        exit: '退出',
        exitTitle: '退出沉浸工作区（Esc）：回到四态摆放的编辑面，页面像素按比例内接',
        fullscreen: '全屏',
        fullscreenTitle: '把右栏切到宿主全屏（与右栏自己的全屏按钮同一动作）；宿主没这个能力时只做 tab 内铺满',
        fullscreenUnavailable: '宿主没提供全屏动作：沉浸只在 tab 内铺满。',
        panelClose: '收起工具面板',
        panelTitle: '工具面板',
        demo: '▶ 演示',
        demoTitle: '进入演示运行时：页面脚本真实执行，tab / 弹层 / 表单校验等本地交互与正式前端一致；元素树与标注暂时不可用',
        demoExit: '■ 退出演示',
        demoExitTitle: '回到标注运行时：页面脚本停止执行，恢复点选 / 元素树 / 旁注',
        demoBadge: '演示中',
        demoBadgeTitle: '演示运行时是隔离帧：父页面读不到页面 DOM，所以工具不可用；退出演示即恢复',
        demoNote: '不联网 · 功能模块为占位',
        demoBlocked: '工具不可用',
        annotateNote: '页面脚本不执行 · 切「演示」看交互',
        sizeHint: '沉浸态页面视口 = 画布尺寸：真 reflow，不内接、不整体缩放；声明比例只在非沉浸的四态摆放里生效。',
        sizeUnknown: '还没量到视口：页面渲染出来后这里会显示真实像素。',
        emptySelection: '在页面里点一个元素，再来这里写提示词。',
        focusHint: '选中一个元素后点「聚焦」只看它；双击元素树的一行也能聚焦。',
        focusNone: '还没有聚焦：先在页面或元素树里选一个元素。',
        scriptNote: '页面里的 <script> 只在演示运行时执行（标注运行时会被剥离）',
        backHome: '主页',
        pages: '页面',
        dirty: '未保存',
      },
    }

    /**
     * 摆放判据（提案 0058 / R-62）：先按页面**固有**比例判竖 / 横，再由右栏宽度在竖状里选 A / B。
     * 三个数字只在这里一份（ViewModel 纯函数 / 探针同值引用）：
     *
     *  - `probeViewport`：量固有尺寸时用的渲染宽度（固定 1280，与右栏实际宽度无关）；
     *  - `ratio`：固有高 / 固有宽 ≥ 该值才算竖状；
     *  - `intrinsicWidth`：固有宽 ≤ 该值才算竖状（更宽就是横状版心，摆放不该竖着切）；
     *  - `sideRail`：右栏**内宽**（已去掉画布 padding）≥ 该值走 A 态，否则 B 态。
     */
    const UI_LAYOUT = {
      probeViewport: 1280,
      ratio: 1.25,
      intrinsicWidth: 720,
      sideRail: 660,
      /** 四态判据（R-95 / 提案 0094）：r = 宽 / 高；小于该值算竖页（9:16 = 0.56），否则方 / 宽页。 */
      tallRatio: 0.6,
      /** 自由尺寸（用户拖页面框）：视口像素夹在这个范围，越界按边界算。 */
      freeMinWidth: 280,
      freeMaxWidth: 1920,
      freeMinHeight: 240,
      freeMaxHeight: 1440,
    }

    /** 画布左右 padding 之和（`.vibe-ui-canvas` 是 8px）：「右栏内宽」判据要把它扣掉。 */
    const UI_CANVAS_PADDING_X = 16

    /**
     * 聚焦（提案 0069 / R-73）：选中一个元素后只渲染它，并按元素外框缩放到预览舱。
     *
     * 纯换算在 `viewmodel/use-ui-canvas.js`（`uiFocusStageOf`），裁剪与量测在 `view/ui-preview.js`。
     * 三个数字只在这里一份（View / 纯函数 / 探针同值引用）：
     *
     *  - `padding`：裁剪窗口在元素四周留的空白（阴影 / 圆角不切边）；
     *  - `maxScale`：「铺满」档的放大上限（小按钮不会被放到满屏）；
     *  - `minScale`：「铺满」档最多缩到多小（再小就不如看整页）；
     *  - `barGap`：聚焦条与预览舱之间的间距。聚焦条**在流里**（v0.57.1 起不再浮在画面上），
     *    所以它连同这圈间距要从舱高里扣掉——样式与扣减必须同一个数，否则窗口底边会被啃掉几像素。
     */
    const UI_FOCUS = { padding: 12, maxScale: 2, minScale: 0.2, barGap: 6 }

    /**
     * 瞬时提示（提案 0059 / R-63）：成功 / 失败提示走**浮层 toast**，不占文档流——横幅一出现就把
     * 预览 / 面板 / 按钮整体推下去，操作时目标一直在动。
     *
     * 停留时长只在这里一份：View 把它写进 `--vibe-ui-toast-hold` 自定义属性，theme.js 的淡出延迟
     * 读同一个值（两处各写一份 = 计时与淡出必然漂移）。`fadeMs` 必须与 theme.js 的
     * `vibe-ui-toast-fade` 动画时长一致，否则会在淡出中途卸载。
     */
    const UI_TOAST = { holdMs: 4000, holdErrorMs: 8000, fadeMs: 1000 }

    /** 能力错误码 → 用户提示（R-54 / D42：词表随能力走，kernel 只兜底）。 */
    const SKETCH_ERROR_HINTS = {
      SKETCH_INVALID: '页面或旁注内容不合法：让 AI 按 ui-html/v1 规范修正后再打开。',
      SKETCH_STALE: '页面已被 AI 更新：先「检查更新」看差异，再重新载入（不会自动覆盖）。',
      SKETCH_ANNOTATIONS_STALE: '旁注已被其他窗口 / AI 修改：重新载入后再保存（不会自动覆盖）。',
      SKETCH_SIZE_STALE: '尺寸已被其他窗口 / AI 修改：重新载入后再保存（不会自动覆盖）。',
      SKETCH_TOO_LARGE: '页面或旁注超过上限：拆成更小的页面 / 精简提示词。',
    }

    /** 统一空操作（探针 / 降级路径用）。 */
    function uiNoop() {}

    registerErrorHints('sketches', SKETCH_ERROR_HINTS)

    // ==== src/client/capabilities/sketches/model/scene.js ====
    /**
     * dsh-vibe-studio — sketches 能力 Model：页面场景（屏幕 / 变体 / 覆盖层）纯函数（client，R-100 / 提案 0099）
     *
     * 这是「一屏一文件」场景语义的**唯一实现源**（INV-1）：解析 `data-vs-variant` / `data-vs-overlay` /
     * `data-vs-opens`，匹配当前场景、归集轴 / 值、反查 id 所在场景、给出页面问题码。
     * View 只拿结果改运行时 DOM，ViewModel 只存「当前场景」，host 只做计数（不 import 本文件）。
     *
     * 本文件不碰 React、不碰真实 DOM：属性读取兼容「真 DOM（getAttribute）」与探针里的纯对象（attrs），
     * 解析走字符串扫描，所以 Node 探针能直接断言，不需要 jsdom。
     *
     * 场景 = `{ axes: { state: 'empty', ... }, overlay: 'new-project' }`；缺省值恒为 `default`。
     * 没有新属性的页面场景恒为默认，行为与 v0.92.0 完全一致（INV-3）。
     */

    /** 场景默认值（保留字；不能当轴名 / 值名）。 */
    const UI_SCENE_DEFAULT = 'default'

    /** v1 上限：轴数 / 每轴值数；超过只报页面问题码，按已识别部分工作。 */
    const UI_SCENE_AXIS_MAX = 3
    const UI_SCENE_VALUES_MAX = 12

    /** 页面属性（格式契约，文档 / 技能 / 探针同值）。 */
    const UI_SCENE_VARIANT_ATTR = 'data-vs-variant'
    const UI_SCENE_VARIANT_LABEL_ATTR = 'data-vs-variant-label'
    const UI_SCENE_OVERLAY_ATTR = 'data-vs-overlay'
    const UI_SCENE_OVERLAY_TITLE_ATTR = 'data-vs-overlay-title'
    const UI_SCENE_OPENS_ATTR = 'data-vs-opens'
    const UI_SCENE_DISMISS_ATTR = 'data-vs-overlay-dismiss'

    /** 运行时属性（只注入 iframe DOM，永不写回文件）：隐藏不匹配区域 + 根上的当前场景。 */
    const UI_SCENE_HIDDEN_ATTR = 'data-vibe-ui-scene-hidden'
    const UI_SCENE_ROOT_ATTR_PREFIX = 'data-vibe-ui-scene-'

    /** 缺省关闭方式：点遮罩 + Esc（`explicit` = 只能点关闭按钮）。 */
    const UI_SCENE_DISMISS_DEFAULT = ['scrim', 'esc']

    /** 不需要闭合的标签：扫描器不把它们压栈（避免 `</br>` 之类把祖先关系搞乱）。 */
    const UI_SCENE_VOID_TAGS = ['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']

    /** 元素上的属性（DOM 走 getAttribute；纯对象读 attrs；都没有 = 空串）。 */
    function uiSceneAttrOf(node, name) {
      if (node === null || node === undefined) return ''
      if (typeof node.getAttribute === 'function') return uiAsString(node.getAttribute(name))
      return uiAsString(node?.attrs?.[name])
    }

    /** 单个元素上的 data-vs-variant（不解析，只取原文）。 */
    function uiSceneVariantRawOf(node) {
      return uiSceneAttrOf(node, UI_SCENE_VARIANT_ATTR)
    }

    /**
     * 解析 `data-vs-variant` 的「轴=值」列表。坏 token 不抛：返回 bad 让调用方报 `BAD_VARIANT`。
     * @param {unknown} raw
     * @returns {{ pairs: Array<{axis: string, value: string}>, bad: string[] }}
     */
    function uiScenePairsOf(raw) {
      const text = uiAsString(raw).trim()
      if (text === '') return { pairs: [], bad: [] }
      const pairs = []
      const bad = []
      for (const token of text.split(/\s+/)) {
        if (token === '') continue
        const match = /^([a-z0-9][a-z0-9-]{0,63})=([a-z0-9][a-z0-9-]{0,63})$/.exec(token)
        if (match === null) {
          bad.push(token)
          continue
        }
        if (pairs.some((pair) => pair.axis === match[1] && pair.value === match[2])) continue
        pairs.push({ axis: match[1], value: match[2] })
      }
      return { pairs, bad }
    }

    /** 从标签的属性串里取一个属性值（支持单 / 双引号与无值属性）。 */
    function uiSceneAttrInTagOf(attrs, name) {
      const source = uiAsString(attrs)
      const pattern = new RegExp('(?:^|\\s)' + name + '\\s*=\\s*("([^"]*)"|\'([^\']*)\')', 'i')
      const match = pattern.exec(source)
      if (match === null) return ''
      return uiAsString(match[2] !== undefined ? match[2] : match[3])
    }

    /** 关闭方式：缺省 `scrim esc`；含 `explicit` = 两个都不给（只能点关闭按钮）。 */
    function uiSceneDismissOf(raw) {
      const text = uiAsString(raw).trim()
      if (text === '') return UI_SCENE_DISMISS_DEFAULT.slice()
      const tokens = text.split(/\s+/).filter((token) => token === 'scrim' || token === 'esc' || token === 'explicit')
      if (tokens.includes('explicit')) return []
      if (tokens.length === 0) return UI_SCENE_DISMISS_DEFAULT.slice()
      return [...new Set(tokens)]
    }

    /** 覆盖层标题兜底：`data-vs-overlay-title` → `aria-label` → 第一个标题 → id（View 不猜第二套）。 */
    function uiSceneOverlayTitleOf(html, attrs, id) {
      const explicit = uiSceneAttrInTagOf(attrs, UI_SCENE_OVERLAY_TITLE_ATTR)
      if (explicit.trim() !== '') return explicit.trim().slice(0, 120)
      const aria = uiSceneAttrInTagOf(attrs, 'aria-label')
      if (aria.trim() !== '') return aria.trim().slice(0, 120)
      const source = uiAsString(html)
      let at = -1
      for (const quote of ['"', "'"]) {
        const mark = UI_SCENE_OVERLAY_ATTR + '=' + quote + id + quote
        const index = source.indexOf(mark)
        if (index >= 0 && (at < 0 || index < at)) at = index
      }
      if (at >= 0) {
        const close = source.indexOf('</dialog>', at)
        const inner = close < 0 ? source.slice(at) : source.slice(at, close)
        const heading = /<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/i.exec(inner)
        if (heading !== null) {
          const text = heading[1].replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
          if (text !== '') return text.slice(0, 120)
        }
      }
      return id
    }

    /** 扫描完整 HTML 的标签流（只给本文件用：属性解析与祖先栈都靠它）。 */
    function uiSceneScanTagsOf(html, visit) {
      const source = uiAsString(html)
      const pattern = /<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g
      let match
      while ((match = pattern.exec(source)) !== null) {
        visit({
          closing: match[1] === '/',
          tag: match[2].toLowerCase(),
          attrs: match[3],
        })
      }
    }

    /**
     * 页面场景声明（只读）：轴 / 值、覆盖层、id → 所在场景、问题码。
     *
     * @param {string} html
     * @returns {{
     *   axes: Array<{ axis: string, values: Array<{ value: string, label: string }> }>,
     *   overlays: Array<{ id: string, title: string, scrim: boolean, esc: boolean }>,
     *   targets: Record<string, { variant: string, label: string, overlay: string, opens: string }>,
     *   issues: Array<{ code: string, level: 'error'|'warning', message: string }>,
     *   hasScene: boolean,
     * }}
     */
    function uiSceneOf(html) {
      const source = uiAsString(html)
      const axisMap = {}
      const axisOrder = []
      const overlays = []
      const overlayIds = new Set()
      const targets = {}
      const issues = []
      let opensTargets = []
      const stack = []
      let dialogDepth = 0
      const addIssue = (code, level, message) => issues.push({ code, level, message })

      const registerValue = (axis, value, label) => {
        let entry = axisMap[axis]
        if (entry === undefined) {
          entry = { axis, values: [{ value: UI_SCENE_DEFAULT, label: '默认' }] }
          axisMap[axis] = entry
          axisOrder.push(axis)
        }
        const existing = entry.values.find((item) => item.value === value)
        if (existing !== undefined) {
          if (existing.label === '' && label !== '') existing.label = label
          return
        }
        if (entry.values.length >= UI_SCENE_VALUES_MAX) {
          addIssue('BAD_VARIANT', 'warning', 'data-vs-variant 的轴「' + axis + '」超过 ' + String(UI_SCENE_VALUES_MAX) + ' 个值：多余值已忽略。')
          return
        }
        entry.values.push({ value, label })
      }

      uiSceneScanTagsOf(source, (tag) => {
        if (tag.closing) {
          for (let index = stack.length - 1; index >= 0; index -= 1) {
            if (stack[index].tag !== tag.tag) continue
            while (stack.length > index) {
              const popped = stack.pop()
              if (popped.tag === 'dialog') dialogDepth = Math.max(0, dialogDepth - 1)
            }
            return
          }
          return
        }
        const selfClosing = /\/\s*$/.test(tag.attrs)
        const frame = stack.length > 0 ? stack[stack.length - 1] : null
        const variantRaw = uiSceneAttrInTagOf(tag.attrs, UI_SCENE_VARIANT_ATTR).trim()
        const variantLabel = uiSceneAttrInTagOf(tag.attrs, UI_SCENE_VARIANT_LABEL_ATTR).trim()
        const parsed = variantRaw === '' ? { pairs: [], bad: [] } : uiScenePairsOf(variantRaw)
        for (const token of parsed.bad) {
          addIssue('BAD_VARIANT', 'warning', 'data-vs-variant 含坏项「' + token + '」（应为「轴=值」，小写 kebab-case）：这一项已忽略。')
        }
        if (parsed.pairs.length > UI_SCENE_AXIS_MAX) {
          addIssue('BAD_VARIANT', 'warning', 'data-vs-variant 超过 ' + String(UI_SCENE_AXIS_MAX) + ' 个轴：多余轴已忽略。')
          parsed.pairs = parsed.pairs.slice(0, UI_SCENE_AXIS_MAX)
        }
        for (const pair of parsed.pairs) {
          // 轴名不能叫 default；值可以显式写 default（= 基础区域，与隐含默认同义，场景栏不另起一项）。
          if (pair.axis === UI_SCENE_DEFAULT) {
            addIssue('BAD_VARIANT', 'warning', '「default」是保留字：不能作为 data-vs-variant 的轴名。')
          }
          if (pair.axis === UI_SCENE_DEFAULT || pair.value === UI_SCENE_DEFAULT) continue
          registerValue(pair.axis, pair.value, parsed.pairs.length === 1 ? variantLabel : '')
        }
        const ownOverlay = uiSceneAttrInTagOf(tag.attrs, UI_SCENE_OVERLAY_ATTR).trim()
        let ownOverlayId = ''
        if (ownOverlay !== '') {
          if (tag.tag !== 'dialog') {
            addIssue('OVERLAY_NOT_DIALOG', 'error', 'data-vs-overlay 只能写在 <dialog> 上：「' + ownOverlay + '」不会打开。')
          } else {
            ownOverlayId = ownOverlay
            if (overlayIds.has(ownOverlay)) {
              addIssue('DUP_OVERLAY', 'error', '覆盖层 id 重复：' + ownOverlay + '（页面内唯一才能打开）。')
            } else {
              overlayIds.add(ownOverlay)
              const all = uiSceneDismissOf(uiSceneAttrInTagOf(tag.attrs, UI_SCENE_DISMISS_ATTR))
              overlays.push({
                id: ownOverlay,
                title: uiSceneOverlayTitleOf(source, tag.attrs, ownOverlay),
                scrim: all.includes('scrim'),
                esc: all.includes('esc'),
              })
            }
          }
        }
        const opens = uiSceneAttrInTagOf(tag.attrs, UI_SCENE_OPENS_ATTR).trim()
        if (opens !== '') {
          if (dialogDepth > 0 || (ownOverlayId !== '' && stack.some((entry) => entry.tag === 'dialog'))) {
            addIssue('NESTED_OVERLAY', 'warning', '覆盖层里又写了 data-vs-opens：v1 只支持一层覆盖层，这一项不会打开。')
          } else {
            opensTargets.push(opens)
          }
        }
        const vsId = uiSceneAttrInTagOf(tag.attrs, 'data-vs-id').trim()
        if (vsId !== '') {
          const nearestVariant = frame !== null ? frame.variantRaw : ''
          const nearestLabel = frame !== null ? frame.variantLabel : ''
          const nearestOverlay = frame !== null ? frame.overlayId : ''
          const ownVariant = variantRaw !== '' ? variantRaw : nearestVariant
          const ownLabel = variantRaw !== '' ? variantLabel : nearestLabel
          const sceneOverlay = ownOverlayId !== '' ? ownOverlayId : nearestOverlay
          targets[vsId] = {
            variant: ownVariant,
            label: ownLabel,
            overlay: sceneOverlay,
            opens: '',
          }
        }
        // 记录触发关系（只对带 data-vs-id 的触发元素有意义；没有 id 也没法在选中卡里给按钮）。
        if (opens !== '' && vsId !== '' && targets[vsId] !== undefined && !(dialogDepth > 0)) {
          targets[vsId] = { ...targets[vsId], opens }
        }
        if (UI_SCENE_VOID_TAGS.includes(tag.tag) || selfClosing) return
        stack.push({
          tag: tag.tag,
          variantRaw: variantRaw !== '' ? variantRaw : (frame !== null ? frame.variantRaw : ''),
          variantLabel: variantRaw !== '' ? variantLabel : (frame !== null ? frame.variantLabel : ''),
          overlayId: ownOverlayId !== '' ? ownOverlayId : (frame !== null ? frame.overlayId : ''),
        })
        if (tag.tag === 'dialog') dialogDepth += 1
      })

      // 触发关系校验：data-vs-opens 必须指向本页存在的覆盖层（不阻断页面）。
      for (const opensId of opensTargets) {
        if (overlayIds.has(opensId)) continue
        addIssue('ORPHAN_OPENS', 'warning', 'data-vs-opens="' + opensId + '" 指向不存在的覆盖层：这一项不会打开。')
      }

      const axes = axisOrder.map((axis) => axisMap[axis])
      return {
        axes,
        overlays,
        targets,
        issues,
        hasScene: axes.length > 0 || overlays.length > 0,
      }
    }

    /** 页面场景问题码（ui-html 的页面问题列表直接并进去；不阻断保存）。 */
    function uiSceneIssuesOf(html) {
      return uiSceneOf(html).issues
    }

    /**
     * 「这个元素在当前场景里显不显示」：元素自己的 data-vs-variant 每一对都要与当前场景一致。
     * 没有属性 = 显示；场景缺某轴 = 该轴取 default。
     * @param {unknown} rawVariant
     * @param {{ axes?: Record<string, string> } | null | undefined} scene
     * @returns {boolean}
     */
    function uiSceneMatchesOf(rawVariant, scene) {
      const parsed = uiScenePairsOf(rawVariant)
      if (parsed.pairs.length === 0) return true
      const axes = uiIsObject(scene) && uiIsObject(scene.axes) ? scene.axes : {}
      return parsed.pairs.every((pair) => (uiAsString(axes[pair.axis]) || UI_SCENE_DEFAULT) === pair.value)
    }

    /** DOM / 纯对象版本：当前场景下这个元素该不该隐藏（true = 隐藏）。 */
    function uiSceneHiddenOf(node, scene) {
      const raw = uiSceneVariantRawOf(node)
      if (raw === '') return false
      return !uiSceneMatchesOf(raw, scene)
    }

    /** 初始场景 = 所有轴 default、不打开覆盖层。 */
    function uiSceneDefaultOf(info) {
      const axes = {}
      const list = uiIsObject(info) && Array.isArray(info.axes) ? info.axes : []
      for (const entry of list) {
        if (uiIsObject(entry) && uiAsString(entry.axis) !== '') axes[uiAsString(entry.axis)] = UI_SCENE_DEFAULT
      }
      return { axes, overlay: '' }
    }

    /**
     * 把「内存里的场景」归一到页面当前声明：未知轴 / 未知值 / 已不存在的覆盖层一律丢弃（不猜）。
     * @param {unknown} scene
     * @param {ReturnType<typeof uiSceneOf>} info
     * @returns {{ axes: Record<string, string>, overlay: string }}
     */
    function uiSceneNormalizeOf(scene, info) {
      const record = uiIsObject(scene) ? scene : {}
      const source = uiIsObject(record.axes) ? record.axes : {}
      const axes = {}
      const list = uiIsObject(info) && Array.isArray(info.axes) ? info.axes : []
      const overlays = uiIsObject(info) && Array.isArray(info.overlays) ? info.overlays : []
      for (const entry of list) {
        const axis = uiAsString(entry.axis)
        if (axis === '') continue
        const requested = uiAsString(source[axis])
        const known = Array.isArray(entry.values) && entry.values.some((value) => uiAsString(value.value) === requested)
        axes[axis] = known ? requested : UI_SCENE_DEFAULT
      }
      const overlayValue = uiAsString(record.overlay)
      const overlay = overlays.some((entry) => uiAsString(entry.id) === overlayValue) ? overlayValue : ''
      return { axes, overlay }
    }

    /** 场景可比较的键（effect 依赖 / 探针断言用；轴按字母排序，避免键序漂移）。 */
    function uiSceneKeyOf(scene) {
      const record = uiIsObject(scene) ? scene : {}
      const axes = uiIsObject(record.axes) ? record.axes : {}
      const parts = Object.keys(axes).sort().map((axis) => axis + '=' + uiAsString(axes[axis]))
      return parts.join('|') + '|overlay=' + uiAsString(record.overlay)
    }

    /** 场景是否等于「默认 + 屏幕」（没有任何切换）。 */
    function uiSceneIsDefaultOf(scene) {
      const record = uiIsObject(scene) ? scene : {}
      const axes = uiIsObject(record.axes) ? record.axes : {}
      if (uiAsString(record.overlay) !== '') return false
      return Object.keys(axes).every((axis) => uiAsString(axes[axis]) === UI_SCENE_DEFAULT)
    }

    /** 轴值在场景栏里的显示名：声明的 label → 值原文；default → 默认。 */
    function uiSceneValueLabelOf(info, axis, value) {
      const id = uiAsString(value)
      if (id === UI_SCENE_DEFAULT) return '默认'
      const list = uiIsObject(info) && Array.isArray(info.axes) ? info.axes : []
      const entry = list.find((item) => uiAsString(item.axis) === uiAsString(axis))
      const found = entry !== undefined && Array.isArray(entry.values)
        ? entry.values.find((item) => uiAsString(item.value) === id)
        : undefined
      const label = found === undefined ? '' : uiAsString(found.label)
      return label === '' ? id : label
    }

    /**
     * 场景摘要（页态头的面包屑 / 发送给会话的文本用）：变体取非默认值的中文名，覆盖层取标题。
     * @param {ReturnType<typeof uiSceneOf>} info
     * @param {{ axes?: Record<string, string>, overlay?: string } | null | undefined} scene
     * @returns {{ label: string, overlayTitle: string }}
     */
    function uiSceneSummaryOf(info, scene) {
      const record = uiIsObject(scene) ? scene : {}
      const axes = uiIsObject(record.axes) ? record.axes : {}
      const parts = []
      const list = uiIsObject(info) && Array.isArray(info.axes) ? info.axes : []
      for (const entry of list) {
        const axis = uiAsString(entry.axis)
        const value = uiAsString(axes[axis]) || UI_SCENE_DEFAULT
        if (value === UI_SCENE_DEFAULT) continue
        parts.push(uiSceneValueLabelOf(info, axis, value))
      }
      const overlay = uiSceneOverlayOf(info, record.overlay)
      return {
        label: parts.length === 0 ? '默认' : parts.join(' · '),
        overlayTitle: overlay === null ? '' : uiAsString(overlay.title),
      }
    }

    /** 覆盖层声明（按 id；没有 = null）。 */
    function uiSceneOverlayOf(info, id) {
      const target = uiAsString(id)
      const list = uiIsObject(info) && Array.isArray(info.overlays) ? info.overlays : []
      if (target === '') return null
      return list.find((entry) => uiAsString(entry.id) === target) ?? null
    }

    /**
     * 某个 data-vs-id 的所在场景（标注面板「所在场景」徽标 / 一键切过去用）。
     * @returns {{ variant: string, overlay: string, label: string, overlayTitle: string }}
     */
    function uiSceneTargetSceneOf(info, vsId) {
      const record = uiIsObject(info) && uiIsObject(info.targets) ? info.targets : {}
      const target = record[uiAsString(vsId)]
      if (target === undefined) return { variant: '', overlay: '', label: '', overlayTitle: '' }
      const overlay = uiAsString(target.overlay)
      const overlayEntry = uiSceneOverlayOf(info, overlay)
      const parts = []
      for (const pair of uiScenePairsOf(target.variant).pairs) {
        parts.push(uiSceneValueLabelOf(info, pair.axis, pair.value))
      }
      if (overlay !== '') parts.push('覆盖层：' + (overlayEntry === null ? overlay : uiAsString(overlayEntry.title)))
      return {
        variant: uiAsString(target.variant),
        overlay,
        label: parts.join(' · '),
        overlayTitle: overlayEntry === null ? overlay : uiAsString(overlayEntry.title),
      }
    }

    /** 「跳到这个元素所在的场景」：返回归一后的场景（元素不在页面里 → null）。 */
    function uiSceneForTargetOf(info, vsId) {
      const record = uiIsObject(info) && uiIsObject(info.targets) ? info.targets : {}
      const target = record[uiAsString(vsId)]
      if (target === undefined) return null
      const scene = uiSceneDefaultOf(info)
      for (const pair of uiScenePairsOf(target.variant).pairs) {
        scene.axes[pair.axis] = pair.value
      }
      scene.overlay = uiAsString(target.overlay)
      return uiSceneNormalizeOf(scene, info)
    }

    /**
     * 当前场景下这个 id 是否可见（元素树 / 选中是否保留用）：
     *  - 未在页面声明里出现 → true（未知不主动清，避免清单 / 页面短暂不同步时把选中打掉）；
     *  - 覆盖层里的元素：只有该覆盖层打开时可见；
     *  - 屏幕里的元素：覆盖层打开时不可见（树只显示覆盖层）；
     *  - 其余按 data-vs-variant 匹配。
     */
    function uiSceneVisibleOf(info, vsId, scene) {
      const record = uiIsObject(info) && uiIsObject(info.targets) ? info.targets : {}
      const target = record[uiAsString(vsId)]
      if (target === undefined) return true
      const overlay = uiAsString(scene?.overlay)
      const targetOverlay = uiAsString(target.overlay)
      if (targetOverlay !== '') return overlay === targetOverlay
      if (overlay !== '') return false
      return uiSceneMatchesOf(uiAsString(target.variant), scene)
    }

    /** 选中卡 / 场景栏：这个元素声明了要打开哪个覆盖层（没有 / 指向不存在 = null）。 */
    function uiSceneOpensTargetOf(info, vsId) {
      const record = uiIsObject(info) && uiIsObject(info.targets) ? info.targets : {}
      const target = record[uiAsString(vsId)]
      const opens = target === undefined ? '' : uiAsString(target.opens)
      if (opens === '') return null
      const overlay = uiSceneOverlayOf(info, opens)
      return overlay === null ? { id: opens, title: opens, exists: false } : { id: opens, title: uiAsString(overlay.title), exists: true }
    }

    /** 场景栏用的轴标题（state / layout / view 有中国话；其它轴原样显示）。 */
    function uiSceneAxisLabelOf(axis) {
      const id = uiAsString(axis)
      if (id === 'state') return '状态'
      if (id === 'layout') return '布局'
      if (id === 'view') return '视图'
      return id
    }

    /** 场景根上的运行时属性（页面 CSS 可选用；不写也不影响切换）。 */
    function uiSceneRootAttrsOf(scene) {
      const record = uiIsObject(scene) ? scene : {}
      const axes = uiIsObject(record.axes) ? record.axes : {}
      const attrs = {}
      for (const axis of Object.keys(axes)) {
        if (!/^[a-z0-9-]+$/.test(axis)) continue
        attrs[UI_SCENE_ROOT_ATTR_PREFIX + axis] = uiAsString(axes[axis]) || UI_SCENE_DEFAULT
      }
      const overlay = uiAsString(record.overlay)
      if (overlay !== '') attrs[UI_SCENE_ROOT_ATTR_PREFIX + 'overlay'] = overlay
      return attrs
    }

    // ==== src/client/capabilities/sketches/model/ui-html.js ====
    /**
     * dsh-vibe-studio — sketches 能力 Model：ui-html 规范 / 旁注模型 / 元素树投影（client，R-59 / 提案 0055）
     *
     * 这是「HTML 页面 + 旁注」的唯一实现源（INV-1）：规范问题判定、预览加固、元素树投影、
     * 旁注增删改与悬空判定都只在这里；View / ViewModel / 技能 / 文档只调它、只作投影。
     *
     * 本文件不碰 React、不碰真实 DOM：元素树投影接收「DOM 形状的对象」
     * （`{ tagName, children, textContent, getAttribute }` 或探针里的等价纯对象），
     * 所以可以在 Node 探针里直接断言，不需要 jsdom。
     */

    /** 页面规范标识（文档 / 技能 / 探针用它称呼契约；HTML 文件本身不带 format 字段）。 */
    const UI_HTML_FORMAT = 'ui-html/v1'

    /**
     * 预览前注入的最严 CSP（**标注运行时**，与 DSH 自带 HTML 预览同口径：不跑脚本、不联网、不嵌套 frame）。
     * 演示运行时用下面的 `UI_PREVIEW_CSP_DEMO`：只把 script-src 从 'none' 放开成内联，其余一字不改。
     */
    const UI_PREVIEW_CSP = [
      "default-src 'none'",
      "script-src 'none'",
      "style-src 'unsafe-inline'",
      'img-src data:',
      'font-src data:',
      'media-src data:',
      "connect-src 'none'",
      "frame-src 'none'",
      "form-action 'none'",
      "base-uri 'none'",
    ].join('; ')

    /**
     * 演示运行时的 CSP（R-98 / 提案 0097）：页面自己的内联脚本 / 样式与 `data:` 图放行，
     * 联网（connect-src）/ 表单提交 / 嵌套 frame / `<base>` 仍然全禁；没有 `unsafe-eval`，
     * 所以 eval / new Function 也跑不了。页面脚本只能改自己的 DOM。
     */
    const UI_PREVIEW_CSP_DEMO = [
      "default-src 'none'",
      "script-src 'unsafe-inline'",
      "style-src 'unsafe-inline'",
      'img-src data:',
      'font-src data:',
      "media-src 'none'",
      "connect-src 'none'",
      "frame-src 'none'",
      "form-action 'none'",
      "base-uri 'none'",
    ].join('; ')

    /** 元素树里跳过的标签（不可标注、也不该出现在树里）。 */
    const UI_TREE_SKIP_TAGS = ['script', 'style', 'link', 'meta', 'title', 'head', 'base', 'noscript']

    /** 预览里需要移除的标签（纵深防御；CSP 之外再清一遍）。 */
    const UI_PREVIEW_FORBID_TAGS = ['script', 'base']

    /** 演示运行时只清 `<base>`：脚本要留着给页面自己跑（CSP 已把联网 / 表单全禁）。 */
    const UI_PREVIEW_FORBID_TAGS_DEMO = ['base']

    /**
     * 运行时归一（R-98）：只认 `'demo'`，其余（缺省 / 坏值）一律按**标注运行时**——
     * 老调用点不传这个参数时行为与 v0.90.2 完全一致，不需要逐个改。
     * @param {unknown} runtime
     * @returns {'annotate' | 'demo'}
     */
    function uiRuntimeOf(runtime) {
      return uiAsString(runtime) === UI_RUNTIME_DEMO ? UI_RUNTIME_DEMO : UI_RUNTIME_ANNOTATE
    }

    /**
     * `iframe` 的 sandbox 值（R-98；纯函数，探针直接断言）。
     *
     * 两种运行时**互斥**，这是整个方案的安全边界：
     *  - 标注 = `allow-same-origin`（不给 allow-scripts）：父页面读得到 contentDocument，页面脚本跑不了；
     *  - 演示 = `allow-scripts`（不给 allow-same-origin）：脚本真跑，但帧是不透明源，读不到父页面也读不到自己以外的 DOM。
     * @param {unknown} runtime
     * @returns {string}
     */
    function uiPreviewSandboxOf(runtime) {
      return uiRuntimeOf(runtime) === UI_RUNTIME_DEMO ? 'allow-scripts' : 'allow-same-origin'
    }

    function uiAsString(value) {
      return typeof value === 'string' ? value : ''
    }

    function uiIsObject(value) {
      return value !== null && typeof value === 'object' && !Array.isArray(value)
    }

    /** 小写 kebab-case（与服务端 PAGE_ID_PATTERN 同值；用于页面 id / data-vs-id / 旁注 id）。 */
    const UI_KEBAB_PATTERN = /^[a-z0-9][a-z0-9-]*$/

    function isUiKebab(value) {
      return typeof value === 'string' && value.length > 0 && value.length <= 64 && UI_KEBAB_PATTERN.test(value)
    }

    /** 页面标题：`<title>` 内容；缺失回退空串（由 View 回退文件名）。 */
    function uiPageTitleOf(html) {
      const match = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(uiAsString(html))
      if (match === null) return ''
      return match[1].replace(/\s+/g, ' ').trim().slice(0, 200)
    }

    /**
     * 标记文本（R-102 / 提案 0101）：剥掉 HTML 注释与 `<script>` / `<style>` 的**内容**（标签本身留着）。
     *
     * 只给「按文本找属性」的调用方用：CSS 里的 `[data-vs-id="x"]`、脚本里的字符串、注释掉的旧元素
     * 都不是页面里的元素，不能被算成 `data-vs-id` 声明——否则一边误报重复，一边让悬空判定失效。
     * 纯字符串处理、不抛错：坏输入按空串 / 原样降级（INV-3）。
     * @param {unknown} html
     * @returns {string}
     */
    function uiMarkupSourceOf(html) {
      return uiAsString(html)
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    }

    /**
     * 页面里声明的全部 data-vs-id（含重复项，调用方据此报重复 / 算悬空）。
     * 只认标签 / 属性区里的声明：`<style>` / `<script>` 内容与 HTML 注释不计（R-102 / 提案 0101）。
     */
    function uiElementIdsOf(html) {
      const source = uiMarkupSourceOf(html)
      const ids = []
      const pattern = /data-vs-id\s*=\s*("([^"]*)"|'([^']*)')/gi
      let match
      while ((match = pattern.exec(source)) !== null) {
        ids.push(uiAsString(match[2] !== undefined ? match[2] : match[3]))
      }
      return ids
    }

    /**
     * 设计说明归一化（R-99 / 提案 0098）：纯函数，坏形状降级为 null（不抛）。
     * 说明是给画布只读渲染的旁路数据：不进入页面 DOM、不参与元素树 / 悬空判定。
     * @param {unknown} raw
     * @returns {{ format: string, page: string, summary: string, blocks: Array<{id: string, heading: string, body: string}>, baseHtmlDigest: string, stale: boolean } | null}
     */
    function uiNormalizeNotes(raw) {
      if (!uiIsObject(raw)) return null
      if (uiAsString(raw.format) !== UI_NOTES_FORMAT) return null
      const blocks = []
      for (const item of Array.isArray(raw.blocks) ? raw.blocks : []) {
        if (!uiIsObject(item)) continue
        const heading = uiAsString(item.heading)
        const body = uiAsString(item.body)
        if (heading.trim() === '' && body.trim() === '') continue
        blocks.push({ id: uiAsString(item.id), heading, body })
      }
      return {
        format: UI_NOTES_FORMAT,
        page: uiAsString(raw.page),
        summary: uiAsString(raw.summary),
        blocks,
        baseHtmlDigest: uiAsString(raw.baseHtmlDigest),
        stale: raw.stale === true,
      }
    }

    /** 说明块数（页态头 chip / 面板头用）。 */
    function uiNotesCountOf(notes) {
      return uiIsObject(notes) && Array.isArray(notes.blocks) ? notes.blocks.length : 0
    }

    /** 说明是否与当前页面版本脱节：有 baseHtmlDigest 且与页面摘要不一致。 */
    function uiNotesStaleOf(notes, pageDigest) {
      if (!uiIsObject(notes)) return false
      const base = uiAsString(notes.baseHtmlDigest)
      const digest = uiAsString(pageDigest)
      return base !== '' && digest !== '' && base !== digest
    }
    /** 页面比例声明的上限（宽 / 高各自的最大整数；防 999:1 这种把页面压成一条线）。 */
    const UI_RATIO_MAX = 64

    /**
     * 页面比例声明（R-95 / 提案 0094）：`<html data-vs-ratio="16:9">`。
     *
     * 只认 `<html>` 上的属性（body 上写了不算——页面壳的形状是整页的，不是某一块的）。
     * `auto` / 缺省 / 空串 = **未声明**（declared=false），画布回落到量测口径；写错 = declared 但 ratio=0，
     * 调用方按未声明渲染并给一条非阻断问题码（`BAD_RATIO`）。
     *
     * @param {string} html
     * @returns {{ declared: boolean, ratio: number, raw: string }} ratio = 宽 / 高（16:9 → 1.78）
     */
    function uiPageRatioOf(html) {
      const tag = /<html\b([^>]*)>/i.exec(uiAsString(html))
      if (tag === null) return { declared: false, ratio: 0, raw: '' }
      const attr = /\bdata-vs-ratio\s*=\s*("([^"]*)"|'([^']*)')/i.exec(tag[1])
      if (attr === null) return { declared: false, ratio: 0, raw: '' }
      const raw = uiAsString(attr[2] !== undefined ? attr[2] : attr[3]).trim()
      if (raw === '' || raw.toLowerCase() === 'auto') return { declared: false, ratio: 0, raw }
      const match = /^(\d{1,2})\s*:\s*(\d{1,2})$/.exec(raw)
      if (match === null) return { declared: true, ratio: 0, raw }
      const width = Number(match[1])
      const height = Number(match[2])
      if (!(width >= 1 && width <= UI_RATIO_MAX) || !(height >= 1 && height <= UI_RATIO_MAX)) {
        return { declared: true, ratio: 0, raw }
      }
      return { declared: true, ratio: width / height, raw }
    }

    /**
     * 页面规范问题（只读、非阻断）：错误级 = 会破坏预览 / 标注；警告级 = 规范建议。
     * @param {string} html
     * @returns {Array<{ code: string, level: 'error'|'warning', message: string }>}
     */
    function uiPageProblemList(html) {
      const source = uiAsString(html)
      const problems = []
      const add = (code, level, message) => problems.push({ code, level, message })
      if (source.trim() === '') return [{ code: 'EMPTY', level: 'error', message: '页面文件是空的。' }]
      if (source.length > UI_LIMITS.htmlBytes) {
        add('TOO_LARGE', 'error', '页面超过单文件上限（512 KB）：拆成更小的页面。')
      }
      if (!/^\s*<!doctype\s+html/i.test(source)) add('NO_DOCTYPE', 'warning', '缺 <!doctype html>：浏览器会按怪异模式渲染。')
      if (!/<html[\s>]/i.test(source)) add('NO_HTML', 'error', '缺 <html> 根元素：这不是一份完整 HTML 页面。')
      if (!/<head[\s>]/i.test(source)) add('NO_HEAD', 'warning', '缺 <head>：样式与标题应放在这里。')
      if (uiPageTitleOf(source) === '') add('NO_TITLE', 'warning', '缺 <title>：清单里会回退显示文件名。')
      const ratio = uiPageRatioOf(source)
      if (ratio.declared && !(ratio.ratio > 0)) {
        add('BAD_RATIO', 'warning', 'data-vs-ratio 不是合法比例（用 16:9 这类「宽:高」，或 auto）：已按未声明处理。')
      }
      // R-98 起 <script> 不是错误（提案 0097）：演示运行时真执行，标注运行时剥离 + 提示。
      // 仍是"提示级"而不是静默：作者要清楚脚本只在演示态生效，标注面看到的是没有脚本的页面。
      if (/<script[\s>]/i.test(source)) {
        add('HAS_SCRIPT', 'warning', '页面里有 <script>：只在「演示」运行时执行；标注运行时（元素树 / 旁注）会剥离它，页面照常可标注。')
      }
      for (const tag of ['base', 'iframe', 'object', 'embed']) {
        if (new RegExp('<' + tag + '[\\s>]', 'i').test(source)) {
          add('HAS_' + tag.toUpperCase(), 'error', '页面里有 <' + tag + '>：预览会拦截，也不属于 ui-html/v1 规范。')
        }
      }
      if (/(?:src|href)\s*=\s*("|')\s*(?:https?:)?\/\//i.test(source)) {
        add('HAS_EXTERNAL', 'warning', '页面引用了外部资源（http / https）：预览不联网，图片请用 data: URI。')
      }
      if (/(?:src|href)\s*=\s*("|')\s*(?:\.{0,2}\/|[a-z0-9_-]+\.(?:css|js))/i.test(source) && !/(?:src|href)\s*=\s*("|')\s*data:/i.test(source)) {
        add('HAS_RELATIVE', 'warning', '页面引用了相对路径资源：预览只认内联样式与 data: URI。')
      }
      const ids = uiElementIdsOf(source)
      if (ids.length === 0) {
        add('NO_IDS', 'warning', '页面里没有任何 data-vs-id：所有元素都无法标注。')
      }
      const seen = new Set()
      const duplicated = new Set()
      for (const id of ids) {
        if (!isUiKebab(id)) {
          add('BAD_ID', 'error', 'data-vs-id 必须是小写 kebab-case：' + (id === '' ? '(空串)' : id) + '。')
          continue
        }
        if (seen.has(id)) duplicated.add(id)
        seen.add(id)
      }
      for (const id of duplicated) add('DUPLICATE_ID', 'error', 'data-vs-id 重复：' + id + '（全页唯一才能稳定标注）。')
      // 场景（R-100 / 提案 0099）：变体 / 覆盖层的写法问题也在页面问题列表里，级别由 scene.js 判定；
      // 坏场景不阻断页面读取 / 标注（页面仍按默认场景打开）。
      for (const issue of uiSceneIssuesOf(source)) add(issue.code, issue.level, issue.message)
      return problems
    }

    /**
     * 预览加固（不写盘）：按运行时决定「清哪些标签 + 注哪套 CSP」，在 <head> 里注入。
     * 用字符串处理而不是 DOMParser，是为了不重排 AI 写的 HTML、也便于 Node 探针直接断言。
     *
     *  - 标注运行时（缺省）：移除 `<script>` / `<base>` + `script-src 'none'`（v0.90.2 行为不变）；
     *  - 演示运行时：只清 `<base>`，脚本留给页面跑，CSP 换成 `script-src 'unsafe-inline'`（仍禁联网 / 表单 / frame）。
     * @param {string} html
     * @param {unknown} [runtime] 'annotate'（缺省）| 'demo'
     * @returns {string}
     */
    function uiPreviewHtmlOf(html, runtime) {
      const demo = uiRuntimeOf(runtime) === UI_RUNTIME_DEMO
      const csp = demo ? UI_PREVIEW_CSP_DEMO : UI_PREVIEW_CSP
      if (demo) {
        // 演示：只清 <base>（页面脚本要留着跑；CSP 已经把联网 / 表单 / frame 关掉）。
      }
      let source = uiAsString(html)
      for (const tag of demo ? UI_PREVIEW_FORBID_TAGS_DEMO : UI_PREVIEW_FORBID_TAGS) {
        source = source.replace(new RegExp('<' + tag + '\\b[^>]*>[\\s\\S]*?<\\/' + tag + '\\s*>', 'gi'), '')
        source = source.replace(new RegExp('<' + tag + '\\b[^>]*\\/?>', 'gi'), '')
      }
      const meta = '<meta http-equiv="Content-Security-Policy" content="' + csp + '">'
      if (/<head[^>]*>/i.test(source)) return source.replace(/<head[^>]*>/i, (tag) => tag + meta)
      if (/<html[^>]*>/i.test(source)) return source.replace(/<html[^>]*>/i, (tag) => tag + '<head>' + meta + '</head>')
      return '<!doctype html><head>' + meta + '</head>' + source
    }

    /** 旁注 id 生成：`a-` + 现有最大编号 + 1（确定性，便于探针与 git diff）。 */
    function uiNextAnnotationId(items) {
      const list = Array.isArray(items) ? items : []
      let max = 0
      for (const item of list) {
        const match = /^a-(\d+)$/.exec(uiAsString(item?.id))
        if (match !== null) max = Math.max(max, Number(match[1]))
      }
      return 'a-' + String(max + 1)
    }

    /** 旁注计数（清单 / 页头徽标用）。 */
    function uiAnnotationCountsOf(items) {
      const list = Array.isArray(items) ? items : []
      let open = 0
      for (const item of list) {
        if (uiAsString(item?.status) === UI_STATUS_OPEN) open += 1
      }
      return { count: list.length, open }
    }

    /**
     * 悬空判定：target / parent 指向的 data-vs-id 已不在页面里。
     * 悬空条目不删除（保留原提示词，让用户决定重挂或删掉）。
     *
     * **只判 `open` 条目**（v0.61.2）：`done` 条目的目标消失多半是用户自己把元素删了
     * （删元素前先标完成是常规操作），再报「悬空 / 先问用户」只会让用户去重挂一条早就做完的标注。
     * @param {Array<Record<string, any>>} items
     * @param {Iterable<string>} ids 页面当前全部 data-vs-id（含合成 body）
     */
    function uiDanglingItems(items, ids) {
      const known = new Set(ids)
      const list = Array.isArray(items) ? items : []
      return list.filter((item) => {
        if (uiAsString(item?.status) === UI_STATUS_DONE) return false
        const key = uiAsString(item?.kind) === UI_KIND_INSERT ? uiAsString(item?.parent) : uiAsString(item?.target)
        return key !== '' && !known.has(key)
      })
    }

    /**
     * 单页当前用于渲染 / 判定的 html（R-69 / 提案 0065）。
     *
     * 只看有没有 `page`，**不看 `status`**：重新载入 / 切页时 ViewModel 会把上一版 `page` 留在 `item` 里，
     * 这段时间继续用它渲染预览、算悬空 / 页面问题，否则空串会让预览闪白、所有标注瞬间「悬空」、
     * 页面问题变成「页面文件是空的」——每次刷新都先弹几条假横幅再收掉。
     * @param {{ page?: { html?: string } } | null | undefined} item
     * @returns {string}
     */
    function uiPageHtmlOf(item) {
      const record = uiIsObject(item) ? item : null
      const page = record === null ? null : record.page
      return page === null || page === undefined ? '' : uiAsString(page.html)
    }

    /** 空旁注文档（首次打开没有文件时用）。 */
    function uiEmptyAnnotations(pageId, htmlDigest) {
      return {
        format: UI_ANNOTATIONS_FORMAT,
        page: pageId,
        baseHtmlDigest: uiAsString(htmlDigest),
        updatedAt: '',
        items: [],
      }
    }

    /**
     * 旁注文档归一化（读面已由 host 校验；这里防手工改坏 / 旧字段，失败按空文档降级）。
     * @param {unknown} raw
     * @param {string} pageId
     * @param {string} htmlDigest
     */
    function uiNormalizeAnnotations(raw, pageId, htmlDigest) {
      const record = uiIsObject(raw) ? raw : null
      const items = []
      if (record !== null && Array.isArray(record.items)) {
        for (const item of record.items) {
          if (!uiIsObject(item)) continue
          const id = uiAsString(item.id)
          const kind = uiAsString(item.kind)
          if (!isUiKebab(id)) continue
          if (kind !== UI_KIND_PROMPT && kind !== UI_KIND_INSERT) continue
          const status = uiAsString(item.status) === UI_STATUS_DONE ? UI_STATUS_DONE : UI_STATUS_OPEN
          const prompt = uiAsString(item.prompt).slice(0, UI_LIMITS.prompt)
          const createdAt = uiAsString(item.createdAt)
          if (kind === UI_KIND_INSERT) {
            const parent = uiAsString(item.parent)
            if (!isUiKebab(parent)) continue
            items.push({
              id,
              kind,
              parent,
              index: Number.isInteger(item.index) && item.index >= 0 ? item.index : 0,
              component: uiAsString(item.component),
              prompt,
              status,
              createdAt,
            })
            continue
          }
          const target = uiAsString(item.target)
          if (!isUiKebab(target)) continue
          items.push({ id, kind, target, prompt, status, createdAt })
        }
      }
      return {
        format: UI_ANNOTATIONS_FORMAT,
        page: pageId,
        baseHtmlDigest: uiAsString(record?.baseHtmlDigest) || uiAsString(htmlDigest),
        updatedAt: uiAsString(record?.updatedAt),
        items,
      }
    }

    /** 为某个元素写 / 更新提示词（同 target 的 prompt 条只有一条；没有就新增）。 */
    function uiUpsertPrompt(items, target, prompt, nowIso) {
      const list = Array.isArray(items) ? items : []
      const text = uiAsString(prompt).slice(0, UI_LIMITS.prompt)
      const index = list.findIndex((item) => item.kind === UI_KIND_PROMPT && item.target === target)
      if (index >= 0) {
        const next = list.slice()
        next[index] = { ...next[index], prompt: text }
        if (text === '') next.splice(index, 1)
        return next
      }
      if (text === '') return list.slice()
      return list.concat([{
        id: uiNextAnnotationId(list),
        kind: UI_KIND_PROMPT,
        target,
        prompt: text,
        status: UI_STATUS_OPEN,
        createdAt: uiAsString(nowIso) || new Date().toISOString(),
      }])
    }

    /** 插入一条占位旁注（拖组件库 / 点组件时调用）。 */
    function uiAddInsert(items, input, nowIso) {
      const list = Array.isArray(items) ? items : []
      const parent = uiAsString(input?.parent)
      const component = uiAsString(input?.component)
      if (!isUiKebab(parent) || component === '') return list.slice()
      const index = Number.isInteger(input?.index) && input.index >= 0 ? input.index : 0
      return list.concat([{
        id: uiNextAnnotationId(list),
        kind: UI_KIND_INSERT,
        parent,
        index,
        component,
        prompt: uiAsString(input?.prompt).slice(0, UI_LIMITS.prompt),
        status: UI_STATUS_OPEN,
        createdAt: uiAsString(nowIso) || new Date().toISOString(),
      }])
    }

    /** 改单条旁注的提示词（空串 = 删除该条）。 */
    function uiSetPrompt(items, id, prompt) {
      const list = Array.isArray(items) ? items : []
      const text = uiAsString(prompt).slice(0, UI_LIMITS.prompt)
      if (text === '') return list.filter((item) => item.id !== id)
      return list.map((item) => (item.id === id ? { ...item, prompt: text } : item))
    }

    /** 改单条旁注状态（open ↔ done）。 */
    function uiSetStatus(items, id, status) {
      const next = status === UI_STATUS_DONE ? UI_STATUS_DONE : UI_STATUS_OPEN
      return (Array.isArray(items) ? items : []).map((item) => (item.id === id ? { ...item, status: next } : item))
    }

    /** 删除单条旁注。 */
    function uiRemoveItem(items, id) {
      return (Array.isArray(items) ? items : []).filter((item) => item.id !== id)
    }

    /** 组件名（未知 id 原样返回，不丢用户数据）。 */
    function uiComponentLabelOf(id) {
      const found = UI_COMPONENT_LIST.find((component) => component.id === id)
      return found === undefined ? uiAsString(id) : found.label
    }

    /** 组件默认提示词。 */
    function uiComponentPromptOf(id) {
      const found = UI_COMPONENT_LIST.find((component) => component.id === id)
      return found === undefined ? '' : found.prompt
    }

    /** 元素节点的标签名（DOM 元素 / 纯对象都认）。 */
    function uiTagOf(node) {
      const tag = uiAsString(node?.tagName) || uiAsString(node?.nodeName)
      return tag.toLowerCase()
    }

    /** 元素节点的 data-vs-id（DOM 走 getAttribute；纯对象读 attrs）。 */
    function uiVsIdOf(node) {
      if (node === null || node === undefined) return ''
      if (typeof node.getAttribute === 'function') {
        const value = node.getAttribute('data-vs-id')
        return uiAsString(value)
      }
      return uiAsString(node.attrs?.['data-vs-id'])
    }

    /** 元素节点的 class（DOM 是字符串；纯对象读 className）。 */
    function uiClassOf(node) {
      const value = node?.className
      return typeof value === 'string' ? value.split(/\s+/).filter(Boolean).slice(0, 2).join('.') : ''
    }

    /** 元素节点直接文本（只取直接子文本，避免每行都重复父节点的整段文字）。 */
    function uiDirectTextOf(node) {
      const value = node?.textContent
      if (typeof value === 'string') return value.replace(/\s+/g, ' ').trim().slice(0, 60)
      return ''
    }

    /** 元素子节点（跳过文本节点；DOM 的 children 已经是元素集合）。 */
    function uiElementChildrenOf(node) {
      const raw = node?.children
      if (raw === null || raw === undefined) return []
      const list = Array.isArray(raw) ? raw : Array.from(raw)
      return list.filter((child) => child !== null && typeof child === 'object' && (child.nodeType === undefined || child.nodeType === 1))
    }

    /** 纯对象 / DOM 的递归子元素搜索（真实 DOM 优先 querySelectorAll，零依赖、不拼选择器）。 */
    function uiFindDialogOf(root, overlayId) {
      const target = uiAsString(overlayId)
      if (target === '' || root === null || root === undefined) return null
      const fromList = (list) => {
        let found = null
        for (const node of Array.isArray(list) ? list : Array.from(list)) {
          if (found !== null) break
          if (uiTagOf(node) === 'dialog' && uiSceneAttrOf(node, 'data-vs-overlay') === target) return node
          found = uiFindDialogOf(node, target)
        }
        return found
      }
      if (typeof root.querySelectorAll === 'function') {
        const all = root.querySelectorAll('dialog[data-vs-overlay]')
        for (const node of Array.from(all)) {
          if (uiSceneAttrOf(node, 'data-vs-overlay') === target) return node
        }
        return null
      }
      return fromList(uiElementChildrenOf(root))
    }

    /**
     * 元素树投影：从 document.body（或等价纯对象）递归出可渲染的行。
     * 行里保留 `element` 引用（真实 DOM 时要按 vsId 反查 / 挂高亮），探针里就是纯对象。
     * body 没有 data-vs-id 时给合成 id `body`（占位插入的 parent 用它）。
     *
     * R-100 起按场景投影：`data-vs-variant` 不匹配当前场景的子树不进树；没打开的 <dialog> 不进树；
     * 打开覆盖层时树根 = 那个 dialog（树只显示「当前场景 + 当前覆盖层」，避免看不见的节点）。
     * @param {{ body?: any } | any} documentLike
     * @param {{ scene?: { axes?: Record<string, string>, overlay?: string } | null, overlay?: string }} [options]
     * @returns {{ rows: Array<Record<string, any>>, ids: string[] }}
     */
    function uiBuildPageTree(documentLike, options) {
      const rows = []
      const ids = []
      const settings = uiIsObject(options) ? options : {}
      const scene = uiIsObject(settings.scene) ? settings.scene : null
      const openOverlay = uiAsString(settings.overlay) !== '' ? uiAsString(settings.overlay) : uiAsString(scene?.overlay)
      const body = documentLike?.body ?? documentLike
      if (body === null || body === undefined || typeof body !== 'object') return { rows, ids }
      const root = openOverlay === '' ? body : uiFindDialogOf(body, openOverlay)
      if (root === null) return { rows, ids }
      const walk = (node, depth, parentVsId, indexInParent, inheritedVariant, inheritedOverlay) => {
        const tag = uiTagOf(node)
        if (tag === '' || UI_TREE_SKIP_TAGS.includes(tag)) return
        // 场景隐藏区域不进树；未打开的覆盖层也不进树（它们仍在 HTML 里，旁注悬空判定另扫全文件）。
        if (uiSceneHiddenOf(node, scene)) return
        const ownOverlay = uiSceneAttrOf(node, 'data-vs-overlay')
        if (tag === 'dialog' && ownOverlay !== '' && ownOverlay !== openOverlay) return
        if (openOverlay === '' && tag === 'dialog' && ownOverlay !== '') return
        const variantRaw = uiSceneAttrOf(node, 'data-vs-variant') || inheritedVariant
        const overlayId = ownOverlay || inheritedOverlay
        const vsId = uiVsIdOf(node) || (depth === 0 && openOverlay === '' ? 'body' : '')
        const row = {
          key: parentVsId + '/' + String(indexInParent) + ':' + tag + (vsId === '' ? '' : '#' + vsId),
          tag,
          vsId,
          parentVsId,
          index: indexInParent,
          depth,
          className: uiClassOf(node),
          text: uiDirectTextOf(node),
          // 跨页记号（R-94）：DOM 上的 data-vs-nav，树行 / 选中卡据此显示「去哪儿」。
          nav: uiNavOf(node),
          // 所在场景（R-100）：最近的变体声明与覆盖层；标注面板徽标 / 探针用。
          scene: variantRaw,
          overlay: overlayId,
          element: node,
        }
        rows.push(row)
        if (vsId !== '') ids.push(vsId)
        const children = uiElementChildrenOf(node)
        for (let index = 0; index < children.length; index += 1) {
          walk(children[index], depth + 1, vsId, index, variantRaw, overlayId)
        }
      }
      walk(root, 0, '', 0, '', '')
      return { rows, ids }
    }

    /** 按 data-vs-id 找树行（body 合成 id 也认）。 */
    function uiRowOfVsId(rows, vsId) {
      const target = uiAsString(vsId)
      for (const row of Array.isArray(rows) ? rows : []) {
        if (row.vsId === target) return row
      }
      return null
    }

    /**
     * 插入位置归一：父元素内第 index 个元素之前；越界按追加。
     * @param {Array<Record<string, any>>} rows
     * @param {string} parentVsId
     * @param {number} index
     * @returns {{ parent: string, index: number }}
     */
    function uiInsertPositionOf(rows, parentVsId, index) {
      const parent = uiAsString(parentVsId)
      const children = (Array.isArray(rows) ? rows : []).filter((row) => row.parentVsId === parent)
      const max = children.length
      const value = Number.isInteger(index) && index >= 0 ? Math.min(index, max) : max
      return { parent, index: value }
    }

    /**
     * 聚焦范围（提案 0069 / R-73）：目标元素自身 + 全部后代的 `data-vs-id`。
     *
     * 判定优先用**活的 DOM 引用**（`row.element` + `contains`）：页面里的无 id 中间容器会让
     * `parentVsId` 链断掉（子元素的 parentVsId 变成 `''`），纯链式过滤会把仍在范围内的行误判成「范围外」。
     * 没有 DOM（探针里的纯对象）才退回链式过滤。
     *
     * @param {Array<Record<string, any>>} rows `uiBuildPageTree` 的行
     * @param {string} vsId 聚焦元素的 data-vs-id（`body` 也可，调用方负责不许聚焦 body）
     * @returns {string[]} 范围内的 id（不含空 id 的行）
     */
    function uiSubtreeIdsOf(rows, vsId) {
      const list = Array.isArray(rows) ? rows : []
      const target = uiAsString(vsId)
      if (target === '') return []
      const root = uiRowOfVsId(list, target)
      if (root === null) return []
      const rootElement = root.element
      const canContain = rootElement !== null && rootElement !== undefined && typeof rootElement.contains === 'function'
      const out = [target]
      if (canContain) {
        for (const row of list) {
          if (row.vsId === '' || row === root) continue
          const element = row.element
          if (element !== null && element !== undefined && rootElement.contains(element)) out.push(row.vsId)
        }
        return out
      }
      // 没有 DOM 引用（探针 / 极端降级）：按 parentVsId 链往下走（范围里始终包含目标自己）。
      const queue = [target]
      while (queue.length > 0) {
        const current = queue.shift()
        for (const row of list) {
          if (row.parentVsId !== current) continue
          if (row.vsId === '') continue
          out.push(row.vsId)
          queue.push(row.vsId)
        }
      }
      return out
    }

    // ==== src/client/capabilities/sketches/model/page-tree.js ====
    /**
     * dsh-vibe-studio — sketches 能力 Model：页面目录树（client，R-92 / 提案 0091 路径 C）
     *
     * 唯一事实源：项目内 `.vibe-studio/sketch/index.json`（`ui-html-index/v1`）的 `parents` 扁平映射：
     *   parents[<子页 id>] = <父页 id>；没有登记 = 一级页。
     *
     * 纪律（INV-1）：建树 / 环检测 / 深度上限 / 同级排序只在这里；host 只做 envelope，View 只按行渲染。
     * 目录是**展示数据**：页面 id、旁注、`htmlDigest`、删除与发送协议都不因它改变。
     * 坏边（父页不存在 / 自环 / 成环 / 超深）只丢那一条，页面按一级显示，不隐藏、不报错。
     */

    /** 目录树深度上限（防御坏数据；正常 UI 到 3~4 层已经很多）。 */
    const UI_PAGE_TREE_MAX_DEPTH = 8

    /** 同级排序键：标题优先，缺标题回退 id（不按 mtime，目录顺序要稳定）。 */
    function uiPageSortKeyOf(page) {
      const title = uiAsString(page?.title).trim()
      return title === '' ? uiAsString(page?.id) : title
    }

    /** 同级比较：标题（中文 collation）→ id 兜底，保证同标题也能稳定排序。 */
    function uiComparePageRows(left, right) {
      const byTitle = uiPageSortKeyOf(left).localeCompare(uiPageSortKeyOf(right), 'zh')
      if (byTitle !== 0) return byTitle
      return uiAsString(left?.id).localeCompare(uiAsString(right?.id))
    }

    /**
     * 由清单 + parents 建目录树。
     * @param {Array<Record<string, any>>} pages 清单条目（id / title / ...）
     * @param {Record<string, string>} parents 子页 id → 父页 id
     * @returns {{ roots: Array<{ id: string, page: Record<string, any>, depth: number, children: Array<any> }> }}
     */
    function uiPageTreeOf(pages, parents) {
      const rows = Array.isArray(pages) ? pages : []
      const pageById = new Map()
      for (const page of rows) {
        const id = uiAsString(page?.id)
        if (!isUiKebab(id) || pageById.has(id)) continue
        pageById.set(id, page)
      }
      // 只保留两端都在清单里的边；父页不存在 = 这条边无效（页面按一级，不隐藏）。
      const effective = {}
      if (uiIsObject(parents)) {
        for (const [child, parent] of Object.entries(parents)) {
          if (!isUiKebab(child) || !isUiKebab(parent) || child === parent) continue
          if (!pageById.has(child) || !pageById.has(parent)) continue
          effective[child] = parent
        }
      }
      const ids = [...pageById.keys()].sort()
      // 成环：按 id 排序依次走父链，回到自己就丢掉**起点**这条边（确定性，不整份目录失败）。
      for (const id of ids) {
        const seen = new Set([id])
        let current = effective[id]
        let guard = 0
        while (typeof current === 'string' && guard <= ids.length) {
          if (seen.has(current)) {
            delete effective[id]
            break
          }
          seen.add(current)
          current = effective[current]
          guard += 1
        }
      }
      // 深度上限：超深的节点自己升为一级页（避免递归渲染 / 数据异常把面板拖死）。
      for (const id of ids) {
        let depth = 0
        let current = id
        const seen = new Set([id])
        while (effective[current] !== undefined && depth <= UI_PAGE_TREE_MAX_DEPTH) {
          depth += 1
          if (depth > UI_PAGE_TREE_MAX_DEPTH) break
          current = effective[current]
          if (seen.has(current)) break
          seen.add(current)
        }
        if (depth > UI_PAGE_TREE_MAX_DEPTH) delete effective[id]
      }
      const childrenOf = new Map()
      for (const id of ids) childrenOf.set(id, [])
      const roots = []
      for (const id of ids) {
        const parent = effective[id]
        if (parent === undefined) roots.push(id)
        else childrenOf.get(parent).push(id)
      }
      const sortIds = (list) => list.slice().sort((left, right) => uiComparePageRows(pageById.get(left), pageById.get(right)))
      const build = (id, depth) => ({
        id,
        page: pageById.get(id),
        depth,
        children: sortIds(childrenOf.get(id)).map((child) => build(child, depth + 1)),
      })
      return { roots: sortIds(roots).map((id) => build(id, 0)) }
    }

    /**
     * 把树摊平成可见行（折叠的分组不展开子页）；View 按 `depth` 缩进、按 `childCount` 画折叠箭头。
     * @param {{ roots?: Array<any> } | null} tree
     * @param {Record<string, boolean>} collapsed 分组 id → 是否折叠
     * @returns {Array<{ id: string, page: Record<string, any>, depth: number, childCount: number, collapsed: boolean }>}
     */
    function uiPageRowsOf(tree, collapsed) {
      const collapsedIds = new Set()
      if (uiIsObject(collapsed)) {
        for (const [id, value] of Object.entries(collapsed)) {
          if (value === true && isUiKebab(id)) collapsedIds.add(id)
        }
      }
      const rows = []
      const walk = (nodes) => {
        for (const node of Array.isArray(nodes) ? nodes : []) {
          const childCount = Array.isArray(node?.children) ? node.children.length : 0
          const isCollapsed = collapsedIds.has(uiAsString(node?.id))
          rows.push({ id: uiAsString(node?.id), page: node?.page, depth: Number.isInteger(node?.depth) ? node.depth : 0, childCount, collapsed: isCollapsed })
          if (!isCollapsed) walk(node?.children)
        }
      }
      walk(uiIsObject(tree) ? tree.roots : [])
      return rows
    }

    /**
     * 当前页的祖先链（根 → 直接父级，不含当前页）；用于页态面包屑。
     * 未知页 / 链断在缺页处就停；不猜。
     * @param {string} pageId
     * @param {Array<Record<string, any>>} pages
     * @param {Record<string, string>} parents
     * @returns {Array<{ id: string, title: string }>}
     */
    function uiPageTrailOf(pageId, pages, parents) {
      const id = uiAsString(pageId)
      const rows = Array.isArray(pages) ? pages : []
      const pageById = new Map()
      for (const page of rows) {
        const rowId = uiAsString(page?.id)
        if (isUiKebab(rowId) && !pageById.has(rowId)) pageById.set(rowId, page)
      }
      if (!isUiKebab(id) || !pageById.has(id) || !uiIsObject(parents)) return []
      const trail = []
      const seen = new Set([id])
      let current = parents[id]
      while (typeof current === 'string' && trail.length < UI_PAGE_TREE_MAX_DEPTH) {
        if (!isUiKebab(current) || seen.has(current) || !pageById.has(current)) break
        seen.add(current)
        const parent = pageById.get(current)
        trail.push({ id: current, title: uiAsString(parent?.title).trim() === '' ? current : uiAsString(parent.title) })
        current = parents[current]
      }
      return trail.reverse()
    }

    // ==== src/client/capabilities/sketches/model/page-status.js ====
    /**
     * dsh-vibe-studio — client Model：页面状态投影（R-93 / 提案 0092 路径 A）
     *
     * 唯一事实源：项目内 `.vibe-studio/sketch/index.json` 的 `statuses` 扁平映射：
     *   statuses[<页面 id>] = aligned | upgrade | new | draft | obsolete；没有键 = 未标注。
     *
     * 纪律（INV-1）：状态校验 / 单页状态 / 计数 / 按状态筛选 / 主树剔除 obsolete 只在这里；
     * host 只做 envelope，View 只按投影渲染。状态是**展示数据**：不碰页面 id / 旁注 / digest /
     * 保存 / 删除 / 发送协议，也不向上汇总、不自动推断。
     */

    /** 单页状态：只认枚举值，其余（缺键 / 未知 / 坏值）一律当未标注。 */
    function uiPageStatusOf(page) {
      const value = uiAsString(page?.status)
      return UI_PAGE_STATUS_VALUES.includes(value) ? value : ''
    }

    /** 状态定义（徽标 title / 页脚说明共用）；未标注给 null。 */
    function uiPageStatusEntryOf(status) {
      const value = uiAsString(status)
      return UI_PAGE_STATUS_LIST.find((entry) => entry.id === value) ?? null
    }

    /** 状态中文名；未标注回「未标注」，未知值回空串（调用方不画徽标）。 */
    function uiPageStatusLabelOf(status) {
      const value = uiAsString(status)
      if (value === '' || value === UI_PAGE_STATUS_UNSET) return UI_PAGE_STATUS_UNSET_LABEL
      return uiPageStatusEntryOf(value)?.label ?? ''
    }

    /** 状态定义长句；未标注说明「还没分类」，未知值回空串。 */
    function uiPageStatusDefinitionOf(status) {
      const value = uiAsString(status)
      if (value === '' || value === UI_PAGE_STATUS_UNSET) return '还没分类；旧页面迁移前默认'
      return uiPageStatusEntryOf(value)?.definition ?? ''
    }

    /**
     * 计数：`all` = 清单全部页面，`unset` = 没有状态的页面，其余按五个状态。
     * 计数只做展示，不改变目录顺序。
     * @param {Array<Record<string, any>>} pages
     * @returns {Record<string, number>}
     */
    function uiPageStatusCountsOf(pages) {
      const counts = { all: 0, unset: 0 }
      for (const entry of UI_PAGE_STATUS_VALUES) counts[entry] = 0
      for (const page of Array.isArray(pages) ? pages : []) {
        counts.all += 1
        const status = uiPageStatusOf(page)
        if (status === '') counts.unset += 1
        else counts[status] += 1
      }
      return counts
    }

    /**
     * 按状态筛选页面：`all` 返回全部，`unset` 返回没有状态的页面，其余按枚举。
     * 排序复用目录树的「标题 → id」同一套（INV-1），不按更新时间 / 状态。
     * @param {Array<Record<string, any>>} pages
     * @param {string} status
     * @returns {Array<Record<string, any>>}
     */
    function uiPageStatusPagesOf(pages, status) {
      const filter = uiAsString(status)
      const rows = Array.isArray(pages) ? pages : []
      const filtered = rows.filter((page) => {
        const value = uiPageStatusOf(page)
        if (filter === UI_PAGE_STATUS_ALL) return true
        if (filter === UI_PAGE_STATUS_UNSET) return value === ''
        return UI_PAGE_STATUS_VALUES.includes(filter) && value === filter
      })
      return filtered.slice().sort(uiComparePageRows)
    }

    /**
     * 主目录树用的页面：已失效不进主树；父页被剔除时，未失效的子页按一级页显示（不隐藏）。
     * @param {Array<Record<string, any>>} pages
     * @returns {Array<Record<string, any>>}
     */
    function uiPageMainPagesOf(pages) {
      return (Array.isArray(pages) ? pages : []).filter((page) => uiPageStatusOf(page) !== 'obsolete')
    }

    /** 按 id 找页面并返回状态（页态徽标用；找不到 / 坏 id = 未标注）。 */
    function uiPageStatusForIdOf(pages, id) {
      const target = uiAsString(id)
      const page = (Array.isArray(pages) ? pages : []).find((entry) => uiAsString(entry?.id) === target)
      return page === undefined ? '' : uiPageStatusOf(page)
    }

    /** 筛选值的中文名：all / unset / 五状态。 */
    function uiPageStatusFilterLabelOf(status) {
      const value = uiAsString(status)
      if (value === UI_PAGE_STATUS_ALL) return UI_PAGE_STATUS_ALL_LABEL
      return uiPageStatusLabelOf(value)
    }

    // ==== src/client/capabilities/sketches/model/page-nav.js ====
    /**
     * dsh-vibe-studio — client Model：跨页跳转（R-94 / 提案 0093）
     *
     * 这里只做纯判定（目标在不在清单里、这一下能不能跳），不碰 React / DOM / HTTP。
     * v0.90.1 起「返回上一页」的访问栈退役：退回归页态头的父级面包屑（用户当轮指定），只留跳转判定。
     *
     * 跳转 = 用既有读面换一页读（`GET /sketches/item`），**从不写盘**（INV-5）；
     * 不执行 `<script>`、不跟随 `<a href>`——脚本级交互预览仍留二期（提案 0093 §2.2）。
     */

    /** 节点上的 data-vs-nav（DOM 走 getAttribute；纯对象读 attrs；都没有 = 空串）。 */
    function uiNavOf(node) {
      if (node === null || node === undefined) return ''
      if (typeof node.getAttribute === 'function') return uiAsString(node.getAttribute('data-vs-nav'))
      return uiAsString(node.attrs?.['data-vs-nav'])
    }

    /**
     * 目标页：在清单里 → `{ id, title, exists: true }`；不在 / 非法 id → `exists: false`（标题回退 id）。
     * 清单是画布唯一知道的页面事实：磁盘上没有这一页就打不开，也不去猜。
     */
    function uiNavTargetOf(pages, navId) {
      const id = uiAsString(navId)
      const missing = { id, title: id, exists: false }
      if (!isUiKebab(id)) return missing
      const list = Array.isArray(pages) ? pages : []
      const entry = list.find((page) => uiAsString(page?.id) === id)
      if (entry === undefined) return missing
      const title = uiAsString(entry.title)
      return { id, title: title === '' ? id : title, exists: true }
    }

    /**
     * 这一下能不能跳（纯判定，文案由 View 按码给）：
     * NO_TARGET 元素没写 / 写了非法 id；SELF 目标就是当前页（静默忽略）；
     * LOADING 清单或页面还在载入；MISSING 目标页不在清单里；DIRTY 有未保存旁注；OK 放行。
     */
    function uiNavGuardOf(input) {
      const record = uiIsObject(input) ? input : {}
      const target = uiAsString(record.target)
      if (target === '' || !isUiKebab(target)) return { ok: false, code: 'NO_TARGET' }
      if (record.same === true || uiAsString(record.current) === target) return { ok: false, code: 'SELF' }
      if (record.loading === true) return { ok: false, code: 'LOADING' }
      if (record.exists !== true) return { ok: false, code: 'MISSING' }
      if (record.dirty === true) return { ok: false, code: 'DIRTY' }
      return { ok: true, code: 'OK' }
    }

    // ==== src/client/capabilities/sketches/model/text-diff.js ====
    /**
     * dsh-vibe-studio — 行级文本差异（client Model，R-59 / 提案 0055）
     *
     * 「检查更新」只读展示 HTML 前后差异；不写盘、不合并、不自动覆盖。零依赖自写 LCS，
     * 超过行数上限时退化为「整段删除 + 整段新增」（宁可粗，也不让面板卡住）。
     */

    /** 参与 diff 的最大行数（超出直接退化，避免 O(n*m) 卡 UI）。 */
    const UI_DIFF_MAX_LINES = 800

    function uiDiffLinesOf(text) {
      const source = typeof text === 'string' ? text.replace(/\r\n?/g, '\n') : ''
      return source.split('\n')
    }

    /**
     * 行级差异：返回按顺序排列的 `{ kind: 'same'|'add'|'del', text }`。
     * @param {string} before
     * @param {string} after
     * @returns {Array<{ kind: 'same'|'add'|'del', text: string }>}
     */
    function uiDiffText(before, after) {
      const left = uiDiffLinesOf(before)
      const right = uiDiffLinesOf(after)
      if (left.length > UI_DIFF_MAX_LINES || right.length > UI_DIFF_MAX_LINES) {
        const rows = []
        for (const text of left) rows.push({ kind: 'del', text })
        for (const text of right) rows.push({ kind: 'add', text })
        return rows
      }
      const width = right.length + 1
      const table = new Uint32Array((left.length + 1) * width)
      for (let i = left.length - 1; i >= 0; i -= 1) {
        for (let j = right.length - 1; j >= 0; j -= 1) {
          table[i * width + j] = left[i] === right[j]
            ? table[(i + 1) * width + (j + 1)] + 1
            : Math.max(table[(i + 1) * width + j], table[i * width + (j + 1)])
        }
      }
      const rows = []
      let i = 0
      let j = 0
      while (i < left.length && j < right.length) {
        if (left[i] === right[j]) {
          rows.push({ kind: 'same', text: left[i] })
          i += 1
          j += 1
          continue
        }
        if (table[(i + 1) * width + j] >= table[i * width + (j + 1)]) {
          rows.push({ kind: 'del', text: left[i] })
          i += 1
        } else {
          rows.push({ kind: 'add', text: right[j] })
          j += 1
        }
      }
      while (i < left.length) {
        rows.push({ kind: 'del', text: left[i] })
        i += 1
      }
      while (j < right.length) {
        rows.push({ kind: 'add', text: right[j] })
        j += 1
      }
      return rows
    }

    /** 差异统计（面板摘要用）。 */
    function uiDiffSummaryOf(rows) {
      let add = 0
      let del = 0
      for (const row of Array.isArray(rows) ? rows : []) {
        if (row.kind === 'add') add += 1
        else if (row.kind === 'del') del += 1
      }
      return { add, del, changed: add + del }
    }

    // ==== src/client/capabilities/sketches/model/ui-api.js ====
    /**
     * dsh-vibe-studio — sketches 能力 Model：HTTP 适配（client，R-59 / 提案 0055）
     *
     * 只经 host 的 canonical 路由通信（INV-2）：client 不碰文件系统、不拼绝对路径。
     * 走 kernel 的信封解析 `requestEnvelope`：成功 = { ok, value }，失败 = 带 code 的 StudioApiError。
     * 本文件不碰 React / DOM。
     *
     * 路由：
     *   GET  <base>/sketches?projectPath=…                          页面清单（只读、不返回 HTML 全文）
     *   GET  <base>/sketches/item?projectPath&id=…                  单页 HTML + 旁注 + digest（只读）
     *   POST <base>/sketches/operations/annotations/save            保存旁注（带两个 baseDigest）
     *   POST <base>/sketches/operations/pages/size                  保存 / 清除页面尺寸（带 baseSizeDigest）
     *   POST <base>/sketches/operations/pages/delete                删除页面（HTML + 旁注 / notes / size，带 htmlDigest）
     */

    /** 拼某条 operation 的地址（相对 ROUTE_BASE；requestEnvelope 会经 apiUrl 补前缀）。 */
    function uiApiPath(operation) {
      const suffix = UI_API_SUFFIX[operation] ?? ''
      return '/' + SKETCHES_CAPABILITY_ID + suffix
    }

    /** 读清单的完整地址（projectPath 必填；空值时给一个必然失败的地址，由调用方先挡）。 */
    function uiListPath(projectPath) {
      return uiApiPath('list') + '?projectPath=' + encodeURIComponent(uiAsString(projectPath))
    }

    /** 读单页的完整地址。 */
    function uiItemPath(projectPath, id) {
      return uiApiPath('item') +
        '?projectPath=' + encodeURIComponent(uiAsString(projectPath)) +
        '&id=' + encodeURIComponent(uiAsString(id))
    }

    /** 归一化清单条目（坏字段回落空串 / 0，不抛）；status 来自清单级 statuses，缺省 = 未标注。 */
    function normalizeUiPageSummary(raw, statuses) {
      if (!uiIsObject(raw)) return null
      const id = uiAsString(raw.id).trim()
      if (id === '') return null
      const annotations = uiIsObject(raw.annotations) ? raw.annotations : {}
      const map = uiIsObject(statuses) ? statuses : {}
      const status = uiAsString(map[id])
      // 页面比例（画布标注 a-7 / R-95 读面延伸）：host 读 `<html data-vs-ratio>` 后按同一形状回传；
      // 坏形状只降级为未声明，不阻断清单（清单读面永远是「能列出来」优先）。
      const ratio = uiIsObject(raw.ratio) ? raw.ratio : {}
      const ratioValue = typeof ratio.ratio === 'number' && Number.isFinite(ratio.ratio) && ratio.ratio > 0
        ? ratio.ratio
        : 0
      // 设计说明摘要（R-99）：主页只画「说明 N」，正文进页态面板才读。
      const notes = uiIsObject(raw.notes) ? raw.notes : {}
      return {
        id,
        title: uiAsString(raw.title),
        notes: {
          count: Number.isInteger(notes.count) ? notes.count : 0,
          stale: notes.stale === true,
        },
        ratio: {
          declared: ratio.declared === true,
          ratio: ratioValue,
          raw: uiAsString(ratio.raw),
        },
        updatedAt: uiAsString(raw.updatedAt),
        htmlDigest: uiAsString(raw.htmlDigest),
        htmlBytes: Number.isInteger(raw.htmlBytes) ? raw.htmlBytes : 0,
        invalid: raw.invalid === true,
        status: UI_PAGE_STATUS_VALUES.includes(status) ? status : '',
        annotations: {
          count: Number.isInteger(annotations.count) ? annotations.count : 0,
          open: Number.isInteger(annotations.open) ? annotations.open : 0,
          digest: uiAsString(annotations.digest),
        },
      }
    }

    /** 归一化目录清单的 parents（只收 kebab 的两端；坏边忽略，建树时再判父页是否存在）。 */
    function normalizeUiPageParents(raw) {
      const parents = {}
      if (!uiIsObject(raw)) return parents
      for (const [child, parent] of Object.entries(raw)) {
        if (isUiKebab(child) && isUiKebab(parent) && child !== parent) parents[child] = parent
      }
      return parents
    }

    /** 归一化状态映射：只收 kebab 页面 id + 五状态枚举；坏 key / 坏值丢弃，不抛。 */
    function normalizeUiPageStatuses(raw) {
      const statuses = {}
      if (!uiIsObject(raw)) return statuses
      for (const [pageId, status] of Object.entries(raw)) {
        if (!isUiKebab(pageId)) continue
        if (!UI_PAGE_STATUS_VALUES.includes(uiAsString(status))) continue
        statuses[pageId] = uiAsString(status)
      }
      return statuses
    }

    /** 归一化目录清单读失败（非阻断：页面照常列出）。 */
    function normalizeUiIndexError(raw) {
      if (!uiIsObject(raw)) return null
      return {
        code: uiAsString(raw.code) || 'SKETCH_INVALID',
        message: uiAsString(raw.message) || '目录清单读取失败。',
      }
    }

    /** 归一化清单响应（R-92 / R-93：增量 `parents` / `statuses` / `indexError`，页面字段不变）。 */
    function normalizeUiPageList(value) {
      const record = uiIsObject(value) ? value : {}
      const statuses = normalizeUiPageStatuses(record.statuses)
      const pages = []
      for (const item of Array.isArray(record.pages) ? record.pages : []) {
        const summary = normalizeUiPageSummary(item, statuses)
        if (summary !== null) pages.push(summary)
      }
      return {
        pages,
        parents: normalizeUiPageParents(record.parents),
        statuses,
        indexError: normalizeUiIndexError(record.indexError),
      }
    }

    /**
     * 归一化技能条目（R-77：`/` 检索下拉的数据源）。
     * v0.66.0 / R-79 起实际逻辑在 kernel `skills.js`（与 tasks 共用同一份条目形状），这里只留能力内别名。
     */
    function normalizeUiSkill(raw) {
      return normalizeSkillEntry(raw)
    }

    /** 归一化页面尺寸（R-101）：只认正整数宽高；坏形状 → null（页面照常打开）。 */
    function normalizeUiSize(raw) {
      if (!uiIsObject(raw)) return null
      const width = Number(raw.width)
      const height = Number(raw.height)
      if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) return null
      return { width, height }
    }

    /** 归一化尺寸读失败（非阻断：页面照常打开，回落到声明 / 量测视口）。 */
    function normalizeUiSizeError(raw) {
      if (!uiIsObject(raw)) return null
      return {
        code: uiAsString(raw.code) || 'SKETCH_INVALID',
        message: uiAsString(raw.message) || '尺寸结构不合法。',
      }
    }

    /** 归一化单页响应（坏旁注给 annotationsError；坏 HTML 仍返回文本 + invalid）。 */
    function normalizeUiPageItem(value) {
      const record = uiIsObject(value) ? value : {}
      const page = uiIsObject(record.page) ? record.page : {}
      const annotationsError = uiIsObject(record.annotationsError)
        ? { code: uiAsString(record.annotationsError.code) || 'SKETCH_INVALID', message: uiAsString(record.annotationsError.message) || '旁注结构不合法。' }
        : null
      const skills = normalizeSkillList(record.skills)
      // 设计说明（R-99）：坏形状降级为 null；stale 以 host 判定为准，旧 host 时按页面摘要自己算。
      const notes = uiNormalizeNotes(record.notes)
      const pageDigest = uiAsString(page.digest)
      const notesError = uiIsObject(record.notesError)
        ? { code: uiAsString(record.notesError.code) || 'SKETCH_INVALID', message: uiAsString(record.notesError.message) || '说明结构不合法。' }
        : null
      return {
        page: {
          id: uiAsString(page.id),
          title: uiAsString(page.title),
          html: uiAsString(page.html),
          digest: uiAsString(page.digest),
          updatedAt: uiAsString(page.updatedAt),
          invalid: uiIsObject(page.invalid)
            ? { code: uiAsString(page.invalid.code) || 'SKETCH_INVALID', message: uiAsString(page.invalid.message) || '页面结构不合法。' }
            : null,
        },
        annotations: uiIsObject(record.annotations) ? record.annotations : null,
        annotationsDigest: uiAsString(record.annotationsDigest),
        annotationsUpdatedAt: uiAsString(record.annotationsUpdatedAt),
        annotationsError,
        // R-99：设计说明（只读旁路，不进入页面）
        notes,
        notesDigest: uiAsString(record.notesDigest),
        notesUpdatedAt: uiAsString(record.notesUpdatedAt),
        notesStale: record.notesStale === true || uiNotesStaleOf(notes, pageDigest),
        notesError,
        // R-101：页面尺寸（坏 / 缺 / 超限只给 sizeError，不阻断页面）
        size: normalizeUiSize(record.size),
        sizeDigest: uiAsString(record.sizeDigest),
        sizeUpdatedAt: uiAsString(record.sizeUpdatedAt),
        sizeError: normalizeUiSizeError(record.sizeError),
        // R-77：项目可引用的技能（缺读面 / 读失败时为空 + skillsError 说明；页面照常可读）。
        skills,
        skillsError: uiAsString(record.skillsError),
      }
    }

    /** 读清单（只读；缺目录时 host 返回空清单）。 */
    function fetchUiPageList(input) {
      const settings = uiIsObject(input) ? input : {}
      return requestEnvelope(uiListPath(settings.projectPath), {
        method: 'GET',
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '读取页面清单失败',
      }).then(normalizeUiPageList)
    }

    /** 读单页（只读）。 */
    function fetchUiPageItem(input) {
      const settings = uiIsObject(input) ? input : {}
      return requestEnvelope(uiItemPath(settings.projectPath, settings.id), {
        method: 'GET',
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '读取页面失败',
      }).then(normalizeUiPageItem)
    }

    /**
     * 保存旁注（只有用户点「保存」才调用；INV-5 收窄例外只覆盖 `.vibe-studio/sketch/*.annotations.json`）。
     * 两个 baseDigest：页面被 AI 改过 → 409 SKETCH_STALE；旁注被别的窗口改过 → 409 SKETCH_ANNOTATIONS_STALE。
     */
    function saveUiAnnotations(input) {
      const settings = uiIsObject(input) ? input : {}
      return requestEnvelope(uiApiPath('saveAnnotations'), {
        method: 'POST',
        body: {
          projectPath: uiAsString(settings.projectPath),
          id: uiAsString(settings.id),
          annotations: settings.annotations,
          baseHtmlDigest: uiAsString(settings.baseHtmlDigest),
          baseAnnotationsDigest: uiAsString(settings.baseAnnotationsDigest),
        },
        fetchImpl: settings.fetchImpl,
        failureMessage: '保存注解失败',
      }).then((value) => {
        const record = uiIsObject(value) ? value : {}
        return { id: uiAsString(record.id), digest: uiAsString(record.digest), updatedAt: uiAsString(record.updatedAt) }
      })
    }

    /**
     * 保存 / 清除页面尺寸（R-101 / 提案 0100；只有用户点「应用 / 恢复默认」才调用）。
     * `size: null` = 删除本页 size.json；`baseSizeDigest` 来自上一次 item，冲突 → 409 SKETCH_SIZE_STALE。
     */
    function saveUiSize(input) {
      const settings = uiIsObject(input) ? input : {}
      return requestEnvelope(uiApiPath('saveSize'), {
        method: 'POST',
        body: {
          projectPath: uiAsString(settings.projectPath),
          id: uiAsString(settings.id),
          size: settings.size === null || settings.size === undefined ? null : settings.size,
          baseSizeDigest: uiAsString(settings.baseSizeDigest),
        },
        fetchImpl: settings.fetchImpl,
        failureMessage: '保存尺寸失败',
      }).then((value) => {
        const record = uiIsObject(value) ? value : {}
        return {
          id: uiAsString(record.id),
          size: normalizeUiSize(record.size),
          digest: uiAsString(record.digest),
          updatedAt: uiAsString(record.updatedAt),
        }
      })
    }

    /**
     * 删除页面（R-76 / 提案 0072；INV-5 例外扩一格：只在用户两次点击后调用）。
     *
     * 带 `htmlDigest`（清单里那一版的摘要）：磁盘变了 → 409 SKETCH_STALE，刷新后重试，不会删掉 AI 刚写的新版本。
     * @returns {Promise<{ id: string, annotations: boolean, notes: boolean, size: boolean }>} annotations / notes / size = 是否连带删了
     */
    function deleteUiPage(input) {
      const settings = uiIsObject(input) ? input : {}
      return requestEnvelope(uiApiPath('deletePage'), {
        method: 'POST',
        body: {
          projectPath: uiAsString(settings.projectPath),
          id: uiAsString(settings.id),
          htmlDigest: uiAsString(settings.htmlDigest),
        },
        fetchImpl: settings.fetchImpl,
        failureMessage: '删除页面失败',
      }).then((value) => {
        const record = uiIsObject(value) ? value : {}
        const deleted = uiIsObject(record.deleted) ? record.deleted : {}
        return {
          id: uiAsString(record.id),
          annotations: deleted.annotations === true,
          notes: deleted.notes === true,
          size: deleted.size === true,
        }
      })
    }

    // ==== src/client/capabilities/sketches/model/session-message.js ====
    /**
     * dsh-vibe-studio — sketches 能力 Model：标注 → 会话消息（client，R-72 / 提案 0068）
     *
     * 「发送给会话」只把**一段文本**交给宿主会话服务（`conversation.send`），这里只负责文本本身：
     * 页面绝对位置 + 待处理（open）标注摘要 + 对 AI 的修改要求。纯函数，不碰 DOM / 网络 / 宿主服务，
     * 探针直接测；消息格式只有这一份实现（INV-1）。
     *
     * 约定：
     *  - 只列 `status === open` 的条目（done 的不再让 AI 重复改）；
     *  - 占位条写「父元素 + 第几个位置 + 组件名」，提示词条写「data-vs-id + 提示词」；
     *  - 悬空条目单独提示 AI「先问用户，不要猜」（只算 `open` 的：`done` 条目目标消失是用户自己删了元素）；
     *  - 不引用旁注文件内容作为唯一事实（消息本身就是清单），并明确要求 AI 不要改旁注文件；
     *  - 修改要求**不预设「只改页面」**（v0.61.1）：默认落点是这一页的 HTML，但标注怎么写就怎么做——
     *    用户常在元素上写「把这个内容实现到正式代码里」，那种标注就得改项目的正式代码。
     */

    /** 页面绝对路径（projectPath + 项目内约定目录 + id.html；项目为空时退化成相对路径）。 */
    function uiSessionPagePathOf(projectPath, pageId) {
      const root = uiAsString(projectPath).replace(/\/+$/, '')
      const id = uiAsString(pageId)
      if (id === '') return ''
      return (root === '' ? '' : root + '/') + UI_STORE_DIR + '/' + id + '.html'
    }

    /**
     * @param {{ projectPath?: string, pageId?: string, pageTitle?: string, items?: Array<Record<string, any>>,
     *   danglingIds?: string[], scene?: { label?: string, overlayTitle?: string } | null }} [input]
     * @returns {string} 可直接投递到会话的文本；没有页面 id 时返回空串（调用方先挡）
     */
    function uiSessionMessageOf(input) {
      const record = uiIsObject(input) ? input : {}
      const pageId = uiAsString(record.pageId)
      if (pageId === '') return ''
      const pagePath = uiSessionPagePathOf(record.projectPath, pageId)
      const pageTitle = uiAsString(record.pageTitle)
      const open = (Array.isArray(record.items) ? record.items : [])
        .filter((item) => uiAsString(item?.status) === UI_STATUS_OPEN)
      const openIds = new Set(open.map((item) => uiAsString(item?.id)).filter((id) => id !== ''))
      // 悬空清单只留**这次要让 AI 处理**的条目：done 条目目标消失多半是用户自己删了元素，
      // 再让 AI「先问用户，不要猜」只会绕一圈回到用户身上（v0.61.2）。
      const danglingIds = new Set(
        (Array.isArray(record.danglingIds) ? record.danglingIds : [])
          .map((id) => uiAsString(id))
          .filter((id) => id !== '' && openIds.has(id)),
      )
      // R-100：标注可能写在某个变体 / 覆盖层里；把当前场景一并告诉 AI，避免它只改默认态。
      const sceneLabel = uiAsString(record.scene?.label)
      const overlayTitle = uiAsString(record.scene?.overlayTitle)
      const sceneLines = []
      if (sceneLabel !== '' && sceneLabel !== '默认') sceneLines.push('当前场景：' + sceneLabel)
      if (overlayTitle !== '') sceneLines.push('覆盖层：' + overlayTitle + '（覆盖层是这一页里的一层，不是另一个页面）')

      const lines = []
      if (open.length === 0) {
        lines.push('请看一下这个页面，并按 UI/UX 画布的上下文给出优化建议。')
        lines.push('')
        lines.push('页面：' + pagePath + (pageTitle === '' ? '' : '（' + pageTitle + '）'))
        for (const line of sceneLines) lines.push(line)
        lines.push('（画布里没有待处理标注；如果要改，先说明你打算改什么，再动手。）')
        return lines.join('\n')
      }

      lines.push('请按 UI/UX 画布里的标注修改并优化这个页面；标注本身就是需求，按标注写的做。')
      lines.push('')
      lines.push('页面：' + pagePath + (pageTitle === '' ? '' : '（' + pageTitle + '）'))
      for (const line of sceneLines) lines.push(line)
      lines.push('待处理标注（' + String(open.length) + ' 条）：')
      for (const item of open) {
        if (uiAsString(item?.kind) === UI_KIND_INSERT) {
          const parent = uiAsString(item.parent)
          const rawIndex = Number.isInteger(item.index) && item.index >= 0 ? item.index : 0
          // 9999 = 组件库「追加到末尾」的哨兵（有树时会被归一化；没有树 / 追加时按末尾读）。
          const position = rawIndex >= 9999 ? '末尾' : '第 ' + String(rawIndex + 1) + ' 个元素前'
          const component = uiAsString(item.component)
          const label = component === '' ? '组件' : uiComponentLabelOf(component) + '（' + component + '）'
          lines.push('- [占位] 在 @' + parent + ' ' + position + '插入 ' + label + '：' + uiAsString(item.prompt))
          continue
        }
        lines.push('- [提示词] ' + uiAsString(item?.target) + '：' + uiAsString(item?.prompt))
      }
      if (danglingIds.size > 0) {
        lines.push('')
        lines.push('注意：有 ' + String(danglingIds.size) + ' 条标注的目标元素已不在页面里（'
          + [...danglingIds].join(' / ') + '）：先问用户，不要猜。')
      }
      lines.push('')
      lines.push('要求：')
      lines.push('1) 标注优先，默认落点是这一页的 HTML（ui-html/v1）：内联样式，保持 data-vs-id 稳定，新元素补 data-vs-id；'
        + '交互可以写 <script>，但只做本地交互（不联网、不落数据、不用 localStorage）；')
      lines.push('2) 某条标注若要求「把这个内容实现到正式代码 / 真正接上功能」，就按标注去改项目的正式代码，页面作为设计真源可同步更新——别把「只改页面」当成硬边界；')
      lines.push('3) 按标注逐条修改 / 优化，其余部分保持与页面现有结构与视觉一致；')
      lines.push('4) 不要改 ' + UI_STORE_DIR + '/<id>.annotations.json（标注状态由用户在画布维护）；改完用一两句话说明每条标注落在了哪里（页面 / 正式代码）。')
      return lines.join('\n')
    }

    // ==== src/client/capabilities/sketches/viewmodel/use-ui-canvas.js ====
    /**
     * dsh-vibe-studio — sketches 能力 ViewModel：右栏画布的会话绑定（client，R-60 / 提案 0056）
     *
     * 纯函数（探针直接测）：`uiAspectOf`（未声明页的旧竖横判据）、`uiShapeOf` / `uiCanvasLayoutOfFour`
     * （R-95 四态）、`uiFrameOf`（页面框内接 / 缩放）、`uiFocusStageOf`（聚焦裁剪）。
     *
     * 只负责一件与「宿主会话」有关的事：项目 = 当前会话的**实际工作目录**（R-85 / 提案 0081）。
     * 工作树模式下派单会话的 header `cwd` 仍是源检出（DSH 的会话 header 不可变），宿主工作树服务只改
     * `workingDirectory` 投影；画布跟随这个投影，才会在工作树里看到 / 标注工作树那一份页面。
     * v0.60.0（R-76 / 提案 0072）起**不再读 `/projects` 清单**：没有「手选项目」、没有 `managed` 判定、
     * 也没有「上次打开页」记忆——换会话就是换项目，tab 每次落在主页（全部页面）。
     * 页面 / 旁注 / 删除的数据与协议在 use-ui-panel.js。
     *
     * 不碰 React 之外的宿主服务、不读写项目文件（INV-2 / INV-5）；缺服务一律安全降级。
     */

    /** 画布记忆（模块级、一次 GUI 会话内有效）：每个页面的手动排版 / 场景（都不落盘）。 */
    const uiCanvasMemory = {
      /** 手动排版（R-96 / 提案 0095）：页面 id → `'s' | 't' | 's2' | 'p'`；没有键 = 自动。 */
      layout: {},
      /** 场景（R-100 / 提案 0099）：页面 id → `{ axes, overlay }`；只在内存，切页 / 重开 tab / 换项目清空。 */
      scene: {},
    }

    /**
     * 固有外框 → 「竖状 / 横状」（提案 0058 / R-62）。纯函数：输入是 `uiIntrinsicBoxOf` 量出来的内容外框。
     *
     * 判据读 `UI_LAYOUT`：**先看宽**（超过 `intrinsicWidth` 说明是横状版心，再高也不竖着切），
     * **再看比例**（高 / 宽 ≥ `ratio`）。量不到 / 非法输入一律按横状（= 维持既有摆放，永不因为量不到就变形）。
     *
     * @param {{ width?: number, height?: number } | null | undefined} box
     * @returns {'portrait' | 'landscape'}
     */
    function uiAspectOf(box) {
      const record = uiIsObject(box) ? box : {}
      const width = Number(record.width) || 0
      const height = Number(record.height) || 0
      if (!(width > 0) || !(height > 0)) return 'landscape'
      if (width > UI_LAYOUT.intrinsicWidth) return 'landscape'
      return height / width >= UI_LAYOUT.ratio ? 'portrait' : 'landscape'
    }

    /**
     * 页面形状（R-95 / 提案 0094）：输入是归一后的比例 `r = 宽 / 高`（声明值或量测外框）。
     * `r < UI_LAYOUT.tallRatio` 算竖页（9:16 = 0.56），否则方 / 宽页；非法输入给空串（调用方按未知处理，不猜）。
     *
     * @param {number} ratio
     * @returns {'tall' | 'wide' | ''}
     */
    function uiShapeOf(ratio) {
      const value = Number(ratio)
      if (!Number.isFinite(value) || !(value > 0)) return ''
      return value < UI_LAYOUT.tallRatio ? 'tall' : 'wide'
    }

    /**
     * 四态摆放（R-95 / 提案 0094）：**先看右栏宽度、再看页面形状**。
     *
     *   内宽 ≥ 660 且竖页 → `s`  （页面左，右侧上下「元素树 / 标注」）
     *   内宽 ≥ 660 且方 / 宽 → `t`（页面上，下方左右「元素树 | 标注」）
     *   内宽 < 660 且方 / 宽 → `s2`（上页面 / 中元素树 / 下标注）
     *   内宽 < 660 且竖页   → `p`  （页面铺满 + 底部三 tab）
     *
     * 形状或宽度还不知道 → `s2`（三段堆叠：不动左右分栏，也不假装页面能铺满）。
     *
     * @param {{ shape?: string, containerWidth?: number }} input
     * @returns {'s' | 't' | 's2' | 'p'}
     */
    function uiCanvasLayoutOfFour(input) {
      const record = uiIsObject(input) ? input : {}
      const shape = record.shape === 'tall' ? 'tall' : record.shape === 'wide' ? 'wide' : ''
      const width = Number(record.containerWidth) || 0
      if (!(width > 0) || shape === '') return 's2'
      if (width >= UI_LAYOUT.sideRail) return shape === 'tall' ? 's' : 't'
      return shape === 'tall' ? 'p' : 's2'
    }

    /**
     * 页面尺寸钳制（R-95 / R-101）：像素夹在 `UI_LAYOUT` 的边界里；宽高任一非法 → null（整条作废）。
     * @param {{ width?: number, height?: number } | null | undefined} input
     * @returns {{ width: number, height: number } | null}
     */
    function uiClampViewportSize(input) {
      const record = uiIsObject(input) ? input : {}
      const width = Math.round(Number(record.width) || 0)
      const height = Math.round(Number(record.height) || 0)
      if (!(width > 0) || !(height > 0)) return null
      return {
        width: Math.min(UI_LAYOUT.freeMaxWidth, Math.max(UI_LAYOUT.freeMinWidth, width)),
        height: Math.min(UI_LAYOUT.freeMaxHeight, Math.max(UI_LAYOUT.freeMinHeight, height)),
      }
    }

    /**
     * 页面尺寸 → 实际视口（R-101；纯函数）：
     *  - 没尺寸 / 非法 → null（回落到声明比例 / 量测）；
     *  - 声明比例页只取高、宽按当前比例推导；推导宽超过 1920 时反过来压高；
     *  - 自适应页宽高都用。
     * @param {{ size?: { width?: number, height?: number } | null, ratio?: number }} input
     * @returns {{ width: number, height: number } | null}
     */
    function uiSizeViewportOf(input) {
      const record = uiIsObject(input) ? input : {}
      const size = uiClampViewportSize(record.size)
      if (size === null) return null
      const ratio = Number(record.ratio)
      if (!(ratio > 0) || !Number.isFinite(ratio)) return size
      const minHeight = Math.max(UI_LAYOUT.freeMinHeight, Math.ceil(UI_LAYOUT.freeMinWidth / ratio))
      const maxHeight = Math.min(UI_LAYOUT.freeMaxHeight, Math.floor(UI_LAYOUT.freeMaxWidth / ratio))
      if (!(maxHeight >= minHeight)) return null
      const height = Math.min(maxHeight, Math.max(minHeight, size.height))
      const width = Math.min(UI_LAYOUT.freeMaxWidth, Math.max(UI_LAYOUT.freeMinWidth, Math.round(height * ratio)))
      return { width, height }
    }

    /**
     * 手动排版值（R-96 / 提案 0095；纯函数）：只认四态字符串，其它（含 `auto` / 空 / 坏值）→ 空串 = 自动。
     *
     * 为什么要再归一化一次：内存表是模块级的，值可能来自旧版本 / 未来版本的别的写法；
     * 不认的值一律按「自动」，不猜、也不写坏画面（INV-3）。
     *
     * @param {unknown} value
     * @returns {'s' | 't' | 's2' | 'p' | ''}
     */
    function uiManualLayoutValueOf(value) {
      const id = uiAsString(value)
      return id === 's' || id === 't' || id === 's2' || id === 'p' ? id : ''
    }

    /** 读某页的手动排版（内存；没有 / 非法 → 空串 = 自动）。 */
    function uiManualLayoutOf(pageId) {
      const id = uiAsString(pageId)
      if (id === '') return ''
      return uiManualLayoutValueOf(uiCanvasMemory.layout[id])
    }

    /**
     * 记 / 清某页的手动排版（只写内存；空串 = 回自动）。
     * @param {string} pageId
     * @param {unknown} layout
     */
    function uiSetManualLayout(pageId, layout) {
      const id = uiAsString(pageId)
      if (id === '') return
      const next = uiManualLayoutValueOf(layout)
      if (next === '') {
        delete uiCanvasMemory.layout[id]
        return
      }
      uiCanvasMemory.layout[id] = next
    }

    /**
     * 场景记忆（R-100 / 提案 0099）：只存「页面 id → { axes, overlay }」，不落盘。
     * 切页 / 重开 tab / 换项目清空（与提案 §6.1 同口径）；归一化在画布按当前 HTML 再做一次，
     * 所以这里只做形状兜底，不校验轴值是否存在（页面可能刚被 AI 改过）。
     * @param {unknown} pageId
     * @returns {{ axes: Record<string, string>, overlay: string }}
     */
    function uiSceneMemoryOf(pageId) {
      const id = uiAsString(pageId)
      const saved = id === '' ? undefined : uiCanvasMemory.scene[id]
      const record = uiIsObject(saved) ? saved : {}
      const axes = {}
      if (uiIsObject(record.axes)) {
        for (const axis of Object.keys(record.axes)) {
          const value = uiAsString(record.axes[axis])
          if (/^[a-z0-9][a-z0-9-]*$/.test(axis) && /^[a-z0-9][a-z0-9-]*$/.test(value)) axes[axis] = value
        }
      }
      return { axes, overlay: uiAsString(record.overlay) }
    }

    /**
     * 记某个页面的场景（只写内存；空场景 = 删除这一页的记忆）。
     * @param {unknown} pageId
     * @param {{ axes?: Record<string, string>, overlay?: string } | null} scene
     */
    function uiSetSceneMemory(pageId, scene) {
      const id = uiAsString(pageId)
      if (id === '') return
      const record = uiIsObject(scene) ? scene : null
      if (record === null) {
        delete uiCanvasMemory.scene[id]
        return
      }
      uiCanvasMemory.scene[id] = uiSceneMemoryOf({})
      const axes = uiIsObject(record.axes) ? record.axes : {}
      for (const axis of Object.keys(axes)) {
        const value = uiAsString(axes[axis])
        if (/^[a-z0-9][a-z0-9-]*$/.test(axis) && /^[a-z0-9][a-z0-9-]*$/.test(value)) uiCanvasMemory.scene[id].axes[axis] = value
      }
      uiCanvasMemory.scene[id].overlay = uiAsString(record.overlay)
    }

    /** 清某个页面（或全部）的场景记忆；切页 / 换项目时调用。 */
    function uiClearSceneMemory(pageId) {
      const id = uiAsString(pageId)
      if (id === '') {
        for (const key of Object.keys(uiCanvasMemory.scene)) delete uiCanvasMemory.scene[key]
        return
      }
      delete uiCanvasMemory.scene[id]
    }

    /**
     * 双击浮出标注框只在 **P 态**（R-96 / 提案 0095）：其它摆放的「标注」面板常驻，
     * 浮层只会盖住正在看的画面。悬停提示（`ui-canvas.js` 的 `hoverEnabled`）用同一口径。
     *
     * @param {unknown} layout
     * @returns {boolean}
     */
    function uiQuickAnnotateOf(layout) {
      return uiAsString(layout) === 'p'
    }

    /**
     * Esc 分层退出（R-98 / 提案 0097；R-100 / 提案 0099 插入覆盖层；纯函数）：一次按键只退一层。
     *
     *   演示 → 覆盖层 → 工具面板 → 沉浸 → 交互预览 → 尺寸浮层 → 「排版」菜单 → 说明面板 → 浮动标注框 → 聚焦
     *
     * 先退演示是因为它是「最外面」的一层语义（页面脚本在跑，工具都不可用）；覆盖层紧跟在演示之后：
     * 它是当前页最上面的一层内容，关掉它才回到屏幕，再按一次才轮到工具 / 沉浸。
     * @param {{ immersive?: boolean, runtime?: string, tool?: string, interactive?: boolean,
     *   overlay?: string, size?: boolean, layoutMenu?: boolean, notes?: boolean, quick?: boolean, focus?: string }} input
     * @returns {'demo'|'overlay'|'tool'|'immersive'|'interactive'|'size'|'layoutMenu'|'notes'|'quick'|'focus'|''} 空串 = 没有可退的层
     */
    function uiEscapeLayerOf(input) {
      const record = uiIsObject(input) ? input : {}
      if (record.immersive === true && uiAsString(record.runtime) === UI_RUNTIME_DEMO) return 'demo'
      if (uiAsString(record.overlay) !== '') return 'overlay'
      if (record.immersive === true) {
        const tool = uiAsString(record.tool)
        if (tool !== '' && tool !== 'select') return 'tool'
        return 'immersive'
      }
      if (record.interactive === true) return 'interactive'
      if (record.size === true) return 'size'
      if (record.layoutMenu === true) return 'layoutMenu'
      // 设计说明是只读浮层：排在排版菜单之后、浮动标注框之前，一次 Esc 只收它。
      if (record.notes === true) return 'notes'
      if (record.quick === true) return 'quick'
      if (uiAsString(record.focus) !== '') return 'focus'
      return ''
    }

    /**
     * 页面框（R-95 / 提案 0094；纯函数，探针直接测）：**页面区里那块真实视口**。
     *
     * 三种输入，一个出口：
     *  - 声明比例（`mode: 'declared'`）：宽 / 高在页面区里取最大内接矩形（`w = min(框宽, 框高 × r)`），
     *    视口就是这块像素，`scale = 1`（不再整体缩放，文字不发虚）；
     *  - 自定义尺寸（`mode: 'free'`，R-101 起来自每页 size.json）与量测回落（`mode: 'measured'`）：
     *    视口 = 给定像素，等比缩进页面区（只缩不放大），`scale` 就是显示缩放比。
     *
     * 页面区尺寸未知（还没量到）→ 全 0 / scale 1，调用方不画（不猜）。
     *
     * @param {{ mode?: 'declared'|'free'|'measured', ratio?: number, boxWidth?: number, boxHeight?: number,
     *   viewportWidth?: number, viewportHeight?: number }} input
     * @returns {{ mode: string, width: number, height: number, scale: number, scaledWidth: number, scaledHeight: number }}
     */
    function uiFrameOf(input) {
      const record = uiIsObject(input) ? input : {}
      const empty = { mode: '', width: 0, height: 0, scale: 1, scaledWidth: 0, scaledHeight: 0 }
      const boxWidth = Number(record.boxWidth) > 0 ? Number(record.boxWidth) : 0
      const boxHeight = Number(record.boxHeight) > 0 ? Number(record.boxHeight) : 0
      if (!(boxWidth > 0) || !(boxHeight > 0)) return empty
      // 沉浸（R-98 / 提案 0097）：页面视口 = 舱尺寸，真 reflow、不内接、不整体缩放。
      // 这不是第四种「档位」，只是同一出口的另一种填法：宽高都取舱值，scale 恒 1。
      if (record.mode === 'fill') {
        return {
          mode: 'fill',
          width: boxWidth,
          height: boxHeight,
          scale: 1,
          scaledWidth: boxWidth,
          scaledHeight: boxHeight,
        }
      }
      const fixedWidth = Number(record.viewportWidth) > 0 ? Math.round(Number(record.viewportWidth)) : 0
      const fixedHeight = Number(record.viewportHeight) > 0 ? Math.round(Number(record.viewportHeight)) : 0
      if (fixedWidth > 0 && fixedHeight > 0) {
        const mode = record.mode === 'free' ? 'free' : 'measured'
        const scale = Math.min(1, boxWidth / fixedWidth, boxHeight / fixedHeight)
        return {
          mode,
          width: fixedWidth,
          height: fixedHeight,
          scale,
          scaledWidth: Math.max(1, Math.round(fixedWidth * scale)),
          scaledHeight: Math.max(1, Math.round(fixedHeight * scale)),
        }
      }
      const ratio = Number(record.ratio) > 0 && Number.isFinite(Number(record.ratio)) ? Number(record.ratio) : 0
      if (!(ratio > 0)) return empty
      const width = Math.min(boxWidth, boxHeight * ratio)
      const height = width / ratio
      return {
        mode: 'declared',
        width: Math.max(1, Math.round(width)),
        height: Math.max(1, Math.round(height)),
        scale: 1,
        scaledWidth: Math.max(1, Math.round(width)),
        scaledHeight: Math.max(1, Math.round(height)),
      }
    }

    /**
     * 聚焦舞台换算（提案 0069 / R-73；纯函数，探针直接测）：
     * 「选中元素的外框 + 预览舱尺寸」→「裁剪窗口尺寸 / 缩放比 / iframe 平移量」。
     *
     * 与 `uiFrameOf` **刻意分开**：那个函数回答「整页视口怎么放进页面区」，
     * 这个回答「只露元素那一块」——掺在一起会让三态 / 自由尺寸分支的边界条件互相纠缠。
     * 复用的是**舞台 DOM 与 transform 机制**（`.vibe-ui-zoom-center` / `.vibe-ui-zoom-stage`），不是函数。
     *
     * @param {{
     *   focusBox?: { left?: number, top?: number, width?: number, height?: number } | null,
     *   paneWidth?: number, paneHeight?: number,
     *   mode?: 'fit' | 'actual', padding?: number, maxScale?: number, minScale?: number,
     * }} input
     * @returns {{
     *   clipped: boolean, mode: 'fit' | 'actual', scale: number,
     *   width: number, height: number, scaledWidth: number, scaledHeight: number,
     *   offsetX: number, offsetY: number, scaled: boolean,
     * }}
     *   `width` / `height` = 裁剪窗口（元素外框 + 两侧 padding）的**未缩放**尺寸；
     *   `offsetX` / `offsetY` = iframe 在窗口坐标系里的位置（`padding - 元素左上角`），
     *   因为窗口本身再整体 `scale()`，所以这里不用乘缩放比；
     *   `clipped: false` = 量不到（没元素外框 / 没预览舱尺寸）→ 调用方退回整页，绝不猜。
     */
    function uiFocusStageOf(input) {
      const record = uiIsObject(input) ? input : {}
      const box = uiIsObject(record.focusBox) ? record.focusBox : null
      const mode = record.mode === 'actual' ? 'actual' : 'fit'
      const empty = {
        clipped: false, mode, scale: 1, width: 0, height: 0, scaledWidth: 0, scaledHeight: 0, offsetX: 0, offsetY: 0, scaled: false,
      }
      if (box === null) return empty
      const width = Math.max(0, Math.round(Number(box.width) || 0))
      const height = Math.max(0, Math.round(Number(box.height) || 0))
      const paneWidth = Number(record.paneWidth) > 0 ? Number(record.paneWidth) : 0
      const paneHeight = Number(record.paneHeight) > 0 ? Number(record.paneHeight) : 0
      if (!(width > 0) || !(height > 0) || !(paneWidth > 0) || !(paneHeight > 0)) return empty
      const padding = Number.isFinite(record.padding) && record.padding >= 0 ? Number(record.padding) : UI_FOCUS.padding
      const maxScale = Number(record.maxScale) > 0 ? Number(record.maxScale) : UI_FOCUS.maxScale
      const minScale = Number(record.minScale) > 0 ? Number(record.minScale) : UI_FOCUS.minScale
      const innerWidth = width + padding * 2
      const innerHeight = height + padding * 2
      const fitScale = Math.min(paneWidth / innerWidth, paneHeight / innerHeight)
      // 「1:1」恒为 1；「铺满」夹在 [minScale, maxScale] 之间（小按钮不放到满屏、大块不会缩成看不见）。
      const scale = mode === 'actual' ? 1 : Math.min(maxScale, Math.max(minScale, fitScale))
      return {
        clipped: true,
        mode,
        scale,
        width: innerWidth,
        height: innerHeight,
        scaledWidth: Math.round(innerWidth * scale),
        scaledHeight: Math.round(innerHeight * scale),
        offsetX: padding - (Number(box.left) || 0),
        offsetY: padding - (Number(box.top) || 0),
        scaled: Math.abs(scale - 1) > 0.001,
      }
    }

    /**
     * 选中变化后该不该退出聚焦（提案 0069 / R-73；纯函数）。
     *
     * 规则写死成一条：**选中的元素不在聚焦范围内 → 退出聚焦**（用户 2026-11-15 拍板「自动退出」）。
     * 少了这条，预览只看一块、选中却在别处，高亮 / 提示词 / 预览三处不同源。
     *
     * @param {{ focus?: string, focusScope?: string[], selection?: string }} input
     * @returns {string} 下一个聚焦 id（空串 = 退出）；与输入相同 = 不动
     */
    function uiFocusAfterSelect(input) {
      const record = uiIsObject(input) ? input : {}
      const focus = uiAsString(record.focus)
      if (focus === '') return ''
      const selection = uiAsString(record.selection)
      if (selection === '' || selection === focus) return focus
      const scope = Array.isArray(record.focusScope) ? record.focusScope : []
      return scope.includes(selection) ? focus : ''
    }

    /**
     * 从 sessions 服务读某个会话的摘要 `cwd`（DSH 的 header 原始项目目录；工作树派单时仍是源检出）。
     * @param {any} sessions `ctx.sessions`（缺服务时 undefined）
     * @param {string} sessionId
     * @returns {string} 绝对路径；缺服务 / 缺会话 / 坏字段都返回空串
     */
    function uiSessionCwdOf(sessions, sessionId) {
      const id = asString(sessionId)
      if (id === '' || sessions === null || sessions === undefined) return ''
      try {
        const list = sessions.list
        if (list === null || list === undefined || typeof list.getSnapshot !== 'function') return ''
        const snapshot = list.getSnapshot()
        const byId = snapshot === null || typeof snapshot !== 'object' ? null : snapshot.byId
        if (byId === null || byId === undefined || typeof byId !== 'object') return ''
        const summary = byId[id]
        return summary === null || summary === undefined || typeof summary !== 'object' ? '' : asString(summary.cwd)
      } catch {
        /* 宿主服务形状漂移：按「没有 cwd」处理，主页给「没有工作目录」空态 */
        return ''
      }
    }

    /**
     * 会话当前工作目录的**实时投影**（宿主 `workingDirectory`，工作树派单时从源检出切到工作树检出）。
     *
     * 只读；`sessions.binding(id)` 是宿主 client 会话服务上的公开方法（官方 ui-chat 的 `file-path.ts` 同款用法）。
     * 缺服务 / 未 materialize / 旧宿主没有这个投影都返回 null（调用方回退 header `cwd`），绝不抛（INV-3）。
     * @param {any} sessions `ctx.sessions`（缺服务时 undefined）
     * @param {string} sessionId
     * @returns {{ getSnapshot: Function, subscribe?: Function } | null} 有 `getSnapshot` 才算可用
     */
    function uiSessionWorkingDirectoryOf(sessions, sessionId) {
      const id = asString(sessionId)
      if (id === '' || sessions === null || sessions === undefined) return null
      if (typeof sessions.binding !== 'function') return null
      let binding
      try {
        binding = sessions.binding(id)
      } catch {
        return null
      }
      const session = uiIsObject(binding) ? binding.session : null
      const projections = session === null ? null : uiIsObject(session.projections) ? session.projections : null
      if (projections === null || typeof projections.faceOf !== 'function') return null
      let face
      try {
        face = projections.faceOf('workingDirectory')
      } catch {
        return null
      }
      return face !== null && typeof face === 'object' && typeof face.getSnapshot === 'function' ? face : null
    }

    /**
     * 会话列表摘要里带的 `workingDirectory` 投影值（`projectionsBySession[id].values.workingDirectory`）。
     *
     * `sessions.binding` 不可用（会话未 materialize / 旧宿主）时的第二来源：列表快照里投影值随会话更新，
     * 但读不到「写入瞬时」，只作回退；读不出来返回空串。
     * @param {any} sessions
     * @param {string} sessionId
     * @returns {string}
     */
    function uiSessionProjectedCwdOf(sessions, sessionId) {
      const id = asString(sessionId)
      if (id === '' || sessions === null || sessions === undefined) return ''
      try {
        const list = sessions.list
        if (list === null || list === undefined || typeof list.getSnapshot !== 'function') return ''
        const snapshot = list.getSnapshot()
        const bySession = snapshot === null || typeof snapshot !== 'object' ? null : snapshot.projectionsBySession
        if (bySession === null || bySession === undefined || typeof bySession !== 'object') return ''
        const entry = bySession[id]
        const values = entry === null || entry === undefined || typeof entry !== 'object' ? null : entry.values
        if (values === null || typeof values !== 'object') return ''
        return asString(values.workingDirectory)
      } catch {
        return ''
      }
    }

    /**
     * 项目路径 = 会话的**实际工作目录**（R-85 / 提案 0081）：先读 `workingDirectory` 投影（工作树派单 = 工作树检出），
     * 再读列表快照里的同值投影，最后回退会话摘要的 header `cwd`（普通会话与 v0.60.0 行为一致）。
     * @param {any} sessions
     * @param {string} sessionId
     * @returns {string} 绝对路径；都读不到返回空串（主页给「没有工作目录」空态）
     */
    function uiSessionProjectPathOf(sessions, sessionId) {
      const face = uiSessionWorkingDirectoryOf(sessions, sessionId)
      if (face !== null) {
        try {
          const current = asString(face.getSnapshot())
          if (current !== '') return current
        } catch {
          /* 投影坏了按「没有」处理，走下一来源 */
        }
      }
      const projected = uiSessionProjectedCwdOf(sessions, sessionId)
      if (projected !== '') return projected
      return uiSessionCwdOf(sessions, sessionId)
    }

    /** 项目展示名 = 路径尾段（不再读 `/projects` 清单：项目就是会话的工作目录）。 */
    function uiProjectNameOf(projectPath) {
      const target = asString(projectPath).replace(/[\\/]+$/, '')
      if (target === '') return ''
      const parts = target.split(/[\\/]/).filter((part) => part !== '')
      return parts.length > 0 ? parts[parts.length - 1] : target
    }

    /**
     * 会话绑定：项目 = 当前会话的实际工作目录（D58 / 提案 0072 的「只跟会话 cwd」按 R-85 细化）。
     *
     * v0.59.0 之前这里还有「清单 → 手选覆盖 / managed 判定 / 上次打开页记忆」三件套；现在全部退役：
     * 换会话就是换项目，主页每次都是落点（不再自动进上次那页）。
     * 订阅 `workingDirectory` 投影：会话被工作树服务切走 / 切回时画布自动换项目，不必关开 tab；
     * 订阅失败只退化成「不跟随」（projectPath 每次渲染仍按投影 + 回退计算，绝不抛）。
     * @param {{ sessionId?: string, sessions?: any }} input
     */
    function useUiCanvasCwd(input) {
      const settings = uiIsObject(input) ? input : {}
      const sessionId = asString(settings.sessionId)
      const sessions = settings.sessions
      const [projectPath, setProjectPath] = useState(() => uiSessionProjectPathOf(sessions, sessionId))
      useEffect(() => {
        // 首帧 state 初始化时投影可能还没同步到位：挂载后再对一次。
        setProjectPath(uiSessionProjectPathOf(sessions, sessionId))
        const recompute = () => {
          setProjectPath(uiSessionProjectPathOf(sessions, sessionId))
        }
        // 两个来源都尽量订阅：投影面（写入即推送）+ 会话列表快照（投影值随清单刷新）。
        // 没有 subscribe 的来源直接跳过；订阅失败只退化成「不跟随」，不影响首帧算出来的项目。
        const sources = [uiSessionWorkingDirectoryOf(sessions, sessionId)]
        const list = sessions !== null && typeof sessions === 'object' ? sessions.list : undefined
        if (list !== null && list !== undefined && typeof list === 'object') sources.push(list)
        const unsubscribes = []
        for (const source of sources) {
          if (source === null || source === undefined || typeof source.subscribe !== 'function') continue
          try {
            const unsubscribe = source.subscribe(recompute)
            if (typeof unsubscribe === 'function') unsubscribes.push(unsubscribe)
          } catch {
            /* 单个来源订阅失败不影响其它来源 */
          }
        }
        if (unsubscribes.length === 0) return undefined
        return () => {
          for (const unsubscribe of unsubscribes.splice(0)) {
            try {
              unsubscribe()
            } catch {
              /* 幂等清理 */
            }
          }
        }
      }, [sessionId, sessions])
      return { sessionId, projectPath, projectName: uiProjectNameOf(projectPath) }
    }

    // ==== src/client/capabilities/sketches/viewmodel/use-ui-panel.js ====
    /**
     * dsh-vibe-studio — sketches 能力 ViewModel：页面 + 旁注会话（client，R-59 / 提案 0055）
     *
     * 状态机：清单（idle / loading / ready / error）→ 单页（ready / error）→ 旁注草稿（dirty / saved）。
     * 写盘只有一条路：用户点「保存」→ `saveUiAnnotations`（只写旁注文件；HTML 永不写）。
     *
     * 并发协议（两个 digest）：
     *  - 页面被 AI / 外部改过：打开时记 `page.digest`；保存时带上，host 不一致 → 409 SKETCH_STALE；
     *  - 旁注被别的窗口改过：打开时记 `annotationsDigest`；保存时带上，host 不一致 → 409 SKETCH_ANNOTATIONS_STALE。
     * 「检查更新」只把新版本放进 `pending`，不自动覆盖本地草稿；用户点「重新载入」才应用。
     *
     * 本文件不碰真实 DOM：元素树由 View 的 iframe 解析后经 `onTreeBuilt` 回传（探针跑纯函数）。
     */

    /**
     * @param {{ projectPath?: string, fetchImpl?: Function, sendToSession?: Function }} [input]
     *   sendToSession：把一段文本投递到当前中栏会话（由座位装配注入；缺省 = 不能发送，动作只提示）
     */
    function useUiPanel(input) {
      const settings = uiIsObject(input) ? input : {}
      const projectPath = uiAsString(settings.projectPath)
      const fetchImpl = settings.fetchImpl
      const sendToSessionImpl = typeof settings.sendToSession === 'function' ? settings.sendToSession : null

      const [list, setList] = useState(() => ({ status: 'idle', pages: [], parents: {}, statuses: {}, indexError: null, error: null }))
      const [listToken, setListToken] = useState(0)
      /** 主页状态筛选（R-93）：all = 目录树；其余切成平铺状态视图。只在当前 tab 内存。 */
      const [statusFilter, setStatusFilter] = useState(UI_PAGE_STATUS_ALL)
      /** 目录树里被折叠的分组（R-92：只在当前 tab 内存，不落盘、不记忆）。 */
      const [collapsedGroups, setCollapsedGroups] = useState(() => ({}))
      const [pageId, setPageId] = useState('')
      const [item, setItem] = useState(null)
      const [annotations, setAnnotations] = useState(() => uiEmptyAnnotations('', ''))
      const [dirty, setDirty] = useState(false)
      const [selection, setSelection] = useState('')
      const [tree, setTree] = useState(null)
      const [message, setMessage] = useState(null)
      const [pending, setPending] = useState(null)
      const [diff, setDiff] = useState(null)
      const [saving, setSaving] = useState(false)
      const [sizeSaving, setSizeSaving] = useState(false)
      const [sending, setSending] = useState(false)
      /** 正在删除的页面 id（空串 = 没有删除在跑）：主页据此把确认条切成「删除中…」并禁用。 */
      const [deletingId, setDeletingId] = useState('')
      /**
       * 等待二次确认的页面 id（空串 = 没有确认条）。删除是**两步**（R-76）：第一次点只是把卡片变成
       * 就地确认条（`askDelete`），第二次点才 `deletePage` 发请求——右栏窄，弹层会遮住「刚点的是哪张卡」。
       */
      const [confirmingId, setConfirmingId] = useState('')
      const savedAnnotationsDigestRef = useRef('')
      const projectPathRef = useRef(projectPath)
      /**
       * 瞬时提示序号（提案 0059 / R-63）：浮层按 `seq` 重挂计时器，所以同一条文案再来一次
       * （连点两次「重新载入」）也会重新显示 4 秒，而不是被上一次的计时提前收走。
       */
      const messageSeqRef = useRef(0)
      /** 发送的同步锁：按钮禁用依赖渲染后的 state，连点两次会在同一帧都读到 false（P-1 的重复提交）。 */
      const sendingRef = useRef(false)
      /**
       * 标注输入里的 `/` 技能 / `@` 页面检索（R-77 / v0.64.0；v0.66.0 / R-79 起状态机在 kernel）。
       *
       * 触发判据 / 候选 / 键盘 / 写回都在 kernel 的 `mention.js` + `mention-field.js`（与任务正文共用）；
       * 这里只提供候选来源与「写回哪一格」：`field = 'prompt'` 写选中元素的提示词，
       * `field = 'insert'` 按 `mention.id` 写对应占位旁注的提示词。
       * 菜单是**用户按键拉起**的，关掉（Esc / 选中 / 换元素 / 换页）后不再自己弹回来。
       */
      const pageSkills = useMemo(() => (item !== null && Array.isArray(item.skills) ? item.skills : []), [item])
      const mentionSources = useMemo(() => ({
        skills: pageSkills,
        pages: list.pages,
        currentPageId: pageId,
      }), [pageSkills, list.pages, pageId])
      const mentionField = useMentionField({
        sources: mentionSources,
        kinds: ['skill', 'page'],
        textOf: (state) => {
          const items = Array.isArray(annotations.items) ? annotations.items : []
          if (state.field === 'insert') {
            return uiAsString(items.find((entry) => entry?.id === state.id)?.prompt)
          }
          return uiAsString(items.find((entry) => entry?.kind === UI_KIND_PROMPT && entry?.target === selection)?.prompt)
        },
        commit: (state, applied) => {
          if (state.field === 'insert') setItemPrompt(state.id, applied.text)
          else setPrompt(applied.text)
        },
      })

      /** 弹一条瞬时提示（浮层 toast，不占文档流；`tone: 'error'` 停留更久且可手关）。 */
      const notify = useCallback((tone, text) => {
        messageSeqRef.current += 1
        setMessage({ tone, text, seq: messageSeqRef.current })
      }, [])

      // 0) 切项目：先关掉当前页面，避免拿旧页面 id 去新项目里读（清单由下面的 effect 重读）。
      useEffect(() => {
        if (projectPathRef.current === projectPath) return
        projectPathRef.current = projectPath
        setPageId('')
        setConfirmingId('')
        setCollapsedGroups({})
        setStatusFilter(UI_PAGE_STATUS_ALL)
        setMessage(null)
        setPending(null)
        setDiff(null)
      }, [projectPath])

      // 1) 项目变化 / 手动刷新 → 重读清单（读面零写入）。
      useEffect(() => {
        if (projectPath === '') {
          setList({ status: 'ready', pages: [], parents: {}, statuses: {}, indexError: null, error: null })
          return undefined
        }
        let alive = true
        setList((previous) => ({
          status: 'loading',
          pages: previous.pages,
          parents: previous.parents,
          statuses: previous.statuses,
          indexError: previous.indexError,
          error: null,
        }))
        fetchUiPageList({ projectPath, fetchImpl })
          .then((value) => {
            if (!alive) return
            setList({ status: 'ready', pages: value.pages, parents: value.parents, statuses: value.statuses, indexError: value.indexError, error: null })
          })
          .catch((error) => {
            if (!alive) return
            setList({
              status: 'error',
              pages: [],
              parents: {},
              statuses: {},
              indexError: null,
              error: { code: uiAsString(error?.code), message: errorMessageOf(error, '读取页面清单失败') },
            })
          })
        return () => {
          alive = false
        }
      }, [projectPath, listToken])

      // 2) 换页面 → 读单页（HTML + 旁注 + digest）；读取期间保留旧页面直到新页面到达，避免闪烁。
      useEffect(() => {
        if (projectPath === '' || pageId === '') {
          setItem(null)
          setAnnotations(uiEmptyAnnotations('', ''))
          setDirty(false)
          setSelection('')
          setTree(null)
          setPending(null)
          setDiff(null)
          return undefined
        }
        let alive = true
        setItem((previous) => ({ status: 'loading', id: pageId, page: previous?.page ?? null }))
        fetchUiPageItem({ projectPath, id: pageId, fetchImpl })
          .then((value) => {
            if (!alive) return
            setItem({ status: 'ready', ...value })
            setAnnotations(uiNormalizeAnnotations(value.annotations, value.page.id, value.page.digest))
            savedAnnotationsDigestRef.current = value.annotationsDigest
            setDirty(false)
            setSelection('')
            setTree(null)
            setPending(null)
            setDiff(null)
            mentionField.mentionClose()
          })
          .catch((error) => {
            if (!alive) return
            setItem({ status: 'error', id: pageId, error: { code: uiAsString(error?.code), message: errorMessageOf(error, '读取页面失败') } })
          })
        return () => {
          alive = false
        }
      }, [projectPath, pageId])

      /** 重读清单（AI 刚写的新页面立刻可见）。 */
      const reloadList = useCallback(() => {
        setConfirmingId('')
        setListToken((token) => token + 1)
      }, [])

      /** 切状态筛选（all = 目录树；unset / 五状态 = 平铺状态视图）；确认条随筛选收起。 */
      const selectStatusFilter = useCallback((next) => {
        const value = uiAsString(next)
        if (value !== UI_PAGE_STATUS_ALL && value !== UI_PAGE_STATUS_UNSET && !UI_PAGE_STATUS_VALUES.includes(value)) return
        setStatusFilter(value)
        setConfirmingId('')
      }, [])

      /** 打开一页（主页卡片 / 面包屑的「换一页」）。 */
      const openPage = useCallback((id) => {
        setPageId(uiAsString(id))
        setConfirmingId('')
        setMessage(null)
      }, [])

      /** 页面 id → 标题（跳转条 / 树行 / 选中卡共用一份；缺标题回退 id）。 */
      const pageTitles = useMemo(() => {
        const map = {}
        for (const page of Array.isArray(list.pages) ? list.pages : []) {
          const id = uiAsString(page?.id)
          if (id === '') continue
          const title = uiAsString(page?.title)
          map[id] = title === '' ? id : title
        }
        return map
      }, [list.pages])

      /**
       * 跳转守卫（R-94）：目标必须是清单里的页；自跳静默；载入中 / 未保存草稿 / 目标缺失都挡住并提示。
       * 返回 true = 真的跳了（调用方据此决定是否收起面板等）。
       */
      const canNavigateTo = useCallback((id) => {
        const target = uiNavTargetOf(list.pages, id)
        const guard = uiNavGuardOf({
          target: target.id,
          current: pageId,
          exists: target.exists,
          dirty,
          loading: list.status !== 'ready' || (item !== null && item.status === 'loading'),
        })
        if (guard.ok) return { ok: true, target }
        if (guard.code !== 'SELF' && guard.code !== 'NO_TARGET') {
          notify('error', guard.code === 'MISSING'
            ? UI_TEXT.nav.blocked.missing + target.id + UI_TEXT.nav.blocked.missingHint
            : uiAsString(UI_TEXT.nav.blocked[guard.code]))
        }
        return { ok: false, target }
      }, [dirty, item, list.pages, list.status, notify, pageId])

      /** 沿页面里的 data-vs-nav 跳一页；失败只提示，不换页、不写盘。 */
      const navigateTo = useCallback((id) => {
        const result = canNavigateTo(id)
        if (!result.ok) return false
        setPageId(result.target.id)
        setConfirmingId('')
        setMessage(null)
        return true
      }, [canNavigateTo])

      /** 回清单（「← 主页」）。 */
      const closePage = useCallback(() => {
        setPageId('')
        setConfirmingId('')
        setMessage(null)
        setListToken((token) => token + 1)
      }, [])

      /** 第一步：把卡片展开成就地确认条（不发请求、不写盘）。 */
      const askDelete = useCallback((id) => {
        const target = uiAsString(id)
        if (target === '') return
        setConfirmingId(target)
      }, [])

      /** 取消确认（回到普通卡片）。 */
      const cancelDelete = useCallback(() => setConfirmingId(''), [])

      /**
       * 保存 / 清除页面尺寸（R-101 / 提案 0100）：只有用户点「应用 / 恢复默认」才调用。
       * `size = null` = 删除本页 size.json；baseSizeDigest 来自 item，冲突由 host 回 409。
       */
      const saveSize = useCallback((size) => {
        const current = item
        if (current === null || current.status !== 'ready' || sizeSaving) return Promise.resolve(false)
        setSizeSaving(true)
        return saveUiSize({
          projectPath,
          id: current.page.id,
          size,
          baseSizeDigest: uiAsString(current.sizeDigest),
          fetchImpl,
        })
          .then((value) => {
            setSizeSaving(false)
            setItem((previous) => (previous === null || previous.status !== 'ready'
              ? previous
              : { ...previous, size: value.size, sizeDigest: value.digest, sizeUpdatedAt: value.updatedAt, sizeError: null }))
            notify('ok', size === null ? UI_TEXT.size.resetDone : UI_TEXT.size.saved)
            return true
          })
          .catch((error) => {
            setSizeSaving(false)
            const hint = errorHintOf(error)
            notify('error', errorMessageOf(error, '保存尺寸失败') + (hint === '' ? '' : ' · ' + hint))
            return false
          })
      }, [fetchImpl, item, notify, projectPath, sizeSaving])

      /**
       * 删除一页（R-76 / 提案 0072）：物理删 `<id>.html` + 同名旁注，带 `htmlDigest` 乐观并发校验。
       *
       * 只在用户**两次点击**后调用（主页卡片「删除」→ 确认条「删除」）：ViewModel 不自己弹确认。
       * digest 取自清单条目——清单是用户看到的东西，磁盘变了就 409 SKETCH_STALE，刷新后重试，
       * 不会删掉 AI 刚写的新版本。失败只 toast（画布其余功能不受影响），返回 false 让视图保留确认条。
       * @param {string} id 页面 id
       * @returns {Promise<boolean>} 是否真的删掉了
       */
      const deletePage = useCallback((id) => {
        const target = uiAsString(id)
        if (target === '') return Promise.resolve(false)
        if (deletingId !== '') return Promise.resolve(false)
        if (list.status !== 'ready') {
          notify('error', '清单还没读完：稍等一下再删。')
          return Promise.resolve(false)
        }
        const entry = (Array.isArray(list.pages) ? list.pages : []).find((page) => uiAsString(page?.id) === target)
        const digest = entry === undefined ? '' : uiAsString(entry.htmlDigest)
        if (digest === '') {
          notify('error', '清单里没有这一页的文件摘要：先点「刷新」再删。')
          return Promise.resolve(false)
        }
        setDeletingId(target)
        return deleteUiPage({ projectPath, id: target, htmlDigest: digest, fetchImpl })
          .then((value) => {
            setDeletingId('')
            setConfirmingId('')
            const deletedAnnotations = value !== null && value !== undefined && value.annotations === true
            notify('ok', UI_TEXT.delete.done + target + '.html' + (deletedAnnotations ? '（含旁注）' : '（本来没有旁注）'))
            if (pageId === target) setPageId('')
            setListToken((token) => token + 1)
            return true
          })
          .catch((error) => {
            setDeletingId('')
            const hint = errorHintOf(error)
            notify('error', errorMessageOf(error, '删除页面失败') + (hint === '' ? '' : ' · ' + hint))
            return false
          })
      }, [deletingId, fetchImpl, list.pages, list.status, notify, pageId, projectPath])

      /** 重新载入当前页（丢弃本地旁注草稿，按磁盘版本重读）。 */
      const reloadPage = useCallback(() => {
        if (pageId === '') return
        setListToken((token) => token + 1)
        setItem((previous) => ({ status: 'loading', id: pageId, page: previous?.page ?? null }))
        fetchUiPageItem({ projectPath, id: pageId, fetchImpl })
          .then((value) => {
            setItem({ status: 'ready', ...value })
            setAnnotations(uiNormalizeAnnotations(value.annotations, value.page.id, value.page.digest))
            savedAnnotationsDigestRef.current = value.annotationsDigest
            setDirty(false)
            setSelection('')
            setTree(null)
            setPending(null)
            setDiff(null)
            notify('ok', '已重新载入磁盘版本。')
          })
          .catch((error) => {
            setItem({ status: 'error', id: pageId, error: { code: uiAsString(error?.code), message: errorMessageOf(error, '读取页面失败') } })
          })
      }, [projectPath, pageId, notify])

      /** 选中元素（data-vs-id）；空串 = 取消选中。换元素时关掉检索菜单（旧候选已不属于这一格）。 */
      const selectElement = useCallback((vsId) => {
        setSelection(uiAsString(vsId))
        mentionField.mentionClose()
      }, [mentionField.mentionClose])

      /** iframe 解析出的元素树（含真实 DOM 引用，高亮 / 占位用它）。 */
      const onTreeBuilt = useCallback((rows, ids) => {
        setTree({ rows, ids })
      }, [])

      /** 选中元素当前的提示词（没写过 = 空串）。 */
      const promptOfSelection = uiAsString(
        (Array.isArray(annotations.items) ? annotations.items : [])
          .find((entry) => entry.kind === UI_KIND_PROMPT && entry.target === selection)?.prompt,
      )

      /** 写 / 清空选中元素的提示词（空串 = 删除这条提示词）。 */
      const setPrompt = useCallback((text) => {
        if (!isUiKebab(selection)) return
        setAnnotations((previous) => ({
          ...previous,
          items: uiUpsertPrompt(previous.items, selection, text, new Date().toISOString()),
        }))
        setDirty(true)
        setMessage(null)
      }, [selection])

      /** 插入占位旁注（组件库拖放 / 点击）。 */
      const insertComponent = useCallback((componentId, position) => {
        const component = uiAsString(componentId)
        if (component === '') return
        const parent = uiAsString(position?.parent) || 'body'
        const requested = Number.isInteger(position?.index) ? position.index : 0
        const normalized = tree === null
          ? { parent, index: requested }
          : uiInsertPositionOf(tree.rows, parent, requested)
        const input = {
          parent: normalized.parent,
          index: normalized.index,
          component,
          prompt: uiComponentPromptOf(component),
        }
        setAnnotations((previous) => ({ ...previous, items: uiAddInsert(previous.items, input, new Date().toISOString()) }))
        setDirty(true)
        notify('ok', '已插入占位「' + uiComponentLabelOf(component) + '」：保存后 AI 会按它补真实结构。')
      }, [tree, notify])

      const markDone = useCallback((id) => {
        setAnnotations((previous) => ({ ...previous, items: uiSetStatus(previous.items, id, UI_STATUS_DONE) }))
        setDirty(true)
      }, [])

      const reopenItem = useCallback((id) => {
        setAnnotations((previous) => ({ ...previous, items: uiSetStatus(previous.items, id, UI_STATUS_OPEN) }))
        setDirty(true)
      }, [])

      const removeItem = useCallback((id) => {
        setAnnotations((previous) => ({ ...previous, items: uiRemoveItem(previous.items, id) }))
        setDirty(true)
      }, [])

      const setItemPrompt = useCallback((id, text) => {
        setAnnotations((previous) => ({ ...previous, items: uiSetPrompt(previous.items, id, text) }))
        setDirty(true)
      }, [])

      const clearMessage = useCallback(() => setMessage(null), [])

      /** 保存旁注（唯一写盘点）。 */
      const save = useCallback(() => {
        const current = item
        if (current === null || current.status !== 'ready' || saving) return Promise.resolve(false)
        if (!dirty) {
          notify('ok', '没有需要保存的改动。')
          return Promise.resolve(false)
        }
        setSaving(true)
        const document = {
          format: UI_ANNOTATIONS_FORMAT,
          page: current.page.id,
          baseHtmlDigest: current.page.digest,
          updatedAt: '',
          items: annotations.items,
        }
        return saveUiAnnotations({
          projectPath,
          id: current.page.id,
          annotations: document,
          baseHtmlDigest: current.page.digest,
          baseAnnotationsDigest: savedAnnotationsDigestRef.current,
          fetchImpl,
        })
          .then((value) => {
            setSaving(false)
            savedAnnotationsDigestRef.current = value.digest
            setItem((previous) => (previous === null ? previous : { ...previous, annotationsDigest: value.digest, annotationsUpdatedAt: value.updatedAt }))
            setDirty(false)
            notify('ok', '旁注已保存（页面 HTML 未改动）。')
            setListToken((token) => token + 1)
            return true
          })
          .catch((error) => {
            setSaving(false)
            const code = uiAsString(error?.code)
            const hint = errorHintOf(error)
            notify('error', errorMessageOf(error, '保存注解失败') + (hint === '' ? '' : ' · ' + hint))
            if (code === 'SKETCH_STALE' || code === 'SKETCH_ANNOTATIONS_STALE') setDirty(true)
            return false
          })
      }, [annotations.items, dirty, fetchImpl, item, notify, projectPath, saving])

      /**
       * 一键把当前页面的位置 + 待处理标注发给中栏会话（R-72 / 提案 0068）。
       *
       * 有未保存草稿时先走 `save()`：否则 AI 改完页面，用户再保存就会撞 `SKETCH_STALE`，
       * 而「重新载入」会丢掉这份草稿。按钮文案由 View 按 `dirty` 显示「保存并发送」。
       * 投递只发文本，不写任何文件；失败只 toast（缺会话服务 / 服务异常都不抛穿）。
       */
      const sendAnnotations = useCallback((scene) => {
        const current = item
        if (current === null || current.status !== 'ready' || sending || saving || sendingRef.current) {
          return Promise.resolve(false)
        }
        const openItems = (Array.isArray(annotations.items) ? annotations.items : [])
          .filter((entry) => uiAsString(entry?.status) === UI_STATUS_OPEN)
        if (openItems.length === 0) {
          notify('ok', '本页没有待处理标注：先选中元素写提示词，再发送。')
          return Promise.resolve(false)
        }
        if (sendToSessionImpl === null) {
          notify('error', '发送失败：宿主没有提供会话服务（重启该 profile 的 GUI 后再试）。')
          return Promise.resolve(false)
        }
        const deliver = () => {
          const text = uiSessionMessageOf({
            projectPath,
            pageId: current.page.id,
            pageTitle: current.page.title,
            items: annotations.items,
            danglingIds: uiDanglingItems(annotations.items, uiElementIdsOf(current.page.html)).map((entry) => entry.id),
            // R-100：告诉 AI 这条标注是在哪个变体 / 覆盖层里提的（隐藏场景里的元素也能被定位）。
            scene: uiIsObject(scene) ? scene : null,
          })
          return Promise.resolve()
            .then(() => sendToSessionImpl(text))
            .then(() => {
              notify('ok', '已发送到当前会话（' + String(openItems.length) + ' 条标注）。')
              return true
            })
        }
        sendingRef.current = true
        setSending(true)
        const start = dirty === true ? save() : Promise.resolve(true)
        return start
          .then((saved) => (saved === true ? deliver() : false))
          .catch((error) => {
            notify('error', '发送失败：' + errorMessageOf(error, '会话不可用'))
            return false
          })
          .then((value) => {
            sendingRef.current = false
            setSending(false)
            return value
          })
      }, [annotations.items, dirty, item, notify, projectPath, save, sendToSessionImpl, saving, sending])

      /** 检查更新：读磁盘版本，变了就放进 pending 让用户看差异 / 重新载入（不自动覆盖草稿）。 */
      const checkUpdates = useCallback(() => {
        const current = item
        if (current === null || current.status !== 'ready') return Promise.resolve(false)
        return fetchUiPageItem({ projectPath, id: current.page.id, fetchImpl })
          .then((value) => {
            if (value.page.digest === current.page.digest) {
              notify('ok', '页面没有变化。')
              return false
            }
            const rows = uiDiffText(current.page.html, value.page.html)
            setPending(value)
            setDiff({ rows, summary: uiDiffSummaryOf(rows) })
            notify('ok', '页面已被更新：看差异后点「重新载入」应用（本地草稿不会被覆盖）。')
            return true
          })
          .catch((error) => {
            notify('error', errorMessageOf(error, '检查更新失败'))
            return false
          })
      }, [fetchImpl, item, notify, projectPath])

      /** 应用 pending 版本（丢弃本地旁注草稿；这是用户显式动作）。 */
      const applyPending = useCallback(() => {
        if (pending === null) return
        setItem({ status: 'ready', ...pending })
        setAnnotations(uiNormalizeAnnotations(pending.annotations, pending.page.id, pending.page.digest))
        savedAnnotationsDigestRef.current = pending.annotationsDigest
        setDirty(false)
        setSelection('')
        setTree(null)
        setPending(null)
        setDiff(null)
        notify('ok', '已应用磁盘上的新版本。')
      }, [pending, notify])

      const dismissDiff = useCallback(() => setDiff(null), [])

      // 重新载入 / 切页时 `item.page` 还留着上一版：加载中继续用它渲染与判定（R-69 / 提案 0065）。
      // 只认 status === 'ready' 的话，这段空窗期会让预览闪白、所有标注瞬间「悬空」、
      // 页面问题变成「页面文件是空的」——每次刷新都先弹几条假横幅再收掉。
      const page = item !== null && uiIsObject(item.page) ? item.page : null
      const html = uiPageHtmlOf(item)
      const pageDigest = page === null ? '' : uiAsString(page.digest)
      const idsOfPage = useMemo(() => uiElementIdsOf(html), [html])
      // 场景声明（R-100）：变体轴 / 覆盖层 / id → 所在场景。画布场景栏与标注面板都从这一份读，不各解析一遍。
      const sceneInfo = useMemo(() => uiSceneOf(html), [html])
      // 读失败（没有 page）不判页面问题 / 悬空：没有页面，就没有「页面是空的」这回事。
      const problems = useMemo(() => (page === null ? [] : uiPageProblemList(html)), [html, page])
      const dangling = useMemo(() => (page === null ? [] : uiDanglingItems(annotations.items, idsOfPage)), [annotations.items, idsOfPage, page])
      const counts = useMemo(() => uiAnnotationCountsOf(annotations.items), [annotations.items])
      // 目录树（R-92）+ 状态（R-93）：已失效不进主树；状态视图按当前筛选平铺。
      const mainPages = useMemo(() => uiPageMainPagesOf(list.pages), [list.pages])
      const pageTree = useMemo(() => uiPageTreeOf(mainPages, list.parents), [mainPages, list.parents])
      const pageRows = useMemo(() => uiPageRowsOf(pageTree, collapsedGroups), [collapsedGroups, pageTree])
      const pageTrail = useMemo(() => uiPageTrailOf(pageId, list.pages, list.parents), [list.pages, list.parents, pageId])
      const statusCounts = useMemo(() => uiPageStatusCountsOf(list.pages), [list.pages])
      const statusPages = useMemo(() => uiPageStatusPagesOf(list.pages, statusFilter), [list.pages, statusFilter])
      const pageStatus = useMemo(() => uiPageStatusForIdOf(list.pages, pageId), [list.pages, pageId])
      const toggleGroup = useCallback((id) => {
        const target = uiAsString(id)
        if (target === '') return
        setCollapsedGroups((previous) => {
          const next = { ...previous }
          if (next[target] === true) delete next[target]
          else next[target] = true
          return next
        })
      }, [])
      const selectedRow = useMemo(() => (tree === null ? null : uiRowOfVsId(tree.rows, selection)), [selection, tree])
      /**
       * 选中元素写的跨页记号（R-94）：树行 nav + 清单 → { id, title, exists }；
       * 没写 / 写的是非法 id 时为 null（选中卡不画那一行）。
       */
      const selectedNav = useMemo(() => {
        const navId = selectedRow === null || selectedRow === undefined ? '' : uiAsString(selectedRow.nav)
        return navId === '' ? null : uiNavTargetOf(list.pages, navId)
      }, [list.pages, selectedRow])
      const selectedAnnotation = useMemo(
        () => (Array.isArray(annotations.items) ? annotations.items : []).find(
          (entry) => entry.kind === UI_KIND_PROMPT && entry.target === selection,
        ) ?? null,
        [annotations.items, selection],
      )

      return {
        projectPath,
        list,
        listToken,
        pageTree,
        pageRows,
        pageTrail,
        collapsedGroups,
        toggleGroup,
        statusFilter,
        statusCounts,
        statusPages,
        pageStatus,
        selectStatusFilter,
        // R-94：跨页跳转（页面里写了 data-vs-nav 的元素 → 换页；退回用页态头的父级面包屑）
        pageTitles,
        selectedNav,
        navigateTo,
        pageId,
        item,
        html,
        sceneInfo,
        pageIdOfPage: item !== null && item.status === 'ready' ? item.page.id : '',
        pageTitle: item !== null && item.status === 'ready' && item.page.title !== '' ? item.page.title : pageId,
        pageDigest,
        annotations,
        items: annotations.items,
        counts,
        // R-99：设计说明（只读；有 notes 才出 chip，坏文件只给 notesError 不阻断页面）
        notes: item !== null && uiIsObject(item.notes) ? item.notes : null,
        notesError: item !== null && uiIsObject(item.notesError) ? item.notesError : null,
        notesStale: item !== null && item.notesStale === true,
        notesDigest: item !== null ? uiAsString(item.notesDigest) : '',
        // R-101：页面尺寸（有 size 才出「自定义」徽标；坏文件只给 sizeError）
        size: item !== null && uiIsObject(item.size) ? item.size : null,
        sizeDigest: item !== null ? uiAsString(item.sizeDigest) : '',
        sizeUpdatedAt: item !== null ? uiAsString(item.sizeUpdatedAt) : '',
        sizeError: item !== null && uiIsObject(item.sizeError) ? item.sizeError : null,
        sizeSaving,
        // R-77：`/` 技能 / `@` 页面检索（标注输入用）
        skills: pageSkills,
        skillsError: item !== null ? uiAsString(item.skillsError) : '',
        ...mentionField,
        dirty,
        saving,
        sending,
        deletingId,
        confirmingId,
        selection,
        selectedRow,
        selectedAnnotation,
        promptOfSelection,
        tree,
        problems,
        dangling,
        message,
        pending,
        diff,
        reloadList,
        askDelete,
        cancelDelete,
        deletePage,
        openPage,
        closePage,
        reloadPage,
        selectElement,
        onTreeBuilt,
        setPrompt,
        setItemPrompt,
        insertComponent,
        markDone,
        reopenItem,
        removeItem,
        clearMessage,
        notify,
        save,
        saveSize,
        sendAnnotations,
        checkUpdates,
        applyPending,
        dismissDiff,
      }
    }

    // ==== src/client/capabilities/sketches/view/theme.js ====
    /**
     * dsh-vibe-studio — client View：sketches 能力样式块（R-59 / 提案 0055；R-60 / 提案 0056 起右栏 tab）
     *
     * 只放「画布壳 / 页面清单 / 元素树 / iframe 预览 / 检查器 / 组件库 / 差异」这些分节，经
     * `registerStyleBlock('sketches', …)` 追加进 kernel 那个唯一的样式标签。
     * 宽度自适应（<560px 单列 / >=560px 上预览 + 下两列）用**容器查询**做在 `.vibe-ui-canvas` 上：
     * 判据是画布自己的宽度，不是窗口宽度、也不是 `tabInfo.sidebar.fullscreen`（宿主那个标志只看视口 <768）。
     *
     * 纪律（INV-4 / D22 / D27）：类名统一 `vibe-ui-*`；颜色 / 圆角 / 字体消费宿主令牌并带 fallback；
     * 不写无 fallback 的写死颜色，不引第三方 CSS / 图标包。iframe 内部是被预览页面自己的 CSS 世界，
     * 本样式块不穿透（高亮 / 占位样式由 View 注入到 iframe 文档里）。
     */
    const SKETCHES_STYLES = `
    /* ---------- 右栏画布根（容器查询的容器） ---------- */
    .vibe-ui-canvas {
      box-sizing: border-box;
      /* 抽屉 / 悬浮球用绝对定位，根节点当定位上下文 */
      position: relative;
      /* 宽度仍是容器查询的容器（摆放由 JS 落 data-vibe-ui-layout，宽度相关的细节交给容器查询） */
      container-type: inline-size;
      display: flex;
      flex-direction: column;
      gap: 8px;
      height: 100%;
      min-height: 0;
      padding: 8px;
    }
    .vibe-ui-canvas-head {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .vibe-ui-canvas-head-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }
    /* 页态顶栏的页面标题（R-76：下拉退役，标题只读显示；返回入口是「← 主页」） */
    .vibe-ui-canvas-title {
      flex: 1 1 auto;
      min-width: 0;
      overflow: hidden;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-size: 12px;
      font-weight: 500;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vibe-ui-back { flex: 0 0 auto; }
    /* 「会话头部」一键入口按钮（list 座位，纯文字 + 小图标） */
    .vibe-ui-seat-action {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      height: 26px;
      padding: 0 8px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
      border-radius: var(--dsw-radius-sm, 8px);
      background: transparent;
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font: inherit;
      font-size: 11px;
      cursor: pointer;
    }
    .vibe-ui-seat-action:hover {
      background: var(--dsw-alias-bg-layer-2, #2a2b2d);
      color: var(--dsw-alias-label-primary, #f9fafb);
    }
    .vibe-ui-seat-action-label {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    /* ---------- 画布主体：四态共用一份 DOM（S / T / S2 / P 见下方摆放段） ---------- */
    .vibe-ui-stage {
      display: flex;
      flex: 1 1 auto;
      gap: 8px;
      min-width: 0;
      min-height: 0;
    }
    /* 预览舱**自己是 flex 容器**：唯一的子元素 .vibe-ui-preview 才能撑满高度。 */
    .vibe-ui-stage-preview {
      position: relative;
      display: flex;
      flex: 1 1 auto;
      min-width: 0;
      min-height: 120px;
      overflow: hidden;
    }
    /* 下方面板：grid 两个 pane（元素树 / 标注）+ 状态提示；T 态换成左右两列（见四态段）。 */
    .vibe-ui-stage-below {
      display: grid;
      flex: 1 1 auto;
      gap: 8px;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto minmax(0, 1fr) minmax(0, 1fr);
      grid-template-areas: 'notices' 'tree' 'annotations';
    }
    .vibe-ui-notices {
      grid-area: notices;
      min-width: 0;
      max-height: 40%;
      overflow: hidden auto;
    }
    /* pane：默认不画，四态段里按摆放显示（同一份 DOM 换 CSS）。 */
    .vibe-ui-pane {
      display: none;
      flex-direction: column;
      gap: 6px;
      min-width: 0;
      min-height: 96px;
      padding: 8px;
      overflow: hidden auto;
    }
    .vibe-ui-pane:where([data-vibe-ui-pane='tree']) { grid-area: tree; }
    .vibe-ui-pane:where([data-vibe-ui-pane='annotations']) { grid-area: annotations; }
    .vibe-ui-pane-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 8px;
      padding: 2px 2px 4px;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
    }
    .vibe-ui-pane-head strong { color: var(--dsw-alias-label-secondary, #cfd3d6); font-weight: 500; }
    /* 选中卡：并进「标注」面板（选中时出现）；面板自己滚，卡片不单独占一列。 */
    .vibe-ui-selection-card {
      flex: 0 0 auto;
      max-height: 46%;
      overflow: hidden auto;
    }
    /* P 态底部三 tab：其它摆放一律不画（display 由四态段打开）。 */
    .vibe-ui-tabs {
      display: none;
      flex: 0 0 auto;
      gap: 4px;
    }
    .vibe-ui-tab {
      flex: 1 1 0;
      padding: 6px 0;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
      border-radius: var(--dsw-radius-sm, 8px);
      background: transparent;
      color: var(--dsw-alias-label-caption, #81858c);
      font: inherit;
      font-size: 11px;
      cursor: pointer;
    }
    .vibe-ui-tab[data-active='true'] {
      background: var(--dsw-alias-bg-layer-2, #2a2b2d);
      color: var(--dsw-alias-label-primary, #f9fafb);
    }
    .vibe-ui-tab[data-warn='true'] {
      border-color: var(--dsw-alias-state-warn-primary, #d9a441);
      color: var(--dsw-alias-state-warn-primary, #d9a441);
    }
    /* 悬空的非颜色信号：标注 tab 上一个小「!」（收起态也不能只靠颜色）。 */
    .vibe-ui-tab-warn {
      margin-left: 3px;
      font-weight: 700;
    }

    /* ---------- 模块分块（v0.61.0 / 画布标注 a-1 落地） ----------
     * 用户原话：「这个模块和其他模块的分界线不明显，在边缘加上外框线，使整体能一眼看出界面分了几块」。
     * 以前宽栏只靠 8px 间隙分隔：预览是白页、面板是透底，元素树 / 检查器 / 选中卡与宿主底糊成一片。
     * 现在每个模块都是**一块卡面**——背景 bg-layer-1 + 外框 border-l3 + 圆角 md，块间留 8px 缝露出宿主底，
     * 「顶栏 | 预览 | 元素树 | 检查器（分段内容 / 选中卡）」一眼可见。三种摆放共用这套面（同一份 DOM）。
     * 令牌一律带 fallback（INV-4 / D22）：拿不到宿主令牌时仍是深色卡面，不写死主题色。 */
    .vibe-ui-canvas {
      --vibe-ui-card-bg: var(--dsw-alias-bg-layer-1, #232324);
      --vibe-ui-card-line: var(--dsw-alias-border-l3, #ffffff29);
      --vibe-ui-card-radius: var(--dsw-radius-md, 12px);
    }
    .vibe-ui-canvas-head {
      position: relative; /* 「排版」菜单的定位包含块（R-96） */
      padding: 6px 8px;
      border: 0.5px solid var(--vibe-ui-card-line);
      border-radius: var(--vibe-ui-card-radius);
      background: var(--vibe-ui-card-bg);
    }
    /* 预览舱：白页面前后都要有边界，圆角连同内部 iframe 一起裁（overflow 已在上面设好）。 */
    .vibe-ui-stage-preview {
      border: 0.5px solid var(--vibe-ui-card-line);
      border-radius: var(--vibe-ui-card-radius);
      background: var(--vibe-ui-card-bg);
    }
    /* 下方面板的每块内容：元素树 / 分段内容（标注 / 组件）/ 选中卡，各自一面。 */
    .vibe-ui-stage-below > .vibe-ui-pane,
    .vibe-ui-stage-below > .vibe-ui-selection-card {
      padding: 8px;
      border: 0.5px solid var(--vibe-ui-card-line);
      border-radius: var(--vibe-ui-card-radius);
      background: var(--vibe-ui-card-bg);
    }

    /* ---------- 四态摆放（R-95 / 提案 0094）----------
     * 判据（右栏内宽 660 + 页面比例 r = 宽/高 < 0.6）：纯函数在 use-ui-canvas.js，值落在根节点
     * data-vibe-ui-layout = s / t / s2 / p。同一份 DOM 只换摆放：
     *   s  = 宽 + 竖页：页面左，右侧上下「元素树 / 标注」
     *   t  = 宽 + 方/宽页：页面上（56%），下方左右「元素树 | 标注」
     *   s2 = 窄 + 方/宽页：上页面（46%）/ 中元素树 / 下标注
     *   p  = 窄 + 竖页：页面铺满，底部三 tab（页面 / 元素树 / 标注）
     */
    .vibe-ui-canvas[data-vibe-ui-layout='s'] .vibe-ui-stage {
      flex-direction: row;
      align-items: stretch;
    }
    .vibe-ui-canvas[data-vibe-ui-layout='s'] .vibe-ui-stage-preview { flex: 1 1 auto; }
    .vibe-ui-canvas[data-vibe-ui-layout='s'] .vibe-ui-stage-below {
      flex: 0 0 auto;
      width: min(44%, 340px);
      min-width: 240px;
      grid-template-rows: auto minmax(0, 1fr) minmax(0, 1fr);
    }
    .vibe-ui-canvas[data-vibe-ui-layout='s'] .vibe-ui-pane { display: flex; }

    .vibe-ui-canvas[data-vibe-ui-layout='t'] .vibe-ui-stage { flex-direction: column; }
    .vibe-ui-canvas[data-vibe-ui-layout='t'] .vibe-ui-stage-preview { flex: 0 0 56%; min-height: 0; }
    .vibe-ui-canvas[data-vibe-ui-layout='t'] .vibe-ui-stage-below {
      flex: 1 1 auto;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      grid-template-rows: auto minmax(0, 1fr);
      grid-template-areas: 'notices notices' 'tree annotations';
    }
    .vibe-ui-canvas[data-vibe-ui-layout='t'] .vibe-ui-pane { display: flex; }

    .vibe-ui-canvas[data-vibe-ui-layout='s2'] .vibe-ui-stage { flex-direction: column; }
    .vibe-ui-canvas[data-vibe-ui-layout='s2'] .vibe-ui-stage-preview { flex: 0 0 46%; min-height: 0; }
    .vibe-ui-canvas[data-vibe-ui-layout='s2'] .vibe-ui-pane { display: flex; }

    /* P：页面铺满；切到元素树 / 标注时页面让位、内容区占上方，tab 永远在底部不动。 */
    .vibe-ui-canvas[data-vibe-ui-layout='p'] .vibe-ui-stage { flex-direction: column; }
    .vibe-ui-canvas[data-vibe-ui-layout='p'] .vibe-ui-stage-preview { flex: 1 1 auto; }
    .vibe-ui-canvas[data-vibe-ui-layout='p'] .vibe-ui-stage-below {
      display: none;
      flex: 1 1 auto;
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto minmax(0, 1fr);
      grid-template-areas: 'notices' 'pane';
    }
    .vibe-ui-canvas[data-vibe-ui-layout='p'] .vibe-ui-tabs { display: flex; }
    .vibe-ui-canvas[data-vibe-ui-layout='p'][data-vibe-ui-tab='tree'] .vibe-ui-stage-preview,
    .vibe-ui-canvas[data-vibe-ui-layout='p'][data-vibe-ui-tab='annotations'] .vibe-ui-stage-preview { display: none; }
    .vibe-ui-canvas[data-vibe-ui-layout='p'][data-vibe-ui-tab='tree'] .vibe-ui-stage-below,
    .vibe-ui-canvas[data-vibe-ui-layout='p'][data-vibe-ui-tab='annotations'] .vibe-ui-stage-below { display: grid; }
    .vibe-ui-canvas[data-vibe-ui-layout='p'][data-vibe-ui-tab='tree'] .vibe-ui-pane:where([data-vibe-ui-pane='tree']),
    .vibe-ui-canvas[data-vibe-ui-layout='p'][data-vibe-ui-tab='annotations'] .vibe-ui-pane:where([data-vibe-ui-pane='annotations']) {
      display: flex;
      grid-area: pane;
    }

    /* ---------- 沉浸工作区（R-98 / 提案 0097）----------
     * 同一份 DOM 的第三种视图（data-vibe-ui-view='immersive'）：页面 iframe 铺满整块画布，
     * 工具条 / 滑出面板 / 状态条**全部绝对定位**（不占 iframe 像素；验收：iframe clientWidth/Height = 舱尺寸）。
     * 演示态（data-vibe-ui-runtime='demo'）只留底部状态条——顶部零浮层，工具条用 JS 直接不渲染。
     * 令牌一律带 fallback（INV-4 / D22），颜色不写死主题色。
     */
    .vibe-ui-canvas[data-vibe-ui-view='immersive'] {
      position: relative;
      padding: 0;
      gap: 0;
      overflow: hidden;
    }
    .vibe-ui-im-shell {
      position: absolute;
      inset: 0;
      overflow: hidden;
    }
    .vibe-ui-im-screen {
      position: absolute;
      inset: 0;
      display: flex;
      border: 0;
      border-radius: 0;
      background: #fff;
    }
    .vibe-ui-im-screen > .vibe-ui-preview {
      width: 100%;
      height: 100%;
    }

    /* 左侧工具条：竖排、贴左、垂直居中；一次只高亮一个工具。 */
    .vibe-ui-im-rail {
      position: absolute;
      top: 50%;
      left: 12px;
      z-index: 3;
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 6px;
      border: 0.5px solid var(--vibe-ui-card-line);
      border-radius: var(--vibe-ui-card-radius);
      background: color-mix(in srgb, var(--vibe-ui-card-bg) 92%, transparent);
      transform: translateY(-50%);
      box-shadow: 0 8px 24px #00000040;
    }
    .vibe-ui-im-tool {
      min-width: 48px;
      padding: 6px 4px;
      border: 0;
      border-radius: var(--dsw-radius-sm, 8px);
      background: transparent;
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font: inherit;
      font-size: 11px;
      line-height: 16px;
      cursor: pointer;
    }
    .vibe-ui-im-tool:hover {
      background: var(--dsw-alias-bg-layer-2, #2a2b2d);
      color: var(--dsw-alias-label-primary, #f9fafb);
    }
    .vibe-ui-im-tool[data-active='true'] {
      background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 18%, transparent);
      color: var(--dsw-alias-state-business-primary, #4c8dff);
    }
    .vibe-ui-im-rail-sep {
      height: 1px;
      margin: 3px 2px;
      background: var(--vibe-ui-card-line);
    }
    .vibe-ui-im-rail-action { color: var(--dsw-alias-label-caption, #81858c); }
    /* 页态头的沉浸入口（R-98）：与「▶ 交互」同排，不抢标题宽度。 */
    .vibe-ui-immersive-enter { flex: 0 0 auto; }
    /* 状态条里的演示开关与退出：固定宽，不让文案把状态条挤成两行。 */
    .vibe-ui-im-demo-toggle,
    .vibe-ui-im-exit { flex: 0 0 auto; }

    /* 右侧滑出面板：一次一个工具；收起时 JS 不渲染（零像素）。 */
    .vibe-ui-im-panel {
      position: absolute;
      top: 12px;
      right: 12px;
      bottom: 56px;
      z-index: 4;
      display: flex;
      flex-direction: column;
      width: min(316px, 46%);
      min-width: 220px;
      overflow: hidden;
      border: 0.5px solid var(--vibe-ui-card-line);
      border-radius: var(--vibe-ui-card-radius);
      background: var(--vibe-ui-card-bg);
      box-shadow: 0 12px 32px #00000059;
    }
    .vibe-ui-im-panel-head {
      display: flex;
      flex: 0 0 auto;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 10px;
      border-bottom: 0.5px solid var(--vibe-ui-card-line);
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-size: 12px;
    }
    .vibe-ui-im-panel-close {
      width: 22px;
      height: 22px;
      border: 0;
      border-radius: 999px;
      background: transparent;
      color: var(--dsw-alias-label-caption, #81858c);
      font: inherit;
      font-size: 12px;
      cursor: pointer;
    }
    .vibe-ui-im-panel-close:hover {
      background: var(--dsw-alias-bg-layer-2, #2a2b2d);
      color: var(--dsw-alias-label-primary, #f9fafb);
    }
    .vibe-ui-im-panel-body {
      display: flex;
      flex: 1 1 auto;
      flex-direction: column;
      gap: 8px;
      min-height: 0;
      padding: 10px;
      overflow: hidden auto;
    }
    .vibe-ui-im-block { display: flex; flex-direction: column; gap: 6px; }
    .vibe-ui-im-hint {
      margin: 0;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      line-height: 16px;
    }
    .vibe-ui-im-size { display: flex; flex-direction: column; gap: 6px; }
    .vibe-ui-im-size-row {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 8px;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
    }
    .vibe-ui-im-size-row code {
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-family: ui-monospace, monospace;
      font-size: 11px;
    }
    .vibe-ui-im-focus {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-size: 11px;
    }
    .vibe-ui-im-focus code { color: var(--dsw-alias-state-business-primary, #4c8dff); font-family: ui-monospace, monospace; }

    /* 底部状态条：页面 / 视口 / 待处理 / 保存 / 演示 / 全屏 / 退出。演示态在这条上说清「不联网 + 工具不可用」。 */
    .vibe-ui-im-status {
      position: absolute;
      right: 0;
      bottom: 0;
      left: 0;
      z-index: 5;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 6px 10px;
      border-top: 0.5px solid var(--vibe-ui-card-line);
      background: color-mix(in srgb, var(--vibe-ui-card-bg) 94%, transparent);
      font-size: 11px;
      line-height: 20px;
    }
    .vibe-ui-im-status[data-vibe-ui-runtime='demo'] { border-top-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 60%, transparent); }
    .vibe-ui-im-status-left,
    .vibe-ui-im-status-right {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
    .vibe-ui-im-status-title {
      overflow: hidden;
      max-width: 40ch;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-weight: 500;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vibe-ui-im-status-note,
    .vibe-ui-im-status-blocked,
    .vibe-ui-im-count {
      color: var(--dsw-alias-label-caption, #81858c);
      white-space: nowrap;
    }
    .vibe-ui-im-badge {
      padding: 0 6px;
      border-radius: 999px;
      background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 18%, transparent);
      color: var(--dsw-alias-state-business-primary, #4c8dff);
      font-weight: 500;
      white-space: nowrap;
    }
    .vibe-ui-im-status-blocked { color: var(--dsw-alias-state-warn-primary, #d9a441); }

    /* 交互态**不覆盖任何布局**（R-97 / 提案 0096）：进入交互只切预览里页面的点击语义，
     * 页态头 / 四态摆放 / 页面框像素 / 元素树与标注面板一律不动。
     * 早先这里有三条 [data-vibe-ui-interactive='true'] 覆盖（单列 + 预览 flex 1 1 auto + 下方面板与 tab 隐藏），
     * 那套写法会让预览舱变大、页面跟着放大；probe-client 现在反向断言这些覆盖不存在，别加回来。 */

    /* 隐藏的量测帧（只给「没声明比例」的页面用）：固定定位到视口外，不占布局、不进滚动区、不接事件。 */
    .vibe-ui-probe-frame {
      position: fixed;
      left: -20000px;
      top: 0;
      width: 1280px;
      height: 900px;
      border: 0;
      visibility: hidden;
      pointer-events: none;
    }

    /* ---------- 页态头的比例 / 尺寸读数（R-95 / R-101） ---------- */
    .vibe-ui-ratio-chip,
    .vibe-ui-viewport {
      flex: 0 0 auto;
      padding: 0 6px;
      border-radius: 999px;
      font-size: 10px;
      line-height: 16px;
      white-space: nowrap;
    }
    .vibe-ui-ratio-chip {
      border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
      color: var(--dsw-alias-state-business-primary, #4c8dff);
      font-family: ui-monospace, monospace;
    }
    .vibe-ui-viewport {
      color: var(--dsw-alias-label-caption, #81858c);
      font-variant-numeric: tabular-nums;
    }
    /* 尺寸 chip：一颗按钮同时是读数与入口；自定义 = 提醒色圆点 + 虚边。 */
    .vibe-ui-size-chip {
      flex: 0 0 auto;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      height: 24px;
      padding: 0 8px;
      border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 55%, transparent);
      border-radius: 999px;
      background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 8%, transparent);
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font: 10px/16px ui-monospace, monospace;
      white-space: nowrap;
      cursor: pointer;
    }
    .vibe-ui-size-chip[data-vibe-ui-size-chip='auto'] {
      border-color: var(--dsw-alias-border-l1, #ffffff1f);
      background: transparent;
      color: var(--dsw-alias-label-caption, #81858c);
    }
    .vibe-ui-size-chip:hover { background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 16%, transparent); }
    .vibe-ui-size-chip[data-vibe-ui-size-open='true'] {
      border-color: var(--dsw-alias-state-business-primary, #4c8dff);
      box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 20%, transparent);
    }
    .vibe-ui-size-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--dsw-alias-state-warn-primary, #d9a441); }
    .vibe-ui-size-label { color: var(--dsw-alias-label-primary, #f9fafb); }
    .vibe-ui-size-caret { color: var(--dsw-alias-label-caption, #81858c); font-size: 9px; }

    /* ---------- 手动排版 chip 与菜单（R-96 / 提案 0095）：只对自适应页出现 ----------
     * 提醒色（warn）=「这是你手动定的，不是页面声明的」；菜单浮在顶栏下面，不占文档流
     * （开合不推动预览，与 toast 同一条口径）。 */
    .vibe-ui-layout-chip {
      flex: 0 0 auto;
      padding: 0 6px;
      border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 55%, transparent);
      border-radius: 999px;
      background: transparent;
      color: var(--dsw-alias-state-warn-primary, #d9a441);
      font: 10px/16px ui-monospace, monospace;
      white-space: nowrap;
      cursor: pointer;
    }
    .vibe-ui-layout-chip:hover { background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 12%, transparent); }
    .vibe-ui-layout-chip[data-open='true'] { background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 12%, transparent); }
    .vibe-ui-layout-menu {
      position: absolute;
      z-index: 10;
      top: calc(100% + 4px);
      left: 8px;
      display: flex;
      flex-direction: column;
      gap: 2px;
      width: min(300px, calc(100% - 16px));
      padding: 5px;
      border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 55%, transparent);
      border-radius: var(--dsw-radius-sm, 8px);
      background: var(--dsw-alias-bg-layer-2, #2a2b2d);
      box-shadow: 0 8px 24px #00000066;
    }
    .vibe-ui-layout-option {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 4px 6px;
      border: 0;
      border-radius: 7px;
      background: transparent;
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font: inherit;
      font-size: 11px;
      text-align: left;
      cursor: pointer;
    }
    .vibe-ui-layout-option:hover,
    .vibe-ui-layout-option[data-active='true'] { background: var(--dsw-alias-bg-layer-3, #333436); color: var(--dsw-alias-label-primary, #f9fafb); }
    .vibe-ui-layout-option-check {
      flex: 0 0 auto;
      width: 10px;
      color: var(--dsw-alias-state-business-primary, #4c8dff);
      font-size: 10px;
    }
    .vibe-ui-layout-option-name { flex: 0 0 auto; min-width: 64px; }
    .vibe-ui-layout-option-hint {
      flex: 1 1 auto;
      min-width: 0;
      overflow: hidden;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 10px;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vibe-ui-layout-option-tag {
      flex: 0 0 auto;
      padding: 0 5px;
      border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-success-primary, #58cf8a) 55%, transparent);
      border-radius: 999px;
      color: var(--dsw-alias-state-success-primary, #58cf8a);
      font-size: 9px;
      line-height: 14px;
    }

    /* ---------- 尺寸浮层（R-101 / 提案 0100）：贴页态头下方，不占文档流 ---------- */
    .vibe-ui-size-pop {
      position: absolute;
      z-index: 20;
      top: calc(100% + 4px);
      right: 8px;
      width: min(336px, calc(100% - 16px));
      max-height: calc(100vh - 96px);
      overflow: auto;
      border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
      border-radius: var(--dsw-radius-md, 12px);
      background: var(--dsw-alias-bg-layer-2, #2a2b2d);
      box-shadow: 0 14px 36px #00000080;
    }
    .vibe-ui-size-pop-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      padding: 10px 12px 8px;
      border-bottom: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
    }
    .vibe-ui-size-title { color: var(--dsw-alias-label-primary, #f9fafb); font-size: 13px; line-height: 18px; font-weight: 600; }
    .vibe-ui-size-source {
      padding: 0 6px;
      border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
      border-radius: 999px;
      color: var(--dsw-alias-state-business-primary, #4c8dff);
      font: 10px/16px ui-monospace, monospace;
    }
    .vibe-ui-size-custom {
      padding: 0 6px;
      border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 55%, transparent);
      border-radius: 999px;
      color: var(--dsw-alias-state-warn-primary, #d9a441);
      font-size: 10px;
      line-height: 16px;
    }
    .vibe-ui-size-close {
      display: grid;
      width: 32px;
      height: 32px;
      margin-left: auto;
      padding: 0;
      place-items: center;
      border: 0;
      border-radius: 8px;
      background: transparent;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 13px;
      cursor: pointer;
    }
    .vibe-ui-size-close:hover { background: var(--dsw-alias-bg-layer-3, #333436); color: var(--dsw-alias-label-primary, #f9fafb); }
    .vibe-ui-size-body { padding: 10px 12px 0; }
    .vibe-ui-size-row { display: flex; align-items: flex-start; gap: 8px; }
    .vibe-ui-size-field { display: flex; flex: 1 1 0; flex-direction: column; gap: 4px; min-width: 0; }
    .vibe-ui-size-label { color: var(--dsw-alias-label-secondary, #cfd3d6); font-size: 11px; line-height: 16px; }
    .vibe-ui-size-input-wrap {
      display: flex;
      align-items: center;
      height: 34px;
      padding: 0 8px;
      border: 1px solid var(--dsw-alias-border-l1, #ffffff1f);
      border-radius: 8px;
      background: var(--dsw-alias-bg-layer-1, #232324);
    }
    .vibe-ui-size-input-wrap:focus-within {
      border-color: var(--dsw-alias-state-business-primary, #4c8dff);
      box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 20%, transparent);
    }
    .vibe-ui-size-input-wrap input {
      width: 100%;
      min-width: 0;
      padding: 0;
      border: 0;
      outline: 0;
      background: transparent;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font: 12px/20px ui-monospace, monospace;
      font-variant-numeric: tabular-nums;
    }
    .vibe-ui-size-unit { flex: 0 0 auto; margin-left: 4px; color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; }
    .vibe-ui-size-times { padding-top: 22px; color: var(--dsw-alias-label-caption, #81858c); font-size: 11px; }
    .vibe-ui-size-derived-box {
      display: flex;
      align-items: center;
      height: 34px;
      padding: 0 8px;
      overflow: hidden;
      border: 0.5px dashed var(--dsw-alias-border-l1, #ffffff1f);
      border-radius: 8px;
      background: color-mix(in srgb, #ffffff 3%, transparent);
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font: 12px/20px ui-monospace, monospace;
      font-variant-numeric: tabular-nums;
    }
    .vibe-ui-size-derived-value { color: var(--dsw-alias-label-secondary, #cfd3d6); }
    .vibe-ui-size-auto { margin-left: auto; color: var(--dsw-alias-label-caption, #81858c); font: 9px/16px system-ui, sans-serif; }
    .vibe-ui-size-hint { margin: 8px 0 0; color: var(--dsw-alias-label-caption, #81858c); font-size: 10.5px; line-height: 15px; }
    .vibe-ui-size-error { margin: 8px 0 0; color: var(--dsw-alias-state-error-primary, #f25a5a); font-size: 10.5px; line-height: 15px; }
    .vibe-ui-size-foot { padding: 0 12px 12px; }
    .vibe-ui-size-note { margin: 8px 0 0; color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; line-height: 15px; }
    .vibe-ui-size-acts { display: flex; align-items: center; gap: 6px; margin-top: 10px; }
    .vibe-ui-size-reset {
      margin-right: auto;
      padding: 0;
      border: 0;
      background: transparent;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 10.5px;
      text-decoration: underline;
      text-underline-offset: 2px;
      cursor: pointer;
    }
    .vibe-ui-size-reset:hover { color: var(--dsw-alias-label-secondary, #cfd3d6); }
    .vibe-ui-size-cancel {
      height: 32px;
      padding: 0 12px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
      border-radius: 8px;
      background: transparent;
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-size: 12px;
      cursor: pointer;
    }
    .vibe-ui-size-cancel:hover { background: var(--dsw-alias-bg-layer-3, #333436); color: var(--dsw-alias-label-primary, #f9fafb); }
    .vibe-ui-size-apply {
      height: 32px;
      padding: 0 16px;
      border: 0;
      border-radius: 8px;
      background: var(--dsw-alias-state-business-primary, #4c8dff);
      color: #0b0c0e;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .vibe-ui-size-apply:hover { filter: brightness(1.08); }
    .vibe-ui-size-apply:disabled, .vibe-ui-size-cancel:disabled, .vibe-ui-size-reset:disabled { opacity: .5; cursor: not-allowed; }

    /* ---------- P 态浮动标注框 / 悬停提示（R-95） ---------- */
    .vibe-ui-quick {
      position: absolute;
      z-index: 8;
      width: min(280px, calc(100% - 16px));
      max-height: calc(100% - 16px);
      padding: 8px;
      overflow: hidden auto;
      border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
      border-radius: var(--dsw-radius-md, 12px);
      background: var(--dsw-alias-bg-layer-1, #232324);
      box-shadow: 0 8px 24px #00000066;
    }
    .vibe-ui-quick-close {
      position: absolute;
      top: 4px;
      right: 4px;
      z-index: 1;
      width: 20px;
      height: 18px;
      padding: 0;
      border: 0;
      border-radius: 6px;
      background: transparent;
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font: inherit;
      font-size: 11px;
      cursor: pointer;
    }
    .vibe-ui-hover-tip {
      position: absolute;
      z-index: 7;
      max-width: 240px;
      padding: 6px 8px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
      border-radius: 8px;
      background: var(--dsw-alias-bg-layer-2, #2a2b2d);
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-size: 10.5px;
      line-height: 15px;
      pointer-events: none;
      box-shadow: 0 6px 18px #00000066;
    }
    .vibe-ui-hover-tip strong {
      display: block;
      margin-bottom: 2px;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-weight: 500;
    }
    .vibe-ui-hover-tip p { margin: 0 0 2px; }
    .vibe-ui-hover-tip p:last-child { margin-bottom: 0; }


    /* ---------- 项目主页（R-76 / 提案 0072：tab 落点 = 全部前端页面） ---------- */
    .vibe-ui-home-wrap {
      display: flex;
      flex: 1 1 auto;
      flex-direction: column;
      gap: 8px;
      min-height: 0;
    }
    .vibe-ui-home {
      display: flex;
      flex: 1 1 auto;
      flex-direction: column;
      gap: 8px;
      min-height: 0;
    }
    .vibe-ui-home-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 8px;
      padding: 2px 2px 8px;
      border-bottom: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
    }
    .vibe-ui-home-project {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }
    .vibe-ui-home-name {
      overflow: hidden;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-size: 13px;
      font-weight: 600;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vibe-ui-home-meta {
      overflow: hidden;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      line-height: 16px;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vibe-ui-home-actions {
      display: flex;
      flex: 0 0 auto;
      align-items: center;
      gap: 4px;
    }
    .vibe-ui-home-list {
      display: flex;
      flex: 1 1 auto;
      flex-direction: column;
      gap: 6px;
      min-height: 0;
      overflow: hidden auto;
    }
    /* ---------- 页面状态（R-93 / 提案 0092）：筛选 chip / 徽标 / 状态视图 ---------- */
    .vibe-ui-status-filter {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      padding: 2px;
    }
    .vibe-ui-status-chip {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      min-height: 28px;
      padding: 0 8px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
      border-radius: 999px;
      background: transparent;
      color: var(--dsw-alias-label-caption, #81858c);
      font: inherit;
      font-size: 11px;
      line-height: 16px;
      cursor: pointer;
      transition: background 0.2s cubic-bezier(0.4, 0, 0.2, 1), border-color 0.2s cubic-bezier(0.4, 0, 0.2, 1), color 0.2s cubic-bezier(0.4, 0, 0.2, 1);
    }
    @media (hover: hover) {
      .vibe-ui-status-chip:hover { border-color: var(--dsw-alias-border-l4, #ffffff33); color: var(--dsw-alias-label-primary, #f9fafb); }
    }
    .vibe-ui-status-chip:focus-visible {
      outline: 2px solid var(--dsw-alias-brand-primary, #4c8dff);
      outline-offset: 2px;
    }
    .vibe-ui-status-chip.is-active {
      border-color: color-mix(in srgb, var(--dsw-alias-brand-primary, #4c8dff) 60%, transparent);
      background: color-mix(in srgb, var(--dsw-alias-brand-primary, #4c8dff) 14%, transparent);
      color: var(--dsw-alias-label-primary, #f9fafb);
    }
    .vibe-ui-status-count {
      color: var(--dsw-alias-label-caption, #81858c);
      font-variant-numeric: tabular-nums;
    }
    .vibe-ui-status-chip.is-active .vibe-ui-status-count { color: var(--dsw-alias-label-secondary, #cfd3d6); }
    .vibe-ui-status {
      flex: 0 0 auto;
      padding: 0 6px;
      border: 0.5px solid;
      border-radius: 999px;
      font-size: 10px;
      line-height: 16px;
      font-weight: 500;
      white-space: nowrap;
    }
    .vibe-ui-status[data-vibe-ui-status='aligned'] {
      border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary, #58cf8a) 55%, transparent);
      background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #58cf8a) 12%, transparent);
      color: var(--dsw-alias-state-success-primary, #58cf8a);
    }
    .vibe-ui-status[data-vibe-ui-status='upgrade'] {
      border-color: color-mix(in srgb, var(--dsw-alias-state-warning-primary, #d9a441) 55%, transparent);
      background: color-mix(in srgb, var(--dsw-alias-state-warning-primary, #d9a441) 12%, transparent);
      color: var(--dsw-alias-state-warning-primary, #d9a441);
    }
    .vibe-ui-status[data-vibe-ui-status='new'] {
      border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
      background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 12%, transparent);
      color: var(--dsw-alias-state-business-primary, #4c8dff);
    }
    .vibe-ui-status[data-vibe-ui-status='draft'] {
      border-color: var(--dsw-alias-border-l3, #ffffff2e);
      background: var(--dsw-alias-bg-layer-2, #2a2b2d);
      color: var(--dsw-alias-label-secondary, #cfd3d6);
    }
    .vibe-ui-status[data-vibe-ui-status='obsolete'] {
      border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 55%, transparent);
      background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 12%, transparent);
      color: var(--dsw-alias-state-error-primary, #f25a5a);
    }
    .vibe-ui-card-title-line {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
    }
    .vibe-ui-card-title-line .vibe-ui-card-title { flex: 1 1 auto; min-width: 0; }
    .vibe-ui-card-crumb {
      overflow: hidden;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      line-height: 16px;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vibe-ui-card-crumb-part { color: inherit; }
    .vibe-ui-card-crumb-sep { margin: 0 3px; color: var(--dsw-alias-label-caption, #81858c); opacity: 0.7; }
    .vibe-ui-card[data-vibe-ui-status='obsolete'] { opacity: 0.68; }
    @media (hover: hover) {
      .vibe-ui-card[data-vibe-ui-status='obsolete']:hover { opacity: 0.9; }
    }
    .vibe-ui-status-view-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 2px 2px 0;
    }
    .vibe-ui-status-view-title {
      display: flex;
      flex-direction: column;
      gap: 1px;
      min-width: 0;
    }
    .vibe-ui-status-kicker { color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; line-height: 14px; }
    .vibe-ui-status-view-title strong { font-size: 13px; line-height: 20px; font-weight: 600; color: var(--dsw-alias-label-primary, #f9fafb); }
    .vibe-ui-status-view-count { color: var(--dsw-alias-label-caption, #81858c); font-size: 11px; font-weight: 400; }
    .vibe-ui-status-empty {
      display: flex;
      flex: 1 1 auto;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-height: 120px;
      padding: 24px 12px;
      border: 0.5px dashed var(--dsw-alias-border-l1, #ffffff1f);
      border-radius: var(--dsw-radius-md, 12px);
      color: var(--dsw-alias-label-caption, #81858c);
      text-align: center;
    }
    .vibe-ui-status-empty-title { margin: 0; color: var(--dsw-alias-label-primary, #f9fafb); font-size: 13px; line-height: 20px; }
    .vibe-ui-status-empty-hint { margin: 0; max-width: 28em; font-size: 11px; line-height: 16px; }
    .vibe-ui-page-title-line {
      display: inline-flex;
      flex: 1 1 auto;
      align-items: center;
      gap: 6px;
      min-width: 0;
      overflow: hidden;
    }
    .vibe-ui-card {
      box-sizing: border-box;
      display: flex;
      /* 卡片是 .vibe-ui-home-list（flex 列滚动容器）里的 flex 项：必须不收缩。
         自身 overflow: hidden 会让自动最小高度退化成 0——一旦页面数超过一屏，卡片就被压扁、
         标题被裁掉下半截（列表也不会滚动）。钉住自然高度，溢出交给列表滚动。 */
      flex: 0 0 auto;
      align-items: stretch;
      gap: 0;
      width: 100%;
      padding: 0;
      overflow: hidden;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
      border-radius: var(--dsw-radius-md, 12px);
      background: var(--dsw-alias-bg-layer-1, #232324);
      color: var(--dsw-alias-label-primary, #f9fafb);
      font: inherit;
      font-size: 13px;
      text-align: left;
      transition: border-color 0.2s cubic-bezier(0.4, 0, 0.2, 1);
    }
    @media (hover: hover) {
      .vibe-ui-card:hover { border-color: var(--dsw-alias-border-l4, #ffffff33); }
    }
    .vibe-ui-card[data-invalid='true'] { border-color: var(--dsw-alias-state-error-primary, #f25a5a); }
    /* 二次确认态：就地展开（右栏窄，弹层会遮住「刚点的是哪张卡」），危险色只落在边框与确认条 */
    .vibe-ui-card[data-vibe-ui-confirm='true'] {
      flex-direction: column;
      border-color: var(--dsw-alias-state-error-primary, #f25a5a);
      background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 12%, transparent);
    }
    /* 紧凑条目：一行标题 + 数字计数 + 状态徽标（文件名 / 时间不进列表） */
    .vibe-ui-card-main {
      display: flex;
      flex: 1 1 auto;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      padding: 8px 12px;
      border: 0;
      background: transparent;
      color: inherit;
      font: inherit;
      text-align: left;
      cursor: pointer;
      transition: background 0.2s cubic-bezier(0.4, 0, 0.2, 1);
    }
    @media (hover: hover) {
      .vibe-ui-card-main:hover { background: var(--dsw-alias-bg-layer-2, #2a2b2d); }
    }
    .vibe-ui-card-main:focus-visible,
    .vibe-ui-card-del:focus-visible {
      outline: 2px solid var(--dsw-alias-brand-primary, #4c8dff);
      outline-offset: -2px;
    }
    /* 确认态的卡身是静态块（点标题不该再「打开这一页」） */
    .vibe-ui-card-main-static {
      cursor: default;
      padding-bottom: 4px;
    }
    .vibe-ui-card-main-static:hover { background: transparent; }
    .vibe-ui-card-title {
      overflow: hidden;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-weight: 500;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    /* 只显示数字的计数：子页 / 待处理各一枚，0 不占位；含义靠 title / aria-label 交代 */
    .vibe-ui-count {
      flex: 0 0 auto;
      min-width: 16px;
      padding: 0 5px;
      border-radius: 999px;
      font-size: 10px;
      line-height: 15px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      text-align: center;
    }
    .vibe-ui-count-child {
      color: var(--dsw-alias-brand-primary, #4c8dff);
      background: color-mix(in srgb, var(--dsw-alias-brand-primary, #4c8dff) 14%, transparent);
    }
    .vibe-ui-count-open {
      color: var(--dsw-alias-state-warning-primary, #d9a441);
      background: color-mix(in srgb, var(--dsw-alias-state-warning-primary, #d9a441) 16%, transparent);
    }
    /* 主页条目的页面比例（画布标注 a-7 / R-95 读面延伸）：标题与子页数之间的中性小胶囊；
       声明值等宽显示，未声明用虚线 + caption 色（不改写文件，只读 <html data-vs-ratio>） */
    .vibe-ui-page-ratio {
      flex: 0 0 auto;
      max-width: 88px;
      overflow: hidden;
      padding: 0 5px;
      border: 1px solid var(--dsw-alias-border-l1, #ffffff1f);
      border-radius: 999px;
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-family: var(--dsh-font-family-code-default, ui-monospace, monospace);
      font-size: 10px;
      line-height: 15px;
      font-variant-numeric: tabular-nums;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vibe-ui-page-ratio[data-declared='false'] {
      border-style: dashed;
      color: var(--dsw-alias-label-caption, #81858c);
    }
    /* 主页条目的场景计数（R-100）：变体 / 覆盖层写在同一份 HTML 里，不占页数（虚线胶囊，与比例区分） */
    .vibe-ui-page-scene {
      flex: 0 0 auto;
      overflow: hidden;
      padding: 0 5px;
      border: 1px dashed color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 45%, transparent);
      border-radius: 999px;
      color: var(--dsw-alias-state-business-primary, #4c8dff);
      font-size: 10px;
      line-height: 15px;
      font-variant-numeric: tabular-nums;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vibe-ui-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      line-height: 16px;
    }
    /* 卡片右侧的删除条：常驻（hover 才出现 = 触屏与发现性双输），点它只展开确认，不发请求 */
    .vibe-ui-card-del {
      flex: 0 0 auto;
      min-width: 44px;
      padding: 0 10px;
      border: 0;
      border-left: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
      background: transparent;
      color: var(--dsw-alias-label-caption, #81858c);
      font: inherit;
      font-size: 11px;
      cursor: pointer;
      transition: background 0.2s cubic-bezier(0.4, 0, 0.2, 1), color 0.2s cubic-bezier(0.4, 0, 0.2, 1);
    }
    @media (hover: hover) {
      .vibe-ui-card-del:hover {
        background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 18%, transparent);
        color: var(--dsw-alias-label-primary, #f9fafb);
      }
    }
    .vibe-ui-card-confirm-text {
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-size: 11px;
      line-height: 16px;
    }
    .vibe-ui-card-confirm-actions {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 6px;
      padding: 0 12px 10px;
    }
    /* 危险动作：确认条里的「删除」（颜色来自宿主状态色，不写死） */
    .vibe-ui-danger {
      border-color: transparent;
      background: var(--dsw-alias-state-error-primary, #f25a5a);
      color: var(--dsw-alias-label-primary-inverted, #17181a);
      font-weight: 500;
    }
    @media (hover: hover) {
      .vibe-ui-danger:hover { color: var(--dsw-alias-label-primary-inverted, #17181a); }
    }
    .vibe-ui-danger:disabled { opacity: 0.6; }
    .vibe-ui-new-page { flex: 0 0 auto; }
    /* ---------- 目录树（R-92 / 提案 0091：按入口分级；折叠只在内存） ---------- */
    .vibe-ui-card[data-depth='1'] { width: auto; margin-left: 14px; }
    .vibe-ui-card[data-depth='2'] { width: auto; margin-left: 28px; }
    .vibe-ui-card[data-depth='3'] { width: auto; margin-left: 42px; }
    .vibe-ui-card[data-depth='4'] { width: auto; margin-left: 56px; }
    .vibe-ui-card[data-depth='5'] { width: auto; margin-left: 70px; }
    .vibe-ui-card[data-depth='6'] { width: auto; margin-left: 84px; }
    .vibe-ui-card[data-depth='7'] { width: auto; margin-left: 98px; }
    .vibe-ui-card[data-depth='8'] { width: auto; margin-left: 112px; }
    /* 层级色（v0.85.1 / 画布标注 a-6）：只给目录树，平铺状态视图没有层级语义、不套色。
       色相全部取自宿主令牌：根 = 业务蓝；子页 = 业务蓝与成功绿混出的青（宿主没有青色令牌）；
       孙页 = 完成紫；第 4 层起按 0 / 1 / 2 循环，相邻层级永远不同色。缩进仍是层级主线索。 */
    .vibe-ui-card[data-vibe-ui-tree-card] {
      --vibe-ui-depth-line: var(--dsw-alias-state-business-primary, #4c8dff);
      position: relative;
      border-color: color-mix(in srgb, var(--vibe-ui-depth-line) 30%, transparent);
      background: color-mix(in srgb, var(--vibe-ui-depth-line) 7%, var(--dsw-alias-bg-layer-1, #232324));
    }
    .vibe-ui-card[data-vibe-ui-tree-card][data-depth='0'],
    .vibe-ui-card[data-vibe-ui-tree-card][data-depth='3'],
    .vibe-ui-card[data-vibe-ui-tree-card][data-depth='6'] {
      --vibe-ui-depth-line: var(--dsw-alias-state-business-primary, #4c8dff);
    }
    .vibe-ui-card[data-vibe-ui-tree-card][data-depth='1'],
    .vibe-ui-card[data-vibe-ui-tree-card][data-depth='4'],
    .vibe-ui-card[data-vibe-ui-tree-card][data-depth='7'] {
      --vibe-ui-depth-line: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 40%, var(--dsw-alias-state-success-primary, #4fc3a1) 60%);
    }
    .vibe-ui-card[data-vibe-ui-tree-card][data-depth='2'],
    .vibe-ui-card[data-vibe-ui-tree-card][data-depth='5'],
    .vibe-ui-card[data-vibe-ui-tree-card][data-depth='8'] {
      --vibe-ui-depth-line: var(--dsw-alias-state-done-primary, #9b8cff);
    }
    .vibe-ui-card[data-vibe-ui-tree-card]::before {
      content: '';
      position: absolute;
      top: 0;
      bottom: 0;
      left: 0;
      width: 3px;
      background: var(--vibe-ui-depth-line);
      opacity: 0.9;
    }
    /* 结构问题 / 删除确认的红边优先于层级色 */
    .vibe-ui-card[data-vibe-ui-tree-card][data-invalid='true'],
    .vibe-ui-card[data-vibe-ui-tree-card][data-vibe-ui-confirm='true'] {
      border-color: var(--dsw-alias-state-error-primary, #f25a5a);
    }
    .vibe-ui-card[data-vibe-ui-tree-card][data-vibe-ui-confirm='true'] {
      background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 12%, transparent);
    }
    @media (hover: hover) {
      .vibe-ui-card[data-vibe-ui-tree-card]:hover:not([data-invalid='true']):not([data-vibe-ui-confirm='true']) {
        border-color: color-mix(in srgb, var(--vibe-ui-depth-line) 55%, transparent);
      }
      .vibe-ui-card[data-vibe-ui-tree-card] .vibe-ui-card-main:not(.vibe-ui-card-main-static):hover,
      .vibe-ui-card[data-vibe-ui-tree-card] .vibe-ui-group-toggle:hover {
        background: color-mix(in srgb, var(--vibe-ui-depth-line) 12%, transparent);
      }
    }
    .vibe-ui-group-toggle {
      flex: 0 0 auto;
      width: 24px;
      border: 0;
      border-right: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
      background: transparent;
      color: var(--dsw-alias-label-caption, #81858c);
      font: inherit;
      font-size: 10px;
      cursor: pointer;
    }
    @media (hover: hover) {
      .vibe-ui-group-toggle:hover { background: var(--dsw-alias-bg-layer-2, #2a2b2d); color: var(--dsw-alias-label-primary, #f9fafb); }
    }
    .vibe-ui-group-toggle:focus-visible {
      outline: 2px solid var(--dsw-alias-brand-primary, #4c8dff);
      outline-offset: -2px;
    }
    .vibe-ui-card-confirm-note {
      color: var(--dsw-alias-state-warning-primary, #d9a441);
      font-size: 11px;
      line-height: 16px;
    }
    .vibe-ui-index-warning {
      display: flex;
      align-items: flex-start;
      gap: 6px;
      padding: 6px 8px;
      border: 0.5px solid var(--dsw-alias-state-warning-primary, #d9a441);
      border-radius: var(--dsw-radius-md, 12px);
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-size: 11px;
      line-height: 16px;
    }
    /* 页态顶栏：父级 / 当前页（父级可点回；窄栏整体省略） */
    .vibe-ui-breadcrumb {
      display: flex;
      flex: 1 1 auto;
      align-items: center;
      gap: 2px;
      min-width: 0;
      overflow: hidden;
    }
    .vibe-ui-crumb {
      flex: 0 1 auto;
      max-width: 72px;
      overflow: hidden;
      padding: 0 2px;
      border: 0;
      border-radius: 4px;
      background: transparent;
      color: var(--dsw-alias-brand-primary, #4c8dff);
      font: inherit;
      font-size: 12px;
      text-overflow: ellipsis;
      white-space: nowrap;
      cursor: pointer;
    }
    @media (hover: hover) {
      .vibe-ui-crumb:hover { text-decoration: underline; }
    }
    .vibe-ui-crumb:focus-visible {
      outline: 2px solid var(--dsw-alias-brand-primary, #4c8dff);
      outline-offset: 0;
    }
    .vibe-ui-crumb-sep {
      flex: 0 0 auto;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
    }
    .vibe-ui-breadcrumb .vibe-ui-canvas-title { min-width: 0; }
    .vibe-ui-empty {
      padding: 28px 20px;
      border: 0.5px dashed var(--dsw-alias-border-l4, #ffffff33);
      border-radius: var(--dsw-radius-md, 12px);
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-size: 13px;
      line-height: 20px;
      text-align: center;
    }
    .vibe-ui-empty p { margin: 0 0 10px; }
    .vibe-ui-empty p:last-child { margin-bottom: 0; }

    /* ---------- 元素树 ---------- */
    .vibe-ui-tree {
      flex: 1 1 auto;
      min-height: 0;
      padding: 4px 0;
      overflow: hidden auto;
    }
    .vibe-ui-row {
      display: flex;
      align-items: baseline;
      gap: 6px;
      width: 100%;
      padding: 3px 8px 3px 0;
      border: 0;
      background: transparent;
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font: inherit;
      font-size: 12px;
      line-height: 18px;
      text-align: left;
      cursor: pointer;
      white-space: nowrap;
    }
    @media (hover: hover) {
      .vibe-ui-row:hover { background: var(--dsw-alias-bg-layer-3, #333436); }
    }
    .vibe-ui-row[data-selected='true'] {
      background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 18%, transparent);
      color: var(--dsw-alias-label-primary, #f9fafb);
    }
    .vibe-ui-row[data-no-id='true'] { color: var(--dsw-alias-label-caption, #81858c); }
    .vibe-ui-row-tag {
      color: var(--dsw-alias-state-business-primary, #4c8dff);
      font-family: var(--dsh-font-family-code-default, ui-monospace, monospace);
    }
    .vibe-ui-row-id {
      overflow: hidden;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-family: var(--dsh-font-family-code-default, ui-monospace, monospace);
      font-size: 11px;
      text-overflow: ellipsis;
    }
    .vibe-ui-row-cls, .vibe-ui-row-text {
      overflow: hidden;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      text-overflow: ellipsis;
    }

    /* ---------- iframe 预览 + 缩放舞台（R-61 / 提案 0057） ---------- */
    /* 预览舱自己铺满：舞台按档位算出「缩放后的真实占位」再由这里居中；比例 1 时不加 transform。 */
    .vibe-ui-preview {
      position: relative;
      box-sizing: border-box;
      display: flex;
      flex: 1 1 auto;
      /* 页面框在预览舱里上下左右都居中（比例不是舱比例时两侧留白，不贴顶）。 */
      align-items: center;
      justify-content: center;
      min-width: 0;
      min-height: 0;
      background: #fff;
      overflow: hidden auto;
    }
    /* transform 不参与布局，所以外面这层用换算后的像素尺寸撑出真实占位（窄屏时两侧留白居中）。 */
    .vibe-ui-zoom-center {
      position: relative;
      flex: 0 0 auto;
      min-width: 0;
      min-height: 0;
    }
    .vibe-ui-zoom-stage {
      position: relative;
      overflow: hidden;
    }
    .vibe-ui-frame {
      display: block;
      width: 100%;
      height: 100%;
      border: 0;
      background: #fff;
    }
    .vibe-ui-no-preview {
      padding: 20px;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 12px;
      line-height: 18px;
    }

    /* ---------- 检查器 / 组件库 ---------- */
    .vibe-ui-section { margin: 0 0 12px; }
    .vibe-ui-section:last-child { margin-bottom: 0; }
    .vibe-ui-section-title {
      margin: 0 0 6px;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      font-weight: 500;
      line-height: 16px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .vibe-ui-element {
      padding: 8px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
      border-radius: var(--dsw-radius-sm, 8px);
      background: var(--dsw-alias-bg-layer-2, #2a2b2d);
      font-size: 12px;
      line-height: 18px;
    }
    .vibe-ui-element code {
      color: var(--dsw-alias-state-business-primary, #4c8dff);
      font-family: var(--dsh-font-family-code-default, ui-monospace, monospace);
    }
    .vibe-ui-element-meta { color: var(--dsw-alias-label-caption, #81858c); font-size: 11px; }
    .vibe-ui-textarea {
      box-sizing: border-box;
      width: 100%;
      min-height: 84px;
      margin-top: 6px;
      padding: 8px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
      border-radius: var(--dsw-radius-sm, 8px);
      background: var(--dsw-alias-bg-layer-2, #2a2b2d);
      color: var(--dsw-alias-label-primary, #f9fafb);
      font: inherit;
      font-size: 12px;
      line-height: 18px;
      resize: vertical;
    }
    .vibe-ui-textarea:focus {
      border-color: var(--dsw-alias-state-business-primary, #4c8dff);
      outline: none;
    }
    .vibe-ui-hint {
      margin: 6px 0 0;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      line-height: 16px;
    }
    /* 标注输入里的 / 技能与 @ 页面检索（R-78）：贴在触发符号那一行的悬浮层。
       挂画布根（.vibe-ui-canvas 是定位上下文），left / top / width / max-height 由输入框量出、
       kernel/mention-anchor.js 夹取；菜单本体样式在 kernel 基础块（v0.66.0 / R-79）；
       留在滚动容器里又会被 .vibe-ui-stage-below 裁在边上。 */
    .vibe-ui-mention-layer {
      position: absolute;
      z-index: 30;
      display: flex;
      flex-direction: column;
      min-height: 0;
    }
    .vibe-ui-palette {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .vibe-ui-chip {
      padding: 4px 8px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
      border-radius: 999px;
      background: var(--dsw-alias-bg-layer-2, #2a2b2d);
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font: inherit;
      font-size: 11px;
      line-height: 16px;
      cursor: grab;
    }
    .vibe-ui-chip:active { cursor: grabbing; }
    @media (hover: hover) {
      .vibe-ui-chip:hover {
        border-color: var(--dsw-alias-state-business-primary, #4c8dff);
        color: var(--dsw-alias-label-primary, #f9fafb);
      }
    }
    .vibe-ui-annotations {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .vibe-ui-annotation {
      padding: 7px 8px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
      border-radius: var(--dsw-radius-sm, 8px);
      background: var(--dsw-alias-bg-layer-2, #2a2b2d);
      font-size: 11px;
      line-height: 16px;
    }
    /* 未完成（open）的标注卡带淡警告底色（v0.85.2 / 画布标注 a-anno-1）：一眼看出「这条还没做」；
       描边与底色都从宿主警告令牌混出来，主题换色不会失配。标记完成后回中性卡（只淡出，不染色）。 */
    .vibe-ui-annotation[data-status='open'] {
      border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 55%, var(--dsw-alias-border-l1, #ffffff1f));
      background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 12%, var(--dsw-alias-bg-layer-2, #2a2b2d));
    }
    .vibe-ui-annotation[data-status='done'] { opacity: 0.6; }
    .vibe-ui-annotation[data-dangling='true'] {
      border-color: var(--dsw-alias-state-warn-primary, #d9a441);
    }
    .vibe-ui-annotation-head {
      display: flex;
      align-items: center;
      gap: 6px;
      color: var(--dsw-alias-label-caption, #81858c);
    }
    .vibe-ui-annotation-head code {
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-family: var(--dsh-font-family-code-default, ui-monospace, monospace);
    }
    .vibe-ui-annotation-prompt {
      margin: 4px 0 0;
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      word-break: break-word;
    }
    .vibe-ui-annotation-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      margin-top: 4px;
    }
    .vibe-ui-mini {
      padding: 2px 6px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
      border-radius: 999px;
      background: transparent;
      color: var(--dsw-alias-label-caption, #81858c);
      font: inherit;
      font-size: 10px;
      line-height: 14px;
      cursor: pointer;
    }
    .vibe-ui-mini:active { color: var(--dsw-alias-label-primary, #f9fafb); }

    /* 发送给会话（R-72 / 提案 0068）：与「保存」同级但不抢主按钮；业务蓝描边 + 文字，禁用态降透明度。 */
    .vibe-ui-send {
      border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
      color: var(--dsw-alias-state-business-primary, #4c8dff);
    }
    .vibe-ui-send:disabled {
      opacity: 0.45;
      cursor: default;
    }

    /* ---------- 聚焦（R-73 / 提案 0069） ---------- */
    /* 聚焦舱（v0.57.1 按画布标注改）：条子进流之后预览舱改成「条在上、舞台居中」的竖排。
       - 条子不再用绝对定位浮在画面上：浮着就会压住正在看的那一块（尤其是窄栏 + 小元素时）；
       - 窗户外面的底色跟主题走（「bg-base」：夜间近黑 / 白天白），暗色下不再刷一整片刺眼的白；
       - 舞台 「margin: auto」 在剩下的空间里上下左右居中，舱里也不再滚动（居中靠的是空白，不是滚动）。 */
    .vibe-ui-preview[data-vibe-ui-focusing='true'] {
      flex-direction: column;
      align-items: center;
      justify-content: flex-start;
      overflow: hidden;
      background: var(--dsw-alias-bg-base, #151517);
    }
    .vibe-ui-preview[data-vibe-ui-focusing='true'] .vibe-ui-zoom-center {
      /* 上下左右居中：竖排里 「margin: auto」 把剩余空间平分成四份（比 「justify-content」 更稳，
         因为条子高度会随窄栏折行变化，而 auto 外边距只吃「剩下的」空间）。 */
      margin: auto;
      /* 裁剪窗口的边界：暗色下窗口是白的本来就看得见，白天（窗白背白）靠这半像素说清「看到这里为止」。 */
      border-radius: 2px;
      box-shadow: 0 0 0 0.5px var(--dsw-alias-border-l2, #ffffff1f);
    }
    /* 聚焦条：常驻说明「只看这一个元素」+ 出口 + 尺寸 + 比例读数 + 比例档。
       形制沿用档位控件那颗胶囊（同一套令牌），但它是舱里的第一行 —— 高度由内容撑，窄栏里允许折行。 */
    .vibe-ui-focus-bar {
      position: relative;
      flex: 0 0 auto;
      align-self: stretch;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      margin: 6px 6px 0;
      padding: 3px 4px 3px 3px;
      border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 48%, transparent);
      /* 单行时看着还是胶囊（24px 高 + 12px 圆角），窄栏折成两行时不会变成一只橄榄球。 */
      border-radius: var(--dsw-radius-md, 12px);
      background: var(--dsw-alias-bg-layer-2, #2a2b2d);
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-size: 10px;
      line-height: 14px;
    }
    .vibe-ui-focus-back {
      flex: 0 0 auto;
      padding: 1px 8px;
      border: 0;
      border-radius: 999px;
      background: var(--dsw-alias-state-business-primary, #4c8dff);
      color: #fff;
      font: inherit;
      font-size: 10px;
      font-weight: 500;
      cursor: pointer;
    }
    .vibe-ui-focus-id {
      /* 允许被压缩：窄栏里 id 让位给尺寸 / 比例读数（「flex-basis: auto」 + 省略号，不挤成一团） */
      flex: 0 1 auto;
      min-width: 0;
      overflow: hidden;
      color: var(--dsw-alias-state-business-primary, #4c8dff);
      font: 10px ui-monospace, monospace;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    /* 比例读数（v0.57.1）：「86%」 = min(舱宽/窗口宽, 舱高/窗口高) 的实际结果，算式在 title 上。
       撞到 200% / 20% 时它显示的就是上下限 —— 「尺寸怎么定的」在这里有答案。 */
    .vibe-ui-focus-scale {
      flex: 0 0 auto;
      padding: 0 5px;
      border-radius: 999px;
      background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 16%, transparent);
      color: var(--dsw-alias-state-business-primary, #4c8dff);
      font-size: 9.5px;
      line-height: 14px;
      font-variant-numeric: tabular-nums;
    }
    .vibe-ui-focus-tag {
      color: var(--dsw-alias-label-caption, #81858c);
      font: 9.5px ui-monospace, monospace;
    }
    .vibe-ui-focus-size { color: var(--dsw-alias-label-caption, #81858c); font-size: 9.5px; }
    .vibe-ui-focus-ratio {
      display: flex;
      flex: 0 0 auto;
      gap: 2px;
      margin-left: auto;
    }
    .vibe-ui-focus-ratio-btn {
      padding: 1px 7px;
      border: 0;
      border-radius: 999px;
      background: transparent;
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font: inherit;
      font-size: 9.5px;
      line-height: 14px;
      cursor: pointer;
    }
    .vibe-ui-focus-ratio-btn[data-active='true'] {
      background: var(--dsw-alias-bg-layer-3, #333436);
      color: var(--dsw-alias-label-primary, #f9fafb);
    }
    @media (hover: hover) {
      .vibe-ui-focus-ratio-btn:hover { color: var(--dsw-alias-label-primary, #f9fafb); }
      .vibe-ui-focus-back:hover { filter: brightness(1.08); }
    }
    /* 树头的「双击聚焦」一句小字：入口没人猜得到就等于没有。 */
    .vibe-ui-focus-hint {
      margin-left: auto;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 10px;
    }
    /* 聚焦期间：范围外的树行淡化（不折叠、不隐藏 —— 折了就是「树也变了」）。 */
    .vibe-ui-row[data-in-focus='false'] { opacity: 0.42; }
    .vibe-ui-focus-actions {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 6px 0 0;
    }
    .vibe-ui-focus-btn {
      border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
      color: var(--dsw-alias-state-business-primary, #4c8dff);
    }
    .vibe-ui-focus-btn[data-state='on'] {
      background: var(--dsw-alias-state-business-primary, #4c8dff);
      border-color: var(--dsw-alias-state-business-primary, #4c8dff);
      color: #fff;
    }
    .vibe-ui-focus-btn:disabled {
      opacity: 0.45;
      cursor: default;
    }

    /* ---------- 横幅 / 问题 / 差异 ---------- */
    .vibe-ui-banners { display: flex; flex-direction: column; gap: 6px; }
    /* 状态提示（R-69 / 提案 0065）：住在面板里（宽栏右列顶部 / 窄栏下半 / focus 抽屉），
       不占预览前的文档流——提示条数变化不改预览舱高度，按舱高算的整页缩放比例就不会重算。
       限高 + 内部滚动：提示再长也不把元素树 / 标注挤出可视区。 */
    .vibe-ui-notices {
      display: flex;
      flex: 0 0 auto;
      flex-direction: column;
      gap: 6px;
      max-height: min(240px, 40%);
      overflow: hidden auto;
    }
    .vibe-ui-banner {
      padding: 8px 10px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
      border-radius: var(--dsw-radius-sm, 8px);
      background: var(--dsw-alias-bg-layer-2, #2a2b2d);
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-size: 12px;
      line-height: 18px;
    }
    .vibe-ui-banner[data-tone='ok'] {
      border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 40%, transparent);
    }
    .vibe-ui-banner[data-tone='error'] {
      border-color: var(--dsw-alias-state-error-primary, #f25a5a);
    }
    .vibe-ui-banner[data-tone='warn'] {
      border-color: var(--dsw-alias-state-warn-primary, #d9a441);
    }
    .vibe-ui-banner-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 6px;
    }

    /* ---------- 瞬时提示浮层（v0.48.0 / R-63） ----------
       挂在预览舱里（定位上下文 = .vibe-ui-stage-preview），绝对定位、不占文档流：
       出现与消失都不推动预览 / 面板 / 悬浮球 / 按钮，也不会盖住顶栏按钮。
       视觉对齐宿主自己的 toast（同一套 --dsw-alias-toast-* 令牌：两种主题下都是深色胶囊），
       淡出延迟读 View 写进来的 --vibe-ui-toast-hold（数值只在 constants.js 的 UI_TOAST 一份），
       淡出时长必须与 UI_TOAST.fadeMs 一致，否则会在淡出中途被卸载。 */
    .vibe-ui-toast-layer {
      position: absolute;
      inset: 0;
      z-index: 9;
      pointer-events: none;
    }
    .vibe-ui-toast {
      position: absolute;
      top: 8px;
      left: 50%;
      box-sizing: border-box;
      display: flex;
      align-items: flex-start;
      gap: 8px;
      width: max-content;
      max-width: min(440px, calc(100% - 24px));
      padding: 10px 12px;
      border-radius: var(--dsw-radius-lg, 12px);
      background: var(--dsw-alias-toast-bg, #1f2a3d);
      color: var(--dsw-alias-toast-label, #f9fafb);
      font-size: 12px;
      line-height: 18px;
      box-shadow: var(--dsw-shadow-lv3, 0 8px 24px #00000059);
      transform: translateX(-50%);
      /* 提示不拦点击（照宿主 Toast 的口径）：只有 ✕ 与正文之外的区域点穿到预览。 */
      pointer-events: none;
      animation:
        vibe-ui-toast-in 160ms ease-out,
        vibe-ui-toast-fade 1000ms ease var(--vibe-ui-toast-hold, 4000ms) forwards;
    }
    .vibe-ui-toast[data-tone='error'] {
      box-shadow:
        inset 0 0 0 1px var(--dsw-alias-state-error-primary, #f25a5a),
        var(--dsw-shadow-lv3, 0 8px 24px #00000059);
    }
    .vibe-ui-toast-text { min-width: 0; }
    .vibe-ui-toast-close {
      flex: none;
      padding: 0 2px;
      border: 0;
      background: none;
      color: var(--dsw-alias-toast-action, #a8c4ff);
      font: inherit;
      line-height: inherit;
      cursor: pointer;
      pointer-events: auto;
    }
    @media (hover: hover) {
      .vibe-ui-toast-close:hover { opacity: 0.8; }
    }
    @keyframes vibe-ui-toast-in {
      from { opacity: 0; transform: translate(-50%, -6px); }
      to { opacity: 1; transform: translate(-50%, 0); }
    }
    @keyframes vibe-ui-toast-fade {
      to { opacity: 0; visibility: hidden; }
    }
    /* 减少动效：去掉滑入，只保留延时淡出（结束时刻不变）。 */
    @media (prefers-reduced-motion: reduce) {
      .vibe-ui-toast {
        animation: vibe-ui-toast-fade 1000ms ease var(--vibe-ui-toast-hold, 4000ms) forwards;
      }
    }
    /* 未保存提示从「流内一行字」搬到这里：按钮上的黄点（位置固定，写提示词时布局零位移）。 */
    .vibe-ui-canvas [data-vibe-ui-save] {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .vibe-ui-save-dot {
      flex: none;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--dsw-alias-state-warning-primary, #d9a441);
    }
    .vibe-ui-problems {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 12px;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      line-height: 16px;
    }
    .vibe-ui-problems[data-has-error='true'] { color: var(--dsw-alias-state-error-primary, #f25a5a); }
    .vibe-ui-problem { white-space: normal; }
    .vibe-ui-diff {
      max-height: 220px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
      border-radius: var(--dsw-radius-sm, 8px);
      background: var(--dsw-alias-bg-layer-2, #2a2b2d);
      overflow: hidden auto;
      font-family: var(--dsh-font-family-code-default, ui-monospace, monospace);
      font-size: 11px;
      line-height: 16px;
    }
    .vibe-ui-diff-row { padding: 1px 8px; white-space: pre-wrap; word-break: break-all; }
    .vibe-ui-diff-row[data-kind='add'] { background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 14%, transparent); }
    .vibe-ui-diff-row[data-kind='del'] { background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 14%, transparent); }
    .vibe-ui-diff-row[data-kind='same'] { color: var(--dsw-alias-label-caption, #81858c); }
    .vibe-ui-code {
      margin: 6px 0 0;
      padding: 8px;
      border-radius: var(--dsw-radius-sm, 8px);
      background: var(--dsw-alias-bg-layer-2, #2a2b2d);
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-family: var(--dsh-font-family-code-default, ui-monospace, monospace);
      font-size: 11px;
      line-height: 16px;
      white-space: pre-wrap;
      word-break: break-all;
    }
    /* ---------- 交互预览（R-94 / 提案 0093） ----------
     * 交互态只剩两样东西：交互条 + 铺满的预览。跳转只认页面里的 data-vs-nav（悬停描边在 iframe 内，
     * 由 ui-preview.js 注入），这里只管画布自己的 chrome：入口 chip、交互条、树行 / 选中卡的跳转标记。
     * 令牌一律带 fallback（INV-4 / D22），不写死主题色。 */
    /* 同一颗 chip 的两种状态（R-97）：进入是品牌色描边，退出是同一形制、同一位置（不改头高度）。 */
    .vibe-ui-interactive-enter,
    .vibe-ui-interactive-exit {
      border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
      color: var(--dsw-alias-state-business-primary, #4c8dff);
    }
    /* v0.90.1 起交互态不额外挂画布内 chrome（浮层退役）：退出靠页态头 chip / Esc，
     * 退回归页态头已有的父级面包屑（R-92 的页面层级）。 */
    /* 元素树行尾的跨页记号（只读提示）：贴着行右端，不与 id / class 抢位置。 */
    .vibe-ui-row-nav {
      flex: 0 0 auto;
      margin-left: auto;
      color: var(--dsw-alias-state-business-primary, #4c8dff);
      font: 9.5px ui-monospace, monospace;
    }
    /* 选中卡的「跳转目标 · 打开该页」：与普通元信息同一行高，危险色只给目标缺失。 */
    .vibe-ui-nav-target {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      color: var(--dsw-alias-state-business-primary, #4c8dff);
      font-size: 11px;
      line-height: 16px;
    }
    .vibe-ui-nav-target-label {
      flex: 1 1 auto;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vibe-ui-nav-target[data-missing='true'] { color: var(--dsw-alias-state-error-primary, #f25a5a); }
    .vibe-ui-nav-target .vibe-ui-nav-open {
      flex: 0 0 auto;
      border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
      color: var(--dsw-alias-state-business-primary, #4c8dff);
    }
    .vibe-ui-nav-target[data-missing='true'] .vibe-ui-nav-open {
      border-color: var(--dsw-alias-border-l1, #ffffff1f);
      color: var(--dsw-alias-label-caption, #81858c);
      cursor: not-allowed;
    }
    /* 选中卡的「覆盖层 · 打开」：与跳转目标同形，但用虚线边框区分「打开一层」而不是「换一页」（R-100）。 */
    .vibe-ui-opens-target { color: var(--dsw-alias-state-business-primary, #4c8dff); }
    .vibe-ui-opens-target .vibe-ui-overlay-open {
      border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
      border-style: dashed;
      color: var(--dsw-alias-state-business-primary, #4c8dff);
    }
    .vibe-ui-opens-target[data-missing='true'] { color: var(--dsw-alias-state-error-primary, #f25a5a); }
    .vibe-ui-opens-target[data-missing='true'] .vibe-ui-overlay-open {
      border-color: var(--dsw-alias-border-l1, #ffffff1f);
      color: var(--dsw-alias-label-caption, #81858c);
      cursor: not-allowed;
    }

    /* ---------- 场景栏（R-100 / 提案 0099）：变体 + 覆盖层；只改内容，不占预览几何 ---------- */
    .vibe-ui-scene-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px;
      min-width: 0;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      line-height: 16px;
    }
    .vibe-ui-scene-label {
      margin-right: 2px;
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-weight: 500;
    }
    .vibe-ui-scene-axis-label { color: var(--dsw-alias-label-caption, #81858c); }
    .vibe-ui-scene-sep {
      width: 1px;
      height: 12px;
      margin: 0 4px;
      background: var(--dsw-alias-border-l1, #ffffff1f);
    }
    .vibe-ui-scene-value {
      max-width: 180px;
      height: 22px;
      padding: 0 8px;
      overflow: hidden;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
      border-radius: 999px;
      background: transparent;
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font: inherit;
      font-size: 11px;
      line-height: 20px;
      text-overflow: ellipsis;
      white-space: nowrap;
      cursor: pointer;
    }
    .vibe-ui-scene-value:hover:not(:disabled) {
      background: var(--dsw-alias-bg-layer-2, #2a2b2d);
      color: var(--dsw-alias-label-primary, #f9fafb);
    }
    .vibe-ui-scene-value[data-active='true'] {
      border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
      background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 10%, transparent);
      color: var(--dsw-alias-state-business-primary, #4c8dff);
    }
    .vibe-ui-scene-value:disabled { opacity: 0.45; cursor: not-allowed; }
    .vibe-ui-scene-bar[data-disabled='true'] { opacity: 0.75; }
    .vibe-ui-scene-bar-compact { gap: 3px; font-size: 10.5px; }
    .vibe-ui-scene-bar-compact .vibe-ui-scene-value { height: 20px; padding: 0 6px; line-height: 18px; }
    .vibe-ui-scene-badge {
      border-style: dashed;
      color: var(--dsw-alias-state-business-primary, #4c8dff);
    }

    /* ---------- 设计说明（R-99 / 提案 0098）：只读浮层，不改变预览几何 ---------- */
    .vibe-ui-notes-chip[data-open='true'] {
      border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
      color: var(--dsw-alias-state-business-primary, #4c8dff);
    }
    .vibe-ui-notes-chip[data-warn='true'] {
      border-color: color-mix(in srgb, var(--dsw-alias-state-warning-primary, #d9a441) 55%, transparent);
      color: var(--dsw-alias-state-warning-primary, #d9a441);
    }
    .vibe-ui-notes-panel {
      position: absolute;
      top: 56px;
      right: 12px;
      z-index: 40;
      width: min(360px, calc(100% - 24px));
      max-height: calc(100% - 72px);
      display: flex;
      flex-direction: column;
      background: var(--dsw-alias-bg-layer-1, #232324);
      border: 0.5px solid var(--dsw-alias-border-l3, #ffffff29);
      border-radius: var(--dsw-radius-md, 12px);
      box-shadow: 0 10px 30px #00000059;
      overflow: hidden;
    }
    .vibe-ui-notes-head {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 12px;
      border-bottom: 0.5px solid var(--dsw-alias-border-l3, #ffffff29);
    }
    .vibe-ui-notes-head strong {
      flex: 0 0 auto;
      color: var(--dsw-alias-label-primary, #e6e8ea);
      font-size: 12.5px;
      font-weight: 600;
    }
    .vibe-ui-notes-readonly {
      flex: 1 1 auto;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 10.5px;
    }
    .vibe-ui-notes-body {
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 12px;
      overflow: auto;
    }
    .vibe-ui-notes-summary { display: flex; flex-direction: column; gap: 2px; }
    .vibe-ui-notes-label {
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 10.5px;
      letter-spacing: 0.04em;
    }
    .vibe-ui-notes-text {
      margin: 0;
      color: var(--dsw-alias-label-primary, #e6e8ea);
      font-size: 12px;
      line-height: 18px;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .vibe-ui-notes-block h3 {
      margin: 0 0 4px;
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-size: 12px;
      font-weight: 600;
    }
    .vibe-ui-notes-empty {
      margin: 0;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 12px;
      line-height: 17px;
    }
    .vibe-ui-notes-banner {
      padding: 8px 10px;
      border-radius: 8px;
      font-size: 11.5px;
      line-height: 17px;
    }
    .vibe-ui-notes-banner[data-tone='warn'] {
      border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warning-primary, #d9a441) 45%, transparent);
      background: color-mix(in srgb, var(--dsw-alias-state-warning-primary, #d9a441) 12%, transparent);
      color: var(--dsw-alias-state-warning-primary, #d9a441);
    }
    .vibe-ui-notes-banner[data-tone='error'] {
      border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 45%, transparent);
      background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 12%, transparent);
      color: var(--dsw-alias-state-error-primary, #f25a5a);
    }
    `

    registerStyleBlock('sketches', SKETCHES_STYLES)

    // ==== src/client/capabilities/sketches/view/ui-preview.js ====
    /**
     * dsh-vibe-studio — client View：只读 iframe 预览（R-59 / 提案 0055；R-61 / 提案 0057 加缩放舞台）
     *
     * 预览 = 真实浏览器渲染 AI 写的 HTML/CSS：`srcdoc` + `sandbox="allow-same-origin"`（**不给 allow-scripts**）。
     * 同源是为了让父页面能遍历 `contentDocument` 出元素树、点选 / 高亮 / 画占位；脚本被 CSP 与 sandbox 双重禁掉。
     * 所有检查器视觉（选中描边 / 占位虚线框）都注入到 iframe 运行时，**不写回页面文件**。
     *
     * 竖状页面的摆放（提案 0058 / R-62）需要页面**固有**尺寸，而固有尺寸与右栏宽度无关：
     * 本文件因此多挂一个**隐藏的量测用 iframe**（固定 1280 宽），先在它里面量正文内容外框，
     * 再按固有宽/高摆一次量出「固有宽下的真实页高」，一起通过 `onMeasure` 交给画布判摆放。
     * 可见 iframe 只负责显示与点选，测量不靠它（否则就是「用摆好之后的宽度去量固有宽度」的死循环）。
     *
     * 页面框（R-95 / 提案 0094）：iframe 的 CSS 视口 = 页面区里按页面比例内接出来的那块矩形（`uiFrameOf`），
     * 声明页不套整体缩放（文字不发虚）；自由尺寸 / 未声明页按给定像素等比缩进（只缩不放大），读数在页态头。
     * 宽度档（1280 / 1440 / 整页）已退役：视口由「页面声明比例 + 右栏宽度」决定。
     *
     * v0.57.0（`R-73` / 提案 0069）起多一个**聚焦**维度：`focus` 非空时 iframe 按页面固有宽渲染整页，
     * 舞台变成「元素外框 + padding」的裁剪窗口（`uiFocusStageOf` 换算），iframe 在窗口里平移到目标位置——
     * 只看选中那一块，DOM 一行不改（所以页面里的样式、断点、层级都是真的）。
     * v0.57.1 按画布标注收口：聚焦条**进流**（浮着会压画面）、窗口在舱里上下左右居中并向主题底色退让，
     * 比例读数 `86%` 与算式挂在条上（尺寸怎么来的不再靠猜）。
     */

    /** 注入 iframe 的检查器样式（只影响预览，不影响真源）。 */
    const UI_PREVIEW_CSS = `
    [data-vs-selected] {
      outline: 2px solid #4c8dff !important;
      outline-offset: -2px !important;
      cursor: default !important;
    }
    [data-vibe-ui-nav="ok"] {
      cursor: pointer !important;
    }
    [data-vibe-ui-nav="ok"]:hover {
      outline: 2px solid #4c8dff !important;
      outline-offset: -2px !important;
      background-image: linear-gradient(rgba(76, 141, 255, 0.1), rgba(76, 141, 255, 0.1));
    }
    [data-vibe-ui-nav="missing"] {
      cursor: not-allowed !important;
    }
    [data-vibe-ui-nav="missing"]:hover {
      outline: 2px dashed #f25a5a !important;
      outline-offset: -2px !important;
    }
    [data-vibe-ui-scene-hidden] {
      display: none !important;
    }
    [data-vibe-ui-ghost] {
      box-sizing: border-box;
      margin: 2px;
      padding: 6px 8px;
      border: 1px dashed #4c8dff;
      border-radius: 6px;
      background: rgba(76, 141, 255, 0.08);
      color: #2c62c9;
      font-family: ui-monospace, monospace;
      font-size: 11px;
      line-height: 16px;
      pointer-events: none;
    }
    `

    /**
     * 在预览文档里应用选中高亮 + 占位虚线框（运行时 DOM，不落盘）。
     * @param {Document} doc
     * @param {string} selection 选中的 data-vs-id
     * @param {Array<Record<string, any>>} items 旁注（只消费 insert）
     */
    function uiApplyPreviewDecorations(doc, selection, items) {
      if (doc === null || doc === undefined || typeof doc.querySelectorAll !== 'function') return
      for (const element of Array.from(doc.querySelectorAll('[data-vs-selected]'))) {
        element.removeAttribute('data-vs-selected')
      }
      const selected = selection === '' ? null : doc.querySelector('[data-vs-id="' + selection + '"]')
      if (selected !== null) {
        selected.setAttribute('data-vs-selected', '')
        if (typeof selected.scrollIntoView === 'function') {
          try {
            selected.scrollIntoView({ block: 'nearest', inline: 'nearest' })
          } catch {
            /* 老浏览器忽略参数即可 */
          }
        }
      }
      for (const ghost of Array.from(doc.querySelectorAll('[data-vibe-ui-ghost]'))) ghost.remove()
      for (const item of Array.isArray(items) ? items : []) {
        if (item.kind !== UI_KIND_INSERT) continue
        const parent = item.parent === 'body' ? doc.body : doc.querySelector('[data-vs-id="' + item.parent + '"]')
        if (parent === null || parent === undefined) continue
        const ghost = doc.createElement('div')
        ghost.setAttribute('data-vibe-ui-ghost', '')
        ghost.setAttribute('data-vibe-ui-ghost-component', uiAsString(item.component))
        ghost.textContent = '待补内容 · ' + uiComponentLabelOf(item.component)
        const reference = parent.children[item.index] ?? null
        parent.insertBefore(ghost, reference)
      }
    }

    /**
     * 交互态（R-94）给页面里的跳转元素挂提示：可跳 → 手型 + 悬停描边 + 目标标题；缺失 → 禁止光标。
     * 只改 iframe 运行时 DOM（title / data 属性），退出时按保存的原 title 还原，**不写页面文件**。
     * @param {Document} doc
     * @param {boolean} active 是否在交互态
     * @param {Record<string, string>} titles 页面 id → 标题
     */
    function uiApplyNavHints(doc, active, titles) {
      if (doc === null || doc === undefined || typeof doc.querySelectorAll !== 'function') return
      const map = uiIsObject(titles) ? titles : {}
      for (const element of Array.from(doc.querySelectorAll('[data-vs-nav]'))) {
        const id = uiAsString(element.getAttribute('data-vs-nav'))
        if (id === '') continue
        const savedTitle = element.getAttribute('data-vibe-ui-nav-title')
        if (active !== true) {
          element.removeAttribute('data-vibe-ui-nav')
          if (savedTitle !== null) {
            element.setAttribute('title', savedTitle)
            element.removeAttribute('data-vibe-ui-nav-title')
          }
          continue
        }
        const known = Object.prototype.hasOwnProperty.call(map, id)
        element.setAttribute('data-vibe-ui-nav', known ? 'ok' : 'missing')
        if (savedTitle === null) {
          const current = element.getAttribute('title')
          element.setAttribute('data-vibe-ui-nav-title', current === null ? '' : current)
        }
        element.setAttribute('title', known
          ? '→ ' + uiAsString(map[id])
          : UI_TEXT.nav.missingTitle + '：' + id)
      }
    }

    /** 量一个元素的布局尺寸（无 DOM / 形状漂移时给 0，调用方据此退回 100%）。 */
    function uiMeasureBox(node) {
      if (node === null || node === undefined || typeof node.getBoundingClientRect !== 'function') return { width: 0, height: 0 }
      try {
        const rect = node.getBoundingClientRect()
        return {
          width: Math.max(0, Math.round(Number(rect.width) || 0)),
          height: Math.max(0, Math.round(Number(rect.height) || 0)),
        }
      } catch {
        return { width: 0, height: 0 }
      }
    }

    /**
     * 量一个元素在**页面坐标**里的外框（聚焦裁剪用；量不到 / 尺寸为 0 返回 null）。
     * 坐标取 `getBoundingClientRect()`：调用方负责先把 iframe 内部滚动归零，否则 rect 会带滚动偏移。
     * @param {any} node
     * @returns {{ left: number, top: number, width: number, height: number, tag: string } | null}
     */
    function uiMeasureRect(node) {
      if (node === null || node === undefined || typeof node.getBoundingClientRect !== 'function') return null
      try {
        const rect = node.getBoundingClientRect()
        const width = Math.round(Number(rect.width) || 0)
        const height = Math.round(Number(rect.height) || 0)
        if (!(width > 0) || !(height > 0)) return null
        return {
          left: Math.round(Number(rect.left) || 0),
          top: Math.round(Number(rect.top) || 0),
          width,
          height,
          tag: String(node.tagName ?? '').toLowerCase(),
        }
      } catch {
        return null
      }
    }

    /** 两次量到的聚焦外框是否等价（省掉无意义的重渲染 / 重排）。 */
    function uiSameFocusRect(previous, next) {
      if (previous === null || previous === undefined || next === null || next === undefined) {
        return previous === next
      }
      return previous.left === next.left
        && previous.top === next.top
        && previous.width === next.width
        && previous.height === next.height
        && previous.tag === next.tag
    }

    /** 量预览文档的整页高度（整页档用；量不到返回 0 → 退回滚动模式）。 */
    function uiMeasurePageHeight(doc) {
      if (doc === null || doc === undefined) return 0
      try {
        const root = doc.documentElement
        const body = doc.body
        const values = [
          Number(root?.scrollHeight) || 0,
          Number(body?.scrollHeight) || 0,
          Math.round(Number(root?.getBoundingClientRect?.()?.height) || 0),
        ]
        return Math.max(0, Math.round(Math.max(...values)))
      } catch {
        return 0
      }
    }

    /**
     * 读一个计算样式的像素值（`getComputedStyle` 的 padding 等；坏值给 0）。
     * @param {unknown} value
     * @returns {number}
     */
    function uiPxOf(value) {
      const number = Number.parseFloat(String(value === null || value === undefined ? '' : value))
      return Number.isFinite(number) ? number : 0
    }

    /**
     * 量页面**正文内容的固有外框**（提案 0058 / R-62）：`body` 子元素外框的并集 + body 自己的 padding。
     *
     * 为什么不用视口宽度：设计页常用 `max-width` 居中（本仓 `rightbar-ui.html` 版心 404），
     * 视口再宽内容也不变；反过来满宽页面在窄栏里会被 reflow 成很高，用视口量就会把横状页误判成竖状。
     * 所以调用方必须先把 iframe 摆到**固定宽视口**（`UI_LAYOUT.probeViewport`）再量。
     *
     * @param {Document | null | undefined} doc
     * @returns {{ width: number, height: number } | null} 量不到（无 body / 无可见子元素 / 形状漂移）返回 null
     */
    function uiIntrinsicBoxOf(doc) {
      if (doc === null || doc === undefined) return null
      const body = doc.body
      if (body === null || body === undefined) return null
      try {
        const style = typeof doc.defaultView?.getComputedStyle === 'function' ? doc.defaultView.getComputedStyle(body) : null
        const padX = uiPxOf(style?.paddingLeft) + uiPxOf(style?.paddingRight)
        const padY = uiPxOf(style?.paddingTop) + uiPxOf(style?.paddingBottom)
        let box = null
        for (const child of Array.from(body.children ?? [])) {
          const tag = String(child?.tagName ?? '').toLowerCase()
          if (tag === 'script' || tag === 'style' || tag === 'link' || tag === 'meta') continue
          const rect = typeof child?.getBoundingClientRect === 'function' ? child.getBoundingClientRect() : null
          const width = Number(rect?.width) || 0
          const height = Number(rect?.height) || 0
          if (!(width > 0) || !(height > 0)) continue
          const left = Number(rect.left) || 0
          const top = Number(rect.top) || 0
          const right = left + width
          const bottom = top + height
          box = box === null
            ? { left, top, right, bottom }
            : {
              left: Math.min(box.left, left),
              top: Math.min(box.top, top),
              right: Math.max(box.right, right),
              bottom: Math.max(box.bottom, bottom),
            }
        }
        if (box === null) return null
        const width = Math.round(box.right - box.left + padX)
        const height = Math.round(box.bottom - box.top + padY)
        return width > 0 && height > 0 ? { width, height } : null
      } catch {
        /* iframe 文档形状漂移：当作量不到，画布退回既有摆放 */
        return null
      }
    }

    /**
     * 聚焦条（提案 0069 / R-73）：**在流里**坐在预览舱顶部，常驻说明「现在只看这一个元素」，并给出出口。
     *
     * 三件事必须一直可见（否则用户会以为页面只剩这一块）：退出（`← 整页` / `Esc`）、
     * 目标（`#id <tag>` + 实际尺寸）、比例档（`铺满` / `1:1` —— 叫「铺满」而不是「自适应」，
     * 免得与横状 C 态档位控件的「自适应」混）。
     *
     * v0.57.1 起它是预览舱的**第一行**而不是浮层（浮着会压住正在看的画面），并多一枚比例读数
     * `86%`：尺寸怎么来的要能一眼看到，不必去猜（算式挂在 `title` 上）。
     *
     * @param {{ focus?: string, tag?: string, width?: number, height?: number,
     *   ratio?: number, mode?: 'fit'|'actual', onExit?: Function, onZoom?: Function }} props
     */
    function UiFocusBar(props) {
      const source = props !== null && typeof props === 'object' ? props : {}
      const focus = uiAsString(source.focus)
      const tag = uiAsString(source.tag)
      const width = Math.round(Number(source.width) || 0)
      const height = Math.round(Number(source.height) || 0)
      // 0 = 还没量到（先不画一个假的 100%，否则读数会跳一下）。
      const ratio = Number(source.ratio) > 0 ? Number(source.ratio) : 0
      const percent = ratio > 0 ? Math.round(ratio * 100) : 0
      const mode = source.mode === 'actual' ? 'actual' : 'fit'
      const onExit = typeof source.onExit === 'function' ? source.onExit : uiNoop
      const onZoom = typeof source.onZoom === 'function' ? source.onZoom : uiNoop
      return h('div', { className: 'vibe-ui-focus-bar', 'data-vibe-ui-focus-bar': '' },
        h('button', {
          type: 'button',
          className: 'vibe-ui-focus-back',
          'data-vibe-ui-focus-exit': '',
          title: UI_TEXT.focus.backTitle,
          onClick: () => onExit(),
        }, '← ' + UI_TEXT.focus.back),
        h('code', { className: 'vibe-ui-focus-id', 'data-vibe-ui-focus-target': focus, title: UI_TEXT.focus.targetTitle }, '#' + focus),
        tag === '' ? null : h('span', { className: 'vibe-ui-focus-tag' }, '<' + tag + '>'),
        width > 0 && height > 0
          ? h('span', { className: 'vibe-ui-focus-size', 'data-vibe-ui-focus-size': '' }, String(width) + '×' + String(height))
          : null,
        percent > 0
          ? h('span', {
            className: 'vibe-ui-focus-scale',
            'data-vibe-ui-focus-scale': String(percent),
            title: UI_TEXT.focus.scaleTitle,
          }, String(percent) + '%')
          : null,
        h('div', { className: 'vibe-ui-focus-ratio' },
          [{ id: 'fit', label: UI_TEXT.focus.fit, title: UI_TEXT.focus.fitTitle },
            { id: 'actual', label: UI_TEXT.focus.actual, title: UI_TEXT.focus.actualTitle }].map((option) => h('button', {
            key: 'focus-zoom-' + option.id,
            type: 'button',
            className: 'vibe-ui-focus-ratio-btn',
            'data-vibe-ui-focus-zoom': option.id,
            'data-active': mode === option.id ? 'true' : 'false',
            title: option.title,
            onClick: () => onZoom(option.id),
          }, option.label)),
        ),
      )
    }

    /**
     * 场景应用（R-100 / 提案 0099）：只在**标注运行时**做，父页面按当前场景改 iframe 的运行时 DOM。
     *
     *  - 变体：`data-vs-variant` 不匹配的元素加 `data-vibe-ui-scene-hidden`（注入的 CSS 负责隐藏）；
     *  - 根属性：`<html data-vibe-ui-scene-state="empty">` 等，页面 CSS 可选用；
     *  - 覆盖层：匹配的 `<dialog data-vs-overlay>` 调 `showModal()`，其余已打开的回 `close()`。
     * 全部是运行时改动，**永不写页面文件**（INV-5）。
     * @param {Document} doc
     * @param {{ axes?: Record<string, string>, overlay?: string } | null | undefined} scene
     */
    function uiApplySceneToDoc(doc, scene) {
      if (doc === null || doc === undefined || typeof doc.querySelectorAll !== 'function') return
      const root = doc.documentElement
      if (root !== null && root !== undefined) {
        for (const name of Array.from(root.attributes ?? [])) {
          const key = uiAsString(name.name)
          if (key.startsWith(UI_SCENE_ROOT_ATTR_PREFIX)) root.removeAttribute(key)
        }
        const attrs = uiSceneRootAttrsOf(scene)
        for (const key of Object.keys(attrs)) root.setAttribute(key, attrs[key])
      }
      for (const element of Array.from(doc.querySelectorAll('[data-vs-variant]'))) {
        if (uiSceneHiddenOf(element, scene)) element.setAttribute(UI_SCENE_HIDDEN_ATTR, '')
        else element.removeAttribute(UI_SCENE_HIDDEN_ATTR)
      }
      const overlay = uiAsString(scene?.overlay)
      for (const dialog of Array.from(doc.querySelectorAll('dialog[data-vs-overlay]'))) {
        const id = uiAsString(dialog.getAttribute('data-vs-overlay'))
        const shouldOpen = overlay !== '' && id === overlay
        const isOpen = dialog.open === true
        if (shouldOpen && !isOpen) {
          try {
            if (typeof dialog.showModal === 'function') dialog.showModal()
            else dialog.setAttribute('open', '')
          } catch {
            /* 老浏览器 / 已有 modal：降级成普通 open，不阻断页面 */
            try {
              dialog.setAttribute('open', '')
            } catch {
              /* 读不到 DOM 就当没这回事 */
            }
          }
        } else if (!shouldOpen && isOpen) {
          try {
            if (typeof dialog.close === 'function') dialog.close()
            else dialog.removeAttribute('open')
          } catch {
            /* 关闭失败不影响切换变体 */
          }
        }
      }
    }

    /**
     * 只读预览框：加载后解析元素树回传、拦截点击做选中、接收组件库拖放；按比例档缩放整页。
     * @param {{
     *   html: string, selection: string, items: Array,
     *   zoom?: { width?: string|number, page?: boolean }, onZoom?: Function,
     *   layout?: 'stack' | 'side' | 'focus', onMeasure?: Function,
     *   onSelect?: Function, onTree?: Function, onInsert?: Function,
     *   focus?: string, focusZoom?: 'fit' | 'actual',
     *   onExitFocus?: Function, onFocusZoom?: Function, onFocusLost?: Function,
     *   interactive?: boolean, quickAnnotate?: boolean,
     *   navTitles?: Record<string, string>, onNavigate?: Function,
     *   scene?: { axes?: Record<string, string>, overlay?: string }, sceneKey?: string,
     *   sceneInfo?: Record<string, any>, onOpenOverlay?: Function, onCloseOverlay?: Function,
     * }} props
     *
     * 交互态（R-94）：点击不选中，只认页面里的 `data-vs-nav`（换页交给画布）；不画选中描边 / 占位框，
     * 也不画档位控件（宽度档在交互条上）。`<a href>` 一律拦截，其余原生控件放行。
     *
     * `layout !== 'stack'`（竖状）时忽略档位：按页面固有宽渲染 + 整页缩进可用区域，比例控件也不画。
     */
    function UiPreview(props) {
      const source = props !== null && typeof props === 'object' ? props : {}
      /**
       * 运行时（R-98 / 提案 0097）：'annotate'（缺省，同源 + 剥脚本 + 元素树）或 'demo'（opaque + 跑脚本）。
       * 沉浸态（`immersive`）只改摆放：页面视口 = 舱尺寸，真 reflow，不内接比例、不整体缩放。
       */
      const runtime = uiRuntimeOf(source.runtime)
      const demo = runtime === UI_RUNTIME_DEMO
      const immersive = source.immersive === true || demo
      const previewHtml = uiPreviewHtmlOf(source.html, runtime)
      const selection = uiAsString(source.selection)
      const items = Array.isArray(source.items) ? source.items : []
      /** 页面比例（R-95）：声明值优先；没声明时用量测外框（旧口径）。两者都没有 = 还不画。 */
      const ratio = Number(source.ratio) > 0 ? Number(source.ratio) : 0
      const declaredRatio = Number(source.declaredRatio) > 0 ? Number(source.declaredRatio) : 0
      /** 页面尺寸（null = 按声明 / 量测）：来自每页 size.json；声明比例页只取高、按当前比例算宽。沉浸态不认它（视口 = 舱）。 */
      const size = immersive ? null : uiSizeViewportOf({ size: source.size, ratio: declaredRatio })
      const interactive = source.interactive === true
      /** 双击浮出标注框（R-96 / 提案 0095）：**只在 P 态**由画布打开；其它摆放双击只选中。 */
      const quickAnnotate = source.quickAnnotate === true
      const hoverEnabled = source.hoverEnabled === true
      /** 聚焦的 data-vs-id（空 = 不聚焦）；聚焦比例档只认 'fit' / 'actual'。 */
      const focus = uiAsString(source.focus)
      const focusZoom = source.focusZoom === 'actual' ? 'actual' : 'fit'
      const navTitles = uiIsObject(source.navTitles) ? source.navTitles : null
      /**
       * 当前场景（R-100）：变体轴值 + 覆盖层 id。由画布归一后传入；演示运行时一律不用（页面脚本自己管）。
       * 只改 iframe 运行时 DOM（隐藏属性 / 根属性 / showModal），不写页面文件。
       */
      const scene = uiIsObject(source.scene)
        ? { axes: uiIsObject(source.scene.axes) ? source.scene.axes : {}, overlay: uiAsString(source.scene.overlay) }
        : { axes: {}, overlay: '' }
      const sceneKey = uiAsString(source.sceneKey) !== '' ? uiAsString(source.sceneKey) : uiSceneKeyOf(scene)
      const frameRef = useRef(null)
      const probeRef = useRef(null)
      const boxRef = useRef(null)
      const [box, setBox] = useState({ width: 0, height: 0 })
      const [pageHeight, setPageHeight] = useState(0)
      /** 固有尺寸（量测用 iframe 报上来）：{ width, height, renderWidth, renderHeight } | null */
      const [metrics, setMetrics] = useState(null)
      /** 聚焦目标在页面坐标里的外框（可见帧里量；null = 还没量到 / 量不到）。 */
      const [focusRect, setFocusRect] = useState(null)
      /** 聚焦条占掉的高度（含 `UI_FOCUS.barGap`；0 = 没聚焦 / 还没量到）。 */
      const [barHeight, setBarHeight] = useState(0)
      /** P 态悬停提示：`{ left, top, rows }`（坐标相对预览舱）；null = 不显示。 */
      const [hover, setHover] = useState(null)
      const callbacksRef = useRef({
        onSelect: uiNoop, onTree: uiNoop, onInsert: uiNoop, onMeasure: uiNoop,
        onFocusLost: uiNoop, onNavigate: uiNoop, onFrame: uiNoop, onQuickAnnotate: uiNoop,
        onOpenOverlay: uiNoop, onCloseOverlay: uiNoop,
      })
      callbacksRef.current = {
        onSelect: typeof source.onSelect === 'function' ? source.onSelect : uiNoop,
        onTree: typeof source.onTree === 'function' ? source.onTree : uiNoop,
        onInsert: typeof source.onInsert === 'function' ? source.onInsert : uiNoop,
        onMeasure: typeof source.onMeasure === 'function' ? source.onMeasure : uiNoop,
        onFocusLost: typeof source.onFocusLost === 'function' ? source.onFocusLost : uiNoop,
        onNavigate: typeof source.onNavigate === 'function' ? source.onNavigate : uiNoop,
        onFrame: typeof source.onFrame === 'function' ? source.onFrame : uiNoop,
        onQuickAnnotate: typeof source.onQuickAnnotate === 'function' ? source.onQuickAnnotate : uiNoop,
        onOpenOverlay: typeof source.onOpenOverlay === 'function' ? source.onOpenOverlay : uiNoop,
        onCloseOverlay: typeof source.onCloseOverlay === 'function' ? source.onCloseOverlay : uiNoop,
      }
      /** 监听器只随「页面载入」重挂，所以交互态 / 悬停开关用 ref 读（切换不重载 iframe）。 */
      const interactiveRef = useRef(false)
      interactiveRef.current = interactive
      const hoverEnabledRef = useRef(false)
      hoverEnabledRef.current = hoverEnabled
      const quickAnnotateRef = useRef(false)
      quickAnnotateRef.current = quickAnnotate
      const [ready, setReady] = useState(0)
      const [probeReady, setProbeReady] = useState(0)
      // 提示词逐字输入也会改 items：占位框只随「insert 条目的内容」重画，避免每次敲键都重排 iframe 装饰。
      const itemsRef = useRef(items)
      itemsRef.current = items
      const ghostKey = items
        .filter((item) => item.kind === UI_KIND_INSERT)
        .map((item) => item.id + ':' + item.parent + ':' + String(item.index) + ':' + item.component)
        .join('|')

      // 量预览舱（页面框的容纳区域）：ResizeObserver 可用时跟拖栏 / 浮窗一起变；不可用就只量一次。
      useEffect(() => {
        const node = boxRef.current
        if (node === null || node === undefined) return undefined
        const measure = () => {
          const next = uiMeasureBox(node)
          setBox((current) => (current.width === next.width && current.height === next.height ? current : next))
        }
        measure()
        if (typeof ResizeObserver !== 'function') return undefined
        let observer = null
        try {
          observer = new ResizeObserver(measure)
          observer.observe(node)
        } catch {
          return undefined
        }
        return () => {
          try {
            observer.disconnect()
          } catch {
            /* 清理失败不影响画布 */
          }
        }
      }, [])

      // 隐藏量测帧：只有「没声明比例」的页面才跑（声明页的形状已知，不用量）。
      // 固定 1280 视口量固有外框 → 再按固有宽/高量一次真实页高 → 交给画布判形状。
      useEffect(() => {
        // 演示运行时是 opaque 帧（读不到 contentDocument）：不量、不建树、不注入检查器视觉。
        if (demo) return undefined
        if (declaredRatio > 0) {
          setMetrics(null)
          callbacksRef.current.onMeasure(null)
          return undefined
        }
        const frame = probeRef.current
        if (frame === null || frame === undefined) return
        let doc = null
        try {
          doc = frame.contentDocument
        } catch {
          doc = null
        }
        if (doc === null || doc === undefined) return
        frame.style.width = String(UI_LAYOUT.probeViewport) + 'px'
        frame.style.height = '900px'
        const intrinsic = uiIntrinsicBoxOf(doc)
        if (intrinsic === null) {
          setMetrics(null)
          callbacksRef.current.onMeasure(null)
          return
        }
        frame.style.width = String(intrinsic.width) + 'px'
        frame.style.height = String(intrinsic.height) + 'px'
        const rendered = uiMeasurePageHeight(doc)
        const value = {
          width: intrinsic.width,
          height: intrinsic.height,
          renderWidth: intrinsic.width,
          renderHeight: rendered > 0 ? rendered : intrinsic.height,
        }
        setMetrics(value)
        callbacksRef.current.onMeasure(value)
      }, [previewHtml, probeReady, declaredRatio])

      // 每次 iframe 载入（含 HTML 变了重新载入）都重新挂监听、重建元素树；顺带量整页高度。
      useEffect(() => {
        // 演示运行时读不到页面 DOM：不挂检查器监听、不建元素树（工具条在这一态不画，见 ui-canvas.js）。
        if (demo) return undefined
        const frame = frameRef.current
        if (frame === null || frame === undefined) return undefined
        const doc = frame.contentDocument
        if (doc === null || doc === undefined || typeof doc.createElement !== 'function') return undefined
        const head = doc.head ?? doc.documentElement
        if (head !== null && head !== undefined && doc.querySelector('style[data-vibe-ui-inspector]') === null) {
          const style = doc.createElement('style')
          style.setAttribute('data-vibe-ui-inspector', '')
          style.textContent = UI_PREVIEW_CSS
          head.appendChild(style)
        }
        const closestOf = (selector) => (event !== null && event !== undefined && typeof event.target?.closest === 'function'
          ? event.target.closest(selector)
          : null)
        /** 元素外框 → 预览舱坐标（悬停提示 / 浮动标注框都用这一套换算）。 */
        const paneSpotOf = (node) => {
          const rect = uiMeasureRect(node)
          const pane = boxRef.current
          const paneRect = pane !== null && pane !== undefined && typeof pane.getBoundingClientRect === 'function'
            ? pane.getBoundingClientRect()
            : null
          const frameRect = typeof frame.getBoundingClientRect === 'function' ? frame.getBoundingClientRect() : null
          if (rect === null || paneRect === null || frameRect === null) return null
          // iframe 在舞台上可能整体缩过（自由 / 量测页）：视觉 rect 是缩放后的，元素坐标要乘同一个比。
          const layoutWidth = Number(frame.offsetWidth) || 0
          const scale = layoutWidth > 0 && frameRect.width > 0 ? frameRect.width / layoutWidth : 1
          return {
            left: Math.round(frameRect.left - paneRect.left + rect.left * scale),
            top: Math.round(frameRect.top - paneRect.top + rect.top * scale),
            width: Math.round(rect.width * scale),
            height: Math.round(rect.height * scale),
          }
        }
        const onClick = (event) => {
          // 覆盖层遮罩（R-100）：点在 <dialog> 自身（不是内容里）且允许 scrim 时关闭；close 事件会同步回画布。
          const dialogNode = event?.target !== null && event?.target !== undefined && typeof event.target.closest === 'function'
            ? event.target.closest('dialog[data-vs-overlay]')
            : null
          if (dialogNode !== null && dialogNode === event.target && dialogNode.open === true) {
            const allowed = uiSceneDismissOf(dialogNode.getAttribute('data-vs-overlay-dismiss') ?? '')
            if (!allowed.includes('scrim')) return
            if (typeof event?.preventDefault === 'function') event.preventDefault()
            if (typeof event?.stopPropagation === 'function') event.stopPropagation()
            try {
              dialogNode.close()
            } catch {
              /* 老浏览器：没有 close 就当点空白 */
            }
            return
          }
          // 交互态（R-94）：覆盖层触发优先于跳转；其余只认 data-vs-nav，链接一律拦（不跳出预览 / 不联网）。
          if (interactiveRef.current === true) {
            const opensNode = closestOf('[data-vs-opens]')
            if (opensNode !== null) {
              if (typeof event?.preventDefault === 'function') event.preventDefault()
              if (typeof event?.stopPropagation === 'function') event.stopPropagation()
              callbacksRef.current.onOpenOverlay(opensNode.getAttribute('data-vs-opens') ?? '')
              return
            }
            const navNode = closestOf('[data-vs-nav]')
            if (navNode !== null) {
              if (typeof event?.preventDefault === 'function') event.preventDefault()
              if (typeof event?.stopPropagation === 'function') event.stopPropagation()
              callbacksRef.current.onNavigate(navNode.getAttribute('data-vs-nav') ?? '')
              return
            }
            if (closestOf('a[href]') !== null && typeof event?.preventDefault === 'function') event.preventDefault()
            return
          }
          const target = closestOf('[data-vs-id]')
          if (typeof event?.preventDefault === 'function') event.preventDefault()
          if (target !== null) callbacksRef.current.onSelect(target.getAttribute('data-vs-id') ?? '')
        }
        // 双击页面元素：就地浮出标注输入框。**只在 P 态**（R-96 / 提案 0095）：
        // 其它摆放的「标注」面板常驻，浮层只会盖住画面；不浮出时仍按单击选中（手势不退化）。
        const onDoubleClick = (event) => {
          if (interactiveRef.current === true) return
          const target = closestOf('[data-vs-id]')
          if (target === null) return
          if (typeof event?.preventDefault === 'function') event.preventDefault()
          if (quickAnnotateRef.current !== true) return
          const spot = paneSpotOf(target)
          callbacksRef.current.onQuickAnnotate(target.getAttribute('data-vs-id') ?? '', spot === null ? null : {
            left: Math.min(spot.left, Math.max(0, box.width - 260)),
            top: spot.top + 8,
          })
        }
        // P 态悬停：临时显示这个元素已有的标注（只读；不写任何文件）。
        const onMouseOver = (event) => {
          if (hoverEnabledRef.current !== true) return
          const target = closestOf('[data-vs-id]')
          if (target === null) {
            setHover(null)
            return
          }
          const id = target.getAttribute('data-vs-id') ?? ''
          const rows = itemsRef.current
            .filter((item) => item.kind === UI_KIND_PROMPT && item.target === id)
            .map((item) => ({ id: item.id, text: uiAsString(item.prompt), status: item.status }))
          const spot = paneSpotOf(target)
          if (rows.length === 0 || spot === null) {
            setHover(null)
            return
          }
          setHover({
            left: Math.min(Math.max(0, spot.left + spot.width / 2), Math.max(0, box.width - 240)),
            top: spot.top + spot.height + 6,
            rows: rows.slice(0, 3),
            total: rows.length,
          })
        }
        const onMouseLeave = () => setHover(null)
        const onDragOver = (event) => {
          if (typeof event?.preventDefault === 'function') event.preventDefault()
          if (event?.dataTransfer !== null && event?.dataTransfer !== undefined) event.dataTransfer.dropEffect = 'copy'
        }
        const onDrop = (event) => {
          if (typeof event?.preventDefault === 'function') event.preventDefault()
          // 交互态不插占位：那是标注动作，属于标注模式（R-94）。
          if (interactiveRef.current === true) return
          const component = event?.dataTransfer?.getData('application/x-vibe-ui-component') ?? ''
          if (component === '') return
          const target = typeof event?.target?.closest === 'function' ? event.target.closest('[data-vs-id]') : null
          if (target !== null) {
            callbacksRef.current.onInsert(component, {
              parent: target.getAttribute('data-vs-id') ?? 'body',
              index: target.children.length,
            })
            return
          }
          callbacksRef.current.onInsert(component, { parent: 'body', index: 9999 })
        }
        doc.addEventListener('click', onClick, true)
        doc.addEventListener('dblclick', onDoubleClick, true)
        doc.addEventListener('mouseover', onMouseOver, true)
        doc.addEventListener('mouseleave', onMouseLeave, true)
        doc.addEventListener('dragover', onDragOver, true)
        doc.addEventListener('drop', onDrop, true)
        // 覆盖层关闭（R-100）：Esc / 点遮罩 / 关闭按钮都走原生 <dialog>，这里只把状态同步回画布。
        // 画布按「关的是不是当前打开的那一层」判断，切换覆盖层时的被动 close 不会把新的一层关掉。
        const overlayDialogs = typeof doc.querySelectorAll === 'function'
          ? Array.from(doc.querySelectorAll('dialog[data-vs-overlay]'))
          : []
        const onDialogClose = (event) => {
          const dialog = event?.currentTarget ?? null
          if (dialog === null) return
          callbacksRef.current.onCloseOverlay(dialog.getAttribute('data-vs-overlay') ?? '')
        }
        const onDialogCancel = (event) => {
          const dialog = event?.currentTarget ?? null
          const allowed = uiSceneDismissOf(dialog === null ? '' : (dialog.getAttribute('data-vs-overlay-dismiss') ?? ''))
          if (!allowed.includes('esc') && typeof event?.preventDefault === 'function') event.preventDefault()
        }
        for (const dialog of overlayDialogs) {
          dialog.addEventListener('close', onDialogClose)
          dialog.addEventListener('cancel', onDialogCancel)
        }
        const built = uiBuildPageTree({ body: doc.body }, { scene })
        callbacksRef.current.onTree(built.rows, built.ids)

        // 整页高度：聚焦裁剪要用（页面内容变高 / 变矮都跟着重测）。
        const measurePage = () => {
          const height = uiMeasurePageHeight(doc)
          // 容差 8px：压住 `100vh` 页面在「尺寸回写」之间的小幅来回。
          setPageHeight((current) => (height > 0 && Math.abs(current - height) >= 8 ? height : current))
        }
        measurePage()
        let observer = null
        if (typeof ResizeObserver === 'function' && doc.documentElement !== null && doc.documentElement !== undefined) {
          try {
            observer = new ResizeObserver(measurePage)
            observer.observe(doc.documentElement)
          } catch {
            observer = null
          }
        }
        return () => {
          doc.removeEventListener('click', onClick, true)
          doc.removeEventListener('dblclick', onDoubleClick, true)
          doc.removeEventListener('mouseover', onMouseOver, true)
          doc.removeEventListener('mouseleave', onMouseLeave, true)
          doc.removeEventListener('dragover', onDragOver, true)
          doc.removeEventListener('drop', onDrop, true)
          for (const dialog of overlayDialogs) {
            dialog.removeEventListener('close', onDialogClose)
            dialog.removeEventListener('cancel', onDialogCancel)
          }
          if (observer !== null) {
            try {
              observer.disconnect()
            } catch {
              /* 清理失败不影响画布 */
            }
          }
        }
      }, [previewHtml, ready, box.width])

      // 场景切换（R-100 / 提案 0099）：改运行时 DOM（隐藏不匹配变体 / 根属性 / showModal）+ 重建当前场景的元素树。
      // 不重载 iframe（页面滚动与量测都保留）；场景键不变时（选中 / 旁注变化）不重跑。
      useEffect(() => {
        if (demo) return
        const frame = frameRef.current
        if (frame === null || frame === undefined) return
        let doc = null
        try {
          doc = frame.contentDocument
        } catch {
          doc = null
        }
        if (doc === null || doc === undefined || typeof doc.querySelectorAll !== 'function') return
        uiApplySceneToDoc(doc, scene)
        const built = uiBuildPageTree({ body: doc.body }, { scene })
        callbacksRef.current.onTree(built.rows, built.ids)
        const height = uiMeasurePageHeight(doc)
        if (height > 0) setPageHeight((current) => (Math.abs(current - height) >= 8 ? height : current))
      }, [previewHtml, ready, sceneKey])

      // 选中 / 占位变化只改 iframe 运行时 DOM（不重载页面、不写文件）。
      useEffect(() => {
        if (demo) return
        const frame = frameRef.current
        if (frame === null || frame === undefined) return
        const doc = frame.contentDocument
        if (doc === null || doc === undefined) return
        // 交互态不画选中描边与占位框：那一层是标注视觉，留着会分不清「现在是看页面还是改页面」。
        uiApplyPreviewDecorations(
          doc,
          interactive === true ? '' : selection,
          interactive === true ? [] : itemsRef.current,
        )
        const height = uiMeasurePageHeight(doc)
        if (height > 0) setPageHeight((current) => (Math.abs(current - height) >= 8 ? height : current))
      }, [ready, selection, ghostKey, interactive])

      // 交互态给页面里的跳转元素挂目标提示（手型 / 悬停描边 / 目标标题 / 缺失态）；
      // 退出时按保存的原 title 还原。只改 iframe 运行时 DOM，不写文件。
      const navKey = navTitles === null
        ? ''
        : Object.keys(navTitles).sort().map((id) => id + '=' + uiAsString(navTitles[id])).join('|')
      useEffect(() => {
        if (demo) return
        const frame = frameRef.current
        if (frame === null || frame === undefined) return
        let doc = null
        try {
          doc = frame.contentDocument
        } catch {
          doc = null
        }
        uiApplyNavHints(doc, interactive, navTitles)
      }, [previewHtml, ready, interactive, navKey])

      // 聚焦条占高：条子在流里，窄栏里它会折成两行，所以高度**量**而不是写死。
      useEffect(() => {
        const node = boxRef.current
        const bar = focus !== '' && node !== null && node !== undefined && typeof node.querySelector === 'function'
          ? node.querySelector('[data-vibe-ui-focus-bar]')
          : null
        const next = bar === null ? 0 : Math.round(uiMeasureBox(bar).height) + UI_FOCUS.barGap
        setBarHeight((current) => (current === next ? current : next))
      }, [focus, box.width, box.height])

      // 聚焦量测（提案 0069 / R-73）：在**可见帧**里量目标元素的外框，供裁剪窗口换算。
      useEffect(() => {
        if (focus === '') {
          setFocusRect(null)
          return undefined
        }
        const frame = frameRef.current
        if (frame === null || frame === undefined) return undefined
        let doc = null
        try {
          doc = frame.contentDocument
        } catch {
          doc = null
        }
        if (doc === null || doc === undefined || doc.body === null || doc.body === undefined) return undefined
        const measure = () => {
          try {
            // iframe 内部滚动会让 rect 带上滚动偏移：量之前先归零（聚焦时代码把 iframe 摆成整页高，本就不该滚）。
            doc.documentElement.scrollTop = 0
            doc.body.scrollTop = 0
          } catch {
            /* 只读文档 / 老浏览器：量出来的坐标按当前滚动估，不阻断聚焦 */
          }
          const target = typeof doc.querySelector === 'function' ? doc.querySelector('[data-vs-id="' + focus + '"]') : null
          const rect = uiMeasureRect(target)
          if (rect === null) {
            callbacksRef.current.onFocusLost()
            return
          }
          setFocusRect((current) => (uiSameFocusRect(current, rect) ? current : rect))
        }
        measure()
        let observer = null
        if (typeof ResizeObserver === 'function') {
          try {
            observer = new ResizeObserver(measure)
            observer.observe(frame)
          } catch {
            observer = null
          }
        }
        return () => {
          if (observer === null) return
          try {
            observer.disconnect()
          } catch {
            /* 清理失败不影响画布 */
          }
        }
      }, [previewHtml, ready, focus, ghostKey, selection, pageHeight])

      // 悬停提示只在 P 态有意义：切走（tab / 摆放 / 交互态）就收起，免得停在画面上。
      useEffect(() => {
        if (hoverEnabled !== true) setHover(null)
      }, [hoverEnabled])

      const canFrame = typeof document !== 'undefined' && document !== null && typeof document.createElement === 'function'
      if (!canFrame) return h('div', { className: 'vibe-ui-no-preview', 'data-vibe-ui-no-preview': '' }, UI_TEXT.noPreview)

      // 视口像素：页面尺寸优先，其次声明页（比例已定，宽高由框算），最后量测外框。
      const viewportWidth = size !== null
        ? size.width
        : declaredRatio > 0 ? 0 : (metrics !== null ? metrics.width : 0)
      const viewportHeight = size !== null
        ? size.height
        : declaredRatio > 0 ? 0 : (metrics !== null ? metrics.renderHeight : 0)
      const frame = uiFrameOf({
        // 沉浸 / 演示：视口 = 舱（fill），声明比例与自由尺寸都不参与（提案 0097 §4 口径 1）。
        mode: immersive ? 'fill' : size !== null ? 'free' : (declaredRatio > 0 ? 'declared' : 'measured'),
        ratio,
        boxWidth: box.width,
        boxHeight: box.height,
        viewportWidth,
        viewportHeight,
      })
      const measured = frame.width > 0 && frame.height > 0
      // 先把页面框报给画布（页态头的视口读数用），再画舞台；报完不触发本组件的重渲染。
      useEffect(() => {
        callbacksRef.current.onFrame(measured
          ? { width: frame.width, height: frame.height, scale: frame.scale }
          : null)
      }, [measured, frame.width, frame.height, frame.scale])

      const renderWidth = immersive
        ? frame.width
        : size !== null
          ? size.width
          : declaredRatio > 0 ? frame.width : (metrics !== null ? metrics.width : 0)
      const focusLayout = focus !== '' && focusRect !== null && pageHeight > 0 && renderWidth > 0
        ? uiFocusStageOf({
          focusBox: focusRect,
          paneWidth: box.width,
          // 舱高扣掉聚焦条的占高：条子进流后舞台只剩它下面的空间（v0.57.1）。
          paneHeight: Math.max(0, box.height - barHeight),
          mode: focusZoom,
        })
        : null
      const focusActive = focusLayout !== null && focusLayout.clipped === true
      const focusRatio = focusActive ? focusLayout.scale : 0
      const stageWidth = focusActive ? focusLayout.width : (measured ? frame.width : 0)
      const stageHeight = focusActive ? pageHeight : (measured ? frame.height : 0)
      const stageScale = focusActive ? focusLayout.scale : frame.scale
      const centerStyle = focusActive
        ? { width: String(focusLayout.scaledWidth) + 'px', height: String(focusLayout.scaledHeight) + 'px' }
        : measured
          ? { width: String(frame.scaledWidth) + 'px', height: String(frame.scaledHeight) + 'px' }
          : { width: '100%', height: '100%' }
      const stageStyle = {
        width: stageWidth > 0 ? String(stageWidth) + 'px' : '100%',
        height: stageHeight > 0 ? String(stageHeight) + 'px' : '100%',
      }
      if (stageWidth > 0 && Math.abs(stageScale - 1) > 0.001) {
        stageStyle.transform = 'scale(' + String(stageScale) + ')'
        stageStyle.transformOrigin = 'top left'
      }
      return h('div', {
        className: 'vibe-ui-preview',
        'data-vibe-ui-preview': '',
        'data-vibe-ui-preview-layout': measured ? 'frame' : 'scroll',
        'data-vibe-ui-size': size === null ? 'false' : 'true',
        'data-vibe-ui-focusing': focus !== '' ? 'true' : 'false',
        'data-vibe-ui-interactive': interactive === true ? 'true' : 'false',
        // 双运行时出口（R-98）：探针与样式块都按它分流（demo 不画检查器视觉）。
        'data-vibe-ui-runtime': runtime,
        'data-vibe-ui-immersive': immersive ? 'true' : 'false',
        // 双击浮出是否可用（R-96）：画布只在 P 态打开；这个属性也给探针一个可断言的出口。
        'data-vibe-ui-quick-annotate': quickAnnotate ? 'true' : 'false',
        ref: boxRef,
      },
        focus === ''
          ? null
          : h(UiFocusBar, {
            focus,
            tag: focusRect === null ? '' : focusRect.tag,
            width: focusRect === null ? 0 : focusRect.width,
            height: focusRect === null ? 0 : focusRect.height,
            ratio: focusRatio,
            mode: focusActive ? focusLayout.mode : focusZoom,
            onExit: typeof source.onExitFocus === 'function' ? source.onExitFocus : uiNoop,
            onZoom: typeof source.onFocusZoom === 'function' ? source.onFocusZoom : uiNoop,
          }),
        // 量测帧：只为「没声明比例」的页面而存在（声明页 / 演示态连挂都不挂，省一次渲染）。
        demo || declaredRatio > 0
          ? null
          : h('iframe', {
            ref: probeRef,
            className: 'vibe-ui-probe-frame',
            'data-vibe-ui-probe-frame': '',
            title: '页面量测',
            'aria-hidden': 'true',
            tabIndex: -1,
            sandbox: 'allow-same-origin',
            srcDoc: previewHtml,
            onLoad: () => setProbeReady((value) => value + 1),
          }),
        h('div', { className: 'vibe-ui-zoom-center', 'data-vibe-ui-frame': '', style: centerStyle },
          h('div', { className: 'vibe-ui-zoom-stage', 'data-vibe-ui-zoom-stage': '', 'data-scaled': stageScale < 0.999 ? 'true' : 'false', style: stageStyle },
            h('iframe', {
              ref: frameRef,
              className: 'vibe-ui-frame',
              title: '页面预览',
              // 安全边界（R-98）：同一份 HTML 两种沙箱，绝不叠加 allow-scripts + allow-same-origin。
              sandbox: uiPreviewSandboxOf(runtime),
              srcDoc: previewHtml,
              style: focusActive
                ? {
                  position: 'absolute',
                  left: String(focusLayout.offsetX) + 'px',
                  top: String(focusLayout.offsetY) + 'px',
                  width: String(renderWidth) + 'px',
                  height: String(pageHeight) + 'px',
                }
                : undefined,
              onLoad: () => setReady((value) => value + 1),
            }),
          ),
        ),
        // P 态悬停提示：这个元素已有的标注（只读；位置按元素外框换算到预览舱坐标）。
        hover === null
          ? null
          : h('div', {
            className: 'vibe-ui-hover-tip',
            'data-vibe-ui-hover-tip': '',
            title: UI_TEXT.hover.title,
            style: { left: String(hover.left) + 'px', top: String(hover.top) + 'px' },
          },
          h('strong', null, UI_TEXT.hover.title),
          hover.rows.map((row) => h('p', { key: 'hover-' + row.id }, row.text === '' ? '（空提示词）' : row.text)),
          hover.total > hover.rows.length ? h('span', null, '还有 ' + String(hover.total - hover.rows.length) + ' 条…') : null,
          ),
      )
    }

    // ==== src/client/capabilities/sketches/view/ui-tree.js ====
    /**
     * dsh-vibe-studio — client View：元素树（R-59 / 提案 0055）
     *
     * 树来自预览 iframe 解析出的 DOM（ViewModel 持有 rows）：点行 = 选中元素；
     * 把组件库 chip 拖到行上 = 在该元素之前插一条占位旁注（落到父元素 + 序号）。
     * 没有 data-vs-id 的元素不可标注，但仍显示（灰色），点了给「让 AI 补 id」的提示。
     *
     * v0.57.0（R-73 / 提案 0069）：**双击一行 = 聚焦**（等价于「选中 + 聚焦」，不多一步）；
     * 聚焦期间树仍显示全量，范围外的行淡化（`data-in-focus='false'`）——不折叠、不隐藏，
     * 否则「树也变了」会变成第二个困惑。
     *
     * v0.85.3（画布标注 `a-1` / rightbar-ui）：预览与树是**同一份选中**，两边双向同步——
     * 在预览里点元素后，树把那一行选中并**滚进可视区**（v0.85.3 前只高亮、不滚动，
     * 行在折叠区外时看起来像没选中）；树点行仍由画布选中、预览侧自己滚到元素。
     * 滚动只动树容器自己的 `scrollTop`，不用 `scrollIntoView`：后者会连带滚外层画布 / 宿主右栏。
     */

    /** 树最多渲染的行数（页面元素上限之外的保护，避免极端页面卡 UI）。 */
    const UI_TREE_ROW_LIMIT = 2000

    /** 滚进可视区时上下各留一点余量（贴边会被 0.5px 外框压掉半行）。 */
    const UI_TREE_REVEAL_PAD = 4

    /**
     * 把元素树滚到选中的那一行（预览 → 树同步的落点）。
     *
     * 只调整树容器自己的 `scrollTop`，不调 `scrollIntoView`：后者会把外层画布 / 宿主右栏一起滚，
     * 用户会以为整块面板「跳了一下」。容器不可见（窄栏切到别的分段）时高度为 0，直接不滚，
     * 等分段切回来再由 `visible` 触发的 effect 补一次。
     *
     * @param {any} container 树容器（`.vibe-ui-tree`）
     * @param {string} vsId 选中的 data-vs-id
     * @returns {boolean} 是否真的滚了
     */
    function uiRevealTreeRow(container, vsId) {
      if (container === null || container === undefined || typeof container.querySelector !== 'function') return false
      const id = uiAsString(vsId)
      if (id === '') return false
      const row = container.querySelector('[data-vs-id="' + id + '"]')
      if (row === null || row === undefined) return false
      if (typeof container.getBoundingClientRect !== 'function' || typeof row.getBoundingClientRect !== 'function') return false
      const box = container.getBoundingClientRect()
      const target = row.getBoundingClientRect()
      const viewTop = Number(box?.top) || 0
      const viewBottom = Number(box?.bottom) || 0
      const rowTop = Number(target?.top) || 0
      const rowBottom = Number(target?.bottom) || 0
      // 不可见（display: none / 折叠）时 rect 全 0：别据 0 高度算出一个假位移。
      if (!(viewBottom > viewTop)) return false
      let delta = 0
      if (rowTop < viewTop + UI_TREE_REVEAL_PAD) delta = rowTop - viewTop - UI_TREE_REVEAL_PAD
      else if (rowBottom > viewBottom - UI_TREE_REVEAL_PAD) delta = rowBottom - viewBottom + UI_TREE_REVEAL_PAD
      if (delta === 0) return false
      container.scrollTop = Math.max(0, (Number(container.scrollTop) || 0) + delta)
      return true
    }

    /**
     * @param {{ rows: Array, selection: string, focusScope?: string[],
     *   visible?: boolean, navTitles?: Record<string, string>,
     *   onSelect?: Function, onFocus?: Function, onMissingId?: Function, onInsert?: Function }} props
     *   visible：树容器此刻是否真的可见（窄栏只在「元素」分段可见）；不可见时不滚，切回来补滚。
     *   navTitles：页面 id → 标题（R-94）：带 data-vs-nav 的行尾显示「↗ 目标标题」，只读，点行仍只选中。
     */
    function UiTree(props) {
      const source = props !== null && typeof props === 'object' ? props : {}
      const rows = Array.isArray(source.rows) ? source.rows.slice(0, UI_TREE_ROW_LIMIT) : []
      const selection = uiAsString(source.selection)
      const focusScope = Array.isArray(source.focusScope) ? source.focusScope : []
      const onSelect = typeof source.onSelect === 'function' ? source.onSelect : uiNoop
      const onFocus = typeof source.onFocus === 'function' ? source.onFocus : uiNoop
      const onMissingId = typeof source.onMissingId === 'function' ? source.onMissingId : uiNoop
      const onInsert = typeof source.onInsert === 'function' ? source.onInsert : uiNoop
      const visible = source.visible !== false
      const navTitles = uiIsObject(source.navTitles) ? source.navTitles : {}
      const treeRef = useRef(null)

      // 选中变化（在预览里点了元素 / 标注列表跳过来）→ 树把这一行滚进可视区。
      // 行是先有 DOM 再有 effect：同一帧里面板从别的分段切回「元素」也能滚到。
      useEffect(() => {
        if (!visible) return
        uiRevealTreeRow(treeRef.current, selection)
      }, [selection, rows.length, visible])

      if (rows.length === 0) {
        return h('div', { className: 'vibe-ui-hint', 'data-vibe-ui-tree-empty': '' },
          '还没有解析到元素：等预览加载完，或先把页面写成合法 HTML。')
      }
      return h('div', { ref: treeRef, className: 'vibe-ui-tree', 'data-vibe-ui-tree': '', role: 'tree' },
        rows.map((row) => h('div', {
          key: row.key,
          role: 'treeitem',
          className: 'vibe-ui-row',
          'data-vibe-ui-row': row.vsId !== '' ? row.vsId : row.key,
          'data-vs-id': row.vsId !== '' ? row.vsId : undefined,
          'data-selected': row.vsId !== '' && row.vsId === selection ? 'true' : 'false',
          'data-no-id': row.vsId === '' ? 'true' : 'false',
          // 聚焦期间：范围外的行淡化（没 id 的行既不标注也不聚焦，同样算范围外）。
          'data-in-focus': focusScope.length === 0 ? undefined : (focusScope.includes(row.vsId) ? 'true' : 'false'),
          style: { paddingLeft: String(8 + Math.min(row.depth, 24) * 12) + 'px' },
          onClick: () => (row.vsId !== '' ? onSelect(row.vsId) : onMissingId(row)),
          // 双击 = 聚焦（单击已经选中；无 id 的行与单击同一条提示）。
          onDoubleClick: () => (row.vsId !== '' ? onFocus(row.vsId) : onMissingId(row)),
          onDragOver: (event) => {
            if (typeof event?.preventDefault === 'function') event.preventDefault()
          },
          onDrop: (event) => {
            if (typeof event?.preventDefault === 'function') event.preventDefault()
            const component = event?.dataTransfer?.getData('application/x-vibe-ui-component') ?? ''
            if (component === '') return
            if (row.parentVsId === '') onInsert(component, { parent: 'body', index: 9999 })
            else onInsert(component, { parent: row.parentVsId, index: row.index })
          },
        },
        h('span', { className: 'vibe-ui-row-tag' }, '<' + row.tag + '>'),
        row.vsId !== '' ? h('span', { className: 'vibe-ui-row-id' }, row.vsId) : null,
        row.className !== '' ? h('span', { className: 'vibe-ui-row-cls' }, '.' + row.className) : null,
        // 跨页记号（R-94）：只读提示「这一块点了会去哪」，点行仍然只是选中。
        uiAsString(row.nav) === ''
          ? null
          : h('span', {
            className: 'vibe-ui-row-nav',
            'data-vibe-ui-row-nav': uiAsString(row.nav),
            title: UI_TEXT.nav.treeFlagTitle,
          }, '\u2197 ' + (uiAsString(navTitles[uiAsString(row.nav)]) || uiAsString(row.nav))),
        row.text !== '' ? h('span', { className: 'vibe-ui-row-text' }, row.text) : null,
        )),
      )
    }

    // ==== src/client/capabilities/sketches/view/ui-inspector.js ====
    /**
     * dsh-vibe-studio — client View：选中元素编辑器 / 标注列表 / 组件库（R-59 / 提案 0055）
     *
     * v0.45.0（R-60 / 提案 0056）起拆成三段独立组件，由右栏画布按容器宽度摆放：
     * 窄栏 = 底部常驻「选中元素」+ 分段切「标注 / 组件」；宽栏 = 右列「选中元素」+ 分段内容。
     * 只报告用户动作，数据与校验全在 ViewModel / Model。
     */

    /** 旁注种类中文名。 */
    function uiKindLabelOf(kind) {
      return kind === UI_KIND_INSERT ? '占位' : '提示词'
    }

    /** 提示词单行摘要（列表用；完整内容在输入框里）。 */
    function uiPromptBriefOf(prompt) {
      const text = uiAsString(prompt).replace(/\s+/g, ' ').trim()
      return text.length > 72 ? text.slice(0, 72) + '…' : text
    }

    /**
     * 选中元素（信息 + 提示词输入 + 聚焦开关）。
     *
     * v0.57.0（R-73 / 提案 0069）：卡片底部多一颗「聚焦 / 退出聚焦」——与提示词同屏，
     * 选中后不用离开这一块去别处找入口。不可聚焦的情形（没选中 / 选中 body / 元素不在树里）
     * 按钮置灰并给原因，**不隐藏**：入口忽隐忽现比置灰更难预期。
     *
     * @param {{ ui: Record<string, any>, focus?: string, onFocus?: Function, onExitFocus?: Function }} props
     */
    function UiSelectionEditor(props) {
      const source = props !== null && typeof props === 'object' ? props : {}
      const ui = uiIsObject(source.ui) ? source.ui : null
      // 插入记号后把光标放到记号之后（hooks 在早退之前，保证每次渲染的调用顺序一致）。
      const promptRef = useRef(null)
      const caret = ui !== null && uiIsObject(ui.mentionCaret) ? ui.mentionCaret : null
      useEffect(() => {
        const node = promptRef.current
        if (node === null || node === undefined || caret === null) return
        if (caret.field !== 'prompt' || !Number.isInteger(caret.at)) return
        try {
          node.focus()
          node.setSelectionRange(caret.at, caret.at)
        } catch {
          /* 探针 / 没有 setSelectionRange 的环境：光标停在末尾也不影响写回 */
        }
      }, [caret?.seq])
      if (ui === null) return null
      const selection = uiAsString(ui.selection)
      const focus = uiAsString(source.focus)
      const onFocus = typeof source.onFocus === 'function' ? source.onFocus : uiNoop
      const onExitFocus = typeof source.onExitFocus === 'function' ? source.onExitFocus : uiNoop
      const focused = focus !== '' && focus === selection
      const cannotFocus = selection === '' || selection === 'body' || ui.selectedRow === null || ui.selectedRow === undefined
      const row = ui.selectedRow
      /** 选中元素写的跨页记号（R-94）：有就在卡片里给「目标 + 打开该页」，没有不占位。 */
      const selectedNav = uiIsObject(ui.selectedNav) ? ui.selectedNav : null
      /** 选中元素声明的覆盖层（R-100）：标注态只给入口，不在点击时抢着打开。 */
      const sceneInfo = uiIsObject(ui.sceneInfo) ? ui.sceneInfo : null
      const selectedOpens = sceneInfo === null ? null : uiSceneOpensTargetOf(sceneInfo, selection)
      // 检索（R-77）：`/` 技能 / `@` 页面；菜单只属于这一个输入框（field = 'prompt'）。
      const mention = uiIsObject(ui.mention) && ui.mention.field === 'prompt' ? ui.mention : null
      const mentionIndex = Number.isInteger(ui.mentionIndex) ? ui.mentionIndex : 0
      const mentionInput = typeof ui.mentionInput === 'function' ? ui.mentionInput : uiNoop
      const mentionMove = typeof ui.mentionMove === 'function' ? ui.mentionMove : uiNoop
      const mentionClose = typeof ui.mentionClose === 'function' ? ui.mentionClose : uiNoop
      const applyMention = typeof ui.applyMention === 'function' ? ui.applyMention : uiNoop
      return h('div', { className: 'vibe-ui-section', 'data-vibe-ui-selection': '' },
        h('p', { className: 'vibe-ui-section-title' }, '选中元素'),
        selection === ''
          ? h('p', { className: 'vibe-ui-hint', 'data-vibe-ui-no-selection': '' }, UI_TEXT.emptyPage)
          : h('div', { className: 'vibe-ui-element', 'data-vibe-ui-selected': selection },
            h('div', null, h('code', null, selection)),
            row !== null && row !== undefined
              ? h('div', { className: 'vibe-ui-element-meta' }, '<' + row.tag + '>' + (row.className === '' ? '' : ' .' + row.className))
              : null,
            selectedNav === null
              ? null
              : h('div', {
                className: 'vibe-ui-nav-target',
                'data-vibe-ui-nav-target': selectedNav.id,
                'data-missing': selectedNav.exists === true ? 'false' : 'true',
              },
              h('span', { className: 'vibe-ui-nav-target-label' },
                UI_TEXT.nav.targetPrefix + (selectedNav.exists === true ? selectedNav.title : UI_TEXT.nav.missing)),
              h('button', {
                type: 'button',
                className: 'vibe-ui-mini vibe-ui-nav-open',
                'data-vibe-ui-nav-open': selectedNav.id,
                disabled: selectedNav.exists !== true,
                title: selectedNav.exists === true ? UI_TEXT.nav.openTitle : UI_TEXT.nav.missingTitle,
                onClick: () => {
                  if (typeof ui.navigateTo === 'function') ui.navigateTo(selectedNav.id)
                },
              }, UI_TEXT.nav.open),
              ),
            selectedOpens === null
              ? null
              : h('div', {
                className: 'vibe-ui-nav-target vibe-ui-opens-target',
                'data-vibe-ui-opens-target': selectedOpens.id,
                'data-missing': selectedOpens.exists === true ? 'false' : 'true',
              },
              h('span', { className: 'vibe-ui-nav-target-label' },
                UI_TEXT.scene.overlayPrefix + '：' + (selectedOpens.exists === true ? selectedOpens.title : selectedOpens.id)),
              h('button', {
                type: 'button',
                className: 'vibe-ui-mini vibe-ui-overlay-open',
                'data-vibe-ui-overlay-open': selectedOpens.id,
                disabled: selectedOpens.exists !== true,
                title: UI_TEXT.scene.openOverlayTitle,
                onClick: () => {
                  if (typeof ui.openOverlay === 'function') ui.openOverlay(selectedOpens.id)
                },
              }, UI_TEXT.scene.openOverlay),
              ),
            h('textarea', {
              className: 'vibe-ui-textarea',
              'data-vibe-ui-prompt': '',
              ref: (node) => {
                promptRef.current = node
              },
              placeholder: '写提示词：这里要什么、改成什么、别动什么（/ 技能 · @ 页面 · Ctrl/⌘+Enter 保存）',
              value: uiAsString(ui.promptOfSelection),
              onInput: (event) => {
                const text = uiAsString(event?.target?.value)
                const at = uiInputCaretOf(event, text)
                ui.setPrompt(text)
                mentionInput('prompt', '', text, at, uiMentionAnchorOf(event?.target, at))
              },
              onChange: (event) => ui.setPrompt(uiAsString(event?.target?.value)),
              onKeyDown: (event) => {
                if (uiMentionKeyOf(event, mention, {
                  index: mentionIndex,
                  move: mentionMove,
                  apply: applyMention,
                  close: mentionClose,
                })) return
                if (event?.key === 'Enter' && (event.metaKey === true || event.ctrlKey === true)) {
                  if (typeof event.preventDefault === 'function') event.preventDefault()
                  ui.save()
                }
              },
            }),
            h('div', { className: 'vibe-ui-focus-actions', 'data-vibe-ui-focus-actions': '' },
              h('button', {
                type: 'button',
                className: 'vibe-ui-mini vibe-ui-focus-btn',
                'data-vibe-ui-focus-enter': focused ? undefined : '',
                'data-vibe-ui-focus-exit': focused ? '' : undefined,
                'data-state': focused ? 'on' : 'off',
                disabled: cannotFocus,
                title: cannotFocus
                  ? (selection === 'body' ? UI_TEXT.focus.body : UI_TEXT.focus.noId)
                  : (focused ? UI_TEXT.focus.backTitle : UI_TEXT.focus.enterTitle),
                onClick: () => (focused ? onExitFocus() : onFocus(selection)),
              }, (focused ? '⤡ ' + UI_TEXT.focus.exit : '⤢ ' + UI_TEXT.focus.enter)),
            ),
            h('p', { className: 'vibe-ui-hint' }, '空着 = 删除这条提示词；保存后写在 .annotations.json，页面 HTML 不变。'),
          ),
      )
    }

    /**
     * 本页标注列表（提示词 / 占位，可完成 / 重开 / 删除）。
     * @param {{ ui: Record<string, any> }} props
     */
    function UiAnnotationList(props) {
      const source = props !== null && typeof props === 'object' ? props : {}
      const ui = uiIsObject(source.ui) ? source.ui : null
      // 占位输入框的 DOM 句柄（按旁注 id 记）：插入记号后把光标放到记号之后。hooks 在早退之前。
      const promptRefs = useRef({})
      const caret = ui !== null && uiIsObject(ui.mentionCaret) ? ui.mentionCaret : null
      useEffect(() => {
        if (caret === null || caret.field !== 'insert' || !Number.isInteger(caret.at)) return
        const node = promptRefs.current[caret.id]
        if (node === null || node === undefined) return
        try {
          node.focus()
          node.setSelectionRange(caret.at, caret.at)
        } catch {
          /* 探针 / 没有 setSelectionRange 的环境：不影响写回 */
        }
      }, [caret?.seq])
      if (ui === null) return null
      const items = Array.isArray(ui.items) ? ui.items : []
      const danglingIds = new Set((Array.isArray(ui.dangling) ? ui.dangling : []).map((item) => item.id))
      // 场景（R-100）：目标在隐藏变体 / 未打开的覆盖层里时，给「所在场景」徽标，点一下切过去并选中。
      const sceneInfo = uiIsObject(ui.sceneInfo) ? ui.sceneInfo : null
      const sceneValue = uiIsObject(ui.scene) ? ui.scene : null
      const sceneBadgeOf = (vsId) => {
        const target = uiAsString(vsId)
        if (sceneInfo === null || target === '' || uiSceneVisibleOf(sceneInfo, target, sceneValue)) return null
        const meta = uiSceneTargetSceneOf(sceneInfo, target)
        return h('button', {
          type: 'button',
          className: 'vibe-ui-mini vibe-ui-scene-badge',
          'data-vibe-ui-annotation-scene': target,
          title: UI_TEXT.scene.jumpTitle,
          onClick: () => {
            if (typeof ui.activateSceneFor === 'function') ui.activateSceneFor(target)
            else ui.selectElement(target)
          },
        }, UI_TEXT.scene.inScene + '：' + (meta.label === '' ? '其他场景' : meta.label))
      }
      /** 选中元素（或占位父元素）时，若在隐藏场景里先切过去，否则只选中。 */
      const selectTargetOf = (target) => {
        if (typeof ui.activateSceneFor === 'function') ui.activateSceneFor(target)
        else ui.selectElement(target)
      }
      // 检索（R-77）：占位输入框各有一条提示词，菜单只属于正在输入的那一条（field = 'insert' + id）。
      const mention = uiIsObject(ui.mention) && ui.mention.field === 'insert' ? ui.mention : null
      const mentionIndex = Number.isInteger(ui.mentionIndex) ? ui.mentionIndex : 0
      const mentionInput = typeof ui.mentionInput === 'function' ? ui.mentionInput : uiNoop
      const mentionMove = typeof ui.mentionMove === 'function' ? ui.mentionMove : uiNoop
      const mentionClose = typeof ui.mentionClose === 'function' ? ui.mentionClose : uiNoop
      const applyMention = typeof ui.applyMention === 'function' ? ui.applyMention : uiNoop
      /** 这一行的占位输入框是不是正在检索（field = 'insert' 且 id 对得上）。 */
      const rowMentionOf = (entry) => (mention !== null && uiAsString(mention.id) === uiAsString(entry.id) ? mention : null)
      if (items.length === 0) {
        return h('div', { className: 'vibe-ui-section', 'data-vibe-ui-annotations-section': '' },
          h('p', { className: 'vibe-ui-section-title' }, '本页标注（0）'),
          h('p', { className: 'vibe-ui-hint', 'data-vibe-ui-no-annotations': '' }, '本页还没有标注：选中元素写提示词，或从组件库拖一个占位。'),
        )
      }
      return h('div', { className: 'vibe-ui-section', 'data-vibe-ui-annotations-section': '' },
        h('p', { className: 'vibe-ui-section-title' }, '本页标注（' + String(items.length) + '）'),
        h('ul', { className: 'vibe-ui-annotations', 'data-vibe-ui-annotations': '' },
          items.map((item) => h('li', {
            key: item.id,
            className: 'vibe-ui-annotation',
            'data-vibe-ui-annotation': item.id,
            'data-kind': item.kind,
            'data-status': item.status,
            'data-dangling': danglingIds.has(item.id) ? 'true' : 'false',
          },
          h('div', { className: 'vibe-ui-annotation-head' },
            h(Badge, { tone: item.status === UI_STATUS_DONE ? 'ok' : 'muted' }, uiKindLabelOf(item.kind)),
            h('code', null, item.kind === UI_KIND_INSERT ? '@' + item.parent : item.target),
            danglingIds.has(item.id) ? h(Badge, { tone: 'warn' }, '悬空') : null,
            sceneBadgeOf(item.kind === UI_KIND_INSERT ? item.parent : item.target),
            item.status === UI_STATUS_DONE ? h(Badge, { tone: 'ok' }, '已完成') : null,
          ),
          item.kind === UI_KIND_INSERT
            ? h('div', { className: 'vibe-ui-element-meta' }, '在父元素第 ' + String(item.index + 1) + ' 个位置插入「' + uiComponentLabelOf(item.component) + '」')
            : null,
          item.kind === UI_KIND_INSERT
            ? h('textarea', {
              className: 'vibe-ui-textarea',
              'data-vibe-ui-annotation-prompt': item.id,
              ref: (node) => {
                if (node === null || node === undefined) delete promptRefs.current[item.id]
                else promptRefs.current[item.id] = node
              },
              placeholder: '写这里要加什么（/ 技能 · @ 页面）',
              value: uiAsString(item.prompt),
              onInput: (event) => {
                const text = uiAsString(event?.target?.value)
                const at = uiInputCaretOf(event, text)
                ui.setItemPrompt(item.id, text)
                mentionInput('insert', item.id, text, at, uiMentionAnchorOf(event?.target, at))
              },
              onChange: (event) => ui.setItemPrompt(item.id, uiAsString(event?.target?.value)),
              onKeyDown: (event) => {
                uiMentionKeyOf(event, rowMentionOf(item), {
                  index: mentionIndex,
                  move: mentionMove,
                  apply: applyMention,
                  close: mentionClose,
                })
              },
            })
            : h('p', {
              className: 'vibe-ui-annotation-prompt',
              onClick: () => selectTargetOf(item.target),
            }, uiAsString(item.prompt) === '' ? '（还没有提示词）' : uiPromptBriefOf(item.prompt)),
          h('div', { className: 'vibe-ui-annotation-actions' },
            item.kind === UI_KIND_PROMPT
              ? h('button', {
                type: 'button',
                className: 'vibe-ui-mini',
                'data-vibe-ui-annotation-select': item.id,
                onClick: () => selectTargetOf(item.target),
              }, '选中元素')
              : null,
            item.status === UI_STATUS_OPEN
              ? h('button', {
                type: 'button',
                className: 'vibe-ui-mini',
                'data-vibe-ui-annotation-done': item.id,
                onClick: () => ui.markDone(item.id),
              }, '标记完成')
              : h('button', {
                type: 'button',
                className: 'vibe-ui-mini',
                'data-vibe-ui-annotation-reopen': item.id,
                onClick: () => ui.reopenItem(item.id),
              }, '重新打开'),
            h('button', {
              type: 'button',
              className: 'vibe-ui-mini',
              'data-vibe-ui-annotation-remove': item.id,
              onClick: () => ui.removeItem(item.id),
            }, '删除'),
          ),
          )),
        ),
      )
    }

    /**
     * 组件库：占位模板 chip（拖或点）。组件库只是便利清单，不限制页面写法。
     * @param {{ onInsert?: Function, selection?: string }} props
     */
    function UiPalette(props) {
      const source = props !== null && typeof props === 'object' ? props : {}
      const onInsert = typeof source.onInsert === 'function' ? source.onInsert : uiNoop
      const selection = uiAsString(source.selection)
      return h('div', { className: 'vibe-ui-section', 'data-vibe-ui-palette': '' },
        h('p', { className: 'vibe-ui-section-title' }, '组件库（插入占位，不写 HTML）'),
        h('div', { className: 'vibe-ui-palette' },
          UI_COMPONENT_LIST.map((component) => h('button', {
            key: component.id,
            type: 'button',
            className: 'vibe-ui-chip',
            draggable: true,
            'data-vibe-ui-component': component.id,
            title: component.prompt,
            onDragStart: (event) => {
              if (event?.dataTransfer !== null && event?.dataTransfer !== undefined) {
                event.dataTransfer.setData('application/x-vibe-ui-component', component.id)
                event.dataTransfer.effectAllowed = 'copy'
              }
            },
            onClick: () => onInsert(component.id, { parent: selection !== '' ? selection : 'body', index: 9999 }),
          }, component.label)),
        ),
        h('p', { className: 'vibe-ui-hint' }, '拖到左侧元素 / 页面元素上，或先选中元素再点组件：只插一条「这里要加什么」的占位。'),
      )
    }

    // ==== src/client/capabilities/sketches/view/ui-mention.js ====
    /**
     * dsh-vibe-studio — client View：标注检索浮层（R-78 / 提案 0074；v0.69.0 / R-82 量测上移 kernel）
     *
     * `/` 技能与 `@` 页面的候选**不排进文档流**（v0.64.0 的做法会把输入框下面的内容顶下去）：
     * 挂画布根（`.vibe-ui-canvas`，`position: relative`）绝对定位，坐标由输入框量出来，
     * 正好落在触发符号那一行旁边。挂画布根而不是输入框旁边，是因为下半区是滚动容器
     * （`.vibe-ui-stage-below` 有 `overflow: auto`），浮层留在里面会被裁在容器边缘。
     *
     * 分工（v0.69.0 起两份输入共用同一套）：
     *  - 量测（镜像 div + 可视裁剪盒）在 `kernel/mention-caret.js`，本文件只钉住「画布是包含块」；
     *  - 夹取 / 上下翻转在 `kernel/mention-anchor.js`（`uiMentionPlacementOf` / `uiMentionLayerOf`）；
     *  - 键盘与写回在 `kernel/mention-field.js`。
     */

    /** 画布是标注输入框的定位包含块（菜单挂画布根绝对定位）。 */
    const UI_MENTION_CANVAS = '[data-vibe-ui-canvas]'

    /**
     * 量出光标在画布坐标系里的位置（浮层贴符号的关键）。
     * 量测本体在 kernel（两处输入共用），这里只负责「哪个元素是包含块」。
     *
     * @param {any} node 正在输入的 textarea
     * @param {number} at 光标位置（字符下标）
     * @returns {{ x: number, y: number, lineHeight: number, bounds: object, inset: object, container: object } | null}
     *   null = 量不出来（探针 / 缺 DOM），浮层退回画布左上（不挡输入）
     */
    function uiMentionAnchorOf(node, at) {
      return uiMentionCaretOf(node, at, UI_MENTION_CANVAS)
    }

    /**
     * 画布根上的检索浮层：位置来自 VM 记下的锚点（输入时量好），尺寸夹取在 kernel。
     * 没有检索态时什么都不渲染——两处输入框各自有浮层，这里只画标注输入那一份。
     */
    function UiMentionLayer(props) {
      const source = props !== null && typeof props === 'object' ? props : {}
      const ui = uiIsObject(source.ui) ? source.ui : null
      if (ui === null) return null
      const mention = uiIsObject(ui.mention) ? ui.mention : null
      if (mention === null) return null
      const anchor = uiIsObject(ui.mentionAnchor) ? ui.mentionAnchor : null
      const layer = uiMentionLayerOf(anchor)
      const options = Array.isArray(ui.mentionOptions) ? ui.mentionOptions : []
      const index = Number.isInteger(ui.mentionIndex) ? ui.mentionIndex : 0
      const onPick = typeof ui.applyMention === 'function' ? ui.applyMention : uiNoop
      const onHover = (at) => {
        if (typeof ui.mentionMove === 'function') ui.mentionMove(at - index)
      }
      return h('div', {
        className: 'vibe-ui-mention-layer',
        'data-vibe-ui-mention-layer': layer.place,
        style: layer.style,
      },
      h(UiMentionMenu, {
        kind: mention.kind,
        options,
        index,
        note: uiAsString(ui.skillsError),
        // 标注语境的文案（kernel 只给通用缺省；v0.66.0 起菜单本体在 kernel，文案由能力给）
        text: UI_TEXT.mention,
        onPick,
        onHover,
      }),
      )
    }

    // ==== src/client/capabilities/sketches/view/ui-status.js ====
    /**
     * dsh-vibe-studio — client View：页面状态徽标 / 筛选 / 空态（R-93 / 提案 0092）
     *
     * 只画，不取数、不校验、不发请求：状态投影在 model/page-status.js，清单在 use-ui-panel.js。
     * 颜色只是辅助，徽标 / chip 都有文本；未标注不画徽标。
     */

    /** 状态徽标；未标注 / 未知状态返回 null（避免旧页面一进来全是灰标签）。 */
    function UiStatusBadge(props) {
      const source = uiIsObject(props) ? props : {}
      const entry = uiPageStatusEntryOf(uiAsString(source.status))
      if (entry === null) return null
      return h('span', {
        className: 'vibe-ui-status',
        'data-vibe-ui-status': entry.id,
        'data-vibe-ui-status-label': entry.label,
        title: entry.definition,
      }, entry.label)
    }

    /**
     * 主页状态 chip 行：全部 + 五状态 + 未标注，每个带数量。
     * 0 页的状态仍显示（状态表本身是说明，不让入口随数据消失）。
     * @param {{ counts?: Record<string, number>, value?: string, onSelect?: Function }} props
     */
    function UiStatusFilter(props) {
      const source = uiIsObject(props) ? props : {}
      const counts = uiIsObject(source.counts) ? source.counts : {}
      const value = uiAsString(source.value) === '' ? UI_PAGE_STATUS_ALL : uiAsString(source.value)
      const onSelect = typeof source.onSelect === 'function' ? source.onSelect : uiNoop
      const countOf = (id) => {
        const count = Number.isInteger(counts[id]) ? counts[id] : 0
        return String(count)
      }
      const chips = [
        { id: UI_PAGE_STATUS_ALL, label: UI_PAGE_STATUS_ALL_LABEL, title: '回到目录树（含除已失效外的全部页面）' },
        ...UI_PAGE_STATUS_LIST.map((entry) => ({ id: entry.id, label: entry.label, title: entry.definition })),
        { id: UI_PAGE_STATUS_UNSET, label: UI_PAGE_STATUS_UNSET_LABEL, title: '还没分类；旧页面迁移前默认' },
      ]
      return h('div', {
        className: 'vibe-ui-status-filter',
        'data-vibe-ui-status-filter': '',
        role: 'group',
        'aria-label': '按页面状态筛选',
      },
      chips.map((chip) => h('button', {
        key: chip.id,
        type: 'button',
        className: value === chip.id ? 'vibe-ui-status-chip is-active' : 'vibe-ui-status-chip',
        'data-vibe-ui-status-chip': chip.id,
        'data-active': value === chip.id ? 'true' : 'false',
        'aria-pressed': value === chip.id ? 'true' : 'false',
        title: chip.title,
        onClick: () => onSelect(chip.id),
      },
      h('span', null, chip.label),
      h('span', { className: 'vibe-ui-status-count' }, countOf(chip.id)),
      )),
      )
    }

    /** 状态视图空态：说明 + 回目录（不把「暂无数据」当答案）。 */
    function UiStatusEmpty(props) {
      const source = uiIsObject(props) ? props : {}
      const status = uiAsString(source.status)
      const onBack = typeof source.onBack === 'function' ? source.onBack : uiNoop
      return h('div', { className: 'vibe-ui-status-empty', 'data-vibe-ui-status-empty': status === '' ? 'all' : status },
      h('p', { className: 'vibe-ui-status-empty-title' }, UI_TEXT.home.statusView.empty),
      h('p', { className: 'vibe-ui-status-empty-hint' }, UI_TEXT.home.statusView.emptyHint),
      h('button', {
        type: 'button',
        className: 'vibe-ui-mini',
        'data-vibe-ui-status-back': '',
        onClick: onBack,
      }, UI_TEXT.home.statusView.back),
      )
    }

    // ==== src/client/capabilities/sketches/view/ui-home.js ====
    /**
     * dsh-vibe-studio — client View：UI/UX **项目主页**（R-76 / 提案 0072）
     *
     * 右栏 tab 打开后的落点：**项目（= 当前会话的实际工作目录）· 全部前端设计页面 · 删除**。
     * v0.60.0 之前这里是「没选页面时的兜底清单」（`UiCanvasList`），页面 / 项目各有一个顶栏下拉；
     * 现在下拉全部退役，主页自己带项目头与动作，点卡片进页态、页态用「← 主页」回来。
     *
     * 本文件只画：项目头（名字 / 计数 / 刷新 / 新建页面）+ 卡片列表 + 空态 / 加载 / 读失败 + 页脚说明。
     * 取数、**确认态**（`confirmingId`）、删除协议与清单状态都在 viewmodel/use-ui-panel.js
     * （`askDelete` → `cancelDelete` / `deletePage`，带 `htmlDigest` 乐观并发）；本文件**零 hooks**，
     * 只按 ui 状态出 DOM（视图不认识 HTTP，也不自己攒状态）。
     * 「项目从哪来」在 viewmodel/use-ui-canvas.js（会话实际工作目录，不再读 `/projects`）。
     *
     * 删除是**两个动作**：先点卡片右侧「删除」（把它变成就地确认条），再点确认条里的「删除」才发请求——
     * 右栏窄，弹层会遮住「我刚点的是哪张卡」，所以确认就地展开（提案 0072 §5）。
     */

    /** 把文本复制到剪贴板（浏览器环境；失败静默返回 false，不阻断画布）。 */
    function uiCopyText(text) {
      const value = uiAsString(text)
      if (value === '') return Promise.resolve(false)
      if (typeof navigator === 'undefined' || navigator === null || navigator.clipboard === undefined) return Promise.resolve(false)
      try {
        return Promise.resolve(navigator.clipboard.writeText(value)).then(() => true).catch(() => false)
      } catch {
        return Promise.resolve(false)
      }
    }

    /** 「让 AI 新建一页」的指令文本（主页常驻动作；不自动创建文件）。 */
    function uiNewPageInstructionOf(projectPath) {
      const base = uiAsString(projectPath)
      return [
        '请在项目 ' + (base === '' ? '' : base + '/') + UI_STORE_DIR + '/ 新建页面，按 ui-html/v1：',
        '1) 入口页命名 <entry>.html；该入口下的子页 / 状态页命名 <entry>--<sub>.html（例：workbench--todos.html）；',
        '2) 单文件：内联 <style>，不引外部 CSS / JS / 字体，图片用 data: URI；',
        '3) 语义 HTML + 真实 CSS 布局（不要坐标 / 绝对定位 hack）；',
        '4) 每个可标注元素加 data-vs-id（小写 kebab-case，全页唯一），容器可加 data-vs-hint；',
        '5) 交互写在页面自己的 <script> 里，但只做本地交互（tab / 弹层 / 菜单 / 校验）：不联网、不写数据、不用 localStorage；',
        '6) 新建后在 ' + UI_STORE_DIR + '/' + UI_INDEX_FILE + '（format: ' + UI_INDEX_FORMAT + '）的 parents 里登记「子页 id: 入口 id」；入口页不登记；',
        '7) 写完后告诉用户：在右栏 UI/UX 画布主页点「刷新」→ 点这一页 → 选中元素写提示词。',
      ].join('\n')
    }

    /** 主页项目头的计数文案（「N 个页面 · M 条待处理标注」）；清单未就绪时给空串。 */
    function uiHomeMetaOf(list) {
      const source = uiIsObject(list) ? list : {}
      if (source.status !== 'ready') return ''
      const pages = Array.isArray(source.pages) ? source.pages : []
      let open = 0
      for (const page of pages) {
        const counts = uiIsObject(page?.annotations) ? page.annotations : {}
        open += Number.isInteger(counts.open) ? counts.open : 0
      }
      return String(pages.length) + ' 个页面 · ' + String(open) + ' 条待处理标注'
    }

    /**
     * 单张页面卡：**紧凑一行**——标题 + 子页 / 待处理数字计数 + 状态徽标；文件名与时间不进列表。
     * 平铺状态视图额外显示「父级 › 当前页」面包屑（R-93）。
     * @param {{ page: Record<string, any>, trail?: Array<{id: string, title: string}>, confirming?: boolean,
     *   deleting?: boolean, tree?: boolean, onOpen: Function, onAskDelete: Function, onCancelDelete: Function,
     *   onConfirmDelete: Function }} props
     */
    function UiHomeCard(props) {
      const source = uiIsObject(props) ? props : {}
      const page = uiIsObject(source.page) ? source.page : {}
      const id = uiAsString(page.id)
      const title = uiAsString(page.title) !== '' ? uiAsString(page.title) : id
      const counts = uiIsObject(page.annotations) ? page.annotations : {}
      const openCount = Number.isInteger(counts.open) ? counts.open : 0
      const confirming = source.confirming === true
      const deleting = source.deleting === true
      // 层级色只给目录树；平铺状态视图没有「层级」语义，不套色（v0.85.1 / 画布标注 a-6）。
      const tree = source.tree === true
      const depth = Number.isInteger(source.depth) && source.depth > 0 ? source.depth : 0
      const childCount = Number.isInteger(source.childCount) && source.childCount > 0 ? source.childCount : 0
      const collapsed = source.collapsed === true
      const onToggle = typeof source.onToggle === 'function' ? source.onToggle : null
      const status = uiPageStatusOf(page)
      const statusBadge = h(UiStatusBadge, { status })
      const depthAttr = String(depth)
      // 紧凑条目：子页数 / 待处理标注只显示数字（> 0 才占位），含义交给 title / aria-label。
      const childNode = childCount === 0
        ? null
        : h('span', {
          className: 'vibe-ui-count vibe-ui-count-child',
          'data-vibe-ui-child-count': id,
          title: String(childCount) + ' 个子页',
          'aria-label': String(childCount) + ' 个子页',
        }, String(childCount))
      const openNode = openCount === 0
        ? null
        : h('span', {
          className: 'vibe-ui-count vibe-ui-count-open',
          'data-vibe-ui-page-open': 'true',
          title: String(openCount) + ' 条待处理标注',
          'aria-label': String(openCount) + ' 条待处理标注',
        }, String(openCount))
      // 页面比例（画布标注 a-7 / R-95 读面延伸）：放在标题与子页数之间；声明值原样显示，未声明用虚线「未声明」，
      // 含义交给 title / aria-label（打开页面后页态头另给视口像素与 BAD_RATIO 提示）。
      const ratio = uiIsObject(page.ratio) ? page.ratio : {}
      const ratioDeclared = ratio.declared === true
      const ratioRaw = uiAsString(ratio.raw)
      const ratioText = ratioDeclared && ratioRaw !== '' ? ratioRaw : UI_TEXT.ratio.undeclared
      const ratioNode = h('span', {
        className: 'vibe-ui-page-ratio',
        'data-vibe-ui-page-ratio': id,
        'data-declared': ratioDeclared ? 'true' : 'false',
        title: ratioDeclared ? UI_TEXT.ratio.homeTitle : UI_TEXT.ratio.undeclaredTitle,
        'aria-label': ratioDeclared ? UI_TEXT.ratio.homeAria + ratioText : UI_TEXT.ratio.homeAriaUndeclared,
      }, ratioText)
      // 场景计数（R-100）：同一份 HTML 里的变体取值 / 覆盖层数；0 / 0 不占位（普通页与 v0.92.0 一样）。
      const scene = uiIsObject(page.scene) ? page.scene : {}
      const variantCount = Number.isInteger(scene.variants) && scene.variants > 0 ? scene.variants : 0
      const overlayCount = Number.isInteger(scene.overlays) && scene.overlays > 0 ? scene.overlays : 0
      const sceneNode = variantCount === 0 && overlayCount === 0
        ? null
        : h('span', {
          className: 'vibe-ui-page-scene',
          'data-vibe-ui-page-scene': id,
          title: String(variantCount) + ' 个变体取值 · ' + String(overlayCount) + ' 个覆盖层（都写在同一份 HTML 里，不占页数）',
          'aria-label': '变体 ' + String(variantCount) + ' 个，覆盖层 ' + String(overlayCount) + ' 个',
        }, String(variantCount) + ' 态 · ' + String(overlayCount) + ' 层')
      const titleLine = h('span', { className: 'vibe-ui-card-title-line' },
        h('span', { className: 'vibe-ui-card-title' }, title),
        ratioNode,
        sceneNode,
        page.invalid === true ? h(Badge, { tone: 'warn' }, '结构问题') : null,
        childNode,
        openNode,
        statusBadge,
      )
      const trail = (Array.isArray(source.trail) ? source.trail : [])
        .filter((node) => uiIsObject(node) && uiAsString(node.id) !== '')
        .slice(0, 8)
      const crumbParts = []
      for (const node of trail) {
        const nodeId = uiAsString(node.id)
        const label = uiAsString(node.title) !== '' ? uiAsString(node.title) : nodeId
        crumbParts.push(h('span', { key: 'crumb-' + nodeId, className: 'vibe-ui-card-crumb-part' }, label))
        crumbParts.push(h('span', { key: 'crumb-sep-' + nodeId, className: 'vibe-ui-card-crumb-sep' }, '\u203a'))
      }
      const crumbNode = crumbParts.length === 0
        ? null
        : h('span', { className: 'vibe-ui-card-crumb', 'data-vibe-ui-card-crumb': id }, ...crumbParts)
      // 折叠箭头是独立按钮：点它只折叠分组，点卡身才打开入口页（R-92）。
      const toggleNode = childCount > 0 && onToggle !== null
        ? h('button', {
          type: 'button',
          className: 'vibe-ui-group-toggle',
          'data-vibe-ui-group-toggle': id,
          'aria-expanded': collapsed ? 'false' : 'true',
          title: collapsed ? '展开子页' : '折叠子页',
          onClick: () => onToggle(id),
        }, collapsed ? '\u25b8' : '\u25be')
        : null
      if (confirming) {
        return h('div', {
          className: 'vibe-ui-card',
          'data-vibe-ui-card': id,
          'data-vibe-ui-confirm': 'true',
          'data-vibe-ui-status': status,
          'data-depth': depthAttr,
          'data-vibe-ui-tree-card': tree ? '' : undefined,
        },
        h('div', { className: 'vibe-ui-card-main vibe-ui-card-main-static' },
          titleLine,
          crumbNode,
          childCount === 0
            ? null
            : h('span', { className: 'vibe-ui-card-confirm-note' },
              '删除后其 ' + String(childCount) + ' 个子页会变成一级页。'),
          h('span', { className: 'vibe-ui-card-confirm-text', 'data-vibe-ui-confirm-text': '' },
            deleting === true ? UI_TEXT.delete.deleting : UI_TEXT.delete.confirm),
        ),
        h('div', { className: 'vibe-ui-card-confirm-actions' },
          h('button', {
            type: 'button',
            className: 'vibe-ui-mini',
            'data-vibe-ui-confirm-cancel': id,
            disabled: deleting === true,
            onClick: () => (typeof source.onCancelDelete === 'function' ? source.onCancelDelete(id) : uiNoop()),
          }, UI_TEXT.delete.cancel),
          h('button', {
            type: 'button',
            className: 'vibe-ui-mini vibe-ui-danger',
            'data-vibe-ui-confirm-delete': id,
            title: UI_TEXT.delete.confirmTitle,
            disabled: deleting === true,
            // 真实请求只在这里发（第一次点「删除」只展开确认条，不写盘也不发请求）。
            onClick: () => (typeof source.onConfirmDelete === 'function' ? source.onConfirmDelete(id) : uiNoop()),
          }, deleting === true ? UI_TEXT.delete.deleting : UI_TEXT.delete.action),
        ),
        )
      }
      return h('div', {
        className: 'vibe-ui-card',
        'data-vibe-ui-card': id,
        'data-invalid': page.invalid === true ? 'true' : 'false',
        'data-vibe-ui-status': status,
        'data-depth': depthAttr,
        'data-vibe-ui-tree-card': tree ? '' : undefined,
      },
      toggleNode,
      h('button', {
        type: 'button',
        className: 'vibe-ui-card-main',
        'data-vibe-ui-page': id,
        onClick: () => (typeof source.onOpen === 'function' ? source.onOpen(id) : uiNoop()),
      },
      titleLine,
      crumbNode,
      ),
      h('button', {
        type: 'button',
        className: 'vibe-ui-card-del',
        'data-vibe-ui-card-delete': id,
        title: UI_TEXT.delete.title,
        'aria-label': '删除页面 ' + id,
        onClick: () => (typeof source.onAskDelete === 'function' ? source.onAskDelete(id) : uiNoop()),
      }, UI_TEXT.delete.action),
      )
    }

    /**
     * 主页主体（tab body 里的第一屏）：项目头 + 状态筛选 + 目录树 / 状态视图。
     * @param {{ ui: Record<string, any>, projectPath?: string, projectName?: string }} props
     */
    function UiHome(props) {
      const source = uiIsObject(props) ? props : {}
      const ui = uiIsObject(source.ui) ? source.ui : null
      if (ui === null) return null
      const projectPath = uiAsString(source.projectPath)
      const projectName = uiAsString(source.projectName) !== '' ? source.projectName : '（没有项目）'
      const list = uiIsObject(ui.list) ? ui.list : { status: 'idle', pages: [], parents: {}, statuses: {}, indexError: null, error: null }
      const pages = list.status === 'ready' && Array.isArray(list.pages) ? list.pages : []
      const parents = uiIsObject(list.parents) ? list.parents : {}
      const filterValue = uiAsString(ui.statusFilter)
      const statusFilter = filterValue === UI_PAGE_STATUS_ALL || filterValue === UI_PAGE_STATUS_UNSET
        || UI_PAGE_STATUS_VALUES.includes(filterValue)
        ? filterValue
        : UI_PAGE_STATUS_ALL
      const statusView = statusFilter !== UI_PAGE_STATUS_ALL
      const statusCounts = uiIsObject(ui.statusCounts) ? ui.statusCounts : uiPageStatusCountsOf(pages)
      const statusPages = Array.isArray(ui.statusPages) ? ui.statusPages : uiPageStatusPagesOf(pages, statusFilter)
      const selectStatusFilter = typeof ui.selectStatusFilter === 'function' ? ui.selectStatusFilter : uiNoop
      // 目录树由 ViewModel 派生（已失效不进主树）；测试 / 旧调用没给时用同一份纯函数兜底。
      const mainPages = uiPageMainPagesOf(pages)
      const tree = uiIsObject(ui.pageTree) ? ui.pageTree : uiPageTreeOf(mainPages, parents)
      const collapsedGroups = uiIsObject(ui.collapsedGroups) ? ui.collapsedGroups : {}
      const rows = Array.isArray(ui.pageRows) ? ui.pageRows : uiPageRowsOf(tree, collapsedGroups)
      const indexError = uiIsObject(list.indexError) ? list.indexError : null
      const toggleGroup = typeof ui.toggleGroup === 'function' ? ui.toggleGroup : null
      // 确认态住在 ViewModel（`ui.confirmingId`）：View 只把「第二次点删除」转成 ui.deletePage。
      const confirmingId = uiAsString(ui.confirmingId)
      const deletingId = uiAsString(ui.deletingId)
      const askDelete = typeof ui.askDelete === 'function' ? ui.askDelete : uiNoop
      const cancelDelete = typeof ui.cancelDelete === 'function' ? ui.cancelDelete : uiNoop
      const confirmDelete = typeof ui.deletePage === 'function' ? ui.deletePage : uiNoop
      const notify = typeof ui.notify === 'function' ? ui.notify : uiNoop
      const copyInstruction = () => {
        uiCopyText(uiNewPageInstructionOf(projectPath)).then((copied) => {
          notify(copied === true ? 'ok' : 'error', copied === true ? UI_TEXT.home.copied : UI_TEXT.home.copyFailed)
        })
      }
      const backToTree = () => selectStatusFilter(UI_PAGE_STATUS_ALL)
      const warningNode = indexError === null
        ? null
        : h('div', { className: 'vibe-ui-index-warning', 'data-vibe-ui-index-warning': '' },
          h(Badge, { tone: 'warn' }, '目录'),
          h('span', null, indexError.message),
        )

      const head = h('div', { className: 'vibe-ui-home-head', 'data-vibe-ui-home-head': '' },
        h('div', { className: 'vibe-ui-home-project' },
          h('span', { className: 'vibe-ui-home-name', 'data-vibe-ui-project': '' }, projectName),
          h('span', { className: 'vibe-ui-home-meta', 'data-vibe-ui-home-meta': '' }, uiHomeMetaOf(list)),
        ),
        h('div', { className: 'vibe-ui-home-actions' },
          h('button', {
            type: 'button',
            className: 'vibe-ui-mini',
            'data-vibe-ui-refresh': '',
            title: UI_TEXT.home.refreshTitle,
            onClick: () => ui.reloadList(),
          }, UI_TEXT.home.refresh),
          projectPath === ''
            ? null
            : h('button', {
              type: 'button',
              className: 'vibe-ui-mini vibe-ui-new-page',
              'data-vibe-ui-new-page': '',
              title: UI_TEXT.home.newPageTitle,
              onClick: copyInstruction,
            }, UI_TEXT.home.newPage),
        ),
      )

      const filterNode = list.status === 'ready' && pages.length > 0 && projectPath !== ''
        ? h(UiStatusFilter, { counts: statusCounts, value: statusFilter, onSelect: selectStatusFilter })
        : null
      const viewHead = statusView && list.status === 'ready' && pages.length > 0
        ? h('div', { className: 'vibe-ui-status-view-head', 'data-vibe-ui-status-view': statusFilter },
          h('div', { className: 'vibe-ui-status-view-title' },
            h('span', { className: 'vibe-ui-status-kicker' }, UI_TEXT.home.statusView.kicker),
            h('strong', null,
              uiPageStatusFilterLabelOf(statusFilter) + ' ',
              h('span', { className: 'vibe-ui-status-view-count', 'data-vibe-ui-status-count': String(statusPages.length) }, String(statusPages.length) + ' 页'),
            ),
          ),
          h('button', {
            type: 'button',
            className: 'vibe-ui-mini',
            'data-vibe-ui-status-back': '',
            title: '回到目录树（与「全部」等价）',
            onClick: backToTree,
          }, UI_TEXT.home.statusView.back),
        )
        : null

      let body = null
      if (projectPath === '') {
        body = h('div', { className: 'vibe-ui-empty', 'data-vibe-ui-empty': 'no-project' }, UI_TEXT.emptyNoProject)
      } else if (list.status === 'loading' || list.status === 'idle') {
        body = h('p', { className: 'vibe-ui-hint', 'data-vibe-ui-list-loading': '' }, UI_TEXT.home.loading)
      } else if (list.status === 'error') {
        body = h(ErrorBox, { error: list.error, title: '读取页面清单失败', fallback: '读取页面清单失败' })
      } else if (pages.length === 0) {
        body = h('div', { className: 'vibe-ui-empty', 'data-vibe-ui-empty': 'no-pages' },
          h('p', null, UI_TEXT.emptyList),
          h('p', { className: 'vibe-ui-meta', 'data-vibe-ui-empty-path': '' }, projectPath + '/' + UI_STORE_DIR + '/<kebab>.html'),
          h('button', {
            type: 'button',
            className: 'vibe-ui-mini vibe-ui-new-page',
            'data-vibe-ui-copy-new': '',
            onClick: copyInstruction,
          }, UI_TEXT.home.copyInstruction),
        )
      } else if (statusView) {
        const flatRows = statusPages
        body = flatRows.length === 0
          ? h(UiStatusEmpty, { status: statusFilter, onBack: backToTree })
          : h('div', { className: 'vibe-ui-home-list', 'data-vibe-ui-home-list': '', 'data-vibe-ui-status-list': statusFilter },
            warningNode,
            flatRows.map((page) => h(UiHomeCard, {
              key: uiAsString(page?.id),
              page,
              trail: uiPageTrailOf(uiAsString(page?.id), pages, parents),
              depth: 0,
              childCount: 0,
              collapsed: false,
              onToggle: null,
              confirming: uiAsString(page?.id) === confirmingId,
              deleting: uiAsString(page?.id) === deletingId,
              onOpen: ui.openPage,
              onAskDelete: askDelete,
              onCancelDelete: cancelDelete,
              onConfirmDelete: confirmDelete,
            })),
          )
      } else if (mainPages.length === 0) {
        body = h('div', { className: 'vibe-ui-empty', 'data-vibe-ui-empty': 'all-obsolete' },
          h('p', null, '全部页面都是已失效：点「已失效」查看，或让 AI 在 ' + UI_INDEX_FILE + ' 里补状态。'),
          h('button', {
            type: 'button',
            className: 'vibe-ui-mini',
            'data-vibe-ui-status-show': '',
            onClick: () => selectStatusFilter('obsolete'),
          }, '查看已失效'),
        )
      } else {
        const cardRows = rows.length > 0
          ? rows
          : mainPages.map((page) => ({ id: uiAsString(page?.id), page, depth: 0, childCount: 0, collapsed: false }))
        body = h('div', { className: 'vibe-ui-home-list', 'data-vibe-ui-home-list': '' },
          warningNode,
          cardRows.map((row) => h(UiHomeCard, {
            key: uiAsString(row?.id),
            page: row?.page,
            depth: row?.depth,
            tree: true,
            childCount: row?.childCount,
            collapsed: row?.collapsed === true,
            onToggle: toggleGroup,
            confirming: uiAsString(row?.id) === confirmingId,
            deleting: uiAsString(row?.id) === deletingId,
            onOpen: ui.openPage,
            onAskDelete: askDelete,
            onCancelDelete: cancelDelete,
            onConfirmDelete: confirmDelete,
          })),
        )
      }

      return h('div', { className: 'vibe-ui-home', 'data-vibe-ui-home': '', 'data-vibe-ui-home-count': String(pages.length) },
        head,
        filterNode,
        viewHead,
        body,
      )
    }

    // ==== src/client/capabilities/sketches/view/ui-canvas.js ====
    /**
     * dsh-vibe-studio — client View：右栏 UI/UX 画布（R-60 / 提案 0056）
     *
     * 一个 tab body，**三种摆放**（同一份 DOM，靠根节点 `data-vibe-ui-layout` 属性换摆放，样式见 theme.js）：
     *
     *   stack（横状页面 / 量不到固有尺寸）：顶栏 → 预览 → 窄栏单列分段 / 宽栏（>=560px）上预览 + 下两列；
     *   side （竖状 + 右栏够宽，>=660）：顶栏 → 预览在左、右侧列常驻「元素树 / 标注 / 组件 / 选中卡」；
     *   focus（竖状 + 右栏窄）：顶栏 → 预览铺满 → 右下三个悬浮球 → 底部抽屉（分段 + 内容 + 选中卡）。
     *
     * 摆放判据是「页面固有比例 + 右栏宽度」，纯函数在 viewmodel/use-ui-canvas.js（`uiAspectOf` /
     * `uiCanvasLayoutOf`），固有尺寸由 UiPreview 用隐藏量测帧报上来（`onMeasure`）。
     * 预览 / 元素树 / 检查器 / 组件库都是既有子组件，本文件只做「壳 + 摆放 + 动作接线」。
     *
     * 布局只有一个 DOM：宽窄两态靠 *同一份* 子元素 + 容器查询改 grid / flex（见 theme.js），
     * 所以这里不出现「窄栏一套、宽栏另一套」的重复定义（v0.45.1 修的正是这个：同文件里两份
     * `UiCanvas` 后面那份覆盖前面那份，而它的类名样式表里没有，预览里留出一大片空白）。
     *
     * 状态与协议在 viewmodel/use-ui-panel.js（页面 / 旁注 / 两个 digest / 删除页面）与
     * viewmodel/use-ui-canvas.js（会话实际工作目录 → 项目）；本文件不取数、不校验。
     *
     * v0.60.0（R-76 / 提案 0072）起 tab 打开即**项目主页**（`view: 'home'`，全部前端页面 + 删除，见 ui-home.js），
     * 点卡片才进页态；项目和页面两个顶栏下拉退役。
     *
     * v0.57.0（R-73 / 提案 0069）起多一层**聚焦**：选中一个元素（或双击元素树的一行）后预览只渲染它，
     * 状态就落在这个文件的 `focus` / `focusZoom` 上——聚焦不改摆放、不写盘、不记忆；
     * 选中聚焦范围外的元素、切页、重新载入、页面里元素消失都会自动退出（规则由 `uiFocusAfterSelect` 收口）。
     *
     * v0.48.0（R-63）起**瞬时消息**变成浮层 `UiCanvasToast`（顶部居中，不占高），「有未保存的标注」那行
     * 变成「保存」按钮上的黄点。v0.53.0（R-69 / 提案 0065）起**状态提示**（旁注错误 / 页面结构问题 / 悬空 /
     * 页面问题）也离开预览前的文档流，改住在下方面板里（`UiCanvasNotices`）：预览舱高度与提示条数无关，
     * 竖状摆放按舱高算的整页缩放就不会因提示出现 / 收掉而重算。待应用版本 / 差异仍留在顶部——
     * 那是用户点「检查更新 / 看差异」主动拉起的评审面，不是自发冒出来的状态。
     */

    /**
     * 场景栏（R-100 / 提案 0099）：当前屏的变体轴 + 覆盖层开关。
     *
     * 只在页面声明了 `data-vs-variant` / `data-vs-overlay` 时出现（普通页零变化）；
     * 切换只调 ViewModel 改内存，预览那边按场景改运行时 DOM，**不重载 iframe、不写文件**。
     * 演示运行时禁用：那一态父页面读不到页面 DOM，页面脚本自己开关 <dialog>。
     *
     * @param {{ info?: Record<string, any> | null, scene?: { axes?: Record<string, string>, overlay?: string } | null,
     *   disabled?: boolean, compact?: boolean, onPickAxis?: Function, onPickOverlay?: Function }} props
     */
    function UiSceneBar(props) {
      const source = props !== null && typeof props === 'object' ? props : {}
      const info = uiIsObject(source.info) ? source.info : null
      if (info === null || info.hasScene !== true) return null
      const scene = uiIsObject(source.scene) ? source.scene : {}
      const axes = uiIsObject(scene.axes) ? scene.axes : {}
      const overlay = uiAsString(scene.overlay)
      const disabled = source.disabled === true
      const compact = source.compact === true
      const onPickAxis = typeof source.onPickAxis === 'function' ? source.onPickAxis : uiNoop
      const onPickOverlay = typeof source.onPickOverlay === 'function' ? source.onPickOverlay : uiNoop
      const nodes = [h('span', { key: 'scene-label', className: 'vibe-ui-scene-label' }, UI_TEXT.scene.bar)]
      const list = Array.isArray(info.axes) ? info.axes : []
      for (const entry of list) {
        const axis = uiAsString(entry.axis)
        if (axis === '') continue
        nodes.push(h('span', { key: 'axis-label-' + axis, className: 'vibe-ui-scene-axis-label' }, uiSceneAxisLabelOf(axis)))
        const values = Array.isArray(entry.values) ? entry.values : []
        for (const value of values) {
          const id = uiAsString(value.value)
          if (id === '') continue
          nodes.push(h('button', {
            key: 'axis-' + axis + '-' + id,
            type: 'button',
            className: 'vibe-ui-scene-value',
            'data-vibe-ui-scene-axis': axis,
            'data-vibe-ui-scene-value': id,
            'data-active': ((uiAsString(axes[axis]) || UI_SCENE_DEFAULT) === id) ? 'true' : 'false',
            disabled,
            title: disabled ? UI_TEXT.scene.demoHint : UI_TEXT.scene.axisTitle,
            onClick: () => onPickAxis(axis, id),
          }, uiSceneValueLabelOf(info, axis, id)))
        }
      }
      const overlays = Array.isArray(info.overlays) ? info.overlays : []
      if (overlays.length > 0) {
        nodes.push(h('span', { key: 'overlay-sep', className: 'vibe-ui-scene-sep', 'aria-hidden': 'true' }))
        nodes.push(h('span', { key: 'overlay-label', className: 'vibe-ui-scene-axis-label' }, UI_TEXT.scene.overlayPrefix))
        nodes.push(h('button', {
          key: 'overlay-screen',
          type: 'button',
          className: 'vibe-ui-scene-value',
          'data-vibe-ui-overlay-option': '',
          'data-active': overlay === '' ? 'true' : 'false',
          disabled,
          title: UI_TEXT.scene.screenTitle,
          onClick: () => onPickOverlay(''),
        }, UI_TEXT.scene.screen))
        for (const entry of overlays) {
          const id = uiAsString(entry.id)
          if (id === '') continue
          const title = uiAsString(entry.title) !== '' ? uiAsString(entry.title) : id
          nodes.push(h('button', {
            key: 'overlay-' + id,
            type: 'button',
            className: 'vibe-ui-scene-value',
            'data-vibe-ui-overlay-option': id,
            'data-active': overlay === id ? 'true' : 'false',
            disabled,
            title: disabled ? UI_TEXT.scene.demoHint : title,
            onClick: () => onPickOverlay(id),
          }, title))
        }
      }
      return h('div', {
        className: compact ? 'vibe-ui-scene-bar vibe-ui-scene-bar-compact' : 'vibe-ui-scene-bar',
        'data-vibe-ui-scene-bar': '',
        'data-disabled': disabled ? 'true' : 'false',
        title: disabled ? UI_TEXT.scene.demoHint : undefined,
      }, nodes)
    }

    /**
     * 页面尺寸浮层（R-101 / 提案 0100）：声明比例页只填高（宽只读推导）；自适应页填宽高。
     * 只画表单与本地校验；保存动作 / stale / 保存中状态都由画布传入。
     */
    function UiSizePop(props) {
      const source = uiIsObject(props) ? props : {}
      const ratio = uiIsObject(source.ratio) ? source.ratio : null
      const declaredRatio = ratio !== null && Number(ratio.ratio) > 0 ? Number(ratio.ratio) : 0
      const draft = uiIsObject(source.draft) ? source.draft : {}
      const width = uiAsString(draft.width)
      const height = uiAsString(draft.height)
      const viewport = uiIsObject(source.viewport) ? source.viewport : null
      const scale = viewport !== null && Number(viewport.scale) > 0 ? Number(viewport.scale) : 0
      const size = uiIsObject(source.size) ? source.size : null
      const saving = source.saving === true
      const error = uiIsObject(source.error) ? source.error : null
      const errorText = uiAsString(source.formError) !== ''
        ? uiAsString(source.formError)
        : (error === null ? '' : uiAsString(error.message))
      const heightNumber = Number(height)
      const derivedWidth = declaredRatio > 0 && Number.isFinite(heightNumber) && heightNumber > 0
        ? Math.round(heightNumber * declaredRatio)
        : 0
      const onDraft = typeof source.onDraft === 'function' ? source.onDraft : uiNoop
      const onApply = typeof source.onApply === 'function' ? source.onApply : uiNoop
      const onReset = typeof source.onReset === 'function' ? source.onReset : uiNoop
      const onClose = typeof source.onClose === 'function' ? source.onClose : uiNoop
      const hasSize = size !== null && Number(size.width) > 0 && Number(size.height) > 0
      const heightField = h('label', { className: 'vibe-ui-size-field', 'data-vibe-ui-size-field': 'height' },
        h('span', { className: 'vibe-ui-size-label' }, UI_TEXT.size.height),
        h('span', { className: 'vibe-ui-size-input-wrap' },
          h('input', {
            type: 'text',
            inputMode: 'numeric',
            value: height,
            'data-vibe-ui-size-input': 'height',
            'aria-label': '页面视口高度（像素）',
            onChange: (event) => onDraft({ height: uiAsString(event?.target?.value) }),
            onKeyDown: (event) => {
              if (event?.key !== 'Enter') return
              if (typeof event.preventDefault === 'function') event.preventDefault()
              onApply()
            },
          }),
          h('span', { className: 'vibe-ui-size-unit' }, 'px'),
        ),
      )
      const widthField = h('label', { className: 'vibe-ui-size-field', 'data-vibe-ui-size-field': 'width' },
        h('span', { className: 'vibe-ui-size-label' }, UI_TEXT.size.width),
        h('span', { className: 'vibe-ui-size-input-wrap' },
          h('input', {
            type: 'text',
            inputMode: 'numeric',
            value: width,
            'data-vibe-ui-size-input': 'width',
            'aria-label': '页面视口宽度（像素）',
            onChange: (event) => onDraft({ width: uiAsString(event?.target?.value) }),
            onKeyDown: (event) => {
              if (event?.key !== 'Enter') return
              if (typeof event.preventDefault === 'function') event.preventDefault()
              onApply()
            },
          }),
          h('span', { className: 'vibe-ui-size-unit' }, 'px'),
        ),
      )
      const derivedField = h('div', { className: 'vibe-ui-size-field', 'data-vibe-ui-size-derived': '' },
        h('span', { className: 'vibe-ui-size-label' }, UI_TEXT.size.widthAuto),
        h('div', { className: 'vibe-ui-size-derived-box' },
          h('span', { className: 'vibe-ui-size-derived-value' }, derivedWidth > 0 ? String(derivedWidth) : '—'),
          h('span', { className: 'vibe-ui-size-unit' }, 'px'),
          h('span', { className: 'vibe-ui-size-auto' }, UI_TEXT.size.autoTag),
        ),
      )
      return h('div', {
        className: 'vibe-ui-size-pop',
        'data-vibe-ui-size-pop': '',
        role: 'dialog',
        'aria-modal': 'false',
        'aria-label': UI_TEXT.size.popTitle,
      },
      h('div', { className: 'vibe-ui-size-pop-head' },
        h('b', { className: 'vibe-ui-size-title' }, UI_TEXT.size.popTitle),
        h('span', { className: 'vibe-ui-size-source' }, declaredRatio > 0 ? uiAsString(ratio.raw) : UI_TEXT.size.sourceAuto),
        hasSize ? h('span', { className: 'vibe-ui-size-custom' }, declaredRatio > 0 ? UI_TEXT.size.customDeclared : UI_TEXT.size.customAuto) : null,
        h('button', {
          type: 'button',
          className: 'vibe-ui-size-close',
          'data-vibe-ui-size-close': '',
          title: UI_TEXT.size.closeTitle,
          'aria-label': UI_TEXT.size.closeTitle,
          onClick: onClose,
        }, '✕'),
      ),
      h('div', { className: 'vibe-ui-size-body' },
        declaredRatio > 0
          ? h('div', null,
            h('div', { className: 'vibe-ui-size-row' }, heightField, derivedField),
            h('p', { className: 'vibe-ui-size-hint' }, UI_TEXT.size.hintDeclared),
          )
          : h('div', null,
            h('div', { className: 'vibe-ui-size-row' }, widthField, h('span', { className: 'vibe-ui-size-times', 'aria-hidden': 'true' }, '×'), heightField),
            h('p', { className: 'vibe-ui-size-hint' }, UI_TEXT.size.hintAuto),
          ),
        errorText === '' ? null : h('p', { className: 'vibe-ui-size-error', 'data-vibe-ui-size-error': '' }, errorText),
      ),
      h('div', { className: 'vibe-ui-size-foot' },
        h('p', { className: 'vibe-ui-size-note' }, UI_TEXT.size.saveNote),
        h('p', { className: 'vibe-ui-size-note' }, UI_TEXT.size.fitNote
          + (scale > 0 && scale < 0.999 ? ' 当前显示 ' + String(Math.round(scale * 100)) + '%。' : '')),
        h('div', { className: 'vibe-ui-size-acts' },
          h('button', { type: 'button', className: 'vibe-ui-size-reset', 'data-vibe-ui-size-reset': '', disabled: saving, title: UI_TEXT.size.resetTitle, onClick: onReset }, UI_TEXT.size.reset),
          h('button', { type: 'button', className: 'vibe-ui-size-cancel', 'data-vibe-ui-size-cancel': '', disabled: saving, title: UI_TEXT.size.cancelTitle, onClick: onClose }, UI_TEXT.size.cancel),
          h('button', { type: 'button', className: 'vibe-ui-size-apply', 'data-vibe-ui-size-apply': '', disabled: saving, title: UI_TEXT.size.applyTitle, onClick: onApply }, saving ? UI_TEXT.size.saving : UI_TEXT.size.apply),
        ),
      ),
      )
    }
    /**
     * 页态顶栏（R-76 / 提案 0072）：`← 主页` + 页面标题 + 刷新 / 检查更新 / 重新载入 / 发送 / 保存。
     *
     * 项目 / 页面两个下拉已退役：项目 = 会话实际工作目录（主页头里只读显示），跨页切换回主页点卡片。
     * v0.47.0（R-62）起不画「浮窗 / 回右栏」按钮：摆放已按页面比例自适应，浮窗只是把问题换个地方藏。
     */
    function UiPageHead(props) {
      const source = props !== null && typeof props === 'object' ? props : {}
      const ui = uiIsObject(source.ui) ? source.ui : null
      if (ui === null) return null
      const onEnterInteractive = typeof source.onEnterInteractive === 'function' ? source.onEnterInteractive : uiNoop
      const onExitInteractive = typeof source.onExitInteractive === 'function' ? source.onExitInteractive : uiNoop
      /** 沉浸工作区入口（R-98）：进页面后页面铺满，元素树 / 标注变工具。 */
      const onEnterImmersive = typeof source.onEnterImmersive === 'function' ? source.onEnterImmersive : uiNoop
      /** 交互态（R-97）：页态头**照常渲染**，只把入口 chip 的文案 / 回调原地切成「■ 退出交互」。 */
      const interactive = source.interactive === true
      const counts = uiIsObject(ui.counts) ? ui.counts : { count: 0, open: 0 }
      const currentTitle = uiAsString(ui.pageTitle) !== '' ? ui.pageTitle : '（未命名页面）'
      const trail = Array.isArray(ui.pageTrail)
        ? ui.pageTrail.filter((node) => uiIsObject(node) && uiAsString(node.id) !== '').slice(0, 8)
        : []
      const openPage = typeof ui.openPage === 'function' ? ui.openPage : uiNoop
      const pageStatus = uiAsString(ui.pageStatus)
      const titleNode = h('span', { className: 'vibe-ui-canvas-title', 'data-vibe-ui-page-title': '' }, currentTitle)
      const titleWithStatus = h('span', {
        className: 'vibe-ui-page-title-line',
        'data-vibe-ui-page-status': pageStatus === '' ? undefined : pageStatus,
      }, titleNode, h(UiStatusBadge, { status: pageStatus }))
      let titleArea = titleWithStatus
      if (trail.length > 0) {
        const crumbs = []
        for (const node of trail) {
          const id = uiAsString(node.id)
          const label = uiAsString(node.title) !== '' ? uiAsString(node.title) : id
          crumbs.push(h('button', {
            key: 'crumb-' + id,
            type: 'button',
            className: 'vibe-ui-crumb',
            'data-vibe-ui-crumb': id,
            title: '打开父页：' + label,
            onClick: () => openPage(id),
          }, label))
          crumbs.push(h('span', { key: 'sep-' + id, className: 'vibe-ui-crumb-sep' }, '/'))
        }
        crumbs.push(titleWithStatus)
        titleArea = h('span', {
          className: 'vibe-ui-breadcrumb',
          'data-vibe-ui-breadcrumb': '',
          title: trail.map((node) => (uiAsString(node.title) !== '' ? uiAsString(node.title) : uiAsString(node.id))).join(' / ') + ' / ' + currentTitle,
        }, ...crumbs)
      }
      const ratio = uiIsObject(source.ratio) ? source.ratio : null
      const size = uiIsObject(source.size) ? source.size : null
      const viewport = uiIsObject(source.viewport) ? source.viewport : null
      const sizeOpen = source.sizeOpen === true
      const onToggleSize = typeof source.onToggleSize === 'function' ? source.onToggleSize : uiNoop
      const onCloseSize = typeof source.onCloseSize === 'function' ? source.onCloseSize : uiNoop
      const declared = ratio !== null && Number(ratio.ratio) > 0
      const ratioChip = h('span', {
        className: 'vibe-ui-ratio-chip',
        'data-vibe-ui-ratio-chip': declared ? uiAsString(ratio.raw) : 'auto',
        title: declared ? UI_TEXT.ratio.chipTitle : UI_TEXT.ratio.undeclaredTitle,
      }, declared ? uiAsString(ratio.raw) : UI_TEXT.ratio.undeclared)
      // 手动排版（R-96 / 提案 0095）：只对「自适应」页出现——声明了比例的页，形状是设计意图，
      // 不让浏览偏好盖过它。菜单自绘（不用原生 select：探针断言页态顶栏零下拉）。
      const layoutAllowed = source.layoutAllowed === true
      const layoutValue = uiAsString(source.layout)
      const layoutManual = uiManualLayoutValueOf(source.layoutManual)
      const layoutAuto = uiManualLayoutValueOf(source.layoutAuto)
      const layoutMenuOpen = layoutAllowed === true && source.layoutMenu === true
      const onToggleLayout = typeof source.onToggleLayout === 'function' ? source.onToggleLayout : uiNoop
      const onPickLayout = typeof source.onPickLayout === 'function' ? source.onPickLayout : uiNoop
      const layoutLabelOf = (id) => {
        const key = uiManualLayoutValueOf(id)
        return key === '' ? UI_TEXT.layout.auto : UI_TEXT.layout[key]
      }
      const layoutChip = !layoutAllowed
        ? null
        : h('button', {
          type: 'button',
          className: 'vibe-ui-layout-chip',
          'data-vibe-ui-layout-chip': layoutManual === '' ? 'auto' : layoutManual,
          'data-open': layoutMenuOpen ? 'true' : 'false',
          'aria-haspopup': 'true',
          'aria-expanded': layoutMenuOpen ? 'true' : 'false',
          title: UI_TEXT.layout.chipTitle,
          onClick: () => onToggleLayout(),
        }, UI_TEXT.layout.chip + '：' + layoutLabelOf(layoutValue) + ' \u25be')
      const layoutHintOf = (id) => {
        const key = uiManualLayoutValueOf(id)
        return key === '' ? UI_TEXT.layout.autoTitle : UI_TEXT.layout[key + 'Title']
      }
      // 自动判出来的那一项标「推荐」：手动值与它不同时，用户仍能看到「不选的话会是哪个」。
      const layoutMenu = !layoutMenuOpen
        ? null
        : h('div', {
          className: 'vibe-ui-layout-menu',
          'data-vibe-ui-layout-menu': '',
          role: 'group',
          'aria-label': UI_TEXT.layout.menuTitle,
          title: UI_TEXT.layout.menuTitle,
        }, [['', 'auto'], ['s', 's'], ['t', 't'], ['s2', 's2'], ['p', 'p']].map(([id, key]) => h('button', {
          key: 'layout-option-' + key,
          type: 'button',
          className: 'vibe-ui-layout-option',
          'data-vibe-ui-layout-option': key,
          'data-active': layoutValue === id ? 'true' : 'false',
          'aria-pressed': layoutValue === id ? 'true' : 'false',
          title: layoutHintOf(id),
          onClick: () => onPickLayout(id),
        },
        h('span', { className: 'vibe-ui-layout-option-check', 'aria-hidden': 'true' }, layoutValue === id ? '\u2713' : ''),
        h('span', { className: 'vibe-ui-layout-option-name' }, layoutLabelOf(id)),
        h('span', { className: 'vibe-ui-layout-option-hint' }, id === '' && layoutAuto !== ''
          ? '按当前判据：' + layoutLabelOf(layoutAuto)
          : layoutHintOf(id)),
        id !== '' && layoutAuto === id
          ? h('span', { className: 'vibe-ui-layout-option-tag', 'data-vibe-ui-layout-recommended': id }, UI_TEXT.layout.recommended)
          : null,
        )))
      const viewportW = viewport === null ? 0 : Number(viewport.width) || 0
      const viewportH = viewport === null ? 0 : Number(viewport.height) || 0
      const sizeLabel = viewportW > 0 && viewportH > 0 ? String(viewportW) + ' × ' + String(viewportH) : ''
      // 页面尺寸（R-101）：一颗 chip 同时是读数与入口；自定义时带提醒色圆点，打开时描边。
      const sizeChip = h('button', {
        type: 'button',
        className: 'vibe-ui-size-chip',
        'data-vibe-ui-size-chip': size === null ? 'auto' : 'custom',
        'data-vibe-ui-size-open': sizeOpen ? 'true' : 'false',
        'aria-haspopup': 'dialog',
        'aria-expanded': sizeOpen ? 'true' : 'false',
        title: UI_TEXT.size.chipTitle,
        onClick: () => onToggleSize(),
      },
      size === null ? null : h('span', { className: 'vibe-ui-size-dot', 'aria-hidden': 'true' }),
      h('span', { className: 'vibe-ui-size-label' }, UI_TEXT.size.chip + (sizeLabel === '' ? '' : ' ' + sizeLabel)),
      h('span', { className: 'vibe-ui-size-caret', 'aria-hidden': 'true' }, ' \u25be'),
      )
      const sizePop = sizeOpen
        ? h(UiSizePop, {
          ratio,
          viewport,
          size,
          draft: source.sizeDraft,
          formError: source.sizeFormError,
          saving: source.sizeSaving === true,
          error: source.sizeError,
          onDraft: source.onSizeDraft,
          onApply: source.onApplySize,
          onReset: source.onResetSize,
          onClose: onCloseSize,
        })
        : null
      // 设计说明（R-99）：只读 notes.json；有说明或坏说明才出 chip，面板是浮层（不占预览几何）。
      const notesCount = uiNotesCountOf(ui.notes)
      const notesError = uiIsObject(ui.notesError) ? ui.notesError : null
      const notesStale = ui.notesStale === true
      const notesOpen = source.notesOpen === true
      const onToggleNotes = typeof source.onToggleNotes === 'function' ? source.onToggleNotes : uiNoop
      const hasNotes = notesCount > 0 || notesError !== null
      const notesChip = !hasNotes
        ? null
        : h('button', {
          type: 'button',
          className: 'vibe-ui-mini vibe-ui-notes-chip',
          'data-vibe-ui-notes-chip': notesError !== null ? 'error' : String(notesCount),
          'data-open': notesOpen ? 'true' : 'false',
          'data-warn': notesError !== null || notesStale ? 'true' : 'false',
          'aria-haspopup': 'dialog',
          'aria-expanded': notesOpen ? 'true' : 'false',
          title: notesError !== null ? UI_TEXT.notes.chipEmptyTitle : UI_TEXT.notes.chipTitle,
          onClick: () => onToggleNotes(),
        }, UI_TEXT.notes.chip + (notesCount > 0 ? ' ' + String(notesCount) : ' !'))
      return h('div', { className: 'vibe-ui-canvas-head', 'data-vibe-ui-head': '' },
        h('div', { className: 'vibe-ui-canvas-head-row' },
          h('button', {
            type: 'button',
            className: 'vibe-ui-mini vibe-ui-back',
            'data-vibe-ui-home-link': '',
            title: UI_TEXT.backHomeTitle,
            onClick: () => ui.closePage(),
          }, '\u2190 ' + UI_TEXT.backHome),
          titleArea,
          ratioChip,
          sizeChip,
          layoutChip,
          notesChip,
          // 交互预览开关（R-94 / R-97）：**同一颗 chip 原地切换**——进入后变「■ 退出交互」。
          // 不新增一行、不改页态头高度：交互态不改布局是 R-97 的核心口径（页面框像素与摆放都不动）。
          interactive === true
            ? h('button', {
              type: 'button',
              className: 'vibe-ui-mini vibe-ui-interactive-exit',
              'data-vibe-ui-nav-exit': '',
              title: UI_TEXT.nav.exitChipTitle,
              onClick: () => onExitInteractive(),
            }, UI_TEXT.nav.exitChip)
            : h('button', {
              type: 'button',
              className: 'vibe-ui-mini vibe-ui-interactive-enter',
              'data-vibe-ui-interactive-enter': '',
              title: UI_TEXT.nav.enterTitle,
              onClick: () => onEnterInteractive(),
            }, UI_TEXT.nav.enter),
          // 沉浸工作区（R-98 / 提案 0097）：页面铺满整块画布，元素树与标注收进工具条 / 滑出面板。
          h('button', {
            type: 'button',
            className: 'vibe-ui-mini vibe-ui-immersive-enter',
            'data-vibe-ui-immersive-enter': '',
            title: UI_TEXT.immersive.enterTitle,
            onClick: () => onEnterImmersive(),
          }, UI_TEXT.immersive.enter),
          h('button', {
            type: 'button',
            className: 'vibe-ui-mini',
            'data-vibe-ui-refresh': '',
            title: '重读页面清单（AI 刚写的页面立刻可见）',
            onClick: () => ui.reloadList(),
          }, '刷新'),
          h('button', {
            type: 'button',
            className: 'vibe-ui-mini',
            'data-vibe-ui-check': '',
            title: '读磁盘版本，变了先看差异',
            onClick: () => ui.checkUpdates(),
          }, '检查更新'),
          h('button', {
            type: 'button',
            className: 'vibe-ui-mini',
            'data-vibe-ui-reload': '',
            title: '丢弃本地草稿，按磁盘版本重读',
            onClick: () => ui.reloadPage(),
          }, '重新载入'),
          h('button', {
            type: 'button',
            className: 'vibe-ui-mini vibe-ui-send',
            'data-vibe-ui-send': '',
            disabled: counts.open === 0 || ui.sending === true || ui.saving === true,
            // 未保存草稿时先保存再发送（按钮文案同步变「保存并发送」），避免 AI 改完页面后草稿保存撞 409。
            title: counts.open === 0
              ? '本页没有待处理标注：先选中元素写提示词'
              : (ui.dirty === true
                ? '先保存旁注，再把页面位置与标注发给中栏会话'
                : '把页面位置与待处理标注发给中栏会话（AI 按标注改页面）'),
            onClick: () => ui.sendAnnotations(ui.sceneSummary),
          },
          ui.sending === true ? '发送中…' : (ui.dirty === true ? '保存并发送' : '发送给会话')
            + (counts.open > 0 ? '（' + String(counts.open) + '）' : ''),
          ),
          h('button', {
            type: 'button',
            className: buttonClass('primary'),
            'data-vibe-ui-save': '',
            'data-vibe-ui-dirty': ui.dirty === true ? 'true' : 'false',
            disabled: ui.dirty !== true || ui.saving === true,
            // 未保存提示不单独占一行（v0.48.0 / R-63：那行一出现就把画布整体推下去），改挂在这颗按钮上。
            title: (ui.dirty === true ? UI_TEXT.dirtyHint + ' · ' : '') + '只写 .annotations.json（页面 HTML 永不写）',
            onClick: () => ui.save(),
          },
          ui.saving === true ? '保存中…' : '保存' + (counts.open > 0 ? '（' + String(counts.open) + '）' : ''),
          ui.dirty === true ? h('span', { className: 'vibe-ui-save-dot', 'data-vibe-ui-save-dot': '' }) : null,
          ),
        ),
        sizePop,
        // 场景栏（R-100）：有变体 / 覆盖层才占一行；普通页零变化。
        source.sceneBar ?? null,
        layoutMenu,
      )
    }

    /**
     * 顶部横幅（流内）：待应用版本 / 差异。
     *
     * 保留在 `stage` 之前的流里是有意的（R-69 未搬它们）：这两条都是用户点「检查更新 / 看差异」
     * **主动拉起**的评审面，出现时用户本来就在看它，不是随页面状态自己冒出来的提示。
     */
    function UiCanvasBanners(props) {
      const source = props !== null && typeof props === 'object' ? props : {}
      const ui = uiIsObject(source.ui) ? source.ui : null
      if (ui === null) return null
      const pending = ui.pending
      const diff = ui.diff
      const hasAny = (pending !== null && pending !== undefined) || (diff !== null && diff !== undefined)
      if (!hasAny) return null
      return h('div', { className: 'vibe-ui-banners', 'data-vibe-ui-banners': '' },
        pending !== null && pending !== undefined
          ? h('div', { className: 'vibe-ui-banner', 'data-tone': 'warn', 'data-vibe-ui-pending': '' },
            h('span', null, '磁盘上的页面已更新（AI / 外部改动）。本地草稿不会被自动覆盖：看差异后点「重新载入」应用新版本。'),
            h('div', { className: 'vibe-ui-banner-actions' },
              h('button', { type: 'button', className: 'vibe-ui-mini', 'data-vibe-ui-show-diff': '', onClick: () => ui.checkUpdates() }, '看差异'),
              h('button', { type: 'button', className: 'vibe-ui-mini', 'data-vibe-ui-apply-pending': '', onClick: () => ui.applyPending() }, '重新载入（丢弃本地草稿）'),
            ),
          )
          : null,
        diff !== null && diff !== undefined
          ? h('div', { className: 'vibe-ui-diff', 'data-vibe-ui-diff': '' },
            h('div', { className: 'vibe-ui-meta' }, '新增 ' + String(diff.summary.add) + ' 行 · 删除 ' + String(diff.summary.del) + ' 行'),
            diff.rows.map((row, index) => h('div', {
              key: 'diff-' + String(index),
              className: 'vibe-ui-diff-row',
              'data-kind': row.kind,
            }, (row.kind === 'add' ? '+ ' : row.kind === 'del' ? '- ' : '  ') + row.text)),
          )
          : null,
      )
    }

    /**
     * 状态提示（**面板内**，常驻可读）：旁注错误 / 页面结构问题 / 悬空 / 页面问题。
     *
     * v0.53.0（R-69 / 提案 0065）起从 `stage` 之前搬进 `.vibe-ui-stage-below`：它们随页面状态出现 / 消失，
     * 以前占文档流，一出现就把 stage 压低，预览舱高度一变整页重新缩放——用户看到的是「元素上下弹动」。
     * 现在它们住在下方面板的 grid 首行（S / S2 / T 常驻，P 态切到面板 tab 时可见），预览舱高度与提示条数无关。
     * 悬空警告同时落在「标注」tab 的「!」角标上（见 UiCanvasTabs 的 data-warn）。
     */
    function UiCanvasNotices(props) {
      const source = props !== null && typeof props === 'object' ? props : {}
      const ui = uiIsObject(source.ui) ? source.ui : null
      if (ui === null) return null
      const problems = Array.isArray(ui.problems) ? ui.problems : []
      const errors = problems.filter((problem) => problem.level === 'error')
      const dangling = Array.isArray(ui.dangling) ? ui.dangling : []
      const item = ui.item
      const ready = item !== null && item !== undefined && item.status === 'ready'
      const page = ready && uiIsObject(item.page) ? item.page : null
      const annotationsError = ready && item.annotationsError !== null && item.annotationsError !== undefined ? item.annotationsError : null
      const pageInvalid = page !== null && page.invalid !== null && page.invalid !== undefined ? page.invalid : null
      const hasAny = annotationsError !== null || pageInvalid !== null || dangling.length > 0 || problems.length > 0
      if (!hasAny) return null
      return h('div', { className: 'vibe-ui-notices', 'data-vibe-ui-notices': '' },
        annotationsError !== null
          ? h('div', { className: 'vibe-ui-banner', 'data-tone': 'error', 'data-vibe-ui-annotations-error': '' },
            h('span', null, '旁注文件有问题：' + uiAsString(annotationsError.message) + '（不会整页失败；修好后点「重新载入」）'),
          )
          : null,
        pageInvalid !== null
          ? h('div', { className: 'vibe-ui-banner', 'data-tone': 'error', 'data-vibe-ui-page-invalid': '' },
            h('span', null, '页面结构问题：' + uiAsString(pageInvalid.message)),
          )
          : null,
        dangling.length > 0
          ? h('div', { className: 'vibe-ui-banner', 'data-tone': 'warn', 'data-vibe-ui-dangling': '' },
            h('span', null, String(dangling.length) + ' 条标注的目标元素已不在页面里（悬空）：原提示词保留，可重挂或删除。'),
          )
          : null,
        problems.length > 0
          ? h('div', { className: 'vibe-ui-problems', 'data-vibe-ui-problems': '', 'data-has-error': errors.length > 0 ? 'true' : 'false' },
            problems.map((problem, index) => h('span', {
              key: 'problem-' + String(index),
              className: 'vibe-ui-problem',
              'data-level': problem.level,
            }, (problem.level === 'error' ? '错误：' : '提示：') + problem.message)),
          )
          : null,
      )
    }

    /**
     * 设计说明正文（R-99 / 提案 0098）：只读纯文本，不注入页面 DOM。
     * 摘要 + 块 + stale / 错误横幅；没有正文时给一句空态（说明文件缺失不是错误）。
     */
    function UiNotesBody(props) {
      const source = uiIsObject(props) ? props : {}
      const notes = uiIsObject(source.notes) ? source.notes : null
      const error = uiIsObject(source.error) ? source.error : null
      const stale = source.stale === true
      const nodes = []
      if (error !== null) {
        nodes.push(h('div', {
          key: 'note-error',
          className: 'vibe-ui-notes-banner',
          'data-tone': 'error',
          'data-vibe-ui-notes-error': '',
        }, UI_TEXT.notes.errorPrefix + uiAsString(error.message) + UI_TEXT.notes.errorHint))
      }
      if (stale) {
        nodes.push(h('div', {
          key: 'note-stale',
          className: 'vibe-ui-notes-banner',
          'data-tone': 'warn',
          'data-vibe-ui-notes-stale': '',
        }, UI_TEXT.notes.stale))
      }
      if (notes !== null && uiAsString(notes.summary) !== '') {
        nodes.push(h('div', { key: 'note-summary', className: 'vibe-ui-notes-summary', 'data-vibe-ui-notes-summary': '' },
          h('span', { className: 'vibe-ui-notes-label' }, UI_TEXT.notes.summaryLabel),
          h('p', { className: 'vibe-ui-notes-text' }, notes.summary),
        ))
      }
      const blocks = notes !== null && Array.isArray(notes.blocks) ? notes.blocks : []
      for (let index = 0; index < blocks.length; index += 1) {
        const block = blocks[index]
        if (!uiIsObject(block)) continue
        nodes.push(h('section', {
          key: 'note-block-' + String(index),
          className: 'vibe-ui-notes-block',
          'data-vibe-ui-note-block': uiAsString(block.id) === '' ? String(index) : block.id,
        },
        uiAsString(block.heading) === '' ? null : h('h3', null, block.heading),
        uiAsString(block.body) === '' ? null : h('p', { className: 'vibe-ui-notes-text' }, block.body),
        ))
      }
      if (nodes.length === 0) {
        nodes.push(h('p', { key: 'note-empty', className: 'vibe-ui-notes-empty', 'data-vibe-ui-notes-empty': '' }, UI_TEXT.notes.empty))
      }
      return h('div', { className: 'vibe-ui-notes-body', 'data-vibe-ui-notes-body': '' }, nodes)
    }

    /** 设计说明抽屉（R-99）：页态里的只读浮层；不改变预览几何，Esc / ✕ 收起。 */
    function UiNotesPanel(props) {
      const source = uiIsObject(props) ? props : {}
      const onClose = typeof source.onClose === 'function' ? source.onClose : uiNoop
      return h('aside', {
        className: 'vibe-ui-notes-panel',
        'data-vibe-ui-notes-panel': '',
        role: 'dialog',
        'aria-label': UI_TEXT.notes.panelTitle,
      },
      h('div', { className: 'vibe-ui-notes-head' },
        h('strong', null, UI_TEXT.notes.panelTitle),
        h('span', { className: 'vibe-ui-notes-readonly' }, UI_TEXT.notes.readOnly),
        h('button', {
          type: 'button',
          className: 'vibe-ui-im-panel-close',
          'data-vibe-ui-notes-close': '',
          title: UI_TEXT.notes.close,
          'aria-label': UI_TEXT.notes.close,
          onClick: () => onClose(),
        }, '✕'),
      ),
      h(UiNotesBody, { notes: source.notes, error: source.error, stale: source.stale }),
      )
    }
    /** 提示停留时长（成功短、失败长：让用户读完原因；数字只在 constants.js 一份）。 */
    function uiToastHoldOf(tone) {
      return uiAsString(tone) === 'error' ? UI_TOAST.holdErrorMs : UI_TOAST.holdMs
    }

    /**
     * 瞬时提示浮层（提案 0059 / R-63）：预览区顶部居中的一条 toast，**绝对定位、不占文档流**，
     * 所以出现与消失都不推动预览 / 面板 / 悬浮球 / 按钮（v0.48.0 之前它是流内横幅，一出现就把
     * 整个 stage 推下去，操作时目标一直在动）；挂在预览舱里也保证它不会盖住顶栏按钮。
     *
     * 计时靠 `message.seq`：同一条文案再来一次也会重挂计时器（连点两次「重新载入」照样再显示 4 秒）。
     * 气泡面 `pointer-events: none`（照宿主 Toast 的口径：提示不拦点击），只有 ✕ 接收点击；
     * 拿不到 `setTimeout`（Node 探针 / 极端降级）就不自动消失，仍可手关。
     * @param {{ message?: any, onDismiss?: Function, holdMs?: number }} props
     */
    function UiCanvasToast(props) {
      const source = uiIsObject(props) ? props : {}
      const message = uiIsObject(source.message) ? source.message : null
      const seq = message !== null && Number.isInteger(message.seq) ? message.seq : 0
      const tone = message === null ? 'ok' : (uiAsString(message.tone) || 'ok')
      const text = message === null ? '' : uiAsString(message.text)
      const holdMs = Number.isFinite(source.holdMs) ? source.holdMs : uiToastHoldOf(tone)
      const dismiss = typeof source.onDismiss === 'function' ? source.onDismiss : uiNoop
      const dismissRef = useRef(dismiss)
      useEffect(() => {
        dismissRef.current = dismiss
      }, [dismiss])
      useEffect(() => {
        if (message === null || typeof setTimeout !== 'function') return undefined
        const timer = setTimeout(() => dismissRef.current(), holdMs + UI_TOAST.fadeMs)
        return () => {
          clearTimeout(timer)
        }
      }, [seq, message === null, holdMs])
      if (message === null) return null
      return h('div', { className: 'vibe-ui-toast-layer', 'data-vibe-ui-toast-layer': '' },
        h('div', {
          className: 'vibe-ui-toast',
          role: 'status',
          'aria-live': 'polite',
          'data-vibe-ui-toast': '',
          'data-tone': tone,
          // 停留时长由 JS 一处给出，样式的淡出延迟读同一个自定义属性（两处各写一份必然漂移）。
          style: { '--vibe-ui-toast-hold': String(holdMs) + 'ms' },
        },
        h('span', { className: 'vibe-ui-toast-text' }, text),
        h('button', {
          type: 'button',
          className: 'vibe-ui-toast-close',
          title: UI_TEXT.toastClose,
          'aria-label': UI_TEXT.toastClose,
          'data-vibe-ui-toast-close': '',
          onClick: () => dismiss(),
        }, '✕'),
        ),
      )
    }

    /**
     * P 态底部三 tab（R-95 / 提案 0094）：页面 / 元素树 / 标注。
     *
     * 只在小栏竖页（`p`）出现，CSS 按 `data-vibe-ui-layout='p'` 显示；切换只改内存态，
     * 不重载 iframe（回到「页面」时滚动位置还在）、不写任何文件。
     * @param {{ tab?: string, counts?: any, warn?: boolean, onSelect?: Function }} props
     */
    function UiCanvasTabs(props) {
      const source = uiIsObject(props) ? props : {}
      const tab = uiAsString(source.tab)
      const counts = uiIsObject(source.counts) ? source.counts : { count: 0, open: 0 }
      const warn = source.warn === true
      const onSelect = typeof source.onSelect === 'function' ? source.onSelect : uiNoop
      const options = [
        { id: 'page', label: UI_TEXT.tabs.page, badge: 0 },
        { id: 'tree', label: UI_TEXT.tabs.tree, badge: 0 },
        { id: 'annotations', label: UI_TEXT.tabs.annotations, badge: counts.count },
      ]
      return h('nav', { className: 'vibe-ui-tabs', 'data-vibe-ui-tabs': '', 'aria-label': '画布内容' },
        options.map((option) => h('button', {
          key: 'tab-' + option.id,
          type: 'button',
          className: 'vibe-ui-tab',
          'data-vibe-ui-tab-button': option.id,
          'data-active': tab === option.id ? 'true' : 'false',
          'data-warn': warn && option.id === 'annotations' ? 'true' : 'false',
          'aria-selected': tab === option.id ? 'true' : 'false',
          onClick: () => onSelect(option.id),
        },
        option.label + (option.badge > 0 ? ' ' + String(option.badge) : ''),
        option.id === 'annotations' && warn
          ? h('span', {
            className: 'vibe-ui-tab-warn',
            'data-vibe-ui-tab-warn': '',
            'aria-hidden': 'true',
          }, '!')
          : null,
        )),
      )
    }

    /**
     * 沉浸工作区左侧工具条（R-98 / 提案 0097 §4 口径 2）。
     *
     * 元素树 / 组件库 / 标注 / 尺寸 / 聚焦从**常驻面板**变成**工具**：一次只开一个，默认「选择」不开面板。
     * 条子绝对定位浮在页面上（不占 iframe 像素），顺序固定按 `UI_IMMERSIVE_TOOLS`（探针按它断言按钮集合）。
     * 演示运行时整条不画：那一态父页面读不到页面 DOM，结构 / 标注工具本来就没有对象。
     */
    function UiImmersiveRail(props) {
      const source = uiIsObject(props) ? props : {}
      const tool = uiAsString(source.tool)
      const onPick = typeof source.onPick === 'function' ? source.onPick : uiNoop
      const onExit = typeof source.onExit === 'function' ? source.onExit : uiNoop
      const onFullscreen = typeof source.onFullscreen === 'function' ? source.onFullscreen : uiNoop
      return h('div', { className: 'vibe-ui-im-rail', 'data-vibe-ui-im-rail': '', role: 'toolbar', 'aria-label': UI_TEXT.immersive.panelTitle },
        UI_IMMERSIVE_TOOLS.map((entry) => h('button', {
          key: 'im-tool-' + entry.id,
          type: 'button',
          className: 'vibe-ui-im-tool',
          'data-vibe-ui-im-tool': entry.id,
          'data-active': tool === entry.id ? 'true' : 'false',
          'aria-pressed': tool === entry.id ? 'true' : 'false',
          title: entry.title,
          onClick: () => onPick(entry.id),
        }, entry.label)),
        h('span', { className: 'vibe-ui-im-rail-sep', 'aria-hidden': 'true' }),
        h('button', {
          type: 'button',
          className: 'vibe-ui-im-tool vibe-ui-im-rail-action',
          'data-vibe-ui-im-fullscreen': '',
          title: UI_TEXT.immersive.fullscreenTitle,
          onClick: (event) => onFullscreen(event),
        }, UI_TEXT.immersive.fullscreen),
        h('button', {
          type: 'button',
          className: 'vibe-ui-im-tool vibe-ui-im-rail-action',
          'data-vibe-ui-im-exit': '',
          title: UI_TEXT.immersive.exitTitle,
          onClick: () => onExit(),
        }, UI_TEXT.immersive.exit),
      )
    }

    /**
     * 沉浸工作区右侧滑出面板（R-98）：一次只开一个工具，收起时**不渲染**（零像素，页面才是铺满的）。
     * 内容全部复用既有子组件（元素树 / 组件库 / 选中卡 / 旁注列表），这里只做「按工具分派」。
     */
    function UiImmersivePanel(props) {
      const source = uiIsObject(props) ? props : {}
      const ui = uiIsObject(source.ui) ? source.ui : null
      if (ui === null) return null
      const tool = uiAsString(source.tool)
      if (tool === '' || tool === 'select') return null
      const rows = Array.isArray(source.rows) ? source.rows : []
      const counts = uiIsObject(ui.counts) ? ui.counts : { count: 0, open: 0 }
      const focus = uiAsString(source.focus)
      const focusScope = Array.isArray(source.focusScope) ? source.focusScope : []
      const onClose = typeof source.onClose === 'function' ? source.onClose : uiNoop
      const onFocus = typeof source.onFocus === 'function' ? source.onFocus : uiNoop
      const onExitFocus = typeof source.onExitFocus === 'function' ? source.onExitFocus : uiNoop
      const viewport = uiIsObject(source.viewport) ? source.viewport : null
      const declared = uiIsObject(source.ratio) ? source.ratio : null
      const declaredRatio = declared !== null && Number(declared.ratio) > 0 ? uiAsString(declared.raw) : ''
      const viewportW = viewport === null ? 0 : Number(viewport.width) || 0
      const viewportH = viewport === null ? 0 : Number(viewport.height) || 0
      const entry = UI_IMMERSIVE_TOOLS.find((item) => item.id === tool)
      const title = entry === undefined ? tool : entry.label
      let body = null
      if (tool === 'annotate') {
        body = [
          ui.selection === ''
            ? h('p', { className: 'vibe-ui-im-hint', 'data-vibe-ui-im-hint': 'selection' }, UI_TEXT.immersive.emptySelection)
            : h(UiSelectionEditor, { key: 'im-selection', ui, focus, onFocus, onExitFocus }),
          h('div', { key: 'im-annotations', className: 'vibe-ui-im-block' },
            h('div', { className: 'vibe-ui-pane-head' },
              h('strong', null, UI_TEXT.tabs.annotations),
              h('span', null, String(counts.count) + ' 条'),
            ),
            h(UiAnnotationList, { ui }),
          ),
        ]
      } else if (tool === 'tree') {
        body = [
          h('div', { key: 'im-tree-head', className: 'vibe-ui-pane-head' },
            h('strong', null, UI_TEXT.tabs.tree),
            h('span', null, String(rows.length) + ' 个元素'),
          ),
          h(UiTree, {
            key: 'im-tree',
            rows,
            selection: ui.selection,
            focusScope,
            visible: true,
            navTitles: ui.pageTitles,
            onSelect: ui.selectElement,
            onFocus,
            onMissingId: () => ui.selectElement(''),
            onInsert: ui.insertComponent,
          }),
        ]
      } else if (tool === 'components') {
        body = [
          h(UiPalette, { key: 'im-palette', onInsert: ui.insertComponent, selection: ui.selection }),
        ]
      } else if (tool === 'size') {
        body = [
          h('div', { key: 'im-size', className: 'vibe-ui-im-size', 'data-vibe-ui-im-size': '' },
            h('div', { className: 'vibe-ui-im-size-row' },
              h('span', null, '视口'),
              h('code', null, viewportW > 0 && viewportH > 0 ? String(viewportW) + ' × ' + String(viewportH) : '—'),
            ),
            h('div', { className: 'vibe-ui-im-size-row' },
              h('span', null, '声明比例'),
              h('code', { 'data-vibe-ui-im-size-ratio': declaredRatio === '' ? 'auto' : declaredRatio }, declaredRatio === '' ? UI_TEXT.ratio.undeclared : declaredRatio),
            ),
            h('p', { className: 'vibe-ui-im-hint' }, UI_TEXT.immersive.sizeHint),
            viewportW > 0 ? null : h('p', { className: 'vibe-ui-im-hint' }, UI_TEXT.immersive.sizeUnknown),
          ),
        ]
      } else if (tool === 'focus') {
        body = [
          focus === ''
            ? h('p', { key: 'im-focus-none', className: 'vibe-ui-im-hint', 'data-vibe-ui-im-hint': 'focus' }, UI_TEXT.immersive.focusNone)
            : h('div', { key: 'im-focus-on', className: 'vibe-ui-im-focus', 'data-vibe-ui-im-focus': focus },
              h('code', null, '#' + focus),
              h('button', {
                type: 'button',
                className: 'vibe-ui-mini',
                'data-vibe-ui-im-focus-exit': '',
                title: UI_TEXT.focus.backTitle,
                onClick: () => onExitFocus(),
              }, UI_TEXT.focus.back),
            ),
          h('p', { key: 'im-focus-hint', className: 'vibe-ui-im-hint' }, UI_TEXT.immersive.focusHint),
        ]
      } else if (tool === 'notes') {
        body = [h(UiNotesBody, { key: 'im-notes', notes: ui.notes, error: ui.notesError, stale: ui.notesStale })]
      }
      return h('aside', {
        className: 'vibe-ui-im-panel',
        'data-vibe-ui-im-panel': tool,
        'aria-label': UI_TEXT.immersive.panelTitle + '：' + title,
      },
      h('div', { className: 'vibe-ui-im-panel-head' },
        h('strong', null, title),
        h('button', {
          type: 'button',
          className: 'vibe-ui-im-panel-close',
          'data-vibe-ui-im-panel-close': '',
          title: UI_TEXT.immersive.panelClose,
          'aria-label': UI_TEXT.immersive.panelClose,
          onClick: () => onClose(),
        }, '✕'),
      ),
      h('div', { className: 'vibe-ui-im-panel-body' }, body),
      )
    }

    /**
     * 沉浸工作区底部状态条（R-98）：页面 / 视口 / 待处理 / 保存 / 演示 / 全屏 / 退出。
     *
     * 演示态顶部不浮任何条（提案 §4 口径 3）——「演示中 / 不联网 / 工具不可用 / 退出演示」全在这条里，
     * 所以演示态即使左侧工具条不画，用户也永远有出口。
     */
    function UiImmersiveStatus(props) {
      const source = uiIsObject(props) ? props : {}
      const ui = uiIsObject(source.ui) ? source.ui : null
      if (ui === null) return null
      const demo = uiAsString(source.runtime) === UI_RUNTIME_DEMO
      const counts = uiIsObject(ui.counts) ? ui.counts : { count: 0, open: 0 }
      const viewport = uiIsObject(source.viewport) ? source.viewport : null
      const viewportW = viewport === null ? 0 : Number(viewport.width) || 0
      const viewportH = viewport === null ? 0 : Number(viewport.height) || 0
      const title = uiAsString(ui.pageTitle) !== '' ? ui.pageTitle : '（未命名页面）'
      const onExit = typeof source.onExit === 'function' ? source.onExit : uiNoop
      const onToggleDemo = typeof source.onToggleDemo === 'function' ? source.onToggleDemo : uiNoop
      const onFullscreen = typeof source.onFullscreen === 'function' ? source.onFullscreen : uiNoop
      return h('div', {
        className: 'vibe-ui-im-status',
        'data-vibe-ui-im-status': '',
        'data-vibe-ui-runtime': demo ? UI_RUNTIME_DEMO : UI_RUNTIME_ANNOTATE,
      },
      h('div', { className: 'vibe-ui-im-status-left' },
        demo ? h('span', { className: 'vibe-ui-im-badge', 'data-vibe-ui-im-demo-badge': '' }, UI_TEXT.immersive.demoBadge) : null,
        h('span', { className: 'vibe-ui-im-status-title', 'data-vibe-ui-im-status-title': '' }, title),
        demo
          ? h('span', { className: 'vibe-ui-im-status-note', 'data-vibe-ui-im-demo-note': '' }, UI_TEXT.immersive.demoNote)
          : h('span', { className: 'vibe-ui-im-status-note', 'data-vibe-ui-im-note': '' }, UI_TEXT.immersive.annotateNote),
        demo ? h('span', { className: 'vibe-ui-im-status-blocked', 'data-vibe-ui-im-blocked': '' }, UI_TEXT.immersive.demoBlocked) : null,
      ),
      h('div', { className: 'vibe-ui-im-status-right' },
        // 场景栏（R-100）：沉浸态收在状态条里；演示态禁用。
        source.sceneBar ?? null,
        viewportW > 0 && viewportH > 0
          ? h('span', {
            className: 'vibe-ui-viewport',
            'data-vibe-ui-im-viewport': String(viewportW) + 'x' + String(viewportH),
            title: UI_TEXT.ratio.viewportTitle,
          }, String(viewportW) + ' × ' + String(viewportH))
          : null,
        demo
          ? null
          : h('span', { className: 'vibe-ui-im-count', 'data-vibe-ui-im-count': String(counts.open) },
            String(counts.open) + ' 条待处理'),
        demo
          ? null
          : h('button', {
            type: 'button',
            className: 'vibe-ui-mini',
            'data-vibe-ui-im-save': '',
            'data-vibe-ui-dirty': ui.dirty === true ? 'true' : 'false',
            disabled: ui.dirty !== true || ui.saving === true,
            title: (ui.dirty === true ? UI_TEXT.dirtyHint + ' · ' : '') + UI_TEXT.immersive.dirty,
            onClick: () => ui.save(),
          }, ui.saving === true ? '保存中…' : '保存'),
        demo
          ? h('button', {
            type: 'button',
            className: 'vibe-ui-mini vibe-ui-im-demo-toggle',
            'data-vibe-ui-im-demo-exit': '',
            title: UI_TEXT.immersive.demoExitTitle,
            onClick: () => onToggleDemo(),
          }, UI_TEXT.immersive.demoExit)
          : h('button', {
            type: 'button',
            className: 'vibe-ui-mini vibe-ui-im-demo-toggle',
            'data-vibe-ui-im-demo': '',
            title: UI_TEXT.immersive.demoTitle,
            onClick: () => onToggleDemo(),
          }, UI_TEXT.immersive.demo),
        h('button', {
          type: 'button',
          className: 'vibe-ui-mini',
          'data-vibe-ui-im-fullscreen': '',
          title: UI_TEXT.immersive.fullscreenTitle,
          onClick: (event) => onFullscreen(event),
        }, UI_TEXT.immersive.fullscreen),
        h('button', {
          type: 'button',
          className: 'vibe-ui-mini vibe-ui-im-exit',
          'data-vibe-ui-im-exit': '',
          title: UI_TEXT.immersive.exitTitle,
          onClick: () => onExit(),
        }, UI_TEXT.immersive.exit),
      ),
      )
    }

    /**
     * 右栏画布主体（页 / tab body；项目与页面由 props 里的会话上下文驱动）。
     *
     * DOM 只有一份，四态摆放（R-95）由根节点 `data-vibe-ui-layout`（s / t / s2 / p）+ `data-vibe-ui-tab` 交给 theme.js：
     *   stage
     *     ├── stage-preview → UiPreview（页面框按比例内接；点选 / 拖放 / 双击浮出 / 自由尺寸拖柄）
     *     └── stage-below
     *           ├── notices             （状态提示：旁注错误 / 页面结构问题 / 悬空 / 页面问题）
     *           ├── pane[tree]          （元素树 + 组件库一行 chip；P 态不放组件库）
     *           └── pane[annotations]   （选中卡 + 标注列表）
     *   vibe-ui-tabs                    （仅 P 态：页面 / 元素树 / 标注，切换上方内容）
     *   （交互态不额外挂任何画布内 chrome：退出在页态头 chip，退回归父级面包屑 —— v0.90.1）
     * @param {{ sessionId?: string, sessions?: any, fetchImpl?: Function, sendToSession?: Function }} props
     */
    function UiCanvas(props) {
      const source = props !== null && typeof props === 'object' ? props : {}
      const canvas = useUiCanvasCwd({
        sessionId: source.sessionId,
        sessions: source.sessions,
      })
      const ui = useUiPanel({
        projectPath: canvas.projectPath,
        fetchImpl: source.fetchImpl,
        sendToSession: source.sendToSession,
      })
      /** P 态底部 tab（页面 / 元素树 / 标注）；只在小栏竖页有意义，切页回「页面」。 */
      const [tab, setTab] = useState('page')
      /**
       * 交互预览（R-94 / R-97）：交互态只在内存，不落盘、不跨 tab；退出即回标注模式。
       * R-97 起交互态**只切预览里页面的点击语义**：页态头、四态摆放、页面框像素、面板全都不动
       * （进入本身只读，所以也不再拦未保存草稿；真正跳转时才由 `uiNavGuardOf` 的 DIRTY 挡住）。
       */
      const [interactive, setInteractive] = useState(false)
      /**
       * 沉浸工作区（R-98 / 提案 0097）：只活在内存，不落盘、不记忆；切页保持沉浸、回主页退出。
       * `runtime` = 双运行时（标注 / 演示）：演示态页面脚本真执行，但工具不可用。
       */
      const [immersive, setImmersive] = useState(false)
      const [runtime, setRuntime] = useState(UI_RUNTIME_ANNOTATE)
      /** 当前工具（左条高亮 + 右侧面板内容）：'select' = 不开面板。 */
      const [imTool, setImTool] = useState('select')
      /** 量测用隐藏帧报上来的固有外框（只对「没声明比例」的页面有意义；量不到为 null）。 */
      const [pageBox, setPageBox] = useState(null)
      /** 画布内宽（四态判据用；容器查询判不了「属性 + 宽度」的组合，所以这里量一次）。 */
      const [canvasWidth, setCanvasWidth] = useState(0)
      /** 页面框（UiPreview 按页面区 + 比例算出来）：只用于页态头的只读视口读数。 */
      const [frame, setFrame] = useState(null)
      /**
       * 聚焦（提案 0069 / R-73）：`focus` = 只渲染的 `data-vs-id`（空 = 整页），`focusZoom` = 比例档。
       * 只活在内存里，**故意不写进记忆**：切页 / 重开 GUI 就回整页，不记忆（用户拍板）。
       */
      const [focus, setFocus] = useState('')
      const [focusZoom, setFocusZoom] = useState('fit')
      /** 页面尺寸浮层（R-101）：展开态 / 草稿 / 本地校验都只活在当前画布；尺寸本身来自 item.size。 */
      const [sizeOpen, setSizeOpen] = useState(false)
      const [sizeDraft, setSizeDraft] = useState({ width: '', height: '' })
      const [sizeFormError, setSizeFormError] = useState('')
      /** 手动排版（R-96 / 提案 0095）：空串 = 自动；按页面 id 记内存，切页读回 / 重开 tab 清空。 */
      const [manualLayout, setManualLayout] = useState('')
      /** 「排版」菜单展开态：只活在内存，点外 / Esc / 选完都收起。 */
      const [layoutMenu, setLayoutMenu] = useState(false)
      /** P 态双击元素后的浮动标注框：`{ id, left, top }`（坐标相对预览舱）。 */
      const [quick, setQuick] = useState(null)
      /** 设计说明抽屉（R-99）：只读浮层；只活在内存，切页 / 回主页 / 进沉浸收起。 */
      const [notesOpen, setNotesOpen] = useState(false)
      const rootRef = useRef(null)
      const rows = ui.tree === null || ui.tree === undefined || !Array.isArray(ui.tree.rows) ? [] : ui.tree.rows
      const focusScope = useMemo(() => (focus === '' ? [] : uiSubtreeIdsOf(rows, focus)), [focus, rows])
      const counts = uiIsObject(ui.counts) ? ui.counts : { count: 0, open: 0 }
      const danglingCount = Array.isArray(ui.dangling) ? ui.dangling.length : 0
      /**
       * 场景（R-100 / 提案 0099）：`{ axes, overlay }` 只活在内存，按页面 id 记（切页 / 换项目清空）。
       * 场景声明从页面 HTML 解析（`ui.sceneInfo`，ViewModel 算一次），这里只做归一与切换动作。
       */
      const [scene, setScene] = useState(() => ({ axes: {}, overlay: '' }))
      const sceneInfo = uiIsObject(ui.sceneInfo)
        ? ui.sceneInfo
        : { axes: [], overlays: [], targets: {}, issues: [], hasScene: false }
      const sceneNow = useMemo(() => uiSceneNormalizeOf(scene, sceneInfo), [scene, sceneInfo])
      const sceneKey = uiSceneKeyOf(sceneNow)
      const sceneSummary = useMemo(() => uiSceneSummaryOf(sceneInfo, sceneNow), [sceneInfo, sceneNow])
      const sceneNowRef = useRef(sceneNow)
      sceneNowRef.current = sceneNow
      const sceneInfoRef = useRef(sceneInfo)
      sceneInfoRef.current = sceneInfo

      const exitFocus = useCallback(() => {
        setFocus('')
        setFocusZoom('fit')
      }, [])

      const notify = typeof ui.notify === 'function' ? ui.notify : uiNoop

      /**
       * 应用一个场景（只写内存 + 退出聚焦 / 收起浮动框）：归一后存记忆；覆盖层开关也走这里。
       * 场景切换不重载 iframe、不写任何文件（INV-5）。
       */
      const applyScene = useCallback((next) => {
        const normalized = uiSceneNormalizeOf(next, sceneInfoRef.current)
        uiSetSceneMemory(ui.pageId, normalized)
        setScene(normalized)
        exitFocus()
        setQuick(null)
      }, [exitFocus, ui.pageId])

      /** 切某个轴的值（其它轴保持）。 */
      const pickSceneAxis = useCallback((axis, value) => {
        const axisId = uiAsString(axis)
        if (axisId === '') return
        const current = sceneNowRef.current
        applyScene({ axes: { ...current.axes, [axisId]: uiAsString(value) }, overlay: current.overlay })
      }, [applyScene])

      /** 打开 / 关闭覆盖层（空串 = 回屏幕）；覆盖层不换页、不写历史。 */
      const pickSceneOverlay = useCallback((id) => {
        const current = sceneNowRef.current
        applyScene({ axes: current.axes, overlay: uiAsString(id) })
      }, [applyScene])

      /** 原生 <dialog> 自己关了（Esc / 点遮罩）：只同步状态，且只认「关的就是当前这一层」。 */
      const closeSceneOverlay = useCallback((id) => {
        const current = sceneNowRef.current
        const target = uiAsString(id)
        if (target !== '' && current.overlay !== target) return
        applyScene({ axes: current.axes, overlay: '' })
      }, [applyScene])

      /** 标注面板「所在场景」：切到目标所在场景并选中它（只改运行时 DOM）。 */
      const activateSceneFor = useCallback((vsId) => {
        const target = uiAsString(vsId)
        const next = uiSceneForTargetOf(sceneInfoRef.current, target)
        if (next !== null) applyScene(next)
        ui.selectElement(target)
      }, [applyScene, ui.selectElement])
      /**
       * 进入交互（R-97 / 提案 0096）：**不再拦未保存草稿**——进入本身只读、也不改布局，
       * 拦在这里只会让「面板就在眼前却先进不去」；真正跳转时仍由 `uiNavGuardOf` 的 DIRTY 挡住。
       */
      const enterInteractive = useCallback(() => {
        // 只清「预览的渲染范围 / 浮层」，**不动选中**：面板还在、还能继续标注，选中的上下文不该丢。
        exitFocus()
        setQuick(null)
        setLayoutMenu(false)
        setNotesOpen(false)
        setSizeOpen(false)
        setSizeFormError('')
        setInteractive(true)
      }, [exitFocus])
      const exitInteractive = useCallback(() => {
        setInteractive(false)
      }, [])
      /**
       * 进沉浸（R-98）：页面铺满整块画布，工具条 / 滑出面板 / 状态条全部浮在上面（不占 iframe 像素）。
       * 交互预览与浮层都收起：沉浸的「真交互」由演示运行时负责，不留两套点击语义。
       */
      const enterImmersive = useCallback(() => {
        setInteractive(false)
        setQuick(null)
        setLayoutMenu(false)
        setNotesOpen(false)
        setSizeOpen(false)
        setSizeFormError('')
        setRuntime(UI_RUNTIME_ANNOTATE)
        setImTool('select')
        setImmersive(true)
      }, [])
      /** 退沉浸：回四态摆放的编辑面，演示运行时一并退出（下次进来从标注态开始）。 */
      const exitImmersive = useCallback(() => {
        setImmersive(false)
        setRuntime(UI_RUNTIME_ANNOTATE)
        setImTool('select')
      }, [])
      /**
       * 切运行时（R-98）：切换即重载 iframe——演示里滚动 / 输入状态不保留（首版进契约之外的取舍）。
       * 进演示时收面板：那一态父页面读不到页面 DOM，工具本来就没有对象。
       */
      const toggleDemo = useCallback(() => {
        setRuntime((current) => (current === UI_RUNTIME_DEMO ? UI_RUNTIME_ANNOTATE : UI_RUNTIME_DEMO))
        setImTool('select')
      }, [])
      /** 点工具：同一颗再点一次就收起（不占像素）；「选择」永远是「收起面板」。 */
      const pickImTool = useCallback((id) => {
        const next = uiAsString(id)
        const known = UI_IMMERSIVE_TOOLS.some((entry) => entry.id === next)
        if (!known) return
        setImTool((current) => (current === next || next === 'select' ? 'select' : next))
      }, [])
      /** 宿主全屏（探测式）：拿不到 sidebarRight 的 commandTarget / toggleFullscreen 就只做 tab 内沉浸。 */
      const onToggleHostFullscreen = useCallback((event) => {
        const toggle = typeof source.onToggleHostFullscreen === 'function' ? source.onToggleHostFullscreen : null
        const element = event?.currentTarget ?? event?.target ?? null
        let done = false
        if (toggle !== null) {
          try {
            done = toggle(element) === true
          } catch {
            done = false
          }
        }
        if (done !== true) notify('ok', UI_TEXT.immersive.fullscreenUnavailable)
      }, [source.onToggleHostFullscreen, notify])
      const enterFocus = useCallback((id) => {
        const target = uiAsString(id)
        // `body` 合成 id 不能聚焦：整页就是它，聚焦它等于没聚焦（按钮也置灰，这里兜一次）。
        if (target === '' || target === 'body') return
        setFocus(target)
      }, [])

      const setFocusMode = useCallback((mode) => {
        setFocusZoom(mode === 'actual' ? 'actual' : 'fit')
      }, [])

      // 右栏宽度：拖栏 / 浮窗 / 全屏都会改它，跟随重算四态。
      useEffect(() => {
        const node = rootRef.current
        if (node === null || node === undefined) return undefined
        const measure = () => {
          const width = Math.max(0, Math.round((Number(node.clientWidth) || 0) - UI_CANVAS_PADDING_X))
          setCanvasWidth((current) => (current === width ? current : width))
        }
        measure()
        if (typeof ResizeObserver !== 'function') return undefined
        let observer = null
        try {
          observer = new ResizeObserver(measure)
          observer.observe(node)
        } catch {
          return undefined
        }
        return () => {
          try {
            observer.disconnect()
          } catch {
            /* 清理失败不影响画布 */
          }
        }
      }, [])

      /**
       * 页面比例（R-95）：声明优先（`<html data-vs-ratio>`），没声明才用量测外框（旧口径，兼容老页面）。
       * 判定顺序与文案都在 constants / model 里，这里只组合。
       */
      const declared = useMemo(() => uiPageRatioOf(ui.html), [ui.html])
      const measuredRatio = pageBox !== null && Number(pageBox.width) > 0 && Number(pageBox.height) > 0
        ? Number(pageBox.width) / Number(pageBox.height)
        : 0
      const ratio = declared.ratio > 0 ? declared.ratio : measuredRatio
      // 形状：声明页按 r < 0.6 判；未声明页沿用旧判据（固有宽 ≤ 720 且 高/宽 ≥ 1.25），老页面零回归。
      const shape = declared.ratio > 0
        ? uiShapeOf(declared.ratio)
        : (uiAspectOf(pageBox) === 'portrait' ? 'tall' : 'wide')
      const layoutAuto = uiCanvasLayoutOfFour({ shape, containerWidth: canvasWidth })
      // 手动排版只对自适应页生效：声明了比例的页，形状是设计意图（页面改成声明后立即回自动，内存值留着不删）。
      const layoutManualAllowed = declared.declared !== true
      const layoutManualNow = layoutManualAllowed ? uiManualLayoutValueOf(manualLayout) : ''
      const uiLayout = layoutManualNow === '' ? layoutAuto : layoutManualNow
      /** 双击浮出标注框只在 P 态（R-96）：另一个开关是悬停提示，同一口径。 */
      const quickAnnotate = uiQuickAnnotateOf(uiLayout)

      // 手动排版按页面 id 记忆；尺寸浮层是逐页的，切页就收起（不把上一页的草稿带过去）。
      useEffect(() => {
        setManualLayout(uiManualLayoutOf(ui.pageId))
        setSizeOpen(false)
        setSizeFormError('')
      }, [ui.pageId])

      const closeSize = useCallback(() => {
        setSizeOpen(false)
        setSizeFormError('')
      }, [])

      /** 打开 / 收起尺寸浮层：打开时用已存尺寸，没有就用当前 frame 的像素做草稿。 */
      const toggleSize = useCallback(() => {
        if (sizeOpen) {
          closeSize()
          return
        }
        const saved = uiIsObject(ui.size) ? ui.size : null
        const base = saved !== null ? saved : (frame !== null ? { width: frame.width, height: frame.height } : null)
        setSizeDraft({ width: base !== null ? String(base.width) : '', height: base !== null ? String(base.height) : '' })
        setSizeFormError('')
        setSizeOpen(true)
      }, [closeSize, frame, sizeOpen, ui.size])

      const draftSize = useCallback((patch) => {
        setSizeFormError('')
        setSizeDraft((current) => ({ ...current, ...patch }))
      }, [])

      /** 应用尺寸：声明页只认高（宽按比例算），自适应页宽高都校验；落盘走 panel.saveSize。 */
      const applySize = useCallback(() => {
        const widthValue = Number(sizeDraft.width)
        const heightValue = Number(sizeDraft.height)
        const declaredRatio = declared.ratio > 0 ? declared.ratio : 0
        let next = null
        if (declaredRatio > 0) {
          const minHeight = Math.max(UI_LAYOUT.freeMinHeight, Math.ceil(UI_LAYOUT.freeMinWidth / declaredRatio))
          const maxHeight = Math.min(UI_LAYOUT.freeMaxHeight, Math.floor(UI_LAYOUT.freeMaxWidth / declaredRatio))
          if (!Number.isInteger(heightValue) || heightValue < minHeight || heightValue > maxHeight) {
            setSizeFormError(UI_TEXT.size.invalidDeclared)
            return
          }
          next = uiSizeViewportOf({ size: { width: Math.round(heightValue * declaredRatio), height: heightValue }, ratio: declaredRatio })
          if (next === null) {
            setSizeFormError(UI_TEXT.size.invalidDeclared)
            return
          }
        } else {
          if (!Number.isInteger(widthValue) || !Number.isInteger(heightValue)) {
            setSizeFormError(UI_TEXT.size.invalidNumber)
            return
          }
          const clamped = uiClampViewportSize({ width: widthValue, height: heightValue })
          if (clamped === null || clamped.width !== widthValue) {
            setSizeFormError(UI_TEXT.size.invalidWidth)
            return
          }
          if (clamped.height !== heightValue) {
            setSizeFormError(UI_TEXT.size.invalidHeight)
            return
          }
          next = clamped
        }
        const save = typeof ui.saveSize === 'function' ? ui.saveSize : null
        if (save === null) return
        setSizeFormError('')
        Promise.resolve(save(next)).then((ok) => {
          if (ok === true) closeSize()
          else setSizeFormError(UI_TEXT.size.saveFailed)
        })
      }, [closeSize, declared.ratio, sizeDraft.height, sizeDraft.width, ui.saveSize])

      const resetSize = useCallback(() => {
        const save = typeof ui.saveSize === 'function' ? ui.saveSize : null
        if (save === null) return
        Promise.resolve(save(null)).then((ok) => {
          if (ok === true) closeSize()
          else setSizeFormError(UI_TEXT.size.saveFailed)
        })
      }, [closeSize, ui.saveSize])
      /** 选一项手动排版：空串 = 回自动；只写内存，选完收菜单。 */
      const pickLayout = useCallback((layout) => {
        const next = uiManualLayoutValueOf(layout)
        uiSetManualLayout(ui.pageId, next)
        setManualLayout(next)
        setLayoutMenu(false)
      }, [ui.pageId])

      // Esc：**先退交互预览，再收「排版」菜单，再收浮动标注框，最后退聚焦**（优先级写死，免得一次按键连退两层）。
      // v0.91.0（R-98）把沉浸插在最前：演示 → 工具面板 → 沉浸 → 交互 → 排版菜单 → 浮动标注框 → 聚焦。
      useEffect(() => {
        if (interactive !== true && sizeOpen !== true && layoutMenu !== true && notesOpen !== true && quick === null
          && focus === '' && immersive !== true && sceneNow.overlay === '') return undefined
        if (typeof document === 'undefined' || document === null) return undefined
        const onKeyDown = (event) => {
          if (event?.key !== 'Escape') return
          // 分层顺序只写在 uiEscapeLayerOf 一处（纯函数，探针直接测）。
          const layer = uiEscapeLayerOf({
            immersive,
            runtime,
            tool: imTool,
            interactive,
            overlay: sceneNow.overlay,
            size: sizeOpen,
            layoutMenu,
            notes: notesOpen,
            quick: quick !== null,
            focus,
          })
          if (layer === 'demo') {
            toggleDemo()
            return
          }
          // 覆盖层（R-100）：先关最上面那一层，再轮到工具 / 沉浸 / 交互。
          if (layer === 'overlay') {
            closeSceneOverlay(sceneNow.overlay)
            return
          }
          if (layer === 'tool') {
            setImTool('select')
            return
          }
          if (layer === 'immersive') {
            exitImmersive()
            return
          }
          if (layer === 'interactive') {
            exitInteractive()
            return
          }
          if (layer === 'size') {
            closeSize()
            return
          }
          if (layer === 'layoutMenu') {
            setLayoutMenu(false)
            return
          }
          if (layer === 'notes') {
            setNotesOpen(false)
            return
          }
          if (layer === 'quick') {
            setQuick(null)
            return
          }
          if (layer === 'focus') exitFocus()
        }
        document.addEventListener('keydown', onKeyDown)
        return () => {
          document.removeEventListener('keydown', onKeyDown)
        }
      }, [interactive, sizeOpen, closeSize, layoutMenu, notesOpen, quick, focus, exitFocus, exitInteractive, immersive, runtime, imTool, exitImmersive, toggleDemo,
        sceneNow.overlay, closeSceneOverlay])

      // 尺寸浮层：点别处就收（浮层与 chip 自己的点击不算）。目标元素没有 closest 的环境（老宿主 / 探针）不装监听。
      useEffect(() => {
        if (sizeOpen !== true || typeof document === 'undefined' || document === null) return undefined
        const onPointerDown = (event) => {
          const target = event?.target
          if (target !== null && target !== undefined && typeof target.closest === 'function'
            && (target.closest('[data-vibe-ui-size-pop]') !== null || target.closest('[data-vibe-ui-size-chip]') !== null)) return
          closeSize()
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true)
        }
      }, [sizeOpen, closeSize])

      // 「排版」菜单：点别处就收（菜单与 chip 自己的点击不算）。目标元素没有 closest 的环境（老宿主 / 探针）不装监听。
      useEffect(() => {
        if (layoutMenu !== true || typeof document === 'undefined' || document === null) return undefined
        const onPointerDown = (event) => {
          const target = event?.target
          if (target !== null && target !== undefined && typeof target.closest === 'function'
            && (target.closest('[data-vibe-ui-layout-menu]') !== null || target.closest('[data-vibe-ui-layout-chip]') !== null)) return
          setLayoutMenu(false)
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true)
        }
      }, [layoutMenu])

      // 交互态不属于某一个页面：换项目 / 回主页就退出。
      const projectPathRef = useRef(ui.projectPath)
      useEffect(() => {
        if (projectPathRef.current === ui.projectPath) return
        projectPathRef.current = ui.projectPath
        setInteractive(false)
        setImmersive(false)
        setNotesOpen(false)
        setSizeOpen(false)
        setSizeFormError('')
        setRuntime(UI_RUNTIME_ANNOTATE)
        // 场景是逐页的：换项目连记忆一起清（R-100）。
        uiClearSceneMemory('')
      }, [ui.projectPath])
      useEffect(() => {
        if (ui.pageId !== '') return
        setInteractive(false)
        setSizeOpen(false)
        setSizeFormError('')
        // 回主页 = 没有页面可沉浸：沉浸与演示都退掉（否则再进页面会落在演示态）。
        setImmersive(false)
        setRuntime(UI_RUNTIME_ANNOTATE)
      }, [ui.pageId])

      // 聚焦的自动退出（提案 0069 §2 目标 5）：选中别的元素 / 切页 / 重新载入，静默退出。
      useEffect(() => {
        const next = uiFocusAfterSelect({ focus, focusScope, selection: ui.selection })
        if (next === focus) return
        setFocus(next)
        setFocusZoom('fit')
      }, [focus, focusScope, ui.selection])

      // 场景记忆（R-100）：切页读回（离开这一页就清掉，等于下次默认）；重开 tab / 换项目同样清空。
      useEffect(() => {
        setScene(uiSceneMemoryOf(ui.pageId))
        return () => uiClearSceneMemory(ui.pageId)
      }, [ui.pageId])

      // 场景切换后：选中若被隐藏（变体不匹配 / 覆盖层未打开）就清空；仍可见则保留（提案 §6.2）。
      useEffect(() => {
        if (ui.selection === '') return
        if (uiSceneVisibleOf(sceneInfo, ui.selection, sceneNow)) return
        ui.selectElement('')
      }, [sceneInfo, sceneKey, ui.selection, ui.selectElement])

      // 切页：回整页、收浮动框与排版菜单、tab 回「页面」（P 态不记得上次看的是哪个 tab）。
      // 沉浸态切页保留沉浸（换一页继续看），但运行时回标注：演示是逐页的，脚本状态不该跨页带走。
      useEffect(() => {
        exitFocus()
        setQuick(null)
        setLayoutMenu(false)
        setNotesOpen(false)
        setTab('page')
        setRuntime(UI_RUNTIME_ANNOTATE)
        setImTool('select')
      }, [ui.pageId, exitFocus])

      // 摆放切出 P（含手动换成别的 / 栏宽变化）：浮动标注框没有落点了，直接收起（R-96）。
      useEffect(() => {
        if (uiQuickAnnotateOf(uiLayout) === true) return
        setQuick(null)
      }, [uiLayout])

      // 页面 HTML 变了（重新载入 / AI 改页后应用新版本）：元素坐标可能全变，直接回整页。
      const htmlRef = useRef('')
      useEffect(() => {
        const html = uiAsString(ui.html)
        const first = htmlRef.current === ''
        htmlRef.current = html
        if (first || html === '') return
        exitFocus()
        setQuick(null)
      }, [ui.html, exitFocus])

      const onFocusLost = useCallback(() => {
        exitFocus()
        notify('ok', UI_TEXT.focus.lost)
      }, [exitFocus, notify])

      const onMeasure = useCallback((value) => {
        const box = uiIsObject(value) ? value : null
        setPageBox((current) => {
          if (box === null) return current === null ? current : null
          if (current !== null && current.width === box.width && current.height === box.height
            && current.renderHeight === box.renderHeight) return current
          return box
        })
      }, [])

      const onFrame = useCallback((value) => {
        const next = uiIsObject(value) ? value : null
        setFrame((current) => {
          if (next === null) return current === null ? current : null
          if (current !== null && current.width === next.width && current.height === next.height
            && current.scale === next.scale) return current
          return next
        })
      }, [])

      const selectElement = useCallback((id) => {
        const target = uiAsString(id)
        ui.selectElement(target)
      }, [ui])

      /**
       * 双击页面元素：选中它并就地浮出标注输入框（**只在 P 态**；R-96 / 提案 0095）。
       * 其它摆放不浮出：标注面板常驻，浮层只会盖住画面（预览那边也拦了一层，见 `quickAnnotate` 开关）。
       */
      const onQuickAnnotate = useCallback((id, place) => {
        const target = uiAsString(id)
        if (target === '' || uiQuickAnnotateOf(uiLayout) !== true) return
        ui.selectElement(target)
        const spot = uiIsObject(place) ? place : {}
        setQuick({
          id: target,
          left: Math.max(0, Math.round(Number(spot.left) || 0)),
          top: Math.max(0, Math.round(Number(spot.top) || 0)),
        })
      }, [ui, uiLayout])

      /**
       * 给 View 用的 ui 面（R-100）：在 ViewModel 返回值上补当前场景、场景声明与三个动作。
       * 场景是「内容控制」，与四态摆放 / 沉浸 / 交互 / 演示并列但不互斥（不做第四种视图）。
       */
      const uiView = useMemo(() => ({
        ...ui,
        sceneInfo,
        scene: sceneNow,
        sceneKey,
        sceneSummary,
        openOverlay: pickSceneOverlay,
        closeOverlay: closeSceneOverlay,
        activateSceneFor,
      }), [ui, sceneInfo, sceneNow, sceneKey, sceneSummary, pickSceneOverlay, closeSceneOverlay, activateSceneFor])
      const sceneBar = h(UiSceneBar, {
        info: sceneInfo,
        scene: sceneNow,
        onPickAxis: pickSceneAxis,
        onPickOverlay: pickSceneOverlay,
      })
      const sceneBarImmersive = h(UiSceneBar, {
        info: sceneInfo,
        scene: sceneNow,
        compact: true,
        disabled: runtime === UI_RUNTIME_DEMO,
        onPickAxis: pickSceneAxis,
        onPickOverlay: pickSceneOverlay,
      })

      // 三个视图（R-98 加第三个）：home = 项目主页；page = 四态编辑面；immersive = 沉浸工作区。
      const view = ui.pageId === '' ? 'home' : immersive === true ? 'immersive' : 'page'
      return h('div', {
        className: 'vibe-ui-canvas',
        'data-vibe-ui-canvas': '',
        'data-vibe-ui-view': view,
        // 双运行时（R-98）：demo 只可能出现在沉浸态；四态编辑面恒为 annotate。
        'data-vibe-ui-runtime': view === 'immersive' ? runtime : UI_RUNTIME_ANNOTATE,
        'data-vibe-ui-im-tool': view === 'immersive' ? imTool : 'select',
        'data-vibe-ui-layout': uiLayout,
        // 手动排版（R-96）：auto = 没手动指定；其余是用户选的态（探针与样式都有出口）。
        'data-vibe-ui-layout-manual': layoutManualNow === '' ? 'auto' : layoutManualNow,
        // 双击浮出标注只在 P 态（R-96）：预览根上同值，这里给探针一个画布级的出口。
        'data-vibe-ui-quick-annotate': quickAnnotate ? 'true' : 'false',
        'data-vibe-ui-aspect': shape,
        'data-vibe-ui-tab': tab,
        'data-vibe-ui-ratio': declared.declared ? uiAsString(declared.raw) : 'auto',
        'data-vibe-ui-focus': focus,
        'data-vibe-ui-focus-zoom': focusZoom,
        'data-dirty': ui.dirty === true ? 'true' : 'false',
        'data-vibe-ui-interactive': interactive === true ? 'true' : 'false',
        'data-vibe-ui-notes': notesOpen ? 'true' : 'false',
        // 当前场景（R-100）：探针 / 样式都有出口；场景栏是否出现看页面声明，不看这里。
        'data-vibe-ui-scene': sceneKey,
        'data-vibe-ui-scene-overlay': sceneNow.overlay,
        ref: rootRef,
      },
      // 主页（R-76）：项目头 + 全部页面 + 删除；瞬时提示挂同一个浮层，不占文档流。
      view === 'home'
        ? h('div', { className: 'vibe-ui-home-wrap', 'data-vibe-ui-home-wrap': '' },
          h(UiCanvasToast, { message: ui.message, onDismiss: ui.clearMessage }),
          h(UiHome, {
            ui,
            projectPath: canvas.projectPath,
            projectName: canvas.projectName,
          }),
        )
        : view === 'page'
          ? h(UiPageHead, {
            ui: uiView,
            sceneBar,
            interactive,
            onEnterInteractive: enterInteractive,
            onExitInteractive: exitInteractive,
            onEnterImmersive: enterImmersive,
            notesOpen,
            onToggleNotes: () => setNotesOpen((open) => open !== true),
          ratio: declared,
          size: ui.size,
          viewport: frame,
          sizeOpen,
          sizeDraft,
          sizeFormError,
          sizeSaving: ui.sizeSaving === true,
          sizeError: ui.sizeError,
          onToggleSize: toggleSize,
          onSizeDraft: draftSize,
          onApplySize: applySize,
          onResetSize: resetSize,
          onCloseSize: closeSize,
          // 手动排版（R-96）：只对自适应页开入口；菜单与选中都在画布这一层收口。
          layoutAllowed: layoutManualAllowed,
          layout: uiLayout,
          layoutManual: layoutManualNow,
          layoutAuto,
          layoutMenu,
            onToggleLayout: () => setLayoutMenu((open) => open !== true),
            onPickLayout: pickLayout,
          })
          : null,
      // 交互态不改布局（R-97）：横幅照画。
      view === 'page' ? h(UiCanvasBanners, { ui }) : null,
      view === 'page'
        ? h('div', { className: 'vibe-ui-stage', 'data-vibe-ui-stage': '' },
          h('div', { className: 'vibe-ui-stage-preview', 'data-vibe-ui-preview-col': '' },
            // 瞬时提示浮层挂**在预览舱里**：顶部一行是顶栏按钮，浮层不能盖住它们。
            h(UiCanvasToast, { message: ui.message, onDismiss: ui.clearMessage }),
            h(UiPreview, {
              html: ui.html,
              selection: ui.selection,
              items: ui.items,
              ratio,
              declaredRatio: declared.ratio,
              size: ui.size,
              interactive,
              scene: sceneNow,
              sceneKey,
              sceneInfo,
              onOpenOverlay: pickSceneOverlay,
              onCloseOverlay: closeSceneOverlay,
              navTitles: ui.pageTitles,
              onNavigate: ui.navigateTo,
              onMeasure,
              onFrame,
              onSelect: selectElement,
              onTree: ui.onTreeBuilt,
              onInsert: ui.insertComponent,
              onQuickAnnotate,
              quickAnnotate,
              hoverEnabled: uiQuickAnnotateOf(uiLayout) && interactive !== true,
              focus: interactive === true ? '' : focus,
              focusZoom,
              onExitFocus: exitFocus,
              onFocusZoom: setFocusMode,
              onFocusLost,
            }),
            // P 态双击元素后的浮动标注框：钉在点中的位置附近（坐标相对预览舱）；其它摆放一律不挂（R-96）。
            quick === null || interactive === true || quickAnnotate !== true
              ? null
              : h('div', {
                className: 'vibe-ui-quick',
                'data-vibe-ui-quick': quick.id,
                style: { left: String(quick.left) + 'px', top: String(quick.top) + 'px' },
              },
              h('button', {
                type: 'button',
                className: 'vibe-ui-quick-close',
                'data-vibe-ui-quick-close': '',
                title: '收起标注框',
                onClick: () => setQuick(null),
              }, '✕'),
              h(UiSelectionEditor, { ui: uiView, focus: '', onFocus: enterFocus, onExitFocus: exitFocus }),
              ),
          ),
          // 下方面板在交互态**照画**（R-97）：元素树 / 标注 / 保存 / 发送都还能用。
          h('div', {
            className: 'vibe-ui-stage-below',
            'data-vibe-ui-below': '',
            // 浮层锚在光标上（R-78）：这一区滚动后锚点就旧了，收起它比让它飘在别的行旁边更诚实。
            onScrollCapture: () => {
              if (uiIsObject(ui.mention) && typeof ui.mentionClose === 'function') ui.mentionClose()
            },
          },
            // 状态提示住在面板里（不是 stage 之前）：提示条数变化不再改预览舱高度（R-69 / 提案 0065）。
            h(UiCanvasNotices, { ui }),
            h('div', { className: 'vibe-ui-pane', 'data-vibe-ui-pane': 'tree' },
              h('div', { className: 'vibe-ui-pane-head' },
                h('strong', null, UI_TEXT.tabs.tree),
                h('span', null, String(rows.length) + ' 个元素'),
                // 双击是快捷方式，但没人会猜：树头写一句（只在没聚焦时留）。
                focus === '' ? h('span', { className: 'vibe-ui-focus-hint', 'data-vibe-ui-focus-hint': '' }, UI_TEXT.focus.treeHint) : null,
              ),
              h(UiTree, {
                rows,
                selection: ui.selection,
                focusScope,
                // 树此刻是否真的可见：P 态看 tab；其它态树常驻。
                visible: uiLayout === 'p' ? tab === 'tree' : true,
                navTitles: ui.pageTitles,
                onSelect: ui.selectElement,
                onFocus: enterFocus,
                onMissingId: () => ui.selectElement(''),
                onInsert: ui.insertComponent,
              }),
              // 组件库压成一行 chip（P 态先不放：组件库整体还没定怎么做方便操作）。
              uiLayout === 'p' ? null : h(UiPalette, { onInsert: ui.insertComponent, selection: ui.selection }),
            ),
          h('div', { className: 'vibe-ui-pane', 'data-vibe-ui-pane': 'annotations' },
            h('div', { className: 'vibe-ui-pane-head' },
              h('strong', null, UI_TEXT.tabs.annotations),
              h('span', null, String(counts.count) + ' 条'),
            ),
            ui.selection === '' ? null : h(UiSelectionEditor, { ui: uiView, focus, onFocus: enterFocus, onExitFocus: exitFocus }),
            h(UiAnnotationList, { ui: uiView }),
          ),
          ),
        )
        : null,
      // 设计说明抽屉（R-99）：页态只读浮层，不占预览几何；沉浸态走左侧「说明」工具。
      view === 'page' && notesOpen === true
        ? h(UiNotesPanel, {
          notes: ui.notes,
          error: ui.notesError,
          stale: ui.notesStale,
          onClose: () => setNotesOpen(false),
        })
        : null,
      // P 态底部三 tab（页面 / 元素树 / 标注）；CSS 只在 data-vibe-ui-layout='p' 显示。交互态照画（R-97）。
      view === 'page'
        ? h(UiCanvasTabs, {
          tab,
          counts,
          warn: danglingCount > 0,
          onSelect: (next) => {
            setTab(next === 'tree' || next === 'annotations' ? next : 'page')
            setQuick(null)
          },
        })
        : null,
      // 沉浸工作区（R-98 / 提案 0097）：页面 iframe 铺满整块画布，chrome 全部浮在上面。
      // 演示态只留底部状态条（顶部零浮层）：工具条 / 面板都不画，出口在状态条里。
      view === 'immersive'
        ? h('div', { className: 'vibe-ui-im-shell', 'data-vibe-ui-im': '' },
          h(UiCanvasToast, { message: ui.message, onDismiss: ui.clearMessage }),
          h('div', { className: 'vibe-ui-stage-preview vibe-ui-im-screen', 'data-vibe-ui-im-screen': '' },
            h(UiPreview, {
              html: ui.html,
              // 演示态点选 / 高亮都不做：父页面读不到页面 DOM，传空串让装饰层也早退。
              selection: runtime === UI_RUNTIME_DEMO ? '' : ui.selection,
              scene: sceneNow,
              sceneKey,
              sceneInfo,
              onOpenOverlay: pickSceneOverlay,
              onCloseOverlay: closeSceneOverlay,
              items: ui.items,
              ratio,
              declaredRatio: declared.ratio,
              size: null,
              immersive: true,
              runtime,
              interactive: false,
              navTitles: ui.pageTitles,
              onNavigate: ui.navigateTo,
              onMeasure,
              onFrame,
              onSelect: selectElement,
              onTree: ui.onTreeBuilt,
              onInsert: ui.insertComponent,
              focus: runtime === UI_RUNTIME_DEMO ? '' : focus,
              focusZoom,
              onExitFocus: exitFocus,
              onFocusZoom: setFocusMode,
              onFocusLost,
            }),
          ),
          runtime === UI_RUNTIME_DEMO
            ? null
            : h(UiImmersiveRail, {
              tool: imTool,
              onPick: pickImTool,
              onExit: exitImmersive,
              onFullscreen: onToggleHostFullscreen,
            }),
          runtime === UI_RUNTIME_DEMO
            ? null
            : h(UiImmersivePanel, {
              ui: uiView,
              tool: imTool,
              rows,
              focusScope,
              focus,
              viewport: frame,
              ratio: declared,
              onClose: () => setImTool('select'),
              onFocus: enterFocus,
              onExitFocus: exitFocus,
            }),
          h(UiImmersiveStatus, {
            ui,
            runtime,
            viewport: frame,
            sceneBar: sceneBarImmersive,
            onExit: exitImmersive,
            onToggleDemo: toggleDemo,
            onFullscreen: onToggleHostFullscreen,
          }),
        )
        : null,
      // 检索浮层（R-78）：挂画布根，绝对定位贴住触发符号；没有检索态时组件返回 null。交互态照旧（R-97）。
      h(UiMentionLayer, { ui }),
      )
    }

    // ==== src/client/capabilities/sketches/seats.js ====
    /**
     * dsh-vibe-studio — sketches 能力：右栏座位装配（client，R-60 / 提案 0056）
     *
     * v0.44.0 之前这里是「注册一页 + 一个 client 能力描述符」，页面挂在中栏 `main` 面板；
     * v0.45.0（R-60）起改成**右栏 tab**（与当前会话同屏），两步走（宿主既有口径）：
     *
     *   1. `ctx.sidebarRightTabs.register({ id, kind, guide })` —— 声明 tab 类型 + 空右栏引导页里的入口卡；
     *   2. `ctx.slots.inject('sidebar.right.pane.tab', …register({ key: id }))` —— 注册 body（keyed/session，risk=none）。
     *
     * 另外在会话头部动作条（`conversation.session.header.actions`，list/session）加一个一键入口。
     * v0.47.0（R-62）起不再透传 `sidebarRight.float/dock`：画布按页面比例自适应摆放后，顶栏的
     * 「浮窗 / 回右栏」按钮已去掉；宿主自己「把 tab 拖出右栏」的能力不受影响。
     * 三个宿主服务（`sidebarRight` / `sidebarRightTabs` / `sessions`）都走 `ctx.inject`：
     * 缺任何一个都只记 warn、不注册——绝不 crash boot（INV-3），也绝不半注册（没有 body 的 tab 类型会开空白页）。
     *
     * 能力之间零 import：v0.60.0（R-76 / 提案 0072）起**不再需要项目读面**——项目 = 当前会话的实际工作目录（R-85），
     * 座位只接宿主的 `sidebarRight` / `sidebarRightTabs` / `sessions` 三个服务（与 `/projects` 彻底解耦）。
     */

    /** 宿主服务句柄（画布 body / 头部按钮共用；缺服务时全是 undefined，视图侧照常降级）。 */
    const uiCanvasSeats = {
      sidebarRight: undefined,
      sessions: undefined,
      registered: false,
    }

    /**
     * 把一段文本投递到指定会话（中栏）——画布「发送给会话」的唯一出口（R-72 / 提案 0068）。
     *
     * 走宿主 client 的会话作用域服务（composer 用的同一条路）：`sessions.scope(id).get('conversation').send(text)`，
     * 投递模式由 `IConversation.send` 固定为 queue（AI 正在跑时排队，不打断当前回合）。
     * 任何缺失 / 异常都收敛成 rejected promise，由 ViewModel 弹 toast——画布其余功能不受影响（INV-3）。
     *
     * @param {any} sessions `ctx.sessions`（座位注入；缺服务为 undefined）
     * @param {string} sessionId 当前右栏 tab 所属会话
     * @param {string} text 已组装好的消息文本
     * @returns {Promise<void>}
     */
    function uiCanvasSendToSession(sessions, sessionId, text) {
      return Promise.resolve().then(() => {
        const id = asString(sessionId)
        const content = asString(text)
        if (id === '') throw new Error('没有可发送的会话（右栏画布没有绑定会话）。')
        if (content === '') throw new Error('没有可发送的内容。')
        if (sessions === null || sessions === undefined || typeof sessions.scope !== 'function') {
          throw new Error('宿主没有提供会话服务（sessions）。')
        }
        let scope
        try {
          scope = sessions.scope(id)
        } catch {
          scope = undefined
        }
        if (scope === null || scope === undefined || typeof scope.get !== 'function') {
          throw new Error('找不到当前会话（可能已关闭）。')
        }
        let conversation
        try {
          conversation = scope.get('conversation')
        } catch {
          conversation = undefined
        }
        if (conversation === null || conversation === undefined || typeof conversation.send !== 'function') {
          throw new Error('宿主没有提供会话发送服务（conversation）。')
        }
        return conversation.send(content)
      })
    }

    /**
     * 宿主全屏动作（R-98 / 提案 0097 §4 口径 4）：与右栏自己的全屏按钮**同一调用**。
     *
     * `commandTarget` / `toggleFullscreen` 不在公开的座位面上（宿主内部服务），所以整段按形状探测 +
     * try/catch：拿不到就返回 false，画布只做 tab 内沉浸（页面照样铺满，只是不占满整窗），绝不抛。
     * 全屏是 toggle，不需要读当前状态，所以这条路不依赖 `useTabInfo`。
     *
     * @param {any} element 触发按钮（用它的 DOM 位置反推所在的停靠分栏）
     * @returns {boolean} 是否真的发起了全屏切换
     */
    function uiCanvasToggleHostFullscreen(element) {
      const sidebarRight = uiCanvasSeats.sidebarRight
      if (sidebarRight === null || sidebarRight === undefined) return false
      if (typeof sidebarRight.commandTarget !== 'function') return false
      if (typeof sidebarRight.toggleFullscreen !== 'function') return false
      try {
        const target = sidebarRight.commandTarget(element ?? null)
        if (target === null || target === undefined) return false
        sidebarRight.toggleFullscreen(target)
        return true
      } catch {
        return false
      }
    }

    /** tab body 座位：把宿主服务与组合根注入的项目读面接进画布（视图不认识 ctx）。 */
    function UiCanvasSeat(props) {
      const source = props !== null && typeof props === 'object' ? props : {}
      // 画布自己不再需要 tab 级信息：摆放由「页面固有比例 + 右栏宽度」决定，与浮窗态无关（v0.47.0 / R-62）。
      const sendToSession = useCallback(
        (text) => uiCanvasSendToSession(uiCanvasSeats.sessions, source.sessionId, text),
        [source.sessionId],
      )
      // 宿主全屏（R-98）：不依赖 tab 上下文，探测式调用；失败由画布提示「只在 tab 内铺满」。
      const onToggleHostFullscreen = useCallback((element) => uiCanvasToggleHostFullscreen(element), [])
      return h(UiCanvas, {
        sessionId: source.sessionId,
        sessions: uiCanvasSeats.sessions,
        sendToSession,
        onToggleHostFullscreen,
      })
    }

    /**
     * 会话头部一键入口：点它把画布开在当前会话的右栏。
     * target 从按钮自己的 DOM 位置反推（`commandTarget`），所以不需要额外知道 sessionId。
     */
    function UiCanvasHeaderAction() {
      const onClick = (event) => {
        const sidebarRight = uiCanvasSeats.sidebarRight
        if (sidebarRight === undefined || sidebarRight === null) return
        try {
          const element = event?.currentTarget ?? event?.target
          const target = typeof sidebarRight.commandTarget === 'function' ? sidebarRight.commandTarget(element) : undefined
          if (target === undefined || target === null) return
          if (typeof sidebarRight.openTabFromTarget === 'function') sidebarRight.openTabFromTarget(UI_CANVAS_TAB_KIND, target)
          else if (typeof sidebarRight.openTab === 'function') sidebarRight.openTab(UI_CANVAS_TAB_KIND, {})
        } catch {
          /* 宿主服务形状漂移：按钮点了没反应，不影响会话（降级不致命） */
        }
      }
      return h('button', {
        type: 'button',
        className: 'vibe-ui-seat-action',
        'data-vibe-ui-open': '',
        title: '打开 UI/UX 画布（右栏，与当前会话同屏）',
        onClick,
      },
      h(SketchesPanelIcon, { size: 16 }),
      h('span', { className: 'vibe-ui-seat-action-label' }, UI_TEXT.title),
      )
    }

    /**
     * 注册右栏画布（tab 类型 + body + 会话头部入口）。
     * @param {any} ctx client 组合根 context（Cordis）
     * @returns {boolean} 是否发起了注册（服务缺失 / 形状不对时返回 false，不抛）
     */
    function registerUiCanvas(ctx) {
      if (ctx === null || typeof ctx !== 'object') return false
      if (typeof ctx.inject !== 'function') return false

      const register = (scope) => {
        if (uiCanvasSeats.registered) return
        const tabs = scope === null || scope === undefined ? undefined : scope.sidebarRightTabs
        const slots = scope === null || scope === undefined ? undefined : scope.slots
        // 半注册比不注册更糟：tab 类型有声明却没有 body → 宿主开出一张空白页。三个都要齐。
        if (tabs === null || tabs === undefined || typeof tabs.register !== 'function') return
        if (slots === null || slots === undefined || typeof slots.register !== 'function') return
        uiCanvasSeats.registered = true
        uiCanvasSeats.sidebarRight = scope.sidebarRight
        uiCanvasSeats.sessions = scope.sessions
        try {
          tabs.register({
            id: UI_CANVAS_TAB_ID,
            kind: UI_CANVAS_TAB_KIND,
            // 每个 pane 一个画布：页面用画布顶栏的下拉切；切 tab / 切会话不丢未保存提示词。
            multiple: false,
            keepMounted: true,
            title: () => UI_TEXT.title,
            guide: [{
              id: 'open',
              order: 40,
              title: () => UI_TEXT.title,
              description: () => UI_TEXT.guide,
            }],
          })
        } catch {
          /* 类型注册失败：body 也不再注册，保持「要么都在、要么都不在」 */
          uiCanvasSeats.registered = false
          return
        }

        const registerSlot = (name, optionsOf, component) => {
          const doRegister = () => slots.register(optionsOf(), component)
          try {
            if (typeof slots.inject === 'function') slots.inject(name, doRegister)
            else doRegister()
          } catch {
            /* 单个座位失败不影响另一个（降级不致命） */
          }
        }
        registerSlot(UI_CANVAS_TAB_SLOT, () => ({ name: UI_CANVAS_TAB_SLOT, key: UI_CANVAS_TAB_ID }), UiCanvasSeat)
        registerSlot(
          UI_SESSION_ACTION_SLOT,
          () => ({ name: UI_SESSION_ACTION_SLOT, id: UI_SESSION_ACTION_ID, order: 40 }),
          UiCanvasHeaderAction,
        )
      }

      try {
        // 等宿主把这些服务备齐再注册；老宿主没有 sidebarRight / sidebarRightTabs → 回调永不触发（不注册、不抛）。
        ctx.inject(['slots', 'sidebarRight', 'sidebarRightTabs', 'sessions'], register)
        return true
      } catch {
        return false
      }
    }

    // ==== src/client/app-probe.js ====
    /**
     * dsh-vibe-studio — client 组合根的探针契约面（v0.39.0 / R-54 / 提案 0050 路径 B1）
     *
     * `__internals` 是**测试面**（探针据此断言 kernel / 各能力的行为），不是运行行为。它原本长在 app.js 里，
     * 占了组合根近四成行数、也让「组合根体量」信号失真；v0.39.0 起单独放这里，app.js 回到「只做装配」。
     *
     * 拼装顺序在 app.js 之前（scripts/build-client.mjs 的 SOURCES），所以这里可以引用 kernel 与各能力已定义的符号；
     * 组合根自己的符号由 app.js 用 `probeInternalsOf({...})` 传进来，避免反向依赖。
     */

    /** 组合探针导出面：装配层符号 + kernel / 能力符号（只在 globalThis.__DSH_VIBE_STUDIO_PROBE__ 为 true 时被 app.js 调用）。 */
    function probeInternalsOf(assembly) {
      const own = assembly !== null && typeof assembly === 'object' ? assembly : {}
      return {
        // 组合根自己的符号（由 app.js 传入）
        ...own,
        PANEL_KEY,
        PANEL_ORDER,
        capabilitiesForPanel,
        SketchesPanelIcon,
        ROUTE_BASE,
        CONFIG_NAMESPACE,
        CONFIG_SLOT,
        CONFIG_FIELD,
        normalizeHandover,
        handoverIssueOf,
        handoverSessionOf,
        openHandoverOf,
        HandoverNotice,
        configParentOf,
        configStatusOf,
        parentPathIssueOf,
        saveParentOpsOf,
        clearParentOpsOf,
        configMessageOf,
        worktreeSettingsOf,
        saveWorktreeOpsOf,
        normalizeWorktreeStatus,
        ProjectParentCard,
        PAGE_HOME,
        PAGE_CREATE,
        PAGE_ADOPT,
        PAGE_WORKSPACE,
        PAGE_SETTINGS,
        PAGE_MODULES,
        OVERLAY_TASK,
        STATUS_SKILL_ID,
        registerPage,
        setDefaultPage,
        renderPage,
        pageIds,
        registerCapability,
        listCapabilities,
        capabilityOfPage,
        registerStyleBlock,
        BASE_STYLES,
        buttonClass,
        Badge,
        Icon,
        Toggle,
        TASKS_PATHS,
        REMOTE_PATHS,
        REMOTE_TEXT,
        REMOTE_STYLES,
        REMOTE_ERROR_HINTS,
        normalizeRemoteStatus,
        normalizeAddress,
        normalizeDevice,
        normalizePairing,
        remoteUrlOf,
        pairingCountdownOf,
        fetchRemoteStatus,
        setRemoteEnabled,
        startRemotePairing,
        cancelRemotePairing,
        revokeRemoteDevice,
        TaskDetailPanel,
        TASK_COLUMNS,
        TASK_STATUS_GROUPS,
        TASK_PRIORITIES,
        STATUS_LABELS,
        PRIORITY_LABELS,
        PRIORITY_ORDER,
        normalizeTask,
        normalizeTaskList,
        normalizeTaskItem,
        normalizeActivity,
        emptyDispatch,
        normalizeDispatch,
        normalizeHandoffSession,
        normalizeIntegrate,
        latestSessionIdOf,
        taskDispatchedOf,
        DISPATCH_TEXT,
        sortTasks,
        groupByColumn,
        filterTasks,
        replaceTaskInList,
        markTaskDeleted,
        emptyTaskDraft,
        taskDraftOf,
        taskFormIssues,
        parseTaskLabels,
        taskCreateInputOf,
        taskPatchOf,
        projectShortNameOf,
        newClientToken,
        activityTextOf,
        fetchTaskList,
        fetchTaskItem,
        fetchTaskSkills,
        useTaskSkills,
        TaskBodyField,
        createTask,
        updateTask,
        moveTask,
        deleteTask,
        restoreTask,
        handoffTask,
        setDispatchPaused,
        panelLabel,
        stateMeta,
        apiUrl,
        normalizeProjects,
        emptyKindOf,
        fetchProjects,
        StudioApiError,
        errorMessageOf,
        errorHintOf,
        errorHintsSnapshot,
        requestEnvelope,
        normalizePlan,
        planStats,
        buildFileTree,
        planRows,
        emptyCreateForm,
        normalizeCreateForm,
        formIssuesOf,
        planInputOf,
        applyInputOf,
        emptyAdoptForm,
        normalizeAdoptForm,
        adoptIssuesOf,
        adoptApplyInputOf,
        normalizeProjectDetail,
        normalizeDetailManifest,
        detailStateOf,
        manifestGitTextOf,
        templateTextOf,
        fetchProjectDetail,
        normalizeProjectStatus,
        normalizeProjectTodos,
        todoDraftOf,
        todoFormIssues,
        todoPatchOf,
        todoCanMoveReady,
        statusHealthMeta,
        statusUpdatedText,
        statusStaleOf,
        todoMetaOf,
        todoTextOf,
        statusSkillStateOf,
        skillStatusMetaOf,
        skillVersionTextOf,
        skillActionsOf,
        skillActionNoticeOf,
        syncProjectSkill,
        normalizeJob,
        appendLines,
        isJobTerminal,
        startRun,
        fetchJobState,
        requestCancel,
        useProjectDetail,
        useProjectMcp,
        useCreateWizard,
        useAdoptWizard,
        trackJob,
        wizardStepOf,
        WorkbenchPanel,
        useWorkbench,
        fetchWorkbench,
        normalizeWorkbench,
        normalizeConfigSession,
        startConfigSession,
        workbenchRelativeText,
        workbenchDirNameOf,
        WorkspacePanel,
        ModulesPanel,
        WorkspaceSettingsPanel,
        McpSection,
        normalizeProjectMcp,
        mcpStateOf,
        mcpDraftOf,
        mcpServerLineOf,
        mcpPayloadOf,
        saveProjectMcp,
        CreatePanel,
        AdoptPanel,
        PanelIcon,
        PageSwitch,
        LogPanel,
        Stepper,
        Field,
        Select,
        TemplateSelect,
        SkillPicker,
        manifestSummaryOf,
        filterSkillsForTemplate,
        CandidateList,
        UI_TEXT,
        UI_STORE_DIR,
        UI_LIMITS,
        UI_COMPONENT_LIST,
        UI_HTML_FORMAT,
        UI_ANNOTATIONS_FORMAT,
        UI_INDEX_FILE,
        UI_INDEX_FORMAT,
        UI_KIND_PROMPT,
        UI_KIND_INSERT,
        UI_STATUS_OPEN,
        UI_STATUS_DONE,
        UI_PAGE_STATUS_ALL,
        UI_PAGE_STATUS_UNSET,
        UI_PAGE_STATUS_LIST,
        UI_PAGE_STATUS_VALUES,
        UI_PAGE_STATUS_ALL_LABEL,
        UI_PAGE_STATUS_UNSET_LABEL,
        SKETCH_ERROR_HINTS,
        isUiKebab,
        uiPageTitleOf,
        uiPageRatioOf,
        uiPageTreeOf,
        uiPageRowsOf,
        uiPageTrailOf,
        // R-94：跨页跳转（只认 data-vs-nav；目标解析 / 守卫都是纯函数）
        uiApplyNavHints,
        uiNavOf,
        uiNavTargetOf,
        uiNavGuardOf,
        uiPageStatusOf,
        uiPageStatusEntryOf,
        uiPageStatusLabelOf,
        uiPageStatusDefinitionOf,
        uiPageStatusCountsOf,
        uiPageStatusPagesOf,
        uiPageMainPagesOf,
        uiPageStatusForIdOf,
        uiPageStatusFilterLabelOf,
        uiElementIdsOf,
        uiPageProblemList,
        uiPreviewHtmlOf,
        // R-98：双运行时（CSP / sandbox / 运行时归一）+ 沉浸工具集合
        uiRuntimeOf,
        uiPreviewSandboxOf,
        UI_RUNTIME_ANNOTATE,
        UI_RUNTIME_DEMO,
        UI_RUNTIME_LIST,
        UI_IMMERSIVE_TOOLS,
        uiNextAnnotationId,
        uiAnnotationCountsOf,
        uiDanglingItems,
        uiPageHtmlOf,
        uiEmptyAnnotations,
        uiNormalizeAnnotations,
        // R-100：单文件多场景（屏幕 / 变体 / 覆盖层）——解析 / 匹配 / 反查 / 场景栏 / 预览注入
        UI_SCENE_DEFAULT,
        UI_SCENE_VARIANT_ATTR,
        UI_SCENE_OVERLAY_ATTR,
        UI_SCENE_OPENS_ATTR,
        UI_SCENE_HIDDEN_ATTR,
        UI_SCENE_DISMISS_DEFAULT,
        uiSceneOf,
        uiSceneIssuesOf,
        uiScenePairsOf,
        uiSceneMatchesOf,
        uiSceneHiddenOf,
        uiSceneDefaultOf,
        uiSceneNormalizeOf,
        uiSceneKeyOf,
        uiSceneIsDefaultOf,
        uiSceneValueLabelOf,
        uiSceneOverlayOf,
        uiSceneTargetSceneOf,
        uiSceneForTargetOf,
        uiSceneVisibleOf,
        uiSceneOpensTargetOf,
        uiSceneAxisLabelOf,
        uiSceneRootAttrsOf,
        uiSceneSummaryOf,
        uiSceneDismissOf,
        uiSceneMemoryOf,
        uiSetSceneMemory,
        uiClearSceneMemory,
        UiSceneBar,
        uiApplySceneToDoc,
        // R-99：设计说明（只读 notes.json；归一化 / 计数 / 过期判定）
        UI_NOTES_FORMAT,
        UI_NOTES_EXT,
        UI_SIZE_FORMAT,
        UI_SIZE_EXT,
        uiNormalizeNotes,
        uiNotesCountOf,
        uiNotesStaleOf,
        uiUpsertPrompt,
        uiAddInsert,
        uiSetPrompt,
        uiSetStatus,
        uiRemoveItem,
        uiComponentLabelOf,
        uiComponentPromptOf,
        uiBuildPageTree,
        uiRowOfVsId,
        uiInsertPositionOf,
        uiSubtreeIdsOf,
        uiKindLabelOf,
        uiPromptBriefOf,
        uiDiffText,
        uiDiffSummaryOf,
        uiApiPath,
        uiListPath,
        uiItemPath,
        normalizeUiPageSummary,
        normalizeUiPageStatuses,
        normalizeUiPageList,
        normalizeUiPageItem,
        fetchUiPageList,
        fetchUiPageItem,
        saveUiAnnotations,
        saveUiSize,
        deleteUiPage,
        useUiPanel,
        useUiCanvasCwd,
        uiSessionCwdOf,
        uiSessionProjectPathOf,
        uiSessionProjectedCwdOf,
        uiSessionWorkingDirectoryOf,
        uiProjectNameOf,
        UI_CANVAS_TAB_ID,
        UI_CANVAS_TAB_KIND,
        UI_CANVAS_TAB_SLOT,
        UI_SESSION_ACTION_SLOT,
        UI_SESSION_ACTION_ID,
        UiHome,
        UiHomeCard,
        UiStatusBadge,
        UiStatusFilter,
        UiStatusEmpty,
        uiHomeMetaOf,
        uiCopyText,
        UiPageHead,
        UiSizePop,
        UiCanvasBanners,
        UiCanvasNotices,
        UiCanvasTabs,
        UiCanvasToast,
        UiNotesBody,
        UiNotesPanel,
        UiImmersiveRail,
        UiImmersivePanel,
        UiImmersiveStatus,
        uiToastHoldOf,
        UI_TOAST,
        uiAspectOf,
        uiCanvasLayoutOfFour,
        uiShapeOf,
        uiFrameOf,
        uiClampViewportSize,
        uiSizeViewportOf,
        // R-96：手动排版（只对自适应页；内存态）+ 双击浮出只在 P 态
        uiManualLayoutValueOf,
        uiManualLayoutOf,
        uiSetManualLayout,
        uiQuickAnnotateOf,
        uiEscapeLayerOf,
        uiIntrinsicBoxOf,
        uiFocusStageOf,
        uiFocusAfterSelect,
        uiMeasureRect,
        UiFocusBar,
        UI_FOCUS,
        UI_LAYOUT,
        UI_CANVAS_PADDING_X,
        UiSelectionEditor,
        UiAnnotationList,
        UiMentionMenu,
        UiMentionLayer,
        useMentionField,
        normalizeSkillEntry,
        normalizeSkillList,
        MENTION_TEXT,
        MENTION_LIMIT,
        MENTION_SYMBOLS,
        uiMentionAnchorOf,
        uiMentionCaretOf,
        uiMentionLayerOf,
        uiMentionPlacementOf,
        UI_MENTION_WIDTH,
        UI_MENTION_MAX_HEIGHT,
        uiMentionOf,
        uiMentionOptionsOf,
        uiMentionApplyOf,
        uiMentionTokenOf,
        uiMentionKeyOf,
        uiInputCaretOf,
        UI_MENTION_TRIGGER_SKILL,
        UI_MENTION_TRIGGER_PAGE,
        UI_MENTION_LIMIT,
        normalizeUiSkill,
        UiPreview,
        UiTree,
        uiRevealTreeRow,
        UiPalette,
        uiNewPageInstructionOf,
        uiSessionPagePathOf,
        uiSessionMessageOf,
        SKETCHES_STYLES,
        PROJECTS_STYLES,
      }
    }

    // ==== src/client/app.js ====
    /**
     * dsh-vibe-studio — client 组合根（装配层）
     *
     * 只做四件事：页面切换（主页看板 ↔ 创建子页 ↔ 纳管子页 ↔ 项目工作台 ↔ 任务看板）、
     * 壳内能力导航（v0.16.0，来自 kernel 能力注册表）、座位注册（v0.45.0 起只有工作台 / 任务两块面板；
     * UI/UX 搬进宿主右栏 tab，见 capabilities/sketches/seats.js）、契约导出；
     * 另外给面板套一层外壳（`.vibe-shell`）。v0.59.0（R-75 / 提案 0071）起外壳不再挂左下角「设置」
     * 浮动按钮：设置入口搬进项目详情弹层的动作区（点进去后关闭回到项目详情）。
     * 业务逻辑在 model/（纯函数）、viewmodel/（hooks）、view/（组件），本文件不写业务规则
     * （structure.md §3「组合根」一行）。
     *
     * 永不 crash boot（INV-3）：取不到 slots / 注册失败都只记 warn 并降级。
     * 探针：设 globalThis.__DSH_VIBE_STUDIO_PROBE__ = true 再 import，额外导出 __internals。
     */

    /** 项目展示名（完成提示用；缺字段时退回 id / 泛称）。 */
    function projectLabelOf(plan) {
      if (plan === null || plan === undefined) return '项目'
      const name = asString(plan.displayName) !== '' ? asString(plan.displayName) : asString(plan.id)
      return name === '' ? '项目' : name
    }

    /**
     * 面板内能力导航（v0.16.0；v0.18.0 起按面板过滤）：只列当前面板拥有的能力，
     * 当前页属于哪个能力就点亮哪个；单能力面板（工作台 / 任务）不出导航，
     * 能力切换改由左栏各自的面板入口承担。
     *
     * 导航数据只来自 kernel 能力注册表，加能力不用改壳的 if/else；
     * 点按钮只切到该能力的 home 页（页面切换由组合根负责，导航自己不取数、不做业务判断）。
     */
    function CapabilityNav(props) {
      const capabilities = Array.isArray(props.capabilities) ? props.capabilities : []
      if (capabilities.length <= 1) return null
      const current = capabilityOfPage(asString(props.page))
      const currentId = current === null || current === undefined ? '' : current.id
      return h('nav', { className: 'vibe-capnav', 'aria-label': '能力', 'data-vibe-capnav': '' },
        capabilities.map((capability) => h('button', {
          key: capability.id,
          type: 'button',
          className: 'vibe-capnav-btn',
          'data-vibe-cap': capability.id,
          'data-active': capability.id === currentId ? 'true' : 'false',
          ...(capability.id === currentId ? { 'aria-current': 'page' } : {}),
          title: '切换到' + capability.label + '能力页',
          onClick() {
            if (typeof props.onSelect === 'function') props.onSelect(capability)
          },
        }, capability.label)),
      )
    }

    /**
     * 面板外壳（v0.18.0 从 StudioFrame 抽出，工作台 / 任务共用）：
     * `.vibe-shell` 撑满 main 列并成为定位锚点，内容区（`.vibe-root`）自己滚动。
     * v0.59.0（R-75 / 提案 0071）起外壳**不再挂任何滚动层之外的浮动按钮**：原左下角「设置」
     * （v0.14.0 占位 / v0.19.2 起打开设置页）已搬进项目详情弹层的动作区，外壳只负责撑满与定位。
     */
    function PanelShell(props) {
      return h('div', { className: 'vibe-shell' }, props.children)
    }

    /**
     * 工作台外壳：面板外壳 + 面板内能力导航（当前只有 projects，导航自动隐藏）。
     */
    function StudioFrame(props) {
      return h(PanelShell, null,
        h(CapabilityNav, {
          page: props.page,
          capabilities: props.capabilities,
          onSelect: props.onSelectCapability,
        }),
        props.children,
      )
    }

    /**
     * 弹层壳（R-70 / 提案 0066；v0.55.0 / R-71 起带尺寸档）：新建 / 纳管 / 项目详情 / 功能图 / 设置 /
     * 任务看板都叠在主页上，不再切页。尺寸档：缺省 880px / `narrow` 560px / `page` 960px / `board`
     * 宽 `min(1280px, 100%)` × 高 `min(86vh, 100%)`（看板用，样式在 projects / tasks 的 theme 块）。
     * 点遮罩或按 Esc 关闭；弹层里都是原生可聚焦控件，不做焦点陷阱（焦点留在宿主默认顺序里）。
     */
    function OverlayDialog(props) {
      const size = asString(props.size)
      const cardClass = size === '' ? 'vibe-overlay-card' : 'vibe-overlay-card vibe-overlay-card--' + size
      return h('div', { className: 'vibe-overlay', 'data-vibe-overlay': props.kind, 'data-vibe-overlay-size': size === '' ? 'default' : size },
        h('div', { className: 'vibe-overlay-scrim', 'aria-hidden': 'true', onClick: props.onClose }),
        h('div', {
          className: cardClass,
          role: 'dialog',
          'aria-modal': 'true',
          'aria-label': asString(props.label),
        }, props.children),
      )
    }

    /** 工作台根组件：只有一个主页（跨项目待办 + 运行中会话 + 全部项目）；其余都是弹层。 */
    function StudioPanel() {
      const [overlay, setOverlay] = useState('')
      const [homeNotice, setHomeNotice] = useState('')
      // v0.58.0（R-74 / 提案 0070）：单条详情弹层也要读任务库，打开的是哪条待办由这里记（其余是弹层状态）。
      const [taskDetail, setTaskDetail] = useState(null)
      // v0.55.0（R-71 / 提案 0067）：任务看板 / 详情弹层都读任务库，与主页同时 5s 轮询会放大请求；
      // 它们打开时让主页轮询跳过（关闭后自动恢复）。用 ref 读最新值，避免每次渲染重建 interval。
      const taskOverlayRef = useRef(false)
      taskOverlayRef.current = overlay === OVERLAY_TASKS || overlay === OVERLAY_TASK || overlay === OVERLAY_TASK_CREATE
      const workbenchHidden = useCallback(() => workbenchPageHidden() || taskOverlayRef.current === true, [])
      const workbench = useWorkbench({ isHidden: workbenchHidden })
      // 项目详情（弹层）：只读拉取选中项目的详情；路径变化时由 ViewModel 自动重取。
      const [detailPath, setDetailPath] = useState('')
      // v0.85.0（画布标注 settings-page）：设置弹层的当前 Tab 由组合根持有——每次打开重置为「插件事实」，
      // 状态块「去设置安装」可显式落到「技能」；弹层卸载后状态跟弹层一起重置，不会残留上次的 tab。
      const [settingsTab, setSettingsTab] = useState('facts')
      const projectDetail = useProjectDetail({ path: detailPath })
      // R-34（提案 0034）：项目 MCP 分配（设置弹层区块）。已保存值来自 detail.mcp；保存成功后重拉详情。
      const projectMcp = useProjectMcp({
        path: detailPath,
        mcp: projectDetail.state.detail === null || projectDetail.state.detail === undefined
          ? null
          : projectDetail.state.detail.mcp ?? null,
        onSaved: () => projectDetail.reload(),
      })
      // R-91（提案 0090）：项目技能副本的安装 / 更新 / 删除（读面来自同一份 detail.skillsState）。
      const projectSkills = useProjectSkills({
        path: detailPath,
        skillsState: projectDetail.state.detail === null || projectDetail.state.detail === undefined
          ? null
          : projectDetail.state.detail.skillsState,
        onSaved: () => projectDetail.reload(),
      })
      const data = workbench.state.data
      const configuredParent = data === null || data.parent === null ? '' : data.parent
      const templates = data === null || data.templates === undefined ? [] : data.templates
      const skills = data === null || data.skills === undefined ? [] : data.skills
      const candidates = data === null || data.candidates === undefined ? [] : data.candidates
      const reload = workbench.reload

      // 关闭弹层：关的是「单条任务详情」时顺手重拉主页（行标题 / 计数 / 分组都要跟着任务库走）。
      const taskDetailRef = useRef(null)
      taskDetailRef.current = taskDetail
      const closeOverlay = useCallback(() => {
        const wasTaskDetail = taskDetailRef.current !== null
        taskDetailRef.current = null
        setTaskDetail(null)
        setOverlay('')
        if (wasTaskDetail) reload()
      }, [reload])

      // 弹层打开时按 Esc 关闭（监听只在打开时挂；探针环境没有 document 就静默跳过）。
      useEffect(() => {
        if (overlay === '') return undefined
        if (typeof document === 'undefined' || document === null || typeof document.addEventListener !== 'function') return undefined
        const onKey = (event) => {
          if (event !== null && typeof event === 'object' && event.key === 'Escape') closeOverlay()
        }
        document.addEventListener('keydown', onKey)
        return () => {
          if (typeof document.removeEventListener === 'function') document.removeEventListener('keydown', onKey)
        }
      }, [overlay, closeOverlay])

      // 创建 / 纳管成功：刷新读面并在主页给一句确认；弹层留给用户自己关（不把人从完成页赶走）。
      const onCreated = useCallback((plan) => {
        reload()
        setHomeNotice('已创建「' + projectLabelOf(plan) + '」：已加入全部项目。')
      }, [reload])
      const onAdopted = useCallback((plan) => {
        reload()
        setHomeNotice('已纳管「' + projectLabelOf(plan) + '」：已加入全部项目。')
      }, [reload])

      const wizard = useCreateWizard({ configuredParent, onCreated, openSession: openSessionNow, catalogSkills: skills })
      const adopt = useAdoptWizard({ onAdopted, openSession: openSessionNow })

      // 点「全部项目」的一行 → 打开项目详情弹层（同一项目再点显式刷新）。
      const openProject = useCallback((project) => {
        const target = asString(project !== null && typeof project === 'object' ? project.path : project)
        setDetailPath(target)
        setOverlay(PAGE_WORKSPACE)
        if (target !== '' && target === detailPath) projectDetail.reload()
      }, [detailPath, projectDetail.reload])

      const openSession = useCallback((sessionId) => {
        openSessionNow(asString(sessionId))
      }, [])

      // R-106（提案 0104）：配置会话——写动作只有 host operation 一处，组合根只做接线。
      const startConfigSessionNow = useCallback(() => startConfigSession(), [])

      // v0.85.0：可选指定打开时停在哪个 Tab（项目详情动作区传进来的是点击事件 → 默认 facts）。
      const openSettings = useCallback((nextTab) => {
        setSettingsTab(typeof nextTab === 'string' && nextTab !== '' ? nextTab : 'facts')
        setOverlay(PAGE_SETTINGS)
      }, [])
      const openModules = useCallback(() => setOverlay(PAGE_MODULES), [])
      // v0.55.0（R-71）：任务管理弹层（原五列看板复活；不占左栏座位——D38 功能级工具进所属面板的弹层）。
      const openTasks = useCallback(() => setOverlay(OVERLAY_TASKS), [])
      // R-25（提案 0083）：手机访问弹层（开关 / 局域网地址 / 配对码 / 设备）。功能级工具进所属面板的弹层（D38）。
      const openRemote = useCallback(() => setOverlay(OVERLAY_REMOTE), [])
      // v0.58.0（R-74 / 提案 0070）：主页待办行 → 单条详情弹层（复用看板抽屉组件；不占座位、零契约变化）。
      const openTaskDetail = useCallback((todo) => {
        const record = todo !== null && typeof todo === 'object' ? todo : {}
        setTaskDetail({
          taskId: asString(record.taskId).trim(),
          revision: typeof record.revision === 'number' ? record.revision : 0,
          statusGroup: asString(record.statusGroup),
          title: asString(record.title),
        })
        setOverlay(OVERLAY_TASK)
      }, [])
      // v0.62.0（画布标注 a-6）：主页「＋ 新建任务」= 打开任务详情弹层的新建模式（不再在待办块里就地录标题）。
      // 写请求、幂等 token 与错误提示都在弹层宿主里走同一个 useTasks().create，组合根只记住「这次是新建」。
      // R-85（提案 0081）：多一个可选 seed——把项目卡拖进待办块时带上 `{ projectPath }`，
      // 弹层里的「项目」就预选成它（同一条路径、同一份表单，不新增第二个入口）。
      const openNewTask = useCallback((seed) => {
        const record = seed !== null && typeof seed === 'object' ? seed : {}
        const projectPath = asString(record.projectPath).trim()
        setTaskDetail(projectPath === '' ? { mode: 'create' } : { mode: 'create', projectPath })
        setOverlay(OVERLAY_TASK_CREATE)
      }, [])
      const backToWorkspace = useCallback(() => setOverlay(PAGE_WORKSPACE), [])
      const goAdoptFor = useCallback((path, skillIds) => {
        const target = asString(path)
        adopt.prefill({ path: target, skills: Array.isArray(skillIds) ? skillIds : [] })
        setHomeNotice('')
        setOverlay(PAGE_ADOPT)
      }, [adopt.prefill])

      // R-91：新项目默认勾选模板映射的全集（与旧口径实际发放集合一致），用户可取消；
      // 技能在表单里切模板时会按新模板重算（见 useCreateWizard.setTemplate）。
      const openNew = useCallback(() => {
        const defaults = skills
          .filter((skill) => {
            const templates = Array.isArray(skill.templates) ? skill.templates : []
            return templates.length === 0 || templates.includes('dsh-plugin')
          })
          .map((skill) => skill.id)
        wizard.reset({ defaultSkills: defaults })
        setHomeNotice('')
        setOverlay(PAGE_CREATE)
      }, [skills, wizard.reset])
      const openAdopt = useCallback(() => {
        adopt.reset()
        setHomeNotice('')
        setOverlay(PAGE_ADOPT)
      }, [adopt.reset])

      // 项目详情弹层不再有待办栏（用户明确「暂时不需要」），因此它的创建 / 编辑回调已随视图一并退役；
      // 主页待办仍用下面的 moveTodo / handoffTodo（能力之间零 import，只经组合根接线）。
      const moveTodo = useCallback((input) => {
        const record = input !== null && typeof input === 'object' ? input : {}
        return moveTask({
          id: asString(record.taskId).trim(),
          revision: record.revision,
          statusGroup: asString(record.statusGroup).trim(),
        })
      }, [])
      // 就绪行的「派单」：复用 tasks 能力的 handoff（建会话 + 投递简报），成功后由视图调 openSession。
      const handoffTodo = useCallback((input) => {
        const record = input !== null && typeof input === 'object' ? input : {}
        return handoffTask({
          id: asString(record.taskId).trim(),
          revision: record.revision,
        })
      }, [])

      const pageProps = {
        workbench,
        notice: homeNotice,
        onNew: openNew,
        onOpenProject: openProject,
        onOpenSession: openSession,
        onStartConfigSession: startConfigSessionNow,
        onOpenTasks: openTasks,
        onOpenRemote: openRemote,
        onOpenTaskDetail: openTaskDetail,
        onNewTask: openNewTask,
        onMoveTodo: moveTodo,
        onHandoffTodo: handoffTodo,
      }
      const content = renderPage(PAGE_HOME, pageProps) ?? h(WorkbenchPanel, pageProps)

      let overlayNode = null
      if (overlay === PAGE_CREATE) {
        overlayNode = h(OverlayDialog, { kind: PAGE_CREATE, label: '新建项目', onClose: closeOverlay, size: 'page' },
          h(CreatePanel, { wizard, onBack: closeOverlay, onAdopt: openAdopt, templates, skills }),
        )
      } else if (overlay === PAGE_ADOPT) {
        overlayNode = h(OverlayDialog, { kind: PAGE_ADOPT, label: '纳管已有项目', onClose: closeOverlay, size: 'page' },
          h(AdoptPanel, {
            wizard: adopt,
            candidates,
            templates,
            skills,
            configuredParent,
            onRescan: reload,
            onCreate: openNew,
            onBack: closeOverlay,
          }),
        )
      } else if (overlay === PAGE_WORKSPACE) {
        overlayNode = h(OverlayDialog, { kind: PAGE_WORKSPACE, label: '项目详情', onClose: closeOverlay, size: 'page' },
          h(WorkspacePanel, {
            detail: projectDetail,
            templates,
            onBack: closeOverlay,
            onAdopt: goAdoptFor,
            onModules: openModules,
            // v0.59.0（R-75 / 提案 0071）：设置入口在这个弹层的动作区（原外壳左下角浮动按钮退役）。
            onSettings: openSettings,
            onMoveTodo: moveTodo,
          }),
        )
      } else if (overlay === PAGE_MODULES) {
        overlayNode = h(OverlayDialog, { kind: PAGE_MODULES, label: '功能图', onClose: closeOverlay, size: 'page' },
          h(ModulesPanel, { detail: projectDetail, onBack: backToWorkspace }),
        )
      } else if (overlay === PAGE_SETTINGS) {
        // v0.59.0（R-75 / 提案 0071）：设置只能从项目详情弹层进，关闭 / 返回都回项目详情（不是直接回主页）。
        overlayNode = h(OverlayDialog, { kind: PAGE_SETTINGS, label: '设置', onClose: backToWorkspace, size: 'page' },
          h(WorkspaceSettingsPanel, {
            detail: projectDetail,
            templates,
            onAdopt: goAdoptFor,
            onBackWorkspace: backToWorkspace,
            mcp: projectMcp,
            skills: projectSkills,
            // v0.85.0（画布标注 settings-page）：设置弹层改成 Tab 分栏，当前 tab 由组合根持有。
            tab: settingsTab,
            onTab: setSettingsTab,
          }),
        )
      } else if (overlay === OVERLAY_REMOTE) {
        // R-25：手机访问弹层（窄尺寸，只读网关的桌面入口；契约见 docs/remote-protocol.md）。
        overlayNode = h(OverlayDialog, { kind: OVERLAY_REMOTE, label: '手机访问', onClose: closeOverlay, size: 'narrow' },
          h(RemoteOverlay, null),
        )
      } else if (overlay === OVERLAY_TASKS) {
        overlayNode = h(OverlayDialog, { kind: OVERLAY_TASKS, label: '任务管理', onClose: closeOverlay, size: 'board' },
          h(TaskBoardPanel, {
            // 项目下拉复用工作台读面里的项目清单（已归一）；缺数据时只丢筛选里的项目选项。
            projects: data === null || data.projects === undefined ? [] : data.projects,
            openSession,
          }),
        )
      } else if (overlay === OVERLAY_TASK) {
        const target = taskDetail === null || typeof taskDetail !== 'object' ? {} : taskDetail
        overlayNode = h(OverlayDialog, { kind: OVERLAY_TASK, label: '任务详情', onClose: closeOverlay, size: 'detail' },
          h(TaskDetailPanel, {
            key: 'task-' + asString(target.taskId),
            taskId: asString(target.taskId),
            revision: target.revision,
            statusGroup: asString(target.statusGroup),
            title: asString(target.title),
            // 项目下拉复用工作台读面里的项目清单（与看板同一份口径）。
            projects: data === null || data.projects === undefined ? [] : data.projects,
            openSession,
            onClose: closeOverlay,
          }),
        )
      } else if (overlay === OVERLAY_TASK_CREATE) {
        // v0.62.0（画布标注 a-6）：新建任务 = 详情弹层的新建模式（同一个 TaskDetailPanel，不新增第二份表单）。
        // R-85：拖项目卡进来的那次多带一个 `projectPath`——key 一起带上，换项目就等于换一份新草稿。
        const createSeed = taskDetail === null || typeof taskDetail !== 'object' ? '' : asString(taskDetail.projectPath)
        overlayNode = h(OverlayDialog, { kind: OVERLAY_TASK_CREATE, label: '新建任务', onClose: closeOverlay, size: 'detail' },
          h(TaskDetailPanel, {
            key: 'task-create' + (createSeed === '' ? '' : ':' + createSeed),
            mode: 'create',
            seedProjectPath: createSeed,
            projects: data === null || data.projects === undefined ? [] : data.projects,
            openSession,
            onClose: closeOverlay,
            // 成功后关弹层（closeOverlay 里会重拉主页），并在主页给一句确认。
            onCreated: (task) => {
              const title = task !== null && task !== undefined ? asString(task.title) : ''
              closeOverlay()
              setHomeNotice(title === '' ? '已加入待办。' : '已加入待办：' + title)
            },
          }),
        )
      }

      return h(StudioFrame, {
        page: PAGE_HOME,
        capabilities: capabilitiesForPanel(PANEL_KEY),
        onSelectCapability: () => {},
      }, content, overlayNode)
    }

    function warnOf(ctx, ...parts) {
      try {
        const logger = typeof ctx?.logger === 'function' ? ctx.logger('dsh-vibe-studio') : undefined
        if (logger !== null && logger !== undefined && typeof logger.warn === 'function') {
          logger.warn(parts.map((part) => (part instanceof Error ? part.message : String(part))).join(' '))
        }
      } catch {
        /* 记日志失败不影响主流程 */
      }
    }

    /** 取可选服务：拿不到返回 undefined，绝不抛（Cordis 的 ctx.get 默认 strict）。 */
    function optionalService(ctx, serviceName) {
      if (ctx === null || typeof ctx !== 'object') return undefined
      try {
        const direct = ctx[serviceName]
        if (direct !== undefined && direct !== null) return direct
      } catch {
        /* 未提供的服务：继续尝试非 strict get */
      }
      try {
        if (typeof ctx.get === 'function') {
          const viaGet = ctx.get(serviceName, false)
          if (viaGet !== undefined && viaGet !== null) return viaGet
        }
      } catch {
        /* 旧版本 / 未提供：按不可用处理 */
      }
      return undefined
    }

    /**
     * 交接会话的打开能力（R-11）：uiWorkspace 是宿主注入服务，**可选**。
     * 缺服务时工作台照常工作，只是执行完不能自动跳到会话；晚到的服务由 ctx.inject 接住。
     */
    const uiServices = { openSession: undefined }

    /** 把一个 uiWorkspace 服务适配成只做一件事的打开函数（抛错只记 warn，不影响面板）。 */
    function adoptUiWorkspace(ctx, service) {
      if (service === null || typeof service !== 'object' || typeof service.openSession !== 'function') return
      uiServices.openSession = (sessionId) => {
        try {
          service.openSession(sessionId)
        } catch (error) {
          warnOf(ctx, '打开交接会话失败（降级，不致命）:', error)
        }
      }
    }

    /** 同步取一次 + 用 ctx.inject 接晚到的 uiWorkspace；任何失败都只降级。 */
    function bindUiWorkspace(ctx) {
      try {
        adoptUiWorkspace(ctx, optionalService(ctx, 'uiWorkspace'))
      } catch (error) {
        warnOf(ctx, '读取 uiWorkspace 失败（降级，不致命）:', error)
      }
      if (typeof ctx.inject !== 'function') return
      try {
        ctx.inject(['uiWorkspace'], (scope) => {
          try {
            adoptUiWorkspace(ctx, optionalService(scope, 'uiWorkspace'))
          } catch (error) {
            warnOf(ctx, '注入 uiWorkspace 失败（降级，不致命）:', error)
          }
        })
      } catch (error) {
        warnOf(ctx, '注入 uiWorkspace 失败（降级，不致命）:', error)
      }
    }

    /** 打开交接会话；返回是否真的打开（ViewModel/View 据此显示兜底文案）。 */
    function openSessionNow(sessionId) {
      const open = uiServices.openSession
      if (typeof open !== 'function') return false
      try {
        open(sessionId)
        return true
      } catch {
        return false
      }
    }

    /**
     * 注册「插件」页里本 bundle 的配置卡片（config.projectParent 的入口）。
     *
     * 座位是 `plugins.bundle.config`（keyed，key = bundle 包名）；配置值 / 写队列来自 DSH 设置服务
     * （ctx.configForms），所以只在宿主真的暴露本插件配置命名空间时注册（whileServed），旧宿主
     * 不会多出一块空卡片。configForms 是可选服务：晚到也接得住，拿不到就静默跳过。
     */
    function registerConfigCard(ctx, slots) {
      if (typeof ctx.inject !== 'function') return
      try {
        ctx.inject(['configForms'], (scope) => {
          try {
            const configForms = optionalService(scope, 'configForms')
            if (configForms === undefined || typeof configForms.get !== 'function') return
            const form = configForms.get(CONFIG_NAMESPACE)
            const register = () => slots.inject(CONFIG_SLOT, () => slots.register({
              name: CONFIG_SLOT,
              key: CONFIG_NAMESPACE,
              inject: () => ({ form }),
            }, ProjectParentCard))
            if (typeof configForms.whileServed === 'function') {
              const stop = configForms.whileServed([CONFIG_NAMESPACE], register)
              if (typeof scope.effect === 'function') {
                scope.effect(() => stop, 'dsh-vibe-studio: config card')
                return
              }
              stop()
              return
            }
            register()
          } catch (error) {
            warnOf(ctx, '注册插件配置卡片失败（降级，不致命）:', error)
          }
        })
      } catch (error) {
        warnOf(ctx, '注入 configForms 失败（降级，不致命）:', error)
      }
    }

    /** 注册一对「main 面板 + 左栏入口」；key 与 id 必须相等（宿主靠它联动图标与面板）。 */
    function registerSeat(slots, seat) {
      const registerMain = () => slots.register({ name: 'main', key: seat.key }, seat.component)
      const registerEntry = () => slots.register(
        { name: 'sidebar.panellist', id: seat.key, order: seat.order, label: seat.label },
        seat.icon,
      )
      if (typeof slots.inject === 'function') {
        slots.inject('main', registerMain)
        slots.inject('sidebar.panellist', registerEntry)
        return
      }
      registerMain()
      registerEntry()
    }

    /**
     * 注册面板座位（R-70 起只有工作台；UI/UX 自 v0.45.0 / R-60 起在右栏 tab）：
     * 注册失败只 warn，不影响其他装配（INV-3：永不 crash boot）。
     * 设置占位在面板外壳里，不占左栏座位。
     */
    function registerPanel(slots, ctx) {
      // R-70（提案 0066）：任务面板并入工作台主页，左栏只留工作台一个入口。
      const seats = [
        { key: PANEL_KEY, order: PANEL_ORDER, label: panelLabel, component: StudioPanel, icon: PanelIcon },
      ]
      for (const seat of seats) {
        try {
          registerSeat(slots, seat)
        } catch (error) {
          warnOf(ctx, '注册面板失败（降级，不致命）:', error)
        }
      }
    }

    const exportsObject = {
      name: 'dsh-vibe-studio',
      inject: ['slots'],
      apply(ctx) {
        try {
          // 先绑定可选服务（晚到也接得住），再注册座位：绑定失败不影响工作台（INV-3）。
          bindUiWorkspace(ctx)
          const slots = optionalService(ctx, 'slots')
          if (slots === undefined || typeof slots.register !== 'function') {
            warnOf(ctx, 'slots 服务不可用：工作台未注册（降级，不致命）。')
            return
          }
          try {
            registerPanel(slots, ctx)
          } catch (error) {
            warnOf(ctx, '注册工作台失败（降级，不致命）:', error)
          }
          // v0.45.0（R-60）：UI/UX 画布进宿主右栏 tab（类型 + body + 会话头部入口）。
          // v0.60.0（R-76）：项目 = 会话 cwd，不再注入项目读面（与 projects 能力彻底解耦）；失败只降级。
          try {
            registerUiCanvas(ctx)
          } catch (error) {
            warnOf(ctx, '注册右栏画布失败（降级，不致命）:', error)
          }
          registerConfigCard(ctx, slots)
        } catch (error) {
          warnOf(ctx, '工作台装配失败（降级，不致命）:', error)
        }
      },
    }

    if (globalThis.__DSH_VIBE_STUDIO_PROBE__ === true) {
      // 探针契约面在 app-probe.js（测试面与装配分离，v0.39.0 / R-54）；这里只把组合根自己的符号传过去。
      exportsObject.__internals = probeInternalsOf({
        CapabilityNav,
        OVERLAY_TASKS,
        OVERLAY_REMOTE,
        OVERLAY_TASK,
        TaskBoardPanel,
        TaskDetail,
        TaskDetailPanel,
        TaskFilters,
        TaskColumn,
        TaskCard,
        TaskComposer,
        useTasks,
        TASKS_STYLES,
        useRemote,
        RemotePanel,
        RemoteOverlay,
        REMOTE_TEXT,
        PanelShell,
        StudioFrame,
        StudioPanel,
        OverlayDialog,
        registerUiCanvas,
        UiCanvas,
        UiCanvasSeat,
        UiCanvasHeaderAction,
        uiCanvasSeats,
        uiCanvasSendToSession,
        uiServices,
        bindUiWorkspace,
        openSessionNow,
        registerConfigCard,
      })
    }

    return exportsObject
  },
})
