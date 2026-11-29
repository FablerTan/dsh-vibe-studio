# AGENTS.md — dsh-vibe-studio 开发纪律

> 供 AI 代理与人类开发者共用：**在本插件里动手前先读本文件**。
> 本文件只放**本插件自己的入口与硬性纪律**（各目录用途、文档在哪、改完怎么验收）；
> 仓库级规则见上级 [`../../AGENTS.md`](../../AGENTS.md)，功能 / 用法 / 版本历史见 [`README.md`](./README.md)。
>
> 本插件是 DSH 的 **vibe coding 工作台**（host+client 双半身）。
> **当前版本 / 版本历史** 见 [README.md](./README.md)；**需求状态** 见 [docs/roadmap.md](./docs/roadmap.md)
> （已完成的老需求在 [docs/roadmap-archive.md](./docs/roadmap-archive.md)，不必读）；硬约束见
> [docs/mainline.md](./docs/mainline.md)，已拍板决策按编号查 [docs/decisions.md](./docs/decisions.md)。
> 一句话现状：host（projects / tasks / sketches / remote 四个能力的 canonical 路由 + 旧 alias、模板 / 计划 / 零覆盖执行 / git / hook 引擎、`Config`）与 client（左栏「工作台」一个入口、宿主右栏「UI/UX」tab、
> 「插件」页配置卡片、按项目 MCP 分配、AI 发布待办工具（R-88））两半身均已落地，分别由 `scripts/probe-host.mjs` /
> `scripts/probe-client.mjs` 覆盖；client 源码在 `src/client/**`，由 `scripts/build-client.mjs` 拼装成 `lib/client.js`。
> 项目技能：开发循环五件（计划/提案/复用/收尾/文档归属；plan/proposal/ship/docs 随 dsh 与 xcode，modules 仅 dsh）+
> 内容资产 `project-status` / `project-modules` / `project-ui` / `project-diagnose` / `xcode-dev-loop`；
> **v0.82.0 起复制进项目、由工作台技能区块管理**（[`skill-ops.js`](./src/host/capabilities/projects/model/skill-ops.js)）。

## 0. 各目录 / 文件用途（快速地图）

> 只写「放什么 + 硬规则」。**版本流水不在这里**（看 README 版本历史），**需求状态不在这里**
> （看 [docs/roadmap.md](./docs/roadmap.md) §2 / §3）。

| 路径 | 用途 | 规则 |
|---|---|---|
| `src/` | **全部手写源码的唯一位置** | 源码不放在 `src/` 以外；不生成产物 |
| `src/index.js` | host 组合根：`export const name` + `apply(ctx)` + `Config` | 只做装配，不堆业务逻辑；配置 schema 只在入口声明，读取走 `normalizeConfig` 的实时 getter；teardown 逐个 `capability.dispose?.()` |
| `src/client/` | client 半身，按能力纵切：`kernel/`（身份常量 · 信封 / 错误提示注册表 · 页面注册表 · 能力注册表 `panel` 归属 · 样式注入与基础块 · 通用组件 · 检索交互（`/` `@` 纯函数 / 状态机 / 菜单）+ `capabilities/{projects,tasks,sketches,remote}/`（各自 `constants` · `model` · `viewmodel` · `view` · `pages`；`sketches` 无 `pages`、走 `seats`（右栏 tab，D47）；`remote` 不注册页面、走工作台弹层；view = `ui-canvas` / `ui-preview` / `ui-tree` / `ui-inspector` / `ui-palette` / `theme`）+ `app.js` 组合根（座位注册 · 面板外壳 · 弹层分派 · 能力过滤 · `openSession` 注入）+ `app-probe.js`（探针导出面，测试面与装配分离） | 能力之间零 import、只经 kernel；Model 不碰 React、不 import 上层（[structure.md](./docs/structure.md) §3）；**新增文件必须登记 `scripts/build-client.mjs` 的 `SOURCES`**，产物 `lib/client.js` 随源码提交 |
| `src/host/` | host 半身，按能力纵切：`kernel/`（能力注册表 · operations 注册表 · 路由挂载 · jobs 命名空间 · job-table / log-buffer · store（`pathOf` / `domainPathOf`）· config · paths · http（信封 / 通用错误码 + 能力自述码表）· errors · session 会话桥）+ `capabilities/{projects,tasks,sketches,remote}/`（描述符 `index.js`（canonical 路由 + 旧 alias + 错误码表）· `controller/`（handlers · operations · 各能力专属：`related` / `agent-tool` / `todo-publish` / `gateway`）· `model/`） | 业务逻辑只落能力目录；kernel 只放跨能力机制、不 import 能力；入口只做装配；`sketches` 与 client 共享信封常量 `ANNOTATIONS_FORMAT` / `SIZE_FORMAT`，**必须两侧同值**（漂移 = 保存全 400；探针断言） |
| `src/assets/` | 内容资产：`templates/<id>/`（含 `template.json` 元数据）+ `skills/<skill-id>/` 与 `catalog.json`（`project-*` ×4、`vibe-studio-*`、`xcode-dev-loop`） | **非代码**：包内是**种子**，用户层在 `<DSH_HOME>/vibe-studio/`（D91）；校验逻辑在引擎（INV-1）；复制进项目 `.agents/skills/`；改行为 bump `version` |
| `lib/` | **构建产物** | `client.js` 由 `scripts/build-client.mjs` 零依赖拼装；**不手写**，产物随源码提交 |
| `vibe-studio.json` | 项目锚点（本仓亦被管理）+ 可选 `related` 关联项目（R-88） | 「被管理项目」的唯一判定（INV-10）；改它等于改本仓在插件里的身份 |
| `.vibe-studio/` | 项目内数据：`status.json`（AI 判断）+ `modules.json`（台账）+ `mcp.json`（MCP）+ `sketch/index.json`（目录，AI 写、插件只读）+ `sketch/<kebab>.html`（真源）+ `sketch/<kebab>.annotations.json`（旁注）+ `sketch/<kebab>.notes.json`（设计说明，插件只读）+ `sketch/<kebab>.size.json`（页面尺寸；插件写、AI 只读） | **可写三处**：`mcp.json`（D39 / D57）、`sketch/*.annotations.json`（D46）与 `sketch/*.size.json`（D90），均只在用户点击后写；`.html` / `.notes.json` 只在主页删除时删（R-76 / R-99）；`status.json` / `modules.json` **插件只读**；本仓 `modules.json` 由脚本派生 |
| `docs/` | 长期文档，一文档一主题（kebab-case） | 索引见 [docs/README.md](./docs/README.md)；新增文档必须在索引登记；活文档与历史快照分开 |
| `docs/mainline.md` | **主线与硬约束（活文档）**：状态 / 目标 / INV / 推进顺序 / 走偏红线 / 验收 | 新需求先对照；改约束先改它并记日期与理由；**§4 只指向决策表** |
| `docs/decisions.md` · `docs/changelog.md` | **只追加档案**：决策登记 `D1…`（一条一行）/ 完整版本历史（README 只留最近十条） | 按编号 `grep` 一行，**别整份读**；只追加、不改旧行；不设体量预算 |
| `docs/roadmap.md` | **需求账本（活文档）**：当前阶段 / 最近六项滚动窗口 / 未开工 / 非目标 / 维护规则 | **只写「到哪一步」**；需求状态只在这里与存档里维护；体量受 `check-docs` 棘轮约束 |
| `docs/roadmap-archive.md` | **需求存档（历史快照）**：已交付 `R-<n>` 一行一条（名称 / 落地版本 / 提案） | 只追加、不重编；**平时不必读** |
| `docs/changes/` | **变更提案**：README（索引 / 状态机）+ `template.md` + `NNNN-*.md` | 改运行行为前先写提案（≥ 2 条路径），用户选路后再实施；索引行只写状态，不写实施叙事 |
| `docs/structure.md` | 结构约束的单一来源：目录 / 分层 / 产物边界 / 迁移路线 | 改布局先改它，再改代码；§7 只留**生效口径 + 一句话迁移史**，逐版本细节进提案与 changelog |
| `docs/modules/` | **功能台账**：`units/*.json`（事实源）+ `index.json`（生成，`schema: 1`）+ `retrieval.json` + 高频条目详解 | 落功能前先查（复用优先，D31 / 提案 0025）；`owns` 覆盖由 `build-modules.mjs --check` 承重 |
| `docs/product-vision.md` · `docs/capability-architecture.md` · `docs/dev-loop-skills.md` · `docs/sketches.md` · `docs/project-diagnose.md` | 产品愿景 / 多能力架构规划 / 开发循环与闸门设计 / 界面页面格式（ui-html/v1 + 旁注）/ 诊断技能设计 | 排阶段、新增能力、定闸门、改格式、做体检前读 |
| `.agents/skills/` | **项目技能副本**（v0.82.0 / R-91）：由基础库复制，工作台「设置 → 技能」管理 | 随项目入库；改正文把 `version` 写成 `<项目 id>+<基线>` |
| `scripts/` | 自检 / 工具脚本：`check-docs.mjs`（文档闸门）· `build-modules.mjs`（台账校验）· `eval-modules.mjs`（台账检索自测）· `build-client.mjs`（拼装 client）· `probe-host.mjs` / `probe-client.mjs`（行为断言）· `next-id.mjs` / `integrate.mjs`（编号 / 集成） | 断言条数以探针输出为准，文档不复述；新增 client 源文件必须同步 `build-client.mjs` 的清单；闸门判据写在脚本头部注释，不在文档里抄第二份 |
| `package.json` · `cordis.patch.yml` · `pnpm-workspace.yaml` | 包元数据 / bundle patch / pnpm 安装开关 | `main` → `src/`、`exports["./client"]` → `lib/client.js`；`peerDependencies` 只声明宿主提供的 `@deepseek-ai/schemastery`（D21）；插件目录**不安装**依赖 |
| `.gitignore` | 忽略依赖与产物 | `node_modules/` `dist/` `.pnpm-store/` `*.log` `.DS_Store` |
| `README.md` · `AGENTS.md` | 总览 / 用法 / 版本历史 · 本文件（入口与硬性纪律） | 行为与版本变化同变更更新；结构 / 验收方式变化时更新本文件 |

**尚未建立、出现时在本表登记**：`locale/`、`icon.svg`、`tests/`、`vite.config.ts`、`tsconfig.json`。

## 1. 文档在哪、各写什么（文档优先：先读后写）

| 用途 | 位置 | 何时看 |
|---|---|---|
| 本插件总览 / 用法 / 激活 / 结构 / 版本历史 | [`README.md`](./README.md) | 任何任务第一步 |
| 当前状态 / 目标 / 硬约束（INV）/ 推进顺序 / 红线 / 验收 | [`docs/mainline.md`](./docs/mainline.md) | 立项、选型、评审前 |
| 某条已拍板决策的结论与理由 | [`docs/decisions.md`](./docs/decisions.md)（按 `Dn` 查一行） | 选型、评审、查「当初为什么这么定」 |
| 有哪些能力要做、到哪一步 | [`docs/roadmap.md`](./docs/roadmap.md)（活文档：当前阶段 / 最近六项 / 未开工） | 接需求、排顺序时 |
| 某个老需求当初怎么落地 | [`docs/roadmap-archive.md`](./docs/roadmap-archive.md)（历史快照，一行一条） | 查老 `R-<n>` 时；平时不必读 |
| 改运行行为的提案流程与模板 | [`docs/changes/`](./docs/changes/README.md) | 动手改功能 / BUG 前 |
| 目录布局 / 分层与依赖方向 / 迁移路线 | [`docs/structure.md`](./docs/structure.md) | 新增文件、拆目录、接构建链前 |
| 多能力架构规划 / 拆分阈值 / 迁移阶段 | [`docs/capability-architecture.md`](./docs/capability-architecture.md) | 新增能力、拆包、定接口前 |
| 计划模式（只讨论 / 调研 / 写文档） | [`src/assets/skills/vibe-studio-plan/SKILL.md`](./src/assets/skills/vibe-studio-plan/SKILL.md) | 需求讨论、方案对比、写提案前；**加工具 / 新能力先判模式级 vs 功能级**（D38；技能 `references/placement.md`） |
| 开发循环（复用判断 / 收尾 / 文档归属） | [`docs/dev-loop-skills.md`](./docs/dev-loop-skills.md) + [`src/assets/skills/`](./src/assets/skills/vibe-studio-modules/SKILL.md) | 落功能前（modules）、提交前（ship / docs） |
| 功能台账：有什么可复用的 / 能不能升级 / 用它的红线 | [`docs/modules/index.json`](./docs/modules/index.json) | 落功能前先查（复用优先，D31） |
| 机制细节 / 设计取舍 / 已知问题 | `docs/`（一文档一主题，kebab-case） | 读写机制、改行为前 |
| 入口与硬性纪律 | 本文件 | 动手前 |
| 仓库纪律 / 范围约束 / 提交纪律 / 链接加载 | 上级 [`../../AGENTS.md`](../../AGENTS.md) | 跨插件协作、装入 profile 前 |
| 渲染树 / UI 选座 / 工程形态 | 上级 [`../../docs/`](../../docs/) | 选 slot、搭骨架时 |
| 正式需求规格（SHALL 语义） | 暂无（需求由 [`docs/changes/`](./docs/changes/README.md) 提案承载） | 需要外部规格工具时再评估，不手抄第二份 |

- 探索顺序固定为 **文档 → 规格 → 源码**；文档与代码冲突时以代码 / 单一实现源为准，并**顺手修正腐化文档**。
- 新增文档时在 [`docs/README.md`](./docs/README.md) 与根 `README.md` 的「文档索引」各登记一行（路径 + 一句话描述），
  **不在插件根目录放散文件**；`pnpm check` 会校验索引覆盖与相对链接不悬空。

## 2. 硬性纪律

1. **结构**：`src/` 是唯一手写源码位置，`lib/` 只放构建产物（当前只有 `lib/client.js`，由脚本生成）；新代码按
   [`docs/structure.md`](./docs/structure.md) §3 落层，**不要继续堆进入口文件**；
   文件名 kebab-case（入口 `index.js` / `client.js` 例外）。模板与技能这类**内容资产**放
   `src/assets/`，不写成 JS（D12）。改布局时**先改 `docs/structure.md`**。
2. **文档同步**：改了行为 / 交互 / 工具 schema / 版本号 / 装配面 → 在**同一次变更**里同步
   `README.md`（版本历史）与 `docs/` 对应文档（含 `docs/roadmap.md` 的活跃窗口与
   `docs/roadmap-archive.md` 的存档行），不留「先写代码、文档后补」的债。
   **活文档只写「现在」，历史段落进档案（`roadmap-archive` / `changelog` / `decisions`）**——混装是它们长到几十 KB 的唯一原因。
3. **提交前跑 `pnpm check`**（任务 worktree 的钩子自动改跑 `pnpm check:branch`）：闸门 = `node --check src/index.js` + `node scripts/build-client.mjs`
   + `node --check lib/client.js` + `node scripts/probe-host.mjs` + `node scripts/probe-client.mjs`
   + `node scripts/check-docs.mjs` + `node scripts/build-modules.mjs --check`（+ `eval-modules.mjs`）。
   - **两个探针是行为测试**：host 覆盖数据面 / 引擎 / 计划与执行 / 路径安全 / 降级 / 任务调度 / 工作台读面 / 按项目 MCP；
     client 覆盖注册契约 / 信封与错误码 / 渲染与交互 / 空态与错误态（假 ctx / 假 fetch / 假 React，零联网）。
     逐节清单在脚本里，**条数以脚本输出为准**。
   - **`check-docs.mjs` 是文档闸门**：配对 / 索引覆盖 / 链接不悬空 / 版本一致（v0.45.1 起判据收紧：**README 顶部横幅的
     `当前版本 vX.Y.Z` 必须等于 `package.json`**；旧的「出现过就算过」曾让横幅落后两个版本仍全绿）/ 头部流水棘轮 / 提案状态一致 /
     能力精确配对 / 易变计数禁令 / 豁免留痕 / **文档体量棘轮**（只锁活文档；`changelog` / `decisions` /
     `roadmap-archive` 三份只追加档案不设预算）。
     判据写在脚本头部注释里（不在文档里抄第二份），设计与升级历史见
     [`docs/dev-loop-skills.md`](./docs/dev-loop-skills.md) §8。
   - **`build-modules.mjs --check` 校验台账**：`src/**/*.js`（排除 `src/assets/**`）每文件恰好一条单元覆盖、
     `entry` ∈ `owns`、`constraints` 只引用真实存在的 `INV-n`（mainline）/ `Dn`（decisions）、`level: full` 完备性、
     `detail` 棘轮；`eval-modules.mjs` 守检索质量基线（hit@1 / hit@3）。
   - 任一环红 = 未完成。纯代码微调要豁免配对：`--allow=<理由>` + commit message 带 `allow=<理由>`
     （按任务分支分组：代码 / 文档分两次提交不算违规）；历史既成事实登记在脚本 `AUDIT_ALLOW`（写清文档在哪）。留痕，审计会查。
4. **零外部依赖 / 永不 crash boot**：`lib/` 必须自包含；host 只用 `node:` 内置模块
   （唯一例外：配置 schema 用宿主自带的 `@deepseek-ai/schemastery`，在 `peerDependencies` 声明、
   由 profile 解析到宿主副本，**不打包、不安装第三方依赖**；取不到时降级为无 `Config`，见 `decisions.md` D21 / 提案 0009）；
   `apply(ctx)` 取不到服务 / slot 时**静默返回**，绝不抛错。
5. **提交纪律**：Conventional Commits、中文 subject（`<主题>: <一句话描述>`）；
   每完成一个操作就在**本插件自己的 git 仓**提交（`git add -A && git commit`），不要攒大提交。
6. **不自行 kill / 重启 DSH**：装配 / 依赖加载类改动在交付说明标注「需要用户重启该 profile 的 GUI」。
7. **范围**：上级仓库当前只做文档梳理与空骨架；实现功能前先落文档 / 规格，或由用户显式解除约束。
8. **产物与源码分离**：`lib/` 里的文件由 `scripts/` 生成（v0.6.0 起为 `build-client.mjs`），不从 `lib/` 反向手写；
   产物随源码一起提交（插件通过 `link:` 从仓库目录加载）。
9. **先提案后代码**：会改变运行行为的改动（功能 / BUG / 优化）先在
   [`docs/roadmap.md`](./docs/roadmap.md) 登记 `R-<n>`，再按
   [`docs/changes/template.md`](./docs/changes/template.md) 写提案（含 ≥ 2 条实现路径对比）→
   用户选路（提案 `approved`）→ 再按提案执行；「顺手一起做」视为违规。
   只改文档 / 注释 / 格式，或用户当轮已明确指定具体项，不在此列。
   分支任务只写分片、不写共享账本；合并后跑 `pnpm integrate`。
10. **View 样式统一走 DSH 设计令牌**：样式注入器与基础块在 `src/client/kernel/theme.js`，
    各能力只 `registerStyleBlock('<id>', css)` 注册片段；类名统一 `vibe-*`，
    颜色 / 圆角 / 字体消费宿主 `--dsw-*` / `--dsh-*` 变量；
    **不写死颜色值与内联主题色**，不引第三方 CSS / 图标包 / UI 组件包（INV-4 / `decisions.md` D22 / D27）。
11. **前端界面不用 ASCII 画**：页面 / 弹层 / 状态稿写成 `.vibe-studio/sketch/*.html`（`ui-html/v1`）
    并在画布标注；ASCII 只用于非界面的结构 / 流程。

## 3. 自检 / 验收（改完跑一遍）

```bash
pnpm check                        # 拼装 + 语法 + 双探针 + 文档配对 / 索引 / 链接 / 版本一致
node scripts/build-client.mjs     # 只拼装 client（src/client/** → lib/client.js，零第三方依赖；先查清单覆盖 + 顶层判重）
node scripts/build-modules.mjs --check   # 功能台账：src/**/*.js 是否全部有归属（漏登记即红）
node scripts/build-modules.mjs --emit-project   # 派生本仓的 .vibe-studio/modules.json（唯一写盘路径）
node scripts/build-modules.mjs --emit-index     # 由 units/ 生成 modules/index.json
node scripts/eval-modules.mjs            # 台账检索自测：hit@1 / hit@3 低于基线即红（--verbose 看 top3）
node scripts/probe-host.mjs       # 只跑 host 探针（假 ctx / webServer / subprocess，零联网）
node scripts/probe-client.mjs     # 只跑 client 探针（假 ModuleLoader / 假 React + hook 运行器，不装真实 React、零联网）
node --check src/index.js && node --check lib/client.js
node -e "import('./src/index.js').then(m => console.log(m.name))"   # 应输出 dsh-vibe-studio
git status --short                # 确认没把源码写进 lib/、没有未同步文档
```

> host 探针会验证配置 schema（`Config`），解析 `@deepseek-ai/schemastery` 依赖仓库根
> `node_modules/` 的共享副本（PROFILES.md §2）；插件目录本身不安装依赖（`pnpm-workspace.yaml`）。

结构抽查（目录建起来后才有输出；有输出即违反 §3 依赖方向，需修）：

```bash
node scripts/build-client.mjs --check                      # 产物与源码必须一致（不一致即忘记重新拼装）
grep -rn "react" src/client/capabilities/*/model/ 2>/dev/null            # 应为空：Model 不碰 React
grep -rnE "from '.*(view|viewmodel)" src/client/capabilities/*/model/ 2>/dev/null   # 应为空：Model 不依赖上层
```

## 4. 参考

- 仓库纪律与范围：[`../../AGENTS.md`](../../AGENTS.md)
- 文档入口 / 索引：[`docs/README.md`](./docs/README.md)
- 主线与硬约束：[`docs/mainline.md`](./docs/mainline.md)
- 需求账本：[`docs/roadmap.md`](./docs/roadmap.md)（活文档）· [`docs/roadmap-archive.md`](./docs/roadmap-archive.md)（存档）
- 提案流程与模板：[`docs/changes/README.md`](./docs/changes/README.md)、[`docs/changes/template.md`](./docs/changes/template.md)
- 本插件结构约束：[`docs/structure.md`](./docs/structure.md)
- 计划模式技能：[`src/assets/skills/vibe-studio-plan/SKILL.md`](./src/assets/skills/vibe-studio-plan/SKILL.md)
- 分层 / 构建链活样例：`self-made/dsh-image-studio/`（MVVM + MVC）、
  `self-made/dsh-live-preview/`（Vite + wrap-client）、`self-made/dsh-web-client/`（工程形态基线）
- 渲染树 / 选座：`../../docs/dsh-ui-render-tree.md`
