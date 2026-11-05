/**
 * dsh-vibe-studio — client View：projects 能力专属样式块
 *
 * v0.16.0（R-22 / 路径 A1）把「样式注入器 + 基础样式块」上移到 kernel/theme.js；
 * 本文件只保留项目能力专属分节（项目卡 / 步骤指示 / 创建·纳管模式切换 / 设置卡 /
 * 计划摘要 / 候选目录 / 文件树与日志），经 registerStyleBlock('projects', CSS) 追加进同一个样式标签。
 *
 * 类名统一 `vibe-` 前缀；颜色 / 圆角 / 字体消费宿主 `--dsw-*` / `--dsh-*` 令牌并带 fallback，
 * 不写死颜色值、不引第三方 CSS / 图标包（INV-4 / D22）。
 */

const PROJECTS_STYLES = `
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
  border: 0.5px solid var(--dsw-alias-settings-card-stroke, #fff3);
  border-radius: var(--dsw-radius-xl, 20px);
  background: var(--dsw-alias-settings-card-fill, #2c2c2e);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: inherit;
  text-align: left;
  appearance: none;
  cursor: pointer;
  transition: border-color var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1)),
    background var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1));
}
@media (hover: hover) {
  .vibe-card:hover {
    border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 45%, transparent);
    background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 7%, var(--dsw-alias-settings-card-fill, #2c2c2e));
  }
}
.vibe-card:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #7aaaff));
  outline-offset: 2px;
}
.vibe-card-top { display: flex; align-items: center; gap: 8px; min-width: 0; }
.vibe-card-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-primary, #f9fafb);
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
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font-size: 12px;
  line-height: 18px;
}
.vibe-card-path {
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-caption, #81858c);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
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
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, #232324);
}
.vibe-step {
  display: inline-flex;
  align-items: center;
  height: 28px;
  padding: 0 12px;
  border-radius: var(--dsw-radius-sm, 8px);
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
}
.vibe-step[data-active="true"] {
  background: var(--dsw-alias-bg-layer-3, #353638);
  box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-l3, #ffffff29);
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.vibe-step-arrow { padding: 0 2px; color: var(--dsw-alias-label-caption, #81858c); font-size: 11px; }

/* ---------- 创建 / 纳管模式切换（合并入口后的分段控件，视觉同步骤控件） ---------- */
.vibe-switch {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, #232324);
}
.vibe-switch-item {
  box-sizing: border-box;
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
  .vibe-switch-item:hover[data-active="false"] { color: var(--dsw-alias-label-primary, #f9fafb); }
}
.vibe-switch-item[data-active="true"] {
  background: var(--dsw-alias-bg-layer-3, #353638);
  box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-l3, #ffffff29);
  color: var(--dsw-alias-label-primary, #f9fafb);
  cursor: default;
}
.vibe-switch-item:focus-visible,
.vibe-candidate:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #7aaaff));
  outline-offset: 2px;
}

/* ---------- 设置卡（「插件」页的本 bundle 配置卡片） ---------- */
.vibe-settings { display: flex; flex-direction: column; gap: 10px; max-width: 640px; }
.vibe-settings-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }

/* ---------- 计划摘要（DSH 卡片里的「键 / 值」两列） ---------- */
.vibe-panel {
  margin-top: 16px;
  padding: 14px 16px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-lg, 16px);
  background: var(--dsw-alias-bg-layer-1, #232324);
}
.vibe-summary {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 6px 18px;
  font-size: 13px;
  line-height: 20px;
}
.vibe-summary-key { color: var(--dsw-alias-label-tertiary, #adb2b8); white-space: nowrap; }
.vibe-summary-value {
  min-width: 0;
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-primary, #f9fafb);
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
  border: 0.5px solid var(--dsw-alias-border-l3, #ffffff29);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, #232324);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1)),
    border-color var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1));
}
@media (hover: hover) {
  .vibe-candidate:hover { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); }
}
.vibe-candidate[data-active="true"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 60%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 12%, transparent);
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
  color: var(--dsw-alias-label-caption, #81858c);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 11px;
  line-height: 16px;
}
.vibe-candidate-hint { margin-top: 8px; color: var(--dsw-alias-label-caption, #81858c); font-size: 12px; line-height: 18px; }

/* ---------- 文件树 / 任务日志（对齐 DSH 代码块：markdown-code-block 底 + 圆角 12） ---------- */
.vibe-tree {
  box-sizing: border-box;
  max-height: 300px;
  margin-top: 8px;
  padding: 8px;
  overflow: auto;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-markdown-code-block, #1b1b1c);
}
.vibe-tree-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 2px 6px;
  border-radius: 6px;
  font-size: 12px;
  line-height: 18px;
}
.vibe-tree-name {
  overflow: hidden;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 11.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-tree-note {
  color: var(--dsw-alias-label-caption, #81858c);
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
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-markdown-code-block, #1b1b1c);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 11.5px;
  line-height: 18px;
  white-space: pre-wrap;
  word-break: break-all;
}
.vibe-log-empty { color: var(--dsw-alias-label-caption, #81858c); }
.vibe-log-line { opacity: 0.92; }

/* ---------- 滚动条（项目块自己的滚动容器，跟随 DSH 细滚动条） ---------- */
.vibe-tree,
.vibe-log { scrollbar-width: thin; scrollbar-color: var(--dsw-alias-scrollbar-bg-l2, #545557) transparent; }
.vibe-tree::-webkit-scrollbar,
.vibe-log::-webkit-scrollbar { width: 5px; height: 5px; }
.vibe-tree::-webkit-scrollbar-thumb,
.vibe-log::-webkit-scrollbar-thumb { border-radius: 999px; background: var(--dsw-alias-scrollbar-bg-l2, #545557); }
.vibe-tree::-webkit-scrollbar-thumb:hover,
.vibe-log::-webkit-scrollbar-thumb:hover { background: var(--dsw-alias-scrollbar-hover-l2, #65676b); }
.vibe-tree::-webkit-scrollbar-track,
.vibe-log::-webkit-scrollbar-track { background: transparent; }

/* ---------- 项目工作台（R-28：页内 tab / 状态块 / 待办清单） ---------- */
.vibe-tabs {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-top: 14px;
  padding: 2px;
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, #232324);
}
.vibe-tab {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  gap: 6px;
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
}
@media (hover: hover) {
  .vibe-tab:hover[data-active="false"] { color: var(--dsw-alias-label-primary, #f9fafb); }
}
.vibe-tab[data-active="true"] {
  background: var(--dsw-alias-bg-layer-3, #353638);
  box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-l3, #ffffff29);
  color: var(--dsw-alias-label-primary, #f9fafb);
  cursor: default;
}
.vibe-tab:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #7aaaff));
  outline-offset: 2px;
}
.vibe-tab-count {
  min-width: 16px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2, #2c2c2e);
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font-size: 11px;
  line-height: 16px;
  text-align: center;
}
.vibe-workspace-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 12px;
  margin-top: 12px;
  align-items: start;
}
.vibe-ws-block {
  box-sizing: border-box;
  min-width: 0;
  padding: 14px 16px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-lg, 16px);
  background: var(--dsw-alias-bg-layer-1, #232324);
}
.vibe-ws-block-head { display: flex; align-items: center; gap: 8px; }
.vibe-ws-rows { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; }
.vibe-ws-row {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 12px;
  font-size: 13px;
  line-height: 20px;
}
.vibe-ws-row-key { color: var(--dsw-alias-label-tertiary, #adb2b8); white-space: nowrap; }
.vibe-ws-row-value {
  min-width: 0;
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.vibe-ws-list { display: flex; flex-direction: column; gap: 4px; margin: 0; padding-left: 16px; }
.vibe-ws-risk-text { margin-left: 6px; }
.vibe-ws-empty {
  margin-top: 10px;
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font-size: 13px;
  line-height: 20px;
}
.vibe-ws-hint {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 0.5px dashed var(--dsw-alias-border-l3, #ffffff29);
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font-size: 12px;
  line-height: 18px;
}
.vibe-ws-section { margin-top: 12px; }
.vibe-ws-todos { display: flex; flex-direction: column; gap: 6px; }
.vibe-ws-todo {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 10px 12px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, #232324);
  font-size: 13px;
  line-height: 20px;
}
.vibe-ws-todo-text {
  flex: 1 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.vibe-ws-todo-hint {
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
}
`

registerStyleBlock('projects', PROJECTS_STYLES)
