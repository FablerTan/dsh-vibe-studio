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
  border-radius: var(--vibe-radius-pill);
  font-size: 10px;
  line-height: 16px;
  white-space: nowrap;
}
.vibe-ui-ratio-chip {
  border: 0.5px solid color-mix(in srgb, var(--vibe-accent) 55%, transparent);
  color: var(--vibe-accent);
  font-family: var(--vibe-font-mono);
}
.vibe-ui-viewport {
  color: var(--vibe-text-caption);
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
  border: 0.5px solid color-mix(in srgb, var(--vibe-warn) 55%, transparent);
  border-radius: var(--vibe-radius-pill);
  background: color-mix(in srgb, var(--vibe-warn) 8%, transparent);
  color: var(--vibe-text-secondary);
  font-family: var(--vibe-font-mono);
  font-size: 10px;
  line-height: 16px;
  white-space: nowrap;
  cursor: pointer;
}
.vibe-ui-size-chip[data-vibe-ui-size-chip='auto'] {
  border-color: var(--vibe-border-subtle);
  background: transparent;
  color: var(--vibe-text-caption);
}
.vibe-ui-size-chip:hover { background: color-mix(in srgb, var(--vibe-warn) 16%, transparent); }
.vibe-ui-size-chip[data-vibe-ui-size-open='true'] {
  border-color: var(--vibe-accent);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--vibe-accent) 20%, transparent);
}
.vibe-ui-size-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--vibe-warn); }
.vibe-ui-size-label { color: var(--vibe-text-primary); }
.vibe-ui-size-caret { color: var(--vibe-text-caption); font-size: 9px; }

/* ---------- 手动排版 chip 与菜单（R-96 / 提案 0095）：只对自适应页出现 ----------
 * 提醒色（warn）=「这是你手动定的，不是页面声明的」；菜单浮在顶栏下面，不占文档流
 * （开合不推动预览，与 toast 同一条口径）。 */
.vibe-ui-layout-chip {
  flex: 0 0 auto;
  padding: 0 6px;
  border: 0.5px solid color-mix(in srgb, var(--vibe-warn) 55%, transparent);
  border-radius: var(--vibe-radius-pill);
  background: transparent;
  color: var(--vibe-warn);
  font-family: var(--vibe-font-mono);
  font-size: 10px;
  line-height: 16px;
  white-space: nowrap;
  cursor: pointer;
}
.vibe-ui-layout-chip:hover { background: color-mix(in srgb, var(--vibe-warn) 12%, transparent); }
.vibe-ui-layout-chip[data-open='true'] { background: color-mix(in srgb, var(--vibe-warn) 12%, transparent); }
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
  border: 0.5px solid color-mix(in srgb, var(--vibe-warn) 55%, transparent);
  border-radius: var(--vibe-radius-sm);
  background: var(--vibe-surface-2);
  box-shadow: var(--vibe-shadow-float);
}
.vibe-ui-layout-option {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 6px;
  border: 0;
  border-radius: var(--vibe-radius-compact);
  background: transparent;
  color: var(--vibe-text-secondary);
  font: inherit;
  font-size: 11px;
  text-align: left;
  cursor: pointer;
}
.vibe-ui-layout-option:hover,
.vibe-ui-layout-option[data-active='true'] { background: var(--vibe-surface-3); color: var(--vibe-text-primary); }
.vibe-ui-layout-option-check {
  flex: 0 0 auto;
  width: 10px;
  color: var(--vibe-accent);
  font-size: 10px;
}
.vibe-ui-layout-option-name { flex: 0 0 auto; min-width: 64px; }
.vibe-ui-layout-option-hint {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--vibe-text-caption);
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-ui-layout-option-tag {
  flex: 0 0 auto;
  padding: 0 5px;
  border: 0.5px solid color-mix(in srgb, var(--vibe-success) 55%, transparent);
  border-radius: var(--vibe-radius-pill);
  color: var(--vibe-success);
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
  border: 0.5px solid color-mix(in srgb, var(--vibe-accent) 55%, transparent);
  border-radius: var(--vibe-radius-md);
  background: var(--vibe-surface-2);
  box-shadow: var(--vibe-shadow-dialog);
}
.vibe-ui-size-pop-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 10px 12px 8px;
  border-bottom: 0.5px solid var(--vibe-border-subtle);
}
.vibe-ui-size-title { color: var(--vibe-text-primary); font-size: 13px; line-height: 18px; font-weight: 600; }
.vibe-ui-size-source {
  padding: 0 6px;
  border: 0.5px solid color-mix(in srgb, var(--vibe-accent) 55%, transparent);
  border-radius: var(--vibe-radius-pill);
  color: var(--vibe-accent);
  font-family: var(--vibe-font-mono);
  font-size: 10px;
  line-height: 16px;
}
.vibe-ui-size-custom {
  padding: 0 6px;
  border: 0.5px solid color-mix(in srgb, var(--vibe-warn) 55%, transparent);
  border-radius: var(--vibe-radius-pill);
  color: var(--vibe-warn);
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
  border-radius: var(--vibe-radius-sm);
  background: transparent;
  color: var(--vibe-text-caption);
  font-size: 13px;
  cursor: pointer;
}
.vibe-ui-size-close:hover { background: var(--vibe-surface-3); color: var(--vibe-text-primary); }
.vibe-ui-size-body { padding: 10px 12px 0; }
.vibe-ui-size-row { display: flex; align-items: flex-start; gap: 8px; }
.vibe-ui-size-field { display: flex; flex: 1 1 0; flex-direction: column; gap: 4px; min-width: 0; }
.vibe-ui-size-label { color: var(--vibe-text-secondary); font-size: 11px; line-height: 16px; }
.vibe-ui-size-input-wrap {
  display: flex;
  align-items: center;
  height: 34px;
  padding: 0 8px;
  border: 1px solid var(--vibe-border-subtle);
  border-radius: var(--vibe-radius-sm);
  background: var(--vibe-surface-1);
}
.vibe-ui-size-input-wrap:focus-within {
  border-color: var(--vibe-accent);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--vibe-accent) 20%, transparent);
}
.vibe-ui-size-input-wrap input {
  width: 100%;
  min-width: 0;
  padding: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--vibe-text-primary);
  font-family: var(--vibe-font-mono);
  font-size: 12px;
  line-height: 20px;
  font-variant-numeric: tabular-nums;
}
.vibe-ui-size-unit { flex: 0 0 auto; margin-left: 4px; color: var(--vibe-text-caption); font-size: 10px; }
.vibe-ui-size-times { padding-top: 22px; color: var(--vibe-text-caption); font-size: 11px; }
.vibe-ui-size-derived-box {
  display: flex;
  align-items: center;
  height: 34px;
  padding: 0 8px;
  overflow: hidden;
  border: 0.5px dashed var(--vibe-border-subtle);
  border-radius: var(--vibe-radius-sm);
  background: color-mix(in srgb, var(--vibe-on-solid) 3%, transparent);
  color: var(--vibe-text-secondary);
  font-family: var(--vibe-font-mono);
  font-size: 12px;
  line-height: 20px;
  font-variant-numeric: tabular-nums;
}
.vibe-ui-size-derived-value { color: var(--vibe-text-secondary); }
.vibe-ui-size-auto { margin-left: auto; color: var(--vibe-text-caption); font: 9px/16px system-ui, sans-serif; }
.vibe-ui-size-hint { margin: 8px 0 0; color: var(--vibe-text-caption); font-size: 10.5px; line-height: 15px; }
.vibe-ui-size-error { margin: 8px 0 0; color: var(--vibe-danger); font-size: 10.5px; line-height: 15px; }
.vibe-ui-size-foot { padding: 0 12px 12px; }
.vibe-ui-size-note { margin: 8px 0 0; color: var(--vibe-text-caption); font-size: 10px; line-height: 15px; }
.vibe-ui-size-acts { display: flex; align-items: center; gap: 6px; margin-top: 10px; }
.vibe-ui-size-reset {
  margin-right: auto;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--vibe-text-caption);
  font-size: 10.5px;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
}
.vibe-ui-size-reset:hover { color: var(--vibe-text-secondary); }
.vibe-ui-size-cancel {
  height: 32px;
  padding: 0 12px;
  border: 0.5px solid var(--vibe-border-subtle);
  border-radius: var(--vibe-radius-sm);
  background: transparent;
  color: var(--vibe-text-secondary);
  font-size: 12px;
  cursor: pointer;
}
.vibe-ui-size-cancel:hover { background: var(--vibe-surface-3); color: var(--vibe-text-primary); }
.vibe-ui-size-apply {
  height: 32px;
  padding: 0 16px;
  border: 0;
  border-radius: var(--vibe-radius-sm);
  background: var(--vibe-accent);
  color: var(--vibe-on-accent-strong);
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
  border: 0.5px solid color-mix(in srgb, var(--vibe-accent) 55%, transparent);
  border-radius: var(--vibe-radius-md);
  background: var(--vibe-surface-1);
  box-shadow: var(--vibe-shadow-float);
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
  border-radius: var(--vibe-radius-2xs);
  background: transparent;
  color: var(--vibe-text-secondary);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}
.vibe-ui-hover-tip {
  position: absolute;
  z-index: 7;
  max-width: 240px;
  padding: 6px 8px;
  border: 0.5px solid var(--vibe-border-subtle);
  border-radius: var(--vibe-radius-sm);
  background: var(--vibe-surface-2);
  color: var(--vibe-text-secondary);
  font-size: 10.5px;
  line-height: 15px;
  pointer-events: none;
  box-shadow: var(--vibe-shadow-tip);
}
.vibe-ui-hover-tip strong {
  display: block;
  margin-bottom: 2px;
  color: var(--vibe-text-primary);
  font-weight: 500;
}
.vibe-ui-hover-tip p { margin: 0 0 2px; }
.vibe-ui-hover-tip p:last-child { margin-bottom: 0; }


`
