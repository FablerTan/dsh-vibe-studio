---
status: done            # 用户当轮指定「接着做 R10」→ 视为已批准并直接实施，路径 B 记录在案；可回退
created: 2026-11-04
approved: 2026-11-04
scope: src/host/model, src/client, scripts, package.json, docs
requires: R-10
issue: 主页「纳管已有项目」只给说明，纳管流程（选既有目录 / 差异预览 / 零覆盖补齐）在面板里走不通
---

# 0005 纳管子页（R-10）

> 关联需求：[R-10](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 相关提案：[0002 项目锚点 + 脚手架引擎 + 数据面](0002-project-anchor-and-scaffold-engine.md)（adopt 计划与
> `GET /project` 在 v0.4.0 已就绪）、[0003 主页看板](0003-home-dashboard.md)（入口按钮）、
> [0004 创建子页](0004-create-page.md)（`src/client/**` 分层与可复用的预览 / 日志组件）。

## 1. 背景与问题

v0.5.0 主页看板（R-8）给了「纳管已有项目」按钮，v0.6.0 创建子页（R-9）给了一条完整的
「计划预览 → 确认执行 → 逐行日志」通道，但纳管的向导本体一直没做：点击只弹一句说明。
产品愿景（[product-vision.md](../product-vision.md) §2.4）要求：

> 选择 / 扫描既有项目 → 差异预览（缺 AGENTS.md / bundle 元数据 / hook 之类）→ 非破坏补齐（**零覆盖**）
> → 写 manifest → 交接会话。与创建共用同一个引擎，差别只在"目标目录已存在"分支。

host 侧其实早就具备能力：`buildPlan({ kind: 'adopt' })` 会算出只写缺失文件的计划、`GET /project?path=`
返回该目录的详情 + adopt 差异计划、`POST /run { action:'apply', kind:'adopt' }` 会零覆盖补齐并写 manifest
（v0.4.0，提案 0002；`scripts/probe-host.mjs` 第 4 组「纳管零覆盖」已断言）。**缺的是"选目录"这一步**：
`GET /projects` 只返回带 manifest 的项目，面板拿不到「已存在但没被管理」的目录清单。

## 2. 目标与非目标

**目标**

1. 主页「纳管已有项目」进入纳管子页；三阶段可走完：选目录 → 差异预览 → 补齐日志；
2. 「选目录」要能**扫描既有目录**：`GET /projects` 额外返回 `candidates` = 扫描目录里没有
   `vibe-studio.json` 的既有目录（点选即填路径），同时保留手填绝对路径（没配 `projectParent` 时唯一方式）；
3. 差异预览**只读**：展示目标目录、归属（是否已纳管）、项目 id / 显示名称 / 模板、将写入与跳过的文件树、
   manifest 动作、git 动作、计划摘要（INV-5：确认前必须看到计划与文件树）；
4. 确认补齐 = `apply` + `kind: "adopt"`，带同一份 `planDigest` + `createdAt`（host 重算比对，`PLAN_STALE`）；
   **已存在文件零覆盖**，只补缺失项与 manifest；
5. 任务走 `jobId` 轮询、逐行日志、可取消、终态可读；目录名非法 / 模板缺失导致的「无法生成计划」与
   `PLAN_STALE` 都有明确失败态（原样展示 host 文案 + 按 code 的下一步提示）；
6. 创建子页与纳管子页**共用同一份任务轮询**（抽到 `viewmodel/job-tracker.js`），避免两套漂移。

**非目标**

- 纳管后的**会话交接**（R-11）：本期完成后停在完成态，不创建 DSH 会话；
- 项目详情子页（R-12）、agent 工具 `project_init`（R-13）、locale / 错误分级（R-14）；
- skills 选择与模板下拉（等 R-4 / R-3 内容资产）；
- 换模板 / 换校验 / 换目录布局：候选扫描复用既有发现引擎，不新增"谁是项目"的判定；
- 后台自动扫描或定时刷新：候选随 `GET /projects` 的刷新动作更新（用户点「刷新」/ 重新扫描）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 是 | 面板只判「路径有没有填」（`adoptIssuesOf` 一条）；目录是否存在 / 目录名能否当 id / 哪些文件要补 / manifest 与 git 动作全部由 host 引擎给。候选清单来自发现引擎（`scanProjects`），面板不筛、不推断。 |
| INV-2 双半身单向契约 | 是 | client 只经 `requestEnvelope` 调 `GET /projects`、`GET /project?path=`、`POST /run`、`GET /state`、`POST /cancel`；不读文件、不起进程、不 import 宿主包。 |
| INV-3 永不 crash boot | 是 | 新增的详情解析对坏形状返回 null → `INVALID_RESPONSE`；缺 `slots` 仍静默降级；UI 错误一律走 `StudioApiError` 错误态。 |
| INV-4 零外部运行时依赖 | 是 | 未新增依赖；host 仍只用 `node:` 内置；`lib/client.js` 由既有拼装器生成、自包含。 |
| INV-5 副作用只在用户点击后 | 是 | 「生成差异预览」只发 `GET /project`（只读，探针断言预览阶段 `POST /run` 尚未出现）；只有「确认补齐」才发 apply，且带同一份摘要与 `createdAt`；已存在文件零覆盖由 host 的 `apply` 保证。 |
| INV-6 长任务不阻塞 | 是 | 补齐走 `jobId` + `state?job=&since=` 增量轮询（700 ms），日志 400 行滚动窗口；轮询抽到 job-tracker，token 作废即停。 |
| INV-7 面板与工具共用 operation 层 | 是（不改 operation 层） | 复用 v0.4.0 的 `run` / `project` operation；本期没有新增参数形状，也没有第二套校验。 |
| INV-8 文档与代码同变更 | 是 | README / AGENTS / roadmap / mainline（D16）/ structure / changes 索引 / 本提案同变更。 |
| INV-9 先提案后代码 | 是（豁免） | 用户当轮指定「接着做 R10」= 具体项，属 AGENTS.md §2 第 9 条豁免；本文件为提案记录，路径见 §4。 |
| INV-10 项目清单单一锚点 | 是 | `candidates` 只是"还没被管理"的选择列表，判定仍只看 `vibe-studio.json`；纳管成功后同一目录从 `candidates` 移到 `projects`，不维护第二份名单（host 探针断言）。 |
| 红线 R-A 面板复制脚手架规则 | 否 | 面板不判 id / 路径 / 目录占用；非法目录名的结论来自 host 的 `warning`。 |
| 红线 R-B client 读写文件 / 跑进程 | 否 | 只走 HTTP。 |
| 红线 R-C 引入依赖 / 打包宿主包 | 否 | 未新增依赖。 |
| 红线 R-D 后台静默写盘 | 否 | 预览只读；写盘只发生在确认之后。 |
| 红线 R-E 业务逻辑堆进入口文件 | 否 | 新逻辑在 model / viewmodel / view；`app.js` 只加页面分支与装配。 |
| 红线 R-F 长任务同步等待 / 日志无上限 | 否 | 异步 job + 滚动日志。 |
| 红线 R-G 面板与工具两套校验 | 否 | 复用 operation 层，无新校验。 |
| 红线 R-H 只跑 `node --check` | 否 | 交付前跑完整 `pnpm check`。 |
| 红线 R-I 跳过提案做大重构 | 否 | 不改通信模型 / UI 框架 / 数据形状；读面加字段见 §4 路径 B 对比。 |
| 红线 R-J 自行 kill / 重启 DSH | 否 | 实机验收留给用户重启 GUI（§8）。 |
| 红线 R-K 文档复述模板 / 校验规则 | 否 | 文档只写流程与链接。 |

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| A：只手填路径，不做候选扫描 | 纳管子页只给一个绝对路径输入框；预览 / 执行复用 `GET /project` + `apply kind=adopt` | 只改 client（约 3 个文件 + 1 页） | 改动最小；但「选择 / 扫描既有项目」这条产品要求没实现，用户仍需自己记路径，R-10 验收不完整 | 不推荐（信息量不足） |
| B：读面加 `candidates` + 复用详情预览（采纳） | `scanProjects` 同时收集"没有 manifest 的既有目录"并随 `GET /projects` 返回；面板候选点选 / 手填 → `GET /project?path=` 拿 adopt 计划 → `apply` | host 1 文件（discover）+ client 2 新增 model/VM、2 新增 view、1 个共用轮询抽取 + 探针 + 文档 | 读面加字段是增量、路由集合仍是 5 条（D2 不变）；`candidates` 有上限（100）+ 超出警告，避免超大父目录拖慢面板；纳管语义完全复用引擎，无第二套判定 | **采纳**：满足产品要求且契约面最小 |
| C：新增 `GET /candidates` + 独立预览端点 | 把候选扫描与预览都开成新路由，职责更"纯" | host 2 条新路由 + routes/operations + 文档 + 探针 | 路由从 5 条变 7 条，要改 D2 决策与契约表；而 `GET /project` 从 v0.4.0 起就返回 adopt 计划，预览端点纯属重复 | 推迟：没有收益，反而扩大契约面 |

> 选路说明：用户当轮指定「接着做 R10」并期望本轮看到可用结果。A 不满足"扫描既有项目"，
> C 为新端点而新端点且重复既有能力，选 B。
> **回退点**：若认为读面不该混入 `candidates`，可只保留手填路径（路径 A 的界面不变），
> 把 `discover.js` 的 candidates 收集与面板候选列表删掉即可；预览 / 执行通道不受影响。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/host/model/discover.js` | `scanProjects` 新增 `candidates`（无 manifest 的既有目录，上限 `MAX_CANDIDATES = 100`，超出加警告）；`projects` 判定不变 |
| `src/client/model/constants.js` | 新增 `PAGE_ADOPT` |
| `src/client/model/projects.js` | 归一化 `candidates`（坏条目跳过；缺 `dirName` 时回落路径） |
| `src/client/model/adopt-form.js` | 新增：表单初始值 / 必填（只判路径非空）、`adoptApplyInputOf`（摘要 + createdAt）、`GET /project` 详情归一化与读取 |
| `src/client/model/envelope.js` | 错误提示补 `NOT_FOUND` / `NOT_A_PROJECT` / `PLAN_UNAVAILABLE` |
| `src/client/viewmodel/job-tracker.js` | 新增：起任务 + 增量轮询 + 终态回调 + token 作废（创建 / 纳管共用） |
| `src/client/viewmodel/use-create-wizard.js` | 改用 job-tracker（行为不变，删掉自带的轮询循环） |
| `src/client/viewmodel/use-adopt-wizard.js` | 新增：选目录 → 只读预览 → 确认补齐 → 日志 / 取消 / 完成 / 失败状态机 |
| `src/client/view/components.js` | 新增 `CandidateList`；`Stepper` 支持自定义三步文案；把 `gitSummaryOf` / `shortDigestOf` / `targetPathOf` / `logLinesOf` 提为共用（两页共用） |
| `src/client/view/adopt-panel.js` | 新增：纳管子页三分块 + 完成 / 失败 / 已取消收尾 |
| `src/client/view/dashboard-panel.js` | 「纳管已有项目」从弹说明改为进入纳管子页；删除说明 notice |
| `src/client/view/theme.js` | 候选卡片样式 |
| `src/client/app.js` | 页面切换增加纳管子页；导出探针所需 internals |
| `scripts/build-client.mjs` | `SOURCES` 登记 4 个新源文件 |
| `scripts/probe-host.mjs` | 新增候选清单断言（27 项） |
| `scripts/probe-client.mjs` | 新增纳管 Model / 渲染 / 失败态断言（57 项） |
| `package.json` | v0.7.0；描述更新 |
| `lib/client.js` | 重新拼装（产物随源码提交） |
| `README.md` / `AGENTS.md` / `docs/{roadmap,mainline,structure,changes}/**` | 状态、契约、结构、验收、版本历史与提案索引同步 |

## 6. 行为变化

- 主页「纳管已有项目」不再弹「尚未上线」，而是进入纳管子页。
- `GET /dsh-vibe-studio/projects` 的响应**新增 `candidates`**（既有字段不变）：扫描目录里没有
  `vibe-studio.json` 的目录，带 `dirName` / `path`；扫描目录不存在 / 未配置时为空数组。
- 纳管子页流程：候选点选或手填绝对路径 → 生成差异预览（只读）→ 确认补齐 → 逐行日志 + 取消 → 完成态；
  失败态原样展示 host 文案并按 code 给提示；「无法生成计划」时停在失败态并展示 host 的 warning。
- 创建子页行为不变（内部轮询改为共用 job-tracker，对外无差异）。
- 版本 0.7.0；装配面不变（`src/index.js` 与 `exports` 未动），**无需重启即可 curl 新字段**，
  但面板 UI 变化需要重建产物并由用户重启该 profile 的 GUI。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 父目录里有大量未纳管目录 | `GET /projects` 变慢 / 面板候选刷屏 | 上限 100 + 警告；需要更多时手填路径。极端情况可把上限调小 |
| 把"未纳管目录"误当项目 | 清单出现不该有的候选 | `candidates` 与 `projects` 分开返回，看板只渲染 `projects`；纳管判定仍看 manifest（INV-10） |
| 预览与执行之间目录变化 | 写错文件 | host 重算计划比对摘要，`PLAN_STALE` → 面板失败态提示重新生成 |
| 抽取 job-tracker 改变创建流程 | 创建子页回归 | 探针保留创建全流程断言（plan / apply / 取消）；出问题可回退到 v0.6.0 的独立轮询 |
| 候选列表与手填路径不一致 | 用户困惑 | 点选与手填写同一个 `path` 字段；预览一律以 host 详情为准 |

## 8. 验证

自动化（本机已全部通过）：

```bash
pnpm check                               # 语法 + 拼装 + host 27 项 + client 57 项 + 文档闸门
node scripts/build-client.mjs --check    # 产物与源码一致
grep -rn "react" src/client/model/       # 应为空：Model 不碰 React
```

- 期望输出：`✔ probe 通过：27 项断言`、`✔ client probe 通过：57 项断言`、`✔ 文档校验通过`。

实机（需要用户重启该 profile 的 GUI，本机不自行重启，红线 R-J）：

1. profile 里本插件行保留 `config.projectParent: <绝对路径>`，其下放一个**没有 `vibe-studio.json`**
   的既有项目目录（例如把某个已有插件目录拷进去，或 `mkdir legacy-plugin` 后放一个自定义 `README.md`）；
2. 重启该 profile 的 GUI → 左栏「工作台」→「纳管已有项目」：
   - 候选卡片出现该目录；点它 → 目标路径自动填入；也可以在输入框手填/改路径；
3. 点「生成差异预览」：**这一步不得在磁盘产生任何文件**（`find <target> -newer <marker>` 为空、
   `vibe-studio.json` 仍不存在）；预览里能看到「未纳管（补齐后将写入 vibe-studio.json）」、
   将写入 / 跳过的文件树、manifest 与 git 动作、计划摘要；
4. 点「确认补齐」：日志逐行出现；结束后自定义 `README.md` **内容不变**（零覆盖），
   新增 `vibe-studio.json`、缺失的骨架文件、`.git/hooks/pre-commit`，`git log` 有首个提交；
5. 点「回到看板」：该目录从候选消失，项目卡片出现（状态「就绪」）；
6. 失败路径：把目录改名为非法 id（如 `My Project`）再纳管 → 预览停「纳管失败」并原样展示
   「目录名不是合法项目 id」的 host 文案；
7. 幂等路径：对已纳管的同一目录再纳管一次 → 预览里全部「跳过」，确认后写入 0 个文件。

验收标准（可判定）：

- 第 3 步后目标目录内无新文件、无 `vibe-studio.json`；
- 第 4 步后 `git -C <target> log` 有首个提交、`.git/hooks/pre-commit` 可执行、自定义文件内容哈希不变；
- 第 5 步候选计数减 1、卡片计数加 1；第 6 / 7 步现象与上面一致，面板不白屏、按钮可继续点。

## 9. 需要你拍板

- [x] 实现路径：**B（读面加 `candidates` + 复用 `GET /project` 预览）**，理由见 §4；若要改走 A / C 请说。
- [ ] 候选上限 100 是否合适（超出只加警告，不截断提示具体路径）；需要更大时手填路径。
- [ ] 显示名称：未纳管目录可选手填（留空用目录名）；已纳管项目一律以 manifest 为准——是否够用。
- [ ] v1.0.0：主页 + 创建闭环 + 纳管闭环的**代码工作已齐**，但创建 / 纳管的实机验收都还没在真实 GUI 走过；
  建议先按 v0.7.0 交付、实机验收通过后再打 v1.0.0（本轮按此处理）。

## 10. 实施记录

（2026-11-04，用户当轮指定「接着做 R10」，按 AGENTS.md §2 第 9 条豁免项直接实施；路径 B 采纳）

- **host**：`discover.js` 的 `scanProjects` 增补 `candidates`（无 manifest 的既有目录；`MAX_CANDIDATES = 100`，
  超出加"候选目录超过 100 个，只列前 100 个"警告）；空清单 / 无父目录分支也返回 `candidates: []`，
  响应形状稳定。发现引擎对"谁是项目"的判定没有变化（仍只看 manifest）。
- **client**：新增 `model/adopt-form.js`、`viewmodel/job-tracker.js`、`viewmodel/use-adopt-wizard.js`、
  `view/adopt-panel.js`；`use-create-wizard.js` 改用共用轮询（删除自带循环，行为不变）；
  `components.js` 增 `CandidateList`、`Stepper` 支持自定义文案、四个展示 helper 提到共用；
  `dashboard-panel.js` 的「纳管已有项目」改为进入子页；`app.js` 加第三页分支。
- **验证**：`pnpm check` 全绿——host 27 项、client 57 项断言（新增纳管 Model / 预览 / 补齐 / 失败态与
  创建流程回归）、`build-client.mjs --check` 一致（`lib/client.js` 约 96 KB）、
  `grep -rn "react" src/client/model/` 为空。**实机验收待用户重启该 profile 的 GUI 后按 §8 走一遍**
  （本机无法自行重启 DSH，红线 R-J）。
- **与提案的偏差**：无功能偏差；实现取舍两点——(1) 纳管预览不发 `plan` 任务而直接读 `GET /project`
  （详情读面本来就带 adopt 计划，省一个 job 与一次轮询），因此预览阶段没有日志行；
  (2) 候选目录缺 `dirName` 时面板回落用绝对路径显示（防御式归一化）。
- **遗留项**：纳管后的会话交接（R-11）；skills 多选 / 模板下拉（R-4 / R-3）；项目详情子页（R-12）；
  会话交接与错误分级（R-14）；主页「没配目录」三处重复提示待收敛（提案 0004 §9）。
