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
 * 示意图面板记忆（v0.37.0 / R-51 / 提案 0046）：模块级、只在 GUI 会话内有效，不落浏览器存储。
 * 面板之间切换会重挂组件（提案 0021 §4.1），记忆放在模块里才能「切走再回来还是同一个项目 / 同一份草图」。
 * 项目上下文归面板自己（路径 B）：不与工作台互相联动，两处各记各的。
 */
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
 * 示意图面板（v0.37.0 / R-51）：第三对座位的 main 面板，壳内只有「清单 ↔ 编辑器」两态。
 *
 * 只做接线：项目清单复用 `useDashboard()`（只读 GET /projects，能力之间零 import），
 * 编辑会话复用 `useSketchEditor({ projectPath })`；项目与上次草图记在模块级内存里，
 * 没记住时落到最近项目 / 清单第一个。真正的读写仍由 sketches 能力的 ViewModel / HTTP 承担。
 */
function SketchesPanel() {
  const dashboard = useDashboard()
  const data = dashboard.state.data
  const projects = data === null || data.projects === undefined ? [] : data.projects
  const [projectPath, setProjectPath] = useState(() => asString(sketchPanelMemory.projectPath))
  const editor = useSketchEditor({ projectPath })

  // 首次进入 / 没记住项目 / 记住的项目已经不在清单里（被移走 / 删掉）：
  // 落到最近创建 / 纳管的项目（与主页卡片同口径），其次清单第一个。
  useEffect(() => {
    if (projects.length === 0) return
    const known = projectPath !== '' && projects.some((project) => asString(project.path) === projectPath)
    if (known) return
    const fallback = projects.find((project) => project.recent === true) || projects[0]
    const target = fallback === undefined || fallback === null ? '' : asString(fallback.path)
    if (target === '' || target === projectPath) return
    sketchPanelMemory.projectPath = target
    setProjectPath(target)
  }, [projectPath, projects])

  // 记住当前项目与最近打开的那份草图（跨面板重挂 / 换项目后自动回到同一份）。
  useEffect(() => {
    if (projectPath !== '') sketchPanelMemory.projectPath = projectPath
  }, [projectPath])
  useEffect(() => {
    const item = editor.item
    if (projectPath === '' || item === null || item === undefined) return
    if (item.status !== 'ready' || asString(item.id) === '') return
    sketchPanelMemory.lastSketch[projectPath] = asString(item.id)
  }, [editor.item, projectPath])

  // 自动打开「这个项目上次看的那份」：每个项目每次挂载只尝试一次；用户主动回清单不会被打断。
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

  const onSelectProject = useCallback((path) => {
    const target = asString(path)
    if (target === '' || target === projectPath) return
    setProjectPath(target)
  }, [projectPath])

  const pageProps = {
    sketches: editor,
    sketchesProjectName: sketchProjectNameOf(projects, projectPath),
    projectPath,
    projects,
    onSelectProject,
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
  exportsObject.__internals = {
    PANEL_KEY,
    PANEL_ORDER,
    TASKS_PANEL_KEY,
    TASKS_PANEL_ORDER,
    SKETCHES_PANEL_KEY,
    SKETCHES_PANEL_ORDER,
    tasksPanelLabel,
    sketchesPanelLabel,
    capabilitiesForPanel,
    TasksPanel,
    TasksPanelIcon,
    SketchesPanel,
    SketchesPanelIcon,
    sketchPanelMemory,
    sketchProjectNameOf,
    PanelShell,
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
    PAGE_WORKSPACE,
    PAGE_SETTINGS,
    PAGE_MODULES,
    STATUS_SKILL_ID,
    // client kernel 页面注册表（R-21）：能力注册 / 渲染 / 默认页
    registerPage,
    setDefaultPage,
    renderPage,
    pageIds,
    // client kernel 能力导航 / 样式注入（v0.16.0）：壳按能力表渲染导航，能力注册样式块
    registerCapability,
    listCapabilities,
    capabilityOfPage,
    registerStyleBlock,
    // kernel 基础样式块原文（v0.37.1 / R-52：探针据此断言「桌面端顶带避让」规则）。
    BASE_STYLES,
    buttonClass,
    Badge,
    Icon,
    Toggle,
    // tasks 能力（v0.16.0）：常量 / 纯函数 / 请求适配 / ViewModel / 视图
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
    CapabilityNav,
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
    // 项目工作台（R-28）：状态库 / 待办归一化与展示口径（待办口径本身在 host 一处实现）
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
    StudioPanel,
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
    // sketches 能力（R-40 / v0.32.0）：常量 / 原语注册表 / 契约 / 投影 / 编辑 / 差异 / HTTP / 会话 / 视图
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
    // 未保存草稿缓存（R-51 / 提案 0046）：探针用（不落盘，只在内存）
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

return exportsObject
