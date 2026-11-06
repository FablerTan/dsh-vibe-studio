---
status: done
created: 2026-11-06
approved: 2026-11-06     # 用户「A，按推荐来」
scope: src/client/capabilities/projects, src/client/app.js, src/host/capabilities/projects/model, scripts
requires: R-36
issue: 工作台「待办」只能看、不能改任务内容，也不能把任务推到「就绪」；用户要在工作台里直接编辑任务并手动转就绪
---

# 0036 工作台待办行内动作：改任务内容 + 转就绪

> 关联需求：[R-36](../roadmap.md) · 约束基线：[mainline.md](../mainline.md)（D27 / D28 / D30 / D38 / INV-1 / INV-5）· 结构基线：[structure.md](../structure.md)
> 前序提案：[0033](0033-todo-quick-add.md)（工作台「＋ 新建待办」）、[0035](0035-todo-task-projection.md)（待办 = 任务投影）

## 1. 背景与问题

用户原话（2026-11-06）：「我想在工作台的任务栏可以对任务内容进行修改，添加一个手动按钮将任务转成就绪」。

现状（v0.27.0）：

- 工作台「待办」是任务面板的**只读投影**（R-35 / [0035](0035-todo-task-projection.md)）：host `projects/model/todos.js`
  只投影 `backlog / review / ready` 三组的 `{ id, kind, taskId, title, statusGroup }`（`src/host/capabilities/projects/model/todos.js:20-38`），
  **不带 revision、正文**；client `WorkspaceTodos` 只画「徽标 + 标题 + 去处提示」（`src/client/capabilities/projects/view/workspace-panel.js:186-303`）。
- 工作台唯一的任务写入口是「＋ 新建待办」（R-33）：组合根注入 `onCreateTodo` → tasks `create`（`src/client/app.js:181-188`、`:210`；
  `src/client/capabilities/projects/pages.js:53`）。这是跨能力接线的既有先例：**client 能力之间零 import，只能由组合根注入**。
- 要改内容 / 改状态，今天只能切到左栏「任务」面板：抽屉编辑（`src/client/capabilities/tasks/view/task-detail.js`）或拖拽换列。

## 2. 目标与非目标

**目标**

- 工作台「待办」每一行可以**就地修改任务内容**（首期：标题 + 正文；其余字段仍回任务面板）。
- 每一行可以**手动把任务转成「就绪」**（`statusGroup: 'ready'`），并如实说明「就绪 = 派单队列」的后果。
- 写操作只走 tasks 已有 canonical 路由（`update` / `move`），**不新增路由、不新增存储**；数据只落任务库（D27）。
- 所有已知冲突（revision 过期、任务库不可用、任务已被删）都有稳定提示，不白屏（INV-3）。

**非目标**

- 不做「交给 DSH」按钮（工作台里没有并发 / 项目互斥 / 会话回调所需的派单读面；且已有任务面板入口）。
- 不改任务库契约、不改派单调度器（D28）、不改待办口径（R-35 刚收敛，见 0035）。
- 不在工作台复刻任务面板的完整抽屉（优先级 / 标签 / 项目 / 活动时间线仍是任务面板的事）。
- 不改「＋ 新建待办」。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 是（守住） | 写操作复用 tasks 既有 operation 层（`update` / `move`）；client 不新写一套校验，只判「有没有改 / 有没有填」，长度与枚举仍由 host 判 |
| INV-2 双半身单向契约 | 否 | 只调既有 canonical 路由（`POST /tasks/operations/update|move`），不新增路由与第二套通信 |
| INV-3 永不 crash boot | 是（降级） | 缺注入时行内动作按钮不渲染；读单条任务失败 / 409 收起编辑器并提示（草稿不合并）、保存失败保留草稿；任务库不可用只提示，面板不白屏 |
| INV-4 零外部运行时依赖 | 否 | 无新增依赖 |
| INV-5 副作用只在用户点击后 | 是 | 编辑要「保存」、转就绪要「确认」才发 POST；取消 / Escape 不发请求 |
| INV-6 长任务不阻塞 | 否 | 都是同步短写，不进 job 表（D27 口径） |
| INV-7 面板与工具共用 operation 层 | 是 | 与任务面板共用同一 `update` / `move` operation，参数形状与错误码一致 |
| INV-8 文档与代码同变更 | 是 | README 版本历史 / roadmap / D30 增量 / 台账 / 探针同变更 |
| INV-9 先提案后代码 | 是 | 本提案即其产物；**用户选路后**才动 `src/` |
| 红线 R-A ~ R-K | 无 | 不复制脚手架规则、不新造统一面板、不跳过提案 |

## 4. 现状契约事实（调研结论，实施时按此接）

1. **update**：`POST /tasks/operations/update`，入参 `{ id, revision, patch }`；patch 白名单只有
   `title / body / priority / labels / projectPath`（`src/host/capabilities/tasks/model/task.js:256-290`）。
   **statusGroup 放进 patch 会被静默忽略**——改状态必须走 move。旧 revision → 409 `TASK_REVISION_CONFLICT`；
   空 patch / 无变化 → 200、revision 不变、不写盘。
2. **move**：`POST /tasks/operations/move`，入参 `{ id, revision, statusGroup }`（`src/host/capabilities/tasks/controller/operations.js:273-281`）；
   同组 move 幂等（但**先校验 revision**，旧 revision 仍 409）；成功后 revision +1、活动记 `move`。
3. **move → ready 之后会发生什么**（`src/host/capabilities/tasks/controller/dispatcher.js`）：
   move 请求内**不建会话**，只 `notify()` → `kick()`（500ms 防抖，`:273-280`）→ `tick()` → 缓冲三道闸
   （`autoDispatch !== false`、未暂停、会话桥可用）→ `dispatchRound`（`:158-202`）→ 同项目互斥 / 并发上限 / 退避过滤
   （`:165-174`）→ 内部 `operations.handoff` 建会话。所以「转就绪」≈「排队等派单」，**约 0.5 秒后可能立刻开跑**。
4. 自动派单的静默失败分支（不会报错，任务就停在就绪）：任务**没有 projectPath**、项目目录不存在（会退避并写 `dispatch_failed`、revision 上跳）、
   并发上限已满、同项目已有会话、派单被暂停、`autoDispatch=false`、会话桥不可用。
5. **handoff 与 move→ready 不同**：handoff 立即建会话、**绕过并发上限与同项目互斥**，入参只有 `{ id, revision }`
   （`operations.js:371-394`）。用户要的是「转就绪」，应走 move，交给调度器按配额排队。
6. **工作台待办条目没有 revision / 正文**（`todos.js:33`），要写就必须先拿到 revision；单条任务读面 `GET /tasks/item?id=` 已有
   （client `fetchTaskItem`，`src/client/capabilities/tasks/model/task-api.js:31-45`）。
7. **跨能力只能组合根注入**：`app.js` 里 `createTodo` 包了一层 tasks 的 `createTask` 再注入（`app.js:181-210`），
   projects 的 view 只拿回调。新动作沿用同一纪律。

## 5. 实现路径（≥ 2 条，先选路）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）行内编辑 + 转就绪** | ①host 待办条目**增量 `revision`**（`todos.js:33` 加一个数字字段，D16 口径、不新增路由）；②组合根注入 `readTodo`（`fetchTaskItem` 取正文 + revision）/ `saveTodo`（`update`）/ `moveTodo`（`move`），经 `app.js` → `pages.js` → `WorkspacePanel`；③待办行加「编辑」「转就绪」两个动作：编辑 = 行内展开标题 + 正文（保存只带变化字段），转就绪 = 行内二次确认后 move 到 ready | host 1 文件（+1 字段）+ client 5 文件（app / pages / workspace-panel / project-status 白名单 / theme）+ 两个探针 + 文档 | 中。最大风险是「转就绪后不报错也不开跑」（缺 projectPath / 额度满 / 暂停），只能靠文案解释；编辑与任务面板抽屉形成两套最小 UI（字段子集），但校验都在 host（INV-1 不破） | ✅ 推荐 |
| B | 只加「转就绪」，编辑仍回任务面板 | 同 A 去掉编辑 | 小。但用户要的「改任务内容」没解决 | ⏸ 半步 |
| C | 工作台行加「在任务面板打开」（跨面板深链），编辑与转就绪都在任务面板做 | `app.js` 新增「切到任务面板并选中该卡」的深链；任务面板接受 `openTaskId` | 中。零重复 UI，但每次改都换面板（D38 的统合信号：一个工作流来回跳 >2 次），不符「在工作台里做」 | ⏸ 备选 |
| D | 不进工作台：只给任务面板卡片加「转就绪」快捷按钮 | tasks client 2-3 文件 | 小，但用户明确说在工作台 | ❌ 不符诉求 |

## 6. 待决问题与建议默认值

| 问题 | 建议默认值 | 理由 |
|---|---|---|
| ① 编辑首期做哪些字段？ | **标题 + 正文** | 任务面板抽屉已有全部 5 个字段；工作台只做最高频的两个，避免复刻抽屉 |
| ② 「转就绪」要不要二次确认？ | **要**（行内出现「转到就绪？就绪列会被自动派单给 DSH」+ 确认 / 取消） | move→ready 约 0.5s 后可能立刻开会话并消耗 token；误触代价高 |
| ③ 哪些状态的行显示「转就绪」？ | `backlog` / `review` 显示；已是 `ready` 不显示（避免同组 move） | 同组 move 虽然幂等，但旧 revision 会 409，徒增噪音 |
| ④ 转就绪成功后给什么反馈？ | 顶栏提示「已转就绪」+ 一句静态说明：未开跑可能是「并发上限已满 / 同项目已有会话 / 派单已暂停 / 任务没关联项目」 | 这些分支客户端无法判定（缺派单读面），如实解释优于假装成功 |
| ⑤ 行内编辑遇到 409 怎么办？ | 提示「该任务已被修改，已刷新」+ 重拉工作台；**草稿不自动合并** | 与任务面板 `use-tasks.js:101-123` 同口径，不猜用户意图 |
| ⑥ 已软删任务要不要给动作？ | 不给（待办本来就不投影已删任务） | `todos.js:27` 已过滤 `deletedAt` |

## 7. 改动清单（按路径 A 预估；选路后细化）

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/projects/model/todos.js` | 待办条目增量 `revision`（数字，缺失按 0）；形状仍只有 task |
| `src/client/capabilities/projects/model/project-status.js` | `normalizeProjectTodos` 白名单带出 `revision`；新增行内草稿辅助（只判必填 / 有无变化） |
| `src/client/capabilities/projects/view/workspace-panel.js` | 行内动作：编辑展开（标题 + 正文）、保存 / 取消、转就绪二次确认、错误条 |
| `src/client/capabilities/projects/view/theme.js` | 行内表单 / 动作按钮样式（`vibe-*` + 令牌） |
| `src/client/capabilities/projects/pages.js` | 透传 `onReadTodo / onSaveTodo / onMoveTodo`（漏传 = 点了没反应，v0.23.4 的老坑） |
| `src/client/app.js` | 组合根注入三个回调（包 tasks 的 `fetchTaskItem` / `updateTask` / `moveTask`） |
| `scripts/probe-host.mjs` | 待办条目带 `revision`，任务内容更新后 revision / 标题跟上（move→ready 的进队 / 暂停行为由 R-26 既有调度断言覆盖，不在本轮重复造调度夹具） |
| `scripts/probe-client.mjs` | 工作台行内编辑（保存只带变化字段 / 空标题不发请求 / 409 重拉）、转就绪（确认 → move 入参 → 成功重拉 → 失败提示） |
| 文档 | README 版本历史、mainline D30 增量（待办行可写）、roadmap R-36、本提案、台账单元 |

## 8. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 「转就绪」后看起来没反应（额度 / 互斥 / 暂停 / 缺 projectPath） | 用户以为按钮坏了 | 成功提示里列明这些可能；不改调度器（改调度器属于 R-26 范围） |
| 编辑与任务面板双入口写同一任务 | revision 冲突（409） | 统一「已刷新、草稿不合并」提示；两个入口共用同一 operation，语义一致 |
| 待办条目多一个 `revision` 字段 | 旧 client 忽略（白名单外不读）；探针需同步 | 回滚只删该字段（读面增量） |
| 行内编辑 UI 与抽屉不一致 | 心智负担 | 首期只做标题 + 正文，并在编辑区注明「更多字段去任务面板」 |

## 9. 验证（选路后可判定）

```bash
pnpm check                                  # 全绿（含新增探针断言）
node scripts/probe-host.mjs                 # 待办带 revision、任务更新后跟上（调度行为由 R-26 断言覆盖）
node scripts/probe-client.mjs               # 行内编辑 / 转就绪 / 409 / 缺注入降级
```

实机（需重启该 profile 的 GUI——host 读面增量）：工作台待办行「编辑」→ 改标题 / 正文 → 保存 → 行文案更新；
「转就绪」→ 确认 → 徽标变「就绪」，约 1 秒内任务转到「进行中」并从待办消失（自动派单开启时）；
在任务面板看同一张卡内容已同步。

## 10. 拍板与实施记录

**拍板（2026-11-06）**：用户回「A，按推荐来」= 路径 A + §6 六项默认值全部采纳：

| 问题 | 拍板结果 |
|---|---|
| 编辑字段 | 标题 + 正文（其余字段仍去任务面板） |
| 转就绪确认 | 要二次确认（明示「就绪列会被自动派单给 DSH」） |
| 按钮出现条件 | 仅 `backlog` / `review` 行；已是就绪不显示 |
| 成功反馈 | 顶栏提示 + 列出「没开跑」的常见原因（额度 / 互斥 / 暂停 / 未关联项目） |
| 409 | 「该任务已被修改，已刷新」+ 重拉，草稿不合并 |
| 已软删任务 | 不给动作（待办本就不投影已删任务） |

**实施记录（2026-11-06，v0.28.0）**：

- host：`projects/model/todos.js` 条目增量 `revision`（正文不投影）；读面其余不变。
- 组合根：`app.js` 注入 `readTodo`（`fetchTaskItem`）/ `saveTodo`（`updateTask`）/ `moveTodo`（`moveTask`），
  经 `pages.js` → `WorkspacePanel` → `WorkspaceTodos`；能力之间仍零 import。
- client：`WorkspaceTodos` 行内「编辑」（标题 + 正文，只提交变化字段，无改动 / 空标题不发请求）与「转就绪」
  （二次确认 → move 到 ready）；409 / `STORE_STALE` 统一「已刷新且草稿不合并」；行内样式走 `vibe-*` + 令牌。
- 探针：host 138（待办带 revision / 任务更新后 revision 与标题跟上）、client 190（model 白名单与草稿补丁、
  读单条任务 → update 入参、无改动 / 空标题不发请求、409 已刷新、读失败、move 入参、取消 / 失败不白屏）。
- `pnpm check` 全绿。**实机需重启该 profile 的 GUI**（host 读面增量）。
