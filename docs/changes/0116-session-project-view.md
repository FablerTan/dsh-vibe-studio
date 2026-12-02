---
status: done          # draft | approved | done | rejected
created: 2026-12-02
approved: 2026-12-02      # 用户批准后填写（日期）
scope: src/client/kernel, src/client/capabilities/projects, src/client/capabilities/sketches, src/client/capabilities/skills, scripts/build-client.mjs
requires: R-117        # 对应 docs/roadmap.md 的需求编号
summary: 会话视图「项目」：本项目待办 + 技能管理（任意目录，链接 / 副本契约，按钮 + 弹窗）
issue: 在会话里想看这个项目的待办、想管这个目录的技能，必须先切到左栏工作台；而技能管理还被「必须是被管理项目」挡住
---

# 0116 会话视图「项目」（conversation.view）

> 并行分支纪律（v0.68.0）：分支只写本提案与分片，不要改 `README` / `package.json` / `roadmap` / 索引 / 台账 index；
> 版本条目写成 `docs/changelog/pending-<slug>.md`，由合并点的 `node scripts/integrate.mjs` 分配版本号。

> 关联需求：[R-117](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md) ·
> 座位口径：[decisions.md D47](../decisions.md) / [D103](../decisions.md) / [D104](../decisions.md) ·
> 渲染树：[../../docs/dsh-ui-render-tree.md](../../docs/dsh-ui-render-tree.md) · 技能库：[skills-library.md](../skills-library.md) ·
> 页面稿：`.vibe-studio/sketch/session-project-view.html`

## 1. 背景与问题

工作台自 v0.54.0（R-70 / 提案 0066）起是**跨项目单页**，与「当前会话」没有任何绑定——左栏面板是 `main`
（keyed / **root** scope），宿主不向它注入会话身份（`docs/dsh-ui-render-tree.md:64`、`:152`）。结果是：正在某条会话里
改某个项目时，想看这个项目的待办、或者调这个目录的技能，要离开上下文去左栏，再从「全部项目」里认回来。

宿主有一个现成座位正好表达这件事：`conversation.view`（list / **session**，同时只渲染激活的那个，
`docs/dsh-ui-render-tree.md:68`、`:151`、`:235`），自带 `sessionId`，与自带的 `chat` / `trajectory` 同级。

技能这一块还有一层历史包袱：

- 「落点 = 任意目录」在 host 早就落地（D98 / 提案 0108）：`resolveSkillsRoot` 会向上找 `vibe-studio.json`（32 层，遇 git 根停），
  没有就用 `.agents/skills`（`projects/controller/operations.js:266-303`，`skillTargetAnyDir` 默认开）。
- 但项目详情「技能（本项目）」用的 `projectSkillSync` 硬要求 manifest（`operations.js:381-384`，`NOT_A_PROJECT`），
  所以**没有 `vibe-studio.json` 的目录在页面里管不了技能**——这正是用户要消掉的限制。
- skills 能力的项目作用域面本来就支持任意目录：`GET /skills/project?path=` + `link` / `unlink` / `convert` / `migrate`
  （`skills/controller/operations.js:353-405`、`skills/model/project-links.js:148`）。

## 2. 目标与非目标

- 目标：
  - 每条会话多一个 View tab「项目」，绑定**当前会话实际工作目录**。
  - 只做两块：**本项目待办**（只读）+ **技能管理**（工具条按钮 + 同页弹窗）。
  - 技能管理**对任意目录可用**（含没有 `vibe-studio.json` 的仓库），走 skills 能力的项目作用域契约（用户 2026-12-02 选定路径 A）：
    安装为链接 / 安装为副本 / 转为链接 / 转为副本（含覆盖）/ 移除 / 修复断链 / 批量转为链接。
  - 项目解析与画布（`sketches`）共用**同一份**会话 cwd 解析（INV-1）。
  - 缺服务 / 未纳管 / 读面失败都进各自的空态，不 crash、不白屏（INV-3）。
- 非目标：
  - **不做状态库与功能图**（用户 2026-12-02：「这个先不要，后续再详细讨论添加」）。
  - 不做项目身份头（用户标注 a-1）：身份由宿主会话头承担。
  - **不放宽 projects 的 `projectSkillSync` 写面**（那是路径 B，已否决）：项目详情 / 设置页的技能区块保持原样。
  - 不做「更新 / 重置为插件版本 / 标记定制」——链接模式内容自动跟中央库；副本要更新就「转为链接」。
  - 不做待办行内编辑 / 派单 / 新建（仍在任务弹层）；不做工作台深链（「打开任务」只切到任务弹层）。
  - 不做跨项目切换器（项目 = 会话 cwd，R-85 口径）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 是（正向） | ① 会话 cwd → 项目路径的解析从 `sketches/viewmodel/use-ui-canvas.js` 上提到 kernel，两能力共用；② 技能四态与写动作**全部在 host**（`project-links.js`），客户端只拼信封；③ 客户端访 skills 路由的**同一份封装**由组合根注入，不复制 `skill-api.js` |
| INV-2 双半身单向契约 | 是（口径） | 只经宿主 client 服务（`sessions`）+ 既有 HTTP：`GET /projects/item`、`GET /skills/project`、`POST /skills/operations/{link,unlink,convert,migrate}`。**零新增路由、零 host 改动** |
| INV-3 永不 crash boot | 是（口径） | `ctx.inject(['slots','sessions'])` 缺任一 → 不注册、只 warn；视图内服务形状漂移一律按「没有 cwd」处理 |
| INV-4 零外部运行时依赖 | 否 | 不新增依赖；样式走 `--vibe-*` 令牌（D22 / D27 / R-116） |
| INV-5 副作用只在点击后 | 是（既有例外） | 待办只读；技能动作写项目副本 / 软链接，只在弹窗里点按钮后发生（D78 / D93 例外），删除与「覆盖转链接」带二次确认、转换前备份 |
| INV-6 长任务不阻塞 | 否 | 无任务 / job |
| INV-7 面板与工具共用 operation | 否 | 无工具面变化 |
| INV-8 文档与代码同变更 | 是 | 同变更更新 README 版本历史、`docs/decisions.md`（D103 / D104）、本提案状态、roadmap 行 |
| INV-9 先提案后代码 | 是 | 本提案即其产物；`approved` 前不动源码 |
| 红线 R-A ~ R-J | R-J | 装配变化只由用户重启 profile 的 GUI 生效，交付说明里标注，不自行重启 |

## 4. 实现路径调研

### 4.1 座位（用户 2026-12-02 选定 A）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| A（**已选**） | `ctx.slots.register({ name:'conversation.view', id:'vibe-project', order: 50, label: () => '项目' }, SessionProjectView)`；`sessions` 由注册闭包捕获 | 新增 5 个 client 文件 + kernel 抽一份解析 | 占中栏：开本页时看不见聊天；由宿主 tab 行原生解决（chat 固定不消失） | 采用 |
| B | 右栏 tab（`sidebar.right.pane.tab`，`sketches/seats.js:164` 范式） | 同 A + 两阶段注册 | 与画布抢右栏；360~480px 放不下待办列表与技能弹窗 | 否（编辑型视图仍走这里，D103） |
| C | 工作台面板内新增二级页 | 只改 client，最小 | 左栏面板是 root scope，拿不到当前会话 | 否 |

### 4.2 技能面契约（用户 2026-12-02 选定 A）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| A（**已选**） | 用 skills 能力的项目作用域面：`GET /skills/project?path=` + `link` / `unlink` / `convert` / `migrate`；动作 = 安装为链接 / 副本、转为链接 / 副本（含覆盖）、移除、修复断链、批量迁移 | client 只加一个 `migrate` 封装 | 没有「更新 / 重置 / 标记定制」；中央库为空时无从安装（给引导去技能页导入） | 采用；与 D93「中央库 + 软链接」同向 |
| B | 放宽 `projectSkillSync` 到任意目录（`resolveSkillsRoot` + `skillTargetAnyDir`）+ 统一 `skillsStateOf` 落点 | host 改 2 处 operation / 读面 | 写面从「仅被管理项目」放宽到任意 cwd；两套安装语义继续并存 | 否 |
| C | 按 managed 分两套 UI | 两套视图 + 两套语义 | 复杂度最高 | 否 |

> A 的细节：
> - **项目解析上提 kernel**：新增 `src/client/kernel/session-project.js`（`sessionProjectPathOf` / `sessionProjectNameOf`），
>   原样搬自 `use-ui-canvas.js:391-501`；`sketches` 改为引用 kernel 版本（行为零变化，探针断言不变）。
> - **视图只接会话**：`inject: (sessionId) => ({ sessionId })`，`sessions` 闭包注入（与 `UiCanvasSeat` 同型，`sketches/seats.js:100`）。
> - **跨能力取数走组合根注入**：能力之间零 import（`structure.md` §3）。`app.js` 把 `skillApi.readProject / link / unlink / convert / migrate`
>   作为 `skills` 依赖注入本视图的 ViewModel；`projects` 侧只提供 `fetchProjectDetail`（`model/project-detail.js:175`）。
> - **缺一件小封装**：`skills/model/skill-api.js` 目前没有 `migrate`，需要补 `SKILLS_PATHS.migrate` + `migrate(input)`（host 路由已存在）。

## 5. 改动清单

> 依赖页面稿（`.vibe-studio/sketch/session-project-view.html`：state = default / loading / unmanaged / unavailable，
> 弹窗内 library = default / empty，含技能弹窗）经你标注确认后定稿；下面是当前口径。

| 文件 | 改动 |
|---|---|
| `src/client/kernel/session-project.js` | 新增：会话 → 项目路径 / 名称（唯一实现源） |
| `src/client/capabilities/sketches/viewmodel/use-ui-canvas.js` | 删掉本地三个 `uiSession*Of` 实现，改调 kernel（行为不变） |
| `src/client/capabilities/skills/model/skill-api.js` | 补 `SKILLS_PATHS.migrate` + `migrate(input)`（批量转为链接；host 路由已有） |
| `src/client/capabilities/projects/constants.js` | 新增会话视图身份（slot / id / 标签）与文案常量 |
| `src/client/capabilities/projects/view/session-project.js` | 新增视图：工具条 + 待办卡 + 四态（含未纳管：只影响待办区） |
| `src/client/capabilities/projects/view/session-project-skills.js` | 新增技能弹窗：落点行 + 四态行 + 动作 + 库空引导 + 批量迁移 |
| `src/client/capabilities/projects/viewmodel/use-session-skills.js` | 新增：读 `/skills/project`、执行动作、二次确认与忙碌态；API 由组合根注入 |
| `src/client/capabilities/projects/view/theme-session.js` | 新增样式块（只消费 `--vibe-*`，`registerStyleBlock`） |
| `src/client/capabilities/projects/seats.js` | 新增：`ctx.inject(['slots','sessions'])` → 注册 `conversation.view`；缺服务只 warn |
| `src/client/app.js` | 调 `registerSessionProjectView(ctx)`，并把 skills 客户端 API 注入视图 |
| `scripts/build-client.mjs` | `SOURCES` 登记新增的 6 个文件 |
| `scripts/probe-client.mjs` | 新断言：注册契约（缺 sessions 不注册）、四态、每态动作集、库空分支、动作接线（不真发请求） |
| `docs/decisions.md` | D103（座位口径，已追加）/ D104（技能面契约） |
| `README.md` / `docs/changelog.md` / `docs/roadmap.md` | 版本历史、需求状态 |

## 6. 行为变化

- 每条会话的 View tab 行多一个「项目」tab（默认显示；宽度不够时宿主收进「⋯」菜单，可手动 unpin）。
- 打开后：被管理项目看到待办 + 技能入口；任意目录看到「未纳管」提示 + 技能入口（技能照常可管）。
- 技能弹窗按 skills 契约给动作：安装为链接 / 副本、转为链接 / 副本、覆盖转链接（先备份）、移除、修复断链、批量转为链接。
- 左栏工作台、任务面板、UI/UX 画布、技能页、项目设置页的行为**零变化**（技能写路由与判定都没有动）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| kernel 抽解析时改坏画布的 cwd 判定 | 画布「项目」落点错 / 空态 | 抽的是纯函数，client 探针保留原断言；出问题单文件回退 |
| 新视图渲染异常拖垮会话区 | 聊天也看不见 | 视图最外层 `try/catch` 只渲染降级块；注册失败只 warn（INV-3） |
| 对任意目录写技能链接 / 副本 | 意外在别的仓库留 .agents/skills | 动作只在弹窗点击后发生；落点行先显示**将写入的绝对路径**；`skillTargetAnyDir` 关掉即整段拒绝 |
| 中央库为空 | 弹窗没有可装技能 | 库空分支给「去技能页导入」引导（页面稿 library=empty） |
| 与宿主 View tab 布局冲突（88px 标签上限） | 标签截断 | 标签固定两字「项目」 |
| 窄窗放不下弹窗 | 技能弹窗被压扁 | `width: min(640px, 100%)` + 内滚，不做第二套布局 |

## 8. 验证

- 自动化：`pnpm check` 全绿；新增 client 断言覆盖「注册 / 四态 / 每态动作集 / 库空 / 动作接线」。
- 手动：装入 profile → **用户重启该 profile 的 GUI** → 在被管理项目的会话里看到待办与技能 → 在一个**没有 `vibe-studio.json` 的仓库目录**
  开会话，待办区显示未纳管、技能弹窗仍能「安装为链接」→ 落点行显示 `<仓库根>/.agents/skills`，安装后该目录出现链接、状态转「链接」。
- 验收标准：同一目录，技能弹窗里的四态与技能页「任意目录」区块查询结果**逐字一致**（同一契约）；待办计数与左栏工作台项目详情逐字一致。

## 9. 需要你拍板

- [x] 座位：A（2026-12-02）
- [x] D47 修订：追加 D103（2026-12-02）
- [x] 技能面契约：A = skills 能力项目作用域面，任意目录可用（2026-12-02）
- [x] **未纳管态的「去纳管这个目录」落点**：只切左栏工作台主页（2026-12-02 用户「1 只切主页」）。
- [x] 待办一屏条数：6（2026-12-02 用户「3 按默认」）。
- [x] 弹窗底部保留「批量转为链接」（2026-12-02 用户「3 按默认」）。
- [x] 「去技能页导入」也只落到工作台主页（2026-12-02 用户「2 落到主页吧」）。

## 10. 实施记录

- 实际改动（与 §5 逐一对应，无偏离）：
  - `src/client/kernel/session-project.js`（新）：`sessionProjectPathOf` / `sessionProjectNameOf` /
    `sessionProjectWorkingDirectoryOf` / `sessionProjectProjectedCwdOf` / `sessionProjectCwdOf` / `useSessionProject`；
    `useUiCanvasCwd` 改为一行包装，画布行为零变化（探针原断言保留）。
  - `src/client/capabilities/projects/seats.js`（新）：`registerSessionProjectView` + `bindSessionProjectSkills` /
    `bindSessionProjectWorkbench` + `SessionProjectSeat`；注册前先 `slots.inject('conversation.view', …)` 等槽出现
    （与宿主 ui-chat 同口径），槽没到不抢注册，老宿主没有 `slots.inject` 时直接注册。
  - `src/client/capabilities/projects/model/session-project.js`（新）：五态判定、待办截断（6）、四态动作集、
    动作 → 请求体、技能行 / 库空判定（纯函数，探针直接测）。
  - `src/client/capabilities/projects/viewmodel/use-session-skills.js`（新）：读四态、执行写动作、二次确认、
    批量迁移「先计划再确认」；注入面缺失整段降级。
  - `src/client/capabilities/projects/view/session-project.js`、`view/session-project-skills.js`（新）、
    `view/theme-session.js`（新，样式并入 `PROJECTS_STYLES`）。
  - `src/client/capabilities/skills/model/skill-api.js` + `constants.js`：补 `migrate`（host 路由已有）。
  - `src/client/app.js`：`sessionSkillsClientOf()`（复用 skills 能力的 API + 归一）+ `workbenchOpenerOf()`（面板切换探测）
    + 座位注册；`app-probe.js` 导出新符号；`scripts/build-client.mjs` 登记 6 个新文件。
  - 文档：D103 / D104、roadmap R-117、README / changelog、台账单元 `session-project`、页面稿 v3。
- 标注 a-3（v0.109.1，图标）：技能弹窗行首的字符 `◆` / `◇` 换成宿主官方 `skill-outline` 字形——几何逐字取自
  `@deepseek-ai/dsh-client-ui-primitives` 的 `artwork.ts`（17 viewBox、stroke 1），内联进 `kernel/ui.js` 的 `Icon`
  （新增 `skill` 字形 + 可选 `size` / `stroke` 参数），与 R-107 技能文件树图标同一套做法；断链行转警告色、未安装行降到 60%。
  官方集里的备选（`plugin-pinwheel-outline` / `sparkle` / `agent-preset-outline` / `list-pen-outline` / `deliver-doc` 等）
  已画成候选对比图交用户挑；换选只动 `Icon` 的 name。页面稿五行同步换图标（`sp-*-icon`）。
- 用户当轮收口（v0.109.2，行内路径）：技能行名称下面那行 `→ ../../..`（`linkTarget`）去掉——一屏几行全是跳级相对路径，
  认不出是哪个技能；状态由徽标表达。行里只剩图标 / 名称 / id / 版本 / 状态 / 动作，落点行（绝对路径）保留；
  页面稿五行同步删掉第二行，实现与稿同构。
- 验证：`pnpm check` 全绿（client 探针全绿；a-3 另补行首图标与状态着色断言）；实机需用户重启该 profile 的 GUI 后按 §8 手动验收。
- 偏差：页面稿里的工具条「进行中」计数没有实现——host 的待办投影只含 `backlog / ready / review` 三组
  （`todos.js` 口径），页面稿已同步改成三组计数；「打开任务」落成「打开工作台」（跨面板深链不做，用户选定只切主页）。
- 遗留：「切到工作台」按 `ctx.layout` 的服务名探测（`openPanel / selectPanel / activatePanel / switchPanel`），
  宿主换叫法时只退回文字引导；待办行内编辑 / 派单仍在任务弹层；技能更新 / 重置 / 标记定制不在本页。
