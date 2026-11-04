---
status: done            # 用户当轮指定实施，路径 B 记录在案；可回退
created: 2026-11-04
approved: 2026-11-04
scope: src/client, scripts, package.json, docs
requires: R-9
issue: 主页看板的「新建项目」只有说明，创建流程（填表 / 计划预览 / 执行日志）在面板里走不通
---

# 0004 创建子页（R-9）

> 关联需求：[R-9](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)

## 1. 背景与问题

v0.5.0 主页看板（R-8）落地后，面板能看见「被管理的项目」，但两个入口按钮只给说明提示：
创建 / 纳管的向导本体未做。产品愿景（[product-vision.md](../product-vision.md) §2.2）要求创建子页为
**填表 → 计划预览（只读）→ 用户确认 → 执行并逐行看日志**，其中：

- host 侧 `plan` / `apply` / `state` / `cancel` 路由与引擎 v0.4.0 已就绪（提案 0002），缺的是面板；
- 面板一旦出现第二页，就触发 [structure.md](../structure.md) §7 第 2.1 条的拆分条件
  （`src/client.js` 单文件过渡态 → `src/client/**` 或接构建链）；
- 现有 `scripts/probe-client.mjs` 只覆盖主页看板，创建流程无任何自动化保护。

## 2. 目标与非目标

- 目标：
  1. 主页「新建项目」进入创建子页；三阶段可走完：填表 → 计划预览 → 执行日志；
  2. 计划预览必须展示**目标目录、模板、文件树（写入 / 跳过）、manifest、git 动作、计划摘要**，
     确认后才发 `apply`，且 `apply` 带同一份 `planDigest` + `createdAt`（INV-5）；
  3. 任务走 `jobId` 轮询、逐行日志、可取消、终态可读（完成 / 失败 / 已取消）（INV-6）；
  4. 面板只提示必填项，格式 / 路径 / 目录占用等规则一律由引擎判定（INV-1）；
  5. client 源码按 MVVM 落层，产物仍为单个 classic script（`lib/client.js`）。
- 非目标：
  - 纳管子页（R-10）、会话交接（R-11）、项目详情（R-12）、`project_init` 工具（R-13）；
  - skills 选择（R-4 内容资产未落地，本期不传 `skills`，引擎按空数组写 manifest）；
  - 模板下拉：首版只有 `dsh-plugin`，表单不传 `template`，由引擎用默认值（不在面板复制模板清单）；
  - 打开目录 / IDE、自定义模板目录、多任务并行。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 是 | 面板只判「有没有填」（`formIssuesOf` 三条必填）；id 合法性、路径存在 / 越界、目标目录是否非空、模板与摘要全部由 host 判定；模板不传 → 用引擎默认值，客户端不维护模板清单。探针断言 `formIssuesOf` 只做必填。 |
| INV-2 双半身单向契约 | 是 | client 只经 `requestEnvelope` 调 5 条路由（`projects` / `run` / `state` / `cancel` 本期用到）；不读文件、不起进程、不 import 宿主包。 |
| INV-3 永不 crash boot | 是 | 缺 `slots` 静默降级；注册失败只 warn；所有网络 / 契约失败收敛成带 code 的 `StudioApiError`，UI 给错误态 + 重试；`apply` 装配 catch 全部异常。 |
| INV-4 零外部运行时依赖 | 是 | 拼装器 `scripts/build-client.mjs` 只用 `node:` 内置（`fs` / `path` / `crypto`），**不新增任何依赖**；产物 `lib/client.js` 自包含，`require('react')` 由宿主注入。 |
| INV-5 副作用只在用户点击后 | 是 | 只有「生成计划 / 确认执行」两个按钮发 `POST /run`；`plan` 只读零写入；`apply` 必须带 `planDigest` + `createdAt`（host 重算比对，不一致 `PLAN_STALE` → 回到填表）。 |
| INV-6 长任务不阻塞 | 是 | 任务走 `jobId` + `state?job=&since=` 增量轮询（700 ms）；client 日志保留最近 400 行（`appendLines`）；取消按钮 `POST /cancel` 并停止轮询（token 作废）。 |
| INV-7 面板与工具共用 operation 层 | 是（不改 host） | 面板只调既有 operation 层；本期不新增 host 参数形状，故没有第二套校验。 |
| INV-8 文档与代码同变更 | 是 | 同变更更新 README（版本历史 / 用法 / 结构）、`docs/{roadmap,mainline,structure,changes}`、`AGENTS.md`、`lib/README.md`。 |
| INV-9 先提案后代码 | 是 | 本提案即为其产物；R-9 已在 roadmap 登记，用户当轮指定「接着做 R9」（AGENTS.md §2 第 9 条豁免项）。 |
| INV-10 项目清单单一锚点 | 否 | 创建后写 `vibe-studio.json`；面板不回写本地缓存，不维护第二份清单。 |
| 红线 R-E 把业务逻辑堆进入口文件 | 是（已回避） | 入口只剩 `src/client/app.js`（页面切换 + 座位注册 + 导出），业务在 model / viewmodel / view；拼装器强制「源码清单必须登记」。 |
| 红线 R-I 跳过提案接构建链 | 是 | 本提案 §4 对比了三条路径；用户当轮指定实施，按路径 B 落地并记录可回退点。 |
| 其他红线 R-A ~ R-D、R-F ~ R-J、R-K | 否 | 未复制引擎规则、未在 client 读写文件 / 起进程、未引入依赖、未后台静默写盘、未同步等待、未两套校验、未只跑 `node --check`、未 kill / 重启 DSH、未在文档复述模板。 |

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| A：继续单文件 | 在 `src/client.js` 里追加创建子页（约 +450 行，总长 ~1100 行） | 只改 1 个文件 | 改动最小；但违反 structure.md §7 第 2.1 条的拆分触发条件与 R-E，第三页（纳管）会更糟 | 不推荐 |
| B：**拆分 + 零依赖拼装**（采纳） | `src/client/{model,viewmodel,view}/**` + `app.js`；`scripts/build-client.mjs` 按固定顺序拼成一个 classic script `lib/client.js`，`exports["./client"]` 改指产物 | 新增 13 个源文件 + 1 个脚本 + 产物；改 package.json / check-docs GENERATED / 探针 | 一次性结构迁移；拼装器要防「新文件漏登记」（已做成硬失败）；无新增依赖，产物路径与宿主加载方式不变 | **采纳**：满足 §3 分层与 D15，风险可控且可自动化验证 |
| C：接 Vite + TSX | `src/client/**` 迁 TSX，加 `vite.config.ts` / `tsconfig.json` / `wrap-client.mjs`，产物仍 `lib/client.js` | 新增 4 个配置文件 + 6~8 个 devDependencies；`pnpm install` 与构建步骤 | 类型检查与 HMR 的好处；但本期没有 JSX / TS 需求（全 `createElement`），增加依赖树与构建复杂度，与 INV-4「零外部依赖」精神相悖 | 推迟：需要 JSX / TS 时再换（结构已把它包在一层） |

> 选路说明：用户当轮指定「接着做 R9」并期望本轮看到可用结果。A 会违反结构触发条件，C 需要联网装依赖且本期无收益，故按 B 实施。
> **回退点**：若认为 B 的拼装层不可接受，只需把 `src/client/**` 的拼装顺序改为 Vite 入口（路径 C），`lib/client.js` 与探针接口不变。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/model/constants.js` | 新增：`PANEL_KEY` / `PANEL_ORDER` / `ROUTE_BASE` / 页面常量 / `apiUrl` |
| `src/client/model/envelope.js` | 新增：`StudioApiError`、统一信封解析 `requestEnvelope`、错误文案与提示分流 |
| `src/client/model/projects.js` | 从旧 `client.js` 迁入：项目清单归一化、状态文案、空态判定、`fetchProjects` |
| `src/client/model/plan-preview.js` | 新增：计划归一化、写入 / 跳过统计、文件树构造与拍平 |
| `src/client/model/create-form.js` | 新增：表单初始值 / 归一化、必填项、plan 入参、apply 入参（摘要 + createdAt） |
| `src/client/model/job.js` | 新增：任务状态归一化、终态判定、增量日志滚动窗口、run / state / cancel 请求 |
| `src/client/viewmodel/use-dashboard.js` | 从旧 `client.js` 迁入（改调 model 的 `fetchProjects`） |
| `src/client/viewmodel/use-create-wizard.js` | 新增：创建状态机（form → planning → preview → applying → done / failed / cancelled）、轮询、取消 |
| `src/client/view/theme.js` | 迁入并扩充样式（表单 / 摘要 / 文件树 / 日志 / 步骤条 / 按钮变体） |
| `src/client/view/components.js` | 迁入并扩充组件：Badge / PanelIcon / ProjectCard / EmptyState / Field / Toggle / PlanFileRows / LogPanel / NoticeBar / WarningBar / ErrorBox / Stepper |
| `src/client/view/dashboard-panel.js` | 主页看板改为纯展示（数据与动作由 `StudioPanel` 注入） |
| `src/client/view/create-panel.js` | 新增：创建子页三分块 + 完成 / 失败 / 已取消收尾 |
| `src/client/app.js` | 新增：`StudioPanel`（主页 ↔ 创建子页）、座位注册、契约导出、探针 `__internals` |
| `src/client.js` | **删除**（单文件过渡态退出，迁移完成） |
| `scripts/build-client.mjs` | 新增：拼装器（`SOURCES` 清单、源码覆盖校验、`--check`、产物 sha256） |
| `scripts/probe-client.mjs` | 重写扩充：43 项断言（含创建全流程渲染与取消） |
| `scripts/check-docs.mjs` | `GENERATED = ['lib/client.js']`（产物不参与文档配对） |
| `package.json` | v0.6.0；`exports["./client"]` → `./lib/client.js`；`scripts.build`；`check` 加拼装与 `node --check lib/client.js` |
| `lib/client.js` | 新增产物（随源码提交） |
| `lib/README.md` | 改写为「构建产物」说明与重建 / 校验方式 |
| `README.md` / `AGENTS.md` / `docs/{roadmap,mainline,structure,changes}/**` | 状态、结构、验收、版本历史与提案索引同步 |

## 6. 行为变化

- 主页「新建项目」不再给「尚未上线」提示，而是进入创建子页；「纳管已有项目」仍给说明（R-10）。
- 创建子页：填表 → 生成计划（只读）→ 计划预览 → 确认执行 → 逐行日志 → 完成态；失败与取消都有明确收尾。
- 创建成功后停在完成态（保留日志），点「回到看板」才回主页并刷新清单；不再自动跳走。
- 目标位置：配了 `config.projectParent` 时按「父目录 + 项目名称」预览、表单不再要求填父目录；没配时必须填绝对路径。
- 装配面：`exports["./client"]` 指向 `lib/client.js`（宿主加载路径变化，**需要重启该 profile 的 GUI**）。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 拼装产物与源码漂移（忘记重建） | 宿主跑旧 UI | `pnpm check` / `build-client.mjs --check` 直接失败；重建即可 |
| 新源文件漏登记 `SOURCES` | 该文件不进产物 | 构建器做「清单覆盖」硬校验，直接报错并列出漏登记文件 |
| 分层迁移引入 hook 顺序 / 组件引用错误 | 面板渲染异常 | 探针用假 React 渲染主页 + 创建全流程，覆盖 43 项断言；出问题可回退到 v0.5.0 单文件（revert 本次提交） |
| 宿主加载 `lib/client.js` 失败 | 左栏入口消失 | 产物格式与兄弟插件 `dsh-live-preview/lib/client.js` 同构；必要时把 `exports["./client"]` 临时指回 `src/client.js`（需同时恢复该文件） |
| 轮询在长任务下堆积请求 | UI 卡顿 / 重复请求 | 轮询按 token 作废、终态即停；日志 400 行滚动窗口（探针断言） |

## 8. 验证

自动化（本机已全部通过）：

```bash
pnpm check                          # 语法 + 拼装 + host 24 项 + client 43 项 + 文档闸门
node scripts/build-client.mjs --check   # 产物与源码一致
grep -rn "react" src/client/model/      # 应为空：Model 不碰 React
```

- 期望输出：`✔ host probe 通过：24 项断言`、`✔ client probe 通过：43 项断言`、`✔ 文档校验通过`。

实机（需要用户重启 desktop profile 的 GUI）：

1. 确认 profile 里本插件行有 `config.projectParent: <绝对路径>`；
2. 重启该 profile 的 GUI → 左栏「工作台」→「新建项目」；
3. 填项目名称 / 显示名称 → 生成计划：**目标目录要出现在预览里，且这一步不得在磁盘产生任何文件**；
4. 确认执行：日志逐行出现，结束后目标目录落 7 个文件 + `vibe-studio.json` + `git init` + `pre-commit` hook；
5. 回到看板：新项目卡片出现（状态「就绪」）；
6. 失败路径：用已存在的非空目录名再建一次 → `TARGET_EXISTS` 文案 + 「换一个项目名称」提示；
7. 取消路径：大目录下点「取消任务」→ 状态变「已取消」，不再产生新文件。

验收标准（可判定）：

- 第 3 步后 `find <parent>/<id> -type f` 为空（或目录不存在）；
- 第 4 步后 `git -C <target> log` 有首个提交、`.git/hooks/pre-commit` 可执行；
- 第 6 / 7 步现象与上面一致，且面板不白屏、按钮可继续点。

## 9. 需要你拍板

- [x] 实现路径：**B（拆分 + 零依赖拼装）**，理由见 §4；若要改走 A / C 请说。
- [ ] 模板：首版不传 `template`、由引擎默认 `dsh-plugin`（等 R-3 Obsidian 模板落地后再做下拉）。
- [ ] skills：等 R-4 内容资产落地后再加多选，本期写空数组。
- [ ] 入口文案：「工作台」是否改成「Vibe Studio」/「项目」——只改 `model/constants.js` 的 `panelLabel()` 一处。
- [ ] 主页「没配扫描目录」目前三处重复提示（meta 行 + 警告条 + 空态），是否收敛为只留空态引导。

## 10. 实施记录

（2026-11-04，用户当轮指定「接着做 R9」，按 AGENTS.md §2 第 9 条豁免项直接实施；路径 B 采纳）

- **结构迁移**：`src/client.js`（625 行，单文件）拆为 13 个源文件（model 6 / viewmodel 2 / view 4 / app 1），
  共约 1 300 行（含新增创建子页）；`scripts/build-client.mjs` 拼装为 `lib/client.js`（约 1 630 行 / 67 KB）。
  `src/client.js` 已删除，`exports["./client"]` 改指产物。
- **行为**：主页「新建项目」进入创建子页；填表 → 生成计划（只读）→ 计划预览（目标目录 / 模板 / 文件树 /
  manifest / git / 摘要）→ 确认执行（带宽 `planDigest` + `createdAt`）→ 逐行日志 + 取消 → 完成 / 失败 / 已取消。
  表单只判必填；模板与技能都不在面板侧维护清单（INV-1）。
- **验证**：`pnpm check` 全绿（host 24 项 + client 43 项 + 文档闸门）；`build-client.mjs --check` 一致；
  `grep -rn "react" src/client/model/` 为空。**实机验收待用户重启该 profile 的 GUI 后按 §8 步骤走一遍**
  （本机无法自行重启 DSH，见红线 R-J）。
- **与提案的偏差**：无功能偏差；新增两点实现取舍——(1) 创建成功不自动跳回主页（保留日志与完成态，
  由「回到看板」决定离开），(2) 计划摘要只在预览里展示前 12 位，完整摘要随 `apply` 请求提交。
- **遗留项**：纳管子页（R-10）复用本页的计划预览 / 日志组件；skills 多选（R-4）；模板下拉（R-3）；
  错误分级 / locale（R-14）；主页「没配目录」三处重复提示待收敛（§9）。
