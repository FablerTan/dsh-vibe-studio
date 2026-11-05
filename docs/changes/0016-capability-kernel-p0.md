---
status: draft            # draft | approved | done | rejected
created: 2026-11-05
approved:                # 用户选路后填写
scope: src/index.js, src/host/kernel/**, src/host/capabilities/projects/**, src/client/kernel/**, src/client/capabilities/projects/**, src/client/app.js, scripts/build-client.mjs, scripts/probe-host.mjs, scripts/probe-client.mjs
requires: R-21
issue: 现有代码按「层」组织（host/controller + host/model、client/model|viewmodel|view），路由 / job / 存储 / 配置都只有一份扁平实现；接入第二个能力（任务看板 R-22）前，先把薄内核接缝立起来并把现有代码机械搬进 capabilities/projects，本次要求行为零变化。
---

# 0016 多能力内核接缝与能力纵切（R-21 / P0）

> 关联需求：[R-21](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md) ·
> 规划稿：[capability-architecture.md](../capability-architecture.md)（结论与阈值，本提案只落地其中的 **P0**）
> 阶段定义：P0 = 抽 kernel + 机械搬迁，**不新增能力、不改 URL / 数据形状 / UI**（capability-architecture §6）。

## 1. 背景与问题

v0.14.0 的代码是「一个能力 + 按层分目录」：

- host：`src/host/controller/`（HTTP / 路由 / operation / 交接适配）4 文件 + `src/host/model/`（引擎 / 发现 / 任务 / 缓存 / 资产）13 文件，
  全部直接挂在插件根下；路由表 `ROUTE_PATHS` 是唯一一份 5 条字面 URL，`operations.run` 用 `action: plan|apply` + `kind: create|adopt` 联合，
  任务表 `job-table.js` 只有一张，存储路径写死在 `src/index.js`（`storages/<插件名>/recent.json`）。
- client：`src/client/{model,viewmodel,view}` 23 文件平铺，页面切换是 `app.js` 里的一条 `if / else if` 链，
  信封与请求基址在 `model/envelope.js` + `model/constants.js`，四个子页共用同一份 model。
- 资产：`src/host/model/template.js` / `skills.js` 用 `../../assets/...` 的**相对深度**定位 `src/assets/`，
  文件一旦下移一层就断（见 §4.1 的搬迁难点）。

2026-11-05 用户确认多能力路线（[capability-architecture.md](../capability-architecture.md)）：**单包单行 + 模块化单体**，
第一个新能力定为任务看板（R-22）。如果直接往现有结构里加 tasks，会立刻出现四类放大耦合：

1. 路由：再往 `run` 的 `action/kind` 联合塞值，`state.result` 变成多形状 union，client 无法稳定解析（规划 §3 第 3 条）；
2. 任务：一张 job 表里混两种能力的并发 / 取消语义，日志与结果形状互相污染（§3 第 4 条）；
3. 存储：项目的「最近缓存」与任务的看板数据挤同一层目录，没法按能力分域与迁移（§3 第 5 条）；
4. 配置：根 `Config` 只有 `projectParent`，加 `tasks` 段时没有聚合位置（§3 第 6 条）。

所以 P0 先做一件事：**把「内核接缝」与「能力纵切」的物理边界立起来，让现有代码原样搬进去，行为零变化**；
新能力的契约与扩展点由 R-22 自己的提案来加（不预防性抽象，规划 §1.1 官方口径）。

## 2. 目标与非目标

- **目标**（P0 范围）：
  - 新增 `src/host/kernel/`：能力注册表、路由挂载、任务表 / 日志缓冲（移位）、分域存储路径、配置聚合、资产根定位、共享错误；
  - 新增 `src/client/kernel/`：插件身份常量、HTTP 信封 / 请求、**页面注册表**（能力把自己的页面注册进工作台壳）；
  - 现有 host 代码搬到 `src/host/capabilities/projects/{controller,model}/`，client 代码搬到
    `src/client/capabilities/projects/{model,viewmodel,view}/` + `pages.js`，全部用 `git mv` 保留历史；
  - 5 条 URL、请求 / 响应形状、错误码、`jobId` 形状、`recent.json` 路径、面板交互**全部不变**；
  - 探针按能力重组：host 探针补 kernel 断言（54 → 60），client 探针补页面注册表断言（94 → 96），存量断言全部保留。
- **非目标**（明确不做，留给后续阶段 / 提案）：
  - 不新增任何业务能力（tasks / watch / assets / mobile 都不在 P0）；
  - 不改 URL 命名空间：**不加** `/dsh-vibe-studio/<capability>/...` 前缀，也不加 alias（P1 起新能力才用前缀，旧 5 条长期保留）；
  - 不改 `operations.run` 的 `action / kind` 联合，不建 operation 注册表（等 R-22 的真实第二形状出现再抽）；
  - 不改 jobId 格式、不改 job 表并发语义、不迁 `recent.json` 到分域子目录（迁移要读写兼容，属 R-22 的存储提案）；
  - 不建 `kernel/events.js`、`kernel/session.js`：P0 没有第二个消费者，交接仍留在 projects（避免空模块）；
  - 不拆包、不动 `package.json` 的 `main` / `exports` / `files` / `dsh.client`、不动 `cordis.patch.yml`；
  - 不改任何用户可见文案、样式、交互。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 引擎代码原样搬移，不复制、不改语义；资产仍在 `src/assets/` 唯一一份 |
| INV-2 双半身单向契约 | 是（结构） | 只是目录搬移：client 仍只经注入服务 + HTTP 路由，host 仍只用 `ctx` + `node:`；不新增跨半身 import |
| INV-3 永不 crash boot | 是（必须保持） | 注册表重复 id / 禁用能力 / 缺服务都只 warn + 降级；`apply` 仍静默返回；新增「禁用态不注册路由」探针 |
| INV-4 零外部运行时依赖 | 否 | 纯文件搬移 + 自研薄内核；零新增依赖，`lib/client.js` 仍自包含 |
| INV-5 副作用只在用户点击后 | 否 | 读写路径与触发条件不变；搬迁不引入新写盘点 |
| INV-6 长任务不阻塞 | 是（移位） | `job-table` / `log-buffer` 只换目录，行数上限 / 并发口径 / 取消语义不变（探针存量断言即回归） |
| INV-7 面板与工具共用 operation 层 | 否 | operation 层仍是同一份，只是路径变为 `capabilities/projects/controller/operations.js` |
| INV-8 文档与代码同变更 | 是 | 本提案 + structure / AGENTS / README / roadmap / mainline（D26）/ capability-architecture 同变更；版本 0.15.0 |
| INV-9 先提案后代码 | 是 | 本提案即产物；**用户选路前不动代码** |
| 红线 R-A ~ R-K | 无 | 不复制规则（R-A）、不堆入口（R-E）、不引依赖（R-C）、不换通信模型 / 数据形状（R-I）、不自行重启（R-J） |

## 4. 实现路径（≥ 2 条，先选路）

### 4.1 搬迁的三个真实难点（路径差异都源于此）

1. **资产根相对深度**：`template.js` / `skills.js` 用 `new URL('../../assets/...', import.meta.url)`；下移到
   `capabilities/projects/model/` 后同一表达式会指向 `src/host/capabilities/assets/`。必须把资产根集中成
   `kernel/paths.js` 的 `assetsRootOf()`（从 kernel 出发 `../../assets/` 深度稳定），否则模板 / 技能静默读不到。
2. **白盒探针**：`scripts/probe-host.mjs` 直接 import 5 个内部模块（`log-buffer` / `job-table` / `manifest` / `template` / `discover`），
   搬移必须同步这 5 条 import；`scripts/build-client.mjs` 的 `SOURCES` 也要按新路径重排（漏登记会被覆盖校验直接拦下）。
3. **client 拼装是「拼接顺序」而非模块系统**：文件之间靠函数声明提升互相引用，页面注册表必须排在
   `app.js` 之前、能力页面之后；顺序错会变成运行时未定义（只有探针能拦住）。

### 4.2 三条路径

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）** | **先立薄内核 + 再机械搬迁**：①回写 `structure.md`；②新建 `src/host/kernel/`（capability / routes / job-table / log-buffer / store / config / errors / paths）与 `src/client/kernel/`（constants / api / pages），先只有 projects 一个消费者；③`git mv` 现有代码进 `capabilities/projects/`；④入口 `src/index.js` 改走「注册表 → 挂路由」，`app.js` 改走「页面注册表 → 渲染」；⑤探针只改 import + 补 kernel / 页面注册表断言 | 新增 8 + 3 文件，移动 host 17 / client 23 文件，改 index / app / build-client / 两个探针；URL / 形状 / UI 零变化 | 风险低且可分段验证：每步独立提交、每步 `pnpm check` 全绿；抽象可能偏薄（只有 1 个消费者），由 R-22 检验并在那时补 | **推荐**：唯一同时满足「行为零变化 + 建立物理边界 + 每步可回滚」的路径 |
| B | **一次性上完整能力契约**：capability 描述符全字段 + 路由命名空间（`/dsh-vibe-studio/projects/...` + 旧 URL alias）+ operation 注册表 + jobId 前缀 + 存储域迁移（`projects/recent.json`）+ 配置嵌套 section + events / session 桥，全部一次落地 | 新增 / 改动约 45 文件；探针重写；client API 基址改造 | diff 大、一次性验证，**必然产生行为变化**（URL、jobId、存储路径、配置形状），违背 P0「行为零变化」验收；出问题时难判断是搬迁还是契约变更导致 | 不推荐：等于「大爆炸重构」，违反 capability-architecture §6「禁止大爆炸」 |
| C | **只加命名空间与注册表、不搬目录**：新增 `capabilities/index.js` 声明 projects 能力 + kernel 只做路由前缀与事件，文件仍留在 `src/host/{controller,model}` / `src/client/{model,viewmodel,view}` | 新增 3~4 文件，几乎不动存量 | 改动最小，但目录仍按「层」切，能力边界只停留在声明层面；R-22 加 tasks 时 import 依旧横穿，P0 目标落空，搬迁债推到 P1 | 不推荐：省了今天的 diff，换来下一阶段更大的迁移 |

### 4.3 路径 A 的分步（每步一个提交，逐步 `pnpm check`）

| 步骤 | 内容 | 该步验收 |
|---|---|---|
| **A1 结构文档先行** | 回写 [structure.md](../structure.md) §2 目标布局（kernel + capabilities/projects，标注哪些是 P0 已建、哪些仍为规划）、§3 依赖方向、§7 迁移路线第 5 步；同步 [AGENTS.md](../../AGENTS.md) 目录地图 | 纯文档：`pnpm check` 全绿，无源码变化 |
| **A2 host kernel 骨架** | 新建 `capability.js`（描述符 + 注册表：kebab id 校验、重复 id 只 warn 且首个生效、`enabled === false` 跳过）、`routes.js`（按描述符的 `routes` 用 `webServer.register` 挂载，单条失败只 warn，返回 dispose 列表）、`paths.js`（`assetsRootOf()`）、`store.js`（`storageRootOf()` + `pluginStoragePath(...)`，产出路径与现在完全一致）、`config.js`（schemastery 软取 + 扁平 schema 构造 + `normalizeConfig` getter）；旧目录先不动 | 探针新增 kernel 断言（+6）：重复 id 不抛且首个生效、禁用能力不产生路由、路由挂载失败只 warn、存储路径形状不变、资产根存在、配置 getter 实时读 |
| **A3 host 搬迁** | `git mv` `src/host/controller/*` → `capabilities/projects/controller/`、`src/host/model/*` → `capabilities/projects/model/`（`errors` / `job-table` / `log-buffer` 移入 kernel）；新增 `capabilities/projects/index.js`（描述符 + `createRoutes(deps)`，路由表仍是那 5 条字面 URL）；`src/index.js` 改为「建 job 表 → 建 projects 能力 → 注册表挂路由」；`template.js` / `skills.js` 改用 `assetsRootOf()`；探针 5 条 import 改路径 | host 60 项断言全绿（存量 54 项语义不变），`curl` 5 条 URL 响应与搬迁前逐字节一致（见 §8） |
| **A4 client kernel** | 新建 `kernel/constants.js`（`PANEL_KEY` / `PANEL_ORDER` / `ROUTE_BASE` / `CONFIG_*`）、`kernel/api.js`（由 `model/envelope.js` 移入，含 `apiUrl` / 信封 / `StudioApiError`）、`kernel/pages.js`（`registerPage({ id, render })` / `renderPage(id, props)` / `defaultPageId`，未知 id 回退默认页）；`app.js` 的 `if/else if` 链改为注册表渲染；`SOURCES` 先补 kernel 三项（此时页面仍指旧文件） | client 96 项：存量 94 项语义不变 + 新增 2 项（未知 page 回退 / 默认页可注册） |
| **A5 client 搬迁** | `git mv` `model` / `viewmodel` / `view` → `capabilities/projects/`；新增 `capabilities/projects/constants.js`（`PAGE_*` 等能力侧常量）与 `capabilities/projects/pages.js`（把四个子页注册进 kernel，模块顶层注册，非宿主副作用）；`SOURCES` 按「kernel → 能力 model → viewmodel → view → pages → app」重排 | client 96 项全绿；`lib/client.js` 重新拼装并提交 |
| **A6 回写与验收** | README 版本历史 / 结构树 / AGENTS / roadmap（R-21 → ✅）/ mainline（D26 + 状态）/ capability-architecture（§2 标注 P0 已实现范围、§6 P0 置 done）；版本 0.15.0；实机走查 | `pnpm check` 全绿 + 实机四页走查（§8） |

> A2 / A4 是「加接缝」，A3 / A5 是「搬文件」；分开提交是为了出问题时能一眼定位是「接缝错」还是「路径错」。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/host/kernel/capability.js` | **新增**：`defineCapability` / `createCapabilityRegistry({ warn })`（`register` / `get` / `list` / `enabled` 判定，重复 id 只 warn） |
| `src/host/kernel/routes.js` | **新增**：`mountRoutes(scope, { registry, warn })` → 逐能力逐路由 `webServer.register`，返回 dispose 数组；单条失败 warn 不抛 |
| `src/host/kernel/paths.js` | **新增**：`assetsRootOf()`（`src/assets/`，深度稳定） |
| `src/host/kernel/store.js` | **新增**：`storageRootOf()`（`DSH_HOME` 优先）+ `pluginStoragePath(...)`（P0 输出仍是 `storages/<name>/recent.json`） |
| `src/host/kernel/config.js` | **新增**：schemastery 软取 + 扁平 schema 构造（P0 字段仍只有 `projectParent`）+ `normalizeConfig` 实时 getter |
| `src/host/kernel/errors.js` | **移动**（原 `src/host/model/errors.js`，内容不变） |
| `src/host/kernel/job-table.js` | **移动**（原 `src/host/model/job-table.js`，内容不变） |
| `src/host/kernel/log-buffer.js` | **移动**（原 `src/host/model/log-buffer.js`，内容不变） |
| `src/host/capabilities/projects/index.js` | **新增**：能力描述符（`id: 'projects'` / `label` / `version` / `requires: ['webServer']` / `jobs.kinds: ['projects']` / `routes`）+ `createRoutes(deps)`（内部装配 controller 与 model） |
| `src/host/capabilities/projects/controller/**` | **移动**（http / routes / operations / session-handover；`ROUTE_PATHS` 5 条字面 URL 不变） |
| `src/host/capabilities/projects/model/**` | **移动**（apply / discover / git / handover / manifest / plan / recent-store / skills / template / template-variables；`template.js` / `skills.js` 改用 `assetsRootOf()`） |
| `src/index.js` | 只改装配：`Config` 与配置 getter 走 kernel，job 表 / 存储根走 kernel，注册 projects 能力并由 kernel 挂路由；`name` / `apply` / `configureSettingsPresentation` 行为不变 |
| `src/client/kernel/constants.js` | **新增**：面板 key / 排序 / 路由前缀 / 配置命名空间与字段（来自原 `model/constants.js` 的插件级部分） |
| `src/client/kernel/api.js` | **新增**：`ROUTE_BASE` / `apiUrl` / 信封解析 / `StudioApiError` / `requestEnvelope`（原 `model/envelope.js` + `constants.js` 的地址部分） |
| `src/client/kernel/pages.js` | **新增**：页面注册表 `registerPage` / `renderPage` / `defaultPageId`，未知 id 回退默认页 |
| `src/client/capabilities/projects/constants.js` | **新增**：`PAGE_HOME` / `PAGE_CREATE` / `PAGE_ADOPT` / `PAGE_DETAIL` 等能力侧常量（由原 `model/constants.js` 拆出） |
| `src/client/capabilities/projects/pages.js` | **新增**：把四个子页 `registerPage({ id, render })` 进 kernel（模块顶层注册，纯内存表） |
| `src/client/capabilities/projects/model/**` · `viewmodel/**` · `view/**` | **移动**（23 → 21 文件，`envelope` / `constants` 已拆入 kernel / 能力常量；内容除 import 级调整外不变） |
| `src/client/app.js` | 装配改造：页面渲染走 `renderPage`（默认页由能力注册），座位注册 / 配置卡片 / 交接跳转逻辑不变；`__internals` 导出名保持不变（探针零改动地复用） |
| `scripts/build-client.mjs` | `SOURCES` 按新路径与新顺序重排（kernel → 能力 model → viewmodel → view → pages → app） |
| `scripts/probe-host.mjs` | 5 条内部 import 改新路径；新增 §2.5 kernel 断言（+6）；存量 54 项不动 |
| `scripts/probe-client.mjs` | 新增 2 项页面注册表断言（未知 id 回退、默认页注册）；存量 94 项不动 |
| `lib/client.js` | 重新拼装（产物随源码提交） |
| 文档 | 本提案 + `docs/changes/README.md`（索引 / 叙事）+ `docs/roadmap.md`（R-21）+ `docs/structure.md`（目标布局 / 迁移路线，**代码前先改**）+ `docs/mainline.md`（D26 + 状态）+ `docs/capability-architecture.md`（§2 / §6 状态）+ `README.md`（结构树 / 版本历史 0.15.0）+ `AGENTS.md` |

> `package.json` 的 `files: ["src/**/*.js", "src/assets/**/*", ...]` 已覆盖新目录，**不需要改**；`cordis.patch.yml` 不动。

## 6. 行为变化

**无。** 这是纯结构搬迁 + 薄接缝，逐项对照：

| 面 | 是否变化 | 依据 |
|---|---|---|
| 5 条 URL（`projects` / `project` / `run` / `state` / `cancel`） | 不变 | 路由表原样搬入能力，仍注册字面路径 |
| 请求 / 响应字段、错误码、HTTP 状态映射 | 不变 | `http.js` / `errors.js` / `operations.js` 原样 |
| `jobId` 形状、并发口径、日志增量与上限 | 不变 | `job-table` / `log-buffer` 只移位，逻辑零改动 |
| 项目锚点 `vibe-studio.json` / 最近缓存 `storages/<name>/recent.json` | 不变 | 存储路径 helper 输出与现在逐字符一致 |
| 配置项 `config.projectParent`（含 volatile 即时生效） | 不变 | schema 仍扁平同名字段，getter 语义不变 |
| client 座位（`main` / `sidebar.panellist` / `plugins.bundle.config`）、页面与文案 | 不变 | 注册代码原样，渲染由注册表分派 |
| 会话交接 / git / hook / 模板 / skills | 不变 | 引擎与适配器原样 |
| **唯一可见变化** | 源码目录与探针 import 路径 | 不面向用户 |

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 资产根相对深度算错 | 模板 / 技能清单读不到（`templates` / `skills` 为空，创建失败） | 集中在 `kernel/paths.js`；host 探针已有模板 / 技能断言，A3 全绿才算完成；出错只改一处 |
| client 拼装顺序错 | 运行时未定义引用，面板白屏 | `SOURCES` 按依赖方向重排，`build-client` 覆盖校验 + 96 项渲染断言拦截；回滚只看 A4 / A5 两个提交 |
| 白盒探针 import 漏改 | `pnpm check` 直接失败（import 不存在），不会静默 | 失败即显式；按报错补 5 条路径 |
| 注册表抽象偏薄（只有 projects 一个消费者） | R-22 接入时可能要改接口 | P0 只实现有消费者的接缝；`events` / `operations 注册表` / `session 桥` 明确推迟到真正的第二形状出现，接口改动成本被限制在 kernel 内部 |
| 搬迁期间 GUI 仍加载旧路径 | 实机热重载可能读到半迁移状态 | 分步提交且每步 `pnpm check` 全绿；实机验证统一放在 A6 之后，由用户重启该 profile 的 GUI |
| 历史丢失（若用「删了重建」） | `git blame` / 追溯断 | 全部用 `git mv`，改名与内容改动分离在两个提交里 |
| 文档配对闸门（INV-8） | `pnpm check` 在只改源码的中间提交上失败 | 每步提交都带一份 docs 改动（A1 起即同步 structure / AGENTS）；不使用 `--allow` 豁免 |

**回滚**：每一步是独立提交，`git revert <该步提交>` 即可恢复到该步之前；由于 URL / 数据 / UI 零变化，回滚不涉及数据迁移或用户操作。

## 8. 验证

自动化（每一步都跑，最终一次全绿）：

```bash
pnpm check
# 预期：node --check 通过、lib/client.js 与源码一致、
#      「✔ probe 通过：60 项断言」（host，搬迁前 54）
#      「✔ client probe 通过：96 项断言」（搬迁前 94）
#      「✔ 文档校验通过（…，版本 0.15.0）」
node scripts/build-client.mjs --check     # 预期：lib/client.js 与源码一致
```

契约回归（搬迁前先录基线，搬迁后逐字节比对，证明「行为零变化」）：

```bash
# 基线：搬迁前在 A1 步骤录制（同一 profile、同一 projectParent）
curl -s 'http://127.0.0.1:<port>/dsh-vibe-studio/projects'            > /tmp/before-projects.json
curl -s 'http://127.0.0.1:<port>/dsh-vibe-studio/project?path=<项目>' > /tmp/before-project.json
# 搬迁后（重启 GUI）用同样的命令录 after，再 diff
diff /tmp/before-projects.json /tmp/after-projects.json      # 预期：无差异（顺序与字段一致）
diff /tmp/before-project.json  /tmp/after-project.json       # 预期：无差异
```

> 说明：`projects` 含 `recent` / `templates` / `skills` 等活数据，比对时先确认两次调用之间没有创建 / 纳管动作；
> 若时间戳类字段（如 `checkedAt`）参与响应，只比对结构键集合与静态字段，并在实施记录里写明。

手动（需用户重启该 profile 的 GUI）：

1. DSH 左栏「工作台」→ 主页卡片列表可见、空态 / 错误态与 v0.14.0 一致；
2. 主页点卡片 → 项目详情子页：元信息 + 只读补齐差异预览正常；
3. 「新建项目」→ 创建子页全流程（填表 → 计划 → 执行 → 完成）不回归；
4. 创建页页头切「纳管已有项目」→ 纳管子页差异预览与补齐不回归；
5. 面板左下角「设置」占位仍在、点击无副作用；「插件」页 `projectParent` 配置卡片仍可读写并立即生效；
6. 执行成功后自动跳转交接会话（或失败时给「打开交接会话」）行为不变。

**验收标准**（可判定）：

- `pnpm check` exit 0，host 60 / client 96 项断言全绿；
- 5 条 URL 的响应与搬迁前 diff 为空（或仅剩已在实施记录中列明的非静态字段）；
- `src/host/` 下不再有 `controller/` / `model/` 顶层目录，只有 `kernel/` + `capabilities/projects/`；
- `grep -rn "model/" src/host/ | grep -v capabilities/projects` 为空（能力内相对引用除外）；
- `src/client/model` / `viewmodel` / `view` 不再存在，页面渲染不经过 `app.js` 的 if/else 链；
- `git log --follow` 能追到搬迁前的文件历史（`git mv` 生效）。

## 9. 需要你拍板

- [ ] **选哪条路径**：推荐 **A**（先薄内核 + 机械搬迁，分 A1~A6 六步提交）。B（一次性完整契约）会引入 URL / jobId / 存储变化，与 P0「行为零变化」冲突；C（只声明不搬目录）把搬迁债推给 R-22。
- [ ] **P0 的 kernel 范围**：默认只实现「有消费者的接缝」——能力注册表 / 路由挂载 / job 表 / 日志缓冲 / 存储路径 / 配置聚合 / 资产根 / 错误；
  `events` / operation 注册表 / session 桥**推迟**到 R-22 / R-23 出现第二个消费者时再抽。若你希望 P0 一次建齐 8 个模块（含空实现），请说明。
- [ ] **存储分域迁移时点**：默认 P0 不改 `recent.json` 路径（零变化），R-22 提案里再迁到 `storages/<name>/projects/` 并做读兼容；
  若你想 P0 就迁，需要额外一轮「旧路径读兼容 + 迁移探针」。
- [ ] **版本号**：默认 **0.15.0**（结构变更、无行为变化）；若希望不升版本、只在 README 记一笔，请说明。
- [ ] **client 页面注册表范围**：默认只把「当前页渲染」抽成注册表，四页的 hooks / props 仍由 `app.js` 组装（最小改动）；
  若希望页面自带 `requires` / 导航元数据，请说明（会把 P0 扩大到导航抽象）。

## 10. 实施记录

（批准后填写：实际改动、各步验证结果、与提案的偏差、遗留项。）
