---
status: done
created: 2026-11-29
approved: 2026-11-29
implemented: 2026-11-29
scope: src/host/capabilities/skills（新）, src/host/capabilities/projects, src/client/capabilities/skills（新）, src/client/app.js, src/index.js, scripts, docs
requires: R-107
summary: 新增 `skills` 能力：中央技能库（`<contentRoot>/skills/`）按**整个文件夹**读写（文件树 / 子目录 / 文本 + 二进制文件），项目通过软链接发放，插件内能力经 operations 调用；agent 可回写**技能目录下的任意内容**，但**必须写明原因**；每次写入生成**版本快照**（原因 / 文件 / 摘要 / diff），页面可查看与恢复。
issue: 技能只能以项目副本或包内种子存在，没有统一编辑面；agent 会话被沙盒限制在项目目录内，改不到技能目录，也无法在确有需要时回写正文 / 子文件；技能不会随项目进化。
---

# 0105 技能库：中央库整目录、项目软链接与 agent 全量回写

> **本轮只写提案与页面稿（计划模式）**：不改源码、不改运行行为；批准后再按 §5 实施。
> 关联需求：[R-107](../roadmap.md)（并入 [R-105](../roadmap.md)）· 约束基线：[mainline.md](../mainline.md)
> · 结构基线：[structure.md](../structure.md) · 资源根口径：[0103](0103-content-asset-root.md)（R-104 / D91）
> · 项目副本口径：[0090](0090-project-skill-copies.md)（R-91 / D78）

## 1. 背景与问题

**现状**：技能已经有三块地基，但没有一块是「统一的技能库」。

- 用户资源根 `<DSH_HOME>/vibe-studio/skills/` 只被**读时合并**：用户根优先、包内种子兜底
  （[skills.js:4-6](../../src/host/capabilities/projects/model/skills.js#L4-L6) /
  [content.js:1-18](../../src/host/capabilities/projects/model/content.js#L1-L18)）。
  `catalog.json` 只声明模板归属；插件没有任何写入口。
- 项目里的 `.agents/skills/` 是**副本**，由项目设置页安装 / 更新 / 重置 / 删除 / 标记定制
  （[skill-ops.js:4-12](../../src/host/capabilities/projects/model/skill-ops.js#L4-L12) /
  [skills-section.js:46](../../src/client/capabilities/projects/view/skills-section.js#L46)）。
  副本是发放事实（D78），但改一次只影响一个项目，存量项目永远要手动更新。
- 配置会话的专属技能在 `<contentRoot>/.agents/skills/`，只给该目录的会话用
  （[config-sessions.md:1-5](../config-sessions.md)），和中央库不是同一套。
- 对其它能力的读面只有一个 `projectSkills`：给 `/` 检索用的 id / 名称 / 说明
  （[operations.js:210](../../src/host/capabilities/projects/controller/operations.js#L210)），
  没有「这个项目应该用哪些技能、装了什么、哪些落后 / 被改过」的完整接口。

**用户要的模型**（2026-11-29 计划模式原话要点）：

1. 一个**完整的技能管理页面**，主管理 `.dsh/vibe-studio/` 下的技能内容；
2. 给其它功能模块**暴露一个简单调用**的接口，能拿到 / 管理这个项目的技能信息；
3. 以后**所有项目的技能统一放到这个目录**，项目通过**软链接**发放；
4. agent 通过接口**绕过会话沙盒**回写技能，让技能在使用中越来越好用。
5. agent 回写的内容**主要是踩坑记录和解决方法**，放在技能目录下的子文件夹（如 `references/pitfalls.md`），
   不是每次重写 `SKILL.md`；前端要管理**整个技能文件夹**，不是单个 `SKILL.md`。
6. **`SKILL.md` 正文的回写要留口子**：有时确实需要改正文，但必须**写明原因**才放行，事后可查、可回滚。
7. **再彻底一点**：agent 可以回写**所有 skills 内容**（正文 / 子文件 / 脚本 / 资源），不只踩坑记录；
   只要写明原因就放行，但**必须做好版本管理**，方便后续回滚。

**问题**：现在没有中央库写面、没有统一接口、没有 agent 工具；项目副本又让「改一次、所有项目跟上」
不成立。agent 会话只能改项目目录，改不到资源根，所以「用出来的经验」沉淀不回去。

第 5～7 点把设计定成：**agent 工具 = 全量文件写（带原因）+ 版本管理**；
**页面 = 整个技能文件夹管理器 + 版本历史 / 恢复**（文件树 / 子目录 / 文本 + 二进制 / 文件级差异）。

## 2. 目标与非目标

### 目标

1. **新增 `skills` 能力**（host + client），挂在现有工作台面板下；client 壳内出现「项目 / 技能」导航，
   不新增左栏座位（D38 / 现有 `panel` 机制）。
2. **中央库整目录管理**：`<contentRoot>/skills/<id>/` 的**文件树**（`SKILL.md` / `references/**` /
   `notes/**` / `scripts/**` / `assets/**` / 其它文件）与 `catalog.json`；新建 / 保存 / 重命名 / 删除文件与子目录；
   文本文件内联编辑，二进制文件上传 / 替换 / 下载（不内联预览大文件）；页面不是「单 `SKILL.md` 编辑器」。
3. **项目软链接发放**：`<project>/.agents/skills/<id>` → `<contentRoot>/skills/<id>`；识别
   `linked` / `copy` / `missing` / `broken` 四态；安装 / 移除 / 副本↔链接转换；存量副本显式迁移。
4. **插件内接口**：`skills.operations` 同时提供「库作用域」与「项目作用域」；由组合根注入
   projects / sketches / tasks，能力之间零 import（INV-1 / D38）。
5. **agent 工具**：`vibe_skill_list` / `vibe_skill_get`（文件夹 + 指定文件内容）/ `vibe_skill_write`
   （**技能目录下任意文件**的写 / 追加 / 新建 / 删除 / 重命名；文本或 base64；**`reason` 必填且非空**）/
   `vibe_skill_record`（可选语法糖：向 `references/pitfalls.md` 追加踩坑记录）；只在被管理项目会话可见，
   带 `baseDigest`；不得写技能目录之外、不得删 / 重命名技能根。
6. **版本管理**：每次写入（用户 / agent）生成**版本快照**——`<contentRoot>/skills/.history/<id>/<versionId>/`
   存整目录副本 + `manifest.json`（时间 / 操作者 / 原因 / 文件清单 / 前后摘要 / diff）；页面「版本」列表可看原因、
   差异、一键恢复；**每技能版本总量上限 50 MB**，超出淘汰最旧。
7. **安全网**：所有写动作有内容摘要乐观并发；写前版本快照；写后审计（版本清单即审计，不另写第二份）；页面可回滚；
   坏链接 / 坏文件只降级，不 500、不 crash boot（INV-3）。
8. **向后兼容**：现有副本项目不改也能继续用；链接模式先给新项目 / 显式转换的项目；不做静默迁移。

### 非目标

- 不做技能市场、远程技能源、团队仓拉取 / 推送、跨机器同步。
- 不改宿主 `skill-filesystem` provider 的发现规则；不注册第二个 provider；不做「插件直发」回归（D48）。
- 不做项目级正文分叉（软链接 = 共用正文）；项目级覆写 / 变体留到后续需求。
- 不做二进制内联编辑器：页面只提供上传 / 替换 / 下载；agent 可写二进制，但受单文件 / 整目录大小上限。
- 不做无原因写：agent 可写技能目录内任意文件，但必须 `reason` 非空且 `agentSkillWrite` 开启；任意路径 / 技能根删除仍拒绝。
- 不做技能根重命名 / 删除的 agent 入口：这两个动作只由页面在用户确认后执行；`SKILL.md` 也不能被删除 / 重命名（只能改内容）。
- 不做版本分支 / 标签 / 合并：版本是线性快照，恢复 = 把旧版本内容写回并生成新版本；不做 Git 式分支。
- 不做跨插件 HTTP / Cordis 服务；本期接口 = 插件内 `operations` + agent 工具，client 页面走本能力自己的路由。
- 不做后台静默写：agent 工具必须由 `agentSkillWrite` 开关 + 被管理项目会话 + 已链接技能三重门控。
- 不做「删技能自动清理所有项目链接」的隐式级联；删除前先展示受影响项目，由用户确认。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | **是** | 技能清单 / 版本 / 摘要 / 状态判定只在 `skills` 能力一处；页面只渲染读面结论，不重算；catalog 仍是模板归属的唯一声明 |
| INV-2 双半身单向契约 | **是** | client 只经 `GET /skills` / `GET /skills/item` / `GET /skills/project` 与 `POST /skills/operations/*`；host 只用 `node:` + 可选服务；不跨能力 import |
| INV-3 永不 crash boot | **是** | 资源根缺失 / 坏 `catalog.json` / 坏文件 / 断链只降级并给 `*Error`；能力构造失败只 warn，其余能力照常 |
| INV-4 零外部依赖 | 否 | 只用 `node:fs` / `node:path` / `node:crypto` |
| INV-5 副作用只在用户点击后 | **是（新增例外）** | 新增三处写面：① 用户在技能页对**整个文件夹**新建 / 保存 / 重命名 / 删除 / 归属 / 链接；② `agentSkillWrite` **默认开启**（可在插件设置关闭），agent 可通过 `vibe_skill_write` 写技能目录内任意文件；③ **每次写入必须带非空 `reason`，写前版本快照、写后版本清单（原因 / 文件 / diff）/ 可恢复**。全部带摘要校验与目标白名单，不写项目正文 |
| INV-6 长任务不阻塞 | 否（本期） | 单技能读写是短写；批量迁移项目数多时再评估 job，本期先按单项目 / 单技能动作 |
| INV-7 面板与工具共用 operation 层 | **是** | 页面动作与 `vibe_skill_*` 工具都调 `skills.operations`；参数形状 / 校验 / 错误信封只有一份 |
| INV-8 文档与代码同变更 | **是** | 需更新 README、AGENTS 目录表、structure、mainline（INV-5 例外）、decisions（D93）、roadmap、changes 索引、docs 索引、plugin-config；新增 `docs/skills-library.md` |
| INV-9 先提案后代码 | 是 | 本提案即产物；批准后才动代码 |
| 红线 R-A ~ R-J | 无 | 不复制校验规则（R-A）、client 不读写文件（R-B）、不加依赖（R-C）、不静默写（R-D）、入口只装配（R-E）、不阻塞（R-F）、单一 operation（R-G）、走 `pnpm check`（R-H）、本提案即 R-I、不 kill / 重启 DSH（R-J） |

### INV-5 新例外的边界（批准后写入 mainline）

> **R-107 例外（2026-11-29，D93）**：用户在技能页点击新建 / 保存 / 重命名 / 删除 / 归属 / 链接动作时，插件可写
> 用户资源根 `<contentRoot>/skills/`（中央库文本文件、子目录、`catalog.json`、备份与审计）；
> `agentSkillWrite` 默认开启（用户可在插件设置关闭）时，被管理项目会话可通过 `vibe_skill_write` 写**该项目已链接**技能目录内的
> **任意文件**（文本或 base64 二进制；写 / 追加 / 新建 / 删除 / 重命名），但**必须带非空 `reason`**（写入原因），
> 并带 `baseDigest`；每次写入生成版本快照（原因 / 文件 / 摘要 / diff），页面可恢复；
> **不得写技能目录之外、不得写项目正文、不得删除 / 重命名技能根或 `SKILL.md`**。

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐，用户已选）** | 新增 `skills` 能力：中央库**整目录**读写 + 项目软链接 + operations + agent 全量写；客户端新能力页挂工作台面板；项目设置沿用但数据改由 skills 提供 | 新 host / client 能力目录、路由、页面、探针、文档；projects 的技能读面改写为注入调用 | 中等：一次结构性新增 + projects 技能读面迁移；软链接平台差异、文件夹路径安全、agent 写面变大，用原因 + 版本快照 / diff / 恢复 + 总开关兜住 | **推荐** |
| B | 不新增能力，扩 `projects`：中央库、软链接、工具都塞进 projects；页面做成工作台弹层 | projects 的 model / controller / view | 立即改动小；但 skills 是独立数据域，projects 会继续变胖，接口仍绑在 projects，后续拆分成本高 | 备选 |
| C | 只做中央库页面 + agent 回写，保留 D78 副本、不做软链接 | 新页面 + 中央库写面 + 工具 | 最保守；但 agent 改中央库后项目会话看不到（副本仍是旧内容），「随项目进化」不成立 | 不满足目标 |
| D | 中央库直读：注册 provider 或改宿主发现规则，项目不再有副本 | 宿主 provider / 项目技能加载 | 反转 D78、与宿主 provider 冲突、项目级差异消失 | 不推荐 |

> 用户 2026-11-29 的取舍：页面 = 工作台内新能力页；接口 = 插件内能力调用 + agent 工具；
> agent 写权限 = 直接写 + 安全网；分发模型 = 项目通过软链接使用中央库。路径 A 按此落地。

### 4.1 记录落点与页面粒度（本轮新增的取舍）

| 方案 | 做法 | 代价 / 风险 | 结论 |
|---|---|---|---|
| **A（推荐，用户已选）** | agent 可写技能目录内**任意文件**（正文 / 子文件 / 脚本 / 资源），**必须带非空 `reason`**；每次写入生成版本快照（原因 / 文件 / diff）；页面管理整个技能文件夹 + 版本历史 / 恢复 | 写面最大，但原因 + 版本快照 + diff + 恢复 + 总开关把风险收在可审 / 可退范围内；真正让技能随项目进化 | **推荐** |
| B | agent 只追加 `references/pitfalls.md`，正文与其它文件只由用户改 | 最安全；但回写口子不够，正文 / 脚本 / 资源仍无法随项目进化 | 备选（比 A 保守） |
| C | agent 可写技能目录下任意文件，但不需要原因 | 沙盒绕过面过大；事后不知道「为什么改」 | 不推荐 |
| D | agent 写任何文件都先写待审 diff，用户在技能页确认后才落盘 | 最可控；但多一步人工，且「写明原因才放行」被降级成「用户确认才放行」 | 不选（用户要原因门控） |

记录格式（P1 约定，写在 `references/pitfalls.md`，页面按普通文本文件管理）：

```md
## <日期> · <一句话标题>

- 症状：
- 原因：
- 解决：
- 验证：
- 关联：<可选：项目 / 会话 / 错误码>
```

> 踩坑记录只是最常用的写回形式；agent 也可以写其它文件。上面只定「推荐文件名 + 段落形状」，不强制。
> **`reason` 只进版本清单与页面历史，不写进技能正文**；用户在「版本」里看原因 + 差异，再决定是否恢复。

### 4.2 建议分两期落（同一提案）

- **M1（先跑通）**：中央库整目录读写（文本 + 二进制）+ 页面 + 插件内 operations + agent 全量回写 + 版本快照 / 恢复；
  新项目 / 显式转换的项目用**链接模式**，存量副本项目保持 `copy` 不改。
- **M2（迁移收口）**：批量把存量副本转成链接（逐项目确认，先备份）；项目设置页显示模式与批量入口；
  评估是否把 `copy` 降为兼容模式。

M1 就能让「agent 写中央库任意文件 → 链接项目下一次会话看到新内容 → 不行就按版本恢复」成立；
M2 只扩大覆盖面，不改变契约。

## 5. 改动清单

### host

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/skills/index.js`（新） | 能力描述符；路由：`GET /skills`、`GET /skills/item`（含文件树 / 指定文件内容 / 最近版本）、`GET /skills/version`（单版本清单 + 文件内容 / diff）、`GET /skills/project`；写路由 `POST /skills/operations/{create,save,delete,assign,file,restore,link,unlink,convert,import}`；错误码表 |
| `src/host/capabilities/skills/controller/operations.js`（新） | 库作用域 / 项目作用域 / agent 作用域三组 operation；参数校验、摘要校验、回执形状 |
| `src/host/capabilities/skills/controller/handlers.js`（新） | 统一信封；无请求体 / 坏 JSON / 缺参的稳定错误码 |
| `src/host/capabilities/skills/model/library.js`（新） | 中央库**整目录**读 / 写：文件树（目录 + 文件 + 大小 + 文本 / 二进制标记）、文件新建 / 保存 / 追加 / 重命名 / 删除、子目录新建 / 重命名 / 删除；文本 UTF-8、二进制 base64；路径安全（拒绝 `..` / 绝对路径 / 符号链接 / 技能根删除 / `SKILL.md` 删除或重命名）；`catalog.json` 读写；**整目录摘要**（文本内容 + 二进制 sha256；复用 `digestOfSkillFiles` 的文本部分）；**版本快照**到 `<contentRoot>/skills/.history/<id>/<versionId>/`（整目录 + `manifest.json`：时间 / 操作者 / 原因 / 文件清单 / 前后摘要 / diff + 保留策略）；版本清单由 manifest 派生，不另写 `.audit.jsonl` |
| `src/host/capabilities/skills/model/project-links.js`（新） | 项目技能四态（`linked` / `copy` / `missing` / `broken`）；软链接安装 / 移除 / 副本↔链接转换；平台不支持 symlink 时降级 copy；断链修复；迁移前备份 |
| `src/host/capabilities/skills/model/agent-tools.js`（新） | `vibe_skill_list` / `vibe_skill_get`（树 + 指定文件内容）/ `vibe_skill_write`（技能目录内任意文件的写 / 追加 / 新建 / 删除 / 重命名；文本或 base64；**`reason` 必填且非空**）/ `vibe_skill_record`（可选语法糖：追加 `references/pitfalls.md`）；`when` 三重门控；只解析项目已链接 id；写后返回版本 id / 新摘要 / 原因 |
| `src/host/capabilities/skills/model/skill-text.js`（迁移） | 从 projects 迁入 `parseFrontmatter` / `withVersion` / 版本解析（或从 kernel 共享）；projects 不再各写一份 |
| `src/host/capabilities/projects/model/skills.js` · `skill-ops.js` | 读面 / 写面改为调用注入的 `skills` operations；保留项目设置页现有的形状；删除重复的复制 / 摘要实现 |
| `src/host/capabilities/projects/controller/operations.js` | `projectSkills` / `skillsStateOf` 改为委托 `skills.operations`；`projectSkillSync` 保留路由，内部转 `skills` 的链接 / 副本动作 |
| `src/index.js` | 先建 `skillsCapability`，再把 operations 注入 projects / sketches / tasks；注册 agent 工具（缺 `tools` 服务只 warn） |
| `src/host/kernel/paths.js` | 只补必要的路径导出（`contentRootOf` 已在）；不把业务规则放进 kernel |

### client

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/skills/constants.js`（新） | 页面 id / 路由 / 错误提示词表 / overlay id |
| `src/client/capabilities/skills/model/*.js`（新） | 库 / 项目 / 版本读面归一；写请求；摘要 / 版本 / diff 展示；坏值降级 |
| `src/client/capabilities/skills/viewmodel/*.js`（新） | 列表选择、草稿、保存、项目视图、迁移确认、回滚确认、loading / error |
| `src/client/capabilities/skills/view/*.js`（新） | 库列表 / 详情 / **文件树 + 多文件编辑器 + 文件与子目录动作 + 二进制上传 / 下载** / **版本列表 + 原因 + diff + 恢复** / 项目视图 / 归属；样式走 `vibe-*` 与宿主令牌 |
| `src/client/capabilities/skills/pages.js`（新） | 注册页面 + `registerCapability({ id: 'skills', panel: PANEL_KEY, home: ... })` |
| `src/client/app.js` | 注入页面 props / 打开方式；确认多能力面板的 `CapabilityNav` 自动出现 |
| `scripts/build-client.mjs` | `SOURCES` 登记全部新文件 |

### 测试与文档

| 文件 | 改动 |
|---|---|
| `scripts/probe-host.mjs` | 中央库整目录 CRUD（文本 + 二进制 / 子目录 / 重命名 / 删除）/ 摘要冲突 / 路径穿越与符号链接拒绝 / 版本快照与 manifest / 恢复 / 保留策略 / 项目四态 / 链接安装移除转换 / agent 全量写与原因门控 / 断链降级 |
| `scripts/probe-client.mjs` | 页面注册 / 能力导航 / 列表详情 / 文件树选择 / 多文件编辑保存 / 二进制上传下载 / 文件与子目录动作 / 版本列表 + diff + 恢复 / 项目视图 / 空态错误态 / 新建弹层 |
| `docs/skills-library.md`（新） | 中央库整目录 / 版本 schema + 保留策略 / 链接发放 / operations / agent 全量写与原因门控 / `references/pitfalls.md` 约定 / 恢复 / 迁移 / 错误码的唯一说明 |
| `README.md` · `AGENTS.md` · `docs/structure.md` · `docs/mainline.md` · `docs/decisions.md` · `docs/roadmap.md` · `docs/changes/README.md` · `docs/README.md` · `docs/plugin-config.md` | 行为 / 目录 / 结构 / INV-5 例外 / D93 / 需求状态 / 索引 / 新配置键（`agentSkillWrite`）与「正文回写需原因」口径 |
| `.vibe-studio/sketch/skills-library.html` | 完整页面稿（本提案同轮先落）；`.vibe-studio/sketch/index.json` 标 `draft` |
| `docs/modules/units/*.json` | 新 JS 文件的台账单元；`build-modules --check` 全覆盖 |

## 6. 行为变化

| 场景 | 今天 | 之后 |
|---|---|---|
| 工作台 | 只有一个「项目」页 | 壳内出现「项目 / 技能」导航；技能页是完整的管理界面，不新增左栏座位 |
| 中央库为空 | 只有包内种子，没有写入口 | 技能页列出种子 + 用户根；可「从种子导入」到中央库，之后可编辑 |
| 项目技能 | `.agents/skills/` 副本，装 / 更 / 重置 / 删 / 标记定制 | 增加 `linked` / `copy` / `broken` 四态；链接项目的内容跟着中央库走 |
| 改一个技能 | 只能改某个项目副本里的 `SKILL.md` | 改中央库**整个文件夹**一次（正文 / 子文件 / 脚本 / 资源 / 子目录）；所有链接到它的项目下一次会话看到新内容 |
| agent 会话 | 只能在项目目录里写文件，改不到资源根 | 开启 `agentSkillWrite` 后，`vibe_skill_write` 由 host 写技能目录内任意文件（文本 / base64）；**`reason` 必填**；只限本项目已链接技能，带摘要 / 版本快照 |
| agent 改任意文件 | 改不到中央库；只能把结论留在会话里 | 开启后 `vibe_skill_write` 可写 / 追加 / 新建 / 删除 / 重命名技能目录内文件；**空原因直接拒绝**；页面「版本」显示原因 + 文件 + diff，可恢复 |
| 版本与回滚 | 只能手工恢复，或项目副本覆盖 | 每次写入生成版本；「版本」列表看时间 / 操作者 / 原因 / 文件 / diff；一键恢复旧版本（恢复本身也生成新版本） |
| 误改 / 坏改 | 只能手工恢复 | 技能页「版本」可看每次写入（用户 / agent）的原因、文件与差异并恢复；写前版本快照 |
| 断链 | 无概念 | 项目视图标 `broken`，给「修复链接 / 转为副本」动作；不阻断会话 |
| 子文件 / 二进制 / 踩坑记录 | 只能靠编辑器 / 会话手写，插件看不见 | 文件树管理子目录、文本文件与二进制上传 / 下载；`references/pitfalls.md` 可编辑；agent 写入在版本里可追溯 |

## 7. 风险与回滚

| 风险 | 影响 | 回滚 / 缓解 |
|---|---|---|
| 平台不支持 symlink（Windows 权限 / 文件系统） | 链接创建失败 | 检测失败即降级 `copy` 并提示；不把链接设为唯一模式；M2 前先做平台探测 |
| agent 写的内容质量差 / 重复 | 技能正文或子文件变噪音 | 原因 + 版本 + diff 可追溯；页面可编辑 / 删除；按 `baseDigest` 与目标文件校验；版本总量 50 MB，超出淘汰最旧 |
| agent 改坏任意文件，影响所有链接项目 | 多个项目同时看到坏内容 | `agentSkillWrite` 默认开启（用户可关）；所有写入必须带非空 `reason`；写前版本快照、写后版本清单（原因 + diff）、页面一键恢复；摘要校验挡住并发 |
| `reason` 写成空话 / 敷衍 | 版本清单有字但不可用 | 强制非空并设最小长度；页面「版本」把原因与 diff 并排展示；原因质量差时用户可恢复并在后续复盘中收紧提示词 |
| 二进制文件写入 / 版本快照过大 | 磁盘与内存压力 | 单文件 / 整目录大小上限；二进制只存快照与摘要，不给内联预览；版本按数量 + 总量双重保留策略 |
| 多文件写入中途失败 | 技能处于半改状态 | 先校验全部路径与大小 → 生成版本快照 → 逐项写；任一步失败用快照回滚本次改动，不留下半成品 |
| 版本恢复本身出错 | 回不到旧版本 | 恢复走同一条写路径（先快照当前 → 写旧内容 → 生成新版本），失败可从恢复前的快照再来 |
| 文件树路径穿越 / 符号链接 | 写到技能目录之外 | 所有文件动作 resolve 后必须落在技能目录内；拒绝 `..` / 绝对路径 / 符号链接 / 隐藏的系统文件；探针覆盖 |
| 整目录快照占用增长 | 磁盘变大 | 每技能版本总量上限 **50 MB**，超出淘汰最旧；文档写清 |
| 宿主技能目录缓存不刷新 | 下一轮模型步仍读旧正文 | 写入走可观测的 host fs（`fs/observed`）或可靠地 touch 项目链接触发 watcher；探针覆盖「写后读到新内容」 |
| 存量副本有项目定制 | 转链接会丢定制 | 转换前检测 fork 版本（`<projectId>+<baseline>`）并强制备份；默认不自动迁移；提供「先导出再转链接」 |
| `projects` 技能读面迁移引入回归 | 设置页 / `/` 检索失效 | 保留现有路由与响应形状；host / client 探针逐项对照；迁移期间只换数据源，不改 UI 契约 |
| 中央库与种子同 id 冲突 | 用户以为「改了没用」 | 页面标明来源（用户 / 种子）；删除用户根条目即恢复种子；文档写清 |
| 删除技能被项目链接引用 | 项目断链 | 删除前返回受影响项目清单并要求确认；不自动级联；断链可修复 |

**回滚**：撤掉 `skills` 能力的路由 / 工具 / 页面注册，恢复 projects 原有技能读写接入即可；
中央库文件、备份、审计都留在 `<contentRoot>/skills/`，不删也不影响旧路径。已转链接的项目可一键转回副本。

## 8. 验证

### 自动化

- `pnpm check` 全绿（拼装 + 语法 + 双探针 + 文档闸门 + 台账 + 检索自测）。
- host 探针新增：
  1. 中央库为空 / 只有种子 / 有用户条目 → 列表与详情正确，坏 `catalog.json` 只丢该条。
  2. 新建 / 保存 / 删除技能：摘要冲突 409；版本快照与 `manifest.json`（原因 / 文件 / 摘要 / diff）存在；
     删除前返回受影响项目。
  2.1 文件树：新建 / 保存 / 追加 / 重命名 / 删除文件与子目录；文本与 base64 二进制都可写；
      路径穿越 / 绝对路径 / 符号链接 / 技能根删除 / `SKILL.md` 删除或重命名被拒；单文件与整目录上限生效；每次写入生成版本；
      多文件写入中途失败用快照回滚；版本总量 50 MB / 技能，超出淘汰最旧。
  2.2 版本：列表 / 单版本 diff / 恢复；恢复旧版本生成新版本（不吞历史）；坏 manifest 只丢该条。
  3. 项目四态：`linked` / `copy` / `missing` / `broken` 判定；链接安装 / 移除 / 转换；断链修复。
  4. 平台 symlink 失败 → 降级 `copy`，不 500。
  5. agent 工具：开关关闭不可见；非项目 cwd 不可见；`copy` 技能拒绝；未链接 id 拒绝；`baseDigest` 不符 409；
     `vibe_skill_record` 追加 `references/pitfalls.md`（不存在则创建）；
     `vibe_skill_write` 写 / 追加 / 新建 / 删除 / 重命名技能目录内任意文件（文本或 base64），
     **`reason` 为空 / 缺失直接拒绝**；合法原因进版本清单与回执；写入前后有 diff、可恢复；
     路径穿越 / 绝对路径 id / 技能根删除 / `SKILL.md` 删除或重命名 / 未链接技能拒绝。
  6. 写后通过 `skills` 读面拿到新内容（覆盖缓存刷新）。
- client 探针新增：页面注册与能力导航、列表 / 详情、文件树选择、多文件编辑保存、二进制上传下载、
  文件与子目录动作、版本列表 / diff / 恢复、记录视图、项目视图、空态 / 错误态、新建 / 删除 / 迁移确认弹层。

### 实机

1. 重启该 profile 的 GUI；工作台壳内出现「项目 / 技能」。
2. 在技能页把种子 `project-status` 导入中央库；在文件树里新建 `references/pitfalls.md`，写一条记录并保存；
   再上传一张小图到 `assets/`，确认树里标为二进制、版本里有该文件。
3. 把一个测试项目 `.agents/skills/project-status` 转成链接；在该项目开新会话，确认技能目录（含
   `references/pitfalls.md`）是改后的内容。
4. 在插件设置开启 `agentSkillWrite`；在项目会话里让 agent 调 `vibe_skill_record` 追加一条踩坑记录；
   再让 agent 调 `vibe_skill_write` 改 `SKILL.md` 一行、新建一个子文件、删除一个旧子文件，并给出原因；
   确认：改动都在、空原因被拒、技能页「版本」有原因 + 文件 + diff。
5. 在「版本」里恢复到 agent 写入前的版本；确认技能目录回到旧内容，且恢复动作本身生成新版本。
6. 断开一个链接（删目标 / 改指向）：项目视图标 `broken`，修复动作可用。
7. 关闭 `agentSkillWrite`：工具不再出现在项目会话。

**验收标准**：上述 1–7 全部符合；`pnpm check` 全绿；未开启 agent 写时项目目录零新增写面。

## 9. 需要你拍板

- [x] 实现路径：**A**（新 `skills` 能力 + 中央库 + 软链接 + operations + agent 工具）
- [x] 分两期：M1 中央库 / 页面 / 接口 / 工具 + 新项目链接；M2 存量副本迁移
- [x] `agentSkillWrite` 默认值：**开**（2026-11-29 用户选定；可在插件设置关闭）
- [x] agent 工具首期范围：`vibe_skill_write` 写技能目录内任意文件（文本 / base64）+ `vibe_skill_record` 语法糖；`reason` 必填
- [x] agent 写入的放行条件：**非空 `reason`（≥ 8 个字符）即可**，不额外弹用户确认
- [x] 踩坑记录落点：固定 `references/pitfalls.md`（未反对，按推荐）
- [x] 文件管理范围：文本内联编辑 + 子目录增删改 + 二进制上传 / 替换 / 下载
- [x] 版本保留：每技能**总量 50 MB**，超出淘汰最旧；不单独设条数上限（2026-11-29 用户选定）
- [x] 恢复只放页面，agent 不做恢复（2026-11-29 用户选定）
- [x] `SKILL.md` 不可删除 / 改名，只能改内容（2026-11-29 用户选定）
- [x] Windows / symlink 失败时：降级 `copy`（未反对，按推荐）
- [x] R-105 并入 R-107（2026-11-29 用户选定；编号保留，不再单独开工）

**拍板记录（2026-11-29）**：用户确认 50MB 版本总量、原因 ≥ 8 字符、`agentSkillWrite` 默认启用、
恢复只放页面、`SKILL.md` 不可删除 / 改名、R-105 并入；其余未单独提出的项按本提案推荐值执行。

## 10. 实施记录

**M1 已交付（v0.99.0，2026-11-29）**：

- host：新增 `skills` 能力（`index.js` / `controller/{handlers,operations}.js` / `model/{library-paths,library,versions,project-links,agent-tools}.js`）；
  `kernel/skill-files.js` 收口 frontmatter / 整目录摘要 / 目录遍历（projects 与 skills 共用）；projects 增内部 operation
  `projectSkillTarget(s)`，新项目对中央库已有技能改用相对软链接，其余仍复制。
- agent：四个工具 `vibe_skill_list` / `get` / `write` / `record`，三重门控（`agentSkillWrite` 默认开 + 被管理项目 + 已链接技能），
  `reason` ≥ 8 字符，写前快照 / 写后版本；恢复只放页面。
- client：新增 `skills` 能力页（工作台壳内导航「项目 / 技能」），文件树 / 多文件编辑 / 二进制上传下载 / 版本 diff 与恢复 /
  项目四态与转换 / 模板归属；`StudioPanel` 持有 page state 真正切页。
- 配置：`agentSkillWrite`（默认开，volatile）。
- 验证：`probe-host` 新增 11 项（整目录 CRUD / 摘要冲突 / 路径穿越 / 二进制 / 版本 diff 与恢复 / 50MB 保留 / 四态与断链 / agent 门控与原因）；
  `probe-client` 新增 11 项（归一 / 列表 / 文件树 / 保存 / 版本 / 项目转换 / 归属 / 种子导入 / 空态错误态 / 页面注册）。

**与提案的偏差**：

- `restore` 与 `save` 分开路由（`/operations/restore`），未合并成单条 `file` operation；页面与工具仍共用 `operations`（INV-7）。
- 单文件内联读取上限 2 MB、单文件写入 8 MB、整目录 64 MB 为本期实现值（提案未定具体数）。
- 项目落点解析通过 projects 的内部 operation 注入，未把 `inspectProject` 逻辑复制进 skills（能力之间零 import）。
- agent 写未链接但在中央库存在的技能时返回 `SKILL_NOT_LINKED`（引导先安装），不是 `SKILL_NOT_FOUND`。

**M2 已交付（v0.100.0，2026-11-29）**：

- host：`project-links.js` 加软链接平台探测、轻量四态（只 lstat）、迁移计划与批量执行（`apply` 缺省 false，
  定制需 `force` 且先备份，孤儿副本永不迁移，单条失败不中断整批；「中央库没有、种子库有」的副本先导入种子再转链接）；
  新增 `POST /skills/operations/migrate` 与错误码 `SKILL_SYMLINK_UNSUPPORTED`；顺带修掉 `import` 被「种子同名」守卫
  误挡的 bug（之前「从种子导入」永远 409）。
- projects：组合根注入 `skillModesOf` / `skillMigrateOf`；`skillsState` 的 `mode` 改为真实发放模式 + 逐条 `mode` + `linkError`；
  `POST /projects/operations/skills` 加 `migrate-plan` / `migrate-links` 两个动作（返回同一形状状态 + `migration`）。
- client：项目设置页显示发放模式与「批量转为链接」（计划 → 定制二次确认 → 覆盖迁移），链接条目改徽章与动作；
  技能页文件工具栏补「重命名技能」。
- 与提案的偏差：`migrate` 用单条路由 + `apply` 开关，未按动作拆两条；`copy` 按 D94 明确保留为兼容模式，不降级删除。
- 断言：host 探针第 24 节 3 项、client 探针 2 项（模式映射 / 设置页批量入口点击 / 根重命名）。
