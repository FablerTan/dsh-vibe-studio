# 路线图（活跃需求）

> 当前版本 0.56.0（以 `package.json` 为准）· 最后更新 2026-11-14 · 已完成的老需求在
> [roadmap-archive.md](roadmap-archive.md)（历史快照，**平时不必读**）；逐版本变化只看
> 根 [README.md](../README.md#版本历史)「版本历史」。

主线与硬约束在 [mainline.md](mainline.md)，结构在 [structure.md](structure.md)，
提案在 [changes/](changes/README.md)。本文只回答「现在做到哪、接下来做什么」，
**需求状态只在这里与存档里维护**。

## 0. 读法（按需要看，别整份读）

| 你要做的事 | 只看 |
|---|---|
| 接需求 / 排期 / 判断「还能做什么」 | §2 + §3 两张表 |
| 查某个老需求当初怎么落地 | [roadmap-archive.md](roadmap-archive.md) 一行 → 点它链的提案 |
| 判断「能不能这么做 / 什么不能做」 | [mainline.md](mainline.md)（本文不复述 INV 与决策） |
| 查某个版本改了什么 | 根 [README.md](../README.md#版本历史)「版本历史」 |

## 1. 当前阶段

- **已完成**：v1 三项闭环（创建 / 纳管 / 会话交接）+ 宿主右栏 UI/UX 画布 tab；v0.54.0 起工作台是**跨项目单页**
  （待办 + 运行中会话 + 全部项目，弹层承载创建 / 项目详情 / 设置 / 功能图 / 任务管理），左栏只剩一个入口。
  当前形态 = host / client 双半身、`kernel` + `capabilities/{projects,tasks,sketches}`。
- **刚完成**：`R-72`（v0.56.0 / [提案 0068](changes/0068-annotation-send-to-session.md)）——UI/UX 画布一键把页面位置与待处理标注发给中栏会话
  （有草稿先保存再发；投递走宿主会话作用域，host 零改动）；上一轮是 `R-71`（v0.55.0）任务看板以弹层回归。
- **下一步**：`R-67`（用升级后的技能重画插件自身界面，自举验收视觉基线 + 评审程序）提案
  [0064](changes/0064-vibe-studio-ui-redraw.md) 批 1 三份页面稿已落盘，等你选路；`R-32`（forge 接入）仍等你选路；
  `R-73`（画布聚焦）提案 [0069](changes/0069-canvas-focus-mode.md) `draft`：路径 A 已选定，页面稿已落盘，等你看稿 + 批准。
  二期候选 = 交互预览（允许脚本的 opaque iframe）、「面板内直接插真实结构」、把可机器判定的坑做成**画布设计问题码**。

## 2. 最近需求（滚动窗口：最近六项已完成）

> 窗口规则：登记新需求时，把本表**最老的一行**移入 [roadmap-archive.md](roadmap-archive.md)，
> 保证这里只留最近六项。编号连续、不删号，行可以搬家。

| 编号 | 需求 | 状态 |
|---|---|---|
| R-72 | UI/UX 标注一键发送到当前会话（页面位置 + 标注摘要 + 让 AI 按标注改页面） | ✅ v0.56.0 · [0068](changes/0068-annotation-send-to-session.md) |
| R-71 | 原本的任务管理以弹层回归（五列看板 + 拖拽 + 筛选 + 详情抽屉 + 派单条） | ✅ v0.55.0 · [0067](changes/0067-task-board-dialog.md) |
| R-70 | 工作台合成单页：跨项目待办 + 运行中会话，子页收成弹层 | ✅ v0.54.0 · [0066](changes/0066-workbench-aggregate-home.md) |
| R-69 | 画布状态提示移入面板（不再推动预览）+ 加载中不误报 | ✅ v0.53.0 · [0065](changes/0065-canvas-notices-in-panel.md) |
| R-68 | 交互细节评审 + 事故坑库（`project-ui` 第二层） | ✅ v0.52.0 · [0063](changes/0063-ui-review-and-pitfalls.md) |
| R-66 | `project-ui` 视觉基线（HIG → 八原则 / 角色表 / 硬指标） | ✅ v0.51.0 · [0062](changes/0062-project-ui-design-baseline.md) |

## 3. 未开工（按依赖顺序；开工前必须先写提案并等你选路）

| 编号 | 需求 | 状态 | 依赖 | 一句话 |
|---|---|---|---|---|
| R-13 | agent 工具 `project_init` | 未立项（后置） | R-10 | `catalog / plan / apply / check` 与面板共用 operation 层 |
| R-14 | locale 双语 + 错误分级 | 未立项（后置） | R-9 | 切语言即时刷新；字段级 / 任务级 / 系统性三级错误 |
| R-23 | 外部监测 → 提案 | 待提案 | R-22 | GitHub issues / PR 先行；连接器 / 去重 / 重试 / 投递审计 |
| R-24 | 素材库与图片加工 | 待提案 | R-21 | 内容寻址账本 / recipe 缓存 / 加工 seam / 安全限制 |
| R-25 | 局域网 / 手机网关 | 待提案（建议独立包） | R-21 | 独立信任域 / 设备配对 / 窄 API / 薄 UI |
| R-32 | forge 套装接入（只读 / 绑定 / worktree） | **等你选路** | R-28 / R-22 | [提案 0032](changes/0032-forge-integration.md) `draft`：A 只读 / A+C 绑定 / A+C+B worktree |
| R-67 | 用升级后的 `project-ui` 重画插件自身界面（自举） | 提案 [0064](changes/0064-vibe-studio-ui-redraw.md) `draft`（等你选路） | R-66 / R-68 | 6 份页面稿 → 画布标注 → 按标注改 `projects` 主题块与组件；分两批，主路径先行 |
| R-73 | 画布聚焦：选中父元素后预览只渲染它（镜头裁切 + 自适应缩放） | 提案 [0069](changes/0069-canvas-focus-mode.md) `draft`（路径 A 已定，等页面稿旁注 + 批准） | R-59 / R-62 | 预览舱裁出选中元素外框并缩放；纯 client，零写入、零契约变化 |

**候选（不占号，用户提出或闭环完成后再评估）**：项目父目录的目录选择器、创建完成后「打开目录」、
自定义模板目录、面板状态记忆、项目详情页的结构 / 流程可视化；
**仓库级技能 `.agents/skills/dsh-plugin-project-init` 降为入口说明**（上级仓变更，需用户同意后再做）。

> 阶段划分与拆分阈值见 [capability-architecture.md](capability-architecture.md) §6；
> 「先散后统」的工具扩展顺序见 [decisions.md D38](decisions.md)。

## 4. 非目标（v1 明确不做）

- **不做通用脚手架平台**：只覆盖已登记模板——首版 DSH 插件（R-2）、第二批 Obsidian 插件（R-3）；
  不做任意语言 / 框架的项目生成器。
- **不复制脚手架规则**：模板、校验、id 推导、版本一致性只有插件这一份实现（INV-1）；
  仓库技能与文档不得再写第二份（红线 R-K）。
- **不让会话主导写盘**：执行以程序为主，会话只做收尾与失败反馈（D11）。
- **不接管命令行专属能力**：依赖安装、IDE 打开等留给外部工具；`git init` 与提交前 hook
  由引擎负责（D14）。
- **不引入运行时依赖**：host 只用 `node:` 内置；不把宿主包打进产物（INV-4）。
- **不做多任务并行 / 任务队列**：一次只允许一个写入任务（INV-6 / D7）。
- **不做移动端 / 非 web 平台专项**：client 只面向 web GUI。
- **不引入外部规格引擎**：需求与提案只走 `docs/roadmap.md` + `docs/changes/`；需要时再评估。
- **不自行 kill / 重启 DSH**：装配类改动由用户重启 profile 的 GUI 生效（红线 R-J）。

> `R-21 ~ R-25` 属 v1 之后的增量规划，不改变上述 v1 非目标；其中「不做多任务并行」「不做移动端专项」
> 若在 R-22 / R-25 落地时触及，须另开提案调整 [mainline.md](mainline.md) 与本节目径。

## 5. 维护规则

- **状态只在本文件与存档里写**；**不要在根 README 复制需求清单**。
- **编号连续、不删号**：已完成的行随 §2 窗口滑动移入 [roadmap-archive.md](roadmap-archive.md)，
  编号与提案链接一起搬，不重编、不留空号。
- 提案编号按 [changes/README.md](changes/README.md) 递增，与 `R-<n>` 互相引用。
- 新需求先对照 mainline 的硬约束（INV）与走偏红线自检，再登记 / 写提案（流程见 mainline §7）。
- **本文只写「到哪一步」**：落地路径、用户原话、选路记录 → 提案正文；逐版本变化 → README 版本历史；
  断言条数 / 台账条数 → 只以脚本输出为准（**本文件禁止出现**，文档闸门会拦）。
- 新工具 / 新能力先按 [decisions.md D38](decisions.md) 判定**模式级 / 功能级**：模式级才占左栏座位，
  功能级进所属面板的二级页或设置页；host 读面 / 存储 / 口径必须在落地时按既有决策长好
  （D16 / D20 / D24 / D27 / D30）。
- **体量**：本文件受 `scripts/check-docs.mjs` 的体量棘轮约束（只许持平或下降）。加内容前先问一句
  「这句属于提案、版本历史，还是存档？」——三处都不属于，才写进这里。
