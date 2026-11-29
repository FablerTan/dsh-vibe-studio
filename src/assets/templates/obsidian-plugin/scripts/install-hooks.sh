#!/bin/sh
# <displayName> — 安装 git hooks 到 .git/hooks/（幂等；纯 shell 文件操作）
#
# 用法：sh scripts/install-hooks.sh
# 挂载点：package.json 的 postinstall（npm install 自动执行）与 hooks:install（手动）。
# 非 git 仓库、或本目录不是插件根（模板缺失）时静默跳过、exit 0——
# 绝不在无关仓库里写 hooks。

root="$(git rev-parse --show-toplevel 2>/dev/null)" || {
	echo "[hooks] 非 git 仓库，跳过 hooks 安装"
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
