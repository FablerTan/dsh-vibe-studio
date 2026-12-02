---
status: done             # draft | approved | done | rejected
created: 2026-12-02
approved: 2026-12-02     # 用户批准后填写（日期）
scope: src/client/kernel, src/client/capabilities/**, scripts, docs
requires: R-116
summary: 把 client 前端样式收口为语义主题令牌（--vibe-*）+ 主题注册表；默认主题映射 DSH 令牌，组件只消费 --vibe-*，为多主题留接口（视觉档位归一留给 R-67）
issue: 前端样式散在 14 份 CSS 片段 / 约 4660 行，同一宿主令牌有 2–6 种 fallback、10 个令牌名根本不存在；没有主题抽象，多主题只能改 CSS 或覆盖 55 个宿主令牌
---

# 0115 前端主题层：语义令牌 + 主题注册表

> 关联需求：[R-116](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 相关提案：[0064](0064-vibe-studio-ui-redraw.md)（R-67 视觉归位；其 §5.2 批 1 的「立 --vibe-* 令牌层」一行由本提案承接）
> 视觉基线：[D50](../decisions.md)（角色名是页面与实现的交接面）

## 1. 背景与问题

### 1.1 现状盘点（本轮只读调查）

| 项 | 复核方式 | 结果 |
|---|---|---|
| 样式块数量 | `find src/client -name 'theme*.js' ` + `wc -l` | 16 个 `theme*.js`，其中 2 个只做汇总注册；实际 CSS 在 14 份片段里 |
| 样式体量 | 提取模板字符串后统计 | 约 4660 行 CSS / 827 个规则块 / 3484 条声明 |
| 宿主令牌使用 | `grep -rhoE 'var\(--(dsw|dsh|ds)-[a-z0-9-]+' src/client` | 826 处 `var()`、60 个不同变量（55 个宿主令牌 + 5 个 `--vibe-ui-*` 组件令牌） |
| 同一令牌的 fallback | 按令牌聚合 | 最多 6 种：`--dsw-alias-bg-layer-2` 6 种、`--dsw-alias-label-secondary` 5 种、`--dsw-alias-state-success-primary` 4 种、`--dsw-alias-label-primary` 3 种、`--dsw-alias-border-l1` 2 种 |
| 宿主令牌名有效性 | 对照 DSH 的主题表与打包后的前端 CSS（`design-platform.css` / `base.css` / `focus.css` / `scrollbar.css` / web bundle） | 10 个名字查不到（见下表），另有 3 个是宿主运行时/上游变量（`--dsh-frame-top-clearance` / `--dsh-hairline-width` / `--dsw-shadow-lv3`） |
| 字号 | `grep -rhoE 'font-size: [0-9.]+px'` | 14 档，含 9 / 9.5 / 10.5 / 11.5 / 12.5 这些低于 11 或半像素的档 |
| 间距 | `grep -rhoE '(padding|margin|gap)[a-z-]*: [^;]+'` | 25 种 px 值（2 / 3 / 5 / 6 / 7 / 10 / 14 / 18 …） |
| 圆角 | 按字面值聚合 | 31 处 `999px`、9 处 `8px`、4 处 `6px`、3 处 `10px`，另有 `--dsw-radius-md` 的 10px fallback |
| 焦点 / 动效 | `grep -rc ':focus-visible'` / `prefers-reduced-motion` | `:focus-visible` 只在 6 个文件出现（22 处）；`prefers-reduced-motion` 只有 2 处 |
| 颜色裸值 | 去掉 `var()` 后匹配 hex / rgb / rgba | 样式块里 20 处；另有 iframe 检查器 CSS 8 处、SVG 图标 1 处 |
| 其他视觉值 | `z-index` / `color-mix` | `z-index` 13 种取值；`color-mix()` 86 处（已经大量依赖宿主令牌混色） |

**10 个在宿主主题表里查不到的令牌名**（当前靠 fallback 显示，浅色主题下会露出深色）：

`--dsw-alias-bg-l1` / `--dsw-alias-bg-l2` / `--dsw-alias-bg-l3`（正确族是 `--dsw-alias-bg-layer-*`）、
`--dsw-alias-state-warning` / `--dsw-alias-state-warning-primary`（正确族是 `--dsw-alias-state-warn-*`）、
`--dsw-alias-state-success` / `--dsw-alias-state-error`（正确族带 `-primary` 后缀）、
`--dsw-alias-label-warning`（宿主是 `--dsw-alias-state-warn-label`）、
`--dsw-font-mono`（宿主是 `--dsh-font-family-code-default`）、
`--dsw-radius-l`（宿主是 `--dsw-radius-lg` 或 `-md`）。

### 1.2 三个结构性缺口

1. **没有令牌契约**：同一个语义值在每个文件里各写一份 fallback；令牌名写错时 fallback 恰好是深色，
   深色主题看着「正常」、浅色主题才露馅。改一个颜色要搜 14 个文件，且无法保证它们一起变。
2. **没有主题接缝**：组件 CSS 直接消费 55 个宿主令牌；要做多主题，要么逐个改 4.6k 行 CSS，
   要么在插件根上覆盖 55 个 `--dsw-*`（后者会把宿主令牌名变成主题作者的 API）。
3. **非颜色值没有单一源**：圆角、阴影、动效、滚动条、字体族散在组件里；主题即使只换配色，
   也无法统一控制圆角或动效。字号 / 间距的档位归一属于视觉重画（R-67），不在本提案里偷偷做。

### 1.3 一个必须写进设计的宿主约束：令牌要挂在 `body` 上

宿主把 `--dsw-alias-*` 定义在 `body` / `body[data-ds-dark-theme]`（`design-platform.css`），
而 CSS 自定义属性**只向下继承**。DSH 自己的 `scrollbar.css` 注释把这条写得很清楚：

> The rules sit on `body`, not `html`: design-platform.css declares the `--dsw-alias-*` tokens on `body` …
> custom properties only inherit downward, so an `html` rule resolves them to the guaranteed-invalid value.

因此 `--vibe-*` 的默认映射必须声明在 **`body`** 上（或 `.vibe-shell` / 画布根这类 body 的后代上），
**不能写在 `:root`**：写在 `html` 上时 `var(--dsw-...)` 取不到 body 上的值，会全部落到 fallback，
表现成「浅色主题永远深色」。主题覆盖块用 `body[data-vibe-theme='<id>']`，切换只改 `body` 的 data 属性。

### 1.4 与 0064（R-67）的关系

[0064](0064-vibe-studio-ui-redraw.md) §5.2 批 1 已经写了「`kernel/theme.js` 立 `--vibe-*` 角色令牌层」，
但它只覆盖 kernel + projects，且与「6 页视觉重画」绑在一起。本提案把**主题底座**抽出来做成完整契约：

- 本提案：令牌表 + 注册表 + 全部 6 个能力的样式迁移 + 构建期闸门；**不改字号 / 间距档位**，视觉零回归。
- 0064：页面稿、五态 / 动效降级、字号 11/13/15/20 与间距 4/8/12/16/24/32 的视觉归位；直接消费本提案的令牌。
- 选 A 后，把 0064 §5.2 批 1 的令牌层一行改为「消费 0115 的令牌层」，避免两套 `--vibe-*` 实现。

## 2. 目标与非目标

**目标**

1. **一套语义令牌**：client 所有颜色 / 表面 / 描边 / 状态 / 圆角 / 阴影 / 动效 / 字体族 / 焦点环 / 滚动条
   都只通过 `--vibe-*` 消费；宿主令牌名只出现在一个文件里。
2. **默认主题跟随 DSH**：`dsh` 主题把每个 `--vibe-*` 映射到宿主 `--dsw-*` / `--dsh-*` / `--ds-*`，
   浅色 / 深色开关自动生效；取不到宿主令牌时每个令牌只有**一份**兜底值。
3. **主题注册表接口**：主题 = 一份 `--vibe-*` 覆盖表，不是一份完整 CSS；`registerTheme` / `listThemes` /
   `applyTheme` / `resolvedTokenOf` 四个函数就是「后续多个主题」的接口。
4. **全量迁移**：14 份 CSS 片段 + iframe 检查器 CSS + SVG 图标颜色都改为消费令牌；
   组件 CSS 里不再出现 `--dsw-*`、裸色值、每处各写一份的 fallback。
5. **可执行的闸门**：构建期 / 探针能发现「组件又直接写了宿主令牌」「用了未定义的 `--vibe-*`」
   「在 `:root` 而不是 `body` 上定义主题」三类漂移。
6. **视觉零回归**：除「10 个错误令牌名被修正」「`--dsw-radius-md` 的 10px fallback 归到 12px」
   「遮罩统一到宿主 `--dsw-alias-bg-mask-1`」三处小修外，默认主题的观感应与现状一致；字号 / 间距档位不动。

**非目标**

- **不做**字号 / 行高 / 间距的档位归一：那是 R-67（0064 已定 11/13/15/20 与 4/8/12/16/24/32），
  本提案只把「主题相关的值」令牌化，避免把视觉重画混进基础设施。
- **不做**主题选择 UI：本轮只留接口（注册表 + `applyTheme` + `listThemes`）；设置行 / 配置字段是后续需求。
- **不做**按项目主题、按能力主题、按会话主题；主题是插件级、全文档级。
- **不做** iframe 里被预览页面本身的主题：那是 AI 写的页面自己的 CSS；只让「检查器 / 选中框 / 占位框」跟随插件主题。
- **不引**第三方 CSS / 图标包 / UI 组件包，不改 host，不改 `INV-4` 的零依赖口径。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 纯呈现层，不碰模板 / 校验 / id 推导 |
| INV-2 双半身单向契约 | 否 | 只改 client 的样式与 kernel；不发新请求、不 import host |
| INV-3 永不 crash boot | 是（保持） | `registerTheme` / `applyTheme` 对未知 id、非法令牌、缺失 `document` 都静默降级；样式注入失败仍返回 false |
| INV-4 零外部运行时依赖 | 是（保持） | 只新增自有 JS 与 CSS 变量；不引第三方、不打包宿主包 |
| INV-5 副作用只在用户点击后 | 是（收窄） | 本轮只有 `applyTheme(id, { persist: true })` 会写 `localStorage`；默认 `persist: false`，启动只读不写。项目文件零写入 |
| INV-6 长任务不阻塞 | 否 | 不涉及 job |
| INV-7 面板与工具共用 operation 层 | 否 | 不改参数 / 校验 / 信封 |
| INV-8 文档与代码同变更 | 是 | 同变更更新 `docs/client-theme.md`（新建）、`AGENTS.md` §2.10、`docs/structure.md`、`README` 版本历史、`docs/decisions.md`（D102）、`docs/roadmap.md` |
| INV-9 先提案后代码 | 是 | 本提案即其产物 |
| 红线 R-A ~ R-J | 无 | 不复制规则、不引依赖、不自行重启 DSH；R-I「大重构先提案」正是本提案的触发条件 |

**D22 / D50 自检**：D22 要求「样式走 DSH 设计令牌 + 插件私有样式表」；本提案不绕开 DSH 令牌，
而是把「插件私有样式表」升级成「**一个映射文件 + 语义令牌层**」，组件仍不引第三方、仍跟随宿主深浅色。
D50 的角色名（`surface-*` / `border-*` / `label-*` / `accent` / `on-accent` / `focus-ring`）
直接成为 `--vibe-*` 的命名依据。批准后追加 D102，明确「组件只消费 `--vibe-*`，宿主令牌只在
`theme-tokens.js` 出现；fallback 只在令牌定义处一份」。

## 4. 实现路径（≥ 2 条）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）主题底座 + 全量令牌化，字号 / 间距不动** | 新建 `kernel/theme-tokens.js`（契约 + `dsh` 主题）与 `kernel/theme-registry.js`（注册 / 切换 / 解析）；`kernel/theme.js` 注入令牌 CSS + 基础块；14 份 CSS 片段把 `var(--dsw-*, fallback)` 机械替换为 `var(--vibe-*)`；iframe / 图标改消费令牌 | kernel 2 新 + 1 改；14 份样式块；2 个非 CSS 面；构建期闸门 + 探针 | 机械 diff 约 4.6k 行，需分 4 批；每批实机看浅 / 深色；默认主题必须保持观感 | **推荐**：一次把「主题相关值」收口，视觉风险可控；字号 / 间距留给 R-67，职责不混 |
| B 一步到位（含字号 / 间距归一） | 在 A 上再加字号 / 行高 / 间距令牌，并机械落到 11/13/15/20 与 4/8/12/16/24/32 | A + 全部 CSS 重排 + 页面稿验收 | 视觉变化大，需逐页走查；与 R-67 重叠，0064 的批 1 基本被本提案吃掉 | 备选：想「一次做完」时选，但会把基础设施和视觉重画绑死 |
| C 只做宿主令牌覆盖壳 | 不建语义层；注册表只在 `.vibe-shell` / 画布根上覆盖 `--dsw-*`，组件 CSS 一行不改 | 1 个 kernel 文件 + 主题定义 | 主题作者要记住 55 个宿主令牌；fallback 漂移、错误令牌名、非颜色值都修不了；宿主改名即断 | 不推荐：快，但不是「抽象」，只是换一种写法继续耦合 |
| D 每个主题一份完整 CSS | 主题 = 整套组件样式，运行时换 `<style>` | 每主题 4.6k 行 | 主题间漂移、无法复用、改组件要改 N 份 | 不推荐：维护成本随主题数线性增长 |

**A 的内部分批（每批一个可回滚提交）**

- **A0 底座**：新增 `theme-tokens.js` / `theme-registry.js`，`theme.js` 注入令牌块；
  组件 CSS 暂不迁移（令牌未被消费），视觉零变化；同批新建 `docs/client-theme.md` 的契约骨架（INV-8 不拖到收口）。
  探针先测注册 / 切换 / CSS 生成。
- **A1 试点**：迁移 `kernel/theme.js` 基础块 + `projects`（看板 / 创建 / 工作台 / 设置 / MCP）。
  浅色 / 深色实机各看一遍；修正令牌名错误。
- **A2 其余能力**：`tasks` / `skills` / `sync`（含它们的提示条、状态徽标、表单）。
- **A3 画布与非 CSS 面**：`sketches` 六份样式块 + iframe 检查器 CSS + SVG 图标；
  打开右栏画布，验证选中框 / 占位框在浅色 / 深色下都可辨。
- **A4 收口**：删除组件里所有 `--dsw-*` 直引与裸色值，构建期闸门从「白名单过渡」切到「全量拒绝」；
  补齐 `docs/client-theme.md` 的令牌表与新增主题步骤；0064 §5.2 改指本提案。

## 5. 设计

### 5.1 三层结构

```
宿主令牌（--dsw-* / --dsh-* / --ds-*，body 上）
        │  只在 kernel/theme-tokens.js 映射一次
        ▼
主题令牌（--vibe-*，body / body[data-vibe-theme=id]）
        │  组件 CSS 只消费这一层，无 fallback
        ▼
组件令牌（--vibe-ui-*，局部组件自己定义：卡片 / 画布浮层等）
```

- **宿主令牌**：不手写第二份；由 DSH 提供。
- **主题令牌**：契约 + 默认主题 + 可选主题覆盖；这是「换主题」的唯一开关。
- **组件令牌**：如 `--vibe-ui-card-bg`，定义在组件根上、由主题令牌派生；主题作者不需要知道它们。

### 5.2 令牌契约（推荐 A 的范围）

下表是**语义角色**，不是最终文件格式；实现时一行一个令牌，附用途与默认值。
「默认映射」列写宿主令牌，括号里是唯一的兜底值（只此一份，组件 CSS 不再写 fallback）。

| 组 | 令牌 | 默认映射（`dsh` 主题） |
|---|---|---|
| 表面 | `--vibe-surface-canvas` | `var(--dsw-alias-bg-base, #151517)` |
| 表面 | `--vibe-surface-1` / `-2` / `-3` | `var(--dsw-alias-bg-layer-1/2/3, #232324 / #2a2b2d / #353638)` |
| 表面 | `--vibe-surface-settings` | `var(--dsw-alias-settings-card-fill, #2c2c2e)` |
| 表面 | `--vibe-surface-code` | `var(--dsw-alias-markdown-code-block, #1b1b1c)` |
| 表面 | `--vibe-scrim` | `var(--dsw-alias-bg-mask-1, #00000080)` |
| 文字 | `--vibe-text-primary` / `-secondary` / `-tertiary` / `-caption` | `var(--dsw-alias-label-primary/secondary/tertiary/caption, …)` |
| 文字 | `--vibe-text-inverse` | `var(--dsw-alias-label-primary-inverted, #17181a)` |
| 文字 | `--vibe-text-link` | `var(--dsw-alias-link, #7aaaff)` |
| 文字 | `--vibe-icon-contrast` | `var(--dsw-static-neutral-00, #f9fafb)` |
| 描边 | `--vibe-border-subtle` / `-default` / `-strong` / `-input` | `var(--dsw-alias-border-l1/l2/l3/l4, …)` |
| 交互 | `--vibe-bg-hover` / `--vibe-bg-active` | `var(--dsw-alias-interactive-bg-hover/active, …)` |
| 交互 | `--vibe-focus-ring` | `var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #7aaaff))` |
| 交互 | `--vibe-focus-ring-width` | `var(--dsw-focus-ring-width, 2px)` |
| 强调 | `--vibe-accent` | `var(--dsw-alias-state-business-primary, #7aaaff)` |
| 强调 | `--vibe-brand` | `var(--dsw-alias-brand-primary, #f9fafb)` |
| 强调 | `--vibe-accent-fill` / `-hover` | `var(--dsw-alias-button-primary-fill/hover, …)` |
| 强调 | `--vibe-on-accent` | `var(--dsw-alias-label-primary-foreground, #0f1115)` |
| 状态 | `--vibe-success` / `-strong` / `-bg` | `var(--dsw-alias-state-success-primary/secondary/tertiary, …)` |
| 状态 | `--vibe-warn` / `-strong` / `-bg` / `-label` | `var(--dsw-alias-state-warn-primary/secondary/tertiary/label, …)` |
| 状态 | `--vibe-danger` | `var(--dsw-alias-state-error-primary, #f25a5a)` |
| 状态 | `--vibe-done` / `--vibe-idle` | `var(--dsw-alias-state-done-primary, #9b8cff)` / `var(--dsw-alias-state-idle-primary, #8b8f96)` |
| 其他 | `--vibe-hairline` | `var(--dsh-hairline-width, 0.5px)` |
| 其他 | `--vibe-scrollbar-thumb` / `-hover` | `var(--dsw-alias-scrollbar-bg-l2/hover-l2, …)` |
| 其他 | `--vibe-scrollbar-size` | `5px` |
| 其他 | `--vibe-shadow-popover` | `var(--dsw-shadow-lv3, 0 8px 24px #00000059)` |
| 其他 | `--vibe-shadow-overlay` | `0 24px 64px #00000080`（插件专属值） |
| 其他 | `--vibe-toast-bg` / `-label` / `-action` | `var(--dsw-alias-toast-bg/label/action, …)`（`--vibe-toast-bg` 同时是 toast 的表面色） |
| 画布标注 | `--vibe-annotation-accent` / `-danger` / `-ink` | `#4c8dff` / `#f25a5a` / `#2c62c9`（叠在任意 AI 页面上，固定值，不跟宿主深浅色） |
| 其他 | `--vibe-frame-top-clearance` | `var(--dsh-frame-top-clearance, 0px)` |
| 圆角 | `--vibe-radius-xs` / `-sm` / `-md` / `-lg` / `-xl` | `var(--dsw-radius-xs/sm/md/lg/xl, 4/8/12/16/20px)` |
| 圆角 | `--vibe-radius-pill` | `999px` |
| 字体 | `--vibe-font-family` | `var(--dsw-font-family, …)` |
| 字体 | `--vibe-font-mono` | `var(--dsh-font-family-code-default, …)` |
| 动效 | `--vibe-duration` / `--vibe-duration-fast` / `--vibe-ease` | `var(--ds-transition-duration / -fast / --ds-ease-in-out, …)` |

**不在本表里的值**：字号 / 行高 / 间距 / `z-index` / 宽高 / 断点。它们是布局或视觉档位，
不是主题令牌；R-67 若需要，再按同一模式加一组 `--vibe-text-*` / `--vibe-space-*`，不需要改注册表接口。

### 5.3 主题注册表接口（这是「留下接口」的实体）

```js
// kernel/theme-registry.js（示意，不是最终代码）

/**
 * 注册 / 覆盖一个主题。tokens 只需写与 dsh 不同的项；未知键忽略，绝不抛。
 * @param {{ id: string, label: string, description?: string,
 *           tokens: Record<string, string> }} theme
 */
registerTheme(theme)

/** 已注册主题的元信息列表（默认主题 dsh 永远在第一位）。 */
listThemes() // → [{ id, label, description }, …]

/**
 * 切换主题：只改 document.body 的 data-vibe-theme，不重建样式表。
 * 未知 id 回退 dsh；persist 缺省 false，只有未来设置行点击时才写 localStorage。
 */
applyTheme(id, { persist = false } = {})

/** 当前主题 id（没有 document 时返回内存值，启动默认 'dsh'）。 */
activeThemeId()

/** 生成全部主题的令牌 CSS（注入器拼到 <style> 最前面）。 */
themeCssText()

/** 读当前主题下某个令牌的**解析值**，给 iframe / SVG / canvas 这类拿不到父级 var 的地方用。 */
resolvedTokenOf('--vibe-accent') // → 'rgb(122, 170, 255)' 或 ''
```

- **CSS 生成**：`body { --vibe-…: …; }` 是默认主题；每个非默认主题生成
  `body[data-vibe-theme='<id>'] { --vibe-…: …; }`。所有主题的 CSS 一次注入，
  切换只改 `body` 的 data 属性——不闪、不重建 `<style>`、HMR 安全。
- **注册时机**：主题可以在能力加载前 / 后注册；注册表在注入器之前定义，注册时若样式标签已存在就重建一次。
- **校验**：id 只收 `[a-z0-9-]+`（`dsh` 保留）；令牌值禁止 `{` `}` `;` `!important`；
  未知令牌键忽略并 warn；主题只覆盖它声明的项，其余继承 `dsh`。
- **持久化**：`localStorage` 键 `dsh-vibe-studio/theme`；启动时只读、不写；
  未来设置行调用 `applyTheme(id, { persist: true })` 才落盘。取不到 localStorage 时静默。
- **未来设置行**：`listThemes()` 直接喂下拉框；选完调 `applyTheme`。若之后决定走 profile 配置，
  再加 `Config.theme`，注册表接口不变。

### 5.4 组件 CSS 的写法约束

1. 组件 CSS 只写 `var(--vibe-*)`（或局部 `--vibe-ui-*`），**不写 fallback**；兜底在令牌定义处一份。
2. 不出现 `--dsw-*` / `--dsh-*` / `--ds-*`；需要新宿主值时，先加到 `theme-tokens.js`。
3. 不写裸色值；需要透明度用 `color-mix(in srgb, var(--vibe-xxx) N%, transparent)`（宿主已大量使用）。
4. 组件令牌（如 `--vibe-ui-card-bg`）由组件根定义、由主题令牌派生：
   `--vibe-ui-card-bg: var(--vibe-surface-1)`。
5. iframe / SVG / canvas 这类**跨文档或拿不到父级变量**的地方，用 `resolvedTokenOf` 取解析值；
   iframe 检查器优先用 `--vibe-annotation-accent` / `--vibe-annotation-danger` / `--vibe-annotation-ink`
   （它们是叠在任意 AI 页面上的固定色，不跟宿主深浅色），取不到时返回空串、只丢高亮，不阻断预览。
6. 焦点环统一写 `outline: var(--vibe-focus-ring-width) solid var(--vibe-focus-ring); outline-offset: 2px`；
   `@media (prefers-reduced-motion: reduce)` 统一关过渡。

## 6. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/kernel/theme-tokens.js` | **新建**：令牌契约（名称 / 用途 / 默认映射 / 兜底）+ `dsh` 主题；宿主令牌名只在这里出现 |
| `src/client/kernel/theme-registry.js` | **新建**：`registerTheme` / `listThemes` / `applyTheme` / `activeThemeId` / `themeCssText` / `resolvedTokenOf` / 持久化 |
| `src/client/kernel/theme.js` | 注入器先拼 `themeCssText()`；基础块全部换 `--vibe-*`；保留 `registerStyleBlock` / `buttonClass` 签名 |
| `src/client/capabilities/projects/view/theme-{cards,workbench,home}.js` | 3 份片段换令牌；修正 `--dsw-alias-label-warning` 等错误名 |
| `src/client/capabilities/tasks/view/theme.js` | 换令牌；修正 `--dsw-alias-state-warn-*` 族 |
| `src/client/capabilities/skills/view/theme.js` | 换令牌；修正 `--dsw-font-mono` / `--dsw-alias-state-success` / `--dsw-alias-state-error` |
| `src/client/capabilities/sync/view/theme.js` | 换令牌；修正 `--dsw-alias-bg-l1/l2/l3` / `--dsw-alias-state-warning` |
| `src/client/capabilities/remote/view/theme.js` | 换令牌；修正 `--dsw-font-mono` |
| `src/client/capabilities/sketches/view/theme-{canvas,immersive,size,home,pages,notices}.js` | 6 份片段换令牌；修正 `--dsw-alias-state-warning-primary` |
| `src/client/capabilities/sketches/view/ui-preview.js` | 注入 iframe 的检查器 CSS 从常量改为 `uiPreviewCss()`，用 `resolvedTokenOf` 取 `--vibe-annotation-*` |
| `src/client/capabilities/skills/view/skill-icons.js` | 图标折角 / 字形颜色改用 `--vibe-icon-contrast` |
| `scripts/build-client.mjs` | SOURCES 登记 2 个新 kernel 文件；构建期主题闸门（见 §8） |
| `src/client/app-probe.js` | 导出令牌契约 / 注册表 / CSS 生成面，供探针断言 |
| `scripts/probe-client.mjs` | 新增一节：主题注册 / 覆盖 / 未知 id 回退 / `body` 选择器 / 令牌闭环 |
| `docs/client-theme.md` | **新建（A0 起同步长）**：令牌表、主题新增步骤、iframe / 画布标注取值方式、验收命令；在 `docs/README.md` 登记 |
| `AGENTS.md` | §2.10 改为「组件只消费 `--vibe-*`；宿主令牌只在 `theme-tokens.js`；fallback 只在令牌定义处一份」 |
| `docs/structure.md` | kernel 目录行补 `theme-tokens` / `theme-registry`；§3 表更新 |
| `docs/decisions.md` | 追加 D102（主题令牌契约 + 注册表；D22 的演进） |
| `docs/roadmap.md` / `docs/changes/README.md` | R-116 / 0115 状态；实施完成后移入最近需求窗口 |
| `README.md` | 版本历史 + 结构 / 文档索引（实施时） |

> 体量提醒：`AGENTS.md` 与 `docs/structure.md` 已到预算 99% 左右。实施时必须**等量替换**
> （把旧叙述移进提案 / changelog），不能只追加，否则 `check-docs` 的体量棘轮会红。

## 7. 行为变化

- **默认无可见变化**：不选主题时 `dsh` 主题仍映射宿主令牌，浅色 / 深色跟随宿主；
  只有错误令牌名被修正、10px 圆角 fallback 归到 12px、遮罩统一到宿主 mask 这类小修。
- **新增接口**：`registerTheme` / `listThemes` / `applyTheme` / `resolvedTokenOf`；
  未来加主题只写一份令牌覆盖表，不改组件 CSS。
- **字体族**：`.vibe-shell` / `.vibe-ui-canvas` 显式消费 `--vibe-font-family`（默认仍是宿主字体），
  主题可以整体换字体；等宽文本统一消费 `--vibe-font-mono`。
- **iframe 检查器**：选中框 / 占位框跟随主题令牌，浅色主题下不再固定蓝 / 红。
- **不变**：路由、请求、错误信封、页面结构、`data-vibe-*` 定位属性、探针既有断言；
  host 半身零改动。
- **不需要重启 host**：只改 client 产物 `lib/client.js`，刷新页面即可；若宿主缓存了旧产物，重载页面 / 重开该 tab。

## 8. 验证

**自动化**

1. `pnpm check` 全绿。
2. 构建期闸门（建议放进 `scripts/build-client.mjs`，与「源码清单覆盖 / 顶层判重」同一位置）：
   - 每个组件样式块里的 `var(--vibe-*)` 都能在 `theme-tokens.js` 契约里找到；
   - 组件样式块 / `ui-preview.js` / `skill-icons.js` 里不出现 `var(--dsw-*` / `var(--dsh-*` / `var(--ds-*`；
   - 组件样式块里不出现裸 `#hex` / `rgb(` / `hsl(`（`color-mix` 允许）；
   - 令牌 CSS 的选择器是 `body` / `body[data-vibe-theme=…]`，不是 `:root` / `html`；
   - 过渡期用 `THEME_LEGACY_FILES` 白名单（A0 全量、A1 后缩小、A4 清空）；白名单外的直引即红。
3. 探针（`scripts/probe-client.mjs` 新增一节）：
   - `themeCssText()` 含全部契约令牌，默认块选择器是 `body`；
   - `registerTheme({ id:'probe', tokens:{ '--vibe-accent':'rgb(1 2 3)' } })` 后 CSS 出现
     `body[data-vibe-theme='probe']` 且只含覆盖项；
   - `applyTheme('nope')` 回退 `dsh`、不抛；`applyTheme('probe')` 在假 document 上写 `body.dataset.vibeTheme`；
   - 未知令牌键被忽略；非法 id 被拒；`resolvedTokenOf` 在无 document 时返回 `''`；
   - 每个 `*_STYLES` 里不再出现 `--dsw-`（A4 后）。
4. 静态复核：
   - `grep -rn 'var(--dsw-' src/client/capabilities src/client/kernel/theme.js` → 0（`theme-tokens.js` 除外）；
   - `grep -rnE '#[0-9a-fA-F]{3,8}\b' src/client/capabilities/*/view/theme*.js` → 0。

**实机**（需用户操作，刷新页面即可，不需要重启 host）

1. 浅色 / 深色各看一遍：工作台主页、创建 / 纳管 / 详情 / 设置弹层、任务看板 / 详情、技能页、同步页。
2. 右栏 UI/UX：主页、画布选中框 / 占位框 / 元素树 / 检查器；浅色主题下选中框仍可辨。
3. 打开控制台执行 `applyTheme('dsh')` 与一个临时注册主题，确认只换颜色、不破布局、不写项目文件；
   刷新后回到默认（本轮不持久化）。
4. 键盘 Tab 走一遍，焦点环在浅 / 深色下都可见。
5. 系统「减弱动态效果」开启后，弹层 / toast 过渡不动。

**验收标准**：`pnpm check` 全绿 + 上面的静态复核为 0 + 实机 1–5 通过；
主题切换后 `document.body.dataset.vibeTheme` 变化、样式标签仍只有一个、宿主 UI 颜色不变。

## 9. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 令牌块写到 `:root` | 浅色主题全部落到深色 fallback | 构建期断言选择器必须是 `body`；探针断言 CSS 前缀；单文件修正 |
| 宿主令牌改名 / 升级 DSH | 某个令牌变 fallback | 宿主令牌只在 `theme-tokens.js`，一处改；令牌表附宿主来源注释 |
| 机械替换引入笔误 | 某块颜色 / 圆角错 | 分批提交，逐批浅 / 深色走查；`git revert` 单批 |
| 裸色值 / 直引清不干净 | 主题换色不彻底 | 白名单逐步缩小，A4 清零；闸门挡住新增 |
| `resolvedTokenOf` 在 iframe 场景返回空 | 选中框丢高亮 | 空串时只丢高亮、不阻断预览；实机浅 / 深色各验一次 |
| 主题值注入 CSS | 样式被破坏 | 只允许字符串、禁 `;{}!`；`textContent` 写入，不用 innerHTML |
| 0064 与本提案两套 `--vibe-*` | 令牌重复 / 漂移 | 批准 A 后把 0064 §5.2 批 1 改为「消费 0115 的令牌层」，0064 不再自建 |
| AGENTS / structure 超预算 | `check-docs` 红 | 等量替换旧叙述；预算只降不升 |

## 10. 拍板记录（2026-12-02）

- **路径 A**：主题底座 + 全量令牌化；字号 / 间距档位归一留给 R-67（0064）。
- **0064 的令牌层**：同意把 0064 §5.2 批 1 的「立 --vibe-* 层」改为「消费 0115」，0064 不再自建。
- **令牌前缀**：`--vibe-*`。
- **持久化**：本轮只留 `persist` 接口，不写 localStorage。
- **闸门位置**：放进 `scripts/build-client.mjs`。
- **主题选择 UI**：本轮不做，后续另立 R。

## 11. 实施记录

**实际改动**（v0.108.0，A0–A4 五个提交）：

- 新增 `src/client/kernel/theme-tokens.js`（74 个语义令牌 + `dsh` 默认主题）与 `theme-registry.js`
  （`registerTheme` / `listThemes` / `applyTheme` / `activeThemeId` / `themeCssText` / `resolvedTokenOf`，
  持久化只留 `persist` 接口，启动只读不写）。
- `kernel/theme.js` 注入令牌块（`body` / `body[data-vibe-theme='id']`）+ 挂注册表刷新钩子；基础块全部换 `--vibe-*`。
- 14 份能力样式片段（projects 3 / tasks / skills / sync / remote / sketches 6 / kernel 1）全部迁移；
  iframe 检查器 CSS 改成 `uiPreviewCss()`，用 `resolvedTokenOf` 取 `--vibe-annotation-*`；SVG 图标改用 `--vibe-icon-contrast`。
- `scripts/build-client.mjs` 新增主题闸门：未定义 `--vibe-*`、宿主令牌直引、`var(--vibe-*, fallback)`、裸色值、
  `:root` / `html` 选择器都直接红；`THEME_LEGACY_FILES` 过渡白名单在 A4 清空。
- `src/client/app-probe.js` 导出令牌 / 注册表面；`scripts/probe-client.mjs` 新增第 37 节（CSS 生成 / 注册 / 切换 / 持久化 / 解析）。
- 文档：新建 `docs/client-theme.md`，更新 `AGENTS.md` §2.10、`docs/structure.md`、`docs/decisions.md` D102、README 版本历史。

**与提案的偏差**：

1. 令牌表比 §5.2 多出几项，都是为了「视觉零回归」：`--vibe-surface-paper`（预览页纸面固定白）、
   `--vibe-on-solid` / `--vibe-on-warn`（饱和色上的文字）、`--vibe-shadow-soft/float/raised/dialog/toast/tip/drawer`
   （原 7 种散落阴影各归一个语义档）、`--vibe-radius-3xs/2xs/compact`（2 / 6 / 7px 既有圆角）、
   `--vibe-scrollbar-size`（5px）。
2. 下拉箭头原来是带 `%2381858C` 的 SVG data URI，没法消费 `var()`；改成两条 CSS 渐变画箭头，
   颜色才能跟随 `--vibe-text-caption`。
3. `remote` 样式在 A2 一并迁移（§4 的 A2 只写了 tasks / skills / sync，remote 文件数少、同类，随批处理）。
4. iframe 拿不到父级变量，`uiPreviewCss()` 在取不到令牌时退回 `transparent` / 通用等宽字体，
   只丢高亮、不阻断预览（与 §5.4 第 5 条一致）。
5. 没有暴露全局调试入口，控制台不能直接调 `applyTheme`；本轮只留代码内接口，主题切换验收等设置行接入后再做
   （§8 第 3 步的「控制台执行」相应推迟）。

**验证**：`pnpm check` 全绿（client 探针新增的主题一节通过）；静态复核
`grep -rn 'var(--dsw-' src/client/capabilities src/client/kernel/theme.js` 为 0、
组件样式里裸 hex / rgb / hsl 为 0。**实机浅 / 深色与键盘焦点环待用户按 §8 复核**。

**遗留**：主题选择 UI（下拉 / 设置行）留后续需求；字号 / 行高 / 间距档位仍归 R-67；本轮 `persist` 只留接口，不写 localStorage。
