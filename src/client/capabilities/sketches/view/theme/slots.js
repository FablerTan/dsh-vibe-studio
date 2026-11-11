/**
 * dsh-vibe-studio — client View：sketches 样式块 · SLOTS 段
 *
 * 本文件只是 `theme.js` 里那条样式串的一段（按视觉区域拆，**不改内容**）：
 * 拼接顺序见 `theme.js` 的 SKETCHES_STYLES，逐字节等于拆分前的单串。
 * 纪律同 theme.js：类名 `vibe-sk-*`、颜色全部走宿主令牌并带 fallback（INV-4 / D22 / D27）。
 */

const SKETCHES_STYLE_SLOTS = `
/* ================= 画面插槽（R-41 / 提案 0040）：内嵌另一屏 ================= */
.vibe-sk-slot {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 4px;
  padding: 6px;
  border: 1px dashed color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 48%, transparent);
  border-radius: var(--dsw-radius-sm, 8px);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 4%, transparent);
}
.vibe-sk-slot--tabs { border-style: solid; border-top-width: 3px; }
.vibe-sk-slot--card { background: var(--dsw-alias-bg-layer-2, #2c2c2e); }
.vibe-sk-slot--missing,
.vibe-sk-slot--dangling,
.vibe-sk-slot--unsupported,
.vibe-sk-slot--cycle,
.vibe-sk-slot--deep {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 55%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 6%, transparent);
}
.vibe-sk-slot-head {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: 9px;
  line-height: 14px;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
}
.vibe-sk-slot-kind { font-weight: 600; white-space: nowrap; }
.vibe-sk-slot-sub { color: var(--dsw-alias-label-caption, #81858c); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.vibe-sk-slot-body { display: flex; flex-direction: column; gap: 0; flex: 1 1 auto; min-width: 0; min-height: 0; }
.vibe-sk-slot-body > .vibe-sk-el { flex: 1 1 auto; min-height: 0; }
.vibe-sk-slot-note {
  padding: 8px 6px;
  border-radius: var(--dsw-radius-xs, 4px);
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 10px;
  line-height: 15px;
}
/* 内嵌子树只读：不吃 hover 外框、不显示角标、不响应指针（A1） */
.vibe-sk-el--nested,
.vibe-sk-el--nested:hover {
  outline: none;
  cursor: default;
  pointer-events: none;
}
.vibe-sk-el:hover { outline: 1px dashed color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 58%, transparent); outline-offset: 1px; }
.vibe-sk-el[data-selected="true"] { outline: 2px solid var(--dsw-alias-state-business-primary, #7aaaff); outline-offset: 1px; }
.vibe-sk-el[data-vibe-sk-el-issue="error"] { outline: 1px solid var(--dsw-alias-state-error-primary, #f25a5a); outline-offset: 2px; }
.vibe-sk-el[data-vibe-sk-el-issue="warning"] { outline: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 70%, transparent); outline-offset: 2px; }
.vibe-sk-el[data-vibe-sk-action] { cursor: pointer; }
.vibe-sk-kids { display: flex; gap: 8px; min-width: 0; }

/* role 的视觉：一律 0.5~1px 描边 + 令牌色 */
.vibe-sk-face-heading { font-size: 14px; font-weight: 600; line-height: 1.35; }
.vibe-sk-el--em-primary > .vibe-sk-face-heading { font-size: 18px; }
.vibe-sk-face-text { color: var(--dsw-alias-label-secondary, #cfd3d6); font-size: 11.5px; line-height: 1.55; }
.vibe-sk-face-caption { display: block; color: var(--dsw-alias-label-secondary, #cfd3d6); font-size: 10px; line-height: 16px; }
.vibe-sk-face-code {
  display: inline-block;
  padding: 1px 5px;
  border-radius: var(--dsw-radius-xs, 4px);
  background: var(--dsw-alias-bg-layer-3, #353638);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 11px;
}
.vibe-sk-face-link {
  color: var(--dsw-alias-state-business-primary, #7aaaff);
  font-size: 12px;
  text-decoration: underline;
  text-underline-offset: 2px;
}
.vibe-sk-face-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--dsw-alias-state-business-primary, #7aaaff);
  color: var(--dsw-alias-label-primary-foreground, #0f1115);
  font-size: 10px;
  font-weight: 600;
}
.vibe-sk-face-icon { font-size: 13px; }
.vibe-sk-face-avatar {
  display: inline-grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--dsw-alias-bg-layer-3, #353638);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 10px;
  font-weight: 600;
}
.vibe-sk-face-image {
  display: grid;
  place-items: center;
  min-height: 64px;
  border: 0.5px dashed var(--dsw-alias-border-l4, #fff3);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2, #2c2c2e);
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 10px;
}
.vibe-sk-face-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 4px 10px;
  border: 1px solid var(--dsw-alias-border-l4, #fff3);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2, #2c2c2e);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 12px;
  line-height: 1.4;
  white-space: nowrap;
}
.vibe-sk-el--em-primary > .vibe-sk-face-btn {
  border-color: var(--dsw-alias-state-business-primary, #7aaaff);
  background: var(--dsw-alias-state-business-primary, #7aaaff);
  color: var(--dsw-alias-label-primary-foreground, #0f1115);
  font-weight: 600;
}
.vibe-sk-el--em-muted > .vibe-sk-face-btn { color: var(--dsw-alias-label-tertiary, #adb2b8); }
[data-vibe-sk-variant="dropdown"] > .vibe-sk-face-btn::after { content: "▾"; font-size: 9px; opacity: 0.65; margin-left: 2px; }
.vibe-sk-face-btn--icon { width: 26px; height: 26px; padding: 0; }
.vibe-sk-face-hr { height: 1px; margin: 3px 0; background: var(--dsw-alias-border-l1, #ffffff0f); }
.vibe-sk-face-alert {
  padding: 8px 10px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 42%, transparent);
  border-radius: var(--dsw-radius-sm, 8px);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 10%, transparent);
  color: var(--dsw-alias-state-warn-secondary, #f7ad31);
  font-size: 11px;
  line-height: 1.55;
}
.vibe-sk-face-empty {
  padding: 16px 12px;
  border: 0.5px dashed var(--dsw-alias-border-l4, #fff3);
  border-radius: var(--dsw-radius-sm, 8px);
  text-align: center;
}
.vibe-sk-face-empty strong { display: block; margin-bottom: 4px; color: var(--dsw-alias-label-primary, #f9fafb); font-size: 11px; }
.vibe-sk-face-empty span { color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; }
[data-vibe-sk-role="sidebar"] { background: var(--dsw-alias-bg-layer-2, #2c2c2e); border-radius: var(--dsw-radius-sm, 8px); padding: 8px; }
[data-vibe-sk-role="header"] { padding-bottom: 6px; border-bottom: 1px solid var(--dsw-alias-border-l1, #ffffff0f); }
[data-vibe-sk-role="footer"] { padding-top: 6px; border-top: 1px solid var(--dsw-alias-border-l1, #ffffff0f); }
[data-vibe-sk-role="menu"] {
  min-width: 160px;
  padding: 4px;
  border: 1px solid var(--dsw-alias-border-l4, #fff3);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-1, #232324);
}
.vibe-sk-state-note {
  padding: 4px 6px;
  border: 0.5px dashed color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 40%, transparent);
  border-radius: var(--dsw-radius-xs, 4px);
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font-size: 10px;
  line-height: 16px;
}
.vibe-sk-face-menu-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 3px 6px;
  border-radius: var(--dsw-radius-xs, 4px);
  font-size: 11px;
  line-height: 18px;
}
.vibe-sk-el--selected > .vibe-sk-face-menu-item {
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 14%, transparent);
  color: var(--dsw-alias-state-business-primary, #7aaaff);
  font-weight: 600;
}
.vibe-sk-face-list { display: flex; flex-direction: column; gap: 2px; }
.vibe-sk-face-list-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 6px;
  border-radius: var(--dsw-radius-xs, 4px);
  font-size: 11px;
  line-height: 18px;
}
.vibe-sk-face-list-row[data-current="true"] {
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 13%, transparent);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-weight: 600;
}
.vibe-sk-face-list-meta { color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; }
.vibe-sk-face-table { width: 100%; border-collapse: collapse; font-size: 11px; }
.vibe-sk-face-table th {
  padding: 3px 6px;
  border-bottom: 1px solid var(--dsw-alias-border-l4, #fff3);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 10px;
  font-weight: 500;
  text-align: left;
  white-space: nowrap;
}
.vibe-sk-face-table td {
  padding: 4px 6px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
}
.vibe-sk-face-cell-badge {
  padding: 0 5px;
  border-radius: var(--dsw-radius-xs, 4px);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 16%, transparent);
  color: var(--dsw-alias-state-business-primary, #7aaaff);
  font-size: 10px;
}
.vibe-sk-face-kv { display: flex; flex-direction: column; gap: 3px; }
.vibe-sk-face-kv-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 3px;
  border-bottom: 0.5px dashed var(--dsw-alias-border-l1, #ffffff0f);
  font-size: 11px;
}
.vibe-sk-face-kv-key { color: var(--dsw-alias-label-secondary, #cfd3d6); }
.vibe-sk-face-tree {
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 11px;
  line-height: 1.7;
}
.vibe-sk-face-chart {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  height: 68px;
  padding: 8px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2, #2c2c2e);
}
.vibe-sk-face-chart i {
  display: block;
  flex: 1;
  border-radius: 3px 3px 0 0;
  background: var(--dsw-alias-state-business-primary, #7aaaff);
  opacity: 0.32;
}
.vibe-sk-face-stat { display: flex; flex-direction: column; gap: 1px; }
.vibe-sk-face-stat strong { font-size: 17px; font-weight: 600; line-height: 1.2; }
.vibe-sk-face-stat span { color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; }
.vibe-sk-face-progress {
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-3, #353638);
}
.vibe-sk-face-progress i { display: block; width: 62%; height: 100%; background: var(--dsw-alias-state-business-primary, #7aaaff); }
.vibe-sk-face-skeleton { display: flex; flex-direction: column; gap: 5px; }
.vibe-sk-face-skeleton i {
  display: block;
  height: 8px;
  border-radius: 4px;
  background: var(--dsw-alias-bg-layer-3, #353638);
}
.vibe-sk-face-skeleton i + i { width: 72%; }
.vibe-sk-face-slider {
  position: relative;
  height: 4px;
  margin: 8px 6px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-3, #353638);
}
.vibe-sk-face-slider i {
  position: absolute;
  top: -5px;
  left: 40%;
  display: block;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--dsw-alias-state-business-primary, #7aaaff);
}
.vibe-sk-face-input {
  display: flex;
  align-items: center;
  min-width: 150px;
  min-height: 26px;
  padding: 3px 7px;
  border: 1px solid var(--dsw-alias-border-l4, #fff3);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2, #2c2c2e);
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font-size: 11px;
}
.vibe-sk-face-input--area { min-height: 46px; align-items: flex-start; }
.vibe-sk-face-input--search::before { content: "⌕"; margin-right: 6px; color: var(--dsw-alias-label-caption, #81858c); }
.vibe-sk-face-input--select::after { content: "▾"; margin-left: auto; color: var(--dsw-alias-label-caption, #81858c); font-size: 9px; }
.vibe-sk-face-check,
.vibe-sk-face-radio,
.vibe-sk-face-switch { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; }
.vibe-sk-face-check i {
  position: relative;
  display: inline-block;
  width: 12px;
  height: 12px;
  border: 1px solid var(--dsw-alias-state-business-primary, #7aaaff);
  border-radius: 3px;
  background: var(--dsw-alias-state-business-primary, #7aaaff);
}
.vibe-sk-face-check i::after {
  content: "✓";
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: var(--dsw-alias-label-primary-foreground, #0f1115);
  font-size: 9px;
}
.vibe-sk-face-radio i {
  display: inline-block;
  width: 12px;
  height: 12px;
  border: 1px solid var(--dsw-alias-border-l4, #fff3);
  border-radius: 50%;
}
.vibe-sk-face-switch i {
  position: relative;
  display: inline-block;
  width: 26px;
  height: 15px;
  border-radius: 999px;
  background: var(--dsw-alias-state-business-primary, #7aaaff);
}
.vibe-sk-face-switch i::after {
  content: "";
  position: absolute;
  top: 2px;
  right: 2px;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: var(--dsw-alias-label-primary-foreground, #0f1115);
}
.vibe-sk-face-tab {
  display: inline-block;
  padding: 2px 8px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-xs, 4px);
  font-size: 10px;
}
.vibe-sk-face-tab[data-active="true"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 40%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 14%, transparent);
  color: var(--dsw-alias-state-business-primary, #7aaaff);
}
.vibe-sk-face-toast {
  padding: 6px 10px;
  border: 0.5px solid var(--dsw-alias-border-l4, #fff3);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-3, #353638);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 11px;
}
.vibe-sk-state-card {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border: 1px dashed color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 48%, transparent);
  border-radius: var(--dsw-radius-sm, 8px);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 8%, transparent);
}
.vibe-sk-state-tag { color: var(--dsw-alias-state-warn-secondary, #f7ad31); font-size: 9px; font-weight: 600; }
.vibe-sk-state-label { font-size: 11px; }
.vibe-sk-state-hint { color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; }

/* 尺寸手柄 / 拖拽指示 / ghost */
.vibe-sk-handle {
  position: absolute;
  top: 0;
  right: -4px;
  bottom: 0;
  z-index: 5;
  width: 8px;
  cursor: ew-resize;
}
.vibe-sk-handle::after {
  content: "";
  position: absolute;
  top: 50%;
  left: 2px;
  width: 3px;
  height: 16px;
  transform: translateY(-50%);
  border-radius: 2px;
  background: var(--dsw-alias-state-business-primary, #7aaaff);
}
.vibe-sk-drop {
  position: absolute;
  z-index: 50;
  border-radius: 2px;
  background: var(--dsw-alias-state-business-primary, #7aaaff);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 30%, transparent);
  pointer-events: none;
}
.vibe-sk-ghost {
  position: fixed;
  z-index: 400;
  max-width: 240px;
  overflow: hidden;
  padding: 3px 8px;
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-state-business-primary, #7aaaff);
  color: var(--dsw-alias-label-primary-foreground, #0f1115);
  font-size: 11px;
  line-height: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
  box-shadow: 0 8px 20px color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 40%, transparent);
  pointer-events: none;
}
.vibe-sk-drag-hint {
  position: fixed;
  z-index: 400;
  padding: 2px 7px;
  border: 0.5px solid var(--dsw-alias-border-l4, #fff3);
  border-radius: var(--dsw-radius-xs, 4px);
  background: var(--dsw-alias-bg-layer-2, #2c2c2e);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 10px;
  line-height: 15px;
  white-space: nowrap;
  pointer-events: none;
}
`
