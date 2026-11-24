/**
 * dsh-vibe-studio — client View：sketches 能力样式块（R-59 / 提案 0055；R-60 / 提案 0056 起右栏 tab）
 *
 * 只放「画布壳 / 页面清单 / 元素树 / iframe 预览 / 检查器 / 组件库 / 差异」这些分节，经
 * `registerStyleBlock('sketches', …)` 追加进 kernel 那个唯一的样式标签。
 * 宽度自适应（<560px 单列 / >=560px 上预览 + 下两列）用**容器查询**做在 `.vibe-ui-canvas` 上：
 * 判据是画布自己的宽度，不是窗口宽度、也不是 `tabInfo.sidebar.fullscreen`（宿主那个标志只看视口 <768）。
 *
 * 纪律（INV-4 / D22 / D27）：类名统一 `vibe-ui-*`；颜色 / 圆角 / 字体消费宿主令牌并带 fallback；
 * 不写无 fallback 的写死颜色，不引第三方 CSS / 图标包。iframe 内部是被预览页面自己的 CSS 世界，
 * 本样式块不穿透（高亮 / 占位样式由 View 注入到 iframe 文档里）。
 */
const SKETCHES_STYLES = `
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

/* ---------- 画布主体：上预览 + 下（分段 / 分段内容 / 选中卡） ---------- */
.vibe-ui-stage {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 6px;
  min-height: 0;
}
/* 预览舱**自己是 flex 容器**：唯一的子元素 .vibe-ui-preview 才能撑满高度，
 * 否则 iframe 退回 300x150 的默认尺寸，右栏下方留出一大片空白（v0.45.1 修的正是这个）。 */
.vibe-ui-stage-preview {
  /* 瞬时提示浮层的定位上下文（v0.48.0 / R-63）：浮层挂在预览舱里，绝不盖住顶栏按钮，
   * 也不会在外面撑出高度（绝对定位的子元素不参与排版）。 */
  position: relative;
  display: flex;
  flex: 1 1 55%;
  min-height: 120px;
  overflow: hidden;
}
.vibe-ui-stage-below {
  display: flex;
  flex: 1 1 45%;
  flex-direction: column;
  gap: 6px;
  min-height: 0;
  /* 内容超一屏时让这一列自己滚（以前直接裁掉选中卡底部）；宽栏由容器查询改成 grid 再覆盖。 */
  overflow: hidden auto;
}
.vibe-ui-segments {
  display: flex;
  flex: 0 0 auto;
  gap: 4px;
}
.vibe-ui-seg {
  flex: 1 1 0;
  padding: 4px 0;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-caption, #81858c);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}
.vibe-ui-seg[data-warn='true'] {
  border-color: var(--dsw-alias-state-warn-primary, #d9a441);
  color: var(--dsw-alias-state-warn-primary, #d9a441);
}
.vibe-ui-seg[data-active='true'] {
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  color: var(--dsw-alias-label-primary, #f9fafb);
}
/* 分段内容舱：窄栏按 data-segment 显隐其一；宽栏由下方容器查询摆成 grid 区。 */
.vibe-ui-pane {
  display: none;
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden auto;
}
.vibe-ui-canvas:where([data-segment='tree']) .vibe-ui-pane:where([data-vibe-ui-pane='tree']),
.vibe-ui-canvas:where([data-segment='annotations']) .vibe-ui-pane:where([data-vibe-ui-pane='annotations']),
.vibe-ui-canvas:where([data-segment='palette']) .vibe-ui-pane:where([data-vibe-ui-pane='palette']) {
  display: flex;
  flex-direction: column;
}
.vibe-ui-pane:where([data-vibe-ui-pane='annotations']) > .vibe-ui-section,
.vibe-ui-pane:where([data-vibe-ui-pane='palette']) > .vibe-ui-section { flex: 0 0 auto; }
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
/* 选中卡：窄栏贴在分段内容下方常驻；宽栏落到右列底行（见容器查询）。 */
.vibe-ui-selection-card {
  flex: 0 0 auto;
  max-height: 46%;
  overflow: hidden auto;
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

/* ---------- 宽栏（>= 560px）：上预览通栏 + 下两列 ----------
 * 例：360px 停靠 = 单列；拖宽 / 全屏跨过 560px = 左树常驻 + 右（分段内容 + 选中卡）。
 * 同一份 DOM 只换摆放：左列 grid-area: tree 常驻，右列分三段（分段 / 内容 / 选中卡）。
 * 分段里的「元素」在宽栏没有意义（左列常驻树），隐藏它；data-segment=tree 时右列给「标注」。 */
@container (min-width: 560px) {

  .vibe-ui-canvas[data-vibe-ui-layout='stack'] .vibe-ui-stage {
    display: grid;
    grid-template-rows: minmax(0, 55%) minmax(0, 1fr);
    gap: 8px;
  }
  .vibe-ui-canvas[data-vibe-ui-layout='stack'] .vibe-ui-stage-preview { min-height: 0; }
  .vibe-ui-canvas[data-vibe-ui-layout='stack'] .vibe-ui-stage-below {
    display: grid;
    grid-template-columns: minmax(160px, 38%) minmax(0, 1fr);
    /* v0.61.0：内容格保底 72px（卡面下挤成一条空框最难认），再多就整列滚动，不裁内容。 */
    grid-template-rows: auto auto minmax(72px, 1fr) auto;
    grid-template-areas:
      'tree notices'
      'tree segments'
      'tree content'
      'tree selection';
    gap: 8px;
    overflow: hidden auto;
  }
  /* 状态提示在宽栏落「右列顶部」（R-69）；行高 auto，提示再多也只在这一格内部滚动。
     grid 里的百分比 max-height 基准不确定，这里给固定上限，避免长提示把内容区挤成 0。 */
  .vibe-ui-canvas[data-vibe-ui-layout='stack'] .vibe-ui-notices { grid-area: notices; max-height: 160px; }
  .vibe-ui-canvas[data-vibe-ui-layout='stack'] .vibe-ui-segments { grid-area: segments; }
  .vibe-ui-canvas[data-vibe-ui-layout='stack'] .vibe-ui-stage-below .vibe-ui-pane:where([data-vibe-ui-pane='tree']) {
    display: flex;
    flex-direction: column;
    grid-area: tree;
    overflow: hidden auto;
  }
  .vibe-ui-canvas[data-vibe-ui-layout='stack'] .vibe-ui-stage-below .vibe-ui-pane:where([data-vibe-ui-pane='annotations']),
  .vibe-ui-canvas[data-vibe-ui-layout='stack'] .vibe-ui-stage-below .vibe-ui-pane:where([data-vibe-ui-pane='palette']) { grid-area: content; }
  .vibe-ui-canvas[data-vibe-ui-layout='stack'] .vibe-ui-stage-below .vibe-ui-selection-card {
    grid-area: selection;
    max-height: none;
  }
  .vibe-ui-canvas[data-vibe-ui-layout='stack'] .vibe-ui-segments .vibe-ui-seg:where([data-vibe-ui-segment='tree']) { display: none; }
  .vibe-ui-canvas[data-vibe-ui-layout='stack']:where([data-segment='annotations']) .vibe-ui-stage-below .vibe-ui-pane:where([data-vibe-ui-pane='annotations']),
  .vibe-ui-canvas[data-vibe-ui-layout='stack']:where([data-segment='palette']) .vibe-ui-stage-below .vibe-ui-pane:where([data-vibe-ui-pane='palette']),
  .vibe-ui-canvas[data-vibe-ui-layout='stack']:where([data-segment='tree']) .vibe-ui-stage-below .vibe-ui-pane:where([data-vibe-ui-pane='annotations']) {
    display: flex;
    flex-direction: column;
  }
}

/* 窄栏（< 560px）单列：内容格保底 96px + 整列可滚。提示条一出现就把元素树挤成「只剩标题」
 * 的旧行为在卡面下更显眼（一个空框），所以给个下限，多出来的高度交给这一列自己滚。 */
@container (max-width: 559px) {
  .vibe-ui-canvas .vibe-ui-stage-below > .vibe-ui-pane { min-height: 96px; }
}

/* ---------- 摆放跟随页面比例（提案 0058 / R-62）----------
 * 摆放值由 JS 落在根节点 data-vibe-ui-layout 上（stack / side / focus），**同一份 DOM 只换摆放**：
 *   stack = 横状页面（或量不到固有尺寸）→ 上面那套「上预览 + 下两列 / 窄栏单列」不动；
 *   side  = 竖状 + 右栏够宽 → 预览在左、元素树 / 标注 / 组件 / 选中卡在右列全常驻；
 *   focus = 竖状 + 右栏窄 → 预览铺满整栏，其余进右下悬浮球 + 底部抽屉（点击 / 选中元素拉起）。
 * 判据（固有比例、右栏内宽阈值）在 constants.js 的 UI_LAYOUT 一份，纯函数在 use-ui-canvas.js。
 */
.vibe-ui-balls {
  display: none;
  position: absolute;
  right: 10px;
  bottom: 10px;
  z-index: 6;
  flex-direction: column;
  gap: 8px;
}
.vibe-ui-ball {
  position: relative;
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: 50%;
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font: inherit;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  box-shadow: 0 4px 14px #00000055;
}
.vibe-ui-ball[data-warn='true'] {
  border-color: var(--dsw-alias-state-warn-primary, #d9a441);
  color: var(--dsw-alias-state-warn-primary, #d9a441);
}
/* 悬空的非颜色信号：球左上角一个「!」（抽屉收起时只靠颜色 = 违反「状态不靠颜色单打」）。 */
.vibe-ui-ball-warn {
  position: absolute;
  top: -2px;
  left: -2px;
  width: 14px;
  height: 14px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--dsw-alias-state-warn-primary, #d9a441);
  color: #1a1a1a;
  font-size: 9px;
  font-weight: 700;
  line-height: 1;
}
.vibe-ui-ball[data-active='true'] {
  background: var(--dsw-alias-bg-layer-3, #333436);
  color: var(--dsw-alias-label-primary, #f9fafb);
}
@media (hover: hover) {
  .vibe-ui-ball:hover { color: var(--dsw-alias-label-primary, #f9fafb); }
}
.vibe-ui-ball-dot {
  position: absolute;
  top: -2px;
  right: -2px;
  min-width: 15px;
  height: 15px;
  padding: 0 4px;
  display: grid;
  place-items: center;
  border-radius: 999px;
  background: var(--dsw-alias-state-warning-primary, #d9a441);
  color: #1a1a1a;
  font-size: 9px;
  font-weight: 700;
}
/* 抽屉把手行：只在 focus 态出现（同一份 DOM，CSS 切换） */
.vibe-ui-sheet-head {
  display: none;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
  padding: 0 2px 4px;
}
.vibe-ui-sheet-grip {
  width: 26px;
  height: 3px;
  border-radius: 999px;
  background: var(--dsw-alias-border-l2, #ffffff3d);
}
.vibe-ui-sheet-title {
  flex: 1 1 auto;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
}
.vibe-ui-sheet-close {
  flex: 0 0 auto;
  width: 22px;
  height: 20px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
@media (hover: hover) {
  .vibe-ui-sheet-close:hover {
    background: var(--dsw-alias-bg-layer-3, #333436);
    color: var(--dsw-alias-label-primary, #f9fafb);
  }
}
/* 隐藏的量测帧（提案 0058）：固定定位到视口外，不占布局、不进滚动区、不接事件。
 * 它只负责量「固有外框」和「固有宽下的页高」，尺寸由 JS 在量测过程中改写。 */
.vibe-ui-probe-frame {
  position: fixed;
  left: -20000px;
  top: 0;
  width: 1280px;
  height: 900px;
  border: 0;
  visibility: hidden;
  pointer-events: none;
}

/* 竖状时预览恒为「按固有宽渲染 + 整页缩」，档位控件不再出现（也别压住页面内容） */
.vibe-ui-canvas:where([data-vibe-ui-layout='side'], [data-vibe-ui-layout='focus']) .vibe-ui-zoom-toolbar { display: none; }

/* A 态：预览在左、面板在右 */
.vibe-ui-canvas[data-vibe-ui-layout='side'] .vibe-ui-stage {
  display: flex;
  flex-direction: row;
  align-items: stretch;
  gap: 8px;
}
.vibe-ui-canvas[data-vibe-ui-layout='side'] .vibe-ui-stage-preview {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
}
.vibe-ui-canvas[data-vibe-ui-layout='side'] .vibe-ui-stage-below {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  gap: 6px;
  width: min(44%, 360px);
  min-width: 240px;
  overflow: hidden;
}
/* A 态不分段：三块内容全常驻可见（右列够高，点标签切反而多一步） */
.vibe-ui-canvas[data-vibe-ui-layout='side'] .vibe-ui-segments { display: none; }
.vibe-ui-canvas[data-vibe-ui-layout='side'] .vibe-ui-pane:where([data-vibe-ui-pane='tree']),
.vibe-ui-canvas[data-vibe-ui-layout='side'] .vibe-ui-pane:where([data-vibe-ui-pane='annotations']) {
  display: flex;
  flex-direction: column;
  /* basis 0：两块平分剩余高度并各自内部滚动，块多的右列也不会把选中卡挤出可视区 */
  flex: 1 1 0;
  min-height: 56px;
}
.vibe-ui-canvas[data-vibe-ui-layout='side'] .vibe-ui-pane:where([data-vibe-ui-pane='palette']) {
  display: flex;
  flex-direction: column;
  flex: 0 0 auto;
  max-height: 92px;
}
.vibe-ui-canvas[data-vibe-ui-layout='side'] .vibe-ui-selection-card { max-height: 40%; }

/* B 态：整栏只放预览，其余进悬浮球 + 底部抽屉 */
.vibe-ui-canvas[data-vibe-ui-layout='focus'] .vibe-ui-stage {
  display: flex;
  flex-direction: column;
}
.vibe-ui-canvas[data-vibe-ui-layout='focus'] .vibe-ui-stage-preview {
  flex: 1 1 auto;
  min-height: 0;
}
.vibe-ui-canvas[data-vibe-ui-layout='focus'] .vibe-ui-balls { display: flex; }
/* 抽屉拉开时球隐去：它们是「收起态」的入口，浮在抽屉上既挡内容又没意义（收起用 ✕ / Esc） */
.vibe-ui-canvas[data-vibe-ui-layout='focus'][data-sheet-open='true'] .vibe-ui-balls {
  opacity: 0;
  pointer-events: none;
}
.vibe-ui-canvas[data-vibe-ui-layout='focus'] .vibe-ui-sheet-head { display: flex; }
.vibe-ui-canvas[data-vibe-ui-layout='focus'] .vibe-ui-stage-below {
  position: absolute;
  left: 8px;
  right: 8px;
  bottom: 8px;
  z-index: 7;
  display: flex;
  flex-direction: column;
  gap: 6px;
  height: 66%;
  max-height: 560px;
  padding: 8px;
  overflow: hidden;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-md, 12px);
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #232324) 94%, transparent);
  box-shadow: 0 -10px 28px #00000066;
  transform: translateY(calc(100% + 16px));
  transition: transform 160ms ease-out;
}
.vibe-ui-canvas[data-vibe-ui-layout='focus'][data-sheet-open='true'] .vibe-ui-stage-below { transform: none; }
/* 收起时它在屏幕外，但仍会吃掉预览角落的点击：直接不接事件 */
.vibe-ui-canvas[data-vibe-ui-layout='focus']:not([data-sheet-open='true']) .vibe-ui-stage-below { pointer-events: none; }
.vibe-ui-canvas[data-vibe-ui-layout='focus'] .vibe-ui-selection-card { max-height: 38%; }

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

/* ---------- 元素树 ---------- */
.vibe-ui-tree {
  flex: 1 1 auto;
  min-height: 0;
  padding: 4px 0;
  overflow: hidden auto;
}
.vibe-ui-row {
  display: flex;
  align-items: baseline;
  gap: 6px;
  width: 100%;
  padding: 3px 8px 3px 0;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  text-align: left;
  cursor: pointer;
  white-space: nowrap;
}
@media (hover: hover) {
  .vibe-ui-row:hover { background: var(--dsw-alias-bg-layer-3, #333436); }
}
.vibe-ui-row[data-selected='true'] {
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 18%, transparent);
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.vibe-ui-row[data-no-id='true'] { color: var(--dsw-alias-label-caption, #81858c); }
.vibe-ui-row-tag {
  color: var(--dsw-alias-state-business-primary, #4c8dff);
  font-family: var(--dsh-font-family-code-default, ui-monospace, monospace);
}
.vibe-ui-row-id {
  overflow: hidden;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-family: var(--dsh-font-family-code-default, ui-monospace, monospace);
  font-size: 11px;
  text-overflow: ellipsis;
}
.vibe-ui-row-cls, .vibe-ui-row-text {
  overflow: hidden;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  text-overflow: ellipsis;
}

/* ---------- iframe 预览 + 缩放舞台（R-61 / 提案 0057） ---------- */
/* 预览舱自己铺满：舞台按档位算出「缩放后的真实占位」再由这里居中；比例 1 时不加 transform。 */
.vibe-ui-preview {
  position: relative;
  box-sizing: border-box;
  display: flex;
  flex: 1 1 auto;
  align-items: flex-start;
  justify-content: center;
  min-width: 0;
  min-height: 0;
  background: #fff;
  overflow: hidden auto;
}
/* transform 不参与布局，所以外面这层用换算后的像素尺寸撑出真实占位（窄屏时两侧留白居中）。 */
.vibe-ui-zoom-center {
  position: relative;
  flex: 0 0 auto;
  min-width: 0;
  min-height: 0;
}
.vibe-ui-zoom-stage {
  position: relative;
  overflow: hidden;
}
.vibe-ui-frame {
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
  background: #fff;
}
/* 比例控件：浮在预览右上角（只有它自己收点击，页面点选照常） */
.vibe-ui-zoom-toolbar {
  position: absolute;
  top: 6px;
  right: 6px;
  z-index: 2;
  display: flex;
  gap: 2px;
  padding: 2px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #232324) 88%, transparent);
}
.vibe-ui-zoom-btn {
  padding: 2px 8px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font: inherit;
  font-size: 10px;
  line-height: 14px;
  cursor: pointer;
}
.vibe-ui-zoom-btn[data-active='true'] {
  background: var(--dsw-alias-bg-layer-3, #333436);
  color: var(--dsw-alias-label-primary, #f9fafb);
}
@media (hover: hover) {
  .vibe-ui-zoom-btn:hover { color: var(--dsw-alias-label-primary, #f9fafb); }
}
.vibe-ui-no-preview {
  padding: 20px;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 12px;
  line-height: 18px;
}

/* ---------- 检查器 / 组件库 ---------- */
.vibe-ui-section { margin: 0 0 12px; }
.vibe-ui-section:last-child { margin-bottom: 0; }
.vibe-ui-section-title {
  margin: 0 0 6px;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  font-weight: 500;
  line-height: 16px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.vibe-ui-element {
  padding: 8px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  font-size: 12px;
  line-height: 18px;
}
.vibe-ui-element code {
  color: var(--dsw-alias-state-business-primary, #4c8dff);
  font-family: var(--dsh-font-family-code-default, ui-monospace, monospace);
}
.vibe-ui-element-meta { color: var(--dsw-alias-label-caption, #81858c); font-size: 11px; }
.vibe-ui-textarea {
  box-sizing: border-box;
  width: 100%;
  min-height: 84px;
  margin-top: 6px;
  padding: 8px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  resize: vertical;
}
.vibe-ui-textarea:focus {
  border-color: var(--dsw-alias-state-business-primary, #4c8dff);
  outline: none;
}
.vibe-ui-hint {
  margin: 6px 0 0;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 16px;
}
/* 标注输入里的 / 技能与 @ 页面检索（R-78）：贴在触发符号那一行的悬浮层。
   挂画布根（.vibe-ui-canvas 是定位上下文），left / top / width / max-height 由输入框量出、
   kernel/mention-anchor.js 夹取；菜单本体样式在 kernel 基础块（v0.66.0 / R-79）；
   留在滚动容器里又会被 .vibe-ui-stage-below 裁在边上。 */
.vibe-ui-mention-layer {
  position: absolute;
  z-index: 30;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.vibe-ui-palette {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.vibe-ui-chip {
  padding: 4px 8px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font: inherit;
  font-size: 11px;
  line-height: 16px;
  cursor: grab;
}
.vibe-ui-chip:active { cursor: grabbing; }
@media (hover: hover) {
  .vibe-ui-chip:hover {
    border-color: var(--dsw-alias-state-business-primary, #4c8dff);
    color: var(--dsw-alias-label-primary, #f9fafb);
  }
}
.vibe-ui-annotations {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.vibe-ui-annotation {
  padding: 7px 8px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  font-size: 11px;
  line-height: 16px;
}
/* 未完成（open）的标注卡带淡警告底色（v0.85.2 / 画布标注 a-anno-1）：一眼看出「这条还没做」；
   描边与底色都从宿主警告令牌混出来，主题换色不会失配。标记完成后回中性卡（只淡出，不染色）。 */
.vibe-ui-annotation[data-status='open'] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 55%, var(--dsw-alias-border-l1, #ffffff1f));
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 12%, var(--dsw-alias-bg-layer-2, #2a2b2d));
}
.vibe-ui-annotation[data-status='done'] { opacity: 0.6; }
.vibe-ui-annotation[data-dangling='true'] {
  border-color: var(--dsw-alias-state-warn-primary, #d9a441);
}
.vibe-ui-annotation-head {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--dsw-alias-label-caption, #81858c);
}
.vibe-ui-annotation-head code {
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-family: var(--dsh-font-family-code-default, ui-monospace, monospace);
}
.vibe-ui-annotation-prompt {
  margin: 4px 0 0;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  word-break: break-word;
}
.vibe-ui-annotation-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 4px;
}
.vibe-ui-mini {
  padding: 2px 6px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-caption, #81858c);
  font: inherit;
  font-size: 10px;
  line-height: 14px;
  cursor: pointer;
}
.vibe-ui-mini:active { color: var(--dsw-alias-label-primary, #f9fafb); }

/* 发送给会话（R-72 / 提案 0068）：与「保存」同级但不抢主按钮；业务蓝描边 + 文字，禁用态降透明度。 */
.vibe-ui-send {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
  color: var(--dsw-alias-state-business-primary, #4c8dff);
}
.vibe-ui-send:disabled {
  opacity: 0.45;
  cursor: default;
}

/* ---------- 聚焦（R-73 / 提案 0069） ---------- */
/* 聚焦舱（v0.57.1 按画布标注改）：条子进流之后预览舱改成「条在上、舞台居中」的竖排。
   - 条子不再用绝对定位浮在画面上：浮着就会压住正在看的那一块（尤其是窄栏 + 小元素时）；
   - 窗户外面的底色跟主题走（「bg-base」：夜间近黑 / 白天白），暗色下不再刷一整片刺眼的白；
   - 舞台 「margin: auto」 在剩下的空间里上下左右居中，舱里也不再滚动（居中靠的是空白，不是滚动）。 */
.vibe-ui-preview[data-vibe-ui-focusing='true'] {
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  overflow: hidden;
  background: var(--dsw-alias-bg-base, #151517);
}
.vibe-ui-preview[data-vibe-ui-focusing='true'] .vibe-ui-zoom-center {
  /* 上下左右居中：竖排里 「margin: auto」 把剩余空间平分成四份（比 「justify-content」 更稳，
     因为条子高度会随窄栏折行变化，而 auto 外边距只吃「剩下的」空间）。 */
  margin: auto;
  /* 裁剪窗口的边界：暗色下窗口是白的本来就看得见，白天（窗白背白）靠这半像素说清「看到这里为止」。 */
  border-radius: 2px;
  box-shadow: 0 0 0 0.5px var(--dsw-alias-border-l2, #ffffff1f);
}
/* 聚焦条：常驻说明「只看这一个元素」+ 出口 + 尺寸 + 比例读数 + 比例档。
   形制沿用档位控件那颗胶囊（同一套令牌），但它是舱里的第一行 —— 高度由内容撑，窄栏里允许折行。 */
.vibe-ui-focus-bar {
  position: relative;
  flex: 0 0 auto;
  align-self: stretch;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 6px 6px 0;
  padding: 3px 4px 3px 3px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 48%, transparent);
  /* 单行时看着还是胶囊（24px 高 + 12px 圆角），窄栏折成两行时不会变成一只橄榄球。 */
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 10px;
  line-height: 14px;
}
.vibe-ui-focus-back {
  flex: 0 0 auto;
  padding: 1px 8px;
  border: 0;
  border-radius: 999px;
  background: var(--dsw-alias-state-business-primary, #4c8dff);
  color: #fff;
  font: inherit;
  font-size: 10px;
  font-weight: 500;
  cursor: pointer;
}
.vibe-ui-focus-id {
  /* 允许被压缩：窄栏里 id 让位给尺寸 / 比例读数（「flex-basis: auto」 + 省略号，不挤成一团） */
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--dsw-alias-state-business-primary, #4c8dff);
  font: 10px ui-monospace, monospace;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* 比例读数（v0.57.1）：「86%」 = min(舱宽/窗口宽, 舱高/窗口高) 的实际结果，算式在 title 上。
   撞到 200% / 20% 时它显示的就是上下限 —— 「尺寸怎么定的」在这里有答案。 */
.vibe-ui-focus-scale {
  flex: 0 0 auto;
  padding: 0 5px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 16%, transparent);
  color: var(--dsw-alias-state-business-primary, #4c8dff);
  font-size: 9.5px;
  line-height: 14px;
  font-variant-numeric: tabular-nums;
}
.vibe-ui-focus-tag {
  color: var(--dsw-alias-label-caption, #81858c);
  font: 9.5px ui-monospace, monospace;
}
.vibe-ui-focus-size { color: var(--dsw-alias-label-caption, #81858c); font-size: 9.5px; }
.vibe-ui-focus-ratio {
  display: flex;
  flex: 0 0 auto;
  gap: 2px;
  margin-left: auto;
}
.vibe-ui-focus-ratio-btn {
  padding: 1px 7px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font: inherit;
  font-size: 9.5px;
  line-height: 14px;
  cursor: pointer;
}
.vibe-ui-focus-ratio-btn[data-active='true'] {
  background: var(--dsw-alias-bg-layer-3, #333436);
  color: var(--dsw-alias-label-primary, #f9fafb);
}
@media (hover: hover) {
  .vibe-ui-focus-ratio-btn:hover { color: var(--dsw-alias-label-primary, #f9fafb); }
  .vibe-ui-focus-back:hover { filter: brightness(1.08); }
}
/* 树头的「双击聚焦」一句小字：入口没人猜得到就等于没有。 */
.vibe-ui-focus-hint {
  margin-left: auto;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 10px;
}
/* 聚焦期间：范围外的树行淡化（不折叠、不隐藏 —— 折了就是「树也变了」）。 */
.vibe-ui-row[data-in-focus='false'] { opacity: 0.42; }
.vibe-ui-focus-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 6px 0 0;
}
.vibe-ui-focus-btn {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
  color: var(--dsw-alias-state-business-primary, #4c8dff);
}
.vibe-ui-focus-btn[data-state='on'] {
  background: var(--dsw-alias-state-business-primary, #4c8dff);
  border-color: var(--dsw-alias-state-business-primary, #4c8dff);
  color: #fff;
}
.vibe-ui-focus-btn:disabled {
  opacity: 0.45;
  cursor: default;
}

/* ---------- 横幅 / 问题 / 差异 ---------- */
.vibe-ui-banners { display: flex; flex-direction: column; gap: 6px; }
/* 状态提示（R-69 / 提案 0065）：住在面板里（宽栏右列顶部 / 窄栏下半 / focus 抽屉），
   不占预览前的文档流——提示条数变化不改预览舱高度，按舱高算的整页缩放比例就不会重算。
   限高 + 内部滚动：提示再长也不把元素树 / 标注挤出可视区。 */
.vibe-ui-notices {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  gap: 6px;
  max-height: min(240px, 40%);
  overflow: hidden auto;
}
.vibe-ui-banner {
  padding: 8px 10px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 12px;
  line-height: 18px;
}
.vibe-ui-banner[data-tone='ok'] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 40%, transparent);
}
.vibe-ui-banner[data-tone='error'] {
  border-color: var(--dsw-alias-state-error-primary, #f25a5a);
}
.vibe-ui-banner[data-tone='warn'] {
  border-color: var(--dsw-alias-state-warn-primary, #d9a441);
}
.vibe-ui-banner-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
}

/* ---------- 瞬时提示浮层（v0.48.0 / R-63） ----------
   挂在预览舱里（定位上下文 = .vibe-ui-stage-preview），绝对定位、不占文档流：
   出现与消失都不推动预览 / 面板 / 悬浮球 / 按钮，也不会盖住顶栏按钮。
   视觉对齐宿主自己的 toast（同一套 --dsw-alias-toast-* 令牌：两种主题下都是深色胶囊），
   淡出延迟读 View 写进来的 --vibe-ui-toast-hold（数值只在 constants.js 的 UI_TOAST 一份），
   淡出时长必须与 UI_TOAST.fadeMs 一致，否则会在淡出中途被卸载。 */
.vibe-ui-toast-layer {
  position: absolute;
  inset: 0;
  z-index: 9;
  pointer-events: none;
}
.vibe-ui-toast {
  position: absolute;
  top: 8px;
  left: 50%;
  box-sizing: border-box;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  width: max-content;
  max-width: min(440px, calc(100% - 24px));
  padding: 10px 12px;
  border-radius: var(--dsw-radius-lg, 12px);
  background: var(--dsw-alias-toast-bg, #1f2a3d);
  color: var(--dsw-alias-toast-label, #f9fafb);
  font-size: 12px;
  line-height: 18px;
  box-shadow: var(--dsw-shadow-lv3, 0 8px 24px #00000059);
  transform: translateX(-50%);
  /* 提示不拦点击（照宿主 Toast 的口径）：只有 ✕ 与正文之外的区域点穿到预览。 */
  pointer-events: none;
  animation:
    vibe-ui-toast-in 160ms ease-out,
    vibe-ui-toast-fade 1000ms ease var(--vibe-ui-toast-hold, 4000ms) forwards;
}
.vibe-ui-toast[data-tone='error'] {
  box-shadow:
    inset 0 0 0 1px var(--dsw-alias-state-error-primary, #f25a5a),
    var(--dsw-shadow-lv3, 0 8px 24px #00000059);
}
.vibe-ui-toast-text { min-width: 0; }
.vibe-ui-toast-close {
  flex: none;
  padding: 0 2px;
  border: 0;
  background: none;
  color: var(--dsw-alias-toast-action, #a8c4ff);
  font: inherit;
  line-height: inherit;
  cursor: pointer;
  pointer-events: auto;
}
@media (hover: hover) {
  .vibe-ui-toast-close:hover { opacity: 0.8; }
}
@keyframes vibe-ui-toast-in {
  from { opacity: 0; transform: translate(-50%, -6px); }
  to { opacity: 1; transform: translate(-50%, 0); }
}
@keyframes vibe-ui-toast-fade {
  to { opacity: 0; visibility: hidden; }
}
/* 减少动效：去掉滑入，只保留延时淡出（结束时刻不变）。 */
@media (prefers-reduced-motion: reduce) {
  .vibe-ui-toast {
    animation: vibe-ui-toast-fade 1000ms ease var(--vibe-ui-toast-hold, 4000ms) forwards;
  }
}
/* 未保存提示从「流内一行字」搬到这里：按钮上的黄点（位置固定，写提示词时布局零位移）。 */
.vibe-ui-canvas [data-vibe-ui-save] {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.vibe-ui-save-dot {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--dsw-alias-state-warning-primary, #d9a441);
}
.vibe-ui-problems {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 16px;
}
.vibe-ui-problems[data-has-error='true'] { color: var(--dsw-alias-state-error-primary, #f25a5a); }
.vibe-ui-problem { white-space: normal; }
.vibe-ui-diff {
  max-height: 220px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  overflow: hidden auto;
  font-family: var(--dsh-font-family-code-default, ui-monospace, monospace);
  font-size: 11px;
  line-height: 16px;
}
.vibe-ui-diff-row { padding: 1px 8px; white-space: pre-wrap; word-break: break-all; }
.vibe-ui-diff-row[data-kind='add'] { background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 14%, transparent); }
.vibe-ui-diff-row[data-kind='del'] { background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 14%, transparent); }
.vibe-ui-diff-row[data-kind='same'] { color: var(--dsw-alias-label-caption, #81858c); }
.vibe-ui-code {
  margin: 6px 0 0;
  padding: 8px;
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-family: var(--dsh-font-family-code-default, ui-monospace, monospace);
  font-size: 11px;
  line-height: 16px;
  white-space: pre-wrap;
  word-break: break-all;
}
/* ---------- 交互预览（R-94 / 提案 0093） ----------
 * 交互态只剩两样东西：交互条 + 铺满的预览。跳转只认页面里的 data-vs-nav（悬停描边在 iframe 内，
 * 由 ui-preview.js 注入），这里只管画布自己的 chrome：入口 chip、交互条、树行 / 选中卡的跳转标记。
 * 令牌一律带 fallback（INV-4 / D22），不写死主题色。 */
.vibe-ui-interactive-enter {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
  color: var(--dsw-alias-state-business-primary, #4c8dff);
}
/* 交互条：形制沿用聚焦条（画布里的第一行、可折行），但它是画布级的一块卡面。 */
.vibe-ui-nav-bar {
  flex: 0 0 auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 5px 8px;
  border: 0.5px solid var(--vibe-ui-card-line, #ffffff29);
  border-radius: var(--vibe-ui-card-radius, 12px);
  background: var(--vibe-ui-card-bg, #232324);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 10px;
  line-height: 14px;
}
.vibe-ui-nav-back {
  flex: 0 0 auto;
  padding: 1px 8px;
  border: 0;
  border-radius: 999px;
  background: var(--dsw-alias-state-business-primary, #4c8dff);
  color: #fff;
  font: inherit;
  font-size: 10px;
  font-weight: 500;
  cursor: pointer;
}
.vibe-ui-nav-crumbs {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 2px;
  min-width: 0;
  overflow: hidden;
}
.vibe-ui-nav-crumb {
  flex: 0 1 auto;
  max-width: 88px;
  padding: 0 2px;
  border: 0;
  background: transparent;
  overflow: hidden;
  color: var(--dsw-alias-state-business-primary, #4c8dff);
  font: inherit;
  font-size: 10.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}
.vibe-ui-nav-sep {
  flex: 0 0 auto;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 10px;
}
.vibe-ui-nav-current {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 10.5px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-ui-nav-right {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 6px;
  margin-left: auto;
}
.vibe-ui-nav-widths {
  display: flex;
  gap: 2px;
  padding: 1px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: 999px;
}
.vibe-ui-nav-width {
  padding: 0 6px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-caption, #81858c);
  font: inherit;
  font-size: 9.5px;
  line-height: 14px;
  cursor: pointer;
}
.vibe-ui-nav-width[data-active='true'] {
  background: var(--dsw-alias-bg-layer-3, #333436);
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.vibe-ui-nav-exit {
  border-color: var(--vibe-ui-card-line, #ffffff29);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
}
.vibe-ui-nav-scale {
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 9.5px;
  font-variant-numeric: tabular-nums;
}
/* 交互态：只剩预览一只子元素。摆放仍落在 data-vibe-ui-layout 上（side / focus / 宽栏 grid 两行），
 * 所以这里要把「两列 / 两行」压回单列：否则预览只占 55% 高、右列留一片空。 */
.vibe-ui-canvas[data-vibe-ui-interactive='true'] .vibe-ui-stage {
  display: flex;
  flex-direction: column;
  gap: 0;
}
.vibe-ui-canvas[data-vibe-ui-interactive='true'] .vibe-ui-stage-preview {
  flex: 1 1 auto;
  min-height: 0;
}
.vibe-ui-canvas[data-vibe-ui-interactive='true'] .vibe-ui-stage-below,
.vibe-ui-canvas[data-vibe-ui-interactive='true'] .vibe-ui-balls { display: none; }
/* 元素树行尾的跨页记号（只读提示）：贴着行右端，不与 id / class 抢位置。 */
.vibe-ui-row-nav {
  flex: 0 0 auto;
  margin-left: auto;
  color: var(--dsw-alias-state-business-primary, #4c8dff);
  font: 9.5px ui-monospace, monospace;
}
/* 选中卡的「跳转目标 · 打开该页」：与普通元信息同一行高，危险色只给目标缺失。 */
.vibe-ui-nav-target {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  color: var(--dsw-alias-state-business-primary, #4c8dff);
  font-size: 11px;
  line-height: 16px;
}
.vibe-ui-nav-target-label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-ui-nav-target[data-missing='true'] { color: var(--dsw-alias-state-error-primary, #f25a5a); }
.vibe-ui-nav-target .vibe-ui-nav-open {
  flex: 0 0 auto;
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
  color: var(--dsw-alias-state-business-primary, #4c8dff);
}
.vibe-ui-nav-target[data-missing='true'] .vibe-ui-nav-open {
  border-color: var(--dsw-alias-border-l1, #ffffff1f);
  color: var(--dsw-alias-label-caption, #81858c);
  cursor: not-allowed;
}
`

registerStyleBlock('sketches', SKETCHES_STYLES)
