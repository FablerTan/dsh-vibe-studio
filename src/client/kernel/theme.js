/**
 * dsh-vibe-studio — client kernel：样式注入器 + 基础样式块
 *
 * 目标：面板和宿主 DSH GUI 看起来是同一套 UI——字号 / 行高 / 圆角 / 间距 / 深浅色都跟随
 * 宿主的 `--dsw-*` / `--dsh-*` 设计令牌（hero 截图里的「插件」页即这套规格）。
 *
 * 为什么是「注入一张样式表」而不是内联样式：
 * - 宿主按钮 / 卡片 / 输入框的 hover、active、focus-visible、disabled 都是伪类状态，
 *   内联 style 表达不了；插件私有样式表可以，且不引第三方 CSS / 图标包（INV-4 零依赖）。
 * - 每个 `var()` 都带中性 fallback，拿不到宿主令牌时仍可读（深色主题的取值作兜底）。
 *
 * 能力纵切（v0.16.0）：本文件只放**跨能力的基础块**（页面骨架 / 按钮 / 徽标 / 提示条 / 表单 /
 * 行内代码 / 滚动条 / 外壳与能力导航）。各能力用 registerStyleBlock(id, css) 追加自己的片段，
 * 注入器把它们重组进同一个 <style data-dsh-vibe-studio-style> 标签（保持单标签，HMR 安全）。
 *
 * 约束：类名统一 `vibe-` 前缀；不写死颜色值 / 不写内联主题色；document 缺失时静默跳过（Node 探针）。
 */

/** 样式表注入标记（同一次会话只插一次；HMR 重复执行也安全）。 */
const STYLE_ATTR = 'data-dsh-vibe-studio-style'

/** 各能力注册的样式片段（按注册顺序拼接；同 id 覆盖）。 */
const STYLE_BLOCKS = new Map()

/** 基础样式块：能力无关的通用分节（类名 / 取值逐字沿用 v0.15.0 的 theme.js）。 */
const BASE_STYLES = `
/* ---------- 页面骨架（对齐 DSH 插件页：标题 20/28、副标题 13/20、内容最大 960） ---------- */
.vibe-shell {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}
/* macOS 桌面端（DSH 桌面 preload 在 html 上设 data-platform='darwin'，窗口用 hiddenInset
   标题栏）：主面板顶部要让出窗口 chrome 的顶带——DSH 在根元素发布
   --dsh-frame-top-clearance（48px，全屏也不收回），左栏收起时这条带左边还有红绿灯与
   「重新打开 / 新建会话」原生按钮。入口型主面板（插件管理器等）都按它做顶部内边距；
   本插件三个入口（工作台 / 任务 / UI/UX）同样整体下移，标题行不再压到原生按钮下面。
   变量只在桌面端存在：Web / Windows 不生效（Windows 由框架的 caption 行让位），探针里也没有。 */
html[data-platform='darwin'] .vibe-shell {
  box-sizing: border-box;
  padding-top: var(--dsh-frame-top-clearance, 0px);
}
.vibe-root {
  box-sizing: border-box;
  flex: 1 1 auto;
  min-height: 0;
  padding: 0 clamp(20px, 4vw, 48px) 56px;
  overflow: hidden auto;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 13px;
  line-height: 20px;
  -webkit-font-smoothing: antialiased;
}
.vibe-page {
  box-sizing: border-box;
  width: 100%;
  max-width: 960px;
  margin: 0 auto;
}
.vibe-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding-top: 28px;
}
.vibe-heading { flex: 1 1 260px; min-width: 0; }
.vibe-title {
  margin: 0;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 20px;
  font-weight: 500;
  line-height: 28px;
}
.vibe-subtitle {
  margin: 4px 0 0;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 13px;
  line-height: 20px;
}
.vibe-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
/* 字号四档 11 / 13 / 15 / 20 是设计基线（project-ui/design.md §6，稿子
   .vibe-studio/sketch/vibe-studio-workbench.html 已按此对齐）：caption 11 / body 13 /
   title 15 / display 20。下面的 meta / section-title / field-hint 从 12 / 14 / 12 归到基线。 */
.vibe-meta {
  margin-top: 12px;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 16px;
  word-break: break-all;
}
.vibe-body { margin-top: 20px; }
.vibe-section { margin-top: 24px; }
.vibe-section-title {
  margin: 0 0 8px;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 15px;
  font-weight: 500;
  line-height: 22px;
}
.vibe-footer { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 20px; }

/* ---------- 能力导航（壳内「项目 / 任务」分段控件，v0.16.0） ---------- */
.vibe-capnav {
  box-sizing: border-box;
  display: inline-flex;
  flex: 0 0 auto;
  align-self: flex-start;
  align-items: center;
  gap: 2px;
  margin: 12px clamp(20px, 4vw, 48px) 0;
  padding: 2px;
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, #232324);
}
.vibe-capnav-btn {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  height: 28px;
  padding: 0 12px;
  border: 0;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
  cursor: pointer;
  transition: color var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1));
}
@media (hover: hover) {
  .vibe-capnav-btn:hover[data-active="false"] { color: var(--dsw-alias-label-primary, #f9fafb); }
}
.vibe-capnav-btn[data-active="true"] {
  background: var(--dsw-alias-bg-layer-3, #353638);
  box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-l3, #ffffff29);
  color: var(--dsw-alias-label-primary, #f9fafb);
  cursor: default;
}

/* ---------- 按钮（对齐 DSH 的 _button_ 基类：高 32、圆角 12、字号 13；主按钮白底反色） ---------- */
.vibe-btn {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 32px;
  padding: 0 12px;
  border: 0;
  border-radius: var(--dsw-radius-md, 12px);
  background: transparent;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: inherit;
  font-size: 13px;
  line-height: 20px;
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
  transition: background var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1));
}
.vibe-btn svg { display: block; flex: 0 0 auto; }
.vibe-btn--primary {
  background: var(--dsw-alias-button-primary-fill, #f9fafb);
  color: var(--dsw-alias-label-primary-foreground, #0f1115);
  font-weight: 500;
}
@media (hover: hover) {
  .vibe-btn--primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover, #ebeef2); }
  .vibe-btn--secondary:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); }
}
.vibe-btn--secondary {
  background: transparent;
  box-shadow: inset 0 0 0 var(--dsh-hairline-width, 0.5px) var(--dsw-alias-border-l3, #ffffff29);
}
.vibe-btn--secondary:active:not(:disabled) { background: var(--dsw-alias-interactive-bg-active, #ffffff24); }
.vibe-btn:disabled { opacity: 0.4; cursor: not-allowed; }

.vibe-btn:focus-visible,
.vibe-capnav-btn:focus-visible,
.vibe-input:focus-visible,
.vibe-select:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #7aaaff));
  outline-offset: 2px;
}

/* ---------- 状态徽标（对齐 DSH 状态标签：高 18、字号 10、胶囊） ---------- */
.vibe-badge {
  box-sizing: border-box;
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  height: 18px;
  padding: 0 7px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
}
.vibe-badge[data-tone="ok"] {
  background: var(--dsw-alias-state-success-tertiary, #233c2c);
  color: var(--dsw-alias-state-success-secondary, #4ed17e);
}
.vibe-badge[data-tone="warn"] {
  background: var(--dsw-alias-state-warn-tertiary, #27241f);
  color: var(--dsw-alias-state-warn-secondary, #f7ad31);
}
.vibe-badge[data-tone="muted"] {
  background: var(--dsw-alias-bg-layer-3, #353638);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
}

/* ---------- 提示条 / 空态 / 错误态（状态色用 color-mix 叠在页面上） ---------- */
.vibe-notice {
  margin-top: 12px;
  padding: 10px 12px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 32%, transparent);
  border-radius: var(--dsw-radius-md, 12px);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 10%, transparent);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 13px;
  line-height: 20px;
}
.vibe-notice--ok {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary, #22c55e) 32%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #22c55e) 10%, transparent);
}
.vibe-notice--warn {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 32%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 10%, transparent);
}
.vibe-notice > div + div { margin-top: 4px; }
.vibe-empty {
  margin-top: 16px;
  padding: 40px 24px;
  border: 0.5px dashed var(--dsw-alias-border-l3, #ffffff29);
  border-radius: var(--dsw-radius-xl, 20px);
  text-align: center;
}
.vibe-empty-title {
  margin: 0;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 15px;
  font-weight: 500;
  line-height: 22px;
}
.vibe-empty-body {
  max-width: 560px;
  margin: 8px auto 0;
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font-size: 13px;
  line-height: 20px;
}
.vibe-empty-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 16px; }
.vibe-loading {
  padding: 28px 4px;
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font-size: 13px;
  line-height: 20px;
}
.vibe-error {
  margin-top: 14px;
  padding: 16px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 35%, transparent);
  border-radius: var(--dsw-radius-lg, 16px);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 8%, transparent);
}
.vibe-error-title {
  margin: 0;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
}
.vibe-error-body {
  margin: 6px 0 0;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 13px;
  line-height: 20px;
}
.vibe-error-hint {
  margin: 6px 0 0;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 12px;
  line-height: 18px;
}
.vibe-stale {
  margin-top: 12px;
  color: var(--dsw-alias-state-error-primary, #f25a5a);
  font-size: 12px;
  line-height: 18px;
}

/* ---------- 表单（对齐 DSH 输入框：高 32、圆角 12、layer-1 底 + 0.5px 描边） ---------- */
.vibe-form { display: flex; flex-direction: column; gap: 14px; max-width: 640px; margin-top: 20px; }
.vibe-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.vibe-field-label {
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
}
.vibe-field-hint {
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 16px;
}
.vibe-input,
.vibe-select {
  box-sizing: border-box;
  width: 100%;
  height: 32px;
  padding: 0 10px;
  border: 0.5px solid var(--dsw-alias-border-l4, #fff3);
  border-radius: var(--dsw-radius-md, 12px);
  outline: none;
  background: var(--dsw-alias-bg-layer-1, #232324);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: inherit;
  font-size: 13px;
  line-height: 20px;
  transition: border-color var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1));
}
.vibe-input::placeholder { color: var(--dsw-alias-label-caption, #81858c); }
.vibe-input:focus,
.vibe-select:focus { border-color: var(--dsw-alias-label-caption, #81858c); }
.vibe-input:disabled,
.vibe-select:disabled { opacity: 0.5; cursor: not-allowed; }
.vibe-select {
  appearance: none;
  padding-right: 30px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12' fill='none'%3E%3Cpath d='M3 4.5L6 7.5L9 4.5' stroke='%2381858C' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-position: right 10px center;
  background-repeat: no-repeat;
  cursor: pointer;
}
.vibe-check-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0 -6px;
  padding: 4px 6px;
  border-radius: var(--dsw-radius-sm, 8px);
  cursor: pointer;
}
@media (hover: hover) {
  .vibe-check-row:hover { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); }
}
.vibe-check {
  flex: 0 0 auto;
  width: 16px;
  height: 16px;
  margin: 2px 0 0;
  accent-color: var(--dsw-alias-brand-primary, #f9fafb);
  cursor: pointer;
}
.vibe-check-label { color: var(--dsw-alias-label-primary, #f9fafb); font-size: 13px; font-weight: 500; line-height: 20px; }
.vibe-text {
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 12px;
  line-height: 18px;
}
.vibe-issues {
  margin: 0;
  padding: 0 0 0 18px;
  color: var(--dsw-alias-state-error-primary, #f25a5a);
  font-size: 12px;
  line-height: 18px;
}

/* ---------- 行内代码 / 等宽文本 ---------- */
.vibe-mono {
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 12px;
  line-height: 18px;
}
.vibe-code {
  padding: 1px 5px;
  border-radius: var(--dsw-radius-xs, 4px);
  background: var(--dsw-alias-bg-layer-3, #353638);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 0.94em;
}

/* ---------- 滚动条（跟随 DSH 细滚动条；能力块可自行追加自己的滚动容器） ---------- */
.vibe-root { scrollbar-width: thin; scrollbar-color: var(--dsw-alias-scrollbar-bg-l2, #545557) transparent; }
.vibe-root::-webkit-scrollbar { width: 5px; height: 5px; }
.vibe-root::-webkit-scrollbar-thumb { border-radius: 999px; background: var(--dsw-alias-scrollbar-bg-l2, #545557); }
.vibe-root::-webkit-scrollbar-thumb:hover { background: var(--dsw-alias-scrollbar-hover-l2, #65676b); }
.vibe-root::-webkit-scrollbar-track { background: transparent; }

/* ---------- 检索下拉菜单（R-79：kernel 共享；sketches 画布浮层与 tasks 正文都用它） ----------
   菜单本体不负责定位：画布浮层的 .vibe-ui-mention-layer 在 sketches 样式块里，
   任务正文的 .vibe-task-mention 在 tasks 样式块里；这里只管菜单自己的卡面 / 列表 / 行。 */
.vibe-ui-mention {
  display: flex;
  flex-direction: column;
  min-height: 0;
  /* 高度上限由外部浮层 / 下拉壳的内联 max-height 决定，列表在里面自己滚 */
  max-height: inherit;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  box-shadow: var(--dsw-shadow-lv3, 0 8px 24px #00000059);
  overflow: hidden;
}
.vibe-ui-mention-head {
  display: flex;
  align-items: baseline;
  gap: 6px;
  padding: 6px 8px 4px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
}
.vibe-ui-mention-title {
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 11px;
  font-weight: 500;
}
.vibe-ui-mention-count {
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
}
.vibe-ui-mention-keys {
  margin-left: auto;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 15px;
}
.vibe-ui-mention-list {
  flex: 1 1 auto;
  min-height: 0;
  margin: 0;
  padding: 4px;
  overflow: hidden auto;
  list-style: none;
}
.vibe-ui-mention-option {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
  width: 100%;
  box-sizing: border-box;
  padding: 5px 6px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: inherit;
  font-size: 12px;
  line-height: 16px;
  text-align: left;
  cursor: pointer;
}
.vibe-ui-mention-option[data-active='true'] {
  /* 预选必须一眼可辨（v0.69.0 / R-82）：只换 bg-layer-3 在深色主题里几乎看不出来，
     现在给品牌色 16% 底 + 左侧 2px 指示条，两处输入的菜单共用这一条口径。 */
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 16%, transparent);
  box-shadow: inset 2px 0 0 var(--dsw-alias-state-business-primary, #7aaaff);
}
.vibe-ui-mention-label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-ui-mention-id {
  flex: 0 0 auto;
  color: var(--dsw-alias-state-business-primary, #4c8dff);
  font-family: var(--dsh-font-family-code-default, ui-monospace, monospace);
  font-size: 11px;
}
.vibe-ui-mention-hint {
  flex: 0 0 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 15px;
}
.vibe-ui-mention-empty {
  margin: 0;
  padding: 8px;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 16px;
}
.vibe-ui-mention-foot {
  margin: 0;
  padding: 4px 8px 6px;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 15px;
}
`

/** 当前注入的 <style> 节点（document 变化时按 data 属性重新查找，不缓存跨文档节点）。 */
let styleElement = null

/** 组装完整样式文本：主题令牌块 + 基础块 + 各能力块（注册顺序）。 */
function styleTextOf() {
  const parts = [themeCssText(), BASE_STYLES]
  for (const css of STYLE_BLOCKS.values()) {
    if (typeof css === 'string' && css.trim() !== '') parts.push(css)
  }
  return parts.join('\n')
}

/** 重建唯一 <style> 的内容；没有 document 时返回 false（Node 探针）。 */
function refreshStyleElement() {
  const tag = ensureStyleElement()
  if (tag === null) return false
  try {
    // body 上的 data-vibe-theme 是主题生效开关；启动早于 body 时就地补一次。
    applyTheme(activeThemeId())
    tag.textContent = styleTextOf()
    return true
  } catch {
    /* 写 textContent 失败也静默（不 crash boot） */
    return false
  }
}

/** 找到（或创建）插件唯一的样式标签；拿不到 document 时返回 null。 */
function ensureStyleElement() {
  try {
    if (typeof document === 'undefined' || document === null) return null
    if (typeof document.querySelector !== 'function' || typeof document.createElement !== 'function') return null
    if (styleElement !== null && styleElement !== undefined) {
      // 节点仍挂在文档上（isConnected 不可用的旧宿主按存在的意思处理）
      if (styleElement.isConnected !== false) return styleElement
      styleElement = null
    }
    let tag = document.querySelector('style[' + STYLE_ATTR + ']')
    if (tag === null || tag === undefined) {
      tag = document.createElement('style')
      tag.setAttribute(STYLE_ATTR, '')
      const parent = document.head !== null && document.head !== undefined ? document.head : document.body
      if (parent === null || parent === undefined || typeof parent.appendChild !== 'function') return null
      parent.appendChild(tag)
    }
    styleElement = tag
    return tag
  } catch {
    /* 样式注入失败不影响功能：组件仍有语义与默认排版 */
    return null
  }
}

/**
 * 注册一段能力样式（幂等：同 id 覆盖为最新片段，重组整个标签的 textContent）。
 * @param {string} id 能力 id / 片段 id
 * @param {string} css 该能力的样式文本
 * @returns {boolean} 是否真的写进了样式标签（Node 探针 / 无 document 宿主返回 false）
 */
function registerStyleBlock(id, css) {
  const blockId = asString(id).trim()
  if (blockId === '' || typeof css !== 'string') return false
  STYLE_BLOCKS.set(blockId, css)
  return refreshStyleElement()
}

/** 按钮类名（主按钮 / 次要按钮；hover / focus / disabled 由样式表负责）。 */
function buttonClass(variant) {
  return variant === 'primary' ? 'vibe-btn vibe-btn--primary' : 'vibe-btn vibe-btn--secondary'
}

// 注册表在加载顺序上先于本文件；这里把「注册新主题后重建样式」的钩子挂上。
setThemeStyleSink(refreshStyleElement)
