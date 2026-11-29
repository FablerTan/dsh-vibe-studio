---
status: done
created: 2026-11-29
approved: 2026-11-29
implemented: 2026-11-30
scope: src/host/kernel/session.js, src/host/capabilities/skills/controller, src/host/kernel/config.js, src/index.js, scripts, docs
requires: R-108
summary: 让「解决完问题回写技能」从靠自觉变成有闸门：系统提示词段常驻规则（A）+ 回合收尾检查（`agent/turn-stopping` 发现动过手却没回写就 steer 一次）（B），两者共用 `agentSkillGuard` 开关。
issue: 技能库（R-107）只解决了「能不能回写」——工具在、原因必填、版本可回滚；但没有「必须回写」的触发，模型干完活直接收工，经验照样沉不下来。
---

# 0106 技能回写闸门（提示词段 + 回合收尾）

> 关联需求：[R-108](../roadmap.md) · 机制基线：[skills-library.md](../skills-library.md)
> · 约束基线：[mainline.md](../mainline.md) · 决策：[D95](../decisions.md)
> · 宿主事件：`agent/turn-stopping`（serial，收尾前等待）、`session/event` 的 `tool/call` / `turn/end`

## 1. 背景与问题

R-107 交付了四个 agent 工具（`vibe_skill_list / get / write / record`），把「能不能回写」做完了：
写面有原因门控（≥ 8 字符）、每次写入生成版本快照、页面可恢复。但**没有「必须回写」的触发**：

- 工具描述只写怎么用，没写什么时候必须用；
- 开发闭环技能与项目 `AGENTS.md` 都没有「解决坑之后必须记录」的规则；
- 回合结束没有任何检查——`agent/turn-stopping`、任务完成、提交前钩子都没挂回写校验。

结果是：模型干完活直接收工，技能库里的 `references/pitfalls.md` 只有在用户明确要求时才长内容。
用户问「有没有办法保证 AI 解决一个问题后回写技能」，本质是问**触发**，不是问**能力**。

## 2. 目标与非目标

### 目标

1. **A（提示词）**：被管理项目 + 有链接技能的会话，系统提示里常驻一条回写规则（工具名 / 记录形状 / 「没有可复用经验就别写」）。
2. **B（闸门）**：同一条件下，回合收尾时若「这一轮动过手却没回写」，用一次 steer 把收尾要求塞回下一轮；
   模型可回「无需记录」再结束，闸门不再追问。
3. 两者共用配置 `agentSkillGuard`（**默认开**，可关），并且 `agentSkillWrite` 关掉时不动作（否则让模型调不存在的工具）。
4. 绝不阻塞收尾：闸门任何失败只 `warn`，不抛（`agent/turn-stopping` 是 serial，抛错会破坏收尾）。

### 非目标

- 不做「质量校验」（记录写得好不好仍靠 schema 必填 + 版本可回滚 + 人看）。
- 不改 `vibe_skill_*` 工具契约、不加新工具、不改技能库写入路径。
- 不做逐项目 / 逐技能配置：只有全局开关（默认开）；单个会话想免打扰就关开关。
- 不给非被管理项目的普通会话加规则（闲聊、别处项目不受影响）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 否 | 回写判定只用「工具名 + 项目四态」，不重算技能状态；模式读面复用 `readProjectModes` |
| INV-2 双半身单向契约 | 否 | 纯 host 侧；client 不新增路由、不改页面 |
| INV-3 永不 crash boot | 是 | 缺 `systemPrompt` / `sessionController` / 事件总线时整个闸门静默不装；steer 失败只 warn |
| INV-4 零外部依赖 | 否 | 只用 `node:crypto`（requestId）与既有 kernel |
| INV-5 副作用只在用户点击后 | 否 | 不写项目 / 技能文件；只向当前会话投递一条提示（steer），不落盘 |
| INV-6 长任务不阻塞 | 是 | steer 用独立短超时，失败不重试；`turn-stopping` 里不 await 长动作 |
| INV-7 页面与工具共用 operation | 否 | guard 不新增 operation / 路由 |
| INV-8 文档与代码同变更 | 是 | skills-library / plugin-config / decisions / roadmap / changelog / README 同提交 |
| 红线 | 无 | 不碰 `lib/` 产物与项目正文 |

## 4. 方案对比

| 路径 | 做法 | 代价 | 结论 |
|---|---|---|---|
| **A 只加提示词段** | 用宿主 `systemPrompt.section()` 注册常驻规则（按会话过滤） | 最小改动；但仍靠模型自觉，实测会漏 | 采纳为第一层 |
| **B 只加回合闸门** | `agent/turn-stopping` 里判「动过手没回写」→ `steer` | 确定性最高；每次都会多一轮，误伤时打断节奏 | 采纳为第二层 |
| **C 任务 / 提交级闸门** | 任务完成前校验、提交前钩子校验 | 对派单任务硬，对手工会话完全无效；钩子还得改项目仓 | 不做（需要时再提） |
| **D A+B 组合（用户选）** | A 让多数情况自然写；B 只兜「干完直接收工」 | 规则常驻 + 一次 steer 上限 | **采纳** |

否决 C 的理由：本需求的场景是「用户在会话里让 AI 解决问题」，不是「派单任务跑完」；把闸门挂在任务 / 提交上覆盖不到大部分会话。

## 5. 设计

### 5.1 生效条件（A 与 B 共用）

1. 配置 `agentSkillGuard === true`（默认）且 `agentSkillWrite === true`；
2. 会话 cwd 是被管理项目（有合法 `vibe-studio.json`）；
3. 项目技能落点里**至少 1 个 `linked`** 技能（`readProjectModes`，只 lstat 不读正文）。

任一不满足 → A 返回空文本（宿主按空文本不注入），B 直接返回。

### 5.2 A：提示词段

`ctx.inject(['systemPrompt'])` → `scope.systemPrompt.section({ name: 'vibe-studio:skill-writeback', order: 8100, text })`，
`text` 是 `(context) => string`：按 `context.session` 判生效条件，不满足给 `''`。

文本（中文，工具名硬编码）：

```md
## 技能回写（vibe-studio）
这个会话在被管理的 vibe-studio 项目里，技能以软链接指向中央技能库。
- 解决了一个**非平凡**问题（踩坑、根因、绕过平台限制）后，用 `vibe_skill_record` 往相关技能的
  `references/pitfalls.md` 追加一条：标题 / 症状 / 原因 / 解决 / 验证。
- 要改技能正文或子文件（不是踩坑）时用 `vibe_skill_write`，`reason` 写清为什么改（≥ 8 字符）。
- 没有可复用的经验就别写：技能库是经验库，不是流水日志。
```

### 5.3 B：回合收尾检查

- 记状态：`session/event` 的 `tool/call`（`data.turn` / `data.name`）按「会话 + 回合」记两个布尔：
  `work`（名字命中 `edit` / `write` / `apply_patch` / `bash`，大小写不敏感）与
  `wrote`（命中 `vibe_skill_record` / `vibe_skill_write`）。
- 收尾：`agent/turn-stopping` 拿 `agent.session.header.id`；满足 5.1 + `work && !wrote` + 本回合没 steer 过 → steer 一次。
- 投递：kernel 新增 `steerSession({ sessionId, text })`（包装 `sessionController.prompt({ mode: 'steer' })`），
  请求 id 用 `randomUUID()`，超时 5s，失败只 warn。
- 文案（允许模型拒绝）：

```text
收尾检查（技能回写）：这一轮你改动过文件或命令，但还没有回写技能。
若刚才解决的是可复用的坑（症状 / 根因 / 修法 / 验证），现在用 vibe_skill_record 记到相关技能的 references/pitfalls.md；
确实没有可复用的经验，回复「无需记录」即可结束本轮。
```

- 上限与清理：每回合最多 1 次；`turn/end` 删该回合状态，`session/disposed` 删会话状态（内存 Map，不落盘）。

## 6. 改动清单

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/skills/controller/skill-guard.js`（新） | `installSkillGuard(ctx, deps)`：提示词段注册 + 事件订阅 + steer；导出 `WRITEBACK_SECTION_NAME` / `WRITEBACK_SECTION_TEXT` / `NUDGE_TEXT` / `WORK_TOOL_NAMES` / `SKILL_WRITE_TOOL_NAMES` / `guardStateOf` / `needsNudge`（给探针） |
| `src/host/kernel/session.js` | 加 `steerSession({ sessionId, text, timeoutMs, signal })`，异常收敛成 `{ ok, code, message }` |
| `src/host/kernel/config.js` | 加 `agentSkillGuard`（volatile，默认 true）+ getter |
| `src/index.js` | 装配 guard（skills 能力之后），缺服务时静默不装 |
| `scripts/probe-host.mjs` | 新增一节：提示词段按会话过滤 / 工具调用识别 / 每回合一次 / 回写后不再 steer / 开关关闭 / steer 失败不抛 |
| 文档 | `docs/skills-library.md` §5.1 回写闸门、`plugin-config.md` 新键、`decisions.md` D95、`roadmap.md` R-108、changelog、README |

## 7. 风险与处置

| 风险 | 处置 |
|---|---|
| 误伤：只跑了一次只读 `bash` 的问答也被要求回写 | 每回合最多 1 次、可回「无需记录」、可关开关；文案明说「没可复用经验就别写」 |
| 与宿主 hooks（`hooks-codex` 等）叠加导致连续 nudge | 我们只在自己这一层每回合 1 次；不接管别家的 Stop hook |
| 模型敷衍写低质记录 | schema 必填（title / symptom / cause / solution）+ 版本 diff + 页面可恢复；本提案不做质量评分 |
| `turn-stopping` serial 监听抛错破坏收尾 | 整条链路 try/catch，失败只 `warn`；steer 用短超时且不重试 |
| 提示词段让所有会话变长 | 只对被管理项目 + 有链接技能的会话注入（空文本不注入）；文本固定短 |

## 8. 验收

- 探针：提示词段在「被管理项目 + 链接技能」返回非空、其它会话返回空；`tool/call` 识别 work / wrote；
  每回合只 steer 一次；回写过不再 steer；`agentSkillGuard: false` 不注册；steer 抛错不影响收尾；`turn/end` 清状态。
- 实机：被管理项目会话里改个文件就收工 → 收到收尾提示；回一条记录后再收工 → 不再提示；纯问答会话不提示；
  关闭 `agentSkillGuard` 后两者都不出现。

## 9. 需要你拍板

- [x] 路径：**A+B 组合**（2026-11-29 用户「A+B 吧」）
- [x] 默认值：`agentSkillGuard` **默认开**；每回合最多 1 次 steer
- [x] 拒绝权：模型可回「无需记录」结束本轮，闸门不追问

## 10. 实施记录（v0.101.0，2026-11-30）

- host：新增 `skills/controller/skill-guard.js`（提示词段 + `agent/turn-stopping` + 每回合一次限额 + 30s 生效缓存，
  整条链路 try/catch）；`kernel/session.js` 加 `steerSession({ sessionId, text })`（`mode: 'steer'`，5s 超时，
  异常收敛成 `{ ok, code, message }`）；`kernel/config.js` 加 `agentSkillGuard`（volatile，默认 true）；
  `src/index.js` 装配（powers 顺序在 skills 能力之后，缺 `systemPrompt` / 会话服务时该层静默不生效）。
- 与提案的偏差：无。`systemPrompt.section` 的 `text` 是同步函数，所以生效判定走缓存（提案 §5.2 已按此写）。
- 探针：host 新增一节（判定纯函数 / 提示词段按会话过滤 / 收尾只提示一次 / 回写过与只读回合不打扰 / 开关关闭 / 投递失败不抛）。
- 实机验收见提案 §8；**需要重启该 profile 的 GUI**（装配面与提示词段注册都变了）。
