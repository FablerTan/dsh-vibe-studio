---
status: done
created: 2026-11-24
approved: 2026-11-24
scope: src/client/capabilities/sketches, docs, .vibe-studio/sketch
requires: R-96
summary: UI/UX 画布自适应页：比例读数显示「自适应」、手动改排版（按页面记内存），双击浮出标注只在 P 态
issue: 自适应页（未声明比例）的摆放只能靠量测猜，猜错没有纠正入口；「未声明」与产品口径不一致；双击浮出在所有摆放都出现，S / T / S2 明明有标注区却被浮层挡住
---

# 0095 UI/UX 画布：自适应读数与手动排版（双击收口）

> 关联需求：[R-96](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md) ·
> 现有契约：[sketches.md](../sketches.md) · 相关决策：[D46](../decisions.md) / [D83](../decisions.md) ·
> 前序提案：[0094](0094-ui-canvas-ratio-layout.md)（四态摆放 + 声明比例）

> 页面稿：`.vibe-studio/sketch/canvas-adaptive-layout.html`（挂在 `canvas-ratio-layout` 下，状态 `draft`）。
> 进度：**已完成**（2026-11-24 用户选路径 A，四项口径见 §9；实施记录见 §10）。

## 1. 背景与问题

用户原话（2026-11-24）：

> 「我需要为自适应添加比例显示为自适应」；「然后自适应可以手动修改排版」；
> 「现在在任何排版下都可以进行双击打开悬浮标注，预期是只在窄而长的那个排版有这个」。

**现状一：自适应页的读数写作「未声明」。** 页态头比例 chip 在没声明比例时显示 `UI_TEXT.ratio.undeclared` =
「未声明」（`src/client/capabilities/sketches/view/ui-canvas.js:86-90`、`constants.js:155`），主页条目同一份文案
（`view/ui-home.js:105`），aria 是「页面比例未声明」（`constants.js:150`）。而同一份文档里 `auto` 已经被叫作「自适应」
（`docs/sketches.md:168`「按用户要求改成自适应」），两处说法打架。

**现状二：摆放全自动，没有纠正入口。** 形状优先取 `<html data-vs-ratio>`，没声明才回落到量测外框，再由右栏内宽分四态
（`view/ui-canvas.js:566-575` → `viewmodel/use-ui-canvas.js:67-74`；阈值 `UI_LAYOUT.tallRatio 0.6` / `sideRail 660`）。
自适应页的形状是**量出来的猜测**：内容多一行、版心换一次，摆放就换（0094 §1 已记录过这个症状）。用户想改摆放时只有两条路——
让 AI 在页面里补 `data-vs-ratio`（改文件，且 `project-ui` 语义上这是设计声明不是浏览偏好），或者拖右栏宽度凑到另一侧。

**现状三：双击浮出标注在任何摆放都出现。** `onDoubleClick` 无条件绑在预览文档上（`view/ui-preview.js:511-522`），
浮动框也无条件挂在预览舱里（`view/ui-canvas.js:768-784`）；文档把手势写成「P 态主路径，其它态也可用」
（`docs/sketches.md:239`）。但 S / T / S2 的「标注」面板本来就常驻，浮层反而盖住正在看的画面；
同一个文件里**悬停提示**已经只在 P 态开（`ui-canvas.js:761` 的 `hoverEnabled: uiLayout === 'p'`），两种手势口径不一致。

**与 0094 的口径修订。** 0094 §1 明确写过「未声明比例……不再叫『自适应』」（`docs/changes/0094-ui-canvas-ratio-layout.md:25-27`），
当时是为了和**已退役的档位控件**「自适应 / 1280 / 1440 / 整页」区分。本次把 `auto` 的**读数**叫回「自适应」，
指的是「页面自己自适应，画布按实测外框摆」；退役的档位不复活（`docs/sketches.md:218` 仍然有效）。
措辞变化要在决策表补一条，不改 D83 原行（决策只追加）。

## 2. 目标与非目标

### 2.1 目标

1. **比例读数 = 自适应**：未声明 / `auto` / 空串的页面，页态头 chip 与主页条目的比例读数都显示「自适应」，
   `title` / `aria-label` 同步改成「页面比例自适应」；`data-vibe-ui-ratio-chip` / `data-declared` 属性值**不变**
   （仍是 `auto` / `false`），虚线样式保留——只改字，不改判定与数据。
2. **手动改排版（仅自适应页）**：页态头多一个「排版」入口，可选项 = `自动` / `页面在左（S）` / `页面上（T）` /
   `三段堆叠（S2）` / `铺满（P）`；`自动` = 现有 `uiCanvasLayoutOfFour` 判据。手动值按**页面 id 记内存**，
   切页读回、重开 tab 清空，与自由尺寸同一套记忆口径（`use-ui-canvas.js:92-114`）。不写文件、不改 `data-vs-ratio`。
3. **双击浮出只在 P 态**：`uiLayout !== 'p'` 时不拦截 `dblclick`、不挂浮动框（双击等同于单击选中）；
   从 P 切到别的摆放 / 切页 / 进交互态时收起已开的浮动框。悬停提示维持 P 态不变。

### 2.2 非目标

- **不写页面、不写 `index.json`**：插件永不写 `.html`（D46），手动排版也不进 `index.json`（要进就得加字段 + host 读面，
  属于契约变更，本期不做）。
- **不复活旧档位**：`自适应 / 1280 / 1440 / 整页` 与交互条宽度档仍是退役状态。
- **不改四态判据本身**：`uiCanvasLayoutOfFour` / `UI_LAYOUT` 的 660 与 0.6 不动，手动值只是旁路。
- **不做分栏拖拽**：不新增「拖分栏改元素树宽度」这类布局编辑。
- **不改双击树行 = 聚焦**（`ui-tree.js:102-103`）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 是（弱） | 四态判据仍只在 `uiCanvasLayoutOfFour`；手动值是它的旁路，不复制阈值。文案只在 `UI_TEXT` 一份。 |
| INV-2 双半身单向契约 | 否 | 零新增路由 / 字段；client 纯内存态。 |
| INV-3 永不 crash boot | 是 | 手动值非法（非四态之一）按 `自动`；`localStorage` / DOM 都拿不到也不抛。 |
| INV-4 零外部运行时依赖 | 否 | 纯 View / CSS 改动，样式走 `--dsw-*` 令牌（D22 / D27）。 |
| INV-5 副作用只在用户点击后 | 是（口径） | 手动排版 / 双击浮框都是只在内存的视图态，一个字节都不写盘。 |
| INV-6 长任务不阻塞 | 否 | 无新任务。 |
| INV-7 面板与工具共用 operation 层 | 否 | 不新增 operation。 |
| INV-8 文档与代码同变更 | 是 | `sketches.md`（读数段 + 手势表）、`project-ui` 若有措辞、决策追加、版本记录、台账、探针同变更。 |
| INV-9 先提案后代码 | 是 | 本提案即产物，`R-96` 同变更登记。 |
| 红线 R-A ~ R-J | 无 | 不新增依赖、不自行重启、不把需求状态写进 README。 |

## 4. 实现路径对比（选路前不写实现）

共用底座（三条路径都要）：比例读数字符串（`UI_TEXT.ratio.undeclared` → 「自适应」+ 同步 aria / title）、
双击收口（`ui-preview` 收一个 `quickAnnotate` 开关，`ui-canvas` 只在 `p` 态挂浮动框并在切态时清掉）、
纯函数 `uiManualLayoutOf` / `uiSetManualLayout`（内存表，与 `uiFreeSizeOf` 同构）。
差异只在「手动排版用什么控件、手动值描述什么」。

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| A（推荐） | 固定四态菜单：页态头一枚 `排版：自动` chip，点开浮层列五项（自动 / 左 / 上 / 三段 / 铺满），当前项打勾、自动判出来的那项标「推荐」；选完 chip 变成 `排版：左`。手动值 = 直接覆盖 `uiLayout` | `ui-canvas.js` 状态 + 浮层、`use-ui-canvas.js` 纯函数、`theme.js` 一段 CSS、探针 | 顶栏在窄栏里多一枚 chip（head 已是 `flex-wrap`，`theme.js:33-38`），会多占一行；浮层要处理点外关 / Esc；**手动值与当前宽度不匹配时画面会挤**（选了「左」但栏宽 380） | 推荐：唯一能表达「我就要这个摆放」的形态，且与「自适应」语义互补 |
| B | 只切**形状**：菜单三项 `自适应 / 竖页 / 宽页`，宽度仍自动决定 S↔P、T↔S2 | `ui-canvas.js` 状态、纯函数、探针 | 状态更少、永远与宽度协调；但用户想「铺满」宽栏竖页时做不到（那需要绕过宽度判据） | 备选：如果只想纠正「量错了形状」就够 |
| C | 只加「锁定当前」：一颗按钮冻结自动结果，再点解锁 | `ui-canvas.js` 一枚按钮 + 布尔内存 | 成本最低、顶栏最省；但想换到另一个摆放得先拖栏宽凑，等于没解决「手动修改」 | 不推荐：不满足原话里的「修改」 |

**控件形态**（A 的落点，三条都成立）：用「按钮 + 自绘浮层」，**不用原生 `<select>`**——
`probe-client.mjs:5961-5965` 断言页态顶栏「没有任何下拉」（历史退役的是项目 / 页面下拉），加 `<select>` 会直接红。
浮层消费 `--dsw-*` 令牌、Esc 关、点外关，做法与标注卡 / 悬浮层同源。

**推荐**：路径 A + 仅自适应页出现该入口。理由：用户说的是「自适应可以手动修改排版」，
声明了比例的页面形状是设计意图，不该让浏览偏好覆盖它；而自适应页的形状本来就是猜的，给它一个纠正手段最诚实。
（如果你希望所有页都能手动改，见 §9 第 2 项。）

## 5. 改动清单（按路径 A 估）

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/sketches/constants.js` | `UI_TEXT.ratio.undeclared` 文案改「自适应」、`undeclaredTitle` / `homeAriaUndeclared` 同步；新增 `UI_TEXT.layout`（自动 / 左 / 上 / 三段 / 铺满 + 标题）；`UI_LAYOUT` 不动 |
| `src/client/capabilities/sketches/viewmodel/use-ui-canvas.js` | 新增 `uiManualLayoutOf(pageId)` / `uiSetManualLayout(pageId, layout)` / `uiManualLayoutValueOf(raw)`（纯函数 + 模块内存表，非法值 → 空 = 自动）；注释写清「不落盘」 |
| `src/client/capabilities/sketches/view/ui-canvas.js` | `manualLayout` state 与切页读回；`uiLayout = manual || uiCanvasLayoutOfFour(...)`；页态头「排版」chip + 浮层（自动 / 四态 + 推荐标记）；`onQuickAnnotate` 只在该页是 `p` 时生效；`quick` 只在 `p` 挂载；切布局 / 切页 / 进交互态清 `quick` |
| `src/client/capabilities/sketches/view/ui-preview.js` | 新增 `quickAnnotate?: boolean`；`false` 时不绑（或直接 return）`dblclick`，保留 `click` 选中 |
| `src/client/capabilities/sketches/view/ui-home.js` | 无逻辑改动，读数自动跟着常量变；断言随文案更新 |
| `src/client/capabilities/sketches/view/theme.js` | 「排版」chip（沿用 `.vibe-ui-ratio-chip` 形状）+ 浮层菜单样式；**只增不改**四态段 |
| `scripts/probe-client.mjs` | 断言：读数「自适应」（页态头 + 主页 + aria）、`data` 属性仍 `auto`、纯函数手动值合法 / 非法、`uiLayout` 被手动值覆盖、非 P 态不挂浮动框、切出 P 收起、浮层五项与推荐标记、顶栏仍无 `<select>` |
| `docs/sketches.md` | §「主页条目的比例读数」改「自适应」；§5 手势表「双击页面元素」改「仅 P 态」；四态段补「自适应页可手动改排版（内存）」一行 |
| `.vibe-studio/sketch/canvas-adaptive-layout.html` + `index.json` | 控件形态页面稿（三种形态 + 双击收口），父级 `canvas-ratio-layout`，状态 `draft` |
| `docs/decisions.md` | 实施后追加一条：自适应读数措辞 + 手动排版只在自适应页 + 内存口径（不改 D83） |
| `README.md` + `docs/changelog/pending-*.md` + `docs/modules/units/*.json` | 版本记录 + 台账（`sketches` 单元 `detail` 补一句） |

## 6. 行为变化

| 场景 | 现在 | 之后 |
|---|---|---|
| 自适应页页态头 | 虚线 chip「未声明」 | 虚线 chip「自适应」（`data` 仍 `auto`） |
| 自适应页主页条目 | 「未声明」 | 「自适应」 |
| 自适应页摆放 | 只能按量测结果 | 可按量测结果，也可手动选四态之一；切页记住，重开 tab 回「自动」 |
| 声明了比例的页 | 自动四态 | 不变（没有「排版」入口，除非 §9-2 选「全部页可改」） |
| 双击页面元素（S / T / S2） | 选中 + 浮出标注框 | 只选中（标注去右侧 / 下方常驻面板） |
| 双击页面元素（P） | 选中 + 浮出标注框 | 不变 |
| 从 P 拖宽变成 S（浮动框开着） | 浮动框留在画面上 | 自动收起 |

## 7. 风险与回滚

| 风险 | 影响 | 回滚 |
|---|---|---|
| 手动值与当前宽度不匹配（窄栏选「左」） | 页面被挤窄，看着别扭 | 菜单里标「推荐」的那项即当前判据；`自动` 一键回；不做硬拦（用户明确要过） |
| 「自适应」与历史档位同名 | 老用户误以为是宽度档回来了 | 档位控件不存在（0094 已退役）；chip 的 `title` 写明「按实测外框摆放，可手动改排版」 |
| 双击在 S / T / S2 突然「没反应」 | 以为坏了 | 双击仍选中（与单击一致）；`docs/sketches.md` 手势表改「仅 P 态」；悬停提示同口径 |
| 手动值只在内存 | 切页回来还在、重开 tab 丢 | 与自由尺寸同口径（`docs/sketches.md:219-221`），文档写清；要持久化另开提案 |
| 顶栏更挤（窄栏多一行） | 预览高度略降 | head 已 `flex-wrap`；`排版` chip 只在自适应页出现，声明页不占位 |

## 8. 验证

- `pnpm check` 全绿；新增断言只列断言点、不写条数：读数与 aria 文案、`data-vibe-ui-ratio-chip='auto'` 不变、
  手动值合法 / 非法、`uiLayout` 覆盖、非 P 态无 `data-vibe-ui-quick`、切出 P 收起、顶栏无 `<select>`、浮层五项 + 推荐标记。
- 手动：拿 `vibe-studio-uiux-home`（`data-vs-ratio="auto"`）在窄栏 / 宽栏各走一遍——读数是「自适应」；
  手动切五个选项，确认 `data-vibe-ui-layout` 与画面一致；切页再回来是否记住；重开 tab 是否回「自动」。
- 双击：S / T / S2 各点两次，确认只选中、不浮框；P 态双击仍浮框；P 浮框中把栏拖宽 → 浮框收起。
- 实机验收：装入 profile 后需重启 GUI（装配面改动）。

## 9. 拍板记录

2026-11-24 用户拍板（原话：「1 A / 2 只在自适应出现 / 3 只选中，不浮框 / 4 只在 GUI 内存、重开 tab 清空 / 5 页态头 + 主页条目同改」）：

- **路径 A**：固定四态菜单（`排版` chip + 自绘浮层五项，自动判出来的那项标「推荐」）。
- **适用范围**：入口只在自适应页出现；声明了 `data-vs-ratio` 的页不给（形状是设计意图）。
- **非 P 态双击**：只选中、不浮框（不改「双击树行 = 聚焦」）。
- **记忆口径**：只记 GUI 内存，切页读回、重开 tab 清空；不写页面、不写 `index.json`。
- **读数文案**：页态头 chip 与主页条目同改「自适应」。

## 10. 实施记录

2026-11-24 按路径 A 实施（v0.89.0）：`constants.js` 的 `UI_TEXT.ratio.undeclared` 改「自适应」（`undeclaredTitle` / `homeAriaUndeclared` 同步）+ 新增 `UI_TEXT.layout`；`use-ui-canvas.js` 加 `uiCanvasMemory.layout` 与 `uiManualLayoutValueOf` / `uiManualLayoutOf` / `uiSetManualLayout` / `uiQuickAnnotateOf`；`ui-canvas.js` 页态头「排版」chip + 绝对定位浮层（五项、推荐标记、Esc / 点外 / 选完收）、手动值覆盖 `uiCanvasLayoutOfFour`、双击浮出只在 P 态挂并在切出 P 时收起；`ui-preview.js` 加 `quickAnnotate` 开关（`false` 时不浮出、仍按单击选中）；`theme.js` 加 chip / 浮层样式并把 `.vibe-ui-canvas-head` 变成定位包含块；画布根与预览根各带 `data-vibe-ui-quick-annotate`。

探针：client 255 条断言全绿（新增 1 条 `ok` 与十余条断言）；文档 `sketches.md`、决策 D84、页面稿 `canvas-adaptive-layout` 转 `aligned` 同变更。

实机验收：装入 profile 后需重启 GUI，再按「自适应页读数 / 五个排版选项（含切页记忆与重开 tab 清空）/ S-T-S2 双击不浮框 / P 态双击浮框 / P 浮框中拖宽自动收起」走一遍。
