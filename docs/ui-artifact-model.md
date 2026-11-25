# UI 页面稿的对象模型：屏幕 / 变体 / 覆盖层 / 机制稿（调研稿）

> 状态：**调研稿**（2026-11-25，计划模式产出）。**选路记录（2026-11-25）**：用户选 **C（单文件多场景）**，
> 怎么把逻辑理清楚」；只做现状核对、外部调研与方案对比，**不登记需求、不写实现**。
> **落地记录（2026-11-25）**：用户选 C，已按 [提案 0099](changes/0099-ui-single-file-scenes.md) 实施（v0.93.0 / `D89`），
> 本项目 3 张稿已合并为「一屏一文件」并删除旧的分状态 / 分弹层 / canvas-* 机制稿；
> 下文的目录示例是**调研当时的快照**，不再代表当前 `sketch/`。
>
> 事实来源：本仓 `docs/sketches.md`、`docs/changes/0091` ~ `0098`、`sketch/index.json`、
> `src/client/capabilities/sketches/**` 与 `src/host/capabilities/sketches/model/sketch.js`（只读）；
> 外部只引用官方文档（Figma / Penpot / Storybook / Framer / 设计系统）。

## 0. 一句话结论

**现在的乱，不是页面太多，而是一条 `--` 后缀与一张 `parents` 树同时承担了五种含义。**
前端设计软件把「屏幕（去哪）」「变体（同一屏的另一种呈现）」「覆盖层（临时盖在屏上）」「流程（怎么走）」
「查看方式（怎么看）」拆成彼此独立的维度；我们目前只有「父子关系」与「落地状态」两个字段，
其余全部靠文件名暗示。建议先把对象模型拆成**屏幕 / 变体 / 覆盖层 / 机制稿 + 落地状态 + 查看方式**，
再决定用清单元数据（推荐、低风险）还是单文件多场景（彻底、代价高）落地。

## 1. 用户问题与本文范围

用户原话（2026-11-25）：

> 「当前项目的 UI/UX 示意图逻辑有点乱，各种弹窗、聚焦视图、不同状态的视图等混在一起，
> 有什么方法可以把他们的逻辑理清楚一点吗？你帮我调研搜索一下那些前端设计软件是怎么做的。」

本文只回答两件事：

1. 现状为什么会让「弹窗 / 状态 / 聚焦 / 沉浸 / 演示」看起来是同一类东西；
2. 成熟工具用什么对象模型避免这种混淆，以及哪条路径适合本插件。

**不在本文范围**：具体 UI 布局稿、`index.json` 最终 schema、代码改动与需求编号。选定路径后再写提案，
并按项目纪律先登记 `R-<n>`；本轮不写源码、不改运行行为。

## 2. 现状：一条树、一个后缀，装了五种东西

当前存储契约只有两处元数据：`index.json` 的 `parents`（入口 → 子页）与 `statuses`（落地状态）。
页面 id = 文件名，页面类型靠 `<entry>--<sub>.html` 的后缀约定表达。

### 2.1 `parents` 一条边承担了四种关系

| 看起来的父子关系 | 例子 | 实际语义 |
|---|---|---|
| 入口 → 子页 | `vibe-studio-workbench` → `vibe-studio-workbench--project` | 导航层级（0091 的本意） |
| 屏幕 → 状态 | `vibe-studio-uiux-home` → `vibe-studio-uiux-home--empty` | 同一屏的空态 |
| 屏幕 → 弹层 | `vibe-studio-workbench` → `vibe-studio-workbench--new` | 临时覆盖层 |
| 屏幕 → 机制稿 | `rightbar-ui` → `canvas-focus` | 画布机制说明，不是产品界面 |

0091 自己就写明：`--` 在旧文档里是「状态页 / 弹层」的命名约定，不是机器可读的层级契约；
但它仍然只能用 `parents` 表达层级。于是主页树能看出「谁挂在谁下面」，看不出一页到底是**目的页、状态、
弹层还是机制说明**。页态面包屑也只能说「父级 / 当前页」，说不出关系类型。

### 2.2 「状态」一词至少有三层意思

| 出现位置 | 实际含义 | 例子 |
|---|---|---|
| `index.json` 的 `statuses` | 与真实前端的关系（落地状态） | `aligned` / `upgrade` / `new` / `draft` / `obsolete` |
| 页面文件名 / 内容 | 同一屏的界面状态 | `--empty`、`--conflict`、`--status-filter` |
| 画布控件 / 查看器 | 当前怎么看 | 交互、聚焦、沉浸、演示、排版 |

三者都叫「状态」，于是文档每次都要解释「这里的 status 指哪个状态」；
用户看到「页面状态」时也无法判断是「这页做完没有」还是「这页展示空态」。

### 2.3 弹层被画成整页，宿主关系丢失

`vibe-studio-workbench--new.html` 的文件头注释写着「背景页是 `vibe-studio-workbench.html`（压暗）」；
页面自己画遮罩与假背景。这样带来三个问题：

- **宿主界面被复制**：每个弹层都要重画宿主顶栏 / 背景，改一次宿主就要改所有弹层；
- **关系只剩「父页」**：不知道由哪个按钮触发、能否点遮罩关闭、是不是阻塞式；
- **同一弹层可能有两份稿**：`--new` 注释说「创建 / 纳管是同一个弹层里的两个 tab」，但目录里另有 `--adopt`，
  两份稿各画各的，谁是当前真源看不出来。

成熟工具里，弹层不是一张新屏幕，而是「从某个热点打开、盖在当前屏上、带关闭语义」的**覆盖层**；
这正是我们缺的那一层。

### 2.4 查看器模式被做成「页面」

画布的聚焦、四态摆放、手动排版、沉浸、交互、演示都是**查看方式**，只在内存里存在，不写文件；
但目录里同时存在 `canvas-focus`、`canvas-ratio-layout`、`canvas-adaptive-layout`、
`canvas-immersive-workspace` 这些机制说明稿，`parents` 把她们挂在 `rightbar-ui` 下，
和产品页面混在同一棵树里。

每加一种查看方式，就多一张机制稿、多一个 chip、多一层 `Esc`；用户的感受自然是
「弹窗、聚焦视图、状态视图混在一起」——其中一半根本不是同一类东西。

### 2.5 后缀承担语义，但没有任何校验

同样是 `--status`：

- `vibe-studio-uiux-home--status` 是「主页的页面状态功能」；
- `rightbar-ui--status` 是「画布页态的状态徽标」；
- `--status-filter` / `--status-obsolete` 是状态筛选后的视图；
- 而真正的界面状态 `--empty`、`--conflict` 又用另一个词。

后缀没有 schema、没有渲染差异、没有列表徽标；写错就是一张普通页面。新 AI 只能靠 `project-ui` 技能里的
口诀记命名，用户只能靠标题猜。

### 2.6 后果

- **心智负担**：同一棵树里混着目的页、状态、弹层、机制说明，无法一眼判断「这一页是什么」。
- **协作成本**：改宿主 / 改弹层要同步多份稿；改文件名会撞旁注 `page` 与 `htmlDigest`。
- **扩展上限**：一屏多状态、多弹层就线性增加文件；项目页数有上限，状态一多就先撞墙。
- **查看器膨胀**：查看方式与工件混在一起，每加一种模式都像在加一种内容。

## 3. 外部调研：成熟工具怎么分

以下只引用官方文档，重点看**对象模型**，不看视觉风格。

### 3.1 Figma

- **页面（Pages）只是文件组织**，不是用户界面；一个文件可以按阶段 / 流程 / 组件库分页。
- **顶层 Frame 才是屏幕**；**Flow** 是「一组相连的 Frame」，有 flow starting point，一个 Frame 只能有一个起点。
- **覆盖层是交互动作**：`Open overlay` / `Close overlay` / `Swap overlay`，不是新页面；
  覆盖层的位置、背景、关闭方式等设置属于**覆盖层本身**，可复用。`Swap overlay` 不写入历史，
  要让 Back 能逐层退回应改用 `Navigate to`；这条差别说明覆盖层也有「返回栈」语义。
- **状态是变体（Variants）**：组件集用属性轴（size / state / color）与取值描述，
  `State=Default/Hover/Pressed` 是同一个组件的不同变体，不是三张屏幕。
- **Present 模式是查看方式**：演示、缩放、聚焦都不产生新工件。

> 关键分离：页面（文件组织）≠ Frame（屏幕）≠ Flow（路径）≠ Overlay（临时层）≠ Variant（属性组合）≠ Present（查看）。

### 3.2 Penpot

- **Board = 屏幕**；prototype 交互动作有 `Navigate to` / `Open overlay` / `Toggle overlay` / `Close overlay` /
  `Previous screen` / `Open URL`。
- 覆盖层选项直接对应行为：位置预设或手动、**点外部关闭**、**加背景遮罩**、**相对触发元素**；
  说明覆盖层被当作「有宿主、有触发、有消失条件」的实例，而不是一张孤立画板。
- **Flow** 有起点（可多个），可在同一页放多条流程，每条 flow 有独立链接，在 View mode 里切换 / 播放。
- **变体**由属性与取值组成，每个变体 = 所有属性取值的一个唯一组合；切换变体保留覆盖值。

### 3.3 Sketch

- **链接目标只有两种**：`Screen`（替换当前屏）与 `Overlay`（叠在上层、可堆叠）；
  Overlay Options = Align to View / Layer、九宫格 Origin、Offset、Backdrop、点外行为（None / Closes / Allow All），
  单条 Link 可以覆盖这些设置。
- **Sections 是 mini pages / super frames**，用来装一条流程的多个屏幕；variant set 本身也是一个 section，
  所以「状态组」与「流程组」共用同一种容器，但语义仍由里面的对象决定。
- **多个 Start Point** = 一个文档里有多条 prototype；Preview / Web / iOS 是查看器，
  Fit / Fill / Actual Size 是查看器内的缩放。

### 3.4 Storybook

- **一个 story = 给定 args 时组件渲染出的一个状态**；story 文件与组件同目录，按组件组织层级。
- `args` 可在 component / story / global 三级定义并复用；`play` 把「已填写 / 校验失败」这类**过程状态**
  固化成可复现场景。
- 新增一个状态 = 新增一个具名导出 / args，**不新增页面**；文档由 stories 汇总生成。

### 3.5 Framer 与设计系统

- Framer 把 Pages（目的 / 路由）、Breakpoints（同一页的宽度档）、Component Variants（组件状态）、
  Overlays（覆盖层实例）分开；断点与状态都是属性 / 展示方式，不复制页面。
- Carbon / Polaris 把 empty、loading 定义为 pattern；Material 3 把 hover / focus / pressed / disabled 定义为
  interaction states。共同分类是：**屏幕 = 稳定的用户目的；状态 = 同一屏的数据 / 交互阶段（ideal、loading、
  empty、partial、error）；覆盖层 = 临时、可关闭、不替换底层屏幕；查看器 = 看的方式**。

### 3.6 五条共同结论

1. **按「用户目的」数屏幕**；状态不进入屏幕清单，否则 5 态 × 3 断点 × 2 主题很快就变成几十个「页面」。
2. **状态 / 变体 = 属性轴 + 取值**；新增状态不是新增目的地，命名用 `<screen>.<state>` 或属性面板表达。
3. **覆盖层 = 宿主 + 触发 + 关闭语义**；它盖在屏幕上，不替换屏幕，也不该复制宿主界面。
4. **流程 / 导航是边，不是层级**；父子树回答「属于谁」，flow 回答「怎么走」，两者不能互相推导。
5. **查看方式（演示 / 聚焦 / 缩放 / 检查）是视图选项**，不落成文件名，也不进目录。

## 4. 建议模型：五个正交维度

### 4.1 维度表

| 维度 | 回答的问题 | 是否落文件 | 现有什么 | 建议怎么叫 |
|---|---|---|---|---|
| 集合 | 这是产品界面还是画布机制？ | 落在清单 | 无 | `product` / `canvas` |
| 屏幕 | 用户能到达的目的地是哪一个？ | 一屏一份 HTML | `parents` 的根 / 子页 | **屏幕** |
| 变体 | 同一屏的另一种呈现是什么？ | 可另存 HTML | 无（靠 `--empty` 等） | **变体**（轴 + 值） |
| 覆盖层 | 临时盖在哪个屏上、由谁触发、怎么关？ | 可另存 HTML | 无（靠 `--new` 等） | **覆盖层** |
| 落地状态 | 和真实前端是什么关系？ | `statuses` | 已有五状态 | **落地状态**（避免再叫「页面状态」） |
| 查看方式 | 现在以什么方式看它？ | **不落文件** | 聚焦 / 沉浸 / 交互 / 演示 / 排版 | **查看方式** |

其中「变体」的轴建议只保留少量固定值：

- `state`：`loading` / `empty` / `partial` / `error`（`default` 不登记，屏幕本身就是默认态）；
- `layout`：`narrow` / `wide` 这类形状档；
- `view`：`status-filter` 这类功能视图；
- 主题等其它轴先不做，避免把笛卡尔积摊成几十份稿。

### 4.2 关系图（非界面结构，允许 ASCII）

```text
集合 collection
├─ product
│  ├─ screen（稳定 id，一份 HTML）
│  │  ├─ variant（axis=state / layout / view，可另存 HTML）
│  │  ├─ variant
│  │  └─ overlay（of=screen，trigger=data-vs-id，dismiss=…，可另存 HTML）
│  └─ screen …
└─ canvas
   └─ spec（画布机制说明，不是产品屏）

落地状态 lifecycle：aligned / upgrade / new / draft / obsolete —— 与上面每个工件正交
查看方式 viewer：标注 / 演示 × 编辑面 / 沉浸 + 聚焦 / 交互 / 排版 / 说明 —— 只在内存，不落文件
```

### 4.3 关系怎么记

- **`parents` 只表达屏幕之间的导航层级**（入口 → 子页）；建树只取 `kind = screen` 的页面，
  变体 / 覆盖层 / 机制稿的旧 `parents` 条目忽略（迁移时顺手清），它们改用 `of` 或 `collection`。
- **变体 / 覆盖层用 `of` 指向宿主屏幕**；一个工件最多一个宿主，避免「既像子页又像弹层」。
- **覆盖层可选记录触发元素**（`trigger` = 宿主页里的 `data-vs-id`）与关闭方式；首版可以只记录 `of`。
- **机制稿用 `collection: canvas`**，不挂进产品屏幕树。
- **落地状态保持不变**（五状态、没有键 = 未标注），只改称呼，不改含义。
- **查看方式不写任何文件**；沿用现有 `Esc` 分层（`uiEscapeLayerOf`），不新增第四种视图。

### 4.4 清单形态（概念稿，不是最终 schema）

```jsonc
{
  "format": "ui-html-index/v1",
  "parents": {
    "vibe-studio-workbench--project": "vibe-studio-workbench"
  },
  "statuses": {
    "vibe-studio-workbench": "aligned",
    "vibe-studio-workbench--new": "upgrade"
  },
  "artifacts": {
    "vibe-studio-workbench--new": {
      "kind": "overlay",
      "of": "vibe-studio-workbench",
      "trigger": "btn-new-project"
    },
    "vibe-studio-uiux-home--empty": {
      "kind": "variant",
      "of": "vibe-studio-uiux-home",
      "axis": "state",
      "value": "empty"
    },
    "rightbar-ui--wide": {
      "kind": "variant",
      "of": "rightbar-ui",
      "axis": "layout",
      "value": "wide"
    },
    "canvas-focus": {
      "kind": "spec",
      "collection": "canvas"
    }
  }
}
```

> 规则建议：**没登记 `artifacts` 的页面 = 屏幕**（零迁移可读）；坏条目只丢该条并给 `indexError`；
> 页面 id、旁注 `page`、两个 digest、`data-vs-nav` 全部不变。最终字段名与校验在提案里定。

### 4.5 主页与页态怎么体现

- **主页默认树只列屏幕**；屏幕卡上显示「变体 N / 覆盖层 N / 落地状态」三个角标，
  展开后才看到变体（按轴分组）与覆盖层（标「基于某屏 · 触发某按钮」）。
- **机制稿单独一组**（「画布机制」），不混在产品树里；它们仍可打开、可标注，只是不冒充屏幕。
- **页态标题**显示「屏幕 · 变体」或「屏幕 / 覆盖层」；覆盖层页给一个「回到宿主屏幕」的链接。
- **状态筛选**仍按落地状态工作；另加「按类型筛选」（屏幕 / 变体 / 覆盖层 / 机制稿），两者正交。
- **新建页面指令**与 `project-ui` 技能改成先问「这是屏幕、变体、覆盖层还是机制稿」，再按对应规则登记。

这些只是信息模型层面的建议；具体页面稿等选定路径后按 `ui-html/v1` 另画，不用文字线框代替。

## 5. 三条落地路径

### 路径 A：清单关系扩展（推荐）

在 `index.json` 增加可选 `artifacts` 映射（概念见 §4.4），host 只做 envelope 与逐条校验，
client 新增纯函数投影并在主页 / 页态渲染。页面文件、id、旁注、digest、删除协议都不动。

- **改动面**：host 读面（多解析一个对象）、client model / viewmodel / home / canvas、技能、文档、探针。
- **代价**：需要给现有页面补一份 `artifacts`（数据迁移，不动 HTML）；AI 以后要维护它。
- **风险**：元数据会漂移（页面改了没改关系）；未登记 = 屏幕，漂移时至少不会隐藏页面。
- **适合**：先把「逻辑」理清，不动渲染模型；与 0091 / 0092 的「清单只读 + 可选字段」先例一致。

### 路径 B：命名 / 目录约定

用保留后缀（如 `--state-<value>`、`--overlay-<value>`）或子目录推导类型，零 schema。

- **改动面**：client 解析 id + 技能命名规则；host 可能需要递归扫描。
- **代价**：现有页面要改名；id = 文件名，改名会让旁注 `page` 与 `htmlDigest` 失配，需要迁移 / 重挂。
- **风险**：后缀仍不可校验；`--status` 这类多义词无法根除；0091 已经否决过「从文件名推层级」。
- **结论**：只适合临时兜底，不推荐作为主路径。

### 路径 C：单文件多场景（屏幕 + 变体 + `<dialog>`）

一个屏幕一份 HTML；变体用 `<section data-vs-variant="state=empty">` 表达，由画布状态栏切换；
覆盖层用原生 `<dialog data-vs-overlay>` 表达，由宿主页里的触发元素打开。

- **改动面**：页面格式契约（`ui-html/v1`）、查看器状态栏、标注跨隐藏节点的处理、全部页面迁移。
- **代价**：最彻底——文件数量不再随状态 / 弹层线性增长，最接近 Figma / Storybook 的模型。
- **风险**：与现有「一页一个文件、状态页各写一份」的技能规则冲突；旁注目标可能落在隐藏节点；
  单页体积上限与脚本运行时都要重新评估；迁移量最大。
- **结论**：作为二期收敛路径；等 A 跑顺、页数接近上限或查看器需要「状态栏」时再评估。

### 5.1 推荐

**先 A，后视情况 C；不建议 B。** A 用最小改动把五种含义拆开，且不碰最脆的「页面 id + 旁注 + digest」；
C 是结构性解法，但不该和「先理清逻辑」这一轮混在一起。

## 6. 约束自检（对照 mainline）

| 约束 / 决策 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 是（弱） | 类型集合 / 校验 / 建树 / 分组只在 host 与 client 的纯函数各一处；文档与技能只做投影。 |
| INV-2 双半身单向契约 | 是 | 只扩既有 `GET /sketches` 读面；client 不碰文件系统。 |
| INV-3 永不 crash boot | 是 | 缺 `artifacts` = 全部按屏幕；坏条目只丢该条 + `indexError`，页面不消失。 |
| INV-5 副作用只在用户点击后 | 否（不新增写面） | `index.json` 仍由项目内 AI / 用户写，插件只读。 |
| INV-8 文档与代码同变更 | 是 | 落地时同步 `docs/sketches.md`、`project-ui` 技能、探针与版本记录。 |
| INV-9 先提案后代码 | 是 | 本文只是调研；选定路径后先登记 `R-<n>` 并写提案。 |
| D46 / D58 页面 id 稳定 | 是 | 不改文件名、不改旁注 `page`、不迁移 digest。 |
| 0091 否决 `<meta>` 自述 | 是 | 关系继续放 `index.json`，避免改 HTML 撞 digest。 |
| 0092 落地状态正交 | 是 | `statuses` 语义与文件都不变，只建议改称呼。 |
| 0097 查看方式 | 是 | 不新增第四种视图；机制稿移出产品树，查看方式仍只在内存。 |
| 页数上限 | 是 | A 不减少文件数，只让关系可读；C 才根治爆炸，故列为二期。 |

## 7. 待决问题（选项 + 建议默认值）

| 问题 | 选项 | 建议默认值 |
|---|---|---|
| 1. 术语怎么定？ | A. 变体（轴 + 值）/ B. 继续叫状态 / C. 每个后缀一个词 | **A**：`变体` 泛指同屏不同呈现，轴里再分 `state / layout / view`；落地状态改叫「落地状态」。 |
| 2. 机制稿放哪？ | A. 产品树里 / B. 单独「画布机制」分组 / C. 移到别的项目 | **B**：仍可打开与标注，但不冒充产品屏。 |
| 3. 覆盖层要记触发元素吗？ | A. 只记宿主屏 / B. 宿主 + trigger / C. 宿主 + trigger + 关闭方式 | **B 起步**：`of` 必填，`trigger` 可选；关闭语义等查看器真能渲染覆盖层时再加。 |
| 4. 现在做 C 吗？ | A. 只做 A / B. A + C 一次做 / C. 只做 C | **A**：先拆逻辑；C 等页数逼近上限或查看器需要状态栏时单独立项。 |
| 5. `parents` 还留吗？ | A. 保留，只表达屏幕层级 / B. 退役，全部用 `of` | **A**：导航层级仍有价值（入口 → 子页），变体 / 覆盖层用 `of`，两种关系不混。 |

## 8. 下一步

1. 你在 A / B / C 里选一条（建议 A）；
2. 选定后登记 `R-<n>`，按 `docs/changes/template.md` 写提案，补最终 schema、校验、降级与探针清单；
3. 提案通过后再画新的主页 / 页态页面稿，并按 `ui-html/v1` 落盘；
4. 本轮是计划模式：**不产出实现**，也不改 `src/` / `lib/` / 运行行为。

## 9. 参考

- Figma：[Create and use variants](https://help.figma.com/hc/en-us/articles/360056440594-Create-and-use-variants) ·
  [Create overlays in your prototypes](https://help.figma.com/hc/en-us/articles/360039818254-Create-overlays-in-your-prototypes) ·
  [Prototype actions](https://help.figma.com/hc/en-us/articles/360040035874-Prototype-actions) ·
  [Create and manage prototype flows](https://help.figma.com/hc/en-us/articles/360039823894-Create-and-manage-prototype-flows) ·
  [Create and manage pages](https://help.figma.com/hc/en-us/articles/360038511293-Create-and-manage-pages)
- Penpot：[Prototyping](https://help.penpot.dev/user-guide/prototyping-testing/prototyping/) ·
  [Variants](https://help.penpot.dev/user-guide/design-systems/variants/)
- Sketch：[Overlays](https://www.sketch.com/docs/prototyping/overlays/) ·
  [Links（Screen vs Overlay）](https://www.sketch.com/docs/prototyping/adding-links/) ·
  [Start Points](https://www.sketch.com/docs/prototyping/using-starting-points/) ·
  [Sections](https://www.sketch.com/docs/designing/sections/)
- Storybook：[How to write stories](https://storybook.js.org/docs/writing-stories) ·
  [Args](https://storybook.js.org/docs/writing-stories/args) ·
  [Play function](https://storybook.js.org/docs/writing-stories/play-function)
- Framer：[Variants](https://www.framer.com/learn/variants/) · [Breakpoints](https://www.framer.com/learn/breakpoints/)
- 设计系统：[Carbon empty states](https://www.carbondesignsystem.com/building-blocks/core/patterns/empty-states) ·
  [Carbon loading](https://www.carbondesignsystem.com/building-blocks/core/patterns/loading) ·
  [Material 3 states](https://m3.material.io/foundations/interaction/states/overview)

