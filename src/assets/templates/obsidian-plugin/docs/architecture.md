# 项目结构

> 初始骨架由 dsh-vibe-studio（模板 `obsidian-plugin`）生成；本文记录**目录职责与落位规则**，实现细节以源码为准。结构变化时同步更新本文件。

## 当前结构

```text
<id>/
├── manifest.json / versions.json   # 插件清单与最低版本表（发布必需）
├── src/main.ts                     # 组合根：注册命令 / ribbon / 状态栏 / 设置页
├── styles.css                      # 插件样式（只用主题变量）
├── scripts/                        # 开发工具：check / hooks / skills 链接
├── docs/                           # 本目录：索引、roadmap 活账本 + 存档、changes 提案、结构说明
├── .agents/skills/                 # 技能副本（创建 / 纳管拷入；工作台「设置 → 技能」管理）
└── main.js                         # esbuild 产物（默认不入库，随 Release 发布）
```

## 分层与单向依赖

按**职责域**拆 `src/`，`src/main.ts` 只做组合根：

| 位置 | 放什么 | 约束 |
|---|---|---|
| `src/main.ts` | 插件生命周期、注册命令 / ribbon / 设置页、把结果映射成 Notice | 不写业务逻辑 |
| `src/<域>/` | 一个域一个目录（如 `service/` `view/` `settings/` `shared/`） | 域之间**单向依赖**：`main` → 域 → `shared`；禁止反向 import、禁止 barrel `index.ts` |
| `src/shared/` | 跨域基础件：常量、类型、日志、错误 | 不放业务逻辑 |

- 新增文件前先定域；**单一实现源**：默认值只在 `settings/schema`、常量只在 `shared/constants`，别处只引用不重写。
- 判据是「职责是否单一、能否一句话说清这个文件负责什么」，不是行数。

## 数据与持久化

- 设置走 `Plugin.loadData()` / `saveData()`，落在 `data.json`；**`data.json` 是本机运行时数据，不入版本库**。
- 需要迁移旧设置时在 `loadData` 后做一次性归一化，不要静默丢字段。

## 文档同步

- 命令 id / 设置项默认值 / 目录结构 / 构建步骤变化 → 同步本文件、[README](../README.md)、[AGENTS](../AGENTS.md)。
- 需求与提案分别记在 [roadmap](roadmap.md) 与 [changes/](changes/README.md)，不要写进本文件。
