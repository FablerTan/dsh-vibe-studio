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
.vibe-settings-divider { width: 100%; margin: 4px 0; border: 0; border-top: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f); }
.vibe-settings-check { display: flex; align-items: center; gap: 8px; color: var(--dsw-alias-label-secondary, #c7cbd1); font-size: 12px; line-height: 18px; }
.vibe-settings-check input { flex: 0 0 auto; }
.vibe-settings-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; }
.vibe-settings-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.vibe-config-callout { display: flex; flex-direction: column; gap: 4px; padding: 10px 12px; border: 0.5px solid var(--dsw-alias-border-l2, #ffffff1f); border-radius: var(--dsw-radius-md, 12px); background: var(--dsw-alias-bg-layer-1, #232324); color: var(--dsw-alias-label-secondary, #c7cbd1); font-size: 12px; line-height: 18px; }
.vibe-config-callout strong { color: var(--dsw-alias-label-primary, #f9fafb); font-weight: 500; }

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

/* ---------- 项目工作台（R-28；v0.19.1 起单页 + 差异子页：状态块 / 区块标题） ----------
 * v0.24.1：上排两栏 = 状态块 + 待办块（待办不再整宽），插件事实块移到「设置」页。
 * 待办栏已移除（用户明确「暂时不需要」）：状态块单列占满，待办清单样式一并退役。 */
.vibe-ws-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}
.vibe-ws-diff-line {
  margin: 0;
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font-size: 13px;
  line-height: 20px;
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
/* v0.24.1：事实块（设置页）里「标题 + 摘要行」的间距。 */
.vibe-ws-block .vibe-summary { margin-top: 8px; }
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
.vibe-ws-section { margin-top: 16px; }
/* R-34（提案 0034）：设置页「MCP」区块 —— server 勾选列表与动作行（复用 .vibe-check-row，不新增颜色）。 */
.vibe-mcp-list { display: flex; flex-direction: column; gap: 2px; margin-top: 10px; }
.vibe-mcp-list .vibe-field-hint { margin-top: 2px; }
.vibe-mcp-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }

/* v0.85.0（画布标注 settings-page）：设置弹层的 Tab 分栏。
   轨道复用 DSH 分段控件口径（layer-1 底 + layer-3 选中胶囊 + 0.5px 描边），
   一次只渲染一个模块；面板里的第一个区块不再额外吃顶部间距。 */
.vibe-ws-tabs {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px;
  margin: 4px 0 12px;
  padding: 2px;
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, #232324);
}
.vibe-ws-tab {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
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
  transition: color var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1)),
    background var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1));
}
@media (hover: hover) {
  .vibe-ws-tab:hover[data-active="false"] { color: var(--dsw-alias-label-primary, #f9fafb); }
}
.vibe-ws-tab[data-active="true"] {
  background: var(--dsw-alias-bg-layer-3, #353638);
  box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-l3, #ffffff29);
  color: var(--dsw-alias-label-primary, #f9fafb);
  cursor: default;
}
.vibe-ws-tab:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #7aaaff));
  outline-offset: 2px;
}
.vibe-ws-panel > :first-child { margin-top: 0; }

/* v0.23.0（R-29 段二）：功能图页 —— 分栏 / 能力分组 / 单元卡 / 选中详情。 */
.vibe-ws-actions { display: flex; flex-wrap: wrap; gap: 8px; margin: 4px 0 12px; }
.vibe-mod-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 12px;
  padding: 10px 12px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, #232324);
  font-size: 12px;
  line-height: 18px;
}
.vibe-mod-summary-main { color: var(--dsw-alias-label-primary, #f9fafb); font-weight: 500; }
.vibe-mod-summary-coverage { color: var(--dsw-alias-label-secondary, #cfd3d8); }
.vibe-mod-summary-fresh { color: var(--dsw-alias-label-caption, #81858c); }
.vibe-mod-summary-fresh[data-vibe-modules-stale='true'] { color: var(--dsw-alias-label-warning, #d9a04a); }
.vibe-mod-board {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 12px;
  margin-top: 12px;
  align-items: start;
}
.vibe-mod-side {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}
.vibe-mod-side-title {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  font-weight: 600;
  color: var(--dsw-alias-label-caption, #81858c);
  text-transform: none;
}
.vibe-mod-cap { display: flex; flex-direction: column; gap: 6px; }
.vibe-mod-cap-title {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  font-weight: 500;
  color: var(--dsw-alias-label-secondary, #cfd3d8);
}
.vibe-mod-cards { display: flex; flex-direction: column; gap: 6px; }
.vibe-mod-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  text-align: left;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, #232324);
  color: inherit;
  cursor: pointer;
}
.vibe-mod-card:hover { border-color: var(--dsw-alias-border-l2, #ffffff24); }
.vibe-mod-card[data-active='true'] {
  border-color: var(--dsw-alias-brand-primary, #4d6bfe);
  background: var(--dsw-alias-bg-layer-2, #2a2a2c);
}
.vibe-mod-id { font-size: 13px; line-height: 18px; font-weight: 500; color: var(--dsw-alias-label-primary, #f9fafb); }
.vibe-mod-when { font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary, #cfd3d8); overflow-wrap: anywhere; }
.vibe-mod-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.vibe-mod-badge {
  padding: 0 6px;
  border-radius: 999px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  font-size: 11px;
  line-height: 16px;
  color: var(--dsw-alias-label-caption, #81858c);
}
.vibe-mod-badge[data-badge='stub'] { color: var(--dsw-alias-label-warning, #d9a04a); }
.vibe-mod-deps { font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-caption, #81858c); }
/* v0.23.6：功能图页的纵向布局 = 可滚看板 + 底部固定详情卡（卡片是滚动层之外的兄弟节点）。 */
.vibe-mod-shell {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}
.vibe-mod-dock {
  box-sizing: border-box;
  flex: 0 0 auto;
  padding: 10px clamp(20px, 4vw, 48px) 16px;
  border-top: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
}
.vibe-mod-shell > .vibe-root { padding-bottom: 24px; }
.vibe-mod-detail {
  margin-top: 12px;
  padding: 12px 14px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, #232324);
}
.vibe-mod-dock .vibe-mod-detail { margin-top: 0; }
.vibe-mod-detail[data-collapsed='true'] { padding-top: 10px; padding-bottom: 10px; }
.vibe-mod-detail-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.vibe-mod-detail[data-collapsed='true'] .vibe-mod-detail-head { align-items: center; }
.vibe-mod-detail-head-main {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.vibe-mod-detail-toggle {
  box-sizing: border-box;
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  cursor: pointer;
  transition: background var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1)),
    color var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1));
}
@media (hover: hover) {
  .vibe-mod-detail-toggle:hover {
    background: var(--dsw-alias-interactive-bg-hover, #ffffff14);
    color: var(--dsw-alias-label-primary, #f9fafb);
  }
}
.vibe-mod-detail-toggle:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #7aaaff));
  outline-offset: 2px;
}
.vibe-mod-detail-body {
  max-height: 30vh;
  margin-top: 10px;
  overflow: hidden auto;
  scrollbar-width: thin;
  scrollbar-color: var(--dsw-alias-scrollbar-bg-l2, #545557) transparent;
}
.vibe-mod-detail-body::-webkit-scrollbar { width: 5px; height: 5px; }
.vibe-mod-detail-body::-webkit-scrollbar-thumb { border-radius: 999px; background: var(--dsw-alias-scrollbar-bg-l2, #545557); }
.vibe-mod-detail-body::-webkit-scrollbar-thumb:hover { background: var(--dsw-alias-scrollbar-hover-l2, #65676b); }
.vibe-mod-detail-body::-webkit-scrollbar-track { background: transparent; }
/* ---------- 工作台主页（R-70 / 提案 0066）：跨项目待办 + 运行中会话 + 全部项目 ---------- */
/* 稿子 .vibe-studio/sketch/vibe-studio-workbench.html 的设计宽度是 1280（标注 a-4）：
   只放宽工作台这一页，其他 .vibe-page 仍是 960，别把设置页 / 任务页一起拉宽。
   v0.62.1：这一页同时是**尺寸容器**。宿主把插件页放进宽度可调的面板里，而 @media 量的是
   整个窗口——面板被拖窄时窗口没变，原来永远不会走到「堆叠」那一步，左栏被压到几十像素、
   待办行折成两行（用户截图）。container-type 让下面的 @container 按**页面自身宽度**判断。 */
.vibe-page.vibe-wb { max-width: 1280px; container-type: inline-size; }
.vibe-wb-main {
  display: grid;
  /* v0.62.1：待办列 400 → 440（用户「稍微加宽待办的模块长度」）。440 只在放得下两栏时生效：
     容器 ≤ 900 会走下面的堆叠，那时待办吃满一列，比 440 更宽。 */
  grid-template-columns: minmax(0, 1fr) 440px;
  grid-template-areas: "rail todos";
  align-items: start;
  gap: 24px;
  margin-top: 16px;
}
.vibe-wb-col--todos { grid-area: todos; min-width: 0; }
.vibe-wb-col--rail { grid-area: rail; display: flex; flex-direction: column; gap: 24px; min-width: 0; }
@media (max-width: 1023px) {
  .vibe-wb-main { grid-template-columns: minmax(0, 1fr); grid-template-areas: "todos" "rail"; }
}
/* v0.62.1：面板窄于 900 → 待办在上（吃满一列）、正在运行 / 全部项目在下。
   两栏在 900 以下时左栏只剩几十像素（截图里左栏被裁就是这个），堆叠后两栏都是完整宽度。 */
@container (max-width: 900px) {
  .vibe-wb-main { grid-template-columns: minmax(0, 1fr); grid-template-areas: "todos" "rail"; }
}
.vibe-wb-block { min-width: 0; }
.vibe-wb-block-head { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
.vibe-wb-block-actions { margin-left: auto; display: flex; align-items: center; gap: 8px; }
.vibe-wb-count {
  color: var(--dsw-alias-label-caption, #8b8f96);
  font-size: 11px;
  line-height: 16px;
}
.vibe-wb-group { margin-top: 12px; }
.vibe-wb-group-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 4px;
  color: var(--dsw-alias-label-caption, #8b8f96);
  font-size: 11px;
  line-height: 16px;
  font-weight: 500;
}
.vibe-wb-rows {
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-2, #202124);
  overflow: hidden;
}
.vibe-wb-rows > li + li { border-top: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f); }
.vibe-wb-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 12px;
  /* 行内文字（尤其 .vibe-wb-row-title）不写 font-size，靠继承正文档 13/20。
     页根带 .vibe-root 才有这个基数；这里再钉一遍，宿主换了外层字号也不会把行标题放大（a-4）。 */
  font-size: 13px;
  line-height: 20px;
}
.vibe-wb-row--button {
  width: 100%;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.16s ease;
}
@media (hover: hover) {
  .vibe-wb-row--button:hover { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); }
}
.vibe-wb-row--button:active { background: var(--dsw-alias-interactive-bg-active, #ffffff24); }
.vibe-wb-row--button:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, #7aaaff);
  outline-offset: -2px;
}
/* v0.58.0（R-74 / 提案 0070）：待办行的标题区本身就是「打开任务详情」的按钮。
   行容器不再给左右内边距，改由按钮吃满（点行即开详情）；快动作按钮与它并列、不嵌套。
   v0.62.1（用户反馈「每一个待办都只显示一行，不要第二行」）：这一行**钉死一行**——
   标题（过长省略）/ 项目名 / 快动作按钮三项并排。原来 .vibe-wb-row（flex-wrap: wrap）
   和 .vibe-wb-row-main（也是 wrap）两层都会折行，400px 待办列里按钮和项目名各折一行，
   于是同一个列表里能同时看到「标题+项目名 / 按钮」和「标题 / 项目名+按钮」两种折法。 */
.vibe-wb-row--todo { padding-left: 0; padding-right: 8px; gap: 8px; flex-wrap: nowrap; }
/* 快动作按钮不参与收缩（不换行、不压字），宽度不够时让标题与项目名去省略。 */
.vibe-wb-row--todo > .vibe-btn { flex: 0 0 auto; white-space: nowrap; }
.vibe-wb-row-main {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  flex: 1 1 auto;
  flex-wrap: nowrap;
  gap: 8px;
  min-width: 0;
  padding: 8px 12px;
  border: 0;
  border-radius: var(--dsw-radius-md, 12px);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.16s ease;
}
@media (hover: hover) {
  .vibe-wb-row-main:hover { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); }
}
.vibe-wb-row-main:active { background: var(--dsw-alias-interactive-bg-active, #ffffff24); }
.vibe-wb-row-main:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, #7aaaff);
  outline-offset: -2px;
}
.vibe-wb-row--quiet { color: var(--dsw-alias-label-secondary, #b6bcc5); }
.vibe-wb-row-title {
  flex: 1 1 160px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* v0.62.1：项目名也允许被压缩 + 省略号——它和标题同处一行，空间不够时先由这两段文字让位，
   快动作按钮保持完整（窄左栏里的会话 / 项目行同样受益：名字不再顶出容器）。 */
.vibe-wb-row-project {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--dsw-alias-label-caption, #8b8f96);
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
}
.vibe-wb-row-time {
  color: var(--dsw-alias-label-caption, #8b8f96);
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
}
.vibe-wb-row-path {
  flex: 1 1 100%;
  color: var(--dsw-alias-label-caption, #8b8f96);
  font-size: 11px;
  line-height: 16px;
  overflow-wrap: anywhere;
}
.vibe-wb-go {
  margin-left: auto;
  color: var(--dsw-alias-label-secondary, #b6bcc5);
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
}
@media (hover: hover) {
  .vibe-wb-row--button:hover .vibe-wb-go { color: var(--dsw-alias-label-primary, #f1f2f4); }
}
/* v0.67.0（R-80 / 提案 0076）：行首状态点沿用 DSH 官方会话列表语义——
   ongoing 是旋转环（label-tertiary），warning / done / error / idle 是实心点；
   颜色只消费宿主令牌并带 fallback，不写死主题色（D22 / INV-4）。 */
.vibe-wb-state {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 14px;
  height: 14px;
  color: var(--dsw-alias-label-tertiary, #8b8f96);
}
.vibe-wb-state[data-state='warning'] { color: var(--dsw-alias-state-warn-primary, #f5b83d); }
.vibe-wb-state[data-state='done'] { color: var(--dsw-alias-state-success-primary, #4ed17e); }
.vibe-wb-state[data-state='error'] { color: var(--dsw-alias-state-error-primary, #f06a6a); }
.vibe-wb-state[data-state='idle'] { color: var(--dsw-alias-state-idle-primary, #8b8f96); }
.vibe-wb-state-core {
  display: block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
/* 运行中不用实心点，跟官方一样是一圈「呼吸」的旋转环。 */
.vibe-wb-state[data-state='ongoing'] .vibe-wb-state-core {
  width: 10px;
  height: 10px;
  background: transparent;
  border: 1.5px solid currentColor;
  border-right-color: transparent;
  animation: vibe-wb-state-spin 1.5s linear infinite;
}
@keyframes vibe-wb-state-spin { to { transform: rotate(360deg); } }
/* 时间线进度条：与官方 timeline 的 Progress 同款分段（done 绿 / active 蓝 / pending 底色 / blocked 斜纹），
   夹在会话名与项目名之间；没有时间线时 DOM 里根本没有这个元素（R-80）。 */
.vibe-wb-progress {
  display: flex;
  flex: 0 1 clamp(56px, 22%, 112px);
  min-width: 56px;
  height: 6px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-1, #17181a);
  overflow: hidden;
  isolation: isolate;
}
.vibe-wb-progress > span {
  display: block;
  flex: none;
  height: 100%;
  transition: width 320ms cubic-bezier(0.2, 0.8, 0.2, 1);
}
.vibe-wb-progress > [data-part='done'] { background: var(--dsw-alias-state-success-primary, #4ed17e); }
.vibe-wb-progress > [data-part='active'] {
  background: var(--dsw-alias-state-business-primary, var(--dsw-alias-link, #7aaaff));
}
.vibe-wb-progress > [data-part='pending'] { background: var(--dsw-alias-bg-base, #121316); }
.vibe-wb-progress > [data-part='blocked'] {
  background: repeating-linear-gradient(
    135deg,
    color-mix(in srgb, var(--dsw-alias-label-secondary, #b6bcc5) 22%, var(--dsw-alias-bg-base, #121316)) 0 3px,
    var(--dsw-alias-bg-base, #121316) 3px 6px
  );
}
.vibe-wb-progress-fill { background: var(--dsw-alias-link, #7aaaff); }
.vibe-wb-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  color: var(--dsw-alias-label-caption, #8b8f96);
}
.vibe-wb-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  height: 36px;
  margin-top: 12px;
  padding: 0 12px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-secondary, #b6bcc5);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease;
}
@media (hover: hover) {
  .vibe-wb-toggle:hover { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); color: var(--dsw-alias-label-primary, #f1f2f4); }
}
.vibe-wb-toggle:active { background: var(--dsw-alias-interactive-bg-active, #ffffff24); }
.vibe-wb-toggle:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, #7aaaff);
  outline-offset: 2px;
}
.vibe-wb-toggle-hint { display: inline-flex; align-items: center; gap: 4px; color: var(--dsw-alias-label-caption, #8b8f96); font-size: 11px; }
/* ---------- 拖动态（R-85 / 提案 0081，稿子 vibe-studio-workbench--task-drag.html） ----------
   ① 拖动中的项目行：整行变淡 + 虚线内框 + grabbing（行高不变，列表不抖）；
   ② 待办块在拖动期间换成居中投放区（A1「替换」）：板内容整块不渲染，投放区在流内用 min-height 撑住，
      松手取消后板原样回来。指针进入待办区 → 虚线变实线 + 底色加深。
   颜色全走宿主令牌（D22），底色用带透明度的 currentColor 近似稿子的 #ffffff05 / #7aaaff14。 */
.vibe-wb-row--project[data-dragging='true'] {
  opacity: 0.55;
  box-shadow: inset 0 0 0 1px var(--dsw-alias-link, #7aaaff);
  cursor: grabbing;
}
/* 拖动中徽标：只是提示「这一行正在被拖」，不改行高（.vibe-badge 自带 18px 高度）。 */
.vibe-wb-drag-badge {
  background: color-mix(in srgb, var(--dsw-alias-link, #7aaaff) 22%, transparent);
  color: var(--dsw-alias-link, #7aaaff);
}
.vibe-wb-dropzone {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 360px;
  margin-top: 12px;
  padding: 24px;
  border: 1px dashed var(--dsw-alias-link, #7aaaff);
  border-radius: var(--dsw-radius-l, 12px);
  background: color-mix(in srgb, var(--dsw-alias-link, #7aaaff) 6%, transparent);
  color: var(--dsw-alias-link, #7aaaff);
  text-align: center;
  transition: background 160ms ease, border-color 160ms ease;
}
.vibe-wb-dropzone[data-vibe-wb-dropzone='over'] {
  border-style: solid;
  background: color-mix(in srgb, var(--dsw-alias-link, #7aaaff) 14%, transparent);
}
.vibe-wb-dropzone-illustration { width: 96px; height: 72px; }
.vibe-wb-dropzone-title {
  margin: 0;
  color: var(--dsw-alias-label-primary, #f1f2f4);
  font-size: 15px;
  line-height: 22px;
  font-weight: 500;
}
.vibe-wb-dropzone-desc {
  margin: 0;
  color: var(--dsw-alias-label-secondary, #b6bcc5);
  font-size: 13px;
  line-height: 20px;
}
.vibe-wb-dropzone-project { color: var(--dsw-alias-label-primary, #f1f2f4); font-weight: 500; }
.vibe-wb-dropzone-hint {
  margin: 4px 0 0;
  color: var(--dsw-alias-label-caption, #8b8f96);
  font-size: 11px;
  line-height: 16px;
}
.vibe-wb-field { display: grid; gap: 4px; margin-top: 12px; }
.vibe-wb-textarea {
  height: auto;
  min-height: 96px;
  padding: 8px;
  resize: vertical;
  font: inherit;
}
.vibe-wb-dialog-foot { display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; }

/* 弹层壳（新建 / 项目详情 / 设置 / 功能图共用；状态页稿见 .vibe-studio/sketch/） */
.vibe-overlay {
  position: fixed;
  inset: 0;
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}
.vibe-overlay-scrim { position: absolute; inset: 0; background: #000000a6; }
.vibe-overlay-card {
  position: relative;
  width: 880px;
  max-width: 100%;
  max-height: 100%;
  overflow: auto;
  padding: 16px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-xl, 20px);
  background: var(--dsw-alias-settings-card-fill, #2c2c2e);
  color: var(--dsw-alias-label-primary, #f1f2f4);
  box-shadow: 0 24px 64px #00000080;
}
.vibe-overlay-card--narrow { width: 560px; }
.vibe-overlay-card--page { width: 960px; }
/* v0.55.0（R-71 / 提案 0067）：看板档——定宽定高，卡片自己当纵向 flex 容器，
   内容区（.vibe-root）吃满剩余高度；抽屉的绝对定位基准也是这张卡片。 */
.vibe-overlay-card--board {
  display: flex;
  flex-direction: column;
  width: min(1280px, 100%);
  height: min(86vh, 100%);
  max-height: 100%;
  overflow: hidden;
}
/* v0.58.0（R-74 / 提案 0070）：单条任务详情档——高度定死，内容区（.vibe-root）当唯一滚动容器。
   详情本体是看板抽屉那个组件（TaskDetail），复位规则在 tasks 样式块（.vibe-overlay-card--detail .vibe-task-drawer）。 */
.vibe-overlay-card--detail {
  display: flex;
  flex-direction: column;
  width: min(640px, 100%);
  height: min(86vh, 100%);
  max-height: 100%;
  overflow: hidden;
}
.vibe-overlay-head { display: flex; align-items: center; gap: 8px; }
.vibe-overlay-head .vibe-section-title { margin: 0; }
.vibe-overlay-head .vibe-btn { margin-left: auto; }
.vibe-overlay-body { margin-top: 8px; }
.vibe-toast {
  position: fixed;
  left: 50%;
  bottom: 24px;
  z-index: 60;
  transform: translateX(-50%);
  padding: 8px 16px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: 999px;
  background: rgba(32, 33, 36, 0.96);
  color: var(--dsw-alias-label-primary, #f1f2f4);
  font-size: 13px;
  line-height: 20px;
  box-shadow: 0 8px 24px #00000080;
}
@media (prefers-reduced-motion: reduce) {
  .vibe-wb-row--button, .vibe-wb-row-main, .vibe-wb-toggle { transition: none; }
  .vibe-wb-state[data-state='ongoing'] .vibe-wb-state-core { animation: none; }
  .vibe-wb-progress > span { transition: none; }
  .vibe-toast { transition: none; }
}

`

registerStyleBlock('projects', PROJECTS_STYLES)
