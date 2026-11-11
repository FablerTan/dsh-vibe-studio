---
status: done           # draft | approved | done | rejected
created: 2026-11-11
approved: 2026-11-12    # 用户「按你推荐的来」= 路径 A1 + B1 + A3 先行安全网 + 批次 2 文档修正
scope: src/host/kernel/http.js, src/client/kernel/api.js, src/host/capabilities/*/index.js, src/client/capabilities/*, src/client/app.js, scripts/build-client.mjs, scripts/probe-host.mjs, scripts/probe-client.mjs, docs
requires: R-54
issue: 按诊断报告 0049 的两个耦合热点（kernel 持有能力词表、组合根在长业务）出解耦方案，行为零变化，分批可回滚
---

# 0050 解耦两个热点：kernel 词表外置 + 组合根业务下沉

> 关联需求：[R-54](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 诊断依据：[0049 项目诊断报告](0049-project-audit.md)（2026-11-11，总评「解耦热点」，4 分 = M3 2 + M4 2）
> 技能依据：`project-diagnose`（`.agents/skills/project-diagnose/SKILL.md`）· 本提案只解决热点，不做全面重构

## 1. 背景与问题

2026-11-11 首次实跑诊断技能（[0049](0049-project-audit.md)）：依赖方向零违规，但有两个**可证的设计耦合**，
其余涟漪半径都是仓库纪律要求的政策耦合：

1. **kernel 持有能力专属词表**（M3 = 2 分）。`src/host/kernel/http.js:31,35-37` 的 `STATUS_BY_CODE` 里有
   `PLAN_STALE`（projects）、`TASK_*` / `STORE_*`（tasks）；`src/client/kernel/api.js:104,108-110` 把同一批码的
   **用户文案**也写进 kernel，附近还有 `PLAN_*` / `SESSION_*`。后果：每加一个能力都要改两侧 kernel（与
   `structure.md` §3「kernel 只放跨能力机制、不写业务规则」冲突），且两侧码表 / 文案没有跨半身同值断言——
   历史事故见 v0.32.1（`SKETCH_FORMAT` 漂移导致保存全 400）。
2. **组合根在长业务**（M4 = 2 分）。`src/client/app.js` 869 行、近 20 次提交改 7 次；其中 `sketchPanelMemory`
   与 `SketchesPanel`（`src/client/app.js:278,301-360`）是 `sketches` 能力的会话内状态（默认最近项目 / 记住上次草图 /
   自动打开 / 换项目清会话），按 D30 / D38 的纪律应在能力内；另有 `__internals` 探针导出块（`:543-868`，约 326 行）
   属测试面，撑大了体量并让「组合根行数」信号失真。

影响：加能力的边际成本变高（必改两处共享文件）、跨半身契约漂移没有护栏、组合根继续膨胀会重演
「工具没定型先造统一抽象」的回头路（mainline D38 的教训）。

## 2. 目标与非目标

- 目标：
  1. 能力专属的错误码 / 文案从两侧 kernel 移出，kernel 只保留**跨能力机制 + 通用码兜底**；再加能力不再改 kernel。
  2. `src/client/app.js` 回到「只装配」：能力会话状态下沉到所属能力，`__internals` 探针导出外移；
     诊断的 M3 / M4 两项归零（或 M4 因拆分批次先降为 0）。
  3. 全程**行为零变化**：路由 / 存储 / 信封 / 页面 / 用户可见文案不变，探针断言键名保持兼容。
- 非目标：
  - 不做全面重构、不改能力边界、不新增 / 合并能力、不动 `capabilities/**` 内部职责划分；
  - 不做 §5 的文档单点修正（批次 2，独立进行）；
  - 不做 `file-layer` 的纯体量拆分（批次 3；本提案只吸收其中「探针导出外移」这一小步）；
  - 不引入任何运行时依赖、不接构建链、不改 `lib/client.js` 的产物形态。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 不碰模板 / 校验 / 推导；错误码只是搬位置，不复制规则 |
| INV-2 双半身单向契约 | 是（路径 B 时触及） | 路径 A / C 不动双半身边界；路径 B 新增 `src/shared` 共享契约模块需先在 `structure.md` 登记（属结构变更，须另经确认） |
| INV-3 永不 crash boot | 是（需守） | kernel 注册表缺项 / 能力未注册时按通用码兜底，不抛；`apply(ctx)` 取不到服务的既有降级不变 |
| INV-4 零外部运行时依赖 | 否 | 只搬 `node:` 模块间代码，无新增依赖；`lib/` 仍自包含 |
| INV-5 副作用只在用户点击后 | 否 | 纯代码搬运，无新增写盘 / 无新增路由 |
| INV-6 长任务不阻塞 | 否 | 不碰 job / 日志 |
| INV-7 面板与工具共用 operation 层 | 否 | 不改 operation 入参 / 信封；错误码集合不变（只是归属变化） |
| INV-8 文档与代码同变更 | 是 | 同变更更新 `README.md`（版本历史）+ `structure.md` §3（kernel 边界描述）+ 涉及提案 / 报告 |
| INV-9 先提案后代码 | 是 | 本提案即其产物；用户选路前不动代码 |
| 红线 R-A ~ R-J | R-E（相关） | R-E「把业务逻辑堆进入口文件」正是热点 B 的成因；本提案是反向的搬出 |

## 4. 实现路径调研（≥ 2 条，先问用户选哪条）

### 热点 A：kernel 词表外置

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A1（推荐）能力自述 + kernel 注册表 + 通用码兜底** | kernel 只保留通用码（`INVALID_INPUT` / `BODY_TOO_LARGE` / `INTERNAL` / `SERVICE_UNAVAILABLE` / `UNKNOWN`…）与合并 / 默认兜底；各能力在描述符 / 常量里声明 `errors: { CODE: status }`（host）与 `errorHints: { CODE: '文案' }`（client），kernel 提供 `registerErrorCatalog()` / `statusOfCode()` 查合并表 | host `kernel/http.js` + `capabilities/{projects,tasks,sketches}/index.js`；client `kernel/api.js` + 三个能力常量 / 页面注册；探针补「所有能力码在 kernel 可解析」「client 文案覆盖 host 码集」断言 | 中。风险：注册时序（能力描述符在 `apply` 早期注册，可行）；错误码在注册前被使用会落到兜底 500——用「通用码兜底 + 探针锁定」防 | 推荐：符合 D26 / D38「能力自述描述符」方向，改动集中、可分批（先 tasks，再 projects / sketches），行为零变化 |
| **A2 跨半身共享契约模块** | 新增 `src/shared/contract/errors.js` 作为码 → 状态码 / 文案单源，host 与 client 各自 import；`build-client.mjs` 增加该目录 | 新增目录 + 两侧引用 + 构建清单 + `structure.md` §3 / §2 结构图 + AGENTS 目录地图 | 大。单源性最强，但要在结构文档新增一层「shared」，改变「host / client 两半身」的既有结构约束（INV-2 的表述要重述），且 client 打包边界要重新核对 | 不推荐：收益（少一处双写）与代价（改结构硬约束）不成比例；留作 A1 之后仍漂移时的升级路线 |
| **A3 只补跨半身同值断言** | 保持 kernel 现状，只在 `probe-client.mjs` / `probe-host.mjs` 断言「host 码集 ⊇ client 文案码集」「两侧码 → 状态码一致」 | 两个探针文件 | 小。治「漂移」不治「耦合」：加能力仍要改 kernel | 可作 A1 的**前置安全网**单独合入，但不作为终态 |

### 热点 B：组合根业务下沉

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **B1（推荐）会话状态下沉 + 探针导出外移** | ① `sketchPanelMemory` / `sketchProjectNameOf` / 「默认最近项目 / 记住上次草图 / 自动打开 / 换项目清会话」搬进 `sketches` 能力（新 `viewmodel/use-sketch-panel.js` 或 `model/panel-memory.js`），`SketchesPanel` 只调 hook + 组 props；② `__internals`（`app.js:543-868`）移到 `src/client/app-probe.js`，登记 `build-client.mjs` 的 `SOURCES`，`app.js` 保留同名 re-export 以免改探针键名 | `src/client/app.js`、`src/client/capabilities/sketches/{viewmodel,model}/**`（新增 1 个文件）、`src/client/app-probe.js`（新增）、`build-client.mjs` | 低-中。风险：探针依赖 `__internals` 键名（用 re-export 兼容）；跨面板重挂后「记住上次草图」的时序（现逻辑按模块级内存 + effect，搬迁后等价性靠 client 探针断言锁定） | 推荐：行为零变化；可拆两步先合 ②（纯搬运、立刻降体量）再合 ①（逻辑搬家、探针锁定） |
| **B2 能力自述面板描述符** | 每个能力导出 `panel` 描述符（component / icon / label / order / page），组合根遍历注册；进一步去掉 `StudioPanel` / `TasksPanel` / `SketchesPanel` 内联组件 | `kernel/capabilities.js` 注册表扩展 + 三个能力 `pages` / 新面板描述文件 + `app.js` | 大。面板要取 `useDashboard`（属 projects 能力），能力之间零 import 的纪律下需再设计「只读项目清单」的 kernel 注入；容易为了拆组合根制造新的跨能力通道 | 不推荐（本提案内）：方向正确但改动面与风险都高，D38 的「统合判据」未满足前不宜先造统一面板 |
| **B3 只做探针导出外移** | 仅合 B1 ② | `app.js` + 新文件 + `build-client.mjs` | 小。体量降到阈值以下，但会话状态仍在组合根 | 可作 B1 的**第一步**单独合入；不单独作为终态 |

**组合建议**：路径 A1 + B1（推荐，行为零变化、两个热点可分别提交 / 分别验收 / 分别回滚）；
路径 A2 + B2（结构性最强、代价最大、需另改结构文档）；路径 A3 + B3（最小动作，只缓不治）。
用户若选混合（例如 A1 + B3），请在第 9 节说明。

## 5. 改动清单（按路径 A1 + B1）

| 文件 | 改动 |
|---|---|
| `src/host/kernel/http.js` | `STATUS_BY_CODE` 收窄为通用码 + 合并注册表 API；`statusOfCode` 查「注册表 → 通用码 → 500 兜底」 |
| `src/host/capabilities/projects/index.js` | 描述符声明本项目能力的错误码（`PLAN_STALE` 等） |
| `src/host/capabilities/tasks/index.js` | 同上（`TASK_*` / `STORE_*` 等） |
| `src/host/capabilities/sketches/index.js` | 同上（`SKETCH_*`，若 host 侧有专属码） |
| `src/client/kernel/api.js` | `errorHintOf` 的分支改为「注册表查 → 通用兜底」；新增 `registerErrorHints()` |
| `src/client/capabilities/{projects,tasks,sketches}/constants.js`（或页面注册处） | 声明各能力的错误码用户文案 |
| `src/client/capabilities/sketches/viewmodel/use-sketch-panel.js`（新增） | 面板级项目记忆 / 自动打开上次草图 / 换项目清会话（从 `app.js` 迁入） |
| `src/client/capabilities/sketches/model/panel-memory.js`（可选，若拆纯函数） | `sketchProjectNameOf` 等纯函数（如需与 view 解耦） |
| `src/client/app.js` | `SketchesPanel` 只调 hook + 组 props；`__internals` 改为 import / re-export |
| `src/client/app-probe.js`（新增） | 原 `__internals` 内容（探针契约面） |
| `scripts/build-client.mjs` | `SOURCES` 登记新增文件 |
| `scripts/probe-host.mjs` / `scripts/probe-client.mjs` | 补「错误码注册表覆盖」「面板记忆搬迁等价性」「`__internals` 键名兼容」断言 |
| `README.md` / `docs/structure.md` / 本提案 §10 / `0049` 后续复跑 | INV-8 同变更同步（版本历史、kernel 边界描述） |

## 6. 行为变化

- 用户可见：**无**。错误码集合、文案、路由、存储、页面结构、面板行为均不变。
- 工具 / 契约可见：**无**。host 响应信封与码值不变；client 错误提示不变。
- 内部变化：错误码 / 文案的**归属**改变（kernel → 能力），组合根职责收窄；`app.js` 行数下降，`diagnose.mjs`
  的 M3 / M4 分数归零。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 能力码在 kernel 注册前被使用 → 落到兜底 500 | 错误码变成 `INTERNAL`，用户提示变差 | 保留「通用码兜底」并在探针锁定顺序；按提交 revert 对应能力 |
| 跨半身码表 / 文案不再天然同步 | 一侧漏注册 → 文案缺失或状态码错 | A3 的跨半身同值断言作为前置安全网（可先合入） |
| 面板记忆搬迁改变「切走再回来」时序 | 记住的项目 / 草图失效或多开 | client 探针补等价性断言（切面板 / 换项目 / 记住的项目失效三条路径）；revert 单个提交即可回到模块级内存 |
| `__internals` 外移改了探针引用的键名 | client 探针大面积失败 | `app.js` 保留同名 re-export；CI 红则先 revert 该文件 |
| 新增文件漏登记 `build-client.mjs` | 产物静默缺文件（构建器会报错） | 按构建器报错补登记；`pnpm check` 拦截 |

## 8. 验证

**自动化**

```bash
pnpm check                                   # 预期：全绿（退出码 0）
node scripts/build-client.mjs --check        # 预期：产物与源码一致（新增文件已登记 SOURCES）
node scripts/probe-host.mjs                  # 预期：全通过；新增「错误码注册表」断言组
node scripts/probe-client.mjs                # 预期：全通过；新增「面板记忆等价性」「__internals 键名兼容」断言
node .agents/skills/project-diagnose/scripts/diagnose.mjs --json
# 预期：M3 = 0、M4 = 0（拆分未做时 M4 ≤ 0 由探针导出外移保证）；verdict 不再是 coupling-high
grep -rn "TASK_\|PLAN_\|STORE_" src/host/kernel/ src/client/kernel/   # 预期：只剩通用兜底（或为空）
wc -l src/client/app.js                       # 预期：明显低于 869，且装配职责更纯
```

**验收标准**（可判定）

1. `diagnose.mjs --json` 的 `summary.points` 从 4 降为 0（或仅剩 1 分以内的记录项），`mustPropose` 为 false；
2. 两个热点分别落在**独立提交**，各自可单独 revert；
3. 错误码集合**逐一不变**（host 探针把响应码 / error.code 钉成用例）；
4. 面板行为三条路径（切面板回来 / 换项目 / 记住的项目失效）在 client 探针里断言通过。

**手动（实机）**：装入 profile → 重启该 profile 的 GUI → 走一遍「工作台 / 任务 / UI/UX」三入口 +
纳管冲突（409 提示）与示意图保存（409 `SKETCH_STALE`）——预期提示文案与行为与改前一致。

## 9. 需要你拍板

- [ ] 选哪条实现路径：**A1 + B1（推荐）** / A2 + B2 / A3 + B3 / 混合（请说明）
- [ ] 两个热点是否分成两次提交与两次验收（推荐：是，先 A 后 B，或先 B 的探针外移）
- [ ] 是否把 A3（跨半身同值断言）作为**先行安全网**单独合入（推荐：是）
- [ ] B1 的「面板记忆」所有权：留 `sketches` viewmodel（推荐）/ 下沉 model 纯函数

## 10. 实施记录

**2026-11-12 实施完成（v0.39.0，用户「按你推荐的来」= 路径 A1 + B1 + A3 先行）。**

按「先钉行为、再搬词表、最后搬组合根」的顺序分了 4 个提交，每步 `pnpm check` 全绿：

1. **A3 先行安全网**（探针，无运行代码改动）：`probe-host` 钉住 13 个能力错误码 → HTTP 状态；
   `probe-client` 钉住 11 个能力错误码 → 用户提示子串。解耦前后一字未动。
2. **A1 host**：`kernel/http.js` 收窄为 `GENERIC_STATUS_BY_CODE`（信封 / 请求体 / job / 会话桥）+ `registerErrorStatus()` 合并表 + 未注册码 500 兜底；
   `PROJECT_ERROR_STATUS` / `TASK_ERROR_STATUS` 移到能力 `index.js` 并在构造时注册；探针补「kernel 通用表零能力码 + 能力码可解析」。
3. **A1 client**：`kernel/api.js` 收窄为 `GENERIC_ERROR_HINTS` + `registerErrorHints(owner, 表)` + `errorHintsSnapshot()`；
   项目 / 任务的提示表写进各自 `constants.js` 并在模块加载时注册；探针补**跨半身同值断言**（能力码不得出现在 kernel 通用表；
   client 提示码集与 host 状态码集对齐，白名单 `PLAN_UNAVAILABLE`（client 合成码）/ `TEMPLATE_INVALID`、`MANIFEST_*`（走通用兜底）显式登记）。
4. **B1 组合根**：`sketches` 的面板记忆 / 自动打开 / 项目名回落下沉到 `viewmodel/use-sketch-panel.js`
   （`useSketchPanelSelection` / `useSketchPanelAutoOpen`，行为与 v0.37.0 逐条对齐）；`__internals` 探针导出面移到 `app-probe.js`。
   `app.js` 869 → 497 行。

**验证结果**：`pnpm check` 全绿（双探针 + 产物一致 + 文档闸门 + 台账 / 检索自测）；`diagnose.mjs --json` 由 **4 分 → 0 分（结构健康）**，
M3（契约双写）与 M4（组合根）归零；路由 / 存储 / 信封 / 页面 / 用户文案零变化。

**与提案的偏差**：无。A3 按建议作为独立提交先行合入；两个热点各自独立提交、可独立回滚。

**遗留**：批次 2（[0049](0049-project-audit.md) §5 的 8 处文档腐化）已在 v0.39.0 同变更修掉（`ui-sketch/v3` ×4、`docs/README.md` 索引行、`structure.md` 可写口径 ×2、`dev-loop-skills` 状态词 + `structure.md` §2 目录树）；批次 3（`file-layer` 拆分）仍待做。
