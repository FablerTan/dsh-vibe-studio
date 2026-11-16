---
status: approved         # draft | approved | done | rejected
created: 2026-11-16
approved: 2026-11-16      # 用户选路径 A；Apple 技能整理完成后（v0.77.0）批准进入实施
scope: src/host/capabilities/remote, src/client/capabilities/remote, src/index.js, scripts, docs
requires: R-25
summary: 局域网只读远程网关（配对 + 设备 token + 白名单代理）+ 原生 iOS 工作台（SwiftUI，iPhone / iPad）
issue: 手机与 iPad 无法在局域网查看工作台；DSH 只监听回环且插件路由没有鉴权，直接改绑定会把写路由暴露出去
---

# 0083 局域网只读远程网关 + 原生 iOS 工作台（R-25）

> 关联需求：[R-25](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 能力边界：[capability-architecture.md §5.5](../capability-architecture.md) · 前端基线：[sketches.md](../sketches.md)（本轮不画 UI）

> 本提案是**计划模式的产物**：最初只落文档、不写实现、不画界面。用户 2026-11-16 先选路径 A，
> 要求等 Apple 开发技能整理后再实施；该前提已在 v0.77.0（[0085](0085-xcode-dev-loop-skills.md)）满足，
> 同日批准进入实施。协议契约见 [remote-protocol.md](../remote-protocol.md)（实施时以它为准）。
> Apple 开发循环与 SwiftUI 快照调研见 [xcode-dev-loop.md](../xcode-dev-loop.md)。

## 1. 背景与问题

工作台（v0.54.0 / D53）现在是跨项目单页：左栏「正在运行的会话」、右栏「跨项目待办」、左栏「全部项目」。
用户希望在 **iPhone 15 Pro 与 iPad** 上、**同一局域网**内查看这个工作台，第一版用 SwiftUI 做一个原生 App。
需求已在账本里登记为 `R-25`「局域网 / 手机网关」（[roadmap.md](../roadmap.md)），能力边界在
[capability-architecture.md §5.5](../capability-architecture.md)：不暴露完整 GUI、独立鉴权、窄 API、薄 UI。

现状与障碍：

1. **手机连不上**：DSH 的浏览器 HTTP 服务默认只绑定回环（本机实测 `127.0.0.1:57602`；不带 token 请求根路径返回 `401`）。
   宿主允许把 `host` 配成一个具体网卡地址，但拒绝 `0.0.0.0`，非回环 + 明文 HTTP 会在启动时警告；
   改绑定要重启 GUI（红线 R-J）。见 [web-server 文档](https://deepseek-harness.github.io/deepseek-harness/reference/subsystems/web-server)。
2. **直连会放大攻击面**：插件路由由 `mountRoutes` 直接 `webServer.register(route)`（[routes.js](../../src/host/kernel/routes.js)），
   handler 本身没有 token / Host / Origin 校验。DSH 的 Connection 认证覆盖 index 与 Host API route，
   不覆盖插件命名路由；把 DSH 绑到局域网，等于把 `apply`、`tasks/operations/*`、`mcp`、`annotations/save`
   这些写路由一起放出去。
3. **读面已经够用**：`GET /projects`（项目清单）、`GET /projects/workbench`（跨项目待办 + 运行中会话）、
   `GET /projects/item?path=`（项目状态 / 详情）、`GET /tasks` / `GET /tasks/item?id=`、
   `GET /sketches` / `GET /sketches/item` 都已存在；待办分组与会话归属的唯一实现源是 host
   `projects/model/workbench.js`（`buildWorkbench`）。**不需要为「看工作台」新增数据口径。**
4. **会话控制没有现成路由**：`tasks/index.js` 只有任务操作，没有会话 prompt / stop / 审批路由。
   所以「手机上跟 agent 对话」不能顺手带，必须单独立项。

结论：**另开一个只读、窄口、自带鉴权的网关**，由 iOS App 消费；不动 DSH 的绑定，也不在现有插件路由上加鉴权。

## 2. 目标与非目标

**目标**

- G1：iPhone 15 Pro / iPad 在同一局域网内，通过配对码连接网关，**只读**查看工作台
  （运行中会话 / 跨项目待办 / 全部项目），并能进入项目状态与任务详情。
- G2：网关**默认关闭**；开启后只监听一个独立的局域网端口（默认 `47800`），不改变 DSH 的 `127.0.0.1` 绑定。
- G3：配对码只在桌面（回环）生成；每台设备一个 token，可单台 / 全部撤销；请求限流。
- G4：网关只代理**白名单只读路由**，不重算待办 / 会话归属（INV-1），不提供写路由。
- G5：iOS 17+ 通用 App（iPhone / iPad），前台轮询、断网缓存、错误态可读；不做后台推送。
- G6：网关模块自包含，后续可机械抽成独立包 / 独立进程（路线 B），不先拆包。

**非目标（v1 明确不做）**

- 不做远程写：不提供任务创建 / 移动 / 派单 / `apply` / `mcp` / 旁注保存 / 页面删除。
- 不做会话 prompt / stop / 审批 / 终端 / 任意文件浏览 / 完整 API 代理。
- 不做公网访问、端口映射、Tailscale Funnel、内网穿透。
- 不做推送通知 / Widget / Live Activity（需要 APNs 或后台刷新，另开提案）。
- 不做 Android / 移动 Web / PWA 客户端（路线 C 只用于验证，不作为交付）。
- 不做 App Store 上架；v1 只 Xcode 直装 / 可选 TestFlight。
- 不改 DSH 的 `webServer.host`，不在现有插件路由上加鉴权。
- **本轮不画 UI 稿**：桌面「手机访问」弹层与 iOS 界面等 Apple 开发技能整理后再画（用户 2026-11-16 要求）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 网关只代理 host 读面；待办分组 / 会话归属仍只由 `workbench.js` 算，不写第二份 |
| INV-2 双半身单向契约 | 是（满足） | 网关是 host 半身；iOS 是外部 HTTP 客户端，不 import DSH client runtime；网关回环代理 host 路由 |
| INV-3 永不 crash boot | 是（满足） | 端口占用 / 绑定失败只 `warn` 并禁用远程；handler 异常走信封；teardown 关 listener |
| INV-4 零外部运行时依赖 | 是（满足） | 只用 `node:http` / `node:https`（可选）/ `node:crypto` / `node:os` / `node:fs`；不引 npm 包 |
| INV-5 副作用只在用户点击后 | 是（满足） | v1 只读；配对 / 设备 token 只写插件自有存储；不写项目文件，不提供 `apply` / `mcp` / 旁注写 |
| INV-6 长任务不阻塞 | 否 | 无长任务；代理请求有超时与响应上限，不做队列 |
| INV-7 面板与工具共用 operation 层 | 是（满足） | 桌面配对弹层与 iOS 走同一套 admin / pair 逻辑；不维护第二套校验与文案 |
| INV-8 文档与代码同变更 | 是 | 实施时同步 README（路由 / 配置 / 版本历史）、roadmap、capability-architecture、AGENTS、台账 |
| INV-9 先提案后代码 | 是 | 本提案即产物；用户已选路径 A，实施待批准 |
| 红线 R-A ~ R-J | 无 | R-B：网关在 host，不在 client 跑子进程；R-C：无依赖；R-D：不写用户项目目录；R-E：入口只装配；R-F：无长任务；R-G：不复制校验；R-H：提交前跑 `pnpm check`；R-I：本提案；R-J：不自行重启，交付说明标注需用户重启 |
| roadmap §4「不做移动端 / 非 web 平台专项」 | 是（需调整口径） | iOS App 是 host 读面的**外部消费者**，不是 client 半身；批准后把 roadmap §4 与 mainline §1 的一句话状态改成同一口径（roadmap 已预留「R-25 落地时另开提案调整」） |

## 4. 实现路径调研

| 路径 | 做法 / 关键落点 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐，用户已选）** | 插件内新增 `remote` 能力：进程内起独立的 `node:http` 局域网监听（默认 `47800`），只代理白名单只读路由；自带配对 + 设备 token；SwiftUI 直连 | host 新能力 + client 配对弹层 + iOS 独立仓 | 与 DSH 同进程（无崩溃隔离）；偏离「独立包」建议；但模块自包含，后续可抽包 | **v0 采用**：只读、只监听局域网，改动可控 |
| B（架构更正确） | 独立网关包 / 独立进程（同 profile 第二个插件或 launchd），自己监听局域网 + 鉴权，回环代理 DSH | 多一个包 / 进程、安装与 origin 握手 | 部署与运维成本更高；开发量更大 | 作为抽包目标；v1 不先做 |
| C（零后端验证） | Tailscale Serve / LAN 反代 → 现有 DSH GUI；iPad Safari 或 WKWebView 壳 | 无代码；只需 DSH 的 `--trusted-host` 等配置 | 暴露完整 GUI（含终端 / 文件）；桌面 UI；不是原生 | 只用于半天验证「手机上要看什么」，不作为交付 |
| D（不推荐） | DSH 直接绑局域网 + 每条插件路由加 token | 改 DSH 绑定 + 改所有 handler | 暴露面最大；DHCP 换 IP；每条路由都要改；GUI 的 token 与插件 token 两套 | 不采用 |

> `capability-architecture.md` 说手机网关「建议从第一天按独立包 / 独立进程规划」。选 A 是**有意的 v0 取舍**：
> 只读、只监听局域网、网关模块只依赖 `ctx.webServer.port` + 自有存储，抽包是机械的。
> **触发抽包的条件**（写进实施记录）：加远程写操作 / 会话控制 / 公网访问 / 多用户，或网关需要独立凭证生命周期。

## 5. 改动清单

> 下面是**实施时**的预期落点；本提案阶段不创建这些源码文件。

| 区域 | 文件 | 改动 |
|---|---|---|
| host 新能力 | `src/host/capabilities/remote/index.js` | 能力描述符：id / label / requires / admin 路由；创建 gateway + devices store；暴露 `dispose()` |
| host 网关 | `src/host/capabilities/remote/controller/gateway.js` | `node:http` listener；LAN 端口绑定；来源网段校验；token 鉴权；限流；白名单回环代理；超时 / 响应上限 |
| host 配对 | `src/host/capabilities/remote/controller/pairing.js` | 6 位一次性码 / TTL / 尝试次数；token 生成与 `sha256` 存储；撤销 |
| host admin | `src/host/capabilities/remote/controller/admin.js` | 回环-only 路由：状态 / 生成配对码 / 设备列表 / 撤销 |
| host model | `src/host/capabilities/remote/model/devices-store.js` | `remote/devices.v1.json`（schema 1，原子写，坏文件降级；按 tasks 的写入口径，不 import tasks） |
| host model | `src/host/capabilities/remote/model/protocol.js` | `/remote/v1` 协议版本、错误码、信封；白名单路径表 |
| host 状态 | `src/host/capabilities/remote/model/state-store.js` | `remote/state.v1.json`（`schema 1`：`enabled` / `port`，原子写，坏文件降级为默认关）；**不新增 Config 字段**（D76） |
| host 装配 | `src/index.js` | 创建 `remote` 能力；注入 `webServer`（懒取 origin）/ `storage`；teardown 调 `dispose()` 关 listener；单能力失败只 `warn` |
| client 能力 | `src/client/capabilities/remote/**` | `constants` / `model`（admin 路由调用）/ `viewmodel` / `view`（配对弹层：开关 / 地址 / 配对码 / 设备列表 / 撤销） |
| client 装配 | `src/client/app.js` | 工作台页头注入「手机访问」按钮；`OverlayDialog` 增加 remote 分派；能力之间零 import |
| client 样式 | `src/client/kernel/theme.js` 或能力自带 `registerStyleBlock` | 新弹层样式块，类名 `vibe-*`，消费 DSH 设计令牌（INV-4 / D10） |
| 构建 | `scripts/build-client.mjs` | 新增 client 源文件登记进 `SOURCES`；产物 `lib/client.js` 随源码提交 |
| 行为测试 | `scripts/probe-host.mjs` | 网关默认关 / 端口占用降级 / 配对 / token / 撤销 / 限流 / 白名单 / 回环 admin / 上游失败 / dispose |
| 行为测试 | `scripts/probe-client.mjs` | 弹层渲染 / 状态 / 生成配对码 / 设备列表 / 撤销 / 禁用态 / 错误态 |
| 文档 | `README.md`、`docs/roadmap.md`、`docs/capability-architecture.md`、`AGENTS.md`、`docs/modules/units/*` | 路由 / 配置 / 目录 / 台账 / 版本历史同变更更新（实施时） |
| iOS（独立仓） | `dsh-vibe-studio-ios`（新建） | SwiftUI App：`GatewayClient` / Keychain / 配对 / 工作台 / 项目 / 任务 / 设置；`Info.plist`（ATS / 本地网络 / Bonjour）；XCTest |
| UI 稿 | — | **本轮不产出**；桌面弹层按 `project-ui` 画布后置，iOS 用提案 ASCII 线框 |

> iOS 端**不放本仓**：本仓是 JS 插件（`src/` 唯一源码位置，AGENTS §2.1），Xcode 工程会破坏目录纪律与闸门；
> 独立仓由用户自己的 Apple 开发流程管理。

## 6. 行为变化

- **默认无变化**：`remoteEnabled` 默认 false，不监听端口，不产生新网络面。
- **开启后**：网关监听 `0.0.0.0:47800`（可配）；只接受私有网段来源；桌面工作台出现「手机访问」弹层；
  LAN 上的 `/remote/v1/*` 需要 Bearer token；现有 DSH 路由与端口不变。
- **配对**：桌面弹层点「生成配对码」→ 6 位码（一次性、120 秒、最多 5 次）→ iOS 输入码 + 设备名 →
  返回 token（服务端只存哈希）→ 设备列表可见、可撤销。
- **只读边界**：远程 API 只有白名单 GET；写路径（`/run`、`/apply`、`/mcp`、`/tasks/operations/*`、
  `/annotations/save`）一律 404 / 403；iOS 界面不出现写按钮。
- **存储**：新增 `~/.dsh/storages/dsh-vibe-studio/remote/devices.v1.json`（设备 token 哈希 / 名称 / 时间 / 撤销标记）；
  不写任何项目文件。
- **降级**：端口占用 / 绑定失败 / 缺 `webServer.port` → 远程禁用并 `warn`，桌面照常；上游回环不可用 → `502 UPSTREAM_UNAVAILABLE`。
- **安装**：host 与 client 都变了，装入 profile 后**需要用户重启该 profile 的 GUI**（R-J）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 局域网暴露读面（项目 / 任务元数据） | 同网段可扫到端口；token 泄漏可读 | 默认关；只接受私有网段；限流；撤销设备；关开关即关 listener |
| 明文 HTTP 被嗅探 | token / 数据可被同网段截获 | 文档写明风险；推荐 Tailscale；v2 再评估 TLS / pinning |
| 网关 bug 拖垮 DSH | 同进程，最坏崩溃 | 默认关；listener / handler 全兜异常；单能力构造失败只 `warn`；抽包条件写进记录 |
| 端口冲突 / 绑定失败 | 远程不可用 | 配置换端口；`warn` 降级；不影响 DSH 启动 |
| 上游路由漂移 / 回环不可用 | 远程 502 | 白名单 + 契约探针；错误信封可读；桌面不受影响 |
| iOS 本地网络权限被拒 | 连不上 | 引导去设置；`NSLocalNetworkUsageDescription`；诊断页给提示 |
| ATS / 自签 TLS 不兼容 | 请求被系统拦 | v1 用 HTTP + `NSAllowsLocalNetworking`；真机先验证；TLS 放 v2 |
| 签名过期（免费团队） | App 打不开 | 重新签名；可选 TestFlight / 付费开发者 |
| 用户误以为「远程 = 全控制」 | 预期落差 | 弹层与 App 文案明确「只读」；不渲染写按钮 |
| 数据过期 | 看到旧状态 | 快照带 `generatedAt`；断网显示「离线 · 截至 …」 |

**总回滚**：配置关 `remoteEnabled` → 删除 `remote/` 存储 → 卸载 iOS App；项目目录零改动，DSH 绑定不变。

## 8. 验证

**自动化（实施时）**

- `pnpm check` 全绿（`build-client` + `node --check` + host / client 探针 + `check-docs` + `build-modules --check`）。
- host 探针新增用例：默认关不监听；开启后 `health` 可用；无 token `401`；非回环 `pair/start` 被拒；
  错码 `401`；正确码发 token；token 可读 overview；撤销后 `401`；限流 `429`；白名单拒绝写路径；
  上游不可用 `502`；端口占用只 `warn`；`dispose` 关闭 listener；全程不写项目文件。
- client 探针新增用例：弹层开关 / 地址 / 配对码 / 设备列表 / 撤销 / 禁用态 / 错误态；缺注入不渲染。
- `node scripts/build-client.mjs --check` 产物与源码一致。

**手动（实机）**

1. 装入 profile，重启 GUI；`lsof` 确认默认没有 `47800`。
2. 开启远程；`lsof` 只见 `47800`（DSH 仍是 `127.0.0.1:57602`）；`curl` 无 token 返回 `401`。
3. iPhone 15 Pro 配对 → 工作台显示运行中会话 / 待办 / 项目；iPad 再配对一台 → 两台看到同一快照。
4. 撤销 iPhone → 立刻 `401`；关闭远程 → 端口消失；重新开启 → 原 token 仍有效（未撤销）。
5. 断网 / 关 Mac Wi-Fi → App 显示离线缓存与时间，不白屏；回网自动恢复。
6. 另一台局域网设备扫端口：只有 `47800`；无写路由可调。
7. `git status` 确认项目目录零改动。

**验收标准**：以上步骤全部通过；`pnpm check` 全绿；iPhone 与 iPad 都能只读看到工作台；撤销即时生效；
关闭开关后端口关闭；没有新增项目文件写入。

## 9. 需要你拍板

- [x] 选哪条实现路径：**A**（用户 2026-11-16 已选；B 作为后续抽包目标，C 只用于验证）
- [x] 能力 id：`remote`（推荐）
- [x] 默认端口：`47800`
- [x] 配对码参数：6 位 / 120 秒 / 5 次
- [x] token 有效期：长期 + 撤销（v1）
- [x] Bonjour：v2
- [x] 实施顺序：先网关（M1 协议 → M2 网关 → M3 桌面弹层），iOS 后置（M4）
- [x] iOS：Xcode 直装；部署目标 v0 保持工程现值 26.5（0083 的 iOS 17+ 作分发目标，降版本再改）
- [x] 远程写操作：v2 另开提案
- [x] UI 稿：桌面弹层按 `project-ui` 画布后置，iOS 用本文 ASCII 线框；本轮不阻塞 M1 / M2
- [x] 开关落点：`remote/state.v1.json`（D76），不加 Config 字段

## 10. 实施记录

- **2026-11-16**：计划模式讨论；用户选路径 A（插件内 `remote` 能力 + 配对 token + 局域网只读 + SwiftUI）。
  用户要求：**写完提案先不画 UI**，待整理 Apple 开发技能后再实施。提案保持 `draft`，未写任何实现代码。
- **2026-11-16（实施批准）**：Apple 技能已就绪（v0.76.0 模板 / v0.77.0 `xcode-dev-loop`）。用户批准实施并选
  「先插件网关、再 iOS」「iOS 走工作台派单到 `Xcode-Vibe-Studio`」「部署目标保持 26.5」。
  登记 D76：开关与端口只存 `remote/state.v1.json`，不加 Config 字段（避免出现第二个开关事实源）。
  协议契约先落 [remote-protocol.md](../remote-protocol.md)，M2 / M3 / M4 按它实现。
