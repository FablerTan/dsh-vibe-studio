/**
 * dsh-vibe-studio — tasks 能力：页面注册（client）+ 能力导航元数据
 *
 * 任务页把 useTasks 收在 TaskBoardPanel 内部（壳不膨胀）；本文件只做
 * 「page id → 渲染」映射与能力导航注册（order 20 = 项目之后）。
 */
const TASKS_PAGES = [
  {
    id: PAGE_TASKS,
    render: (props) => h(TaskBoardPanel, { projects: props.projects }),
  },
]

for (const page of TASKS_PAGES) registerPage(page)
registerCapability({ id: 'tasks', label: '任务', order: 20, home: PAGE_TASKS, pages: [PAGE_TASKS] })
