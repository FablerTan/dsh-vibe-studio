/**
 * dsh-vibe-studio — client View：projects 样式块 · 卡片与表单件
 *
 * 项目卡 / 步骤指示 / 创建·纳管模式切换 / 「插件」页配置卡 / 计划摘要 / 候选目录 /
 * 文件树与任务日志 / 能力自己的细滚动条。
 */
const PROJECTS_CARDS_STYLES = `
/* ---------- 项目卡（对齐 DSH 设置卡：圆角 20、settings-card-fill + 0.5px 描边） ---------- */
.vibe-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.vibe-card-item { display: flex; min-width: 0; }
.vibe-card {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  min-width: 0;
  padding: 14px 16px;
  border: 0.5px solid var(--vibe-border-input);
  border-radius: var(--vibe-radius-xl);
  background: var(--vibe-surface-settings);
  color: var(--vibe-text-primary);
  font: inherit;
  text-align: left;
  appearance: none;
  cursor: pointer;
  transition: border-color var(--vibe-duration) var(--vibe-ease),
    background var(--vibe-duration) var(--vibe-ease);
}
@media (hover: hover) {
  .vibe-card:hover {
    border-color: color-mix(in srgb, var(--vibe-accent) 45%, transparent);
    background: color-mix(in srgb, var(--vibe-accent) 7%, var(--vibe-surface-settings));
  }
}
.vibe-card:focus-visible {
  outline: var(--vibe-focus-ring-width) solid var(--vibe-focus-ring);
  outline-offset: 2px;
}
.vibe-card-top { display: flex; align-items: center; gap: 8px; min-width: 0; }
.vibe-card-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--vibe-text-primary);
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-card-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: var(--vibe-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}
.vibe-card-path {
  overflow-wrap: anywhere;
  color: var(--vibe-text-caption);
  font-family: var(--vibe-font-mono);
  font-size: 11px;
  line-height: 16px;
}

/* ---------- 步骤指示（对齐 DSH 分段控件：深色轨道 + 亮色选中胶囊） ---------- */
.vibe-steps {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-top: 16px;
  padding: 2px;
  border-radius: var(--vibe-radius-md);
  background: var(--vibe-surface-1);
}
.vibe-step {
  display: inline-flex;
  align-items: center;
  height: 28px;
  padding: 0 12px;
  border-radius: var(--vibe-radius-sm);
  color: var(--vibe-text-tertiary);
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
}
.vibe-step[data-active="true"] {
  background: var(--vibe-surface-3);
  box-shadow: inset 0 0 0 0.5px var(--vibe-border-strong);
  color: var(--vibe-text-primary);
}
.vibe-step-arrow { padding: 0 2px; color: var(--vibe-text-caption); font-size: 11px; }

/* ---------- 创建 / 纳管模式切换（合并入口后的分段控件，视觉同步骤控件） ---------- */
.vibe-switch {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: var(--vibe-radius-md);
  background: var(--vibe-surface-1);
}
.vibe-switch-item {
  box-sizing: border-box;
  height: 28px;
  padding: 0 12px;
  border: 0;
  border-radius: var(--vibe-radius-sm);
  background: transparent;
  color: var(--vibe-text-tertiary);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
  cursor: pointer;
  transition: color var(--vibe-duration) var(--vibe-ease);
}
@media (hover: hover) {
  .vibe-switch-item:hover[data-active="false"] { color: var(--vibe-text-primary); }
}
.vibe-switch-item[data-active="true"] {
  background: var(--vibe-surface-3);
  box-shadow: inset 0 0 0 0.5px var(--vibe-border-strong);
  color: var(--vibe-text-primary);
  cursor: default;
}
.vibe-switch-item:focus-visible,
.vibe-candidate:focus-visible {
  outline: var(--vibe-focus-ring-width) solid var(--vibe-focus-ring);
  outline-offset: 2px;
}

/* ---------- 设置卡（「插件」页的本 bundle 配置卡片） ---------- */
.vibe-settings { display: flex; flex-direction: column; gap: 10px; max-width: 640px; }
.vibe-settings-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.vibe-settings-divider { width: 100%; margin: 4px 0; border: 0; border-top: 0.5px solid var(--vibe-border-subtle); }
.vibe-settings-check { display: flex; align-items: center; gap: 8px; color: var(--vibe-text-secondary); font-size: 12px; line-height: 18px; }
.vibe-settings-check input { flex: 0 0 auto; }
.vibe-settings-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; }
.vibe-settings-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.vibe-config-callout { display: flex; flex-direction: column; gap: 4px; padding: 10px 12px; border: 0.5px solid var(--vibe-border-default); border-radius: var(--vibe-radius-md); background: var(--vibe-surface-1); color: var(--vibe-text-secondary); font-size: 12px; line-height: 18px; }
.vibe-config-callout strong { color: var(--vibe-text-primary); font-weight: 500; }

/* ---------- 计划摘要（DSH 卡片里的「键 / 值」两列） ---------- */
.vibe-panel {
  margin-top: 16px;
  padding: 14px 16px;
  border: 0.5px solid var(--vibe-border-subtle);
  border-radius: var(--vibe-radius-lg);
  background: var(--vibe-surface-1);
}
.vibe-summary {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 6px 18px;
  font-size: 13px;
  line-height: 20px;
}
.vibe-summary-key { color: var(--vibe-text-tertiary); white-space: nowrap; }
.vibe-summary-value {
  min-width: 0;
  overflow-wrap: anywhere;
  color: var(--vibe-text-primary);
}

/* ---------- 候选目录（可点击卡片，选中用蓝色描边） ---------- */
.vibe-candidates {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 8px;
  margin-top: 10px;
}
.vibe-candidate {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 10px 12px;
  border: 0.5px solid var(--vibe-border-strong);
  border-radius: var(--vibe-radius-md);
  background: var(--vibe-surface-1);
  color: var(--vibe-text-primary);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background var(--vibe-duration) var(--vibe-ease),
    border-color var(--vibe-duration) var(--vibe-ease);
}
@media (hover: hover) {
  .vibe-candidate:hover { background: var(--vibe-bg-hover); }
}
.vibe-candidate[data-active="true"] {
  border-color: color-mix(in srgb, var(--vibe-accent) 60%, transparent);
  background: color-mix(in srgb, var(--vibe-accent) 12%, transparent);
}
.vibe-candidate-name {
  overflow: hidden;
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-candidate-path {
  overflow-wrap: anywhere;
  color: var(--vibe-text-caption);
  font-family: var(--vibe-font-mono);
  font-size: 11px;
  line-height: 16px;
}
.vibe-candidate-hint { margin-top: 8px; color: var(--vibe-text-caption); font-size: 12px; line-height: 18px; }

/* ---------- 文件树 / 任务日志（对齐 DSH 代码块：markdown-code-block 底 + 圆角 12） ---------- */
.vibe-tree {
  box-sizing: border-box;
  max-height: 300px;
  margin-top: 8px;
  padding: 8px;
  overflow: auto;
  border: 0.5px solid var(--vibe-border-subtle);
  border-radius: var(--vibe-radius-md);
  background: var(--vibe-surface-code);
}
.vibe-tree-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 2px 6px;
  border-radius: var(--vibe-radius-2xs);
  font-size: 12px;
  line-height: 18px;
}
.vibe-tree-name {
  overflow: hidden;
  color: var(--vibe-text-secondary);
  font-family: var(--vibe-font-mono);
  font-size: 11.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-tree-note {
  color: var(--vibe-text-caption);
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
}
.vibe-log {
  box-sizing: border-box;
  max-height: 280px;
  margin-top: 12px;
  padding: 10px 12px;
  overflow: auto;
  border: 0.5px solid var(--vibe-border-subtle);
  border-radius: var(--vibe-radius-md);
  background: var(--vibe-surface-code);
  color: var(--vibe-text-secondary);
  font-family: var(--vibe-font-mono);
  font-size: 11.5px;
  line-height: 18px;
  white-space: pre-wrap;
  word-break: break-all;
}
.vibe-log-empty { color: var(--vibe-text-caption); }
.vibe-log-line { opacity: 0.92; }

/* ---------- 滚动条（项目块自己的滚动容器，跟随 DSH 细滚动条） ---------- */
.vibe-tree,
.vibe-log { scrollbar-width: thin; scrollbar-color: var(--vibe-scrollbar-thumb) transparent; }
.vibe-tree::-webkit-scrollbar,
.vibe-log:::-webkit-scrollbar { width: var(--vibe-scrollbar-size); height: var(--vibe-scrollbar-size); }
.vibe-tree::-webkit-scrollbar-thumb,
.vibe-log::-webkit-scrollbar-thumb { border-radius: var(--vibe-radius-pill); background: var(--vibe-scrollbar-thumb); }
.vibe-tree::-webkit-scrollbar-thumb:hover,
.vibe-log::-webkit-scrollbar-thumb:hover { background: var(--vibe-scrollbar-hover); }
.vibe-tree::-webkit-scrollbar-track,
.vibe-log::-webkit-scrollbar-track { background: transparent; }
`
