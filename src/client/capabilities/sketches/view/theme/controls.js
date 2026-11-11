/**
 * dsh-vibe-studio — client View：sketches 样式块 · CONTROLS 段
 *
 * 本文件只是 `theme.js` 里那条样式串的一段（按视觉区域拆，**不改内容**）：
 * 拼接顺序见 `theme.js` 的 SKETCHES_STYLES，逐字节等于拆分前的单串。
 * 纪律同 theme.js：类名 `vibe-sk-*`、颜色全部走宿主令牌并带 fallback（INV-4 / D22 / D27）。
 */

const SKETCHES_STYLE_CONTROLS = `
/* ================= 预览弹层 ================= */
.vibe-sk-overlay {
  position: absolute;
  inset: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
  pointer-events: none;
}
.vibe-sk-overlay--panel { justify-content: flex-end; align-items: stretch; padding: 0; }
.vibe-sk-overlay--popover { display: block; padding: 0; }
.vibe-sk-backdrop {
  position: absolute;
  inset: 0;
  background: var(--dsw-alias-bg-mask, #0f111580);
  pointer-events: auto;
  cursor: pointer;
}
.vibe-sk-overlay--popover .vibe-sk-backdrop { background: var(--dsw-alias-bg-mask-weak, #0f111533); }
.vibe-sk-overlay > .vibe-sk-screen { pointer-events: auto; }
.vibe-sk-overlay--panel > .vibe-sk-screen { height: 100%; margin: 0; border-radius: 0; width: 340px; }
.vibe-sk-popover-box {
  position: absolute;
  z-index: 12;
  pointer-events: auto;
}
.vibe-sk-anchor-ghost {
  position: absolute;
  left: 24px;
  top: 24px;
  padding: 6px 10px;
  border: 1px dashed var(--dsw-alias-border-l4, #fff3);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-1, #232324);
  color: var(--dsw-alias-label-caption, #81858c);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 10px;
}

/* ================= 问题面板 ================= */
.vibe-sk-issues {
  display: flex;
  flex-direction: column;
  gap: 1px;
  flex: 0 0 auto;
  max-height: 118px;
  overflow: auto;
  padding: 6px 10px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, #232324);
  font-size: 11px;
  line-height: 16px;
}
.vibe-sk-issue-stats { color: var(--dsw-alias-label-caption, #81858c); font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace); font-size: 10px; }
.vibe-sk-issue {
  display: block;
  width: 100%;
  padding: 1px 0;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font: inherit;
  font-size: 11px;
  line-height: 16px;
  text-align: left;
  cursor: default;
}
.vibe-sk-issue[data-clickable="true"] { cursor: pointer; text-decoration: underline; text-underline-offset: 2px; }
.vibe-sk-issue--error { color: var(--dsw-alias-state-error-primary, #f25a5a); }
.vibe-sk-issue--warning { color: var(--dsw-alias-state-warn-secondary, #f7ad31); }
.vibe-sk-issue-ok { color: var(--dsw-alias-state-success-secondary, #4ed17e); }

/* ================= 检查器 ================= */
.vibe-sk-inspector { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.vibe-sk-item-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding-bottom: 4px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
}
.vibe-sk-role-tag {
  padding: 0 5px;
  border-radius: var(--dsw-radius-xs, 4px);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 14%, transparent);
  color: var(--dsw-alias-state-business-primary, #7aaaff);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 10px;
  line-height: 16px;
}
.vibe-sk-item-id {
  color: var(--dsw-alias-label-caption, #81858c);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 10px;
}
.vibe-sk-field { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.vibe-sk-field-label { color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; line-height: 15px; }
.vibe-sk-input,
.vibe-sk-select,
.vibe-sk-textarea {
  box-sizing: border-box;
  width: 100%;
  min-height: 26px;
  padding: 3px 7px;
  border: 0.5px solid var(--dsw-alias-border-l4, #fff3);
  border-radius: var(--dsw-radius-sm, 8px);
  outline: none;
  background: var(--dsw-alias-bg-layer-2, #2c2c2e);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
}
.vibe-sk-textarea { min-height: 52px; resize: vertical; font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace); font-size: 11px; }
.vibe-sk-input:focus,
.vibe-sk-select:focus,
.vibe-sk-textarea:focus { border-color: var(--dsw-alias-label-caption, #81858c); }
.vibe-sk-select { appearance: none; padding-right: 22px; cursor: pointer; }
.vibe-sk-check { display: inline-flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-secondary, #cfd3d6); font-size: 11px; line-height: 18px; cursor: pointer; }
.vibe-sk-check input { width: 14px; height: 14px; margin: 0; accent-color: var(--dsw-alias-state-business-primary, #7aaaff); cursor: pointer; }
.vibe-sk-field-error { color: var(--dsw-alias-state-error-primary, #f25a5a); font-size: 10px; line-height: 15px; }
.vibe-sk-field-hint { color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; line-height: 15px; }
.vibe-sk-row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.vibe-sk-sub {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-top: 4px;
  padding-top: 6px;
  border-top: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 10px;
  letter-spacing: 0.04em;
  line-height: 15px;
  text-transform: uppercase;
}
.vibe-sk-act-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 5px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-sm, 8px);
}
.vibe-sk-act-top { display: flex; gap: 4px; }
.vibe-sk-act-top > .vibe-sk-select { flex: 1 1 0; min-width: 0; }
.vibe-sk-state-row { display: grid; grid-template-columns: 14px 44px 1fr; gap: 5px; align-items: center; }
.vibe-sk-state-row > .vibe-sk-input { min-height: 22px; padding: 1px 6px; font-size: 11px; }
.vibe-sk-state-key { color: var(--dsw-alias-label-caption, #81858c); font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace); font-size: 9px; }
.vibe-sk-actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
.vibe-sk-btn {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 26px;
  padding: 2px 9px;
  border: 0.5px solid var(--dsw-alias-border-l4, #fff3);
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: inherit;
  font-size: 11px;
  line-height: 17px;
  white-space: nowrap;
  cursor: pointer;
}
@media (hover: hover) {
  .vibe-sk-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); }
}
.vibe-sk-btn:disabled { opacity: 0.42; cursor: not-allowed; }
.vibe-sk-btn--danger {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 40%, transparent);
  color: var(--dsw-alias-state-error-primary, #f25a5a);
}
.vibe-sk-btn--primary {
  border-color: transparent;
  background: var(--dsw-alias-button-primary-fill, #f9fafb);
  color: var(--dsw-alias-label-primary-foreground, #0f1115);
  font-weight: 500;
}
@media (hover: hover) {
  .vibe-sk-btn--primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover, #ebeef2); }
}
.vibe-sk-btn--icon { min-width: 30px; padding: 2px 8px; font-size: 14px; letter-spacing: 1px; }
.vibe-sk-btn--icon[data-active="true"] { border-color: var(--dsw-alias-border-l3, #ffffff29); background: var(--dsw-alias-bg-layer-1, #232324); }
.vibe-sk-inspector-hint {
  padding: 8px 10px;
  border: 0.5px dashed var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-sm, 8px);
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 17px;
}

/* 宿主里窄面板的回退：三栏挤不下时先收右栏 */
@media (max-width: 1080px) {
  .vibe-sk-main { grid-template-columns: 210px minmax(0, 1fr) 272px; }
}
@media (max-width: 860px) {
  .vibe-sk-main { grid-template-columns: minmax(0, 1fr); grid-auto-rows: min-content; }
  .vibe-sk-col { overflow: visible; max-height: none; }
  .vibe-sk-canvas { min-height: 320px; }
}
`
