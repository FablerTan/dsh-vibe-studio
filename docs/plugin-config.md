# 插件配置指南（安装后帮助）

> **安装后的配置 / 上手 / 排错帮助**：七个配置键怎么填、怎么组合、配完怎么用、没生效先查哪里。
>
> 面向**已经装好 dsh-vibe-studio、准备开始用**的人：先配什么、每个开关改了什么、配完怎么用、
> 没按预期生效时先查哪里。功能全貌与版本历史看根 [README.md](../README.md)，结构 / 决策 / 协议
> 看 [docs/](./README.md)；本文只讲「配置 + 上手 + 排错」。
>
> 配置键的唯一事实源是 [`src/host/kernel/config.js`](../src/host/kernel/config.js)（`Config` schema +
> `normalizeConfig` 的实时 getter），配置卡片的界面口径在
> [`src/client/capabilities/projects/view/settings-card.js`](../src/client/capabilities/projects/view/settings-card.js)。
> 本文若与代码不一致，以代码为准并顺手改本文。
>
> 这份文档也可以直接交给 AI 助手读：每个键的默认值、边界、依赖关系与验证方式都写在文里，
> 文末另有一节「给 AI 助手的速查」。

## 0. 三十秒上手

1. 左栏「插件」→ 打开 `dsh-vibe-studio` → 在「项目父目录」卡片填一个**已存在**的绝对路径 → **保存**。
2. 左栏「工作台」→ **新建项目**（或「纳管已有项目」）→ 按向导生成 / 接入一个项目。
3. 左栏「任务」→ **+ 新建**一张任务，关联刚建的项目 → 把卡片拖到「**就绪**」。
4. 在并发上限内，插件会自动开一个 DSH 会话跑它；会话首个轮次结束后任务转「待复核」。
5. 你看过改动 / 测试后，把卡片拖到「已完成」。工作树模式下，合并与回收都在任务详情里**手动点**。

配置保存后**立即生效，不需要重启 GUI**（这些字段都是 volatile 的，见 §2）；只有「工作树模式」
本身要求宿主的「变更请求与工作树」套件已经启用。

**确认插件已启用**：左栏能看到「工作台」「任务」两个入口，「插件」页里能找到 `dsh-vibe-studio`
的配置卡片。没有的话先按根 [README.md](../README.md)「激活」一节启用 bundle，重启**该 profile** 的
GUI；安装 / 卸载命令也写在那里。

## 1. 配置存在哪里

- **配置是 profile 级，不是项目级。** 它写在当前 profile 的
  `~/.dsh/profiles/<profile>/cordis.patch.yml`（`DSH_HOME` 指向别处时以 `DSH_HOME` 为准）里
  `id: dsh-vibe-studio` 那一行的 `config:` 下。换 profile 就是另一份配置。
- **推荐从界面改**：左栏「插件」页 → `dsh-vibe-studio` → 配置卡片。保存由 DSH 的配置编辑器写回
  该 profile，volatile 字段原地生效。配置卡片分成两组：
  - 「项目父目录」→ `projectParent`；
  - 「任务派单 / 工作树」→ `autoDispatch` / `maxRunningSessions` / `maxRunningPerProject` /
    `worktreeMode` / `integrateCommit`（一次「保存派单设置」写入这五项）；
  - 「资源根同步（WebDAV）」→ `syncEnabled`（一次「保存同步设置」写入这一项；远端地址 / 凭据在「同步」页里填，不进 profile）。
  `assetsRoot`（内容资源根，§3.7）目前**只在 profile 里手填**，卡片暂不渲染。
- **界面入口不可用时**（宿主没有配置表单，或你在无 GUI 的环境）：可以手改 profile 的
  `cordis.patch.yml`，但必须先备份、只改本插件那一行、保留同文件里的其他行 / 注释 / `!!js` 表达式；
  改完若没生效，重启**该 profile** 的 GUI 再验证。不要在 GUI 正开着配置页时又从外部改同一个文件，
  两边同时写会互相覆盖。
- **不要把配置写进项目**：`projectParent` / 派单开关不属于项目数据；项目里的 `.vibe-studio/` 和
  `vibe-studio.json` 各有用途（见 §6）。
- **配置不是权限沙箱**：`projectParent` 限定扫描范围与创建 / 纳管的目标位置，但插件仍以宿主进程
  权限运行；不要把机器上不该给 AI 看的目录放进扫描范围。

## 2. 配置项总表

| 键 | 类型 / 默认 | 一句话作用 | 生效方式 |
|---|---|---|---|
| `projectParent` | 字符串，缺省**未配置** | 项目扫描根目录；新建项目的默认落点 | volatile，保存即生效 |
| `autoDispatch` | 布尔，默认 `true` | 是否自动把「就绪」任务派给新会话 | volatile，保存即生效 |
| `maxRunningSessions` | 整数 `1..10`，默认 `8` | 本插件派单会话的**全局**并发上限 | volatile，保存即生效 |
| `maxRunningPerProject` | 整数 `1..10`，默认 `3` | **工作树模式下**同一项目的并发上限 | volatile，保存即生效 |
| `worktreeMode` | 布尔，默认 `false` | 一个任务一个 git 工作树 / 分支 | volatile，保存即生效（前提见 §3.5） |
| `integrateCommit` | 布尔，默认 `true` | 合并 + 集成通过后是否自动提交集成产物 | volatile，保存即生效（只在合并后有动作） |
| `assetsRoot` | 字符串（绝对路径），缺省**未配置** | 内容资源根：你自己放的模板与技能（用户层） | volatile，保存即生效；**界面暂未提供输入框**，见 §3.7 |
| `agentSkillWrite` | 布尔，默认 `true` | 允许 agent 通过 `vibe_skill_write` 回写已链接技能（原因必填） | volatile，保存即生效；关掉后会话里不再出现技能工具 |
| `agentSkillGuard` | 布尔，默认 `true` | 技能回写提示词：常驻提示词段（只在技能落点 + 有已链接技能的会话注入） | volatile，保存即生效；关掉后不注入（见 §3.6c） |
| `skillTargetAnyDir` | 布尔，默认 `true` | 技能落点放开到任意目录（没有 `vibe-studio.json` 也认 `.agents/skills`） | volatile，保存即生效；关掉后只有被管理项目能收发技能（见 §3.6d） |
| `syncEnabled` | 布尔，默认 `false` | 资源根跨设备同步：工作台壳内「同步」页 + 全部 `/sync` 路由是否可用（卡片第三块） | volatile，保存即生效；关掉后每个 operation 回 `SYNC_DISABLED`（不发网络请求）。远端地址 / 凭据在「同步」页里配，不进 profile（见 `docs/content-sync.md`） |

> volatile 的含义：值由配置编辑器就地更新，插件读取的是实时 getter；不需要重启 profile。
> 上表九个键里界面提供七项（`assetsRoot` 需手填 profile，理由见 §3.7）；键之外的值不会改变插件行为；
> 缺省 / 非法数值由 `normalizeConfig` 兜底（非整数或小于 `1`
> 回落到默认值，大于 `10` 夹到 `10`），所以手写配置也尽量用合法整数。

## 3. 逐项说明

### 3.1 `projectParent`：项目从哪来

- **填什么**：一个**已存在目录**的绝对路径（如 `/Users/me/projects`），不要用 `~`、相对路径或
  指向某个项目自身——它要的是「所有项目的上一级」。
- **配了之后**：
  - 主页会扫描这个目录的**下一层**（不递归、跳过以 `.` 开头的目录），把带合法 `vibe-studio.json`
    的目录列为项目；没有 manifest 的既有目录进「纳管」候选（最多列 100 个）。
  - 新建项目默认落在 `<projectParent>/<项目 id>`；创建 / 纳管时显式给出的目标路径也必须落在它之内。
  - 最近创建 / 纳管的项目即使不在扫描范围内，也会凭最近项目缓存出现在主页（重启 GUI 后仍在）。
- **没配时**：主页只显示最近创建 / 纳管的项目；新建项目必须每次显式填父目录；不能从配置目录扫描
  候选。
- **保存时不检查目录是否存在**：界面只拦空值 / 非绝对路径；目录不存在时主页扫描只给警告，
  新建项目会在预览 / 执行阶段报错。所以保存后没看到项目，先确认路径真的存在、且下一层确实有项目。
- **一个项目只有一个锚点**：只有 `vibe-studio.json` 决定「这个目录是不是被管理项目」；
  父目录扫描只是发现入口，不维护第二份名单。删掉 manifest，项目就会从列表里消失。

### 3.2 `autoDispatch`：就绪任务要不要自动跑

- 默认开启。只有**显式关掉**（`false` / 取消勾选）才停止自动派单；新建、拖到「就绪」、编辑任务
  都会触发一次补位尝试。
- 关闭后，「**交给 DSH**」这个手动按钮仍然可用；不受「就绪」列限制，立即派单。
- 任务页头的「暂停 / 继续」是**进程内**状态：暂停只影响当前这次 DSH 运行，重启 GUI 后恢复自动派单。
  想长期不自动跑，用这个配置开关。
- 自动派单只数**本插件派出的会话**：你手动开的会话不占这里的并发额度。
- **会消耗模型调用**：每个派单都是一次真实的 DSH 会话。不用时关掉开关或暂停，别让它空转。

### 3.3 `maxRunningSessions`：全局最多几个派单会话

- 整数 `1..10`，默认 `8`；只统计本插件派单且仍在运行的会话。
- 达到上限时，新的就绪任务留在队列里等；有会话结束会自动补位。
- 建议从 `2..4` 起步：会话会抢模型配额 / CPU / 磁盘，`8` 是上限而不是推荐值。

### 3.4 `maxRunningPerProject`：同一项目最多几个

- 整数 `1..10`，默认 `3`，**只在 `worktreeMode` 打开时生效**。
- 工作树模式关闭时，同一项目仍然**一次只允许 1 个**派单会话——这是为了避免两个 agent 在同一个
  检出里互相踩文件。此时这一项填多少都不改变行为。
- 工作树模式打开后，同一项目最多同时跑这个数，且仍受 `maxRunningSessions` 的全局上限约束。

### 3.5 `worktreeMode`：一个任务一个检出

- 默认关闭。打开前必须同时具备：
  1. 宿主提供工作树服务（DSH 的「变更请求与工作树」套件 / `ctx.worktrees`）；
  2. 宿主提供 subprocess 服务（执行 git）。
- 配置卡会读 `/tasks/worktree/status` 检测；服务不可用时开关会灰置并给出提示。即使绕过界面把值
  写成 `true`，派单也会失败（`WORKTREE_UNAVAILABLE`），不会凭空建树。
- 打开后的派单顺序是「建会话 → 建工作树 / 分支 → 投递任务简报」；任务会话在自己的检出里改文件，
  完成前**自行提交**，插件不代提交。建树失败时不投递、任务状态不变。
- **合并由你手动触发**：任务详情里先做只读预检，再点合并；目标固定为**源检出当前分支**，
  `git merge --no-ff`。冲突会 `--abort` 并停在「待复核 / conflict」，可另开复核会话；
  插件不做自动合并、不自动解冲突。
- 合并成功后可以手动回收工作树 / 分支：只处理本插件创建、已合并、干净、且没有运行会话的检出。
- 关闭工作树模式时，会话直接以项目目录为 cwd 运行，同项目一次只有 1 个。

### 3.6 `integrateCommit`：合并后要不要自动提交集成产物

- 默认开启，只对「工作树模式 + 合并成功」这条路径有意义。
- 合并成功后，如果项目根有 `scripts/integrate.mjs`，插件会在**源检出**跑一次集成：
  - 开：脚本带 `--commit`，通过闸门后 `git add -A` 并提交一条
    `chore(release): 集成入站变更并重生成账本（vX.Y.Z）`；没有暂存改动时跳过提交（不算失败）。
  - 关：只写工作区，**不提交**；下次合并前需要你自己提交这些集成改动，否则预检会因源检出不干净
    而拒绝合并。
- 项目没有 `scripts/integrate.mjs` 时这一步静默跳过，不影响合并结果；集成失败只记录活动，
  **不回滚已完成的合并**。
- 如果你不希望插件在源检出里自动提交（例如想自己审一遍集成产物），把它关掉。

### 3.6b `agentSkillWrite`：agent 能不能回写技能

- 默认**开启**（D93 / [提案 0105](changes/0105-skills-library.md)）：会话 cwd 所在的**技能落点**
  （被管理项目，或任意目录的 `.agents/skills`；R-110 / D98）里至少一个技能已链接时，会出现
  `vibe_skill_list` / `vibe_skill_get` / `vibe_skill_write` / `vibe_skill_record` 四个工具；
  `vibe_skill_write` 可写**已链接**技能目录内任意文件（文本 / base64），但必须带 `reason`（≥ 8 字符），
  每次写入生成版本快照（页面可恢复）。
- 关掉后写工具（`vibe_skill_write` / `vibe_skill_record`）不再出现在会话里；读工具也不出现（四个一起走同一门控）。
  页面上的技能管理不受影响。
- 安全网不随开关关闭：原因、版本快照、页面恢复、路径白名单始终生效。机制见 [`skills-library.md`](skills-library.md)。

### 3.6c `agentSkillGuard`：解决完问题会不会回写技能

- 默认**开启**（R-111 / [提案 0109](changes/0109-prompt-only-skill-writeback.md)，撤销 0107 的钩子层）：
  会话 cwd 的技能落点里、且至少一个技能已链接时，系统提示词常驻一条回写规则（`vibe-studio:skill-writeback`，order 5100）——
  解决完非平凡问题后用 `vibe_skill_record` 记一条、改正文用 `vibe_skill_write` 并写原因、
  收尾（尤其提交前）自检、没有可复用经验就别写。
- **纯提示词**：插件不监听工具调用、不写待回写标记、不在提交时拦截；`git commit` 不会因回写被拒绝。
  模板 `pre-commit` 只跑项目自带检查（`pnpm check` / `check:branch`），与回写无关。
- 关掉后不注入提示词段；`agentSkillWrite` 关闭时它也不动作。R-108 的回合收尾 steering 与 R-109 的
  提交钩子校验均已撤销（D95 / D96 只作历史）。
- 机制与生效条件见 [`skills-library.md`](skills-library.md) §6.1。

### 3.6d `skillTargetAnyDir`：技能落点要不要放开到任意目录

- 默认**开启**（R-110 / [提案 0108](changes/0108-skill-target-any-dir.md)）：技能落点不再要求目标目录是「被管理项目」——
  有 `vibe-studio.json` 走模板 `skills.dir`，没有就用 `<落点根>/.agents/skills`（从会话 cwd 向上找 manifest，
  最多 32 层、遇 git 根停）。技能页「项目」tab 的「任意目录」区块就是它的入口。
- 关掉后回到旧口径：非纳管目录一律 `SKILL_TARGET_NOT_FOUND`（技能页只能给被管理项目发放）。
- **不改「被管理项目」的判定**（INV-10）：任意目录只是技能落点，不进项目清单、不写 manifest、不参与工作台 / 派单。
- 机制见 [`skills-library.md`](skills-library.md) §4。

### 3.7 `assetsRoot`：模板与技能的用户层放在哪

内容资产分两层（D91 / 提案 0103）：

- **种子**：插件包里的 `src/assets/`，随版本分发、只读；
- **用户层**：`<DSH_HOME>/vibe-studio/`（默认），形状与种子对称——`templates/<id>/`、`skills/<id>/`、
  `skills/catalog.json`。

读时按 id 合并：同 id **用户层赢**（正文与元数据都取你的），模板归属（`templates[]`）继承种子的声明；
用户层里只丢一个技能目录、不写 `catalog.json` 也会出现（按「不限定模板」列出）。

- 想换位置（团队仓 / 独立目录）：在 profile 的 `cordis.patch.yml` 里给本插件加 `assetsRoot: /abs/path`。
- 同一个根目录还可以放一份 `session.json`（`label` / `prompt`）：工作台动作区会出现**「配置会话」**按钮，
  点一下就在这个目录开一条 DSH 会话并投递提示词（资源层工作入口，详见 [config-sessions.md](config-sessions.md)）；
  专属技能放 `<根>/.agents/skills/`，插件不复制。没有这份文件时按钮不出现。
- 只支持**绝对路径**；写成相对路径会被忽略并退回默认根（日志一条 warn），不会阻断启动。
- 目录不存在 = 只用种子，行为与升级前完全一致；插件**只读**这两层，不建目录、不复制、不删文件。
- 想恢复某个被你自己覆盖的技能：删掉用户层里同名目录即可（下一次读就回到种子）。

**为什么界面还没给输入框**：写盘动作（复制种子到用户层 / 同步基线 / 冲突提示）属于技能管理页（R-105），
那一期一起做；现在手填 profile 就够了。

## 4. 推荐配置组合

| 场景 | `projectParent` | `autoDispatch` | `maxRunningSessions` | `maxRunningPerProject` | `worktreeMode` | `integrateCommit` |
|---|---|---|---|---|---|---|
| 第一次装好，只想手动试 | 必填 | 关 | `2` | 不生效 | 关 | 关 |
| 逐项目串行（最稳） | 必填 | 开 | `3` | 不生效 | 关 | 关 |
| 同项目并行（需要隔离） | 必填 | 开 | `6~8` | `2~3` | **开** | 开 |
| 多个项目各跑各的 | 必填 | 开 | `8` | `1~2` | 开 | 开 |

> 「不生效」不是「不能填」：工作树模式关闭时 `maxRunningPerProject` 不参与判断，保持默认即可。
> 并行度越高，模型调用、磁盘和合并冲突的成本越高；不确定就先按「逐项目串行」来。

## 5. 配完怎么用（最短路径）

1. **配父目录**（§3.1）→ 主页能看到扫描到的项目，或至少能新建 / 纳管。
2. **建 / 纳管项目**：工作台右上角「新建项目」；已有项目目录走「纳管已有项目」。创建 / 纳管成功会
   建一个绑定该项目的交接会话，成功后自动跳转。
3. **建任务**：任务页「+ 新建」，写清标题 / 正文 / 项目 / 优先级；也可以从工作台把项目卡拖到待办区
   直接建任务并自动关联该项目。
4. **进入派单队列**：把任务拖到「就绪」，或在任务详情点「交给 DSH」。前者受自动派单调度，后者立即派。
5. **等复核**：会话首个轮次结束后任务自动转「待复核」；失败会按 30s → 5min 退避重试，任务本身不变，
   活动里记 `dispatch_failed`。
6. **收尾**：看过改动与测试后拖到「已完成」；工作树模式下还要在任务详情里**合并**，再按需**回收**工作树。

细节（会话交接、项目详情、功能图、MCP 分配、UI/UX 画布、手机访问）见根
[README.md](../README.md) 的功能小节；机制的取舍见 [mainline.md](./mainline.md) 与
[decisions.md](./decisions.md) 对应编号。

## 6. 不在 `config` 里的设置（别找错地方）

| 想改什么 | 去哪里 | 存储位置 |
|---|---|---|
| 某个项目能用哪些 MCP server | 项目详情 →「设置」弹层 → MCP 区块 | 项目内 `.vibe-studio/mcp.json` |
| 项目阶段 / 健康度 / 下一步 | 让 AI 用 `project-status` 技能维护 | 项目内 `.vibe-studio/status.json` |
| 功能台账 / 功能图 | 让 AI 用 `project-modules` 技能维护 | 项目内 `.vibe-studio/modules.json` |
| 界面页面与旁注 | 右栏「UI/UX」画布 / 让 AI 用 `project-ui` 技能 | 项目内 `.vibe-studio/sketch/*.html` + `*.annotations.json` |
| AI 可以把待办发到哪个关联项目 | 编辑项目根的 `vibe-studio.json` 的 `related` | 项目内 `vibe-studio.json` |
| 手机访问开关 / 配对码 / 设备撤销 | 工作台页头「手机访问」弹层 | `~/.dsh/storages/dsh-vibe-studio/remote/state.v1.json`、`devices.v1.json` |
| 暂停自动派单（临时） | 任务页头「暂停」 | 进程内状态，重启后恢复 |
| 自己的模板 / 技能（跨项目复用） | 直接编辑 `<DSH_HOME>/vibe-studio/`，或配 `assetsRoot` 指到你的目录 | 本机资源根，不进项目 |

这些位置与 `cordis.patch.yml` 里的键是**两套事实**：项目文件跟着项目走、可以进 git；
插件配置跟着 profile 走、只属于这台机器。

## 7. 常见问题

| 现象 | 先查 | 处理 |
|---|---|---|
| 「插件」页没有本插件的配置卡片 | 宿主是否有 settings / configForms；插件是否真的启用 | 升级到带配置表单的 DSH；或按 §1 手改 profile（先备份）；插件其余功能不受影响 |
| 保存后提示「未生效」 | 是否另一个窗口 / 会话刚改过配置 | 重新读取后重试；值可能被更高层的配置覆盖，界面会给出原因 |
| 主页只显示最近项目，扫描不到想要的目录 | `projectParent` 是否配、路径是否存在、下一层是否有 `vibe-studio.json` | 修正父目录；已建好的项目用「纳管已有项目」接一次，或直接填绝对路径 |
| 项目在列表里状态异常 / 重启后消失 | 项目内 `vibe-studio.json` 是否合法、是否被删 | manifest 是唯一判定；修复或重新纳管，坏 manifest 会标 `invalid` 并给警告 |
| 「就绪」任务不自动跑 | `autoDispatch` 是否关、页头是否暂停、全局 / 同项目额度是否满、有没有会话服务 | 看页头「派单 N/M」与任务活动；关掉暂停、调高上限或等会话结束 |
| 派单失败、任务没变 | 项目目录是否存在 / 可读；宿主是否提供会话服务；工作树是否创建失败 | 先修目录 / 服务；失败会退避重试，任务不会被改成「进行中」 |
| 工作树开关灰置 | 是否装了「变更请求与工作树」套件；`subprocess` 是否可用 | 先启用套件并重启该 profile，再回来打开；不要手写 `true` 绕过 |
| 工作树模式下合并被拒 | 任务会话是否仍在跑；源检出是否干净；是否已有进行中的合并 | 等会话结束并自行提交；处理干净后再合并；冲突按提示开复核会话 |
| 合并后没有自动提交 | `integrateCommit` 是否关；项目有没有 `scripts/integrate.mjs`；闸门是否红 | 看任务活动里的 `integrate` / `integrate_failed`；没脚本就手动跑项目自己的收尾 |
| 手改 profile 后配置没变 | 改的是不是当前 profile；文件是否被 GUI 覆盖；是否重启过 | 用界面保存优先；手改后重启该 profile 的 GUI 再验证 |

## 8. 数据、备份与迁移

| 内容 | 位置 | 说明 |
|---|---|---|
| 插件配置 | `~/.dsh/profiles/<profile>/cordis.patch.yml` 的 `dsh-vibe-studio` 行 | 跟 profile 走；不要把整个文件提交进项目仓库 |
| 任务库 | `~/.dsh/storages/dsh-vibe-studio/tasks/tasks.v1.json` | 任务正文 / 状态 / 活动时间线；两个 GUI 同开同一 `DSH_HOME` 时后写覆盖前写 |
| 最近项目缓存 | `~/.dsh/storages/dsh-vibe-studio/recent.json` | 只是发现入口，可重建；不决定项目是否被管理 |
| 手机访问状态 / 设备 | `~/.dsh/storages/dsh-vibe-studio/remote/` | 开关、端口、设备令牌摘要（只存 `sha256`） |
| 项目数据 | 各项目目录内 `vibe-studio.json` + `.vibe-studio/` | 跟项目走、可进 git（`mcp.json` / 旁注按项目约定） |

- **备份 / 迁移**：配置 + `~/.dsh/storages/dsh-vibe-studio/`（至少 `tasks/`）一起带走；`recent.json`
  可以不带，重建即可。
- **不要**把 profile 的 `cordis.patch.yml` 提交到业务仓库，也不要把它当成项目模板的一部分。

## 9. 安全与边界

- **配置里不要放密钥 / token**：本插件的七个键都不是凭据。手机访问的设备 token 由插件自己生成并
  只存摘要，不需要你填。
- **`projectParent` 不是隐私边界**：它只决定扫描与创建范围；真正的隔离靠目录权限和项目自身的
  `.gitignore` / 凭据管理。
- **派单会改任务与会话**：自动派单只把「就绪」转「进行中」、结束后转「待复核」；不会替你把任务标
  「已完成」，也不会替你在工作树里提交。
- **合并 / 回收 / 集成都是显式动作**：插件不自动合并、不自动解冲突、不自动删你没让它删的工作树。
- **手机访问默认关闭、只读**：打开后只放行白名单读面，写路由一律拒绝；不需要时在弹层里关掉并撤销设备。

## 10. 给 AI 助手的速查

> 用户让你「看看 / 改改插件配置」时，按下面顺序做，不要凭记忆猜字段。

1. **确认对象**：是**插件**配置（profile 级，七个键），还是**项目**数据（`.vibe-studio/`、`vibe-studio.json`）？
   后者不是本文的范围，见 §6。
2. **读 schema 与当前值**：有 `cordis_inspect_query` 时用 Host 的 `Config` provider 查
   `name: dsh-vibe-studio` / 对应 entry，拿到权威 JSON Schema；没有 inspect 时读
   `src/host/kernel/config.js`，当前值读 profile 的 `cordis.patch.yml` 或界面快照。
3. **只动这七个键**：`projectParent` / `autoDispatch` / `maxRunningSessions` /
   `maxRunningPerProject` / `worktreeMode` / `integrateCommit` / `syncEnabled`（+ 资源根的 `assetsRoot` 与两个技能开关；远端 WebDAV 地址与凭据**不在配置里**）。未知键不要发明；数值用整数并落在
   `1..10`；`worktreeMode` 先确认宿主工作树与 subprocess 可用（`/tasks/worktree/status`）。
4. **写**：优先让用户在「插件」页保存（配置编辑器会校验 revision、保留文件其余内容、volatile 就地
   生效）。当前会话没有配置写入工具时，**不要绕过用户直接改 profile 文件**；用户明确授权手改时，
   先备份、只改本插件行，并说明「若未生效需重启该 profile 的 GUI」。
5. **验**：重新读一次实际值；确认没有把 `true` / 数字写成字符串；工作树 / 派单类改动再看
   `/tasks/worktree/status` 或任务页头的「派单 N/M」。不要为了验证去 kill / 重启 DSH。
6. **回报**：说清改了哪个 profile 的哪个键、旧值 → 新值、是否立即生效、需要用户点哪里验收；
   配置是用户数据，不要提交进仓库。

## 11. 相关文档

- [README.md](../README.md)：功能全貌、激活 / 验证、版本历史。
- [docs/mainline.md](./mainline.md)：主线与硬约束（INV）。
- [docs/decisions.md](./decisions.md)：配置 / 派单 / 工作树相关决策（按 `D21` / `D28` / `D61` / `D70` 查）。
- [docs/structure.md](./structure.md)：目录与分层；配置代码的落点。
- [docs/remote-protocol.md](./remote-protocol.md)：手机访问的 `/remote/v1` 协议。
- [docs/worktree-parallel-editing.md](./worktree-parallel-editing.md)：工作树并行与合并门的调研与取舍。
- [docs/README.md](./README.md)：全部文档的索引。
