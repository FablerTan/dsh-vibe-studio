---
status: done             # draft | approved | done | rejected
created: 2026-11-05
approved: 2026-11-05     # 用户「开工」：选路径 A + §9 默认值
scope: src/host/capabilities/projects/{controller,model}, src/index.js, src/assets/skills, src/client/capabilities/projects/**, scripts/probe-{host,client}.mjs, docs
requires: R-28
issue: 项目详情页只展示 manifest 事实与只读补齐差异，缺「这个项目现在到哪一步、下一步做什么」的统一视角；用户要求把详情升级为项目工作台：AI 维护的状态库 + 统一待办清单 + 差异子页。
---

# 0022 项目工作台（R-28）

> 关联需求：[R-28](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md) ·
> 前置提案：[0021](0021-task-panel-sidebar.md)（任务独立左栏入口，v0.18.0）· 前身：[0014](0014-project-detail-page.md)（项目详情子页，D24）·
> 读面风格先例：D16 / D20 / D24（读面加字段，不新增路由）

## 0. 结论摘要

- **路径 A（推荐）**：项目详情页升级为**项目工作台**，页内三个 tab —— 概览 / 待办 / 差异；面板座位、左栏入口、`main` key 全部不变（工作台面板内换页）。
- **状态库**：项目内 `.vibe-studio/status.json`（schema 1，AI 维护、插件只读）；由内容资产技能 `project-status` 写入，插件**永不写它**。
- **读面**：扩展既有 `GET /projects/item` 返回 `status` / `statusError` / `todos` / `todosError`；**不新增路由**（projects 仍 6 条 canonical + 4 条 alias）。
- **待办聚合归 host**：任务（就绪 / 待复核）+ 差异（`write > 0`）+ 未决决策，由 host 一处算出单一清单；client 只展示（INV-1）。
  任务读面由**装配层**注入 projects 能力（`readTasks`），能力目录之间仍零 import。
- 差异补齐从详情页正文收进「差异」tab；写盘仍只在纳管子页（INV-5 / D24 不变）。
- 版本 **v0.19.0**；实际落地后 host 探针 88 → **96** 项、client 探针 139 → **145** 项。

## 1. 背景与问题

现状（v0.18.0）：点主页项目卡进入「项目详情」子页（`PAGE_DETAIL`），内容是两块 —— manifest 元信息 + 只读补齐差异预览
（`src/client/capabilities/projects/view/detail-panel.js:130`、`model/project-detail.js:48`），数据来自
`GET /projects/item?path=`（`src/host/capabilities/projects/controller/handlers.js:66-83` → `controller/operations.js:86-105`）。

这页只有**事实**（manifest 写了什么、还缺哪些文件），没有**判断**（项目到哪一步了、下一步做什么、哪些事卡着）。
用户 2026-11-05 讨论项目工作台时提出四点需求（原文）：

1. 「添加一个项目信息整理的 skills 或者工具，**由 AI 维护一个数据库**，插件对其进行读取显示」——即项目状态的载体与写入口；
2. 加一个**统一的待办事项清单**；
3. 把**现有的差异补齐收进子页面内**；
4. 任务页面搬去左侧栏、工作台只留项目内容（已由 [R-27 / 0021](0021-task-panel-sidebar.md) 在 v0.18.0 落地）。

第 1~3 点即是本提案范围。对应缺口：

| 缺口 | 现状 | 后果 |
|---|---|---|
| 「项目现在到哪一步」无处存 | manifest 只记创建事实（`model/manifest.js:38-59`：id / displayName / template / skills / git / createdAt） | 状态只存在于会话上下文与 README 叙述里，换会话即丢；插件无法展示 |
| 待办分散在三处 | 任务在独立「任务」面板（R-27）、差异在详情页、决策在会话里 | 用户要切三个地方才知道「还剩什么」 |
| 差异占掉详情页一半版面 | `DetailDiffSection` 直接铺在正文（`detail-panel.js:41-65`） | 元信息被挤压，且每次进页都先看到一屏文件列表 |
| 插件不能替 AI 判断项目状态 | R-A / INV-1：业务结论只有一处实现源，面板只展示 | 状态**必须**由 AI 写、插件只读，否则两套真相必然漂移 |

**为什么用「项目内 JSON + 技能」而不是插件自带表单**：项目状态是**项目的事实**，应该跟着项目走（可提交 git、
团队可见、换机不丢、可 review 变更），与 manifest 同层同域；插件只读则不存在并发写与权限问题；AI 维护的写入口
放在技能里，插件不承担「编辑状态」的 UI 与校验。

## 2. 目标与非目标

**目标**：

- 项目详情页升级为**项目工作台**，页内三个 tab：
  - **概览**：左「项目状态（AI 维护的状态库）」+ 右「插件事实（manifest 元信息）」，两块各自标注来源；
    状态块显示 阶段 / 健康度 / 摘要 / 当前焦点 / 下一步 / 风险 / 待决决策 / 更新于 + 新鲜度提示；
  - **待办**：host 算出的**单一待办清单**（任务就绪 / 待复核 + 差异待补 + 未决决策），每项标来源与去处；
  - **差异**：沿用现有只读补齐预览（文件列表 + 摘要）与「去纳管子页补齐」。
- 状态库 `.vibe-studio/status.json`（schema 1）+ 内容资产技能 `project-status`（随创建 / 纳管复制进项目）；
  插件**只读**，缺文件 / 坏文件 / 缺技能都降级，不阻断元信息与差异。
- 读面：扩展 `GET /projects/item` 的响应（`status` / `statusError` / `todos` / `todosError`），**不新增路由**（D16 / D20 / D24 风格）。
- 待办口径只有 host 一份实现（`model/todos.js` 纯函数 + 装配层注入的任务读面），面板不重算。
- 不新增座位、不改任务契约、不改任务存储、不改派单：任务看板仍是独立的左栏入口（D29）。

**非目标**：

- **不做面板内编辑状态库**（表单写回 status.json）——写入口只有 AI / 技能；插件内编辑要新增写接口、revision 冲突与两套校验，另案。
- 不在主页卡片上显示项目状态（列表仍是最便宜的 `GET /projects`，不为 N 个项目各读一次状态文件）。
- 不做项目工作台里的任务看板 / 任务列（任务独立面板，D29）；不做跨面板跳转按钮（无 `ctx.layout`，另案）。
- 不新增 `project_status` agent 工具（R-13 另案；工具落地时复用同一 `model/status.js`）。
- 不做状态库的团队同步 / 权限 / 冲突合并（JSON 进 git，冲突按文件合并，属项目自己的事）。
- 不批量改写已有项目 manifest / 不自动补装技能（老项目由工作台引导到纳管子页勾选补齐）。
- 不做 R-23 外部监测、R-24 素材库、R-25 网关。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | **是（关键）** | 状态库的形状校验只在 host `model/status.js` 一处；技能 `project-status` 只**描述契约**（与 manifest 同模式：模板生成、host 校验），不携带校验器；待办口径只在 host `model/todos.js` 一处，client 不重算 |
| INV-2 双半身单向契约 | 是（增量） | client 只经 HTTP 读 host；host 只经 `ctx` + `node:`；host 新增的依赖只是「装配层注入的 tasks 读函数」，不是 client 侧直连 |
| INV-3 永不 crash boot | 是 | 状态库缺失 → `status: null`（不报错）；坏 JSON / 不支持版本 → `statusError`（整份不展示，其余照常）；任务读面缺失 → `todosError` + 无任务项；全部解析 try/catch，不抛到路由层之外 |
| INV-4 零外部运行时依赖 | 否 | 无新依赖；仍是 `node:fs` 读文件 + JSON |
| INV-5 副作用只在用户点击后 | 否（插件侧） | 本提案**不新增任何插件写盘**；状态库由 AI 会话按用户指令写（插件外部行为），差异写盘仍只在纳管子页确认后发生 |
| INV-6 长任务不阻塞 | 否 | 不新增 job；全部是打开页面时的同步短读（`GET /projects/item`） |
| INV-7 面板与工具共用 operation 层 | 是（预留） | 状态读取放在 projects 能力的 model 层，将来 `project_status` 工具直接复用，不复制解析 |
| INV-8 文档与代码同变更 | 是 | 实施时同步 README / AGENTS / mainline（新决策 D30）/ roadmap / changes 索引 / assets 技能 README / 探针计数 |
| INV-9 先提案后代码 | 是 | 本提案即其产物；选路 + 明确「开始实施」后才动代码 |
| INV-10 项目清单只有一个锚点 | **是（关键）** | `vibe-studio.json` 仍是唯一「是否被管理」的判定依据；`.vibe-studio/status.json` **不参与**清单判定、**不复制** manifest 字段（id / displayName / template / skills / git 只从 manifest 读）；状态缺失 / 损坏不会让项目从清单消失 |
| D16 / D20 / D24 读面加字段不新增路由 | 是 | `GET /projects/item` 增量字段；路由集合不变（projects 6 + alias 4、tasks 9） |
| D22 设计令牌 | 是 | tab / 状态块 / 待办行只用 `vibe-*` 类名与 `--dsw-*` 令牌，不写死颜色，不引第三方 CSS / 图标包 |
| D26 能力纵切 / kernel 不 import 能力 | 是 | projects 不 import tasks 目录；任务读面经**组合根**注入（`src/index.js`），记录为新决策 D30 |
| D27 任务数据归属本机库 | 否 | 任务库位置 / 域 / 可重建口径不变；工作台只读、不写任务 |
| D29 两个面板 / 工作台只留项目页 | 是 | 座位与能力 `panel` 归属不变；工作台面板内页面从「详情」升级为「工作台」 |
| 红线 R-A ~ R-K | 无 | 不复制脚手架规则（R-A：校验只在 host）；client 不读写文件（R-B）；不引依赖（R-C）；无后台静默写盘（R-D：状态库由 AI 显式写）；不堆入口（R-E：`app.js` 只接线）；不做大重构（R-I）；不自行重启 DSH（R-J，交付说明注明）；不在文档里再写一份校验规则（R-K：技能只描述契约） |

## 4. 实现路径调研

### 4.1 现状事实（证据）

- 详情读面：`GET /projects/item?path=` 返回 `inspectProject` 的结果 + `plan`（adopt 差异计划）+ `warning`
  （`controller/operations.js:86-105`）；client 归一化在 `model/project-detail.js:48`。
- 详情页只读、不写盘（D24）；补写盘走纳管子页的「确认补齐」。
- 任务列表支持按项目过滤：`GET /tasks?project=<绝对路径>`（`src/host/capabilities/tasks/controller/handlers.js:58-71`），
  返回含 `statusGroup` / `dispatch` 的任务对象；tasks 能力与 projects 能力互不 import。
- 技能是内容资产：`src/assets/skills/<id>/SKILL.md` + `catalog.json`（声明适用模板），按模板 `template.json` 的
  `skills.dir` 复制（`model/skills.js:143-174`、`model/plan.js:265-292`）；纳管时 `installSkills` = 已有 manifest.skills + 本次勾选
  （`model/plan.js:216-241`），因此**老项目可以通过纳管子页补装技能**（manifest 默认不合并，给出 warning）。
- 组合根可以自由装配能力依赖：`src/index.js:133-158` 逐个 `createXxxCapability` 并注册描述符；
  tasks 已由组合根注入 `storage` / `config` / `ctx`，projects 由组合根注入 `jobs` / `recentStore` / `sessionControllerOf`。
- 宿主 `main` 只渲染激活面板，切走再回来组件重挂（D29 已记录的取舍）——本提案不新增跨面板状态。

### 4.2 路径对比

| 路径 | 状态数据从哪来 / 在哪聚合 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）** | 状态库放**项目内** `.vibe-studio/status.json`；host 在 `GET /projects/item` 里**增量返回** `status` / `statusError` / `todos` / `todosError`；待办由 host `model/todos.js` 一处聚合（任务读面由组合根注入 `readTasks`） | host：1 个新 model + `operations.project` 合并 + `index.js` 装配；client：详情页改工作台、model 加归一化；assets：1 个技能 + catalog | 中：host 出现「projects 依赖 tasks 只读面」的纵向依赖（经组合根注入、可降级）；响应变大（有上限）；探针需扩约 12 项 | **采用** |
| B | 状态库同样放项目内；**新增** canonical 路由 `GET /projects/status?path=`；待办由 **client** 读两次（item + `GET /tasks?project=`）后聚合 | host：新 model + 新路由 + 描述符 + 探针路由表变化；client：新 model + 聚合逻辑 | 中：路由集合 6 → 7，破坏 D16 / D20 / D24 的「读面加字段」取舍；待办口径落在 client，将来 `project_status` 工具要再写一份（INV-1 张力）；详情页要发两次请求、两个 loading 态 | 不采用（契约更碎、两套口径） |
| C | 状态库放**本机存储** `<DSH_HOME>/storages/dsh-vibe-studio/projects/<id>/status.json`（其余同 A） | host 多一套目录 / 清理逻辑，读面同 A | 中：状态不随项目走、不进 git、换机 / 团队不可见；与「项目的事实」矛盾；还要处理 id 冲突与项目迁移 | 不采用（数据归属错位） |
| D | 只升级详情页视觉（状态卡 + 元信息 + 差异仍在页内），不做待办 tab | 仅 client | 小：不满足用户「统一待办清单」（需求 2） | 不采用（范围不足） |

> 另一条被排除的路径：**插件内编辑状态库**（面板表单写回 + revision 冲突处理）。它会引入第二套写入口与第二套校验，
> 且与用户「由 AI 维护」的诉求相反 → 列入 §2 非目标，需要时另开提案。

### 4.3 路径 A 设计要点

#### (1) 状态库契约（`.vibe-studio/status.json`，schema 1）

| 字段 | 类型 | 必填 | 说明 / 上限 |
|---|---|---|---|
| `schema` | number | 是 | 固定 `1`；读到更高版本 → `statusError`（只读展示、不猜语义，与 manifest 同策略） |
| `revision` | number | 否（缺省 0） | 正整数，AI 每次**整份重写**时 +1；面板展示用 |
| `updatedAt` | string | 是 | ISO 8601（UTC）；面板据此显示「更新于」与新鲜度提示 |
| `stage` | string | 否 | 自由短文本 ≤ 40 字（如 planning / building / reviewing / shipped）；不做枚举校验 |
| `health` | string | 否 | `ok` / `attention` / `blocked`（其他值按 unknown 展示） |
| `summary` | string | 是 | 一句话现状 ≤ 200 字；面板按 2 行截断展示 |
| `focus` | string | 否 | 当前正在做的一件事 ≤ 120 字 |
| `next` | string[] | 否 | 下一步，最多 10 条，每条 ≤ 120 字；超出截断 |
| `risks` | 对象数组 | 否 | 每项 `text` + `level`（low / medium / high，缺省 medium）；最多 10 条 |
| `decisions` | 对象数组 | 否 | 每项 `id`（缺省用下标）+ `text` + `status`（open / decided）；最多 10 条；`open` 的进待办 |
| 未知字段 | 任意 | — | host 解析时**丢弃**（只取上表字段）：状态库可以自由演进，但面板只展示契约内字段 |

**不放进状态库的东西**（写进技能纪律 + 文档）：manifest 已有的事实（id / displayName / template / skills / git）、
任务状态（属任务库，D27）、文件清单与差异（属 host 引擎）、任何密钥 / token / 个人信息。

#### (2) 读取与校验（host）

- 新文件 `src/host/capabilities/projects/model/status.js`：`statusPathOf(dir)` → `<dir>/.vibe-studio/status.json`；
  `readProjectStatus(dir)` → `{ status, statusError }`，永不抛：
  - 文件不存在（ENOENT）→ `{ status: null, statusError: '' }`（「未初始化」，不是错误）；
  - 非 JSON / 非对象 / `schema !== 1` / `updatedAt` 不可解析 → `statusError`（整份不展示，面板给一行提示 + 重建引导）；
  - 单字段形状不对 → 逐字段归一化（坏数组项丢弃、字符串 trim + 截断），**不因此整份失败**。
- `model/plan.js` / `model/manifest.js` 不动：状态库不参与计划，也不参与 managed 判定（INV-10）。

#### (3) 读面（`GET /projects/item` 增量字段）

```json
{
  "path": "/abs/project", "dirName": "my-plugin", "managed": true, "manifest": { "...": "..." },
  "plan": { "...": "..." },
  "status": { "schema": 1, "revision": 3, "updatedAt": "2026-11-05T09:30:00.000Z", "stage": "building",
              "health": "ok", "summary": "...", "focus": "...", "next": ["..."], "risks": [], "decisions": [] },
  "statusError": "",
  "todos": { "items": [ { "id": "task:t_1", "kind": "task", "title": "...", "statusGroup": "review" },
                        { "id": "diff", "kind": "diff", "write": 2 },
                        { "id": "decision:d1", "kind": "decision", "text": "..." } ],
             "counts": { "review": 1, "ready": 0, "decision": 1, "diff": 1 } },
  "todosError": ""
}
```

- `status` / `todos` 为 null 表示「没有」；`statusError` / `todosError` 非空表示「有但读不出来」，两者互斥使用。
- 新增字段是附加的：v0.18 客户端不认也不会坏（前向兼容）。
- `GET /projects`（列表）**不变**：主页卡片不为每个项目读状态文件（见 §2 非目标）。

#### (4) 待办聚合口径（host `model/todos.js`，单一实现源）

| 来源 | 纳入条件 | 条目 | 去处 |
|---|---|---|---|
| 任务 | `statusGroup === 'review'` | `{id:'task:<id>', kind:'task', title, statusGroup:'review'}` | 「任务」面板（待复核列） |
| 任务 | `statusGroup === 'ready'` | 同上，statusGroup 为 ready | 「任务」面板（就绪列，可派单） |
| 决策 | 状态库 `decisions[].status === 'open'` | `{id:'decision:<id>', kind:'decision', text}` | 让 DSH 决定后写回状态库 |
| 差异 | adopt 计划 `write > 0` | `{id:'diff', kind:'diff', write}` | 「差异」tab → 纳管子页补齐 |

- 排序固定：待复核 → 就绪 → 决策 → 差异（先人工验收，再派活，再决策，最后补文件）。
- 任务读面缺失 / 读失败 → 只缺任务项，`todosError` 给原因；差异与决策照常（INV-3）。
- 只读：不做「点击即改状态」，待办项只带文案与去向提示。

#### (5) 技能 `project-status`（内容资产）

- 位置：`src/assets/skills/project-status/SKILL.md`（单文件技能，无脚本）；`catalog.json` 加一条，
  `templates: ["dsh-plugin", "obsidian-plugin"]`（状态库与模板无关）。
- `SKILL.md` 的职责（只描述流程与契约，不写校验器）：
  1. **何时写**：用户要求「更新项目状态」、完成一个阶段 / 一次交付、或收尾会话时；不做无变化重写；
  2. **怎么写**：先读现有 `status.json` → 整份重写（revision + 1、`updatedAt` 取当前时间）→ 保持字段契约；
  3. **写什么**：摘要 / 阶段 / 健康度 / 当前焦点 / 下一步 / 风险 / 待决决策；只写「判断」，不抄 manifest 事实、不抄任务列表；
  4. **不写什么**：密钥、个人信息、文件清单、任务状态；
  5. **坏了怎么办**：文件非法时按契约整份重建，并在摘要里说明「已重建」。
- 创建页默认勾选 `project-status`（新项目开箱即有状态库入口）；纳管页默认不勾（不改已有 manifest）。
  若目标项目缺该技能，工作台概览给提示 + 「去纳管子页补齐（已预选技能）」——复用现有 `goAdoptFor` 通道，
  新增一个 `adopt.prefill({ path, skills })` 小方法（只预填表单，不写盘）。

#### (6) 工作台 UI（页面内三 tab，不新增座位）

```
+--------------------------------------------------------------+
| 返回看板        项目工作台                     [刷新]        |
| <displayName>（<id>）  [就绪]  路径: /abs/project             |
+--------------------------------------------------------------+
| [概览] [待办 3] [差异 2]            <- tabs（页内 useState）  |
+--------------------------------------------------------------+
| 概览:                                                        |
|  +---------------------------+  +-------------------------+  |
|  | 项目状态（AI 维护）        |  | 插件事实（manifest）     |  |
|  | 阶段 / 健康度 / 更新于     |  | id / 名称 / 模板 / 路径  |  |
|  | 摘要（2 行）               |  | 创建时间 / 技能 / git    |  |
|  | 当前焦点 / 下一步 / 风险   |  | manifest 版本            |  |
|  | 待决决策 / 新鲜度提示      |  +-------------------------+  |
|  +---------------------------+                               |
| 待办: 清单（每项带来源徽标 + 去向提示）+ 空态                |
| 差异: 现有只读补齐预览 + 「去纳管子页补齐」                   |
+--------------------------------------------------------------+
```

- tab 状态是页内 `useState`，不持久化；切换项目（path 变化）回到「概览」（effect 监听 `detail.path`）。
- tab 计数：待办取 `todos.items.length`，差异取 plan 的 `write` 数；为 0 时仍显示 tab、内容给空态。
- 状态块：health 映射为徽标（ok 绿 / attention 琥珀 / blocked 红 / 未知灰）；`updatedAt` 显示相对时间；
  **新鲜度提示**：`status.updatedAt` 早于 `manifest.createdAt` → 「早于项目创建，可能不是最新的」；不做真假判断。
- 降级矩阵：

  | 情形 | 概览 | 待办 | 差异 |
  |---|---|---|---|
  | 状态库缺失 | 状态块显示「未初始化」+ 如何让 DSH 初始化 | 任务 + 差异照常 | 照常 |
  | 状态库损坏 | 状态块显示 `statusError` + 「让 DSH 重建」 | 决策项缺失，其余照常 | 照常 |
  | 缺 `project-status` 技能 | 状态块加「技能未安装」提示 + 补齐入口 | 同上 | 差异里已包含技能文件（write > 0） |
  | 任务读面不可用 | 照常 | `todosError` 一行提示，无任务项 | 照常 |
  | 读详情失败 | 整页错误态 + 重试（沿用现有 ErrorBox） | 同左 | 同左 |

- 样式：新增 `vibe-workspace` 样式块（并入 projects 现有 `registerStyleBlock`，或新开一块），
  tab 复用 `vibe-capnav` 的视觉语言但用独立类名（避免把「能力导航」语义套到页内 tab 上）；全部走 D22 令牌。

#### (7) 命名与页面 id

- 页面 id `detail` → **`workspace`**（`PAGE_WORKSPACE`）：这页已经不是「详情」而是工作台；id 是内部约定（探针 / 组合根），改名成本小。
- 组件 `DetailPanel` → `WorkspacePanel`，文件 `view/detail-panel.js` → `view/workspace-panel.js`；
  `useProjectDetail` / `fetchProjectDetail` 保留（同一读面，只是多了两个字段）。
- `openProject` → `openWorkspace`（组合根内部函数名，行为不变：设置选中路径 + 切页）。

#### (8) 明确不做（边界）

- 不新增 `sidebar.panellist` / `main` 座位，不改能力 `panel` 归属（D29 不变）。
- 不改任务契约、任务存储、派单、任务面板；工作台只**读**任务。
- 不在工作台内提供写盘按钮（除既有「去纳管子页补齐」的页面跳转）。
- 不改 `GET /projects` 的响应。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/projects/model/status.js`（新） | `statusPathOf` / `readProjectStatus`：只读解析 + 逐字段归一化 + `statusError`；永不抛 |
| `src/host/capabilities/projects/model/todos.js`（新） | `buildProjectTodos({ status, plan, taskList })` 纯函数：清单 + counts + 固定排序；任务读面缺失时只缺任务项 |
| `src/host/capabilities/projects/controller/operations.js` | `project()` 合并 `status` / `statusError` / `todos` / `todosError`；新增可选依赖 `readTasks` |
| `src/host/capabilities/projects/index.js` | 透传 `readTasks` 依赖（描述符 / 路由不变） |
| `src/index.js` | 先建 tasks、再建 projects，把 `(query) => tasks.operations.list(query)` 作为 `readTasks` 注入；tasks 创建失败则 projects 无该依赖（降级） |
| `src/assets/skills/project-status/SKILL.md`（新） | 状态库契约与写入纪律（流程 + 字段 + 禁止项），不含校验器 |
| `src/assets/skills/catalog.json` | 新增 `project-status`（`templates: ["dsh-plugin", "obsidian-plugin"]`） |
| `src/assets/skills/README.md` | 区分内置资产与 vendor，新增技能说明一行 |
| `src/client/capabilities/projects/model/project-status.js`（新） | 归一化 `status` / `todos` 的展示口径（健康度徽标、相对时间、截断），**不重算待办** |
| `src/client/capabilities/projects/model/project-detail.js` | `normalizeProjectDetail` 带上 `status` / `statusError` / `todos` / `todosError` |
| `src/client/capabilities/projects/constants.js` | `PAGE_DETAIL` → `PAGE_WORKSPACE = 'workspace'` |
| `src/client/capabilities/projects/view/workspace-panel.js`（新，替 `detail-panel.js`） | 页头 + tabs（概览 / 待办 / 差异）+ 状态块 + 元信息块 + 待办清单 + 差异区（沿用 `DetailDiffSection` 的内容） |
| `src/client/capabilities/projects/view/detail-panel.js` | 删除（内容迁入 `workspace-panel.js`） |
| `src/client/capabilities/projects/view/theme.js` | 新增 workspace / tab / 状态块 / 待办行样式（D22 令牌） |
| `src/client/capabilities/projects/pages.js` | 注册 `PAGE_WORKSPACE` → `WorkspacePanel` |
| `src/client/capabilities/projects/viewmodel/use-adopt-wizard.js` | 新增 `prefill({ path, skills })`（只预填表单，供工作台「补齐技能」用） |
| `src/client/app.js` | `openProject` → `openWorkspace`；引用 `PAGE_WORKSPACE`；`__internals` 导出新组件 / 函数 |
| `scripts/build-client.mjs` | `SOURCES` 增删对应文件（加 `model/project-status.js` / `view/workspace-panel.js`，去 `view/detail-panel.js`） |
| `scripts/probe-host.mjs` | 状态库：缺失 / 合法 / 坏 JSON / 不支持 schema / 超长数组截断 / 未知字段丢弃；待办：有 `readTasks` / 无 `readTasks` / 任务读失败降级 / 差异为 0 与大于 0 / 决策 open 与 decided；路由集合仍 6 + 4 / 9 不变 |
| `scripts/probe-client.mjs` | 工作台渲染与 tab 切换；状态块三态；待办清单 / 空态 / 来源徽标 / counts；差异 tab 沿用断言；`pageIds` 改 `workspace`；缺技能提示；断言计数更新 |
| `README.md` / `AGENTS.md` / `docs/mainline.md`（D30）/ `docs/capability-architecture.md` / `docs/product-vision.md` / `docs/structure.md` / `docs/roadmap.md` / `docs/changes/README.md` | 实施时同一变更同步（版本 v0.19.0、状态库与技能契约、探针计数、R-28 状态） |

## 6. 行为变化

- 点主页项目卡进入的是**项目工作台**（原「项目详情」）：页头 + 三个 tab（概览 / 待办 / 差异）。
- 概览：左「项目状态（AI 维护）」+ 右「插件事实（manifest）」；状态库缺 / 坏 / 无技能时各自给可读降级，不白屏。
- 待办：host 算出的单一清单（待复核 / 就绪 / 未决决策 / 差异待补），带来源徽标与去处提示；空态有说明。
- 差异：从正文收进 tab，内容与「去纳管子页补齐」行为不变（不写盘）。
- 新增内容资产技能 `project-status`：创建页默认勾选；纳管页可选（老项目可在工作台引导下补齐）。
- host 读面：`GET /projects/item` 多四个字段；路由集合、任务契约、任务存储、派单行为、主页清单全部不变。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 状态库被 AI 写成别的形状 | 面板只显示 `statusError`，概览缺状态块 | 只读降级；技能里写明契约与「坏则重建」；不改代码即可修数据 |
| 状态库与真实进度不一致（AI 写得旧） | 用户误判进度 | 展示 `updatedAt` + 新鲜度提示；「AI 叙述」与「插件事实」分栏并标来源；技能要求阶段变化即更新 |
| 待办口径与任务面板不一致 | 用户看到两处数字不同 | 待办是 host 单一实现（`model/todos.js`），任务面板仍是任务库真身；工作台只读、不写状态 |
| host 出现 projects → tasks 读面依赖 | 装配顺序 / 降级遗漏 | 只经组合根注入、依赖可选（缺则 `todosError`）；探针覆盖有 / 无两种情况；不建 import |
| `GET /projects/item` 响应变大 / 变慢 | 打开工作台变慢 | 字段有上限（数组 ≤ 10、字符串截断）；只多读两个小文件；必要时加 `withTodos=0` 参数（实施时按需） |
| 老项目没有 `project-status` 技能 | 状态库无处生成 | 概览给「技能未安装」提示 + 纳管子页补齐入口（差异里也会体现 write > 0） |
| 状态库进 git 且含敏感信息 | 泄露 | 技能禁止写密钥 / 个人信息；面板只展示契约字段；是否提交由项目自行决定（不自动改 .gitignore） |
| 页面 id 改名影响探针 / 组合根 | 自动化红 | 已列入改动清单，探针同步断言；只影响内部 id |

回滚 = 还原单个提交；无存储迁移、无路由变更、无任务数据变更。已写出的 `.vibe-studio/status.json` 是普通文件，回滚后不影响项目运行。

## 8. 验证

**自动化**（`pnpm check` 全绿）：

- host 探针 88 → 约 100 项，新增：
  1. `readProjectStatus`：文件缺失 → `status: null` + `statusError: ''`；
  2. 合法状态库 → 字段归一化（截断 / 坏数组项丢弃 / 未知字段丢弃）；
  3. 坏 JSON / 非对象 / `schema: 2` / `updatedAt` 非法 → `statusError` 非空且不抛；
  4. `GET /projects/item` 响应含 `status` / `statusError` / `todos` / `todosError`；
  5. 待办：review + ready 任务 + 差异 write > 0 + decisions.open → 条目与 counts、固定排序；
  6. 无 `readTasks` → 只有差异 / 决策项且 `todosError` 非空；`readTasks` 抛错 → 同左；
  7. 差异 write 为 0 → 无 diff 项；decisions 全 decided → 无决策项；
  8. 路由集合不变（projects 6 canonical + 4 alias、tasks 9）；alias parity 仍通过。
- client 探针 139 → 约 150 项，新增：
  1. `pageIds()` 含 `workspace`、不含 `detail`；
  2. 工作台渲染：页头 + 三个 tab + 默认「概览」；切 tab 后内容切换（`data-vibe-workspace-tab`）；
  3. 状态块三态：有状态（阶段 / 健康度 / 摘要 / 更新于）、未初始化、`statusError`；
  4. 待办：条目渲染、来源徽标、counts、空态、`todosError` 提示；
  5. 差异 tab：沿用原详情页断言（plan 为 null 时显示 warning、write 断言）；
  6. 缺技能提示与「去纳管子页补齐」预填路径 + 技能；
  7. 读失败态 + 重试（沿用既有 ErrorBox 断言口径）。
- `node scripts/build-client.mjs --check` 一致；`check-docs` 通过（文档同变更）。

**实机（用户重启该 profile 的 GUI 后）**：

1. 对一个已被管理的项目点卡片 → 进「项目工作台」；页头显示名称 / id / 路径 / 状态徽标。
2. 概览：右侧 manifest 事实与 v0.18.0 详情页一致；左侧状态块在无 `.vibe-studio/status.json` 时显示「未初始化」。
3. 在项目里让 DSH 用 `project-status` 技能写一份状态库 → 刷新工作台：阶段 / 健康度 / 摘要 / 下一步 / 风险 / 决策出现，
   且「更新于」为刚才的时间；把 JSON 写坏 → 刷新后状态块显示错误提示，其余两块照常。
4. 待办 tab：造一条「就绪」与一条「待复核」任务（同一项目），工作台待办出现两条且待复核在前；
   任务转「已完成」后刷新，条目消失。
5. 差异 tab：内容与 v0.18.0 详情页一致；「去纳管子页补齐」仍能带路径进入纳管子页并生成预览（不写盘）。
6. 老项目（无 `project-status` 技能）：概览出现「技能未安装」提示，点补齐入口 → 纳管子页已预选该技能，
   生成的差异计划里含技能文件。
7. 切到「任务」面板再切回：工作台回到「概览」（页内状态不持久化，已知）；无报错。

**验收标准**：上述步骤逐条通过；`pnpm check` 全绿（host / client 断言数按实施记录）；
`GET /tasks`、任务 CRUD、派单、主页清单、左栏两个入口行为与 v0.18.0 一致。

## 9. 需要你拍板

- [ ] 实现路径：**A（推荐）** / B（新路由 + 客户端聚合）/ C（状态库放本机存储）/ D（只升级详情页视觉）。
- [ ] 状态库位置与名字：`.vibe-studio/status.json`（默认）。是否接受它进 git（默认：是，由项目自行决定是否 ignore）。
- [ ] 技能 id `project-status`、创建页**默认勾选**（默认是）；纳管页默认不勾、由工作台引导补齐（默认是）。
- [ ] 页面 id `detail` → `workspace` 改名（默认改名）；不改名时组件仍叫 `WorkspacePanel`。
- [ ] tab 顺序：概览 / 待办 / 差异（默认）；默认落地 tab = 概览（默认）。
- [ ] 待办范围：待复核 + 就绪 + 未决决策 + 差异（默认）；**不含**「进行中」任务（避免噪声，默认不含）。
- [ ] 新鲜度只做提示、不做判断（默认）：`status.updatedAt` 早于 `manifest.createdAt`，或距现在超过 14 天。
- [ ] 面板内编辑状态库：本版不做（默认不做，另案）。
- [ ] 版本：v0.19.0（默认）。

## 10. 实施记录

**2026-11-05 实施（v0.19.0）**：用户「开工」→ 按路径 A + §9 默认值落地。

> 后续修正：v0.19.1 按 [0023](0023-workspace-single-page.md) 去掉页内 tab（工作台单页 + 差异子页），
> 本文描述的「三 tab」形态已被取代；状态库、待办口径、host 读面与技能均不变。

- host：新增 `capabilities/projects/model/status.js`（`statusPathOf` / `readProjectStatus`：只读解析
  `.vibe-studio/status.json`，schema 1 校验 + 逐字段归一化 / 截断，缺文件 = `status: null`、坏文件 = `statusError`，永不抛）
  与 `model/todos.js`（`buildProjectTodos`：任务待复核 / 就绪 + 差异 + 未决决策，固定排序 + counts）；
  `controller/operations.js` 的 `project()` 合并 `status` / `statusError` / `todos` / `todosError`，新增可选依赖 `readTasks`；
  `src/index.js` 先建 tasks 再建 projects，把 `operations.list` 作为 `readTasks` 注入（缺 tasks 时待办降级）。
- 读面：`GET /projects/item` 增量返回四个字段，**不新增路由**（projects 仍 6 canonical + 4 alias、tasks 9）。
- assets：新增 `skills/project-status/SKILL.md`（状态库契约 + 写入纪律 + 不写什么），`catalog.json` 归两个模板，
  `skills/README.md` 区分内置资产与 vendor。
- client：`constants.js` `PAGE_DETAIL` → `PAGE_WORKSPACE` + `STATUS_SKILL_ID`；新增 `model/project-status.js`
  （状态库 / 待办归一化、健康度徽标、相对时间、新鲜度、待办文案、技能声明判定）；
  `model/project-detail.js` 带四个新字段；`view/detail-panel.js` → `view/workspace-panel.js`
  （页头 + 三 tab + 状态块 + manifest 事实 + 待办清单 + 差异区）；`view/theme.js` 加 workspace 样式块；
  `pages.js` 注册 `workspace`；`use-adopt-wizard.js` 新增 `prefill`；`use-create-wizard.js` 的 `reset` 支持 `defaultSkills`；
  `app.js` `openProject` → `openWorkspace`、`goAdoptFor(path, skills)`、创建页默认勾选（技能目录里有时才预选）、
  `__internals` 导出新组件 / 函数。
- 探针：host 88 → **96**（无状态库 / 合法状态库 / 超长截断 / 坏 JSON / schema 不支持 / 缺 updatedAt / 待办排序与过滤 /
  任务完成消失 / 缺 `readTasks` / 任务读面抛错）；client 139 → **145**（工作台 Model、三 tab 渲染与切换、
  状态库三态、待办清单与计数、技能补齐预填、刷新保留 tab、同项目重开保留 tab / 换项目回概览、
  plan=null 与读取失败降级、pageIds 改 `workspace`、创建页默认勾选）；`pnpm check` 全绿。
- 偏差：无（路径 A + 默认值）。实现细节说明两点：
  1. 「技能未声明」按 **manifest.skills** 判断（只读声明口径，不猜文件系统里有没有副本），
     因此入口文案是「项目里还没有 project-status 技能」，补齐时路径与技能都预选；
  2. 同一项目再次点开时保留上次的 tab（换项目才回「概览」）——比每次重置更符合「回来接着看」；
- 遗留：`.vibe-studio/status.json` 的实际内容由 AI 会话按技能写入，实机验收需要用户在项目里让 DSH 写一份；
  面板内编辑状态库仍是非目标（另案）。**实机待用户重启该 profile 的 GUI 后按 §8 验收。**

