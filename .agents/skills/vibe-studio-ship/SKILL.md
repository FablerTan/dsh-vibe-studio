---
name: vibe-studio-ship
description: 实现完成后的末段流程——为新行为补探针断言、跑全绿闸门、按「一个操作一提交」拆 commit、写清交付说明（含是否需要用户重启该 profile 的 GUI 与实机验收步骤）。当用户说「跑一下检查 / 提交 / 交付 / 做完了」，或一次实现改动准备收尾时使用。
whenToUse: 功能代码已写完、准备验证与提交时；改了 host / client 任一实现后；需要给用户一份可执行的实机验收步骤时。纯文档改动只需跑 `pnpm check`，可跳过断言一节。
---

# 收尾：断言 → 闸门 → 提交 → 交付

> 本技能是**步骤**，验收口径不在这里：见 [AGENTS.md](../../../AGENTS.md) §3、
> [mainline.md](../../../docs/mainline.md) §6、[structure.md](../../../docs/structure.md) §8；
> 设计取舍见 [dev-loop-skills.md](../../../docs/dev-loop-skills.md) §6。

## 0. 一句话

**没有断言的新行为 = 没做完；没有交付说明的改动 = 没交付。**

## 1. 什么时候必须加载

- `src/` 下任何实现写完了（哪怕只改一个函数）。
- 准备 `git commit`，或用户问「能跑了吗 / 检查一下」。
- 需要交付说明告诉用户"重启哪个 GUI、点哪里验证"。

## 2. 第 1 步 · 补断言

仓库没有测试框架，断言脚本就是测试：

| 改动性质 | 断言落点 |
|---|---|
| host 数据面 / 引擎 / 路径安全 / 降级 / 调度 | `scripts/probe-host.mjs`（对应能力的既有节） |
| client 注册契约 / 信封解析 / 渲染 / 交互 / 空态 / 错误态 | `scripts/probe-client.mjs`（对应节） |
| 纯样式 / 纯文案 | 通常只需更新已断言的文案常量，**不要为了凑数新增** |

- 找**同类行为的既有断言**，照它的形状加一条（假 ctx / 假 fetch / 假 React 已有现成脚手架）。
- 新行为至少覆盖：**正常路径** + **一条降级或失败路径**（缺服务 / 坏数据 / 非法入参）。
- 记下断言数变化，写进交付说明与版本历史（**真实条数以脚本输出为准**，不要凭记忆写）。

## 3. 第 2 步 · 跑闸门

```bash
pnpm check        # 拼装 + 语法 + host / client 探针 + 文档闸门（配对 / 索引 / 链接 / 版本 / 体量棘轮 / 技能副本…）
```

定位与结构抽查（报红 / 有输出 = 必须修）：

```bash
node scripts/build-client.mjs --check   # 产物与源码一致（改了 client 源码没重新拼装会红）
node scripts/probe-client.mjs           # 渲染 / 交互断言
node scripts/probe-host.mjs             # host 数据面断言
grep -rn "react" src/client/capabilities/*/model/   # 应为空：Model 不碰 React
ls src/host                                         # 只应有 kernel/ capabilities/
```

文档闸门的完整判据在 `scripts/check-docs.mjs` 头部注释（**含活文档体量棘轮、技能副本逐字节一致**），
文档里不抄第二份；超体量预算 = 该把历史段落搬进 `docs/roadmap-archive.md` / README 版本历史 / 提案正文。

**`--allow` 的边界**：只豁免"源码改了但没碰文档"这一类配对错误，且必须在 commit message 写明理由；
索引覆盖 / 链接悬空 / 版本不一致 / 体量棘轮 / 技能副本漂移**不接受豁免**。用 `--allow` 绕过结构性错误 = 未完成。

## 4. 第 3 步 · 提交

- **一个操作一个提交**，不攒大提交。仓库既有节奏：`docs:` 提案 → `feat:` 实施 → `test:` 补断言。
- Conventional Commits + **中文 subject**：`<主题>: <一句话描述>`，多在括号里带需求号 / 版本（`R-28 / v0.19.0`）。
- `lib/client.js` 是产物但**随源码一起提交**（由 `build-client.mjs` 生成，不手写）。
- 提交前看 `git status --short`：确认没有把源码写进 `lib/`、没有漏提交的文档。

## 5. 第 4 步 · 交付说明（模板）

```markdown
## 改了什么
- <行为 / 契约 / 样式 / 文案，逐条>
- 判定：复用 / 升级 / 新建 <模块 id>   ← 由 vibe-studio-modules 要求

## 验证
- 自动化：`pnpm check` 全绿（host 探针 X 项 / client 探针 Y 项，变化 +N）
- 结构抽查：<命令与结果>

## 实机验收（需要用户执行）
1. 重启 <哪个 profile> 的 GUI        ← 装配 / 依赖 / client 产物变化时必须写
2. 打开 <哪个面板 / 入口>，点 <哪里>
3. 预期：<可观察的现象，一条一句>

## 回滚
- `git revert <sha>`（或说明数据 / 配置侧是否需要清理）

## 红线自检
- R-A…R-K 中触及的项：<逐条结论或"均未触及">
```

**必写的一条**：改装配面 / client 产物 / 依赖加载 → 明确说「需要用户重启该 profile 的 GUI」。
**绝不自行 kill 或重启 DSH**（红线 R-J）。

## 6. 出口（缺一不可）

1. 新行为有断言，且断言数变化已记录。
2. `pnpm check` 全绿（无 `--allow`，或已写明豁免理由）。
3. 提交已按操作拆分，message 符合规范。
4. 交付说明四段齐全，含实机验收步骤与「是否需要重启」。

## 7. 相关

- 文档收尾（本技能的最后一环）：[`../vibe-studio-docs/SKILL.md`](../vibe-studio-docs/SKILL.md)
- 复用判定：[`../vibe-studio-modules/SKILL.md`](../vibe-studio-modules/SKILL.md)
- 验收门槛与红线：[mainline.md](../../../docs/mainline.md) §5 / §6
