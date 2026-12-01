/**
 * dsh-vibe-studio — client View：sketches 样式块 · 沉浸工作区（R-98 / 提案 0097）
 *
 * 左侧竖排工具条（一次只高亮一个工具）/ 右侧滑出面板（一次一个工具，收起时不渲染）/ 底部状态条
 * （页面 · 视口 · 待处理 · 保存 · 演示 · 全屏 · 退出）/ 演示态禁用的说明。
 */
const SKETCHES_IMMERSIVE_STYLES = `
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
`
