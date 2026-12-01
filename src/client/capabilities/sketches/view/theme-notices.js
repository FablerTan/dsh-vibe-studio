/**
 * dsh-vibe-studio — client View：sketches 样式块 · 横幅 / 提示 / 交互 / 场景（R-63 · R-94 · R-99 · R-100）
 *
 * 横幅与问题、差异、瞬时提示浮层（v0.48.0 / R-63）、未保存黄点、交互预览 chip 与跨页记号、
 * 场景栏（变体 + 覆盖层）、设计说明只读浮层（R-99）。
 */
const SKETCHES_NOTICES_STYLES = `
/* ---------- 横幅 / 问题 / 差异 ---------- */
.vibe-ui-banners { display: flex; flex-direction: column; gap: 6px; }
/* 状态提示（R-69 / 提案 0065）：住在面板里（宽栏右列顶部 / 窄栏下半 / focus 抽屉），
   不占预览前的文档流——提示条数变化不改预览舱高度，按舱高算的整页缩放比例就不会重算。
   限高 + 内部滚动：提示再长也不把元素树 / 标注挤出可视区。 */
.vibe-ui-notices {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  gap: 6px;
  max-height: min(240px, 40%);
  overflow: hidden auto;
}
.vibe-ui-banner {
  padding: 8px 10px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 12px;
  line-height: 18px;
}
.vibe-ui-banner[data-tone='ok'] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 40%, transparent);
}
.vibe-ui-banner[data-tone='error'] {
  border-color: var(--dsw-alias-state-error-primary, #f25a5a);
}
.vibe-ui-banner[data-tone='warn'] {
  border-color: var(--dsw-alias-state-warn-primary, #d9a441);
}
.vibe-ui-banner-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
}

/* ---------- 瞬时提示浮层（v0.48.0 / R-63） ----------
   挂在预览舱里（定位上下文 = .vibe-ui-stage-preview），绝对定位、不占文档流：
   出现与消失都不推动预览 / 面板 / 悬浮球 / 按钮，也不会盖住顶栏按钮。
   视觉对齐宿主自己的 toast（同一套 --dsw-alias-toast-* 令牌：两种主题下都是深色胶囊），
   淡出延迟读 View 写进来的 --vibe-ui-toast-hold（数值只在 constants.js 的 UI_TOAST 一份），
   淡出时长必须与 UI_TOAST.fadeMs 一致，否则会在淡出中途被卸载。 */
.vibe-ui-toast-layer {
  position: absolute;
  inset: 0;
  z-index: 9;
  pointer-events: none;
}
.vibe-ui-toast {
  position: absolute;
  top: 8px;
  left: 50%;
  box-sizing: border-box;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  width: max-content;
  max-width: min(440px, calc(100% - 24px));
  padding: 10px 12px;
  border-radius: var(--dsw-radius-lg, 12px);
  background: var(--dsw-alias-toast-bg, #1f2a3d);
  color: var(--dsw-alias-toast-label, #f9fafb);
  font-size: 12px;
  line-height: 18px;
  box-shadow: var(--dsw-shadow-lv3, 0 8px 24px #00000059);
  transform: translateX(-50%);
  /* 提示不拦点击（照宿主 Toast 的口径）：只有 ✕ 与正文之外的区域点穿到预览。 */
  pointer-events: none;
  animation:
    vibe-ui-toast-in 160ms ease-out,
    vibe-ui-toast-fade 1000ms ease var(--vibe-ui-toast-hold, 4000ms) forwards;
}
.vibe-ui-toast[data-tone='error'] {
  box-shadow:
    inset 0 0 0 1px var(--dsw-alias-state-error-primary, #f25a5a),
    var(--dsw-shadow-lv3, 0 8px 24px #00000059);
}
.vibe-ui-toast-text { min-width: 0; }
.vibe-ui-toast-close {
  flex: none;
  padding: 0 2px;
  border: 0;
  background: none;
  color: var(--dsw-alias-toast-action, #a8c4ff);
  font: inherit;
  line-height: inherit;
  cursor: pointer;
  pointer-events: auto;
}
@media (hover: hover) {
  .vibe-ui-toast-close:hover { opacity: 0.8; }
}
@keyframes vibe-ui-toast-in {
  from { opacity: 0; transform: translate(-50%, -6px); }
  to { opacity: 1; transform: translate(-50%, 0); }
}
@keyframes vibe-ui-toast-fade {
  to { opacity: 0; visibility: hidden; }
}
/* 减少动效：去掉滑入，只保留延时淡出（结束时刻不变）。 */
@media (prefers-reduced-motion: reduce) {
  .vibe-ui-toast {
    animation: vibe-ui-toast-fade 1000ms ease var(--vibe-ui-toast-hold, 4000ms) forwards;
  }
}
/* 未保存提示从「流内一行字」搬到这里：按钮上的黄点（位置固定，写提示词时布局零位移）。 */
.vibe-ui-canvas [data-vibe-ui-save] {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.vibe-ui-save-dot {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--dsw-alias-state-warning-primary, #d9a441);
}
.vibe-ui-problems {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 16px;
}
.vibe-ui-problems[data-has-error='true'] { color: var(--dsw-alias-state-error-primary, #f25a5a); }
.vibe-ui-problem { white-space: normal; }
.vibe-ui-diff {
  max-height: 220px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  overflow: hidden auto;
  font-family: var(--dsh-font-family-code-default, ui-monospace, monospace);
  font-size: 11px;
  line-height: 16px;
}
.vibe-ui-diff-row { padding: 1px 8px; white-space: pre-wrap; word-break: break-all; }
.vibe-ui-diff-row[data-kind='add'] { background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 14%, transparent); }
.vibe-ui-diff-row[data-kind='del'] { background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 14%, transparent); }
.vibe-ui-diff-row[data-kind='same'] { color: var(--dsw-alias-label-caption, #81858c); }
.vibe-ui-code {
  margin: 6px 0 0;
  padding: 8px;
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-family: var(--dsh-font-family-code-default, ui-monospace, monospace);
  font-size: 11px;
  line-height: 16px;
  white-space: pre-wrap;
  word-break: break-all;
}
/* ---------- 交互预览（R-94 / 提案 0093） ----------
 * 交互态只剩两样东西：交互条 + 铺满的预览。跳转只认页面里的 data-vs-nav（悬停描边在 iframe 内，
 * 由 ui-preview.js 注入），这里只管画布自己的 chrome：入口 chip、交互条、树行 / 选中卡的跳转标记。
 * 令牌一律带 fallback（INV-4 / D22），不写死主题色。 */
/* 同一颗 chip 的两种状态（R-97）：进入是品牌色描边，退出是同一形制、同一位置（不改头高度）。 */
.vibe-ui-interactive-enter,
.vibe-ui-interactive-exit {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
  color: var(--dsw-alias-state-business-primary, #4c8dff);
}
/* v0.90.1 起交互态不额外挂画布内 chrome（浮层退役）：退出靠页态头 chip / Esc，
 * 退回归页态头已有的父级面包屑（R-92 的页面层级）。 */
/* 元素树行尾的跨页记号（只读提示）：贴着行右端，不与 id / class 抢位置。 */
.vibe-ui-row-nav {
  flex: 0 0 auto;
  margin-left: auto;
  color: var(--dsw-alias-state-business-primary, #4c8dff);
  font: 9.5px ui-monospace, monospace;
}
/* 选中卡的「跳转目标 · 打开该页」：与普通元信息同一行高，危险色只给目标缺失。 */
.vibe-ui-nav-target {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  color: var(--dsw-alias-state-business-primary, #4c8dff);
  font-size: 11px;
  line-height: 16px;
}
.vibe-ui-nav-target-label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-ui-nav-target[data-missing='true'] { color: var(--dsw-alias-state-error-primary, #f25a5a); }
.vibe-ui-nav-target .vibe-ui-nav-open {
  flex: 0 0 auto;
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
  color: var(--dsw-alias-state-business-primary, #4c8dff);
}
.vibe-ui-nav-target[data-missing='true'] .vibe-ui-nav-open {
  border-color: var(--dsw-alias-border-l1, #ffffff1f);
  color: var(--dsw-alias-label-caption, #81858c);
  cursor: not-allowed;
}
/* 选中卡的「覆盖层 · 打开」：与跳转目标同形，但用虚线边框区分「打开一层」而不是「换一页」（R-100）。 */
.vibe-ui-opens-target { color: var(--dsw-alias-state-business-primary, #4c8dff); }
.vibe-ui-opens-target .vibe-ui-overlay-open {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
  border-style: dashed;
  color: var(--dsw-alias-state-business-primary, #4c8dff);
}
.vibe-ui-opens-target[data-missing='true'] { color: var(--dsw-alias-state-error-primary, #f25a5a); }
.vibe-ui-opens-target[data-missing='true'] .vibe-ui-overlay-open {
  border-color: var(--dsw-alias-border-l1, #ffffff1f);
  color: var(--dsw-alias-label-caption, #81858c);
  cursor: not-allowed;
}

/* ---------- 场景栏（R-100 / 提案 0099）：变体 + 覆盖层；只改内容，不占预览几何 ---------- */
.vibe-ui-scene-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  min-width: 0;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 16px;
}
.vibe-ui-scene-label {
  margin-right: 2px;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-weight: 500;
}
.vibe-ui-scene-axis-label { color: var(--dsw-alias-label-caption, #81858c); }
.vibe-ui-scene-sep {
  width: 1px;
  height: 12px;
  margin: 0 4px;
  background: var(--dsw-alias-border-l1, #ffffff1f);
}
.vibe-ui-scene-value {
  max-width: 180px;
  height: 22px;
  padding: 0 8px;
  overflow: hidden;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font: inherit;
  font-size: 11px;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}
.vibe-ui-scene-value:hover:not(:disabled) {
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.vibe-ui-scene-value[data-active='true'] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 10%, transparent);
  color: var(--dsw-alias-state-business-primary, #4c8dff);
}
.vibe-ui-scene-value:disabled { opacity: 0.45; cursor: not-allowed; }
.vibe-ui-scene-bar[data-disabled='true'] { opacity: 0.75; }
.vibe-ui-scene-bar-compact { gap: 3px; font-size: 10.5px; }
.vibe-ui-scene-bar-compact .vibe-ui-scene-value { height: 20px; padding: 0 6px; line-height: 18px; }
.vibe-ui-scene-badge {
  border-style: dashed;
  color: var(--dsw-alias-state-business-primary, #4c8dff);
}

/* ---------- 设计说明（R-99 / 提案 0098）：只读浮层，不改变预览几何 ---------- */
.vibe-ui-notes-chip[data-open='true'] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
  color: var(--dsw-alias-state-business-primary, #4c8dff);
}
.vibe-ui-notes-chip[data-warn='true'] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warning-primary, #d9a441) 55%, transparent);
  color: var(--dsw-alias-state-warning-primary, #d9a441);
}
.vibe-ui-notes-panel {
  position: absolute;
  top: 56px;
  right: 12px;
  z-index: 40;
  width: min(360px, calc(100% - 24px));
  max-height: calc(100% - 72px);
  display: flex;
  flex-direction: column;
  background: var(--dsw-alias-bg-layer-1, #232324);
  border: 0.5px solid var(--dsw-alias-border-l3, #ffffff29);
  border-radius: var(--dsw-radius-md, 12px);
  box-shadow: 0 10px 30px #00000059;
  overflow: hidden;
}
.vibe-ui-notes-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l3, #ffffff29);
}
.vibe-ui-notes-head strong {
  flex: 0 0 auto;
  color: var(--dsw-alias-label-primary, #e6e8ea);
  font-size: 12.5px;
  font-weight: 600;
}
.vibe-ui-notes-readonly {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 10.5px;
}
.vibe-ui-notes-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  overflow: auto;
}
.vibe-ui-notes-summary { display: flex; flex-direction: column; gap: 2px; }
.vibe-ui-notes-label {
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 10.5px;
  letter-spacing: 0.04em;
}
.vibe-ui-notes-text {
  margin: 0;
  color: var(--dsw-alias-label-primary, #e6e8ea);
  font-size: 12px;
  line-height: 18px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.vibe-ui-notes-block h3 {
  margin: 0 0 4px;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 12px;
  font-weight: 600;
}
.vibe-ui-notes-empty {
  margin: 0;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 12px;
  line-height: 17px;
}
.vibe-ui-notes-banner {
  padding: 8px 10px;
  border-radius: 8px;
  font-size: 11.5px;
  line-height: 17px;
}
.vibe-ui-notes-banner[data-tone='warn'] {
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warning-primary, #d9a441) 45%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-warning-primary, #d9a441) 12%, transparent);
  color: var(--dsw-alias-state-warning-primary, #d9a441);
}
.vibe-ui-notes-banner[data-tone='error'] {
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 45%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 12%, transparent);
  color: var(--dsw-alias-state-error-primary, #f25a5a);
}
`
