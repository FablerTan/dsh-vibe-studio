---
status: done
created: 2026-11-10
approved: 2026-11-10     # 用户「A」+「按默认」（路径 A + 五项默认值）
scope: src/assets/skills/project-sketch, src/assets/skills/catalog.json, .agents/skills/project-sketch, scripts/probe-host.mjs, docs
requires: R-38
issue: 界面示意图有格式文档与编辑器，但被管理项目里的 agent 拿不到 ui-sketch/v1 契约，也不知道「用户拖 GUI / AI 改 JSON」的协作回路；需要一份随项目分发、按需加载的内容资产技能
---

# 0038 界面示意图技能（project-sketch 内容资产）

> 关联需求：[R-38](../roadmap.md) · 前置能力：[0037](0037-ui-sketch-editor.md)（done，v0.29.0）· 格式文档：[sketches.md](../sketches.md) · 技能机制：[0008](0008-skills-catalog.md)、[dev-loop-skills.md](../dev-loop-skills.md) §3（P2 渐进披露）· 落位判断：mainline **D38**（功能级）
>
> 用户原话（2026-11-10）：「感觉需要为这个功能添加一个skills，用于给agent介绍json内容和如何与用户协作」

## 1. 背景与问题

- **契约在插件里，agent 在项目里**：`ui-sketch/v1` 的唯一实现源是
  `src/client/capabilities/sketches/model/sketch-contract.js`，人读文档是 [sketches.md](../sketches.md)。
  但真正读写草图的 agent 运行在**被管理项目**的会话中（cwd = 项目根），它看不到插件仓库的 `docs/`，
  也拿不到插件里的格式说明；它只看得见项目自己的 `.agents/skills/` 与 `.vibe-studio/sketch/*.json`。
- **没有技能时 AI 的自由发挥有固定失败模式**（对应 §2.2 的三条收紧密探）：
  - 写像素坐标 / 宽高 / 颜色值（契约里根本没有这些字段）；
  - 自造 `role`（受控词表 51 项，词表外直接报错）；
  - `data.sample` 的键与 `data.fields` 对不上、`state` 画面不写 `applyTo` / 元素不声明 `states`，
    打开就是一片问题提示。
- **协作回路缺失**：AI 改完文件不告诉用户「回编辑器点检查更新」，用户不知道密探；
  用户正在编辑器里改时 AI 直接写盘，用户点保存会撞 `SKETCH_STALE`（要么白改、要么被迫覆盖）。
- **已有成熟先例可复用**：`project-status`（v0.19.0）与 `project-modules`（v0.23.0）都是
  「随项目走、AI 维护项目内 `.vibe-studio/*.json`」的内容资产技能：机制 = `src/assets/skills/<id>/`
  + `catalog.json` 声明适用模板，创建 / 纳管时按用户选择复制进项目（`model/skills.js` 只读展开，`apply.js` 零覆盖复制）。
  本需求是同一模式下的第三个内容资产，**不需要新机制**。

## 2. 目标与非目标

**目标**

- 新增内容资产技能 `project-sketch`，让被管理项目里的 agent 能：
  1. **找到并读懂** `.vibe-studio/sketch/*.json`（先列、再读，不猜、不凭截图臆测）；
  2. **按契约写 / 改**：只写意图（层级 / 顺序 / 尺寸档位 / 主轴对齐 / 大致方位），不写坐标与颜色；
     `role` 用受控词表、`id` 稳定、`data.sample` 命中 `fields`、`state` 画面带 `applyTo`；
  3. **走对协作回路**：AI 改文件 → 用户回编辑器「检查更新」→ 看差异 →「重新载入 / 用我的覆盖」；
     用户正在编辑器里编辑时不要直接写盘；交付时告诉用户看哪一屏、改了哪些元素。
- **渐进披露**：`SKILL.md` ≤ 100 行（触发语 / 何时用 / 协作流程 / 硬规则 / 最小样例），
  字段表 / 六型画面 / 51 个 role / 校验收紧点 / 完整样例进 `references/format.md`，按需加载（P2）。
- 技能内**自包含**：被复制到任意项目后不引用插件仓库的 `docs/`（相对链接会悬空），格式细节只写该项目需要的部分。
- 本仓（演示项目，已有 `sketch/vibe-studio-workbench.json`）加一份同源副本 `.agents/skills/project-sketch/`，
  与 `project-status` / `project-modules` 的副本口径一致（事实源仍是 `src/assets/skills/`，改资产同步副本）。
- host 探针补断言：catalog 含新技能且名称 / 说明非空、`dsh-plugin` 模板可见、计划复制含 `references/format.md`。

**非目标**

- 不新增能力 / 路由 / agent 工具（D38 功能级；是否加 `sketch_*` 校验工具见 §4 路径 C，本轮不做）。
- 不改 `ui-sketch/v1` 契约、不改编辑器行为、不动 `docs/sketches.md` 的契约正文（只补「与 AI 协作」小结并指回技能）。
- 不用技能承载校验（INV-1：校验仍只在 `sketch-contract.js`；技能是描述，不是第二实现源），
  也不在技能里抄插件内部路径 / 函数名（目标项目里它们不存在）。
- 不做多语言、不做技能市场、不改 `catalog.json` 的 `schema`。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 是（守住） | 技能只描述格式与协作；校验 / 压缩树 / 投影的唯一实现仍是 `sketch-contract.js` + `projection.js`，`docs/sketches.md` 与技能都指回它；技能不写校验算法 |
| INV-2 双半身单向契约 | 否 | 纯内容资产 + 一笔 host 探针，不加路由、不改 client 代码 |
| INV-3 永不 crash boot | 否 | 复制 / 建链失败沿用现有降级（警告不阻断），无新增异常路径 |
| INV-4 零外部运行时依赖 | 否 | 只加 markdown 文本；复制机制零依赖 |
| INV-5 副作用只在用户点击后 | 否（不新增副作用） | 插件写盘行为不变；AI 改项目文件发生在用户会话里，是普通文件写，不经插件、不受插件控制 |
| INV-6 长任务不阻塞 | 否 | 无长任务 |
| INV-7 面板与工具共用 operation 层 | 否 | 本轮不加工具（路径 C 才涉及，且会复用 sketches 的 model 层） |
| INV-8 文档与代码同变更 | 是 | 同变更：README（版本历史 / 技能段落 / 结构树）、AGENTS.md、docs/README、sketches.md §8、catalog、探针、`package.json` 版本 0.30.0 |
| INV-9 先提案后代码 | 是 | 本提案即产物 |
| D38 落位判断 | 功能级 | 内容资产随项目分发，不占左栏座位、不新增能力面 |
| 红线 R-A ~ R-J | 无 | —— |

## 4. 实现路径调研（先选路）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）** | 内容资产技能：`src/assets/skills/project-sketch/SKILL.md`（≤100 行）+ `references/format.md`（完整 v1 契约）；`catalog.json` 加一行（`templates: ['dsh-plugin','obsidian-plugin']`）；本仓加同源副本 `.agents/skills/project-sketch/`；host 探针补目录 ↔ catalog 一致性断言；`docs/sketches.md` 补 §8「与 AI 协作」并指向技能 | 新增 2 个 md（资产）+ 1 个副本目录 + catalog 一行 + 探针 + 文档 / 版本 | 小；风险是**契约文本与 `sketches.md` 两处描述同一份格式**，靠「同变更维护 + 探针抽查关键字段名」收敛；复制后技能自包含，不与插件 docs 交叉引用 | **推荐** |
| B | 单文件技能：不拆 `references/`，全部塞进 `SKILL.md`（约 250~300 行） | 少一个文件、少一层跳转 | 中；每次触发都整份进上下文（P2 明确要求 ≤100 行 + `references/`）；后续加示例会把 SKILL.md 继续撑大，加载成本只增不减 | 不推荐 |
| C | A + 新增 host 校验工具（如 `sketch_validate`：入参 = 项目路径 + JSON，出参 = errors/warnings + 压缩树），供 AI 写完自查 | 额外：host operation + 工具注册 + 探针；复用 sketches 的 model 层 | 中；工具能降低「写完才发现一片红」，但工具不解释协作回路（技能仍必须存在），且当前「AI 写文件 → 编辑器按 digest 发现」闭环已够用；属于独立小需求 | 留作后续候选（另立 `R-39`） |
| D | 只在本仓 `.agents/skills/` 加一个工作技能（不分发） | 最小改动 | 小；但只服务「开发本插件」，**不服务被管理项目里的 agent**——与本需求目的相反 | 不推荐 |

> 路径 A 下技能正文的落点：`SKILL.md` 讲「什么时候用 + 协作流程 + 硬规则 + 最小样例」，
> `references/format.md` 讲「文档 / 画面 / 元素 / 动作 / 数据 / 状态字段、六型画面、51 个 role、校验收紧点、完整样例」。
> 内容与 [sketches.md](../sketches.md) 同源，但写成**给项目内 agent 看的、自包含的说明**（不引用插件路径）。

## 5. 改动清单（路径 A）

| 文件 | 改动 |
|---|---|
| `src/assets/skills/project-sketch/SKILL.md` | 新建：frontmatter（`name` / `description` / `whenToUse`）+ 何时用 / 协作流程 / 硬规则 / 最小样例 / 指向 `references/format.md` |
| `src/assets/skills/project-sketch/references/format.md` | 新建：`ui-sketch/v1` 完整契约（文档字段 / 六型画面 / 元素字段 / 动作 / 数据 / 状态 / 51 role 词表 / 布局意图 / 校验收紧点 / 错误码 / 完整样例） |
| `src/assets/skills/catalog.json` | 加 `{ "id": "project-sketch", "templates": ["dsh-plugin", "obsidian-plugin"] }` |
| `.agents/skills/project-sketch/**` | 新建：与资产同源的副本（本仓是演示项目；事实源仍是 `src/assets/skills/`） |
| `scripts/probe-host.mjs` | §3.6 技能目录块补断言：catalog 含 `project-sketch`、名称 / 说明 / whenToUse 非空、按模板过滤后对 `dsh-plugin` 可见、计划复制含 `SKILL.md` 与 `references/format.md` |
| `docs/sketches.md` | 补 §8「与 AI 协作」：三句话讲清回路（AI 改文件 → 检查更新 → 差异 / 重新载入 / 用我的覆盖；用户在编辑时先保存），并指向技能 `/project-sketch` |
| `README.md` | 版本历史 v0.30.0；「内容资产」/ 技能段落补 `project-sketch`；结构树 `assets/skills` 行、文档索引（若有技能索引行）同步 |
| `AGENTS.md` | `.agents/skills/` 数量 6 → 7（4 个工作技能 + 3 个内容资产副本）；`src/assets/skills` 行补内置技能清单 |
| `docs/README.md` | sketches.md 索引行的描述补「随项目分发的 `project-sketch` 技能」 |
| `docs/roadmap.md` | 本需求行状态推进；头部版本基线 → 0.30.0（顺带修正当前已落后的 0.28.0 → 0.29.0） |
| `docs/changes/0038-project-sketch-skill.md` + `docs/changes/README.md` | 本提案 / 索引行 |
| `package.json` | `version` → 0.30.0 |

## 6. 行为变化

- 创建 / 纳管子页的「技能」清单里多一项 `project-sketch`（**默认不勾选**；默认勾选仍是 `project-status`，行为不变）。
- 勾选后复制计划多 2 个文件（`SKILL.md` + `references/format.md`），零覆盖语义不变；纳管不合并 manifest 的默认不变。
- 本仓 `.agents/skills/` 多一份副本（演示项目口径，不改变插件运行时行为）。
- 被管理项目里 agent 的可用技能多一个（按需加载，不常驻）；插件 GUI 与既有能力**零行为变化**。
- 版本 v0.30.0（内容资产新增，无运行时代码改动）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 契约文本两处描述同一格式（`sketches.md` ↔ 技能 `references/format.md`），日后改契约漏改一处 | agent 按旧格式写 → 编辑器报错 | 同变更维护（改动契约的提案必须同时改技能）；探针抽查技能里出现关键字段名 / 词表锚点；`docs/sketches.md` §8 明确「技能随契约同变更」 |
| 技能被复制进项目后用户 / AI 改过，重新纳管不覆盖（现有零覆盖语义） | 项目内技能是旧版本，不自动升级 | 这是既有技能的既定语义（冲突在预览里可见，可勾选覆盖）；不做自动升级，必要时在技能里写「以项目内副本为准」 |
| `SKILL.md` 越写越长（超过 100 行） | 每次触发加载成本上升 | 细则一律进 `references/`；`pnpm check` / 评审盯行数 |
| 两模板都适用，但 Obsidian 项目的界面概念不同 | 技能对 Obsidian 项目价值偏低 | 内容写成「任意项目内界面示意图」，不绑定 DSH；若价值不够，实施后可改成仅 `dsh-plugin`（只改 catalog 一行） |

## 8. 验证

自动化：

```bash
pnpm check    # 语法 + 产物 + host / client 探针 + 文档闸门 + 台账 + 检索自测
```

- host 探针新增断言（条数以 `node scripts/probe-host.mjs` 输出为准）：catalog 含 `project-sketch`；
  名称 / 说明 / `whenToUse` 非空；按 `dsh-plugin` 过滤可见；`create` 选该技能的计划含
  `skills/project-sketch/SKILL.md` 与 `skills/project-sketch/references/format.md`（且排除缓存规则不变）。
- `node scripts/build-modules.mjs --check` 不受影响（`src/assets/**` 是内容资产，不在代码覆盖口径内）。
- 手动验收（可判定）：
  1. 重启该 profile 的 GUI → 新建项目 → 技能清单出现「界面示意图（project-sketch）」且默认未勾选；
  2. 勾选并创建 → 项目内出现 `.agents/skills/project-sketch/SKILL.md` 与 `references/format.md`；
  3. 在该项目开会话，让 agent「照这份技能画一个带弹窗的列表面板」→ 产出的 JSON 放进
     `.vibe-studio/sketch/`，编辑器打开后**问题面板 0 error**（warning 允许）；
  4. agent 改文件后，编辑器「检查更新」能提示差异（既有能力已覆盖，这里回归即可）。

## 9. 需要你拍板

- [ ] **实现路径**：A（推荐）/ B / C / D。
- [ ] 其余默认值（可只回「按默认」）：
  1. 技能 id / 目录名 `project-sketch`（与 `project-status` / `project-modules` 同族）；
  2. 适用模板：`dsh-plugin` + `obsidian-plugin`（与两个内置技能一致）；
  3. 本仓加同源副本 `.agents/skills/project-sketch/`（演示项目口径）；
  4. 版本 v0.30.0；
  5. 本轮不做 agent 校验工具（路径 C 留作 `R-39` 候选）。

## 10. 实施记录

2026-11-10 按路径 A + 五项默认值实施为 **v0.30.0**，**零 host / client 代码改动**。

**实际改动**

| 文件 | 结果 |
|---|---|
| `src/assets/skills/project-sketch/SKILL.md` | 新建（约 100 行）：何时用 / 找-读-动手 / 协作回路 / 硬规则 / 自检 / 最小样例 / 不写什么 / 指向 `references/format.md` |
| `src/assets/skills/project-sketch/references/format.md` | 新建：顶层文档、六型画面、元素字段、51 role 词表、布局意图、数据、状态、动作、校验清单、错误码、完整样例 |
| `src/assets/skills/catalog.json` | 加 `project-sketch`（`templates: ['dsh-plugin','obsidian-plugin']`，排在 `project-review` 与 `project-status` 之间） |
| `.agents/skills/project-sketch/**` | 与资产同源副本（`diff -r` 一致）；本仓技能目录 6 → 7 |
| `scripts/probe-host.mjs` | §3.6 新增 2 条断言：catalog 含 `project-sketch`（名称 / 说明 / `whenToUse` / 模板）；`dsh-plugin` 创建计划复制 `SKILL.md` + `references/format.md`（排除缓存） |
| `docs/sketches.md` | 头部加技能指针 + 新 §8「与 AI 协作」：回路图、写盘时机、`SKETCH_STALE` 提醒、改契约同变更同步技能 |
| `README.md` | 头部当前版本、结构树、技能索引、版本历史 v0.30.0 |
| `AGENTS.md` | 技能数量 6 → 7、`src/assets/` 与 `.agents/skills/` 地图行补 `project-sketch` |
| `docs/README.md` / `docs/roadmap.md` / `docs/mainline.md` / `docs/structure.md` | 索引描述、R-38 状态、版本基线 0.30.0、资产目录与迁移项 13 |
| `package.json` | `version` 0.30.0 + description 首句补本版本 |

**验证**

- 技能内 2 个完整 JSON 样例用真实校验器（`sketch-contract.js` 经 `new Function` 注入）跑过：`errors=0`；
  `format.md` 的完整样例 1 条 warning（孤立画面之外的预期项无 error）。
- host 探针新增 2 条断言通过（技能目录 / 复制计划）；`pnpm check` 全绿。
- 契约未改，`build-modules --check` 与 `eval-modules` 不受影响（`src/assets/**` 是内容资产，不进代码台账）。
- 技能目录由 host 每次请求实时读取（`operations.project` 里 `loadSkillCatalog`），所以新技能**刷新页面即可出现**，无需重启 GUI；已有项目要装进项目内，走纳管子页勾选「补齐技能」（零覆盖语义不变）。

**与提案的偏差**：无（路径 A + 五项默认值全部照做；未新增 agent 工具）。

**遗留项**：`sketch_validate` 类校验工具保留为 `R-39` 候选（提案 §4 路径 C）；技能文本与 `docs/sketches.md`
是同一契约的两处投影，后续改契约须同变更同步（已在两处互相写明）。
