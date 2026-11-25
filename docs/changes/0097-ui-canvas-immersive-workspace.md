---
status: approved        # draft | approved | done | rejected
created: 2026-11-25
approved: 2026-11-26    # 用户「按 A 开始」
scope: src/client/capabilities/sketches, src/assets/skills/project-ui, docs/sketches.md
requires: R-98
summary: UI/UX 全屏沉浸工作区：页面铺满 + 元素树/标注工具化 + 双运行时（标注禁脚本 / 演示跑脚本）
issue: 全屏后页面仍只占 56% 或 46%，元素树与标注常驻挤压画面；交互态不跑脚本，做不到「除功能模块外交互与正式前端一致」
---

# 0097 UI/UX 全屏沉浸工作区（双运行时：标注 / 演示）

> 并行分支纪律（v0.68.0）：分支只写本提案与分片，不改 `README` / `package.json` / `roadmap` / 变更索引 / 台账 index；
> `R-98` 登记与 `docs/changes/README.md` 索引行由合并点 `node scripts/integrate.mjs` 补。版本条目走
> `docs/changelog/pending-<slug>.md`。

> 关联需求：R-98（待合并点登记）· 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 页面稿（本轮落盘，状态 `draft`）：
> [canvas-immersive-workspace.html](../../.vibe-studio/sketch/canvas-immersive-workspace.html)（标注运行时）/
> [canvas-immersive-workspace--interactive.html](../../.vibe-studio/sketch/canvas-immersive-workspace--interactive.html)（演示运行时）
> 渲染参考：[immersive-annotate.png](mockups/shots/immersive-annotate.png) / [immersive-demo.png](mockups/shots/immersive-demo.png)（1180×664，无头 Chromium 实拍）
> 2026-11-25 按画布标注 `demo-hud` 调整：演示控制从顶部浮层收进底部状态条，页面顶部不再有 overlay。

## 1. 背景与问题

**用户原话（2026-11-25）。**

> 「我想为 UI/UX 工具做一个全新的交互页面，实现在右栏全屏上面，当前的 1280 × 900 是谁决定的，我想在全屏页面铺满显示示意前端，将原本的元素树和标注改成工具的形式。」
> 「在全屏时可以有完整的交互体验，除了功能模块之外，所有的交互都是和正式前端一样。」

**先澄清「1280 × 900」不是画布尺寸。** 1280 是 R-62 / [提案 0058](0058-canvas-adaptive-layout.md) 为「量页面固有宽高」定的
**隐藏量测帧视口宽**（`src/client/capabilities/sketches/constants.js:270-287` 的 `probeViewport`）；900 是首次量高前的
**临时高度**，量到内容外框后立即按内容重设（`view/ui-preview.js:426-462`、`view/theme.js:264-274`）。真实显示尺寸是
「右栏宽度 + 页面声明比例」算出的最大内接矩形（`viewmodel/use-ui-canvas.js:167-199`）；没声明比例的页才回落到 1280 量测宽。
本项目 25 张稿里 24 张已声明比例，只有主页写 `auto`（`docs/sketches.md:163-170`），所以量测口径今天只影响主页。

**「全屏了还没铺满」的直接原因是四态摆放，不是 1280。** S / T / S2 / P 下页面分别只拿到约 100%（左侧）/ 56% / 46% / 100%
（`view/theme.js:203-257`）：宿主把右栏切到全屏只是把整块画布放大，`t` 态页面依然只占 56% 高，元素树与标注仍常驻。

**交互做不完整的根因是单一运行时。** `ui-html/v1` 把 `<script>` 判为错误（`model/ui-html.js:120`），渲染前剥离脚本 / `base`
并在头部注入 `script-src 'none'` 的 CSP（`:15-33`），iframe 是 `sandbox="allow-same-origin"`、不给 `allow-scripts`
（`view/ui-preview.js:850-870`）。同源是为了父页面能遍历 `contentDocument` 出元素树、做点选与高亮；一旦允许脚本又保留同源，
页面脚本就能碰父窗口与插件 DOM（信任边界被打穿）。R-94 因此只交付了「无脚本、只认 `data-vs-nav`」的跳转（[0093](0093-ui-canvas-nav-preview.md)），
R-97 只做「交互态就地化」（[0096](0096-ui-canvas-interactive-inline.md)）——脚本级交互一直明确留给二期。

**影响面。** 只影响 client `sketches` 的视图 / 校验层与内容资产技能；host 路由、数据形状（`index.json` / `annotations.json` / 页面 HTML 格式）
不变。不新增依赖，不改写盘路径。

## 2. 目标与非目标

**目标**

1. **全新「沉浸工作区」视图**（第三种画布视图，与主页、四态页态并列）：页面 iframe 视口 = 整个 tab body，真 reflow，
   不内接、不整体缩放；画布 chrome 全部改为浮层，不占页面像素。
2. **元素树 / 标注 / 组件变工具**：左侧一条竖工具条（选择 / 标注 / 结构 / 组件 / 尺寸 / 聚焦 / 退出），
   右侧滑出可收起面板，底部一条状态条；默认只显示工具，页面不被挤压。
3. **双运行时**：
   - 标注运行时 = 现状（同源、剥离脚本、CSP 禁脚本、可点选 / 元素树 / 标注）；
   - 演示运行时 = 同一份 HTML 放进 **opaque iframe**（`sandbox="allow-scripts"`，不给 `allow-same-origin`），
     CSP 只放行内联样式 / 内联脚本 / `data:` 图与字体，禁联网、禁表单提交、禁弹窗；
     页面脚本真实执行，tab 切换 / 弹层 / 菜单 / 表单校验这些本地交互与正式前端一致。
4. **功能模块占位边界**：真实写盘 / 发请求 / 跳外部链接的动作不做；页面不联网、不落数据；
   跨页仍只认 `data-vs-nav`（目标必须是本项目已有页面）。
5. **入口**：页态头新增「⤢ 沉浸」；沉浸里「▶ 演示 / ■ 退出演示」。宿主右栏全屏走宿主 chrome，
   也提供同一处「全屏」动作（`commandTarget` + `toggleFullscreen`，形状探测，缺方法时只做 tab 内沉浸）。
6. **页面格式演进**：`ui-html/v1` 允许 `<script>`（**只在演示运行时执行**；标注运行时照旧剥离并提示），
   技能与文档同步口径。

**非目标**

- 不接真实前端 dev server、不联网、不代理接口、不做登录态；「功能模块」首版一律占位。
- 不改页面 id / 旁注 / 目录（`parents` / `statuses`）/ 删除 / 保存协议（D46 / D58）。
- 不删除现有四态摆放与主页；沉浸只是并列视图，非全屏 / 非沉浸仍是今天的编辑面。
- 不做「同一 iframe 内边标注边跑脚本」的双语义（那需要同源 + 脚本，见路径 B）。
- 不做脚本级调试器 / 控制台 / 网络面板。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 是（中） | `ui-html/v1` 的「允许脚本 / 剥离脚本」判定只改 `model/ui-html.js` 一处；技能与文档只做投影，不抄第二份。 |
| INV-2 双半身单向契约 | 否 | host 零新增路由 / 字段；client 仍只经注入服务，演示运行时也不向 host 发请求。 |
| INV-3 永不 crash boot | 是 | `useTabInfo` / `toggleFullscreen` 缺失、opaque iframe 被宿主策略拒绝、脚本抛错、脚本死循环：一律降级为「只读 + 提示」，退出演示仍可用（chrome 在父页面）。 |
| INV-4 零外部运行时依赖 | 否 | 无新增依赖；样式仍只用 `--dsw-*` / `--vibe-ui-*` 令牌 + fallback（D22 / D27）。 |
| INV-5 副作用只在用户点击后 | 是（口径） | 演示运行时是**只读世界**：CSP `connect-src 'none'`、`form-action 'none'`、无 `allow-forms` / `allow-popups`；脚本无法写盘、发请求、开窗。localStorage / cookie 在 opaque origin 不可用。 |
| INV-6 长任务不阻塞 | 否 | 不涉 job；脚本死循环只卡 iframe，父页面「退出演示」仍可点（卸载即杀）。 |
| INV-7 面板与工具共用 operation 层 | 否 | 不新增 operation。 |
| INV-8 文档与代码同变更 | 是 | 见 §5：`docs/sketches.md` / `decisions.md`（拟 D87）/ `project-ui` 技能 / `README` 版本历史 / roadmap / 探针同变更。 |
| INV-9 先提案后代码 | 是 | 本提案即产物；用户选路 A（2026-11-25），批准后才实施。 |
| 红线 R-A ~ R-J | 无 | 不新增依赖、不自行重启、不把需求状态写进 README。 |

## 4. 实现路径调研（用户已选 A）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A 双运行时（已选）** | 标注运行时不动；演示运行时把同一份 HTML 放进 `sandbox="allow-scripts"` 的 opaque iframe，CSP 放行内联脚本 / 样式、禁联网与表单；沉浸 = 页面铺满 + 工具浮层；`<script>` 从 error 降为提示 | `model/ui-html.js`（CSP 生成器 + `HAS_SCRIPT` 口径）、`view/ui-preview.js`（两种 srcdoc + sandbox）、`view/ui-canvas.js`（沉浸壳 / 工具条 / 演示态）、`view/theme.js`、`constants.js`、`seats.js`（`useTabInfo` + 全屏动作）、`probe-client.mjs`、技能与文档 | 演示态没有实时元素树 / 标注（工具置灰或提示退出演示）；页面用不了 localStorage / cookie；要改格式契约（技能 + 文档 + 发送模板）；死循环脚本只能靠退出演示兜底 | **推荐**：唯一能同时满足「真交互」与「标注面不受污染」的路；信任边界不扩大 |
| B 单运行时同源 + 脚本 | `sandbox="allow-scripts allow-same-origin"`，一个 iframe 同时可点选、可跑脚本 | `ui-preview.js` + `ui-html.js` + 文档 | 页面脚本可读父窗口、插件 DOM、同源数据；AI 写的页面不再可信；违背「页面只是静态设计稿」的既有安全前提 | 不推荐：安全面不可控，且与「标注点击」语义打架 |
| C 零脚本 | 保持 v1 禁脚本，只用原生 HTML/CSS 表达交互（`details` / `:target` / `:checked` / `<dialog open>`） | 无运行时改动 | 做不到「所有交互和正式前端一样」；tab / 弹层 / 校验 / 菜单写不了或变 hack，用户诉求落空 | 不推荐：只能覆盖一小部分交互 |

**A 的六个子口径（建议默认值，见 §9 待你确认）**

1. **铺满**：沉浸态页面视口 = 舱尺寸（宽高都由容器决定），不内接、不缩放；声明比例只在非沉浸四态生效。
   面板 / 工具条 / 状态条全部绝对定位浮在页面上，不改变 iframe 尺寸。
2. **工具形态**：左侧竖条（选择 / 标注 / 结构 / 组件 / 尺寸 / 聚焦，分隔后「退出沉浸」）+ 右侧滑出面板（宽度约 316，
   一次只开一个工具）+ 底部状态条（页面 · 视口 · 待处理 · 保存 · 演示）。默认选中「选择」，右侧面板收起。
3. **两种沉浸状态**：`标注`（annotate runtime，可点选 / 树 / 旁注）与 `演示`（demo runtime，页面接管点击）。演示态**顶部不浮任何条**：
   「演示中 / 切页 / 运行时 / 退出」全部收进底部状态条，左侧工具条不画（结构 / 标注不可用，状态条给一句原因）。
   切换时重载 iframe：演示里滚动与输入状态不保留（首版接受，不进契约）。
4. **入口**：页态头「⤢ 沉浸」；沉浸里「▶ 演示」。宿主全屏用 `ctx.sidebarRight.commandTarget(el)` +
   `toggleFullscreen(target)`（与宿主 chrome 同一调用；不在公开 `ISidebarRight` 面上，按形状探测 + try/catch，失败只做 tab 内沉浸）。
5. **脚本契约**：`<script>` 允许，但**只用于本地交互**；禁止网络、禁止写盘、禁止依赖 localStorage / cookie。
   标注运行时照旧剥离脚本并在页面问题里提示「脚本只在演示态执行」；演示运行时才执行。
6. **功能模块占位**：页面里的写操作按钮（新建 / 派单 / 保存 / 删除）在演示里可点可看状态变化，但不发请求、不落数据；
   页面作者用 `data-vs-demo="placeholder"` 标注的控件在演示里显示「演示占位」提示（可选属性，不改旁注契约）。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/sketches/model/ui-html.js` | CSP 生成器按运行时分支（annotate：现状；demo：`script-src 'unsafe-inline'` + `connect-src 'none'` + `form-action 'none'` + `media-src 'none'`）；`HAS_SCRIPT` 从 error 改提示；仍只在 annotate 运行时剥离脚本 |
| `src/client/capabilities/sketches/view/ui-preview.js` | `sandbox` 按运行时切换；annotate 保持 `allow-same-origin`，demo 为 `allow-scripts`（opaque）；演示态不量测、不建树、不注入检查器样式 |
| `src/client/capabilities/sketches/view/ui-canvas.js` | 新增 `view: 'immersive'` 壳与工具条 / 面板 / 状态条；`data-vibe-ui-view` / `data-vibe-ui-runtime` 出口；演示态只渲染最小 chrome；`Esc` 优先级（演示 → 工具 → 沉浸） |
| `src/client/capabilities/sketches/view/theme.js` | 沉浸布局（`data-vibe-ui-view='immersive'`）：`stage` 绝对铺满、工具条 / 面板 / 状态条 / 徽标样式；只用宿主令牌 |
| `src/client/capabilities/sketches/constants.js` | 工具条 / 面板 / 状态条 / 演示提示文案；沉浸与演示的状态枚举；脚本提示文案 |
| `src/client/capabilities/sketches/seats.js` | 把 `useTabInfo` 透传给画布；全屏动作走 `commandTarget` + `toggleFullscreen`（探测 + 降级） |
| `src/client/capabilities/sketches/model/session-message.js`、`view/ui-home.js` | 发送给会话的模板去掉「不写 `<script>`」，改成「脚本只用于本地交互、演示态执行」 |
| `src/assets/skills/project-ui/SKILL.md`、`references/format.md` | 格式契约：`<script>` 允许与边界、演示态语义、`data-vs-demo` 可选属性 |
| `docs/sketches.md` | `ui-html/v1` 表、演示 / 标注双运行时、手势表、非目标同步；页面稿登记 |
| `docs/decisions.md` | 追加 D87（批准后）：双运行时 + 沉浸工具化 + 脚本只在演示态 |
| `docs/roadmap.md`、`docs/changes/README.md`、`README.md`、`docs/changelog/pending-*.md` | 合并点 / 实施时补：R-98、索引行、版本历史、变更条目 |
| `scripts/probe-client.mjs` | 断言：两套 CSP / sandbox、`HAS_SCRIPT` 提示、沉浸根属性、工具条按钮集合、演示态不挂树 / 标注、全屏降级、`Esc` 优先级 |
| `scripts/build-client.mjs` | 不新增源文件时不改；若拆文件，登记 `SOURCES` |

> host 零改动；不新增路由、字段、依赖。分支只提交本提案 + 两份页面稿 + `index.json` 登记，其余共享账本由合并点补。

## 6. 行为变化

**用户可见**

- 页态头多一颗「⤢ 沉浸」；进入后页面铺满整个右栏（宿主全屏时铺满整窗），左侧一条工具条、右侧可收起面板、底部状态条。
- 「标注 / 结构 / 组件 / 尺寸 / 聚焦」都从常驻面板变成工具；关掉面板后页面占满、无留白。
- 「▶ 演示」后页面脚本执行：tab 切换、下拉、弹层、表单校验等本地交互与正式前端一致；工具不可用，回到标注态才可标注。
- 演示态在底部状态条常驻「演示中 / 不联网 / 功能模块为占位」标识（顶部不再有浮层）；页面里的写操作不落数据。

**工具 / AI 可见**

- `ui-html/v1` 允许 `<script>`（只用于本地交互）；`HAS_SCRIPT` 不再是错误，改为提示「脚本只在演示态执行」。
- 新增可选属性 `data-vs-demo="placeholder"`：演示态对该控件显示占位提示，不改变旁注契约。
- 发送给会话的模板与 `project-ui` 技能同步口径。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 页面脚本死循环 / 内存暴涨 | iframe 卡住，不影响父页面工具条与「退出演示」 | 退出演示即卸载 iframe；状态不持久化，重进从整页开始 |
| 页面伪装成宿主界面（钓鱼 / 误导） | 用户可能误信 | 演示态常驻「演示中」徽标 + 页面 id / 路径；不允许全屏隐藏该徽标 |
| 脚本里 `localStorage` / `cookie` 抛错 | 页面自身报错 | 契约明示不可用；页面问题里给提示，不视作校验失败 |
| `toggleFullscreen` 不在公开接口 | 宿主升级后动作失效 | 形状探测 + try/catch，失败只保留 tab 内沉浸；不影响打开 / 标注 |
| 演示态看不到元素树，用户以为坏了 | 体验落差 | 工具条「结构 / 标注」在演示态显示禁用态 + 一句话原因 + 「退出演示」按钮 |
| 格式放宽后旧页面不受影响 | 无（脚本被 annotate 运行时剥离） | 删除 demo 运行时与 `HAS_SCRIPT` 口径即可回退到 v0.90.2 行为 |

## 8. 验证

**自动化**

- `node scripts/probe-client.mjs`：两套 CSP 字符串、两套 sandbox、`HAS_SCRIPT` 提示、`data-vibe-ui-view='immersive'`、工具条按钮 / 禁用态、
  演示态不建树 / 不挂标注、`Esc` 优先级、全屏降级；原四态 / 聚焦 / 交互态断言保持绿。
- `node scripts/probe-host.mjs`：host 零改动，确认既有断言不变。
- `pnpm check:branch`（或 `pnpm check`）：拼装 + 语法 + 双探针 + 文档闸门 + 台账。

**手动**

1. 打开右栏 UI/UX → 任一页 → 点「⤢ 沉浸」：页面四边贴满画布，工具条 / 状态条浮在上面；关面板后页面像素不变大。
2. 拖宿主右栏宽度 / 点宿主「全屏」：页面始终铺满，不出现左右或上下留白；退出宿主全屏回原样。
3. 点「▶ 演示」：页面里 tab / 弹层 / 下拉可点；基准页脚本抛错时显示错误提示而不白屏；「退出演示」随时可用。
4. 演示态点「结构 / 标注」：显示禁用原因；退出演示后可正常标注、保存、发送。
5. 写一页含 `<script>` 的稿：标注态不执行且提示；演示态执行；控制台无外部请求。

**验收标准**

- 沉浸态页面 iframe 的 `clientWidth / clientHeight` 等于舱尺寸（误差 ≤ 1px），无内接留白；
- 演示态页面里的脚本状态变化可见（如 tab 切换），且 Network 面板零请求；
- 标注 / 保存 / 发送协议、`index.json`、旁注文件格式零改动；
- 探针全绿。

## 9. 需要你拍板

- [x] 实现路径：**A 双运行时**（2026-11-25 已选）
- [x] 确认 A 的六个子口径（2026-11-26 用户「按 A 开始」= 六个默认值全部采纳）
- [x] 页面稿 `canvas-immersive-workspace` 与 `--interactive` 的布局与工具集合（已按画布标注 `demo-hud` 收口）

## 10. 实施记录

**2026-11-26（按 A 实施）**

| 提案里的项 | 实际落点 | 偏差 |
|---|---|---|
| 双运行时 CSP / sandbox | `model/ui-html.js`：`UI_PREVIEW_CSP_DEMO` / `uiRuntimeOf` / `uiPreviewSandboxOf`；`uiPreviewHtmlOf(html, runtime)` 按运行时清标签 + 注 CSP | 无 |
| `HAS_SCRIPT` 降级 | 同文件问题表：`HAS_SCRIPT` 由 error 改 warning，文案写清「只在演示态执行」 | 无 |
| 预览按运行时切换 | `view/ui-preview.js`：`runtime` / `immersive` 两个入参，sandbox 走 `uiPreviewSandboxOf`；demo 下不量测 / 不建树 / 不注入检查器 / 不挂装饰 / 不画量测帧；沉浸走 `uiFrameOf({ mode: 'fill' })` | 无 |
| 沉浸壳 / 工具条 / 面板 / 状态条 | `view/ui-canvas.js` 新增 `UiImmersiveRail` / `UiImmersivePanel` / `UiImmersiveStatus` + 第三个视图 `immersive`；`view/theme.js` 新增沉浸样式段（全部绝对定位，iframe 不被挤压） | 无 |
| 入口 / 宿主全屏 | 页态头「⤢ 沉浸」；`seats.js` 的 `uiCanvasToggleHostFullscreen`（`commandTarget` + `toggleFullscreen`，探测 + try/catch，失败回一句「只在 tab 内铺满」） | **不读 `useTabInfo`**：全屏是 toggle，不需要当前状态；少一个条件 hook，也少一处宿主形状依赖 |
| `Esc` 优先级 | 纯函数 `uiEscapeLayerOf` 收口（演示 → 工具 → 沉浸 → 交互 → 排版菜单 → 浮动框 → 聚焦） | 提案只写到「演示 → 工具 → 沉浸」，往下沿用既有顺序 |
| 脚本边界（技能 / 文档 / 模板） | `src/assets/skills/project-ui`（1.6.0：SKILL.md + references/format.md）、`docs/sketches.md`（§3 双运行时表 / §5 沉浸与双运行时 / 手势表 / §8 非目标）、新建指令与「发送给会话」模板 | 无 |
| 新增可选属性 `data-vs-demo="placeholder"` | 只在技能与文档里定契约（插件不消费：演示态是 opaque 帧，读不到页面属性） | 提案 §4 口径 6 原本就是「可选属性」；这里明说插件不解析，避免以为有校验 |
| 探针 | `scripts/probe-client.mjs` 新增 27.19（5 条 `ok`）+ 画布装配段（沉浸入口 / 工具面板 / 演示态 / 退出） | 无 |

**合并点补的（分支纪律）**：`R-98` 登记、`docs/changes/README.md` 索引行、`docs/roadmap.md`、`D87`（`docs/decisions.md`）、README 版本历史、
`lib/client.js` 产物与 `docs/changelog.md` 索引——本分支只写 `docs/changelog/pending-ui-canvas-immersive.md`。

**已知取舍（按提案 §7）**：演示态没有实时元素树 / 标注（opaque 帧读不到页面 DOM），工具条不画、原因写在状态条；
切换运行时重载 iframe，滚动与输入状态不保留；页面脚本死循环只卡 iframe，父页面「退出演示」仍可点（退出即卸载）。
`localStorage` / `cookie` 在不透明源不可用，技能里已写明「别依赖 storage」。

