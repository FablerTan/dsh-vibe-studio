---
status: done           # draft | approved | done | rejected
created: 2026-11-24
approved: 2026-11-24   # 用户「按你默认的来」＝选路径 A + 两项默认口径
scope: src/client/capabilities/sketches
requires: R-97
summary: 交互态就地化：进入交互只切预览里页面的点击语义，页态头 / 四态摆放 / 页面框像素 / 元素树与标注面板一律不动
issue: 现在点「▶ 交互」会把页面放大并收起元素树 / 标注，看交互时丢掉上下文，也无法边看交互边标注
---

# 0096 UI/UX 交互态就地化

> 并行分支纪律（v0.68.0）：分支只写本提案与分片，不要改 `README` / `package.json` / `roadmap` / 索引 / 台账 index；
> 版本条目写成 `docs/changelog/pending-<slug>.md`，由合并点的 `node scripts/integrate.mjs` 分配版本号。

> 关联需求：[R-97](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 页面稿：[rightbar-ui--interactive.html](../../.vibe-studio/sketch/rightbar-ui--interactive.html)（已按本方案重画，状态 `upgrade`）

## 1. 背景与问题

**现象。** 在右栏 UI/UX tab 点页态头的 `▶ 交互` 进入交互预览后，页面**明显放大**、**元素树与标注面板整块消失**、
页态头被一条交互条顶替、底部 tab 也被隐藏。用户要「看这一页的真实交互」，却同时把「我在标注什么 / 页面多大」
这些上下文一起弄丢；想标注刚跳到的页面还得先退出交互。

**根因：两个现象是同一件事。** 交互态不是单纯换点击语义，而是**换了一套布局**：

| 症状 | 位置 | 机制 |
|---|---|---|
| 面板消失 | `view/theme.js:259-266` | 三条 `[data-vibe-ui-interactive='true']` 覆盖：舞台强制单列、预览 `flex: 1 1 auto`、`.vibe-ui-stage-below` 与 `.vibe-ui-tabs` `display: none` |
| 头被顶替 | `view/ui-canvas.js:835-841` | 交互态渲染 `UiNavBar`，`UiPageHead` 整个不画 |
| 横幅 / 面板 / tab 不渲染 | `view/ui-canvas.js:857`、`:906-907`、`:952-962`、`:964` | 都是 `interactive === true` 时返回 `null` |
| 页面放大 | `view/ui-preview.js:748-762` | 页面框 = 预览舱（`boxRef` 量的容器）里按比例的最大内接矩形（`uiFrameOf`）。下方面板被撤走 → 舱变高变宽 → 同一个比例算出更大的像素与更大的缩比 |

所以「放大」不是独立的缩放档，而是撤掉面板的副作用；**只要不动布局，放大与收起会一起消失**。

**影响面。** 只影响 client 的 `sketches` 视图层（`ui-canvas.js` / `ui-preview.js` / `theme.js` / `constants.js`）与
`scripts/probe-client.mjs`；host、路由、数据形状（`index.json` / `annotations.json` / 页面 HTML）零改动。

## 2. 目标与非目标

**目标**

1. 进入 / 退出交互**不改变任何排版与尺寸**：页态头仍是页态头，四态摆放（S / T / S2 / P，D83）与页面框像素与进入前**逐像素相同**。
2. 元素树 / 标注面板**不收起、不禁用**：点树行照样选中、提示词照写、保存 / 发送照用。
3. 只有**预览里的那个页面**换语义：点击 = 跳转（只认 `data-vs-nav`），不选中、不画选中描边与占位框（沿用 D82）。
4. 导航能力不缩水：仍能返回上一页、看当前位置、退出（`Esc` 同效）。

**非目标**

- 不动 `data-vs-nav` 的跳转判定、访问栈（上限 20）、草稿守卫与缺失态语义（R-94 原样）。
- 不执行 `<script>`、不跑 dev server（脚本级交互预览仍是二期）。
- 不改四态摆放判据、自由尺寸、聚焦、手动排版（R-95 / R-96 原样）。
- 不改任何数据文件与前端的写盘路径。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 不碰模板 / 引擎 |
| INV-2 双半身单向契约 | 否 | 纯 client 视图层；不新增路由、不改信封 |
| INV-3 永不 crash boot | 否 | 少画几块 DOM，异常路径不变；浮层组件在无 `ui` 时返回 `null` 的老做法保留 |
| INV-4 零外部运行时依赖 | 是（样式） | 新增浮层条样式只用 `--dsw-*` / `--vibe-ui-*` 令牌 + fallback（D22 / D27），不写死主题色、不引第三方 CSS |
| INV-5 副作用只在用户点击后 | 是 | 进入交互仍**不写盘**；本次还把「进入」的草稿拦截去掉（进入变成纯只读），真正的写盘动作一个没放宽 |
| INV-6 长任务不阻塞 | 否 | 不涉及 job |
| INV-7 面板与工具共用 operation 层 | 否 | 不碰 operation |
| INV-8 文档与代码同变更 | 是 | 见 §5 文档清单（`sketches.md` / `decisions.md` D82 修正 / README 版本历史 / roadmap） |
| INV-9 先提案后代码 | 是 | 本提案即为其产物 |
| 红线 R-A ~ R-J | 无 | 不改数据面、不做跨能力耦合、不新增第二个事实源（判据仍只有 `uiFrameOf` 一份） |

## 4. 实现路径调研（先问你选哪条）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）就地交互** | ①删 `theme.js:259-266` 三条覆盖；②`ui-canvas.js` 取消「交互态换头」：页态头照常渲染，只把 `▶ 交互` 那颗 chip 按状态切成 `■ 退出交互`；③`UiNavBar` 改造成浮层 `UiNavOverlay`（`position: absolute` 钉在 `.vibe-ui-stage-preview` 顶部，不占流），返回 + 面包屑 + 缩放读数留在浮层，`退出` 只在页态头；④`banner` / `below` / `tabs` / `mention` 去掉 `interactive` 分支；⑤`enterInteractive` 去掉 dirty 守卫（跳转守卫不动） | `theme.js`（-3 覆盖，+1 浮层块）、`ui-canvas.js`（约 60 行，以删分支为主）、`constants.js`（+2 条文案）、probe（改 2 条 CSS 断言 + 加 4~6 条） | 浮层盖住页面顶部约 20px；旧的 `.vibe-ui-nav-bar` 行内样式要一并退役，避免两套 | **推荐**：唯一能同时满足「尺寸不变 + 面板不收起」的路径，且净删除代码为主 |
| B 铺满 + 手动展开面板 | 保留现在的铺满，右上角加一颗「显示面板」开关，用户需要时才把面板拉回来 | `ui-canvas.js` + `theme.js`（多一套 `panelOpen` 内存态）+ probe | 进入瞬间仍有一次布局跳变（先放大、再手动缩回），默认形态仍是「没有面板」；多一个与四态并行的布局开关，等于第二个事实源 | 不推荐：诉求是「进入后什么都不变」，B 只是给变化加一个撤销按钮 |
| C 只冻结页面框像素 | 仍收起面板，但进入时把页面框宽高锁成进入前的值，视觉上「没放大」 | `ui-canvas.js`（记 `frozenFrame`）+ `ui-preview.js`（frame 优先用冻结值） | 页面确实不放大，但**元素树 / 标注仍然消失**，核心诉求只解决一半；多一份「冻结尺寸」状态要跟切页 / 拖栏 / 自由尺寸对齐 | 不推荐：半途方案，且引入新的状态源 |

> 三条都只动 client 视图层；B / C 也都在本提案范围内，选哪条由你决定。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/sketches/view/theme.js` | 删 `[data-vibe-ui-interactive='true']` 三条布局覆盖（`:259-266`）；`.vibe-ui-nav-bar` 行内卡片样式退役，新增 `.vibe-ui-nav-overlay`（`position: absolute` + 顶部内缩 + 半透明底 + `radius: 999px`，令牌带 fallback） |
| `src/client/capabilities/sketches/view/ui-canvas.js` | 交互态不再用 `UiNavBar` 顶替 `UiPageHead`；页态头 chip 按 `interactive` 切文案 / `title` / 回调（`▶ 交互` ↔ `■ 退出交互`）；`UiCanvasBanners` / `stage-below` / `UiCanvasTabs` / `UiMentionLayer` 去掉 `interactive === true ? null` 分支；浮层挂进 `.vibe-ui-stage-preview`（在 toast 之后、`UiPreview` 之前，`z-index` 高于页面）；`enterInteractive` 去掉 dirty 拦截（只 `exitFocus` / 收浮层 / 清选中） |
| `src/client/capabilities/sketches/view/ui-preview.js` | 语义不变（`interactive` 仍只切点击语义、不画装饰、不响应双击 / 悬停）；`canResize` 仍排除交互态（拖柄在交互态不出现，避免预览交互时误拖改视口） |
| `src/client/capabilities/sketches/constants.js` | `UI_TEXT.nav` 增加「■ 退出交互」与浮层 `title`；`blocked.enterDirty` 随进入守卫一起去掉（跳转守卫的 `blocked.*` 保留） |
| `scripts/probe-client.mjs` | 删 / 改两条「交互态 = 单列 + 预览 `flex: 1 1 auto`」的 CSS 断言；新增断言：交互态 `data-vibe-ui-layout` 与 `data-vibe-ui-tab` 与进入前一致、`stage-below` / `UiCanvasTabs` 仍在、页态头 chip 文案切换、浮层在栈非空时画返回按钮、有未保存草稿也能进入（跳转仍被拦） |
| `.vibe-studio/sketch/rightbar-ui--interactive.html` | 本提案已按新形态重画（`data-vs-ratio` 由 `9:16` 改为 `16:9`，改画 S 态以便同时看到面板）；状态改 `upgrade`，代码落地后回 `aligned` |
| `docs/sketches.md` §5 | 更新交互态描述（不再铺满 / 不收起面板 / 浮层条 / chip 切换 / 进入不拦草稿）；「手势 → 落库意图」表同步 |
| `docs/decisions.md` | D82 追加一行「2026-11-24 修正：交互态就地化」并新增 `D85`（交互只是预览的点击语义开关，不改布局） |
| `docs/changes/README.md` · `docs/roadmap.md` · `README.md` · `docs/changelog/pending-*.md` | 提案索引行 / R-97 状态 / 版本历史（按分支纪律：分支只写 `pending-*.md`，共享账本由合并点 `integrate` 生成） |

## 6. 行为变化

| 场景 | 现在 | 之后 |
|---|---|---|
| 点 `▶ 交互` | 页面放大、面板与 tab 收起、页态头换成交互条 | 排版 / 尺寸 / 面板 / tab **全部不动**，只有 chip 文案变 `■ 退出交互`、预览顶部多一条浮层 |
| 交互态里点页面元素 | 只认 `data-vs-nav`，其余不选中 | 不变 |
| 交互态里点元素树 / 写提示词 / 保存 / 发送 | 面板不在，做不了 | 全部可用 |
| 交互态里预览 | 不画选中描边与占位框 | 不变（面板里选中仍生效，只是页面不描边） |
| 有未保存标注时点 `▶ 交互` | 拒绝并提示「先保存」 | **可以进**（进入无副作用）；点带 `data-vs-nav` 的元素仍按草稿守卫提示先保存 |
| 返回 / 面包屑 / 退出 | 交互条（流内第一行） | 返回 + 面包屑在预览顶部浮层；退出在页态头 chip + `Esc` |
| 数据 | 不写盘 | 不变 |

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 浮层条遮挡页面顶部约 20px（页面自己的 header 可能被盖） | 视觉遮挡；浮层只占自身区域，页面其余部分照常可点 | 浮层改到下沿，或改成悬停预览舱才出现 |
| 面板可见但预览不描边，用户可能以为选中失效 | 轻微认知摩擦 | 选中卡已有 `#id · tag` 文案；必要时在交互态给选中卡加一行「交互态不描边」说明 |
| probe 删断言被误当成「测试变松」 | 审计风险 | 断言语义替换而非删除：改为断言「交互态摆放与非交互态一致」，条数变化如实写进交付说明 |
| 相对 v0.86.0（D82）是形态修正 | 已发布的 D82 描述需更新 | 决策表追加修正行而不是改旧行（只追加档案纪律）；要回旧形态只需恢复三条 CSS + 头分支，改动自包含 |

## 8. 验证

**自动化**

```bash
pnpm check        # 全绿：build-client + node --check + probe-host + probe-client + check-docs + build-modules --check
```

预期：`probe-client` 全绿，且如下新断言通过——

1. 进入交互前后，根节点 `data-vibe-ui-layout` / `data-vibe-ui-tab` 值相同；
2. 交互态仍渲染 `[data-vibe-ui-below]` 与 `[data-vibe-ui-tabs]`；
3. 交互态页态头仍在（`[data-vibe-ui-head]` 存在），入口 chip 文案为退出、点击调 `exitInteractive`；
4. 访问栈非空时渲染浮层条且含返回按钮；栈空时不画返回；
5. 有未保存草稿时能进入交互，但 `navigateTo` 仍返回 false 并提示。

**实机验收（装进 profile 的 GUI，需重启 GUI 后生效）**

1. 打开右栏 UI/UX tab → 任一页 → 记下页面框宽高与 `data-vibe-ui-layout`；点 `▶ 交互`：
   页面框宽高、摆放、元素树 / 标注面板、底部 tab **均不变**（目视 + devtools 双重确认）；
2. 页面里点带 `data-vs-nav` 的元素 → 换页；浮层的返回能回上一页、面包屑能进父页；
3. 交互态里点元素树一行 → 选中生效（检查器有内容）；写一条提示词 → 保存 → 成功；
4. 有未保存草稿时进入交互 → 允许；点带 `data-vs-nav` 的元素 → 提示先保存、不换页；
5. `Esc` / `■ 退出交互` → 回标注模式，页面仍是刚跳到的这一页，访问栈清空。

**验收标准**：交互态与标注态的页面框像素（`[data-vibe-ui-frame]` 的 style 宽高）逐像素相同；
交互态截图里元素树与标注面板可见。

## 9. 需要你拍板

- [x] 选哪条实现路径 → 2026-11-24 确认**路径 A**，并拍板三项：
  - [x] 导航控件：页态头 chip 原位变「■ 退出」+ 返回 / 面包屑做预览舱顶部浮层；
  - [x] 面板：交互态**完全照旧可用**（含保存 / 发送）；预览仍不画选中描边与占位框；
  - [x] 草稿守卫：**放开进入**，只在真正跳转时拦。
- [ ] 浮层条位置：顶部（现方案，盖页面顶部约 20px）/ 改到预览舱下沿 —— 默认顶部。
- [ ] 交互态是否仍隐藏自由尺寸拖柄（现方案：隐藏）—— 默认隐藏，避免交互预览时误拖改视口。

## 10. 实施记录

**已实施（v0.90.0）。** 按路径 A + 两项默认（浮层在顶部、交互态仍隐藏自由尺寸拖柄）。

- `constants.js`：`nav.exitChip` / `exitChipTitle` 新增；`enterTitle` 改口「排版 / 尺寸 / 面板都不变」；`blocked.enterDirty` 删除。
- `theme.js`：删三条 `[data-vibe-ui-interactive='true']` 布局覆盖（换成一段「不许加回来」的注释）；`.vibe-ui-nav-bar` / `.vibe-ui-nav-right` / `.vibe-ui-nav-exit` 退役，新增 `position: absolute` 的 `.vibe-ui-nav-overlay`（`top/left/right: 6px`、`z-index: 3`、半透明底）；`.vibe-ui-interactive-exit` 与 enter 共用同一枚 chip 样式。
- `ui-canvas.js`：`UiNavBar` → `UiNavOverlay`（去掉退出按钮，退出搬回页态头）；`UiPageHead` 收 `interactive` / `onExitInteractive`，同一颗 chip 原地切文案；横幅 / 下方面板 / 底部 tab / 检索浮层去掉 `interactive` 分支；`enterInteractive` 去掉 dirty 拦截与 `ui.selectElement('')`（面板还在用，进入不该丢选中），依赖数组同步收窄。
- `app-probe.js`：导出面 `UiNavBar` → `UiNavOverlay`。
- `scripts/probe-client.mjs`：两条 CSS 断言改成**反向断言**（交互态零布局覆盖）+ 浮层 `position: absolute`；新增交互态摆放 / tab 不变、面板与 tab 仍在、页态头仍在、chip 切换、浮层无退出、有草稿也能进（跳转仍 DIRTY）。

**验证**：`node scripts/build-client.mjs` + `node scripts/probe-client.mjs` 全绿（255 项断言）；`pnpm check` 见 §8。
**偏差**：无（浮层位置与拖柄口径按默认）。**遗留**：~~浮层盖住页面顶部约 20px~~ → v0.90.1 按用户要求把浮层整个去掉（见下）。

## 11. 变更记录

**2026-11-24（v0.90.1 / `D86`）：去掉画布内导航浮层。** 用户：「直接去掉浮层，返回可以直接通过最上面的面包屑实现」。
落实：删 `UiNavOverlay` 与 `.vibe-ui-nav-*` 七段样式；`uiNavStackPush` / `uiNavStackTopOf` / `uiNavPreviousTitleOf` / `UI_NAV_STACK_LIMIT` 与面板里的 `navStack` / `goBack` / `clearNavStack` 一并退役；退出只留页态头「■ 退出交互」/ `Esc`，退回归父级面包屑；跳转判定与草稿守卫不变。§4 路径 A 的其余部分（零布局覆盖、chip 原位切换、面板照旧）不动。