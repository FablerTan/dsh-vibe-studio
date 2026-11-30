---
status: approved
created: 2026-12-01
approved: 2026-12-01
scope: src/host/capabilities/skills/model, scripts/probe-host.mjs, docs, README.md, package.json
requires: R-112
summary: 技能 agent 工具的回执裁到 output.schema 声明内（project 不再外露 managed / dir），探针改用 output.schema 校验工具返回值，杜绝「写入成功、回执被判非法」的假失败。
issue: v0.104.0 给 agent 上下文的项目对象加了 managed / dir，但四个工具的 output.schema 没声明它们；宿主严格校验把已完成的写入判成非法输出，agent 会把假失败当失败去重试。
---

# 0110 技能 agent 工具回执落在 output.schema 内

> 关联需求：[R-112](../roadmap.md) · 被本提案修正：R-110（[0108](0108-skill-target-any-dir.md)，`approved`）
> · 机制基线：[skills-library.md](../skills-library.md) §6 · 约束基线：[mainline.md](../mainline.md)
> · 决策：[D99](../decisions.md)

## 1. 背景与问题

v0.104.0（R-110 / [0108](0108-skill-target-any-dir.md) / D98）把「项目」改成「技能落点」后，
`agentContextOf` 给 agent 工具的项目对象补了两个字段（`src/host/capabilities/skills/controller/operations.js:210-217`）：

```js
project: { path, id, name, template, managed: project.managed === true, dir: asString(project.skillsDir) }
```

但那四个 agent 工具的 `output.schema` 里，`project` 仍只声明 `path / id / name / template`
且 `additionalProperties: false`（`src/host/capabilities/skills/model/agent-tools.js:72-94`；
`vibe_skill_list` 用的是内联副本，同一形状在 `:247-270`）。宿主 `pipeline.ts:349-351` **先执行工具、再校验返回值**：
写入已经落盘（`.history` 快照与正文都在），随后 `createSuccessResult` 用
`validateJsonSchemaValue(tool.output.schema, value, 'value')` 判出两条违规并抛 `ToolOutputError`。

实机现象（2026-12-01 用户报告）：

- `vibe_skill_record` / `vibe_skill_write` / `vibe_skill_list` 每次调用都报
  `tool returned invalid output: "value.project.managed" is not a declared property ...`；
- 但核对 `references/pitfalls.md` 与 `.history` 快照，**写入其实成功了**；
- 更早那次「副本模式」的拒绝是真的（`SKILL_NOT_LINKED`，工具明确拒绝），两类失败被同一个报错面混在一起，容易误判。

本地复现（按各自 `output.schema` 跑一个子集校验器）：**四个工具全部两项违规**——
包括这轮没被调用的 `vibe_skill_get`（与 write / record 共用 `PROJECT_SCHEMA`）。

闸门为什么没拦住：`scripts/probe-host.mjs:5683-5686` 只断言「有 `output.schema` / `output.render`」，
`:5714` 只对 `file` 做 keys 断言，**从没用 schema 校验过 `project`**——探针全绿，回执却非法。

## 2. 目标与非目标

### 目标

1. 四个技能工具的 `execute` 返回值**严格落在各自 `output.schema` 声明内**（收窄到 `path / id / name / template`）。
2. 探针补一条通用断言：对**已注册 agent 工具**的 execute 返回值按 `output.schema` 校验（零依赖子集校验器），
   任何字段漂移在下一次 `pnpm check` 就红。
3. 回执口径写进 `docs/skills-library.md` 与台账 guard，避免下次加字段又只在输出侧加。

### 非目标

- 不改宿主校验（严格模式是正确行为）；不把 `output.schema` 放宽成 `additionalProperties: true`。
- 不动 R-110 的落点语义、四态、工具门控与错误码。
- 不删 `project.managed / project.dir` 在**内部视图**里的存在（页面读面照旧：`readProjectSkills` / `readProjectModes`）。
- 不新增「落点目录」给 agent 的回执字段（要做需另案扩 schema，见 §4 路径 B）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 否 | 裁剪只在工具边界做一次；落点解析仍只有 `projects` 一处 |
| INV-2 双半身单向契约 | 否 | 纯 host + 探针，client 零改动 |
| INV-3 永不 crash boot | 否（更稳） | 不再让已完成的写入把工具调用变成异常 |
| INV-4 零外部依赖 | 否 | 探针校验器手写，只用内置 |
| INV-5 副作用只在用户点击后 | 是（说明） | agent 工具写技能本就属 INV-5 既有例外；本提案不改写面，只改回执形状 |
| INV-6 长任务不阻塞 | 否 | — |
| INV-7 面板与工具共用 operation 层 | 是 | 裁剪在工具适配层（`agent-tools.js`），operation 返回值不动，页面读面与工具各取所需 |
| INV-8 文档与代码同变更 | 是 | 见 §5 |
| INV-9 先提案后代码 | 是 | 用户 2026-12-01 选定路径 A + 补探针 |
| 红线 R-A ~ R-J | 无 | 不新增后台写盘、不动纳管判定 |

## 4. 实现路径调研

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐，用户选定）** | 在 `agent-tools.js` 加 `projectIn` 裁剪：四个 `execute` 返回前只保留 schema 声明的四个字段（照 `executeGet` 裁 `file` 的既有先例） | 1 个源文件 + 探针 | 最小；agent 少两个字段，但 `render` 不消费它们，展示无影响 | **采用** |
| B | 扩 `PROJECT_SCHEMA`：`managed` / `dir` 进 required（`list` 的内联副本同步改） | 同一文件两处 + 探针 | 保留「落点在哪」的信息；但内部视图再长字段还会漂，且把绝对路径暴露进 agent 契约 | 不采用（要落点信息时再单独立字段） |
| C | 源头收窄：`agentContextOf` 只构造四字段，落点另立字段 | `operations.js` + 可能的 `agentProject` 导出 | 最彻底，但 `operations.agentProject` 目前无调用方，属顺手清理，扩大改动面 | 不采用（留作将来整理） |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/skills/model/agent-tools.js` | 加 `projectIn` / `narrowProject`；`executeList` / `executeGet` / `executeWrite` / `executeRecord` 返回前裁剪 |
| `scripts/probe-host.mjs` | 加零依赖 `schemaViolations(schema, value)`；四个技能工具与两个待办工具的 execute 返回值按 `output.schema` 断言；补「所有注册工具都有 `output.schema` + `render`」 |
| `docs/modules/units/skills-agent-tools.json` | `updatedIn: 0.104.1`；guard 补「回执严格落在 `output.schema` 声明内」 |
| `docs/modules/index.json` | `--emit-index` 重新生成 |
| `docs/skills-library.md` | §6 工具表补回执口径（工具返回值 = schema 声明字段） |
| `docs/decisions.md` | 追加 D99（工具回执由 `output.schema` 唯一裁决，探针必须校验） |
| `docs/roadmap.md` / `docs/roadmap-archive.md` | 登记 R-112；窗口滚动（R-106 移入存档） |
| `docs/changes/README.md` | 索引加 0110、当前档位版本 |
| `README.md` / `docs/changelog/v0.104.1-*.md` / `docs/changelog.md` | 版本历史 v0.104.1（README 只留十条，移最老一条） |
| `package.json` | `0.104.0` → `0.104.1` |

## 6. 行为变化

- 四个工具的回执不再带 `project.managed` / `project.dir`，`project` 恒为 `{ path, id, name, template }`。
- 调用不再抛 `INVALID_TOOL_OUTPUT`：写入与回执重新一致，agent 不会因假失败重试、不会重复追加踩坑条目。
- 读取面、页面、门控、错误码均不变。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| agent 看不到落点目录 / 是否纳管 | 回执信息略减；工具描述与 `note` 已说明「写入中央库」 | 若确需，另案按路径 B 扩 schema（不恢复多字段外露） |
| 探针新校验器覆盖不全（只实现子集关键字） | 漏检某些 schema 关键字 | 校验器只处理本仓实际用到的子集（object / array / 标量 / enum / const / required / additionalProperties），并在注释里写明范围；schema 用到新关键字时先扩校验器 |
| 已落盘的重复踩坑条目 | 中央库内容冗杂 | 修后核对 `pitfalls.md`，重复条目在页面按版本恢复或手工删 |

## 8. 验证

- `pnpm check` 全绿；把探针的 schema 校验器临时对着**修复前**的返回值跑，应报出同样的两条违规（证明新断言有效）。
- 新增断言：四个技能工具与两个待办工具的 execute 返回值 `schemaViolations(...) === []`。
- 实机（重启该 profile 的 GUI 后）：`vibe_skill_list` 返回 `project` 只有四个键、不报错；
  `vibe_skill_record` 写入后回执正常，`.history` 只多一版（不因重试多出重复条目）。

## 9. 需要你拍板

- [x] 路径 A + 补探针（用户 2026-12-01 选定）
- [ ] 中央库已产生的重复踩坑条目是否要顺手清理（修后核对再定）

## 10. 实施记录

- **2026-12-01 实施（路径 A + 补探针）**：`agent-tools.js` 加 `projectIn` / `narrowProject`，`executeList` / `executeGet` / `executeWrite` / `executeRecord` 返回前把 `project` 收成四字段；内部视图（`readProjectSkills` / `readProjectModes`）与 operation 层不动。
- **探针**：`probe-host.mjs` 加零依赖 `schemaViolationsOf`（object / array / 标量 / required / additionalProperties / items / enum / const / oneOf 子集）与 `assertToolOutput`，对四个技能工具、两个待办工具的 execute 返回值按各自 `output.schema` 断言；另加「所有注册工具都必须有 `output.schema` + `render`」。
- **验证**：`pnpm check` 全绿；反向验证——把裁剪改回直通后探针立即红（`vibe_skill_write 回执 的回执必须落在 output.schema 内`），恢复后绿；实机需重启该 profile 的 GUI（重启前仍走旧实例，会继续报假失败但写入照常落盘）。
- **偏差**：无。
- **遗留**：中央库 `pitfalls.md` 若因假失败重试产生重复条目，需在页面按版本核对 / 清理（不属本提案代码面）。
