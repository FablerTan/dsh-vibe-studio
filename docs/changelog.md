# 版本历史（完整记录）

> **历史快照**：按版本倒序**只追加**，不参与「描述现在」的对账（诊断扫描会整份跳过），也不回头改旧条目。
> 想看待现在的说法，去根 [README.md](../README.md)（总览 / 用法）与各专题文档；
> 想看「现在做到哪」去 [roadmap.md](roadmap.md)（活跃窗口）与 [roadmap-archive.md](roadmap-archive.md)（需求存档）。
>
> 根 README 的「版本历史」只留最近十条，更早的都在这份文件里——**历史数字只允许出现在这两处**
> （断言条数 / 台账条数属于当时的快照，别的地方一律复述即红）。

- **v0.67.0**（2026-11-16）：**工作台「正在运行」行：会话名 + 官方状态点 + 时间线进度条（`R-80` / [提案 0076](changes/0076-workbench-session-row.md)，路径 A）**——用户「将原本显示项目目录名称的内容，改成显示会话名称」「在会话名称和项目名称之间加上一个 dsh 官方插件时间线功能一样的进度条（如果会话没有就不显示）」「当前会话最左边始终显示运行中，改成会根据会话状态显示不同颜色的原点，具体参考 dsh 官方的会话前方显示的状态点」。
  ①数据面（host）：会话桥 `listSessions()` 读列表摘要的 `projections.values.title`（session-title 投影）；对 running 会话并行补读 `sessionController.state()`（`pendingInput`）与 `projections()`（`timeline` 投影；该投影声明 `summary:false`，列表摘要拿不到）。任一项缺方法 / 读失败只该会话降级为空值，不影响清单本身（INV-3）。新增纯函数 `model/session-progress.js`，对齐官方 timeline `measureAll` 口径（叶子 `done[0]/done[1]`、分组 `timeShare` 加权、状态优先级 done > active > blocked > paused > pending），只认 activeTreeId 命中的树，无树 / 无叶子返回 null。
  ②界面（client）：行首「运行中」徽标退役，改成官方语义状态点（ongoing 旋转环 / warning 琥珀点；done / error / idle 视觉与映射先预留，列表仍只收 running）；标题优先会话名（无标题退回目录名 / sessionId）；会话名与项目名之间画 6px 分段进度条（done / active / pending / blocked），没有时间线不渲染任何占位。主题块删 `.vibe-wb-badge*` / `.vibe-wb-dot`，新增 `.vibe-wb-state*` / `.vibe-wb-progress*`（`--dsw-*` + fallback，含 reduced-motion）。
  ③探针 / 文档：host 工作台小节补标题 / warning / 0.625 加权进度 / 无时间线为 null / 缺 `state`·`projections` 降级；client 主页小节补会话名替换目录名 / 状态点 / 进度条显隐与 aria 值。提案 0076、决策 D67、roadmap `R-80`、会话桥详解、功能台账、设计稿 `vibe-studio-workbench.html` 同步。**需要重启该 profile 的 GUI**（client 与产物变了）。
- **v0.66.0**（2026-11-16）：**检索交互抽成 kernel 模块，任务详情正文接入 `/` 技能检索（`R-79` / [提案 0075](changes/0075-mention-reuse-task-body.md)，路径 A；D66）**——用户「把 UI/UX 的 / 和 @ 检索和显示下拉菜单抽象成功能模块，然后为任务详情的正文部分添加这个功能……@ 检索 UI 示意图暂时不加」。
  ①kernel：`mention.js`（触发 / 候选 / 记号 / 写回 / 键盘 / 光标）、`mention-anchor.js`（画布浮层坐标）、`mention-field.js`（`useMentionField` 状态机）、`mention-view.js`（`UiMentionMenu`）从 sketches 上移；`kinds` 决定输入框开哪几个触发符，菜单文案可由能力整体覆盖；菜单基础样式进 kernel 基础块。
  ②sketches：VM 改调 `useMentionField`，画布只保留 `uiMentionAnchorOf` / `UiMentionLayer`；标注输入行为与文案不变。
  ③tasks：正文改由 `TaskBodyField` 承载（只开 `skill`），输入 `/` 弹任务所属项目技能、`↑↓` / `Enter` / `Tab` / `Esc` 与写回复用 kernel；下拉绝对定位在输入框下方，不顶动表单。host 新增只读 `GET /tasks/skills?project=`，组合根把 projects 的 `projectSkills` 晚绑定注入 tasks；缺注入 / 读失败回 200 + `skillsError`。
  ④探针：client 新增「触发种类收窄 / 任务技能 Model / 正文 `/` 选候选写回 / 没关联项目空态说明 / 详情弹层用 TaskBodyField」；host 新增「项目技能 200 / 缺 project 400 / 缺注入降级」，路由表 15 条。**需要重启该 profile 的 GUI**（host 与 client 都变了）。
- **v0.65.2**（2026-11-16）：**检索浮层改成默认朝上弹出（`R-78` / [提案 0074](changes/0074-mention-popover.md) 的口径调整）**——用户「把下拉菜单改成往上弹出，往下显示的内容有点少了」。
  ①原因：输入框住在画布下半区，朝下时剩余高度只够两三行候选；往上空间更大，一屏能看全更多技能 / 页面。
  ②改法：`uiMentionPlacementOf` 的翻转优先级反过来——上方够判据高度（96px）就朝上，否则看下方；两侧都放得下时朝上。
  ③顺带修两处口径：朝上改用 `bottom` 钉底边（原来按 `top` 算，菜单内容比高度上限矮时会在光标上方留一条缝）；坐标改回画布**内边距盒**（绝对定位的包含块含 padding、不含 border，之前多减了一次 padding，浮层整体偏右 / 偏下 8px）。
  ④探针 / 文档：坐标断言改成上下两种形态（朝上 `bottom` / 朝下 `top`），补「两侧都够时朝上」「底边钉住光标行」「上方高度取剩余空间」；决策 D65、`sketches.md` §5、提案 0074 同步。**需要重启该 profile 的 GUI**（client 与产物变了）。
- **v0.65.1**（2026-11-16）：**合并复核会话只建一次 + 复核完成自动回写任务状态（D64）**——用户「这个按钮可以被反复点击创建多个会话，所以我需要你把这个按钮修改一下，改成创建一个会话之后会屏蔽再次创建……然后把这个按钮换成打开对应会话」「在复核会话修复合并之后，工作台的待办不会自动更新到正确状态」。
  ①根因：`POST /tasks/operations/review` 每次都新建会话且只往 `sessionIds` 追加，任务没有「已开过复核会话」的事实，冲突态按钮永远渲染「开复核会话」；复核会话也不在派单 tracker 里，会话结束不会触发任何任务回写，任务卡在「待复核 / conflict」，工作台待办自然不更新。
  ②按钮与幂等（client + host）：任务新增 `reviewSessionId`；host 已有 `reviewSessionId` 时直接回既有会话（`session.reused=true`）不再建第二个，会话已建但简报投递失败也登记；client 冲突态按 `reviewSessionId` 二选一——没有时渲染「开复核会话」（创建中禁用、`useTasks` 对同一任务在途请求去重），有值时换成「打开复核会话」并调已注入的 `openSession`。重复点最多打开同一个会话。
  ③自动回写（host）：新增 `applyTaskReviewResolved`（冲突态 → `mergeStatus=merged` + `mergeCommit` / `mergedAt`，仍停在「待复核」则转「已完成」）与 `operations.reviewResolved`（只认 `reviewSessionId` 匹配且仍冲突的任务）；`worktree.mergedIntoSource` 只用只读 `git merge-base --is-ancestor <任务分支> <源检出 HEAD>` 判定，不猜完成、不写源检出。调度器在复核会话 `turn/end`、`session/disposed` 与 30s 对账时调用；会话还在跑或分支未合入都保持冲突态。
  ④工作台：任务转 `done` 后主页 5s 轮询读到新分组，待办从「待复核」移出、计入「已完成」；详情弹层的状态下拉额外跟任务库同步（避免停在「待复核」）。合并成功后的「回收工作树 / 分支」照旧。
  ⑤探针 / 文档：host 第 15.5 节新增「第一次只建一个 / 第二次回既有会话且不再建 / 未合入不猜完成 / 合入后 merged + done 且工作台待办移组」；client 11.5 新增「创建后按钮变打开复核会话 / 不再重复 POST / 点击走 openSession」与 `reviewSessionId` 归一化。README / changelog / roadmap / 决策 D64 / 工作树设计文档 / 功能台账同步。**host 与 client 都变了，需要重启该 profile 的 GUI**。
- **v0.65.0**（2026-11-16）：**标注检索菜单改悬浮层：贴着触发符号弹出，不再把输入框下面的内容顶下去（`R-78` / [提案 0074](changes/0074-mention-popover.md)，路径 A）**——用户「只是渲染优化，现在的 / 和 @ 触发的内容会挤进原内容里，我的想法是悬浮下拉菜单在输入符号的位置」。
  ①问题：v0.64.0 的下拉排在输入框之后的文档流里（当时怕被滚动容器裁边），一弹就把下面的按钮行与标注列表整体顶下去，而且左上角固定、不跟光标。
  ②做法：菜单改挂**画布根**（`.vibe-ui-canvas` 本来就是定位上下文、也不在滚动容器里），绝对定位落在由输入框量出来的坐标上；位置算式独立成纯函数 `model/mention-anchor.js`（宽度按可用宽度收、优先贴光标下方、下方放不下翻到上方、`max-height` 取剩余空间），光标量测在 `view/ui-mention.js`（镜像 div 复刻字体 / 宽度 / 换行，读零宽标记的 offset，再叠加边框内边距、减掉输入框滚动量），失败退回画布左上（INV-3）。
  ③接线：两处输入框不再各自排菜单，`UiMentionLayer` 是画布根上唯一的实例；VM 新增 `mentionAnchor`（随输入写入，关菜单 / 插入 / 换页 / 换元素时清掉）；`.vibe-ui-stage-below` 的 `onScrollCapture` 收起菜单（滚动后锚点就旧了，宁可收起也不飘在别的行旁边）。
  ④样式：浮层绝对定位 + 层级 30 + `--dsw-shadow-lv3`；菜单本体去掉流内外边距，高度上限继承浮层、列表在菜单里滚（原来钉死 176px 的做法退役）。
  ⑤探针 / 文档：client 新增「浮层坐标（贴下行 / 靠右夹取 / 翻上 / 窄画布）」「浮层绝对定位且无流内外边距」「两处编辑器输入带锚点、VM 写入与清理」「浮层空态 / 降级说明 / 无检索态不渲染」；决策 D63 修订 D62 的「下拉进文档流」口径；提案 0074、roadmap R-78、`sketches.md` §5、功能台账同步。**需要重启该 profile 的 GUI**（client 与产物变了）。
- **v0.64.1**（2026-11-16）：**修派单 / 交接会话落「未分组」：建会话时按项目目录加入宿主 Workspace**——用户「当前由待办派发的会话不会显示在对应的项目目录里面，而是显示在未分组里面」。
  ①根因：宿主左栏的分组只认 `workspace.sessionIds`（`ctx.workspaceRegistry` 的记录），而 `sessionController.create({ cwd })` 只建会话、不加入任何 Workspace；派单 / 交接出来的会话要等宿主重启时按 header.cwd bootstrap 才补登记，所以一直停在「未分组」。工作树只改运行时工作目录（`working-directory/change`），header.cwd 仍是项目目录，不是本次根因。
  ②修法（`src/host/kernel/session.js`，INV-1 单点，派单 / 复核会话 / 项目交接共用）：`createAndPrompt` 建会话前按 `cwd` 的 `fs.realpath` 在 Workspace 注册表里找同路径记录，找到就用 `create({ workspaceId })`（宿主建会话时即 attach、cwd = workspace.path）；没有记录时按同一目录 idempotent 建一个（与 DSH 自身 webhook 建会话的做法一致）。
  ③降级：`workspaceRegistry` 是可选服务，取不到 / list 失败 / create 失败都退回原 `create({ cwd })`；派单与交接不因归属能力缺失而失败（INV-3），只是会话暂不分组。
  ④装配：`src/index.js` 新增 `workspaceRegistryOf` 并注入 tasks / projects；两能力的会话桥构造透传（tasks/index.js、projects/index.js、projects/controller/{operations,session-handover}.js）。
  ⑤探针：host 第 15 节新增断言——已有 Workspace 时请求只带 workspaceId 且会话 cwd 仍是项目目录、缺 Workspace 时按目录建记录、补位会话同样入组；另加「缺 Workspace 注册表 → 退回 create({ cwd })」降级用例。**host 改动，需要重载 / 重启该 profile 的 GUI**。
- **v0.64.0**（2026-11-15）：**标注输入里的 `/` 技能检索与 `@` 页面检索（R-77 / 提案 0073 路径 A）**——用户「可以通过 / 触发 skills 检索，通过下拉菜单选取对应项目的 skills」「可以通过 @ 触发页面检索，检索同级的其他页面」。
  ①输入与写回：选中元素卡的提示词与占位旁注的提示词共用一套检索（`model/mention.js` 纯函数）——`/` / `@` 左侧必须是**行首、空白或中文正文**（中文没有词间空格，`用/project-ui` 也要能用；`a/b` / `user@host` / `https://x` 这类路径 / 邮箱 / URL 不弹），打到空格即退出；候选带 `↑↓` / `Enter`（或 `Tab`）/ `Esc`、鼠标点选也行。选中后把「触发符 … 光标」换成**纯文本** `/技能id ` 或 `@页面id `，光标按 `mentionCaret.seq` 还原到记号之后；旁注契约 `ui-html-annotations/v1` 零改动（D62）。
  ②数据面（**不新增路由**，D16 / D20 / D30 口径）：`projects/model/skills.js` 新增 `skillEntriesOf`，`operations.skillsStateOf` 一次读 catalog 并同时给出 `installed` / `leftovers` / `skills`；新增 `operations.projectSkills({ path })`（provider = 模板 + catalog 推导、copy = 项目落点副本；名称 / 说明优先取插件 catalog，只在项目里的 id 回落到落点 `SKILL.md`；未纳管目录给空清单，不猜模板）。组合根把它注入 sketches（与 `readTasks` 同一口径），`GET /sketches/item` 增量返回 `skills` / `skillsError`，描述符 version 3 → 4。页面候选直接用已发的 `GET /sketches` 的 `pages`，排除当前页 = 「同级其他页面」。
  ③界面：`UiMentionMenu`（`role="listbox"` + `aria-selected` + 候选按匹配度排序、上限 8）画在输入框之后的**文档流**里（画布下半区是滚动容器，浮层会被裁边），限高 176px 自滚；样式 `.vibe-ui-mention*` 走 `--dsw-*` 令牌 + fallback，类名全部有规则。
  ④降级：缺技能读面 / 读失败只让 `/` 为空并给 `skillsError`，页面照常可读（INV-3）；未纳管目录不猜模板 → 技能清单为空（INV-10 同口径）。
  ⑤探针：host 第 19 节新增「item 增量返回按模板过滤的技能（含 frontmatter 说明）+ 未纳管为空且不报错」；client 新增 27.18 节（触发判据 / 候选排序与排除当前页与截断 / 写回文本与光标 / 视图 listbox 与键盘 / VM 全链路与「不多发一次请求」）。对着改前源码会红、改后绿。
  ⑥文档：提案 0073 `done`、决策 D62、roadmap `R-77`（窗口里最老的 R-71 移入存档）、`docs/sketches.md` §4 / §5、功能台账与 `lib/client.js` 同步；内容资产 `project-ui` 技能 §4 补一句「`prompt` 里的 `/技能 id` / `@页面 id` 是用户插入的引用」（项目侧的 AI 才知道该去读技能 / 同级页面）。**需要重启该 profile 的 GUI**（client 与产物变了）。
- **v0.63.0**（2026-11-15）：**任务工作树并行编辑 + 手动合并（R-32 / 提案 0032 B 段）**——用户拍板「合并到源检出当前分支」「回收按钮要」「现在的 UI 可以」。
  ①配置：`worktreeMode` 默认关；必须同时检测到宿主 `ctx.worktrees` 与 `ctx.subprocess`，否则配置卡开关灰置、host 保存 / 派单拒绝。`maxRunningSessions` 默认 3 → 8，新增 `maxRunningPerProject` 默认 3。
  ②派单：建会话 → `resolveAgent` → `ctx.worktrees.create` → 投递简报；建树失败不投递、任务不变。任务新增 `worktree` / `mergeStatus` / `mergeCommit` / `mergedAt` / `mergeConflictFiles` / `worktreeRemovedAt`，简报要求任务会话完成前自行提交。
  ③合并：只读预检（`git merge-tree`）+ 目标 SHA 复核 + 单项目锁；用户点击后 `git merge --no-ff` 到源检出当前分支；冲突 `--abort` 并停「待复核 / conflict」；复核会话只在用户点击后创建。
  ④回收：「回收工作树 / 分支」按钮（`git worktree remove` + `git branch -d`），只处理本插件创建、已合并、干净、无运行会话的检出；不自动清理，不碰用户工作树。
  ⑤UI：任务详情工作树区；配置卡派单 / 工作树段；三份设计稿保留，回收按钮出现在合并成功态。
  ⑥探针 / 文档：host 新增工作树派单、合并、冲突、建树失败、回收断言；client 新增工作树详情、预检 / 复核、配置卡四项写入断言；提案 0032 `approved`，决策 D61。**需要重启该 profile 的 GUI**（client 与产物变了）。
- **v0.62.1**（2026-11-15）：**工作台待办行回到一行：待办列 400 → 440，标题 / 项目名 / 快动作按钮并排，面板窄于 900 按容器宽度堆叠**——用户「如图，有一个与我预期不符的渲染，每一个待办都只显示一行，不要第二行……1. 稍微加宽待办的模块长度 2. 待办标题、项目名称、按钮三个模块显示在一行；如果标题内容太长了就只显示前段内容，后面用...表示」。
  ①复现（无头 Chromium + 真样式 + 真类名，面板宽 596 / 640 / 700 / 1000 / 1300）：400px 待办列里行高 77–93px——`.vibe-wb-row`（`flex-wrap: wrap`）把快动作按钮折到第二行、`.vibe-wb-row-main`（同样 wrap）把项目名折到第二行，所以同一个列表里能同时看到「标题+项目名 / 按钮」和「标题 / 项目名+按钮」两种折法（用户截图两种都在）。
  ②修法（`src/client/capabilities/projects/view/theme.js`）：两层都 `flex-wrap: nowrap`；`.vibe-wb-row--todo > .vibe-btn` 加 `flex: 0 0 auto`（按钮不收缩，宽度不够让文字去省略）；`.vibe-wb-row-project` 补 `flex: 0 1 auto` + `min-width: 0` + `overflow: hidden` + 省略号；`.vibe-wb-main` 待办列 `400px` → `440px`。修后同一骨架行高 52–53px，三项同行，长标题出省略号。
  ③顺带修掉同一张面板的旧 bug：断点原来只写 `@media (max-width: 1023px)`，量的是**窗口**而不是插件面板——面板被拖窄时窗口没变，两栏永远不堆叠，左栏被压到 76px（用户截图里左栏被裁就是这个）。改为 `.vibe-page.vibe-wb { container-type: inline-size }` + `@container (max-width: 900px)`：面板 ≤900 时待办吃满一列（约 500px）、正在运行 / 全部项目排在下面；两栏态保持左栏 + 右待办（与画布标注 a-2 一致）。
  ④同源收尾：瞬时提示（`.vibe-toast`，`position: fixed`）挪到页容器外——尺寸容器带 `contain: layout`，会把 fixed 改成相对页卡定位（提示会落到底部而不是视口底部）。设计稿 `vibe-studio-workbench.html` / `vibe-studio-workbench--todos.html` 同步「行不折行 + 项目名省略 + 待办列 440」。
  ⑤复现 / 修后对照截图（headless Chromium + 真样式 + 与 View 同构的 DOM，面板宽 596 / 1000）：[修前 596](changes/mockups/shots/wb-todo-before-596.png) · [修后 596（堆叠）](changes/mockups/shots/wb-todo-after-596.png) · [修后 1000（两栏）](changes/mockups/shots/wb-todo-after-1000.png)。
  ⑥探针：client 新增第 30 节「工作台待办行单行显示」（两层不折行 / 按钮不收缩 / 项目名可收缩省略 / 440 + `@container` 堆叠 / 提示条在尺寸容器外），对改前源码会红、改后绿；第 29 节原来按整串精确匹配页规则，改成规则体内断言（页规则多了一条 `container-type`）。**需要重启该 profile 的 GUI**（client 与 `lib/client.js` 变了）。
- **v0.62.0**（2026-11-15）：**「＋ 新建任务」改成弹层创建：复用任务详情页的新建模式（画布标注 `a-6`）**——用户「修改创建待办的逻辑，点击直接弹出原本任务详情的页面，直接用弹层进行待办创建，而不是当前这样嵌入式的」。
  ①页面稿：`btn-new-task` 改成「打开任务详情弹层（新建模式）」（`data-vs-nav`），新增 `vibe-studio-workbench--task-create.html`（640 宽详情档：标题 / 正文 / 优先级 + 状态 / 标签 / 项目 + 创建任务 / 取消），待办模块示例页同一句提示。
  ②client：`TaskDetailPanel` 多一个 `mode: 'create'`（不读单条、草稿从 `emptyTaskDraft` 起步、空标题先拦），`TaskDetail` 多一个新建态（标题「新建任务」、状态改草稿、隐藏派单 / 会话 / 活动时间线、主按钮「创建任务」+「取消」）——字段与校验仍是同一份（INV-1），写请求仍是同一个 `useTasks().create`（幂等 token / 409 自动重拉不新开口径）。
  ③组合根：新增 `OVERLAY_TASK_CREATE = 'task-create'` 与 `openNewTask`（`OverlayDialog size: 'detail'`），建成功关弹层 + 重拉主页 + 「已加入待办：…」确认；主页 `WorkbenchComposer`（就地输入行）、它的草稿状态与 `.vibe-wb-composer*` 样式一并退役，主页不再持有任务草稿。
  ④探针：新增「11.7 主页「＋ 新建任务」= 弹层新建模式」（字段齐全 / 无派单会话活动 / 取消不写盘 / 空标题只提示 / 标题 + 优先级 + 标签 + 项目一次提交 / 关弹层 + 确认）。**需要重启该 profile 的 GUI**（client 与产物变了）。
- **v0.61.2**（2026-11-15）：**已完成（`done`）的标注不再算「悬空」**——用户「如果标注内容是已完成的状态，说明这个标注可能就是用户直接要求删除导致的悬空，所以要排除掉已完成的标注内容」。
  ①现象：v0.61.1 发出的消息里出现「注意：有 2 条标注的目标元素已不在页面里（a-4 / a-5）：先问用户，不要猜」，而那两条早已 `done`——用户「先标完成、再让 AI 删元素」是常规动作，删完就必然留下一条 `done` 的悬空引用。
  ②根因：`uiDanglingItems`（`src/client/capabilities/sketches/model/ui-html.js`）只按 `data-vs-id` 比对，不看 `status`；结果画布横幅、标注球的警告态、检查器「悬空」徽标、发送给会话的消息四处一起报同一条。
  ③修法（单一实现源）：悬空判定只对 `status === 'open'` 的条目生效，`done` 直接跳过——「目标消失」对已完成的条目没有行动含义。文案与徽标结构零改动。
  ④防线二：`session-message.js` 的 `danglingIds` 先与本次 `open` 条目求交集再渲染（调用方传错也不会让 AI 去追问已完成的事）；消息格式仍只有这一份实现。
  ⑤探针：27.4 加两条（done 目标消失不算悬空 / 同页 open 照判、done 跳过）；27.7 把 done 条目 id 混进 `danglingIds`，断言消息只报 open 的那条、不出现 done 的 id；对改前代码会红、改后绿。
  ⑥文档 / 台账：`docs/sketches.md` §4 悬空规则、`project-ui` 技能 §4 第 2 条、台账 `ui-html-spec` / `ui-session-message` 的 `updatedIn` → 0.61.2。**需要重启该 profile 的 GUI**（client 与 `lib/client.js` 变了）。
- **v0.61.1**（2026-11-15）：**「发送给会话」的提示词不再把「只改这一页的 HTML」写成硬边界**——用户「不要强调只修改 html，有时我会在元素上写『将这个内容实现到正式代码中』这类话」。
  ①起因：R-72 / 提案 0068 定下的消息把「只改这一页的 HTML（ui-html/v1）」写在要求第 1 条，等于把页面的技术约束升级成了任务边界；用户在元素上写「把这个内容实现到正式代码里」时，会话要么照做不了、要么先反问一轮。
  ②消息（`src/client/capabilities/sketches/model/session-message.js`，纯函数、消息格式仍只有这一份实现）：开场加「标注本身就是需求，按标注写的做」；要求 1 从「只改这一页的 HTML」改成「标注优先，默认落点是这一页的 HTML」——ui-html 的三条技术约束（内联样式 / `data-vs-id` 稳定 / 不写 `<script>`）原样保留，只在真改页面时适用；新增要求 2「某条标注若要求把这个内容实现到正式代码 / 真正接上功能，就按标注去改项目的正式代码，页面作为设计真源可同步更新——别把『只改页面』当成硬边界」；要求 3 从「按标注逐条修改 / 优化，保持与页面现有结构与视觉一致」收窄成「其余部分保持与页面现有结构与视觉一致」；收尾要求从「说明对应了哪些标注」改成「说明每条标注落在了哪里（页面 / 正式代码）」。页面绝对位置、只列 `open`、悬空先问用户、不动 `.annotations.json` 四件事不变。
  ③技能同口径（`src/assets/skills/project-ui/SKILL.md`）：description 由「只做前端页面，不写 CSS 框架 / 构建配置 / 后端」改成「默认只做前端页面，不写 CSS 框架 / 构建配置 / 后端；标注明确要求实现到正式代码时按标注接」，§4 第 3 条加一句「标注优先」说明——技能与消息打架时，会话只会按更严格的那条走。
  ④探针：client 27.7 增四条断言（消息不再含「只改这一页的 HTML」/ 开场含「标注本身就是需求」/ 要求含「实现到正式代码」/ 含「别把『只改页面』当成硬边界」）；对改前文本会红、改后绿。
  ⑤文档 / 台账：`docs/sketches.md` §5 动作表与 §6 协作回路、`docs/roadmap.md` 版本行、台账单元 `ui-session-message`（`updatedIn` → 0.61.1，guard / keywords 补「正式代码 / 标注优先」）。**需要重启该 profile 的 GUI**（client 与 `lib/client.js` 变了）。
- **v0.61.0**（2026-11-15）：**画布分块：顶栏 / 预览 / 元素树 / 检查器各一块卡面（画布标注 `a-1` 落地）**——用户原话「这个模块和其他模块的分界线不明显，在边缘加上外框线，使整体能一眼看出界面分了几块，其他几个统计的模块也是同理」。
  ①起因与稿子：右栏画布以前只靠 8px 间距分块，预览是白页、面板是透底，宽栏下元素树 / 检查器 / 选中卡与宿主底色糊成一片。先把 `rightbar-ui--wide.html` 改成「每个模块一张带外框的卡」（`--frame` 令牌 + 8px 内边距 + 8px 缝，预览行 55%→48% 让底行按钮不被裁），用户验收后落到实机。
  ②实机实现（只改 `src/client/capabilities/sketches/view/theme.js` 样式块）：`.vibe-ui-canvas` 上声明三枚角色令牌 `--vibe-ui-card-bg: var(--dsw-alias-bg-layer-1, #232324)` / `--vibe-ui-card-line: var(--dsw-alias-border-l3, #ffffff29)` / `--vibe-ui-card-radius: var(--dsw-radius-md, 12px)`；`.vibe-ui-canvas-head`、`.vibe-ui-stage-preview`、`.vibe-ui-stage-below > .vibe-ui-pane`、`.vibe-ui-stage-below > .vibe-ui-selection-card` 各 0.5px 外框 + 圆角 + 卡面底（预览舱 `overflow: hidden` 已有，圆角连 iframe 一起裁）。三种摆放共用同一份 DOM，所以 side / focus 里的元素树 / 标注 / 组件 / 选中卡也各是一张卡；抽屉本身已有框，卡面不额外渗进它内部（直接子元素选择器）。DOM / 数据面 / 路由 / hooks 零改动。
  ③顺带收口（加卡面后才暴露的两个边界，用无头 Chromium 按真样式拼静态骨架量过宽 / 窄 / side / focus 四种摆放）：宽栏右列内容格改 `grid-template-rows: auto auto minmax(72px, 1fr) auto`（选中卡再高也不把标注压成一条空框），窄栏单列 `@container (max-width: 559px)` 给 pane 保底 96px，`.vibe-ui-stage-below` 基座加 `overflow: hidden auto`（内容超一屏时整列自己滚，不再裁掉选中卡底部）。
  ④探针：client 新增 27.17「模块卡面」四条样式断言（三枚令牌带 fallback / 三组外框规则 + 直接子元素选择器 / 宽窄保底高度 / 下面板自滚），对着改前样式会红、改后绿（已实测）；client 全量 205 项断言通过。
  ⑤文档 / 台账：`sketches.md` §5 增一条「模块卡面」；台账单元 `ui-canvas-views` 的 `updatedIn` → 0.61.0 并补 guard / keywords。**需要重启该 profile 的 GUI**（client 与 `lib/client.js` 变了）。
- **v0.60.1**（2026-11-15）：**修复 v0.60.0 主页列表：页面数超过一屏后卡片被等比压扁、名称下半截被裁**——用户「在页面数量超过12个的时候，主页列表的名称下半部分会被切掉一截」。
  ①根因（无头 Chromium 按真样式复现，量到数字）：`.vibe-ui-card` 是 `.vibe-ui-home-list`（`display: flex; flex-direction: column; overflow: hidden auto`）里的 flex 项，默认 `flex: 0 1 auto` 允许收缩；卡片自身又有 `overflow: hidden`，按 flex 规范「非 visible 溢出时自动最小尺寸为 0」——内容一超一屏，浏览器**不滚列表**，改把每张卡按比例压扁：8 张时卡片 49.75px、`list.scrollHeight == list.clientHeight`（列表根本没有滚动量）；12 张 31.17px、16 张 21.88px、20 张 16.31px，卡片内标题高度全部算成 0（`main.scrollHeight > main.clientHeight`，判为 clipped）。所以现象是「名称被切一截」而不是「能滚但名称断了」。
  ②修法（一行属性 + 注释）：`.vibe-ui-card` 加 `flex: 0 0 auto`，卡片钉住自然高度，溢出交给列表自己的 `overflow-y: auto`；修后同样 20 张：卡片 77px、标题 19px、`list.scrollHeight` 1654px vs `clientHeight` 440px（真正滚动）。DOM 结构 / 数据面 / 路由 / 组件零改动，`.vibe-ui-card` 只被主页卡片使用，不影响别的列表（顺手核过 tasks 看板卡与 projects 清单：前者没有 `overflow: hidden`，后者不是 flex 项，同类压扁不成立）。
  ③探针：client 27.9 新增三条样式表断言（主页列表是 flex 列容器 / 列表自己滚动 / `.vibe-ui-card` 不收缩），并把该节标签补上「卡片不收缩」；断言对修前样式会红、对修后样式绿（已实测两版 CSS）。
  ④另：用无头 Chromium 按 404px 右栏 + 真样式渲染 20 张卡做了修前 / 修后对照（修前只剩每张卡的 meta 行、标题与文件名全被裁），图为一次性验证产物，未入库。**需要重启该 profile 的 GUI**（client 与产物变了）。
- **v0.60.0**（2026-11-15）：**UI/UX 项目主页：项目只跟会话 cwd、全部页面升为落点、主页删除页面（`R-76` / [提案 0072](changes/0072-ui-ux-project-home.md)，路径 A）**——用户「仓库选择取消，直接根据当前会话的地址显示对应的项目仓库的内容就行；然后把全部页面改造成 UI/UX 页面的主页面，在该页面显示当前项目的所有前端设计页面；在主页面添加删除功能」。
  ①落点：`sketches` View 新增 `view/ui-home.js`（项目头：项目名 + `N 个页面 · M 条待处理` + 刷新 / 新建页面；全部页面卡片：标题 / 文件名 / 待处理数 / 时间 / 结构问题徽标 / 删除条），`view/ui-canvas.js` 拆掉清单态与旧 `UiCanvasHead`，页态顶栏改 `UiPageHead`（`← 主页` + 标题 + 刷新 / 检查更新 / 重新载入 / 发送 / 保存）；`data-vibe-ui-view` 由 `list | page` 改成 `home | page`。
  ②项目解析收窄：`useUiCanvasProject` → `useUiCanvasCwd`（只读会话 `cwd` + 路径尾段当项目名），`GET /projects` 读面 / `managed` 未纳管拦截 / `manualProject` 手选 / `useUiCanvasPageMemory` 上次页记忆 / 座位 `fetchProjects` 注入全部退役（`registerUiCanvas(ctx)` 只接 `sidebarRight` / `sidebarRightTabs` / `sessions`）。
  ③删除（INV-5 第二个收窄例外，D58）：host `POST /sketches/operations/pages/delete`（`descriptor.version` 2 → 3），`model.deletePage(projectRoot, id, htmlDigest)` 先 `inspectWritableDir` 挡链接目录、`readPageFile` 挡链接 / 非普通文件、digest 不一致给 409 `SKETCH_STALE`，再 `rm` 页面 + 同名旁注（`ENOENT` 记 `annotations: false`），不递归、不碰其它文件；client `ui-api.deleteUiPage` + `useUiPanel` 的两步状态机（`askDelete` → `confirmingId` → `deletePage`，成功清确认条并重读清单，失败只 toast 且保留确认条），主页 View 因此**零 hooks**（状态全在 ViewModel，探针的假 runtime 也就不用再造 hooks 容器）。
  ④探针：client 27.9 重写为主页断言（项目头 / 卡片进页 / 两步删除 / 删除中禁用 / 空态加载错误态 / 无下拉 / 主页无保存按钮），27.9.1 补「← 主页」返回与标题，27.10 补「主页 → 页态 → 回主页 → 删除走 POST 并刷新清单」，并断言不再读 `/projects`、未纳管目录不再拦截；host 第 1 节路由 24 → 25、第 19 节补删除用例（409 / 缺摘要与非法 id 400 / 删 HTML + 旁注且不动 legacy 文件 / 404 / 符号链接与链接目录拒绝）。
  ⑤文档 / 台账：`docs/sketches.md`（存储写面 / 交互 ASCII / 动作表 / 错误码）、`docs/structure.md`（4 条路由 + ui-home）、`docs/mainline.md` INV-5 例外、`docs/decisions.md` D58、`docs/modules/index.json`（sketches 11 条口径 + `updatedIn` 0.60.0）与本仓 `.vibe-studio/modules.json` 同步。**实机验收**：右栏 UI/UX 直接落主页（6 张卡片）→ 点开一页 → 「← 主页」回来 → 删页两次点击后文件与旁注都消失、清单同步。**需要重启该 profile 的 GUI**。
- **v0.59.0**（2026-11-15）：**工作台面板左下角「设置」浮动按钮退役，入口搬进项目详情动作区（`R-75` / [提案 0071](changes/0071-settings-entry-into-project-detail.md)，路径 A）**——画布标注 `a-5`（`target: btn-settings`）：「去掉这个按钮，并且去掉对应的后端代码」。
  ①先证伪「后端」：那颗按钮是 v0.14.0 的壳层占位（`.vibe-shell` 里滚动层之外的兄弟节点），v0.19.2 起才接上设置弹层；它自己没有任何后端，挂在它后面的三块内容才是（插件事实 / 只读补齐差异 / 本项目 MCP 分配 = R-34 / D39 的 `POST /projects/operations/mcp` + `item.mcp` 读面 + `.vibe-studio/mcp.json` 写能力）。用户 11-14 画的 `--project` 稿底部已画「设置」按钮，说明入口本该跟着项目详情走。
  ②选定路径 A（删按钮、搬入口、host 不动；B「连功能带后端一起删」与 C「只删按钮留死代码」都被否）：`src/client/kernel/ui.js` 删 `PanelSettingsButton`；`src/client/kernel/theme.js` 删 `.vibe-settings-dock` / `.vibe-settings-btn` 与 focus-visible 选择器里的一项；`src/client/app.js` 的 `PanelShell` 只渲染 children、`StudioFrame` 不再透传 `settings` / `onSettings`、`PAGE_WORKSPACE` 注入 `onSettings`、设置弹层的 `onClose` 改成回项目详情；`src/client/capabilities/projects/view/workspace-panel.js` 动作区加「设置」（与「功能图 · N」同排，`data-vibe-open-settings`，缺注入不渲染），`WorkspaceSettingsPanel` 删「没选中项目」的全局空态分支、返回文案改「返回项目详情」。
  ③探针：2.5 节从「断言 dock 按钮形状」翻成「断言它不存在」——`internals.PanelSettingsButton === undefined`，且跑出来的 `lib/client.js` 里 `vibe-settings-dock` / `vibe-settings-btn` / `data-vibe-settings-dock` 都不得出现（留一段就是死代码）；21 节的设置流程全部改走「点项目卡 → 详情动作区设置」，「没打开项目时设置页给提示」那一段换成「没打开项目时主页与外壳都没有设置入口、也不为此多发详情请求」。
  ④台账口径词同步（`ui-components` / `projects-workspace` / `project-mcp-ui` 的 `设置页` → `设置弹层`，`ui-components` 的「设置按钮」关键词退场）。**实机验收**：工作台主页左下角不再有「设置」；点项目卡 → 动作区「功能图 · N」右侧有「设置」→ 打开后 ✕ 与「返回项目详情」都回详情；MCP 勾选保存仍写 `.vibe-studio/mcp.json`。**需要重启该 profile 的 GUI**（client 与产物都变了）。
- **v0.58.1**（2026-11-15）：**修复 v0.58.0 的慢网首帧崩溃：点待办后整块工作台面板变空白**——用户反馈「点击任务整个工作台页面就会变成空白，只有刷新页面才能回来」。
  ①根因（控制台实测）：`TypeError: Cannot read properties of undefined (reading 'join')` at `taskDraftOf` → `slot entry crashed in 'main'`。详情弹层的首帧拿不到完整任务，`openTask` 会把**待办投影给的四字段种子**（`id / revision / statusGroup / title`，**没有 `labels`**）原样塞进 `detail.task`；草稿初始化对它调用 `taskDraftOf`，里面是 `task.labels.join(', ')` → 抛异常。宿主 `SlotErrorBoundary` 捕获后只渲染 `<div data-slot-error="main">`，所以面板一片空白、刷新才恢复。
  ②为什么探针没拦住：假 fetch 在同一 tick 就返回清单，`useTasks` 的 `tasks` 总是先于草稿初始化到位，永远走不到「只有种子」那一帧；实机网络几十到几百毫秒，必现。
  ③修法（双保险）：`tasks/model/task.js` 的 `taskDraftOf` 改防御式取值（`asRecord` + `taskStringListOf(labels)` + `projectPath` 空值判断）；`task-detail-panel.js` 先把种子 `normalizeTask` 再交给 `openTask`（`detail.task` 永远是完整形状），并把草稿同步拆两步——种子先画标题，详情回来（`loading=false`）且用户没动过字段时换成完整任务的值（否则慢网下会看到空的标签 / 优先级）。
  ④探针新增两条回归：`taskDraftOf({ id, title })` 不抛且 `labels=''`；「11.6」里加慢网首帧用例（清单 5ms / 详情 20ms 才回，逐帧 render + runEffects 断言不抛、种子先把详情画出来、详情回来再换值）。
  ⑤另：用真 React 18 + jsdom、以及 Chromium 真渲染 + 真实样式复现并验证了修复（弹层 640 宽、字段齐全、无异常）。**需要重启该 profile 的 GUI**（client 与产物变了）。

- **v0.58.0**（2026-11-15）：**点主页待办 → 弹层里的任务详情：复用看板右侧抽屉，主页第二编辑器退役（`R-74` / [提案 0070](changes/0070-home-todo-detail-overlay.md)，路径 A）**——用户原话「为主页的待办实现添加一个点击动作，点击待办时弹出该待办的详细编辑面板。用弹层实现，复用待办面板的右侧详情面板」。
  ①根因：同一份任务库三处呈现、字段能力差一大截——主页待办行不可点、只有一列分组快动作；「查看」打开的是主页自带的 `WorkbenchTaskDialog`（仅标题 / 正文 / 转就绪 / 保存），而完整详情 `TaskDetail`（173 行，含优先级 / 标签 / 项目 / 活动时间线 / 删除恢复 / 交给 DSH / 会话）只被看板当右侧抽屉用着。
  ②client 新增：`tasks/constants.js` 的 `OVERLAY_TASK = 'task-detail'`；弹层宿主 `tasks/view/task-detail-panel.js`——用看板同一个 `useTasks`（写动作 / 409 自动重拉 / 派单会话不新增第三份口径）+ 挂载即 `openTask` 读单条（正文 / 标签 / 活动时间线不在待办投影里）+ `taskDraftOf` 初始化草稿（只在首次拿到该任务时同步，轮询不覆盖输入），渲染现成的 `TaskDetail`。
  ③组合根：`openTaskDetail(todo)` + `OVERLAY_TASK` 分派（`OverlayDialog size: 'detail'`，`min(640px, 100%) × min(86vh, 100%)`）；关闭时重拉主页；看板与单条详情两个任务弹层打开时主页 5s 轮询都让路（`taskOverlayRef`）。`TaskDetail` 只多一个可选 `role`——弹层卡片本身已是 dialog，里层退成 `form` 地标，不嵌套两层对话框。
  ④主页：待办行标题区改成按钮（`data-vibe-wb-open-task`），快动作按钮是兄弟节点（点快动作不会顺带开弹层）；「待复核」组的「查看」按钮、`WorkbenchTaskDialog`、`editor` 状态与 `saveEditor` / `moveEditorReady` 一起退役（约 −90 行）；`onReadTodo` / `onSaveTodo` 不再进主页（项目详情弹层仍在用）。
  ⑤样式：`.vibe-overlay-card--detail` 新尺寸档；弹层内把抽屉复位成等宽内容（去掉 absolute / 左边框 / 阴影 / 底色）；待办行按钮补 hover / active / focus-visible 与 `prefers-reduced-motion` 分支。
  ⑥探针：主页用例改成「点行 → `kind=task-detail` + `size=detail` + 复用 `data-vibe-task-drawer`」；新增「11.6 主页待办 → 任务详情弹层」一节（快动作不开弹层 / 保存只提交变化字段且不关弹层 / 状态下拉 move / 交给 DSH + 打开会话 / 删除切「已删除」再恢复 / 弹层期间主页轮询让路、关掉即恢复）。**数据面零改动**（仍走既有 `/tasks/*` 与 `revision` 乐观并发），host 探针不变。
  ⑦文档：结构树补 `task-detail-panel`、决策 **D56**（主页待办详情复用看板抽屉组件、主页不再自带第二编辑器）、台账新增 `tasks-detail-overlay` 单元。**需要重启该 profile 的 GUI**（client 与产物变了）。

- **v0.57.3**（2026-11-15）：**工作台补回 `.vibe-root`：行标题不再继承宿主字号（画布标注 `a-4` 收口）**——v0.57.2 上线后用户截图标出「待办行标题」「全部项目行标题」仍然过大。
  ①根因：kernel 主题里的 13px 正文档、`clamp()` 内边距、滚动层都长在 `.vibe-root` 上，六个页里**只有工作台漏了这层**（页根直接是 `.vibe-page vibe-wb`）。不写 `font-size`、靠继承的文字（两个行标题）于是继承了宿主的字号；用无头 Chromium 按真样式复现：外层 18px 时行标题 18px、路径 11px，与用户截图一致。
  ②修法：页根改成 `.vibe-root` > `.vibe-page.vibe-wb`（与创建 / 纳管 / 项目工作台 / 设置 / 功能图 / 任务看板同构），并给 `.vibe-wb-row` 钉住 `font-size: 13px / line-height: 20px`——外层字号再变也放不大行标题。实测补后：行标题 13px、路径 11px、页宽 1280、正文档 13px。
  ③探针：主页渲染断言页根带 `.vibe-root` 且内层仍是 `.vibe-page.vibe-wb`；「字号基线」一节加 `.vibe-wb-row` 的 13/20 断言。旁注文件不碰。**需要重启该 profile 的 GUI**（client 与产物变了）。

- **v0.57.2**（2026-11-15）：**工作台按设计稿归位字号基线（画布标注 `a-4` / `R-70` 页面收口）**——用户在 UI/UX 画布上问「这个实际页面的字体大小和预览是不是不匹配，我希望实际页面字体和当前示意一致」。核对后确认：稿子与实机正文都是 13px，真正的偏差只有四处（小节标题、meta 行、空态提示、页宽），方向定为**实机 → 稿子**（稿子是设计真源，不反过来把稿子改小）。
  ①字号归四档：`.vibe-section-title` 14→15（title 档）、`.vibe-meta` 12→11 / 行高 18→16、`.vibe-field-hint` 12→11 / 行高 18→16（空态与字段提示，含 `role=alert` 的错误文案）；`.vibe-title` 20、正文档 13、`.vibe-wb-*` 的 11 本来就对得上，不动。
  ②页宽：稿子设计宽 1280，实机 `.vibe-page` 是 960。新增 `.vibe-page.vibe-wb { max-width: 1280px }`（工作台根节点本来就带 `vibe-wb` 类）**只放宽这一页**，设置 / 任务 / 创建三个页面零变化——全局放宽会把卡片拉得很空。
  ③稿子侧零改动：`vibe-studio-workbench.html` 只在样式注释与根节点 `data-vs-hint` 里写明「11 / 13 / 15 / 20 + 页宽 1280 是设计目标、偏差只在实机侧修」，字号一格没改；`.annotations.json` 不碰（状态由用户在画布维护）。
  ④探针：新增「字号基线」一节（meta 11/16、小节标题 15、提示 11/16、工作台页宽 1280、正文档 13 仍在），把 12 / 14 写回来即红；`app-probe` 的探针契约面多暴露 `PROJECTS_STYLES`。**需要重启该 profile 的 GUI**（client 与产物变了）。

- **v0.57.1**（2026-11-15）：**聚焦态按画布标注收口（`R-73` 微调 / [提案 0069](changes/0069-canvas-focus-mode.md) §10.5）**——两条画布标注：「这个会挡住渲染的画面」「尽量让他居中 / 聚集的尺寸是根据什么决定的 / 聚焦之后背景是白色的……夜间黑、白天白」。
  ①聚焦条**进流**：`.vibe-ui-focus-bar` 从绝对定位浮层改成预览舱第一行（聚焦舱竖排 `flex-direction: column`、舞台让位），条子窄栏折行时占高实测（`UI_FOCUS.barGap`），`uiFocusStageOf` 的 `paneHeight` 扣掉它。
  ②居中 + 尺寸可解释：舞台 `margin: auto` 上下左右居中；条上多一枚比例读数（`data-vibe-ui-focus-scale`：`86%`、撞上限 `200%`），`min(舱宽÷窗口宽, 舱高÷窗口高)` 与 20%–200% 夹取写在 `title`（`UI_TEXT.focus.scaleTitle`），读数与换算同源。
  ③窗户外底色 `#fff` → `--dsw-alias-bg-base`（夜间 `rgb(21,21,23)` / 白天白），窗口补半像素描边；非聚焦态底色不动。
  ④探针 §27.16 同步（常量 / 读数 / 样式断言从 absolute 翻成 in-flow + 居中 + 主题色）；另用无头 Chromium 按真样式两档实测：条与窗口零重叠、居中误差 ≤1px、两套底色正确。**需要重启该 profile 的 GUI**。

- **v0.57.0**（2026-11-15）：**画布聚焦：选中父元素后预览只渲染它（`R-73` / [提案 0069](changes/0069-canvas-focus-mode.md)，路径 A 镜头裁切）**——右栏窄 + 整页缩之后，页面里的一块卡片 / 表单 / 工具条只剩几十像素高，看不清也没法评审。
  ①做法：iframe 不重载、DOM 不改写——按页面**固有宽**渲染整页，舞台变成「元素外框 + 12px 留白」的裁剪窗口，iframe 在窗口里平移到目标位置再整体缩放；换算 `uiFocusStageOf`（放大上限 2× / 下限 0.2× / 「1:1」恒 1），量测在可见帧里做（载入 / 装饰变化 / iframe 尺寸变化都重测，`ResizeObserver` 盯 iframe）。
  ②入口与出口：选中卡「聚焦 / 退出聚焦」+ **双击元素树行**；聚焦条常驻「`← 整页` · `#id <tag>` · 尺寸 · 铺满 / 1:1」；`Esc` = 先收抽屉再退聚焦；档位控件在聚焦期间让位（退出后回原档）。
  ③自动退出：选中范围外的元素 / 切页 / 重新载入 → 静默（用户自己发起的），页面里元素消失 → 退出 + toast；范围由 `uiSubtreeIdsOf`（`model/ui-html.js`，优先 `contains`、无 DOM 退化成 `parentVsId` 链）。
  ④已知取舍：页面里的 `position: fixed` / sticky 层会随页面一起进裁剪区；树仍显示全量，范围外的行淡化。
  ⑤探针：新增「画布聚焦」一节；host 零改动，`useUiPanel` 多暴露 `notify`。**需要重启该 profile 的 GUI**。

- **v0.56.0**（2026-11-14）：**UI/UX 标注一键发送到当前会话（`R-72` / [提案 0068](changes/0068-annotation-send-to-session.md)，路径 A）**——画布与会话同屏，标注却还要人肉复制、切到输入框、补页面路径。
  ①消息：新纯函数 `uiSessionMessageOf`（`model/session-message.js`）生成「页面绝对路径 + 只含 open 的提示词 / 占位摘要 + 悬空提示 + 要求」；无 open 条目给「先看页面再说明打算改什么」的短说明；占位索引 9999 按「末尾」读。
  ②按钮：页态顶栏「发送给会话（N）」；有未保存草稿时变「保存并发送」（先走既有保存协议与两个 digest，避免 AI 改完页面后草稿保存撞 `SKETCH_STALE`）；无标注 / 发送中禁用；样式复用 `--dsw-alias-state-business-primary`。
  ③投递：`UiCanvasSeat` 注入 `uiCanvasSendToSession`，走宿主 client 的 `sessions.scope(id).get('conversation').send(text)`（与 composer 同一条路、queue）；缺 `sessions` / scope / `conversation` 都收敛成 rejected promise，由 ViewModel 弹 toast，画布其余功能不受影响。
  ④清理：删除无人调用的 `uiAnnotationsTextOf`；host 路由 / 数据面 / 旁注格式零变化，不新增依赖。
  ⑤探针：消息内容（路径 / open / 占位 / 悬空 / 空清单）/ 按钮文案与禁用态 / 座位投递与两级降级 / 「已有标注 + 新占位草稿 → 保存 → 投递」完整链路。
  ⑥文档 / 台账：提案 0068、roadmap `R-72`、**D55**、`sketches.md` §5 / §6、台账新增 `ui-session-message` 并更新三处 exports。**需要重启该 profile 的 GUI**。

- **v0.55.0**（2026-11-14）：**任务管理以弹层回归：原五列看板复活（`R-71` / [提案 0067](changes/0067-task-board-dialog.md)，路径 A）**——用户「原本的任务管理以弹层的形式加回来」；选路拍板：路径 A（原样复活 + 居中弹层）/ 待办块头入口 / 列宽 216 / 弹层 1280×86vh / 保留右侧抽屉 / 关闭重置看板状态。
  ①client：从 `7046689^` 取回 8 个视图文件（看板 255 · 卡片 66 · 列 66 · 列内新建 38 · 筛选 83 · 详情抽屉 173 · `use-tasks` 312 · 看板样式块 417，约 1410 行）；`OverlayDialog` 的布尔 `wide` 改成尺寸档 `size`（缺省 / `narrow` / `page` / 新 `board`）；看板列宽 176 → 216px；`.vibe-overlay-card--board` 定宽定高 + 纵向 flex，弹层里 `/` 页面级内边距与 960 居中上限被压平，抽屉贴卡片圆角；不注册页面、不占左栏座位（D38 / D54）。
  ②入口与轮询：工作台待办块头「任务管理」按钮（经 `projects/pages.js` 显式传 `onOpenTasks`）；看板弹层打开时主页 5s 轮询暂停（`isHidden` 走 ref 读最新值，关闭自动恢复）。
  ③探针：client 新增「任务管理弹层」一节 13 项（入口 → `kind=tasks` + `size=board` → 5 列 / 遮罩关闭；看板直挂：派单条暂停 dispatch / 筛选与「显示已取消」/ 整卡拖拽 move / 列内新建 create / 抽屉与活动时间线 / 交给 DSH + 打开会话 / 409 自动重拉；Model 纯函数 / 样式块）。
  ④文档 / 台账：提案 0067、roadmap `R-71`、**D54**（修订 D53 的「看板下线」句）、`structure.md` §2、台账 8 条单元。host 零改动：数据面 / 路由 / 信封 / `revision` 并发口径不变。**需要重启该 profile 的 GUI**。
- **v0.54.0**（2026-11-14）：**工作台合成单页：跨项目待办 + 正在运行的会话（`R-70` / [提案 0066](changes/0066-workbench-aggregate-home.md)，路径 A）**——用户标注「工作台不再区分项目……原本的子页面去掉，全部显示在这个主页」，四问拍板：路径 A / 看板交互只留分组列表 / 会话行显示目录名 + 相对时间 / 设置与功能图不做新稿。
  ①host：新增 `GET /projects/workbench` 读面（清单 + 跨项目待办聚合 + 运行中会话）；口径只在 `projects/model/workbench.js`（cwd 等于项目根或以「根 + 分隔符」开头才算归属；只收 `running`；按最近活动倒序；待办每组上限 30 / 会话 50，超出给 `hidden` 计数）；`kernel/session.js` 的 `listSessions()` 补 `updatedAt`；缺会话服务 / 任务读面 → 空清单 + `todosError` / `sessionsError`（不 crash）。
  ②client：`WorkbenchPanel` 两栏（右待办 / 左运行中 + 全部项目）；待办分组 + 进行中 / 已完成折叠 + 行内动作（转就绪 / 查看 / 派单）+ 就地新建 + 任务弹层；会话行整行可点跳会话；页面表收缩为只注册 `home`，创建 / 纳管 / 项目详情 / 功能图 / 设置改由组合根弹层承载（`OverlayDialog`，点遮罩或 Esc 关闭）；移除任务面板座位与看板视图 / hook（拖拽 / 列筛选 / 抽屉随之下线，任务数据面与自动派单不变）。
  ③探针：host 新增「工作台主页读面」一节（清单 / 待办聚合 / 会话归属与排序 / 缺服务降级）；client 重写主页与弹层流程断言、退役看板用例。
  ④文档 / 台账同步（提案 0066 → done、roadmap `R-70` → ✅、`docs/modules` 重划单元、README 顶部横幅与版本历史）。**需要重启该 profile 的 GUI**（host + client 都变了）。
- **v0.53.0**（2026-11-14）：**画布状态提示搬进面板，预览不再被提示推着弹（`R-69` / [提案 0065](changes/0065-canvas-notices-in-panel.md)）**——用户实机反馈「这个也会导致元素上下弹动」：状态横幅在 `stage` 之前的文档流里，出现就把预览舱压低，竖状摆放按舱高算的整页比例随之重算（不只是下移，是整页重缩放）。
  ①`UiCanvasNotices`：旁注错误 / 页面结构问题 / 悬空 / 页面问题移入 `.vibe-ui-stage-below`（宽栏右列顶部、窄栏下半、`focus` 抽屉），限高内部滚动；`focus` 抽屉收起时「标注」球带警告色 + 「!」角标（`data-warn`，原因也进 `aria-label`）、标注分段带警告色。待应用版本 / 差异仍留在顶部——那是用户点「检查更新 / 看差异」主动拉起的评审面。
  ②加载中保留上一版：新增纯函数 `uiPageHtmlOf`（只看有没有 `page`，不看 `status`），`item.page` 在加载窗继续渲染与判定；页面为 `null`（读失败）不判悬空 / 页面问题。预览不再白闪，刷新不再瞬间「全部标注悬空 + 页面文件是空的」（修这条时用探针做了回退验证：把 `html` 改回只看 `ready` 立刻红）。
  ③探针 +1 节（四条状态 / 提示在面板内且只出现一次 / 球与分段警告态 / 加载中不误报 / 样式同源）；`vibe-ui-notices` 进了「视图类名必须有样式规则」的覆盖面。
  ④台账同步（`ui-html-spec` / `ui-panel-session` / `ui-canvas-views`）；**实机验证**：造一条悬空标注，提示出现在面板里而预览一像素不动；点「重新载入」不白闪、不弹横幅。**需要重启该 profile 的 GUI**（client 产物变了）。
- **v0.52.0**（2026-11-14）：**`project-ui` 补上评审程序与事故坑库（`R-68` / [提案 0063](changes/0063-ui-review-and-pitfalls.md)）**——视觉基线只管「静态一帧」，而画布**不执行脚本**：通知插入导致按钮弹跳、选中态加粗挤动邻居这类**行为与时序**问题，画布结构上看不见，只能靠反馈。
  ①`references/review.md`：三步评审——**行为与状态**（0 / 1 / 100 / 10000 条数据、慢网与失败、重复提交、文案长 3 倍；判据「任何瞬时信息都不得改变既有元素的几何位置」）→ **静态视觉**（对照 `design.md` 十条硬指标，不复制清单）→ **可及与降级**（键盘 / 减少动效 / 200% 缩放）；附分级报告格式与反模式。
  ②`references/pitfalls.md`：**只收真的复发过的坑**，每条带 `症状 / 触发 / 根因 / 修法 / 自检 / 出处 / 状态`。首批两条：**P-1 瞬时提示不得进文档流**（用户 2026-11-14 反馈：提示插进交互容器导致按钮上下弹跳 → 浮层 + `role="status"` + 固定入射位）、**P-2 选中态不要用几何变化**（`font-weight` / `padding` / `scale` 改布局 → 用背景色 / 内阴影）。
  ③防膨胀：同一坑**第 2 次**反馈即晋升为 `design.md` 硬指标（条目转 `promoted`），未晋升条目约 20 条先合并再收；录入前先查重，由插件侧录入、项目内 AI 只提议。
  ④主文件 86 → 89 行仍守 `P2`；host 探针新增断言（两份 references 随包分发并被指路 / 坑条目 schema 齐全 / 晋升规则在位）。无运行代码改动，**实机需重启该 profile 的 GUI**。
- **v0.51.0**（2026-11-14）：**`project-ui` 有了视觉基线：参考 Apple HIG 提炼成八原则 / 角色表 / 硬指标（`R-66` / [提案 0062](changes/0062-project-ui-design-baseline.md)）**——技能以前只管页面结构，一个字没讲「长什么样」：同一项目几页各写一套字阶，页面与实现之间还得人肉翻译令牌。
  ①新增 `references/design.md`：八条原则（一页一个主操作 / 即时反馈 / 直接操纵 / 渐进披露 / 可原谅 / 一致 / 可及 / 内容优先）+ **不含色值的角色表**（`--surface-*` / `--border-*` / `--label-*` / `--accent` / `--focus-ring`，固定档 space 4/8/12/16/24/32、字号 11/13/15/20、行高 16/20/22/28）+ 十条可肉眼判定的硬指标（对比度 4.5:1 · 点击区桌面 32 / 触屏 44 · 五态 · 焦点环 · 动效 ≤ 200ms + `prefers-reduced-motion` · 状态不靠颜色单打 · 窄屏不横滚）+ 整页骨架 + 反模式。
  ②交接面：项目页自选值、插件自身界面映射 `--dsw-*`，**重画时只动值不动角色**——这是 `R-67`（用技能反过来重画插件界面）能变成可重复动作的前提。
  ③主文件 119 → **86 行**（旧骨架与自检下沉，`P2` ≤ 100 行复原）；`format.md` 与主文件双向指路（结构看 format，样子看 design）。
  ④host 探针新增断言（主文件 ≤ 100 行 / `design.md` 随包分发并被两处指路 / 角色表无色值 / 硬指标存在）；无运行代码改动，**实机需重启该 profile 的 GUI**（新会话才读到新版技能）。

- **v0.50.0**（2026-11-14）：**计划模式补上三阶段：需求对齐 → 成文（`R-65` / [提案 0061](changes/0061-plan-mode-phases.md)）**——用户点出「计划模式只有姿态没有流程」：需求对齐顺序随会话漂移，影响面常到实施才暴露。
  ①规模判定：UI 变化 / 新路由或 schema / 删改 ≥ 2 个模块 → 全流程；否则「一句话方案 + 直接写提案」，并写一句为什么算小改。
  ②阶段 2（产物**直接写进提案 `draft`**）：2.1 方案（≥ 2 路线 + 推荐，等用户选路）→ 2.2 前端（调 `project-ui` 画 / 改页面，用户在画布写旁注）→ 2.3 后端（函数 / 路由 / 数据形状 + 路线）→ 2.4 影响面（受影响 / 冗余 + 处置：删除 / 保留标注 / 迁移，绑定执行者与时机）。每个小阶段「产物已落盘 + 用户明确确认」才前进。
  ③阶段 3 成文：按项目自带 `docs/changes/template.md` 定稿；技能只给「每节必须回答什么 / 可留空规则 / 扩展位写法 / 无模板兜底骨架」，不再造第三份模板（INV-1 / R-K）。
  ④落地：主文件 126 → **100 行**（`P2` 的历史例外收回），细则拆进 `references/alignment.md` 与 `references/change-brief.md`，由插件直发、按需加载。
  ⑤host 探针新增断言（主文件 ≤ 100 行 / 指路两个 references / 文件随包分发）；无运行代码改动，**实机需重启该 profile 的 GUI**（新会话才读到新版技能）。

- **v0.49.0**（2026-11-14）：**技能改由插件直接发放（`R-64` / [提案 0060](changes/0060-skills-via-provider.md)）**——技能还要继续改，复制进项目的副本却永不更新（零覆盖 + 冲突逐项授权），存量项目一直停在旧版本。
  ①机制：新增 `src/host/kernel/skills-provider.js`，在 `apply()` 里 `ctx.inject(['skills'])` 注册 provider；`list({cwd})` 从 cwd 向上找 `vibe-studio.json`，按 manifest 的模板映射 `catalog.json` 决定发放哪些技能，正文由 `get()` 每次重读；`resourceBase` 指向插件包内技能目录（`references/` 与 `scripts/` 照旧可用）。
  ②优先级：候选 rank 150，低于宿主文件系统 provider 的 project-agents 根（200）——项目里残留的旧副本不会把旧内容顶回来；`invalidate()` 由 `node:fs.watch` 去抖触发，改技能文本不必重启。
  ③落盘：`dsh-plugin` 模板的 `template.json` 增加 `skills.mode = "provider"`，计划只写 manifest 声明、不再写 `.agents/skills/` 副本；Obsidian 模板仍是「真实目录 + `.dsh/skills` 链接」（`mode` 默认 `copy`）。
  ④读面：`skillsState` 增量 `mode` / `leftovers`——provider 模式下 `installed` = 会被发放的技能，项目里的旧副本只作「不会再更新、可删除」提示。
  ⑤退役：本仓 `.agents/skills/` 删除，`check-docs` 的「技能副本逐字节一致」闸门一并下线；技能唯一的家是 `src/assets/skills/`。
  ⑥零新依赖（frontmatter 自解析）；缺 `skills` 服务 / 资产缺失 / 解析失败只 warn 不抛（INV-3）；host 探针新增「技能直发」一节（cwd 门控 / rank / 正文重读 / 缺服务降级）。**实机需重启该 profile 的 GUI**。

- **v0.48.0**（2026-11-14）：**画布的瞬时提示改成浮层 toast（`R-63` / [提案 0059](changes/0059-canvas-toast.md)）**——用户实机反馈「提示一出现预览 / 按钮全往下跳，操作时各个按钮位置一直在变」。
  ①根因：`.vibe-ui-canvas` 是列向 flex，瞬时消息横幅（`.vibe-ui-banners`）与「有未保存的标注」行都是**流内元素**——增删一次就改一次 stage 高度；v0.47.0 起竖状还按整页缩，高度一变缩放比也变，比 v0.46.0 更跳。
  ②做法：瞬时消息改成画布内**浮层 toast**——`.vibe-ui-toast-layer` 绝对定位（`inset: 0`、`z-index: 9`）、不占文档流、默认点穿，只有 ✕ 接收点击；
  挂在预览舱里（定位上下文 = `.vibe-ui-stage-preview`）顶部居中，**不盖顶栏按钮**也不撑高；成功停留 4s / 失败 8s，然后 1s 淡出；`message.seq` 变一次就重挂计时器（同一条文案连点两次也会重新显示）；
  停留时长只在 `sketches/constants.js` 的 `UI_TOAST` 一份，View 写进 `--vibe-ui-toast-hold` 供 CSS 的淡出延迟读。
  ③视觉对齐宿主自己的 toast：`--dsw-alias-toast-bg / toast-label / toast-action`、`--dsw-shadow-lv3`、`--dsw-radius-lg`；**不引第三方库、不 import 宿主组件包**（INV-4）。
  ④「未保存」不再占一行：改挂「保存」按钮（`data-vibe-ui-dirty` + 黄点 + `title`），写提示词时布局零位移；`.vibe-ui-canvas-dirty` 类名与样式一并下线。
  ⑤**保留**：待应用版本 / 差异 / 旁注错误 / 页面结构问题 / 悬空 / 页面问题这批**状态类**横幅仍是流内横幅（描述当前状态、需要一直可读且带操作）。
  ⑥host 零改动、无新源文件、无新依赖；client 探针新增 §27.14（浮层不占流 / `role=status` / ✕ 关闭 / 计时与重启 / 未保存黄点 / 样式同源）。
  **实机需重启该 profile 的 GUI**（client 产物变化）。

- **v0.47.0**（2026-11-14）：**画布摆放跟随页面自身比例（`R-62` / [提案 0058](changes/0058-canvas-adaptive-layout.md)）**——v0.46.0 的浮窗只是把窗口放大，「上预览 + 下两列」对竖状页面依旧只露一角，改为按页面自身比例自动选摆放。
  ①判据：用隐藏的测量用 iframe 把页面按 1280px 宽渲染，量**正文内容固有外框**（`body` 子元素外框 ∪ + `body` padding；排除 `script` / `style` / `link` / `meta`）
  → 比例 = 高/宽；`比例 ≥ 1.25 且固有宽 ≤ 720` 判为**竖状**，否则横状；量不到（文档不可读 / `body` 无子元素）→ 静默退回 C 态（INV-3）。
  ②竖状 + 右栏内宽 ≥ 660 → **A 态**：预览占左、按固有宽整页缩进；右侧列常驻「元素树 / 标注 / 组件库（压一行 chip）/ 选中元素卡」，不分段、不用点标签切。
  ③竖状 + 右栏窄（< 660）→ **B 态**：整栏只放预览（一屏看全、无纵向滚动）；元素树 / 标注 / 组件收成右下三个悬浮球（标注球带条数角标），
  点球或点页面元素从底部拉起抽屉（高 66%、上限 560，把手 + ✕ + Esc 收起；点空白不弹）。
  ④横状 → **C 态**：与 v0.46.0 完全一致；预览档位控件（自适应 / 1280 / 1440 / 整页）**只在横状出现**。
  ⑤**去掉** v0.46.0 的「浮窗 / 回右栏」按钮，连同座位里 `sidebarRight.float/dock` 的接线一并删除；宿主自己的「把 tab 拖出右栏变浮窗」不受影响。
  ⑥实现：判据是纯函数 `uiAspectOf` / `uiCanvasLayoutOf`（阈值常量只在 `sketches/constants.js` 一份），摆放只改根节点 `data-vibe-ui-layout`（`side` / `focus` / `stack`）+ CSS，
  **同一份 DOM 三种摆放**；host 零改动、不改数据面、无新源文件、无新依赖；保存语义不变（仍只写 `.annotations.json`，`.html` 永不写；D46 / INV-5 不变）。
  **实机需重启该 profile 的 GUI**（client 产物变化）。

- **v0.46.0**（2026-11-14）：**画布预览的整页缩放 + 一键浮窗（`R-61` / [提案 0057](changes/0057-canvas-full-preview.md)）**——用户实机反馈「看完整渲染态不顺手」。
  ①预览比例：`UiPreview` 按档位宽度（自适应 / 1280 / 1440）布局 iframe，再 `transform: scale()` 等比缩进预览舱——页面因此按桌面断点渲染（窄栏也能看到桌面版心）；
  比例为 1 时不加 transform，避免文字栅格化发虚。②「整页」档：量 `contentDocument.documentElement.scrollHeight`（`ResizeObserver` 跟内容变化）把整页高度缩进预览框，一眼看全不滚动。
  ③一键浮窗：座位把宿主 `ISidebarRight.float(tabId, rect)` / `dock(paneId)` 包成回调注入画布（视图不认识 ctx），顶栏按 `useTabInfo().panel.isFloating` 切「浮窗 / 回右栏」；宿主缺方法就不画按钮（INV-3）。
  ④换算集中在纯函数 `uiPreviewLayoutOf`（探针直测：自适应不缩放 / 1280 档比例 / 整页按页高再缩 / 未量到尺寸退回 100%）；缩放与浮窗都不写任何文件，数据面零改动。
  **实机需重启该 profile 的 GUI**（client 产物变化）。

- **v0.45.1**（2026-11-13）：**修右栏 UI/UX 画布的预览不撑满（用户实机反馈「中间一段空白，渲染栏没有拉伸下来」）**——两处 client 侧根因：
  ①`view/ui-canvas.js` 同一文件里留了**两份** `UiCanvas*`（旧三栏面板版 + 新画布版），classic script 同作用域里后一份静默覆盖前一份，运行时生效的是旧版；
  ②旧版用了 `vibe-ui-stage-panes` / `vibe-ui-stage-side` 两个样式表里没有的类名，且预览舱不是 flex 容器 → 里面的 `.vibe-ui-preview` 高度塌回内容、iframe 退回 300×150 默认尺寸，预览舱剩一大片空白。
  修法：合成一份 DOM（预览舱 + 分段 / `pane[tree|annotations|palette]` / 选中卡），宽窄两态只由 `theme.js` 的容器查询改 grid 区摆放；预览舱与预览框改 flex、iframe 靠 cross-axis stretch 撑满；顺带补 `.vibe-ui-seat-action-label` 样式、删掉无使用者的 `.vibe-ui-inspector`。
  闸门补两类断言（这两类问题 `node --check` 与原有探针都看不见）：`scripts/build-client.mjs` 顶层声明判重（同一 factory 作用域重名 = 静默覆盖）、client 探针 §27.11 布局自洽 + 视图里的 `vibe-ui-*` 类名必须在样式块里有规则。
  host / 数据面 / 座位注册零改动；**实机需重启该 profile 的 GUI**（client 产物变化）。

- **v0.45.0**（2026-11-13）：**UI/UX 搬进宿主右栏 tab：与会话同屏的伴随画布（`R-60` / [提案 0056](changes/0056-rightbar-ui-canvas.md)）**——第三对左栏座位退役，host 零改动。
  ①座位：两阶段注册（`sidebarRightTabs.register({ id: dsh-vibe-studio-ui, kind: vibe-ui, keepMounted })` + `sidebar.right.pane.tab` 以类型 id 为 key 的 body），会话头部动作条加一键入口；缺 `sidebarRight` / `sidebarRightTabs` / `sessions` 任一服务就整套不注册（不半注册、不抛）。
  ②绑定：项目默认跟随当前会话 `cwd`（会话没有 cwd → 空态；目录未纳管 → 另一种空态），顶栏可手选被纳管项目；每个项目记住上次打开的页面。
  ③布局：容器查询按**画布自身宽度**切换——`< 560px` 单列（预览 → 分段「元素 / 标注 / 组件」→ 选中元素卡），`>= 560px` 上预览通栏 + 下两列（左元素树｜右选中元素卡 + 分段内容）；**不看 `fullscreen`**（宿主那个标志只看视口 <768）。
  ④数据面零改动：仍是三条 host 路由 + `ui-html/v1` / 旁注 + 两个 baseDigest；保存只写 `.annotations.json`（D46 不变）；client 能力描述符随之退场（不再占页面 / 座位）。
  ⑤装配面变了：**需要用户重启该 profile 的 GUI**（client 产物变化）。

- **v0.44.0**（2026-11-13）：**界面示意图反转：HTML 真源 + 元素树标注（`R-59` / [提案 0055](changes/0055-html-ui-canvas.md)）**——`sketches` 数据形态整体替换，旧 `ui-sketch/v3` JSON 不读不删。
  ①真源 = `.vibe-studio/sketch/<kebab>.html`（`ui-html/v1`：单文件 / 内联样式 / `data-vs-id` / 不执行脚本）；插件只读，用只读 iframe（`sandbox="allow-same-origin"` + 最严 CSP）直出真实渲染，并把 `contentDocument` 投影成元素树。
  ②写面收窄：用户点保存只写 `<kebab>.annotations.json`（`ui-html-annotations/v1`：提示词 / 占位 / 状态），两个 baseDigest 分别挡页面与旁注并发修改；页面 HTML 永不写。
  ③面板：清单 ↔ 单页三栏（元素树 / iframe / 检查器 + 8 个占位模板），「检查更新」给行级差异、悬空标注显式提示；旧画布 / 契约 / 投影 / 历史 / 差异 / 帮助模块整体退役（约 6.7k 行）。
  ④内容资产：`project-sketch` → `project-ui`（讲 `ui-html/v1` 与旁注协作回路）；host / client 探针按新数据面重写。
  ⑤决策 D46；INV-5 例外从「写整份 ui-sketch 文档」收窄为「只写旁注文件」。**装配面与运行逻辑都变了：需要用户重启该 profile 的 GUI。**

- **v0.43.0**（2026-11-12）：**开发循环四件套通用化并随 `dsh-plugin` 模板分发（内容资产；用户点名）**——只改内容资产 + 文档 + 探针，运行逻辑零改动、无需重启。
  ①四个技能去掉本项目特指内容：`vibe-studio-plan` / `modules` / `ship` / `docs` 不再硬链 `docs/mainline.md` / `decisions.md` / `changelog.md` / `scripts/probe-*.mjs`，也不再写死 `D38` / `INV-9` / 本插件字段；改为「项目若有更具体规则，以项目文件为准」+ 通用步骤与判断点。
  ②进入技能目录：`src/assets/skills/` 新增四目录并登记 `catalog.json`（仅挂 `dsh-plugin`），本仓 `.agents/skills/` 逐字节同步；`dsh-plugin` 模板 AGENTS / README 把四件套标为推荐组合。
  ③闸门：host 探针加 2 条断言（**162 → 164**）——目录条目 frontmatter / 适用模板 / 正文无本项目特指内容，以及计划复制四个 `SKILL.md`。
  ④已建项目重新纳管并勾选对应技能即可补齐；新建项目在创建页勾选。**实机无需重启**（技能按请求实时读取，刷新页面即可）。

- **v0.42.2**（2026-11-12）：**新建 dsh 插件项目自带文档骨架与真闸门（`R-58` / [提案 0054](changes/0054-dsh-template-docs-and-check.md)）**——只改内容资产 + 探针，引擎与运行逻辑零改动。
  ①`dsh-plugin` 模板 6 → 12 个文件：补 `docs/README.md`（索引）/ `docs/roadmap.md`（需求账本）/ `docs/changes/{README,template}.md`（提案流程）/
  `docs/structure.md`（目录职责、单向依赖、落位四问），AGENTS 里「先提案后改码」「文档与代码同变更」终于有落点。
  ②新增 `scripts/check.mjs`（零依赖、只用 `node:` 内置）：`src/` 下每个 `.js` 逐个语法检查（不再只查入口）、入口契约（`name` / `apply`，且 `name` 与包名一致）、
  `package.json` 结构（`main` / `exports` / `dsh.bundle.patch` / `files[]` 不悬空）、零外部运行时依赖、`docs/` 索引与死链、`--staged` 暂存集黑名单。
  ③`pnpm check` 指向它（另加 `check:staged`）；`AGENTS.md.tpl` 纪律 6 与 §3 验收从「模板默认只查入口」改成真话，`README.md` 结构与 `template.json` 描述同步。
  ④闸门：host 探针加 3 条断言（**159 → 162**）——计划含这 6 个新路径、apply 落地后**实跑生成项目的 `check.mjs` 必须绿**、再反向把 `docs/roadmap.md` 挪走必须红；client 探针 221 不变。
  ⑤新建项目直接带；已建项目重新纳管即可补齐缺的文件（`plan.js` 对不存在的模板文件记 `write`、已存在的记 `skip`，零覆盖不变）；**实机无需重启**（模板按请求实时读取，刷新页面即可）。

- **v0.42.1**（2026-11-12）：**项目模板事实修正（用户点名：新建项目的 AGENTS 仍是旧的，还带已废弃的 `openspec`）**——只改内容资产与仓库文档，运行逻辑零改动。
  ①`dsh-plugin/AGENTS.md.tpl` 重写：删掉 `openspec/specs/`；目录表补 `vibe-studio.json`（项目锚点，删了会掉出插件管理）、
  `.agents/skills/`（技能落点）、`.vibe-studio/`（技能维护的数据）；硬纪律补「文档与代码同变更」「先提案后改码」「不自行 kill / 重启 DSH」，验收写清 `pnpm check` 的实际覆盖（默认只查入口）。
  ②`dsh-plugin/README.md` 结构列表同步补三项；Obsidian 模板统一技能口径为「真实目录 + `.dsh/skills` 相对链接」：
  改 `README.md` §技能、`docs/architecture.md`、`scripts/link-skills.mjs` / `scripts/check.mjs` 的提示、`_gitignore` 注释，退役 `plugin-scaffold` 与软链接叙事。
  ③仓库文档退役 openspec 表述（`AGENTS.md` / `docs/structure.md` / `docs/roadmap.md` 非目标 / `docs/product-vision.md` / README 未落地清单）。
  ④闸门：host 探针加 2 条内容断言（**157 → 159**），锁住「AGENTS 不出现 openspec，且写明锚点 / 技能落点 / 数据目录」与「Obsidian 模板无 `--copy-skills` / 软链接安装 / plugin-scaffold 残留」；client 探针 221 不变。
  ⑤模板变化只对**新建**项目生效，已建项目需在纳管子页显式覆盖；**实机无需重启**（模板按请求实时读取，刷新页面即可）。

- **v0.42.0**（2026-11-12）：**`sketches` 的 View 按职责拆分（结构迁移批次 3，`R-57` / [提案 0053](changes/0053-sketches-view-split.md)）**——纯搬运，行为零变化。
  ①`view/theme.js` 1581 → 30 行：样式串拆成 `theme/{shell,editor,canvas,slots,controls}.js` 五段，`join('')` 后**逐字节等于原串**。
  ②`sketch-canvas.js` 1226 → 307：拆出 context（上下文 / 几何 / 选择 / 行数据）、faces（元素内容脸）、screens（窗栏 / 画面外壳 / 弹层）、drag（拖拽与放置）。
  ③`sketch-inspector.js` 954 → 64：拆出 fields（字段控件 + 选项文案 + 折叠分组）、element（元素检查器）、screen（画面与草图检查器）。
  ④`sketch-panel.js` 901 → 200：拆出 catalog（清单 / 导入 / 项目行）、topbar（菜单 / 切换器 / 顶栏 / 横幅）、chrome（工作条 / 问题面板 / 左栏 / 编辑器 vnode）。
  ⑤**验证**：client 探针 221 → 221（断言一条没改）；台账 111 → 126 文件全覆盖；`diagnose.mjs` 复跑 0 分。
  ⑥**遗留**：`use-sketch-editor.js` 与 `model/sketch-contract.js` 不在本批。**实机需重启该 profile 的 GUI**（`lib/client.js` 变了）。

- **v0.41.0**（2026-11-12）：**档案外移：版本历史 → `docs/changelog.md`、决策表 → `docs/decisions.md`（`R-56` / [提案 0052](changes/0052-archive-split.md)）**——运行行为零变化，不碰 `src/`、不重启 GUI。
  ①**版本历史**：README 只留最近十条，其余 59 条进新建的 [`docs/changelog.md`](changelog.md)（只追加档案，按版本号查）；README 130.3KB → 60.7KB。
  ②**决策表**：`docs/mainline.md` §4 只留「表在哪 / 怎么查 / 怎么加」的指针，D1…D43 整体进新建的 [`docs/decisions.md`](decisions.md)（一条一行 = 结论 + 理由 + 日期，编号唯一、只追加）；mainline 50.1KB → 20.9KB。
  ③**闸门随结构走**：体量预算改为**只锁活文档**（`APPEND_ONLY_ARCHIVES` 收档 changelog / decisions / roadmap-archive 不设预算）；链接检查覆盖两份档案；`build-modules --check` 的 `constraints` 改为「`INV-n` 查 mainline、`Dn` 查 decisions」。
  ④**引用改正**：活跃文档里的「mainline Dxx」逐条改成 `decisions.md Dxx`；`dev-loop-skills` §4.1 归属表按新结构重写、§8 补「级 5」；skills 读法与归属同步。
  ⑤**验证**：`pnpm check` 全绿；`diagnose.mjs` 复跑 0 分；负向自测（mainline 超预算 / 副本漂移）均按预期报红。

- **v0.40.0**（2026-11-12）：**文档结构重整（`R-55` / [提案 0051](changes/0051-doc-structure.md)）**——运行行为零变化，不碰 `src/`、不重启 GUI。
  ①**需求池移档**：`docs/roadmap.md` 从 70.0KB 降到 7.0KB，只留「当前阶段 + 最近六项已完成（滚动窗口）+ 未开工 + 非目标 + 维护规则」；
  已交付的 `R-1`…`R-49` 搬进新建的 [`docs/roadmap-archive.md`](roadmap-archive.md)（历史快照，一行一条：编号 / 名称 / 落地版本 / 提案链接）。
  ②**混合文件瘦身**：`docs/changes/README.md` 51.2KB → 9.9KB（删掉逐提案叙事、索引行只留状态、修 0025~0029 乱序与 0043 粘连行）；
  `AGENTS.md` 26.2KB → 18.5KB（目录地图去掉版本流水、§2.3 归位为「各脚本管什么」+ 指向脚本头部注释）；README 横幅不再堆积历史版本。
  ③**闸门加固**：`check-docs` 新增**活文档体量棘轮**（7 份活文档字节预算，只许持平或下降）与**内容资产技能副本逐字节一致**
  （`src/assets/skills/**` ⇄ `.agents/skills/**`），并把**易变计数禁令**扩到两份账本与提案索引（原先的盲区：roadmap 里躺着几十处「N 项断言」）。
  ④**skills 判据同步**：`vibe-studio-plan` 的「不删旧行」改为「不删号、行随窗口移档」；`vibe-studio-docs` 的事实归属表按「活文档 / 存档」重写、
  「验四件事」改为按脚本清单；`vibe-studio-ship` 闸门说明与新增检查对齐；`project-diagnose` 的读法与 `diagnose.mjs` 的 `roadmapDoneIds()` 改为两份账本都读。
  ⑤**验证**：`pnpm check` 全绿（含两条新闸门），`diagnose.mjs` 复跑 0 分（结构健康）；负向自测：写入易变计数 / 制造副本漂移各一次，闸门均按预期报红。
  ⑥**遗留（Batch 3，未立项）**：README 版本历史外移 `docs/changelog.md`、mainline §4 决策登记外移 `docs/decisions.md`（都要改闸门脚本判据）。

- **v0.39.0**（2026-11-12）：**解耦诊断出的两个耦合热点（`R-54` / [提案 0050](changes/0050-decoupling.md)；诊断报告 [0049](changes/0049-project-audit.md) 首跑 4 分）**——行为零变化，`diagnose.mjs` 复跑 **0 分（结构健康）**。
  ①**A3 先行安全网**：两个探针先钉住「能力错误码 → HTTP 状态 / 用户提示」的稳定行为，解耦前后必须一字不动。
  ②**A1 kernel 词表外置**：host `kernel/http.js` 只留通用码（`INVALID_INPUT` / `JOB_*` / `SESSION_*` / `INTERNAL` …）+ 能力 `registerErrorStatus` 自述（projects / tasks 的码表回到各自 `index.js`）；
  client `kernel/api.js` 同理（通用提示 + 能力 `registerErrorHints` 自述，码表在能力 `constants.js`）；探针新增跨半身同值断言（能力码不得回到 kernel 通用表、client 提示码集与 host 状态码集对齐）。
  ③**B1 组合根业务下沉**：`sketches` 的面板记忆 / 自动打开移到 `viewmodel/use-sketch-panel.js`（`useSketchPanelSelection` / `useSketchPanelAutoOpen`）；
  `__internals` 探针导出块（测试面）外移到 `app-probe.js`，`app.js` 869 → 497 行，回到「只做装配」。
  ④**验证**：`pnpm check` 全绿（双探针 / 产物一致 / 文档闸门 / 台账 + 检索自测）；路由 / 存储 / 信封 / 页面 / 用户文案零变化；诊断 M3 / M4 归零。
  ⑤**实机需重启该 profile 的 GUI**（host kernel 与 client 产物都变了）。

- **v0.38.0**（2026-11-11）：**项目诊断技能 `project-diagnose`（`R-53` / [提案 0048](changes/0048-project-diagnose-skill.md)）**。
  用户要一个「用来诊断项目」的技能：调研结构、源码与文档一致性、功能耦合，耦合过高就写解耦提案、减少牵一发动全身。
  ①**落位 = 内容资产**（`src/assets/skills/project-diagnose/` + catalog 一行，仅挂 `dsh-plugin`）+ 本仓 `.agents/skills/` 同源副本；
  不新开工作技能（守 `dev-loop-skills.md` §3 P3「≤ 4」与 `decisions.md` D38），与 vendor 的 `project-review`（Obsidian）按模板分工、互不 import。
  ②**文件**：`SKILL.md`（≤ 100 行：五步流程 / 出口 / 边界）+ `references/checks.md`（八类检查 + 计分阈值 + 降级表）+ `references/report-template.md`（章节与扫描器同名同序）
  + 零依赖只读扫描器 `scripts/diagnose.mjs`（依赖方向 / 契约双写 / 组合根 / 文件体量 / 文档事实对账 / 涟漪半径六类候选；`doc-gate` 与 `inventory` **只引用**既有闸门输出，不重写检查——INV-1）。
  ③**总评可判定**：M1 跨能力 import、M2 kernel → 能力各 3 分；M3 无断言契约双写每条 1 分（上限 3）；M4 组合根体量 + 改动频次 2 分；
  ≥ 3 分 = 解耦热点 → **必须**出解耦提案（≥ 2 条路径），1–2 分 = 只出报告 + 建议批次；`file-layer` / 文档不一致 / 涟漪半径**不计分**（分别进拆分批次 / 单点修正 / 记录，避免把「政策耦合」误判成设计缺陷）。
  ④**首跑校准（本仓）**：依赖方向 0 违规（跨能力 import 0 / kernel → 能力 0）；复现 5 类文档腐化（格式常量 `ui-sketch/v2` ×4、mainline 版本基线、structure 的 `.vibe-studio/` 可写口径、dev-loop-skills 状态词、README 枚举计数）；
  耦合 4 分 = kernel 词表 2 + 组合根 2（真热点，留给下一轮解耦提案）。catalog + host 探针补 2 组断言；`pnpm check` 全绿。
  ⑤纯内容资产：host / client 运行代码、路由、存储、座位零改动；**实机无需重启**（技能目录按请求实时读取，刷新页面即可）。

- **v0.37.1**（2026-11-11）：**修掉 macOS 桌面端主面板顶部与窗口原生按钮重叠（`R-52` / [提案 0047](changes/0047-window-top-clearance.md)）**。
  用户实机反馈「左栏收起时插件面板会和 dsh 原生按钮重叠」：DSH 桌面 macOS 窗口用 hiddenInset 标题栏（红绿灯画在网页上方），
  左栏收起后主面板铺到窗口左上角，插件面板的标题行从 y=0 开始，正压在红绿灯与 `shell.leading` 座的「重新打开 / 新建会话」按钮上。
  ①DSH 的契约是根元素上的 `--dsh-frame-top-clearance`（macOS 48px，全屏也不收回），入口型主面板都按它做顶部内边距；
  ②本插件三个入口共用 `.vibe-shell`，加 `html[data-platform='darwin']` 限定规则：`box-sizing: border-box` + `padding-top: var(--dsh-frame-top-clearance, 0px)`，
  内容整体下移一条窗口顶带；**不写死 48px**，宿主改值不漂移；
  ③Web / Windows 不生效（没有该变量；Windows 的 caption 行由框架让位），探针里 fallback 为 0；契约 / host / 路由零改动；
  ④client 探针补规则断言（变量 + border-box + 不写死像素 + 外壳类名）；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（client 产物变化）。

- **v0.37.0**（2026-11-11）：**界面示意图独立左栏入口「UI/UX」+ 面板级文件选中器（`R-51` / [提案 0046](changes/0046-sketch-panel-seat.md)）**。
  用户要求「UI/UX 工作台的入口改成独立的 dsh 左栏入口」，并批注顶栏选中器「点开下拉能直接换其他草图，不必退回清单页再进一次」。
  ①**第三对座位**：`kernel/constants.js` 加 `SKETCHES_PANEL_KEY = 'vibe-studio-ux'` / order 32 / label「UI/UX」，`kernel/ui.js` 加画框图标；
  `sketches` 能力 `panel` 改指新 key（D38 由功能级升模式级），工作台项目工作台里的「界面示意图 · N 份」按钮移除（面板之间无跳转服务，留着是死入口）。
  ②**面板装配** `app.js` 新增 `SketchesPanel`：模块级内存记「当前项目 + 上次草图」（GUI 会话内有效，刷新页面回默认），
  首次落到最近项目 / 清单第一个，清单 ready 后自动打开上次那份。
  ③**两级选中器**：顶栏与清单页头共用 `sketchSwitcherVNode`——下拉上半「项目」、下半「本项目 · 示意图」+ 新建 / 回清单，
  **打开即 `reloadList()`**（AI 刚写的文件立刻可见）。
  ④**未保存保护**：`requestSwitch` / `pendingSwitch` + 就地确认块（取消 / 仍然切换）；`use-sketch-editor` 加未保存草稿内存缓存
  （按项目 + 草图 id，卸载时暂存、打开时恢复并标脏，撤销栈重置；保存 / 明确放弃即清掉）；换项目时清上一项目的会话。
  ⑤契约 / host 路由 / 存储零改动；client 探针补座位三对、能力 panel、面板装配（默认最近项目 / 记住上次草图 / 打开下拉重读清单 / 下拉换项目）、
  切换确认与草稿恢复、工作台无旧入口；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（client 产物变化）。

- **v0.36.1**（2026-11-11）：**修掉示意图里那条横向滚动条（`R-50` 补丁）**。v0.36.0 的缩放生效后（尺寸比例已经正常）
  滚动条还在，复盘发现它从来不是「窗口被压扁」：横向滚动只可能出现在画面内容层与画布两处，而按设计宽度排版内容本来排得下，
  多出来的是**装饰层**——元素角标 `position: absolute; left: 0; white-space: nowrap` 挂在元素左上角向右展开，
  最右侧元素 / 较窄元素的角标会越过画面右边线，撑进滚动容器的可滚动区域（`opacity: 0` 也算）。
  ①角标改贴右边缘（`right: 0` + `max-width: 100%` + 省略号），不再向右外溢，也不会被右边界切一半；
  ②画面内容层 `.vibe-sk-screen-body` 与画布 `.vibe-sk-canvas` 都改成 `overflow: hidden auto`（只纵向滚动）；
  ③探针补三条样式回归断言；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**。

- **v0.36.0**（2026-11-11）：**示意图画布按可用宽度整体缩放（`R-50`）**。
  用户实机反馈「这里为什么会有滑动条」：编辑器三栏（左 244 / 中自适应 / 右 316）把画布挤窄后，示意图窗口被
  `width: min(1100px, 100%)` 压到画布宽度，而窗口里的左右两栏是固定档位（`sizing: md` = 240px），内容排布超出窗口宽度，
  画面内容层 `.vibe-sk-screen-body` 就冒出一条横向滚动条（截图里中间「画布」比左右两栏还窄，就是被压扁的证据）。
  ①新纯函数 `sketchCanvasFit(canvasWidth, screenWidth)`：需要宽度 = 设计宽度 + 左右内边距（24×2），
  画布窄于它时 `scale = 画布宽 / 需要宽度`，够宽则 1:1（**不放大**）；popover / 未声明档位 / 没量到画布宽度 / 非法入参一律不缩放。
  ②视图量画布宽度（首帧 + `ResizeObserver`），`scale < 1` 时给世界层 `width = 需要宽度` + `zoom = scale` 并标 `data-vibe-sk-fit`：
  内容按设计宽度排版后整体缩小，视觉宽度正好等于画布宽度，横向滚动条消失；纵向高度也跟着缩，不留空白。
  ③缩放后所有「实测矩形 → 写回样式」的地方先除实测系数（`rect.width / offsetWidth`，`zoom` / `transform` 都成立）：
  preview 浮层定位、拖拽插入线、世界宽度夹取三处。
  ④契约 / host / 路由 / 草图格式**零改动**；client 探针补 `sketchCanvasFit` 四组边界与「未量到宽度时世界层不缩放」；
  `pnpm check` 全绿；**实机需重启该 profile 的 GUI**。
- **v0.35.0**（2026-11-11）：**示意图编辑器顶栏收敛：草图切换器 + 四个高频动作 + 「⋯」收纳（`R-49`）**。
  用户话：「做顶栏收敛」。此前顶栏一行平铺九个控件（`← 清单` + 标题 + 编辑/预览分段 + 撤销 / 重做 / 检查更新 /
  保存 / 导出 JSON / 复制压缩树 / 帮助），窗口一窄就折成两三行把画布往下挤；换草稿只能退回清单页再点进去。
  ①左侧改为「项目 · 草图」切换器（`项目名 · 标题`，副行 `格式 · N 屏 · 已保存/未保存`），点开直接换本项目其他草图
  （当前那份标「当前」）、＋新建、全部示意图（回清单）——原「← 清单」收进这里（[提案 0044](changes/0044-sketch-topbar-consolidation.md)）。
  ②右侧只留四个动作：**复制**（把 `.vibe-studio/sketch/<id>.json` 绝对路径写进剪贴板，贴进会话 AI 就能直接打开这份图）/
  **保存**（主按钮）/ **预览**（原来的编辑-预览分段合并成单个 toggle，预览态文案变「退出预览」）/ **⋯**。
  ③「⋯」收 撤销 / 重做 / 检查更新 / 导出 JSON / 复制压缩树 / 组件帮助，禁用态仍跟 `canUndo` / `canRedo` / `busy` 走。
  ④下拉开启态 `topMenu` 放进编辑会话（与 `leftTab` 同一条先例），`Esc` 与「点外面」都收起；点菜单项先收菜单再执行。
  ⑤契约 / host / 路由 / 文档格式**零改动**，只动 client 视图与会话；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**。
- **v0.34.2**（2026-11-11）：**检查器以 hint 为主入口 + 可折叠分组（`R-46`）**。
  用户实机反馈右栏「参考 Godot 的属性栏，不过更加简单一点，现在这个太复杂了」，并指出「hint 这个栏做主要位置，
  作为和 AI 交流的主入口」——而此前 hint 只是一个 2 行高的小字段，被夹在 label 与外观之间，一屏平铺二十多个控件。
  ①选中元素后，右栏第一块就是 hint：标题 + 4 行输入 + 「这段话会随压缩树一起给 AI」+ **「复制这条给 AI」**
  （复制 `画面/元素 · 文案 · hint` 一行，格式由 `sketchElementBrief` 一处实现；剪贴板不可用时退化为提示）。
  ②尺寸 / 弹性紧随其后；其余字段收进五个**默认收起**的分组（内容 / 布局（仅容器）/ 数据（仅数据块）/ 状态 / 动作），
  用原生 `<details>`：标题常驻 + 字段数徽标，浏览器自带展开状态与键盘可达性，不需要额外状态。
  ③字段集合、校验、契约、数据形状**零变化**（只是重新编排）；顺序操作（上移 / 下移 / 删除）常驻不折叠。
  ④主题补 `.vibe-sk-hint-block*` 与 `.vibe-sk-fold*`；client 探针补「hint 是第一个可编辑字段 / 复制按钮 / 简报格式 /
  折叠组默认收起且字段仍挂在组里 / 容器多一组布局」断言；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**。
- **v0.34.1**（2026-11-11）：**尺寸与弹性合并为单值 `layout.sizing`，格式升 `ui-sketch/v3`（`R-47`）**。
  用户批注「layout.size 和 layout.fill 可以改成一个元素只选一个应用，这样就不用处理两者的冲突了」——
  三次补丁（R-43 纵向占位、R-44 文案、R-45 交叉轴优先）都围着同一处语义打转，根因是两个字段可以同时写完互相打架。
  ①新字段 `layout.sizing` 八档：`auto`（按内容，旧 `size:fit` 与缺省）/ `xs|sm|md|lg`（固定宽度档位，旧 `size` 前四档）/
  `grow`（沿父容器主轴占满，旧 `fill:main`）/ `stretch`（沿交叉轴，旧 `fill:cross`）/ `fill`（两轴，旧 `fill:both`）；
  一个元素只写一个值，投影层不再需要「谁优先」，R-45 的分支随之删除。
  ②契约：`SKETCH_FORMAT` 升 `ui-sketch/v3`（**host 信封常量同变更**，v0.32.1 的「只升一侧 = 保存全 400」已有跨半身同值断言兜底）；
  旧 v2 的 `layout.size` / `layout.fill` 两个键直接报错并指向新字段；`root` 禁 `sizing`；`zstack` 子元素沿轴占满给 warning（不生效）；
  压缩树布局段收敛为 `sizing=…`。
  ③数据迁移：仓内两份草图（工作台演示草图与 `sketch-1`）按映射一次性迁移——`sketch-1` 里唯一同时含两字段的元素按 R-45 现行口径取 `fill`。
  v2 文档不再兼容（与 v1 → v2 的硬切口径一致），映射表写进 `docs/sketches.md` §2.4 与 `project-sketch` 技能。
  ④右栏两个下拉合并为一个「尺寸 / 弹性（一个元素只选一个）」，选项文案仍按父容器方向命名（vstack 纵向 / hstack 横向），
  root 禁用、zstack 子元素说明不生效；拖右边缘吸附照旧落档位值。
  ⑤`docs/sketches.md` / `project-sketch` 技能（含本仓副本）/ 探针同变更；`pnpm check` 全绿；
  **实机需重启该 profile 的 GUI**（client 产物与 host 常量变化）。
- **v0.34.0**（2026-11-11）：**界面示意图左栏改为「画面 / 元素树 / 组件库」三页签（`R-48`）**。
  用户画的改版草图里，左栏原本是「画面列表 + 元素树 + 组件库」三段纵向堆叠，每段都被挤到只剩几行。
  ①`sketch-screens.js` 拆成 `SketchScreenList`（画面 + 新建）与 `SketchLayerTree`（元素树）两个页签内容，
  `SketchPanel` 新增页签条 + 内容区，**条件渲染**同一时刻只渲染一组（不做 CSS 显隐：隐藏面板会让拖拽测量读到 0 尺寸）。
  ②页签状态存在编辑会话（`use-sketch-editor` 的 `leftTab`），同一份草图的编辑过程里记住，换草图 / 重开回到「画面」；
  「＋ 新画面」建完后自动切回画面页签；从组件库插入元素后停留在组件库；点画布元素不自动切页签（靠计数徽标提示）。
  ③页签带计数徽标（画面屏数 / 元素数）；主题新增 `.vibe-sk-tabs*` 与 `.vibe-sk-tabbody`（页签条固定高、内容区独立滚动），
  沿用 DSH 令牌、零新增依赖。④契约 / 文档格式 / host 零改动；client 探针补三页签与条件渲染断言；`pnpm check` 全绿；
  **实机需重启该 profile 的 GUI**（client 产物变化）。

- **v0.33.4**（2026-11-11）：**修复 `layout.size` 压过 `fill` 交叉轴占满（`R-45`）**。
  用户实机反馈「这是为啥，为何选中的这个左右没有占满」——截图为垂直根容器里的一个 `hstack`，
  `layout.size = lg` + `layout.fill = both`，画布上却只有固定宽度、没有横向铺满。
  ①根因：`size` 的投影只写 `width`（固定宽度），而「交叉轴占满」靠 `align-self: stretch`；父容器是纵向排列时
  交叉轴就是横向，已有 `width` 的元素不会被 stretch 拉长——于是 `fill=both` 的「两个方向」实际只生效了纵向。
  ②修法（`model/projection.js`，v0.44.0 已退役）：元素在纵向父容器里 `fill: cross / both`
  时不再写 `size` 的 `width`，宽度交给 stretch；横向父容器里交叉轴是纵向，`size` 仍是主轴基准宽度，行为不变。
  ③配套（`view/sketch-inspector.js`，v0.44.0 已退役）：同一冲突组合下 size 下拉
  灰掉并提示「宽度交给 fill，固定宽度档位不再生效」，避免再对着两个属性猜。
  ④契约 / 文档格式 / host 零改动（同一份 JSON 在旧编辑器里只是不撑满，不会报错）；client 探针补投影优先级 4 条
  与检查器降级断言；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（client 产物变化）。

- **v0.33.3**（2026-11-11）：**`layout.fill`（弹性 / 占满空位）文案按父容器方向说清楚（`R-44`）**。
  用户问「其他元素是不是也可以加上一个弹性属性，让它自动占满空白位置」→ 说明该属性早已存在（`layout.fill`，
  `none / main / cross / both`，v0.33.2 后纵向也真正生效），并按用户选的 A 路径**只改说明**：
  ①右栏「layout.fill」下拉的选项改为按父容器方向命名：父容器是 `vstack` → `占满纵向（主轴）` / `占满横向（交叉轴）`，
  `hstack` → `占满横向（主轴）` / `占满纵向（交叉轴）`，另有「不占（按内容大小）」「两个方向都占满」；
  选项值仍是 model 的 `SKETCH_FILLS` 四档（词表只有一份，契约 / 文档格式零改动）。
  ②提示行同步改写成「main = 沿父容器纵向 / 横向撑满剩余空间…只改布局占位，元素视觉大小不变（要透明空白用
  spacer / justify:between）」，把「布局占位 ≠ 视觉拉伸」和 spacer 的分工讲明白。
  ③降级说明：`zstack` 子元素提示「fill 不生效，用 zstack 的 layout.justify / align」；root 的 fill 下拉禁用，
  提示「root 本来就占满画面，画布档位去改画面 size」。
  ④client 探针补「vstack / hstack 两种父容器下 fill 选项文案 + 提示行」断言；`pnpm check` 全绿；
  **实机需重启该 profile 的 GUI**（client 产物变化）。

- **v0.33.2**（2026-11-11）：**弹性空白（`spacer`）补齐纵向占位（`R-43`）**。
  用户实机反馈「当前的弹性空白只有左右占位，没有上下占位，我想要上下占位」→ 用户当轮明确指定具体项，
  按 [AGENTS.md](../AGENTS.md) §2 第 9 条豁免未走提案（登记 `R-43`）。
  ①根因：`spacer` 的 flex 投影本来就是 `flex: 1 1 auto`（两轴都能长），但容器 wrapper 是普通 block、
  子层 `.vibe-sk-kids` 高度只由内容决定——容器被父级拉伸（画面根 / `fill: main`）时，多出来的高度留在 kids 外面，
  于是**只有横向**（kids 是块级、宽度自动铺满）的 spacer 能长，纵向长不大。
  ②修法（纯样式块，契约 / 投影 / host 零改动）：容器 wrapper 改为纵向 flex（`.vibe-sk-el--container`），
  子层 `.vibe-sk-el--container > .vibe-sk-kids { flex: 1 1 auto; min-height: 0 }` 填满容器；
  spacer 的虚线占位块（`.vibe-sk-face-spacer`）两个方向都填满，纵向空白才看得见。
  ③插槽内嵌画面（`.vibe-sk-slot-body > .vibe-sk-el`）同样填满，内嵌屏幕里的 spacer 行为与画面根一致。
  ④client 探针新增「弹性空白」断言组（投影 `flex: 1 1 auto` + `min-height: 0`、容器 / 子层 / 虚线块 / 插槽四组样式、
  `.vibe-sk-el--container > .vibe-sk-kids` 有对应 DOM）；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（client 产物变化）。

- **v0.33.1**（2026-11-11）：**界面示意图操作提示改为底部浮动 toast（不挤压画布，`R-42`）**。
  用户实机反馈「把这个消息通知改成弹出式的，现在每次弹出消息都会挤压我在操作的地方，导致很不顺手」→
  用户当轮明确指定具体项，按 [AGENTS.md](../AGENTS.md) §2 第 9 条豁免未走提案（登记 `R-42`）。
  ①保存结果 / 拖动与插入结果 / 校验原因等 2.6s 瞬态提示从「顶部横幅区的一行」改为**编辑器底部居中的浮动 toast**：
  `position: absolute` + `pointer-events: none`（不参与三栏排版、不拦截拖拽与点击）、淡入 140ms、
  `prefers-reduced-motion` 下不动画。
  ②需要停留的反馈（保存错误 / 保存冲突 / AI 外部更新 / 坏文件）仍在原横幅区，不改成 toast。
  ③契约不变：提示仍是 `data-vibe-sk-notice` 节点（探针可断言）、文案与 2.6s 自动消失时长不变；host 零改动。
  ④client 探针补「toast 直接挂在编辑器根 / class 与 aria-live / 绝对定位 / pointer-events:none」断言；
  `pnpm check` 全绿；**实机需重启该 profile 的 GUI**（client 产物变化）。

- **v0.33.0**（2026-11-11）：**界面示意图画面插槽：元素内嵌另一屏 + 由其他组件切换（`R-41` / [提案 0040](changes/0040-screen-slot-element.md) / [契约文档](sketches.md)）**。
  用户原话「我还想添加一个组件，用来显示其他的画面，可以通过其他组件切换显示的画面」→ 计划模式给出 A / B / C 三条路径，用户「就A1吧」= 路径 A + A1 范围（只读内嵌、最多 2 层、预览可切换、内嵌内容不可交互），并「按默认，开工」确认 §9 七项默认值。
  ①新增第 12 个原语 `screen`（中文名「画面插槽」，变体 `outlet` / `tabs` / `card`）：元素字段 `screen` 指向另一屏，画布把它的 `root` **只读内嵌**渲染（不带窗栏、忽略子画面 `size`、内嵌元素没 path / 角标 / 拖拽柄）。
  ②动作新增 `do: "switch"`（`target` = 要显示的屏，`into` = 同画面里的插槽元素）：任何带该动作的组件点击后只换插槽内容，窗口与层栈都不变；预览里的切换只活在内存（`previewSlots`），从不落盘。
  ③契约：插槽只认 `window` / `panel` / `page`，悬空引用 / 浮层目标 / `switch` 缺 `into` / `into` 不是插槽都报稳定错误；未选画面只警告；插槽引用并入可达集（不再误报孤立），`stats` 单列 `slots`；压缩树加 `screen="…"` 与 `switch(…, into=…)`。
  ④降级：未选画面 / 悬空 / 不支持的画面 / 引用成环 / 第 2 层 → 一律画占位卡 + 问题面板提示，绝不递归爆栈（INV-3）；`data-vibe-sk-slot-state` 让探针可断言。
  ⑤调色板多 1 个 chip + 「应用外壳」组合；检查器多了 `screen` 下拉，动作编辑器 `do=switch` 时多 `into` 下拉；图层树行尾标「→ 画面 id」；帮助弹窗由注册表自动多一行。
  ⑥文档格式仍 `ui-sketch/v2`（新增原语 / 动作值不升 v3；旧编辑器读到 `screen` 元素按未知原语占位、读到 `switch` 会报 `do` 不合法）；host 零改动。
  ⑦client 探针 207 → 214 项断言；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（client 产物变化）。

- **v0.32.1**（2026-11-11）：**修复界面示意图「保存失败」（`R-40` 收尾缺陷）**。
  用户实机反馈「一直显示保存失败，我创建新的也是这样」，报错原文「草图 format 必须是 ui-sketch/v1。」
  ①根因：v0.32.0 把 client 契约升到 `ui-sketch/v2`，但 host 写面信封 `serializeSavableDocument` 仍写死
  `SKETCH_FORMAT = 'ui-sketch/v1'`，于是**每一次保存**都会被 host 以 400 `SKETCH_INVALID` 拒掉（新建草图同样中招）；
  client 探针用假 HTTP、host 探针用 v1 夹具，两侧各自绿、没人断言「两个 format 常量相等」。
  ②修：host `src/host/capabilities/sketches/model/sketch.js` 的 `SKETCH_FORMAT` 升 `ui-sketch/v2`（只改常量与注释，存储 / 校验流程零变化）。
  ③防回归：host 探针夹具改 v2，并把「旧 `ui-sketch/v1` 文档写面 → 400 `SKETCH_INVALID`」钉成用例；
  client 探针直接 import host 常量断言 `HOST_SKETCH_FORMAT === internals.SKETCH_FORMAT`（漂移即红）。
  ④host 探针 153 项、client 探针 207 项断言均通过；**实机需重启该 profile 的 GUI**。

- **v0.32.0**（2026-11-10）：**界面示意图元素模型重构：原语 + 变体 + 布局意图（`R-40` / [提案 0039](changes/0039-sketch-element-model.md) / [契约文档](sketches.md)）**。
  用户原话「重新优化一下示意图图功能的编辑功能……现在的组件太多太繁杂了」「要不做成可拓展的形式吧」「参考 SwiftUI 做一个 HStack、VStack」→ 计划模式调研后用户选路径 A，并追加「直接升级，旧版本不做兼容」。
  ①契约升 `ui-sketch/v2`：元素 = `type`（11 原语：hstack / vstack / zstack / spacer / text / icon / image / control / data / block / divider）+ `variant` + 可选 `role`（24 个语义标签）；数据形状用 `variant`（不再有 `data.kind`）；布局改为 `size / fill / gap / justify / align / wrap`（不再有 `flow` / `place`）；v1 文档打开直接报「旧格式不再支持」，仓库演示草图一次性迁移为 v2。
  ②调色板 51 个 chip → 11 个原语 + 6 个常用组合；检查器按原语只显示相关字段（Text 不出现 data），容器才出现 gap / justify / align / wrap；识别辅助 = 图层树中文类型名 + 画布 hover / 选中角标（type/variant + 语义标签）+ hint；帮助弹窗由注册表派生（原语与变体 + 语义标签两张表）。
  ③新增 `model/sketch-elements.js` 作为原语 / 变体 / 标签 / 默认文案 / 常用组合的唯一来源：新增组件 = 加一条描述符 + 一个视觉脸，契约 / 调色板 / 检查器 / 帮助自动派生（INV-1）。
  ④布局语义落地：`fill: main/cross/both` 对应元素自己请求占满（等价 SwiftUI `frame(maxWidth:.infinity)`），容器 `justify: between` / 显式 `spacer` 对应 Spacer；`zstack` 用 grid 同格叠放；尺寸档位收敛为 xs…lg / fit。
  ⑤client 探针 206 → 207 项断言（v2 契约 / 未知 type 降级 / 布局投影 / 插入组合 / 帮助派生）；host 零改动；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（client 产物变化）。

- **v0.31.0**（2026-11-10）：**界面示意图组件帮助（`R-39`）**。
  用户原话「在示意图页面的右上角加上一个帮助按钮，点击后弹出一个窗口显示一个帮助页面，写上各个组件的中文名和用处」。
  ①清单 / 编辑器顶栏 / 降级提示三处右上角都加「帮助」按钮，点开 `SketchHelpDialog`：遮罩 + 可滚动表格，
  按 7 组列出 51 个受控 role 的英文 role、中文名与一句用处；点「关闭」/ 遮罩 / Esc 都能关。
  ②展示文案只新增在 `view/sketch-help.js`（role 词表仍在 `model/sketch-contract.js` 一处，INV-1；探针断言
  51 个 role 全覆盖）；7 组中文名从调色板移到 `constants.js` 的 `SKETCH_GROUP_LABELS`，组件库与帮助页共用。
  ③样式走 sketches 样式块 `vibe-sk-help-*` + 宿主令牌（D22 / INV-4），零 host 改动、无新路由。
  client 204 → 206 项断言，host 153 项不变；`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（client 产物变化）。

- **v0.30.0**（2026-11-10）：**界面示意图技能（`R-38` / [提案 0038](changes/0038-project-sketch-skill.md)）**。
  用户原话「感觉需要为这个功能添加一个 skills，用于给 agent 介绍 json 内容和如何与用户协作」→ 复用内容资产通道
  （`src/assets/skills/` + `catalog.json`，与 `project-status` / `project-modules` 同族）：新增 `project-sketch`
  （`SKILL.md` ≤ 100 行讲「何时用 / 协作回路 / 硬规则 / 最小样例」+ `references/format.md` 讲完整 `ui-sketch/v1` 契约），
  创建 / 纳管时按勾选复制进项目；本仓 `.agents/skills/project-sketch/` 加同源副本。零 host / client 代码改动，
  host 探针补「技能目录含 project-sketch」与「复制计划含 SKILL.md + references/format.md」断言；`pnpm check` 全绿。
  **实机无需重启**：技能目录由 host 每次请求实时读取，刷新页面即可（新项目勾选后自动落副本；已有项目走纳管子页「补齐技能」）。

- **v0.29.0**（2026-11-10）：**界面示意图（`R-37` / [提案 0037](changes/0037-ui-sketch-editor.md) / [契约文档](sketches.md)）**。
  用户原话「做一个『界面示意图』工具，目的是给 AI 一份比截图更准确的前端样式参考——输出结构化 UI 描述（JSON）+ 只读渲染视图；
  数据是主体，不生成 CSS / 前端代码」→ 计划模式做 A1 一次性验证原型（`docs/prototypes/ui-sketch/`：契约内核 + 校验器 + 只读渲染器 +
  standalone 编辑器，用户验过拖拽手感后按 §9.8 删除）→ 用户「A」+「其余按默认」后落 A2。
  ①新增第三个能力 `sketches`：host 3 条 canonical 路由（清单 / 单份 / 保存），项目内 `.vibe-studio/sketch/<kebab>.json`
  原子写（临时文件 + rename）、`lstat` 拒绝符号链接、sha256 `digest`、512 KB / 50 份 / 500 元素上限、坏 JSON 给 `invalid`
  不整页失败、读面零写入、`baseDigest` 过期 409 `SKETCH_STALE`；host 只存不解释文档语义。
  ②`ui-sketch/v1` 契约（校验 / 压缩树 / 默认元素）只在 `model/sketch-contract.js` 一份（INV-1），三处收紧：root 不带 `layout.size`、
  `state` 必须 `applyTo` 且元素声明对应 `states.<state>`、`data.sample` 键必须命中 `fields`；布局投影只在 `model/projection.js`
  出现像素（`SIZE_TIERS`），文档里永远没有坐标。
  ③client 编辑器 = **打开 AI 产出的 JSON 改**：意图受限画布（拖拽重排 / 换容器 / 组件库插入 / 右边缘尺寸档位吸附）、六型画面预览
  （`open / navigate / close / replace` + 弹层锚定 + Esc）、检查器（label / hint / role / emphasis / data / states / actions / 布局）、
  元素树、撤销栈（快照，60 步）、问题面板（行内标红不阻断保存）、**拖动期间屏蔽文字选中**。
  ④AI 闭环：导出 JSON + 复制压缩树；`检查更新` 按 digest 发现磁盘变化 → 只读差异（画面 / 元素新增·修改·删除）→
  重新载入 / 保留本地 / 用我的覆盖。
  ⑤入口是 D38 **功能级**：项目工作台「界面示意图 · N 份」→ 二级页（`panel: 'vibe-studio'`，不占左栏座位；能力 id 与 host 同名）。
  host 138 → 151 项断言、client 190 → 204 项断言，`pnpm check` 全绿；**实机需重启该 profile 的 GUI**（新能力 + client 产物变化）。

- **v0.28.0**（2026-11-06）：**工作台待办行内动作：改任务内容 + 转就绪（`R-36` / [提案 0036](changes/0036-workspace-task-actions.md)）**。
  用户原话「我想在工作台的任务栏可以对任务内容进行修改，添加一个手动按钮将任务转成就绪」；计划模式给出 A / B / C / D 四条路径后，
  用户回「A，按推荐来」。①待办行加「**编辑**」：就地改标题 / 正文——点开时才按 `taskId` 读单条任务拿正文与 revision，
  保存只提交变化字段（无改动 / 空标题不发请求）；②待办行加「**转就绪**」：二次确认（明示「就绪列会被自动派单给 DSH」）后走
  tasks 既有 `move`（**不是** handoff：交给调度器按并发上限 / 同项目互斥 / 暂停排队，成功提示同时列出「没开跑」的常见原因）；
  ③冲突（409 `TASK_REVISION_CONFLICT` / `STORE_STALE`）统一「该任务已被修改，已刷新」+ 重拉，草稿不合并；
  ④host 只给待办条目增量 `revision`（读面增量，不新增路由 / 存储；正文不投影），三个写回调由组合根注入
  （`readTodo` / `saveTodo` / `moveTodo`，能力之间零 import，与 R-33 同一纪律）。host 138 / client 190 项断言，
  `pnpm check` 全绿；**实机需重启该 profile 的 GUI**（host 读面增量）。

- **v0.27.0**（2026-11-06）：**工作台「待办」改为任务投影（`R-35` / [提案 0035](changes/0035-todo-task-projection.md)）**。
  用户原话「工作台待办有多个事实源吗？我的想法是工作台的待办是任务工具的延伸，而不是并列」；拍板三项：①状态库未决决策与
  补齐差异**不再进待办**（决策回「项目状态 → 决策」行、差异回设置页，各有原位）；②待办块加副标题交代事实源；③保留
  backlog / 待复核 / 就绪三组。host `model/todos.js` 只留任务投影（`buildProjectTodos({ taskList })`，`counts` 从 5 键收窄为
  `todo` / `review` / `ready`，删 `planWriteCountOf` / `decisionItemsOf`），`todosOf(target)` 不再吃 status / plan，
  `GET /projects/item` 的 `todos` 形状随之收窄（**不新增路由**）；client `normalizeProjectTodos` 只认 `kind: 'task'`（旧 host
  多给的 decision / diff 条目直接丢弃）、空态与 badge title 改为「本项目任务」口径，theme 新增 `.vibe-ws-block-sub` 副标题样式。
  缺 tasks 读面 / 读失败时待办为空（不再拿决策 / 差异兜底），状态块与设置页照常。host 137 / client 184 项断言，
  `pnpm check` 全绿；**实机需重启该 profile 的 GUI**（host 读面形状变了）。

- **v0.26.0**（2026-11-06）：**按项目分配 MCP（会话级工具可见性过滤，`R-34` / [提案 0034](changes/0034-mcp-management.md)）**。
  工作台「设置」页新增「MCP（本项目）」区块：列出宿主 profile 里的全局 MCP 行（脱敏只给 serverName / transport / 目标），
  勾选本项目允许的 server → 保存到项目内 `.vibe-studio/mcp.json`（schema 1，只存 serverName 白名单，不含连接参数与密钥）。
  会话侧：`agent/created` 时按 `cwd` 找到被管理项目（锚点 `vibe-studio.json`），用 `ctx.tools.restrict({ deny })` 把不在白名单里的
  `mcp__*` 工具从该 agent 的可见性里摘掉，并用 `ctx.tools.guard()` 按 `server` 参数限制 `mcp-resources` 三个工具；缺文件 = 不限制
  （零行为变化），`enabled: []` = 全部屏蔽，改动对之后新建的会话生效（进行中的会话保持创建时的快照）。host 新增 `model/mcp.js` /
  `controller/agent-mcp.js` 与写路由 `POST /projects/operations/mcp`，`GET /projects/item` 增量返回 `mcp`（不新增读路由）；
  零新增依赖、不写 profile、不接管连接（全局 MCP 仍全部连上，只收窄模型可见工具）。host 137 / client 184 项断言，`pnpm check` 全绿；
  **实机需重启该 profile 的 GUI**（host 加了 `agent/created` 监听与写路由）。

- **v0.25.2**（2026-11-06）：**左栏入口图标去掉选中加粗**（用户反馈「优化一下这个侧边栏 logo 的选中样式，当前选中的时候 logo 会加粗，把这个加粗去掉，和 dsh 其他的图标保持一致」）。
  左栏「工作台」「任务」两个入口的自绘图标原先按宿主传入的 `active` 把 `stroke-width` 从 1.3 提到 1.7——选中时反而比宿主自己的
  左栏图标（`dsw-icon-*-outline-regular`，16 viewBox / stroke 1）粗一档；现固定 `stroke-width: 1`（与宿主同 viewBox、同笔触），
  选中态只由宿主改颜色；`active` 仍随宿主传入（`data-active` 保留，便于调试与断言），但不再参与笔触计算。
  纯 client 样式变更：host / 路由 / 数据面零改动，client 探针补「选中 / 未选中笔触一致」断言。**刷新页面即可**。

- **v0.25.1**（2026-11-06）：**待办条目边框加深一档**（用户反馈「待办样式太淡了，看的不是很明显，边框颜色加深一点点」）。
  `.vibe-ws-todo` 边框由 `--dsw-alias-border-l1`（深色 fallback `#ffffff0f`）改为 `--dsw-alias-border-l2`（`#ffffff24`），
  浅色 / 深色主题都跟宿主变量走；纯样式变更，功能 / 契约 / 数据形状不变。**刷新页面即可**。

- **v0.25.0**（2026-11-06）：**工作台「＋ 新建待办」快捷录入（绑定当前项目）**（[0033](changes/0033-todo-quick-add.md)，R-33 / 路径 A + 默认值）。
  用户「给这个待办卡片添加一个按钮，用来创建新待办，自动绑定当前项目」。
  ①待办块头新增「＋ 新建待办」：就地录标题（回车 / 保存）→ 经组合根注入的 `onCreateTodo` 建一张 **backlog 任务**
  （复用 tasks 能力 create：`statusGroup:'backlog'` + `projectPath = 当前项目绝对路径` + `clientToken` 幂等）→ 成功后重拉详情、
  新待办立刻出现；②host 待办聚合增补 backlog 来源（`kind:'task'` / `statusGroup:'backlog'`），排序 backlog → 待复核 → 就绪 →
  决策 → 差异，`counts.todo` 为增量字段；backlog 只展示前 20 条（`hidden` 交代剩余，视图提示去任务面板）；
  ③新建待办**不会自动派给 DSH**（backlog 不进派单队列，D28 不变）；写的是本机任务库（D27），不写项目目录、不新增路由 / 存储；
  ④探针：host 聚合（backlog 进清单 / 上限 / 软删与完成态过滤）+ client（按钮 / 空标题不发请求 / POST 形状 / 成功重拉 /
  失败保留表单 / 超出上限提示）。**实机需重启该 profile 的 GUI**（host 待办聚合口径改了；只刷新页面会拿到旧读面）。

- **v0.24.1**（2026-11-06）：**工作台布局修订：待办移到右栏、插件事实收进设置页**（用户指定，纯 client View 排版，
  host / 路由 / 数据面零改动）。用户原话：「把红框的待办放到蓝框位置，然后原本蓝框位置的内容收到设置页面里面去」。
  ①工作台主页上排两栏改为左「项目状态（AI 维护）」+ 右「待办」——待办不再是下方整宽区块，与状态同排直接可见；
  ②原右栏「插件事实」（manifest 元信息：项目 id / 显示名称 / 模板 / 绝对路径 / 状态 / 创建时间 / 技能 / git /
  manifest 版本）整块移入「设置」页，放在「补齐差异」上方；③待办内容 / 排序 / 来源徽标不变（仍由 host
  `model/todos.js` 一处聚合）；设置页仍是全局入口（没选中项目时给提示、不发详情请求），只读口径 / 缺字段「—」/
  未纳管提示不变；④探针同步调整：主页不再断言插件事实、设置页断言事实。**刷新页面即可**。

- **v0.24.0**（2026-11-06）：**纳管内容冲突提示与覆盖授权**（[0031](changes/0031-conflict-overwrite.md)，R-31 / D35）。
  此前计划只判「存在」不读内容：同名但内容不同（含空文件）一律显示「跳过」，用户看不到冲突、也没有覆盖入口。
  ①`plan` 对同名且已存在的文件做只读比对——`lstat` 判类型，普通文件（≤1 MiB）读内容算 sha256，
  符号链接 / 目录标 `writable:false` 永不覆盖；事实拆成「内容一致（skip）/ 内容不一致（conflict）/ 非普通文件」；
  ②纳管预览新增「内容不一致（K）」区块：逐项勾选、默认不勾、不可覆盖项禁用，「确认补齐」文案随选择变化；
  设置页只读差异同步标出冲突数量与去处；③`apply` 新增可选 `overwrite: string[]` 白名单——服务端校验必须命中
  当前冲突集（否则 400 `INVALID_INPUT`），写前再核对现有内容哈希，对不上即跳过并警告（不覆盖用户没见过的内容）；
  ④摘要纳入冲突文件现有内容哈希（预览后文件被改，哪怕改成同大小，仍 `PLAN_STALE`）；⑤默认零覆盖与既有行为
  逐字一致（不传 `overwrite` = 现状），完成态与交接文案只在真的覆盖过时显示「（其中覆盖 K 个）」。
  host 120 项 / client 169 项断言，`pnpm check` 全绿。

- **v0.23.8**（2026-11-06）：**修复：纳管页填了「显示名称」就必然执行失败（`PLAN_STALE`）**（[0030](changes/0030-adopt-preview-display-name.md)，R-30）。
  用户截图：对已有的 Obsidian 插件项目点「确认补齐」→「纳管失败：目标目录或模板已变化，计划已过期」，日志区 `(暂无日志)`。
  根因是预览与执行的入参本来就不一样：预览 `GET /projects/item` 只带 `path / template / skills / mergeManifest`，
  `apply` 还带 `displayName`；目标目录没有 `vibe-studio.json` 时显示名称会进模板渲染与 manifest 内容哈希 → 计入计划摘要，
  于是预览摘要（显示名称 = 目录名）与执行重算的摘要（= 用户填的名字）必然不同，**填了就 100% `PLAN_STALE`**；
  校验发生在起任务前的同步预检里，所以没有任务、日志区也是空的。不填显示名称则一切正常——这也是探针一直没抓到的原因。
  ①`GET /projects/item` 增加只读查询参数 `displayName`（D20「预览与执行同一份输入」的口径补漏，路由仍 5 条）；
  ②client `fetchProjectDetail` 与纳管 `runScan` 透传表单值，预览与执行入参逐项对齐；
  ③预览里的「显示名称」终于等于用户填的内容；④摘要算法与 `PLAN_STALE` 护栏**不动**（目录 / 模板真的变了仍会拦）。
  探针补「同参数可直接 apply」与「预览不带而执行带仍 409」。**实机需重启该 profile 的 GUI**（host 改了读面）。

- **v0.23.7**（2026-11-05）：**修复：工作台把「manifest 未声明」误报成「技能没安装」**（[0029](changes/0029-project-skill-install-state.md)，R-28 修正）。
  用户截图指出：项目里 `.agents/skills/project-status` 明明已经装好、状态库也一直由它维护，
  工作台却提示「项目里还没有 project-status 技能（内容资产），状态库暂时没人维护」，还给了无用的「补齐技能」入口。
  根因是 v0.19.0 用 `manifest.skills` 的**声明**反推**安装**——副本可以手工补齐（本仓演示项目就是），两者不是一回事。
  ①host `model/skills.js` 新增 `detectInstalledSkills`：按模板 `skills.dir` 落点里的 `SKILL.md` 发现已安装副本
  （目录不存在 = 没装、读失败给 error、上限 100）；②`GET /projects/item` **增量返回** `skillsState: { dir, installed, error }`
  （不新增路由，沿用 D16 / D20 / D24 / D30）；③client **只认 host 的扫描结论**：确实没有副本才提示，
  扫描失败 / 未纳管 / 旧 host 缺字段一律按「未知」不提示（宁可少提示，也不误报）；
  ④演示项目的 `vibe-studio.json` 声明与副本对齐（`skills: ["project-modules","project-status"]`）。
  host 105 → **106** / client 160 → **161** 断言。**实机需重启该 profile 的 GUI**（host 改了读面）。

- **v0.23.6**（2026-11-05）：**功能图页视觉修订：详情卡固定底部可收起 + 设置入口只留看板页**（用户指定，不改数据面）。
  ①功能图页改成 `vibe-mod-shell` 的上下两段：上段 `.vibe-root` 仍是唯一滚动层（v0.23.5 约束不变），
  下段 `.vibe-mod-dock` 是**滚动层之外的兄弟节点**——看板上下滚动时，选中单元的详情
  （降级边界 / 硬约束 / 依赖 / 导出 / 别名）固定停在面板底部；②详情卡右上角加**收起 / 展开**按钮
  （`chevron-down` / `chevron-up`，收起后只留一行标题；展开后详情区自身超过 30vh 再滚），
  只影响展示、不重新请求；③工作台面板的「设置」入口改为**只在看板页显示**：`StudioFrame` 把
  `settings: page === PAGE_HOME` 传给 `PanelShell`，创建 / 纳管 / 项目工作台 / 功能图 / 设置页都不再出现；
  ④探针补结构断言：底部详情卡在滚动层之外、收起 / 展开、设置入口随页面出现 / 消失。
  client 159 → **160** 断言。**刷新页面即可**。

- **v0.23.5**（2026-11-05）：**修复：功能图页不能上下滚，下方卡片看不到**（[0028](changes/0028-project-module-graph.md) 实施缺陷，第三个装配点）。
  其他五页的根都是 `div.vibe-root > div.vibe-page`，`vibe-root` 才是 `overflow: hidden auto` +
  `flex: 1 1 auto; min-height: 0` 的**滚动层**（面板外壳自己不滚）；功能图页只返回了 `div.vibe-page`，
  内容一超高就被外壳裁掉 —— 既没有滚动条，下面的分组 / 选中详情 / 未登记清单也永远露不出来。
  ①补上 `.vibe-root` 外壳（顺带补 `.vibe-body` 间距，与工作台同构）；②探针补**根节点结构**断言：
  `renderPage(PAGE_MODULES)` / `(PAGE_WORKSPACE)` 的首个节点的 className 必须含 `vibe-root`；
  ③台账 `projects-client-views` 的 guard 加写「页面根必须是滚动容器」。client 158 → **159** 断言。**刷新页面即可**。

- **v0.23.4**（2026-11-05）：**修复：工作台的「功能图」按钮点了没反应**（[0028](changes/0028-project-module-graph.md) 实施缺陷，与 v0.23.3 同源）。
  `modules` 数据已经能拿到了、按钮也渲染出来了，但 `pages.js`（page id → 渲染的映射层）**没把 `onModules`
  中转给 `WorkspacePanel`** —— `onClick` 是 `undefined`，点下去静默无反应。
  ①`pages.js` 补上中转，并在文件头写死**接线纪律**：组合根 `pageProps` 新增的字段必须在这一层显式传下去；
  ②探针补**页面注册表路径**的断言（`renderPage(PAGE_WORKSPACE)` → 点入口 → 断言切页、
  `renderPage(PAGE_MODULES)` → 点返回 → 断言回工作台），此前都是直接渲染组件，正好绕开这一层；
  ③台账 `projects-client-pages` 补 `updatedIn` 与这条 guard。client 157 → **158** 断言。**刷新页面即可**。

- **v0.23.3**（2026-11-05）：**修复：工作台「功能图」入口永远显示「未登记」**（[0028](changes/0028-project-module-graph.md) 实施缺陷）。
  client Model 的详情归一化是**字段白名单**：v0.23.1 加了 `modules` / `modulesError` 读面，却没在
  `normalizeProjectDetail` 里把它们挑出来——host 明明返回了 33 条单元，视图永远拿到 `null`。
  ①新增 `normalizeProjectModules`（白名单 + 类型兜底：`units` 非数组按未登记、空数组按空台账）；
  ②`normalizeProjectDetail` 带出这两个字段；③补**回归断言**：从 host 原始载荷走一遍
  `normalizeProjectDetail → WorkspacePanel`，断言入口转 ready（原来只喂 detail 夹具，正好绕过这条链路）。
  只改 client 产物：**刷新页面即可**，host 无需重启。client 156 → **157** 断言。
  顺带把 `--emit-project` 的 `updatedAt` 从 committer 时间改成 **author 时间**（`%aI`）：
  `git commit --amend` 会刷新 committer 时间，否则派生物每次 amend 后又脏一次、永远追不平。

- **v0.23.2**（2026-11-05）：**功能台账的 exclude 契约 + 本仓纳为演示项目**（[0028](changes/0028-project-module-graph.md) 段后补）。
  ①项目台账新增**可选 `exclude`**（与 `owns` 同一套写法）：声明「不算功能代码」的路径（内容资产 / 生成物 / vendored 代码），
  既不进覆盖率分母也不进未登记清单——否则模板里的 `.mjs/.ts` 会把覆盖率压得像 bug；
  ②扫描跳过目录补 `lib`（构建产物，与 dist / build 同类）；
  ③`build-modules.mjs` 新增 `--emit-project`（唯一写盘路径，默认仍只读）：把插件台账**投影**成
  `.vibe-studio/modules.json`，`updatedAt` / `revision` 取 git 保证同一源码派生逐字节一致；
  ④**本仓自己纳为演示项目**：根目录加 `vibe-studio.json` + `.vibe-studio/{status,modules}.json`，
  工作台与功能图页有了一个真实（且非玩具）的样例：**33 个单元 / 89 个代码文件 / 覆盖率 93%**，
  未登记的 6 个正好是 `scripts/*.mjs`（门禁脚本，故意不排除，留作「未登记文件」的真实样例）。
  host 104 → **105** 断言。**实机需重启该 profile 的 GUI**。

- **v0.23.1**（2026-11-05）：**项目功能图 · 段二（渲染）**（[0028](changes/0028-project-module-graph.md)，
  `R-29` 后半，至此 `R-29` 完成）。工作台主页新增「功能图 · N 个单元 · 覆盖率 X%」入口 → 二级页 `modules`：
  按 **side（host → client）→ capability** 分栏分组、组内按 `role` 排序（entry / service 在前，ui 在后）；
  单元卡显示 `whenToUse` + 徽标（角色 / stub）+ **被依赖 N**（不画连线，提案 Q2 = A）；点卡看降级边界 /
  硬约束 / 依赖 / 导出。顶部统计条（单元 / 依赖 / stub）+ **覆盖率** + 新鲜度（超 14 天标「可能过期」，
  与状态库同口径）；页尾列**未覆盖文件**与台账小问题（`dependsOn` 悬空等）。
  三态齐全：未初始化（教跑技能 `project-modules`，不报错）/ 坏文件（只给 `modulesError` + 修法）/
  正常；读取失败与工作台共用同一套错误态。`kernel/ui.js` 新增 `graph` 图标。client 探针 146 → **156** 断言；
  **实机需重启该 profile 的 GUI** 才能看到功能图页。

- **v0.23.0**（2026-11-05）：**项目功能图 · 段一（数据面 + 内容资产技能）**（[0028](changes/0028-project-module-graph.md)，
  `R-29` 前半）。项目内新增 `.vibe-studio/modules.json`（`schema: 1`：功能单元 / `whenToUse` / 依赖 / `owns`），
  由技能 **`project-modules`** 维护、**插件只读**（D30 同模式，两个模板都适用）；`GET /projects/item`
  **增量返回** `modules` / `modulesError`（不新增路由），沿用同一条降级语义——缺文件 = 未初始化（不是错误）、
  坏文件 / 不支持的 schema 只给人话错误、单条单元非法只跳过那条、`dependsOn` 悬空只提示。
  **只读覆盖率**（提案 Q1 = B）：host 扫项目目录里的代码文件，按 `owns`（`dir/**` / `dir/*.js` / 精确路径）
  与 `entry` 匹配，回「多少文件还没归到功能单元」——扫描不跟随符号链接、跳过依赖 / 产物目录、
  上限 3000 文件 / 深度 10（超限 `truncated` 降级）、未覆盖清单最多 30 条，且**覆盖率不参与任何判定**。
  台账不参与「是否被管理」（锚点仍是 `vibe-studio.json`）。host 探针 96 → **104** 断言；
  台账 33 条单元 / 81 文件。段二（功能图页面）待做；**实机需重启该 profile 的 GUI 后 curl 验新字段**。

- **v0.22.0**（2026-11-05）：**文档闸门级 3**（[0027](changes/0027-doc-gate-level-3.md)，
  工程底座、不占 `R` 号、**零运行行为变更、无需重启 GUI**）。把三处「只能靠自觉」变成数字：
  ①**豁免留痕**——`--allow` 必须带理由（`--allow=<理由>`），且「只改源码没同步文档」的提交必须在
  commit message 里带 `allow=<理由>`（回溯审计，自举基线，不用硬编码 sha）；
  ②**台账检索自测**——新增零依赖 `scripts/eval-modules.mjs` + `docs/modules/retrieval.json`（24 条用例，
  query 写成"一句真实的活"），按 `whenToUse` / `keywords` / `exports` / `id` 加权 + 角色权重排序，
  输出 hit@1 / hit@3，**低于基线即红（棘轮）**；实测 hit@1 **24/24**，过程中还揪出两处 `whenToUse`
  措辞缺口（`store-paths` 没写"数据目录"、`tasks-client-views` 没写"派单进度条 / 暂停按钮"）；
  ③**详解覆盖棘轮**——`detail` 指向的 md 必须存在，条数不得低于基线（当前 3）。

- **v0.21.0**（2026-11-05）：**文档闸门级 2 + 头部流水迁移**（[0026](changes/0026-doc-gate-level-2.md)，
  工程底座、不占 `R` 号、**零运行行为变更、无需重启 GUI**）。`pnpm check` 从「七环 / 五检」升到**八件事**：
  ①**提案状态一致**（每个提案必须登记在 `docs/changes/README.md`，且 frontmatter 的 `status` 与索引行一致）；
  ②**能力精确配对**（改了 `src/{host,client}/capabilities/<能力>/**` → 台账里该能力的条目必须同变更变化，
  至少 bump `updatedIn`，堵住"碰一下 README 就绿"）；③**易变计数禁令**（断言条数 / 台账条数只属于脚本输出，
  只有 README「版本历史」可写历史数字）；+ 台账侧三条不变量（`entry` 必须在 `owns` 内、`constraints`
  只能引用 mainline 里真实存在的 `INV-n` / `Dn`、`level: full` 必须带 `exports` + `keywords≥2` + `updatedIn`）。
  **头部流水一次性迁移**：`AGENTS.md` 26 → 0 行、`mainline.md` 14 → 1、`structure.md` 21 → 1、`roadmap.md` 38 → 3
  （净 **-205 行**），四份预算统一下调到目标 5 行——版本历史此后只写在本文「版本历史」一处。

- **v0.20.0**（2026-11-05）：**开发循环第二步：功能台账与文档闸门级 1**（[0025](changes/0025-module-ledger-and-doc-gates.md)，
  工程底座、不占 `R` 号、**零运行行为变更**）。新增 `docs/modules/index.json`（`schema: 1`，27 条功能单元：
  `whenToUse` 写成"什么时候用"、`role` 排序、`constraints` 红线、`owns` 归属）+ 4 条 full 详解
  （`session-bridge` / `page-registry` / `task-store` 等高频条目）+ `scripts/build-modules.mjs`：
  **`src/**/*.js` 每个文件必须恰好被一条单元覆盖，漏登记即 `pnpm check` 变红**（承重，非装饰），
  `--json` 供渲染 / 工具消费；闸门级 1 新增**头部版本流水棘轮**（mainline / structure / roadmap 只许持平或下降，
  目标 5 行，版本历史统一进本文「版本历史」）。级 2（能力精确配对 / 断言计数单一化）按提案 §4.2 暂缓。
  配套：开发循环三技能（`vibe-studio-modules` / `ship` / `docs`）+ 设计定稿 [`docs/dev-loop-skills.md`](dev-loop-skills.md)（`D31`）。
  host / client / 路由 / 存储零改动，**无需重启 GUI**；`pnpm check` 全绿（host 96 / client 146 项断言不变）。

- **v0.19.2**（2026-11-05）：**补齐差异移入设置页（R-28 修正 2）**——用户截图指定「将补齐差异这个模块移到设置按钮
  点开的页面里面，不要在外面展示」→ 写 [0024](changes/0024-settings-page-diff.md)（路径 A / B / C 对比）并按 A 实施。
  client：面板左下角「设置」按钮从 v0.14.0 的占位变成真入口（`PanelSettingsButton` 接 `onClick`，缺省空实现），
  点击切到 `settings` 设置页；主页删掉「补齐差异」区块与 `diffSummaryTextOf`，`WorkspaceDiffPanel` →
  `WorkspaceSettingsPanel`（标题「设置」：无项目时提示「先在项目卡打开项目」且不发请求；有项目时显示最近选中项目的
  只读补齐差异 + 「去纳管子页补齐」，可刷新 / 返回工作台）；两页共用同一份 detail，切页不重复请求。
  host / 路由 / 状态库 / 待办口径 / 任务契约零改动；host 探针 **96** 项不变、client 探针 **146** 项，`pnpm check` 全绿。
  **实机需用户重启该 profile 的 GUI 后按提案 §8 验收。**

- **v0.19.1**（2026-11-05）：**工作台去掉页内 tab（R-28 修正）**——用户截图指定「工作台不要用这个 tab 分，
  只有一个主页，然后其他的内容由按钮点击跳转，待办直接显示在主页」→ 写 [0023](changes/0023-workspace-single-page.md)
  （路径 A / B / C 对比）并按路径 A 实施。
  client：`workspace-panel.js` 去掉 `WORKSPACE_TABS` / `WorkspaceTabs`，`WorkspacePanel` 改为单页
  （状态 / 事实两栏 → 待办直接铺开 → 差异摘要 + 「查看差异」按钮）；新增 `WorkspaceDiffPanel` 作为
  `workspace-diff` 子页（返回工作台 / 刷新 / 去纳管子页补齐）；两页共用同一个 `useProjectDetail`，
  切页不重复请求；`theme.js` 删 tab 样式、加区块标题 / 差异摘要样式；`app.js` 加 `goWorkspaceDiff` / `backToWorkspace`。
  host / 路由 / 状态库 / 待办口径 / 任务契约零改动；host 探针 **96** 项不变、client 探针 **145** 项（断言重排），
  `pnpm check` 全绿。**实机需用户重启该 profile 的 GUI 后按提案 §8 验收。**

- **v0.19.0**（2026-11-05）：**项目工作台（R-28）**——用户讨论「由 AI 维护一个数据库、插件读取显示 + 统一待办清单 + 差异收进子页」→
  写 [0022](changes/0022-project-workspace.md)（路径 A / B / C / D 对比），用户「开工」后按路径 A + §9 默认值实施。
  host：新增 `model/status.js`（只读解析项目内 `.vibe-studio/status.json`，逐字段归一化，坏文件只给 `statusError`）与
  `model/todos.js`（待办单一聚合：任务待复核 / 就绪 + 差异 + 未决决策，固定排序）；`GET /projects/item` 增量返回
  `status` / `statusError` / `todos` / `todosError`（**不新增路由**，projects 仍 6 + alias 4）；任务读面由组合根注入
  `readTasks`（projects 不 import tasks 目录），缺 / 读失败时只降级任务项。
  assets：新增内置技能 `project-status`（状态库契约 + 写入纪律，两个模板都适用）。
  client：页面 id `detail` → `workspace`，`DetailPanel` → `WorkspacePanel`（页内三 tab + 状态块 + 待办清单 + 差异区），
  `model/project-status.js` 只做展示口径（健康度徽标 / 相对时间 / 新鲜度 / 待办文案），纳管向导新增 `prefill`，
  创建页默认勾选 `project-status`（技能目录里有时才预选）。
  `scripts/probe-host.mjs` 88 → **96** 项、`scripts/probe-client.mjs` 139 → **145** 项，`pnpm check` 全绿。
  **实机需用户重启该 profile 的 GUI 后按提案 §8 验收。**

- **v0.18.0**（2026-11-05）：**任务独立左栏入口（R-27）**——用户讨论项目工作台时指定「把任务页面搬到左侧边栏，工作台只保留项目相关内容」→
  写 [0021](changes/0021-task-panel-sidebar.md)（路径 A / B / C 对比），用户「按默认」后实施。
  client 新增第二对座位：左栏 `sidebar.panellist` 入口 `vibe-studio-tasks` + 同名 `main` 面板，工作台保留 `vibe-studio`；
  `TasksPanel` 作为独立装配根（项目清单经 `useDashboard` 读 `GET /projects`、`openSession` 复用 uiWorkspace 适配），
  任务看板内容 / 请求 / 存储零改动。能力注册表新增 `panel` 字段与 `capabilitiesForPanel`，`CapabilityNav` 在单能力面板隐藏；
  抽出 `PanelShell`（工作台带设置占位、任务面板不带）；新增任务入口图标。host / 路由 / 存储 / 派单零改动。
  `scripts/probe-client.mjs` 138 → **139** 项（双面板座位 / 能力过滤 / 任务面板独立与设置隔离），`pnpm check` 全绿。
  **实机需用户重启该 profile 的 GUI 后按提案 §8 验收。**

- **v0.17.0**（2026-11-05）：**任务自动派单与复核回流（R-26）**——用户讨论「插件监测就绪 / 进行中的内容，
  运行中的会话数未超设定值（默认 3）就把任务交给新会话、执行完转待复核由人确认」→ 写
  [0020](changes/0020-task-auto-dispatch.md)（路径 A：host 调度器），用户「按你默认的来」后实施。
  host 新增 `kernel/session.js`（会话桥：create + prompt + list + 会话事件订阅；R-11 交接改为薄封装）与
  `tasks/controller/dispatcher.js`（就绪队列 / 并发上限 / 同项目互斥 / 失败退避 / 暂停 / 30s 对账 / 事件回流）、
  `tasks/controller/tracker.js`、`tasks/model/task-brief.js` 与 `applyTaskDispatch` / `applyTaskReview`；
  tasks 路由 7 → **9**（`handoff` / `dispatch`），`list` 增量 `dispatch` 元信息；新增 7 个错误码；
  `Config` 增 `autoDispatch`（默认开）/ `maxRunningSessions`（1..10，默认 3，volatile 即时生效）。
  完成判定 = 该会话首个 `turn/end`（`api-session/status` 兜底 + `list()` 对账补偿），任务自动转「待复核」并记
  `reason.kind`；「已完成」仍由人工确认；INV-5 增「任务库自动化」例外（D28）。client 增页头派单条 / 暂停 /
  「已派单」标记 / 抽屉派单与会话小节 / 5s 轮询（`document.hidden` 跳过）/ 派单错误码提示。
  **零数据迁移**（复用预留的 `sessionIds`，`schema` 仍 1）。`scripts/probe-host.mjs` 73 → **88** 项、
  `scripts/probe-client.mjs` 124 → **138** 项，`pnpm check` 全绿。**实机需用户重启该 profile 的 GUI 后按提案 §8.4 验收。**

- **v0.16.2**（2026-11-05）：**任务卡拖拽改状态（R-22 交互修正）**——用户截图指定「去掉红框的下拉框，改成直接通过拖动实现修改状态」，
  按 [0019](changes/0019-task-drag-and-drop.md) 路径 A 实施：卡片去掉 `vibe-task-move` 状态下拉、整卡 `draggable`，
  列作为放置目标（dragover / drop 高亮），板级持 `draggingId` / `dragOverColumn`，drop 复用既有 `move`（带 revision，409 自动重拉）；
  抽屉里的「状态」下拉保留为键盘 / 无障碍入口。纯 client 交互变更，host / 存储 / 路由 / 数据结构零改动。
  `scripts/probe-client.mjs` 123 → **124** 项（拖拽事件模拟覆盖 move / 409 / 写失败），`pnpm check` 全绿。
  **实机需用户重启该 profile 的 GUI 后验证拖拽手感与高亮。**

- **v0.16.1**（2026-11-05）：**任务看板拉满可用高度（R-22 布局修正）**——用户截图指定「把看板（红框）拉长到蓝框」，
  按 [0018](changes/0018-task-board-fill-height.md) 路径 A 实施：任务页改为 flex 高度链（`vibe-root` → `vibe-page` →
  `vibe-body` → `vibe-board`），列等高拉伸、列内新增 `vibe-board-col-body` 独立滚动，看板下缘贴近面板内容区底部
  （设置按钮上方）；纯布局变更，host 零改动、projects 四页零改动。`scripts/probe-client.mjs` 122 → **123** 项
  （列内容区 / 布局锚点），`pnpm check` 全绿。**实机需用户重启该 profile 的 GUI 后看效果。**

- **v0.16.0**（2026-11-05）：**任务看板 P1（R-22，第一个新能力）**——用户「开始实施」，按 [0017](changes/0017-task-board-p1.md)
  路径 A + A1 + §9 默认值实施。host 新增 `src/host/capabilities/tasks/**`（Task / Activity 领域模型、本地 JSON 分域存储
  `<DSH_HOME>/storages/dsh-vibe-studio/tasks/tasks.v1.json`（原子写 / 坏文件备份 / mtime 并发防护 / 写链串行）、
  7 条 canonical 路由（list / item / create / update / move / delete / restore，无 alias）、活动审计上限 2000、软删除 + 恢复、
  revision 冲突 409）；`kernel/store.js` 增 `domainPathOf`、`kernel/paths.js` 收编绝对路径校验、`kernel/http.js` 增
  `TASK_REVISION_CONFLICT` / `STORE_STALE` / `STORE_UNAVAILABLE`；任务 CRUD 是同步短写、**不进 job 表**（D27）。
  client 新增 `capabilities/tasks/**`（看板 / 列 / 卡片 / 列内草稿 / 筛选 / 详情抽屉）与 kernel 共享层
  `capabilities.js`（能力导航）/ `theme.js`（单标签样式注入 + 基础块）/ `ui.js`（通用组件上移），工作台壳顶新增
  「项目 / 任务」能力导航；projects 四页行为 / 数据形状 / 路由不变。`scripts/probe-host.mjs` 61 → **73** 项、
  `scripts/probe-client.mjs` 96 → **122** 项，`pnpm check` 全绿。**实机验收需用户重启该 profile 的 GUI 后按提案 §8.4 走一遍。**

- **v0.15.0**（2026-11-05）：**R-21 内核接缝（路径 B）**——用户选定路径 B 后按 [0016](changes/0016-capability-kernel-p0.md) 实施：
  目录改为 **kernel + capabilities 纵切**（host：`src/host/kernel/**` + `src/host/capabilities/projects/**`；
  client：`src/client/kernel/**` + `src/client/capabilities/projects/**`，页面走 kernel 页面注册表，组合根不再有 if/else 链）；
  新增 **canonical 路由** `/dsh-vibe-studio/projects/...`（`/projects`、`/projects/item`、`/projects/operations/plan|apply`、
  `/projects/jobs`、`/projects/jobs/cancel`），**旧 5 条插件级 URL 作 alias 长期保留**；operation 注册表替代 `action/kind` 联合，
  `jobId` 带能力前缀（`projects:plan-<uuid>`）；按默认不做存储分域 / 配置嵌套 / events·session 空模块（提案 §4.2.5）。
  **行为零变化**：面板 UI / 数据形状 / 配置 / 存储路径不变。`scripts/probe-host.mjs` 54 → **61** 项（canonical / alias parity、
  operation 注册表、jobId 前缀），`scripts/probe-client.mjs` 94 → **96** 项（页面注册表），`pnpm check` 全绿。
  **实机验收需用户重启该 profile 的 GUI 后按提案 §8 走一遍。**

- **v0.14.0**（2026-11-05）：**入口合并 + 面板左下角设置占位（R-20）**——用户指定「将 新建项目、纳管已有项目
  两个按钮合并为一个 新建项目按钮，然后在左下角加一个设置按钮（暂时只是占位，不添加内容）」，
  并用截图圈定「左下角」= **工作台面板内容区左下角**；按 AGENTS.md §2 第 9 条豁免项直接实施，提案见
  [0015](changes/0015-merged-entry-and-settings-placeholder.md)。主页页头与空态都只保留一个
  **新建项目**按钮；创建子页 / 纳管子页页头新增**模式切换**（「新建项目 | 纳管已有项目」），
  纳管能力仍一键可达（切页即重置对应向导，两套向导本体不变）。组合根新增 `StudioFrame` 外壳
  （`.vibe-shell` 撑满 main 列），把**设置**占位按钮绝对定位在面板内容区左下角：齿轮 + 「设置」、
  四个子页常驻、不随内容滚动，**点击不打开任何内容**（不读写配置、不新增路由、不占宿主座位）。
  **host 零改动**（路由仍 5 条、数据形状不变）；client 新增 `PageSwitch` / `PanelSettingsButton` /
  `StudioFrame` 与 `.vibe-switch*` / `.vibe-settings-*` 样式（全部走 DSH 设计令牌），
  `app.js` 改为四页统一套外壳并互传 `onAdopt` / `onCreate`；
  `scripts/probe-client.mjs` 90 → **94** 项（主页按钮清单 / 面板左下角占位 / 子页保留占位 / 模式切换来回），
  host 54 项不变，`pnpm check` 全绿。**实机验收需用户重启该 profile 的 GUI 后按提案 §8 走一遍。**

- **v0.13.0**（2026-11-05）：**项目详情子页（R-12）**——主页项目卡改为可点（鼠标 / Enter / 空格）→
  面板内「项目详情」子页：manifest 元信息（id / 显示名 / 模板 / 绝对路径 / 状态 / 创建时间 / 技能 / git 与 hook / schema）+
  **只读**补齐差异预览（复用 `GET /project?path=` 的 adopt 计划：补齐 / 跳过统计、文件树、manifest 与 git 动作、
  计划摘要、警告）；「刷新」重新只读拉取，「去纳管子页补齐」只预填路径并切页，「返回看板」回主页。
  **host 零改动**（路由仍 5 条、`GET /project` 形状不变、详情页不写盘，写盘仍在纳管子页确认补齐）。
  新增 client `model/project-detail.js`（详情归一化从 `adopt-form.js` 迁出并扩展 manifest 字段）、
  `viewmodel/use-project-detail.js`、`view/detail-panel.js`；`ProjectCard` 整卡可点；`app.js` 加 `PAGE_DETAIL` 分支。
  读取失败给错误态 + 重试；plan 不可用（目录在扫描目录之外等）时展示 host warning、元信息仍可读。
  `scripts/probe-client.mjs` 82 → **90** 项（第 21 节），host 54 项不变，`pnpm check` 全绿。
  提案 [0014](changes/0014-project-detail-page.md)；**实机验收需用户重启该 profile 的 GUI 后按提案 §8 走一遍。**

- **v0.12.0**（2026-11-05）：**会话交接（R-11）**——执行结束后由 host 建绑定项目目录的独立 DSH 会话并投递
  结构化交接，客户端成功后自动跳转（提案 [0013](changes/0013-session-handover.md)，路径 A + §9 默认值）。
  host 侧：新增 `src/host/model/handover.js`（成功 / 失败交接文案，纯函数）与
  `src/host/controller/session-handover.js`（`ctx.sessionController.create({ cwd })` + `prompt`，15s 超时，
  异常 / 缺服务一律降级为 `handover.delivered=false`，**不改判任务终态**）；`operations.run` 在 apply 成功 / 失败
  收尾各投递一次，`job-table` 的 `state` 增加只读 `handover` 字段，`applyPlan` 收集 git 原始 stderr 诊断。
  client 侧：新增 `src/client/model/handover.js`，两个向导在终态自动调 `ctx.uiWorkspace.openSession`
  （只跳一次），完成 / 失败态显示交接提示与「打开交接会话」按钮；`dsh.client.inject` 增
  `@deepseek-ai/dsh-client-ui-workspace`。`plan` / 取消不交接；缺 `uiWorkspace` 时显示兜底文案。
  `scripts/probe-host.mjs` 54 项（+6）、`scripts/probe-client.mjs` 82 项（+4）断言，`pnpm check` 全绿。
  **实机验收需用户重启该 profile 的 GUI 后按提案 0013 §8 走一遍。**

- **v0.11.2**（2026-11-04）：**主页副标题改为 vibe coding 项目**（R-19；用户指定「把下面的 DSH 插件 /
  Obsidian 插件项目 这些字改成 vibe coding 项目」，按 AGENTS.md §2 第 9 条豁免项直接实施，提案见
  [docs/changes/0012](changes/0012-subtitle-vibe-coding.md)）。`src/client/view/dashboard-panel.js` 的
  `p.vibe-subtitle` 改为「看见、创建、纳管由 Vibe Studio 管理的 **vibe coding 项目**。」——页头不再把工作台
  能力窄化成两类模板（模板清单 / 下拉、卡片、空态、创建 / 纳管子页文案均不变，能力事实以模板下拉为准）。
  纯文案变更：host 48 / client 78 项断言不变（副标题不是断言对象），`pnpm check` 全绿。
  **实机看主页副标题即见（需重启该 profile 的 GUI）。**

- **v0.11.1**（2026-11-04）：**主页页标题改为 Vibe Studio**（R-18；用户把主页页头圈出来指定「更改这个标题，
  显示为 Vibe Studio」，按 AGENTS.md §2 第 9 条豁免项直接实施，提案见
  [docs/changes/0011](changes/0011-vibe-studio-title.md)）。`src/client/view/dashboard-panel.js` 的
  `h2.vibe-title` 文案由「项目看板」改为「Vibe Studio」，与产品名 / 副标题（"由 Vibe Studio 管理"）一致；
  **左栏入口仍「工作台」**，创建子页「新建项目」/ 纳管子页「纳管已有项目」标题、按钮、卡片、路由与数据形状均不变。
  纯文案变更：`scripts/probe-client.mjs` 新增 `titleOf`，把 3 处标题断言从"渲染文本包含"改为按 `.vibe-title`
  **精确断言**（避免副标题里也含 "Vibe Studio" 造成假通过），断言总数仍 78 项、host 48 项不变；
  `pnpm check` 全绿。**实机看主页页头即见（需重启该 profile 的 GUI）。**

- **v0.11.0**（2026-11-04）：**面板 UI 统一为 DSH 风格**（R-17；用户指定「参考 DSH 的 UI，把插件前端改成
  DSH 风格一致」，按 AGENTS.md §2 第 9 条豁免项直接实施，提案见
  [docs/changes/0010](changes/0010-dsh-ui-style.md)）。纯样式变更：`src/client/view/theme.js`
  从内联样式对象改为**插件私有样式表 + DSH 设计令牌**——注入一张 `<style data-dsh-vibe-studio-style>`
  （幂等、document 缺失时静默跳过、失败不影响功能），类名统一 `vibe-*`；颜色 / 圆角 / 字体全部消费宿主
  `--dsw-alias-*` / `--dsw-radius-*` / `--dsh-font-family-code-default` 等变量并带深色 fallback，
  跟随宿主浅色 / 深色主题自动切换。6 个 view 文件（`theme.js` / `components.js` / `dashboard-panel.js` /
  `create-panel.js` / `adopt-panel.js` / `settings-card.js`）全部改用类名，`app.js` 仅去掉已删除的
  `styles` 导出；规格对齐 DSH「插件」页（页标题 20/28、副标题 13/20、内容最大宽 960、页顶 28px；卡片圆角 20 +
  `settings-card-fill`；按钮 / 输入框高 32 / 圆角 12，主按钮白底反色、次按钮 0.5px 描边 + hover；徽标高 18 /
  字号 10 胶囊；步骤指示改分段控件；文件树 / 日志用 `markdown-code-block` 底；空态 / 错误 / 警告沿用 DSH
  状态色 `color-mix` 叠色）。不引第三方 CSS / 图标包 / UI 组件包（INV-4 零依赖），功能、契约、路由、数据形状
  与探针断言数（host 48 / client 78）全部不变；`pnpm check` 全绿。

- **v0.10.0**（2026-11-04）：**projectParent 配置入口**（R-16；用户指定「添加一个配置项目父目录
  （config.projectParent）的入口，入口放在插件启用页面」，按 AGENTS.md §2 第 9 条豁免项直接实施，
  提案见 [docs/changes/0009](changes/0009-project-parent-entry.md)）。host 入口
  `src/index.js` 导出 `Config`（`projectParent: z.string().volatile()`，`createRequire` 软取宿主自带的
  `@deepseek-ai/schemastery`、取不到则降级为无 `Config`），并在可选 `settings` 服务里声明
  `configure({auto:false})`（本插件自带配置页面）；`normalizeConfig` 改为每次读最新值的 getter，
  所以保存后**下一次 `/projects` 就按新目录扫描**、无需重启 GUI。client 新增
  `model/settings-form.js`（取值 / 绝对路径校验 / set 与 unset 写操作）与
  `view/settings-card.js`（加载 / 不可用 / 就绪三态；保存 / 清除 / 反馈），由 `app.js` 在
  `plugins.bundle.config` 注册（key = bundle 包名 `dsh-vibe-studio`，`whileServed` 只在宿主暴露
  命名空间时出现），经 `ctx.configForms` 读写 profile 的 `config.projectParent`（写盘与重载由
  DSH 设置服务 / 配置编辑器负责，不新增私有配置文件与路由）；主页空态 / 创建 / 纳管的
  「没配目录」提示改为指向该入口。`@deepseek-ai/schemastery` 以 `peerDependencies` 声明（宿主提供、
  不打包，INV-4 例外 / D21）。host 探针 48 项、client 探针 78 项断言；
  **实机验收待用户重启该 profile 的 GUI 后按提案 0009 §8 走一遍**。

- **v0.9.0**（2026-11-04）：**skills 选择与复制**（R-4；用户指定「创建 / 纳管时能加 skills」并选定路径 A +
  纳管 **B 加强版**，提案见 [docs/changes/0008](changes/0008-skills-catalog.md)）。新增内容资产
  `src/assets/skills/`（vendor 4 个 Obsidian 技能，排除 `data/cache` / `node_modules`）+ `catalog.json`
  （名称 / 说明从 `SKILL.md` frontmatter 读）；新增 `src/host/model/skills.js`（目录解析 / frontmatter /
  文件展开），`plan` 把所选技能展开成文件计划并生成 `.dsh/skills/<id> -> ../../skills/<id>` 相对链接
  （模板声明；DSH 模板落 `.agents/skills/`），摘要覆盖技能文件与链接；`apply` 零覆盖复制、建链失败降级；
  `GET /projects` 新增只读 `skills`，`GET /project` 支持 `template` / `skills` / `mergeManifest` 查询参数
  （预览与执行同一摘要口径）。纳管已有 manifest 默认 `skip`（只补目录 + 警告），勾选「同时合并 manifest.skills」
  才标 `update` 合并（D19）。创建 / 纳管子页新增**技能多选**，纳管预览新增合并开关。host 探针 44 项、
  client 探针 73 项断言；**实机验收待用户重启该 profile 的 GUI 后按提案 0008 §8 走一遍**。

- **v0.8.0**（2026-11-04）：**多模板（DSH 插件 / Obsidian 插件）**（R-3；用户指定新增模板并选定路径 A + 默认值，
  提案见 [docs/changes/0007](changes/0007-multi-template-engine.md)）。模板目录新增 `template.json` 元数据
  （label / description / 变量默认值 / skills 落点；引擎读取但**不安装**进项目，D18），引擎新增通用派生变量
  （className / version / minAppVersion / author / description / isDesktopOnly / 年份 / 日期 / main.js 段落），
  `plan` 多输出 `templateLabel`；新增 **obsidian-plugin** 模板（从 `obsidian-plugin/skills/plugin-scaffold` 移植：
  manifest / tsconfig / esbuild / eslint / 提交检查 / 技能接入脚本 / docs 骨架，机械改名为 `<token>` 与
  `_gitignore` / `AGENTS.md.tpl`）。`GET /projects` 新增只读 `templates` 字段（路由集合仍 5 条，D16 风格）；
  创建子页与纳管子页新增**模板下拉**。host 探针 35 项、client 探针 65 项断言；**实机验收待用户重启该 profile 的
  GUI 后按提案 0007 §8 走一遍**。

- **v0.7.1**（2026-11-04）：**创建 / 纳管的项目显示在工作台主页**（R-15；用户当轮指定，按 AGENTS.md §2 第 9 条
  豁免项直接实施，路径记录见 [docs/changes/0006](changes/0006-recent-projects.md)）。新增 host 侧
  **最近项目缓存**（`~/.dsh/storages/dsh-vibe-studio/recent.json`，`DSH_HOME` 优先；本机缓存、不入库、可重建）：
  `apply` 成功后记录目标目录，`GET /projects` 合并缓存并以 `recent: true` 标注——**没配 `config.projectParent`
  或项目不在扫描目录下时，主页也能看见刚创建 / 纳管的项目**；每条仍要求读到合法 `vibe-studio.json` 才进清单
  （INV-10），manifest 缺失即从缓存清掉；同一项目与扫描结果去重。client 侧：主页卡片加「最近」标记、元信息行
  说明"下面是最近创建 / 纳管的项目"、创建 / 纳管完成回到主页时给完成提示；未配目录的空态补一句「纳管」引导。
  host 探针 31 项、client 探针 61 项断言。

- **v0.7.0**（2026-11-04）：**纳管子页落地**（R-10；用户当轮指定「接着做 R10」，按 AGENTS.md §2 第 9 条豁免项直接实施，
  路径记录见 [docs/changes/0005](changes/0005-adopt-page.md)）。`GET /dsh-vibe-studio/projects` 的响应新增
  **`candidates`**（扫描目录里没有 `vibe-studio.json` 的既有目录，只作纳管选择列表，不构成第二份清单，INV-10）；
  面板「纳管已有项目」进入纳管子页：候选目录点选或手填绝对路径 → **差异预览**（只读 `GET /project?path=`：
  归属 / 模板 / 将写入与跳过的文件树 / manifest / git / 计划摘要）→ **确认补齐**（`apply` + `kind:"adopt"`，
  带同一份摘要与 `createdAt`）→ 逐行日志 + 取消 → 完成态；已有文件一律零覆盖，仅补缺失项与 manifest（INV-5）。
  预览阶段零写请求；目录名非法 / 模板缺失导致的「无法生成计划」与 `PLAN_STALE` 都有明确失败态。
  重构：创建 / 纳管共用的任务轮询抽到 `viewmodel/job-tracker.js`（两页不再各写一套）；client 探针 57 项、
  host 探针 27 项。纳管后的会话交接仍是 R-11；实机验收待用户重启该 profile 的 GUI 后按提案 §8 走一遍。

- **v0.6.0**（2026-11-04）：**创建子页落地**（R-9；用户当轮指定「接着做 R9」，按 AGENTS.md §2 第 9 条豁免项直接实施，路径记录见
  [docs/changes/0004](changes/0004-create-page.md)）。面板内新增「新建项目」子页：填表（项目名称 / 显示名称 / 目标位置 /
  是否启用 git）→ **计划预览**（目标目录、模板、将写入与跳过的文件树、manifest、git 动作、计划摘要）→
  **确认执行**（带 `planDigest` + `createdAt`，`PLAN_STALE` 时回到填表）→ 逐行日志 + 取消 → 完成态；失败态原样展示 host 文案
  并按 code 给下一步提示。表单只提示必填项，格式 / 路径 / 目录占用一律由引擎判定（INV-1）；只有用户点击才发写请求（INV-5）；
  任务走 `jobId` 轮询与 400 行滚动日志（INV-6）。**结构迁移**：`src/client.js` 单文件拆为 `src/client/{model,viewmodel,view}/**`
  + `src/client/app.js`，由 `scripts/build-client.mjs` 零依赖拼装成 `lib/client.js`（`exports.client` 改指产物，产物随源码提交），
  `scripts/probe-client.mjs` 扩到 43 项断言（含创建全流程与取消）。纳管子页仍是 R-10。

- **v0.5.0**（2026-11-04）：**主页看板落地**（R-8；用户当轮指定「继续做主页看板」，按 AGENTS.md §2 第 9 条豁免项直接实施，提案记录见
  [docs/changes/0003](changes/0003-home-dashboard.md)）。client 半身（`src/client.js`，仍是手写单文件过渡态）注册两处座位：
  左栏 `sidebar.panellist` 的「工作台」入口（id `vibe-studio`，label 用 thunk）与 `main` 的同名 key 面板；
  面板含项目卡片（显示名 / 模板与 id / 绝对路径 / 状态徽标）、「没配扫描目录」与「还没有被管理的项目」两种空态、
  读取失败的降级错误态与「重试」、「刷新」，以及**新建项目 / 纳管已有项目**两个入口按钮（向导本体在 R-9 / R-10，
  当前点击给出说明）。数据只经 `GET /dsh-vibe-studio/projects` 只读获取（INV-2 / INV-5）；缺 `slots` 服务静默降级、
  异常只记 warn（INV-3）。新增 `scripts/probe-client.mjs`（26 项断言，含假 React 渲染）纳入 `pnpm check`。

- **v0.4.0**（2026-11-04）：host 数据面与脚手架引擎落地（提案 0002，路径 A）。5 条 exact 路由
  `projects` / `project` / `run`（`plan` / `apply`）/ `state` / `cancel`；内存任务表（单并发、
  逐行日志上界、取消、终态）；统一错误信封；项目锚点 `vibe-studio.json` 与发现；
  模板渲染（占位符 + 下划线隐藏文件映射）+ 计划摘要比对 + 零覆盖执行 + 幂等；
  git init 与提交前 hook 经 `ctx.subprocess`，缺服务降级；随插件分发 `dsh-plugin` 模板；
  `scripts/probe-host.mjs`（24 项断言）纳入 `pnpm check`。**仍无面板 UI**；
  **实机闭环验收通过**（重启 desktop profile GUI 后：`projects` 200、`plan` 零写入、
  `apply` 落 7 文件 + `git init` + hook、纳管零覆盖且幂等、错误码稳定）。实机首测曾修复
  Cordis 可选服务查找导致路由未注册的问题（`ctx.get` 默认 strict / Proxy 属性访问抛错被 fiber 吞掉），
  并补了 2 条回归用例。

- **v0.3.1**（2026-11-04）：新增项目技能
  `.agents/skills/vibe-studio-plan/`「计划模式」——
  只做讨论、调研与文档产出（README / docs / 提案 / roadmap 登记），不写实现代码、不改装配面；
  同步 `AGENTS.md` 目录地图与 `docs/` 索引 / 结构与版本基线。仍无功能实现。

- **v0.3.0**（2026-11-04）：更名 `dsh-project-init` → `dsh-vibe-studio`——目录 / 包名 / 插件 id /
  路由前缀（`/dsh-vibe-studio/...`）/ 文档全部对齐；定位从「项目初始化面板」扩展为「vibe coding
  工作台」，项目初始化成为首个能力（能力标识保留：面板 `project-init`、工具 `project_init`）。
  无功能实现。

- **v0.2.1**（2026-11-04）：文档体系落地——新增 [`docs/README.md`](README.md)（索引 + 维护约定）、
  [`docs/mainline.md`](mainline.md)（主线 / INV / 推进顺序 / 决策 / 红线）、
  [`docs/roadmap.md`](roadmap.md)（需求账本：未开工，暂不占号）、
  [`docs/changes/`](changes/README.md)（提案索引 / 状态机 / 模板）；
  `scripts/check-docs.mjs` 增加索引覆盖与相对链接校验；无功能实现。

- **v0.2.0**（2026-11-04）：结构约束落地——手写源码迁入 `src/`，`lib/` 改为构建产物预留目录，
  新增 `docs/structure.md`、`AGENTS.md`、`scripts/check-docs.mjs` 与 `pnpm check` 闸门；
  无功能实现。

- **v0.1.0**（2026-11-04）：初始化空骨架——bundle 元数据、host / client 空入口。
  无功能实现。

- **v0.51.0**（2026-11-14）：**`project-ui` 有了视觉基线：参考 Apple HIG 提炼成八原则 / 角色表 / 硬指标（`R-66` / [提案 0062](changes/0062-project-ui-design-baseline.md)）**——技能以前只管页面结构，一个字没讲「长什么样」：同一项目几页各写一套字阶，页面与实现之间还得人肉翻译令牌。
  ①新增 `references/design.md`：八条原则（一页一个主操作 / 即时反馈 / 直接操纵 / 渐进披露 / 可原谅 / 一致 / 可及 / 内容优先）+ **不含色值的角色表**（`--surface-*` / `--border-*` / `--label-*` / `--accent` / `--focus-ring`，固定档 space 4/8/12/16/24/32、字号 11/13/15/20、行高 16/20/22/28）+ 十条可肉眼判定的硬指标（对比度 4.5:1 · 点击区桌面 32 / 触屏 44 · 五态 · 焦点环 · 动效 ≤ 200ms + `prefers-reduced-motion` · 状态不靠颜色单打 · 窄屏不横滚）+ 整页骨架 + 反模式。
  ②交接面：项目页自选值、插件自身界面映射 `--dsw-*`，**重画时只动值不动角色**——这是 `R-67`（用技能反过来重画插件界面）能变成可重复动作的前提。
  ③主文件 119 → **86 行**（旧骨架与自检下沉，`P2` ≤ 100 行复原）；`format.md` 与主文件双向指路（结构看 format，样子看 design）。
  ④host 探针新增断言（主文件 ≤ 100 行 / `design.md` 随包分发并被两处指路 / 角色表无色值 / 硬指标存在）；无运行代码改动，**实机需重启该 profile 的 GUI**（新会话才读到新版技能）。

- **v0.52.0**（2026-11-14）：**`project-ui` 补上评审程序与事故坑库（`R-68` / [提案 0063](changes/0063-ui-review-and-pitfalls.md)）**——视觉基线只管「静态一帧」，而画布**不执行脚本**：通知插入导致按钮弹跳、选中态加粗挤动邻居这类**行为与时序**问题，画布结构上看不见，只能靠反馈。
  ①`references/review.md`：三步评审——**行为与状态**（0 / 1 / 100 / 10000 条数据、慢网与失败、重复提交、文案长 3 倍；判据「任何瞬时信息都不得改变既有元素的几何位置」）→ **静态视觉**（对照 `design.md` 十条硬指标，不复制清单）→ **可及与降级**（键盘 / 减少动效 / 200% 缩放）；附分级报告格式与反模式。
  ②`references/pitfalls.md`：**只收真的复发过的坑**，每条带 `症状 / 触发 / 根因 / 修法 / 自检 / 出处 / 状态`。首批两条：**P-1 瞬时提示不得进文档流**（用户 2026-11-14 反馈：提示插进交互容器导致按钮上下弹跳 → 浮层 + `role="status"` + 固定入射位）、**P-2 选中态不要用几何变化**（`font-weight` / `padding` / `scale` 改布局 → 用背景色 / 内阴影）。
  ③防膨胀：同一坑**第 2 次**反馈即晋升为 `design.md` 硬指标（条目转 `promoted`），未晋升条目约 20 条先合并再收；录入前先查重，由插件侧录入、项目内 AI 只提议。
  ④主文件 86 → 89 行仍守 `P2`；host 探针新增断言（两份 references 随包分发并被指路 / 坑条目 schema 齐全 / 晋升规则在位）。无运行代码改动，**实机需重启该 profile 的 GUI**。

- **v0.58.0**（2026-11-15）：**点主页待办 → 弹层里的任务详情（`R-74` / [提案 0070](changes/0070-home-todo-detail-overlay.md)，路径 A）**——用户「为主页的待办实现添加一个点击动作，点击待办时弹出该待办的详细编辑面板。用弹层实现，复用待办面板的右侧详情面板」。
  ①根因：主页待办行不可点，只有一列分组快动作；「查看」进的是主页自带的 `WorkbenchTaskDialog`（仅标题 / 正文 / 转就绪 / 保存），而完整详情 `TaskDetail`（173 行）只被看板以右侧抽屉用着——同一份任务库三处呈现、字段能力差一大截。
  ②client：新增 `tasks/constants.js` 的 `OVERLAY_TASK = 'task-detail'` 与弹层宿主 `tasks/view/task-detail-panel.js`（`useTasks` + 挂载即 `openTask` 读单条 + `taskDraftOf` 初始化草稿，只在首次拿到该任务时同步，轮询不覆盖输入），渲染现成的 `TaskDetail`；`app.js` 加 `openTaskDetail(todo)` 与 `OVERLAY_TASK` 分派（`OverlayDialog size: 'detail'`），关闭时重拉主页，看板与详情两个弹层都让主页轮询让路；`TaskDetail` 只多一个可选 `role`（弹层里退成 `form` 地标，不嵌套两层 dialog）。
  ③主页：待办行标题区改成按钮（`data-vibe-wb-open-task`），快动作按钮并列不嵌套（点快动作不会开弹层）；「待复核」组的「查看」按钮与整个 `WorkbenchTaskDialog`、`editor` 状态、`saveEditor` / `moveEditorReady` 一起退役（约 −90 行），`onReadTodo` / `onSaveTodo` 不再进主页（项目详情弹层仍在用）。
  ④样式：`.vibe-overlay-card--detail`（`min(640px, 100%) × min(86vh, 100%)`）+ 弹层内把抽屉复位成等宽内容（去掉 absolute / 左边框 / 阴影 / 底色）。
  ⑤探针：主页用例改成「点行 → `kind=task-detail` + `size=detail` + 复用 `data-vibe-task-drawer`」；新增「11.6 主页待办 → 任务详情弹层」一节（快动作不开弹层 / 保存只提交变化字段且不关弹层 / 状态下拉 move / 交给 DSH + 打开会话 / 删除切「已删除」再恢复 / 弹层打开时主页轮询让路、关掉即恢复）。**数据面零改动**，host 探针不变。
  ⑥文档：结构树补 `task-detail-panel`、新增决策 D56（主页详情复用看板抽屉组件，不再自带第二编辑器）、台账新增 `tasks-detail-overlay` 单元。**需要重启该 profile 的 GUI**（client 与产物变了）。

