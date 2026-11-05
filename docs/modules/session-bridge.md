# session-bridge（host 会话桥）

> 台账条目：`session-bridge` · 入口 `src/host/kernel/session.js` · 约束 [INV-3](../mainline.md) / D23 / D28
> 本文件只写**怎么用与坑**；规则以 [mainline.md](../mainline.md) 与源码为准。

## 什么时候用它

需要在 host 侧**建 DSH 会话、投递 prompt、列会话、订阅会话事件**时。目前两类调用方：
执行结束的**交接**（D23，projects 能力）与就绪任务的**派单**（D28，tasks 能力）。

## 导出

| 导出 | 用途 |
|---|---|
| `createSession` | 绑定 `cwd` 建会话；目录必须已存在（**不 mkdir**） |
| `promptSession` | 向会话投递一段结构化文本 |
| `listSessions` | 列会话；调度器 30s 对账兜底用 |
| `subscribeSession` | 订阅会话事件（`turn/end` 回流用） |

## 三条红线

1. **缺服务必须降级**：取不到 `ctx.sessionController` 时返回 `null` / 降级结果，调用方**不许抛错**（INV-3）。
   交接失败不改判任务终态；派单失败不改任务、按退避重试。
2. **不 mkdir**：`cwd` 用任务 / 项目的既有目录；目录不存在就是失败，不要替用户造目录。
3. **不在这里写盘**：会话桥只建会话与投递，任务状态推进由调用方（dispatcher / session-handover）负责。

## 常见坑

- 想加"重试"逻辑：重试属于调度器（`dispatch-scheduler`），不是会话桥。
- 想在这里读任务 / 项目数据：会引入 capability 之间的 import，违反能力零 import（D26）。
- 实现演进：v0.12.0 由交接引入、v0.17.0 泛化到 kernel 供派单复用——**再加一个调用方不要再复制一份**。
