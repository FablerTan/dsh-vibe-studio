---
status: done
created: 2026-11-12
approved: 2026-11-12
scope: src/assets/templates/dsh-plugin, scripts/probe-host.mjs, docs/
requires: R-58
issue: 新建的 dsh 插件项目只有一个 node --check、没有 docs 骨架，AGENTS.md 要求的「先提案后改码」在项目里无处登记，提交闸门形同摆设
---

# 0054 新建 dsh 插件项目：文档骨架 + 真闸门

> 关联需求：[R-58](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)

## 1. 背景与问题

v0.42.1 的模板事实修正（`74fe00e`，见 [README 版本历史](../../README.md#版本历史)）修的是**模板说了什么**——退役 openspec、
补上 `vibe-studio.json` / `.agents/skills/` / `.vibe-studio/` 的落点。本提案修的是**模板给不给工具**。

现状：`src/assets/templates/dsh-plugin/` 只有 6 个文件（`AGENTS.md.tpl` / `README.md` / `package.json` /
`cordis.patch.yml` / `_gitignore` / `src/index.js`），没有 `docs/`，没有 `scripts/`。由此产生三处断裂：

| 项目里写着 | 实际给的东西 | 后果 |
|---|---|---|
| AGENTS 硬纪律 5「会改运行行为的改动，先在 `docs/changes/` 写提案」 | 没有 `docs/changes/` | 用户按纪律办事时找不到登记处，只能自己造一套或跳过 |
| AGENTS 硬纪律 6 / §3 验收「提交前跑 `pnpm check`」 | `package.json:24` 的 `"check": "node --check src/index.js"` | 只查入口一个文件；新增 `src/host/**` 全部不检查，闸门形同摆设 |
| AGENTS 硬纪律 4「改了行为同一次提交更新 `README.md` 与 `docs/` 对应处」 | 没有 `docs/` | 「文档与代码同变更」无处落，新项目从第一天起就是「只有 README」 |

模板自己也承认这点（`AGENTS.md.tpl:31`「模板默认只查入口文件，新增 `src/**` 文件后要把它纳入检查」、
`README.md:31`「新增 src/** 文件后按需扩展 scripts.check」），但**把纪律的执行责任推给新建出来的项目**，
等于每个项目都要自己复写一遍闸门——这正是 [mainline.md](../mainline.md) §5 红线 **R-H「只跑 `node --check` 就提交」**
描述的情形，只不过是发生在下游项目里。

对照另一个模板（同样是内容资产，同一套渲染器）：

| | `dsh-plugin` | `obsidian-plugin` |
|---|---|---|
| 模板文件数 | 6 | 27 |
| `docs/` 骨架 | 无 | `README.md`（索引）/ `roadmap.md` / `changes/README.md` / `changes/template.md` / `architecture.md` |
| 提交前检查 | 一行 `node --check` | `scripts/check.mjs`（零依赖）：版本三处一致 / 仅 devDependencies / `tsc --noEmit` / 产物逐字节一致 / 技能链接 / docs 索引与死链 / 暂存集黑名单 |
| 新项目首跑 `project-diagnose` | 只能扫 `README.md` + `AGENTS.md`，绝大多数检查项 `n-a` | 有 docs 可与源码对账（诊断脚本的文档扫描只收 `README.md` / `AGENTS.md` / `docs/**`） |

**为什么现在做**：v0.42.1 之后新建的项目已经会拿到正确的 AGENTS 口径，但 AGENTS 里那三条纪律仍然指向不存在的东西
（`docs/` 与真闸门）。文档口径修好了、脚手架没补上，等于把一个自相矛盾的契约发出去——下次腐化的速度会比这次快。

## 2. 目标与非目标

- **目标**：新建的 dsh 插件项目自带
  1. **文档骨架**：`docs/README.md`（索引）/ `docs/roadmap.md`（需求账本）/ `docs/changes/README.md` + `template.md`（提案流程）
     / `docs/structure.md`（目录职责与落位），让 AGENTS 的纪律 4 / 5 有落点；
  2. **提交闸门** `scripts/check.mjs`（零外部依赖，只用 `node:` 内置）：`src/**/*.js` 全量语法检查 + 入口契约（`name` / `apply`）
     + `package.json` 结构（`main` / `exports` / `dsh.bundle.patch` / `files` 清单不悬空）+ 零外部运行时依赖 + `docs/` 索引与死链
     + `--staged` 暂存集黑名单；
  3. **闸门接线**：`package.json` 的 `scripts.check` 指向它；AGENTS / README 的「提交前跑什么」改成真话。
- **非目标**：
  - **不改引擎**：`template.js` 的渲染语义、`_` 前缀隐藏文件映射、`template.json` 元数据面一律不动（本提案不碰 `src/host/**`）；
  - **不给模板造第二份 INV 表**：项目级 INV 只有本插件 `mainline.md` 那份；模板 `docs/structure.md` 只写落位与依赖方向，不复述 INV 编号；
  - **不移植 client 构建链**：`dsh-plugin` 模板仍无 client 半身（要加时按 AGENTS 纪律 1 补 `build-client` 与 `exports["./client"]`）；
  - **不装 git 钩子**：`scripts/check.mjs --staged` 写好并可用，但不在模板里装 `pre-commit`（少了两个文件、少一次 `npm install` 交互）；
  - **不在插件面板加「运行检查」按钮**：那是新需求（执行引擎侧），另开 `R-*`；
  - 不动 `obsidian-plugin` 模板。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 只加**内容资产**（模板文件）与探针断言；没有任何校验 / 推导逻辑写进面板或 ViewModel。`scripts/check.mjs` 检查的是**生成出来的项目**，不是模板本身，两者不构成第二套模板规则。 |
| INV-2 双半身单向契约 | 否 | 不碰 `src/client/**` 与 `src/host/**`。 |
| INV-3 永不 crash boot | 否 | 生成项目的 `apply` 未变（仍是空骨架 + 静默返回）。 |
| INV-4 零外部运行时依赖 | 是（正向） | 模板 `scripts/check.mjs` 只用 `node:child_process` / `node:fs` / `node:path` / `node:url`；生成的 `package.json` 仍然没有任何 `dependencies` / `devDependencies`，且 check 自身**断言**了这一点。插件侧不新增依赖。 |
| INV-5 副作用只在用户点击后 | 是（澄清） | 多写出 6 个文件，仍只发生在用户确认 `apply` 之后；`plan` 阶段只列路径、零写入。面板上「将写入」清单会多 6 行（见 §6）。 |
| INV-6 长任务不阻塞 | 否 | 不变。 |
| INV-7 面板与工具共用 operation 层 | 否 | 不变。 |
| INV-8 文档与代码同变更 | 是 | 本仓 `README`（版本历史）/ `AGENTS.md`（模板一句话现状）/ `docs/roadmap.md` / `docs/changes/README.md` 同变更；仓库侧 `docs/modules` 无需改（未新增源文件）。 |
| INV-9 先提案后代码 | 是 | 本提案即为其产物；选路前不动 `src/assets/**`。 |
| INV-10 项目清单只有一个锚点 | 否 | check 只在 `vibe-studio.json` 存在时校验它是可解析 JSON，不复述「谁是受管项目」的判定。 |
| 红线 R-H「只跑 `node --check` 就提交」 | 是（消除） | 这正是本提案要消除的下游形态：模板自带的闸门从「一行语法检查」变成「全量扫描 + 契约 + 文档一致性」。 |
| 红线 R-E / R-K | 否 | 不改装配面；不在仓库技能 / 文档里重写模板清单（清单仍由引擎扫目录得出，check 只查生成项目）。 |

## 4. 实现路径调研（≥ 2 条，先问用户选哪条）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）内容资产补全** | 在 `src/assets/templates/dsh-plugin/` 加 `docs/{README,roadmap,structure}.md` + `docs/changes/{README,template}.md` + `scripts/check.mjs`；`package.json:24` 改成 `node scripts/check.mjs`；`files[]` / README / AGENTS / `template.json` 描述同步；`scripts/probe-host.mjs` 加 3 组断言：① plan 文件清单含这 6 个路径 ② apply 后文件落地 ③ **在生成目录里实跑 `node scripts/check.mjs`，退出码 0** | 模板 6 → 12 个文件（新增约 350 行文本）；探针 +约 40 行；**不动 `src/host/**`、不动渲染器** | 代价：模板分发体积 +约 12KB（内容资产，不进 `lib/client.js`，对面板零影响）。风险：`scripts/check.mjs` 是「发给别人的代码」，出 bug 会拦住所有新项目的首个提交——用第 ③ 组断言（实跑）而不是「断言文件存在」兜底 | 推荐：一处改动同时补上 docs 与闸门，且**可被探针验证行为**；与 obsidian 模板形态一致，两个模板不再一个精细一个裸奔 |
| **B 只补文档骨架** | 只加 `docs/` 五篇；`scripts.check` 保持 `node --check src/index.js`；探针只断言 plan 含 docs 路径 | 模板 +5 文件；探针 +1 组 | 代价最低、几乎无风险。但 `src/**` 漏检原样保留（红线 R-H 的下游形态没解决），AGENTS 纪律 6 仍要靠人肉扩展，`project-diagnose` 的「源码 ↔ 文档」对账也仍然只对得上 README | 不推荐单独做：**修了「有地方写」，没修「提交时有闸门」**，而下一次腐化最可能发生在 `src/host/**` 漏检上。可作为 A 的最小回退方案 |
| **C 引擎侧共享 check 片段** | 给 `template.js` 加「模板片段复用」（如 `_fragment/check.mjs` + 变量注入，或 `template.json` 声明 `include`），两份模板共用同一份 check 核心，各模板只留差异配置 | 改 `src/host/capabilities/projects/model/template.js`（渲染语义 + 文件枚举 + `plan` 的 rels 口径）、两份模板结构、host 探针大段、`docs/structure.md` | 代价最大：触及「模板 = 纯内容」的边界（D12），渲染器从「读目录 + 替换占位符」变成「有 include 语义」，验证面覆盖创建 / 纳管 / 覆盖 / 历史项目；而当前只有两个模板、check 差异不小（obsidian 查 `tsc` / esbuild 产物 / 技能链接，dsh 不查），共享后反而要写一堆开关 | 不推荐现在做：等**出现第三个模板**、或两份 check 真的开始漂移时再提。现在做属于「为两个样本提前造抽象」 |

> 三条路径都**不改引擎**以外的运行逻辑（A / B 完全不改），A 与 B 的差别只在「要不要真闸门」，C 的差别在「要不要现在抽共享」。

## 5. 改动清单

### 5.1 模板（`src/assets/templates/dsh-plugin/`）

| 文件 | 改动 |
|---|---|
| `docs/README.md` | **新增**：文档索引（roadmap / changes / structure）+ 维护约定（索引先行、需求先登记、状态只在一处） |
| `docs/roadmap.md` | **新增**：需求账本（当前阶段 / 需求待办表 `R-<n>` / 非目标 / 维护规则），版本以 `package.json` 为准 |
| `docs/changes/README.md` | **新增**：为什么先写提案 + 编号索引 + 状态机 + 不需要提案的情形 |
| `docs/changes/template.md` | **新增**：提案模板（背景 / 目标与非目标 / 路径调研 ≥ 2 条 / 改动清单 / 行为变化 / 风险回滚 / 验证 / 拍板 / 实施记录） |
| `docs/structure.md` | **新增**：目录职责（`src/index.js` 装配 / `src/host` / 将来 `src/client`）、单向依赖（能力 → kernel）、新文件落位四问、内容资产边界 |
| `scripts/check.mjs` | **新增**（零依赖，约 200 行）：`src/**/*.js` 逐个语法检查 · 入口契约（导入 `src/index.js` 断言 `name` / `apply`）· `package.json` 结构（`main` / `exports["."]` / `dsh.bundle.patch` 文件存在 / `files[]` 每项至少命中一个真实路径）· 无运行时依赖 · `docs/` 完整性 + 索引覆盖 + 相对链接不悬空 · `vibe-studio.json` 可解析（存在时）· `--staged` 暂存集黑名单（`.DS_Store` / `node_modules/` / 技能缓存） |
| `package.json` | `scripts.check` 改为 `node scripts/check.mjs`；`files[]` 保持现状（见 §9 拍板项） |
| `AGENTS.md.tpl` | 纪律 6 改成「闸门 = `node scripts/check.mjs`，覆盖 `src/**` 每个文件 + 入口契约 + 文件清单 + docs 一致性」；纪律 1 / 4 / 5 补 `docs/structure.md` 与 `docs/changes/` 的落点；§3 验收命令同步（`pnpm check` 不再「只做语法检查」） |
| `README.md` | 「结构」补 `docs/` 与 `scripts/check.mjs`；「开发」段从「新增文件后按需扩展」改成「自动扫描 `src/**`，无需扩展」 |
| `template.json` | `description` 补「docs 文档骨架 + 提交前检查」，与 obsidian 模板的描述口径对齐 |

### 5.2 闸门与文档（本仓）

| 文件 | 改动 |
|---|---|
| `scripts/probe-host.mjs` | dsh 模板段加 3 组断言（plan 含 6 路径 / apply 落地 / **生成目录实跑 check 退出码 0**）；再补一条**反向**断言：把生成项目里的 `docs/roadmap.md` 临时改名后 check 必须变红（证明闸门真在拦，不是空跑） |
| `docs/roadmap.md` | 登记 `R-58`（本提案落地前即需登记） |
| `docs/changes/README.md` | 索引补 0054 行；「当前档位」的活跃提案与版本号同步 |
| `README.md` + `docs/changelog.md` | 版本历史加一条（落地版本号待选路后定）；**同时把最老的一条退役进 changelog**（README 体量已到 97.7%，见 §7 风险 1） |

## 6. 行为变化

- **新建项目**：多出 6 个文件（5 篇 docs + `scripts/check.mjs`）；`package.json` 的 `check` 脚本换成真闸门。
- **面板**：创建 / 纳管的「将写入」清单多 6 行，文件树预览更长（信息变多，非破坏性）。
- **纳管已有项目**：**零覆盖不变**——老项目不会被补上 docs / check（要补需在预览里逐项勾选覆盖，或手工拷）。这是既有设计口径（D19 / D35：默认零覆盖，冲突需逐项勾选授权），不是本提案的缺陷。
- **运行逻辑**：`src/host/**` / `src/client/**` 一行不改 → **不需要重启 GUI**，模板按请求实时读取，刷新页面即可看到新清单；插件自身的 `pnpm check` 多出一组生成项目实跑（耗时约 1s 内）。
- **对下游项目**：`project-diagnose` 首跑不再大面积 `n-a`（有 docs 可与源码对账）；`project-modules` 仍然只在用户选择后安装，不变。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 1. **README 体量**：`README.md` 当前 60,865 B / 预算 62 KB（约 97.7%），加一条版本历史会顶到上限 | 落地时文档闸门红，卡住提交 | 加版本历史的同时把最老的一条移入 `docs/changelog.md`（v0.42.1 已用过同一手法），使总量持平或下降；不改预算 |
| 2. 生成项目里的 `scripts/check.mjs` 有 bug，新项目首个提交被误拦 | 用户对模板的第一印象是可用的工具变成路障 | 探针**实跑**（而非只断言文件存在）+ 反向断言（改坏应红）；单点回退：把 `package.json` 的 `check` 改回 `node --check src/index.js` 即可继续干活 |
| 3. 两份模板的 check 各写一份，将来漂移 | dsh 项目查得松 / obsidian 查得紧，口径不一致 | 探针各跑一次只保证「能跑通」，不保证判据同源；漂移真出现时按路径 C 处理（届时才有第三个样本做参照） |
| 4. docs 骨架与项目实际流程不符（例如单人小项目不需要 roadmap） | 用户删掉 docs → 闸门变红 | check 只在 `docs/` **存在**时校验（与 obsidian 一致：旧项目无 docs 则跳过并提示），删整目录不红；只删其中一篇才红（这是「骨架不完整」，提示语写明怎么补或怎么整目录删除） |
| 5. 新增断言依赖生成目录可写 + 可执行 node | 某些沙箱环境下探针失败 | 失败信息带目标目录路径与 check 的 stderr，便于定位；探针其余断言不受影响（该组单独 try 并给出明确断言消息） |

**整体回滚**：本提案实施为 2~3 个提交（模板 / 探针 / release），`git revert` 反向提交即可；已生成的项目自行删除那 6 个文件（互不依赖，删了只是回到旧形态）。

## 8. 验证

### 自动化

```bash
pnpm check                          # 全绿；host 探针新增 dsh 模板组（条数以脚本输出为准）
node scripts/probe-host.mjs         # 单独跑，确认新断言在「实跑 check」这一步真的执行过
```

### 手动（在新建出来的项目里）

```bash
cd <新建的 dsh 项目>
node scripts/check.mjs        # 预期：打印逐项通过，退出码 0
echo "const x = ;" >> src/index.js && node scripts/check.mjs   # 预期：红，且错误指向 src/index.js
git checkout src/index.js
mv docs/roadmap.md /tmp/ && node scripts/check.mjs             # 预期：红，提示 docs/roadmap.md 缺失
mv /tmp/roadmap.md docs/
```

### 验收标准（可判定）

1. 新建 dsh 插件项目后，`node scripts/check.mjs` 退出码 0，且 stdout 里能看到「覆盖到 `src/**` 每个文件」的计数行。
2. 在项目里新增一个**语法错误的** `src/host/foo.js` → check 退出码 1 且 stderr 含该路径（证明 `src/**` 全覆盖，不再只查入口）。
3. 删除 `docs/roadmap.md`（其余 docs 保留）→ check 退出码 1 并指明该文件；把整个 `docs/` 删掉 → check 退出码 0 并打印「无 docs/，跳过」。
4. 把 `package.json` 的 `main` 改成 `src/other.js`（不存在或未导出契约）→ check 退出码 1。
5. 探针里有且仅有一条**实跑**生成项目 check 的断言，并带反向用例（改坏必须红）。

## 9. 需要你拍板

- [x] **选哪条实现路径** → **A**（用户 2026-11-12 回复「A」）
- [x] `docs/structure.md` → **带**（诊断的依赖方向检查需要项目内引用点）
- [x] `files[]` 是否纳入 `docs/**` → **不纳入**（发布面只发 `src/**/*.js` + patch + README / AGENTS）
- [x] check 是否断言 `name` 与包名一致 → **断言**
- [x] 是否带 `pre-commit` 钩子 → **不带**（`--staged` 已实现；引擎写入的钩子在有 pnpm 时本来就走 `pnpm check`）

## 10. 实施记录

- **选路**：用户回「A」；其余按上表勾选（带 `structure.md`、`files[]` 不加 `docs/**`、断言 `name` 与包名一致、不装钩子）。
- **落地**：`dsh-plugin` 模板 6 → 12 个文件——`docs/{README,roadmap,structure}.md` + `docs/changes/{README,template}.md` + `scripts/check.mjs`；
  `package.json` 的 `check` 改为 `node scripts/check.mjs` 并加 `check:staged`；`AGENTS.md.tpl`（纪律 6 / 验收）、`README.md`（结构 / 开发）、`template.json`（描述）口径同步。
- **闸门**：host 探针新增 3 条（计划含 6 个新路径 / apply 后**实跑生成项目的 `check.mjs` 必须绿** / 反向挪走 `docs/roadmap.md` 必须红）；client 探针不变；`pnpm check` 全绿。
- **偏差**：无。`scripts/check.mjs` 落地前实测 10 组正负用例（坏语法 / 包名不一致 / `files[]` 悬空 / 运行时依赖 / 非宿主 peer / 锚点坏 JSON / 索引漏登记 / 死链 / 缺必需文档 / 整目录删除），全部按预期红绿。
- **遗留**：
  ①引擎写入的 `.git/hooks/pre-commit` 兜底仍是 `node --check src/index.js`（有 pnpm 时优先 `pnpm check` 已覆盖真闸门）；改它要碰 `src/host/**`，超出本提案的「只改内容资产」范围，另开需求。
  ②两份模板的 check 判据各自维护（`dsh-plugin` 不查 tsc / 产物，`obsidian-plugin` 不查入口契约）；漂移真出现时按提案路径 C 收（等第三个模板出现再做）。
