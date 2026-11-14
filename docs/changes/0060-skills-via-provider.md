---
status: done           # draft | approved | done | rejected
created: 2026-11-14
approved: 2026-11-14   # 用户批准后填写（日期）
scope: src/host, src/assets/templates/dsh-plugin, scripts/check-docs.mjs, .agents/skills
requires: R-64        # 对应 docs/roadmap.md 的需求编号
issue: 技能还要继续改，但复制进项目后就成了 N 份不可能更新的副本；改成插件按 cwd 直接发放技能，项目内不再落副本
---

# 0060 技能改由插件直接发放（provider 取代复制）

> 关联需求：[R-64](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)

## 1. 背景与问题

**现状链路**：模板声明落点（`skills.dir`）→ 计划把 `src/assets/skills/<id>/**` 展开成文件条目
（[plan.js:331-343](../../src/host/capabilities/projects/model/plan.js#L331-L343)）→ 执行时以
「零覆盖」写入项目（[apply.js:143-150](../../src/host/capabilities/projects/model/apply.js#L143-L150)）。
Obsidian 模板另外建一条发现链接（`linkDir`），`dsh-plugin` 模板没有（[plan.js:353-361](../../src/host/capabilities/projects/model/plan.js#L353-L361)），
所以本仓与所有 `dsh-plugin` 项目里都是**真实目录副本**。

**为什么现在疼**（用户 2026-11-14 提出）：

1. **副本不会更新**：写入是 `flag: 'wx'` + 冲突逐项授权（[D35](../decisions.md)），
   已建项目永远停在当时的技能版本——技能还在改，存量项目就一直是旧的，而且没有任何提示。
2. **每个项目都长一份**：当前每个 `dsh-plugin` 项目带一份 8 技能的副本目录，随项目进 git；
   项目越多、技能越改，历史副本越多，谁是「现在的正确版本」只能靠人记。
3. **本仓要养两份**：改一次技能必须同时改事实源与 `.agents/skills/` 副本，靠闸门逐字节比对兜底
   （[check-docs.mjs:372-420](../../scripts/check-docs.mjs#L372-L420)）；这条闸门本身就是为了防「两份」而存在。
4. **已固化成决策**：安装与落点口径见 [D19](../decisions.md)（复制 + Obsidian 链接）、
   [D36](../decisions.md)（安装判定 = 落点里的副本）、[D45](../decisions.md)（四件套 = 内容资产，本仓为副本）。

**关键事实：复制是我方选择，不是宿主限制。** 宿主的技能注册表本来就接受插件直接提供技能：

| 事实 | 依据 |
|---|---|
| 插件可注册 provider，`list(cwd)` 能读到会话 cwd，正文按需 `get()` | [skills.md 子系统](../../../deepseek-harness/docs/subsystems/skills.md)、`packages/skill/skill/src/index.ts` 的 `SkillProvider` 契约 |
| 技能的发现与加载都按**会话 cwd** 求值 | `@deepseek-ai/dsh-tool-skill` README「Skill discovery… use the Session's current working directory」 |
| 同层重复按 rank 去重（project-dsh 100 < project-agents 200 < runtime 250 < bundled 600，小者赢） | `docs/subsystems/skills.md`「Local discovery priority」 |
| 本 profile 已在跑三个非副本技能：`blender-modeling`（`dsh-blender-plugin` 用 `registerProvider` 从包内目录发放）、`dsh-doc`（agent preset 自带）、`office`（`dsh-skill-office`） | 本仓 `.agents/skills/` 只有 8 个副本，没有这三个；`dsh-blender-plugin` 的 host 侧注册实现见其 `lib/host/skill.js` |

## 2. 目标与非目标

**目标**

- 技能的唯一事实源 = `src/assets/skills/**` + `catalog.json`；项目内**不再落技能副本**。
- 被管理项目（cwd 有 `vibe-studio.json`）的会话按模板 `skills` 语义自动获得对应技能；
  技能正文随插件升版即生效，不需要重建项目。
- 本仓 `.agents/skills/` 副本与其闸门退役，改一次技能只改一处。
- 保留逃生口：需要「技能跟着项目走」的场景（别的 profile / 别的机器 / 非 DSH 工具）能把副本**显式导出**。

**非目标**

- 不改技能正文与 `catalog.json` 的模板映射；不新增技能。
- 不改 Obsidian 模板的 `skills` 复制 + `.dsh/skills` 链接口径（那是另一个项目的分发形态）。
- 不把技能改造成工具（理由见 §4 路径 C）。
- 不做远程 / 云端技能分发，不引入任何运行时依赖。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | **是（强化）** | 技能从「一份事实源 + N 份副本」收敛为一份；panel / 工具 / provider 读的是同一份 `catalog.json` 与 manifest，不各推一套 |
| INV-2 双半身单向契约 | 否 | 纯 host 侧注册；client 仍只经路由取读面，不 import host |
| INV-3 永不 crash boot | 是 | provider 用 `ctx.inject(['skills'])` 延迟注册；缺服务 / 缺资产 / 解析失败只告警不抛，面板与路由照常 |
| INV-4 零外部运行时依赖 | 是 | frontmatter 自解析（同族插件已有零依赖实现），不引 YAML 库；`lib/` 不新增产物 |
| INV-5 副作用只在用户点击后 | 否 | provider 只读资产；「导出副本」是用户显式动作 |
| INV-6 长任务不阻塞 | 否 | 无任务、无日志流；`list()` 只读少量小文件 |
| INV-7 面板与工具共用 operation 层 | 是 | 「这个项目有哪些技能」的结论只有一处推导（manifest → catalog），读面与 provider 同源 |
| INV-8 文档与代码同变更 | 是 | README / AGENTS / structure / sketches / project-diagnose / decisions 同变更更新 |
| INV-9 先提案后代码 | 是 | 本提案即为其产物 |
| 红线 R-K（文档 / 技能里再写一份规则） | 无 | 技能正文仍只在 `src/assets/skills/**` |
| 其他红线 R-A ~ R-J | 无 | 不碰 id 推导、双半身边界、依赖、写盘时机、入口体量 |

## 4. 实现路径调研（≥ 2 条，先问用户选哪条）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）** provider 发放 | 新增 host 侧 provider：`list({cwd})` 读 `<cwd>/vibe-studio.json` → 模板 → `catalog.json` 取技能清单 → 从包内 `src/assets/skills/<id>/` 解析 frontmatter 生成候选（`resourceBase` = 包内目录），正文由 `get()` 每次重读；在 `apply()` 里 `ctx.inject(['skills'])` 注册；资产变更时 `invalidate()` | 新增 1 个 host 文件 + 组合根装配 + plan/apply 下线复制 + 读面口径 + 文档与闸门 | 技能不再是项目文件（可移植性下降，需导出逃生口）；老副本按 rank 裁决；`resourceBase` 在插件包内，`project-diagnose` 的脚本执行要实测沙箱；必须做 `invalidate`，否则改技能要重启（比现在更差） | **推荐**：真正消除副本，技能随插件升版 |
| B 复制可刷新 | 保留复制，新增「技能漂移检测 + 一键刷新」：读面比对资产 digest 与项目副本，工作台提示并可显式授权刷新（沿用 D35 的逐项覆盖） | plan/apply 增量 + 读面 + 工作台提示 + 探针 | 副本仍在，N 份历史仍在；本仓「两份 + 闸门」摩擦原样保留；「旧了」从不知道变成需要点一下 | 可作为 A 的降级/兜底 |
| C 技能改造成工具 | 每个技能注册成 `ctx.tools.register(...)` 的工具（或在工具返回值里塞说明书） | 新增 8 个工具 + preset toolSet 准入 + 文档 | 技能是「指令」，工具是「动作 + schema」：多一次往返、丢 `/技能名` 斜杠调用、结果进历史且可能被裁、与未来的真动作（`project_init`）混在一个槽位 | 不推荐（动作才是工具，`R-13` 再谈） |

> 本轮已按用户 2026-11-14 的选择收敛两条口径：**可见范围 = 仅被管理项目**（cwd 里有 `vibe-studio.json` 才发放）；
> **老副本裁决 = 插件版本赢**（provider rank 低于项目根，残留副本被提示可删）。

## 5. 改动清单（路径 A）

| 文件 | 改动 |
|---|---|
| `src/host/kernel/skills-provider.js`（新增） | provider 本体：cwd 门控、模板 → 技能清单推导、frontmatter 解析、`resourceBase`、`get()` 重读、`invalidate()` |
| `src/index.js` | 组合根装配 provider（只在有 `skills` 服务时注册；缺服务静默） |
| `src/host/capabilities/projects/model/plan.js` / `apply.js` | 下线技能文件复制与 `linkDir` 链接（`dsh-plugin` 路径）；`skills` 只进 manifest 声明 |
| `src/host/capabilities/projects/controller/operations.js` | `skillsState` 口径改为「本目录会被发放的技能 + 残留副本」，供工作台提示 |
| `src/host/kernel/store.js` / `paths.js` | 资产根复用现有 `templatesRootOf` 同级的资产根，不新造路径常量 |
| `scripts/check-docs.mjs` | 删除「技能副本一致」这一环与其预算说明 |
| `.agents/skills/`（8 个目录） | 退役（技能正文只在 `src/assets/skills/`） |
| `src/assets/templates/dsh-plugin/template.json` + 模板 README / structure | `skills.dir` 语义从「复制落点」改为「导出落点」，并在模板里写清技能由插件提供 |
| `AGENTS.md` / `README.md` / `docs/structure.md` / `docs/sketches.md` / `docs/project-diagnose.md` | 副本口径、技能路径、闸门说明同步 |
| `docs/decisions.md` | 新增一条决策（provider 发放 + rank 口径 + 导出逃生口） |
| `scripts/probe-host.mjs` | 新增断言：cwd 门控 / frontmatter 解析 / 缺 `skills` 服务静默 / 副本与插件版本冲突时的胜者 |
| `docs/modules/index.json` | 新增 provider 的功能单元条目（`src/**` 每文件必须有归属） |

## 6. 行为变化

| 场景 | 现在 | 改后 |
|---|---|---|
| 新建 / 纳管项目 | 复制 8 份技能文件进 `.agents/skills/` | 不落文件；会话打开即由插件发放 |
| 技能升级 | 存量项目永不变，直到手动授权覆盖 | 升插件即生效 |
| 本仓改技能 | 改事实源 + 改 `.agents/skills/` 副本 + 闸门比对 | 只改 `src/assets/skills/` |
| 工作台「技能」提示 | 按落点副本判断是否安装 | 按 provider 会发放的技能判断，残留副本单独提示「可删除」 |
| 换 profile / 换机器 / 停用插件 | 副本在项目里，仍可用 | 技能消失（可用「导出副本」补救） |

## 7. 风险与回滚

| 风险 | 影响 | 回滚 / 缓解 |
|---|---|---|
| 可移植性下降 | 项目脱离本 profile 就没有技能 | 「导出副本到项目」显式动作；文档写清取舍 |
| 沙箱执行 | `resourceBase` 在插件包内，`project-diagnose` 的脚本可能被拦或需批准 | 实现时实测；必要时把脚本改成「先复制到临时目录再执行」 |
| 注册表缓存 | `invalidate` 缺失 → 改技能要重启 DSH，体验倒退 | 用 `node:fs.watch` 盯资产目录 + 去抖后 `invalidate()` |
| 老副本阴影 | 存量项目读到旧副本 | 已定「插件版本赢」：provider rank 低于项目根；读面提示可删 |
| 路径回滚 | —— | 回滚 = 恢复 plan/apply 的复制分支 + 去掉 provider 装配，一次提交可逆 |

## 8. 验证

**自动化**

- `node scripts/check-docs.mjs`：全绿（索引 / 链接 / 提案状态 / 体量 / 头部流水）。
- `node scripts/probe-host.mjs`：新增断言覆盖 cwd 门控（无 manifest 不发放）、frontmatter 解析失败降级、
  缺 `skills` 服务时不注册且不抛、副本冲突时插件版本胜出。
- `node scripts/build-modules.mjs --check`：新 host 文件有归属。
- `pnpm check`：全绿（实现阶段跑，本轮不跑重建）。

**手动（实现后由用户执行）**

1. 重启该 profile 的 GUI（装配面改动，必须重启）。
2. 在本仓开新会话：`/vibe-studio-plan` 可用；技能正文来自插件，`.agents/skills/` 为空仍可用。
3. 在任意非被管理目录开新会话：技能目录里**没有** `project-*` 与 `vibe-studio-*`。
4. 改 `src/assets/skills/project-status/SKILL.md` 一行后开新会话：变更立即生效（不重启）。
5. 存量项目（带旧副本）：技能加载的是插件版本；工作台提示残留副本可删。

**验收标准**：上述 2–5 现象全部符合，且自动化全绿。

## 9. 需要你拍板

- [x] 选哪条实现路径：**A（provider 直发）**，用户 2026-11-14 选定。
- [x] A 内 provider 的 rank：`150`（高于 `project-dsh` 100、低于 `project-agents` 200），插件版本总是赢。
- [x] 「导出副本」后置：本轮只做 provider + 读面 + 文档（`.agents/skills` 保留「可选导出」语义）。
- [x] 本仓 `.agents/skills/` 与副本闸门同批删除。

## 10. 实施记录

**v0.49.0（2026-11-14）**：按路径 A 实施。

- 新增 `src/host/kernel/skills-provider.js`（provider + frontmatter 解析 + watcher）；`src/index.js` 在 `apply()` 里
  `ctx.inject(['skills'])` 装配（缺服务静默）。`template.js` 增加 `skills.mode`（默认 `copy`，`dsh-plugin` 为 `provider`），
  `plan.js` 对 provider 模板不再展开技能文件、也不再建链接。读面 `skillsState` 增 `mode` / `leftovers`，client 归一化并
  在状态块给「旧副本可删」提示；创建 / 纳管子页的文案改成「技能由插件直接提供」。
- 退役：本仓 `.agents/skills/` 删除；`check-docs.mjs` 的「技能副本逐字节一致」闸门与头部条目一并删除（十件事）。
- 验证：`node scripts/probe-host.mjs` 全绿（新增「技能直发」一节：cwd 门控 / rank 150 / 正文重读剥 frontmatter /
  名称漂移返回 undefined / 缺 `skills` 服务静默）；`node scripts/probe-client.mjs` 全绿（skillsState 归一化保留 mode / leftovers）。
- 偏差：本仓 `.agents/skills/` 是**实现同批删除**，因此本会话在重启前不会从插件拿到技能（重启后按 cwd 直发）；
  技能资产未搬家，`src/assets/skills/` 仍是唯一事实源。遗留：「导出副本到项目」按 §9 后置，未实现；创建 / 纳管子页的技能选择器对 provider 模板只剩「写进 manifest.skills 的声明」语义（是否隐藏、与导出副本一起做，留作后续候选）。
