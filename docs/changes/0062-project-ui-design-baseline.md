---
status: done            # draft | approved | done | rejected
created: 2026-11-14
approved: 2026-11-14   # 用户批准后填写（日期）
scope: src/assets/skills/project-ui, docs/dev-loop-skills.md, docs/sketches.md
requires: R-66         # 对应 docs/roadmap.md 的需求编号
issue: project-ui 只管页面结构（单文件 / data-vs-id / 不执行脚本），没有一条视觉规则；页面好不好看取决于当轮 AI 的品味，且 sketch 页与实现之间没有令牌交接面
---

# 0062 project-ui 视觉基线：把 HIG 提炼成可执法的设计与角色表

> 关联需求：[R-66](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 后续需求：`R-67`（用升级后的技能重画插件自身界面，本提案交付后单独写提案）

## 1. 背景与问题

**现状一：`project-ui` 只讲结构，不讲样子。** [`references/format.md`](../../src/assets/skills/project-ui/references/format.md)
（92 行）全篇是单文件 / 不执行脚本 / `data-vs-id` / 旁注字段 / 问题码 / 协作回路，**没有一条视觉规则**；
主文件 §4「最小骨架」是一段 8 个自造令牌的深色片段（`--bg / --panel / --line / --fg / --muted / --accent / --ok / --warn`）。
结果是：页面好不好看 100% 取决于当轮 AI 的品味，同一个项目里几页之间各写一套字阶与间距。

**现状二：页面的令牌名与实现的令牌名对不上，每页都要人肉翻译。** 本仓自己就是例子——
[`vibe-studio-workbench.html:7-12`](../../.vibe-studio/sketch/vibe-studio-workbench.html#L7-L12) 用上表 8 个自造名 + 写死色值，
而实现侧是 [`kernel/theme.js:51`](../../src/client/kernel/theme.js#L51) 起的宿主令牌（`--dsw-alias-bg-layer-1` / `border-l3` /
`label-primary` / `label-caption` / `state-success-*`）。标题 `20px/28` 之所以能对上，是因为有人口头比过实现注释——
缺的不是审美，是**交接面**。

**现状三：插件自身界面同病（R-67 的输入，本提案不修）。** 四个样式块合计约 2.3k 行 CSS，字号 12 档（含 `9 / 10.5 / 11.5 / 12.5px`
半像素），无间距阶梯；`focus-visible` 在 `sketches` 样式块里一处也没有；`prefers-reduced-motion` 全仓只有一处。

**现状四：主文件已破 P2。** [`SKILL.md`](../../src/assets/skills/project-ui/SKILL.md) 现 119 行，
[`dev-loop-skills.md:50`](../dev-loop-skills.md) 的 P2 是 ≤ 100 行；因为探针只锁了 `vibe-studio-plan`，这条一直没红。
**加内容之前必须先瘦身**，否则第一次升级就自己破规矩。

**用户 2026-11-14 定的顺序与口径**：

1. **先升级技能，再用升级后的技能反过来重画插件自己的界面**（自举：技能的第一个客户是插件自己）。
2. 设计基线**只给原则 + 可验收硬指标 + 不含色值的角色表**；不给现成配色与风格（项目页风格自由，插件页映射 `--dsw-*`）。
3. 参考 Apple 人机界面指南，但**不整表搬运**（版权 + 平台错配），只摘原则并用本仓自己的话重写、按页引用来源。

## 2. 目标与非目标

- **目标**
  1. 技能里多一份**可执法**的视觉基线：8 条原则 + 一页硬指标表 + 一张不含色值的角色表。
  2. 角色名成为「页面 ↔ 实现」的交接面：项目页自选值，插件页机械映射宿主令牌，重画时只动值不动角色。
  3. 主文件回落到 ≤ 100 行（P2）：新增内容的代价由**下沉现有骨架与自检细则**承担，净减少。
- **非目标**（明确不做，防范围膨胀）
  1. 不给现成配色 / 风格预设（口径 A 已排除；要预设另开提案）。
  2. 不改 `sketches` 能力实现、**不加画布设计问题码**——那属于运行行为变更（新问题码要动 `ui-html.js` 与问题码表），另开需求。
  3. 不动 `src/client/**`：插件自身界面的重画属 `R-67`。
  4. 不新增技能、不改 `catalog.json` 的技能集合（P3 ≤ 4 不变）。
  5. 不在技能里复制结构校验规则（红线 R-K）：结构仍以 `format.md` + 插件实现为准。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 只加视觉指导；页面结构 / id / 上限仍以 `format.md` 与 `sketches` 实现为准，`design.md` 明确写「结构冲突看 format.md」 |
| INV-2 双半身单向契约 | 否 | 纯文本资产，不涉 client / host |
| INV-3 永不 crash boot | 否 | 不涉装配 |
| INV-4 零外部运行时依赖 | 否 | 技能是 Markdown；角色表只是 CSS 变量命名约定，**不引任何 CSS 框架 / 图标包** |
| INV-5 副作用只在用户点击后 | 否 | 不涉写盘面 |
| INV-6 长任务不阻塞 | 否 | 不涉 job |
| INV-7 面板与工具共用 operation 层 | 否 | 不涉 operation |
| INV-8 文档与代码同变更 | 是 | 同变更更新 `docs/dev-loop-skills.md`（技能职责）、`docs/sketches.md`（页面规范指路）、`docs/roadmap.md`、`docs/changes/README.md` |
| INV-9 先提案后代码 | 是 | 本提案即其产物 |
| 红线 R-A ~ R-J | 无 | — |
| 红线 **R-K**（技能不得再写一份模板 / 校验规则） | 需留意 | 视觉基线是**新增指导**，不是复制校验：不定义 id 规则、不定模板、不复述问题码；角色表只定**名字**，值由页面自填 |

## 4. 实现路径（≥ 2 条，先选哪条）

| 路径 | 做法 / 关键位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐）** | 视觉基线独立成 `references/design.md`；主文件加「设计基线」3–5 行 + 指路；`format.md` 顶部加一行指路。现有 §4 骨架与 §6 自检细则下沉，主文件 119 → ≤ 100 | 新建 1 + 改 2 | 多一份文件，需一条「结构 vs 视觉」分工说明；风险是 AI 不读 references（靠主文件指路 + frontmatter 触发语挡） | **推荐**：契约与建议物理分开——改 `format.md` 可能意味着改实现，改 `design.md` 只是改建议，读者一眼能分辨 |
| B | 并入 `format.md`（一份 references 管完），主文件同样瘦身 | 改 1 + 改 1 | `format.md` 92 → 约 180 行；**契约与建议混装**：读者无法判断「违反这条会不会被画布报错」；后续设计迭代的 diff 落在契约文件上，容易误改契约 | 不推荐 |
| C | 全写进主文件 `SKILL.md`（不下沉） | 改 1 | 直接破 P2（现 119 行）；每次触发都整份载入，渐进披露失效 | 不推荐 |

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/assets/skills/project-ui/references/design.md` | **新建**（约 90 行）：8 原则 / 层级 / 字阶与间距阶梯 / 角色表 / 状态六态 / 可及性硬指标 / 动效 / 反模式 / 常见错误 |
| `src/assets/skills/project-ui/SKILL.md` | 加「设计基线」节（≤ 5 行 + 指路）；§4 骨架精简到最小、细则移入 `design.md`；§6 自检只留结构项，视觉自检指路。**119 → ≤ 100 行** |
| `src/assets/skills/project-ui/references/format.md` | 顶部补一行：视觉基线见 `design.md`（结构问题以本文与插件实现为准） |
| `docs/dev-loop-skills.md` | 技能职责表 `project-ui` 行补「视觉基线（HIG 提炼：原则 / 硬指标 / 角色表）」 |
| `docs/sketches.md` | §3 规范表下补一句：视觉基线在技能 `references/design.md`；插件自身界面取 `--dsw-*` 令牌 |
| `docs/roadmap.md` | 登记 `R-66`（+ 顺手把头部「当前版本 0.48.0」修正为 0.50.0） |
| `docs/changes/README.md` | 索引表补 0062 一行 |
| `scripts/probe-host.mjs` | **实现阶段**加断言：`project-ui/SKILL.md` ≤ 100 行、`design.md` 被指路且不含色值。计划模式不改 `scripts/` |

## 6. `design.md` 拟定内容（这一节是给你审的实质）

### 6.1 八条原则（HIG 的清晰 / 让步 / 深度，用本仓的话重写）

1. **一页一个主操作**：屏幕上最重的那个按钮是什么，只有它用强调色。
2. **即时反馈**：hover / active / focus 必须立刻可见（≤ 100ms 视觉响应）；超过 1s 的事给进度。
3. **直接操纵**：选中即所见，能原地改就不要跳页。
4. **渐进披露**：复杂藏进二级（展开 / 弹层），不要一次铺平。
5. **可原谅**：破坏性操作要确认或可撤销；危险按钮不用强调色。
6. **一致**：同一动作在同一位置、同一外观；同类信息同一种排版。
7. **可及**：见 6.3 硬指标——对比度、字号、点击区、焦点、动效降级。
8. **内容优先**：装饰服务于内容；不用渐变 / 阴影 / 图标堆砌代替层级。

### 6.2 角色表（**不含色值**，这是页面与实现的交接面）

| 角色 | 用途 | 项目页 | 插件页（映射宿主令牌，实现阶段标定） |
|---|---|---|---|
| `surface-canvas` / `surface-raised` / `surface-sunken` | 底 / 卡片 / 凹陷区 | 自选 | `--dsw-alias-bg-layer-*` |
| `border-subtle` / `border-strong` | 分隔 / 轮廓 | 自选 | `--dsw-alias-border-l3` 等 |
| `label-primary` / `label-secondary` / `label-caption` | 标题正文 / 次要 / 辅助 | 自选 | `--dsw-alias-label-primary/secondary/caption` |
| `accent` / `on-accent` | 强调色 / 其上的前景 | 自选 | `--dsw-alias-button-primary-fill` 等 |
| `danger` / `success` / `warn` | 状态 | 自选 | `--dsw-alias-state-*` |
| `focus-ring` | 焦点环 | 自选 | `--dsw-focus-ring-color` |
| `space-1..6` = 4/8/12/16/24/32 | 间距阶梯 | 固定 | 固定（不映射） |
| `text-caption/body/title/display` = 11/13/15/20 | 字阶 | 固定 | 固定 |
| `radius-sm/md` = 8/12 · `duration-fast` = ≤200ms | 圆角 / 动效 | 固定 | `--dsw-radius-*` |

### 6.3 硬指标（全部可肉眼判定，写进技能自检）

| 项 | 指标 |
|---|---|
| 字阶 | 只用 `text-caption/body/title/display` 四档；正文 13/20；**不出现 < 11px** |
| 间距 | 只用 `space-1..6`；不出现 5 / 7 / 9 / 13 这类中间值 |
| 行高 | 正文 1.5–1.6；标题 1.2–1.3 |
| 对比度 | 正文 ≥ 4.5:1；UI 边界 / 图形 ≥ 3:1 |
| 点击区 | 桌面 ≥ 32×32；触屏页面 ≥ 44×44（**不把 iOS 的 44pt 搬到桌面**） |
| 焦点 | `:focus-visible` 必须可见（2px 环 + 适当偏移）；不允许 `outline: none` 裸奔 |
| 状态 | 交互控件至少 default / hover / active / focus / disabled 五态 |
| 动效 | ≤ 200ms，只动 `opacity` / `transform`；**必写** `prefers-reduced-motion` 降级 |
| 表意 | 不靠颜色单独表意（状态必须配文字或图标） |
| 布局 | flex / grid + 断点；不给画布写绝对定位 hack；不产生横向滚动 |

## 7. 行为变化

- **对项目内 AI（技能读者）**：多了视觉基线，写页面从「随便好看」变成「按角色表 + 硬指标」；结构与问题码口径不变。
- **对插件运行行为**：**无**。技能文本由 provider 直发（D48），`watch` 去抖后 `invalidate()`，新会话即生效，老会话重开生效。
- **对已有项目页面**：不自动改写；合规性在下一次改动或审计时补齐。

## 8. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 硬指标太严 → 页面难写或 AI 干脆忽略 | 技能被架空 | 硬指标只保留 6.3 的 10 条可判定项，其余列「建议」；回滚 = 删 `design.md` 并还原主文件（单 commit revert） |
| 与 `format.md` 结构规则说法冲突 | 两套口径 | `design.md` 首段写死「结构与问题码以 `format.md` 为准，本文只管视觉」 |
| 主文件下沉丢信息 | 判断依据消失 | 下沉内容进 `design.md` / `format.md`，git 可查；主文件只留「判断点 + 指路」 |
| 不给风格 → 各页趋于千篇一律 | 项目界面同质 | 可接受（风格是项目自己的事）；若确实需要预设，另开提案走口径 B/C |
| 引 HIG 原文 | 版权风险 | 只摘原则、自己重写，按页给来源链接，不搬表格与截图 |

## 9. 验证

**自动化**

- `node scripts/check-docs.mjs` 全绿（索引覆盖 / 链接 / 版本一致 / 提案状态一致 / 体量棘轮）。
- `node scripts/build-modules.mjs --check` 全绿（台账不受影响，确认没误触）。
- `wc -l src/assets/skills/project-ui/SKILL.md` → **≤ 100**。
- `grep -cE '#[0-9a-fA-F]{3,6}' src/assets/skills/project-ui/references/design.md` → **0**（角色表不含色值）。
- `grep -c 'design.md' src/assets/skills/project-ui/SKILL.md src/assets/skills/project-ui/references/format.md` → 各 ≥ 1（两处指路）。

**实机（需用户操作）**

1. 重启该 profile 的 GUI（技能正文虽由 provider 重读，已加载的会话需重开）。
2. 对一个受管项目说「用 `project-ui` 画一个设置页」。
3. **验收标准**：产出的 HTML 里能看到——`:root` 用角色名、只有 4 档字号、间距落 4/8 阶梯、控件有 hover / focus-visible / disabled、
   写了 `prefers-reduced-motion`、状态不只靠颜色；且文件通过画布零问题码。

**范围自证**：本提案交付后 `git diff --stat` 不含 `src/client/**`、`src/host/**`、`scripts/**`。

## 10. 需要你拍板

- [ ] **路径**：A（独立 `references/design.md`，推荐）/ B（并入 `format.md`）/ C（全写进主文件）
- [ ] **是否同时登记 `R-67`**（用升级后的技能重画插件自身界面）到 `docs/roadmap.md` §3
- [ ] **文件名**：`references/design.md`（推荐）/ `visual.md` / `ui-baseline.md`
- [ ] **点击区口径**：桌面 ≥ 32×32、触屏页 ≥ 44×44（推荐，不把 iOS 44pt 搬到桌面）/ 统一 44×44
- [ ] 6.1 / 6.2 / 6.3 三段内容是否有要增删的条目（这是 `design.md` 的实质，批准即视为认可）

## 11. 实施记录

**选路**：用户 2026-11-14 「按A执行」——路径 A（独立 `references/design.md`）；其余拍板项按 §10 推荐值执行：
桌面点击区 ≥ 32×32 / 触屏 ≥ 44×44、文件命名 `design.md`、`R-67` 已登记进 `docs/roadmap.md` §3。

**实际改动**

| 文件 | 结果 |
|---|---|
| `src/assets/skills/project-ui/references/design.md` | 新建：八原则 / 角色表 / 硬指标 / 五态 / 反模式 / 视觉自检 / 整页骨架 / 来源 |
| `src/assets/skills/project-ui/SKILL.md` | 119 → 86 行：新增「视觉基线」节；整页骨架下沉（主文件只留「控件五态一次写全」的 10 行片段） |
| `src/assets/skills/project-ui/references/format.md` | 顶部补「只管结构，样子看 design.md」的分工行 |
| `docs/sketches.md` / `docs/dev-loop-skills.md` | 技能描述补视觉基线；§8 闸门清单补一行「技能主文件守 P2」 |
| `docs/decisions.md` | 追加 D50（视觉基线 + 角色名交接面） |
| `scripts/probe-host.mjs` | 新增断言：主文件 ≤ 100 行、`design.md` 随包分发且被两处指路、**角色表小节**无色值、硬指标存在 |

**与提案的偏差（1 处，已收窄断言）**

- §9 原写「`design.md` 全文无色值」。实施时判断：整页骨架（§7）需要能直接渲染的示例值，否则画布预览是白屏，反而更差。
  故收窄为**只有角色表小节（§2）必须无色值**，断言按小节切片校验；骨架用中性灰阶 + 一处品牌强调色，并在正文注明「值按项目品牌替换、角色名不变」。

**验证结果**

- `node scripts/probe-host.mjs` 全绿（含 R-66 新断言）。
- `pnpm check` 全绿：client 探针、文档闸门（版本 0.51.0 / 提案状态一致 / 索引覆盖 / 链接 / 体量棘轮）、台账校验与检索自测。
- `wc -l project-ui/SKILL.md` = 86；`grep` 角色表小节色值 = 0。

**遗留**

- 「AI 是否真的按基线写页面」无法机器判定，仍靠人审 + `references/design.md` §6 自检清单。
- 画布侧**设计问题码**（如字号过小 / 缺 `focus-visible`）需要改 `sketches` 实现，属运行行为变更，未在本提案做。
- 下一步 `R-67`：用本基线重画插件自身界面，把「角色名 → `--dsw-*`」的映射在真实页面里跑通一次。
