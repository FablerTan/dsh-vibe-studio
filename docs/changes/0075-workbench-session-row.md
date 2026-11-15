---
status: done            # draft | approved | done | rejected
created: 2026-11-16
approved: 2026-11-16   # 用户派单任务正文已明确指定三项，按 changes/README「不需要提案的改动」视为已批准
scope: src/host/kernel, src/host/capabilities/projects/model, src/client/capabilities/projects
requires: R-79
issue: 工作台「正在运行」行的标题用目录名、状态固定写「运行中」且没有时间线进度；改成会话名 + 官方状态点 + 时间线进度条
---

# 0075 工作台运行中会话行：会话名 + 状态点 + 时间线进度

> 关联需求：[R-79](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 界面稿：[`vibe-studio-workbench.html`](../../.vibe-studio/sketch/vibe-studio-workbench.html)

## 1. 背景与问题

工作台主页左栏「正在运行」的每一行现在是：

1. 绿色徽标「运行中」；
2. 标题 = **会话 cwd 的目录名**（`workbenchDirNameOf`，宿主 `list()` 不返回标题）；
3. 项目名 / 相对时间 / 「打开会话 →」。

用户指出三件事（派单任务正文原话）：

1. 「将原本显示项目目录名称的内容，改成显示会话名称」；
2. 「在会话名称和项目名称之间加上一个 dsh 官方插件时间线功能一样的进度条（如果会话没有就不显示）」；
3. 「当前会话最左边始终显示运行中，改成会根据会话状态显示不同颜色的原点，具体参考 dsh 官方的会话前方显示的状态点」。

现状根因：

- 会话标题**不在**列表摘要的顶层字段里，而是宿主 `sessionController.list()` 返回的
  `projections.values.title`（`@deepseek-ai/dsh-session-title` 的 `title` 投影，summary 可见）；
  会话桥 `listSessions()` 只取了 `sessionId / running / cwd / updatedAt`，把投影与标题都丢了。
- 状态点数据也没有被读取：运行中 / 等待用户确认由宿主 `sessionController.state()` 的
  `pendingInput` 区分（`approval` / `question` / `other`）。
- 时间线进度在宿主会话投影 `timeline` 里（`@deepseek-ai/dsh-timeline`，`trees` / `activeTreeId`），
  但它声明 `summary: false`，**不会**出现在列表摘要里；只有 `sessionController.projections()` 能读到。
  官方时间线在输入框上方画一条分段进度条（`Progress`，done / active / pending / blocked，
  叶子按 `done[0]/done[1]`、分组按 `timeShare` 加权；见 `packages/experimental/timeline/src/tasks.ts` 的 `measureAll`）。

## 2. 目标与非目标

- 目标：
  - 行标题显示**会话名称**（`title`），没有标题时退回目录名 / sessionId（不空着）。
  - 会话名与项目名之间显示**时间线进度条**；该会话没有时间线（无投影 / 无 active tree / 无叶子任务）时**不渲染**。
  - 行首「运行中」徽标退役，改成 DSH 官方语义的状态点：运行中 = ongoing 旋转环、等待用户确认 = warning 琥珀点；
    其余状态（done / error / idle）预留视觉，等读面能提供时直接复用。
- 非目标：
  - 不改「正在运行」的过滤口径（仍只列 `running` 且 cwd 属于被管理项目的会话，R-70）。
  - 不引入未读完成 / 失败提醒（宿主读面只对客户端广播，本插件不接 `sessionStatus` 订阅）。
  - 不在插件里重画官方时间线面板；只复用它的投影数据画一条行内进度。
  - 不改任务库 / 项目清单 / 路由表（`GET /projects/workbench` 的字段只增不改）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 进度口径来自宿主 timeline 投影，聚合仍只在 `model/workbench.js` 一处；面板不重算分组 |
| INV-2 双半身单向契约 | 是（合规） | client 仍只经 `GET /projects/workbench` 取数；host 只经 `ctx.sessionController` 的公开方法，不 import 宿主包 |
| INV-3 永不 crash boot | 是 | 缺 `title` / 缺 `state` / 缺 `projections` / 单会话读失败都按「没有该信息」降级，聚合照常返回；时间线插件未装 = 不显示进度条 |
| INV-4 零外部运行时依赖 | 否 | 不新增依赖；不 import `@deepseek-ai/dsh-timeline`，只读它的 wire view（普通 JSON） |
| INV-5 副作用只在用户点击后 | 否 | 全部只读；`state` / `projections` 都是 passive read，不激活会话 |
| INV-6 长任务不阻塞 | 否 | 读面沿既有 5s 超时；单会话补充读取失败只丢该会话的标题 / 进度 |
| INV-7 面板与工具共用 operation 层 | 否 | 只改读面字段，工具层不涉及 |
| INV-8 文档与代码同变更 | 是 | README / roadmap / changelog / 决策 / 模块台账 / 会话桥详解同步 |
| INV-9 先提案后代码 | 是 | 本提案；三项由用户当轮明确指定，按 changes/README「不需要提案的改动」视为已批准 |
| 红线 R-A ~ R-J | 无 | 不写盘、不杀进程、不跨项目改动 |

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）** | host 会话桥 `listSessions()` 扩展读面：标题取 `entry.projections.values.title`；对 running 会话并行补读 `controller.state()`（`pendingInput`）与 `controller.projections()`（`values.timeline`）；`projects/model/workbench.js` 调新纯函数 `timelineProgressOf()` 算权重进度；client 只归一 + 渲染 | `src/host/kernel/session.js`、`src/host/capabilities/projects/model/{workbench,session-progress}.js`、client model / view / theme | 每个 running 会话多 2 次本地 passive read；50 条上限下可接受。时间线投影只在装了插件时存在，缺失即无进度条 | **推荐**：用宿主公开方法，数据口径与官方会话列表 / 时间线一致；缺服务可逐项降级 |
| B | client 注入 `uiSession` / `sessions` 客户端服务，自己订阅标题、`pendingInteractions` 与 live projection | 只改 client（app.js + model + view），host 不动 | 改 `package.json` 的 `dsh.client.inject`（对外装配面）；且时间线投影 `summary:false`，`sessions.list` 拿不到，仍要另开 host 读面才能有进度条；客户端持有的标题与 HTTP 读面可能短暂不一致 | 不推荐：绕不开 host，且把「聚合口径在 host」（INV-1）拆到两层 |
| C | 只做会话名 + 状态点，进度条改用「打开时间线面板」按钮 | client view + 主题块 | 改动最小，但用户明确要「进度条」，等于漏做第 2 项 | 不推荐：不满足需求 |

> 选路说明：用户派单任务正文已经把三件事写成具体项，按 [changes/README](README.md)「不需要提案的改动」视为已批准，直接走 A；不再停下来等选路。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/host/kernel/session.js` | `listSessions()` 增读 `title`；running 会话并行补 `pendingInput` / `timeline`；任何补充读失败按空值收敛 |
| `src/host/capabilities/projects/model/session-progress.js`（新增） | 纯函数 `timelineProgressOf(view)`：找 `activeTreeId` 命中的树，按官方 `measureAll` 口径算 `value / parts / done / total / status / title`，无树 / 无叶子返回 `null` |
| `src/host/capabilities/projects/model/workbench.js` | 会话条目新增 `title` / `status`（warning / ongoing）/ `pendingInput` / `progress`；过滤与排序不变 |
| `src/client/capabilities/projects/model/workbench.js` | 归一新增字段；`progress` 做 0–1 夹取与 parts 兜底；保留目录名兜底函数 |
| `src/client/capabilities/projects/view/workbench-panel.js` | 会话行：状态点（`data-state`）+ 会话名（空则目录名）+ 分段进度条（无则不渲染）+ 项目名等；新增 `WorkbenchSessionStatus` / `WorkbenchSessionProgress` |
| `src/client/capabilities/projects/view/theme.js` | 删「运行中」徽标样式；新增状态点（ongoing 旋转环 + 四色点）与进度条样式，全部走 `--dsw-*` 令牌 + fallback |
| `.vibe-studio/sketch/vibe-studio-workbench.html` | 设计稿的会话行同步：状态点 + 会话名 + 进度条 |
| `scripts/probe-host.mjs` | 工作台小节：假会话服务补 title / state / projections；断言标题、warning、进度值、无时间线为 null、缺方法降级 |
| `scripts/probe-client.mjs` | 主页小节：会话 fixture 带 title / status / progress；断言会话名替换目录名、状态点、进度条显隐与 aria 值 |

## 6. 行为变化

- 行标题优先显示会话标题（宿主 `session-title` 投影），无标题退回目录名 / sessionId。
- 行首变成状态点：运行中 = ongoing 旋转环；会话在等审批 / 提问（`pendingInput` 非空）= warning 琥珀点。
  由于列表仍只收 running，done / error / idle 暂时到不了；视觉与映射先预留。
- 会话有 active 时间线任务树时，会话名与项目名之间出现 6px 分段进度条（done 绿 / active 蓝 / pending 底 / blocked 斜纹），
  `role="progressbar"` + `aria-valuenow` + 原生 `title` 提示（百分比 + 已完成叶子数 / 总叶子数）；
  没有时间线不渲染任何占位。
- 行内不再出现「运行中」文字（块标题与 meta 的「运行中 N」计数保留）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 会话桥对每个 running 会话多 2 次读，会话很多时变慢 | 工作台刷新变慢 | 沿用 5s 总超时；单会话失败只丢该行附加信息；必要时把补充读限制在前 N 条 |
| 官方时间线进度口径漂移（`measureAll` 改了） | 百分比与官方面板不一致 | 只影响显示；`session-progress.js` 是独立纯函数，按新口径改一处即可；无投影时整个进度条不显示 |
| `controller.state` / `projections` 是宿主较新方法 | 旧宿主没有 | 逐方法 `typeof` 守卫，缺方法 = 无该信息；标题仍可用 |
| 行变拥挤（窄栏） | 项目名 / 标题被压缩 | 进度条 `flex: 0 1 96px` + `min-width`；标题 / 项目名沿用省略号；窄面板按容器宽度堆叠 |

## 8. 验证

自动化：

```bash
pnpm check
```

- host 探针工作台小节：`sessions[0].title` = 假标题；`pendingInput` 非空 → `status='warning'`，否则 `'ongoing'`；
  有 timeline 投影 → `progress.value` 按叶子权重（例：1 个 done + 1 个 pending = 0.5）、`progress.done/total` 正确；
  无 timeline / 缺 `state`、`projections` 方法 → `progress=null` 且读面照常 200。
- client 探针主页小节：会话行文本优先显示标题；存在 `[data-vibe-wb-status="warning"]`；存在
  `[data-vibe-wb-progress]` 且 `aria-valuenow` 正确；无进度的会话行里没有进度条；行内没有「运行中」文字。
- `check-docs`：提案状态、索引、版本一致；`build-modules --check`：新增 `session-progress.js` 有归属、`updatedIn` 已更新。

手动（需用户重启该 profile 的 GUI）：打开左栏「工作台」→「正在运行」，
预期：①标题是会话标题；②有时间的会话在标题与项目名之间出现分段进度条，没时间的会话没有；③行首是状态点
（运行中是旋转环，等待确认时变琥珀点）。

**验收标准**：上述三条在实机可同时看到；`pnpm check` 全绿；`GET /dsh-vibe-studio/projects/workbench`
的 `sessions[]` 含 `title / status / progress`（无时间线时 `progress: null`）。

## 9. 需要你拍板

- [x] 走路径 A（用户当轮已明确指定三项，视为批准）
- [x] 状态点沿用官方语义：ongoing 用旋转环而不是绿色实心点（与 DSH 左栏一致）
- [ ] 若希望「等待确认」以外的非运行状态（已完成未读 / 失败）也出现在这个列表里，需要另开需求扩展过滤口径

## 10. 实施记录

（2026-11-16，v0.66.0）按路径 A 实施：

- `src/host/kernel/session.js`：`listSessions(signal, { enrich })` 增读 `projections.values.title`（随清单免费带出）；
  只有 `enrich: true`（工作台）才对 running 会话并行补读 `sessionController.state()` 与
  `sessionController.projections()`，任一失败只该会话降级为空值；非 running 会话不补读。派单对账走默认（不补读），
  不为每个对账周期多打 2N 次读。
- `src/host/capabilities/projects/model/session-progress.js`：新增纯函数 `timelineProgressOf(view)`，
  对齐官方 `measureAll` 的「叶子 done[0]/done[1] + 分组 timeShare 加权」口径，产出 `value / parts / done / total / status / title`；
  无 active tree 或无叶子返回 `null`。
- `src/host/capabilities/projects/model/workbench.js`：会话条目新增 `title / status / pendingInput / progress`；
  `status` 由 `pendingInput` 是否非空决定（warning / ongoing）。
- client：`model/workbench.js` 归一新增字段；`view/workbench-panel.js` 用状态点替换「运行中」徽标、标题优先会话名、
  会话名与项目名之间渲染进度条；`view/theme.js` 加状态点与分段进度条样式（`--dsw-*` + fallback）。
- 设计稿 `vibe-studio-workbench.html` 两行示例同步。
- 探针：host 工作台小节补 title / state / projections 断言与降级用例；client 主页小节补标题、状态点、进度条显隐断言。
