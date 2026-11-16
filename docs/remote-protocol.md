# 局域网只读协议（`/remote/v1`）

> 状态：**实施契约**（[提案 0083](changes/0083-remote-mobile-gateway.md) 路径 A，2026-11-16 批准）。
> 本文是插件 `remote` 能力与 iOS 客户端（独立仓 `Xcode-Vibe-Studio`）之间的**唯一协议事实源**；
> 信封、错误码、白名单映射只在这里定义一次，两端按本文实现，不在代码里再发明一套。

## 1. 边界

- **只读**：协议只有 GET + 一次 `pair`；写路由（`apply` / `tasks/operations/*` / `mcp` /
  `annotations/save` / `pages/delete`）一律不在白名单，命中即 `403 REMOTE_PATH_NOT_ALLOWED`。
- **只监听局域网**：网关是插件自己起的第二个 `node:http` 监听（默认 `47800`），不改变 DSH 的
  `webServer.host`（默认回环）；DSH 端口与插件路由零改动。
- **不重算数据**：远端响应是宿主插件路由响应的**透传**（INV-1）；待办分组 / 会话归属仍只由
  host `projects/model/workbench.js` 计算，网关不新增聚合口径。
- **不做会话控制**：prompt / stop / 审批 / 终端 / 文件浏览都不在 v1；它们需要另立提案。

```
 iPhone / iPad (SwiftUI)            Mac（DSH 进程内）
 +----------------------+           +------------------------------+
 | GatewayClient        |  HTTP     | remote gateway (node:http)    |
 |  Bearer token        | --------> |  :47800  来源网段 + 限流      |
 |  GET /remote/v1/...  | <-------- |  白名单 → 回环 HTTP 透传      |
 +----------------------+  JSON     |        |                      |
          ^                         |        v                      |
          | 配对码（LAN 一次）       |  webServer 127.0.0.1:<port>   |
          |                         |  /dsh-vibe-studio/<能力>/...  |
 +----------------------+           |        ^                      |
 | 桌面「手机访问」弹层  | --------- |  admin 路由（只允许回环来源）  |
 |  开关 / 配对码 / 设备 |  回环     +------------------------------+
 +----------------------+
```

## 2. 信封与错误码

响应体与插件路由同一信封（复用 `src/host/kernel/http.js`）：

```json
{ "ok": true,  "value": { } }
{ "ok": false, "error": { "code": "REMOTE_UNAUTHORIZED", "message": "人类可读的中文说明" } }
```

`remote` 能力自述的错误码（`REMOTE_ERROR_STATUS`，随能力走，kernel 只合并）：

| 码 | HTTP | 何时 |
|---|---|---|
| `REMOTE_DISABLED` | 503 | 网关未开启（理论只在竞态出现，未开启时不监听） |
| `REMOTE_UNAUTHORIZED` | 401 | 缺 / 错 / 已撤销的 Bearer token |
| `REMOTE_FORBIDDEN` | 403 | 来源不是私有网段 / 回环 |
| `REMOTE_PATH_NOT_ALLOWED` | 403 | 路径不在白名单（含任何非 GET） |
| `REMOTE_PAIR_INVALID` | 401 | 配对码错误（计入尝试次数） |
| `REMOTE_PAIR_EXPIRED` | 410 | 配对码过期 / 已用过 / 已被取消 |
| `REMOTE_PAIR_ATTEMPTS` | 429 | 配对码尝试次数用尽 |
| `REMOTE_RATE_LIMITED` | 429 | 单来源请求超限 |
| `REMOTE_UPSTREAM_UNAVAILABLE` | 502 | 回环上游不可用 / 未绑定 |
| `REMOTE_UPSTREAM_TIMEOUT` | 504 | 上游超过 8 秒 |
| `REMOTE_DEVICE_UNKNOWN` | 404 | 撤销了不存在的设备 |
| `REMOTE_PORT_BUSY` | 409 | 端口被占用，网关降级为关闭 |
| `REMOTE_STORE_UNAVAILABLE` | 503 | 设备库读写失败（坏文件降级为「无设备」） |

## 3. 配对

**桌面侧**（回环 admin）：`POST /dsh-vibe-studio/remote/operations/pairing` → 6 位数字码，
TTL 120 秒、最多 5 次尝试、同一时刻只有**一个**有效码（再生成会让旧码失效）。

**设备侧**（LAN）：

```
POST /remote/v1/pair
{ "code": "123456", "deviceName": "iPhone 15 Pro", "platform": "ios" }

200 { "ok": true, "value": {
  "protocol": 1,
  "token": "<43 字符 base64url>",
  "device": { "id": "dev-<8 hex>", "name": "iPhone 15 Pro", "platform": "ios", "createdAt": "..." }
} }
```

- token 只在此响应里出现一次；服务端只存 `sha256(token)`（`remote/devices.v1.json`）。
- token 长期有效（v1 无过期），撤销即失效；设备名由客户端提供，服务端去首尾空白、截断 60 字。
- 配对成功后码立即作废（一次性）。

**撤销**：`POST /dsh-vibe-studio/remote/operations/revoke`，体 `{ "deviceId": "dev-..." }` 或
`{ "all": true }`；撤销后该 token 立刻 `401`。

## 4. 远程端点（`/remote/v1`）

除 `health` 与 `pair`，全部要求 `Authorization: Bearer <token>`。

| 端点 | 上游（透传目标） | 查询参数 |
|---|---|---|
| `GET /remote/v1/health` | 无（网关自答，不带数据） | — |
| `POST /remote/v1/pair` | 网关自答 | — |
| `GET /remote/v1/overview` | `GET /dsh-vibe-studio/projects/workbench` | — |
| `GET /remote/v1/projects` | `GET /dsh-vibe-studio/projects` | — |
| `GET /remote/v1/projects/item` | `GET /dsh-vibe-studio/projects/item` | `path`（必填）、`skills` |
| `GET /remote/v1/tasks` | `GET /dsh-vibe-studio/tasks` | `since`、`project`、`includeDeleted` |
| `GET /remote/v1/tasks/item` | `GET /dsh-vibe-studio/tasks/item` | `id`（必填） |
| `GET /remote/v1/sketches` | `GET /dsh-vibe-studio/sketches` | `projectPath`（必填） |
| `GET /remote/v1/sketches/item` | `GET /dsh-vibe-studio/sketches/item` | `projectPath`、`id`（必填） |

- `health`：`{ "protocol": 1, "pluginVersion": "x.y.z", "now": "<ISO8601>" }`，用于 App 判断
  「网关在不在 + 协议版本对不对」，不泄露项目 / 任务数据。
- 透传**保形**：上游的 `ok` / `value` / `error` 原样返回（状态码也取上游的，仅以下例外换码）：
  上游连不上 → `502 REMOTE_UPSTREAM_UNAVAILABLE`；超时 → `504 REMOTE_UPSTREAM_TIMEOUT`。
- 网关**不改写** `value`。客户端要的新字段先加在插件读面，不在这里补丁式拼装（INV-1）。
- 上游地址取自宿主 `ctx.webServer.getOrigin()`（v0.79.1 起；旧对象的 `.origin` 兼容保留）：
  `getOrigin()` 在 DSH 监听端口绑定前会抛，网关按「上游未就绪」返回 `502 REMOTE_UPSTREAM_UNAVAILABLE`，
  不阻塞启动、也不改 DSH 的绑定。
- 响应上限 4 MB、上游超时 8 秒；上游返回非 JSON 时按 `502` 处理。

## 5. 鉴权、来源与限流

- 来源校验：只接受私有网段 / 回环（`10/8`、`172.16/12`、`192.168/16`、`127/8`、`::1`、
  `fc00::/7`、`fe80::/10`，含 IPv4-mapped `::ffff:` 形式）；其余 `403 REMOTE_FORBIDDEN`。
- admin 路由（`/dsh-vibe-studio/remote/...`）只接受回环来源，非回环一律 `403`——桌面才配对。
- 限流按来源地址做令牌桶：未鉴权 30 次/分钟，已鉴权 120 次/分钟，`pair` 另算 10 次/分钟；
  超限 `429 REMOTE_RATE_LIMITED`（不排队、不阻塞主线程）。
- 明文 HTTP 是 v1 的已知代价：文档与桌面弹层都写明「只在可信局域网使用」；TLS 留 v2。

## 6. 开关与存储

- 开关只有一个事实源：`<DSH_HOME>/storages/dsh-vibe-studio/remote/state.v1.json`
  （`{ "schema": 1, "enabled": false, "port": 47800 }`），由桌面弹层写（用户点击才写，INV-5）。
  插件 `Config` **不再**声明 `remoteEnabled` / `remotePort`：两个开关等于两个事实源。
- 设备库：同目录 `devices.v1.json`（`{ "schema": 1, "devices": [...] }`，原子写；坏文件当空库并 `warn`）。
- 端口占用 / 绑定失败 → 网关保持关闭、桌面显示原因；不 crash boot（INV-3）。

## 7. 版本策略

- 协议版本写在路径里（`/remote/v1`）。v1 内只做**增量**：加端点、加 `value` 字段不改语义。
- 破坏性变更（改信封 / 删端点 / 换鉴权）→ `/remote/v2`，旧版并存一个版本周期。
- 客户端在 `health` 里比对 `protocol`；不匹配时进「需要更新」态，不猜字段。

## 8. iOS 侧映射

| Swift 类型 | 协议来源 |
|---|---|
| `GatewayClient` | §4 全部端点 + Bearer 头 |
| `PairingService` | §3 配对 / 撤销后的 `401` 处理 |
| `WorkbenchStore` | `overview`（会话 / 待办 / 计数） |
| `ProjectStore` | `projects` / `projects/item` |
| `TaskStore` | `tasks` / `tasks/item` |
| `GatewayError` | §2 错误码（逐码映射到中文文案） |

- token 存 Keychain（`kSecClassGenericPassword`，service = bundle id），不写 UserDefaults。
- 断网：保留最后一次 `overview` 快照 + `generatedAt`，界面显示「离线 · 截至 …」。
- 本地网络权限：`NSLocalNetworkUsageDescription` 写明「连接同一局域网内的 Vibe Studio 网关」。
