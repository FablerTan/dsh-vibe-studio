---
status: approved
created: 2026-11-16
approved: 2026-11-16
scope: src/host/kernel/config.js, src/host/capabilities/tasks/controller/worktree.js, src/host/capabilities/tasks/controller/operations.js, src/client/capabilities/projects/{model/settings-form.js,view/settings-card.js}, scripts/integrate.mjs, scripts/probe-host.mjs, scripts/probe-client.mjs, docs/
requires: R-83
summary: 合并后集成成功即自动提交集成产物（默认开、插件页可关），让连续合并不被脏工作区挡住（R-83）
issue: 0078 的合并后集成只写工作区不提交，源检出立刻变脏；下一次点合并被 SOURCE_DIRTY 拒绝，连续合并又退回「人记得提交」
---

# 0080 合并 + 集成成功后自动提交集成产物

> 关联需求：[R-83](../roadmap.md) · 前作：[0078](0078-plugin-merge-integration.md)（合并后自动集成，D69）、
> [0077](0077-parallel-branch-workflow.md)（合并点单写者，D68）· 约束基线：[mainline.md](../mainline.md)

## 1. 背景与问题

[0078](0078-plugin-merge-integration.md) 让「合并成功后自动跑 `integrate`」落地，但按 INV-5 的边界**只写工作区、不提交**。
实测（2026-11-16 两个任务连续合并）暴露的后果：

1. 合并提交（`git merge --no-ff`）本身是干净的，但 `integrate` 立刻改写 README / `package.json` / 两个索引 /
   台账 / `changelog/*`，源检出变脏；
2. 下一个任务点合并时，预检 `statusOf(project)` 直接 `SOURCE_DIRTY` 拒绝；即便绕过预检，`git merge` 也会因为要覆盖
   这些本地改动而失败；
3. 于是「连续合并」又退回「每个任务合并后手动提交一次集成产物」——正好是这套工作流想消灭的「人记得」。

## 2. 目标与非目标

- 目标：**合并 → 集成 → 提交**成为一次点击；集成成功（含集成态闸门通过）才提交，失败不提交、不回滚合并；
  默认开启，插件页「变更请求与工作树」卡片可关（关 = 回到 0078 的「只写工作区」）。
- 非目标：不自动合并（D61 不变）、不自动解冲突（D64 不变）、不替任务会话提交工作树分支；
  不把集成并进 merge commit（两条历史仍分开：`合并任务 …` + `chore(release): 集成 …`）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 是（合规） | 提交仍由 `scripts/integrate.mjs --commit` 一处做，插件只决定是否加这个开关；不复制提交逻辑 |
| INV-2 双半身契约 | 是 | 新配置经根 `Config` + client 配置卡片，不改任务路由 |
| INV-3 永不 crash boot | 是 | 缺脚本 / 缺 subprocess / 提交失败都只回执；合并事实不受影响 |
| INV-4 零外部依赖 | 合规 | 只经 `ctx.subprocess` 跑项目自带脚本 |
| INV-5 副作用只在用户点击后 | **是（再扩一句）** | 合并是用户点击；同一动作内集成 + **提交**。扩写 D69 的例外：允许在集成成功后提交**集成产生的改动**，文案固定 |
| INV-6 长任务不阻塞 | 是 | 集成 + 提交仍在合并动作内串行，有 120s 超时；比异步少一次并发写库 |
| INV-7 操作层共用 | 是 | 仍走 `operations.merge`，不新增路由 |
| INV-8 文档与代码同变更 | 是 | 配置卡片文案、探针、提案 / 决策 / 台账同变更 |
| 红线 R-A ~ R-K | 无 | 不自动合并、不复制规则、不新增依赖 |

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 | 代价 / 风险 | 结论 |
|---|---|---|---|
| **A（已选）默认提交 + 开关** | `integrateAfterMerge` 在配置 `integrateCommit`（默认 `true`）时传 `--commit`；`integrate.mjs --commit` 先看 `git diff --cached --quiet`，无改动不提交 | 配置面 +1；`git add -A` 只在「合并前干净」的前提下运行（预检已保证），范围可控 | **已选**：连续合并零手动，仍可关 |
| B 无开关、永远提交 | 少一个配置项 | 没有退路；用户想先看集成结果再提交时只能回滚 | 不选 |
| C 不自动提交，只加「提交集成结果」按钮 | 每次合并后点一下 | 脏工作区仍在，连续合并仍要人工介入；只是把「记得提交」变成「记得点按钮」 | 不选 |
| D 合并 + 集成合成一个提交 | `merge --no-commit` → `integrate` → `commit` | 历史更干净，但冲突 / 集成失败 / 回滚路径全部重做，风险最高 | 不选 |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/host/kernel/config.js` | 根 `Config` 加 `integrateCommit`（volatile，默认 `true`）；`normalizeConfig` 加同名 getter（显式 `false` 才关） |
| `src/host/capabilities/tasks/controller/worktree.js` | `integrateAfterMerge(task, { commit })`：`commit === true` 时 argv 追加 `--commit`；回执不变 |
| `src/host/capabilities/tasks/controller/operations.js` | 合并时把 `config.integrateCommit` 传下去；不新增路由 |
| `scripts/integrate.mjs` | `--commit` 前先判断有没有暂存改动：没有就跳过提交（避免「已集成但无事可提」判成失败） |
| `src/client/capabilities/projects/model/settings-form.js` | `worktreeSettingsOf` / `saveWorktreeOpsOf` 带上 `integrateCommit`（缺省 `true`） |
| `src/client/capabilities/projects/view/settings-card.js` | 工作树区加一个开关「合并成功后自动提交集成结果」+ 一句「关掉后源检出会留未提交改动」；仅工作树模式打开时可用 |
| `scripts/probe-host.mjs` | 配置默认开 / 显式关；合并且开启 → argv 含 `--commit`；关闭 → 不含；集成失败仍 `merged` |
| `scripts/probe-client.mjs` | 配置卡片渲染开关、保存写操作带 `integrateCommit` |
| `docs/` | 本提案、`R-83` 行、INV-5 例外一句（D70）、`changes/README` 索引、pending 版本分片、台账单元 |

## 6. 行为变化

- 默认：任务详情点「合并」→ merge commit → `integrate --commit` → 集成态闸门通过后自动 `chore(release): 集成 vX.Y.Z` 提交；
  源检出回到干净，可以立刻合并下一个任务。
- 关掉开关：等于 0078 现在的行为（只写工作区，用户自行提交）。
- 集成失败（脚本非零 / 闸门红）：**不提交**，合并仍算成功，回执与任务活动写明原因；源检出带未提交改动，
  下次合并前需要人处理——这是「坏掉的集成」本来就该停下来的地方。

## 7. 风险与回滚

| 风险 | 影响 | 回滚 |
|---|---|---|
| 自动提交把用户未提交的改动一起带上 | 误提交 | 预检要求合并前源检出干净，合并后唯一的脏源就是集成产物；仍有开关可关；`git reset --soft HEAD^` 可退一次 |
| 集成无事可提时提交失败 | 合并回执误报失败 | `integrate --commit` 先查暂存区，无改动直接跳过 |
| 提交 hooks 失败 | 集成产物留在工作区 | 只回执失败原因，不改变合并事实 |

## 8. 验证

1. `probe-host`：默认配置下合并成功 → `integrate` argv 以 `--commit` 结尾；配置显式 `false` → 不带；集成失败 → 不提交、仍 `merged`。
2. `probe-client`：配置卡片有「合并成功后自动提交集成结果」开关；保存写操作带 `integrateCommit`。
3. `probe-workflow`：`integrate --commit` 在无改动时不失败。
4. 实机：合并一个任务 → 源检出干净、日志里多一条 `chore(release): 集成 …` → 立刻合并第二个任务不再被 `SOURCE_DIRTY` 挡。

## 9. 已拍板（2026-11-16）

- [x] 路径 **A**：默认自动提交、插件页可关。
- [x] 保留两条提交（`合并任务 …` + `chore(release): 集成 …`），不合成一个。
- [x] 接受再扩一次 INV-5：集成成功后的**集成产物**可自动提交（D70）。

## 10. 实施记录（2026-11-16）

- **已按路径 A 落地**（v0.71.0）：根 `Config` 加 `integrateCommit`（volatile，默认 `true`）；
  `operations.merge` → `worktrees.integrateAfterMerge(task, { commit })` → 开启时 argv 追加 `--commit`；
  `integrate.mjs --commit` 先 `git diff --cached --quiet`，无暂存改动跳过提交（不判失败）。
  client 配置卡在工作树区加开关（工作树模式关闭时不可点），保存写操作从 4 项变 5 项。
- **验证**：`probe-host`（默认带 `--commit` / 显式关不带 / 集成失败仍 `merged`）、`probe-client`（开关渲染与写操作）、
  `probe-workflow`（无产物跳过提交、有分片时提交后工作区干净）全绿；实机合并一个任务后源检出干净、可直接合并下一个。
- **文档**：INV-5 再扩一句（D70）、`decisions.md` D70、`changes/README` 索引与「插件替你记这两步」小节、
  `docs/dev-loop-skills.md` §6、roadmap 收档（R-81 / R-82 进最近六项、R-76 / R-75 进存档）并登记 R-83。
- **未做**：不把集成并进 merge commit（两条历史保持分开）；不自动合并 / 不自动解冲突（D61 / D64）。
