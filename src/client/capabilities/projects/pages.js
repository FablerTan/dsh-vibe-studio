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
    // v0.19.0（R-28）：详情子页升级为项目工作台（概览 / 待办 / 差异），页面 id 同步改为 workspace。
    id: PAGE_WORKSPACE,
    render: (props) => h(WorkspacePanel, {
      detail: props.detail,
      templates: props.templates,
      onBack: props.onBack,
      onAdopt: props.onAdoptFor,
      onOpenDiff: props.onOpenDiff,
    }),
  },
  {
    // v0.19.1（R-28 修正）：差异从页内 tab 改为按钮跳转的只读子页（与创建 / 纳管子页同级）。
    id: PAGE_WORKSPACE_DIFF,
    render: (props) => h(WorkspaceDiffPanel, {
      detail: props.detail,
      onAdopt: props.onAdoptFor,
      onBackWorkspace: props.onBackWorkspace,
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
  pages: [PAGE_HOME, PAGE_CREATE, PAGE_ADOPT, PAGE_WORKSPACE, PAGE_WORKSPACE_DIFF],
})
