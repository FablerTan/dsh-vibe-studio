---
date: 2026-11-17
summary: 计划模式按主题拆分：plan 只留姿态 / 门禁 / 读法（50 行），新增 vibe-studio-proposal 承接规模判定、2.1–2.4 对齐与提案成文；P3 放宽到 ≤ 5 + 主从
---

# 计划模式按主题拆分（R-90 / 提案 0089）

①问题：`vibe-studio-plan` 100 行顶格（探针 `≤ 100` 断言），同时混装 5 类职责：模式姿态、需求对齐、提案成文、
能力落位、文档落点。与 `vibe-studio-docs` 重复文档归属表、与 `vibe-studio-modules` 触发双命中（都写「新增能力」），
三处交叉引用还写着早已不是落位的「§7」。

②拆分：`vibe-studio-plan` 收敛为 50 行的模式壳——进入 / 退出、硬边界、讨论姿态、规模判定与四段收尾、读法路由；
落位判据下沉 `references/placement.md`（仍归 plan，D38 口径不变）。新增 `vibe-studio-proposal`
（≤ 100 行）承接规模判定 → 2.1 方案 → 2.2 前端 → 2.3 后端 → 2.4 影响面 → 提案 draft → approved，
`alignment.md` / `change-brief.md` 随它分发；`plan` 的路由表在成文时显式加载 `proposal`。

③触发收口：`plan` 管「讨论 / 决策时刻」，`proposal` 管「成文时刻」，`modules` 的 whenToUse 限定为
「方案已定、开始落代码前」；P3 由「工作技能 ≤ 4」修订为「≤ 5 + 主题互斥 + 同一时刻最多主从两个」，
`plan → proposal` 是唯一允许的主从组合。

④断言：host 探针新增 `vibe-studio-proposal` 的目录 / catalog / 模板发放 / 主文件 ≤ 100 行 / 指路两份 references 断言；
`plan` 断言改为 ≤ 60 行 + 指路 `placement.md` + 指路 `proposal`；模板 AGENTS 断言覆盖五件套。
内容资产改动，**不需要重启 DSH**（provider 的 watcher 会失效缓存）。
