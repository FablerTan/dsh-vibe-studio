/**
 * dsh-vibe-studio — client View：sketches 样式块 · 元素树 / 预览 / 检查器 / 标注 / 聚焦
 *
 * 元素树、iframe 预览与缩放舞台（R-61 / 提案 0057）、检查器与组件库、标注输入里的 / 与 @ 检索浮层
 * （R-78）、「发送给会话」、聚焦舱与聚焦条（R-73 / 提案 0069）。
 */
const SKETCHES_PAGES_STYLES = `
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
  color: var(--vibe-text-secondary);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  text-align: left;
  cursor: pointer;
  white-space: nowrap;
}
@media (hover: hover) {
  .vibe-ui-row:hover { background: var(--vibe-surface-3); }
}
.vibe-ui-row[data-selected='true'] {
  background: color-mix(in srgb, var(--vibe-accent) 18%, transparent);
  color: var(--vibe-text-primary);
}
.vibe-ui-row[data-no-id='true'] { color: var(--vibe-text-caption); }
.vibe-ui-row-tag {
  color: var(--vibe-accent);
  font-family: var(--vibe-font-mono);
}
.vibe-ui-row-id {
  overflow: hidden;
  color: var(--vibe-text-primary);
  font-family: var(--vibe-font-mono);
  font-size: 11px;
  text-overflow: ellipsis;
}
.vibe-ui-row-cls, .vibe-ui-row-text {
  overflow: hidden;
  color: var(--vibe-text-caption);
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
  background: var(--vibe-surface-paper);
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
  background: var(--vibe-surface-paper);
}
.vibe-ui-no-preview {
  padding: 20px;
  color: var(--vibe-text-caption);
  font-size: 12px;
  line-height: 18px;
}

/* ---------- 检查器 / 组件库 ---------- */
.vibe-ui-section { margin: 0 0 12px; }
.vibe-ui-section:last-child { margin-bottom: 0; }
.vibe-ui-section-title {
  margin: 0 0 6px;
  color: var(--vibe-text-caption);
  font-size: 11px;
  font-weight: 500;
  line-height: 16px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.vibe-ui-element {
  padding: 8px;
  border: 0.5px solid var(--vibe-border-subtle);
  border-radius: var(--vibe-radius-sm);
  background: var(--vibe-surface-2);
  font-size: 12px;
  line-height: 18px;
}
.vibe-ui-element code {
  color: var(--vibe-accent);
  font-family: var(--vibe-font-mono);
}
.vibe-ui-element-meta { color: var(--vibe-text-caption); font-size: 11px; }
.vibe-ui-textarea {
  box-sizing: border-box;
  width: 100%;
  min-height: 84px;
  margin-top: 6px;
  padding: 8px;
  border: 0.5px solid var(--vibe-border-subtle);
  border-radius: var(--vibe-radius-sm);
  background: var(--vibe-surface-2);
  color: var(--vibe-text-primary);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  resize: vertical;
}
.vibe-ui-textarea:focus {
  border-color: var(--vibe-accent);
  outline: none;
}
.vibe-ui-hint {
  margin: 6px 0 0;
  color: var(--vibe-text-caption);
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
  border: 0.5px solid var(--vibe-border-subtle);
  border-radius: var(--vibe-radius-pill);
  background: var(--vibe-surface-2);
  color: var(--vibe-text-secondary);
  font: inherit;
  font-size: 11px;
  line-height: 16px;
  cursor: grab;
}
.vibe-ui-chip:active { cursor: grabbing; }
@media (hover: hover) {
  .vibe-ui-chip:hover {
    border-color: var(--vibe-accent);
    color: var(--vibe-text-primary);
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
  border: 0.5px solid var(--vibe-border-subtle);
  border-radius: var(--vibe-radius-sm);
  background: var(--vibe-surface-2);
  font-size: 11px;
  line-height: 16px;
}
/* 未完成（open）的标注卡带淡警告底色（v0.85.2 / 画布标注 a-anno-1）：一眼看出「这条还没做」；
   描边与底色都从宿主警告令牌混出来，主题换色不会失配。标记完成后回中性卡（只淡出，不染色）。 */
.vibe-ui-annotation[data-status='open'] {
  border-color: color-mix(in srgb, var(--vibe-warn) 55%, var(--vibe-border-subtle));
  background: color-mix(in srgb, var(--vibe-warn) 12%, var(--vibe-surface-2));
}
.vibe-ui-annotation[data-status='done'] { opacity: 0.6; }
.vibe-ui-annotation[data-dangling='true'] {
  border-color: var(--vibe-warn);
}
.vibe-ui-annotation-head {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--vibe-text-caption);
}
.vibe-ui-annotation-head code {
  color: var(--vibe-text-primary);
  font-family: var(--vibe-font-mono);
}
.vibe-ui-annotation-prompt {
  margin: 4px 0 0;
  color: var(--vibe-text-secondary);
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
  border: 0.5px solid var(--vibe-border-subtle);
  border-radius: var(--vibe-radius-pill);
  background: transparent;
  color: var(--vibe-text-caption);
  font: inherit;
  font-size: 10px;
  line-height: 14px;
  cursor: pointer;
}
.vibe-ui-mini:active { color: var(--vibe-text-primary); }

/* 发送给会话（R-72 / 提案 0068）：与「保存」同级但不抢主按钮；业务蓝描边 + 文字，禁用态降透明度。 */
.vibe-ui-send {
  border-color: color-mix(in srgb, var(--vibe-accent) 55%, transparent);
  color: var(--vibe-accent);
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
  background: var(--vibe-surface-canvas);
}
.vibe-ui-preview[data-vibe-ui-focusing='true'] .vibe-ui-zoom-center {
  /* 上下左右居中：竖排里 「margin: auto」 把剩余空间平分成四份（比 「justify-content」 更稳，
     因为条子高度会随窄栏折行变化，而 auto 外边距只吃「剩下的」空间）。 */
  margin: auto;
  /* 裁剪窗口的边界：暗色下窗口是白的本来就看得见，白天（窗白背白）靠这半像素说清「看到这里为止」。 */
  border-radius: var(--vibe-radius-3xs);
  box-shadow: 0 0 0 0.5px var(--vibe-border-default);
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
  border: 0.5px solid color-mix(in srgb, var(--vibe-accent) 48%, transparent);
  /* 单行时看着还是胶囊（24px 高 + 12px 圆角），窄栏折成两行时不会变成一只橄榄球。 */
  border-radius: var(--vibe-radius-md);
  background: var(--vibe-surface-2);
  color: var(--vibe-text-secondary);
  font-size: 10px;
  line-height: 14px;
}
.vibe-ui-focus-back {
  flex: 0 0 auto;
  padding: 1px 8px;
  border: 0;
  border-radius: var(--vibe-radius-pill);
  background: var(--vibe-accent);
  color: var(--vibe-on-solid);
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
  color: var(--vibe-accent);
  font-family: var(--vibe-font-mono);
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* 比例读数（v0.57.1）：「86%」 = min(舱宽/窗口宽, 舱高/窗口高) 的实际结果，算式在 title 上。
   撞到 200% / 20% 时它显示的就是上下限 —— 「尺寸怎么定的」在这里有答案。 */
.vibe-ui-focus-scale {
  flex: 0 0 auto;
  padding: 0 5px;
  border-radius: var(--vibe-radius-pill);
  background: color-mix(in srgb, var(--vibe-accent) 16%, transparent);
  color: var(--vibe-accent);
  font-size: 9.5px;
  line-height: 14px;
  font-variant-numeric: tabular-nums;
}
.vibe-ui-focus-tag {
  color: var(--vibe-text-caption);
  font-family: var(--vibe-font-mono);
  font-size: 9.5px;
}
.vibe-ui-focus-size { color: var(--vibe-text-caption); font-size: 9.5px; }
.vibe-ui-focus-ratio {
  display: flex;
  flex: 0 0 auto;
  gap: 2px;
  margin-left: auto;
}
.vibe-ui-focus-ratio-btn {
  padding: 1px 7px;
  border: 0;
  border-radius: var(--vibe-radius-pill);
  background: transparent;
  color: var(--vibe-text-secondary);
  font: inherit;
  font-size: 9.5px;
  line-height: 14px;
  cursor: pointer;
}
.vibe-ui-focus-ratio-btn[data-active='true'] {
  background: var(--vibe-surface-3);
  color: var(--vibe-text-primary);
}
@media (hover: hover) {
  .vibe-ui-focus-ratio-btn:hover { color: var(--vibe-text-primary); }
  .vibe-ui-focus-back:hover { filter: brightness(1.08); }
}
/* 树头的「双击聚焦」一句小字：入口没人猜得到就等于没有。 */
.vibe-ui-focus-hint {
  margin-left: auto;
  color: var(--vibe-text-caption);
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
  border-color: color-mix(in srgb, var(--vibe-accent) 55%, transparent);
  color: var(--vibe-accent);
}
.vibe-ui-focus-btn[data-state='on'] {
  background: var(--vibe-accent);
  border-color: var(--vibe-accent);
  color: var(--vibe-on-solid);
}
.vibe-ui-focus-btn:disabled {
  opacity: 0.45;
  cursor: default;
}

`
