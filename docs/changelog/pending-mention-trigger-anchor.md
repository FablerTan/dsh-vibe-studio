---
summary: `/` 检索对齐 DSH 官方触发边界（行首 / 空白 / 标点后），任务正文下拉改贴 `/` 弹出，预选行高亮可见（R-82 / 提案 0079）
---

# `/` 检索：触发边界、贴符号弹出、预选高亮

①触发判据（`kernel/mention.js`）换成 DSH 官方 composer 的 word-boundary：`/` 只在**行首 / 空白后 /
非词字符（标点、括号、引号）后**开菜单，左侧是字母 / 数字 / 下划线（`\p{L}` 含中文）时不弹——
`用/project-ui` 那种紧贴中文的写法退役，先打一个空格即可；另留两个 URL 特例（`//` 的第二个斜杠、
紧跟非空白 `:` 之后的 `/`）。`@` 页面检索口径不变（页面引用仍可紧贴中文）。
②任务正文下拉改**贴 `/` 那一行弹出**：镜像 div 量测光标点 + 「可视裁剪盒」（视口 ∩ 抽屉等裁切祖先）
从 sketches 视图上移到 `kernel/mention-caret.js`，落位算式 `kernel/mention-anchor.js` 扩展 `inset` / `container`
并新增 `uiMentionLayerOf`；两处输入只传「包含块选择器」。朝上为主、放不下才翻到下方，按可视区域限高；
量测不到（探针 / 极端环境）时退回原「输入框下方整宽」兜底，行为与 v0.68.0 相同。
③预选行可见：`.vibe-ui-mention-option[data-active='true']` 改成品牌色底（`color-mix` + `--dsw-alias-*` 令牌）
+ 左侧指示条，`↑↓` 移动时菜单把高亮行滚进可视区（无 DOM 时静默跳过）。
④文档与台账：提案 [0079](changes/0079-mention-trigger-anchor.md)、`docs/sketches.md` 手势表、台账单元
`mention` / `tasks-body-mention` / `tasks-board-theme`（`owns` 增 `mention-caret.js`）同步；探针补触发口径正向 / 反向、
落位内缩、任务正文兜底与高亮样式断言。
