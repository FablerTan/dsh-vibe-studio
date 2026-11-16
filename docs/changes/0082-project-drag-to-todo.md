---
status: approved
created: 2026-11-16
approved: 2026-11-16
scope: src/client/app.js, src/client/capabilities/projects/view, src/client/capabilities/tasks/view, scripts/probe-client.mjs, docs/modules/units, .vibe-studio/sketch
requires: R-85
summary: 工作台把项目卡拖到待办区即打开新建任务弹层并自动关联该项目；拖动期间待办区变成居中投放区
issue: 现在新建待办只能点「＋ 新建任务」再在下拉里挑项目；跨项目工作时「这条待办属于我刚看的那个项目」没有顺手的入口
---

# 0082 拖动项目卡到待办创建任务（R-85）

> 并行分支纪律（v0.68.0）：本分支只写提案、`docs/changelog/pending-*` 分片、`.vibe-studio/sketch/` 页面稿与
> `docs/modules/units/*` 分片；`README` / `package.json` / `docs/roadmap.md` / 各种索引 / `lib/` 产物由合并点统一收尾。

> 关联需求：`R-85`（本分支只申请号，roadmap 登记由合并点补；`R-84` 已被 v0.72.0 两段式合并占用，故取 85）
> 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md) ·
> 页面格式：[sketches.md](../sketches.md) · 设计稿：
> `.vibe-studio/sketch/vibe-studio-workbench--task-drag.html`（拖动态）+
> `.vibe-studio/sketch/vibe-studio-workbench--task-drag-create.html`（松手后的弹层）

## 1. 背景与问题

- 工作台主页（`src/client/capabilities/projects/view/workbench-panel.js`）现在是跨项目一屏：
  左栏「正在运行 + 全部项目」，右栏「待办」（`--wb-main` 的 grid 是 `"rail todos"`，待办在**右**）。
- 新建待办的唯一入口是待办块头的「＋ 新建任务」：点开任务详情弹层的新建模式（v0.62.0 / 画布标注 a-6），
  项目要用户在下拉里自己再挑一次。用户刚在左栏看过某个项目，接着想给它记一条待办时，这个
  「再看一眼 → 重新指定项目」的来回就是多余动作。
- 用户原话（任务正文）：「在工作台页面拖动项目卡片到右侧待办处自动弹出待办创建弹层，且自动关联项目。
  拖动到其他地方取消。在拖动时会修改待办的渲染，将整个待办位置中心显示拖到这里创建新待办。
  具体的可以参考 dsh 官方的文件拖入效果。」
- 现有可复用面（复用判断：**升级，不新建**）：
  - 拖拽：任务看板已有原生 HTML5 DnD（`task-card.js` 的 `draggable` + `task-column.js` 的
    `onDragOver/onDragLeave/onDrop` + `task-board-panel.js` 的 `draggingId`），同一套事件写法可以直接沿用；
  - 新建弹层：`task-detail-panel.js` 的 `mode: 'create'`（`emptyTaskDraft('backlog')` 起步、
    `useTasks().create` 落盘），**不新增第二份新建表单**（INV-1）；
  - 视觉语言：宿主官方的文件拖入提示 = 整屏遮罩 + 居中插画 + 一句主文案 + 一句说明
    （`deepseek-harness` 的 `packages/client/ui-attachment/src/DropOverlay.module.css`：`backdrop-filter: blur(10px)`、
    居中 `wrap`、`pointer-events: none`、160ms fade-in）。本提案把「整屏」收窄成**待办块自己的投放区**。

## 2. 目标与非目标

- 目标：
  1. 左栏「全部项目」的每一行可以拖；拖动开始时**待办块整体变成投放区**：板内容退场，正中写
     「拖到这里创建新待办」，并写明将关联的项目名与取消方式。
  2. 松手落在待办块内（含块头与下方空白）→ 打开**同一个**新建任务弹层，项目字段已预选为被拖的项目，
     并在字段下写清来源（「已按拖动自动关联 …」），焦点落在「标题」。
  3. 松手落在其他地方 / 按 Esc / 拖回原处 → 一律取消：待办恢复原样、不弹层、不发任何写请求。
  4. 只有「项目卡的拖动」会激活投放区；从桌面拖文件进来不进入这个形态（不误导用户可以丢文件）。
- 非目标（明确不做）：
  - 不改数据面：host 与路由零新增（项目清单与 `path` 已经在工作台读面里）。
  - 不做「拖到某个分组就预设状态」（松手一律进「待办」组）；不做拖到「正在运行」会话行、也不做把待办行拖出去。
  - 不做触屏 / 移动端专用拖拽（触屏没有原生 HTML5 DnD；键盘与触屏仍走「＋ 新建任务」，
    项目在下拉里选——等价路径本来就存在，不新增按钮、不改行几何）。
  - 不做多选拖动（一次只拖一张项目卡）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 不新增校验：标题必填仍由 `TaskDetailPanel.create` 先拦、其余规则仍由 host 判定；项目取值仍只认 `project.path` 一个键 |
| INV-2 双半身单向契约 | 否 | 纯 client 交互；host 与路由零改动，能力之间仍只经组合根接线（projects 视图只发回调，不 import tasks） |
| INV-3 永不 crash boot | 是（防） | 回调没接线 / `dataTransfer` 缺失 / 事件对象是假对象时都静默降级：不弹层、不抛错（探针环境正属此类） |
| INV-4 零外部运行时依赖 | 否 | 不引库；拖动只用浏览器原生 DnD |
| INV-5 副作用只在用户点击后 | 是（澄清） | 拖动本身零写盘；**松手**才算用户动作，且只打开弹层（弹层新建态不轮询、不发请求）；真正落盘仍要用户点「创建任务」。取消路径不发任何请求 |
| INV-6 长任务不阻塞 | 否 | 没有长任务；写请求仍是既有的一次 `POST /tasks/operations/create` |
| INV-7 面板与工具共用 operation 层 | 否 | 复用同一个 `useTasks().create`，不新增 operation |
| INV-8 文档与代码同变更 | 是 | 本提案 + `docs/changelog/pending-project-drag-todo.md` + 台账分片 + 页面稿同一次提交；README / roadmap / 索引由合并点写 |
| INV-9 先提案后代码 | 是 | 本提案即为其产物；选路前不动源码 |
| 红线 R-A ~ R-J | 无 | 不写用户目录、不碰项目文件（页面稿是 `.vibe-studio/sketch/` 的既有写面带）、不自行重启 DSH |

## 4. 实现路径调研（≥ 2 条，等你选哪条）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）原生 HTML5 DnD + 受控「拖动态」** | 项目行加 `draggable` + `onDragStart`（`dataTransfer.setData('application/x-vibe-studio-project', path)`、`effectAllowed='copy'`）/ `onDragEnd`；待办块加 `onDragOver`（只认这个 MIME 才 `preventDefault` + `dropEffect='copy'`）/ `onDragLeave`（`relatedTarget` 判定）/ `onDrop`；`WorkbenchPanel` 加 `dragProject` 状态，非空时把板内容换成 `.vibe-wb-dropzone`；drop 调 `props.onNewTask({ projectPath })` → 组合根 `openNewTask(seed)` → `taskDetail = { mode:'create', projectPath }` → `TaskDetailPanel` 收 `seedProjectPath` 作 `emptyTaskDraft` 初值 | `workbench-panel.js` / `projects/view/theme.js` / `app.js` / `task-detail-panel.js` + 探针一节 | 中：一套事件写法与看板现有 DnD 同构，可照抄防御式写法；**风险**：`dataTransfer.types` 在各浏览器 drop 阶段的可见性有差异（用自定义 MIME 判定 + `dragProject` 状态双保险，不单靠 `types`）；触屏无原生 DnD（已列为非目标） | ✅ 推荐 |
| B 指针事件自绘拖影 | `pointerdown` 起拖、`pointermove` 画跟随光标的 ghost、`pointerup` 用 `elementFromPoint` 判定是否在待办块内 | 同 4 个文件，但要在视图里维护坐标 / 阈值 / `pointercancel` / 滚动 | 大：要自己区分「点击」与「拖动」、处理滚动与捕获、自绘拖影；与看板既有的第二套拖拽机制并存（两套规则）；探针要模拟坐标，行为测试变脆 | 不推荐 |
| C 全屏遮罩（官方 mask 同款）+ 命中判定 | 起拖即铺满全屏遮罩（`pointer-events:none`）写「拖到待办创建新待办，其他位置取消」，待办区单独高亮，落点靠 `elementFromPoint` | A 的全部 + 一层全屏遮罩 + 坐标判定 | 中偏大：视觉最接近官方，但遮罩会盖住左栏（用户想「拖回原处取消」时看不见原处），且精度靠坐标而非元素命中，窄面板 / 堆叠态下最易出错 | 备选（可在 A 之上后补） |

> **视觉子选择（与路径无关，同样需要你拍板）**：
> - **A1（已按此画稿）替换**：拖动期间待办板整块隐藏，投放区在流内（`min-height: 360px`）撑住，松手取消后板原样回来。
> - **A2 淡化覆盖**：板内容保留并压到 `opacity: .18`，投放区绝对定位盖在上面——拖动前后高度完全不变，但「被替换」的观感弱一些。
>
> 画稿：`--task-drag.html`（A1 + 指针在待办区内的高亮态）、`--task-drag-create.html`（松手后的弹层，项目已预选）。

> **选路记录（2026-11-16，用户原话「A A1 固定进待办组」）**：实现路径 **A**（原生 HTML5 DnD）、
> 视觉 **A1**（拖动期间板内容退场、投放区在流内替换）、松手**固定进「待办」组**（不按分组预设状态）。
> 其余两项按画稿默认：保留「拖动中」徽标；键盘 / 触屏仍走「＋ 新建任务」（不新增按钮）。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/projects/view/workbench-panel.js` | ① `WorkbenchProjectRow` 加 `draggable` / `onDragStart` / `onDragEnd`，拖动中的行标 `data-dragging="true"` + 「拖动中」徽标；② `WorkbenchPanel` 加 `dragProject` 状态与 `startProjectDrag` / `endProjectDrag` / `dropOnTodos`；③ 待办块加 `onDragOver` / `onDragLeave` / `onDrop` 与 `data-vibe-wb-drop` 属性，`dragProject !== null` 时渲染 `WorkbenchDropZone`（居中插画 + 主文案 + 「将关联 <项目名>」+ 取消说明）替换板内容；④ 拖动中块头两个按钮 `disabled`；⑤ drop 后先清拖动态再 `props.onNewTask({ projectPath })` |
| `src/client/capabilities/projects/view/theme.js` | 新增一块样式：`.vibe-wb-row--project[data-dragging='true']`（变淡 + 虚线内框 + grabbing）、`.vibe-wb-dropzone` 与其 `[data-state='over']`、插画 / 主文案 / 说明 / 提示三档文字；全部走 `--dsw-*` 令牌与既有 fallback，不写死主题色（D22 / INV-4） |
| `src/client/app.js` | `openNewTask(seed?)` 收可选 `{ projectPath }`，写进 `taskDetail`；`OVERLAY_TASK_CREATE` 给 `TaskDetailPanel` 传 `seedProjectPath`；`pageProps.onNewTask` 透传参数（不新增 pageProp） |
| `src/client/capabilities/tasks/view/task-detail-panel.js` | 新建态草稿初值改为「`emptyTaskDraft('backlog')` + 可选 `seedProjectPath`」；把 `seedProjectPath` 与 `projects` 一起传给 `TaskDetail`，用于字段下的来源说明；用户把项目改选成别的值后说明自动收起；`seedProjectPath` 为空时行为与现在完全一致 |
| `src/client/capabilities/tasks/view/task-detail.js` | 新建态在「项目」字段下渲染一行来源说明（`data-vibe-task-project-seeded`，仅在「预选值 = 当前草稿值」时出现）；弹层头部附近显示「来自项目卡拖动」徽标（同一条件）。纯展示，不发请求 |
| `scripts/probe-client.mjs` | 新增一节断言（详见 §8） |
| `docs/changelog/pending-project-drag-todo.md` | 版本分片（①②③④ 四段式，合并点分配版本号） |
| `docs/modules/units/projects-client-views.json` · `tasks-detail-overlay.json` · `tasks-board-detail.json` · `client-composition-root.json` | `guard` / `whenToUse` / `keywords` 补拖动态与 `seedProjectPath` 口径（不新增单元：都是既有文件的升级） |
| `.vibe-studio/sketch/vibe-studio-workbench--task-drag.html` · `...--task-drag-create.html` | 本轮已落盘的设计稿（拖动态 / 松手后的弹层） |

**不改**：host（`src/host/**`）、路由、任务库 schema、`docs/roadmap.md`、`README`、索引与 `lib/` 产物。

## 6. 行为变化

- 左栏项目行：可按起拖动（指针 `grab` → `grabbing`），拖动中该行变淡、加虚线内框与「拖动中」徽标；
  点击照旧打开项目详情（拖动不改点击语义：没有位移的点击不触发拖动）。
- 待办块：拖动项目卡期间整块变成投放区（板内容退场），正中显示「拖到这里创建新待办」+
  「松手即打开『新建任务』，并自动关联 <项目名>」+「拖到其他位置松开或按 Esc 取消」；
  指针进入待办区时虚线变实线并加深底色。
- 松手在待办区内：打开既有新建任务弹层，`项目` 已选为被拖项目，字段下写明来源，焦点在「标题」。
- 松手在别处 / Esc / 拖回原处：什么都不发生（不弹层、不写盘），待办恢复。
- 没有新增请求、没有新增路由、没有新增依赖；不改任何既有字段的语义。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 浏览器在 `drop` 阶段读不到 `dataTransfer.types` | 投放不识别 | `dragProject` 状态是主判据（拖动态由源行的 `dragstart` 置位），`types` 只用于「拒收外来拖动」；两处都不成立时按取消处理 |
| 源行在拖动中被重渲染（主页 5s 轮询） | 拖动态残留 | 行 key 是 `project.path`（稳定）；另在拖动态为真的期间挂 `window` 的 `dragend` 兜底清理，`drop` / Esc 也清理 |
| 拖动中面板被拖窄 / 堆叠（`@container ≤ 900`） | 投放区高度跳变 | 投放区在流内且带 `min-height`，堆叠态与两栏态同一份 DOM；只改尺寸不改结构 |
| 「拖动」被误当「点击」打开项目详情 | 松手后弹了两个层 | 点击仍是 `onClick`，拖动不会触发 `click`（浏览器行为）；探针两路都断言 |
| 预选项目与实际路径不一致（显示名 vs `path`） | 建出来的任务关联错项目 | 拖动态只携带 `path`（唯一键），显示名由 `projects` 清单反查，找不到就退回 `path`；探针断言提交体里的 `projectPath` 等于被拖行的 `path` |

回滚：本提案全部落在 client 视图 + 一个可选 prop 上，`git revert` 单个提交即回到「只能点按钮新建」的现状；无数据迁移、无产物变更风险。

## 8. 验证

**自动化（`pnpm check`，新增断言在 `scripts/probe-client.mjs` 的新一节）**

1. 拖动源：项目行有 `draggable`；`onDragStart` 后 `dataTransfer.setData` 被调用，MIME 是
   `application/x-vibe-studio-project`、值是 `project.path`。
2. 拖动态：同一帧里待办块出现 `data-vibe-wb-dropzone`，板内容（`data-vibe-wb-group`）不在渲染树里；
   投放区文案含「拖到这里创建新待办」与被拖项目的显示名。
3. 高亮：`onDragOver`（合法拖动）后投放区 `data-state` 变成 `over`；外来拖动（别的 MIME）**不**进入拖动态、
   不 `preventDefault`。
4. 落点：`onDrop` 后出现 `data-vibe-overlay="task-create"`，`data-vibe-task-field="project"` 的 `value`
   等于被拖行的 `path`，来源说明 `data-vibe-task-project-seeded` 存在。
5. 取消（三条路都要断言）：`onDragEnd` / Esc / 在非待办区松手 → 投放区消失、没有 `task-create` 弹层、
   没有 `POST /tasks/operations/create`。
6. 降级：拖动回调没接线 / 事件对象缺 `dataTransfer` → 不抛错（沿用看板 `TaskColumn` 的防御式写法）。
7. 回归：不带 seed 的「＋ 新建任务」路径断言原样通过（项目字段仍是「不关联项目」、没有来源说明）。
8. 文档与台账：`node scripts/check-docs.mjs`、`node scripts/build-modules.mjs --check` 全绿。

**手动（装入 profile、**需要重启该 profile 的 GUI**）**

1. 工作台 → 按住「全部项目」任一行往右拖：待办块立刻变成投放区，行变淡、显示「拖动中」徽标。
2. 指针进待办区：边框变实线、底色加深；松手 → 弹层打开，「项目」已是该项目，字段下有来源说明，焦点在标题。
3. 填标题 → 创建：待办列表出现这一条，项目名是该项目；关掉弹层后待办恢复常态。
4. 重复拖动，但松手在左栏 / 页头 / 面板外；再重复一次按 Esc；再重复一次再拖回原行——三次都不弹层、不写盘。
5. 从桌面拖一个文件到待办块：不进入投放形态（行为与现在一致）。
6. 面板拖窄到堆叠态（≤900px）重复 1–3。

**验收标准**：上述 6 条手测全部符合；`pnpm check` 全绿；拖动态零网络请求（可看 Network 面板）；
不带 seed 的旧路径行为逐条不变。

## 9. 需要你拍板

- [x] **实现路径 A** 原生 DnD（2026-11-16 用户选定）
- [x] **视觉 A1 替换**（2026-11-16 用户选定）
- [x] **固定进「待办」组**（2026-11-16 用户选定）
- [x] 保留「拖动中」文字徽标（按画稿默认）
- [ ] 画布里的稿子确认：右栏「UI/UX」→「检查更新」→「重新载入」看
      `vibe-studio-workbench--task-drag` 与 `--task-drag-create`；有要改的地方直接写旁注，实现已按稿落
      （唯一偏差：弹层头部的「来自项目卡拖动」徽标与项目字段下的来源说明都在同一条 `data-vibe-task-seeded`
      链上，位置按实现落成「标题右侧 + 字段下方」，与稿一致）

## 10. 实施记录

**实际改动**（2026-11-16，与 §5 一致）

| 文件 | 实际改动 |
|---|---|
| `src/client/capabilities/projects/view/workbench-panel.js` | 新增 `WORKBENCH_PROJECT_DRAG_MIME` / `WorkbenchDropIllustration` / `WorkbenchDropZone`；`WorkbenchProjectRow` 加 `draggable` + `onDragStart` / `onDragEnd` + `data-dragging` + 「拖动中」徽标；`WorkbenchPanel` 加 `dragProject` / `dragOverTodos` 状态、拖动期间挂 `document`(Esc) 与 `window`(dragend) 兜底清理、待办块三个 drag 事件与 `data-vibe-wb-drop`，drag 时板内容换成投放区、块头按钮禁用 |
| `src/client/capabilities/projects/view/theme.js` | 新增拖动态样式块：`.vibe-wb-row--project[data-dragging='true']`、`.vibe-wb-drag-badge`、`.vibe-wb-dropzone`（`min-height: 360px`）与 `[data-vibe-wb-dropzone='over']`、插画 / 主文案 / 说明 / 提示四档；颜色走 `--dsw-*` 令牌与 `color-mix`，不写死主题色 |
| `src/client/app.js` | `openNewTask(seed?)` 收可选 `{ projectPath }` 写入 `taskDetail`；`OVERLAY_TASK_CREATE` 传 `seedProjectPath`，key 带上路径 |
| `src/client/capabilities/tasks/view/task-detail-panel.js` | 新建态草稿初值 = `emptyTaskDraft('backlog')` + 可选 `seedProjectPath`；把它传给 `TaskDetail` |
| `src/client/capabilities/tasks/view/task-detail.js` | 新建态标题旁「来自项目卡拖动」徽标（`data-vibe-task-seeded`）+ 项目字段下来源说明（`data-vibe-task-project-seeded`），`seeded` = 新建态且预选值未被改掉 |
| `src/client/capabilities/tasks/view/theme.js` | `.vibe-task-seeded-note` 来源说明样式 |
| `scripts/probe-client.mjs` | 新增第 33 节 6 组断言（拖动源 / 拖动态 / 高亮与落点 / 取消 / 外来拖动 / 降级与旧路径回归 / 样式块） |
| `docs/modules/units/{projects-client-views,tasks-detail-overlay,tasks-board-detail,client-composition-root}.json` | `whenToUse` / `guard` / `keywords` 同步（`updatedIn` 暂记 0.74.0，合并点按实际版本校正） |
| `docs/changelog/pending-project-drag-todo.md` | 版本分片（合并点分配版本号） |
| `lib/client.js` | 由 `scripts/build-client.mjs` 重建（产物随源码提交） |

**验证结果**：`node scripts/build-client.mjs --check` 一致（803731 字节）；`node --check lib/client.js` 通过；
`node scripts/probe-client.mjs` 全绿（229 项，含新增 6 组）；`node scripts/probe-host.mjs` 全绿（192 项，host 零改动回归）；
`node scripts/build-modules.mjs --check --allow-stale-index` 通过（63 条单元 / 122 个源码文件全覆盖）。

**与提案的偏差**：① 设计稿里的「来自项目卡拖动」徽标落在 `TaskDetail` 的标题行（弹层外壳 `OverlayDialog` 不动），
项目来源说明落在项目字段正下方——两处同一条件（`seeded`），效果与 `--task-drag-create.html` 一致；
② 提案 §5 列的 `tasks-board-detail.json` 没有 `keywords` 字段，只更新 `guard` / `updatedIn`（不新增字段，避免台账结构漂移）；
③ 编辑态（非新建）行为零变化，`seedProjectPath` 只在 `mode: 'create'` 下被读。

**遗留项**：`docs/modules/index.json`、`docs/changes/README.md` 索引行与 README 版本历史由合并点的 `integrate` 生成；
实机验收（拖动 / 取消 / 窄面板堆叠）需要用户重启该 profile 的 GUI 后手动过一遍（见 §8 手动步骤）。
