# 开发循环技能体系（设计定稿）

> 本文是**讨论结论与设计**，不是技能本身，也不是规则的新出处：
> 硬约束见 [mainline.md](mainline.md) §2 / §5，布局与分层见 [structure.md](structure.md) §3，
> 验收命令见 [AGENTS.md](../AGENTS.md) §3。本文只回答「开发循环由哪几个技能覆盖、边界在哪、
> 台账长什么样、还差哪道闸门」。
>
> - 状态：**A 阶段已落地**（3 个技能 + 本文）· **B 阶段已落地**（项目内台账 + 工作台渲染，`R-29` / v0.23.0 起，见 §9）
> - 落地日期：2026-11-05 · 决策登记：[mainline.md](mainline.md) **D31**
> - 变的范围：纯文档 / 工作约定，**零运行行为变更**（不动 `src/`、`lib/`、装配面、闸门）
> - **2026-11-12 起**：四件套已**通用化**为内容资产（[`src/assets/skills/`](../src/assets/skills/catalog.json) + catalog），
>   随项目模板分发；2026-11-14（v0.49.0）起由插件按会话 cwd 直发（D48）；**2026-11-23（v0.82.0 / D78）又改回复制进项目**
>   `.agents/skills/`，由工作台「设置 → 技能」安装 / 更新 / 删除（版本与定制规则见 [`src/assets/skills/README.md`](../src/assets/skills/README.md)）。
>   **2026-11-16（v0.77.0 / D74）起**：`plan` / `ship` / `docs` 扩到 `xcode-app`（模板带 `docs/` 骨架），新增
>   `xcode-dev-loop`；`modules` 仍只挂 `dsh-plugin`。项目特指约定（INV / 决策编号 / 探针 / 闸门路径）留在各项目文档，
>   技能只给通用步骤；下文的设计取舍仍成立。

## 1. 为什么需要这套东西（现状证据）

| # | 观察 | 证据 |
|---|---|---|
| 1 | **"提交前更新文档"已经有闸门了**，缺的是语义层：`check-docs.mjs` 的配对规则是 `mode: 'any'`，改 `src/**` 只要求碰 `README.md` 或 `docs/**` 任一文件 | [check-docs.mjs:36-41](../scripts/check-docs.mjs)、[:208-219](../scripts/check-docs.mjs) |
| 2 | **文档纪律只保证"更新"，没约束"退役"**：文档总量 268 KB；AGENTS 第 4 行单行 2 495 字符、mainline 第 8 行单行 1 506 字符；mainline 头部 30 行版本流水、structure 头部 58 行版本基线、roadmap 尾部 14 条 `> 2026-11-05 …` 追加；**同一条版本事实要在 4 个文件各写一遍** | [mainline.md:8](mainline.md)、[structure.md:6-63](structure.md)、[roadmap.md:169-243](roadmap.md) |
| 3 | **"复用优先"完全没有机制**：没有模块台账，判断靠现场 grep；`src/` 下 81 个 JS 文件 | `find src -name '*.js' \| wc -l` = 81 |
| 4 | **技能的收益来自按需加载**：`AGENTS.md` 21.7 KB 常驻，实际在扮演 5 个技能的职责。只加技能不瘦身，总上下文只增不减 | [AGENTS.md](../AGENTS.md) 21 733 B；`.agents/skills/` 原本只有 1 个目录 |

结论：**要补的不是第 1 条（已有），而是"事实归属 + 退役"、"复用判断"、"末段（断言→提交→交付）"三块。**

## 2. 循环与技能分工

```
  讨论 / 提案        复用判断          落位实现         断言 + 闸门        提交        文档收尾 / 退役      交付
 ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────┐    ┌────────────┐    ┌────────┐
 │  plan    │ →  │ modules  │ →  │ modules  │ →  │  ship    │ →  │ ship │ →  │    docs    │ →  │  ship  │
 │ (已有)    │    │ 第 1 步   │    │ 第 2 步   │    │ 第 1-2 步 │    │ 第 3 步│    │            │    │ 第 4 步 │
 └──────────┘    └──────────┘    └──────────┘    └──────────┘    └──────┘    └────────────┘    └────────┘
      │                │                │                │            │              │               │
   approved 提案    复用 / 升级 / 新建   层 + SOURCES    断言 + pnpm check  一个操作一提交   事实归属 + 删旧说法   重启? / 实机步骤 / 回滚
```

| 技能 | 唯一触发时刻 | 输入 | 产出 | 出口（可判定） | 兜底 |
|---|---|---|---|---|---|
| [`vibe-studio-plan`](../src/assets/skills/vibe-studio-plan/SKILL.md) | 计划模式姿态：进入 / 退出、能不能写代码、讨论姿态、每轮四段收尾、读法路由；**主文件 ≤ 60 行**（2026-11-17 收紧，D49 / D77），落位细则在 `references/placement.md`（D38） | 需求、现状 | 判断：何时成文、何时停 | 用户明确退出或转 `proposal` | 人 |
| [`vibe-studio-proposal`](../src/assets/skills/vibe-studio-proposal/SKILL.md) | 已对齐、要成文时（或需求需要逐段对齐）：规模判定 → 2.1–2.4 → 提案 draft → approved（D77；`references/alignment.md` / `change-brief.md` 随它分发） | 需求、现状文档 | 提案（≥ 2 路径）+ roadmap 登记 | 提案 `approved` 且用户已选路 | 人 |
| [`vibe-studio-modules`](../src/assets/skills/vibe-studio-modules/SKILL.md) | 要落地一个功能，动笔前 | 台账（或目录枚举） | 复用 / 升级 / 新建的判定 + 台账更新 | 交付说明写明判定与影响面 | 人审交付说明 |
| [`vibe-studio-ship`](../src/assets/skills/vibe-studio-ship/SKILL.md) | 实现完成、准备提交 | diff、新行为 | 断言 + 全绿闸门 + 提交 + 交付说明 | `pnpm check` 全绿 + 断言计数更新 | 机器闸门 |
| [`vibe-studio-docs`](../src/assets/skills/vibe-studio-docs/SKILL.md) | 提交前（`ship` 第 4 步内部） | 本次变更 | 事实归类 + 落位 + 退役旧说法 | 归属表逐条对齐 + 交付说明列点 | 机器闸门 + 人审 |
| [`xcode-dev-loop`](../src/assets/skills/xcode-dev-loop/SKILL.md) | Xcode 工程里要 build / test / 模拟器 / 截图 / AX 快照 | scheme / destination / 项目约定 | 构建 / 测试结果、截图、可标注热点页 | 退出码 + `.xcresult` 摘要 + 失败停机表 | 项目闸门 + 结果包 |

**模板发放**：`plan` / `proposal` / `ship` / `docs` 挂 `dsh-plugin` 与 `xcode-app`；`modules` 只挂 `dsh-plugin`；`xcode-dev-loop` 只挂 `xcode-app`。

**边界互斥原则**：一个技能只在**一个确定时刻**必须加载；两个技能同时适用 = 边界没切好。
**唯一的主从组合**：`plan`（主，讨论 / 决策）→ `proposal`（从，成文）——成文时由 `plan` 的路由表显式加载 `proposal`；其余技能两两互斥。

## 3. 技能设计原则

- **P1 只写步骤与判断点，不复述规则。** 技能里抄一遍 INV / 目录树 = 第二份实现源，与 INV-1、红线 R-K 同构，必然漂移。规则只链接。
- **P2 渐进披露。** `SKILL.md` **正文** ≤ 100 行（frontmatter 触发语 / 版本不算），细则进 `references/`。
  （`vibe-studio-plan` 原有 126 行属历史例外，v0.50.0 / R-65 起已收敛到 100 行；2026-11-17 起主文件再收敛到 ≤ 60 行，只留姿态 / 门禁 / 读法，细则全部进 `references/`；新增技能一律守 100 行。）
  **技能本身也要按"模块台账"的标准设计**：`SKILL.md` 就是索引条目，`references/` 就是按需加载的详情。
- **P3 数量 ≤ 5，主题互斥；同一时刻最多「主 + 从」两个。** catalog 里的 `description` 是常驻上下文：5 × ~80 token 仍可接受；超过 5 就说明边界没切好。`plan ↔ proposal` 是唯一允许的主从组合，其余技能不得在同一时刻同时适用。
- **P4 每条规则标注兜底方式。** 要么"机器闸门覆盖"，要么明确写"仅自查、靠交付说明"——否则分不清哪些是纸老虎。
- **P5 出口必须可判定。** 没有明确完成条件的技能等于建议书。

## 4. `vibe-studio-docs`：事实归属与退役

触发：一次变更的实现已经完成、准备提交。

### 4.1 事实归属表（每个事实只有一个归属地）

| 事实 | 唯一归属 | 禁止出现在 |
|---|---|---|
| 当前版本号 | `README.md` 顶部横幅（`mainline` / `roadmap` 头部只留一行版本基线） | structure / AGENTS 头部 |
| 当前阶段 / 焦点一句话 | [roadmap.md](roadmap.md) §1 | README / mainline 正文 |
| 版本历史流水 | `README.md`「版本历史」（**最近十条**）+ [changelog.md](changelog.md)（版本索引）+ `docs/changelog/vX.Y.Z-*.md`（每条一文件，只追加） | 其余任何文件 |
| 硬约束 INV / 红线 R | [mainline.md](mainline.md) §2 / §5 | 技能、提案正文（只引用不复制） |
| 已拍板决策 D | [decisions.md](decisions.md)（一条一行，只追加、不改旧行） | mainline（§4 只留指针）/ 技能正文 |
| 目录 / 分层 / 产物边界 | [structure.md](structure.md) | AGENTS.md 地图只留「去哪看」 |
| 提案状态 | 提案 frontmatter + [changes/README.md](changes/README.md) | roadmap |
| 索引 / 版本记录 / 台账 index | **生成视图**（`scripts/integrate.mjs` / `build-modules.mjs --emit-index`），不是手写归属地 | 分支任务手改这些文件（并行会撞车） |
| 需求状态（活跃 / 已交付） | [roadmap.md](roadmap.md) §2 §3 / [roadmap-archive.md](roadmap-archive.md) | README |
| 断言计数 / 台账条数 | `scripts/probe-*.mjs` / `build-modules.mjs --check` 的**实际输出**为唯一事实；文档只在版本历史处引用 | 描述「现在的系统」的结构性文档（AGENTS / structure / mainline / README 结构树 / 索引行） |

### 4.2 退役规则（比"新增"更重要）

同一次变更里，**删掉被取代的旧说法**，而不是在后面追加一句：

1. 头部版本流水 ≤ 5 行；超出时把旧行搬进 [changelog.md](changelog.md)（`README.md` 只留最近十条）。
2. 一个事实换了归属地 → 旧位置删干净，不留「（已迁移）」占位。
3. 同一句话不在两处出现；需要引用时用相对链接。
4. **历史 ≠ 重复**：带版本号 / 日期的记录（README 版本历史、roadmap 已完成行、提案正文与索引）是**当时的快照**，
   不参与退役——改写历史比留下旧数字更有害。要退役的只是「描述现在」的说法。

### 4.3 两级兜底

- **机器闸门挡漏**（`check-docs.mjs`）：源码↔文档配对、索引覆盖、链接不悬空、版本一致。
- **交付说明挡错**（人审）：逐条列出「本次改了哪些事实 → 落到哪个文件的哪一节」。闸门只能证明"碰了"，证明不了"写对了"。

## 5. `vibe-studio-modules`：功能台账与复用优先

### 5.1 它解决三个问题

1. 有没有现成的？（台账检索）
2. 现成的差一点，能不能升级？（`exports` / `guard` / 影响面）
3. 只能新建的话，归到哪个能力、叫什么、谁依赖它？

### 5.2 粒度：功能单元，不是文件

| 候选粒度 | 条数 | 判断 |
|---|---|---|
| 文件级 | 逐文件一条 | 太细：索引 ~3 k token，每次改文件都要动条目 |
| 能力级 | 2（projects / tasks） | 太粗：无法回答"这个该不该复用" |
| **功能单元**（推荐） | 实测 **32 条** | 索引 ≈ 1 k token，正好"每次实现读得起" |

功能单元 = **有明确导出、可被别的模块依赖的最小单位**（含 `guard` 降级边界）。视图组可合并（如「任务看板视图组」），
不按单文件拆。**条数与文件数一律以 `node scripts/build-modules.mjs --check` 输出为准**
（不在文档里复述，见 §4.2 退役规则 4）。

**切分判据（2026-11-05 审计修正）**：第一版按**层**切（`client-model` / `client-state` / `client-views`），
结果 Model 那一条吃了 10 个文件、5 个互不相干的关注点，`whenToUse` 只能写成一串「或」，
检索命中率立刻掉——而且层不是"可被别的模块依赖的最小单位"。改按**关注点 / 流程**切：

| 情况 | 做法 |
|---|---|
| 几个文件**共享同一组约束**（创建向导与纳管向导同受 INV-5 / INV-6 约束） | **合并成一条**——拆开会把约束抄两遍 |
| 各自受**不同约束**、不会同步改动（看板清单 / 详情工作台 / 配置卡片） | **拆成多条** |
| 纯呈现（样式块 / 面板 / 卡片） | 一个能力**一条视图组**，不按文件拆；样式块在 `whenToUse` 里点名即可 |
| 页面 id / 路由常量 + 页面注册 | 单独一条 `*-client-pages`（`role: entry`），别塞进 Model 或视图组 |

### 5.3 数据形状 `schema: 1`

台账是**数据**（供插件渲染 / 供 AI 检索），人读的详解另放 markdown。形状对齐仓库既有的内容资产惯例
（[`catalog.json`](../src/assets/skills/catalog.json) 的 `schema: 1`）。

```json
{
  "schema": 1,
  "units": [
    {
      "id": "session-bridge",
      "side": "host",
      "capability": "kernel",
      "kind": "kernel",
      "role": "service",
      "whenToUse": "需要在 host 侧建 DSH 会话、投递 prompt 或订阅会话事件时（交接 / 派单）",
      "entry": "src/host/kernel/session.js",
      "exports": ["createSession", "promptSession", "listSessions", "subscribeSession"],
      "files": ["src/host/kernel/session.js"],
      "dependsOn": ["config", "errors"],
      "guard": "缺 sessionController 时返回 null，调用方须降级而不是抛错",
      "constraints": ["INV-3", "D23"],
      "updatedIn": "0.17.0",
      "keywords": ["会话", "session", "交接", "派单", "prompt"]
    }
  ]
}
```

| 字段 | 必填 | 说明 |
|---|---|---|
| `id` | 是 | kebab-case，稳定不变（改名 = 破坏引用） |
| `side` | 是 | `host` / `client` / `shared` |
| `capability` | 是 | `kernel` / `projects` / `tasks` / 未来能力 id |
| `kind` | 是 | `kernel` / `controller` / `model` / `viewmodel` / `view` / `content-asset`（**在哪一层**） |
| `role` | 是 | `entry`（入口 / 注册表）/ `service`（可调用能力）/ `adapter`（宿主适配）/ `pure`（纯函数）/ `ui`（只呈现）。**排序用**：先 entry / service，`ui` 最后看 |
| `whenToUse` | 是 | **什么时候该用它**（不是"它是什么"）；这是检索主键 |
| `entry` | 是 | 入口文件（相对仓库根） |
| `exports` | 否 | 可复用导出名；升级时必须先看这里 |
| `files` | 派生 | 归属文件；**脚本生成，禁止手写**（见 §5.5） |
| `dependsOn` | 否 | 其他 `id`；用于判断升级的影响面 |
| `guard` | 否 | 降级边界（缺服务 / 坏数据 / 非法入参时的行为） |
| `constraints` | 否 | 用这条目**必须满足的硬约束编号**（`INV-x` / `D-nn`）——**grep 给不了，这是台账最值钱的一栏** |
| `updatedIn` | 否 | 最近一次变更的版本 |
| `keywords` | 是 | ≥ 2 个中文别名；**辅助检索键**（实测中文 grep 召回已够，瓶颈在排序，见 §10） |

### 5.4 三层加载与检索

```
第 1 层  能力级一行（projects / tasks / kernel）        ~50 token
第 2 层  单元条目（whenToUse + exports + guard）        ~30 token/条
第 3 层  详解 md（docs/modules/<id>.md，按需）           任意长
```

检索顺序：`whenToUse` → `role`（排序：先入口 / 能力，UI 最后）→ `dependsOn`（影响面）→ `guard` / `constraints`（红线）。
**索引里的一句话必须写成"什么时候用"**：`"需要给面板加可折叠区块时用"` 比 `"折叠组件"` 命中率高得多。

**实测修正（见 §10）**：中文 `grep` 的召回已达 95–100%（本仓库注释是中文），瓶颈**不在召回、在精确率（33–47%）与排序**——
"会话"会同时命中「会话桥」和「按钮文案里提到会话」。所以 `role` / `constraints` 比 `keywords` 值钱。

### 5.5 承重设计（否则台账必腐）

手写台账会走 `catalog.json` 的老路：清单在，真假没人管。本仓库已有正确答案——
[`build-client.mjs`](../scripts/build-client.mjs) 的 `SOURCES` **漏登记即构建失败**（[structure.md:146](structure.md)）。
台账照抄这个思路：

| 机制 | 做法 | 效果 |
|---|---|---|
| **归属派生** | `files[]` 由目录树生成，不手写 | membership 永不漂移 |
| **双向一致** | 新条目必须有文件；有文件必须归到某个条目 | 漏登记 = 失败，不是"没人发现" |
| **`--check` 进闸门** | 与 `build-client.mjs --check` 同一形态 | 与产物一致性同级别对待 |

**因此台账本体不随本文手写落地**：它必须和派生脚本一起出生，否则今天写、明天腐。见 §8。

### 5.6 复用判断三步 + 三条硬否决线

1. **查台账**（台账未建立时退化为目录枚举 + `grep`，并在交付说明里记一笔"待补条目"）。
2. **复用**：`whenToUse` 覆盖本次需求、`guard` 的降级路径可接受 → 直接用，零新增。
3. **升级**：只差参数 / 只差一个导出 → 加**可选**参数或**新增**导出；不改变既有调用点行为。
4. **新建**：以上都不成立 → 新模块 + 新台账条目 + 登记到所属能力的 `files`。

**三条硬否决线**（照抄会反噬）：

| 反模式 | 否决线 |
|---|---|
| 上帝模块：为复用把不相干职责塞进同一模块 | **职责变了就新建**，不能靠加参数掩盖 |
| 靠 flag 改默认行为 | 只能加**可选**参数 / 新增导出；**改默认值 = 行为变更，走提案** |
| "升级"蔓延成重构 | **一个改动最多升级 1 个已有模块** |

### 5.7 "言明"分级（不能每次都要等用户确认，否则 agent 会卡死）

| 判定 | 交付说明 | 是否等确认 |
|---|---|---|
| **reuse**（零新增） | 一行「复用了 `<id>`」 | 否 |
| **extend**（改已有模块） | 「升级了 `<id>`」+ 受影响调用点清单 | 否；但**动了对外契约（路由 / schema / 默认值）→ 必须提案**（INV-9） |
| **new**（新模块） | 「新增 `<id>`」+ 台账条目 | 否；**若形成新的能力面 → 立项提案** |

### 5.8 与提案的关系

| | 回答什么 | 时机 |
|---|---|---|
| 台账 | **有什么、怎么用、能不能改** | 每次实现前查、实现后更新 |
| 提案 | **为什么这样变、还有别的走法吗** | 动运行行为之前（INV-9） |

台账不替代提案；台账更新是"同变更"动作（像文档），提案是"事前"动作。

## 6. `vibe-studio-ship`：断言 → 闸门 → 提交 → 交付

这是当前**唯一完全没有文字化**的一段：仓库里每个功能都以「探针 +N 项」收尾，
但没有任何文档写"新行为该怎么变成一条断言"。这是隐性手艺，也是最大的返工来源。

| 步骤 | 要求 |
|---|---|
| **断言** | 新行为 → 落在对应探针的哪一节；host 数据面 / 引擎 / 降级进 `probe-host.mjs`，注册契约 / 渲染 / 交互进 `probe-client.mjs`；**断言数变化要如实写进交付说明** |
| **闸门** | `pnpm check` 全绿（拼装 + 语法 + 双探针 + 文档闸门）；分支任务跑 `pnpm check:branch`（索引 / 台账 index 交给合并点），合并后跑 `pnpm integrate` 再跑 `pnpm check`（v0.69.0 起工作树任务合并成功后插件会自动跑一次 `integrate`；v0.71.0 起集成通过闸门后连集成产物一起提交，插件页可关）；`--allow` 只豁免配对，索引 / 链接 / 版本结构性错误不接受豁免 |
| **提交** | 一个操作一个提交；Conventional Commits + 中文 subject（`docs:` 提案 → `feat:` 实施 → `test:` 补断言是既有节奏）；产物 `lib/client.js` 随源码提交 |
| **交付** | 改了什么 / **是否需要用户重启该 profile 的 GUI**（红线 R-J）/ 实机验收步骤（可执行清单）/ 回滚方式 / 红线 R-A…R-K 自检结论 |

## 7. 反模式（做了就退回）

| 编号 | 反模式 |
|---|---|
| A1 | **技能里复述规则**（抄 INV / 目录树 / 校验清单）→ 第二份实现源，必然漂移 |
| A2 | **手写台账且没有闸门** → 三个月后没人知道哪条是假的 |
| A3 | **为复用而复用**：把不相干职责塞进已有模块 |
| A4 | **靠 flag 改默认行为**，让老调用点静默变语义 |
| A5 | **一个改动升级多个模块**，影响面失控 |
| A6 | **继续 append-only**：只往后追加版本流水，从不删旧说法 |
| A7 | **把台账当提案**（用台账条目替代"为什么变"的论证） |

## 8. 闸门升级清单（逐步落地）

以下改动会**改变 `pnpm check` 的语义**，属于验收方式变更（AGENTS §2.3），按 INV-9 先提案：
[0025](changes/0025-module-ledger-and-doc-gates.md)（v0.20.0，级 1）与
[0026](changes/0026-doc-gate-level-2.md)（v0.21.0，级 2 + 迁移）。

| 级 | 项 | 状态 |
|---|---|---|
| 1 | 功能台账 `docs/modules/index.json` + `build-modules.mjs --check`（文件全覆盖） | ✅ v0.20.0 |
| 1 | 头部版本流水棘轮（四份顶层文档 ≤ 5 行，只许持平或下降） | ✅ v0.21.0（迁移完成，净 -205 行） |
| 1 | 台账不变量：`entry` 在 `owns` 内 / `constraints` 可解析 / `full` 完备性 | ✅ v0.21.0 |
| 2 | 提案状态一致（frontmatter ↔ `changes/README.md` 索引行） | ✅ v0.21.0 |
| 2 | **能力精确配对**（改 `capabilities/<id>/**` → 台账该能力条目必须变，至少 bump `updatedIn`） | ✅ v0.21.0 |
| 2 | **易变计数禁令**（断言条数 / 台账条数只属于脚本输出） | ✅ v0.21.0 |
| 3 | `--allow` 留痕（`--allow=<理由>` + 提交回溯审计） | ✅ v0.22.0 |
| 3 | **台账检索自测**（`retrieval.json` 用例 + hit@1 基线棘轮，`eval-modules.mjs`） | ✅ v0.22.0 |
| 3 | 详解 md 覆盖棘轮（`detail` 存在性 + 条数只许上升） | ✅ v0.22.0 |
| 4 | **文档体量棘轮**（活文档字节预算，只许持平或下降；超了把历史内容移入存档 / 版本历史 / 提案正文） | ✅ v0.40.0（[提案 0051](changes/0051-doc-structure.md)） |
| 4 | ~~技能副本逐字节一致~~（`src/assets/skills/<id>/**` ⇄ `.agents/skills/<id>/**`） | v0.49.0 退役（D48）；v0.82.0 副本回归但**不再要求逐字节一致**（版本 + 内容摘要由技能区块判定，D78） |
| 4 | 易变计数禁令扩容（原盲区：`docs/roadmap.md` / `docs/roadmap-archive.md` / `docs/changes/README.md`） | ✅ v0.40.0 |
| 5 | **版本历史 / 决策表外移成只追加档案**（`docs/changelog.md` / `docs/decisions.md`）；体量预算只锁活文档 | ✅ v0.41.0（[提案 0052](changes/0052-archive-split.md)） |
| 5 | `constraints` 的 `Dn` 改从 `decisions.md` 解析（`INV-n` 仍在 mainline），缺该文件时向后兼容 | ✅ v0.41.0 |
| 4 | **技能主文件守 P2 + 职责边界**（`project-ui/SKILL.md` ≤ 100 行、只指路工具契约 `format.md`；设计与评审 / 视觉基线 / 坑库在 `hci-design`；host 探针断言，无运行代码改动） | ✅ v0.51.0（[提案 0062](changes/0062-project-ui-design-baseline.md)）；2026-11-16 职责拆分（D72） |
| 4 | **坑库 schema + 评审指路**（`hci-design/references/pitfalls.md` 每条必须带齐 `症状/触发/根因/修法/自检/出处/状态`，`review.md` / `pitfalls.md` 被主文件指路；host 探针断言） | ✅ v0.52.0（[提案 0063](changes/0063-ui-review-and-pitfalls.md)）；2026-11-16 迁入 `hci-design`（D72） |

## 9. B 阶段（R-29，[提案 0028](../docs/changes/0028-project-module-graph.md) **done** / v0.23.0–0.23.1）：项目内台账 + 工作台渲染

方向（设计见提案，本节只记方向）：把同一套 `schema: 1` 台账作为**内容资产**随项目走——
项目内 `.vibe-studio/modules.json`，由技能 `project-modules` 维护，**插件只读**，工作台新增一个页面渲染功能图。

已可复用的取舍：与 [mainline.md](mainline.md) D30 的「AI 维护、插件只读」同一模式（状态库 `.vibe-studio/status.json`）；
读面增量返回、**不新增路由**的口径沿用 D16 / D20 / D24。需求池登记见 [roadmap.md](roadmap.md) `R-29`。

## 10. 试验结论（只读回放，2026-11-05）

用**已经发生过的真实变更**当标准答案，按 §5.6 的检索流程（台账未建 → 目录枚举 + `grep`）在动笔前回放 2 次，另前瞻 1 次：

| 试验 | 任务 | 标准答案 | 检索代价 | 召回 | 精确率 | 发现 |
|---|---|---|---|---|---|---|
| 回溯 1 | 就绪任务自动派给 DSH 会话（R-26 / v0.17.0） | 19 个 src 文件 | 3 次 grep / 2.8 k 字符 / 64 条命中 | **18/19 = 95%** | 18/38 = 47% | 漏 `model/activity.js`——它只**行为**相关，文本里没有关键词 |
| 回溯 2 | 设置按钮打开只读差异页（R-28 修正 2 / v0.19.2） | 4 个 src 文件 | 2 次 grep | **4/4 = 100%** | 4/12 = 33% | 实际改的全是"管道"（页面注册 / 常量 / 通用组件 / 组合根）；grep 给不出这个顺序 |
| 前瞻 | 记住上次打开的项目与页面（roadmap 候选） | 无 | 2 次 grep / 12 条命中 | — | 约 58%（含 5 条 assets 文档噪音） | **真正的难点是约束判断**：client 能否自己记忆（INV-2 + D13 / D17 要求落 profile 数据目录）——grep 完全给不了 |

### 10.1 被推翻的假设

原假设「**中文意图 vs 英文模块名是主要检索断点**」**只对一半**：本仓库注释是中文，中文 `grep` 召回 95–100%。
断点在**排序与判定**，不在召回。→ `keywords` 降级为辅助；`role` / `constraints` 升为主要价值。

### 10.2 由结论修正的设计（已回写 §5.3 / §5.4）

| 结论 | 改动 |
|---|---|
| 召回够用、精确率低 | 新增 `role`（`entry` / `service` / `adapter` / `pure` / `ui`）用于**排序**，UI 最后看 |
| 只在"行为"上相关的文件会漏 | `files[]` 必须**派生**（membership），不能靠关键词 |
| 最贵的一步是约束判断 | 新增 `constraints: ["INV-2", "D17"]`——用这条目的红线；比 `guard` 更上层 |
| 成本量级 | 现状一次跨能力实现前 ≈ 3–4 次 grep + 打开 2–4 个文件（~1–3 k token）；台账预期 2 次读（索引一条 + 详情）≈ 0.3–0.5 k token。**收益 3–5×，不是数量级**——不要按"省一半上下文"来卖 |

### 10.3 仍然未验证

- **"agent 会不会真的先查台账"**：回放用的是我自己的判断，测不出触发率。要验只有一个办法——
  **跑一次真实实现任务**，看交付说明里有没有 `reuse` / `extend` / `new` 与判定留痕。
  这需要退出计划模式（真跑）或等第二步提案批准；本轮不做。
- **条目数 25–30**：回放显示"一次跨能力任务平均触及 4–19 个文件 / 2–5 个关注点"，支持"按关注点而非文件"的粒度，
  准确条数仍待派生脚本产出。

## 11. 验收指标（长期）

| 指标 | 怎么测 | 基线 |
|---|---|---|
| 判定质量（比命中率更关键） | 实现类变更有没有漏掉约束 / 影响面 | 无记录 |
| 确认成本 | 一次实现前打开的文件数 / grep 次数 | 2–4 个文件、3–4 次 grep（§10） |
| 文档头部是否停止增长 | mainline / structure / roadmap 头部行数 | 30 / 58 / 14 条追加式流水 |
| 台账是否跟得上代码 | `build-modules.mjs --check` | 第二步才有 |

## 12. 下一步

1. 本文 + 3 个技能已落地（A 阶段）；只读回放已完成（§10），假设 3 被推翻、schema 已按结论修正。
2. 第二步：按 §8 写提案（闸门 4 条 + 台账本体 + 派生脚本），schema 用 §5.3 的修正版。
3. 第三步：B 阶段按 `R-29` 立项提案（内容资产 + 工作台渲染）。

> 维护：本文只记设计与取舍，不记实现细节；规则变化先改 [mainline.md](mainline.md)，再回来改这里。
