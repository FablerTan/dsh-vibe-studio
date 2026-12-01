# 资源根跨设备同步（WebDAV）

> 需求：[R-115](./roadmap.md) · 提案：[0114](./changes/0114-content-root-webdav-sync.md) · 实现：
> `src/host/capabilities/sync/**` + `src/client/capabilities/sync/**`
> 资源根口径：[R-104](./changes/0103-content-asset-root.md) / D91 · 技能库：[R-107](./skills-library.md) / D93

**一句话**：把整个 `<contentRoot>`（`skills/` 含 `.history`、`catalog.json`、`templates/`、`session.json`、
`.agents/skills/`）经 WebDAV 与 NAS 上的一个集合对齐——先只看差异，用户勾选后**推送**或**拉取**；
两边都改过的文件停下来逐项选一侧，永不自动覆盖。

## 1. 它解决什么

`R-104` 之后用户的技能库 / 模板 / 配置会话都长在 `<contentRoot>`（默认 `<DSH_HOME>/vibe-studio/`），
但只属于一台机器。R-115 给这条线加一个**手工触发的双向同步**：

- 设备 A 推上去，设备 B 拉下来即用（技能、版本历史、模板归属、配置会话提示词都在）；
- 冲突逐项人工选（`用本地` / `用远端`），没有「自动合并」这种会静默丢改动的东西；
- 关掉 `syncEnabled` 即整个能力停用（路由仍在，但每个 operation 都回 `SYNC_DISABLED`，不发任何网络请求）。

**非目标**：实时协同 / 自动定时同步 / 多用户权限模型 / 远端版本管理 / Digest 认证 / 同步项目内的
`.agents/skills` 链接与 `.vibe-studio/`（项目侧各设备自己的落点事实）。

## 2. 远端配置

一个 WebDAV 集合 = 一个远端。配置只存本机插件存储（**不进 profile 配置**）：

`<DSH_HOME>/storages/dsh-vibe-studio/sync/remote.v1.json`（权限 `0600`）

```json
{ "format": "vibe-sync-remote/v1", "enabled": true,
  "url": "https://nas.lan:5006/vibe-studio", "username": "fabler", "secret": "…",
  "updatedAt": "2026-12-02T00:00:00.000Z" }
```

| 字段 | 说明 |
|---|---|
| `url` | `http(s)://主机/路径`，去尾斜杠；不接受查询串 / 锚点。**指向集合目录本身**（集合里的 `skills/`、`templates/` 与内容根一一对应） |
| `username` / `secret` | Basic 认证；`secret` 留空保存 = 沿用原值。建议用 NAS 的**应用专用密码**，可随时吊销 |
| `enabled` | 页面保存时置 `true`；真正的能力开关是配置键 `syncEnabled`（见 §7） |

读面（`GET <base>/sync`）只回 `{ url, username, hasSecret, configured }`——**凭据明文永不出现在客户端**，
也不写日志。`http://` 地址在页面上标「明文传输」，只建议可信内网。

集合根可以不存在：首次推送会先 `MKCOL` 建它（见 §6 第 1 条）。**但 WebDAV 一般不能在共享根新建顶层目录**
（Synology / DSM 回 `MKCOL 405` 而集合仍不存在）——这种地址只会得到一句可行动的报错，
要先用 DSM 建好该共享目录，或把地址写成「已存在共享 / 子目录」，例如 `http://nas:5005/SiYuan/vibe-studio`。

## 3. 路由

canonical 前缀 `<base>/sync`（`syncEnabled` 关闭时仍注册，但每个 operation 都回 `SYNC_DISABLED`——
volatile 配置保存后不重启也要能开，所以不用「关掉就不注册」的方式）：

| 方法 | 路径 | operation | 说明 |
|---|---|---|---|
| GET | `` | `state` | 开关 + 远端（脱敏）+ 基线事实 + 上次结果 + 快照目录 |
| GET | `/plan` | `plan` | 只读差异：本地清单 + `PROPFIND` 递归远端 + 基线三方比较 |
| POST | `/operations/remote` | `remoteSave` | 保存远端配置；地址变了 → 基线作废（`baselineReset: true`） |
| POST | `/operations/remote/clear` | `remoteClear` | 清空配置（含凭据）并作废基线 |
| POST | `/operations/connect` | `connect` | 测试连接：`PROPFIND Depth:0`，只读 |
| POST | `/operations/apply` | `apply` | 执行选中的项 → `{ jobId }`（job 读面见下两行） |
| GET | `/jobs?job=&since=` | `jobState` | 逐项日志 + 终态（与 projects 同一口径） |
| POST | `/jobs/cancel` | `cancel` | 取消（幂等；剩余项不再执行） |

## 4. 数据：本地清单 / 远端清单 / 基线

- **本地清单**：遍历 `<contentRoot>` → `{ rel, size, sha256, mtime }`。
  只排除系统垃圾文件（`.DS_Store` / `Thumbs.db` / `desktop.ini`），**不排除点开头目录**
  （`.agents/skills` 与 `skills/.history` 都是要同步的内容）；不跟随符号链接。
  单文件上限 **16 MB**、整树上限 **256 MB**（超限进 `skipped` / 直接报 `SYNC_TOO_LARGE`，不静默截断）。
- **远端清单**：`PROPFIND Depth:1` 逐目录递归（并发 4、目录数上限 5000）→ `{ rel, etag, size, mtime }`。
  href 必须落在配置集合路径之下（越界即整次中止）；`%xx` 逐段解码。
- **基线**：`<DSH_HOME>/storages/dsh-vibe-studio/sync/baseline.v1.json`，记录上次成功同步后每条的
  `{ sha256, size, etag, mtime }`。**换远端地址即整体作废**；坏文件降级成空基线并给一条 `baselineError`。
- **上次结果**：`last.v1.json`（只给页面展示，可删）。

## 5. 判定表

`L` 本地 / `R` 远端 / `B` 基线。「本地未改」= `sha256 + size` 与基线一致；
「远端未改」= `etag + size` 与基线一致（服务端不给 ETag 时退化成**只比 size**，见 §9）。

| 情形 | 归类 |
|---|---|
| L 有 · B 无 · R 无 | `push`（新增） |
| L 无 · B 无 · R 有 | `pull`（新增；新设备首次同步就是这一列铺满） |
| L / R 都在 · 两边都没改 | `identical`（基线按远端事实刷新） |
| 两边都在 · 无基线 | `conflicts: no-baseline`（无法判断谁新，交给人） |
| 本地改 · 远端未改 | `push` |
| 本地未改 · 远端改 | `pull` |
| 两边都改 | `conflicts: both-changed` |
| L 删 · 远端未改 | `removeLocal`（**移到快照目录**，不物理删） |
| R 删 · 本地未改 | `removeRemote`（真 DELETE） |
| 一边删一边改 | `conflicts: delete-vs-modify` |
| `skills/.history/**` 单侧独有 | 按方向补（`push` / `pull`），**永不产生删除方向** |
| `skills/.history/**` 两侧都有且摘要不同 | `conflicts: both-changed`（版本目录名带时间戳，实际不会撞） |

页面默认选择：新增 / 修改 / 拉取**默认勾选**；两个删除分组**默认不勾**；冲突**没有默认侧**，
没选完时「推送 / 拉取」都禁用并把原因写在动作条上。

## 6. 执行规则

`POST /operations/apply` 的 body：

```json
{ "planDigest": "…", "push": ["rel"], "pull": ["rel"],
  "removeRemote": ["rel"], "removeLocal": ["rel"],
  "conflicts": [{ "rel": "skills/x/SKILL.md", "choose": "local | remote" }] }
```

1. **先确认集合根**：会写远端时先 `MKCOL` 集合根本身（`ensureParent` 只补文件上方那几段，集合根没人建 →
   每个文件都 409）。405 先按「已存在」处理，再用一次 `PROPFIND Depth: 0` 证伪——NAS 共享根就是
   「MKCOL 回 405 但集合并不存在」；证伪成立 → 整批失败 `SYNC_REMOTE_MISSING` 并给出可行动文案
   （先在 NAS 上建目录 / 换到已存在共享下的子目录），**不逐项空转**。同一目录只 `MKCOL` 一次（客户端去重）。
   任务的第一行日志（`开始执行：推送 N · 拉取 M · …`）在任务一起来就写，界面不必等第一个文件搬完。
2. **摘要校验**：先重算差异，`planDigest` 对不上 → 整批 `409 SYNC_STALE`（差异在用户确认后变了）；
   选择里的每个 rel 都要在最新分组里，否则该项 `SYNC_STALE`。
3. **先快照**：本次会写本地（拉取 / 本地删除 / 冲突选远端）时，先把整个内容根复制到
   `sync/backups/<时间戳>/`；快照失败 = 整批中止。保留最近 **5 份**、总量 **256 MB**，超出从最旧淘汰。
4. **推送**：`MKCOL` 补齐父链（已存在 405 视为成功）→ `PUT`；改动带 `If-Match: <基线/远端 ETag>`，
   新增带 `If-None-Match: *`；412 → 该项 `SYNC_STALE`（不覆盖别人）。写成功后用响应头或再 `PROPFIND Depth:0` 取新 ETag 记进基线。
5. **拉取**：`GET` → 校验大小上限 → 同目录临时文件 + `rename` 原子落盘 → 基线更新。
6. **删除**：`removeRemote` 真 `DELETE`（404 视为已完成）；`removeLocal` 把文件**移进本次快照目录**。
7. **冲突**：`choose: local` → 强制 `PUT`（仍带 `If-Match`）；`choose: remote` → 强制 `GET` 覆盖。
8. **逐项失败不中断**：失败项进 `result.failed: [{ rel, code, message }]`，基线只更新成功项，重试从剩余项继续。
9. **取消**：每项前检查取消信号；取消后已完成项保留、剩余项不执行，基线照旧落盘。

## 7. 配置与入口

| 键 | 默认 | 说明 |
|---|---|---|
| `syncEnabled` | **关闭** | 关着时 `sync` 的每个 operation 回 `SYNC_DISABLED`（页面显示「同步未启用」）；保存即生效，不用重启。开关在「插件」页配置卡片第三块「资源根同步（WebDAV）」 |

界面：工作台壳内导航「项目 / 技能 / **同步**」（不新增左栏座位）。页面稿
[`.vibe-studio/sketch/vibe-studio-sync.html`](../.vibe-studio/sketch/vibe-studio-sync.html)（`ui-html/v1`，四态 + 设置弹层）。
页面 = 标题行 + 一行状态事实（地址 / 用户 / 基线 / 上次结果）+ 四个差异分组 + 动作条；
**可改项（地址 / 账号 / 应用密码 / 测试连接 / 清空 / 保存）都在页头「设置」打开的弹窗里**（v0.107.1 起）。
页根是 `.vibe-root` 滚动层（与工作台主页同一条）：内容高过面板时页面自己上下滚，宿主 `.centerCol` 的
`overflow: hidden` 不再裁掉底部。页面只经路由取数（INV-2），判定在 host（INV-7）。

执行期反馈（v0.107.2 起）：job 读面 `GET /jobs?job=<id>&since=<n>` 的日志行是 **`{ n, text }` 对象**
（`n` 是行号，`since` 增量读；客户端归一化成文本后再渲染）；`GET /plan` 在集合根不存在时把这件事写进
`notes`。页面的轮询是**自驱循环**（每轮自己续下一轮，终态 / 卸载才停，连续 3 次读失败才收摊），
所以「首轮还没有日志」不会再让面板永久停在占位文案；任务失败时页面按 `job.error.code` 显示错误框
（错误码 + host 原因 + 该码的处理提示）。

## 8. 错误码

| 码 | HTTP | 何时 |
|---|---|---|
| `SYNC_DISABLED` | 403 | `syncEnabled` 关闭 |
| `SYNC_REMOTE_NOT_CONFIGURED` | 409 | 没配地址 / 没填密码 / 配置文件坏 |
| `SYNC_INVALID` | 400 | 参数不合法（URL、选择信封、条目过多） |
| `SYNC_PATH_INVALID` | 400 | 远端 href 越界、相对路径含 `..` / 绝对路径 / 反斜杠 / NUL |
| `SYNC_REMOTE_UNREACHABLE` | 502 | DNS / 拒绝连接 / 超时 / 证书 |
| `SYNC_AUTH_FAILED` | 401 | 远端 401 / 403 |
| `SYNC_REMOTE_MISSING` | 404 | 集合或路径不存在；含「集合根建不了」（`MKCOL` 405/403 + `PROPFIND` 仍 404，如 NAS 共享根） |
| `SYNC_REMOTE_UNSUPPORTED` | 502 | 405 / 501：服务端缺少 PROPFIND / PUT / MKCOL |
| `SYNC_REMOTE_STATUS` | 502 | 其它非预期状态（含 409 / 507 / 目录数超限） |
| `SYNC_STALE` | 409 | 计划摘要过期 / `If-Match` 412 / 远端文件消失 |
| `SYNC_CONFLICT` | 409 | 提交的冲突项没选 `local` / `remote` |
| `SYNC_FILE_TOO_LARGE` | 413 | 单文件 > 16 MB |
| `SYNC_TOO_LARGE` | 413 | 整树 > 256 MB |
| `SYNC_LOCAL_ERROR` | 500 | 读内容根失败 / 符号链接 |
| `SYNC_WRITE_FAILED` | 500 | 保留码（本机写失败时由上层聚合，快照可回滚） |

## 9. 已知限制（写出来，避免以后当 bug）

- **服务端不给 ETag** 时只能比大小：同尺寸内容改动可能被漏判（下一次真正的差异仍会被发现）。
- **没有服务端锁**：两台设备同时推送 = 后写者赢；`If-Match` 只能把「覆盖别人」变成 412 报错。
- **`.history` 会一直变大**：整树上限 256 MB 是硬闸门，清理按 [`skills-library.md`](./skills-library.md) §3 的保留策略。
- **快照在本机 `storages`**：换机器 / 清 storages 就没了；远端不留历史快照（靠 NAS 自身快照能力）。
- **只 Basic 认证**：不适合把集合暴露到公网。
- **不同步项目侧链接**：换设备后要在「技能」页给各项目重新安装链接（`linked` 是本机事实）。

## 10. 验证口径

`node scripts/probe-host.mjs` 第 27 节（假 WebDAV 服务端 + 临时 `DSH_HOME`）覆盖：
计划只读、推送 / 拉取闭环、新设备全量拉取、冲突未选边 / 摘要过期、删除走快照、`.history` 并集、
401 / 越界 href / 开关关闭 / 单文件超限 / 地址变更作废基线、集合根缺失时先建集合再推（同目录只 MKCOL 一次）、
共享根建不了集合时整批快速失败且不发 PUT；纯函数 `parsePropfind` / `relOfHref` / `assertSafeRel`。
`node scripts/probe-client.mjs` 第 31 节覆盖：选择状态与提交信封、冲突未选完禁用按钮、关闭 / 未配置空态、
凭据不进视图状态、`POST apply` 的 body 形状、`{n,text}` 日志行归一、轮询首轮空日志仍续轮、
任务失败显示错误码与提示。断言条数以脚本输出为准。
