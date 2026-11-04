/**
 * dsh-vibe-studio — client 组合根（装配层）
 *
 * 只做三件事：页面切换（主页看板 ↔ 创建子页 ↔ 纳管子页 ↔ 项目详情子页）、座位注册（含左栏底部设置占位）、
 * 契约导出。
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
  // v0.14.0 入口合并：主页只剩「新建项目」，创建 / 纳管子页的页头模式切换里互相可达。
  if (page === PAGE_CREATE) {
    return h(CreatePanel, { wizard, onBack: goHome, onAdopt: goAdopt, templates, skills })
  }
  if (page === PAGE_ADOPT) {
    return h(AdoptPanel, {
      wizard: adopt,
      candidates: data === null || data.candidates === undefined ? [] : data.candidates,
      templates,
      skills,
      configuredParent,
      onRescan: reload,
      onCreate: goCreate,
      onBack: goHome,
    })
  }
  if (page === PAGE_DETAIL) {
    return h(DetailPanel, { detail: projectDetail, templates, onBack: goHome, onAdopt: goAdoptFor })
  }
  return h(DashboardPanel, { dashboard, notice: homeNotice, onCreate: goCreate, onOpen: openProject })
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

/**
 * 主面板与左栏入口的 key / id 必须相等，这里集中注册；
 * 另外在左栏底部（`sidebar.footer.action`）挂一个「设置」占位按钮（v0.14.0，暂不打开内容）。
 */
function registerPanel(slots) {
  if (typeof slots.inject === 'function') {
    slots.inject('main', () => slots.register({ name: 'main', key: PANEL_KEY }, StudioPanel))
    slots.inject('sidebar.panellist', () => slots.register(
      { name: 'sidebar.panellist', id: PANEL_KEY, order: PANEL_ORDER, label: panelLabel },
      PanelIcon,
    ))
    slots.inject(FOOTER_ACTION_SLOT, () => slots.register({
      name: FOOTER_ACTION_SLOT,
      id: FOOTER_ACTION_ID,
      order: FOOTER_ACTION_ORDER,
      label: footerActionLabel,
    }, SidebarSettingsButton))
    return
  }
  slots.register({ name: 'main', key: PANEL_KEY }, StudioPanel)
  slots.register({ name: 'sidebar.panellist', id: PANEL_KEY, order: PANEL_ORDER, label: panelLabel }, PanelIcon)
  slots.register({
    name: FOOTER_ACTION_SLOT,
    id: FOOTER_ACTION_ID,
    order: FOOTER_ACTION_ORDER,
    label: footerActionLabel,
  }, SidebarSettingsButton)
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
    panelLabel,
    FOOTER_ACTION_SLOT,
    FOOTER_ACTION_ID,
    FOOTER_ACTION_ORDER,
    footerActionLabel,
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
    SidebarSettingsButton,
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
