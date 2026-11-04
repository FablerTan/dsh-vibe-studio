/* 生成文件，请勿手改：由 scripts/build-client.mjs 从 src/client/** 拼装（零第三方依赖）。 */
window.__ModuleLoader__.load({
  id: "dsh-vibe-studio",
  factory(require) {
    const React = require("react")
    const { createElement: h, Fragment, useCallback, useEffect, useMemo, useRef, useState } = React

    // ==== src/client/model/constants.js ====
    /**
     * dsh-vibe-studio — client Model：身份常量与路由地址
     *
     * 左栏入口 id / 主面板 key / 路由前缀只有这一处定义；Model 层不碰 React、不碰 DOM
     * （structure.md §3 的落位四问）。
     */

    /** 主面板 key = 左栏入口 id（两处必须相等，宿主靠它把图标与面板连起来）。 */
    const PANEL_KEY = 'vibe-studio'

    /** 左栏入口排序（shipped 全局面板之间给一个靠前但留余量的位置）。 */
    const PANEL_ORDER = 30

    /** host 路由前缀 = 插件名（D2）。 */
    const ROUTE_BASE = '/dsh-vibe-studio'

    /** 面板内页面：主页看板 / 创建子页（纳管子页在 R-10 接入）。 */
    const PAGE_HOME = 'home'
    const PAGE_CREATE = 'create'

    /** 左栏入口显示名（宿主用它做可见文字 / 无障碍名 / 收起态提示）。 */
    function panelLabel() {
      return '工作台'
    }

    /** 路由地址（相对当前 origin，同一 webServer）。 */
    function apiUrl(path) {
      return ROUTE_BASE + path
    }

    // ==== src/client/model/envelope.js ====
    /**
     * dsh-vibe-studio — client Model：HTTP 信封与错误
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
      if (code === 'JOB_BUSY') return '已有任务在运行：等它结束或先取消，再开始新的任务。'
      if (code === 'NO_FETCH') return '当前 GUI 环境不支持 fetch；请升级宿主后重试。'
      if (code === 'INVALID_INPUT') return '按提示修正输入后重试；格式与路径规则由 engine 判定。'
      return '可返回修改后重试；若持续失败，检查插件是否已随 profile 加载。'
    }

    // ==== src/client/model/projects.js ====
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

    /** 归一化 host 的 projects 返回值。 */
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
        })
      }
      return { parent, projects, warnings: asStringList(record.warnings) }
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

    // ==== src/client/model/plan-preview.js ====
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
        manifestAction: asString(manifest.action) || 'write',
        git: { enabled: git.enabled === true, init: git.init === true, hook: git.hook === true },
        warnings: asStringList(record.warnings),
      }
    }

    /** 写入 / 跳过统计。 */
    function planStats(plan) {
      const files = plan !== null && plan !== undefined && Array.isArray(plan.files) ? plan.files : []
      let write = 0
      for (const file of files) {
        if (file.action === 'write') write += 1
      }
      return { write, skip: files.length - write, total: files.length }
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
      return flattenTree(buildFileTree(files), 0, [])
    }

    // ==== src/client/model/create-form.js ====
    /**
     * dsh-vibe-studio — client Model：创建表单
     *
     * 这里只判「有没有填」（表单必填项），**不校验格式**：id 是否合法、路径是否存在 / 是否越界、
     * 目标目录是否已存在，全部由 host 引擎判定并返回稳定错误码（INV-1 / INV-7）。
     * 面板只负责把用户输入整理成 host 的 plan / apply 入参。
     */

    /** 创建表单的初始值。 */
    function emptyCreateForm() {
      return { id: '', displayName: '', parent: '', git: true }
    }

    function normalizeCreateForm(raw) {
      const record = asRecord(raw) ?? {}
      return {
        id: asString(record.id).trim(),
        displayName: asString(record.displayName).trim(),
        parent: asString(record.parent).trim(),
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
      return input
    }

    /** 表单 + 已确认的计划 → apply 入参（带摘要与 createdAt，INV-5 的确认同一份计划）。 */
    function applyInputOf(form, plan, configuredParent) {
      const input = planInputOf(form, configuredParent)
      input.planDigest = plan !== null && plan !== undefined ? asString(plan.digest) : ''
      input.createdAt = plan !== null && plan !== undefined ? asString(plan.createdAt) : ''
      return input
    }

    // ==== src/client/model/job.js ====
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

    /** 起任务：POST /run { action, kind, input } → { jobId }（202）。 */
    async function startRun(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const value = await requestEnvelope('/run', {
        method: 'POST',
        body: { action: settings.action, kind: settings.kind, input: settings.input },
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '无法启动任务。',
      })
      const record = asRecord(value) ?? {}
      const jobId = asString(record.jobId)
      if (jobId === '') throw apiErrorOf('host 没有返回 jobId；任务未启动。', 'INVALID_RESPONSE')
      return { jobId }
    }

    /** 轮询任务状态与增量日志：GET /state?job=&since=。 */
    async function fetchJobState(options) {
      const settings = options !== null && typeof options === 'object' ? options : {}
      const jobId = asString(settings.jobId)
      if (jobId === '') throw apiErrorOf('缺少 jobId，无法查询任务状态。', 'INVALID_INPUT')
      const since = typeof settings.since === 'number' && settings.since > 0 ? settings.since : 0
      const value = await requestEnvelope('/state?job=' + encodeURIComponent(jobId) + '&since=' + String(since), {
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
      const value = await requestEnvelope('/cancel', {
        method: 'POST',
        body: { jobId },
        fetchImpl: settings.fetchImpl,
        signal: settings.signal,
        failureMessage: '取消任务失败。',
      })
      const record = asRecord(value) ?? {}
      return { jobId: asString(record.jobId) || jobId, status: asString(record.status) }
    }

    // ==== src/client/viewmodel/use-dashboard.js ====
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

    // ==== src/client/viewmodel/use-create-wizard.js ====
    /**
     * dsh-vibe-studio — client ViewModel：创建子页状态机（R-9）
     *
     * 流程（product-vision §2.2）：填表 → 生成计划（只读）→ 计划预览 → 确认执行 → 逐行日志 → 完成。
     * 阶段：form → planning → preview → applying → done | failed | cancelled。
     * 纪律：只有用户点击「生成计划 / 确认执行」才发写请求（INV-5）；执行必须带同一份计划摘要
     * （host 重算后比对，不一致即 PLAN_STALE）；轮询用增量日志并保证终态一定被处理（INV-6）。
     */

    const POLL_INTERVAL_MS = 700

    function delay(ms) {
      return new Promise((resolve) => {
        setTimeout(resolve, typeof ms === 'number' && ms >= 0 ? ms : 0)
      })
    }

    /** 步骤指示：1 填表 · 2 计划预览 · 3 执行日志。 */
    function wizardStepOf(phase) {
      if (phase === 'form') return 1
      if (phase === 'planning' || phase === 'preview') return 2
      return 3
    }

    /**
     * @param {{ configuredParent?: string, onCreated?: Function, fetchImpl?: Function, pollIntervalMs?: number }} [options]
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

      /** 回到填表：作废正在跑的任务轮询，保留已填内容（用户改了再生成计划）。 */
      function backToForm() {
        runToken.current += 1
        setJob(null)
        setPlan(null)
        setError(null)
        setIssues([])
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
        setError(null)
        setIssues([])
        setJob(null)
        setPhase(action === 'plan' ? 'planning' : 'applying')
        let jobId = ''
        try {
          const started = await startRun({ action, kind: 'create', input, fetchImpl: settings.fetchImpl })
          jobId = started.jobId
        } catch (failure) {
          if (token !== runToken.current) return
          setError(failure)
          setPhase('failed')
          return
        }
        if (token !== runToken.current) return
        let since = 0
        for (;;) {
          await delay(pollIntervalMs)
          if (token !== runToken.current) return
          let snapshot
          try {
            snapshot = await fetchJobState({ jobId, since, fetchImpl: settings.fetchImpl })
          } catch (failure) {
            if (token !== runToken.current) return
            setError(failure)
            setPhase('failed')
            return
          }
          if (token !== runToken.current) return
          if (snapshot === null) continue
          since = snapshot.next
          setJob((current) => ({
            ...snapshot,
            lines: appendLines(current === null || current === undefined ? [] : current.lines, snapshot.lines),
          }))
          if (!isJobTerminal(snapshot.status)) continue
          if (snapshot.status === 'failed') {
            setError(snapshot.error === null ? { code: 'JOB_FAILED', message: '任务失败。' } : snapshot.error)
            setPhase('failed')
            return
          }
          if (snapshot.status === 'cancelled') {
            setPhase('cancelled')
            return
          }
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
          if (typeof settings.onCreated === 'function') settings.onCreated()
          return
        }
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
        phase,
        step: wizardStepOf(phase),
        issues,
        plan,
        planRows: plan === null ? [] : planRows(plan),
        planStats: plan === null ? null : planStats(plan),
        job,
        error,
        configuredParent,
        submitPlan,
        submitApply,
        cancel,
        backToForm,
        reset,
      }
    }

    // ==== src/client/view/theme.js ====
    /**
     * dsh-vibe-studio — client View：样式与按钮变体（只负责画出来）
     *
     * 样式不依赖宿主主题变量，只用半透明灰 / 蓝 / 绿 / 黄 / 红，深色与浅色主题下都能读；
     * 不引图标包、不读宿主样式服务（INV-4 零依赖）。
     */

    const styles = {
      root: {
        boxSizing: 'border-box',
        minHeight: '100%',
        height: '100%',
        overflowY: 'auto',
        padding: '20px 22px 28px',
        color: 'inherit',
        fontSize: 13,
        lineHeight: 1.6,
      },
      header: { display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-start' },
      headerText: { flex: '1 1 260px', minWidth: 0 },
      title: { margin: 0, fontSize: 17, fontWeight: 600, letterSpacing: 0.2 },
      subtitle: { margin: '4px 0 0', opacity: 0.62, fontSize: 12 },
      actions: { display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
      metaLine: { marginTop: 10, fontSize: 12, opacity: 0.55, wordBreak: 'break-all' },
      body: { marginTop: 16 },
      grid: {
        listStyle: 'none',
        margin: 0,
        padding: 0,
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))',
        gap: 12,
      },
      card: {
        border: '1px solid rgba(128,128,128,0.32)',
        borderRadius: 10,
        background: 'rgba(127,127,127,0.07)',
        padding: '12px 13px',
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
      },
      cardTop: { display: 'flex', gap: 8, alignItems: 'center', minWidth: 0 },
      cardName: {
        flex: 1,
        minWidth: 0,
        fontWeight: 600,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      },
      cardMeta: { display: 'flex', gap: 6, alignItems: 'center', fontSize: 11, opacity: 0.66, minWidth: 0 },
      mono: { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 11 },
      code: {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: '0.94em',
        padding: '1px 4px',
        borderRadius: 4,
        background: 'rgba(127,127,127,0.16)',
      },
      cardPath: {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: 11,
        opacity: 0.55,
        wordBreak: 'break-all',
      },
      badge: {
        flex: '0 0 auto',
        fontSize: 11,
        lineHeight: '18px',
        padding: '0 7px',
        borderRadius: 999,
        border: '1px solid transparent',
        whiteSpace: 'nowrap',
      },
      notice: {
        marginTop: 12,
        padding: '8px 10px',
        borderRadius: 8,
        border: '1px solid rgba(64,132,255,0.45)',
        background: 'rgba(64,132,255,0.10)',
        fontSize: 12,
      },
      noticeOk: {
        marginTop: 12,
        padding: '8px 10px',
        borderRadius: 8,
        border: '1px solid rgba(64,160,90,0.45)',
        background: 'rgba(64,160,90,0.10)',
        fontSize: 12.5,
      },
      warning: {
        marginTop: 12,
        padding: '8px 10px',
        borderRadius: 8,
        border: '1px solid rgba(214,158,46,0.45)',
        background: 'rgba(214,158,46,0.10)',
        fontSize: 12,
      },
      empty: {
        marginTop: 18,
        padding: '28px 22px',
        borderRadius: 12,
        border: '1px dashed rgba(128,128,128,0.45)',
        textAlign: 'center',
      },
      emptyTitle: { margin: 0, fontSize: 15, fontWeight: 600 },
      emptyBody: { margin: '8px auto 0', maxWidth: 520, fontSize: 12.5, opacity: 0.7 },
      emptyActions: { marginTop: 16, display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' },
      loading: { padding: '26px 4px', fontSize: 12.5, opacity: 0.6 },
      error: {
        marginTop: 14,
        padding: '14px 16px',
        borderRadius: 10,
        border: '1px solid rgba(229,72,77,0.45)',
        background: 'rgba(229,72,77,0.08)',
      },
      errorTitle: { margin: 0, fontSize: 13.5, fontWeight: 600 },
      errorBody: { margin: '6px 0 0', fontSize: 12.5, opacity: 0.8 },
      errorHint: { margin: '6px 0 0', fontSize: 12, opacity: 0.6 },
      stale: { marginTop: 12, fontSize: 12, color: '#c0392b' },
      stepBar: { marginTop: 12, display: 'flex', gap: 10, alignItems: 'center', fontSize: 12, flexWrap: 'wrap' },
      step: { padding: '1px 8px', borderRadius: 999, border: '1px solid rgba(128,128,128,0.35)', opacity: 0.55 },
      stepActive: {
        padding: '1px 8px',
        borderRadius: 999,
        border: '1px solid rgba(64,132,255,0.55)',
        background: 'rgba(64,132,255,0.14)',
        opacity: 1,
      },
      stepArrow: { opacity: 0.35 },
      section: { marginTop: 16 },
      sectionTitle: { margin: '0 0 8px', fontSize: 13, fontWeight: 600 },
      form: { marginTop: 14, display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 560 },
      field: { display: 'flex', flexDirection: 'column', gap: 4 },
      fieldLabel: { fontSize: 12.5, fontWeight: 600 },
      fieldHint: { fontSize: 11.5, opacity: 0.55 },
      input: {
        boxSizing: 'border-box',
        font: 'inherit',
        fontSize: 12.5,
        padding: '6px 9px',
        borderRadius: 8,
        border: '1px solid rgba(128,128,128,0.45)',
        background: 'rgba(127,127,127,0.08)',
        color: 'inherit',
        width: '100%',
      },
      readonlyRow: { display: 'flex', flexDirection: 'column', gap: 4 },
      checkRow: { display: 'flex', gap: 8, alignItems: 'flex-start' },
      checkLabel: { fontSize: 12.5, fontWeight: 600 },
      issueList: { margin: 0, padding: '0 0 0 18px', color: '#d96363', fontSize: 12.5 },
      summary: {
        marginTop: 14,
        display: 'grid',
        gridTemplateColumns: 'max-content minmax(0, 1fr)',
        gap: '4px 14px',
        fontSize: 12.5,
      },
      summaryKey: { opacity: 0.6, whiteSpace: 'nowrap' },
      summaryValue: { minWidth: 0, wordBreak: 'break-all' },
      tree: {
        marginTop: 10,
        border: '1px solid rgba(128,128,128,0.28)',
        borderRadius: 10,
        padding: '10px 12px',
        background: 'rgba(127,127,127,0.05)',
        maxHeight: 280,
        overflowY: 'auto',
      },
      treeRow: { display: 'flex', gap: 8, alignItems: 'center', minWidth: 0, fontSize: 12 },
      treeName: { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 11.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      treeNote: { fontSize: 11, opacity: 0.5, whiteSpace: 'nowrap' },
      log: {
        marginTop: 10,
        maxHeight: 260,
        overflowY: 'auto',
        border: '1px solid rgba(128,128,128,0.3)',
        borderRadius: 10,
        background: 'rgba(0,0,0,0.18)',
        padding: '8px 10px',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: 11.5,
        lineHeight: 1.7,
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-all',
      },
      logEmpty: { opacity: 0.45 },
      logLine: { opacity: 0.9 },
      footer: { marginTop: 18, display: 'flex', gap: 8, flexWrap: 'wrap' },
    }

    const BUTTON_BASE = {
      font: 'inherit',
      fontSize: 12.5,
      lineHeight: '20px',
      padding: '5px 12px',
      borderRadius: 8,
      border: '1px solid rgba(128,128,128,0.5)',
      background: 'rgba(127,127,127,0.12)',
      color: 'inherit',
      cursor: 'pointer',
      whiteSpace: 'nowrap',
    }

    const BUTTON_PRIMARY = {
      ...BUTTON_BASE,
      border: '1px solid transparent',
      background: 'rgba(64,132,255,0.88)',
      color: '#ffffff',
      fontWeight: 600,
    }

    const BUTTON_DISABLED = { opacity: 0.5, cursor: 'default' }

    function buttonStyle(variant, disabled) {
      const base = variant === 'primary' ? BUTTON_PRIMARY : BUTTON_BASE
      return disabled === true ? { ...base, ...BUTTON_DISABLED } : base
    }

    const TONE_STYLES = {
      ok: { borderColor: 'rgba(64,160,90,0.55)', background: 'rgba(64,160,90,0.16)' },
      warn: { borderColor: 'rgba(214,158,46,0.55)', background: 'rgba(214,158,46,0.16)' },
      muted: { borderColor: 'rgba(128,128,128,0.45)', background: 'rgba(127,127,127,0.12)' },
    }

    // ==== src/client/view/components.js ====
    /**
     * dsh-vibe-studio — client View：可复用组件（只负责画出来）
     *
     * 全部是函数组件 + React.createElement（无 JSX，未接编译链）；不取数、不发请求、不读宿主服务。
     * 文案只做展示，错误文案与提示分别来自 Model 的 errorMessageOf / errorHintOf。
     */

    /** 状态徽标（项目状态 / 文件动作 / 步骤色调共用）。 */
    function Badge(props) {
      const tone = TONE_STYLES[props.tone] ?? TONE_STYLES.muted
      return h('span', { style: { ...styles.badge, ...tone }, title: props.title }, props.children)
    }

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

    /** 一张项目卡：显示名 / 模板与 id / 绝对路径 / 状态。 */
    function ProjectCard(props) {
      const project = props.project
      const meta = stateMeta(project.state)
      return h('li', { style: styles.card },
        h('div', { style: styles.cardTop },
          h('div', { style: styles.cardName, title: project.displayName }, project.displayName),
          h(Badge, { tone: meta.tone, title: '项目状态：' + meta.label }, meta.label),
        ),
        h('div', { style: styles.cardMeta },
          h('span', { style: styles.mono }, project.template === '' ? '未知模板' : project.template),
          h('span', { 'aria-hidden': 'true' }, '·'),
          h('code', { style: styles.mono }, project.id),
        ),
        h('div', { style: styles.cardPath, title: project.path }, project.path),
      )
    }

    /** 主页空态：没配目录 / 没有项目两种引导。 */
    function EmptyState(props) {
      const kind = props.kind
      const title = kind === 'no-parent' ? '还没配置项目目录' : '还没有被管理的项目'
      const body = kind === 'no-parent'
        ? h(Fragment, null,
          '在 profile 的 ', h('code', { style: styles.code }, 'cordis.patch.yml'),
          ' 里给本插件加上 ', h('code', { style: styles.code }, 'config.projectParent'),
          '（绝对路径）；重启该 profile 的 GUI 后点「刷新」。')
        : h(Fragment, null,
          '「被管理」的唯一依据是项目里有 ', h('code', { style: styles.code }, 'vibe-studio.json'),
          '。新建项目会按模板生成骨架与锚点；纳管会把已有项目接进来，只补齐缺失文件、零覆盖。')
      return h('div', { style: styles.empty },
        h('p', { style: styles.emptyTitle }, title),
        h('p', { style: styles.emptyBody }, body),
        h('div', { style: styles.emptyActions },
          h('button', {
            type: 'button',
            style: buttonStyle('primary', false),
            title: '进入创建子页（填表 → 计划预览 → 执行日志）',
            onClick: props.onCreate,
          }, '新建项目'),
          h('button', {
            type: 'button',
            style: buttonStyle('secondary', false),
            title: '纳管向导尚未上线（R-10）',
            onClick: props.onClaim,
          }, '纳管已有项目'),
        ),
      )
    }

    /** 文本输入（受控；data-vibe-field 供探针定位）。 */
    function Field(props) {
      const field = asString(props.field)
      return h('label', { style: styles.field },
        h('span', { style: styles.fieldLabel }, props.label),
        h('input', {
          type: 'text',
          'data-vibe-field': field,
          style: styles.input,
          value: props.value,
          placeholder: props.placeholder,
          spellCheck: false,
          autoComplete: 'off',
          onChange(event) {
            const target = event !== null && typeof event === 'object' ? event.target : undefined
            props.onChange(target !== undefined && target !== null ? target.value : event)
          },
        }),
        props.hint === undefined || props.hint === '' ? null : h('span', { style: styles.fieldHint }, props.hint),
      )
    }

    /** 勾选项（默认值由 Model 给，View 只报告用户的新值）。 */
    function Toggle(props) {
      return h('label', { style: styles.checkRow },
        h('input', {
          type: 'checkbox',
          'data-vibe-field': asString(props.field),
          checked: props.checked === true,
          onChange(event) {
            const target = event !== null && typeof event === 'object' ? event.target : undefined
            props.onChange(target !== undefined && target !== null ? target.checked === true : event === true)
          },
        }),
        h('span', null,
          h('span', { style: styles.checkLabel }, props.label),
          props.hint === undefined || props.hint === '' ? null : h('div', { style: styles.fieldHint }, props.hint),
        ),
      )
    }

    /** 计划文件树（拍平行 + 缩进；目录行只有名字）。 */
    function PlanFileRows(props) {
      const rows = Array.isArray(props.rows) ? props.rows : []
      if (rows.length === 0) {
        return h('div', { style: styles.tree }, h('div', { style: styles.logEmpty }, '（计划里没有文件）'))
      }
      return h('div', { style: styles.tree, role: 'list', 'data-vibe-plan-rows': String(rows.length) },
        rows.map((row) => h('div', {
          key: row.key,
          style: { ...styles.treeRow, paddingLeft: row.depth * 14 },
          role: 'listitem',
          'data-vibe-row': row.path,
        },
          h('span', { style: styles.treeName }, row.isDir ? row.name + '/' : row.name),
          row.label === '' ? null : h(Badge, { tone: row.tone, title: row.reason === '' ? row.label : row.reason }, row.label),
          row.reason === '' ? null : h('span', { style: styles.treeNote }, row.reason),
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
        style: styles.log,
        ref: boxRef,
        role: 'log',
        'aria-live': 'polite',
        'data-vibe-log': String(count),
      },
        count === 0
          ? h('div', { style: styles.logEmpty }, '（暂无日志）')
          : lines.map((line, index) => h('div', { key: 'line-' + String(index), style: styles.logLine }, line)),
      )
    }

    /** 蓝色提示条。 */
    function NoticeBar(props) {
      const style = props.tone === 'ok' ? styles.noticeOk : styles.notice
      return h('div', { style, role: 'status', 'aria-live': 'polite' }, props.children)
    }

    /** 黄色警告条（host 的 warnings 原样展示）。 */
    function WarningBar(props) {
      const warnings = Array.isArray(props.warnings) ? props.warnings : []
      if (warnings.length === 0) return null
      return h('div', { style: styles.warning, role: 'status' },
        warnings.map((warning, index) => h('div', { key: 'warn-' + String(index) }, '警告：' + warning)),
      )
    }

    /** 红色错误框：文案取 host 的 message，提示按 code 分流。 */
    function ErrorBox(props) {
      const error = props.error
      const code = error !== null && typeof error === 'object' ? asString(error.code) : ''
      return h('div', { style: styles.error, role: 'alert', 'data-vibe-error': code },
        h('p', { style: styles.errorTitle }, asString(props.title) || '操作失败'),
        h('p', { style: styles.errorBody }, errorMessageOf(error, props.fallback)),
        h('p', { style: styles.errorHint }, errorHintOf(error)),
      )
    }

    /** 三步指示：填表 → 计划预览 → 执行日志。 */
    function Stepper(props) {
      const step = typeof props.step === 'number' && props.step > 0 ? props.step : 1
      const items = ['填表', '计划预览', '执行日志']
      const nodes = []
      for (let index = 0; index < items.length; index += 1) {
        if (index > 0) nodes.push(h('span', { key: 'arrow-' + String(index), style: styles.stepArrow }, '→'))
        nodes.push(h('span', {
          key: 'step-' + String(index),
          style: index + 1 === step ? styles.stepActive : styles.step,
        }, String(index + 1) + '. ' + items[index]))
      }
      return h('div', { style: styles.stepBar, 'data-vibe-step': String(step) }, nodes)
    }

    // ==== src/client/view/dashboard-panel.js ====
    /**
     * dsh-vibe-studio — client View：主页看板面板
     *
     * 纯展示：取数与刷新由 StudioPanel 的 useDashboard 注入（props.dashboard），
     * 本组件只渲染卡片 / 空态 / 错误态与两个入口按钮。
     */
    function DashboardPanel(props) {
      const dashboard = props.dashboard
      const state = dashboard.state
      const reload = dashboard.reload
      const [notice, setNotice] = useState('')

      const onClaim = useCallback(() => {
        setNotice('纳管向导尚未上线（R-10）：它会和创建共用同一套引擎，只补齐缺失文件、不覆盖已有内容。')
      }, [])

      const data = state.data
      const loading = state.phase === 'loading'
      const refreshing = state.phase === 'refreshing'
      const failure = state.error !== null && state.error !== undefined ? state.error : null
      const emptyKind = data === null ? null : emptyKindOf(data)

      const header = h('div', { style: styles.header },
        h('div', { style: styles.headerText },
          h('h2', { style: styles.title }, '项目看板'),
          h('p', { style: styles.subtitle }, '看见、创建、纳管由 Vibe Studio 管理的 DSH 插件 / Obsidian 插件项目。'),
        ),
        h('div', { style: styles.actions },
          h('button', {
            type: 'button',
            style: buttonStyle('secondary', loading || refreshing),
            disabled: loading || refreshing,
            onClick: reload,
            title: '重新扫描项目目录',
          }, refreshing ? '刷新中…' : '刷新'),
          h('button', { type: 'button', style: buttonStyle('primary', false), onClick: props.onCreate }, '新建项目'),
          h('button', { type: 'button', style: buttonStyle('secondary', false), onClick: onClaim }, '纳管已有项目'),
        ),
      )

      const metaLine = data === null
        ? null
        : h('div', { style: styles.metaLine },
          data.parent === null ? '未配置扫描目录（config.projectParent）' : '扫描目录：' + data.parent,
          data.projects.length > 0 ? ' · ' + data.projects.length + ' 个项目' : '',
        )

      let body
      if (data === null && failure !== null) {
        body = h('div', { style: styles.error, role: 'alert' },
          h('p', { style: styles.errorTitle }, '读不到项目清单'),
          h('p', { style: styles.errorBody }, errorMessageOf(failure, '读取项目清单失败。')),
          h('p', { style: styles.errorHint }, errorHintOf(failure)),
          h('div', { style: { marginTop: 10 } },
            h('button', { type: 'button', style: buttonStyle('secondary', false), onClick: reload }, '重试'),
          ),
        )
      } else if (data === null) {
        body = h('div', { style: styles.loading, role: 'status', 'aria-live': 'polite' }, '正在读取项目清单…')
      } else if (emptyKind !== null) {
        body = h(EmptyState, { kind: emptyKind, onCreate: props.onCreate, onClaim })
      } else {
        body = h('ul', { style: styles.grid, 'aria-label': '项目列表' },
          data.projects.map((project) => h(ProjectCard, { key: project.path, project })),
        )
      }

      const warnings = data === null ? null : h(WarningBar, { warnings: data.warnings })

      const stale = data !== null && failure !== null
        ? h('div', { style: styles.stale, role: 'status' },
          '刷新失败：' + errorMessageOf(failure) + '（下面是上一次的结果）',
        )
        : null

      return h('div', { style: styles.root, 'data-vibe-studio-home': '' },
        header,
        metaLine,
        notice === '' ? null : h(NoticeBar, null, notice),
        warnings,
        stale,
        h('div', { style: styles.body }, body),
      )
    }

    // ==== src/client/view/create-panel.js ====
    /**
     * dsh-vibe-studio — client View：创建子页（R-9）
     *
     * 三个阶段一块画：填表 / 计划预览 / 执行日志（含完成、失败、已取消的收尾态）。
     * 所有状态与动作来自 useCreateWizard（ViewModel）；本文件不取数、不发请求、不做校验规则。
     */

    /** 目标位置摘要：父目录 + 目录名（没配父目录时给出填空提示）。 */
    function targetPreviewOf(form, configuredParent) {
      const name = form.id === '' ? '（项目名称）' : form.id
      return asString(configuredParent) === '' ? '' : asString(configuredParent) + '/' + name
    }

    /** git 动作 → 一句话（plan 里是布尔事实，这里只翻译成中文）。 */
    function gitSummaryOf(git) {
      if (git === null || git === undefined || git.enabled !== true) return '不启用（不 init、不写 hook）'
      const parts = []
      parts.push(git.init === true ? 'git init' : '已有 .git')
      parts.push(git.hook === true ? '写提交前检查 hook' : '已有 hook')
      return parts.join(' + ')
    }

    /** 计划摘要里的短摘要串（只用于展示，执行时由 host 重算比对）。 */
    function shortDigestOf(digest) {
      const text = asString(digest)
      return text === '' ? '（无）' : text.slice(0, 12) + '…'
    }

    function targetPathOf(plan) {
      return plan === null || plan === undefined ? '' : asString(plan.target)
    }

    function logLinesOf(wizard) {
      const job = wizard.job
      return job === null || job === undefined || !Array.isArray(job.lines) ? [] : job.lines
    }

    /** 阶段一：填表。 */
    function CreateFormSection(props) {
      const wizard = props.wizard
      const form = wizard.form
      const issues = Array.isArray(wizard.issues) ? wizard.issues : []
      const parentConfigured = wizard.configuredParent !== ''
      return h('div', null,
        h('div', { style: styles.form, 'data-vibe-page': 'create-form' },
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
          parentConfigured
            ? h('div', { style: styles.readonlyRow },
              h('span', { style: styles.fieldLabel }, '目标位置'),
              h('div', { style: styles.mono }, targetPreviewOf(form, wizard.configuredParent)),
              h('span', { style: styles.fieldHint }, '父目录取自 profile 配置（config.projectParent）；目录名 = 项目名称。'),
            )
            : h(Field, {
              field: 'parent',
              label: '目标位置（父目录绝对路径）',
              value: form.parent,
              placeholder: '/Users/me/projects',
              hint: 'profile 里没有配置 config.projectParent 时必须填；父目录必须已存在。',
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
          : h('ul', { style: styles.issueList, role: 'alert' },
            issues.map((issue) => h('li', { key: issue.field }, issue.message)),
          ),
        h('div', { style: styles.footer },
          h('button', { type: 'button', style: buttonStyle('primary', false), onClick: wizard.submitPlan }, '生成计划'),
          h('button', { type: 'button', style: buttonStyle('secondary', false), onClick: props.onBack }, '取消'),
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
        h('div', { style: styles.summary, 'data-vibe-page': 'create-preview' },
          h('span', { style: styles.summaryKey }, '目标目录'),
          h('span', { style: styles.summaryValue }, plan.target),
          h('span', { style: styles.summaryKey }, '模板'),
          h('span', { style: styles.summaryValue }, plan.template),
          h('span', { style: styles.summaryKey }, '文件'),
          h('span', { style: styles.summaryValue }, '将写入 ' + String(stats.write) + ' 个，跳过 ' + String(stats.skip) + ' 个（零覆盖）'),
          h('span', { style: styles.summaryKey }, 'manifest'),
          h('span', { style: styles.summaryValue }, plan.manifestAction === 'write' ? '写入 vibe-studio.json' : '已存在，跳过'),
          h('span', { style: styles.summaryKey }, 'git'),
          h('span', { style: styles.summaryValue }, gitSummaryOf(plan.git)),
          h('span', { style: styles.summaryKey }, '计划摘要'),
          h('span', { style: styles.summaryValue }, shortDigestOf(plan.digest) + '（执行时由 host 重算比对）'),
        ),
        h('div', { style: styles.section },
          h('h3', { style: styles.sectionTitle }, '将写入的文件树'),
          h(PlanFileRows, { rows: wizard.planRows }),
        ),
        h(WarningBar, { warnings: plan.warnings }),
        h('div', { style: styles.footer },
          h('button', { type: 'button', style: buttonStyle('primary', false), onClick: wizard.submitApply }, '确认执行'),
          h('button', { type: 'button', style: buttonStyle('secondary', false), onClick: props.onBackForm }, '返回修改'),
        ),
      )
    }

    /** 任务运行中：进度 + 逐行日志 + 取消。 */
    function CreateRunningSection(props) {
      const wizard = props.wizard
      return h('div', null,
        h('div', { style: styles.loading, role: 'status', 'aria-live': 'polite', 'data-vibe-page': 'create-running' }, props.title),
        h(LogPanel, { lines: logLinesOf(wizard) }),
        h('div', { style: styles.footer },
          h('button', { type: 'button', style: buttonStyle('secondary', false), onClick: wizard.cancel }, '取消任务'),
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
      return h('div', null,
        h(NoticeBar, { tone: 'ok' },
          '已创建：写入 ' + String(changed) + ' 个文件，跳过 ' + String(skipped) + ' 个' +
            (degraded ? '；git 步骤已降级（宿主没有 subprocess）' : '') + '。',
        ),
        target === '' ? null : h('div', { style: styles.metaLine }, '目标目录：' + target),
        h(LogPanel, { lines: logLinesOf(wizard) }),
        h('div', { style: styles.footer },
          h('button', { type: 'button', style: buttonStyle('primary', false), onClick: props.onHome }, '回到看板'),
          h('button', { type: 'button', style: buttonStyle('secondary', false), onClick: wizard.reset }, '再建一个'),
        ),
      )
    }

    /** 失败态：host 的 message + 按 code 的提示 + 日志。 */
    function CreateFailedSection(props) {
      const wizard = props.wizard
      return h('div', null,
        h(ErrorBox, { error: wizard.error, title: '创建失败', fallback: '任务失败；请返回修改后重试。' }),
        h(LogPanel, { lines: logLinesOf(wizard) }),
        h('div', { style: styles.footer },
          h('button', { type: 'button', style: buttonStyle('primary', false), onClick: wizard.backToForm }, '返回修改'),
          h('button', { type: 'button', style: buttonStyle('secondary', false), onClick: props.onHome }, '回到看板'),
        ),
      )
    }

    /** 已取消：写盘已停，已写入的文件交给用户处理。 */
    function CreateCancelledSection(props) {
      const wizard = props.wizard
      return h('div', null,
        h(NoticeBar, null, '已取消：不再产生新的写盘；已写入的文件保留在目标目录，可在看板里查看。'),
        h(LogPanel, { lines: logLinesOf(wizard) }),
        h('div', { style: styles.footer },
          h('button', { type: 'button', style: buttonStyle('primary', false), onClick: wizard.backToForm }, '返回修改'),
          h('button', { type: 'button', style: buttonStyle('secondary', false), onClick: props.onHome }, '回到看板'),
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
        section = h(CreateFormSection, { wizard, onBack: props.onBack })
      }

      return h('div', { style: styles.root, 'data-vibe-studio-create': '' },
        h('div', { style: styles.header },
          h('div', { style: styles.headerText },
            h('h2', { style: styles.title }, '新建项目'),
            h('p', { style: styles.subtitle }, '填表 → 计划预览（只读）→ 确认执行并逐行看日志；写盘只发生在你确认之后。'),
          ),
          h('div', { style: styles.actions },
            h('button', { type: 'button', style: buttonStyle('secondary', false), onClick: props.onBack }, '返回看板'),
          ),
        ),
        h(Stepper, { step: wizard.step }),
        h('div', { style: styles.body }, section),
      )
    }

    // ==== src/client/app.js ====
    /**
     * dsh-vibe-studio — client 组合根（装配层）
     *
     * 只做三件事：页面切换（主页看板 ↔ 创建子页）、座位注册、契约导出。
     * 业务逻辑在 model/（纯函数）、viewmodel/（hooks）、view/（组件），本文件不写业务规则
     * （structure.md §3「组合根」一行）。
     *
     * 永不 crash boot（INV-3）：取不到 slots / 注册失败都只记 warn 并降级。
     * 探针：设 globalThis.__DSH_VIBE_STUDIO_PROBE__ = true 再 import，额外导出 __internals。
     */

    /** 工作台根组件：主页看板与创建子页在内部分页（左栏只注册一个入口）。 */
    function StudioPanel() {
      const dashboard = useDashboard()
      const [page, setPage] = useState(PAGE_HOME)
      const data = dashboard.state.data
      const configuredParent = data === null || data.parent === null ? '' : data.parent
      const reload = dashboard.reload

      const goHome = useCallback(() => {
        setPage(PAGE_HOME)
        reload()
      }, [reload])

      // 创建成功只刷新清单，不把用户从「完成 + 日志」页赶回主页：由用户点「回到看板」自己走。
      const onCreated = useCallback(() => {
        reload()
      }, [reload])

      const wizard = useCreateWizard({ configuredParent, onCreated })

      const goCreate = useCallback(() => {
        wizard.reset()
        setPage(PAGE_CREATE)
      }, [wizard.reset])

      if (page === PAGE_CREATE) return h(CreatePanel, { wizard, onBack: goHome })
      return h(DashboardPanel, { dashboard, onCreate: goCreate })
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

    /** 主面板与左栏入口的 key / id 必须相等，这里集中注册。 */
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
        PAGE_HOME,
        PAGE_CREATE,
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
        normalizeJob,
        appendLines,
        isJobTerminal,
        startRun,
        fetchJobState,
        requestCancel,
        useDashboard,
        useCreateWizard,
        wizardStepOf,
        StudioPanel,
        DashboardPanel,
        CreatePanel,
        PanelIcon,
        LogPanel,
        Stepper,
        Field,
        styles,
      }
    }

    return exportsObject
  },
})
