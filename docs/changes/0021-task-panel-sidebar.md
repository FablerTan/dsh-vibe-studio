---
status: done             # draft | approved | done | rejected
created: 2026-11-05
approved: 2026-11-05     # 用户 2026-11-05「按默认」：选路径 A + §9 默认值
scope: src/client/kernel, src/client/app.js, src/client/capabilities/{projects,tasks}/pages.js, scripts/probe-client.mjs, docs
requires: R-27
issue: 任务页现在住在工作台面板内（壳内「项目 / 任务」能力导航）；用户要求把任务页搬到左侧栏独立入口，让工作台只保留项目相关内容。
---

# 0021 任务独立左栏入口（R-27）

> 关联需求：[R-27](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md) ·
> 选座依据：[dsh-ui-render-tree.md](../../../../docs/dsh-ui-render-tree.md)（`sidebar.panellist` list/root、`main` keyed/root）

## 0. 结论摘要

- **路径 A（已选）**：新增第二对座位——左栏 `sidebar.panellist` 入口 `vibe-studio-tasks` + `main` 面板 key 同名；工作台面板保留 `vibe-studio`，**移除壳内能力导航与任务页**。
- 任务看板内容不变（5 列 / 筛选 / 抽屉 / 派单条 / 暂停 / 5s 轮询 / 拖拽）；host 路由、任务存储、派单调度、host 探针**零改动**。
- 任务面板的项目下拉由**装配层** `useDashboard()` 读 `GET /projects` 后注入，能力之间仍然零 import。
- 能力描述符新增可选 `panel` 字段（默认工作台）；单能力面板不渲染能力导航。
- 版本 **v0.18.0**；2026-11-05 用户「开始实施」后落地。

## 1. 背景与问题

现状是一个左栏入口 + 一个同名 `main` 面板：

- 座位注册：`src/client/app.js` 的 `registerPanel` 只注册 `vibe-studio` 一对（`main` 的 `key` 与 `sidebar.panellist` 的 `id` 相等）。
- 壳内导航：`CapabilityNav` 按 kernel 能力注册表渲染「项目 / 任务」，`StudioFrame` 把导航和内容一起包进 `.vibe-shell`。
- 任务页：注册为 projects 面板内的第 5 页（`capabilities/tasks/pages.js`），点击壳内「任务」按钮切过去。

用户 2026-11-05 指定（原文）：「我的想法是把任务页面搬到左侧边栏去，工作台只保留项目相关内容。」

这带来三个直接问题：

1. **入口**：左栏需要出现两个插件入口（工作台 / 任务），各自对应一个 `main` 面板 key；
2. **工作台收敛**：工作台面板不应再出现「项目 / 任务」能力导航，也不应再注册任务页；
3. **任务面板独立**：任务页从「壳内一页」变成「独立 main 面板」，但看板功能与数据来源保持不变。

后续 R-28（项目工作台：概览 / 待办 / 差异）以本提案为前提，工作台不再需要任务 tab。

## 2. 目标与非目标

**目标**：

- 左栏两个入口：`工作台`（order 30）与 `任务`（order 31），分别对应 `main` key `vibe-studio` / `vibe-studio-tasks`。
- 任务页作为独立面板打开，内容不变：5 列看板 / 筛选 / 抽屉 / 派单条与暂停 / 5s 轮询 / 拖拽改状态。
- 工作台面板只保留项目相关页面（主页 / 创建 / 纳管 / 项目详情），移除壳内能力导航与任务页。
- 任务面板的项目下拉仍可用：由装配层 `useDashboard()` 读 `GET /projects` 后注入，不引入能力间 import。
- 第二个座位注册失败只降级（INV-3），不影响现有工作台与任务 CRUD。
- host / canonical 路由 / 本地存储 / Task 契约零改动；host 探针 88 项不变。

**非目标**：

- 不改任务数据契约、派单规则、任务存储与路由；
- 不做右栏 tab、多窗口、移动端专项；
- 不做面板状态记忆（切走再回来，筛选 / 滚动 / 抽屉会重置，见 §7）；
- 不重命名能力 id / 页面 id / 路由；
- 不在本提案里做项目工作台内容与项目状态库（R-28 另案）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 不新增校验 / 推导；项目下拉仍用既有 `GET /projects`，任务仍用 `GET /tasks` |
| INV-2 双半身单向契约 | 否 | 只改 client 座位注册与渲染；host 零改动，client 仍只经 HTTP |
| INV-3 永不 crash boot | 是 | 第二对座位单独 try/catch，失败只 warn；缺 `slots` 静默；`useDashboard` 失败时项目下拉为空、看板仍可用 |
| INV-4 零外部运行时依赖 | 否 | 无新依赖；图标是内联 SVG；`lib/client.js` 仍自包含 |
| INV-5 副作用只在用户点击后 | 否 | 无写盘 / 无自动请求；任务 CRUD 仍由用户动作触发 |
| INV-6 长任务不阻塞 | 否 | 任务页仍是同步 CRUD + 5s 读轮询；不新增 job |
| INV-7 面板与工具共用 operation 层 | 否 | 不涉及 operation / 工具 |
| INV-8 文档与代码同变更 | 是 | 实施时同步 README / AGENTS / mainline / capability-architecture / product-vision / roadmap / changes 索引 / 探针计数 |
| INV-9 先提案后代码 | 是 | 本提案即其产物；用户已选路，待明确「开始实施」后动代码 |
| D22 设计令牌 | 是（仅图标） | 新任务图标只用 `currentColor` 笔触，不写死颜色 |
| D26 能力纵切 / client kernel | 是 | 客户端能力描述符新增 `panel` 字段；host 侧 D26 不变 |
| D27 任务数据归属 | 否 | 任务存储位置、域、可重建口径均不变 |
| 红线 R-A ~ R-K | 无 | 不复制脚手架规则（R-A）、不在 client 读写文件（R-B）、不引依赖（R-C）、不后台写盘（R-D）、不堆入口（R-E，app.js 只做装配）、不做大重构（R-I） |

## 4. 座位与实现路径

### 4.1 选座结论（依据）

- `sidebar.panellist` 是 **list/root**：可并列插入、`replaceRisk: none`，不会遮挡官方入口；`id` 与 `main` 面板 key 一一对应。
- `main` 是 **keyed/root**：保留 key `conversation`；其他 key 是纯增量、无会话绑定。当前插件已用 key `vibe-studio`，第二个 key 同属增量。
- 宿主内先例：`ui-schedule`、`ui-plugin-manager` 各自注册「一个 `main` key + 一个 `sidebar.panellist` id」（DSH checkout `packages/client/ui-schedule/src/client/index.ts`、`packages/client/ui-plugin-manager/src/client/index.ts`）。
- 布局事实：`main` 只渲染当前激活 key（DSH `packages/client/ui-layout/src/client/AppFrame.tsx`），切走再回来组件重挂。
- 结论：新增第二对注册即可；不替换任何 shipped 座位，无 `shadows-shipped-ui` 风险。

### 4.2 路径对比

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（已选）** | 双面板：`kernel/constants.js` 增 `TASKS_PANEL_KEY` / `TASKS_PANEL_ORDER` / `tasksPanelLabel`；`kernel/capabilities.js` 描述符加 `panel` + `capabilitiesForPanel`；`app.js` 抽 `PanelShell`、加 `TasksPanel`、`registerPanel` 注册两对；`tasks/pages.js` 声明 `panel`；新增任务图标；探针同步 | 仅 client + 探针 + 文档 | 小；保留 v0.16 能力注册表；两个入口各自独立；切面板本地状态重置 | **采用** |
| B 能力即入口 | 能力描述符携带 `panel` / `render` / `icon`，注册表驱动自动注册 `main` + `panellist`，一个能力一个左栏入口 | 中～大 | 需定义能力 → 面板根组件的映射与生命周期；探针大改；当前只有两个能力，收益不足 | 不采用（能力 ≥3 / 需要动态启停时再评估） |
| C 不拆面板 | 任务移到底部 `sidebar.footer.action`，或保留壳内能力导航 | 最小 | 不满足「任务进左栏、工作台只留项目」的诉求 | 不采用 |
| A' 只删导航 | 不加 `panel` 字段，直接把 `CapabilityNav` 从 `StudioFrame` 移除 | 更小 | 丢掉 v0.16 的能力导航扩展点；将来同面板加能力要再补 | 不采用（作为 A 的降级备选） |

### 4.3 路径 A 的设计要点

1. **座位**：`registerPanel` 注册两对——
   - `main` key `vibe-studio` + `sidebar.panellist` id `vibe-studio`（工作台，order 30，label 工作台）；
   - `main` key `vibe-studio-tasks` + `sidebar.panellist` id `vibe-studio-tasks`（任务，order 31，label 任务）。
   - 每对独立 try/catch；第二对失败只 warn，第一对照常。
2. **面板外壳**：从 `StudioFrame` 抽出 `PanelShell`（`.vibe-shell` + children + 可选 `PanelSettingsButton`）。
   - 工作台 = `PanelShell` + `CapabilityNav`（能力列表为空 / 单能力时导航返回 null）；
   - 任务面板 = `PanelShell`（不带设置）+ `renderPage(PAGE_TASKS, props)`。
3. **能力注册表**：`normalizeCapability` 增加可选 `panel`（kebab-case，缺省 `PANEL_KEY`）；新增 `capabilitiesForPanel(panelKey)`；`listCapabilities()` 保持全量（探针 / 调试用）。
   - `projects` 注册 `panel: PANEL_KEY`；`tasks` 注册 `panel: TASKS_PANEL_KEY`；
   - `CapabilityNav` 在能力数 ≤ 1 时返回 `null`（两个面板当前都只挂 1 个能力，因此都不显示导航）。
4. **任务面板数据**：`TasksPanel` 在装配层调用 `useDashboard()` 取 `projects`，并组装
   `{ projects, tasks: { openSession: openSessionNow } }` 交给 `renderPage(PAGE_TASKS, props)`；`TaskBoardPanel` 本身不改。
5. **图标**：`kernel/ui.js` 新增 `TasksPanelIcon`（清单 / 勾选笔触，`currentColor`，与 `PanelIcon` 同尺寸），作为第二个 `sidebar.panellist` 的组件。
6. **不注入 `ctx.layout`**：本提案不需要跨面板跳转；将来项目工作台「打开任务」再按需加可选服务。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/kernel/constants.js` | 新增 `TASKS_PANEL_KEY = 'vibe-studio-tasks'`、`TASKS_PANEL_ORDER = 31`、`tasksPanelLabel()`（返回「任务」） |
| `src/client/kernel/capabilities.js` | 描述符可选 `panel`（默认 `PANEL_KEY`）；新增 `capabilitiesForPanel`；校验 / 去重规则沿用现有 |
| `src/client/kernel/ui.js` | 新增 `TasksPanelIcon`（内联 SVG，无第三方图标包） |
| `src/client/app.js` | 抽 `PanelShell`；`StudioFrame` 改用 `PanelShell` + 本面板能力；新增 `TasksPanel`（`useDashboard` 取 projects + `renderPage(PAGE_TASKS)`）；`registerPanel` 注册两对座位（逐对降级）；`__internals` 导出新组件 / 常量 / 函数 |
| `src/client/capabilities/projects/pages.js` | `registerCapability` 显式声明 `panel: PANEL_KEY` |
| `src/client/capabilities/tasks/pages.js` | `registerCapability` 显式声明 `panel: TASKS_PANEL_KEY` |
| `scripts/probe-client.mjs` | 座位注册断言 2 → 4（两对 key/id 相等、order、label thunk）；`capabilitiesForPanel` 过滤断言；单能力不渲染导航断言；任务全壳路径改渲染 `TasksPanel`；`pageIds` 不变；断言计数更新 |
| `README.md`（实施时） | 版本历史 v0.18.0 + 用法 / 结构描述（左栏两个入口） |
| `AGENTS.md`（实施时） | 把「壳内项目 / 任务能力导航」改为「左栏两个入口」；探针计数同步 |
| `docs/mainline.md`（实施时） | D26 补注 + 新增决策（建议 D29：任务独立左栏入口；一个能力可拥有独立面板） |
| `docs/capability-architecture.md`（实施时） | §3.7「UI 一个壳 / 左栏一个入口」按新决策修订 |
| `docs/product-vision.md`（实施时） | §2 页面结构补左侧栏两个入口 |
| `docs/roadmap.md` / `docs/changes/README.md` | R-27 状态、本提案索引（本轮已登记） |

## 6. 行为变化

- 左栏出现两个插件入口：**工作台**（项目）与**任务**（任务看板）；点击各自打开独立 `main` 面板。
- 工作台面板内**不再出现**「项目 / 任务」能力导航，也不再注册任务页；主页 / 创建 / 纳管 / 项目详情与左下角「设置」不变。
- 任务面板功能不变：5 列、列内新建、拖拽改状态、详情抽屉、派单条 / 暂停、5s 轮询；项目下拉仍可筛选。
- 任务 CRUD 请求、路由、存储、派单调度、会话桥全部不变。
- 已知取舍：切到其他左栏入口再切回任务面板，筛选 / 滚动 / 抽屉状态会重置（宿主只渲染激活面板）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 宿主未按预期渲染第二个 `main` key | 左栏出现入口但内容空 / 回退会话 | 实机验证；回滚提交即可恢复单入口；文档已注明座位依据 |
| 第二对注册失败影响第一对 | 工作台不可用 | 逐对 try/catch，失败只 warn；探针覆盖 |
| 切面板丢失任务本地视图状态 | 需重新筛选 / 滚动 | 接受（§6）；后续可做模块级状态或布局服务记忆 |
| 左栏入口变拥挤 | 导航成本 | 用户主动要求；入口 order 30 / 31，可后续调整 |
| 任务面板取不到项目清单 | 项目下拉为空 | 看板与任务 CRUD 仍可用；仅筛选 / 新建时无法选项目，给空下拉降级 |
| 探针与真实宿主 slot 行为差异 | 自动化绿但实机不符 | 实机步骤写进 §8；必要时回滚 |

回滚 = 还原单个提交；无数据迁移、无存储格式变化、无路由变化。

## 8. 验证

**自动化**：

- `pnpm check` 全绿（含 `build-client.mjs` / 语法 / host 探针 88 项 / client 探针 / `check-docs`）。
- `scripts/probe-client.mjs` 新增 / 修改断言：
  1. 座位注册 4 条：两对 `main` + `sidebar.panellist`，各自 `key === id`；order 数字、label 是可调用 thunk 且分别为「工作台」「任务」；
  2. 无 `slots.inject` 时退化为直接 register，仍注册 4 条；
  3. `capabilitiesForPanel(PANEL_KEY)` 只含 `projects`，`capabilitiesForPanel(TASKS_PANEL_KEY)` 只含 `tasks`；
  4. 单能力面板不渲染 `[data-vibe-capnav]`；工作台面板不再出现任务页；
  5. `TasksPanel` 渲染出 `[data-vibe-studio-tasks]` 看板与项目下拉；项目清单来自 `GET /projects`；
  6. `pageIds()` 仍为 `adopt / create / detail / home / tasks`；
  7. 任务 CRUD / 抽屉 / 派单 / 409 / 空态等既有任务断言改由 `TasksPanel` 驱动后仍全绿。
- host 探针 88 项不变（本提案零 host 改动）。
- client 断言 **138 → 139**（新增双面板座位 / 能力过滤 / 任务面板独立与设置隔离；任务用例改由 `TasksPanel` 驱动，总量基本持平）。

**实机（用户重启该 profile 的 GUI 后）**：

1. 左栏出现「工作台」「任务」两个入口；顺序为工作台在前。
2. 点「任务」→ 独立看板：5 列、列内新建、拖拽改状态、抽屉、派单条 / 暂停、5s 轮询；刷新 / 重进后任务仍在。
3. 点「工作台」→ 面板内**没有**「项目 / 任务」导航；主页 / 创建 / 纳管 / 项目详情正常；左下角「设置」仍在。
4. 两个入口来回切换：任务筛选 / 滚动 / 抽屉会重置（已知）；工作台页面状态不受影响。
5. 未配置 `projectParent` 时打开任务面板：项目下拉为空 / 仅最近项目，看板与任务 CRUD 仍可用，不白屏。
6. 停 host 或缺 `uiWorkspace`：任务读失败可重试；「打开会话」降级为兜底文案，不 crash。

**验收标准**：上述步骤逐条通过，且 `pnpm check` 全绿；host 路由 / 存储 / 派单行为与 v0.17.0 一致。

## 9. 需要你拍板

- [x] 选哪条实现路径：用户 2026-11-05「按默认」→ **路径 A**。
- [x] 默认值：入口名「工作台」「任务」、order 30 / 31；左下角「设置」只在工作台保留；任务面板不带设置。
- [x] 接受切面板时任务本地视图状态重置（后续需要再做持久化）。

## 10. 实施记录

**2026-11-05 实施（v0.18.0）**：按路径 A + §9 默认值落地。

- client kernel：`constants.js` 新增 `TASKS_PANEL_KEY` / `TASKS_PANEL_ORDER` / `tasksPanelLabel`；
  `capabilities.js` 描述符加 `panel`（缺省 `PANEL_KEY`）+ `capabilitiesForPanel`；`ui.js` 新增 `TasksPanelIcon`。
- 组合根：`app.js` 抽出 `PanelShell`；`StudioFrame` = `PanelShell` + 面板内能力导航（≤ 1 个能力时不渲染）；
  新增 `TasksPanel`（`useDashboard` 取 `GET /projects` + `renderPage(PAGE_TASKS)` + `openSessionNow`）；
  `registerPanel` 改为逐对注册，第二对失败只 warn。
- 页面注册：projects / tasks 的 `registerCapability` 显式声明 `panel`。
- 探针：座位注册断言 2 → 4（两对 key/id 相等、order、label、组件）；能力 `panel` 过滤；
  工作台无壳内导航 / 无任务卡；任务面板独立、无设置占位；任务相关用例改由 `TasksPanel` 驱动；
  client 138 → **139** 项，host 88 项不变，`pnpm check` 全绿。
- 文档：README / AGENTS / mainline（D29）/ capability-architecture / product-vision / structure / roadmap / changes 索引同变更更新。
- 偏差：无（路径 A + 默认值）。已知限制：切面板后任务筛选 / 滚动 / 抽屉会重置（宿主只渲染激活的 `main` 面板）；
  实机待用户重启该 profile 的 GUI 后按 §8 验收。
