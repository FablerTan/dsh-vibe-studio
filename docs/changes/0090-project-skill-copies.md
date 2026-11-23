---
status: done           # draft | approved | done | rejected
created: 2026-11-23
approved: 2026-11-23    # 用户选路 A，其余按推荐；第 3 项改为三模板统一 .agents
scope: src/assets/skills, src/assets/templates, src/host/kernel, src/host/capabilities/projects, src/client/capabilities/projects, scripts, docs
requires: R-91
summary: 技能回到「插件复制进项目 + 面板管理」：项目副本即发放事实、退役直发 provider、基础技能带版本，项目改动标 <项目 id>+<基线版本>
issue: 技能由模板全量直发，项目无法增减或修改；需要基础库 + 项目副本 + 管理面板 + 版本标记
---

# 0090 技能回到项目副本 + 按项目管理（版本化）

> 关联需求：[R-91](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 取代关系：本提案**反转** [0060](0060-skills-via-provider.md)（D48，v0.49.0「插件直发、项目不落副本」）；
> 批准后追加一条决策（`D78`：副本即事实），并在 D48 行标注「已由 D78 取代」。

## 1. 背景与问题

现状（v0.49.0 / [0060](0060-skills-via-provider.md) / D48）：插件在 `apply()` 里向宿主技能注册表注册 provider，
按会话 cwd 向上找 `vibe-studio.json`，再按 `manifest.template` + `catalog.json` 的映射**全量直发**技能；
`manifest.skills` 只是一份声明，**不参与发放**（`src/host/kernel/skills-provider.js:176-200`）。
面板里的「已装技能」同样是按模板推导，不读声明（`src/host/capabilities/projects/controller/operations.js:168-179`）。
本仓自己就是反例：`vibe-studio.json:5-7` 只声明 2 个技能，会话里却收到整套技能。

用户 2026-11-23 的诉求（本轮计划模式原话要点）：

1. 每个项目的技能细节需求可能不同，当前「模板一刀切全量直发」不够用；
2. 做一个 **skills 管理功能**，用户可以自由管理项目需要的技能，插件只提供**基础**技能；
3. 给技能加一个**版本属性**；项目因细节需要修改某个技能时，把版本改成「**项目名 + 版本**」。

为什么不能「副本 + 直发 provider 并存」：宿主文件系统 provider 会扫描项目根的 `.agents/skills`
（`skill-filesystem/src/index.ts:37,257-258`，rank 200）与 `.dsh/skills`（rank 100）；而插件 provider 的 rank 是 150
（`src/host/kernel/skills-provider.js:24`）。同名技能**低 rank 胜**（宿主 registry `packages/skill/skill/src/index.ts:81`）。
只要直发 provider 还在，项目副本就永远被它压住——**「副本即事实」与「直发」互斥，必须二选一**。

也不能简单回到「复制 + 零覆盖」：D48 之前正是这样，存量项目复制完就永不更新。本次的解法不是自动同步，
而是把「更新」变成**显式动作**：副本带版本、面板看得见落后、点一下才覆盖，并用内容摘要挡住并发与手改。

## 2. 目标与非目标

- 目标：
  1. **基础库** = `src/assets/skills/**`；每个基础技能的 `SKILL.md` 带 `version`（全部从 `1.0.0` 起）。
  2. **三个模板统一 copy 且统一落点 `.agents/skills`**：`dsh-plugin` / `xcode-app` 由 `provider` 改为 `copy`；
     Obsidian 由 `skills/` + `.dsh/skills` 链接改为 `.agents/skills`（不再产出发现链接）；技能只在创建 / 纳管计划里复制，之后由技能区块管理。
  3. **项目副本即发放事实**；退役插件直发 provider 与 `skills.mode = provider` 分支（宿主文件系统 provider 负责加载副本）。
  4. 项目详情「设置」弹层新增**技能（本项目）**区块：安装 / 更新 / 重置 / 删除 / 标记为定制 + 版本与状态展示。
  5. **版本属性**（语法见 §6.2）只做追溯与漂移提示，**不参与优先级**；优先级只由「副本是否存在」决定。
- 非目标：
  - 不做面板内技能正文编辑器（Q1 已确认：管理的是「用哪些、哪些被改过」，正文交给会话 / 编辑器）。
  - 不做跨项目批量更新、技能市场、远程技能源、历史版本回滚（只能重置为当前基础库版本）。
  - 不接管宿主级 `.dsh/skills` 的同名技能（rank 100 会赢过项目副本），只做只读提示。
  - 不写 `vibe-studio.json`：`manifest.skills` 仍是创建时的声明，面板不改写它（实际以副本为准）。
  - 不动 `.vibe-studio` 的其它文件（status / modules / mcp / sketch）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 是（须守住） | 技能清单仍只来自 `catalog.json` + 模板元数据；名称 / 说明 / **版本**只从 `SKILL.md` frontmatter 读，不在 catalog 抄第二份；状态判定只在 host 一份实现，面板只渲染读面结论。 |
| INV-2 双半身单向契约 | 否 | client 只经既有 HTTP 信封取状态 / 发动作；host 只用 `node:` 内置模块。 |
| INV-3 永不 crash boot | 是 | 退役 provider 后 `skills` 服务不再被注入；技能区块读面失败 / 目录不可读只给 `skillsError`，不阻断项目详情；写动作失败走统一错误信封。 |
| INV-4 零外部运行时依赖 | 否 | 无新增依赖；复制 / 摘要只用 `node:fs` + `node:crypto`。 |
| INV-5 副作用只在用户点击后 | **是（新增例外）** | 新增可写面：模板声明的技能落点（`<dir>/<id>/`，Obsidian 另含 `.dsh/skills/<id>` 链接）。只在用户点「安装 / 更新 / 重置 / 删除」时写；删除 / 重置需二次确认；写入带内容摘要乐观并发。批准后写入 mainline INV-5 例外段并记 D78。 |
| INV-6 长任务不阻塞 | 否（短写） | 单个技能目录复制 / 删除是同步短写（最大技能不足 1 MB），不进 job 表；后续若做「全部项目批量更新」再走 job。 |
| INV-7 面板与工具共用 operation 层 | 是 | 技能读面与写动作都落在 `projects` 的 operations；本期不加 agent 工具，但形状可供将来工具复用。 |
| INV-8 文档与代码同变更 | 是 | 同变更更新 README 版本历史 / AGENTS §0 / `docs/dev-loop-skills.md` / `src/assets/skills/README.md` / roadmap / decisions / structure / 台账与产物。 |
| INV-9 先提案后代码 | 是 | 本提案即产物；批准后才动代码。 |
| 红线 R-A ~ R-J | 无 | 无面板复制规则（R-A）、无 client 读写文件（R-B）、无新依赖（R-C）、无后台静默写（R-D，全部点击触发）、UI 不堆入口（R-E）、不阻塞（R-F）、单一 operation（R-G）、走 `pnpm check`（R-H）、本提案即 R-I、不 kill/重启 DSH（R-J，交付说明标注需重启 profile）。 |

## 4. 实现路径调研（≥ 2 条，先问用户选哪条）

### 路径 A（推荐）：副本即事实，退役直发 provider

- 模板全部 `copy`；创建 / 纳管计划把所选技能复制进项目（`SKILL.md` 原样带 `version`）。
- 删除 `installSkillsProvider` 装配与 `src/host/kernel/skills-provider.js`（`parseFrontmatter` / `stripFrontmatter` 迁到 projects 的 model，
  台账单元随之改写）；宿主文件系统 provider 从项目根加载副本。
- 技能区块：读面返回「基础库 + 副本 + 状态 + 摘要」；写动作 = 安装 / 更新 / 重置 / 删除 / 标记定制。
- 代价：老项目升级后暂时没有副本（需要一次「安装默认集合」）；技能正文变更不再随插件自动生效，需要按项目管理更新。
- 风险：副本会漂移——这正是本次要管理的对象；有版本 + 状态 + 手动更新兜住。

### 路径 B：副本为事实，但保留 provider 做「未安装兜底」（过渡一版）

- 模板同样全 `copy`；provider 保留，但 rank 调到 250（低于 project-agents 200），且**仅当项目落点里没有任何技能副本时**才按模板发放。
- 好处：老项目升级后无感；无 git 项目 / 子目录 cwd 也能拿到技能。
- 代价：多一条隐式模式（「有副本」与「无副本」两套口径），用户无法从界面判断为什么某个技能关不掉；
  代码、探针、文档都要多维护一条路径，且与「自由管理」语义冲突（完全停用技能必须把所有副本删光才成立）。
- 结论：可作为 A 的临时桥（发一版后删），不建议作为终态。

### 路径 C：副本 + `.vibe-studio/skills.json` 声明清单

- 副本之外再加一份声明（应装哪些 / 记录安装时的版本与摘要），面板维护声明并与磁盘 reconcile。
- 好处：手改但忘改版本时，摘要能判出来；可以「删文件但记得应装」。
- 代价：同一个事实出现两处真相；新增一个可写文件与一条 INV-5 例外；与仓库「项目文件即事实」的既有哲学（D30 / D34 / D46）不一致。
- 结论：本期不做；若之后「忘改版本导致更新覆盖手改」真的高频，再按此升级（版本仍在 `SKILL.md`，json 只存摘要）。

| 路径 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|
| A | 模板 2 处、删 1 个 kernel 文件 + 迁 2 个纯函数、projects model / controller / 面板 / 探针 | 老项目需一次安装；副本漂移由管理功能兜住 | **推荐** |
| B | A + 保留 provider（rank 250 + 空副本门控） | 隐式模式、双口径、探针翻倍 | 只作过渡 |
| C | A + 新 `.vibe-studio/skills.json` 与额外写路径 | 双真相、例外再扩大 | 本期不做 |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/assets/skills/*/SKILL.md`（全部基础技能） | frontmatter 加 `version: 1.0.0`；正文不动 |
| `src/assets/skills/README.md` | 说明「基础库 + 版本 + 项目副本」口径与版本规则 |
| `src/assets/templates/dsh-plugin/template.json`、`src/assets/templates/xcode-app/template.json` | `skills.mode` 由 `provider` 改为 `copy`（落点仍为 `.agents/skills`） |
| `src/assets/templates/obsidian-plugin/template.json` | 落点由 `skills/` 改为 `.agents/skills`，删除 `linkDir` / `linkTarget`（不再建 `.dsh/skills` 链接） |
| `src/assets/templates/obsidian-plugin/skills/README.md` | 随统一落点迁移 / 退役（新项目不再有 `skills/` 目录） |
| `src/host/kernel/skills-provider.js` | 退役（删除）；`parseFrontmatter` / `stripFrontmatter` 迁到 `src/host/capabilities/projects/model/skill-text.js` |
| `src/index.js` | 摘掉 `installSkillsProvider` 装配与相关 import / disposer |
| `src/host/capabilities/projects/model/skills.js` | 基础库条目加 `version`；新增「副本状态 + 内容摘要」计算（synced / outdated / modified / foreign / unverified / missing）与复制 / 删除的纯函数 |
| `src/host/capabilities/projects/model/skill-ops.js`（新） | 安装 / 更新 / 重置 / 删除 / 标记定制的落盘实现（路径白名单、摘要守卫、Obsidian 链接处理） |
| `src/host/capabilities/projects/controller/operations.js` | `skillsStateOf` 改为 copy 口径 + 版本状态；新增 `projectSkillSync`（写动作）；读面 `projectSkills` 同步扩展 |
| `src/host/capabilities/projects/controller/handlers.js`、`index.js` | 新写路由 `POST /operations/skills`；错误码表加 `SKILL_EXISTS` / `SKILL_STALE` / `SKILL_LOCAL_CHANGED`（409）与 `SKILL_DIR_INVALID` |
| `src/host/capabilities/projects/model/plan.js`、`template.js` | 去掉 `mode: provider` 分支（模板全 copy）；`skillsMode` 变量文案随之收口 |
| `src/client/capabilities/projects/view/skills-section.js`（新） | 技能区块：清单 / 版本 / 状态 / 动作 / 二次确认 / 空态与错误态 |
| `src/client/capabilities/projects/viewmodel/use-project-skills.js`（新） | 读面轮询一次 + 动作提交 + 重新拉详情 |
| `src/client/capabilities/projects/view/workspace-panel.js` | 设置弹层在 MCP 区块之后挂 `SkillsSection` |
| `src/client/capabilities/projects/model/project-detail.js` | `normalizeSkillsState` 扩版本 / 状态 / 摘要字段（白名单） |
| `src/client/capabilities/projects/model/projects.js`、`app.js` | 基础库条目透传 `version`；创建默认勾选改为模板映射全集（见 §9 拍板） |
| `scripts/build-client.mjs` | 登记 2 个新 client 文件 |
| `scripts/probe-host.mjs` | 删 provider 断言；加 copy / 版本 / 状态 / 摘要守卫 / 越界 / 链接删除断言 |
| `scripts/probe-client.mjs` | 加技能区块四态与动作断言 |
| `docs/modules/units/*.json`、`docs/modules/index.json`、`.vibe-studio/modules.json` | 台账随文件增删更新（`--emit-index` / `--emit-project`） |
| `docs/mainline.md` | INV-5 新例外（批准后）；§1 状态一句话 |
| `docs/decisions.md` | 追加 `D78`（副本即事实，取代 D48）；D48 行标注被取代 |
| `docs/structure.md` | kernel 技能文件退役 / 新 model 文件登记 |
| `AGENTS.md` | §0 的 `src/assets/`、`.agents/skills/` 两行口径改写（不再是「项目内不是技能落点」） |
| `docs/dev-loop-skills.md` | 技能改动的发布步骤：改基础库 → bump 版本 → 各项目按需更新副本 |
| `README.md` | 版本历史 + 结构树 + 文档索引（实施时） |
| 本仓 `.agents/skills/**` | 实施后用面板 / 一次性脚本安装本仓自用副本（自举，随项目入库） |

## 6. 行为变化

### 6.1 用户可见

- 创建 / 纳管时技能会被**真的复制**进项目（不再只是声明）；纳管已有 manifest 的项目仍保持「manifest 默认不改」。
- 项目详情 → 设置 → **技能（本项目）**：看到基础库全部技能、当前副本、版本与状态；可安装 / 更新 / 重置 / 删除 / 标记定制。
- 老项目升级后默认没有副本：区块顶部提供「安装模板默认集合」，点一次补齐（不自动写，INV-5）。
- 老 Obsidian 项目会同时存在旧 `skills/` 副本与 `.dsh/skills` 链接（宿主 rank 100，会压过 `.agents/skills`）：
  读面检测到这种遗留只给提示，不自动删除；用户清理后以 `.agents` 副本为准。
- 删除副本 = 停用技能；宿主文件系统 provider 的 watcher 让正文改动无需重启即可被下一次技能加载读到。
- 面板里的「插件事实」仍显示 `manifest.skills`，但会补一句「实际以技能区块的副本为准」。

### 6.2 版本规则

```
基础库：version: 1.4.0                      # <major>.<minor>.<patch>
项目副本未改：与基础库一致（原样复制）
项目副本已改：version: dsh-video-studio+1.4.0   # <manifest.id>+<基线版本>
```

- 解析：`^([a-z0-9][a-z0-9-]*)\+(\d+\.\d+\.\d+)$`；前半段 = `manifest.id` 时是**本项目定制**；
  前半段是别的 id → 视为**外来副本**（只提示）；两段都不匹配 → **版本不可识别**（不阻断加载，只在面板提示）。
- 状态：`missing`（无副本）/ `synced`（版本与内容都对得上）/ `outdated`（副本是基线版，基础库已升版）/
  `modified`（本项目定制）/ `foreign` / `unverified`（版本相同但内容不同——多半是改完忘了改版本）。
- **版本不参与 rank**：不能让「把版本号写大」变成覆盖优先级，否则等于第二套权限。
- 版本推进：基础库改行为 → bump 版本；项目改副本 → 用户 / AI 把版本改成 `<项目 id>+<基线>`；
  面板提供「标记为定制」按钮替用户改这一行（避免手滑）。

### 6.3 发放路径

- 退役 provider 后，技能只由宿主文件系统 provider 加载：三个模板统一读项目根 `.agents/skills`（rank 200）。
- 宿主按 `cwd` 向上找 `.git` 定项目根（`skill-filesystem/src/index.ts:960`），所以项目根 / 子目录 / linked worktree 都能找到；
  **已知限制**：非 git 管理、且会话 cwd 在项目子目录的项目，宿主找不到项目根 → 技能不可见（写进文档；必要时后续用路径 B 兜底）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚 / 缓解 |
|---|---|---|
| 升级后老项目没有副本 | 会话技能短暂缺失 | 区块「一键安装」+ 发版说明；回滚 = `git revert` 本次改动（模板回 provider、恢复 provider 装配） |
| 副本漂移（基础库升版不自动同步） | 各项目停在旧版本 | 版本 + 状态提示 + 手动更新；批量更新后置 |
| 改正文但忘改版本 | 「更新」会覆盖手改 | 更新前展示差异摘要并要求确认；`unverified` 状态单独警告；契约写进 `skills/README.md` |
| 大技能（数百 KB 的 references）进项目 | 仓库体积 | 默认只装模板映射集合，不默认全装；README 说明可只装需要的 |
| 老 Obsidian 项目遗留 `skills/` + `.dsh/skills` 链接 | 旧链接 rank 100 压过 `.agents` 副本，看起来「管理不生效」 | 读面检测并提示清理；不自动删除（INV-5 最小写面） |
| 两个面板并发写同一技能 | 后写覆盖先写 | 读面给内容摘要，写动作带摘要；不匹配 → 409 `SKILL_STALE` |
| 非 git 项目 + 子目录 cwd | 技能加载不到 | 文档写明；必要时下一版启用路径 B 的兜底 provider |

## 8. 验证

- `pnpm check` 全绿（拼装 / 语法 / 双探针 / 文档配对与索引 / 台账 / 检索 / 工作流探针）。
- host 断言（定性清单，条数以脚本输出为准）：
  1. 三个模板都是 copy；创建计划包含 `<skills.dir>/<id>/SKILL.md` 且正文 `version` 等于基础库版本；
  2. `skillsState` 返回基础库 + 副本 + 状态（六态各一例）；`installed` 仍按磁盘事实；
  3. 安装写入全部文件（含 `references/`），重复安装无确认 → 409 `SKILL_EXISTS`；
  4. 摘要不匹配 → 409 `SKILL_STALE`；已定制副本更新 → 409 `SKILL_LOCAL_CHANGED`，只能「重置」；
  5. 删除只删 `<skills.dir>/<id>/`（不碰遗留 `.dsh/skills` 与 `skills/`，读面单独提示）；非法 id / 越界路径被拒；
  6. 装配后假技能注册表里**没有** `dsh-vibe-studio` provider。
- client 断言：区块四态（未安装 / 已同步 / 可更新 / 已定制）、动作发请求与参数、取消不写、错误文案。
- 实机（需重启该 profile 的 GUI）：项目设置 → 技能 → 安装 `project-status` → 项目内出现 `.agents/skills/project-status/SKILL.md`；
  开新会话，技能表里出现该技能；改副本正文 → 新会话读到新正文（宿主 watcher）；删除后技能表消失。
- 验收标准（可判定）：未改动副本与基础库逐字节一致；版本字段可被解析成六种状态之一；
  删除后副本目录不存在（遗留 `.dsh/skills` 不动，只在读面提示）；`git status` 只出现预期文件。

## 9. 需要你拍板

- [x] 2026-11-23 用户选 **路径 A**（副本即事实，退役直发 provider）；B 只作过渡、C 本期不做。
- [x] 新建项目默认勾选 = **模板映射的全集**（与今天实际生效集合一致），用户仍可取消。
- [x] **三模板统一到 `.agents/skills`**（用户指定，覆盖原推荐：Obsidian 不再用 `skills/` + `.dsh/skills` 链接）。
- [x] 版本前半段用 `manifest.id`（稳定 kebab）。
- [x] 「标记为定制」按钮本期要：替用户把版本改成 `<manifest.id>+<基线>`。
- [x] 老项目「一键安装模板默认集合」放在技能区块顶部。

## 10. 实施记录

（v0.82.0，2026-11-23 落地；与提案的偏差见下。）

- **路径**：按用户选路 A 实施（副本即事实、退役直发 provider）；第 3 项按用户指定改为三模板统一 `.agents/skills`。
- **资产**：15 个基础技能 `SKILL.md` 加 `version: 1.0.0`；三个 `template.json` 改 `copy`（Obsidian 删 `linkDir` / `linkTarget`）。
  Obsidian 模板的 `scripts/link-skills.mjs`、`skills:link` 脚本、`skills/README.md` 与 check 里的链接断言一并退役，
  `AGENTS.md.tpl` / `README.md` / `docs/architecture.md` 口径改为 `.agents/skills`。
- **host**：删除 `src/host/kernel/skills-provider.js`（frontmatter 解析迁 `model/skill-text.js`）；新增 `model/skill-ops.js`
  （install / update / delete / mark，零覆盖 + 摘要并发 + 路径白名单）；`model/skills.js` 加版本解析、内容摘要、副本状态与
  旧口径遗留检测；`operations.js` 的 `skillsStateOf` 改 copy 口径并新增 `projectSkillSync`；新增写路由
  `POST /projects/operations/skills`（install / update / reset / delete / mark / install-defaults）与 7 个 `SKILL_*` 错误码。
- **client**：新增 `model/skill-state.js` / `model/skill-sync.js` / `viewmodel/use-project-skills.js` / `view/skills-section.js`，
  设置弹层在 MCP 区块后挂技能区块；`normalizeSkillsState` 扩版本 / 状态 / 摘要 / legacy；创建默认勾选改为模板映射全集，
  切模板时按新模板重算（`useCreateWizard.setTemplate`）。
- **与提案的偏差**：① 未给 `projectSkillSync` 单独做 job（短写同步，符合 INV-6 口径）；② `projectSkills`（`/` 检索）只列
  **已安装副本**，不再按模板推导（副本即事实）；③ 技能主文件行数断言改按正文计——`version` 属 frontmatter 元数据，
  不占「≤ 100 行」的提示词预算；④ 本仓 `.agents/skills/` 自举副本随本次提交（见下一条）。
- **遗留**：跨项目批量更新、更新前 diff 预览、旧 Obsidian 项目的一键迁移都未做（提案 §2 非目标）；
  非 git 项目 + 子目录 cwd 仍受宿主 `findProjectRoot` 限制（提案 §6.3 已知限制）。
