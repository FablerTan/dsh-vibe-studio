# 结构约束 — dsh-vibe-studio

> 本文件是本插件**目录布局与分层纪律的单一来源**；入口与验收纪律见 [`../AGENTS.md`](../AGENTS.md)，
> 功能 / 用法见 [`../README.md`](../README.md)。改布局时**先改本文件**，再改代码。
>
> 版本基线：v0.15.0（2026-11-05，R-21 内核接缝：host `kernel/` + `capabilities/projects`、client `kernel/` +
> 页面注册表、canonical 路由与旧 URL alias）；
> v0.8.0 起 `src/assets/templates/<id>/` 可带 `template.json` 元数据（引擎读取、不安装进项目，D18），
> 已落地 `dsh-plugin` 与 `obsidian-plugin` 两个模板；v0.9.0 起 `src/assets/skills/` 提供可复制技能包与
> `catalog.json`，引擎按模板落点复制并（Obsidian）建 `.dsh/skills` 相对链接（D19）；v0.10.0 起 host 导出
> `Config`（`projectParent` volatile）供 DSH 设置服务生成表单，client 在 `view/settings-card.js` 画
> 「插件」页的配置卡片（`plugins.bundle.config`，经 `ctx.configForms` 读写 profile 配置，D21）；
> v0.11.0 起面板样式统一走 `view/theme.js` 注入的 **DSH 设计令牌样式表**（类名 `vibe-*`，颜色 / 圆角 / 字体
> 消费宿主 `--dsw-*` / `--dsh-*` 变量并带深色 fallback，2026-11-04）；
> v0.12.0 起新增**会话交接**：host `model/handover.js`（交接文案纯函数）+ `controller/session-handover.js`
> （`ctx.sessionController.create` / `prompt` 适配与降级），client `model/handover.js` + 两个向导的终态跳转
> （`ctx.uiWorkspace.openSession`，D23）；v0.13.0 起新增**项目详情子页**（R-12）：client
> `model/project-detail.js` + `viewmodel/use-project-detail.js` + `view/detail-panel.js`，
> 只消费既有只读 `GET /project?path=`（host 零改动、路由仍 5 条、详情页不写盘，D24）；
> v0.14.0 起主页 / 空态只留一个「新建项目」入口（`view/components.js` 的 `PageSwitch` 连接创建 / 纳管子页），
> 工作台面板内容区左下角挂「设置」占位按钮（`StudioFrame` 外壳 + `PanelSettingsButton` 绝对定位，纯占位、不打开内容，D25）。
> **v0.15.0（R-21 / 路径 B）把目录改成「kernel + capabilities」**：host 侧新增
> `host/kernel/`（能力注册表 / operation 注册表 / 路由挂载 / 任务命名空间 / 分域路径 / 配置聚合 / 资产根 / 信封 / 错误）
> 与 `host/capabilities/projects/{controller,model}`；client 侧新增 `client/kernel/`（身份常量 / 信封 / 页面注册表）
> 与 `client/capabilities/projects/{model,viewmodel,view,pages}`；canonical 路由为 `/dsh-vibe-studio/projects/...`，
> 旧 5 条插件级 URL 作为 alias 长期保留（§7 第 5 步）。
> **v0.16.0（R-22 / 路径 A）**：新增第二个能力 `capabilities/tasks`（host：index + 2 controller + 3 model；
> client：constants / model / viewmodel / view / pages），并把 client 的**样式注入 + 基础样式块**（`kernel/theme.js`）、
> **通用组件**（`kernel/ui.js`）、**能力导航注册表**（`kernel/capabilities.js`）提到 kernel；
> 能力之间仍零 import，共享层只经 kernel（D22 / D27）。
> **v0.17.0（R-26 / 路径 A）**：会话能力从 projects 泛化到 kernel `kernel/session.js`（create + prompt + list +
> 会话事件订阅；projects 的 `session-handover.js` 退化为只负责交接文案 + 结果形状的薄封装）；tasks 新增
> `controller/dispatcher.js`（就绪队列 / 并发上限 / 同项目互斥 / 失败退避 / 暂停 / 30s 对账 / `turn/end` 回流）、
> `controller/tracker.js`（派单跟踪表，纯内存 + 对账重建）与 `model/task-brief.js`（任务简报纯函数），
> 路由 7 → 9 条（`handoff` / `dispatch`）；client tasks 新增派单条 / 会话小节 / 5s 轮询，组合根把
> `uiWorkspace.openSession` 注入任务页 props（与 projects 同一适配）。
> **v0.19.0（R-28 / 路径 A）**：projects 能力的「详情页」升级为**项目工作台**（页内 概览 / 待办 / 差异 三 tab）——
> host 新增 `capabilities/projects/model/status.js`（只读解析项目内 `.vibe-studio/status.json`）与
> `model/todos.js`（待办单一聚合）；`GET /projects/item` 增量返回 `status` / `statusError` / `todos` / `todosError`；
> 任务读面由**组合根**注入 `readTasks`（projects 不 import tasks 目录）；assets 新增内置技能 `project-status`；
> client `view/detail-panel.js` → `view/workspace-panel.js`、新增 `model/project-status.js`（展示口径），
> 页面 id `detail` → `workspace`；不新增能力 / 面板 / 路由。提案：[0022](changes/0022-project-workspace.md)。
> **v0.19.1（R-28 修正）**：工作台收敛为**单页**（状态 / 事实 / 待办同屏），差异改为按钮进入的只读子页；
> `workspace-panel.js` 内新增 `WorkspaceDiffPanel` 与页面 id `workspace-diff`（同一能力内的第二个页面），
> 页面注册总数 5 → 6；host / 契约 / 存储零改动。提案：[0023](changes/0023-workspace-single-page.md)。
> **v0.19.2（R-28 修正 2）**：补齐差异从工作台主页移入**设置页**（页面 id `workspace-diff` → `settings`）；
> `kernel/ui.js` 的设置按钮接 `onClick`（组合根注入切页），`WorkspaceDiffPanel` → `WorkspaceSettingsPanel`；
> host / 契约零改动。提案：[0024](changes/0024-settings-page-diff.md)。
> **v0.18.0（R-27 / 路径 A）**：client 座位从「一个工作台面板」扩为「工作台 / 任务两块面板」——
> `sidebar.panellist` 两个入口（`vibe-studio` / `vibe-studio-tasks`）+ 同名 `main` key；
> `app.js` 抽出 `PanelShell` / 新增 `TasksPanel`（装配层取 `useDashboard` 项目清单 + 任务页渲染），
> `kernel/capabilities.js` 增加 `panel` 归属与 `capabilitiesForPanel`，单能力面板不渲染导航；
> host / 路由 / 存储零改动。
> 2026-11-04：新增内容资产目录 `src/assets/`（模板与技能包随插件分发，D12）；
> 同日 `src/host/{controller,model}` 从"预留"变为已建；v0.5.0 主页看板（R-8）曾以 `src/client.js`
> 单文件过渡态落地；**v0.6.0（R-9 创建子页）触发 §7 第 2.1 条的拆分条件，已迁到 `src/client/**`
> 分层（model / viewmodel / view + app.js），并由零依赖的 `scripts/build-client.mjs` 拼装成
> `lib/client.js`**（未接 Vite：client 只用 `React.createElement`，没有 JSX / TS 的编译需求）；
> v0.7.0（R-10 纳管子页）在同一分层里新增 `model/adopt-form.js`、`viewmodel/job-tracker.js`、
> `viewmodel/use-adopt-wizard.js`、`view/adopt-panel.js`，并把创建 / 纳管共用的任务轮询收进 job-tracker；
> v0.7.1（R-15 主页显示已创建项目）在 host 侧新增 `model/recent-store.js`（本机缓存，不入库），
> 读面 `projects` 合并缓存；client 侧只在既有 model / view / app 里加 `recent` 标记与完成提示，
> 没有新增顶层目录。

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
├── src/                  # 手写源码（唯一源码位置）
│   ├── index.js          # host 组合根：export name + apply(ctx) + Config（projectParent / autoDispatch / maxRunningSessions，D21 / D28）
│   ├── assets/           # 内容资产（非代码）：模板与技能包，随插件分发（D12）
│   │   ├── templates/    # 项目模板：<template-id>/（占位符变量 + template.json 元数据，由引擎渲染）
│   │   │   ├── dsh-plugin/        # 已落地：最小 DSH 插件骨架
│   │   │   └── obsidian-plugin/   # v0.8.0 已落地：Obsidian 社区插件骨架 + docs 骨架
│   │   └── skills/       # v0.9.0 已落地：可复制技能包 <skill-id>/ + catalog.json（按模板落点复制）
│   ├── host/             # host 半身（v0.4.0 起；v0.15.0 按能力纵切）
│   │   ├── kernel/       # 跨能力契约：capability（能力注册表）· operations（operation 注册表）· routes（canonical + alias 挂载）· jobs（jobId 命名空间）· job-table · log-buffer · store（本机存储路径）· config（根 Config 聚合）· paths（资产根）· http（信封 / 请求体）· errors · session（会话桥：建会话 + 投递 + 事件订阅，v0.17.0）
│   │   └── capabilities/
│   │       ├── projects/ # 项目能力：index.js（描述符：canonical 路由 + 旧 URL alias）+ controller（handlers · operations · session-handover）+ model（manifest · discover · recent-store · template · template-variables · skills · handover · plan · apply · git）
│   │       └── tasks/    # 任务能力（v0.16.0；v0.17.0 起含派单）：index.js（9 条 canonical 路由 + 调度器装配）+ controller（handlers · operations · dispatcher · tracker）+ model（task · task-brief · task-store · activity）
│   └── client/           # client 半身（v0.6.0 起 MVVM；v0.15.0 按能力纵切；v0.18.0 起工作台 / 任务双面板；由 scripts/build-client.mjs 拼装）
│       ├── kernel/       # 插件身份常量（PANEL_KEY / ROUTE_BASE / 配置命名空间）· api（信封 / 请求）· pages（页面注册表）
│       │                 # · capabilities（能力注册表 + panel 归属）· theme（样式注入 + 基础样式块）· ui（通用组件）
│       ├── capabilities/
│       │   ├── projects/ # 项目能力：constants（页面 id / canonical 路径）· model · viewmodel · view · pages（四页注册进 kernel）
│       │   └── tasks/    # 任务能力（v0.16.0；v0.17.0 起含派单）：constants · model · viewmodel · view（看板 / 卡片 / 抽屉 / 筛选 / 派单条）· pages（注册任务页）
│       └── app.js        # 组合根：两块面板的双座位注册（main / sidebar.panellist）+ 面板外壳（PanelShell / StudioFrame）+ TasksPanel + 页面注册表渲染 + 契约导出
├── lib/                  # 构建产物：client.js（由 src/client/** 拼装，随源码提交；不手写）
├── docs/                 # 长期文档：一文档一主题，kebab-case（索引见 docs/README.md）
│   ├── README.md         # 文档索引 + 维护约定（新增文档必须在此登记）
│   ├── mainline.md       # 主线与硬约束：当前状态 / INV / 推进顺序 / 决策 / 红线 / 验收 / 流程
│   ├── roadmap.md        # 需求账本：当前状态 / 需求池 / 非目标
│   ├── structure.md      # 本文件：目录布局与分层纪律的单一来源
│   ├── modules/          # 功能台账：index.json（schema 1，27 条功能单元）+ 高频条目详解（v0.20.0）
│   ├── product-vision.md # 产品愿景（初步设想，可删减）：四页结构 / 执行模型 / 数据锚点
│   └── changes/          # 变更提案：README（索引 / 状态机）+ template.md + NNNN-*.md
├── .agents/skills/       # 项目技能：一技能一目录 + SKILL.md（v0.3.1 起）
│   └── vibe-studio-plan/ # 计划模式：只讨论 / 调研 / 写文档，不写实现
├── scripts/              # 自检 / 工具脚本
│   ├── check-docs.mjs    # 文档↔源码配对 + 索引覆盖 + 链接不悬空 + 版本一致（pnpm check 的一环）
│   ├── build-client.mjs  # 把 src/client/** 拼装成 lib/client.js（零依赖；--check 校验产物一致）
│   ├── probe-host.mjs    # host 探针：假 ctx 拉起 apply()，覆盖数据面 / 引擎 / 配置 schema / 任务能力 / 派单调度 / 工作台读面（96 项断言）
│   └── probe-client.mjs  # client 探针：假 ModuleLoader / React / slots + 假 fetch（146 项断言，含项目工作台单页 / 设置页 / 双面板座位 / 任务看板 / 派单展示与轮询）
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
| kernel（host / client） | 跨能力契约：能力 / operation / 路由 / 任务 / 存储 / 配置 / 信封 / 页面注册表；client kernel 另含能力注册表（`capabilities`，含 panel 归属）、样式注入与基础样式块（`theme`）、通用组件（`ui`） | import 任何 `capabilities/**`；写业务规则 |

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
| `docs/` | 长期文档 | 一文档一主题；索引在 `docs/README.md`；新增文档在同一次变更里登记到索引；需求状态只写 `roadmap.md`，提案状态只写 `changes/` |
| `docs/modules/` | 功能台账与条目详解 | `index.json`（`schema: 1`）是**唯一语义源**，`owns` 覆盖由 `scripts/build-modules.mjs --check` 校验；不落第二份生成物；详解只写"怎么用 / 红线"，规则链接回 mainline / 本文件（v0.20.0） |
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

每一步都在**同一次变更**里同步：`README.md`（结构 / 文档索引 / 版本历史）、本文件、`AGENTS.md`。

> 多能力目标布局（`kernel` + `capabilities`）的结论来自 [capability-architecture.md](capability-architecture.md)；
> P0 已按 [0016](changes/0016-capability-kernel-p0.md) 的路径 B 落地（v0.15.0），本文件 §2 即当前实际布局。

## 8. 自检

```bash
pnpm check                        # 拼装产物 + 语法 + host / client 探针 + 文档↔源码配对 + 索引覆盖 / 链接 + 版本一致
node scripts/build-client.mjs     # 只拼装 client（src/client/** → lib/client.js）
node scripts/build-client.mjs --check   # 产物与源码必须一致
node scripts/build-modules.mjs --check  # 功能台账：src/**/*.js 是否全部有归属（漏登记即红）
node scripts/probe-client.mjs     # 只跑 client 探针（假 ModuleLoader / 假 React / 假 slots；不渲染真实 DOM、零联网）
node scripts/check-docs.mjs --allow     # 确属纯代码微调时显式豁免（commit message 写理由）

# 结构抽查（有输出即违反 §3 依赖方向 / 纵切纪律，需修）
ls src/host                        # 只应有 kernel/ 与 capabilities/
ls src/client                      # 只应有 kernel/、capabilities/ 与 app.js
grep -rn "react" src/client/capabilities/*/model/    # 应为空：Model 不碰 React
```
