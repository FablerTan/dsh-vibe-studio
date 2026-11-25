# 文档

> 本项目由 dsh-vibe-studio 初始化（模板 `xcode-app`）。本目录只放稳定结论；
> 命令与接手顺序在根 `AGENTS.md` / `README.md`。

## 索引

| 文档 | 内容 |
|---|---|
| [`roadmap.md`](roadmap.md) | 需求账本（活文档）：当前阶段 / 最近六项滚动窗口 / 未开工 / 非目标 / 维护规则 |
| [`roadmap-archive.md`](roadmap-archive.md) | 需求存档（历史快照）：已完成的 `R-<n>` 一行一条，平时不必读 |
| [`changes/template.md`](changes/template.md) | 会改运行行为的提案模板；提案放 `changes/NNNN-slug.md` |
| [`../README.md`](../README.md) | 打开 / 构建 / 测试 / 目录结构 |
| [`../AGENTS.md`](../AGENTS.md) | 接手顺序 / 工作流约定 / Xcode 命令 / 提交边界 |

## 规则

- 新文档在本索引登记；不在仓库根目录放散落 md。
- 活文档只写「现在」：已完成项随滚动窗口搬进 `roadmap-archive.md`，版本 / 日期流水进 README「版本历史」。
- 不复制 `AGENTS.md` 的命令与边界；要引用就写相对链接。
- `.vibe-studio/` 是插件数据（状态 / 台账 / 页面 / 旁注），不是文档目录。
