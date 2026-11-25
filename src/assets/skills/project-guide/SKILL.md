---
name: project-guide
version: 1.0.1
description: 任意采用「文档优先 + src/ 分域」的 Obsidian 插件项目的冷启动与结构指南：先按顺序读 AGENTS.md 与 docs/ 了解现状（不重读源码），再按落位判据放置新代码，含分层依赖、拆分判据与验收清单。
whenToUse: 每次开始在本仓库工作之前（尤其是新会话接手时）；以及需要新建 / 移动文件、拆分模块、判断代码该放 src/ 哪个域、或不确定当前进度与下一步时。
---

# 项目指南（通用）

一份技能管两件事：**新会话怎么快速搞清楚现状**（第 0~1 节），**代码该往哪放、结构怎么不跑偏**（第 2~8 节）。

三层分工：本技能 = 流程与验收清单；`AGENTS.md`（仓库根）= 硬规则（冲突以它为准）；`docs/` = 事实与背景。

> 本技能可能以 `skills/project-guide/`（真实目录）、`.dsh/skills/project-guide`（符号链接）或项目内副本三种形式安装，
> 因此文中一律用**仓库相对路径**（如 `docs/roadmap.md`），不用 `../` 相对链接；未特别说明时，提到的文档都指仓库根下的路径。

## 0. 开局 60 秒（新会话必做）

按顺序读，不要先翻源码：

| 顺序 | 读什么 | 拿到什么 |
|---|---|---|
| 1 | `AGENTS.md` | 硬规则、目录约定、验证命令、冲突裁定方式 |
| 2 | `docs/README.md` | 本仓文档索引：哪些文档真的存在、各管什么 |
| 3 | `docs/roadmap.md`（前 60 行 + §3「未开工」+ 里程碑）+ `docs/roadmap-archive.md`（只在回查老需求时翻） | 当前版本、主线待办、里程碑状态、已知设计债 |
| 4 | `docs/changes/README.md` 的状态表 | 有没有 approved（已批准未做完）/ done（最近改了什么）的提案 |
| 5 | `docs/architecture.md` | 域划分、分层方向、目录树、关注点表 |

```
sed -n '1,70p' docs/roadmap.md          # 主线 / 未开工 / 版本
grep -n '^| ' docs/changes/README.md    # 提案状态表
ls src/                                  # 本仓实际有哪些域（与 docs/architecture.md 对照）
```

**读完能回答这 5 个问题，就算进入状态了**：

1. 当前版本号、主线在哪？§3「未开工」里有没有 `待提案` / `等你选路` 的行？
2. 下一个该做的需求是什么？路径选了吗？有没有已批准 / 执行中的提案？
3. 目标功能在哪个域 / 文件？（以 `docs/architecture.md` 的目录树与 `docs/README.md` 索引为准）
4. 现在有哪些已知坑 / 已知设计债（启动失败、端口占用、孤儿进程、兼容性…）？
5. 要新增一个文件，该放哪个目录？

### 时效性自检

文档可能落后于代码。发现下列情况时，先把文档补齐再依赖它：

- `docs/roadmap.md` 顶部「最后更新」日期早于最近一次源码改动（可用 `find src -newer docs/roadmap.md -name '*.ts*' | head` 之类核对）；
- `docs/changes/` 里有 `status: approved` 但没写「实施记录」的提案 → 说明有改动已批准、进度未知；
- 文档描述与代码不一致 → **以代码为准**，然后修正文档并在 roadmap 的「最后更新」上打时间戳；
- `docs/roadmap.md` 与 `docs/changes/` 的时间线冲突时，以最近一个 `status: done` 提案的「实施记录」为准（它记录的是实际落地内容）；
- §3「未开工」有 `R-<n>` 却找不到对应提案，或提案没写「实现路径调研」→ 先把账本和路径补齐，再问用户选路，不要先改代码；
- `docs/roadmap.md` 里堆着已完成的行（该搬没搬）→ 活账本腐化：完成行搬到 §2，最老一行进 `docs/roadmap-archive.md`；
- `src/` 下的顶层目录在 `docs/architecture.md` 里查不到 → 结构文档缺登记，补一行再继续。

### 什么时候才读源码

文档不足时再读，且按这个顺序，不要通读全仓：

1. `src/main.ts`（组合根，能看出有哪些模块被接起来、注册了什么）；
2. 目标域的入口文件（用 `docs/architecture.md` 的目录树定位）；
3. 具体实现文件。

Obsidian 自身 API（Plugin / ItemView / Vault / requestUrl…）**不要读类型定义**，用 `obsidian-docs` 技能查官方文档（装在本仓 `skills/` 或 `.dsh/skills/` 下，按本仓 `skills/README.md` 为准）。

## 1. 查询地图（问题 → 去哪）

| 我想知道 | 去看 |
|---|---|
| 硬规则 / 目录约定 / 默认值 / 验证要求 | `AGENTS.md` |
| 现在做到哪了 / 未开工（§3）/ 下一步 / 已知设计债 | `docs/roadmap.md` |
| 最近改了什么 / 有哪些提案在等批准 | `docs/changes/README.md` + 对应提案 |
| 架构、分层方向、域划分、数据流 | `docs/architecture.md` |
| 某个功能在哪个文件 / 怎么改 | `docs/architecture.md` 的目录树；若本仓另有开发地图（如 `docs/development.md`），以它为准 |
| 报错、起不来、面板空白、端口占用 | `docs/troubleshooting.md`（若存在） |
| 本仓全部文档清单 | `docs/README.md` |
| Obsidian 使用 / 插件 API | `obsidian-docs` 技能（不要猜） |
| 代码冗余 / 重复定义 / 超长文件 / 结构漂移怎么审阅 | `project-review` 技能 |

> 上表只列脚手架保证存在或常见的文档。其它文档**以本仓 `docs/README.md` 索引为准**；索引里没有的，就当它不存在，别凭记忆引用。

## 2. 落位决策（30 秒）

按顺序问，第一个「是」就是答案：

1. 它只负责把视图 / 命令 / ribbon / 状态栏 / 设置页注册到 Obsidian、做依赖装配？ → 组合根 `src/main.ts`
2. 它是用户能看见的界面（视图 / 面板 / 设置页控件 / 样式 / 交互）？ → UI 域
3. 它是能脱离 Obsidian 单独运行与单测的纯逻辑（进程 / 网络 / 文件布局 / 解析 / 探测）？ → 纯逻辑域
4. 它被多个域共用（常量 / 类型 / 纯工具 / 错误文案 / 路径助手）？ → `src/shared/`
5. 都不是（文档 / 技能 / 提案 / 脚本 / 构建配置）→ 看第 3 节目录地图。

反问题：**这段逻辑能在没有 Obsidian 运行时的情况下单测吗？** 能 → 纯逻辑域；不能 → UI 域或组合根。

> 域的实际名字（例如项目把域命名为 `service/` / `view/` / `settings/` 之类）**以本仓 `docs/architecture.md` 的域映射为准**。
> 没有合适域时：先补 `docs/architecture.md` 与 `AGENTS.md` 的目录约定，再问用户，不要临场在 `src/` 下开新目录。

## 3. 目录地图（通用骨架）

| 路径 | 放什么 | 禁止 |
|---|---|---|
| `src/main.ts` | 组合根：注册视图 / 命令 / ribbon / 状态栏 / 设置页，注入依赖，把结果映射成 Notice | 业务分支、spawn、网络请求、探测细节 |
| `src/<域>/` | 一个域一个目录，目录名与职责以 `docs/architecture.md` 为准；域入口文件负责对外接口 | 跨域 import、反向依赖组合根 |
| `src/shared/` | 跨域共用：常量、类型、纯工具、错误文案、vault 路径等；**是依赖树的叶子** | 业务逻辑、DOM、Obsidian 实例 |
| `docs/` | 人读文档：索引 / roadmap 活账本 + 存档 / architecture / changes | 实现日志、草稿、临时脚本 |
| `docs/changes/` | 改代码前的提案（draft → approved → done）+ 提案模板 `template.md` | 未批准前直接改代码 |
| `scripts/` | 可复现的维护脚本（检查、生成、迁移），能直接用 `node` 跑 | 一次性草稿、交互式实验 |
| `skills/<name>/` | 给 agent 的技能：`SKILL.md` + 可选 `scripts/` / `references/` / `data/` | 项目文档、不可复现的产物 |
| `.dsh/skills/<name>` | 指向技能真实目录的符号链接（技能发现目录） | 放真实文件 / 副本 |
| 根目录 | 插件运行必需文件 + 构建配置 + 说明文件 + 标准目录 | 任何临时代码、脚本、备份、报告 |

脚手架保证存在的文档是 `AGENTS.md`、`docs/README.md`、`docs/roadmap.md`（活账本）、`docs/roadmap-archive.md`（已完成需求存档）、`docs/changes/`（README + template.md + NNNN 提案）、`docs/architecture.md`；其它文档可能有、可能没有，以 `docs/README.md` 为准。

## 4. 分层与单向依赖

```
src/main.ts（组合根）
   └──► src/<域>/（UI 域 / 纯逻辑域 …，彼此不互相 import）
              └──► src/shared/（叶子，只依赖外部库）
```

禁止清单：

- 域 import `src/main.ts`（组合根）——需要能力就抽窄接口 / 回调注入，或下沉到 `src/shared/`。
- `src/shared/` import `src/shared/` 之外的 `src/` 文件——`shared` 一旦反向依赖，就不再是叶子。
- 任何 `index.ts` / `index.tsx` barrel（单产物打包下只会带来循环依赖；若本仓 `docs/architecture.md` 明确允许，按文档执行并在报告里说明）。
- 域间双向依赖：A import B 且 B import A；需要共享就抽到 `src/shared/`，或由组合根注入。

命名：文件 kebab-case；一个文件一个主导出；文件名与主导出对应（如 `foo-manager.ts` → `FooManager`）。

## 5. 什么时候该新建文件 / 拆域

- **该拆**：某段逻辑 ≥ 30 行且属于已有一个域；或被两个以上调用点使用；或单文件超过约 150 行（多半混了两个职责）。
- **该建新域**：出现 3 个以上同域文件，或该域需要独立的依赖规则（如与 Obsidian 完全解耦、可单独打包）。
- **不该拆**：< 30 行且单调用点；只为「看起来整齐」；为复用而制造参数搬运。
- **拆的姿势**：**纯搬运**（只移动文件、改 import，行为与文案不变）→ 构建 + 回归 → 再改进逻辑。一次提交别既搬又改。

## 6. 验收清单（改动后逐条过）

结构改动：

- [ ] `npm run build` 通过（构建产物 `main.js` 由命令生成，**不手改**）
- [ ] `npm run check` 通过；本仓有 `npm run lint` 的一并跑
- [ ] 命令 id、Notice 文案、状态栏文案、时序参数、默认设置值未变（除非提案里写明要改）
- [ ] 纯逻辑域可单独构建 / 冒烟（不需要 Obsidian 运行时）

文档（保证下个会话能靠文档进入状态）：

- [ ] `docs/architecture.md`：域划分、分层图、目录树、关注点表
- [ ] `docs/README.md`：新增 / 改名文档已进索引（若本仓有该文件）
- [ ] `docs/roadmap.md`：状态 + 「最后更新」时间戳（完成行搬到 §2，最老一行进 `docs/roadmap-archive.md`）
- [ ] `docs/changes/`：提案状态与实施记录
- [ ] `AGENTS.md`：目录表与规则未过期
- [ ] `skills/README.md`：新增 / 改名技能已登记（若本仓有该文件）
- [ ] 内部相对链接与锚点仍有效

## 7. 漂移症状 → 纠正

| 症状 | 纠正 |
|---|---|
| `src/main.ts` 里出现 spawn / fetch / 业务分支 | 搬回对应域 |
| UI 域里出现默认值、路径解析或纯逻辑 | 搬回设置 schema / 纯逻辑域 |
| 纯逻辑域里出现 Notice / HTMLElement / Obsidian API | 改成返回值或回调，UI 归 UI 域或组合根 |
| 两个域互相 import | 抽窄接口到调用方域或 `src/shared/`，或由组合根注入 |
| 默认值散落多处 | 收敛到设置 schema 的唯一默认值来源（如 `DEFAULT_SETTINGS`） |
| `src/` 下出现 `index.ts` / `index.tsx` | 删 barrel，import 改到真实模块（纯搬运） |
| 根目录冒出脚本 / 临时文件 / 报告 | 进 `docs/` / `scripts/` 或删掉 |
| 文档与代码不一致 | 以代码为准改文档，并更新 roadmap 时间戳 |
| 新功能没有提案就改了代码 | 补提案（`docs/changes/template.md`），标 `approved` 并写实施记录 |
| 新需求没登记 roadmap / 没比路径就开工 | 在 roadmap §3「未开工」补 `R-<n>`，提案补 ≥ 2 条实现路径，把选项给用户选 |
| 为新功能新建 `src/utils/` | 按第 2 节重新归位；确实跨域的才进 `src/shared/` |
| 结构文档里查不到某个 `src/` 顶层目录 | 补 `docs/architecture.md` 的目录树与职责说明 |

## 8. 相关文档

| 需要什么 | 去哪 |
|---|---|
| 硬规则（冲突以此为准） | `AGENTS.md` |
| 文档总索引 | `docs/README.md` |
| 当前进度与下一步 | `docs/roadmap.md` |
| 提案索引与状态 | `docs/changes/README.md` |
| 提案模板 | `docs/changes/template.md` |
| 架构 / 分层 / 目录树 / 关注点 | `docs/architecture.md` |
| 开发流程 / 改动地图 / 回归清单 | `docs/development.md`（若存在） |
| 排障 | `docs/troubleshooting.md`（若存在） |
| 技能目录与接入约定 | `skills/README.md`（若存在） |
| 代码审阅与不改功能的分批重构 | `project-review` 技能 |
| Obsidian 官方文档检索 | `obsidian-docs` 技能 |
