---
status: approved         # draft | approved | done | rejected
created: 2026-11-16
approved: 2026-11-16     # 用户批准后填写（日期）
scope: src/host/capabilities/tasks/model/task-brief.js, src/host/capabilities/tasks/controller/worktree.js, src/host/capabilities/tasks/controller/operations.js, scripts/probe-host.mjs, docs/
requires: R-81
summary: 插件侧接入分支工作流：工作树简报补纪律 + 合并成功后自动集成（工作区写，不自动提交）
issue: 仓库侧已经有「分支只写分片 + 合并点集成」的工具链（0077 / v0.68.0），但派单会话不知道这套纪律、用户合并后还得手动跑 integrate；插件不接，工作流就会退回到「人记得」。
---

# 0078 插件侧接入分支工作流（简报纪律 + 合并后自动集成）

> 关联需求：[R-81](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 前作：[0032](0032-forge-integration.md) B 段（worktree 派单 + 手动合并，D61）、[0077](0077-parallel-branch-workflow.md)（账本治理，D68）

## 1. 背景与问题

v0.68.0（[0077](0077-parallel-branch-workflow.md)）把账本写入收敛成两条规矩：分支只写事实分片、合并点跑
`node scripts/integrate.mjs` 统一顺延撞号 / 分配版本 / 重生成索引。工具链已经能跑（`probe-workflow` 覆盖），
但**插件还不知道这件事**，于是：

1. 派单简报（`task-brief.js:86` 起的「工作约定」）只写「按仓库纪律写提案 / 同步文档」，
   工作树会话会照旧手改 `README` / `package.json` / `roadmap` / 索引 —— 正好又回到撞车的那条路。
2. 用户在任务详情点合并成功后，还得自己记着在源检出跑 `pnpm integrate`；忘了就是「合并完成但账本过期」，
   集成态闸门红、版本历史落后，而且**只在下次提交时才被发现**。
3. 合并冲突的复核会话（D64）也只讲「把冲突解掉」，不知道「解完要重新集成」。

## 2. 目标与非目标

- 目标：
  - 工作树派单的简报里补一段**仓库工具链相关的分支纪律**（有 `next-id` / `integrate` 时才讲，别对普通项目瞎指挥）；
  - 合并成功后，host 在**源检出**里跑一次 `node scripts/integrate.mjs`（只写工作区、不自动 commit），
    失败不改变「已合并」的 git 事实，但把结果写进任务活动 / 前端可见；
  - 复核会话的简报同样补「解完冲突后跑 integrate」。
- 非目标：
  - 不自动合并（D61 不变）、不自动解冲突（D64 不变）；
  - 不自动 `git commit`（INV-5：写盘要用户确认；`integrate` 默认也不提交）；
  - 不改 `integrate` / `next-id` 的仓库侧行为；
  - 不为「非本工具链项目」做特判：缺脚本就静默跳过。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 是（合规） | 简报只引用项目里的脚本用法，不复制编号 / 生成规则；版本与索引仍只由 `integrate` 一处决定 |
| INV-2 双半身契约 | 否 | 只动 host 的任务控制层 |
| INV-3 永不 crash boot | 是 | `integrate` 缺失 / 非零退出 / 超时都只记录，不影响合并结果与任务终态 |
| INV-4 零外部依赖 | 是（合规） | 只经 `ctx.subprocess` 跑项目自带的 `node` 脚本，不新增依赖 |
| INV-5 副作用只在用户点击后 | **是（需扩例外）** | 合并是用户点击；`integrate` 作为**同一动作的收尾**写源检出工作区（不 commit）。实施时扩写 INV-5 的 R-32 例外一句话，并记日期 |
| INV-6 长任务不阻塞 | 是 | `integrate` 走异步子进程、有超时与输出上限；不阻塞合并响应，结果异步回填 |
| INV-7 操作层共用 | 是 | 合并 / 简报仍走既有 `operations`；新增的是内部收尾步骤，不新增路由 |
| INV-8 文档与代码同变更 | 是 | 简报文案、工作树 / 合并语义、探针与文档同变更 |
| INV-9 先提案后代码 | 是 | 本提案即其产物（R-81） |
| 红线 R-A ~ R-K | 无 | 不自动合并（R-J 无关）、不复制规则（R-K）、不新增依赖（R-C） |

## 4. 实现路径调研（≥ 2 条；选路前不改代码）

| 路径 | 做法 | 改动面 | 代价 / 风险 | 结论 |
|---|---|---|---|---|
| **A（已选）简报 + 合并后自动集成** | ① 简报：工作树模式且项目有 `scripts/integrate.mjs` 时追加三条（用 `next-id` 申请号 / 只写分片 / 合并后由插件收尾）；② 合并成功后 host 异步跑 `integrate`（只写工作区），把 `ok / code / 输出尾` 记进任务活动；③ 复核会话简报补「解完冲突后跑 integrate」 | `task-brief.js`（文案 + 可选探测）、`worktree.js`（合并后钩子）、`operations.js`（活动记录 / 结果字段）、host 探针、文档 | 中：要在合并返回前不阻塞；`integrate` 失败要有可读回执；写源检出工作区需扩 INV-5 一句话 | **已选**：①②③ 一起落（见 §10） |
| **B 只补简报** | 只做 ①③（文案），合并后仍由用户 / 复核会话手动跑 `pnpm integrate` | 一个文件 + 文案断言 | 最低；「忘了集成」仍然发生，只是简报提了一句 | 可作为 A 的第一步；单独立项价值不足 |
| **C 只在合并后自动集成** | 只做 ②：合并成功 → 跑 integrate | `worktree.js` + 活动记录 | 中；但会话仍会手改账本（根因没治），撞号依旧由 integrate 兜 | 不单独推荐 |
| **D 连自动提交一起做** | A + `integrate --commit` 自动提交 | 写 git 历史 | 高：自动提交用户仓库、要再扩 INV-5；审计与回滚都变重 | 不做（用户拍板前不引入） |

## 5. 改动清单（路径 A）

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/tasks/model/task-brief.js` | 工作树分支追加「分支纪律」三条（用 `next-id` 申请号 / 只写事实分片 / 别动共享账本与产物），条件由调用方注入 `integrator: true`；保持纯函数，不在 Model 里读盘 |
| `src/host/capabilities/tasks/controller/worktree.js` | 新增 `integratorAvailable`（`stat` 探测 `scripts/integrate.mjs`，按项目缓存一次）与 `integrateAfterMerge`（`node scripts/integrate.mjs`，cwd = 源检出，120s 超时 / 64 KiB 输出上限 / 回执只留末行）；缺脚本或缺 subprocess 返回 `attempted:false` |
| `src/host/capabilities/tasks/controller/operations.js` | 合并成功且集成尝试过时调 `integrateAfterMerge`，把结果记进任务活动（`integrate` / `integrate_failed`，**不推进 revision、不改 `mergeStatus`**）并随响应返回；派单 / 复核简报按同一判据注入 |
| `src/host/capabilities/tasks/model/activity.js` | 动词白名单补 `integrate` / `integrate_failed` |
| `src/index.js` | **不改**：`subprocess` 已经注入 tasks，集成复用它（不新增服务 / 不新增路由） |
| `src/client/capabilities/tasks/{model/task.js,model/task-api.js,viewmodel/use-tasks.js}` | 合并响应归一 `integrate`；合并提示写清「集成完成 / 失败原因」；活动时间线翻译这两个动词 |
| `scripts/probe-host.mjs` · `scripts/probe-client.mjs` | 假 subprocess 断言：合并成功才调用、命令 / cwd 正确、缺脚本不调用、失败不改 merged 且活动有记录、简报含 / 不含纪律段；client 断言回执归一与活动文案 |
| `docs/mainline.md` · `docs/decisions.md` · `docs/changes/README.md` · `README.md` · 台账单元 | INV-5 例外一句话（D69）、R-81 状态、`updatedIn` 与守卫文案、版本历史由合并点 `integrate` 生成 |

## 6. 行为变化

- 工作树任务的会话简报多一段「分支纪律」（只对带集成脚本的项目）；
- 合并成功后源检出工作区会被 `integrate` 改写（索引 / 版本 / 台账 / 产物），**不自动提交**，用户在 GUI / 终端确认；
- 合并响应 / 任务活动多一条集成结果（成功 / 失败原因），不再要求用户记着跑命令。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 自动集成写坏索引 | 账本被错误重写 | `integrate` 本身幂等，且只写工作区；`git checkout -- .` 可退；失败只记录 |
| 合并响应被集成拖慢 | 用户以为卡住 | 合并动作内串行执行 + 120s 超时；实测 1~3 秒，比异步回填少一次并发写库与 revision 竞争 |
| 非本工具链项目被误判 | 多一段错误简报 | 只按「项目根存在 `scripts/integrate.mjs`」判定，缺失即跳过 |
| 与 D61「不自动合并」混淆 | 误以为自动合并 | 文案与文档写清「只自动收尾，不自动合并 / 不自动提交」 |

## 8. 验证

1. `probe-host` 新小节：合并成功 → 调用 `integrate`（命令 / cwd / 超时）；合并失败 → 不调用；
   脚本缺失 → 不调用且合并照常；`integrate` 非零 → `status` 仍是 `merged` + 活动记录失败；
   简报：有脚本时含纪律段、无脚本时不含。
2. `probe-workflow`（仓库侧）继续覆盖「撞号顺延 / 版本分配 / 零文档冲突」。
3. `pnpm check` 全绿；实机：开启工作树模式派一个任务 → 任务详情合并 → 源检出出现未提交的集成改动 →
   `pnpm check` 绿；不开工作树模式 / 老项目行为不变。
4. `integrate` 失败注入（假 subprocess 返回 1）→ 任务仍显示已合并、活动里有可读原因。

## 9. 已拍板（2026-11-16）

- [x] 路径：**A**（简报纪律 + 合并后自动集成）；D（自动提交）本轮不做。
- [x] 集成失败先只回执原因 + 记任务活动，**不加「重跑集成」按钮**（重跑 = 用户在源检出自己跑一次）。
- [x] 简报纪律段只对「项目根有 `scripts/integrate.mjs`」的项目写，普通项目不多说一句。
- [x] 接受扩写 INV-5 的 R-32 例外（合并的同一动作内写源检出工作区，不 `git commit`），记 D69。

## 10. 实施记录（2026-11-16）

- **路径 A 全部落地**（v0.69.0，`src/` 侧）：`worktree.js` 增 `integratorAvailable` / `integrateAfterMerge`
  （`node scripts/integrate.mjs`，cwd = 源检出，`graceMs` 120s、stdout / stderr 各 64 KiB、回执只留最后一条非空行）；
  `operations.merge` 在 `merged` 写入之后调用它，把结果记成活动 `integrate` / `integrate_failed`
  （`field: 'integrate'`，`to` = 回执末行），**不推进 revision、不改 `mergeStatus`**；写活动失败只 warn。
  派单简报（工作树模式 + 有脚本）补三条纪律，复核会话简报补「解完冲突跑 integrate」。client 侧归一 `integrate`、
  合并提示带集成结论、活动时间线翻译两个动词。
- **与 §4 描述的差异（有意）**：① 没在 `src/index.js` 新增 `integratorOf` 注入——`subprocess` 本来就注入 tasks，
  集成复用它，少一层装配；② 集成**在合并动作内串行执行**（不是后台异步回填）：合并响应会等它结束（实测 1~3 秒），
  换来「合并结果 + 集成结果 + 活动记录」一次成型，少一次并发写库与 revision 竞争；超时 120s 兜底。
- **验证**：`probe-host` 新增第 15.5 节两小节（集成成功 / 失败 / 普通项目三分支）与简报断言；
  `probe-client` 新增回执归一与活动文案断言；`pnpm check:branch` 全绿（工作树里跑闸门要带
  `DSH_PLUGIN_REPO_ROOT=<上级仓根>`）。
- **未做**：自动合并 / 自动解冲突（D61 / D64）；自动提交**本轮不做**——后续 [0080](0080-merge-integrate-commit.md) / R-83
  把「合并后集成成功即提交集成产物」做成默认开（插件页可关，D70），本提案的「只写工作区」保留为关掉开关后的口径。
