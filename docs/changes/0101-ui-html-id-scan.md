---
status: done           # draft | approved | done | rejected
created: 2026-11-25
approved: 2026-11-25   # 用户批准后填写（日期）
scope: src/client/capabilities/sketches/model, scripts/probe-client.mjs, src/assets/skills/project-ui, docs/sketches.md
requires: R-102
summary: data-vs-id 采集只认真实开始标签：CSS 属性选择器 / 注释 / 脚本里的同名串不再算声明，消除 DUPLICATE_ID 误报并修好悬空判定
issue: 页面在 <style> 里用 [data-vs-id="x"] 属性选择器时，画布误报「data-vs-id 重复」；同一份采集口径还让已删除元素的旁注不再判悬空
---

# 0101 UI 页面稿 `data-vs-id` 采集只认真实标签

> 并行分支纪律（v0.68.0）：分支只写本提案与分片，不要改 `README` / `package.json` / `roadmap` / 索引 / 台账 index；
> 版本条目写成 `docs/changelog/pending-<slug>.md`，由合并点的 `node scripts/integrate.mjs` 分配版本号。

> 关联需求：[R-102](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> · 契约文档：[sketches.md](../sketches.md) · 技能口径：`project-ui` 的 `references/format.md`

## 1. 背景与问题

**现象**（用户实机报错）：画布问题条里一条红字

```
错误：data-vs-id 重复：uh-chip-all（全页唯一才能稳定标注）。
```

**实测**：`.vibe-studio/sketch/vibe-studio-uiux-home.html` 里 `uh-chip-all` 只有**一个真元素**（页态头的「全部」chip 按钮），
其余命中都在 `<style>` 里的 CSS 属性选择器：`html[data-vibe-ui-scene-view="status"] .chip[data-vs-id="uh-chip-all"]`。
同页的 `uh-chip-upgrade` / `uh-chip-obsolete` 一模一样；另外三份页面稿没命中（因为它们没用这种写法）。

**复现**（不用开 GUI）：

```bash
node -e "const s=require('node:fs').readFileSync('.vibe-studio/sketch/vibe-studio-uiux-home.html','utf8');const ids=[...s.matchAll(/data-vs-id\s*=\s*(\"|')([^\"']*)\1/gi)].map(m=>m[2]);console.log(ids.filter((x,i)=>ids.indexOf(x)!==i))"
# => [ 'uh-chip-all', 'uh-chip-all', 'uh-chip-all', 'uh-chip-upgrade', 'uh-chip-obsolete' ]  ← 每条都多算了 CSS 里的那一处
```

**根因**：`uiElementIdsOf`（`src/client/capabilities/sketches/model/ui-html.js`）对**整份文件文本**跑
`/data-vs-id\s*=\s*("..."|'...')/gi`，不区分 `<style>` / `<script>` / HTML 注释——自己 CSS 里的选择器被当成元素声明。
而这份采集被两个消费者共用：`uiPageProblemList`（唯一性 / 问题条）与 `use-ui-panel` 的 `idsOfPage`（悬空判定）。

**影响面**（三条，第 2 条才是真痛点）：

1. 误报 `DUPLICATE_ID`（error 级红条）。只是提示、不阻断标注，但页面看着像坏页，用户会当成自己的错去改 HTML。
2. **悬空判定失效**：元素删了、它的 CSS 选择器还留在 `<style>` 里时，`uiDanglingItems` 认为目标「还在页面里」，
   于是旁注不再提示悬空——用户会把指向已不存在元素的标注原样发给 AI，AI 只能猜位置。
3. **口径不一致**：`scene.js` 的 `uiSceneScanTagsOf` 只认标签，所以同一个 id 在 CSS 里不进场景映射，
   却被 `uiElementIdsOf` 算作「页面里的元素」；同一个概念两份采集。

**不改会怎样**：任何用 `[data-vs-id=…]` 属性选择器写 CSS 的页面（本仓自举页已中招；项目内 AI 常这么写以避开额外类名）
都会被判红，且第二、三条后果不会自己消失。

## 2. 目标与非目标

- **目标**
  1. `data-vs-id` 采集只认**真实开始标签的属性区**：`<style>` / `<script>` 文本、HTML 注释里的同名串一律不计；
  2. 唯一性判定与悬空判定继续共用**同一份采集**（一个函数，不在调用点各扫一遍）；
  3. 真重复（同一 id 出现在两个元素上，含变体 / 覆盖层）仍报 `DUPLICATE_ID`，行为不回退；
  4. 补探针断言 + 在格式文档写一行采集口径。
- **非目标**
  - 不改命名规则（kebab-case / 长度上限 / 全页唯一）与问题码集合；
  - 不引入 DOM 解析依赖，也不给 client 装 jsdom：仍是零依赖字符串扫描（INV-4）；
  - 不把 `<pre>` / `<textarea>` 里贴的**示例标签**升级成「合法 id」语义（见 §7 已知边界）；
  - 不动场景解析（`data-vs-variant` / `data-vs-overlay` / `data-vs-opens`）的语义；
  - 不给已有页面批量改 id（`uh-*` 等锚点保持不变，改页面等于改用户标注的落点）。
- **规模判定**：这是**单文件内部实现**的收口（函数返回值形状不变、没有路由 / schema / 可见布局变化），
  按轻量走：跳过对齐流程的前端画稿一步（问题条内容变化由既有渲染承载，不新增界面），
  后端一步收敛为「采集函数的输入 / 输出不变、只改内部判定」。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 是（收窄为更单源） | 采集仍只在 `ui-html.js` 一处；B 路径会顺手把「标签扫描」也收敛成一份，避免 A 之后还剩两份口径 |
| INV-2 双半身单向契约 | 否 | 只动 client Model，不新增路由 / 不碰 host |
| INV-3 永不 crash boot | 是（需守） | 剥离函数对坏输入（非字符串 / 未闭合标签）只降级为原串，不抛 |
| INV-4 零外部运行时依赖 | 否 | 仍纯字符串处理，`lib/` 自包含 |
| INV-5 副作用只在用户点击后 | 否 | 纯读，不写盘；页面 HTML 不动 |
| INV-6 长任务不阻塞 | 否 | 同步纯函数，页面体积有 512 KB 上限兜底 |
| INV-7 面板与工具共用 operation 层 | 否 | 本项不涉及 host operation |
| INV-8 文档与代码同变更 | 是 | 同变更更新 `docs/sketches.md` 一句 + `project-ui` 的 `format.md` 问题码表 + 台账单元 `updatedIn` |
| INV-9 先提案后代码 | 是 | 本提案即为其产物 |
| 红线 R-A ~ R-J | 无 | 不动写盘、执行、合并、重启口径 |

## 4. 实现路径调研（≥ 2 条，先问用户选哪条）

### 路径 A（推荐）：先剥「非标记文本」再跑现有正则

- **做法**：`ui-html.js` 加一个 `uiMarkupSourceOf(html)`：去掉 HTML 注释与 `<script>` / `<style>` 的内容（保留标签本身），
  `uiElementIdsOf` 改成「先剥、再跑现有 `data-vs-id` 正则」。返回值仍是 id 数组，两个消费者零改动。
- **改动面**：1 个文件 2 个函数；探针补断言。
- **代价与风险**：最小。残留边界 = 属性值里提到 `data-vs-id` 的文本（例如 `data-vs-hint="加 data-vs-id=foo"`）仍会被算成声明；
  以及字符串里写 `</style>` 这类不合规内容——本身已在 `data-vs-id` 规范之外，不追。
- **结论**：推荐。用一个点消掉两类误报（CSS 选择器 + 注释掉的原型），悬空判定同时修好。

### 路径 B（彻底）：统一走标签扫描器

- **做法**：把 `scene.js` 的 `uiSceneScanTagsOf` 提升成共享扫描器（改名 `uiTagsOf` 或保留现名、由 `ui-html.js` 复用），
  `uiElementIdsOf` 改为「按开始标签 + 引号感知的属性区」取 `data-vs-id`；扫描前先剥注释。
- **改动面**：`ui-html.js` + `scene.js` 两个文件（扫描器迁移 + 调用点改名）+ 探针 + 台账两个单元。
- **代价与风险**：中。收益是与场景解析真正同一口径（文本里裸写的 `data-vs-id="x"` 也不算声明，A 会算）；
  代价是动到 R-100 场景解析的既有实现，回归面比 A 大，且要同步 `build-client.mjs` 的顶层判重与两条台账条目。
- **结论**：口径最干净；若你更在意「以后不再出第二份采集」，选它。

### 路径 C（不推荐）：不改代码，改规范

- **做法**：在 `project-ui` 技能与 `format.md` 里禁止用 `[data-vs-id]` 属性选择器，要求改成类选择器，现有页面手工改名。
- **代价与风险**：0 代码改动，但把工具缺陷转嫁给页面作者；**别的项目 / 别的 AI 写的页面不看这条约束**，误报照旧；
  而且「悬空判定失效」（§1 第 2 条）完全不修——那才是真会误导协作的后果。
- **结论**：不推荐；只适合当路径 A / B 的附带建议（同类问题别再犯），不能当修法。

> **停在这里**：请在 §9 选 A / B / C；选 A 或 B 我都按上面的改动清单实施，选 C 我改文档并同步技能。

## 5. 改动清单（按所选路径；实施时逐项确认）

| 文件 | 改动 | 台账 |
|---|---|---|
| `src/client/capabilities/sketches/model/ui-html.js` | `uiElementIdsOf` 采集口径（A：加剥离函数；B：改标签扫描） | `docs/modules/units/ui-html-spec.json`（`updatedIn` / `guard`） |
| `src/client/capabilities/sketches/model/scene.js` | 仅 B：扫描器提升 / 改名 | `docs/modules/units/ui-scene-model.json` |
| `scripts/probe-client.mjs` | 补断言：① CSS 属性选择器不算声明；② 注释里的伪标签不算声明；③ 真重复仍报 `DUPLICATE_ID`；④ 悬空判定不再被残留选择器喂成「没悬空」 | —— |
| `src/assets/skills/project-ui/references/format.md` | 问题码表补一句采集口径（只认开始标签；CSS / 注释里的同名串不计） | —— |
| `docs/sketches.md` | §格式表「可标注」一行补充同一句口径 | —— |

> `lib/client.js` 由 `node scripts/build-client.mjs` 重生成，不手写。

## 6. 行为变化

- **用户可见**：用了属性选择器的页面不再被报「data-vs-id 重复」，问题条回到只报真问题；页面 HTML 不用改一个字。
- **旁注**：元素删除后，残留 CSS 里的同名 id 不再让旁注「假装没悬空」，会照常出现悬空提示（更早暴露，避免误发）。
- **不变**：命名规则、问题码集合、错误级语义、场景解析、注解文件格式。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 剥离过头，把真重复也剥掉（例如整段 `<body>` 被误当成 style 内容） | 真重复漏报，标注又回到「不稳定」 | 剥离只针对注释 + `<script>` / `<style>` 的有界内容；探针保留「真重复仍报」断言；必要时 `git revert` 单提交 |
| 悬空判定变严 | 既有项目可能多出几条悬空提示（原本被残留选择器掩盖） | 属正确行为；用户按提示重挂目标或标完成即可，不需要回滚 |
| **已知边界（不在本提案修）**：`<pre>` / `<textarea>` 里贴的 `<div data-vs-id="x">` 示例仍会被计作声明 | 只有把整段示例代码放进页面才会触发 | 另开需求；本提案在文档里写清这条边界 |

## 8. 验证

**自动化**

```bash
node scripts/build-client.mjs && node --check lib/client.js   # 拼装 + 语法
node scripts/probe-client.mjs                                 # 新增断言 + 既有断言全绿
pnpm check                                                    # 双探针 + 文档闸门 + 台账闸门
```

- 最小复现（探针里断言）：`<html><head><style>.chip[data-vs-id="x"]{}</style></head><body><i data-vs-id="x"></i></body></html>`
  → `uiPageProblemList` **不含** `DUPLICATE_ID`；把 `<body>` 里再放一个 `data-vs-id="x"` 的元素 → **含** `DUPLICATE_ID`。
- 注释里写 `<!-- <i data-vs-id="y"></i> -->` → 不计入 id 集合（悬空判定不认它）。

**手动（需要重启 profile 的 GUI）**

1. UI/UX → 打开 `vibe-studio-uiux-home` → 问题条不再出现 `uh-chip-all` 重复；
2. 删掉页面里某个带 `data-vs-id` 的元素、保留它的 CSS 选择器 → 对应旁注显示「悬空」。

**验收标准**：`uiPageProblemList` 对本仓现有页面稿零 `DUPLICATE_ID`；上述两组最小 HTML 断言方向正确；`pnpm check` 全绿。

## 9. 需要你拍板

- [x] 选哪条实现路径：**A（剥离后扫）** —— 用户 2026-11-25 拍板；B / C 不采纳
- [ ] B 若要动 `scene.js` 的扫描器命名，是否允许改名（默认保留 `uiSceneScanTagsOf`，只在 `ui-html.js` 内复用）
- [ ] `<pre>` / `<textarea>` 里的示例标签是否顺手排除（默认不做，另开需求）

## 10. 实施记录

**2026-11-25（路径 A）**

- **实现**：`ui-html.js` 新增 `uiMarkupSourceOf`（剥 HTML 注释与 `<script>` / `<style>` 内容、标签本身留着），`uiElementIdsOf` 改为先剥再采；`uiPageProblemList` 与 `use-ui-panel` 的 `idsOfPage` 两个消费者零改动。
- **断言**：client 探针新增一节——CSS 属性选择器 / 注释 / 脚本字符串三种同名串都不算声明，真重复仍报 `DUPLICATE_ID`，删除元素后残留选择器仍判悬空。
- **实机回放**：本仓四份页面稿跑 `uiPageProblemList`，`DUPLICATE_ID` 全部为 0（此前 `vibe-studio-uiux-home` 报 3 处，全来自同一颗 chip 的 CSS 选择器）。
- **文档**：`docs/sketches.md` 格式表 + `project-ui` 的 `references/format.md` 问题码表各补一句采集口径（技能升到 1.10.0，基准与项目副本同步）；台账 `ui-html-spec` 补 `updatedIn` / `guard` / `exports`。
- **偏差**：无（B / C 未采纳，故未动 `scene.js` 与规范禁令）。
- **遗留**：`<pre>` / `<textarea>` 里贴的示例标签仍会被计作声明（§7 已登记，另开需求再处理）。
