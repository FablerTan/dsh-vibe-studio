/**
 * dsh-project-init — client 半身（空骨架）
 *
 * 手写的模块注册壳（过渡态）：只把自己挂进 web shell 的 ModuleLoader，未占任何座位。
 * 规划（v1，尚未实现）：
 *  - sidebar.panellist 新增 { id: 'project-init', order: 20 } 入口；
 *  - main 新增 key 'project-init' 面板（id 与左栏入口相等，联动由宿主侧栏完成）。
 * 之后接 Vite 构建时，源码迁到 src/client.tsx，产物为 lib/client.js（scripts/wrap-client.mjs 包裹），
 * 注册面保持不变。
 */
window.__ModuleLoader__.load({
	id: 'dsh-project-init',
	factory(require) {
		return {
			name: 'dsh-project-init',
			inject: [],
			apply(ctx) {
				// 空骨架：尚未注册任何座位。
			},
		};
	},
});
