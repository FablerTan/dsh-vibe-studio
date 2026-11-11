---
status: done
created: 2026-11-12
approved: 2026-11-12
scope: src/client/capabilities/sketches/view, scripts/build-client.mjs, docs/modules/index.json
requires: R-57
issue: sketches 的四个 View 文件都在 900~1600 行（theme 1581 / canvas 1226 / inspector 954 / panel 901），一个文件里装着多种视觉职责，改一处要在大段无关代码里找
---

# 0053 sketches View 按职责拆分（结构迁移批次 3）

> 关联需求：[R-57](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)

## 1. 背景与问题

[structure.md](../structure.md) §7 的迁移路线写着「批次 3 = `file-layer` 拆分」，诊断（[0049](../changes/0049-project-audit.md)）
每次都把 `sketches` 的 View 列为体量热点。当前四个文件：

| 文件 | 行数 | 里面装着什么 |
|---|---|---|
| `view/theme.js` | 1581 | 一条 `SKETCHES_STYLES` 模板串：页壳 / 清单 / 对话框 / 帮助 / 编辑器三栏 / 画布 / 元素视觉 / 插槽 / 弹层 / 问题面板 / 检查器 / 媒体查询 |
| `view/sketch-canvas.js` | 1226 | 编辑器上下文与几何换算 + 元素内容脸 + 画面外壳 + 弹层 + 拖拽放置 + `SketchCanvas` 组件 |
| `view/sketch-inspector.js` | 954 | 字段控件 + 元素检查器（493 行） + 画面检查器 + `SketchInspector` 装配 |
| `view/sketch-panel.js` | 901 | 清单视图 + 导入对话框 + 菜单 / 切换器 / 顶栏 / 横幅 + 工作条 / 问题 / 左栏 + `SketchPanel` 页壳 |

体量大本身不是耦合（诊断只记 `file-layer`、不计分），但它有三个实际成本：改右侧检查器要滚过整屏样式、
review diff 里混着无关段落、新增视觉区块时不知道规矩该往哪段加。

## 2. 目标与非目标

- 目标：按**视觉职责**把这四个文件拆成「一段一件事」的文件，每份 ≤ 600 行；`theme` 的样式串**逐字节不变**，
  组件行为与 vnode 结构零变化（client 探针 221 项断言一条不改）。
- 非目标：**不动** `use-sketch-editor.js`（777 行的编辑会话，属 `viewmodel`，拆 hook 状态机风险高、收益低）、
  `model/sketch-contract.js` / `sketch-elements.js`（`model` 层，词表与校验同源，拆开反而破坏单一源直觉）、
  `projects/view/workspace-panel.js`（另一个能力的批次）；不改任何契约 / 路由 / 样式规则 / 文案。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 否 | 词表 / 契约 / 投影仍在原处；拆的只是 View 内的组织 |
| INV-2 双半身契约 | 否 | 不碰 host、不改信封 |
| INV-3 永不 crash boot | 否 | 不新增顶层 DOM / window 访问；纯搬运 |
| INV-4 零外部依赖 | 否 | 仍零依赖；样式继续走令牌 + `registerStyleBlock` |
| INV-5 副作用 | 否 | 不新增写盘路径 |
| INV-6 / INV-7 | 否 | 无任务、无契约 |
| INV-8 文档与代码同变更 | 是 | structure §2 / §7、README 结构树与版本历史、AGENTS 目录地图、台账 `owns` / `updatedIn`、本提案 |
| INV-9 先提案后代码 | 是 | 本提案即产物（用户当轮「开始吧」指定本项） |
| 红线 R-A ~ R-J | 无 | 不 kill / 重启 DSH，不改 profile |

## 4. 实现路径调研

| 路径 | 做法 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| A 机械均分 | 按行数切（每 500 行一刀） | 四个文件 | 切点落在函数 / CSS 规则中间，需要人工再缝合；`theme` 的模板串容易被切坏（缺一行 = 样式错位，而探针只断言片段） | 不推荐 |
| B 按职责切（已选） | 按既有视觉区块 / 函数簇切：theme 分五段、canvas 分四段、inspector 分三段、panel 分三段；入口文件只留组件 / 拼接 | 四个入口 + 新增 15 个文件 + `SOURCES` + 台账 `owns` | 文件数变多、`SOURCES` 顺序成为新的隐性依赖（顺序错 = `const` 未初始化）；用「段文件先于入口文件」的固定顺序 + `--check` 兜住 | **已选** |
| C 只拆 theme | 只把 1581 行的样式串拆开 | 5 个文件 | 一半收益；`canvas` / `inspector` / `panel` 的体量与 review 成本不变 | 不推荐 |

> 选路：用户 2026-11-12「开始吧」（承接上一轮结论「下一步回代码批次 3」），按 B 直接实施。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `view/theme.js` | 1581 → 30 行：只做 5 段拼接（`join('')`）+ `registerStyleBlock('sketches', …)` |
| `view/theme/{shell,editor,canvas,slots,controls}.js` | **新增**：样式串五段（页壳+清单+对话框+帮助 / 编辑器三栏 / 画布+元素视觉 / 插槽 / 弹层+问题+检查器+媒体查询），逐段切片拼接后与原串**逐字节相同** |
| `view/sketch-canvas.js` | 1226 → 307 行：只留 `SketchCanvas` 组件 |
| `view/sketch-canvas-{context,faces,screens,drag}.js` | **新增**：上下文与几何 / 元素内容脸 / 画面外壳与弹层 / 拖拽与放置 |
| `view/sketch-inspector.js` | 954 → 64 行：只留 `SketchInspector` 四态装配 |
| `view/sketch-inspector-{fields,element,screen}.js` | **新增**：字段控件 + 选项文案 / 元素检查器 / 画面与草图检查器 |
| `view/sketch-panel.js` | 901 → 200 行：只留 `SketchPanel` 页壳 |
| `view/sketch-panel-{catalog,topbar,chrome}.js` | **新增**：清单与导入 / 菜单切换器顶栏横幅 / 工作条与问题面板与左栏 |
| `scripts/build-client.mjs` | `SOURCES` 按「段文件 → 入口文件」登记 15 个新文件 |
| `docs/modules/index.json` | `sketch-editor-views` 的 `owns` 补 `view/theme/*.js`，`updatedIn` → 0.42.0，`guard` 记拆分口径 |
| `docs/structure.md` · `README.md` · `AGENTS.md` | 目录树 / 结构树的 sketches view 描述改成新文件名；§7 补第 19 条迁移记录 |
| `package.json` / `.vibe-studio/status.json` | v0.42.0；状态库更新 |

## 6. 行为变化

**零行为变化**：路由 / 信封 / 存储 / 契约 / 文案 / 样式规则 / vnode 结构全部不变。
唯一可观察的差异是 `lib/client.js` 的注释分隔行（`// ==== src/client/… ====`）变多——这是打包器按文件分段标注的产物，探针不依赖它。

体量变化：`sketches` 的 View 从 4 个文件 4662 行变成 19 个文件（最大 571 行），全库 `>800 行` 文件 **4 → 0**，
`>500 行` **10 → 7**。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 切点落在注释 / 模板串中间 | 语法错或样式串少一个换行 | 切分脚本带「重建 == 原串」逐字节断言；`pnpm check` 会拦语法错，探针的样式断言会拦样式错位 |
| `SOURCES` 顺序错 | 某段 `const` 在未初始化时被读取（TDZ 报错） | 固定规则「段文件在前、入口在后」；`renderBundle()` 的 `assertSourcesCovered` 兜住漏登记 |
| 函数声明跨文件后作用域变化 | 理论上同 factory 作用域，函数整体提升 | 探针 221 项断言 + `--check` 产物比对；本轮逐条相同 |
| 后续再往入口文件堆代码 | 半年后又变成 900 行 | 入口文件头注释写明「这里只做装配，纯函数放段文件」；体量棘轮不在 client（诊断 `file-layer` 只记录），靠 review |

## 8. 验证

```bash
pnpm check                     # 全绿：client 探针 221 项（断言本身不改）、产物一致、文档闸门、台账 126 文件全覆盖
node scripts/build-client.mjs --check          # 产物与源码一致
node .agents/skills/project-diagnose/scripts/diagnose.mjs --json   # file-layer: >800 行 4 → 0
```

可判定验收：拆分前后 client 探针断言**逐条相同**（本轮 221 → 221）；`theme` 五段拼接结果与原串逐字节相同
（切分脚本内断言）；`diagnose.mjs` 复跑仍 0 分。**需要重启该 profile 的 GUI**（`lib/client.js` 变了）。

## 9. 需要你拍板

- [x] 立项并开始 → 用户 2026-11-12「开始吧」
- [x] 路径 → B（按职责拆；不机械均分）
- [x] 范围 → 只拆 `sketches` 的四个 View 文件；不动 `use-sketch-editor` / `model` / `projects` 的文件

## 10. 实施记录

按路径 B 实施，2026-11-12，v0.42.0。

- **完成**：`theme.js` 1581 → 30（+5 段样式文件，拼接后逐字节等于原串）；`sketch-canvas.js` 1226 → 307
  （+4 段）；`sketch-inspector.js` 954 → 64（+3 段）；`sketch-panel.js` 901 → 200（+3 段）；
  `SOURCES` 登记 15 个新文件（段在前、入口在后）；台账 `sketch-editor-views` 的 `owns` 补 `view/theme/*.js`。
- **验证**：`pnpm check` 全绿；client 探针 **221 → 221**（一条没改）；`diagnose.mjs` 复跑 0 分，
  `file-layer` 的 `>800 行 4 → 0`、`>500 行 10 → 7`；台账全覆盖 111 → 126 文件。
- **偏差**：无。`theme/editor.js` 仍 571 行（一段连续的三栏样式，按职责不再细分——细分只按行数切，违背拆分目的）。
- **遗留**：`use-sketch-editor.js`（777 行）与 `model/sketch-contract.js`（675 行）不在本批范围；
  下一批若要动，需先想清「hook 状态机怎么拆」与「契约文件是否真该拆」——建议先诊断再决定。
