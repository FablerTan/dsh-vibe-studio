---
version: pending
date: 2026-11-16
summary: 工作台把项目卡拖到右边待办块即打开新建任务弹层并自动关联该项目；拖动期间待办块换成居中「拖到这里创建新待办」
---

# 项目卡拖到待办创建任务（R-85 / 提案 0081）

①界面：工作台（`WorkbenchPanel`）的「全部项目」行变成可拖动的项目卡（原生 HTML5 DnD，起拖写入
`application/x-vibe-studio-project` MIME + `effectAllowed=copy`）；落点是**整块待办**（块头 + 分组 + 下方空白）。
拖动期间待办板内容整块不渲染、换成居中投放区（`.vibe-wb-dropzone`：「拖到这里创建新待办」+「松手即打开
『新建任务』，并自动关联 <项目名>」+「拖到其他位置松开或按 Esc 取消」；插画是两张斜放项目卡 + 虚线「＋」，
与宿主官方文件拖入提示同一套语言，但只在待办块内，不遮左栏）；指针进入待办区时虚线变实线、底色加深，
块头「任务管理 / ＋ 新建任务」同时禁用；被拖的行变淡 + 虚线内框 + 「拖动中」徽标。松手在待办区 = 打开**同一个**
新建任务弹层（不是第二份表单）：项目字段预选为被拖的项目、字段下写「已按拖动自动关联 <路径>；改选别的项目即可」、
标题旁给「来自项目卡拖动」徽标、状态固定进「待办」组；用户把项目改选成别的值后这两处自动收起。
拖到别处松手 / Esc / 拖回原处 = 取消：投放区收起、板内容原样回来、不弹层、不发任何请求；拖动本身也零请求（INV-5）。
外来拖动（例如从桌面拖文件）不 `preventDefault`、不激活投放区。

②边界：host / 路由 / 任务库 schema 零改动（项目路径本来就在工作台读面里）；不新增第二个新建入口、不新增 operation，
写请求仍走同一个 `useTasks().create`；组合根 `openNewTask` 只多收一个可选 `{ projectPath }` 并作为 `seedProjectPath`
传给弹层（弹层 key 带上它，换项目 = 换一份新草稿）；没有 `dataTransfer` / 回调没接线时静默降级不抛错。
键盘与触屏没有走这条捷径，仍用「＋ 新建任务」并在下拉里选项目（等价路径本来就有，不新增按钮、不改行几何）。

③探针：client 新增第 33 节 6 组断言——拖动源（`draggable` + MIME 值 + `effectAllowed=copy`）、拖动态（板内容退场、
投放区文案含项目名与 Esc、块头禁用、零请求）、高亮与落点（`preventDefault` / `over` / 弹层项目字段 = 被拖路径 /
来源说明与徽标 / 固定 backlog / 改选项目后收起 / 零创建请求）、取消三条路（`dragend` / Esc，含「Esc 监听会摘掉」）、
外来拖动不激活、缺 `dataTransfer` 不炸 + 旧路径（点「＋ 新建任务」仍是不关联项目、无拖动痕迹）回归、样式块随能力注册。

④合并点：`lib/client.js` 已随源码重建（`build-client.mjs --check` 一致）；本分片不写版本号与 README（交合并点分配）。
台账单元 `projects-client-views` / `tasks-detail-overlay` / `tasks-board-detail` / `client-composition-root` 的
`whenToUse` / `guard` / `keywords` 已同步，`updatedIn` 暂记 0.74.0（分支不知道合并点分配的版本，按实际校正）；
`docs/modules/index.json` 与提案索引行由 `integrate` 从分片重生成。**需要重启该 profile 的 GUI**（client 产物变了）。
