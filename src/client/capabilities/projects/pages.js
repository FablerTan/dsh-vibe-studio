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
