/**
 * dsh-vibe-studio — sync 能力 View：样式块（R-115 / 提案 0114）
 *
 * 经 kernel `registerStyleBlock('sync', CSS)` 追加进插件唯一的样式标签；
 * 基础按钮 / 输入 / 提示条在 kernel/theme.js，这里只放同步页专属类。
 * 颜色 / 圆角 / 字体消费宿主 `--dsw-*` / `--dsh-*` 令牌并带 fallback（INV-4 / D22）。
 */

const SYNC_STYLES = `
/* ---------- 同步页（工作台壳内，R-115） ---------- */
.vibe-sync {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
  height: 100%;
  padding: 2px 2px 8px;
}
.vibe-sync-head {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  flex-wrap: wrap;
}
.vibe-sync-head-main { flex: 1 1 320px; min-width: 0; }
.vibe-sync-title {
  margin: 0;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
}
.vibe-sync-sub {
  margin: 2px 0 0;
  color: var(--dsw-alias-label-secondary, #b6bcc5);
  font-size: 12px;
  line-height: 18px;
}
.vibe-sync-head-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.vibe-sync-card {
  border: 0.5px solid var(--dsw-alias-border-l2, #ffffff1f);
  border-radius: 10px;
  background: var(--dsw-alias-bg-l2, #1f2022);
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.vibe-sync-card-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.vibe-sync-card-head h2 {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.vibe-sync-card-head .vibe-sync-card-actions { margin-left: auto; display: flex; gap: 8px; }
.vibe-sync-badge {
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 8px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-l3, #ffffff14);
  color: var(--dsw-alias-label-secondary, #b6bcc5);
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
}
.vibe-sync-badge--ok { background: color-mix(in srgb, var(--dsw-alias-state-success, #4ed17e) 14%, transparent); color: var(--dsw-alias-state-success, #4ed17e); }
.vibe-sync-badge--warn { background: color-mix(in srgb, var(--dsw-alias-state-warning, #f7ad31) 16%, transparent); color: var(--dsw-alias-state-warning, #f7ad31); }
.vibe-sync-facts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 10px;
  margin: 0;
}
.vibe-sync-fact { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.vibe-sync-fact dt { color: var(--dsw-alias-label-tertiary, #90969f); font-size: 11px; }
.vibe-sync-fact dd { margin: 0; font-size: 12px; overflow-wrap: anywhere; }
.vibe-sync-sections { display: flex; flex-direction: column; gap: 10px; }
.vibe-sync-section {
  border: 0.5px solid var(--dsw-alias-border-l2, #ffffff1f);
  border-radius: 10px;
  background: var(--dsw-alias-bg-l2, #1f2022);
  overflow: hidden;
}
.vibe-sync-section-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
  padding: 10px 12px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l2, #ffffff1f);
}
.vibe-sync-section-head h3 {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.vibe-sync-count { color: var(--dsw-alias-label-tertiary, #90969f); font-size: 11px; }
.vibe-sync-section-note { margin-left: auto; color: var(--dsw-alias-label-tertiary, #90969f); font-size: 11px; }
.vibe-sync-rows { margin: 0; padding: 0; list-style: none; }
.vibe-sync-rows > li + li { border-top: 0.5px solid var(--dsw-alias-border-l2, #ffffff1f); }
.vibe-sync-row { display: flex; align-items: flex-start; gap: 10px; padding: 8px 12px; }
.vibe-sync-row-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.vibe-sync-path {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  line-height: 16px;
  color: var(--dsw-alias-label-primary, #f9fafb);
  overflow-wrap: anywhere;
}
.vibe-sync-meta { color: var(--dsw-alias-label-tertiary, #90969f); font-size: 11px; line-height: 16px; }
.vibe-sync-side { flex: 0 0 auto; display: flex; align-items: center; gap: 8px; }
.vibe-sync-choose { display: flex; align-items: center; gap: 10px; color: var(--dsw-alias-label-secondary, #b6bcc5); font-size: 11px; }
.vibe-sync-choose label { display: inline-flex; align-items: center; gap: 4px; cursor: pointer; }
.vibe-sync-foot {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  border-top: 0.5px solid var(--dsw-alias-border-l2, #ffffff1f);
  padding-top: 10px;
}
.vibe-sync-foot-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.vibe-sync-foot-bar .vibe-sync-hint { color: var(--dsw-alias-label-tertiary, #90969f); font-size: 11px; }
.vibe-sync-foot-bar .vibe-sync-grow { flex: 1 1 auto; }
.vibe-sync-log {
  border: 0.5px solid var(--dsw-alias-border-l2, #ffffff1f);
  border-radius: 10px;
  background: var(--dsw-alias-bg-l1, #131416);
  padding: 6px 10px;
  max-height: 140px;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.vibe-sync-log-line {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  line-height: 16px;
  color: var(--dsw-alias-label-secondary, #b6bcc5);
  overflow-wrap: anywhere;
}
.vibe-sync-empty {
  border: 0.5px solid var(--dsw-alias-border-l2, #ffffff1f);
  border-radius: 10px;
  background: var(--dsw-alias-bg-l2, #1f2022);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-items: flex-start;
}
.vibe-sync-empty h2 { margin: 0; font-size: 14px; font-weight: 600; }
.vibe-sync-empty p { margin: 0; color: var(--dsw-alias-label-secondary, #b6bcc5); font-size: 12px; line-height: 18px; }
.vibe-sync-dialog { display: flex; flex-direction: column; gap: 12px; padding: 16px; }
.vibe-sync-dialog-head { display: flex; align-items: flex-start; gap: 10px; }
.vibe-sync-dialog-head h2 { margin: 0; font-size: 14px; font-weight: 600; }
.vibe-sync-dialog-head p { margin: 2px 0 0; color: var(--dsw-alias-label-tertiary, #90969f); font-size: 12px; }
.vibe-sync-dialog-head .vibe-sync-grow { flex: 1 1 auto; }
.vibe-sync-dialog-foot { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.vibe-sync-dialog-foot .vibe-sync-grow { flex: 1 1 auto; }
`

registerStyleBlock('sync', SYNC_STYLES)
