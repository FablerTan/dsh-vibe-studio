# 路线图（活跃需求）

> 当前版本 0.104.2（以 `package.json` 为准）· 最后更新 2026-12-01 · 已完成的老需求在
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
  当前形态 = host / client 双半身、`kernel` + `capabilities/{projects,tasks,sketches,remote,skills}`。
- **刚完成**：`R-113`（v0.104.2 / [提案 0111](changes/0111-skill-record-local-date.md)）踩坑记录默认日期改用**本地时区**
  （`today()` 不再用 UTC 的 `toISOString()`，东八区凌晨不再标前一天）；探针断言默认日期 = 本地当天。
  `R-112`（v0.104.1 / [提案 0110](changes/0110-skill-tool-output-schema.md)）技能 agent 工具回执裁到 `output.schema` 声明内
  （`project` 不再外露 `managed` / `dir`），修掉「写入成功、回执被判非法」的假失败；探针改为按 schema 校验工具输出。
  `R-110`（v0.104.0 / [0108](changes/0108-skill-target-any-dir.md)）技能能力脱离「被管理项目」——落点放宽到**任意目录**
  （有 manifest 走模板落点，没有用 `.agents/skills`；cwd 上溯 32 层、遇 git 根停），四态 / agent 工具 / 回写提示词段按落点判定；
  `skillTargetAnyDir` 默认开，INV-10 不变。`R-111`（v0.103.0 / [0109](changes/0109-prompt-only-skill-writeback.md)）技能回写回到**纯提示词**
  （撤掉提交钩子校验与待回写标记）；`R-107`（v0.99.0 ~ v0.100.0 / [0105](changes/0105-skills-library.md)）技能库：中央库整目录读写 + 项目软链接
  + agent 全量回写（原因必填）+ 版本快照 / 恢复，M2 存量副本批量迁移；`R-106`（v0.98.0）配置会话、`R-104`（v0.97.0）内容资源根见存档。
  更早的已交付项见 [roadmap-archive.md](roadmap-archive.md)。
- **顺带收口（不占号）**：v0.61.0 ~ v0.85.3 的一批「用户当轮指定具体项」小收口——画布分块样式、「发送给会话」提示词边界、
  悬空判定只算 `open`、主页新建任务改弹层、派单会话进宿主 Workspace、合并冲突复核会话只建一次、分支并行账本治理
  （[0077](changes/0077-parallel-branch-workflow.md)）、项目详情去待办栏、手机网关取宿主 origin、主页条目压成一行、
  设置弹层 Tab 分栏、目录树着色、标注卡警告底色、预览与元素树双向选中、主页条目显示页面比例——这类收口不新开 `R-<n>`，逐版本变化看 README 版本历史。
- **下一步**：`R-67`（用升级后的技能重画插件自身界面，自举验收视觉基线 + 评审程序）提案
  [0064](changes/0064-vibe-studio-ui-redraw.md) 批 1 三份页面稿已落盘，等你选路；`R-32` 已交付 B（worktree 派单 + 手动合并），
  提案 [0032](changes/0032-forge-integration.md) 已批准并实施。
  二期候选 = 「面板内直接插真实结构」、把可机器判定的坑做成**画布设计问题码**（脚本级交互已由 R-98 的演示运行时落地；无脚本跳转是 R-94）。
  `R-107` 技能库管理模块 M1 / M2 均已交付（v0.99.0 / v0.100.0）；存量副本要迁移哪些项目由你在项目设置页逐个点。

## 2. 最近需求（滚动窗口：最近六项已完成）

> 窗口规则：登记新需求时，把本表**最老的一行**移入 [roadmap-archive.md](roadmap-archive.md)，
> 保证这里只留最近六项。编号连续、不删号，行可以搬家。

| 编号 | 需求 | 状态 |
|---|---|---|
| R-108 | 技能回写闸门：常驻提示词段（A）+ 回合收尾检查（B，`agent/turn-stopping` 里 steer 一次，每回合最多 1 次） | ✅ v0.101.0 · [0106](changes/0106-skill-writeback-gate.md) |
| R-109 | 技能回写校验改挂提交钩子：宿主落待回写标记（`edit` / `write` / `apply_patch`）+ `pre-commit` 硬拦 + `post-commit` 清标记，撤掉回合收尾 steering | ✅ v0.102.0 · [0107](changes/0107-skill-writeback-git-hook.md) |
| R-111 | 技能回写回到纯提示词：撤掉提交钩子校验与待回写标记（含 post-commit），只保留系统提示词段 | ✅ v0.103.0 · [0109](changes/0109-prompt-only-skill-writeback.md) |
| R-110 | 技能能力脱离「被管理项目」：落点放宽到任意目录（manifest 可选、默认 `.agents/skills`、cwd 上溯），四态 / 工具 / 回写提示词段按落点判定 | ✅ v0.104.0 · [0108](changes/0108-skill-target-any-dir.md) |
| R-112 | 技能 agent 工具回执裁到 `output.schema` 声明内（`project` 去掉 `managed` / `dir`），探针按 schema 校验工具输出 | ✅ v0.104.1 · [0110](changes/0110-skill-tool-output-schema.md) |
| R-113 | 踩坑记录默认日期改用本地时区（不再用 UTC 的 `toISOString`），探针断言默认日期 = 本地当天 | ✅ v0.104.2 · [0111](changes/0111-skill-record-local-date.md) |

## 3. 未开工（按依赖顺序；开工前必须先写提案并等你选路）

| 编号 | 需求 | 状态 | 依赖 | 一句话 |
|---|---|---|---|---|
| R-13 | agent 工具 `project_init` | 未立项（后置） | R-10 | `catalog / plan / apply / check` 与面板共用 operation 层 |
| R-14 | locale 双语 + 错误分级 | 未立项（后置） | R-9 | 切语言即时刷新；字段级 / 任务级 / 系统性三级错误 |
| R-23 | 外部监测 → 提案 | 待提案 | R-22 | GitHub issues / PR 先行；连接器 / 去重 / 重试 / 投递审计 |
| R-24 | 素材库与图片加工 | 待提案 | R-21 | 内容寻址账本 / recipe 缓存 / 加工 seam / 安全限制 |
| R-25 | 局域网 / 手机网关 | **实施中** · [0083](changes/0083-remote-mobile-gateway.md) `approved`（M1 协议 → M2 网关 → M3 桌面弹层 → M4 iOS） | R-21 | 独立信任域 / 设备配对 / 窄 API / 薄 UI；协议见 [remote-protocol.md](remote-protocol.md) |
| R-67 | 用升级后的 `project-ui` 重画插件自身界面（自举） | 提案 [0064](changes/0064-vibe-studio-ui-redraw.md) `draft`（等你选路） | R-66 / R-68 | 6 份页面稿 → 画布标注 → 按标注改 `projects` 主题块与组件；分两批，主路径先行 |
| R-103 | 桌面宠物（独立插件 + 开发循环阶段投影） | 提案 [0102](changes/0102-desk-pet.md) `draft`（等你选路） | — | 宠物独立包只读会话标准数据；本插件发布阶段投影（调研 / 规划 / 执行 / 测试 / 文档同步）；零 import、零自定义通道 |
| R-105 | 内容资源技能管理页：资源根写动作（复制种子 / 同步基线 / 冲突提示）与技能库浏览 | **并入 R-107** | R-104 | 0103 遗留；页面部分由 [0105](changes/0105-skills-library.md) 承接，编号保留、不再单独开工 |
| R-114 | 文档闸门补两条活文档事实检查（版本基线 / 能力枚举） | 提案 [0113](changes/0113-doc-gate-live-facts.md) `draft`（等你选路） | R-53 / R-55 | 只做机器可判定的两条：mainline / roadmap 头部版本 = `package.json`、能力枚举 = 源码目录；叙述型计数仍靠体检 |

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
