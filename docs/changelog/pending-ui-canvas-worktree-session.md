---
date: 2026-11-16
summary: UI/UX 画布的项目改跟会话实际工作目录（workingDirectory 投影），工作树派单的任务会话不再停留在源检出
---

# v0.74.0（2026-11-16）

①修复：工作树模式派单的会话里，右栏 UI/UX 画布过去按会话摘要的 `cwd` 取项目——而 DSH 的会话 header 是不可变的
「原始项目目录」，工作树服务只改 `workingDirectory` 投影，于是画布一直停在源检出：工作树里的页面看不到、
「发送给会话」的页面绝对路径与「新建页面」提示词都指回源检出（AI 只能违规改源检出，或改了工作树而画布看不到）。
现在 client 读宿主会话的 `workingDirectory` 投影（`sessions.binding(id).session.projections.faceOf('workingDirectory')`），
**项目 = 会话实际在工作目录**：工作树派单时 = 工作树检出，普通会话 = header `cwd`（行为不变）。
第二来源是会话列表快照里的同值投影（`projectionsBySession[id].values.workingDirectory`，会话未 materialize 时用），
两者都没有才回退 `cwd`；投影 / 列表变化都会订阅触发重算，进入 / 移出工作树自动换项目，不用关开 tab。
②边界：host `sketches` 四条路由与 operation 不变（`projectPath` 仍是入参，host 不猜项目）；页面 / 旁注格式与
「只在用户点击后写」不变，只是写目标变成会话当前所在项目（工作树分支），由任务提交 / 合并带回主线。
没有工作树 `.vibe-studio/sketch/` 时画布给空态（主页的「新建页面」提示词已带工作树路径），不做「工作树没有就冒充源检出」的回退。
③探针：client 新增一节断言——投影优先于 header `cwd`、列表投影作第二来源、旧宿主 / 空投影 / `binding` 抛错都回退
`cwd`、清单请求的 `projectPath` 落在工作树、标注消息带工作树页面绝对路径、投影 emit 后画布自动换项目、
卸载后两个订阅都取消。
④合并点：`lib/client.js` 由 `integrate` 重建；本分片不写版本号与 README（交合并点分配）。台账单元
`ui-canvas-session` 的 `updatedIn` 暂记 0.74.0（分支不知道分配版本），合并点按实际版本校正；`docs/roadmap.md`
要补 `R-85` 行（`next-id` 返回的 `R-84` 已被 v0.72.0 两段式合并占用），`docs/decisions.md` 要补一条决策
（`next-id --kind decision` 为 `D71`：D58 的「只跟会话 cwd」按「实际工作目录（workingDirectory 投影，回退 header cwd）」细化）。
**需要重启该 profile 的 GUI**（client 产物变了）。
