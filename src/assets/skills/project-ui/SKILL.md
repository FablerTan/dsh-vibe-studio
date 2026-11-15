---
name: project-ui
description: 维护项目内 .vibe-studio/sketch/<kebab>.html（ui-html/v1 单文件 HTML 页面）与 <kebab>.annotations.json（用户提示词 / 占位标注）：页面是给 AI 的前端设计真源，用户在 dsh-vibe-studio 的「UI/UX」画布（宿主右栏 tab）里选中元素写提示词、拖入占位，你按标注改页面。默认只做前端页面，不写 CSS 框架 / 构建配置 / 后端；标注明确要求实现到正式代码时按标注接。
whenToUse: 用户说「画个界面 / 新建一页 / 照这个截图做一版 HTML / 改了这页 / 按面板里的标注改页面」，或需要先读项目 .vibe-studio/sketch/*.html 再实现前端时。
---

# 界面页面（ui-html/v1）

项目里的 `.vibe-studio/sketch/<kebab>.html` 是**给 AI 的前端设计真源**：你直接写真实 HTML + CSS，
用户在 dsh-vibe-studio 的「UI/UX」画布（宿主右栏 tab，与会话同屏）里看真实渲染、选中元素写提示词、
从组件库拖入「这里要加什么」的占位；插件只读 HTML，**只写同名的 `.annotations.json`**（用户点保存时）。

```
需求 --> 写 sketch/<kebab>.html（本技能） --> 用户在画布里标注 --> 改 HTML、把标注标 done --> 前端实现
```

## 1. 先找、再读、再动手

1. 先列 `ls .vibe-studio/sketch/`（目录不存在 = 还没有页面，不是错误）。
2. 有 `.html` 就先读它和同名 `.annotations.json`；确认要改哪一页、哪些 `data-vs-id`。
3. 新建页面：文件名 = kebab-case id；**一页一个文件**，空态 / 加载态 / 错误态各写一份（`<name>--empty.html` 等），
   不要把状态机塞进同一页。

## 2. 硬规则（破一条，画布就会报问题或标注失效）

- **单文件**：内联 `<style>`；不引外部 CSS / JS / 字体；图片用 `data:` URI。
- **不写 `<script>`**：预览不执行脚本，页面是静态设计稿。
- **可标注元素必须写 `data-vs-id`**（kebab-case、全页唯一）；可选 `data-vs-hint="一句人话"` / `data-vs-nav="<页面 id>"`。
- **真 CSS 布局**：flex / grid + `:root` 角色令牌，不给元素写「为了让画布好看」的绝对定位 hack。
- 不写密钥 / token / 真实用户数据（页面随项目进 git）。
- `data-vs-id` 是用户标注的锚点：**改页面时保持稳定**，重构别整页重写 id。

## 3. 视觉基线（样子；细则与自检见 `references/design.md`）

- **一页一个主操作**：强调色只给一个按钮；层级靠留白、字重、位置，不靠渐变与阴影堆叠。
- `:root` 只写**角色名**（`--surface-*` / `--border-*` / `--label-*` / `--accent` / `--danger` / `--focus-ring`），值自己定；
  间距与字号只用固定档：space 4 / 8 / 12 / 16 / 24 / 32，字号 11 / 13 / 15 / 20。
- 交互控件写全五态（hover / active / focus-visible / disabled），**焦点环必须可见**，不许 `outline: none` 裸奔。
- 可及硬指标：正文对比度 ≥ 4.5:1、点击区桌面 ≥ 32×32（触屏页 ≥ 44×44）、动效 ≤ 200ms 且必写 `prefers-reduced-motion`。
- 风格自由（品牌色由项目定），但**不要照抄 dsh-vibe-studio 插件自己的样式**。

## 4. 与用户协作：按旁注改页面

1. 读 `<id>.annotations.json`，只看 `status: "open"` 的条目：
   - `kind: "prompt"`：`target` 指向 `data-vs-id`，`prompt` 是用户的修改要求；
   - `kind: "insert"`：在 `parent` 的第 `index` 个元素**之前**插入 `component` 对应的真实结构（越界按追加；`parent: "body"` = body）；
   - `status: "done"` 已完成，不要重复做。
   - `prompt` 里的 `/<技能 id>` 与 `@<页面 id>` 是用户从画布下拉插入的引用（v0.64.0）：前者是「按这个技能的口径做」，
     后者是「参考同级那一页」——需要时自己去读对应文件 / 技能，不要把它当成普通文字忽略掉。
2. `target` / `parent` 在页面里找不到 = **悬空** → 先问用户挂到哪 / 是否删掉，不要猜一个位置硬塞。
   `status: "done"` 的条目不算悬空（元素多半是用户自己删了），不用再问。
3. 改 HTML：新增元素补 `data-vs-id`；保持既有 id；不动用户没提到的区域；结构大改（换根容器 / 删整块）前先列要点确认。
   **标注优先**：标注里写着「把这个内容实现到正式代码 / 真正接上功能」时，那就是在要正式代码——按标注去改项目实现
   （页面作为设计真源可同步更新），别把它当成「只改页面」。
4. 做过的条目改 `status: "done"`（保留条目，别删；用户可能在画布里回看）。
5. **写完必须告诉用户怎么接上**：右栏「UI/UX」tab →「检查更新」→ 看差异 →「重新载入」。
   你改文件是普通文件写（不经插件）；用户正在标注时先别写盘，避免撞 `SKETCH_STALE`。

## 5. 最小骨架（控件五态一次写全；整页骨架见 `references/design.md` §7）

```html
<style>
  :root { --surface-canvas: …; --surface-raised: …; --surface-sunken: …; --border-subtle: …;
          --label-primary: …; --accent: …; --on-accent: …; --focus-ring: …;
          --space-3: 12px; --radius-sm: 8px; --duration-fast: 160ms; }
  .btn { padding: 6px 12px; border-radius: var(--radius-sm); border: 1px solid var(--border-subtle);
         background: var(--surface-raised); color: var(--label-primary);
         transition: background var(--duration-fast) ease; }
  .btn:hover { background: var(--surface-sunken); }
  .btn:active { transform: translateY(1px); }
  .btn:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
  .btn:disabled { opacity: .5; cursor: not-allowed; }
  .btn--primary { background: var(--accent); color: var(--on-accent); border-color: transparent; }
  @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
</style>
```

值按项目品牌填，**角色名保持不变**（换主题 / 换实现时只动值）。

## 6. 组件库（插入占位时用到）

`card` 卡片 · `list` 列表 · `table` 表格 · `form` 表单 · `nav` 导航 · `toolbar` 工具条 · `empty` 空态 · `modal` 弹层。
组件只是占位语义：落到真实页面按项目自己的样式写。

## 7. 写完自检（结构 → 视觉 → 行为）

1. 结构：`<!doctype html>` / `<title>` / 内联 `<style>` 齐；无 `<script>` / 外链 / `<base>` / `<iframe>`；`data-vs-id` 全页唯一。
2. 视觉：逐条过 `references/design.md` §6（四档字号 / space 档位 / 五态 / 焦点 / 动效降级 / 窄屏不横滚）。
3. **行为与状态**（画布只渲染静态一帧，这一半只能在纸面推演）：照 `references/review.md` §1 答四问——0 / 1 / 100 / 10000 条数据、
   慢网与失败、重复提交、文案长 3 倍。**判据：任何瞬时提示都不得改变既有元素的几何位置**。
4. 坑库：写之前扫一眼 `references/pitfalls.md`（复发过的坑，如 P-1 瞬时提示进文档流、P-2 选中态用加粗）。
   撞上新坑 → **告诉用户「这个值得进坑库」**，由插件侧录入；你只提议，不自己写。
5. 旁注：仍 `open` 的要么已完成、要么原样保留（悬空条目单独告诉用户）。
6. 细则四份：结构 `references/format.md` · 样子 `references/design.md` · 怎么查 `references/review.md` · 坑 `references/pitfalls.md`。
