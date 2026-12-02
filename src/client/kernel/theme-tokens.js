/**
 * dsh-vibe-studio — client kernel：主题令牌契约 + 默认主题（R-116 / 提案 0115）
 *
 * 三层模型（docs/client-theme.md）：
 *   宿主令牌（--dsw-* / --dsh-* / --ds-*，DSH 定义在 body 上）
 *     → 主题令牌（--vibe-*，本文件是唯一映射处）
 *     → 组件令牌（--vibe-ui-*，组件根自己定义，主题作者不需要知道）
 *
 * 规则：
 * - 组件 CSS 只消费 --vibe-*，不写 fallback；兜底只在本文件出现一次。
 * - 宿主令牌名只在本文件出现；新增语义值先加到这里，再去组件里消费。
 * - 默认主题 dsh 跟随宿主浅色 / 深色；其它主题只需覆盖与 dsh 不同的项。
 * - 令牌 CSS 必须挂在 body 上（宿主 --dsw-alias-* 也在 body，CSS 变量只向下继承）。
 */

/** 主题令牌契约：语义名 → 默认值（dsh 主题的映射）。 */
const VIBE_THEME_TOKENS = {
  /* ---------- 表面 ---------- */
  '--vibe-surface-canvas': 'var(--dsw-alias-bg-base, #151517)',
  '--vibe-surface-1': 'var(--dsw-alias-bg-layer-1, #232324)',
  '--vibe-surface-2': 'var(--dsw-alias-bg-layer-2, #2a2b2d)',
  '--vibe-surface-3': 'var(--dsw-alias-bg-layer-3, #353638)',
  '--vibe-surface-settings': 'var(--dsw-alias-settings-card-fill, #2c2c2e)',
  '--vibe-surface-code': 'var(--dsw-alias-markdown-code-block, #1b1b1c)',
  /* 预览页纸面：AI 写的页面自带底色，检查器 / 画布不跟随宿主深浅色。 */
  '--vibe-surface-paper': '#ffffff',
  '--vibe-scrim': 'var(--dsw-alias-bg-mask-1, #00000080)',

  /* ---------- 文字 / 图标 ---------- */
  '--vibe-text-primary': 'var(--dsw-alias-label-primary, #f9fafb)',
  '--vibe-text-secondary': 'var(--dsw-alias-label-secondary, #cfd3d6)',
  '--vibe-text-tertiary': 'var(--dsw-alias-label-tertiary, #adb2b8)',
  '--vibe-text-caption': 'var(--dsw-alias-label-caption, #81858c)',
  '--vibe-text-inverse': 'var(--dsw-alias-label-primary-inverted, #17181a)',
  '--vibe-text-link': 'var(--dsw-alias-link, #7aaaff)',
  '--vibe-icon-contrast': 'var(--dsw-static-neutral-00, #f9fafb)',
  /* 叠在饱和状态色 / 强调色上的文字（红 / 绿 / 蓝底），不跟随主题明暗。 */
  '--vibe-on-solid': '#ffffff',
  '--vibe-on-accent-strong': '#0b0c0e',

  /* ---------- 描边 ---------- */
  '--vibe-border-subtle': 'var(--dsw-alias-border-l1, #ffffff1f)',
  '--vibe-border-default': 'var(--dsw-alias-border-l2, #ffffff26)',
  '--vibe-border-strong': 'var(--dsw-alias-border-l3, #ffffff29)',
  '--vibe-border-input': 'var(--dsw-alias-border-l4, #ffffff33)',

  /* ---------- 交互 ---------- */
  '--vibe-bg-hover': 'var(--dsw-alias-interactive-bg-hover, #ffffff14)',
  '--vibe-bg-active': 'var(--dsw-alias-interactive-bg-active, #ffffff24)',
  '--vibe-focus-ring': 'var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #7aaaff))',
  '--vibe-focus-ring-width': 'var(--dsw-focus-ring-width, 2px)',

  /* ---------- 强调 ---------- */
  '--vibe-accent': 'var(--dsw-alias-state-business-primary, #7aaaff)',
  '--vibe-brand': 'var(--dsw-alias-brand-primary, #f9fafb)',
  '--vibe-accent-fill': 'var(--dsw-alias-button-primary-fill, #f9fafb)',
  '--vibe-accent-fill-hover': 'var(--dsw-alias-button-primary-hover, #ebeef2)',
  '--vibe-on-accent': 'var(--dsw-alias-label-primary-foreground, #0f1115)',

  /* ---------- 状态 ---------- */
  '--vibe-success': 'var(--dsw-alias-state-success-primary, #22c55e)',
  '--vibe-success-strong': 'var(--dsw-alias-state-success-secondary, #4ed17e)',
  '--vibe-success-bg': 'var(--dsw-alias-state-success-tertiary, #233c2c)',
  '--vibe-warn': 'var(--dsw-alias-state-warn-primary, #f59e0b)',
  '--vibe-warn-strong': 'var(--dsw-alias-state-warn-secondary, #f7ad31)',
  '--vibe-warn-bg': 'var(--dsw-alias-state-warn-tertiary, #27241f)',
  '--vibe-warn-label': 'var(--dsw-alias-state-warn-label, #d9a04a)',
  '--vibe-danger': 'var(--dsw-alias-state-error-primary, #f25a5a)',
  '--vibe-done': 'var(--dsw-alias-state-done-primary, #9b8cff)',
  '--vibe-idle': 'var(--dsw-alias-state-idle-primary, #8b8f96)',

  /* ---------- 其他视觉值 ---------- */
  '--vibe-hairline': 'var(--dsh-hairline-width, 0.5px)',
  '--vibe-scrollbar-thumb': 'var(--dsw-alias-scrollbar-bg-l2, #545557)',
  '--vibe-scrollbar-hover': 'var(--dsw-alias-scrollbar-hover-l2, #65676b)',
  '--vibe-scrollbar-size': '5px',
  '--vibe-shadow-popover': 'var(--dsw-shadow-lv3, 0 8px 24px #00000059)',
  '--vibe-shadow-overlay': '0 24px 64px #00000080',
  '--vibe-shadow-soft': '0 8px 24px #00000040',
  '--vibe-shadow-float': '0 8px 24px #00000066',
  '--vibe-shadow-raised': '0 12px 32px #00000059',
  '--vibe-shadow-dialog': '0 14px 36px #00000080',
  '--vibe-shadow-toast': '0 10px 30px #00000059',
  '--vibe-shadow-tip': '0 6px 18px #00000066',
  '--vibe-shadow-drawer': '-8px 0 24px var(--vibe-surface-1)',
  '--vibe-toast-bg': 'var(--dsw-alias-toast-bg, #1f2a3d)',
  '--vibe-toast-label': 'var(--dsw-alias-toast-label, #f9fafb)',
  '--vibe-toast-action': 'var(--dsw-alias-toast-action, #a8c4ff)',
  '--vibe-frame-top-clearance': 'var(--dsh-frame-top-clearance, 0px)',

  /* ---------- 圆角 ---------- */
  '--vibe-radius-3xs': '2px',
  '--vibe-radius-2xs': '6px',
  '--vibe-radius-compact': '7px',
  '--vibe-radius-xs': 'var(--dsw-radius-xs, 4px)',
  '--vibe-radius-sm': 'var(--dsw-radius-sm, 8px)',
  '--vibe-radius-md': 'var(--dsw-radius-md, 12px)',
  '--vibe-radius-lg': 'var(--dsw-radius-lg, 16px)',
  '--vibe-radius-xl': 'var(--dsw-radius-xl, 20px)',
  '--vibe-radius-pill': '999px',

  /* ---------- 字体 / 动效 ---------- */
  '--vibe-font-family': 'var(--dsw-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)',
  '--vibe-font-mono': 'var(--dsh-font-family-code-default, "SF Mono", "JetBrains Mono", Menlo, monospace)',
  '--vibe-duration': 'var(--ds-transition-duration, 0.2s)',
  '--vibe-duration-fast': 'var(--ds-transition-duration-fast, 0.12s)',
  '--vibe-ease': 'var(--ds-ease-in-out, cubic-bezier(0.4, 0, 0.2, 1))',

  /* ---------- 画布标注：叠在任意 AI 页面上，固定色，不跟宿主深浅色 ---------- */
  '--vibe-annotation-accent': '#4c8dff',
  '--vibe-annotation-danger': '#f25a5a',
  '--vibe-annotation-ink': '#2c62c9',
}

/** 契约里的全部令牌名（组件 CSS 只能消费这些；--vibe-ui-* 是组件私有层，不在此列）。 */
const VIBE_THEME_TOKEN_NAMES = Object.freeze(Object.keys(VIBE_THEME_TOKENS))

/** 默认主题：跟随 DSH 的浅色 / 深色，令牌值全部来自宿主。 */
const VIBE_DEFAULT_THEME = Object.freeze({
  id: 'dsh',
  label: '跟随 DSH',
  description: '默认主题：语义令牌映射到 DSH 宿主设计令牌，自动跟随浅色 / 深色。',
  tokens: VIBE_THEME_TOKENS,
})
