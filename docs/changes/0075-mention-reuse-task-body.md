---
status: done           # draft | approved | done | rejected
created: 2026-11-16
approved: 2026-11-16   # 用户当轮明确指定「把 / 和 @ 检索抽象成功能模块，再给任务详情正文接上；@ 页面检索暂时不加」，按 0073 / 0074 先例视为已批准
scope: src/client, src/host, scripts, docs
requires: R-79
issue: `/` 技能与 `@` 页面检索只长在 sketches 标注编辑器里，任务详情正文无法复用；实现与视图都写死在 sketches 目录
---

# 0075 检索交互抽成 kernel 模块，任务详情正文接入 `/` 技能检索

> 关联需求：[R-79](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 前置：[0073](0073-annotation-mentions.md)（检索本身）· [0074](0074-mention-popover.md)（悬浮层定位）

## 1. 背景与问题

v0.64.0（[0073](0073-annotation-mentions.md)）给 UI/UX 标注输入加了 `/` 技能与 `@` 页面检索，
v0.65.0（[0074](0074-mention-popover.md)）又把它改成贴光标行的悬浮层。这套交互现在写死在 sketches：

- 纯函数在 `capabilities/sketches/model/mention.js` / `mention-anchor.js`；
- 菜单与量测在 `capabilities/sketches/view/ui-mention.js`；
- 状态机（触发 / 候选 / 键盘 / 写回 / 光标复位）在 `capabilities/sketches/viewmodel/use-ui-panel.js`；
- 文案与触发符在 `capabilities/sketches/constants.js`，菜单样式在 sketches 的样式块。

任务详情正文是一个普通 `<textarea>`（`.vibe-task-body-input`），用户要引用技能时只能手打
`/技能id`，既记不住 id 也没有候选。直接复制一份到 tasks 会形成第二份触发判据 / 排序 / 写回实现
（INV-1），下次改检索口径就得改两处。

## 2. 目标与非目标

- **目标**
  - 把「触发判据 → 候选 → 键盘 → 写回」与「下拉菜单长什么样」抽成 **client kernel 共享模块**：
    纯函数一份、菜单组件一份、状态机 hook 一份，sketches 与 tasks 都只消费它；
  - 任务详情**正文**接入同一个模块：输入 `/` 弹本项目技能，`↑↓` 选、`Enter` / `Tab` 插入、`Esc` 关；
    插入的仍是纯文本 `/技能id + 空格`（任务正文是给会话的纯文本简报，不加隐藏字段）；
  - 技能清单走**只读**路由：任务详情按草稿里的 `projectPath` 取本项目技能；没关联项目 /
    项目未纳管 / 读失败都只给空清单 + 一句说明，不阻断任务编辑；
  - `@` 页面检索在任务正文**暂不接**：共享模块支持按种类启用触发符，tasks 只启用 `skill`。
- **非目标**
  - 不把任务正文改成富文本 / 结构化引用；不改任务简报格式与 host 任务模型；
  - 不做技能正文预览、不按项目缓存技能清单；
  - 不把画布悬浮层的坐标量测（镜像 div）搬给任务正文——任务正文的下拉挂在输入框下方，
    不做贴光标行；`@` 页面检索、页面清单来源都不进任务能力；
  - 不新增第三方 UI / 定位库（INV-4）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 是 | 触发判据 / 候选排序 / 写回 / 键盘 / 菜单只有 kernel 一份；sketches 与 tasks 不再各写一套。host 技能读面复用 `projects.operations.projectSkills`（组合根注入），不重算模板 |
| INV-2 双半身单向契约 | 是 | 技能清单经新增只读路由 `GET /tasks/skills` 返回，client 不读文件、不 import projects 能力 |
| INV-3 永不 crash boot | 是 | 注入缺失 / 读失败 → `skills: []` + `skillsError`；菜单无 DOM / 量测失败不影响输入与写回；新路由构造失败只让 tasks 能力降级 |
| INV-4 零外部依赖 | 是 | 路由器仍是 `node:` + 宿主 `webServer`；client 不引库，菜单样式走 `--dsw-*` 令牌 |
| INV-5 副作用只在用户点击后 | 是 | 技能读面只读；任务正文仍是草稿，只有用户点「保存修改 / 创建任务」才写任务库 |
| INV-6 长任务不阻塞 | 否 | 技能清单是小读面，同步短请求，不进 job 表 |
| INV-7 面板与工具共用 operation 层 | 是 | 新路由只调 operations 层；agent 工具将来复用同一 operation |
| INV-8 文档与代码同变更 | 是 | README 版本历史 / roadmap / decisions / structure / sketches.md / 台账同变更 |
| INV-9 先提案后代码 | 是 | 本提案即其产物；用户当轮已明确指定这一项，按 0073 / 0074 先例视为已批准 |
| 红线 R-A ~ R-J | 无 | 不新增座位 / 不改宿主共享层 / 不写项目文件 |

## 4. 实现路径对比

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（选定）** | 纯函数 / 菜单 / hook 上移 `src/client/kernel/`（`mention.js` / `mention-view.js` / `mention-field.js`）；sketches 改为消费；tasks 新增只读技能路由 + 正文接入 | kernel 新增 3 个文件；sketches 删 2 个文件、改 VM 与常量；tasks 改 Model / 常量 / 视图 / 样式 + host 路由 | 迁移面大，但行为可由既有探针逐条守住；两处输入共用一份实现 | 推荐：正是用户要的「抽象成功能模块再复用」 |
| B | 保留 sketches 实现，把 `uiMentionOf/OptionsOf/ApplyOf` 与 `UiMentionMenu` 复制一份进 tasks | tasks 新增 2~3 个文件 | 改动小，但触发判据 / 排序 / 写回出现第二份实现；下次改口径必漂 | 否决：违反 INV-1 |
| C | 把检索抽成独立 npm 包 / 新能力 | 新包 + 构建链 | 为一个客户端交互引入包边界与版本管理，宿主注入与零依赖都变复杂 | 否决：收益不抵代价，且不解决「跨能力经 kernel」 |

> 选 A：用户当轮明确说「抽象成功能模块，然后为任务详情的正文部分添加这个功能」；B 的实现成本低但留下
> 第二份真相，C 与 INV-4 的零依赖口径冲突。任务正文的下拉**不沿用**画布贴光标行的量测（那是画布
> 滚动容器的特定解法），只复用菜单本体与状态机；在正文输入框下方绝对定位展开，不顶动表单。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/kernel/mention.js`（新） | 触发符表（`skill=/`、`page=@`）、`MENTION_LIMIT`、`MENTION_TEXT` 默认文案、`uiMentionOf(text, caret, {kinds})`、`uiMentionOptionsOf`、`uiMentionTokenOf`、`uiMentionApplyOf`、`uiMentionKeyOf`、`uiInputCaretOf` |
| `src/client/kernel/mention-anchor.js`（新，从 sketches 平移） | `uiMentionPlacementOf` 与尺寸常量；画布浮层继续用 |
| `src/client/kernel/mention-view.js`（新） | `UiMentionMenu`（收 `text` 覆盖，默认 `MENTION_TEXT`）与菜单基础样式；sketches / tasks 共用 |
| `src/client/kernel/mention-field.js`（新） | `useMentionField`：mention / index / anchor / caret 状态 + 输入 / 移动 / 关闭 / 应用；`kinds` 限定可触发种类 |
| `src/client/kernel/theme.js` | 菜单基础样式 `.vibe-mention*` 进基础块（跨能力共用） |
| `src/client/capabilities/sketches/*` | `constants` 只留别名；删 `model/mention.js`、`model/mention-anchor.js`、`view/ui-mention.js` 中的菜单本体；`view/ui-mention.js` 只留 `uiMentionAnchorOf` / `UiMentionLayer`；`use-ui-panel` 改用 `useMentionField` |
| `src/client/capabilities/tasks/constants.js` | `TASKS_PATHS.skills` + 正文检索文案 |
| `src/client/capabilities/tasks/model/task-api.js` | `fetchTaskSkills({ projectPath })` + 技能条目归一化（复用 kernel `normalizeSkillEntry`） |
| `src/client/capabilities/tasks/viewmodel/use-task-skills.js`（新） | 按 `projectPath` 读技能清单，空项目 / 失败降级 |
| `src/client/capabilities/tasks/view/task-body-field.js`（新） | 正文输入框 + 下拉菜单；`/` 触发、键盘、写回、光标复位 |
| `src/client/capabilities/tasks/view/task-detail.js` | 正文改用 `TaskBodyField` |
| `src/client/capabilities/tasks/view/theme.js` | 正文字段 `position: relative` + 下拉绝对定位（不顶动表单） |
| `src/host/capabilities/tasks/controller/operations.js` | `skills({ project })`：注入 `readSkills`，只读返回 `{ path, skills, skillsError }` |
| `src/host/capabilities/tasks/controller/handlers.js` | `skills` GET handler |
| `src/host/capabilities/tasks/index.js` | descriptor 新增 `GET /tasks/skills`（version 2 → 3），接收 `readSkills` |
| `src/index.js` | 组合根晚绑定注入 `projects.operations.projectSkills` 给 tasks（与 sketches 同一口径） |
| `scripts/build-client.mjs` | 新 kernel 文件进 `SOURCES`；sketches 旧文件出清单 |
| `scripts/probe-client.mjs` / `scripts/probe-host.mjs` | 触发种类 / 任务正文输入与写回 / 技能读面正常 + 降级 / 路由表 |
| `docs/modules/index.json` | 新 kernel 单元；`ui-mention` 归属迁移；tasks 相关单元 `updatedIn` |
| `README.md` / `docs/roadmap.md` / `docs/roadmap-archive.md` / `docs/changes/README.md` / `docs/changelog.md` / `docs/decisions.md` / `docs/structure.md` / `docs/sketches.md` / `AGENTS.md` | 版本、需求窗口、决策与结构说明 |

## 6. 行为变化

- 任务详情（看板抽屉 / 主页详情弹层 / 新建任务弹层）的**正文**输入 `/` 会弹出「本项目的技能」下拉；
  选中后正文插入 `/技能id ` 并把光标放到空格后；`Esc` 关闭；没关联项目 / 项目未纳管 / 读失败时
  下拉给空态与原因说明。`@` 在正文里不触发检索（仍是普通字符）。
- UI/UX 标注输入行为不变（仍是 `/` 技能 + `@` 页面、贴光标行浮层）。
- host 新增只读路由 `GET /tasks/skills?project=<绝对路径>`；失败也回 200 + `skillsError`（技能检索坏了
  不该让任务详情打不开）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| kernel 迁移改动面大，漏改某处导致标注检索回归 | 标注输入弹不出菜单 / 插入错位 | 既有 client 探针 27.18 全量守；`git revert` 本次提交 |
| 新路由增加 tasks 能力面 | 路由表断言 / 文档计数变化 | 只读路由，删除 descriptor 行即可回退；回滚提交 |
| 任务正文里 `/` 与普通路径写作冲突 | 如 `a/b` 误弹 | 复用既有边界判据（左侧 ASCII 记号不触发），探针覆盖 |

## 8. 验证

- `pnpm check` 全绿（含 `build-client` 源码清单、host / client 探针、文档闸门、台账）；
- client 探针：`uiMentionOf` 的 `kinds` 限定（只开 skill 时 `@` 不触发）、任务正文 `/` → 输入 / 选候选 /
  写回 `/技能id` + 光标、技能读面失败时的空态说明；
- host 探针：`GET /tasks/skills` 正常返回项目技能、缺项目 → 400、缺 projects 注入 → 空清单 + `skillsError`、
  路由表含新路径；
- 实机：重启 profile 的 GUI → 打开任务管理 → 点一条任务 → 正文输入 `/` → 选中技能 → 插入纯文本；
- 验收：任务正文可只靠键盘完成「输入 `/` → `↓↓` → `Enter`」，插入后没有推送表单布局（下拉绝对定位）。

## 9. 需要你拍板

- [x] 实现路径：用户当轮已明确「抽象成功能模块 + 任务正文复用」，按推荐 A 视为已批准；
- [x] `@` 页面检索暂不接（用户原话「@检索UI示意图的功能暂时不加」）；
- [ ] 实机验收与合并由你在任务详情手动触发。

## 10. 实施记录

- **路径 A 落地**：`kernel/mention.js`（触发 / 候选 / 记号 / 写回 / 键盘 / 光标）、`mention-anchor.js`（画布浮层坐标）、
  `mention-field.js`（`useMentionField`）、`mention-view.js`（`UiMentionMenu`）、`skills.js`（技能条目归一化）五个新文件；
  sketches 删除原 `model/mention.js` / `model/mention-anchor.js`，VM 改调 hook，画布只留 `uiMentionAnchorOf` / `UiMentionLayer`；
  菜单基础样式从 sketches 样式块移进 kernel 基础块（类名保持 `.vibe-ui-mention*`）。
- **任务正文**：`TaskBodyField` + `useTaskSkills` 新增，`TaskDetail` 的正文改用前者；只开 `skill`，`@` 不触发。
  host 新增 `GET /tasks/skills?project=`（descriptor version 3），组合根用晚绑定闭包注入 `projects.operations.projectSkills`；
  缺注入 / 读失败回 200 + `skillsError`，空 project 回 400。
- **偏差**：任务正文下拉**没有**沿用画布「贴光标行」的镜像量测，而是在输入框下方绝对定位——任务详情是滚动表单，
  贴光标行的收益小、滚动后锚点失效的代价大；菜单本体、触发、键盘、写回仍是同一份。`@` 按用户要求未接。
- **验证结果**：`pnpm check` 全绿（host 188 项 / client 224 项；台账 63 单元 / 120 文件全覆盖；检索自测 31/31）。
  工作树里跑 `check-docs` 需让 `../../AGENTS.md` / `../../docs` 指向源检出同深度（本次用临时符号链接验证后已移除），
  这是工作树路径深度造成的、与改动无关；源检出深度下无此问题。
- **遗留**：实机验收（重启 profile 的 GUI → 任务详情正文输入 `/`）由用户在任务详情手动触发；`@` 页面检索若以后要接，
  只需给 `TaskBodyField` 的 `kinds` 加 `'page'` 并补 pages 来源，kernel 不需要再改。
