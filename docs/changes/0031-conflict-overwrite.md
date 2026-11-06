---
status: done
created: 2026-11-06
approved: 2026-11-06
scope: src/host/capabilities/projects/{model,controller}, src/client/capabilities/projects/{model,viewmodel,view}, scripts/probe-{host,client}.mjs, docs
requires: R-31
issue: 纳管时同名但内容不同的文件被静默当成「跳过」，用户既看不到冲突、也没有「确认后覆盖」的入口；需要在预览里给出冲突提示并让用户逐项决定是否覆盖。
---

# 0031 内容冲突提示与覆盖授权（R-31）

> 关联需求：[roadmap R-31](../roadmap.md) · 约束基线：[mainline.md](../mainline.md)（INV-1 / INV-5 / INV-7）
> · 结构基线：[structure.md](../structure.md) · 前序提案：[0002](0002-project-anchor-and-scaffold-engine.md)
> （零覆盖引擎）、[0005](0005-adopt-page.md)（纳管子页）、[0008](0008-skills-catalog.md)（D19 零覆盖与 manifest 合并）

## 1. 背景与问题

**现状**：计划只判断目标路径「有没有东西」，**不读内容**
（[plan.js](../../src/host/capabilities/projects/model/plan.js#L256)）：存在即标 `action: 'skip'`、
原因「已存在，零覆盖」；执行端只写 `action: 'write'` 的项，且用 `wx` 独占写
（[apply.js](../../src/host/capabilities/projects/model/apply.js#L56)）。

**用户当前会遇到**：

- 目标目录里有一个**空文件**、或**内容完全是自己的**、但和模板文件同名 → 预览里只显示「跳过」，
  看不出这个「跳过」是「内容一致（安全）」还是「内容不同（可能想覆盖）」；
- 没有任何覆盖入口：想用模板版本替换，只能自己删文件、再回来重跑一遍；
- 想覆盖哪个、不想覆盖哪个，无从表达。

**用户诉求（2026-11-06）**：「给出冲突提示，然后询问用户是否覆盖已有文件」。

**影响面**：纳管子页的差异预览与执行；工作台「设置」页的只读差异（需要标出冲突）。
创建流程不受影响——创建要求目标目录为空，非空目录在计划阶段就 `TARGET_EXISTS` 拒绝
（[plan.js](../../src/host/capabilities/projects/model/plan.js#L161)）。

## 2. 目标与非目标

**目标**

1. 计划阶段对「同名且已存在」的文件做**只读内容比对**，把「已存在」拆成三种事实：
   `内容一致` / `内容不一致（冲突）` / `不是普通文件（不可覆盖）`。
2. 预览里把冲突**单独成区**展示（数量 + 逐文件原因），与普通跳过区分开。
3. 用户可**逐项勾选**要覆盖的冲突文件；确认后只覆盖勾选项，其余仍然零覆盖。
4. 默认行为不变：不勾选时与现在逐字一致——只补缺失项、绝不覆盖（向后兼容）。
5. 摘要护栏覆盖新事实：预览与执行之间冲突文件被改动 / 删除 / 变成链接，仍 `PLAN_STALE`，
   绝不「覆盖用户没见过的内容」。
6. 工作台设置页的只读差异同步标出冲突（仍只读，写入口只在纳管子页）。

**非目标**

- 不做内容差异（diff）文本查看器；只给「一致 / 不一致」事实 + 可勾选的冲突清单（可另立需求）。
- 不改变 `vibe-studio.json` 的处理：仍走现有 `mergeManifest` 显式开关（D19），不参与冲突比对。
- 不改变技能链接（`.dsh/skills/<id>` 等符号链接）的零覆盖策略：已存在即跳过，不提供覆盖。
- 不做覆盖前备份文件、不自动 `git commit`。
- 不新增 HTTP 路由；预览查询参数口径不变（D16 / D20 不变）。
- 不改创建流程、不改 `project_init` 工具（未立项）的入参形状。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 是（新增判定，但只在引擎一处） | 「内容一致 / 不一致 / 可否覆盖」的判定只落 `model/plan.js` + `model/apply.js`；client 只展示 host 给的 `action` / `reason` / `writable`，不自己读盘、不自己比内容 |
| INV-2 双半身单向契约 | 否 | client 仍只经既有路由；`overwrite` 是 apply 入参的一个**可选**字段，与 `planDigest` / `createdAt` 同层 |
| INV-3 永不 crash boot | 是（新增读盘失败路径） | 读现有文件失败 / 超大 / 非普通文件 → 退化为「冲突且不可覆盖」或「未比对内容」，只进 warning，不让计划失败、不让任务崩 |
| INV-4 零外部运行时依赖 | 否 | 只用 `node:fs/promises` + `node:crypto`（`plan.js` 已 import `createHash`） |
| INV-5 副作用只在用户点击后 | 是（**口径澄清，不放松**） | 覆盖也是写盘：必须由用户在预览里逐项勾选、再点「确认补齐并覆盖」才发生；计划 / 预览仍零写入；未勾选的冲突项一行不写 |
| INV-6 长任务不阻塞 | 否 | 覆盖写仍在既有 job + `jobId` 里逐行日志，仍一任务一写 |
| INV-7 面板与工具共用 operation 层 | 是 | `overwrite` 的校验（字符串数组 / 安全相对路径 / 必须命中当前冲突集）只在 `operations.run()` 一处；面板只收集选择 |
| INV-8 文档与代码同变更 | 是 | README 版本历史 + mainline（新增 D35、INV-5 补一句、验收门槛措辞）+ roadmap + 提案索引 + 功能台账 `updatedIn` + AGENTS 探针描述 |
| INV-9 先提案后代码 | 是 | 本提案即为其产物 |
| 红线 R-A ~ R-K | R-D 需澄清 | R-D =「后台静默写用户目录」。本改动不是静默写：执行前有预览清单 + 用户逐项勾选 + 主按钮确认，默认不勾 = 零覆盖；不新增后台写路径 |

## 4. 实现路径（≥ 2 条；2026-11-06 用户已选 A）

先给事实流（三条路径共用左半边，差别在「覆盖授权放在哪一层」）：

```
 plan（只读）                                  apply（用户点击后）
 +----------------------------+               +------------------------------+
 | 目标存在? --否--> write    |               | 1 重算计划 + 比对摘要         |
 |     | 是                   |   digest      |   不一致 -> PLAN_STALE       |
 |     v                      | ------------> | 2 白名单必须命中 conflict 集 |
 | 读内容比对（先比大小）     |               |    否则 -> INVALID_INPUT     |
 |   一致   --> skip(一致)    |               | 3 冲突项：勾选? --是--> 覆盖 |
 |   不同   --> conflict      |               |          +--否--> 跳过(警告) |
 |   非普通 --> conflict(不可覆盖)             | 4 覆盖前再核对一次现有哈希   |
 +----------------------------+               +------------------------------+
```

### 路径 A（推荐）：预览逐项勾选 + `apply` 携带 `overwrite` 白名单

- **plan**：同名文件判成 `write` / `skip`（内容一致）/ `conflict`（内容不同）；`conflict` 项带
  `existingSha256`、`size`、`writable`，并把这些事实计入 `digest`。
- **client**：预览页「内容不一致」区块逐项 checkbox（默认不勾）+「全选」；点确认时把勾选的 `rel`
  放进 apply 入参 `overwrite: string[]`（空数组不带）。
- **执行**：`operations.run()` 重算计划 → 比对摘要 → 校验 `overwrite` 每项都命中当前计划的冲突集
  （否则 `INVALID_INPUT`）→ `applyPlan` 对勾选项覆盖写；写前再核对一次现有内容哈希，变了就跳过并警告。
- **优点**：勾选不触发额外请求，预览页无闪烁；摘要绑定「目录现状」、白名单只做执行期授权，职责清晰；
  完全向后兼容（不带 `overwrite` = 现状）；逐项粒度满足「询问是否覆盖」。
- **代价**：apply 多一个可选参数 + 一处白名单校验（约十几行）。
- **风险**：摘要不含「勾选集合」——但白名单只能缩小写集合、且被服务端强制限定在冲突集合内，
  不存在「摘要对不上却多写」的路径。

### 路径 B：勾选状态进计划（`overwrite` 作为 `buildPlan` 入参，参与摘要）

- 勾选变化时重新生成只读计划（或点确认前补一轮），被选中的项在计划里直接变成 `write`，摘要随之变化；
  apply 仍只带 `planDigest` / `createdAt`。
- **优点**：沿用「预览即执行」，摘要就是唯一真相；与现有「切换合并 manifest 即重扫」的交互一致
  （[use-adopt-wizard.js](../../src/client/capabilities/projects/viewmodel/use-adopt-wizard.js)）。
- **缺点**：每次勾选 / 全选多一次计划请求（或确认时多一轮往返）；预览统计会跳变；
  还要处理「勾选后重新算出的冲突集合已变」的边界（例如文件在两次计划之间被改），并发与状态机更复杂；
  改动面明显大于 A（预览路由也要接受 `overwrite` 参数，D20 口径扩一项）。

### 路径 C：只给「覆盖全部冲突」开关（`overwriteAll: true`）

- 预览列出全部冲突，主按钮旁给「同时覆盖全部冲突」开关（或点击后弹二次确认），apply 带一个布尔。
- **优点**：实现最小，只加一个布尔 + 一次确认，改动面最小。
- **缺点**：不能逐项选择；用户诉求是「询问是否覆盖已有文件」，一次性全量覆盖误伤面大
  （常见情况：模板文件被用户定制过、但只有其中一两个想用模板版本覆盖）；后补逐项选择要二次改契约。

### 路径 D（对照，不推荐）：冲突即阻断

- 检测到冲突就失败（新错误码 `CONFLICT_EXISTS`），不给覆盖入口，要求用户自己删文件。
- **优点**：零覆盖绝对安全。**缺点**：不满足本次需求；用户仍要离开插件手动处理。

**推荐 A**：满足「提示 + 询问 + 逐项决定」，且不动摘要算法、不动路由、向后兼容。
如果你更在意「摘要即唯一真相」这一条，可以选 B。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/projects/model/plan.js` | 新增只读内容比对（先 `lstat` 判类型 → 比字节大小 → 大小相同才读，读上限 1 MiB → sha256 比对）；`files[]` 增加 `action: 'conflict'` 与 `existingSha256` / `size` / `writable`；`skip` 的原因区分「内容一致」；`digestOfPlan` 纳入 `existingSha256`；冲突时追加一条汇总 warning；技能文件走同一判定（同一循环，独立成小函数） |
| `src/host/capabilities/projects/model/apply.js` | 接收 `overwrite` 白名单；冲突项：未勾选 → 跳过 + warning，勾选 → 写前重新核对现有哈希（一致才用 `flag: 'w'` 覆盖），`writable === false` 永不覆盖；结果新增 `overwritten` 计数；日志「覆盖 rel」 |
| `src/host/capabilities/projects/controller/operations.js` | `assertRequestShape`：`overwrite` 必须是字符串数组、每项 `assertSafeRelPath`、去重；`run()`：apply 时校验 `overwrite ⊆ 当前计划的 conflict 集`（否则 `INVALID_INPUT`），把白名单传给 `applyPlan`；任务预告日志补冲突数；交接文案带上覆盖数 |
| `src/host/capabilities/projects/controller/handlers.js` | 无改动（预览参数不变，冲突由既有 plan 结果直接给出） |
| `src/client/capabilities/projects/model/plan-preview.js` | `FILE_ACTION_META` 增加 `conflict`（「冲突」/ warn）；`planStats` 拆出 `conflict` 计数（`skip` 不再把冲突算进去）；新增纯函数 `conflictsOf(plan)`（可勾选 rel + 原因 + `writable`） |
| `src/client/capabilities/projects/model/adopt-form.js` | `adoptApplyInputOf(form, plan, overwrite)`：非空时写 `input.overwrite` |
| `src/client/capabilities/projects/viewmodel/use-adopt-wizard.js` | 新增 `overwrite` 选择状态 + `toggleOverwrite(rel)` + `setAllOverwrite(checked)`；每次成功生成预览时清空选择；`submitApply` 把选择传给 apply；暴露给 View |
| `src/client/capabilities/projects/view/adopt-panel.js` | 预览统计文案改为「将写入 N / 跳过 M / 其中 K 个内容不一致」；新增「内容不一致（K）」区块（全选 + 逐行 checkbox + 原因 + 不可覆盖项禁用）；主按钮文案随选择变化（「确认补齐（不覆盖冲突）」/「确认补齐并覆盖 K 个」） |
| `src/client/capabilities/projects/view/workspace-panel.js` | 设置页只读差异：冲突行标出 + 一句「K 个内容不一致，去纳管子页可逐项确认覆盖」；仍只读、不提供写按钮 |
| `src/client/capabilities/projects/view/create-panel.js` | 无改动（创建要求空目录，不存在冲突） |
| `scripts/probe-host.mjs` | 新增「内容冲突与覆盖授权」断言节（清单见 §8，条数以探针输出为准） |
| `scripts/probe-client.mjs` | 新增渲染断言：冲突区行数 / 默认不勾 / 全选切换 / apply 入参 `overwrite` / 按钮文案 / 设置页标记 |
| `docs/modules/index.json` | 受影响单元（引擎 plan / apply、controller、纳管向导、工作台、projects view）的 `updatedIn` → 0.24.0 |
| `README.md` / `docs/mainline.md` / `docs/roadmap.md` / `docs/changes/README.md` / `AGENTS.md` | 版本历史、D35 与 INV-5 口径、R-31 状态、提案索引、探针覆盖描述 |

### 界面选座（无新增座位）

不新增 slot、页面、左栏入口：冲突区放在**纳管子页差异预览**（`adopt-preview`）的「补齐计划」区块内；
设置页只在既有只读差异区块加标记。依据仍是现有页面注册表（`capabilities/projects/pages`），
不触碰 kernel 槽位。

## 6. 行为变化

- 纳管预览：同名但内容不同的文件不再显示为「跳过」，而是「冲突」并单独成区、可勾选；
  内容一致的同名文件显示「跳过（内容一致）」。
- 默认行为不变：不勾任何冲突项 → 只补缺失项，`changed` 只含缺失文件，冲突项仍零覆盖（与现在一致）。
- 勾选后执行：这些文件被覆盖为模板 / 技能资产的内容，日志逐行「覆盖 rel」；完成态显示「写入 N 个（其中覆盖 K 个），跳过 M 个」。
- 工作台设置页：只读差异里能看到冲突数量与条目（仍不能在该页写盘）。
- 创建流程、`vibe-studio.json` 处理、符号链接、旧 URL / 工具入参：无变化（`overwrite` 可选，不传即现状）。
- 摘要：`plan.digest` 的计算口径新增 `existingSha256`（仅冲突项），因此同一份目录前后两次预览的摘要仍稳定，
  但「冲突文件内容被改动」会让摘要变化 → `PLAN_STALE`（这是新护栏）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 误覆盖用户内容 | 覆盖写不可逆（v1 无备份） | 默认不勾 + 逐项确认 + 摘要护栏 + 写前二次哈希核对；项目通常在 git 里可 `git checkout` 找回 |
| 计划变慢 | 只读比对多一次读盘 | 先比字节大小（不同即冲突，不读），仅大小相同才读；读上限 1 MiB；只在「同名且已存在」时发生 |
| CRLF / BOM 导致误报冲突 | 用户看到「冲突」，其实只是换行差异 | 默认字节精确（可预期、可解释）；§9 可改「忽略行尾与 BOM」；即使误报，勾选覆盖一次即可收敛 |
| 摘要口径变化 | 已生成未执行的旧计划失配 | 计划不持久化（内存态），重新生成即可；host / client 同源分发，无跨版本兼容问题 |
| 符号链接被写穿 | 覆盖到项目外文件 | `lstat` 判类型：非普通文件 `writable: false`，服务端永久拒绝覆盖 |
| `overwrite` 越界 / 注入 | 写到计划外路径 | `assertSafeRelPath` + 必须命中当前冲突集 + 路径仍在 `plan.target` 内（沿用现有 `join` + 校验） |
| 覆盖后立刻再纳管 | 无 | 幂等：内容已一致 → 全部 `skip`，`changed` 为 0 |

整体回滚：单独 revert 本提交即可；无数据迁移、无持久化状态。

## 8. 验证

**自动化**

- `node scripts/probe-host.mjs`，新增断言：
  1. 目标里放**与模板内容相同**的同名文件 → 计划标 `skip`（原因「内容一致」），不产生冲突；
  2. 放**空文件** / 内容不同的同名文件 → 计划标 `conflict`，带 `existingSha256`，摘要含该字段且与「内容一致」时不同；
  3. 不带 `overwrite` 执行 → 冲突文件内容**逐字节不变**，结果含警告与 `skipped`，`overwritten` 为 0；
  4. 带 `overwrite: [rel]` 执行 → 该文件被覆盖为模板内容，`overwritten` 正确，日志出现「覆盖」；
  5. `overwrite` 含非冲突路径 / 不存在的 rel / `../` 越界 → 400 `INVALID_INPUT`（不起任务）；
  6. 预览后修改冲突文件内容 → apply 仍 409 `PLAN_STALE`（新护栏生效）；
  7. 冲突位置是符号链接 / 目录 → `writable: false`，即使列入 `overwrite` 也不覆盖（跳过 + 警告）；
  8. 覆盖后再纳管 → 全部 `skip`、`changed` 为 0（幂等）；
  9. 技能文件（`skills/<id>/SKILL.md`）冲突走同一套判定与覆盖授权。
- `node scripts/probe-client.mjs`，新增断言：预览渲染出冲突区与行数；默认全部不勾；全选 / 取消全选；
  确认时 apply 入参带 `overwrite` 数组且与勾选一致；未勾选时入参不含 `overwrite`；主按钮文案随选择变化；
  设置页差异区显示冲突标记。
- `pnpm check` 全绿（拼装 / 语法 / 两个探针 / 文档九件事 / 台账 / 检索）。

**实机**（需用户重启该 profile 的 GUI）

1. 纳管一个已有目录，目录里放一个空 `README.md` 和一个内容不同的 `package.json`；
2. 生成差异预览 → 应出现「内容不一致（2）」区块，两个都可勾选，默认不勾；
3. 直接确认补齐 → 完成，两个文件内容不变，日志出现「已存在且内容不一致，未覆盖」；
4. 再次预览 → 勾选其中一个 → 确认 → 只有该文件被覆盖，另一个保持原样；日志出现「覆盖」；
5. 打开工作台 → 设置页 → 差异里能看到剩余的冲突条目（只读）。

**验收标准**：上述 2~4 步的文件内容与勾选严格对应；未勾选的文件逐字节不变；`PLAN_STALE` 在
「预览后手动改冲突文件再执行」时仍然出现。

## 9. 需要你拍板

**2026-11-06 用户「A，其余按默认」→ 路径 A + 以下默认值全部采纳：**

- [x] **实现路径**：A（逐项勾选 + apply 白名单）
- [x] **默认勾选状态**：默认不勾（安全）
- [x] **比较口径**：字节精确（sha256）
- [x] **二次确认**：勾选后点主按钮即执行（勾选即授权）
- [x] **覆盖前备份**：不备份（靠 git 回退）
- [x] **内容差异预览**：v1 不做（另立需求）
- [x] **非普通文件（符号链接 / 目录）**：一律不可覆盖
- [x] **manifest 冲突检测**：不纳入（仍走 `mergeManifest`）

## 10. 实施记录

**2026-11-06 实施（v0.24.0）**：按 §4 路径 A + §9 默认值落地。

- **host**（`model/plan.js` / `model/apply.js` / `controller/operations.js` / `model/handover.js`）：
  `describeExistingFile()` 做只读比对（模板文件与技能文件共用一份口径）；`plan.files[]` 新增 `conflict` 事实
  与 `sha256 / existingSha256 / size / writable / reason`；`digestOfPlan` 纳入 `existingSha256`；
  apply 按 `overwrite` 白名单覆盖、写前二次核对现有内容哈希、`writable:false` 永不覆盖、结果新增 `overwritten`；
  operations 校验白名单形状 / 安全路径 / 必须命中当前冲突集（否则 400 `INVALID_INPUT`），plan 动作忽略白名单；
  成功交接只在真的覆盖过时补「（其中覆盖 K 个）」。
- **client**（`model/plan-preview.js` / `model/adopt-form.js` / `model/job.js` / `viewmodel/use-adopt-wizard.js` /
  `view/adopt-panel.js` / `view/workspace-panel.js`）：`conflict` 展示口径与 `conflictsOf()`、`overwrite` 选择状态
  （默认空、重扫 / 返回即清空）、`adoptApplyInputOf` 第三参、预览「内容不一致（K）」区块（全选 / 逐项勾选 /
  不可覆盖项禁用）、主按钮与统计行文案、设置页只读冲突标记、完成态「（其中覆盖 K 个）」。
- **探针**：host 新增「内容冲突与覆盖授权」一节（一致 / 冲突 / 空文件 / 摘要 / 零覆盖 / 白名单 / 越界 / `PLAN_STALE` /
  符号链接 / 幂等 / 技能文件 / 大小不同的冲突项也带哈希）；client 新增冲突区渲染与勾选、`overwrite` 入参、
  完成态覆盖数、设置页标记断言；条数以探针输出为准。
- **文档**：README 版本历史与用法、mainline（D35 + INV-5 口径 + 验收门槛）、roadmap、提案索引、功能台账
  `updatedIn`、AGENTS 探针覆盖描述同变更更新。

**与提案的偏差**

1. **比对策略**：§5 原写「先比字节大小，大小相同才读」。实施时改为「普通文件 ≤1 MiB 一律读内容算哈希」——
   否则大小不同的冲突项没有 `existingSha256`，预览后被改成同大小内容时摘要不变，会绕过 `PLAN_STALE`。
   >1 MiB / 读失败仍降级为「未比对内容」，apply 退化为比大小（已在计划里给 reason）。
2. **完成态覆盖数**：需要 client `model/job.js` 保留 `outcome.overwritten`（§5 清单未列，属实现必需的最小改动）。
3. **无冲突时文案**：统计行 / 主按钮在 K=0 时保留旧文案（不显示「其中 0 个…」），减少无冲突场景的噪声。

**验证**：`pnpm check` 全绿（拼装 / 语法 / host + client 探针 / 文档九件事 / 台账 / 检索）；
实机待用户重启该 profile 的 GUI 后按 §8 走查。
**遗留**：内容差异（diff）预览、覆盖前备份仍按 §9 默认不做；>1 MiB 的冲突项只有大小兜底。
