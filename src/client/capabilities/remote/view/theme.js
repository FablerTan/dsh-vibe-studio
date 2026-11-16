/**
 * dsh-vibe-studio — remote 能力 View：手机访问弹层样式块
 *
 * 经 kernel registerStyleBlock('remote', CSS) 追加进插件唯一的样式标签；
 * 基础骨架 / 按钮 / 提示条在 kernel/theme.js，本文件只放手机访问专属类。
 * 颜色 / 圆角 / 字体消费宿主 `--dsw-*` / `--dsh-*` 令牌并带 fallback（INV-4 / D22）。
 */

const REMOTE_STYLES = `
/* ---------- 手机访问弹层（R-25 / 提案 0083） ---------- */
.vibe-remote {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 4px 2px 8px;
}
.vibe-remote-sub {
  margin: 0;
  color: var(--dsw-alias-label-secondary, #b9bcc2);
  font-size: 12px;
  line-height: 18px;
}
.vibe-remote-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-lg, 16px);
  background: var(--dsw-alias-bg-layer-1, #232324);
}
.vibe-remote-title {
  margin: 0;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
}
.vibe-remote-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}
.vibe-remote-row-main {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.vibe-remote-label {
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
}
.vibe-remote-hint {
  margin: 0;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 16px;
}
.vibe-remote-url {
  display: block;
  padding: 8px 10px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
  border-radius: var(--dsw-radius-md, 10px);
  background: var(--dsw-alias-bg-layer-2, #1b1b1c);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 13px;
  line-height: 18px;
  overflow-wrap: anywhere;
  user-select: all;
}
.vibe-remote-code {
  display: flex;
  align-items: baseline;
  gap: 10px;
}
.vibe-remote-code-value {
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 28px;
  font-weight: 600;
  letter-spacing: 0.18em;
  line-height: 36px;
  user-select: all;
}
.vibe-remote-code-remaining {
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 12px;
  line-height: 18px;
}
.vibe-remote-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.vibe-remote-device {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 8px 0;
  border-top: 0.5px solid var(--dsw-alias-border-l1, #ffffff0f);
}
.vibe-remote-device:first-of-type {
  border-top: 0;
  padding-top: 0;
}
.vibe-remote-device-main {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.vibe-remote-device-name {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--dsw-alias-label-primary, #f9fafb);
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
  overflow-wrap: anywhere;
}
.vibe-remote-device[data-revoked="true"] .vibe-remote-device-name {
  color: var(--dsw-alias-label-caption, #81858c);
  text-decoration: line-through;
}
.vibe-remote-device-meta {
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 16px;
  overflow-wrap: anywhere;
}
.vibe-remote-foot {
  margin: 0;
  color: var(--dsw-alias-label-caption, #81858c);
  font-size: 11px;
  line-height: 16px;
}
`
registerStyleBlock('remote', REMOTE_STYLES)
