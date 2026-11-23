# 路线图（活跃需求）

> 当前版本 0.82.0（以 `package.json` 为准）· 最后更新 2026-11-23 · 已完成的老需求在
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
- **刚完成**：`R-91`（v0.82.0 / [提案 0090](changes/0090-project-skill-copies.md)）把技能改回项目副本：三模板统一 `.agents/skills`、
  退役直发 provider、基础技能带 `version`、项目详情新增「设置 → 技能」管理（安装 / 更新 / 重置 / 删除 / 标记定制）；
  `R-90`（v0.81.0 / [提案 0089](changes/0089-plan-skill-split.md)）把 `vibe-studio-plan` 拆成
  「计划模式壳 + `vibe-studio-proposal`」：主文件 100 → 50 行，落位判据下沉 `references/placement.md`，
  工作技能上限修订为「≤ 5 + 主从」。上一轮 `R-89`（v0.80.0 / [提案 0088](changes/0088-pre-commit-hook-branch-aware.md)）提交前钩子按 linked
  worktree 自动改跑 `pnpm check:branch`（钩子正文只有模板资产一份，附 `hooks:install` 幂等同步），文档闸门改用
  `git-common-dir` 推导上级仓根。再往前 `R-88`（v0.78.0 / [提案 0086](changes/0086-agent-todo-tools.md)）给 AI 两个
  发布待办的工具（`vibe_todo_publish` / `vibe_todo_list`）：`related` 关联声明 + 只写本机任务库 + 默认进「就绪」；
  `R-87`（v0.77.0 / [提案 0085](changes/0085-xcode-dev-loop-skills.md)）把
  `plan` / `ship` / `docs` 改成项目无关步骤并挂 `xcode-app`，新增 `xcode-dev-loop`；
  `R-86`（v0.76.0）新增 Xcode App 模板与 `project-*` 映射，`R-83`（v0.71.0）补上集成通过闸门后自动提交。
- **顺带收口（不占号）**：v0.61.0 画布分块样式（画布标注 `a-1`）、v0.61.1「发送给会话」的提示词不再把「只改 HTML」写成硬边界
  （标注要求实现到正式代码就照做，技能 `project-ui` 同口径）、v0.61.2 悬空判定只算 `open` 条目（`done` 的目标消失不再报）、
  v0.62.0 主页「＋ 新建任务」改成弹层创建（画布标注 `a-6`，复用任务详情页的新建模式，就地输入行退役）、
  v0.62.1 工作台待办行回到一行（待办列 440 + 不折行 + 标题省略，面板按自身宽度堆叠）、
  v0.64.1 派单 / 交接建的会话按项目目录加入宿主 Workspace（不再落「未分组」，工作树模式同样生效）、
  v0.65.1 合并冲突复核会话只建一次（创建后按钮变「打开复核会话」）+ 复核会话提交合并后任务按 git 事实自动转「已完成」、
  工作台待办随之更新；v0.68.0 分支并行账本治理（工程底座 / [提案 0077](changes/0077-parallel-branch-workflow.md)：编号 + 集成脚本 +
  台账 / 版本记录分片 + 闸门两态；插件侧收尾见 `R-81` / `R-83`）、任务详情「合并」改成两段式
  （第一次点只合并；成功后同一位置的按钮换成「跳转会话」，第二次点才打开会话，合并那一下不再自动跳走）、
  v0.73.0 项目详情弹层去掉待办栏（用户「暂时不需要」，状态块单列占满，宿主读面仍返回 `todos`）、
  v0.79.1 手机访问网关改用宿主 `ctx.webServer.getOrigin()` 取上游地址（此前读不存在的 `.origin`，
  真机上读接口恒 502）——
  这类「用户当轮指定具体项」的收口不新开 `R-<n>`，逐版本变化看 README 版本历史。
- **下一步**：`R-67`（用升级后的技能重画插件自身界面，自举验收视觉基线 + 评审程序）提案
  [0064](changes/0064-vibe-studio-ui-redraw.md) 批 1 三份页面稿已落盘，等你选路；`R-32` 已交付 B（worktree 派单 + 手动合并），
  提案 [0032](changes/0032-forge-integration.md) 已批准并实施。
  二期候选 = 交互预览（允许脚本的 opaque iframe）、「面板内直接插真实结构」、把可机器判定的坑做成**画布设计问题码**。

## 2. 最近需求（滚动窗口：最近六项已完成）

> 窗口规则：登记新需求时，把本表**最老的一行**移入 [roadmap-archive.md](roadmap-archive.md)，
> 保证这里只留最近六项。编号连续、不删号，行可以搬家。

| 编号 | 需求 | 状态 |
|---|---|---|
| R-91 | 技能按项目管理：插件只供基础库，副本复制进项目（`.agents/skills`）、面板管理、版本标记 | ✅ v0.82.0 · [0090](changes/0090-project-skill-copies.md) |
| R-90 | 计划模式按主题拆分：plan 只留姿态 / 门禁 / 读法，新增 `vibe-studio-proposal` 承接对齐与成文；P3 放宽到「≤ 5 + 主从」 | ✅ v0.81.0 · [0089](changes/0089-plan-skill-split.md) |
| R-89 | 提交前钩子按 linked worktree 改跑 `check:branch`；钩子正文进 `dsh-plugin` 模板资产 + `hooks:install`；文档闸门按 `git-common-dir` 推上级仓根 | ✅ v0.80.0 · [0088](changes/0088-pre-commit-hook-branch-aware.md) |
| R-88 | AI 发布待办：按 `related` 把子任务发到关联项目（`vibe_todo_publish` / `vibe_todo_list`） | ✅ v0.78.0 · [0086](changes/0086-agent-todo-tools.md) |
| R-87 | Xcode 开发循环技能：通用化 plan / ship / docs + `docs/` 骨架 + 新增 `xcode-dev-loop` | ✅ v0.77.0 · [0085](changes/0085-xcode-dev-loop-skills.md) |
| R-86 | 新增 Xcode App 模板（`xcode-app`）+ 通用 `project-*` 技能映射；Xcode 先建项目，插件「纳管」接入工作流 | ✅ v0.76.0 · [0084](changes/0084-xcode-app-template.md) |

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
| R-92 | UI/UX 页面目录按入口分级 | **实施中** · [0091](changes/0091-ui-page-hierarchy.md) `approved`（路径 C） | R-59 / D46 | 主页渲染「入口 → 子页」树；`sketch/index.json` 声明 parents，插件只读 |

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
