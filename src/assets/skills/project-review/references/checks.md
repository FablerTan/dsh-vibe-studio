# 审阅检查清单（12 个 category）

配合 `project-review` 技能使用：扫描器（本技能目录下的 `scripts/audit.mjs`，安装后可能是 `skills/project-review/scripts/audit.mjs` 或 `.dsh/skills/project-review/scripts/audit.mjs`）只产出**候选**，本文件定义每个 category 该「怎么检测、什么算问题、怎么取证、哪些是误报、默认多严重、最后怎么处理」，供阶段 2 人工复核逐条对照。

约定：

- 本文件按扫描器 findings 的 `category` 取值逐条写，**12 条一个不多一个不少**；每条注明它落在报告哪一章（`1`–`6`）。
- `severity` 取值 `high | medium | low | info`，`confidence` 取值 `mechanical | high | medium | low`；
  人工复核可以改判，但要在报告里写理由。
- 默认值只代表「脚本初判」，不是结论；`info` 项默认只记录，不排期。
- 复核结论写进报告时的章节与字段格式，见 `references/report-template.md`（章节必须与扫描器同名同序）。
- 扫描范围按 category 分档：质量类（`long-file` / `unused-export` / `duplicate-block` / `duplicate-export-name` / `magic-literal`）
  **只扫 `src/` 下的代码文件**（脚手架默认代码在 `src/`；若代码在别的根目录，用 `--root <代码根>` 指定）；结构类、遗留标记、文档类按各自规则（`root-clutter` 只查根目录条目，
  `doc-map-missing` 只拿 `src/` 比对结构文档）。
- `--root <dir>` 指向子目录（如 `src/<域>`）时，质量类退化为扫描该根下全部代码，不再套 `src/` 过滤。
- 全局排除：`.git`、`node_modules`、`.dsh`、`skills`、`dist`、`build`、`coverage`、`.scratch`、`docs/` 下的缓存、`main.js`（构建产物）；排除的目录本身也不报到「根目录杂项」。

## 总表

| # | category | 中文标签 | 报告章节 | 默认 severity | 默认 confidence | 处理方式 |
|---|---|---|---|---|---|---|
| 1 | `long-file` | 超长文件 | `1` | 按行数：≥500 high / ≥300 medium / ≥150 low；唯一默认例外 `src/main.ts` 固定 info | mechanical | 搬运拆分 |
| 2 | `unused-export` | 无调用方导出 | `2` | 0 引用 medium；仅本文件引用 low | high / low | 删（先过确认清单） |
| 3 | `dead-file` | 死文件 | `2` | medium | medium | 删或只记录 |
| 4 | `duplicate-block` | 重复代码块 | `3` | medium | 跨文件 medium / 同文件 low | 收敛（确认等价后） |
| 5 | `duplicate-export-name` | 同名导出 | `3` | low | medium | 改名 / 合并 |
| 6 | `magic-literal` | 重复字面量 | `3` | info | mechanical | 只记录，值得才收敛 |
| 7 | `layer-violation` | 分层违规 | `4` | medium | high（硬违规）/ medium（反向依赖候选） | 搬运 / 抽窄接口 |
| 8 | `barrel` | barrel 文件 | `4` | medium | mechanical | 删 barrel + 改 import |
| 9 | `root-clutter` | 根目录杂项 | `4` | info | mechanical | 归位 / 删 |
| 10 | `todo-marker` | 遗留标记 | `5` | info | mechanical | 只记录 / 转需求 |
| 11 | `doc-missing-file` | 文档断链 | `6` | medium | high | 以代码为准改文档 |
| 12 | `doc-map-missing` | 结构文档缺登记 | `6` | info | low | 文档同步批次补 |

---

## 1. `long-file` — 超长文件（报告 `1`）

- **判定方法**：只扫 `src/` 下的代码文件（工具脚本不计入），按行数给候选：≥150 行提示（`low`）/ ≥300 行建议拆分（`medium`）/ ≥500 行强信号（`high`）；`confidence` 为 `mechanical`；可用 `--top` 控制展示条数。
- **唯一默认例外（脚本已内置）**：`src/main.ts`（组合根）无论多少行都给 `severity: info`，`evidence` 写「组合根，允许超长」。理由：只做注册 / 装配。项目可在报告里自行说明其它例外（必须写理由与后续拆分计划），但脚本默认只认这一个。
- **什么算问题**：行数超判据**且**混了两个以上职责。判据来自 `project-guide` 技能第 5 节：单文件超过约 150 行多半混了两个职责；拆分看「职责数」不看「行数本身」。
- **怎么取证**：`wc -l <file>`；数导出个数；按职责给 import 分组（UI 状态 / 外部调用 / 纯逻辑 / 样式常量）；再看 `git log --oneline -- <file>` 是否总是「两个不相干的改动一起进」。
- **常见误报**：纯类型声明；常量或数据表；组合根 / 状态编排器（脚本已降为 info）；构建产物 `main.js` 与 `skills/` / `scripts/` 下的工具脚本不在扫描范围内。
- **建议严重度**：默认按脚本档位；职责单一的可在报告里下调并写明理由，混职责且改动频繁的可上调到 `high`。`src/main.ts` 已固定为 `info`，不要自行改回 `high`。
- **处理方式**：搬运拆分，进「纯搬运拆分」批次；拆分时禁止改名导出、改 props、改 DOM 结构或类名语义。

## 2. `unused-export` — 无调用方导出（报告 `2`）

- **判定方法**：统计导出符号在本文件之外的引用数；0 引用 → `severity: medium, confidence: high`；仅本文件内引用 → `severity: low, confidence: low`；`default export` 脚本跳过（无法可靠判断）。
- **什么算问题**：导出没人调用，且不是刻意保留的公共 API、对外契约或文档示例。
- **怎么取证**：按下方「无调用方导出删除前确认清单」逐项过；最终以
  `grep -rn "<符号>" src scripts docs AGENTS.md README.md`（排除 `main.js` 与 `node_modules`）只剩声明处作为证据。
- **已知漏报**：脚本按原始文本做词边界计数，**注释或字符串里提到同名标识也会算作引用**，可能把真死码判成「有引用」；
  所以脚本只能初筛，删除前必须人工 `grep` + 读上下文。
- **常见误报**：只在本文件引用（脚本已降级）；被 `docs/` 或技能目录的示例引用；
  被外部调试脚本使用；通过 `import * as` 命名空间使用（grep 不到符号名，要搜命名空间）；
  通过字符串拼名动态调用；导出给其它进程 / 页面 / 外部插件用的全局对象。
- **建议严重度**：默认按脚本；有对外契约风险时先降置信度再核实，不要直接删。
- **处理方式**：删（进「死码清理」批次）；确认被契约保留的改「只记录」，并在报告写明保留理由。

## 3. `dead-file` — 死文件（报告 `2`）

- **判定方法**：文件不在任何 import 链上，按文件名 / 相对路径引用做启发式匹配（`confidence: medium`）。
- **什么算问题**：既不被 import、也不被动态 require / 脚本入口 / 配置引用，且不是入口文件。
- **怎么取证**：`grep -rn "<文件名去掉扩展名>" src scripts`；查 `package.json` 的 scripts 与构建配置的入口；
  查 `docs/` 与技能目录里的引用；最后看 `git log --oneline -- <file>` 判断是不是废弃半成品。
- **常见误报**：入口文件（`src/main.ts`，脚本已排除）；技能脚本（由 `node` 直接执行、不经 import）；
  构建配置引用的文件；`docs/` 里作为示例引用的文件；可重建的数据索引；构建产物。
- **建议严重度**：默认 `medium`；确认是废弃半成品可上调，确认有外部用途则降为 `low` 并只记录。
- **处理方式**：删（死码清理批次）；不确定的只记录，并写清「为什么不敢删」。

## 4. `duplicate-block` — 重复代码块（报告 `3`）

- **判定方法**：重复的连续代码块，按 `--min-block` 设定最小行数（默认 8）；只扫 `src/`。
  置信度分档：**跨文件 `medium` / 同文件 `low`**——同文件的 `evidence` 会注明「同文件内重复，可能是 JSX / 样板结构，
  优先人工判断」，这类通常不是真重复。
- **什么算问题**：语义相同、变更原因相同，两处未来会一起改 → 收敛候选。
- **怎么取证**：定位两处原文；读语义是否真等价（入参 / 边界 / 错误处理）；看归属域（同域就近抽函数，
  跨域才进 `src/shared/`）；看两处是否总在同一次提交里一起改；用 `grep -c` 做前后计数。
- **常见误报**：协议常量 / 文案表；结构相似但语义不同（DTO 投影 vs UI 状态）；相似但演进方向不同的两段；
  JSX / 表格样板（脚本标为同文件 `low` 的多属此类）；测试数据或示例；生成物。**重复块只能当候选**（见下方专节）。
- **建议严重度**：默认 `medium`；没确认等价前不要上调，也不要在报告里写「必须合并」。
- **处理方式**：收敛（最后一批）；跨域抽到 `src/shared/`，同域抽到本域文件；必须证明行为等价并跑手动回归。

## 5. `duplicate-export-name` — 同名导出（报告 `3`）

- **判定方法**：两个以上文件导出同名函数 / 常量 / 类型（`severity: low, confidence: medium`）。
- **什么算问题**：同名但语义不同 → 误 import 风险；同名同义 → 应单点定义。
- **怎么取证**：`grep -rn "export function <name>\|export const <name>" src`；对比两处实现；看调用方 import 自哪个文件。
  注意脚本只统计 `export`：**同名的私有辅助函数不会命中**，这类只能靠人工复核看到；看到同名私有函数时先判断语义是否同源，
  不要当成同名导出问题，真同名同义才收敛。
- **常见误报**：类型与值同名（合法）；不同域的私有辅助函数本来就允许同名；测试替身。
- **建议严重度**：默认 `low`；同名且语义不同、已造成一次误 import 的上调 `medium`。
- **处理方式**：改名或合并——改名会动导出名，**不算纯搬运**，单独小批次或并入收敛批次。

## 6. `magic-literal` — 重复字面量（报告 `3`）

- **判定方法**：同一字面量（≥3 位数字，或长度 ≥4 的标识符式字符串）在 ≥2 个文件出现、合计 ≥3 次
  （`severity: info, confidence: mechanical`）；只扫 `src/` 下的代码文件，**排除 import / require 说明符与注释**。
- **合法集中处（不报）**：`constants.ts` / `config.ts` / `schema.ts` / `defaults.ts` 以及 `/constants/` / `/config/`
  目录下的文件——这些是字面量应有的唯一来源。
- **什么算问题**：该值是共享契约（视图类型、命令 id、类名前缀、端口、缓存时长、防抖时间）却写在合法集中处之外，
  改一处容易漏另一处。
- **怎么取证**：`grep -rn "'<字面量>'" src`（用完整引号形式，避免子串命中）；确认是否已有唯一来源；
  判断它是「契约」还是「恰好相同的字符串」。
- **常见误报**：不同上下文的相同文案；样式数值（大量重复但没有同一语义）；日志前缀；一次性字符串；
  `docs/` / 技能目录里的解释性文本（不在扫描范围）。
- **建议严重度**：固定 `info`，只记录。
- **处理方式**：只记录；确认是契约值的，进「收敛重复」批次抽到唯一来源，并同步文档与 `AGENTS.md` 的默认值表。

## 7. `layer-violation` — 分层违规（报告 `4`）

- **判定方法**：只做两条通用规则：
  (a) `src/` 下非 `main.ts` 的文件 import 了 `src/main`——业务域反向依赖组合根；
  (b) `src/shared/` 下的文件 import 了 `src/shared/` 之外的 `src/` 文件——`shared` 不再是叶子。
  `severity: medium`；`confidence` 硬违规 `high`、候选 `medium`。
- **什么算问题**：出现上述任一 import 方向。`import type` 只取类型也按规则判断，但影响面不同。
- **怎么取证**：
  ```
  grep -rn "from '.*main'" src --include='*.ts*' | grep -v '^src/main'
  grep -rn "from '\.\./" src/shared --include='*.ts*'
  ```
  确认命中是 import 而不是字符串 / 文案里的路径。
- **常见误报**：字符串 / 文案里提到路径；`docs/` 与提案里的代码示例；合法的窄接口（为打破反向依赖专门抽出的接口类型）。
- **建议严重度**：默认 `medium`；形成循环依赖或让 `shared` 彻底失去叶子地位的上调 `high`。
- **处理方式**：按本仓 `docs/architecture.md` 的依赖方向调整（抽窄接口 / 回调注入 / 下沉 `shared/`）；
  参考 `project-guide` 第 7 节「漂移症状 → 纠正」；独立成批，不和其他类混。

## 8. `barrel` — barrel 文件（报告 `4`）

- **判定方法**：`src/` 下出现 `index.ts` / `index.tsx`（`severity: medium, confidence: mechanical`）。
- **什么算问题**：单产物打包下 barrel 只会增加循环依赖风险；若本仓 `docs/architecture.md` 明确允许 barrel，
  报告里说明并跳过。
- **怎么取证**：`find src -name 'index.ts*'`；`grep -rn "from '\./" src` 找目录级 import；确认目标文件是否真是入口。
- **常见误报**：依赖目录里的包；技能目录的索引文件；可重建数据索引；构建产物。
- **建议严重度**：默认 `medium`。
- **处理方式**：删 barrel 并把 import 改到具体文件（纯搬运批次）。

## 9. `root-clutter` — 根目录杂项（报告 `4`）

- **判定方法**：项目根（存在 `manifest.json` 或 `package.json`）出现不在允许清单里的文件 / 目录
  （`severity: info, confidence: mechanical`）；全局排除目录（依赖 / 构建产物）不报。
- **通用白名单**：`main.js`、`manifest.json`、`versions.json`、`styles.css`、`data.json`、`package.json`、
  `package-lock.json`、`pnpm-lock.yaml`、`yarn.lock`、`tsconfig.json`、esbuild / eslint / vitest / jest 等 `*.config` 文件、
  `version-bump.mjs`、`.editorconfig`、`.npmrc`、`.nvmrc`、`.gitignore`、`.gitattributes`、`README.md`、`CHANGELOG.md`、
  `CONTRIBUTING.md`、`LICENSE`、`SECURITY.md`、`AGENTS.md`、`CLAUDE.md`、`.DS_Store`，
  以及标准目录 `src`、`docs`、`scripts`、`skills`、`.dsh`、`.github`、`.vscode`、`test`、`tests`、`__tests__`、
  `assets`、`images`、`locales`、`i18n`、`packages`、`examples`、`fixtures`、`public`、`static`、`types`、`bin`、
  `node_modules`、`.git`。
- **什么算问题**：其它命中（临时文件、备份、草稿脚本、审阅报告落在根目录）→ 报「移到正确目录或删除」。
- **怎么取证**：`ls -1` 对照白名单；`git status --short` 看未跟踪文件；确认 `.gitignore` 是否已覆盖。
- **常见误报**：白名单内的条目本身不会命中；`data.json` 允许存在但通常是运行时数据（别当源码改、别提交）。
- **建议严重度**：固定 `info`。
- **处理方式**：归位（文档 / 脚本进对应目录）或删；审阅报告进 `docs/changes/` 作伴随文件，**不要落根目录**。

## 10. `todo-marker` — 遗留标记（报告 `5`）

- **判定方法**：`TODO` / `FIXME` / `XXX` / `HACK`（`severity: info, confidence: mechanical`）；
  排除文档代码块与技能目录；**只记录，不自动改**。
- **什么算问题**：不是所有标记都算。算问题的是：没有说明原因与清理条件的；与当前行为矛盾的；
  出现在核心链路（启动 / 数据解析 / 对外接口）上的。
- **怎么取证**：读标记所在函数的上下文；看 `docs/roadmap.md` 与 `docs/changes/` 是否已有对应需求；
  用 `git log -S "<标记>"` 看它是何时埋下的。
- **常见误报**：文档或注释里解释性的 "TODO" 字样；英文单词（如 `todos`）；示例代码；刻意保留并已写原因与条件的标记。
- **建议严重度**：默认 `info` 只记录。
- **处理方式**：只记录 / 就地补「为什么 + 何时清」（纯文档批次）/ 转成 `R-<n>` 需求进 roadmap。

## 11. `doc-missing-file` — 文档断链（报告 `6`）

- **判定方法**：检查 `docs/` 顶层 Markdown、`docs/` 下各 `README.md`、仓库根 `README.md` / `AGENTS.md` 里的相对链接，
  指向不存在的文件即断链（`severity: medium, confidence: high`）。**`docs/changes/` 下的历史提案不查**（记的是当时事实）；
  含 `<>` / `$` 的占位符路径、http / 锚点 / mailto 也不查。
- **什么算问题**：正文引用的路径失效 → 下个会话按文档找文件找不到，直接掉进坑里。
- **怎么取证**：报告给的 `file:line` 逐条 `test -e <path>` 复核；锚点（`#分层` 之类）脚本不查，人工点开看；
  用 `grep -rn "<路径>" docs` 找还有谁在引用。
- **常见误报**：历史提案里提到的当时路径（脚本已跳过，人工复核看到也要判定为不断链）；外部 URL；
  环境变量路径；含 `<>` 的占位路径；锚点链接。
- **建议严重度**：默认 `medium`；指向 `AGENTS.md` / `docs/architecture.md` 等入口文档的上调 `high`。
- **处理方式**：以代码为准改文档（文档同步批次）；历史提案保留原样，必要时加「已删除」说明；
  改完更新 `docs/roadmap.md` 的「最后更新」。

## 12. `doc-map-missing` — 结构文档缺登记（报告 `6`）

- **判定方法**：结构文档取第一个存在的 `docs/architecture.md` 或 `docs/development.md`；都没有时给一条
  `info`「缺少结构文档」；有则检查 `src/` 每个顶层目录名与顶层代码文件名是否在该文档中出现，
  未出现报「结构文档缺登记」（`severity: info, confidence: low`，按文件名 / 路径匹配，短名字按词边界匹配，会有合理漏报）。
  比对范围只含 `src/` 下的代码文件，**不含 `src/main.ts`**（组合根不需要逐条登记）。
- **什么算问题**：结构文档是冷启动入口；缺登记 = 下个会话不知道文件存在、也不知道该改哪。
- **怎么取证**：`grep -rn "<目录名或文件名>" docs/architecture.md docs/development.md AGENTS.md`；
  对照本次新增文件清单（`git status --short` / 提案的改动清单）逐条核。
- **常见误报**：纯内部辅助函数 / 小工具确实不必逐条登记；已被上层文件汇总说明覆盖的拆分文件；
  `scripts/` / `skills/` 下的文件不要求进 src 地图（本来也不在比对范围）。
- **建议严重度**：固定 `info`，默认只记录。
- **处理方式**：文档同步批次补一行；过细的只记录，并在报告里说明判断标准。

---

## 超长文件的判定例外

行数只是信号，**职责数**才是判据。默认只允许 `src/main.ts`（组合根）作为例外：注册 / 装配天然收敛在一个入口，
拆开反而增加跳转成本；脚本对它固定输出 `severity: info`，`evidence` 写「组合根，允许超长」，报告里引用这条理由即可。
其它超长文件若本次放过，必须在报告里写明理由与后续拆分计划（例如「状态编排器，拆开会产生跨文件状态同步；
若继续增长，把纯逻辑搬进纯函数」），不能默默放过。

另外两类**不算候选**：构建产物（`main.js`）与可重建数据。纯类型声明文件超长按 `low` 处理。

## 无调用方导出删除前的确认清单

按顺序过，任一项命中即**不删**，改为「只记录」并写清保留理由：

1. **全仓文本搜索**：`src` / `scripts` / `docs` / 技能目录 / `styles.css` / `README.md` / `AGENTS.md`；
   排除 `main.js`（构建产物会命中）与 `node_modules`。
2. **同文件内引用**：只在定义文件内使用 → 不是「无调用方」，是「该降级为私有」或「整段死代码」，结论不同。
3. **动态引用**：字符串拼名调用（`obj[name]`）、`import * as` 命名空间、事件总线注册、反射式加载、`eval`。
4. **对外契约**：是不是导出给外部 API / 其它仓库 / 页面全局对象 / 命令 id 用的？插件侧包装可以删，**契约面不能删**
   （先降置信度再核实）。
5. **数据文件格式**：会不会影响 `data.json` 等持久化数据的读写或迁移？
6. **DOM 与 CSS 类名**：有没有被 `styles.css` 或外部 CSS 依赖？
7. **文档与技能**：`docs/` / 技能目录的示例或排障片段是否在教用户用它？
8. **外部脚本 / 其它仓库**：用户自备的脚本、其它仓库的调用方。
9. **历史意图**：`git log -S "<符号>"` 看它是不是刚加的、是否有提案要求保留。
10. **删除后验证**：`npm run build` + `npm run check` + `grep` 证据，必要时跑一次相关手动回归。

## 为什么重复代码块只能当「候选」

- **相同文本 ≠ 相同语义**：DTO 投影、UI 状态、协议解析经常长得很像但演进方向不同，合并后一处变更会污染另一处。
- **重复本身可能是设计**：两侧各自持有拷贝，可能是为了保持契约边界与独立发布。
- **收敛有成本**：抽公共函数会引入参数搬运、增加间接层，收益低于成本时应该「只记录」。
- **判断标准**只有一条：**它们是否因为同一个原因而改变**。会一起改 → 收敛；不会 → 保持独立。
- 所以报告里写「重复块，疑似等价，建议复核」，不要写「必须合并」；确认等价后再进「收敛重复」批次。

## 文档漂移的修复纪律

1. **以代码为准**：文档与代码冲突时改文档，不改代码来迁就文档；若代码行为本身是错的，另立 `R-<n>` 需求，
   不要用「改文档」掩盖 bug。
2. **同批改完**：受影响文档一次改齐（`AGENTS.md` / `docs/architecture.md` / `docs/README.md` / `docs/roadmap.md` /
   `docs/changes/README.md` / `skills/README.md` 等，若有该文件），不要留「下次再说」。
3. **更新 roadmap 时间戳**：修改 `docs/roadmap.md` 顶部「最后更新」；状态与里程碑只在这里维护。
4. **不写会过期的细节**：优先描述职责与约定，行号与实现细节以源码为准（`docs/README.md` 的维护约定）。
5. **改完复验**：`grep` 原词确认旧说法已消失；`test -e` 确认新路径存在；锚点链接人工点开。
6. **历史提案不改**：`docs/changes/` 里 `done` / 历史记录保持原样（它记录的是当时事实），只在必要时加一句「已删除」。

> 扫描器只是候选清单：语义重复、职责混装、文档说法错误这些「人读」部分仍靠人工复核；本文件的默认值也不是结论，
> 最终以复核结论为准。
