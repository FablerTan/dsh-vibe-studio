/**
 * dsh-vibe-studio — client View：sketches 样式块 · 比例与尺寸（R-95 / R-96 / R-101）
 *
 * 页态头的比例 / 尺寸读数、尺寸 chip、手动排版 chip 与五项菜单、「没声明比例」页面的隐藏量测帧、
 * 尺寸浮层（贴页态头下方，不占文档流）、P 态浮动标注框与悬停提示。
 */
const SKETCHES_SIZE_STYLES = `
/* ---------- 页态头的比例 / 尺寸读数（R-95 / R-101） ---------- */
.vibe-ui-ratio-chip,
.vibe-ui-viewport {
  flex: 0 0 auto;
  padding: 0 6px;
  border-radius: 999px;
  font-size: 10px;
  line-height: 16px;
  white-space: nowrap;
}
.vibe-ui-ratio-chip {
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
  color: var(--dsw-alias-state-business-primary, #4c8dff);
  font-family: ui-monospace, monospace;
}
.vibe-ui-viewport {
  color: var(--dsw-alias-label-caption, #81858c);
  font-variant-numeric: tabular-nums;
}
/* 尺寸 chip：一颗按钮同时是读数与入口；自定义 = 提醒色圆点 + 虚边。 */
.vibe-ui-size-chip {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 24px;
  padding: 0 8px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 55%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 8%, transparent);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font: 10px/16px ui-monospace, monospace;
  white-space: nowrap;
  cursor: pointer;
}
.vibe-ui-size-chip[data-vibe-ui-size-chip='auto'] {
  border-color: var(--dsw-alias-border-l1, #ffffff1f);
  background: transparent;
  color: var(--dsw-alias-label-caption, #81858c);
}
.vibe-ui-size-chip:hover { background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 16%, transparent); }
.vibe-ui-size-chip[data-vibe-ui-size-open='true'] {
  border-color: var(--dsw-alias-state-business-primary, #4c8dff);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 20%, transparent);
}
.vibe-ui-size-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--dsw-alias-state-warn-primary, #d9a441); }
.vibe-ui-size-label { color: var(--dsw-alias-label-primary, #f9fafb); }
.vibe-ui-size-caret { color: var(--dsw-alias-label-caption, #81858c); font-size: 9px; }

/* ---------- 手动排版 chip 与菜单（R-96 / 提案 0095）：只对自适应页出现 ----------
 * 提醒色（warn）=「这是你手动定的，不是页面声明的」；菜单浮在顶栏下面，不占文档流
 * （开合不推动预览，与 toast 同一条口径）。 */
.vibe-ui-layout-chip {
  flex: 0 0 auto;
  padding: 0 6px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 55%, transparent);
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-state-warn-primary, #d9a441);
  font: 10px/16px ui-monospace, monospace;
  white-space: nowrap;
  cursor: pointer;
}
.vibe-ui-layout-chip:hover { background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 12%, transparent); }
.vibe-ui-layout-chip[data-open='true'] { background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 12%, transparent); }
.vibe-ui-layout-menu {
  position: absolute;
  z-index: 10;
  top: calc(100% + 4px);
  left: 8px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: min(300px, calc(100% - 16px));
  padding: 5px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 55%, transparent);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  box-shadow: 0 8px 24px #00000066;
}
.vibe-ui-layout-option {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 6px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font: inherit;
  font-size: 11px;
  text-align: left;
  cursor: pointer;
}
.vibe-ui-layout-option:hover,
.vibe-ui-layout-option[data-active='true'] { background: var(--dsw-alias-bg-layer-3, #333436); color: var(--dsw-alias-label-primary, #f9fafb); }
.vibe-ui-layout-option-check {
  flex: 0 0 auto;
  width: 10px;
  color: var(--dsw-alias-state-business-primary, #4c8dff);
  font-size: 10px;
}
.vibe-ui-layout-option-name { flex: 0 0 auto; min-width: 64px; }
.vibe-ui-layout-option-hint {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-ui-layout-option-tag {
  flex: 0 0 auto;
  padding: 0 5px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-success-primary, #58cf8a) 55%, transparent);
  border-radius: 999px;
  color: var(--dsw-alias-state-success-primary, #58cf8a);
  font-size: 9px;
  line-height: 14px;
}

/* ---------- 尺寸浮层（R-101 / 提案 0100）：贴页态头下方，不占文档流 ---------- */
.vibe-ui-size-pop {
  position: absolute;
  z-index: 20;
  top: calc(100% + 4px);
  right: 8px;
  width: min(336px, calc(100% - 16px));
  max-height: calc(100vh - 96px);
  overflow: auto;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  box-shadow: 0 14px 36px #00000080;
}
.vibe-ui-size-pop-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 10px 12px 8px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
}
.vibe-ui-size-title { color: var(--dsw-alias-label-primary, #f9fafb); font-size: 13px; line-height: 18px; font-weight: 600; }
.vibe-ui-size-source {
  padding: 0 6px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
  border-radius: 999px;
  color: var(--dsw-alias-state-business-primary, #4c8dff);
  font: 10px/16px ui-monospace, monospace;
}
.vibe-ui-size-custom {
  padding: 0 6px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 55%, transparent);
  border-radius: 999px;
  color: var(--dsw-alias-state-warn-primary, #d9a441);
  font-size: 10px;
  line-height: 16px;
}
.vibe-ui-size-close {
  display: grid;
  width: 32px;
  height: 32px;
  margin-left: auto;
  padding: 0;
  place-items: center;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 13px;
  cursor: pointer;
}
.vibe-ui-size-close:hover { background: var(--dsw-alias-bg-layer-3, #333436); color: var(--dsw-alias-label-primary, #f9fafb); }
.vibe-ui-size-body { padding: 10px 12px 0; }
.vibe-ui-size-row { display: flex; align-items: flex-start; gap: 8px; }
.vibe-ui-size-field { display: flex; flex: 1 1 0; flex-direction: column; gap: 4px; min-width: 0; }
.vibe-ui-size-label { color: var(--dsw-alias-label-secondary, #cfd3d6); font-size: 11px; line-height: 16px; }
.vibe-ui-size-input-wrap {
  display: flex;
  align-items: center;
  height: 34px;
  padding: 0 8px;
  border: 1px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-1, #232324);
}
.vibe-ui-size-input-wrap:focus-within {
  border-color: var(--dsw-alias-state-business-primary, #4c8dff);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 20%, transparent);
}
.vibe-ui-size-input-wrap input {
  width: 100%;
  min-width: 0;
  padding: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: 12px/20px ui-monospace, monospace;
  font-variant-numeric: tabular-nums;
}
.vibe-ui-size-unit { flex: 0 0 auto; margin-left: 4px; color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; }
.vibe-ui-size-times { padding-top: 22px; color: var(--dsw-alias-label-caption, #81858c); font-size: 11px; }
.vibe-ui-size-derived-box {
  display: flex;
  align-items: center;
  height: 34px;
  padding: 0 8px;
  overflow: hidden;
  border: 0.5px dashed var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: 8px;
  background: color-mix(in srgb, #ffffff 3%, transparent);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font: 12px/20px ui-monospace, monospace;
  font-variant-numeric: tabular-nums;
}
.vibe-ui-size-derived-value { color: var(--dsw-alias-label-secondary, #cfd3d6); }
.vibe-ui-size-auto { margin-left: auto; color: var(--dsw-alias-label-caption, #81858c); font: 9px/16px system-ui, sans-serif; }
.vibe-ui-size-hint { margin: 8px 0 0; color: var(--dsw-alias-label-caption, #81858c); font-size: 10.5px; line-height: 15px; }
.vibe-ui-size-error { margin: 8px 0 0; color: var(--dsw-alias-state-error-primary, #f25a5a); font-size: 10.5px; line-height: 15px; }
.vibe-ui-size-foot { padding: 0 12px 12px; }
.vibe-ui-size-note { margin: 8px 0 0; color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; line-height: 15px; }
.vibe-ui-size-acts { display: flex; align-items: center; gap: 6px; margin-top: 10px; }
.vibe-ui-size-reset {
  margin-right: auto;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 10.5px;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
}
.vibe-ui-size-reset:hover { color: var(--dsw-alias-label-secondary, #cfd3d6); }
.vibe-ui-size-cancel {
  height: 32px;
  padding: 0 12px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 12px;
  cursor: pointer;
}
.vibe-ui-size-cancel:hover { background: var(--dsw-alias-bg-layer-3, #333436); color: var(--dsw-alias-label-primary, #f9fafb); }
.vibe-ui-size-apply {
  height: 32px;
  padding: 0 16px;
  border: 0;
  border-radius: 8px;
  background: var(--dsw-alias-state-business-primary, #4c8dff);
  color: #0b0c0e;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.vibe-ui-size-apply:hover { filter: brightness(1.08); }
.vibe-ui-size-apply:disabled, .vibe-ui-size-cancel:disabled, .vibe-ui-size-reset:disabled { opacity: .5; cursor: not-allowed; }

/* ---------- P 态浮动标注框 / 悬停提示（R-95） ---------- */
.vibe-ui-quick {
  position: absolute;
  z-index: 8;
  width: min(280px, calc(100% - 16px));
  max-height: calc(100% - 16px);
  padding: 8px;
  overflow: hidden auto;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, #232324);
  box-shadow: 0 8px 24px #00000066;
}
.vibe-ui-quick-close {
  position: absolute;
  top: 4px;
  right: 4px;
  z-index: 1;
  width: 20px;
  height: 18px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}
.vibe-ui-hover-tip {
  position: absolute;
  z-index: 7;
  max-width: 240px;
  padding: 6px 8px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 10.5px;
  line-height: 15px;
  pointer-events: none;
  box-shadow: 0 6px 18px #00000066;
}
.vibe-ui-hover-tip strong {
  display: block;
  margin-bottom: 2px;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-weight: 500;
}
.vibe-ui-hover-tip p { margin: 0 0 2px; }
.vibe-ui-hover-tip p:last-child { margin-bottom: 0; }


`
