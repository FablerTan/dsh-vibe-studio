---
status: done            # 用户当轮指定「给创建的项目显示在工作台主页里面」→ 视为已批准并直接实施，路径 B 记录在案
created: 2026-11-04
approved: 2026-11-04
scope: src/host, src/client, scripts, package.json, docs
requires: R-15
issue: 创建 / 纳管成功后，主页看不到刚处理的项目（没配 config.projectParent 时永远看不见，配了也只在扫描目录内）
---

# 0006 最近项目回退发现（R-15）

> 关联需求：[R-15](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 相关提案：[0002](0002-project-anchor-and-scaffold-engine.md)（发现引擎 / manifest 锚点）、
> [0003](0003-home-dashboard.md)（主页看板）、[0005](0005-adopt-page.md)（纳管子页）。

## 1. 背景与问题

v0.5.0 起主页看板只经 `GET /dsh-vibe-studio/projects` 取清单，而该清单的唯一来源是**扫描
`config.projectParent`**（v0.4.0 项目发现）。两个真实场景会让「刚创建的项目」看不见：

1. **profile 里没配 `config.projectParent`**（本机 desktop profile 就是这种状态，插件行只有 id / name）。
   创建子页允许手填父目录并成功落盘，但主页的扫描父目录为空 → 永远只显示「还没配置项目目录」空态；
2. 项目建在扫描目录之外（配了父目录时引擎会拒绝，但改配置 / 换机器后旧项目就会落在目录外）。

用户当轮要求：「给创建的项目显示在工作台主页里面」。也就是说，**创建 / 纳管成功后，主页应当能看见它**，
不必先去改 profile 配置。产品愿景 §2.1 也要求主页卡片带「最近活动」语义。

roadmap 的候选清单里原本就记着「最近项目 / 历史记录（本机缓存已定，D13）」；本提案把它做成 `R-15`。

## 2. 目标与非目标

**目标**

1. 创建 / 纳管**成功后**（`apply` 任务落盘完成），host 记住目标项目目录，主页刷新即可看到卡片；
2. 记录要**跨重启**：落本机缓存 `~/.dsh/storages/dsh-vibe-studio/recent.json`（`DSH_HOME` 优先，
   否则 `~/.dsh`；本机缓存、不入库、可重建，符合 D13 与仓库插件数据惯例）；
3. **不破坏 INV-10**：缓存只是**发现入口**，每条路径必须能读到合法 `vibe-studio.json` 才进清单；
   读不到（被删 / 被移走）就从缓存里清掉，绝不凭缓存"认定"项目存在；与扫描结果按路径去重；
4. 客户端可见：清单项带 `recent` 标记 → 卡片显示「最近」徽标；元信息行/空态文案说明来源；
   创建 / 纳管完成回到主页时给一句完成提示（`已创建「X」：已加入最近项目…`）；
5. 路由集合不变（仍 5 条），只给 `GET /projects` 的响应加字段与合并行为；无新增外部依赖。

**非目标**

- 不做通用"最近打开 / 历史记录"面板、不做收藏 / 置顶、不做多目录扫描配置界面；
- 不改 `config.projectParent` 的语义（它仍是"全量扫描目录"；缓存不写回 profile 配置）；
- 不清扫缓存目录之外的旧项目：之前已建、又不在扫描目录里的项目，需要用户用「纳管已有项目」接一次
  （接完即进最近项目）；或配置 `projectParent` 全量扫描；
- 不改创建 / 纳管流程本身（仍停在完成态，由「回到看板」离开）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 是 | 缓存只提供"去哪里找"，不判定 id / 模板 / 目录合法性；卡片字段仍由发现引擎读 manifest 生成。 |
| INV-2 双半身单向契约 | 是 | 缓存读写只在 host（`node:fs/promises`）；client 仍只经 5 条路由，读 `recent` 标记展示。 |
| INV-3 永不 crash boot | 是 | 缓存读写全部 try/catch 吞掉（损坏按空处理、写失败不影响任务）；`recentStore` 可选注入，缺省时行为退回纯扫描。 |
| INV-4 零外部运行时依赖 | 是 | 只用 `node:fs/promises` / `node:path` / `node:os`。 |
| INV-5 副作用只在用户点击后 | 是 | 缓存写入发生在 `apply` 任务成功之后（用户已确认的计划）；读清单仍只读。 |
| INV-6 长任务不阻塞 | 否 | 不涉及任务轮询。 |
| INV-7 面板与工具共用 operation 层 | 是 | 合并逻辑在 `operations.projects()`，未来 `project_init` 工具也走同一份。 |
| INV-8 文档与代码同变更 | 是 | README / AGENTS / roadmap / mainline（D17）/ structure / changes 索引 / 本提案。 |
| INV-9 先提案后代码 | 是（豁免） | 用户当轮明确指定具体项，属 AGENTS.md §2 第 9 条豁免；本文件为提案记录，路径见 §4。 |
| INV-10 项目清单单一锚点 | 是（守住） | 缓存不是第二份清单：每条都要读到合法 manifest 才出现，缺失即清理；两处冲突以 manifest 为准。 |
| 红线 R-A ~ R-K | 否 | 未复制规则（R-A）/ 未在 client 读写文件（R-B）/ 未引依赖（R-C）/ 写盘仍只在确认后（R-D）/ 逻辑在 model · controller（R-E）/ 无长任务（R-F）/ 无两套校验（R-G）/ 跑完整 `pnpm check`（R-H）/ 未换通信模型或 UI 框架（R-I）/ 未重启 DSH（R-J）/ 文档只写流程（R-K）。 |

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| A：主页手填扫描目录 | 主页加一个输入框让用户填父目录，client 存 localStorage 并随 `projects` 请求带上；或提示去改 profile 配置 | client 设置面 + 路由参数（`projects?parent=`） | 引入"第二套扫描目录"设置、与 `config.projectParent` 语义重叠；localStorage 与 profile 配置两处真相；还要考虑任意路径读取的安全口径 | 不推荐 |
| B：**host 最近项目缓存 + 读面合并**（采纳） | `apply` 成功后写 `~/.dsh/storages/dsh-vibe-studio/recent.json`；`operations.projects()` 扫描 + 读缓存、逐条校验 manifest、加 `recent: true`；client 只消费标记并给提示 | host 1 个新 model（~120 行）+ operations/index 接线；client 4 个文件小改；探针 + 文档 | 缓存需有上限与失效清理（已做：50 条、manifest 缺失即清、坏文件按空）；仍是"发现入口"而非第二份清单 | **采纳**：改动收敛在 host 发现层，client 只是展示；符合 D13 的本机缓存口径 |
| C：client localStorage 记住创建路径 | 创建 / 纳管成功后 client 存路径，主页逐个 `GET /project?path=` 补卡 | 只改 client | 把"有哪些项目"维护在浏览器存储里，违背 INV-10 的精神；`GET /project` 对每个缓存路径多打一次请求；换设备 / 清缓存即失效；重启后 web 存储是否保留不确定 | 不推荐 |

> 选路说明：用户当轮指定「给创建的项目显示在工作台主页里面」。A 把设置责任推回用户（正是当前痛点），
> C 让 client 变成第二份清单；B 在 host 发现层补一个"最近项目"入口，语义与 INV-10 一致。
> **回退点**：删掉 `recent-store.js` 与 `operations.projects()` 的合并分支、`index.js` 的注入即可回到纯扫描；
> 缓存文件可随时手动删除（可重建，不影响项目管理状态）。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/host/model/recent-store.js` | 新增：最近项目缓存（`recent.json`；schema / 上限 50 / 去重 / 原子写 / 坏数据按空处理 / 读写失败吞掉） |
| `src/host/model/discover.js` | 新增 `projectCardOf(target)`：单目录读 manifest 生成卡片，读不到返回 null（供缓存回退发现用） |
| `src/host/controller/operations.js` | `projects()` 改为 async：扫描 + 缓存合并（去重、校验 manifest、失效清理）；`apply` 成功后 `recentStore.add(plan.target)` |
| `src/index.js` | 装配 `recentStore`（`DSH_HOME` 优先，否则 `~/.dsh/storages/dsh-vibe-studio/recent.json`） |
| `src/client/model/projects.js` | 归一化 `recent` 标记 |
| `src/client/view/components.js` | 卡片加「最近」徽标；未配目录空态补「纳管已有项目」引导 |
| `src/client/view/dashboard-panel.js` | 元信息行说明"下面是最近创建 / 纳管的项目"；渲染完成提示 |
| `src/client/app.js` | 创建 / 纳管成功回调接收计划 → 主页完成提示；进入子页时清空提示 |
| `src/client/viewmodel/use-create-wizard.js` / `use-adopt-wizard.js` | 完成回调带上计划（用于提示里的项目名） |
| `scripts/probe-host.mjs` | 新增最近项目断言（无扫描目录可见、重启仍在、manifest 删除后失效、与扫描去重 → 31 项） |
| `scripts/probe-client.mjs` | 新增 `recent` 归一化 / 徽标 / 完成提示 / 无扫描目录展示断言（→ 61 项） |
| `lib/client.js` | 重新拼装（产物随源码提交） |
| `package.json` | v0.7.1；描述更新 |
| `cordis.patch.yml` | 注释里的当前状态与数据目录说明同步 |
| `README.md` / `AGENTS.md` / `docs/{roadmap,mainline,structure,changes}/**` | 状态、决策（D17）、结构、验收、版本历史与提案索引同步 |

## 6. 行为变化

- `apply`（创建或纳管）成功后，主机把目标目录记进最近项目缓存；
- `GET /dsh-vibe-studio/projects`：`projects` 数组可能包含扫描目录之外、来自最近缓存的条目，这些条目带
  `recent: true`；`parent` / `candidates` / `warnings` 形状不变；
- 主页：最近创建 / 纳管的项目卡片带「最近」徽标；没配扫描目录但缓存有项目时，不再显示"还没配置项目目录"
  空态，而是列出卡片并在 meta 行说明来源；创建 / 纳管完成回到主页时显示完成提示；
- 重启 GUI 后最近项目仍在（缓存落盘）；删掉项目里的 `vibe-studio.json` 后，下次刷新即从清单与缓存消失；
- 版本 0.7.1；装配面不变，面板变化需要重建产物并由用户重启该 profile 的 GUI。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 缓存目录写失败 / 只读 | 最近项目不持久，创建后主页可能仍看不到 | 写失败被吞掉，行为退回纯扫描；手动删缓存或检查权限 |
| 缓存文件损坏 | 读到空列表 | 按空处理并覆盖写；可手动删除重建 |
| 缓存里留了过期路径 | 清单出现已删除项目 | 每次合并都校验 manifest，缺失即清理（探针断言） |
| 缓存与扫描重复 | 同一项目两张卡 | 合并按 resolve 路径去重（探针断言） |
| 缓存跨 profile 共享 | 其他 profile 也看到本项目 | 符合仓库插件数据惯例（`~/.dsh/storages/<plugin>`）；如需隔离可后续加 `DSH_PROFILE` 子目录 |

## 8. 验证

自动化（本机已全部通过）：

```bash
pnpm check                               # 语法 + 拼装 + host 31 项 + client 61 项 + 文档闸门
node scripts/build-client.mjs --check    # 产物与源码一致
grep -rn "react" src/client/model/       # 应为空：Model 不碰 React
```

- 期望输出：`✔ probe 通过：31 项断言`、`✔ client probe 通过：61 项断言`、`✔ 文档校验通过`；
- host 探针把 `DSH_HOME` 钉在临时目录，不写用户真实的 `~/.dsh`。

实机（需要用户重启该 profile 的 GUI，本机不自行重启，红线 R-J）：

1. 保持 profile 里本插件**不配** `config.projectParent`（当前 desktop profile 就是这个状态）；
2. 重启 GUI → 左栏「工作台」→「新建项目」→ 填项目名称 / 显示名称 / 目标父目录 → 生成计划 → 确认执行；
3. 完成态点「回到看板」：主页出现该项目的卡片（带「最近」徽标），并有「已创建「…」：已加入最近项目」提示；
4. 重启 GUI 再看：卡片仍在（缓存落盘）；
5. 手动删掉该项目的 `vibe-studio.json` → 主页点「刷新」：卡片消失，`~/.dsh/storages/dsh-vibe-studio/recent.json`
   里对应路径也被清掉；
6. 纳管路径同理：纳管一个既有目录后回到主页，卡片以「最近」出现。

验收标准（可判定）：

- 第 3 步主页出现卡片且 meta 行含「下面是最近创建 / 纳管的项目」；
- 第 4 步重启后卡片仍在；第 5 步卡片消失且 `recent.json` 不含该路径；
- 全程 `GET /projects` 的 `parent` / `candidates` 形状不变；卡片仍来自项目内 manifest。

## 9. 需要你拍板

- [x] 实现路径：**B（host 最近项目缓存 + 读面合并）**，理由见 §4；若要改走 A / C 请说。
- [ ] 缓存位置：`~/.dsh/storages/dsh-vibe-studio/recent.json`（与仓库其他插件一致、多 profile 共享）；
  是否要按 profile 隔离（加 `DSH_PROFILE` 子目录）。
- [ ] 之前已经建好、但不在扫描目录里的项目：本轮不做自动回填，需要「纳管已有项目」接一次；
  是否要做一个"手动添加项目目录"的入口（新需求）。
- [ ] 缓存上限 50 是否合适。

## 10. 实施记录

（2026-11-04，用户当轮指定「给创建的项目显示在工作台主页里面」，按 AGENTS.md §2 第 9 条豁免项直接实施；路径 B 采纳）

- **host**：新增 `src/host/model/recent-store.js`（`schema:1` / `projects:[{path,at}]` / 上限 50 / resolve 去重 /
  临时文件 + rename 原子写 / 任何读写异常吞掉）；`discover.js` 增 `projectCardOf`；`operations.projects()` 变 async
  并在扫描结果后合并缓存（逐条读 manifest，失败即 `remove`；带 `recent: true`）；`apply` 任务成功后
  `recentStore.add(plan.target)`；`index.js` 以 `DSH_HOME`（否则 `~/.dsh`）+ `storages/dsh-vibe-studio/recent.json`
  装配，`recentStore` 是可选依赖（缺省退回纯扫描）。
- **client**：`normalizeProjects` 保留 `recent`；卡片加「最近」徽标；主页 meta 行与未配目录空态补说明；
  `app.js` 的完成回调接收计划并生成完成提示（`useCreateWizard` / `useAdoptWizard` 的 `onCreated` / `onAdopted`
  改为带 `plan`），进入创建 / 纳管子页时清空提示。
- **验证**：`pnpm check` 全绿——host 31 项（新增：无扫描目录也能发现最近项目、重启后仍在、manifest 删除后失效、
  与扫描去重）、client 61 项（新增：`recent` 归一化与「最近」徽标、创建完成回主页的提示与卡片、
  无扫描目录时展示最近项目）断言；`build-client.mjs --check` 一致（`lib/client.js` 约 97 KB）。
  **实机验收待用户重启该 profile 的 GUI 后按 §8 走一遍**（本机无法自行重启 DSH，红线 R-J）。
- **与提案的偏差**：无功能偏差；实现取舍两点——(1) 缓存目录复用仓库插件数据惯例 `~/.dsh/storages/<插件名>/`
  （而非 profile 目录），多 profile 共享、由 `DSH_HOME` 定位；(2) 老项目不自动回填（见 §9），
  纳管一次即进入最近项目。
- **遗留项**：老项目回填 / 手动添加目录入口（如需，另开需求）；纳管后的会话交接（R-11）；项目详情子页（R-12）；
  skills / 模板下拉（R-4 / R-3）；错误分级 / locale（R-14）。
