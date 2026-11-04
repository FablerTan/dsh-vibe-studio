# lib/ — 构建产物（当前只有 client.js）

本目录**不放手写源码**。手写源码全在 [`../src/`](../src/)：

- `client.js`（v0.6.0 起）：由 [`../scripts/build-client.mjs`](../scripts/build-client.mjs) 把
  `src/client/**`（model / viewmodel / view / app.js）按固定顺序拼装成一个 classic script，
  包成宿主认识的 `window.__ModuleLoader__.load({ id, factory })` 注册；**零第三方依赖**。
- host 侧入口仍指向 `src/index.js`；将来 host 若改走构建，产物也落在这里。
- 产物随源码一起提交（插件通过 `link:` 从仓库目录加载，`lib/` 必须自包含）；改了 `src/client/**`
  必须重新运行 `node scripts/build-client.mjs`，`pnpm check` 与 `build-client.mjs --check` 会挡住不一致。

规则与原因见 [`../docs/structure.md`](../docs/structure.md) 与 [`../AGENTS.md`](../AGENTS.md)。
