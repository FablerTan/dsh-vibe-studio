---
status: done             # draft | approved | done | rejected
created: 2026-11-16
approved: 2026-11-16   # 用户选定路径 A（分支申请号 + 合并点兜底）/ 拆分 / topic 文档可写；插件侧另立 0078
scope: scripts/{next-id,integrate,check-docs,build-modules}.mjs, docs/{changes,changelog,modules,roadmap}*, README.md, AGENTS.md, docs/dev-loop-skills.md, src/assets/skills/vibe-studio-{plan,docs,ship}
requires: 无 R 编号（工程底座：纪律 / 工具链本身的改动，不占需求号；见 docs/changes/README.md 索引注）
issue: 单主仓库的工作循环把所有「当前状态」写进同一批单文件；改成分支 + 工作树派单后，改代码的提交平均要动 4 份以上共享账本，合并必然冲突、编号必然撞车，只能人肉「整体顺延」。
---

# 0077 分支任务并行下的账本写入冲突治理（分片 + 生成 + 合并点编号）

> 关联需求：无（工程底座，不占 `R` 号）
> 调研：[parallel-branch-workflow.md](../parallel-branch-workflow.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 相关前作：[worktree-parallel-editing.md](../worktree-parallel-editing.md)（隔离 + 手动合并）、[0032](0032-forge-integration.md) B 段（D61）、[0051](0051-doc-structure.md) / [0052](0052-archive-split.md)（档案外移）

## 1. 背景与问题

任务系统自 v0.63.0 起可按「工作树模式」派单：每个任务一个分支 + 独立检出，完成后由用户在任务详情手动合并（D61），
冲突时停「待复核」并可开复核会话（D64）。**隔离已经解决，合并没有解决**：

1. **账本是共享单文件**：一次改运行行为的提交按纪律必须同变更写 README 横幅 / 版本历史、`docs/roadmap.md`、
   `docs/changes/README.md`、`docs/changelog.md`、`docs/decisions.md`、`docs/modules/index.json`、`package.json`
   （INV-8 / D31 / D43 / D44 / [dev-loop-skills.md](../dev-loop-skills.md) §4.1）。最近 200 个非合并提交里，
   改过 `src/**` 的 87 个提交平均动 **4.3 份**这类文件，只有 9 个一个都没动（[parallel-branch-workflow.md](../parallel-branch-workflow.md) §1）。
2. **两分支改不相干代码也必然撞**：版本横幅、`package.json`、索引表、版本历史顶部、台账 `updatedIn` 都是「每次都要改」，
   文本冲突与语义撞号同时发生。
3. **撞号只能人工顺延**：两次真实合并（`6087b59` / `8834243`）各花一整轮把提案文件改名、`requires` / 引用 / 决策号 /
   台账 `updatedIn` 全量同步；`check-docs` 核不出「同号两份提案」。
4. **预检误报**：工作树合并的只读预检用 `merge-tree`（`worktree.js:183`），账本重叠会报 `MERGE_CONFLICT`，
   把「代码不冲突」的任务推进复核流程；冲突 `--abort` 后仍需一次完整人工整合。
5. **派生件没有解决规则**：`lib/client.js` 与 `.vibe-studio/modules.json` 是确定性重算的，却按源码提交，合并时整段冲突。
6. **「单主仓库」还写进了路径**：README / AGENTS 的跨仓引用是 `../../AGENTS.md` / `../../docs/...`，只在「插件目录在
   `self-made/` 下」成立。2026-11-16 实测：源检出里 `node scripts/check-docs.mjs` 通过，**同一命令在任务工作树里
   6 条链接悬空**（均非本任务改动）；任务分支今天连「闸门全绿」都做不到。

## 2. 目标与非目标

- 目标：
  - 让「两个任务改不同代码」**合并零文本冲突**；合并只剩真实代码冲突。
  - 让 `NNNN` / `R-<n>` / `Dn` / `vX.Y.Z` **不再由分支推断**：由合并点的单一写入者（脚本）分配，撞号由脚本顺延。
  - 让「派生件」可重算：索引 / 窗口 / 版本历史 / 台账 / 产物由脚本生成，`--check` 校验；合并时冲突解决规则 = 取一侧 + 重生成。
  - 保持现有事实归属语义不变（D9 / D31 / D43 / D44）：只是把**索引与版本记录**从「手写的归属地」改成「生成的视图」，
    事实本身仍是提案 / 变更条目 / 台账单元。
- 非目标：
  - 不自动合并、不自动解冲突（D61 / D64 不变）；合并仍由用户点击。
  - 不改插件运行行为（本提案阶段 1 只动仓库工具链与文档纪律；插件侧简报 / 合并门自动集成另立提案）。
  - 不重写历史档案（旧版本条目 / 旧决策 / 旧需求行冻结，只追加）；不引入第三方依赖。
  - 不做远端 PR / 不引入规格引擎。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 规则单一实现源 | 是（合规） | 编号 / 生成 / 撞号检测只在 `scripts/` 一份，文档只引用；提案与台账不各写一套规则 |
| INV-2 双半身单向契约 | 否 | 纯仓库脚本与文档，不碰 host / client |
| INV-3 永不 crash boot | 否 | 不碰 `apply(ctx)`；脚本失败只退出非 0 |
| INV-4 零外部运行时依赖 | 是（合规） | 新脚本只用 `node:` 内置；不新增依赖、不打包 |
| INV-5 副作用只在用户点击后 | 是（收窄合规） | `integrate` 默认只写本仓工作区、不自动 commit；用户确认后提交（`--commit` 需显式；插件侧自动跑另立提案） |
| INV-6 长任务不阻塞 | 否 | 脚本为毫秒级同步命令，不进 job 表 |
| INV-7 面板与工具共用 operation 层 | 否 | 不涉及面板 / 工具 |
| **INV-8 文档与代码同变更** | **是（需修订口径）** | 分支提交 = 代码 + 自己的事实分片；索引 / 版本记录 / 产物由合并点同一批集成完成。实施时同步改 mainline §2 的 INV-8 表述并记日期与理由 |
| INV-9 先提案后代码 | 是 | 本提案即其产物；工程底座不占 `R` 号（`docs/changes/README.md:32`） |
| 红线 R-A ~ R-K | 无 | 不复制规则（R-K）、不两套校验（R-G）、不自行重启 DSH（R-J） |

## 4. 实现路径调研（≥ 2 条；选路前不改代码）

| 路径 | 做法 | 改动面 | 代价 / 风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）单一写者 + 分片 + 合并点编号** | 分支只写「自己的事实分片」（提案、变更条目、台账增量、topic 文档），不写共享账本；合并成功后 `scripts/integrate.mjs` 在源检出统一：撞号顺延、生成索引 / 窗口 / 横幅 / 台账、重建产物、跑集成态闸门。编号 `scripts/next-id.mjs` 分配（读 main + 所有 `vibe-task/*` ref），合并点强校验兜底。`check-docs` 增分支态 / 集成态两档 | 2 个新脚本 + `check-docs` / `build-modules` 改造 + 台账拆单元分片 + AGENTS / dev-loop-skills / 三个通用技能补口径 | 中高：脚本 + 迁移期双形态；收益是**代码不重叠 ⇒ 合并零冲突**，预检不再误报，复核会话只处理真实冲突 | **推荐**；先落 `integrate`（可独立生效），再改分支纪律与闸门 |
| **B 只自动化合并收尾** | 分支照旧写账本；合并后 `integrate` 重编号 + 重建 + 重生成 + 跑闸门；冲突仍人工解 | 1 个脚本 + 文档 | 低；但文本冲突仍在（每次合并仍要解 5 份文档），预检仍报 `MERGE_CONFLICT` | A 的第一小步；可先做，作为止血 |
| **C 去数字化 + 全分片** | 新提案 / 需求 / 决策 / 版本条目用 slug 作文件名与引用键；数字在生成时编；索引全生成 | A 的全部 + 全仓引用迁移 + 旧编号冻结兼容 | 最高：链接 / 提案互引 / 技能口径全改；收益是彻底没有号可撞、没有合并后改名 | 可选；等 A 跑顺或确有「分支完全自包含」需求再上 |
| **D 只补纪律** | 短分支、合并前 rebase、冲突后人工重编号（现状） | 零代码 | 零成本；每次合并复现同一套人工动作 | 不单独用 |

> 每条路径都要写清「改哪里、多大代价、有什么风险」。**写完这一段就停下来问用户选哪条**，不要默认选 A 开工。

## 5. 改动清单

### 阶段 1：单写者工具 + 分支纪律（本提案主体）

| 文件 | 改动 |
|---|---|
| `scripts/next-id.mjs`（新） | `--kind proposal\|requirement\|decision\|version [--bump=minor\|patch]`：读 main 与所有本地 `vibe-task/*` ref 的账本文件，输出下一个可用号；`--check <id>` 校验占用（被占用退出 1）。零依赖、只读 |
| `scripts/integrate.mjs`（新） | 合并后收尾：① 检测入站重复号并整体顺延（改文件名 + frontmatter + 入站文件内引用）；② 重生成 `docs/changes/README.md` 索引与活跃行、README 横幅与最近十条、`docs/changelog.md` 索引、`docs/modules/index.json` 与 `.vibe-studio/modules.json`；③ `build-client.mjs` 重建产物；④ 跑集成态闸门；⑤ 默认只写工作区，打印「下一步：git add / commit」，`--check` 只读比对 |
| `scripts/check-docs.mjs` | 增 `--branch`（分支态：分片 frontmatter 完整、号未重复、跳过「索引必须已登记」）与 `--integrated`（派生件与生成结果一致、版本链一致、提案状态与索引一致）；`pnpm check` 默认仍跑集成态；跨仓链接改由 `--repo-root`（或环境变量）解析，不再依赖检出深度 |
| `README.md` / `AGENTS.md` | 跨仓引用（`../../AGENTS.md` / `../../docs/...`）改为「仓库路径文字 + 可解析链接」双写法，或统一由 `--repo-root` 解析；目标是在任务工作树里同一命令也绿 |
| `scripts/build-modules.mjs` | 读 `docs/modules/units/*.json` 分片合并成台账（`--check` 覆盖不变；`index.json` 变生成物，`--emit-project` 不变） |
| `docs/modules/units/<id>.json`（新） | 台账单元分片（从 `index.json` 一次性迁移；旧顺序由 id 排序生成） |
| `docs/changes/README.md` | 索引表与「活跃提案」行标注为生成区；手写说明保留 |
| `docs/changes/template.md` | 新增「分支态 frontmatter」：`version: TBD`（由集成分配）+ `summary:`（供集成写版本历史）；`requires` 允许工程底座无 R |
| `AGENTS.md` §2 / §3 | 加「分支只写分片」纪律与 `pnpm check:branch` / `pnpm check:integrated` 用法 |
| `docs/dev-loop-skills.md` §4 / §6 | 事实归属表补「索引 / 版本记录 / 台账 index = 生成视图，不是归属地」；ship 步骤补「提交前别改共享账本」 |
| `src/assets/skills/vibe-studio-{plan,docs,ship}/SKILL.md` | 通用口径（不含本仓路径）：判断「我要改的是共享账本吗」→ 改成写分片、把编号交给集成；技能正文保持通用（D45） |
| `package.json` | `scripts.check:branch` / `check:integrated` / `integrate` 入口 |

### 阶段 2（可选）：版本记录 / 需求条目拆分

| 文件 | 改动 |
|---|---|
| `docs/changelog/<version>-<slug>.md`（新） | 每版本条目一文件；`docs/changelog.md` 变生成索引（只列版本 + 链接），旧正文一次性迁移 |
| `docs/roadmap/items/R-<n>.md`（新） | 每需求条目一文件；§2 窗口与 §3 未开工表由 `integrate` 生成，§1 状态段保留一段手写 |
| `docs/decisions.md` → `docs/decisions/<Dn>-<slug>.md`（可选） | 一条一文件 + 生成表；只在确实要「分支自包含」时做 |

### 阶段 3（另行立项）：插件侧

- `task-brief.js` 工作树简报追加「不写共享账本 / 编号由脚本分配 / 完成后别动版本」；
- `worktree.js` 合并成功后可选调用 `integrate`（写用户仓库 → 必须单独提案 + INV-5 例外 + 用户点击）。

## 6. 行为变化

- **插件运行行为：无**（阶段 1 不碰 `src/**` 运行逻辑；阶段 3 另行提案）。
- **开发流程变化**（用户可见于提交 / 合并）：
  - 分支提交不再包含版本横幅 / 索引表 / 版本历史 / 台账 index 的手改；
  - 合并后多一个「集成」步骤（脚本重编号 + 重生成 + 闸门），撞号不再人肉顺延；
  - `pnpm check` 仍是最终闸门，另外多一个分支态入口。
- 文档读者可见变化：`docs/changes/README.md` 索引、「活跃提案」、README 版本历史、changelog 索引改为生成（手改会被 `--check` 拦截）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 生成器误改历史档案 | 版本 / 决策记录被重排或丢条目 | 生成器只动「索引 / 窗口 / 派生」区，档案正文不动；每次生成前后 `git diff --stat` 评审；出问题 `git revert` 集成提交 |
| 迁移期双形态（旧手写索引 + 新生成索引） | 闸门误报 / 文档漂移 | 一次性迁移提交 + 两种模式检查；保留迁移前 tag |
| 分支忘了申请号或用了别人的号 | 撞号 | 合并点 `integrate` 强校验并顺延；`--branch` 模式检测重复 |
| 集成步骤被跳过 | 账本落后、版本未分配 | `pnpm check:integrated` 纳入 AGENTS 验收；集成提交 message 留痕 |
| `integrate` 自动写文件违反「副作用」直觉 | 用户仓库被脚本改动 | 默认只写工作区、不 commit；`--commit` 显式；阶段 3 另案 |
| 迁移工作量被低估 | 台账 / 版本档案迁移拖长 | 分阶段：先 B 止血，再台账分片，版本 / 需求拆分可选 |
| 跨仓链接改成「可解析」时改坏读者入口 | 源检出里点不动上级文档 | 两种消费者都测：源检出 + 任务工作树；纯文本写法保留仓库名与相对位置说明 |

## 8. 验证

自动化（实施后执行；当前提案阶段不执行）：

1. `node scripts/next-id.mjs --kind proposal` → 现有 0076 之后输出下一个空号；`--check` 对已占用号退出 1。
2. `node scripts/integrate.mjs --check` → 派生件与生成结果一致退出 0；手改一行索引 → 退出 1 并指出文件。
3. **双分支实验（临时裸仓，不碰本仓）**：
   - 两分支各加一份提案 + 各改一个不重叠源码文件 → 各自 `pnpm check:branch` 绿；
   - 依次 `git merge` → **退出码 0、零文本冲突**；
   - 合并后 `pnpm integrate` → 后到号自动顺延、索引 / 版本历史 / 台账生效、`pnpm check:integrated` 绿；
   - 反例：两分支改同一文件同一区域 → merge 退出码 1，冲突文件**只有源码**。
4. **本仓回归**：`pnpm check` 全绿；`lib/client.js` 重建一致；`git status` 干净；`git log` 历史档案未被改写。
5. **合并门语义不变**：合并仍由用户点击（D61）；本提案不自动合并、不自动开复核会话。
6. **工作树里能过闸门**：在 `.agents/worktrees/vibe-task/<task>` 里跑 `node scripts/check-docs.mjs` 应通过。
   当前实测：源检出通过、任务工作树 6 条跨仓链接悬空（§1 第 6 条），修好后两个位置都应为 0。


手工步骤：脚本本身不依赖 GUI；实施后按 AGENTS §3 跑一遍闸门即可，不需要重启 DSH。

## 9. 需要你拍板

- [ ] 选哪条实现路径：**A（推荐）/ B（先止血）/ C（彻底去编号）/ D（只补纪律）**。
- [ ] 编号分配：① 分支申请（扫所有 ref）+ 合并点兜底（推荐，保留 `NNNN-*` 命名）或 ② 只在合并点分配（分支写 slug，合并时改名）。
- [ ] 版本记录是否拆文件：先不拆（合并点追加，推荐）或 拆成 `docs/changelog/<version>.md` + 生成索引。
- [ ] 共享账本边界：topic 文档（structure / sketches / product-vision 等）分支仍可写？（推荐：可写；索引 / 版本 / 台账 / 产物不可写）
- [ ] `integrate` 是否允许 `--commit` 自动提交？（推荐：默认只写工作区，人工确认后提交）
- [ ] 插件侧（简报惯例 / 合并门自动集成）是否本次一起做？（推荐：另立 R / 提案）
- [ ] 跨仓引用怎么处理：纯文本 + 仓库名 / `check-docs` 解析基准参数化 / 两处都做？（推荐：两处都做，既保留可点链接又不绑定检出深度）

## 10. 实施记录

**2026-11-16 按路径 A 实施（v0.68.0）**：

- 新增 `scripts/next-id.mjs`（proposal / requirement / decision / version，扫工作区 + 所有本地分支 ref；`--check` 占用校验）
  与 `scripts/integrate.mjs`（撞号顺延入站侧、pending 版本落盘、重生成索引 / 台账 / 产物、集成态闸门；`--check` 只读）。
- `scripts/check-docs.mjs` 增 `--branch` / `--integrated` 与 `--repo-root`（跨仓链接按源检出布局解析）；默认仍集成态，
  加提案重号检测与 pending 残留检测。
- `scripts/build-modules.mjs` 改为读 `docs/modules/units/*.json` 分片生成 `docs/modules/index.json`（`--emit-index`，
  分支可用 `--allow-stale-index`）；63 条单元一次性迁移，index 字节级一致。
- 版本记录拆分：113 条历史 + 新条目各一文件 `docs/changelog/vX.Y.Z-*.md`，`docs/changelog.md` 变生成索引；
  分支写 `docs/changelog/pending-<slug>.md`，合并点分配版本。
- 新增 `scripts/probe-workflow.mjs`（19 项断言：跨分支编号可见、双分支零文档冲突、集成前后闸门、撞号只顺延入站侧、真冲突只留源码）。
- 文档：AGENTS §0/§2/§3、`docs/changes/README.md`「并行分支 / 工作树模式」、`docs/changes/template.md`、
  `docs/dev-loop-skills.md` §4.1/§6、INV-8 口径（D68）、`.gitattributes`（生成物 `merge=union`）、
  `package.json` scripts（`integrate` / `ids` / `check:branch` / `check:integrated`）。
- 验证：`probe-workflow` 19/19；`pnpm check` 全绿（host / client 探针、台账、文档闸门）；`integrate --check` 绿。
- 遗留（另立 [0078](0078-plugin-merge-integration.md) / R-81）：插件侧简报补充分支纪律、合并成功后自动调用 integrate；
  roadmap 行 / 决策登记仍由合并点人工补（`integrate` 会打印清单）。
