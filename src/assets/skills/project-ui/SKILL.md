---
name: project-ui
version: 1.10.0
description: 维护项目内 .vibe-studio/sketch/<kebab>.html（ui-html/v1 单文件 HTML 页面）、<kebab>.annotations.json（用户提示词 / 占位标注）、<kebab>.notes.json（只读设计说明）、<kebab>.size.json（只读页面尺寸）与 index.json（目录 + 页面状态）：只负责 UI/UX 工具的契约——一屏一文件、data-vs-id、变体 data-vs-variant、覆盖层 dialog + data-vs-overlay / data-vs-opens、比例声明 data-vs-ratio、旁注协作、设计说明外置、入口 / 子页分级、五状态、画布问题码、文件上限与组件占位语义；布局 / 视觉 / 交互 / 可及的设计与评审读 hci-design。默认只做前端页面，标注明确要求实现到正式代码时按标注接。
whenToUse: 用户说「新建 / 改动 sketch 页面」「空态 / 错误态 / 弹层要不要另建页面」「子页怎么挂到入口下 / 目录怎么分级」「页面尺寸比例怎么声明 / 页面像素尺寸怎么设 / size.json 是谁写的 / 画布为什么摆成这样」「设计说明 / 文字稿写在哪、为什么 HTML 里不放说明」「按面板里的标注改页面」「页面为什么被画布拒绝 / data-vs-id / 旁注字段怎么填 / 页面里的跳转为什么点不动」时；要定设计方案或做评审时改用 hci-design。
---

# 界面页面：UI/UX 工具契约（ui-html/v1）

项目里的 `.vibe-studio/sketch/<kebab>.html` 是**给 AI 的前端设计真源**：直接写真实 HTML + CSS，用户在
dsh-vibe-studio 的「UI/UX」画布（宿主右栏 tab）里看真实渲染、选中元素写提示词、拖入占位；插件只读 HTML / index / notes，
**只写同名 `.annotations.json`**（用户点保存时）与 `<kebab>.size.json`（用户点应用 / 恢复默认时）。**页面稿就是前端规格**：不要用 ASCII / 文字线框画布局。

> **职责边界**：本技能只管工具契约（格式 / `data-vs-id` / 旁注 / 问题码 / 上限 / 组件占位）；设计 / 视觉 /
> 交互 / 可及 / 评审看 `hci-design`。两者同时适用时先按它定方案，再按本技能落页面。

```
需求 --> 写 sketch/<kebab>.html --> 用户在画布里标注 --> 改 HTML、把标注标 done --> 前端实现
```

## 1. 先找、再读、再动手

1. 先列 `ls .vibe-studio/sketch/`；有 `index.json` 就读 `parents`（入口 → 子页层级）与 `statuses`（每页状态徽标 / 筛选）。
2. 有 `.html` 就先读它、同名 `.annotations.json` / `.notes.json` / `.size.json`（size 只读，别改）；确认改哪一页、哪些 `data-vs-id`、设计说明是否还成立。
3. 新建：文件名 = kebab-case id；**一屏一个文件**（一个用户可到达的屏幕）。同一屏的空 / 加载 / 错误状态用
   `data-vs-variant` 条件区域，弹层用同一文件里的 `<dialog data-vs-overlay>` + 触发元素 `data-vs-opens`，
   不要为每个状态 / 弹层另建文件。**不同屏幕**（另一个用户目的）才另存 `<entry>--<sub>.html` 并登记 `parents`；
   同时在 `statuses` 给这一页一个状态（默认 `draft`；旧 `<name>--empty.html` 仍可读，合并见 `references/format.md` §6.1）。

## 2. 硬规则（破一条，画布就会报问题或标注失效）

- **单文件**：内联 `<style>`；不引外部 CSS / JS / 字体；图片用 `data:` URI。
- **脚本只做本地交互**（R-98）：`<script>` 只在画布的**演示运行时**执行；标注运行时会剥离它，页面照常可标注。
  禁止联网（`fetch` / `XMLHttpRequest` / 外链）、写盘、`localStorage` / `cookie`（演示帧是不透明源）、`eval` / `new Function`；
  写操作在演示里只是占位，可加 `data-vs-demo="placeholder"` 表明「不接真数据」。
- **可标注元素必须写 `data-vs-id`**（kebab-case、**整份文件唯一**，含变体与覆盖层）；可选 `data-vs-hint` / `data-vs-nav`。
- **`data-vs-nav` 会真的跳**：页态头「▶ 交互」里点它就换页，目标必须是本项目真实存在的页面 id；标注模式仍只选中。
- **变体 = 条件区域**（R-100）：`data-vs-variant="state=empty"`（空格分隔多轴，轴 / 值 kebab-case，`default` 保留，
  最多 3 轴 × 12 值）；默认内容可标 `state=default`，没标变体的基础结构始终显示；`data-vs-variant-label="空态"` 给场景栏命名。
  推荐状态值 `default` / `loading` / `empty` / `partial` / `error`；别为每个组合新建页面。
- **覆盖层 = 原生 `<dialog>`**（R-100）：`<dialog data-vs-overlay="new-project" data-vs-overlay-title="新建项目">` 写在
  `<body>` 下，触发元素写 `data-vs-opens`；遮罩写 `dialog::backdrop`；可选 `data-vs-overlay-dismiss="scrim esc"`
  （默认；`explicit` = 只能点关闭按钮）。**v1 一次只开一层**：覆盖层里不要再写 `data-vs-opens`。
- **页面比例（可选）**：`<html data-vs-ratio="16:9">`（只认 `<html>`，`宽:高` 或 `auto`）；竖页 `r<0.6` 与宽页摆放不同，
  不写 / `auto` 按实测外框；写坏只给 `BAD_RATIO`、按未声明处理。
- **真 CSS 布局**：flex / grid；不写「为了让画布好看」的绝对定位 hack。
- **目录清单** `index.json`（`ui-html-index/v1`）：`parents` 扁平映射「子页 → 父页」；父页必须存在、不写环；插件只读。
- **页面状态**：`statuses` 可选，值 ∈ `aligned` / `upgrade` / `new` / `draft` / `obsolete`；没有键 = 未标注（不写 `unset`）；
  新建默认 `draft`，落地改 `aligned`，放弃 / 被取代改 `obsolete`；只描述单页，不汇总、不推断。
- 不写密钥 / token / 真实用户数据；`data-vs-id` 是标注锚点，**改页面保持稳定**，别整页重写。

- **设计说明写 `notes.json`**：页面 HTML 只放界面；病象 / 做法 / 口径写同目录 `<kebab>.notes.json`（`ui-html-notes/v1`），
  画布只读渲染、不注入 HTML；字段 / 上限见 `references/format.md` §1.2；插件只读，删页面随页面删。
- **页面尺寸写 `size.json`**：`<kebab>.size.json`（`ui-html-size/v1`）由插件在用户点「应用 / 恢复默认」时写，AI / 用户**不要手改**；
  只存视口像素，不写页面；声明比例页只存高、宽按比例推导。删除 / 改名随页面一起搬，`index.json` 仍只读。

## 3. 设计输入（不在这里重复规范）

- 新建 / 改版前先按 `hci-design` 的「五问」定场景，再用它的 `references/visual-baseline.md` 选令牌 / 字阶 / 控件五态。
- 页面结构、上限与问题码以 `references/format.md` 与插件实现为准；两处冲突时以实现为准。

## 4. 与用户协作：按旁注改页面

1. 读 `<id>.annotations.json`，只看 `status: "open"`：`prompt` 的 `target` 指向 `data-vs-id`；`insert` 在 `parent` 第
   `index` 个元素**之前**插入 `component` 对应的真实结构（越界按追加；`parent: "body"` = body）；`done` 不要重复做。
   `prompt` 里的 `/<技能 id>` 与 `@<页面 id>` 是用户从画布插入的引用：前者「按这个技能的口径做」，后者「参考同级那一页」。
2. `target` / `parent` 找不到 = **悬空** → 先问用户挂到哪 / 是否删掉，不要猜位置硬塞；`done` 条目不算悬空。
3. 改 HTML：新增元素补 `data-vs-id`；保持既有 id；不动用户没提到的区域；结构大改前先列要点确认。
   **标注优先**：写着「实现到正式代码 / 真正接上功能」时，就按标注改项目实现（页面作为设计真源可同步更新）。
4. 做过的条目标 `done`（保留条目，别删）。**写完必须告诉用户怎么接上**：右栏「UI/UX」→「检查更新」→ 看差异 →
   「重新载入」。你改文件是普通文件写（不经插件）；用户正在标注时先别写盘，避免撞 `SKETCH_STALE`。

## 5. 组件库（插入占位时用到）

`card` 卡片 · `list` 列表 · `table` 表格 · `form` 表单 · `nav` 导航 · `toolbar` 工具条 · `empty` 空态 · `modal` 弹层。
组件只是占位语义：按项目自己的样式落真实页面；字段与默认提示词见 `references/format.md` §4。

## 6. 写完自检（只查工具契约）

1. 结构：doctype / `<title>` / 内联 `<style>` 齐；无外链 / `<base>` / `<iframe>`；`data-vs-id` 全文件唯一；
   写了 `<script>` 就确认只做本地交互（不联网 / 不落数据 / 不用 storage）。
2. 上限：页数 / 单页体积 / 旁注条数 / 提示词长度都在 `references/format.md` §1 内。
3. 旁注：`open` 要么已完成、要么原样保留；悬空条目单独告诉用户；**不写 `annotations.json`**。
4. 交付：说清页面 id / title、改了哪些 `data-vs-id`、用户下一步点哪里刷新。
5. 目录：新增 / 改名 / 删子页后，`parents` 仍指向存在的入口；入口页不登记。
6. 状态：新建页有状态；落地 / 放弃后同步改；状态 key 必须对应真实页面。
7. 比例：需要的页面写了合法 `data-vs-ratio`（或 `auto`）；同一组页面形状一致。
8. 场景：空 / 错 / 加载态用 `data-vs-variant`；弹层用 `<dialog data-vs-overlay>` + `data-vs-opens`，不另建文件；
   `data-vs-id` 含变体与覆盖层唯一；覆盖层只一层。
9. 设计与评审：按 `hci-design` 的 `references/review.md` 走一遍（本技能不重复设计清单）。
