---
status: done
created: 2026-11-30
approved: 2026-11-30
implemented: 2026-11-30
scope: src/host/capabilities/skills/controller, src/host/capabilities/projects/model, src/host/kernel/session.js, src/index.js, scripts, docs
requires: R-109
summary: 把回写校验从「回合收尾 steer」改成「提交前钩子」：会话里改过文件却没回写技能时，宿主在 `.git/` 落一个待回写标记，pre-commit 见到标记就拒绝提交（提示先回写或 `--no-verify`），提交落地后 post-commit 清标记；B 层 steering 撤掉，A 提示词段改成提交口径。
issue: R-108 的 B 层在回合收尾 steer 一次——每次都多一轮、纯调研也会被问「要不要回写」；用户要的是「提交时校验」，让闸门只在真正落盘（commit）那一刻说话。
---

# 0107 技能回写校验改挂提交钩子

> 关联需求：[R-109](../roadmap.md) · 前作：[0106](0106-skill-writeback-gate.md)（`done`，其 B 层本提案撤销）
> · 机制基线：[skills-library.md](../skills-library.md) · 钩子基线：[0088](0088-commit-hook-gate.md)（`done`）
> · 约束基线：[mainline.md](../mainline.md) · 决策：[D96](../decisions.md)

## 1. 背景与问题

0106 交付的闸门分两层：A 往系统提示里常驻一段回写规则，B 在 `agent/turn-stopping` 发现「这一轮动过手却没回写」
就 steering 一次。实机跑下来 A 有效，B 有两个结构性问题：

1. **每轮收尾都会被问一次**，哪怕这一轮只是读文档、跑探针、查 git 状态——用户被追问打断；
2. **时机不对**：B 挂在「回合结束」，而「这次改动要不要沉淀经验」真正能判定的是**提交那一刻**
   （改动落进历史 = 工作收口）。回合结束时既可能还没提交，也可能只是调研。

用户原话：「当前这个回写不太符合我的需求，我的想法是回写验证放到 git hook 里面」。
本插件本来就有提交钩子基础设施（D14 / R-89 / [0088](0088-commit-hook-gate.md)）：模板资产
`templates/dsh-plugin/scripts/githooks/pre-commit` 是钩子正文的唯一事实源，纳管 / 创建项目时被装进
`.git/hooks/`。把校验挂到这里，代价小、时机准、且**纯终端提交也拦得住**（不依赖 GUI 会话）。

## 2. 目标与非目标

### 目标

1. **提交前硬拦**：会话里用文件修改类工具（`edit` / `write` / `apply_patch`）改过项目文件、却没调过
   `vibe_skill_record` / `vibe_skill_write`，则该项目 `git commit` 被 `.git/hooks/pre-commit` 拒绝，
   提示二选一：先回写再提交；或确认没有可复用经验时 `git commit --no-verify` 并在提交信息说明原因。
2. **提交后清标记**：`post-commit` 删掉待回写标记——这次工作已被历史采纳，不论走回写还是 `--no-verify`，
   都不该继续挡住下一次提交。
3. **撤掉 B**：删掉 `agent/turn-stopping` steering 与其 kernel 支撑（`steerSession`），回合收尾不再被打断。
4. **A 改写**：常驻规则保留，文案改成「提交前有钩子校验 / 逃生态是 `--no-verify`」的口径。
5. 开关沿用 `agentSkillGuard`（**默认开**）：关掉后既不注入 A，也不写标记（钩子天然放行）。

### 非目标

- 不做「提交信息 trailer 声明」校验（用户已选硬拦路径；声明式留给以后需要时再提）。
- 不校验回写质量，不判断「记录的技能是否对」。
- 不覆盖 `bash` 里的间接改文件（`sed -i` / heredoc / `mv`）：钩子标记只认文件修改类工具；这条限制写进文档。
- 不改 `vibe_skill_*` 工具契约、不改技能库写入路径、不加新工具、不改 client 页面。
- 不给非被管理项目装钩子（钩子只在纳管 / 创建时按资产写入，与本插件既有口径一致）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 否 | 钩子正文仍只有模板资产一份（两套模板各一份，内容同源）；判定不重算技能状态 |
| INV-2 双半身单向契约 | 否 | 纯 host + 模板资产；client 零改动 |
| INV-3 永不 crash boot | 是 | 缺 `subprocess` / 项目服务时静默不写标记；钩子侧任何异常只影响该次提交（明确提示），不影响插件启动 |
| INV-4 零外部依赖 | 否 | 标记写入用 `node:fs`；钩子是 `sh` |
| INV-5 副作用只在用户点击后 | 是（需决策） | 标记写进项目 `.git/`（不受版本控制、不进工作区），是「闸门状态」不是用户内容；提交后即删。登记 D96 说明这是唯一例外 |
| INV-6 长任务不阻塞 | 否 | 标记是单文件小写；不 await 长动作 |
| INV-7 页面与工具共用 operation | 否 | 不新增 operation / 路由 |
| INV-8 文档与代码同变更 | 是 | skills-library / plugin-config / decisions / roadmap / changelog / README / 模板说明同提交 |
| INV-9 先提案后代码 | 是 | 本提案即产物（用户已选路） |
| 红线 R-D 后台静默写用户目录 | 有（受限例外） | 只写 `<git-common-dir>/vibe-studio-skill-writeback` 一个文件，`.git/` 不是用户内容目录；D96 登记，且 `post-commit` / 回写即删 |

## 4. 方案对比

| 路径 | 做法 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A 宿主标记 + pre-commit 硬拦（用户选）** | 宿主按工具调用落 `.git/` 标记；pre-commit 见标记拒绝提交；post-commit 清标记 | skills guard、两套模板钩子、projects 装钩子流程、探针 | 判定基于真实工具调用；钩子壳内也能拦；需要 `.git/` 写点与「间接改文件不覆盖」 | **采纳** |
| B commit-msg 声明 trailer | 提交信息必须带 `Skill-Writeback: <id>` / `none` | 一个钩子资产 + 文档 | 零宿主耦合、跨项目可移植；但只校验声明存在，退化成自觉 | 不采纳（用户选 A） |
| C A+B 叠加 | 标记 + trailer 双闸 | 两套 | 每次提交多一道手续，催生 `--no-verify` 习惯 | 不采纳 |
| D pre-commit 只提醒不拦 | 打印提醒后 exit 0 | 最小 | 等于没有闸门，与「验证」诉求不符 | 不采纳 |

> 说明：A 路径里「什么时候算动过手」只认 `edit` / `write` / `apply_patch`；`bash` 不记（跑探针、查 git 状态
> 不该产生待回写标记——这正是 0106 的 B 层误伤来源）。代价是间接改文件漏检，已列入非目标。

## 5. 设计

### 5.1 待回写标记（宿主侧）

- **位置**：`<git-common-dir>/vibe-studio-skill-writeback`（`.git/` 内，不进工作区、不入库；worktree 与主检出共享）。
- **解析**（不 spawn git，纯 fs）：`.git` 是目录 → 就是它；`.git` 是文件 → 读 `gitdir: <path>`，再读该目录的
  `commondir`（worktree 场景）得到公共目录；读不到就退回 gitdir；都没有 → 不写标记（静默降级）。
- **写入**：`session/event` 的 `tool/call` 命中 `edit` / `write` / `apply_patch`，且生效条件满足
  （`agentSkillGuard` + `agentSkillWrite` 开、cwd 是被管理项目、项目至少一个 `linked` 技能）→ 写标记（幂等覆盖，内容一行
  `session=<id> at=<iso> cwd=<path>` 便于排错）。
- **清除**：命中 `vibe_skill_record` / `vibe_skill_write` → 删标记；钩子侧 `post-commit` 也会删。
- 不做「每项目状态机」：标记存在 = 「有改过文件但没回写」，提交或被回写即消失。

### 5.2 钩子侧（模板资产唯一事实源）

`templates/{dsh-plugin,obsidian-plugin}/scripts/githooks/pre-commit` 在现有闸门之前插入：

```sh
dir=$(git rev-parse --git-common-dir 2>/dev/null || true)
[ -n "$dir" ] && { case "$dir" in /*) ;; *) dir="$(pwd)/$dir" ;; esac; }
if [ -f "$dir/vibe-studio-skill-writeback" ]; then
  echo "[pre-commit] 技能回写：这次改动还没回写技能。" >&2
  echo "  · 解决过可复用的坑：先 vibe_skill_record 记到相关技能，再重新提交。" >&2
  echo "  · 确实没有可复用经验：git commit --no-verify，并在提交信息里说明原因。" >&2
  exit 1
fi
```

新增 `post-commit` 资产（同样两份、同样唯一正文）：`rm -f` 标记后 `exit 0`（**不**因异常失败——提交已经落地）。
`scripts/install-hooks.sh` 改为循环同步两个钩子；插件纳管 / 创建时同样写两个（都 `wx` 零覆盖）。

### 5.3 A 层文案（改写）

在 0106 文本基础上改最后一条并补提交口径：

- 非平凡问题后 `vibe_skill_record` 记一条（形状不变）；
- 改正文 / 子文件用 `vibe_skill_write`（`reason` ≥ 8 字符）；
- **提交前有钩子校验**：这一轮用 `edit` / `write` / `apply_patch` 改过文件却没回写，`git commit` 会被拦下；
  确实没有可复用经验时用 `git commit --no-verify` 并在提交信息说明；
- 没有可复用经验就别写。

### 5.4 开关

`agentSkillGuard`（volatile，默认 `true`）语义改为「技能回写校验（提示词段 + 提交前标记）」：
关闭后 A 不注入、标记不写，钩子自然放行（钩子本身没有插件开关——它在项目里，用户可自行删）。

## 6. 改动清单

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/skills/controller/skill-guard.js` | B 层（turn-stopping / steer / 回合状态）全删；改为标记读写：`MARKER_FILE_NAME`、`resolveGitCommonDir`、`markerPathOf`、`WORK_TOOL_NAMES`（只剩文件修改类）、`toolKindOf`、改写 `WRITEBACK_SECTION_TEXT` |
| `src/host/kernel/session.js` | 删 `steerSession`（B 层唯一调用方已消失） |
| `src/index.js` | 装配不再传 `steer`；注释改成提交钩子口径 |
| `src/assets/templates/{dsh-plugin,obsidian-plugin}/scripts/githooks/pre-commit` | 加标记检查 |
| `src/assets/templates/{dsh-plugin,obsidian-plugin}/scripts/githooks/post-commit`（新） | 清标记 |
| `src/assets/templates/{dsh-plugin,obsidian-plugin}/scripts/install-hooks.sh` | 循环同步两个钩子 |
| `src/host/capabilities/projects/model/git.js` | `POST_COMMIT_HOOK_ASSET` + `installPostCommitHook`；`postCommitHookText` |
| `src/host/capabilities/projects/model/plan.js` / `apply.js` / `handover.js` | 计划与落盘增加 post-commit（各自零覆盖），交接文案带上 |
| `scripts/probe-host.mjs` | 新节：git-dir 解析（目录 / worktree 文件）、工具归类、标记写 / 清、无链接技能不写、开关关闭不写、钩子资产三处一致、两钩子都安装 |
| 文档 | `skills-library.md` §6.1 与配置表、`plugin-config.md`、`decisions.md` D96、`roadmap.md` R-109、`roadmap-archive.md`、changelog、README 横幅与版本历史、`docs/README.md`、模板说明 |

## 7. 风险与处置

| 风险 | 处置 |
|---|---|
| 误伤：只读调研、跑探针后提交也被拦 | 标记只认文件修改类工具（`bash` 不算）；`--no-verify` 是明确逃生态；钩子提示直接给两条路 |
| 漏检：`bash` 间接改文件 | 明列非目标；A 层规则仍然要求回写；后续需要再加白/黑名单 |
| 标记滞留：会话改完没提交就结束，下个会话提交被拦 | 语义正确（那批改动确实还没回写）；`post-commit` 清标记后不再累积；提示写明怎么走 |
| 旧项目没装 `post-commit` | 纳管 / 创建时补齐（各自独立零覆盖）；已有项目跑 `pnpm hooks:install` 同步；文档写明 |
| 标记写在 `.git/` 被当成「后台写用户目录」 | D96 登记为闸门状态；单文件、提交即删；non-git 项目不写 |
| 钩子拒绝让「提交前必跑 pnpm check」的顺序变化 | 标记检查放在最前：先解决回写，再跑重闸门，省一次全量 `pnpm check` |

## 8. 验收

- 探针：`.git` 目录 / worktree `gitdir` 文件两种解析都对；`edit|write|apply_patch` 记标记、`bash` / `vibe_skill_*` 不记；
  回写工具调用后标记消失；无 `linked` 技能或开关关闭时不写标记；模板两处钩子正文与插件读到的一致；apply 同时装两个钩子。
- 实机：本会话改一个文件但不回写 → `git commit` 被拒并打印两条出路；回写后重提交通过；`--no-verify` 提交后标记被
  `post-commit` 删掉，下一次提交不再被拦；纯只读回合不产生标记。

## 9. 需要你拍板

- [x] 校验强度：**宿主标记 + pre-commit 硬拦**（2026-11-30 用户选）
- [x] B 层去留：**撤掉，只留提示词段 A**（2026-11-30 用户选）
- [x] 逃生态：**`git commit --no-verify`**（2026-11-30 用户选）

## 10. 实施记录（v0.102.0，2026-11-30）

- host：`skill-guard.js` 整篇重写——B 层（turn-stopping / steer / 回合状态）删除，改为待回写标记：`MARKER_FILE_NAME`、
  `resolveGitCommonDir`（纯 fs 解析 `.git` 目录 / worktree 的 `gitdir:` + `commondir`）、`markerPathOf`、`writeMarker` /
  `clearMarker`、`toolKindOf`（work 只剩 `edit` / `write` / `apply_patch`）、`markerActionOf`；提示词段文案补提交口径；
  `kernel/session.js` 删 `steerSession`；`src/index.js` 装配不再传 `steer`。
- 钩子：两套模板的 `pre-commit` 加标记检查（放在最前，先解决回写再跑重闸门）；新增两套 `post-commit`（提交落地清标记）；
  两套 `install-hooks.sh` 改成循环同步两个钩子。
- 项目侧：`git.js` 加 `POST_COMMIT_HOOK_ASSET` / `postCommitHookText` / `installPostCommitHook`；`plan.git` 加 `postHook`，
  apply 结果加 `postHookWritten`（各自独立零覆盖），交接文案同时报两个钩子；manifest `git.hooks` 声明两个。
- 与提案的偏差：无（`bash` 不记、`--no-verify` 逃生态都按拍板实现）。
- 探针：host 新增「git 目录 / worktree 解析、标记写 / 清、bash 与非被管理项目不动、开关关闭不落、两个钩子字节一致、
  标记存在拒绝提交且 post-commit 清标记」；B 层的 steer 断言删除。
- 实机验收见 §8；**需要重启该 profile 的 GUI**（装配面与 kernel 导出都变了）。
