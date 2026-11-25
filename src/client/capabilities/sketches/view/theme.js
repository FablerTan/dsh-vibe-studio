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

/* ---------- 沉浸工作区（R-98 / 提案 0097）----------
 * 同一份 DOM 的第三种视图（data-vibe-ui-view='immersive'）：页面 iframe 铺满整块画布，
 * 工具条 / 滑出面板 / 状态条**全部绝对定位**（不占 iframe 像素；验收：iframe clientWidth/Height = 舱尺寸）。
 * 演示态（data-vibe-ui-runtime='demo'）只留底部状态条——顶部零浮层，工具条用 JS 直接不渲染。
 * 令牌一律带 fallback（INV-4 / D22），颜色不写死主题色。
 */
.vibe-ui-canvas[data-vibe-ui-view='immersive'] {
  position: relative;
  padding: 0;
  gap: 0;
  overflow: hidden;
}
.vibe-ui-im-shell {
  position: absolute;
  inset: 0;
  overflow: hidden;
}
.vibe-ui-im-screen {
  position: absolute;
  inset: 0;
  display: flex;
  border: 0;
  border-radius: 0;
  background: #fff;
}
.vibe-ui-im-screen > .vibe-ui-preview {
  width: 100%;
  height: 100%;
}

/* 左侧工具条：竖排、贴左、垂直居中；一次只高亮一个工具。 */
.vibe-ui-im-rail {
  position: absolute;
  top: 50%;
  left: 12px;
  z-index: 3;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px;
  border: 0.5px solid var(--vibe-ui-card-line);
  border-radius: var(--vibe-ui-card-radius);
  background: color-mix(in srgb, var(--vibe-ui-card-bg) 92%, transparent);
  transform: translateY(-50%);
  box-shadow: 0 8px 24px #00000040;
}
.vibe-ui-im-tool {
  min-width: 48px;
  padding: 6px 4px;
  border: 0;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font: inherit;
  font-size: 11px;
  line-height: 16px;
  cursor: pointer;
}
.vibe-ui-im-tool:hover {
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.vibe-ui-im-tool[data-active='true'] {
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 18%, transparent);
  color: var(--dsw-alias-state-business-primary, #4c8dff);
}
.vibe-ui-im-rail-sep {
  height: 1px;
  margin: 3px 2px;
  background: var(--vibe-ui-card-line);
}
.vibe-ui-im-rail-action { color: var(--dsw-alias-label-caption, #81858c); }
/* 页态头的沉浸入口（R-98）：与「▶ 交互」同排，不抢标题宽度。 */
.vibe-ui-immersive-enter { flex: 0 0 auto; }
/* 状态条里的演示开关与退出：固定宽，不让文案把状态条挤成两行。 */
.vibe-ui-im-demo-toggle,
.vibe-ui-im-exit { flex: 0 0 auto; }

/* 右侧滑出面板：一次一个工具；收起时 JS 不渲染（零像素）。 */
.vibe-ui-im-panel {
  position: absolute;
  top: 12px;
  right: 12px;
  bottom: 56px;
  z-index: 4;
  display: flex;
  flex-direction: column;
  width: min(316px, 46%);
  min-width: 220px;
  overflow: hidden;
  border: 0.5px solid var(--vibe-ui-card-line);
  border-radius: var(--vibe-ui-card-radius);
  background: var(--vibe-ui-card-bg);
  box-shadow: 0 12px 32px #00000059;
}
.vibe-ui-im-panel-head {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border-bottom: 0.5px solid var(--vibe-ui-card-line);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 12px;
}
.vibe-ui-im-panel-close {
  width: 22px;
  height: 22px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-caption, #81858c);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.vibe-ui-im-panel-close:hover {
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.vibe-ui-im-panel-body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  padding: 10px;
  overflow: hidden auto;
}
.vibe-ui-im-block { display: flex; flex-direction: column; gap: 6px; }
.vibe-ui-im-hint {
  margin: 0;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 16px;
}
.vibe-ui-im-size { display: flex; flex-direction: column; gap: 6px; }
.vibe-ui-im-size-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
}
.vibe-ui-im-size-row code {
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-family: ui-monospace, monospace;
  font-size: 11px;
}
.vibe-ui-im-focus {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 11px;
}
.vibe-ui-im-focus code { color: var(--dsw-alias-state-business-primary, #4c8dff); font-family: ui-monospace, monospace; }

/* 底部状态条：页面 / 视口 / 待处理 / 保存 / 演示 / 全屏 / 退出。演示态在这条上说清「不联网 + 工具不可用」。 */
.vibe-ui-im-status {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 5;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 10px;
  border-top: 0.5px solid var(--vibe-ui-card-line);
  background: color-mix(in srgb, var(--vibe-ui-card-bg) 94%, transparent);
  font-size: 11px;
  line-height: 20px;
}
.vibe-ui-im-status[data-vibe-ui-runtime='demo'] { border-top-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 60%, transparent); }
.vibe-ui-im-status-left,
.vibe-ui-im-status-right {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.vibe-ui-im-status-title {
  overflow: hidden;
  max-width: 40ch;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-ui-im-status-note,
.vibe-ui-im-status-blocked,
.vibe-ui-im-count {
  color: var(--dsw-alias-label-caption, #81858c);
  white-space: nowrap;
}
.vibe-ui-im-badge {
  padding: 0 6px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 18%, transparent);
  color: var(--dsw-alias-state-business-primary, #4c8dff);
  font-weight: 500;
  white-space: nowrap;
}
.vibe-ui-im-status-blocked { color: var(--dsw-alias-state-warn-primary, #d9a441); }

/* 交互态**不覆盖任何布局**（R-97 / 提案 0096）：进入交互只切预览里页面的点击语义，
 * 页态头 / 四态摆放 / 页面框像素 / 元素树与标注面板一律不动。
 * 早先这里有三条 [data-vibe-ui-interactive='true'] 覆盖（单列 + 预览 flex 1 1 auto + 下方面板与 tab 隐藏），
 * 那套写法会让预览舱变大、页面跟着放大；probe-client 现在反向断言这些覆盖不存在，别加回来。 */

/* 隐藏的量测帧（只给「没声明比例」的页面用）：固定定位到视口外，不占布局、不进滚动区、不接事件。 */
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

/* ---------- 页态头的比例 / 尺寸读数（R-95 / R-101） ---------- */
.vibe-ui-ratio-chip,
.vibe-ui-viewport {
  flex: 0 0 auto;
  padding: 0 6px;
  border-radius: 999px;
  font-size: 10px;
  line-height: 16px;
  white-space: nowrap;
}
.vibe-ui-ratio-chip {
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
  color: var(--dsw-alias-state-business-primary, #4c8dff);
  font-family: ui-monospace, monospace;
}
.vibe-ui-viewport {
  color: var(--dsw-alias-label-caption, #81858c);
  font-variant-numeric: tabular-nums;
}
/* 尺寸 chip：一颗按钮同时是读数与入口；自定义 = 提醒色圆点 + 虚边。 */
.vibe-ui-size-chip {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 24px;
  padding: 0 8px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 55%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 8%, transparent);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font: 10px/16px ui-monospace, monospace;
  white-space: nowrap;
  cursor: pointer;
}
.vibe-ui-size-chip[data-vibe-ui-size-chip='auto'] {
  border-color: var(--dsw-alias-border-l1, #ffffff1f);
  background: transparent;
  color: var(--dsw-alias-label-caption, #81858c);
}
.vibe-ui-size-chip:hover { background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 16%, transparent); }
.vibe-ui-size-chip[data-vibe-ui-size-open='true'] {
  border-color: var(--dsw-alias-state-business-primary, #4c8dff);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 20%, transparent);
}
.vibe-ui-size-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--dsw-alias-state-warn-primary, #d9a441); }
.vibe-ui-size-label { color: var(--dsw-alias-label-primary, #f9fafb); }
.vibe-ui-size-caret { color: var(--dsw-alias-label-caption, #81858c); font-size: 9px; }

/* ---------- 手动排版 chip 与菜单（R-96 / 提案 0095）：只对自适应页出现 ----------
 * 提醒色（warn）=「这是你手动定的，不是页面声明的」；菜单浮在顶栏下面，不占文档流
 * （开合不推动预览，与 toast 同一条口径）。 */
.vibe-ui-layout-chip {
  flex: 0 0 auto;
  padding: 0 6px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 55%, transparent);
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-state-warn-primary, #d9a441);
  font: 10px/16px ui-monospace, monospace;
  white-space: nowrap;
  cursor: pointer;
}
.vibe-ui-layout-chip:hover { background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 12%, transparent); }
.vibe-ui-layout-chip[data-open='true'] { background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 12%, transparent); }
.vibe-ui-layout-menu {
  position: absolute;
  z-index: 10;
  top: calc(100% + 4px);
  left: 8px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: min(300px, calc(100% - 16px));
  padding: 5px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 55%, transparent);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  box-shadow: 0 8px 24px #00000066;
}
.vibe-ui-layout-option {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 6px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font: inherit;
  font-size: 11px;
  text-align: left;
  cursor: pointer;
}
.vibe-ui-layout-option:hover,
.vibe-ui-layout-option[data-active='true'] { background: var(--dsw-alias-bg-layer-3, #333436); color: var(--dsw-alias-label-primary, #f9fafb); }
.vibe-ui-layout-option-check {
  flex: 0 0 auto;
  width: 10px;
  color: var(--dsw-alias-state-business-primary, #4c8dff);
  font-size: 10px;
}
.vibe-ui-layout-option-name { flex: 0 0 auto; min-width: 64px; }
.vibe-ui-layout-option-hint {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-ui-layout-option-tag {
  flex: 0 0 auto;
  padding: 0 5px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-success-primary, #58cf8a) 55%, transparent);
  border-radius: 999px;
  color: var(--dsw-alias-state-success-primary, #58cf8a);
  font-size: 9px;
  line-height: 14px;
}

/* ---------- 尺寸浮层（R-101 / 提案 0100）：贴页态头下方，不占文档流 ---------- */
.vibe-ui-size-pop {
  position: absolute;
  z-index: 20;
  top: calc(100% + 4px);
  right: 8px;
  width: min(336px, calc(100% - 16px));
  max-height: calc(100vh - 96px);
  overflow: auto;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  box-shadow: 0 14px 36px #00000080;
}
.vibe-ui-size-pop-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 10px 12px 8px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
}
.vibe-ui-size-title { color: var(--dsw-alias-label-primary, #f9fafb); font-size: 13px; line-height: 18px; font-weight: 600; }
.vibe-ui-size-source {
  padding: 0 6px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
  border-radius: 999px;
  color: var(--dsw-alias-state-business-primary, #4c8dff);
  font: 10px/16px ui-monospace, monospace;
}
.vibe-ui-size-custom {
  padding: 0 6px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d9a441) 55%, transparent);
  border-radius: 999px;
  color: var(--dsw-alias-state-warn-primary, #d9a441);
  font-size: 10px;
  line-height: 16px;
}
.vibe-ui-size-close {
  display: grid;
  width: 32px;
  height: 32px;
  margin-left: auto;
  padding: 0;
  place-items: center;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 13px;
  cursor: pointer;
}
.vibe-ui-size-close:hover { background: var(--dsw-alias-bg-layer-3, #333436); color: var(--dsw-alias-label-primary, #f9fafb); }
.vibe-ui-size-body { padding: 10px 12px 0; }
.vibe-ui-size-row { display: flex; align-items: flex-start; gap: 8px; }
.vibe-ui-size-field { display: flex; flex: 1 1 0; flex-direction: column; gap: 4px; min-width: 0; }
.vibe-ui-size-label { color: var(--dsw-alias-label-secondary, #cfd3d6); font-size: 11px; line-height: 16px; }
.vibe-ui-size-input-wrap {
  display: flex;
  align-items: center;
  height: 34px;
  padding: 0 8px;
  border: 1px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-1, #232324);
}
.vibe-ui-size-input-wrap:focus-within {
  border-color: var(--dsw-alias-state-business-primary, #4c8dff);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 20%, transparent);
}
.vibe-ui-size-input-wrap input {
  width: 100%;
  min-width: 0;
  padding: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: 12px/20px ui-monospace, monospace;
  font-variant-numeric: tabular-nums;
}
.vibe-ui-size-unit { flex: 0 0 auto; margin-left: 4px; color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; }
.vibe-ui-size-times { padding-top: 22px; color: var(--dsw-alias-label-caption, #81858c); font-size: 11px; }
.vibe-ui-size-derived-box {
  display: flex;
  align-items: center;
  height: 34px;
  padding: 0 8px;
  overflow: hidden;
  border: 0.5px dashed var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: 8px;
  background: color-mix(in srgb, #ffffff 3%, transparent);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font: 12px/20px ui-monospace, monospace;
  font-variant-numeric: tabular-nums;
}
.vibe-ui-size-derived-value { color: var(--dsw-alias-label-secondary, #cfd3d6); }
.vibe-ui-size-auto { margin-left: auto; color: var(--dsw-alias-label-caption, #81858c); font: 9px/16px system-ui, sans-serif; }
.vibe-ui-size-hint { margin: 8px 0 0; color: var(--dsw-alias-label-caption, #81858c); font-size: 10.5px; line-height: 15px; }
.vibe-ui-size-error { margin: 8px 0 0; color: var(--dsw-alias-state-error-primary, #f25a5a); font-size: 10.5px; line-height: 15px; }
.vibe-ui-size-foot { padding: 0 12px 12px; }
.vibe-ui-size-note { margin: 8px 0 0; color: var(--dsw-alias-label-caption, #81858c); font-size: 10px; line-height: 15px; }
.vibe-ui-size-acts { display: flex; align-items: center; gap: 6px; margin-top: 10px; }
.vibe-ui-size-reset {
  margin-right: auto;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 10.5px;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
}
.vibe-ui-size-reset:hover { color: var(--dsw-alias-label-secondary, #cfd3d6); }
.vibe-ui-size-cancel {
  height: 32px;
  padding: 0 12px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 12px;
  cursor: pointer;
}
.vibe-ui-size-cancel:hover { background: var(--dsw-alias-bg-layer-3, #333436); color: var(--dsw-alias-label-primary, #f9fafb); }
.vibe-ui-size-apply {
  height: 32px;
  padding: 0 16px;
  border: 0;
  border-radius: 8px;
  background: var(--dsw-alias-state-business-primary, #4c8dff);
  color: #0b0c0e;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.vibe-ui-size-apply:hover { filter: brightness(1.08); }
.vibe-ui-size-apply:disabled, .vibe-ui-size-cancel:disabled, .vibe-ui-size-reset:disabled { opacity: .5; cursor: not-allowed; }

/* ---------- P 态浮动标注框 / 悬停提示（R-95） ---------- */
.vibe-ui-quick {
  position: absolute;
  z-index: 8;
  width: min(280px, calc(100% - 16px));
  max-height: calc(100% - 16px);
  padding: 8px;
  overflow: hidden auto;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, #232324);
  box-shadow: 0 8px 24px #00000066;
}
.vibe-ui-quick-close {
  position: absolute;
  top: 4px;
  right: 4px;
  z-index: 1;
  width: 20px;
  height: 18px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}
.vibe-ui-hover-tip {
  position: absolute;
  z-index: 7;
  max-width: 240px;
  padding: 6px 8px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 10.5px;
  line-height: 15px;
  pointer-events: none;
  box-shadow: 0 6px 18px #00000066;
}
.vibe-ui-hover-tip strong {
  display: block;
  margin-bottom: 2px;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-weight: 500;
}
.vibe-ui-hover-tip p { margin: 0 0 2px; }
.vibe-ui-hover-tip p:last-child { margin-bottom: 0; }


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
  /* 页面框在预览舱里上下左右都居中（比例不是舱比例时两侧留白，不贴顶）。 */
  align-items: center;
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
/* 同一颗 chip 的两种状态（R-97）：进入是品牌色描边，退出是同一形制、同一位置（不改头高度）。 */
.vibe-ui-interactive-enter,
.vibe-ui-interactive-exit {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
  color: var(--dsw-alias-state-business-primary, #4c8dff);
}
/* v0.90.1 起交互态不额外挂画布内 chrome（浮层退役）：退出靠页态头 chip / Esc，
 * 退回归页态头已有的父级面包屑（R-92 的页面层级）。 */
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
/* 选中卡的「覆盖层 · 打开」：与跳转目标同形，但用虚线边框区分「打开一层」而不是「换一页」（R-100）。 */
.vibe-ui-opens-target { color: var(--dsw-alias-state-business-primary, #4c8dff); }
.vibe-ui-opens-target .vibe-ui-overlay-open {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
  border-style: dashed;
  color: var(--dsw-alias-state-business-primary, #4c8dff);
}
.vibe-ui-opens-target[data-missing='true'] { color: var(--dsw-alias-state-error-primary, #f25a5a); }
.vibe-ui-opens-target[data-missing='true'] .vibe-ui-overlay-open {
  border-color: var(--dsw-alias-border-l1, #ffffff1f);
  color: var(--dsw-alias-label-caption, #81858c);
  cursor: not-allowed;
}

/* ---------- 场景栏（R-100 / 提案 0099）：变体 + 覆盖层；只改内容，不占预览几何 ---------- */
.vibe-ui-scene-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  min-width: 0;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 16px;
}
.vibe-ui-scene-label {
  margin-right: 2px;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-weight: 500;
}
.vibe-ui-scene-axis-label { color: var(--dsw-alias-label-caption, #81858c); }
.vibe-ui-scene-sep {
  width: 1px;
  height: 12px;
  margin: 0 4px;
  background: var(--dsw-alias-border-l1, #ffffff1f);
}
.vibe-ui-scene-value {
  max-width: 180px;
  height: 22px;
  padding: 0 8px;
  overflow: hidden;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font: inherit;
  font-size: 11px;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}
.vibe-ui-scene-value:hover:not(:disabled) {
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.vibe-ui-scene-value[data-active='true'] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 10%, transparent);
  color: var(--dsw-alias-state-business-primary, #4c8dff);
}
.vibe-ui-scene-value:disabled { opacity: 0.45; cursor: not-allowed; }
.vibe-ui-scene-bar[data-disabled='true'] { opacity: 0.75; }
.vibe-ui-scene-bar-compact { gap: 3px; font-size: 10.5px; }
.vibe-ui-scene-bar-compact .vibe-ui-scene-value { height: 20px; padding: 0 6px; line-height: 18px; }
.vibe-ui-scene-badge {
  border-style: dashed;
  color: var(--dsw-alias-state-business-primary, #4c8dff);
}

/* ---------- 设计说明（R-99 / 提案 0098）：只读浮层，不改变预览几何 ---------- */
.vibe-ui-notes-chip[data-open='true'] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4c8dff) 55%, transparent);
  color: var(--dsw-alias-state-business-primary, #4c8dff);
}
.vibe-ui-notes-chip[data-warn='true'] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warning-primary, #d9a441) 55%, transparent);
  color: var(--dsw-alias-state-warning-primary, #d9a441);
}
.vibe-ui-notes-panel {
  position: absolute;
  top: 56px;
  right: 12px;
  z-index: 40;
  width: min(360px, calc(100% - 24px));
  max-height: calc(100% - 72px);
  display: flex;
  flex-direction: column;
  background: var(--dsw-alias-bg-layer-1, #232324);
  border: 0.5px solid var(--dsw-alias-border-l3, #ffffff29);
  border-radius: var(--dsw-radius-md, 12px);
  box-shadow: 0 10px 30px #00000059;
  overflow: hidden;
}
.vibe-ui-notes-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l3, #ffffff29);
}
.vibe-ui-notes-head strong {
  flex: 0 0 auto;
  color: var(--dsw-alias-label-primary, #e6e8ea);
  font-size: 12.5px;
  font-weight: 600;
}
.vibe-ui-notes-readonly {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 10.5px;
}
.vibe-ui-notes-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  overflow: auto;
}
.vibe-ui-notes-summary { display: flex; flex-direction: column; gap: 2px; }
.vibe-ui-notes-label {
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 10.5px;
  letter-spacing: 0.04em;
}
.vibe-ui-notes-text {
  margin: 0;
  color: var(--dsw-alias-label-primary, #e6e8ea);
  font-size: 12px;
  line-height: 18px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.vibe-ui-notes-block h3 {
  margin: 0 0 4px;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 12px;
  font-weight: 600;
}
.vibe-ui-notes-empty {
  margin: 0;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 12px;
  line-height: 17px;
}
.vibe-ui-notes-banner {
  padding: 8px 10px;
  border-radius: 8px;
  font-size: 11.5px;
  line-height: 17px;
}
.vibe-ui-notes-banner[data-tone='warn'] {
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-warning-primary, #d9a441) 45%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-warning-primary, #d9a441) 12%, transparent);
  color: var(--dsw-alias-state-warning-primary, #d9a441);
}
.vibe-ui-notes-banner[data-tone='error'] {
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 45%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 12%, transparent);
  color: var(--dsw-alias-state-error-primary, #f25a5a);
}
`

registerStyleBlock('sketches', SKETCHES_STYLES)
