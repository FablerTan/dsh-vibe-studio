---
summary: 插件侧接入分支工作流：工作树简报补纪律 + 合并成功后自动集成（R-81 / 提案 0078）
---

# 插件侧接入分支工作流

①简报：工作树派单的会话简报在项目根有 `scripts/integrate.mjs`（分支账本工具链）时补三条纪律——
用 `node scripts/next-id.mjs --kind <proposal|requirement|decision>` 申请编号、只写自己那份事实分片
（提案 / `docs/changelog/pending-<slug>.md` / `docs/modules/units/<id>.json` / 主题文档）、`README` / `package.json` /
`roadmap` / 各种索引 / `lib/` 产物交给合并点；复核会话简报补「解完冲突并提交后跑一次 `integrate`」。
普通项目（没有该脚本）不多说一句。
②自动集成：用户点「合并」成功后，host 在源检出跑一次 `node scripts/integrate.mjs`（只写工作区、不 `git commit`，
cwd = 源检出，120s 超时 + 输出上限）；结果随合并响应返回（`integrate.ok / tail`）并记进任务活动
（`integrate` / `integrate_failed`，**不推进 revision、不改 `mergeStatus`**）。缺脚本 / 缺 subprocess 静默跳过，
脚本非零退出只回执失败原因，**不改变「已合并」的 git 事实**（INV-5 例外扩写，D69）。
③client：合并提示带上集成结论（成功末行 / 失败原因），活动时间线翻译这两个动词；老 host / 普通项目的响应
没有该字段时行为不变。
④纪律与台账：`AGENTS.md` §2 的分支纪律沿用 v0.68.0 口径（合并后跑 `pnpm integrate`），插件把「记得跑」变成
合并动作的收尾；INV-5 例外、D69、台账单元 `updatedIn` 同步更新；探针补 host（集成成功 / 失败 / 普通项目三分支、
简报含不含纪律段）与 client（回执归一、活动文案）断言。
⑤integrate 修正：README 顶部横幅的正文改成按**最新版本摘要**自动生成（升级版本号时不再停留在上一版），
「版本历史见下）：」之后的更早版本要点原样保留；探针补一条「横幅正文 = 最新版本摘要」。
