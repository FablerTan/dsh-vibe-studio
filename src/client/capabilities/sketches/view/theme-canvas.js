/**
 * dsh-vibe-studio — client View：sketches 样式块 · 画布壳与四态摆放（R-59 / 提案 0055；R-95 / 提案 0094）
 *
 * 右栏画布根（容器查询的容器）/ 页态顶栏与入口 / 画布主体（四态共用一份 DOM）/ 模块分块 / 四态摆放。
 * 分节顺序由 theme.js 汇总（SKETCHES_STYLES = canvas + immersive + size + home + pages + notices），
 * 这里只放「壳与摆放」，不写任何内容面板的样式。
 */
const SKETCHES_CANVAS_STYLES = `
/* ---------- 右栏画布根（容器查询的容器） ---------- */
.vibe-ui-canvas {
  box-sizing: border-box;
  /* 抽屉 / 悬浮球用绝对定位，根节点当定位上下文 */
  position: relative;
  /* 宽度仍是容器查询的容器（摆放由 JS 落 data-vibe-ui-layout，宽度相关的细节交给容器查询） */
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  gap: 8px;
  height: 100%;
  min-height: 0;
  padding: 8px;
}
.vibe-ui-canvas-head {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.vibe-ui-canvas-head-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
/* 页态顶栏的页面标题（R-76：下拉退役，标题只读显示；返回入口是「← 主页」） */
.vibe-ui-canvas-title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 12px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-ui-back { flex: 0 0 auto; }
/* 「会话头部」一键入口按钮（list 座位，纯文字 + 小图标） */
.vibe-ui-seat-action {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 8px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}
.vibe-ui-seat-action:hover {
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.vibe-ui-seat-action-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ---------- 画布主体：四态共用一份 DOM（S / T / S2 / P 见下方摆放段） ---------- */
.vibe-ui-stage {
  display: flex;
  flex: 1 1 auto;
  gap: 8px;
  min-width: 0;
  min-height: 0;
}
/* 预览舱**自己是 flex 容器**：唯一的子元素 .vibe-ui-preview 才能撑满高度。 */
.vibe-ui-stage-preview {
  position: relative;
  display: flex;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 120px;
  overflow: hidden;
}
/* 下方面板：grid 两个 pane（元素树 / 标注）+ 状态提示；T 态换成左右两列（见四态段）。 */
.vibe-ui-stage-below {
  display: grid;
  flex: 1 1 auto;
  gap: 8px;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto minmax(0, 1fr) minmax(0, 1fr);
  grid-template-areas: 'notices' 'tree' 'annotations';
}
.vibe-ui-notices {
  grid-area: notices;
  min-width: 0;
  max-height: 40%;
  overflow: hidden auto;
}
/* pane：默认不画，四态段里按摆放显示（同一份 DOM 换 CSS）。 */
.vibe-ui-pane {
  display: none;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  min-height: 96px;
  padding: 8px;
  overflow: hidden auto;
}
.vibe-ui-pane:where([data-vibe-ui-pane='tree']) { grid-area: tree; }
.vibe-ui-pane:where([data-vibe-ui-pane='annotations']) { grid-area: annotations; }
.vibe-ui-pane-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding: 2px 2px 4px;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
}
.vibe-ui-pane-head strong { color: var(--dsw-alias-label-secondary, #cfd3d6); font-weight: 500; }
/* 选中卡：并进「标注」面板（选中时出现）；面板自己滚，卡片不单独占一列。 */
.vibe-ui-selection-card {
  flex: 0 0 auto;
  max-height: 46%;
  overflow: hidden auto;
}
/* P 态底部三 tab：其它摆放一律不画（display 由四态段打开）。 */
.vibe-ui-tabs {
  display: none;
  flex: 0 0 auto;
  gap: 4px;
}
.vibe-ui-tab {
  flex: 1 1 0;
  padding: 6px 0;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-caption, #81858c);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}
.vibe-ui-tab[data-active='true'] {
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.vibe-ui-tab[data-warn='true'] {
  border-color: var(--dsw-alias-state-warn-primary, #d9a441);
  color: var(--dsw-alias-state-warn-primary, #d9a441);
}
/* 悬空的非颜色信号：标注 tab 上一个小「!」（收起态也不能只靠颜色）。 */
.vibe-ui-tab-warn {
  margin-left: 3px;
  font-weight: 700;
}

/* ---------- 模块分块（v0.61.0 / 画布标注 a-1 落地） ----------
 * 用户原话：「这个模块和其他模块的分界线不明显，在边缘加上外框线，使整体能一眼看出界面分了几块」。
 * 以前宽栏只靠 8px 间隙分隔：预览是白页、面板是透底，元素树 / 检查器 / 选中卡与宿主底糊成一片。
 * 现在每个模块都是**一块卡面**——背景 bg-layer-1 + 外框 border-l3 + 圆角 md，块间留 8px 缝露出宿主底，
 * 「顶栏 | 预览 | 元素树 | 检查器（分段内容 / 选中卡）」一眼可见。三种摆放共用这套面（同一份 DOM）。
 * 令牌一律带 fallback（INV-4 / D22）：拿不到宿主令牌时仍是深色卡面，不写死主题色。 */
.vibe-ui-canvas {
  --vibe-ui-card-bg: var(--dsw-alias-bg-layer-1, #232324);
  --vibe-ui-card-line: var(--dsw-alias-border-l3, #ffffff29);
  --vibe-ui-card-radius: var(--dsw-radius-md, 12px);
}
.vibe-ui-canvas-head {
  position: relative; /* 「排版」菜单的定位包含块（R-96） */
  padding: 6px 8px;
  border: 0.5px solid var(--vibe-ui-card-line);
  border-radius: var(--vibe-ui-card-radius);
  background: var(--vibe-ui-card-bg);
}
/* 预览舱：白页面前后都要有边界，圆角连同内部 iframe 一起裁（overflow 已在上面设好）。 */
.vibe-ui-stage-preview {
  border: 0.5px solid var(--vibe-ui-card-line);
  border-radius: var(--vibe-ui-card-radius);
  background: var(--vibe-ui-card-bg);
}
/* 下方面板的每块内容：元素树 / 分段内容（标注 / 组件）/ 选中卡，各自一面。 */
.vibe-ui-stage-below > .vibe-ui-pane,
.vibe-ui-stage-below > .vibe-ui-selection-card {
  padding: 8px;
  border: 0.5px solid var(--vibe-ui-card-line);
  border-radius: var(--vibe-ui-card-radius);
  background: var(--vibe-ui-card-bg);
}

/* ---------- 四态摆放（R-95 / 提案 0094）----------
 * 判据（右栏内宽 660 + 页面比例 r = 宽/高 < 0.6）：纯函数在 use-ui-canvas.js，值落在根节点
 * data-vibe-ui-layout = s / t / s2 / p。同一份 DOM 只换摆放：
 *   s  = 宽 + 竖页：页面左，右侧上下「元素树 / 标注」
 *   t  = 宽 + 方/宽页：页面上（56%），下方左右「元素树 | 标注」
 *   s2 = 窄 + 方/宽页：上页面（46%）/ 中元素树 / 下标注
 *   p  = 窄 + 竖页：页面铺满，底部三 tab（页面 / 元素树 / 标注）
 */
.vibe-ui-canvas[data-vibe-ui-layout='s'] .vibe-ui-stage {
  flex-direction: row;
  align-items: stretch;
}
.vibe-ui-canvas[data-vibe-ui-layout='s'] .vibe-ui-stage-preview { flex: 1 1 auto; }
.vibe-ui-canvas[data-vibe-ui-layout='s'] .vibe-ui-stage-below {
  flex: 0 0 auto;
  width: min(44%, 340px);
  min-width: 240px;
  grid-template-rows: auto minmax(0, 1fr) minmax(0, 1fr);
}
.vibe-ui-canvas[data-vibe-ui-layout='s'] .vibe-ui-pane { display: flex; }

.vibe-ui-canvas[data-vibe-ui-layout='t'] .vibe-ui-stage { flex-direction: column; }
.vibe-ui-canvas[data-vibe-ui-layout='t'] .vibe-ui-stage-preview { flex: 0 0 56%; min-height: 0; }
.vibe-ui-canvas[data-vibe-ui-layout='t'] .vibe-ui-stage-below {
  flex: 1 1 auto;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-areas: 'notices notices' 'tree annotations';
}
.vibe-ui-canvas[data-vibe-ui-layout='t'] .vibe-ui-pane { display: flex; }

.vibe-ui-canvas[data-vibe-ui-layout='s2'] .vibe-ui-stage { flex-direction: column; }
.vibe-ui-canvas[data-vibe-ui-layout='s2'] .vibe-ui-stage-preview { flex: 0 0 46%; min-height: 0; }
.vibe-ui-canvas[data-vibe-ui-layout='s2'] .vibe-ui-pane { display: flex; }

/* P：页面铺满；切到元素树 / 标注时页面让位、内容区占上方，tab 永远在底部不动。 */
.vibe-ui-canvas[data-vibe-ui-layout='p'] .vibe-ui-stage { flex-direction: column; }
.vibe-ui-canvas[data-vibe-ui-layout='p'] .vibe-ui-stage-preview { flex: 1 1 auto; }
.vibe-ui-canvas[data-vibe-ui-layout='p'] .vibe-ui-stage-below {
  display: none;
  flex: 1 1 auto;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-areas: 'notices' 'pane';
}
.vibe-ui-canvas[data-vibe-ui-layout='p'] .vibe-ui-tabs { display: flex; }
.vibe-ui-canvas[data-vibe-ui-layout='p'][data-vibe-ui-tab='tree'] .vibe-ui-stage-preview,
.vibe-ui-canvas[data-vibe-ui-layout='p'][data-vibe-ui-tab='annotations'] .vibe-ui-stage-preview { display: none; }
.vibe-ui-canvas[data-vibe-ui-layout='p'][data-vibe-ui-tab='tree'] .vibe-ui-stage-below,
.vibe-ui-canvas[data-vibe-ui-layout='p'][data-vibe-ui-tab='annotations'] .vibe-ui-stage-below { display: grid; }
.vibe-ui-canvas[data-vibe-ui-layout='p'][data-vibe-ui-tab='tree'] .vibe-ui-pane:where([data-vibe-ui-pane='tree']),
.vibe-ui-canvas[data-vibe-ui-layout='p'][data-vibe-ui-tab='annotations'] .vibe-ui-pane:where([data-vibe-ui-pane='annotations']) {
  display: flex;
  grid-area: pane;
}
`
