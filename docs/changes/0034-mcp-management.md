---
status: done           # draft | approved | done | rejected
created: 2026-11-06
approved: 2026-11-06
scope: src/host/capabilities/projects, src/client/capabilities/projects, src/index.js, scripts
requires: R-34
issue: 每个被管理项目选择「本项目会话可见哪些 MCP server」，在工作台设置页配置、按会话 cwd 会话级生效
---

# 0034 按项目分配 MCP（会话级工具可见性过滤）

> 关联需求：[R-34](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)

## 1. 背景与问题

用户诉求（2026-11-06）：「为插件添加一个 mcp 管理的功能，方便为不同的项目配置不同的 mcp」。

现状（调研结论，证据见 §4 与 §11）：

- **MCP 在 DSH 里就是一条普通 Cordis 插件行**：`name: '@deepseek-ai/dsh-mcp-client'`，一条配置连一台
  server，工具以 `mcp__<serverName>__<rawTool>` 注册到全局；`serverName` 在一个 registration scope 内唯一。
  本机 desktop profile 已有一条 `devtools`（`~/.dsh/profiles/desktop/cordis.patch.yml:79-105`）。
- **DSH 没有「项目级配置层」**：配置只有 bundle → profile patch → home patch 三层，启动环境明确拒绝
  per-workspace 层（`packages/util/launch-environment/README.md:103`）。所以「按项目不同 MCP」只能由插件实现。
- **现状的问题**：MCP 行是全局的，所有会话都看得到全部 MCP 工具——项目 A 的会话会看到只属于项目 B 的
  devtools / 数据库 / 其它 server，工具表膨胀、误用与提示词成本都落在每个会话上。

## 2. 目标与非目标

**目标**

1. 每个被管理项目可以选择「本项目会话里可见哪些 MCP server」——引用宿主已配置的 `serverName`，
   **不复制**连接参数（避免第二实现源与密钥入库）。
2. 在该项目 cwd 下创建的 agent（含子 agent）按白名单收窄 MCP 工具；**缺配置 = 不限制**（零行为变化，
   渐进采用）；`enabled: []` = 屏蔽全部 MCP 工具。
3. 配置入口 = 工作台「设置」页的「MCP」区块（**D38 功能级**，不占左栏座位）；读面增量进 `GET /projects/item`，
   **不新增读路由**；写面新增一条 canonical operation；不写 profile、零新增依赖。
4. 可解释的降级：坏配置只给 `mcpError`，不影响会话、状态、待办与其它设置页内容（INV-3）。

**非目标**

- 不做 MCP 行本身的增删改（仍由 profile 配置 / `plugin_manager` / 配置型 bundle 负责，见路径 C 的代价）。
- 不做「每个项目独立连接、独立 cwd」的 MCP（路径 B；需打破 INV-4，另立提案）。
- 不改 preset、不接管 preset 内 scoped 注册的 MCP 行（`tools.restrict` 只作用于全局工具，文档说明）。
- 不改变连接行为：所有全局 MCP 仍按 profile 加载并连接；本提案只收窄**模型可见 / 可调用的工具**。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 不复制脚手架规则；MCP 行解析、工具名口径以宿主为准，项目文件校验只在本插件一处 |
| INV-2 双半身单向契约 | 是 | client 只经路由读写、不碰文件；host 只经 `ctx` 服务与 `node:` 内置，不 import 宿主包 |
| INV-3 永不 crash boot | 是 | 缺 `loader` / `workingDirectory` / `tools` 服务时静默降级；坏配置只返回 `mcpError`；`restrict` 抛错只 warn |
| INV-4 零外部运行时依赖 | 否 | 不 import `@deepseek-ai/dsh-mcp-client` / `dsh-scope`（本机实测从插件目录不可解析，见 §4 路径 B） |
| INV-5 副作用只在用户点击后 | 是 | 只有用户在设置页点「保存」才写 `.vibe-studio/mcp.json`；保存前展示目标路径与将写入内容；读面零写入。**新增决策**：该文件是插件唯一可写的项目内文件（status / modules 仍只读） |
| INV-6 长任务不阻塞 | 否 | 同步短写（与任务 CRUD 同口径），不进 job 表；可见性过滤是同步内存操作 |
| INV-7 面板与工具共用 operation 层 | 是 | 面板保存走 `operations.projectMcp`；将来若有工具走同一层（同一份校验与信封） |
| INV-8 文档与代码同变更 | 是 | 实施时同步 README 版本历史、roadmap、mainline 决策、structure、AGENTS |
| INV-9 先提案后代码 | 是 | 本提案即产物 |
| 红线 R-A ~ R-K | R-B / R-C / R-D / R-E / R-J 触及说明 | R-B 否（client 不读写文件）；R-C 否（零新增依赖）；R-D 否（只在点击后写、只写项目内这一个文件）；R-E 否（新代码落能力目录，见 §5）；R-J 是（host 改了，交付说明标注需重启该 profile 的 GUI） |

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A 分配式（已选）** | 全局 MCP 行不变；项目内 `.vibe-studio/mcp.json` 存 `serverName` 白名单；`agent/created` 时按 cwd 用 `ctx.tools.restrict({ deny })` 收窄 `mcp__*` 工具，并用 `ctx.tools.guard()` 限制 `mcp-resources` 的 `server` 参数；读面 `GET /projects/item` 增量 `mcp`；写面 `POST /projects/operations/mcp` | host 3 个新文件 + 2 个既有文件 + 组合根；client 3 个新文件 + 4 个既有文件；2 个探针；文档 | 零新依赖、不动 profile、零行为变化（缺文件=不限制）；局限：连接仍全局、preset 内 MCP 不受管、`enabled` 只按 serverName 粒度 | **推荐，用户 2026-11-06 选定** |
| B 会话级动态挂载 | `agent/created` 里 `createScope(ctx, agent)` + `scope.ctx.plugin(McpClient, McpClient.Config({ cwd }))`，官方先例：`packages/experimental/browser-use-runtime/src/mcp.ts:102-194`（`dsh-mcp-client` 在那里是 peerDependency） | host 新文件 + 对 `dsh-mcp-client` / `dsh-scope` 的依赖 + cwd 变更监听 | **真隔离**（项目独立 server、独立 cwd、连接随会话建拆）；但要 import 宿主包 → INV-4 新例外 + 解析方案（`require.resolve` 实测 MODULE_NOT_FOUND），工程量为 A 的 2–3 倍 | 留作后续独立提案（真需要项目独立连接时再破 INV-4） |
| C profile 级管理台 | 读 `ctx.loader.entries()` 列出 MCP 行；增删行走「配置型 bundle + `installBundle`」或直接改 profile patch（HMR 生效） | host 新文件 + 写 profile 的能力 | 能在插件里增删 MCP 行；但**全局一次一套**，不满足「按项目」；写 profile 越界（D21 只允许写自己那一条 config），风险最高 | 不采用；若将来需要「在插件里装 MCP」，另立提案 |

> 三条路径的共同证据：DSH 没有 per-workspace 配置层；`tools.restrict` 只对全局工具生效、scoped 注册不受影响
> （`packages/core/tools/src/index.ts:160`）；`tools.guard` 可按调用参数单调拒绝（同文件 `:384`）；
> 官方 GUI 无 MCP 管理页（`packages/client/**` 无 MCP 设置项），MCP 只能写在 profile 行里。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/projects/model/mcp.js` | **新建**：`.vibe-studio/mcp.json`（schema 1）解析 / 校验（坏文件只返回错误）；全局 MCP 行清单（`ctx.loader.entries()` 过滤 `@deepseek-ai/dsh-mcp-client`，脱敏：只取 `serverName` / `transport` / `command` basename / URL host，**不回传** env / headers / args）；白名单校验；原子写（`enabled: null` = 删除文件；不写穿符号链接）；工具名 → `serverName` 归属解析（按已知 serverName 最长前缀匹配） |
| `src/host/capabilities/projects/controller/agent-mcp.js` | **新建**：`agent/created` 监听——取 cwd（`workingDirectory.ensure`，缺服务降级）→ 仅当 cwd 有 `vibe-studio.json` 且存在 `.vibe-studio/mcp.json` 才生效 → 计算 deny 名单 → `agent.ctx.tools.restrict({ deny })` + `agent.ctx.tools.guard()`（限制 `list_mcp_resources` / `list_mcp_resource_templates` / `read_mcp_resource` 的 `server` 参数）→ `tools/change` 重算 → agent 销毁时释放；全程 try/catch，异常只 warn |
| `src/host/capabilities/projects/controller/operations.js` | `projectMcp` operation：入参 `{ path, enabled: string[] \| null }`；校验 = 绝对路径 + 已纳管（`vibe-studio.json` 合法）+ `enabled` 每项命中当前全局 `serverName` + 去重 + 上限 64；写项目内文件；返回信封 |
| `src/host/capabilities/projects/controller/handlers.js` | `mcp` handler：信封 / 错误码 / 方法约束（与既有 handler 同口径） |
| `src/host/capabilities/projects/index.js` | 描述符新增第 7 条 canonical 路由 `{ id: 'mcp', method: 'POST', path: '/operations/mcp' }`；capability 导出 `installAgentMcp` 供组合根装配 |
| `src/host/capabilities/projects/model/status.js`（读面组装处，实际在 `operations.item`） | `GET /projects/item` 增量字段 `mcp`: `{ servers, enabled \| null, updatedAt?, error? }`（D16 / D20 / D24 / D30 口径：读面加字段不新增路由） |
| `src/index.js` | 组合根装配 `installAgentMcp(ctx)`（独立 effect，不依赖 webServer）；teardown 释放监听（只做装配，不含业务规则） |
| `src/client/capabilities/projects/constants.js` | `PROJECTS_PATHS.mcp = '/projects/operations/mcp'` |
| `src/client/capabilities/projects/model/mcp.js` | **新建**：`detail.mcp` 归一化（服务器清单 / 已选 / 缺失项 / 坏文件错误）、保存 payload、展示文案 |
| `src/client/capabilities/projects/viewmodel/use-project-mcp.js` | **新建**：勾选状态 / 保存 / loading / error / 成功后重拉 detail |
| `src/client/capabilities/projects/view/mcp-section.js` | **新建**：设置页「MCP」区块（未配置 / 已配置 / 坏文件 / 无项目四态；勾选列表；保存；「恢复默认」删除配置；「对未来新建会话生效」说明） |
| `src/client/capabilities/projects/view/workspace-panel.js` | 设置页挂 `McpSection`（props 透传纪律：漏传 = 按钮没反应） |
| `src/client/capabilities/projects/pages.js`、`src/client/app.js` | props 接线（`mcp` / `onSaveMcp`）与刷新 |
| `src/client/capabilities/projects/view/theme.js` | 复用 `vibe-ws-*` 区块样式，必要时补少量类（D22：只用设计令牌，不写死颜色） |
| `scripts/build-client.mjs` | `SOURCES` 登记 3 个新 client 文件 |
| `scripts/probe-host.mjs`、`scripts/probe-client.mjs` | 断言（§8） |
| `docs/modules/index.json`（+ 详解） | 新文件归属（`build-modules --check` 承重） |
| `README.md` / `docs/roadmap.md` / `docs/mainline.md` / `docs/structure.md` / `AGENTS.md` | 版本历史、需求状态、新决策（插件可写 `.vibe-studio/mcp.json`）、目录与验收说明 |

## 6. 行为变化

- **未配置的项目：零变化**（缺 `.vibe-studio/mcp.json` = 不限制，工具可见性同今天）。
- 配置后：该项目 cwd 下的新会话只看到白名单内 server 的 `mcp__*` 工具；`mcp-resources` 的三个工具按
  `server` 参数拦截；其它项目、以及不在项目 cwd 下开的会话不受影响。
- 配置改动**对未来新建的会话生效**（进行中的会话保持创建时的快照；不做热切换，避免中途工具集抖动）。
- 设置页新增「MCP」区块；`GET /projects/item` 响应新增 `mcp` 字段；新增一条写路由
  `POST /dsh-vibe-studio/projects/operations/mcp`（canonical，无 alias）。
- 可见性 ≠ 连接：全局 MCP 仍全部连接（启动成本不变），只是模型看不到 / 调不到不属于本项目的工具。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| `ctx.loader` 服务不可用 / 行枚举不到 | 设置页只显示「无法读取全局 MCP 清单」，不影响保存已有白名单 | 读面降级 + `mcp.error`；功能不可用时用户仍可手工编辑项目文件 |
| `tools.restrict` 对未知工具名抛错（MCP 重连后工具列表变化） | 该会话过滤暂不生效（保持全可见） | 所有 restrict / guard 安装包 try/catch，失败只 warn；`tools/change` 时重算 |
| 坏配置 / 手工改坏 JSON | 该项目按「不限制」处理并给 `mcpError` | 设置页提供「覆盖为有效配置」，用户点击即修复 |
| 用户把 `.vibe-studio/mcp.json` 入库时带了本地路径类信息 | 跨机器失效 | 文件只存 `serverName`（本地命名），不存连接参数与密钥；文档在区块内说明 |
| 与既有「插件只读项目文件」口径冲突 | 违反 D30 / D34 的直觉 | 本提案显式立新决策：仅 `.vibe-studio/mcp.json` 可写，且只在用户点击后写；实施时记入 mainline 决策登记 |
| 全局禁用 / 移除某条 MCP 行后项目白名单引用失效 | 白名单项标注「已不存在」 | 读取时降级为「不限制该 server 工具」（本来就没有工具）；UI 提示，保存时丢弃 |

回滚：删除 `.vibe-studio/mcp.json` 即恢复「不限制」；代码回滚只影响该特性（读面字段与写路由可就地移除，
client 对缺字段已按「未配置」降级）。

## 8. 验证

**自动化（`pnpm check` 全绿，断言条数以探针输出为准）**

- host 探针：
  - `mcp.json` 解析：缺失 / 合法 / 坏 JSON / `schema` 不符 / `enabled` 非数组 → 对应 `mcp` 字段与 `error`；
  - `GET /projects/item` 增量 `mcp`：服务器清单来自假 loader 行且**不含** env / headers / args；
  - 写 operation：未纳管路径 → `INVALID_INPUT`；未知 `serverName` → `INVALID_INPUT`；合法写入后文件内容与入参一致；
    `enabled: null` 删除文件；重复保存幂等；项目内符号链接目标不写穿；
  - 过滤计划纯函数：`enabled=[]` → deny 全部 `mcp__*`；`enabled=["a"]` → 只 deny 其它 server 的工具；
    缺文件 → 空计划；`mcp-resources` 三工具的 guard 在 `server` 不在白名单时拒绝；
  - `agent/created` 装配：假 ctx 记录 `restrict` / `guard` 调用；无 `workingDirectory` 或 cwd 无 `vibe-studio.json` 时不安装。
- client 探针（假 React）：
  - 设置页渲染「MCP」区块：未配置态 / 已配置态（服务器清单 + 勾选）/ 坏文件态 / 无项目提示；
  - 勾选后保存 → 正确 `POST` 路径与 body（`path` + `enabled`）；成功后重拉；失败保留草稿并显示原因；
  - 白名单里出现已不存在的 server → 显示「已不存在」并禁止勾选。
- `node scripts/build-client.mjs --check`：产物与源码一致；`scripts/build-modules.mjs --check`：新文件全部有归属。

**实机（需用户重启该 profile 的 GUI——host 改动）**

1. 重启 GUI → 打开一个被管理项目 → 左下角「设置」→ 看到「MCP」区块与宿主已配置的 MCP 清单；
2. 勾选 1 个 server 保存 → 新开一个该项目会话 → 模型工具列表里只有该 server 的 `mcp__*`（以及原有非 MCP 工具）；
3. 同一 profile 里另开一个不在该项目 cwd 的会话 → 仍看到全部 MCP（对照）；
4. 取消全部勾选保存 → 新会话看不到任何 `mcp__*`；点「恢复默认」删除文件 → 新会话恢复全可见；
5. 手工把文件改坏 → 设置页显示错误、会话按「不限制」工作；点「覆盖为有效配置」修复。

## 9. 需要你拍板

- [x] 数据落位：**项目内 `.vibe-studio/mcp.json`**（随项目入库、团队可见、只存 serverName 引用；密钥不入库）——用户 2026-11-06「按推荐来」。
- [x] 缺文件语义 = **不限制**（零行为变化）；`enabled: []` = 全部屏蔽——同上。
- [x] UI 入口 = **工作台设置页「MCP」区块**（D38 功能级，不占左栏座位）——同上。
- [x] v1 同时用 `guard` 限制 `mcp-resources` 三工具——同上。

2026-11-06 用户「按推荐来」：路径 A + §9 四项推荐默认值全部确认，置 `approved` 并开工。

## 10. 实施记录

2026-11-06 用户「按推荐来」→ 路径 A + §9 四项默认值，实施 **v0.26.0**。

- **host**：新增 `model/mcp.js`（`mcp.json` 读写 / 全局 MCP 行脱敏 / 工具名归属 / 过滤计划 / 资源守卫 / 入参归一化）与
  `controller/agent-mcp.js`（`agent/created` 按 cwd 收窄 + `tools/change` 重算 + 资源守卫 + scope 释放）；
  `operations.projectMcp`（写）+ `handlers.mcp` + 第 7 条 canonical 路由 `POST /projects/operations/mcp`；
  `GET /projects/item` 增量字段 `mcp`（`servers` 脱敏清单 / `enabled` / `stale` / `updatedAt` / `error`）；
  组合根在独立 effect 里装配 `installAgentMcp`（不依赖 webServer），teardown 释放。
- **client**：新增 `model/mcp.js`、`viewmodel/use-project-mcp.js`、`view/mcp-section.js`；`constants.js` 加写路由；
  `project-detail.js` 挑出 `mcp`（白名单字段）；`pages.js` / `app.js` 接线；`theme.js` 加区块样式；`build-client.mjs` 登记 3 个新文件。
- **验证**：host 探针新增第 18 节（清单脱敏 / 读写 / 未知 serverName / 符号链接 / 过滤计划 / 资源守卫 / `agent/created` 收窄 / 缺 loader 降级）；
  client 探针新增第 26 节（读面归一化 / 状态 / 草稿 / 请求形状 / 四种区块形态 / 勾选与动作 / 设置页接线）；
  **host 137 / client 184 项断言，`pnpm check` 全绿**（含台账与检索基线）。
- **偏差**：无（与 §5 清单一致；`operations.js` 与 `pages.js` / `app.js` 改动按 §5 预期）。
- **遗留**：实机验收待用户重启该 profile 的 GUI 后按 §8 走一遍；路径 B（项目独立连接）未做，另立提案。

## 11. 调研证据（DSH 仓库 `/Users/fabler/dsh/deepseek-harness`）

- `packages/mcp/mcp-client/README.md`：一条配置一台 server；工具名 `mcp__<serverName>__<raw>`；`serverName` 在同一 registration scope 内唯一，跨 Agent 作用域可复用。
- `packages/mcp/mcp-client/src/index.ts`：`scopeOf(ctx) ?? ctx.root` 决定 `serverName` 预留范围；Config 为 stdio / streamable-http union。
- `packages/core/tools/src/index.ts:160`（`restrict`）/ `:384`（`guard`）：全局工具按 agent scope 收窄；scoped 注册不受影响；guard 可按调用参数单调拒绝。
- `packages/core/agent/README.md`：`agent/created` / `agent/disposed` 生命周期事件。
- `packages/experimental/browser-use-runtime/src/mcp.ts:102-194`：会话级动态挂载 MCP 的官方先例（路径 B 的证据）。
- `packages/util/launch-environment/README.md:103`：没有 per-workspace 配置层（「按项目」只能插件实现）。
- `packages/host/plugin-inventory/src/index.ts`：`ctx.loader.entries()` 的读取方式与「只读、不缓存」口径（本提案沿用）。
- 本机现状：`~/.dsh/profiles/desktop/cordis.patch.yml` 已有 `mcp-chrome-devtools` 行（`serverName: devtools`），
  以及 `agent-preset-registry` 的 `selectedDefault: cordis`。
