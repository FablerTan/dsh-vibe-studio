---
status: approved
created: 2026-12-01
approved: 2026-12-01
scope: src/host/capabilities/skills/model, scripts/probe-host.mjs, docs, README.md, package.json
requires: R-113
summary: 踩坑记录的默认日期改用本地时区（不再用 UTC 的 toISOString），并补探针断言（默认日期 = 本地日期 + 实现不再回退到 UTC）。
issue: vibe_skill_record 缺省日期用 new Date().toISOString()，北京时间 0–8 点写记录会标成前一天（2026-12-01 凌晨实测标成 11-30）。
---

# 0111 踩坑记录默认日期改用本地时区

> 关联需求：[R-113](../roadmap.md) · 机制基线：[skills-library.md](../skills-library.md) §6
> · 约束基线：[mainline.md](../mainline.md) · 前一条：[0110](0110-skill-tool-output-schema.md)

## 1. 背景与问题

`vibe_skill_record` 不传 `date` 时用 `today()` 取默认值（`src/host/capabilities/skills/model/agent-tools.js:37-39`）：

```js
function today() {
  return new Date().toISOString().slice(0, 10)   // UTC 日期
}
```

`toISOString()` 是 UTC。宿主与 GUI 同机、用户在东八区，于是**北京时间 00:00–08:00** 写记录会标成前一天：
2026-12-01 01:51 实测写入的条目标题是 `## 2026-11-30 · 宿主工具回执多字段…`（正确应为 12-01）。
记录日期是给下次检索 / 对时间线用的，错一天会让「同一天的几件事」被拆到两天，也让「这次改动对应哪个提交」对不上。

研究这条时顺带确认：`src/` 下只有这一处用 `toISOString().slice(0, 10)` 当**日期**（版本 / 快照时间戳用 UTC 是对的，也应当保持 UTC）。

## 2. 目标与非目标

### 目标

1. `date` 缺省时用**本地时区**的 `YYYY-MM-DD`（`getFullYear` / `getMonth` / `getDate` 手工拼，不引时区库）。
2. 探针补两条断言：缺省日期写入的条目标题 = 本地当天；`agent-tools.js` 的实现不再出现 `toISOString()`（防回退到 UTC）。
3. 文档写明「日期口径 = 本机时区」。

### 非目标

- 不改已经写进中央库的条目（历史事实不重写；那条 11-30 的条目保留，它的正文已说明是 12-01 凌晨的事）。
- 不引入时区配置项 / 不读 `TZ` 环境变量（GUI 与服务同机，本地时区就是用户时区）。
- 不动快照版本 id、任务时间戳这些**应该是 UTC** 的时间。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 单一实现源 | 否 | 日期只在这一处算 |
| INV-2 双半身单向契约 | 否 | 纯 host |
| INV-3 永不 crash boot | 否 | 纯函数，无外部依赖 |
| INV-4 零外部依赖 | 否 | 只用内置 `Date` |
| INV-5 副作用只在用户点击后 | 否 | 不改写面 |
| INV-6 长任务不阻塞 | 否 | — |
| INV-7 面板与工具共用 operation 层 | 否 | 不涉及 operation |
| INV-8 文档与代码同变更 | 是 | 见 §5 |
| INV-9 先提案后代码 | 是 | 用户 2026-12-01「一起修了吧」 |
| 红线 R-A ~ R-J | 无 | 不新增写盘、不动 git |

## 4. 实现路径调研

| 路径 | 做法 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐，用户当轮指定）** | `today()` 改成读本机时区的年月日拼字符串 | 1 个函数 + 探针 + 文档 | 最小；跨时区服务器上「本地」= 服务器时区，但 GUI 与服务同机 | **采用** |
| B | 保留 UTC，只在文档里注明「日期按 UTC」 | 文档 1 处 | 用户看到的是「昨天的日期」，等于把 bug 说成特性 | 不采用 |
| C | 注入时钟 / 时区服务（`Intl.DateTimeFormat` + 配置） | 装配面 + 配置 + 探针 | 为一天偏移引入装配复杂度；没有多时区用户 | 不采用 |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/skills/model/agent-tools.js` | `today()` 用本地时区拼 `YYYY-MM-DD`；注释写清为什么不用 `toISOString()` |
| `scripts/probe-host.mjs` | 断言：`vibe_skill_record` 缺省日期写出的标题行 = 本地当天；`agent-tools.js` 源码不含 `toISOString()` |
| `docs/skills-library.md` | §6 写明日期口径 = 本机时区 |
| `docs/modules/units/skills-agent-tools.json` | `updatedIn: 0.104.2` |
| `docs/roadmap.md` / `docs/roadmap-archive.md` / `docs/changes/README.md` | R-113 登记、窗口滚动（R-107 入档）、提案索引 |
| `README.md` / `docs/changelog/v0.104.2-*.md` / `docs/changelog.md` | 版本历史 v0.104.2 |
| `package.json` | `0.104.1` → `0.104.2` |

## 6. 行为变化

- `vibe_skill_record` 不传 `date` 时，条目日期按**本机时区**的当天；显式传 `date` 的行为不变。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 宿主与用户不在同一时区 | 日期跟随服务器本地时间（东八区外可能仍偏） | 需要跨时区时再按路径 C 加配置；当前同机部署不触发 |
| 已有条目日期是 UTC | 12-01 凌晨那条标成 11-30 | 保留历史事实；新条目起用本地日期 |

## 8. 验证

- `pnpm check` 全绿。
- 探针新增断言：`record` 缺省写入后，`pitfalls.md` 里出现 `## <本地日期> · <标题>`；`agent-tools.js` 源码不含 `toISOString()`（防止回退）。
- 实机（重启该 profile 的 GUI 后）：直接调 `vibe_skill_record` 不传 `date`，条目日期 = 今天（本地）。

## 9. 需要你拍板

- [x] 用户 2026-12-01「一起修了吧」（视为批准路径 A）
- [ ] 12-01 凌晨那条已写成 11-30 的条目要不要手工改日期（建议保留原样，正文已写清时间）

## 10. 实施记录

- **2026-12-01 实施（路径 A）**：`today()` 改用本机时区拼 `YYYY-MM-DD`（`agent-tools.js`），显式 `date` 行为不变。
- **探针**：`probe-host.mjs` 加两条断言——record 缺省写入的条目标题 = 本地当天；`today()` 函数体不含 `toISOString`（静态防回退，注释不算）。反向验证：改回 UTC 后探针红（`踩坑记录默认日期 = 本地当天`），恢复后全绿。
- **验证**：`pnpm check` 全绿；实机需重启该 profile 的 GUI。
- **偏差**：无。
- **遗留**：12-01 凌晨那条已写成 11-30 的历史条目保留原样（正文已写清时间）；若要改日期，只能走页面版本恢复后手工改，不属本提案。
