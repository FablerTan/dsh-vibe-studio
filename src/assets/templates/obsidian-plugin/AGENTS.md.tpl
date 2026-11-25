# AGENTS.md — <displayName> 操作手册

给在本仓库工作的 AI agent / 人类开发者的约定。**只写项目结构与硬性规则**；实现细节看源码。

## 0. 先读什么

1. 本文件（目录约定 + 硬规则）；
2. [docs/README.md](docs/README.md)：需求活账本 [docs/roadmap.md](docs/roadmap.md)（存档 [docs/roadmap-archive.md](docs/roadmap-archive.md)）→ 提案状态 [docs/changes/](docs/changes/README.md) → 结构 [docs/architecture.md](docs/architecture.md)；
3. 需要动代码前：确认改的是哪个域、放在哪个文件（见第 1 节）；
4. Obsidian 自身 API（Plugin / ItemView / Vault / requestUrl…）**不要靠猜**：用项目里
   用 `obsidian-docs` 技能查（技能副本在 `.agents/skills/`）。

## 1. 目录约定

| 路径 | 放什么 | 注意 |
|---|---|---|
| `manifest.json` / `versions.json` | 插件清单、最低版本表 | 不要加自定义字段；版本与 package.json 三处一致 |
| `src/main.ts` | 组合根：注册命令 / ribbon / 状态栏 / 设置页 | 不写业务逻辑，按域拆文件 |
| `styles.css` | 插件样式 | 用主题变量 `var(--...)`，不硬编码颜色 / 尺寸 |
| `main.js` | esbuild 产物 | **禁止手改**，只能由 `npm run build` 生成；默认不入库（随 GitHub Release 发布） |
| `scripts/` | 开发工具（check / hooks） | 不放运行时逻辑 |
| `docs/` | 项目文档：`README.md` 索引、`roadmap.md` 需求活账本、`roadmap-archive.md` 需求存档、`architecture.md` 结构 | 新文档必须登记进 `docs/README.md`；`npm run check` 校验索引覆盖与相对链接（范围：索引 + 顶层文档） |
| `docs/changes/` | 代码改动前的提案（draft → approved → done） | **未批准前不要改代码**；每个需求一份，含 ≥ 2 条实现路径对比 |
| `.agents/skills/<name>` | **技能副本**（dsh-vibe-studio 创建 / 纳管时拷入；安装 / 更新 / 删除走工作台「设置 → 技能」） | 随项目入库；不存指向仓库外部的绝对链接；改动正文要把 `version` 改成 `<项目 id>+<基线>` |
| `node_modules/` / `data.json` / `.DS_Store` | 依赖 / Obsidian 运行时设置 / 系统文件 | 不入版本库 |

根目录只应包含：插件运行必需文件（`main.js` / `manifest.json` / `styles.css` / `versions.json`）、
构建配置（`package.json` / `tsconfig.json` / `esbuild.config.mjs` / `eslint.config.mjs`）、
说明（`README.md` / `AGENTS.md` / `LICENSE` / `.gitignore`）与 `src/`、`scripts/`、`docs/`、`.agents/`。

## 2. 硬规则

1. **产物与源码同步**：改 `src/` 后必须 `npm run build`；`npm run check` 会把磁盘上的 `main.js` 与当前源码的内存构建逐字节比对。
   `main.js` 默认不入版本库（官方建议，随 GitHub Release 发布）；若某天决定入库，删掉 `.gitignore` 里的 `main.js`，
   检查会自动切换成「改源码就必须一起提交最新产物」的更强校验。
2. **版本号三处一致**：`manifest.json.version` = `package.json.version` = `versions.json` 的最新键；用 `npm version patch|minor|major` 自动同步（`version-bump.mjs`），`minAppVersion` 变化时才需要新增 `versions.json` 行。
3. **不引入运行时依赖**：`package.json` 只放 `devDependencies`；产物必须自包含（`obsidian`、`electron`、`@codemirror/*`、`@lezer/*`、Node 内置已在 external）。
4. **manifest 保持社区目录合规**：`id` 小写连字符、不含 `obsidian`、不以 `plugin` 结尾；`name` 不含 Obsidian / Plugin；
   `description` ASCII、≤250 字符、以 `.` 结尾；这些由 `npm run check` 校验。
5. **样式**：写进 `styles.css`，用 Obsidian 主题变量，不硬编码颜色 / 尺寸。
6. **技能以真实目录入库**：`.agents/skills/<name>` 是技能副本（由 dsh-vibe-studio 创建 / 纳管时拷入），
   安装 / 更新 / 删除在工作台「设置 → 技能」里做（不要手工维护链接）；副本随项目入库，不要放缓存（`data/cache`）或 `node_modules`。
   改过副本正文就把版本写成 `<项目 id>+<基线>`，这样「更新」不会覆盖本项目定制。
7. **不提交**：`.DS_Store`、`data.json`、`node_modules/`、`skills/*/data/cache/`、临时文件。
8. **提交前检查**：`npm run check` 必须通过（`pre-commit` 钩子跑同一脚本）；不要用 `SKIP_COMMIT_CHECK` 绕过，除非在提交信息里写明理由。
9. **提交信息**：Conventional Commits，`<type>: <一句话>`，例如 `feat: 增加设置页`、`fix: 修正命令 id`。
   `npm version` 生成的提交信息是裸版本号（工具默认）；要符合约定就写 `npm version patch -m 'chore: 发布 %s'`。
10. **文档跟着行为走**：改命令 id / 设置项默认值 / 目录结构 / 构建步骤时，同步 `README.md`、`docs/` 对应文件与本文件；
    新增文档必须登记进 `docs/README.md` 索引。
11. **需求先登记、路径先选、再动代码**：任何会改变运行行为的改动（功能 / BUG / 优化），先
    在 [docs/roadmap.md](docs/roadmap.md) §3「未开工」加一行（`R-<n>`），并在 `docs/changes/` 落一份
    `status: draft` 提案（含 ≥ 2 条实现路径对比）；把路径选项给用户选，选定后才改 `approved` 并开工；
    完成后补「实施记录」改 `done`，roadmap 该行搬到 §2（最近六项），最老的一行搬进
    [docs/roadmap-archive.md](docs/roadmap-archive.md)——活账本只写「现在」，不追加历史。
    例外：只改文档 / 注释 / 格式，或用户当轮已明确指定要改的具体项。

## 3. 验证（改完必做）

```bash
npm run build        # 类型检查 + 生产构建，必须无错误
npm run check        # 版本 / manifest / 类型 / main.js 一致 / docs 索引与链接 / 暂存集
npm run lint         # 官方 eslint 规则，0 error（warning 不阻断）
```

手动回归：在 vault 里重载插件 → 命令 / ribbon 可用 → 设置页能改并持久化 → 卸载后无报错。
