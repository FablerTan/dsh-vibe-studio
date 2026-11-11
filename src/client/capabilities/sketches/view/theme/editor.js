/**
 * dsh-vibe-studio — client View：sketches 样式块 · EDITOR 段
 *
 * 本文件只是 `theme.js` 里那条样式串的一段（按视觉区域拆，**不改内容**）：
 * 拼接顺序见 `theme.js` 的 SKETCHES_STYLES，逐字节等于拆分前的单串。
 * 纪律同 theme.js：类名 `vibe-sk-*`、颜色全部走宿主令牌并带 fallback（INV-4 / D22 / D27）。
 */

const SKETCHES_STYLE_EDITOR = `
/* ================= 编辑器页壳 ================= */
.vibe-sk-editor {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  gap: 10px;
}
/* 顶栏（R-49 / 提案 0044）：左「项目 · 草图」切换器 + 右四个动作（复制 / 保存 / 预览 / ⋯）+ 两个下拉 */
.vibe-sk-topbar {
  position: relative;
  z-index: 30;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 0 10px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
}
.vibe-sk-menuhost { position: relative; display: inline-flex; }
.vibe-sk-menuhost--switcher { flex: 1 1 220px; min-width: 0; }
.vibe-sk-switcher {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
  min-width: 0;
  max-width: 100%;
  padding: 3px 8px;
  border: 0.5px solid transparent;
  border-radius: var(--dsw-radius-md, 12px);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
@media (hover: hover) {
  .vibe-sk-switcher:hover { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); }
}
.vibe-sk-switcher[data-active="true"] {
  border-color: var(--dsw-alias-border-l2, #ffffff1f);
  background: var(--dsw-alias-bg-layer-1, #232324);
}
.vibe-sk-switcher-title {
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  min-width: 0;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
}
.vibe-sk-switcher-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.vibe-sk-switcher-caret { flex: 0 0 auto; color: var(--dsw-alias-label-tertiary, #adb2b8); font-size: 10px; line-height: 20px; }
.vibe-sk-switcher-sub {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  color: var(--dsw-alias-label-caption, #81858c);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 11px;
  line-height: 16px;
}
.vibe-sk-unsaved { color: var(--dsw-alias-state-warn-secondary, #f7ad31); }
.vibe-sk-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.vibe-sk-toolbar .vibe-sk-btn { min-height: 28px; padding: 3px 12px; font-size: 12px; }

/* 下拉菜单 */
.vibe-sk-menu {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  z-index: 60;
  display: flex;
  flex-direction: column;
  gap: 1px;
  box-sizing: border-box;
  min-width: 220px;
  max-width: 360px;
  max-height: 360px;
  overflow-y: auto;
  padding: 6px;
  border: 0.5px solid var(--dsw-alias-border-l2, #ffffff1f);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  box-shadow: 0 8px 24px #00000059;
}
.vibe-sk-menu[data-vibe-sk-menu="more"] { left: auto; right: 0; }
.vibe-sk-menu-caption {
  padding: 4px 8px 2px;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 16px;
}
.vibe-sk-menu-note { padding: 2px 8px 4px; color: var(--dsw-alias-label-caption, #81858c); font-size: 11px; line-height: 16px; }
.vibe-sk-menu-item {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  padding: 6px 8px;
  border: 0;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-secondary, #cdd1d6);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  text-align: left;
  cursor: pointer;
}
@media (hover: hover) {
  .vibe-sk-menu-item:hover:not(:disabled) {
    background: var(--dsw-alias-interactive-bg-hover, #ffffff14);
    color: var(--dsw-alias-label-primary, #f9fafb);
  }
}
.vibe-sk-menu-item:disabled { opacity: 0.42; cursor: not-allowed; }
.vibe-sk-menu-item[data-active="true"] { background: var(--dsw-alias-bg-layer-3, #353638); color: var(--dsw-alias-label-primary, #f9fafb); }
.vibe-sk-menu-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.vibe-sk-menu-meta {
  flex: 0 0 auto;
  color: var(--dsw-alias-label-caption, #81858c);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 10px;
}
.vibe-sk-menu-sep { height: 0.5px; margin: 4px 2px; background: var(--dsw-alias-border-l1, #ffffff0f); }
/* 未保存时的就地确认块（R-51 / 提案 0046）：换草图 / 换项目前先问一句 */
.vibe-sk-menu-confirm {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 2px 2px 6px;
  padding: 8px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warn-secondary, #f7ad31) 42%, transparent);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-1, #232324);
}
.vibe-sk-menu-confirm-title { color: var(--dsw-alias-label-primary, #f9fafb); font-size: 12px; font-weight: 500; line-height: 18px; }
.vibe-sk-menu-confirm-body { color: var(--dsw-alias-label-caption, #81858c); font-size: 11px; line-height: 16px; }
.vibe-sk-menu-confirm-actions { display: flex; justify-content: flex-end; gap: 6px; padding-top: 2px; }

/* 还没选项目时的项目选择列表（清单页） */
.vibe-sk-projects { display: flex; flex-direction: column; gap: 6px; }
.vibe-sk-project-row {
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
  .vibe-sk-project-row:hover { border-color: var(--dsw-alias-border-l4, #fff3); }
}
.vibe-sk-project-main { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1 1 auto; }
.vibe-sk-project-name { overflow: hidden; font-size: 13px; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.vibe-sk-project-path {
  overflow: hidden;
  color: var(--dsw-alias-label-caption, #81858c);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-sk-project-meta { flex: 0 0 auto; color: var(--dsw-alias-label-caption, #81858c); font-size: 11px; }

/* 横幅 */
.vibe-sk-banners { display: flex; flex-direction: column; gap: 8px; }
.vibe-sk-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, #232324);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 12px;
  line-height: 18px;
}
.vibe-sk-banner[data-tone="warn"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 40%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 9%, transparent);
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.vibe-sk-banner[data-tone="info"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 40%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 9%, transparent);
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.vibe-sk-banner-main { display: flex; flex-direction: column; gap: 2px; flex: 1 1 240px; min-width: 0; }
.vibe-sk-banner-title { color: var(--dsw-alias-label-primary, #f9fafb); font-size: 12px; font-weight: 500; }
.vibe-sk-banner-actions { display: flex; flex-wrap: wrap; gap: 6px; }
.vibe-sk-diff {
  display: flex;
  flex-direction: column;
  gap: 1px;
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 11px;
  line-height: 16px;
}
.vibe-sk-diff-row { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* 操作提示（保存结果 / 拖动结果 / 校验原因）：浮在编辑器底部居中，2.6s 后由编辑会话移除。
   绝对定位 + pointer-events:none —— 不参与三栏排版（不挤压画布），也永远不挡拖拽与点击。 */
.vibe-sk-toast {
  position: absolute;
  left: 50%;
  bottom: 14px;
  z-index: 60;
  box-sizing: border-box;
  max-width: min(560px, calc(100% - 40px));
  padding: 7px 14px;
  border: 0.5px solid var(--dsw-alias-border-l2, #ffffff24);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-3, #353638);
  box-shadow: 0 8px 24px var(--dsw-alias-bg-mask, #0f111580);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 12px;
  line-height: 18px;
  text-align: center;
  pointer-events: none;
  transform: translateX(-50%);
  animation: vibe-sk-toast-in 140ms ease-out;
}
@keyframes vibe-sk-toast-in {
  from { opacity: 0; transform: translate(-50%, 6px); }
  to { opacity: 1; transform: translate(-50%, 0); }
}
@media (prefers-reduced-motion: reduce) {
  .vibe-sk-toast { animation: none; }
}

/* 三栏 */
.vibe-sk-main {
  display: grid;
  grid-template-columns: 244px minmax(0, 1fr) 316px;
  gap: 10px;
  flex: 1 1 auto;
  min-height: 0;
}
.vibe-sk-col {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  min-height: 0;
  overflow: hidden auto;
  padding: 8px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-lg, 16px);
  background: var(--dsw-alias-bg-layer-1, #232324);
}
.vibe-sk-col--left { gap: 10px; }
.vibe-sk-col--right { padding: 10px; }
/* 左栏页签（R-48 / 提案 0043）：画面 / 元素树 / 组件库三选一，同一时刻只渲染一组内容。
   页签条固定高、内容区独立滚动，避免三段互相挤压。 */
.vibe-sk-tabwrap { display: flex; flex-direction: column; gap: 8px; flex: 1 1 auto; min-height: 0; }
.vibe-sk-tabs {
  display: flex;
  gap: 2px;
  flex: 0 0 auto;
  padding: 2px;
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-2, #2c2c2e);
}
.vibe-sk-tab {
  flex: 1 1 auto;
  min-width: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 26px;
  padding: 0 6px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #c7c9cd);
  font: inherit;
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
  cursor: pointer;
}
.vibe-sk-tab[data-active="true"] {
  background: var(--dsw-alias-bg-layer-1, #232324);
  color: var(--dsw-alias-label-primary, #f9fafb);
  box-shadow: 0 1px 2px var(--dsw-alias-bg-mask, #0f111580);
}
.vibe-sk-tab-count {
  flex: 0 0 auto;
  min-width: 14px;
  padding: 0 4px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 20%, transparent);
  color: var(--dsw-alias-label-secondary, #c7c9cd);
  font-size: 9px;
  line-height: 14px;
  text-align: center;
}
.vibe-sk-tab-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.vibe-sk-tabbody { flex: 1 1 auto; min-height: 0; overflow: hidden auto; }
/* 检查器：hint 主入口（R-46 / 提案 0041）—— 放在第一屏，其余字段收进默认折叠的分组 */
.vibe-sk-hint-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px;
  border: 0.5px solid var(--dsw-alias-border-l2, #ffffff1f);
  border-radius: var(--dsw-radius-md, 12px);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 6%, transparent);
}
.vibe-sk-hint-title {
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 11px;
  font-weight: 600;
  line-height: 16px;
}
.vibe-sk-hint-foot { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.vibe-sk-hint-note { color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; line-height: 14px; }
/* 折叠分组：原生 details，默认收起；标题常驻 + 字段数徽标 */
.vibe-sk-fold {
  border-top: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  padding-top: 6px;
}
.vibe-sk-fold-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 2px 0;
  color: var(--dsw-alias-label-secondary, #c7c9cd);
  font-size: 11px;
  line-height: 16px;
  cursor: pointer;
  list-style: none;
}
.vibe-sk-fold-head::-webkit-details-marker { display: none; }
.vibe-sk-fold-head::before { content: '▸'; color: var(--dsw-alias-label-caption, #81858c); font-size: 9px; }
.vibe-sk-fold[open] > .vibe-sk-fold-head::before { content: '▾'; }
.vibe-sk-fold-title { flex: 1 1 auto; min-width: 0; }
.vibe-sk-fold-count {
  flex: 0 0 auto;
  min-width: 14px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2, #2c2c2e);
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 9px;
  line-height: 14px;
  text-align: center;
}
.vibe-sk-fold-body { display: flex; flex-direction: column; gap: 4px; padding-top: 4px; }
.vibe-sk-sec { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.vibe-sk-sec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.05em;
  line-height: 16px;
  text-transform: uppercase;
}
.vibe-sk-sec-hint { color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; line-height: 15px; }
.vibe-sk-mini {
  height: 20px;
  padding: 0 6px;
  border: 0.5px solid var(--dsw-alias-border-l3, #ffffff29);
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font: inherit;
  font-size: 10px;
  line-height: 16px;
  cursor: pointer;
}
@media (hover: hover) {
  .vibe-sk-mini:hover { color: var(--dsw-alias-label-primary, #f9fafb); }
}

/* 画面列表 */
.vibe-sk-screens { display: flex; flex-direction: column; gap: 2px; }
.vibe-sk-screen-btn {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 4px 6px;
  border: 0.5px solid transparent;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: inherit;
  font-size: 11px;
  line-height: 16px;
  text-align: left;
  cursor: pointer;
}
@media (hover: hover) {
  .vibe-sk-screen-btn:hover { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); }
}
.vibe-sk-screen-btn[data-active="true"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 32%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 12%, transparent);
}
.vibe-sk-screen-type {
  flex: 0 0 auto;
  padding: 0 4px;
  border-radius: var(--dsw-radius-xs, 4px);
  background: var(--dsw-alias-bg-layer-3, #353638);
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 9px;
  line-height: 14px;
}
.vibe-sk-screen-title { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.vibe-sk-screen-id {
  flex: 0 0 auto;
  overflow: hidden;
  max-width: 78px;
  color: var(--dsw-alias-label-caption, #81858c);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 9px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-sk-screen-star { flex: 0 0 auto; color: var(--dsw-alias-state-business-primary, #7aaaff); font-size: 10px; }

/* 元素树 */
.vibe-sk-tree { display: flex; flex-direction: column; gap: 1px; }
.vibe-sk-tree-row {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  padding: 2px 4px;
  border: 0.5px solid transparent;
  border-radius: var(--dsw-radius-xs, 4px);
  background: transparent;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font: inherit;
  font-size: 11px;
  line-height: 16px;
  text-align: left;
  cursor: pointer;
}
@media (hover: hover) {
  .vibe-sk-tree-row:hover { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); }
}
.vibe-sk-tree-row[data-active="true"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 34%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 13%, transparent);
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.vibe-sk-tree-role {
  flex: 0 0 auto;
  color: var(--dsw-alias-label-caption, #81858c);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 9px;
}
.vibe-sk-tree-label { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* 组件库 chips */
.vibe-sk-palette { display: flex; flex-direction: column; gap: 8px; }
.vibe-sk-pal-group { display: flex; flex-direction: column; gap: 3px; }
.vibe-sk-pal-group-title { color: var(--dsw-alias-label-caption, #81858c); font-size: 9px; line-height: 14px; }
.vibe-sk-chips { display: flex; flex-wrap: wrap; gap: 4px; }
.vibe-sk-chip {
  box-sizing: border-box;
  padding: 1px 6px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-xs, 4px);
  background: var(--dsw-alias-bg-layer-2, #2c2c2e);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 10px;
  line-height: 16px;
  cursor: grab;
  user-select: none;
}
@media (hover: hover) {
  .vibe-sk-chip:hover {
    border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 45%, transparent);
    color: var(--dsw-alias-label-primary, #f9fafb);
  }
}

/* 中列：工作条 + 画布 + 问题面板 */
.vibe-sk-work { display: flex; flex-direction: column; gap: 8px; min-width: 0; min-height: 0; }
.vibe-sk-workbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 4px 10px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, #232324);
  font-size: 11px;
  line-height: 16px;
}
.vibe-sk-crumbs { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; min-width: 0; }
.vibe-sk-crumb {
  max-width: 190px;
  overflow: hidden;
  padding: 1px 7px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-xs, 4px);
  background: transparent;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font: inherit;
  font-size: 11px;
  line-height: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}
.vibe-sk-crumb[data-active="true"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 34%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 12%, transparent);
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.vibe-sk-workhint {
  margin-left: auto;
  overflow: hidden;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
`
