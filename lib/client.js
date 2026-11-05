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

    /** 失败时给用户的下一步提示（按错误码分流，不重复 host 的文案）。 */
    function errorHintOf(error) {
      const code = error !== null && typeof error === 'object' && asString(error.code) !== '' ? error.code : ''
      if (code === 'NETWORK') {
        return '插件 host 半身可能未激活：确认本插件已装入当前 profile，并重启该 profile 的 GUI。'
      }
      if (code === 'SERVICE_UNAVAILABLE' || code === 'TEMPLATE_NOT_FOUND') return '宿主暂不可用或模板缺失；请稍后重试，或重新生成计划。'
      if (code === 'PLAN_STALE') return '目录或模板在预览后发生变化：请重新生成计划再执行。'
      if (code === 'TARGET_EXISTS') return '目标目录已存在且非空：换一个项目名称，或改用「纳管已有项目」。'
      if (code === 'NOT_FOUND') return '目标目录不存在：检查路径是否正确，或返回候选列表重选。'
      if (code === 'NOT_A_PROJECT') return '该路径不是目录：请填写项目目录的绝对路径。'
      if (code === 'PLAN_UNAVAILABLE') return '目标目录暂时无法生成补齐计划：看上面的警告（常见原因是目录名不是合法 id，或模板缺失）。'
      if (code === 'JOB_BUSY') return '已有任务在运行：等它结束或先取消，再开始新的任务。'
      if (code === 'NO_FETCH') return '当前 GUI 环境不支持 fetch；请升级宿主后重试。'
      if (code === 'INVALID_INPUT') return '按提示修正输入后重试；格式与路径规则由 engine 判定。'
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
    const PAGE_DETAIL = 'detail'

    /** 相对 ROUTE_BASE 的 canonical 路径（与 host operation 一一对应）。 */
    const PROJECTS_PATHS = {
      list: '/projects',
      item: '/projects/item',
      plan: '/projects/operations/plan',
      apply: '/projects/operations/apply',
      jobs: '/projects/jobs',
      cancel: '/projects/jobs/cancel',
    }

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
     * host 的 plan 结果原样进来，这里只做「展示所需的结构化」：文件树行、写入 / 跳过统计、
     * git 动作与警告列表。**不复制引擎的判定**：哪些文件要写、跳过理由、摘要都由 host 算（INV-1），
     * 面板只负责画出来。
     */

    /** 文件动作 → 展示文案与色调（未知动作原样显示）。 */
    const FILE_ACTION_META = {
      write: { label: '新建', tone: 'ok' },
      skip: { label: '跳过', tone: 'muted' },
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
        files.push({ rel, action, label: meta.label, tone: meta.tone, reason: asString(file.reason) })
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

    /** 写入 / 跳过统计。 */
    function planStats(plan) {
      const files = plan !== null && plan !== undefined && Array.isArray(plan.files) ? plan.files : []
      const links = plan !== null && plan !== undefined && Array.isArray(plan.links) ? plan.links : []
      const entries = [...files, ...links]
      let write = 0
      for (const entry of entries) {
        if (entry.action === 'write') write += 1
      }
      return { write, skip: entries.length - write, total: entries.length }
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
     * 表单 + 已确认的差异计划 → apply 入参（带同一份摘要与 createdAt，INV-5）。
     * 显示名称只在「目标目录没有 manifest」时有意义（host 用它写新 manifest）；
     * 已纳管的目录以 manifest 为准，host 会忽略它。
     * @param {unknown} form
     * @param {{ digest?: string, createdAt?: string } | null} plan
     */
    function adoptApplyInputOf(form, plan) {
      const value = normalizeAdoptForm(form)
      const input = { path: value.path }
      if (value.displayName !== '') input.displayName = value.displayName
      // 目标目录已有 manifest 时 host 以 manifest 的模板为准；这里只在用户显式选择时传。
      if (value.template !== '') input.template = value.template
      if (value.skills.length > 0) input.skills = value.skills
      if (value.mergeManifest === true) input.mergeManifest = true
      input.planDigest = plan !== null && plan !== undefined ? asString(plan.digest) : ''
      input.createdAt = plan !== null && plan !== undefined ? asString(plan.createdAt) : ''
      return input
    }

    // ==== src/client/capabilities/projects/model/project-detail.js ====
    /**
     * dsh-vibe-studio — client Model：项目详情（只读，R-12）
     *
     * 详情页的数据来自 host 既有的只读路由 `GET /project?path=`（与纳管预览同一条，D2 / D16 风格）：
     * 目录归属（managed）+ manifest + adopt 差异计划 + warning。**路由集合仍 5 条**，不新增端点。
     *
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
      }
    }

    /** 读目标目录详情与差异计划（只读；INV-5）。 */
    async function fetchProjectDetail(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const path = asString(settings.path).trim()
      if (path === '') throw apiErrorOf('缺少目标目录路径，无法生成差异计划。', 'INVALID_INPUT')
      // 预览必须带上「模板 / 技能 / 是否合并 manifest」，否则预览与执行会算出不同摘要（PLAN_STALE）。
      const query = ['path=' + encodeURIComponent(path)]
      const template = asString(settings.template).trim()
      if (template !== '') query.push('template=' + encodeURIComponent(template))
      const skills = Array.isArray(settings.skills) ? settings.skills.filter((item) => typeof item === 'string' && item !== '') : []
      if (skills.length > 0) query.push('skills=' + encodeURIComponent(skills.join(',')))
      if (settings.mergeManifest === true) query.push('mergeManifest=1')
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
      return {
        jobId: asString(record.jobId),
        status: asString(record.status) || 'running',
        next: typeof record.next === 'number' && record.next > 0 ? record.next : 0,
        lines,
        truncated: record.truncated === true,
        plan,
        outcome: result === undefined
          ? null
          : { changed: Number.isFinite(changed) ? changed : 0, skipped: Number.isFinite(skipped) ? skipped : 0 },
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
     * @param {{ configuredParent?: string, onCreated?: Function, openSession?: Function, fetchImpl?: Function, pollIntervalMs?: number }} [options]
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

      function reset() {
        backToForm()
        setForm(emptyCreateForm())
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
        jumped.current = false
        setPhase('form')
      }

      function reset() {
        backToForm()
        setForm(emptyAdoptForm())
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
          input: adoptApplyInputOf(form, detail.plan),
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
      }
    }

    // ==== src/client/capabilities/projects/view/theme.js ====
    /**
     * dsh-vibe-studio — client View：DSH 风格样式表（设计令牌 + 插件私有样式）
     *
     * 目标：面板和宿主 DSH GUI 看起来是同一套 UI——字号 / 行高 / 圆角 / 间距 / 深色浅色都跟随
     * 宿主的 `--dsw-alias-*` 设计令牌（hero 截图里的「插件」页即这套规格）。
     *
     * 为什么是「注入一张样式表」而不是继续写内联样式：
     * - 宿主按钮 / 卡片 / 输入框的 hover、active、focus-visible、disabled 都是伪类状态，
     *   内联 style 表达不了；插件私有样式表可以，且不引第三方 CSS / 图标包（INV-4 零依赖）。
     * - 每个 `var()` 都带中性 fallback，拿不到宿主令牌时仍可读（深色主题的取值作兜底）。
     *
     * 约束：类名统一 `vibe-` 前缀，只作用于本插件（宿主页面里已有 `--dsw-*` 变量，不需要 shadow DOM）；
     * 样式表注入幂等（按 data 属性去重），不碰宿主节点。
     */

    /** 样式表注入标记（同一次会话只插一次；HMR 重复执行也安全）。 */
    const STYLE_ATTR = 'data-dsh-vibe-studio-style'

    /** 插件私有样式表：全部类名 `vibe-` 前缀，颜色 / 圆角 / 字体跟随 DSH 设计令牌。 */
    const STYLES = `
    /* ---------- 页面骨架（对齐 DSH 插件页：标题 20/28、副标题 13/20、内容最大 960） ---------- */
    .vibe-root {
      box-sizing: border-box;
      height: 100%;
      min-height: 100%;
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
    .vibe-shell {
      position: relative;
      height: 100%;
      min-height: 0;
    }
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
    .vibe-switch-item:focus-visible,
    .vibe-settings-btn:focus-visible,
    .vibe-input:focus-visible,
    .vibe-select:focus-visible,
    .vibe-candidate:focus-visible {
      outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #7aaaff));
      outline-offset: 2px;
    }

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

    /* ---------- 滚动条（跟随 DSH 细滚动条） ---------- */
    .vibe-root,
    .vibe-tree,
    .vibe-log { scrollbar-width: thin; scrollbar-color: var(--dsw-alias-scrollbar-bg-l2, #545557) transparent; }
    .vibe-root::-webkit-scrollbar,
    .vibe-tree::-webkit-scrollbar,
    .vibe-log::-webkit-scrollbar { width: 5px; height: 5px; }
    .vibe-root::-webkit-scrollbar-thumb,
    .vibe-tree::-webkit-scrollbar-thumb,
    .vibe-log::-webkit-scrollbar-thumb { border-radius: 999px; background: var(--dsw-alias-scrollbar-bg-l2, #545557); }
    .vibe-root::-webkit-scrollbar-thumb:hover,
    .vibe-tree::-webkit-scrollbar-thumb:hover,
    .vibe-log::-webkit-scrollbar-thumb:hover { background: var(--dsw-alias-scrollbar-hover-l2, #65676b); }
    .vibe-root::-webkit-scrollbar-track,
    .vibe-tree::-webkit-scrollbar-track,
    .vibe-log::-webkit-scrollbar-track { background: transparent; }
    `

    /** 幂等注入样式表：拿不到 document 时静默跳过（Node 探针 / 非 web 宿主）。 */
    function injectStyles() {
      try {
        if (typeof document === 'undefined' || document === null) return false
        if (typeof document.querySelector !== 'function' || typeof document.createElement !== 'function') return false
        if (document.querySelector('style[' + STYLE_ATTR + ']') !== null) return false
        const style = document.createElement('style')
        style.setAttribute(STYLE_ATTR, '')
        style.textContent = STYLES
        const parent = document.head !== null && document.head !== undefined ? document.head : document.body
        if (parent === null || parent === undefined || typeof parent.appendChild !== 'function') return false
        parent.appendChild(style)
        return true
      } catch {
        /* 样式注入失败不影响功能：组件仍有语义与默认排版 */
        return false
      }
    }

    /** 按钮类名（主按钮 / 次要按钮；hover / focus / disabled 由样式表负责）。 */
    function buttonClass(variant) {
      return variant === 'primary' ? 'vibe-btn vibe-btn--primary' : 'vibe-btn vibe-btn--secondary'
    }

    injectStyles()

    // ==== src/client/capabilities/projects/view/components.js ====
    /**
     * dsh-vibe-studio — client View：可复用组件（只负责画出来）
     *
     * 全部是函数组件 + React.createElement（无 JSX，未接编译链）；不取数、不发请求、不读宿主服务。
     * 排版 / 颜色走 theme.js 的 `vibe-` 类名（DSH 设计令牌），本文件不写颜色值。
     * 文案只做展示，错误文案与提示分别来自 Model 的 errorMessageOf / errorHintOf。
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

    /** 左栏入口图标：自绘 2×2 看板方块，不引图标包、不读宿主服务。 */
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
        strokeWidth: active ? 1.7 : 1.3,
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

    /** 小图标：加号 / 刷新 / 文件夹 / 齿轮（与 DSH 工具栏按钮同一笔触，避免引图标包）。 */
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

    /**
     * 工作台面板左下角的「设置」入口（v0.14.0 占位）。
     *
     * 由组合根的外壳（`.vibe-shell`）绝对定位在**面板内容区左下角**（不是应用左栏底部）：
     * 图标 + 「设置」文字、无边框的安静按钮，hover 才出底色。**本版不打开任何内容**——
     * 用户明确「暂时只是个占位，不添加内容」，所以 click 是空操作，等后续设置子页接入。
     */
    function PanelSettingsButton() {
      return h('div', { className: 'vibe-settings-dock', 'data-vibe-settings-dock': '' },
        h('button', {
          type: 'button',
          className: 'vibe-settings-btn',
          'data-vibe-settings': '',
          title: '设置（占位：内容后续接入）',
          'aria-label': '设置',
          onClick() {
            /* 占位：v0.14.0 不打开设置内容（用户指定「暂时只是个占位」）。 */
          },
        }, h(Icon, { name: 'settings' }), '设置'),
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

    // ==== src/client/capabilities/projects/view/detail-panel.js ====
    /**
     * dsh-vibe-studio — client View：项目详情子页（R-12）
     *
     * 纯展示：详情数据与刷新动作来自 useProjectDetail（ViewModel），本文件不取数、不发请求、
     * 不做校验规则；全部状态与计划内容都是 host 只读路由 `GET /project?path=` 的结论（INV-1）。
     *
     * 页面只读：元信息 + 补齐差异预览；真正写盘的「确认补齐」仍留在纳管子页（INV-5）。
     * 排版 / 颜色走 theme.js 的 `vibe-` 类名（DSH 设计令牌），组件里不写颜色值。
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
            '常见原因是目标目录不在配置的项目父目录内、目录名不是合法 id，或模板缺失；不影响查看上面的元信息。'),
        )
      }
      const stats = planStats(plan)
      return h('div', { className: 'vibe-section', 'data-vibe-detail-diff': String(stats.write) },
        h('h3', { className: 'vibe-section-title' }, '补齐差异（只读预览，不会写盘）'),
        h('p', { className: 'vibe-meta' }, stats.write === 0
          ? '当前没有缺失文件（已有 ' + String(stats.skip) + ' 项会跳过；零覆盖）。'
          : '将补齐 ' + String(stats.write) + ' 项，已有 ' + String(stats.skip) + ' 项会跳过（零覆盖）。'),
        h(PlanFileRows, { rows: planRows(plan) }),
        h('p', { className: 'vibe-field-hint' },
          'manifest：' + manifestSummaryOf(plan.manifestAction) + '；git：' + gitSummaryOf(plan.git) +
            '；计划摘要：' + shortDigestOf(plan.digest) + '。'),
        h(WarningBar, { warnings: plan.warnings }),
      )
    }

    /** 详情子页：头部（返回 / 刷新）+ 元信息 + 只读差异；加载 / 失败态同样有可读文案。 */
    function DetailPanel(props) {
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
      const stateMeta = detailStateOf(detail)
      const subtitle = detail === null || detail === undefined
        ? '读取项目元信息与只读补齐预览…'
        : (manifest !== null && manifest.displayName !== '' ? manifest.displayName : detail.dirName) +
          '（' + (manifest !== null && manifest.id !== '' ? manifest.id : '未纳管') + '）'

      const header = h('div', { className: 'vibe-head' },
        h('div', { className: 'vibe-heading' },
          h('h2', { className: 'vibe-title' }, '项目详情'),
          h('p', { className: 'vibe-subtitle' }, subtitle),
        ),
        h('div', { className: 'vibe-actions' },
          h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onBack }, '返回看板'),
          h('button', {
            type: 'button',
            className: buttonClass('secondary'),
            disabled: loading || refreshing,
            onClick: detailSource.reload,
            title: '重新读取项目详情（只读）',
          }, h(Icon, { name: 'refresh' }), refreshing ? '刷新中…' : '刷新'),
        ),
      )

      let body
      if (detail === null && failure !== null) {
        body = h('div', null,
          h(ErrorBox, { error: failure, title: '读不到项目详情', fallback: '读取项目详情失败。' }),
          h('div', { className: 'vibe-footer' },
            h('button', { type: 'button', className: buttonClass('primary'), onClick: detailSource.reload }, '重试'),
            h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onBack }, '返回看板'),
          ),
        )
      } else if (detail === null) {
        body = h('div', { className: 'vibe-loading', role: 'status', 'aria-live': 'polite' }, '正在读取项目详情…')
      } else {
        const stale = failure === null
          ? null
          : h('div', { className: 'vibe-stale', role: 'status' },
            '刷新失败：' + errorMessageOf(failure) + '（下面是上一次的结果）')
        const manifestWarning = detail.manifestError === ''
          ? null
          : h(WarningBar, { warnings: ['manifest 无法读取：' + detail.manifestError] })
        const unmanaged = detail.managed === true || detail.manifestError !== ''
          ? null
          : h(NoticeBar, null, '该目录还没有 vibe-studio.json（未纳管）；可在纳管子页补齐后接入。')
        const canAdopt = detail.plan !== null && detail.plan !== undefined
        body = h('div', null,
          stale,
          manifestWarning,
          unmanaged,
          h('div', { className: 'vibe-panel', 'data-vibe-page': 'project-detail' },
            h(DetailSummaryRows, { rows: detailRowsOf(detail, manifest, stateMeta, props.templates) }),
          ),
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
            h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onBack }, '返回看板'),
          ),
        )
      }

      return h('div', { className: 'vibe-root', 'data-vibe-studio-detail': '' },
        h('div', { className: 'vibe-page' },
          header,
          h('div', { className: 'vibe-body' }, body),
        ),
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
     * 排版 / 颜色走 theme.js 的 `vibe-` 类名（DSH 设计令牌），组件里不写颜色值与内联样式。
     */

    /** 归属一句话：目标目录是否已被管理（判定来自 host 的 inspectProject）。 */
    function ownershipTextOf(detail) {
      if (detail === null || detail === undefined) return ''
      if (detail.managed === true) return '已纳管（只补齐缺失项，已有内容零覆盖）'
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

    /** 阶段二：差异预览（只读；确认后才会补齐，零覆盖）。 */
    function AdoptPreviewSection(props) {
      const wizard = props.wizard
      const plan = wizard.plan
      if (plan === null || plan === undefined) return null
      const detail = wizard.detail
      const stats = wizard.planStats === null || wizard.planStats === undefined
        ? { write: 0, skip: 0, total: 0 }
        : wizard.planStats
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
        detail !== null && detail !== undefined && detail.managed === true
          ? h(Toggle, {
            field: 'mergeManifest',
            label: '同时合并 manifest.skills（默认不改 manifest）',
            checked: wizard.form.mergeManifest === true,
            hint: '勾选后计划把 manifest 标成「更新」并合并 skills；模板文件仍零覆盖。切换会重新生成计划。',
            onChange: wizard.setMergeManifest,
          })
          : null,
        h('div', { className: 'vibe-section' },
          h('h3', { className: 'vibe-section-title' }, '补齐计划（只写缺失文件）'),
          h(PlanFileRows, { rows: wizard.planRows }),
        ),
        manifestError === '' ? null : h(WarningBar, { warnings: ['manifest 无法读取：' + manifestError] }),
        h(WarningBar, { warnings: plan.warnings }),
        h('div', { className: 'vibe-footer' },
          h('button', { type: 'button', className: buttonClass('primary'), onClick: wizard.submitApply }, '确认补齐'),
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
      const degraded = job !== null && job !== undefined && job.degraded === true
      const target = targetPathOf(wizard.plan)
      const handover = wizard.handover
      const hasHandover = handover !== null && handover !== undefined && handover.delivered === true
      return h('div', null,
        h(NoticeBar, { tone: 'ok' },
          '已纳管：写入 ' + String(changed) + ' 个文件，跳过 ' + String(skipped) + ' 个（零覆盖）' +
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
              h('p', { className: 'vibe-subtitle' }, '选既有目录 → 差异预览（只读）→ 确认后零覆盖补齐；只补缺失文件，不覆盖已有内容。'),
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
     * 四页（主页看板 / 创建 / 纳管 / 详情）注册进 client kernel 的页面表；
     * hooks 在组合根里调用，本文件只做「page id → 渲染」的映射，不取数、不发请求。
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
        id: PAGE_DETAIL,
        render: (props) => h(DetailPanel, {
          detail: props.detail,
          templates: props.templates,
          onBack: props.onBack,
          onAdopt: props.onAdoptFor,
        }),
      },
    ]

    for (const page of PROJECT_PAGES) registerPage(page)
    setDefaultPage(PAGE_HOME)

    // ==== src/client/app.js ====
    /**
     * dsh-vibe-studio — client 组合根（装配层）
     *
     * 只做三件事：页面切换（主页看板 ↔ 创建子页 ↔ 纳管子页 ↔ 项目详情子页）、座位注册、契约导出；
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
     * 工作台外壳：面板内容 + 左下角「设置」占位入口。
     *
     * 宿主给 `main` 座位一整列；`.vibe-shell` 撑满这列并成为定位锚点，内容区
     * （`.vibe-root`）自己滚动，设置按钮是滚动层之外的兄弟节点——所以它常驻面板左下角、
     * 不随项目卡片滚走（2026-11-05 用户指定位置：面板内容区左下角，不是应用左栏底部）。
     */
    function StudioFrame(props) {
      return h('div', { className: 'vibe-shell' },
        props.children,
        h(PanelSettingsButton),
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
      const data = dashboard.state.data
      const configuredParent = data === null || data.parent === null ? '' : data.parent
      const reload = dashboard.reload

      const goHome = useCallback(() => {
        setPage(PAGE_HOME)
        reload()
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

      // 点项目卡 → 详情子页；同一项目再次打开时显式刷新（路径没变不会触发 effect）。
      const openProject = useCallback((path) => {
        const target = asString(path)
        setDetailPath(target)
        setPage(PAGE_DETAIL)
        if (target !== '' && target === detailPath) projectDetail.reload()
      }, [detailPath, projectDetail.reload])

      // 详情页「去纳管子页补齐」：只预填路径并切页，真正的预览 / 写盘仍由纳管子页承担（INV-5）。
      const goAdoptFor = useCallback((path) => {
        adopt.reset()
        const target = asString(path)
        if (target !== '') adopt.setField('path', target)
        setHomeNotice('')
        setPage(PAGE_ADOPT)
      }, [adopt.reset, adopt.setField])

      const goCreate = useCallback(() => {
        wizard.reset()
        setHomeNotice('')
        setPage(PAGE_CREATE)
      }, [wizard.reset])

      const goAdopt = useCallback(() => {
        adopt.reset()
        setHomeNotice('')
        setPage(PAGE_ADOPT)
      }, [adopt.reset])

      const templates = data === null || data.templates === undefined ? [] : data.templates
      const skills = data === null || data.skills === undefined ? [] : data.skills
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
        onOpen: openProject,
        onCreate: goCreate,
        onAdopt: goAdopt,
        onBack: goHome,
        onRescan: reload,
        onAdoptFor: goAdoptFor,
      }
      const content = renderPage(page, pageProps)
        ?? h(DashboardPanel, { dashboard, notice: homeNotice, onCreate: goCreate, onOpen: openProject })
      return h(StudioFrame, null, content)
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

    /** 主面板与左栏入口的 key / id 必须相等，这里集中注册（设置占位在面板外壳里，不占左栏座位）。 */
    function registerPanel(slots) {
      if (typeof slots.inject === 'function') {
        slots.inject('main', () => slots.register({ name: 'main', key: PANEL_KEY }, StudioPanel))
        slots.inject('sidebar.panellist', () => slots.register(
          { name: 'sidebar.panellist', id: PANEL_KEY, order: PANEL_ORDER, label: panelLabel },
          PanelIcon,
        ))
        return
      }
      slots.register({ name: 'main', key: PANEL_KEY }, StudioPanel)
      slots.register({ name: 'sidebar.panellist', id: PANEL_KEY, order: PANEL_ORDER, label: panelLabel }, PanelIcon)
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
            registerPanel(slots)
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
      exportsObject.__internals = {
        PANEL_KEY,
        PANEL_ORDER,
        ROUTE_BASE,
        CONFIG_NAMESPACE,
        CONFIG_SLOT,
        CONFIG_FIELD,
        // 会话交接（R-11）
        uiServices,
        bindUiWorkspace,
        openSessionNow,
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
        registerConfigCard,
        ProjectParentCard,
        PAGE_HOME,
        PAGE_CREATE,
        PAGE_ADOPT,
        PAGE_DETAIL,
        // client kernel 页面注册表（R-21）：能力注册 / 渲染 / 默认页
        registerPage,
        setDefaultPage,
        renderPage,
        pageIds,
        panelLabel,
        stateMeta,
        apiUrl,
        normalizeProjects,
        emptyKindOf,
        fetchProjects,
        StudioApiError,
        errorMessageOf,
        errorHintOf,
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
        normalizeJob,
        appendLines,
        isJobTerminal,
        startRun,
        fetchJobState,
        requestCancel,
        useDashboard,
        useProjectDetail,
        useCreateWizard,
        useAdoptWizard,
        trackJob,
        wizardStepOf,
        StudioPanel,
        DashboardPanel,
        DetailPanel,
        CreatePanel,
        AdoptPanel,
        PanelIcon,
        PageSwitch,
        PanelSettingsButton,
        StudioFrame,
        LogPanel,
        Stepper,
        Field,
        Select,
        TemplateSelect,
        SkillPicker,
        manifestSummaryOf,
        filterSkillsForTemplate,
        CandidateList,
      }
    }

    return exportsObject
  },
})
