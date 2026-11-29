---
status: approved
created: 2026-11-29
approved: 2026-11-29
scope: src/host/capabilities/projects（model / controller / routes）, src/client/capabilities/projects（model / view / theme）+ client 组合根, scripts/probe-host.mjs / probe-client.mjs, docs
requires: R-106
summary: 工作台新增「配置会话」：按资源声明（`<DSH_HOME>/vibe-studio/sessions.json`）在任意指定目录启动 DSH 会话并投递首条提示词，声明里的专属技能按需从内容资源根装配进目标项目 `.agents/skills/`；插件只实现机制，会话清单 / 提示词 / 技能正文全部落在资源层。
issue: 想在对话里改某个项目的资源（引擎参数 / 音色 / 流程 / 页面），每次都得手工开会话、口述背景、再把技能目录复制过去；把这些项目写进插件代码，又等于把资源和实现绑死。
---

# 0104 工作台「配置会话」：资源声明驱动的会话启动

> **本轮只写提案（计划模式）**：不改源码、不改运行行为。选路与前端页面稿确认之后才动代码。

> 关联需求：[R-106](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> · 资源根口径：[0103](0103-content-asset-root.md)（R-104 / D91）

## 1. 背景与问题

**现象**：工作台能纳管项目、派单任务、把标注发给当前会话，但**没有「按配置打开一条会话」的通用入口**。
于是「改一个项目的资源」只能手工做三件事：在 GUI 里新建会话、把工作目录切到资源目录、用一段固定的话把
背景 / 要改什么 / 边界讲清楚；新机器上还要把技能目录手工复制过去。

- 会话只有一个来源：`R-11` 的交接会话与 `R-26` 的派单会话都由**既有计划 / 任务**触发（[session.js:196-260](../../src/host/kernel/session.js)），
  没有「按声明直接开会话」的入口。client 半身只能经 `uiWorkspace.openSession(sessionId)` 打开**已存在**的会话，
  不能自己建会话（INV-2）。
- 技能是**项目副本**（D78）：发给某个目录的会话只认该目录 `.agents/skills/`，没有副本就看不见技能；
  上游内容层已由 `R-104` 拆到 `<DSH_HOME>/vibe-studio/`（[0103](0103-content-asset-root.md)），
  但「上游 → 目标目录」的装配还没有触发点。
- 需求里的目标目录是 `.dsh/video-studio/`（= `~/.dsh/video-studio/`，video-studio 插件的机器级状态目录）。
  把它写死进本插件代码，既违背「资源与插件剥离」，也会让本插件替另一个插件维护内容。

**影响**：想把「配置某个项目」做成日常动作，就得每次重复手工步骤；想做成固定流程，又没有既不写死内容、
又能一键复现的机制。

## 2. 目标与非目标

- 目标：
  1. 新增**资源声明**：`<contentRoot>/sessions.json`（`contentRoot` = `R-104` 的用户资源根，默认
     `<DSH_HOME>/vibe-studio/`），声明可启动的会话条目：`id` / `label` / `cwd` / `prompt` / `skills[]`。
  2. 工作台主页**动作区**新增「配置会话」入口：有声明才出现，点开列条目，点条目即在该 `cwd` 建会话并投递
     `prompt`，成功后自动跳到该会话。
  3. 声明的 `skills` 按需**从资源根装配**进 `<cwd>/.agents/skills/<id>/`（零覆盖：已有副本不碰），
     让「技能随项目、上游在资源根」这条线有触发点（复用 `R-91` 的复制实现）。
  4. 插件侧只实现**机制**：读声明、校验、建会话、装配技能。具体条目（包含 video-studio 的那条）与技能正文
     全部是用户层资源，不写进 `src/`。
  5. 坏声明 / 缺目录 / 缺会话服务都降级为可读提示或稳定错误码，不 500、不 crash boot（INV-3）。
- 非目标：
  - **不改 `dsh-video-studio` 插件**（跨仓变更另开需求）；本轮只为「在 `~/.dsh/video-studio/` 里配置资源」
    提供会话入口与技能装配，不替它读配置。
  - 不做资源文件的编辑界面（P1 声明文件由用户/会话直接编辑；「技能管理页」是 `R-105`）。
  - 不做会话预设 / 模型选择 / 自动启动 / 定时启动 / 多会话编排；`agentPreset` 字段先不加。
  - 不把配置会话混进「全部项目」（它不要求目标目录被纳管，也不写 `vibe-studio.json`）。
  - 不改 `GET /projects` / `GET /projects/item` / 既有写路由的形状。
  - 不新增运行时依赖（INV-4）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | **是** | 声明解析 / 校验 / 技能复制的口径只在 host Model 一处；client 只消费读面与 operation 结果，不在 View 里重写校验 |
| INV-2 双半身单向契约 | **是** | client 只经 `GET /projects/workbench` 与 `POST /projects/operations/session`；host 只用 `node:` + 可选 `sessionController` / `workspaceRegistry` |
| INV-3 永不 crash boot | **是** | 声明缺失 / 坏 JSON / 坏条目 → 读面 `configSessions` 为空并带说明；缺会话服务 → 条目置不可用；`apply` 仍静默 |
| INV-4 零运行时依赖 | 否 | 只用 `node:fs` / `node:path` / `node:os`（经既有 kernel） |
| INV-5 副作用只在用户点击后 | **是（需登记例外）** | 读面全程只读；只有用户点「启动」才：① 在目标 `.agents/skills/` 写技能副本（零覆盖、只动该目录下声明的 id）；② 建会话 + 投递。取消 / 失败不回溯删除已写入的副本，逐条记进回执 |
| INV-6 长任务不阻塞 | 否 | 建会话 + 复制技能都是短动作（复制有文件数上限；超时走会话桥既有 15s 预算） |
| INV-7 面板与工具共用 operation 层 | **是** | 启动动作只有 `operations.session()` 一处；将来若加 agent 工具直接复用它 |
| INV-8 文档与代码同变更 | **是** | 同变更需更新：`README`（用法 + 版本历史）、`AGENTS.md` 目录表、`docs/structure.md`（能力内新增 model）、`docs/decisions.md`（追加决策）、`docs/plugin-config.md`（`assetsRoot` 指向的资源根多了 `sessions.json`）、新增 `docs/config-sessions.md` 并登记索引 |
| INV-9 先提案后代码 | 是 | 本提案即为其产物 |
| 红线 R-A ~ R-J | 无 | 不复制校验规则、不新增依赖、不静默写用户目录（写盘点 = 用户点击） |

## 4. 实现路径调研（≥ 2 条，先问用户选哪条）

三条路径的差别在**声明放哪**与**目标目录要不要被纳管**：

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）** | 声明放用户资源根：`<contentRoot>/sessions.json`；工作台读面带 `configSessions`，新写路由 `POST /projects/operations/session` 建会话 + 装配技能；目标目录**不必**是受管项目 | host：新 `model/config-sessions.js` + operations / handlers / index 各一处；client：workbench 归一 + 动作区按钮 + 一个弹层；探针两侧；文档 1 新 4 改 | 中：多一个声明文件与一条写路由；但资源与插件彻底分离（符合 R-104 方向），目标目录保持「只是资源目录」 | **推荐** |
| B | 目标目录**纳管**：给 `~/.dsh/video-studio/` 写 `vibe-studio.json`，技能走现有「设置 → 技能」安装；新增项目行动作「配置会话」，提示词取项目内 `.vibe-studio/session.md` | host：沿用 `inspectProject` + 新动作；client：项目行 / 详情加按钮；无需新声明文件格式 | 少一个文件格式，但目标目录会进「全部项目」、被扫描发现逻辑接管，且提示词 / 技能 / 项目身份三份配置分散；纳管是**写盘**，与「配置层独立」相反 | 备选 |
| C | 声明放插件 Config：`config.configSessions`（JSON 字符串）或单字段 | host：`kernel/config.js` 加键 + 解析；client 同 A | 不用新文件，但长提示词塞进设置表单、多条目难维护，且配置随 profile 走、换机器要重填；与 D91「内容层在 DSH_HOME」方向相反 | 不推荐 |

> **选 A 后先做 2.2 前端**：动作区按钮 + 条目弹层要按 [`.vibe-studio/sketch/`](../../.vibe-studio/sketch/) 的 `ui-html/v1`
> 出页面稿（含空态 / 读取失败 / 不可用条目三种状态），你在画布写旁注确认后才进入实现。
> **写完这段就停下来等你选路**，不默认选 A 开工。

## 5. 改动清单

> 路径 A 为基准；选 B / C 时本表按 §4 对应列改写。

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/projects/model/config-sessions.js`（新） | 读 `<contentRoot>/sessions.json`（缺文件 = 空清单，不算错）；校验：`id` kebab-case 且唯一、`cwd` 绝对路径、`prompt` 非空字符串、`skills` 为 kebab-case 数组；坏条目跳过并记原因；`cwd` 不存在 → 条目 `available:false` + `reason:'CWD_MISSING'` |
| `src/host/capabilities/projects/controller/operations.js` | `workbench()` 增 `configSessions` / `configSessionsError`；新增 `session({ id })`：找条目 → 装配技能（`installSkill` 零覆盖，已存在跳过）→ `createSessionBridge().createAndPrompt({ cwd, text })` → `{ sessionId, cwd, skills, delivered }` |
| `src/host/capabilities/projects/controller/handlers.js` | 新增 `session` handler（`readJsonBody` + 统一信封） |
| `src/host/capabilities/projects/index.js` | 路由 `POST /operations/session`；`PROJECT_ERROR_STATUS` 增 `CONFIG_SESSION_NOT_FOUND` / `CONFIG_SESSION_CWD_MISSING` / `CONFIG_SESSION_UNAVAILABLE` / `CONFIG_SESSION_INVALID` |
| `src/host/capabilities/projects/model/skills.js` / `skill-ops.js` | 不改语义；如 `installSkill` 的 `SKILL_EXISTS` 分支不便复用，则在 `config-sessions.js` 里做「存在即跳过」的判断后调用 |
| `src/client/capabilities/projects/model/workbench.js` | 归一 `configSessions`（坏条目跳过）与 `configSessionsError` |
| `src/client/capabilities/projects/model/config-sessions.js`（新） | 启动请求与回执归一（`sessionId` / `cwd` / `skills` / `delivered`） |
| `src/client/capabilities/projects/view/workbench-panel.js` | 动作区「配置会话」按钮（`configSessions.length === 0` 不渲染） |
| `src/client/capabilities/projects/view/config-sessions-panel.js`（新） | 条目弹层：label / cwd / 技能数 / 可用性 + 每行「启动会话」；忙碌与错误态 |
| `src/client/capabilities/projects/view/theme.js` + `pages.js` | 弹层样式块 + 页面注册 |
| `src/client/app.js` | overlay 分派 + `onStartConfigSession`（成功后 `openSessionNow(sessionId)`） |
| `scripts/probe-host.mjs` / `scripts/probe-client.mjs` | 断言：读面（缺文件 / 坏 JSON / 坏条目 / 缺目录）、启动（装配技能零覆盖 + 建会话 + 投递）、错误码、客户端归一与交互 |
| `docs/config-sessions.md`（新） | 资源格式、默认路径、`assetsRoot` 的影响、与 R-104 / D78 的关系、示例（video-studio 条目） |
| `README.md` · `AGENTS.md` · `docs/structure.md` · `docs/plugin-config.md` · `docs/decisions.md` · `docs/roadmap.md` | 用法 / 目录表 / 结构 / 资源根说明 / 决策追加 / 需求状态 |
| `docs/modules/units/*.json` | 两个新 JS 文件的台账单元（`build-modules --check` 要求全覆盖） |

**资源交付物（不进仓库）**：`<DSH_HOME>/vibe-studio/sessions.json` + `<DSH_HOME>/vibe-studio/skills/video-studio-config/`
（技能正文由本轮一并起草，落用户资源根；目标 `<cwd>/.agents/skills/` 的副本由启动动作装配）。

## 6. 行为变化

| 场景 | 今天 | 之后 |
|---|---|---|
| 资源根没有 `sessions.json` | — | 工作台动作区不出现「配置会话」，读面 `configSessions: []`，与升级前**逐项一致** |
| 有声明 | — | 动作区出现入口；弹层列条目（label / cwd / 技能 / 可用性） |
| 点「启动会话」 | — | 装配声明的技能副本（零覆盖）→ 在 `cwd` 建 DSH 会话 → 投递 `prompt` → 自动打开会话；回执带 `sessionId` 与技能装配结果 |
| `cwd` 不存在 / 不是目录 | — | 条目不可用（`CWD_MISSING`），按钮禁用；不建目录、不建会话 |
| 声明坏 JSON | — | 读面给 `configSessionsError`，其余块正常；启动路由返回 `CONFIG_SESSION_INVALID` |
| 缺会话服务 | — | 条目仍列出但不可启动，提示原因（`SESSION_UNAVAILABLE`） |

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 启动时自动写技能副本，用户没预期 | 目标目录多出 `.agents/skills/<id>/` | 零覆盖、只碰声明的 id、只在该目录下；回执逐条列明；手动删目录即可复原 |
| 声明里 `cwd` 指向任意绝对路径 | 误在项目外建会话 / 写技能 | 只认声明文件里的条目（用户自己写的）；启动前校验目录存在；不跟随符号链接（复用 `installSkill` 的落点校验） |
| 坏声明拖垮工作台 | 主页 500 | 解析全程 catch，坏条目跳过；探针覆盖 |
| 技能正文随资源根变更，副本过期 | 会话看到旧技能 | P1 不改已存在副本（零覆盖）；「更新 / 同步」属 `R-105`；文档写明「删副本再启动即刷新」 |
| 资源根被指到团队仓 | 启动会从那里复制技能 | 文档写明；`assetsRoot` 本就只认绝对路径 |
| 与 `R-105`（技能管理页）语义重叠 | 两套写动作 | 本提案只做「启动时按需装配」，浏览 / 同步 / 冲突提示仍归 `R-105` |

回滚 = 撤掉 `sessions.json` 的读取接入与 `POST /projects/operations/session` + 客户端入口；用户资源文件留着无害。

## 8. 验证

自动化：

- `pnpm check` 全绿（拼装 + 语法 + 双探针 + 文档闸门 + 台账 + 检索自测）。
- host 探针新增断言：缺声明 → `configSessions: []`；坏 JSON → 空清单 + 说明；坏条目跳过、好条目保留；
  `cwd` 不存在 → `available:false`；启动 → 目标目录出现技能副本、已存在副本不覆盖、回执带 `sessionId`；
  未声明 id → `CONFIG_SESSION_NOT_FOUND`；缺会话服务 → `SESSION_UNAVAILABLE`。
- client 探针新增断言：读面归一（坏条目跳过）、动作区按钮的出现 / 隐藏条件、启动请求形状、
  成功回调 `openSession`、错误文案。
- `node scripts/build-client.mjs --check`（产物与源码一致）。

手动（实机）：

1. 在 `<DSH_HOME>/vibe-studio/` 放 `sessions.json` 与 `skills/video-studio-config/`，重启该 profile 的 GUI（插件装配变化）。
2. 工作台动作区出现「配置会话」→ 点开 → 条目显示 label / 路径 / 技能。
3. 点「启动会话」→ 会话在 `~/.dsh/video-studio/` 下打开，首条消息是声明里的提示词；
   该会话的可用技能里能看到 `video-studio-config`（宿主文件系统 provider 读取 `.agents/skills/`）。
4. 再点一次：技能已存在不覆盖；`~/.dsh/video-studio/.agents/skills/` 内容不变。
5. 把 `sessions.json` 改成坏 JSON：工作台其余块正常，弹层给读取失败说明。

验收标准：上述 1–5 全部符合，且 `pnpm check` 全绿。

## 9. 拍板记录

- [x] 实现路径：**A**（用户 2026-11-29 选定；「资源根声明 + 工作台入口」）
- [x] 声明文件名：`sessions.json`（默认）
- [x] 启动时自动把声明的技能从资源根装配到目标 `.agents/skills/`（默认：是，零覆盖）
- [x] 首条提示词内联在声明 JSON（暂不支持 `promptFile`）
- [x] 弹层显示 `cwd` 明文（便于确认目标目录）

> 前端按 §4 的提示先出 `.vibe-studio/sketch/` 页面稿（动作区按钮 + 条目弹层的正常 / 不可用 / 读取失败三态），
> 画布旁注确认后再进入实现。

## 10. 实施记录

（批准后填写：实际改动、验证结果、与提案的偏差、遗留项）
