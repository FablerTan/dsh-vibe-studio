/**
 * dsh-vibe-studio — client 组合根（装配层）
 *
 * 只做四件事：页面切换（主页看板 ↔ 创建子页 ↔ 纳管子页 ↔ 项目详情子页 ↔ 任务看板）、
 * 壳内能力导航（v0.16.0，来自 kernel 能力注册表）、座位注册、契约导出；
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
 * 壳内能力导航（v0.16.0）：「项目 / 任务」两个按钮，当前页属于哪个能力就点亮哪个。
 *
 * 导航数据只来自 kernel 能力注册表（listCapabilities），加能力不用改壳的 if/else；
 * 点按钮只切到该能力的 home 页（页面切换由组合根负责，导航自己不取数、不做业务判断）。
 */
function CapabilityNav(props) {
  const capabilities = Array.isArray(props.capabilities) ? props.capabilities : []
  if (capabilities.length === 0) return null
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
 * 工作台外壳：能力导航 + 面板内容 + 左下角「设置」占位入口。
 *
 * 宿主给 `main` 座位一整列；`.vibe-shell` 撑满这列并成为定位锚点，内容区
 * （`.vibe-root`）自己滚动，设置按钮是滚动层之外的兄弟节点——所以它常驻面板左下角、
 * 不随项目卡片滚走（2026-11-05 用户指定位置：面板内容区左下角，不是应用左栏底部）。
 */
function StudioFrame(props) {
  return h('div', { className: 'vibe-shell' },
    h(CapabilityNav, {
      page: props.page,
      capabilities: props.capabilities,
      onSelect: props.onSelectCapability,
    }),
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
  // 能力导航数据来自 kernel 注册表（projects / tasks 各自在 pages.js 里注册；壳只读）。
  const capabilities = listCapabilities()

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
    // 任务页的项目下拉复用既有 GET /projects 清单（只读；tasks 不 import projects 代码）。
    projects: data === null || data.projects === undefined ? [] : data.projects,
    // 任务页的「打开派单会话」复用既有 uiWorkspace 适配（v0.17.0 / R-26；缺服务时返回 false）。
    tasks: { openSession: openSessionNow },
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
  return h(StudioFrame, {
    page,
    capabilities,
    onSelectCapability: selectCapability,
  }, content)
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
    // client kernel 能力导航 / 样式注入（v0.16.0）：壳按能力表渲染导航，能力注册样式块
    registerCapability,
    listCapabilities,
    capabilityOfPage,
    registerStyleBlock,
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
