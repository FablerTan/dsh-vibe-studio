---
status: approved
created: 2026-11-16
approved: 2026-11-16
scope: src/assets/templates/xcode-app, src/assets/skills/catalog.json, scripts/probe-host.mjs, docs, README.md, package.json
requires: R-86
summary: 新增 Xcode App 模板（xcode-app）与通用 project-* 技能映射：Xcode 先建项目，插件用「纳管」补齐项目锚点 / 状态 / 台账 / UI/UX 工作流，不再注入 JS 插件骨架
issue: 现有模板只有 DSH 插件与 Obsidian 插件；Xcode 项目纳管时没有匹配模板，用 dsh-plugin 会把 package.json / src/ 等 JS 插件骨架写进 iOS 仓，project-status / modules / ui 也没有模板可发
---

# 0084 Xcode App 模板与技能映射（R-86）

> 关联需求：`R-86`（`R-84` 已被 v0.72.0 两段式合并的代码 / 台账注释占用，`R-85` 已用于 0081 / 0082，故取 86）
> 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md) ·
> 调研：[xcode-dev-loop.md](../xcode-dev-loop.md) · 用户原话：「我想的创建流程是先在 Xcode 创建项目，然后用插件为这个项目初始化，为其添加插件的工作流。」

## 1. 背景与问题

- 当前插件只有两个模板（`src/assets/templates/dsh-plugin`、`obsidian-plugin`）。纳管（adopt）会把模板里的**所有文件**列进写盘计划（`plan.js`），
  用 `dsh-plugin` 纳管一个 Xcode 工程会注入 `package.json`、`src/index.js`、`cordis.patch.yml`、`scripts/check.mjs` 等不属于 iOS App 的文件。
- 技能按 manifest 的 `template` 过滤（`skills-provider.js:190`）：没有 `xcode-app` 模板，`project-status` / `project-modules` / `project-ui` / `hci-design`
  即使手工写 manifest 也不会按模板发放（除非改 catalog 或项目内放副本）。
- Xcode 没有「从 CLI 创建完整工程」的稳定接口；用户流程必然是 **Xcode 先建项目 → 插件纳管**。纳管子页已支持已有目录、只读预览、零覆盖与自动交接，
  缺的只是匹配的模板与技能映射。
- 触发范围口径变化：[roadmap.md](../roadmap.md) §4 原写「只覆盖已登记模板——DSH 插件、Obsidian 插件」。本提案把 **Xcode App 作为第三个已登记模板**，
  仍不做任意语言 / 框架生成器；同变更更新该非目标行。

## 2. 目标与非目标

**目标**

- G1：新增 `xcode-app` 模板，纳管 Xcode 工程时只补 `vibe-studio.json`、`AGENTS.md`、`README.md`、`.gitignore` 等**应用侧**文件；
  不写 `package.json` / `src/` / `cordis.patch.yml` / `scripts/check.mjs`。
- G2：模板声明 `skills.mode = provider`；`catalog.json` 给 `xcode-app` 挂 `project-status` / `project-modules` / `project-ui` / `hci-design` 四个通用技能。
- G3：模板里的 `AGENTS.md` 写明 Xcode 构建 / 测试 / 模拟器 / 截图命令、`data-vs-id` = `.accessibilityIdentifier` 的约定、状态 / 台账 / 画布的初始化顺序。
- G4：文档同步说明「Xcode 先建 kebab-case 根目录 → 工作台纳管 → 选 Xcode App 模板」，以及不预置 `.vibe-studio/` 的边界。
- G5：host 探针覆盖模板清单、计划（含 / 不含哪些文件）、apply 渲染、技能映射；`pnpm check` 全绿。

**非目标（本提案不做）**

- 不改 host / client / 模板引擎代码；不加纳管表单的 `id` 字段（Xcode 根目录要求 kebab-case，用户先建 `my-app` 再保存工程）。
- 不做 Xcode 专用技能 / 脚本（`xcodebuild` / `simctl` / `xcresulttool` / SwiftUI 快照 HTML 生成）——这是路径 C，后续另开需求。
- 不预置 `.vibe-studio/` 空目录：模板引擎跳过隐藏目录（`walk` 的 `entry.name.startsWith('.')`），目录由 `project-status` / `project-modules` / `project-ui` 首次写入时创建。
- 不改 `dsh-plugin` / `obsidian-plugin` 模板；不改 `project-diagnose` 与开发循环四件套的模板归属（它们仍只挂 `dsh-plugin`）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 只加模板资产与 catalog 行；id / 路径 / 渲染 / 零覆盖仍由 `plan.js` / `template.js` / `apply.js` 判定，模板不写逻辑 |
| INV-2 双半身单向契约 | 否 | host / client 零改动；模板经既有 `GET /projects` 的 `templates` 与 `skills` 读面暴露 |
| INV-3 永不 crash boot | 否 | 模板元数据缺失 / 损坏仍走 `defaultTemplateMeta` 降级；新模板不含代码路径 |
| INV-4 零外部运行时依赖 | 否 | 只加文本资产；不新增依赖，不改 `lib/` |
| INV-5 副作用只在用户点击后 | 否 | 纳管预览仍只读；apply 仍零覆盖；`.vibe-studio/` 由技能 / 画布在各自写面创建 |
| INV-6 长任务不阻塞 | 否 | 复用既有 plan / apply job；新增内容不增加任务类型 |
| INV-7 面板与工具共用 operation 层 | 否 | 面板的模板下拉与技能过滤直接读既有读面；不新增 operation |
| INV-8 文档与代码同变更 | 是 | 同变更更新 README、roadmap / archive、changes 索引、structure / mainline / product-vision / xcode 调研、changelog、decisions |
| INV-9 先提案后代码 | 是 | 本提案即其产物；用户 2026-11-16 明确选路径 A |
| 红线 R-A ~ R-J | 无 | 不写用户目录、不自行重启 DSH、不动 Xcode 工程文件 |

## 4. 实现路径调研（用户已选 A）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（已选）内容资产 + catalog 映射** | `src/assets/templates/xcode-app/` 放 `template.json` / `AGENTS.md.tpl` / `README.md` / `_gitignore`；`catalog.json` 给四个通用技能加 `xcode-app`；host 探针补断言 | 模板资产 + catalog + 探针 + 文档；host / client / 引擎零改动 | 低；**限制**：Xcode 根目录必须 kebab-case；`.vibe-studio/` 不预置；没有 Xcode 构建技能 | ✅ 采用 |
| B A + 纳管 `id` 覆盖 + 预置数据目录 | 在 adopt 表单加可选 `id`；模板引擎支持隐藏目录（或特殊映射） | 改 host `plan.js`、client 表单 / 探针、模板引擎 | 中；解决 `MyApp` 目录名与空画布，但动运行行为，需额外回归 | 暂不做；A 验证后再评估 |
| C A + Xcode 专用技能 / 脚本 | 新增 `xcode-dev-loop` 技能（build / test / simctl / xcresult / 快照 HTML）+ 可选项目脚本 | 新技能资产 + catalog + AGENTS 更新 | 中偏大；命令要按本机 Xcode 版本实测，适合单独提案 | 后续（0083 Phase 2/3 方向） |

> **选路记录（2026-11-16，用户原话「先按A执行吧」）**：只做内容资产与技能映射；Xcode 根目录用 kebab-case；不预置 `.vibe-studio/`；
> Xcode 专用构建 / 截图技能留到后续。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/assets/templates/xcode-app/template.json` | 模板元数据：`label: "Xcode App"`，`skills.mode: "provider"`，`skills.dir: ".agents/skills"` |
| `src/assets/templates/xcode-app/AGENTS.md.tpl` | 项目指令：接手顺序 / 插件工作流 / Xcode 命令 / SwiftUI 与 `data-vs-id` 约定 / 提交边界 |
| `src/assets/templates/xcode-app/README.md` | 打开 / 构建 / 测试 / 插件数据目录 / 结构 / 约定 |
| `src/assets/templates/xcode-app/_gitignore` | Xcode 忽略项（`DerivedData/`、`.build/`、`xcuserdata/`、原始截图） |
| `src/assets/skills/catalog.json` | `project-status` / `project-modules` / `project-ui` / `hci-design` 的 `templates` 加 `xcode-app` |
| `scripts/probe-host.mjs` | 模板清单、Xcode 计划、apply 渲染、技能映射断言；更新 `project-ui` / `hci-design` 的模板集合 |
| `docs/changes/0084-xcode-app-template.md` | 本提案 |
| `docs/roadmap.md` · `docs/roadmap-archive.md` | 登记 `R-86`；`R-78` 滑出窗口进存档；调整 §4 非目标口径 |
| `docs/changes/README.md` | 当前版本与活跃提案 / 索引行 |
| `README.md` · `package.json` · `docs/changelog.md` · `docs/changelog/v0.76.0-xcode-app-template.md` | 版本 0.76.0 + 用法 / 模板清单 / 版本历史 |
| `docs/decisions.md` | 追加 D73：Xcode App = 第三个已登记模板 |
| `docs/mainline.md` · `docs/structure.md` · `docs/product-vision.md` · `docs/README.md` · `docs/xcode-dev-loop.md` | 同步模板事实，退役「没有 Xcode 模板」的旧说法 |

## 6. 行为变化

- 工作台「新建 / 纳管」弹层的模板下拉多一项 **Xcode App**；选中后技能区只显示 `project-status` / `project-modules` / `project-ui` / `hci-design`。
- 对已有 Xcode 工程纳管时，预览只列 `vibe-studio.json`、`AGENTS.md`、`README.md`、`.gitignore` 等应用侧文件；不再出现 `package.json` / `src/` / `cordis.patch.yml`。
- 纳管后交接会话照旧自动创建 / 复用 Workspace；模板与技能由 provider 按 manifest 发放。
- 不预置 `.vibe-studio/`：工作台状态 / 功能图显示「未初始化」，UI/UX 画布为空；跑技能后才有数据。
- 没有宿主 / 客户端代码变化；已有模板行为不变。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| Xcode 根目录不是 kebab-case（如 `MyApp`） | 纳管直接报「目录名不是合法项目 id」 | 用户把根目录改成 `my-app`（工程文件可仍叫 `MyApp.xcodeproj`）；id 覆盖字段留到路径 B |
| 项目已有 `AGENTS.md` / `README.md` / `.gitignore` | 零覆盖会跳过模板内容；交接只统计 skipped | 用户手工合并；或在预览里看不清时先备份；不自动覆盖 |
| 项目根有 `package.json` | adopt 默认写 pre-commit hook，提交时可能跑 `pnpm check` | 项目侧确认 hook 是否有意义；需要时用 `--no-verify` 并说明；模板级 hook 开关留到后续 |
| `.vibe-studio/` 不存在 | 工作台显示未初始化、画布空 | 跑 `project-status` / `project-modules` / `project-ui`，首次写入时创建目录 |
| 模板资产未随包分发 | 装入 profile 后看不到 Xcode App | `package.json.files` 已含 `src/assets/**/*`；重装 / 重启后复查 `GET /projects` 的 `templates` |

## 8. 验证

自动化：

```bash
node scripts/probe-host.mjs     # 应含 Xcode App 模板 / 计划 / apply / 技能映射断言
pnpm check                      # 拼装 + 语法 + host / client 探针 + 文档闸门 + 台账
```

手动：

1. 在 Xcode 新建项目时先建 `my-app` 根目录，保存 `MyApp.xcodeproj`；确认根目录名是 kebab-case。
2. DSH 工作台 →「纳管」→ 目标目录 `…/my-app` → 模板选 **Xcode App** → 生成预览。
3. 预览确认：有 `vibe-studio.json` / `AGENTS.md` / `README.md` / `.gitignore`；没有 `package.json` / `src/index.js` / `scripts/check.mjs`。
4. 确认补齐；检查 `vibe-studio.json.template === 'xcode-app'`，`AGENTS.md` 已渲染（无 `<displayName>` 等占位符）。
5. 交接会话打开后跑 `project-status` / `project-modules` / `project-ui`；确认 `.vibe-studio/` 被创建，工作台状态 / 功能图 / 画布能读到。
6. 打开右栏 UI/UX，确认项目路径跟随会话 cwd；写一张 `home.html` 能进画布。

验收标准：上述 1–6 可复现；`pnpm check` 全绿；已有 `dsh-plugin` / `obsidian-plugin` 模板的探针不回归。

## 9. 需要你拍板

- [x] 选哪条实现路径：**A**（2026-11-16 用户明确「先按A执行吧」）
- [x] Xcode 根目录：**kebab-case**（如 `my-app`），不新增 id 覆盖
- [x] 技能范围：只挂 `project-status` / `project-modules` / `project-ui` / `hci-design`；不加 Xcode 专用技能
- [x] `.vibe-studio/`：不预置，由技能 / 画布首次写入创建

## 10. 实施记录

- 2026-11-16：按路径 A 实施。新增 `src/assets/templates/xcode-app/` 的 `template.json` / `AGENTS.md.tpl` /
  `README.md` / `_gitignore`；`src/assets/skills/catalog.json` 给四个通用技能加 `xcode-app`；
  `scripts/probe-host.mjs` 新增 4 组断言（模板清单 / 计划文件集合 / apply 渲染 / 技能集合）。
- 偏差：原表曾列 `.vibe-studio/README.md` / `.vibe-studio/sketch/.gitkeep`。实施时确认模板引擎的 `walk`
  跳过隐藏目录、`targetRelOf` 只映射文件名，因此**不预置** `.vibe-studio/`；改为在 `README.md` 说明
  「目录由技能 / 画布首次写入时创建」，探针断言计划里没有 `.vibe-studio/`。模板也没有 `scripts/` 骨架
  （属于路径 C，未做）。
- 验证：`node scripts/probe-host.mjs` 通过（196 项）；`pnpm check` 全绿（host 196 / client 230 / workflow 23；
  文档闸门、台账、检索自测均通过）。手动验收仍需在真实 Xcode 工程上按 §8 步骤执行。
