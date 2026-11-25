# 项目结构

> 起点约定：**按实际补齐**。改结构时先改本文件再改代码，和 [AGENTS.md](../AGENTS.md) 硬性纪律第 4 条（文档与代码同变更）一致。
> 这里只写「什么放哪、谁可以 import 谁」，不写实现细节——细节以源码为准。

## 1. 目录职责

| 路径 | 放什么 | 不放什么 |
|---|---|---|
| `src/index.js` | 插件契约：`export const name` + `apply(ctx)`，按服务就绪时机注册能力 | 业务逻辑、校验、文案拼装（都下沉到能力目录） |
| `src/host/` | host 半身：`controller/`（路由 handler、参数校验、写盘）、`model/`（纯函数、数据形状、计算） | React / DOM、client 半身代码 |
| `src/client/` | client 半身（要接面板 / 左栏入口时才建）：`viewmodel/`（状态与动作）、`view/`（渲染） | `node:` 模块、读写文件、子进程 |
| `scripts/` | 自检 / 构建 / 工具脚本（含 `check.mjs`） | 运行时逻辑（插件加载不到） |
| `docs/` | 长期文档（索引 / 需求活账本 + 存档 / 提案 / 本文件） | 会过期的临时笔记、已完成的实施叙事 |
| `.agents/skills/` | 项目技能副本（真实目录；由工作台「设置 → 技能」安装 / 更新） | 手写的项目代码 |

## 2. 依赖方向（单向）

```text
src/index.js          装配：取服务 -> 注册能力
      |
      +--> src/host/controller/  -->  src/host/model/
      +--> src/client/view/  -->  src/client/viewmodel/  -->  src/client/model/
```

- 只允许「上层 → 下层」：`model` 不 import `controller` / `view`，也不 import React / DOM / HTTP 客户端。
- host 与 client **不互相 import**：client 只经路由与注入的服务跟 host 通信，两半身各自打包。
- 多个能力共用的机制才放进共享层（例如 `src/host/kernel/`），共享层不 import 具体能力。

## 3. 新文件落位四问

1. **是运行时逻辑吗？** 不是 → `scripts/` 或 `docs/`。
2. **是 host 还是 client？** 决定目录；两边都要 → 各写一份并走路由，**不共享模块**。
3. **是算 / 读数据，还是处理请求 / 渲染？** 算 → `model`；请求 → `controller`；界面 → `viewmodel` + `view`。
4. **只有这个能力用，还是多个能力共用？** 共用才进共享层，单能力的留在自己的能力目录里。

## 4. 边界

- **内容资产是文本**：模板、技能这类东西以文件形式放，不写成 JS；校验逻辑留在引擎，不在项目里复制一份。
- **运行时依赖只用 `node:` 内置**：确需 peer 依赖时先确认宿主已经提供，再在 `peerDependencies` 声明（取不到要能降级）。
- **产物与源码分离**：有构建步骤时，产物由 `scripts/` 生成并随源码提交，不从产物反向手写。
- **体量**：单个文件明显变大（例如超过 600 行）时按职责拆文件，而不是继续往下堆。
