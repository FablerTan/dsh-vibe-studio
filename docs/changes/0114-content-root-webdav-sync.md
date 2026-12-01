---
status: done
created: 2026-12-01
approved: 2026-12-02
scope: src/host/capabilities/sync, src/client/capabilities/sync, src/host/kernel, src/index.js, scripts/build-client.mjs, scripts/probe-host.mjs, scripts/probe-client.mjs, docs
requires: R-115
summary: 资源根经 WebDAV 与 NAS 双向同步：手动看差异 → 推送 / 拉取，冲突逐项人工选
issue: `<contentRoot>`（技能库 / 模板 / catalog / 配置会话）只长在一台机器上，换设备后这些配置全丢，改一次要在每台设备重做
---

# 0114 资源根跨设备同步（WebDAV）

> 关联需求：[R-115](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> · 资源根口径：[R-104](0103-content-asset-root.md) / D91 · 技能库：[R-107](0105-skills-library.md) / D93

## 1. 背景与问题

`R-104`（v0.97.0）把内容资产拆成「包内种子 + 用户资源根」：用户技能库、模板与配置会话声明都长在
`<contentRoot>`（默认 `<DSH_HOME>/vibe-studio/`，`assetsRoot` 可改）里，插件对它有明确的读写口径
（[skills-library.md](../skills-library.md) §2 / §5）。问题在于它**只属于这一台机器**：

- 换一台设备，`skills/`（含 `.history` 版本快照）、`catalog.json`、`templates/`、`session.json`、
  `.agents/skills/` 全部从头再来；用户在 A 设备用 `vibe_skill_record` 攒下的经验、调过的模板，B 设备看不到。
- 本机实测（2026-12-01）：内容根 251 个文件 / 178 个目录 / 4.6 MB，其中 `.history` 198 个文件 / 3.1 MB。
  手工拷贝可行但不可持续（每次改完都要搬，且没有「谁改过什么」的判定）。
- 三份文档把「跨机器同步」写成显式**非目标**：[capability-architecture.md](../capability-architecture.md) §5.2、
  [product-vision.md](../product-vision.md) §5、[skills-library.md](../skills-library.md) §8「仍未做：跨机器同步」。
  本需求**收窄**这三处（不是推翻：多用户实时协同、外部技能市场仍不做）。

用户在计划模式（2026-12-01）已定四件事：**WebDAV 直连**（不依赖系统挂载）、**整个资源根（含 `.history`）**、
**冲突逐项人工选**、**手动按钮触发**。已排除：NAS 目录挂载镜像（本机未挂载，且跨平台要用户自己挂）、
git 远端（`.history` 的二进制快照会把仓库历史撑大）、只导出 / 导入压缩包（不算同步）。

## 2. 目标与非目标

**目标**（验收见 §8）：

1. 设备 A 把整个 `<contentRoot>` 推到 NAS 上一个 WebDAV 集合；设备 B（全新或已有内容根）拉下来即恢复可用。
2. 动作分两步：**只读看差异**（不写盘、不建远端目录）→ 用户勾选后**推送 / 拉取**。
3. 三方比较（本地 / 上次同步基线 / 远端）：两边都改过的项**停下**并逐项让用户选「用本地 / 用远端」，
   没选完不能执行该项；不自动合并、不静默覆盖。
4. `.history/**` 是**只增目录**：两边取并集，永不删除，不参与冲突噪声（版本目录名含时间戳，天然不撞）。
5. 失败**逐项**回报并继续（不整批回滚），基线只更新成功项，重试从剩余项继续。
6. 关闭配置开关即整能力下线（路由不注册、页面不出现），回滚零残留。

**非目标**：

- 不做自动 / 定时同步、不做实时协同、不做冲突自动合并。
- 不同步项目内的 `.agents/skills` 链接（那是各设备自己的落点事实：相对软链接，跨设备路径不同）、
  不同步 `.vibe-studio/`、任务库、插件存储与 profile 配置。
- 不做远端版本管理 / 回收站（远端不额外存历史；本地拉取前有快照，见 §4.2）。
- 不支持 Digest / NTLM 认证（只 Basic）；不做多用户与权限模型：同一个 WebDAV 目录 = 同一用户的私库。
- 不在计划阶段建远端目录（`MKCOL` 只发生在用户点击推送之后）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 不新增模板 / id / 版本校验；技能摘要沿用 `kernel/skill-files.js` 的 `digestOfSkillFiles` 口径，不另写一份 |
| INV-2 双半身单向契约 | 是（守约） | client 只调 `<base>/sync/...` + 拿 job 进度；host 只用 `node:fs` / `node:https` / `node:path`，不向上依赖宿主包 |
| INV-3 永不 crash boot | 是 | 远端不可达 / 配置坏 / `node:https` 抛错都只回错误信封或 warn；`syncEnabled` 关时不注册路由、不读凭据 |
| INV-4 零外部运行时依赖 | 是（守住） | WebDAV 客户端手写（`node:https` + 有界 XML 解析），不引 `webdav` / `xml2js` / `fast-xml-parser` |
| INV-5 副作用只在用户点击后 | **是（需新增例外）** | 计划只 `PROPFIND`；推送只写远端（`PUT` / `MKCOL` / `DELETE`），拉取只写 **`<contentRoot>`**（不是用户项目目录）；拉取前先整树快照。需在 mainline §2 增加「R-115 例外」一行 |
| INV-6 长任务不阻塞 | 是 | 推送 / 拉取走 job（`<base>/sync/jobs`，与 projects 同口径），逐项一行日志、可取消、日志有界 |
| INV-7 面板与工具共用 operation 层 | 是 | 本需求**不开 agent 工具**：同一份 `operations` 只被 HTTP 路由调用；路径校验 / 计划 / 执行都只一份 |
| INV-8 文档与代码同变更 | 是 | 同变更更新 README 版本历史、`docs/skills-library.md` §8、`docs/plugin-config.md`（新开关）、`docs/structure.md`（新能力目录）、`docs/README.md` 索引（新增 `docs/content-sync.md`）、roadmap / 提案索引 |
| INV-9 先提案后代码 | 是 | 本提案即其产物；roadmap 登记 `R-115` |
| 红线 R-A ~ R-L | R-D（后台静默写盘）/ R-J（kill 重启） | R-D：推送 / 拉取必须是用户显式点击，计划阶段零写入；R-J：交付说明标注「装配面变化，需用户重启该 profile 的 GUI」 |

## 4. 实现路径调研（≥ 2 条，选路前不动代码）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）** | 文件级三方比较 + 最小 WebDAV 客户端：`model/webdav.js`（PROPFIND / GET / PUT / MKCOL / DELETE / MOVE / HEAD + Basic）· `model/local-tree.js`（内容根 → `{rel,size,sha256}`）· `model/plan.js`（三方分组）· `model/apply.js`（逐项执行 + `If-Match`）· `model/baseline.js` | host 新能力 `sync`（9 个文件）+ client 新能力（5 个文件）+ kernel 2 个通用件 + 配置 1 键 | 中：手写 WebDAV 与 XML 解析；但只要满足「本地 → NAS 单向可推、反向可拉、冲突可判」这一组语义就是最小集。成本主要在探针的假 WebDAV 服务器 | **推荐**：冲突粒度 = 文件，覆盖技能正文 / `catalog.json` / `session.json` / 模板 / `.history` 全部形状，`.history` 可单独走并集规则 |
| B | 技能单元级比较：以 `skills/<id>` 的整目录摘要为同步单位（复用 `digestOfSkillFiles` 与版本 manifest 的 `digest`），冲突时整技能二选一 | 只动 `skills` 语义，引擎更瘦 | 中：粒度太粗（改一个 `references/pitfalls.md` 就要整技能二选一）；`templates/` / `session.json` / `.agents/skills` 表达不了，得再补一套 | 不推荐：与「全部资源根」的范围冲突，等于两套模型 |
| C | 整库打包快照：每次执行 `PUT` 一个 `vibe-studio.tar.gz`，远端保留最近 N 份；拉取 = 下载整包覆盖 | 只 2 个端点 + tar 写出（无依赖） | 低实现成本、高使用成本：无逐项冲突（只能整包二选一）、每次全量 4.6 MB、删除语义退化成「整包替换」 | 不推荐：不满足「冲突逐项选」 |
| D | 委托系统工具：`curl`（已有）或 `rclone`（未装）子进程做 WebDAV，插件只解析输出 | 1 个 adapter | 低代码：但依赖外部工具存在与版本、要解析 stdout、失败模式不可控 | 不推荐：与 INV-4 精神相悖（把依赖推到系统层），且无法给出稳定错误码 |

> 用户已排除的三条（挂载目录 / git 远端 / 只导出压缩包）不在此表重复对比，理由见 §1。

### 4.1 路径 A 的落地形状（选路后按此实施）

**能力落位**：新能力 `sync`（host `src/host/capabilities/sync/**` + client `src/client/capabilities/sync/**`）。
按 [placement.md](../../.agents/skills/vibe-studio-plan/references/placement.md) 三问：它有自己的数据（基线 / 远端配置 / 快照）
与独立工作流（看差异 → 选 → 执行），但**不新占左栏座位**——注册在既有工作台面板（`panel: PANEL_KEY`），
壳内导航变成「项目 / 技能 / 同步」，与 `skills` 同一口径（D38 功能级入口归属面板）。

**数据与存储**（都在本机 `storages/dsh-vibe-studio/sync/`，不入库、不随同步走）：

```json
// remote.v1.json（凭据只在这里；chmod 0600；读面只回 hasSecret，绝不回传明文）
{ "format": "vibe-sync-remote/v1", "enabled": true,
  "url": "https://nas.lan:5006/vibe-studio", "username": "fabler", "secret": "…", "updatedAt": "2026-12-01T…" }

// baseline.v1.json（上次成功同步后的文件台账：三方比较的「中间」）
{ "format": "vibe-sync-baseline/v1", "url": "https://nas.lan:5006/vibe-studio", "syncedAt": "2026-12-01T…",
  "files": { "skills/project-ui/SKILL.md": { "sha256": "…", "size": 6388, "etag": "\"5f3…\"", "mtime": "…" } } }
```

**路由**（canonical `<base>/sync`，`syncEnabled` 关时不注册）：

| 方法 | 路径 | operation | 说明 |
|---|---|---|---|
| GET | `` | `state` | 远端配置（`hasSecret`）+ 开关 + 基线条数与时间 + 上次结果 |
| POST | `/operations/remote` | `remoteSave` | 存 URL / 用户名 / 凭据 / 开关；凭据可留空表示「沿用原值」 |
| DELETE | `/operations/remote` | `remoteClear` | 清空远端配置（含凭据）；基线一并作废 |
| POST | `/operations/connect` | `connect` | 测试连接：`PROPFIND Depth:0`，只读 |
| GET | `/plan` | `plan` | 只读差异：本地清单 + `PROPFIND Depth:1` 递归远端 + 基线三方比较 |
| POST | `/operations/apply` | `apply` | 起 job 执行选中的推送 / 拉取 / 删除 / 冲突选择 |
| GET | `/jobs` · POST | `/jobs/cancel` | 与 projects 同一份 job 口径（逐项日志、可取消） |

**计划形状**（`GET /plan`）：

```json
{ "remote": { "url": "…", "reachable": true, "checkedAt": "…" },
  "baseline": { "files": 251, "syncedAt": "…" },
  "local": { "files": 251, "bytes": 4823040 },
  "groups": {
    "push":         [{ "rel": "skills/x/SKILL.md", "kind": "add|update", "size": 123 }],
    "pull":         [{ "rel": "skills/y/SKILL.md", "kind": "add|update", "size": 456 }],
    "removeRemote": [{ "rel": "templates/old/template.json" }],
    "removeLocal":  [{ "rel": "templates/old/template.json" }],
    "conflicts":    [{ "rel": "skills/y/SKILL.md", "reason": "both-changed|no-baseline|delete-vs-modify",
                       "local": { "sha256": "…", "size": 1, "mtime": "…" },
                       "remote": { "etag": "\"…\"", "size": 1, "mtime": "…" } }],
    "identical": 251 },
  "notes": ["`.history/` 只增不删：远端独有 12 个、本地独有 0 个会直接按并集处理"],
  "errors": [] }
```

**三方判定表**（`本地 = L`，`远端 = R`，`基线 = B`；`digest` 指内容 `sha256`）：

| 情形 | 归类 |
|---|---|
| L 有、B 无、R 无 | `push`（新增） |
| L 无、B 无、R 有 | `pull`（新增；新设备首同步即此列铺满） |
| L 与 R 摘要相同 | `identical`（基线按远端刷新） |
| L 改（≠B）、R 未改（etag / size 与 B 相同） | `push` |
| L 未改、R 改（etag / size 与 B 不同） | `pull` |
| 两边都改 | `conflicts: both-changed` |
| B 无（首次同步且两边都有） | `conflicts: no-baseline` |
| L 删、R 未改 | `removeRemote` |
| R 删、L 未改 | `removeLocal` |
| L 删、R 改（或反之） | `conflicts: delete-vs-modify` |
| `.history/**` 任一侧独有 | 直接按方向补（`pull` / `push`），**永不 `remove*`** |
| `.history/**` 两边都有且摘要不同 | `conflicts: both-changed`（版本目录名唯一，实际不会出现） |

**执行规则**（`POST /operations/apply`，body 带 `planDigest` + 每项期望摘要）：

1. 先比 `planDigest`：本地清单或远端 etag 已变 → 整批 409 `SYNC_STALE`，让用户重看差异。
2. `push`：按需 `MKCOL` 父链 → `PUT`（已知 etag 时带 `If-Match`，新增带 `If-None-Match: *`）→ 412 转 `SYNC_STALE` 逐项失败。
3. `pull`：`GET` → 校验 `size` 与 `sha256` → 写临时文件 + `rename` 原子落盘（在 `<contentRoot>` 内，路径先 resolve 校验）；
   若本机已有同名文件内容不同，先整树快照（见下）。
4. `removeRemote`：`DELETE`（只删文件与空目录，遇到非空目录先逐项删文件）。
5. `removeLocal`：**不 unlink**，把文件移到快照目录（等价软删），基线删该条。
6. `conflicts` 带 `choose: "local" | "remote"`：`local` → 强制 `PUT`（`If-Match` 用当前 etag）；`remote` → 强制 `GET` 覆盖。
7. 拉取 / 本地删除发生前：整树快照到 `storages/dsh-vibe-studio/sync/backups/<ISO>/`，
   保留最近 5 份、总量上限 256 MB（超出从最旧淘汰）；快照失败即整批中止（不静默丢本地内容）。
8. 每项结束立即更新基线条目（只更新成功项）；失败项进 `failed: [{ rel, code, message }]`，不中断整批。

**WebDAV 客户端最小集**（`model/webdav.js`，零依赖）：

- 方法：`PROPFIND`（`Depth: 0|1`）、`GET`、`PUT`、`MKCOL`、`DELETE`、`MOVE`、`HEAD`；只 Basic 认证。
- 响应：`207` 按 `<response>` 块有界正则解析（href / getcontentlength / getlastmodified / getetag / `<collection`），
  href 允许任意命名空间前缀；`decodeURIComponent` 后必须落在配置集合路径下，越界 → `SYNC_PATH_INVALID`（不跟随即跳转）。
- 超时 15 s / 请求，`PROPFIND` 与 `GET` 失败重试 1 次（幂等），`PUT` 不重试（避免半覆盖）。
- 并发 4（`PROPFIND` 递归按目录队列）；整库上限 256 MB、单文件 16 MB（超限进 `errors`，不静默跳过）。
- 依赖注入 `webdavRequest`（默认 `node:https` / `node:http`）：探针可塞假实现，**零联网**沿用现有 host 探针纪律。

**配置**：新增一个键 `syncEnabled`（**默认关**，volatile）；关掉后不注册 `sync` 路由、壳内导航不出现「同步」。
远端 URL / 用户名 / 凭据**不进 profile 配置**（配置卡片只放开关）：理由有三——凭据不该落进
`cordis.patch.yml` 这种容易被分享 / 抄进别的 profile 的文件；URL + 用户名 + 凭据必须一起读写，拆两处会变成两套口径；
关闭开关时整能力的落点一致（同 `remote` 能力把状态放 storage 的先例）。

**页面**（页面稿见 `.vibe-studio/sketch/vibe-studio-sync.html`）：工作台壳内导航「同步」→ 页内四段：
远端状态条（URL / 上次同步 / 基线条数 / 「远端设置」弹层）、差异分组（冲突 / 待推送 / 待拉取 / 待删除）、
冲突区每行「用本地 / 用远端」单选、底部动作条（推送选中 / 拉取选中 + 进度日志）。
计划阶段只读：未点动作前不出现写盘提示；动作按钮在冲突未选完时禁用并给出原因。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/sync/index.js` | 能力描述符（7 条路由）+ `SYNC_ERROR_STATUS` 错误码表 |
| `src/host/capabilities/sync/controller/handlers.js` · `operations.js` | 路由适配 + operation 层（参数校验 / 计划 / 执行 / job） |
| `src/host/capabilities/sync/model/webdav.js` | WebDAV 最小客户端（7 方法 + 有界 XML 解析 + 超时 / 重试 / 并发） |
| `src/host/capabilities/sync/model/remote-config.js` | `remote.v1.json` 读写（0600、凭据脱敏、坏文件降级） |
| `src/host/capabilities/sync/model/local-tree.js` | 内容根 → `{rel,size,sha256,mtime}` 清单（排除 `.DS_Store` 等，不跟随符号链接） |
| `src/host/capabilities/sync/model/plan.js` | 三方比较与分组（§4.1 判定表；`.history` 并集规则） |
| `src/host/capabilities/sync/model/apply.js` | 逐项执行 + `If-Match` + 原子落盘 + 快照 + 基线增量更新 |
| `src/host/capabilities/sync/model/baseline.js` | `baseline.v1.json` 读写与作废（URL 变更） |
| `src/host/kernel/hash-file.js` | 通用「文件 → sha256 / size」原语（`skill-files.js` 与 `sync` 共用口径，INV-1） |
| `src/host/kernel/config.js` | 新增 `syncEnabled`（默认 `false`） |
| `src/index.js` | 装配 `sync` 能力（`syncEnabled` 门控）+ `dispose` |
| `src/client/capabilities/sync/{constants,model/api.js,model/view.js,viewmodel/use-sync.js,view/sync-page.js,pages.js}` | 页面、差异视图与错误提示表 |
| `scripts/build-client.mjs` | `SOURCES` 登记新 client 文件 |
| `scripts/probe-host.mjs` | 假 `webdavRequest`：计划零写入、三方判定、`If-Match` 412、`.history` 并集、路径越界、失败逐项、快照 |
| `scripts/probe-client.mjs` | 页面注册、冲突未选完禁用、`hasSecret` 不落明文、错误码提示 |
| `docs/content-sync.md` | 新文档：远端配置 / 基线 / 判定表 / 执行规则 / 错误码 / 上限（机制唯一说明） |
| `docs/skills-library.md` | §8「仍未做：跨机器同步」改为「跨机器同步见 [R-115](content-sync.md)」 |
| `docs/plugin-config.md` · `docs/structure.md` · `docs/README.md` · `docs/mainline.md`（INV-5 例外）· `README.md` · `docs/roadmap.md` · `docs/roadmap-archive.md` | 配置键 / 能力目录 / 文档索引 / 例外与版本记录同步 |

## 6. 行为变化

- 工作台壳内导航多一项「同步」（`syncEnabled` 打开后）；页内可配远端、看差异、推送 / 拉取、逐项解冲突。
- 新增 7 条路由与一批 `SYNC_*` 错误码；新增配置键 `syncEnabled`（默认关）。
- 新增本机数据：`storages/dsh-vibe-studio/sync/{remote,baseline}.v1.json` 与 `backups/<ts>/`（可重建 / 可删）。
- **不改变**：技能库读写口径、项目四态与软链接、`.vibe-studio/`、任务库、`agentSkillWrite` 与回写提示词。
- 装配面变化（新能力 + 新配置键）→ 交付说明标注「需要用户重启该 profile 的 GUI」。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| NAS 不可达 / 证书过期 / 认证失败 | 计划与执行都给稳定错误码，页面给可读提示（不 crash、不阻塞其它能力） | 关 `syncEnabled` 即下线；本地内容根不受影响 |
| 服务器只支持部分 WebDAV（缺 `PUT` / `MKCOL` / 不支持 `Depth:1`） | `SYNC_REMOTE_UNSUPPORTED`，逐项报出缺哪个方法 | 换集合或换服务器；能力关闭 |
| 拉取覆盖本地改动 | 先整树快照 + 逐项确认；冲突项不选不放行 | 从 `backups/<ts>/` 拷回（文档写清路径） |
| `.history` 体积继续增长 | 整库上限 256 MB 触发 `SYNC_TOO_LARGE` | 清理旧版本（`docs/skills-library.md` §3 的 50 MB / 技能保留策略）后重试 |
| 凭据落盘（0600）但仍在本机磁盘 | 本机被读 = 凭据泄露（与任何凭据落盘同风险） | 页面「清空远端配置」；密码用 NAS 应用专用密码，随时吊销 |
| 明文 `http://` 传输 | 凭据与内容被同网段嗅探 | 只允许 `http` 时页面给「明文传输（仅内网）」徽标；推荐 HTTPS 集合 |
| 多设备同时推送 | 后写者覆盖（服务端无锁）；靠 `If-Match` 把覆盖变成 412 报错 | 报错后重新看差异再选；不接受「自动重试合并」 |
| 文档体量预算已到 97%（`AGENTS.md` / `README.md` / `mainline.md` / `structure.md`，2026-12-01 `check-docs` 实测） | 实施时往这四份加段落会先撞 `check-docs` 的体量棘轮 | 先按「活文档只写现在」把被取代的旧段落搬进 `changelog` / `roadmap-archive` / `decisions`，再加新内容；不调预算 |

## 8. 验证

**自动化**（`pnpm check` 全绿，含两个探针）：

1. host 探针（假 `webdavRequest` + 临时 `DSH_HOME`）：`syncEnabled` 关 → 路由 0 条；开 → 7 条；
   `GET /plan` 只 `PROPFIND`、本地 0 字节写入；三方判定表逐行断言（新增 / 改 / 冲突 / 删 / `.history` 并集）；
   `apply` 的 `If-Match` 412 → 该项 `SYNC_STALE` 其它项继续；拉取写盘落在 `<contentRoot>` 内；
   `../` 与绝对路径进不来（`SYNC_PATH_INVALID`）；快照生成且失败即中止。
2. client 探针（假 fetch）：壳内导航出现「同步」；冲突未选完时动作按钮 `disabled` 且有原因；
   读面不回 `secret` 明文（只 `hasSecret`）；错误码有提示。
3. `node scripts/build-modules.mjs --check`：新文件都有台账归属（`sync-*` 单元素）。
4. `node scripts/check-docs.mjs`：新文档索引登记、链接不悬空、能力枚举与源码一致（`capabilities/{projects,tasks,sketches,remote,skills,sync}`）。

**实机验收**（可判定）：

1. 设备 A：插件页开 `syncEnabled` → 左栏工作台 → 壳内「同步」→ 填 NAS WebDAV 地址与凭据 → 「测试连接」显示成功（集合存在时）。
2. A 上改一个技能（或加一条踩坑）→ 回同步页 → 计划显示 1 项 `push` → 推送 → NAS 上能看到该文件；
   `backups/` 目录不出现（推送不写本地）。
3. 设备 B（另一台机器，内容根为空）：开开关 → 填同一集合 → 计划显示「拉取 N 项」→ 拉取 → 技能库出现、版本历史可回退、`session.json` 生效（工作台「配置会话」按钮出现）。
4. B 上改同一技能的另一处 → A 也改同一文件 → A 看计划出现 `conflicts: both-changed` → 选「用远端」→ 拉取 →
   A 的内容变成 B 的版本；另一边再用 `vibe_skill_record` 新增一条 → 只出现 `push`，不产生冲突。
5. 断网 / 填错密码：计划与执行分别给可读提示，不写盘、不崩面板。

## 9. 需要你拍板

- [ ] **选哪条实现路径**（默认推荐 **A**：文件级三方比较 + 最小 WebDAV 客户端；B / C / D 各有明显短板）。
- [ ] **远端映射口径**：内容根**直接**映射到 WebDAV 集合根（默认；`https://nas/…/vibe-studio/` 下就是 `skills/`、`templates/`…）；
      或再套一层 `<device>/` 分设备目录（互不干扰但等于不做同步）。建议默认前者。
- [ ] **凭据存放**：本机 plugin storage（0600，默认）vs 进 profile 配置卡片（可见但会写进 `cordis.patch.yml`）。建议前者。
- [ ] **首次同步语义**：本地内容根为空时直接全量拉取（默认，自动勾选）；本地非空但**没有基线**时逐项列 `no-baseline` 冲突，
      不自动选边。建议保持这个保守口径。
- [ ] **是否分两批实施**：M1 = 计划 / 推送 / 拉取 / 快照（可用闭环）；M2 = 冲突逐项 UI 细化与 `.history` 并集提示。
      建议一次做完（冲突 UI 是 M1 的验收项，拆开会让 M1 不可用）。

## 10. 实施记录

**选定**：路径 A + 全部默认值（用户 2026-12-02 回复「A + 默认」）。

**实际改动**：host 新增能力 `sync`（`index.js` + `controller/{handlers,operations}` + `model/{webdav,local-tree,plan,apply,baseline,remote-config}`），
kernel 新增 `hash-file` / `json-file` 两个原语（`skill-files` 的摘要改用同一份口径），配置新增 `syncEnabled`；
client 新增 `capabilities/sync/**`（常量 · `sync-api` · `sync-view` · `use-sync` · `sync-page` · `theme` · `pages`），
壳内导航第三项「同步」；探针各新增一节；台账新增四条单元。

**与提案的偏差**：
1. 清空远端配置从 `DELETE /sync/operations/remote` 改为 `POST /sync/operations/remote/clear`——宿主路由按 exact path 注册，
   同路径两个方法既容易在注册层撞车，也让探针的路径清单出现重复项。
2. `syncEnabled` 关闭时**路由仍注册**（提案写的是「不注册」）：它是 volatile 配置，保存后不重启也要能开，
   所以改成「恒注册 + 每个 operation 回 `SYNC_DISABLED`」；关掉的语义不变（零网络请求、页面给「未启用」空态）。
3. 远端集合不存在时不报 `SYNC_REMOTE_MISSING`，而是计划里给 `remote.exists: false` 并提示「首次推送会创建」——
   新设备布署更顺；`SYNC_REMOTE_MISSING` 仍保留给「路径 / 母目录确实不存在」的情况。

**验证**：`pnpm check` 全绿（host 探针与 client 探针各含同步一节，断言条数以脚本输出为准）；
页面稿 `vibe-studio-sync` 已从 `draft` 改为 `aligned`。**实机验收待用户在有 NAS 的环境里跑**（见 §8 第 1~5 步），
因此 `R-115` 在 roadmap 记为已交付，但「实机 4 步」这一步还没被真实 NAS 验证过。

**遗留**：远端不留历史快照；服务端无锁（后写者赢，靠 `If-Match` 把覆盖变成 412）；服务端不给 ETag 时退化成只比 size；
只支持 Basic 认证；项目侧 `.agents/skills` 链接不同步（各设备自己装）。
