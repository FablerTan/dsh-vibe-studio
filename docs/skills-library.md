# 技能库（中央库 / 版本 / 项目软链接 / agent 回写）

> 需求：[R-107](./roadmap.md)（并入 R-105）· 提案：[0105](./changes/0105-skills-library.md) · 决策：[D93](./decisions.md)
> 本文是**机制的唯一说明**：中央库布局、版本 schema、项目四态、批量迁移、operations 与路由、agent 写入门控与回写校验、恢复、错误码。
> 技能正文的写法（frontmatter / 结构）见 [`dev-loop-skills.md`](./dev-loop-skills.md)；项目副本的旧口径见 [D78](./decisions.md)。

## 1. 它解决什么

技能一旦复制进项目就与上游脱钩：改一次只影响一个项目，agent 在会话里「用出来的经验」也带不回去。
R-107 把模型改成 **一个中央库 + 项目软链接**：

- 用户在「工作台 → 技能」页管理**整个技能文件夹**（正文、子文件、脚本、资源、子目录），不是只改 `SKILL.md`；
- 项目里的 `.agents/skills/<id>` 是**相对软链接**，指向 `<contentRoot>/skills/<id>`，改一次所有链接项目下一次会话生效；
- agent 可通过 `vibe_skill_write` 回写**已链接**技能内的任意文件，但必须写明原因（≥ 8 字符）；
- 每次写入生成**版本快照**（原因 / 文件 / diff），页面可查看与恢复；恢复本身也生成新版本。

存量副本（`copy`）**不静默迁移**：项目设置页给发放模式与「批量转为链接」入口，技能页给单个技能的四态转换；
两处都要用户点击，先出计划再执行，有本项目定制的副本必须二次确认且先备份（D94）。

## 2. 中央库布局

```
<contentRoot>/skills/                    用户中央库（可写；默认 <DSH_HOME>/vibe-studio/skills）
├── catalog.json                         模板归属声明：{ version: 1, skills: [{ id, templates: [] }] }
├── <id>/                                一个技能 = 一个目录
│   ├── SKILL.md                         主文件（不可删除 / 改名，只能改内容）
│   ├── references/pitfalls.md           踩坑记录（推荐落点，普通文本文件）
│   ├── notes/ scripts/ assets/ …        任意子目录与文件（文本或二进制）
└── .history/                            版本快照与项目备份（不在技能摘要与文件树里）
    ├── <id>/<versionId>/manifest.json
    ├── <id>/<versionId>/files/<rel>…    写入后的整目录快照
    └── project-backups/<projectId>/<id>-<versionId>/   副本转链接前的备份
```

`src/assets/skills/` 仍是**只读种子**。列表口径 = 用户根 ∪ 种子根，同 id 用户根赢（D91）：
种子条目标 `source: seed` / `editable: false`，点「从种子导入」后在中央库生成可编辑副本；删掉副本即恢复种子。

`catalog.json` 的用户根优先，缺省继承种子声明；坏 `catalog.json` 只丢该根的归属，不影响目录发现。

## 3. 版本快照

版本 id：`YYYYMMDDTHHMMSSmmmZ-<6 hex>`（时间前缀可排序）。manifest：

```json
{
  "format": "skill-version/v1",
  "skill": "<id>",
  "version": "<versionId>",
  "createdAt": "<ISO>",
  "operator": "user | agent",
  "reason": "为什么改（agent 必填，≥ 8 字符；页面可留空给默认文案）",
  "action": "create | import | save | append | create | mkdir | rename | delete | restore",
  "baseDigest": "<写入前的整目录摘要>",
  "digest": "<写入后的整目录摘要>",
  "parent": "<上一个版本 id，空 = 首个版本>",
  "restoredFrom": "<恢复来源版本，空 = 非恢复>",
  "counts": { "added": 1, "modified": 0, "deleted": 0, "total": 2 },
  "bytes": 123,
  "files": [{ "rel": "references/pitfalls.md", "status": "added", "size": 20, "binary": false, "sha256": "…" }]
}
```

- **不存 diff 文本**：单版本 diff 由「版本快照 vs 父版本快照」按需计算（文本行级；二进制只给状态），避免磁盘随写入平方增长。
- **保留策略**：每技能版本总量上限 **50 MB**，超出从最旧开始淘汰，至少保留最新一份。
- **恢复**：把旧版本文件写回技能目录（多余的当前文件删除、空目录清理），并生成 `action: restore` + `restoredFrom` 的**新版本**；旧 manifest 不改写。
- 坏 manifest / 坏版本目录只跳过该条，列表照常返回其余（INV-3）。

## 4. 技能落点与四态发放

**落点 = 一个目录里技能所在的宿主目录**（R-110 / D98），不再要求它是「被管理项目」：

| 情形 | 落点 | 判定依据 |
|---|---|---|
| 有 `vibe-studio.json`（被管理项目） | 模板 `skills.dir`（默认 `.agents/skills`） | manifest + 模板元数据（INV-1 单一实现源） |
| 没有 manifest（任意目录） | `<落点根>/.agents/skills` | 从传入目录**向上**找 manifest（最多 32 层，遇 git 根停）；都没有就用最近的 git 根或该目录本身 |

- 落点解析 ≠ 纳管判定（INV-10 不变）：任意目录只是**技能落点**，不进项目清单、不写 manifest、不参与工作台 / 派单。
- 传入路径可以是子目录（会话 cwd 常在子目录）：解析结果落到项目根 / git 根，页面显示落点绝对路径。
- 开关 `skillTargetAnyDir`（默认开）关掉即回到「只认被管理项目」的旧口径（`SKILL_TARGET_NOT_FOUND`）。

| 状态 | 判定 | 页面动作 |
|---|---|---|
| `linked` | 符号链接且 `realpath` 指向中央库当前目录 | 转为副本 / 移除 |
| `copy` | 项目里是真实目录（D78 存量口径） | 转为链接 / 覆盖转链接（先备份） / 移除 |
| `missing` | 项目里没有该条目 | 安装为链接 / 安装为副本 |
| `broken` | 链接悬空，或指向中央库之外 | 修复链接 / 移除 |

- 链接目标写成**相对路径**（如 `../../../vibe-studio/skills/<id>`），项目整体移动不悬空。
- 平台不支持符号链接（`EPERM` / `EACCES` / `ENOSYS` / `EXDEV`）时**降级为 copy**，返回 `fallback: true`，不 500。
- 副本 → 链接先比内容摘要：与中央库不一致（项目改过）时必须显式 `force`，且先把副本备份到
  `.history/project-backups/<projectId>/`；备份失败即中止转换（不静默丢定制）。
- **新建项目**：所选技能若已在中央库，计划里生成相对软链接（`skillsMode` 变「用相对软链接」）；
  种子 / 未导入的技能仍复制真实目录。

### 4.1 存量副本批量迁移（M2）

入口两个，语义同一份 model（`project-links.js`），逐条结果一致：

- **项目设置页 → 技能（本项目）**：顶部显示发放模式（`link` / `copy` / `mixed` / `none`）与计数，按钮「批量转为链接」；
- **技能页 → 项目**：单个技能逐个项目转换（`to-link` / `to-link-force`）。

批量迁移按「计划 → 执行」两步走，`apply` 缺省为 `false`：

1. **计划**（`POST /skills/operations/migrate`，不带 `apply`）：读项目四态并**探测软链接能力**（在技能落点里建一个临时相对软链接再删），
   把条目分成五堆——`candidates`（摘要与中央库一致，可安全转）、`customized`（有本项目定制，需 `force`）、
   `broken`（断链，可修）、`importable`（中央库没有但**种子库有**：执行时先导入种子再转链接）、
   `orphan`（两边都没有，转链接会丢内容，**永不迁移**）。计划阶段一字节不写。
2. **执行**（`apply: true`）：探测不通过直接 `409 SKILL_SYMLINK_UNSUPPORTED` 整批中止（不搬一半）；
   `customized` 只有 `force: true` 才动，且先备份到 `.history/project-backups/<projectId>/`；
   单个失败不中断整批，回执给 `failed: [{ id, code, message }]`；`importable` 先走 `importSeed`（生成版本），
   导入的 id 记进 `imported`，保证「存量副本 → 中央库 → 链接」不断链。

回执是整份迁移视图：`{ mode, candidates, customized, broken, importable, orphan, planned, needsForce, symlink, applied, failed, imported, skipped, changed }`。
页面拿 `needsForce` 决定要不要二次确认（「确认覆盖并迁移」= `force: true`）；`copy` 保留为**兼容模式**（D94），
不删除这条路径：显式「安装为副本 / 转为副本」照常可用。

## 5. operations 与路由

页面动作与 agent 工具共用同一份 `skills.operations`（INV-7）。canonical 路由前缀 `<base>/skills`：

| 方法 | 路径 | operation | 说明 |
|---|---|---|---|
| GET | `` | `libraryList` | 中央库 ∪ 种子；`catalogError` 增量 |
| GET | `/item` | `libraryItem` | 详情：文件树 / 摘要 / 版本 / 归属 / 使用它的项目 |
| GET | `/file` | `libraryFile` | 单文件（文本 utf8 / 二进制 base64；> 2 MB 只给元数据） |
| GET | `/version` | `libraryVersion` | 版本列表；带 `version` 时给 manifest + diff + 指定 `rel` 的快照内容 |
| GET | `/project` | `projectView` | 某项目技能四态 + 可安装清单 |
| GET | `/catalog` | `libraryCatalog` | 模板归属目录 |
| POST | `/operations/create` | `libraryCreate` | 新建技能（空壳） |
| POST | `/operations/import` | `libraryImport` | 种子 → 中央库 |
| POST | `/operations/save` | `librarySave` | 写 / 追加 / 新建文件（文本或 base64） |
| POST | `/operations/mkdir` | `libraryMkdir` | 新建子目录 |
| POST | `/operations/rename` | `libraryRename` | 文件 / 目录重命名（`from` 空 = 技能根改名） |
| DELETE | `/operations/delete` | `libraryDelete` | 删除文件 / 目录 / 技能根（`SKILL.md` 与含它的目录受保护） |
| POST | `/operations/assign` | `libraryAssign` | 写 catalog 模板归属 |
| POST | `/operations/restore` | `libraryRestore` | 恢复到旧版本（生成新版本） |
| POST | `/operations/link` | `projectInstall` | 安装到项目（`mode: link` / `copy`） |
| POST | `/operations/unlink` | `projectRemove` | 从项目移除（链接只摘链接） |
| POST | `/operations/convert` | `projectConvert` | 副本 ↔ 链接（`to` / `force`） |
| POST | `/operations/migrate` | `projectMigrate` | 存量副本批量迁移：`apply` 缺省只出计划（含软链接探测）；`apply` + `force` 才覆盖有定制的副本 |

写动作都带 `baseDigest`（技能当前整目录摘要）做乐观并发；不一致返回 `409 SKILL_STALE`。
项目侧另有一条薄适配：`POST /projects/operations/skills` 的 `migrate-plan` / `migrate-links` 两个动作
（项目设置页用），内部调同一个 `projectMigrate`，返回刷新后的整份 `skillsState` + `migration` 回执。

## 6. agent 回写

四个工具（在**技能落点**会话可见，含任意目录）：

| 工具 | 作用 |
|---|---|
| `vibe_skill_list` | 列本项目**已链接**技能（id / 名称 / 版本 / 摘要） |
| `vibe_skill_get` | 读技能文件树；给 `file` 时返回该文件内容 |
| `vibe_skill_write` | 写技能目录内任意文件：`write` / `append` / `create` / `delete` / `rename`；文本 utf8 或 base64 |
| `vibe_skill_record` | 语法糖：向 `references/pitfalls.md` 追加一条踩坑记录（不存在则创建） |

门控（三重）：

1. 配置 `agentSkillWrite` **默认开启**，可在「插件」页关闭；关闭后写工具不出现在会话里。
2. 会话 cwd 要能解析出**技能落点**（被管理项目走模板落点；任意目录走 `.agents/skills`），
   且落点里**至少一个 `linked` 技能**——只有副本的落点不再出现工具（R-110 收紧点，以前会出现但写不了）。
3. 目标技能在该落点里必须是 **`linked`**；`copy` / `missing` / `broken` 一律拒绝（先转链接）。

写入规则：

- `reason` **必填且 ≥ 8 字符**，只进版本清单与页面历史，**不写进技能正文**；空 / 过短直接拒绝。
- 记录日期：`date` 不传时取**本机时区**的当天（R-113；用 UTC 会让东八区 00:00–08:00 标成前一天）。
- 不得写技能目录之外、不得写项目正文；不得删除 / 改名技能根或 `SKILL.md`；不跟随符号链接。
- 每次写入生成版本快照；agent **没有恢复入口**（恢复只在页面）。
- 单文件 ≤ 8 MB、整目录 ≤ 64 MB；路径穿越 / 绝对路径 / 隐藏段一律拒绝。

**回执契约**：工具返回值必须**严格落在各自 `output.schema` 声明内**——宿主按
`additionalProperties: false` 校验，多一个字段就抛 `INVALID_TOOL_OUTPUT`（写入已完成，但调用报失败）。
所以 `project` 恒为 `{ path, id, name, template }`，内部视图里的 `managed` / `dir` 不外露（R-112）；
探针用同一份 schema 校验四个工具的回执，字段漂移直接红。

**坑库归属**：技能里的 `references/pitfalls.md` 只有**中央库这一份**（`src/assets/skills/` 里是同内容的只读种子）。
项目会话不另攒坑库文件——要登记就调 `vibe_skill_record`，写入即落在中央库并留一版快照（页面可回滚）；
项目侧的交付说明只回报「已登记」或「与既有条目同类」。

### 6.1 回写提示词（R-111 / D97，撤销 0107 的提交钩子层）

工具只是「能不能写」；**会不会写**只靠一层常驻提示词（`agentSkillGuard` 默认开）：

| 层 | 机制 | 说明 |
|---|---|---|
| 提示词段 | `systemPrompt.section('vibe-studio:skill-writeback', order 5100)` | 常驻规则：非平凡问题后用 `vibe_skill_record` 记一条、改正文用 `vibe_skill_write` 并写原因、收尾（尤其提交前）自检、**没可复用经验就别写** |

- 生效条件：`agentSkillGuard` 开 **且** `agentSkillWrite` 开 **且** 会话 cwd 能解析出技能落点（R-110 起含任意目录）
  **且** 落点里至少一个 `linked` 技能。
- **纯提示词**：插件不监听工具调用、不写 `.git/` 标记、不在提交时拦截——`git commit` 不会因回写被拒绝；
  模板 `pre-commit` 只跑项目自带检查（`pnpm check` / `check:branch`），与回写无关。
- 提示词段是同步组装的，生效判定走 30s 缓存：第一次取不到结论先不注入，探测完下一次组装生效。
- R-108 的回合收尾 steering 与 R-109 的提交钩子校验均已撤销（D95 / D96 只作历史记录）。

已知取舍：回写全靠模型自觉，没有硬闸门；`bash` 里间接改文件也不受约束（本就没有标记层）。

踩坑记录段落形状（`references/pitfalls.md`，普通文本文件）：

```md
## <日期> · <一句话标题>

- 症状：
- 原因：
- 解决：
- 验证：
- 关联：<可选：项目 / 会话 / 错误码>
```

## 7. 配置

| 键 | 默认 | 说明 |
|---|---|---|
| `assetsRoot` | 空（`<DSH_HOME>/vibe-studio/`） | 用户资源根；中央库 = `<assetsRoot>/skills/` |
| `agentSkillWrite` | **开启** | agent 回写技能；关闭后 `vibe_skill_write` / `vibe_skill_record` 不可见 |
| `agentSkillGuard` | **开启** | 技能回写提示词段；关闭后不注入（回写没有其它层） |
| `skillTargetAnyDir` | **开启** | 技能落点放开到任意目录（没有 manifest 也认 `.agents/skills`）；关闭后只有被管理项目能收发技能 |

保存即生效，无需重启（volatile 配置）。

## 8. 安全与限制

- **路径安全**：所有文件动作 resolve 后必须落在技能目录内；拒绝绝对路径、`..`、反斜杠、NUL、隐藏段（含 `.history`）与符号链接祖先。
- **恢复只放页面**：agent 不能恢复；恢复生成新版本，历史可继续回退。
- **写失败回滚**：先快照 → 再写目录；写目录失败用内存里的旧内容还原，并删掉刚建的快照。
- **坏数据降级**：坏 `catalog.json` / 坏 manifest / 断链只降级并给 `*Error`，不 500、不 crash boot。
- **删除技能**：页面二次确认后删目录 + 版本历史 + catalog 条目；已链接项目会标 `broken`，可移除或重建后修复。
- **跨机器同步**：已由 [R-115](content-sync.md)（能力 `sync`）以 WebDAV 手工推送 / 拉取落地——整个 `<contentRoot>`（含 `.history`）
  一起走；仍未做的是**技能市场**与 `copy` 的自动迁移（保持显式点击，D94）。

## 9. 错误码

| 码 | HTTP | 何时 |
|---|---|---|
| `SKILL_NOT_FOUND` | 404 | 技能 / 文件 / 项目不存在 |
| `SKILL_EXISTS` | 409 | 同名技能 / 文件 / 目录已存在 |
| `SKILL_STALE` | 409 | `baseDigest` 与磁盘不一致 |
| `SKILL_INVALID` / `SKILL_PATH_INVALID` | 400 | id / 内容 / 路径不合法 |
| `SKILL_DELETE_PROTECTED` | 409 | 删除 / 改名 `SKILL.md` 或含它的目录 |
| `SKILL_FILE_TOO_LARGE` / `SKILL_TOO_LARGE` | 413 | 单文件 8 MB / 整目录 64 MB |
| `SKILL_VERSION_NOT_FOUND` | 404 | 版本或快照缺失 / 坏 manifest |
| `SKILL_TARGET_NOT_FOUND` | 404 | 目录不存在 / 不能当技能落点（`skillTargetAnyDir` 关闭时的非纳管目录也走它） |
| `SKILL_PROJECT_NOT_FOUND` / `SKILL_DIR_INVALID` | 404 / 409 | 旧口径兼容码（未纳管） / 模板没声明落点 |
| `SKILL_LOCAL_CHANGED` | 409 | 副本与中央库不同，转链接需 `force` |
| `SKILL_NOT_LINKED` | 409 | agent 写副本 / 未安装的技能 |
| `SKILL_REASON_REQUIRED` | 400 | 原因缺失或 < 8 字符 |
| `SKILL_AGENT_DISABLED` | 403 | `agentSkillWrite` 关闭 |
| `SKILL_NOT_IN_PROJECT` | 409 | 会话不在被管理项目 |
| `SKILL_WRITE_FAILED` | 500 | 落盘失败（已回滚） |
| `SKILL_SYMLINK_UNSUPPORTED` | 409 | 批量迁移前探测到本机 / 本文件系统不支持符号链接（技能继续按副本用） |
