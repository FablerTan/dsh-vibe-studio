# <displayName> — Xcode App 项目指令

> 由 dsh-vibe-studio 于 <createdAt> 初始化（模板 xcode-app；项目 id `<id>`）。
> 本文件是给本仓库工作的 agent / 人的入口；`README.md` 与 `.vibe-studio/` 是同一套工作流的另外两块。
> 这是**应用项目**，不是 DSH 插件：不要往根目录加 `package.json`、`src/index.js`、`cordis.patch.yml` 这类插件骨架。

## 0. 接手先确认现状

1. 读 `vibe-studio.json`（项目锚点，不要删）与 `.vibe-studio/status.json` / `.vibe-studio/modules.json`；没有就按第 3 节初始化。
2. 看 `.vibe-studio/sketch/` 有没有页面稿；有就先读页面，再改 SwiftUI 或接实现。
3. 跑 `git status --short`；不要覆盖用户未提交的改动，不要自行 `git reset` / `git clean`。

## 1. 本项目的插件工作流

- **状态**：用 `project-status` 技能维护 `.vibe-studio/status.json`（阶段 / 健康度 / 摘要 / 当前焦点 / 下一步 / 风险 / 待决决策）。
  完成一个阶段或一次交付时更新，不要等收尾才写。
- **功能台账**：用 `project-modules` 技能维护 `.vibe-studio/modules.json`；新增 / 拆分 / 删除功能单元时同步，
  让工作台「功能图」能回答「这个功能在哪、什么时候用」。
- **界面设计**：用 `project-ui` 技能写 `.vibe-studio/sketch/home.html`（`ui-html/v1`）；
  设计判断、组件选择与可及性评审用 `hci-design`。
- **旁注**：`.vibe-studio/sketch/home.annotations.json` 只由 UI/UX 画布写；不要手改，也不要把旁注当成需求正文。
- 技能由 dsh-vibe-studio 复制进 `.agents/skills/`（工作台「设置 → 技能」安装 / 更新 / 删除）。
  本次初始化：<skillsMode>；当前 manifest 的技能声明：<skillsSource>。

## 2. 工作流约定（技能按这段适配项目）

- **文档账本**：`docs/` 是项目文档根；`docs/README.md` 是索引，`docs/roadmap.md` 记需求状态
  （已完成项随「最近六项」窗口搬进 `docs/roadmap-archive.md`，活账本只写「现在」），
  `docs/changes/` 放会改运行行为的提案（模板 `docs/changes/template.md`）。已有 `docs/` 就沿用，
  不要另建一套平行账本。
- **计划 / 提案**：计划用 `vibe-studio-plan`，成文用 `vibe-studio-proposal`；产物写 `docs/`，不要写到 `.vibe-studio/plan/`。
  已有项目若没有 `docs/`，先按本段补最小骨架，再开始计划。
- **验证闸门**：构建 `xcodebuild ... build`，测试 `xcodebuild ... test`；提交前至少跑 build +
  相关测试。命令口径与失败处理用 `xcode-dev-loop`，不在本文件重复。
- **文档归属**：用法 / 结构写 `README.md`；接手顺序 / 命令 / 边界写本文件；阶段 / 焦点 / 风险写
  `.vibe-studio/status.json`；功能单元写 `.vibe-studio/modules.json`；历史版本进 README「版本历史」。
- **范围**：不在仓库根目录放散落 md；不把 `.vibe-studio/` 当文档目录；不复制 `docs/` 已有文档再改一份。

## 3. 初始化顺序（新纳管项目先做）

1. 在工作台确认项目卡已经出现，并且模板是 **Xcode App**。
2. 让 AI 依次跑 `project-status`、`project-modules`、`project-ui`：先写一份真实状态，再登记已有功能单元，
   最后画第一张关键页面（没有页面就从首页 / 主流程开始）。要改运行行为时先用 `vibe-studio-plan`
   在 `docs/changes/` 出提案，批准后再动手。
3. 跑一次 `xcodebuild` 与测试，把结果写进状态库的「下一步」或「风险」；不要只写「已完成」。
   构建 / 测试 / 截图 / AX 快照的步骤见 `xcode-dev-loop`。

## 4. Xcode 开发循环

命令都在工程根执行；`App.xcodeproj` / `App` 是示例，换成你的工程名与 scheme。
完整命令、结果包摘要与常见失败处理见 `xcode-dev-loop` 技能；这里只留项目每天要用的最短命令。

```bash
xcodebuild -list                       # 看 project / target / scheme
xcrun simctl list devices available    # 看可用模拟器
xcrun simctl boot "iPhone 15 Pro"      # 需要时启动
open -a Simulator

xcodebuild -project App.xcodeproj -scheme App \
  -destination 'platform=iOS Simulator,name=iPhone 15 Pro' build

xcodebuild -project App.xcodeproj -scheme App \
  -destination 'platform=iOS Simulator,name=iPhone 15 Pro' \
  -resultBundlePath .build/Test.xcresult test
```

- 测试结果先读摘要，再决定要不要翻附件：
  `xcrun xcresulttool get test-results summary --path .build/Test.xcresult`。
- 截图：`xcrun simctl io booted screenshot .vibe-studio/sketch/shots/home.png --type=png`
  （也支持 `jpeg` / `tiff` / `bmp` / `gif`）；原始截图只作素材，画布页面里要用 `data:` 内嵌。
- 格式化：`xcrun swift-format format --in-place --recursive App AppTests`（目录按项目实际改）。
- `.xcodeproj/project.pbxproj` 能不动就不动：优先用 Xcode 的 synchronized folder（「Create folders」/
  「Convert to Folder」）加文件；必须改工程文件时，一次只改一件事，并在状态库写明原因。

## 5. SwiftUI 与 UI/UX 画布

- 页面真源是单文件 HTML：`.vibe-studio/sketch/home.html`。要求：内联 CSS、**不写 script 标签**、
  图片只用 `data:` URI、单文件不超过 512 KB。
- 每个可标注元素带唯一的 `data-vs-id`（kebab-case）；它同时是 SwiftUI 的 `.accessibilityIdentifier`，
  这样「画布上的块 / AX 元素 / 代码里的控件」能对上。不要用中文、空格或重复值。
- 运行时快照路径（推荐）：在模拟器里跑 App → 截图 → 用 XCUITest 读 AX frame → 生成一张透明热点 HTML，
  把截图作为 `data:` 背景、每个 `data-vs-id` 按 AX frame 定位。不要依赖画布执行脚本。
- 页面和 SwiftUI 不一致时，先改页面还是先改代码由用户决定；在状态库记下这个取舍，不要静默改两边。

## 6. 提交与边界

- 会改变运行行为的改动先出方案 / 提案，再动手；不要以「顺手」名义夹带重构。
- 提交前至少跑一次 build 与相关测试；失败就停在失败处，不要用 `--no-verify` 绕过。
- `.git` 的 `pre-commit` 钩子由 dsh-vibe-studio 写入：没有 `package.json` 时是空操作；
  有 `package.json` 时会跑 `pnpm check`，先确认它对本项目有意义。
- 不提交 `DerivedData/`、`build/`、`xcuserdata/`、`.build/` 与原始截图目录（见 `.gitignore`）。
- 不删 `vibe-studio.json`、不删 `.vibe-studio/`；删了项目会掉出插件管理，状态 / 台账 / 画布也会失去落点。
