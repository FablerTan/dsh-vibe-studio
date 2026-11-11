/**
 * dsh-vibe-studio — client View：sketches 样式块 · CANVAS 段
 *
 * 本文件只是 `theme.js` 里那条样式串的一段（按视觉区域拆，**不改内容**）：
 * 拼接顺序见 `theme.js` 的 SKETCHES_STYLES，逐字节等于拆分前的单串。
 * 纪律同 theme.js：类名 `vibe-sk-*`、颜色全部走宿主令牌并带 fallback（INV-4 / D22 / D27）。
 */

const SKETCHES_STYLE_CANVAS = `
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
`
