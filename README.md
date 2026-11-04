# dsh-vibe-studio

DSH 的 **vibe coding 工作台**插件（自制，独立 git 仓；host + client 双半身）：在 GUI 里
**看见、创建、纳管** DSH 插件与 Obsidian 插件项目，把「新项目落地」从命令行搬进图形界面。
**项目初始化是它落地的第一个能力**，后续辅助能力在同一工作台里扩展。

> **状态：v0.3.1 空骨架，功能未实现**（2026-11-04 由 `dsh-project-init` 更名）。
> 结构约束与文档体系沿用 v0.2.x：手写源码在 `src/`，`lib/` 预留构建产物，`docs/` + `AGENTS.md` +
> `pnpm check` 闸门就位；v0.3.1 新增项目技能
> [`.agents/skills/vibe-studio-plan/`](./.agents/skills/vibe-studio-plan/SKILL.md)
> （计划模式：只讨论 / 调研 / 写文档，不写实现）；
> [`docs/mainline.md`](./docs/mainline.md)（主线与硬约束）、
> [`docs/roadmap.md`](./docs/roadmap.md)（需求账本）、[`docs/changes/`](./docs/changes/README.md)
> （变更提案流程）继续有效。2026-11-04 补产品愿景
> [`docs/product-vision.md`](./docs/product-vision.md)（初步设想，随进度可删减）。
> 接口与面板在 v1 落地。工程形态对齐兄弟插件
> `self-made/dsh-image-studio/`、`self-made/dsh-live-preview/` 的「源码 / 产物分离」。

## 这个插件要做什么（规划）

**定位：项目管理 + 初始化工作台。** 左栏一个入口进入插件主页：主页用卡片看板列出
「被插件管理的项目」（DSH 插件 / Obsidian 插件），右上角两个按钮——**新建项目**与
**纳管已有项目**（把已存在但没被管理的项目接进来，零覆盖补齐）。

- **创建子页**：填基础信息（项目名 / 显示名 / 目标位置）→ 选模板与 skills → 是否启用 git（默认是）
  → 是否写提交前检查 → **计划预览** → 执行并逐行看日志。
- **纳管子页**：扫描既有项目 → 差异预览 → 非破坏补齐。
- **项目详情子页**：元信息；结构 / 流程可视化属后续阶段。
- **执行模型（B）**：确定性步骤由宿主程序完成；结束后开一个绑定该项目目录的独立 DSH 会话
  投递交接，失败时携带失败阶段与原始 stderr 交给会话兜底。

完整设想（含术语与限制）见 [`docs/product-vision.md`](./docs/product-vision.md)；当前仍未实现。
**为什么叫 studio**：工作台是容器，初始化只是其中一项能力，后续能力在同一入口扩展，
不再改插件名 / 包名 / 路由前缀；agent 工具保持 `project_init`。

原则：**脚手架规则只有一个实现源 = 本插件**——模板、字段校验、id 推导、版本一致性由插件内的
引擎与资产（`src/assets/`）实现；面板、工具与会话都只调这一个 operation 层，文档与仓库技能不再
复述第二份规则（INV-1）。主线与需求账本见 [`docs/mainline.md`](./docs/mainline.md) 与
[`docs/roadmap.md`](./docs/roadmap.md)。

规划中的 host 契约（均未实现；前缀 = 插件名，见提案 0002）：

| 方法 | 路径 | 作用 |
| --- | --- | --- |
| GET | `/dsh-vibe-studio/projects` | 项目清单（只读） |
| GET | `/dsh-vibe-studio/project?path=` | 单项目详情与差异（只读） |
| POST | `/dsh-vibe-studio/run` | 起 `plan` / `apply` 任务，返回 `jobId` |
| GET | `/dsh-vibe-studio/state?job=` | 轮询任务状态与逐行日志 |
| POST | `/dsh-vibe-studio/cancel` | 取消当前任务 |

agent 工具规划为 `project_init`，与面板共用同一个 operation 层。界面文案预留走 client locale
服务（`label` 用 thunk，切语言不用重注册）。

## 用法

当前为空骨架：装进 profile 后**无任何可见 UI / 工具副作用**，只用于把 link + bundle 组合
链路验通。接口与面板在 v1 落地。

## 激活

```bash
dsh plugin --profile <name> add link:/Users/fabler/dsh/dsh-plugin/self-made/dsh-vibe-studio
# 装完需重启该 profile 的 GUI 才生效

# 验证
ls -la ~/.dsh/profiles/<name>/node_modules/dsh-vibe-studio
cat ~/.dsh/profiles/<name>/package.json     # dependencies + dsh.profile.bundles

# 回滚
dsh plugin --profile <name> remove dsh-vibe-studio
```

## 技能（计划模式）

本项目技能在 [`.agents/skills/vibe-studio-plan/SKILL.md`](./.agents/skills/vibe-studio-plan/SKILL.md)，
触发语：「进入计划模式 / 先讨论不要写代码 / 只调研写文档 / 先出方案再动手」。

进入后只做三件事：**讨论**（问题拆解、方案对比、ASCII 图）、**调研**（文档 → 源码只读）、
**写文档**（README / `docs/` / 提案 / roadmap 登记）。**不写实现、不改 `src/` 与装配面**；
需要动代码时先落提案、等用户选路 approved。若当前 profile 启用了宿主级
`@deepseek-ai/dsh-plan-mode`，`/plan` 可叠加使用，二者不冲突。

## 结构

```
dsh-vibe-studio/
├── package.json          # name + main / exports（指向 src/）+ dsh.bundle.patch + dsh.client
├── cordis.patch.yml      # bundle patch：把插件行插入 profile roster
├── src/                  # 全部手写源码（唯一源码位置）
│   ├── assets/           # 内容资产（模板 / 技能包；随插件分发，非代码）
│   ├── index.js          # host 组合根：export name + apply(ctx)
│   └── client.js         # client 组合根：手写 ModuleLoader 注册壳（过渡态）
├── lib/                  # 构建产物预留目录（当前为空，不放手写源码）
├── docs/                 # 长期文档：索引 + 主线 + 路线图 + 结构 + 提案（见 docs/README.md）
│   ├── README.md         # 文档索引 + 维护约定
│   ├── mainline.md       # 主线与硬约束（当前状态 / INV / 推进顺序 / 决策 / 红线）
│   ├── roadmap.md        # 需求账本（当前状态 / 需求池 / 非目标）
│   ├── structure.md      # 结构约束单一来源（目录 / 分层 / 产物边界 / 迁移）
│   ├── product-vision.md # 产品愿景（初步设想）：四页结构 / 执行模型 / 数据锚点
│   └── changes/          # 变更提案：README（索引 / 状态机）+ template.md + NNNN-*.md
├── .agents/skills/       # 项目技能（v0.3.1 起）
│   └── vibe-studio-plan/ # 计划模式：只讨论 / 调研 / 写文档，不写实现
│       └── SKILL.md
├── scripts/              # check-docs.mjs（配对 + 索引覆盖 + 链接 + 版本一致）
├── AGENTS.md             # 各目录用途、文档位置、开发纪律、验收命令
├── README.md
└── .gitignore
```

规划中、尚未落地：`openspec/`、`locale/{en,zh}.json`、`icon.svg`、`tests/`；
client 半身需要 JSX 时接 Vite 构建链（`src/client.tsx` → `lib/client.js`，路径与纪律见
[`docs/structure.md`](./docs/structure.md) §7）。

## 文档索引

| 文档 | 内容 |
| --- | --- |
| [`docs/README.md`](./docs/README.md) | **文档索引 + 维护约定**：动代码前先读哪里、新增文档怎么登记 |
| [`docs/mainline.md`](./docs/mainline.md) | **主线与硬约束**：当前状态 / 目标 / INV / 推进顺序 / 走偏红线 / 决策登记 / 验收门槛 |
| [`docs/roadmap.md`](./docs/roadmap.md) | 需求账本：当前状态、需求池（未开工）、候选、非目标 |
| [`docs/changes/`](./docs/changes/README.md) | 变更提案流程：改运行行为前先写（≥ 2 条路径对比）+ 模板 + 状态机 |
| [`docs/structure.md`](./docs/structure.md) | 目录布局、分层与依赖方向（MVVM / MVC）、产物边界、迁移路线、自检 |
| [`docs/product-vision.md`](./docs/product-vision.md) | 产品愿景（初步设想）：主页 / 创建 / 纳管 / 详情四页、执行模型、数据锚点、术语与限制 |
| [`.agents/skills/vibe-studio-plan/SKILL.md`](./.agents/skills/vibe-studio-plan/SKILL.md) | 计划模式技能：只讨论 / 调研 / 写文档，不写实现 |
| [`AGENTS.md`](./AGENTS.md) | 各目录 / 文件用途地图、文档位置、硬性纪律、验收命令 |
| [`../../AGENTS.md`](../../AGENTS.md) | 仓库级纪律：范围约束、提交纪律、链接加载 |
| [`../../docs/dsh-ui-render-tree.md`](../../docs/dsh-ui-render-tree.md) | 渲染树 / UI 选座速查（面板占座时先读） |

## 开发

```bash
pnpm check     # 语法检查（src/index.js、src/client.js）+ 文档↔源码配对 + 索引覆盖 / 链接 + 版本一致
```

## 版本历史

- **v0.3.1**（2026-11-04）：新增项目技能
  [`.agents/skills/vibe-studio-plan/`](./.agents/skills/vibe-studio-plan/SKILL.md)「计划模式」——
  只做讨论、调研与文档产出（README / docs / 提案 / roadmap 登记），不写实现代码、不改装配面；
  同步 `AGENTS.md` 目录地图与 `docs/` 索引 / 结构与版本基线。仍无功能实现。
- **v0.3.0**（2026-11-04）：更名 `dsh-project-init` → `dsh-vibe-studio`——目录 / 包名 / 插件 id /
  路由前缀（`/dsh-vibe-studio/...`）/ 文档全部对齐；定位从「项目初始化面板」扩展为「vibe coding
  工作台」，项目初始化成为首个能力（能力标识保留：面板 `project-init`、工具 `project_init`）。
  无功能实现。
- **v0.2.1**（2026-11-04）：文档体系落地——新增 [`docs/README.md`](./docs/README.md)（索引 + 维护约定）、
  [`docs/mainline.md`](./docs/mainline.md)（主线 / INV / 推进顺序 / 决策 / 红线）、
  [`docs/roadmap.md`](./docs/roadmap.md)（需求账本：未开工，暂不占号）、
  [`docs/changes/`](./docs/changes/README.md)（提案索引 / 状态机 / 模板）；
  `scripts/check-docs.mjs` 增加索引覆盖与相对链接校验；无功能实现。
- **v0.2.0**（2026-11-04）：结构约束落地——手写源码迁入 `src/`，`lib/` 改为构建产物预留目录，
  新增 `docs/structure.md`、`AGENTS.md`、`scripts/check-docs.mjs` 与 `pnpm check` 闸门；
  无功能实现。
- **v0.1.0**（2026-11-04）：初始化空骨架——bundle 元数据、host / client 空入口。
  无功能实现。
