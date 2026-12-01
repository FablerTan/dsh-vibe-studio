/**
 * dsh-vibe-studio — client View：sketches 样式块 · 项目主页与页面目录（R-76 / R-92 / R-93）
 *
 * 项目主页（卡片 / 紧凑条目 / 比例胶囊 / 场景计数 / 删除二次确认）/ 页面状态（筛选 chip / 徽标 /
 * 平铺视图）/ 目录树（按入口分级、层级色只在树上）/ 页态顶栏的父级面包屑。
 */
const SKETCHES_HOME_STYLES = `
/* ---------- 项目主页（R-76 / 提案 0072：tab 落点 = 全部前端页面） ---------- */
.vibe-ui-home-wrap {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
}
.vibe-ui-home {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
}
.vibe-ui-home-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding: 2px 2px 8px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
}
.vibe-ui-home-project {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.vibe-ui-home-name {
  overflow: hidden;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 13px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-ui-home-meta {
  overflow: hidden;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-ui-home-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 4px;
}
.vibe-ui-home-list {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 6px;
  min-height: 0;
  overflow: hidden auto;
}
/* ---------- 页面状态（R-93 / 提案 0092）：筛选 chip / 徽标 / 状态视图 ---------- */
.vibe-ui-status-filter {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 2px;
}
.vibe-ui-status-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 28px;
  padding: 0 8px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-caption, #81858c);
  font: inherit;
  font-size: 11px;
  line-height: 16px;
  cursor: pointer;
  transition: background 0.2s cubic-bezier(0.4, 0, 0.2, 1), border-color 0.2s cubic-bezier(0.4, 0, 0.2, 1), color 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}
@media (hover: hover) {
  .vibe-ui-status-chip:hover { border-color: var(--dsw-alias-border-l4, #ffffff33); color: var(--dsw-alias-label-primary, #f9fafb); }
}
.vibe-ui-status-chip:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary, #4c8dff);
  outline-offset: 2px;
}
.vibe-ui-status-chip.is-active {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary, #4c8dff) 60%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #4c8dff) 14%, transparent);
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.vibe-ui-status-count {
  color: var(--dsw-alias-label-caption, #81858c);
  font-variant-numeric: tabular-nums;
}
.vibe-ui-status-chip.is-active .vibe-ui-status-count { color: var(--dsw-alias-label-secondary, #cfd3d6); }
.vibe-ui-status {
  flex: 0 0 auto;
  padding: 0 6px;
  border: 0.5px solid;
  border-radius: 999px;
  font-size: 10px;
  line-height: 16px;
  font-weight: 500;
  white-space: nowrap;
}
.vibe-ui-status[data-vibe-ui-status='aligned'] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary, #58cf8a) 55%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #58cf8a) 12%, transparent);
  color: var(--dsw-alias-state-success-primary, #58cf8a);
}
.vibe-ui-status[data-vibe-ui-status='upgrade'] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warning-primary, #d9a441) 55%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-warning-primary, #d9a441) 12%, transparent);
  color: var(--dsw-alias-state-warning-primary, #d9a441);
}
.vibe-ui-status[data-vibe-ui-status='new'] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 12%, transparent);
  color: var(--dsw-alias-state-business-primary, #4c8dff);
}
.vibe-ui-status[data-vibe-ui-status='draft'] {
  border-color: var(--dsw-alias-border-l3, #ffffff2e);
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
}
.vibe-ui-status[data-vibe-ui-status='obsolete'] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 55%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 12%, transparent);
  color: var(--dsw-alias-state-error-primary, #f25a5a);
}
.vibe-ui-card-title-line {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.vibe-ui-card-title-line .vibe-ui-card-title { flex: 1 1 auto; min-width: 0; }
.vibe-ui-card-crumb {
  overflow: hidden;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-ui-card-crumb-part { color: inherit; }
.vibe-ui-card-crumb-sep { margin: 0 3px; color: var(--dsw-alias-label-caption, #81858c); opacity: 0.7; }
.vibe-ui-card[data-vibe-ui-status='obsolete'] { opacity: 0.68; }
@media (hover: hover) {
  .vibe-ui-card[data-vibe-ui-status='obsolete']:hover { opacity: 0.9; }
}
.vibe-ui-status-view-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 2px 2px 0;
}
.vibe-ui-status-view-title {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.vibe-ui-status-kicker { color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; line-height: 14px; }
.vibe-ui-status-view-title strong { font-size: 13px; line-height: 20px; font-weight: 600; color: var(--dsw-alias-label-primary, #f9fafb); }
.vibe-ui-status-view-count { color: var(--dsw-alias-label-caption, #81858c); font-size: 11px; font-weight: 400; }
.vibe-ui-status-empty {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 120px;
  padding: 24px 12px;
  border: 0.5px dashed var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-md, 12px);
  color: var(--dsw-alias-label-caption, #81858c);
  text-align: center;
}
.vibe-ui-status-empty-title { margin: 0; color: var(--dsw-alias-label-primary, #f9fafb); font-size: 13px; line-height: 20px; }
.vibe-ui-status-empty-hint { margin: 0; max-width: 28em; font-size: 11px; line-height: 16px; }
.vibe-ui-page-title-line {
  display: inline-flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
}
.vibe-ui-card {
  box-sizing: border-box;
  display: flex;
  /* 卡片是 .vibe-ui-home-list（flex 列滚动容器）里的 flex 项：必须不收缩。
     自身 overflow: hidden 会让自动最小高度退化成 0——一旦页面数超过一屏，卡片就被压扁、
     标题被裁掉下半截（列表也不会滚动）。钉住自然高度，溢出交给列表滚动。 */
  flex: 0 0 auto;
  align-items: stretch;
  gap: 0;
  width: 100%;
  padding: 0;
  overflow: hidden;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, #232324);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: inherit;
  font-size: 13px;
  text-align: left;
  transition: border-color 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}
@media (hover: hover) {
  .vibe-ui-card:hover { border-color: var(--dsw-alias-border-l4, #ffffff33); }
}
.vibe-ui-card[data-invalid='true'] { border-color: var(--dsw-alias-state-error-primary, #f25a5a); }
/* 二次确认态：就地展开（右栏窄，弹层会遮住「刚点的是哪张卡」），危险色只落在边框与确认条 */
.vibe-ui-card[data-vibe-ui-confirm='true'] {
  flex-direction: column;
  border-color: var(--dsw-alias-state-error-primary, #f25a5a);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 12%, transparent);
}
/* 紧凑条目：一行标题 + 数字计数 + 状态徽标（文件名 / 时间不进列表） */
.vibe-ui-card-main {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 8px 12px;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}
@media (hover: hover) {
  .vibe-ui-card-main:hover { background: var(--dsw-alias-bg-layer-2, #2a2b2d); }
}
.vibe-ui-card-main:focus-visible,
.vibe-ui-card-del:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary, #4c8dff);
  outline-offset: -2px;
}
/* 确认态的卡身是静态块（点标题不该再「打开这一页」） */
.vibe-ui-card-main-static {
  cursor: default;
  padding-bottom: 4px;
}
.vibe-ui-card-main-static:hover { background: transparent; }
.vibe-ui-card-title {
  overflow: hidden;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* 只显示数字的计数：子页 / 待处理各一枚，0 不占位；含义靠 title / aria-label 交代 */
.vibe-ui-count {
  flex: 0 0 auto;
  min-width: 16px;
  padding: 0 5px;
  border-radius: 999px;
  font-size: 10px;
  line-height: 15px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  text-align: center;
}
.vibe-ui-count-child {
  color: var(--dsw-alias-brand-primary, #4c8dff);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #4c8dff) 14%, transparent);
}
.vibe-ui-count-open {
  color: var(--dsw-alias-state-warning-primary, #d9a441);
  background: color-mix(in srgb, var(--dsw-alias-state-warning-primary, #d9a441) 16%, transparent);
}
/* 主页条目的页面比例（画布标注 a-7 / R-95 读面延伸）：标题与子页数之间的中性小胶囊；
   声明值等宽显示，未声明用虚线 + caption 色（不改写文件，只读 <html data-vs-ratio>） */
.vibe-ui-page-ratio {
  flex: 0 0 auto;
  max-width: 88px;
  overflow: hidden;
  padding: 0 5px;
  border: 1px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: 999px;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-family: var(--dsh-font-family-code-default, ui-monospace, monospace);
  font-size: 10px;
  line-height: 15px;
  font-variant-numeric: tabular-nums;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-ui-page-ratio[data-declared='false'] {
  border-style: dashed;
  color: var(--dsw-alias-label-caption, #81858c);
}
/* 主页条目的场景计数（R-100）：变体 / 覆盖层写在同一份 HTML 里，不占页数（虚线胶囊，与比例区分） */
.vibe-ui-page-scene {
  flex: 0 0 auto;
  overflow: hidden;
  padding: 0 5px;
  border: 1px dashed color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 45%, transparent);
  border-radius: 999px;
  color: var(--dsw-alias-state-business-primary, #4c8dff);
  font-size: 10px;
  line-height: 15px;
  font-variant-numeric: tabular-nums;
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
/* 卡片右侧的删除条：常驻（hover 才出现 = 触屏与发现性双输），点它只展开确认，不发请求 */
.vibe-ui-card-del {
  flex: 0 0 auto;
  min-width: 44px;
  padding: 0 10px;
  border: 0;
  border-left: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  background: transparent;
  color: var(--dsw-alias-label-caption, #81858c);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
  transition: background 0.2s cubic-bezier(0.4, 0, 0.2, 1), color 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}
@media (hover: hover) {
  .vibe-ui-card-del:hover {
    background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 18%, transparent);
    color: var(--dsw-alias-label-primary, #f9fafb);
  }
}
.vibe-ui-card-confirm-text {
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 11px;
  line-height: 16px;
}
.vibe-ui-card-confirm-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  padding: 0 12px 10px;
}
/* 危险动作：确认条里的「删除」（颜色来自宿主状态色，不写死） */
.vibe-ui-danger {
  border-color: transparent;
  background: var(--dsw-alias-state-error-primary, #f25a5a);
  color: var(--dsw-alias-label-primary-inverted, #17181a);
  font-weight: 500;
}
@media (hover: hover) {
  .vibe-ui-danger:hover { color: var(--dsw-alias-label-primary-inverted, #17181a); }
}
.vibe-ui-danger:disabled { opacity: 0.6; }
.vibe-ui-new-page { flex: 0 0 auto; }
/* ---------- 目录树（R-92 / 提案 0091：按入口分级；折叠只在内存） ---------- */
.vibe-ui-card[data-depth='1'] { width: auto; margin-left: 14px; }
.vibe-ui-card[data-depth='2'] { width: auto; margin-left: 28px; }
.vibe-ui-card[data-depth='3'] { width: auto; margin-left: 42px; }
.vibe-ui-card[data-depth='4'] { width: auto; margin-left: 56px; }
.vibe-ui-card[data-depth='5'] { width: auto; margin-left: 70px; }
.vibe-ui-card[data-depth='6'] { width: auto; margin-left: 84px; }
.vibe-ui-card[data-depth='7'] { width: auto; margin-left: 98px; }
.vibe-ui-card[data-depth='8'] { width: auto; margin-left: 112px; }
/* 层级色（v0.85.1 / 画布标注 a-6）：只给目录树，平铺状态视图没有层级语义、不套色。
   色相全部取自宿主令牌：根 = 业务蓝；子页 = 业务蓝与成功绿混出的青（宿主没有青色令牌）；
   孙页 = 完成紫；第 4 层起按 0 / 1 / 2 循环，相邻层级永远不同色。缩进仍是层级主线索。 */
.vibe-ui-card[data-vibe-ui-tree-card] {
  --vibe-ui-depth-line: var(--dsw-alias-state-business-primary, #4c8dff);
  position: relative;
  border-color: color-mix(in srgb, var(--vibe-ui-depth-line) 30%, transparent);
  background: color-mix(in srgb, var(--vibe-ui-depth-line) 7%, var(--dsw-alias-bg-layer-1, #232324));
}
.vibe-ui-card[data-vibe-ui-tree-card][data-depth='0'],
.vibe-ui-card[data-vibe-ui-tree-card][data-depth='3'],
.vibe-ui-card[data-vibe-ui-tree-card][data-depth='6'] {
  --vibe-ui-depth-line: var(--dsw-alias-state-business-primary, #4c8dff);
}
.vibe-ui-card[data-vibe-ui-tree-card][data-depth='1'],
.vibe-ui-card[data-vibe-ui-tree-card][data-depth='4'],
.vibe-ui-card[data-vibe-ui-tree-card][data-depth='7'] {
  --vibe-ui-depth-line: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 40%, var(--dsw-alias-state-success-primary, #4fc3a1) 60%);
}
.vibe-ui-card[data-vibe-ui-tree-card][data-depth='2'],
.vibe-ui-card[data-vibe-ui-tree-card][data-depth='5'],
.vibe-ui-card[data-vibe-ui-tree-card][data-depth='8'] {
  --vibe-ui-depth-line: var(--dsw-alias-state-done-primary, #9b8cff);
}
.vibe-ui-card[data-vibe-ui-tree-card]::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 3px;
  background: var(--vibe-ui-depth-line);
  opacity: 0.9;
}
/* 结构问题 / 删除确认的红边优先于层级色 */
.vibe-ui-card[data-vibe-ui-tree-card][data-invalid='true'],
.vibe-ui-card[data-vibe-ui-tree-card][data-vibe-ui-confirm='true'] {
  border-color: var(--dsw-alias-state-error-primary, #f25a5a);
}
.vibe-ui-card[data-vibe-ui-tree-card][data-vibe-ui-confirm='true'] {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 12%, transparent);
}
@media (hover: hover) {
  .vibe-ui-card[data-vibe-ui-tree-card]:hover:not([data-invalid='true']):not([data-vibe-ui-confirm='true']) {
    border-color: color-mix(in srgb, var(--vibe-ui-depth-line) 55%, transparent);
  }
  .vibe-ui-card[data-vibe-ui-tree-card] .vibe-ui-card-main:not(.vibe-ui-card-main-static):hover,
  .vibe-ui-card[data-vibe-ui-tree-card] .vibe-ui-group-toggle:hover {
    background: color-mix(in srgb, var(--vibe-ui-depth-line) 12%, transparent);
  }
}
.vibe-ui-group-toggle {
  flex: 0 0 auto;
  width: 24px;
  border: 0;
  border-right: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  background: transparent;
  color: var(--dsw-alias-label-caption, #81858c);
  font: inherit;
  font-size: 10px;
  cursor: pointer;
}
@media (hover: hover) {
  .vibe-ui-group-toggle:hover { background: var(--dsw-alias-bg-layer-2, #2a2b2d); color: var(--dsw-alias-label-primary, #f9fafb); }
}
.vibe-ui-group-toggle:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary, #4c8dff);
  outline-offset: -2px;
}
.vibe-ui-card-confirm-note {
  color: var(--dsw-alias-state-warning-primary, #d9a441);
  font-size: 11px;
  line-height: 16px;
}
.vibe-ui-index-warning {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 6px 8px;
  border: 0.5px solid var(--dsw-alias-state-warning-primary, #d9a441);
  border-radius: var(--dsw-radius-md, 12px);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 11px;
  line-height: 16px;
}
/* 页态顶栏：父级 / 当前页（父级可点回；窄栏整体省略） */
.vibe-ui-breadcrumb {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 2px;
  min-width: 0;
  overflow: hidden;
}
.vibe-ui-crumb {
  flex: 0 1 auto;
  max-width: 72px;
  overflow: hidden;
  padding: 0 2px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--dsw-alias-brand-primary, #4c8dff);
  font: inherit;
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}
@media (hover: hover) {
  .vibe-ui-crumb:hover { text-decoration: underline; }
}
.vibe-ui-crumb:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary, #4c8dff);
  outline-offset: 0;
}
.vibe-ui-crumb-sep {
  flex: 0 0 auto;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
}
.vibe-ui-breadcrumb .vibe-ui-canvas-title { min-width: 0; }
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

`
