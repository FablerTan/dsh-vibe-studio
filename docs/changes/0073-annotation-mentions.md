---
status: done           # draft | approved | done | rejected
created: 2026-11-15
approved: 2026-11-15   # 派单任务正文当轮明确指定两项（`/` 技能检索 / `@` 页面检索），按 0068 先例视为已批准
scope: src/client/capabilities/sketches, src/host/capabilities/{projects,sketches}, src/index.js, scripts
requires: R-77
issue: UI/UX 标注输入只能打字：想引用本项目技能或同级页面只能凭记忆抄 id，抄错也不报
---

# 0073 标注输入里的 `/` 技能检索与 `@` 页面检索

> 关联需求：[R-77](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)

## 1. 背景与问题

UI/UX 画布的标注输入（选中元素卡里的提示词、占位旁注里的提示词）是一段**纯文本**，
保存进 `.vibe-studio/sketch/<id>.annotations.json`，「发送给会话」时原样拼进消息（[sketches.md](../sketches.md) §4 / §5）。
要让 AI「按 `project-ui` 的口径改这一页」「和 `dashboard` 那页对齐」，用户得自己记得技能 id 与页面 id
（`<kebab>` 的文件名），手打进去——拼错没有任何反馈，AI 也只会当作普通文字读。

现状证据：

- 选中元素卡与占位行只有 `<textarea>`（`view/ui-inspector.js` 的 `UiSelectionEditor` / `UiAnnotationList`），
  没有候选列表、没有补全、也没有「这个项目有哪些技能」的读面；
- 项目技能**已经存在**：`GET /projects/item` 的 `skillsState.installed` 就是「会被发放 / 已安装」的技能 id 清单
  （[decisions.md](../decisions.md) D36 / D48），但只有 id、面板里也没用到；
- 同级页面清单**已经在手上**：`GET /sketches` 的 `pages`（`use-ui-panel` 的 `list.pages`），只用来渲染主页卡片。

用户原话（2026-11-15 派单任务正文）：

> 1. 可以通过 / 触发 skills 检索，通过下拉菜单选取对应项目的 skills
> 2. 可以通过 @ 触发页面检索，检索同级的其他页面

## 2. 目标与非目标

- **目标**
  - 标注输入里打 `/`（行首、空白或中文正文之后）弹出**本项目可引用技能**的下拉：名称 + id + 说明，输入继续收窄，`↑↓` / `Enter` / `Esc` 可用；
  - 打 `@` 弹**同级其他页面**的下拉（不含当前页）：标题 + id；
  - 选中后插入**纯文本**记号 `/技能id` 或 `@页面id`（+ 一个空格），提示词仍是普通文本，旁注契约不变；
  - 数据只读：技能清单随 `GET /sketches/item` 增量返回；页面清单复用已有读面，**不为检索新增路由**；
  - 缺读面 / 读失败只让 `/` 检索为空（`skillsError` 说明），页面照常可读（INV-3）。
- **非目标**
  - 不把技能正文 / 页面 HTML 塞进提示词（提示词上限 2000 字符，会撑爆也不该由旁注承载上下文）；
  - 不做「引用即执行」：记号只是提示词里的文字，发送给会话后仍由 AI 自己判断怎么用；
  - 不改旁注契约 `ui-html-annotations/v1`、不新增旁注字段、不改 `.html` 真源；
  - 不在元素树 / 主页 / 顶栏做第二套检索入口；不做项目切换（项目仍只跟会话 cwd，D58）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 是 | 项目技能清单只在 host `projects/model/skills.js`（`skillEntriesOf` + 既有 `loadSkillCatalog` / `detectInstalledSkills`）算一次；检索判据、候选排序、写回只在 `sketches/model/mention.js` 一处 |
| INV-2 双半身单向契约 | 是 | client 只经既有 canonical 路由读写（`GET /sketches`、`GET /sketches/item`）；不碰文件系统、不拼消费端路径；host 只用 `node:` 内置 |
| INV-3 永不 crash boot | 是 | 技能读面缺注入 / 抛错 → `skills: []` + `skillsError` 文案，页面读取不受影响；菜单对该字段全做形状兜底 |
| INV-4 零外部运行时依赖 | 否 | 不新增依赖；菜单是普通 DOM + 现有样式块里的 `vibe-*` 规则（消费 `--dsw-*` 令牌） |
| INV-5 副作用只在用户点击后 | 是 | 读面零写入；检索 / 插入只改内存草稿（dirty 黄点照旧），写盘仍只在「保存」 |
| INV-6 长任务不阻塞 | 否 | 一个随页面读取一起返回的字符串列表，不起 job |
| INV-7 面板与工具共用 operation 层 | 是 | 技能清单由 projects 的 `operations.projectSkills` 产出（组合根注入给 sketches，与 `readTasks` 同一口径），不另写第二套推导 |
| INV-8 文档与代码同变更 | 是 | 同变更更新 README 版本历史 / changelog / roadmap / decisions / sketches.md / 功能台账 |
| INV-9 先提案后代码 | 是 | 本提案即为其产物（用户当轮明确指定两项，按 0068 先例视为已批准） |
| 红线 R-A ~ R-J | 无 | 不碰脚手架规则、不抢座位、不自行重启 DSH |

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（采用）** | 技能清单：把「项目技能 id → 名称 / 说明」抽成 `projects/model/skills.js` 的 `skillEntriesOf`，`skillsStateOf` 一次算好 `installed` + `skills`；新增 `operations.projectSkills({ path })` 供组合根注入给 sketches；`GET /sketches/item` 增量返回 `skills` / `skillsError`。client：新纯函数 `model/mention.js`（触发判据 / 候选 / 写回）、`use-ui-panel` 管检索态、`ui-inspector` 画下拉 | host 2 个能力各 2 文件 + 组合根；client 1 新文件 + 5 文件 | 页面打开多一次技能目录读取（磁盘元数据，毫秒级）；`item` 响应变大但仍是增量字段 | 与 D16 / D20 / D30「读面加字段是增量」的既有取舍一致：**不新增路由**，技能与页面都从已经发出去的请求里拿 |
| B | 新增 `GET /sketches/skills?projectPath=…`，客户端打开页时并行拉两份 | host 多一条 canonical 路由 + handler；client 多一次请求 | 契约面变宽、多一次往返；与「读面增量优先」的决策相反，且技能从属于项目而非页面 | 否：收益只是让 `item` 瘦一点，代价是一条长期路由 |
| C | 纯 client：先 `GET /projects` 拿 catalog、再 `GET /projects/item` 拿模板，在 sketches 里过滤 | 只改 client | sketches 客户端要复刻「模板 → 技能」推导（与 D48 provider 同源的第二份实现），且一次开页多两次请求 | 否：把 INV-1 的推导搬到第二处，正是台账最忌讳的契约双写 |
| D | 选中技能时把 `SKILL.md` 正文整段插进提示词 | 读面要返回正文；提示词动辄上千字 | 撞 2000 字符上限、旁注文件变大、AI 收到重复上下文 | 否：记号本身够用——会话里的 AI 认得 `/技能id`，需要正文时自己取 |

> 采用 A 的理由：技能与页面**都已经在数据面上**（`skillsState` / `pages`），缺的只是「映射成可选项 + 触发判据」；
> 不新增路由、不新增依赖、不动旁注契约，改动集中在两个半身的各自 Model 里。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/projects/model/skills.js`（改） | 新增 `skillEntriesOf(ids, catalog, localDir)`：id → `{ id, name, description, whenToUse }`，元数据优先取插件 catalog，不在包里的回落到项目落点 `SKILL.md` |
| `src/host/capabilities/projects/controller/operations.js`（改） | `skillsStateOf` 一次读 catalog、按模板口径算 `installed` / `leftovers` / `skills`；新增 `projectSkills({ path })`（无路由，组合根注入用；未纳管目录给空清单） |
| `src/host/capabilities/sketches/controller/operations.js`（改） | 新增 `readSkills` 注入与 `skillsOf`：`item` 返回值带上 `skills` / `skillsError`，失败只降级 |
| `src/host/capabilities/sketches/index.js`（改） | 描述符 version 3 → 4；`createSketchesCapability(deps)` 透传 `readSkills` |
| `src/index.js`（改） | 组合根持有 projects 实例，把 `operations.projectSkills` 注入 sketches（与 `readTasks` 同一口径） |
| `src/client/capabilities/sketches/model/mention.js`（新） | 纯函数：`uiMentionOf`（触发判据）/ `uiMentionOptionsOf`（候选 + 排序 + 截断）/ `uiMentionTokenOf` / `uiMentionApplyOf`（写回 + 新光标） |
| `src/client/capabilities/sketches/constants.js`（改） | 触发符 / 候选上限常量；`UI_TEXT.mention` 文案 |
| `src/client/capabilities/sketches/model/ui-api.js`（改） | `normalizeUiPageItem` 增量归一化 `skills` / `skillsError` |
| `src/client/capabilities/sketches/viewmodel/use-ui-panel.js`（改） | 检索态 `mention` / `mentionIndex` / `mentionCaret` 与动作 `mentionInput` / `mentionMove` / `mentionClose` / `applyMention`；技能取自 `item`、页面取自 `list.pages` |
| `src/client/capabilities/sketches/view/ui-inspector.js`（改） | `UiMentionMenu`（listbox）+ `uiMentionKeyOf`（键盘）+ 两处输入框接线；插入后按 `mentionCaret.seq` 还原光标 |
| `src/client/capabilities/sketches/view/theme.js`（改） | `.vibe-ui-mention*` 样式（文档流菜单、限高滚动、令牌 + fallback） |
| `src/client/app-probe.js` / `scripts/build-client.mjs`（改） | 探针导出面 + 拼装清单登记新文件 |
| `scripts/probe-host.mjs` / `scripts/probe-client.mjs`（改） | 新断言：读面增量 / 降级、触发判据 / 候选 / 写回、视图与 VM 全链路 |

## 6. 行为变化

- 标注输入里 `/`（行首或空白之后）弹「本项目的技能」，`@` 弹「同级其他页面」；
- 选中候选后提示词里出现 `/技能id ` 或 `@页面id `，光标落在记号之后；没有隐藏字段、没有自动保存；
- `GET /sketches/item` 的响应多 `skills` / `skillsError`（旧客户端忽略即回到现状）；
- 项目未纳管（没有 `vibe-studio.json`）时技能清单为空，`/` 菜单显示「没有匹配的技能」——不猜模板（INV-10 同口径）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 技能目录读得慢（每个页面打开都读一次） | 页面打开慢几毫秒；失败只让 `/` 为空 | 已知取舍；后续可给 provider 侧加缓存（另立需求） |
| `item` 响应变大 | 单页响应多几百字节到几 KB | 字段可选，client 不读即回现状 |
| 菜单在窄栏里把面板撑高 | 打开菜单时输入框下方的面板整体下移 | 菜单只在用户按键拉起时出现，`Esc` / 插入 / 换页即收；高度上限 176px + 自滚 |
| 记号被 AI 误读成普通文本 | AI 忽略引用 | 消息里本来就是提示词原文；技能 / 页面 id 是项目内真实存在的名字，需要时 AI 会自己读 |

## 8. 验证

- `pnpm check`（语法 + 拼装 + host / client 探针 + 文档配对 / 索引 / 版本一致 + 功能台账 + 检索自测）；
- host 探针：`item` 增量返回按模板过滤的技能（含说明）、未纳管为空且不报错；
- client 探针：触发判据（正文里的 `/` `@` 不触发、空格退出）、候选排序 / 排除当前页 / 截断、写回文本与光标、
  视图（listbox / aria-selected / 点击 / 键盘 / 输入）、VM 全链路（`/` 取技能、`@` 取其他页面、插入后提示词变化并关菜单）；
- 实机：重启该 profile 的 GUI → 打开某个项目的页面 → 选中元素 → 输入 `/` 看到本项目技能、`@` 看到其他页面 →
  选中后提示词变成记号 → 「保存」写盘 → 「发送给会话」消息里带记号。

## 9. 需要你拍板

- [x] 实现路径：A（读面增量 + client 纯函数，不新增路由）
- [x] 插入形式：纯文本 `/技能id` / `@页面id`（不塞正文、不动旁注契约）
- [ ] 后续：是否要在记号旁显示技能说明 / 悬停预览（本版未做）

## 10. 实施记录

2026-11-15 按路径 A 实施并随 v0.64.0 提交：host 侧 `projects/model/skills.js` 新增 `skillEntriesOf` 并把 `skillsStateOf`
改成一次算 `installed` + `skills`，新增 `operations.projectSkills` 经组合根注入 sketches；`GET /sketches/item` 增量返回
`skills` / `skillsError`（描述符 version 4，**不新增路由**）。client 侧新增 `model/mention.js`（触发 / 候选 / 写回纯函数）、
`use-ui-panel` 的检索态与动作、`ui-inspector` 的 `UiMentionMenu` 与两处输入框接线、`theme.js` 的 `.vibe-ui-mention*` 样式。
探针：host 新增技能读面正向 / 未纳管负向；client 新增 27.18 节（触发判据 / 候选 / 写回 / 视图 / VM）。与提案无偏差。
