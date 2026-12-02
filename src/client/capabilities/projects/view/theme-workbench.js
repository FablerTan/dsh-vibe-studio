/**
 * dsh-vibe-studio — client View：projects 样式块 · 项目工作台（R-28 / 提案 0066）
 *
 * 工作台详情页的区块标题、状态块、插件事实、技能区块、MCP 区块，以及设置弹层的 Tab 壳与模块详情卡。
 */
const PROJECTS_WORKBENCH_STYLES = `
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
  color: var(--vibe-text-tertiary);
  font-size: 13px;
  line-height: 20px;
}
.vibe-ws-block {
  box-sizing: border-box;
  min-width: 0;
  padding: 14px 16px;
  border: 0.5px solid var(--vibe-border-subtle);
  border-radius: var(--vibe-radius-lg);
  background: var(--vibe-surface-1);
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
.vibe-ws-row-key { color: var(--vibe-text-tertiary); white-space: nowrap; }
.vibe-ws-row-value {
  min-width: 0;
  overflow-wrap: anywhere;
  color: var(--vibe-text-primary);
}
.vibe-ws-list { display: flex; flex-direction: column; gap: 4px; margin: 0; padding-left: 16px; }
.vibe-ws-risk-text { margin-left: 6px; }
.vibe-ws-empty {
  margin-top: 10px;
  color: var(--vibe-text-tertiary);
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
  border-top: 0.5px dashed var(--vibe-border-strong);
  color: var(--vibe-text-tertiary);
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
  border-radius: var(--vibe-radius-md);
  background: var(--vibe-surface-1);
}
.vibe-ws-tab {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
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
  transition: color var(--vibe-duration) var(--vibe-ease),
    background var(--vibe-duration) var(--vibe-ease);
}
@media (hover: hover) {
  .vibe-ws-tab:hover[data-active="false"] { color: var(--vibe-text-primary); }
}
.vibe-ws-tab[data-active="true"] {
  background: var(--vibe-surface-3);
  box-shadow: inset 0 0 0 0.5px var(--vibe-border-strong);
  color: var(--vibe-text-primary);
  cursor: default;
}
.vibe-ws-tab:focus-visible {
  outline: var(--vibe-focus-ring-width) solid var(--vibe-focus-ring);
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
  border: 0.5px solid var(--vibe-border-subtle);
  border-radius: var(--vibe-radius-md);
  background: var(--vibe-surface-1);
  font-size: 12px;
  line-height: 18px;
}
.vibe-mod-summary-main { color: var(--vibe-text-primary); font-weight: 500; }
.vibe-mod-summary-coverage { color: var(--vibe-text-secondary); }
.vibe-mod-summary-fresh { color: var(--vibe-text-caption); }
.vibe-mod-summary-fresh[data-vibe-modules-stale='true'] { color: var(--vibe-warn-label); }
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
  color: var(--vibe-text-caption);
  text-transform: none;
}
.vibe-mod-cap { display: flex; flex-direction: column; gap: 6px; }
.vibe-mod-cap-title {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  font-weight: 500;
  color: var(--vibe-text-secondary);
}
.vibe-mod-cards { display: flex; flex-direction: column; gap: 6px; }
.vibe-mod-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  text-align: left;
  border: 0.5px solid var(--vibe-border-subtle);
  border-radius: var(--vibe-radius-md);
  background: var(--vibe-surface-1);
  color: inherit;
  cursor: pointer;
}
.vibe-mod-card:hover { border-color: var(--vibe-border-default); }
.vibe-mod-card[data-active='true'] {
  border-color: var(--vibe-brand);
  background: var(--vibe-surface-2);
}
.vibe-mod-id { font-size: 13px; line-height: 18px; font-weight: 500; color: var(--vibe-text-primary); }
.vibe-mod-when { font-size: 12px; line-height: 18px; color: var(--vibe-text-secondary); overflow-wrap: anywhere; }
.vibe-mod-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.vibe-mod-badge {
  padding: 0 6px;
  border-radius: var(--vibe-radius-pill);
  border: 0.5px solid var(--vibe-border-subtle);
  font-size: 11px;
  line-height: 16px;
  color: var(--vibe-text-caption);
}
.vibe-mod-badge[data-badge='stub'] { color: var(--vibe-warn-label); }
.vibe-mod-deps { font-size: 11px; line-height: 16px; color: var(--vibe-text-caption); }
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
  border-top: 0.5px solid var(--vibe-border-subtle);
}
.vibe-mod-shell > .vibe-root { padding-bottom: 24px; }
.vibe-mod-detail {
  margin-top: 12px;
  padding: 12px 14px;
  border: 0.5px solid var(--vibe-border-subtle);
  border-radius: var(--vibe-radius-md);
  background: var(--vibe-surface-1);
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
  border-radius: var(--vibe-radius-sm);
  background: transparent;
  color: var(--vibe-text-tertiary);
  cursor: pointer;
  transition: background var(--vibe-duration) var(--vibe-ease),
    color var(--vibe-duration) var(--vibe-ease);
}
@media (hover: hover) {
  .vibe-mod-detail-toggle:hover {
    background: var(--vibe-bg-hover);
    color: var(--vibe-text-primary);
  }
}
.vibe-mod-detail-toggle:focus-visible {
  outline: var(--vibe-focus-ring-width) solid var(--vibe-focus-ring);
  outline-offset: 2px;
}
.vibe-mod-detail-body {
  max-height: 30vh;
  margin-top: 10px;
  overflow: hidden auto;
  scrollbar-width: thin;
  scrollbar-color: var(--vibe-scrollbar-thumb) transparent;
}
.vibe-mod-detail-body:::-webkit-scrollbar { width: var(--vibe-scrollbar-size); height: var(--vibe-scrollbar-size); }
.vibe-mod-detail-body::-webkit-scrollbar-thumb { border-radius: var(--vibe-radius-pill); background: var(--vibe-scrollbar-thumb); }
.vibe-mod-detail-body::-webkit-scrollbar-thumb:hover { background: var(--vibe-scrollbar-hover); }
.vibe-mod-detail-body::-webkit-scrollbar-track { background: transparent; }
`
