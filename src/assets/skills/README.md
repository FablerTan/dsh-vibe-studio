# skills/ — 技能基础库（内容资产）

这些技能随插件分发（D12），是**基础库**；创建 / 纳管项目时按用户选择把技能**复制成真实目录**进项目
`<skills.dir>`（三个模板统一 `.agents/skills/`），之后由项目详情的「设置 → 技能」区块管理安装 / 更新 / 删除：

- 每个技能 = 一个子目录（`<id>/SKILL.md` + 附属文件）；
- `catalog.json` 只声明目录清单与默认适用模板（`{ schema, skills: [{ id, templates }] }`）；
  技能的显示名 / 说明 / **版本**从各 `SKILL.md` frontmatter（`name` / `version` / `description`）读取，不在 catalog 里抄第二份；
- 复制时排除 `data/cache` 与 `node_modules`（缓存大且可再生）；
- 项目副本即发放事实；旧口径 `.dsh/skills` 链接与根 `skills/` 副本已退役（工作台读面只提示清理）。

## 版本与项目定制

```
基础库：version: 1.0.0                       # 本文件里的版本；改行为就 bump
项目副本未改：与基础库一致（原样复制）
项目副本已改：version: <manifest.id>+1.0.0   # 例 dsh-video-studio+1.0.0
```

- 版本只做**追溯与漂移提示**，不参与技能优先级（优先级只由「副本是否存在」决定）；
- 项目要改某个技能：在工作台「设置 → 技能」里点「标记为定制」（或手改 `SKILL.md` 的 version 行），
  此后「更新」不会覆盖它，只能显式「重置为插件版本」；
- 基础库改行为后要 bump 对应技能的 `version`；各项目的副本在技能区块里按需更新（不会自动同步）。

## 来源

首批 4 个 Obsidian 技能 vendor 自：

`/Users/fabler/dsh/obsidian-plugin/skills/plugin-scaffold/resources/skills/`

（`obsidian-docs` / `obsidian-cli` / `project-guide` / `project-review`；2026-11-04 拷贝，
已排除 `data/cache`）。上游更新时按同一规则重新拷贝，并在 `docs/changes/0008-skills-catalog.md`
的实施记录里注明版本 / 日期。

- 2026-11-26（v0.96.0）：`project-guide` / `project-review` 升到 `1.0.1`，按本插件模板的 roadmap 口径
  本地适配（「需求待办」改为 `§3 未开工`、脚手架文档清单补 `docs/roadmap-archive.md`）；
  重新拷贝上游时保留这两处适配，否则会与模板骨架对不上。

## 内置技能（本插件自有）

- `hci-design`（2026-11-16）：把 Apple HIG 的原则提炼成可执行的界面设计与评审判断——五问定场景、
  八原则做取舍、五条硬门槛兜底，细则分 `references/principles.md`（原则与冲突排序）/
  `foundations.md`（布局 / 排版 / 颜色 / 深色模式 / 动效 / 文案）/ `visual-baseline.md`（角色令牌 /
  固定档 / 控件五态 / 整页骨架）/ `interaction.md`（反馈 / 加载 / 弹层 / 引导 / 搜索 / 设置 / 录入 /
  撤销 / 拖放 / 通知）/ `components.md`（先语义后外观的组件选择）/ `accessibility.md`（四类能力 + 走查）/
  `pitfalls.md`（复发过的坑 + 晋升规则）/ `review.md`（三步评审 + 分级）。**不搬 HIG 原文与截图**；
  与 `project-ui` 分工：本技能管「为什么这样设计、该用哪种模式、怎么评审」，`project-ui` 只负责 UI/UX
  工具契约（格式 / `data-vs-id` / 旁注 / 画布问题码）。适用于三个模板。
- `project-ui`（v0.44.0 起）：维护项目内 `.vibe-studio/sketch/<kebab>.html` 与同名旁注；**只讲 UI/UX
  工具契约**——怎么找 / 读页面、`ui-html/v1` 格式、`data-vs-id`、旁注协作、画布问题码与上限，
  细则只有 `references/format.md`；设计与评审交给 `hci-design`。适用于三个模板。
- `project-status`（2026-11-05，R-28 / [提案 0022](../../../docs/changes/0022-project-workspace.md)）：
  维护项目内 `.vibe-studio/status.json` 状态库，供项目工作台只读展示（阶段 / 健康度 / 摘要 /
  下一步 / 风险 / 待决决策）。**不来自上游**，随本插件演进；适用于三个模板。
- `project-diagnose`（2026-11-11，R-53 / [提案 0048](../../../docs/changes/0048-project-diagnose-skill.md)）：
  只读诊断 DSH 插件项目的结构 / 源码与文档一致性 / 功能耦合，耦合偏高时产出解耦提案（≥ 2 条路径）；
  含零依赖扫描器 `scripts/diagnose.mjs`（只补既有闸门盲区：依赖方向 / 契约双写 / 组合根 / 文档事实对账 / 涟漪半径）。
  **仅挂 `dsh-plugin` 模板**；Obsidian 项目的同类审阅用 vendor 的 `project-review`（两者按模板分工、互不 import）。
- 开发循环五件套（2026-11-12 通用化；2026-11-17 拆出 `proposal`（0089）；2026-12-05 `plan` 改为通用 `research`（0117））：
  `research`（只读调研 → 对话输出四段，≤ 40 行、零项目耦合）/ `vibe-studio-proposal`（选路 → 对齐 → 提案成文）/
  `vibe-studio-modules`（复用 → 升级 → 新建 + 台账）/ `vibe-studio-ship`（断言 → 闸门 → 提交 → 交付）/
  `vibe-studio-docs`（事实归属与退役）。技能正文只保留通用步骤与判断点，项目特指内容由目标项目的
  `AGENTS.md` 与 `docs/` 承载；**research 挂三个模板，proposal / ship / docs 挂 `dsh-plugin` 与 `xcode-app`，modules 仅挂 `dsh-plugin`**。
- `xcode-dev-loop`（2026-11-16，v0.77.0 / 提案 0085）：Xcode 工程的开发循环——scheme / destination 发现、
  `xcodebuild` build / test + `.xcresult` 摘要、`simctl` 启动与截图、XCUITest AX frame → 透明热点 HTML、
  `data-vs-id` = `.accessibilityIdentifier`；主文件 ≤ 100 行，命令与快照细节在 `references/`。**仅挂 `xcode-app`**。

## 新增技能

1. 在 `src/assets/skills/<新-id>/` 放 `SKILL.md`（frontmatter 至少含 `name` / `version` / `description`；新技能从 `1.0.0` 起）；
2. 在 `catalog.json` 的 `skills` 里加一行（`id` + `templates`）；
3. 跑 `pnpm check`（host 探针会断言目录与 catalog 一致）。
