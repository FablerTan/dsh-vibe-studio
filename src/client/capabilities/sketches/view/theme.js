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
  /* 自适应判据 = 画布自身宽度（容器查询，纯 CSS，不靠 JS 量宽） */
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
.vibe-ui-canvas-project {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-ui-canvas-dirty {
  color: var(--dsw-alias-state-warning-primary, #d9a441);
  font-size: 11px;
}
.vibe-ui-select {
  height: 26px;
  min-width: 0;
  max-width: 100%;
  padding: 0 6px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: inherit;
  font-size: 12px;
}
.vibe-ui-select option {
  background: var(--dsw-alias-bg-layer-2, #2a2b2d);
  color: var(--dsw-alias-label-primary, #f9fafb);
}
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

/* ---------- 宽栏（>= 560px）：上预览通栏 + 下两列 ----------
 * 例：360px 停靠 = 单列；拖宽 / 全屏跨过 560px = 左树常驻 + 右（分段内容 + 选中卡）。
 * 同一份 DOM 只换摆放：左列 grid-area: tree 常驻，右列分三段（分段 / 内容 / 选中卡）。
 * 分段里的「元素」在宽栏没有意义（左列常驻树），隐藏它；data-segment=tree 时右列给「标注」。 */
@container (min-width: 560px) {
  .vibe-ui-stage {
    display: grid;
    grid-template-rows: minmax(0, 55%) minmax(0, 1fr);
    gap: 8px;
  }
  .vibe-ui-stage-preview { min-height: 0; }
  .vibe-ui-stage-below {
    display: grid;
    grid-template-columns: minmax(160px, 38%) minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr) auto;
    grid-template-areas:
      'tree segments'
      'tree content'
      'tree selection';
    gap: 8px;
    overflow: hidden;
  }
  .vibe-ui-segments { grid-area: segments; }
  .vibe-ui-stage-below .vibe-ui-pane:where([data-vibe-ui-pane='tree']) {
    display: flex;
    flex-direction: column;
    grid-area: tree;
    overflow: hidden auto;
  }
  .vibe-ui-stage-below .vibe-ui-pane:where([data-vibe-ui-pane='annotations']),
  .vibe-ui-stage-below .vibe-ui-pane:where([data-vibe-ui-pane='palette']) { grid-area: content; }
  .vibe-ui-stage-below .vibe-ui-selection-card {
    grid-area: selection;
    max-height: none;
  }
  .vibe-ui-segments .vibe-ui-seg:where([data-vibe-ui-segment='tree']) { display: none; }
  .vibe-ui-canvas:where([data-segment='annotations']) .vibe-ui-stage-below .vibe-ui-pane:where([data-vibe-ui-pane='annotations']),
  .vibe-ui-canvas:where([data-segment='palette']) .vibe-ui-stage-below .vibe-ui-pane:where([data-vibe-ui-pane='palette']),
  .vibe-ui-canvas:where([data-segment='tree']) .vibe-ui-stage-below .vibe-ui-pane:where([data-vibe-ui-pane='annotations']) {
    display: flex;
    flex-direction: column;
  }
}

/* ---------- 清单 ---------- */
.vibe-ui-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.vibe-ui-card {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px 12px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, #232324);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}
@media (hover: hover) {
  .vibe-ui-card:hover { border-color: var(--dsw-alias-border-l4, #ffffff33); }
}
.vibe-ui-card[data-invalid='true'] { border-color: var(--dsw-alias-state-error-primary, #f25a5a); }
.vibe-ui-card-main { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1 1 auto; }
.vibe-ui-card-title {
  overflow: hidden;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-weight: 500;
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

/* ---------- 横幅 / 问题 / 差异 ---------- */
.vibe-ui-banners { display: flex; flex-direction: column; gap: 6px; }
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
`

registerStyleBlock('sketches', SKETCHES_STYLES)
