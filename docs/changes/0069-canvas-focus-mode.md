---
status: draft
created: 2026-11-15
approved:
scope: src/client/capabilities/sketches/{constants.js,view,viewmodel} · src/client/app-probe.js · scripts/probe-client.mjs
requires: R-73
issue: 选中一块父元素后，右栏预览仍只能看整页，小元素太小；加「聚焦」让预览只渲染该元素并按外框缩放
---

# 0069 画布聚焦：选中父元素后预览只渲染它

> 关联需求：[R-73](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md) ·
> 契约基线：[sketches.md](../sketches.md)（`ui-html/v1` / 旁注，本提案不改其格式）·
> 前序提案：[0058](0058-canvas-adaptive-layout.md)（三态摆放 / 量测帧 / 舞台缩放链，本提案在其上叠加）、
> [0057](0057-canvas-full-preview.md)（档位与整页缩放）、[0056](0056-rightbar-ui-canvas.md)（画布进右栏 tab）
>
> 讨论材料（同变更）：设计稿 [`.vibe-studio/sketch/canvas-focus.html`](../../.vibe-studio/sketch/canvas-focus.html)
> （F1 未聚焦 → F2 竖状聚焦 → F3 横状聚焦 → F4 不可聚焦的边界态）。
> 本提案按计划模式撰写：2.1 选路已完成（用户 2026-11-15 选定路径 **A 镜头裁切**），2.2 页面稿待你在画布写旁注确认。

## 1. 背景与问题

右栏画布自 v0.47.0 起按页面**固有比例**选摆放（[sketches.md §5](../sketches.md)）：竖状走 A/B 态
（按固有宽渲染 + 整页缩），横状维持 C 态（档位「自适应 / 1280 / 1440」+ 整页开关）。
这套机制解决的是「整页怎么塞进窄栏」，**没有一个机制解决「只看一块」**：

- 右栏常年 360~500px 宽；一个 404px 版心的竖状页整页缩进之后，页面里的**一个卡片 / 一个表单 / 一个工具条**
  被缩到只剩几十像素高，文字不可读；
- 「整页」档（`ui-preview.js` 的 `zoom.page`）方向相反：它把**整页**再缩得更小，用来「一眼看全」，不是放大局部；
- 用户此时的实际动作是**先把某个父元素选中**（元素树里点一行，或页面里点那块），想看这一块到底长什么样、
  再写提示词让 AI 改它。预览与选中之间缺一条「只看选中的这块」的通路。

证据（现状实现）：

- 预览是同源只读 iframe（`sandbox="allow-same-origin"`，不给 `allow-scripts`），
  舞台已经具备 `transform: scale()` 缩放链、`overflow: hidden` 的裁剪容器与像素占位换算
  （`view/ui-preview.js:383-403`、`viewmodel/use-ui-canvas.js:60-85`、`view/theme.js:550-566`）；
- 元素外框本来就要量：隐藏量测帧已在按 1280 视口量页面固有外框（`view/ui-preview.js:263-292`、`uiIntrinsicBoxOf`）；
- 选中元素带**活的 DOM 引用**（`model/ui-html.js:378` 的 `element: node`），量它的 `getBoundingClientRect()` 不需要新通道；
- 运行时改 iframe 内 DOM（选中描边 / 占位虚线框）已有先例且不落盘（`view/ui-preview.js:47-75`）；
- 比例控件只在横状 C 态出现（`view/theme.js:349`），A/B 态由画布自动整页缩 —— 聚焦条要接的正是这块位置。

## 2. 目标与非目标

**目标**

1. 选中任意带 `data-vs-id` 的元素（含叶子）后，可**一键聚焦**：预览舱只渲染该元素（其余内容不出现在可见区域），
   并按该元素外框自适应缩放到预览舱内（上限放大，避免小按钮被放到满屏）。
2. 聚焦是**渲染范围**，不是数据：不改页面 `.html`、不改旁注、不改选中 / 插入占位 / 保存 / 发送给会话的语义与请求体。
3. 聚焦态**可见且有出口**：预览舱顶部一条聚焦条（`← 退出聚焦` + `#id <tag>` + 实际尺寸 + 比例「自适应 / 1:1」），
   `Esc` 与「退出聚焦」都能回整页。
4. A / B / C 三态都支持；聚焦只在**预览舱内部**生效，不改摆放（`data-vibe-ui-layout` 不变）。
5. 量不到元素外框（文档不可读 / 元素消失 / 形状漂移）→ 静默退回整页，不打断标注主流程（INV-3）。

**非目标**

- 不做多级「进入容器」（没有面包屑逐层下钻）：一次只聚焦一个元素；聚焦范围内再选中子元素仍可继续标注，
  但不会叠加第二层裁剪。
- 不抽离 DOM、不重建 iframe、不改 `ui-html/v1`（不加自述属性，不要求页面配合）。
- 不做 hover 高亮、不做元素尺寸编辑、不做截图 / 导出、不做聚焦态下的拖拽平移。
- 不改 host、不改路由、不改旁注格式、不新增运行时依赖、不新增源文件（改动全落在既有文件里）。
- 不改页面清单态、空态与三态摆放阈值。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 不涉及模板 / 校验 / id 推导；聚焦阈值为 `constants.js` 一份常量，探针引用同值 |
| INV-2 双半身单向契约 | 是（只读侧） | 只读 iframe `contentDocument` 做测量与裁剪，不新增路由、不新增 host 服务；host 零改动 |
| INV-3 永不 crash boot | 是 | 量不到外框 / 元素消失 / `onResize` 缺失 → 静默退回整页并清空聚焦；所有 DOM 访问包 try/catch |
| INV-4 零外部运行时依赖 | 否 | 零新增依赖；`lib/client.js` 仍由 `build-client.mjs` 拼装自包含 |
| INV-5 副作用只在用户点击后 | 否 | 聚焦零写入、零请求；写盘仍只有用户点「保存」写 `.annotations.json`，`.html` 永不写 |
| INV-6 长任务不阻塞 | 否 | 无长任务；测量是一次同步布局读取，只在载入 / 渲染宽度变化 / 装饰变化后跑 |
| INV-7 面板与工具共用 operation 层 | 否 | 无 host operation / 工具 schema 改动 |
| INV-8 文档与代码同变更 | 是 | 实现时同变更更新 `README`（版本历史与画布小节）、[sketches.md](../sketches.md)（§5 摆放与手势表）、
`docs/roadmap.md`（R-73 → 已完成）、`docs/roadmap-archive.md`（滚动窗口）、`docs/changelog.md`、台账三个单元的 `updatedIn` |
| INV-9 先提案后代码 | 是 | 本提案即其产物；`approved` 前不动运行代码 |
| 红线 R-A ~ R-K | 无 | 不复制规则（R-A）/ 不写文件（R-B / R-D）/ 不加依赖（R-C）/ 不堆入口（R-E）/ 不阻塞（R-F）/
不双套校验（R-G）/ 跳闸门不在本提案（R-H）/ 未跳提案（R-I）；**R-J 会在交付说明标注「需重启该 profile 的 GUI」** |

## 4. 实现路径调研（≥ 2 条，选路交用户）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）镜头裁切** | iframe 仍把整页按**桌面 / 固有宽**渲染；预览舱里套一个裁剪窗口，把 iframe 用 `translate(-x, -y) scale(s)` 平移到选中元素外框上，只露出这一块。元素外框在**可见帧**里用 `getBoundingClientRect()` 量（载入后 / 渲染宽度变化 / 装饰变化 / 预览舱尺寸变化四处重算） | `view/ui-preview.js`（量 + 舞台）、`viewmodel/use-ui-canvas.js`（新增纯函数 `uiFocusStageOf`）、`view/ui-canvas.js`（状态 + 聚焦条）、`view/ui-inspector.js`（「聚焦」按钮）、`view/theme.js`（聚焦条样式）、`constants.js`（`UI_FOCUS` + 文案）；host 零改动 | 需要处理重算时机；页面里的 `position: fixed` / sticky 层会随页面一起进裁剪区（视觉噪音，非错误）；元素阴影 / 圆角可能被切边（留 padding）；放大 > 1 倍细节清楚但比例失真（给「1:1」） | **推荐**（用户 2026-11-15 选定）：零 DOM 变异、像素级保真（看到的就是真实页面被裁出的那块），复用现有缩放链与量测帧 |
| B 运行时隐藏子树 | 往 iframe 里标「祖先链 + 目标子树」以外的节点并隐藏（`display: none`），再按目标外框缩放 | 同 A，多一份标 DOM 的遍历与还原逻辑 | `display: none` 会把兄弟节点从 flex / grid 里摘掉 → 目标被拉宽 / 重排，看到的**不是它在真实页面里的样子**；改用 `visibility: hidden` 保真，又必须再做 A 的裁切换算 → 复杂度同 A，还多一份变异与还原风险 | 不推荐：牺牲真实上下文；只有「想看它单独长什么样」时才值得，属另一条需求 |
| C 抽离子树另建 iframe | 取选中元素 `outerHTML` + 页面 `<head>` 样式拼新文档，按元素宽渲染 | 同 A，多一个 HTML 组装与 `srcdoc` 重载步骤 | `body > .x`、`:nth-child`、继承自 `body` 的字号 / 颜色、`vh` / `vw` 全会漂；标注坐标还对得上 `data-vs-id`，但**评审结论可能不成立**；且倒逼页面为提取而写 | 不推荐（可作二期「单独看一块」的补充，不当聚焦默认行为） |

选路记录：**用户 2026-11-15 选定 A**。§9 的交互取舍仍待拍板。

## 5. 改动清单

> 阶段 2.3 会按「函数 / 对外面 / 数据形状 / 路线」再核一遍；下面已按推荐的 A 写全。

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/sketches/constants.js` | 新增 `UI_FOCUS = { padding: 12, maxScale: 2, minScale: 0.2 }`（留白 / 放大上限 / 缩小下限，唯一来源）与 `UI_TEXT.focus`（`enter` / `exit` / `hint` / `noId` / `lost` 文案） |
| `src/client/capabilities/sketches/viewmodel/use-ui-canvas.js` | 新增纯函数 `uiFocusStageOf({ focusBox, paneWidth, paneHeight, padding, maxScale, minScale })` → `{ width, height, scale, offsetX, offsetY, scaledWidth, scaledHeight, scaled, clipped }`：给定元素外框与预览舱尺寸，算出裁剪窗口尺寸、缩放比与 iframe 平移量；非法 / 缺失输入返回 `clipped: false`（调用方退回整页）。不动 `uiPreviewLayoutOf` / `uiAspectOf` / `uiCanvasLayoutOf` |
| `src/client/capabilities/sketches/view/ui-preview.js` | 新 prop `focus: string`（聚焦的 `data-vs-id`，空 = 不聚焦）。聚焦时：iframe 渲染宽度取页面固有宽（量不到用 `UI_LAYOUT.probeViewport`）、高度取整页高；隐藏量测帧之外再在**可见帧**里量 `目标.getBoundingClientRect()`（并把 iframe 内部滚动归零）；渲染裁剪窗口 `div.vibe-ui-focus-window` + iframe `transform`；聚焦时**不** `scrollIntoView`（避免内部滚动导致裁切错位）；渲染聚焦条 `UiFocusBar`。量不到 → 回调 `onFocusLost` 清聚焦 |
| `src/client/capabilities/sketches/view/ui-canvas.js` | `const [focus, setFocus] = useState('')`；`enterFocus(id)` / `exitFocus()`；**自动退出**：切页 / 重新载入 / 选中元素不在聚焦子树内 / 页面里元素消失；`Esc` 优先级 = 先收抽屉、再退聚焦；根节点落 `data-vibe-ui-focus`（值 = id 或空）；把 `focus` 传给 `UiPreview`，把 `onFocus` / `focus === selection` 传给选中卡 |
| `src/client/capabilities/sketches/view/ui-inspector.js` | 选中卡新增「聚焦」按钮（`data-vibe-ui-focus-enter`），聚焦中变成「退出聚焦」（`data-vibe-ui-focus-exit`）；选中为空 / 选中 `body` / 元素不存在时按钮禁用并给 `title` 说明 |
| `src/client/capabilities/sketches/view/theme.js` | 新增 `.vibe-ui-focus-window`（`position: absolute; overflow: hidden`）、`.vibe-ui-focus-bar`（浮在预览舱顶部，复用 `--dsw-*` 令牌与 `.vibe-ui-zoom-toolbar` 的胶囊形制）、聚焦时隐藏档位控件；三态（`side` / `focus` / `stack`）都只在预览舱内生效，不改摆放 |
| `src/client/app-probe.js` | 导出面加 `uiFocusStageOf` / `UI_FOCUS` |
| `scripts/probe-client.mjs` | 新增「画布聚焦」一节：纯函数（三种边界：小元素放大到上限 / 大元素缩小 / 非法输入退回整页）、渲染（聚焦按钮出现条件、聚焦条内容、`data-vibe-ui-focus` 落值、自动退出条件、`Esc` 优先级）、以及「保存请求体与 v0.56.0 同值」（证明聚焦不改数据） |
| `README.md` · `docs/sketches.md` · `docs/roadmap.md` · `docs/roadmap-archive.md` · `docs/changelog.md` · `docs/modules/index.json` · `.vibe-studio/modules.json` · `package.json` | 实现时同变更：版本历史、§5 摆放与手势表、R-73 状态与滚动窗口、台账 `ui-canvas-views` / `ui-canvas-session` / `sketches-constants` 的 `updatedIn`、版本号 |

**不新增源文件**：新逻辑落在既有 6 个文件里（`constants` + 1 纯函数 + 3 个 view + 选中卡），
符合 [structure.md §3](../structure.md) 的分层（纯换算进 viewmodel、DOM 只读进 view、状态进画布组合）。
**对外面零变化**：无新路由、无工具 schema、无旁注字段、无 `ui-html/v1` 新属性。

## 6. 行为变化

**用户可见**

- 选中一个带 `data-vs-id` 的元素后，选中卡出现「聚焦」按钮；点它 → 预览舱只显示这个元素（周围留 12px，
  其余内容移出可见区），并按预览舱尺寸自适应缩放（放大有上限、不把小按钮放到满屏）。
- 预览舱顶部出现聚焦条：`← 退出聚焦 · #id <tag> 宽×高 · [自适应][1:1]`；`Esc` 或「退出聚焦」回整页，
  回到原来的档位 / 摆放状态（档位状态本身没被改，只是聚焦期间被聚焦条接管）。
- 聚焦期间：点裁剪区里的元素仍能选中（含选中聚焦范围内的子元素）；元素树仍显示全量，范围外的行**淡化**；
  写提示词 / 拖占位 / 保存 / 发送给会话的行为与请求体**完全不变**。
- 选中聚焦范围外的元素、切页、点「重新载入」、或页面里该元素消失 → 自动退出聚焦（有 toast 说明）。

**工具 / 契约可见**：无（无 host 路由、无工具 schema、无旁注字段、无 `ui-html/v1` 变更）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 页面里有 `position: fixed` / `sticky` 的头部、浮层 | 它们会随页面一起进入裁剪区，看起来像悬在元素上 | 属已知取舍（不为了聚焦去改页面 DOM）；写进 §9，二期可做「聚焦时临时改 fixed 为 absolute」 |
| 元素外框在「占位插入 / 页面内部滚动 / AI 改页」后变旧 | 裁剪窗口错位，看到别的地方 | 在载入后、渲染宽度变化、装饰变化、预览舱尺寸变化四处重算；量不到即退回整页并清聚焦 |
| 放大 > 1 倍时文字边缘在旧 Chromium 上发虚 | 观感 | 给「1:1」档；上限由 `UI_FOCUS.maxScale` 一个常量收口 |
| 元素阴影 / 圆角超出外框被切边 | 观感 | 裁剪窗口四周留 `UI_FOCUS.padding`（默认 12px） |
| 聚焦后用户以为「页面只剩这一块」而误判 | 认知偏差 | 聚焦条常驻 + 明确文案；`Esc` 一键回整页；退出后高亮仍在 |
| 聚焦状态与选中状态互相干扰 | 操作困惑 | 规则写死：聚焦不自动选元素；选中范围外元素即退出聚焦（可预期，不静默） |

纯 client 改动、无数据迁移、无 host 契约变化 → 回滚 = `git revert` 单个提交；聚焦状态只在内存，重启即清。

## 8. 验证

**自动化**（`pnpm check` 全绿；条数以脚本输出为准，本文不写死数字）

- `node scripts/probe-client.mjs`：新增「画布聚焦」一节，覆盖
  ① `uiFocusStageOf`：小元素放大到 `maxScale` 上限 / 大元素缩到舱内 / 缺字段与非法值退回 `clipped: false`；
  ② 渲染：未选中时无「聚焦」按钮、选中 `body` 时禁用、聚焦后 `data-vibe-ui-focus` 落值且聚焦条存在；
  ③ 自动退出：选中范围外元素 / 切页 / 元素消失三种路径都清聚焦；
  ④ `Esc` 优先级（抽屉开着先收抽屉，否则退聚焦）；
  ⑤ **保存请求体与 v0.56.0 同值**（证明聚焦不改数据面）。
- `node scripts/probe-host.mjs` / `build-modules.mjs --check` / `eval-modules.mjs` / `check-docs.mjs`：应与改动前同级（host 无改动）。

**手动验收**（需用户重启该 profile 的 GUI，R-J）

1. 右栏「UI/UX」选 `rightbar-ui.html`（竖状）→ 元素树里选中一个容器（如 `#rail` / `#card-*`）→ 点「聚焦」：
   预览只剩该元素、四周留白、文字可读；聚焦条显示 id / 尺寸；`Esc` 回整页。
2. 切到 `vibe-studio-workbench.html`（横状）→ 聚焦一个工具条：档位控件被聚焦条接管；「1:1」档下元素按真实像素显示。
3. 聚焦期间选中范围外的元素 → 自动退出聚焦并有 toast；再次聚焦 → 正常。
4. 聚焦期间写一条提示词并保存 → `git status` 只有 `.annotations.json` 变化，`.vibe-studio/sketch/*.html` 的 mtime 不变。

**验收标准**（可判定）

- 聚焦后预览舱可见区域只包含目标元素（+ `padding` 留白），缩放比在 `[minScale, maxScale]` 之间；
- 聚焦前后「保存」「发送给会话」发出的请求体逐字段相同；
- 聚焦状态下三态摆放的 `data-vibe-ui-layout` 值与聚焦前一致；
- `git status` 中不存在 `.vibe-studio/sketch/*.html` 的修改。

## 9. 需要你拍板

- [x] **实现路径**：A 镜头裁切（用户 2026-11-15 已选定）
- [ ] 触发方式：选中卡上的「聚焦」按钮够不够？要不要再加「双击页面元素 / 双击树行」作快捷方式
- [ ] 退出规则：选中聚焦范围外的元素时**自动退出**（推荐）还是保留聚焦 + 提示「选中元素不在聚焦范围内」
- [ ] 缩放默认：自适应铺满（上限 2×，推荐）并给「1:1」档，还是恒定 1:1
- [ ] 元素树：范围外的行淡化（推荐）/ 完全不动 / 折叠成一行
- [ ] 记忆：不记忆（切页、重新载入即退出，推荐）还是按页记住上次聚焦的元素
- [ ] 聚焦条位置：浮在预览舱顶部（推荐，复用档位控件的胶囊形制）还是放进顶栏
- [ ] `position: fixed` 层随裁剪进可见区：接受为已知取舍（推荐）还是二期再处理

## 10. 实施记录

（批准后填写：实际改动、验证结果、与提案的偏差、遗留项）
