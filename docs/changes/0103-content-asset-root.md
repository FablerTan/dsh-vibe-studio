---
status: approved
created: 2026-11-29
approved: 2026-11-29
scope: src/host/kernel（paths / config）, src/host/capabilities/projects/model（模板与技能的合并视图）, scripts/probe-host.mjs, docs
requires: R-104
summary: 内容资产拆成「包内种子 + 用户资源根 `<DSH_HOME>/vibe-studio/`」：读时按 id 合并、用户根覆盖种子、用户根为空时行为与今天逐字节一致；P1 只读不写、无界面变化、无新路由，为技能管理（R-105）打底。
issue: 模板与技能只存在于插件包内，用户改不了、升级会覆盖，也难以跨项目复用与沉淀——内容资产与插件包版本绑死。
---

# 0103 内容资源根：模板与技能从插件包解耦

> **本轮只写提案（计划模式）**：不改源码、不改运行行为。P1 无界面变化，§2.2 前端对齐记为「无」。

> 关联需求：[R-104](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)

## 1. 背景与问题

**现象**：想改一个模板或一份技能，只能改插件包里的文件；想新增一个只属于自己的技能，没有地方放。

- 内容资产根写死在包里：[paths.js:16-18](../../src/host/kernel/paths.js#L16-L18) 的 `assetsRootOf()` 固定解析到 `src/assets/`；
  模板根 [template.js:26](../../src/host/capabilities/projects/model/template.js#L26) 与技能根 [skills.js:21](../../src/host/capabilities/projects/model/skills.js#L21) 都直接拼在它下面。
- 本机数据虽然有正式落点（`<DSH_HOME>/storages/dsh-vibe-studio/`，[store.js:11-14](../../src/host/kernel/store.js#L11-L14)），但那套语义是「可重建的机器数据」，不适合放用户手写的内容。
- 项目内只有**副本**：技能在 `<项目>/.agents/skills/`，是发放事实（[decisions.md:95](../decisions.md#L95)），改副本只影响一个项目；改上游只能改装插件包。
- 升级或换机时，包内改动会被覆盖；`link:` 装载的工作区能改，但那是开发态，不是给用户的路径。

**影响**：技能只能在「插件维护者」和「单个项目」两端之间二选一，中间那层「我自己的、可跨项目复用、可随手改」的资产不存在。需求 [R-104](../roadmap.md) 要的正是这一层。

**与既有决策的关系**：D12「模板与 skills 资产随插件自包含」（[decisions.md:24](../decisions.md#L24)）描述的是「内容资产不写成 JS、不散落到别处」；
本提案不推翻它，而是把「资产」拆成**出厂种子（随包）**与**用户根（随 DSH_HOME）**两层。0090 明确把「跨项目批量更新 / 技能市场 / 远程源 / 回滚」列为非目标
（[0090:48-51](0090-project-skill-copies.md#L48-L51)），本提案只做**读时合并**，不碰这些。

## 2. 目标与非目标

- 目标：
  1. 新增**用户资源根** `<DSH_HOME>/vibe-studio/`，形状与包内 `src/assets/` 对称：`templates/<id>/`、`skills/<id>/`、`skills/catalog.json`。
  2. **读时合并**：同一 id 用户根覆盖种子；用户根独有的条目追加；种子永远保留作兜底。用户根为空 = 今天的行为**逐字节一致**。
  3. 支持可选配置键 `assetsRoot`（绝对路径；空 = 用默认用户根），让将来「团队仓 / 独立仓」只是改配置，不改代码。
  4. 合并口径只有一份实现（`projects/model/content.js`），模板与技能两个读面共用；不新增并行事实源。
  5. 用户改坏的模板 / 技能**只降级为不可用或跳过**，不让 `GET /projects` 500，也不让 boot 失败（INV-3）。
- 非目标：
  - 不做资源根的写入动作：P1 用户自己用编辑器改文件夹；「复制种子到用户根 / 同步基线 / 冲突提示」进 R-105（技能管理页）。
  - 不做技能管理页、技能库浏览、沉淀流水（另立 R-105）。
  - 不搬与插件行为绑定的资产：pre-commit hook 模板仍从包内读（[git.js:30](../../src/host/capabilities/projects/model/git.js#L30)），它属于实现、不属于用户内容。
  - 不做远程 / 版本回滚 / 团队仓拉取（`assetsRoot` 只支持本地绝对路径）。
  - 不改项目副本的任何语义：副本仍是发放事实，资源根只是它的**上游**，更新仍是显式动作（D78）。
  - 不加任何新路由、不改 `GET /projects` 与 `GET /projects/item` 的形状（D16 口径：读面增量不新增路由）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | **是** | 内容变成两层，但**规则仍在包内**：校验 / 渲染 / 合并只有一份实现；文档写明「同一 id 只有一条生效路径」。面板不新增校验逻辑，只消费合并结果 |
| INV-2 双半身单向契约 | 否 | 只在 host Model 层做只读合并；client 零改动、零新请求 |
| INV-3 永不 crash boot | **是** | 用户根不存在 / 不可读 / 坏 JSON / 坏模板 → 跳过或降级为默认元数据；接口仍 200，boot 不受影响 |
| INV-4 零外部运行时依赖 | 否 | 只用 `node:fs` / `node:path` / `node:os` |
| INV-5 副作用只在用户点击后 | 否（P1） | P1 全程只读，不创建、不写、不删用户根；目录由用户自己建 |
| INV-6 长任务不阻塞 | 否 | 只有目录读取，与今天的读盘量同量级 |
| INV-7 面板与工具共用 operation 层 | 否 | 合并结果喂给既有 operation，不新增入口 |
| INV-8 文档与代码同变更 | **是** | 同变更需更新：`AGENTS.md` 目录表、`docs/plugin-config.md`、`README.md`（用法）、`docs/decisions.md`（追加 D91 修订 D12）、`docs/structure.md`（资产根的单一来源描述） |
| INV-9 先提案后代码 | 是 | 本提案即为其产物 |
| 红线 R-A ~ R-J | 无 | 不复制校验规则、不新增依赖、不静默写用户目录 |

## 4. 实现路径调研（≥ 2 条，先问用户选哪条）

两个独立轴：**根放哪**（位置）与 **合并还是复制**（语义）。组合出三条路径：

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）** | 用户根 = `<DSH_HOME>/vibe-studio/`（由 [store.js:11-14](../../src/host/kernel/store.js#L11-L14) 的 `storageRootOf()` 派生）；读时合并种子 + 用户根。`kernel/paths.js` 加 `contentRootOf()`，`projects/model/content.js` 做 union | kernel 2 文件 + projects model 3 文件 + 探针 + 文档 | 中：多一层读逻辑；但升级零动作、无同步、无副本，且探针已把 `DSH_HOME` 指向临时目录（[probe-host.mjs:282-285](../../scripts/probe-host.mjs#L282-L285)），天然隔离 | **推荐** |
| B | 位置改用 `<DSH_HOME>/storages/dsh-vibe-studio/assets/`，语义同 A | 同 A，少一处路径推导 | 低实现成本，但 `storages` 的既有语义是「可重建的机器数据」，用户手写内容放在这里，清理缓存时会连坐；语义债留给以后 | 备选 |
| C | 首次运行把种子**复制**进用户根，之后用户根即唯一真相（不读时合并） | kernel 1 文件 + 复制逻辑 + 同步动作 | 升一次插件就要一次「同步基线」，否则用户永远拿不到新技能与修复；且正文存在两份，摘要 / 漂移判定又要加一套 | 不推荐 |

> 选 A 就**停下等你确认**；选 B 只改一处路径；选 C 需要重写 §5 与 §8。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/host/kernel/paths.js` | 新增 `contentRootOf()`（默认 `<DSH_HOME>/vibe-studio/`，可由 `assetsRoot` 覆盖）；`assetsRootOf()` 注释改为「包内种子根」，行为不变（`git.js` 继续用它） |
| `src/host/kernel/config.js` | 新增可选键 `assetsRoot`（`z.string()`，volatile）+ `normalizeConfig` getter：空 → null；非空走 [paths.js:25-34](../../src/host/kernel/paths.js#L25-L34) 的绝对路径校验，非法只降级为 null 并 warn |
| `src/host/capabilities/projects/model/content.js`（新） | 合并视图：`templatesOf()` / `skillsOf()` / `catalogOf()`；同 id 用户根赢（整条覆盖，不做字段级合并）；坏条目跳过；目录名走 kebab-case 校验（复用 [skills.js:36](../../src/host/capabilities/projects/model/skills.js#L36) 的 `SKILL_ID_PATTERN`） |
| `src/host/capabilities/projects/model/template.js` | `listTemplateIds` / 模板根改为经 `content.js` 取合并后的模板目录；渲染与路径安全检查一字不动 |
| `src/host/capabilities/projects/model/skills.js` | `loadSkillCatalog` 改为对合并后的技能目录做一次 union（用户根的 `catalog.json` 与目录同级）；`expandSkillFiles` 从合并后的目录取文件（复制语义不变） |
| `scripts/probe-host.mjs` | 新增 §8 的断言（含「探针结束不碰真实 `~/.dsh/vibe-studio`」） |
| `docs/decisions.md` | 批准后追加 D91：内容资产 = 包内种子 + 用户资源根，读时合并、同 id 用户赢，D12 的「自包含」按此修订 |
| `AGENTS.md` · `docs/plugin-config.md` · `docs/structure.md` · `README.md` | 同步资源根路径、`assetsRoot` 键、资产根的单一来源描述 |

## 6. 行为变化

| 场景 | 今天 | P1 之后 |
|---|---|---|
| 用户根不存在 | — | 与今天**逐字节一致**（模板清单 / 技能清单 / 副本内容都不变） |
| 用户根有同名技能 / 模板 | — | 该 id 的正文与元数据全部取用户根；项目副本从合并后的目录复制 |
| 用户根有独有条目 | — | 出现在创建 / 纳管的候选里；技能若未登记 `catalog.json`，沿用现有兜底「按目录发现、不限定模板」（[skills.js:196-199](../../src/host/capabilities/projects/model/skills.js#L196-L199)） |
| 插件升级 | 新技能随包出现 | 未被用户覆盖的 id 立即拿到新版（读时合并）；被覆盖的 id 保持不变，删掉用户根那份即恢复种子 |
| 已纳管项目 | — | **不受影响**：副本仍是事实，资源根不自动扩散；只有新建 / 纳管 / 手动安装才会取到用户根内容 |

工具可见面：`GET /projects` 的 `skills`、模板下拉、`GET /projects/item` 的形状均不变，只是内容可能多出用户根条目。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 用户根同名覆盖后拿不到基线更新，且无提示 | 用户以为「更新了却没用」 | 文档写明「删掉用户根那份即恢复种子」；提示与「更新到基线」动作进 R-105 |
| 用户根里坏模板 / 坏技能 | 候选里出现坏项 | 读面跳过或降级为默认元数据（`defaultTemplateMeta`），探针覆盖；不 500 |
| 未登记 `catalog.json` 的技能对所有模板可见 | 意外出现在别的模板候选里 | 沿用现有兜底（不新增规则）；文档写明；R-105 给显式开关 |
| 探针污染真实用户目录 | 开发者本机被写入 | 内容根由 `DSH_HOME` 派生，探针已隔离（[probe-host.mjs:282-285](../../scripts/probe-host.mjs#L282-L285)）；补一条断言锁住 |
| D12 / AGENTS 描述与代码打架 | 文档腐化 | 同变更追加 D91 并改三处描述 |

回滚 = 删除 `content.js` 的接入点、把两个根函数改回 `assetsRootOf()`；用户根目录不删也不影响（读不到就退回种子）。

## 8. 验证

自动化（`pnpm check` 全绿）之外，host 探针新增断言：

1. 用户根不存在 → `GET /projects` 的 `skills` 与今天**逐项一致**（id / name / description / version / templates / 顺序）。
2. 用户根覆盖同名技能 → 该条目的 name / description / version 取用户根。
3. 用户根新增技能且登记了 `catalog.json` → 只出现在声明的模板下。
4. 用户根新增技能但没登记 catalog → 沿兜底对所有已登记模板可见。
5. 用户根新增模板 → 出现在模板下拉，且能按它创建项目（渲染正常）。
6. 用户根里 `catalog.json` 坏 / 模板缺 `template.json` → 不 500，按默认元数据降级。
7. `catalog.json` 里 id 写成 `../evil` → 被拒并跳过（路径穿越）。
8. 用户根不可读 → 退回只读种子，接口仍 200。
9. `assetsRoot` 写成相对路径 → 忽略并 warn，用默认根。
10. 探针跑完，真实 `~/.dsh/vibe-studio` 不存在。

手动验收：在 `<DSH_HOME>/vibe-studio/skills/` 手工放一个技能目录 → 重启该 profile 的 GUI（装配未变，仅读面）→ 工作台新建项目，确认该技能出现在候选并可安装；再改 `SKILL.md` 的 description，确认「安装」后副本内容是新的。

**验收标准**：上述 1–10 全绿；用户根为空时 `GET /projects` 的响应与打补丁前**逐字节一致**。

## 9. 需要你拍板

- [ ] 选哪条路径（默认推荐 A：`<DSH_HOME>/vibe-studio/`）
- [ ] 用户根目录名是否用 `vibe-studio`（与插件名一致）
- [ ] 用户根里未登记 catalog 的技能，是否默认对所有已登记模板可见（默认：可见，沿用现有兜底）
- [ ] `assetsRoot` 是否在 P1 就进配置 schema（默认：进；配置卡片不加一行，R-105 一起做）

## 10. 实施记录

**2026-11-29 用户「A」选路径 A，同日实施为 v0.97.0。**

- 实际改动：`kernel/paths.js`（`defaultContentRootOf` / `contentRootOf`）、`kernel/config.js`（`assetsRoot` 键 + getter）、新增 `projects/model/content.js`（根列表归一化 / 跨根列 id / 解析生效目录）、`template.js` 与 `skills.js`（读时 union，签名兼容 `string | string[]`）、`controller/operations.js`（按次现读用户根，合成根列表）、`model/plan.js`（根列表默认值）、`index.js`（注入 `contentRootOf` 闭包 + 坏值 warn 去重）。
- 与提案的偏差：§4/§9 原写「同 id 用户根整条覆盖」；实施改为**正文 / 元数据整条覆盖、模板归属 `templates[]` 继承种子声明**——否则用户只改一版正文就得重抄 `catalog.json`，反而制造第二份事实。任何 catalog 都没有声明的目录按「不限定模板」列出（与 catalog 全缺时的既有兜底一致）。另：`assetsRoot` 每次读现取（保存即生效），不是 apply 时快照。
- 验证：`pnpm check` 全绿；host 探针 240 → 251 项（新增 3.8 节 11 条，覆盖用户根为空逐项一致 / 覆盖 / 新增 / 坏条目 / 路径穿越 / 降级 / `assetsRoot` 生效与非法）。
- 遗留：`assetsRoot` 的配置卡片输入框、复制种子到用户根、同步基线、冲突提示、技能管理页 → R-105；用户根里未被覆盖技能的基线更新提示同样归 R-105。
