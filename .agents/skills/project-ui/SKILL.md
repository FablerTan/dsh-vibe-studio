---
name: project-ui
version: dsh-vibe-studio+1.9.0
description: 维护项目内 .vibe-studio/sketch/<kebab>.html（ui-html/v1 单文件 HTML 页面）、<kebab>.annotations.json（用户提示词 / 占位标注）、<kebab>.notes.json（只读设计说明）、<kebab>.size.json（只读页面尺寸）与 index.json（目录 + 页面状态）：只负责 UI/UX 工具的契约——文件格式、data-vs-id、比例声明 data-vs-ratio、旁注协作、设计说明外置、入口 / 子页分级、五状态、画布问题码、文件上限与组件占位语义；布局 / 视觉 / 交互 / 可及的设计与评审读 hci-design。默认只做前端页面，标注明确要求实现到正式代码时按标注接。
whenToUse: 用户说「新建 / 改动 sketch 页面」「子页怎么挂到入口下 / 目录怎么分级」「页面尺寸比例怎么声明 / 页面像素尺寸怎么设 / size.json 是谁写的 / 画布为什么摆成这样」「设计说明 / 文字稿写在哪、为什么 HTML 里不放说明」「按面板里的标注改页面」「页面为什么被画布拒绝 / data-vs-id / 旁注字段怎么填 / 页面里的跳转为什么点不动」时；要定设计方案或做评审时改用 hci-design。
---

# 界面页面：UI/UX 工具契约（ui-html/v1）

项目里的 `.vibe-studio/sketch/<kebab>.html` 是**给 AI 的前端设计真源**：你直接写真实 HTML + CSS，
用户在 dsh-vibe-studio 的「UI/UX」画布（宿主右栏 tab，与会话同屏）里看真实渲染、选中元素写提示词、
从组件库拖入「这里要加什么」的占位；插件只读 HTML / index / notes，**只写同名 `.annotations.json`**（用户点保存时）与 `<kebab>.size.json`（用户点应用 / 恢复默认时）。**页面稿就是前端规格**：不要用 ASCII / 文字线框画布局，讨论与交付都直接落页面。

> **职责边界**：本技能只管 UI/UX 工具能接受什么——文件格式、`data-vs-id`、旁注、画布问题码、上限、组件占位。
> **设计 / 视觉 / 交互 / 可及 / 评审**看 `hci-design`；两者同时适用时，先按它定方案，再按本技能落页面。
> 本技能不写第二份设计规范。

```
需求 --> 写 sketch/<kebab>.html（本技能） --> 用户在画布里标注 --> 改 HTML、把标注标 done --> 前端实现
```

## 1. 先找、再读、再动手

1. 先列 `ls .vibe-studio/sketch/`（目录不存在 = 还没有页面，不是错误）；有 `index.json` 就读它的 `parents` 与
   `statuses`：前者决定主页的「入口 → 子页」层级（入口页不登记，子页登记父 id），后者决定每页的状态徽标 / 筛选。
2. 有 `.html` 就先读它、同名 `.annotations.json` / `.notes.json` / `.size.json`（size 只读，别改）；确认要改哪一页、哪些 `data-vs-id`、
   这一页的设计说明是否还成立（说明是只读旁路，不进入页面 DOM）。
3. 新建页面：文件名 = kebab-case id；**一页一个文件**，空态 / 加载态 / 错误态各写一份（`<name>--empty.html` 等），
   不要把状态机塞进同一页。入口页命名 `<entry>.html`；该入口下的子页 / 状态页命名 `<entry>--<sub>.html`（如
   `workbench--todos.html`），并登记到 `index.json` 的 `parents`；同时在 `statuses` 里给这一页一个状态
   （默认 `draft`，用户已明确「待实现 / 待新增」时按用户说的写）。

## 2. 硬规则（破一条，画布就会报问题或标注失效）

- **单文件**：内联 `<style>`；不引外部 CSS / JS / 字体；图片用 `data:` URI。
- **脚本只做本地交互**（v1.6.0 / R-98）：`<script>` 允许，但只在画布的**演示运行时**执行，用来做 tab 切换 / 菜单 / 弹层 / 表单校验
  这类本地状态；**标注运行时**（元素树 / 旁注）会把它剥离，页面照常可标注。
  **禁止**取网络（`fetch` / `XMLHttpRequest` / 外链脚本与字体）、禁止写盘、不要依赖 `localStorage` / `cookie`（演示帧是不透明源，用不了）、
  不要 `eval` / `new Function`（CSP 不给 `unsafe-eval`）。写操作（新建 / 派单 / 保存 / 删除）在演示里只是能点的占位，
  可以给它加 `data-vs-demo="placeholder"` 表明「这里不接真数据」。
- **可标注元素必须写 `data-vs-id`**（kebab-case、全页唯一）；可选 `data-vs-hint="一句人话"` / `data-vs-nav="<页面 id>"`。
- **`data-vs-nav` 会真的跳**（v0.86.0 起）：页态头「▶ 交互」进入交互预览，点它就打开目标页；目标必须是**本项目里真实存在的页面 id**
  （写错 / 删页会在交互态标红不跳）。标注模式仍只选中——写跳转不影响标注。
- **页面比例（可选）**：`<html data-vs-ratio="16:9">` 声明这个页面按什么形状看（只认 `<html>`，`宽:高` 或 `auto`）。
  竖页（`宽/高 < 0.6`，如 `9:16`）与宽页（如 `16:9`）会让画布选不同摆放；不写 / `auto` 时按实测内容外框（老口径）。
  写坏只给 `BAD_RATIO` 提示、按未声明处理，不会拒绝页面。
- **真 CSS 布局**：flex / grid；不给元素写「为了让画布好看」的绝对定位 hack。
- **不用 ASCII 画前端**：页面 / 弹层 / 状态 / 空态一律写成 `ui-html/v1` 页面；ASCII 只用于非界面的结构 / 流程说明。
- **目录清单** `.vibe-studio/sketch/index.json`（`ui-html-index/v1`）：`parents` 扁平映射「子页 id → 父页 id」；
  父 id 必须是项目里已有的页面，不写自环 / 环；插件只读，删页后顺手清悬空条目。
- **页面状态**：同一份 `index.json` 的可选 `statuses` 扁平映射「页面 id → 状态」，五状态 =
  `aligned`（已对齐）/ `upgrade`（待实现）/ `new`（待新增）/ `draft`（草稿）/ `obsolete`（已失效）；
  没有键 = 未标注（**不写 `unset`**）。新建默认 `draft`；改稿 / 代码落地后改 `aligned`；放弃或被取代改 `obsolete`；
  拿不准留空，不猜。状态只描述单页，不向上汇总、不自动推断。
- 不写密钥 / token / 真实用户数据（页面随项目进 git）。
- `data-vs-id` 是用户标注的锚点：**改页面时保持稳定**，重构别整页重写 id。

- **设计说明写 `notes.json`**：页面 HTML 只放界面；病象 / 做法 / 口径写同目录 `<kebab>.notes.json`（`ui-html-notes/v1`），
  画布只读渲染成「说明」面板、不注入 HTML，字段 / 上限见 `references/format.md` §1.2；`baseHtmlDigest` 改页后同步
  （不一致只提示可能过期），插件只读、删页面随页面删，界面文案留在 HTML。
- **页面尺寸写 `size.json`**：`<kebab>.size.json`（`ui-html-size/v1`）由插件在用户点「应用 / 恢复默认」时写，AI / 用户**不要手改**；
  只存视口像素，不写页面；声明比例页只存高、宽按比例推导。删除 / 改名随页面一起搬，`index.json` 仍只读。

## 3. 设计输入（不在这里重复规范）

- 新建 / 改版前先按 `hci-design` 的「五问」定场景，再按它的 `references/visual-baseline.md` 选角色令牌、
  字阶 / 间距档位与控件五态；视觉自检看 `hci-design` 的 `references/visual-baseline.md` §5，整体评审看它的 `references/review.md`。
- 页面结构、上限与画布问题码以 `references/format.md` 与插件实现为准；两处冲突时以实现为准。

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

## 5. 组件库（插入占位时用到）

`card` 卡片 · `list` 列表 · `table` 表格 · `form` 表单 · `nav` 导航 · `toolbar` 工具条 · `empty` 空态 · `modal` 弹层。
组件只是占位语义：落到真实页面按项目自己的样式写；字段与默认提示词见 `references/format.md` §4。

## 6. 写完自检（只查工具契约）

1. 结构：`<!doctype html>` / `<title>` / 内联 `<style>` 齐；无外链 / `<base>` / `<iframe>`；`data-vs-id` 全页唯一；
   若写了 `<script>`，确认它只做本地交互（不联网 / 不落数据 / 不用 storage）。
2. 上限：页数 / 单页体积 / 旁注条数 / 提示词长度都在 `references/format.md` §1 内。
3. 旁注：`open` 要么已完成、要么原样保留；悬空条目单独告诉用户；**不写 `annotations.json`**。
4. 交付：说清页面 id / title、改了哪些 `data-vs-id`、用户下一步点哪里刷新。
5. 目录：新增 / 改名 / 删除子页后，确认 `index.json` 的 `parents` 仍指向存在的入口；入口页不登记。
6. 状态：新建页在 `statuses` 里有状态；代码落地 / 放弃后同步改（别让「待实现」永久堆积）；状态 key 必须对应真实页面。
7. 比例：需要的页面写了 `data-vs-ratio` 且是合法 `宽:高`（或 `auto`）；同一组页面形状一致（别一页 16:9、一页 9:16 却都叫「工作台」）。
8. 设计与评审：按 `hci-design` 的 `references/review.md` 走一遍（本技能不重复设计清单）。
