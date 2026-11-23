---
status: done
created: 2026-11-23
approved: 2026-11-23
scope: src/host/capabilities/sketches, src/client/capabilities/sketches, src/assets/skills/project-ui, docs
requires: R-92
summary: UI/UX 页面主页按「页面入口 → 子页」分级，项目内 sketch/index.json 声明父子关系，插件只读并渲染目录树
issue: 主页把所有页面平铺并按更新时间排序，看不出工作台入口与待办管理等页面之间的从属关系
---

# 0091 UI/UX 页面目录按入口分级

> 关联需求：[R-92](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md) ·
> 现有契约：[sketches.md](../sketches.md) · 相关决策：[D46](../decisions.md) / [D58](../decisions.md)

## 1. 背景与问题

**用户原话**：「示意图的目录是有分级的，分级按照页面入口划分，比如当前项目，左栏的工作台入口是一级图、
工作台下属的待办管理就是二级图，以此类推。」

**现状。** UI/UX 右栏 tab 的主页把项目内全部 `.vibe-studio/sketch/<kebab>.html` 平铺成卡片，
按 `updatedAt` 倒序（`src/host/capabilities/sketches/model/sketch.js:335-373`；
`src/client/capabilities/sketches/view/ui-home.js:212-223`）。清单条目只有
`id / title / updatedAt / htmlDigest / htmlBytes / invalid / annotations`，没有「谁是谁的上级」。

**关系目前只藏在文件名里。** 本仓页面大体遵循 `<入口>--<子页>.html`
（如 `vibe-studio-workbench.html` 与 `vibe-studio-workbench--todos.html`），但 `--` 在现有文档里
是**状态页 / 弹层**的命名约定，不是机器可读的层级契约（[sketches.md:45-46](../sketches.md)；
`src/assets/skills/project-ui/references/format.md:21-22`）。于是：

- 主页上看不出「待办管理」属于「工作台」，也看不出哪些是入口、哪些是弹层 / 状态；
- 从名字推不出 `vibe-studio-worktree-task.html` 属于哪个入口（它由待办打开，但 id 不以 workbench 开头）；
- 页面一多，按更新时间排序的一列卡片会把同一入口的页面冲散。

**本轮不改文件存储契约。** `id = 文件名`、旁注 `page`、`htmlDigest` 与删除协议都是既有跨半身契约
（`sketch.js:53-57` / `:285-290` / `:549-579`）；要补的是**目录这份展示数据的唯一事实源**，
而不是把页面搬进子目录。

## 2. 目标与非目标

### 2.1 目标

1. **主页按入口分级**：一级 = 页面入口（如「工作台」），二级 / 三级 = 它下面的子页 / 状态页；
   同一份目录在主页渲染成可折叠的树，入口页仍然是可点开的一页。
2. **层级由项目自己声明**：新增 `.vibe-studio/sketch/index.json`（`ui-html-index/v1`），
   用 `parents` 扁平映射声明「子页 id → 父页 id」；AI / 用户写，插件**只读**。
3. **读面增量、不新增路由**：`GET /sketches` 在原清单上多返回 `parents` 与 `indexError`
   （与 `annotationsError` 同一降级口径），client 用同一份清单建树。
4. **页态能看出位置**：页态顶栏把标题渲染成「父级 / 当前页」，父级可点回；不改保存 / 检查更新 / 发送。
5. **新建页面时把目录写对**：主页「新建页面」指令与 `project-ui` 技能都要求「入口页 = `<entry>.html`；
   子页 = `<entry>--<sub>.html`，并在 `index.json` 的 `parents` 里登记」。
6. **缺文件 / 坏文件不阻断**：没有 `index.json` → 完全退回今天的平铺清单；
   坏 JSON / 超上限 → 页面照常列出 + 一条非阻断提示（INV-3）。
7. **已有页面零迁移**：不在 `index.json` 里的页面按一级页显示，不隐藏、不报错。

### 2.2 非目标

- **不做面板内拖动 / 改父级 / 排序编辑**：那会给 INV-5 再加一个写入口；v1 的层级只由 AI 写 `index.json`。
- **不移动 / 重命名 `.html`**，不改页面 id、旁注 `page`、两个 digest、`data-vs-nav` 语义。
- **不做页面流程图 / 状态机**：`data-vs-nav` 仍只是「点了应跳到哪页」的说明，不拿来推父子。
- **不做自动迁移 / 自动生成目录**：插件不写 `index.json`；项目内 AI 按 `project-ui` 技能登记。
- **不记忆折叠状态**：与画布聚焦一样只在当前 tab 会话内，重开回默认展开。
- **`@` 页面检索不按层级过滤**：仍列全部其他页面；本轮只改目录展示，检索分组后置。
- **不改删除协议**：删页面仍然只删 `<id>.html` + 同名旁注，`index.json` 里的悬空条目由客户端忽略、AI 下次清理。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 是（弱） | 目录契约只在 `index.json` 一处；host 只做 envelope（format / parents 形状 / 体积），建树、环检测、排序只在 client 一个纯函数里；文档与技能只是投影。 |
| INV-2 双半身单向契约 | 是 | client 只经既有 `GET /sketches` 读 `parents` / `indexError`，不碰文件系统；host 只用 `node:fs`。 |
| INV-3 永不 crash boot | 是 | 缺文件 = 空目录；坏 JSON / 超限 / 符号链接 = `indexError` + 空 `parents`；页面清单照常返回。 |
| INV-4 零外部运行时依赖 | 否 | 只用 `node:` 内置与已有 client 代码；`lib/` 仍自包含。 |
| INV-5 副作用只在用户点击后 | 否（不新增写面） | `index.json` 由项目内 AI / 用户写，插件只读；保存旁注与删除页面协议不变。 |
| INV-6 长任务不阻塞 | 否 | 只多读一个 ≤64KB 的文件，不开 job。 |
| INV-7 面板与工具共用 operation 层 | 否 | 只改读面字段；写操作仍是原有两条。 |
| INV-8 文档与代码同变更 | 是 | 同变更更新 `docs/sketches.md`、`structure.md`、`AGENTS.md`、`decisions.md`、技能文本、探针与版本记录。 |
| INV-9 先提案后代码 | 是 | 本提案即产物；`R-92` 已登记，等你选路。 |
| 红线 R-A ~ R-J | 无 | 不新增依赖、不自行重启、不把需求状态写进 README。 |

## 4. 实现路径调研（≥ 2 条，先问用户选哪条）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A 文件名约定** | 从 id 的最后一个 `--` 推父页（父 id 必须在清单里）；`uiPageTreeOf` 只在 client。 | client model / view + 技能；host 零改动。 | 零新文件、零迁移；但只能表达「名字里带父 id」的关系——`worktree-task` 归不到工作台，`--empty` / `--wide` 与子页同义，改名即改层级，也没有排序。 | 不推荐（只可作兜底） |
| **B 页面 `<meta>` 自述** | 每页 `<head>` 写 `<meta name="vibe-ui-parent" content="<父 id>">`，可选 `vibe-ui-order`；host 的 `listPages` 像读 `<title>` 一样读 meta，返回 `parent / order`。 | host model + client model / view + 技能 / 文档；无新文件。 | 层级跟着页面走，删除页面即删关系；但改父级要重写 HTML → `htmlDigest` 变，已有旁注的 `baseHtmlDigest` 全部变旧，用户要逐页「检查更新 → 重新载入」（可能丢本地草稿）。 | 备选 |
| **C 项目级 `index.json`**（推荐） | `.vibe-studio/sketch/index.json` 用 `parents` 扁平映射声明父子；未登记 = 一级页。`GET /sketches` 增量返回 `parents` + `indexError`；client 建树。 | host model（只读一个文件）+ client model / viewmodel / view + 技能 / 文档 / 探针 / 台账；不动 `.html`、旁注、删除、发送。 | 多一个 AI 维护的文件；删页后清单留一条悬空 `parents`（客户端忽略，AI 下次清）；AI 忘记登记时页面落成一级页（可见、不隐藏），不会整页打不开。 | **推荐** |
| **D 真实子目录** | `.vibe-studio/sketch/<入口>/<子页>.html`，host 递归扫；id 变相对路径，或保留叶子 id + 路径查找。 | host 读面 / 路径契约 / 旁注 / 删除 / client / 迁移 / 探针 / 文档，全部要动。 | 破坏 id 稳定性与旁注 `page` 校验；新增递归 / 符号链接 / 同名叶子边界；迁移会撞旁注 digest；收益只是「文件系统也长成树」，而面板已经能表达树。 | 不推荐 v1；如果你要的是「磁盘目录也必须分级」，它是唯一字面满足的路径，需单独一轮 |

> **不采用 `data-vs-nav` 推导**：导航是双向图（现有 `rightbar-ui.html` 与 `rightbar-ui--wide.html` 互跳），
> 同一页也可能被多个入口跳到，无法唯一确定父子；它继续只作「点了应跳到哪页」的说明。

**推荐 C 的理由**：唯一事实源放在项目里、AI 可写；插件保持只读；页面 / 旁注 / 删除 / 发送零改动；
缺文件时完全退回今天的行为。A 的零成本只够做兜底，表达不了「任务详情属于工作台」这类关系；
B 会让所有既有旁注各撞一次 digest；D 的迁移代价与「面板要分级」的收益不成比例。

## 5. 改动清单（按路径 C）

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/sketches/model/sketch.js` | 新增 `INDEX_FILE` / `INDEX_FORMAT` / `MAX_INDEX_BYTES`；`readIndex()` 只读（符号链接拒绝、坏 JSON / 超限给 `indexError`，不抛）；`listPages()` 响应加 `parents` / `indexError`。 |
| `src/host/capabilities/sketches/controller/handlers.js` | 清单 handler 原样透传新增字段；路由与错误码表不变。 |
| `src/client/capabilities/sketches/model/ui-api.js` | `normalizeUiPageList` 归一 `parents` / `indexError`（坏字段回落空，不抛）。 |
| `src/client/capabilities/sketches/model/page-tree.js`（新） | 纯函数 `uiPageTreeOf(pages, parents)`、`uiPageTrailOf(id, parents)`：未知父 / 自环 / 环 → 该边忽略、页面按一级；深度上限 8；同级按 `title`（`localeCompare('zh')`）+ id 稳定排序。 |
| `src/client/capabilities/sketches/viewmodel/use-ui-panel.js` | 由清单派生树与当前页父级链；`collapsedGroups` + `toggleGroup`（内存态，重载不丢）。 |
| `src/client/capabilities/sketches/view/ui-home.js` | 主页渲染树：入口页卡 + 折叠箭头 + 子页数；子页缩进复用卡片；`indexError` 非阻断提示；删除入口页的确认条提示「其子页会变成一级页」。 |
| `src/client/capabilities/sketches/view/ui-canvas.js` | 页态标题改「父级 / 当前页」，父级可点回；无父级时与今天一致。 |
| `src/client/capabilities/sketches/view/theme.js` | 树缩进 / 引导线 / 折叠箭头 / 面包屑省略号；仍只用 `vibe-ui-*` + 宿主令牌。 |
| `src/client/capabilities/sketches/constants.js` | 目录提示、折叠文案、新建页面指令（入口 / 子页 / index.json）。 |
| `scripts/build-client.mjs` | `SOURCES` 登记 `page-tree.js`；重拼 `lib/client.js`。 |
| `scripts/probe-host.mjs` | 断言：有 / 无 / 坏 / 超限 / 符号链接 `index.json` → `parents` / `indexError`，页面清单不受影响。 |
| `scripts/probe-client.mjs` | 断言：树纯函数（父子 / 未知父 / 环 / 深度 / 排序）、主页分组 / 折叠 / 删除 / 坏目录提示、页态面包屑。 |
| `src/assets/skills/project-ui/SKILL.md` + `references/format.md` | 登记 `index.json` 契约与命名规则；写明「入口页不登记、子页登记、父 id 必须存在、删页后顺手清悬空条目」。 |
| `docs/sketches.md` | §2 存储 + `index.json`；§5 主页树与面包屑；§6 协作回路加「AI 同步目录」；§7 坏目录降级；§8 非目标补「不做面板内改层级」。 |
| `docs/structure.md` | §2 client sketches model 加 `page-tree`（纯函数）；host model 补 `index.json` 只读。 |
| `AGENTS.md` | `.vibe-studio/` 行补 `sketch/index.json`（AI 写、插件只读）；注意这份文档已到体量预算，改动要等量删字。 |
| `docs/decisions.md` | 追加一条决策：目录分级 = 项目级 `index.json` + 读面增量 + 插件只读；记路径 C 与理由。 |
| `docs/modules/units/*.json` | 更新 host model / client model / viewmodel / view 单元的 `whenToUse` / `exports` / `keywords` / `updatedIn`；新文件按台账规则登记。 |
| `.vibe-studio/sketch/index.json`（本仓数据） | 用实现时的实际页面补一份目录（工作台入口下挂待办 / 弹层 / 任务详情等），作为自举样例。 |
| `README.md` / `docs/changelog/pending-*.md` / `docs/roadmap.md` / `docs/changes/README.md` | 版本历史与需求状态按合并点 / 分支纪律更新（本提案只登记 R-92 与索引行）。 |

## 6. 行为变化

### 6.1 目录契约 `ui-html-index/v1`

```jsonc
{
  "format": "ui-html-index/v1",
  "updatedAt": "2026-11-23T00:00:00.000Z",   // 可选，AI 写；插件不改
  "parents": {
    "vibe-studio-workbench--todos": "vibe-studio-workbench",
    "vibe-studio-workbench--project": "vibe-studio-workbench",
    "vibe-studio-worktree-task": "vibe-studio-workbench"
  }
}
```

- 只认 `parents`：key = 子页 id，value = 父页 id，都是 kebab-case；**没有登记的就是一级页**。
- 文件 ≤ 64KB；缺文件 = 空映射；坏 JSON / 错 format / `parents` 不是对象 / 超限 → `indexError` + 空映射。
- 单条边不合法（非 kebab / 自环 / 未知父 / 成环 / 深度 > 8）→ 只丢这一条，页面按一级显示；不因一条坏边丢掉整份目录。
- 删除页面不删 `parents` 条目；悬空条目被忽略，AI 下次改目录时顺手清。

### 6.2 主页（用户可见）

- 有子页的入口页显示为分组头：标题 / id / 子页数 / 折叠箭头 / 待处理数 / 时间 / 删除；点主体打开入口页，点箭头只折叠。
- 子页缩进显示，层级越深缩进越多；每行仍可打开、可两步删除；默认全展开，折叠只在当前 tab 内存。
- 没有子页的页面仍按今天的单卡显示（小项目看起来与现在一致）。
- 删除有子页的入口页时，确认条补一句「其 N 个子页会变成一级页」；删除协议不变。
- 目录读不了时，列表上方一条非阻断提示（例如「目录清单读不了：…；页面按一级平铺」），页面照常可用。
- 项目头计数仍是「N 个页面 · M 条待处理」；不新增易变数字。

### 6.3 页态（用户可见）

- 有父级时，标题显示 `父级标题 / 当前标题`；父级是可点按钮（打开父页），当前页是纯文本；
  没有父级时与今天一致。
- 保存 / 检查更新 / 重新载入 / 发送给会话完全不变；`data-vs-nav` 仍只是页面里的说明。

### 6.4 读面（工具可见）

`GET /sketches?projectPath=…` 原 `pages` 不变，新增：

```jsonc
{
  "pages": [ /* 原字段不变 */ ],
  "parents": { "<子页 id>": "<父页 id>" },
  "indexError": null   // 或 { code, message }
}
```

不新增路由，不返回 `index.json` 原文；host 只做 envelope 与体积，树形 / 环检测在 client。

## 7. 风险与回滚

| 风险 | 影响 | 回滚 / 缓解 |
|---|---|---|
| `index.json` 与磁盘漂移（删页后留条目、改 id 后留旧键） | 目录里出现无效条目 | 客户端忽略；不隐藏任何页面；AI 改目录时顺手清；不做自动写。 |
| AI 忘记登记 | 新页落成一级页 | 技能与新建指令都写明；主页可见，用户能发现；不影响打开 / 标注。 |
| 坏 JSON / 超限 / 符号链接 | 目录读不了 | `indexError` + 空 `parents`，完全退回今天的平铺；页面清单照常。 |
| 排序不符合预期 | 同级顺序与直觉不同 | v1 固定 `title` + id 稳定排序；手工排序留作后续 `order` 字段，不在本轮扩。 |
| 根页被删导致子页「升一级」 | 结构看起来变了 | 删除确认条明确提示；页面文件都还在，不丢数据。 |
| 读面字段增加影响旧 client | 旧 client 忽略未知字段 | 纯增量；host 探针断言旧字段不变。 |

**回滚**：删掉 `index.json` 即回到今天的平铺目录；代码回滚只涉及读面字段与视图，不动页面 / 旁注 / 删除数据。

## 8. 验证

### 8.1 自动化

```bash
pnpm check
# 预期：build-client / 双探针 / check-docs / build-modules --check / eval-modules 全绿
```

- host 探针：缺 `index.json`、合法 `parents`、坏 JSON、错 format、超 64KB、符号链接六种情形；
  断言 `pages` 与今天一致，`parents` / `indexError` 只增不减。
- client 探针：树纯函数（父子 / 未知父 / 自环 / 成环 / 深度上限 / 排序）；主页渲染（入口分组、子页缩进、
  折叠、子页数、坏目录提示、两步删除）；页态面包屑（父级可点、无父级与今天一致）。
- 文档闸门：`docs/changes/README.md` 索引行与 frontmatter 状态一致；`roadmap` 体量不超预算。

### 8.2 实机

1. 在本仓 `.vibe-studio/sketch/index.json` 写入示例目录，打开会话头部「UI/UX」；
2. 主页应看到「工作台」入口下挂待办 / 项目详情 / 任务详情等子页；点入口进页、点箭头折叠、点子页进子页；
3. 子页页态顶栏应显示「工作台 / 待办」，点「工作台」回到入口页；
4. 删除一张测试子页：两步确认、刷新后该页消失；目录里的悬空条目不影响其它页面；
5. 把 `index.json` 改成坏 JSON 后刷新：页面仍全部列出，主页出现非阻断提示；删掉文件即完全回到今天的平铺。

**验收标准**：所有 `.html` 页面在主页**恰好出现一次**；树形与 `index.json` 的 `parents` 一致；
保存旁注 / 检查更新 / 删除 / 发送给会话的行为与今天逐项相同；缺 / 坏目录时页面不消失、不报错。

## 9. 需要你拍板

- [ ] **选哪条数据形态**：C（推荐，项目级 `index.json`）/ B（每页 `<meta>`）/ A（文件名约定）/ D（真实子目录）。
- [ ] **页态面包屑**：做（推荐，父级可点）/ 不做（只改主页）。
- [ ] **折叠**：入口分组可折叠、默认展开（推荐）/ 一律展开不折叠。
- [ ] **删页后的目录条目**：插件不写、客户端忽略、AI 下次清（推荐）/ 让插件在删除时顺手删条目（要扩 INV-5，不推荐）。
- [ ] **排序**：v1 用 `title` + id 稳定排序（推荐）/ 本轮就加 `order` 字段。

## 10. 实施记录

- 2026-11-23 按路径 C 实施（v0.83.0）：
  - host：`sketch.js` 增加 `index.json` 只读解析与 `parents` / `indexError` 读面增量；缺 / 坏 / 超限 / 符号链接降级，
    页面清单不受影响；删除仍不写目录。
  - client：`ui-api` 归一 `parents` / `indexError`；新增 `model/page-tree.js`（父子 / 未知父 / 环 / 深度 / 折叠行 / 祖先链）；
    `use-ui-panel` 派生树与折叠态；`ui-home` 入口分组、子页缩进、折叠箭头、子页数、坏目录提示、删入口页提示；
    `ui-canvas` 页态面包屑；`theme` / `constants` 同步。
  - 内容资产：`project-ui` 升 1.1.0（index.json 契约与命名 / 登记规则），本仓副本同步；本仓 `sketch/index.json` 作为自举样例。
  - 文档：`docs/sketches.md` / `structure.md` / `AGENTS.md` / `decisions.md` D79 / 台账单元；README 与 changelog 由集成脚本落版本。
  - 断言：host 覆盖缺 / 合法 / 坏边 / 坏 JSON / 错 format / 超限 / 符号链接；client 覆盖树纯函数、主页目录树、
    折叠、坏目录提示、面包屑。
  - 偏差：无（按提案 C；排序按 title + id；删页不写 index.json）。