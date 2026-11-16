---
status: done            # draft | approved | done | rejected
created: 2026-11-16
approved: 2026-11-16   # 派单任务正文已明确指定「任务派发的会话在子工作树内，导致 UI/UX 工具无法识别到」，按 changes/README「不需要提案的改动」视为已批准
scope: src/client/capabilities/sketches, scripts, docs
requires: R-85
summary: UI/UX 画布的项目改跟会话的**实际工作目录**（workingDirectory 投影），工作树派单会话不再停留在源检出（R-85）
issue: 工作树模式派单的会话，右栏 UI/UX 仍按会话 header 的 cwd（源检出）取项目，看不到工作树里的页面、标注消息也把源检出路径发给在工作树里干活的会话
---

# 0081 UI/UX 画布跟随会话的实际工作目录（工作树派单）

> 并行分支纪律（v0.68.0）：本分支只写本提案与事实分片；`README` / `package.json` / `roadmap` / 索引 / 台账 index /
> `lib/` 产物由合并点 `node scripts/integrate.mjs` 收尾。版本条目见
> [`docs/changelog/pending-ui-canvas-worktree-session.md`](../changelog/pending-ui-canvas-worktree-session.md)。

> 关联需求：[R-85](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 前置：[0072](0072-ui-ux-project-home.md)（项目只跟会话 `cwd`，D58）· [0032](0032-forge-integration.md)（工作树派单 + 人工合并，D61）

## 1. 背景与问题

工作树模式（`worktreeMode`，R-32 / D61）派单的顺序是「建会话 → resolveAgent → 建工作树 → 投递简报」：
会话先按 `cwd = 任务 projectPath`（源检出）创建，随后宿主工作树服务 `workingDirectory.set()` 把**运行时**工作目录切到
`<源检出>/.agents/worktrees/vibe-task/<id>`。DSH 的会话 header 明确是**不可变**的「原始项目目录」：

- `@deepseek-ai/dsh-working-directory` 的 session 事件注释：`working-directory/change` 是「effective working directory;
  the immutable Session header retains the original project」；投影 `workingDirectory` 才是当前目录。
- 宿主 `sessionController.list()` 的 `SessionSummary.cwd` 取自 `listFields(session.header)`，因此**始终是源检出**。

本插件 client 的画布绑定（`use-ui-canvas.js` 的 `uiSessionCwdOf`）读的正是 `sessions.list.getSnapshot().byId[id].cwd`，
于是工作树派单的会话里出现三个错位：

1. **画布看错项目**：右栏 UI/UX 仍列源检出 `.vibe-studio/sketch/` 的页面；会话在工作树里新建 / 修改的页面
   （尤其是基线提交之后才产生的页面）在画布上「无法识别到」；源检出里未提交的新页面又会让工作树会话看到假象。
2. **标注消息指错路径**：「发送给会话」把「页面：`<源检出>/.vibe-studio/sketch/x.html`」投给会话，而该会话的纪律是
   「不要改源检出」，AI 只能二选一：改源检出（违规）或改工作树副本（画布看不到改动）。
3. **新建页面指错目录**：主页「新建页面」的提示词同样从 `projectPath` 拼路径（`uiNewPageInstructionOf`）。

复现（只读事实）：本仓近期的派单会话（如 `session-4de90e2d-…` / `session-0f69922d-…`）header `cwd` 都是源检出，
另有 `working-directory/change` 事件切到 `.agents/worktrees/vibe-task/<id>`；任务记录里的 `worktree.path` 与之一致。

## 2. 目标与非目标

- 目标：右栏画布的项目 = **当前会话的实际工作目录**（`workingDirectory` 投影）；工作树派单时画布、页面清单、
  标注消息、新建页面提示词全部落在工作树，与技能 `project-ui`（按会话 cwd 直发）和任务纪律同源。
- 目标：会话切换目录（进入 / 移出工作树）后画布**自动**换项目，不需要关开 tab。
- 非目标：不改 host `sketches` 路由（`projectPath` 仍是入参，host 不猜项目）；不改页面 / 旁注格式；
  不做「工作树路径 → 源检出」的反向映射（那样等于让工作树会话编辑源检出，与 D61 的隔离冲突）；
  不改工作台会话行的 `cwd`（那仍是「会话归属哪个项目」，不是「画布该看哪个目录」）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 没有新增页面格式 / 旁注校验；只换「项目目录从哪来」 |
| INV-2 双半身单向契约 | 是 | client 仍只读宿主注入的 `sessions` 服务（新增 `binding` 的 `workingDirectory` 投影），不改路由形状 |
| INV-3 永不 crash boot | 是 | 缺 `binding` / 缺投影 / 坏值都回退 header cwd；订阅失败只退化为「不跟随」，不抛 |
| INV-4 零外部运行时依赖 | 否 | 纯 `lib/client.js` 内符号，无新依赖 |
| INV-5 副作用只在用户点击后 | 是 | 读面只读；保存旁注 / 删页仍只在用户点击后写，只是写目标从源检出变成会话当前所在项目（工作树） |
| INV-6 长任务不阻塞 | 否 | 无新增长任务 |
| INV-7 面板与工具共用 operation 层 | 否 | 路由与 operation 入参不变 |
| INV-8 文档与代码同变更 | 是 | `docs/sketches.md`、台账 `ui-canvas-session`、pending changelog、本提案 |
| INV-9 先提案后代码 | 是 | 本提案即为其产物（派单正文已指定具体项，按 changes/README 视为已批准） |
| 红线 R-A ~ R-J | 无 | 不新增写入面、不绕宿主服务、不写源检出 |

## 4. 实现路径调研

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）** | 画布项目 = 会话**实际工作目录**：`sessions.binding(id).session.projections.faceOf('workingDirectory')` 的 `getSnapshot()`，空则回退 `summary.cwd`；`useUiCanvasCwd` 用 `useEffect` 订阅该投影，变化时重算（`use-ui-canvas.js`） | 1 个 viewmodel + 探针 + 文档 | 低。宿主既有投影（官方 ui-chat 的 `file-path.ts` 同款用法）；缺投影 / 旧宿主回退 header，行为与今天一致 | **采纳** |
| B | 画布仍用 header cwd（源检出），把标注 / 新建消息里的页面路径改写成「会话当前目录」 | 1 个 viewmodel + 消息组装 | 中。画布看到的页面和消息指向的页面**不同源**：用户看着源检出页面标注，AI 改工作树副本，改动永远不在画布上 | 不采 |
| C | 工作树路径映射回源检出（画布固定看源检出） | host 新增路径解析 + client | 高。等于让工作树会话直接写源检出，破坏 D61 的隔离与「不要改源检出」纪律；合并 / 冲突语义全乱 | 不采 |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/sketches/viewmodel/use-ui-canvas.js` | 新增 `uiSessionWorkingDirectoryOf`（`binding` 的投影面）、`uiSessionProjectedCwdOf`（列表快照里的同值投影）、`uiSessionProjectPathOf`（投影 → 列表投影 → header cwd）；`useUiCanvasCwd` 改用它，并订阅投影面与会话列表，目录变化时重算 |
| `src/client/app-probe.js` | 探针导出面登记新的纯函数 |
| `scripts/probe-client.mjs` | 断言：投影优先 / 回退 / 订阅后重渲染 / 标注消息带工作树路径 |
| `docs/sketches.md` | §5 的项目绑定口径改写（cwd → 实际工作目录，注明工作树派单） |
| `docs/modules/units/ui-canvas-session.json` | `whenToUse` / `guard` / `keywords` / `exports` / `updatedIn` 同步 |
| `docs/changelog/pending-ui-canvas-worktree-session.md` | 版本条目分片（版本号由合并点分配） |

## 6. 行为变化

- 普通会话（没切过目录）：项目路径与今天完全一致（header cwd）。
- 工作树派单会话：右栏画布、页面清单、页面标题、新建页面提示词、「发送给会话」的页面绝对路径都落在**工作树**；
  会话切回源检出（或投影消失）时画布回到源检出的页面。
- 页面 / 旁注仍只在用户点击后写；写的是会话当前所在项目的 `.vibe-studio/sketch/`（工作树分支里），由任务的提交 / 合并带回主线。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 工作树里没有 `.vibe-studio/sketch/`（基线提交没有页面） | 画布为空态，但主页会给出「新建页面」提示词与工作树路径 | 预期行为：工作树是分支的独立真源；回滚只需还原 `use-ui-canvas.js` |
| 旧宿主没有 `workingDirectory` 投影 / `binding` | 回退 header cwd，与今天一致 | 同上 |
| 会话未 materialize（`binding` 为 undefined） | 回退 header cwd；打开 tab 时已 materialize，实际不会命中 | 同上 |

## 8. 验证

自动化（`pnpm check` 全绿）：

- `node scripts/build-client.mjs` + `node --check lib/client.js`：拼装通过；
- `node scripts/probe-host.mjs`：host 路由与 operation 未变，全绿；
- `node scripts/probe-client.mjs`：新增断言覆盖「投影优先于 header cwd」「无投影回退」「订阅后重渲染到新目录」
  「标注消息带工作树页面路径」；
- `node scripts/check-docs.mjs` + `node scripts/build-modules.mjs --check`：文档配对 / 台账覆盖通过。

手动（需重启该 profile 的 GUI 让 `lib/client.js` 生效）：

1. 打开工作树模式派单的任务会话 → 右栏 UI/UX：主页项目名 = 工作树目录名、页面清单来自工作树；
2. 在工作树里新建一页（技能 `project-ui`）→ 画布「刷新」能看到该页；
3. 选中元素写提示词 →「发送给会话」：消息里的页面绝对路径是工作树路径；
4. 同一项目未进工作树的普通会话 → 画布仍显示源检出页面（行为不变）。

验收标准：工作树会话的 `GET /sketches?projectPath=…` 请求参数等于会话的 `workingDirectory` 投影值（探针断言），
普通会话等于 header `cwd`。

## 9. 需要你拍板

- [x] 路径 A（派单正文已明确指定具体问题，按 changes/README「不需要提案的改动」视为已批准）
- [x] 需求编号用 `R-85`：`next-id.mjs --kind requirement` 返回 `R-84`，但 `R-84` 已被 v0.72.0 两段式合并的代码 / 台账注释占用
      （roadmap 把它归在「顺带收口（不占号）」，编号事实源漏扫了它）；合并点登记时按 `R-85` 落 roadmap 行。
- [ ] 合并点收尾时需要补一条决策（本分支的 `next-id.mjs --kind decision` 为 `D71`）：
      「UI/UX 画布项目 = 会话实际工作目录（workingDirectory 投影，回退 header cwd）」——D58 的「只跟会话 cwd」按此细化。

## 10. 实施记录

- 实际改动：`use-ui-canvas.js` 增加三个纯函数（`uiSessionWorkingDirectoryOf` / `uiSessionProjectedCwdOf` /
  `uiSessionProjectPathOf`），`useUiCanvasCwd` 用它算项目并订阅 `workingDirectory` 投影面与会话列表快照（两者
  都缺时退化为不跟随）；`app-probe.js` 导出三个纯函数；`docs/sketches.md` §5 补口径；`ui-canvas-session` 台账同步。
- 验证：`node scripts/build-client.mjs` 通过；`node scripts/probe-client.mjs` 全绿（新增一节断言：投影优先 /
  列表投影第二来源 / 空投影与 `binding` 抛错回退 header cwd / 清单与标注消息落在工作树 / emit 后自动换项目 /
  卸载取消两个订阅）；`node scripts/probe-host.mjs` 全绿；`node scripts/build-modules.mjs --check --allow-stale-index`
  + `node scripts/eval-modules.mjs` 通过；`node scripts/check-docs.mjs --branch` 只剩工作树深度导致的
  `../../AGENTS.md` / `../../docs/` 链接悬空（源检出里正常，非本变更引入）。
- 与提案的偏差：多加了「列表快照投影」这一来源（原提案只写投影面），因为 `sessions.binding` 在会话未 materialize
  时为 undefined；顺序仍是「投影面 → 列表投影 → header cwd」。
- 遗留（合并点）：`docs/changes/README.md` 索引行、`docs/modules/index.json`、`docs/roadmap.md` 的 `R-85` 行、
  `docs/decisions.md` 的 `D71` 行、`lib/client.js` 重建由 `scripts/integrate.mjs` / 人工收尾。
