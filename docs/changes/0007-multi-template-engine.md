---
status: done             # draft | approved | done | rejected
created: 2026-11-04
approved: 2026-11-04     # 用户选定路径 A + 默认值
scope: src/assets/templates, src/host/model, src/host/controller, src/client, scripts, package.json, docs
requires: R-3           # Obsidian 插件模板（docs/roadmap.md）
issue: 创建页只能产出 dsh-plugin 一种骨架，且没有模板选择；新增 Obsidian 插件模板若把模板差异写进引擎分支，会破坏 INV-1「脚手架规则只有一个实现源」
---

# 0007 多模板引擎与 Obsidian 插件模板（R-3）

> 关联需求：[R-3](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 相关提案：[0002](0002-project-anchor-and-scaffold-engine.md)（模板渲染 / 计划 / 零覆盖执行）、
> [0004](0004-create-page.md)（创建子页）、[0008](0008-skills-catalog.md)（skills catalog，与本提案共用
> `template.json` 的「skills 放置」字段）。

## 1. 背景与问题

现状（v0.7.1）：

- 引擎**已经接受** `input.template`（`src/host/model/plan.js:141`，默认 `dsh-plugin`），
  但 client 的创建表单根本没有这个字段（`src/client/model/create-form.js:10` 只有 id / displayName /
  parent / git），`planInputOf` 也不传 → 实际永远只有一种模板；
- 模板变量只有 3 个：`<id>` / `<displayName>` / `<createdAt>`（`plan.js:168`、
  `src/host/model/template.js:112`）；Obsidian 插件模板需要约 14 个 token（见 §2）；
- 模板没有元数据：面板无法列出「有哪些模板、显示名是什么、适用什么项目」，也表达不了
  「这个模板的 skills 装到哪个目录」；
- 模板文件有两条硬规则（`template.js:51`）：`_x` → `.x`、`.tpl` 去后缀、隐藏项跳过。

用户 2026-11-04 要求：**参考 `/Users/fabler/dsh/obsidian-plugin/skills/plugin-scaffold`
新增一个 Obsidian 插件模板**。该脚手架可直接复用的是**资产**，不是它的执行流程：

| 参考项 | 内容 |
|---|---|
| 模板资产 | 92K：`manifest.json` / `versions.json` / `package.json` / `tsconfig.json` / `version-bump.mjs` / `esbuild.config.mjs` / `eslint.config.mjs` / `styles.css` / `src/main.ts` / `scripts/{check,link-skills,install-hooks,githooks/pre-commit}` / `skills/README.md` / `README.md` / `AGENTS.md` / `LICENSE` / `.gitignore` |
| docs 骨架 | 5 个文件：`docs/{README,roadmap,architecture}.md` + `docs/changes/{README,template}.md`（模板自带的 `scripts/check.mjs` 会校验它们） |
| 占位符 | `__PLUGIN_ID__` / `__PLUGIN_NAME__` / `__PLUGIN_CLASS__` / `__PLUGIN_DESCRIPTION__` / `__AUTHOR__` / `__AUTHOR_URL__` / `__MIN_APP_VERSION__` / `__VERSION__` / `__YEAR__` / `__TODAY__` / `__IS_DESKTOP_ONLY__` / `__MAIN_JS_SECTION__` / `__SKILLS_SOURCE__` / `__SKILLS_MODE__` |
| 技能模型 | `skills/<name>` 真目录 + `.dsh/skills/<name> -> ../../skills/<name>` 相对链接；模板自带 `check.mjs` 强制校验（`assets/template/scripts/check.mjs` 第 147–178 行），并拒绝 `skills/*/data/cache`（第 320 行） |

**关键判断**：Obsidian 模板的差异是「资产内容 + 变量清单 + skills 落点」，不是「引擎分支」。
如果按第二种方式做，第二个模板就会在 `plan.js` 里出现 `if (template === ...)`，直接违反 INV-1。

## 2. 目标与非目标

**目标**

1. 每个模板目录新增 `template.json` 元数据（引擎读取、**不安装进项目**）：
   `label` / `description` / `variables`（该模板的默认变量值）/ `skills`（技能落点，0008 使用）/ `docs`（是否附带 docs 骨架，可选）；
2. 引擎扩展一组**通用派生变量**（对所有模板都提供，模板不用即可）：
   `<className>`（id → PascalCase + `Plugin`）、`<version>`（0.1.0）、`<minAppVersion>`（1.7.2）、
   `<author>`（unknown）、`<authorUrl>`（空串）、`<description>`（ASCII 默认句）、`<isDesktopOnly>`（false）、
   `<year>` / `<today>`、`<mainJsSection>`、`<skillsSource>` / `<skillsMode>`（0008 之前给固定文案）；
   派生逻辑放**纯函数模块**（可探针单测），不写进 `plan.js` 分支；
3. 新增 `src/assets/templates/obsidian-plugin/`：移植参考脚手架 `assets/template` + `assets/docs`，
   完成机械改名（`.gitignore` → `_gitignore`、`AGENTS.md` → `AGENTS.md.tpl`、`__X__` → `<x>`），
   并补 `template.json`；
4. 创建子页与纳管子页都增加**模板选择**（默认 `dsh-plugin`；纳管已有 manifest 的项目时以 manifest 为准、只读显示）；
5. `GET /projects` 响应增加只读 `templates` 字段（id / label / description），沿用 D16「读面加字段、
   路由集合保持 5 条」的做法；
6. `vibe-studio.json` 的 `template` 字段自然记录所选模板，无需改 schema。

**非目标**

- 不移植参考脚手架的第 5 步（npm install / build / git init / 首次提交）：git 与 hook 由本插件现有
  `git` 步骤负责（D8 / D14），依赖安装属于非目标（roadmap「不接管命令行专属能力」）；
- 不做自定义模板目录 / 远程模板 / 模板编辑；
- **v1 不给表单加 author / description / minAppVersion 字段**：用派生默认值（保证 Obsidian 社区规则
  能过），用户在生成的项目里改 `manifest.json`；要表单化另开需求；
- 不做 skills 的复制与选择（见 [0008](0008-skills-catalog.md)；本提案只预留 `template.json` 的 `skills` 字段
  与两个文案变量）；
- 不改 manifest schema、不改路由集合、不加外部依赖。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 是 | 模板差异全部落在 `src/assets/templates/<id>/`（内容 + `template.json`）；引擎只做「读元数据 / 派生变量 / 渲染」，不出现模板名分支；文档只链接、不复述文件清单。 |
| INV-2 双半身单向契约 | 是 | 模板列表经 `GET /projects` 读面返回；client 不读文件系统、不 import host。 |
| INV-3 永不 crash boot | 是 | `template.json` 缺失 / 损坏按默认值降级（不阻断创建）；元数据解析失败只记 warning。 |
| INV-4 零外部运行时依赖 | 是 | 仍只用 `node:fs/promises` / `node:path`；模板与 docs 骨架是文本资产，随 `files` 分发。 |
| INV-5 副作用只在用户点击后 | 是 | `plan` 仍零写入（只读模板与元数据）；`apply` 仍带 `planDigest` + `createdAt`；所选模板计入摘要。 |
| INV-6 长任务不阻塞 | 否 | 不新增长任务；仅 plan/apply 文件数可能变多。 |
| INV-7 面板与工具共用 operation 层 | 是 | 模板校验仍在 `operations.assertRequestShape` + `buildPlan` 一处；未来 `project_init` 工具复用。 |
| INV-8 文档与代码同变更 | 是 | 同变更更新 README（用法 / 版本历史）、`docs/{roadmap,mainline,structure,changes}`、AGENTS.md（assets 目录说明）。 |
| INV-9 先提案后代码 | 是 | 本提案即其产物，**待用户选路**。 |
| INV-10 项目清单单一锚点 | 否 | 模板元数据只描述「怎么生成」，不参与「哪些项目被管理」的判定。 |
| 红线 R-A ~ R-K | 无 | 未复制规则（R-A）/ 不在 client 读写文件（R-B）/ 未引依赖（R-C）/ 写盘仍只在确认后（R-D）/ 逻辑在 model · controller（R-E）/ 无长任务（R-F）/ 无两套校验（R-G）/ 跑完整 `pnpm check`（R-H）/ 未换通信模型或 UI 框架（R-I）/ 未重启 DSH（R-J）/ 文档只写流程（R-K）。 |

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| A：**模板元数据 + 通用变量**（推荐） | `template.json` 描述模板；`template.js` 增 `loadTemplateMeta` 并把它排除出安装文件；新增 `template-variables.js` 派生通用变量；`plan.js` 合并元数据默认值与派生值；client 加模板下拉 | host 2–3 个文件 + 资产 + client 表单 + 探针 | 需要一次把 `template.json` schema 定稳；元数据是新增概念，文档要解释 | **推荐**：第二个模板零引擎分支，INV-1 最稳 |
| B：引擎内按模板 id 分支 | `plan.js` 里写 `if (template === 'obsidian-plugin') { ... }`，变量与文件名映射硬编码 | 只改 host | 改动最小，但模板规则进入引擎；第三个模板必然继续分叉（违反 INV-1 精神与红线 R-A） | 不推荐（只在 A 被否时兜底） |
| C：改造 Obsidian 模板只用现有 3 个变量 | 把 `__AUTHOR__` 等写成固定值 / 删字段，仅保留 `<id>`/`<displayName>`/`<createdAt>` | 只改资产 | 改完 `manifest.json` 的 author / description / minAppVersion 全是死值；`npm run check` 的社区规则会过，但项目元信息失真，用户必须手改 | 不推荐 |

> 选路说明：A 把「模板之间哪里不同」封在资产里，引擎只多一个「读元数据 + 派生变量」的通用能力；
> 与 0008 的技能落点字段天然共用同一份 `template.json`。
> **回退点**：删掉 `obsidian-plugin` 模板目录、`template.json` 读取与 `templates` 读面字段，
> 引擎行为退回 v0.7.1（`dsh-plugin` 单模板）；client 下拉退化为不显示。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/assets/templates/obsidian-plugin/**` | 新增：从参考脚手架移植 `assets/template` + `assets/docs`，完成 `_gitignore` / `AGENTS.md.tpl` / `<token>` 改名 |
| `src/assets/templates/obsidian-plugin/template.json` | 新增元数据：`label` / `description` / `variables` 默认值 / `skills` 落点（0008 用） |
| `src/host/model/template.js` | `loadTemplateMeta(id)`；`loadTemplate` 排除元数据文件；`listTemplateIds` 附带元数据（供读面） |
| `src/host/model/template-variables.js` | 新增：`deriveTemplateVariables({ id, displayName, createdAt, meta })` 纯函数（className / version / minAppVersion / author / authorUrl / description / isDesktopOnly / year / today / mainJsSection / skills 文案） |
| `src/host/model/plan.js` | 变量来源改为「派生值 + `template.json` 默认值」；计划里附带 `templateLabel`（展示用）；摘要口径不变（模板 id 已计入） |
| `src/host/controller/operations.js` | `projects()` 响应增加 `templates: [{ id, label, description }]`（只读） |
| `src/client/model/projects.js` | 归一化 `templates` |
| `src/client/model/create-form.js` / `adopt-form.js` | 表单加 `template` 字段；`planInputOf` / `adoptApplyInputOf` 传 `template`；必填判定不变（默认值由面板给） |
| `src/client/view/create-panel.js` / `adopt-panel.js` | 模板下拉（数据来自 `projects.templates`；纳管已管理项目时只读显示 manifest 模板） |
| `src/client/viewmodel/use-create-wizard.js` / `use-adopt-wizard.js` | 表单字段透传（若需要 setTemplate 动作） |
| `scripts/probe-host.mjs` | 新增断言：模板列表含两个 id、未知模板仍 `TEMPLATE_NOT_FOUND`、`template.json` 不出现在计划文件里、变量渲染无残留 `<` 占位符 |
| `scripts/probe-client.mjs` | 新增断言：模板下拉渲染、plan/apply 入参带 template、纳管已管理项目时模板只读 |
| `lib/client.js` | 重新拼装（产物随源码提交） |
| `package.json` / `README.md` / `AGENTS.md` / `docs/**` / `cordis.patch.yml` | 版本、用法、结构、决策、索引、注释同步 |

## 6. 行为变化

- 创建子页多一个「模板」下拉（默认 DSH 插件；选 Obsidian 插件时生成 Obsidian 骨架 + docs 骨架）；
- 纳管子页多一个「模板」下拉：目标目录**没有** manifest 时生效；已有 manifest 时只读显示其 `template`；
- `GET /projects` 响应新增 `templates` 字段（只读；`projects` / `candidates` / `warnings` 形状不变）；
- 生成的项目里 `vibe-studio.json.template` 记录所选模板；Obsidian 模板项目另有自己的
  `manifest.json`（与我们的 `vibe-studio.json` 互不冲突，D13 已规避同名）；
- 计划预览会显示模板对应的文件树（含 Obsidian 模板的 tsconfig / esbuild / docs 等）；
- 版本：`0007` 落 **v0.8.0**（`0008` 若同批实施，版本口径见 §9）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| `template.json` 被当成模板文件写进项目 | 项目里多一个内部文件 | 引擎按固定文件名排除（探针断言）；删除该文件重新 plan |
| 参考模板的 `check.mjs` 依赖 docs 骨架 / 技能链接 | 生成的 Obsidian 项目 `npm run check` 红 | 本提案随模板附带 docs 骨架；技能链接由 0008 负责，未选技能时 `skills/` 只有 README（`check.mjs` 不报） |
| 模板改名遗漏 token | 生成文件里残留 `__X__` | 探针断言「渲染结果不含 `__[A-Z_]+__`」；移植时按 token 清单逐个替换 |
| 变量默认值不满足 Obsidian 社区规则 | 项目 `npm run check` 报 manifest 不合规 | 默认值取脚手架同口径（description ASCII 以句号结尾、author 非空、minAppVersion x.y.z）；用户可手改 |
| 派生变量语义猜测 | 变量与模板不符 | 变量清单由模板资产实际使用决定；未知变量原样保留（引擎不猜），探针发现残留即失败 |

## 8. 验证

自动化（实施后必须全绿）：

```bash
pnpm check                               # 语法 + 拼装 + host / client 探针 + 文档闸门
node scripts/build-client.mjs --check    # 产物与源码一致
grep -rn "react" src/client/model/       # 应为空
```

- host 探针新增断言（预期总数在实施时回填）：`templates` 含 `dsh-plugin` / `obsidian-plugin`；
  `template.json` 不在 `plan.files`；选 Obsidian 模板生成的计划含 `manifest.json` / `src/main.ts` / `docs/README.md`；
  渲染结果无残留占位符；`plan` 仍零写入；`apply` 落盘后 `vibe-studio.json.template === 'obsidian-plugin'`；
- client 探针新增断言：模板下拉渲染、入参带 `template`、纳管已管理项目时模板不可改。

实机（需要用户重启该 profile 的 GUI，本机不自行重启，红线 R-J）：

1. 重启 GUI → 工作台 →「新建项目」→ 模板选「Obsidian 插件」→ 生成计划 → 确认执行；
2. 检查目标目录：`manifest.json` / `package.json` / `tsconfig.json` / `src/main.ts` / `docs/` 就位，
   `vibe-studio.json.template` 为 `obsidian-plugin`，无 `__X__` 残留；
3. 在生成的项目里跑 `npm install && npm run check`（可选，需网络）：应通过（技能链接未装时
   `skills/` 只有 README，不报错）；
4. 纳管一个已有 Obsidian 插件目录（无 `vibe-studio.json`）：模板下拉默认 dsh-plugin，改选
   obsidian-plugin 后预览应显示互补差异（既有文件全部 skip）。

验收标准（可判定）：第 2 步文件齐且无残留占位符；`GET /projects` 含 `templates` 两个条目；
纳管预览里既有文件一律 skip；`pnpm check` 全绿。

## 9. 需要你拍板

- [ ] 实现路径：**A（模板元数据 + 通用变量）** 为推荐；B / C 请说明理由。
- [ ] 模板 id 用 `obsidian-plugin`（与 `dsh-plugin` 对称）还是 `obsidian`。
- [ ] 是否随模板附带 `docs/` 骨架（推荐：是，否则生成的 Obsidian 项目 `npm run check` 会红）。
- [ ] 变量默认值：`author` 默认 `unknown`、`description` 默认 `A new Obsidian plugin.`、
  `minAppVersion` 默认 `1.7.2` —— 是否接受（v1 不做表单字段）。
- [ ] 版本口径：0007 落 v0.8.0、0008 落 v0.9.0；若两提案同批验收，是否合并为 v0.8.0。

## 10. 实施记录

（2026-11-04，用户选路径 A + 默认值后实施；v0.8.0）

- **engine**：`template.js` 增加 `TEMPLATE_META_FILENAME` / `loadTemplateMeta` / `listTemplates` / `defaultTemplateMeta`，
  `walk` 在模板根跳过 `template.json`（不安装进项目）；新增 `template-variables.js`（`classNameOf` /
  `mainJsSectionOf` / `deriveTemplateVariables`，纯函数）；`plan.js` 用元数据 + 派生变量渲染，计划新增
  `templateLabel`（不参与 digest）；`operations.projects()` 返回 `templates`。
- **资产**：新增 `src/assets/templates/obsidian-plugin/`（23 个文件：模板 + docs 骨架；`.gitignore` → `_gitignore`、
  `AGENTS.md` → `AGENTS.md.tpl`、`__X__` → `<x>`；技能说明改为「真实目录拷贝 + 相对链接」）；两个模板各补
  `template.json`。
- **client**：`projects.js` 归一化 `templates`；`create-form.js` / `adopt-form.js` 加 `template` 字段并在非空时传；
  `components.js` 新增 `Select` / `TemplateSelect`；创建 / 纳管子页加模板下拉；`app.js` 把 `templates` 传给两个子页。
- **验证**：`pnpm check` 全绿——host 35 项（新增：模板清单、Obsidian 计划文件、`template.json` 不安装、渲染无残留、
  未知模板 503）、client 65 项（新增：`templates` 归一化、模板下拉渲染、`planInputOf` / `adoptApplyInputOf` 传 template、
  改选模板 → plan 入参带 template）断言；`build-client.mjs --check` 一致。
- **偏差**：无功能偏差；实现取舍——(1) 元数据文件固定名 `template.json` 且只在模板根生效（不做多级元数据）；
  (2) 变量优先级为「元数据覆盖内置默认值，id / displayName / createdAt 永远以计划为准」；
  (3) Obsidian 模板的 `skills/` 说明改为「拷贝安装 + 相对链接」，与 0008 的落点一致。
- **遗留项**：实机验收（用户重启该 profile 的 GUI 后按 §8 走）；模板表单化 author / description 字段（未列入本期）。
