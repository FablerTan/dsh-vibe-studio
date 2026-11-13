/**
 * dsh-vibe-studio — client View：sketches 能力样式块（R-59 / 提案 0055）
 *
 * 只放「页面清单 / 元素树 / iframe 预览 / 检查器 / 组件库 / 差异」这些分节，经
 * `registerStyleBlock('sketches', …)` 追加进 kernel 那个唯一的样式标签。
 *
 * 纪律（INV-4 / D22 / D27）：类名统一 `vibe-ui-*`；颜色 / 圆角 / 字体消费宿主令牌并带 fallback；
 * 不写无 fallback 的写死颜色，不引第三方 CSS / 图标包。iframe 内部是被预览页面自己的 CSS 世界，
 * 本样式块不穿透（高亮 / 占位样式由 View 注入到 iframe 文档里）。
 */
const SKETCHES_STYLES = `
/* ---------- 根与页头 ---------- */
.vibe-ui-root {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  min-height: 0;
  padding: 20px clamp(16px, 3vw, 32px) 24px;
}
.vibe-ui-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.vibe-ui-title {
  margin: 0;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 20px;
  font-weight: 500;
  line-height: 28px;
}
.vibe-ui-subtitle {
  margin: 4px 0 0;
  max-width: 760px;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 12px;
  line-height: 18px;
}
.vibe-ui-head-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.vibe-ui-select {
  height: 30px;
  max-width: 220px;
  padding: 0 8px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: inherit;
  font-size: 12px;
}
.vibe-ui-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding-bottom: 10px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
}
.vibe-ui-toolbar-title {
  min-width: 0;
  flex: 1 1 auto;
  overflow: hidden;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 13px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-ui-toolbar-title code {
  margin-left: 6px;
  color: var(--dsw-alias-label-caption, #81858c);
  font-family: var(--dsh-font-family-code-default, ui-monospace, monospace);
  font-size: 11px;
  font-weight: 400;
}

/* ---------- 清单 ---------- */
.vibe-ui-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.vibe-ui-card {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px 12px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, #232324);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}
@media (hover: hover) {
  .vibe-ui-card:hover { border-color: var(--dsw-alias-border-l4, #ffffff33); }
}
.vibe-ui-card[data-invalid='true'] { border-color: var(--dsw-alias-state-error-primary, #f25a5a); }
.vibe-ui-card-main { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1 1 auto; }
.vibe-ui-card-title {
  overflow: hidden;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-ui-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 16px;
}
.vibe-ui-empty {
  padding: 28px 20px;
  border: 0.5px dashed var(--dsw-alias-border-l4, #ffffff33);
  border-radius: var(--dsw-radius-md, 12px);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 13px;
  line-height: 20px;
  text-align: center;
}
.vibe-ui-empty p { margin: 0 0 10px; }
.vibe-ui-empty p:last-child { margin-bottom: 0; }

/* ---------- 工作区三栏 ---------- */
.vibe-ui-work {
  display: grid;
  grid-template-columns: minmax(180px, 240px) minmax(320px, 1fr) minmax(240px, 320px);
  gap: 10px;
  flex: 1 1 auto;
  min-height: 0;
}
@media (max-width: 1080px) {
  .vibe-ui-work { grid-template-columns: minmax(160px, 220px) 1fr; }
  .vibe-ui-inspector { grid-column: 1 / -1; max-height: 300px; }
}
.vibe-ui-col {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  min-height: 0;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, #232324);
  overflow: hidden;
}
.vibe-ui-colhead {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 16px;
}
.vibe-ui-colhead strong { color: var(--dsw-alias-label-secondary, #cfd3d6); font-weight: 500; }

/* ---------- 元素树 ---------- */
.vibe-ui-tree {
  flex: 1 1 auto;
  min-height: 0;
  padding: 4px 0;
  overflow: hidden auto;
}
.vibe-ui-row {
  display: flex;
  align-items: baseline;
  gap: 6px;
  width: 100%;
  padding: 3px 8px 3px 0;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  text-align: left;
  cursor: pointer;
  white-space: nowrap;
}
@media (hover: hover) {
  .vibe-ui-row:hover { background: var(--dsw-alias-bg-layer-3, #333436); }
}
.vibe-ui-row[data-selected='true'] {
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 18%, transparent);
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.vibe-ui-row[data-no-id='true'] { color: var(--dsw-alias-label-caption, #81858c); }
.vibe-ui-row-tag {
  color: var(--dsw-alias-state-business-primary, #4c8dff);
  font-family: var(--dsh-font-family-code-default, ui-monospace, monospace);
}
.vibe-ui-row-id {
  overflow: hidden;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-family: var(--dsh-font-family-code-default, ui-monospace, monospace);
  font-size: 11px;
  text-overflow: ellipsis;
}
.vibe-ui-row-cls, .vibe-ui-row-text {
  overflow: hidden;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  text-overflow: ellipsis;
}

/* ---------- iframe 预览 ---------- */
.vibe-ui-preview {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  background: #fff;
}
.vibe-ui-frame {
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
  background: #fff;
}
.vibe-ui-no-preview {
  padding: 20px;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 12px;
  line-height: 18px;
}

/* ---------- 检查器 / 组件库 ---------- */
.vibe-ui-inspector {
  flex: 1 1 auto;
  min-height: 0;
  padding: 10px;
  overflow: hidden auto;
}
.vibe-ui-section { margin: 0 0 12px; }
.vibe-ui-section:last-child { margin-bottom: 0; }
.vibe-ui-section-title {
  margin: 0 0 6px;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  font-weight: 500;
  line-height: 16px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.vibe-ui-element {
  padding: 8px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  font-size: 12px;
  line-height: 18px;
}
.vibe-ui-element code {
  color: var(--dsw-alias-state-business-primary, #4c8dff);
  font-family: var(--dsh-font-family-code-default, ui-monospace, monospace);
}
.vibe-ui-element-meta { color: var(--dsw-alias-label-caption, #81858c); font-size: 11px; }
.vibe-ui-textarea {
  box-sizing: border-box;
  width: 100%;
  min-height: 84px;
  margin-top: 6px;
  padding: 8px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  resize: vertical;
}
.vibe-ui-textarea:focus {
  border-color: var(--dsw-alias-state-business-primary, #4c8dff);
  outline: none;
}
.vibe-ui-hint {
  margin: 6px 0 0;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 16px;
}
.vibe-ui-palette {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.vibe-ui-chip {
  padding: 4px 8px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font: inherit;
  font-size: 11px;
  line-height: 16px;
  cursor: grab;
}
.vibe-ui-chip:active { cursor: grabbing; }
@media (hover: hover) {
  .vibe-ui-chip:hover {
    border-color: var(--dsw-alias-state-business-primary, #4c8dff);
    color: var(--dsw-alias-label-primary, #f9fafb);
  }
}
.vibe-ui-annotations {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.vibe-ui-annotation {
  padding: 7px 8px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  font-size: 11px;
  line-height: 16px;
}
.vibe-ui-annotation[data-status='done'] { opacity: 0.6; }
.vibe-ui-annotation[data-dangling='true'] {
  border-color: var(--dsw-alias-state-warn-primary, #d9a441);
}
.vibe-ui-annotation-head {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--dsw-alias-label-caption, #81858c);
}
.vibe-ui-annotation-head code {
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-family: var(--dsh-font-family-code-default, ui-monospace, monospace);
}
.vibe-ui-annotation-prompt {
  margin: 4px 0 0;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  word-break: break-word;
}
.vibe-ui-annotation-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 4px;
}
.vibe-ui-mini {
  padding: 2px 6px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-caption, #81858c);
  font: inherit;
  font-size: 10px;
  line-height: 14px;
  cursor: pointer;
}
.vibe-ui-mini:active { color: var(--dsw-alias-label-primary, #f9fafb); }

/* ---------- 横幅 / 问题 / 差异 ---------- */
.vibe-ui-banners { display: flex; flex-direction: column; gap: 6px; }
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
`

registerStyleBlock('sketches', SKETCHES_STYLES)
