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
 * 会话视图「项目」用的 skills 客户端封装（R-117 / 提案 0116）：**复用 skills 能力的同一份** HTTP 适配与
 * 读面归一，不复制一份（INV-1）。`readProject` 在这里顺手归一，视图层不用认识 host 的原始形状。
 */
function sessionSkillsClientOf() {
  return {
    readProject: (path) => skillApi.readProject(path).then((raw) => normalizeProjectView(raw)),
    link: (input) => skillApi.link(input),
    unlink: (input) => skillApi.unlink(input),
    convert: (input) => skillApi.convert(input),
    migrate: (input) => skillApi.migrate(input),
  }
}

/**
 * 「切到左栏工作台」动作（R-117）：宿主的面板几何服务叫法在不同版本里不一样，
 * 所以按名字探测（openPanel / selectPanel / activatePanel / switchPanel）——探测不到就返回 false，
 * 会话视图只给文字引导，绝不假装切过去了（用户 2026-12-02：「只切主页」）。
 * @param {any} ctx
 * @returns {() => boolean}
 */
function workbenchOpenerOf(ctx) {
  return () => {
    const layout = ctx !== null && typeof ctx === 'object' ? ctx.layout : undefined
    if (layout === null || layout === undefined || typeof layout !== 'object') return false
    for (const name of ['openPanel', 'selectPanel', 'activatePanel', 'switchPanel']) {
      const method = layout[name]
      if (typeof method !== 'function') continue
      try {
        method.call(layout, PANEL_KEY)
        return true
      } catch {
        return false
      }
    }
    return false
  }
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
  // R-107（提案 0105）：壳内能力导航真正切页（此前只有 projects 一个能力，导航是隐藏的）。
  // 页面 id 来自 kernel 页面注册表，组合根不写 if/else；切页时顺手关掉叠在上面的弹层。
  const [page, setPage] = useState(PAGE_HOME)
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
    // R-107：技能页「归属」用工作台读面里的模板清单（同一份数据，不新增读路由）。
    templates,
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
  const content = renderPage(page, pageProps) ?? h(WorkbenchPanel, pageProps)
  const selectCapability = useCallback((capability) => {
    const home = asString(capability !== null && typeof capability === 'object' ? capability.home : '')
    setPage(home === '' ? PAGE_HOME : home)
    setOverlay('')
  }, [])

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
    page,
    capabilities: capabilitiesForPanel(PANEL_KEY),
    onSelectCapability: selectCapability,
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
      // R-117（提案 0116）：会话视图「项目」——宿主 conversation.view 的一页（待办 + 技能管理）。
      // 技能面用 skills 能力的同一份客户端封装（D104），在这里注入、不经能力间 import（INV-1）；
      // 缺 slots / sessions 只 warn、不注册（INV-3）。
      bindSessionProjectSkills(sessionSkillsClientOf())
      bindSessionProjectWorkbench(workbenchOpenerOf(ctx))
      try {
        registerSessionProjectView(ctx, { warn: (message, error) => warnOf(ctx, message, error) })
      } catch (error) {
        warnOf(ctx, '注册会话视图「项目」失败（降级，不致命）:', error)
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
    SkillsPage,
    useSkills,
    normalizeSkill,
    normalizeTree,
    normalizeVersion,
    normalizeVersionDetail,
    normalizeProjectView,
    skillStateMetaOf,
    skillChangeTextOf,
    skillOperatorTextOf,
    skillActionTextOf,
    bytesTextOf,
    SKILLS_STYLES,
    SkillFileIcon,
    SkillFileChevron,
    skillFileIconKindOf,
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
