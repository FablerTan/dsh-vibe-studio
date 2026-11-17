---
status: done
created: 2026-11-17
approved: 2026-11-17
scope: src/host/capabilities/projects/model, src/assets/templates/dsh-plugin, scripts
requires: R-89
summary: 提交前钩子感知 linked worktree 改跑 check:branch，钩子正文落进 dsh-plugin 模板资产；文档闸门按 git-common-dir 推导上级仓根
issue: 任务 worktree 里提交被集成态闸门拦住（链接深度 + 索引缺行），只能 --no-verify 绕过
---

# 0088 提交前钩子按工作树切换闸门（R-89）

> 并行分支纪律（v0.68.0）：分支只写本提案与分片，不要改 `README` / `package.json` / `roadmap` / 索引 / 台账 index；
> 版本条目写成 `docs/changelog/pending-<slug>.md`，由合并点的 `node scripts/integrate.mjs` 分配版本号。

> 关联需求：[R-89](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)

## 1. 背景与问题

插件在纳管 / 创建项目时写 `.git/hooks/pre-commit`（D14），内容是「跑 `pnpm check`」。这份钩子为
**被纳管的普通项目**而写，本身没错；错的是本仓的三重身份叠在一起：既是插件、又被自己纳管、又在
`.agents/worktrees/<task>` 里并行干活。于是任何一次任务分支提交都被钩子拦下，只能 `--no-verify` 绕过
（v0.79.1 的两个 docs-only 提交都走了这条路）。

三层独立原因（任一层都足以让提交变红）：

1. **闸门模式错位**：`pnpm check` 是集成态；分支任务只许写自己的分片，共享账本（`changes/README.md` 索引行、
   `modules/index.json`、`lib/client.js`、版本横幅）归合并点。要让它绿就得写索引行，写了就违反分支纪律。
   实测：worktree 里 `node scripts/check-docs.mjs` → `docs/changes/README.md 未登记提案 0087`。
2. **目录深度假设**：`check-docs.mjs` 用 `resolve(ROOT, '../..')` 推上级仓根；worktree 比主检出深两层，
   `../../AGENTS.md` 一律判悬空（README / AGENTS 共 5 条），与分支纪律无关，纯文档分支也会红。
3. **钩子一次性写入、无升级通道**：`writeFile(..., { flag: 'wx' })` + 「存在即跳过」，模板改进后老项目不会更新；
   且钩子正文是 `git.js` 里的 JS 字符串常量，与模板资产里的 `scripts/check.mjs` 各管一摊，用户看不到、改不了。

附带副作用：钩子里 `build-client.mjs` 是写盘版，被拦的提交尝试已经重写过 `lib/client.js`（合并点拥有的产物），
源码改过时会悄悄弄脏工作区。

## 2. 目标与非目标

- 目标 1：任务 worktree 里提交自动跑分支态闸门，不再需要 `--no-verify`。
- 目标 2：钩子正文只有一份，落在 `dsh-plugin` 模板资产里，随脚手架进入生成项目，并提供幂等同步入口。
- 目标 3：文档闸门在 worktree 里也能正确定位上级仓根（不依赖人肉 `DSH_PLUGIN_REPO_ROOT`）。
- 非目标：不改 D14（`.git/hooks/pre-commit` 仍不入库）；不做钩子版本号 / 漂移检测 UI（路径 C，另案）；
  不动 `obsidian-plugin` 模板自带的 npm 钩子（它由 postinstall 安装，与本次闸门无关）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 是 | 钩子正文从 JS 常量改为模板资产这一份；`installPreCommitHook` 只读资产、不再内嵌文本 |
| INV-2 双半身单向契约 | 否 | 未新增路由 / 信封字段；client 不参与 |
| INV-3 永不 crash boot | 是 | 资产缺失时 `readFile` 抛错，由 `apply` 现有的 try/catch 计入降级诊断，不 crash、不静默放行 |
| INV-4 零外部运行时依赖 | 否 | 钩子是 `/bin/sh`，只用 `pnpm` / `git` / `grep`；模板仍零依赖 |
| INV-5 副作用只在用户点击后 | 是 | 写钩子仍只在 apply（用户点「执行」）时发生；`hooks:install` 是用户显式命令 |
| INV-6 长任务不阻塞 | 否 | 未新增 job |
| INV-7 面板与工具共用 operation 层 | 否 | 未新增 operation |
| INV-8 文档与代码同变更 | 是 | 本提案 + `pending` 版本分片 + 模板 README；共享账本（索引 / roadmap R 行 / 版本横幅）留给合并点 |
| INV-9 先提案后代码 | 是 | 本提案即为其产物（用户 2026-11-17 选路 B） |
| 红线 R-A ~ R-J | 无 | 未改锚点、未写项目数据目录、未引第三方依赖 |

## 4. 实现路径调研（用户已选 B）

| 路径 | 做法 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| A | 只修 `check-docs.mjs` 的仓根推导 | 1 个脚本 | 解决深度问题；worktree 提交仍被「索引缺行」拦，`--no-verify` 继续存在 | 不足 |
| **B** | A + 钩子按 linked worktree 切 `check:branch`，钩子正文落进模板资产 + `hooks:install` | `git.js`、`check-docs.mjs`、模板 3 个文件、探针 | 已装的旧钩子需一次重装才生效（D14 的钩子不入库 → 无法自动升级）；其余项目零行为变化（无 `check:branch` 时仍跑 `check`） | **选中** |
| C | B + 钩子版本号与漂移检测 UI | 再加 project 配置面 / client 面板 / 探针 | 彻底，但跨能力面明显变大 | 另案 |

**判据**：worktree 判据用 `git rev-parse --git-dir` 与 `--git-common-dir` 归一化后是否相等（linked worktree 的
git-dir 在 `.git/worktrees/<name>`，主检出则是 `.git` 本身）；脚本存在性用 `grep -q '"check:branch"' package.json`
判定。两者都在钩子内部完成，不引入新配置项（避免与 C 的版本化混在一起）。

## 5. 实现要点

1. **资产（唯一正文）**：`src/assets/templates/dsh-plugin/scripts/githooks/pre-commit`
   —— 默认 `pnpm check`；linked worktree + 项目声明 `check:branch` 时改跑 `pnpm check:branch` 并打印一行提示；
   `pnpm` 缺席时退回 `node --check src/index.js`（不静默放行）。
2. **幂等同步**：`src/assets/templates/dsh-plugin/scripts/install-hooks.sh` + 模板 `package.json` 的
   `hooks:install`；hooks 目录取 `git-common-dir`（worktree 与主检出共用），内容一致则跳过。
3. **写入端**：`src/host/capabilities/projects/model/git.js` 删掉内嵌 `PRE_COMMIT_HOOK` 常量，
   改为读资产（`PRE_COMMIT_HOOK_ASSET` + `preCommitHookText()`），仍以独占写（`wx`）+ `chmod 755` 落盘。
4. **闸门**：`scripts/check-docs.mjs` 的 `detectRepoRoot()` 用 `git-common-dir` 回推插件根再取上级；
   `DSH_PLUGIN_REPO_ROOT` 仍优先；git 不可用时退回旧口径。
5. **断言**：host 探针新增「钩子正文来自模板资产」「linked worktree → `check:branch` / 主检出 → `check` /
   worktree 无该脚本 → `check`」三组行为断言（临时仓库 + 假 `pnpm`，零联网）。
6. **本仓落地**：手工把新钩子装进本仓 `.git/hooks/` 一次（不入库），此后可用模板里的 `install-hooks.sh` 同步。

## 6. 验收

- `node scripts/check-docs.mjs --branch`：worktree 里**不带**环境变量即通过（不再有 5 条悬空链接）。
- 临时仓库三组断言：主检出 `PNPM:check` / linked worktree `PNPM:check:branch` / 无 `check:branch` 的 worktree `PNPM:check`。
- 生成项目里 `scripts/githooks/pre-commit` 与 `.git/hooks/pre-commit` 字节一致（单一来源可核对）。
- 本仓在 worktree 里提交一次**不带** `--no-verify`，钩子自动跑 `check:branch` 并通过（本次提交即验收）。
- 合并点：`pnpm integrate` 补 `changes/README.md` 索引行、`R-89` roadmap 行、版本条目与 `modules/index.json`。

## 7. 风险与回退

- 旧钩子不会自动更新：本项目属于已知限制，交付说明里给出 `pnpm hooks:install`；对**已纳管**项目插件不重写钩子（D14），
  需要时由用户手工同步。
- 钩子在 worktree 里跑 `check:branch` 会跑完整分支闸门（双探针等），提交变慢；与 `pnpm check` 同量级，可接受。
- 回退：`git revert` 本提交；钩子正文回到 `git.js` 内嵌常量，`check-docs.mjs` 回到 `ROOT/../..`。
  `.git/hooks/` 下的副本手工删掉即恢复旧行为（D14 不入库 → 回退无残留）。

## 8. 拍板记录

- 2026-11-17：用户选**路径 B**（A + 钩子按 linked worktree 切闸门），并要求把钩子正文同步进 `dsh-plugin` 模板资产
  （而非只留在插件 JS 里）。C 的版本化 / 漂移检测不做，留作后续需求。
- 2026-11-17：合并入 `main`，随 v0.80.0 发布（`pnpm integrate` 分配版本）。
