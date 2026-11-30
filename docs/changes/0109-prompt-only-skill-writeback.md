---
status: approved
created: 2026-11-30
approved: 2026-11-30
scope: src/host/capabilities/skills/controller, src/host/capabilities/projects/model, src/assets/templates, src/index.js, scripts, docs
requires: R-111
summary: 撤掉 R-109 的提交钩子校验与待回写标记（含 post-commit、plan/apply/handover 字段、钩子资产里的校验块），回写只保留系统提示词段并去掉钩子表述；agentSkillGuard 只管提示词。
issue: 提交钩子把「这次改动要不要沉淀经验」硬编码成提交阻塞，调研 / 文档型提交被迫 --no-verify；用户要求改成纯提示词实现。
---

# 0109 技能回写回到纯提示词

> 关联需求：[R-111](../roadmap.md) · 被本提案撤销：R-109（[0107](0107-skill-writeback-git-hook.md)，`done`）
> · 机制基线：[skills-library.md](../skills-library.md) §6.1 · 约束基线：[mainline.md](../mainline.md)
> · 决策：[D96](../decisions.md)（本提案撤销其钩子层，新增 D97）

## 1. 背景与问题

v0.102.0（R-109 / [0107](0107-skill-writeback-git-hook.md) / D96）把技能回写校验挂到了提交钩子：
会话里用 `edit` / `write` / `apply_patch` 改过项目文件、却没调 `vibe_skill_record` / `vibe_skill_write` 时，
宿主在 `<git-common-dir>/vibe-studio-skill-writeback` 落一个标记；模板 `pre-commit` 见到标记就拒绝提交，
`post-commit` 提交落地后清掉标记。

实机跑下来问题明确：

1. **把「要不要沉淀经验」变成提交阻塞**：改过文件但这一轮只是文档 / 调研 / 提案时，必然被拦一次，
   只能走 `--no-verify` 逃生态——闸门从「提醒」变成「每次都问」。
2. **判定粒度与事实不符**：钩子只认「有没有标记」，不认「这次改动有没有值得沉淀的经验」，
   而后者本来只有模型在写的时候才判断得了。
3. **维护面变大**：标记文件、工具名归类、git 公共目录解析、`post-commit` 资产、plan / apply / handover
   的 `postHook` 字段、探针对标记语义的断言——全部为一个提示词就能承担的目标服务。

用户原话：「我想去掉同步提交钩子对回写skills的限制，改成纯提示词实现」。本提案即按此撤销钩子层，
保留系统提示词段（A），并把「提交前有钩子校验」的文案改回自检口径。

## 2. 目标与非目标

### 目标

1. **拆掉标记与钩子校验**：
   - 宿主不再订阅 `tool/call`、不再写 / 清 `vibe-studio-skill-writeback`；
   - 模板 `pre-commit` 删掉技能回写块（**项目自带的检查闸门保留**：`pnpm check` / `check:branch`）；
   - 模板 `post-commit` 整个退役（它只为清标记而存在），`git.js` / `plan` / `apply` / `handover` 同步移除；
   - `install-hooks.sh` 只同步 `pre-commit`。
2. **保留并改写提示词段**：`systemPrompt.section('vibe-studio:skill-writeback', 5100)` 保留，
   删掉钩子 / `--no-verify` 表述，改成「收尾（尤其提交前）自检有没有值得复用的经验」。
3. `agentSkillGuard` 语义收窄为**只控制提示词段**（默认仍开）；`agentSkillWrite` 不变（工具可见性）。
4. 已装项目不主动改写 `.git/hooks`：旧钩子里的校验块因为不再有标记，天然失效；
   想清掉旧块的项目用模板自带的 `pnpm hooks:install` / `sh scripts/install-hooks.sh` 重装。

### 非目标

- 不删 `pre-commit` 的项目检查（D14 / R-89 / [0088](0088-commit-hook-gate.md)）；钩子机制本身保留。
- 不删 `vibe_skill_list` / `get` / `write` / `record` 工具，不改技能库读写、版本、恢复。
- 不动 R-110 的落点解耦（[0108](0108-skill-target-any-dir.md)，另案）；本提案只撤校验层。
- 不回填 / 改写 0107 与 D96 的历史记录（档案只追加）。
- 不自动清理已装项目的 `.git/hooks/post-commit`（残留文件只是空操作）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 否 | 钩子正文仍只有模板资产一份；删掉的是校验块，不改项目检查 |
| INV-2 双半身单向契约 | 否 | 纯 host + 模板资产，client 零改动 |
| INV-3 永不 crash boot | 是 | 守卫去掉事件订阅后更简单；缺 `systemPrompt` 时静默不注入 |
| INV-4 零外部依赖 | 否 | 只删代码 |
| INV-5 副作用只在用户点击后 | 否（收窄） | 不再有「会话里自动写 `.git/` 标记」这个副作用 |
| INV-6 长任务不阻塞 | 否 | — |
| INV-7 面板与工具共用 operation 层 | 否 | 不涉及 operation |
| INV-8 文档与代码同变更 | 是 | 见 §5 |
| INV-9 先提案后代码 | 是 | 用户当轮明确指定本项，本提案记录并标 approved |
| 红线 R-A ~ R-J | 无 | 不删项目检查、不动库面、无后台静默写盘 |

## 4. 实现路径调研

| 路径 | 做法 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐，用户已指定）** | 只拆校验层：删标记与 pre-commit 校验块、删 post-commit、保留提示词段并改写；钩子机制留给项目检查 | 守卫 1 个文件、模板 4 个文件、plan / apply / handover、探针、文档 | 最小；旧钩子残留但失效，不主动改写用户 `.git/hooks` | 采用 |
| B | 连钩子机制一起退役（pre-commit / post-commit 都不再安装） | 还要动 D14 / R-89 的项目检查与 plan / apply 语义 | 破坏既有提交闸门，代价与本需求无关 | 不采用 |
| C | 钩子降级为警告（打印提示但不 `exit 1`） | 模板 2 处 + 探针 | 仍要维护标记与 post-commit，且“纯提示词”没做到 | 不采用 |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/assets/templates/{dsh-plugin,obsidian-plugin}/scripts/githooks/pre-commit` | 删技能回写块，保留项目检查 |
| `src/assets/templates/{dsh-plugin,obsidian-plugin}/scripts/githooks/post-commit` | 删除 |
| `src/assets/templates/{dsh-plugin,obsidian-plugin}/scripts/install-hooks.sh` | 只同步 `pre-commit` |
| `src/host/capabilities/skills/controller/skill-guard.js` | 只留提示词段；删标记 / git 目录 / 工具归类；文案改写 |
| `src/host/capabilities/projects/model/git.js` | 删 `POST_COMMIT_HOOK_ASSET` / `postCommitHookText` / `installPostCommitHook`；头注释改回两件事 |
| `src/host/capabilities/projects/model/plan.js` / `apply.js` / `handover.js` | 删 `postHook` 字段与提交后 hook 文案；manifest `hooks` 只写 `pre-commit` |
| `src/index.js` | 守卫装配注释更新（R-111） |
| `src/host/kernel/config.js` | `agentSkillGuard` 描述收窄（只控提示词段） |
| `scripts/probe-host.mjs` | 删标记 / 提交后钩子断言；钩子资产只剩 `pre-commit`；提示词段断言改成无钩子文案 |
| `docs/skills-library.md` | §6.1 改单层提示词；§7 配置说明 |
| `docs/plugin-config.md` | §3.6c 与配置表改成提示词口径 |
| `docs/mainline.md` | §1 状态一句话；INV-5 例外措辞不变（写工具仍在） |
| `docs/decisions.md` | 追加 D97（撤销 D96 的钩子层） |
| `docs/changes/README.md` / `docs/roadmap.md` / `docs/roadmap-archive.md` | 提案索引、R-111、窗口滚动 |
| `README.md` / `docs/changelog/v0.103.0-*.md` / `docs/changelog.md` | 版本历史 v0.103.0 |
| `docs/modules/units/{skills-skill-guard,scaffold-engine,handover-copy}.json` + `index.json` | 台账 exports / guard / updatedIn |

## 6. 行为变化

- `git commit` **不再被技能回写校验拦截**；提示词段仍在，模型按规则自行回写。
- 提示词文案：删掉「pre-commit 会拒绝 / 用 `--no-verify`」，改成收尾自检。
- `plan` / `apply` 结果不再有 `postHook` / `postHookWritten`，交接文案不再提「提交后 hook」。
- 新建 / 纳管项目只装 `pre-commit`（项目检查仍在），manifest `git.hooks` 只列 `pre-commit`。
- 已装项目的旧 `pre-commit`（含校验块）与 `post-commit` 残留：因为不再写标记，校验块永不触发；
  重装钩子即可去掉旧块（`pnpm hooks:install` / `sh scripts/install-hooks.sh`）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 失去“提交前硬提醒”，回写率下降 | 经验沉淀靠模型自觉 | 提示词段保留；后续可另提案做「提交后回执」等软提醒，不再动提交 |
| 已装项目残留旧钩子 | 无效代码留在 `.git/hooks` | 文档写明用模板脚本重装；本仓与三个子项目同步刷新 |
| manifest `hooks` 字段变化触发 adopt 差异 | 旧项目 adopt 计划显示 manifest 更新 | 默认零覆盖（`skip`），需要时用户勾选合并 |

## 8. 验证

- `pnpm check` 全绿：host 探针（钩子资产只有 `pre-commit`、不含 `vibe-studio-skill-writeback`；
  提示词段存在且文案不含钩子；plan / apply 无 `postHook`；事件订阅不再写 `.git`）、client 探针、文档闸门、台账。
- 实机（重启该 profile 的 GUI 后）：改一个文件 → 提示词段仍在 → `git commit` 不因技能校验被拒；
  新建 / 纳管一个项目 → `.git/hooks` 只有 `pre-commit`，`post-commit` 不存在；
  项目自带 `pnpm check` 仍会被 `pre-commit` 执行。

## 9. 需要你拍板

- [x] 用户当轮明确指定：去掉钩子对回写的限制、改纯提示词 → 选路径 A（2026-11-30）
- [ ] 残留旧钩子是否要顺手清掉（本仓会清；三个子项目另同步）

## 10. 实施记录

- **2026-11-30 实施**：`skill-guard.js` 只留提示词段（删标记 / git 公共目录解析 / 工具归类 / `tool/call` 订阅）；两套模板 `pre-commit` 删技能块（项目检查保留），`post-commit` 资产删除、`install-hooks.sh` 只同步 `pre-commit`；`git.js` / `plan` / `apply` / `handover` 去掉提交后钩子字段；`agentSkillGuard` 描述收窄为只控提示词段。
- **验证**：`pnpm check` 全绿（host 探针 276 项、client 281 项、workflow 23 项）；新增断言——残留标记不再拦提交、工具调用不再写 `.git/` 标记、提示词文案不含 `--no-verify` / `pre-commit`、`.git/hooks` 不再有 `post-commit`。
- **无偏差**。已纳管项目的旧钩子副本由交付说明里的同步步骤处理（各仓单独提交）。
