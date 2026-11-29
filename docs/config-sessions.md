# 配置会话（`session.json`）

> 需求：`R-106`（v0.98.0 / [提案 0104](changes/0104-config-sessions.md)）· 决策：`D92`
> · 资源根口径：[`R-104`](changes/0103-content-asset-root.md) / `D91`
> 实现：`src/host/capabilities/projects/model/config-sessions.js` + `POST /projects/operations/session`
> 前端：工作台动作区「配置会话」按钮（页面稿 `.vibe-studio/sketch/vibe-studio-workbench.html`）

**一句话**：工作台主页动作区一个「配置会话」按钮——读本插件**配置目录**里的 `session.json`，
在该目录开一条 DSH 会话并投递提示词，让「改模板 / 改技能」这类资源层工作有固定入口；
插件代码里不出现任何具体资源名字。

## 1. 为什么要它

`R-104` 把内容资产拆成「包内种子 + 用户资源根」（默认 `<DSH_HOME>/vibe-studio/`，`assetsRoot` 可改位置）。
但改这些资源仍要手工：新建会话 → 切到资源根 → 复述「改哪里、别动什么」。需求要的是一条固定入口，
同时守住一条边界：**资源层（模板 / 技能 / 提示词）与实现层（`src/` 代码）分离**。

## 2. 资源：`<contentRoot>/session.json`

`contentRoot` = 用户资源根（与 `templates/`、`skills/` 同级；默认 `<DSH_HOME>/vibe-studio/`，
配置 `assetsRoot` 时跟着改）。**会话工作目录恒为这个根目录**——不接受自定义路径，
所以「去哪开会话」不会变成第二份路径配置。

```json
{
  "schema": 1,
  "label": "本插件配置",
  "prompt": "只改本插件配置目录里的模板与技能，不要动 src/；改完把结论写回资源目录。"
}
```

| 字段 | 必填 | 说明 |
|---|---|---|
| `prompt` | **是** | 首条消息（非空字符串）。提示词本身是资源，插件不内置任何文案 |
| `label` | 否 | 展示名；缺省「配置会话」，只用于按钮提示 |
| `schema` | 否 | 目前不校验，留着给以后升级 |

- 文件不存在 = **未配置**：工作台不出现按钮，读面 `configSession: null`，不算错误。
- 文件坏了（非 JSON / 缺 `prompt`）：工作台给一行可读告警，按钮不出现；启动路由返回 `CONFIG_SESSION_INVALID`。
- 插件对资源根**只读**：不建目录、不写文件、不复制技能（`R-105` 的技能管理页才做写动作）。

## 3. 专属技能放哪

放在 `<contentRoot>/.agents/skills/<id>/`，由宿主 `skill-filesystem` provider 直接发给该目录的会话——
插件不复制、不维护副本。改了技能正文，下一次开会话即生效（没有「更新副本」这一步）。

> 与项目副本（`D78`）的区别：项目里的 `.agents/skills/` 是**发放事实**；这里是**资源目录自己的技能**，
> 不流向任何项目。

## 4. 行为

| 场景 | 结果 |
|---|---|
| 点「配置会话」 | `POST /projects/operations/session` → 在资源根建会话 → 投递 `session.json` 的 `prompt` → 成功后自动打开该会话 |
| 没有 `session.json` | 按钮不出现（读面 `configSession: null`） |
| 声明坏了 | 按钮不出现 + 一行告警；启动返回 `CONFIG_SESSION_INVALID` |
| 宿主缺会话服务 | 按钮禁用，悬停说明原因；启动返回 `SESSION_UNAVAILABLE` |

读面字段（`GET /projects/workbench`）：`configSession = { label, cwd, available, reason }`、
`configSessionError = ""`。提示词**不回给 client**（避免长文本进清单）。

错误码：`CONFIG_SESSION_NOT_CONFIGURED`（404）/ `CONFIG_SESSION_INVALID`（409）/
`SESSION_UNAVAILABLE`（503）/ `SESSION_CREATE_FAILED`（502）/ `SESSION_PROMPT_FAILED`（502）/
`SESSION_TIMEOUT`（504）。

## 5. 与其它机制的关系

- **`R-104` 资源根**：`session.json` 与 `templates/`、`skills/` 并列；`assetsRoot` 改位置时一起搬。
- **`R-105` 技能管理页**：浏览 / 复制种子 / 同步基线 / 冲突提示仍归那一期；本页只做「开一条会话」。
- **派单 / 交接会话**（`R-26` / `R-11`）：那两条由任务与执行结果触发；配置会话只由用户点按钮触发。
- **执行模型**（`D11`）：程序不做资源改动，只把「改资源」交给会话 + 技能完成。
