# <id>

<displayName>

> 由 dsh-vibe-studio 于 <createdAt> 初始化（模板 dsh-plugin）。这个文件与 AGENTS.md
> 都只是起点，按项目实际情况改写。

## 这个插件做什么

（一句话说明用途，再补两三条能力清单。）

## 激活

```bash
dsh plugin --profile <name> add link:<本目录绝对路径>
# 装完需重启该 profile 的 GUI 才生效
```

## 结构

- `src/index.js`：host 组合根（只做装配）
- `docs/`：长期文档——`README.md`（索引）、`roadmap.md`（需求活账本）、`roadmap-archive.md`（需求存档）、`changes/`（改代码前的提案）、`structure.md`（结构约定）
- `scripts/check.mjs`：提交前检查，`pnpm check` 的实现（零依赖，只用 `node:` 内置）
- `scripts/githooks/pre-commit`：提交前钩子正文（在 linked worktree 里提交时自动改跑 `check:branch`）；
  `pnpm hooks:install` 把它同步到 `.git/hooks/`（幂等，`.git/hooks` 下的副本不入库）
- `vibe-studio.json`：dsh-vibe-studio 的项目锚点（不要删）
- `.agents/skills/`：**项目技能副本**（真实目录）——由插件基础库复制，安装 / 更新 / 删除走工作台「设置 → 技能」；
  推荐五件套 `vibe-studio-plan` / `vibe-studio-proposal` / `vibe-studio-modules` / `vibe-studio-ship` / `vibe-studio-docs`
- `.vibe-studio/`：技能维护的项目数据（若存在）
- `cordis.patch.yml`：bundle patch（把插件行插入 profile roster）
- `AGENTS.md`：给 agent / 人的入口与纪律

## 开发

```bash
pnpm check                       # 完整闸门：src 下每个 .js 语法 + 入口契约 + package.json + 零依赖 + docs 索引 / 死链
node scripts/check.mjs --staged  # 额外检查暂存集（不许提交 .DS_Store / node_modules / 技能缓存）
pnpm hooks:install               # 模板更新后重新安装提交前钩子（幂等）
```

新增 `src/**` 文件不用改检查脚本：它按目录扫描，写坏一个就红。要加新的判据，直接改
`scripts/check.mjs`（判据说明写在文件头部注释里）。

改代码前先看 `docs/`：会改变运行行为的改动先写提案再实现。
