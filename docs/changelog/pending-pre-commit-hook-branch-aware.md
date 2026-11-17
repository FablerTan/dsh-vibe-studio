---
summary: 提交前钩子按 linked worktree 自动改跑 check:branch，钩子正文落进 dsh-plugin 模板资产并附 hooks:install；文档闸门改用 git-common-dir 推导上级仓根
---

# 提交前钩子感知工作树（R-89 / 提案 0088）

①问题：任务 worktree 里提交必被 `.git/hooks/pre-commit` 拦住——钩子跑的是集成态 `pnpm check`，而分支任务
不许写共享账本（索引行 / 版本 / 构建产物）；同时 `check-docs.mjs` 用 `ROOT/../..` 推上级仓根，worktree 深两层，
`../../AGENTS.md` 一律判悬空。结果是只能 `--no-verify` 提交，闸门形同虚设。

②修复：钩子正文从 `git.js` 的 JS 常量搬进模板资产
`src/assets/templates/dsh-plugin/scripts/githooks/pre-commit`（唯一一份），写入端改为读资产；
钩子比对 `git-dir` 与 `git-common-dir`，在 linked worktree 且项目声明 `check:branch` 时改跑分支态闸门。
模板新增 `scripts/install-hooks.sh` 与 `hooks:install`（幂等同步，worktree 里也装到共享 hooks 目录）。
`check-docs.mjs` 新增 `detectRepoRoot()`：`DSH_PLUGIN_REPO_ROOT` 优先，否则由 `git-common-dir` 回推插件根再取上级。

③断言：host 探针覆盖「生成项目的 `.git/hooks/pre-commit` 与模板副本字节一致」与「主检出 → `check` /
linked worktree → `check:branch` / worktree 无该脚本 → `check`」三组行为（临时仓库 + 假 pnpm，零联网）。

④已知限制：已装好的旧钩子不会自动更新，需 `pnpm hooks:install` 或重新纳管一次；钩子版本化 / 漂移检测另案。
