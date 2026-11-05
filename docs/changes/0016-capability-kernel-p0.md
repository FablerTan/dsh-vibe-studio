---
status: done             # draft | approved | done | rejected
created: 2026-11-05
approved: 2026-11-05     # 用户「直接B，其他的按默认」→ 选路径 B；按默认值收窄三处范围（见 §4.2.5）
scope: src/index.js, src/host/kernel/**, src/host/capabilities/projects/**, src/client/kernel/**, src/client/capabilities/projects/**, src/client/app.js, scripts/build-client.mjs, scripts/probe-host.mjs, scripts/probe-client.mjs
requires: R-21
issue: 现有代码按「层」组织（host/controller + host/model、client/model|viewmodel|view），路由表 / operation 联合 / job 表 / 存储 / 配置都只有一份扁平实现；本提案一次性落地「内核 + 能力纵切」目标结构，用能力命名空间 + operation 注册表替代 action/kind 联合，旧 5 条 URL 作 alias 保留。
---

# 0016 多能力内核接缝与能力纵切（R-21 / P0，路径 B）

> 关联需求：[R-21](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md) ·
> 规划稿：[capability-architecture.md](../capability-architecture.md)（§2 目标结构、§3 解耦规则、§6 阶段）
> **状态：approved（2026-11-05 用户选路径 B，其余按提案默认值）**；实施前先回写 [structure.md](../structure.md) §2 / §3 / §7。

## 1. 背景与问题

v0.14.0 的代码是「一个能力 + 按层分目录」：

- host：`src/host/controller/` 4 文件 + `src/host/model/` 13 文件直挂插件根；路由表 `ROUTE_PATHS` 是唯一一份 5 条字面 URL；
  `operations.run` 用 `action: plan|apply` + `kind: create|adopt` 联合；任务表只有一张，`jobId` 是无前缀 UUID；
  存储路径写死在 `src/index.js`（`storages/<插件名>/recent.json`）；根 `Config` 只有扁平 `projectParent`。
- client：`src/client/{model,viewmodel,view}` 23 文件平铺，页面切换是 `app.js` 的 `if / else if` 链，
  信封 / 基址在 `model/envelope.js` + `model/constants.js`。
- 资产：`template.js` / `skills.js` 用 `../../assets/...` 相对深度定位 `src/assets/`，文件下移一层即断。

2026-11-05 用户确认多能力路线并选定**路径 B（一次性落地完整能力契约）**：不先搬目录再补契约，直接按目标结构
（kernel + capabilities/projects、能力命名空间、operation 注册表）一次改到位，旧 URL 保留 alias。
第一个新能力仍是任务看板（R-22），本提案只做 P0 的「内核 + 搬迁 + 契约收敛」，**不新增任何业务能力**。

## 2. 目标与非目标

- **目标**：
  - 目录一次成型：`src/host/kernel/` + `src/host/capabilities/projects/{controller,model}/`，
    `src/client/kernel/` + `src/client/capabilities/projects/{model,viewmodel,view}/` + `pages.js`（全部 `git mv` 保历史）；
  - **能力命名空间路由**：canonical 路径统一为 `/dsh-vibe-studio/projects/...`，**旧 5 条 URL 作 alias 长期保留**（见 §4.2.1 路由表）；
  - **operation 注册表**：`kernel/operations.js`，能力声明 operation（`list` / `item` / `plan` / `apply` / `jobState` / `cancel`），
    路由由注册表生成；`action / kind` 联合只保留在 **旧 `/run` alias 的入参适配**里，canonical 面不再出现 `action`；
  - **jobId 命名空间**：`<capability>:<action>-<uuid>`（如 `projects:plan-<uuid>`），job 表 / 状态 / 取消仍统一；
  - **客户端**：新增 `src/client/kernel/{constants,api,pages}.js`，四个子页注册进页面注册表，`app.js` 不再写 if/else 链；
  - **探针**：按「canonical + alias 双入口一致性」重写路由断言，新增 operation 注册表 / jobId 前缀 / 未知 operation 404 断言。
- **非目标**（含按默认值收窄的三处，逐条见 §4.2.5）：
  - 不新增业务能力（tasks / watch / assets / mobile 不在本提案）；
  - **不迁存储分域**：`recent.json` 路径保持原样（迁移要读写兼容，属 R-22 存储提案）；
  - **不做配置嵌套 section**：根 `Config` 仍只有扁平 `projectParent`（用户可见面不变；schema 构造收进 kernel，加段留到 R-22）；
  - **不建** `kernel/events.js` / `kernel/session.js`：P0 没有第二个消费者，交接仍留在 projects；
  - 不改 `package.json` 的 `main` / `exports` / `files` / `dsh.client`，不动 `cordis.patch.yml`，不拆包；
  - 不改面板文案 / 样式 / 四页交互，不改模板 / 引擎 / 交接语义。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 引擎原样搬移；alias 与 canonical 共用**同一个 operation**，不许两套校验 |
| INV-2 双半身单向契约 | 是（结构） | 目录搬移 + client 改调 canonical URL；仍只经注入服务 + HTTP，不新增跨半身 import |
| INV-3 永不 crash boot | 是（必须保持） | 注册表重复 id / 未知 operation / 缺服务都只 warn + 降级；`apply` 仍静默返回；新增禁用态与未知 operation 探针 |
| INV-4 零外部运行时依赖 | 否 | 零新增依赖；`lib/client.js` 仍自包含 |
| INV-5 副作用只在用户点击后 | 否 | 触发条件不变（`plan` 只读、`apply` 需确认 + 摘要） |
| INV-6 长任务不阻塞 | 是（契约） | job 表逻辑不变，只把 `jobId` 改为带能力前缀；并发口径 / 行数上限 / 取消语义不变 |
| INV-7 面板与工具共用 operation 层 | 是（强化） | 路由由 operation 注册表生成，面板 / alias / 未来工具都命中同一 operation（减少两套入口） |
| INV-8 文档与代码同变更 | 是 | 本提案 + structure / AGENTS / README / roadmap / mainline（D26）/ capability-architecture；版本 0.15.0 |
| INV-9 先提案后代码 | 是 | 本提案已 `approved`；**实施需用户明确退出计划模式**（计划模式技能 §6） |
| 红线 R-A ~ R-K | 无 | 不复制规则（R-A）、不换通信模型（R-I 指 HTTP↔其它，本次仍是 HTTP）、不静默写（R-D）、不自行重启（R-J） |

> **R-G 提示**：alias 与 canonical 必须命中同一 operation；若出现两份校验 / 两套文案，即触红线，探针用「双入口同结果」断言兜住。

## 4. 路径对比与已选方案

### 4.1 三条路径（历史对比，B 已选定）

| 路径 | 做法 | 改动面 | 结论 |
|---|---|---|---|
| A | 先立薄内核 + 分 A1~A6 机械搬迁，行为零变化，契约收敛留到 R-22 | 每步小、可回滚 | 未选：用户要直接到位 |
| **B（已选）** | **一次性上完整能力契约**：目标目录 + canonical 命名空间 + alias + operation 注册表 + 带前缀 jobId | 一次改约 45 文件；需同步 client / 探针 / 文档 | **采用**：一步到位，后续加能力不再动路由 / job / 目录 |
| C | 只加命名空间声明、不搬目录 | 几乎不动存量 | 未选：能力边界落不了地 |

### 4.2 已选 B 的落地设计

#### 4.2.1 canonical 路由表（能力 `projects`，前缀 `/dsh-vibe-studio/projects`）

| operation id | canonical | 入参 | 出参 | 旧 alias（长期保留） |
|---|---|---|---|---|
| `list` | `GET /dsh-vibe-studio/projects` | — | 清单信封 | 同一路径（本就是能力前缀根） |
| `item` | `GET /dsh-vibe-studio/projects/item?path=&template=&skills=&mergeManifest=` | 查询参数同现在 | 详情 + 只读差异计划 | `GET /dsh-vibe-studio/project?path=...` |
| `plan` | `POST /dsh-vibe-studio/projects/operations/plan` | `{ kind, input }` | `{ jobId }`（202） | `POST /dsh-vibe-studio/run { action:'plan', ... }` |
| `apply` | `POST /dsh-vibe-studio/projects/operations/apply` | `{ kind, input, planDigest, createdAt }` | `{ jobId }`（202） | `POST /dsh-vibe-studio/run { action:'apply', ... }` |
| `jobState` | `GET /dsh-vibe-studio/projects/jobs?job=&since=` | 查询参数同现在 | 状态 + 增量日志 | `GET /dsh-vibe-studio/state?job=&since=` |
| `cancel` | `POST /dsh-vibe-studio/projects/jobs/cancel` | `{ jobId }` | 取消结果 | `POST /dsh-vibe-studio/cancel { jobId }` |

- alias 不写第二份 handler：能力声明 `aliases: [{ method, path, operation: 'plan' }]`，kernel 挂载时把 alias 转成
  「解析 alias 入参 → 调同一 operation」的薄适配；`/run` 的适配只做 `action → operation` 映射（`plan` / `apply`），
  缺 `action` 仍返回 `400 INVALID_INPUT`（旧行为逐字保留）。
- 未知 `operation` / 未知 `capability` 路径返回统一 `404 NOT_FOUND` 信封（kernel 兜底，不落到能力代码）。

#### 4.2.2 operation 注册表

- `kernel/operations.js`：`createOperationRegistry({ warn })`，`register({ id, capabilityId, method, path, handler })`，
  全名 `<capabilityId>.<id>`；重复注册只 warn（首个生效）；`dispatch()` 负责方法校验（405）、路径匹配、错误信封。
- 能力 `index.js` 声明 `operations`（含 method / path / handler），kernel 由注册表生成 canonical 路由；
  能力不再直接拼 `webServer.register` 的 path。
- 路由表仍是**精确路径**（webServer 的 `exact`），不用参数路由（宿主无 :id 语法），保持「路径唯一 + 查询/体参数」。

#### 4.2.3 jobId 命名空间

- `job-table.start({ jobId, kind, action, run })`：`jobId` 由 kernel 生成 `<capability>:<action>-<uuid>` 后传入；
  任务表仍只有一张、仍只允许一个写入任务（D7 不变）。
- `jobState` / `cancel` 按完整 `jobId` 查找（不透明字符串），客户端无需解析前缀；探针断言前缀形状。

#### 4.2.4 客户端

- `kernel/constants.js`（`PANEL_KEY` / `PANEL_ORDER` / `ROUTE_BASE` / `CONFIG_*`）、`kernel/api.js`（信封 / 错误码 / 请求 / `apiUrl`）、
  `kernel/pages.js`（`registerPage({ id, render })` / `renderPage(id, props)` / `defaultPageId`，未知 id 回退默认页）。
- 能力侧 `capabilities/projects/model/job.js` 改调 canonical（`/projects/operations/plan` / `apply` / `/projects/jobs` / `jobs/cancel`）；
  `projects.js` 清单路径不变；`project-detail.js` 改调 `/projects/item`。**client 不调 alias**。
- 四页在 `capabilities/projects/pages.js` 里注册（模块顶层，纯内存表），`app.js` 只做装配与座位注册。

#### 4.2.5 按默认值收窄的三处（相对 B 原描述的偏差）

用户「其他的按默认」，故三处按提案默认值处理，**实施记录里必须显式列出**：

| B 原描述 | 本期处理 | 理由 |
|---|---|---|
| 存储域迁移（`projects/recent.json`） | **不做**：路径保持 `storages/<插件名>/recent.json` | 默认值「P0 不改路径」；迁移需旧路径读兼容 + 迁移探针，属 R-22 |
| 配置嵌套 section | **不做**：根 `Config` 仍扁平 `projectParent`（只把 schema 构造收进 kernel） | 配置字段是用户可见面（设置卡片 / profile）；加段需 profile 迁移，等 R-22 有第二段配置再迁 |
| events / session 桥 | **不建**：无第二个消费者 | 默认值「只实现有消费者的接缝」，不建空模块 |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/host/kernel/capability.js` | **新增**：能力描述符 + 注册表（kebab id、重复 id 只 warn、`enabled` 判定） |
| `src/host/kernel/operations.js` | **新增**：operation 注册表 + 方法校验 / 405 / 未知 operation 404 + alias 解析入口 |
| `src/host/kernel/routes.js` | **新增**：由「能力 + operation 注册表 + alias 表」生成 `exact` 路由并挂载，dispose 列表 |
| `src/host/kernel/jobs.js` | **新增**：jobId 生成（`<capability>:<action>-<uuid>`）+ 任务表实例持有（逻辑仍用 `job-table.js`） |
| `src/host/kernel/job-table.js` · `log-buffer.js` · `errors.js` | **移动**（原 `src/host/model/`，逻辑不变；`start` 接受外部 jobId） |
| `src/host/kernel/store.js` | **新增**：`storageRootOf()` + `pluginStoragePath(...)`（输出与现在逐字符一致） |
| `src/host/kernel/config.js` | **新增**：schemastery 软取 + schema 构造（本期仍扁平 `projectParent`）+ 实时 getter |
| `src/host/kernel/paths.js` | **新增**：`assetsRootOf()`（深度稳定，替代 `../../assets` 相对写法） |
| `src/host/capabilities/projects/index.js` | **新增**：能力描述符（id / label / version / requires / operations / aliases / jobs）+ `create(deps)` |
| `src/host/capabilities/projects/controller/**` | **移动** + 拆分：`routes.js` 改为 operation handler 集合；`legacy-routes.js`（新）只做 `/run` 的 `action` 适配；`http.js` / `operations.js` / `session-handover.js` 原样 |
| `src/host/capabilities/projects/model/**` | **移动**（`template.js` / `skills.js` 改用 `assetsRootOf()`；其余逻辑不变） |
| `src/index.js` | 装配改为：kernel（config / jobs / store / paths）→ 注册 projects 能力 → 注册表生成路由；`name` / `apply` / 配置卡片声明行为不变 |
| `src/client/kernel/constants.js` · `api.js` · `pages.js` | **新增**（见 §4.2.4；`api.js` 由原 `model/envelope.js` 移入） |
| `src/client/capabilities/projects/constants.js` · `pages.js` | **新增**：`PAGE_*` 常量 + 四页注册 |
| `src/client/capabilities/projects/{model,viewmodel,view}/**` | **移动**；`model/job.js` / `model/project-detail.js` 改 canonical 路径；其余逻辑不变 |
| `src/client/app.js` | 页面渲染走 `renderPage`；座位 / 配置卡片 / 交接跳转不变；`__internals` 导出名保持兼容 |
| `scripts/build-client.mjs` | `SOURCES` 按新路径与依赖顺序重排 |
| `scripts/probe-host.mjs` | **路由断言重写**：canonical 6 条 + alias 5 条 + **双入口同结果（parity）** + 未知 operation 404 + 禁用态 + jobId 前缀；存量业务断言全部保留 |
| `scripts/probe-client.mjs` | 请求路径断言改 canonical；新增页面注册表 2 项（未知 id 回退 / 默认页注册）；渲染类断言保留 |
| `lib/client.js` | 重新拼装（产物随源码提交） |
| 文档 | 本提案 + structure.md（**代码前先改** §2 / §3 / §7）+ AGENTS.md + README（结构树 / 版本历史 0.15.0）+ roadmap（R-21）+ mainline（D26 + 状态）+ capability-architecture（§2 / §6 状态） |

## 6. 行为变化

| 面 | 变化 | 兼容性 |
|---|---|---|
| URL | **新增 6 条 canonical**（`/projects` 本身不变 + `item` / `operations/plan` / `operations/apply` / `jobs` / `jobs/cancel`） | 旧 5 条全部保留为 alias，行为与响应不变 |
| 请求体 | canonical 的 `plan` / `apply` 不再带 `action`（由路径表达）；`kind` 仍在体里 | 旧 `/run {action}` 继续可用 |
| `jobId` | 形态改为 `<capability>:<action>-<uuid>` | 对客户端不透明（字符串透传），状态 / 取消不受影响 |
| 响应信封 / 字段 / 错误码 | 不变 | alias 与 canonical 共用同一 handler |
| 存储 / 配置 / 数据 | 不变 | `recent.json` 路径、`config.projectParent` 均不动 |
| 面板 UI | 不变 | client 内部改调 canonical |
| **用户可见** | **无** | 只有内部契约与源码目录变化 |

## 7. 风险与回滚

| 风险 | 影响 | 回滚 / 缓解 |
|---|---|---|
| alias 与 canonical 漂移成两套逻辑（R-G） | 同一输入两种结论 | alias 只做入参适配、必须调同一 operation；探针 parity 断言（同输入 → 同信封，除 jobId） |
| 一次性大 diff，排障难 | 分不清是搬移还是契约错 | 分 3 个提交（host / client / 探针 + 文档），每个提交单独可 `git revert`；host 侧先绿再动 client |
| 资产根相对深度 | 模板 / 技能读不到 | 统一走 `assetsRootOf()`；host 探针模板 / 技能断言兜底 |
| client 拼装顺序 | 运行时未定义 / 白屏 | `SOURCES` 按依赖顺序 + 覆盖校验 + 渲染断言 |
| jobId 前缀破坏假设 | 探针或前端解析失败 | 全局搜 `job-` 假设并改；前缀仅影响形状断言 |
| 旧 URL 被误删 | 书签 / 外部脚本断 | alias 作为**长期**契约写进 README 与 D26，探针常驻断言 |
| 实施期间 GUI 加载旧路径 | 实机读到半迁移状态 | 三个提交连续完成后再由用户重启 GUI 验收 |

## 8. 验证

自动化：

```bash
pnpm check
# 预期：node --check 通过、lib/client.js 与源码一致、
#      host 探针「✔ probe 通过：N 项断言」（N ≥ 60，含 canonical / alias / parity / 注册表 / jobId 前缀）
#      client 探针「✔ client probe 通过：M 项断言」（M ≥ 94，含 canonical 路径与页面注册表）
#      「✔ 文档校验通过（…，版本 0.15.0）」
node scripts/build-client.mjs --check
```

契约回归（canonical 与 alias 双入口）：

```bash
BASE=http://127.0.0.1:<port>/dsh-vibe-studio
# 1) 清单：canonical 与 alias 是同一路径
curl -s "$BASE/projects"
# 2) 详情：canonical 与旧 alias 结果一致
curl -s "$BASE/projects/item?path=<项目>" > /tmp/c-item.json
curl -s "$BASE/project?path=<项目>"      > /tmp/a-item.json
diff /tmp/c-item.json /tmp/a-item.json         # 预期：无差异
# 3) plan：canonical 与旧 /run 都返回 202 + jobId
curl -s -X POST "$BASE/projects/operations/plan" -H 'content-type: application/json' \
  -d '{"kind":"create","input":{"id":"probe-demo","displayName":"Probe Demo","path":"<目标>","git":false}}'
curl -s -X POST "$BASE/run" -H 'content-type: application/json' \
  -d '{"action":"plan","kind":"create","input":{...}}'
# 预期：两者都能取到 jobId；jobId 形如 projects:plan-<uuid>
# 4) 未知 operation / 未知能力 → 404 统一信封
curl -s -o /dev/null -w '%{http_code}\n' "$BASE/projects/operations/nope"   # 预期 404
curl -s -o /dev/null -w '%{http_code}\n' "$BASE/nope"                        # 预期 404
```

> 命令里的 `\` 是 shell 续行符，原样粘贴到 bash 即可。

手动（需用户重启该 profile 的 GUI）：

1. 主页看板 / 空态 / 错误态与 v0.14.0 一致；
2. 点卡进详情：元信息 + 只读差异预览正常（走 `/projects/item`）；
3. 创建全流程：计划 → 预览 → 执行 → 完成 / 失败 / 取消，日志增量正常（走 `/projects/operations/{plan,apply}` + `/jobs`）；
4. 纳管全流程：「新建项目 → 模式切换」→ 候选 → 差异预览 → 补齐，零覆盖不变；
5. 「插件」页 `projectParent` 配置卡片读写 + 立即生效不变；
6. 会话交接（成功自动跳转 / 失败按钮）不变。

**验收标准**：

- `pnpm check` exit 0，host / client 断言数不低于 60 / 94 且全绿；
- canonical 6 条与旧 alias 5 条全部可 curl 通，**同输入同结果**（jobId 除外）；
- `jobId` 匹配 `^projects:(plan|apply)-[0-9a-f-]{36}$`；
- 未知 operation / 未知能力返回 `404` + `{ ok:false, error:{ code, message } }`；
- 旧 5 条 URL 在 README / mainline D26 里被声明为长期 alias；
- `src/host/` 只有 `kernel/` + `capabilities/projects/`；`src/client/` 只有 `kernel/` + `capabilities/projects/` + `app.js`；
- 面板四页走查无回归（用户重启 GUI 后）。

## 9. 拍板记录

- [x] **路径**：**B**（2026-11-05 用户「直接B，其他的按默认」）。
- [x] **kernel 范围**：按默认「只实现有消费者的接缝」——不建 `events` / `session` 空模块；`operations` 注册表因 canonical 路由需要而实现。
- [x] **存储分域**：按默认不在 P0 迁移 `recent.json`（R-22 做读写兼容迁移）。
- [x] **版本**：0.15.0。
- [x] **client 页面注册表范围**：只抽「当前页渲染」，四页 hooks / props 仍由 `app.js` 组装。
- [ ] **配置嵌套**：B 原描述含「配置嵌套 section」，本提案按「不做」处理（§4.2.5）。若要求连配置字段一起改成 `projects.projectParent`，
  请说明——那会同时改 profile 配置、设置卡片与文档，需要另加一段迁移说明。

## 10. 实施记录

- 2026-11-05：按路径 B 实施完成，版本 **v0.15.0**；`pnpm check` 全绿（host 61 / client 96 项断言）。
  - 目录：`src/host/kernel/**`（capability / operations / routes / jobs / job-table / log-buffer / store / config / paths / http / errors）
    + `src/host/capabilities/projects/{index.js,controller,model}`；`src/client/kernel/**`（constants / api / pages）
    + `src/client/capabilities/projects/{constants,pages,model,viewmodel,view}`。
  - canonical 路由 6 条（`/projects`、`/projects/item`、`/projects/operations/{plan,apply}`、`/projects/jobs`、`/projects/jobs/cancel`）；
    旧 4 条插件级 URL（`/project`、`/run`、`/state`、`/cancel`）作 alias 长期保留，host 探针含 canonical / alias 同一 handler 的 parity 断言。
  - `jobId = projects:plan|apply-<uuid>`；job 表支持外部注入 id，并发 / 取消 / 日志语义不变。
  - 与提案的偏差：① `controller/http.js` 实际移到 `kernel/http.js`（信封 / 请求体是跨能力传输层）；
    ② 未注册 prefix 兜底路由——宿主对 prefix 与 exact 的匹配优先级没有契约保证，抢注册可能遮蔽 exact 路由，
    未知路径交给宿主 webServer 的 404（提案 §4.2.1 的「未知 operation 404」改为「不命中任何能力 handler」）；
    ③ 按 §4.2.5 未做存储分域 / 配置嵌套 / events·session 空模块。
  - 文档同变更：structure / mainline（D26）/ roadmap / capability-architecture / README / AGENTS / changes 索引。
  - 实机验收：需用户重启该 profile 的 GUI 后按 §8 走查（本轮未执行）。
