/**
 * dsh-vibe-studio — skills 能力 View：样式块（R-107 / 提案 0105）
 *
 * 经 kernel registerStyleBlock('skills', CSS) 追加进插件唯一的样式标签；
 * 基础按钮 / 输入 / 提示条在 kernel/theme.js，本文件只放技能页专属类。
 * 颜色 / 圆角 / 字体消费宿主 `--dsw-*` / `--dsh-*` 令牌并带 fallback（INV-4 / D22）。
 */

const SKILLS_STYLES = `
/* ---------- 技能页（工作台壳内，R-107） ---------- */
.vibe-skills {
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-sizing: border-box;
  min-height: 0;
  height: 100%;
  /* 画布标注 a-2：不再贴边。左右 20px 与工作台页的 .vibe-root 同档（面板窄，取 clamp 的下限）。 */
  padding: 28px 20px 24px;
}
.vibe-skills-head {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.vibe-skills-title {
  margin: 0;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 15px;
  font-weight: 600;
}
.vibe-skills-sub {
  margin: 0;
  color: var(--dsw-alias-label-secondary, #b9bcc2);
  font-size: 12px;
}
.vibe-skills-head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}
.vibe-skills-body {
  display: grid;
  grid-template-columns: 236px minmax(0, 1fr);
  gap: 12px;
  min-height: 0;
  flex: 1 1 auto;
}
.vibe-skill-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 0;
  overflow: auto;
  padding: 6px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-lg, 16px);
  background: var(--dsw-alias-bg-layer-1, #232324);
}
.vibe-skill-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border-radius: var(--dsw-radius-md, 12px);
  border: 0.5px solid transparent;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.vibe-skill-item:hover {
  background: var(--dsw-alias-bg-layer-2, #2b2b2d);
}
.vibe-skill-item[data-active="true"] {
  border-color: var(--dsw-alias-brand-primary, #4d8dff);
  background: var(--dsw-alias-bg-layer-2, #2b2b2d);
}
.vibe-skill-item-top {
  display: flex;
  align-items: center;
  gap: 6px;
}
.vibe-skill-item-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 500;
}
.vibe-skill-item-meta {
  color: var(--dsw-alias-label-tertiary, #8b8d93);
  font-size: 11px;
}
.vibe-skills-detail {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  min-height: 0;
  padding: 12px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-lg, 16px);
  background: var(--dsw-alias-bg-layer-1, #232324);
}
.vibe-skill-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.vibe-skill-desc {
  margin: 0;
  color: var(--dsw-alias-label-secondary, #b9bcc2);
  font-size: 12px;
  line-height: 18px;
}
.vibe-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  padding-bottom: 6px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
}
.vibe-tab {
  padding: 4px 10px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #b9bcc2);
  font-size: 12px;
  cursor: pointer;
}
.vibe-tab[data-active="true"] {
  background: var(--dsw-alias-bg-layer-2, #2b2b2d);
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.vibe-skill-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  flex: 1 1 auto;
}
.vibe-file-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.vibe-file-body {
  display: grid;
  grid-template-columns: 240px minmax(0, 1fr);
  gap: 10px;
  min-height: 0;
  flex: 1 1 auto;
}
.vibe-file-tree {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-height: 0;
  overflow: auto;
  padding: 4px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-md, 12px);
}
.vibe-file-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 6px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.vibe-file-row:hover {
  background: var(--dsw-alias-bg-layer-2, #2b2b2d);
}
.vibe-file-row[data-active="true"] {
  background: var(--dsw-alias-bg-layer-2, #2b2b2d);
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.vibe-file-row-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-file-row-size {
  color: var(--dsw-alias-label-tertiary, #8b8d93);
  font-size: 10px;
}
/* 文件树图标（画布标注 a-1）：几何来自宿主官方库，颜色只消费令牌（INV-4 / D22）。 */
.vibe-skill-file-chevron {
  display: block;
  flex: 0 0 14px;
  width: 14px;
  height: 14px;
  color: var(--dsw-alias-label-tertiary, #8b8d93);
}
.vibe-skill-file-spacer {
  flex: 0 0 14px;
  width: 14px;
}
.vibe-skill-file-icon {
  display: block;
  flex: 0 0 16px;
  width: 16px;
  height: 16px;
  color: var(--dsw-alias-label-tertiary, #8b8d93);
}
.vibe-file-row[data-active="true"] .vibe-skill-file-icon,
.vibe-file-row[data-active="true"] .vibe-skill-file-chevron {
  color: var(--dsw-alias-label-secondary, #b9bcc2);
}
.vibe-file-editor {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  min-height: 0;
}
.vibe-skill-textarea {
  width: 100%;
  min-height: 260px;
  flex: 1 1 auto;
  padding: 10px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-base, #1b1b1c);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
  line-height: 18px;
  resize: vertical;
}
.vibe-file-note {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.vibe-file-note input {
  flex: 1 1 220px;
  min-width: 160px;
}
.vibe-version-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 0;
  overflow: auto;
}
.vibe-version-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 8px 10px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-md, 12px);
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.vibe-version-row[data-active="true"] {
  border-color: var(--dsw-alias-brand-primary, #4d8dff);
}
.vibe-version-main {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.vibe-version-reason {
  font-size: 12px;
  color: var(--dsw-alias-label-primary, #f9fafb);
  overflow-wrap: anywhere;
}
.vibe-version-meta {
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary, #8b8d93);
}
.vibe-version-detail {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  overflow: auto;
  padding-top: 4px;
}
.vibe-diff {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-base, #1b1b1c);
  font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 11px;
  line-height: 16px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.vibe-diff-line[data-op="+"] {
  color: var(--dsw-alias-state-success, #57c07a);
}
.vibe-diff-line[data-op="-"] {
  color: var(--dsw-alias-state-error, #ff6b6b);
}
.vibe-project-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 8px 10px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-md, 12px);
}
.vibe-project-main {
  display: flex;
  flex: 1 1 220px;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.vibe-project-name {
  font-size: 12px;
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.vibe-project-path {
  font-size: 10px;
  color: var(--dsw-alias-label-tertiary, #8b8d93);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-assign-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 4px;
  font-size: 12px;
}
.vibe-skills-inline-form {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  flex-wrap: wrap;
  padding: 10px;
  border: 0.5px dashed var(--dsw-alias-border-l2, #ffffff26);
  border-radius: var(--dsw-radius-md, 12px);
}
.vibe-skills-inline-form .vibe-field {
  margin: 0;
}
`

registerStyleBlock('skills', SKILLS_STYLES)
