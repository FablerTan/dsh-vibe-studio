# AGENTS.md — <id>

> 给 AI 代理与人类开发者的入口：**动手前先读本文件**。
> 项目由 dsh-vibe-studio 于 <createdAt> 初始化（模板 dsh-plugin）；下面是起点，按实际补齐。

## 0. 目录 / 文件用途

| 路径 | 用途 | 规则 |
|---|---|---|
| `src/` | 全部手写源码 | 唯一源码位置；入口只做装配 |
| `cordis.patch.yml` | bundle patch | 把插件行插入 profile roster |
| `README.md` | 总览 / 用法 / 版本历史 | 行为变化必须同变更更新 |
| `AGENTS.md` | 本文件：入口与纪律 | 结构 / 验收方式变化时同变更更新 |

## 1. 文档在哪

- 总览与用法：`README.md`
- 长期文档：`docs/`（按需新建，一文档一主题；新增时在索引里登记）
- 正式需求规格：`openspec/specs/`（初始化 openspec 后再用）

## 2. 硬性纪律

1. **入口只做装配**：业务逻辑放 `src/host/`（controller / model）或 `src/client/`。
2. **永不 crash boot**：`apply(ctx)` 取不到服务时静默返回，不抛错。
3. **零外部运行时依赖**：host 只用 `node:` 内置模块。
4. **提交前跑 `pnpm check`**：闸门见 `package.json` 的 `scripts.check`；任一环红 = 未完成。
5. **提交纪律**：Conventional Commits、中文 subject；每完成一个操作就提交。

## 3. 验收

```bash
pnpm check
node --check src/index.js
```
