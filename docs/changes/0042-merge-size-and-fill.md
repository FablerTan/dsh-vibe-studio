---
status: done
created: 2026-11-11
approved: 2026-11-11  # 用户「按推荐实施吧」= 路径 A + 全部建议默认值
scope: src/client/capabilities/sketches/model, src/client/capabilities/sketches/view, src/host/capabilities/sketches/model, scripts, src/assets/skills/project-sketch, docs
requires: R-47
issue: 把 layout.size 与 layout.fill 合并成一个「尺寸 / 弹性」单值属性：一个元素只选一个，冲突从结构上消失；ui-sketch 升 v3，两份仓内草图一次性迁移
---

# 0042 尺寸与弹性合并为单一属性（`layout.sizing`，ui-sketch/v3）

> 关联需求：[R-47](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 契约文档：[sketches.md](../sketches.md) · 设计草图：[`.vibe-studio/sketch/sketch-1.json`](../../.vibe-studio/sketch/sketch-1.json)（右栏「尺寸 / 弹性（二选一）」）
> 前序：v0.33.2（R-43 弹性空白纵向占位）、v0.33.3（R-44 fill 文案）、v0.33.4（R-45 size 压过 fill 交叉轴）——三次补丁都围绕同一处语义

## 1. 背景与问题

**现象。** 同一个元素可以同时写 `layout.size`（固定宽度档位）与 `layout.fill`（占满父容器某个轴），两者语义重叠、
只能靠投影层「谁优先」决出结果；每出一类组合就补一次丁，已经补了三次。

**现状（证据）。**

- **两套枚举互不重叠**：元素档位 `xs|sm|md|lg|fit`（[sketch-elements.js:255](../../src/client/capabilities/sketches/model/sketch-elements.js#L255)）、
  填充 `none|main|cross|both`（[:259-260](../../src/client/capabilities/sketches/model/sketch-elements.js#L259)）。
- **投影按条件选边**：`sketchSelfSizeStyle` 先写宽度、再让 fill 覆写 `flex` / `align-self`；R-45 后加了一条
  「父容器是 vstack 且 fill 含 cross → 不写 width」（[projection.js:49-73](../../src/client/capabilities/sketches/model/projection.js#L49-L73)）。
- **冲突面仍然存在**：hstack 父容器下 `size` 与 `fill:main/both` 同时表达主轴；zstack 子元素 fill 静默无效；
  root 可合法写 fill（契约不校验，渲染无意义）；**契约从不禁止二者共存**，只靠投影选边 + 检查器灰化提示
  （[sketch-inspector.js:195-198](../../src/client/capabilities/sketches/view/sketch-inspector.js#L195-L198)）。
- **用户侧的代价**：三个下拉概念（尺寸档位 / 填充 / 容器对齐）要同时理解；R-44 的文案修补正是为了让人分清
  「主轴 / 交叉轴」，说明这套模型本身对使用者不直观。用户原话：「layout.size 和 layout.fill 可以改成一个元素只选一个应用，
  这样就不用处理两者的冲突了」。
- **数据侧现状**：仓内两份草图（`.vibe-studio/sketch/vibe-studio-workbench.json` 与 `sketch-1.json`）中，
  **只有 1 个元素同时含两个字段**（原 `sketch-1` 的 `hstack-02`：`size:lg` + `fill:both`，父容器是 vstack，正是 R-45 压掉宽度的组合）。
  其余要么只有 `size`、要么只有 `fill`、要么都没有——说明**合并后的迁移是机械的**。
- **格式机制**：`format` 是精确相等的硬闸门（client [sketch-contract.js:14](../../src/client/capabilities/sketches/model/sketch-contract.js#L14)、
  host [sketch.js:30-35](../../src/host/capabilities/sketches/model/sketch.js#L30-L35)），两侧常量由 client 探针断言同值
  （v0.32.1 曾因只升一侧导致「保存全 400」）；仓库**没有读时迁移 / 版本协商**，v1→v2 是硬切 + 演示草图一次性手工迁移（[0039](0039-sketch-element-model.md)）。

**目标用户。** 拖 GUI 的用户（一个下拉解决唯一的问题）与被管理项目里的 AI（读压缩树时不需要在两条互斥语义间做推断）。

**D38 落位。** `sketches` 能力内的数据契约收窄：功能级、不新增能力 / 路由 / 座位；改动集中在 client model + view，
host 只改「信封格式常量」一行（写面校验 `format`），不解释语义。

## 2. 目标与非目标

**目标。**

1. 元素布局收敛为**一个字段**：`layout.sizing`，取值 `auto | xs | sm | md | lg | grow | stretch | fill`。
   - `auto` = 宽度按内容（原 `size:fit` 的默认）
   - `xs|sm|md|lg` = 固定宽度档位（原 `size` 前四档）
   - `grow` = 沿父容器**主轴**占满（原 `fill:main`）
   - `stretch` = 沿**交叉轴**占满（原 `fill:cross`）
   - `fill` = 两轴都占满（原 `fill:both`）
2. 同一元素**只能有一个值**，`size` 与 `fill` 的冲突在数据形状层面不再可能出现；投影函数从「两个字段 + 优先级」
   退化为「一个值 → 一套样式」。
3. 检查器只保留**一个下拉**；选项文案继续按父容器方向解释（保留 R-44 的「占满纵向（主轴）/ 占满横向（交叉轴）」口径），
   `root` 禁用、`zstack` 子元素只允许 `auto` 并说明原因（契约给 warning）。
4. 格式升 `ui-sketch/v3`：两侧常量同变更；旧 `v2` 文档给一条能照做的迁移错误；**仓内两份草图一次性迁移**。
5. 压缩树布局段从 `size=… fill=…` 收敛为 `sizing=…`；文档、技能、帮助、预设、探针同步。

**非目标。**

- 不做通用布局引擎：不引入第二个轴（宽 / 高）独立字段，不做 `min/max`、`aspect`、坐标、像素。
- 不做自动迁移器 / 兼容层：不读时归一化 v2 文档（与 v1→v2 的「硬切」口径一致）。
- 不改 `spacer` 语义（`spacer` 仍是显式空白兄弟、两轴吃剩余），不改 `justify` / `align` / `gap` / `wrap`。
- 不改画面档位 `size`（画面 `xs…xl|fit|grow` 是另一套，保留）。
- 不改保存 / 冲突 / 差异机制；不碰 host 存储。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | **是（合规）** | 合并后枚举仍在 `sketch-elements.js` 一处，校验仍在 `sketch-contract.js` 一处；投影 / 检查器 / 压缩树 / 帮助全部派生；不新增第二套词表 |
| INV-2 双半身单向契约 | 是 | host 只改信封 `format` 常量（写面已校验），不解释 `sizing`；两侧常量由探针断言同值（v0.32.1 教训） |
| INV-3 永不 crash boot | 是 | 旧 v2 文档 → 一条 `SKETCH_INVALID`（不是整页崩）；坏值 → error 标红不阻断草稿保存 |
| INV-4 零外部运行时依赖 | 否 | 无新依赖 |
| INV-5 副作用只在用户点击后 | 否 | 迁移是文件内容变更（用户点击保存 / 手工改写），插件不自动改盘 |
| INV-6 长任务不阻塞 | 否 | 同步纯函数 |
| INV-7 面板与工具共用 operation 层 | 否 | 不涉及 host operation |
| INV-8 文档与代码同变更 | 是 | `sketches.md` / `project-sketch` 技能（含本仓副本）/ README 版本历史 / roadmap / 台账同变更 |
| INV-9 先提案后代码 | 是 | 本提案即产物 |
| 红线 R-I（跳过提案做数据形状变化） | 有风险 | 本提案正是为此而写；路径 A 明确列出硬切与迁移步骤，不「顺手」 |
| 红线 R-K（文档再写一份规则） | 无 | 技能文档只留映射表与示例，不重写校验规则 |

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）** | 升 `ui-sketch/v3`：单字段 `layout.sizing`（8 档）；删 `SKETCH_ELEMENT_SIZES` / `SKETCH_FILLS`，新增 `SKETCH_SIZINGS`；投影、检查器、拖拽吸附、压缩树、预设、文档、技能全量改；仓内两份草图按映射表迁移；旧 v2 报「旧格式」 | 注册表 / 契约 / 投影 / 编辑 / 检查器 / 画布 / 压缩树 / 预设 / 探针 / host 格式常量 / 文档 / 技能 / 数据 | 中。一次到位，冲突消失；风险集中在**两侧格式常量漂移**（已有跨半身同值断言兜底）与**旧文档硬切**（仓内 2 份、外部项目旧草图会报错） | **选它**：用户要的是「不再处理冲突」，只有单字段能做到；与 v1→v2 的先例一致 |
| B | 留在 `v2`：新增 `layout.sizing`，读时把旧 `size` / `fill` 归一化成 `sizing`，写时只写新字段，旧字段给 deprecation warning | 注册表 / 契约 / 投影 / 编辑 / 检查器 / 探针 / 文档 | 低（不破坏旧文件）。但引入**读时迁移层**（与「不做运行时兼容」口径相反），v2 内长期并存两套写法；旧版本客户端会静默忽略 `sizing`（契约对 `layout` 无键白名单）→ 渲染成 `auto`，用户看不到原因 | 不选：省了迁移，换来永久双口径，违背 INV-1 的单一口径目标 |
| C | 只改 UI：检查器一个下拉，内部映射到 `size` / `fill` 两个字段；契约补一条「同一元素同时声明 size 与含交叉轴的 fill」提示 | 检查器 + 契约 + 探针 | 最低。数据仍是两字段，AI 直接写 JSON 仍可造出冲突；压缩树仍输出两项；「一个元素只选一个」只在 GUI 成立 | 不选：治 UI 不治数据；可作为 A 的前置降级（若想先快速改善手感） |
| D | 不做，继续用补丁 | — | 零 | 不选：R-43/44/45 已证明同类问题会持续复发 |

**A 的数据映射（迁移与校验口径，实施时逐条落实）**

| 旧写法 | 新写法 |
|---|---|
| `layout.size: xs / sm / md / lg` | `layout.sizing: xs / sm / md / lg` |
| `layout.size: fit` 或未写 | `layout.sizing: auto`（或不写，默认 `auto`） |
| `layout.fill: main` | `layout.sizing: grow` |
| `layout.fill: cross` | `layout.sizing: stretch` |
| `layout.fill: both` | `layout.sizing: fill` |
| `layout.fill: none` | 丢弃（等同 `auto`） |
| **两者同时存在** | **按 R-45 现行口径取 fill 映射**（`sketch-1` 的 `hstack-02` → `sizing: fill`） |
| `root` | 仍禁止 `sizing`（等价现在的禁止 `size`）；`sizing: stretch/fill` 对 root 无意义 |
| `spacer` | 忽略 `sizing`（投影特例不变） |
| `zstack` 子元素 | `grow/stretch/fill` 不生效：契约给 warning，检查器只给 `auto` 与档位 |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/sketches/model/sketch-elements.js` | 删元素 `SKETCH_ELEMENT_SIZES` / `SKETCH_FILLS`，新增 `SKETCH_SIZINGS = ['auto','xs','sm','md','lg','grow','stretch','fill']` 与中文名 / 文案表；`sketchDefaultElement` 默认 `layout.sizing='auto'`；`SKETCH_PRESETS` 里 4 处 `size` / `fill` 改单值；文件头语义表更新 |
| `src/client/capabilities/sketches/model/sketch-contract.js` | 格式常量升 `ui-sketch/v3`；`layout.sizing` 枚举校验（替代两处）；root 禁 `sizing`；zstack 子元素 `grow/stretch/fill` → warning；v2 文档给专属「旧格式 + 映射表在后」错误文案；压缩树布局段输出 `sizing=…`（替代 `size=`/`fill=`） |
| `src/client/capabilities/sketches/model/projection.js` | `sketchSelfSizeStyle` 重写为「单值 → { width / flex / alignSelf }」；保留档位像素表与 `SKETCH_GAP_PX`；删 R-45 的「父容器方向 + fill」分支（不再需要选边）；`sketchScreenWidth` 不变 |
| `src/client/capabilities/sketches/model/sketch-edit.js` | 字段白名单注释；`setSketchSizeTier` → `setSketchSizing`（或保留函数名、内部写 `sizing`） |
| `src/client/capabilities/sketches/viewmodel/use-sketch-editor.js` | 尺寸动作改为写 `sizing`（拖拽吸附、检查器、导出面三处调用点同步） |
| `src/client/capabilities/sketches/view/sketch-canvas.js` | 右边缘拖拽吸附档位：`xs/sm/md/lg`/`auto`（不再产生 `fit` / `fill`） |
| `src/client/capabilities/sketches/view/sketch-inspector.js` | 两个下拉（`layout.size` + `layout.fill`）合并为一个「尺寸 / 弹性」；选项文案按父容器方向（保留 R-44 口径）；删「冲突灰化」逻辑（`sizeTakenByFill`）；70 行文案表简化为 8 项 |
| `src/client/capabilities/sketches/view/sketch-help.js` | 无逻辑改动（帮助由注册表 / 契约派生，自动跟着变） |
| `src/host/capabilities/sketches/model/sketch.js` | `SKETCH_FORMAT` 升 `ui-sketch/v3`；写面 400 文案同步（v0.32.1 的教训：**这一行漏改 = 保存全 400**） |
| `scripts/probe-client.mjs` | 跨半身格式同值断言更新；原「size/fill 优先级 / 灰化 / 两字段共存」断言组改为「单字段投影」与「zstack 警告」；压缩树断言改 `sizing=`；v2 文档报旧格式 |
| `scripts/probe-host.mjs` | 写面夹具改 v3；「v2 文档写面 → 400」用例（替代现在的 v1 用例） |
| `.vibe-studio/sketch/vibe-studio-workbench.json` / `sketch-1.json` | 按 §4 映射表一次性迁移（含 `sketch-1` 唯一同时含两字段的元素 → `sizing: fill`） |
| `docs/sketches.md` | §2.2 字段（`sizing` 替代 `size`/`fill`）、§2.2 规则三条（R-43/44/45 收敛为一段）、§4 手势表（拖动右边缘落 `sizing`）、§7 错误码（旧格式）、§5 表头不动 |
| `src/assets/skills/project-sketch/SKILL.md` + `references/format.md` + `.agents/skills/project-sketch/` 同源副本 | 契约投影同步：字段名、8 档语义、zstack / root / spacer 的例外、映射表（告诉项目内 AI 如何读旧 v2 文档并改写成 v3） |
| `docs/roadmap.md` / `README.md`（版本历史）/ `docs/mainline.md`（D40 一句）/ `docs/modules/index.json`（bump `updatedIn`） | 同变更登记与决策补充 |

## 6. 行为变化

- 元素布局字段由 `layout.size` + `layout.fill` 变为 `layout.sizing` 单值；同一元素不可能再同时声明两者。
- 检查器少一个下拉（两个 → 一个），选项文案仍按父容器方向解释；不再出现「灰掉某个档位」这种冲突降级。
- 压缩树布局段从 `size=… fill=…` 变为 `sizing=…`，AI 读到的意图只有一条。
- 文档格式升 `ui-sketch/v3`：旧 `v2` 草图打开时给一条「旧格式」错误与映射表位置；仓内两份已迁移。
- 保存 / 冲突 / 差异 / 预览行为不变；host 除信封格式外零改动。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| host / client 两侧格式常量不同步 | 每次保存 400（v0.32.1 原样重演） | 两侧同变更 + 探针已有跨半身同值断言；实施顺序：先 client 常量与契约，再 host，跑 host 探针 |
| 旧 v2 文档硬切 | 外部项目里的旧草图打不开 | 文档给映射表；仓内 2 份随变更迁移；`sketch-1` 的冲突元素按 R-45 口径取 `fill` |
| 迁移漏改（预设 / 探针夹具 / 演示草图） | 打开即报错、预设插入即非法 | 用契约校验兜底：迁移后对两份草图跑 `validateSketch` 断言 0 error；预设由探针逐条插入并校验 |
| 「检查更新」把几乎所有元素标成「修改」 | 一次性 diff 噪声 | 迁移与格式变更同一提交；README 版本历史写明；不叠加其他改动 |
| 单字段表达能力不足（想同时「固定宽 + 纵向占满」） | 表达退化 | 语义上该组合由 `size` 表宽 + 容器 `align` 表达；若确有缺口，先记候选，不在本提案放宽 |
| 回滚 | — | 单提交可逆：恢复两字段枚举与投影分支、把 2 份草图回退到 v2；已迁移的外部文件需手工回退（无自动回流） |

## 8. 验证

**自动化（`pnpm check` 全绿为通过）**

1. `scripts/probe-client.mjs` 至少覆盖：
   - 注册表只有 `SKETCH_SIZINGS`（8 档），不再导出 `SKETCH_ELEMENT_SIZES` / `SKETCH_FILLS`；
   - 文档格式：v3 通过、v2 报「旧格式」；`layout.sizing` 非法值 error；root 写 `sizing` error；
     zstack 子元素 `grow/stretch/fill` → warning 且渲染按 `auto`；
   - 投影：8 档各一条断言（width / flex / align-self 的组合）；
   - 编辑动作：检查器一个下拉写 `sizing`；右边缘拖拽只产生 `auto|xs|sm|md|lg`；
   - 压缩树：只含 `sizing=…`，不含 `size=` / `fill=`；
   - 预设：7 个组合逐条插入并通过校验（0 error）。
2. `scripts/probe-host.mjs`：v3 写面成功、v2 写面 400 `SKETCH_INVALID`；信封其余字段行为不变。
3. 迁移校验（一次性，写在探针或脚本里）：对 `vibe-studio-workbench.json` / `sketch-1.json` 跑 `validateSketch` → 0 error / 0 warning。
4. `check-docs` / `build-modules --check` / `eval-modules` / `build-client --check` 全绿。

**手动（需重启该 profile 的 GUI）**

1. 打开迁移后的演示草图：所有元素位置与改动前一致（尤其 `sketch-1` 里原来的 `hstack-02`）。
2. 选中任意元素 → 右栏只有「尺寸 / 弹性」一个下拉，8 个选项文案按父容器方向解释；选「填满」后两轴都占满、无冲突提示。
3. 在 vstack 里放一个固定宽 `md` 的元素 → 下拉再选「占满横向」：值被替换（不是叠加），画布表现与旧 `fill:cross` 一致。
4. zstack 子元素选「占满」→ 出现提示「层叠子元素不生效」且渲染不变。
5. 保存 → 文件里只有 `"sizing": "…"`；用旧 v2 文本粘贴导入 → 报旧格式错误。

**验收标准**：以上 1~5 通过；`pnpm check` 全绿；两份草图迁移后 0 error；文档任何位置不再出现 `layout.fill` 作为现行字段。

## 9. 需要你拍板

- [x] **实现路径**：A（v3 单字段）
- [x] **字段名与枚举**：`layout.sizing` = `auto | xs | sm | md | lg | grow | stretch | fill`
- [x] **`grow/stretch/fill` 的中文名**：按父容器方向叫「占满纵向（主轴）/ 占满横向（交叉轴）」/「两轴占满」（沿用 R-44 文案）
- [x] **冲突元素映射**：按 R-45 现行口径取 `fill`
- [x] **迁移方式**：仓内 2 份手工迁移 + 文档映射表；不写一次性脚本
- [x] **版本号**：v0.34.1（与 0043 分开发布：0043 在前）

## 10. 实施记录

2026-11-11 实施 **v0.34.1**（路径 A + §9 七项默认值）：

- **注册表** `model/sketch-elements.js`：删 `SKETCH_ELEMENT_SIZES` / `SKETCH_FILLS`，新增 `SKETCH_SIZINGS`
  （8 档）、`SKETCH_SIZING_TIERS`、`SKETCH_SIZING_FILLS` 与 `sketchSizingOf(el)`（缺省 / 坏值回落 `auto`）；
  常用组合 4 处 `size` / `fill` 改成单值（`app-shell` 的 `fill:'both'` → `sizing:'fill'`、侧栏 `size:'sm'` → `sizing:'sm'`）。
- **契约** `model/sketch-contract.js`：`SKETCH_FORMAT` → `ui-sketch/v3`；v1 / v2 都给一条可照做的旧格式错误
  （含映射）；`layout.sizing` 枚举校验；旧 `layout.size` / `layout.fill` 明确报错并指向新字段；`root` 禁 `sizing`；
  `zstack` 子元素 `grow/stretch/fill` → warning；压缩树布局段合并为 `sizing=…`，顶部读法行同步。
- **投影** `model/projection.js`：`sketchSelfSizeStyle` 改为「单值 → { width / flex / align-self }」，
  删除 R-45 的「父容器方向 + fill」选边分支；`spacer` / `zstack` 特例不变。
- **编辑 / 会话 / 画布**：`setSketchSizeTier` → `setSketchSizing`（写 `layout.sizing`，`auto` 不落键）；
  `use-sketch-editor` 的 `setSize` → `setSizing`；画布右边缘拖拽吸附只产生 `xs~lg`（不再有 `fit`）。
- **检查器**：`layout.size` + `layout.fill` 两个下拉合并为一个 `sizing` 下拉；`sketchFillCopy` 换成 `sketchSizingCopy`
  （8 档、按父容器方向命名、root 禁用、zstack 说明不生效）；删掉「冲突灰化」逻辑。
- **host** `src/host/capabilities/sketches/model/sketch.js`：`SKETCH_FORMAT` → `ui-sketch/v3`（写面 400 文案同步）。
- **数据迁移**：`.vibe-studio/sketch/vibe-studio-workbench.json` 与 `sketch-1.json` 按 §4 映射迁移
  （`sketch-1` 原来的 `size:lg + fill:both` 那个元素 → `sizing:fill`）；两份迁移后 `validateSketch` → 0 error。
- **文档 / 技能**：`docs/sketches.md`（§2.2 字段、§2.4 迁移表、§4 手势表、§7 错误码、§3 信封 format）、
  `project-sketch` 技能的 `SKILL.md` + `references/format.md`（含本仓同源副本）、README 版本历史、mainline D40、
  roadmap、台账同步。
- **探针**：client 契约（v3 / 旧格式 / 旧键报错 / zstack warning / 压缩树 `sizing=`）、编辑动作、投影 8 档、
  检查器单值下拉；host 夹具改 v3 并补「v2 文档写面 → 400」；两侧 format 同值断言照旧。
- **与提案的偏差**：`setSketchSizeTier` 一并改名为 `setSketchSizing`（语义已变，留旧名会误导）；`sizing:'auto'`
  不落键（避免文档里堆默认值）。
- **遗留**：外部项目里的旧 v2 草图打开即报旧格式、需按映射表重写（与 v1 → v2 的硬切口径一致，未做自动迁移）。

