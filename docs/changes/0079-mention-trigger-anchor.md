---
status: done            # draft | approved | done | rejected
created: 2026-11-16
approved: 2026-11-16    # 用户派单任务正文已明确指定三项，按 changes/README「不需要提案的改动」视为已批准
scope: src/client/kernel, src/client/capabilities/tasks, src/client/capabilities/sketches, scripts, docs
requires: R-82
summary: `/` 检索触发边界对齐 DSH 官方 composer（行首 / 空白 / 标点后），任务正文下拉改贴 `/` 弹出，预选行高亮可见（R-82）
issue: 任务正文的 `/` 技能下拉「始终触发」、菜单钉在输入框下方而不是 `/` 的位置、预选行没有可见高亮
---

# 0079 `/` 检索：触发边界对齐官方 + 菜单贴符号弹出 + 预选可见

> 并行分支纪律（v0.68.0）：本分支只写本提案与事实分片；`README` / `package.json` / `roadmap` / 索引 / 台账 index /
> `lib/` 产物由合并点 `node scripts/integrate.mjs` 收尾。版本条目见
> [`docs/changelog/pending-mention-trigger-anchor.md`](../changelog/pending-mention-trigger-anchor.md)。

> 关联需求：[R-82](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 前置：[0073](0073-annotation-mentions.md)（`/` `@` 检索）· [0074](0074-mention-popover.md)（悬浮层贴符号）·
> [0075](0075-mention-reuse-task-body.md)（检索上移 kernel、任务正文接入）

## 1. 背景与问题

任务详情正文（`TaskBodyField`）的 `/` 技能下拉是 v0.66.0 从 UI/UX 标注输入抽到 kernel 的同一份实现，
但**位置与触发口径没有跟着画布那套一起升级**。用户 2026-11-16 派单任务正文原话（三条）：

1. 「当前 `/` 命令的下拉菜单是始终触发的，我需要改成和 dsh 官方会话输入框类似，**只在光标位置的 `/` 才会触发，
   且要保证前面无字符。空格 + `/` 也能触发**」；
2. 「菜单的悬浮位置有点问题，要修改成 `/` 的位置弹出」；
3. 「下拉菜单的预选也有问题，**预选没有颜色变化，看不到当前选择**」。

### 现状根因

- **触发太宽**：`kernel/mention.js` 的 `uiMentionBoundaryOf` 判据是「左侧不是 ASCII 记号字符就触发」，
  `用/pro`、`请参考/project-ui` 都弹（v0.64.0 的原始理由是「中文没有词间空格」）。DSH 官方 composer 的判据是
  **word-boundary**：字母 / 数字 / 下划线（`\p{L}` 含中文）之后不弹，只有行首 / 空白 / 标点后弹
  （`packages/client/ui-input-trigger/src/core/detect.ts` 的 `boundaryOk`，另有两个 URL 特例：`//` 的第二个斜杠、
  紧跟非空白 `:` 之后的 `/`）。所以用户体感是「只要打了斜杠就弹」。
- **位置不跟符号**：任务正文下拉是 CSS 钉在输入框下方（`.vibe-task-mention { top: calc(100% + 4px); left/right: 0 }`，
  见 [0075](0075-mention-reuse-task-body.md) §10 的「偏差」），不管 `/` 在第几行第几列都从输入框左下角弹，
  长正文里离光标很远。画布那套有镜像量测（`uiMentionAnchorOf`），但代码长在
  `capabilities/sketches/view/ui-mention.js` 里，tasks 不能 import 另一个能力（结构约束 §3）。
- **预选看不出来**：`.vibe-ui-mention-option[data-active='true']` 只把底色从 `--dsw-alias-bg-layer-2` 换成
  `--dsw-alias-bg-layer-3`，深色主题下两者几乎同色；而且 `↑↓` 移动高亮时列表**不滚动**，候选多时高亮行会跑出可视区。

## 2. 目标与非目标

- **目标**
  - 触发判据与 DSH 官方 composer 对齐（只收紧 `/`）：行首 / 空白（半角、全角、Tab、换行）之后、
    以及标点等非词字符之后才开菜单；左侧是字母 / 数字 / 下划线（含中文）时不开；
    `//` 的第二个斜杠、紧跟非空白 `:` 之后的 `/` 也不开（URL / 路径）。
  - 任务正文下拉**贴 `/` 那一行弹出**：横向对齐符号所在列、纵向贴该行（默认朝上，这一侧放不下才翻到下方），
    并按「可视裁剪盒」（视口 ∩ 抽屉等会裁切的祖先）限高；拿不到 DOM / 量测失败时**退回**现在「输入框下方整宽」的样子。
  - 预选行在深色 / 浅色下都能一眼看出：品牌色底 + 左侧指示条；`↑↓` 让高亮行滚进可视区。
- **非目标**
  - 不改 `@` 页面检索的口径（仍是「ASCII 记号集」边界：`看@dash` 继续触发，`user@host` 继续不触发）；
  - 不改候选排序 / 记号格式 / 写回（插入的仍是纯文本 `/技能id `）；
  - 不把任务正文改成富文本，不新增依赖，不动宿主渲染树与座位；
  - 不统一 `@` 与 `/` 的菜单样式，不改菜单文案与键位。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 是 | 触发判据仍只有 `kernel/mention.js` 一份；光标量测从 sketches 视图**上移** `kernel/mention-caret.js`，sketches / tasks 只传「包含块选择器」；落位算式仍是 `kernel/mention-anchor.js` 一份（新增 `uiMentionLayerOf` 供两处共用） |
| INV-2 双半身单向契约 | 否 | 纯 client 侧改动，不新增路由、不改 host |
| INV-3 永不 crash boot | 是 | 量测全段 try / catch + 能力守卫（缺 DOM / 缺包含块 / 缺 `closest` 都返回 null），菜单退回 CSS 兜底；styles 只增规则 |
| INV-4 零外部依赖 | 是 | 不引库、不引第三方定位；高亮用 `color-mix` + 宿主 `--dsw-*` 令牌并带 fallback |
| INV-5 副作用只在用户点击后 | 否 | 菜单 / 高亮全是只读渲染，不写盘 |
| INV-6 长任务不阻塞 | 否 | 无后台任务 |
| INV-7 面板与工具共用 operation 层 | 否 | 不动数据面 |
| INV-8 文档与代码同变更 | 是 | 本提案 + pending changelog + `docs/sketches.md`（触发口径那一行）+ 台账单元 `mention` / `tasks-body-mention` |
| INV-9 先提案后代码 | 是 | 本提案即其产物；三项均由用户在派单正文明确指定 |
| 红线 R-A ~ R-J | 无 | 不新增座位 / 不写用户仓库 / 不碰宿主共享层 |

## 4. 实现路径对比

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（选定）** | ①`kernel/mention.js` 的边界判据换成 DSH 官方 word-boundary（`MENTION_WORD_CHAR` + `//` / `:/` 特例）；②镜像量测上移新文件 `kernel/mention-caret.js`（`uiMentionCaretOf(node, at, selector)`，附带「可视裁剪盒」），`kernel/mention-anchor.js` 的落位算式扩展 `inset` / `container` 并新增 `uiMentionLayerOf(anchor)`；③sketches 只留一句 `closest('[data-vibe-ui-canvas]')` 的绑定，tasks 传 `[data-vibe-task-body]` 并把锚点交给已有的 `mentionInput` 通道；④kernel 基础块加强 `[data-active='true']` 高亮 + 菜单自己把高亮行滚进可视区 | kernel 3 个文件（1 新）+ sketches 1 个视图 + tasks 视图 / 样式 + 样式基础块 + 探针 | 改动集中在 kernel，两处输入同一份判据；风险是量测与宿主 DOM 差异（`position` 包含块、抽屉裁切）——由 `maxHeight` + 翻转 + 探针的无 DOM 兜底覆盖 | 推荐：口径统一、不再有第二份量测 |
| B | 只改 tasks：给 `uiMentionOf` 加 `boundary: 'strict'` 参数，量测代码复制一份进 tasks 视图 | tasks 2 个文件 + kernel 小改 | 改动最小，但出现第二份镜像量测（INV-1），且两处 `/` 触发口径不同（标注输入仍贴着中文弹），下次改还要改两处 | 否决：用户点名的是「和官方类似」的通用口径，不该只长在一个输入框上 |
| C | 菜单改 `position: fixed` + 视口坐标 | tasks 视图 + 样式 | 少算包含块，但宿主有 `container-type` / `contain: layout` / 卡片动画 `transform`，`fixed` 的包含块会变成那个祖先（D63 已因此否决 toast 的 `fixed`），坐标整体偏 | 否决：与 D63 的定位口径冲突，实机易偏 |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/kernel/mention.js` | `MENTION_WORD_CHAR` / `MENTION_AT_MARKER` 常量；`uiMentionBoundaryOf(value, index, char)` 换官方 word-boundary 判据；扫描遇到不合格斜杠改为继续往左扫（与官方 `detectTrigger` 一致）；文件头口径注释更新 |
| `src/client/kernel/mention-caret.js`（新） | `uiMentionCaretOf(node, at, selector)`：镜像量测光标点（从 sketches 平移）+ 可视裁剪盒（视口 ∩ 裁切祖先，换算到包含块坐标）+ `bounds` / `inset` / `container` |
| `src/client/kernel/mention-anchor.js` | `uiMentionPlacementOf` 支持 `inset` / `container`（宽度、横向夹取、上下空间都按可视盒算；默认值 = 老语义）；新增 `uiMentionLayerOf(anchor)`（判定 + 内联样式，朝上钉 `bottom`、朝下钉 `top`） |
| `src/client/kernel/mention-view.js` | 菜单把 `[data-active='true']` 那行滚进列表可视区（`useEffect` + `textContent` 前后夹取，无 DOM 时静默跳过） |
| `src/client/kernel/theme.js` | `.vibe-ui-mention-option[data-active='true']` 改成品牌色底（`color-mix`）+ 左侧指示条；补注释说明「预选要一眼可辨」 |
| `src/client/capabilities/sketches/view/ui-mention.js` | 删掉 60 行镜像量测，`uiMentionAnchorOf` 只做 `uiMentionCaretOf(node, at, '[data-vibe-ui-canvas]')`；`UiMentionLayer` 改用 kernel 的 `uiMentionLayerOf` |
| `src/client/capabilities/tasks/view/task-body-field.js` | `onChange` 时量光标锚点并交给 `mentionInput`；菜单按锚点落位（`data-vibe-task-mention-place="above|below"`），没有锚点时给 `none` 走 CSS 兜底 |
| `src/client/capabilities/tasks/view/theme.js` | `.vibe-task-mention` 只留定位壳（`position: absolute` / 层级 / 列布局），仅 `[data-vibe-task-mention-place='none']` 保留「输入框下方整宽」兜底 |
| `src/client/app-probe.js` | 探针面补 `uiMentionCaretOf` / `uiMentionLayerOf` |
| `scripts/build-client.mjs` | `SOURCES` 增 `kernel/mention-caret.js` |
| `scripts/probe-client.mjs` | 触发口径断言（中文 / 词字符后不弹、空格 / 换行 / 标点后弹、`//` 与 `:/` 不弹）；`uiMentionLayerOf` / `uiMentionPlacementOf` 的 `inset` / `container` 夹取；任务正文「没有锚点时退回兜底」「`用/` 不弹菜单」；预选高亮样式断言 |
| `docs/changes/0079-*.md`（本文件） | 提案 + 实施记录 |
| `docs/changelog/pending-mention-trigger-anchor.md` | 版本条目分片（`summary:` 供 integrate 生成横幅与索引） |
| `docs/sketches.md` | 手势表里 `/` 触发条件那一行改成新口径 |
| `docs/modules/units/mention.json` / `tasks-body-mention.json` / `tasks-board-theme.json` | `owns` 增 `mention-caret.js`、`exports` 增 `uiMentionCaretOf` / `uiMentionLayerOf`、`guard` / `whenToUse` / `keywords` 与 `updatedIn` 同步 |

## 6. 行为变化

- `/` 技能检索的触发边界面收窄（**两处输入共用**）：
  - 行首 `⌘ /` ✅、空格后 `看 /` ✅、换行后 ✅、全角空格后 ✅、标点后 `看（/` ✅；
  - 中文 / 英文 / 数字紧贴 `/`（`用/pro`、`a/b`、`步骤1/2`）❌ 不再弹；`//`、`a:/pro` ❌ 不弹。
- `@` 页面检索口径不变（`看@dash` 仍弹，`user@host` 仍不弹）。
- 任务正文下拉改成贴 `/` 那一行：朝上为主、空间不足翻到下方、按可视区域限高；拿不到 DOM（探针 /
  极端环境）时行为与 v0.68.0 相同（输入框下方整宽）。
- 预选行有品牌色底 + 左侧色条；`↑↓` 移动时高亮行自动滚进可视区。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 触发口径收紧后，标注输入里「紧贴中文打 `/`」的老习惯失效 | 用户要先打一个空格才弹菜单（这是本次要求本身） | 只想恢复标注侧旧行为时，把 `uiMentionBoundaryOf` 的 `MENTION_WORD_CHAR` 分支按调用方 `kinds` / 新参数分流（proposal 路径 B）；本次提交整体 `git revert` 也可 |
| 量测在宿主的嵌套滚动容器里算错包含块 | 菜单偏移 / 被裁 | `try/catch` + `closest` 缺失即返回 null → 退回 CSS 兜底（仍可用）；`maxHeight` 由可视盒给出，最坏只是矮一点 |
| `position: absolute` 的基准变了（`.vibe-task-body-field` 仍是 `relative`） | 菜单跑到别处 | `.vibe-task-body-field { position: relative }` 保持不变；`data-vibe-task-mention-place` 可在实机一眼看出走的是哪条分支 |
| 高亮样式改过头（浅色主题晃眼） | 视觉噪声 | 全用 `--dsw-alias-*` 令牌 + `color-mix` 透明度 16%，不写死颜色；回滚只改回一条 CSS |

## 8. 验证

- `node scripts/build-client.mjs` + `node --check lib/client.js`：产物与源码一致；
- `node scripts/probe-client.mjs`：新增 / 修改断言
  - `uiMentionOf('用/pro', 5) === null`、`uiMentionOf('看 /pro', 6)` 命中、`uiMentionOf('看\n/pro', 7)` 命中、
    `uiMentionOf('看（/pro', 6)` 命中、`uiMentionOf('steps 1/2', 9) === null`、`uiMentionOf('a:/pro', 6) === null`、
    `uiMentionOf('看 :/pro', 8)` 命中、`uiMentionOf('//pro', 4) === null`；
  - `@` 口径回归：`uiMentionOf('看@dash', 7)` 命中、`uiMentionOf('user@host', 9) === null`；
  - `uiMentionPlacementOf({ caret, bounds, inset, container })`：可视盒有内缩时横向夹取 / 限高按内缩后的盒子算；
  - `uiMentionLayerOf(anchor)`：朝上给 `bottom`、朝下给 `top`，无锚点时样式不炸；
  - `uiMentionCaretOf(null, 0, '[data-vibe-ui-canvas]') === null`（无 DOM 兜底）；
  - 任务正文：`用/` 不弹菜单；`看 /` 弹菜单且没有锚点时 `data-vibe-task-mention-place === 'none'`；
  - kernel 基础块里 `[data-active='true']` 带品牌色（`color-mix` + `--dsw-alias-state-business-primary`）。
- `node scripts/probe-host.mjs` / `node scripts/build-modules.mjs --check`：与本改动无关的部分保持全绿；
- `node scripts/check-docs.mjs --branch`：本分支改动后的文档配对 / 索引 / 版本一致；工作树路径深度导致的
  `../../AGENTS.md` 悬空是**既有**问题（基线同样 6 条），在源检出深度下复核；
- 实机（需用户重启 profile 的 GUI，插件经 `link:` 加载）：
  1. 新建任务 → 正文里先打「测试」再打 `/` → **不弹**；打「测试 /」→ 弹，且菜单贴在斜杠那一行左侧；
  2. `↑↓` 上下移动 → 预选行有品牌色底 + 左侧色条，且移出可视区时自动滚进来；
  3. 正文滚到抽屉底部再打 `/` → 菜单翻到光标上方，不超出抽屉；
  4. UI/UX 标注输入里 `看 /pro` 同样弹、而且同样贴光标行（回归）。
- 验收标准：上面 4 步都符合预期，`pnpm check`（源检出）全绿，任务正文插入后正文仍是纯文本 `/技能id `。

## 9. 需要你拍板

- [x] 三项都按派单正文原话实现（用户当轮明确指定，视为已批准）；
- [ ] **触发口径的适用范围**：本次是**全局收紧**（标注输入与任务正文共用一份判据，`用/` 在 UI/UX 标注里也不再弹）。
      若希望标注输入保持「紧贴中文也弹」，请回一句，改成按能力传 `boundary` 参数（路径 B 的变体）。
- [ ] `@` 页面检索的边界口径**没动**（仍可在中文正文后直接触发），如果也要按官方 word-boundary 收紧，请说一声。

## 10. 实施记录

- **落地**：
  - `kernel/mention.js`：`MENTION_WORD_CHAR`（`\p{L}\p{N}_`）阻断 + `//` / 紧跟非空白 `:` 两个 URL 特例；
    扫描遇到不合格斜杠改为继续往左（与官方 `detectTrigger` 一致）；`MENTION_AT_MARKER` 保持上一版 ASCII 记号集。
  - `kernel/mention-caret.js`（新）：镜像量测从 sketches 视图上移；多一个可选 `boundsSelector`（缺省 = 包含块），
    可视裁剪盒 = 基准盒 ∩ 视口 ∩ 会裁切 / 滚动的祖先（最多 32 层），返回 `bounds` / `inset`（可为负）/ `container`。
  - `kernel/mention-anchor.js`：`uiMentionPlacementOf` 支持 `inset` / `container`（默认值 = 老语义，画布行为不变）；
    新增 `uiMentionLayerOf(anchor)`（朝上钉 `bottom`、朝下钉 `top`），两处输入共用。
  - `kernel/mention-view.js`：`↑↓` 后把 `[data-active='true']` 那行滚进列表可视区（只改列表 `scrollTop`，不连带滚祖先）。
  - `kernel/theme.js`：预选行 = 品牌色 16% 底（`color-mix`）+ 左侧 2px inset 指示条。
  - `capabilities/sketches/view/ui-mention.js`：删镜像量测，只留 `uiMentionAnchorOf = uiMentionCaretOf(node, at, '[data-vibe-ui-canvas]')`
    的绑定；`UiMentionLayer` 改用 `uiMentionLayerOf`。
  - `capabilities/tasks/view/task-body-field.js`：在检索里量**触发符**位置（不是光标，继续输入不漂）并交给已有的
    `mentionInput` 锚点通道；落地属性 `data-vibe-task-mention-place="above|below|none"`。
  - `capabilities/tasks/view/theme.js`：`.vibe-task-mention` 只剩定位壳，`place='none'` 才退回「输入框下方整宽」。
- **偏差（相对提案 §5）**：
  1. `@` 的口径**没有**跟着收紧（提案 §9 已标出）：用户点名的是 `/`，`看@dash` 仍触发；
  2. 量测拆成「包含块」+「裁剪盒」两个选择器（tasks 传抽屉 `[data-vibe-task-drawer]`）——只用包含块会把
     `bounds` 缩到输入框壳那一两百像素，菜单会被压到 96px 高；
  3. 量的位置是**触发符**而不是光标（提案原文写「光标点」）：两者只在「已输入关键词」时有差别，贴 `/` 才是用户要的；
  4. 预选的「滚进可视区」落在 `mention-view.js`（菜单本体）而不是各能力视图：两处菜单共用一份。
- **验证结果**：`node scripts/build-client.mjs --check` 与源码一致；client 探针 227 项、host 探针 191 项全绿；
  台账 63 单元 / 122 源码文件全覆盖（`--allow-stale-index`，index 由合并点重生成）、检索自测 31/31；
  `node scripts/check-docs.mjs --branch` 在源检出深度下全绿（本工作树路径更深，`../../AGENTS.md` 等 6 条悬空是
  既有基线问题，与本次改动无关）。
- **遗留**：①实机验收（重启 profile 的 GUI → 任务详情正文 `/`）由用户在合并后做；②`docs/roadmap.md` 的 `R-82` 行、
  `docs/decisions.md` 的 `D70` 行、`docs/changes/README.md` 索引由合并点补（见 §11）。

## 11. 交给合并点（分支不写共享账本）

- `docs/roadmap.md`：登记 `R-82`「`/` 检索触发边界对齐官方 + 任务正文贴符号弹出 + 预选可见」（本提案）。
- `docs/decisions.md`：追加一行 `D70`（**`/` 触发判据 = DSH 官方 composer 的 word-boundary；任务正文下拉改贴光标，量测上移 kernel**）——
  修订 D66 的「任务正文下拉不沿用画布贴光标的量测」与 D62/D63 的「中文紧贴也触发」。
- `docs/changes/README.md`：本提案索引行与「活跃提案」由 `node scripts/integrate.mjs` 重生成。
