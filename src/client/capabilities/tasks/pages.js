/**
 * dsh-vibe-studio — tasks 能力：页面注册（client）+ 能力元数据
 *
 * 任务页把 useTasks 收在 TaskBoardPanel 内部；本文件只做「page id → 渲染」映射与
 * 能力注册。v0.18.0（R-27）起任务拥有自己的左栏入口与 main 面板，
 * panel = TASKS_PANEL_KEY，不再挂在工作台的壳内导航里。
 */
const TASKS_PAGES = [
  {
    id: PAGE_TASKS,
    // 组合根把既有 uiWorkspace 适配成 openSession 注入（v0.17.0 派单「打开会话」用）。
    render: (props) => {
      const tasks = props.tasks !== null && typeof props.tasks === 'object' ? props.tasks : {}
      return h(TaskBoardPanel, { projects: props.projects, openSession: tasks.openSession })
    },
  },
]

for (const page of TASKS_PAGES) registerPage(page)
registerCapability({ id: 'tasks', label: '任务', order: 20, panel: TASKS_PANEL_KEY, home: PAGE_TASKS, pages: [PAGE_TASKS] })
