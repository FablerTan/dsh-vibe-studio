---
status: approved
created: 2026-11-30
approved: 2026-11-30
scope: src/host/capabilities/projects, src/host/capabilities/skills, src/client/capabilities/skills, src/index.js, scripts, docs
requires: R-110
summary: 技能能力脱离「被管理项目」：技能落点放宽到任意目录（有 manifest 走模板落点，否则 .agents/skills），四态 / 链接 / agent 工具 / 回写提示词段都对任意目录可用，中央库与版本机制不变。
issue: 技能库的库面本来与项目无关，但落点解析、四态发放与 agent 回写都要求合法 vibe-studio.json，导致非纳管仓库用不了技能库。
---

# 0108 技能能力脱离「被管理项目」

> 关联需求：[R-110](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> · 机制基线：[skills-library.md](../skills-library.md) · 前作：[0105](0105-skills-library.md)（`done`）、[0107](0107-skill-writeback-git-hook.md)（`done`）
> · 决策：[D93](../decisions.md)（本提案修订第 2 条门控）、[D96](../decisions.md)

## 1. 背景与问题

技能能力（R-107 / v0.99.0 ~ v0.100.0）现在已经分两层：

- **库面**：技能清单 / 正文与子文件 / 版本 / 恢复 / 模板归属 / 种子导入。只认 `contentRoot`，
  与「是不是被管理项目」无关（`src/host/capabilities/skills/controller/operations.js:221-238`）；
  技能页左侧本来就是中央库 + 种子（`src/client/capabilities/skills/view/skills-page.js:1-10`）。
- **项目面**：四态 / 链接 / 转换 / 批量迁移 / agent 工具 / 回写校验 / 提交钩子。**全部要求合法
  `vibe-studio.json`**，落点还要从模板元数据 `skills.dir` 取。

卡点有四处（都是组合根注入的 `projectTargetOf` / `projectsOf`）：

1. **落点解析**：`projectSkillTarget` 找不到 manifest 直接 `SKILL_PROJECT_NOT_FOUND`
   （`src/host/capabilities/projects/controller/operations.js:261-291`）；且 `inspectProject` 只读目标目录本身
   （`src/host/capabilities/projects/model/discover.js`），会话 cwd 在子目录时技能工具直接不可见
   （`agentCwdOf` 原样返回 cwd，`src/host/kernel/session.js:49-71`）。
2. **四态与发放**：`project-links.js` 本身只碰文件系统，落点由注入的 project 给 —— 实现上「任意目录」
   只差一个 resolver，页面却只列被管理项目（`src/client/capabilities/skills/view/skill-projects.js:82-121`）。
3. **agent 工具**：`agentVisible` → `agentContextOf` → `projectOf(cwd)`
   （`src/host/capabilities/skills/controller/operations.js:491-501`、`:200-217`）。
4. **回写校验**：`eligibleOf(cwd)` → `projectTargetOf(cwd)` + 读项目四态
   （`src/host/capabilities/skills/controller/skill-guard.js:173-195`）；标记本身只依赖 cwd 所属 git 仓。
   钩子安装也只挂在创建 / 纳管流程（`projects/model/apply.js`），非纳管目录只能手跑
   `templates/*/scripts/install-hooks.sh`。

用户诉求：「我想让 skills 管理功能不再局限于本项目插件管理的项目，将这个功能拆分出来会不会更好一点」。
本轮判断（已与用户对齐）：**不拆成独立插件**——`capability-architecture.md:202-213` 的五条拆分阈值里
技能只可能命中「要被复用」一条，唯一消费者就是本插件；拆包要复制 kernel 或再造共享包，还得先把中央库根
`<DSH_HOME>/vibe-studio/skills/` 迁成中性路径；而且拆包不解决「非纳管目录用不了」——那是 manifest 硬门，
不是包边界。正确拆法是**包内把「项目」抽象成「技能落点目录」**；解耦之后哪天出现第二个消费者，要搬的
正好是「库面 + resolver」，不会更贵。

## 2. 目标与非目标

### 目标

1. **落点解析放宽**：技能落点 = 任意目录。有 `vibe-studio.json` → 走模板 `skills.dir`（现状不变）；
   没有 manifest → 认 `<root>/.agents/skills`（存在即用；不存在时安装动作按需建目录）。
   `path` 允许是会话 cwd / 子目录：先上溯找 manifest（有界 32 层），找不到再用最近的 git 根或 cwd 本身。
2. **四态发放对任意目录可用**：技能页「项目」tab 增加「任意目录」区块（输入路径 → 四态 → 安装 / 移除 /
   转链接 / 转副本），动作复用现有 `link` / `unlink` / `convert` operations 与四态判定。
3. **agent 工具与回写提示词段按落点判定**：`agentVisible` / `eligibleOf` 不再要求 manifest，只要求
   「cwd 能解析出技能落点，且落点里至少一个 `linked`」。
4. **文档 / 决策同步**：`skills-library.md` §4 / §6 / §6.1、`mainline.md` 的 INV-5 例外措辞、
   D93 第 2 条门控修订 + 新决策（技能落点口径）。

### 非目标

- **不拆包**（判据与将来路标见 §4 末尾）。
- 不改「被管理项目」的判定（INV-10）：`vibe-studio.json` 仍是唯一锚点，任意目录只是**技能落点**，
  不因此进入项目清单、不写 manifest、不参与工作台 / 任务派单。
- 不改库面 / 版本 / 文件树 / 恢复语义；不改 `copy` 存量口径与迁移策略。
- 不给任意目录推广提交钩子（R-111 / [0109](0109-prompt-only-skill-writeback.md) 起回写只靠提示词段，
  钩子只跑项目自带检查）。
- 不做跨机器同步 / 技能市场 / 全局（无项目）技能落点。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 是（收窄） | 落点判定仍只有一处：模板 `skills.dir` 仍由 projects 的模板引擎读，skills 只用注入结果；skills 不复制模板解析 |
| INV-2 双半身单向契约 | 否 | client 只经路由 + 注入；host 只 `node:`；能力之间零 import（`targetOf` 由组合根注入） |
| INV-3 永不 crash boot | 是 | 落点不可解析给稳定错误码；缺 `webServer` / 缺 projects 时技能能力照常装配、工具静默不注册 |
| INV-4 零外部运行时依赖 | 否 | 只用 `node:fs` / `node:path` 与模板资产 |
| INV-5 副作用只在用户点击后 | 是（新增写盘点） | 新增：任意目录的 `.agents/skills/`（mkdir + 软链接），只在用户点击后发生；取消 = 停手，已写文件逐行回报（沿用现状） |
| INV-6 长任务不阻塞 | 否 | 都是小文件同步动作，无长任务 |
| INV-7 面板与工具共用 operation 层 | 是（沿用） | 页面与工具共用 `link` / `unlink` / `convert` / 新落点 resolver；不新增第二套判定 |
| INV-8 文档与代码同变更 | 是 | 见 §5 文档清单 |
| INV-9 先提案后代码 | 是 | 本提案即产物 |
| 红线 R-A ~ R-J | 无 | 不复制脚手架规则；不在 client 跑 fs；不引依赖；无后台静默写盘；无大重构 |

唯一需要修订的硬约束表述：`mainline.md` INV-5 的 R-107 例外写「被管理项目会话可通过 `vibe_skill_write`
写已链接技能」——改成「会话 cwd 落在技能落点目录（被管理项目，或任意含 `.agents/skills` 的目录）」。

## 4. 实现路径调研

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）放宽落点解析** | `projects/controller/operations.js:261-291` 的 `projectSkillTarget` 改成「技能落点解析」：manifest 可选、默认 `.agents/skills`、cwd 上溯；skills 侧继续经注入调用，错误码新增 `SKILL_TARGET_NOT_FOUND`；client 加「任意目录」区块 | projects 1 个函数 + 一个小工具；skills 的 `projectOf` / `agentContextOf` / `eligibleOf` 文案与判定；client 3 个文件；探针 | 模板落点知识仍只有一份；改动集中。代价：projects 能力语义变宽（「项目」→「落点」），文档要写清「落点解析 ≠ 纳管判定」，避免 INV-10 被误读 | 推荐 |
| **B 抽 kernel `skill-target`** | 新建 `src/host/kernel/skill-target.js`，把「manifest / 模板 `skills.dir` / 默认落点」的解析上移 kernel；projects 与 skills 都用它；`projects/model/template.js` 的元数据读取跟到 kernel | kernel 新组件 + projects 模板调用点 + structure §3 重画 | 语义最干净（projects 不被撑大），但动结构文档与模板引擎的归属，实施风险与评审面最大 | 备选（将来第二个消费者出现时再做） |
| **C skills 内自实现判定** | skills 自己算「无 manifest → `.agents/skills`」，有 manifest 再问 projects | skills 1 个 model + 分支 | 同一事实两处判定，必然漂移；与 INV-1 / D31 精神相反 | 不推荐 |
| D 拆成独立插件 | — | 新包 + kernel 复制 / 共享包 + 中央库根迁移 | 阈值不满足（见 §1）；成本最大 | 本轮否决，记录为将来路标 |

**将来什么时候再考虑 D**：出现第二个消费者（别的插件 / 别的发行形态要复用技能库），或技能要独立发布节奏 ——
那时命中 `capability-architecture.md` §4 的 ≥2 条；拆之前先把「库面 + 落点 resolver」做成 kernel 服务与独立
路由前缀（路径 A 正好是这一步的前置）。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/projects/controller/operations.js` | `projectSkillTarget` 语义放宽：manifest 可选、默认落点、cwd 上溯、返回 `managed` / `exists` |
| `src/host/capabilities/projects/model/discover.js`（或新 `skills-target.js`） | 上溯找根（有界 32 层，遇 git 根停）的小工具；不复制模板解析 |
| `src/host/capabilities/skills/controller/operations.js` | 落点错误文案与码；`agentContextOf` / `agentVisible` 按落点判定 |
| `src/host/capabilities/skills/controller/skill-guard.js` | `eligibleOf` 用落点判定（R-111 起只有提示词段，无标记 / 无钩子） |
| `src/host/capabilities/skills/index.js` / `controller/handlers.js` | 错误码表加 `SKILL_TARGET_NOT_FOUND` |
| `src/client/capabilities/skills/view/skill-projects.js` / `viewmodel/use-skills.js` / `model/skill-api.js` | 「任意目录」输入 + 四态 + 动作 + 查询请求；空态与失败态 |
| `src/index.js` | 注释与门控说明更新 |
| `scripts/probe-host.mjs` | 技能探针扩展：任意目录四态 / 上溯 / 工具 when / 提示词段 |
| `scripts/probe-client.mjs` | 技能页「任意目录」区块渲染与动作 |
| `docs/skills-library.md` | §4 落点判定、§6 工具门控、§6.1 回写校验口径、§7 配置（若加开关） |
| `docs/mainline.md` | INV-5 例外措辞（「被管理项目」→「技能落点目录」） |
| `docs/decisions.md` | 新决策：技能落点 = 任意目录（manifest 可选）；D93 门控第 2 条修订 |
| `docs/roadmap.md` / `docs/roadmap-archive.md` / `docs/changes/README.md` | R-110 状态回填与提案索引 |
| `README.md` / `docs/changelog/v0.103.0-*.md` / `docs/changelog.md` | 版本历史 |
| `docs/modules/units/*.json` + `docs/modules/index.json` | 台账 `updatedIn` / exports 同步（`build-modules.mjs --emit-index`） |

## 6. 行为变化

- **技能页「项目」tab**：多了「任意目录」区块——输入一个目录（默认给当前会话目录的快捷入口），
  看到四态，可以安装为链接 / 副本、移除、转链接（有定制仍要 `force` + 先备份）；被管理项目列表与动作不变。
- **agent 工具**：在「有 `.agents/skills` 且至少一个 `linked`」的任意目录里可见（不再要求 manifest）；
  **收紧点**：只有 `copy` 的项目里工具不再出现（以前会出现但写不了，现在直接不出现）。
- **回写提示词段**：任意技能落点生效（仍要 `linked`）；非项目目录也按落点判定是否注入。
- **错误码**：新增 `SKILL_TARGET_NOT_FOUND`（「这个目录不是技能落点」）；`SKILL_PROJECT_NOT_FOUND` 保留兼容。
- **子目录会话**：cwd 在项目子目录时也能找到落点（现状是工具不可见）。
- **被管理项目**：落点与行为完全不变（有 manifest 仍走模板落点）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 在无关目录建 `.agents/skills` | 用户目录多一个隐藏目录 | 安装前在区块里显示将写入的路径清单（沿用 apply 的计划口径）；可移除 |
| 上溯找到父仓库的落点 | 技能装到意料之外的目录 | 上溯有界且遇 git 根即停；区块里显示解析出的落点绝对路径，用户确认后才写 |
| agent 工具可见性收紧 | copy-only 项目里工具消失 | 文档写清；先转链接即恢复；`agentSkillWrite` 开关不变 |
| 任意目录写盘面变大 | 破坏面增加 | 动作全部用户点击触发；若加 `skillTargetAnyDir` 开关（默认开），关掉即回到旧口径 |

## 8. 验证

自动化（`pnpm check`，预期全绿）：

- `scripts/probe-host.mjs`：无 manifest 目录 + `.agents/skills`（linked / missing / broken / copy 四态）、
  cwd 子目录上溯、安装 / 移除 / 转链接、`agentVisible` 对任意落点、回写提示词段注入、开关回滚、
- `scripts/probe-client.mjs`：技能页「任意目录」区块（输入 / 查询 / 四态 / 动作 / 空态 / 失败态）；
- `node scripts/build-modules.mjs --check`：新增 / 改动的 `src/**/*.js` 有台账单元。

实机（重启该 profile 的 GUI 后）：

1. 在非纳管目录（如 `/home/fabler/dsh/deepseek-harness`）打开技能页 → 输入该路径 → 安装一个技能为链接，
   `.agents/skills/<id>` 出现且指向中央库；
2. 在同一目录起会话 → `vibe_skill_list` 能看到该技能，`vibe_skill_record` 能写；
3. 被管理项目里四态与发放行为与 v0.103.0 一致（回归）。

## 9. 拍板结果（2026-11-30）

- [x] 实现路径：**A**（放宽落点解析；B / C / D 记录为否决，见 §4）；
- [x] 上溯规则：先上溯找 manifest（有界 32 层，遇 git 根停）；没有 manifest 用最近的 git 根或 cwd 本身；
- [x] 加 `skillTargetAnyDir` 开关（默认开，作为回滚杠杆）；
- [x] 接受 agent 工具可见性收紧（只有 `copy` 的落点不再出现工具）。

## 10. 实施记录（v0.104.0）

**落点解析**（`projects` 能力）：新增 `model/skills-target.js`（`resolveSkillsRoot` 上溯 + `directoryExists`，
只读 manifest 与目录存在性，不解析模板）；`projectSkillTarget` 改为返回
`{ ok, managed, exists, id, name, path, template, skillsDir }` —— 无 manifest 时 `skillsDir = <落点根>/.agents/skills`，
`skillTargetAnyDir: false` 时给 `SKILL_TARGET_NOT_FOUND`。`kernel/config.js` 加该开关（volatile，默认开）。

**落点判定下沉**（`skills` 能力）：`projectOf` 的错误码 / 文案改为落点口径（`SKILL_PROJECT_NOT_FOUND` 保留兼容）；
`agentContextOf` 的 project 多带 `managed` / `dir`；`agentVisible` 改为「落点里至少一个 `linked`」；
`readProjectModes` / `readProjectSkills` 读面加 `skillsDir` / `managed` / `exists`；提示词段文案改成「技能落点目录」。

**页面**：技能页「项目」tab 新增「任意目录」区块（`SkillAnyDirPanel`）——路径输入 → `GET /skills/project` →
四态徽标 + 落点绝对路径 + 是否已存在 + 安装 / 移除 / 转换（带二次确认）；`use-skills` 加 `anyDir` 状态、
`queryAnyDir` / `anyDirAction`，动作与项目行共用 `projectSkillRequestOf`；错误提示表加 `SKILL_TARGET_NOT_FOUND`。

**验证**：`pnpm check` 全绿——host 探针 281 项（新增第 26 节 5 组：落点解析与子目录上溯、任意目录四态、
工具可见性收紧、提示词段对任意落点、`skillTargetAnyDir` 回滚）、client 探针 283 项（新增 2 组：任意目录
查询 + 安装、失败态错误框）。已知取舍：被管理项目里**没有任何链接技能**时工具也不出现（与 copy-only 同口径）。
