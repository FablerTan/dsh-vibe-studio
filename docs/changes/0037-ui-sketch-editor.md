---
status: done
created: 2026-11-10
approved: 2026-11-10     # 用户「A」→ 路径 A（两段式：A1 原型验手感 → A2 落能力）
scope: src/host/capabilities/sketches, src/client/capabilities/sketches, src/client/app.js, scripts
requires: R-37
issue: 需要一个「界面示意图」工具：把用户意图结构化成 ui-sketch 文档，交给 AI 生成前端；编辑器作为用户与 AI 之间的桥，先打开 AI 产出的 JSON 再改
---

# 0037 界面示意图（ui-sketch 编辑器 + 只读渲染）

> 关联需求：[R-37](../roadmap.md) · 约束基线：[mainline.md](../mainline.md)（D16 / D20 / D24 / D27 / D30 / D38 / INV-1 / INV-5）· 结构基线：[structure.md](../structure.md) · 能力契约：[capability-architecture.md](../capability-architecture.md) §2.1 / §3
> 验证原型：`docs/prototypes/ui-sketch/`（A1 一次性验证物，**A2 落地后已按 §9.8 删除**）；格式与用法文档见 [docs/sketches.md](../sketches.md)

## 1. 背景与问题

用户原话与拍板（2026-11-10，三轮）：

1. 「做一个『界面示意图』工具，目的是给 AI 一份比截图更准确的前端样式参考」——输出结构化 UI 描述（JSON）+ 只读渲染视图；**数据是主体**，不生成 CSS / 前端代码。
2. 验证阶段结论：JSON 契约可行（A1 一次性原型 `docs/prototypes/ui-sketch/`：校验器 0 error / 0 warning、自测 8/8、无头浏览器点击验收通过；冷读实验里独立 AI 只读 JSON + 压缩树就复现出结构一致的页面；原型已按 §9.8 删除）。
3. 方向确认（三问三答）：

   - 「之后渲染器会做成一个由用户手动拖放组件的编辑器，作为用户和 ai 之间的桥梁，将用户的意图更准确的描述给 ai」；
   - **打开 AI 产出的 JSON 改**（不是从零搭）；
   - **意图受限画布**（拖拽只改「所属容器 / 顺序 / 对齐 / 尺寸档位 / 方位」，不出像素坐标）；
   - **存到项目管理目录**（项目内 `.vibe-studio/` 下，随项目走、可进 git）。

现状空白：插件里没有任何界面意图的建模 / 编辑 / 存储能力；`status.json` / `modules.json` 是「AI 维护、插件只读」，没有「用户输入、插件写、AI 消费」的项目内文档形态。

## 2. 目标与非目标

**目标**

- 冻结 `ui-sketch/v1` 文档契约（在 v0 原型基础上收紧，见 §6），新增**一个**共享实现：校验规则 / 压缩树 / 布局投影只在 `sketches` 能力里各一份，编辑器、只读视图、导出、探针共用（INV-1）。
- 项目内存储：`.vibe-studio/sketch/<kebab-id>.json`，**只有用户点「保存」才写盘**（INV-5 新例外，见 §3），读面只读、可不落盘预览。
- 编辑器首版 = **打开 AI 产出的 JSON 改** + **意图受限画布**（重排 / 换容器 / 尺寸档位 / 对齐吸附），不产生任何坐标字段。
- 与 AI 的闭环：导出 `JSON + 压缩树`；AI 直接改项目内文件后，编辑器按 digest 发现变化 → 提示重载 / 查看差异（v1 先做「只读高亮 + 重新载入」，逐条接受后置）。
- 入口是 D38 **功能级**：工作台面板的二级页「界面示意图」（不占左栏座位），与只读预览同页切换（编辑 / 预览）。
- 冲突与降级：保存带 `baseDigest`，过期 → 409 `SKETCH_STALE`；坏 JSON / 缺目录 / 超限 / 符号链接都有稳定错误与下一步提示（INV-3）。

**非目标**

- 不做像素级设计工具 / Figma 替代：不引入自由坐标、绝对定位、图层、组件实例、变量、自动布局引擎。
- 不生成 CSS / JSX / 前端代码；导出物只有 JSON + 压缩树（+ 人读摘要）。
- 不做从零设计编辑器（首版全空白画布只能靠「新建一屏 + 拖组件」，排在「打开 AI JSON 改」之后）。
- 不做多人协作、版本历史、云同步；不进素材库（R-24）、不接 forge（R-32）。
- 不改 `status.json` / `modules.json` 的只读口径（D30 / D34），不改 MCP 分配（D39）与任务库（D27）。
- 不新增全局路由集合之外的读端点：读面走新能力自己的 canonical 路由（D38 允许），**不往 `GET /projects/item` 里塞草图全文**（只塞摘要，见 §6.3）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 是（守住） | ui-sketch 的校验 / 压缩树 / 布局投影只在 `sketches` 能力一处；编辑器、预览、探针、导出全调它，不各写一套；host 只存不解释文档语义（不猜 ui-sketch 字段） |
| INV-2 双半身单向契约 | 是 | client 只经注入服务 + canonical 路由；文件枚举 / 读写全在 host（`node:fs`），client 不碰文件系统 |
| INV-3 永不 crash boot | 是（降级） | 缺注入 / 缺能力 → 页面给「不可用」不白屏；坏 JSON / 坏目录 / 超限 → 错误信封 + 面板提示 |
| INV-4 零外部运行时依赖 | 是（守住） | 零新增依赖；编辑器复用 client kernel 的 React 注入 + `ui.js` 组件 + `theme.js` 样式块（中文输入法组合事件用原生即可） |
| **INV-5 副作用只在用户点击后** | **是（新增例外）** | 建议新增：用户点「保存」时插件可写项目内 `.vibe-studio/sketch/**`（**仅此子目录**）；预览 / 打开 / 导出剪贴板都不写盘；`status.json` / `modules.json` 仍只读。需同步改 mainline INV-5 例外与 D39 的「唯一可写文件」表述 |
| INV-6 长任务不阻塞 | 否 | 保存是同步短写（与 D39 同档），不进 job 表 |
| INV-7 面板与工具共用 operation 层 | 是 | 首版没有 agent 工具；文件读写 operation 先只服务面板，将来 `sketch_*` 工具复用同一层 |
| INV-8 文档与代码同变更 | 是 | README 版本历史 / roadmap / mainline（INV-5 例外 + D40）/ 台账 / 探针同变更 |
| INV-9 先提案后代码 | 是 | 本提案即其产物；**选路并 approved 后才动 `src/`** |
| 红线 R-A ~ R-K | 无 | 不复制脚手架规则、不先造统一面板、不跳过提案；**不把「顺手加个自由画布」带进来** |

## 4. 现状契约事实（调研结论，实施时按此接）

1. **能力接入点**（client）：能力向 kernel 注册 `{ id, label, order, panel, home, pages }`，`panel` 缺省 = 工作台，`capabilitiesForPanel()` 过滤、`CapabilityNav` 在面板有 >1 能力时自动出导航（`src/client/kernel/capabilities.js`）；页面经 `registerPage` 落表、壳只按 page id 渲染（`src/client/kernel/pages.js`）；座位注册在组合根（`src/client/app.js:103`、`:399-417`）。→ 加一个新能力**不改壳**。
2. **能力接入点**（host）：能力只注册一份描述符 `{ id, version, requires, routes, aliases }`，路由挂在 `<routeBase>/<id>` 下（`src/host/capabilities/projects/index.js:30-58`）；tasks 能力已有 9 条 canonical 路由先例（R-22 / D38「必要时 canonical 路由」）。→ 读面增量不新增路由的 D16/D20/D24/D30 只约束「给既有读面加字段」，**新领域自己开 canonical 路由**是 D38 允许的。
3. **项目内写盘的安全样板**：`mcp.js` 的 `ensureMcpDir` / `assertWritableTarget` / 临时文件 + `rename` 原子写 / 符号链接拒绝 / 体积与条数上限（`src/host/capabilities/projects/model/mcp.js:209-271`）。→ sketch 保存**照抄这套护栏**，不新写一套路径安全逻辑。
4. **拖拽先例**：任务卡用原生 `draggable: true` + 列级 drop 改状态（`src/client/capabilities/tasks/view/task-card.js:32`、`task-column.js`）。→ 编辑器只用原生 HTML5 DnD 起步即可，不引拖拽库（INV-4）。
5. **构建与台账**：新增 client 源文件必须登记 `scripts/build-client.mjs` 的 `SOURCES`；新增 `src/**/*.js` 必须进 `docs/modules/index.json`（`build-modules.mjs --check`）；行为变化要补 `probe-host` / `probe-client` 断言（AGENTS §3）。
6. **样式纪律**：编辑器样式走 `registerStyleBlock` + `vibe-*` 类名 + 宿主 `--dsw-*` / `--dsh-*` 变量（AGENTS §2.10，INV-4）。

## 5. 落位判断（D38 三问）

| 问题 | 判断 | 依据 |
|---|---|---|
| 模式级 / 功能级 | **功能级**：工作台面板二级页「界面示意图」，不占 `sidebar.panellist` 座位；实现上仍是一个独立 capability（`panel: 'vibe-studio'`，与 projects 零 import） | 草图数据**锚定在被管理项目**（`.vibe-studio/sketch/`），入口只从项目工作台进入；首版没有跨项目工作流、没有素材库。按 D38 统合判据（共享同一份数据 / 一个工作流跳 >2 次）它属于项目工作台的一部分；若将来要做「跨项目草图库」，只改 `panel` 字段升为模式级即可 |
| 新 capability / 升现有 | **新 capability `sketches`** | 有自己的文档契约、存储域、编辑工作流；塞进 projects 会让 projects 承担第二套写盘与编辑器，违反按能力纵切 |
| 契约先行 / UI 后置 | 契约先冻结（ui-sketch/v1 + 存储 + 错误码），UI 归属后置 | 若验收后想升级为模式级，只改 `panel` 与座位，不动数据面 |

新决策建议 **D40**：界面示意图 = 项目内 `ui-sketch` 文档（用户编辑、插件按点击保存写 `.vibe-studio/sketch/**`）+ 功能级页面 + 共享契约/投影模块；D39 的「唯一可写项目内文件」改为「`.vibe-studio/mcp.json` 与 `.vibe-studio/sketch/**` 两处，均只在用户显式保存时写」。

## 6. 目标数据形态与护栏

### 6.1 文档

- 格式冻结为 `ui-sketch/v1`：沿用 v0 的全部结构（`format/name/title/entry/style/screens` + 六型画面 + 元素树 + `layout/actions/data/states`），落地时只做三处收紧：
  1. `root` 不带 `layout.size`（画布档位由画面 `size` 声明）；
  2. `state` 画面必须给 `applyTo`，且元素必须声明对应 `states.<state>`；
  3. `data.sample` 的键必须命中 `fields`（拼错列名 = 错误，不再静默通过）。
- 较大增量字段（是否要 `layout.gap`、控件默认值、列表当前项指针）**不在 v1 加**，等编辑器真实手感暴露需求再走增量提案，避免先造抽象。
- 校验规则与压缩树语法沿用原型（`docs/prototypes/ui-sketch/validate.mjs` 的 `ROLES` / 规则 / `treeText`），迁移为共享模块 `sketch-contract.js`（A2 已落在 `src/client/capabilities/sketches/model/sketch-contract.js`），**原型文件已随落地删除**。

### 6.2 存储

- 路径：`<项目根>/.vibe-studio/sketch/<kebab-id>.json`（每草图一文件；文件名即文档 `name`，kebab-case 校验）。
- 写入：临时文件 + `rename` 原子写；先 `lstat` 拒绝符号链接；目录不存在则 `mkdir -p`（仅此子目录）。
- 上限：单文件 ≤ 512 KB、项目内草图 ≤ 50 个、单个草图的元素 ≤ 500 个（超出给 `SKETCH_TOO_LARGE`，不截断静默写坏）。
- 读面：只读；坏 JSON 按 `SKETCH_INVALID` 返回具体结构错误（不整页失败）；缺目录 = 草图为空（零行为变化）。
- 保存冲突：请求带 `baseDigest`（打开时读到内容的 sha256）；磁盘内容已变 → 409 `SKETCH_STALE`（对齐 PLAN_STALE / `TASK_REVISION_CONFLICT` 的既有口径），面板提示「AI 已更新该草图」并给「重新载入 / 查看差异」，**不自动覆盖**。

### 6.3 路由（新能力 canonical，2 条读 + 1 条写）

| id | 方法 / 路径 | 说明 |
|---|---|---|
| `list` | `GET /dsh-vibe-studio/sketches` | 查询参数 `projectPath`；返回 `{ sketches: [{ id, title, screens, updatedAt, digest }] }`（只读、不返回全文） |
| `item` | `GET /dsh-vibe-studio/sketches/item` | 查询参数 `projectPath` + `id`；返回 `{ document, digest, updatedAt }`；坏 JSON 给 `invalid` 与结构错误，不抛 |
| `save` | `POST /dsh-vibe-studio/sketches/operations/save` | 入参 `{ projectPath, id, document, baseDigest }`；成功返回新 `digest` / `updatedAt`；校验失败 `SKETCH_INVALID`，过期 `SKETCH_STALE` |

`GET /projects/item` 可选增量：`sketches: { count, latest: { id, title, updatedAt } }`（仅摘要，给工作台入口显示「N 份草图」）；不做全文，避免详情读面被大文档拖慢。

## 7. 实现路径（≥ 2 条，先选路）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）两段式：先抽契约原型，再落能力** | ① 把 `render.html` / `validate.mjs` 里的契约与投影抽成 `sketch-core`（纯函数，无 DOM 依赖），加一个**不进 `src/`** 的 standalone 编辑器原型（打开 JSON → 画布拖拽 → 导出），用户先验手感；② 手感通过后按 §5 落成 `sketches` capability：host `model/sketch.js` + `controller/{handlers,operations}.js` + 描述符 3 条路由；client `model/sketch-contract.js` + `viewmodel/use-sketch-editor.js` + `view/{canvas,palette,inspector,screens}.js` + `pages.js` 注册「界面示意图」二级页；组合根接线 | 新增 host 能力目录 + client 能力目录；改 `src/client/app.js`（页面/能力注册）、`scripts/build-client.mjs`（SOURCES）、台账、探针、mainline（INV-5 例外 + D40） | 两段式多一次原型返工，但**拖拽手感**是最大不确定项，先花小钱验证；编辑器代码量大，放 `capabilities/sketches` 与 projects 隔离 | 推荐：把 UX 风险前置，且 A1 产物可随时丢弃，不欠插件技术债 |
| B 一步到位：直接作为模式级 capability | 跳过原型，直接按模式级落：左栏新入口「示意图」+ 独立面板 + 编辑器，工作台只留只读预览入口；host 路由同 A2 | 同 A2 + 新增 `sidebar.panellist` 座位与 `main` 面板；改组合根座位注册 | 省掉原型返工；但编辑 UX 未验证就把入口 / 布局焊死，重演 D38 记录的「入口返工 7 次」；草图锚定项目却在工作台外，用户要在两个入口间跳 | 不推荐：入口与工作流都没验证，先占座风险高 |
| C 最小落地：只读核对页（不做编辑器） | 只做「选项目 → 打开 `.vibe-studio/sketch/*.json` → 只读示意图 + 校验问题面板 + 复制压缩树」，拖拽全部后置；复用原型渲染器改写成 client 页面（去掉文件选择，走 host 读面） | 只加 2 条读路由 + 只读页面，无写盘、无 INV-5 例外 | 1~2 天可交付，先解决「AI 理解错」的核对问题；但用户明确要拖拽编辑器，C 只是回退路径 | 备选 / 回退：如果 A1 原型证明拖拽手感不行，先落 C 保交付，再迭代 |

> 路径 A 的 A1 阶段**不改 `src/`、不占版本号**（与本次计划模式同样的「一次性验证物」纪律，产物放 `docs/prototypes/` 并在验收后删除）。

## 8. 编辑器内部设计（路径 A 细化，选路后按此实现）

### 8.1 模块划分（MVVM 同现有能力）

```
src/client/capabilities/sketches/
  constants.js                  页面 id / 错误码 / 拖拽阈值 / 尺寸档位表
  model/sketch-contract.js      契约：ROLES、validate()、treeText()、normalize()（唯一实现源）
  model/projection.js           布局投影：layout → flex 样式 / 尺寸档位 → 像素（编辑器与只读视图共用）
  model/history.js              撤销栈（命令日志：reorder/reparent/resize/align/set 字段）
  model/sketch-api.js           list / item / save（HTTP 信封，复用 kernel api 常量）
  viewmodel/use-sketch-editor.js 选中 / 拖拽会话 / 脏标记 / digest / 校验结果
  view/canvas.js                投影画布 + 拖放槽位 + 尺寸手柄 + 对齐吸附
  view/palette.js               role 词表 + 组合预设（列表/表格/表单/工具条/卡片组）
  view/inspector.js             label/hint/role/emphasis/data/states/actions 编辑（含锚点拾取）
  view/screens-bar.js           画面列表 / 六型 / entry / state 关系
  view/sketch-panel.js          页壳（编辑 ↔ 预览 ↔ 问题面板 ↔ 保存/导出）
  pages.js                      注册「界面示意图」二级页
```

### 8.2 拖拽 → 意图（唯一允许的写入路径）

| 手势 | 落库的意图 | 禁止 |
|---|---|---|
| 同容器内拖到兄弟之间 | `children` 顺序变化（数组重排） | 不记录 x / y |
| 拖到另一容器内部 | `reparent`（改父元素）；校验 role 是否允许 children | 不产生绝对定位 |
| 拖到元素边缘 / 上下左右 | `layout.size` 档位（xs/sm/md/lg/xl/fit/grow）或 `layout.align`（start/center/end/between） | 不产生像素宽高 |
| 拖出容器 | 提升到父级（reparent 到祖父） | 不允许拖出根画面 |
| 面板字段编辑 | `label/hint/emphasis/data/states/actions` 直接 patch | 不改画面类型之外的结构 |

规则：拖拽过程中只改 DOM 预览（插入线 / 高亮容器），**drop 时才 commit**；每次 commit 进撤销栈并跑一次契约校验，行内标红不阻断（可保存未完工草稿，但保存时给警告）。id 自动生成 = `role-<两位序号>`（可改名，改名走 kebab 校验），不拿中文 label 猜 slug。

### 8.3 AI 闭环

1. 编辑器「导出给 AI」= 当前屏 JSON + 全量压缩树 + 一页图例（贴进会话即可）。
2. AI 按树改项目内文件（AI 有项目 cwd，可直接写 `.vibe-studio/sketch/<id>.json`）。
3. 编辑器定时 / 手动「同步」：`digest` 变了 → 横幅「AI 已更新，查看差异」→ 差异视图按元素路径对比（新增 / 修改 / 删除三类高亮）；v1 只给「重新载入 / 保留本地」两个动作，不做自动合并。
4. 反向：用户拖拽改完 → 保存 → 复制树给 AI → AI 按新树生成代码。**编辑器和 AI 只通过这份文档通信，不靠截图。**

### 8.4 只读视图

同一份 `projection.js` 渲染，预览模式隐藏手柄 / 拖放 / 面板，支持点按钮弹层（复用原型 `layers` 栈的 `open/navigate/close/replace` 语义）。只读视图同时用于「项目工作台的示意图预览」和「编辑器内预览」，不另写一套。

## 9. 待决问题与建议默认值

| # | 问题 | 建议默认 |
|---|---|---|
| 1 | 首版拖拽范围 | 重排 / 换父 / 尺寸档位 / 对齐吸附四种，**不做自由摆放**；觉得不够再加栅格提案 |
| 2 | 存储形态 | 每草图一文件 `.vibe-studio/sketch/<kebab>.json`（文件名 = `name`，可 `git diff`） |
| 3 | 保存冲突 | `baseDigest` + 409 `SKETCH_STALE`，提示重载 / 看差异，不自动覆盖 |
| 4 | diff 深度 | v1 只读高亮 + 「重新载入 / 保留本地」；逐条接受 / 拒绝后置 |
| 5 | 导入来源 | 只认项目内 `.vibe-studio/sketch/*.json` + 粘贴文本；**不开放任意路径**（路径安全 + 不越权读盘） |
| 6 | 草图大小上限 | 单文件 512 KB / 项目 50 份 / 单图 500 元素，超限报错不截断 |
| 7 | 工作台入口文案 | 项目工作台标题旁「界面示意图 · N 份」；无草图时「界面示意图（未登记）」并给「从 AI JSON 导入」 |
| 8 | 原型处置 | A1 验收后删除 `docs/prototypes/ui-sketch/`；A2 落地时 `ui-sketch/v0` 原型数据不自动迁移（无生产数据） |

## 10. 改动清单（按路径 A 预估；选路后细化）

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/sketches/index.js` | 能力描述符：3 条 canonical 路由（list / item / save） |
| `src/host/capabilities/sketches/model/sketch.js` | 存储域：路径解析、原子写、`lstat` 拒绝符号链接、digest、上限、坏 JSON 归一 |
| `src/host/capabilities/sketches/controller/{handlers,operations}.js` | 路由 handler + operation 注册（错误信封：`SKETCH_INVALID` / `SKETCH_STALE` / `SKETCH_TOO_LARGE`） |
| `src/host/index.js`（组合根） | 装配 `sketches` 能力 |
| `src/client/capabilities/sketches/**` | 契约 / 投影 / 历史 / API / viewmodel / view / pages（见 §8.1） |
| `src/client/app.js` | 注册能力（`panel: 'vibe-studio'`）与新页面 |
| `scripts/build-client.mjs` | `SOURCES` 登记新增 client 文件 |
| `src/client/kernel/theme.js` 或能力 `theme.js` | 编辑器样式块（`vibe-*` + 宿主变量） |
| `docs/modules/index.json` | 新增单元（entry / owns / role / constraints / updatedIn） |
| `docs/mainline.md` | INV-5 例外扩展 + 新决策 D40 + 版本基线 |
| `docs/roadmap.md` / `README.md` | R-37 状态推进 / 版本历史 |
| `scripts/probe-host.mjs` / `probe-client.mjs` | host：读写护栏 / 冲突 / 坏 JSON / 符号链接 / 超限；client：打开渲染 / 拖拽产出意图 / 保存请求形状 / stale 提示 / 孤立画面告警 |
| `docs/prototypes/ui-sketch/` | A1 验收后删除（被 `sketch-contract.js` + 能力页取代） |

## 11. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 拖拽约束太紧，用户觉得「摆不了」 | 编辑器可用性差，退回自由画布会破坏契约 | 保留「只读视图 + 导出」通路；释放栅格 / 换行等新意图提案，不放开坐标 |
| 编辑器范围膨胀成设计工具 | 工期失控、偏离「给 AI 意图」的定位 | §2 非目标为硬边界；v1 手势只有四种 |
| 两套投影漂移（编辑器 vs 只读视图） | 同一 JSON 两种渲染结果 | 只允许 `projection.js` 一份实现；探针对同一文档断言两边 DOM 结构一致 |
| 项目内写盘扩大 INV-5 例外面 | 误写 / 误覆盖项目文件 | 只开 `.vibe-studio/sketch/**`；原子写 + 符号链接拒绝 + 明确仅点击保存；`status/modules` 仍只读 |
| AI 改文件与用户编辑冲突 | 用户改动被静默覆盖 | `baseDigest` + 409 `SKETCH_STALE`；永不后写覆盖 |
| 编辑器拖拽在 web GUI 输入法 / 触控板下体验差 | 拖拽不可用 | 保留键盘 / 面板按钮替代路径（上移下移、换容器下拉），不依赖拖拽唯一通路 |

## 12. 验证（选路后可判定）

**自动化（`pnpm check`）**

- host 探针：list / item / save 的 3 条路由形状；save 落盘内容 == 入参文档；`baseDigest` 过期 → 409 `SKETCH_STALE`；坏 JSON → `SKETCH_INVALID`（不整页失败）；超限 → `SKETCH_TOO_LARGE`；符号链接 / 越界路径拒写；读接口零写入（前后 mtime / size 不变）；缺目录读面为空。
- client 探针：打开文档 → 画布元素数与契约一致（含六型画面）；拖拽操作产出**只含意图字段**的 patch（断言结果里没有坐标键）；保存请求形状（`projectPath/id/document/baseDigest`）；stale 提示与「重新载入」；孤立画面 / 缺 hint 行内告警；预览模式点按钮能弹层。
- 契约探针：`ui-sketch/v1` 校验规则（原型 `--self-test` 的 8 项迁移过来）；压缩树与 JSON 互转（树只作展示，不反解析）。

**手动验收（重启该 profile 的 GUI 后）**

1. 项目放一份 AI 产出的 `ui-sketch/v0`（升级为 v1）文档 → 工作台 → 「界面示意图」→ 打开，页面结构与数据一致。
2. 拖拽：把「设置」按钮拖到工具栏末尾 → 导出 JSON，确认只有 `children` 顺序变化；把左栏拖到右栏外侧 → 出现 `reparent` 意图；拖边缘 → 只出现 `size` 档位。
3. 保存 → 磁盘文件与导出 JSON 逐字节同构（格式化后 diff 为空）；AI 会话改同一文件 → 编辑器提示「AI 已更新」→ 重新载入 → 内容刷新。
4. 复制压缩树贴给任意前端 AI → 结构复现基本一致（沿用原型的冷读验收）。
5. 坏 JSON / 缺 `hint` / 孤立画面 → 行内与问题面板都能看到，且不白屏。

**验收标准（可判定）**：导出的 JSON 中**不存在任何坐标 / 像素字段**；编辑器保存后文件可被只读视图与 AI 直接消费；六型画面、动作、数据、状态、风格锚点在编辑器中全部可读可改；同一文档在「编辑器预览」与「项目只读视图」渲染结构一致。

## 13. 拍板与实施记录

- [x] 选哪条实现路径（建议 **A**：先 A1 原型验手感，再 A2 落能力；B 一步到位 / C 先只读核对）—— 2026-11-10 用户「A」，**只批 A1**
- [x] 是否批准 **INV-5 新例外**（仅 `.vibe-studio/sketch/**`，仅用户点保存时写）与 **D40** 决策 —— 2026-11-10 用户「其余按默认」，已在 mainline 落 INV-5 例外 + D40
- [x] §9 八项默认值是否照单接受（尤其 1 / 3 / 5）—— 2026-11-10 用户「其余按默认」，八项全部接受
- [x] A1 原型放 `docs/prototypes/ui-sketch/` 并在验收后删除 —— 同意（2026-11-10「其余按默认」）

**实施记录**：

- **A1（2026-11-10，已交付；用户验收「可以，暂时没什么问题」后随 A2 落地删除）**：抽 `docs/prototypes/ui-sketch/sketch-core.mjs`（受控词表 / 校验 /
  压缩树 / 布局投影 / 尺寸档位，纯函数零依赖），`validate.mjs` 改为薄 CLI（119 行，仍 0 error / 0 warning、自测 8/8）；
  新增 standalone 编辑器 `editor.html`（打开 JSON → 意图受限画布 → 导出 + 预览）。无头浏览器断言：同容器重排
  （btn-settings → refresh 前）、换容器（删除项目… → 待办区）、组件库拖入（list → content，新增 `list-01`）、
  右边缘尺寸吸附（`{size:'xl'}`，撤销回 `null`、重做回原值）、预览点筛选弹层 + Esc 关闭；导出 JSON 0 个坐标键。
  与提案的偏差：尺寸改为「选中后右边缘手柄」（不是任意边缘）；`align` 不做拖拽吸附、改为右栏下拉（A1 简化，A2 评估）。
  仍不碰 `src/`、不占版本号。
- **A2（2026-11-10，已完成 / v0.29.0）**：用户 A1 验手感后回「可以，暂时没什么问题。先按当前的方案开工吧，记得屏蔽一下拖动时的文字选中」→ 落 `sketches` capability。
  - host：`src/host/capabilities/sketches/{index,controller/handlers,controller/operations,model/sketch}.js` —— 3 条 canonical 路由
    （`GET /sketches`、`GET /sketches/item`、`POST /sketches/operations/save`）；`.vibe-studio/sketch/<kebab>.json` 原子写（tmp + rename）、
    `lstat` 拒绝符号链接（含 `.vibe-studio` 父级）、sha256 `digest`、512 KB / 50 份 / 500 元素上限、坏 JSON 归一为 `invalid`、
    读面零写入、`baseDigest` 过期 409 `SKETCH_STALE`；host 只做 envelope（不解释 role / 布局 / 动作语义）。
  - client：`model/{sketch-contract,projection,history,sketch-edit,sketch-diff,sketch-api}.js` + `viewmodel/use-sketch-editor.js` +
    `view/{theme,sketch-canvas,sketch-palette,sketch-screens,sketch-inspector,sketch-panel}.js` + `pages.js`；组合根接线
    （`useSketchEditor({ projectPath })`、工作台「界面示意图 · N 份」入口、能力导航）。
  - 与提案的偏差（已在实现中记录）：①撤销栈由「命令日志」改为**快照栈**（上限 60；命令日志的逆操作在拖拽 + 字段混用时更易丢状态）；
    ②尺寸吸附用「选中后右边缘手柄」而不是任意边缘；`align` 用右栏下拉而不是拖拽吸附（A1 原型已验证够用，A2 沿用）；
    ③差异 v1 = 只读差异清单 + 重新载入 / 保留本地 / 用我的覆盖，不做逐条接受与合并；④`GET /projects/item` 未加 sketches 摘要
    （工作台计数改用 sketches 自己的 list 读面，避免给既有读面加字段）；⑤入口计数不从 projects 读面塞，而是组合根用 sketches 清单算好传入。
  - 断言：host 138 → 151、client 190 → 204；`pnpm check` 全绿；拖动期间通过 `data-sketch-drag="1"` + `user-select: none !important` 屏蔽文字选中
    （用户明确要求）。

**结论**：提案已实施（v0.29.0）；格式文档 [docs/sketches.md](../sketches.md) 取代一次性原型 README。
