# <displayName>

<description>

一个 Obsidian 插件（id `<id>`，最低支持 Obsidian <minAppVersion>）。

## 目录结构

```text
.
├── manifest.json / versions.json   # 插件清单与最低版本表（发布必需）
├── main.js                         # esbuild 构建产物：只能由 npm run build 生成，不要手改（默认不入版本库）
├── styles.css                      # 插件样式
├── src/main.ts                     # 组合根：注册命令 / ribbon / 设置页
├── scripts/
│   ├── check.mjs                   # 提交前检查（npm run check）
│   ├── install-hooks.sh            # 安装 pre-commit 钩子（npm install 自动执行）
│   └── githooks/pre-commit         # 钩子模板
├── docs/                           # 项目文档：索引 / roadmap / changes 提案 / 结构说明
└── .agents/skills/                 # 给 agent 的技能副本：真实目录（创建 / 纳管拷入，可在工作台设置页管理）
```

## 开发

```bash
npm install          # 安装依赖，并自动装好 pre-commit 钩子
npm run dev          # 监听 src/，改动后自动重建 main.js
npm run build        # 类型检查 + 生产构建（必须无错误）
npm run check        # 提交前检查（版本一致 / manifest 合规 / 类型 / main.js 与源码一致 / docs 索引与链接）
npm run lint         # 官方 eslint-plugin-obsidianmd
npm version patch    # 同步 manifest.json + versions.json 的版本号（然后 npm run build）
```

开发循环：改 `src/` 后 `npm run dev` 会重建 `main.js`，但 Obsidian **不会自动重载** ——
到「第三方插件」里把本插件关掉再打开；**改过 `manifest.json` 必须重启 Obsidian**。

把插件装进 vault 调试：把整个目录（或软链接）放到
`<vault>/.obsidian/plugins/<id>/`，确认目录里有 `main.js` / `manifest.json` / `styles.css`，
然后在 Obsidian 的「第三方插件」里启用 / 重载。

## 技能

`.agents/skills/` 里是给 AI agent 的技能副本（每个子目录一个 `SKILL.md`），由 **dsh-vibe-studio 在创建 / 纳管时拷入真实目录**，
项目可独立分发 / 换机器。技能由插件的**基础库**提供，安装 / 更新 / 删除在工作台的「设置 → 技能」里做；
副本的 `version` 记录基线版本，本项目改动后写成 `<项目 id>+<基线>`（不会被更新覆盖）。

## 文档

需求与提案记在 [docs/](docs/README.md)：新需求先登记 [docs/roadmap.md](docs/roadmap.md) §3「未开工」，
会改行为的改动先在 [docs/changes/](docs/changes/README.md) 写提案（含 ≥ 2 条实现路径）再动手；
已完成项随滚动窗口搬进 [docs/roadmap-archive.md](docs/roadmap-archive.md)（活账本只写「现在」）。
结构说明见 [docs/architecture.md](docs/architecture.md)。新增文档必须登记进 [docs/README.md](docs/README.md)
（`npm run check` 会校验索引覆盖与相对链接）。

## 提交与发布

- `pre-commit` 会执行 `npm run check -- --staged`，不通过就拒绝提交；确需绕过用
  `SKIP_COMMIT_CHECK=1 git commit …`，并在提交信息里写明理由。
- `main.js` 按官方建议**不进版本库**（`.gitignore` 已忽略），发布时作为 GitHub Release 附件上传：
  Release 的 tag 必须等于 `manifest.version`（不带 `v`），附件至少 `main.js` + `manifest.json`（`styles.css` 有则加）。
  若团队约定产物入库：删掉 `.gitignore` 里的 `main.js`，`npm run check` 会自动改成「改源码就要一起提交最新产物」的校验。

## 许可

MIT — 见 [LICENSE](LICENSE)。
