# 结构约束 — dsh-vibe-studio

> 本文件是本插件**目录布局与分层纪律的单一来源**；入口与验收纪律见 [`../AGENTS.md`](../AGENTS.md)，
> 功能 / 用法见 [`../README.md`](../README.md)。改布局时**先改本文件**，再改代码。
>
> 当前布局 = `kernel` + `capabilities/{projects,tasks,sketches,remote}`：§2 是实际目录树，§3 是分层与依赖方向，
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
├── .vibe-studio/         # 项目内数据：status.json（AI 判断，只读）+ modules.json（功能台账，派生，只读）+ mcp.json（MCP 分配，v0.26.0 起可写）+ sketch/<kebab>.html（页面真源，只读）+ sketch/<kebab>.annotations.json（旁注，v0.44.0 起可写，D46）
├── src/                  # 手写源码（唯一源码位置）
│   ├── index.js          # host 组合根：export name + apply(ctx) + Config（projectParent / autoDispatch / maxRunningSessions，D21 / D28）
│   ├── assets/           # 内容资产（非代码）：模板与技能，随插件分发（D12）
│   │   ├── templates/    # 项目模板：<template-id>/（占位符变量 + template.json 元数据，由引擎渲染）
│   │   │   ├── dsh-plugin/        # 已落地：最小 DSH 插件骨架
│   │   │   ├── obsidian-plugin/   # v0.8.0 已落地：Obsidian 社区插件骨架 + docs 骨架
│   │   │   └── xcode-app/         # v0.76.0 已落地；v0.77.0 补 docs/ 骨架（无 package.json / src）
│   │   └── skills/       # 技能基础库 <skill-id>/ + catalog.json（v0.9.0）；三模板统一复制进项目 .agents/skills（v0.82.0 / R-91）；含 project-* ×4、vibe-studio-*、xcode-dev-loop、hci-design
│   ├── host/             # host 半身（v0.4.0 起；v0.15.0 按能力纵切）
│   │   ├── kernel/       # 跨能力契约：capability（能力注册表）· operations（operation 注册表）· routes（canonical + alias 挂载）· jobs（jobId 命名空间）· job-table · log-buffer · store（本机存储路径）· config（根 Config 聚合）· paths（资产根）· http（信封 / 请求体）· errors · session（会话桥）
│   │   └── capabilities/
│   │       ├── projects/ # 项目能力：index.js（描述符：canonical 路由 + 旧 URL alias）+ controller（handlers · operations · session-handover · agent-mcp）+ model（manifest · discover · recent-store · template · template-variables · skills · skill-text · skill-ops · handover · plan · apply · git · status · todos · modules · mcp · related · config-sessions）
│   │       ├── tasks/    # 任务能力（v0.16.0；v0.17.0 起含派单）：index.js（canonical 路由 + 调度器装配）+ controller（handlers · operations · dispatcher · tracker · agent-tool（v0.78.0））+ model（task · task-brief · task-store · activity · todo-publish（v0.78.0））
│   │       ├── sketches/ # 界面页面能力（v0.29.0 起；v0.44.0 HTML 真源；v0.60.0 可删页面）：index.js（4 条 canonical 路由 + SKETCH_ERROR_STATUS）+ controller（handlers · operations）+ model（sketch：页面 HTML 只读 + 旁注原子写 / 删除页面（HTML + 旁注，带 htmlDigest）/ 两个 digest / 上限 / 符号链接拒绝；index.json 只读；host 只存不解释语义）
│   │       └── remote/   # 局域网只读网关（v0.79.0 / R-25）：index.js（5 条 admin 路由）+ controller（gateway · pairing · operations · handlers）+ model（protocol · state-store · devices-store）；默认关闭，只白名单透传读面
│   └── client/           # client 半身（v0.6.0 起 MVVM；v0.15.0 按能力纵切；v0.55.0 起只剩工作台一块面板，任务看板改弹层；由 scripts/build-client.mjs 拼装）
│       ├── kernel/       # 插件身份常量 · api（信封 / 请求 / 错误提示）· skills（技能条目归一化）· mention（`/` `@` 检索：纯函数 / 状态机 / 菜单，v0.66.0）· pages（页面注册表）
│       │                 # · capabilities（能力注册表 + panel 归属）· theme（样式注入 + 基础样式块）· ui（通用组件）
│       ├── capabilities/
│       │   ├── projects/ # 项目能力：constants（页面 id / canonical 路径）· model（mcp · config-session）· viewmodel（use-project-mcp）· view（mcp-section）· pages（注册进 kernel）
│       │   ├── tasks/    # 任务能力（v0.16.0；v0.17.0 起含派单）：constants（含 `OVERLAY_TASKS` / `OVERLAY_TASK` / `OVERLAY_TASK_CREATE`）· model · viewmodel（use-tasks：加载 / 轮询 / 写动作）· view（看板 / 卡片 / 列 / 列内新建 / 筛选 / 详情抽屉 task-detail / 弹层宿主 task-detail-panel / 样式块）；R-70 起不注册页面；R-71 起由工作台弹层承载（R-74 详情 / v0.62.0 新建模式）
│       │   ├── sketches/ # 界面页面能力（HTML 真源 / 右栏 tab）：constants（座位身份 / 契约）· model（ui-html / scene / 旁注 / 元素树 / page-tree / page-status / page-nav / 差异 / HTTP / 会话消息）· viewmodel（use-ui-panel：草稿 / 选中 / 状态筛选 / 保存 / 检查更新 / 两步删除；use-ui-canvas：cwd → 项目）· view（ui-home 项目主页（树 + 状态筛选 + 删除）/ ui-status 状态组件 / ui-canvas 页态壳与摆放 / ui-preview / ui-tree / ui-inspector / ui-palette / theme）· seats（右栏 tab 类型 + body + 会话头部入口）
│       │   └── remote/   # 手机访问弹层（v0.79.0 / R-25）：constants（路径 / 文案 / 错误提示）· model（remote-api 请求与读面归一）· viewmodel（use-remote）· view（remote-panel · theme）；不注册页面、不占座位
│       └── app.js        # 组合根：一块面板的座位注册（main / sidebar.panellist：工作台）+ 面板外壳（PanelShell / StudioFrame）+ 页面注册表渲染 + **弹层分派**（`OverlayDialog`，尺寸档 default / narrow / page / board；v0.55.0 起含任务看板）+ 右栏画布注册（`registerUiCanvas`，项目 = 会话 cwd，不再跨能力注入项目读面）+ 契约导出；`app-probe.js`（v0.39.0）= 探针导出面（测试面与装配分离）
├── lib/                  # 构建产物：client.js（由 src/client/** 拼装，随源码提交；不手写）
├── docs/                 # 长期文档：一文档一主题，kebab-case（索引见 docs/README.md）
│   ├── README.md         # 文档索引 + 维护约定（新增文档必须在此登记）
│   ├── mainline.md       # 主线与硬约束（活文档）：当前状态 / INV / 推进顺序 / 红线 / 验收 / 流程
│   ├── decisions.md      # 决策登记（档案）：D1… 一条一行，只追加；INV 仍只在 mainline §2
│   ├── changelog.md      # 完整版本历史（档案）：README 只留最近十条
│   ├── roadmap.md        # 需求账本（活文档）：当前阶段 / 最近六项已完成滚动窗口 / 未开工 / 非目标
│   ├── roadmap-archive.md # 需求存档（历史快照）：已交付 R-<n> 一行一条，平时不必读
│   ├── structure.md      # 本文件：目录布局与分层纪律的单一来源
│   ├── sketches.md       # 界面页面格式（ui-html/v1 + ui-html-annotations/v1：规范 / 元素树 / 旁注 / 面板交互 / 错误码）
│   ├── dev-loop-skills.md # 开发循环技能体系（plan/proposal/ship/docs + modules + xcode-dev-loop + 台账 / 闸门）
│   ├── capability-architecture.md # 多能力架构规划（纵切 / 内核契约 / 拆分阈值）
│   ├── forge-integration.md # forge 套装接入调研（2026-11-06，调研稿）
│   ├── project-diagnose.md # 项目诊断技能设计（R-53 / v0.38.0）
│   ├── modules/          # 功能台账：index.json（schema 1）+ retrieval.json（检索用例）+ 高频条目详解
│   ├── product-vision.md # 产品愿景（初步设想，可删减）：四页结构 / 执行模型 / 数据锚点
│   └── changes/          # 变更提案：README（索引 / 状态机）+ template.md + NNNN-*.md
├── scripts/              # 自检 / 工具脚本
│   ├── check-docs.mjs    # 文档闸门九件事：配对 / 索引 / 链接 / 版本 / 流水棘轮 / 提案状态 / 能力配对 / 计数 / 豁免留痕
│   ├── build-modules.mjs # 功能台账校验：文件全覆盖 + entry / constraints / detail / full 完备性（--json 展开）
│   ├── eval-modules.mjs  # 台账检索自测：retrieval.json 用例的 hit@1 / hit@3 对比基线（--verbose 看 top3）
│   ├── build-client.mjs  # 把 src/client/** 拼装成 lib/client.js（零依赖；--check 校验产物一致）
│   ├── probe-host.mjs    # host 探针：假 ctx 拉起 apply()，覆盖数据面 / 引擎 / 配置 schema / 任务能力 / 派单调度 / 工作台读面
│   └── probe-client.mjs  # client 探针：假 ModuleLoader / React / slots + 假 fetch（含工作台主页 / 弹层流程 / 项目详情 / 设置与 MCP / 旁注画布）
├── AGENTS.md             # 给 agent / 人的入口与硬性纪律
├── README.md             # 总览 / 用法 / 结构 / 文档索引 / 版本历史
└── .gitignore
```

**尚未建立、出现时同步登记**：`locale/{en,zh}.json`、`icon.svg`、`tests/`、
`vite.config.ts`、`tsconfig.json`。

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
| kernel（host / client） | 跨能力契约：能力 / operation / 路由 / 任务 / 存储 / 配置 / 信封 / 页面注册表；client kernel 另含能力注册表（`capabilities`，含 panel 归属）、样式注入与基础样式块（`theme`）、通用组件（`ui`）、检索交互（`mention`） | import 任何 `capabilities/**`；写业务规则；错误码 / 用户文案词表由能力自述、kernel 只留通用码与兜底（v0.39.0 / D42） |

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
| `src/assets/` | 内容资产**种子**：模板 / 技能包 | **不是代码**：只放模板与技能文本，不放 JS；随源码提交并通过 `files` 分发；校验逻辑不写在这里（INV-1 单一源在引擎）。模板目录可带 `template.json` 元数据（引擎读取、**不安装**进项目，D18）；技能来源目录带 `catalog.json`（名称 / 说明从各 `SKILL.md` frontmatter 读，D19）。用户层在 `<DSH_HOME>/vibe-studio/`，同 id 用户层赢（D91） |
| `src/host/kernel/`、`src/client/kernel/` | 跨能力契约层 | 只放能力无关的机制（能力 / operation / 路由 / 任务 / 存储 / 配置 / 信封 / 页面注册表；client 另含能力注册表 / 样式注入 / 通用组件）；不 import 任何 `capabilities/**` |
| `src/host/capabilities/`、`src/client/capabilities/` | 能力纵切模块 | 一个能力一个目录（`<id>/`）；能力之间零 import、只经 kernel；新增能力 = 新目录 + 注册描述符 |
| `lib/` | 构建产物 | **不手写**；接构建后由 `scripts/` 生成并随源码提交（插件从仓库 `link:` 加载） |
| `docs/` | 长期文档 | 一文档一主题；索引在 `docs/README.md`；新增文档在同一次变更里登记到索引；需求状态只写 `roadmap.md`（活跃）与 `roadmap-archive.md`（已交付存档），提案状态只写 `changes/`；**活文档**（README / AGENTS / roadmap / changes 索引 / mainline / structure）受 `check-docs` 体量棘轮约束（只许持平或下降），**只追加档案**（`changelog.md` / `decisions.md` / `roadmap-archive.md`）不设预算 |
| `.vibe-studio/` | 项目内数据（随项目进 git；`mcp.json` / `sketch/*.annotations.json` 两处可写，其余只读） | `status.json`（AI 判断，技能 `project-status`）+ `modules.json`（功能台账，技能 `project-modules`；**本仓这份由 `build-modules.mjs --emit-project` 派生**，事实源仍是 `docs/modules/index.json`）+ `mcp.json`（MCP 分配，D39 可写）+ `sketch/<kebab>.html`（页面真源，只读）+ `sketch/<kebab>.annotations.json`（旁注，D46 可写）；缺文件 = 未初始化，坏文件只给 `*Error` |
| `vibe-studio.json` | 项目锚点（`schema: 1`：id / displayName / template / skills / git / createdAt） | 「被插件管理」的**唯一**判定依据（INV-10）；本仓这份是**演示用**，让工作台能打开自己（v0.23.2 起） |
| `docs/modules/` | 功能台账与条目详解 | `index.json`（`schema: 1`）是**唯一语义源**，`owns` 覆盖由 `scripts/build-modules.mjs --check` 校验；`retrieval.json` 的用例由 `scripts/eval-modules.mjs` 跑分（hit@1 基线棘轮）；不落第二份生成物；详解只写"怎么用 / 红线"，规则链接回 mainline / 本文件 |
| `.agents/skills/` | **项目技能副本**（v0.82.0 / R-91 / D78） | 创建 / 纳管时复制，之后由「设置 → 技能」安装 / 更新 / 删除；宿主 provider 按项目根读取；旧 `skills/` 与 `.dsh/skills` 链接只读提示清理 |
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
5. **v0.15.0 ~ v0.43.0 的结构迁移（已落地，细节见各提案与 [changelog.md](changelog.md)）**：
   - v0.15.0 内核接缝（[0016](changes/0016-capability-kernel-p0.md)）：host `kernel` + `capabilities/projects`，client `kernel` +
     `capabilities/projects/{model,viewmodel,view}` + `pages.js`；canonical 路由 + 旧 URL alias，operation 注册表替代 `action/kind`
     联合，jobId 带能力前缀。**后续新增能力照此加目录 + 注册描述符，不再搬目录。**
   - v0.16.0 第二个能力 `tasks`；v0.18.0 任务独立左栏入口；v0.29.0 第三个能力 `sketches`；v0.37.0 曾为第三对座位「UI/UX」，
     **v0.45.0 起该座位退役**，`sketches` 改为宿主右栏 tab 类型（D47 / [0056](changes/0056-rightbar-ui-canvas.md)），
     client 组合根回到两块面板 + 一个右栏注册函数。
   - v0.26.0 项目 MCP（[0034](changes/0034-mcp-management.md)）、v0.34.x / v0.36.0 示意图契约与画布（[0039](changes/0039-sketch-element-model.md) /
     [0042](changes/0042-merge-size-and-fill.md) / [0045](changes/0045-sketch-canvas-fit.md)）、v0.39.0 解耦（[0050](changes/0050-decoupling.md)）、
     v0.42.0 `sketches` 的 View 按职责拆段（[0053](changes/0053-sketches-view-split.md)：段文件在前、入口文件只做装配）、
     v0.43.0 开发循环四件套通用化并迁入 `src/assets/skills/`（内容资产；v0.77.0 起 plan/ship/docs 挂 dsh 与 xcode，modules 仅 dsh）、
     v0.49.0 技能改由插件按会话 cwd 直发（[0060](changes/0060-skills-via-provider.md)）、v0.82.0 又改回项目副本并由工作台管理（[0090](changes/0090-project-skill-copies.md)）、
     v0.44.0 `sketches` 数据形态反转（[0055](changes/0055-html-ui-canvas.md)：HTML 真源 + 旁注，原契约 / 投影 / 画布 / 编辑器整体退役；
     分层口径不变，仍是 constants · model · viewmodel · view · pages）、
     v0.60.0 画布落点改成**项目主页**并拆出 `view/ui-home.js`（[0072](changes/0072-ui-ux-project-home.md)：项目只跟会话 cwd、
     两个顶栏下拉退役、主页两步删除；分层不变，仍是一页一个 view 文件 + 装配在 ui-canvas.js）。
   - **仍然生效的口径**：目录布局以 §2 为准（不再逐版本重述）；新页面 / 新能力的落层规则见 §3；产物边界见 §6。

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
