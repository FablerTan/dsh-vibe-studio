/**
 * dsh-vibe-studio — client 半身（空骨架）
 *
 * 手写的模块注册壳（过渡态）：只把自己挂进 web shell 的 ModuleLoader，未占任何座位。
 *
 * 现状（v0.4.0）：host 数据面与引擎已可用，客户端还没有界面。UI 落地时（R-8 ~ R-12）：
 *  - sidebar.panellist 新增入口（id 建议 vibe-studio，与 main 的 key 对应，联动由宿主侧栏完成）；
 *  - main 新增同名 key 的面板，内部按视图切换主页 / 创建 / 纳管 / 详情；
 *  - 只经 fetch 调 /dsh-vibe-studio/* 路由取数，不在 client 读写文件或跑进程（INV-2）。
 * 之后接 Vite 构建时，源码迁到 src/client.tsx，产物为 lib/client.js（scripts/wrap-client.mjs 包裹），
 * 注册面保持不变。
 */
window.__ModuleLoader__.load({
	id: 'dsh-vibe-studio',
	factory(require) {
		return {
			name: 'dsh-vibe-studio',
			inject: [],
			apply(ctx) {
				// 空骨架：尚未注册任何座位。
			},
		};
	},
});
