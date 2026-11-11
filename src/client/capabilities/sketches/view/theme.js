/**
 * dsh-vibe-studio — client View：sketches 能力专属样式块
 *
 * 只放「示意图」能力自己的分节（清单 / 编辑器三栏 / 投影画布 / 六型画面外壳 / role 视觉 /
 * 拖拽指示线 / 预览弹层 / 检查器表单 / 问题面板 / 导入对话框 / 帮助弹窗），经
 * `registerStyleBlock('sketches', …)` 追加进 kernel 那个唯一的样式标签。
 *
 * 纪律（INV-4 / D22 / D27）：
 * - 类名统一 `vibe-sk-*`；颜色 / 圆角 / 字体全部消费宿主 `--dsw-*` / `--dsh-*` 令牌并带 fallback，
 *   不写无 fallback 的写死颜色，不引第三方 CSS / 图标包；
 * - 这是深色宿主里的「画布」：用 layer-1/2/3 + border + label 令牌，不整片白底；
 * - 画布元素的视觉只用 0.5~1px 描边 + 令牌色，保持「示意图」的克制感，字号略小于面板正文；
 * - 拖动期间屏蔽文字选中：`data-sketch-drag="1"` 挂在画布根上，整棵子树 user-select:none !important
 *   （含 -webkit- 前缀），松手 / 卸载 / 切预览时由 View 清掉属性。
 */

const SKETCHES_STYLES = `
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

/* ================= 画布（编辑 / 预览） ================= */
.vibe-sk-canvas {
  position: relative;
  box-sizing: border-box;
  flex: 1 1 auto;
  min-height: 240px;
  /* 横向不滚动：世界层按画布宽度缩放（zoom-to-fit）或 1:1 铺满，横向溢出只可能是装饰层 */
  overflow: hidden auto;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-lg, 16px);
  background-color: var(--dsw-alias-bg-layer-2, #2c2c2e);
  background-image: radial-gradient(var(--dsw-alias-border-l1, #ffffff0f) 1px, transparent 1px);
  background-size: 16px 16px;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 12px;
  line-height: 18px;
}
.vibe-sk-canvas[data-mode="preview"] { overflow: hidden; }
/* 适配缩放（R-50 / 提案 0045）：内容按设计宽度排版再整体缩小，视觉宽度 = 画布宽度，
   这里只做兜底——万一还差 1px 也不要冒横向滚动条。 */
.vibe-sk-canvas[data-vibe-sk-fit="true"] { overflow-x: hidden; }
/* 拖动期间屏蔽文字选中（用户明确要求；松手 / 卸载 / 切预览时由 View 清掉属性） */
.vibe-sk-canvas[data-sketch-drag="1"],
.vibe-sk-canvas[data-sketch-drag="1"] * {
  user-select: none !important;
  -webkit-user-select: none !important;
}
.vibe-sk-canvas[data-sketch-drag="1"] { cursor: grabbing; }
.vibe-sk-world {
  position: relative;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  min-width: 100%;
  min-height: 100%;
  padding: 24px;
}
.vibe-sk-canvas-empty {
  margin: 40px auto;
  padding: 0 20px;
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font-size: 12px;
  line-height: 1.8;
  text-align: center;
}

/* 六型画面外壳 */
.vibe-sk-screen {
  position: relative;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  flex: 0 0 auto;
  max-width: 100%;
  border: 1px solid var(--dsw-alias-border-l3, #ffffff29);
  border-radius: calc(var(--dsw-radius-md, 12px) + 2px);
  background: var(--dsw-alias-bg-layer-1, #232324);
  box-shadow: 0 14px 32px var(--dsw-alias-bg-mask, #0f111580);
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.vibe-sk-screen--window,
.vibe-sk-screen--page { min-height: 420px; }
.vibe-sk-screen--panel { width: 340px; align-self: flex-end; }
.vibe-sk-screen--modal { margin: 12px auto; }
.vibe-sk-screen--popover { width: auto; max-width: min(360px, 100%); }
.vibe-sk-screen-body {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  gap: 8px;
  min-height: 0;
  /* 只纵向滚动：画面按自己的设计宽度排版，横向溢出只可能来自装饰层（角标 / 悬停轮廓），
     不该变成滚动条（R-50 补丁） */
  overflow: hidden auto;
  padding: 12px;
}
.vibe-sk-screen-body > .vibe-sk-el { flex: 1 1 auto; min-height: 0; }
.vibe-sk-screen--popover .vibe-sk-screen-body { overflow: visible; }
.vibe-sk-winbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
  height: 30px;
  padding: 0 12px;
  border-bottom: 1px solid var(--dsw-alias-border-l1, #ffffff0f);
  background: var(--dsw-alias-bg-layer-2, #2c2c2e);
  border-radius: calc(var(--dsw-radius-md, 12px) + 2px) calc(var(--dsw-radius-md, 12px) + 2px) 0 0;
}
.vibe-sk-dots { display: flex; gap: 5px; }
.vibe-sk-dots i {
  display: block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--dsw-alias-border-l4, #fff3);
}
.vibe-sk-winbar-name {
  overflow: hidden;
  color: var(--dsw-alias-label-caption, #81858c);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-sk-pagebar {
  flex: 0 0 auto;
  height: 24px;
  padding: 0 12px;
  overflow: hidden;
  border-bottom: 1px solid var(--dsw-alias-border-l1, #ffffff0f);
  background: var(--dsw-alias-bg-layer-2, #2c2c2e);
  border-radius: calc(var(--dsw-radius-md, 12px) + 2px) calc(var(--dsw-radius-md, 12px) + 2px) 0 0;
  color: var(--dsw-alias-label-caption, #81858c);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 9px;
  line-height: 24px;
  text-overflow: ellipsis;
  text-transform: uppercase;
  white-space: nowrap;
}
.vibe-sk-state-ribbon {
  position: absolute;
  top: -1px;
  right: 10px;
  z-index: 3;
  transform: translateY(-50%);
  padding: 1px 8px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 45%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 16%, var(--dsw-alias-bg-layer-2, #2c2c2e));
  color: var(--dsw-alias-state-warn-secondary, #f7ad31);
  font-size: 10px;
  line-height: 16px;
}

/* ================= 元素（role → 视觉） ================= */
.vibe-sk-el { position: relative; min-width: 0; }
/* 容器 wrapper 是纵向 flex 容器，子层（.vibe-sk-kids）填满它：
   容器被父级拉伸（画面根 / fill: main）时，剩余空间要能传进 kids ——
   否则纵向 spacer 长不大（只有横向占位），这正是 v0.33.2 修掉的问题。 */
.vibe-sk-el--container {
  display: flex;
  flex-direction: column;
  min-height: 28px;
}
.vibe-sk-el--container > .vibe-sk-kids {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
}
.vibe-sk-el--container[data-vibe-sk-container="true"]:hover {
  outline: 1px dashed color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 58%, transparent);
  outline-offset: 1px;
}
.vibe-sk-el--zstack > .vibe-sk-kids { display: grid; grid-template-areas: "stack"; }
.vibe-sk-el--zstack > .vibe-sk-kids > .vibe-sk-el { grid-area: stack; }
.vibe-sk-el[data-vibe-sk-badge]::after {
  content: attr(data-vibe-sk-badge);
  position: absolute;
  top: -15px;
  right: 0;
  z-index: 3;
  box-sizing: border-box;
  max-width: 100%;
  overflow: hidden;
  padding: 0 5px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-3, #353638) 88%, transparent);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 9px;
  line-height: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
}
.vibe-sk-el[data-vibe-sk-badge]:hover::after,
.vibe-sk-el[data-vibe-sk-badge][data-selected="true"]::after { opacity: 1; }
.vibe-sk-face-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 8px;
  border: 0.5px dashed var(--dsw-alias-border-l4, #fff3);
  border-radius: var(--dsw-radius-sm, 8px);
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 10px;
}
.vibe-sk-el--spacer { display: flex; }
.vibe-sk-face-spacer {
  flex: 1 1 auto;
  align-self: stretch;
  min-width: 10px;
  min-height: 10px;
  border: 0.5px dashed color-mix(in srgb, var(--dsw-alias-border-l4, #fff3) 70%, transparent);
  border-radius: var(--dsw-radius-xs, 4px);
}

/* ================= 画面插槽（R-41 / 提案 0040）：内嵌另一屏 ================= */
.vibe-sk-slot {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 4px;
  padding: 6px;
  border: 1px dashed color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 48%, transparent);
  border-radius: var(--dsw-radius-sm, 8px);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 4%, transparent);
}
.vibe-sk-slot--tabs { border-style: solid; border-top-width: 3px; }
.vibe-sk-slot--card { background: var(--dsw-alias-bg-layer-2, #2c2c2e); }
.vibe-sk-slot--missing,
.vibe-sk-slot--dangling,
.vibe-sk-slot--unsupported,
.vibe-sk-slot--cycle,
.vibe-sk-slot--deep {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 55%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 6%, transparent);
}
.vibe-sk-slot-head {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: 9px;
  line-height: 14px;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
}
.vibe-sk-slot-kind { font-weight: 600; white-space: nowrap; }
.vibe-sk-slot-sub { color: var(--dsw-alias-label-caption, #81858c); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.vibe-sk-slot-body { display: flex; flex-direction: column; gap: 0; flex: 1 1 auto; min-width: 0; min-height: 0; }
.vibe-sk-slot-body > .vibe-sk-el { flex: 1 1 auto; min-height: 0; }
.vibe-sk-slot-note {
  padding: 8px 6px;
  border-radius: var(--dsw-radius-xs, 4px);
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 10px;
  line-height: 15px;
}
/* 内嵌子树只读：不吃 hover 外框、不显示角标、不响应指针（A1） */
.vibe-sk-el--nested,
.vibe-sk-el--nested:hover {
  outline: none;
  cursor: default;
  pointer-events: none;
}
.vibe-sk-el:hover { outline: 1px dashed color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 58%, transparent); outline-offset: 1px; }
.vibe-sk-el[data-selected="true"] { outline: 2px solid var(--dsw-alias-state-business-primary, #7aaaff); outline-offset: 1px; }
.vibe-sk-el[data-vibe-sk-el-issue="error"] { outline: 1px solid var(--dsw-alias-state-error-primary, #f25a5a); outline-offset: 2px; }
.vibe-sk-el[data-vibe-sk-el-issue="warning"] { outline: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 70%, transparent); outline-offset: 2px; }
.vibe-sk-el[data-vibe-sk-action] { cursor: pointer; }
.vibe-sk-kids { display: flex; gap: 8px; min-width: 0; }

/* role 的视觉：一律 0.5~1px 描边 + 令牌色 */
.vibe-sk-face-heading { font-size: 14px; font-weight: 600; line-height: 1.35; }
.vibe-sk-el--em-primary > .vibe-sk-face-heading { font-size: 18px; }
.vibe-sk-face-text { color: var(--dsw-alias-label-secondary, #cfd3d6); font-size: 11.5px; line-height: 1.55; }
.vibe-sk-face-caption { display: block; color: var(--dsw-alias-label-secondary, #cfd3d6); font-size: 10px; line-height: 16px; }
.vibe-sk-face-code {
  display: inline-block;
  padding: 1px 5px;
  border-radius: var(--dsw-radius-xs, 4px);
  background: var(--dsw-alias-bg-layer-3, #353638);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 11px;
}
.vibe-sk-face-link {
  color: var(--dsw-alias-state-business-primary, #7aaaff);
  font-size: 12px;
  text-decoration: underline;
  text-underline-offset: 2px;
}
.vibe-sk-face-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--dsw-alias-state-business-primary, #7aaaff);
  color: var(--dsw-alias-label-primary-foreground, #0f1115);
  font-size: 10px;
  font-weight: 600;
}
.vibe-sk-face-icon { font-size: 13px; }
.vibe-sk-face-avatar {
  display: inline-grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--dsw-alias-bg-layer-3, #353638);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 10px;
  font-weight: 600;
}
.vibe-sk-face-image {
  display: grid;
  place-items: center;
  min-height: 64px;
  border: 0.5px dashed var(--dsw-alias-border-l4, #fff3);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2, #2c2c2e);
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 10px;
}
.vibe-sk-face-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 4px 10px;
  border: 1px solid var(--dsw-alias-border-l4, #fff3);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2, #2c2c2e);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 12px;
  line-height: 1.4;
  white-space: nowrap;
}
.vibe-sk-el--em-primary > .vibe-sk-face-btn {
  border-color: var(--dsw-alias-state-business-primary, #7aaaff);
  background: var(--dsw-alias-state-business-primary, #7aaaff);
  color: var(--dsw-alias-label-primary-foreground, #0f1115);
  font-weight: 600;
}
.vibe-sk-el--em-muted > .vibe-sk-face-btn { color: var(--dsw-alias-label-tertiary, #adb2b8); }
[data-vibe-sk-variant="dropdown"] > .vibe-sk-face-btn::after { content: "▾"; font-size: 9px; opacity: 0.65; margin-left: 2px; }
.vibe-sk-face-btn--icon { width: 26px; height: 26px; padding: 0; }
.vibe-sk-face-hr { height: 1px; margin: 3px 0; background: var(--dsw-alias-border-l1, #ffffff0f); }
.vibe-sk-face-alert {
  padding: 8px 10px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 42%, transparent);
  border-radius: var(--dsw-radius-sm, 8px);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 10%, transparent);
  color: var(--dsw-alias-state-warn-secondary, #f7ad31);
  font-size: 11px;
  line-height: 1.55;
}
.vibe-sk-face-empty {
  padding: 16px 12px;
  border: 0.5px dashed var(--dsw-alias-border-l4, #fff3);
  border-radius: var(--dsw-radius-sm, 8px);
  text-align: center;
}
.vibe-sk-face-empty strong { display: block; margin-bottom: 4px; color: var(--dsw-alias-label-primary, #f9fafb); font-size: 11px; }
.vibe-sk-face-empty span { color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; }
[data-vibe-sk-role="sidebar"] { background: var(--dsw-alias-bg-layer-2, #2c2c2e); border-radius: var(--dsw-radius-sm, 8px); padding: 8px; }
[data-vibe-sk-role="header"] { padding-bottom: 6px; border-bottom: 1px solid var(--dsw-alias-border-l1, #ffffff0f); }
[data-vibe-sk-role="footer"] { padding-top: 6px; border-top: 1px solid var(--dsw-alias-border-l1, #ffffff0f); }
[data-vibe-sk-role="menu"] {
  min-width: 160px;
  padding: 4px;
  border: 1px solid var(--dsw-alias-border-l4, #fff3);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-1, #232324);
}
.vibe-sk-state-note {
  padding: 4px 6px;
  border: 0.5px dashed color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 40%, transparent);
  border-radius: var(--dsw-radius-xs, 4px);
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font-size: 10px;
  line-height: 16px;
}
.vibe-sk-face-menu-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 3px 6px;
  border-radius: var(--dsw-radius-xs, 4px);
  font-size: 11px;
  line-height: 18px;
}
.vibe-sk-el--selected > .vibe-sk-face-menu-item {
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 14%, transparent);
  color: var(--dsw-alias-state-business-primary, #7aaaff);
  font-weight: 600;
}
.vibe-sk-face-list { display: flex; flex-direction: column; gap: 2px; }
.vibe-sk-face-list-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 6px;
  border-radius: var(--dsw-radius-xs, 4px);
  font-size: 11px;
  line-height: 18px;
}
.vibe-sk-face-list-row[data-current="true"] {
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 13%, transparent);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-weight: 600;
}
.vibe-sk-face-list-meta { color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; }
.vibe-sk-face-table { width: 100%; border-collapse: collapse; font-size: 11px; }
.vibe-sk-face-table th {
  padding: 3px 6px;
  border-bottom: 1px solid var(--dsw-alias-border-l4, #fff3);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 10px;
  font-weight: 500;
  text-align: left;
  white-space: nowrap;
}
.vibe-sk-face-table td {
  padding: 4px 6px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
}
.vibe-sk-face-cell-badge {
  padding: 0 5px;
  border-radius: var(--dsw-radius-xs, 4px);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 16%, transparent);
  color: var(--dsw-alias-state-business-primary, #7aaaff);
  font-size: 10px;
}
.vibe-sk-face-kv { display: flex; flex-direction: column; gap: 3px; }
.vibe-sk-face-kv-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 3px;
  border-bottom: 0.5px dashed var(--dsw-alias-border-l1, #ffffff0f);
  font-size: 11px;
}
.vibe-sk-face-kv-key { color: var(--dsw-alias-label-secondary, #cfd3d6); }
.vibe-sk-face-tree {
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 11px;
  line-height: 1.7;
}
.vibe-sk-face-chart {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  height: 68px;
  padding: 8px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2, #2c2c2e);
}
.vibe-sk-face-chart i {
  display: block;
  flex: 1;
  border-radius: 3px 3px 0 0;
  background: var(--dsw-alias-state-business-primary, #7aaaff);
  opacity: 0.32;
}
.vibe-sk-face-stat { display: flex; flex-direction: column; gap: 1px; }
.vibe-sk-face-stat strong { font-size: 17px; font-weight: 600; line-height: 1.2; }
.vibe-sk-face-stat span { color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; }
.vibe-sk-face-progress {
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-3, #353638);
}
.vibe-sk-face-progress i { display: block; width: 62%; height: 100%; background: var(--dsw-alias-state-business-primary, #7aaaff); }
.vibe-sk-face-skeleton { display: flex; flex-direction: column; gap: 5px; }
.vibe-sk-face-skeleton i {
  display: block;
  height: 8px;
  border-radius: 4px;
  background: var(--dsw-alias-bg-layer-3, #353638);
}
.vibe-sk-face-skeleton i + i { width: 72%; }
.vibe-sk-face-slider {
  position: relative;
  height: 4px;
  margin: 8px 6px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-3, #353638);
}
.vibe-sk-face-slider i {
  position: absolute;
  top: -5px;
  left: 40%;
  display: block;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--dsw-alias-state-business-primary, #7aaaff);
}
.vibe-sk-face-input {
  display: flex;
  align-items: center;
  min-width: 150px;
  min-height: 26px;
  padding: 3px 7px;
  border: 1px solid var(--dsw-alias-border-l4, #fff3);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2, #2c2c2e);
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font-size: 11px;
}
.vibe-sk-face-input--area { min-height: 46px; align-items: flex-start; }
.vibe-sk-face-input--search::before { content: "⌕"; margin-right: 6px; color: var(--dsw-alias-label-caption, #81858c); }
.vibe-sk-face-input--select::after { content: "▾"; margin-left: auto; color: var(--dsw-alias-label-caption, #81858c); font-size: 9px; }
.vibe-sk-face-check,
.vibe-sk-face-radio,
.vibe-sk-face-switch { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; }
.vibe-sk-face-check i {
  position: relative;
  display: inline-block;
  width: 12px;
  height: 12px;
  border: 1px solid var(--dsw-alias-state-business-primary, #7aaaff);
  border-radius: 3px;
  background: var(--dsw-alias-state-business-primary, #7aaaff);
}
.vibe-sk-face-check i::after {
  content: "✓";
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: var(--dsw-alias-label-primary-foreground, #0f1115);
  font-size: 9px;
}
.vibe-sk-face-radio i {
  display: inline-block;
  width: 12px;
  height: 12px;
  border: 1px solid var(--dsw-alias-border-l4, #fff3);
  border-radius: 50%;
}
.vibe-sk-face-switch i {
  position: relative;
  display: inline-block;
  width: 26px;
  height: 15px;
  border-radius: 999px;
  background: var(--dsw-alias-state-business-primary, #7aaaff);
}
.vibe-sk-face-switch i::after {
  content: "";
  position: absolute;
  top: 2px;
  right: 2px;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: var(--dsw-alias-label-primary-foreground, #0f1115);
}
.vibe-sk-face-tab {
  display: inline-block;
  padding: 2px 8px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-xs, 4px);
  font-size: 10px;
}
.vibe-sk-face-tab[data-active="true"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 40%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 14%, transparent);
  color: var(--dsw-alias-state-business-primary, #7aaaff);
}
.vibe-sk-face-toast {
  padding: 6px 10px;
  border: 0.5px solid var(--dsw-alias-border-l4, #fff3);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-3, #353638);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 11px;
}
.vibe-sk-state-card {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border: 1px dashed color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 48%, transparent);
  border-radius: var(--dsw-radius-sm, 8px);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 8%, transparent);
}
.vibe-sk-state-tag { color: var(--dsw-alias-state-warn-secondary, #f7ad31); font-size: 9px; font-weight: 600; }
.vibe-sk-state-label { font-size: 11px; }
.vibe-sk-state-hint { color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; }

/* 尺寸手柄 / 拖拽指示 / ghost */
.vibe-sk-handle {
  position: absolute;
  top: 0;
  right: -4px;
  bottom: 0;
  z-index: 5;
  width: 8px;
  cursor: ew-resize;
}
.vibe-sk-handle::after {
  content: "";
  position: absolute;
  top: 50%;
  left: 2px;
  width: 3px;
  height: 16px;
  transform: translateY(-50%);
  border-radius: 2px;
  background: var(--dsw-alias-state-business-primary, #7aaaff);
}
.vibe-sk-drop {
  position: absolute;
  z-index: 50;
  border-radius: 2px;
  background: var(--dsw-alias-state-business-primary, #7aaaff);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 30%, transparent);
  pointer-events: none;
}
.vibe-sk-ghost {
  position: fixed;
  z-index: 400;
  max-width: 240px;
  overflow: hidden;
  padding: 3px 8px;
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-state-business-primary, #7aaaff);
  color: var(--dsw-alias-label-primary-foreground, #0f1115);
  font-size: 11px;
  line-height: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
  box-shadow: 0 8px 20px color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 40%, transparent);
  pointer-events: none;
}
.vibe-sk-drag-hint {
  position: fixed;
  z-index: 400;
  padding: 2px 7px;
  border: 0.5px solid var(--dsw-alias-border-l4, #fff3);
  border-radius: var(--dsw-radius-xs, 4px);
  background: var(--dsw-alias-bg-layer-2, #2c2c2e);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 10px;
  line-height: 15px;
  white-space: nowrap;
  pointer-events: none;
}

/* ================= 预览弹层 ================= */
.vibe-sk-overlay {
  position: absolute;
  inset: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
  pointer-events: none;
}
.vibe-sk-overlay--panel { justify-content: flex-end; align-items: stretch; padding: 0; }
.vibe-sk-overlay--popover { display: block; padding: 0; }
.vibe-sk-backdrop {
  position: absolute;
  inset: 0;
  background: var(--dsw-alias-bg-mask, #0f111580);
  pointer-events: auto;
  cursor: pointer;
}
.vibe-sk-overlay--popover .vibe-sk-backdrop { background: var(--dsw-alias-bg-mask-weak, #0f111533); }
.vibe-sk-overlay > .vibe-sk-screen { pointer-events: auto; }
.vibe-sk-overlay--panel > .vibe-sk-screen { height: 100%; margin: 0; border-radius: 0; width: 340px; }
.vibe-sk-popover-box {
  position: absolute;
  z-index: 12;
  pointer-events: auto;
}
.vibe-sk-anchor-ghost {
  position: absolute;
  left: 24px;
  top: 24px;
  padding: 6px 10px;
  border: 1px dashed var(--dsw-alias-border-l4, #fff3);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-1, #232324);
  color: var(--dsw-alias-label-caption, #81858c);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 10px;
}

/* ================= 问题面板 ================= */
.vibe-sk-issues {
  display: flex;
  flex-direction: column;
  gap: 1px;
  flex: 0 0 auto;
  max-height: 118px;
  overflow: auto;
  padding: 6px 10px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, #232324);
  font-size: 11px;
  line-height: 16px;
}
.vibe-sk-issue-stats { color: var(--dsw-alias-label-caption, #81858c); font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace); font-size: 10px; }
.vibe-sk-issue {
  display: block;
  width: 100%;
  padding: 1px 0;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font: inherit;
  font-size: 11px;
  line-height: 16px;
  text-align: left;
  cursor: default;
}
.vibe-sk-issue[data-clickable="true"] { cursor: pointer; text-decoration: underline; text-underline-offset: 2px; }
.vibe-sk-issue--error { color: var(--dsw-alias-state-error-primary, #f25a5a); }
.vibe-sk-issue--warning { color: var(--dsw-alias-state-warn-secondary, #f7ad31); }
.vibe-sk-issue-ok { color: var(--dsw-alias-state-success-secondary, #4ed17e); }

/* ================= 检查器 ================= */
.vibe-sk-inspector { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.vibe-sk-item-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding-bottom: 4px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
}
.vibe-sk-role-tag {
  padding: 0 5px;
  border-radius: var(--dsw-radius-xs, 4px);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 14%, transparent);
  color: var(--dsw-alias-state-business-primary, #7aaaff);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 10px;
  line-height: 16px;
}
.vibe-sk-item-id {
  color: var(--dsw-alias-label-caption, #81858c);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 10px;
}
.vibe-sk-field { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.vibe-sk-field-label { color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; line-height: 15px; }
.vibe-sk-input,
.vibe-sk-select,
.vibe-sk-textarea {
  box-sizing: border-box;
  width: 100%;
  min-height: 26px;
  padding: 3px 7px;
  border: 0.5px solid var(--dsw-alias-border-l4, #fff3);
  border-radius: var(--dsw-radius-sm, 8px);
  outline: none;
  background: var(--dsw-alias-bg-layer-2, #2c2c2e);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
}
.vibe-sk-textarea { min-height: 52px; resize: vertical; font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace); font-size: 11px; }
.vibe-sk-input:focus,
.vibe-sk-select:focus,
.vibe-sk-textarea:focus { border-color: var(--dsw-alias-label-caption, #81858c); }
.vibe-sk-select { appearance: none; padding-right: 22px; cursor: pointer; }
.vibe-sk-check { display: inline-flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-secondary, #cfd3d6); font-size: 11px; line-height: 18px; cursor: pointer; }
.vibe-sk-check input { width: 14px; height: 14px; margin: 0; accent-color: var(--dsw-alias-state-business-primary, #7aaaff); cursor: pointer; }
.vibe-sk-field-error { color: var(--dsw-alias-state-error-primary, #f25a5a); font-size: 10px; line-height: 15px; }
.vibe-sk-field-hint { color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; line-height: 15px; }
.vibe-sk-row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.vibe-sk-sub {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-top: 4px;
  padding-top: 6px;
  border-top: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 10px;
  letter-spacing: 0.04em;
  line-height: 15px;
  text-transform: uppercase;
}
.vibe-sk-act-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 5px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-sm, 8px);
}
.vibe-sk-act-top { display: flex; gap: 4px; }
.vibe-sk-act-top > .vibe-sk-select { flex: 1 1 0; min-width: 0; }
.vibe-sk-state-row { display: grid; grid-template-columns: 14px 44px 1fr; gap: 5px; align-items: center; }
.vibe-sk-state-row > .vibe-sk-input { min-height: 22px; padding: 1px 6px; font-size: 11px; }
.vibe-sk-state-key { color: var(--dsw-alias-label-caption, #81858c); font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace); font-size: 9px; }
.vibe-sk-actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
.vibe-sk-btn {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 26px;
  padding: 2px 9px;
  border: 0.5px solid var(--dsw-alias-border-l4, #fff3);
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: inherit;
  font-size: 11px;
  line-height: 17px;
  white-space: nowrap;
  cursor: pointer;
}
@media (hover: hover) {
  .vibe-sk-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); }
}
.vibe-sk-btn:disabled { opacity: 0.42; cursor: not-allowed; }
.vibe-sk-btn--danger {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 40%, transparent);
  color: var(--dsw-alias-state-error-primary, #f25a5a);
}
.vibe-sk-btn--primary {
  border-color: transparent;
  background: var(--dsw-alias-button-primary-fill, #f9fafb);
  color: var(--dsw-alias-label-primary-foreground, #0f1115);
  font-weight: 500;
}
@media (hover: hover) {
  .vibe-sk-btn--primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover, #ebeef2); }
}
.vibe-sk-btn--icon { min-width: 30px; padding: 2px 8px; font-size: 14px; letter-spacing: 1px; }
.vibe-sk-btn--icon[data-active="true"] { border-color: var(--dsw-alias-border-l3, #ffffff29); background: var(--dsw-alias-bg-layer-1, #232324); }
.vibe-sk-inspector-hint {
  padding: 8px 10px;
  border: 0.5px dashed var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-sm, 8px);
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 17px;
}

/* 宿主里窄面板的回退：三栏挤不下时先收右栏 */
@media (max-width: 1080px) {
  .vibe-sk-main { grid-template-columns: 210px minmax(0, 1fr) 272px; }
}
@media (max-width: 860px) {
  .vibe-sk-main { grid-template-columns: minmax(0, 1fr); grid-auto-rows: min-content; }
  .vibe-sk-col { overflow: visible; max-height: none; }
  .vibe-sk-canvas { min-height: 320px; }
}
`

registerStyleBlock('sketches', SKETCHES_STYLES)
