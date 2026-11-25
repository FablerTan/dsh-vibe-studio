# AGENTS.md — <id>

> 给 AI 代理与人类开发者的入口：**动手前先读本文件**。
> 项目由 dsh-vibe-studio 于 <createdAt> 初始化（模板 dsh-plugin）；下面是起点，按实际补齐。

## 0. 目录 / 文件用途

| 路径 | 用途 | 规则 |
|---|---|---|
| `src/` | 全部手写源码 | 唯一源码位置；入口只做装配，业务逻辑按层拆文件（落位见 `docs/structure.md`） |
| `vibe-studio.json` | dsh-vibe-studio 的项目锚点 | **不要删、不要改 `id`**：它是「被插件管理」的唯一判定 |
| `.agents/skills/` | **项目技能副本**（真实目录） | 由 dsh-vibe-studio 复制 / 更新（工作台「设置 → 技能」）；随项目入库；改了正文就把 `version` 写成 `<项目 id>+<基线>` |
| `.vibe-studio/` | 技能维护的项目数据（若存在：status / modules / sketch） | 由技能写、插件只读；`mcp.json` 例外（设置页保存） |
| `docs/` | 长期文档：`README.md`（索引）、`roadmap.md`（需求活账本）、`roadmap-archive.md`（需求存档）、`changes/`（提案）、`structure.md`（结构） | 新增文档登记 `docs/README.md`；会改运行行为的改动先写 `docs/changes/` 提案 |
| `scripts/check.mjs` | 提交前检查（`pnpm check` 的实现） | 只读检查；要加判据就改它，判据写在文件头部注释里 |
| `cordis.patch.yml` | bundle patch | 把插件行插入 profile roster |
| `README.md` / `AGENTS.md` | 总览 / 本文件 | 行为或结构变化时同变更更新 |

## 1. 文档在哪

- 总览与用法：`README.md`
- 长期文档：`docs/`（索引 `docs/README.md`；需求活账本 `docs/roadmap.md` + 存档 `docs/roadmap-archive.md`；提案 `docs/changes/`；结构 `docs/structure.md`）
- 技能：副本在 `.agents/skills/`，由插件基础库复制（工作台「设置 → 技能」安装 / 更新 / 删除）；可用 `/技能名` 或按描述触发。
  开发循环推荐五件套（创建时勾选）：`vibe-studio-plan`（计划姿态）→ `vibe-studio-proposal`（提案成文）→
  `vibe-studio-modules`（复用判断）→ `vibe-studio-ship`（收尾）→ `vibe-studio-docs`（文档归属）

## 2. 硬性纪律

1. **入口只做装配**：`src/index.js` 只写 `name` + `apply`；业务逻辑拆到 `src/host/`（controller / model）或 `src/client/`（viewmodel / view）。要加 client 半身时，同时补构建链与 `package.json` 的 `exports["./client"]` / `dsh.client`，别只建目录。
2. **永不 crash boot**：`apply(ctx)` 取不到服务时静默返回，不抛错。
3. **零外部运行时依赖**：host 只用 `node:` 内置模块；确需 peer 依赖时先确认宿主提供，并在 `peerDependencies` 声明。
4. **文档与代码同变更**：改了行为 / 结构 / 验收方式，同一次提交更新 `README.md`、本文件与 `docs/` 对应处。
5. **先登记后改码**：会改运行行为的改动，先在 `docs/roadmap.md` §3「未开工」登记 `R-<n>`，再在 `docs/changes/` 写提案（含 ≥ 2 条实现路径）→ 用户选路后再实现；完成后把该行搬到 §2（最近六项），最老的一行搬进 `docs/roadmap-archive.md`——活账本只写「现在」，不追加历史。只改文档 / 注释 / 格式不用。
6. **提交前跑 `pnpm check`**（= `node scripts/check.mjs`）：覆盖 `src/` 下每个 `.js` 的语法、入口契约（`name` / `apply`）、`package.json` 结构、零运行时依赖、`docs/` 索引与死链。新增源文件不用改脚本——它会自动扫到。
7. **提交纪律**：Conventional Commits、中文 subject；每完成一个操作就提交。
8. **不自行 kill / 重启 DSH**：装配 / 依赖加载变化需要重启 profile 的 GUI 时，写进交付说明交给用户。

## 3. 验收

```bash
pnpm check                       # 完整闸门（= node scripts/check.mjs）
node scripts/check.mjs --staged  # 额外检查暂存集（提交前钩子用同样入参）
node --check src/index.js        # 没有 pnpm 时的最小兜底
```
