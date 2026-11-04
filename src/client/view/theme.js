/**
 * dsh-vibe-studio — client View：DSH 风格样式表（设计令牌 + 插件私有样式）
 *
 * 目标：面板和宿主 DSH GUI 看起来是同一套 UI——字号 / 行高 / 圆角 / 间距 / 深色浅色都跟随
 * 宿主的 `--dsw-alias-*` 设计令牌（hero 截图里的「插件」页即这套规格）。
 *
 * 为什么是「注入一张样式表」而不是继续写内联样式：
 * - 宿主按钮 / 卡片 / 输入框的 hover、active、focus-visible、disabled 都是伪类状态，
 *   内联 style 表达不了；插件私有样式表可以，且不引第三方 CSS / 图标包（INV-4 零依赖）。
 * - 每个 `var()` 都带中性 fallback，拿不到宿主令牌时仍可读（深色主题的取值作兜底）。
 *
 * 约束：类名统一 `vibe-` 前缀，只作用于本插件（宿主页面里已有 `--dsw-*` 变量，不需要 shadow DOM）；
 * 样式表注入幂等（按 data 属性去重），不碰宿主节点。
 */

/** 样式表注入标记（同一次会话只插一次；HMR 重复执行也安全）。 */
const STYLE_ATTR = 'data-dsh-vibe-studio-style'

/** 插件私有样式表：全部类名 `vibe-` 前缀，颜色 / 圆角 / 字体跟随 DSH 设计令牌。 */
const STYLES = `
/* ---------- 页面骨架（对齐 DSH 插件页：标题 20/28、副标题 13/20、内容最大 960） ---------- */
.vibe-root {
  box-sizing: border-box;
  height: 100%;
  min-height: 100%;
  padding: 0 clamp(20px, 4vw, 48px) 56px;
  overflow: hidden auto;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 13px;
  line-height: 20px;
  -webkit-font-smoothing: antialiased;
}
.vibe-page {
  box-sizing: border-box;
  width: 100%;
  max-width: 960px;
  margin: 0 auto;
}
.vibe-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding-top: 28px;
}
.vibe-heading { flex: 1 1 260px; min-width: 0; }
.vibe-title {
  margin: 0;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 20px;
  font-weight: 500;
  line-height: 28px;
}
.vibe-subtitle {
  margin: 4px 0 0;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 13px;
  line-height: 20px;
}
.vibe-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.vibe-meta {
  margin-top: 12px;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 12px;
  line-height: 18px;
  word-break: break-all;
}
.vibe-body { margin-top: 20px; }
.vibe-section { margin-top: 24px; }
.vibe-section-title {
  margin: 0 0 8px;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 14px;
  font-weight: 500;
  line-height: 22px;
}
.vibe-footer { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 20px; }

/* ---------- 按钮（对齐 DSH 的 _button_ 基类：高 32、圆角 12、字号 13；主按钮白底反色） ---------- */
.vibe-btn {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 32px;
  padding: 0 12px;
  border: 0;
  border-radius: var(--dsw-radius-md, 12px);
  background: transparent;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: inherit;
  font-size: 13px;
  line-height: 20px;
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
  transition: background var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1));
}
.vibe-btn svg { display: block; flex: 0 0 auto; }
.vibe-btn--primary {
  background: var(--dsw-alias-button-primary-fill, #f9fafb);
  color: var(--dsw-alias-label-primary-foreground, #0f1115);
  font-weight: 500;
}
@media (hover: hover) {
  .vibe-btn--primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover, #ebeef2); }
  .vibe-btn--secondary:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); }
}
.vibe-btn--secondary {
  background: transparent;
  box-shadow: inset 0 0 0 var(--dsh-hairline-width, 0.5px) var(--dsw-alias-border-l3, #ffffff29);
}
.vibe-btn--secondary:active:not(:disabled) { background: var(--dsw-alias-interactive-bg-active, #ffffff24); }
.vibe-btn:disabled { opacity: 0.4; cursor: not-allowed; }

/* ---------- 工作台外壳与左下角设置入口（v0.14.0 占位） ----------
   .vibe-shell 撑满 main 列并成为定位锚点；内容区仍由 .vibe-root 自己滚动，
   设置按钮是滚动层之外的兄弟节点，所以常驻面板左下角、不随内容滚走。 */
.vibe-shell {
  position: relative;
  height: 100%;
  min-height: 0;
}
.vibe-settings-dock {
  position: absolute;
  bottom: 16px;
  left: 16px;
  z-index: 1;
}
.vibe-settings-btn {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--dsw-radius-md, 12px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font: inherit;
  font-size: 13px;
  line-height: 20px;
  cursor: pointer;
  transition: background var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1)),
    color var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1));
}
.vibe-settings-btn svg { display: block; flex: 0 0 auto; }
@media (hover: hover) {
  .vibe-settings-btn:hover {
    background: var(--dsw-alias-interactive-bg-hover, #ffffff14);
    color: var(--dsw-alias-label-primary, #f9fafb);
  }
}
.vibe-settings-btn:active { background: var(--dsw-alias-interactive-bg-active, #ffffff24); }
.vibe-btn:focus-visible,
.vibe-switch-item:focus-visible,
.vibe-settings-btn:focus-visible,
.vibe-input:focus-visible,
.vibe-select:focus-visible,
.vibe-candidate:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #7aaaff));
  outline-offset: 2px;
}

/* ---------- 项目卡（对齐 DSH 设置卡：圆角 20、settings-card-fill + 0.5px 描边） ---------- */
.vibe-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.vibe-card-item { display: flex; min-width: 0; }
.vibe-card {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  min-width: 0;
  padding: 14px 16px;
  border: 0.5px solid var(--dsw-alias-settings-card-stroke, #fff3);
  border-radius: var(--dsw-radius-xl, 20px);
  background: var(--dsw-alias-settings-card-fill, #2c2c2e);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: inherit;
  text-align: left;
  appearance: none;
  cursor: pointer;
  transition: border-color var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1)),
    background var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1));
}
@media (hover: hover) {
  .vibe-card:hover {
    border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 45%, transparent);
    background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 7%, var(--dsw-alias-settings-card-fill, #2c2c2e));
  }
}
.vibe-card:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #7aaaff));
  outline-offset: 2px;
}
.vibe-card-top { display: flex; align-items: center; gap: 8px; min-width: 0; }
.vibe-card-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-card-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font-size: 12px;
  line-height: 18px;
}
.vibe-card-path {
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-caption, #81858c);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 11px;
  line-height: 16px;
}

/* ---------- 状态徽标（对齐 DSH 状态标签：高 18、字号 10、胶囊） ---------- */
.vibe-badge {
  box-sizing: border-box;
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  height: 18px;
  padding: 0 7px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
}
.vibe-badge[data-tone="ok"] {
  background: var(--dsw-alias-state-success-tertiary, #233c2c);
  color: var(--dsw-alias-state-success-secondary, #4ed17e);
}
.vibe-badge[data-tone="warn"] {
  background: var(--dsw-alias-state-warn-tertiary, #27241f);
  color: var(--dsw-alias-state-warn-secondary, #f7ad31);
}
.vibe-badge[data-tone="muted"] {
  background: var(--dsw-alias-bg-layer-3, #353638);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
}

/* ---------- 提示条 / 空态 / 错误态（状态色用 color-mix 叠在页面上） ---------- */
.vibe-notice {
  margin-top: 12px;
  padding: 10px 12px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 32%, transparent);
  border-radius: var(--dsw-radius-md, 12px);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 10%, transparent);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 13px;
  line-height: 20px;
}
.vibe-notice--ok {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary, #22c55e) 32%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #22c55e) 10%, transparent);
}
.vibe-notice--warn {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 32%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #f59e0b) 10%, transparent);
}
.vibe-notice > div + div { margin-top: 4px; }
.vibe-empty {
  margin-top: 16px;
  padding: 40px 24px;
  border: 0.5px dashed var(--dsw-alias-border-l3, #ffffff29);
  border-radius: var(--dsw-radius-xl, 20px);
  text-align: center;
}
.vibe-empty-title {
  margin: 0;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 15px;
  font-weight: 500;
  line-height: 22px;
}
.vibe-empty-body {
  max-width: 560px;
  margin: 8px auto 0;
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font-size: 13px;
  line-height: 20px;
}
.vibe-empty-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 16px; }
.vibe-loading {
  padding: 28px 4px;
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font-size: 13px;
  line-height: 20px;
}
.vibe-error {
  margin-top: 14px;
  padding: 16px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 35%, transparent);
  border-radius: var(--dsw-radius-lg, 16px);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #f25a5a) 8%, transparent);
}
.vibe-error-title {
  margin: 0;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
}
.vibe-error-body {
  margin: 6px 0 0;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 13px;
  line-height: 20px;
}
.vibe-error-hint {
  margin: 6px 0 0;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 12px;
  line-height: 18px;
}
.vibe-stale {
  margin-top: 12px;
  color: var(--dsw-alias-state-error-primary, #f25a5a);
  font-size: 12px;
  line-height: 18px;
}

/* ---------- 步骤指示（对齐 DSH 分段控件：深色轨道 + 亮色选中胶囊） ---------- */
.vibe-steps {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-top: 16px;
  padding: 2px;
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, #232324);
}
.vibe-step {
  display: inline-flex;
  align-items: center;
  height: 28px;
  padding: 0 12px;
  border-radius: var(--dsw-radius-sm, 8px);
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
}
.vibe-step[data-active="true"] {
  background: var(--dsw-alias-bg-layer-3, #353638);
  box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-l3, #ffffff29);
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.vibe-step-arrow { padding: 0 2px; color: var(--dsw-alias-label-caption, #81858c); font-size: 11px; }

/* ---------- 创建 / 纳管模式切换（合并入口后的分段控件，视觉同步骤控件） ---------- */
.vibe-switch {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, #232324);
}
.vibe-switch-item {
  box-sizing: border-box;
  height: 28px;
  padding: 0 12px;
  border: 0;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
  cursor: pointer;
  transition: color var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1));
}
@media (hover: hover) {
  .vibe-switch-item:hover[data-active="false"] { color: var(--dsw-alias-label-primary, #f9fafb); }
}
.vibe-switch-item[data-active="true"] {
  background: var(--dsw-alias-bg-layer-3, #353638);
  box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-l3, #ffffff29);
  color: var(--dsw-alias-label-primary, #f9fafb);
  cursor: default;
}

/* ---------- 表单（对齐 DSH 输入框：高 32、圆角 12、layer-1 底 + 0.5px 描边） ---------- */
.vibe-form { display: flex; flex-direction: column; gap: 14px; max-width: 640px; margin-top: 20px; }
.vibe-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.vibe-field-label {
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
}
.vibe-field-hint {
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 12px;
  line-height: 18px;
}
.vibe-input,
.vibe-select {
  box-sizing: border-box;
  width: 100%;
  height: 32px;
  padding: 0 10px;
  border: 0.5px solid var(--dsw-alias-border-l4, #fff3);
  border-radius: var(--dsw-radius-md, 12px);
  outline: none;
  background: var(--dsw-alias-bg-layer-1, #232324);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: inherit;
  font-size: 13px;
  line-height: 20px;
  transition: border-color var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1));
}
.vibe-input::placeholder { color: var(--dsw-alias-label-caption, #81858c); }
.vibe-input:focus,
.vibe-select:focus { border-color: var(--dsw-alias-label-caption, #81858c); }
.vibe-input:disabled,
.vibe-select:disabled { opacity: 0.5; cursor: not-allowed; }
.vibe-select {
  appearance: none;
  padding-right: 30px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12' fill='none'%3E%3Cpath d='M3 4.5L6 7.5L9 4.5' stroke='%2381858C' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-position: right 10px center;
  background-repeat: no-repeat;
  cursor: pointer;
}
.vibe-check-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0 -6px;
  padding: 4px 6px;
  border-radius: var(--dsw-radius-sm, 8px);
  cursor: pointer;
}
@media (hover: hover) {
  .vibe-check-row:hover { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); }
}
.vibe-check {
  flex: 0 0 auto;
  width: 16px;
  height: 16px;
  margin: 2px 0 0;
  accent-color: var(--dsw-alias-brand-primary, #f9fafb);
  cursor: pointer;
}
.vibe-check-label { color: var(--dsw-alias-label-primary, #f9fafb); font-size: 13px; font-weight: 500; line-height: 20px; }
.vibe-text {
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 12px;
  line-height: 18px;
}
.vibe-issues {
  margin: 0;
  padding: 0 0 0 18px;
  color: var(--dsw-alias-state-error-primary, #f25a5a);
  font-size: 12px;
  line-height: 18px;
}
.vibe-settings { display: flex; flex-direction: column; gap: 10px; max-width: 640px; }
.vibe-settings-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }

/* ---------- 计划摘要（DSH 卡片里的「键 / 值」两列） ---------- */
.vibe-panel {
  margin-top: 16px;
  padding: 14px 16px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-lg, 16px);
  background: var(--dsw-alias-bg-layer-1, #232324);
}
.vibe-summary {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 6px 18px;
  font-size: 13px;
  line-height: 20px;
}
.vibe-summary-key { color: var(--dsw-alias-label-tertiary, #adb2b8); white-space: nowrap; }
.vibe-summary-value {
  min-width: 0;
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-primary, #f9fafb);
}

/* ---------- 候选目录（可点击卡片，选中用蓝色描边） ---------- */
.vibe-candidates {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 8px;
  margin-top: 10px;
}
.vibe-candidate {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 10px 12px;
  border: 0.5px solid var(--dsw-alias-border-l3, #ffffff29);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-1, #232324);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1)),
    border-color var(--ds-transition-duration, 0.2s) var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1));
}
@media (hover: hover) {
  .vibe-candidate:hover { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); }
}
.vibe-candidate[data-active="true"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 60%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #7aaaff) 12%, transparent);
}
.vibe-candidate-name {
  overflow: hidden;
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-candidate-path {
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-caption, #81858c);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 11px;
  line-height: 16px;
}
.vibe-candidate-hint { margin-top: 8px; color: var(--dsw-alias-label-caption, #81858c); font-size: 12px; line-height: 18px; }

/* ---------- 文件树 / 任务日志（对齐 DSH 代码块：markdown-code-block 底 + 圆角 12） ---------- */
.vibe-tree {
  box-sizing: border-box;
  max-height: 300px;
  margin-top: 8px;
  padding: 8px;
  overflow: auto;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-markdown-code-block, #1b1b1c);
}
.vibe-tree-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 2px 6px;
  border-radius: 6px;
  font-size: 12px;
  line-height: 18px;
}
.vibe-tree-name {
  overflow: hidden;
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 11.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-tree-note {
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
}
.vibe-log {
  box-sizing: border-box;
  max-height: 280px;
  margin-top: 12px;
  padding: 10px 12px;
  overflow: auto;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-markdown-code-block, #1b1b1c);
  color: var(--dsw-alias-label-secondary, #cfd3d6);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 11.5px;
  line-height: 18px;
  white-space: pre-wrap;
  word-break: break-all;
}
.vibe-log-empty { color: var(--dsw-alias-label-caption, #81858c); }
.vibe-log-line { opacity: 0.92; }

/* ---------- 行内代码 / 等宽文本 ---------- */
.vibe-mono {
  color: var(--dsw-alias-label-tertiary, #adb2b8);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 12px;
  line-height: 18px;
}
.vibe-code {
  padding: 1px 5px;
  border-radius: var(--dsw-radius-xs, 4px);
  background: var(--dsw-alias-bg-layer-3, #353638);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-family: var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace);
  font-size: 0.94em;
}

/* ---------- 滚动条（跟随 DSH 细滚动条） ---------- */
.vibe-root,
.vibe-tree,
.vibe-log { scrollbar-width: thin; scrollbar-color: var(--dsw-alias-scrollbar-bg-l2, #545557) transparent; }
.vibe-root::-webkit-scrollbar,
.vibe-tree::-webkit-scrollbar,
.vibe-log::-webkit-scrollbar { width: 5px; height: 5px; }
.vibe-root::-webkit-scrollbar-thumb,
.vibe-tree::-webkit-scrollbar-thumb,
.vibe-log::-webkit-scrollbar-thumb { border-radius: 999px; background: var(--dsw-alias-scrollbar-bg-l2, #545557); }
.vibe-root::-webkit-scrollbar-thumb:hover,
.vibe-tree::-webkit-scrollbar-thumb:hover,
.vibe-log::-webkit-scrollbar-thumb:hover { background: var(--dsw-alias-scrollbar-hover-l2, #65676b); }
.vibe-root::-webkit-scrollbar-track,
.vibe-tree::-webkit-scrollbar-track,
.vibe-log::-webkit-scrollbar-track { background: transparent; }
`

/** 幂等注入样式表：拿不到 document 时静默跳过（Node 探针 / 非 web 宿主）。 */
function injectStyles() {
  try {
    if (typeof document === 'undefined' || document === null) return false
    if (typeof document.querySelector !== 'function' || typeof document.createElement !== 'function') return false
    if (document.querySelector('style[' + STYLE_ATTR + ']') !== null) return false
    const style = document.createElement('style')
    style.setAttribute(STYLE_ATTR, '')
    style.textContent = STYLES
    const parent = document.head !== null && document.head !== undefined ? document.head : document.body
    if (parent === null || parent === undefined || typeof parent.appendChild !== 'function') return false
    parent.appendChild(style)
    return true
  } catch {
    /* 样式注入失败不影响功能：组件仍有语义与默认排版 */
    return false
  }
}

/** 按钮类名（主按钮 / 次要按钮；hover / focus / disabled 由样式表负责）。 */
function buttonClass(variant) {
  return variant === 'primary' ? 'vibe-btn vibe-btn--primary' : 'vibe-btn vibe-btn--secondary'
}

injectStyles()
