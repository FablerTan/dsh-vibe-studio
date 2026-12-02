# 客户端主题层（`--vibe-*`）

> 关联需求：[R-116](roadmap.md) · 提案：[0115](changes/0115-client-theme-layer.md) · 决策：[D102](decisions.md)
> 实施状态：已交付（v0.108.0）。令牌契约 / 注册表 / 注入器 + 全部 14 份样式片段 + iframe 检查器 + SVG 图标都已迁移；构建期闸门全量拒绝，见 §5。

## 1. 三层结构

```
宿主令牌（--dsw-* / --dsh-* / --ds-*，DSH 定义在 body 上）
        │  只在 src/client/kernel/theme-tokens.js 映射一次
        ▼
主题令牌（--vibe-*，body / body[data-vibe-theme='id']）
        │  组件 CSS 只消费这一层，不写 fallback
        ▼
组件令牌（--vibe-ui-*，局部组件根自己定义）
```

- **宿主令牌**不手写第二份，由 DSH 提供；宿主改名时只改 `theme-tokens.js`。
- **主题令牌**是换主题的唯一开关；默认主题 `dsh` 把每个语义值映射到宿主令牌。
- **组件令牌**由主题令牌派生，例如 `.vibe-ui-card { --vibe-ui-card-bg: var(--vibe-surface-1); }`。

### 为什么必须挂在 `body` 上

宿主把 `--dsw-alias-*` 定义在 `body` / `body[data-ds-dark-theme]`，而 CSS 自定义属性**只向下继承**。
把 `--vibe-*` 写到 `:root` / `html` 时，`var(--dsw-*)` 在 html 层取不到 body 上的值，会整片落到 fallback
（浅色主题永远深色）。因此 `themeCssText()` 只生成：

- `body { --vibe-…: …; }`：默认主题；
- `body[data-vibe-theme='<id>'] { … }`：非默认主题的覆盖项。

切换主题只改 `document.body.dataset.vibeTheme`，不重建 `<style>`。

## 2. 令牌契约

完整默认值见 [`src/client/kernel/theme-tokens.js`](../src/client/kernel/theme-tokens.js)；这里是语义分组。

| 组 | 令牌 |
|---|---|
| 表面 | `--vibe-surface-canvas` / `-1` / `-2` / `-3` / `-settings` / `-code` / `-paper`、`--vibe-scrim` |
| 文字 / 图标 | `--vibe-text-primary` / `-secondary` / `-tertiary` / `-caption` / `-inverse` / `-link`、`--vibe-icon-contrast`、`--vibe-on-solid` / `-accent-strong` |
| 描边 | `--vibe-border-subtle` / `-default` / `-strong` / `-input` |
| 交互 | `--vibe-bg-hover` / `-active`、`--vibe-focus-ring`、`--vibe-focus-ring-width` |
| 强调 | `--vibe-accent`、`--vibe-brand`、`--vibe-accent-fill` / `-hover`、`--vibe-on-accent` |
| 状态 | `--vibe-success` / `-strong` / `-bg`、`--vibe-warn` / `-strong` / `-bg` / `-label`、`--vibe-danger`、`--vibe-done`、`--vibe-idle` |
| 其他 | `--vibe-hairline`、`--vibe-scrollbar-thumb` / `-hover` / `-size`、`--vibe-shadow-*`、`--vibe-toast-*`、`--vibe-frame-top-clearance` |
| 圆角 | `--vibe-radius-3xs` / `-2xs` / `-compact` / `-xs` / `-sm` / `-md` / `-lg` / `-xl` / `-pill` |
| 字体 / 动效 | `--vibe-font-family` / `-mono`、`--vibe-duration` / `-fast` / `-ease` |
| 画布标注 | `--vibe-annotation-accent` / `-danger` / `-ink`（叠在任意 AI 页面上，固定色） |

**不在这里的值**：字号 / 行高 / 间距 / `z-index` / 宽高 / 断点是布局或视觉档位，属于 R-67，不混进主题层。

## 3. 注册表接口

`src/client/kernel/theme-registry.js` 暴露六个函数（同作用域直接调用，不需要 import）：

| 函数 | 作用 |
|---|---|
| `registerTheme({ id, label, description?, tokens })` | 注册 / 覆盖一个主题；`tokens` 只写与 `dsh` 不同的项。未知令牌、非法值被忽略；id 只收 `[a-z0-9-]+`，`dsh` 保留。 |
| `listThemes()` | 返回 `[{ id, label, description }]`，`dsh` 永远第一。未来设置行直接喂下拉框。 |
| `applyTheme(id, { persist = false } = {})` | 未知 id 回退 `dsh`；只改 `body.dataset.vibeTheme`；`persist: true` 才写 `localStorage`。 |
| `activeThemeId()` | 当前主题 id；没有 document 时返回内存值。 |
| `themeCssText()` | 生成全部主题的令牌 CSS，注入器拼到 `<style>` 最前面。 |
| `resolvedTokenOf('--vibe-…')` | 读当前主题下的解析值，给 iframe / SVG / canvas 用；拿不到时返回空串。 |

- 持久化键：`dsh-vibe-studio/theme`。启动只读，不写；只有未来设置行调用 `applyTheme(id, { persist: true })` 才落盘。
- 所有主题的 CSS 一次注入，注册新主题时注入器重建一次；切换主题不重建样式表。
- 注册时机可以在能力加载前 / 后；注册表不依赖 `<style>`，由 `kernel/theme.js` 挂刷新钩子。

### 新增一个主题

1. 在任意 client 文件里调用 `registerTheme({ id: 'my-theme', label: '我的主题', tokens: { '--vibe-accent': '…' } })`。
2. 只覆盖需要变的令牌，其余继承 `dsh`；不要复制整份契约。
3. 用 `applyTheme('my-theme')` 验证；需要跨刷新时再传 `{ persist: true }`。
4. 不需要改任何组件 CSS；主题选择 UI 是后续需求。

## 4. 组件 CSS 写法

1. 只写 `var(--vibe-*)`（或局部 `--vibe-ui-*`），**不写 fallback**。
2. 不出现 `--dsw-*` / `--dsh-*` / `--ds-*`；需要新宿主值先加到 `theme-tokens.js`。
3. 不写裸色值；透明度用 `color-mix(in srgb, var(--vibe-xxx) N%, transparent)`。
4. 焦点环统一 `outline: var(--vibe-focus-ring-width) solid var(--vibe-focus-ring); outline-offset: 2px`。
5. 组件令牌由组件根定义：`--vibe-ui-card-bg: var(--vibe-surface-1)`。

### iframe / SVG / canvas

这些地方拿不到父级 CSS 变量，用 `resolvedTokenOf` 取解析值：

- iframe 检查器优先 `--vibe-annotation-accent` / `--vibe-annotation-danger` / `--vibe-annotation-ink`；
- SVG 图标用 `--vibe-icon-contrast`；
- 取不到时返回空串，只丢高亮，不阻断预览。

## 5. 闸门与验收

`scripts/build-client.mjs` 在拼装前检查：

- 组件样式里的 `var(--vibe-*)` 必须存在于 `theme-tokens.js`；
- 非过渡文件不得直接消费 `--dsw-*` / `--dsh-*` / `--ds-*`；
- 非过渡文件不得写 `var(--vibe-*, fallback)` 或裸 `#hex` / `rgb()` / `hsl()`；
- 令牌 CSS 的选择器必须是 `body` / `body[data-vibe-theme=…]`，不是 `:root` / `html`。

过渡期用 `THEME_LEGACY_FILES` 白名单；A4 清空后全量拒绝。验收：

```bash
pnpm check
grep -rn 'var(--dsw-' src/client/capabilities src/client/kernel/theme.js   # 应为空
```

实机：浅色 / 深色各看一遍工作台、任务看板、技能页、同步页、右栏 UI/UX 画布，刷新后默认主题继续跟随宿主。
本轮没有主题选择 UI / 全局调试入口，`applyTheme` 只在插件代码内可调用；切换验收等后续设置行接上再做。
