# 视觉基线：角色令牌、固定档与控件状态

> 从 `project-ui` 的视觉基线迁入，统一由本技能维护；页面**结构契约**（`ui-html/v1`、`data-vs-id`、旁注、上限、
> 画布问题码）看 `project-ui` 的 `format.md`。本技能管「样子」，`project-ui` 管「能不能被画布接受」。
> 来源：Apple HIG 的 Layout / Typography / Color / Motion / Accessibility；只摘原则，不搬原文、表格与截图。

## 1. 角色表（**只有名字，没有色值**）

页面 `:root` 里只写这些角色名；值由这一页自己定（项目风格自由），**不要自创角色名**。

| 角色 | 用途 | 画 dsh-vibe-studio 自身界面时怎么取值 |
|---|---|---|
| `--surface-canvas` / `--surface-raised` / `--surface-sunken` | 底色 / 卡片 / 凹陷区 | 宿主令牌 `--dsw-alias-bg-layer-*` |
| `--border-subtle` / `--border-strong` | 分隔线 / 轮廓 | `--dsw-alias-border-l3` 等 |
| `--label-primary` / `--label-secondary` / `--label-caption` | 标题正文 / 次要 / 辅助 | `--dsw-alias-label-primary` / `-secondary` / `-caption` |
| `--accent` / `--on-accent` | 强调色 / 其上的前景 | `--dsw-alias-button-primary-fill` 等 |
| `--danger` / `--success` / `--warn` | 状态语义 | `--dsw-alias-state-*` |
| `--focus-ring` | 焦点环 | `--dsw-focus-ring-color` |

固定档位（**不许出现中间值**）：

| 令牌 | 取值 | 用在哪 |
|---|---|---|
| `--space-1 … --space-6` | 4 / 8 / 12 / 16 / 24 / 32 px | 所有 padding / margin / gap |
| `--text-caption / body / title / display` | 11 / 13 / 15 / 20 px | 辅助 / 正文 / 区块标题 / 页面标题 |
| 行高 | caption 16 · body 20 · title 22 · display 28 | 与上面成对使用 |
| `--radius-sm` / `--radius-md` | 8 / 12 px | 控件 / 卡片 |
| `--duration-fast` | 120 ~ 200 ms | 所有过渡 |

```css
/* 项目自己的页面（值自填）；画 dsh-vibe-studio 插件自身界面时，值换成上表的 --dsw-* */
:root {
  --surface-canvas: …; --surface-raised: …; --surface-sunken: …;
  --border-subtle: …; --border-strong: …;
  --label-primary: …; --label-secondary: …; --label-caption: …;
  --accent: …; --on-accent: …; --danger: …; --success: …; --warn: …;
  --focus-ring: …;
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px; --space-5: 24px; --space-6: 32px;
  --radius-sm: 8px; --radius-md: 12px; --duration-fast: 160ms;
}
```

## 2. 硬指标（全部可肉眼判定，写完逐条过）

| 项 | 指标 | 违反长什么样 |
|---|---|---|
| 字阶 | 只用 `caption / body / title / display` 四档 | 出现 9 / 10 / 12.5 px，或一页 6 种字号 |
| 间距 | 只用 `space-1 … space-6` | 出现 5 / 7 / 9 / 13 / 18 px 这类手填值 |
| 行高 | 正文 1.5~1.6，标题 1.2~1.3 | 正文挤成 1.2，或长段落无行距 |
| 对比度 | 正文 ≥ 4.5:1；UI 边界与图形 ≥ 3:1 | 深灰底上放中灰字；`--border-subtle` 几乎看不见 |
| 点击区 | 桌面 ≥ 32×32；触屏页 ≥ 44×44 | 图标按钮 16×16 贴边、行内小链接当主操作 |
| 焦点 | `:focus-visible` 必须可见（2px 环 + 2px 偏移） | `outline: none` 裸奔，键盘走查时看不见落点 |
| 状态 | 交互控件至少 default / hover / active / focus / disabled 五态 | 只写了默认态，hover 无变化、disabled 与可用态长得一样 |
| 动效 | ≤ 200ms，只动 `opacity` / `transform` | 动 `width / height / top / left` 造成抖动；0.5s 缓动 |
| 降级 | 必写 `prefers-reduced-motion` 分支 | 开了「减弱动态效果」仍然弹跳 |
| 表意 | 不靠颜色单独表意 | 只有一个小红点表示失败，没有文字或图标 |
| 布局 | flex / grid + 断点；不产生横向滚动 | 绝对定位拼版、窄屏把内容挤出视口 |

## 3. 交互控件的五态（务必写全）

```css
.btn { padding: 6px 12px; border-radius: var(--radius-sm); border: 1px solid var(--border-subtle);
       background: var(--surface-raised); color: var(--label-primary);
       transition: background var(--duration-fast) ease, border-color var(--duration-fast) ease; }
.btn:hover { background: var(--surface-sunken); }
.btn:active { transform: translateY(1px); }
.btn:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
.btn:disabled { opacity: 0.5; cursor: not-allowed; }
.btn--primary { background: var(--accent); color: var(--on-accent); border-color: transparent; }
.btn--danger { color: var(--danger); border-color: var(--danger); }
input:invalid { border-color: var(--danger); }        /* 表单非法态：必须同时给一段文字说明 */
@media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
```

## 4. 常见错误 → 修法

| 错误 | 修法 |
|---|---|
| 一排等权按钮，看不出该点哪个 | 只留一个强调色主按钮，其余降级 |
| 用渐变 / 大阴影造层级 | 用留白与 `--surface-*` 的深浅差造层级 |
| 卡片贴在底上没边界 | 给 `--border-subtle` 或换 `--surface-raised` |
| 表格里字太小塞得下更多列 | 减列 / 折叠次要列，别降到 caption 以下 |
| 空态只有一句「暂无数据」 | 说明 + 一个明确的主操作 |
| 弹层自己写一套圆角与间距 | 复用 `--radius-md` / `--space-*`，与页面同源 |

## 5. 写完自检（视觉侧，逐条答「是」）

1. 一页只有一处强调色？四个字阶之内？间距全落在 `space-*`？
2. 每个可点的东西都有 hover / active / focus-visible / disabled？
3. 键盘 Tab 走一遍，落点看得见；触屏页点击区够 44？
4. 关掉动效（`prefers-reduced-motion`）页面仍然完整可读？
5. 状态除了颜色还有文字或图标？
6. 窄屏（≤ 560px）不横向滚动、主操作仍在首屏？

## 6. 整页骨架（可直接抄，按项目品牌换值）

```html
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <title>设置</title>
  <style>
    :root { --surface-canvas: #f7f7f8; --surface-raised: #ffffff; --surface-sunken: #eeeeef;
            --border-subtle: #00000014; --label-primary: #1b1c1e; --label-secondary: #5c5f66;
            --accent: #2f6fed; --on-accent: #ffffff; --danger: #c4342b; --focus-ring: #2f6fed;
            --space-2: 8px; --space-3: 12px; --space-4: 16px; --space-5: 24px;
            --radius-sm: 8px; --radius-md: 12px; --duration-fast: 160ms; }
    * { box-sizing: border-box; }
    body { margin: 0; background: var(--surface-canvas); color: var(--label-primary);
           font: 13px/20px system-ui, -apple-system, "PingFang SC", sans-serif; }
    .page { max-width: 560px; margin: 0 auto; padding: var(--space-4); }
    h1 { margin: 0 0 var(--space-4); font-size: 20px; line-height: 28px; font-weight: 600; }
    .form { display: grid; gap: var(--space-3); padding: var(--space-4); background: var(--surface-raised);
            border: 1px solid var(--border-subtle); border-radius: var(--radius-md); }
    .row { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); }
    .muted { color: var(--label-secondary); font-size: 11px; line-height: 16px; }
    .btn { padding: 6px 12px; border-radius: var(--radius-sm); border: 1px solid var(--border-subtle);
           background: var(--surface-raised); color: var(--label-primary); font: inherit; cursor: pointer;
           transition: background var(--duration-fast) ease; }
    .btn:hover { background: var(--surface-sunken); }
    .btn:active { transform: translateY(1px); }
    .btn:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
    .btn:disabled { opacity: .5; cursor: not-allowed; }
    .btn--primary { background: var(--accent); color: var(--on-accent); border-color: transparent; }
    @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
  </style>
</head>
<body>
  <main class="page" data-vs-id="page" data-vs-hint="设置页：标题 + 表单">
    <h1 data-vs-id="title">设置</h1>
    <form class="form" data-vs-id="form-main">
      <label class="row" data-vs-id="field-theme">主题
        <select data-vs-id="select-theme"><option>跟随系统</option><option>浅色</option><option>深色</option></select>
      </label>
      <p class="muted" data-vs-id="hint-theme">跟随系统时由操作系统决定深浅色。</p>
      <div class="row" data-vs-id="actions">
        <button class="btn" type="button" data-vs-id="btn-cancel">取消</button>
        <button class="btn btn--primary" type="submit" data-vs-id="btn-save">保存</button>
      </div>
    </form>
  </main>
</body>
</html>
```

这份骨架同时演示：单文件 + 内联样式 + 角色令牌 + 四档字号（20 / 13 / 11）+ space 档位 + 五态 + 焦点环 + 动效降级。
骨架里的 `data-vs-id` 是 UI/UX 工具的要求（格式细则看 `project-ui` 的 `format.md`）；本文只看视觉。

## 7. 结构契约在别处

页面骨架的**强制**部分（`data-vs-id` / `data-vs-hint` / `data-vs-nav`、旁注字段、悬空与冲突、画布问题码）：
`project-ui` 技能的 `references/format.md`。本技能与它分工——**本技能管样子，它管能不能被画布接受**；
两边冲突以 `format.md` 与插件实现为准。

## 8. 复发过的坑

写之前与评审时扫一眼 `pitfalls.md`：只收真的复发过的问题（如瞬时提示进文档流、选中态用几何变化），
每条都有「一眼可判」的自检；能变成通用硬指标的会晋升到本文或 `foundations.md`。

## 9. 来源

- Apple Human Interface Guidelines — `https://developer.apple.com/design/human-interface-guidelines/`
  （重点读 Layout、Typography、Color、Accessibility 几节）
- dsh-vibe-studio 插件自身界面用的是宿主设计令牌（`--dsw-*`）：对应关系见本文 §1 右列。
