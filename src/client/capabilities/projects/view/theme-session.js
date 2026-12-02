/**
 * dsh-vibe-studio — client View：projects 样式块 · 会话视图「项目」（R-117 / 提案 0116）
 *
 * 宿主中栏 View 区的一屏（`conversation.view`）：工具条 + 待办卡 + 技能弹窗。
 * 与工作台不同，这里没有面板外壳撑腰（中栏宽度随窗口变），所以宽度用 `min(100%, 860px)` 居中、
 * 行内文字一律 `min-width: 0` + 省略号，窄窗只压缩不换行错乱。
 *
 * 类名统一 `vibe-sp-` 前缀；颜色 / 圆角 / 字体只消费 `--vibe-*` 主题令牌（R-116 / D22 / D27），
 * 不写 fallback、不写死颜色值、不引第三方 CSS。
 */
const PROJECTS_SESSION_STYLES = `
/* ---------- 会话视图「项目」：外层与工具条 ---------- */
.vibe-sp-view {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  max-width: 860px;
  margin: 0 auto;
  padding: 10px 12px 16px;
  color: var(--vibe-text-primary);
  font: inherit;
}
.vibe-sp-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.vibe-sp-groups { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; min-width: 0; }
.vibe-sp-spacer { flex: 1 1 auto; }
.vibe-sp-chip {
  flex: 0 0 auto;
  padding: 0 8px;
  border: 0.5px solid var(--vibe-border-input);
  border-radius: var(--vibe-radius-pill);
  color: var(--vibe-text-secondary);
  font-size: 11px;
  line-height: 18px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.vibe-sp-chip--muted { color: var(--vibe-text-tertiary); }
.vibe-sp-skills-btn { gap: 6px; }
.vibe-sp-ghost { color: var(--vibe-text-secondary); }
.vibe-sp-primary-ghost { border-color: color-mix(in srgb, var(--vibe-accent) 45%, transparent); }

/* ---------- 卡片 ---------- */
.vibe-sp-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 13px 14px;
  border: 0.5px solid var(--vibe-border-input);
  border-radius: var(--vibe-radius-xl);
  background: var(--vibe-surface-settings);
}
.vibe-sp-card-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.vibe-sp-card-title {
  flex: 1 1 auto;
  margin: 0;
  color: var(--vibe-text-secondary);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
}
.vibe-sp-hint {
  margin: 0;
  color: var(--vibe-text-tertiary);
  font-size: 11.5px;
  line-height: 18px;
}
.vibe-sp-code {
  padding: 0 4px;
  border-radius: 4px;
  background: var(--vibe-surface-2);
  color: var(--vibe-text-secondary);
  font-family: var(--vibe-font-mono);
  font-size: 10.5px;
}

/* ---------- 待办行（只读） ---------- */
.vibe-sp-todos { display: flex; flex-direction: column; margin: 0; padding: 0; list-style: none; }
.vibe-sp-todo {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
  padding: 8px 0;
  border-top: 0.5px solid var(--vibe-border-subtle);
}
.vibe-sp-todo:first-child { border-top: 0; }
.vibe-sp-dot {
  flex: 0 0 auto;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--vibe-text-tertiary);
}
.vibe-sp-dot[data-vibe-sp-dot="ready"] { background: var(--vibe-accent); }
.vibe-sp-dot[data-vibe-sp-dot="in_progress"] { background: var(--vibe-warn); }
.vibe-sp-dot[data-vibe-sp-dot="review"] { background: var(--vibe-brand); }
.vibe-sp-todo-title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--vibe-text-secondary);
  font-size: 12.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-sp-todo-group { flex: 0 0 auto; color: var(--vibe-text-tertiary); font-size: 11px; }
.vibe-sp-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  color: var(--vibe-text-tertiary);
  font-size: 11px;
}

/* ---------- 空态 / 错误态 ---------- */
.vibe-sp-blank { display: flex; flex-direction: column; align-items: flex-start; gap: 9px; padding: 4px 0; }
.vibe-sp-blank-title { margin: 0; color: var(--vibe-text-primary); font-size: 13.5px; font-weight: 600; }
.vibe-sp-blank-body {
  max-width: 62ch;
  margin: 0;
  color: var(--vibe-text-tertiary);
  font-size: 12.5px;
  line-height: 20px;
}
.vibe-sp-blank-actions { display: flex; flex-wrap: wrap; gap: 6px; }

/* ---------- 加载骨架（不写死颜色：用表面色 + 半透明高光） ---------- */
.vibe-sp-skeleton { display: flex; flex-direction: column; gap: 8px; }
.vibe-sp-skeleton span {
  display: block;
  width: 100%;
  height: 12px;
  border-radius: var(--vibe-radius-sm);
  background: linear-gradient(
    90deg,
    color-mix(in srgb, var(--vibe-text-primary) 5%, transparent),
    color-mix(in srgb, var(--vibe-text-primary) 10%, transparent),
    color-mix(in srgb, var(--vibe-text-primary) 5%, transparent)
  );
}
.vibe-sp-skeleton span:first-child { width: 96px; }
.vibe-sp-skeleton span:last-child { height: 120px; }

/* ---------- 技能弹窗 ---------- */
.vibe-sp-dialog { display: flex; flex-direction: column; max-height: min(80vh, 680px); min-width: 0; }
.vibe-sp-dialog-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 12px 14px;
  border-bottom: 0.5px solid var(--vibe-border-subtle);
}
.vibe-sp-dialog-title { flex: 1 1 auto; margin: 0; color: var(--vibe-text-primary); font-size: 13.5px; font-weight: 600; }
.vibe-sp-dialog-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow: auto;
  padding: 12px 14px;
}
.vibe-sp-dialog-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-top: 0.5px solid var(--vibe-border-subtle);
}
.vibe-sp-landing {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  border: 0.5px solid var(--vibe-border-subtle);
  border-radius: var(--vibe-radius-md);
  background: var(--vibe-surface-2);
}
.vibe-sp-landing-path { overflow: hidden; max-width: 100%; text-overflow: ellipsis; white-space: nowrap; }
.vibe-sp-skills { display: flex; flex-direction: column; margin: 0; padding: 0; list-style: none; }
.vibe-sp-skill {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 9px 0;
  border-top: 0.5px solid var(--vibe-border-subtle);
}
.vibe-sp-skill:first-child { border-top: 0; }
.vibe-sp-skill-mark {
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border: 0.5px solid var(--vibe-border-subtle);
  border-radius: var(--vibe-radius-sm);
  color: var(--vibe-text-tertiary);
  line-height: 0;
}
.vibe-sp-skill-mark svg { display: block; }
.vibe-sp-skill[data-vibe-sp-skill-state="broken"] .vibe-sp-skill-mark { color: var(--vibe-warn); }
.vibe-sp-skill[data-vibe-sp-skill-state="missing"] .vibe-sp-skill-mark { color: var(--vibe-text-caption); opacity: .6; }
.vibe-sp-skill-main { display: flex; flex: 1 1 180px; flex-direction: column; gap: 1px; min-width: 0; }
.vibe-sp-skill-name {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: var(--vibe-text-primary);
  font-size: 12.5px;
  font-weight: 500;
}
.vibe-sp-skill-version { color: var(--vibe-text-tertiary); font-size: 10.5px; }
.vibe-sp-skill-desc {
  overflow: hidden;
  color: var(--vibe-text-tertiary);
  font-size: 11.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vibe-sp-skill-actions { display: flex; flex: 0 0 auto; flex-wrap: wrap; align-items: center; gap: 6px; }
.vibe-sp-skill-actions .vibe-btn { height: 26px; padding: 0 9px; font-size: 11.5px; }
.vibe-sp-plan {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 9px 10px;
  border: 0.5px solid color-mix(in srgb, var(--vibe-warn) 45%, transparent);
  border-radius: var(--vibe-radius-sm);
  background: color-mix(in srgb, var(--vibe-warn) 8%, transparent);
}
.vibe-sp-plan-actions { display: flex; flex-wrap: wrap; gap: 6px; }
`
