---
status: done            # draft | approved | done | rejected
created: 2026-11-05
approved: 2026-11-05    # 用户当轮指定「合并两个按钮 + 左下角加一个设置占位」，按 AGENTS.md §2 第 9 条豁免项直接实施
scope: src/client/model/constants.js, src/client/view/components.js, src/client/view/theme.js, src/client/view/dashboard-panel.js, src/client/view/create-panel.js, src/client/view/adopt-panel.js, src/client/app.js, scripts/probe-client.mjs
requires: R-20
issue: 主页右上角同时摆「新建项目 / 纳管已有项目」两个入口按钮，左栏底部没有本插件的设置入口；本轮合并入口并加一个不打开内容的设置占位。
---

# 0015 入口合并（新建项目 / 纳管已有项目）与左栏底部设置占位（R-20）

> 关联需求：[R-20](../roadmap.md) · 约束基线：[mainline.md](../mainline.md) · 结构基线：[structure.md](../structure.md)
> 渲染树依据：[../../docs/dsh-ui-render-tree.md](../../docs/dsh-ui-render-tree.md)（`sidebar.footer.action` = list/root，侧栏底部动作）

## 1. 背景与问题

v0.5.0 起主页右上角并列两个入口按钮：`新建项目`（创建子页）与 `纳管已有项目`（纳管子页）。
两件事共用同一个引擎、同一套计划 / 确认 / 日志流程，差别只在「目标目录是否已存在」，却占了两个平级按钮：

- 首次使用者要在两个按钮之间判断「我这算新建还是纳管」，入口语义重复；
- 主页空态也复制了同样两个按钮，空态引导与页头动作重复；
- 左栏底部（`sidebar.footer.action`，DSH 原生设置齿轮上方）没有本插件的设置入口，
  后续「面板内设置」（如扫描目录、默认模板）没有落点。

2026-11-05 用户指定：**「将 新建项目、纳管已有项目 两个按钮合并为一个 新建项目按钮，然后在左下角加一个设置按钮。
设置按钮暂时只是个占位，不添加内容」**。按 AGENTS.md §2 第 9 条豁免项（用户当轮明确指定具体项）直接实施。

## 2. 目标与非目标

- **目标**：
  - 主页页头只保留 `刷新` + `新建项目` 两个按钮；空态只保留一个 `新建项目` 主按钮；
  - 合并后纳管能力**仍然可达**：创建 / 纳管子页页头的模式切换（分段控件）互相切换，两套向导本体不变；
  - 左栏底部（`sidebar.footer.action`）新增「设置」按钮，**占位**：不打开任何内容、不写配置、不新增路由；
  - 设置入口在宽栏显示图标 + 文字、收起态只显示图标（`aria-label` 仍为「设置」）。
- **非目标**（明确不做）：
  - 不做面板内设置子页 / 设置内容（用户明确「暂时只是个占位，不添加内容」）；
  - 不改 host：路由仍 5 条、数据形状不变、无新增服务依赖；
  - 不改创建 / 纳管向导的表单字段、计划预览、执行与交接逻辑；
  - 不把「纳管」拆成独立面板或左栏第二个入口（左栏仍只有一个「工作台」入口）。

## 3. 约束自检（对照 mainline）

| 约束 / 红线 | 是否触及 | 说明 |
|---|---|---|
| INV-1 脚手架规则单一实现源 | 否 | 只是入口位置变化；「新建 / 纳管」判定仍由 host 引擎承担 |
| INV-2 双半身单向契约 | 否 | client 只改页面切换与座位注册；host 零改动 |
| INV-3 永不 crash boot | 否 | 新座位注册失败只在既有 try/catch 里记 warn；设置按钮 click 是空操作，不依赖任何服务 |
| INV-4 零外部运行时依赖 | 否 | 纯 React.createElement + 私有样式表；零新增依赖 |
| INV-5 副作用只在用户点击后 | 否 | 设置占位不写盘；创建 / 纳管仍要先计划预览再确认执行 |
| INV-6 长任务不阻塞 | 否 | 入口 / 占位改动不涉及任务轮询 |
| INV-7 面板与工具共用 operation 层 | 否 | 未新增 operation，也未绕开 |
| INV-8 文档与代码同变更 | 是 | README / roadmap / mainline / structure / product-vision / AGENTS 同变更；client 探针 90 → 95 项 |
| INV-9 先提案后代码 | 是 | 本提案即记录；用户当轮明确指定（豁免项），实施后回填 |
| 红线 R-A ~ R-J | 无 | 不复制规则（R-A）、不静默写（R-D）、不新增左栏入口抢座（R-E）、不引依赖（R-C） |

## 4. 实现路径调研（≥ 2 条）

### 4.1 合并后的「纳管」放哪

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐，已采用）** | 主页只留一个「新建项目」；创建子页 / 纳管子页页头加 `PageSwitch` 分段控件（「新建项目 / 纳管已有项目」），点另一个模式切页 | `view/components.js`（PageSwitch）+ `create-panel.js` / `adopt-panel.js` 页头 + `app.js` 传 `onAdopt` / `onCreate` + 样式 | 一个入口、两套向导各自独立；切换会重置对应向导（`goCreate` / `goAdopt` 本来就会 reset） | **采用**：入口减少但不丢能力，且不合并两份向导状态 |
| B | 主页留一个按钮；纳管改成创建子页表单底部的一个次级链接 | 只改 `create-panel.js` + `app.js` | 改动更小，但纳管入口藏在表单底部、可发现性差；两套 Stepper 页头不一致 | 不推荐 |
| C | 主页做一个 split button（主按钮「新建项目」+ 下拉里放「纳管已有项目」） | 主页新增菜单组件 + 点击外部关闭 | 引入菜单状态与可访问性细节；对只有两个去向的入口过重 | 不推荐 |

### 4.2 「左下角的设置按钮」放哪

| 路径 | 做法 / 关键代码位置 | 改动面 | 代价与风险 | 结论 |
|---|---|---|---|---|
| **A（推荐，已采用）** | 注册 DSH 的 `sidebar.footer.action`（list/root，侧栏底部动作；宿主只传 `wide`），放在原生设置齿轮上方 | `app.js` 注册 + `view/components.js` 组件 + `view/theme.js` 样式 | 位置由宿主负责，宽栏 / 收起态都稳定；按钮在整条左栏常驻（不在面板内） | **采用**：这就是「左下角」的宿主座位，且是「新增式」注册，不抢任何官方座位 |
| B | 面板内左下角用固定定位放一个齿轮按钮（只属于工作台面板） | 只改 `vibe-root` 样式 + 面板组件 | 面板是居中的 960 容器，「固定左下角」要自己算定位；离开面板就看不到 | 备选：若用户要的是「面板内设置入口」，后续可按此路径迁移 |

> 设置按钮本版是**纯占位**：不打开设置子页、不读写配置、不请求任何服务；占位语义写在 `title` 与 `data-vibe-settings` 上，
> 后续接入设置内容时只替换 click 行为，不动注册位置。

## 5. 改动清单

| 文件 | 改动 |
|---|---|
| `src/client/model/constants.js` | 新增 `FOOTER_ACTION_SLOT` / `FOOTER_ACTION_ID` / `FOOTER_ACTION_ORDER` 与 `footerActionLabel()`（「设置」） |
| `src/client/view/components.js` | `Icon` 增加 `settings` 齿轮与 `size` 参数；新增 `PageSwitch`（创建 / 纳管模式切换）与 `SidebarSettingsButton`（左栏底部占位）；`EmptyState` 合并为一个「新建项目」按钮并改引导文案 |
| `src/client/view/theme.js` | 新增 `.vibe-switch*`（分段控件）与 `.vibe-rail-action*`（侧栏底部宽栏 / 收起态）样式，全部消费 DSH 设计令牌 |
| `src/client/view/dashboard-panel.js` | 页头去掉「纳管已有项目」按钮，只留「刷新 / 新建项目」；空态不再传 `onAdopt` |
| `src/client/view/create-panel.js` | 页头 `vibe-actions` 加 `PageSwitch`（当前创建），接收 `onAdopt` |
| `src/client/view/adopt-panel.js` | 页头 `vibe-actions` 加 `PageSwitch`（当前纳管），接收 `onCreate` |
| `src/client/app.js` | 创建 / 纳管子页互传 `onAdopt` / `onCreate`；`registerPanel` 增加 `sidebar.footer.action` 注册（含无 `inject` 的退化分支）；`__internals` 导出新常量 / 组件 |
| `scripts/probe-client.mjs` | 座位注册断言加底部设置；`textOf` 支持直接调用组件产生的原始文本节点；新增第 2.5 节（设置占位宽 / 窄两态）、主页按钮清单、创建子页模式切换来回切；纳管流程改走「新建项目 → 模式切换」用户路径；90 → 95 项 |
| `lib/client.js` | 重新拼装（产物随源码提交） |
| 文档 | 本提案 + `docs/changes/README.md` + `docs/roadmap.md`（R-20）+ `docs/mainline.md`（D25 / 状态）+ `docs/structure.md` + `docs/product-vision.md` + `README.md` + `AGENTS.md`；版本 0.14.0 |

## 6. 行为变化

- 主页页头：`刷新`、`新建项目`（不再有平级的「纳管已有项目」）；空态也只剩一个「新建项目」主按钮。
- 创建子页 / 纳管子页页头：新增分段模式切换「新建项目 | 纳管已有项目」，点击另一个模式直接切页并重置该向导；
  当前模式一段不可点（不会清空已填内容）。
- 左栏底部（DSH 设置齿轮上方）新增「设置」按钮：宽栏显示齿轮 + 「设置」，收起态只显示齿轮；**点击不打开任何内容**（占位）。
- **无** host 行为变化：路由、信封、计划 / 执行 / 交接全部不变。

## 7. 风险与回滚

| 风险 | 影响 | 回滚方式 |
|---|---|---|
| 宿主版本没有 `sidebar.footer.action` 座位 | 设置按钮不出现（注册被宿主忽略） | 其它功能不受影响；删掉 `registerPanel` 里的这一段注册即可完全回退 |
| 模式切换让用户少一个「直接进纳管」的捷径 | 多一次点击 | 请求可把 `PageSwitch` 移除、恢复主页第二个按钮（组件与样式可保留） |
| 设置占位被误认为坏按钮 | 点了没反应 | `title` 已写明「占位：内容后续接入」；后续接入设置子页即可 |
| 页面切换时重置向导 | 已填内容丢失 | 与既有「返回看板」行为一致（`goCreate` / `goAdopt` 本来就 reset）；切换按钮文案明确 |

## 8. 验证

自动化：

```bash
pnpm check                      # 拼装 + 语法 + host 54 项 + client 95 项 + 文档校验
node scripts/probe-client.mjs   # 应输出「✔ client probe 通过：95 项断言」
```

覆盖点（client 探针）：`sidebar.footer.action` 注册（id / order / label thunk / 退化分支）、设置按钮宽栏与收起态渲染、
主页按钮清单只剩「刷新 / 新建项目」、创建子页模式切换两段状态与来回切页、纳管流程从「新建项目 → 切换」进入后全流程仍绿。

手动（需重启该 profile 的 GUI）：左栏「工作台」→ 主页右上角只有刷新 + 新建项目 → 进入后页头切到「纳管已有项目」→
返回主页；左栏底部（原生设置齿轮上方）出现「设置」按钮，宽栏有文字、收起态只有图标，点击无反应（占位）。

**验收标准**：主页与空态都只有一个「新建项目」按钮；纳管子页仍可从创建子页页头一键切到；左栏底部存在设置按钮且点击无副作用。

## 9. 需要你拍板

- [x] 合并后的纳管入口：**创建页头模式切换**（路径 A）；若想改成「表单底部次级链接」或 split button 请说。
- [x] 「左下角」：按 DSH 渲染树的 `sidebar.footer.action`（应用左栏底部、原生设置齿轮上方）实现；
  若你指的是**工作台面板内部**左下角，可改走路径 B（仅改视图层，不动注册契约）。

## 10. 实施记录

- 2026-11-05：按上述路径 A 实施完成（v0.14.0）。
  - 主页 `DashboardPanel` 页头与 `EmptyState` 都只保留「新建项目」；
  - `PageSwitch` 接入创建 / 纳管子页页头，`app.js` 互传 `onAdopt` / `onCreate`；
  - `SidebarSettingsButton` 注册到 `sidebar.footer.action`（id `vibe-studio-settings`，order 40），点击为空操作；
  - `scripts/probe-client.mjs` 90 → **95** 项断言（新增座位注册 / 设置两态 / 主页按钮清单 / 模式切换来回），
    host 54 项不变；`pnpm check` 全绿；
  - 文档同变更更新；左栏底部设置按钮需用户重启该 profile 的 GUI 后实机可见。
