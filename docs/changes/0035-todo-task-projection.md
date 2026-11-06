---
status: done
created: 2026-11-06
approved: 2026-11-06
scope: src/host/capabilities/projects/model, src/host/capabilities/projects/controller, src/client/capabilities/projects/model, src/client/capabilities/projects/view, scripts/probe-host.mjs, scripts/probe-client.mjs
requires: R-35
issue: 工作台「待办」是三份事实（任务 + 状态库决策 + 补齐差异）平铺成的一条清单，与任务面板的「待办」列同名却不同义；用户要求待办成为任务工具的延伸（单一事实源），而不是并列
---

# 0035 工作台「待办」改为任务投影（单一事实源）

> 关联需求：[R-35](../roadmap.md) · 约束基线：[mainline.md](../mainline.md)（D30 / D27 / INV-1）· 结构基线：[structure.md](../structure.md) · 前序提案：[0022](0022-project-workspace.md)（工作台与三源待办）、[0033](0033-todo-quick-add.md)（新建待办落 backlog）

## 1. 背景与问题

v0.19.0 起（R-28 / D30），工作台「待办」块由 host `model/todos.js` 把**三份互不相干的事实**压平成一条清单：

| 来源 | 事实 | 位置 |
|---|---|---|
| 任务库（tasks 能力，本机库） | `backlog` / `review` / `ready` 三组任务 | `src/host/capabilities/projects/model/todos.js` 的 `taskItemsOf` |
| 项目状态库 `status.json`（AI 维护、插件只读） | `decisions` 里 `status === 'open'` 的未决决策 | 同文件 `decisionItemsOf` |
| adopt 差异计划（派生读面） | `write > 0` 时的一条「补齐 N 个缺失文件」 | 同文件 `planWriteCountOf` |

固定排序 `backlog → review → ready → decision → diff`，共用同一个「N 项」计数，行长成「徽标 + 一句话 + 去处提示」，
于是出现「待决策 / 差异」两类**并不是任务**的行。问题有三层：

1. **同名不同义**：任务面板的「待办」列 = 用户自己记的 backlog 任务；工作台的「待办」块 = 「需要你处理的三类事实」。
   0033 的现状段已经记录过这个歧义（当时只把 backlog 并进来，没有解决）。
2. **同一事实被画两遍**：未决决策在左栏「项目状态 → 决策」已经逐条列出（`workspace-panel.js` 的 `StatusBlock`），
   补齐差异在「设置」页也整块展示（`DetailDiffSection`）；待办块又各抄了一遍，三份事实挤在同一份计数里。
3. **与 D38 的统合判据不符**：跨面板共享数据没问题，但共享的应当是任务库**这一份**；现在共享的是「任务库 + 状态库 + 派生差异」三份。

2026-11-06 用户原话：「工作台待办有多个事实源吗？我的想法是工作台的待办是任务工具的延伸，而不是并列」，
并按本提案 §4 拍板路径 A + 三项默认值（见 §9）。本提案取代 D30 里「三源聚合」的待办口径（状态库读面本身不变）。

## 2. 目标与非目标

**目标**

- 工作台「待办」只有一个事实源：任务库（`backlog` / `review` / `ready`），即任务面板的只读投影。
- 未决决策与补齐差异**不再进待办**：决策留在「项目状态 → 决策」行，差异留在「设置」页，各有原位、不复制。
- 待办块加副标题，明确交代「本项目任务，全部来自『任务』面板」，消掉与任务面板「待办」列的同名歧义。
- host 读面形状随之收窄（`todos.counts` 只留 `todo` / `review` / `ready`），不新增路由、不新增存储、零新增依赖。

**非目标**

- 不改任务库契约（D27）、不改派单语义（D28）、不改状态库 schema 与「插件只读」（D30）。
- 不改状态块 / 设置页的展示（决策与差异原位保留）。
- 不把决策 / 差异「入账」成任务（那是路径 B；本轮不做，见 §4）。
- 不改「＋ 新建待办」（R-33）行为：仍建 backlog 任务、不自动派单。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 是（收敛） | 待办口径仍只在 host `model/todos.js` 一处；client `normalizeProjectTodos` 只做过滤与展示口径，不重算、不重排 |
| INV-2 双半身单向契约 | 否 | 只改既有读面字段的**内容**（`GET /projects/item` 的 `todos`），不新增路由、不新增 client→host 调用 |
| INV-3 永不 crash boot | 是（降级） | 缺 tasks 读面 / 读失败时待办退化为空清单 + `todosError` 文案；状态块与设置页照常（另给探针断言） |
| INV-4 零外部运行时依赖 | 否 | 无新增依赖 |
| INV-5 副作用只在用户点击后 | 否 | 本轮全只读；「＋ 新建待办」仍按 R-33 的用户点击才写任务库 |
| INV-6 长任务不阻塞 | 否 | 待办是同步读面，不进 job 表 |
| INV-7 面板与工具共用 operation 层 | 否（保持） | 口径仍在 operation 层之下的 model 里，将来 agent 工具复用同一函数 |
| INV-8 文档与代码同变更 | 是 | README / mainline D30 / roadmap R-35 / 本提案 / 模块台账同变更更新 |
| INV-9 先提案后代码 | 是 | 本提案即其产物（用户当轮已选路） |
| 红线 R-A ~ R-J | 无 | 未复制脚手架规则、未跳过提案做大重构、未在技能里再写一份校验 |

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐，已选）纯任务投影** | `todos.js` 只留 `taskItemsOf` + 上限；删 `planWriteCountOf` / `decisionItemsOf`；`counts` 收窄为 `todo/review/ready`；client 只认 `kind:'task'`，空态 / badge / 副标题改口径 | host 2 文件 + client 3 文件 + 两个探针 + 文档 | 低。不新增写入口、不对账；代价是待办看不到决策 / 差异（但同页状态块与设置页仍在） | ✅ 用户 2026-11-06 选定 |
| B 吸纳进任务账本 | 决策 / 差异写成任务库条目（`source` + `externalId`，D27 已预留），待办始终是任务库投影 | host todos + tasks 写入 + 对账 | 中高。需要「状态库决策被决定 → 自动关闭任务」的反向对账，两份状态会漂移；差异是派生事实（无 owner / 生命周期），不该入账 | ⏸ 不做 |
| C 保留聚合但显式分组 | 待办块内分「任务」「项目待决」两组、计数分开 | client view 为主 | 低，但仍承认并列，不解决同名歧义 | ⏸ 不做 |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/projects/model/todos.js` | 删 `planWriteCountOf` / `decisionItemsOf`；`buildProjectTodos({ taskList, backlogLimit })` 只产任务；`counts` → `{ todo, review, ready }`；头注释改为「待办 = 任务投影」 |
| `src/host/capabilities/projects/controller/operations.js` | `todosOf(target)` 不再吃 `status` / `plan`；`buildProjectTodos({ taskList })`；降级文案改「待办为空」；注释同步 |
| `src/client/capabilities/projects/model/project-status.js` | `normalizeProjectTodos` 只收 `kind === 'task'`（旧 host 多给的 decision / diff 直接丢弃）；`todoMetaOf` / `todoTextOf` 删 decision / diff 分支；`counts` 收窄 |
| `src/client/capabilities/projects/view/workspace-panel.js` | 待办块头下加副标题（`data-vibe-todos-sub`）；空态文案与 badge title 改为「本项目任务」口径 |
| `src/client/capabilities/projects/view/theme.js` | 新增 `.vibe-ws-block-sub` 副标题样式（走 `--dsw-*` 令牌） |
| `scripts/probe-host.mjs` | 第 16 节：无状态库 / 状态库 / 聚合排序 / 上限 / 缺任务读面 / 读面抛错 六组断言改为任务投影口径 |
| `scripts/probe-client.mjs` | 第 21 节：model 归一化丢弃 decision / diff、渲染只出任务行、副标题存在与文案、空 fixture 形状 |
| `lib/client.js` | `scripts/build-client.mjs` 重新拼装（不手改） |
| 文档 | README（版本历史 + 当前行为）、mainline D30、roadmap R-35、changes 索引、`docs/modules/index.json` 相关单元、AGENTS.md 探针描述、product-vision 当前形态表、`package.json` 版本 0.27.0 |

## 6. 行为变化

- **用户可见**：工作台「待办」块只出现任务（徽标 `待办` / `待复核` / `就绪`），不再出现「待决策」「差异」行；
  块头多一行副标题「本项目任务：待办 / 待复核 / 就绪，全部来自『任务』面板（决策见左侧状态块，补齐差异在设置页）」；
  「N 项」只数任务条数（含 `hidden`）。
- **数据面**：`GET /projects/item` 的 `todos.items` 只会出现 `kind: 'task'`；`todos.counts` 从 5 键收窄为 3 键。
  旧 client 拿到新 host 数据无碍（只渲染 task）；新 client 拿到旧 host 数据会把 decision / diff 条目丢掉（不报错，探针覆盖）。
- **不变**：状态块「决策」行、设置页「补齐差异」、「＋ 新建待办」、任务库 / 派单 / 状态库语义、全部路由。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 用户觉得「决策没在待办里一眼看到」不习惯 | 少一个入口，但同页左栏状态块仍有「决策」行 | revert 本提案提交；口径与 `counts` 一起恢复 |
| 计数语义变化（`counts.decision/diff` 消失） | 只有探针读这两个键（client 视图不读 counts，badge 用 `items.length + hidden`） | 同上 |
| 旧 host + 新 client | 待办里 decision / diff 行消失（正向：符合新语义） | 同上 |

## 8. 验证（可判定）

```bash
node scripts/probe-host.mjs    # 待办只含任务；无状态库 / 缺读面 / 抛错时待办为空；counts 三键
node scripts/probe-client.mjs  # 只画任务行；副标题存在；decision / diff 条目被丢弃；空态文案
pnpm check                     # 全绿（含 build-client --check / check-docs / build-modules --check / eval-modules）
```

实机（需用户重启该 profile 的 GUI，host 读面形状变了）：打开任一项目工作台 → 「待办」块只有任务行 + 副标题；
左栏状态块仍有「决策」行；「设置」页仍有补齐差异；「＋ 新建待办」仍能建 backlog 卡并立刻出现。

## 9. 拍板记录（2026-11-06）

| 问题 | 用户决定 |
|---|---|
| 决策 / 差异还要不要在待办里出现？ | **不要**（回原位：决策在状态块、差异在设置页） |
| 名字怎么处理？ | **加副标题**（标题仍叫「待办」，副标题「本项目的任务」口径） |
| review / ready 是否保留在待办？ | **留**（backlog + 待复核 + 就绪三组都是任务投影） |

## 10. 实施记录

- 2026-11-06：按路径 A 实施为 **v0.27.0**；host 137 / client 184 项断言，`pnpm check` 全绿；
  **实机需重启该 profile 的 GUI**（host 读面 `todos` 形状收窄）。
