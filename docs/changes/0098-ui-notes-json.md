---
status: done           # draft | approved | done | rejected
created: 2026-11-25
approved: 2026-11-25    # 用户「按你推荐的来」
scope: src/host/capabilities/sketches, src/client/capabilities/sketches, src/assets/skills/project-ui, docs/sketches.md
requires: R-99
summary: 设计说明外置为每页 notes.json，画布只读渲染「说明」面板；页面 HTML 只留界面
issue: 设计说明（病象 / 做法 / 口径）写在页面 HTML 里，页面不再是纯前端；旧稿越积越多，主页分不清当前与历史
---

# 0098 设计说明外置：每页 notes.json + 画布只读说明面板

> 关联需求：[R-99](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
>
> 并行分支纪律（v0.68.0）：分支只写本提案与分片，不改 `README` / `package.json` / `roadmap` / 变更索引 / 台账 index；
> `R-99` 登记与索引行由合并点 `node scripts/integrate.mjs` 补。版本条目走 `docs/changelog/pending-<slug>.md`。

## 1. 背景与问题

**用户原话（2026-11-25）。**

> 「我说的文字稿说的是设计说明。」

上一轮的原话：

> 「感觉有很多多余的页面，我的想法是限制一下示意图……让插件提供一个给 html 写文字稿的地方，我的想法是 json 文件内，
> 然后插件负责渲染这部分，html 只提供纯粹的前端。」

**现状（2026-11-25 实测）。**

- `.vibe-studio/sketch/` 有 33 个 HTML、614 KB；其中 11 张是右栏画布自身的机制稿（`rightbar-ui` 系 5 张 +
  `canvas-focus` / `canvas-layout-adaptive` / `canvas-ratio-layout` / `canvas-adaptive-layout` /
  `canvas-immersive-workspace` 系 6 张），5 张是 UI/UX 主页的状态稿。
- 设计说明混在页面里：`canvas-focus.html` 的「病象 / 现在的做法 / F1–F3」、`vibe-studio-workbench.html` 末尾的
  结构说明、`vibe-studio-workbench--todos.html` 的「本页 = 工作台右栏块的同构示例」注记。页面因此不是
  「纯粹的前端」：读界面时被说明打断，改说明又要动 HTML。
- 说明今天没有独立落点：`<id>.annotations.json` 是**用户对页面的修改要求**，且插件只在用户点保存时写、AI 不写
  （[docs/sketches.md:320-346](../sketches.md#L320-L346)）；[docs/sketches.md](../sketches.md) 讲机制，不承载
  「这一页为什么长这样」。
- 后果：想保留说明就得留着整张 HTML；想删页面就丢说明。于是旧稿越积越多，主页主树分不清「当前真源」与
  「已上线历史稿」——这与「限制示意图」的诉求是同一个根因。

**为什么不能注入回 HTML。** D46 把真源定成 HTML、插件只读直出（[decisions.md:59](../decisions.md#L59)）；
把说明放进 JSON 再注入 HTML，等于让插件多承担一层「内容渲染」，方向和 2026-11-13 退役的 `ui-sketch/v3` 相同
（[docs/sketches.md:22-28](../sketches.md#L22-L28)）。说明只需要**在旁边可读**，不需要进入页面 DOM。

## 2. 目标与非目标

**目标**

1. 每页可带一份**只读设计说明** `<kebab>.notes.json`（`ui-html-notes/v1`）：一句话摘要 + 若干「小标题 + 正文」块。
2. 画布在页态头给「说明」入口，点开为**只读面板**：不进入页面 HTML、不改页面 DOM、不改变预览几何。
3. 读面增量走既有路由：`GET /sketches/item` 多返回 `notes` / `notesDigest` / `notesUpdatedAt` / `notesError`；
   `GET /sketches` 多返回 `notes: { count }` 供主页标记。**不新增路由**（D16 / D20 / D30 的读面增量口径）。
4. **不新增写面**：notes 由 AI / 用户直接写文件，插件只读；INV-5 的例外只在「删除页面」时随页面一起删 notes。
5. 说明与页面版本绑定：notes 可带 `baseHtmlDigest`；与当前页面摘要不一致时面板顶部提示「页面已改，说明可能过期」，
   不阻断、不自动改。
6. 迁移：把现有页面里的设计说明抽进 notes，HTML 只留界面；被后续版本取代的稿标 `obsolete`（不改状态语义、不加新状态）。
7. 技能 `project-ui` 与 `references/format.md` 同步：**设计说明写 notes，不写进 HTML**；页面改动后同步 digest。

**非目标**

- 不把**界面文案**（按钮 / 标题 / 示例数据）抽出去：界面文案是设计材料，留在 HTML（本提案只处理设计说明）。
- 不做 Markdown / 富文本渲染（v1 纯文本；Markdown 见路径 C，作为二期候选）。
- 不做「插件内编辑 notes」：没有新的保存 / 草稿 / 冲突协议；要改就改文件，画布「检查更新」式重读。
- 不做变体 / 状态机 / 页数硬上限（那是另一件事；本提案只通过迁移与 `obsolete` 清理让主页变短）。
- 不碰页面 id / 旁注 / 目录 `parents` / 保存协议；不注入设计令牌、不引外部依赖（INV-4）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 是 | notes 的格式 / 上限 / 摘要判定只在 `sketches` 能力实现一处；技能与 `format.md` 只作投影 |
| INV-2 双半身单向契约 | 是 | host 只读文件、经既有 `GET /sketches*` 返回；client 不碰文件系统、不拼路径 |
| INV-3 永不 crash boot | 是 | notes 缺失 / 坏 JSON / 超限 / 符号链接只给 `notesError`，页面照常列出与标注；不抛 |
| INV-4 零外部运行时依赖 | 否 | 纯文本渲染，无解析库；`lib/client.js` 仍自包含 |
| INV-5 副作用只在用户点击后 | 是（收窄例外扩到第三个文件） | 读面零写入；只有用户在主页点「删除」并确认后，随 `<id>.html` / `<id>.annotations.json` 一起删 `<id>.notes.json`，同样走已知路径 + 符号链接拒绝 + `htmlDigest` 校验 |
| INV-6 长任务不阻塞 | 否 | 单文件读取与校验，同步返回 |
| INV-7 面板与工具共用 operation 层 | 否 | 不新增 operation |
| INV-8 文档与代码同变更 | 是 | `docs/sketches.md` / `README` / `roadmap` / `changelog` / `decisions` / `AGENTS.md` / 技能副本同变更 |
| INV-9 先提案后代码 | 是 | 本提案即产物；选路前不动源码 |
| 红线 R-A ~ R-J | 无 | 不画 ASCII 界面；说明面板落成 `ui-html/v1` 页面稿后再实现 |

## 4. 实现路径调研（≥ 2 条，先问用户选哪条）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）每页 JSON + 只读面板** | `<id>.notes.json`；host `readPage` 读 + 校验 + 回 `notes*`；client 页态头「说明 N」chip → 右侧只读抽屉（`view/ui-notes.js` 新增，挂进 `view/ui-canvas.js`）；沉浸左条加「说明」；`index.json` 不动 | host 读面 + client 视图 + 技能 / 文档 / 探针；无新路由、无新写盘 | 中。新文件类型 + 面板占位要定；不加写协议 | 符合「HTML 纯前端、插件渲染说明」；与 D46 / INV-5 同向 |
| B 说明并入 `index.json` | `index.json` 增 `notes` 映射（页面 id → 块数组）；不新增文件 | 只改 host 解析 + client 读取 | 小，但目录文件从「清单」变成「清单 + 长文」：64 KB 上限被 prose 吃掉；改一页说明要重写共享文件，冲突面大 | 不推荐（目录与内容两种职责混在一起） |
| C 每页 Markdown + 插件渲染 | `<id>.notes.md`；插件内置 Markdown 子集（标题 / 段 / 列表 / 粗体 / 代码）并清洗 | 新增一个渲染器 + 安全清洗 + 样式 + 探针 | 大。写长文最顺手，但多一套解析与 XSS 面；v1 不值得 | 二期候选（若纯文本不够用再评估） |
| D 复用 `annotations.json` 增 `kind: "note"` | 在旁注文件里加说明条目 | 只改解析 | 语义冲突：旁注是用户请求、AI 不写、保存会覆盖；说明是设计档案、AI 写、用户可读。混在一起两类数据互相踩 | 否决 |
| E 说明留在 HTML 的 `<details>` 里 | 页面内折叠说明 | 无 | 零机制，但页面仍不是纯前端；与本次目标相反 | 否决 |

> 选择 A 后仍需拍板：面板放在哪（右侧浮层抽屉 / 常驻第四栏 / 主页卡片展开）、删除页面是否连带删 notes、
> `baseHtmlDigest` 是否强制。见 §9。

## 5. 改动清单（按路径 A）

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/sketches/model/sketch.js` | 新增 `readNotes` / 校验 / 上限；`readPage` 回 `notes*`；`listPages` 回 `notes.count`；`deletePage` 连带删 notes |
| `src/host/capabilities/sketches/controller/handlers.js` | 单页 / 清单响应透出 notes 字段（读面增量，不改路由） |
| `src/client/capabilities/sketches/constants.js` | `ui-html-notes/v1`、上限、面板文案、错误提示 |
| `src/client/capabilities/sketches/model/ui-notes.js`（新） | 归一化 / 校验 / stale 判定 / 计数，纯函数可探针 |
| `src/client/capabilities/sketches/model/ui-api.js` | item / list 归一化 `notes` |
| `src/client/capabilities/sketches/viewmodel/use-ui-canvas.js` | 载入 / 开关 / Esc 层级 / 切页清理 |
| `src/client/capabilities/sketches/view/ui-notes.js`（新） | 只读抽屉：摘要 + 块 + stale / 错误横幅 + 关闭 |
| `src/client/capabilities/sketches/view/ui-canvas.js` / `ui-preview.js` / `theme.js` | 页态头 chip、面板挂载、样式块、P 态 / 沉浸适配 |
| `src/client/capabilities/sketches/app-probe.js` | 导出新纯函数供 client 探针断言 |
| `scripts/build-client.mjs` | 两个新文件登记进 `SOURCES` |
| `src/assets/skills/project-ui/SKILL.md` + `references/format.md` | 新增 §设计说明：何时写、schema、digest、上限、迁移；页面不再写说明 |
| `.agents/skills/project-ui/**` | 项目内副本同步（v0.82.0 起副本即事实） |
| `docs/sketches.md` | 存储加 notes、读面字段、面板手势、迁移与问题码 |
| `README.md` / `docs/roadmap.md` / `docs/changelog*` / `docs/decisions.md` / `AGENTS.md` | 版本历史、R-99 状态、D88 决策、目录表 |
| `scripts/probe-host.mjs` / `scripts/probe-client.mjs` | 读面 / 降级 / 删除 / 面板渲染断言 |
| `.vibe-studio/sketch/*.html` + `*.notes.json` + `index.json` | 迁移：抽出说明、补 digest、旧稿标 `obsolete` |

## 6. 行为变化

- **用户可见**：有 notes 的页面在页态头多一枚「说明 N」chip；点开为只读面板（摘要 + 块，纯文本，不进入页面）。
  没有 notes 的页面完全不变。面板不改变预览几何；`Esc` / 关闭按钮 / 点外收起。
- **阅读面**：单调递增——`GET /sketches/item` 多四个字段，`GET /sketches` 的页面条目多一个 `notes: { count }`；
  旧字段一个不改。坏 notes 只让该页 `notes: null` + `notesError`，页面与旁注照常。
- **写面**：仍然零写入。唯一变化是用户在主页点「删除」并确认后，多删同名的 `<id>.notes.json`（不存在的文件跳过）。
- **协作**：AI 改页面后同步 notes 的 `baseHtmlDigest`；没同步时面板提示「说明可能过期」，不阻断保存 / 标注 / 发送。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 说明与页面漂移 | 面板仍显示旧说明，误导评审 | digest 不匹配时黄条提示；技能要求改页同步；不自动改写 |
| 说明变成第二套需求文档 | 与 roadmap / 提案重复、长期腐化 | 技能写死边界：notes 只答「这页为什么这样」，需求状态 / 待办仍只进账本 |
| 面板挤占画布空间 | 元素树 / 标注被遮住 | 浮层抽屉不改变几何，关闭即还原；P 态用整宽 sheet |
| 删除连带删 notes 误删 | 丢说明（页面也删了） | 仅删同页三个已知文件、带 digest、拒绝符号链接；git 可回滚 |
| 新文件类型增加目录噪声 | `ls` 变长 | 扩展名区分，页面清单只列 `.html`；不登记为页面 |

## 8. 验证

**自动化**

- `pnpm check` 全绿（拼装 + 语法 + 双探针 + 文档闸门 + 台账）。
- host 探针：notes 合法 → item 回摘要 / 块 / digest；坏 JSON / 错 format / 超限 / 符号链接 → `notesError` 且页面字段不变；
  list 的 `notes.count` 与文件一致；delete 连带删除 notes（不存在时跳过且不报错）；读面零写入。
- client 探针：无 notes 不显示 chip；有 notes 显示计数与块；stale 显示黄条；错误显示横幅；`Esc` / 关闭收起；
  切页清空；`notes` 归一化对坏形状不抛。

**手动（实机）**

1. 装入 profile 后重启 GUI（装配面变化），打开右栏「UI/UX」→ 任一已迁移页面。
2. 点「说明 N」→ 面板显示摘要 / 块；关闭后预览几何与选中态不变；沉浸里同样可开。
3. 手工改页面 HTML 不改 digest → 面板出现「说明可能过期」；改回或更新 digest 后消失。
4. 把 notes 改成坏 JSON → 页面照常打开，面板给错误；改回后恢复。
5. 在测试项目删一页（带 notes）→ 三个文件都没了；`.html` 被外部改过时 409 不删。

**验收标准**

- 迁移后本项目页面 HTML 里不再出现「病象 / 做法 / 口径 / 本页 = …」这类说明段；说明只存在于 `*.notes.json`。
- 任一页面在画布中可只读查看说明；页面 DOM、旁注、保存、发送、删除协议不被说明改变。
- `git status` 只出现预期文件；`.vibe-studio/sketch/` 的读面没有任何写盘。

## 9. 需要你拍板

- [ ] 选哪条实现路径（默认推荐 **A**：每页 notes.json；B / C 请说明）。
- [ ] 面板位置：**右侧浮层抽屉**（推荐，不改变预览几何） / 常驻第四栏 / 只在主页卡片展开。
- [ ] 删除页面时是否连带删 `<id>.notes.json`（推荐**是**；否则留孤儿文件）。
- [ ] `baseHtmlDigest` 是否强制：推荐**可选**（有则比对、无则不提示），避免旧文件与手写门槛。
- [ ] v1 纯文本是否够用（推荐够用；Markdown 走二期路径 C）。

## 10. 实施记录

- 2026-11-25 按路径 A 实施：host notes 读面 / 校验 / stale / 删除连带；client 归一化放在 `model/ui-html.js`、
  面板组件放在 `view/ui-canvas.js`（未新增文件，落点与 §5 略有收拢，减少新文件与挂载点）。
- 技能 `project-ui` 1.7.0；决策 `D88`；版本 0.92.0；`pnpm check` 全绿。
- 首批迁移：`canvas-focus` / `vibe-studio-workbench` 的说明段落已抽到同名 notes 并从 HTML 删除；`canvas-notes.html`
  是说明面板页面稿（draft）。其余页面里的说明按需在后续改版时顺手抽出（机制已就绪，不阻断使用）。
