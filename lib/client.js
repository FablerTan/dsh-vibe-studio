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
     * 任务面板 key = 第二个左栏入口 id（v0.18.0 / R-27）。
     * 与 `main` 面板 key 同名；与工作台 `vibe-studio` 并列注册，互不替换。
     */
    const TASKS_PANEL_KEY = 'vibe-studio-tasks'

    /** 左栏「任务」入口排序（紧跟工作台之后）。 */
    const TASKS_PANEL_ORDER = 31

    /** 左栏「任务」入口显示名。 */
    function tasksPanelLabel() {
      return '任务'
    }

    /**
     * 示意图面板 key = 第三个左栏入口 id（v0.37.0 / R-51 / 提案 0046）。
     * 界面示意图由工作台二级页升为**模式级**（D38：有自己的数据与工作流），独立占一个入口；
     * 与 `main` 面板 key 同名，与前两个入口并列注册，互不替换。
     */
    const SKETCHES_PANEL_KEY = 'vibe-studio-ux'

    /** 左栏「UI/UX」入口排序（排在任务之后）。 */
    const SKETCHES_PANEL_ORDER = 32

    /** 左栏「UI/UX」入口显示名（界面示意图 / 画布工作台）。 */
    function sketchesPanelLabel() {
      return 'UI/UX'
    }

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
    .vibe-meta {
      margin-top: 12px;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 12px;
      line-height: 18px;
      word-break: break-all;
    }
    .vibe-body { margin-top: 20px; }
    .vibe-section { margin-top: 24px; }
    .vibe-section-title {
      margin: 0 0 8px;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-size: 14px;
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

    /* ---------- 工作台外壳与左下角设置入口（v0.14.0 占位） ----------
       .vibe-shell 撑满 main 列并成为定位锚点；内容区仍由 .vibe-root 自己滚动，
       设置按钮是滚动层之外的兄弟节点，所以常驻面板左下角、不随内容滚走。 */
    .vibe-settings-dock {
      position: absolute;
      bottom: 16px;
      left: 16px;
      z-index: 1;
    }
    .vibe-settings-btn {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 32px;
      padding: 0 10px;
      border: 0;
      border-radius: var(--dsw-radius-md, 12px);
      background: transparent;
      color: var(--dsw-alias-label-tertiary, #adb2b8);
      font: inherit;
      font-size: 13px;
      line-height: 20px;
      cursor: pointer;
      transition: background var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1)),
        color var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1));
    }
    .vibe-settings-btn svg { display: block; flex: 0 0 auto; }
    @media (hover: hover) {
      .vibe-settings-btn:hover {
        background: var(--dsw-alias-interactive-bg-hover, #ffffff14);
        color: var(--dsw-alias-label-primary, #f9fafb);
      }
    }
    .vibe-settings-btn:active { background: var(--dsw-alias-interactive-bg-active, #ffffff24); }
    .vibe-btn:focus-visible,
    .vibe-capnav-btn:focus-visible,
    .vibe-settings-btn:focus-visible,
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
      font-size: 12px;
      line-height: 18px;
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
     * Field / Select / NoticeBar / WarningBar / ErrorBox / Toggle / PanelSettingsButton。
     * **函数名逐字不变**，projects 的调用点无需改动（拼接式构建，函数在同一 factory 作用域里可见）。
     *
     * 全部是函数组件 + React.createElement（无 JSX，未接编译链）；不取数、不发请求、不读宿主服务。
     * 排版 / 颜色走 kernel theme 的 `vibe-` 类名（DSH 设计令牌），本文件不写颜色值。
     */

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
     * 左栏「任务」入口图标（v0.18.0 / R-27）：清单 + 勾选笔触。
     * 与 PanelIcon 同尺寸 / 同笔触（固定 1，选中态不加粗），只用 currentColor，不写死颜色、不引图标包。
     */
    function TasksPanelIcon(props) {
      const size = typeof props.size === 'number' && props.size > 0 ? props.size : 18
      const active = props.active === true
      return h('svg', {
        'data-vibe-studio-tasks-icon': '',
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
        h('rect', { x: 2.2, y: 2.4, width: 2.2, height: 2.2, rx: 0.6 }),
        h('path', { d: 'M6.2 3.5h7.6' }),
        h('rect', { x: 2.2, y: 6.9, width: 2.2, height: 2.2, rx: 0.6 }),
        h('path', { d: 'M6.2 8h7.6' }),
        h('rect', { x: 2.2, y: 11.4, width: 2.2, height: 2.2, rx: 0.6 }),
        h('path', { d: 'M6.2 12.5h7.6' }),
      )
    }

    /**
     * 左栏「UI/UX」入口图标（v0.37.0 / R-51 / 提案 0046）：画框 + 三个图元笔触（示意图 / 画布语义）。
     * 与 PanelIcon / TasksPanelIcon 同尺寸 / 同笔触（固定 1，选中态不加粗），只用 currentColor。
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
            title: '进入新建项目子页（填表 → 计划预览 → 执行日志；页头可切到纳管已有项目）',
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

    /**
     * 工作台面板左下角的「设置」入口（v0.14.0 占位；v0.19.2 起打开设置页）。
     *
     * 由组合根的外壳（`.vibe-shell`）绝对定位在**面板内容区左下角**（不是应用左栏底部）：
     * 图标 + 「设置」文字、无边框的安静按钮，hover 才出底色。
     * 点击切到工作台的设置页（项目级低频内容，例如只读补齐差异）；onClick 由组合根注入，
     * 组件本身不取数、不切页。
     */
    function PanelSettingsButton(props) {
      // 缺回调时用空实现：按钮始终可点（不打开设置页就静默），最多降级不抛。
      const onClick = props !== null && typeof props === 'object' && typeof props.onClick === 'function'
        ? props.onClick
        : () => {}
      return h('div', { className: 'vibe-settings-dock', 'data-vibe-settings-dock': '' },
        h('button', {
          type: 'button',
          className: 'vibe-settings-btn',
          'data-vibe-settings': '',
          title: '打开设置',
          'aria-label': '设置',
          onClick,
        }, h(Icon, { name: 'settings' }), '设置'),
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

    /** 工作台的设置页（v0.19.2 起：面板左下角「设置」按钮打开；项目级低频内容放这里，例如只读补齐差异）。 */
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

    /**
     * 技能副本状态（v0.23.7）：host 只读扫描项目技能落点后的结果（`{ dir, installed, error }`）。
     * 缺字段 / 坏形状给 null（未知）——**不拿 manifest.skills 反推安装状态**，
     * 声明与副本是两件事（副本可手工补齐）；视图只按 host 的扫描结论决定是否提示补齐。
     */
    function normalizeSkillsState(raw) {
      const record = asRecord(raw)
      if (record === undefined) return null
      return {
        dir: asString(record.dir),
        installed: detailStringsOf(record.installed),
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

    // ==== src/client/capabilities/projects/viewmodel/use-dashboard.js ====
    /**
     * dsh-vibe-studio — client ViewModel：主页看板的呈现态与动作
     *
     * 只经 Model 取数（fetchProjects），不直接发网络请求、不碰 DOM（structure.md §3）。
     * 状态机：loading（首次）→ ready | error；刷新时保留旧数据（refreshing），避免闪屏。
     */

    function useDashboard() {
      const [state, setState] = useState({ phase: 'loading', data: null, error: null })
      const abortRef = useRef(null)

      const load = useCallback(async () => {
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
          const data = await fetchProjects(controller === null ? {} : { signal: controller.signal })
          setState({ phase: 'ready', data, error: null })
        } catch (error) {
          if (error !== null && typeof error === 'object' && error.name === 'AbortError') return
          setState((current) => ({ phase: 'error', data: current.data, error }))
        }
      }, [])

      useEffect(() => {
        load()
        return () => {
          const controller = abortRef.current
          if (controller !== null && controller !== undefined && typeof controller.abort === 'function') controller.abort()
        }
      }, [load])

      return { state, reload: load }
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

    /* ---------- 项目工作台（R-28；v0.19.1 起单页 + 差异子页：状态块 / 区块标题 / 待办清单） ----------
     * v0.24.1：上排两栏 = 状态块 + 待办块（待办不再整宽），插件事实块移到「设置」页。 */
    .vibe-ws-section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 8px;
    }
    /* v0.27.0（R-35）：待办块副标题——交代清单只来自「任务」面板，决策 / 差异各有原位。 */
    .vibe-ws-block-sub {
      margin: 0 0 10px;
      color: var(--dsw-alias-label-tertiary, #adb2b8);
      font-size: 12px;
      line-height: 18px;
    }
    .vibe-ws-diff-line {
      margin: 0;
      color: var(--dsw-alias-label-tertiary, #adb2b8);
      font-size: 13px;
      line-height: 20px;
    }
    .vibe-workspace-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
      gap: 12px;
      margin-top: 12px;
      align-items: start;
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
    /* v0.24.1：事实块（设置页）里「标题 + 摘要行」的间距；待办块沿用 .vibe-ws-section-head 的头。 */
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
    .vibe-ws-todos { display: flex; flex-direction: column; gap: 6px; }
    .vibe-ws-todo {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 10px 12px;
      /* v0.25.1：边框加深一档（l1 → l2），避免待办条目和块背景糊在一起（用户反馈「太淡」）。 */
      border: 0.5px solid var(--dsw-alias-border-l2, #ffffff24);
      border-radius: var(--dsw-radius-md, 12px);
      background: var(--dsw-alias-bg-layer-1, #232324);
      font-size: 13px;
      line-height: 20px;
    }
    .vibe-ws-todo-text {
      flex: 1 1 auto;
      min-width: 0;
      overflow-wrap: anywhere;
      color: var(--dsw-alias-label-primary, #f9fafb);
    }
    .vibe-ws-todo-hint {
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      line-height: 16px;
      white-space: nowrap;
    }
    /* v0.28.0（R-36）：待办行内动作（编辑 / 转就绪）与行内编辑表单。 */
    .vibe-ws-todo-actions { display: flex; align-items: center; gap: 6px; margin-left: auto; flex: 0 0 auto; }
    .vibe-ws-todo-line { display: flex; align-items: baseline; gap: 8px; }
    .vibe-ws-todo-confirm {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      padding: 6px 8px;
      border: 0.5px dashed var(--dsw-alias-border-l3, #ffffff29);
      border-radius: var(--dsw-radius-md, 12px);
      color: var(--dsw-alias-label-secondary, #c2c6cc);
      font-size: 12px;
      line-height: 18px;
    }
    .vibe-ws-todo-editor { display: flex; flex-direction: column; gap: 8px; }
    .vibe-ws-todo-editor-fields { display: flex; flex-direction: column; gap: 6px; }
    .vibe-ws-todo-editor-fields .vibe-input { width: 100%; box-sizing: border-box; }
    .vibe-ws-todo-body { min-height: 56px; resize: vertical; font-family: inherit; }
    .vibe-ws-todo-editor-actions { display: flex; gap: 8px; }
    /* v0.25.0（R-33）：待办快捷录入 —— 块头按钮组 / 行内输入 / 超出上限提示。 */
    .vibe-ws-todos-head-actions { display: flex; align-items: center; gap: 8px; }
    .vibe-ws-todo-form {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      margin: 2px 0 8px;
    }
    .vibe-ws-todo-form .vibe-input { flex: 1 1 220px; min-width: 0; }
    .vibe-ws-todo-error {
      flex: 1 1 100%;
      margin: 0;
      color: var(--dsw-alias-state-error-primary, #f25a5a);
      font-size: 12px;
      line-height: 18px;
    }
    .vibe-ws-todo-more {
      margin: 8px 0 0;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 12px;
      line-height: 18px;
    }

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
    `

    registerStyleBlock('projects', PROJECTS_STYLES)

    // ==== src/client/capabilities/projects/view/components.js ====
    /**
     * dsh-vibe-studio — client View：projects 能力专属组件（只负责画出来）
     *
     * v0.16.0（R-22 / 路径 A1）把通用组件（Badge / Icon / PanelIcon / EmptyState / Field / Select /
     * NoticeBar / WarningBar / ErrorBox / Toggle / PanelSettingsButton）上移到 kernel/ui.js；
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

      if (!usable) {
        return h('div', { className: 'vibe-field-hint', 'data-vibe-config': 'project-parent' },
          '当前页面没有拿到插件配置表单（宿主没有提供服务）；工作台其余功能不受影响。')
      }

      const status = configStatusOf(snapshot)
      const saved = configParentOf(snapshot)
      const value = draft === null ? saved : draft
      const writable = snapshot !== null && snapshot !== undefined && snapshot.writable === true
      const disabled = busy || !writable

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
      )
    }

    // ==== src/client/capabilities/projects/view/dashboard-panel.js ====
    /**
     * dsh-vibe-studio — client View：主页看板面板
     *
     * 纯展示：取数与刷新由 StudioPanel 的 useDashboard 注入（props.dashboard），
     * 本组件只渲染卡片 / 空态 / 错误态与一个入口按钮（v0.14.0 起「新建项目」合并了「纳管已有项目」，
     * 纳管在创建子页的页头模式切换里）。
     * 排版 / 颜色走 theme.js 的 `vibe-` 类名（DSH 设计令牌），组件里不写颜色值。
     */
    function DashboardPanel(props) {
      const dashboard = props.dashboard
      const state = dashboard.state
      const reload = dashboard.reload

      const data = state.data
      const loading = state.phase === 'loading'
      const refreshing = state.phase === 'refreshing'
      const failure = state.error !== null && state.error !== undefined ? state.error : null
      const emptyKind = data === null ? null : emptyKindOf(data)

      const header = h('div', { className: 'vibe-head' },
        h('div', { className: 'vibe-heading' },
          h('h2', { className: 'vibe-title' }, 'Vibe Studio'),
          h('p', { className: 'vibe-subtitle' }, '看见、创建、纳管由 Vibe Studio 管理的 vibe coding 项目。'),
        ),
        h('div', { className: 'vibe-actions' },
          h('button', {
            type: 'button',
            className: buttonClass('secondary'),
            disabled: loading || refreshing,
            onClick: reload,
            title: '重新扫描项目目录',
          }, h(Icon, { name: 'refresh' }), refreshing ? '刷新中…' : '刷新'),
          h('button', {
            type: 'button',
            className: buttonClass('primary'),
            title: '进入新建项目子页（页头可切到「纳管已有项目」）',
            onClick: props.onCreate,
          }, h(Icon, { name: 'plus' }), '新建项目'),
        ),
      )

      const metaLine = data === null
        ? null
        : h('div', { className: 'vibe-meta' },
          data.parent === null
            ? (data.projects.length > 0
              ? '未配置扫描目录（config.projectParent；可在「插件」页配置）；下面是最近创建 / 纳管的项目'
              : '未配置扫描目录（config.projectParent；可在「插件」页配置）')
            : '扫描目录：' + data.parent,
          data.projects.length > 0 ? ' · ' + data.projects.length + ' 个项目' : '',
        )

      let body
      if (data === null && failure !== null) {
        body = h('div', { className: 'vibe-error', role: 'alert' },
          h('p', { className: 'vibe-error-title' }, '读不到项目清单'),
          h('p', { className: 'vibe-error-body' }, errorMessageOf(failure, '读取项目清单失败。')),
          h('p', { className: 'vibe-error-hint' }, errorHintOf(failure)),
          h('div', { className: 'vibe-footer' },
            h('button', { type: 'button', className: buttonClass('secondary'), onClick: reload }, '重试'),
          ),
        )
      } else if (data === null) {
        body = h('div', { className: 'vibe-loading', role: 'status', 'aria-live': 'polite' }, '正在读取项目清单…')
      } else if (emptyKind !== null) {
        body = h(EmptyState, { kind: emptyKind, onCreate: props.onCreate })
      } else {
        body = h('ul', { className: 'vibe-grid', 'aria-label': '项目列表' },
          data.projects.map((project) => h(ProjectCard, { key: project.path, project, onOpen: props.onOpen })),
        )
      }

      const warnings = data === null ? null : h(WarningBar, { warnings: data.warnings })
      const notice = asString(props.notice) === '' ? null : h(NoticeBar, { tone: 'ok' }, props.notice)

      const stale = data !== null && failure !== null
        ? h('div', { className: 'vibe-stale', role: 'status' },
          '刷新失败：' + errorMessageOf(failure) + '（下面是上一次的结果）',
        )
        : null

      return h('div', { className: 'vibe-root', 'data-vibe-studio-home': '' },
        h('div', { className: 'vibe-page' },
          header,
          metaLine,
          notice,
          warnings,
          stale,
          h('div', { className: 'vibe-body' }, body),
        ),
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

    // ==== src/client/capabilities/projects/view/workspace-panel.js ====
    /**
     * dsh-vibe-studio — client View：项目工作台（R-28；v0.19.1 起单页 + 差异子页）
     *
     * 工作台**只有一个主页**（没有页内 tab）：页头 → 项目状态（AI 维护）/ 待办（v0.24.1 起同排两栏；
     * 待办由 host 一处聚合，直接显示）。**插件事实与补齐差异都不在主页**：面板左下角「设置」按钮打开
     * **设置页**（v0.19.2 起放补齐差异、v0.24.1 起插件事实也从主页移入；只读）。两页共用同一个
     * useProjectDetail 状态，切页不重新请求。
     *
     * 全部是展示：数据来自 host 只读路由 GET /projects/item，状态库只读；写盘仍在纳管子页（INV-5 / D24）。
     * 不重算待办口径、不重新实现技能落点（INV-1）；排版 / 颜色走 theme.js 的 vibe- 类名（D22 令牌）。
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
      if (skillState === 'missing') {
        nodes.push(h('div', { className: 'vibe-ws-hint' },
          h('span', null, '项目里还没有 project-status 技能（内容资产），状态库暂时没人维护。'),
          h('button', {
            type: 'button',
            className: buttonClass('secondary'),
            onClick: () => {
              if (typeof props.onAdopt === 'function') props.onAdopt()
            },
          }, '去纳管子页补齐技能'),
        ))
      }
      return h('div', {
        className: 'vibe-ws-block',
        'data-vibe-workspace-status': status === null ? (statusError === '' ? 'empty' : 'error') : 'ready',
      }, nodes)
    }

    /**
     * 待办块（v0.24.1 起在右栏，与状态块同排）：host 算好的单一清单；
     * 这里只画，不重排、不增删。
     *
     * v0.25.0（R-33）：块头加「＋ 新建待办」——就地录标题 → 组合根注入的 onCreateTodo
     * 建一张 **backlog** 任务并绑定当前项目（单一台账 D27，不新增存储 / 路由）→ 成功后重拉详情。
     * 只判「有没有填」（INV-1）；标题长度等由 host 校验。backlog 不自动派单（D28 不变）。
     *
     * v0.27.0（R-35）：待办 = 任务面板的只读投影（backlog / review / ready）；块头加副标题
     * 交代事实源，状态库决策与补齐差异不再进清单（它们分别在左侧状态块与设置页，各有原位）。
     *
     * v0.28.0（R-36）：行内动作——「编辑」就地改标题 / 正文（只带变化字段，走 tasks update）；
     * 「转就绪」二次确认后走 tasks move（就绪 = 派单队列：自动派单开启时约 0.5s 后可开跑）。
     * 三个回调都由组合根注入（能力之间零 import）；revision 来自待办条目，编辑正文时再取单条任务。
     * 只判「有没有填 / 有没有改」（INV-1）；长度与枚举仍由 host 判定；409 统一「已刷新」且草稿不合并。
     */
    function WorkspaceTodos(props) {
      const todos = props.todos
      const items = todos === null || todos === undefined ? [] : todos.items
      const hidden = todos !== null && todos !== undefined && typeof todos.hidden === 'number' && todos.hidden > 0
        ? todos.hidden
        : 0
      const canAdd = typeof props.onCreateTodo === 'function'
      const canEdit = typeof props.onReadTodo === 'function' && typeof props.onSaveTodo === 'function'
      const canMove = typeof props.onMoveTodo === 'function'
      const [adding, setAdding] = useState(false)
      const [title, setTitle] = useState('')
      const [pending, setPending] = useState(false)
      const [error, setError] = useState('')
      // v0.28.0（R-36）：行内编辑 / 转就绪的本地状态（都不外抛，失败只提示 + 重拉）。
      const [editingId, setEditingId] = useState('')
      const [editingTask, setEditingTask] = useState(null)
      const [draft, setDraft] = useState({ title: '', body: '' })
      const [readingId, setReadingId] = useState('')
      const [saving, setSaving] = useState(false)
      const [movingId, setMovingId] = useState('')
      const [confirmingId, setConfirmingId] = useState('')
      const [notice, setNotice] = useState('')
      const [actionError, setActionError] = useState('')
      const reload = () => {
        if (typeof props.onCreated === 'function') props.onCreated()
      }
      const closeEditor = () => {
        setEditingId('')
        setEditingTask(null)
        setDraft({ title: '', body: '' })
      }
      /** 409 / 磁盘被外部写：只提示「已刷新」，不合并草稿（与任务面板同口径）。 */
      const conflictOf = (failure) => {
        const code = failure !== null && typeof failure === 'object' && typeof failure.code === 'string' ? failure.code : ''
        return code === 'TASK_REVISION_CONFLICT' || code === 'STORE_STALE'
      }
      const reset = () => {
        setAdding(false)
        setTitle('')
        setError('')
      }
      const submit = () => {
        const text = asString(title).trim()
        if (text === '') {
          setError('先填一句待办标题。')
          return
        }
        if (pending) return
        setPending(true)
        setError('')
        Promise.resolve(props.onCreateTodo({ title: text, path: asString(props.path) }))
          .then(() => {
            setPending(false)
            reset()
            reload()
          })
          .catch((failure) => {
            setPending(false)
            setError(errorMessageOf(failure))
          })
      }
      const startEdit = (item) => {
        if (canEdit !== true || readingId !== '' || saving) return
        setActionError('')
        setNotice('')
        setConfirmingId('')
        setReadingId(item.taskId)
        setEditingId(item.taskId)
        setEditingTask(null)
        Promise.resolve(props.onReadTodo({ taskId: item.taskId }))
          .then((task) => {
            setEditingTask(task)
            setDraft(todoDraftOf(task))
          })
          .catch((failure) => {
            closeEditor()
            setActionError(errorMessageOf(failure))
          })
          .then(() => setReadingId(''))
      }
      const saveEdit = () => {
        if (saving || editingTask === null) return
        const issues = todoFormIssues(draft)
        if (issues.length > 0) {
          setActionError(issues[0].message)
          return
        }
        const patch = todoPatchOf(draft, editingTask)
        if (patch === null) {
          closeEditor()
          setNotice('没有改动。')
          return
        }
        setSaving(true)
        setActionError('')
        Promise.resolve(props.onSaveTodo({ taskId: editingTask.id, revision: editingTask.revision, patch }))
          .then(() => {
            setSaving(false)
            closeEditor()
            setNotice('已保存任务内容。')
            reload()
          })
          .catch((failure) => {
            setSaving(false)
            if (conflictOf(failure)) {
              closeEditor()
              setNotice('该任务已被修改，已刷新。')
              reload()
              return
            }
            setActionError(errorMessageOf(failure))
          })
      }
      const askReady = (item) => {
        setActionError('')
        setNotice('')
        closeEditor()
        setConfirmingId(item.taskId)
      }
      const confirmReady = (item) => {
        if (canMove !== true || movingId !== '') return
        if (!(typeof item.revision === 'number' && item.revision > 0)) {
          setActionError('读不到任务版本（revision），请刷新工作台后重试。')
          return
        }
        setMovingId(item.taskId)
        setConfirmingId('')
        setActionError('')
        Promise.resolve(props.onMoveTodo({ taskId: item.taskId, revision: item.revision, statusGroup: 'ready' }))
          .then(() => {
            setMovingId('')
            setNotice('已转就绪。就绪列是派单队列：若没开跑，可能是并发上限已满 / 同项目已有会话 / 派单已暂停 / 任务没关联项目。')
            reload()
          })
          .catch((failure) => {
            setMovingId('')
            if (conflictOf(failure)) {
              setNotice('该任务已被修改，已刷新。')
              reload()
              return
            }
            setActionError(errorMessageOf(failure))
          })
      }
      const rowOf = (item) => {
        const meta = todoMetaOf(item)
        const editing = editingId === item.taskId
        const confirming = confirmingId === item.taskId
        const moving = movingId === item.taskId
        const showActions = canEdit === true || canMove === true
        return h('div', { key: item.id, className: 'vibe-ws-todo', 'data-vibe-todo': item.kind, 'data-vibe-todo-id': item.taskId },
          h('div', { className: 'vibe-ws-todo-line' },
            h(Badge, { tone: meta.tone }, meta.label),
            h('span', { className: 'vibe-ws-todo-text' }, todoTextOf(item)),
            meta.hint === '' ? null : h('span', { className: 'vibe-ws-todo-hint' }, meta.hint),
            showActions !== true
              ? null
              : h('div', { className: 'vibe-ws-todo-actions' },
                canEdit === true && editing !== true
                  ? h('button', {
                    type: 'button',
                    className: buttonClass('secondary'),
                    'data-vibe-todo-edit': item.taskId,
                    title: '就地改标题 / 正文（更多字段去「任务」面板）',
                    disabled: saving || readingId !== '',
                    onClick: () => startEdit(item),
                  }, '编辑')
                  : null,
                canMove === true && todoCanMoveReady(item) && confirming !== true
                  ? h('button', {
                    type: 'button',
                    className: buttonClass('secondary'),
                    'data-vibe-todo-ready': item.taskId,
                    title: '转到「就绪」：就绪列是派单队列，自动派单开启时 DSH 会很快开始做',
                    disabled: movingId !== '',
                    onClick: () => askReady(item),
                  }, moving === true ? '转就绪中…' : '转就绪')
                  : null,
              ),
          ),
          confirming !== true
            ? null
            : h('div', { className: 'vibe-ws-todo-confirm', 'data-vibe-todo-confirm': item.taskId },
              h('span', null, '转到就绪？就绪列会被自动派单给 DSH（受并发上限 / 同项目互斥 / 暂停约束）。'),
              h('button', {
                type: 'button',
                className: buttonClass('primary'),
                'data-vibe-todo-confirm-yes': item.taskId,
                disabled: movingId !== '',
                onClick: () => confirmReady(item),
              }, '确认转就绪'),
              h('button', {
                type: 'button',
                className: buttonClass('secondary'),
                'data-vibe-todo-confirm-cancel': item.taskId,
                onClick: () => setConfirmingId(''),
              }, '取消'),
            ),
          editing !== true
            ? null
            : h('div', { className: 'vibe-ws-todo-editor', 'data-vibe-todo-editor': item.taskId },
              readingId === item.taskId
                ? h('p', { className: 'vibe-field-hint', 'data-vibe-todo-editor-loading': '' }, '正在读取任务内容…')
                : h('div', { className: 'vibe-ws-todo-editor-fields' },
                  h('input', {
                    type: 'text',
                    className: 'vibe-input',
                    value: draft.title,
                    placeholder: '任务标题',
                    'data-vibe-todo-edit-title': '',
                    disabled: saving,
                    onChange: (event) => {
                      const value = asString(event === undefined ? '' : event.target === undefined ? '' : event.target.value)
                      setDraft((current) => ({ title: value, body: current.body }))
                    },
                    onKeyDown: (event) => {
                      if (event === undefined) return
                      if (event.key === 'Escape') closeEditor()
                    },
                  }),
                  h('textarea', {
                    className: 'vibe-input vibe-ws-todo-body',
                    rows: 3,
                    value: draft.body,
                    placeholder: '任务正文（可留空）',
                    'data-vibe-todo-edit-body': '',
                    disabled: saving,
                    onChange: (event) => {
                      const value = asString(event === undefined ? '' : event.target === undefined ? '' : event.target.value)
                      setDraft((current) => ({ title: current.title, body: value }))
                    },
                  }),
                  h('p', { className: 'vibe-field-hint' },
                    '这里只改标题 / 正文；优先级、标签、项目关联去「任务」面板的详情抽屉改。'),
                  h('div', { className: 'vibe-ws-todo-editor-actions' },
                    h('button', {
                      type: 'button',
                      className: buttonClass('primary'),
                      'data-vibe-todo-save': '',
                      disabled: saving || readingId !== '',
                      onClick: saveEdit,
                    }, saving === true ? '保存中…' : '保存'),
                    h('button', {
                      type: 'button',
                      className: buttonClass('secondary'),
                      'data-vibe-todo-edit-cancel': '',
                      disabled: saving,
                      onClick: closeEditor,
                    }, '取消'),
                  ),
                ),
            ),
        )
      }
      const nodes = []
      if (asString(props.todosError) !== '') nodes.push(h(NoticeBar, null, props.todosError))
      if (notice !== '') nodes.push(h(NoticeBar, { 'data-vibe-todo-notice': '' }, notice))
      if (actionError !== '') {
        nodes.push(h('p', { className: 'vibe-ws-todo-error', role: 'alert', 'data-vibe-todo-action-error': '' }, actionError))
      }
      if (items.length === 0) {
        nodes.push(h('div', { className: 'vibe-ws-empty' },
          '这个项目还没有任务：点右上「＋ 新建待办」记一条自己的；「任务」面板里本项目的待办 / 待复核 / 就绪也会出现在这里。'))
      } else {
        nodes.push(h('div', { className: 'vibe-ws-todos', 'data-vibe-workspace-todos': String(items.length) }, items.map(rowOf)))
      }
      if (hidden > 0) {
        nodes.push(h('p', { className: 'vibe-ws-todo-more', 'data-vibe-todo-hidden': String(hidden) },
          '还有 ' + String(hidden) + ' 条待办没展示，去「任务」面板看全部。'))
      }
      const total = items.length + hidden
      return h('div', { className: 'vibe-ws-block', 'data-vibe-workspace-panel': 'todos' },
        h('div', { className: 'vibe-ws-section-head' },
          h('h3', { className: 'vibe-section-title' }, '待办'),
          h('div', { className: 'vibe-ws-todos-head-actions' },
            h(Badge, {
              tone: total === 0 ? 'muted' : 'ok',
              title: '本项目任务：自己记的待办 + 待复核 + 就绪（全部来自「任务」面板）',
            }, String(total) + ' 项'),
            canAdd !== true || adding === true
              ? null
              : h('button', {
                type: 'button',
                className: buttonClass('secondary'),
                'data-vibe-todo-add': '',
                title: '新建一条待办：自动绑定当前项目，存为任务面板「待办」列（不会自动派给 DSH）',
                onClick: () => {
                  setError('')
                  setAdding(true)
                },
              }, '＋ 新建待办'),
          ),
        ),
        // v0.27.0（R-35）：副标题交代事实源——待办是任务面板的投影，决策 / 差异不在这里（各有原位）。
        h('p', { className: 'vibe-ws-block-sub', 'data-vibe-todos-sub': '' },
          '本项目任务：待办 / 待复核 / 就绪，全部来自「任务」面板（决策见左侧状态块，补齐差异在设置页）。'),
        adding === true
          ? h('div', { className: 'vibe-ws-todo-form', 'data-vibe-todo-form': '' },
            h('input', {
              type: 'text',
              className: 'vibe-input',
              value: title,
              placeholder: '记一条待办…（回车保存）',
              'data-vibe-todo-input': '',
              disabled: pending,
              onChange: (event) => setTitle(asString(event === undefined ? '' : event.target === undefined ? '' : event.target.value)),
              onKeyDown: (event) => {
                if (event === undefined) return
                if (event.key === 'Enter') {
                  event.preventDefault()
                  submit()
                } else if (event.key === 'Escape') {
                  reset()
                }
              },
            }),
            h('button', {
              type: 'button',
              className: buttonClass('primary'),
              disabled: pending,
              'data-vibe-todo-submit': '',
              onClick: submit,
            }, pending === true ? '保存中…' : '保存'),
            h('button', {
              type: 'button',
              className: buttonClass('secondary'),
              disabled: pending,
              onClick: reset,
            }, '取消'),
            error === '' ? null : h('p', { className: 'vibe-ws-todo-error', role: 'alert', 'data-vibe-todo-error': '' }, error),
          )
          : null,
        nodes)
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
     * 项目工作台主页（单页）：状态 / 待办两栏（v0.24.1 起）；插件事实与补齐差异都在「设置」页。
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
        ? '读取项目状态与待办…'
        : (manifest !== null && manifest.displayName !== '' ? manifest.displayName : detail.dirName) +
          '（' + (manifest !== null && manifest.id !== '' ? manifest.id : '未纳管') + '）'

      const header = h(WorkspaceHeader, {
        title: '项目工作台',
        subtitle,
        onBack: props.onBack,
        backLabel: '返回看板',
        onRefresh: detailSource.reload,
        refreshTitle: '重新读取项目状态、待办与差异（只读）',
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
            // v0.37.0（R-51 / 提案 0046）：界面示意图搬成左栏独立入口「UI/UX」，工作台不再有二级页按钮
            // （面板之间没有跳转服务，留着就是死入口）。
          ),
          // v0.24.1：上排两栏 = 左「项目状态」+ 右「待办」；插件事实整块移入「设置」页。
          h('div', { className: 'vibe-workspace-grid', 'data-vibe-workspace-panel': 'overview' },
            h(StatusBlock, {
              status: detail.status,
              statusError: detail.statusError,
              stale: statusStaleOf(detail.status, manifest),
              skillState: statusSkillStateOf(detail),
              onAdopt: () => props.onAdopt(detail.path, [STATUS_SKILL_ID]),
            }),
            h(WorkspaceTodos, {
              todos: detail.todos,
              todosError: detail.todosError,
              path: detail.path,
              onCreateTodo: props.onCreateTodo,
              // v0.28.0（R-36）：行内编辑 / 转就绪的回调（组合根注入；缺注入时行上不出现动作按钮）。
              onReadTodo: props.onReadTodo,
              onSaveTodo: props.onSaveTodo,
              onMoveTodo: props.onMoveTodo,
              onCreated: detailSource.reload,
            }),
          ),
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
     * 工作台的设置页（v0.19.2）：面板左下角「设置」按钮打开。
     *
     * 低频 / 项目级内容放这里：**插件事实**（manifest 元信息，v0.24.1 起从主页移入）+
     * **只读补齐差异**（统计 / 文件树 / manifest 与 git 动作 / 警告）+ 「去纳管子页补齐」。
     * 设置页是全局入口，没选中项目时给「先在项目卡打开项目」的提示。
     * 复用工作台同一份 detail（不额外请求）；设置页不写盘（写盘仍在纳管子页确认后）。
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
        : '工作台设置：项目级低频内容放在这里'

      const header = h(WorkspaceHeader, {
        title: '设置',
        subtitle,
        onBack: hasProject ? props.onBackWorkspace : props.onBackHome,
        backLabel: hasProject ? '返回工作台' : '返回看板',
        onRefresh: detailSource.reload,
        refreshTitle: '重新读取项目详情与补齐差异（只读）',
        loading,
        refreshing,
      })

      let body
      if (!hasProject) {
        body = h('div', null,
          h(NoticeBar, null, '还没有选中项目：回工作台主页点一张项目卡打开项目，设置里会显示它的插件事实与补齐差异预览。'),
          h('div', { className: 'vibe-ws-section', 'data-vibe-settings-project': '0' },
            h('div', { className: 'vibe-ws-section-head' },
              h('h3', { className: 'vibe-section-title' }, '项目级工具'),
              h(Badge, { tone: 'muted' }, '需要先打开项目'),
            ),
            h('p', { className: 'vibe-ws-diff-line' },
              '插件事实（manifest 元信息）、补齐差异（只读预览）、技能补齐等按项目生效的内容都放在这里，不会写盘。'),
          ),
        )
      } else if (detail === null && failure !== null) {
        body = h(WorkspaceFailure, { failure, onRetry: detailSource.reload, onBack: props.onBackWorkspace, backLabel: '返回工作台' })
      } else if (detail === null) {
        body = h('div', { className: 'vibe-loading', role: 'status', 'aria-live': 'polite' }, '正在读取项目详情…')
      } else {
        const canAdopt = detail.plan !== null && detail.plan !== undefined
        body = h('div', null,
          workspaceBarsOf(detail, failure),
          // v0.24.1：插件事实整块从工作台主页移到这里（补齐差异上方）。
          h('div', { className: 'vibe-ws-section', 'data-vibe-settings-facts-section': '' },
            h(WorkspaceFacts, { detail, stateMeta: detailStateOf(detail), templates: props.templates }),
          ),
          // R-34（提案 0034）：项目 MCP 分配（全局 MCP 行按项目白名单收窄；只写 .vibe-studio/mcp.json）。
          h(McpSection, { panel: props.mcp }),
          h(DetailDiffSection, { detail }),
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
            onChange: (value) => wizard.setField('template', value),
          }),
          h(SkillPicker, {
            skills: filterSkillsForTemplate(props.skills, form.template),
            selected: form.skills,
            label: '技能（可选）',
            hint: '技能按模板落点复制进项目（文件零覆盖）；Obsidian 模板额外建 .dsh/skills 相对链接。',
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
            h('span', { className: 'vibe-summary-value' }, '将写入 ' + String(stats.write) + ' 个，跳过 ' + String(stats.skip) + ' 个（含技能与链接；零覆盖）'),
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
            hint: '按模板落点补齐技能文件（已有文件零覆盖）；已有 manifest 时默认不改 manifest，勾选合并才写 skills。',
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
          : '（含技能与链接；零覆盖）')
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
     * 六页（主页看板 / 创建 / 纳管 / 项目工作台 / 功能图 / 设置）注册进 client kernel 的页面表；
     * hooks 在组合根里调用，本文件只做「page id → 渲染」的映射，不取数、不发请求。
     * **接线纪律**：组合根的 pageProps 新增字段后必须在这里显式传给对应组件——
     * 这一层漏传不会报错，只会让按钮点了没反应（v0.23.4 的 onModules 就是这么漏的）。
     */
    const PROJECT_PAGES = [
      {
        id: PAGE_HOME,
        render: (props) => h(DashboardPanel, {
          dashboard: props.dashboard,
          notice: props.notice,
          onCreate: props.onCreate,
          onOpen: props.onOpen,
        }),
      },
      {
        id: PAGE_CREATE,
        render: (props) => h(CreatePanel, {
          wizard: props.wizard,
          onBack: props.onBack,
          onAdopt: props.onAdopt,
          templates: props.templates,
          skills: props.skills,
        }),
      },
      {
        id: PAGE_ADOPT,
        render: (props) => h(AdoptPanel, {
          wizard: props.adopt,
          candidates: props.candidates,
          templates: props.templates,
          skills: props.skills,
          configuredParent: props.configuredParent,
          onRescan: props.onRescan,
          onCreate: props.onCreate,
          onBack: props.onBack,
        }),
      },
      {
        // v0.19.0（R-28）：详情子页升级为项目工作台（单页）；v0.19.1 起去掉页内 tab。
        id: PAGE_WORKSPACE,
        render: (props) => h(WorkspacePanel, {
          detail: props.detail,
          templates: props.templates,
          onBack: props.onBack,
          onAdopt: props.onAdoptFor,
          // v0.23.4 修：这一层漏传 onModules，入口按钮的 onClick 是 undefined —— 点了没反应。
          onModules: props.onModules,
          // v0.25.0（R-33）：待办块「＋ 新建待办」的写操作由组合根注入（同一纪律：漏传 = 按钮点了没反应）。
          onCreateTodo: props.onCreateTodo,
          // v0.28.0（R-36）：待办行内动作（编辑 / 转就绪）同样只经组合根注入；缺注入时按钮直接不渲染（降级，不报错）。
          onReadTodo: props.onReadTodo,
          onSaveTodo: props.onSaveTodo,
          onMoveTodo: props.onMoveTodo,
        }),
      },
      {
        // v0.23.0（R-29 段二）：功能图页——只读渲染项目内 `.vibe-studio/modules.json`（无依赖连线）。
        id: PAGE_MODULES,
        render: (props) => h(ModulesPanel, {
          detail: props.detail,
          onBack: props.onBackWorkspace,
        }),
      },
      {
        // v0.19.2（R-28 修正）：面板左下角「设置」打开的设置页；项目级低频内容（补齐差异）放这里。
        id: PAGE_SETTINGS,
        render: (props) => h(WorkspaceSettingsPanel, {
          detail: props.detail,
          // v0.24.1：插件事实移入设置页，模板行的展示名要用清单里的 templates（漏传只会退化成 id）。
          templates: props.templates,
          onAdopt: props.onAdoptFor,
          onBackHome: props.onBack,
          onBackWorkspace: props.onBackWorkspace,
          // R-34：MCP 区块的状态与动作由组合根注入（漏传 = 区块不出现 / 按钮点了没反应）。
          mcp: props.mcp,
        }),
      },
    ]

    for (const page of PROJECT_PAGES) registerPage(page)
    setDefaultPage(PAGE_HOME)

    // 能力元数据（v0.16.0；v0.18.0 起带 panel）：projects 只属于工作台面板，home 仍是主页。
    // 工作台 / 任务各自是独立 main 面板，单能力面板不渲染壳内导航（R-27）。
    registerCapability({
      id: 'projects',
      label: '项目',
      order: 10,
      panel: PANEL_KEY,
      home: PAGE_HOME,
      pages: [PAGE_HOME, PAGE_CREATE, PAGE_ADOPT, PAGE_WORKSPACE, PAGE_MODULES, PAGE_SETTINGS],
    })

    // ==== src/client/capabilities/tasks/constants.js ====
    /**
     * dsh-vibe-studio — tasks 能力：页面 id、canonical 路径与看板文案
     *
     * 页面 id 只在工作台面板内分页用（左栏仍只有一个「工作台」入口）。
     * 列的显示顺序与中文文案在**呈现层**（本文件），状态组的合法性与判定在 host model（INV-1）；
     * client 不重新实现枚举校验，只做「未知值回落」。
     */

    /** 任务页 id（注册进 client kernel 的页面表）。 */
    const PAGE_TASKS = 'tasks'

    /** 相对插件路由基址的 canonical 路径（与 host task operation 一一对应）。 */
    const TASKS_PATHS = {
      list: '/tasks',
      item: '/tasks/item',
      create: '/tasks/operations/create',
      update: '/tasks/operations/update',
      move: '/tasks/operations/move',
      delete: '/tasks/operations/delete',
      restore: '/tasks/operations/restore',
      // v0.17.0（R-26）：派单（建会话 + 投递简报）与全局暂停开关
      handoff: '/tasks/operations/handoff',
      dispatch: '/tasks/operations/dispatch',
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

    /** 派单会话结果归一化（200 也算成功；delivered=false 表示会话建成但简报投递失败）。 */
    function normalizeHandoffSession(raw) {
      const record = asRecord(raw)
      if (record === undefined) {
        return { delivered: false, sessionId: '', code: '', message: '' }
      }
      return {
        delivered: record.delivered === true,
        sessionId: asString(record.sessionId),
        code: asString(record.code),
        message: asString(record.message),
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
      return {
        title: asString(task.title),
        body: asString(task.body),
        statusGroup: taskStatusGroupOf(task.statusGroup),
        priority: taskPriorityOf(task.priority),
        labels: task.labels.join(', '),
        projectPath: task.projectPath === null ? '' : asString(task.projectPath),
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
                      : verb
      const field = asString(activity.field)
      const from = STATUS_LABELS[asString(activity.from)] ?? asString(activity.from)
      const to = STATUS_LABELS[asString(activity.to)] ?? asString(activity.to)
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
      })
      const abortRef = useRef(null)
      const pollBusyRef = useRef(false)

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
        pollIntervalMs,
        reload: () => load(),
        create,
        update,
        move,
        remove,
        restore,
        handoff,
        setPaused,
        openTask,
        closeTask,
        clearNotice,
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
      flex: 0 0 176px;
      flex-direction: column;
      gap: 6px;
      width: 176px;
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

    // ==== src/client/capabilities/tasks/view/task-detail.js ====
    /**
     * dsh-vibe-studio — tasks 能力 View：详情抽屉（页内，不开新宿主座位）
     *
     * 纯展示 + 受控字段：草稿由 TaskBoardPanel 持有；本组件只报告用户的新值。
     * 字段：标题 / 正文（textarea，white-space: pre-wrap）/ 优先级 / 标签 / 项目 / 状态组 /
     * 活动时间线（最近 10 条，来自 GET /tasks/item）/ 删除（软删）与恢复 / 关闭。
     * v0.17.0（R-26）：「交给 DSH」派单按钮（未关联项目 / 已删除时禁用并说明）、
     * 投递失败兜底（会话已创建但简报失败）、「会话」小节（最近 sessionId + 打开会话）。
     * 不写颜色值、不发请求（动作由 ViewModel / 组合根经 props 注入）。
     */

    function TaskDetail(props) {
      const task = props.task
      const draft = props.draft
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
      const field = (label, control) => h('div', { className: 'vibe-task-field' },
        h('span', { className: 'vibe-field-label' }, label),
        control,
      )
      return h('aside', {
        className: 'vibe-task-drawer',
        'data-vibe-task-drawer': task.id,
        role: 'dialog',
        'aria-label': '任务详情：' + (task.title === '' ? '未命名任务' : task.title),
      },
        h('div', { className: 'vibe-task-drawer-head' },
          h('h3', { className: 'vibe-task-drawer-title' }, deleted ? '任务详情（已删除）' : '任务详情'),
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
          spellCheck: false,
          autoComplete: 'off',
          onChange: (event) => props.onChange('title', taskEventValueOf(event)),
        })),
        field('正文（纯文本）', h('textarea', {
          className: 'vibe-task-body-input',
          'data-vibe-task-field': 'body',
          value: draft.body,
          disabled: deleted,
          rows: 5,
          placeholder: '补充上下文、验收标准、链接…',
          onChange: (event) => props.onChange('body', taskEventValueOf(event)),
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
            onChange: (event) => props.onMove(task, taskEventValueOf(event)),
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
        field('项目', h('select', {
          className: 'vibe-select',
          'data-vibe-task-field': 'project',
          value: draft.projectPath,
          disabled: deleted,
          onChange: (event) => props.onChange('projectPath', taskEventValueOf(event)),
        }, projectOptions.map((option) => h('option', { key: option.value, value: option.value }, option.label)))),
        h('div', { className: 'vibe-task-handoff' },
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
          deleted
            ? h('button', { type: 'button', className: buttonClass('primary'), 'data-vibe-task-restore': '', onClick: props.onRestore }, '恢复')
            : h('button', { type: 'button', className: buttonClass('primary'), 'data-vibe-task-save': '', onClick: props.onSave }, '保存修改'),
          deleted
            ? null
            : h('button', { type: 'button', className: buttonClass('secondary'), 'data-vibe-task-delete': '', onClick: props.onDelete }, '删除'),
        ),
        h('div', { className: 'vibe-task-field', 'data-vibe-task-sessions': latestSessionId },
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
        h('div', { className: 'vibe-task-field' },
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
            onClose: source.closeTask,
          })
          : null,
      )
    }

    // ==== src/client/capabilities/tasks/pages.js ====
    /**
     * dsh-vibe-studio — tasks 能力：页面注册（client）+ 能力元数据
     *
     * 任务页把 useTasks 收在 TaskBoardPanel 内部；本文件只做「page id → 渲染」映射与
     * 能力注册。v0.18.0（R-27）起任务拥有自己的左栏入口与 main 面板，
     * panel = TASKS_PANEL_KEY，不再挂在工作台的壳内导航里。
     */
    const TASKS_PAGES = [
      {
        id: PAGE_TASKS,
        // 组合根把既有 uiWorkspace 适配成 openSession 注入（v0.17.0 派单「打开会话」用）。
        render: (props) => {
          const tasks = props.tasks !== null && typeof props.tasks === 'object' ? props.tasks : {}
          return h(TaskBoardPanel, { projects: props.projects, openSession: tasks.openSession })
        },
      },
    ]

    for (const page of TASKS_PAGES) registerPage(page)
    registerCapability({ id: 'tasks', label: '任务', order: 20, panel: TASKS_PANEL_KEY, home: PAGE_TASKS, pages: [PAGE_TASKS] })

    // ==== src/client/capabilities/sketches/constants.js ====
    /**
     * dsh-vibe-studio — sketches 能力：常量（client）
     *
     * 只放「页面 / 路由 / 存储约定 / 交互阈值」这类取值，不放规则：
     * 契约词表与校验在 model/sketch-contract.js（唯一实现源），布局投影在 model/projection.js。
     * v0.37.0（R-51 / 提案 0046）起本能力是 D38 的**模式级**入口：panel = 独立左栏面板
     * （`SKETCHES_PANEL_KEY` / 入口「UI/UX」），有自己的数据与工作流，不再挂在工作台二级页。
     */

    /** 能力 id（与 host 能力 id / 路由前缀同名）。 */
    const SKETCHES_CAPABILITY_ID = 'sketches'

    /** 能力导航文案（单能力面板不渲染壳内导航；保留给能力注册表与探针）。 */
    const SKETCHES_LABEL = '示意图'

    /** 能力 home 页 id（示意图面板唯一页面：清单 ↔ 编辑 ↔ 预览）。 */
    const PAGE_SKETCHES = 'sketches'

    /**
     * 切草稿 / 切项目前的二次确认目标种类（v0.37.0 / R-51 / 提案 0046）：
     * 有未保存修改时先问一句，确认后才丢草稿；同在编辑会话里（`pendingSwitch`）。
     */
    const SKETCH_SWITCH_KIND_SKETCH = 'sketch'
    const SKETCH_SWITCH_KIND_PROJECT = 'project'

    /** canonical 路由（相对 <base>/sketches）：读面两条 + 写面一条。 */
    const SKETCH_API_SUFFIX = {
      list: '',
      item: '/item',
      save: '/operations/save',
    }

    /** 项目内存储目录（相对项目根；与 host model 同一约定，D40 / INV-5 例外）。 */
    const SKETCH_STORE_DIR = '.vibe-studio/sketch'

    /** 上限（与 host 护栏同口径；client 侧只用于提前提示，最终以 host 判定为准）。 */
    const SKETCH_LIMITS = {
      bytes: 512 * 1024,
      sketches: 50,
      elements: 500,
    }

    /** 编辑 / 预览两种模式。 */
    const SKETCH_MODE_EDIT = 'edit'
    const SKETCH_MODE_PREVIEW = 'preview'

    /** 编辑器左栏的三个页签（画面 / 元素树 / 组件库）：同一时刻只渲染一个（R-48 / 提案 0043）。 */
    const SKETCH_LEFT_TAB_SCREENS = 'screens'
    const SKETCH_LEFT_TAB_TREE = 'tree'
    const SKETCH_LEFT_TAB_LIBRARY = 'library'
    const SKETCH_LEFT_TABS = [
      { id: SKETCH_LEFT_TAB_SCREENS, name: '画面' },
      { id: SKETCH_LEFT_TAB_TREE, name: '元素树' },
      { id: SKETCH_LEFT_TAB_LIBRARY, name: '组件库' },
    ]

    /**
     * 顶栏两个下拉菜单（R-49 / 提案 0044）：`sketch` = 「项目 · 草图」切换器，`more` = 「⋯」。
     * 同一时刻最多开一个；空串 = 都关着。放在编辑会话里，换草稿 / 关草稿时重置。
     */
    const SKETCH_TOP_MENU_SKETCH = 'sketch'
    const SKETCH_TOP_MENU_MORE = 'more'
    const SKETCH_TOP_MENUS = [SKETCH_TOP_MENU_SKETCH, SKETCH_TOP_MENU_MORE]

    /** 撤销栈上限（快照栈，超过后丢最早的）。 */
    const SKETCH_HISTORY_LIMIT = 60

    /** 拖动阈值：按住后移动超过这个距离才算拖拽（避免点选变成误拖）。 */
    const SKETCH_DRAG_THRESHOLD = 4

    /** 尺寸档位吸附阈值（宽度 / 父容器宽度）：≤16% xs、≤30% sm、≤48% md、≤72% lg、其余 xl。 */
    const SKETCH_SIZE_RATIO = [
      { max: 0.16, size: 'xs' },
      { max: 0.3, size: 'sm' },
      { max: 0.48, size: 'md' },
      { max: 0.72, size: 'lg' },
    ]

    /** 编辑器工具条 / 问题面板的固定文案。 */
    const SKETCH_TEXT = {
      title: '界面示意图',
      subtitle: '数据是主体：这里改的是「意图」（所属容器 / 顺序 / 尺寸档位 / 语义），不产出坐标与样式代码。',
      empty: '这个项目还没有界面示意图。AI 产出的 ui-sketch JSON 可以直接粘贴进来，或从零新建一份空白草图。',
      saveHint: '保存只写项目内 ' + SKETCH_STORE_DIR + '/<id>.json（用户点保存才写盘）。',
    }

    /** state 画面的状态中文名（与契约的 STATE_KEYS 对应）。 */
    const SKETCH_STATE_LABELS = {
      default: '默认',
      empty: '空态',
      loading: '加载中',
      error: '错误',
      disabled: '禁用',
    }

    // ==== src/client/capabilities/sketches/model/sketch-elements.js ====
    /**
     * dsh-vibe-studio — sketches 能力 Model：元素原语注册表（唯一实现源，R-40 / 提案 0039）
     *
     * 一个元素 = `type`（12 个原语之一）+ `variant`（原语内变体）+ `role`（语义标签，可空）。
     * 本文件是「有哪些原语 / 每个原语有哪些变体 / 默认文案 / 能不能装子元素 / 对应哪张视觉脸 /
     * 语义标签词表 / 调色板与常用组合」的唯一来源；契约校验、投影、画布、调色板、检查器、帮助
     * 全部从这里派生（INV-1），新增一个原语 = 在这里加一条描述符 + 一个渲染脸，不再改 6 处。
     *
     * 纪律：纯数据 + 纯函数，不碰 React / DOM / 网络 / node: 内置模块；不出现像素（像素只在
     * model/projection.js 的档位表里）。
     *
     * v2 起不再兼容 ui-sketch/v1：元素必须有 `type`，数据形状用 `variant` 表达（不再有 data.kind），
     * 布局用 `justify` / `align` / `gap` / `fill`（不再有 flow / place）。
     */

    /** 原语分组中文名（调色板 / 帮助 / 图层树共用）。 */
    const SKETCH_PRIMITIVE_GROUPS = {
      layout: '布局',
      content: '内容',
      control: '交互',
      data: '数据',
      feedback: '反馈',
    }

    /**
     * 12 个原语。
     * - `face`：该原语（或变体）在画布上对应的「视觉脸」，与 view/theme.js 的 `.vibe-sk-face-*` 对齐；
     *   容器类没有 face（只排 children），由投影给布局样式。
     * - `canContain`：能否装 children（拖拽落点 / 插入默认宿主都读它）。
     * - `labelOptional`：label 能否为空串（纯容器 / 空白 / 占位）。
     * - `variants`：`{ id: { name, face, defaultLabel, defaultHint, tag?, data? } }`；没有变体的原语写 `{}`。
     * - `defaultVariant`：插入时的默认变体；没有变体则不存在。
     */
    const SKETCH_PRIMITIVES = {
      hstack: {
        name: '横向排列',
        group: 'layout',
        icon: '⇄',
        canContain: true,
        labelOptional: true,
        defaultHint: '把子元素横着排一排（HStack）；容器自己能设 gap / justify / align',
        variants: {},
      },
      vstack: {
        name: '纵向排列',
        group: 'layout',
        icon: '⇅',
        canContain: true,
        labelOptional: true,
        defaultHint: '把子元素竖着排（VStack）；画面根、侧栏、卡片容器通常都是它',
        variants: {},
      },
      zstack: {
        name: '层叠',
        group: 'layout',
        icon: '▣',
        canContain: true,
        labelOptional: true,
        defaultHint: '子元素叠在同一格里（ZStack）：角标、遮罩、浮层内容',
        variants: {},
      },
      spacer: {
        name: '弹性空白',
        group: 'layout',
        icon: '␣',
        canContain: false,
        labelOptional: true,
        defaultHint: '吃掉剩余空间，把相邻元素推开（Spacer）；只想两端对齐时优先用容器的 justify=between',
        face: 'spacer',
        variants: {},
      },
      text: {
        name: '文字',
        group: 'content',
        icon: 'T',
        canContain: false,
        labelOptional: false,
        defaultHint: '屏幕上看到的一段文字',
        defaultVariant: 'body',
        variants: {
          title: { name: '标题', face: 'heading', defaultLabel: '标题', defaultHint: '页面或区块的主标题', tag: 'heading' },
          body: { name: '正文', face: 'text', defaultLabel: '说明文字', defaultHint: '一段说明', tag: 'text' },
          caption: { name: '小字', face: 'caption', defaultLabel: '字段名', defaultHint: '字段名 / 时间 / 辅助说明', tag: 'caption' },
          code: { name: '代码', face: 'code', defaultLabel: '…', defaultHint: '等宽展示的一段代码或路径', tag: 'code' },
          link: { name: '链接', face: 'link', defaultLabel: '链接 →', defaultHint: '点击跳转到别处的文字入口', tag: 'link' },
          badge: { name: '徽标', face: 'badge', defaultLabel: '3', defaultHint: '数字或状态的小标签', tag: 'badge' },
        },
      },
      icon: {
        name: '图标',
        group: 'content',
        icon: '◇',
        canContain: false,
        labelOptional: true,
        defaultHint: '单个图标（label 写图标名或字形，不承载文案）',
        face: 'icon',
        variants: {},
      },
      image: {
        name: '图片',
        group: 'content',
        icon: '▧',
        canContain: false,
        labelOptional: true,
        defaultHint: '图片 / 头像的占位',
        defaultVariant: 'image',
        variants: {
          image: { name: '图片', face: 'image', defaultLabel: '图片', defaultHint: '图片 / 插图的占位' },
          avatar: { name: '头像', face: 'avatar', defaultLabel: 'A', defaultHint: '用户 / 项目的圆形占位' },
        },
      },
      control: {
        name: '控件',
        group: 'control',
        icon: '▭',
        canContain: false,
        labelOptional: false,
        defaultHint: '可交互控件（按钮 / 输入框 / 选择器）',
        defaultVariant: 'button',
        variants: {
          button: { name: '按钮', face: 'button', defaultLabel: '按钮', defaultHint: '点击后做什么', tag: 'button' },
          'icon-button': { name: '图标按钮', face: 'icon-button', defaultLabel: '×', defaultHint: '图标按钮', tag: 'button' },
          input: { name: '输入框', face: 'input', defaultLabel: '占位示例', defaultHint: '单行文本输入', tag: 'field' },
          textarea: { name: '多行输入', face: 'textarea', defaultLabel: '多行文本', defaultHint: '多行文本输入', tag: 'field' },
          select: { name: '下拉选择', face: 'select', defaultLabel: '下拉选择', defaultHint: '从固定选项里选一个', tag: 'field' },
          search: { name: '搜索框', face: 'search', defaultLabel: '搜索', defaultHint: '按关键词搜索', tag: 'field' },
          checkbox: { name: '勾选框', face: 'checkbox', defaultLabel: '启用', defaultHint: '勾选一个选项', tag: 'field' },
          radio: { name: '单选框', face: 'radio', defaultLabel: '选项', defaultHint: '一组里只能选一个', tag: 'field' },
          switch: { name: '开关', face: 'switch', defaultLabel: '开关', defaultHint: '立即生效的开 / 关', tag: 'field' },
          slider: { name: '滑块', face: 'slider', defaultLabel: '', defaultHint: '在数值区间里拖选', tag: 'field' },
          dropdown: { name: '下拉菜单', face: 'dropdown', defaultLabel: '下拉', defaultHint: '点开后出现菜单', tag: 'button' },
        },
      },
      data: {
        name: '数据块',
        group: 'data',
        icon: '▤',
        canContain: false,
        labelOptional: false,
        defaultHint: '结构化数据（列表 / 表格 / 键值 / 树 / 图表）；字段名与 1~2 条真实示例写在 data 里',
        defaultVariant: 'list',
        variants: {
          list: { name: '列表', face: 'list', defaultLabel: '列表', defaultHint: '一行一条的纵向数据' },
          table: { name: '表格', face: 'table', defaultLabel: '表格', defaultHint: '带列名的多行多列数据' },
          kv: { name: '键值', face: 'kv', defaultLabel: '键值', defaultHint: '键值对列表，展示属性与值' },
          tree: { name: '树', face: 'tree', defaultLabel: '树', defaultHint: '层级结构，如文件树 / 大纲' },
          chart: { name: '图表', face: 'chart', defaultLabel: '图表', defaultHint: '趋势、分布等图表的占位' },
        },
      },
      block: {
        name: '占位块',
        group: 'feedback',
        icon: '▢',
        canContain: false,
        labelOptional: true,
        defaultHint: '不是真实内容的占位 / 反馈块（骨架、进度、提示条、空态）',
        defaultVariant: 'placeholder',
        variants: {
          placeholder: { name: '占位块', face: 'placeholder', defaultLabel: '占位', defaultHint: '先占一块位置，之后换成真实内容' },
          skeleton: { name: '骨架屏', face: 'skeleton', defaultLabel: '', defaultHint: '加载中的骨架占位' },
          progress: { name: '进度条', face: 'progress', defaultLabel: '', defaultHint: '展示完成度或加载进度' },
          alert: { name: '提示条', face: 'alert', defaultLabel: '提示说明', defaultHint: '警示 / 说明条', tag: 'alert' },
          toast: { name: '轻提示', face: 'toast', defaultLabel: '已保存', defaultHint: '短暂出现的轻提示' },
          empty: { name: '空态', face: 'empty', defaultLabel: '还没有内容', defaultHint: '空态说明（label + hint）', tag: 'empty' },
        },
      },
      screen: {
        name: '画面插槽',
        group: 'layout',
        icon: '⧉',
        canContain: false,
        labelOptional: true,
        defaultHint: '用另一屏的布局填这块区域；由别的组件（页签 / 导航项 / 按钮）切换显示哪一屏',
        defaultVariant: 'outlet',
        variants: {
          outlet: { name: '插槽', face: 'screen-outlet', defaultLabel: '', defaultHint: '常见于「左导航 + 右主区」的右半：内容随导航切换', tag: 'region' },
          tabs: { name: '页签区', face: 'screen-tabs', defaultLabel: '', defaultHint: '带一排页签头的内容区，页签负责切换', tag: 'region' },
          card: { name: '卡片区', face: 'screen-card', defaultLabel: '', defaultHint: '嵌在卡片里的子画面（详情 / 预览）', tag: 'card' },
        },
      },
      divider: {
        name: '分隔线',
        group: 'content',
        icon: '—',
        canContain: false,
        labelOptional: true,
        defaultHint: '分隔上下 / 左右两块内容',
        face: 'divider',
        variants: {},
      },
    }

    /** 默认数据样例（按 data 变体给一份可画的字段与示例；用户可改）。 */
    const SKETCH_DATA_PRESETS = {
      list: { fields: ['项目', '状态'], sample: [{ 项目: '示例 A', 状态: '正常' }, { 项目: '示例 B', 状态: '暂停' }] },
      table: { fields: ['列 1', '列 2'], sample: [{ '列 1': '示例', '列 2': '值' }] },
      kv: { fields: ['项', '值'], sample: [{ 项: '键', 值: '值' }] },
      tree: { fields: ['路径'], sample: [{ 路径: 'src/index.js' }] },
      chart: { fields: ['数值'], sample: [{ 数值: '1' }] },
    }

    /**
     * 语义标签词表（24 项 / 5 组）：只回答「这个元素是干什么的」，给 AI 读、给识别角标用，
     * **不参与渲染**（渲染只看 type/variant）。可空；新元素按变体的默认 tag 自动带一个。
     */
    const SKETCH_TAG_GROUPS = {
      layout: [
        { id: 'region', name: '区域', use: '页面里的一块区域（画面根 / 主区 / 分组）' },
        { id: 'sidebar', name: '侧栏', use: '窗口左侧或右侧的竖向导航区' },
        { id: 'header', name: '页头', use: '页面顶部区域：标题、主要操作' },
        { id: 'footer', name: '页脚', use: '页面底部区域：状态、次要操作' },
        { id: 'toolbar', name: '工具条', use: '一排按钮或筛选条件的容器' },
        { id: 'section', name: '区块', use: '带小标题的一段内容分组' },
        { id: 'card', name: '卡片', use: '一块独立信息：标题 + 内容 + 操作' },
        { id: 'form', name: '表单', use: '一组字段的容器' },
      ],
      nav: [
        { id: 'nav', name: '导航', use: '装一组导航项的容器' },
        { id: 'nav-item', name: '导航项', use: '导航里的一项，通常带选中态' },
        { id: 'tab', name: '页签', use: '一排页签里的一个' },
        { id: 'breadcrumb', name: '面包屑', use: '显示当前位置路径、可回上层' },
      ],
      text: [
        { id: 'heading', name: '标题', use: '页面或区块的主标题' },
        { id: 'text', name: '正文', use: '一段说明文字' },
        { id: 'caption', name: '小字', use: '字段名、时间、辅助说明' },
        { id: 'link', name: '链接', use: '点击跳转到别处的文字入口' },
        { id: 'code', name: '代码', use: '等宽展示的一段代码或路径' },
        { id: 'badge', name: '徽标', use: '数字或状态的小标签' },
      ],
      action: [
        { id: 'button', name: '按钮', use: '触发一个主要或次要操作' },
        { id: 'field', name: '字段', use: '一个字段：标签 + 控件 + 错误提示' },
        { id: 'menu', name: '菜单', use: '装一组菜单项的容器' },
        { id: 'menu-item', name: '菜单项', use: '菜单里的一项操作' },
      ],
      feedback: [
        { id: 'empty', name: '空态', use: '还没有内容时的说明与引导' },
        { id: 'alert', name: '提示', use: '警示 / 说明条' },
      ],
    }

    /** 标签 id → {id,name,use}（加扁平索引，校验 / 检查器 / 帮助共用）。 */
    const SKETCH_TAGS = (() => {
      const map = {}
      for (const entries of Object.values(SKETCH_TAG_GROUPS)) {
        for (const entry of entries) map[entry.id] = entry
      }
      return map
    })()
    const SKETCH_TAG_SET = new Set(Object.keys(SKETCH_TAGS))

    // ---------------------------------------------------------------- 布局意图枚举

    /** 画面档位（画布宽度；xl / fit / grow 只对画面有意义）。 */
    const SKETCH_SCREEN_SIZES = ['xs', 'sm', 'md', 'lg', 'xl', 'fit', 'grow']
    /**
     * 元素布局的**单一属性**（v3 / R-47）：一个元素只选一个值，size 与 fill 的冲突从结构上消失。
     * auto = 按内容；xs~lg = 固定宽度档位；grow / stretch / fill = 沿父容器主轴 / 交叉轴 / 两轴占满。
     */
    const SKETCH_SIZINGS = ['auto', 'xs', 'sm', 'md', 'lg', 'grow', 'stretch', 'fill']
    /** 固定宽度档位（有像素档位表的那四档）。 */
    const SKETCH_SIZING_TIERS = ['xs', 'sm', 'md', 'lg']
    /** 沿轴占满的三档（依赖父容器方向；zstack 子元素不生效）。 */
    const SKETCH_SIZING_FILLS = ['grow', 'stretch', 'fill']
    /** 容器的间距档位（像素只在投影层换算）。 */
    const SKETCH_GAPS = ['none', 'xs', 'sm', 'md', 'lg']
    /** 容器主轴对齐（等价 CSS justify-content；between 用来「一组贴两端」）。 */
    const SKETCH_JUSTIFIES = ['start', 'center', 'end', 'between', 'around']
    /** 容器交叉轴对齐（等价 CSS align-items）。 */
    const SKETCH_CROSS_ALIGNS = ['start', 'center', 'end', 'stretch']

    /** 能被插槽引用的画面类型（modal / popover 是浮层，用 open 动作；state 没有 root）。 */
    const SKETCH_SLOT_SCREEN_TYPES = ['window', 'panel', 'page']

    /** 该画面类型能否作为插槽内容（校验 / 检查器候选共用）。 */
    function sketchSlotScreenAllowed(type) {
      return SKETCH_SLOT_SCREEN_TYPES.includes(String(type || ''))
    }

    /**
     * 可作为插槽内容的画面清单（检查器下拉 / 动作 into 候选的公共口径）。
     * @param {object} doc 文档（读 screens）
     * @returns {Array<{id: string, title: string, type: string}>}
     */
    function sketchSlotScreensOf(doc) {
      const screens = doc !== null && doc !== undefined && Array.isArray(doc.screens) ? doc.screens : []
      return screens
        .filter((screen) => screen !== null && typeof screen === 'object' && sketchSlotScreenAllowed(screen.type))
        .map((screen) => ({ id: String(screen.id || ''), title: String(screen.title || screen.id || ''), type: String(screen.type || '') }))
    }

    /** 间距档位 → 像素（唯一出现间距像素的地方；画布 / 文档都不写数值）。 */
    const SKETCH_GAP_PX = { none: 0, xs: 4, sm: 8, md: 12, lg: 16 }

    // ---------------------------------------------------------------- 查询 / 默认值

    /** 原语描述符（未知返回 null；校验时用来降级）。 */
    function sketchPrimitiveOf(type) {
      const key = String(type || '')
      return Object.prototype.hasOwnProperty.call(SKETCH_PRIMITIVES, key) ? SKETCH_PRIMITIVES[key] : null
    }

    /** 元素的变体 id（缺省取原语默认变体；原语没有变体返回 ''）。 */
    function sketchVariantIdOf(el) {
      if (!el || typeof el !== 'object') return ''
      const primitive = sketchPrimitiveOf(el.type)
      if (primitive === null) return ''
      const declared = typeof el.variant === 'string' ? el.variant : ''
      if (declared !== '' && Object.prototype.hasOwnProperty.call(primitive.variants, declared)) return declared
      return typeof primitive.defaultVariant === 'string' ? primitive.defaultVariant : ''
    }

    /** 元素的变体描述符（没有变体的原语返回 null）。 */
    function sketchVariantOf(el) {
      const primitive = sketchPrimitiveOf(el && el.type)
      if (primitive === null) return null
      const id = sketchVariantIdOf(el)
      return id !== '' ? primitive.variants[id] : null
    }

    /** 画布「视觉脸」：变体自己的 face → 原语的 face → null（容器不画自己的内容）。 */
    function sketchFaceOf(el) {
      const variant = sketchVariantOf(el)
      if (variant !== null && typeof variant.face === 'string') return variant.face
      const primitive = sketchPrimitiveOf(el && el.type)
      return primitive !== null && typeof primitive.face === 'string' ? primitive.face : null
    }

    /** 原语能否装 children（拖拽落点 / 插入宿主）。 */
    function sketchCanContainType(type) {
      const primitive = sketchPrimitiveOf(type)
      return primitive !== null && primitive.canContain === true
    }

    /** label 是否允许空串（纯容器 / 空白 / 占位）。 */
    function sketchLabelOptional(type) {
      const primitive = sketchPrimitiveOf(type)
      return primitive === null ? true : primitive.labelOptional === true
    }

    /** 变体的默认语义标签（缺省不写 role）。 */
    function sketchDefaultTagOf(type, variantId) {
      const primitive = sketchPrimitiveOf(type)
      if (primitive === null) return ''
      const variants = primitive.variants
      const key = typeof variantId === 'string' && variantId !== '' ? variantId : (primitive.defaultVariant || '')
      const variant = key !== '' && Object.prototype.hasOwnProperty.call(variants, key) ? variants[key] : null
      return variant !== null && typeof variant.tag === 'string' ? variant.tag : ''
    }

    /** 调色板分组：组顺序 = SKETCH_PRIMITIVE_GROUPS 的键顺序；组内按原语声明顺序。 */
    function sketchPaletteGroups() {
      return Object.keys(SKETCH_PRIMITIVE_GROUPS).map((group) => ({
        group,
        label: SKETCH_PRIMITIVE_GROUPS[group],
        types: Object.keys(SKETCH_PRIMITIVES).filter((type) => SKETCH_PRIMITIVES[type].group === group),
      }))
    }

    /** 原语 id 列表（检查器下拉 / 校验提示）。 */
    function sketchPrimitiveIds() {
      return Object.keys(SKETCH_PRIMITIVES)
    }

    /** 某个原语的变体选项（检查器下拉）。 */
    function sketchVariantOptions(type) {
      const primitive = sketchPrimitiveOf(type)
      if (primitive === null) return []
      return Object.keys(primitive.variants).map((id) => ({ value: id, name: primitive.variants[id].name }))
    }

    /** 语义标签选项（检查器下拉 / 帮助）。 */
    function sketchTagOptions() {
      return Object.keys(SKETCH_TAG_GROUPS).map((group) => ({
        group,
        label: SKETCH_PRIMITIVE_GROUPS[group] || group,
        tags: SKETCH_TAG_GROUPS[group].map((entry) => ({ value: entry.id, name: entry.name, use: entry.use })),
      }))
    }

    /** 标签的中文名（未知回落到 id）。 */
    function sketchTagNameOf(tag) {
      const id = String(tag || '')
      return SKETCH_TAGS[id] ? SKETCH_TAGS[id].name : id
    }

    /** 元素的 sizing（缺省 auto；未知值回落 auto，坏值不炸渲染）。 */
    function sketchSizingOf(el) {
      const layout = el !== null && el !== undefined && typeof el === 'object' && el.layout !== null && el.layout !== undefined && typeof el.layout === 'object' ? el.layout : {}
      const value = typeof layout.sizing === 'string' ? layout.sizing : ''
      return SKETCH_SIZINGS.includes(value) ? value : 'auto'
    }

    /**
     * 插入一个元素时的默认对象（调色板 / 拖拽落库共用）。
     * @param {string} type 原语 id（未知返回 null）
     * @param {string} [variant] 变体 id（缺省取默认变体；非法回落到默认）
     * @param {string} id 元素 id
     * @param {string} [role] 语义标签（缺省按变体默认 tag；空串表示不带）
     */
    function sketchDefaultElement(type, variant, id, role) {
      const primitive = sketchPrimitiveOf(type)
      if (primitive === null) return null
      const declared = typeof variant === 'string' ? variant : ''
      const variantId = declared !== '' && Object.prototype.hasOwnProperty.call(primitive.variants, declared)
        ? declared
        : (primitive.defaultVariant || '')
      const descriptor = variantId !== '' ? primitive.variants[variantId] : null
      const element = {
        id: String(id || 'element'),
        type,
        label: descriptor !== null ? descriptor.defaultLabel : '',
        hint: descriptor !== null ? descriptor.defaultHint : primitive.defaultHint,
      }
      if (variantId !== '') element.variant = variantId
      const tag = typeof role === 'string' ? role : sketchDefaultTagOf(type, variantId)
      if (tag !== '' && SKETCH_TAG_SET.has(tag)) element.role = tag
      if (type === 'data' && SKETCH_DATA_PRESETS[variantId]) {
        element.data = JSON.parse(JSON.stringify(SKETCH_DATA_PRESETS[variantId]))
      }
      return element
    }

    // ---------------------------------------------------------------- 常用组合（预设）

    /**
     * 常用组合：只做「一次插入一棵小树」的快捷方式，不引入新的类型系统。
     * build() 返回模板（id 用 `@` 前缀占位，插入时由 sketch-edit 统一换成本屏唯一 id）。
     */
    const SKETCH_PRESETS = [
      {
        id: 'toolbar',
        name: '页头工具条',
        use: '标题 + 弹性空白 + 主按钮（两端对齐）',
        build() {
          return {
            type: 'hstack', role: 'toolbar', label: '', hint: '页头右侧的一排操作',
            layout: { gap: 'sm', justify: 'between', align: 'center' },
            children: [
              { type: 'text', variant: 'title', label: '页面标题', hint: '当前页面的主标题' },
              { type: 'spacer', label: '', hint: '把两边推开' },
              { type: 'control', variant: 'button', role: 'button', label: '主操作', hint: '这一屏最重要的操作' },
            ],
          }
        },
      },
      {
        id: 'form-row',
        name: '表单行',
        use: '字段名 + 输入框',
        build() {
          return {
            type: 'hstack', role: 'field', label: '', hint: '一个字段：左边标签、右边控件',
            layout: { gap: 'sm', justify: 'start', align: 'center' },
            children: [
              { type: 'text', variant: 'caption', role: 'caption', label: '字段名', hint: '这个字段叫什么' },
              { type: 'control', variant: 'input', role: 'field', label: '占位示例', hint: '用户在这里输入' },
            ],
          }
        },
      },
      {
        id: 'card',
        name: '卡片',
        use: '标题 + 一段说明 + 行内操作',
        build() {
          return {
            type: 'vstack', role: 'card', label: '', hint: '一块独立信息：标题 + 内容 + 操作',
            layout: { gap: 'sm', justify: 'start', align: 'stretch' },
            children: [
              { type: 'text', variant: 'title', role: 'heading', label: '卡片标题', hint: '这张卡片讲什么' },
              { type: 'text', variant: 'body', role: 'text', label: '一句说明', hint: '补充信息' },
              { type: 'hstack', role: 'toolbar', label: '', hint: '卡片底部的操作', layout: { gap: 'sm', justify: 'end', align: 'center' }, children: [
                { type: 'control', variant: 'button', role: 'button', label: '查看', hint: '打开详情' },
              ] },
            ],
          }
        },
      },
      {
        id: 'nav-item',
        name: '导航项',
        use: '图标 + 名称（带选中态）',
        build() {
          return {
            type: 'hstack', role: 'nav-item', label: '', hint: '侧栏里的一项导航', selected: true,
            layout: { gap: 'sm', justify: 'start', align: 'center' },
            children: [
              { type: 'icon', label: '◇', hint: '导航图标' },
              { type: 'text', variant: 'body', role: 'text', label: '导航项', hint: '导航名称' },
            ],
          }
        },
      },
      {
        id: 'empty',
        name: '空态',
        use: '还没有内容 + 一句引导',
        build() {
          return {
            type: 'block', variant: 'empty', role: 'empty', label: '还没有内容', hint: '给一个新建入口或说明为什么是空的',
            layout: { sizing: 'fill' },
          }
        },
      },
      {
        id: 'app-shell',
        name: '应用外壳',
        use: '左导航 + 右主区插槽（内容随导航切换）',
        build() {
          return {
            type: 'hstack', role: 'region', label: '', hint: '左导航 + 右主区的两栏外壳',
            layout: { gap: 'none', justify: 'start', align: 'stretch', sizing: 'fill' },
            children: [
              {
                type: 'vstack', role: 'sidebar', label: '', hint: '左侧导航栏', layout: { gap: 'xs', justify: 'start', align: 'stretch', sizing: 'sm' },
                children: [
                  { type: 'hstack', role: 'nav-item', label: '', hint: '导航项：点了切右区内容', selected: true, layout: { gap: 'sm', justify: 'start', align: 'center' }, children: [
                    { type: 'icon', label: '▤', hint: '导航图标' },
                    { type: 'text', variant: 'body', role: 'text', label: '导航项 1', hint: '导航名称' },
                  ] },
                  { type: 'hstack', role: 'nav-item', label: '', hint: '导航项：点了切右区内容', layout: { gap: 'sm', justify: 'start', align: 'center' }, children: [
                    { type: 'icon', label: '▥', hint: '导航图标' },
                    { type: 'text', variant: 'body', role: 'text', label: '导航项 2', hint: '导航名称' },
                  ] },
                ],
              },
              { type: 'screen', variant: 'outlet', role: 'region', label: '主内容区', hint: '右区显示哪一屏（插入后在右栏选画面）', layout: { sizing: 'fill' } },
            ],
          }
        },
      },
      {
        id: 'list',
        name: '列表区块',
        use: '小标题 + 一条列表数据',
        build() {
          return {
            type: 'vstack', role: 'section', label: '列表', hint: '一组数据的区块', layout: { gap: 'sm', justify: 'start', align: 'stretch' },
            children: [
              { type: 'text', variant: 'caption', role: 'caption', label: '列表', hint: '区块小标题' },
              { type: 'data', variant: 'list', label: '列表', hint: '一行一条的数据', data: JSON.parse(JSON.stringify(SKETCH_DATA_PRESETS.list)) },
            ],
          }
        },
      },
    ]

    /** 预设元信息（调色板展示）。 */
    function sketchPresetList() {
      return SKETCH_PRESETS.map((preset) => ({ id: preset.id, name: preset.name, use: preset.use }))
    }

    /** 按 id 取预设模板（未知返回 null）。 */
    function sketchPresetTemplate(id) {
      const key = String(id || '')
      const preset = SKETCH_PRESETS.find((entry) => entry.id === key)
      return preset ? preset.build() : null
    }

    // ==== src/client/capabilities/sketches/model/sketch-contract.js ====
    /**
     * dsh-vibe-studio — sketches 能力 Model：ui-sketch 契约（唯一实现源）
     *
     * v3（R-47 / 提案 0042）：元素 = `type`（原语，见 model/sketch-elements.js）+ `variant` + `role`（语义标签，可空）；
     * 布局 = `sizing`（单值） / `gap` / `justify` / `align`；数据形状用 `variant`（不再有 data.kind）。
     * **不再兼容 v1 / v2**：旧格式文档直接报「旧格式」，v2 = 本文件上一版的 size + fill 双字段。
     *
     * 纪律：受控词表 / 校验规则 / 压缩树语法只在这里一份（INV-1）；编辑器、只读预览、导出、
     * host 与 client 探针都调这里。**不碰 React / DOM / 网络 / node: 内置模块**（纯函数，可单测）。
     * 像素只出现在 model/projection.js 的档位表，文档里永远不出现坐标 / 像素。
     */

    /** 文档格式标识（v3 = 原语 + 变体 + 布局意图 + 单一 sizing 属性）。 */
    const SKETCH_FORMAT = 'ui-sketch/v3'

    // ---------------------------------------------------------------- 画面 / 状态 / 动作枚举

    const SKETCH_SCREEN_TYPES = ['window', 'panel', 'modal', 'popover', 'page', 'state']
    const SKETCH_EMPHASIS = ['primary', 'normal', 'muted']
    const SKETCH_PLACEMENTS = ['bottom-start', 'bottom-end', 'top-start', 'top-end', 'right-start', 'left-start']
    const SKETCH_STATE_KEYS = ['default', 'empty', 'loading', 'error', 'disabled']
    const SKETCH_TRIGGERS = ['click', 'hover', 'submit', 'change', 'escape', 'auto']
    const SKETCH_DOINGS = ['open', 'navigate', 'close', 'replace', 'switch']

    /** 文档 / 画面 / 元素 id：kebab-case 语义 id。 */
    const SKETCH_KEBAB = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/

    /** 判断普通对象（数组 / null 不算）。 */
    function isSketchObject(value) {
      return value !== null && typeof value === 'object' && !Array.isArray(value)
    }

    /** 判断 kebab-case 语义 id。 */
    function isSketchKebab(value) {
      return SKETCH_KEBAB.test(String(value ?? ''))
    }

    /** 深拷贝一份文档（编辑器只做「整份替换」，不原地改历史快照）。 */
    function cloneSketchDoc(doc) {
      return JSON.parse(JSON.stringify(doc))
    }

    // ---------------------------------------------------------------- 默认内容

    /**
     * 空白草图：一个 window 画面 + 根 vstack。
     * 编辑器「新建空白草图」用它；保存前用户要补 title / intent。
     * @param {string} name kebab-case（同时是文件名）
     * @param {string} [title] 人读标题
     */
    function createEmptySketch(name, title) {
      const id = isSketchKebab(name) ? String(name) : 'untitled-sketch'
      return {
        format: SKETCH_FORMAT,
        name: id,
        title: title === undefined || title === '' ? '未命名示意图' : String(title),
        entry: 'main-window',
        style: {
          density: 'comfortable',
          radius: 'soft',
          accent: { hue: '蓝', usage: '主按钮 / 选中的导航项 / 关键数字' },
          reference: '',
        },
        screens: [
          {
            id: 'main-window',
            type: 'window',
            title: '主窗口',
            size: 'lg',
            intent: '这个画面解决什么（一句话）',
            root: { id: 'root', type: 'vstack', role: 'region', label: '', hint: '画面根容器：子元素按纵向排列' },
          },
        ],
      }
    }

    // ---------------------------------------------------------------- 元素树工具

    /** 按 id 在元素树里找元素。 */
    function findElementById(node, id) {
      if (!node) return null
      if (node.id === id) return node
      for (const child of node.children || []) {
        const hit = findElementById(child, id)
        if (hit) return hit
      }
      return null
    }

    /** 找元素的父容器与下标（根返回 null）。 */
    function findParentOf(root, elId) {
      if (!root) return null
      const kids = root.children || []
      for (let i = 0; i < kids.length; i += 1) {
        if (kids[i].id === elId) return { parent: root, index: i }
        const deeper = findParentOf(kids[i], elId)
        if (deeper) return deeper
      }
      return null
    }

    /** 遍历元素树（先序；返回全部节点）。 */
    function flattenElements(node, out) {
      const list = out === undefined ? [] : out
      if (!node || typeof node !== 'object') return list
      list.push(node)
      for (const child of Array.isArray(node.children) ? node.children : []) flattenElements(child, list)
      return list
    }

    /** 画面内元素 id 是否已占用（遍历整棵画面树，不只子树）。 */
    function elementIdTaken(screen, id) {
      if (!screen || !screen.root) return false
      return findElementById(screen.root, id) !== null
    }

    /** 生成画面内唯一的元素 id：`<前缀>-<两位序号>`（前缀 = 变体脸 / 原语，不拿中文 label 猜 slug）。 */
    function uniqueElementId(screen, prefix) {
      const base = String(prefix || 'element').replace(/[^a-z0-9-]/g, '') || 'element'
      let n = 1
      let id = base + '-' + String(n).padStart(2, '0')
      while (elementIdTaken(screen, id)) {
        n += 1
        id = base + '-' + String(n).padStart(2, '0')
      }
      return id
    }

    /** 画面里所有元素 id（编辑 / 校验用；按画面归组）。 */
    function sketchElementIds(doc) {
      const map = new Map()
      for (const screen of Array.isArray(doc && doc.screens) ? doc.screens : []) {
        if (!screen || !screen.id) continue
        const root = screen.type === 'state' ? null : screen.root
        map.set(screen.id, new Set(root ? flattenElements(root).map((el) => el.id) : []))
      }
      return map
    }

    /**
     * 元素在文档里的校验路径（与 validate() 的 where 同一口径）：
     * `screens[i].root.children[elId].children[childId]…`
     * 编辑画布用它把 errors / warnings 标到具体元素上。
     */
    function elementIssuePaths(doc) {
      const map = new Map()
      const screens = Array.isArray(doc && doc.screens) ? doc.screens : []
      screens.forEach((screen, index) => {
        if (!screen || !screen.root || typeof screen.root !== 'object') return
        const walk = (el, path) => {
          if (!el || typeof el !== 'object') return
          map.set(screen.id + '/' + el.id, path)
          for (const child of Array.isArray(el.children) ? el.children : []) {
            if (!child || typeof child !== 'object') continue
            walk(child, path + '.children[' + String(child.id || '?') + ']')
          }
        }
        walk(screen.root, 'screens[' + String(index) + '].root')
      })
      return map
    }

    // ---------------------------------------------------------------- 校验

    /**
     * 校验一份 ui-sketch/v2 文档。
     * @returns {{ errors: Array<{where: string, message: string}>, warnings: Array<{where: string, message: string}>, stats: object }}
     */
    function validateSketch(doc) {
      const errors = []
      const warnings = []
      const err = (where, message) => errors.push({ where, message })
      const warn = (where, message) => warnings.push({ where, message })

      if (!isSketchObject(doc)) {
        return { errors: [{ where: 'doc', message: '顶层必须是对象（ui-sketch/v2 文档）' }], warnings, stats: {} }
      }
      if (doc.format !== SKETCH_FORMAT) {
        // 旧格式不做运行时兼容（v0.32.0 起硬切，v0.34.1 再硬切一次）：给一条能直接照做的错误。
        const legacy = doc.format === 'ui-sketch/v1' || doc.format === 'ui-sketch/v2'
        return {
          errors: [{
            where: 'format',
            message: legacy
              ? '旧格式 ' + String(doc.format) + ' 已不再支持（v0.34.1 起为 ui-sketch/v3：布局用单值 layout.sizing，'
                + '旧 layout.size / layout.fill 按映射表合并：size 档位原样、size:fit → auto、fill:main → grow、'
                + 'fill:cross → stretch、fill:both → fill）'
              : 'format 必须是 "' + SKETCH_FORMAT + '"（当前 ' + JSON.stringify(doc.format) + '）',
          }],
          warnings,
          stats: {},
        }
      }

      const screens = new Map()
      const elIndex = new Map()
      const screenList = Array.isArray(doc.screens) ? doc.screens : []
      let elementCount = 0
      let maxDepth = 0

      // ---- 顶层
      if (!doc.name || !isSketchKebab(doc.name)) err('name', 'name 必须是 kebab-case 语义 id（同时是文件名）')
      if (!doc.title || !String(doc.title).trim()) warn('title', '建议给草图一个 title（人读的名字）')
      if (!isSketchObject(doc.style)) {
        err('style', '缺少 style 风格锚点（density / radius / accent / reference）')
      } else {
        const style = doc.style
        if (!['compact', 'comfortable', 'spacious'].includes(style.density)) {
          err('style.density', 'density 必须属于 compact | comfortable | spacious（当前 ' + JSON.stringify(style.density) + '）')
        }
        if (!['sharp', 'soft', 'round'].includes(style.radius)) {
          err('style.radius', 'radius 必须属于 sharp | soft | round（当前 ' + JSON.stringify(style.radius) + '）')
        }
        if (!isSketchObject(style.accent) || !style.accent.hue) {
          err('style.accent', 'accent 至少要有 hue（主色语义）与 usage（用在哪）')
        } else if (!style.accent.usage) {
          warn('style.accent.usage', 'accent 建议写明 usage（主色用在哪）')
        }
        if (!style.reference || !String(style.reference).trim()) warn('style.reference', '建议写一句人话风格参考（如「参考 VS Code 侧栏」）')
      }
      if (!screenList.length) err('screens', '至少要有一个画面')

      // ---- 画面：先登记全部 id（动作 / 锚点允许前向引用）
      for (const [i, screen] of screenList.entries()) {
        const at = 'screens[' + String(i) + ']'
        if (!isSketchObject(screen)) {
          err(at, '画面必须是对象')
          continue
        }
        const sid = screen.id
        if (!sid || !isSketchKebab(sid)) err(at + '.id', '画面 id 必须是 kebab-case 语义 id（当前 ' + JSON.stringify(sid) + '）')
        if (screens.has(sid)) err(at + '.id', '画面 id 重复：' + sid)
        if (sid) screens.set(sid, screen)
      }

      const anchorChecks = []
      const stateChecks = []
      // 插槽相关的延迟校验（元素登记完才能判「into 指向的确实是插槽」）
      const slotChecks = []

      for (const [i, screen] of screenList.entries()) {
        const at = 'screens[' + String(i) + ']'
        if (!isSketchObject(screen)) continue
        const sid = screen.id
        if (!SKETCH_SCREEN_TYPES.includes(screen.type)) {
          err(at + '.type', '画面类型必须是 ' + SKETCH_SCREEN_TYPES.join(' | ') + '（当前 ' + JSON.stringify(screen.type) + '）')
        }
        if (!screen.title || !String(screen.title).trim()) err(at + '.title', '画面标题不能为空')
        if (!screen.intent || !String(screen.intent).trim()) warn(at + '.intent', '建议写一句画面意图（这个画面解决什么）')
        if (screen.size != null && !SKETCH_SCREEN_SIZES.includes(screen.size)) err(at + '.size', 'size 必须是 ' + SKETCH_SCREEN_SIZES.join(' | '))

        if (screen.type === 'state') {
          if (!screen.target) err(at + '.target', 'state 画面必须用 target 指向被变体的画面')
          else if (!screens.has(screen.target)) err(at + '.target', 'target 指向不存在的画面：' + screen.target)
          if (!SKETCH_STATE_KEYS.includes(screen.state)) err(at + '.state', 'state 画面必须声明 state（' + SKETCH_STATE_KEYS.join(' | ') + '）')
          if (!Array.isArray(screen.applyTo) || !screen.applyTo.length) {
            err(at + '.applyTo', 'state 画面必须用 applyTo 声明它作用在 target 的哪些元素上（元素 id 数组）')
          } else {
            screen.applyTo.forEach((eid, j) => stateChecks.push({ at: at + '.applyTo[' + String(j) + ']', eid, sid: screen.target, state: screen.state }))
          }
          if (screen.root) walkScreen(screen, at)
        } else {
          if (!screen.root) err(at + '.root', '画面缺少 root（元素树根）')
          else walkScreen(screen, at)
          if (screen.type === 'popover') {
            if (!screen.anchor) err(at + '.anchor', 'popover 画面必须声明 anchor（形如 "workbench/btn-filter"）')
            else {
              const [asid, aeid] = String(screen.anchor).split('/')
              if (!asid || !aeid) err(at + '.anchor', 'anchor 必须形如 "<画面 id>/<元素 id>"')
              else anchorChecks.push({ at: at + '.anchor', sid: asid, eid: aeid })
            }
            if (screen.placement && !SKETCH_PLACEMENTS.includes(screen.placement)) {
              err(at + '.placement', 'placement 必须是 ' + SKETCH_PLACEMENTS.join(' | '))
            }
          }
        }

        function walkScreen(target, prefix) {
          const root = target.root
          if (!isSketchObject(root)) {
            err(prefix + '.root', 'root 必须是元素对象')
            return
          }
          if (!elIndex.has(sid)) elIndex.set(sid, new Map())
          walkElement(root, prefix + '.root', 1, sid, '')
        }
      }

      // 元素都登记完之后再复查锚点（允许 popover 声明在锚点画面之前）
      for (const check of anchorChecks) {
        if (!screens.has(check.sid)) err(check.at, 'anchor 指向不存在的画面：' + check.sid)
        else if (!(elIndex.get(check.sid) && elIndex.get(check.sid).has(check.eid))) {
          err(check.at, 'anchor 指向的画面里没有元素：' + check.sid + '/' + check.eid)
        }
      }

      // 元素都登记完之后，复查 switch 的 into 是不是同画面里的插槽元素
      for (const check of slotChecks) {
        const inScreen = elIndex.get(check.sid) || new Map()
        const targetEl = inScreen.get(check.eid)
        if (!targetEl) err(check.at, 'switch 的 into 指向本画面里没有的元素：' + check.sid + '/' + check.eid)
        else if (String(targetEl.type) !== 'screen') err(check.at, 'switch 的 into 必须指向 type=screen 的插槽元素（' + check.eid + ' 是 ' + String(targetEl.type) + '）')
      }

      // 元素都登记完之后，复查 state 画面的 applyTo 是否落在真实元素上、且元素声明了对应状态
      for (const check of stateChecks) {
        const targetEl = elIndex.get(check.sid) && elIndex.get(check.sid).get(check.eid)
        if (!targetEl) err(check.at, 'applyTo 指向 target 画面里没有的元素：' + check.sid + '/' + check.eid)
        else if (!(targetEl.states && targetEl.states[check.state])) {
          err(check.at, 'applyTo 的元素 ' + check.eid + ' 没有声明 states.' + check.state + '（state 画面与元素状态必须对应）')
        }
      }

      function walkElement(el, at, depth, screenId, parentType) {
        if (!isSketchObject(el)) {
          err(at, '元素必须是对象')
          return
        }
        elementCount += 1
        maxDepth = Math.max(maxDepth, depth)
        const eid = el.id
        if (!eid || !isSketchKebab(eid)) err(at + '.id', '元素 id 必须是 kebab-case（当前 ' + JSON.stringify(eid) + '）')
        if (eid) {
          const inScreen = elIndex.get(screenId) || new Map()
          if (inScreen.has(eid)) err(at + '.id', '画面 ' + screenId + ' 内元素 id 重复：' + eid)
          inScreen.set(eid, el)
          elIndex.set(screenId, inScreen)
        }

        // type / variant：v2 的必填判据（未知 type 给 warning + 占位渲染，不刷错误——向前兼容）
        const primitive = typeof el.type === 'string' ? sketchPrimitiveOf(el.type) : null
        if (typeof el.type !== 'string' || el.type === '') {
          err(at + '.type', '元素必须声明 type（可用原语：' + sketchPrimitiveIds().join(' | ') + '）')
        } else if (primitive === null) {
          warn(at + '.type', '未知原语 type=' + JSON.stringify(el.type) + '（按占位块渲染；新原语需在 model/sketch-elements.js 注册）')
        } else if (el.variant != null) {
          if (typeof el.variant !== 'string' || !Object.prototype.hasOwnProperty.call(primitive.variants, el.variant)) {
            warn(at + '.variant', 'type=' + el.type + ' 没有变体 ' + JSON.stringify(el.variant) + '（可用：' + Object.keys(primitive.variants).join(' | ') + '；缺省用默认变体）')
          }
        }

        // role 是可选语义标签（受控词表 24 项）；不参与渲染，不写也合法。
        if (el.role != null) {
          if (typeof el.role !== 'string' || !SKETCH_TAG_SET.has(el.role)) {
            err(at + '.role', 'role 不在受控词表内：' + JSON.stringify(el.role) + '（语义标签见 model/sketch-elements.js 顶部 SKETCH_TAG_GROUPS）')
          }
        }

        if (typeof el.label !== 'string') err(at + '.label', 'label 必须是字符串（真实文案；容器 / 占位可为空串）')
        else if (!el.label.trim() && primitive !== null && !sketchLabelOptional(el.type)) {
          err(at + '.label', 'type=' + String(el.type) + ' 的 label 不能为空（写用户看到的真实文案）')
        }
        if (!el.hint || !String(el.hint).trim()) err(at + '.hint', '每个元素都要有一句人话 hint（这个元素是干什么的）')
        if (el.emphasis != null && !SKETCH_EMPHASIS.includes(el.emphasis)) {
          err(at + '.emphasis', 'emphasis 必须是 ' + SKETCH_EMPHASIS.join(' | ') + '（缺省 normal）')
        }
        if (el.selected != null && typeof el.selected !== 'boolean') warn(at + '.selected', 'selected 建议用布尔值')
        if (el.elements) err(at + '.elements', '元素层级必须用 children 嵌套表达，禁止平铺数组')
        if (el.children != null && !Array.isArray(el.children)) err(at + '.children', 'children 必须是数组')
        if (primitive !== null && primitive.canContain !== true && Array.isArray(el.children) && el.children.length > 0) {
          err(at + '.children', 'type=' + el.type + ' 不能装 children（只有 hstack / vstack / zstack 能装）')
        }

        // 画面插槽（type=screen）：`screen` 指向另一屏；缺失只给警告（允许先放插槽再选画面）
        if (el.screen !== undefined && el.screen !== null) {
          if (typeof el.screen !== 'string' || el.screen.trim() === '') {
            err(at + '.screen', 'screen 必须是画面 id 字符串（插槽要显示哪一屏）')
          } else if (primitive !== null && el.type !== 'screen') {
            warn(at + '.screen', '只有 type=screen 的元素使用 screen 字段（当前 type=' + String(el.type) + '，该字段会被忽略）')
          } else if (!screens.has(el.screen)) {
            err(at + '.screen', '插槽指向的画面不存在：' + el.screen)
          } else {
            const target = screens.get(el.screen)
            if (isSketchObject(target) && !sketchSlotScreenAllowed(target.type)) {
              err(at + '.screen', '插槽不能显示 ' + String(target.type) + ' 画面：只支持 ' + SKETCH_SLOT_SCREEN_TYPES.join(' | ') + '（浮层请用 open 动作）')
            }
          }
        } else if (primitive !== null && el.type === 'screen') {
          warn(at + '.screen', '插槽还没选画面：右栏选一张画面，或用 switch 动作指定切到哪屏')
        }

        if (el.layout != null) {
          if (!isSketchObject(el.layout)) err(at + '.layout', 'layout 必须是对象')
          else {
            const layout = el.layout
            if (layout.size != null) err(at + '.layout.size', 'v3 已把 layout.size 合并进 layout.sizing（' + SKETCH_SIZINGS.join(' | ') + '）：size: xs|sm|md|lg 原样、fit → auto')
            if (layout.fill != null) err(at + '.layout.fill', 'v3 已把 layout.fill 合并进 layout.sizing（' + SKETCH_SIZINGS.join(' | ') + '）：main → grow、cross → stretch、both → fill、none → auto')
            if (layout.sizing != null && !SKETCH_SIZINGS.includes(layout.sizing)) err(at + '.layout.sizing', 'sizing 必须是 ' + SKETCH_SIZINGS.join(' | ') + '（元素在父容器里的尺寸 / 填充意图）')
            if (layout.sizing != null && SKETCH_SIZING_FILLS.includes(layout.sizing) && String(parentType || '') === 'zstack') {
              warn(at + '.layout.sizing', '层叠（zstack）子元素的 sizing=' + String(layout.sizing) + ' 不生效：用 zstack 的 layout.justify / align 控制位置')
            }
            if (layout.gap != null && !SKETCH_GAPS.includes(layout.gap)) err(at + '.layout.gap', 'gap 必须是 ' + SKETCH_GAPS.join(' | ') + '（容器间距档位）')
            if (layout.justify != null && !SKETCH_JUSTIFIES.includes(layout.justify)) err(at + '.layout.justify', 'justify 必须是 ' + SKETCH_JUSTIFIES.join(' | ') + '（主轴对齐）')
            if (layout.align != null && !SKETCH_CROSS_ALIGNS.includes(layout.align)) err(at + '.layout.align', 'align 必须是 ' + SKETCH_CROSS_ALIGNS.join(' | ') + '（交叉轴对齐）')
            if (layout.wrap != null && typeof layout.wrap !== 'boolean') err(at + '.layout.wrap', 'wrap 必须是布尔值（只有 hstack 有意义）')
            if (layout.flow != null) warn(at + '.layout.flow', 'v2 不再使用 layout.flow：容器方向由 type（hstack / vstack / zstack）决定')
            if (layout.place != null) warn(at + '.layout.place', 'v2 已退役 layout.place：方位由容器 + 顺序 + justify/align 表达')
          }
        }

        if (el.data != null) {
          if (primitive !== null && el.type !== 'data') {
            warn(at + '.data', '只有 type=data 的元素使用 data 字段（当前 type=' + String(el.type) + '，该字段会被忽略）')
          }
          if (!isSketchObject(el.data)) err(at + '.data', 'data 必须是对象')
          else {
            const data = el.data
            if (data.kind != null) warn(at + '.data.kind', 'v2 用 variant 表达数据形状（list / table / kv / tree / chart），data.kind 已不再使用')
            if (data.fields != null && (!Array.isArray(data.fields) || data.fields.some((f) => typeof f !== 'string' || !f))) {
              err(at + '.data.fields', 'data.fields 必须是非空字符串数组（列名 / 字段名）')
            }
            if (data.sample != null) {
              if (!Array.isArray(data.sample) || !data.sample.length) err(at + '.data.sample', 'data.sample 必须是非空数组')
              else {
                if (data.sample.length > 3) warn(at + '.data.sample', '示例数据建议 1~2 条，超过 3 条会稀释意图')
                if (Array.isArray(data.fields) && data.fields.length) {
                  const extra = new Set()
                  for (const row of data.sample) {
                    if (!isSketchObject(row)) {
                      err(at + '.data.sample', 'sample 的每一行必须是对象（键 = fields 里的字段名）')
                      continue
                    }
                    for (const key of Object.keys(row)) if (!data.fields.includes(key)) extra.add(key)
                  }
                  if (extra.size) err(at + '.data.sample', 'sample 里出现 fields 没有声明的键：' + [...extra].join(', '))
                }
              }
            }
            if (data.rows != null && (!Number.isInteger(data.rows) || data.rows < 1)) warn(at + '.data.rows', 'data.rows 建议是正整数（预期行数）')
          }
        }

        if (el.states != null) {
          if (!isSketchObject(el.states)) err(at + '.states', 'states 必须是对象')
          else {
            for (const [key, value] of Object.entries(el.states)) {
              if (!SKETCH_STATE_KEYS.includes(key)) err(at + '.states.' + key, '未知状态键（预留：' + SKETCH_STATE_KEYS.join(' | ') + '）')
              if (key !== 'default' && (!isSketchObject(value) || typeof value.label !== 'string')) {
                err(at + '.states.' + key, '状态值必须是 { label, hint? } 对象')
              }
            }
          }
        }

        if (el.actions != null) {
          if (!Array.isArray(el.actions)) err(at + '.actions', 'actions 必须是数组（每项 {trigger, do, target?}）')
          else {
            el.actions.forEach((action, j) => {
              const aa = at + '.actions[' + String(j) + ']'
              if (!isSketchObject(action)) {
                err(aa, '动作必须是对象')
                return
              }
              if (!SKETCH_TRIGGERS.includes(action.trigger)) err(aa + '.trigger', 'trigger 必须是 ' + SKETCH_TRIGGERS.join(' | '))
              if (!SKETCH_DOINGS.includes(action.do)) err(aa + '.do', 'do 必须是 ' + SKETCH_DOINGS.join(' | '))
              if (action.do !== 'close') {
                if (!action.target) err(aa + '.target', action.do + ' 动作必须指定 target 画面')
                else if (!screens.has(action.target)) err(aa + '.target', '动作目标画面不存在：' + action.target)
              } else if (action.target && !screens.has(action.target)) {
                err(aa + '.target', 'close 的目标画面不存在：' + action.target)
              }
              if (action.do === 'switch') {
                if (!action.into) err(aa + '.into', 'switch 动作必须用 into 指定被切换的插槽元素（同一画面里的 type=screen 元素 id）')
                else {
                  if (action.target && screens.has(action.target)) {
                    const target = screens.get(action.target)
                    if (isSketchObject(target) && !sketchSlotScreenAllowed(target.type)) {
                      err(aa + '.target', 'switch 只能切到 ' + SKETCH_SLOT_SCREEN_TYPES.join(' | ') + ' 画面（当前 ' + String(target.type) + '）')
                    }
                  }
                  slotChecks.push({ at: aa + '.into', eid: String(action.into), sid: screenId })
                }
              } else if (action.into != null) {
                warn(aa + '.into', 'into 只对 do=switch 有意义（其他动作会忽略它）')
              }
            })
          }
        }

        if (primitive !== null && el.type === 'data' && el.data == null) {
          warn(at + '.data', 'type=data 的元素建议声明 data（字段名 + 1~2 条真实示例）')
        }
        if (depth === 1 && el.layout && el.layout.sizing) {
          err(at + '.layout.sizing', 'root 不带 layout.sizing（画布档位由画面的 size 声明）')
        }

        for (const child of Array.isArray(el.children) ? el.children : []) {
          walkElement(child, at + '.children[' + String(child && child.id ? child.id : depth) + ']', depth + 1, screenId, String(el.type || ''))
        }
      }

      // ---- 孤立画面（没有任何入口）
      const reachable = new Set()
      const orphanIds = []
      const queue = []
      if (!doc.entry) err('entry', '缺少 entry（从哪个画面开始）')
      if (doc.entry) {
        if (!screens.has(doc.entry)) err('entry', 'entry 指向不存在的画面：' + doc.entry)
        else {
          reachable.add(doc.entry)
          queue.push(doc.entry)
        }
      }
      while (queue.length) {
        const sid = queue.shift()
        const screen = screens.get(sid)
        if (!screen) continue
        const inScreen = elIndex.get(sid) || new Map()
        for (const el of inScreen.values()) {
          // 插槽引用：被嵌进本画面的那屏同样是「看得到的」
          const embedded = String(el.screen || '')
          if (embedded !== '' && screens.has(embedded) && !reachable.has(embedded)) {
            reachable.add(embedded)
            queue.push(embedded)
          }
          for (const action of Array.isArray(el.actions) ? el.actions : []) {
            const target = action.target
            if (target && screens.has(target) && !reachable.has(target)) {
              reachable.add(target)
              queue.push(target)
            }
          }
        }
      }
      for (const screen of screenList) {
        if (!screen || !screen.id) continue
        const isStateVariant = screen.type === 'state' && screen.target && reachable.has(screen.target)
        if (screen.id === doc.entry || reachable.has(screen.id) || isStateVariant) continue
        orphanIds.push(screen.id)
        warn('screens(' + screen.id + ')', '孤立画面：没有任何入口（没有动作指向它，也不是 entry / state 变体）')
      }

      const stats = {
        screens: screenList.length,
        elements: elementCount,
        maxDepth,
        actions: [...elIndex.values()].reduce(
          (sum, inScreen) => sum + [...inScreen.values()].reduce((k, el) => k + (Array.isArray(el.actions) ? el.actions.length : 0), 0),
          0,
        ),
        slots: [...elIndex.values()].reduce(
          (sum, inScreen) => sum + [...inScreen.values()].filter((el) => String(el.type) === 'screen').length,
          0,
        ),
        reachable: [...reachable],
        orphan: orphanIds,
      }
      return { errors, warnings, stats }
    }

    // ---------------------------------------------------------------- 压缩树（贴给 AI 的唯一文本面）

    function quoteSketchText(value) {
      return '"' + String(value ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"'
    }

    /** 元素的短标识：`type/variant`（没有变体只写 type）。 */
    function sketchTypeLabelOf(el) {
      const variantId = sketchVariantIdOf(el)
      return variantId === '' ? String(el.type || '?') : String(el.type) + '/' + variantId
    }

    function sketchElementLine(el, depth) {
      const primitive = sketchPrimitiveOf(el.type)
      const structural = primitive !== null && primitive.canContain === true
      const bits = ['  '.repeat(depth) + '- [' + sketchTypeLabelOf(el) + '#' + String(el.id) + ']']
      bits.push(structural ? 'name=' + quoteSketchText(el.label) : quoteSketchText(el.label))
      if (el.role) bits.push('role=' + String(el.role))
      if (el.selected) bits.push('selected')
      if (el.emphasis && el.emphasis !== 'normal') bits.push('emphasis=' + el.emphasis)
      if (isSketchObject(el.layout)) {
        const layout = el.layout
        const kv = []
        if (layout.sizing) kv.push('sizing=' + layout.sizing)
        if (layout.gap) kv.push('gap=' + layout.gap)
        if (layout.justify) kv.push('justify=' + layout.justify)
        if (layout.align) kv.push('align=' + layout.align)
        if (layout.wrap === true) kv.push('wrap=true')
        if (kv.length) bits.push('layout=' + kv.join(','))
      }
      if (isSketchObject(el.data)) {
        const data = el.data
        let text = 'data=' + sketchVariantIdOf(el)
        if (Array.isArray(data.fields) && data.fields.length) text += '[' + data.fields.join(',') + ']'
        if (Array.isArray(data.sample) && data.sample.length) text += 'x' + String(data.sample.length) + ' 例:' + Object.values(data.sample[0]).join('|')
        bits.push(text)
      }
      if (isSketchObject(el.states)) {
        const parts = Object.entries(el.states).map(([key, value]) => key + ':' + quoteSketchText(value && value.label))
        bits.push('states={' + parts.join(', ') + '}')
      }
      if (typeof el.screen === 'string' && el.screen !== '') bits.push('screen=' + el.screen)
      if (Array.isArray(el.actions) && el.actions.length) {
        bits.push('act=' + el.actions.map((action) => {
          const into = action.do === 'switch' && action.into ? ', into=' + String(action.into) : ''
          return action.trigger + '→' + action.do + (action.target ? '(' + action.target + into + ')' : '')
        }).join('; '))
      }
      bits.push('hint=' + quoteSketchText(el.hint))
      return bits.join(' ')
    }

    function collectSketchLines(el, depth, out) {
      out.push(sketchElementLine(el, depth))
      for (const child of el.children || []) collectSketchLines(child, depth + 1, out)
    }

    function sketchScreenLine(screen) {
      const bits = ['[' + screen.type + ']', screen.id, quoteSketchText(screen.title), 'size=' + (screen.size || 'fit')]
      if (screen.type === 'popover') bits.push('anchor=' + screen.anchor, 'placement=' + (screen.placement || 'bottom-start'))
      if (screen.type === 'state') bits.push('target=' + screen.target, 'state=' + screen.state, 'applyTo=' + (screen.applyTo || []).join(','))
      return bits.join(' ')
    }

    /**
     * 单个元素的「能贴给 AI 的一行」（写 0041 的「复制这条给 AI」，格式只有这一份实现）。
     * 形如 `main-window/btn-save · 保存 · 点了写回文档`。
     */
    function sketchElementBrief(screenId, el) {
      const sid = String(screenId || '')
      const eid = el !== null && el !== undefined && typeof el === 'object' ? String(el.id || '') : ''
      const label = el !== null && el !== undefined && typeof el === 'object' && typeof el.label === 'string' ? el.label : ''
      const hint = el !== null && el !== undefined && typeof el === 'object' && typeof el.hint === 'string' ? el.hint : ''
      return sid + '/' + eid + ' · ' + (label.trim() === '' ? '（无文案）' : label) + ' · ' + (hint.trim() === '' ? '（还没有写 hint）' : hint)
    }

    /**
     * 把整份文档压成「贴进会话就能读懂」的文本树（数据面与 JSON 一致，只是给人 / AI 看）。
     * 不反解析：树只作展示与给 AI 的参考，事实源永远是 JSON。
     */
    function sketchTreeText(doc) {
      if (!isSketchObject(doc)) return ''
      const style = isSketchObject(doc.style) ? doc.style : {}
      const accent = style.accent ? style.accent.hue + (style.accent.usage ? '(' + style.accent.usage + ')' : '') : '未声明'
      const screens = Array.isArray(doc.screens) ? doc.screens : []
      const out = []
      out.push('# ' + SKETCH_FORMAT + ' · ' + (doc.title || doc.name) + ' · screens=' + String(screens.length) + ' · entry=' + String(doc.entry || ''))
      out.push('# style: density=' + (style.density || '未声明') + ' radius=' + (style.radius || '未声明') + ' accent=' + accent + ' ref=' + quoteSketchText(style.reference || '未声明'))
      out.push('# read: 2 空格缩进 = 父子嵌套；[type/variant#id] 是元素原语与变体；"文案" = 屏幕上可见的真实文案，name="…" = 容器名（不渲染成文字）；role=语义标签（可空）；layout：sizing=auto|xs|sm|md|lg|grow|stretch|fill（单值：auto 按内容、xs~lg 固定宽、grow/stretch/fill 沿父容器主轴 / 交叉轴 / 两轴占满） gap=none|xs|sm|md|lg justify=start|center|end|between|around（主轴） align=start|center|end|stretch（交叉轴）；emphasis=primary|muted；hint=一句人话；act=触发→动作(目标画面；close 的目标 = 关闭后落到哪一屏；switch 额外带 into=插槽元素)；screen=<画面 id> = 该插槽显示哪一屏')
      out.push('# screen: [type] id "title" size=… | intent="…"；popover 额外带 anchor/placement；state 带 target/state/applyTo（root 继承 target）')
      out.push('')
      for (const screen of screens) {
        out.push(sketchScreenLine(screen))
        if (screen.intent) out.push('  intent=' + quoteSketchText(screen.intent))
        if (screen.root) {
          const body = []
          collectSketchLines(screen.root, 1, body)
          out.push(...body)
        } else if (screen.type === 'state') {
          out.push('  root=继承 ' + String(screen.target) + '（应用 ' + String(screen.state) + ' 变体）')
        }
        out.push('')
      }
      return out.join('\n').replace(/\n+$/, '\n')
    }

    // ---------------------------------------------------------------- 导入

    /**
     * 解析粘贴 / 导入的 JSON 文本。
     * @returns {{ document: object | null, error: string }}
     */
    function parseSketchText(text) {
      const raw = typeof text === 'string' ? text.trim() : ''
      if (raw === '') return { document: null, error: '先粘贴 ui-sketch JSON 文本。' }
      let parsed
      try {
        parsed = JSON.parse(raw)
      } catch (error) {
        return { document: null, error: 'JSON 解析失败：' + (error !== null && typeof error === 'object' && error.message ? error.message : String(error)) }
      }
      if (!isSketchObject(parsed)) return { document: null, error: '顶层必须是 ui-sketch 文档对象（不是数组 / 基本类型）。' }
      return { document: parsed, error: '' }
    }

    // ==== src/client/capabilities/sketches/model/projection.js ====
    /**
     * dsh-vibe-studio — sketches 能力 Model：布局投影（唯一实现源）
     *
     * 把文档里的「意图字段」翻译成只读渲染用的样式对象 / 数据占位行：
     *   type（hstack / vstack / zstack）→ flex 方向 / 网格叠放
     *   layout.justify  → justify-content（主轴，**不是** CSS align-items）
     *   layout.align    → align-items（交叉轴）
     *   layout.gap      → gap（档位 → 像素，SKETCH_GAP_PX）
     *   layout.fill     → flex-grow（main）/ align-self: stretch（cross）
     *   layout.sizing   → 单值：auto / xs~lg（档位像素）/ grow（主轴）/ stretch（交叉轴）/ fill（两轴）
     *                     （SKETCH_SIZE_TIERS 只在这里出现；文档里永远没有像素）
     *   screen.size / type → 画布档位宽度
     *   插槽（type=screen）→ 角标文字（显示哪一屏 / 未选择 / 第几层）
     *
     * 编辑器画布与只读预览共用这一份（提案 0037 §11 风险：两套投影漂移即缺陷）。
     * 纯函数：不碰 React / DOM / 网络。
     */

    /** 元素档位 / 画布档位 → 像素（唯一允许出现像素的地方）。 */
    const SKETCH_SIZE_TIERS = {
      xs: { el: 96, screen: 360 },
      sm: { el: 160, screen: 480 },
      md: { el: 240, screen: 640 },
      lg: { el: 360, screen: 900 },
      xl: { el: null, screen: 1100 },
    }

    /** 主轴对齐档位 → flex 值。 */
    const SKETCH_JUSTIFY_CSS = {
      start: 'flex-start',
      center: 'center',
      end: 'flex-end',
      between: 'space-between',
      around: 'space-around',
    }

    /** 交叉轴对齐档位 → flex 值（拉伸是默认意图：让容器里的子元素自然铺满宽度）。 */
    const SKETCH_ALIGN_CSS = {
      start: 'flex-start',
      center: 'center',
      end: 'flex-end',
      stretch: 'stretch',
    }

    /**
     * 元素自身的样式（尺寸档位 + 填充意图 + 层叠落格）。
     * @param {object} el 元素（读 layout / type）
     * @param {string} [parentType] 父容器原语（zstack 子元素要落到同一格）
     */
    function sketchSelfSizeStyle(el, parentType) {
      const type = el !== null && typeof el === 'object' ? String(el.type || '') : ''
      const style = {}
      if (type === 'spacer') {
        // 显式空白兄弟：两轴都吃剩余空间（与 sizing 无关）
        style.flex = '1 1 auto'
        style.minWidth = '0px'
        style.minHeight = '0px'
      } else {
        // 单值 sizing（v3 / R-47）：一个元素只有一种占位意图，两字段的冲突不再可能出现。
        const sizing = sketchSizingOf(el)
        if (SKETCH_SIZING_TIERS.includes(sizing)) {
          const tier = SKETCH_SIZE_TIERS[sizing]
          if (tier && tier.el) style.width = String(tier.el) + 'px'
          style.flex = '0 0 auto'
        } else if (sizing === 'grow') {
          style.flex = '1 1 auto'
        } else if (sizing === 'stretch') {
          style.flex = '0 0 auto'
          style.alignSelf = 'stretch'
        } else if (sizing === 'fill') {
          style.flex = '1 1 auto'
          style.alignSelf = 'stretch'
        } else {
          style.flex = '0 0 auto'
        }
      }
      if (String(parentType || '') === 'zstack') style.gridArea = 'stack'
      return style
    }

    /** 容器的排布意图 → flex / grid 样式（justify = 主轴；align = 交叉轴）。 */
    function sketchStackStyle(el) {
      const type = el !== null && typeof el === 'object' ? String(el.type || '') : ''
      const layout = el !== null && typeof el === 'object' && el.layout !== null && typeof el.layout === 'object' ? el.layout : {}
      const gap = typeof layout.gap === 'string' && Object.prototype.hasOwnProperty.call(SKETCH_GAP_PX, layout.gap) ? SKETCH_GAP_PX[layout.gap] : SKETCH_GAP_PX.sm
      const justify = typeof layout.justify === 'string' ? layout.justify : 'start'
      const align = typeof layout.align === 'string' ? layout.align : 'stretch'
      if (type === 'zstack') {
        return {
          display: 'grid',
          gridTemplateAreas: '"stack"',
          gap: String(gap) + 'px',
          justifyItems: SKETCH_ALIGN_CSS[justify] || 'stretch',
          alignItems: SKETCH_ALIGN_CSS[align] || 'stretch',
        }
      }
      return {
        display: 'flex',
        flexDirection: type === 'hstack' ? 'row' : 'column',
        flexWrap: layout.wrap === true && type === 'hstack' ? 'wrap' : 'nowrap',
        gap: String(gap) + 'px',
        justifyContent: SKETCH_JUSTIFY_CSS[justify] || 'flex-start',
        alignItems: SKETCH_ALIGN_CSS[align] || 'stretch',
      }
    }

    /** 画面档位 → 画布宽度像素（0 = 自适应，交给锚点定位）。 */
    function sketchScreenWidth(screen) {
      if (!screen || typeof screen !== 'object') return 0
      if (screen.type === 'panel') return 340
      if (screen.type === 'modal') return { xs: 340, sm: 420, md: 560, lg: 720 }[screen.size] || 520
      if (screen.type === 'popover') return 0
      return (SKETCH_SIZE_TIERS[screen.size] && SKETCH_SIZE_TIERS[screen.size].screen) || 0
    }

    /** 画布内边距（世界层 padding）：算「放下这张图需要多宽」时两侧各算一份。 */
    const SKETCH_CANVAS_PAD = 24

    /**
     * 画布适配（R-50 / 提案 0045）：把设计宽度装进可用宽度。
     *
     * - 画面有档位宽度（window / page / panel / modal）→ 需要「设计宽 + 左右内边距」；
     *   画布比它窄时整体等比缩小（`scale < 1`），宽了就 1:1（`scale = 1`，绝不放大）。
     * - 自适应画面（popover / 未声明档位）或还没量到画布宽度（首帧 / 旧宿主 / 探针）→ `scale = 1`，
     *   与改动前完全一致。
     *
     * 纯函数（不碰 DOM），视图与探针共用同一份口径。
     * @param {number} canvasWidth 画布可用宽度（视觉 px）
     * @param {number} screenWidth 画面设计宽度（0 = 自适应）
     */
    function sketchCanvasFit(canvasWidth, screenWidth) {
      const canvas = typeof canvasWidth === 'number' && Number.isFinite(canvasWidth) && canvasWidth > 0 ? canvasWidth : 0
      const design = typeof screenWidth === 'number' && Number.isFinite(screenWidth) && screenWidth > 0 ? screenWidth : 0
      const neededWidth = design > 0 ? design + SKETCH_CANVAS_PAD * 2 : 0
      if (neededWidth === 0 || canvas === 0) return { designWidth: design, neededWidth, scale: 1 }
      const scale = canvas < neededWidth ? canvas / neededWidth : 1
      return { designWidth: design, neededWidth, scale: scale > 0 ? scale : 1 }
    }

    /** 数据元素的占位行：没有 sample 时按 fields / rows 生成（保证画得出来）。 */
    function sketchSampleRows(data) {
      const value = data || {}
      if (Array.isArray(value.sample) && value.sample.length) return value.sample
      const fields = Array.isArray(value.fields) && value.fields.length ? value.fields : ['示例']
      const count = Math.min(value.rows || 3, 5)
      return Array.from({ length: count }, (_, index) => Object.fromEntries(fields.map((field) => [field, field + ' ' + String(index + 1)])))
    }

    /** 表格 / 键值 / 树的列名：优先 fields，其次第一行的键。 */
    function sketchDataFields(el) {
      const data = (el && el.data) || {}
      if (Array.isArray(data.fields) && data.fields.length) return data.fields
      const rows = sketchSampleRows(data)
      return rows.length && rows[0] !== null && typeof rows[0] === 'object' ? Object.keys(rows[0]) : []
    }

    /** 动作的一行文字（给问题面板 / 画布角标 / 预览提示用）。 */
    function sketchActionText(action) {
      if (!action || typeof action !== 'object') return ''
      const into = action.do === 'switch' && action.into ? ', into=' + String(action.into) : ''
      return String(action.trigger) + ' → ' + String(action.do) + (action.target ? '(' + action.target + into + ')' : '')
    }

    /** 画面标题（插槽角标用；未知画面回落 id）。 */
    function sketchScreenTitleOf(doc, screenId) {
      const id = String(screenId || '')
      if (id === '') return ''
      const screen = sketchScreenOf(doc, id)
      const title = screen !== null && typeof screen === 'object' ? String(screen.title || '') : ''
      return title === '' ? id : title
    }

    /**
     * 插槽的角标文字：`<label> · 显示 <画面标题>`；未选择画面给明确的下一步提示。
     * 纯展示（画布 / 图层树 / 预览提示共用），不做校验。
     */
    function sketchSlotLabelOf(doc, el, overrideId) {
      const override = String(overrideId || '')
      const wanted = override !== '' ? override : String((el && el.screen) || '')
      const label = el && typeof el.label === 'string' ? el.label : ''
      if (wanted === '') return (label !== '' ? label + ' · ' : '') + '未选择画面'
      const title = sketchScreenTitleOf(doc, wanted)
      return (label !== '' ? label + ' · ' : '') + '显示 ' + title
    }

    /** 数据形状的一行摘要（贴给 AI 前的人读检查）。 */
    function sketchDataSummary(el) {
      const data = el && el.data
      if (!data) return ''
      let text = sketchVariantIdOf(el)
      if (Array.isArray(data.fields) && data.fields.length) text += '[' + data.fields.join(',') + ']'
      if (Array.isArray(data.sample) && data.sample.length) text += ' ×' + String(data.sample.length) + ' 条示例'
      return text
    }

    /**
     * 插槽解析（画布 / 探针 / 预览共用的唯一口径，INV-1）。
     * 状态：ok / missing（未选画面）/ dangling（画面不存在或没有 root）/ unsupported（浮层画面）/
     * cycle（引用成环）/ deep（A1 只内嵌一层，第 2 层只画占位）。
     * @param {object} doc 文档
     * @param {object} el 插槽元素
     * @param {{ overrides?: object, slotDepth?: number, chain?: string[] }} [options]
     *   预览里 `overrides` 覆盖元素自己的 `screen`（点 switch 换的那一屏）；`chain` 是外层已展开的画面 id。
     */
    function sketchSlotStateOf(doc, el, options) {
      const settings = options !== null && options !== undefined && typeof options === 'object' ? options : {}
      const overrides = settings.overrides !== null && settings.overrides !== undefined && typeof settings.overrides === 'object' ? settings.overrides : {}
      const slotDepth = typeof settings.slotDepth === 'number' ? settings.slotDepth : 0
      const chain = Array.isArray(settings.chain) ? settings.chain : []
      const overrideId = typeof overrides[String(el && el.id)] === 'string' ? overrides[String(el && el.id)] : ''
      const wanted = overrideId !== '' ? overrideId : String((el && el.screen) || '')
      const screen = wanted === '' ? null : sketchScreenOf(doc, wanted)
      const base = { wanted, screen, overrideId }
      if (wanted === '') {
        return { ...base, state: 'missing', note: '还没选画面：右栏给它选一张，或用 switch 动作指定点谁切到哪屏' }
      }
      if (screen === null) return { ...base, state: 'dangling', note: '指向的画面不存在：' + wanted }
      if (!sketchSlotScreenAllowed(screen.type)) {
        return { ...base, state: 'unsupported', note: '插槽只能显示 window / panel / page（' + wanted + ' 是 ' + String(screen.type) + '）' }
      }
      if (!isSketchObject(screen.root)) return { ...base, state: 'dangling', note: '这屏没有元素树（root 缺失）：' + wanted }
      if (chain.indexOf(wanted) >= 0) {
        return { ...base, state: 'cycle', note: '画面引用成环：' + chain.concat([wanted]).join(' → ') }
      }
      if (slotDepth >= 1) {
        return { ...base, state: 'deep', note: '第 2 层插槽：只画占位（A1 只内嵌一层），要细看就单独切到「' + wanted + '」' }
      }
      return { ...base, state: 'ok', note: '' }
    }

    /**
     * 预览里的插槽切换（纯函数）：返回新的 `screenId → { 插槽元素 id → 画面 id }` 映射。
     * 无效动作（缺 into / 缺 target / 目标画面不存在）原样返回入参，不改状态。
     */
    function applySketchSlotSwitch(doc, previewSlots, screenId, action) {
      const current = previewSlots !== null && previewSlots !== undefined && typeof previewSlots === 'object' ? previewSlots : {}
      const sid = String(screenId || '')
      const into = action !== null && action !== undefined && typeof action === 'object' ? String(action.into || '') : ''
      const target = action !== null && action !== undefined && typeof action === 'object' ? String(action.target || '') : ''
      if (sid === '' || into === '' || target === '' || sketchScreenOf(doc, target) === null) return current
      const out = {}
      for (const key of Object.keys(current)) out[key] = current[key]
      const layer = current[sid] !== null && current[sid] !== undefined && typeof current[sid] === 'object' ? current[sid] : {}
      const next = {}
      for (const key of Object.keys(layer)) next[key] = layer[key]
      next[into] = target
      out[sid] = next
      return out
    }

    /** 画面类型的短标签（画面列表 / 预览横幅用）。 */
    function sketchScreenTypeText(type) {
      return {
        window: '窗口',
        panel: '侧栏面板',
        modal: '对话框',
        popover: '浮层',
        page: '整页',
        state: '状态变体',
      }[type] || String(type || '')
    }

    // ==== src/client/capabilities/sketches/model/history.js ====
    /**
     * dsh-vibe-studio — sketches 能力 Model：撤销栈（快照式）
     *
     * 提案 0037 §8.1 原本设想「命令日志（reorder/reparent/resize/align/set 字段）」，
     * 落地时改为**快照栈**：文档上限 512 KB、单图 ≤500 元素，快照成本可控；
     * 命令日志需要每个命令写逆操作，反而更容易在拖拽 / 改字段混用时丢状态（记录为与提案的偏差）。
     *
     * 快照 = { doc, screenId, selection }；每次 commit 前由 ViewModel 深拷贝一份，
     * 撤销 / 重做只换引用，不原地改历史条目。纯函数：不碰 React / DOM / 网络。
     */

    /** 建一个只有当前状态的撤销栈。 */
    function createSketchHistory(snapshot) {
      return { entries: snapshot === undefined ? [] : [snapshot], index: snapshot === undefined ? -1 : 0 }
    }

    /**
     * 压入一份新快照（丢弃当前位置之后的重做分支；超过上限丢最早的）。
     * @param {{ entries: any[], index: number }} history
     * @param {any} snapshot
     */
    function pushSketchSnapshot(history, snapshot) {
      const entries = history.entries.slice(0, history.index + 1)
      entries.push(snapshot)
      while (entries.length > SKETCH_HISTORY_LIMIT) entries.shift()
      return { entries, index: entries.length - 1 }
    }

    /** 撤销一步：返回 { history, snapshot }；无可撤销时返回 null。 */
    function undoSketch(history) {
      if (!history || history.index <= 0) return null
      const index = history.index - 1
      return { history: { entries: history.entries, index }, snapshot: history.entries[index] }
    }

    /** 重做一步：返回 { history, snapshot }；无可重做时返回 null。 */
    function redoSketch(history) {
      if (!history || history.index >= history.entries.length - 1) return null
      const index = history.index + 1
      return { history: { entries: history.entries, index }, snapshot: history.entries[index] }
    }

    /** 当前快照 / 可撤销 / 可重做（View 只读这三个值）。 */
    function sketchHistoryState(history) {
      const safe = history && Array.isArray(history.entries) ? history : { entries: [], index: -1 }
      return {
        snapshot: safe.entries[safe.index] ?? null,
        canUndo: safe.index > 0,
        canRedo: safe.index < safe.entries.length - 1,
        index: safe.index,
        size: safe.entries.length,
      }
    }

    // ==== src/client/capabilities/sketches/model/sketch-edit.js ====
    /**
     * dsh-vibe-studio — sketches 能力 Model：文档编辑操作（唯一写入路径）
     *
     * 所有编辑都收敛成「改意图字段」的纯函数：深拷贝一份文档、改这一份、返回 `{ document, patch }`。
     * patch 只含意图（op + 目标 + 顺序 / 档位 / 字段名），**不含任何坐标 / 像素字段**；
     * ViewModel 把 patch 压进撤销栈，探针据此断言「拖拽只产生意图」。
     *
     * v2（R-40）允许的写入：
     *   - 同容器重排 / 换容器（只能落到 hstack / vstack / zstack）；
     *   - 插入元素：`{ type, variant, role }`，默认文案 / 默认数据来自 model/sketch-elements.js；
     *   - 插入常用组合：`{ preset }`，一次插入一棵小树（id 统一换成本屏唯一 id）；
     *   - 尺寸档位：layout.size（xs / sm / md / lg / fit）；
     *   - 语义字段：label / hint / emphasis / selected / role / variant / layout / data / states / actions。
     * 纯函数：不碰 React / DOM / 网络。
     */

    /** 原语是否允许 children（注册表是唯一来源）。 */
    function sketchCanContain(type) {
      return sketchCanContainType(type)
    }

    /** 按 id 取画面。 */
    function sketchScreenOf(doc, screenId) {
      if (!doc || !Array.isArray(doc.screens)) return null
      return doc.screens.find((screen) => screen && screen.id === screenId) || null
    }

    /** 深拷贝 + 突变：所有编辑的唯一入口（保证历史快照不被原地改）。 */
    function editSketchDoc(doc, mutate) {
      const next = cloneSketchDoc(doc)
      mutate(next)
      return next
    }

    /**
     * 把一个元素移到目标容器的指定下标（同容器重排 / 换父共用；只留一组落点逻辑）。
     * @returns {{ document: object, patch: object | null, reason: string }}
     */
    function moveSketchNode(doc, input) {
      const settings = isSketchObject(input) ? input : {}
      const screenId = String(settings.screenId || '')
      const elId = String(settings.elId || '')
      const hostElId = String(settings.hostElId || '')
      const index = Number.isInteger(settings.index) ? settings.index : 0
      const screen = sketchScreenOf(doc, screenId)
      if (!screen || !screen.root) return { document: doc, patch: null, reason: 'SCREEN_NOT_FOUND' }
      if (elId === hostElId) return { document: doc, patch: null, reason: 'DROP_ON_SELF' }
      const from = findParentOf(screen.root, elId)
      const el = findElementById(screen.root, elId)
      if (!from || !el) return { document: doc, patch: null, reason: 'ELEMENT_NOT_FOUND' }
      const hostEl = hostElId === '' || hostElId === screen.root.id ? screen.root : findElementById(screen.root, hostElId)
      if (!hostEl) return { document: doc, patch: null, reason: 'HOST_NOT_FOUND' }
      if (!sketchCanContain(hostEl.type)) return { document: doc, patch: null, reason: 'HOST_NOT_CONTAINER' }
      // 不允许把节点拖进自己的子树（否则整棵子树从文档里消失）。
      if (hostEl.id === el.id || findElementById(el, hostEl.id) !== null) {
        return { document: doc, patch: null, reason: 'DROP_INTO_SELF' }
      }
      const document = editSketchDoc(doc, (draft) => {
        const draftScreen = sketchScreenOf(draft, screenId)
        const draftFrom = findParentOf(draftScreen.root, elId)
        const draftEl = findElementById(draftScreen.root, elId)
        const draftHost = hostElId === '' || hostElId === draftScreen.root.id
          ? draftScreen.root
          : findElementById(draftScreen.root, hostElId)
        draftHost.children = Array.isArray(draftHost.children) ? draftHost.children : []
        draftFrom.parent.children.splice(draftFrom.index, 1)
        // 同容器内：删掉原位置后，目标下标要按删前位置修正。
        let at = index
        if (draftFrom.parent === draftHost && draftFrom.index < index) at -= 1
        at = Math.max(0, Math.min(at, draftHost.children.length))
        draftHost.children.splice(at, 0, draftEl)
      })
      return {
        document,
        patch: { op: 'move', screenId, elId, hostElId: hostEl.id === screen.root.id ? '' : hostEl.id, index },
        reason: '',
      }
    }

    /** 插入时的 id 前缀：有变体用变体脸（button-01），否则用原语（vstack-01）。 */
    function sketchIdPrefixOf(element) {
      const face = sketchFaceOf(element)
      return face !== null && face !== '' ? face : String(element.type || 'element')
    }

    /**
     * 把模板小树物化进屏幕：给每个节点分配本屏唯一 id（模板里的 id 只是占位）。
     * @returns {object} 分配好 id 的新树
     */
    function materializeSketchTree(screen, template, taken) {
      const used = taken instanceof Set ? taken : new Set(screen && screen.root ? flattenElements(screen.root).map((el) => el.id) : [])
      const walk = (source) => {
        const node = JSON.parse(JSON.stringify(source))
        const prefix = sketchIdPrefixOf(node)
        let n = 1
        let id = prefix + '-' + String(n).padStart(2, '0')
        while (used.has(id)) {
          n += 1
          id = prefix + '-' + String(n).padStart(2, '0')
        }
        used.add(id)
        node.id = id
        if (Array.isArray(node.children)) node.children = node.children.map((child) => walk(child))
        return node
      }
      return walk(template)
    }

    /**
     * 往容器里插入一个新元素（组件库拖入 / 点选新增）。
     * @param {{ screenId: string, hostElId?: string, index?: number, type: string, variant?: string, role?: string }} input
     * @returns {{ document: object, patch: object | null, element: object | null, reason: string }}
     */
    function insertSketchNode(doc, input) {
      const settings = isSketchObject(input) ? input : {}
      const screenId = String(settings.screenId || '')
      const hostElId = String(settings.hostElId || '')
      const type = String(settings.type || '')
      const variant = typeof settings.variant === 'string' ? settings.variant : ''
      const index = Number.isInteger(settings.index) ? settings.index : 0
      const screen = sketchScreenOf(doc, screenId)
      if (!screen || !screen.root) return { document: doc, patch: null, element: null, reason: 'SCREEN_NOT_FOUND' }
      if (sketchPrimitiveOf(type) === null) return { document: doc, patch: null, element: null, reason: 'TYPE_NOT_ALLOWED' }
      const hostEl = hostElId === '' || hostElId === screen.root.id ? screen.root : findElementById(screen.root, hostElId)
      if (!hostEl) return { document: doc, patch: null, element: null, reason: 'HOST_NOT_FOUND' }
      if (!sketchCanContain(hostEl.type)) return { document: doc, patch: null, element: null, reason: 'HOST_NOT_CONTAINER' }
      const id = uniqueElementId(screen, patchPrefixOf(type, variant))
      const element = sketchDefaultElement(type, variant, id, settings.role)
      if (element === null) return { document: doc, patch: null, element: null, reason: 'TYPE_NOT_ALLOWED' }
      const document = editSketchDoc(doc, (draft) => {
        const draftScreen = sketchScreenOf(draft, screenId)
        const draftHost = hostElId === '' || hostElId === draftScreen.root.id
          ? draftScreen.root
          : findElementById(draftScreen.root, hostElId)
        draftHost.children = Array.isArray(draftHost.children) ? draftHost.children : []
        const at = Math.max(0, Math.min(index, draftHost.children.length))
        draftHost.children.splice(at, 0, element)
      })
      return {
        document,
        patch: { op: 'insert', screenId, elId: id, type, variant: element.variant === undefined ? '' : element.variant, role: element.role === undefined ? '' : element.role, hostElId: hostEl.id === screen.root.id ? '' : hostEl.id, index },
        element,
        reason: '',
      }
    }

    /** 插入时的默认 id 前缀（与 uniqueElementId 的清理口径一致）。 */
    function patchPrefixOf(type, variant) {
      const primitive = sketchPrimitiveOf(type)
      const variants = primitive !== null ? primitive.variants : {}
      const descriptor = variant !== '' && Object.prototype.hasOwnProperty.call(variants, variant) ? variants[variant] : null
      return descriptor !== null && typeof descriptor.face === 'string' ? descriptor.face : String(type || 'element')
    }

    /**
     * 插入一棵常用组合（预设）：整棵小树一次落进容器，id 全部分配为本屏唯一。
     * @param {{ screenId: string, hostElId?: string, index?: number, preset: string }} input
     * @returns {{ document: object, patch: object | null, element: object | null, reason: string }}
     */
    function insertSketchPreset(doc, input) {
      const settings = isSketchObject(input) ? input : {}
      const screenId = String(settings.screenId || '')
      const hostElId = String(settings.hostElId || '')
      const preset = String(settings.preset || '')
      const index = Number.isInteger(settings.index) ? settings.index : 0
      const screen = sketchScreenOf(doc, screenId)
      if (!screen || !screen.root) return { document: doc, patch: null, element: null, reason: 'SCREEN_NOT_FOUND' }
      const template = sketchPresetTemplate(preset)
      if (template === null) return { document: doc, patch: null, element: null, reason: 'PRESET_NOT_ALLOWED' }
      const hostEl = hostElId === '' || hostElId === screen.root.id ? screen.root : findElementById(screen.root, hostElId)
      if (!hostEl) return { document: doc, patch: null, element: null, reason: 'HOST_NOT_FOUND' }
      if (!sketchCanContain(hostEl.type)) return { document: doc, patch: null, element: null, reason: 'HOST_NOT_CONTAINER' }
      const element = materializeSketchTree(screen, template)
      const document = editSketchDoc(doc, (draft) => {
        const draftScreen = sketchScreenOf(draft, screenId)
        const draftHost = hostElId === '' || hostElId === draftScreen.root.id
          ? draftScreen.root
          : findElementById(draftScreen.root, hostElId)
        draftHost.children = Array.isArray(draftHost.children) ? draftHost.children : []
        const at = Math.max(0, Math.min(index, draftHost.children.length))
        draftHost.children.splice(at, 0, element)
      })
      return {
        document,
        patch: { op: 'insert-preset', screenId, preset, elId: element.id, hostElId: hostEl.id === screen.root.id ? '' : hostEl.id, index },
        element,
        reason: '',
      }
    }

    /** 删除元素（画面 root 不可删）。 */
    function removeSketchNode(doc, input) {
      const settings = isSketchObject(input) ? input : {}
      const screenId = String(settings.screenId || '')
      const elId = String(settings.elId || '')
      const screen = sketchScreenOf(doc, screenId)
      if (!screen || !screen.root) return { document: doc, patch: null, reason: 'SCREEN_NOT_FOUND' }
      const from = findParentOf(screen.root, elId)
      if (!from) return { document: doc, patch: null, reason: 'ELEMENT_NOT_FOUND' }
      const document = editSketchDoc(doc, (draft) => {
        const draftScreen = sketchScreenOf(draft, screenId)
        const draftFrom = findParentOf(draftScreen.root, elId)
        draftFrom.parent.children.splice(draftFrom.index, 1)
      })
      return { document, patch: { op: 'remove', screenId, elId }, reason: '' }
    }

    /**
     * 批量改元素字段（右栏 inspector 的唯一写入口）。
     * fields 只允许语义字段：label / hint / emphasis / selected / type / variant / role / layout / data / states / actions。
     * @returns {{ document: object, patch: object | null, reason: string }}
     */
    function setSketchNodeFields(doc, input) {
      const settings = isSketchObject(input) ? input : {}
      const screenId = String(settings.screenId || '')
      const elId = String(settings.elId || '')
      const fields = isSketchObject(settings.fields) ? settings.fields : {}
      const names = Object.keys(fields)
      if (names.length === 0) return { document: doc, patch: null, reason: 'NO_FIELDS' }
      const screen = sketchScreenOf(doc, screenId)
      if (!screen || !screen.root) return { document: doc, patch: null, reason: 'SCREEN_NOT_FOUND' }
      if (!findElementById(screen.root, elId)) return { document: doc, patch: null, reason: 'ELEMENT_NOT_FOUND' }
      const document = editSketchDoc(doc, (draft) => {
        const draftScreen = sketchScreenOf(draft, screenId)
        const el = findElementById(draftScreen.root, elId)
        for (const name of names) {
          const value = fields[name]
          if (value === undefined) delete el[name]
          else el[name] = JSON.parse(JSON.stringify(value))
        }
      })
      return { document, patch: { op: 'set', screenId, elId, fields: names }, reason: '' }
    }

    /** 改「尺寸 / 弹性」单值（拖右边缘松手与右栏下拉的唯一落库形态，v3 / R-47）。 */
    function setSketchSizing(doc, input) {
      const settings = isSketchObject(input) ? input : {}
      const screenId = String(settings.screenId || '')
      const elId = String(settings.elId || '')
      const sizing = String(settings.sizing || '')
      if (!SKETCH_SIZINGS.includes(sizing)) return { document: doc, patch: null, reason: 'SIZE_NOT_ALLOWED' }
      const screen = sketchScreenOf(doc, screenId)
      if (!screen || !screen.root) return { document: doc, patch: null, reason: 'SCREEN_NOT_FOUND' }
      const el = findElementById(screen.root, elId)
      if (!el) return { document: doc, patch: null, reason: 'ELEMENT_NOT_FOUND' }
      const document = editSketchDoc(doc, (draft) => {
        const target = findElementById(sketchScreenOf(draft, screenId).root, elId)
        target.layout = isSketchObject(target.layout) ? target.layout : {}
        target.layout.sizing = sizing
        if (sizing !== 'auto') return
        // auto = 缺省：不落键，避免文档里堆一堆无意义的默认值
        delete target.layout.sizing
        if (Object.keys(target.layout).length === 0) delete target.layout
      })
      return { document, patch: { op: 'sizing', screenId, elId, sizing }, reason: '' }
    }

    /** 改元素 id（kebab 校验由调用方给提示，这里只拒绝非法值）。 */
    function renameSketchNode(doc, input) {
      const settings = isSketchObject(input) ? input : {}
      const screenId = String(settings.screenId || '')
      const elId = String(settings.elId || '')
      const nextId = String(settings.nextId || '').trim()
      if (!isSketchKebab(nextId)) return { document: doc, patch: null, reason: 'ID_NOT_KEBAB' }
      const screen = sketchScreenOf(doc, screenId)
      if (!screen || !screen.root) return { document: doc, patch: null, reason: 'SCREEN_NOT_FOUND' }
      if (!findElementById(screen.root, elId)) return { document: doc, patch: null, reason: 'ELEMENT_NOT_FOUND' }
      if (nextId !== elId && findElementById(screen.root, nextId)) return { document: doc, patch: null, reason: 'ID_TAKEN' }
      const document = editSketchDoc(doc, (draft) => {
        findElementById(sketchScreenOf(draft, screenId).root, elId).id = nextId
      })
      return { document, patch: { op: 'rename', screenId, elId, nextId }, reason: '' }
    }

    /**
     * 改画面字段（title / intent / size / anchor / placement / target / state / applyTo）。
     * type 不在可改范围内（改类型等于换一种画面，删了重建更清楚）。
     */
    function setSketchScreenFields(doc, input) {
      const settings = isSketchObject(input) ? input : {}
      const screenId = String(settings.screenId || '')
      const fields = isSketchObject(settings.fields) ? settings.fields : {}
      const names = Object.keys(fields)
      if (names.length === 0) return { document: doc, patch: null, reason: 'NO_FIELDS' }
      const screen = sketchScreenOf(doc, screenId)
      if (!screen) return { document: doc, patch: null, reason: 'SCREEN_NOT_FOUND' }
      const document = editSketchDoc(doc, (draft) => {
        const target = sketchScreenOf(draft, screenId)
        for (const name of names) {
          if (name === 'type') continue
          const value = fields[name]
          if (value === undefined) delete target[name]
          else target[name] = JSON.parse(JSON.stringify(value))
        }
      })
      return { document, patch: { op: 'screen', screenId, fields: names.filter((name) => name !== 'type') }, reason: '' }
    }

    /** 新增画面（停在列表末尾；不自动改 entry）。 */
    function addSketchScreen(doc, input) {
      const settings = isSketchObject(input) ? input : {}
      const type = String(settings.type || 'window')
      if (!SKETCH_SCREEN_TYPES.includes(type)) return { document: doc, patch: null, screen: null, reason: 'TYPE_NOT_ALLOWED' }
      const title = String(settings.title || '').trim() || '新画面'
      const base = type === 'state' ? 'screen-state' : 'screen'
      const existing = new Set((Array.isArray(doc.screens) ? doc.screens : []).map((screen) => screen.id))
      let n = 1
      let id = base + '-' + String(n)
      while (existing.has(id)) {
        n += 1
        id = base + '-' + String(n)
      }
      const screen = {
        id,
        type,
        title,
        size: type === 'modal' ? 'sm' : type === 'popover' ? 'fit' : 'md',
        intent: '',
      }
      if (type === 'state') {
        screen.target = String(settings.target || doc.entry || '')
        screen.state = 'empty'
        screen.applyTo = []
      } else {
        screen.root = { id: 'root', type: 'vstack', role: 'region', label: '', hint: '画面根容器：子元素按纵向排列' }
        if (type === 'popover') {
          screen.anchor = ''
          screen.placement = 'bottom-start'
        }
      }
      const document = editSketchDoc(doc, (draft) => {
        draft.screens.push(screen)
      })
      return { document, patch: { op: 'add-screen', screenId: id, type }, screen, reason: '' }
    }

    /** 删除画面（至少保留一个；删掉 entry 时回落到第一个画面）。 */
    function removeSketchScreen(doc, screenId) {
      const screens = Array.isArray(doc.screens) ? doc.screens : []
      if (screens.length <= 1) return { document: doc, patch: null, reason: 'LAST_SCREEN' }
      const at = screens.findIndex((screen) => screen && screen.id === screenId)
      if (at < 0) return { document: doc, patch: null, reason: 'SCREEN_NOT_FOUND' }
      const document = editSketchDoc(doc, (draft) => {
        draft.screens.splice(at, 1)
        if (draft.entry === screenId) draft.entry = draft.screens[0].id
      })
      return { document, patch: { op: 'remove-screen', screenId }, reason: '' }
    }

    /** 改 entry 画面。 */
    function setSketchEntry(doc, screenId) {
      if (!sketchScreenOf(doc, screenId)) return { document: doc, patch: null, reason: 'SCREEN_NOT_FOUND' }
      const document = editSketchDoc(doc, (draft) => {
        draft.entry = screenId
      })
      return { document, patch: { op: 'entry', screenId }, reason: '' }
    }

    /** 改顶层风格锚点（title / name / style.density / radius / accent / reference）。 */
    function setSketchMeta(doc, fields) {
      const patchFields = isSketchObject(fields) ? fields : {}
      const names = Object.keys(patchFields)
      if (names.length === 0) return { document: doc, patch: null, reason: 'NO_FIELDS' }
      const document = editSketchDoc(doc, (draft) => {
        for (const name of names) {
          const value = patchFields[name]
          if (name === 'accent' || name === 'density' || name === 'radius' || name === 'reference') {
            draft.style = isSketchObject(draft.style) ? draft.style : {}
            if (value === undefined) delete draft.style[name]
            else draft.style[name] = JSON.parse(JSON.stringify(value))
            continue
          }
          if (value === undefined) delete draft[name]
          else draft[name] = JSON.parse(JSON.stringify(value))
        }
      })
      return { document, patch: { op: 'meta', fields: names }, reason: '' }
    }

    // ==== src/client/capabilities/sketches/model/sketch-diff.js ====
    /**
     * dsh-vibe-studio — sketches 能力 Model：差异对比 v1（只读）
     *
     * 用途：AI 直接改了项目内 `.vibe-studio/sketch/<id>.json` 后，编辑器按 digest 发现变化，
     * 给「AI 已更新」横幅 + 一份**只读差异清单**，由用户决定「重新载入 / 保留本地」。
     * v1 不做逐条接受 / 合并（提案 0037 §9.4 默认值）；
     * 差异按「画面 + 元素」聚合到可读的行，不生成 patch、不回写。
     * 纯函数：不碰 React / DOM / 网络。
     */

    /** 文档 → 画面索引（元素按 id 平铺）。 */
    function sketchIndexDoc(doc) {
      const screens = new Map()
      for (const screen of Array.isArray(doc && doc.screens) ? doc.screens : []) {
        if (!screen || !screen.id) continue
        const elements = new Map()
        if (screen.root) {
          for (const el of flattenElements(screen.root)) {
            if (el && el.id) elements.set(el.id, el)
          }
        }
        screens.set(screen.id, { screen, elements })
      }
      return screens
    }

    /** 画面自身的字段（排除 root：元素差异单独比）。 */
    function sketchScreenShapeOf(screen) {
      const copy = {}
      for (const [key, value] of Object.entries(screen || {})) {
        if (key === 'root') continue
        copy[key] = value
      }
      return JSON.stringify(copy)
    }

    /** 差异行的元素标识：type/variant（v2 的唯一判别字段）。 */
    function sketchDiffElementRow(screenId, elId, el, change) {
      return {
        screenId,
        elId,
        type: String((el && el.type) || ''),
        variant: sketchVariantIdOf(el),
        change,
      }
    }

    /**
     * 比较两份文档。
     * @returns {{ meta: string[], screens: Array<{id: string, change: string}>, elements: Array<{screenId: string, elId: string, type: string, variant: string, change: string}>, counts: {screens: number, elements: number} }}
     */
    function diffSketchDocuments(previous, next) {
      const before = sketchIndexDoc(previous)
      const after = sketchIndexDoc(next)
      const meta = []
      for (const key of ['format', 'name', 'title', 'entry', 'style']) {
        if (JSON.stringify((previous || {})[key]) !== JSON.stringify((next || {})[key])) meta.push(key)
      }
      const screens = []
      const elements = []
      for (const [id, entry] of after) {
        if (!before.has(id)) {
          screens.push({ id, change: 'added' })
          for (const elId of entry.elements.keys()) elements.push(sketchDiffElementRow(id, elId, entry.elements.get(elId), 'added'))
          continue
        }
        const old = before.get(id)
        if (sketchScreenShapeOf(old.screen) !== sketchScreenShapeOf(entry.screen)) screens.push({ id, change: 'changed' })
        for (const [elId, el] of entry.elements) {
          const oldEl = old.elements.get(elId)
          if (!oldEl) elements.push(sketchDiffElementRow(id, elId, el, 'added'))
          else if (JSON.stringify(oldEl) !== JSON.stringify(el)) elements.push(sketchDiffElementRow(id, elId, el, 'changed'))
        }
        for (const [elId, el] of old.elements) {
          if (entry.elements.has(elId)) continue
          elements.push(sketchDiffElementRow(id, elId, el, 'removed'))
        }
      }
      for (const [id] of before) {
        if (after.has(id)) continue
        screens.push({ id, change: 'removed' })
      }
      return { meta, screens, elements, counts: { screens: screens.length, elements: elements.length } }
    }

    /** 差异的一句话摘要（横幅 / 提示用）。 */
    function sketchDiffSummary(diff) {
      const safe = diff !== null && typeof diff === 'object' ? diff : { meta: [], counts: { screens: 0, elements: 0 } }
      const parts = []
      if (Array.isArray(safe.meta) && safe.meta.length) parts.push('文档字段 ' + safe.meta.join('/'))
      if (safe.counts.screens) parts.push('画面 ' + String(safe.counts.screens) + ' 处')
      if (safe.counts.elements) parts.push('元素 ' + String(safe.counts.elements) + ' 处')
      return parts.length ? '差异：' + parts.join(' · ') : '差异：没有结构变化'
    }

    /** 差异 → 供问题面板渲染的行（去掉内部 change 之外的字段）。 */
    function sketchDiffRows(diff) {
      const safe = diff !== null && typeof diff === 'object' ? diff : {}
      const rows = []
      if (Array.isArray(safe.meta)) {
        for (const key of safe.meta) rows.push({ kind: 'doc', text: '文档字段 ' + key + ' 变了' })
      }
      for (const screen of Array.isArray(safe.screens) ? safe.screens : []) {
        rows.push({ kind: 'screen', text: '画面 ' + screen.id + '：' + ({ added: '新增', removed: '删除', changed: '修改' }[screen.change] || screen.change) })
      }
      for (const el of Array.isArray(safe.elements) ? safe.elements : []) {
        rows.push({ kind: 'element', text: '元素 ' + el.screenId + '/' + el.elId + '（' + (el.variant === '' ? el.type : el.type + '/' + el.variant) + '）：' + ({ added: '新增', removed: '删除', changed: '修改' }[el.change] || el.change) })
      }
      return rows
    }

    // ==== src/client/capabilities/sketches/model/sketch-api.js ====
    /**
     * dsh-vibe-studio — sketches 能力 Model：HTTP 适配（读面 / 写面）
     *
     * 只经 host 的 canonical 路由通信（INV-2 / D38）：client 不碰文件系统、不拼绝对路径。
     * 走 kernel 的信封解析 `requestEnvelope`：成功 = { ok, value }，失败 = 带 code 的 StudioApiError。
     * 本文件不碰 React / DOM。
     *
     * 路由（提案 0037 §6.3）：
     *   GET  <base>/sketches?projectPath=…            读清单（只读、不返回全文）
     *   GET  <base>/sketches/item?projectPath&id=…    读单份（坏 JSON 也给 invalid，不整页失败）
     *   POST <base>/sketches/operations/save          保存（带 baseDigest，过期 409 SKETCH_STALE）
     */

    /** 拼某条 operation 的地址（相对 ROUTE_BASE；requestEnvelope 会经 apiUrl 补前缀）。 */
    function sketchApiPath(operation) {
      const suffix = SKETCH_API_SUFFIX[operation] ?? ''
      return '/' + SKETCHES_CAPABILITY_ID + suffix
    }

    /** 读清单的完整地址（projectPath 必填；空值时给一个必然失败的地址，由调用方先挡）。 */
    function sketchListPath(projectPath) {
      return sketchApiPath('list') + '?projectPath=' + encodeURIComponent(String(projectPath || ''))
    }

    /** 读单份的完整地址。 */
    function sketchItemPath(projectPath, id) {
      return sketchApiPath('item') +
        '?projectPath=' + encodeURIComponent(String(projectPath || '')) +
        '&id=' + encodeURIComponent(String(id || ''))
    }

    /** 归一化清单条目（坏字段回落空串 / 0，不抛）。 */
    function normalizeSketchSummary(raw) {
      if (!isSketchObject(raw)) return null
      const id = asString(raw.id).trim()
      if (id === '') return null
      return {
        id,
        title: asString(raw.title),
        screens: Number.isInteger(raw.screens) ? raw.screens : 0,
        updatedAt: asString(raw.updatedAt),
        digest: asString(raw.digest),
        invalid: raw.invalid === true,
        invalidMessage: isSketchObject(raw.invalid) ? asString(raw.invalid.message) : '',
      }
    }

    /** 归一化清单响应。 */
    function normalizeSketchList(value) {
      const record = isSketchObject(value) ? value : {}
      const sketches = []
      for (const item of Array.isArray(record.sketches) ? record.sketches : []) {
        const summary = normalizeSketchSummary(item)
        if (summary !== null) sketches.push(summary)
      }
      return { sketches }
    }

    /** 归一化单份草图的响应（坏 JSON 时 document 为 null + invalid 说明，编辑器给提示而非白屏）。 */
    function normalizeSketchItem(value) {
      const record = isSketchObject(value) ? value : {}
      const invalid = isSketchObject(record.invalid)
        ? { message: asString(record.invalid.message) || '这份草图的内容不是合法 JSON。' }
        : null
      return {
        document: isSketchObject(record.document) ? record.document : null,
        digest: asString(record.digest),
        updatedAt: asString(record.updatedAt),
        invalid,
      }
    }

    /** 读清单（只读；缺目录时 host 返回空清单）。 */
    function fetchSketchList(input) {
      const settings = isSketchObject(input) ? input : {}
      return requestEnvelope(sketchListPath(settings.projectPath), {
        method: 'GET',
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '读取界面示意图清单失败',
      }).then(normalizeSketchList)
    }

    /** 读单份草图。 */
    function fetchSketchItem(input) {
      const settings = isSketchObject(input) ? input : {}
      return requestEnvelope(sketchItemPath(settings.projectPath, settings.id), {
        method: 'GET',
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '读取界面示意图失败',
      }).then(normalizeSketchItem)
    }

    /**
     * 保存（只有用户点「保存」才调用；INV-5 例外只覆盖 .vibe-studio/sketch/**）。
     * 带 baseDigest：磁盘内容已变 → host 返回 409 SKETCH_STALE，编辑器给「重新载入」而不是覆盖。
     */
    function saveSketch(input) {
      const settings = isSketchObject(input) ? input : {}
      return requestEnvelope(sketchApiPath('save'), {
        method: 'POST',
        body: {
          projectPath: asString(settings.projectPath),
          id: asString(settings.id),
          document: settings.document,
          baseDigest: asString(settings.baseDigest),
        },
        fetchImpl: settings.fetchImpl,
        failureMessage: '保存界面示意图失败',
      }).then((value) => {
        const record = isSketchObject(value) ? value : {}
        return { id: asString(record.id), digest: asString(record.digest), updatedAt: asString(record.updatedAt) }
      })
    }

    // ==== src/client/capabilities/sketches/viewmodel/use-sketch-editor.js ====
    /**
     * dsh-vibe-studio — sketches 能力 ViewModel：编辑会话（唯一状态机）
     *
     * 负责：清单加载 / 打开单份（读 digest）/ 编辑会话（选中、撤销、脏标记）/ 保存（baseDigest 冲突）/
     * AI 闭环（发现外部变化 → 只读差异 → 重新载入或保留本地）/ 预览层栈 / 导出。
     * 一切写入都经 model 的纯函数（sketch-edit / history / sketch-api），本文件不碰 DOM、不拼请求。
     *
     * 降级（INV-3）：缺 projectPath / 缺 fetch / 坏文档都只置错误态，不抛、不白屏。
     */

    /**
     * 未保存草稿缓存（v0.37.0 / R-51 / 提案 0046）：只活在 GUI 会话内存里，**从不落盘**。
     *
     * 面板之间切换会重挂组件（提案 0021 §4.1）：把当前草稿按「项目 + 草图 id」暂存，
     * 下次打开同一份时恢复并标脏，避免点一下左栏就丢掉改了一半的意图。
     * 只缓存「当前文档 / 当前屏 / 选中 / 编辑模式 / 左栏页签 / item」；撤销栈不缓存（恢复后重置并提示）。
     * 导出 / 保存 / 明确放弃（切换前二次确认）都会清掉对应条目，缓存不会无限长。
     */
    const SKETCH_DRAFT_CACHE = new Map()

    /** 缓存键：项目路径 + 草图 id；空值返回空串（调用方据此跳过）。 */
    function sketchDraftKey(projectPath, id) {
      const base = asString(projectPath)
      const sketchId = asString(id)
      if (base === '' || sketchId === '') return ''
      return base + '\u0000' + sketchId
    }

    function readSketchDraft(projectPath, id) {
      const key = sketchDraftKey(projectPath, id)
      return key === '' ? null : (SKETCH_DRAFT_CACHE.get(key) ?? null)
    }

    function writeSketchDraft(projectPath, id, entry) {
      const key = sketchDraftKey(projectPath, id)
      if (key === '' || entry === null || entry === undefined || !isSketchObject(entry.doc)) return false
      SKETCH_DRAFT_CACHE.set(key, entry)
      return true
    }

    function dropSketchDraft(projectPath, id) {
      const key = sketchDraftKey(projectPath, id)
      if (key === '') return false
      return SKETCH_DRAFT_CACHE.delete(key)
    }

    /**
     * @param {{ projectPath?: string, fetchImpl?: Function }} [options]
     */
    function useSketchEditor(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const projectPath = asString(settings.projectPath).trim()
      const fetchImpl = settings.fetchImpl

      const [list, setList] = useState({ status: 'idle', sketches: [], error: null })
      const [item, setItem] = useState({ status: 'closed', id: '', digest: '', updatedAt: '', invalid: null, error: null })
      const [doc, setDoc] = useState(null)
      const [screenId, setScreenId] = useState('')
      const [selection, setSelection] = useState(null)
      const [mode, setMode] = useState(SKETCH_MODE_EDIT)
      // 左栏页签（画面 / 元素树 / 组件库）：同一编辑会话内记住，换草图 / 重开回到默认「画面」（R-48）。
      const [leftTab, setLeftTab] = useState(SKETCH_LEFT_TAB_SCREENS)
      // 顶栏下拉（草图切换器 / 「⋯」）：同一时刻最多开一个，换草图 / 关草图时收起（R-49 / 提案 0044）。
      const [topMenu, setTopMenuState] = useState('')
      // 切草稿 / 切项目前的二次确认（R-51 / 提案 0046）：null = 没有待确认的切换。
      const [pendingSwitch, setPendingSwitch] = useState(null)
      const [layers, setLayers] = useState([])
      // 预览里的插槽切换（screenId → { 插槽元素 id → 画面 id }）：只活在内存里，从不落盘（INV-5）。
      const [previewSlots, setPreviewSlots] = useState({})
      const [history, setHistory] = useState(createSketchHistory())
      const [notice, setNotice] = useState('')
      const [saveState, setSaveState] = useState({ busy: false, error: null, stale: null })
      const [external, setExternal] = useState(null)
      const [checking, setChecking] = useState(false)
      const aliveRef = useRef(true)
      // 最新文档快照（异步回调里做差异比对 / 保存时取当前值，避免闭包过期）。
      const docRef = useRef(null)
      const selectionRef = useRef(null)
      const screenRef = useRef('')
      const itemRef = useRef(null)
      // 卸载时暂存草稿要用到的最新值（R-51）：mode / 左栏页签 / 撤销栈 / 项目路径。
      const modeRef = useRef(SKETCH_MODE_EDIT)
      const leftTabRef = useRef(SKETCH_LEFT_TAB_SCREENS)
      const historyRef = useRef(createSketchHistory())
      const projectRef = useRef(projectPath)
      // 换项目检测单独一份 ref：只在 effect 里推进（render 期不能改，否则 effect 永远看不到变化）。
      const projectSwitchRef = useRef(projectPath)

      docRef.current = doc
      selectionRef.current = selection
      screenRef.current = screenId
      itemRef.current = item
      modeRef.current = mode
      leftTabRef.current = leftTab
      historyRef.current = history
      projectRef.current = projectPath

      useEffect(() => () => { aliveRef.current = false }, [])

      // 面板卸载（切左栏入口）时把未保存草稿暂存进内存缓存，回来能恢复（R-51 / 提案 0046）。
      useEffect(() => () => {
        const current = docRef.current
        const record = itemRef.current
        if (!isSketchObject(current) || !isSketchObject(record) || record.status !== 'ready') return
        if (sketchHistoryState(historyRef.current).index === 0) return
        writeSketchDraft(projectRef.current, asString(record.id), {
          doc: current,
          screenId: screenRef.current,
          selection: selectionRef.current === null ? null : selectionRef.current,
          mode: modeRef.current,
          leftTab: leftTabRef.current,
          item: {
            status: 'ready',
            id: asString(record.id),
            digest: asString(record.digest),
            updatedAt: asString(record.updatedAt),
            invalid: null,
            error: null,
          },
        })
      }, [])

      // 提示 2.6s 后自动消失（与原型一致；不打断编辑）。
      useEffect(() => {
        if (notice === '') return undefined
        const timer = setTimeout(() => { if (aliveRef.current) setNotice('') }, 2600)
        return () => clearTimeout(timer)
      }, [notice])

      const flash = useCallback((message) => {
        setNotice(asString(message))
      }, [])

      /** 顶栏下拉开合：再点同一个 = 收起，点另一个 = 换开（'' = 全收起）。 */
      const setTopMenu = useCallback((next) => {
        const target = asString(next)
        setTopMenuState((current) => (current === target ? '' : target))
      }, [])

      /** 当前选中元素（屏 + 元素）。 */
      const selected = useMemo(() => {
        if (!doc || !selection) return null
        const screen = sketchScreenOf(doc, selection.screenId)
        if (!screen || !screen.root) return null
        const el = findElementById(screen.root, selection.elId)
        return el ? { screen, el } : null
      }, [doc, selection])

      const issues = useMemo(() => (doc ? validateSketch(doc) : { errors: [], warnings: [], stats: {} }), [doc])

      /** 当前画面（预览模式下取层栈顶）。 */
      const previewScreenId = layers.length ? layers[layers.length - 1] : ''
      const activeScreenId = mode === SKETCH_MODE_PREVIEW ? previewScreenId : screenId
      const activeScreen = useMemo(() => (doc ? sketchScreenOf(doc, activeScreenId) : null), [doc, activeScreenId])

      /** 脏标记：撤销回初始快照也算干净（保存后重建撤销栈）。 */
      const historyState = sketchHistoryState(history)
      const dirty = historyState.index !== 0

      /** 快照工厂：当前文档 + 当前屏 + 当前选中。 */
      const snapshotOf = useCallback((nextDoc, nextScreenId, nextSelection) => ({
        doc: cloneSketchDoc(nextDoc),
        screenId: nextScreenId,
        selection: nextSelection === undefined ? selectionRef.current : nextSelection,
      }), [])

      /**
       * 应用一次编辑结果：patch 为空 → 只提示原因；否则压栈并替换文档。
       * @returns {boolean} 是否真的改了文档
       */
      const applyResult = useCallback((result) => {
        if (!result || result.patch === null || result.patch === undefined) {
          const reasons = {
            DROP_ON_SELF: '不能把元素放到它自己里面。',
            DROP_INTO_SELF: '不能把元素拖进它自己的子级。',
            HOST_NOT_CONTAINER: '目标不是容器（试着拖到外面一层）。',
            ELEMENT_NOT_FOUND: '元素已经不在文档里了（可能刚被删除）。',
            ID_NOT_KEBAB: 'id 必须是 kebab-case（小写字母 / 数字 / 短横线）。',
            ID_TAKEN: '这个 id 在本画面里已被占用。',
            LAST_SCREEN: '至少要保留一个画面。',
            NO_FIELDS: '没有要改的字段。',
            TYPE_NOT_ALLOWED: '这个原语不在注册表里（先在 model/sketch-elements.js 注册）。',
            PRESET_NOT_ALLOWED: '这个常用组合不存在。',
          }
          flash(reasons[result.reason] || '这次操作没有产生变化。')
          return false
        }
        const nextDoc = result.document
        setDoc(nextDoc)
        setHistory((current) => pushSketchSnapshot(current, snapshotOf(nextDoc)))
        return true
      }, [flash, snapshotOf])

      /**
       * 打开一份文档（读面 / 导入 / 新建共用）。
       * 磁盘版本若命中上次未保存的草稿，恢复草稿并标脏（R-51 / 提案 0046）：撤销栈重置并提示。
       * 导入 / 新建（无 digest）永远用传入的文档，不会覆盖成缓存内容。
       */
      const openDocument = useCallback((nextDoc, meta) => {
        const record = meta !== null && typeof meta === 'object' ? meta : {}
        const id = asString(record.id) !== '' ? asString(record.id) : asString(nextDoc && nextDoc.name)
        const restored = asString(record.digest) !== '' ? readSketchDraft(projectPath, id) : null
        const restoredDoc = restored !== null && isSketchObject(restored.doc) ? restored.doc : null
        const targetDoc = restoredDoc === null ? nextDoc : restoredDoc
        const screens = targetDoc !== null && Array.isArray(targetDoc.screens) ? targetDoc.screens : []
        const screenIdOfEntry = targetDoc && targetDoc.entry && screens.some((screen) => screen.id === targetDoc.entry)
          ? targetDoc.entry
          : (screens[0] === undefined ? '' : screens[0].id)
        const restoredScreen = restoredDoc !== null && screens.some((screen) => screen.id === asString(restored.screenId))
          ? asString(restored.screenId)
          : screenIdOfEntry
        const restoredSelection = restoredDoc !== null && isSketchObject(restored.selection) ? restored.selection : null
        const baseHistory = createSketchHistory({ doc: cloneSketchDoc(targetDoc), screenId: restoredScreen, selection: restoredSelection })
        setDoc(targetDoc)
        setScreenId(restoredScreen)
        setSelection(restoredSelection)
        setMode(SKETCH_MODE_EDIT)
        setLayers([])
        setPreviewSlots({})
        setHistory(restoredDoc === null
          ? baseHistory
          : pushSketchSnapshot(baseHistory, { doc: cloneSketchDoc(targetDoc), screenId: restoredScreen, selection: restoredSelection }))
        if (restoredDoc !== null && SKETCH_LEFT_TABS.some((tab) => tab.id === asString(restored.leftTab))) setLeftTab(asString(restored.leftTab))
        setSaveState({ busy: false, error: null, stale: null })
        setExternal(null)
        setTopMenuState('')
        setPendingSwitch(null)
        setItem({
          status: 'ready',
          id,
          digest: asString(record.digest),
          updatedAt: asString(record.updatedAt),
          invalid: null,
          error: null,
        })
        if (restoredDoc !== null) flash('已恢复未保存的草稿（撤销栈已重置）')
      }, [flash, projectPath])

      const reloadList = useCallback(() => {
        if (projectPath === '') {
          setList({ status: 'idle', sketches: [], error: null })
          return Promise.resolve([])
        }
        setList((current) => ({ status: 'loading', sketches: current.sketches, error: null }))
        return Promise.resolve(fetchSketchList({ projectPath, fetchImpl }))
          .then((value) => {
            if (!aliveRef.current) return value.sketches
            setList({ status: 'ready', sketches: value.sketches, error: null })
            return value.sketches
          })
          .catch((error) => {
            if (!aliveRef.current) return []
            setList({ status: 'error', sketches: [], error: { message: errorMessageOf(error, '读取界面示意图清单失败。'), code: asString(error && error.code) } })
            return []
          })
      }, [projectPath, fetchImpl])

      useEffect(() => {
        reloadList()
      }, [reloadList])

      // 换项目（R-51 / 提案 0046）：清掉上一项目的编辑会话，避免把 A 项目的文档挂在 B 项目的清单上。
      // 新项目的清单由上面的 reloadList 读；上次那份草图的自动打开由装配层（app.js SketchesPanel）负责。
      useEffect(() => {
        if (projectSwitchRef.current === projectPath) return
        projectSwitchRef.current = projectPath
        setDoc(null)
        setItem({ status: 'closed', id: '', digest: '', updatedAt: '', invalid: null, error: null })
        setHistory(createSketchHistory())
        setSelection(null)
        setScreenId('')
        setMode(SKETCH_MODE_EDIT)
        setLeftTab(SKETCH_LEFT_TAB_SCREENS)
        setLayers([])
        setPreviewSlots({})
        setExternal(null)
        setSaveState({ busy: false, error: null, stale: null })
        setTopMenuState('')
        setPendingSwitch(null)
      }, [projectPath])

      /** 打开项目内某份草图（读全文 + digest）。坏 JSON → 保留清单，编辑区给提示。 */
      const openSketch = useCallback((id) => {
        const target = asString(id).trim()
        if (target === '' || projectPath === '') return Promise.resolve(false)
        setItem({ status: 'loading', id: target, digest: '', updatedAt: '', invalid: null, error: null })
        setDoc(null)
        setHistory(createSketchHistory())
        return Promise.resolve(fetchSketchItem({ projectPath, id: target, fetchImpl }))
          .then((value) => {
            if (!aliveRef.current) return false
            if (value.invalid !== null) {
              setItem({ status: 'error', id: target, digest: value.digest, updatedAt: value.updatedAt, invalid: value.invalid, error: null })
              return false
            }
            if (value.document === null) {
              setItem({ status: 'error', id: target, digest: value.digest, updatedAt: value.updatedAt, invalid: null, error: { message: '这份草图没有可用的文档内容。', code: 'SKETCH_INVALID' } })
              return false
            }
            openDocument(value.document, { id: target, digest: value.digest, updatedAt: value.updatedAt })
            return true
          })
          .catch((error) => {
            if (!aliveRef.current) return false
            setItem({ status: 'error', id: target, digest: '', updatedAt: '', invalid: null, error: { message: errorMessageOf(error, '读取界面示意图失败。'), code: asString(error && error.code) } })
            return false
          })
      }, [fetchImpl, openDocument, projectPath])

      /** 关闭当前草图（回清单）。未保存草稿留在内存缓存里（切左栏回来还能恢复）。 */
      const closeSketch = useCallback(() => {
        setDoc(null)
        setHistory(createSketchHistory())
        setSelection(null)
        setMode(SKETCH_MODE_EDIT)
        setLayers([])
        setPreviewSlots({})
        setExternal(null)
        setSaveState({ busy: false, error: null, stale: null })
        setTopMenuState('')
        setPendingSwitch(null)
        setItem({ status: 'closed', id: '', digest: '', updatedAt: '', invalid: null, error: null })
      }, [])

      /**
       * 请求切换（换草图 / 换项目）前的脏检查（R-51 / 提案 0046）：
       * 有未保存修改 → 置 `pendingSwitch` 并返回 true，由 View 渲染就地确认块；
       * 没有修改 / 目标非法 → 返回 false，View 直接执行切换。
       * @param {{ kind: string, id: string }} target
       * @returns {boolean} 是否进入了「等用户确认」的状态
       */
      const requestSwitch = useCallback((target) => {
        const record = isSketchObject(target) ? target : null
        const kind = record === null ? '' : asString(record.kind)
        const id = record === null ? '' : asString(record.id)
        if (id === '' || (kind !== SKETCH_SWITCH_KIND_SKETCH && kind !== SKETCH_SWITCH_KIND_PROJECT)) return false
        if (sketchHistoryState(historyRef.current).index === 0) return false
        setPendingSwitch({ kind, id })
        return true
      }, [])

      /** 取消待确认的切换（留在当前草稿）。 */
      const clearPendingSwitch = useCallback(() => {
        setPendingSwitch(null)
      }, [])

      /** 用户确认「仍然切换」后调用：清掉当前草稿的内存缓存，避免下次打开又被恢复。 */
      const discardDraft = useCallback(() => {
        const record = itemRef.current
        if (!isSketchObject(record)) return false
        return dropSketchDraft(projectPath, asString(record.id))
      }, [projectPath])

      /** 粘贴 / 文件导入：不落盘，digest 按「期望不存在」处理（保存时才写）。 */
      const importText = useCallback((text) => {
        const parsed = parseSketchText(text)
        if (parsed.document === null) return { ok: false, error: parsed.error }
        openDocument(parsed.document, { id: asString(parsed.document.name), digest: '', updatedAt: '' })
        flash('已载入 JSON（尚未保存：点「保存」才写项目目录）')
        return { ok: true, error: '' }
      }, [flash, openDocument])

      /** 新建空白草图：名字取 kebab 的 sketch-<n>，title 先给占位（右栏可改）。 */
      const newSketch = useCallback(() => {
        const taken = new Set((Array.isArray(list.sketches) ? list.sketches : []).map((entry) => entry.id))
        let n = 1
        let name = 'sketch-' + String(n)
        while (taken.has(name)) {
          n += 1
          name = 'sketch-' + String(n)
        }
        openDocument(createEmptySketch(name, '未命名示意图'), { id: name, digest: '', updatedAt: '' })
        flash('新建空白草图：先拖组件，或在右栏改 name / title')
        return name
      }, [flash, list.sketches, openDocument])

      /** 切画面（同时清选中；预览层栈回到这一屏）。 */
      const selectScreen = useCallback((nextScreenId) => {
        const id = asString(nextScreenId)
        if (id === '') return
        setScreenId(id)
        setSelection(null)
        if (mode === SKETCH_MODE_PREVIEW) setLayers([id])
      }, [mode])

      /** 选中元素（画布 / 元素树共用）。 */
      const selectElement = useCallback((nextScreenId, elId) => {
        const sid = asString(nextScreenId)
        const id = asString(elId)
        if (sid === '' || id === '') {
          setSelection(null)
          return
        }
        setSelection({ screenId: sid, elId: id })
      }, [])

      /** 当前画面里被预览切换过的插槽（画布渲染取它；编辑态永远为空）。 */
      const slotOverrides = useMemo(() => {
        if (mode !== SKETCH_MODE_PREVIEW || previewScreenId === '') return {}
        const layer = previewSlots[previewScreenId]
        return layer !== null && layer !== undefined && typeof layer === 'object' ? layer : {}
      }, [mode, previewScreenId, previewSlots])

      const switchMode = useCallback((nextMode) => {
        const target = nextMode === SKETCH_MODE_PREVIEW ? SKETCH_MODE_PREVIEW : SKETCH_MODE_EDIT
        setMode(target)
        setPreviewSlots({})
        if (target === SKETCH_MODE_PREVIEW) setLayers([screenRef.current])
      }, [])

      const enterPreviewScreen = useCallback((nextScreenId) => {
        const id = asString(nextScreenId)
        setMode(SKETCH_MODE_PREVIEW)
        setPreviewSlots({})
        setLayers(id === '' ? [screenRef.current] : [id])
      }, [])

      /**
       * 预览里点带动作的元素：open 压栈；navigate / replace 换栈；close 退栈（或落到 target / entry）；
       * switch 只换「本画面里某个插槽」显示的画面（不动层栈，窗口外观不变）。
       * @param {object} action 动作
       * @param {string} [screenId] 动作所在画面（插槽覆盖按画面存；缺省回落层栈顶）
       */
      const runPreviewAction = useCallback((action, screenId) => {
        if (!action || typeof action !== 'object' || !doc) return
        const target = asString(action.target)
        const host = asString(screenId)
        if (action.do === 'switch') {
          const into = asString(action.into)
          if (into === '' || target === '' || !sketchScreenOf(doc, target)) {
            flash('switch 动作缺 into / target，或目标画面不存在。')
            return
          }
          const sid = host !== '' ? host : asString(layers.length > 0 ? layers[layers.length - 1] : asString(doc.entry))
          if (sid === '') return
          setPreviewSlots((current) => applySketchSlotSwitch(doc, current, sid, action))
          flash(sketchActionText(action))
          return
        }
        if (action.do === 'open') {
          if (sketchScreenOf(doc, target)) setLayers((current) => (target === '' ? current : current.concat([target])))
        } else if (action.do === 'navigate' || action.do === 'replace') {
          if (sketchScreenOf(doc, target)) setLayers([target])
        } else if (action.do === 'close') {
          setLayers((current) => {
            if (current.length > 1) return current.slice(0, -1)
            const fallback = target !== '' && sketchScreenOf(doc, target) ? target : asString(doc.entry)
            return [fallback !== '' ? fallback : current[0]]
          })
        }
        flash(sketchActionText(action))
      }, [doc, flash])

      /** 预览面包屑：点到某一层。 */
      const trimLayers = useCallback((length) => {
        setLayers((current) => {
          const n = Number.isInteger(length) ? length : current.length
          return current.slice(0, Math.max(1, Math.min(n, current.length)))
        })
      }, [])

      /** 撤销 / 重做：切换文档与选中（不额外压栈）。 */
      const undo = useCallback(() => {
        const step = undoSketch(history)
        if (step === null) return false
        const snapshot = step.snapshot
        setHistory(step.history)
        setDoc(snapshot.doc)
        setScreenId(snapshot.screenId)
        setSelection(snapshot.selection)
        setMode(SKETCH_MODE_EDIT)
        return true
      }, [history])

      const redo = useCallback(() => {
        const step = redoSketch(history)
        if (step === null) return false
        const snapshot = step.snapshot
        setHistory(step.history)
        setDoc(snapshot.doc)
        setScreenId(snapshot.screenId)
        setSelection(snapshot.selection)
        setMode(SKETCH_MODE_EDIT)
        return true
      }, [history])

      // ---------------- 编辑操作（唯一写入口；全部返回布尔）

      const moveNode = useCallback((input) => applyResult(moveSketchNode(docRef.current, input)), [applyResult])
      const insertNode = useCallback((input) => {
        const result = insertSketchNode(docRef.current, input)
        const changed = applyResult(result)
        if (changed && result.element !== null) setSelection({ screenId: String(input && input.screenId), elId: result.element.id })
        return changed
      }, [applyResult])
      const removeNode = useCallback((input) => {
        const changed = applyResult(removeSketchNode(docRef.current, input))
        if (changed) setSelection(null)
        return changed
      }, [applyResult])
      const setFields = useCallback((input) => applyResult(setSketchNodeFields(docRef.current, input)), [applyResult])
      const setSizing = useCallback((input) => applyResult(setSketchSizing(docRef.current, input)), [applyResult])
      const insertPreset = useCallback((input) => {
        const result = insertSketchPreset(docRef.current, input)
        const changed = applyResult(result)
        if (changed && result.element !== null) setSelection({ screenId: String(input && input.screenId), elId: result.element.id })
        return changed
      }, [applyResult])
      const renameNode = useCallback((input) => {
        const result = renameSketchNode(docRef.current, input)
        const changed = applyResult(result)
        if (changed) setSelection({ screenId: String(input && input.screenId), elId: result.patch.nextId })
        return changed
      }, [applyResult])
      const setScreenFields = useCallback((input) => applyResult(setSketchScreenFields(docRef.current, input)), [applyResult])
      const addScreen = useCallback((input) => {
        const result = addSketchScreen(docRef.current, input)
        const changed = applyResult(result)
        if (changed && result.screen !== null) {
          setScreenId(result.screen.id)
          setSelection(null)
          setMode(SKETCH_MODE_EDIT)
          setLeftTab(SKETCH_LEFT_TAB_SCREENS)
        }
        return changed
      }, [applyResult])
      const removeScreen = useCallback((targetScreenId) => {
        const result = removeSketchScreen(docRef.current, targetScreenId)
        const changed = applyResult(result)
        if (changed) {
          const first = docRef.current.screens[0] ? docRef.current.screens[0].id : ''
          setScreenId(first)
          setSelection(null)
        }
        return changed
      }, [applyResult])
      const setEntry = useCallback((targetScreenId) => applyResult(setSketchEntry(docRef.current, targetScreenId)), [applyResult])
      const setMeta = useCallback((fields) => applyResult(setSketchMeta(docRef.current, fields)), [applyResult])

      // ---------------- 保存（用户显式点击；INV-5 例外）

      const save = useCallback(() => {
        const current = docRef.current
        if (!current) return Promise.resolve(null)
        if (projectPath === '') {
          setSaveState({ busy: false, error: { message: '还没有选中项目：先回到项目工作台打开一个项目。', code: 'NO_PROJECT' }, stale: null })
          return Promise.resolve(null)
        }
        const id = asString(current.name)
        setSaveState({ busy: true, error: null, stale: null })
        return Promise.resolve(saveSketch({ projectPath, id, document: current, baseDigest: item.digest, fetchImpl }))
          .then((saved) => {
            if (!aliveRef.current) return saved
            setItem((previous) => ({ ...previous, status: 'ready', id: saved.id || id, digest: saved.digest, updatedAt: saved.updatedAt, invalid: null, error: null }))
            setHistory((previous) => createSketchHistory(snapshotOf(current)))
            setSaveState({ busy: false, error: null, stale: null })
            setExternal(null)
            dropSketchDraft(projectPath, saved.id || id)
            flash('已保存 ' + (saved.id || id) + '.json（只写了项目内 ' + SKETCH_STORE_DIR + '/）')
            reloadList()
            return saved
          })
          .catch((error) => {
            if (!aliveRef.current) return null
            const code = asString(error && error.code)
            if (code === 'SKETCH_STALE') {
              setSaveState({ busy: false, error: null, stale: { message: errorMessageOf(error, '磁盘上的草图已被更新。') } })
              return null
            }
            setSaveState({ busy: false, error: { message: errorMessageOf(error, '保存界面示意图失败。'), code }, stale: null })
            return null
          })
      }, [fetchImpl, flash, item.digest, projectPath, reloadList, snapshotOf])

      // ---------------- AI 闭环：发现外部修改 → 只读差异 → 重新载入 / 保留本地

      const checkExternal = useCallback(() => {
        if (!doc || projectPath === '' || item.status !== 'ready') return Promise.resolve(false)
        const id = asString(item.id)
        setChecking(true)
        return Promise.resolve(fetchSketchItem({ projectPath, id, fetchImpl }))
          .then((value) => {
            if (!aliveRef.current) return false
            setChecking(false)
            if (value.invalid !== null) {
              setExternal({ digest: value.digest, updatedAt: value.updatedAt, diff: null, incoming: null, invalid: value.invalid })
              return true
            }
            if (value.digest === item.digest) {
              flash('磁盘内容没有变化。')
              return false
            }
            setExternal({
              digest: value.digest,
              updatedAt: value.updatedAt,
              diff: value.document === null ? null : diffSketchDocuments(docRef.current, value.document),
              incoming: value.document,
              invalid: null,
            })
            return true
          })
          .catch((error) => {
            if (!aliveRef.current) return false
            setChecking(false)
            flash(errorMessageOf(error, '检查磁盘版本失败。'))
            return false
          })
      }, [doc, fetchImpl, flash, item.digest, item.id, item.status, projectPath])

      /** 重新载入磁盘版本（丢掉本地未保存改动）。 */
      const loadExternal = useCallback(() => {
        const incoming = external && external.incoming
        if (!incoming) {
          setExternal(null)
          if (external && external.invalid) {
            flash('磁盘内容不是合法 JSON：请先修文件，或保留本地版本。')
            return false
          }
          return false
        }
        // 用户明确要磁盘版本：顺手清掉未保存草稿缓存，避免下次打开又被恢复（R-51）
        dropSketchDraft(projectPath, asString(item.id))
        openDocument(incoming, { id: item.id, digest: external.digest, updatedAt: external.updatedAt })
        flash('已重新载入磁盘版本')
        return true
      }, [external, flash, item.id, openDocument, projectPath])

      /** 保留本地版本（清掉横幅；保存时仍会因 baseDigest 过期被 host 挡住，不会静默覆盖）。 */
      const keepLocal = useCallback(() => {
        setExternal(null)
        flash('已保留本地版本：保存前记得确认磁盘上的新内容（host 会用 baseDigest 再挡一次）。')
      }, [flash])

      /** 回到「磁盘版本已经不一样」的状态后，保存前刷新 digest 允许覆盖（用户显式选择「用我的覆盖」）。 */
      const rebaseDigest = useCallback(() => {
        const digest = external && external.digest
        if (!digest) return false
        setItem((previous) => ({ ...previous, digest }))
        setSaveState((previous) => ({ ...previous, stale: null }))
        setExternal(null)
        flash('已按磁盘最新版本重新对齐：再点一次「保存」会用本地版本覆盖。')
        return true
      }, [external, flash])

      // ---------------- 导出

      const exportJson = useCallback(() => {
        const current = docRef.current
        if (!current) return false
        const name = (asString(current.name) || 'sketch') + '.json'
        return downloadText(JSON.stringify(current, null, 2) + '\n', name, 'application/json')
      }, [])

      const copyTree = useCallback(() => {
        const current = docRef.current
        if (!current) return false
        return copyText(sketchTreeText(current), (asString(current.name) || 'sketch') + '.tree.txt', 'text/plain')
      }, [])

      /**
       * 复制这份草图的文件位置（R-49）：贴进 DSH 会话，AI 就能直接打开 / 改这一份，不用自己猜路径。
       * 只拼字符串（INV-2：client 不碰文件系统）；还没落盘时说明「保存后才有这个文件」。
       */
      const copyLocation = useCallback(() => {
        const current = docRef.current
        if (!current) return false
        const record = isSketchObject(itemRef.current) ? itemRef.current : {}
        const id = asString(record.id) || asString(current.name)
        if (id === '') return false
        const relative = SKETCH_STORE_DIR + '/' + id + '.json'
        const base = projectPath.replace(/\/+$/, '')
        const target = base === '' ? relative : base + '/' + relative
        const onDisk = asString(record.digest) !== ''
        copyText(target, id + '.path.txt', 'text/plain')
        flash(onDisk
          ? '已复制草图位置：' + relative + '（贴给 AI 就能打开这份图）'
          : '已复制保存位置：' + relative + '（还没保存，点「保存」才写盘）')
        return true
      }, [flash, projectPath])

      return {
        projectPath,
        list,
        item,
        document: doc,
        screenId,
        activeScreen,
        activeScreenId,
        previewScreenId,
        selection,
        selected,
        mode,
        leftTab,
        activeLeftTab: SKETCH_LEFT_TABS.some((tab) => tab.id === leftTab) ? leftTab : SKETCH_LEFT_TAB_SCREENS,
        setLeftTab,
        topMenu,
        setTopMenu,
        pendingSwitch,
        requestSwitch,
        clearPendingSwitch,
        discardDraft,
        layers,
        slotOverrides,
        issues,
        canUndo: historyState.canUndo,
        canRedo: historyState.canRedo,
        dirty,
        notice,
        saveState,
        external,
        checking,
        reloadList,
        openSketch,
        closeSketch,
        importText,
        newSketch,
        selectScreen,
        selectElement,
        switchMode,
        enterPreviewScreen,
        runPreviewAction,
        trimLayers,
        undo,
        redo,
        moveNode,
        insertNode,
        removeNode,
        setFields,
        setSizing,
        insertPreset,
        renameNode,
        setScreenFields,
        addScreen,
        removeScreen,
        setEntry,
        setMeta,
        save,
        checkExternal,
        loadExternal,
        keepLocal,
        rebaseDigest,
        exportJson,
        copyTree,
        copyLocation,
        flash,
      }
    }

    /** 触发一次文本下载（无 DOM 环境静默失败，由调用方提示）。 */
    function downloadText(text, name, mime) {
      try {
        if (typeof document === 'undefined' || typeof URL === 'undefined') return false
        const blob = new Blob([text], { type: mime + ';charset=utf-8' })
        const anchor = document.createElement('a')
        anchor.href = URL.createObjectURL(blob)
        anchor.download = name
        anchor.click()
        setTimeout(() => URL.revokeObjectURL(anchor.href), 1000)
        return true
      } catch {
        return false
      }
    }

    /** 复制到剪贴板；拿不到剪贴板就退化成下载（探针 / 旧宿主都能降级）。 */
    function copyText(text, name, mime) {
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(text).catch(() => {})
          return true
        }
      } catch {
        /* 剪贴板不可用：退化成下载 */
      }
      return downloadText(text, name, mime)
    }

    // ==== src/client/capabilities/sketches/viewmodel/use-sketch-panel.js ====
    /**
     * dsh-vibe-studio — sketches 能力：面板级项目记忆与自动打开（client ViewModel，v0.39.0 / R-54）
     *
     * 从组合根下沉（提案 0050 路径 B1）：面板级「当前项目 / 上次草图」是 sketches 能力自己的会话内状态，
     * 按 D30 / D38 的纪律应留在能力内；组合根只调这两个 hook 并把结果组进 pageProps。
     *
     * 行为与 v0.37.0（R-51）完全一致：
     *  - 记忆是模块级、只在 GUI 会话内有效，不落浏览器存储（面板切换会重挂组件）；
     *  - 首次进入 / 记住的项目已不在清单 → 回落最近创建 / 纳管的项目，其次清单第一个；
     *  - 每个项目每次挂载只自动打开一次上次的草图，用户主动回清单不会被打断。
     * 不碰 React 之外的宿主服务，不读写项目文件（INV-2 / INV-5）。
     */

    /** 面板记忆（模块级；与 proposal 0046 §4.1 的「切走再回来还是同一个项目 / 同一份草图」一致）。 */
    const sketchPanelMemory = { projectPath: '', lastSketch: Object.create(null) }

    /** 取项目展示名（清单里没有时退回路径尾段；空路径返回空串）。 */
    function sketchProjectNameOf(projects, projectPath) {
      const target = asString(projectPath)
      if (target === '') return ''
      for (const project of Array.isArray(projects) ? projects : []) {
        if (asString(project.path) === target) {
          const displayName = asString(project.displayName)
          return displayName !== '' ? displayName : asString(project.dirName)
        }
      }
      const parts = target.split('/').filter((part) => part !== '')
      return parts.length > 0 ? parts[parts.length - 1] : target
    }

    /**
     * 面板级项目选中：初始值来自记忆；记住的项目失效时回落到最近项目 / 清单第一个。
     * @param {Array<{ path: string, displayName?: string, dirName?: string, recent?: boolean }>} projects
     */
    function useSketchPanelSelection(projects) {
      const list = Array.isArray(projects) ? projects : []
      const [projectPath, setProjectPath] = useState(() => asString(sketchPanelMemory.projectPath))

      // 首次进入 / 没记住项目 / 记住的项目已经不在清单里（被移走 / 删掉）：
      // 落到最近创建 / 纳管的项目（与主页卡片同口径），其次清单第一个。
      useEffect(() => {
        if (list.length === 0) return
        const known = projectPath !== '' && list.some((project) => asString(project.path) === projectPath)
        if (known) return
        const fallback = list.find((project) => project.recent === true) || list[0]
        const target = fallback === undefined || fallback === null ? '' : asString(fallback.path)
        if (target === '' || target === projectPath) return
        sketchPanelMemory.projectPath = target
        setProjectPath(target)
      }, [projectPath, list])

      // 记住当前项目（跨面板重挂后回来还是它）。
      useEffect(() => {
        if (projectPath !== '') sketchPanelMemory.projectPath = projectPath
      }, [projectPath])

      const selectProject = useCallback((path) => {
        const target = asString(path)
        if (target === '' || target === projectPath) return
        setProjectPath(target)
      }, [projectPath])

      return { projectPath, selectProject }
    }

    /**
     * 记住「这个项目最近打开的那份草图」，并在每次挂载自动打开一次；用户主动回清单不打断。
     * @param {string} projectPath
     * @param {{ item: any, list: any, document: any, openSketch: Function }} editor
     */
    function useSketchPanelAutoOpen(projectPath, editor) {
      useEffect(() => {
        const item = editor.item
        if (projectPath === '' || item === null || item === undefined) return
        if (item.status !== 'ready' || asString(item.id) === '') return
        sketchPanelMemory.lastSketch[projectPath] = asString(item.id)
      }, [editor.item, projectPath])

      const autoOpenedRef = useRef('')
      useEffect(() => {
        if (projectPath === '' || editor.list.status !== 'ready') return
        if (editor.document !== null) return
        if (autoOpenedRef.current === projectPath) return
        autoOpenedRef.current = projectPath
        const last = asString(sketchPanelMemory.lastSketch[projectPath])
        if (last === '') return
        const exists = (Array.isArray(editor.list.sketches) ? editor.list.sketches : []).some((entry) => asString(entry.id) === last)
        if (exists) editor.openSketch(last)
      }, [projectPath, editor.list, editor.document, editor.openSketch])
    }

    // ==== src/client/capabilities/sketches/view/theme/shell.js ====
    /**
     * dsh-vibe-studio — client View：sketches 样式块 · SHELL 段
     *
     * 本文件只是 `theme.js` 里那条样式串的一段（按视觉区域拆，**不改内容**）：
     * 拼接顺序见 `theme.js` 的 SKETCHES_STYLES，逐字节等于拆分前的单串。
     * 纪律同 theme.js：类名 `vibe-sk-*`、颜色全部走宿主令牌并带 fallback（INV-4 / D22 / D27）。
     */

    const SKETCHES_STYLE_SHELL = `
    /* ================= 页壳（清单视图复用 kernel 的 .vibe-head / .vibe-title / .vibe-body） ================= */
    .vibe-sk-root {
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      min-height: 0;
    }
    .vibe-sk-root--editor {
      flex: 1 1 auto;
      overflow: hidden;
      padding-bottom: 20px;
    }
    .vibe-sk-note {
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 12px;
      line-height: 18px;
    }

    /* ---------- 清单视图 ---------- */
    .vibe-sk-catalog {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .vibe-sk-catalog-row {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      padding: 10px 12px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      border-radius: var(--dsw-radius-md, 12px);
      background: var(--dsw-alias-bg-layer-1, #232324);
      color: var(--dsw-alias-label-primary, #f9fafb);
      font: inherit;
      font-size: 13px;
      line-height: 20px;
      text-align: left;
      cursor: pointer;
      transition: border-color var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1));
    }
    @media (hover: hover) {
      .vibe-sk-catalog-row:hover { border-color: var(--dsw-alias-border-l4, #fff3); }
    }
    .vibe-sk-catalog-row[data-bad="true"] { border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 42%, transparent); }
    .vibe-sk-catalog-main { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1 1 auto; }
    .vibe-sk-catalog-title {
      overflow: hidden;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-size: 13px;
      font-weight: 500;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vibe-sk-catalog-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      color: var(--dsw-alias-label-caption, #81858c);
      font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
      font-size: 11px;
      line-height: 16px;
    }
    .vibe-sk-catalog-bad {
      flex: 0 0 auto;
      color: var(--dsw-alias-state-error-primary, #f25a5a);
      font-size: 11px;
      line-height: 16px;
    }

    /* ---------- 导入 JSON 对话框 ---------- */
    .vibe-sk-mask {
      position: fixed;
      inset: 0;
      z-index: 300;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: var(--dsw-alias-bg-mask, #0f111599);
    }
    .vibe-sk-dialog {
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: 10px;
      width: min(760px, 100%);
      max-height: 86vh;
      padding: 16px;
      border: 0.5px solid var(--dsw-alias-border-l3, #ffffff29);
      border-radius: var(--dsw-radius-xl, 20px);
      background: var(--dsw-alias-bg-layer-2, #2c2c2e);
      color: var(--dsw-alias-label-primary, #f9fafb);
    }
    .vibe-sk-dialog-title { margin: 0; font-size: 15px; font-weight: 500; line-height: 22px; }
    .vibe-sk-dialog-body { color: var(--dsw-alias-label-secondary, #cfd3d6); font-size: 12px; line-height: 18px; }
    .vibe-sk-dialog-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; }

    /* ---------- 帮助弹窗（51 个组件的中文名 + 用处） ---------- */
    .vibe-sk-help { width: min(900px, 100%); }
    .vibe-sk-help-body {
      box-sizing: border-box;
      display: flex;
      flex: 1 1 auto;
      flex-direction: column;
      gap: 14px;
      min-height: 0;
      overflow: auto;
      padding-right: 4px;
    }
    .vibe-sk-help-section-title { margin: 10px 0 2px; color: var(--dsw-alias-label-primary, #f9fafb); font-size: 12px; font-weight: 600; }
    .vibe-sk-help-group { display: flex; flex-direction: column; gap: 6px; margin: 0; }
    .vibe-sk-help-group-title {
      margin: 0;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-size: 13px;
      font-weight: 500;
      line-height: 20px;
    }
    .vibe-sk-help-table { width: 100%; border-collapse: collapse; font-size: 12px; line-height: 18px; }
    .vibe-sk-help-table th {
      padding: 4px 8px;
      border-bottom: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      color: var(--dsw-alias-label-caption, #81858c);
      font-weight: 400;
      text-align: left;
      white-space: nowrap;
    }
    .vibe-sk-help-table td {
      padding: 5px 8px;
      border-bottom: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      vertical-align: top;
    }
    .vibe-sk-help-role {
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
      font-size: 11px;
      white-space: nowrap;
    }
    .vibe-sk-help-name { color: var(--dsw-alias-label-primary, #f9fafb); white-space: nowrap; }
    .vibe-sk-help-use { color: var(--dsw-alias-label-secondary, #cfd3d6); }
    `

    // ==== src/client/capabilities/sketches/view/theme/editor.js ====
    /**
     * dsh-vibe-studio — client View：sketches 样式块 · EDITOR 段
     *
     * 本文件只是 `theme.js` 里那条样式串的一段（按视觉区域拆，**不改内容**）：
     * 拼接顺序见 `theme.js` 的 SKETCHES_STYLES，逐字节等于拆分前的单串。
     * 纪律同 theme.js：类名 `vibe-sk-*`、颜色全部走宿主令牌并带 fallback（INV-4 / D22 / D27）。
     */

    const SKETCHES_STYLE_EDITOR = `
    /* ================= 编辑器页壳 ================= */
    .vibe-sk-editor {
      position: relative;
      display: flex;
      flex-direction: column;
      flex: 1 1 auto;
      min-height: 0;
      gap: 10px;
    }
    /* 顶栏（R-49 / 提案 0044）：左「项目 · 草图」切换器 + 右四个动作（复制 / 保存 / 预览 / ⋯）+ 两个下拉 */
    .vibe-sk-topbar {
      position: relative;
      z-index: 30;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 0 10px;
      border-bottom: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
    }
    .vibe-sk-menuhost { position: relative; display: inline-flex; }
    .vibe-sk-menuhost--switcher { flex: 1 1 220px; min-width: 0; }
    .vibe-sk-switcher {
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 1px;
      min-width: 0;
      max-width: 100%;
      padding: 3px 8px;
      border: 0.5px solid transparent;
      border-radius: var(--dsw-radius-md, 12px);
      background: transparent;
      color: inherit;
      font: inherit;
      text-align: left;
      cursor: pointer;
    }
    @media (hover: hover) {
      .vibe-sk-switcher:hover { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); }
    }
    .vibe-sk-switcher[data-active="true"] {
      border-color: var(--dsw-alias-border-l2, #ffffff1f);
      background: var(--dsw-alias-bg-layer-1, #232324);
    }
    .vibe-sk-switcher-title {
      display: flex;
      align-items: center;
      gap: 6px;
      max-width: 100%;
      min-width: 0;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-size: 14px;
      font-weight: 500;
      line-height: 20px;
    }
    .vibe-sk-switcher-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .vibe-sk-switcher-caret { flex: 0 0 auto; color: var(--dsw-alias-label-tertiary, #adb2b8); font-size: 10px; line-height: 20px; }
    .vibe-sk-switcher-sub {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      color: var(--dsw-alias-label-caption, #81858c);
      font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
      font-size: 11px;
      line-height: 16px;
    }
    .vibe-sk-unsaved { color: var(--dsw-alias-state-warn-secondary, #f7ad31); }
    .vibe-sk-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .vibe-sk-toolbar .vibe-sk-btn { min-height: 28px; padding: 3px 12px; font-size: 12px; }

    /* 下拉菜单 */
    .vibe-sk-menu {
      position: absolute;
      top: calc(100% + 4px);
      left: 0;
      z-index: 60;
      display: flex;
      flex-direction: column;
      gap: 1px;
      box-sizing: border-box;
      min-width: 220px;
      max-width: 360px;
      max-height: 360px;
      overflow-y: auto;
      padding: 6px;
      border: 0.5px solid var(--dsw-alias-border-l2, #ffffff1f);
      border-radius: var(--dsw-radius-md, 12px);
      background: var(--dsw-alias-bg-layer-2, #2a2b2d);
      box-shadow: 0 8px 24px #00000059;
    }
    .vibe-sk-menu[data-vibe-sk-menu="more"] { left: auto; right: 0; }
    .vibe-sk-menu-caption {
      padding: 4px 8px 2px;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      line-height: 16px;
    }
    .vibe-sk-menu-note { padding: 2px 8px 4px; color: var(--dsw-alias-label-caption, #81858c); font-size: 11px; line-height: 16px; }
    .vibe-sk-menu-item {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      width: 100%;
      padding: 6px 8px;
      border: 0;
      border-radius: var(--dsw-radius-sm, 8px);
      background: transparent;
      color: var(--dsw-alias-label-secondary, #cdd1d6);
      font: inherit;
      font-size: 12px;
      line-height: 18px;
      text-align: left;
      cursor: pointer;
    }
    @media (hover: hover) {
      .vibe-sk-menu-item:hover:not(:disabled) {
        background: var(--dsw-alias-interactive-bg-hover, #ffffff14);
        color: var(--dsw-alias-label-primary, #f9fafb);
      }
    }
    .vibe-sk-menu-item:disabled { opacity: 0.42; cursor: not-allowed; }
    .vibe-sk-menu-item[data-active="true"] { background: var(--dsw-alias-bg-layer-3, #353638); color: var(--dsw-alias-label-primary, #f9fafb); }
    .vibe-sk-menu-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .vibe-sk-menu-meta {
      flex: 0 0 auto;
      color: var(--dsw-alias-label-caption, #81858c);
      font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
      font-size: 10px;
    }
    .vibe-sk-menu-sep { height: 0.5px; margin: 4px 2px; background: var(--dsw-alias-border-l1, #ffffff0f); }
    /* 未保存时的就地确认块（R-51 / 提案 0046）：换草图 / 换项目前先问一句 */
    .vibe-sk-menu-confirm {
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin: 2px 2px 6px;
      padding: 8px;
      border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warn-secondary, #f7ad31) 42%, transparent);
      border-radius: var(--dsw-radius-sm, 8px);
      background: var(--dsw-alias-bg-layer-1, #232324);
    }
    .vibe-sk-menu-confirm-title { color: var(--dsw-alias-label-primary, #f9fafb); font-size: 12px; font-weight: 500; line-height: 18px; }
    .vibe-sk-menu-confirm-body { color: var(--dsw-alias-label-caption, #81858c); font-size: 11px; line-height: 16px; }
    .vibe-sk-menu-confirm-actions { display: flex; justify-content: flex-end; gap: 6px; padding-top: 2px; }

    /* 还没选项目时的项目选择列表（清单页） */
    .vibe-sk-projects { display: flex; flex-direction: column; gap: 6px; }
    .vibe-sk-project-row {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      padding: 10px 12px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      border-radius: var(--dsw-radius-md, 12px);
      background: var(--dsw-alias-bg-layer-1, #232324);
      color: var(--dsw-alias-label-primary, #f9fafb);
      font: inherit;
      font-size: 13px;
      line-height: 20px;
      text-align: left;
      cursor: pointer;
      transition: border-color var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1));
    }
    @media (hover: hover) {
      .vibe-sk-project-row:hover { border-color: var(--dsw-alias-border-l4, #fff3); }
    }
    .vibe-sk-project-main { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1 1 auto; }
    .vibe-sk-project-name { overflow: hidden; font-size: 13px; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
    .vibe-sk-project-path {
      overflow: hidden;
      color: var(--dsw-alias-label-caption, #81858c);
      font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
      font-size: 11px;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vibe-sk-project-meta { flex: 0 0 auto; color: var(--dsw-alias-label-caption, #81858c); font-size: 11px; }

    /* 横幅 */
    .vibe-sk-banners { display: flex; flex-direction: column; gap: 8px; }
    .vibe-sk-banner {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      border-radius: var(--dsw-radius-md, 12px);
      background: var(--dsw-alias-bg-layer-1, #232324);
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-size: 12px;
      line-height: 18px;
    }
    .vibe-sk-banner[data-tone="warn"] {
      border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 40%, transparent);
      background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 9%, transparent);
      color: var(--dsw-alias-label-primary, #f9fafb);
    }
    .vibe-sk-banner[data-tone="info"] {
      border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 40%, transparent);
      background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 9%, transparent);
      color: var(--dsw-alias-label-primary, #f9fafb);
    }
    .vibe-sk-banner-main { display: flex; flex-direction: column; gap: 2px; flex: 1 1 240px; min-width: 0; }
    .vibe-sk-banner-title { color: var(--dsw-alias-label-primary, #f9fafb); font-size: 12px; font-weight: 500; }
    .vibe-sk-banner-actions { display: flex; flex-wrap: wrap; gap: 6px; }
    .vibe-sk-diff {
      display: flex;
      flex-direction: column;
      gap: 1px;
      margin: 4px 0 0;
      padding: 0;
      list-style: none;
      color: var(--dsw-alias-label-tertiary, #adb2b8);
      font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
      font-size: 11px;
      line-height: 16px;
    }
    .vibe-sk-diff-row { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

    /* 操作提示（保存结果 / 拖动结果 / 校验原因）：浮在编辑器底部居中，2.6s 后由编辑会话移除。
       绝对定位 + pointer-events:none —— 不参与三栏排版（不挤压画布），也永远不挡拖拽与点击。 */
    .vibe-sk-toast {
      position: absolute;
      left: 50%;
      bottom: 14px;
      z-index: 60;
      box-sizing: border-box;
      max-width: min(560px, calc(100% - 40px));
      padding: 7px 14px;
      border: 0.5px solid var(--dsw-alias-border-l2, #ffffff24);
      border-radius: var(--dsw-radius-md, 12px);
      background: var(--dsw-alias-bg-layer-3, #353638);
      box-shadow: 0 8px 24px var(--dsw-alias-bg-mask, #0f111580);
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-size: 12px;
      line-height: 18px;
      text-align: center;
      pointer-events: none;
      transform: translateX(-50%);
      animation: vibe-sk-toast-in 140ms ease-out;
    }
    @keyframes vibe-sk-toast-in {
      from { opacity: 0; transform: translate(-50%, 6px); }
      to { opacity: 1; transform: translate(-50%, 0); }
    }
    @media (prefers-reduced-motion: reduce) {
      .vibe-sk-toast { animation: none; }
    }

    /* 三栏 */
    .vibe-sk-main {
      display: grid;
      grid-template-columns: 244px minmax(0, 1fr) 316px;
      gap: 10px;
      flex: 1 1 auto;
      min-height: 0;
    }
    .vibe-sk-col {
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: 0;
      min-height: 0;
      overflow: hidden auto;
      padding: 8px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      border-radius: var(--dsw-radius-lg, 16px);
      background: var(--dsw-alias-bg-layer-1, #232324);
    }
    .vibe-sk-col--left { gap: 10px; }
    .vibe-sk-col--right { padding: 10px; }
    /* 左栏页签（R-48 / 提案 0043）：画面 / 元素树 / 组件库三选一，同一时刻只渲染一组内容。
       页签条固定高、内容区独立滚动，避免三段互相挤压。 */
    .vibe-sk-tabwrap { display: flex; flex-direction: column; gap: 8px; flex: 1 1 auto; min-height: 0; }
    .vibe-sk-tabs {
      display: flex;
      gap: 2px;
      flex: 0 0 auto;
      padding: 2px;
      border-radius: 10px;
      background: var(--dsw-alias-bg-layer-2, #2c2c2e);
    }
    .vibe-sk-tab {
      flex: 1 1 auto;
      min-width: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      height: 26px;
      padding: 0 6px;
      border: 0;
      border-radius: 8px;
      background: transparent;
      color: var(--dsw-alias-label-secondary, #c7c9cd);
      font: inherit;
      font-size: 11px;
      line-height: 16px;
      white-space: nowrap;
      cursor: pointer;
    }
    .vibe-sk-tab[data-active="true"] {
      background: var(--dsw-alias-bg-layer-1, #232324);
      color: var(--dsw-alias-label-primary, #f9fafb);
      box-shadow: 0 1px 2px var(--dsw-alias-bg-mask, #0f111580);
    }
    .vibe-sk-tab-count {
      flex: 0 0 auto;
      min-width: 14px;
      padding: 0 4px;
      border-radius: 999px;
      background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 20%, transparent);
      color: var(--dsw-alias-label-secondary, #c7c9cd);
      font-size: 9px;
      line-height: 14px;
      text-align: center;
    }
    .vibe-sk-tab-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
    .vibe-sk-tabbody { flex: 1 1 auto; min-height: 0; overflow: hidden auto; }
    /* 检查器：hint 主入口（R-46 / 提案 0041）—— 放在第一屏，其余字段收进默认折叠的分组 */
    .vibe-sk-hint-block {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 8px;
      border: 0.5px solid var(--dsw-alias-border-l2, #ffffff1f);
      border-radius: var(--dsw-radius-md, 12px);
      background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 6%, transparent);
    }
    .vibe-sk-hint-title {
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-size: 11px;
      font-weight: 600;
      line-height: 16px;
    }
    .vibe-sk-hint-foot { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .vibe-sk-hint-note { color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; line-height: 14px; }
    /* 折叠分组：原生 details，默认收起；标题常驻 + 字段数徽标 */
    .vibe-sk-fold {
      border-top: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      padding-top: 6px;
    }
    .vibe-sk-fold-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding: 2px 0;
      color: var(--dsw-alias-label-secondary, #c7c9cd);
      font-size: 11px;
      line-height: 16px;
      cursor: pointer;
      list-style: none;
    }
    .vibe-sk-fold-head::-webkit-details-marker { display: none; }
    .vibe-sk-fold-head::before { content: '▸'; color: var(--dsw-alias-label-caption, #81858c); font-size: 9px; }
    .vibe-sk-fold[open] > .vibe-sk-fold-head::before { content: '▾'; }
    .vibe-sk-fold-title { flex: 1 1 auto; min-width: 0; }
    .vibe-sk-fold-count {
      flex: 0 0 auto;
      min-width: 14px;
      padding: 0 4px;
      border-radius: 999px;
      background: var(--dsw-alias-bg-layer-2, #2c2c2e);
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 9px;
      line-height: 14px;
      text-align: center;
    }
    .vibe-sk-fold-body { display: flex; flex-direction: column; gap: 4px; padding-top: 4px; }
    .vibe-sk-sec { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
    .vibe-sk-sec-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 10px;
      font-weight: 500;
      letter-spacing: 0.05em;
      line-height: 16px;
      text-transform: uppercase;
    }
    .vibe-sk-sec-hint { color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; line-height: 15px; }
    .vibe-sk-mini {
      height: 20px;
      padding: 0 6px;
      border: 0.5px solid var(--dsw-alias-border-l3, #ffffff29);
      border-radius: var(--dsw-radius-sm, 8px);
      background: transparent;
      color: var(--dsw-alias-label-tertiary, #adb2b8);
      font: inherit;
      font-size: 10px;
      line-height: 16px;
      cursor: pointer;
    }
    @media (hover: hover) {
      .vibe-sk-mini:hover { color: var(--dsw-alias-label-primary, #f9fafb); }
    }

    /* 画面列表 */
    .vibe-sk-screens { display: flex; flex-direction: column; gap: 2px; }
    .vibe-sk-screen-btn {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      gap: 6px;
      width: 100%;
      padding: 4px 6px;
      border: 0.5px solid transparent;
      border-radius: var(--dsw-radius-sm, 8px);
      background: transparent;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font: inherit;
      font-size: 11px;
      line-height: 16px;
      text-align: left;
      cursor: pointer;
    }
    @media (hover: hover) {
      .vibe-sk-screen-btn:hover { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); }
    }
    .vibe-sk-screen-btn[data-active="true"] {
      border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 32%, transparent);
      background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 12%, transparent);
    }
    .vibe-sk-screen-type {
      flex: 0 0 auto;
      padding: 0 4px;
      border-radius: var(--dsw-radius-xs, 4px);
      background: var(--dsw-alias-bg-layer-3, #353638);
      color: var(--dsw-alias-label-tertiary, #adb2b8);
      font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
      font-size: 9px;
      line-height: 14px;
    }
    .vibe-sk-screen-title { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .vibe-sk-screen-id {
      flex: 0 0 auto;
      overflow: hidden;
      max-width: 78px;
      color: var(--dsw-alias-label-caption, #81858c);
      font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
      font-size: 9px;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vibe-sk-screen-star { flex: 0 0 auto; color: var(--dsw-alias-state-business-primary, #7aaaff); font-size: 10px; }

    /* 元素树 */
    .vibe-sk-tree { display: flex; flex-direction: column; gap: 1px; }
    .vibe-sk-tree-row {
      display: flex;
      align-items: center;
      gap: 5px;
      min-width: 0;
      padding: 2px 4px;
      border: 0.5px solid transparent;
      border-radius: var(--dsw-radius-xs, 4px);
      background: transparent;
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font: inherit;
      font-size: 11px;
      line-height: 16px;
      text-align: left;
      cursor: pointer;
    }
    @media (hover: hover) {
      .vibe-sk-tree-row:hover { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); }
    }
    .vibe-sk-tree-row[data-active="true"] {
      border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 34%, transparent);
      background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 13%, transparent);
      color: var(--dsw-alias-label-primary, #f9fafb);
    }
    .vibe-sk-tree-role {
      flex: 0 0 auto;
      color: var(--dsw-alias-label-caption, #81858c);
      font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
      font-size: 9px;
    }
    .vibe-sk-tree-label { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

    /* 组件库 chips */
    .vibe-sk-palette { display: flex; flex-direction: column; gap: 8px; }
    .vibe-sk-pal-group { display: flex; flex-direction: column; gap: 3px; }
    .vibe-sk-pal-group-title { color: var(--dsw-alias-label-caption, #81858c); font-size: 9px; line-height: 14px; }
    .vibe-sk-chips { display: flex; flex-wrap: wrap; gap: 4px; }
    .vibe-sk-chip {
      box-sizing: border-box;
      padding: 1px 6px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      border-radius: var(--dsw-radius-xs, 4px);
      background: var(--dsw-alias-bg-layer-2, #2c2c2e);
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
      font-size: 10px;
      line-height: 16px;
      cursor: grab;
      user-select: none;
    }
    @media (hover: hover) {
      .vibe-sk-chip:hover {
        border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 45%, transparent);
        color: var(--dsw-alias-label-primary, #f9fafb);
      }
    }

    /* 中列：工作条 + 画布 + 问题面板 */
    .vibe-sk-work { display: flex; flex-direction: column; gap: 8px; min-width: 0; min-height: 0; }
    .vibe-sk-workbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      padding: 4px 10px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      border-radius: var(--dsw-radius-md, 12px);
      background: var(--dsw-alias-bg-layer-1, #232324);
      font-size: 11px;
      line-height: 16px;
    }
    .vibe-sk-crumbs { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; min-width: 0; }
    .vibe-sk-crumb {
      max-width: 190px;
      overflow: hidden;
      padding: 1px 7px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      border-radius: var(--dsw-radius-xs, 4px);
      background: transparent;
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font: inherit;
      font-size: 11px;
      line-height: 16px;
      text-overflow: ellipsis;
      white-space: nowrap;
      cursor: pointer;
    }
    .vibe-sk-crumb[data-active="true"] {
      border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 34%, transparent);
      background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 12%, transparent);
      color: var(--dsw-alias-label-primary, #f9fafb);
    }
    .vibe-sk-workhint {
      margin-left: auto;
      overflow: hidden;
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      line-height: 16px;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    `

    // ==== src/client/capabilities/sketches/view/theme/canvas.js ====
    /**
     * dsh-vibe-studio — client View：sketches 样式块 · CANVAS 段
     *
     * 本文件只是 `theme.js` 里那条样式串的一段（按视觉区域拆，**不改内容**）：
     * 拼接顺序见 `theme.js` 的 SKETCHES_STYLES，逐字节等于拆分前的单串。
     * 纪律同 theme.js：类名 `vibe-sk-*`、颜色全部走宿主令牌并带 fallback（INV-4 / D22 / D27）。
     */

    const SKETCHES_STYLE_CANVAS = `
    /* ================= 画布（编辑 / 预览） ================= */
    .vibe-sk-canvas {
      position: relative;
      box-sizing: border-box;
      flex: 1 1 auto;
      min-height: 240px;
      /* 横向不滚动：世界层按画布宽度缩放（zoom-to-fit）或 1:1 铺满，横向溢出只可能是装饰层 */
      overflow: hidden auto;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      border-radius: var(--dsw-radius-lg, 16px);
      background-color: var(--dsw-alias-bg-layer-2, #2c2c2e);
      background-image: radial-gradient(var(--dsw-alias-border-l1, #ffffff0f) 1px, transparent 1px);
      background-size: 16px 16px;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-size: 12px;
      line-height: 18px;
    }
    .vibe-sk-canvas[data-mode="preview"] { overflow: hidden; }
    /* 适配缩放（R-50 / 提案 0045）：内容按设计宽度排版再整体缩小，视觉宽度 = 画布宽度，
       这里只做兜底——万一还差 1px 也不要冒横向滚动条。 */
    .vibe-sk-canvas[data-vibe-sk-fit="true"] { overflow-x: hidden; }
    /* 拖动期间屏蔽文字选中（用户明确要求；松手 / 卸载 / 切预览时由 View 清掉属性） */
    .vibe-sk-canvas[data-sketch-drag="1"],
    .vibe-sk-canvas[data-sketch-drag="1"] * {
      user-select: none !important;
      -webkit-user-select: none !important;
    }
    .vibe-sk-canvas[data-sketch-drag="1"] { cursor: grabbing; }
    .vibe-sk-world {
      position: relative;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 16px;
      min-width: 100%;
      min-height: 100%;
      padding: 24px;
    }
    .vibe-sk-canvas-empty {
      margin: 40px auto;
      padding: 0 20px;
      color: var(--dsw-alias-label-tertiary, #adb2b8);
      font-size: 12px;
      line-height: 1.8;
      text-align: center;
    }

    /* 六型画面外壳 */
    .vibe-sk-screen {
      position: relative;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      flex: 0 0 auto;
      max-width: 100%;
      border: 1px solid var(--dsw-alias-border-l3, #ffffff29);
      border-radius: calc(var(--dsw-radius-md, 12px) + 2px);
      background: var(--dsw-alias-bg-layer-1, #232324);
      box-shadow: 0 14px 32px var(--dsw-alias-bg-mask, #0f111580);
      color: var(--dsw-alias-label-primary, #f9fafb);
    }
    .vibe-sk-screen--window,
    .vibe-sk-screen--page { min-height: 420px; }
    .vibe-sk-screen--panel { width: 340px; align-self: flex-end; }
    .vibe-sk-screen--modal { margin: 12px auto; }
    .vibe-sk-screen--popover { width: auto; max-width: min(360px, 100%); }
    .vibe-sk-screen-body {
      display: flex;
      flex-direction: column;
      flex: 1 1 auto;
      gap: 8px;
      min-height: 0;
      /* 只纵向滚动：画面按自己的设计宽度排版，横向溢出只可能来自装饰层（角标 / 悬停轮廓），
         不该变成滚动条（R-50 补丁） */
      overflow: hidden auto;
      padding: 12px;
    }
    .vibe-sk-screen-body > .vibe-sk-el { flex: 1 1 auto; min-height: 0; }
    .vibe-sk-screen--popover .vibe-sk-screen-body { overflow: visible; }
    .vibe-sk-winbar {
      display: flex;
      align-items: center;
      gap: 8px;
      flex: 0 0 auto;
      height: 30px;
      padding: 0 12px;
      border-bottom: 1px solid var(--dsw-alias-border-l1, #ffffff0f);
      background: var(--dsw-alias-bg-layer-2, #2c2c2e);
      border-radius: calc(var(--dsw-radius-md, 12px) + 2px) calc(var(--dsw-radius-md, 12px) + 2px) 0 0;
    }
    .vibe-sk-dots { display: flex; gap: 5px; }
    .vibe-sk-dots i {
      display: block;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--dsw-alias-border-l4, #fff3);
    }
    .vibe-sk-winbar-name {
      overflow: hidden;
      color: var(--dsw-alias-label-caption, #81858c);
      font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
      font-size: 10px;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vibe-sk-pagebar {
      flex: 0 0 auto;
      height: 24px;
      padding: 0 12px;
      overflow: hidden;
      border-bottom: 1px solid var(--dsw-alias-border-l1, #ffffff0f);
      background: var(--dsw-alias-bg-layer-2, #2c2c2e);
      border-radius: calc(var(--dsw-radius-md, 12px) + 2px) calc(var(--dsw-radius-md, 12px) + 2px) 0 0;
      color: var(--dsw-alias-label-caption, #81858c);
      font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
      font-size: 9px;
      line-height: 24px;
      text-overflow: ellipsis;
      text-transform: uppercase;
      white-space: nowrap;
    }
    .vibe-sk-state-ribbon {
      position: absolute;
      top: -1px;
      right: 10px;
      z-index: 3;
      transform: translateY(-50%);
      padding: 1px 8px;
      border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 45%, transparent);
      border-radius: 999px;
      background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 16%, var(--dsw-alias-bg-layer-2, #2c2c2e));
      color: var(--dsw-alias-state-warn-secondary, #f7ad31);
      font-size: 10px;
      line-height: 16px;
    }

    /* ================= 元素（role → 视觉） ================= */
    .vibe-sk-el { position: relative; min-width: 0; }
    /* 容器 wrapper 是纵向 flex 容器，子层（.vibe-sk-kids）填满它：
       容器被父级拉伸（画面根 / fill: main）时，剩余空间要能传进 kids ——
       否则纵向 spacer 长不大（只有横向占位），这正是 v0.33.2 修掉的问题。 */
    .vibe-sk-el--container {
      display: flex;
      flex-direction: column;
      min-height: 28px;
    }
    .vibe-sk-el--container > .vibe-sk-kids {
      flex: 1 1 auto;
      min-width: 0;
      min-height: 0;
    }
    .vibe-sk-el--container[data-vibe-sk-container="true"]:hover {
      outline: 1px dashed color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 58%, transparent);
      outline-offset: 1px;
    }
    .vibe-sk-el--zstack > .vibe-sk-kids { display: grid; grid-template-areas: "stack"; }
    .vibe-sk-el--zstack > .vibe-sk-kids > .vibe-sk-el { grid-area: stack; }
    .vibe-sk-el[data-vibe-sk-badge]::after {
      content: attr(data-vibe-sk-badge);
      position: absolute;
      top: -15px;
      right: 0;
      z-index: 3;
      box-sizing: border-box;
      max-width: 100%;
      overflow: hidden;
      padding: 0 5px;
      border-radius: 999px;
      background: color-mix(in srgb, var(--dsw-alias-bg-layer-3, #353638) 88%, transparent);
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-size: 9px;
      line-height: 14px;
      text-overflow: ellipsis;
      white-space: nowrap;
      opacity: 0;
      pointer-events: none;
    }
    .vibe-sk-el[data-vibe-sk-badge]:hover::after,
    .vibe-sk-el[data-vibe-sk-badge][data-selected="true"]::after { opacity: 1; }
    .vibe-sk-face-placeholder {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 44px;
      padding: 8px;
      border: 0.5px dashed var(--dsw-alias-border-l4, #fff3);
      border-radius: var(--dsw-radius-sm, 8px);
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 10px;
    }
    .vibe-sk-el--spacer { display: flex; }
    .vibe-sk-face-spacer {
      flex: 1 1 auto;
      align-self: stretch;
      min-width: 10px;
      min-height: 10px;
      border: 0.5px dashed color-mix(in srgb, var(--dsw-alias-border-l4, #fff3) 70%, transparent);
      border-radius: var(--dsw-radius-xs, 4px);
    }
    `

    // ==== src/client/capabilities/sketches/view/theme/slots.js ====
    /**
     * dsh-vibe-studio — client View：sketches 样式块 · SLOTS 段
     *
     * 本文件只是 `theme.js` 里那条样式串的一段（按视觉区域拆，**不改内容**）：
     * 拼接顺序见 `theme.js` 的 SKETCHES_STYLES，逐字节等于拆分前的单串。
     * 纪律同 theme.js：类名 `vibe-sk-*`、颜色全部走宿主令牌并带 fallback（INV-4 / D22 / D27）。
     */

    const SKETCHES_STYLE_SLOTS = `
    /* ================= 画面插槽（R-41 / 提案 0040）：内嵌另一屏 ================= */
    .vibe-sk-slot {
      display: flex;
      flex-direction: column;
      min-width: 0;
      gap: 4px;
      padding: 6px;
      border: 1px dashed color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 48%, transparent);
      border-radius: var(--dsw-radius-sm, 8px);
      background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 4%, transparent);
    }
    .vibe-sk-slot--tabs { border-style: solid; border-top-width: 3px; }
    .vibe-sk-slot--card { background: var(--dsw-alias-bg-layer-2, #2c2c2e); }
    .vibe-sk-slot--missing,
    .vibe-sk-slot--dangling,
    .vibe-sk-slot--unsupported,
    .vibe-sk-slot--cycle,
    .vibe-sk-slot--deep {
      border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 55%, transparent);
      background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 6%, transparent);
    }
    .vibe-sk-slot-head {
      display: flex;
      align-items: baseline;
      gap: 6px;
      font-size: 9px;
      line-height: 14px;
      color: var(--dsw-alias-label-secondary, #cfd3d6);
    }
    .vibe-sk-slot-kind { font-weight: 600; white-space: nowrap; }
    .vibe-sk-slot-sub { color: var(--dsw-alias-label-caption, #81858c); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .vibe-sk-slot-body { display: flex; flex-direction: column; gap: 0; flex: 1 1 auto; min-width: 0; min-height: 0; }
    .vibe-sk-slot-body > .vibe-sk-el { flex: 1 1 auto; min-height: 0; }
    .vibe-sk-slot-note {
      padding: 8px 6px;
      border-radius: var(--dsw-radius-xs, 4px);
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 10px;
      line-height: 15px;
    }
    /* 内嵌子树只读：不吃 hover 外框、不显示角标、不响应指针（A1） */
    .vibe-sk-el--nested,
    .vibe-sk-el--nested:hover {
      outline: none;
      cursor: default;
      pointer-events: none;
    }
    .vibe-sk-el:hover { outline: 1px dashed color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 58%, transparent); outline-offset: 1px; }
    .vibe-sk-el[data-selected="true"] { outline: 2px solid var(--dsw-alias-state-business-primary, #7aaaff); outline-offset: 1px; }
    .vibe-sk-el[data-vibe-sk-el-issue="error"] { outline: 1px solid var(--dsw-alias-state-error-primary, #f25a5a); outline-offset: 2px; }
    .vibe-sk-el[data-vibe-sk-el-issue="warning"] { outline: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 70%, transparent); outline-offset: 2px; }
    .vibe-sk-el[data-vibe-sk-action] { cursor: pointer; }
    .vibe-sk-kids { display: flex; gap: 8px; min-width: 0; }

    /* role 的视觉：一律 0.5~1px 描边 + 令牌色 */
    .vibe-sk-face-heading { font-size: 14px; font-weight: 600; line-height: 1.35; }
    .vibe-sk-el--em-primary > .vibe-sk-face-heading { font-size: 18px; }
    .vibe-sk-face-text { color: var(--dsw-alias-label-secondary, #cfd3d6); font-size: 11.5px; line-height: 1.55; }
    .vibe-sk-face-caption { display: block; color: var(--dsw-alias-label-secondary, #cfd3d6); font-size: 10px; line-height: 16px; }
    .vibe-sk-face-code {
      display: inline-block;
      padding: 1px 5px;
      border-radius: var(--dsw-radius-xs, 4px);
      background: var(--dsw-alias-bg-layer-3, #353638);
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
      font-size: 11px;
    }
    .vibe-sk-face-link {
      color: var(--dsw-alias-state-business-primary, #7aaaff);
      font-size: 12px;
      text-decoration: underline;
      text-underline-offset: 2px;
    }
    .vibe-sk-face-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 18px;
      height: 18px;
      padding: 0 6px;
      border-radius: 999px;
      background: var(--dsw-alias-state-business-primary, #7aaaff);
      color: var(--dsw-alias-label-primary-foreground, #0f1115);
      font-size: 10px;
      font-weight: 600;
    }
    .vibe-sk-face-icon { font-size: 13px; }
    .vibe-sk-face-avatar {
      display: inline-grid;
      place-items: center;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      background: var(--dsw-alias-bg-layer-3, #353638);
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-size: 10px;
      font-weight: 600;
    }
    .vibe-sk-face-image {
      display: grid;
      place-items: center;
      min-height: 64px;
      border: 0.5px dashed var(--dsw-alias-border-l4, #fff3);
      border-radius: var(--dsw-radius-sm, 8px);
      background: var(--dsw-alias-bg-layer-2, #2c2c2e);
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 10px;
    }
    .vibe-sk-face-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      padding: 4px 10px;
      border: 1px solid var(--dsw-alias-border-l4, #fff3);
      border-radius: var(--dsw-radius-sm, 8px);
      background: var(--dsw-alias-bg-layer-2, #2c2c2e);
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-size: 12px;
      line-height: 1.4;
      white-space: nowrap;
    }
    .vibe-sk-el--em-primary > .vibe-sk-face-btn {
      border-color: var(--dsw-alias-state-business-primary, #7aaaff);
      background: var(--dsw-alias-state-business-primary, #7aaaff);
      color: var(--dsw-alias-label-primary-foreground, #0f1115);
      font-weight: 600;
    }
    .vibe-sk-el--em-muted > .vibe-sk-face-btn { color: var(--dsw-alias-label-tertiary, #adb2b8); }
    [data-vibe-sk-variant="dropdown"] > .vibe-sk-face-btn::after { content: "▾"; font-size: 9px; opacity: 0.65; margin-left: 2px; }
    .vibe-sk-face-btn--icon { width: 26px; height: 26px; padding: 0; }
    .vibe-sk-face-hr { height: 1px; margin: 3px 0; background: var(--dsw-alias-border-l1, #ffffff0f); }
    .vibe-sk-face-alert {
      padding: 8px 10px;
      border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 42%, transparent);
      border-radius: var(--dsw-radius-sm, 8px);
      background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 10%, transparent);
      color: var(--dsw-alias-state-warn-secondary, #f7ad31);
      font-size: 11px;
      line-height: 1.55;
    }
    .vibe-sk-face-empty {
      padding: 16px 12px;
      border: 0.5px dashed var(--dsw-alias-border-l4, #fff3);
      border-radius: var(--dsw-radius-sm, 8px);
      text-align: center;
    }
    .vibe-sk-face-empty strong { display: block; margin-bottom: 4px; color: var(--dsw-alias-label-primary, #f9fafb); font-size: 11px; }
    .vibe-sk-face-empty span { color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; }
    [data-vibe-sk-role="sidebar"] { background: var(--dsw-alias-bg-layer-2, #2c2c2e); border-radius: var(--dsw-radius-sm, 8px); padding: 8px; }
    [data-vibe-sk-role="header"] { padding-bottom: 6px; border-bottom: 1px solid var(--dsw-alias-border-l1, #ffffff0f); }
    [data-vibe-sk-role="footer"] { padding-top: 6px; border-top: 1px solid var(--dsw-alias-border-l1, #ffffff0f); }
    [data-vibe-sk-role="menu"] {
      min-width: 160px;
      padding: 4px;
      border: 1px solid var(--dsw-alias-border-l4, #fff3);
      border-radius: var(--dsw-radius-sm, 8px);
      background: var(--dsw-alias-bg-layer-1, #232324);
    }
    .vibe-sk-state-note {
      padding: 4px 6px;
      border: 0.5px dashed color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 40%, transparent);
      border-radius: var(--dsw-radius-xs, 4px);
      color: var(--dsw-alias-label-tertiary, #adb2b8);
      font-size: 10px;
      line-height: 16px;
    }
    .vibe-sk-face-menu-item {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 3px 6px;
      border-radius: var(--dsw-radius-xs, 4px);
      font-size: 11px;
      line-height: 18px;
    }
    .vibe-sk-el--selected > .vibe-sk-face-menu-item {
      background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 14%, transparent);
      color: var(--dsw-alias-state-business-primary, #7aaaff);
      font-weight: 600;
    }
    .vibe-sk-face-list { display: flex; flex-direction: column; gap: 2px; }
    .vibe-sk-face-list-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 4px 6px;
      border-radius: var(--dsw-radius-xs, 4px);
      font-size: 11px;
      line-height: 18px;
    }
    .vibe-sk-face-list-row[data-current="true"] {
      background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 13%, transparent);
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-weight: 600;
    }
    .vibe-sk-face-list-meta { color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; }
    .vibe-sk-face-table { width: 100%; border-collapse: collapse; font-size: 11px; }
    .vibe-sk-face-table th {
      padding: 3px 6px;
      border-bottom: 1px solid var(--dsw-alias-border-l4, #fff3);
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-size: 10px;
      font-weight: 500;
      text-align: left;
      white-space: nowrap;
    }
    .vibe-sk-face-table td {
      padding: 4px 6px;
      border-bottom: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
    }
    .vibe-sk-face-cell-badge {
      padding: 0 5px;
      border-radius: var(--dsw-radius-xs, 4px);
      background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 16%, transparent);
      color: var(--dsw-alias-state-business-primary, #7aaaff);
      font-size: 10px;
    }
    .vibe-sk-face-kv { display: flex; flex-direction: column; gap: 3px; }
    .vibe-sk-face-kv-row {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding-bottom: 3px;
      border-bottom: 0.5px dashed var(--dsw-alias-border-l1, #ffffff0f);
      font-size: 11px;
    }
    .vibe-sk-face-kv-key { color: var(--dsw-alias-label-secondary, #cfd3d6); }
    .vibe-sk-face-tree {
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
      font-size: 11px;
      line-height: 1.7;
    }
    .vibe-sk-face-chart {
      display: flex;
      align-items: flex-end;
      gap: 8px;
      height: 68px;
      padding: 8px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      border-radius: var(--dsw-radius-sm, 8px);
      background: var(--dsw-alias-bg-layer-2, #2c2c2e);
    }
    .vibe-sk-face-chart i {
      display: block;
      flex: 1;
      border-radius: 3px 3px 0 0;
      background: var(--dsw-alias-state-business-primary, #7aaaff);
      opacity: 0.32;
    }
    .vibe-sk-face-stat { display: flex; flex-direction: column; gap: 1px; }
    .vibe-sk-face-stat strong { font-size: 17px; font-weight: 600; line-height: 1.2; }
    .vibe-sk-face-stat span { color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; }
    .vibe-sk-face-progress {
      height: 6px;
      overflow: hidden;
      border-radius: 999px;
      background: var(--dsw-alias-bg-layer-3, #353638);
    }
    .vibe-sk-face-progress i { display: block; width: 62%; height: 100%; background: var(--dsw-alias-state-business-primary, #7aaaff); }
    .vibe-sk-face-skeleton { display: flex; flex-direction: column; gap: 5px; }
    .vibe-sk-face-skeleton i {
      display: block;
      height: 8px;
      border-radius: 4px;
      background: var(--dsw-alias-bg-layer-3, #353638);
    }
    .vibe-sk-face-skeleton i + i { width: 72%; }
    .vibe-sk-face-slider {
      position: relative;
      height: 4px;
      margin: 8px 6px;
      border-radius: 999px;
      background: var(--dsw-alias-bg-layer-3, #353638);
    }
    .vibe-sk-face-slider i {
      position: absolute;
      top: -5px;
      left: 40%;
      display: block;
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: var(--dsw-alias-state-business-primary, #7aaaff);
    }
    .vibe-sk-face-input {
      display: flex;
      align-items: center;
      min-width: 150px;
      min-height: 26px;
      padding: 3px 7px;
      border: 1px solid var(--dsw-alias-border-l4, #fff3);
      border-radius: var(--dsw-radius-sm, 8px);
      background: var(--dsw-alias-bg-layer-2, #2c2c2e);
      color: var(--dsw-alias-label-tertiary, #adb2b8);
      font-size: 11px;
    }
    .vibe-sk-face-input--area { min-height: 46px; align-items: flex-start; }
    .vibe-sk-face-input--search::before { content: "⌕"; margin-right: 6px; color: var(--dsw-alias-label-caption, #81858c); }
    .vibe-sk-face-input--select::after { content: "▾"; margin-left: auto; color: var(--dsw-alias-label-caption, #81858c); font-size: 9px; }
    .vibe-sk-face-check,
    .vibe-sk-face-radio,
    .vibe-sk-face-switch { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; }
    .vibe-sk-face-check i {
      position: relative;
      display: inline-block;
      width: 12px;
      height: 12px;
      border: 1px solid var(--dsw-alias-state-business-primary, #7aaaff);
      border-radius: 3px;
      background: var(--dsw-alias-state-business-primary, #7aaaff);
    }
    .vibe-sk-face-check i::after {
      content: "✓";
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      color: var(--dsw-alias-label-primary-foreground, #0f1115);
      font-size: 9px;
    }
    .vibe-sk-face-radio i {
      display: inline-block;
      width: 12px;
      height: 12px;
      border: 1px solid var(--dsw-alias-border-l4, #fff3);
      border-radius: 50%;
    }
    .vibe-sk-face-switch i {
      position: relative;
      display: inline-block;
      width: 26px;
      height: 15px;
      border-radius: 999px;
      background: var(--dsw-alias-state-business-primary, #7aaaff);
    }
    .vibe-sk-face-switch i::after {
      content: "";
      position: absolute;
      top: 2px;
      right: 2px;
      width: 11px;
      height: 11px;
      border-radius: 50%;
      background: var(--dsw-alias-label-primary-foreground, #0f1115);
    }
    .vibe-sk-face-tab {
      display: inline-block;
      padding: 2px 8px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      border-radius: var(--dsw-radius-xs, 4px);
      font-size: 10px;
    }
    .vibe-sk-face-tab[data-active="true"] {
      border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 40%, transparent);
      background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 14%, transparent);
      color: var(--dsw-alias-state-business-primary, #7aaaff);
    }
    .vibe-sk-face-toast {
      padding: 6px 10px;
      border: 0.5px solid var(--dsw-alias-border-l4, #fff3);
      border-radius: var(--dsw-radius-sm, 8px);
      background: var(--dsw-alias-bg-layer-3, #353638);
      color: var(--dsw-alias-label-primary, #f9fafb);
      font-size: 11px;
    }
    .vibe-sk-state-card {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 8px 10px;
      border: 1px dashed color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 48%, transparent);
      border-radius: var(--dsw-radius-sm, 8px);
      background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 8%, transparent);
    }
    .vibe-sk-state-tag { color: var(--dsw-alias-state-warn-secondary, #f7ad31); font-size: 9px; font-weight: 600; }
    .vibe-sk-state-label { font-size: 11px; }
    .vibe-sk-state-hint { color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; }

    /* 尺寸手柄 / 拖拽指示 / ghost */
    .vibe-sk-handle {
      position: absolute;
      top: 0;
      right: -4px;
      bottom: 0;
      z-index: 5;
      width: 8px;
      cursor: ew-resize;
    }
    .vibe-sk-handle::after {
      content: "";
      position: absolute;
      top: 50%;
      left: 2px;
      width: 3px;
      height: 16px;
      transform: translateY(-50%);
      border-radius: 2px;
      background: var(--dsw-alias-state-business-primary, #7aaaff);
    }
    .vibe-sk-drop {
      position: absolute;
      z-index: 50;
      border-radius: 2px;
      background: var(--dsw-alias-state-business-primary, #7aaaff);
      box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 30%, transparent);
      pointer-events: none;
    }
    .vibe-sk-ghost {
      position: fixed;
      z-index: 400;
      max-width: 240px;
      overflow: hidden;
      padding: 3px 8px;
      border-radius: var(--dsw-radius-sm, 8px);
      background: var(--dsw-alias-state-business-primary, #7aaaff);
      color: var(--dsw-alias-label-primary-foreground, #0f1115);
      font-size: 11px;
      line-height: 16px;
      text-overflow: ellipsis;
      white-space: nowrap;
      box-shadow: 0 8px 20px color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 40%, transparent);
      pointer-events: none;
    }
    .vibe-sk-drag-hint {
      position: fixed;
      z-index: 400;
      padding: 2px 7px;
      border: 0.5px solid var(--dsw-alias-border-l4, #fff3);
      border-radius: var(--dsw-radius-xs, 4px);
      background: var(--dsw-alias-bg-layer-2, #2c2c2e);
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font-size: 10px;
      line-height: 15px;
      white-space: nowrap;
      pointer-events: none;
    }
    `

    // ==== src/client/capabilities/sketches/view/theme/controls.js ====
    /**
     * dsh-vibe-studio — client View：sketches 样式块 · CONTROLS 段
     *
     * 本文件只是 `theme.js` 里那条样式串的一段（按视觉区域拆，**不改内容**）：
     * 拼接顺序见 `theme.js` 的 SKETCHES_STYLES，逐字节等于拆分前的单串。
     * 纪律同 theme.js：类名 `vibe-sk-*`、颜色全部走宿主令牌并带 fallback（INV-4 / D22 / D27）。
     */

    const SKETCHES_STYLE_CONTROLS = `
    /* ================= 预览弹层 ================= */
    .vibe-sk-overlay {
      position: absolute;
      inset: 0;
      z-index: 10;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 18px;
      pointer-events: none;
    }
    .vibe-sk-overlay--panel { justify-content: flex-end; align-items: stretch; padding: 0; }
    .vibe-sk-overlay--popover { display: block; padding: 0; }
    .vibe-sk-backdrop {
      position: absolute;
      inset: 0;
      background: var(--dsw-alias-bg-mask, #0f111580);
      pointer-events: auto;
      cursor: pointer;
    }
    .vibe-sk-overlay--popover .vibe-sk-backdrop { background: var(--dsw-alias-bg-mask-weak, #0f111533); }
    .vibe-sk-overlay > .vibe-sk-screen { pointer-events: auto; }
    .vibe-sk-overlay--panel > .vibe-sk-screen { height: 100%; margin: 0; border-radius: 0; width: 340px; }
    .vibe-sk-popover-box {
      position: absolute;
      z-index: 12;
      pointer-events: auto;
    }
    .vibe-sk-anchor-ghost {
      position: absolute;
      left: 24px;
      top: 24px;
      padding: 6px 10px;
      border: 1px dashed var(--dsw-alias-border-l4, #fff3);
      border-radius: var(--dsw-radius-sm, 8px);
      background: var(--dsw-alias-bg-layer-1, #232324);
      color: var(--dsw-alias-label-caption, #81858c);
      font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
      font-size: 10px;
    }

    /* ================= 问题面板 ================= */
    .vibe-sk-issues {
      display: flex;
      flex-direction: column;
      gap: 1px;
      flex: 0 0 auto;
      max-height: 118px;
      overflow: auto;
      padding: 6px 10px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      border-radius: var(--dsw-radius-md, 12px);
      background: var(--dsw-alias-bg-layer-1, #232324);
      font-size: 11px;
      line-height: 16px;
    }
    .vibe-sk-issue-stats { color: var(--dsw-alias-label-caption, #81858c); font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace); font-size: 10px; }
    .vibe-sk-issue {
      display: block;
      width: 100%;
      padding: 1px 0;
      border: 0;
      background: transparent;
      color: var(--dsw-alias-label-secondary, #cfd3d6);
      font: inherit;
      font-size: 11px;
      line-height: 16px;
      text-align: left;
      cursor: default;
    }
    .vibe-sk-issue[data-clickable="true"] { cursor: pointer; text-decoration: underline; text-underline-offset: 2px; }
    .vibe-sk-issue--error { color: var(--dsw-alias-state-error-primary, #f25a5a); }
    .vibe-sk-issue--warning { color: var(--dsw-alias-state-warn-secondary, #f7ad31); }
    .vibe-sk-issue-ok { color: var(--dsw-alias-state-success-secondary, #4ed17e); }

    /* ================= 检查器 ================= */
    .vibe-sk-inspector { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
    .vibe-sk-item-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      padding-bottom: 4px;
      border-bottom: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
    }
    .vibe-sk-role-tag {
      padding: 0 5px;
      border-radius: var(--dsw-radius-xs, 4px);
      background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 14%, transparent);
      color: var(--dsw-alias-state-business-primary, #7aaaff);
      font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
      font-size: 10px;
      line-height: 16px;
    }
    .vibe-sk-item-id {
      color: var(--dsw-alias-label-caption, #81858c);
      font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
      font-size: 10px;
    }
    .vibe-sk-field { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
    .vibe-sk-field-label { color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; line-height: 15px; }
    .vibe-sk-input,
    .vibe-sk-select,
    .vibe-sk-textarea {
      box-sizing: border-box;
      width: 100%;
      min-height: 26px;
      padding: 3px 7px;
      border: 0.5px solid var(--dsw-alias-border-l4, #fff3);
      border-radius: var(--dsw-radius-sm, 8px);
      outline: none;
      background: var(--dsw-alias-bg-layer-2, #2c2c2e);
      color: var(--dsw-alias-label-primary, #f9fafb);
      font: inherit;
      font-size: 12px;
      line-height: 18px;
    }
    .vibe-sk-textarea { min-height: 52px; resize: vertical; font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace); font-size: 11px; }
    .vibe-sk-input:focus,
    .vibe-sk-select:focus,
    .vibe-sk-textarea:focus { border-color: var(--dsw-alias-label-caption, #81858c); }
    .vibe-sk-select { appearance: none; padding-right: 22px; cursor: pointer; }
    .vibe-sk-check { display: inline-flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-secondary, #cfd3d6); font-size: 11px; line-height: 18px; cursor: pointer; }
    .vibe-sk-check input { width: 14px; height: 14px; margin: 0; accent-color: var(--dsw-alias-state-business-primary, #7aaaff); cursor: pointer; }
    .vibe-sk-field-error { color: var(--dsw-alias-state-error-primary, #f25a5a); font-size: 10px; line-height: 15px; }
    .vibe-sk-field-hint { color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; line-height: 15px; }
    .vibe-sk-row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
    .vibe-sk-sub {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-top: 4px;
      padding-top: 6px;
      border-top: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 10px;
      letter-spacing: 0.04em;
      line-height: 15px;
      text-transform: uppercase;
    }
    .vibe-sk-act-row {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 5px;
      border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
      border-radius: var(--dsw-radius-sm, 8px);
    }
    .vibe-sk-act-top { display: flex; gap: 4px; }
    .vibe-sk-act-top > .vibe-sk-select { flex: 1 1 0; min-width: 0; }
    .vibe-sk-state-row { display: grid; grid-template-columns: 14px 44px 1fr; gap: 5px; align-items: center; }
    .vibe-sk-state-row > .vibe-sk-input { min-height: 22px; padding: 1px 6px; font-size: 11px; }
    .vibe-sk-state-key { color: var(--dsw-alias-label-caption, #81858c); font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace); font-size: 9px; }
    .vibe-sk-actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
    .vibe-sk-btn {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      min-height: 26px;
      padding: 2px 9px;
      border: 0.5px solid var(--dsw-alias-border-l4, #fff3);
      border-radius: var(--dsw-radius-sm, 8px);
      background: transparent;
      color: var(--dsw-alias-label-primary, #f9fafb);
      font: inherit;
      font-size: 11px;
      line-height: 17px;
      white-space: nowrap;
      cursor: pointer;
    }
    @media (hover: hover) {
      .vibe-sk-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); }
    }
    .vibe-sk-btn:disabled { opacity: 0.42; cursor: not-allowed; }
    .vibe-sk-btn--danger {
      border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 40%, transparent);
      color: var(--dsw-alias-state-error-primary, #f25a5a);
    }
    .vibe-sk-btn--primary {
      border-color: transparent;
      background: var(--dsw-alias-button-primary-fill, #f9fafb);
      color: var(--dsw-alias-label-primary-foreground, #0f1115);
      font-weight: 500;
    }
    @media (hover: hover) {
      .vibe-sk-btn--primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover, #ebeef2); }
    }
    .vibe-sk-btn--icon { min-width: 30px; padding: 2px 8px; font-size: 14px; letter-spacing: 1px; }
    .vibe-sk-btn--icon[data-active="true"] { border-color: var(--dsw-alias-border-l3, #ffffff29); background: var(--dsw-alias-bg-layer-1, #232324); }
    .vibe-sk-inspector-hint {
      padding: 8px 10px;
      border: 0.5px dashed var(--dsw-alias-border-l1, #ffffff0f);
      border-radius: var(--dsw-radius-sm, 8px);
      color: var(--dsw-alias-label-caption, #81858c);
      font-size: 11px;
      line-height: 17px;
    }

    /* 宿主里窄面板的回退：三栏挤不下时先收右栏 */
    @media (max-width: 1080px) {
      .vibe-sk-main { grid-template-columns: 210px minmax(0, 1fr) 272px; }
    }
    @media (max-width: 860px) {
      .vibe-sk-main { grid-template-columns: minmax(0, 1fr); grid-auto-rows: min-content; }
      .vibe-sk-col { overflow: visible; max-height: none; }
      .vibe-sk-canvas { min-height: 320px; }
    }
    `

    // ==== src/client/capabilities/sketches/view/theme.js ====
    /**
     * dsh-vibe-studio — client View：sketches 能力专属样式块
     *
     * 只放「示意图」能力自己的分节（清单 / 编辑器三栏 / 投影画布 / 六型画面外壳 / role 视觉 /
     * 拖拽指示线 / 预览弹层 / 检查器表单 / 问题面板 / 导入对话框 / 帮助弹窗），经
     * `registerStyleBlock('sketches', …)` 追加进 kernel 那个唯一的样式标签。
     *
     * 纪律（INV-4 / D22 / D27）：
     * - 类名统一 `vibe-sk-*`；颜色 / 圆角 / 字体全部消费宿主 `--dsw-*` / `--dsh-*` 令牌并带 fallback，
     *   不写无 fallback 的写死颜色，不引第三方 CSS / 图标包；
     * - 这是深色宿主里的「画布」：用 layer-1/2/3 + border + label 令牌，不整片白底；
     * - 画布元素的视觉只用 0.5~1px 描边 + 令牌色，保持「示意图」的克制感，字号略小于面板正文；
     * - 拖动期间屏蔽文字选中：`data-sketch-drag="1"` 挂在画布根上，整棵子树 user-select:none !important
     *   （含 -webkit- 前缀），松手 / 卸载 / 切预览时由 View 清掉属性。
     */

    /**
     * 样式串由 5 段拼接（shell / editor / canvas / slots / controls，按视觉区域拆文件便于维护）。
     * **拼接结果必须逐字节等于拆分前的单串**——探针里有样式断言，多一个换行都会被看出来。
     */
    const SKETCHES_STYLES = [
      SKETCHES_STYLE_SHELL,
      SKETCHES_STYLE_EDITOR,
      SKETCHES_STYLE_CANVAS,
      SKETCHES_STYLE_SLOTS,
      SKETCHES_STYLE_CONTROLS,
    ].join('')

    registerStyleBlock('sketches', SKETCHES_STYLES)

    // ==== src/client/capabilities/sketches/view/sketch-canvas-context.js ====
    /**
     * dsh-vibe-studio — client View：示意图画布 · CONTEXT 段
     *
     * 编辑器上下文 / 几何换算 / 选择与问题标记 / 列表与树的行数据。
     * 结构迁移批次 3 起从 `sketch-canvas.js` 纯搬运而来（行为零变化）；段间调用靠同一 factory 作用域
     * （函数声明整体提升），段内不持有跨段状态。
     */

    /** 编辑会话（useSketchEditor 返回值）里 View 会调到的动作名；缺哪个补一个空实现（降级不炸）。 */
    const SKETCH_EDITOR_ACTIONS = [
      'reloadList', 'openSketch', 'closeSketch', 'importText', 'newSketch',
      'selectScreen', 'selectElement', 'switchMode', 'enterPreviewScreen', 'runPreviewAction', 'trimLayers',
      'undo', 'redo',
      'moveNode', 'insertNode', 'insertPreset', 'removeNode', 'setFields', 'setSizing', 'renameNode',
      'setScreenFields', 'addScreen', 'removeScreen', 'setEntry', 'setMeta',
      'save', 'checkExternal', 'loadExternal', 'keepLocal', 'rebaseDigest', 'exportJson', 'copyTree', 'copyLocation', 'flash',
      'setLeftTab', 'setTopMenu',
      'requestSwitch', 'clearPendingSwitch', 'discardDraft',
    ]

    /** 空实现（降级宿主 / 探针只给半个 editor 时用）。 */
    function sketchNoop() {}

    /**
     * 世界层「视觉 → 布局」系数（R-50 / 提案 0045）：画布按可用宽度缩放（`zoom` / `transform`）时，
     * `getBoundingClientRect()` 拿到的是视觉尺寸，而写回 `style.left / width` 用的是布局尺寸，两者差一个系数。
     * 用 `rect.width / offsetWidth` 实测，浏览器把缩放算进哪一边都不影响结论；未缩放时恒为 1。
     */
    function sketchLayoutScaleOf(node, rect) {
      const visual = rect !== null && rect !== undefined && typeof rect.width === 'number' ? rect.width : 0
      const layout = node !== null && node !== undefined && typeof node.offsetWidth === 'number' ? node.offsetWidth : 0
      if (visual <= 0 || layout <= 0) return 1
      const scale = visual / layout
      return Number.isFinite(scale) && scale > 0 ? scale : 1
    }

    /**
     * 优先 useLayoutEffect：弹层锚定要在浏览器绘制前量宽 / 定位，否则会闪一下 (0,0)。
     * 宿主没给（探针的假 React / 旧宿主）就退 `useEffect`——两条路径的清理语义一致。
     */
    const sketchLayoutEffect = (() => {
      try {
        if (typeof React !== 'undefined' && React !== null && typeof React.useLayoutEffect === 'function') return React.useLayoutEffect
      } catch {
        /* 拿不到就退 useEffect（不 crash boot） */
      }
      return useEffect
    })()

    /**
     * 归一化编辑会话：字段缺失回落默认值，动作缺失补空实现。
     * 返回的是**浅拷贝**（不改 hook 返回的对象），且 document / issues 等引用保持不变（useMemo 依赖稳定）。
     */
    function sketchSafeEditor(editor) {
      const source = isSketchObject(editor) ? editor : {}
      const safe = {}
      for (const key of Object.keys(source)) safe[key] = source[key]
      for (const name of SKETCH_EDITOR_ACTIONS) {
        if (typeof safe[name] !== 'function') safe[name] = sketchNoop
      }
      safe.projectPath = asString(safe.projectPath)
      const rawList = isSketchObject(safe.list) ? safe.list : {}
      safe.list = {
        status: asString(rawList.status) || 'idle',
        sketches: Array.isArray(rawList.sketches) ? rawList.sketches : [],
        error: rawList.error === undefined ? null : rawList.error,
      }
      const rawItem = isSketchObject(safe.item) ? safe.item : {}
      safe.item = {
        status: asString(rawItem.status) || 'closed',
        id: asString(rawItem.id),
        digest: asString(rawItem.digest),
        updatedAt: asString(rawItem.updatedAt),
        invalid: isSketchObject(rawItem.invalid) ? rawItem.invalid : null,
        error: rawItem.error === undefined ? null : rawItem.error,
      }
      safe.document = isSketchObject(safe.document) ? safe.document : null
      safe.screenId = asString(safe.screenId)
      safe.selection = isSketchObject(safe.selection) ? safe.selection : null
      // 左栏页签（R-48）：未知值回落「画面」，保证降级时也有内容
      safe.leftTab = SKETCH_LEFT_TABS.some((tab) => tab.id === asString(safe.leftTab)) ? asString(safe.leftTab) : SKETCH_LEFT_TAB_SCREENS
      safe.activeLeftTab = safe.leftTab
      // 顶栏下拉（R-49）：未知值回落「都关着」
      safe.topMenu = SKETCH_TOP_MENUS.includes(asString(safe.topMenu)) ? asString(safe.topMenu) : ''
      // 切草稿 / 切项目前的二次确认（R-51）：只认 sketch / project 两种，其余按「没有」处理
      const rawPending = isSketchObject(safe.pendingSwitch) ? safe.pendingSwitch : null
      safe.pendingSwitch = rawPending !== null
        && (asString(rawPending.kind) === SKETCH_SWITCH_KIND_SKETCH || asString(rawPending.kind) === SKETCH_SWITCH_KIND_PROJECT)
        && asString(rawPending.id) !== ''
        ? { kind: asString(rawPending.kind), id: asString(rawPending.id) }
        : null
      safe.mode = safe.mode === SKETCH_MODE_PREVIEW ? SKETCH_MODE_PREVIEW : SKETCH_MODE_EDIT
      safe.layers = Array.isArray(safe.layers) ? safe.layers.map((id) => asString(id)).filter((id) => id !== '') : []
      const rawIssues = isSketchObject(safe.issues) ? safe.issues : {}
      // 数组保持引用不变（合并进 useMemo 依赖时不会被每次渲染打断）
      safe.issues = {
        errors: Array.isArray(rawIssues.errors) ? rawIssues.errors : [],
        warnings: Array.isArray(rawIssues.warnings) ? rawIssues.warnings : [],
        stats: isSketchObject(rawIssues.stats) ? rawIssues.stats : {},
      }
      const rawSave = isSketchObject(safe.saveState) ? safe.saveState : {}
      safe.saveState = {
        busy: rawSave.busy === true,
        error: rawSave.error === undefined ? null : rawSave.error,
        stale: isSketchObject(rawSave.stale) ? rawSave.stale : null,
      }
      safe.external = isSketchObject(safe.external) ? safe.external : null
      safe.notice = asString(safe.notice)
      safe.checking = safe.checking === true
      safe.canUndo = safe.canUndo === true
      safe.canRedo = safe.canRedo === true
      safe.dirty = safe.dirty === true
      safe.activeScreen = isSketchObject(safe.activeScreen) ? safe.activeScreen : null
      safe.activeScreenId = asString(safe.activeScreenId)
      safe.selected = isSketchObject(safe.selected) ? safe.selected : null
      return safe
    }

    /** 把 `"画面id/元素id"` 拆成两段（非法返回 null）。 */
    function sketchPathOf(path) {
      const text = asString(path)
      const at = text.indexOf('/')
      if (at <= 0 || at >= text.length - 1) return null
      return { screenId: text.slice(0, at), elId: text.slice(at + 1) }
    }

    /**
     * 画布实际要渲染的树：state 画面没有自己的 root，继承 target 的 root。
     * @returns {{ screen: object, tree: object | null, treeId: string, stateKey: string, applyTo: Set<string> | null } | null}
     */
    function sketchTreeOf(doc, screenId) {
      const screen = sketchScreenOf(doc, screenId)
      if (screen === null) return null
      if (screen.type === 'state') {
        const target = sketchScreenOf(doc, screen.target)
        const applyTo = Array.isArray(screen.applyTo) ? new Set(screen.applyTo.map((id) => asString(id))) : null
        if (target === null || !target.root) {
          return { screen, tree: null, treeId: asString(screen.target), stateKey: asString(screen.state), applyTo }
        }
        return { screen, tree: target.root, treeId: target.id, stateKey: asString(screen.state), applyTo }
      }
      if (!screen.root) return { screen, tree: null, treeId: screen.id, stateKey: '', applyTo: null }
      return { screen, tree: screen.root, treeId: screen.id, stateKey: '', applyTo: null }
    }

    /** 当前激活画面：编辑态 = editor.screenId；预览态 = 层栈顶。 */
    function sketchActiveScreenOf(editor) {
      const doc = editor.document
      if (doc === null) return null
      const layers = Array.isArray(editor.layers) ? editor.layers : []
      const id = editor.mode === SKETCH_MODE_PREVIEW
        ? (layers.length ? layers[layers.length - 1] : '')
        : asString(editor.screenId)
      return sketchScreenOf(doc, id)
    }

    /**
     * 当前选中元素（屏 + 元素）：优先用 hook 算好的 editor.selected，缺了就按 selection 自己找。
     * @returns {{ screen: object, el: object } | null}
     */
    function sketchSelectedOf(editor) {
      const selected = editor.selected
      if (isSketchObject(selected) && isSketchObject(selected.screen) && isSketchObject(selected.el)) return selected
      const selection = editor.selection
      if (selection === null || selection === undefined) return null
      const screen = sketchScreenOf(editor.document, asString(selection.screenId))
      if (screen === null || !screen.root) return null
      const el = findElementById(screen.root, asString(selection.elId))
      return el === null ? null : { screen, el }
    }

    /**
     * 把 issues 标到具体元素上：key = `画面id/元素id`，value = 'error' | 'warning'。
     * 路径口径与 validate() 的 where 同一份（elementIssuePaths）。
     */
    function sketchIssueMarksOf(doc, issues) {
      const marks = new Map()
      if (doc === null) return marks
      const paths = elementIssuePaths(doc)
      const put = (entry, kind) => {
        const where = asString(entry !== null && entry !== undefined ? entry.where : '')
        if (where === '') return
        for (const [key, prefix] of paths) {
          const hit = where === prefix || where.indexOf(prefix + '.') === 0 || where.indexOf(prefix + '[') === 0
          if (hit && marks.get(key) !== 'error') marks.set(key, kind)
        }
      }
      const errors = issues !== null && issues !== undefined && Array.isArray(issues.errors) ? issues.errors : []
      const warnings = issues !== null && issues !== undefined && Array.isArray(issues.warnings) ? issues.warnings : []
      for (const entry of errors) put(entry, 'error')
      for (const entry of warnings) put(entry, 'warning')
      return marks
    }

    /**
     * 选中元素自己的校验提示（检查器顶部一行）。
     * @returns {{ errors: object[], warnings: object[] }}
     */
    function sketchElementIssuesOf(doc, issues, screenId, elId) {
      const empty = { errors: [], warnings: [] }
      if (doc === null) return empty
      const prefix = elementIssuePaths(doc).get(asString(screenId) + '/' + asString(elId))
      if (prefix === undefined || prefix === null) return empty
      const pick = (list) => (Array.isArray(list) ? list : []).filter((entry) => {
        const where = asString(entry !== null && entry !== undefined ? entry.where : '')
        return where === prefix || where.indexOf(prefix + '.') === 0 || where.indexOf(prefix + '[') === 0
      })
      return { errors: pick(issues !== null && issues !== undefined ? issues.errors : []), warnings: pick(issues !== null && issues !== undefined ? issues.warnings : []) }
    }

    /** 尺寸档位吸附：宽度 / 父容器宽度的比例 → 档位（阈值来自 constants.SKETCH_SIZE_RATIO）。 */
    function sketchTierOf(width, parentWidth) {
      const parent = typeof parentWidth === 'number' && parentWidth > 0 ? parentWidth : 0
      const ratio = parent > 0 ? width / parent : 1
      for (const step of SKETCH_SIZE_RATIO) {
        if (ratio <= step.max) return step.size
      }
      return 'lg'
    }

    /** popover 的 anchor 元素在文档里是否存在（不存在时预览画一个 anchor 占位）。 */
    function sketchAnchorExists(doc, anchor) {
      const at = sketchPathOf(anchor)
      if (at === null) return false
      const screen = sketchScreenOf(doc, at.screenId)
      if (screen === null || !screen.root) return false
      return findElementById(screen.root, at.elId) !== null
    }

    // ---------------------------------------------------------------- role → 视觉

    /** 数据型元素的占位行（空 / 坏 data 都兜住）。 */
    function sketchRowsOf(el) {
      const data = isSketchObject(el !== null && el !== undefined ? el.data : null) ? el.data : {}
      try {
        const rows = sketchSampleRows(data)
        return Array.isArray(rows) ? rows.filter((row) => isSketchObject(row)) : []
      } catch {
        return []
      }
    }

    /** 列表：逐行（第一行标当前项）。 */
    function sketchListFace(el) {
      const rows = sketchRowsOf(el)
      return h('div', { className: 'vibe-sk-face-list' }, rows.map((row, index) => {
        const values = Object.values(row)
        return h('div', { key: 'row-' + String(index), className: 'vibe-sk-face-list-row', 'data-current': index === 0 ? 'true' : 'false' },
          h('span', null, asString(values[0])),
          values.length > 1 ? h('span', { className: 'vibe-sk-face-list-meta' }, values.slice(1).map((value) => asString(value)).join(' · ')) : null,
        )
      }))
    }

    /** 表格：列名 + 1~3 行示例（状态 / 来源列画成小徽标）。 */
    function sketchTableFace(el) {
      const rows = sketchRowsOf(el)
      const fields = sketchDataFields(el)
      const head = h('thead', { key: 'head' }, h('tr', null, fields.map((field) => h('th', { key: 'th-' + field }, field))))
      const body = h('tbody', { key: 'body' }, rows.map((row, index) => h('tr', { key: 'tr-' + String(index) },
        fields.map((field) => h('td', { key: 'td-' + field },
          field === '状态' || field === '来源'
            ? h('span', { className: 'vibe-sk-face-cell-badge' }, asString(row[field]))
            : asString(row[field]),
        )),
      )))
      return h('table', { className: 'vibe-sk-face-table' }, [head, body])
    }

    /** 键值对：两列。 */
    function sketchKvFace(el) {
      const rows = sketchRowsOf(el)
      const fields = sketchDataFields(el)
      return h('div', { className: 'vibe-sk-face-kv' }, rows.map((row, index) => h('div', { key: 'kv-' + String(index), className: 'vibe-sk-face-kv-row' },
        h('span', { className: 'vibe-sk-face-kv-key' }, asString(row[fields[0]])),
        h('span', null, asString(row[fields[1]])),
      )))
    }

    /** 树：缩进 + 枝线（真实层级来自 sample 顺序，不反解析路径）。 */
    function sketchTreeFace(el) {
      const rows = sketchRowsOf(el)
      const fields = sketchDataFields(el)
      return h('div', { className: 'vibe-sk-face-tree' }, rows.map((row, index) => h('div', { key: 'tree-' + String(index) },
        (index === rows.length - 1 ? '└─ ' : '├─ ') + asString(row[fields[0]]),
      )))
    }

    /** 图表：四根柱子（纯占位，不读任何数据值）。 */
    function sketchChartFace() {
      const heights = [40, 68, 52, 84]
      return h('div', { className: 'vibe-sk-face-chart' }, heights.map((height, index) => h('i', {
        key: 'bar-' + String(index),
        style: { height: String(height) + '%' },
      })))
    }

    // ==== src/client/capabilities/sketches/view/sketch-canvas-faces.js ====
    /**
     * dsh-vibe-studio — client View：示意图画布 · FACES 段
     *
     * 元素内容脸（列表 / 表格 / KV / 树 / 图表 / 状态卡 / 插槽）与元素 vnode。
     * 结构迁移批次 3 起从 `sketch-canvas.js` 纯搬运而来（行为零变化）；段间调用靠同一 factory 作用域
     * （函数声明整体提升），段内不持有跨段状态。
     */

    /** 视觉脸（face）→ 内容 vnode（容器不渲染自己的内容，只排 children）。 */
    function sketchElementContent(el) {
      const label = el.label === undefined || el.label === null ? '' : String(el.label)
      switch (asString(sketchFaceOf(el) || '')) {
        case 'heading': return h('div', { className: 'vibe-sk-face-heading' }, label)
        case 'text': return h('div', { className: 'vibe-sk-face-text' }, label)
        case 'caption': return h('span', { className: 'vibe-sk-face-caption' }, label)
        case 'code': return h('code', { className: 'vibe-sk-face-code' }, label === '' ? '…' : label)
        case 'link': return h('span', { className: 'vibe-sk-face-link' }, label)
        case 'badge': return h('span', { className: 'vibe-sk-face-badge' }, label)
        case 'icon': return h('span', { className: 'vibe-sk-face-icon' }, label === '' ? '◇' : label)
        case 'avatar': return h('span', { className: 'vibe-sk-face-avatar' }, (label === '' ? 'A' : label).slice(0, 1))
        case 'image': return h('div', { className: 'vibe-sk-face-image' }, label === '' ? '图片' : label)
        case 'button': return h('span', { className: 'vibe-sk-face-btn' }, label === '' ? '按钮' : label)
        case 'icon-button': return h('span', { className: 'vibe-sk-face-btn vibe-sk-face-btn--icon' }, label === '' ? '×' : label)
        case 'dropdown': return h('span', { className: 'vibe-sk-face-btn' }, label === '' ? '下拉' : label)
        case 'divider': return h('div', { className: 'vibe-sk-face-hr' })
        case 'input': return h('div', { className: 'vibe-sk-face-input' }, label)
        case 'textarea': return h('div', { className: 'vibe-sk-face-input vibe-sk-face-input--area' }, label)
        case 'search': return h('div', { className: 'vibe-sk-face-input vibe-sk-face-input--search' }, label)
        case 'select': return h('div', { className: 'vibe-sk-face-input vibe-sk-face-input--select' }, label)
        case 'checkbox': return h('span', { className: 'vibe-sk-face-check' }, h('i', null), h('span', null, label))
        case 'radio': return h('span', { className: 'vibe-sk-face-radio' }, h('i', null), h('span', null, label))
        case 'switch': return h('span', { className: 'vibe-sk-face-switch' }, h('i', null), h('span', null, label))
        case 'slider': return h('div', { className: 'vibe-sk-face-slider' }, h('i', null))
        case 'progress': return h('div', { className: 'vibe-sk-face-progress' }, h('i', null))
        case 'skeleton': return h('div', { className: 'vibe-sk-face-skeleton' }, h('i', null), h('i', null), h('i', null))
        case 'alert': return h('div', { className: 'vibe-sk-face-alert' }, label === '' ? el.hint || '' : label)
        case 'toast': return h('div', { className: 'vibe-sk-face-toast' }, label)
        case 'tooltip': return h('div', { className: 'vibe-sk-face-toast' }, label)
        case 'empty-state': return h('div', { className: 'vibe-sk-face-empty' },
          h('strong', null, label === '' ? '还没有内容' : label),
          h('span', null, asString(el.hint)),
        )
        case 'list': return sketchListFace(el)
        case 'table': return sketchTableFace(el)
        case 'kv': return sketchKvFace(el)
        case 'tree': return sketchTreeFace(el)
        case 'chart': return sketchChartFace()
        case 'placeholder': return h('div', { className: 'vibe-sk-face-placeholder' }, label === '' ? '占位' : label)
        case 'spacer': return h('div', { className: 'vibe-sk-face-spacer' })
        default: return null
      }
    }

    /** 元素声明了 states.<state> 且落在 applyTo 里 → 画「状态卡」代替正常内容（与原型一致）。 */
    function sketchStateCard(stateKey, state, el) {
      const label = state !== null && state !== undefined && typeof state === 'object' ? asString(state.label) : ''
      const hint = state !== null && state !== undefined && typeof state === 'object' ? asString(state.hint) : ''
      return h('div', { className: 'vibe-sk-state-card' },
        h('span', { className: 'vibe-sk-state-tag' }, SKETCH_STATE_LABELS[stateKey] || stateKey),
        h('div', { className: 'vibe-sk-state-label' }, label === '' ? asString(el.label) : label),
        hint === '' ? null : h('div', { className: 'vibe-sk-state-hint' }, hint),
      )
    }

    // ---------------------------------------------------------------- 元素 / 画面 vnode

    /**
     * 画面插槽（type=screen）：把目标画面的 root **只读内嵌**进来。
     * A1（提案 0040）：最多两层、内嵌内容不可交互；未选 / 悬空 / 浮层画面 / 成环 / 超深都画占位卡，绝不递归爆栈。
     * 状态走 `data-vibe-sk-slot-state`（ok / missing / dangling / unsupported / cycle / deep），探针据此断言。
     */
    function sketchSlotVNode(ctx, el, variantId, depth) {
      const slotDepth = typeof ctx.slotDepth === 'number' ? ctx.slotDepth : 0
      const chain = Array.isArray(ctx.slotChain) ? ctx.slotChain : []
      const overrides = isSketchObject(ctx.slotOverrides) ? ctx.slotOverrides : {}
      const resolved = sketchSlotStateOf(ctx.doc, el, { overrides, slotDepth, chain })
      const label = sketchSlotLabelOf(ctx.doc, el, resolved.overrideId)
      const classes = ['vibe-sk-slot', 'vibe-sk-slot--' + variantId]
      if (resolved.state !== 'ok') classes.push('vibe-sk-slot--' + resolved.state)
      const head = h('div', { key: 'head', className: 'vibe-sk-slot-head' },
        h('span', { key: 'kind', className: 'vibe-sk-slot-kind' }, '▷ ' + (resolved.screen !== null ? sketchScreenTitleOf(ctx.doc, resolved.wanted) : '画面插槽')),
        h('span', { key: 'sub', className: 'vibe-sk-slot-sub' }, label),
      )
      const body = []
      if (resolved.state !== 'ok') {
        body.push(h('div', { key: 'note', className: 'vibe-sk-slot-note', 'data-vibe-sk-slot-note': resolved.state }, resolved.note))
      } else {
        body.push(h('div', { key: 'nested', className: 'vibe-sk-slot-body', 'data-vibe-sk-nested': '1' },
          sketchElementVNode({
            mode: ctx.mode,
            doc: ctx.doc,
            treeId: String(ctx.treeId) + '⊃' + resolved.wanted,
            stateKey: '',
            applyTo: null,
            marks: ctx.marks,
            selectedPath: '',
            resizePath: '',
            resizeWidth: 0,
            nested: true,
            slotDepth: slotDepth + 1,
            slotChain: chain.concat([resolved.wanted]),
            slotOverrides: overrides,
          }, resolved.screen.root, 0),
        ))
      }
      return h('div', {
        key: 'slot',
        className: classes.join(' '),
        'data-vibe-sk-slot': resolved.wanted,
        'data-vibe-sk-slot-state': resolved.state,
        'data-vibe-sk-slot-label': label,
      }, [head].concat(body))
    }

    /**
     * 单个元素 wrapper：`data-vibe-sk-path` 是拖拽 / 选中 / 弹层锚定的唯一坐标（语义路径，不是像素坐标）。
     * @param {object} ctx 渲染上下文（见 SketchCanvas 里组装）
     */
    function sketchElementVNode(ctx, el, depth, parentType) {
      if (!isSketchObject(el)) return null
      const nested = ctx.nested === true
      const path = String(ctx.treeId) + '/' + asString(el.id)
      const selected = nested !== true && ctx.mode === SKETCH_MODE_EDIT && ctx.selectedPath === path
      const type = asString(el.type)
      const primitive = sketchPrimitiveOf(type)
      const variantId = sketchVariantIdOf(el)
      const variant = sketchVariantOf(el)
      const classes = ['vibe-sk-el', 'vibe-sk-el--' + (type || 'unknown')]
      if (el.emphasis === 'primary' || el.emphasis === 'muted') classes.push('vibe-sk-el--em-' + el.emphasis)
      if (el.selected === true) classes.push('vibe-sk-el--selected')
      if (primitive !== null && primitive.canContain === true) classes.push('vibe-sk-el--container')
      if (nested) classes.push('vibe-sk-el--nested')
      const props = {
        key: path,
        className: classes.join(' '),
        'data-selected': selected ? 'true' : 'false',
        'data-vibe-sk-type': type,
        'data-vibe-sk-variant': variantId,
        'data-vibe-sk-role': asString(el.role),
        'data-vibe-sk-type-label': primitive === null
          ? '未知原语'
          : primitive.name + (variant !== null ? ' · ' + variant.name : ''),
      }
      // 内嵌子树的元素不可选中 / 不可拖拽 / 不可点（A1）：不给 data-vibe-sk-path，交互查询自然跳过它们。
      if (!nested) props['data-vibe-sk-path'] = path
      if (nested) props['data-vibe-sk-nested'] = '1'
      if (primitive !== null && primitive.canContain === true) props['data-vibe-sk-container'] = 'true'
      // 识别辅助：编辑态每个元素带「类型 / 变体 · 语义标签」，CSS 只在 hover / 选中时显示（画布不常驻标签）。
      if (!nested && ctx.mode === SKETCH_MODE_EDIT && depth > 0) {
        props['data-vibe-sk-badge'] = (variantId === '' ? type : type + '/' + variantId) + (el.role ? ' · ' + sketchTagNameOf(el.role) : '')
      }
      const mark = ctx.marks !== undefined && ctx.marks !== null ? ctx.marks.get(path) : undefined
      if (mark === 'error' || mark === 'warning') props['data-vibe-sk-el-issue'] = mark
      const actions = Array.isArray(el.actions) ? el.actions.filter((entry) => isSketchObject(entry)) : []
      if (!nested && ctx.mode === SKETCH_MODE_PREVIEW) {
        // 预览：带 click / submit 动作的元素自己接管点击（不用等冒泡到画布根，探针也更好点）
        const trigger = actions.find((entry) => entry.trigger === 'click' || entry.trigger === 'submit')
        if (trigger !== undefined && typeof ctx.onPreviewAction === 'function') {
          props['data-vibe-sk-action'] = asString(trigger.trigger)
          props.onClick = (event) => {
            if (event !== null && event !== undefined && typeof event.stopPropagation === 'function') event.stopPropagation()
            ctx.onPreviewAction(trigger, String(ctx.treeId))
          }
        }
      } else if (!nested && typeof ctx.onSelect === 'function') {
        // 编辑：点选（pointerdown 里也选一次；click 作为无障碍 / 探针的等价路径，幂等）
        props.onClick = (event) => {
          if (event !== null && event !== undefined && typeof event.stopPropagation === 'function') event.stopPropagation()
          ctx.onSelect(path)
        }
      }
      if (depth > 0) {
        const style = sketchSelfSizeStyle(el, parentType)
        if (ctx.resizePath === path && typeof ctx.resizeWidth === 'number' && ctx.resizeWidth > 0) {
          style.width = String(Math.round(ctx.resizeWidth)) + 'px'
          style.flex = '0 0 auto'
        }
        props.style = style
      }
      const children = []
      const face = asString(sketchFaceOf(el) || '')
      const isSlot = face === 'screen-outlet' || face === 'screen-tabs' || face === 'screen-card'
      const stateValue = ctx.stateKey !== '' && isSketchObject(el.states) ? el.states[ctx.stateKey] : undefined
      const inApplyTo = ctx.applyTo === null || ctx.applyTo === undefined || ctx.applyTo.has(asString(el.id))
      if (ctx.stateKey !== '' && ctx.stateKey !== 'default' && stateValue !== undefined && inApplyTo) {
        children.push(h(Fragment, { key: 'state' }, sketchStateCard(ctx.stateKey, stateValue, el)))
      } else if (isSlot) {
        children.push(sketchSlotVNode(ctx, el, asString(sketchVariantIdOf(el)) || 'outlet', depth))
      } else {
        const content = sketchElementContent(el)
        if (content !== null && content !== undefined) children.push(h(Fragment, { key: 'content' }, content))
      }
      if (Array.isArray(el.children) && el.children.length > 0) {
        children.push(h('div', { key: 'kids', className: 'vibe-sk-kids', style: sketchStackStyle(el) },
          el.children.map((child) => sketchElementVNode(ctx, child, depth + 1, type)),
        ))
      }
      if (!nested && selected && depth > 0 && typeof ctx.onHandlePointerDown === 'function') {
        children.push(h('div', {
          key: 'handle',
          className: 'vibe-sk-handle',
          'data-vibe-sk-handle': '',
          title: '拖动改宽度，松手吸附到尺寸档位（xs / sm / md / lg，只落意图）',
          onPointerDown: (event) => ctx.onHandlePointerDown(event, path),
        }))
      }
      return h('div', props, children)
    }

    // ==== src/client/capabilities/sketches/view/sketch-canvas-screens.js ====
    /**
     * dsh-vibe-studio — client View：示意图画布 · SCREENS 段
     *
     * 窗栏 / 画面外壳（六型）/ 弹层 / popover 与整屏 vnode。
     * 结构迁移批次 3 起从 `sketch-canvas.js` 纯搬运而来（行为零变化）；段间调用靠同一 factory 作用域
     * （函数声明整体提升），段内不持有跨段状态。
     */

    /** 窗栏（window / panel / state 共用）：三个点 + 名字。 */
    function sketchWinBar(text) {
      return h('div', { className: 'vibe-sk-winbar' },
        h('span', { className: 'vibe-sk-dots' }, h('i', null), h('i', null), h('i', null)),
        h('span', { className: 'vibe-sk-winbar-name' }, text),
      )
    }

    /**
     * 六型画面外壳：window（窗栏三点）/ page（page 条）/ panel（panel 条，宽 340）/
     * modal（居中卡片，档位宽）/ popover（交给 SketchPopoverBox 绝对定位）/ state（继承树 + 丝带）。
     */
    function sketchScreenShellVNode(ctx, screen) {
      if (!isSketchObject(screen)) return null
      const type = asString(screen.type)
      const treeInfo = sketchTreeOf(ctx.doc, screen.id)
      const props = {
        key: 'screen-' + asString(screen.id),
        className: 'vibe-sk-screen vibe-sk-screen--' + type,
        'data-vibe-sk-screen-slot': asString(screen.id),
      }
      const width = sketchScreenWidth(screen)
      if (typeof width === 'number' && width > 0) props.style = { width: 'min(' + String(width) + 'px, 100%)' }
      const inner = []
      if (type === 'window') {
        inner.push(sketchWinBar('window · ' + (asString(screen.title) || asString(screen.id))))
      } else if (type === 'page') {
        inner.push(h('div', { key: 'bar', className: 'vibe-sk-pagebar' }, 'page · ' + (asString(screen.title) || asString(screen.id))))
      } else if (type === 'panel') {
        inner.push(sketchWinBar('panel · ' + (asString(screen.title) || asString(screen.id))))
      } else if (type === 'state') {
        const target = sketchScreenOf(ctx.doc, screen.target)
        inner.push(sketchWinBar('state · ' + (target !== null ? (asString(target.title) || asString(target.id)) : asString(screen.target))))
      }
      const body = []
      if (treeInfo !== null && treeInfo.tree !== null) {
        if (type === 'state') {
          body.push(h('div', { key: 'inherit', className: 'vibe-sk-state-note' },
            '继承 ' + String(treeInfo.treeId) + ' 的元素树（这里改的是它的结构 / 字段；applyTo 决定哪些元素显示状态变体）。'))
        }
        body.push(h(Fragment, { key: 'tree' }, sketchElementVNode({
          mode: ctx.mode,
          doc: ctx.doc,
          treeId: treeInfo.treeId,
          stateKey: treeInfo.stateKey,
          applyTo: treeInfo.applyTo,
          marks: ctx.marks,
          selectedPath: ctx.selectedPath,
          resizePath: ctx.resizePath,
          resizeWidth: ctx.resizeWidth,
          onHandlePointerDown: ctx.onHandlePointerDown,
          onSelect: ctx.onSelect,
          onPreviewAction: ctx.onPreviewAction,
          // 插槽上下文：屏幕根 = 第 0 层；预览里点 switch 用 slotOverrides 覆盖显示的画面
          slotDepth: 0,
          // 链从「当前画面」开始：插槽显示自己所在的这一屏 → 第一层就判成环
          slotChain: [asString(screen.id)],
          slotOverrides: ctx.slotOverrides,
        }, treeInfo.tree, 0)))
      } else if (type === 'state') {
        body.push(h('div', { key: 'no-target', className: 'vibe-sk-face-empty' },
          h('strong', null, '这个状态变体还没有可继承的画面'),
          h('span', null, '在右栏给它选一个 target（被变体的画面）。')))
      } else {
        body.push(h('div', { key: 'no-root', className: 'vibe-sk-face-empty' },
          h('strong', null, '这屏没有元素树'),
          h('span', null, 'root 缺失或不是对象：导出 JSON 修一下，或删掉这屏重建。')))
      }
      inner.push(h('div', { key: 'body', className: 'vibe-sk-screen-body' }, body))
      if (type === 'state') {
        const stateLabel = SKETCH_STATE_LABELS[asString(screen.state)] || asString(screen.state)
        inner.push(h('div', { key: 'ribbon', className: 'vibe-sk-state-ribbon' },
          'state 变体 · ' + stateLabel + ' · ' + asString(screen.id)))
      }
      return h('div', props, inner)
    }

    /** popover 画面：渲染成绝对定位盒子，位置由 anchor 元素实测矩形 + placement 算（只有 ref/effect 碰 DOM）。 */
    function SketchPopoverBox(props) {
      const boxRef = useRef(null)
      const ctx = props.ctx
      const screen = props.screen
      const anchor = asString(screen.anchor)
      const placement = asString(screen.placement) || 'bottom-start'
      const signature = ctx.doc

      sketchLayoutEffect(() => {
        const node = boxRef.current
        if (typeof document === 'undefined' || node === null || node === undefined) return undefined
        if (typeof node.getBoundingClientRect !== 'function') return undefined
        const world = ctx.worldRef !== null && ctx.worldRef !== undefined ? ctx.worldRef.current : null
        if (world === null || world === undefined || typeof world.getBoundingClientRect !== 'function') return undefined
        const worldRect = world.getBoundingClientRect()
        let anchorRect = null
        if (anchor !== '' && typeof world.querySelector === 'function') {
          const found = world.querySelector('[data-vibe-sk-path="' + anchor + '"]')
          if (found !== null && found !== undefined && typeof found.getBoundingClientRect === 'function') {
            anchorRect = found.getBoundingClientRect()
          }
        }
        // 画布缩放（R-50）：实测矩形是视觉尺寸，写回样式要换成布局尺寸（未缩放时系数 = 1）
        const layoutScale = sketchLayoutScaleOf(world, worldRect)
        const width = typeof node.offsetWidth === 'number' && node.offsetWidth > 0 ? node.offsetWidth : 220
        const height = typeof node.offsetHeight === 'number' && node.offsetHeight > 0 ? node.offsetHeight : 0
        const anchorLeft = anchorRect === null ? 0 : (anchorRect.left - worldRect.left) / layoutScale
        const anchorRight = anchorRect === null ? 0 : (anchorRect.right - worldRect.left) / layoutScale
        const anchorTop = anchorRect === null ? 0 : (anchorRect.top - worldRect.top) / layoutScale
        const anchorBottom = anchorRect === null ? 0 : (anchorRect.bottom - worldRect.top) / layoutScale
        let left = 24
        let top = 24
        if (anchorRect !== null) {
          left = anchorLeft
          top = anchorBottom + 6
          if (placement.slice(-4) === '-end') left = anchorRight - width
          if (placement.indexOf('top') === 0) top = anchorTop - height - 6
          if (placement.indexOf('right') === 0) {
            left = anchorRight + 6
            top = anchorTop
          }
          if (placement.indexOf('left') === 0) {
            left = anchorLeft - width - 6
            top = anchorTop
          }
        }
        const worldWidth = typeof worldRect.width === 'number' && worldRect.width > 0
          ? worldRect.width / layoutScale
          : width + 16
        left = Math.min(Math.max(8, left), Math.max(8, worldWidth - width - 8))
        top = Math.max(8, top)
        node.style.left = String(Math.round(left)) + 'px'
        node.style.top = String(Math.round(top)) + 'px'
        return undefined
      }, [signature, anchor, placement, ctx.worldRef])

      return h('div', {
        className: 'vibe-sk-popover-box',
        'data-vibe-sk-popover': asString(screen.id),
        ref: boxRef,
        style: { position: 'absolute', left: '0px', top: '0px' },
      }, sketchScreenShellVNode(ctx, screen))
    }

    /** 画面 vnode 分派：popover 走绝对定位盒子，其余直接是外壳。 */
    function sketchScreenVNode(ctx, screen) {
      if (!isSketchObject(screen)) return null
      if (screen.type === 'popover') {
        return h(SketchPopoverBox, { key: 'popover-' + asString(screen.id), ctx, screen })
      }
      return sketchScreenShellVNode(ctx, screen)
    }

    /** 预览层：半透明遮罩 + 一层画面（modal / panel 居中或右侧，popover 按锚点定位）。 */
    function sketchOverlayVNode(ctx, screen, topmost) {
      const backdropProps = {
        key: 'backdrop',
        className: 'vibe-sk-backdrop',
        'data-vibe-sk-backdrop': '',
      }
      if (topmost && typeof ctx.onBackdrop === 'function') backdropProps.onClick = ctx.onBackdrop
      return h('div', {
        key: 'overlay-' + asString(screen.id),
        className: 'vibe-sk-overlay vibe-sk-overlay--' + asString(screen.type),
        'data-vibe-sk-overlay': asString(screen.id),
      },
        h('div', backdropProps),
        sketchScreenVNode(ctx, screen),
      )
    }

    // ==== src/client/capabilities/sketches/view/sketch-canvas-drag.js ====
    /**
     * dsh-vibe-studio — client View：示意图画布 · DRAG 段
     *
     * 拖拽与放置：落点计算 / 指针移动 / 松手提交。
     * 结构迁移批次 3 起从 `sketch-canvas.js` 纯搬运而来（行为零变化）；段间调用靠同一 factory 作用域
     * （函数声明整体提升），段内不持有跨段状态。
     */

    /** 拖拽标签（元素用 label / id；调色板用 role）。 */
    function sketchDragLabelOf(doc, screenId, elId) {
      const treeInfo = sketchTreeOf(doc, screenId)
      if (treeInfo === null || treeInfo.tree === null) return asString(elId)
      const el = findElementById(treeInfo.tree, asString(elId))
      if (el === null) return asString(elId)
      const label = asString(el.label)
      return (label === '' ? asString(el.id) : label) + ' · ' + sketchTypeLabelOf(el)
    }

    /** 父容器里直接子元素的 wrapper 节点（`.vibe-sk-kids` 是唯一的子元素容器）。 */
    function sketchKidsNodeOf(hostNode) {
      if (hostNode === null || hostNode === undefined) return null
      const children = hostNode.children
      if (children === null || children === undefined || typeof children.length !== 'number') return null
      for (let index = 0; index < children.length; index += 1) {
        const node = children[index]
        if (node !== null && node !== undefined && node.classList !== undefined && typeof node.classList.contains === 'function' && node.classList.contains('vibe-sk-kids')) return node
      }
      return null
    }

    /** 容器里的元素 wrapper 列表（只认 `.vibe-sk-el`）。 */
    function sketchElementNodesOf(kidsNode) {
      const out = []
      if (kidsNode === null || kidsNode === undefined) return out
      const children = kidsNode.children
      if (children === null || children === undefined || typeof children.length !== 'number') return out
      for (let index = 0; index < children.length; index += 1) {
        const node = children[index]
        if (node !== null && node !== undefined && node.classList !== undefined && typeof node.classList.contains === 'function' && node.classList.contains('vibe-sk-el')) out.push(node)
      }
      return out
    }

    /**
     * 落点计算（拖拽核心）：命中最近的容器祖先 → 目标容器 + 插入下标 + 插入线矩形。
     * 规则：叶子元素 → 落到它的父容器；role 不能装 children（sketchCanContain）→ 继续上溯；
     * 不允许落到自己 / 自己的子树；都上溯不到 → 画面 root。
     * @returns {{ screenId: string, hostElId: string, hostEl: object, hostNode: object, index: number, line: object | null } | null}
     */
    function sketchDropOf(canvas, world, clientX, clientY, input) {
      if (typeof document === 'undefined' || canvas === null || canvas === undefined) return null
      const doc = input.doc
      const tree = input.tree
      if (!isSketchObject(doc) || !isSketchObject(tree)) return null
      const screenId = asString(input.screenId)
      const draggedPath = asString(input.draggedPath)
      const point = typeof document.elementFromPoint === 'function' ? document.elementFromPoint(clientX, clientY) : null
      if (point === null || point === undefined || typeof point.closest !== 'function') return null
      if (typeof canvas.contains === 'function' && canvas.contains(point) !== true) return null
      // 先收集「指针下元素 → 画面 root」的 ancestor 链：路径是 `画面id/元素id` 的平铺语义 id，
      // 不能靠字符串前缀判断父子，只能用这条 DOM 链（与渲染结构一一对应）。
      const chain = []
      let cursor = point.closest('[data-vibe-sk-path]')
      while (cursor !== null && cursor !== undefined) {
        chain.push(cursor)
        cursor = cursor.parentElement !== null && cursor.parentElement !== undefined && typeof cursor.parentElement.closest === 'function'
          ? cursor.parentElement.closest('[data-vibe-sk-path]')
          : null
      }
      const pathOfNode = (node) => (node !== null && node !== undefined && typeof node.getAttribute === 'function'
        ? asString(node.getAttribute('data-vibe-sk-path'))
        : '')
      let hostEl = null
      let hostNode = null
      for (let index = 0; index < chain.length; index += 1) {
        const candidate = chain[index]
        const path = pathOfNode(candidate)
        const at = sketchPathOf(path)
        if (at === null || at.screenId !== screenId) continue
        // 不允许落到自己或自己的子树：链上出现被拖元素 = 这个候选在它的子树里
        const inDragged = draggedPath !== '' && chain.slice(index).some((node) => pathOfNode(node) === draggedPath)
        if (inDragged) continue
        const el = findElementById(tree, at.elId)
        if (el === null || !sketchCanContain(el.type)) continue
        hostEl = el
        hostNode = candidate
        break
      }
      if (hostEl === null || hostNode === null || hostNode === undefined) {
        // 没命中有容器：落到画面 root（"不允许落到 root 之外"）
        hostEl = tree
        hostNode = world !== null && world !== undefined && typeof world.querySelector === 'function'
          ? world.querySelector('[data-vibe-sk-path="' + screenId + '/' + asString(tree.id) + '"]')
          : null
        if (hostNode === null || hostNode === undefined) return null
      }
      const kidsNode = sketchKidsNodeOf(hostNode)
      const childNodes = sketchElementNodesOf(kidsNode)
      const flow = asString(hostEl.type) === 'hstack' ? 'row' : 'column'
      let index = childNodes.length
      for (let cursor = 0; cursor < childNodes.length; cursor += 1) {
        const rect = childNodes[cursor].getBoundingClientRect()
        const middle = flow === 'row' ? rect.left + rect.width / 2 : rect.top + rect.height / 2
        const value = flow === 'row' ? clientX : clientY
        if (value < middle) {
          index = cursor
          break
        }
      }
      const worldRect = world !== null && world !== undefined && typeof world.getBoundingClientRect === 'function'
        ? world.getBoundingClientRect()
        : { left: 0, top: 0 }
      // 画布缩放（R-50）：下面的坐标都来自实测矩形（视觉），写进世界层要换成布局尺寸
      const layoutScale = sketchLayoutScaleOf(world, worldRect)
      let line = null
      const refNode = childNodes.length > 0 ? (childNodes[index] === undefined ? childNodes[childNodes.length - 1] : childNodes[index]) : null
      if (refNode !== null && refNode !== undefined && typeof refNode.getBoundingClientRect === 'function') {
        const rect = refNode.getBoundingClientRect()
        if (flow === 'row') {
          line = {
            left: (index < childNodes.length ? rect.left : rect.right) - worldRect.left - 1,
            top: rect.top - worldRect.top,
            width: 3,
            height: Math.max(8, rect.height),
          }
        } else {
          line = {
            left: rect.left - worldRect.left,
            top: (index < childNodes.length ? rect.top : rect.bottom) - worldRect.top - 1,
            width: Math.max(20, rect.width),
            height: 3,
          }
        }
      } else if (typeof hostNode.getBoundingClientRect === 'function') {
        const rect = hostNode.getBoundingClientRect()
        line = flow === 'row'
          ? { left: rect.left - worldRect.left, top: rect.top - worldRect.top, width: 3, height: Math.max(20, rect.height) }
          : { left: rect.left - worldRect.left, top: rect.top - worldRect.top, width: Math.max(20, rect.width), height: 3 }
      }
      if (line !== null && line !== undefined && layoutScale !== 1) {
        line = {
          left: line.left / layoutScale,
          top: line.top / layoutScale,
          width: line.width / layoutScale,
          height: line.height / layoutScale,
        }
      }
      return {
        screenId,
        hostElId: asString(hostEl.id) === asString(tree.id) ? '' : asString(hostEl.id),
        hostEl,
        hostNode,
        index,
        line,
      }
    }

    /** 拖动 / 缩放手势的 pointermove（window 级；拖到画布外也能跟手）。 */
    function sketchPointerMove(ctx, dragRef, event, ui) {
      const session = dragRef.current
      if (session === null || session === undefined || session.done === true) return
      const clientX = typeof event.clientX === 'number' ? event.clientX : 0
      const clientY = typeof event.clientY === 'number' ? event.clientY : 0
      const editor = ctx.editor
      if (session.kind === 'resize') {
        const maxWidth = Math.max(60, typeof session.parentW === 'number' && session.parentW > 0 ? session.parentW : session.startW)
        const width = Math.min(Math.max(40, session.startW + (clientX - session.x)), maxWidth)
        session.width = width
        if (Math.abs(width - session.startW) >= 1) session.moved = true
        // 画布缩放（R-50）：宽度是视觉值，写回 DOM / 渲染层要换成布局值；吸附仍按视觉比例算
        const layoutScale = typeof session.layoutScale === 'number' && session.layoutScale > 0 ? session.layoutScale : 1
        const layoutWidth = width / layoutScale
        const node = session.node
        if (node !== null && node !== undefined && node.style !== undefined) {
          node.style.width = String(Math.round(layoutWidth)) + 'px'
          node.style.flex = '0 0 auto'
        }
        ui.setResizeState({ path: asString(session.screenId) + '/' + asString(session.elId), width: layoutWidth })
        ui.setDragHint({ x: clientX + 14, y: clientY + 16, text: '宽度 ' + String(Math.round(layoutWidth)) + 'px → 松手吸附到档位（' + sketchTierOf(width, session.parentW) + '）' })
        if (typeof event.preventDefault === 'function') event.preventDefault()
        return
      }
      const distance = Math.abs(clientX - session.x) + Math.abs(clientY - session.y)
      if (session.moved !== true) {
        if (distance < SKETCH_DRAG_THRESHOLD) return
        session.moved = true
        ui.setDragging(true)
      }
      // 拖动路径上必须 preventDefault：否则浏览器会把拖动当文字选择（用户明确要求）
      if (typeof event.preventDefault === 'function') event.preventDefault()
      const canvas = ctx.canvasRef !== null && ctx.canvasRef !== undefined ? ctx.canvasRef.current : null
      const world = ctx.worldRef !== null && ctx.worldRef !== undefined ? ctx.worldRef.current : null
      const screenId = session.kind === 'palette' ? asString(editor.screenId) : asString(session.screenId)
      const treeInfo = sketchTreeOf(editor.document, screenId)
      ui.setGhost({
        x: clientX + 12,
        y: clientY + 10,
        text: session.kind === 'palette'
          ? '＋ ' + (asString(session.name) || asString(session.type))
          : '↕ ' + sketchDragLabelOf(editor.document, session.screenId, session.elId),
      })
      const drop = treeInfo !== null && treeInfo.tree !== null && canvas !== null
        ? sketchDropOf(canvas, world, clientX, clientY, {
          doc: editor.document,
          screenId: treeInfo.treeId,
          tree: treeInfo.tree,
          draggedPath: session.kind === 'move' ? asString(session.screenId) + '/' + asString(session.elId) : '',
        })
        : null
      session.drop = drop
      ui.setDropRect(drop !== null && drop.line !== null && drop.line !== undefined ? drop.line : null)
      ui.setDragHint({
        x: clientX + 14,
        y: clientY + 16,
        text: drop === null
          ? '拖到画面里的容器上再松手'
          : '松手放到 ' + (drop.hostElId === '' ? '画面根' : drop.hostElId) + ' 第 ' + String(drop.index + 1) + ' 位',
      })
    }

    /** 手势结束：commit 意图（moveNode / insertNode / setSize），并清掉拖动视觉。 */
    function sketchPointerUp(ctx, dragRef, ui) {
      const session = dragRef.current
      ui.setGhost(null)
      ui.setDropRect(null)
      ui.setDragHint(null)
      ui.setDragging(false)
      if (session === null || session === undefined || session.done === true) return
      const editor = ctx.editor
      if (session.kind === 'resize') {
        dragRef.current = null
        if (session.node !== null && session.node !== undefined && session.node.style !== undefined) {
          session.node.style.width = ''
          session.node.style.flex = ''
        }
        ui.setResizeState(null)
        // 只是点了一下手柄（没真的拖动）就不落一次「没变化」的撤销点
        if (session.moved !== true) return
        const tier = sketchTierOf(session.width, session.parentW)
        const treeInfo = sketchTreeOf(editor.document, asString(session.screenId))
        const target = treeInfo !== null && treeInfo.tree !== null ? findElementById(treeInfo.tree, asString(session.elId)) : null
        const currentSizing = target !== null ? sketchSizingOf(target) : ''
        if (currentSizing === tier) return
        const changed = editor.setSizing({ screenId: asString(session.screenId), elId: asString(session.elId), sizing: tier })
        if (changed === true) editor.flash('layout.sizing = ' + tier + '（意图档位，不是像素）')
        return
      }
      dragRef.current = null
      if (session.moved !== true) {
        // 没拖动：元素在 pointerdown 已经选中；调色板 chip 的 click 会走兜底新增。
        return
      }
      const drop = session.drop
      if (drop === undefined || drop === null) {
        editor.flash('没有可放置的位置：拖到画面里的元素或容器上再松手。')
        if (session.kind === 'palette') dragRef.current = { kind: 'palette', done: true }
        return
      }
      if (session.kind === 'palette') {
        dragRef.current = { kind: 'palette', done: true }
        const changed = editor.insertNode({ screenId: drop.screenId, hostElId: drop.hostElId, index: drop.index, type: asString(session.type), variant: asString(session.variant) })
        if (changed === true) {
          editor.flash('新增 ' + (asString(session.name) || asString(session.type)) + ' → ' + (drop.hostElId === '' ? '画面根' : drop.hostElId) + ' 第 ' + String(drop.index + 1) + ' 位')
        }
        return
      }
      const changed = editor.moveNode({ screenId: drop.screenId, elId: asString(session.elId), hostElId: drop.hostElId, index: drop.index })
      if (changed === true) {
        editor.flash('移动 ' + asString(session.elId) + ' → ' + (drop.hostElId === '' ? '画面根' : drop.hostElId) + ' 第 ' + String(drop.index + 1) + ' 位（只改顺序 / 容器）')
      }
    }

    // ==== src/client/capabilities/sketches/view/sketch-canvas.js ====
    /**
     * dsh-vibe-studio — sketches 能力 View：投影画布（编辑 / 预览两态）
     *
     * 职责（提案 0037 §8.1 / §8.2）：
     * - 把文档里的「意图字段」投影成画布：六型画面外壳 + type/variant → 视觉脸 + 子元素按 layout 排布；
     *   像素只来自 model/projection.js（`sketchSelfSizeStyle` / `sketchStackStyle` / `sketchScreenWidth`），
     *   本文件不往文档里写任何坐标；
     * - 编辑态：点选（`editor.selectElement`）、拖拽（只产 `moveNode` / `insertNode` 意图）、
     *   右边缘尺寸手柄（松手按 SKETCH_SIZE_RATIO 吸附 → `editor.setSizing`，落单值档位）；
     * - 预览态：按 `editor.layers` 渲染层栈（底图 + overlay），点遮罩 = `trimLayers`，
     *   点带 click/submit 动作的最近祖先 = `runPreviewAction`；弹层按 anchor 元素实测矩形 + placement 定位。
     *
     * 纪律：
     * - 顶层不碰 document / window（探针在 Node 里加载）；DOM 只在事件处理 / effect / ref 里，
     *   且都做 `typeof document === 'undefined'` 早退；
     * - 拖拽期间给画布根加 `data-sketch-drag="1"`（样式块里对该子树 user-select:none !important），
     *   并在 pointerdown / pointermove 的拖动路径上 preventDefault；松手 / 卸载 / 切预览时清掉；
     * - 拖动 DOM 时不重排 DOM（只画 ghost + 插入线），松手才 commit 意图。
     */

    /**
     * 结构迁移批次 3 起本文件只留 `SketchCanvas` 组件；纯函数部分按职责拆到同目录四份：
     *   `sketch-canvas-context.js`（上下文 / 几何 / 选择 / 行数据）· `sketch-canvas-faces.js`（元素内容脸）·
     *   `sketch-canvas-screens.js`（窗栏 / 画面外壳 / 弹层）· `sketch-canvas-drag.js`（拖拽与放置）。
     * 拆分前后行为逐字节一致（client 探针 221 项不动）。
     */

    /** 投影画布：编辑态画当前屏，预览态画层栈；拖拽 / 缩放 / 弹层锚定都在这里。 */
    function SketchCanvas(props) {
      const editor = sketchSafeEditor(props.editor)
      const ownDragRef = useRef(null)
      const dragRef = props.dragRef !== null && props.dragRef !== undefined ? props.dragRef : ownDragRef
      const canvasRef = useRef(null)
      const worldRef = useRef(null)
      const ctxRef = useRef(null)
      const uiRef = useRef(null)
      const [ghost, setGhost] = useState(null)
      const [dropRect, setDropRect] = useState(null)
      const [dragHint, setDragHint] = useState(null)
      const [dragging, setDragging] = useState(false)
      const [resizeState, setResizeState] = useState(null)
      // 画布可用宽度（R-50 / 提案 0045）：量到之前一律 0 = 不缩放（首帧 / 旧宿主 / 探针都走这条降级）
      const [canvasWidth, setCanvasWidth] = useState(0)

      const mode = editor.mode
      const doc = editor.document
      const layers = editor.layers
      const selection = editor.selection
      const selectedPath = selection === null ? '' : asString(selection.screenId) + '/' + asString(selection.elId)

      ctxRef.current = { editor, canvasRef, worldRef }
      uiRef.current = { setGhost, setDropRect, setDragHint, setDragging, setResizeState }

      const marks = useMemo(
        () => sketchIssueMarksOf(doc, editor.issues),
        [doc, editor.issues.errors, editor.issues.warnings],
      )

      // 量画布宽度（首帧 + 尺寸变化）：缺 DOM / 缺 ResizeObserver 时保持 0，行为与改动前一致。
      sketchLayoutEffect(() => {
        const node = canvasRef.current
        if (typeof document === 'undefined' || node === null || node === undefined) return undefined
        if (typeof node.getBoundingClientRect !== 'function') return undefined
        const measure = () => {
          const width = typeof node.clientWidth === 'number' ? node.clientWidth : 0
          if (width > 0) setCanvasWidth(width)
        }
        measure()
        if (typeof ResizeObserver === 'undefined') return undefined
        const observer = new ResizeObserver(measure)
        observer.observe(node)
        return () => observer.disconnect()
      }, [])

      // 适配缩放（R-50）：按「当前画面」的设计宽度算 —— 画布窄就整体缩小，够宽就保持 1:1。
      const fitScreen = mode === SKETCH_MODE_PREVIEW
        ? (doc === null ? null : sketchScreenOf(doc, layers.length > 0 ? layers[0] : editor.screenId))
        : sketchActiveScreenOf(editor)
      const fit = sketchCanvasFit(canvasWidth, fitScreen === null || fitScreen === undefined ? 0 : sketchScreenWidth(fitScreen))

      // window 级 pointer 监听只在挂载时装一次；内部一律读 ctxRef / dragRef，避免闭包过期。
      useEffect(() => {
        if (typeof window === 'undefined' || window === null || typeof window.addEventListener !== 'function') return undefined
        const onMove = (event) => {
          if (ctxRef.current === null || uiRef.current === null) return
          sketchPointerMove(ctxRef.current, dragRef, event, uiRef.current)
        }
        const onUp = () => {
          if (ctxRef.current === null || uiRef.current === null) return
          sketchPointerUp(ctxRef.current, dragRef, uiRef.current)
        }
        const onCancel = () => {
          dragRef.current = null
          if (uiRef.current === null) return
          uiRef.current.setGhost(null)
          uiRef.current.setDropRect(null)
          uiRef.current.setDragHint(null)
          uiRef.current.setDragging(false)
          uiRef.current.setResizeState(null)
        }
        window.addEventListener('pointermove', onMove, { passive: false })
        window.addEventListener('pointerup', onUp)
        window.addEventListener('pointercancel', onCancel)
        return () => {
          window.removeEventListener('pointermove', onMove)
          window.removeEventListener('pointerup', onUp)
          window.removeEventListener('pointercancel', onCancel)
          dragRef.current = null
          const node = canvasRef.current
          if (node !== null && node !== undefined && typeof node.removeAttribute === 'function') node.removeAttribute('data-sketch-drag')
        }
      }, [dragRef])

      // 切预览 / 换屏时清掉拖拽会话（拖动中的属性由 dragging 状态与上面的 cleanup 兜住）
      useEffect(() => {
        dragRef.current = null
        setGhost(null)
        setDropRect(null)
        setDragHint(null)
        setDragging(false)
        setResizeState(null)
      }, [mode, editor.screenId, dragRef])

      /** 尺寸手柄按下：记录起始宽 / 父容器宽，拖动中只改 DOM 宽度，松手才 setSize。 */
      const onHandlePointerDown = (event, path) => {
        const at = sketchPathOf(path)
        if (at === null) return
        if (event !== null && event !== undefined && typeof event === 'object') {
          if (typeof event.preventDefault === 'function') event.preventDefault()
          if (typeof event.stopPropagation === 'function') event.stopPropagation()
        }
        const handle = event !== null && event !== undefined ? event.currentTarget : null
        const wrapper = handle !== null && handle !== undefined ? handle.parentElement : null
        const container = wrapper !== null && wrapper !== undefined ? wrapper.parentElement : null
        const startW = wrapper !== null && wrapper !== undefined && typeof wrapper.getBoundingClientRect === 'function' ? wrapper.getBoundingClientRect().width : 0
        const parentW = container !== null && container !== undefined && typeof container.getBoundingClientRect === 'function' ? container.getBoundingClientRect().width : 0
        // 画布缩放（R-50）：拖动中的宽度是视觉 px，写进 DOM 前要换成布局 px（未缩放时 = 1）
        const layoutScale = sketchLayoutScaleOf(wrapper, wrapper !== null && wrapper !== undefined && typeof wrapper.getBoundingClientRect === 'function' ? wrapper.getBoundingClientRect() : null)
        dragRef.current = {
          kind: 'resize',
          screenId: at.screenId,
          elId: at.elId,
          x: typeof event.clientX === 'number' ? event.clientX : 0,
          startW,
          parentW,
          layoutScale,
          width: startW,
          node: wrapper,
        }
      }

      /** 编辑态按下：选中元素 + 记一个「可能变成拖动」的会话（超过阈值才算拖动）。 */
      const onPointerDown = (event) => {
        const current = ctxRef.current !== null && ctxRef.current !== undefined ? ctxRef.current.editor : editor
        if (current.mode !== SKETCH_MODE_EDIT) return
        if (event === null || event === undefined || typeof event !== 'object') return
        if (typeof event.button === 'number' && event.button !== 0) return
        const target = event.target
        const node = target !== null && target !== undefined && typeof target.closest === 'function' ? target.closest('[data-vibe-sk-path]') : null
        if (node === null || node === undefined) {
          current.selectElement('', '')
          return
        }
        if (typeof event.preventDefault === 'function') event.preventDefault()
        const at = sketchPathOf(node.getAttribute('data-vibe-sk-path'))
        if (at === null) return
        current.selectElement(at.screenId, at.elId)
        dragRef.current = {
          kind: 'move',
          screenId: at.screenId,
          elId: at.elId,
          x: typeof event.clientX === 'number' ? event.clientX : 0,
          y: typeof event.clientY === 'number' ? event.clientY : 0,
          moved: false,
        }
      }

      /** 预览态点击：点最近的带 click / submit 动作的祖先元素 → runPreviewAction。 */
      const onClick = (event) => {
        const current = ctxRef.current !== null && ctxRef.current !== undefined ? ctxRef.current.editor : editor
        if (current.mode !== SKETCH_MODE_PREVIEW) return
        if (event === null || event === undefined || typeof event !== 'object') return
        const target = event.target
        if (target === null || target === undefined || typeof target.closest !== 'function') return
        let node = target.closest('[data-vibe-sk-path]')
        while (node !== null && node !== undefined) {
          const at = sketchPathOf(node.getAttribute('data-vibe-sk-path'))
          let el = null
          if (at !== null) {
            const screen = sketchScreenOf(current.document, at.screenId)
            if (screen !== null && screen.root) el = findElementById(screen.root, at.elId)
          }
          if (el !== null && Array.isArray(el.actions)) {
            const action = el.actions.find((entry) => isSketchObject(entry) && (entry.trigger === 'click' || entry.trigger === 'submit'))
            if (action !== undefined && action !== null) {
              if (typeof event.preventDefault === 'function') event.preventDefault()
              if (typeof event.stopPropagation === 'function') event.stopPropagation()
              current.runPreviewAction(action, at.screenId)
              return
            }
          }
          node = node.parentElement !== null && node.parentElement !== undefined && typeof node.parentElement.closest === 'function'
            ? node.parentElement.closest('[data-vibe-sk-path]')
            : null
        }
      }

      const renderCtx = {
        mode,
        doc,
        marks,
        slotOverrides: editor.slotOverrides !== null && editor.slotOverrides !== undefined && typeof editor.slotOverrides === 'object' ? editor.slotOverrides : {},
        selectedPath,
        resizePath: resizeState === null || resizeState === undefined ? '' : resizeState.path,
        resizeWidth: resizeState === null || resizeState === undefined ? 0 : resizeState.width,
        onHandlePointerDown,
        worldRef,
        editor,
        onSelect: (path) => {
          const at = sketchPathOf(path)
          if (at !== null) editor.selectElement(at.screenId, at.elId)
        },
        onPreviewAction: (action, screenId) => editor.runPreviewAction(action, screenId),
        onBackdrop: () => editor.trimLayers(editor.layers.length - 1),
      }

      const worldChildren = []
      if (doc === null) {
        worldChildren.push(h('div', { key: 'no-doc', className: 'vibe-sk-canvas-empty' }, '没有打开任何草图：回到清单里选一份，或新建 / 导入 JSON。'))
      } else if (mode === SKETCH_MODE_PREVIEW) {
        const baseId = layers.length > 0 ? layers[0] : editor.screenId
        const base = sketchScreenOf(doc, baseId)
        if (base === null) {
          worldChildren.push(h('div', { key: 'no-base', className: 'vibe-sk-canvas-empty' }, '预览层栈里的画面不存在：切回编辑模式重新选一屏。'))
        } else {
          if (base.type === 'popover' && !sketchAnchorExists(doc, base.anchor)) {
            worldChildren.push(h('div', { key: 'anchor-ghost', className: 'vibe-sk-anchor-ghost' }, 'anchor = ' + (asString(base.anchor) || '（未声明）')))
          }
          worldChildren.push(h(Fragment, { key: 'base' }, sketchScreenVNode(renderCtx, base)))
          for (let index = 1; index < layers.length; index += 1) {
            const screen = sketchScreenOf(doc, layers[index])
            if (screen === null) continue
            worldChildren.push(sketchOverlayVNode(renderCtx, screen, index === layers.length - 1))
          }
        }
      } else {
        const activeScreen = sketchActiveScreenOf(editor)
        if (activeScreen === null) {
          worldChildren.push(h('div', { key: 'no-screen', className: 'vibe-sk-canvas-empty' }, '（没有当前画面：在左栏画面列表里选一个）'))
        } else if (activeScreen.type !== 'state' && !activeScreen.root) {
          worldChildren.push(h('div', { key: 'bad-screen', className: 'vibe-sk-canvas-empty' }, '这屏没有 root（元素树根）：修 JSON 或删掉重建。'))
        } else {
          worldChildren.push(h(Fragment, { key: 'screen' }, sketchScreenVNode(renderCtx, activeScreen)))
        }
      }

      if (dropRect !== null && dropRect !== undefined) {
        worldChildren.push(h('div', {
          key: 'drop-line',
          className: 'vibe-sk-drop',
          'data-vibe-sk-drop': '',
          style: {
            left: String(Math.round(dropRect.left)) + 'px',
            top: String(Math.round(dropRect.top)) + 'px',
            width: String(Math.max(2, Math.round(dropRect.width))) + 'px',
            height: String(Math.max(2, Math.round(dropRect.height))) + 'px',
          },
        }))
      }

      const canvasProps = {
        className: 'vibe-sk-canvas',
        'data-vibe-sk-canvas': '',
        'data-mode': mode,
        ref: canvasRef,
        onPointerDown,
        onClick,
      }
      if (dragging) canvasProps['data-sketch-drag'] = '1'

      const overlay = []
      if (ghost !== null && ghost !== undefined) {
        overlay.push(h('div', {
          key: 'ghost',
          className: 'vibe-sk-ghost',
          'data-vibe-sk-ghost': '',
          style: { left: String(Math.round(ghost.x)) + 'px', top: String(Math.round(ghost.y)) + 'px' },
        }, ghost.text))
      }
      if (dragHint !== null && dragHint !== undefined) {
        overlay.push(h('div', {
          key: 'hint',
          className: 'vibe-sk-drag-hint',
          style: { left: String(Math.round(dragHint.x)) + 'px', top: String(Math.round(dragHint.y)) + 'px' },
        }, dragHint.text))
      }

      if (fit.scale !== 1) canvasProps['data-vibe-sk-fit'] = 'true'
      const worldProps = { className: 'vibe-sk-world', ref: worldRef }
      if (fit.scale !== 1) {
        // 内容按设计宽度排版，再整体缩到画布宽度：视觉宽度 = 画布宽度，所以不会出横向滚动条
        worldProps.style = { width: String(fit.neededWidth) + 'px', zoom: fit.scale }
        worldProps['data-vibe-sk-fit'] = 'true'
      }

      return h('div', canvasProps,
        h('div', worldProps, worldChildren),
        overlay,
      )
    }

    // ==== src/client/capabilities/sketches/view/sketch-palette.js ====
    /**
     * dsh-vibe-studio — sketches 能力 View：组件库调色板（原语 chips + 常用组合）
     *
     * 两件事，都只落「意图」：
     * 1. 按下 chip 即把 `{kind:'palette', type, variant, name}` 写进 SketchPanel 创建的共享 drag ref ——
     *    画布上的 window 级 pointermove 发现这种会话后走同一套落点计算，松手调 `editor.insertNode`；
     * 2. chip 单击（没拖动）= 兜底新增：插到选中元素（能装 children 时）或画面 root 的末尾；
     *    预设按钮一次插入一棵小树（`editor.insertPreset`），不进拖拽路径。
     *
     * 组件名 / 变体 / 分组全部来自 model/sketch-elements.js（INV-1），本文件不写词表。
     */

    /**
     * 兜底新增的宿主：选中元素能装 children → 它；否则它的父容器；都没有 → 画面 root。
     * @returns {{ screenId: string, hostElId: string, index: number } | null}
     */
    function sketchFallbackHostOf(editor) {
      const doc = editor.document
      if (doc === null) return null
      const activeScreen = sketchActiveScreenOf(editor)
      if (activeScreen === null) return null
      const treeInfo = sketchTreeOf(doc, activeScreen.id)
      if (treeInfo === null || treeInfo.tree === null) return null
      const screenId = treeInfo.treeId
      const root = treeInfo.tree
      const selected = sketchSelectedOf(editor)
      if (selected !== null && isSketchObject(selected.screen) && asString(selected.screen.id) === screenId && isSketchObject(selected.el)) {
        const el = selected.el
        if (asString(el.id) !== asString(root.id) && sketchCanContain(el.type)) {
          return { screenId, hostElId: asString(el.id), index: Array.isArray(el.children) ? el.children.length : 0 }
        }
        const parent = findParentOf(root, asString(el.id))
        if (parent !== null) {
          const host = parent.parent
          return {
            screenId,
            hostElId: asString(host.id) === asString(root.id) ? '' : asString(host.id),
            index: Array.isArray(host.children) ? host.children.length : 0,
          }
        }
      }
      return { screenId, hostElId: '', index: Array.isArray(root.children) ? root.children.length : 0 }
    }

    /** 组件库：按原语分组画 chips；按下开始拖，单击（未拖动）兜底新增到选中容器末尾。 */
    function SketchPalette(props) {
      const editor = sketchSafeEditor(props.editor)
      const ownDragRef = useRef(null)
      const dragRef = props.dragRef !== null && props.dragRef !== undefined ? props.dragRef : ownDragRef
      const disabled = editor.mode === SKETCH_MODE_PREVIEW || editor.document === null
      const groups = sketchPaletteGroups()
      const presets = sketchPresetList()

      const onChipPointerDown = (event, type) => {
        if (disabled) return
        const primitive = sketchPrimitiveOf(type)
        if (primitive === null) return
        if (event !== null && event !== undefined && typeof event === 'object') {
          if (typeof event.button === 'number' && event.button !== 0) return
          // 按下即进入「可能拖动」状态：先挡掉文字选择，超过阈值后画布接管
          if (typeof event.preventDefault === 'function') event.preventDefault()
          dragRef.current = {
            kind: 'palette',
            type,
            variant: typeof primitive.defaultVariant === 'string' ? primitive.defaultVariant : '',
            name: primitive.name,
            x: typeof event.clientX === 'number' ? event.clientX : 0,
            y: typeof event.clientY === 'number' ? event.clientY : 0,
            moved: false,
            done: false,
          }
          return
        }
        dragRef.current = null
      }

      const insertPrimitive = (type) => {
        const primitive = sketchPrimitiveOf(type)
        if (primitive === null) return
        const host = sketchFallbackHostOf(editor)
        if (host === null) {
          editor.flash('这一屏没有自己的元素树（状态变体）：切到它继承的画面再拖组件。')
          return
        }
        const changed = editor.insertNode({
          screenId: host.screenId,
          hostElId: host.hostElId,
          index: host.index,
          type,
          variant: typeof primitive.defaultVariant === 'string' ? primitive.defaultVariant : '',
        })
        if (changed === true) {
          editor.flash('新增 ' + primitive.name + ' → ' + (host.hostElId === '' ? '画面根' : host.hostElId) + ' 末尾')
        }
      }

      const onChipClick = (type) => {
        const session = dragRef.current
        dragRef.current = null
        // 刚拖过（画布已经 insertNode）→ 不再走兜底新增
        if (session !== null && session !== undefined && session.done === true) return
        if (disabled) {
          editor.flash('预览模式 / 没有打开草图时不能新增元素：先切回「编辑」。')
          return
        }
        insertPrimitive(type)
      }

      const onPresetClick = (presetId) => {
        if (disabled) {
          editor.flash('预览模式 / 没有打开草图时不能新增元素：先切回「编辑」。')
          return
        }
        const host = sketchFallbackHostOf(editor)
        if (host === null) {
          editor.flash('这一屏没有自己的元素树（状态变体）：切到它继承的画面再插组合。')
          return
        }
        const changed = editor.insertPreset({ screenId: host.screenId, hostElId: host.hostElId, index: host.index, preset: presetId })
        if (changed === true) editor.flash('新增组合 → ' + (host.hostElId === '' ? '画面根' : host.hostElId) + ' 末尾（整棵小树一次插入）')
      }

      return h('div', { className: 'vibe-sk-palette', 'data-vibe-sk-palette': '' },
        disabled ? h('div', { className: 'vibe-sk-sec-hint' }, '预览模式 / 未打开草图：切回「编辑」才能拖组件。') : null,
        groups.map((group) => h('div', { key: asString(group.group), className: 'vibe-sk-pal-group', 'data-vibe-sk-pal-group': asString(group.group) },
          h('div', { className: 'vibe-sk-pal-group-title' }, asString(group.label)),
          h('div', { className: 'vibe-sk-chips' }, (Array.isArray(group.types) ? group.types : []).map((type) => {
            const primitive = sketchPrimitiveOf(type)
            return h('span', {
              key: asString(type),
              className: 'vibe-sk-chip',
              'data-vibe-sk-chip': asString(type),
              'data-vibe-sk-type': asString(type),
              'data-vibe-sk-variant': typeof primitive.defaultVariant === 'string' ? primitive.defaultVariant : '',
              title: primitive.name + '：' + primitive.defaultHint + '（拖进画布放到任意容器里，或点一下加到选中容器末尾）',
              onPointerDown: (event) => onChipPointerDown(event, type),
              onClick: () => onChipClick(type),
            }, primitive.name)
          })),
        )),
        h('div', { className: 'vibe-sk-pal-group', 'data-vibe-sk-pal-group': 'presets' },
          h('div', { className: 'vibe-sk-pal-group-title' }, '常用组合'),
          h('div', { className: 'vibe-sk-chips' }, presets.map((preset) => h('span', {
            key: preset.id,
            className: 'vibe-sk-chip vibe-sk-chip--preset',
            'data-vibe-sk-preset': preset.id,
            title: preset.name + '：' + preset.use,
            onClick: () => onPresetClick(preset.id),
          }, preset.name))),
        ),
      )
    }

    // ==== src/client/capabilities/sketches/view/sketch-screens.js ====
    /**
     * dsh-vibe-studio — sketches 能力 View：左栏「画面列表 + 元素树」
     *
     * 画面列表：六型画面 + entry 标记 + state 变体关系（title 属性里带 target）；点一行 = `selectScreen`。
     * 元素树：当前画面的元素树（state 画面画它继承的 target 的树），点一行 = `selectElement`。
     * 纯展示 + 两个动作，不取数、不改 document。
     */

    /** 画面行的辅助文案（title 属性：画面 id + 类型 + state 关系）。 */
    function sketchScreenHintOf(screen) {
      const bits = [asString(screen.id), asString(screen.type)]
      if (screen.type === 'state') bits.push('state=' + asString(screen.state), 'target=' + asString(screen.target))
      if (screen.type === 'popover') bits.push('anchor=' + (asString(screen.anchor) || '未声明'))
      return bits.join(' · ')
    }

    /** 元素树的一行（递归；缩进用 padding，不嵌 DOM 层级以保持点击区域整行）。 */
    function sketchTreeRowVNode(props) {
      const row = props.row
      const selected = props.selectedPath === props.path
      return h('button', {
        key: props.path,
        type: 'button',
        className: 'vibe-sk-tree-row',
        'data-vibe-sk-tree-el': asString(row.el.id),
        'data-active': selected ? 'true' : 'false',
        style: { paddingLeft: String(2 + props.depth * 10) + 'px' },
        title: props.path + ' · ' + sketchTypeLabelOf(row.el) + (asString(row.el.role) === '' ? '' : ' · role=' + asString(row.el.role)),
        'data-vibe-sk-tree-type': sketchTypeLabelOf(row.el),
        ...(asString(row.el.type) === 'screen' ? { 'data-vibe-sk-tree-slot': asString(row.el.screen) || '?' } : {}),
        onClick: () => props.onSelect(props.path),
      },
        h('span', { className: 'vibe-sk-tree-role' }, sketchTypeLabelOf(row.el)),
        h('span', { className: 'vibe-sk-tree-label' }, asString(row.el.label) === '' ? asString(row.el.id) : asString(row.el.label)),
        // 插槽：树里直接标出「显示哪一屏」，不用点开检查器也知道（悬空显示「？」）
        asString(row.el.type) === 'screen'
          ? h('span', { className: 'vibe-sk-tree-slot' }, '→ ' + (asString(row.el.screen) || '？'))
          : null,
      )
    }

    /** 递归收集元素行（先序；返回平铺数组，便于一次渲染）。 */
    function sketchTreeRowsOf(root, depth, out) {
      const rows = out === undefined ? [] : out
      if (!isSketchObject(root)) return rows
      rows.push({ el: root, depth })
      for (const child of Array.isArray(root.children) ? root.children : []) {
        if (!isSketchObject(child)) continue
        sketchTreeRowsOf(child, depth + 1, rows)
      }
      return rows
    }

    /** 左栏两个页签共用的取数（当前文档 / 画面 / 元素树 / 选中路径）。 */
    function sketchLeftRailData(editor) {
      const doc = editor.document
      const screens = doc !== null && Array.isArray(doc.screens) ? doc.screens.filter((screen) => isSketchObject(screen)) : []
      const activeId = doc === null ? '' : asString(editor.screenId)
      const selection = editor.selection
      const selectedPath = selection === null ? '' : asString(selection.screenId) + '/' + asString(selection.elId)
      const treeInfo = doc === null ? null : sketchTreeOf(doc, activeId)
      const treeRows = treeInfo !== null && treeInfo.tree !== null ? sketchTreeRowsOf(treeInfo.tree, 0) : []
      return { doc, screens, activeId, selectedPath, treeInfo, treeRows }
    }

    /**
     * 左栏「画面」页签的内容（R-48 / 提案 0043）：画面列表 + 「＋ 新画面」。
     * 页签条在 sketch-panel，本组件只画内容区；新建画面后由会话把页签切回这里。
     */
    function SketchScreenList(props) {
      const editor = sketchSafeEditor(props.editor)
      const data = sketchLeftRailData(editor)
      const screenList = data.screens.length === 0
        ? h('div', { className: 'vibe-sk-sec-hint' }, data.doc === null ? '还没有打开草图。' : '这份草图没有画面：在右栏「新增画面」里加一屏。')
        : h('div', { className: 'vibe-sk-screens' }, data.screens.map((screen) => h('button', {
          key: asString(screen.id),
          type: 'button',
          className: 'vibe-sk-screen-btn',
          'data-vibe-sk-screen': asString(screen.id),
          'data-active': asString(screen.id) === data.activeId ? 'true' : 'false',
          title: sketchScreenHintOf(screen),
          onClick: () => editor.selectScreen(asString(screen.id)),
        },
          h('span', { className: 'vibe-sk-screen-type' }, asString(screen.type)),
          h('span', { className: 'vibe-sk-screen-title' }, asString(screen.title) || asString(screen.id)),
          data.doc !== null && asString(data.doc.entry) === asString(screen.id)
            ? h('span', { className: 'vibe-sk-screen-star', title: 'entry 画面（预览从这里开始）' }, '★')
            : h('span', { className: 'vibe-sk-screen-id' }, asString(screen.id)),
        )))

      return h('div', { className: 'vibe-sk-sec', 'data-vibe-sk-screens-section': '' },
        h('div', { className: 'vibe-sk-sec-head' },
          h('span', null, '画面（' + String(data.screens.length) + '）'),
          h('button', {
            type: 'button',
            className: 'vibe-sk-mini',
            'data-vibe-sk-add-screen': '',
            title: '新增一个 window 画面（类型可在右栏改）',
            onClick: () => editor.addScreen({ type: 'window', title: '' }),
          }, '＋ 新画面'),
        ),
        screenList,
      )
    }

    /**
     * 左栏「元素树」页签的内容（R-48）：当前画面的层级树（state 画面画它继承的 target 的树）。
     * 点一行 = 选中画布上那个元素；搜索词不跨页签保留（条件渲染的已知取舍）。
     */
    function SketchLayerTree(props) {
      const editor = sketchSafeEditor(props.editor)
      const data = sketchLeftRailData(editor)
      const treeInfo = data.treeInfo

      let treeBody
      if (treeInfo === null) {
        treeBody = h('div', { className: 'vibe-sk-sec-hint' }, '没有当前画面。')
      } else if (treeInfo.tree === null) {
        treeBody = h('div', { className: 'vibe-sk-sec-hint' },
          treeInfo.screen !== null && treeInfo.screen.type === 'state'
            ? 'state 画面没有自己的 root：它继承「' + (asString(treeInfo.treeId) || '未设置 target') + '」的元素树；先给它选一个 target。'
            : '这屏没有元素树（root 缺失）。')
      } else {
        treeBody = h('div', { className: 'vibe-sk-tree' }, data.treeRows.map((row) => sketchTreeRowVNode({
          key: asString(row.el.id),
          row,
          depth: row.depth,
          path: String(treeInfo.treeId) + '/' + asString(row.el.id),
          selectedPath: data.selectedPath,
          onSelect: (path) => {
            const at = sketchPathOf(path)
            if (at === null) return
            editor.selectElement(at.screenId, at.elId)
          },
        })))
      }

      return h('div', { className: 'vibe-sk-sec', 'data-vibe-sk-tree-section': '' },
        h('div', { className: 'vibe-sk-sec-head' },
          h('span', null, '元素树'),
          h('span', { className: 'vibe-sk-sec-hint' }, treeInfo !== null && treeInfo.tree !== null ? String(data.treeRows.length) + ' 个元素' : ''),
        ),
        treeBody,
      )
    }

    // ==== src/client/capabilities/sketches/view/sketch-inspector-fields.js ====
    /**
     * dsh-vibe-studio — client View：示意图检查器 · FIELDS 段
     *
     * 字段控件（文本 / 多行 / 下拉 / 复选）+ 选项与尺寸文案 + 折叠分组。
     * 结构迁移批次 3 起从 `sketch-inspector.js` 纯搬运而来（行为零变化）；段间靠同一 factory 作用域
     * （函数声明整体提升），不新增状态。
     */

    /** 原语 id（检查器下拉；词表只在 model/sketch-elements.js 一份）。 */
    const SKETCH_INSPECTOR_TYPES = sketchPrimitiveIds()

    /** 下拉选项：字符串数组 → {value,label}[]（必要时加一个空值「不设置」）。 */
    function sketchSelectOptions(values, noneLabel) {
      const out = []
      if (typeof noneLabel === 'string') out.push({ value: '', label: noneLabel })
      for (const value of Array.isArray(values) ? values : []) out.push({ value: asString(value), label: asString(value) })
      return out
    }

    /** 具名下拉选项：[{value,name}] → {value,label}[]（可加一个空值）。 */
    function sketchNamedOptions(entries, noneLabel) {
      const out = []
      if (typeof noneLabel === 'string') out.push({ value: '', label: noneLabel })
      for (const entry of Array.isArray(entries) ? entries : []) out.push({ value: asString(entry.value), label: asString(entry.name) })
      return out
    }

    /**
     * `layout.sizing` 的选项文案（v3 / R-47）：一个元素只有一个占位意图。
     * 主轴 / 交叉轴按父容器方向叫名字（vstack = 纵向、hstack = 横向），免得用户对着 grow / stretch 猜；
     * 选项值仍从 model 的 SKETCH_SIZINGS 派生（词表只有一份）。root / zstack 子元素说清下一步该用什么。
     */
    function sketchSizingCopy(parentType, isRoot) {
      const type = asString(parentType)
      const labels = {
        auto: '自动（按内容宽）',
        xs: '固定 xs（小）',
        sm: '固定 sm（较小）',
        md: '固定 md（中）',
        lg: '固定 lg（大）',
        grow: '占满主轴',
        stretch: '占满交叉轴',
        fill: '两个方向都占满',
      }
      let hint = '一个元素只选一个：auto = 按内容宽；xs~lg = 固定宽度档位；grow / stretch / fill = 沿父容器主轴 / 交叉轴 / 两轴占满'
      if (isRoot === true) {
        hint = 'root 本来就占满画面：不用 sizing；画布档位去改画面 size'
      } else if (type === 'vstack' || type === 'hstack') {
        const main = type === 'hstack' ? '横向' : '纵向'
        const cross = type === 'hstack' ? '纵向' : '横向'
        labels.grow = '占满' + main + '（主轴）'
        labels.stretch = '占满' + cross + '（交叉轴）'
        hint = 'grow = 沿父容器' + main + '撑满剩余空间；stretch = 沿' + cross + '撑满；只改布局占位，元素视觉大小不变'
          + '（要透明空白用 spacer / justify:between）'
      } else if (type === 'zstack') {
        labels.grow = '占满主轴（层叠里不生效）'
        labels.stretch = '占满交叉轴（层叠里不生效）'
        labels.fill = '两个方向都占满（层叠里不生效）'
        hint = '父容器是层叠（zstack）：只有 auto 与固定档位有效；位置用 zstack 的 layout.justify / layout.align 控制'
      }
      return { options: SKETCH_SIZINGS.map((value) => ({ value, label: labels[value] || value })), hint }
    }

    /** 文本输入（非受控：defaultValue + blur / Enter 提交；值变了就重挂载，撤销 / 重做能刷新）。 */
    function SketchFieldText(props) {
      const value = props.value === undefined || props.value === null ? '' : String(props.value)
      const commit = (event) => {
        const target = event !== null && event !== undefined ? event.target : null
        if (target === null || target === undefined) return
        const next = typeof target.value === 'string' ? target.value : ''
        if (next !== value) props.onCommit(next)
      }
      return h('label', { className: 'vibe-sk-field' },
        h('span', { className: 'vibe-sk-field-label' }, props.label),
        h('input', {
          key: 'text-' + asString(props.field) + '-' + value,
          type: 'text',
          className: 'vibe-sk-input',
          'data-vibe-sk-field': asString(props.field),
          defaultValue: value,
          placeholder: props.placeholder === undefined ? '' : props.placeholder,
          spellCheck: false,
          autoComplete: 'off',
          onBlur: commit,
          onKeyDown: (event) => {
            if (event === null || event === undefined || event.key !== 'Enter') return
            const node = event.currentTarget
            if (node !== null && node !== undefined && typeof node.blur === 'function') node.blur()
          },
        }),
        props.error === undefined || props.error === '' || props.error === null
          ? (props.hint === undefined || props.hint === '' ? null : h('span', { className: 'vibe-sk-field-hint' }, props.hint))
          : h('span', { className: 'vibe-sk-field-error' }, props.error),
      )
    }

    /** 多行文本（hint / intent / sample JSON 用；同样 blur 提交）。 */
    function SketchFieldArea(props) {
      const value = props.value === undefined || props.value === null ? '' : String(props.value)
      const commit = (event) => {
        const target = event !== null && event !== undefined ? event.target : null
        if (target === null || target === undefined) return
        const next = typeof target.value === 'string' ? target.value : ''
        if (next !== value) props.onCommit(next)
      }
      return h('label', { className: 'vibe-sk-field' },
        h('span', { className: 'vibe-sk-field-label' }, props.label),
        h('textarea', {
          key: 'area-' + asString(props.field) + '-' + value,
          className: 'vibe-sk-textarea',
          'data-vibe-sk-field': asString(props.field),
          defaultValue: value,
          placeholder: props.placeholder === undefined ? '' : props.placeholder,
          spellCheck: false,
          style: props.rows === undefined ? null : { minHeight: String(18 + Number(props.rows) * 16) + 'px' },
          onBlur: commit,
        }),
        props.error === undefined || props.error === '' || props.error === null
          ? (props.hint === undefined || props.hint === '' ? null : h('span', { className: 'vibe-sk-field-hint' }, props.hint))
          : h('span', { className: 'vibe-sk-field-error' }, props.error),
      )
    }

    /** 下拉选择（受控；立即提交）。 */
    function SketchFieldSelect(props) {
      const options = Array.isArray(props.options) ? props.options : []
      const value = props.value === undefined || props.value === null ? '' : String(props.value)
      const known = options.some((option) => asString(option.value) === value)
      const list = known || value === '' ? options : options.concat([{ value, label: value + '（当前值不在词表里）' }])
      return h('label', { className: 'vibe-sk-field' },
        h('span', { className: 'vibe-sk-field-label' }, props.label),
        h('select', {
          className: 'vibe-sk-select',
          'data-vibe-sk-field': asString(props.field),
          disabled: props.disabled === true,
          value,
          onChange: (event) => {
            const target = event !== null && event !== undefined ? event.target : null
            if (target !== null && target !== undefined) props.onCommit(String(target.value))
          },
        }, list.map((option) => h('option', { key: asString(option.value), value: asString(option.value) }, asString(option.label)))),
        props.hint === undefined || props.hint === '' ? null : h('span', { className: 'vibe-sk-field-hint' }, props.hint),
      )
    }

    /** 勾选（受控；立即提交）。 */
    function SketchFieldCheck(props) {
      return h('label', { className: 'vibe-sk-check' },
        h('input', {
          type: 'checkbox',
          'data-vibe-sk-field': asString(props.field),
          checked: props.checked === true,
          onChange: (event) => {
            const target = event !== null && event !== undefined ? event.target : null
            if (target !== null && target !== undefined) props.onCommit(target.checked === true)
          },
        }),
        h('span', null, props.label),
      )
    }

    /** 小节标题（带右侧说明；第三参数是 React key，便于作为数组子元素渲染）。 */
    function sketchSubHead(text, extra, keyName) {
      return h('div', { key: keyName, className: 'vibe-sk-sub' }, h('span', null, text), extra === undefined || extra === null ? null : h('span', null, extra))
    }

    /** 画面里所有画面插槽的 id（switch 动作的 into 候选）。 */
    function sketchSlotIdsInScreen(screen) {
      const out = []
      const walk = (node) => {
        if (node === null || node === undefined || typeof node !== 'object') return
        if (String(node.type) === 'screen' && node.id) out.push(String(node.id))
        for (const child of Array.isArray(node.children) ? node.children : []) walk(child)
      }
      if (screen !== null && screen !== undefined) walk(screen.root)
      return out
    }

    // ==== src/client/capabilities/sketches/view/sketch-inspector-element.js ====
    /**
     * dsh-vibe-studio — client View：示意图检查器 · ELEMENT 段
     *
     * 元素检查器（按原语给字段 / 布局 / 数据 / 状态 / 动作）。
     * 结构迁移批次 3 起从 `sketch-inspector.js` 纯搬运而来（行为零变化）；段间靠同一 factory 作用域
     * （函数声明整体提升），不新增状态。
     */

    /** 元素的检查器（选中态）。 */
    function sketchElementInspectorVNode(editor, selected, ui) {
      const doc = editor.document
      const screen = selected.screen
      const el = selected.el
      const screenId = asString(screen.id)
      const elId = asString(el.id)
      const issues = sketchElementIssuesOf(doc, editor.issues, screenId, elId)
      const layout = isSketchObject(el.layout) ? el.layout : {}
      const data = isSketchObject(el.data) ? el.data : {}
      const states = isSketchObject(el.states) ? el.states : {}
      const actions = Array.isArray(el.actions) ? el.actions.filter((entry) => isSketchObject(entry)) : []
      const screenIds = (Array.isArray(doc.screens) ? doc.screens : []).map((entry) => asString(entry !== null && entry !== undefined ? entry.id : '')).filter((id) => id !== '')
      const parent = screen.root ? findParentOf(screen.root, elId) : null
      const isRoot = screen.root !== null && screen.root !== undefined && asString(screen.root.id) === elId
      const parentType = parent !== null && parent !== undefined && parent.parent !== undefined && parent.parent !== null ? asString(parent.parent.type) : ''
      // 尺寸 / 弹性是单值（v3）：文案按父容器方向命名（vstack 纵向 / hstack 横向）；root / zstack 说清下一步。
      const sizingCopy = sketchSizingCopy(parentType, isRoot)

      const write = (fields) => editor.setFields({ screenId, elId, fields })
      const patchLayout = (patch) => {
        const next = {}
        for (const key of Object.keys(layout)) next[key] = layout[key]
        for (const key of Object.keys(patch)) {
          if (patch[key] === undefined) delete next[key]
          else next[key] = patch[key]
        }
        write({ layout: Object.keys(next).length > 0 ? next : undefined })
      }
      const patchData = (patch) => {
        const next = {}
        for (const key of Object.keys(data)) next[key] = data[key]
        for (const key of Object.keys(patch)) {
          if (patch[key] === undefined) delete next[key]
          else next[key] = patch[key]
        }
        write({ data: Object.keys(next).length > 0 ? next : undefined })
      }
      const commitId = (value) => {
        const nextId = String(value).trim()
        if (nextId === elId) {
          ui.setters.setIdError('')
          return
        }
        if (!isSketchKebab(nextId)) {
          ui.setters.setIdError('id 必须是 kebab-case（小写字母 / 数字 / 短横线，字母开头）')
          return
        }
        ui.setters.setIdError('')
        editor.renameNode({ screenId, elId, nextId })
      }
      const commitDataFields = (value) => {
        const fields = String(value).split(',').map((entry) => entry.trim()).filter((entry) => entry !== '')
        if (fields.length === 0) {
          ui.setters.setDataFieldsError('至少写一个列名 / 字段名（逗号分隔）')
          return
        }
        ui.setters.setDataFieldsError('')
        patchData({ fields })
      }
      const commitDataSample = (value) => {
        let parsed
        try {
          parsed = JSON.parse(String(value))
        } catch (error) {
          ui.setters.setDataSampleError('sample 不是合法 JSON：' + (error !== null && typeof error === 'object' && error.message ? error.message : String(error)))
          return
        }
        if (!Array.isArray(parsed) || parsed.length === 0 || parsed.some((row) => !isSketchObject(row))) {
          ui.setters.setDataSampleError('sample 必须是非空的对象数组（键 = fields 里的字段名）')
          return
        }
        ui.setters.setDataSampleError('')
        patchData({ sample: parsed })
      }
      const commitState = (key, on) => {
        const next = {}
        for (const name of Object.keys(states)) next[name] = states[name]
        if (on) {
          const current = isSketchObject(next[key]) ? next[key] : {}
          next[key] = { label: asString(current.label) || asString(SKETCH_STATE_LABELS[key]) || key }
        } else {
          delete next[key]
        }
        write({ states: Object.keys(next).length > 0 ? next : undefined })
      }
      const commitStateLabel = (key, value) => {
        if (!isSketchObject(states[key])) return
        const next = {}
        for (const name of Object.keys(states)) next[name] = states[name]
        next[key] = { ...next[key], label: String(value) }
        write({ states: next })
      }
      const commitAction = (index, patch) => {
        const next = actions.map((entry) => ({ ...entry }))
        next[index] = { ...next[index], ...patch }
        if (next[index].do === 'close') delete next[index].target
        if (next[index].do !== 'switch') delete next[index].into
        write({ actions: next })
      }
      const removeAction = (index) => {
        const next = actions.filter((entry, cursor) => cursor !== index).map((entry) => ({ ...entry }))
        write({ actions: next.length > 0 ? next : undefined })
      }
      const addAction = () => {
        const next = actions.map((entry) => ({ ...entry }))
        const target = screenIds.find((id) => id !== screenId) || screenIds[0] || ''
        next.push({ trigger: 'click', do: 'open', target })
        write({ actions: next })
      }
      const moveBy = (delta) => {
        if (parent === null || isRoot) return
        const host = parent.parent
        const hostId = asString(host.id) === asString(screen.root.id) ? '' : asString(host.id)
        const total = Array.isArray(host.children) ? host.children.length : 0
        if (delta < 0 && parent.index <= 0) return
        if (delta > 0 && parent.index >= total - 1) return
        const index = delta > 0 ? parent.index + 2 : parent.index - 1
        editor.moveNode({ screenId, elId, hostElId: hostId, index })
      }

      const primitive = sketchPrimitiveOf(el.type)
      const variantId = sketchVariantIdOf(el)
      const variant = sketchVariantOf(el)
      const canContain = primitive !== null && primitive.canContain === true
      const nodes = []
      nodes.push(h('div', { key: 'head', className: 'vibe-sk-item-head' },
        h('span', { className: 'vibe-sk-role-tag' }, sketchTypeLabelOf(el)),
        primitive !== null ? h('span', { className: 'vibe-sk-item-id' }, primitive.name + (variant !== null ? ' · ' + variant.name : '')) : null,
        asString(el.role) === '' ? null : h('span', { className: 'vibe-sk-item-id' }, 'role=' + asString(el.role) + '（' + sketchTagNameOf(el.role) + '）'),
        h('span', { className: 'vibe-sk-item-id' }, elId),
        h('span', { className: 'vibe-sk-item-id' }, asString(screen.id)),
      ))

      if (issues.errors.length > 0 || issues.warnings.length > 0) {
        const issueNodes = []
        issues.errors.slice(0, 2).forEach((entry, index) => issueNodes.push(h('span', { key: 'ie-' + String(index), className: 'vibe-sk-field-error' }, '✘ ' + asString(entry.message))))
        issues.warnings.slice(0, 2).forEach((entry, index) => issueNodes.push(h('span', { key: 'iw-' + String(index), className: 'vibe-sk-field-hint' }, '⚠ ' + asString(entry.message))))
        nodes.push(h('div', { key: 'issues', className: 'vibe-sk-field', 'data-vibe-sk-el-issues': '' }, issueNodes))
      }

      // 主入口（R-46）：hint 放到第一屏——它是压缩树里 AI 唯一必读的语义字段。
      const copyBrief = () => {
        if (copyText(sketchElementBrief(screen.id, el), 'sketch-element.txt', 'text/plain') !== true) {
          editor.flash('复制失败：剪贴板不可用，可手动从上面的文本框复制。')
        }
      }
      nodes.push(h('div', { key: 'hint-block', className: 'vibe-sk-hint-block', 'data-vibe-sk-hint-block': '' },
        h('div', { className: 'vibe-sk-hint-title' }, '这里要什么（hint）'),
        h(SketchFieldArea, {
          key: 'f-hint',
          field: 'hint',
          label: '一句人话：谁在用、他要做什么、点了会怎样',
          value: asString(el.hint),
          rows: 4,
          onCommit: (value) => write({ hint: value }),
        }),
        h('div', { key: 'hint-foot', className: 'vibe-sk-hint-foot' },
          h('button', {
            key: 'copy',
            type: 'button',
            className: 'vibe-sk-btn',
            'data-vibe-sk-copy-hint': '',
            title: '只复制这一个元素：画面 / 元素 · 文案 · hint',
            onClick: copyBrief,
          }, '复制这条给 AI'),
          h('span', { key: 'note', className: 'vibe-sk-hint-note' }, '这段话会随压缩树一起给 AI'),
        ),
      ))
      // 其余字段收进默认折叠的分组：字段集合与改动前完全一致，只是不再一列平铺。
      const contentNodes = []
      contentNodes.push(h(SketchFieldText, {
        key: 'f-id',
        field: 'id',
        label: 'id（kebab-case，画面内唯一）',
        value: elId,
        error: ui.state.idError,
        onCommit: commitId,
      }))
      contentNodes.push(h(SketchFieldSelect, {
        key: 'f-type',
        field: 'type',
        label: 'type（原语）',
        value: asString(el.type),
        options: sketchNamedOptions(SKETCH_INSPECTOR_TYPES.map((type) => ({ value: type, name: sketchPrimitiveOf(type).name + ' · ' + type }))),
        onCommit: (value) => {
          const nextPrimitive = sketchPrimitiveOf(value)
          if (nextPrimitive === null) return
          if (nextPrimitive.canContain !== true && Array.isArray(el.children) && el.children.length > 0) {
            editor.flash('type=' + value + ' 不能装子元素：先把 children 移走，或留成 hstack / vstack / zstack。')
            return
          }
          const nextVariant = typeof nextPrimitive.defaultVariant === 'string' ? nextPrimitive.defaultVariant : ''
          const defaultTag = sketchDefaultTagOf(value, nextVariant)
          write({
            type: value,
            variant: nextVariant === '' ? undefined : nextVariant,
            role: defaultTag === '' ? undefined : defaultTag,
          })
        },
      }))
      if (primitive !== null && sketchVariantOptions(el.type).length > 0) {
        contentNodes.push(h(SketchFieldSelect, {
          key: 'f-variant',
          field: 'variant',
          label: 'variant（原语内的形态）',
          value: variantId,
          options: sketchNamedOptions(sketchVariantOptions(el.type)),
          onCommit: (value) => write({ variant: value === '' ? undefined : value }),
        }))
      }
      contentNodes.push(h(SketchFieldSelect, {
        key: 'f-role',
        field: 'role',
        label: 'role（语义标签，可空）',
        value: asString(el.role),
        options: sketchNamedOptions(sketchTagOptions().flatMap((group) => group.tags), '（不设置）'),
        onCommit: (value) => write({ role: value === '' ? undefined : value }),
      }))
      if (asString(el.type) === 'screen') {
        const slotCandidates = sketchSlotScreensOf(doc)
        contentNodes.push(h(SketchFieldSelect, {
          key: 'f-screen',
          field: 'screen',
          label: 'screen（这块区域显示哪一屏）',
          value: asString(el.screen),
          options: sketchNamedOptions(slotCandidates.map((entry) => ({ value: entry.id, name: entry.title + ' · ' + entry.id })), '（未选择）'),
          hint: '可选：' + (slotCandidates.length > 0 ? slotCandidates.map((entry) => entry.id).join(' / ') : '还没有可引用的画面（先加 window / panel / page 画面）')
            + '；点别的组件用 do=switch + into 指向这个插槽即可切换',
          onCommit: (value) => write({ screen: value === '' ? undefined : value }),
        }))
      }
      contentNodes.push(h(SketchFieldText, {
        key: 'f-label',
        field: 'label',
        label: 'label（屏幕上看到的真实文案；容器可为空）',
        value: asString(el.label),
        onCommit: (value) => write({ label: value }),
      }))
      contentNodes.push(h(SketchFieldArea, {
        key: 'f-hint',
        field: 'hint',
        label: 'hint（一句人话：这个元素是干什么的）',
        value: asString(el.hint),
        rows: 2,
        onCommit: (value) => write({ hint: value }),
      }))

      contentNodes.push(h('div', { key: 'row-em', className: 'vibe-sk-row2' },
        h(SketchFieldSelect, {
          key: 'f-emphasis',
          field: 'emphasis',
          label: 'emphasis',
          value: asString(el.emphasis) || 'normal',
          options: sketchSelectOptions(SKETCH_EMPHASIS),
          onCommit: (value) => write({ emphasis: value }),
        }),
        h('div', { key: 'f-selected', style: { display: 'flex', alignItems: 'flex-end', paddingBottom: '4px' } },
          h(SketchFieldCheck, {
            field: 'selected',
            label: 'selected（当前项）',
            checked: el.selected === true,
            onCommit: (value) => write({ selected: value === true ? true : undefined }),
          }),
        ),
      ))

      nodes.push(h('div', { key: 'row-sizing', className: 'vibe-sk-row2' },
        h(SketchFieldSelect, {
          key: 'f-sizing',
          field: 'sizing',
          label: '尺寸 / 弹性（一个元素只选一个）',
          value: sketchSizingOf(el),
          options: sizingCopy.options,
          disabled: isRoot,
          onCommit: (value) => editor.setSizing({ screenId, elId, sizing: value }),
          hint: sizingCopy.hint,
        }),
      ))
      const layoutNodes = []
      if (canContain) {
        layoutNodes.push(h('div', { key: 'row-gap', className: 'vibe-sk-row2' },
          h(SketchFieldSelect, {
            key: 'f-gap',
            field: 'gap',
            label: 'layout.gap（间距档位）',
            value: asString(layout.gap) || 'sm',
            options: sketchSelectOptions(SKETCH_GAPS),
            onCommit: (value) => patchLayout({ gap: value }),
          }),
          h(SketchFieldSelect, {
            key: 'f-justify',
            field: 'justify',
            label: 'layout.justify（主轴）',
            value: asString(layout.justify) || 'start',
            options: sketchSelectOptions(SKETCH_JUSTIFIES),
            hint: 'between = 一组贴两端（不用插 Spacer）',
            onCommit: (value) => patchLayout({ justify: value }),
          }),
        ))
        layoutNodes.push(h('div', { key: 'row-cross', className: 'vibe-sk-row2' },
          h(SketchFieldSelect, {
            key: 'f-align',
            field: 'align',
            label: 'layout.align（交叉轴）',
            value: asString(layout.align) || 'stretch',
            options: sketchSelectOptions(SKETCH_CROSS_ALIGNS),
            onCommit: (value) => patchLayout({ align: value }),
          }),
          h('div', { key: 'f-wrap', style: { display: 'flex', alignItems: 'flex-end', paddingBottom: '4px' } },
            h(SketchFieldCheck, {
              field: 'wrap',
              label: 'wrap（仅 hstack：放不下换行）',
              checked: layout.wrap === true,
              onCommit: (value) => {
                if (asString(el.type) !== 'hstack') return
                patchLayout({ wrap: value === true ? true : undefined })
              },
            }),
          ),
        ))
      }

      const dataNodes = []
      if (asString(el.type) === 'data') {
        dataNodes.push(sketchSubHead('数据形状', variantId, 'sub-data'))
        dataNodes.push(h(SketchFieldSelect, {
          key: 'f-data-shape',
          field: 'variant-data',
          label: 'variant（数据形状）',
          value: variantId,
          options: sketchNamedOptions(sketchVariantOptions('data')),
          onCommit: (value) => {
            const next = { variant: value }
            if (!isSketchObject(el.data)) next.data = JSON.parse(JSON.stringify(SKETCH_DATA_PRESETS[value] || SKETCH_DATA_PRESETS.list))
            write(next)
          },
        }))
        dataNodes.push(h(SketchFieldText, {
          key: 'f-data-fields',
          field: 'data-fields',
          label: 'data.fields（逗号分隔）',
          value: (Array.isArray(data.fields) ? data.fields : []).map((field) => asString(field)).join(', '),
          error: ui.state.dataFieldsError,
          onCommit: commitDataFields,
        }))
        dataNodes.push(h(SketchFieldArea, {
          key: 'f-data-sample',
          field: 'data-sample',
          label: 'data.sample（1~2 条真实示例，JSON 对象数组）',
          value: JSON.stringify(Array.isArray(data.sample) ? data.sample : [], null, 1),
          rows: 5,
          error: ui.state.dataSampleError,
          onCommit: commitDataSample,
        }))
      }

      const stateNodes = []
      stateNodes.push(sketchSubHead('预留状态', 'states.<key> = { label }', 'sub-states'))
      for (const key of SKETCH_STATE_KEYS) {
        if (key === 'default') continue
        const stateValue = isSketchObject(states[key]) ? states[key] : null
        stateNodes.push(h('div', { key: 'state-' + key, className: 'vibe-sk-state-row' },
          h('input', {
            type: 'checkbox',
            className: 'vibe-sk-check',
            'data-vibe-sk-field': 'states-' + key,
            checked: stateValue !== null,
            onChange: (event) => {
              const target = event !== null && event !== undefined ? event.target : null
              commitState(key, target !== null && target !== undefined && target.checked === true)
            },
          }),
          h('span', { className: 'vibe-sk-state-key' }, key),
          h('input', {
            key: 'state-label-' + key + '-' + (stateValue === null ? '' : asString(stateValue.label)),
            type: 'text',
            className: 'vibe-sk-input',
            'data-vibe-sk-field': 'states-' + key + '-label',
            defaultValue: stateValue === null ? '' : asString(stateValue.label),
            placeholder: SKETCH_STATE_LABELS[key],
            disabled: stateValue === null,
            onBlur: (event) => {
              const target = event !== null && event !== undefined ? event.target : null
              if (target !== null && target !== undefined) commitStateLabel(key, target.value)
            },
          }),
        ))
      }

      const slotIds = sketchSlotIdsInScreen(screen)
      const actionNodes = []
      actionNodes.push(sketchSubHead('动作（trigger → do → target）', String(actions.length) + ' 条', 'sub-actions'))
      actions.forEach((action, index) => {
        const targetSelect = action.do !== 'close'
          ? h(SketchFieldSelect, {
            key: 'act-target-' + String(index),
            field: 'action-target-' + String(index),
            label: 'target',
            value: asString(action.target),
            options: sketchSelectOptions(screenIds, '（选画面）'),
            onCommit: (value) => commitAction(index, { target: value }),
          })
          : null
        actionNodes.push(h('div', { key: 'act-' + String(index), className: 'vibe-sk-act-row' },
          h('div', { className: 'vibe-sk-act-top' },
            h(SketchFieldSelect, {
              key: 'act-trigger-' + String(index),
              field: 'action-trigger-' + String(index),
              label: 'trigger',
              value: asString(action.trigger),
              options: sketchSelectOptions(SKETCH_TRIGGERS),
              onCommit: (value) => commitAction(index, { trigger: value }),
            }),
            h(SketchFieldSelect, {
              key: 'act-do-' + String(index),
              field: 'action-do-' + String(index),
              label: 'do',
              value: asString(action.do),
              options: sketchSelectOptions(SKETCH_DOINGS),
              onCommit: (value) => commitAction(index, { do: value }),
            }),
          ),
          targetSelect,
          action.do === 'switch'
            ? h(SketchFieldSelect, {
              key: 'act-into-' + String(index),
              field: 'action-into-' + String(index),
              label: 'into（被切换的插槽）',
              value: asString(action.into),
              options: sketchNamedOptions(slotIds.map((id) => ({ value: id, name: id })), slotIds.length > 0 ? '（选插槽）' : '（本画面还没有画面插槽）'),
              onCommit: (value) => commitAction(index, { into: value === '' ? undefined : value }),
            })
            : null,
          h(SketchFieldText, {
            key: 'act-note-' + String(index),
            field: 'action-note-' + String(index),
            label: 'note（可选）',
            value: asString(action.note),
            onCommit: (value) => commitAction(index, { note: value === '' ? undefined : value }),
          }),
          h('button', {
            type: 'button',
            className: 'vibe-sk-btn vibe-sk-btn--danger',
            'data-vibe-sk-action-remove': String(index),
            onClick: () => removeAction(index),
          }, '删除动作'),
        ))
      })
      actionNodes.push(h('div', { key: 'act-add', className: 'vibe-sk-actions' },
        h('button', { type: 'button', className: 'vibe-sk-btn', 'data-vibe-sk-action-add': '', onClick: addAction }, '＋ 加动作'),
      ))

      // 折叠分组（默认收起）：内容 / 布局（仅容器）/ 数据（仅数据块）/ 状态 / 动作
      nodes.push(sketchFoldNode('content', '内容（id / type / label / role / 强调）', contentNodes.length, contentNodes))
      if (layoutNodes.length > 0) nodes.push(sketchFoldNode('layout', '布局（gap / justify / align / wrap）', layoutNodes.length, layoutNodes))
      if (dataNodes.length > 0) nodes.push(sketchFoldNode('data', '数据（字段 + 示例行）', dataNodes.length, dataNodes))
      nodes.push(sketchFoldNode('states', '状态（空 / 加载中 / 错误 / 禁用）', stateNodes.length, stateNodes))
      nodes.push(sketchFoldNode('actions', '动作（trigger → do → target）', actionNodes.length, actionNodes))

      nodes.push(h('div', { key: 'move', className: 'vibe-sk-actions' },
        h('button', {
          type: 'button',
          className: 'vibe-sk-btn',
          'data-vibe-sk-move-up': '',
          disabled: parent === null || isRoot || parent.index <= 0,
          title: '在同容器里上移一位（拖拽的键盘替代路径）',
          onClick: () => moveBy(-1),
        }, '↑ 上移'),
        h('button', {
          type: 'button',
          className: 'vibe-sk-btn',
          'data-vibe-sk-move-down': '',
          disabled: parent === null || isRoot || parent.index >= (Array.isArray(parent.parent.children) ? parent.parent.children.length : 0) - 1,
          title: '在同容器里下移一位（拖拽的键盘替代路径）',
          onClick: () => moveBy(1),
        }, '↓ 下移'),
        h('button', {
          type: 'button',
          className: 'vibe-sk-btn vibe-sk-btn--danger',
          'data-vibe-sk-remove-el': '',
          disabled: isRoot,
          title: isRoot ? '画面 root 不能删' : '删除这个元素（可从撤销里恢复）',
          onClick: () => editor.removeNode({ screenId, elId }),
        }, '删除元素'),
      ))

      return h('div', { className: 'vibe-sk-inspector', 'data-vibe-sk-inspector': 'element' }, nodes)
    }

    // ==== src/client/capabilities/sketches/view/sketch-inspector-screen.js ====
    /**
     * dsh-vibe-studio — client View：示意图检查器 · SCREEN 段
     *
     * 画面与草图级检查器（尺寸 / 入口 / 元信息）。
     * 结构迁移批次 3 起从 `sketch-inspector.js` 纯搬运而来（行为零变化）；段间靠同一 factory 作用域
     * （函数声明整体提升），不新增状态。
     */

    /**
     * 折叠分组（R-46 / 提案 0041）：用原生 `<details>`（浏览器自带展开状态与键盘可达性），
     * 默认收起；标题常驻并带字段数徽标，避免「藏起来的字段像丢了」。
     */
    function sketchFoldNode(id, title, count, children) {
      return h('details', { key: 'fold-' + id, className: 'vibe-sk-fold', 'data-vibe-sk-fold': id },
        h('summary', { className: 'vibe-sk-fold-head', 'data-vibe-sk-fold-head': id },
          h('span', { className: 'vibe-sk-fold-title' }, title),
          h('span', { className: 'vibe-sk-fold-count' }, String(count)),
        ),
        h('div', { className: 'vibe-sk-fold-body' }, children),
      )
    }

    /** 画面 / 草图的检查器（未选中元素时）。 */
    function sketchScreenInspectorVNode(editor, ui) {
      const doc = editor.document
      const activeScreen = sketchActiveScreenOf(editor)
      const style = isSketchObject(doc.style) ? doc.style : {}
      const accent = isSketchObject(style.accent) ? style.accent : {}
      const screens = Array.isArray(doc.screens) ? doc.screens.filter((entry) => isSketchObject(entry)) : []
      const nodes = []

      const commitDocName = (value) => {
        const next = String(value).trim()
        if (!isSketchKebab(next)) {
          ui.setters.setDocNameError('name 必须是 kebab-case（同时是文件名）')
          return
        }
        ui.setters.setDocNameError('')
        editor.setMeta({ name: next })
      }
      const commitMeta = (fields) => editor.setMeta(fields)
      const commitAccent = (patch) => {
        const next = { ...accent, ...patch }
        for (const key of Object.keys(next)) {
          if (next[key] === undefined) delete next[key]
        }
        commitMeta({ accent: Object.keys(next).length > 0 ? next : undefined })
      }

      nodes.push(sketchSubHead('草图（顶层字段）', asString(doc.name), 'sub-doc'))
      nodes.push(h(SketchFieldText, {
        key: 'd-title',
        field: 'doc-title',
        label: 'title（人读的名字）',
        value: asString(doc.title),
        onCommit: (value) => commitMeta({ title: value }),
      }))
      nodes.push(h(SketchFieldText, {
        key: 'd-name',
        field: 'doc-name',
        label: 'name（kebab-case，同时是文件名）',
        value: asString(doc.name),
        error: ui.state.docNameError,
        onCommit: commitDocName,
      }))
      nodes.push(h('div', { key: 'd-style', className: 'vibe-sk-row2' },
        h(SketchFieldSelect, {
          key: 'd-density',
          field: 'doc-density',
          label: 'style.density',
          value: asString(style.density),
          options: sketchSelectOptions(['compact', 'comfortable', 'spacious']),
          onCommit: (value) => commitMeta({ density: value }),
        }),
        h(SketchFieldSelect, {
          key: 'd-radius',
          field: 'doc-radius',
          label: 'style.radius',
          value: asString(style.radius),
          options: sketchSelectOptions(['sharp', 'soft', 'round']),
          onCommit: (value) => commitMeta({ radius: value }),
        }),
      ))
      nodes.push(h(SketchFieldText, {
        key: 'd-accent',
        field: 'doc-accent',
        label: 'style.accent.hue（主色语义，如「蓝」）',
        value: asString(accent.hue),
        onCommit: (value) => commitAccent({ hue: value === '' ? undefined : value }),
      }))
      nodes.push(h(SketchFieldText, {
        key: 'd-accent-usage',
        field: 'doc-accent-usage',
        label: 'style.accent.usage（主色用在哪）',
        value: asString(accent.usage),
        onCommit: (value) => commitAccent({ usage: value === '' ? undefined : value }),
      }))
      nodes.push(h(SketchFieldArea, {
        key: 'd-reference',
        field: 'doc-reference',
        label: 'style.reference（一句风格参考）',
        value: asString(style.reference),
        rows: 2,
        onCommit: (value) => commitMeta({ reference: value }),
      }))

      if (activeScreen === null) {
        nodes.push(sketchSubHead('当前画面', null, 'sub-screen-none'))
        nodes.push(h('div', { key: 'no-screen', className: 'vibe-sk-inspector-hint' }, '没有当前画面：在左栏画面列表里选一屏，或用下面「新增画面」。'))
      } else {
        const screenId = asString(activeScreen.id)
        const writeScreen = (fields) => editor.setScreenFields({ screenId, fields })
        const stateTargets = screens.filter((entry) => asString(entry.type) !== 'state').map((entry) => asString(entry.id))
        nodes.push(sketchSubHead('当前画面', asString(activeScreen.type) + ' · ' + screenId, 'sub-screen'))
        nodes.push(h(SketchFieldText, {
          key: 's-title',
          field: 'screen-title',
          label: 'title',
          value: asString(activeScreen.title),
          onCommit: (value) => writeScreen({ title: value }),
        }))
        nodes.push(h(SketchFieldArea, {
          key: 's-intent',
          field: 'screen-intent',
          label: 'intent（一句话：这个画面解决什么）',
          value: asString(activeScreen.intent),
          rows: 2,
          onCommit: (value) => writeScreen({ intent: value }),
        }))
        nodes.push(h(SketchFieldSelect, {
          key: 's-size',
          field: 'screen-size',
          label: 'size（画布档位）',
          value: asString(activeScreen.size) || 'md',
          options: sketchSelectOptions(SKETCH_SCREEN_SIZES),
          onCommit: (value) => writeScreen({ size: value }),
        }))
        if (activeScreen.type === 'popover') {
          nodes.push(h(SketchFieldText, {
            key: 's-anchor',
            field: 'screen-anchor',
            label: 'anchor（"画面id/元素id"）',
            value: asString(activeScreen.anchor),
            hint: '预览时按这个元素的实际位置 + placement 定位弹层',
            onCommit: (value) => writeScreen({ anchor: String(value).trim() }),
          }))
          nodes.push(h(SketchFieldSelect, {
            key: 's-placement',
            field: 'screen-placement',
            label: 'placement',
            value: asString(activeScreen.placement) || 'bottom-start',
            options: sketchSelectOptions(SKETCH_PLACEMENTS),
            onCommit: (value) => writeScreen({ placement: value }),
          }))
        }
        if (activeScreen.type === 'state') {
          nodes.push(h(SketchFieldSelect, {
            key: 's-target',
            field: 'screen-target',
            label: 'target（被变体的画面）',
            value: asString(activeScreen.target),
            options: sketchSelectOptions(stateTargets, '（选画面）'),
            onCommit: (value) => writeScreen({ target: value }),
          }))
          nodes.push(h(SketchFieldSelect, {
            key: 's-state',
            field: 'screen-state',
            label: 'state',
            value: asString(activeScreen.state) || 'empty',
            options: sketchSelectOptions(SKETCH_STATE_KEYS),
            onCommit: (value) => writeScreen({ state: value }),
          }))
          nodes.push(h(SketchFieldText, {
            key: 's-applyto',
            field: 'screen-applyto',
            label: 'applyTo（元素 id，逗号分隔）',
            value: (Array.isArray(activeScreen.applyTo) ? activeScreen.applyTo : []).map((id) => asString(id)).join(', '),
            error: ui.state.applyToError,
            hint: '这些元素必须在 target 画面里声明了同名 states.<state>',
            onCommit: (value) => {
              const list = String(value).split(',').map((entry) => entry.trim()).filter((entry) => entry !== '')
              ui.setters.setApplyToError(list.length === 0 ? 'state 画面至少要声明一个 applyTo 元素 id' : '')
              writeScreen({ applyTo: list })
            },
          }))
        }
        nodes.push(h('div', { key: 's-actions', className: 'vibe-sk-actions' },
          h('button', {
            type: 'button',
            className: 'vibe-sk-btn',
            'data-vibe-sk-set-entry': '',
            disabled: asString(doc.entry) === screenId,
            title: '预览从这个画面开始',
            onClick: () => editor.setEntry(screenId),
          }, asString(doc.entry) === screenId ? '★ 当前 entry' : '设为 entry'),
          h('button', {
            type: 'button',
            className: 'vibe-sk-btn vibe-sk-btn--danger',
            'data-vibe-sk-remove-screen': '',
            disabled: screens.length <= 1,
            title: screens.length <= 1 ? '至少保留一个画面' : '删除这个画面（可从撤销里恢复）',
            onClick: () => editor.removeScreen(screenId),
          }, '删除画面'),
        ))
      }

      nodes.push(sketchSubHead('新增画面', '六型', 'sub-add-screen'))
      nodes.push(h('div', { key: 'add-row', className: 'vibe-sk-row2' },
        h(SketchFieldSelect, {
          key: 'add-type',
          field: 'screen-new-type',
          label: 'type',
          value: ui.state.newScreenType,
          options: sketchSelectOptions(SKETCH_SCREEN_TYPES),
          onCommit: (value) => ui.setters.setNewScreenType(value),
        }),
        h(SketchFieldText, {
          key: 'add-title',
          field: 'screen-new-title',
          label: 'title（可留空）',
          value: ui.state.newScreenTitle,
          onCommit: (value) => ui.setters.setNewScreenTitle(value),
        }),
      ))
      nodes.push(h('div', { key: 'add-btn', className: 'vibe-sk-actions' },
        h('button', {
          type: 'button',
          className: 'vibe-sk-btn',
          'data-vibe-sk-add-screen-confirm': '',
          onClick: () => {
            const changed = editor.addScreen({
              type: ui.state.newScreenType,
              title: ui.state.newScreenTitle,
              target: asString(doc.entry),
            })
            if (changed === true) ui.setters.setNewScreenTitle('')
          },
        }, '＋ 新增画面'),
        h('span', { className: 'vibe-sk-field-hint' }, '新增画面不会自动改 entry；state 画面会自动指向当前 entry。'),
      ))

      return h('div', { className: 'vibe-sk-inspector', 'data-vibe-sk-inspector': 'screen' }, nodes)
    }

    // ==== src/client/capabilities/sketches/view/sketch-inspector.js ====
    /**
     * dsh-vibe-studio — sketches 能力 View：右栏检查器
     *
     * 三种形态：
     * - 未选中元素 → 草图字段（`setMeta`：title / name / style.density / radius / accent / reference）
     *   + 当前画面字段（`setScreenFields`：title / intent / size / popover anchor·placement / state target·state·applyTo）
     *   + 画面动作（设为 entry / 删除画面 / 新增画面）；
     * - 选中元素 → id（kebab 校验，非法就地提示）、type（原语）、variant（原语内变体）、role（可选语义标签）、
     *   screen（仅画面插槽：显示哪一屏）、
     *   label / hint / emphasis / selected、layout（size / fill；容器另有 gap / justify / align / wrap）、
     *   data（仅 type=data：fields / sample JSON）、states（default 之外四个）、
     *   actions（trigger / do / target / note，可增删）、上移下移、删除元素；
     * - 预览模式 → 只给一句「这里不编辑」。
     *
     * 写入只经 editor 的动作（`setFields` / `setSizing` / `renameNode` / `setScreenFields` / `setMeta` / …），
     * View 从不直接改 document 对象。文本类字段用 defaultValue + onBlur / Enter 提交（避免每敲一个字压一次撤销栈），
     * select / checkbox 立即提交。
     */

    /**
     * 结构迁移批次 3 起本文件只留 `SketchInspector` 四态装配；字段控件 / 元素检查器 / 画面检查器
     * 分别在 `sketch-inspector-fields.js` / `sketch-inspector-element.js` / `sketch-inspector-screen.js`。
     */

    /** 右栏检查器：没有打开草图 / 预览模式 / 选中元素 / 未选中（画面 + 草图字段）四态。 */
    function SketchInspector(props) {
      const editor = sketchSafeEditor(props.editor)
      const [idError, setIdError] = useState('')
      const [docNameError, setDocNameError] = useState('')
      const [dataFieldsError, setDataFieldsError] = useState('')
      const [dataSampleError, setDataSampleError] = useState('')
      const [applyToError, setApplyToError] = useState('')
      const [newScreenType, setNewScreenType] = useState('window')
      const [newScreenTitle, setNewScreenTitle] = useState('')

      const ui = {
        state: { idError, docNameError, dataFieldsError, dataSampleError, applyToError, newScreenType, newScreenTitle },
        setters: {
          setIdError,
          setDocNameError,
          setDataFieldsError,
          setDataSampleError,
          setApplyToError,
          setNewScreenType,
          setNewScreenTitle,
        },
      }

      if (editor.document === null) {
        return h('div', { className: 'vibe-sk-inspector', 'data-vibe-sk-inspector': 'empty' },
          h('div', { className: 'vibe-sk-inspector-hint' }, '没有打开草图：先在清单里选一份，或新建 / 导入 JSON。'),
        )
      }
      if (editor.mode === SKETCH_MODE_PREVIEW) {
        return h('div', { className: 'vibe-sk-inspector', 'data-vibe-sk-inspector': 'preview' },
          h('div', { className: 'vibe-sk-inspector-hint' }, '预览模式：这里不编辑。切回「编辑」可以改元素语义 / 数据 / 状态 / 动作。'),
          h('div', { className: 'vibe-sk-inspector-hint' }, '预览里点带 click / submit 动作的元素会弹层或跳转；Esc 或点遮罩关层。'),
        )
      }
      const selected = sketchSelectedOf(editor)
      if (selected !== null) return sketchElementInspectorVNode(editor, selected, ui)
      return sketchScreenInspectorVNode(editor, ui)
    }

    // ==== src/client/capabilities/sketches/view/sketch-help.js ====
    /**
     * dsh-vibe-studio — sketches 能力 View：帮助弹窗（由原语注册表派生，不手写词表）
     *
     * 组件库只有有限的几个原语（每个原语带若干变体）+ 24 个可选语义标签；新用户看不出
     * `type` / `variant` / `role` 的分工，所以这里给两张表：
     *   1. 原语与变体：`type` 决定怎么画（HStack / VStack / Text / Control / Data …）；
     *   2. 语义标签：`role` 只回答「这个元素是干什么的」，可空。
     * 词表与文案的唯一实现源是 model/sketch-elements.js（INV-1）；本文件只做展示。
     *
     * 弹窗由页壳（`sketch-panel.js`）用 `helpOpen` 状态控制；本文件不取数、不写盘、不碰 DOM 事件。
     */

    /**
     * 原语帮助：按原语分组列出 `type`、中文名、一句用处与变体。
     * @returns {Array<{ group: string, label: string, entries: Array<{ type: string, name: string, use: string, variants: Array<{ id: string, name: string }> }> }>}
     */
    function sketchHelpGroups() {
      return sketchPaletteGroups().map((group) => ({
        group: group.group,
        label: group.label,
        entries: group.types.map((type) => {
          const primitive = sketchPrimitiveOf(type)
          const variants = Object.keys(primitive.variants).map((id) => ({ id, name: primitive.variants[id].name }))
          return {
            type,
            name: primitive.name,
            use: primitive.canContain ? primitive.defaultHint : primitive.defaultHint,
            variants,
          }
        }),
      }))
    }

    /**
     * 语义标签帮助：按标签分组列出 `role`、中文名与一句用处。
     * @returns {Array<{ group: string, label: string, entries: Array<{ role: string, name: string, use: string }> }>}
     */
    function sketchHelpTags() {
      return Object.keys(SKETCH_TAG_GROUPS).map((group) => ({
        group,
        label: SKETCH_PRIMITIVE_GROUPS[group] || group,
        entries: SKETCH_TAG_GROUPS[group].map((entry) => ({ role: entry.id, name: entry.name, use: entry.use })),
      }))
    }

    /** 帮助弹窗：遮罩 + 可滚动内容（原语表 + 语义标签表）；点遮罩 / 「关闭」都走 onClose。 */
    function SketchHelpDialog(props) {
      const onClose = props !== null && props !== undefined && typeof props.onClose === 'function' ? props.onClose : sketchNoop
      const groups = sketchHelpGroups()
      const tagGroups = sketchHelpTags()
      const primitiveCount = groups.reduce((sum, group) => sum + group.entries.length, 0)
      const tagCount = tagGroups.reduce((sum, group) => sum + group.entries.length, 0)
      const stop = (event) => {
        if (event !== null && event !== undefined && typeof event.stopPropagation === 'function') event.stopPropagation()
      }
      return h('div', { className: 'vibe-sk-mask', 'data-vibe-sk-help-dialog': '', onClick: onClose },
        h('div', {
          className: 'vibe-sk-dialog vibe-sk-help',
          role: 'dialog',
          'aria-modal': 'true',
          'aria-label': '组件帮助',
          onClick: stop,
        },
          h('h3', { className: 'vibe-sk-dialog-title' }, '组件帮助 · ' + String(primitiveCount) + ' 个原语 / ' + String(tagCount) + ' 个语义标签'),
          h('p', { className: 'vibe-sk-dialog-body' },
            '元素 = type（怎么画）+ variant（哪种形态）+ role（干什么用，可空）。type 只有 11 个；需要别的形态时先看变体，别急着造新组件。label 写屏幕上真实看到的文案，hint 写它在这里干什么。'),
          h('div', { className: 'vibe-sk-help-body', 'data-vibe-sk-help-body': '' },
            h('h4', { className: 'vibe-sk-help-section-title' }, '原语与变体（type / variant）'),
            groups.map((group) => h('section', { key: group.group, className: 'vibe-sk-help-group', 'data-vibe-sk-help-group': group.group },
              h('h4', { className: 'vibe-sk-help-group-title' }, group.label + '（' + String(group.entries.length) + '）'),
              h('table', { className: 'vibe-sk-help-table' },
                h('thead', null,
                  h('tr', null,
                    h('th', null, '原语（type）'),
                    h('th', null, '中文名'),
                    h('th', null, '用处'),
                    h('th', null, '变体（variant）'),
                  ),
                ),
                h('tbody', null,
                  group.entries.map((entry) => h('tr', { key: entry.type, className: 'vibe-sk-help-row', 'data-vibe-sk-help-type': entry.type },
                    h('td', { className: 'vibe-sk-help-role' }, entry.type),
                    h('td', { className: 'vibe-sk-help-name' }, entry.name),
                    h('td', { className: 'vibe-sk-help-use' }, entry.use),
                    h('td', { className: 'vibe-sk-help-use' }, entry.variants.length > 0 ? entry.variants.map((variant) => variant.id + '（' + variant.name + '）').join(' · ') : '—'),
                  )),
                ),
              ),
            )),
            h('h4', { className: 'vibe-sk-help-section-title' }, '语义标签（role，可空）'),
            tagGroups.map((group) => h('section', { key: 'tag-' + group.group, className: 'vibe-sk-help-group', 'data-vibe-sk-help-group': 'tag-' + group.group },
              h('h4', { className: 'vibe-sk-help-group-title' }, group.label + ' · ' + group.group + '（' + String(group.entries.length) + '）'),
              h('table', { className: 'vibe-sk-help-table' },
                h('thead', null,
                  h('tr', null,
                    h('th', null, '标签（role）'),
                    h('th', null, '中文名'),
                    h('th', null, '用处'),
                  ),
                ),
                h('tbody', null,
                  group.entries.map((entry) => h('tr', { key: entry.role, className: 'vibe-sk-help-row', 'data-vibe-sk-help-role': entry.role },
                    h('td', { className: 'vibe-sk-help-role' }, entry.role),
                    h('td', { className: 'vibe-sk-help-name' }, entry.name),
                    h('td', { className: 'vibe-sk-help-use' }, entry.use),
                  )),
                ),
              ),
            )),
          ),
          h('div', { className: 'vibe-sk-dialog-actions' },
            h('button', { type: 'button', className: buttonClass(), 'data-vibe-sk-help-close': '', onClick: onClose }, '关闭'),
          ),
        ),
      )
    }

    // ==== src/client/capabilities/sketches/view/sketch-panel-catalog.js ====
    /**
     * dsh-vibe-studio — client View：示意图页壳 · CATALOG 段
     *
     * 清单视图：时间描述 / 列表行 / 导入对话框 / 项目行 / 草图目录。
     * 结构迁移批次 3 起从 `sketch-panel.js` 纯搬运而来（行为零变化）；段间靠同一 factory 作用域
     * （函数声明整体提升），不新增状态（拖拽共享 ref 仍由页壳创建并传下去）。
     */

    /** 本地时间描述：坏值回落原串（不因为一个坏 updatedAt 让整行不可读）。 */
    function sketchTimeText(value) {
      const text = asString(value)
      if (text === '') return '—'
      if (typeof Date === 'function') {
        const date = new Date(text)
        const time = typeof date.getTime === 'function' ? date.getTime() : Number.NaN
        if (!Number.isNaN(time)) {
          try {
            return date.toLocaleString()
          } catch {
            return text
          }
        }
      }
      return text
    }

    /** 清单行：title / id / 画面数 / updatedAt；坏文件标红「无法解析」。 */
    function sketchListRowVNode(editor, summary) {
      const id = asString(summary.id)
      const bad = summary.invalid === true
      const screens = Number.isInteger(summary.screens) ? summary.screens : 0
      return h('button', {
        key: 'row-' + id,
        type: 'button',
        className: 'vibe-sk-catalog-row',
        'data-vibe-sk-list-id': id,
        'data-bad': bad ? 'true' : 'false',
        title: bad ? (asString(summary.invalidMessage) || '这份文件不是合法 JSON') : '打开 ' + id + '.json',
        onClick: () => editor.openSketch(id),
      },
        h('span', { className: 'vibe-sk-catalog-main' },
          h('span', { className: 'vibe-sk-catalog-title' }, asString(summary.title) || id),
          h('span', { className: 'vibe-sk-catalog-meta' },
            h('span', null, id + '.json'),
            h('span', null, String(screens) + ' 屏'),
            h('span', null, sketchTimeText(summary.updatedAt)),
          ),
        ),
        bad ? h('span', { className: 'vibe-sk-catalog-bad' }, '无法解析') : null,
      )
    }

    /** 导入 JSON 对话框（textarea + 载入；错误就地显示，不改页面上别的东西）。 */
    function SketchImportDialog(props) {
      return h('div', { className: 'vibe-sk-mask', 'data-vibe-sk-import-dialog': '' },
        h('div', { className: 'vibe-sk-dialog' },
          h('h3', { className: 'vibe-sk-dialog-title' }, '导入 ui-sketch JSON'),
          h('p', { className: 'vibe-sk-dialog-body' },
            '粘贴 AI 产出的 ' + SKETCH_FORMAT + ' JSON；载入后**不会立即写盘** —— 只有点顶栏「保存」才会写项目内 ' + SKETCH_STORE_DIR + '/。'),
          h('textarea', {
            className: 'vibe-sk-textarea',
            style: { minHeight: '260px' },
            'data-vibe-sk-import-text': '',
            placeholder: '把 ui-sketch JSON 粘贴到这里…（也支持直接粘贴整份文件内容）',
            spellCheck: false,
            value: props.value,
            onChange: (event) => {
              const target = event !== null && event !== undefined ? event.target : null
              if (target !== null && target !== undefined) props.onChange(String(target.value))
            },
            onKeyDown: (event) => {
              if (event !== null && event !== undefined && event.key === 'Escape') props.onCancel()
            },
          }),
          props.error === '' ? null : h('div', { className: 'vibe-sk-field-error', 'data-vibe-sk-import-error': '' }, props.error),
          h('div', { className: 'vibe-sk-dialog-actions' },
            h('button', { type: 'button', className: buttonClass(), 'data-vibe-sk-import-cancel': '', onClick: props.onCancel }, '取消'),
            h('button', { type: 'button', className: buttonClass('primary'), 'data-vibe-sk-import-confirm': '', onClick: props.onConfirm }, '载入'),
          ),
        ),
      )
    }

    /** 项目行（还没选项目时）：点一行 = 选这个项目，之后进它的草图清单。 */
    function sketchProjectRowVNode(project, onSelect) {
      const path = asString(project.path)
      const name = asString(project.displayName) || asString(project.dirName) || path
      return h('button', {
        key: 'project-' + path,
        type: 'button',
        className: 'vibe-sk-project-row',
        'data-vibe-sk-project': path,
        title: '打开 ' + path,
        onClick: () => onSelect(path),
      },
        h('span', { className: 'vibe-sk-project-main' },
          h('span', { className: 'vibe-sk-project-name' }, name),
          h('span', { className: 'vibe-sk-project-path' }, path),
        ),
        h('span', { className: 'vibe-sk-project-meta' }, asString(project.stateLabel)),
      )
    }

    /**
     * 清单视图（没有打开文档时）：页头带同一个「项目 · 草图」选中器，没选项目时先给项目列表。
     * 入口不再是「项目工作台 → 界面示意图」二级页（v0.37.0 / R-51 / 提案 0046）。
     */
    function sketchCatalogVNode(editor, ui) {
      const projectPath = asString(ui.projectPath)
      const projectName = asString(ui.projectName) || projectPath
      const projects = Array.isArray(ui.projects) ? ui.projects : []
      const hasProject = projectPath !== ''
      const list = editor.list
      const sketches = Array.isArray(list.sketches) ? list.sketches : []
      const actions = []
      if (hasProject) {
        actions.push(
          h('button', { key: 'refresh', type: 'button', className: buttonClass(), 'data-vibe-sk-refresh': '', title: '重读项目内 ' + SKETCH_STORE_DIR + '/ 的清单', onClick: () => editor.reloadList() }, '刷新'),
          h('button', { key: 'new', type: 'button', className: buttonClass(), 'data-vibe-sk-new': '', title: '新建一份空白草图（只到内存；点保存才落盘）', onClick: () => editor.newSketch() }, '新建空白草图'),
          h('button', { key: 'import', type: 'button', className: buttonClass('primary'), 'data-vibe-sk-import': '', title: '粘贴 AI 产出的 ui-sketch JSON', onClick: ui.onImport }, '导入 JSON'),
        )
      }
      actions.push(
        h('button', { key: 'help', type: 'button', className: buttonClass(), 'data-vibe-sk-help': '', title: '组件帮助：每个组件的中文名与用处', onClick: ui.onHelp }, '帮助'),
      )

      const header = h('div', { className: 'vibe-head' },
        h('div', { className: 'vibe-heading' },
          h('h2', { className: 'vibe-title' }, SKETCH_TEXT.title),
          h('p', { className: 'vibe-subtitle' }, SKETCH_TEXT.subtitle),
          hasProject ? h('p', { className: 'vibe-meta' }, '项目：' + projectName + ' · ' + projectPath) : null,
        ),
        h('div', { className: 'vibe-actions' }, sketchSwitcherVNode(editor, projectName, ui), actions),
      )

      let body
      if (!hasProject) {
        if (projects.length === 0) {
          body = h('div', { className: 'vibe-empty', 'data-vibe-sk-no-project': '' },
            h('p', { className: 'vibe-empty-title' }, '先选一个项目'),
            h('p', { className: 'vibe-empty-body' },
              '界面示意图存在项目目录的 ' + SKETCH_STORE_DIR + '/ 下，所有读写都按项目路径走 host 路由；现在还没有可选的项目。'),
            typeof ui.onRefreshProjects === 'function'
              ? h('div', { className: 'vibe-empty-actions' },
                h('button', { type: 'button', className: buttonClass(), 'data-vibe-sk-refresh-projects': '', onClick: ui.onRefreshProjects }, '刷新项目清单'))
              : null,
          )
        } else {
          body = h('div', null,
            h('p', { className: 'vibe-sk-note', style: { marginBottom: '10px' } },
              '选一个项目：示意图从它的 ' + SKETCH_STORE_DIR + '/ 读取，保存也只写那里。'),
            h('div', { className: 'vibe-sk-projects', 'data-vibe-sk-projects': String(projects.length) },
              projects.map((project) => sketchProjectRowVNode(project, ui.onSelectProject)),
            ),
          )
        }
      } else if (list.status === 'loading' && sketches.length === 0) {
        body = h('div', { className: 'vibe-loading', role: 'status', 'aria-live': 'polite' }, '正在读取界面示意图…')
      } else if (list.error !== null && list.error !== undefined) {
        body = h('div', null,
          h(ErrorBox, { error: list.error, title: '读不到界面示意图清单', fallback: '读取界面示意图清单失败。' }),
          h('div', { className: 'vibe-footer' },
            h('button', { type: 'button', className: buttonClass('primary'), onClick: () => editor.reloadList() }, '重试'),
          ),
        )
      } else if (sketches.length === 0) {
        body = h('div', { className: 'vibe-empty', 'data-vibe-sk-empty': '' },
          h('p', { className: 'vibe-empty-title' }, '还没有界面示意图'),
          h('p', { className: 'vibe-empty-body' }, SKETCH_TEXT.empty),
          h('div', { className: 'vibe-empty-actions' },
            h('button', { type: 'button', className: buttonClass('primary'), 'data-vibe-sk-new': '', onClick: () => editor.newSketch() }, '新建空白草图'),
            h('button', { type: 'button', className: buttonClass(), 'data-vibe-sk-import': '', onClick: ui.onImport }, '导入 JSON'),
          ),
        )
      } else {
        body = h('div', null,
          h('ul', { className: 'vibe-sk-catalog', 'data-vibe-sk-catalog': String(sketches.length) },
            sketches.map((summary) => h('li', { key: 'li-' + asString(summary.id), style: { listStyle: 'none' } }, sketchListRowVNode(editor, summary))),
          ),
          h('p', { className: 'vibe-sk-note', style: { marginTop: '12px' } }, SKETCH_TEXT.saveHint),
        )
      }

      // 清单视图也可能承载「打开某份失败 / 正在打开」的反馈（doc 仍是 null，进不了编辑器页壳）
      const item = editor.item
      const openBanners = []
      if (isSketchObject(item.invalid)) {
        openBanners.push(h(ErrorBox, {
          key: 'open-invalid',
          error: { message: asString(item.invalid.message) || '这份文件不是合法 JSON。', code: 'SKETCH_INVALID' },
          title: '这份草图打不开',
          fallback: '坏 JSON / 结构不对。',
        }))
        openBanners.push(h('div', { key: 'open-invalid-hint', className: 'vibe-sk-banner', 'data-tone': 'warn', 'data-vibe-sk-invalid': '' },
          h('div', { className: 'vibe-sk-banner-main' },
            h('div', null, '这份文件不是合法 JSON / 结构不对：修好文件后点「刷新」重试，或把这份文件从项目里删掉。'),
          ),
        ))
      } else if (item.status === 'error' && item.error !== null && item.error !== undefined) {
        openBanners.push(h(ErrorBox, { key: 'open-error', error: item.error, title: '打开这份草图失败', fallback: '读取界面示意图失败。' }))
      } else if (item.status === 'loading') {
        openBanners.push(h('div', { key: 'opening', className: 'vibe-loading', role: 'status' }, '正在打开草图…'))
      }

      return h('div', { className: 'vibe-sk-view', 'data-vibe-sk-view': 'catalog' },
        header,
        h('div', { className: 'vibe-body' }, openBanners.length > 0 ? h('div', null, openBanners, body) : body),
      )
    }

    // ==== src/client/capabilities/sketches/view/sketch-panel-topbar.js ====
    /**
     * dsh-vibe-studio — client View：示意图页壳 · TOPBAR 段
     *
     * 下拉菜单与顶栏：切换器（项目 · 草图）/ 更多菜单 / 横幅。
     * 结构迁移批次 3 起从 `sketch-panel.js` 纯搬运而来（行为零变化）；段间靠同一 factory 作用域
     * （函数声明整体提升），不新增状态（拖拽共享 ref 仍由页壳创建并传下去）。
     */

    /** 下拉里的分隔线（菜单小组之间）。 */
    function sketchMenuSeparator(key) {
      return h('div', { key, className: 'vibe-sk-menu-sep', role: 'separator' })
    }

    /** 下拉里的一行按钮：attrs 里的数据属性 / disabled / title 由调用方给（key 另传，避免和属性混在一起）。 */
    function sketchMenuItem(key, attrs, children, onClick) {
      const props = { key, type: 'button', className: 'vibe-sk-menu-item', onClick }
      for (const name of Object.keys(attrs)) props[name] = attrs[name]
      return h('button', props, children)
    }

    /** 下拉菜单外壳：挂在 .vibe-sk-menuhost 里绝对定位；点菜单内部不让事件冒到「点外面就收起」的监听上。 */
    function sketchMenuVNode(name, children) {
      return h('div', {
        className: 'vibe-sk-menu',
        role: 'menu',
        'aria-label': name === SKETCH_TOP_MENU_SKETCH ? '切换草图' : '更多操作',
        'data-vibe-sk-menu': name,
        onClick: (event) => {
          if (event !== null && event !== undefined && typeof event.stopPropagation === 'function') event.stopPropagation()
        },
      }, children)
    }

    /** 切换器标签主行（无文档时只有项目；有文档时「项目 · 草图标题」）。 */
    function sketchSwitcherLabelOf(editor, projectName) {
      const doc = editor.document
      if (doc === null) return asString(projectName) === '' ? '选择项目' : asString(projectName)
      const title = asString(doc.title) || asString(doc.name) || '未命名示意图'
      return asString(projectName) === '' ? title : asString(projectName) + ' · ' + title
    }

    /**
     * 切换器按钮（v0.37.0 / R-51 / 提案 0046）：编辑器顶栏与清单页头共用同一个入口。
     * 点开 = 打开下拉 + **重读清单**（AI 刚写的草图立刻可见，不必回清单点刷新）。
     */
    function sketchSwitcherVNode(editor, projectName, ui) {
      const open = editor.topMenu === SKETCH_TOP_MENU_SKETCH
      const doc = editor.document
      const screens = doc !== null && Array.isArray(doc.screens) ? doc.screens.length : 0
      const sketches = Array.isArray(editor.list.sketches) ? editor.list.sketches : []
      const subtitle = doc === null
        ? String(sketches.length) + ' 份草图' + (asString(ui.projectPath) === '' ? ' · 先选项目' : '')
        : SKETCH_FORMAT + ' · ' + String(screens) + ' 屏 · ' + (editor.dirty === true ? '未保存' : '已保存')
      return h('div', { className: 'vibe-sk-menuhost vibe-sk-menuhost--switcher' },
        h('button', {
          type: 'button',
          className: 'vibe-sk-switcher',
          'data-vibe-sk-switcher': '',
          'data-active': open ? 'true' : 'false',
          'aria-haspopup': 'menu',
          'aria-expanded': open ? 'true' : 'false',
          title: '换项目 / 换草图 / 新建 / 回清单（打开即重读清单）',
          onClick: () => {
            const willOpen = editor.topMenu !== SKETCH_TOP_MENU_SKETCH
            editor.setTopMenu(SKETCH_TOP_MENU_SKETCH)
            if (willOpen) editor.reloadList()
          },
        },
          h('span', { className: 'vibe-sk-switcher-title' },
            h('span', { className: 'vibe-sk-switcher-name' }, sketchSwitcherLabelOf(editor, projectName)),
            h('span', { className: 'vibe-sk-switcher-caret', 'aria-hidden': 'true' }, '▾'),
          ),
          h('span', { className: 'vibe-sk-switcher-sub' },
            doc === null
              ? h('span', null, subtitle)
              : h('span', { key: 'format' }, SKETCH_FORMAT),
            doc === null ? null : h('span', { key: 'screens' }, String(screens) + ' 屏'),
            doc === null
              ? null
              : (editor.dirty === true
                ? h('span', { key: 'dirty', className: 'vibe-sk-unsaved', 'data-vibe-sk-unsaved': '' }, '未保存')
                : h('span', { key: 'saved' }, '已保存')),
          ),
        ),
        open ? sketchSwitcherMenuVNode(editor, projectName, ui) : null,
      )
    }

    /** 未保存时的就地确认块：先问一句再丢草稿（R-51 / 提案 0046）。 */
    function sketchSwitchConfirmVNode(editor, ui) {
      const pending = editor.pendingSwitch
      if (pending === null || pending === undefined) return null
      const isProject = pending.kind === SKETCH_SWITCH_KIND_PROJECT
      return h('div', { key: 'confirm', className: 'vibe-sk-menu-confirm', 'data-vibe-sk-switch-confirm': '' },
        h('div', { key: 'title', className: 'vibe-sk-menu-confirm-title' }, '有未保存的修改'),
        h('div', { key: 'body', className: 'vibe-sk-menu-confirm-body' },
          isProject ? '换项目会丢掉当前草稿里未保存的修改。' : '换草图会丢掉当前草稿里未保存的修改。'),
        h('div', { key: 'actions', className: 'vibe-sk-menu-confirm-actions' },
          h('button', { key: 'cancel', type: 'button', className: 'vibe-sk-btn', 'data-vibe-sk-switch-cancel': '', onClick: () => editor.clearPendingSwitch() }, '取消'),
          h('button', { key: 'accept', type: 'button', className: 'vibe-sk-btn vibe-sk-btn--primary', 'data-vibe-sk-switch-accept': '', onClick: () => ui.onConfirmSwitch(pending) }, '仍然切换'),
        ),
      )
    }

    /**
     * 切换器下拉（R-49 起；v0.37.0 / 提案 0046 起两级）：上半「项目」、下半「本项目 · 示意图」，
     * 底部新建 / 回清单。换项目或换草图都直接在这里完成，不用退回清单页再进来一次。
     */
    function sketchSwitcherMenuVNode(editor, projectName, ui) {
      const doc = editor.document
      const currentId = asString(editor.item !== null && editor.item !== undefined ? editor.item.id : '')
        || asString(doc !== null ? doc.name : '')
      const projectPath = asString(ui.projectPath)
      const projects = Array.isArray(ui.projects) ? ui.projects : []
      const sketches = Array.isArray(editor.list.sketches) ? editor.list.sketches : []
      const rows = []
      const confirm = sketchSwitchConfirmVNode(editor, ui)
      if (confirm !== null) rows.push(confirm)

      rows.push(h('div', { key: 'project-caption', className: 'vibe-sk-menu-caption' }, '项目'))
      if (projects.length === 0) {
        rows.push(h('div', { key: 'project-none', className: 'vibe-sk-menu-note' }, '还没有可用的项目：先去「工作台」创建 / 纳管一个'))
      }
      for (const project of projects) {
        const path = asString(project.path)
        if (path === '') continue
        const isCurrent = path === projectPath
        const name = asString(project.displayName) || asString(project.dirName) || path
        rows.push(sketchMenuItem('project-' + path, {
          'data-vibe-sk-menu-item': 'project:' + path,
          'data-active': isCurrent ? 'true' : 'false',
          'aria-current': isCurrent ? 'true' : 'false',
          title: isCurrent ? '当前项目' : '切换到 ' + path,
        }, [
          h('span', { key: 'label', className: 'vibe-sk-menu-label' }, name),
          h('span', { key: 'meta', className: 'vibe-sk-menu-meta' }, isCurrent ? '当前' : asString(project.stateLabel)),
        ], () => {
          if (isCurrent) {
            editor.setTopMenu('')
            return
          }
          ui.onSelectProject(path)
        }))
      }

      rows.push(sketchMenuSeparator('sep-projects'))
      rows.push(h('div', { key: 'caption', className: 'vibe-sk-menu-caption' },
        asString(projectName) === '' ? '本项目 · 示意图' : asString(projectName) + ' · 示意图'))
      if (sketches.length === 0) {
        rows.push(h('div', { key: 'none', className: 'vibe-sk-menu-note' }, projectPath === '' ? '先选一个项目' : '这个项目还没有示意图：下面新建一份'))
      }
      for (const summary of sketches) {
        const id = asString(summary.id)
        if (id === '') continue
        const screens = Number.isInteger(summary.screens) ? summary.screens : 0
        const isCurrent = id === currentId
        rows.push(sketchMenuItem('sketch-' + id, {
          'data-vibe-sk-menu-item': 'sketch:' + id,
          'data-active': isCurrent ? 'true' : 'false',
          'aria-current': isCurrent ? 'true' : 'false',
          title: isCurrent ? '正在编辑这一份' : '切换到 ' + id + '.json（未保存的修改会先问一句）',
        }, [
          h('span', { key: 'label', className: 'vibe-sk-menu-label' }, asString(summary.title) || (id + '.json')),
          h('span', { key: 'meta', className: 'vibe-sk-menu-meta' }, isCurrent ? '当前' : String(screens) + ' 屏'),
        ], () => {
          if (isCurrent) {
            editor.setTopMenu('')
            return
          }
          ui.onSelectSketch(id)
        }))
      }
      rows.push(sketchMenuSeparator('sep-actions'))
      rows.push(sketchMenuItem('new', { 'data-vibe-sk-menu-item': 'new' }, '＋ 新建示意图', () => {
        editor.setTopMenu('')
        editor.newSketch()
      }))
      rows.push(sketchMenuItem('catalog', { 'data-vibe-sk-menu-item': 'catalog' }, '全部示意图（回清单）', () => {
        editor.setTopMenu('')
        editor.closeSketch()
      }))
      return sketchMenuVNode(SKETCH_TOP_MENU_SKETCH, rows)
    }

    /** 「⋯」更多菜单（R-49）：撤销 / 重做 / 检查更新 / 导出 JSON / 复制压缩树 / 帮助。 */
    function sketchMoreMenuVNode(editor, onHelp) {
      const busy = editor.saveState.busy === true
      return sketchMenuVNode(SKETCH_TOP_MENU_MORE, [
        sketchMenuItem('undo', { 'data-vibe-sk-undo': '', disabled: editor.canUndo !== true }, '撤销', () => {
          editor.setTopMenu('')
          editor.undo()
        }),
        sketchMenuItem('redo', { 'data-vibe-sk-redo': '', disabled: editor.canRedo !== true }, '重做', () => {
          editor.setTopMenu('')
          editor.redo()
        }),
        sketchMenuItem('check', {
          'data-vibe-sk-check': '',
          disabled: editor.checking === true || busy,
        }, editor.checking === true ? '检查中…' : '检查更新', () => {
          editor.setTopMenu('')
          editor.checkExternal()
        }),
        sketchMenuSeparator('sep-tools'),
        sketchMenuItem('export', { 'data-vibe-sk-export-json': '' }, '导出 JSON', () => {
          editor.setTopMenu('')
          editor.exportJson()
        }),
        sketchMenuItem('tree', { 'data-vibe-sk-copy-tree': '' }, '复制压缩树（给 AI）', () => {
          editor.setTopMenu('')
          editor.copyTree()
        }),
        sketchMenuItem('help', { 'data-vibe-sk-help': '', title: '组件帮助：每个组件的中文名与用处' }, '组件帮助', () => {
          editor.setTopMenu('')
          onHelp()
        }),
      ])
    }

    /**
     * 顶栏（R-49 / 提案 0044 起；v0.37.0 / R-51 起切换器升级为「项目 · 草图」两级）：
     * 左切换器，右四个动作 —— 复制位置 / 保存 / 预览 / ⋯。
     * 撤销 / 重做 / 检查更新 / 导出 / 复制树 / 帮助收进「⋯」，顶栏不再折行挤画布。
     */
    function sketchTopBarVNode(editor, projectName, ui) {
      const previewing = editor.mode === SKETCH_MODE_PREVIEW
      const moreOpen = editor.topMenu === SKETCH_TOP_MENU_MORE

      return h('div', { className: 'vibe-sk-topbar', 'data-vibe-sk-topbar': '' },
        sketchSwitcherVNode(editor, projectName, ui),
        h('div', { className: 'vibe-sk-toolbar' },
          h('button', {
            key: 'copy',
            type: 'button',
            className: 'vibe-sk-btn',
            'data-vibe-sk-copy-location': '',
            title: '复制这份草图的文件位置（' + SKETCH_STORE_DIR + '/<id>.json）：贴进 DSH 会话，AI 就能直接打开 / 修改它',
            onClick: () => editor.copyLocation(),
          }, '复制'),
          h('button', {
            key: 'save',
            type: 'button',
            className: 'vibe-sk-btn vibe-sk-btn--primary',
            'data-vibe-sk-save': '',
            disabled: editor.saveState.busy === true,
            title: '写项目内 ' + SKETCH_STORE_DIR + '/<name>.json（带 baseDigest，过期会被 host 挡住）',
            onClick: () => editor.save(),
          }, editor.saveState.busy === true ? '保存中…' : '保存'),
          h('button', {
            key: 'mode',
            type: 'button',
            className: 'vibe-sk-btn',
            'data-vibe-sk-mode-toggle': '',
            'data-active': previewing ? 'true' : 'false',
            'aria-pressed': previewing ? 'true' : 'false',
            title: '在编辑 / 预览之间切换：预览下点按钮真的会跳屏、会切插槽内容，Esc 退回上一层',
            onClick: () => editor.switchMode(previewing ? SKETCH_MODE_EDIT : SKETCH_MODE_PREVIEW),
          }, previewing ? '退出预览' : '预览'),
          h('div', { key: 'more-host', className: 'vibe-sk-menuhost' },
            h('button', {
              type: 'button',
              className: 'vibe-sk-btn vibe-sk-btn--icon',
              'data-vibe-sk-more': '',
              'data-active': moreOpen ? 'true' : 'false',
              'aria-haspopup': 'menu',
              'aria-expanded': moreOpen ? 'true' : 'false',
              title: '更多：撤销 / 重做 / 检查更新 / 导出 JSON / 复制压缩树 / 帮助',
              onClick: () => editor.setTopMenu(SKETCH_TOP_MENU_MORE),
            }, '⋯'),
            moreOpen ? sketchMoreMenuVNode(editor, ui.onHelp) : null,
          ),
        ),
      )
    }

    // ==== src/client/capabilities/sketches/view/sketch-panel-chrome.js ====
    /**
     * dsh-vibe-studio — client View：示意图页壳 · CHROME 段
     *
     * 编辑器装饰：工作条 / 问题面板 / 左栏三页签 / 编辑器 vnode。
     * 结构迁移批次 3 起从 `sketch-panel.js` 纯搬运而来（行为零变化）；段间靠同一 factory 作用域
     * （函数声明整体提升），不新增状态（拖拽共享 ref 仍由页壳创建并传下去）。
     */

    /** 横幅（按优先级从上到下：保存错误 / 保存冲突 / 外差 / 坏文件）。操作提示不在这里，见编辑器底部的浮动 toast。 */
    function sketchBannersVNode(editor) {
      const nodes = []
      const saveError = editor.saveState.error
      if (saveError !== null && saveError !== undefined) {
        nodes.push(h(ErrorBox, { key: 'save-error', error: saveError, title: '保存失败', fallback: '保存界面示意图失败。' }))
      }
      const stale = editor.saveState.stale
      if (stale !== null && stale !== undefined) {
        nodes.push(h('div', { key: 'stale', className: 'vibe-sk-banner', 'data-tone': 'warn', 'data-vibe-sk-stale': '' },
          h('div', { className: 'vibe-sk-banner-main' },
            h('div', { className: 'vibe-sk-banner-title' }, '磁盘上的草图已被 AI / 别人更新，未覆盖'),
            h('div', null, asString(stale.message) || '保存时发现 baseDigest 已过期：host 挡住了覆盖，先确认磁盘内容。'),
          ),
          h('div', { className: 'vibe-sk-banner-actions' },
            h('button', { type: 'button', className: 'vibe-sk-btn', onClick: () => editor.checkExternal() }, '看差异'),
            h('button', { type: 'button', className: 'vibe-sk-btn', onClick: () => editor.openSketch(asString(editor.item.id)) }, '重新载入'),
            h('button', { type: 'button', className: 'vibe-sk-btn', onClick: () => editor.keepLocal() }, '保留本地'),
          ),
        ))
      }
      const external = editor.external
      if (external !== null && external !== undefined) {
        const diffRows = sketchDiffRows(external.diff).slice(0, 8)
        const invalid = isSketchObject(external.invalid) ? asString(external.invalid.message) : ''
        const buttons = []
        if (external.incoming !== null && external.incoming !== undefined) {
          buttons.push(h('button', { key: 'load', type: 'button', className: 'vibe-sk-btn', 'data-vibe-sk-load-external': '', onClick: () => editor.loadExternal() }, '重新载入'))
        }
        buttons.push(h('button', { key: 'keep', type: 'button', className: 'vibe-sk-btn', onClick: () => editor.keepLocal() }, '保留本地'))
        buttons.push(h('button', { key: 'rebase', type: 'button', className: 'vibe-sk-btn', onClick: () => editor.rebaseDigest() }, '用我的覆盖'))
        nodes.push(h('div', { key: 'external', className: 'vibe-sk-banner', 'data-tone': 'info', 'data-vibe-sk-external': '' },
          h('div', { className: 'vibe-sk-banner-main' },
            h('div', { className: 'vibe-sk-banner-title' }, 'AI 已更新该草图'),
            h('div', null, invalid !== '' ? ('磁盘内容不是合法 JSON：' + invalid) : sketchDiffSummary(external.diff)),
            diffRows.length === 0 ? null : h('ul', { className: 'vibe-sk-diff', 'data-vibe-sk-diff': String(diffRows.length) },
              diffRows.map((row, index) => h('li', { key: 'diff-' + String(index), className: 'vibe-sk-diff-row' }, asString(row.text))),
            ),
          ),
          h('div', { className: 'vibe-sk-banner-actions' }, buttons),
        ))
      }
      const item = editor.item
      if (isSketchObject(item.invalid)) {
        nodes.push(h(ErrorBox, {
          key: 'item-invalid',
          error: { message: asString(item.invalid.message) || '这份文件不是合法 JSON。', code: 'SKETCH_INVALID' },
          title: '这份草图读不出来',
          fallback: '坏 JSON / 结构不对。',
        }))
        nodes.push(h('div', { key: 'item-invalid-hint', className: 'vibe-sk-banner', 'data-tone': 'warn', 'data-vibe-sk-invalid': '' },
          h('div', { className: 'vibe-sk-banner-main' },
            h('div', null, '这份文件不是合法 JSON / 结构不对：修好文件后点「检查更新」或「重新载入」，或回清单删掉它。'),
          ),
        ))
      } else if (item.status === 'error' && item.error !== null && item.error !== undefined) {
        nodes.push(h(ErrorBox, { key: 'item-error', error: item.error, title: '这份草图读不出来', fallback: '读取界面示意图失败。' }))
      }
      return nodes.length === 0 ? null : h('div', { className: 'vibe-sk-banners' }, nodes)
    }

    /** 工作条：编辑态 = 当前屏 + 选中路径；预览态 = 层栈面包屑（点某层 = trimLayers）。 */
    function sketchWorkbarVNode(editor) {
      const doc = editor.document
      const crumbs = []
      if (editor.mode === SKETCH_MODE_PREVIEW) {
        const layers = editor.layers
        layers.forEach((id, index) => {
          if (index > 0) crumbs.push(h('span', { key: 'sep-' + String(index), className: 'vibe-sk-sec-hint' }, '›'))
          const screen = doc !== null ? sketchScreenOf(doc, id) : null
          crumbs.push(h('button', {
            key: 'layer-' + String(index) + '-' + id,
            type: 'button',
            className: 'vibe-sk-crumb',
            'data-vibe-sk-layer': id,
            'data-active': index === layers.length - 1 ? 'true' : 'false',
            title: '回到这一层（之后的层会被裁掉）',
            onClick: () => editor.trimLayers(index + 1),
          }, screen !== null ? (asString(screen.title) || asString(screen.id)) : id))
        })
      } else {
        const screen = sketchActiveScreenOf(editor)
        crumbs.push(h('span', {
          key: 'current',
          className: 'vibe-sk-crumb',
          'data-active': 'true',
        }, screen !== null ? (asString(screen.type) + ' · ' + (asString(screen.title) || asString(screen.id))) : '（无画面）'))
        if (editor.selection !== null && editor.selection !== undefined) {
          crumbs.push(h('span', { key: 'sel', className: 'vibe-sk-sec-hint' },
            '› ' + asString(editor.selection.screenId) + '/' + asString(editor.selection.elId)))
        }
      }
      const hint = editor.mode === SKETCH_MODE_PREVIEW
        ? '预览：点带 click / submit 动作的元素会弹层或跳转；Esc 或点遮罩关层'
        : '拖元素改顺序 / 换容器；拖右边缘改尺寸档位（吸附）；点选后右栏改语义'
      return h('div', { className: 'vibe-sk-workbar', 'data-vibe-sk-workbar': '' },
        h('div', { className: 'vibe-sk-crumbs' }, crumbs),
        h('span', { className: 'vibe-sk-workhint' }, hint),
      )
    }

    /** 问题面板：stats + 全部 errors / warnings；`screens[i]` 类错误可点跳到对应画面。 */
    function sketchIssuesVNode(editor) {
      const doc = editor.document
      const issues = editor.issues
      const stats = issues.stats
      const reachable = Array.isArray(stats.reachable) ? stats.reachable : []
      const orphan = Array.isArray(stats.orphan) ? stats.orphan : []
      const statsText = String(stats.screens || 0) + ' 屏 / ' + String(stats.elements || 0) + ' 元素 / '
        + String(stats.actions || 0) + ' 动作 · 可达 ' + String(reachable.length) + ' 屏'
        + (orphan.length > 0 ? ' · 孤立 ' + orphan.join(', ') : '')
      const nodes = [h('div', { key: 'stats', className: 'vibe-sk-issue-stats', 'data-vibe-sk-issue-stats': '' }, statsText)]

      const jumpToScreen = (where) => {
        if (doc === null) return
        const match = /^screens\[(\d+)\]/.exec(asString(where))
        if (match === null) return
        const screens = Array.isArray(doc.screens) ? doc.screens : []
        const screen = screens[Number(match[1])]
        if (!isSketchObject(screen) || asString(screen.id) === '') return
        if (editor.mode === SKETCH_MODE_PREVIEW) editor.switchMode(SKETCH_MODE_EDIT)
        editor.selectScreen(asString(screen.id))
      }

      const errorNodes = issues.errors.map((entry, index) => {
        const where = asString(entry !== null && entry !== undefined ? entry.where : '')
        const clickable = /^screens\[\d+\]/.test(where)
        const props = {
          key: 'err-' + String(index),
          type: 'button',
          className: 'vibe-sk-issue vibe-sk-issue--error',
          'data-vibe-sk-issue': 'error',
          'data-clickable': clickable ? 'true' : 'false',
          title: clickable ? '跳到这个画面' : '',
        }
        if (clickable) props.onClick = () => jumpToScreen(where)
        return h('button', props, '✘ ' + where + ': ' + asString(entry !== null && entry !== undefined ? entry.message : ''))
      })
      const warningNodes = issues.warnings.map((entry, index) => {
        const where = asString(entry !== null && entry !== undefined ? entry.where : '')
        const clickable = /^screens\[\d+\]/.test(where)
        const props = {
          key: 'warn-' + String(index),
          type: 'button',
          className: 'vibe-sk-issue vibe-sk-issue--warning',
          'data-vibe-sk-issue': 'warning',
          'data-clickable': clickable ? 'true' : 'false',
          title: clickable ? '跳到这个画面' : '',
        }
        if (clickable) props.onClick = () => jumpToScreen(where)
        return h('button', props, '⚠ ' + where + ': ' + asString(entry !== null && entry !== undefined ? entry.message : ''))
      })

      for (const node of errorNodes) nodes.push(node)
      for (const node of warningNodes) nodes.push(node)
      if (issues.errors.length === 0 && issues.warnings.length === 0) {
        nodes.push(h('div', { key: 'ok', className: 'vibe-sk-issue vibe-sk-issue-ok', 'data-vibe-sk-issues-ok': '' }, '✔ 没有发现问题'))
      }
      return h('div', { className: 'vibe-sk-issues', 'data-vibe-sk-issues': '' }, nodes)
    }

    /**
     * 左栏：页签条（画面 / 元素树 / 组件库）+ 当前页签的内容（R-48 / 提案 0043）。
     * 同一时刻只渲染一组（条件渲染，不做 CSS 显隐——隐藏面板会让拖拽测量读到 0 尺寸）；
     * 页签带计数徽标，降低「内容藏在页签后」的迷失感；页签状态在编辑会话里（use-sketch-editor）。
     */
    function sketchLeftRailVNode(editor, dragRef) {
      const data = sketchLeftRailData(editor)
      const active = asString(editor.activeLeftTab) || SKETCH_LEFT_TAB_SCREENS
      const counts = { screens: data.screens.length, tree: data.treeRows.length }
      const tabs = h('div', { className: 'vibe-sk-tabs', 'data-vibe-sk-left-tabs': '', role: 'tablist' },
        SKETCH_LEFT_TABS.map((tab) => h('button', {
          key: tab.id,
          type: 'button',
          role: 'tab',
          className: 'vibe-sk-tab',
          'data-vibe-sk-left-tab': tab.id,
          'data-active': tab.id === active ? 'true' : 'false',
          'aria-selected': tab.id === active ? 'true' : 'false',
          onClick: () => editor.setLeftTab(tab.id),
        },
          h('span', { className: 'vibe-sk-tab-name' }, tab.name),
          Object.prototype.hasOwnProperty.call(counts, tab.id) && counts[tab.id] > 0
            ? h('span', { className: 'vibe-sk-tab-count', 'data-vibe-sk-tab-count': tab.id }, String(counts[tab.id]))
            : null,
        )))

      let body
      if (active === SKETCH_LEFT_TAB_TREE) {
        body = h(SketchLayerTree, { editor })
      } else if (active === SKETCH_LEFT_TAB_LIBRARY) {
        body = h('div', { className: 'vibe-sk-sec', 'data-vibe-sk-palette-section': '' },
          h(SketchPalette, { editor, dragRef }),
          h('div', { className: 'vibe-sk-sec-hint' }, '拖放只生成「所属容器 + 顺序」意图，不产生坐标；单击 = 加到选中容器末尾。'),
        )
      } else {
        body = h(SketchScreenList, { editor })
      }

      return h('div', { className: 'vibe-sk-tabwrap', 'data-vibe-sk-left': active },
        tabs,
        h('div', { className: 'vibe-sk-tabbody', 'data-vibe-sk-left-body': active }, body),
      )
    }

    /** 编辑器：顶栏 + 横幅 + 三栏（画面栏 / 画布 / 检查器）+ 问题面板；操作提示浮在底部（不占排版）。 */
    function sketchEditorVNode(editor, ui) {
      const nodes = [
        sketchTopBarVNode(editor, ui.projectName, ui),
        sketchBannersVNode(editor),
        h('div', { className: 'vibe-sk-main' },
          h('aside', { className: 'vibe-sk-col vibe-sk-col--left', 'data-vibe-sk-col': 'left' },
            sketchLeftRailVNode(editor, ui.dragRef),
          ),
          h('section', { className: 'vibe-sk-work', 'data-vibe-sk-col': 'work' },
            sketchWorkbarVNode(editor),
            h(SketchCanvas, { editor, dragRef: ui.dragRef }),
            sketchIssuesVNode(editor),
          ),
          h('aside', { className: 'vibe-sk-col vibe-sk-col--right', 'data-vibe-sk-col': 'right' },
            h(SketchInspector, { editor }),
          ),
        ),
      ]
      // 操作提示（保存结果 / 拖动结果 / 校验原因）浮在编辑器底部：绝对定位 + pointer-events:none，
      // 不参与三栏排版，也不拦截鼠标 —— 不再把画布往下挤。
      if (editor.notice !== '') {
        nodes.push(h('div', {
          key: 'notice',
          className: 'vibe-sk-toast',
          role: 'status',
          'aria-live': 'polite',
          'data-vibe-sk-notice': '',
        }, editor.notice))
      }
      return h('div', { className: 'vibe-sk-editor', 'data-vibe-sk-view': 'editor' }, nodes)
    }

    // ==== src/client/capabilities/sketches/view/sketch-panel.js ====
    /**
     * dsh-vibe-studio — sketches 能力 View：页壳（清单 ↔ 编辑器 ↔ 预览）
     *
     * 唯一入口组件（`pages.js` 注册的示意图页渲染它），props 由组合根决定：
     *   `SketchPanel({ editor, projectName, projectPath, projects, onSelectProject, onRefreshProjects })`
     * - `editor` = useSketchEditor() 的返回值（可能 undefined → 降级提示，不白屏）；
     * - 项目上下文（v0.37.0 / R-51）：面板自己持有当前项目，选中器负责换项目 / 换草图（不再回工作台）。
     *
     * 页壳自己只做「排版 + 组织」：清单视图 / 顶栏 / 横幅 / 三栏 / 问题面板 / 导入对话框；
     * 画布、组件库、画面栏、检查器分别在 sketch-canvas / sketch-palette / sketch-screens / sketch-inspector。
     * 拖拽会话的共享 ref（调色板 ↔ 画布）由这里 `useRef` 创建并传下去。
     */

    /**
     * 结构迁移批次 3 起本文件只留 `SketchPanel`（页壳：降级 / 清单 / 编辑器三态装配）；
     * 清单、顶栏、编辑器装饰分别在 `sketch-panel-catalog.js` / `sketch-panel-topbar.js` / `sketch-panel-chrome.js`。
     */

    /**
     * 页壳：editor 缺失时降级提示；没有文档 = 清单；有文档 = 编辑器（含预览）。
     *
     * v0.37.0（R-51 / 提案 0046）起 props 多了项目上下文（面板自己持有，不再由工作台递进来）：
     *   projects / projectPath / onSelectProject / onRefreshProjects；
     * 换草图 / 换项目都先过 `editor.requestSwitch`（有未保存修改时进确认态），确认后才真正切换。
     */
    function SketchPanel(props) {
      const source = props !== null && props !== undefined ? props : {}
      const rawEditor = source.editor
      const editor = sketchSafeEditor(rawEditor)
      const hasEditor = isSketchObject(rawEditor)
      const projectName = asString(source.projectName)
      const projectPath = asString(source.projectPath) || asString(editor.projectPath)
      const projects = Array.isArray(source.projects) ? source.projects : []
      const onSelectProject = typeof source.onSelectProject === 'function' ? source.onSelectProject : sketchNoop
      const onRefreshProjects = typeof source.onRefreshProjects === 'function' ? source.onRefreshProjects : undefined
      const dragRef = useRef(null)
      const editorRef = useRef(null)
      editorRef.current = editor
      const [importOpen, setImportOpen] = useState(false)
      const [importValue, setImportValue] = useState('')
      const [importError, setImportError] = useState('')
      const [helpOpen, setHelpOpen] = useState(false)
      const helpOpenRef = useRef(false)
      helpOpenRef.current = helpOpen

      // 快捷键：Ctrl / Cmd + Z 撤销、Shift 变体重做、Esc 关预览层（只在挂载期间监听，卸载时清理）
      useEffect(() => {
        if (typeof window === 'undefined' || window === null || typeof window.addEventListener !== 'function') return undefined
        const onKeyDown = (event) => {
          const current = editorRef.current
          if (current === null || current === undefined) return
          if (event === null || event === undefined || typeof event !== 'object') return
          if (event.key === 'Escape') {
            if (helpOpenRef.current === true) {
              setHelpOpen(false)
              return
            }
            // 顶栏下拉先收（R-49）：Esc 的语义是「关最近打开的那一层」
            if (asString(current.topMenu) !== '') {
              current.setTopMenu('')
              return
            }
            if (current.mode === SKETCH_MODE_PREVIEW && current.layers.length > 1) current.trimLayers(current.layers.length - 1)
            return
          }
          const key = typeof event.key === 'string' ? event.key.toLowerCase() : ''
          if (key !== 'z') return
          if (event.metaKey !== true && event.ctrlKey !== true) return
          if (typeof event.preventDefault === 'function') event.preventDefault()
          if (event.shiftKey === true) current.redo()
          else current.undo()
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
      }, [])

      // 点下拉外面收起（R-49）：菜单与触发按钮都在 .vibe-sk-menuhost 里，点它之外的任何地方都关。
      useEffect(() => {
        if (typeof document === 'undefined' || document === null || typeof document.addEventListener !== 'function') return undefined
        const onPointerDown = (event) => {
          const current = editorRef.current
          if (current === null || current === undefined || asString(current.topMenu) === '') return
          const target = event !== null && event !== undefined ? event.target : null
          const closest = target !== null && target !== undefined && typeof target.closest === 'function'
            ? target.closest('.vibe-sk-menuhost')
            : null
          if (closest === null || closest === undefined) current.setTopMenu('')
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        return () => document.removeEventListener('pointerdown', onPointerDown, true)
      }, [])

      const openImport = () => {
        setHelpOpen(false)
        setImportError('')
        setImportOpen(true)
      }
      const openHelp = () => {
        setImportOpen(false)
        setImportError('')
        setHelpOpen(true)
      }
      const closeHelp = () => setHelpOpen(false)
      const closeImport = () => {
        setImportOpen(false)
        setImportValue('')
        setImportError('')
      }
      const confirmImport = () => {
        const result = editor.importText(importValue)
        const failed = result !== null && result !== undefined && result.ok !== true
        if (failed) {
          setImportError(asString(result.error) || '导入失败：JSON 不合法。')
          return
        }
        closeImport()
      }

      // 切换动作（R-51）：先问「有没有未保存修改」，确认后才真正换（换草图 = openSketch；换项目 = 交给装配层）。
      const currentSketchId = asString(editor.item !== null && editor.item !== undefined ? editor.item.id : '')
        || asString(editor.document !== null ? editor.document.name : '')
      const performSwitch = (target) => {
        const record = target !== null && typeof target === 'object' ? target : {}
        const kind = asString(record.kind)
        const id = asString(record.id)
        if (id === '') return
        editor.discardDraft()
        editor.clearPendingSwitch()
        editor.setTopMenu('')
        if (kind === SKETCH_SWITCH_KIND_PROJECT) onSelectProject(id)
        else if (id !== currentSketchId) editor.openSketch(id)
      }
      const requestSwitch = (target) => {
        const blocked = editor.requestSwitch(target) === true
        if (blocked !== true) performSwitch(target)
      }
      const ui = {
        projectName,
        projectPath,
        projects,
        onSelectProject: onSelectProject,
        onRefreshProjects,
        onSelectSketch: (id) => requestSwitch({ kind: SKETCH_SWITCH_KIND_SKETCH, id }),
        onConfirmSwitch: (pending) => performSwitch(pending),
        dragRef,
        onImport: openImport,
        onHelp: openHelp,
      }

      const view = hasEditor && editor.document !== null ? 'editor' : 'catalog'
      const rootProps = {
        className: 'vibe-root vibe-sk-root' + (view === 'editor' ? ' vibe-sk-root--editor' : ''),
        'data-vibe-sketches-panel': '',
      }
      if (view === 'editor') rootProps['data-vibe-sk-dirty'] = editor.dirty ? 'true' : 'false'

      let content
      if (!hasEditor) {
        content = h('div', { className: 'vibe-sk-view', 'data-vibe-sk-view': 'degraded' },
          h('div', { className: 'vibe-head' },
            h('div', { className: 'vibe-heading' },
              h('h2', { className: 'vibe-title' }, SKETCH_TEXT.title),
              h('p', { className: 'vibe-subtitle' }, SKETCH_TEXT.subtitle),
            ),
            h('div', { className: 'vibe-actions' },
              h('button', { type: 'button', className: buttonClass(), 'data-vibe-sk-help': '', title: '组件帮助：每个组件的中文名与用处', onClick: openHelp }, '帮助'),
            ),
          ),
          h('div', { className: 'vibe-error', 'data-vibe-sk-degraded': '' },
            h('p', { className: 'vibe-error-title' }, '界面示意图编辑器没有就绪'),
            h('p', { className: 'vibe-error-body' }, '缺少编辑会话（useSketchEditor 的返回值）：刷新面板，或重启该 profile 的 GUI 再试。'),
            h('p', { className: 'vibe-error-hint' }, '这一页只做展示与编辑；取数 / 保存都在编辑会话里，缺它时既不会白屏，也不会写任何文件。'),
          ),
        )
      } else if (view === 'catalog') {
        content = sketchCatalogVNode(editor, ui)
      } else {
        content = sketchEditorVNode(editor, ui)
      }

      const nodes = [h(Fragment, { key: 'view' }, content)]
      if (helpOpen) {
        nodes.push(h(SketchHelpDialog, { key: 'help-dialog', onClose: closeHelp }))
      }
      if (importOpen && hasEditor) {
        nodes.push(h(SketchImportDialog, {
          key: 'import-dialog',
          value: importValue,
          error: importError,
          onChange: (value) => {
            setImportValue(value)
            if (importError !== '') setImportError('')
          },
          onCancel: closeImport,
          onConfirm: confirmImport,
        }))
      }
      return h('div', rootProps, nodes)
    }

    // ==== src/client/capabilities/sketches/pages.js ====
    /**
     * dsh-vibe-studio — sketches 能力：页面注册（client）+ 能力元数据
     *
     * 一页：独立左栏入口「UI/UX」的唯一页面（v0.37.0 / R-51 / 提案 0046）。页面壳自己处理
     * 「清单 ↔ 编辑 ↔ 预览」三种视图，本文件只做 page id → 渲染 的映射，不取数。
     * 能力 id 与 host 同名（sketches）；panel = 示意图面板（v0.37.0 起由 D38 功能级升模式级）。
     */
    const SKETCHES_PAGES = [
      {
        id: PAGE_SKETCHES,
        render: (props) => h(SketchPanel, {
          editor: props.sketches,
          projectName: props.sketchesProjectName,
          projectPath: props.projectPath,
          projects: props.projects,
          onSelectProject: props.onSelectProject,
          onRefreshProjects: props.onRefreshProjects,
        }),
      },
    ]

    for (const page of SKETCHES_PAGES) registerPage(page)
    registerCapability({
      id: SKETCHES_CAPABILITY_ID,
      label: SKETCHES_LABEL,
      order: 30,
      panel: SKETCHES_PANEL_KEY,
      home: PAGE_SKETCHES,
      pages: [PAGE_SKETCHES],
    })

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
        TASKS_PANEL_KEY,
        TASKS_PANEL_ORDER,
        SKETCHES_PANEL_KEY,
        SKETCHES_PANEL_ORDER,
        tasksPanelLabel,
        sketchesPanelLabel,
        capabilitiesForPanel,
        TasksPanelIcon,
        SketchesPanelIcon,
        sketchPanelMemory,
        sketchProjectNameOf,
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
        ProjectParentCard,
        PAGE_HOME,
        PAGE_CREATE,
        PAGE_ADOPT,
        PAGE_WORKSPACE,
        PAGE_SETTINGS,
        PAGE_MODULES,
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
        PAGE_TASKS,
        TASKS_PATHS,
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
        createTask,
        updateTask,
        moveTask,
        deleteTask,
        restoreTask,
        handoffTask,
        setDispatchPaused,
        useTasks,
        TaskBoardPanel,
        TaskFilters,
        TaskCard,
        TaskComposer,
        TaskColumn,
        TaskDetail,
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
        normalizeJob,
        appendLines,
        isJobTerminal,
        startRun,
        fetchJobState,
        requestCancel,
        useDashboard,
        useProjectDetail,
        useProjectMcp,
        useCreateWizard,
        useAdoptWizard,
        trackJob,
        wizardStepOf,
        DashboardPanel,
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
        PanelSettingsButton,
        LogPanel,
        Stepper,
        Field,
        Select,
        TemplateSelect,
        SkillPicker,
        manifestSummaryOf,
        filterSkillsForTemplate,
        CandidateList,
        PAGE_SKETCHES,
        SKETCHES_CAPABILITY_ID,
        SKETCHES_LABEL,
        SKETCH_TEXT,
        SKETCH_STORE_DIR,
        SKETCH_LIMITS,
        SKETCH_SIZE_RATIO,
        SKETCH_MODE_EDIT,
        SKETCH_MODE_PREVIEW,
        SKETCH_FORMAT,
        SKETCH_PRIMITIVE_GROUPS,
        SKETCH_PRIMITIVES,
        SKETCH_TAG_GROUPS,
        SKETCH_TAGS,
        SKETCH_TAG_SET,
        SKETCH_SIZINGS,
        SKETCH_SIZING_TIERS,
        SKETCH_SIZING_FILLS,
        SKETCH_SCREEN_SIZES,
        SKETCH_GAPS,
        SKETCH_JUSTIFIES,
        SKETCH_CROSS_ALIGNS,
        SKETCH_GAP_PX,
        SKETCH_PRESETS,
        SKETCH_SLOT_SCREEN_TYPES,
        sketchSlotScreenAllowed,
        sketchSlotScreensOf,
        sketchPrimitiveOf,
        sketchVariantOf,
        sketchVariantIdOf,
        sketchFaceOf,
        sketchCanContainType,
        sketchLabelOptional,
        sketchDefaultTagOf,
        sketchDefaultElement,
        sketchPaletteGroups,
        sketchPrimitiveIds,
        sketchVariantOptions,
        sketchTagOptions,
        sketchTagNameOf,
        sketchTypeLabelOf,
        sketchPresetList,
        sketchPresetTemplate,
        SKETCH_SCREEN_TYPES,
        SKETCH_STATE_KEYS,
        SKETCH_STATE_LABELS,
        SKETCH_TRIGGERS,
        SKETCH_DOINGS,
        SKETCH_PLACEMENTS,
        SKETCH_EMPHASIS,
        isSketchObject,
        isSketchKebab,
        cloneSketchDoc,
        createEmptySketch,
        findElementById,
        findParentOf,
        flattenElements,
        uniqueElementId,
        sketchElementIds,
        elementIssuePaths,
        validateSketch,
        sketchTreeText,
        sketchElementBrief,
        parseSketchText,
        SKETCH_SIZE_TIERS,
        sketchSelfSizeStyle,
        sketchStackStyle,
        sketchScreenWidth,
        sketchCanvasFit,
        SKETCH_CANVAS_PAD,
        sketchScreenTitleOf,
        sketchSlotLabelOf,
        sketchSlotStateOf,
        applySketchSlotSwitch,
        sketchSampleRows,
        sketchDataFields,
        sketchActionText,
        sketchDataSummary,
        sketchScreenTypeText,
        createSketchHistory,
        pushSketchSnapshot,
        undoSketch,
        redoSketch,
        sketchHistoryState,
        sketchCanContain,
        sketchScreenOf,
        moveSketchNode,
        insertSketchNode,
        insertSketchPreset,
        removeSketchNode,
        setSketchNodeFields,
        setSketchSizing,
        renameSketchNode,
        setSketchScreenFields,
        addSketchScreen,
        removeSketchScreen,
        setSketchEntry,
        setSketchMeta,
        diffSketchDocuments,
        sketchDiffSummary,
        sketchDiffRows,
        sketchApiPath,
        sketchListPath,
        sketchItemPath,
        normalizeSketchSummary,
        normalizeSketchList,
        normalizeSketchItem,
        fetchSketchList,
        fetchSketchItem,
        saveSketch,
        useSketchEditor,
        readSketchDraft,
        writeSketchDraft,
        dropSketchDraft,
        SketchPanel,
        SketchCanvas,
        SketchPalette,
        SketchScreenList,
        SketchLayerTree,
        sketchLeftRailVNode,
        sketchLeftRailData,
        SketchInspector,
        sketchSlotIdsInScreen,
        sketchHelpGroups,
        sketchHelpTags,
        SketchHelpDialog,
        SKETCHES_STYLES,
      }
    }

    // ==== src/client/app.js ====
    /**
     * dsh-vibe-studio — client 组合根（装配层）
     *
     * 只做四件事：页面切换（主页看板 ↔ 创建子页 ↔ 纳管子页 ↔ 项目工作台 ↔ 任务看板 ↔ 示意图清单 / 编辑器）、
     * 壳内能力导航（v0.16.0，来自 kernel 能力注册表）、座位注册（v0.37.0 起工作台 / 任务 / UI/UX 三块面板）、契约导出；
     * 另外给面板套一层外壳（`.vibe-shell`），在**面板内容区左下角**挂「设置」占位按钮（v0.14.0）。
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
     * `.vibe-shell` 撑满 main 列并成为定位锚点，内容区（`.vibe-root`）自己滚动，
     * 「设置」按钮是滚动层之外的兄弟节点——不随内容滚走
     * （2026-11-05 用户指定位置：面板内容区左下角，不是应用左栏底部）。
     * v0.23.6 起设置入口**只在看板页（工作台主页）出现**：创建 / 纳管 / 项目工作台 / 功能图 / 设置
     * 这些子页传 `settings: false`，把左下角让给内容（功能图页底部固定详情卡就在这里）。
     * 任务面板始终 `settings: false`；点击「设置」由组合根注入切页（v0.19.2 起打开设置页）。
     */
    function PanelShell(props) {
      return h('div', { className: 'vibe-shell' },
        props.children,
        props.settings === false ? null : h(PanelSettingsButton, { onClick: props.onSettings }),
      )
    }

    /**
     * 工作台外壳：面板外壳 + 面板内能力导航（当前只有 projects，导航自动隐藏）。
     */
    function StudioFrame(props) {
      return h(PanelShell, { settings: props.settings, onSettings: props.onSettings },
        h(CapabilityNav, {
          page: props.page,
          capabilities: props.capabilities,
          onSelect: props.onSelectCapability,
        }),
        props.children,
      )
    }

    /** 工作台根组件：主页看板 / 创建子页 / 纳管子页在内部分页（左栏只注册一个入口）。 */
    function StudioPanel() {
      const dashboard = useDashboard()
      const [page, setPage] = useState(PAGE_HOME)
      const [homeNotice, setHomeNotice] = useState('')
      // 项目详情子页（R-12）：只读拉取选中项目的详情；路径变化时由 ViewModel 自动重取。
      const [detailPath, setDetailPath] = useState('')
      const projectDetail = useProjectDetail({ path: detailPath })
      // R-34（提案 0034）：项目 MCP 分配（设置页区块）。已保存值来自 detail.mcp；保存成功后重拉详情，
      // 让区块显示宿主回包（同时把 stale / error 一起刷新）。
      const projectMcp = useProjectMcp({
        path: detailPath,
        mcp: projectDetail.state.detail === null || projectDetail.state.detail === undefined
          ? null
          : projectDetail.state.detail.mcp ?? null,
        onSaved: () => projectDetail.reload(),
      })
      const data = dashboard.state.data
      const configuredParent = data === null || data.parent === null ? '' : data.parent
      const reload = dashboard.reload
      const templates = data === null || data.templates === undefined ? [] : data.templates
      const skills = data === null || data.skills === undefined ? [] : data.skills
      // 面板内能力导航数据来自 kernel 注册表：只取工作台这个面板拥有的能力（v0.18.0 / R-27）。
      const capabilities = capabilitiesForPanel(PANEL_KEY)

      const goHome = useCallback(() => {
        setPage(PAGE_HOME)
        reload()
      }, [reload])

      // 能力导航：只切到该能力的 home 页（回项目主页时顺手刷新清单，与「返回看板」一致）。
      const selectCapability = useCallback((capability) => {
        const home = capability !== null && typeof capability === 'object' ? asString(capability.home) : ''
        if (home === '') return
        setPage(home)
        setHomeNotice('')
        if (home === PAGE_HOME) reload()
      }, [reload])

      // 创建 / 纳管成功只刷新清单，不把用户从「完成 + 日志」页赶回主页：由用户点「回到看板」自己走。
      // 回到看板时给一句确认（新项目会以「最近」标记出现在卡片里，见 R-15）。
      const onCreated = useCallback((plan) => {
        reload()
        setHomeNotice('已创建「' + projectLabelOf(plan) + '」：已加入最近项目，下面的看板里可以直接看到。')
      }, [reload])

      const onAdopted = useCallback((plan) => {
        reload()
        setHomeNotice('已纳管「' + projectLabelOf(plan) + '」：已加入最近项目，下面的看板里可以直接看到。')
      }, [reload])

      // 会话交接（R-11）：成功执行后由向导调用 openSessionNow 跳到交接会话（缺服务时返回 false）。
      const wizard = useCreateWizard({ configuredParent, onCreated, openSession: openSessionNow })
      const adopt = useAdoptWizard({ onAdopted, openSession: openSessionNow })

      // 点项目卡 → 项目工作台（概览 / 待办 / 差异）；同一项目再次打开时显式刷新（路径没变不会触发 effect）。
      const openWorkspace = useCallback((path) => {
        const target = asString(path)
        setDetailPath(target)
        setPage(PAGE_WORKSPACE)
        if (target !== '' && target === detailPath) projectDetail.reload()
      }, [detailPath, projectDetail.reload])

      // 左下角「设置」→ 设置页（复用同一份 detail，不重新请求；没选项目时给提示）；设置页可返回工作台。
      const goSettings = useCallback(() => {
        setPage(PAGE_SETTINGS)
      }, [])
      const backToWorkspace = useCallback(() => {
        setPage(PAGE_WORKSPACE)
      }, [])
      // v0.23.0（R-29 段二）：工作台 →「功能图」页（复用同一份 detail，不重复请求）。
      const goModules = useCallback(() => {
        setPage(PAGE_MODULES)
      }, [])
      // 工作台「去纳管子页补齐 / 补齐技能」：只预填路径（与技能）并切页，真正的预览 / 写盘仍由纳管子页承担（INV-5）。
      const goAdoptFor = useCallback((path, skillIds) => {
        const target = asString(path)
        adopt.prefill({ path: target, skills: Array.isArray(skillIds) ? skillIds : [] })
        setHomeNotice('')
        setPage(PAGE_ADOPT)
      }, [adopt.prefill])

      // R-28：新项目默认勾选项目状态技能（只在技能目录里真的有它时预选；用户可取消）。
      // 依赖用「技能 id 串」而不是每次新建的数组，避免 useCallback 每次渲染都变。
      const defaultCreateSkillKey = skills.some((skill) => skill.id === STATUS_SKILL_ID) ? STATUS_SKILL_ID : ''
      const goCreate = useCallback(() => {
        wizard.reset({ defaultSkills: defaultCreateSkillKey === '' ? [] : [defaultCreateSkillKey] })
        setHomeNotice('')
        setPage(PAGE_CREATE)
      }, [wizard.reset, defaultCreateSkillKey])

      const goAdopt = useCallback(() => {
        adopt.reset()
        setHomeNotice('')
        setPage(PAGE_ADOPT)
      }, [adopt.reset])

      // v0.25.0（R-33）：工作台待办快捷录入 —— 复用 tasks 能力的 create（能力之间零 import，只经组合根接线）。
      // 写的是本机任务库（D27），不写项目目录；只有用户点「保存」才发请求（INV-5）；backlog 不会被自动派单。
      const createTodo = useCallback((input) => {
        const record = input !== null && typeof input === 'object' ? input : {}
        return createTask({
          title: asString(record.title).trim(),
          statusGroup: 'backlog',
          projectPath: asString(record.path).trim(),
          clientToken: newClientToken(),
        }, {})
      }, [])

      // v0.28.0（R-36）：工作台待办行内动作 —— 复用 tasks 能力的 item / update / move（能力之间零 import，
      // 只经组合根接线；与 R-33 的 createTodo 同一纪律）。写操作带 revision 做乐观并发，冲突交给面板提示「已刷新」。
      // 编辑正文要先读单条任务：待办条目只投影标题与 revision（host 读面不为 64KB 正文变胖）。
      const readTodo = useCallback((input) => {
        const record = input !== null && typeof input === 'object' ? input : {}
        return fetchTaskItem({ id: asString(record.taskId).trim() }).then((item) => (
          item !== null && typeof item === 'object' ? item.task : null
        ))
      }, [])
      const saveTodo = useCallback((input) => {
        const record = input !== null && typeof input === 'object' ? input : {}
        return updateTask({
          id: asString(record.taskId).trim(),
          revision: record.revision,
          patch: record.patch !== null && typeof record.patch === 'object' ? record.patch : {},
        })
      }, [])
      const moveTodo = useCallback((input) => {
        const record = input !== null && typeof input === 'object' ? input : {}
        return moveTask({
          id: asString(record.taskId).trim(),
          revision: record.revision,
          statusGroup: asString(record.statusGroup).trim(),
        })
      }, [])

      // v0.15.0（R-21）：页面渲染走 kernel 页面注册表——projects 能力在 pages.js 注册自己的四页，
      // 这里只组装一次 props（hooks 必须在壳里调用），加能力不再改组合根的 if/else 链。
      const pageProps = {
        dashboard,
        notice: homeNotice,
        detail: projectDetail,
        wizard,
        adopt,
        candidates: data === null || data.candidates === undefined ? [] : data.candidates,
        templates,
        skills,
        configuredParent,
        onOpen: openWorkspace,
        onCreate: goCreate,
        onAdopt: goAdopt,
        onBack: goHome,
        onRescan: reload,
        onAdoptFor: goAdoptFor,
        onBackWorkspace: backToWorkspace,
        onModules: goModules,
        onCreateTodo: createTodo,
        // v0.28.0（R-36）：待办行内动作（编辑 / 转就绪）。
        onReadTodo: readTodo,
        onSaveTodo: saveTodo,
        onMoveTodo: moveTodo,
        // R-34：设置页「MCP」区块（状态 + 动作；由 useProjectMcp 提供）。
        mcp: projectMcp,
      }
      const content = renderPage(page, pageProps)
        ?? h(DashboardPanel, { dashboard, notice: homeNotice, onCreate: goCreate, onOpen: openWorkspace })
      return h(StudioFrame, {
        page,
        capabilities,
        onSelectCapability: selectCapability,
        onSettings: goSettings,
        // v0.23.6：设置入口只留在看板页（工作台主页）；子页不再显示左下角「设置」。
        settings: page === PAGE_HOME,
      }, content)
    }

    /**
     * 任务面板（v0.18.0 / R-27）：独立 main 面板的装配层。
     *
     * 只做接线：项目清单复用既有 `useDashboard`（GET /projects，只读）给筛选 / 新建用，
     * 「打开会话」复用模块级的 uiWorkspace 适配；任务数据与交互仍由 TaskBoardPanel 内部的
     * useTasks 负责。任务面板不显示左下角设置占位（设置只在工作台保留）。
     */
    function TasksPanel() {
      const dashboard = useDashboard()
      const data = dashboard.state.data
      const projects = data === null || data.projects === undefined ? [] : data.projects
      const pageProps = {
        projects,
        tasks: { openSession: openSessionNow },
      }
      return h(PanelShell, { settings: false }, renderPage(PAGE_TASKS, pageProps))
    }

    /**
     * 示意图面板（v0.37.0 / R-51；v0.39.0 / R-54 把面板级项目记忆与自动打开下沉到能力 ViewModel）：
     * 第三对座位的 main 面板，壳内只有「清单 ↔ 编辑器」两态。
     *
     * 只做接线：项目清单复用 `useDashboard()`（只读 GET /projects，能力之间零 import），
     * 项目选中 / 记忆复用 sketches 能力的 `useSketchPanelSelection`，编辑会话复用 `useSketchEditor`；
     * 真正的读写仍由 sketches 能力的 ViewModel / HTTP 承担。
     */
    function SketchesPanel() {
      const dashboard = useDashboard()
      const data = dashboard.state.data
      const projects = data === null || data.projects === undefined ? [] : data.projects
      const panel = useSketchPanelSelection(projects)
      const editor = useSketchEditor({ projectPath: panel.projectPath })
      useSketchPanelAutoOpen(panel.projectPath, editor)

      const pageProps = {
        sketches: editor,
        sketchesProjectName: sketchProjectNameOf(projects, panel.projectPath),
        projectPath: panel.projectPath,
        projects,
        onSelectProject: panel.selectProject,
        onRefreshProjects: dashboard.reload,
      }
      return h(PanelShell, { settings: false }, renderPage(PAGE_SKETCHES, pageProps))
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
     * 注册三个面板（v0.18.0 / R-27 起工作台 / 任务；v0.37.0 / R-51 起加「UI/UX」）：
     * 逐对降级——某个面板注册失败只 warn，不影响其他面板（INV-3：永不 crash boot）。
     * 设置占位在面板外壳里，不占左栏座位。
     */
    function registerPanel(slots, ctx) {
      const seats = [
        { key: PANEL_KEY, order: PANEL_ORDER, label: panelLabel, component: StudioPanel, icon: PanelIcon },
        { key: TASKS_PANEL_KEY, order: TASKS_PANEL_ORDER, label: tasksPanelLabel, component: TasksPanel, icon: TasksPanelIcon },
        { key: SKETCHES_PANEL_KEY, order: SKETCHES_PANEL_ORDER, label: sketchesPanelLabel, component: SketchesPanel, icon: SketchesPanelIcon },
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
        PanelShell,
        StudioFrame,
        StudioPanel,
        TasksPanel,
        SketchesPanel,
        uiServices,
        bindUiWorkspace,
        openSessionNow,
        registerConfigCard,
      })
    }

    return exportsObject
  },
})
