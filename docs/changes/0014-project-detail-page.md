---
status: done            # draft | approved | done | rejected
created: 2026-11-05
approved: 2026-11-05    # 用户当轮指定「接着做项目详情页吧」，按 AGENTS.md §2 第 9 条豁免项直接实施
scope: src/client/model, src/client/viewmodel, src/client/view, src/client/app.js, scripts/probe-client.mjs
requires: R-12
issue: 主页项目卡只能看不能点；项目的 manifest 元信息与「还缺哪些文件」没有只读查看入口。
---

# 0014 项目详情子页（R-12）

> 关联需求：[R-12](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 产品愿景：[product-vision.md](../product-vision.md) §2.3（本阶段只做元信息，结构 / 流程可视化后置）

## 1. 背景与问题

v0.5.0 起主页看板能列出项目卡，v0.7.1 起创建 / 纳管的项目也会以「最近」标记出现；但卡片是**死的信息块**：

- 想看一个项目的 manifest 元信息（显示名 / 模板 / 技能 / git / 创建时间）只能去命令行读 `vibe-studio.json`；
- 想知道「这个项目按模板还缺哪些文件」只能去纳管子页重新扫一遍，详情信息被当作纳管流程的一部分；
- 项目在扫描目录之外（最近项目缓存）时，连候选列表都没有，更没有查看入口。

产品愿景从第一天就把「项目详情子页」列为四页之一（[product-vision.md](../product-vision.md) §2.3），
roadmap 登记为 R-12：**现在做元信息；结构 / 流程可视化后置（候选）**。本提案只补这个读面。

## 2. 目标与非目标

- **目标**：
  - 点主页项目卡进入**项目详情子页**（面板内的第四个子页，左栏仍只有一个入口）；
  - 展示 manifest 元信息（id / 显示名 / 模板 / 绝对路径 / 状态 / 创建时间 / 技能 / git 与 hook）；
  - 展示 **只读** 补齐差异预览（复用 host 既有的 adopt 差异计划：将补齐 / 已有跳过、文件树、manifest 与 git 动作、计划摘要、警告）；
  - 一条动作入口：「去纳管子页补齐」——只预填路径并切页，真正的预览与写盘仍由纳管子页承担；
  - 读取失败 / plan 不可用时降级成可读的错误 / 警告，不白屏。
- **非目标**（明确不做）：
  - 不做结构可视化、模块文档、运行流程可视化（候选，后续另开提案）；
  - 不做「最近一次检查结果」——当前没有 check 引擎与检查缓存，不凭空造状态；
  - 不新增路由、不改 host 数据面、不改 manifest 形状；
  - 不在详情页上直接写盘（写盘只发生在纳管子页的「确认补齐」，INV-5）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 详情页只展示 host `GET /project?path=` 的结论（manifest + adopt 计划）；client 不判「哪些文件要补」 |
| INV-2 双半身单向契约 | 否 | client 只经既有只读路由取数；host 无改动、无新 import |
| INV-3 永不 crash boot | 否 | 读取失败 → ErrorBox + 重试；plan=null → 展示 host 的 warning；不新增抛错路径 |
| INV-4 零外部运行时依赖 | 否 | 零新增依赖；仍由 `scripts/build-client.mjs` 拼装 `lib/client.js` |
| INV-5 副作用只在用户点击后 | 否 | 详情页**只读**（只发 GET）；写盘动作留在纳管子页的确认补齐，跳转只预填路径 |
| INV-6 长任务不阻塞 | 否 | 详情读取是同步短请求，不涉及 job / 日志 |
| INV-7 面板与工具共用 operation 层 | 否 | 复用既有 project operation（未来 project_init 的 check 也走同一层） |
| INV-8 文档与代码同变更 | 是 | README / roadmap / mainline / structure / product-vision / AGENTS 同变更更新；client 探针 82 → 90 项 |
| INV-9 先提案后代码 | 是 | 本提案即记录；用户当轮明确指定该需求（豁免项），按前几页惯例直接实施并在实施记录里回填 |
| 红线 R-A ~ R-J | 无 | 不复制规则（R-A）、不在 client 跑子进程 / 读文件（R-B）、不引依赖（R-C）、不静默写（R-D）、不堆入口（R-E） |

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐，已采用）** | 复用既有只读 `GET /project?path=`（与纳管预览同一条）：client 新增 `model/project-detail.js`（归一化 + 状态口径）、`viewmodel/use-project-detail.js`（path 变化自动拉取）、`view/detail-panel.js`（元信息 + 差异预览）；卡片可点，`app.js` 加 `PAGE_DETAIL` 页面分支 | client 4 个文件 + 样式 + 探针 + 文档；host 零改动、路由仍 5 条 | 详情页与纳管预览共用一份计划口径，不会漂移；代价是详情页要等一次 adopt 计划生成（只读） | **采用**：符合 D16 / D20 的「读面增量、不新增端点」路线，也避免两套差异口径 |
| B | 新增 host 详情聚合端点（如 `GET /detail`）或在 `projects` 里给每个项目塞 manifest / 差异 | host controller / model + 路由表 + 探针一倍；client 少一次请求 | 多一条契约面与一套测试；信息与 `project` 重复；未来 `project_init` 还要再对齐 | 不推荐：为「少一次请求」扩大契约面，违背「路由集合保持 5 条」的既有取舍 |
| C | 详情页直接读 manifest + 在 client 计算缺失文件（对比模板清单） | client 新读面逻辑；host 无改动 | 违反 INV-1：把「哪些文件要补」的第二份实现放进面板；模板 / skills 变更后必然漂移 | 不推荐：红线 R-A |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/model/project-detail.js`（新增） | `normalizeProjectDetail` / `fetchProjectDetail`（从 `adopt-form.js` 迁出并扩展 manifest 字段）、`detailStateOf`、`normalizeDetailManifest`、`manifestGitTextOf`、`templateTextOf` |
| `src/client/model/adopt-form.js` | 移出详情归一化函数，只留纳管表单（职责单一） |
| `src/client/model/constants.js` | 新增 `PAGE_DETAIL = 'detail'` |
| `src/client/viewmodel/use-project-detail.js`（新增） | 详情读取状态机：idle → loading → ready / error，支持 refresh；path 变化重新拉取 |
| `src/client/view/detail-panel.js`（新增） | 详情子页：头部（返回 / 刷新）、元信息摘要、只读差异预览、计划不可用 / 读取失败降级、转纳管入口 |
| `src/client/view/components.js` | ProjectCard 整卡可点（`data-vibe-project`、role=button、Enter / 空格），发「打开该项目」意图 |
| `src/client/view/dashboard-panel.js` | 把 `onOpen` 传给卡片 |
| `src/client/view/theme.js` | 卡片 hover / focus-visible 样式（DSH 令牌，无写死颜色） |
| `src/client/app.js` | 接入 `useProjectDetail` + `PAGE_DETAIL` 分支 + `openProject` / `goAdoptFor`；导出探针 internals |
| `scripts/build-client.mjs` | 登记 3 个新源文件（漏登记会构建失败） |
| `scripts/probe-client.mjs` | 新增第 21 节 8 项断言（Model / 点卡进详情 / 只读 / 刷新 / 转纳管 / 返回 / plan null / 读取失败重试）；82 → 90 |
| `lib/client.js` | 重新拼装（产物随源码提交） |
| 文档 | 本提案 + `docs/changes/README.md` + `docs/roadmap.md` + `docs/mainline.md`（D24）+ `docs/structure.md` + `docs/product-vision.md` + `README.md` + `AGENTS.md` + 版本 0.13.0 |

## 6. 行为变化

- 主页项目卡从「纯展示」变为**可点**（鼠标 + Enter / 空格），进入「项目详情」子页；卡片信息与布局不变。
- 详情子页展示：项目 id / 显示名 / 模板（label + id）/ 绝对路径 / 状态 / 创建时间 / 技能 / git（manifest 声明）/
  manifest schema，以及只读补齐差异（统计 + 文件树 + manifest / git 动作 + 计划摘要 + 警告）。
- 「刷新」重新只读拉取；「去纳管子页补齐」带路径进入纳管子页（只预填，不写盘）；「返回看板」回主页。
- 失败 / plan 不可用：显示错误框（含按 code 的提示）或 host 的 warning，元信息仍尽量可读。
- **无** host 行为变化：路由集合仍 5 条，`GET /project` 响应形状不变（详情页只是它的新消费者）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 详情页依赖 adopt 计划生成，目录在扫描目录之外时 plan=null | 只影响「补齐差异」区块，元信息照常显示（已由探针覆盖） | 无行为破坏；可后续为详情页补只读 plan 通道（另开提案） |
| 卡片改为可点后误触 | 只是进入只读详情页，不写盘、可一键返回 | 回滚 ProjectCard 的 onClick / role 即可 |
| 新源文件漏登记 / 产物未重建 | 构建器直接报错，不会静默丢文件 | `node scripts/build-client.mjs` 重建并提交（`--check` 兜底） |
| 详情页与纳管页口径漂移 | 两页都消费同一 `GET /project` 计划，天然同源 | 若未来分叉，统一回 operation / model 层 |

## 8. 验证

**自动化**（`pnpm check` 全绿）：

- `node scripts/build-client.mjs`：三个新源文件登记进 `SOURCES`，产物重建；
- `node scripts/probe-client.mjs`：90 项断言，第 21 节覆盖——Model 归一化 / 状态口径；点卡进详情只发 GET
  （无 `/run`）；元信息与差异预览可见；刷新再拉一次；转纳管预填路径且不写；返回看板；
  plan=null 展示 host warning；**切换项目后读取失败不卡 loading**（错误态 + 刷新 / 重试）且重试成功；
- `node scripts/probe-host.mjs`：54 项断言（host 零改动，应保持全绿）；
- `node scripts/check-docs.mjs`：文档配对 / 索引 / 链接 / 版本一致。

**手动**（需重启该 profile 的 GUI 后）：

1. 主页点任一项目卡 → 进入「项目详情」；标题与副标题显示显示名 / id；
2. 核对元信息与项目里的 `vibe-studio.json` 一致；「补齐差异」文件树只有 write / skip，无写盘；
3. 点「刷新」→ 重新读取；点「去纳管子页补齐」→ 纳管子页路径已填好；
4. 在最近项目（扫描目录之外）上点开详情 → 元信息仍可读，补齐差异显示 host 的 warning；
5. 断开 host（或停用插件）→ 详情页显示错误与重试，不白屏。

## 9. 需要你拍板

- [x] 选哪条实现路径：用户当轮「接着做项目详情页吧」→ 按 A（复用只读 `GET /project`，不新增路由）；
- [x] 详情页是否带写操作：否——写盘仍只在纳管子页的「确认补齐」（INV-5）；
- [x] 结构 / 流程可视化：后置候选，本版不做。

## 10. 实施记录

2026-11-05 按路径 A 实施为 **v0.13.0**：

- 新增 `model/project-detail.js`（详情归一化从 `adopt-form.js` 迁出并扩展 manifest 的 skills / git / createdAt / schema）、
  `viewmodel/use-project-detail.js`、`view/detail-panel.js`；`app.js` 增加 `PAGE_DETAIL` 分支与
  `openProject` / `goAdoptFor`；`ProjectCard` 整卡可点；`build-client.mjs` 登记 3 个新源文件。
- host **零改动**：路由仍 5 条，`GET /project` 形状不变；详情页是该读面的新消费者。
- 探针：client 82 → **90** 项（新增第 21 节 8 项），host 54 项不变；`pnpm check` 全绿。
- 独立复核（verifier）发现一处 P1：**切换项目后若详情请求失败，会因沿用上一个项目的 detail 而永久停在 loading**；
  已修——`useProjectDetail` 的 state 带上请求路径 `path`，路径变化即丢弃旧 detail / error，视图按
  `state.path === 当前路径` 判定数据归属；同时把卡片改为 `li > 原生 button`（恢复列表语义 + 原生键盘），
  并补了两条回归断言（同路径重开重新拉取、切换项目失败 → 错误态 + 重试）。计数仍为 90。
- 与提案的偏差：无（复核修复属同一能力的缺陷修正）。遗留：结构 / 流程可视化、最近一次检查结果
  （需要 check 能力）、`pnpm check` 在提交后默认比对空集（按 `--base HEAD~1` 复核）仍属工具改进候选。
