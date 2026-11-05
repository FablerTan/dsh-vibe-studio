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
