# lib/ — 构建产物预留目录（当前为空）

本目录**不放手写源码**。手写源码全在 [`../src/`](../src/)：

- 现在：运行时入口 `main` 与 `exports` 均指向 `src/`，本目录为空；
- 将来：client 半身接 Vite 构建链后，`src/client.tsx` 的产物（`client.js`）落到这里，
  host 若改走构建也在这里落 `index.js`。产物随源码一起提交（插件通过 `link:` 从仓库目录加载）。

规则与原因见 [`../docs/structure.md`](../docs/structure.md) 与 [`../AGENTS.md`](../AGENTS.md)。
