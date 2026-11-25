# 项目文档

本目录存放**需要长期维护、会随实现变化**的说明；根目录 [README.md](../README.md) 只保留插件介绍与快速开始，细节都在这里。
**动代码前先看这里**：新需求先登记到 [roadmap.md](roadmap.md) §3，会改运行行为的改动先在 [changes/](changes/README.md) 写提案。

| 文档 | 内容 |
|---|---|
| [roadmap.md](roadmap.md) | 需求账本（活文档）：当前阶段 / 最近六项滚动窗口 / 未开工 / 非目标 / 维护规则 |
| [roadmap-archive.md](roadmap-archive.md) | 需求存档（历史快照）：已完成的 `R-<n>` 一行一条，平时不必读 |
| [changes/](changes/README.md) | **变更提案**：改代码前先写（含 ≥ 2 条实现路径对比），用户选路后再执行；含模板与编号索引 |
| [structure.md](structure.md) | 项目结构：目录职责、分层与单向依赖、新文件往哪落 |

## 维护约定

- **需求先登记、路径先选**：任何会改变运行行为的改动（功能 / BUG / 优化）先在 [roadmap.md](roadmap.md) §3「未开工」登记 `R-<n>`，
  再在 [changes/](changes/README.md) 按模板写提案；把 ≥ 2 条实现路径给用户选，选定后才改代码。只改文档 / 注释 / 格式不用。
- **活文档只写「现在」**：完成后该行从 §3 搬到 §2（最近六项窗口），最老的一行搬进 [roadmap-archive.md](roadmap-archive.md)；
  不删号、不重编，历史只进存档与 README「版本历史」。
- **索引先行**：新增文档必须登记到上面的表；`pnpm check` 会校验索引覆盖所有顶层文档，以及索引与顶层文档里的相对链接不悬空。
- **文档跟着行为走**：命令 / 设置项 / 目录结构 / 构建步骤变化 → 同步本目录对应文件与 [AGENTS.md](../AGENTS.md)。
- **状态只在一处维护**：需求状态只写 [roadmap.md](roadmap.md)；提案状态只写在提案 frontmatter 与 [changes/README.md](changes/README.md) 索引表。
- **不抄版本号**：当前版本以 [package.json](../package.json) 为准，文档里不复述（复述就会漂）。
- **链接用相对路径**：GitHub 上能直接点开。
- **不写会过期的细节**：优先写职责、约定与判断依据；具体行号与实现以源码为准。
