---
status: done
created: 2026-11-05
approved: 2026-11-05
scope: scripts/build-modules.mjs（新增）, scripts/check-docs.mjs, docs/modules/**, package.json（scripts.check）, AGENTS.md, docs/structure.md, docs/README.md, docs/dev-loop-skills.md
requires: 无 R 编号（工程底座，不占需求号；见 §1「为什么还是开提案」）
issue: 让"复用优先"有可查的台账；让"文档更新"从"碰了某个 docs 文件"升级为"写对了、且没越写越长"
---

# 0025 功能台账与文档闸门收紧（开发循环第二步）

> 关联设计：[dev-loop-skills.md](../dev-loop-skills.md) §5 / §8 / §10（含只读回放试验）· 决策：mainline **D31**
> 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 前置（已落地）：3 个开发循环技能 + 设计定稿（提交 `174e27d` / `5236aa2`）

## 1. 背景与问题

开发循环三技能已落地，但它们依赖两样**还不存在**的东西：

1. **没有功能台账**。`vibe-studio-modules` 的"查台账"一步只能退化为目录枚举 + `grep`。
   只读回放实测（[dev-loop-skills.md](../dev-loop-skills.md) §10）：中文 `grep` 召回 **95–100%**，但精确率只有 **33–47%** ——
   瓶颈不在"找得到"，在"排不出顺序"和"判断不了红线"（前瞻试验里最贵的一步是 INV-2 / D13 / D17 的约束判断，`grep` 完全给不了）。
2. **闸门只挡漏、不挡错、不挡膨胀**。`check-docs.mjs` 的源码↔文档配对是 `mode: 'any'`：
   改 `src/**` 只要碰 `README.md` 或 `docs/**` 任一文件即通过；头部版本流水没有上限；
   断言计数在 4 处文档各写一遍（已知债务）。

**为什么还是开提案**：本改动不触碰插件运行行为（不改 host / client / 路由 / 存储），属工程底座；
但 `pnpm check` 是**所有人的验收方式**，语义变化风险外溢，值得留下选路记录与回滚方案。

## 2. 目标与非目标

- **目标**
  - 产出 `docs/modules/index.json`（`schema: 1`）+ 校验 / 展开脚本 `scripts/build-modules.mjs`，把"哪个文件属于哪个功能单元、什么时候用它、用它的红线"变成可查询数据。
  - 台账一致性进 `pnpm check`：**新增文件忘登记 = 红**（承重，非装饰）。
  - 文档闸门收紧：头部版本流水行数上限、能力目录精确配对、断言计数单一化。
- **非目标**
  - **不做**工作台渲染（那是 B 阶段 `R-29`，需另立提案）。
  - **不做**语义自动生成（不把 LLM 放进闸门；脚本只做结构与覆盖校验）。
  - **不改**插件运行行为、不新增依赖、不碰 `src/**`。
  - **不覆盖** `src/assets/skills/**`（内容资产另有 owner，台账只登记能力代码）。
  - **不做**"一文件一条目"（粒度已定：功能单元，约 25–30 条）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 是（须证明不违反） | 台账只存**索引与指针**，不复述 `structure.md` 的分层规则、不复述 INV / 校验逻辑；`whenToUse` 是检索标签，不是规则 |
| INV-2 双半身单向契约 | 否 | 只在仓库侧脚本与文档，不进 host / client |
| INV-3 永不 crash boot | 否 | 同上 |
| INV-4 零外部运行时依赖 | 否 | `build-modules.mjs` 只用 `node:`（`fs` / `path`），零依赖 |
| INV-5 副作用只在用户点击后 | 否 | 脚本只读；`--write` 仅回填 `files[]`（如采用），不写用户目录 |
| INV-6 长任务不阻塞 | 否 | 不涉及 job |
| INV-7 面板与工具共用 operation 层 | 否 | 不新增 operation |
| INV-8 文档与代码同变更 | **是** | 同变更更新：本提案 + `dev-loop-skills.md` §8 + `AGENTS.md` §2.3 / §3 + `structure.md` §8 + `docs/README.md` |
| INV-9 先提案后代码 | 是 | 本提案即产物；选路 + `approved` 后才动 `scripts/` |
| 红线 R-H（只跑 `node --check` 就提交） | 反向强化 | 本提案让闸门更严，不是更松 |
| 红线 R-K（技能 / 文档写第二份规则） | 是（须避免） | `docs/modules/*.md` 只写"怎么用 / 红线在哪"，规则链接回 mainline / structure |

## 4. 实现路径（两段，请分别选路）

### 4.1 段一 · 台账机制

| 路径 | 做法 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A 纯手写** | `docs/modules/index.json` 全手写，脚本只校验"条目引用的文件存在" | 1 个 JSON + 1 个校验脚本（~80 行） | 低代价；**`files` 归属必漂**，即设计稿 §5.5 判死的方案 | 不推荐 |
| **B 纯派生** | 在 ~30 个源码文件头部加 `@module` 注释块，脚本扫注释生成台账 | 30 个 `src/` 文件 + 生成器 | 零漂移；但注释头会变成第二份文档（挤占源码可读性），且给 `src/` 加噪声违反"源码只放实现" | 不推荐 |
| **C 混合（推荐）** | **语义手写**：`index.json` 里写 `id` / `whenToUse` / `role` / `exports` / `guard` / `constraints` / `dependsOn` / `owns`（目录或 glob）；**归属派生**：脚本展开 `owns` → 校验"每个 `src/**/*.js` 恰好被一个条目覆盖"，不落第二份生成物（渲染时 `--json` 现场展开） | 1 个 JSON + 1 个脚本（~150 行）+ 索引登记 | 语义手写 ~30 条是真工作量；但**承重点只在 `owns` 覆盖**，漏登记即红，永不漂移 | **推荐** |
| C′（C 的轻量变体，可作为首批策略） | 首批只写 8 条高频条目的完整语义，其余目录以 `level: "stub"` 占位（仅 `id` / `owns` / `whenToUse` 一句占位），`--check` 要求覆盖完整但允许 stub 存在；谁用到谁补全 | 同上，写入量小 3/4 | 立刻承重、语义渐进补齐；风险是 stub 长期不升级 | 推荐作为 C 的**实施节奏** |

**`schema: 1` 字段（回放试验已修正，详见设计稿 §5.3）**

| 字段 | 必填 | 说明 |
|---|---|---|
| `id` | 是 | kebab-case，稳定不变 |
| `side` / `capability` / `kind` | 是 | host\|client/shared · kernel\|projects\|tasks · kernel\|controller\|model\|viewmodel\|view |
| `role` | 是 | `entry` / `service` / `adapter` / `pure` / `ui` —— **排序用**（先 entry/service，ui 最后） |
| `whenToUse` | 是 | 写成"什么时候用它"，不是"它是什么" |
| `owns` | 是 | 目录 / glob / 文件列表；**承重点**：脚本据此校验全覆盖 |
| `exports` | 否 | 可复用导出名；升级前先看这里 |
| `dependsOn` | 否 | 其他 `id`；判断影响面 |
| `guard` | 否 | 降级边界（缺服务 / 坏数据时怎么办） |
| `constraints` | 否 | `INV-x` / `D-nn` 编号 —— **grep 给不了，台账最值钱的一栏** |
| `level` | 否 | `full` / `stub`（C′ 节奏用） |
| `updatedIn` | 否 | 最近变更版本 |
| `keywords` | 否 | 中文别名（辅助；实测召回已够，见设计稿 §10） |

### 4.2 段二 · 闸门收紧

| 路径 | 做法 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A 一次全上** | 4 条一起：台账一致性 + 头部行数上限 + 能力精确配对 + 断言计数单一化 | `check-docs.mjs` 两处 + `package.json` + 4 个文档 | 一次到位；但"能力精确配对"可能误伤跨能力改动，"断言计数单一化"要改 4 处文档并定脚本输出契约，同时上线难定位是哪条在红 | 不推荐（一次性把开发卡死） |
| **B 分两级（推荐）** | 级 1（本次）：台账一致性 + 头部行数上限（`>` 版本流水块 ≤ 5 行）。级 2（观察后再上）：能力精确配对 + 断言计数单一化 | 级 1 只动 `check-docs.mjs` 一处 + 新脚本 | 低风险、立竿见影；级 2 单独评估误伤面 | **推荐** |
| **C 只做台账一致性** | 只有台账覆盖检查；文档膨胀与配对宽松度不动 | 最小 | 最安全，但"文档越写越长"这个已观测问题不动 | 备选 |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `scripts/build-modules.mjs` | **新增**：读 `docs/modules/index.json`，展开 `owns`，校验（① 必填字段 ② 覆盖完整：`src/**/*.js` 恰好一条 ③ `owns` 指向存在的路径 ④ `id` 唯一 ⑤ `dependsOn` 指向已存在 id）；`--check` 只读退出码，`--json` 输出展开结果供渲染 / 工具用 |
| `docs/modules/index.json` | **新增**：`schema: 1`，首批 8 条 `full` + 其余 `stub`（按 C′） |
| `docs/modules/<id>.md` | **新增（按需，首批 3–5 个高频条目）**：怎么用 / 红线 / 已知坑；规则一律链接回 mainline / structure（避免 R-K） |
| `scripts/check-docs.mjs` | 级 1：`MAP` 不变，新增两条结构检查 —— 头部版本流水块行数上限、台账存在性（委托 `build-modules.mjs --check`）；级 2 再动 `MAP` |
| `package.json` | `scripts.check` 追加 `node scripts/build-modules.mjs --check` |
| `AGENTS.md` | §2.3 闸门描述 + §3 自检命令各加一条 |
| `docs/structure.md` | §8 自检命令加一条；§2 目录树登记 `docs/modules/` |
| `docs/README.md` | 索引登记 `docs/modules/`（目录条目） |
| `docs/dev-loop-skills.md` | §8 清单标注"已实施 / 未实施"，§5.5 补上实际脚本名 |

## 6. 行为变化

- **插件运行行为：无**（不改 `src/`、不改路由、不改存储、不新增依赖；不需要重启 GUI）。
- **开发者侧可见变化**：
  1. `pnpm check` 多一条台账覆盖校验：新增 `src/**/*.js` 未登记归属 → **红**。
  2. 改了某个 `.js` 但台账条目的 `owns` / `exports` 过期 → **不红**（只查结构与覆盖），靠交付说明兜底。
  3. `mainline / structure / roadmap` 的 `>` 引用块超过 5 行 → **红**（版本历史只能进 README）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 覆盖校验把"临时草稿文件"也判红 | 开发被打断 | 台账支持 `owns` 显式排除；或在 `docs/modules/index.json` 加 `ignore: ["src/tmp/**"]` |
| 能力精确配对误伤跨能力改动（级 2） | 改 `kernel` 却要求碰能力文档 | 级 2 只对 `capabilities/<id>/**` 生效，`kernel` / 根级仍 `any`；仍不适用则整体降级为 warning |
| 头部行数上限逼着删有用信息 | 信息丢失 | 上限只算 `>` 引用块，且规范动作是"搬进 README 版本历史"，不是删 |
| 手写语义腐化（`whenToUse` 过期） | 检索不准 | `--check` 不校验语义；靠 `updatedIn` + 交付说明自查；最坏整目录 revert |
| 新增脚本维护面 | 成本 | 零依赖单文件、纯只读、`--check` 无副作用 |

**整体回滚**：本提案不碰 `src/` 与产物，`git revert` 单个提交即可；闸门相关改动集中在 `check-docs.mjs` 两处 + `package.json` 一行，可单独回退不动台账。

## 8. 验证（可判定）

自动化：

```bash
node scripts/build-modules.mjs --check     # 预期：✔ 覆盖 N 个文件 / M 条条目，退出码 0
pnpm check                                 # 预期：全绿，且总步骤里出现台账校验
```

负向（必须真的红，否则承重是假的）：

```bash
# ① 覆盖漏登记：新建一个 src/host/kernel/tmp-probe.js（不加 owns）
node scripts/build-modules.mjs --check     # 预期：✖ 文件未被任何条目覆盖：src/host/kernel/tmp-probe.js，退出码 1
# ② 头部流水超限：在 docs/mainline.md 头部引用块加 3 行
node scripts/check-docs.mjs                # 预期：✖ 头部版本流水 8 行 > 上限 5
# ③ 台账字段缺失：删掉某条 id 的 whenToUse
node scripts/build-modules.mjs --check     # 预期：✖ <id> 缺必填字段 whenToUse
```

验收标准（全部可判定）：

1. `build-modules.mjs --check` 在"完整台账"下退出码 0；上述 3 个负向用例均退出码 1 且报出具体文件 / 字段。
2. `pnpm check` 全绿，且台账校验出现在步骤列表中。
3. `docs/modules/index.json` 覆盖 `src/**/*.js` 100%（脚本输出计数与 `find src -name '*.js' | wc -l` 一致）。
4. 不改任何插件运行行为：`git diff --stat` 不含 `src/**`、`lib/**`。
5. 实机：**无需**（纯开发期工具，不涉及装配面）。

## 9. 需要你拍板

- [x] **段一台账路径**：**C 混合 + C′**（用户 2026-11-05「按你默认来」）——语义手写 + `owns` 覆盖派生，首批 8 条 full、其余 stub。
- [x] **段二闸门路径**：**B 分两级**——本次只落级 1（台账一致性 + 头部流水）；级 2（能力精确配对 / 断言计数单一化）暂缓。
- [x] **首批 full 条目**：按建议 8 条 —— `session-bridge` / `job-runner` / `store-paths` / `config` / `task-store` / `page-registry` / `ui-components` / `theme-tokens`。
- [x] **stub 允许期**：不设硬上限，用到再补。
- [x] **级 2 时机**：等台账跑顺一轮再上。

## 10. 实施记录

**实施日期**：2026-11-05 · 版本 **v0.20.0** · 零运行行为变更（`git diff --stat` 不含 `src/**`、`lib/**`）

### 实际改动

| 文件 | 结果 |
|---|---|
| `scripts/build-modules.mjs` | 新增（零依赖，只读）：展开 `owns`（目录 / `*.js` / `**` / 精确文件）、校验必填字段 / 枚举 / id 唯一 / `dependsOn` 引用 / 文件双覆盖；`--check` 只读，`--json` 输出展开结果 |
| `docs/modules/index.json` | 新增：`schema: 1`，**27 条单元**（8 full + 19 stub），覆盖 `src/**/*.js` **80 个文件**（排除 `src/assets/**`） |
| `docs/modules/{session-bridge,page-registry,task-store}.md` | 新增：高频条目详解（怎么用 / 红线 / 坑），规则一律链接回 mainline / structure |
| `scripts/check-docs.mjs` | 新增 `HEADER_FLOW_BUDGET` 棘轮（mainline 14 / structure 21 / roadmap 38，目标 5）+ 头注释改「五件事」 |
| `package.json` | `0.19.2 → 0.20.0`；`check` / `check:docs` 追加 `node scripts/build-modules.mjs --check` |
| 文档同步 | README（版本历史 / 文档索引 / 结构树）、roadmap（版本 + 工程底座）、mainline（版本基线 + D31）、structure（§2 / §4 / §8）、AGENTS（头部 / §0 / §1 / §2.3 / §3）、docs/README、dev-loop-skills §8 |

### 与提案的偏差（两处，均已记录）

1. **头部流水上限改为「基线棘轮」**：提案写「≤ 5 行」，但现状是 14 / 21 / 38 行，硬设 5 会让 `pnpm check` 立刻全红。
   改为预算 = 落规则时的现状、**只许持平或下降**，目标 5 写在脚本注释与每次输出里。
   遗留：逐步把版本流水迁进 README「版本历史」，迁完把预算下调到 5。
2. **台账校验放在 `package.json` 的 check 链，未塞进 `check-docs.mjs`**：避免 check-docs 去 exec 另一个脚本（单职责）；
   `check:docs` 也带它，两个入口都覆盖。

### 验证结果

- `node scripts/build-modules.mjs` → `✔ 台账校验通过（27 条单元 / 80 个源码文件全覆盖；full 8 / stub 19）`
- 负向 ① 新建未登记文件 `src/host/kernel/tmp-probe.js` → **红**（「源码文件未被任何单元覆盖」）
- 负向 ② 删掉某条 `whenToUse` → **红**（「缺必填字段 whenToUse」）
- 负向 ③ mainline 头部加 2 行流水 → **红**（「16 行 > 预算 14」）
- `pnpm check` 全绿：host **96** / client **146** 项断言不变；文档五检（配对 / 索引 / 链接 / 版本 / 头部流水）通过

### 审计后修正（2026-11-05，仅文档与台账，不改运行行为、不升版本号）

按开发循环三技能回放审计本仓库后做的两处结构化修正（对应提交 `12cc6d1` 与紧随其后的台账重切）：

1. **易变计数归口**：断言条数 / 台账条数不再出现在描述「现在」的文档里——删除 12 处
   （AGENTS ×3、structure ×2、mainline ×2、README 结构树 ×1、三个索引行、dev-loop ×1），
   唯一事实改为探针与 `build-modules.mjs --check` 的输出。同时明确**带版本号 / 日期的记录不参与退役**
   （README 版本历史 / roadmap 已完成行 / 提案正文是当时的快照，改写历史比留下旧数字更有害），
   已回写 `vibe-studio-docs` 技能与 dev-loop §4.2 退役规则第 4 条。
2. **台账按关注点重切**：第一版按层切（`client-model` / `client-state` / `client-views`），
   导致单条吃 10 个文件、5 个互不相干的关注点，`whenToUse` 只能写成一串「或」。
   重切为——`projects`：`projects-client-pages`（entry）/ `projects-board` / `projects-wizard` /
   `projects-workspace` / `projects-config-card` / `projects-client-views`；
   `tasks`：`tasks-client-pages`（entry）/ `tasks-domain` / `tasks-board-state` / `tasks-client-views`。
   **27 → 32 条**（full 8 → 12：`projects-board` / `projects-wizard` / `projects-workspace` 按真实导出升 full），
   仍恰好覆盖 80 个源码文件。切分判据回写 dev-loop §5.2：**共享同一组约束的合一条，约束不同、不同步改动的拆开**。

### 遗留项

- 段二级 2（能力精确配对 / 易变计数机器检查 / 提案状态一致性）待提案。
- 20 条 stub 在**第一次被用到时**升级为 full（补 `exports` / `guard` / `constraints` / `keywords`）。
- 版本流水迁移（见偏差 1）——迁完可把 `HEADER_FLOW_BUDGET` 下调到 5。
