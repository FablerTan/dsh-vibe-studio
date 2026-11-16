/**
 * dsh-vibe-studio — tasks 能力 View：看板样式块
 *
 * v0.16.0（R-22）：经 kernel registerStyleBlock('tasks', CSS) 追加进插件唯一的样式标签；
 * 基础骨架 / 按钮 / 表单 / 徽标 / 提示条在 kernel/theme.js，本文件只放任务看板专属类。
 * 颜色 / 圆角 / 字体消费宿主 `--dsw-*` / `--dsh-*` 令牌并带 fallback（INV-4 / D22）。
 */

const TASKS_STYLES = `
/* ---------- 看板：5 列横向滚动（cancelled 由筛选打开时变 6 列） ---------- */
.vibe-board {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-top: 16px;
  padding-bottom: 10px;
  overflow-x: auto;
  overflow-y: visible;
}
.vibe-board-col {
  box-sizing: border-box;
  display: flex;
  flex: 0 0 216px;
  flex-direction: column;
  gap: 6px;
  width: 216px;
  min-height: 120px;
  padding: 8px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-lg, 16px);
  background: var(--dsw-alias-bg-layer-1, #232324);
}
.vibe-board-col-head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.vibe-board-col-title {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-board-count {
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 16px;
}
.vibe-board-add {
  box-sizing: border-box;
  flex: 0 0 auto;
  height: 22px;
  padding: 0 6px;
  border: 0;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font: inherit;
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
  cursor: pointer;
}
@media (hover: hover) {
  .vibe-board-add:hover { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); color: var(--dsw-alias-label-primary, #f9fafb); }
}
.vibe-board-add:focus-visible,
.vibe-task-card:focus-visible,
.vibe-task-open:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #7aaaff));
  outline-offset: 2px;
}

/* ---------- 填满可用高度（v0.16.1）：页头 / 筛选固定，看板吃满剩余空间，列内独立滚动 ---------- */
.vibe-root[data-vibe-studio-tasks] {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.vibe-root[data-vibe-studio-tasks] .vibe-page {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
  padding-bottom: 8px;
}
.vibe-root[data-vibe-studio-tasks] .vibe-head,
.vibe-root[data-vibe-studio-tasks] .vibe-task-filters,
.vibe-root[data-vibe-studio-tasks] .vibe-task-empty,
.vibe-root[data-vibe-studio-tasks] .vibe-task-board-hint { flex: 0 0 auto; }
.vibe-root[data-vibe-studio-tasks] .vibe-body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
}
.vibe-root[data-vibe-studio-tasks] .vibe-board {
  flex: 1 1 auto;
  align-items: stretch;
  min-height: 200px;
  overflow-x: auto;
  overflow-y: hidden;
}
.vibe-root[data-vibe-studio-tasks] .vibe-board-col {
  align-self: stretch;
  height: auto;
  min-height: 0;
  max-height: 100%;
}
.vibe-board-col-body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 6px;
  min-height: 0;
  overflow: hidden auto;
  padding-right: 2px;
}

/* ---------- 弹层宿主（v0.55.0 / R-71 / 提案 0067）：看板挂在 OverlayDialog 的 --board 尺寸档里 ----------
   卡片自己定高（min(1280px, 100vw-48px) × min(86vh, 100%)），看板吃满卡片剩余高度；
   弹层里不要页面级内边距与 960px 居中上限，否则 5 列会被再压窄。 */
.vibe-overlay-card--board .vibe-root[data-vibe-studio-tasks] {
  flex: 1 1 auto;
  min-height: 0;
  padding: 0;
  overflow: hidden;
}
.vibe-overlay-card--board .vibe-page {
  width: 100%;
  max-width: none;
}
/* 详情抽屉仍 absolute，基准是卡片（.vibe-overlay-card--board 已 position: relative）；
   贴卡片圆角，不把卡片的描边切出直角。 */
.vibe-overlay-card--board .vibe-task-drawer {
  border-radius: 0 var(--dsw-radius-xl, 20px) var(--dsw-radius-xl, 20px) 0;
}

/* ---------- 弹层宿主（v0.58.0 / R-74 / 提案 0070）：单条任务详情挂在 --detail 尺寸档里 ----------
   同一个 TaskDetail，在看板里是叠在列上的抽屉（absolute / 左边框 / 自身底色），
   在弹层里则是卡片的唯一内容：不再叠加、不再自带边框与底色，高度由卡片决定。 */
.vibe-overlay-card--detail .vibe-root[data-vibe-task-detail-panel] {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  padding: 0;
  overflow: hidden;
}
.vibe-overlay-card--detail .vibe-task-drawer {
  position: static;
  flex: 1 1 auto;
  width: 100%;
  min-height: 0;
  padding: 0;
  border-left: 0;
  background: transparent;
  box-shadow: none;
}

.vibe-task-worktree-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.vibe-task-worktree-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}
.vibe-task-worktree-row .vibe-field-label {
  flex: 0 0 48px;
}
.vibe-task-worktree-path {
  overflow-wrap: anywhere;
  word-break: break-all;
}
.vibe-task-worktree-conflicts {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.vibe-task-worktree-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

/* ---------- 任务卡（标题 / 优先级点 / 标签 / 项目短名 / 状态下拉） ---------- */
.vibe-task-card {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
  padding: 8px;
  border: 0.5px solid var(--dsw-alias-border-l3, #ffffff29);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-settings-card-fill, #2c2c2e);
}
.vibe-task-open {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.vibe-task-title {
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 12.5px;
  font-weight: 500;
  line-height: 18px;
}
.vibe-task-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.vibe-priority-dot {
  flex: 0 0 auto;
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--dsw-alias-label-caption, #81858c);
}
.vibe-priority-dot[data-priority="low"] { background: var(--dsw-alias-state-success-secondary, #4ed17e); }
.vibe-priority-dot[data-priority="medium"] { background: var(--dsw-alias-state-business-primary, #7aaaff); }
.vibe-priority-dot[data-priority="high"] { background: var(--dsw-alias-state-warn-secondary, #f7ad31); }
.vibe-priority-dot[data-priority="urgent"] { background: var(--dsw-alias-state-error-primary, #f25a5a); }
.vibe-task-project {
  overflow: hidden;
  max-width: 100%;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 10.5px;
  line-height: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-task-label {
  flex: 0 0 auto;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-3, #353638);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 10px;
  line-height: 16px;
}
/* ---------- 拖拽改状态（v0.16.2）：整卡可拖、整列可放置，悬停列高亮 ---------- */
.vibe-task-card { cursor: grab; }
.vibe-task-card[data-dragging="true"] { opacity: 0.55; cursor: grabbing; }
.vibe-board-col,
.vibe-task-card { transition: border-color 0.12s ease, background-color 0.12s ease, opacity 0.12s ease; }
.vibe-board-col[data-drag-over="true"] {
  border-color: var(--dsw-alias-state-business-primary, #7aaaff);
  background: var(--dsw-alias-bg-layer-2, #1f2022);
}
.vibe-task-empty-col {
  padding: 6px 2px;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 16px;
}

/* ---------- 列内新建草稿卡 ---------- */
.vibe-task-composer {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px;
  border: 0.5px dashed var(--dsw-alias-border-l3, #ffffff29);
  border-radius: var(--dsw-radius-md, 12px);
}
.vibe-task-composer .vibe-input { height: 28px; font-size: 12px; }
.vibe-task-composer-actions { display: flex; flex-wrap: wrap; gap: 6px; }
.vibe-task-composer-actions .vibe-btn { height: 26px; padding: 0 8px; font-size: 11px; }

/* ---------- 筛选栏 ---------- */
.vibe-task-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 10px;
  margin-top: 16px;
}
.vibe-task-filter {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 132px;
}
.vibe-task-filter .vibe-input,
.vibe-task-filter .vibe-select { height: 28px; font-size: 12px; }
.vibe-task-filter--check { min-width: 0; justify-content: flex-end; }
.vibe-task-filter--check .vibe-check-label { font-size: 12px; }
.vibe-task-empty { margin-top: 12px; color: var(--dsw-alias-label-caption, #81858c); font-size: 12px; line-height: 18px; }
.vibe-task-board-hint { margin-top: 8px; color: var(--dsw-alias-label-caption, #81858c); font-size: 12px; line-height: 18px; }

/* ---------- 详情抽屉（页内，不占新宿主座位） ---------- */
.vibe-task-drawer {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 2;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: min(420px, 100%);
  padding: 16px;
  overflow: hidden auto;
  border-left: 0.5px solid var(--dsw-alias-border-l3, #ffffff29);
  background: var(--dsw-alias-bg-layer-2, #1f2022);
  box-shadow: -8px 0 24px var(--dsw-alias-bg-layer-1, #232324);
}
.vibe-task-drawer-head { display: flex; align-items: center; gap: 8px; }
.vibe-task-drawer-title {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 14px;
  font-weight: 500;
  line-height: 22px;
}
.vibe-task-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
/* R-85（提案 0081）：预选项目的来源说明（项目卡拖进待办块带来的）。与看板同色调，不写死主题色（D22）。 */
.vibe-task-seeded-note {
  margin: 0;
  padding: 6px 8px;
  border-radius: var(--dsw-radius-sm, 8px);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 12%, transparent);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 11px;
  line-height: 16px;
  overflow-wrap: anywhere;
}
.vibe-task-seeded-note .vibe-code { color: var(--dsw-alias-label-primary, #f9fafb); }
.vibe-task-field .vibe-input,
.vibe-task-field .vibe-select { height: 30px; font-size: 12px; }
.vibe-task-body-input {
  box-sizing: border-box;
  width: 100%;
  min-height: 96px;
  padding: 8px 10px;
  border: 0.5px solid var(--dsw-alias-border-l4, #fff3);
  border-radius: var(--dsw-radius-md, 12px);
  outline: none;
  resize: vertical;
  background: var(--dsw-alias-bg-layer-1, #232324);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  white-space: pre-wrap;
}
.vibe-task-body-field { position: relative; min-width: 0; }
/* 正文的技能检索下拉（v0.66.0 / R-79）不占文档流、不顶动表单。
   v0.69.0 / R-82：菜单改「贴 / 那一行」弹出——left / width / maxHeight / top|bottom 由 kernel
   量测后写成内联样式（uiMentionLayerOf），本块只留定位壳；菜单本体样式在 kernel 基础块
   （.vibe-ui-mention*）。量不到锚点（探针 / 老浏览器）时 data-vibe-task-mention-place="none"
   退回「输入框下方整宽」，行为与 v0.68.0 相同。 */
.vibe-task-mention {
  position: absolute;
  z-index: 30;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.vibe-task-mention[data-vibe-task-mention-place='none'] {
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  max-height: 240px;
}
.vibe-task-row { display: flex; flex-wrap: wrap; gap: 8px; }
.vibe-task-row > .vibe-task-field { flex: 1 1 140px; }
.vibe-task-body-text {
  margin: 0;
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 12px;
  line-height: 18px;
  white-space: pre-wrap;
}
.vibe-task-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.vibe-activity {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.vibe-activity-row {
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 16px;
}

/* ---------- 派单（v0.17.0 / R-26）：页头计数 + 暂停、卡片「已派单」、抽屉会话 / 兜底 ---------- */
.vibe-dispatch-bar {
  box-sizing: border-box;
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  border: 0.5px solid var(--dsw-alias-border-l3, #ffffff29);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, #232324);
}
.vibe-dispatch-count {
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
}
.vibe-dispatch-state {
  color: var(--dsw-alias-state-warn-secondary, #f7ad31);
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
}
.vibe-dispatch-toggle {
  box-sizing: border-box;
  height: 24px;
  padding: 0 8px;
  border: 0.5px solid var(--dsw-alias-border-l3, #ffffff29);
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font: inherit;
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
  cursor: pointer;
}
@media (hover: hover) {
  .vibe-dispatch-toggle:hover { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); color: var(--dsw-alias-label-primary, #f9fafb); }
}
.vibe-dispatch-toggle:focus-visible,
.vibe-task-open-session:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #7aaaff));
  outline-offset: 2px;
}
.vibe-task-dispatch {
  align-self: flex-start;
  padding: 0 6px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 18%, transparent);
  color: var(--dsw-alias-state-business-primary, #7aaaff);
  font-size: 10px;
  font-weight: 500;
  line-height: 16px;
  white-space: nowrap;
}
.vibe-task-handoff {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 8px;
  border-top: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
}
.vibe-task-session-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.vibe-task-session-row .vibe-code {
  overflow: hidden;
  max-width: 100%;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-task-handoff-failed {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 32%, transparent);
  border-radius: var(--dsw-radius-md, 12px);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 10%, transparent);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 12px;
  line-height: 18px;
}

/* ---------- 看板自己的滚动条（横向） ---------- */
.vibe-board { scrollbar-width: thin; scrollbar-color: var(--dsw-alias-scrollbar-bg-l2, #545557) transparent; }
.vibe-board::-webkit-scrollbar { width: 5px; height: 5px; }
.vibe-board::-webkit-scrollbar-thumb { border-radius: 999px; background: var(--dsw-alias-scrollbar-bg-l2, #545557); }
.vibe-board::-webkit-scrollbar-thumb:hover { background: var(--dsw-alias-scrollbar-hover-l2, #65676b); }
.vibe-board::-webkit-scrollbar-track { background: transparent; }
`

registerStyleBlock('tasks', TASKS_STYLES)
