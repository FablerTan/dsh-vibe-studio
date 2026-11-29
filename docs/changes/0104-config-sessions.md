---
status: done
created: 2026-11-29
approved: 2026-11-29
scope: src/host/capabilities/projects（model / controller / routes）, src/client/capabilities/projects（model / view）+ client 组合根, scripts/probe-host.mjs / probe-client.mjs, docs
requires: R-106
summary: 工作台新增一个「配置会话」：按资源声明（`<contentRoot>/session.json`）在当前插件自己的资源目录启动一条 DSH 会话并投递提示词；插件只做机制，目录 / 提示词 / 专属技能都是资源层内容。
issue: 想把「改本插件的资源（模板 / 技能 / 配置）」变成一条固定的会话入口，而不是每次手工开会话、口述背景、切目录；把具体内容写进插件代码又等于把资源和实现绑死。
---

# 0104 工作台「配置会话」：当前插件的一条配置会话

> **2026-11-29 收窄（用户原话：只要一个当前插件的配置会话）**：P1 只做**一个**配置会话——没有会话清单、
> 没有条目弹层；工作台动作区一个「配置会话」按钮直接启动。技能不做运行期复制（目标目录 = 本插件资源根，
> 专属技能就放在该目录 `.agents/skills/`）。更早的多条目版本只留在 git 历史里。

> 关联需求：[R-106](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> · 资源根口径：[0103](0103-content-asset-root.md)（R-104 / D91）

## 1. 背景与问题

**现象**：R-104 把本插件的内容资产拆成了「包内种子 + 用户资源根」`<DSH_HOME>/vibe-studio/`，
但想改这些资源（模板 / 技能 / 提示词）时，仍然只能：手工新建会话 → 把工作目录切到资源根 → 用一段固定的话
讲清「改哪里、怎么改、哪些属于插件代码不许动」。每次都要复述，新机器上还要重新交代。

- 会话只有一个来源：`R-11` 的交接会话与 `R-26` 的派单会话都由**既有计划 / 任务**触发
  （[session.js:196-260](../../src/host/kernel/session.js)）；没有「按声明直接开一条配置会话」的入口。
  client 半身只能经 `uiWorkspace.openSession(sessionId)` 打开**已存在**的会话（INV-2）。
- 技能是**项目副本**（D78）：会话只认自己工作目录 `.agents/skills/` 里的技能；资源根目前只被当作
  模板 / 技能的**上游**读，还没有「在资源根里开会话」的入口。
- 把「改什么」写进插件代码 = 资源与实现绑死；需求要的正好相反：**插件只做机制，内容全在资源层**。

**影响**：R-104 打开的那层「我自己的、可编辑的资源」缺少一条固定入口，等于只能靠人记。

## 2. 目标与非目标

- 目标：
  1. 新增资源声明 `<contentRoot>/session.json`（`contentRoot` = R-104 用户资源根，默认
     `<DSH_HOME>/vibe-studio/`；`assetsRoot` 改位置时跟着走）：单条，字段 `label?` / `prompt`（首条提示词）。
     **会话工作目录恒为资源根本身**，不接受自定义路径——项目根就是「当前配置目录」。
  2. 工作台主页**动作区**新增一个「配置会话」按钮：有声明才出现；点击 → 在资源根建一条 DSH 会话并投递
     `prompt` → 成功后自动跳到该会话。没有清单、没有启动前弹层、没有路径选择。
  3. 专属技能 = 资源层文件：放在 `<contentRoot>/.agents/skills/<id>/`，由宿主文件系统 provider 自动发给该目录的会话；
     插件不复制、不维护技能正文。
  4. 插件侧只实现**机制**：读声明、校验、建会话、投递。条目内容（目录 / 提示词）与技能正文都在资源层。
  5. 缺声明 → 按钮不出现；声明坏 / 目录不存在 / 缺会话服务 → 按钮禁用并给可读原因或点击后稳定错误码，
     不 500、不 crash boot（INV-3）。
- 非目标：
  - 不做**多条目 / 会话清单 / 启动前弹层**（用户明确只要一个）。
  - 不做技能的复制 / 同步 / 冲突提示（`R-105` 的技能管理页）；不做资源文件编辑界面（资源由用户或会话直接改）。
  - **不改 `dsh-video-studio` 插件**（跨仓变更另开需求）；不替别的插件维护内容。
  - 不做会话预设 / 模型选择 / 自动启动 / 定时启动。
  - 不把配置会话混进「全部项目」（它不要求目标目录被纳管，也不写 `vibe-studio.json`）。
  - 不改 `GET /projects` / `GET /projects/item` / 既有写路由的形状；不新增运行时依赖（INV-4）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | **是** | 声明解析 / 校验 / 错误码只在 host Model 一处；client 只消费读面与 operation 结果 |
| INV-2 双半身单向契约 | **是** | client 只经 `GET /projects/workbench` 与 `POST /projects/operations/session`；host 只用 `node:` + 可选 `sessionController` / `workspaceRegistry` |
| INV-3 永不 crash boot | **是** | 声明缺失 → 读面 `configSession: null`；坏 JSON / 坏条目 → `configSessionError`；缺会话服务 → 按钮禁用 + 原因；`apply` 仍静默 |
| INV-4 零运行时依赖 | 否 | 只用 `node:fs` / `node:path`（经既有 kernel） |
| INV-5 副作用只在用户点击后 | **是** | 读面全程只读；只有用户点「配置会话」才建会话 + 投递（都发生在插件自有命名空间内，不写用户目录） |
| INV-6 长任务不阻塞 | 否 | 建会话 + 投递是短动作，走会话桥既有 15s 预算 |
| INV-7 面板与工具共用 operation 层 | **是** | 启动动作只有 `operations.startConfigSession()` 一处；将来若加 agent 工具直接复用 |
| INV-8 文档与代码同变更 | **是** | 同变更需更新：`README`（用法 + 版本历史）、`AGENTS.md` 目录表、`docs/structure.md`、`docs/decisions.md`、`docs/plugin-config.md`（资源根多了 `session.json`），新增 `docs/config-sessions.md` 并登记索引 |
| INV-9 先提案后代码 | 是 | 本提案即为其产物 |
| 红线 R-A ~ R-J | 无 | 不复制校验规则、不新增依赖、不静默写用户目录 |

## 4. 实现路径调研（≥ 2 条，先问用户选哪条）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）** | 声明放用户资源根：`<contentRoot>/session.json`；工作台读面带 `configSession`，新写路由 `POST /projects/operations/session` 建会话并投递；目标目录**不必**是受管项目 | host：新 `model/config-sessions.js` + operations / handlers / index 各一处；client：workbench 归一 + 动作区按钮；探针两侧；文档 1 新 4 改 | 中：多一个声明文件与一条写路由；但资源与插件彻底分离（R-104 方向），目标目录保持「只是资源目录」 | **推荐（已选）** |
| B | 目标目录**纳管**：给资源根写 `vibe-studio.json`，技能走现有「设置 → 技能」安装；新增项目行动作「配置会话」，提示词取项目内 `.vibe-studio/session.md` | host：沿用 `inspectProject` + 新动作；client：项目行 / 详情加按钮 | 目标目录会进「全部项目」、被扫描发现逻辑接管，三份配置分散；纳管是写盘，与「配置层独立」相反 | 备选 |
| C | 声明放插件 Config：`config.configSession`（JSON 字符串） | host：`kernel/config.js` 加键 + 解析；client 同 A | 长提示词塞进设置表单、换机器要重填；与 D91「内容层在 DSH_HOME」方向相反 | 不推荐 |

> 用户 2026-11-29 选定 **A**，并按「只要一个当前插件的配置会话」把范围收窄到单条声明 + 一个按钮。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/projects/model/config-sessions.js`（新） | 读 `<contentRoot>/session.json`（缺文件 = 未配置）；校验 `prompt` 非空、`label` 为可选字符串；坏 JSON / 坏字段 → `{ session: null, error }`，不抛；cwd 恒为 `contentRoot` |
| `src/host/capabilities/projects/controller/operations.js` | `workbench()` 增 `configSession` / `configSessionError`；新增 `startConfigSession()` → `createSessionBridge().createAndPrompt({ cwd, text })` → `{ sessionId, cwd, delivered }` |
| `src/host/capabilities/projects/controller/handlers.js` | 新增 `session` handler（统一信封；无请求体） |
| `src/host/capabilities/projects/index.js` | 路由 `POST /operations/session`；`PROJECT_ERROR_STATUS` 增 `CONFIG_SESSION_NOT_CONFIGURED` / `CONFIG_SESSION_INVALID` / `CONFIG_SESSION_ROOT_MISSING` / `CONFIG_SESSION_UNAVAILABLE` |
| `src/client/capabilities/projects/model/workbench.js` | 归一 `configSession`（坏值 → null）与 `configSessionError` |
| `src/client/capabilities/projects/model/config-sessions.js`（新） | 启动请求与回执归一（`sessionId` / `cwd` / `delivered`） |
| `src/client/capabilities/projects/view/workbench-panel.js` | 动作区「配置会话」按钮：无配置不渲染；不可用 / 缺会话服务 → 禁用 + `title` 原因；点击 → 启动（忙碌态）→ `onOpenSession` |
| `src/client/app.js` | 注入 `onStartConfigSession`（成功后 `openSessionNow(sessionId)`） |
| `scripts/probe-host.mjs` / `scripts/probe-client.mjs` | 断言：读面（缺文件 / 坏 JSON / 缺目录 / 合法）、启动（建会话 + 投递 + 回执）、错误码、客户端按钮出现 / 禁用 / 点击接线 |
| `docs/config-sessions.md`（新） | 资源格式（`session.json` 字段与默认值）、默认路径、`assetsRoot` 的影响、与 R-104 / D78 的关系、示例 |
| `README.md` · `AGENTS.md` · `docs/structure.md` · `docs/plugin-config.md` · `docs/decisions.md` · `docs/roadmap.md` | 用法 / 目录表 / 结构 / 资源根说明 / 决策追加 / 需求状态 |
| `docs/modules/units/*.json` | 两个新 JS 文件的台账单元（`build-modules --check` 要求全覆盖） |

**资源交付物（不进仓库）**：`<DSH_HOME>/vibe-studio/session.json`（label / prompt）+
`<DSH_HOME>/vibe-studio/.agents/skills/vibe-studio-config/`（专属技能正文，教会话怎么改本插件的资源）。

## 6. 行为变化

| 场景 | 今天 | 之后 |
|---|---|---|
| 资源根没有 `session.json` | — | 动作区**不出现**「配置会话」，读面 `configSession: null`，与升级前逐项一致 |
| 有声明且目录存在 | — | 动作区一个「配置会话」按钮；点一下 → 在该目录建会话 → 投递 `prompt` → 自动打开会话（回执带 `sessionId`） |
| 资源根不存在 / 不是目录 | — | 按钮禁用，`title` 说明原因；不建目录、不建会话 |
| 声明坏 JSON / 缺 `prompt` | — | 按钮禁用（或点击后 `CONFIG_SESSION_INVALID`），工作台其余块正常 |
| 缺会话服务 | — | 按钮禁用 + 原因（`SESSION_UNAVAILABLE`） |

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 资源根目录不在 / 被删 | 建会话失败 | 启动前校验目录存在；不建目录；按钮禁用并说明原因 |
| 坏声明拖垮工作台 | 主页 500 | 解析全程 catch；探针覆盖 |
| 技能副本随资源根变更过期 | 会话看到旧技能 | P1 不做复制，「更新 / 同步」属 `R-105`；文档写明技能就在 `.agents/skills/` 由用户维护 |
| 与 `R-105`（技能管理页）语义重叠 | 两套入口 | 本提案只做「按声明开一条会话」；浏览 / 复制 / 同步仍归 `R-105` |

回滚 = 撤掉 `session.json` 的读取接入与 `POST /projects/operations/session` + 客户端按钮；用户资源文件留着无害。

## 8. 验证

自动化：

- `pnpm check` 全绿（拼装 + 语法 + 双探针 + 文档闸门 + 台账 + 检索自测）。
- host 探针：缺声明 → `configSession: null`；坏 JSON / 缺 `prompt` → `configSessionError`；资源根不存在 → 按钮禁用；
  启动 → 建会话 + 投递回执带 `sessionId`；未配置启动 → `CONFIG_SESSION_NOT_CONFIGURED`；缺会话服务 → `SESSION_UNAVAILABLE`。
- client 探针：读面归一、按钮出现 / 隐藏 / 禁用条件、启动请求、成功回调 `openSession`、错误文案。
- `node scripts/build-client.mjs --check`（产物与源码一致）。

手动（实机）：

1. 在 `<DSH_HOME>/vibe-studio/` 放 `session.json` 与 `.agents/skills/vibe-studio-config/`，重启该 profile 的 GUI。
2. 工作台动作区出现「配置会话」→ 点一下 → 会话在工作目录 = `<DSH_HOME>/vibe-studio/` 下打开，
   首条消息是声明里的提示词，可用技能里能看到 `vibe-studio-config`。
3. 把 `session.json` 改成坏 JSON：按钮禁用，工作台其余块正常。
4. 删掉 `session.json`：按钮消失。

验收标准：上述 1–4 全部符合，且 `pnpm check` 全绿。

## 9. 拍板记录

- [x] 实现路径：**A**（用户 2026-11-29 选定）
- [x] 范围：**只做一个配置会话**（当前插件自己的资源目录），不做清单 / 弹层（用户 2026-11-29 收窄）
- [x] 声明文件名：`session.json`（单条）
- [x] 首条提示词内联在声明 JSON（暂不支持 `promptFile`）
- [x] 专属技能放 `<contentRoot>/.agents/skills/`，插件不做复制（技能管理另属 `R-105`）
- [x] 目标目录口径：**就是 R-104 的配置目录**（默认 `<DSH_HOME>/vibe-studio/`，`assetsRoot` 可改）；
      用户 2026-11-29 确认「上一轮那个配置目录作为项目根」，先前写的 `.dsh/video-studio/` 是笔误

## 10. 实施记录

**2026-11-29 落地（v0.98.0）**：

- host：`projects/model/config-sessions.js`（只读 `<contentRoot>/session.json`，校验 `prompt` / `label`）+ `operations.startConfigSession()` + `POST /projects/operations/session` + 读面 `configSession` / `configSessionError` + 错误码 `CONFIG_SESSION_NOT_CONFIGURED` / `CONFIG_SESSION_INVALID`。
- client：工作台动作区「配置会话」按钮（有声明才出现、不可用禁用 + 原因、忙碌态、成功后自动打开会话、声明坏给一行告警）；`startConfigSession` 只发空体 POST。
- 资源交付：`<DSH_HOME>/vibe-studio/session.json` 与 `.agents/skills/vibe-studio-config/`（用户层；不进仓库）。
- 偏差：无（按收窄后的单条设计落地）；`CONFIG_SESSION_ROOT_MISSING` 未单独用——根目录缺失时 `session.json` 读不到，按「未配置」处理。
- 验证：`pnpm check` 全绿；host 探针 19.6 节、client 探针 35 节覆盖读面 / 启动 / 降级 / 按钮。
- 遗留：技能复制 / 同步 / 冲突提示仍归 `R-105`；目标目录若指到别处，只改 `assetsRoot`，不改代码。
