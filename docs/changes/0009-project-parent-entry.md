---
status: done             # 用户当轮明确指定「入口放在插件启用页面」，按 AGENTS.md §2 第 9 条豁免项直接实施
created: 2026-11-04
approved: 2026-11-04     # 路径 A（DSH 原生设置表单写 profile 的 config.projectParent）
scope: src/index.js, src/client/model, src/client/view, src/client/app.js, scripts, package.json, cordis.patch.yml, docs
requires: R-16           # projectParent 配置入口（docs/roadmap.md）
issue: 配置 config.projectParent 只能手改 profile 的 cordis.patch.yml 并重启 GUI，插件里没有任何入口
---

# 0009 projectParent 配置入口（「插件」页 / R-16）

> 关联需求：[R-16](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 相关提案：[0006](0006-recent-projects.md)（没配扫描目录时的回退发现）、[0008](0008-skills-catalog.md)（把配置写进
> profile 的既有数据面）。

## 1. 背景与问题

`config.projectParent` 是本插件的**唯一**扫描目录配置，也是创建 / 纳管的落点约束（D17 / INV-5）：

- 它来自 profile 里本插件行的 `config`（`~/.dsh/profiles/<name>/cordis.patch.yml`）；
- 配置方式只有手改 YAML 再**重启该 profile 的 GUI**：主页空态、创建子页、纳管子页都只给「去 profile 里配置」的文字；
- 结果：多数时候用户干脆不配，主页只能靠最近项目缓存（R-15）看到刚处理过的项目，创建时每次手填父目录。

2026-11-04 用户要求：**加一个配置项目父目录（`config.projectParent`）的入口**，并指定
**入口放在插件启用页面**（左栏「插件」面板 → 本 bundle 的页面）。

DSH 0.2.x 提供了这件事的原生机制（`dsh-client-ui-settings` / `dsh-settings` / `dsh-client-ui-plugin-manager`）：

- host 插件导出 `Config`（schemastery），`.volatile()` 字段会出现在设置服务的 describe 里；
- 「插件」页为 bundle 声明 `plugins.bundle.config`（keyed，key = bundle 包名）座位；
- client 经 `ctx.configForms.get(<profile 条目 id>)` 读取当前值 / revision 并调用 `mutate` 写 profile 的 Cordis patch；
- volatile 字段由 Loader 就地提交到运行中的 fiber（不重挂插件），所以保存后**下一次请求立即生效**。

## 2. 目标与非目标

**目标**

1. 「插件」页 → `dsh-vibe-studio` bundle 页出现「项目父目录（config.projectParent）」配置卡片：
   显示当前值，可填写绝对路径 → **保存**，也可**清除配置**（`unset`，回到未配置状态）；
2. host 导出 `Config` schema（唯一字段 `projectParent`，volatile）：设置服务据此生成表单，
   保存后 Loader 就地提交，**不重启 GUI**；
3. 保存写回**当前 profile 的 Cordis patch**（DSH 设置服务 / 配置编辑器负责），
   不新增插件私有配置文件、不新增路由（仍是 5 条）；
4. 主页空态 / 创建子页 / 纳管子页的「没配 projectParent」提示改为指向这个入口；
5. 旧宿主 / 没装设置服务 / 没声明座位时**静默降级**：工作台其余功能不受影响（INV-3）。

**非目标**

- 不做目录选择器 / 文件浏览（属 DSH 其它座位与本插件候选能力，另开需求）；
- 不发明第二套配置来源（插件私有 settings 文件或 client localStorage，一律不做，见 §4 路径 B / C）；
- 不改 `projectParent` 的语义：它仍是「全量扫描目录 + 创建落点约束」，落点是否存在 / 是否越界仍由引擎判（INV-1 / INV-5）；
- 不做 locale 双语与错误分级（R-14）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 只配置一个已存在的键；路径合法性、目录是否存在、是否越界仍由 `buildPlan` / `scanProjects` 判定，卡片只拦空值与非绝对路径。 |
| INV-2 双半身单向契约 | 是（守住） | client 只经设置服务（`ctx.configForms`）+ slot 通信，不读写 profile 文件；host 只经 `ctx`（settings 是可选服务），不引入新路由。 |
| INV-3 永不 crash boot | 是 | `createRequire` 软取 schemastery（拿不到 → 不导出 `Config`，插件照常运行）；`ctx.inject(['configForms'])` 接住晚到的服务；`whileServed` 只在宿主真的暴露命名空间时才注册卡片；每条路径都有 try/catch + warn。 |
| INV-4 零外部运行时依赖 | 是（口径见 §4 选路） | 新增的 `@deepseek-ai/schemastery` 是**宿主自带的配置 schema 库**：在 `peerDependencies` 声明、由 profile 模块解析指向宿主副本，**不打包进 `lib/`、不新增第三方依赖**；client 仍只 `require("react")`。 |
| INV-5 副作用只在用户点击后 | 是（守住） | 只有点「保存 / 清除」才发设置写请求；发现 / 计划 / 已执行的 apply 语义不变。 |
| INV-6 长任务不阻塞 | 否 | 设置写是一次短请求，不进 job 表。 |
| INV-7 面板与工具共用 operation 层 | 是（守住） | 配置 schema 只有 host `Config` 一份；client 不复制校验规则。 |
| INV-8 文档与代码同变更 | 是 | README（用法 / 版本历史）、`docs/{roadmap,mainline,structure,changes}`、AGENTS.md、`cordis.patch.yml` 注释同变更。 |
| INV-9 先提案后代码 | 是 | 本提案即其产物；用户当轮明确指定具体项 + 入口位置，按 AGENTS.md §2 第 9 条豁免项直接实施。 |
| INV-10 项目清单单一锚点 | 否（守住） | 配置只改变扫描目录，不产生第二份项目名单；清单判定仍只看 `vibe-studio.json`。 |
| 红线 R-A ~ R-K | 无 | 未复制规则（R-A）/ client 不读写文件（R-B）/ 未打包宿主包（R-C）/ 未静默写盘（R-D）/ 接线在组合根、规则在 model（R-E）/ 不涉长任务（R-F）/ 表单只有一个数据源（R-G）/ 跑完整 `pnpm check`（R-H）/ 未换通信模型（R-I）/ 未重启 DSH（R-J）/ 文档只写流程（R-K）。 |

## 4. 实现路径调研（≥ 2 条）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| A：**DSH 原生设置表单**（推荐，已实施） | host 导出 `Config`（`projectParent` volatile）+ `settings.configure({auto:false})`；client 在 `plugins.bundle.config` 注册卡片，经 `ctx.configForms` 读写 | host 入口 1 个文件 + client 2 个新文件 + 接线 + 探针 + 文档 | 依赖 DSH 0.2.x 的设置服务与「插件」页（缺则降级）；`@deepseek-ai/schemastery` 需在 `peerDependencies` 声明 | **推荐**：写的就是 profile 的 `config.projectParent`，不产生第二来源；保存立即生效 |
| B：插件私有 settings 文件 + 新路由 | host 存 `~/.dsh/storages/dsh-vibe-studio/settings.json`，加 `POST /settings`；client 自绘卡片调用 | 新增路由 + store + 卡片 | 配置出现两份（profile 的 `config.projectParent` 与私有文件），优先级 / 冲突要说清；违反 D2「5 条路由」与「配置只有一个来源」 | 不推荐 |
| C：只读提示 + 打开 profile 文件 | 卡片只展示当前值与 YAML 路径，按钮打开 profile 目录 | 只有 UI | 不是「配置入口」，用户仍要手改 YAML；做不到保存 | 不推荐 |

> 选路说明：用户明确指定「入口放在插件启用页面」，且 DSH 0.2.x 的「插件」页就是插件配置的原生位置；
> A 是唯一能**既在插件页、又只写 profile 的 `config.projectParent`** 的路径。
> **回退点**：删除 host `Config` / client 卡片注册与两个新文件，配置回到「只能手改 profile」；
> 已保存的值仍在 profile patch 里，不会丢。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/index.js` | 导出 `Config`（`projectParent` volatile，`createRequire` 软取 schemastery、取不到降级为 undefined）；`normalizeConfig` 改成每次读最新值的 getter（volatile 引用 `.get()`）；`ctx.inject(['settings'])` 里声明 `auto:false`（本插件自带配置页面） |
| `src/client/model/constants.js` | `CONFIG_NAMESPACE`（= profile 行 id = 包名）/ `CONFIG_SLOT` / `CONFIG_FIELD` |
| `src/client/model/settings-form.js` | 新增：表单快照 → 当前值 / 状态、绝对路径校验、`set` / `unset` 写操作、结果文案（纯函数） |
| `src/client/view/settings-card.js` | 新增：配置卡片（加载 / 不可用 / 就绪三态；保存、清除、反馈） |
| `src/client/app.js` | `ctx.inject(['configForms'])` + `whileServed` 注册 `plugins.bundle.config`；导出 internals 供探针 |
| `src/client/view/{components,create-panel,adopt-panel,dashboard-panel}.js` | 没配 projectParent 的提示改为指向「插件」页入口 |
| `scripts/build-client.mjs` | `SOURCES` 登记两个新文件 |
| `scripts/probe-host.mjs` | +4 项：`Config` 校验 / 序列化；volatile 引用实时生效；落点约束跟着实时值走；`settings.configure({auto:false})` 与缺服务降级 |
| `scripts/probe-client.mjs` | +5 项：配置 Model；`plugins.bundle.config` 注册（key / 注入面）；卡片保存 → `set` 带 revision、清除 → `unset`；非法路径不写请求 + loading / unavailable 文案；缺服务降级 |
| `lib/client.js` | 重新拼装 |
| `package.json` / `pnpm-workspace.yaml` | 版本 0.10.0、`peerDependencies` 声明（宿主提供的 schemastery）；`autoInstallPeers: false` / `verifyDepsBeforeRun: false` 保持插件目录零安装 |
| `cordis.patch.yml` / `README.md` / `AGENTS.md` / `docs/**` | 配置项注释、用法 / 版本历史 / 决策 / 需求状态同步 |

## 6. 行为变化

- 左栏「插件」→ `dsh-vibe-studio` bundle 页出现「项目父目录（config.projectParent）」卡片；
- 保存后**立即生效**：下一次刷新主页即按新目录全量扫描；创建项目默认落点跟着变（无需重启 GUI）；
- 「清除配置」把字段从 profile 配置里 `unset`，回到「未配置」状态（主页回退为最近项目视图）；
- 主页 / 创建 / 纳管的「没配目录」提示改为指向该入口；
- 版本：**v0.10.0**。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 宿主 schemastery 副本过旧 / 解析不到（开发机仓库根是 3.18.1，无 volatile） | host 不导出 `Config` → 「插件」页没有配置卡片，其余功能正常 | 软降级即回退；升级宿主 / 修正软链后功能自动出现 |
| 设置服务写回 profile patch 的行为与本机 profile 结构不合 | 保存失败（卡片显示设置服务文案），不写坏文件 | 删除 host `Config` 与卡片注册；已写值可在 profile patch 里手动删 |
| 旧版 DSH 没有 `plugins.bundle.config` 座位 | 卡片不出现 | 用户按文档手改 profile；不影响工作台 |
| 中英文文案不统一 | 只影响观感（当前插件仍是中文单语，R-14 统一） | 后续 locale 化 |

## 8. 验证

自动化（实施后必须全绿）：

```bash
pnpm check                               # 语法 + 拼装 + host 48 项 / client 78 项探针 + 文档闸门
node scripts/build-client.mjs --check    # 产物与源码一致
```

- host 探针：`Config` 可校验 `{ projectParent: '/abs' }` 并可序列化；volatile 引用换成新目录后
  `GET /projects` 的 `parent` 立即跟随；配置目录之外的 `plan` 返回 400、之内 202；有 settings 服务时
  以 `{ auto:false }, ctx.fiber` 调用 `configure`，缺服务时不抛；
- client 探针：配置 Model 的取值 / 校验 / 写操作形状；注册进 `plugins.bundle.config`（key = 包名、注入面是 form）；
  卡片显示当前值 → 保存发 `set`（带 revision）→ 清除发 `unset`；非法路径不发请求；
  loading / unavailable 两态有文案；缺 configForms 时不注册空卡片、apply 不抛。

实机（需要用户**重启该 profile 的 GUI**，本机不自行重启，红线 R-J）：

1. 左栏「插件」→ 打开 `dsh-vibe-studio` → 应看到「项目父目录（config.projectParent）」；
2. 填一个已存在的绝对路径（如 `~/dsh/dsh-plugin/self-made`）→ 保存 → 提示「已保存…（立即生效）」；
3. 回工作台点「刷新」→ meta 行显示「扫描目录：<该路径>」，卡片列出目录下的项目；
4. 打开 `~/.dsh/profiles/desktop/cordis.patch.yml`，应出现 `- id: dsh-vibe-studio` 的 `config.projectParent`；
5. 点「清除配置」→ 工作台刷新后回到「未配置扫描目录」空态 / 最近项目视图。

## 9. 需要你拍板

- [x] 入口位置：用户已指定「插件启用页面」（本提案按此实施）；
- [ ] 是否还要「目录选择器」（点选而不是手填）？（建议另开需求，避免把 DSH 目录浏览座位与插件耦合）
- [ ] 是否把该入口同时放一份到工作台主页（快捷入口）？（当前只放插件页，保持单一入口）

## 10. 实施记录

- 实施日期：2026-11-04（v0.10.0）。
- 实际改动：见 §5，全部落地；`pnpm check` 全绿（host 48 项 / client 78 项断言）。
- 与提案的偏差：无。开发机仓库根的 `@deepseek-ai/schemastery` 是旧副本（无 `volatile` 扩展），
  因此**自动化探针验证的是降级分支 + 真实 volatile 引用的读取语义**；实机运行时由 profile 模块解析
  指向宿主副本（0.2.x，含 volatile 扩展）。
- 遗留：实机验收待用户重启 desktop profile 的 GUI 后按 §8 走一遍。
