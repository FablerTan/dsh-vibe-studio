---
status: done             # draft | approved | done | rejected
created: 2026-11-04
approved: 2026-11-04     # 用户选定路径 A + 默认值（纳管 B 加强版）
scope: src/assets/skills, src/host/model, src/host/controller, src/client, scripts, package.json, docs
requires: R-4           # skills catalog（docs/roadmap.md）
issue: 创建 / 纳管页没有 skills 选择，引擎只在 manifest 记一个空数组、从不复制技能目录；纳管到已有 manifest 的项目时也缺合并口径
---

# 0008 skills catalog 与创建 / 纳管接入（R-4）

> 关联需求：[R-4](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 相关提案：[0002](0002-project-anchor-and-scaffold-engine.md)（计划 / 零覆盖执行）、
> [0007](0007-multi-template-engine.md)（模板元数据与 skill 落点）、[0005](0005-adopt-page.md)（纳管子页）。

## 1. 背景与问题

v0.7.1 的 skills 只有「一个字段」：

- `plan.js:187` 把 `input.skills` 原样写进 `vibe-studio.json`，**从不复制任何技能目录**；
- 创建 / 纳管表单都没有 skills 字段（`create-form.js:10` / `adopt-form.js:13`），所以现实里它永远是空数组；
- 参考脚手架（`/Users/fabler/dsh/obsidian-plugin/skills/plugin-scaffold`）的技能模型是：
  技能来源是一个目录（每个含 `SKILL.md` 的子目录即一个技能），安装 = `skills/<name>` 真拷贝
  （排除 `node_modules` 与 `data/cache`）+ `.dsh/skills/<name> -> ../../skills/<name>` 相对链接，
  项目自带 `scripts/check.mjs` 校验链接一致、拒绝缓存目录；
- 用户 2026-11-04 要求：**创建和导入项目时能选择要添加的 skills**。

已拍板的纳管策略（用户 2026-11-04 选 **B 加强版**）：

| 场景 | 默认行为 | 显式勾选「同时合并 manifest.skills」后 |
|---|---|---|
| 纳管目录**没有** `vibe-studio.json` | 写 manifest（`skills` = 本次所选）+ 零覆盖补文件 | 不涉及（本来就是写） |
| 纳管目录**已有** manifest | manifest 保持原样（`skip`），只补技能目录与缺失文件；完成态提示「manifest 未更新」 | manifest 标 `update`，`skills` 取并集；摘要覆盖新 manifest；确认后写入 |
| 已存在的任何文件 | 零覆盖（skip） | 同左 |

## 2. 目标与非目标

**目标**

1. 新增内容资产目录 `src/assets/skills/`：`<skill-id>/SKILL.md`（+ 附属文件）+ `catalog.json`；
   首批从参考脚手架 vendor 4 个技能：`obsidian-docs` / `obsidian-cli` / `project-guide` / `project-review`，
   **排除** `data/cache`（参考脚手架自己也会排除，且其 `check.mjs` 拒绝缓存目录）；
   技能名称 / 说明从 `SKILL.md` frontmatter 读取（不在 catalog 里抄第二份，贴近 INV-1 的单一源精神）；
2. `template.json` 声明技能落点（来自 0007）：
   - `dsh-plugin` → `.agents/skills/<id>/`（本仓惯例）；
   - `obsidian-plugin` → `skills/<id>/` 真拷贝 + `.dsh/skills/<id>` → `../../skills/<id>` 相对链接
     （对齐模板自带的 `check.mjs`）；
3. 计划（`buildPlan`）把选中技能**展开成具体文件**：`plan.files` 增加 `write` / `skip` 条目，
   模板声明了链接的再加 `link` 条目；`digest` 覆盖这些条目（链接目标也计入），保证「预览即执行」；
4. 执行（`applyPlan`）按计划写文件、创建相对符号链接（建链失败 → warning + `degraded`，任务仍完成）；
5. 创建 / 纳管表单增加 skills 多选（选项来自 `GET /projects` 新增的 `skills` 字段，按模板过滤）；
   计划预览里能看到「技能」那一组文件；纳管子页在预览步骤提供「同时合并 manifest.skills」勾选（默认关）；
6. 纳管按 B 加强版实现（见 §1 表）；`vibe-studio.json.skills` 只记录本次安装成功的技能 id（排重、保持顺序）；
7. 路由集合仍 5 条（`GET /projects` 加只读字段，D16 风格）；零外部依赖；产物路径不变。

**非目标**

- 不做技能市场 / 远程下载 / 版本升级；不做技能更新与卸载（只保证「安装缺失」）；
- 不做软链到插件安装目录（换机器 / 升级插件即悬空，违背 D12 自包含）；
- 不改模板机制本身（`template.json` 由 0007 引入；本提案只消费它的 `skills` 字段）；
- 不做仓库级技能（本插件自己的 `.agents/skills/vibe-studio-plan`）同步；
- 不改既有零覆盖语义：已有技能文件一律 skip。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 是 | 「哪些技能可选 / 技能目录怎么装」只由 `src/assets/skills/` + `template.json` + engine 决定；面板只展示 `GET /projects` 的结论，不写名单。 |
| INV-2 双半身单向契约 | 是 | 技能资产与复制全在 host；client 只多选与展示。 |
| INV-3 永不 crash boot | 是 | catalog 缺失 / frontmatter 坏了 → 该技能不出现并记 warning，不阻断创建；建链失败降级。 |
| INV-4 零外部运行时依赖 | 是 | 仅 `node:fs/promises` / `node:path`；技能是文本资产，随 `files` 分发。 |
| INV-5 副作用只在用户点击后 | 是 | `plan` 仍零写入（只读 catalog 与目标目录）；技能文件与 manifest 合并都必须在计划里可见、确认后才落盘；取消即停。 |
| INV-6 长任务不阻塞 | 是 | skills 文件可能上百个，仍走既有 `jobId` + 逐行日志；计划里按目录汇总输出，避免日志爆炸。 |
| INV-7 面板与工具共用 operation 层 | 是 | 技能校验 / 落点在 `buildPlan` 一处；未来 `project_init` 工具复用同一入参形状。 |
| INV-8 文档与代码同变更 | 是 | README（用法 / 版本历史）、`docs/{roadmap,mainline,structure,changes}`、AGENTS.md（assets 目录说明）。 |
| INV-9 先提案后代码 | 是 | 本提案即其产物，**待用户选路**。 |
| INV-10 项目清单单一锚点 | 是（守住） | `skills` 是 manifest 的字段、目录是项目的文件；不新增本机缓存名单。B 加强版只在用户显式勾选时合并 manifest，不改变「manifest 是唯一锚点」。 |
| 红线 R-A ~ R-K | 无 | 未复制规则（R-A）/ 不在 client 读写文件（R-B）/ 未引依赖（R-C）/ 写盘仍只在确认后（R-D）/ 逻辑在 model · controller（R-E）/ 长任务走 jobId（R-F）/ 无两套校验（R-G）/ 跑完整 `pnpm check`（R-H）/ 未换通信模型（R-I）/ 未重启 DSH（R-J）/ 文档只写流程（R-K）。 |

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| A：**资产 + catalog + 复制**（推荐） | `src/assets/skills/**` + `catalog.json`；新增 `src/host/model/skills.js`（frontmatter 解析、展开文件、排除 cache）；`plan.js` 把技能文件并入计划、`digest` 覆盖；`apply.js` 写文件 + 建链接；client 多选 | host 2 个新文件 + 改 plan/apply/operations + client 4–5 个文件 + 探针 | 文件多、计划变长；需处理建链失败与日志上限 | **推荐**：与参考脚手架模型一致，且 skill 增删只动资产目录 |
| B：只复制、不做 catalog（引擎写死名单） | 引擎里硬编码可用技能 id 与说明；client 从固定常量渲染 | 少一个资产文件 | 第二份名单（违反 INV-1）；新增技能要改引擎；无法按模板过滤 | 不推荐 |
| C：软链接到插件资产目录 | 项目里 `skills/<id> -> <插件安装路径>/src/assets/skills/<id>` | 只改 apply | 换机器 / 升级 / 重装插件即悬空；项目不可独立分发（与 D12 精神冲突） | 不推荐 |

> 选路说明：A 把「有哪些技能」交给资产目录，引擎只做通用展开与复制；B 让引擎变成第二份名单；
> C 把项目绑死在插件安装路径上。
> **回退点**：删掉 `src/assets/skills/`、`skills.js` 与表单字段，`plan.files` 回到只有模板文件，
> manifest 的 `skills` 退回空数组（v0.7.1 行为）。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/assets/skills/<skill-id>/**` | 新增：vendor 4 个技能（`obsidian-docs` / `obsidian-cli` / `project-guide` / `project-review`），排除 `node_modules` 与 `data/cache` |
| `src/assets/skills/catalog.json` | 新增：`{ schema, skills: [{ id, templates: [...] }] }`；名称 / 说明从 `SKILL.md` frontmatter 读 |
| `src/assets/skills/README.md` | 新增：来源与许可说明（vendor 自 `obsidian-plugin/skills/plugin-scaffold`，含上游路径与更新方式） |
| `src/host/model/skills.js` | 新增：`loadCatalog` / `readSkillMeta`（frontmatter）/ `expandSkillFiles`（排除 cache）/ `planSkillEntries`（write/skip/link + 链接目标） |
| `src/host/model/plan.js` | 技能文件并入 `plan.files`；模板声明的链接进 `plan.links`；`digestOfPlan` 覆盖 links；`manifest.skills` 记录本次选择；B 加强版：已有 manifest 时默认 `skip`，`mergeManifest` 为真则 `update` 并合并 |
| `src/host/model/apply.js` | 写技能文件（零覆盖、可取消）；建相对符号链接（失败降级 warning）；`manifest update` 分支 |
| `src/host/controller/operations.js` | `projects()` 响应增加 `skills: [{ id, name, description, templates }]`（读 catalog + frontmatter，只读）；`assertRequestShape` 校验 `skills` 数组与 `mergeManifest` 布尔 |
| `src/client/model/projects.js` | 归一化 `skills` 目录 |
| `src/client/model/create-form.js` / `adopt-form.js` | 表单加 `skills: []`；纳管加 `mergeManifest: false`；入参透传 |
| `src/client/view/create-panel.js` / `adopt-panel.js` | skills 多选（按模板过滤）；纳管预览步骤加「同时合并 manifest.skills」勾选 |
| `src/client/model/plan-preview.js` | 计划树支持 `link` 动作与技能分组（展示「技能」节点） |
| `src/client/viewmodel/use-create-wizard.js` / `use-adopt-wizard.js` | `setSkill` / `setMergeManifest` 动作透传 |
| `scripts/probe-host.mjs` | 新增断言：目录列出 4 个技能且按模板过滤；计划含技能文件且无 `data/cache`；`plan` 零写入；`apply` 零覆盖且幂等；`digest` 覆盖技能文件与链接；纳管无 manifest 写 manifest.skills；纳管有 manifest 默认 skip、勾选后 `update` 合并；建链目标为相对路径 |
| `scripts/probe-client.mjs` | 新增断言：多选渲染 / 过滤；plan 与 apply 入参带 `skills`；纳管默认可写 manifest、勾选后才允许合并；预览里出现技能组 |
| `lib/client.js` | 重新拼装 |
| `package.json` / `README.md` / `AGENTS.md` / `docs/**` / `cordis.patch.yml` | 版本、用法、结构、决策、索引、注释同步 |

## 6. 行为变化

- 创建子页 / 纳管子页出现「技能」多选（按模板过滤；默认不选）；计划预览里出现技能文件与链接；
- 纳管子页预览步骤出现「同时合并 manifest.skills」勾选（仅当目标已有 manifest 且所选技能不在其中）；
- `GET /projects` 响应新增 `skills` 字段（只读）；
- `applyPlan` 结果里新增技能统计（写入 / 跳过 / 链接），日志按「技能：N 个文件」汇总一行 + 明细；
- `vibe-studio.json.skills` 记录实际安装的技能 id；
- 生成项目的技能落点按模板：DSH → `.agents/skills/`；Obsidian → `skills/` + `.dsh/skills/` 相对链接；
- 版本：若 0007 已落 v0.8.0，本提案落 **v0.9.0**（同批合版口径见 0007 §9）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 技能资产体积（obsidian-docs 约 1MB） | 插件包变大 | 排除 `data/cache`（预计 < 300K）；必要时再裁 references |
| 上游许可 / 来源不清 | 分发合规风险 | `src/assets/skills/README.md` 记录来源与上游路径；若上游无明确许可，改为只随包提供我们自写技能（拍板项） |
| 符号链接在 Windows 需权限 | `.dsh/skills` 建链失败 | 计划里标 `link`，apply 失败 → warning + `degraded`，任务仍完成；文档说明可跑项目内 `npm run skills:link` 重试 |
| 计划文件数骤增（技能上百个文件） | 预览 / 日志膨胀 | 预览按目录分组折叠；日志按组汇总，明细受 400 行上限（INV-6） |
| 纳管合并 manifest 破坏零覆盖预期 | 用户误以为「永不改 manifest」 | 默认关 + 计划里显式显示 `manifest: update` 与新旧 skills 差异；文档措辞改为「文件零覆盖；manifest 仅在勾选时合并」 |
| 技能 id 与目录名不一致 | 记录与落点对不上 | 以目录名为 id（`SKILL.md` frontmatter 的 `name` 只作展示）；探针断言 |

## 8. 验证

自动化（实施后必须全绿）：

```bash
pnpm check                               # 语法 + 拼装 + host / client 探针 + 文档闸门
node scripts/build-client.mjs --check    # 产物与源码一致
```

- host 探针（预期总数实施时回填）：目录按模板过滤；计划含技能文件、不含 `data/cache`、不含 `node_modules`；
  `plan` 前后目标目录零变化；`apply` 后技能文件齐、重复 apply 幂等；`digest` 变化能触发 `PLAN_STALE`；
  纳管无 manifest → manifest.skills 写入；纳管有 manifest → 默认 skip（manifest 字节不变），勾选后 update 且 skills 为并集；
  `.dsh/skills/<id>` 链接目标为 `../../skills/<id>`；
- client 探针：多选按模板过滤、入参带 skills、纳管勾选前后入参差异、预览技能组渲染。

实机（需要用户重启该 profile 的 GUI，本机不自行重启，红线 R-J）：

1. 新建项目（Obsidian 模板）→ 勾选 2 个技能 → 计划预览：出现技能文件与 `link` 动作 → 确认执行；
2. 检查目标目录：`skills/<id>/` 为真实目录、`.dsh/skills/<id>` 为 `../../skills/<id>` 链接、
   `vibe-studio.json.skills` 含这 2 个 id；`ls -l` 确认链接非绝对路径；
3. 在生成项目里跑 `npm install && npm run check`（可选）：skills 链接一致性通过；
4. 纳管一个已有 manifest 的目录 → 选 1 个技能 → 默认预览：manifest 显示 skip → 执行后 manifest 字节不变，
   完成态提示「manifest 未更新」；再勾选合并 → 预览显示 `manifest: update` → 执行后 skills 为并集。

验收标准（可判定）：第 2 步链接目标字符串等于 `../../skills/<id>`；纳管默认执行后 `vibe-studio.json` 内容与执行前**逐字节一致**；
勾选合并后 skills 并集正确；`pnpm check` 全绿。

## 9. 需要你拍板

- [ ] 实现路径：**A（资产 + catalog + 复制）** 为推荐；B / C 请说明理由。
- [ ] 首批 vendor 技能清单：`obsidian-docs` / `obsidian-cli` / `project-guide` / `project-review`
  （是否全部要；`obsidian-docs` 体积最大）。
- [ ] 上游许可：这批技能来自 `obsidian-plugin/skills/plugin-scaffold/resources/skills/`，
  是否确认可随本插件分发（决定是否保留 vendor 或改为自写技能）。
- [ ] `dsh-plugin` 模板首批可选技能：当前仓库只有 `vibe-studio-plan` 一个技能，且它是本插件的计划模式技能，
  是否把它也纳入 catalog（推荐：暂不，等有通用技能再加）。
- [ ] 纳管勾选文案与默认值：默认关、文案「同时合并 manifest.skills（默认不改 manifest）」。
- [ ] 版本口径：0008 落 v0.9.0，或与 0007 合并为 v0.8.0。

## 10. 实施记录

（2026-11-04，用户选路径 A + 默认值（纳管 B 加强版）后实施；v0.9.0）

- **资产**：新增 `src/assets/skills/`（vendor 4 个 Obsidian 技能：`obsidian-docs` / `obsidian-cli` /
  `project-guide` / `project-review`，排除 `data/cache` 与 `node_modules`；`obsidian-docs` 保留
  `data/index-*.json` 检索索引）+ `catalog.json`（id + 适用模板）+ `README.md`（来源与更新方式）。
- **engine**：新增 `src/host/model/skills.js`（技能目录扫描 / frontmatter 解析 / 文件展开 / 目标路径拼接）；
  `plan.js` 把所选技能展开进 `files`、生成 `links`（`.dsh/skills/<id> -> ../../skills/<id>`，DSH 模板落
  `.agents/skills/` 无链接），`digest` 覆盖技能文件与链接；`manifest.action` 增加 `update`（仅显式
  `mergeManifest` 且并集变化时），默认 `skip` 并给警告；`apply.js` 零覆盖复制、建相对链接（失败降级）、
  `update` 时走 `writeManifestForce`；`operations.projects()` 返回 `skills`；`GET /project` 接受
  `template` / `skills` / `mergeManifest`（D20）。
- **client**：`projects.js` 归一化 `skills` + `filterSkillsForTemplate`；创建 / 纳管表单加 `skills`
  （纳管加 `mergeManifest`）；`components.js` 新增 `SkillPicker` / `manifestSummaryOf`；计划预览支持
  `link` 动作与技能 / 链接统计；纳管预览在已管理项目上出现合并开关，切换即重新生成预览；wizard 新增
  `toggleSkill` / `setMergeManifest`；`app.js` 下发技能目录。
- **验证**：`pnpm check` 全绿——host 44 项（新增：技能目录、技能文件与链接、排除缓存、plan 零写入、
  apply 落盘 / 相对链接、重复纳管全 skip、勾选合并 update 并合并、默认 skip + 警告、摘要随技能变化、
  未知技能 / 形状错误 400、纳管预览带技能）、client 73 项（新增：skills 归一化与过滤、技能多选渲染、
  plan / apply 入参带 skills、纳管预览 URL 带参数、合并开关重生成预览、预览显示技能与链接行）断言；
  `build-client.mjs --check` 一致。
- **偏差**：无功能偏差；实现取舍——(1) 技能目录额外保留 `data/index-*.json`（约 0.9 MB），只排除
  `data/cache`；(2) `installSkills` = 已声明技能 ∪ 本次所选（纳管时补齐历史技能文件，零覆盖）；
  (3) 纳管合并开关切换 = 重新请求 `GET /project`（只读），保证预览摘要与执行一致。
- **遗留项**：实机验收（用户重启该 profile 的 GUI 后按 §8 走）；上游技能许可确认（见 §9）；技能更新 / 卸载。
