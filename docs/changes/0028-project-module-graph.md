---
status: done
created: 2026-11-05
approved: 2026-11-05    # 用户「开始实现吧」；路径已按 Q1 = B / Q2 = A / Q3 = A 选定
scope: src/host/capabilities/projects/model/modules.js（新增）, src/host/capabilities/projects/controller/operations.js, src/client/capabilities/projects/{constants,pages}.js, src/client/capabilities/projects/model/project-modules.js（新增）, src/client/capabilities/projects/view/{modules-panel.js（新增）,workspace-panel.js,theme.js}, src/assets/skills/{catalog.json,project-modules/SKILL.md（新增）}, scripts/probe-{host,client}.mjs, docs
requires: R-29
issue: 功能台账目前只服务本插件自己（`docs/modules/index.json`）；项目里的功能模块既没有结构化的地方写，也没有画面看。R-29 把台账变成随项目走的内容资产，并让插件只读地渲染成功能图。
---

# 0028 项目功能图：项目内台账 + 工作台渲染（R-29 / B 阶段）

> 关联需求：[roadmap R-29](../roadmap.md) · 设计方向：[dev-loop-skills.md](../dev-loop-skills.md) §9
> 约束基线：[mainline.md](../mainline.md)（INV-1 / INV-3 / INV-5 / INV-9 / INV-10）· 结构基线：[structure.md](../structure.md)
> 路线已选：**用户 2026-11-05 回答 Q1 = B（只读算覆盖率），Q2 / Q3 按建议默认（A / A）**

## 1. 背景与问题

A 阶段（v0.20–v0.22）解决的是**本插件自己**的功能台账：`docs/modules/index.json` + `build-modules.mjs --check`
+ `eval-modules.mjs`。但被本插件管理的**项目**里，功能模块依旧散在代码和对话里：

| 问题 | 现状 |
|---|---|
| 没有结构化的落地处 | 项目内只有 `.vibe-studio/status.json`（判断 / 待办），没有"有什么模块、怎么复用"的真源 |
| 用户看不见 | 工作台能看到状态、待办、插件事实，但**看不到这个项目有哪些功能单元** |
| 台账写没写全无人知 | 插件自己的台账有"文件全覆盖"承重校验；项目台账一旦随项目走，就没有派生脚本可用（把脚本塞进项目违反 D12 / INV-1） |

## 2. 目标与非目标

**目标**

1. 项目内新增内容资产 `.vibe-studio/modules.json`（`schema: 1`），由技能 `project-modules` 维护，**插件只读**（D30 同模式）。
2. `GET /projects/item` **增量返回** `modules` / `modulesError`（不新增路由，D16 / D20 / D24）。
3. 工作台新增**功能图页面**：按 side → capability → role 分组渲染单元卡片，可点开看 `guard` / `constraints` / 依赖。
4. **覆盖率看得见**：插件只读扫描项目目录，算出「有多少源码文件没被任何单元覆盖」，在图上显示（Q1 = B）。

**非目标**

- 插件不写 `.vibe-studio/` 任何文件（INV-5）；不做"自动生成台账"。
- 不做图布局算法 / 依赖连线（Q2 = A：用"被依赖 N + 列表"，零布局）。
- 不在项目里复制 `build-modules.mjs` 这类校验脚本（D12：内容资产是文本；INV-1：规则只有一处实现）。
- 不读项目里的任意 md 文件（`detail` 只展示字段值，不加载内容）。

## 3. 约束自检（对照 mainline）

| 约束 | 结论 |
|---|---|
| INV-1 单一实现源 | `owns` 三种写法的语义由 **host `model/modules.js` 一处实现**；技能只描述契约，不复述算法 |
| INV-2 双半身单向契约 | client 只经 host 读面取数，不直读项目文件 |
| INV-3 永不 crash boot | 只读解析永不抛：缺文件 = 未初始化，坏文件 / 不支持 schema = `modulesError`，其余字段照常 |
| INV-5 副作用只在点击后 | 插件全程只读；扫描目录不写盘、不缓存 |
| INV-9 先提案后代码 | 本提案（用户已选 Q1–Q3）→ 批准后实现 |
| INV-10 单一锚点 | 台账**不参与**"是否被管理"的判定（锚点仍是 `vibe-studio.json`）；未登记文件不影响任何判定 |
| D12 内容资产是文本 | 技能是 `SKILL.md`，不含校验器 |
| D16 / D20 / D24 读面增量 | 仅在 `GET /projects/item` 上加字段，路由集合不变 |
| D30 AI 维护 / 插件只读 | 与 `status.json` 完全同构 |
| INV-4 零外部依赖 | 扫描只用 `node:fs/promises`；面板零第三方库（无图库） |

## 4. 实现路径（三处岔路，均已选）

### 4.1 Q1 · 覆盖率怎么来（选 **B**）

| 路径 | 做法 | 判断 |
|---|---|---|
| A | 只渲染声明出来的单元，不算覆盖率 | 最省，但"台账写漏了"没人知道——正是 A 阶段的痛点 |
| **B（选中）** | host 只读扫描项目目录，用 `owns` / `entry` 匹配出「未覆盖文件」，显示覆盖率与未登记清单 | 多约 40 行 + 一份目录 walk；把"文档驱动开发"变成看得见的指标 |
| C | 交技能在收尾时自查 | 零成本，但等于靠自觉（级 3 已证明自觉不可靠） |

**B 的护栏**（必须在实现里落地）：

| 护栏 | 值 / 做法 |
|---|---|
| 路径安全 | 扫描根 `realpath` 后必须仍在项目根内，**不跟随**逃逸的符号链接 |
| 排除目录 | `.git` `node_modules` `dist` `build` `out` `coverage` `.next` `.nuxt` `.venv` `vendor` `.vibe-studio` |
| 只算代码 | 扩展名白名单（js/mjs/cjs/jsx/ts/tsx/vue/svelte/py/go/rs/java/kt/swift/rb/php/cs/c/h/cc/cpp/hpp/scala/sh） |
| 上限 | 最多 3000 个文件、深度 10、未覆盖清单最多回 30 条；超限置 `truncated: true`，面板提示"目录过大，只扫了前 N 个" |
| 后果为零 | 覆盖率**不参与任何判定**，只展示 |

### 4.2 Q2 · 图上画不画依赖连线（选 **A**）

| 路径 | 做法 | 判断 |
|---|---|---|
| **A（选中）** | 不画线；卡片显示「被依赖 N」+ 点开看 `dependsOn` 列表（可点跳转） | 零布局算法、纯 DOM；信息损失小 |
| B | SVG 有向图 + 自写分层 DAG 布局 | 布局是长期维护负担，收益不确定 |

### 4.3 Q3 · 页面归属（选 **A**）

| 路径 | 做法 | 判断 |
|---|---|---|
| **A（选中）** | 工作台主页加一句摘要 +「功能图」按钮进新页面 `modules` | 沿用 v0.19.2「重 / 低频内容进二级页」的偏好；不抢状态与待办的版面 |
| B | 直接塞进工作台主页 | 与状态 / 待办抢版面 |
| C | 进设置页 | 功能图是常看内容，不该埋进设置 |

## 5. 数据契约

### 5.1 `.vibe-studio/modules.json`（项目内，随项目进 git）

```jsonc
{
  "schema": 1,
  "revision": 2,
  "updatedAt": "2026-11-05T09:30:00.000Z",
  "units": [
    {
      "id": "task-store",
      "whenToUse": "要建 / 改 / 移任务，或处理 revision 冲突时",
      "capability": "tasks",
      "kind": "model",
      "role": "service",
      "level": "full",
      "entry": "src/tasks/store.js",
      "owns": ["src/tasks/store.js", "src/tasks/schema/**"],
      "exports": ["readTasks"],
      "dependsOn": ["store-paths"],
      "guard": "坏文件下次写入前备份",
      "constraints": ["INV-10"],
      "keywords": ["任务库", "revision"]
    }
  ]
}
```

| 字段 | 必填 | 说明 / 与插件台账的差异 |
|---|---|---|
| `schema` | 是 | 固定 `1`；读到更高版本**只报错不猜**（同 status / manifest 策略） |
| `updatedAt` | 是 | ISO 8601；面板据此提示"可能过期"（> 14 天，沿用 status 口径） |
| `revision` | 否 | 整份重写 +1，缺省 0 |
| `units[].id` | 是 | kebab-case，稳定；**重复 id 只留首条并给提示** |
| `units[].whenToUse` | 是 | "什么时候用"，≤ 120 字（检索主键，同 A 阶段） |
| `units[].capability` / `kind` / `role` | 是 | 枚举同插件台账（`role` 决定排序：entry / service → adapter / pure → ui） |
| `units[].level` | 否 | `full` / `stub`，缺省 full |
| `units[].entry` | 否 | 相对项目根的入口文件；参与覆盖率 |
| `units[].owns` | 否 | `dir/**`、`dir/*.js`、精确路径 —— **语义与 `build-modules.mjs` 的 `expandOnce` 一致**（唯一实现在 host；技能只描述三种写法） |
| `exports` / `dependsOn` / `guard` / `constraints` / `keywords` / `updatedIn` / `detail` | 否 | 同插件台账语义；`dependsOn` 悬空**不报错**（只标记未知，避免项目重构期面板全红） |
| 未知字段 | — | 忽略（可自由加，不保证展示） |

上限（host 侧截断，不因超长整份失败）：`units ≤ 200`、`whenToUse ≤ 120`、`exports` / `dependsOn` 各 ≤ 16、未覆盖清单回 30 条。

### 5.2 读面增量（`GET /projects/item`，不新增路由）

| 字段 | 类型 | 语义 |
|---|---|---|
| `modules` | 对象 \| null | `{ schema, revision, updatedAt, units, stats, coverage }`；文件不存在时 `null` |
| `modulesError` | string | `''` = 未初始化（不是错误）；非空 = 坏文件 / 不支持 schema 的**人话说明** |

`stats = { units, full, stub, edges }`；`coverage = { scanned, covered, ratio, uncovered, uncoveredTotal, truncated }`。
与 `status` / `statusError` / `todos` / `todosError` 同一套降级语义（[operations.js:137](../../src/host/capabilities/projects/controller/operations.js#L137)）。

## 6. 改动清单（三段，可分别提交）

### 段一 · 数据面 + 内容资产

| 文件 | 改动 |
|---|---|
| `src/host/capabilities/projects/model/modules.js` | **新增**：路径常量 / 只读解析 / 枚举与上限校验 / `dependsOn` 归并 / `scanCoverage()`（护栏见 §4.1） |
| `src/host/capabilities/projects/controller/operations.js` | item 响应并入 `modules` / `modulesError`（与 status / todos 同一处） |
| `src/assets/skills/project-modules/SKILL.md` | **新增**：文件位置 / 字段契约 / 三种 `owns` 写法 / 不写什么 / 何时更新 / 自检 / 怎么提高覆盖率 |
| `src/assets/skills/catalog.json` | 登记 `project-modules`（两个模板都适用，同 `project-status`） |
| `scripts/probe-host.mjs` | 断言见 §8 |

### 段二 · 渲染

| 文件 | 改动 |
|---|---|
| `src/client/capabilities/projects/model/project-modules.js` | **新增**：归一 / 分组（side → capability）/ role 排序 / 统计与覆盖率文案 / `staleOf`（14 天） |
| `src/client/capabilities/projects/view/modules-panel.js` | **新增**：页面（返回 / 统计条 / 分组泳道 / 卡片 / 选中详情 / 空态 / 错误态） |
| `src/client/capabilities/projects/constants.js` · `pages.js` | 新增页面 id `modules` + 注册 |
| `src/client/capabilities/projects/view/workspace-panel.js` | 主页加「功能图（N 个单元）」入口；未初始化时给技能名 |
| `src/client/capabilities/projects/view/theme.js` | 追加 `vibe-mods-*` 样式块（DSH 令牌，不写死颜色） |
| `scripts/probe-client.mjs` | 断言见 §8 |

### 段三 · 打磨（可选，可单独提案）

只看 full / 关键词搜索；未覆盖文件点开看列表；`detail` 字段展示为文字。

## 7. 行为变化

- 新增读面字段（增量，老 client 不受影响）、新增页面与入口、新增内容资产技能。
- **版本 v0.23.0**；**需要用户重启该 profile 的 GUI** 才能实机看到功能图。
- 无数据迁移：`.vibe-studio/modules.json` 缺失即「未初始化」，不影响任何既有功能与判定。

## 8. 验证（可判定）

```bash
pnpm check                      # 全绿（九件事 + 台账 + 检索自测 + 双探针）
node scripts/probe-host.mjs     # host 断言增加（见下表）
node scripts/probe-client.mjs   # client 断言增加（见下表）
```

**host 断言（约 +10）**

| # | 场景 | 期望 |
|---|---|---|
| 1 | 合法 modules.json | `units` 归一、`stats` 计数正确、`coverage` 有值 |
| 2 | 文件缺失 | `modules: null` + `modulesError: ''`（未初始化不是错误） |
| 3 | 坏 JSON | `modules: null` + 人话错误；`status` / 待办照常 |
| 4 | `schema: 2` | 只报不支持，不猜语义 |
| 5 | 重复 `id` | 保留首条 + 提示，其余照常展示 |
| 6 | `dependsOn` 指向不存在的 id | 不报错，标记为未知 |
| 7 | `owns` 三种写法 | `dir/**` / `dir/*.js` / 精确路径都能命中 |
| 8 | 覆盖率 | 造 3 个源码文件、1 个被覆盖 → `covered 1 / scanned 3`，`uncovered` 两条 |
| 9 | 排除目录 | `node_modules` / `.git` 下的文件不计入 |
| 10 | 上限 | 超 3000 文件置 `truncated: true`（用假 fs 或小上限注入验证） |

**client 断言（约 +12）**：分组（host / client / kernel）+ role 排序 + 卡片文案（`whenToUse` / 徽标 / 被依赖 N）+
点卡详情 + 返回工作台 + 入口按钮两种态（有数据 / 未初始化）+ 空态文案含技能名 + 错误态 + `stale` 提示 +
覆盖率文案 + 统计条 + 页面切换不重复请求。

## 9. 需要你拍板

用户已定：**Q1 = B、Q2 = A、Q3 = A**。以下按默认执行，有异议再改：

| # | 默认值 | 理由 |
|---|---|---|
| 1 | 扫描上限 3000 文件 / 深度 10 | 覆盖绝大多数项目；超限降级可读 |
| 2 | 未覆盖清单最多回 30 条 | 面板不撑爆，总数另给 |
| 3 | 段三（过滤 / 搜索）先不做 | 先把数据面与主图跑顺，避免一次改动过大 |
| 4 | `.vibe-studio/` **必须进 git**（写进技能硬纪律） | 结构是团队共享事实；与 status 同处理 |
| 5 | 本仓库**不吃狗粮**（不生成自己的 `.vibe-studio/modules.json`） | 会造第二份事实源（现有 `docs/modules/index.json` 是插件自用台账） |

## 10. 实施记录

**段一已完成**（2026-11-05 · 版本 **v0.23.0** · 数据面 + 内容资产技能；渲染待段二）

| 文件 | 结果 |
|---|---|
| `src/host/capabilities/projects/model/modules.js` | 新增（约 350 行，零依赖）：只读解析 + 枚举 / 上限校验 + 单条非法只跳过 + `dependsOn` 悬空只提示 + `scanCoverage()`（realpath 边界、不跟随符号链接、跳过依赖 / 产物目录、代码扩展名白名单、上限可注入） |
| `src/host/capabilities/projects/controller/operations.js` | `project()` 增量返回 `modules` / `modulesError`（与 status / todos 同一处、同一套降级） |
| `src/assets/skills/project-modules/SKILL.md` | 新增：位置 / 形状 / 字段表 / `owns` 三种写法 / 怎么写 / 不写什么 / 与 status 分工 / 何时更新 |
| `src/assets/skills/catalog.json` | 登记 `project-modules`（dsh-plugin + obsidian-plugin，同 `project-status`） |
| `scripts/probe-host.mjs` | 新增第 17 节 8 条断言（96 → **104**） |
| `docs/modules/index.json` · `retrieval.json` | 新增单元 `project-module-graph`（33 条 / 81 文件，full 13）+ 一条检索用例 |

**过程中修掉的真 bug**：`owns` 的 `dir/**` 匹配把 `pattern.slice(0, -2)` 当成前缀，算出 `src/tasks//`，
导致通配形同失效——被覆盖率断言（`covered 2` 实测 1）当场抓住并修正为 `slice(0, -3)`。

**段二已完成**（2026-11-05 · 版本 **v0.23.1** · 渲染）

| 文件 | 结果 |
|---|---|
| `src/client/capabilities/projects/model/project-modules.js` | 新增：展示口径（分栏 → 能力分组 → role 排序、统计 / 覆盖率 / 新鲜度文案、被依赖计数、徽标） |
| `src/client/capabilities/projects/view/modules-panel.js` | 新增：功能图页（统计条 / 分栏 / 单元卡 / 选中详情 / 未覆盖清单 / 台账警告 / 三态） |
| `src/client/capabilities/projects/{constants,pages}.js` | 页面 id `modules` + 注册（能力 pages 从 5 → 6） |
| `src/client/capabilities/projects/view/workspace-panel.js` | 工作台主页「功能图 · N 个单元 · 覆盖率 X%」入口（未登记时显示「功能图（未登记）」） |
| `src/client/app.js` | `goModules` 切页 + `onModules` 注入 + `__internals` 导出 `ModulesPanel` |
| `src/client/kernel/ui.js` | 新增 `graph` 图标（非破坏：新增一个 name 分支） |
| `src/client/capabilities/projects/view/theme.js` | 追加 `vibe-mod-*` 样式块（DSH 令牌，无写死颜色） |
| `scripts/probe-client.mjs` | 新增第 21.5 节 10 条断言（146 → **156**）；页面注册表断言补 `modules` |

**检索自测的一个真实反馈**：把「功能图 / 覆盖率」写进 client 条目的 whenToUse 后，
原先只认 host 条目的用例命中率下降——说明两个条目语义上都在覆盖它。处理方式是
**把这条的 expect 补全为两条都算对**，同时**另加一条只认 host 的精确用例**（覆盖率怎么算 / 扫哪些目录），
而不是把用例删掉或降基线。顺带又暴露出 `project-module-graph.whenToUse` 缺「扫描 / 目录 / 上限」等真实说法，已补。

### 段后补（2026-11-05 · v0.23.2 · 让本仓自己当演示项目）

用户要求「把当前项目加入 vibe studio，用当前项目做演示项目」，落地过程中暴露三处真问题：

1. **内容资产把覆盖率压成假的**：模板目录里的 `.mjs/.ts/.sh` 被当成"未登记的功能代码"。190% 的
   台账本来就排除 `src/assets/**`（`build-modules` 的 `EXCLUDE_PREFIXES`），但项目侧的扫描看不见这条约定。
   → 台账新增**顶层可选 `exclude`**（写法与 `owns` 完全一致），命中的路径既不进分母也不进清单；
   派生脚本为本仓写 `exclude: ["src/assets/**"]`；`scripts/**` **故意不排除**——门禁脚本是真实代码，
   正好当「未登记文件」的真实样例。
2. **构建产物也被算进来**：`lib/client.js` 是拼装产物。→ 扫描跳过目录补 `lib`（与 dist / build 同类）。
3. **本仓需要一份项目侧台账，但不能手写**：手写 = 两份真相。→ `build-modules.mjs` 新增
   `--emit-project`（**唯一写盘路径**，默认仍只读）把插件台账投影成 `.vibe-studio/modules.json`；
   `updatedAt` / `revision` 取 git（台账文件最后提交时间 / 提交次数），同一份源码派生逐字节一致，
   不会"跑一次就脏工作区"；文件里带 `source` 与 `note` 标明来源。
   顺带修好两个百分比 bug：`exclude` 命中项曾先计入分母（`scanned` 在排除之前自增），
   以及 `matcherForPatterns` 少了一个闭合括号（`owns` 通配因此静默失效）——都是先被断言抓出来的。

**本仓演示数据**：33 个单元 / 89 个代码文件 / **覆盖率 93%** / 未登记 6 个（全是 `scripts/*.mjs`）。
根目录加 `vibe-studio.json`（`schema: 1`，`id: dsh-vibe-studio`）+ `.vibe-studio/status.json`（AI 判断）。

**检索自测的连带修正**：给 `project-module-graph` 补 `exclude` 关键词后，一条「status.json 怎么读」的用例
被它抢了排位——根因是打分把 `.vibe-studio/` 这类 **latin 路径前缀**当成了语义重合。
→ `eval-modules.mjs` 把二元组按字符种类拆开（汉字权重 0.8），路径前缀不再刷分；基线保持 26/26。

**遗留（不属于本提案）**：`detail` 字段只展示文字、不加载 md 内容；段三（搜索 / 只看 full）未做。
