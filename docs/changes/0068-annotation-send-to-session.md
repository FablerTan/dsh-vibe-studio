---
status: done           # draft | approved | done | rejected
created: 2026-11-14
approved: 2026-11-14   # 用户当轮明确指定具体项，按 README「不需要提案的改动」视为已批准
scope: src/client/capabilities/sketches, scripts/probe-client.mjs, docs
requires: R-72
issue: UI/UX 画布里的标注只能靠人肉复制 / 口述交给 AI，画布与会话同屏却仍要切窗口搬运
---

# 0068 UI/UX 标注一键发送到当前会话

> 关联需求：[R-72](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)

## 1. 背景与问题

右栏「UI/UX」画布已经能选中元素写提示词、从组件库插占位、把旁注保存到
`.vibe-studio/sketch/<id>.annotations.json`（[sketches.md](../sketches.md) §5）。
但要把这些标注交给中栏会话里的 AI，用户还得自己复制清单、切到输入框、补上页面路径——
画布本来就是「边聊边看」的伴随视图（D47），这一步搬运却把它重新变成了两个窗口。

现状证据：

- 画布顶栏只有刷新 / 检查更新 / 重新载入 / 保存（`ui-canvas.js` 的 `UiCanvasHead`），没有投递入口；
- `ui-canvas.js:54` 的 `uiAnnotationsTextOf` 是一份只被探针引用的「贴给 AI 的清单」文本，
  没有任何按钮调用它；`docs/sketches.md` §5 里「复制路径 / 复制标注清单」两行在界面上已不存在；
- 宿主 client 已提供会话作用域的发送服务：`ctx.sessions.scope(sessionId).get('conversation').send(text)`
  （ui-conversation 的 `IConversation.send`，mode = queue），画布座位已注入 `sessions`
  （`seats.js` 的 `uiCanvasSeats.sessions`）并拿到 `sessionId`。

用户原话（2026-11-14）：

> 为 UI/UX 工具添加一键将标注好的内容发送给会话的功能。点击之后会给中栏的会话发送当前页面的位置，
> 和标注的简单信息。并告诉 ai，根据标注的信息对页面进行修改优化。

## 2. 目标与非目标

- **目标**
  - 画布顶栏增加一个「发送给会话」按钮（有未保存草稿时文案为「保存并发送」）。
  - 点击后把**当前页面的绝对位置** + **待处理（open）标注摘要**作为一条用户消息投递到中栏当前会话。
  - 消息里明确要求 AI：按标注逐条修改 / 优化这一页，遵守 `ui-html/v1`，不动旁注文件。
  - 发送成功 / 失败都在画布浮层 toast 里给出可读结果；缺会话服务时只降级提示，不影响画布其余功能。
- **非目标**
  - 不新建会话、不切换会话、不自动改页面、不自动标记标注完成。
  - 不新增 host 路由 / 能力契约；host 半身零改动。
  - 不做多页批量发送、不做发送历史、不落盘任何发送记录。
  - 不发送 `done` 条目的正文（只发待处理项，避免 AI 重复改已完成的标注）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 是 | 消息格式只在新纯函数 `uiAnnotationMessageOf` 一处生成；不再保留第二份「复制清单」文本 |
| INV-2 双半身单向契约 | 是 | client 只经宿主注入的 `sessions` / 会话作用域 `conversation` 服务发消息，不碰文件系统、不拼请求头；host 零改动 |
| INV-3 永不 crash boot | 是 | 缺 `sessions` / `scope` / `conversation` 时返回 rejected promise，VM 收敛成 toast，不抛穿画布 |
| INV-4 零外部运行时依赖 | 否 | 不新增依赖，`lib/client.js` 仍自包含 |
| INV-5 副作用只在用户点击后 | 是 | 只有点「发送给会话 / 保存并发送」才发消息；未保存草稿会先走既有 `save()`（写旁注文件），页面 HTML 永不写 |
| INV-6 长任务不阻塞 | 否 | 一次客户端消息投递，无 job |
| INV-7 面板与工具共用 operation 层 | 否 | 不新增 operation；沿用宿主既有会话服务 |
| INV-8 文档与代码同变更 | 是 | 同变更更新 `sketches.md` / README 版本历史 / changelog / decisions / 台账 |
| INV-9 先提案后代码 | 是 | 本提案即为其产物（用户当轮明确指定具体项，视为已批准） |
| 红线 R-A ~ R-J | 无 | 不碰脚手架规则、不抢占座位、不自行重启 DSH |

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（采用）** | `seats.js` 用已注入的 `sessions` 取 `sessions.scope(sessionId)`，再 `get('conversation').send(text)`；消息由新纯函数 `model/session-message.js` 生成；`use-ui-panel.js` 增 `sendAnnotations` 动作与 `sending` 状态；`ui-canvas.js` 顶栏加按钮 | 4 个 client 文件 + 1 个新纯函数 + 探针 | 依赖宿主 client 的 `conversation` 服务（标准 web GUI 自带）；缺服务时只能 toast 降级，不能退回 HTTP | 与 composer 同一条投递路径（mode=queue），零 host 改动、零新契约，最贴合「伴随画布」 |
| B | 新增 `POST /sketches/operations/sendToSession`，host 经 `sessionController.prompt({ sessionId, mode:'queue', content })` 投递；client 加 API 适配 | host 能力依赖 `sessionControllerOf` + operation + handler + 错误码 + host 探针；client 多一条 HTTP | 不依赖 client UI 服务，但把「发消息」写进 sketches 契约，职责变宽；多一跳 HTTP 与一套错误码 | 否：为一个按钮扩能力面，收益只在极端宿主缺 `conversation` 时 |
| C | 只把整理好的文本复制到剪贴板（旧思路） | 最小 | 不满足「一键发送给会话」，仍需用户切窗口粘贴 | 否 |

> 采用 A 的理由：投递目标就是当前会话，`conversation.send` 正是 composer 使用的入口（排队 / 会话作用域 / 请求 id 都由宿主处理）；
> B 的额外契约没有用户可见收益，反而让 sketches 的 operation 层出现一个「非文件」动作。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/sketches/model/session-message.js`（新） | 纯函数 `uiAnnotationMessageOf({ projectPath, pageId, pageTitle, items, danglingIds })`：页面绝对路径 + open 标注摘要 + 悬空提示 + 对 AI 的修改要求；无 open 条目时给「只看页面」的短说明 |
| `src/client/capabilities/sketches/viewmodel/use-ui-panel.js` | 入参增 `sendToSession`；状态增 `sending`；动作 `sendAnnotations`（未保存先 `save()`，再投递，成功 / 失败走 toast） |
| `src/client/capabilities/sketches/view/ui-canvas.js` | 顶栏「发送给会话 / 保存并发送（N）」按钮 + `data-vibe-ui-send`；删除无人调用的 `uiAnnotationsTextOf` |
| `src/client/capabilities/sketches/view/theme.js` | 发送按钮的强调色（复用 `--dsw-alias-state-business-primary`，不写死色值）+ disabled 态 |
| `src/client/capabilities/sketches/seats.js` | `UiCanvasSeat` 注入 `sendToSession`：`uiCanvasSendToSession(sessions, sessionId, text)`（作用域 `conversation.send`，异常收敛成 rejected promise） |
| `src/client/app-probe.js` | 导出新纯函数 / 发送接线，移除 `uiAnnotationsTextOf` |
| `scripts/build-client.mjs` | `SOURCES` 登记新文件 |
| `scripts/probe-client.mjs` | 消息内容（路径 / open / 占位 / 悬空 / 无标注）/ 顶栏按钮状态 / 发送成功与缺服务降级 |
| `docs/modules/index.json` | `ui-html-spec` 或新单元承接新文件；更新 `ui-panel-session` / `ui-canvas-views` / `sketches-seats` 的 exports 与 `updatedIn` |

## 6. 行为变化

- 画布页态顶栏多一个按钮：有未保存草稿时显示「保存并发送（N）」，否则「发送给会话（N）」，`N` = open 标注数；
  没有 open 标注或正在发送时禁用。
- 点击后中栏当前会话收到一条用户消息，内容形如：

```
请按 UI/UX 画布里的标注修改并优化这个页面。

页面：/abs/project/.vibe-studio/sketch/demo.html（演示页）
待处理标注（2 条）：
- [提示词] btn-new：主按钮改成实心
- [占位] 在 @toolbar 第 2 个元素前插入 卡片（card）：这里放一张统计卡

要求：
1) 只改这一页的 HTML（ui-html/v1）：内联样式，保持 data-vs-id 稳定，新元素补 data-vs-id，不写 <script>；
2) 按标注逐条修改 / 优化，保持与页面现有结构与视觉一致；
3) 不要改 .vibe-studio/sketch/<id>.annotations.json（标注状态由用户在画布维护）；改完用一两句话说明对应了哪些标注。
```

- 发送成功后 toast「已发送到当前会话（N 条标注）」；失败 toast「发送失败：<原因>」。
- 未保存草稿会先保存旁注（复用既有保存协议与两个 digest）；保存失败则不发送，错误沿用 `SKETCH_STALE` 等既有提示。
- host 路由 / 数据面 / 旁注格式零变化。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 宿主 client 没有 `conversation` 服务（非标准 web GUI） | 按钮点了只出 toast，不发送 | 降级路径本身不抛；必要时改走提案 B 的 host 路由 |
| 发送后 AI 改页面，用户草稿的 `baseHtmlDigest` 过期 | 用户保存撞 `SKETCH_STALE` | 发送前先保存旁注（按钮变「保存并发送」），把草稿变成已落盘版本 |
| 消息里包含大量提示词（上限 500 条 × 2000 字） | 消息过长 | 只发 open 条目；上限沿用旁注本身；如实际过长再追加截断策略 |
| 误发到别的会话 | 内容泄露到无关会话 | 只取右栏 tab 的 `sessionId`（与画布同会话），不接受外部指定 |

## 8. 验证

自动化：

- `node scripts/build-client.mjs` 成功，`node scripts/build-client.mjs --check` 与源码一致。
- `node scripts/probe-client.mjs` 新增断言全绿：消息含页面绝对路径 / open 提示词 / 占位 / 悬空提示 / 无标注短说明；
  顶栏按钮文案、disabled 态与点击接线；发送成功后 toast、缺 `conversation` 时失败 toast 且不抛。
- `pnpm check` 全绿（含 host 探针、文档闸门、台账校验与检索自测）。

手动（需重启该 profile 的 GUI）：

1. 打开一个被纳管项目的会话，右栏打开「UI/UX」，选一页；
2. 选中元素写提示词（不保存），点「保存并发送」→ 中栏出现用户消息，内容含页面绝对路径与提示词；
3. 检查旁注文件已落盘；AI 按标注改页面后「检查更新」能看到差异；
4. 断开 / 缺会话服务时点按钮 → toast 说明原因，画布其余操作正常。

验收标准：按钮存在且状态可判定；点击后中栏出现一条包含页面位置与 open 标注的消息；消息明确要求按标注改页面；
缺服务时无异常抛出、有可读提示。

## 9. 需要你拍板

- [x] 实现路径：A（client 会话作用域 `conversation.send`）——用户当轮明确指定具体项，按 README 视为已批准。
- [ ] 文案 / 消息措辞后续可按实机体验微调（不影响契约）。

## 10. 实施记录

- 实际改动：新增 `src/client/capabilities/sketches/model/session-message.js`（`uiSessionMessageOf` / `uiSessionPagePathOf`）；
  `use-ui-panel.js` 增 `sending` / `sendAnnotations`（草稿先 `save()` 再投递）；`ui-canvas.js` 顶栏「发送给会话 / 保存并发送（N）」
  并删除无人调用的 `uiAnnotationsTextOf`；`seats.js` 增 `uiCanvasSendToSession`；`theme.js` 加 `.vibe-ui-send`；
  `build-client.mjs` / `app-probe.js` / `app.js` / `probe-client.mjs` 同步；文档：README / changelog / decisions D55 / sketches.md / roadmap / 台账。
- 验证：`node scripts/build-client.mjs --check` 一致；`node scripts/probe-client.mjs` 192 项通过（含消息、按钮、座位投递、完整发送链路）；
  `node scripts/probe-host.mjs` 通过；`pnpm check` 见交付说明。实机验收需用户重启该 profile 的 GUI 后按 §8 手动步骤走一遍。
- 与提案的偏差：无。投递实现取路径 A；未新增 host 路由。占位索引 9999（组件库「追加到末尾」）在消息里按「末尾」展示。
- 遗留项：消息措辞与按钮位置可按实机体验微调，不影响契约。

