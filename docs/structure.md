# 结构约束 — dsh-vibe-studio

> 本文件是本插件**目录布局与分层纪律的单一来源**；入口与验收纪律见 [`../AGENTS.md`](../AGENTS.md)，
> 功能 / 用法见 [`../README.md`](../README.md)。改布局时**先改本文件**，再改代码。
>
> 当前布局 = `kernel` + `capabilities/{projects,tasks,sketches}`：§2 是实际目录树，§3 是分层与依赖方向，
> §7 是迁移路线（每一步都可在代码里核对）。**每个目录 / 共享层在引入时的理由**记在对应提案与
> [README 版本历史](../README.md#版本历史) 里；结论性依据见 [capability-architecture.md](capability-architecture.md)。

## 1. 为什么要有这份约束

插件是空的（v0.1.0 只有一个 `name` + 空 `apply`），但「新代码往哪放」必须现在定死，
否则 v1 实现时会把工具定义、HTTP 路由、脚手架调用、UI 状态全堆进一两个入口文件。
本插件刻意做成 **源码（`src/`）与产物（`lib/`）分离**：现在手写源码在 `src/`，等 client
需要 JSX 时接构建链，产物才进 `lib/`，路径与纪律都不用再搬家。

## 2. 目标布局

```
dsh-vibe-studio/
├── package.json          # 包元数据；main / exports 指向 src/（接构建后改指 lib/）
├── cordis.patch.yml      # bundle patch：把插件行插入 profile roster
├── vibe-studio.json      # 项目锚点：本仓自己也被插件管理（演示项目，v0.23.2 起）
├── .vibe-studio/         # 项目内数据：status.json（AI 判断，只读）+ modules.json（功能台账，派生，只读）+ mcp.json（MCP 分配，v0.26.0 起可写）+ sketch/<kebab>.json（界面示意图，v0.29.0 起可写，D40）
├── src/                  # 手写源码（唯一源码位置）
│   ├── index.js          # host 组合根：export name + apply(ctx) + Config（projectParent / autoDispatch / maxRunningSessions，D21 / D28）
│   ├── assets/           # 内容资产（非代码）：模板与技能包，随插件分发（D12）
│   │   ├── templates/    # 项目模板：<template-id>/（占位符变量 + template.json 元数据，由引擎渲染）
│   │   │   ├── dsh-plugin/        # 已落地：最小 DSH 插件骨架
│   │   │   └── obsidian-plugin/   # v0.8.0 已落地：Obsidian 社区插件骨架 + docs 骨架
│   │   └── skills/       # v0.9.0 已落地：可复制技能包 <skill-id>/ + catalog.json（按模板落点复制）；v0.30.0 起含 project-sketch（界面示意图技能：SKILL.md + references/format.md）；v0.38.0 起含 project-diagnose（只读诊断技能：SKILL.md + references/checks.md + report-template.md + scripts/diagnose.mjs）
│   ├── host/             # host 半身（v0.4.0 起；v0.15.0 按能力纵切）
│   │   ├── kernel/       # 跨能力契约：capability（能力注册表）· operations（operation 注册表）· routes（canonical + alias 挂载）· jobs（jobId 命名空间）· job-table · log-buffer · store（本机存储路径）· config（根 Config 聚合）· paths（资产根）· http（信封 / 请求体）· errors · session（会话桥：建会话 + 投递 + 事件订阅，v0.17.0）
│   │   └── capabilities/
│   │       ├── projects/ # 项目能力：index.js（描述符：canonical 路由 + 旧 URL alias）+ controller（handlers · operations · session-handover · agent-mcp（v0.26.0））+ model（manifest · discover · recent-store · template · template-variables · skills · handover · plan · apply · git · status · todos · modules · mcp（v0.26.0））
│   │       ├── tasks/    # 任务能力（v0.16.0；v0.17.0 起含派单）：index.js（9 条 canonical 路由 + 调度器装配）+ controller（handlers · operations · dispatcher · tracker）+ model（task · task-brief · task-store · activity）
│   │       └── sketches/ # 界面示意图能力（v0.29.0 / R-37）：index.js（3 条 canonical 路由）+ controller（handlers · operations）+ model（sketch：`.vibe-studio/sketch/**` 原子写 / digest / 上限 / 符号链接拒绝；host 只存不解释文档语义）
│   └── client/           # client 半身（v0.6.0 起 MVVM；v0.15.0 按能力纵切；v0.18.0 起工作台 / 任务双面板；由 scripts/build-client.mjs 拼装）
│       ├── kernel/       # 插件身份常量（PANEL_KEY / ROUTE_BASE / 配置命名空间）· api（信封 / 请求 / 通用错误提示 + 能力自述提示表，v0.39.0）· pages（页面注册表）
│       │                 # · capabilities（能力注册表 + panel 归属）· theme（样式注入 + 基础样式块）· ui（通用组件）
│       ├── capabilities/
│       │   ├── projects/ # 项目能力：constants（页面 id / canonical 路径）· model（含 v0.26.0 mcp 归一化）· viewmodel（含 v0.26.0 use-project-mcp）· view（含 v0.26.0 mcp-section）· pages（四页注册进 kernel）
│       │   ├── tasks/    # 任务能力（v0.16.0；v0.17.0 起含派单）：constants · model · viewmodel · view（看板 / 卡片 / 抽屉 / 筛选 / 派单条）· pages（注册任务页）
│       │   └── sketches/ # 界面示意图能力（v0.29.0；v0.37.0 起模式级独立入口）：constants · model（契约 / 投影 / 历史 / 编辑 / 差异 / HTTP）· viewmodel（use-sketch-editor 编辑会话：切换确认 / 未保存草稿缓存；v0.39.0 起 use-sketch-panel：面板记忆 / 自动打开）· view（画布 / 调色板 / 画面栏 / 检查器 / 两级选中器 / 页壳）· pages（注册 sketches 页 + 能力）
│       └── app.js        # 组合根：三块面板的座位注册（main / sidebar.panellist：工作台 / 任务 / UI/UX）+ 面板外壳（PanelShell / StudioFrame）+ TasksPanel / SketchesPanel（v0.39.0 起项目记忆 / 自动打开已下沉到 sketches 能力）+ 页面注册表渲染 + 契约导出；`app-probe.js`（v0.39.0）= 探针导出面（测试面与装配分离）
├── lib/                  # 构建产物：client.js（由 src/client/** 拼装，随源码提交；不手写）
├── docs/                 # 长期文档：一文档一主题，kebab-case（索引见 docs/README.md）
│   ├── README.md         # 文档索引 + 维护约定（新增文档必须在此登记）
│   ├── mainline.md       # 主线与硬约束（活文档）：当前状态 / INV / 推进顺序 / 红线 / 验收 / 流程
│   ├── decisions.md      # 决策登记（档案）：D1… 一条一行，只追加；INV 仍只在 mainline §2
│   ├── changelog.md      # 完整版本历史（档案）：README 只留最近十条
│   ├── roadmap.md        # 需求账本（活文档）：当前阶段 / 最近六项已完成滚动窗口 / 未开工 / 非目标
│   ├── roadmap-archive.md # 需求存档（历史快照）：已交付 R-<n> 一行一条，平时不必读
│   ├── structure.md      # 本文件：目录布局与分层纪律的单一来源
│   ├── sketches.md       # 界面示意图格式（ui-sketch/v3：原语 / 变体 / 语义标签 / 布局意图 / 动作）
│   ├── dev-loop-skills.md # 开发循环技能体系（4 个工作技能 + 台账 + 闸门清单）
│   ├── capability-architecture.md # 多能力架构规划（纵切 / 内核契约 / 拆分阈值）
│   ├── forge-integration.md # forge 套装接入调研（2026-11-06，调研稿）
│   ├── project-diagnose.md # 项目诊断技能设计（R-53 / v0.38.0）
│   ├── modules/          # 功能台账：index.json（schema 1）+ retrieval.json（检索用例）+ 高频条目详解
│   ├── product-vision.md # 产品愿景（初步设想，可删减）：四页结构 / 执行模型 / 数据锚点
│   └── changes/          # 变更提案：README（索引 / 状态机）+ template.md + NNNN-*.md
├── .agents/skills/       # 项目技能：一技能一目录 + SKILL.md（v0.3.1 起；v0.39.0 起 8 个）
│   ├── vibe-studio-plan/ # 计划模式：只讨论 / 调研 / 写文档（含 D38 落位判断）
│   ├── vibe-studio-modules/ · ship/ · docs/  # 开发循环三件套
│   └── project-status/ · modules/ · sketch/ · diagnose/  # 内容资产技能的本仓副本（事实源 src/assets/skills/）
├── scripts/              # 自检 / 工具脚本
│   ├── check-docs.mjs    # 文档闸门九件事：配对 / 索引 / 链接 / 版本 / 流水棘轮 / 提案状态 / 能力配对 / 计数 / 豁免留痕
│   ├── build-modules.mjs # 功能台账校验：文件全覆盖 + entry / constraints / detail / full 完备性（--json 展开）
│   ├── eval-modules.mjs  # 台账检索自测：retrieval.json 用例的 hit@1 / hit@3 对比基线（--verbose 看 top3）
│   ├── build-client.mjs  # 把 src/client/** 拼装成 lib/client.js（零依赖；--check 校验产物一致）
│   ├── probe-host.mjs    # host 探针：假 ctx 拉起 apply()，覆盖数据面 / 引擎 / 配置 schema / 任务能力 / 派单调度 / 工作台读面
│   └── probe-client.mjs  # client 探针：假 ModuleLoader / React / slots + 假 fetch（含项目工作台单页 / 设置页 / 双面板座位 / 任务看板 / 派单展示与轮询）
├── AGENTS.md             # 给 agent / 人的入口与硬性纪律
├── README.md             # 总览 / 用法 / 结构 / 文档索引 / 版本历史
└── .gitignore
```

**尚未建立、出现时同步登记**：`openspec/`（正式规格 / openspec 工作流副本）、
`locale/{en,zh}.json`、`icon.svg`、`tests/`、`vite.config.ts`、`tsconfig.json`。

## 3. 分层与依赖方向（实现 v1 起强制执行）

客户端的 MVVM、host 的 MVC（只取 M + C），与仓库内 `self-made/dsh-image-studio/` 同构：

```
View ──▶ ViewModel ──▶ Model            (client, MVVM)
        Controller ──▶ Model            (host, MVC 的 M + C)
        组合根 ──▶ 以上各层               (装配，不含业务逻辑)
```

| 层 | 放什么 | 禁止 |
|---|---|---|
| Model | 类型 / 状态形状、纯函数、脚手架命令行构造、HTTP / 宿主适配 | JSX、React、`ctx` / slot、DOM |
| ViewModel | 把 Model 数据转成呈现态、暴露动作、loading / error、订阅 | JSX、直接操作 DOM、直接发网络请求、直接注册 slot |
| View | React 组件、样式、可访问性 | 业务逻辑、网络请求、直接读写宿主服务 |
| Controller（host） | 工具 schema、入参校验、错误信封、调用 Model | 把脚手架细节写进工具定义、把业务逻辑塞进 `execute` |
| 组合根 | 插件契约（`name` / `apply`）、注册与销毁、依赖装配 | 承载任何业务逻辑 |
| kernel（host / client） | 跨能力契约：能力 / operation / 路由 / 任务 / 存储 / 配置 / 信封 / 页面注册表；client kernel 另含能力注册表（`capabilities`，含 panel 归属）、样式注入与基础样式块（`theme`）、通用组件（`ui`） | import 任何 `capabilities/**`；写业务规则；错误码 / 用户文案词表由能力自述、kernel 只留通用码与兜底（v0.39.0 / D42） |

- **落位四问**：与 UI 无关且可单测 → Model；描述界面呈现态 / 用户能做什么 → ViewModel；
  只负责画出来 → View；模型可见的工具入口 / 校验 / 错误信封 → host Controller；启动装配 → 组合根。
- **依赖单向**，禁止逆向 import；层间只经显式导出通信，不 import 别人的内部私有模块。
- **能力纵切（v0.15.0 起）**：`capabilities/<id>` 只依赖 `kernel` 与宿主服务；能力之间零 import，
  跨能力只经 kernel 注册表 / 事件。加能力 = 新目录 + 向 kernel 注册一份描述符（不改其他能力、不改组合根的 if/else）。
- **v0.6.0 起强制分层**：client 已有主页 + 创建子页（R-9）+ 纳管子页（R-10）+ 项目工作台（R-28，原详情子页 R-12）四个界面
  （R-9 触发 §7 第 2.1 条的拆分条件），不再有单文件过渡态；新增视图 / 状态一律按上表落位到 `src/client/**`，并登记到
  `scripts/build-client.mjs` 的 `SOURCES`（漏登记会让新文件静默丢出产物，构建器会直接报错）。
  Model 不碰 React（`grep -rn "react" src/client/capabilities/**/model/` 应为空），View 不取数、不发请求。

## 4. 目录职责约定（速查）

| 目录 | 用途 | 硬性规则 |
|---|---|---|
| `src/` | 全部手写源码 | 唯一源码位置；不生成产物；不出现构建中间物 |
| `src/assets/` | 内容资产：模板 / 技能包 | **不是代码**：只放模板与技能文本，不放 JS；随源码提交并通过 `files` 分发；校验逻辑不写在这里（INV-1 单一源在引擎）。模板目录可带 `template.json` 元数据（引擎读取、**不安装**进项目，D18）；技能来源目录带 `catalog.json`（名称 / 说明从各 `SKILL.md` frontmatter 读，D19） |
| `src/host/kernel/`、`src/client/kernel/` | 跨能力契约层 | 只放能力无关的机制（能力 / operation / 路由 / 任务 / 存储 / 配置 / 信封 / 页面注册表；client 另含能力注册表 / 样式注入 / 通用组件）；不 import 任何 `capabilities/**` |
| `src/host/capabilities/`、`src/client/capabilities/` | 能力纵切模块 | 一个能力一个目录（`<id>/`）；能力之间零 import、只经 kernel；新增能力 = 新目录 + 注册描述符 |
| `lib/` | 构建产物 | **不手写**；接构建后由 `scripts/` 生成并随源码提交（插件从仓库 `link:` 加载） |
| `docs/` | 长期文档 | 一文档一主题；索引在 `docs/README.md`；新增文档在同一次变更里登记到索引；需求状态只写 `roadmap.md`（活跃）与 `roadmap-archive.md`（已交付存档），提案状态只写 `changes/`；**活文档**（README / AGENTS / roadmap / changes 索引 / mainline / structure）受 `check-docs` 体量棘轮约束（只许持平或下降），**只追加档案**（`changelog.md` / `decisions.md` / `roadmap-archive.md`）不设预算 |
| `.vibe-studio/` | 项目内数据（随项目进 git；`mcp.json` / `sketch/**` 两处可写，其余只读） | `status.json`（AI 判断，技能 `project-status`）+ `modules.json`（功能台账，技能 `project-modules`；**本仓这份由 `build-modules.mjs --emit-project` 派生**，事实源仍是 `docs/modules/index.json`）+ `mcp.json`（MCP 分配，D39 可写）+ `sketch/<kebab>.json`（界面示意图，D40 可写）；缺文件 = 未初始化，坏文件只给 `*Error`（v0.23.0 起） |
| `vibe-studio.json` | 项目锚点（`schema: 1`：id / displayName / template / skills / git / createdAt） | 「被插件管理」的**唯一**判定依据（INV-10）；本仓这份是**演示用**，让工作台能打开自己（v0.23.2 起） |
| `docs/modules/` | 功能台账与条目详解 | `index.json`（`schema: 1`）是**唯一语义源**，`owns` 覆盖由 `scripts/build-modules.mjs --check` 校验；`retrieval.json` 的用例由 `scripts/eval-modules.mjs` 跑分（hit@1 基线棘轮）；不落第二份生成物；详解只写"怎么用 / 红线"，规则链接回 mainline / 本文件 |
| `.agents/skills/` | 项目技能 | 一技能一目录 + `SKILL.md`（frontmatter 含 `name` / `description` / `whenToUse`）；技能只放工作约定，不承载实现；新增技能同步 AGENTS.md 目录地图与 README 结构 |
| `scripts/` | 自检、构建、探针 | 零第三方依赖优先；脚本自身改动也要同步 AGENTS.md 的验收说明 |

## 5. 命名与文件约定

- 文件名统一 kebab-case（`job-runner.js`、`project-catalog.js`）；入口文件例外：
  `src/index.js`（host 组合根）、`src/client/app.js`（client 组合根）、`scripts/*.mjs`。
  产物 `lib/client.js` 是生成文件，不参与命名约定、不手写。
- 一个文件一个主职责；层目录内可按领域再分子目录（如 `src/host/model/scaffold/`）。
- 资产目录用 kebab-case：`templates/<template-id>/`、`skills/<skill-id>/`；模板里的占位符统一
  `<name>` 形式，由引擎替换，不在模板里写逻辑。
- 导出一个 React 组件的文件用 PascalCase 且与组件同名（`InitPanel.tsx`）。
- 注释与文档用中文，标识符用英文（与仓库其他插件一致）。

## 6. 依赖与产物纪律

- **零运行时外部依赖**：插件从仓库目录链接加载，`lib/` 必须自包含；host 只用 `node:` 内置模块。
- client 需要的宿主能力（runtime / locale / ui-slots）由 `package.json` 的 `dsh.client.inject`
  声明，经 ModuleLoader `require` 取得，**不打包宿主包**（避免双实例）。
- **v0.6.0 起的 client 产物**：`src/client/**` → `lib/client.js`（`scripts/build-client.mjs` 拼装 +
  `window.__ModuleLoader__.load` 包裹）；`package.json` 的 `exports["./client"]` 指向产物，
  `scripts/check-docs.mjs` 的 `GENERATED` 已登记 `lib/client.js`（产物不参与文档配对）。
  产物由 `node scripts/build-client.mjs` 重建、随源码提交；`--check` 与 `pnpm check` 挡住不一致。
- 将来需要 JSX / TS 时再换 Vite：`src/client/**` → `src/client.tsx` + `vite.config.ts` +
  `scripts/wrap-client.mjs`，产物路径不变（`lib/client.js`），迁移面已被这一层包住。
- **永不 crash boot**：`apply(ctx)` 取不到服务 / slot 时静默返回。

## 7. 迁移路线（何时动谁）

1. **现在（v0.3.0）**：源码在 `src/`，`lib/` 空置，`main` / `exports` 指向 `src/`；无构建链。
2. **v0.4.0 已落位**：host 数据面与引擎在 `src/host/{controller,model}`，DSH 模板在
   `src/assets/templates/dsh-plugin/`。
2.1 **v0.5.0 主页看板 → v0.6.0 拆分**：R-8 先落在 `src/client.js` 单文件过渡态；R-9 创建子页触发
   拆分条件（出现第二页），已按 §3 一次性迁到 `src/client/{model,viewmodel,view}/**` + `app.js`，
   并用 `scripts/build-client.mjs` 拼装成 `lib/client.js`（零依赖，未接 Vite）。
   **后续新增页面 / 视图照此落层**，不再回退到单文件。
3. **client 需要 JSX / TS 时**：把 `src/client/**` 迁为 TSX，补 `vite.config.ts`、`tsconfig.json`、
   `scripts/wrap-client.mjs`；产物路径不变（`lib/client.js`），`exports` 与 `GENERATED` 无需再改。
4. **host 需要构建时**（可选）：`main` 改指 `lib/index.js`，产物同样提交。
5. **v0.15.0 已落地（R-21 / 路径 B，2026-11-05）**：host 从 `src/host/{controller,model}` 改为 `src/host/kernel` + `src/host/capabilities/projects/{controller,model}`；
   client 从 `src/client/{model,viewmodel,view}` 改为 `src/client/kernel` + `src/client/capabilities/projects/{model,viewmodel,view}` + `pages.js`；
   canonical 路由 `/dsh-vibe-studio/projects/...`（旧 5 条插件级 URL 作 alias 长期保留），operation 注册表替代 `action / kind` 联合，jobId 带能力前缀；
   **后续新增能力照此加目录 + 注册描述符，不再搬目录。** P0 提案：[0016](changes/0016-capability-kernel-p0.md)（done）。
6. **v0.16.0 已落地（R-22 / 路径 A，2026-11-05）**：第二个能力 `capabilities/tasks` 按同一纵切加目录；
   client 把样式注入 / 基础样式块 / 通用组件 / 能力注册表提到 kernel（`kernel/theme.js`、`kernel/ui.js`、`kernel/capabilities.js`），
   能力之间仍零 import；P1 提案：[0017](changes/0017-task-board-p1.md)。
7. **v0.18.0 已落地（R-27 / 路径 A，2026-11-05）**：任务页从工作台壳内搬出，左栏新增第二个
   `sidebar.panellist` 入口（`vibe-studio-tasks`）与同名 `main` 面板；`app.js` 双注册 + `PanelShell` / `TasksPanel`；
   `kernel/capabilities.js` 加 `panel` 归属，单能力面板不渲染导航；host / 路由 / 存储零改动。提案：[0021](changes/0021-task-panel-sidebar.md)。
8. **v0.19.0 已落地（R-28 / 路径 A，2026-11-05）**：project 能力的详情页升级为项目工作台——
   host `model/status.js` + `model/todos.js`，`GET /projects/item` 增量返回状态库与待办（不新增路由）；
   任务读面经**组合根**注入（能力之间仍零 import）；assets 新增内置技能 `project-status`；
   client `view/workspace-panel.js` + `model/project-status.js`，页面 id `detail` → `workspace`。
   提案：[0022](changes/0022-project-workspace.md)。
9. **v0.19.1 已落地（R-28 修正，2026-11-05）**：工作台去掉页内 tab（单页 + 待办同屏），差异改为按钮进入的
   `workspace-diff` 只读子页（`WorkspaceDiffPanel`）；两页共用同一份 detail，切页不重复请求；
   页面注册 5 → 6（projects 五页：home / create / adopt / workspace / workspace-diff；tasks 一页）。
   提案：[0023](changes/0023-workspace-single-page.md)。
10. **v0.19.2 已落地（R-28 修正 2，2026-11-05）**：补齐差异从工作台主页移入「设置」按钮打开的
    `settings` 设置页（`WorkspaceSettingsPanel`）；`kernel/ui.js` 的设置按钮接 `onClick`（组合根注入切页，缺省空实现）；
    host / 契约 / 存储零改动。提案：[0024](changes/0024-settings-page-diff.md)。
11. **v0.26.0 已落地（R-34 / 路径 A，2026-11-06）**：projects 能力新增 `model/mcp.js`（`.vibe-studio/mcp.json` 读写 /
    全局 MCP 行脱敏 / 工具名归属 / 过滤计划）与 `controller/agent-mcp.js`（`agent/created` 按 cwd 收窄 MCP 工具可见性）；
    `GET /projects/item` 增量 `mcp`、新增写路由 `POST /projects/operations/mcp`；client 设置页新增「MCP」区块
    （`model/mcp.js` + `viewmodel/use-project-mcp.js` + `view/mcp-section.js`）。提案：[0034](changes/0034-mcp-management.md)。
12. **v0.29.0 已落地（R-37 / 路径 A2，2026-11-10）**：第三个能力 `capabilities/sketches`（host：`index.js` 3 条 canonical 路由 +
    `controller/{handlers,operations}` + `model/sketch`（`.vibe-studio/sketch/**` 原子写 / digest / 上限 / 符号链接拒绝）；
    client：`model/{sketch-contract,projection,history,sketch-edit,sketch-diff,sketch-api}` + `viewmodel/use-sketch-editor` +
    `view/{theme,sketch-canvas,sketch-palette,sketch-screens,sketch-inspector,sketch-panel}` + `pages`）。D38 **功能级**：`page: sketches`，
    `panel: 'vibe-studio'`（工作台二级页，不占左栏座位）。A1 一次性原型（`docs/prototypes/ui-sketch/`）验收后删除，契约文档保留为
    [docs/sketches.md](sketches.md)。提案：[0037](changes/0037-ui-sketch-editor.md)。
13. **v0.30.0 已落地（R-38，2026-11-10）**：内容资产新增 `src/assets/skills/project-sketch/`（`SKILL.md` 讲协作回路与硬规则 + `references/format.md` 讲完整 `ui-sketch/v1` 契约）+ `catalog.json` 一行（两个模板都适用）；本仓 `.agents/skills/project-sketch/` 加同源副本。无能力 / 路由 / 代码改动；提案：[0038](changes/0038-project-sketch-skill.md)。

14. **v0.32.0 已落地（R-40，2026-11-10）**：`sketches` client 能力新增
    `model/sketch-elements.js`（原语 / 变体 / 语义标签 / 默认文案 / 常用组合的唯一来源）；
    契约升 `ui-sketch/v2`（元素 `type` + `variant` + 可选 `role`，布局 `size/fill/gap/justify/align`）；
    调色板 / 检查器 / 帮助 / 图层树改为按原语组织；host 语义零改动。提案：[0039](changes/0039-sketch-element-model.md)，
    格式文档：[sketches.md](sketches.md)。
16. **v0.33.0 已落地（R-41，2026-11-11）**：`sketches` client 能力新增第 12 个原语 `screen`（画面插槽：
    `outlet` / `tabs` / `card`）——元素字段 `screen` 指向另一屏，画布只读内嵌（≤ 2 层、内嵌元素不进
    path / 交互 / 角标），动作新增 `do: "switch"`（`target` = 画面、`into` = 同画面插槽）由别的组件切换；
    插槽解析与预览切换是两份纯函数（`model/projection.js` 的 `sketchSlotStateOf` / `applySketchSlotSwitch`），
    画布只渲染。host 零改动；提案：[0040](changes/0040-screen-slot-element.md)，格式文档：[sketches.md](sketches.md)。
15. **v0.32.1 已落地（R-40 收尾缺陷，2026-11-11）**：host `sketches/model/sketch.js` 的信封常量
    `SKETCH_FORMAT` 从 `ui-sketch/v1` 升到 `ui-sketch/v2`（v0.32.0 只升了 client，导致每次保存都被 400 拒掉）；
    两侧常量同值是一条**跨半身不变量**（`src/host/capabilities/sketches/model/sketch.js` ↔
    `src/client/capabilities/sketches/model/sketch-contract.js`），由 `scripts/probe-client.mjs` 直接断言，
    改任一侧忘了另一侧即红。存储流程 / 路由 / 错误码零变化。
17. **v0.38.0 已落地（R-53，2026-11-11）**：内容资产新增 `src/assets/skills/project-diagnose/`（只读诊断技能：
    结构 / 源码与文档一致性 / 功能耦合，含零依赖扫描器 `scripts/diagnose.mjs`）+ `catalog.json` 一行（仅 `dsh-plugin`）
    + 本仓 `.agents/skills/` 同源副本。**无源码结构变化**（不动 `src/{host,client}/`、`lib/`、路由、存储、座位）；
    提案：[0048](changes/0048-project-diagnose-skill.md)，设计稿：[project-diagnose.md](project-diagnose.md)。

18. **v0.39.0 已落地（R-54 / [提案 0050](changes/0050-decoupling.md)，2026-11-12）**：解耦诊断出的两个耦合热点（[0049](changes/0049-project-audit.md) 首跑 4 分）——
    host `kernel/http.js` 收窄为通用码 + 能力 `registerErrorStatus` 自述（projects / tasks 的码表移入各自 `index.js`）；
    client `kernel/api.js` 同理（`registerErrorHints`，码表在能力 `constants.js`），两个探针补跨半身同值断言；
    `sketches` 的面板记忆 / 自动打开下沉到 `viewmodel/use-sketch-panel.js`，`app.js` 的 `__internals` 外移到 `app-probe.js`。
    行为零变化；`diagnose.mjs` 复跑 0 分（结构健康）。


每一步都在**同一次变更**里同步：`README.md`（结构 / 文档索引 / 版本历史）、本文件、`AGENTS.md`。

> 多能力目标布局（`kernel` + `capabilities`）的结论来自 [capability-architecture.md](capability-architecture.md)；
> P0 已按 [0016](changes/0016-capability-kernel-p0.md) 的路径 B 落地（v0.15.0），本文件 §2 即当前实际布局。

## 8. 自检

```bash
pnpm check                        # 拼装产物 + 语法 + host / client 探针 + 文档↔源码配对 + 索引覆盖 / 链接 + 版本一致
node scripts/build-client.mjs     # 只拼装 client（src/client/** → lib/client.js）
node scripts/build-client.mjs --check   # 产物与源码必须一致
node scripts/build-modules.mjs --check  # 功能台账：src/**/*.js 是否全部有归属（漏登记即红）
node scripts/eval-modules.mjs           # 台账检索自测：hit@1 / hit@3 低于基线即红
node scripts/probe-client.mjs     # 只跑 client 探针（假 ModuleLoader / 假 React / 假 slots；不渲染真实 DOM、零联网）
node scripts/check-docs.mjs --allow     # 确属纯代码微调时显式豁免（commit message 写理由）

# 结构抽查（有输出即违反 §3 依赖方向 / 纵切纪律，需修）
ls src/host                        # 只应有 kernel/ 与 capabilities/
ls src/client                      # 只应有 kernel/、capabilities/ 与 app.js
grep -rn "react" src/client/capabilities/*/model/    # 应为空：Model 不碰 React
```
