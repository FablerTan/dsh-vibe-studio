# 多能力架构规划 — dsh-vibe-studio

> 状态：**规划稿**（2026-11-05 用户确认：先落架构文档，**第一个新能力 = 任务看板**）。
> P1 已按 [changes/0017](changes/0017-task-board-p1.md) 路径 A 落地为 **v0.16.0**：6 状态组 / 5 默认列 / 本地 JSON 分域存储 /
> 壳内能力导航 / 活动审计 / 软删除；`BoardView`、拖拽、外部来源连接器后置（§5.2）。
> **v0.18.0（R-27）**：任务页搬出工作台，改为左栏独立入口 + 同名 `main` 面板；能力描述符新增 `panel` 归属，
> 单能力面板不渲染壳内导航（[提案 0021](changes/0021-task-panel-sidebar.md)）。
> **v0.45.0（R-60）**：UI/UX 画布**离开左栏**，改为宿主右栏 tab 类型（`sidebarRightTabs` + `sidebar.right.pane.tab`，
> keyed/session、纯增量；项目跟随会话 `cwd`），第三对座位退役；座位口径按 D47 修订（伴随视图不占左栏）
> （[提案 0056](changes/0056-rightbar-ui-canvas.md)）。v0.37.0 ~ v0.44.0 曾为左栏第三对座位（[0046](changes/0046-sketch-panel-seat.md)）。
> **v0.44.0（R-59）**：`sketches` 的数据形态换成 HTML 真源 + 旁注（[提案 0055](changes/0055-html-ui-canvas.md)），
> 能力边界与入口不变；拆分阈值与内核契约口径亦不变。
> **v0.19.0（R-28）**：projects 能力把「详情页」升级为**项目工作台**（页内 概览 / 待办 / 差异 三 tab），
> **不新增能力、不新增面板、不新增路由**：状态库（`.vibe-studio/status.json`，AI 维护、插件只读）与待办聚合
> 落在 projects 的 model 层，任务读面经组合根注入（[提案 0022](changes/0022-project-workspace.md)，见 decisions.md D30）。
> 这说明**能力内部的页面可以长成工作台，而「能力 = 面板」的边界不变**：页内 tab 不是新的左栏入口。
> **v0.19.1（R-28 修正）**：工作台进一步收敛为**单页**（状态 / 事实 / 待办同屏），差异改为按钮进入的只读子页
> `workspace-diff`（同一能力内的第二个页面 id）；能力边界与面板归属不变（[提案 0023](changes/0023-workspace-single-page.md)）。
> P0 已按 [changes/0016](changes/0016-capability-kernel-p0.md)（路径 B）落地为 **v0.15.0**：kernel + capabilities 纵切、
> canonical 路由 + 旧 URL alias、operation 注册表、带前缀 jobId；当前实际布局以 [structure.md](structure.md) 为准。
> 本文只回答「能力怎么切、内核给什么契约、什么时候拆包、按什么顺序推进」，不写实现细节；
> **不改变** [mainline.md](mainline.md) 的 INV / 决策登记。目录布局的单一来源仍是 [structure.md](structure.md)——
> 本文的目标结构是候选，P0 提案获批后**先回写 structure.md，再改代码**。需求状态只在 [roadmap.md](roadmap.md) 维护。

## 0. 一句话结论

采用**单包单行 + 模块化单体**：新增一层很薄的 `kernel/`（能力注册表 / 路由命名空间 / operation 注册表 /
job 注册表 / 分域存储 / 事件 / 会话桥 / 配置聚合），每个能力做成**纵切模块** `capabilities/<id>/`
（自带 host + client + 配置 + 存储 + 页面），能力之间只经 kernel 通信。**不预防性拆包**；
只有命中 §4 的拆分阈值 ≥2 条才升级为 bundle 多包。唯一建议尽早独立信任域的是**手机 / 局域网网关**（R-25）。

## 1. 调研结论：为什么是这个结构

### 1.1 DSH 官方：微内核 + 一切皆插件

- 运行中的 dsh 是一棵插件树，由 profile 有序叠加 bundle → bundle patch → home patch → `--patch` overlay；
  「不存在需要打补丁的特权内核」，所有注册都是**可逆副作用**（[reference](https://deepseek-harness.github.io/deepseek-harness/reference/)）。
- 一项能力 = **capability seam 三角色**：Service Definition / Provider / Consumer；官方明确
  「**不要预防性拆分——只有角色需要独立演进时才用不同包；简单插件无需拆分**」
  （[practice](https://deepseek-harness.github.io/deepseek-harness/develop/practice/)）。
- 可直接借用的宿主原语：

| 原语 | 作用 | 对本插件的约束 |
|---|---|---|
| `ctx.webServer` | node:http 具名路由载体，支持 exact / prefix | **本身不做认证 / Origin 校验**；认证在 Connection 插件 |
| Connection | Host / Origin 校验 + 浏览器会话认证 | LAN 暴露时优先复用它，不自造一套 |
| `ctx.jobs` | 后台任务：可扩展 `JobKind`、owner 围栏、状态 / 日志 / 取消 | 现有单 job 表可逐步收敛到统一任务语义 |
| `ctx.storage` / storage domain | 分域 KV，json / sqlite 后端 | 可作为看板 / 素材的持久化方向；当前零依赖可继续用 JSON 分域文件 |
| `ctx.webhookRuntime` | 外部投递 → 规则 → 建会话 | **不存投递状态、不去重、202 不代表成功**；去重 / 回执 / 超时必须自建 |
| `ctx.schedule` | 与会话绑定的持久提醒 | 适合提醒，不适合当插件级轮询器 |
| `ctx.attachments` / `ctx.fileUploads` | 内容寻址附件、上传暂存 | 素材库可复用其字节接收与引用模型 |
| client modules + `ctx.slots` | 一个 client 壳 + list / keyed 座位 | **一个包只能有一个 client bundle**；多能力默认壳内页面注册；只有**模式级**能力才单独占左栏座位（R-27 / D29 破例，判据见 decisions.md D38） |

- 组合与配置约束：client modules 扫描 `dsh.client`，entry id = 包名，`exports["./client"]` 只导出一个产物
  （[client-modules](https://deepseek-harness.github.io/deepseek-harness/reference/subsystems/client-modules)）；
  配置卡片按 **bundle 包名**（`plugins.bundle.config`）。因此单包阶段应保持**一个 host 入口 + 一个 client bundle + 一个根 Config**。

### 1.2 外部主流：五种形态，不要从「单包单能力」直接跳到「多包发行」

| 形态 | 代表 | 优点 | 代价 | 适用 |
|---|---|---|---|---|
| 单包单能力 | 当前 dsh-vibe-studio | 最省事 | 能力一多就成大 union / 大 job 表 | 只有 1 个能力 |
| **模块化单体** | 多数中小型 SaaS；本文推荐 | 单进程、单发布、共享内核；能力纵切、契约清晰 | 需要先立 kernel 纪律；不能独立卸载 / 发布 | **现在** |
| 微内核 + 插件 | DSH、VS Code、JupyterLab、Home Assistant、Backstage | 扩展点稳定、第三方可插、provider 可替换 | 需要 extension point 与契约版本化 | 架构稳定后 |
| Bundle / 发行组合 | DSH profile+bundle、Backstage app | 能力独立发包、按需组合、独立启停 | 多包构建 / 版本 / 契约同步成本 | 能力需独立发布 / 复用 |
| 进程 / 服务边界 | Grafana backend plugin、手机网关、Discord bot | 崩溃隔离、权限隔离、独立凭证 | 部署 / 协议 / 运维成本 | 不可信执行 / 独立信任域 |

关键旁证：

- **VS Code**：extension host 按 local / web / remote 分宿主，`engines.vscode` 不能是 `*`，contribution points 是声明式清单
  （[extension host](https://code.visualstudio.com/api/advanced-topics/extension-host)、
  [manifest](https://code.visualstudio.com/api/references/extension-manifest)）。
- **Backstage**：app 是组合根，plugin 提供 feature，extension 挂到父节点组成 extension tree；跨插件只共享 Utility API / routes /
  extension point，扩展点接口从独立 node 包导出，另有权限框架
  （[frontend system](https://backstage.io/docs/frontend-system/architecture/index)、
  [services](https://backstage.io/docs/backend-system/architecture/services)、
  [permissions](https://backstage.io/docs/permissions/overview)）。
- **Home Assistant**：integration 先有 `manifest.json`（dependencies / requirements / quality_scale）再加载代码；
  官方明确「声明依赖只保证加载顺序，不保证对方 config entry 已就绪」
  （[manifest](https://developers.home-assistant.io/docs/creating_integration_manifest)、
  [architecture](https://developers.home-assistant.io/docs/architecture_index/)）。
- **JupyterLab**：plugin 元数据 `requires / optional / provides(Token) / activate`，服务引用 + DI
  （[extension dev](https://jupyterlab.readthedocs.io/en/stable/extension/extension_dev.html)）。
- **Grafana**：backend plugin 是子进程 + gRPC，「插件 panic 不会带崩 server」——进程内插件拿不到这种隔离
  （[backend plugins](https://grafana.com/developers/plugin-tools/key-concepts/backend-plugins/)）。
- **反例 Obsidian**：官方承认无法可靠限制插件权限，只能全局 Restricted Mode
  （[security](https://help.obsidian.md/Extending+Obsidian/Plugin+security)）。

### 1.3 四类目标能力的关键证据

- **任务看板**：状态语义与「列」解耦（Plane 的 `StateGroup`：backlog / unstarted / started / completed / cancelled / triage；
  列只是视图）；外部来源必须落行字段做 upsert（`external_source` + `external_id` 唯一键）；投递 / 活动审计表可照
  Plane `WebhookLog`（[state](https://github.com/makeplane/plane/blob/master/apps/api/plane/db/models/state.py)、
  [issue](https://github.com/makeplane/plane/blob/master/apps/api/plane/db/models/issue.py)、
  [webhook](https://github.com/makeplane/plane/blob/master/apps/api/plane/db/models/webhook.py)）。
- **外部信息 → 任务**：Temporal 用 Workflow ID 做天然幂等键，重试策略声明式，Signals / Updates 做人在回路
  （[workflow id](https://docs.temporal.io/workflow-execution/workflowid-runid)、
  [retry](https://docs.temporal.io/encyclopedia/retry-policies)、
  [message passing](https://docs.temporal.io/encyclopedia/workflow-message-passing)）；n8n 的 Wait / HITL 审批节点
  （[wait](https://docs.n8n.io/build/flow-logic/wait)、[HITL](https://docs.n8n.io/build/integrate-ai/ai-examples/human-in-the-loop-for-tools)）；
  OpenHands 的 `ConfirmationPolicy` + `WAITING_FOR_CONFIRMATION` + pause / resume（[security](https://docs.openhands.dev/sdk/guides/security)）。
- **手机 / 局域网**：主流是「服务端权威会话 + 窄 API + 薄客户端」——OpenHands 前端只做 UI / 状态，执行在 Agent Server
  （[architecture](https://github.com/All-Hands-AI/OpenHands/blob/main/docs/architecture.md)）；HA 用 OAuth2 + 短时 access token +
  refresh token + 设备注册 + 单一 WebSocket 并自动重订阅（[auth](https://developers.home-assistant.io/docs/auth_api)、
  [websocket](https://developers.home-assistant.io/docs/api/websocket)）；code-server 默认只监听 localhost，并明确警告无认证暴露等于
  「别人可以接管你的机器」（[guide](https://github.com/coder/code-server/blob/main/docs/guide.md)）；Tailscale Serve 只在 tailnet 内共享，
  Funnel 才是公网（[serve](https://tailscale.com/kb/1242/tailscale-serve)、[funnel](https://tailscale.com/kb/1223/funnel)）。
- **图片素材**：Immich 上传时按 checksum 去重、缩略图 / 元数据走后台 job；PhotoPrism 用哈希前缀分片存缩略图；
  Thumbor / imgproxy 把 recipe 编码进签名 URL 并做缓存；安全基线是限像素 / 限字节 / 防路径穿越
  （[Immich](https://github.com/immich-app/immich/blob/main/server/src/services/asset-media.service.ts)、
  [PhotoPrism](https://docs.photoprism.app/developer-guide/media/thumbnails/)、
  [Thumbor](https://thumbor.readthedocs.io/en/latest/security.html)、
  [imgproxy](https://docs.imgproxy.net/3.20.x/configuration/options)、
  [Directus](https://github.com/directus/directus/blob/main/api/src/services/files.ts)）。

### 1.4 三条硬结论

1. **拆不拆包是契约问题，不是目录问题**：先定义清 Service Definition / Provider / Consumer，再决定放哪。
2. **进程内插件没有崩溃隔离**：长任务 / 不可信执行 / 独立凭证应放子进程或独立包（手机网关、图片子进程）。
3. **DSH 的 webhook 不是任务队列**：它只负责「外部投递 → 建会话」，去重、重试、完成态、人工确认必须自建。

## 2. 目标结构（单包单行 + kernel + capabilities）

```
src/
├── index.js                       # host 组合根：只装配 kernel + capabilities
├── host/
│   ├── kernel/
│   │   ├── capability.js          # 能力注册表：id / label / version / routes / jobs / config / pages
│   │   ├── routes.js              # /dsh-vibe-studio/<capability>/... 前缀分发（旧 5 条保留）
│   │   ├── operations.js          # operation 注册表（替代 action / kind 联合）
│   │   ├── jobs.js                # job 注册表：kind 命名空间 + 每能力并发 / 取消
│   │   ├── store.js               # 分域持久化：schema version + 原子写 + 迁移
│   │   ├── events.js              # 能力间唯一通道（事件名只增不改）
│   │   ├── session.js             # 建会话 + 投递 + 会话事件（由 R-11 handover 泛化；R-26 / v0.17.0 已落地）
│   │   ├── config.js              # 聚合各能力的 Config 片段
│   │   └── errors.js
│   └── capabilities/
│       ├── projects/              # 现有：看板 / 创建 / 纳管 / 项目工作台（v0.19.0 起详情升级为工作台，原样搬入）
│       ├── tasks/                 # 看板（第一个新能力）
│       ├── watch/                 # 外部信息 → 提案 → 确认
│       ├── assets/                # 素材库 + 加工
│       └── mobile/                # 局域网 / 手机（先只放网关契约）
├── client/
│   ├── app.js                     # 座位注册 + 壳
│   ├── shell/                     # 导航 / 布局 / 设置
│   ├── kernel/                    # api 客户端 / 信封 / 页面注册 / 事件流
│   └── capabilities/<id>/         # 每能力自己的 model / viewmodel / view
└── assets/                        # 模板 / 技能等内容资产
```

> 这是**目标结构**；v0.15.0 已按提案 0016 落地，实际布局以 [structure.md](structure.md) 为准。

### 2.1 能力契约（CapabilityDescriptor）

每个能力向 kernel 注册一个描述符，字段固定、值由能力自己提供：

| 字段 | 含义 | 约束 |
|---|---|---|
| `id` | 能力 id（kebab-case） | 同时作为路由前缀、job kind 前缀、存储 domain 前缀、事件前缀 |
| `label` / `description` | 导航与设置展示 | 文案走 locale（D4） |
| `version` | 能力契约版本 | 只增不改；破坏性变更升 major 并留迁移 |
| `routes` | 该能力注册的路由（exact / prefix） | 统一挂在 `/dsh-vibe-studio/<id>/` 下；旧路由作为 alias 保留到迁移完成 |
| `operations` | 该能力的 operation 列表 | 读 / 写分离；写操作必须带幂等键或 revision |
| `jobs` | 该能力的 job kind 与并发上限 | 统一状态 / 日志 / 取消；结果按能力版本化 |
| `store` | 该能力的分域存储声明 | 只拥有自己的数据；不读写别的能力的 domain |
| `config` | 该能力的 Config 片段 | 根 Config 聚合；密钥不进 config（走 `ctx.credentials`） |
| `pages` | 该能力的 client 页面声明 | 注册进 kernel 页面表；不抢宿主 single 座 |
| `panel` | 该能力所属的左栏面板（v0.18.0 起） | 与 `sidebar.panellist` id 同名；单能力面板不渲染能力导航 |
| `requires` / `optional` | 依赖的 kernel 服务 | 缺服务时能力降级或禁用，不 crash boot（INV-3） |
| `enabled` | 能力开关 | 默认值 + 全局 kill switch；禁用后 boot 仍成功 |

### 2.2 依赖方向

```
host:   capabilities/<id>  -->  kernel  -->  宿主服务（webServer / jobs / storage / sessionController / credentials）
client: capabilities/<id>  -->  client kernel  -->  shell  -->  宿主 client 服务（slots / runtime / locale）
        能力之间：只经 kernel 服务或事件，禁止互相 import 实现
```

## 3. 解耦规则（建议写进 structure.md）

1. **能力纵切**：一个能力拥有自己的 model / operations / routes / jobs / config / UI，只依赖 kernel。
2. **能力之间零 import**：只经 kernel 服务或事件；共享类型放 `kernel/contracts`，不共享实现。
3. **路由命名空间**：旧 5 条 URL 保留；新增一律 `/dsh-vibe-studio/<capability>/...`；**不要再往 `run` 的 `action/kind` 联合里塞值**——`state.result` 会变成多形状 union，client 无法稳定解析。
4. **Job 命名空间**：`jobId = <capability>:<kind>-<uuid>`，每能力独立并发上限；大结果按能力版本化；日志 / 取消仍统一。
5. **存储分域**：每能力一个 domain（起步 `<capability>.v1.json`），schema version + 迁移；项目事实仍以 `vibe-studio.json` 为唯一锚点（INV-10），工作台本机库可重建。
6. **配置聚合**：一个根 `Config`，嵌套各能力 section；密钥走 `ctx.credentials`，不进 config，也不进 manifest。
7. **UI 按面板归属**（v0.18.0 起）：每个左栏入口 = 一个 `main` 面板 + 该面板拥有的能力；工作台（projects）与任务（tasks）各自独立入口，单能力面板不渲染壳内导航；不抢 single 座；任务详情这类放右栏 `sidebar.right.pane.tab`（open keyed，纯增量）。
   **v0.19.0 补充**：能力内部可以有页内 tab（项目工作台的 概览 / 待办 / 差异），那是页面内分区、不是新面板；
   能力之间的只读数据（如工作台读任务待办）经**组合根注入**，能力目录之间仍零 import。
   **2026-11-13 补充（D47，伴随视图进右栏）**：与某条会话强相关、必须与会话同屏的**伴随视图**用宿主右栏 tab，
   不占左栏座位（UI/UX 画布即此例）；左栏座位只给离开会话也成立的独立工作流。
   **2026-11-06 补充（D38，先散后统）**：左栏座位只给**模式级**能力（有自己的数据与工作流，如工作台 / 任务 / 素材库）；
   **功能级**能力（待办 / 功能图 / forge 状态 / 检查结果…）从一开始就做所属面板的二级页或设置页，不占座。
   新工具先落成 capability 再谈 UI 归属：统合只改描述符的 `panel` 字段——`capabilitiesForPanel()` 按 `panel` 过滤、
   `CapabilityNav` 在面板拥有 >1 能力时自动渲染导航，组件零重写；**契约不后置**（读面增量 / 数据分域 / 单一聚合口径）。
8. **外部输入不可信**：入站事件带幂等键、重试、审计；外部内容当数据不当指令；确认前不执行写操作。
9. **能力可禁用**：禁用某能力时 boot 不崩、其余能力照常；每个能力有「禁用态」探针用例。
10. **拆分阈值 ≥2 条才拆包**（见 §4）；拆包前先有契约与迁移方案，不做「先拆再补契约」。

## 4. 拆分阈值（什么时候从单包拆成 bundle 多包）

| 触发条件 | 判断口径 | 例子 |
|---|---|---|
| 独立信任域 / 凭证 | 需要自己的鉴权、设备配对、密钥生命周期 | 手机网关、Discord bot |
| 需要子进程 / 重依赖 | 进程内会崩、需要 native 依赖、长时间 CPU | 图片处理（libvips / ffmpeg）、浏览器自动化 |
| 要被第三方 / 其它插件复用 | 需要独立发布的契约包（Service Definition） | 通用 task store、通用 asset ledger |
| 独立发布节奏 | 版本节奏明显不同，或需要灰度 / 回滚 | 实验性能力 |
| 不同运行时 / 独立 worker | 浏览器、Node、Python、后台 worker 分离 | 移动端薄 UI、抓取 worker |

**规则**：命中 **≥2 条**才拆；只命中 1 条时先用 kernel 接口隔离，保留单包。
**手机网关**至少命中「独立信任域 + 独立凭证」两条，建议从第一天按独立包 / 独立进程规划。

## 5. 能力边界

### 5.1 projects（现有能力，P0 原样搬入）

- 保留现有 5 条路由、请求 / 响应形状、`vibe-studio.json` 锚点、最近项目缓存与探针。
- 只做机械迁移：`src/host/{controller,model}` → `src/host/capabilities/projects/{controller,model}`，
  `src/client/{model,viewmodel,view}` → `src/client/capabilities/projects/...`；行为与 URL 不变。
- 迁移完成后，`kernel/` 才允许新能力注册；P0 之前不新增能力。

### 5.2 tasks（第一个新能力，R-22）

> **P1 已落地（v0.16.0，[提案 0017](changes/0017-task-board-p1.md) 路径 A）**：Task / Activity 落工作台本机库
> `<DSH_HOME>/storages/dsh-vibe-studio/tasks/tasks.v1.json`；7 条 canonical 路由；UI 为工作台壳内「任务」页
> （5 默认列 / 按钮移动 / 页内抽屉 / 软删除）。**未做**：`BoardView` 实体与自定义列、手工排序、外部来源连接器（原生 HTML5 拖拽已在 v0.16.2 补上，见 [0019](changes/0019-task-drag-and-drop.md)）。
> 下列模型是目标形态，P1 只实现了其中一部分（以提案 §5.1 为准）。

**领域模型（建议，进提案时定）**：

| 实体 | 关键字段 | 说明 |
|---|---|---|
| `Task` | id / title / body / statusGroup / columnId / priority / labels[] / projectPath? / source / externalId? / externalUrl? / sessionIds[] / assetIds[] / revision / createdAt / updatedAt | 外部来源用 `source + externalId` 唯一键 upsert |
| `BoardView` | id / name / columns[] / filters | 列是视图；`statusGroup` 才是语义 |
| `Activity` | taskId / verb / field / from / to / at / actor | 审计与回放；与投递审计分开 |
| `Proposal`（R-23 引入） | id / source / externalId / summary / evidence[] / draftTask / state | 人工确认前的草稿，不直接变任务 |

**状态机**：`backlog → triage → ready → in_progress → review → done`，另有 `cancelled`；
看板列只是这组状态的可配置视图，不把「列」写进任务语义。
**P1 实际**：先落 6 个状态组（`backlog / ready / in_progress / review / done / cancelled`），`triage` 留给 R-23 外部来源阶段；
默认 5 列是这组状态的有序视图，任务行不存 `columnId`。

**API 与 UI**：

- 路由：`/dsh-vibe-studio/tasks/...`（列表 / 创建 / 更新 / 移动 / 活动）；读接口支持 `since` 增量。
- 写操作带 `revision`（If-Match 语义），冲突返回稳定错误码；创建支持幂等键。
- UI：任务看板是独立左栏入口 / `main` 面板（v0.18.0 起；列 / 拖拽 / 筛选）；任务详情可后续挂右栏 open-keyed tab。
- 关联：任务 ↔ 项目（manifest 路径）↔ 会话（`sessionId`）↔ 素材（`assetId`）都用 id 引用，不嵌套对象。

**数据归属**：任务 / 活动 / 看板视图落工作台本机库（可重建），不写进项目 manifest；
项目侧只保留 `vibe-studio.json` 作为「被管理项目」唯一锚点（INV-10）。

**非目标**：不做多人实时协同 / 不做富文本编辑器；**跨设备同步**已由 R-115（能力 `sync`，v0.107.0）以 WebDAV 手工推送 / 拉取落地，
仍不做实时协同与多用户（见 [content-sync.md](content-sync.md)）。

### 5.3 watch（外部信息 → 提案 → 确认，R-23）

- 数据流：连接器（GitHub / Discord）→ 规范化事件 → 去重 → 分类 / 调研 → 提案草稿 → 人工确认 → 创建任务 / 起执行会话。
- 幂等键：`<source>:<externalId>:<eventType>`；投递审计表记录 `deliveryId / provider / source / ruleId / receivedAt / response / retry_count`。
- DSH `ctx.webhookRuntime` 只用于「投递 → 建会话」；去重、重试、超时、完成态与提案存储由本能力自建。
- 人工确认走 `ctx.approval`；确认前 agent 只能写提案草稿（经专用工具落 inbox），不能创建任务或执行写操作。
- 第一期只做 GitHub issues / PR；Discord 需要 bot token 与常驻连接，放第二期。

### 5.4 assets（素材库 + 图片加工，R-24）

- 账本：内容寻址（sha256）+ 引用计数 + 元数据；原图与派生物分离。
- 派生物：`<blobHash>/<recipeHash>.<ext>`；recipe 版本变更必须 bump，避免缓存污染。
- 加工 seam：client Canvas / WebCodecs（简单裁剪缩放）→ host subprocess（`sips` / `ffmpeg`，能力探测 + 降级）→ 可选 WASM；**不默认引入 sharp**。
- 后台 job：缩略图 / 批量转换排队执行，保留原图，失败可重试；限制像素 / 字节 / 并发 / 超时。
- 安全：子进程禁 shell、参数白名单、路径 resolve 后校验前缀、派生物剥离 EXIF GPS。

### 5.6 sync（资源根跨设备同步，R-115 · 已落地 v0.107.0）

- 一个 WebDAV 集合 = 一个远端；配置与基线只在本机 `storages/dsh-vibe-studio/sync/`（凭据 0600、读面只回 `hasSecret`）。
- 计划 = 本地清单 + `PROPFIND` 远端清单 + 上次同步基线**三方比较**；只读，不写本地、不建远端目录。
- 执行 = 用户勾选后逐项 `PUT` / `GET` / `DELETE`（`If-Match` 乐观并发），冲突逐项选「用本地 / 用远端」，`.history` 只增不删。
- 非目标：自动 / 定时同步、服务端锁、远端版本管理、Digest 认证。机制见 [content-sync.md](content-sync.md)。

### 5.5 mobile（局域网 / 手机网关，R-25）

- **不暴露完整 GUI**：独立网关（可用第二个 `ctx.webServer`，只注册窄路由）+ 独立鉴权 + 独立薄 UI。
- 鉴权：一次性配对码 + 设备 token（短 TTL access + refresh、可撤销）；Origin / Host 校验；登录限流；不复用桌面 cookie。
- 窄 API：项目 / 任务列表、会话 prompt / 停止 / 审批、素材上传；**不提供任意文件浏览、终端、完整 API 代理**。
- 拓扑：推荐 Tailscale Serve（tailnet + TLS）或 LAN HTTPS 反代 → 回环 DSH；不做公网 Funnel / 端口直放。
- 多端：显式 presence / 会话写锁，避免两端同时写同一会话。

## 6. 迁移阶段（每阶段单独提案，禁止大爆炸）

| 阶段 | 内容 | 验收 |
|---|---|---|
| **P0**（R-21） | 抽 `kernel/`，把现有代码机械包成 `capabilities/projects`；5 条路由 / URL / 数据形状 / client 行为全部不变；探针按能力重组。**提案：[0016](changes/0016-capability-kernel-p0.md)（done，v0.15.0）** | 已完成：canonical 6 条 + 旧 alias 4 条可用、`pnpm check` 全绿（host 61 / client 96 项断言） |
| **P1**（R-22） | 任务看板（第一个新能力）：领域模型 / 存储 / API / UI / 活动审计。**已落地 v0.16.0**：[0017](changes/0017-task-board-p1.md)（路径 A） | 看板闭环 + 幂等 / 冲突 / 降级探针（host 61 → 73 / client 96 → 124 项断言，`pnpm check` 全绿） |
| **P2**（R-23） | 外部监测 → 提案 → 确认（GitHub 先行） | 去重 / 重试 / 审计 / 人工确认 / 失败降级 |
| **P3**（R-24） | 素材库 + 图片加工（账本 / recipe / job / 子进程 adapter） | 原图保留、缓存正确、安全限制、能力探测降级 |
| **P4**（R-25） | 手机网关（独立信任域） | 配对 / token / 窄 API / TLS / 多端写锁 / 渗透自检 |

每阶段开始前：roadmap 状态改为「等你选路」→ 写提案（≥2 条路径）→ 用户选路 → 实施 → 自动化 + 实机验收 → 回填 roadmap。

## 7. 待决问题（附建议默认值）

1. **P0 是否先做？** 建议默认：先做，否则每加一个能力都在放大现有耦合。
2. **手机端信任模型？** 建议默认：Tailscale / 私有网络 + 独立网关 + 独立薄 UI；LAN TLS 反代备选；公网隧道不做。
3. **任务 / 素材数据归属？** 建议默认：任务 / 提案 / 审计落工作台本机库（可重建）；项目素材落项目内（随项目入库），临时素材落本机库。
4. **外部源第一期范围？** 建议默认：GitHub issues / PR 先做；Discord 第二期。
5. **依赖边界？** 建议默认：图片加工走「client Canvas + host subprocess（sips / ffmpeg）+ 可选 WASM」；不默认引入 sharp。
6. **是否拆包？** 建议默认：单包单行直到命中 ≥2 条拆分阈值；手机网关可破例提前独立。

## 8. 参考

**DSH 官方**

- 架构：[reference](https://deepseek-harness.github.io/deepseek-harness/reference/) · [practice](https://deepseek-harness.github.io/deepseek-harness/develop/practice/)
- 子系统：
  [web-server](https://deepseek-harness.github.io/deepseek-harness/reference/subsystems/web-server) ·
  [jobs](https://deepseek-harness.github.io/deepseek-harness/reference/subsystems/jobs) ·
  [storage](https://deepseek-harness.github.io/deepseek-harness/reference/subsystems/storage) ·
  [webhook](https://deepseek-harness.github.io/deepseek-harness/reference/subsystems/webhook) ·
  [schedule](https://deepseek-harness.github.io/deepseek-harness/reference/subsystems/schedule) ·
  [attachments](https://deepseek-harness.github.io/deepseek-harness/reference/subsystems/attachment) ·
  [client-modules](https://deepseek-harness.github.io/deepseek-harness/reference/subsystems/client-modules) ·
  [slots](https://deepseek-harness.github.io/deepseek-harness/reference/subsystems/slots)
- 官方仓库：[deepseek-ai/deepseek-harness](https://github.com/deepseek-ai/deepseek-harness)

**外部项目**

- 扩展结构：[VS Code extension host](https://code.visualstudio.com/api/advanced-topics/extension-host) ·
  [Backstage frontend system](https://backstage.io/docs/frontend-system/architecture/index) ·
  [Home Assistant manifest](https://developers.home-assistant.io/docs/creating_integration_manifest) ·
  [JupyterLab extensions](https://jupyterlab.readthedocs.io/en/stable/extension/extension_dev.html) ·
  [Grafana backend plugins](https://grafana.com/developers/plugin-tools/key-concepts/backend-plugins/)
- 看板 / 流水线：[Plane state](https://github.com/makeplane/plane/blob/master/apps/api/plane/db/models/state.py) ·
  [Temporal workflow id](https://docs.temporal.io/workflow-execution/workflowid-runid) ·
  [n8n wait](https://docs.n8n.io/build/flow-logic/wait) ·
  [OpenHands security](https://docs.openhands.dev/sdk/guides/security)
- 移动：[OpenHands architecture](https://github.com/All-Hands-AI/OpenHands/blob/main/docs/architecture.md) ·
  [HA auth](https://developers.home-assistant.io/docs/auth_api) ·
  [code-server guide](https://github.com/coder/code-server/blob/main/docs/guide.md) ·
  [Tailscale serve](https://tailscale.com/kb/1242/tailscale-serve)
- 素材：[Immich asset-media](https://github.com/immich-app/immich/blob/main/server/src/services/asset-media.service.ts) ·
  [PhotoPrism thumbnails](https://docs.photoprism.app/developer-guide/media/thumbnails/) ·
  [Thumbor security](https://thumbor.readthedocs.io/en/latest/security.html) ·
  [imgproxy options](https://docs.imgproxy.net/3.20.x/configuration/options)
