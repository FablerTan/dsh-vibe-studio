---
status: approved
created: 2026-11-16
approved: 2026-11-16
scope: src/assets/skills/vibe-studio-plan, src/assets/skills/vibe-studio-ship, src/assets/skills/vibe-studio-docs, src/assets/skills/xcode-dev-loop, src/assets/skills/catalog.json, src/assets/templates/xcode-app/**, scripts/probe-host.mjs, docs
requires: R-87
summary: 把 plan / ship / docs 三件套改成项目无关的步骤，按模板发给 xcode-app；给 xcode-app 补 docs 骨架；新增 xcode-dev-loop（构建 / 测试 / 模拟器 / 截图 / AX 快照）；modules 仍只挂 dsh-plugin
issue: Xcode 项目已经能纳管，但开发循环技能仍只覆盖 dsh-plugin；直接克隆四件套会重复规则并让 catalog 常驻上下文膨胀
---

# 0085 Xcode 开发循环技能：通用化 plan / ship / docs + 新增 xcode-dev-loop（R-87）

> 关联需求：`R-87`（`R-84` 已被 v0.72.0 的代码 / 台账注释占用，`R-85` 已用于 0081 / 0082，`R-86` 已用于 0084）
> 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md) ·
> 技能设计：[dev-loop-skills.md](../dev-loop-skills.md)（P1 / P2 / P3）· Xcode 调研：[xcode-dev-loop.md](../xcode-dev-loop.md) ·
> 用户原话：「我想为 xcode 项目也做一个类似 vibe-* 的 skills，这些 skills 能复用吗」，随后选择「B：把 vibe-studio-plan / ship / docs 改成项目无关，再挂 xcode-app」；
> 细化路径选择 **B2**：「已有 Xcode 项目的哪有 docs/」→ 那就给 `xcode-app` 补 `docs/` 骨架，技能按 docs 路径写。

## 1. 背景与问题

- v0.76.0 已落地 `xcode-app` 模板（[0084](0084-xcode-app-template.md) / D73），Xcode 会话现在能收到
  `project-status` / `project-modules` / `project-ui` / `hci-design`；**开发循环技能仍只挂 `dsh-plugin`**。
- 四个 `vibe-*` 技能里，`plan` / `ship` / `docs` 的**步骤**是跨项目通用的，但正文仍带 dsh-plugin 假设：
  - `vibe-studio-plan`：禁止改 `src/`；文档产出写死 `docs/roadmap.md` / `R-<n>` / `docs/changes/`；闸门写 `pnpm check`。
  - `vibe-studio-ship`：`src/` 实现才触发；断言落点 `probe-*` / `scripts/check.mjs`；闸门写 `pnpm check`。
  - `vibe-studio-docs`：事实归属表写死 `docs/roadmap.md`、`docs/changelog.md`、`docs/structure.md`、`docs/mainline.md`、`docs/decisions.md`。
- `vibe-studio-modules` 不是同一类问题：它面向 JS 模块的 `exports` / `files[]` / `docs/modules/index.json`；
  Xcode 的功能台账已经是 `project-modules`（`.vibe-studio/modules.json`），强行通用化会把 SwiftUI 功能单元塞进 JS 模块语义。
- 直接克隆 `xcode-plan` / `xcode-modules` / `xcode-ship` / `xcode-docs` 会：
  1. 形成两套开发循环规则（改一处漂一处）；
  2. 让 catalog 常驻 description 从 9 项继续膨胀，违反 [dev-loop-skills.md](../dev-loop-skills.md) §3 P3（≤ 4 / 8 个以上互相干扰）；
  3. 在 `xcode-app` 的 `AGENTS.md` 已有命令的情况下再造一份命令事实源。

## 2. 目标与非目标

**目标**

- G1：`vibe-studio-plan` / `vibe-studio-ship` / `vibe-studio-docs` 改成**项目无关步骤**：源码目录、计划产物、验证闸门、文档事实归属
  都先读项目 `AGENTS.md` 的「工作流约定」，没有约定时退回 dsh-plugin 的现有默认值。
- G2：三个技能在 `catalog.json` 里增加 `xcode-app`，由 provider 直发；dsh-plugin 行为保持。
- G3：新增 `xcode-dev-loop` 技能：scheme / destination 发现、build、test + `.xcresult` 摘要、模拟器启动与截图、
  AX frame → 透明热点 HTML、`data-vs-id` = `.accessibilityIdentifier`；主文件 ≤ 100 行，细节放 `references/`。
- G4：`xcode-app` 模板补 `docs/README.md` / `docs/roadmap.md` / `docs/changes/template.md`；`AGENTS.md` 增加「工作流约定」段落
  （源码目录 / 计划产物 / 验证闸门 / 文档归属）。命令块只留每天要用的最短命令，完整参数与失败处理交给 `xcode-dev-loop`。
- G5：host 探针覆盖三个技能的模板集合、`xcode-dev-loop` 的 frontmatter / 模板映射 / 无项目特指内容；`pnpm check` 全绿。

**非目标（本提案不做）**

- 不做 `xcode-modules`：Xcode 的功能台账沿用 `project-modules`；`vibe-studio-modules` 仍只挂 `dsh-plugin`。
- 不做 `xcode-ship` / `xcode-plan` / `xcode-docs` 的克隆；只保留一个 Xcode 专属技能 `xcode-dev-loop`。
- 不改 host / client / 模板引擎；不改路由、manifest schema、任务库。
- 不把 `xcodebuild` 做成插件按钮 / 新路由；命令仍由会话与技能执行。
- 不预置 `.vibe-studio/`（模板引擎跳过隐藏目录）；`docs/` 骨架是模板文件，随纳管写入；状态 / 台账 / 页面仍由技能首次写入创建。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 是（内容层） | 技能只写步骤；源码目录 / 闸门 / 文档归属从项目 `AGENTS.md` 读取，不在技能里造第二套项目规则 |
| INV-2 双半身单向契约 | 否 | 纯内容资产；host / client 零改动 |
| INV-3 永不 crash boot | 否 | 不新增运行时代码 |
| INV-4 零外部运行时依赖 | 否 | 不新增依赖；`lib/` 不变 |
| INV-5 副作用只在用户点击后 | 否 | 技能本身不写盘；会话执行命令时仍受项目与宿主权限约束 |
| INV-6 长任务不阻塞 | 否 | `xcodebuild test` 是会话内命令，不新增插件 job |
| INV-7 面板与工具共用 operation 层 | 否 | 不改面板 |
| INV-8 文档与代码同变更 | 是 | 技能 / catalog / 模板 / 探针 / README / roadmap / changes / decisions / changelog 同变更 |
| INV-9 先提案后代码 | 是 | 本提案；路径 B2 已选并批准 |
| 红线 R-A ~ R-J | 无 | 不自行重启 DSH、不写用户目录、不动 Xcode 工程文件 |

> **与 D31 / D45 的关系**：D31 定义“开发循环 = 4 个技能”，D45 把它们通用化为内容资产但仅挂 `dsh-plugin`。
> 本提案是 **D45 的口径扩展**：`plan` / `ship` / `docs` 从“dsh-plugin 通用”扩到“项目无关”；`modules` 保持 D31 的复用判定，
> 但只在 dsh-plugin 发放，Xcode 的复用判断由 `project-modules` 承担。批准后已在 decisions.md 追加 D74：
> “Xcode 开发循环 = 通用 plan/ship/docs + docs 骨架 + xcode-dev-loop；modules 不通用化”。

## 4. 实现路径调研（方向 B 已选；细化路径选 B2）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **B1 AGENTS 适配面 + 无 docs 骨架** | 三个技能读项目 `AGENTS.md` 的「工作流约定」：源码目录 / 计划产物 / 验证闸门 / 文档归属；没有约定时退回 dsh 默认。`xcode-app` 的约定写：源码 `App/`、计划 `.vibe-studio/plan/`、闸门 `xcodebuild test`、文档 README/AGENTS/status/modules。 | 三个技能正文；`xcode-dev-loop` + references；catalog；xcode-app AGENTS；host 探针 | 中：Xcode 没有 docs/roadmap，计划写到 `.vibe-studio/plan/` 等于另造一个平行账本；技能还要额外写回落规则 | ❌ 用户排除（「已有 Xcode 项目的哪有 docs/」） |
| **B2 通用化 + 给 xcode-app 加 docs 骨架** | 在 `xcode-app` 模板加 `docs/README.md` / `docs/roadmap.md` / `docs/changes/template.md`；技能按 docs 路径写，`AGENTS.md` 写清 docs 归属。 | 模板 + 文档骨架 + 技能小改 + 探针 | 中：App 多一套轻量文档账本；已有 `docs/` 的项目走零覆盖冲突提示，由用户合并；比 B1 少一套平行路径 | ✅ 已选 |
| **B3 克隆四件套** | 新增 `xcode-plan` / `xcode-modules` / `xcode-ship` / `xcode-docs` | 四个技能 + catalog + 探针 | 大：两套规则、catalog 膨胀、P3 冲突 | ❌ 不推荐（用户已排除） |

> **选路记录（2026-11-16）**：用户选择 **B**（把 `plan` / `ship` / `docs` 改成项目无关，再挂 `xcode-app`；只新增 `xcode-dev-loop`）；
> 随后明确 **B2**：「已有 Xcode 项目的哪有 docs/」→ 给 `xcode-app` 补 `docs/` 骨架，技能仍按 docs 路径写，不另造 `.vibe-studio/plan/` 平行账本。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/assets/skills/vibe-studio-plan/SKILL.md` | 增加“项目工作流约定”读取；把 `src/` 改成“项目源码目录”；计划 / 提案 / 闸门按 `AGENTS.md` 约定走，默认仍是 `docs/` / `pnpm check`。保持 ≤ 100 行。 |
| `src/assets/skills/vibe-studio-ship/SKILL.md` | 触发从“`src/` 实现”改成“项目源码”；断言一节保留“找项目已有断言形态”；闸门改成“读 AGENTS 的验证命令”，给 dsh / Xcode 两个示例；提交 / 交付不动。 |
| `src/assets/skills/vibe-studio-docs/SKILL.md` | 事实归属表改成“事实类别 → 项目约定里的唯一归属”；先盘点项目有什么，`xcode-app` 直接用 docs 骨架；确实没有账本时才落到 README / AGENTS / `.vibe-studio/status.json`；退役规则不动。 |
| `src/assets/skills/vibe-studio-modules/SKILL.md` | **不改**；catalog 仍只挂 `dsh-plugin`。 |
| `src/assets/skills/xcode-dev-loop/SKILL.md` | 新增：触发条件、scheme / destination、build、test + `.xcresult`、simctl、截图、AX / `data-vs-id`、失败处理、出口；≤ 100 行。 |
| `src/assets/skills/xcode-dev-loop/references/commands.md` | 新增：完整命令与 Xcode 版本差异（`xcodebuild -list` / `-showdestinations`、`-derivedDataPath` / `-resultBundlePath`、`xcresulttool` 摘要、`simctl` 截图类型、常见签名 / 模拟器错误）。 |
| `src/assets/skills/xcode-dev-loop/references/snapshot.md` | 新增：XCUITest AX frame → `axmap.json` → 透明热点 HTML 的字段、`data-vs-id` 对齐、512 KB / `data:` 限制、失败退化。 |
| `src/assets/skills/catalog.json` | `vibe-studio-plan` / `ship` / `docs` 的 templates 加 `xcode-app`；新增 `xcode-dev-loop` 挂 `xcode-app`；`vibe-studio-modules` 不变。 |
| `src/assets/templates/xcode-app/AGENTS.md.tpl` | 增加「工作流约定」（源码 / 计划产物 / 验证闸门 / 文档归属）；完整命令块指向 `xcode-dev-loop`；只留项目每天要用的最短命令。 |
| `src/assets/templates/xcode-app/docs/README.md` · `docs/roadmap.md` · `docs/changes/template.md` | 新增 docs 骨架：索引 / 需求账本 / 轻量提案模板；纳管已有工程时零覆盖补齐。 |
| `src/assets/templates/xcode-app/README.md` · `template.json` | README 结构树与插件工作流补 `docs/`；模板描述改为「补 docs 文档骨架」。 |
| `scripts/probe-host.mjs` | 更新模板计划断言（docs 三件）；更新技能模板集合（plan/ship/docs 挂两个模板；modules 仅 dsh；xcode-dev-loop 仅 xcode）；新增 Xcode 项目实际发放清单与 `xcode-dev-loop` 文件断言。 |
| `docs/changes/0085-...md` · `docs/roadmap.md` · `docs/changes/README.md` · `docs/decisions.md` · README / changelog | 提案、R-87、索引、D74、版本历史（实施时 0.77.0） |

## 6. 行为变化

- `xcode-app` 会话会多收到 `vibe-studio-plan` / `vibe-studio-ship` / `vibe-studio-docs` / `xcode-dev-loop` 四个技能；
  dsh-plugin 仍收到原四件套（`modules` 仍只给 dsh）。
- 技能读取 `AGENTS.md` 的「工作流约定」；没有该段时退回当前 dsh 默认，dsh 行为不变。
- `xcode-app` 模板自带 `docs/` 骨架；Xcode 的计划 / 提案落 `docs/`，验证闸门是 `xcodebuild test`，不是 `pnpm check`。
- 没有 host / client / 路由 / schema 变化；没有新面板或按钮。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 通用化把 dsh 的具体规则写糊 | dsh 会话执行计划 / 收尾时少一步 | 保留 dsh 默认值；host 探针验证 dsh 计划 / 技能发放不变；必要时分别保留 `references/dsh-defaults.md` |
| 已有 Xcode 项目没有 docs，`docs` 技能仍写 `docs/...` | 产生空目录 / 悬空文档 | B2 的模板补 `docs/` 三件；纳管时零覆盖补齐；已有 `docs/` 冲突由用户合并；技能先盘点项目实际文件 |
| `xcodebuild test` 需要 scheme / destination / 签名 | 技能给错命令，会话空转 | `xcode-dev-loop` 先 `-list` / `-showdestinations`；缺 scheme / 签名就停并报告，不猜 |
| `xcresulttool` 命令随 Xcode 版本变 | 摘要解析失败 | 命令集中在 `references/commands.md`，失败退回 `xcrun xcresulttool` 帮助 / 让用户确认版本 |
| 技能数量增加 | catalog 常驻上下文变长 | 只加 1 个 `xcode-dev-loop`；plan/ship/docs 复用现有文件；`modules` 不挂 |
| 技能未选中 | Xcode 会话没有 plan/ship/docs | 模板 `AGENTS` 提示在工作台勾选；默认技能选择是否带 `xcode-dev-loop` 另议（不改 adopt 表单） |

## 8. 验证

自动化：

```bash
node scripts/probe-host.mjs     # 模板集合 / xcode-dev-loop / dsh 不回归
pnpm check                      # 全绿；文档 / 台账 / 检索自测
```

手动：

1. 纳管一个 Xcode 工程，勾选 `project-*` + `vibe-studio-plan` / `ship` / `docs` / `xcode-dev-loop`，确认 manifest.skills 记录。
2. 在同一会话里让 AI 读 `vibe-studio-plan`，确认它先读 `AGENTS.md` 的工作流约定，再把计划写到 `docs/`（B2）。
3. 让 AI 用 `xcode-dev-loop` 跑 `xcodebuild -list`、build、test、截图；失败时确认它停下来报告，不猜 scheme / destination。
4. 打开右栏 UI/UX，确认生成的快照页能被画布读取，`data-vs-id` 与 `.accessibilityIdentifier` 对齐。
5. 用 `dsh-plugin` 项目回归：计划 / 收尾仍按 `docs/` / `pnpm check`，模块技能仍只在 dsh 项目出现。

验收标准：上述 1–5 可复现；`pnpm check` 全绿；dsh / obsidian 既有探针不回归。

## 9. 需要你拍板

- [x] 方向 B：通用化 `plan` / `ship` / `docs` + 只新增 `xcode-dev-loop`（2026-11-16 用户选择）
- [x] **B2**：给 `xcode-app` 加 `docs/README.md` / `docs/roadmap.md` / `docs/changes/template.md`，技能按 docs 路径写（2026-11-16 用户明确）
- [x] `xcode-dev-loop` 不改为 adopt 表单默认勾选（本轮只发技能，不动表单）
- [x] `vibe-studio-modules` 不挂 `xcode-app`（Xcode 用 `project-modules`）

## 10. 实施记录

**2026-11-16 / v0.77.0**

- 技能：`vibe-studio-plan` / `ship` / `docs` 改成「先读项目工作流约定」的通用步骤，主文件各 ≤ 100 行；
  `vibe-studio-modules` 正文未改，catalog 仍只挂 `dsh-plugin`。
- 新增 `xcode-dev-loop`（主文件 ≤ 100 行）+ `references/commands.md` / `references/snapshot.md`：
  scheme / destination 发现、build、test + `.xcresult` 摘要、simctl 截图、XCUITest AX → 透明热点 HTML、
  `data-vs-id` = `.accessibilityIdentifier`、失败停机表。
- 模板：`xcode-app` 新增 `docs/README.md` / `docs/roadmap.md` / `docs/changes/template.md`；
  `AGENTS.md` 增加「工作流约定」（源码 / 计划产物 / 验证闸门 / 文档归属），README 结构树补 `docs/`。
- catalog：plan / ship / docs 加 `xcode-app`；`xcode-dev-loop` 只挂 `xcode-app`；
  `vibe-studio-modules` 不变。Xcode 项目实际发放 8 项（含 `hci-design` / `project-*` / 三个通用步骤 / 新技能），
  不发 `project-diagnose` 与 `vibe-studio-modules`。
- 探针：模板计划含 docs 三件；apply 后 docs 落盘、`createdAt` 已渲染；纳管已有工程补 docs 骨架；
  Xcode 项目 `skillsState.installed` 精确匹配；新技能 frontmatter / 模板集合 / references 覆盖。
- 文档：提案本文件、D74、roadmap `R-87`、changes 索引、README 版本历史、changelog `v0.77.0`、
  `dev-loop-skills` / `xcode-dev-loop` / `skills/README` 同步。
- 偏差：模板保留最短 Xcode 命令（未删空），完整参数与失败处理交给 `xcode-dev-loop`；
  `docs/` 只给三件轻量骨架，不加 decisions / changelog 账本。
- 验证：`node scripts/probe-host.mjs` 197 项断言通过；`pnpm check` 全绿（client 230 / workflow 23）。
- 实机：2026-11-16 在 `~/dsh/xcode/vibe-studio` 上 `xcodebuild -list` 得到 target / scheme 均为 `vibe-studio`；
  首次 build 因 `#Preview` 宏的 `sandbox_apply: Operation not permitted` 失败，加
  `OTHER_SWIFT_FLAGS='$(inherited) -disable-sandbox'` 后 `BUILD SUCCEEDED`。该工程尚无 test target，
  `xcodebuild test`、截图与 AX 快照未跑。
- 遗留：`xcode-dev-loop` 的命令按 Xcode 26.5 口径整理，旧版本 `xcresulttool` 差异已在 references 标注；
  Xcode 工程需要 test target 才能走完整 test 闸门。
