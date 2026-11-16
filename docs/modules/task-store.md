# task-store（host 任务库）

> 台账条目：`task-store` · 入口 `src/host/capabilities/tasks/model/task-store.js` · 约束 [INV-10](../mainline.md) / D27
> 本文件只写**怎么用与坑**；规则以 [mainline.md](../mainline.md) D27 与源码为准。

## 什么时候用它

要**建 / 改 / 移动 / 软删 / 恢复任务**，或处理 `revision` 冲突时。任务看板与自动派单共用这一份底座。

## 数据位置与形状

- 文件：`<DSH_HOME 或 ~/.dsh>/storages/dsh-vibe-studio/tasks/tasks.v1.json`（`schema 1`）。
- 这份数据**不可重建**（与本机缓存不同），删了就真没了。
- 状态组 6 个（`backlog / ready / in_progress / review / done / cancelled`）是**语义**；
  看板 5 个默认列只是**视图**——不存 `columnId`，不建 `BoardView`。
- 删除是**软删**（可恢复）；坏文件在下次写入前备份。
- R-88 起任务可带可选 `origin`（来源项目 / 路径 / 会话 / 工具）；AI 工具发布的任务同时用 `source: "agent"` + `externalId` 做幂等，旧任务 / 手工任务 `origin: null`。

## 三条红线

1. **不写项目 manifest**：任务归属本机库，项目内 `vibe-studio.json` 不因任务变化而改写（INV-10）。
2. **CRUD 不进 job 表**：同步短写即可；job / 日志只服务脚手架那类长写盘任务（D7 只约束那些）。
3. **修改必须带 `revision`**：不匹配返回 409 稳定错误码，客户端重拉；不要"拿到什么就写什么"。

## 常见坑

- 想给任务加字段：先看 `source` / `externalId` 唯一键（R-23 预留）与 `origin`（R-88 来源），别复制一套新模型。
- 想按列查任务：列是视图产物，按 `statusGroup` / `order` 派生，不要落库。
- 想在这里读项目或会话：那是调用方（handlers / dispatcher）的事，store 只碰任务数据。
