/**
 * dsh-vibe-studio — client View：sketches 样式块 · SHELL 段
 *
 * 本文件只是 `theme.js` 里那条样式串的一段（按视觉区域拆，**不改内容**）：
 * 拼接顺序见 `theme.js` 的 SKETCHES_STYLES，逐字节等于拆分前的单串。
 * 纪律同 theme.js：类名 `vibe-sk-*`、颜色全部走宿主令牌并带 fallback（INV-4 / D22 / D27）。
 */

const SKETCHES_STYLE_SHELL = `
/* ================= 页壳（清单视图复用 kernel 的 .vibe-head / .vibe-title / .vibe-body） ================= */
.vibe-sk-root {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.vibe-sk-root--editor {
  flex: 1 1 auto;
  overflow: hidden;
  padding-bottom: 20px;
}
.vibe-sk-note {
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 12px;
  line-height: 18px;
}

/* ---------- 清单视图 ---------- */
.vibe-sk-catalog {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.vibe-sk-catalog-row {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 10px 12px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, #232324);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: inherit;
  font-size: 13px;
  line-height: 20px;
  text-align: left;
  cursor: pointer;
  transition: border-color var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1));
}
@media (hover: hover) {
  .vibe-sk-catalog-row:hover { border-color: var(--dsw-alias-border-l4, #fff3); }
}
.vibe-sk-catalog-row[data-bad="true"] { border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 42%, transparent); }
.vibe-sk-catalog-main { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1 1 auto; }
.vibe-sk-catalog-title {
  overflow: hidden;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 13px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-sk-catalog-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  color: var(--dsw-alias-label-caption, #81858c);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 11px;
  line-height: 16px;
}
.vibe-sk-catalog-bad {
  flex: 0 0 auto;
  color: var(--dsw-alias-state-error-primary, #f25a5a);
  font-size: 11px;
  line-height: 16px;
}

/* ---------- 导入 JSON 对话框 ---------- */
.vibe-sk-mask {
  position: fixed;
  inset: 0;
  z-index: 300;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: var(--dsw-alias-bg-mask, #0f111599);
}
.vibe-sk-dialog {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: min(760px, 100%);
  max-height: 86vh;
  padding: 16px;
  border: 0.5px solid var(--dsw-alias-border-l3, #ffffff29);
  border-radius: var(--dsw-radius-xl, 20px);
  background: var(--dsw-alias-bg-layer-2, #2c2c2e);
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.vibe-sk-dialog-title { margin: 0; font-size: 15px; font-weight: 500; line-height: 22px; }
.vibe-sk-dialog-body { color: var(--dsw-alias-label-secondary, #cfd3d6); font-size: 12px; line-height: 18px; }
.vibe-sk-dialog-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; }

/* ---------- 帮助弹窗（51 个组件的中文名 + 用处） ---------- */
.vibe-sk-help { width: min(900px, 100%); }
.vibe-sk-help-body {
  box-sizing: border-box;
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 14px;
  min-height: 0;
  overflow: auto;
  padding-right: 4px;
}
.vibe-sk-help-section-title { margin: 10px 0 2px; color: var(--dsw-alias-label-primary, #f9fafb); font-size: 12px; font-weight: 600; }
.vibe-sk-help-group { display: flex; flex-direction: column; gap: 6px; margin: 0; }
.vibe-sk-help-group-title {
  margin: 0;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
}
.vibe-sk-help-table { width: 100%; border-collapse: collapse; font-size: 12px; line-height: 18px; }
.vibe-sk-help-table th {
  padding: 4px 8px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  color: var(--dsw-alias-label-caption, #81858c);
  font-weight: 400;
  text-align: left;
  white-space: nowrap;
}
.vibe-sk-help-table td {
  padding: 5px 8px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  vertical-align: top;
}
.vibe-sk-help-role {
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 11px;
  white-space: nowrap;
}
.vibe-sk-help-name { color: var(--dsw-alias-label-primary, #f9fafb); white-space: nowrap; }
.vibe-sk-help-use { color: var(--dsw-alias-label-secondary, #cfd3d6); }
`
