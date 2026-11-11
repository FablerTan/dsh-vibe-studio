---
status: done
created: 2026-11-11
approved: 2026-11-11  # 用户「做顶栏收敛」= 直接按路径 A 实施（R-49 已在上一轮随草图登记并说明范围）
scope: src/client/capabilities/sketches/view, src/client/capabilities/sketches/viewmodel, src/client/capabilities/sketches/constants.js, scripts/probe-client.mjs
requires: R-49
issue: 编辑器顶栏平铺 9 个按钮（编辑/预览分段 + 撤销/重做/检查更新/保存/导出/复制树/帮助），低频操作与高频操作挤在一起；左上角只有「← 清单 + 标题」，换草稿必须退回清单页
---

# 0044 示意图顶栏收敛：草图切换下拉 + 四个高频动作 + 「⋯」收纳

> 关联需求：[R-49](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 契约文档：[sketches.md](../sketches.md) · 设计草图：[`.vibe-studio/sketch/sketch-1.json`](../../.vibe-studio/sketch/sketch-1.json)（`main-window` 顶栏 + `sketch-menu` 下拉）
> 前序提案：[0037](0037-ui-sketch-editor.md)（编辑器三栏）、[0043](0043-sketch-left-tabs.md)（左栏三页签，同一轮设计草图）

## 1. 背景与问题

**现象。** 编辑器顶栏一行平铺 9 个控件：`← 清单` + 标题（`ui-sketch/v3 · N 屏 · name · 已保存`）+ 编辑/预览分段 + 撤销 + 重做 + 检查更新 + 保存 + 导出 JSON + 复制压缩树 + 帮助。
窗口窄时 `flex-wrap` 折成两三行，把画布往下挤；同时「编辑 / 预览」分段与「预览」语义重复。

**现状（证据）。**

- 顶栏一个函数平铺全部按钮：`sketchTopBarVNode`（[sketch-panel.js:185-290](../../src/client/capabilities/sketches/view/sketch-panel.js#L185-L290)）。
- 换草稿只能 `← 清单` 回清单页再点一行（[sketch-panel.js:272-278](../../src/client/capabilities/sketches/view/sketch-panel.js#L272-L278)、清单行 `openSketch(id)`）——
  同一项目里 `sketch-1` / 演示草图之间来回看要四次点击。
- 没有「把这份草图位置交给 DSH」的入口：AI 侧要自己猜 `.vibe-studio/sketch/<id>.json`。
- 用户设计草图（2026-11-11，`main-window/topbar` + `sketch-menu` 屏）已经给出目标结构：
  左「项目 · 草图」下拉（直接换本项目其他草图 / 新建 / 回清单），右「复制 → 保存 → 预览 → ⋯」四个动作，
  撤销 / 重做 / 检查更新 / 导出 JSON / 复制压缩树 / 帮助全收进 `⋯`。
- 用户本轮原话：「做顶栏收敛」。

**目标用户。** 一边让 AI 改草图、一边在 GUI 里比对的用户：换草稿与「把位置贴给 AI」都应该是顶栏一步。

**D38 落位。** 编辑器内部布局调整：`sketches` 能力内、功能级、不占左栏座位、不新增路由、host 零改动。

## 2. 目标与非目标

**目标**

1. 顶栏只剩一条：左「项目 · 草图」切换器，右四个动作（复制位置 / 保存 / 预览 / ⋯）。
2. 切换器下拉直接换本项目其他草图，不用退清单；当前那份有「当前」标记。
3. `⋯` 收纳撤销 / 重做 / 检查更新 / 导出 JSON / 复制压缩树 / 帮助，禁用态与快捷键语义不变。
4. 「复制位置」把 `.vibe-studio/sketch/<id>.json`（绝对路径）写进剪贴板，可直接贴进 DSH 会话。
5. 未保存 / 屏数 / 格式仍可见（下沉到切换器副标题），不丢信息。

**非目标**

- 不做「切草稿前拦截未保存修改」的二次确认（当前 `← 清单` 也是静默放弃，口径一致；另记候选）。
- 不给 `⋯` 加键盘导航（`role=menu` + 方向键）——本轮只保证可点、可读、有 `aria-expanded`。
- 不新增 host 路由（`打开所在文件夹` 需要 host reveal 能力，草图中的该菜单项改为「复制位置」覆盖同类需求）。

## 3. 约束自检

| 约束 | 本轮如何满足 |
|---|---|
| INV-2（client 不碰文件系统） | 「复制位置」只拼字符串 + 剪贴板，不读盘；路径由 `SKETCH_STORE_DIR` + id 拼出 |
| INV-3（缺服务降级不 crash） | 菜单开启态与复制动作都进 `sketchSafeEditor` 归一化，缺函数补 noop |
| INV-5（只有点保存才写盘） | 换草稿走 `openSketch(id)` 只读；不新增任何写面 |
| INV-9（先提案后代码） | 本条即提案；用户「做顶栏收敛」当轮指定具体项，走 §2 第 9 条豁免 |
| D38（功能级 vs 模式级） | `sketches` 能力内布局调整，功能级：不新增能力 / 座位 / 路由 |
| 纪律 10（样式走 DSH 令牌） | 新增 `.vibe-sk-switcher` / `.vibe-sk-menu*` 全部消费 `--dsw-*`（带 fallback），不写死颜色 |

## 4. 实现路径

### 路径 A：菜单开启态进编辑会话 + 条件渲染（推荐，采纳）

- 会话里加 `topMenu`（`'' | 'sketch' | 'more'`）+ `setTopMenu`：同值再点即关闭。
- 顶栏函数返回：切换器（`data-vibe-sk-switcher`）+ 四个动作；菜单**只在开启时渲染**。
- 优点：菜单内容在探针里可断言（假 React 的 `useState` 无状态，放会话里可驱动）；
  与 R-48 的 `leftTab` 同一条先例；关闭态不留隐藏节点。
- 缺点：多一个会话字段（视图态混进编辑会话，已在 R-48 说明可接受）。

### 路径 B：原生 `<details>` 做下拉

- 便宜、零状态、天然可键盘操作；但点菜单项后无法在纯渲染层收起（要摸 DOM `removeAttribute('open')`），
  探针里无法驱动开启态，也拿不到「当前打开的菜单」这个事实。

### 路径 C：继续平铺 + 只把低频按钮换行

- 改动最小，但不解决「换草稿要退清单」和「顶栏折行挤画布」，与用户草图不符。

**选路**：A（用户本轮「做顶栏收敛」直接指定该项；上一轮已把三条候选动作说明过）。

## 5. 交互与状态（采纳路径的细则）

| 元素 | 行为 | 禁用 / 空态 |
|---|---|---|
| 切换器 | 点开 `sketch` 菜单；标签 = `项目名 · 草图标题`，副标题 = `格式 · N 屏 · 已保存/未保存` | 无 |
| 菜单：其他草图行 | 点 → `openSketch(id)` + 关菜单；当前那份标「当前」并保持可见 | 清单里没有别的草图时给一行说明 |
| 菜单：＋ 新建示意图 | `newSketch()` + 关菜单 | 无 |
| 菜单：全部示意图（回清单） | `closeSketch()` + 关菜单（原 `← 清单` 的去处） | 无 |
| 复制 | `copyLocation()`：复制 `<projectPath>/.vibe-studio/sketch/<id>.json`，toast 说明 | 无文档时不显示按钮 |
| 保存 | `save()`，`vibe-sk-btn--primary` | `saveState.busy` → 「保存中…」 |
| 预览 | 单个 toggle：编辑态显示「预览」/ 预览态显示「退出预览」+ `data-active` | 无 |
| ⋯ | 点开 `more` 菜单 | 无 |
| ⋯：撤销 / 重做 | `undo()` / `redo()` | `canUndo` / `canRedo` 为假时禁用 |
| ⋯：检查更新 | `checkExternal()` | `checking` 或 `busy` 时禁用，文案「检查中…」 |
| ⋯：导出 JSON / 复制压缩树 / 组件帮助 | 原动作原样搬入 | 无 |

## 6. 契约 / 数据面影响

- `ui-sketch` 文档格式、host 路由、`.vibe-studio/sketch/**` 读写口径**零变化**（不涉及 `format` / 字段）。
- client 会话新增视图态字段 `topMenu`（不落盘、不进压缩树、不进导出）。

## 7. 受影响文件

- `src/client/capabilities/sketches/constants.js`：`SKETCH_TOP_MENU_SKETCH` / `SKETCH_TOP_MENU_MORE` / `SKETCH_TOP_MENUS`。
- `src/client/capabilities/sketches/viewmodel/use-sketch-editor.js`：`topMenu` + `setTopMenu` + `copyLocation`；打开 / 关闭草稿时关菜单。
- `src/client/capabilities/sketches/view/sketch-panel.js`：重写 `sketchTopBarVNode`（切换器 + 四个动作），新增菜单渲染。
- `src/client/capabilities/sketches/view/sketch-canvas.js`：`SKETCH_EDITOR_ACTIONS` 与 `sketchSafeEditor` 归一化 `topMenu`。
- `src/client/capabilities/sketches/view/theme.js`：切换器 / 菜单 / 动作条样式；删除不再使用的分段控件样式。
- `scripts/probe-client.mjs`：顶栏断言改为「四个动作 + 两个菜单」。
- 文档：`docs/sketches.md`（编辑器顶栏）、`README.md`（版本历史）、`docs/roadmap.md`（R-49）。

## 8. 验证

**自动化（`pnpm check` 全绿为通过）**

1. `scripts/probe-client.mjs`：
   - 顶栏动作恰好 4 个（复制 / 保存 / 预览 toggle / ⋯），`← 清单` 与撤销 / 重做 / 检查更新 / 导出 / 复制树 / 帮助**不在顶栏 DOM**；
   - 切换器标签含项目名与草图标题，副标题含格式与屏数；未保存时带 `data-vibe-sk-unsaved`；
   - 点切换器 → `setTopMenu('sketch')`；`topMenu:'sketch'` 渲染出本项目其他草图行（当前那份 `data-active=true`），点行 → `openSketch(id)`；
   - `topMenu:'more'` 渲染出六项，撤销 / 重做禁用态跟 `canUndo` / `canRedo` 走，点「帮助」→ 帮助弹窗回调；
   - 预览 toggle 文案随 `mode` 变化并调 `switchMode`；
   - 「复制位置」调 `copyLocation`（降级环境下不抛）。
2. `scripts/probe-host.mjs`：预期零变化。
3. `check-docs` / `build-modules --check` / `eval-modules` / `build-client --check` 全绿。

**手动（需重启该 profile 的 GUI）**

1. 打开 `sketch-1` → 顶栏只有「dsh-vibe-studio · 主窗口 ▾ ／ 复制 保存 预览 ⋯」一行，窄窗口不折行。
2. 点切换器 → 能看到演示草图那一行，点它就换过去；点「全部示意图」回清单。
3. 点 ⋯ → 撤销 / 重做 / 检查更新 / 导出 JSON / 复制压缩树 / 帮助都在；撤销按钮在没改过时是灰的。
4. 点「复制」→ 粘贴，得到绝对路径 `.vibe-studio/sketch/<id>.json`；贴进 DSH 会话能让 AI 打开这份图。
5. 点「预览」→ 变成「退出预览」，再点回编辑。

**验收标准**：以上 1~5 通过；`pnpm check` 全绿；host 探针断言数不变；左侧三栏 / 检查器 / 画布行为与改动前一致。

## 9. 需要你拍板

- [x] **实现路径**：A（会话态 + 条件渲染）
- [x] **「← 清单」去处**：收进切换器下拉（「全部示意图」）
- [x] **「编辑 / 预览」分段**：合并为单个「预览 / 退出预览」toggle
- [x] **复制位置内容**：绝对路径 `<projectPath>/.vibe-studio/sketch/<id>.json`
- [x] **未保存拦截**：本轮不做（与 `← 清单` 现有口径一致），记候选
- [x] **版本号**：v0.35.0

## 10. 实施记录

2026-11-11 实施 **v0.35.0**（路径 A + §9 六项默认值）：

- **会话态**：`viewmodel/use-sketch-editor.js` 加 `topMenu`（`'' | 'sketch' | 'more'`）与 `setTopMenu`（同值再点 = 关闭）；
  `openDocument` / `closeSketch` 重置为空；新增 `copyLocation()`（拼 `SKETCH_STORE_DIR/<id>.json` 绝对路径写剪贴板，
  未落盘时 toast 说明「还没保存」）。`constants.js` 加 `SKETCH_TOP_MENU_SKETCH` / `SKETCH_TOP_MENU_MORE` / `SKETCH_TOP_MENUS`。
- **顶栏重写** `view/sketch-panel.js`：`sketchTopBarVNode` → 切换器（`data-vibe-sk-switcher`、`aria-haspopup=menu`、
  `aria-expanded`、主行 `项目名 · 标题`、副行 `格式 · N 屏 · 已保存/未保存`）+ 动作条（`复制` / `保存` primary /
  `预览` toggle（`data-vibe-sk-mode-toggle`，预览态文案「退出预览」）/ `⋯`（`data-vibe-sk-more`））。
  菜单条件渲染：`sketch`（本项目草图行 + ＋新建 + 全部示意图）与 `more`（撤销 / 重做 / 检查更新 / 导出 JSON / 复制压缩树 / 帮助）。
- **归一化** `view/sketch-canvas.js`：`SKETCH_EDITOR_ACTIONS` 加 `setTopMenu` / `copyLocation`；`sketchSafeEditor`
  把未知 `topMenu` 回落空串。
- **样式** `view/theme.js`：`.vibe-sk-switcher*`（含 `data-active` 展开态）、`.vibe-sk-menu*`（绝对定位下拉、`z-index`）、
  `.vibe-sk-menuhost`；删除 `.vibe-sk-seg*`（不再有分段控件）。
- **探针**：原「九个按钮」断言改为「四个动作 + 两个菜单」；新增切换器标签 / 副标题 / 未保存标记、`setTopMenu` 接线、
  菜单内容与 `openSketch` / 帮助回调、预览 toggle 文案、`copyLocation` 降级不抛。
- **与提案的偏差**：无。草图中的菜单项「打开所在文件夹」未实现（需 host reveal 能力，非本轮范围），
  同类需求由顶栏「复制」覆盖，已在 §2 非目标记录。
- **遗留**：切草稿 / 回清单时未保存修改仍静默放弃（与改动前一致），记候选不占号。

