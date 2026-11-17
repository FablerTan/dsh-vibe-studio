#!/bin/sh
# dsh-vibe-studio — 把 scripts/githooks/pre-commit 同步到当前仓库的 .git/hooks/（幂等）
#
# 用法：pnpm hooks:install（或 sh scripts/install-hooks.sh）
# 插件创建 / 纳管项目时已经写过一次；模板更新后跑这个命令重新同步即可。
# 非 git 仓库、或模板缺失时静默跳过（exit 0）——绝不在无关目录写 hooks。
# linked worktree 里也能用：hooks 目录取 git-common-dir（worktree 共享主检出的 .git/hooks）。

root="$(git rev-parse --show-toplevel 2>/dev/null)" || {
  echo "[hooks] 非 git 仓库，跳过"
  exit 0
}
template="$root/scripts/githooks/pre-commit"
if [ ! -f "$template" ]; then
  echo "[hooks] 找不到模板（$template），跳过"
  exit 0
fi

gitdir="$(git rev-parse --git-common-dir 2>/dev/null)" || gitdir=".git"
case "$gitdir" in
  /*) hooks_dir="$gitdir/hooks" ;;
  *) hooks_dir="$root/$gitdir/hooks" ;;
esac
target="$hooks_dir/pre-commit"

if [ -f "$target" ] && cmp -s "$template" "$target"; then
  echo "[hooks] pre-commit 已是最新（内容一致，跳过）"
  exit 0
fi

mkdir -p "$hooks_dir" && cp "$template" "$target" && chmod +x "$target" || {
  echo "[hooks] 安装失败：$target"
  exit 1
}
echo "[hooks] 已安装 pre-commit → $target"
