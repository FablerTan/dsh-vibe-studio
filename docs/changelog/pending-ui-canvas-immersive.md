---
summary: UI/UX 全屏沉浸工作区 + 双运行时：页面铺满画布、元素树与标注变工具、演示态真跑页面脚本
---

# UI/UX 全屏沉浸工作区（R-98 / 提案 0097）

①问题：宿主右栏切全屏只是把整块画布放大，四态摆放（`s` / `t` / `s2` / `p`）里页面依然只拿到约 100% / 56% / 46% / 100% 的高度，元素树与标注面板常驻挤压画面；单一运行时把 `<script>` 判成错误，交互态只能表达「点击 = 跳转」，做不到「除功能模块外交互与正式前端一致」。

②新增沉浸工作区（第三种视图，`data-vibe-ui-view='immersive'`）：页面 iframe 视口 = 舱尺寸（`uiFrameOf` 新增 `mode: 'fill'`），真 reflow、不内接比例、不整体缩放；元素树 / 组件库 / 标注 / 尺寸 / 聚焦从常驻面板改成**左侧工具条 + 右侧滑出面板**（一次一个工具，收起即不渲染），底部一条状态条（页面 · 视口 · 待处理 · 保存 · 演示 · 全屏 · 退出）。入口在页态头「⤢ 沉浸」；「全屏」走宿主右栏自己的 `commandTarget` + `toggleFullscreen`（形状探测，缺方法时只做 tab 内铺满并提示）。沉浸只活在内存：切页保持、回主页 / 换项目退出。

③双运行时（互斥是安全边界）：`uiPreviewHtmlOf(html, runtime)` 按运行时给两套 CSP、`uiPreviewSandboxOf` 给两套 sandbox——标注 = `allow-same-origin`（不给脚本、剥离 `<script>`、`script-src 'none'`），演示 = `allow-scripts`（不透明源、`script-src 'unsafe-inline'`，`connect-src` / `form-action` / `frame-src` / `media-src` 全关，无 `unsafe-eval`）。演示态父页面读不到 `contentDocument`，因此**不建元素树、不注入检查器样式、不挂选中 / 占位**，工具条不画，出口在底部状态条（「演示中 / 不联网 · 功能模块为占位 / 工具不可用 / 退出演示」）。`Esc` 分层由纯函数 `uiEscapeLayerOf` 一处收口：演示 → 工具面板 → 沉浸 → 交互 → 排版菜单 → 浮动标注框 → 聚焦。

④格式与技能口径：`<script>` 从错误降为提示（`HAS_SCRIPT` = warning，只在演示态执行），仍禁联网 / 写盘 / storage；新增可选属性 `data-vs-demo="placeholder"` 标功能占位。`project-ui` 技能升到 1.6.0（`SKILL.md` + `references/format.md`），新建页面指令与「发送给会话」模板同步改成「交互只做本地交互」。

⑤断言：client 探针新增 27.19（运行时归一 / 两套 CSP 与 sandbox / `HAS_SCRIPT` 级别 / 沉浸视口 = 舱 / `Esc` 分层 / 工具条集合 / 面板开关 / 状态条两态）与画布装配段（入口进沉浸、工具开面板、演示态只剩状态条、退出演示与退出沉浸）。R-98 登记、变更索引行、`D87`、README 版本历史与 `lib/client.js` 由合并点 `integrate` 生成。

**需要重启该 profile 的 GUI**（client 产物 `lib/client.js` 变了）。
