#!/bin/sh
# dsh-vibe-studio — 把 scripts/githooks/ 下的钩子同步到当前仓库的 .git/hooks/（幂等）
#
# 用法：pnpm hooks:install（或 sh scripts/install-hooks.sh）
# 插件创建 / 纳管项目时已经写过一次；模板更新后跑这个命令重新同步即可。
# 钩子正文只有 scripts/githooks/<name> 一份，这里只做「内容一致就跳过、不一致就覆盖」。
# 非 git 仓库、或模板缺失时静默跳过（exit 0）——绝不在无关目录写 hooks。
# linked worktree 里也能用：hooks 目录取 git-common-dir（worktree 共享主检出的 .git/hooks）。

root="$(git rev-parse --show-toplevel 2>/dev/null)" || {
  echo "[hooks] 非 git 仓库，跳过"
  exit 0
}
gitdir="$(git rev-parse --git-common-dir 2>/dev/null)" || gitdir=".git"
case "$gitdir" in
  /*) hooks_dir="$gitdir/hooks" ;;
  *) hooks_dir="$root/$gitdir/hooks" ;;
esac
mkdir -p "$hooks_dir" 2>/dev/null || true

installed=0
for name in pre-commit post-commit; do
  template="$root/scripts/githooks/$name"
  if [ ! -f "$template" ]; then
    echo "[hooks] 找不到模板（$template），跳过 $name"
    continue
  fi
  target="$hooks_dir/$name"
  if [ -f "$target" ] && cmp -s "$template" "$target"; then
    echo "[hooks] $name 已是最新（内容一致，跳过）"
    continue
  fi
  cp "$template" "$target" && chmod +x "$target" || {
    echo "[hooks] 安装失败：$target"
    exit 1
  }
  installed=$((installed + 1))
  echo "[hooks] 已安装 $name → $target"
done

if [ "$installed" -eq 0 ]; then
  echo "[hooks] 两个钩子都已是最新（pre-commit / post-commit）"
fi
exit 0
