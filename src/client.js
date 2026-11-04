/**
 * dsh-vibe-studio — client 半身（主页看板）
 *
 * 职责：把「被 Vibe Studio 管理的项目」在 GUI 里列出来（v0.5.0 / R-8）。
 *  - 左栏 `sidebar.panellist`（list）：工作台入口图标，id = 主面板 key；
 *  - 中列 `main`（keyed）：主页看板面板本体（卡片列表 / 空态 / 错误态 + 两个入口按钮）。
 *
 * 数据只经 host 的 HTTP 契约取（`GET /dsh-vibe-studio/projects`，INV-2）：client 不读写文件、
 * 不跑进程、不复制引擎的校验规则（INV-1）；读取失败 = 降级展示 + 重试，不白屏、不 crash boot
 * （INV-3）。
 *
 * 过渡态（structure.md §3）：本文件是手写的 classic-script 单文件，未接 Vite / JSX 构建链。
 * 逻辑按「Model（纯函数）→ ViewModel（hook）→ View（组件）→ 装配（apply）」分段，段内只经
 * 上面一段的导出通信；文件继续长大时按 structure.md §7 第 3 步迁 `src/client.tsx` + MVVM 目录。
 *
 * 探针：设 `globalThis.__DSH_VIBE_STUDIO_PROBE__ = true` 再 import，模块会额外导出
 * `__internals`（纯函数与常量），供 `scripts/probe-client.mjs` 断言；正常运行时不存在这个键。
 */
window.__ModuleLoader__.load({
  id: 'dsh-vibe-studio',
  factory(require) {
    const React = require('react')
    const { createElement: h, useCallback, useEffect, useRef, useState } = React

    // ---------------------------------------------------------------------
    // Model：身份常量 + 纯函数（不碰 React、不碰 DOM）
    // ---------------------------------------------------------------------

    /** 主面板 key = 左栏入口 id（两处必须相等，宿主靠它把图标与面板连起来）。 */
    const PANEL_KEY = 'vibe-studio'

    /** 左栏入口排序（shipped 全局面板之间给一个靠前但留余量的位置）。 */
    const PANEL_ORDER = 30

    /** host 路由前缀 = 插件名（D2）。 */
    const ROUTE_BASE = '/dsh-vibe-studio'

    /** 左栏入口显示名（宿主用它做可见文字 / 无障碍名 / 收起态提示）。 */
    function panelLabel() {
      return '工作台'
    }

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

    /** 路由地址（相对当前 origin，同一 webServer）。 */
    function apiUrl(path) {
      return ROUTE_BASE + path
    }

    function asRecord(value) {
      return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : undefined
    }

    function asString(value) {
      return typeof value === 'string' ? value : ''
    }

    /** 读取项目清单失败（code 来自 host 错误信封，便于区分网络 / 契约 / 服务端问题）。 */
    class StudioApiError extends Error {
      constructor(message, code) {
        super(message)
        this.name = 'StudioApiError'
        this.code = code
      }
    }

    /**
     * 归一化 host 的 `projects` 返回值（防御式：坏条目跳过，不让一张坏卡拖垮整板）。
     * @param {unknown} payload
     */
    function normalizeProjects(payload) {
      const record = asRecord(payload) ?? {}
      const parent = typeof record.parent === 'string' && record.parent.trim() !== ''
        ? record.parent
        : null
      const warnings = Array.isArray(record.warnings)
        ? record.warnings.filter((item) => typeof item === 'string' && item.trim() !== '')
        : []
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
      return { parent, projects, warnings }
    }

    /**
     * 空态分类：没有项目时该给哪种引导。
     * - `no-parent`：没配扫描目录（host 明确回了 parent:null），先指路配置；
     * - `no-projects`：目录可读但没有被管理的项目，引导新建 / 纳管。
     * @returns {'no-parent' | 'no-projects' | null}
     */
    function emptyKindOf(payload) {
      if (payload.projects.length > 0) return null
      return payload.parent === null ? 'no-parent' : 'no-projects'
    }

    /**
     * 读项目清单（只读；INV-5）。
     * @param {{ fetchImpl?: Function, signal?: AbortSignal }} [options]
     */
    async function fetchProjects(options = {}) {
      const fetchImpl = options.fetchImpl ?? (typeof fetch === 'function' ? fetch : undefined)
      if (typeof fetchImpl !== 'function') {
        throw new StudioApiError('当前环境没有 fetch，无法读取项目清单。', 'NO_FETCH')
      }
      let response
      try {
        response = await fetchImpl(apiUrl('/projects'), {
          method: 'GET',
          headers: { accept: 'application/json' },
          ...(options.signal === undefined ? {} : { signal: options.signal }),
        })
      } catch (error) {
        if (error !== null && typeof error === 'object' && error.name === 'AbortError') throw error
        throw new StudioApiError('无法连接插件 host 半身；项目清单读取失败。', 'NETWORK')
      }
      if (response === null || typeof response !== 'object' || typeof response.json !== 'function') {
        throw new StudioApiError('项目清单响应无法解析。', 'INVALID_RESPONSE')
      }
      let body
      try {
        body = await response.json()
      } catch {
        throw new StudioApiError('项目清单响应不是合法 JSON。', 'INVALID_RESPONSE')
      }
      const envelope = asRecord(body)
      if (envelope === undefined) throw new StudioApiError('项目清单响应不是合法信封。', 'INVALID_RESPONSE')
      if (envelope.ok !== true) {
        const failure = asRecord(envelope.error) ?? {}
        throw new StudioApiError(asString(failure.message) || '读取项目清单失败。', asString(failure.code) || 'UNKNOWN')
      }
      return normalizeProjects(envelope.value)
    }

    /** 面向用户的错误文案（不外泄内部细节）。 */
    function errorMessageOf(error) {
      if (error instanceof StudioApiError && error.message !== '') return error.message
      return '读取项目清单失败；请稍后重试。'
    }

    /** 失败时给用户的下一步提示（按错误码分流）。 */
    function errorHintOf(error) {
      const code = error instanceof StudioApiError ? error.code : ''
      if (code === 'NETWORK') {
        return '插件 host 半身可能未激活：确认本插件已装入当前 profile，并重启该 profile 的 GUI。'
      }
      if (code === 'SERVICE_UNAVAILABLE') return '宿主暂不可用；请稍后重试。'
      return '可点「刷新」重试；若持续失败，检查插件是否已随 profile 加载。'
    }

    // ---------------------------------------------------------------------
    // ViewModel：呈现态与动作（无 JSX、不直接碰 DOM）
    // ---------------------------------------------------------------------

    /**
     * 看板状态机：
     *  - `loading`：首次读取（无数据）
     *  - `refreshing`：已有数据时再读（保留旧结果，避免闪屏）
     *  - `ready`：读到数据
     *  - `error`：失败（已有数据时也保留旧结果，页面不白）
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

    // ---------------------------------------------------------------------
    // View：样式 + 组件（只负责画出来）
    // ---------------------------------------------------------------------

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
      code: {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: '0.94em',
        padding: '1px 4px',
        borderRadius: 4,
        background: 'rgba(127,127,127,0.16)',
      },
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

    /** 状态徽标。 */
    function Badge(props) {
      const tone = TONE_STYLES[props.tone] ?? TONE_STYLES.muted
      return h('span', { style: { ...styles.badge, ...tone }, title: props.title }, props.children)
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

    /** 空态：没配目录 / 没有项目两种引导。 */
    function EmptyState(props) {
      const kind = props.kind
      const title = kind === 'no-parent' ? '还没配置项目目录' : '还没有被管理的项目'
      const body = kind === 'no-parent'
        ? h(React.Fragment, null,
          '在 profile 的 ', h('code', { style: styles.code }, 'cordis.patch.yml'),
          ' 里给本插件加上 ', h('code', { style: styles.code }, 'config.projectParent'),
          '（绝对路径）；重启该 profile 的 GUI 后点「刷新」。')
        : h(React.Fragment, null,
          '「被管理」的唯一依据是项目里有 ', h('code', { style: styles.code }, 'vibe-studio.json'),
          '。新建项目会按模板生成骨架与锚点；纳管会把已有项目接进来，只补齐缺失文件、零覆盖。')
      return h('div', { style: styles.empty },
        h('p', { style: styles.emptyTitle }, title),
        h('p', { style: styles.emptyBody }, body),
        h('div', { style: styles.emptyActions },
          h('button', {
            type: 'button',
            style: buttonStyle('primary', false),
            title: '创建向导演示：尚未上线',
            onClick: props.onCreate,
          }, '新建项目'),
          h('button', {
            type: 'button',
            style: buttonStyle('secondary', false),
            title: '纳管向导演示：尚未上线',
            onClick: props.onClaim,
          }, '纳管已有项目'),
        ),
      )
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

    /** 主页看板面板：装配 M / VM / V，只经 useDashboard 取数。 */
    function DashboardPanel() {
      const { state, reload } = useDashboard()
      const [notice, setNotice] = useState('')

      const onCreate = useCallback(() => {
        setNotice('创建向导尚未上线：引擎与计划预览已可用，填表 / 计划预览 / 逐行日志会在下一个切片接进面板。')
      }, [])
      const onClaim = useCallback(() => {
        setNotice('纳管向导尚未上线：它会和创建共用同一套引擎，只补齐缺失文件、不覆盖已有内容。')
      }, [])

      const onRefresh = reload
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
            onClick: onRefresh,
            title: '重新扫描项目目录',
          }, refreshing ? '刷新中…' : '刷新'),
          h('button', { type: 'button', style: buttonStyle('primary', false), onClick: onCreate }, '新建项目'),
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
          h('p', { style: styles.errorBody }, errorMessageOf(failure)),
          h('p', { style: styles.errorHint }, errorHintOf(failure)),
          h('div', { style: { marginTop: 10 } },
            h('button', { type: 'button', style: buttonStyle('secondary', false), onClick: onRefresh }, '重试'),
          ),
        )
      } else if (data === null) {
        body = h('div', { style: styles.loading, role: 'status', 'aria-live': 'polite' }, '正在读取项目清单…')
      } else if (emptyKind !== null) {
        body = h(EmptyState, { kind: emptyKind, onCreate, onClaim })
      } else {
        body = h('ul', { style: styles.grid, 'aria-label': '项目列表' },
          data.projects.map((project) => h(ProjectCard, { key: project.path, project })),
        )
      }

      const warnings = data !== null && data.warnings.length > 0
        ? h('div', { style: styles.warning, role: 'status' },
          data.warnings.map((warning, index) => h('div', { key: 'w' + String(index) }, '警告：' + warning)),
        )
        : null

      const stale = data !== null && failure !== null
        ? h('div', { style: styles.stale, role: 'status' },
          '刷新失败：' + errorMessageOf(failure) + '（下面是上一次的结果）',
        )
        : null

      return h('div', { style: styles.root, 'data-vibe-studio-home': '' },
        header,
        metaLine,
        notice === '' ? null : h('div', { style: styles.notice, role: 'status', 'aria-live': 'polite' }, notice),
        warnings,
        stale,
        h('div', { style: styles.body }, body),
      )
    }

    // ---------------------------------------------------------------------
    // 装配：注册两个座位（永不 crash boot：缺服务静默降级，失败只记 warn）
    // ---------------------------------------------------------------------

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
        slots.inject('main', () => slots.register({ name: 'main', key: PANEL_KEY }, DashboardPanel))
        slots.inject('sidebar.panellist', () => slots.register(
          { name: 'sidebar.panellist', id: PANEL_KEY, order: PANEL_ORDER, label: panelLabel },
          PanelIcon,
        ))
        return
      }
      // 没有声明感知注入时至少把面板挂上（旧宿主 / 探针的最小面）。
      slots.register({ name: 'main', key: PANEL_KEY }, DashboardPanel)
      slots.register({ name: 'sidebar.panellist', id: PANEL_KEY, order: PANEL_ORDER, label: panelLabel }, PanelIcon)
    }

    const exportsObject = {
      name: 'dsh-vibe-studio',
      inject: ['slots'],
      apply(ctx) {
        try {
          const slots = optionalService(ctx, 'slots')
          if (slots === undefined || typeof slots.register !== 'function') {
            warnOf(ctx, 'slots 服务不可用：主页看板未注册（降级，不致命）。')
            return
          }
          try {
            registerPanel(slots)
          } catch (error) {
            warnOf(ctx, '注册主页看板失败（降级，不致命）:', error)
          }
        } catch (error) {
          warnOf(ctx, '主页看板装配失败（降级，不致命）:', error)
        }
      },
    }

    if (globalThis.__DSH_VIBE_STUDIO_PROBE__ === true) {
      exportsObject.__internals = {
        PANEL_KEY,
        PANEL_ORDER,
        ROUTE_BASE,
        panelLabel,
        stateMeta,
        apiUrl,
        normalizeProjects,
        emptyKindOf,
        fetchProjects,
        errorMessageOf,
        errorHintOf,
        useDashboard,
        DashboardPanel,
        PanelIcon,
      }
    }

    return exportsObject
  },
})
