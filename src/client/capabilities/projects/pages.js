/**
 * dsh-vibe-studio — projects 能力：页面注册（client）
 *
 * R-70（提案 0066）起工作台只有**一个主页**：跨项目待办 + 运行中会话 + 全部项目（左栏入口一个）。
 * 原创建 / 纳管 / 项目工作台 / 功能图 / 设置不再注册成页面，改由组合根的弹层状态承载
 * （`PAGE_CREATE` / `PAGE_ADOPT` / `PAGE_WORKSPACE` / `PAGE_MODULES` / `PAGE_SETTINGS` 复用为弹层 id）。
 *
 * **接线纪律**：组合根的 pageProps 新增字段后必须在这里显式传给对应组件——
 * 这一层漏传不会报错，只会让按钮点了没反应（v0.23.4 的 onModules 就是这么漏的）。
 */
const PROJECT_PAGES = [
  {
    id: PAGE_HOME,
    render: (props) => h(WorkbenchPanel, {
      workbench: props.workbench,
      notice: props.notice,
      // 弹层入口（组合根注入；缺一个就是点了没反应）。
      onNew: props.onNew,
      onOpenProject: props.onOpenProject,
      onOpenSession: props.onOpenSession,
      // R-106（提案 0104）：配置会话（资源声明驱动；按钮由视图按读面决定是否出现）。
      onStartConfigSession: props.onStartConfigSession,
      // v0.55.0（R-71）：任务管理弹层（原五列看板回归）。
      onOpenTasks: props.onOpenTasks,
      // R-25（提案 0083）：手机访问弹层（局域网只读网关的开关 / 配对 / 撤销）。
      onOpenRemote: props.onOpenRemote,
      // v0.58.0（R-74）：点待办行 → 单条详情弹层（详情由 tasks 能力渲染；主页不再自带编辑器，
      // 所以这里不再需要 onReadTodo / onSaveTodo —— 读单条与保存都在弹层宿主里走 useTasks）。
      onOpenTaskDetail: props.onOpenTaskDetail,
      // 待办：新建 = 打开任务详情弹层的新建模式（a-6，组合根的 openNewTask），移动 / 派单是行内快动作。
      onNewTask: props.onNewTask,
      onMoveTodo: props.onMoveTodo,
      onHandoffTodo: props.onHandoffTodo,
    }),
  },
]

for (const page of PROJECT_PAGES) registerPage(page)
setDefaultPage(PAGE_HOME)

// 能力元数据：projects 只属于工作台面板（单能力面板不渲染壳内导航，R-27）。
registerCapability({
  id: 'projects',
  label: '项目',
  order: 10,
  panel: PANEL_KEY,
  home: PAGE_HOME,
  pages: [PAGE_HOME],
})
