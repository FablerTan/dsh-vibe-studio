# 路线图（活跃需求）

> 当前版本 0.95.0（以 `package.json` 为准）· 最后更新 2026-11-25 · 已完成的老需求在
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
- **刚完成**：`R-102`（v0.95.0 / [提案 0101](changes/0101-ui-html-id-scan.md)）`data-vs-id` 采集只认真实标签：先剥 HTML 注释与 `style` / `script` 内容再采，CSS 属性选择器不再误报重复、悬空判定恢复；
  `R-99`（v0.92.0 / [提案 0098](changes/0098-ui-notes-json.md)）设计说明外置：每页 `.notes.json`（`ui-html-notes/v1`）+ 画布只读「说明」面板，HTML 只留界面、不注入说明；删除页面连带删 notes；
  `R-98`（v0.91.0 / [提案 0097](changes/0097-ui-canvas-immersive-workspace.md)）UI/UX 全屏沉浸工作区 + 双运行时：页面铺满整块画布（视口 = 舱尺寸，真 reflow）、元素树 / 组件 / 标注 / 尺寸 / 聚焦变左侧工具条 + 右侧滑出面板、演示运行时在 opaque 帧里真跑页面脚本（禁联网 / 不落数据）；
  `R-97`（v0.90.0 / [提案 0096](changes/0096-ui-canvas-interactive-inline.md)）UI/UX 交互态就地化：进入交互只切预览里页面的点击语义，页态头 chip 原位切「■ 退出交互」，返回 / 面包屑搬进预览舱顶部浮层，四态摆放 / 页面框像素 / 元素树 / 标注 / 底部 tab 一律不动，进入不再拦未保存旁注；
  `R-96`（v0.89.0 / [提案 0095](changes/0095-ui-canvas-adaptive-layout.md)）UI/UX 自适应页读数改「自适应」+ 手动排版（只记内存）+ 双击浮出只在 P 态；
  `R-95`（v0.87.0 / [提案 0094](changes/0094-ui-canvas-ratio-layout.md)）UI/UX 画布按「右栏宽 + 页面声明比例」四态摆放（S/T/S2/P），1280/1440 档位退役 + 自由尺寸；
  `R-93`（v0.84.0 / [提案 0092](changes/0092-ui-page-status.md)）UI/UX 页面状态分类与筛选：
  `index.json` 的 `statuses` + 主页徽标 / 状态平铺，已失效不进主树；`R-92`（v0.83.0 / [提案 0091](changes/0091-ui-page-hierarchy.md)）UI/UX 主页按
  `sketch/index.json` 的 `parents` 渲染「入口 → 子页」树，页态加父级面包屑；缺 / 坏目录退回平铺。
  `R-91`（v0.82.0 / [0090](changes/0090-project-skill-copies.md)）技能回到项目副本 + 面板管理；
  `R-90`（v0.81.0 / [0089](changes/0089-plan-skill-split.md)）计划模式拆分。
- **顺带收口（不占号）**：v0.61.0 ~ v0.85.3 的一批「用户当轮指定具体项」小收口——画布分块样式、「发送给会话」提示词边界、
  悬空判定只算 `open`、主页新建任务改弹层、派单会话进宿主 Workspace、合并冲突复核会话只建一次、分支并行账本治理
  （[0077](changes/0077-parallel-branch-workflow.md)）、项目详情去待办栏、手机网关取宿主 origin、主页条目压成一行、
  设置弹层 Tab 分栏、目录树着色、标注卡警告底色、预览与元素树双向选中、主页条目显示页面比例——这类收口不新开 `R-<n>`，逐版本变化看 README 版本历史。
- **下一步**：`R-67`（用升级后的技能重画插件自身界面，自举验收视觉基线 + 评审程序）提案
  [0064](changes/0064-vibe-studio-ui-redraw.md) 批 1 三份页面稿已落盘，等你选路；`R-32` 已交付 B（worktree 派单 + 手动合并），
  提案 [0032](changes/0032-forge-integration.md) 已批准并实施。
  二期候选 = 「面板内直接插真实结构」、把可机器判定的坑做成**画布设计问题码**（脚本级交互已由 R-98 的演示运行时落地；无脚本跳转是 R-94）。

## 2. 最近需求（滚动窗口：最近六项已完成）

> 窗口规则：登记新需求时，把本表**最老的一行**移入 [roadmap-archive.md](roadmap-archive.md)，
> 保证这里只留最近六项。编号连续、不删号，行可以搬家。

| 编号 | 需求 | 状态 |
|---|---|---|
| R-98 | UI/UX 全屏沉浸工作区 + 双运行时：页面铺满（视口 = 舱）、元素树 / 标注变工具、演示态真跑页面脚本 | ✅ v0.91.0 · [0097](changes/0097-ui-canvas-immersive-workspace.md) |
| R-97 | UI/UX 交互态就地化：进入交互只切预览里页面的点击语义，页态头 / 排版 / 尺寸 / 元素树与标注一律不动 | ✅ v0.90.0 · [0096](changes/0096-ui-canvas-interactive-inline.md) |
| R-99 | 设计说明外置：每页 `<id>.notes.json` + 画布只读「说明」面板（HTML 只留界面） | ✅ v0.92.0 · [0098](changes/0098-ui-notes-json.md) |
| R-100 | UI 页面稿单文件多场景：一屏一文件、变体条件区域 + 原生 `<dialog>` 覆盖层 + 画布场景栏 | ✅ v0.93.0 · [0099](changes/0099-ui-single-file-scenes.md) |
| R-101 | UI/UX 页面像素尺寸：每页 `<id>.size.json` + 页态头尺寸浮层（声明页只填高、自适应页填宽高，拖角退役） | ✅ v0.94.0 · [0100](changes/0100-ui-page-size-sidecar.md) |
| R-102 | UI 页面稿 `data-vs-id` 采集只认真实标签：剥注释与 `style` / `script` 内容，修 CSS 属性选择器误报 + 悬空判定 | ✅ v0.95.0 · [0101](changes/0101-ui-html-id-scan.md) |

## 3. 未开工（按依赖顺序；开工前必须先写提案并等你选路）

| 编号 | 需求 | 状态 | 依赖 | 一句话 |
|---|---|---|---|---|
| R-13 | agent 工具 `project_init` | 未立项（后置） | R-10 | `catalog / plan / apply / check` 与面板共用 operation 层 |
| R-14 | locale 双语 + 错误分级 | 未立项（后置） | R-9 | 切语言即时刷新；字段级 / 任务级 / 系统性三级错误 |
| R-23 | 外部监测 → 提案 | 待提案 | R-22 | GitHub issues / PR 先行；连接器 / 去重 / 重试 / 投递审计 |
| R-24 | 素材库与图片加工 | 待提案 | R-21 | 内容寻址账本 / recipe 缓存 / 加工 seam / 安全限制 |
| R-25 | 局域网 / 手机网关 | **实施中** · [0083](changes/0083-remote-mobile-gateway.md) `approved`（M1 协议 → M2 网关 → M3 桌面弹层 → M4 iOS） | R-21 | 独立信任域 / 设备配对 / 窄 API / 薄 UI；协议见 [remote-protocol.md](remote-protocol.md) |
| R-32 | forge 套装接入（B 段：worktree 派单 + 手动合并） | **已交付 v0.63.0** | R-28 / R-22 | [提案 0032](changes/0032-forge-integration.md) `approved`：同项目 3 / 全局 8、任务会话提交、冲突停待复核、人工开复核会话、合并到源检出当前分支、手动回收 |
| R-67 | 用升级后的 `project-ui` 重画插件自身界面（自举） | 提案 [0064](changes/0064-vibe-studio-ui-redraw.md) `draft`（等你选路） | R-66 / R-68 | 6 份页面稿 → 画布标注 → 按标注改 `projects` 主题块与组件；分两批，主路径先行 |
| R-103 | 桌面宠物（独立插件 + 开发循环阶段投影） | 提案 [0102](changes/0102-desk-pet.md) `draft`（等你选路） | — | 宠物独立包只读会话标准数据；本插件发布阶段投影（调研 / 规划 / 执行 / 测试 / 文档同步）；零 import、零自定义通道 |
| R-104 | 内容资源根：模板 / 技能放 `<DSH_HOME>/vibe-studio/`，包内留种子 | 提案 [0103](changes/0103-content-asset-root.md) `draft` | — | 读时合并、同 id 用户赢；用户可改、升级不覆盖；技能管理页另立 |

**候选（不占号，用户提出或闭环完成后再评估）**：项目父目录的目录选择器、创建完成后「打开目录」、
自定义模板目录、面板状态记忆、项目详情页的结构 / 流程可视化；
**仓库级技能 `.agents/skills/dsh-plugin-project-init` 降为入口说明**（上级仓变更，需用户同意后再做）。

> 阶段划分与拆分阈值见 [capability-architecture.md](capability-architecture.md) §6；
> 「先散后统」的工具扩展顺序见 [decisions.md D38](decisions.md)。

## 4. 非目标（v1 明确不做）

- **不做通用脚手架平台**：只覆盖已登记模板——DSH 插件（R-2）、Obsidian 插件（R-3）、Xcode App（R-86）；
  不做任意语言 / 框架的项目生成器。
- **不复制脚手架规则**：模板、校验、id 推导、版本一致性只有插件这一份实现（INV-1）；
  仓库技能与文档不得再写第二份（红线 R-K）。
- **不让会话主导写盘**：执行以程序为主，会话只做收尾与失败反馈（D11）。
- **不接管命令行专属能力**：依赖安装、IDE 打开等留给外部工具；`git init` 与提交前 hook
  由引擎负责（D14）。
- **不引入运行时依赖**：host 只用 `node:` 内置；不把宿主包打进产物（INV-4）。
- **不做自动合并 / 自动解冲突**：并行任务可以同时跑（worktree 模式），但合并必须用户点击，冲突停待复核；
  写盘任务仍按 INV-6 串行。
- **不做移动端 / 非 web 平台专项**：client 只面向 web GUI；Xcode App 是**被管理项目**，不是 DSH 客户端。
  R-25 的 iOS App 是 host 只读协议的**外部消费者**（独立仓），不算 client 半身。
- **不引入外部规格引擎**：需求与提案只走 `docs/roadmap.md` + `docs/changes/`；需要时再评估。
- **不自行 kill / 重启 DSH**：装配类改动由用户重启 profile 的 GUI 生效（红线 R-J）。

> `R-21 ~ R-25` 属 v1 之后的增量规划，不改变上述 v1 非目标；其中「不做多任务并行」已在 R-32 落地、
> 「不做移动端专项」已由 R-25 以只读外部客户端口径收窄。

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
