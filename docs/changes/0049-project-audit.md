---
status: done
created: 2026-11-11
scope: docs
requires: R-53
issue: 首次实跑 `project-diagnose` 的体检记录：结构 / 源码与文档一致性 / 功能耦合的分级报告（只读，不改源码）
---

# 0049 项目诊断报告：dsh-vibe-studio（2026-11-11）

> 关联技能：`project-diagnose`（v0.38.0 / `R-53`）· 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 诊断范围：v0.38.0 / HEAD `98a8005`（工作树另有 `.vibe-studio/sketch/sketch-1.json` 未提交改动，早于本轮、与本轮无关）
> 诊断方式：`diagnose.mjs`（Markdown 报告 + `--json` 连跑两次比对确定性）+ 人工逐条复核 + `pnpm check`

- 总评：**解耦热点（4 分）** —— M3 契约双写 2 分（kernel 词表）+ M4 组合根 2 分；按 `checks.md` §9 必须产出解耦提案
  → [0050](0050-decoupling.md)（`draft`，待用户选路）。
- 一句话结论：**依赖方向健康**（跨能力 import / kernel → 能力 / client Model 碰 React 均为 0）；两个真实热点是
  **host 与 client 两侧 kernel 各自持有三家能力的错误码与文案**、**`src/client/app.js` 在长业务**；
  另有 8 处文档事实腐化（不计分，进单点修正）与 5 个 >800 行文件（不计分，进拆分批次）。

## 0. 摘要

| # | 结论 | 证据 |
|---|---|---|
| 1 | 依赖方向零违规：跨能力 import 0、kernel → 能力 0、Model 碰 React / 上层 0 | `diagnose.mjs` `dep-direction` = pass；独立 grep 复核见 §1 |
| 2 | 真实耦合热点一：kernel 持有能力专属词表（错误码 + 用户文案），加能力必改 kernel | `src/host/kernel/http.js:31,35-37`；`src/client/kernel/api.js:104,108-110` |
| 3 | 真实耦合热点二：组合根在长业务，且体量近四成是探针导出块 | `src/client/app.js:278,301-360,393-442,444-481,543-868`（近 20 次提交改 7 次） |
| 4 | 文档腐化 8 处（10 条事实）：格式常量 / 原语计数 / 可写口径 / 状态词 / 目录树 | 见 §5 表 |
| 5 | 既有闸门全绿，所以耦合结论有效（不触发「先修闸门」） | 见 §7 |
| 6 | 文件体量：11 个 >500 行、5 个 >800 行；只进拆分批次 | 见 §4 |

## 1. 依赖方向（`dep-direction`）— pass

- 结论：相对 import 提取结果 **跨能力 0 条 / kernel → 能力 0 条 / client `model/` 碰 React 或上层 0 处**，
  `docs/structure.md` §3 的单向依赖未被违反。
- 独立复核（不依赖扫描器）：
  - `grep -rn "capabilities/" src/host/kernel/ src/client/kernel/` 只命中一行注释（`src/client/kernel/constants.js:5`），无真实 import；
  - `grep -rn "from '.*capabilities/(projects|tasks|sketches)" src/host/capabilities/*/` 无输出；
  - `grep -rnE "from '.*(view|viewmodel)|react" src/client/capabilities/*/model/` 无输出。
- 候选与复核：无（扫描器 0 条候选）。

## 2. 契约双写（`contract-duplication`）— fail

- 结论：7 条候选，其中 **2 条计分（medium）**。三类事实：
  - **(a) kernel 词表（medium ×2）**：`src/host/kernel/http.js:31`（`TASK_REVISION_CONFLICT`）与 `:35-37`
    （`TASK_PROJECT_REQUIRED` / `TASK_PROJECT_UNAVAILABLE` / `TASK_ALREADY_RUNNING`）把 **tasks 能力的语义**写进 kernel；
    同一张 `STATUS_BY_CODE` 里另有 `PLAN_STALE`（projects）、`STORE_*`（tasks）等能力专属码，未知码靠 `INTERNAL` 兜底。
    client 侧 `src/client/kernel/api.js:104,108-110` 把同一批码的**用户下一步文案**写进 kernel，附近还有
    `PLAN_*` / `SESSION_*` 文案。→ 每加一个能力都要改两侧 kernel，违反 structure.md §3「kernel 不写业务规则」。
  - **(b) 路由 / 协议字面量双写（low ×3，探针有行为覆盖）**：host 描述符 `src/host/capabilities/projects/index.js:22`
    （`/dsh-vibe-studio`）↔ client `src/client/kernel/constants.js:16`；`projects/index.js:38`（`/item`）↔
    `src/client/capabilities/projects/constants.js:26`；`src/host/capabilities/sketches/index.js:40`（`/operations/save`）↔ client 同名常量。
  - **(c) 枚举双写（low ×2，探针有行为覆盖）**：host `src/host/capabilities/tasks/model/task.js:19` `STATUS_GROUPS`、
    `:22` `PRIORITIES` ↔ client `src/client/capabilities/tasks/constants.js:54,67` 同名同值。
- 已守住的同类（info，不计分）：跨半身格式常量 `SKETCH_FORMAT = 'ui-sketch/v3'` 两侧同值
  （`src/host/capabilities/sketches/model/sketch.js:36` ↔ `src/client/capabilities/sketches/model/sketch-contract.js:14`），
  且 client 探针直接断言两侧同值（v0.32.1 事故后加的护栏）——这是「契约双写」的正面样例：双写不可避免，但要有同值断言。
- 候选与复核：

| 严重度 | 位置 | 现象 | 复核结论 |
|---|---|---|---|
| medium | `src/host/kernel/http.js:31,35-37` | tasks 专属错误码 + 状态码表在 kernel | **真问题**：kernel 词表；加能力必改 |
| medium | `src/client/kernel/api.js:104,108-110` | tasks 专属错误码的用户文案在 kernel | **真问题**：同上，且与 host 表无跨半身同值断言 |
| low | `src/host/capabilities/projects/index.js:22` | `/dsh-vibe-studio` 字面量 host / client 各一份 | 可记录：行为有探针覆盖，暂不解耦 |
| low | `src/host/capabilities/projects/index.js:38` | `/item` 字面量双写 | 同上 |
| low | `src/host/capabilities/sketches/index.js:40` | `/operations/save` 字面量双写 | 同上 |
| low | `src/host/capabilities/tasks/model/task.js:19` | `STATUS_GROUPS` 两侧同名同值 | 同上（枚举是两侧契约，靠探针守） |
| low | `src/host/capabilities/tasks/model/task.js:22` | `PRIORITIES` 两侧同名同值 | 同上 |

- **需要计分的条数与理由：M3 = 2**（两条 kernel 词表各 +1；low 不计分）。

## 3. 入口与组合根（`entry-fat`）— fail

- 结论：`src/index.js` 220 行（`wc -l`；扫描器按行数组计 221）、近 20 次提交改 **0** 次 → 纯装配，正常（pass 侧）。
  `src/client/app.js` **869 行**（`wc -l`；扫描器计 870）、近 20 次提交改 **7** 次 → 同时命中「体量大 + 改动频繁」。
- 业务段人工判断（按职责看，不按行数看）：
  - 真装配：面板内能力导航（29-78）· 三块面板组件骨架（81-360）· `uiWorkspace` 会话打开绑定（393-442）·
    「插件」页配置卡片注册（451-481）· 座位注册（484-517）· 插件契约导出（519-541）。
  - **本属能力的状态**：`sketchPanelMemory`（278）与 `SketchesPanel` 的「默认最近项目 / 记住上次草图 / 自动打开 /
    换项目清会话」（301-360）——这正是 `sketches` 能力的会话内状态，按 D30 / D38 的纪律应在其 viewmodel。
  - `__internals` 探针导出块（543-868，约 326 行）是测试面，不承载运行行为，但**计入体量**——也是 M4 命中的一半原因。
- 结论：**真热点**（装配层在长业务 + 频繁改），M4 计 +2。候选人判断保留；拆分抓手见 §4 与 §11。

| 严重度 | 位置 | 现象 | 复核结论 |
|---|---|---|---|
| high | `src/client/app.js:1` | 869 行，近 20 次提交改 7 次 | **真问题**：装配层在长业务（详见上） |

## 4. 文件体量（`file-layer`）— 不参与耦合总评

- 结论：11 个文件 >500 行、5 个文件 >800 行（`src/assets/` 不计）。体量大 ≠ 耦合，只进拆分批次。

| 文件 | `wc -l` | 职责判断 | 建议 |
|---|---|---|---|
| `src/client/capabilities/sketches/view/theme.js` | 1581 | 纯样式表（多个区域块拼在一个注册里） | 按区域拆多个 `registerStyleBlock` 片段；收益中 |
| `src/client/capabilities/sketches/view/sketch-canvas.js` | 1226 | 画布渲染 + 角标 + 插槽 + 拖拽混合 | 优先按职责拆 |
| `src/client/capabilities/sketches/view/sketch-inspector.js` | 954 | 字段行 + 折叠分组 + 动作编辑 | 优先拆 |
| `src/client/capabilities/sketches/view/sketch-panel.js` | 901 | 页壳 + 横幅 + 顶栏 | 优先拆 |
| `src/client/app.js` | 869 | 见 §3；其中约 326 行是探针导出块 | 探针导出外移（纯搬运） |
| `src/client/capabilities/sketches/viewmodel/use-sketch-editor.js` | 776 | 编辑会话（切换确认 / 草稿 / 历史） | 可选 |
| `src/client/capabilities/projects/view/workspace-panel.js` | 735 | 工作台单页（状态 / 待办 / 事实 / 差异入口） | 可选 |
| `src/client/capabilities/sketches/model/sketch-contract.js` | 674 | 契约 / 校验 / 压缩树（单一实现源） | **不建议拆**（一张注册表，拆开更难查） |
| `src/client/capabilities/projects/view/theme.js` | 592 | 纯样式表 | 可选 |
| `src/client/capabilities/sketches/model/sketch-elements.js` | 560 | 原语 / 变体 / 语义标签注册表 | **不建议拆**（同上） |

- 建议拆分批次：**纯搬运、不改逻辑**；client 新增 / 移动文件必须同步 `scripts/build-client.mjs` 的 `SOURCES`
  并重建 `lib/client.js`，每步 `pnpm check` 全绿。

## 5. 源码与文档一致性（`doc-claim`）— fail

- 结论：扫描器 21 条候选（6 条 medium），人工复核后**保留 8 处位置 / 10 条事实**；
  另在 `docs/README.md` 索引行与 `docs/structure.md` 目录树人工补出扫描器未覆盖的腐化。
- 不一致清单（全部是「描述现在」的文档；版本历史 / 提案正文 / 迁移路线等快照不参与对账）：

| 位置 | 文档说 | 真值 | 判定 |
|---|---|---|---|
| `README.md:47` | `ui-sketch/v2`；**11 个原语** | `ui-sketch/v3`（`SKETCH_FORMAT`）；12 个原语（`SKETCH_PRIMITIVES` 含 `screen`） | 腐化（2 条） |
| `README.md:53` | 调色板「11 个原语 + 常用组合」 | 12 个原语 | 腐化 |
| `README.md:375` | 文档索引行：`ui-sketch/v2`；11 个原语与变体 | v3；12 个原语 | 腐化（2 条） |
| `README.md:384` | 技能索引行：「v0.32.0 起讲 v2」；11 原语 | 技能现在讲 v3（`SKILL.md` 首行）；12 原语 | 腐化（2 条） |
| `docs/README.md:16` | 索引行：`ui-sketch/v2`；「口径以提案 0039 为准」；技能讲 v2 | v3（v3 由提案 **0042** / `R-47` 落地，0039 只到 v2 模型）；技能讲 v3 | 腐化（扫描器未报，人工补） |
| `docs/structure.md:24` | `.vibe-studio/`：`mcp.json`「v0.26.0 起唯一可写」 | D39 + D40 后**两处可写**：`mcp.json` 与 `sketch/**` | 腐化 |
| `docs/structure.md:111` | `.vibe-studio/`「插件只读」 | 同上（两处可写；`status.json` / `modules.json` 才只读） | 腐化 |
| `docs/dev-loop-skills.md:8` | 「**B 阶段待提案**（项目内台账 + 工作台渲染）」 | `R-29` 已落地（v0.23.0 起） | 状态词滞后（腐化） |
| `docs/structure.md` §2 目录树 | `docs/` 子树只列 7 项、`.agents/skills/` 只列 `vibe-studio-plan` | 实有 `sketches.md` / `capability-architecture.md` / `dev-loop-skills.md` / `forge-integration.md` / `project-diagnose.md`；技能 8 个 | 腐化（info：树是速查，非唯一事实源） |

- 影响：这些都是「读文档的人会被带偏」的事实错误（格式常量写错会直接导致 AI 按旧格式产出、保存被 400 拒），
  但**不计入耦合总评**，按单点修正处理（§10 批次 2）。本轮按用户口径「腐化另记」只登记、不修。

> 与 [project-diagnose.md](../project-diagnose.md) §1.2 的上轮腐化清单对照（首次实跑的校准目标）：
> `mainline` 版本基线已随 v0.38.0 修正（现与 `package.json` 一致）；`ui-sketch/v2` ×4、structure 的
> `.vibe-studio/` 可写口径、`dev-loop-skills` 状态词、`docs/README.md` 索引行**全部复现**；另人工补出
> `structure.md` §2 目录树一处（扫描器不覆盖「目录树 ↔ 真实目录」）。

## 6. 涟漪半径（`ripple`）— pass（不参与计分）

- 结论：最近 20 次提交的文件数**中位数 10 / 最大 27**（`9475508` 尺寸与弹性合并）；
  命中必备同改类别：文档 / 探针 / 版本号 / 生成物（`lib/client.js`）/ 台账。
- 政策耦合 vs 设计耦合：
  - **政策耦合（故意的大半径，不算缺陷）**：一次 client 行为改动要同改源码 + `lib/client.js` + 探针 + 台账 +
    派生台账 + README + docs + 版本号——这是 AGENTS §2 / INV-8 的纪律要求。
  - **设计耦合（可证的两处）**：① 新增一个能力必须改 `src/client/app.js`（座位注册 / 面板组件，R-51 即如此）；
    ② 新增一个能力的错误码必须改两侧 kernel（§2）。二者正是本次的两个热点，其余半径都是政策耦合。

| 严重度 | 位置 | 证据 | 复核结论 |
|---|---|---|---|
| info | `git` | 中位数 10 文件 / 最大 27 文件 | 政策耦合为主；设计耦合已收敛到 §2 / §3 两个热点 |

## 7. 既有闸门状态（`doc-gate`）

| 命令 | 退出码 | 摘要 |
|---|---|---|
| `pnpm check` | **0** | 全绿：语法 + 产物一致 + host / client 探针全通过 + 文档校验 + 台账校验 + 检索自测（断言与台账条数以脚本输出为准） |
| `node scripts/check-docs.mjs` | **0** | 文档校验通过（版本 0.38.0；头部流水棘轮 4/5 以内） |
| `node scripts/build-modules.mjs --check` | **0** | 台账校验通过：`src/**/*.js` 全覆盖、entry / constraints / detail / full 完备性全绿 |
| `node scripts/build-client.mjs --check` | **0** | `lib/client.js` 与 `src/client/**` 一致 |
| `node scripts/eval-modules.mjs` | **0** | 台账检索自测通过（hit@1 / hit@3 不低于基线） |

- 结论：**全绿 → 耦合结论有效**；本轮不触发「先修闸门」。注意：闸门只证明「文档被碰过」，
  不证明「写对了」——§5 的 8 处腐化在全绿下依然存在，这正是本技能的补位价值。

## 8. 文件归属（`inventory`）

- 结论：**全覆盖**，无未归属源码文件（`build-modules --check` 退出码 0；条数以脚本输出为准）。
- 无候选。

## 9. 误报排除

| 候选（category:path:line） | 为什么是误报 |
|---|---|
| `doc-claim:AGENTS.md:27` | `.vibe-studio/` 行已明确写「可写两处：`mcp.json` 与 `sketch/**`」，与 D39 / D40 一致 |
| `doc-claim:README.md:35` | 「由技能 `project-status` 维护、插件只读」只描述 `status.json`；该文件确实只读 |
| `doc-claim:README.md:323` | 结构树注释已注明 `mcp.json`（可写，D39）与 `sketch/**`（可写，D40） |
| `doc-claim:docs/dev-loop-skills.md:267,269` | 描述 `modules.json` 只读；该文件仍只读（D34） |
| `doc-claim:docs/product-vision.md:53,101` | 规划稿 / 展望快照，描述当时口径；不参与「描述现在」的对账 |
| `doc-claim:docs/project-diagnose.md:36` | 上一轮腐化清单的记录行（快照），刻意保留用于复现校准 |
| `doc-claim:README.md:408,559-602` | 「版本历史」章节内的历史记录，属快照（规则明确豁免） |
| `doc-claim:docs/roadmap.md:4,155,162-173` | 需求账本状态行与历史落地记录，属快照 |
| `doc-claim:docs/structure.md:189,198` | §7 迁移路线里的历史记录，属快照 |
| `doc-claim:docs/sketches.md:213` | 「24 个语义标签」与技能文档口径一致，未发现漂移 |

## 10. 建议批次（按「先修闸门 → 单点文档修正 → 拆分 → 解耦」排序）

| # | 批次 | 内容 | 前置条件 | 是否需提案 |
|---|---|---|---|---|
| 1 | 闸门 | 无（`pnpm check` 全绿） | — | 否 |
| 2 | 文档 | §5 的 8 处单点修正：README ×4 行、`docs/README.md` ×1 行、`structure.md` ×2 处、`dev-loop-skills.md` ×1 处；`structure.md` §2 目录树补 5 份文档 / 8 个技能 | — | 否（只改文档） |
| 3 | 拆分 | app.js 探针导出外移 → `sketches/view/theme.js` 分块 → `sketch-canvas` / `sketch-inspector` / `sketch-panel` 按职责拆 | 每步登记 `build-client.mjs` 的 `SOURCES` 并重建产物 | 否（纯搬运，不改逻辑） |
| 4 | 解耦 | 热点 A（kernel 词表外置）+ 热点 B（组合根会话状态下沉） | 用户选路 | **是**（[0050](0050-decoupling.md) `draft`） |

## 11. 解耦提案（仅总评「解耦热点」时；完整对比见 [0050](0050-decoupling.md) §4）

### 热点 A：kernel 持有能力专属词表

- 现象与影响：`src/host/kernel/http.js:31,35-37` + `src/client/kernel/api.js:104,108-110`；新增能力必改两侧 kernel，
  且跨半身码表 / 文案没有同值断言（历史上 `SKETCH_FORMAT` 漂移导致保存全 400）。
- 路径 A（推荐）：**能力自述 + kernel 注册表 + 通用码兜底**——kernel 只保留通用码（`INVALID_INPUT` / `INTERNAL` / …）
  与合并 / 兜底逻辑，各能力在描述符 / 常量里声明自己的「码 → 状态码」「码 → 用户文案」，kernel 启动时收表。
  改动面：host `kernel/http.js` + 三个能力 `index.js`；client `kernel/api.js` + 三个能力常量；探针补「所有能力码可解析」断言。
- 路径 B：**新增跨半身共享契约模块**（`src/shared/contract/errors.js` 单源，host / client 各自引用）。
  单源性最强，但要在 `structure.md` §3 新增 shared 层（改结构硬约束）+ 改 `build-client.mjs`，代价最大。
- 路径 C（不推荐作终态）：**只补跨半身同值断言**，词表仍留 kernel——治「漂移」不治「耦合」。
- 验证：`pnpm check` 全绿；`grep -rn "TASK_\|PLAN_\|STORE_" src/*/kernel/` 为空（或只剩通用兜底）；
  `diagnose.mjs --json` 的 M3 归零。回滚：按提交 revert，三个能力可单独回滚。

### 热点 B：组合根在长业务

- 现象与影响：`src/client/app.js` 869 行（近 20 次提交改 7 次）；`sketchPanelMemory` / 自动打开（278, 301-360）是
  `sketches` 能力的会话内状态，按 D30 / D38 应在能力内；`__internals` 导出块（543-868）是测试面体量。
- 路径 A（推荐）：**会话状态下沉 + 探针导出外移**——把面板项目记忆 / 自动打开搬进 `sketches` 的 viewmodel（新
  `use-sketch-panel.js` 或 `model/panel-memory.js`），组合根只调 hook；`__internals` 移到独立 `app-probe.js` 并登记
  `SOURCES`，保留 `app.js` 上的同名 re-export 以免动探针。可拆两步、行为零变化。
- 路径 B：**能力自述面板描述符**——每个能力导出 `panel` 描述符（组件 / 图标 / label / order / page），组合根遍历注册，
  进一步去掉内联面板组件。改动面最大，且面板要取 `useDashboard`（属 projects 能力）需再设计注入，风险高。
- 路径 C：**只做探针导出外移**（纯拆分，进批次 3）——体量下降但业务残留仍在。
- 验证：`pnpm check` 全绿、client 探针断言不变（键名兼容）；`wc -l src/client/app.js` 降到阈值以下；
  `diagnose.mjs --json` 的 M4 归零。回滚：单文件搬运可 revert；两个热点分开提交、分开验收。

## 12. 本次诊断的自证

- **未改源码**：本轮只**新增**诊断产物（本报告 + 解耦提案 `0050`）并登记需求 / 索引，`src/`、`lib/`、`package.json`、
  `scripts/` 零改动。诊断结束时的 `git status --short`：

  ```
   M .vibe-studio/sketch/sketch-1.json   ← 诊断开始前就有，与本轮无关（不属于本轮写盘）
   M docs/changes/README.md              ← 登记 0049 / 0050
   M docs/project-diagnose.md            ← 首次实跑记录（§7 遗留行）
   M docs/roadmap.md                     ← 登记 R-54
  ?? docs/changes/0049-project-audit.md  ← 本报告
  ?? docs/changes/0050-decoupling.md     ← 解耦提案（draft）
  ```

  `git diff --stat -- src lib package.json scripts` 为空；`pnpm check` 跑完后产物仍未变（未重建 / 未改 `lib/client.js`）。
- **扫描器可复现**：`diagnose.mjs --json` 连跑两次，`summary` 与全部 `checks` 完全一致；本轮文档变更后再跑一次
  `summary.points = 4`、`verdict = coupling-high`，与本文总评一致。
- **结论可逐条核对**：§1~§8 每条都带 `path:line` 或命令退出码；§9 写明全部误报理由，下一轮不会重复报。
