---
summary: 项目详情弹层去掉待办栏（用户「暂时不需要」），状态块单列占满；宿主读面保留 todos
---

# 项目详情弹层去掉待办栏

①界面：项目详情弹层（`WorkspacePanel`）不再渲染「待办」块，项目状态块单列占满（原 v0.24.1 起的两栏网格一并去掉）。
待办块的全部 UI 退役：块头「＋ 新建待办」、行内「编辑」、二次确认的「转就绪」、`hidden` 超出上限提示，
以及 `theme.js` 里 `.vibe-ws-todos*` / `.vibe-workspace-grid` / `.vibe-ws-block-sub` 样式；
组合根的 `createTodo` / `readTodo` / `saveTodo` 回调与 `WorkspacePanel` 的对应 props 一并删除。
②数据面不动：host `GET /projects/item` 仍返回 `todos` / `todosError`（`projects/model/todos.js` 与 client
`normalizeProjectTodos` 白名单保留），恢复待办栏时只补视图与接线；主页跨项目待办、任务看板、任务详情弹层都不受影响。
③探针：项目详情断言改为「只有状态块、没有待办块 / 待办行、正文不出现待办文案」，并删除待办行内动作、
新建待办与「缺注入降级」的渲染断言（model 层 `normalizeProjectTodos` / `todoTextOf` 的断言保留）。
④合并点：`lib/client.js` 由 `integrate` 重建；本分片不写版本号与 README（交合并点分配）。README 的「项目工作台」段
还留着「上排两栏 / 待办行内动作 / 新建待办」三条 bullet，合并点需要按本分片删成「只有项目状态块」并把
「左状态 / 右待办」改成单列（分支不写 README）。`docs/modules/index.json` 由 `integrate` 从单元分片重生成；
单元 `projects-client-views.json` 的 `updatedIn` 暂记 0.69.0（分支不知道分配版本），合并点按实际版本校正。
**需要重启该 profile 的 GUI**。
