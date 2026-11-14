---
status: done           # draft | approved | done | rejected
created: 2026-11-14
approved: 2026-11-14   # 用户批准后填写（日期）
scope: src/client/capabilities/sketches, scripts/probe-client.mjs
requires: R-63        # 对应 docs/roadmap.md 的需求编号
issue: 画布的瞬时提示是流内横幅：一出现就把预览 / 球 / 抽屉 / 按钮整体推下去，操作时目标一直在动；改成不占文档流的浮层 toast
---

# 0059 画布的瞬时提示改为浮层 toast（不占文档流）

> 关联需求：[R-63](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)

## 1. 背景与问题

**现象**（用户实机截图，v0.47.0）：点「重新载入」后，顶栏下方插进一条横幅
「已重新载入磁盘版本。　知道了」；横幅出现的那一刻，下面的预览框、A 态右侧列、B 态悬浮球、
底部抽屉、以及顶栏「保存」按钮**整体上下跳一次**，横幅消失（点「知道了」）时再跳一次。
用户在操作过程中「各个按钮位置一直在变化」，按不准。

**根因（结构，不是单条文案）**：`.vibe-ui-canvas` 是 `flex-direction: column` 的流式布局，两处
「随操作增删」的提示都是**流内元素**：

| 流内元素 | 出现时机 | 代价 |
|---|---|---|
| `.vibe-ui-banners`（`UiCanvasBanners`） | 每条瞬时消息（重新载入 / 已保存 / 页面没有变化 / 插入占位 / 保存失败 / 检查更新失败…） | stage 高度 −38px 左右，A/B/C 三态全部重排 |
| `.vibe-ui-canvas-dirty`（「有未保存的标注」行） | 写第一个提示词的瞬间 | 顶栏高度 +18px，画布整体下移 |

v0.47.0 起摆放还按页面固有比例做整页缩放（B 态 `fitWidth` / C 态「整页」），高度一变缩放比也变，
观感比 v0.46.0 更跳。

**文案来源**：`viewmodel/use-ui-panel.js` 的 `message`（8 处 ok、2 处 error），
渲染在 `view/ui-canvas.js` 的 `UiCanvasBanners`（文案 + 「知道了」），样式在 `view/theme.js`
（`.vibe-ui-banner` / `[data-tone]`）。此外 `.vibe-ui-canvas-dirty` 由 `UiCanvasHead` 直接渲染。

**同层还有一批「状态类横幅」**（待应用版本 / 差异 / 旁注错误 / 页面结构问题 / 悬空 /
页面问题）：它们描述的是页面**当前状态**而不是「刚发生了一件事」，需要一直可读、且带操作按钮
（看差异 / 重新载入），不属于本轮问题。

## 2. 目标与非目标

- 目标：
  1. 瞬时消息（成功 / 失败）**不占文档流**：改为画布内的浮层 toast（挂在预览舱里、预览区顶部居中），
     淡入 → 停留 → 淡出，消失后不再接收点击；出现与消失**不推动任何元素**，也不盖住顶栏按钮。
  2. 视觉与宿主 DSH 自己的 toast 一致：深色胶囊、`--dsw-alias-toast-bg / toast-label / toast-action` /
     `--dsw-shadow-lv3` / `--dsw-radius-lg` 令牌、`top: 8px` 居中、160ms 淡入、1000ms 淡出。
  3. 「未保存」提示行同样移出文档流：改成「保存」按钮上的状态点 + `title`（按钮本来就显示
     `保存（N）` 且 dirty 时才可点），写提示词时布局零位移。
  4. 每条提示可主动关掉（✕）；重复消息重启计时（同一条再来一次要重新显示，不能默默用旧计时）。
- 非目标（明确不做，防止范围膨胀）：
  - 不动「状态类横幅」的形态与位置（见 §1 末段）；它们的可读性优先于零位移。
  - 不动顶栏其余按钮、A/B/C 摆放判据、预览量测与缩放换算。
  - 不引第三方 toast 库，**也不引** `@deepseek-ai/dsh-client-ui-primitives` 的 `Toast`
    （INV-4 零外部运行时依赖；视觉用同一套设计令牌对齐即可）。
  - 不做「消息历史 / 通知中心」。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 不碰模板 / 校验；停留时长、色调只在本能力 `constants.js` 一份 |
| INV-2 双半身单向契约 | 否 | host 零改动；纯 client 视图层 + 一个 ViewModel 字段 |
| INV-3 永不 crash boot | 否 | 计时器 / DOM 缺失时降级（探针无 DOM 也要能跑） |
| INV-4 零外部运行时依赖 | 是（守护） | 不新增依赖；不 import 宿主 React 组件包，样式只用 `--dsw-*` 令牌 |
| INV-5 副作用只在用户点击后 | 否 | toast 只在既有动作（重新载入 / 保存 / 检查更新）之后显示，不新增任何请求 |
| INV-6 长任务不阻塞 | 否 | 无新增作业 |
| INV-7 面板与工具共用 operation 层 | 否 | 无新 operation |
| INV-8 文档与代码同变更 | 是 | README 版本历史 + banner、`docs/changelog.md`、`docs/roadmap.md`、
`docs/roadmap-archive.md`、`changes/README.md` 索引、模块台账 `updatedIn` 同变更更新 |
| INV-9 先提案后代码 | 是 | 本提案即为其产物 |
| 红线 R-A ~ R-J | 无 | 不碰数据面 / 权限 / 会话生命周期 |

## 4. 实现路径调研（≥ 2 条，先问用户选哪条）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| A（推荐） | **画布内浮层 toast**。挂进 `.vibe-ui-stage-preview`（预览舱，本轮给它 `position: relative`）：新增一层 `.vibe-ui-toast-layer`（`position:absolute; inset:0; pointer-events:none; z-index:9`），气泡 `.vibe-ui-toast` 绝对定位、预览区顶部居中；`message` 加 `seq`（重复消息重启计时）；组件内 `useEffect` 计时（ok 4s / error 8s + 1s 淡出）后 `onDismiss`。气泡面 `pointer-events:none`、只有 ✕ 按钮 `auto`（照宿主 Toast 口轻点穿）。改动：`constants.js`（`UI_TOAST` + 2 条文案）、`use-ui-panel.js`（`message.seq` + 统一 `notify`）、`ui-canvas.js`（新 `UiCanvasToast`，删 banner 的 message 分支，dirty 行 → 保存按钮状态点）、`theme.js`（+~45 行，删 `.vibe-ui-banner` 的 message 专用样式外的 0 行）、`app-probe.js`、`probe-client.mjs` | 5 个文件，全部在 `sketches` 能力内 | 浮层 4 秒内盖住预览顶部一条（约 40px 高、宽到 640px 上限）——宿主 toast 同样如此，且气泡面不拦点击。**不新增座位、不跨组件下沉状态**，与「画布是右栏里的一块」这个边界一致 | 推荐 |
| B | **宿主 `shell.overlay` 座位**。注册 `{ name:'shell.overlay', id:'dsh-vibe-studio.toast' }`（list 槽、root scope、默认点穿），画布把消息推进模块级 store（`uiToastStore` + `useSyncExternalStore` 风格订阅），overlay 条目渲染同一个气泡、`position: fixed; top: 40px` 居中 | 6 个文件（多出 `seats.js` 注册 + 新增 `ui-toast-store` 源文件，须登记 `build-client.mjs` 与模块台账） | 真·应用级浮层：切 tab / 关 tab 也在，位置与 DSH 自带 toast 完全一致。代价：多一处座位注册（缺 `slots` 要降级）、跨组件消息 bus、条目常驻与 tab 生命周期的归属问题（tab 关掉后 store 仍可能收消息）、探针要补注册契约；且提示浮在会话区上方、离画布很远，容易被当成 DSH 自己的通知 | 不推荐（形态对，但重心落在「应用级」而不是「画布级」） |
| C | **只改这一条**：仅把「已重新载入磁盘版本」这类 ok 消息改成 toast，错误（保存失败 / 检查更新失败）与「未保存」行保持流内 | 2 个文件 | 最小改动、最快 | 不推荐：用户抱怨的是「操作时位置一直在变」，错误横幅同样会跳；留一半问题在原地，下一轮还得再来 |

> 三条路径的视觉都可以完全一致（同一套 `--dsw-alias-toast-*` 令牌），差别只在**归属层级**。

## 5. 改动清单（以路径 A 为准）

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/sketches/constants.js` | `UI_TOAST = { holdMs: 4000, holdErrorMs: 8000, fadeMs: 1000 }`；`UI_TEXT.toastClose = '关闭提示'`、`UI_TEXT.dirtyHint`（放到保存按钮 title） |
| `src/client/capabilities/sketches/viewmodel/use-ui-panel.js` | `message` 增加 `seq`（自增，重复消息也重启计时）；`setMessage` 调用点收拢到内部 `notify(tone, text)`；返回值不变（`message` / `clearMessage` 形状兼容） |
| `src/client/capabilities/sketches/view/ui-canvas.js` | 新增 `UiCanvasToast`（气泡 + ✕ + 计时 + 淡出）；`UiCanvasBanners` 删掉 `message` 分支（保留状态类横幅）；`UiCanvasHead` 去掉流内 `.vibe-ui-canvas-dirty` 行，改为保存按钮 `data-vibe-ui-dirty` 状态点 |
| `src/client/capabilities/sketches/view/theme.js` | 新增 `.vibe-ui-toast-layer` / `.vibe-ui-toast` / `.vibe-ui-toast-text` / `.vibe-ui-toast-close` / `data-tone` / 两个 `@keyframes`；删 `.vibe-ui-canvas-dirty` |
| `src/client/app-probe.js` | 导出 `UiCanvasToast` / `UI_TOAST` |
| `scripts/probe-client.mjs` | §27.14：`message.seq` 单调递增；toast 节点存在且 `role='status'`；✕ 调 `clearMessage`；计时用注入的 `holdMs` 跑真实 `setTimeout` 后回调 `onDismiss`（不睡 4s）；`vibe-ui-toast-*` 类名有样式规则（沿用 §27.11 的全类名覆盖断言）；dirty 行不再出现在流内（改保存按钮属性） |

## 6. 行为变化

- 用户可见：重新载入 / 已保存 / 插入占位 / 页面没有变化 / 检查更新失败等提示**从顶栏下方横幅变成预览区顶部居中的浮层**，
  ok 4 秒后自动淡出、error 8 秒后淡出且可点 ✕ 立即关闭；提示出现与消失**不再推动**预览 / 面板 / 悬浮球 / 按钮。
- 「有未保存的标注」那行字消失，改为「保存」按钮上的一枚黄点 + `title`（`dirty` 时按钮本来才可点）。
- 状态类横幅（待应用版本 / 差异 / 旁注错误 / 页面结构问题 / 悬空 / 页面问题）**行为不变**。
- 工具可见：无（host 零改动，不新增路由）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 浮层盖住预览顶部（B 态竖状页面最上面的标题区） | 4 秒内看不到 / 点不到预览顶部那一条 | 气泡面本身点穿、只有 ✕ 接收点击；必要时把 `top` 调到 `8px` 以上或改到画布底部（一处 CSS） |
| `color-mix` / `--dsw-alias-toast-*` 令牌在浅色主题取值偏差 | 气泡对比度不足 | 令牌都带 fallback（深色胶囊），且宿主 toast 用的是同一套令牌，偏差面一致 |
| 计时器在组件卸载后回调 | 探针里「卸载后 setState」警告 | effect 清理里 `clearTimeout`；`onDismiss` 走 `latestRef` |
| 探针无 DOM / 无 `setTimeout` | 探针红 | 组件内 `typeof setTimeout === 'function'` 守卫，拿不到就不自动消失（可手关） |
| 整体回滚 | — | revert 单个 commit（改动全在 `sketches` 能力 + 探针，互不牵连） |

## 8. 验证

- 自动化：`pnpm check` 全绿（client 探针新增 §27.14 断言；`--check` 产物一致；`check-docs` 配对 / 版本一致）。
- 手动（需用户重启 profile 的 GUI，R-J）：
  1. 右栏 UI/UX 打开 `rightbar-ui.html` → 点「重新载入」→ 提示在画布顶部居中浮现、预览与按钮**不动**，4 秒后自动消失；
  2. 再点一次「重新载入」→ 同一条文案再次显示（计时重启）；
  3. 写一条提示词 → 布局零位移，「保存」按钮出现黄点；保存成功 → toast 提示；
  4. 拖宽 / 拖窄右栏（A ↔ B 态）→ toast 仍浮在顶部居中，不参与排版；
  5. 断点制造一次保存失败（只读文件 / 改旁注 digest）→ error toast 8 秒后消失、可点 ✕；
  6. 状态类横幅（有 pending 时）仍是流内横幅、位置与今日一致。
- 验收标准：提示出现 / 消失的整个过程中，A/B/C 三态的画布主体高度与按钮位置
  `getBoundingClientRect` 不变（肉眼 + 可临时在控制台量一次）。

## 9. 需要你拍板

- [x] 选哪条实现路径：**A（画布内浮层）**，2026-11-14 用户选路
- [x] 错误类提示是否也进 toast：**是**（8 秒 + 可关）
- [x] 停留时长：**ok 4s / error 8s**（+1s 淡出）

## 10. 实施记录

v0.48.0（2026-11-14）按路径 A 落地，`pnpm check` 全绿（client 探针 214 项）。

### 10.1 实际改动

| 文件 | 改动 |
|---|---|
| `sketches/constants.js` | `UI_TOAST = { holdMs: 4000, holdErrorMs: 8000, fadeMs: 1000 }`；`UI_TEXT.toastClose` / `UI_TEXT.dirtyHint` |
| `sketches/viewmodel/use-ui-panel.js` | `messageSeqRef` + `notify(tone, text)`（9 个调用点收口，`message` 带 `seq`）；5 个回调的 deps 补 `notify` |
| `sketches/view/ui-canvas.js` | 新增 `uiToastHoldOf` / `UiCanvasToast`；`UiCanvasBanners` 去掉 `message` 分支（`hasAny` 不再含消息）；`UiCanvasHead` 的下线 `.vibe-ui-canvas-dirty` 行，改「保存」按钮 `data-vibe-ui-dirty` + `.vibe-ui-save-dot` + `title` |
| `sketches/view/theme.js` | 新增浮层与黄点样式（含两个 `@keyframes`、`prefers-reduced-motion` 分支）；删 `.vibe-ui-canvas-dirty` |
| `app-probe.js` | 导出 `UiCanvasToast` / `uiToastHoldOf` / `UI_TOAST` / `UiCanvasBanners` |
| `scripts/probe-client.mjs` | 新增 §27.14（8 组断言） |

### 10.2 与提案的偏差

1. **「点穿」的实现层级**：提案写「气泡面 `pointer-events: none`、只有 ✕ 接收点击」——实际连定位层也点穿
   （`.vibe-ui-toast-layer` + `.vibe-ui-toast` 都是 `none`，只 `.vibe-ui-toast-close` 是 `auto`），与宿主 Toast 的口径完全一致。
2. **挂载点从「画布根」改到「预览舱」**：先按提案挂在画布根，988px 静态稿里一渲染就发现它**盖住顶栏按钮**
   （画布顶部一行就是顶栏，提示正好压在上面 4 秒）。改为挂进 `.vibe-ui-stage-preview`（给它加 `position: relative`）：
   浮层只盖住页面内容顶部，顶栏按钮全程可点，且 `overflow: hidden` 的预览舱顺带裁掉溢出。
   顺带把这条写进探针（`.vibe-ui-stage-preview` 必须是定位上下文）。
3. **宽度上限**：用 `min(440px, calc(100% - 24px))` 而不是宿主的 640px——浮层在右栏画布内，640px 会被画布裁掉。
4. **探针的计时断言拆成两步**：假 hook 运行器**重渲染时不跑 cleanup**（只在 `unmount()` 跑），所以
   用可控 `setTimeout` 桩断言「seq 变一次 → 新计时器 + 延时 = 停留 + 淡出」，cleanup 单独由 `unmount()` 断言，
   不假装模拟 React 的清理时序。
5. **顺手修两处腐化文档**：`docs/changes/README.md` 的「当前版本」停在 v0.46.0（本轮改为 0.48.0）；
   `docs/changelog.md` 缺 v0.41.0 / v0.42.0 两条（README 掉出十条窗口的那条必须有全本，已补）。

### 10.3 遗留 / 待实机

- 真机未验收：浮层盖住预览顶部约 40px（4 秒 / 8 秒内），竖状 B 态一屏看全时最明显；
  若观感不好，只需调 `.vibe-ui-toast { top }`（一处 CSS）或改到画布底部。
- 停留时长目前写死在 `UI_TOAST`；用户若想「不同消息不同停留」，在 `notify` 传第三参即可扩展（未做）。
