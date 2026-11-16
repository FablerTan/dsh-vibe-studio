# Xcode / SwiftUI 开发循环调研

> 调研日期：2026-11-16 · 状态：**调研稿**（方案已由 [0085](changes/0085-xcode-dev-loop-skills.md) 落地，本文保留调研与取舍）
> 关联：`R-25` / [提案 0083](changes/0083-remote-mobile-gateway.md)（iOS 独立仓；等 Apple 开发技能整理后实施）
> 本机实测：macOS 26.5.2 · Xcode 26.5（17F42）· Swift 6.3.2 · iOS 26.5 模拟器
> 本文回答两件事：**① agent 怎么编译 / 校验 Xcode 工程；② SwiftUI 界面怎么进 UI/UX 画布。**

## 0. 结论

1. **编译 / 校验不靠插件造引擎**：在 Xcode 仓里放 `scripts/` + `AGENTS.md`，agent 在会话的 `bash` 里
   直接跑 `xcodebuild` / `xcrun simctl` / `xcrun xcresulttool` / `xcrun swift-format`；用
   `-derivedDataPath`、`-resultBundlePath`、`-clonedSourcePackagesDirPath` 把产物关进仓内，
   解决 DSH 会话 `workspace-write` 沙箱的写盘边界。插件不新增构建路由、也不做「构建按钮」。
2. **SwiftUI 进 UI/UX 画布，今天就能做，且不用改插件**：把运行中的 App 截图（`data:` URI）
   与 XCUITest 导出的 AX 元素帧（透明热点）合成一页单文件 HTML，放进 `.vibe-studio/sketch/`；
   用户在右栏画布选中元素写标注，agent 按 `accessibilityIdentifier` 改 SwiftUI。
   **热点 `data-vs-id` = SwiftUI `.accessibilityIdentifier` = 设计稿 `data-vs-id`**，三处同值。
3. **工程边界**：Xcode 工程放**独立仓**（0083 已定：`dsh-vibe-studio-ios`），不要放进本仓；
   本仓只提供画布与网关。v0.76.0 起已有 `xcode-app` 模板（[提案 0084](changes/0084-xcode-app-template.md)）：
   Xcode 先建项目、插件用「纳管」补齐应用侧工作流；v0.77.0 起 `xcode-dev-loop` 补上构建 / 测试 / 截图 / AX 快照。

最短路径：

```
iOS 仓（独立于本仓）
  + scripts/{build,test,lint,snapshot}.sh
  + AGENTS.md（命令、签名边界、UI 快照约定）
  + .vibe-studio/sketch/（设计稿 + 生成的 SwiftUI 快照页）
        │
        ▼
agent 在会话 bash 里：xcodebuild → simctl → 截图 / AX 帧 → 生成 HTML
        │
        ▼
用户右栏 UI/UX 画布：选元素 → 写提示词 → 「发送给会话」
        │
        ▼
agent 按 data-vs-id 找到 SwiftUI 的 .accessibilityIdentifier(...) → 改代码 → 重建 → 重新生成快照
```

## 1. 先确认事实（本机与现有约束）

### 1.1 工具链实测

| 能力 | 本机结果 | 对本方案的意义 |
|---|---|---|
| Xcode / Swift | Xcode 26.5（17F42）· Swift 6.3.2 | 可直接跑 `xcodebuild`；Swift 6 严格并发可用 |
| 模拟器 | iOS 26.5，有 iPhone 17 Pro / iPad 等可用设备 | 日常在模拟器编译、跑测试、截图 |
| `xcrun mcpbridge` | 存在（Xcode 26.3+ 的 MCP 桥） | 可把 Xcode 能力以 MCP 暴露给 agent；**要求 Xcode 正在运行** |
| `xcrun xcresulttool` | 有 `get test-results summary` / `get build-results` / `export attachments` | 机器可读的构建 / 测试结论与截图附件 |
| `xcrun simctl io` | `screenshot --type=png/jpeg/tiff/bmp/gif` | agent 可直接截图，再 `read_image` 看 |
| `xcrun swift-format` | 6.3.0 | 自带 lint / format，不必先装 SwiftLint |
| 其他工具 | 未装 XcodeGen / Tuist / xcbeautify / SwiftLint；当前 Xcode 未运行 | 方案不能依赖这些；MCP 桥现在也连不上 |

> `mcpbridge` 在 Xcode 未运行时直接 fatal（本机实测）；它不是一个可独立启动的 headless server。

### 1.2 插件侧现状（决定了什么「不用改」）

- **UI/UX 画布不是「项目清单」驱动**：它只跟当前会话的 `workingDirectory` 投影，页面只从
  `<cwd>/.vibe-studio/sketch/*.html` 读；`assertProjectRoot` 只校验「绝对路径 + 存在 + 是目录」，
  **不要求 `vibe-studio.json`**（`src/host/capabilities/sketches/model/sketch.js:119`、
  `src/client/capabilities/sketches/viewmodel/use-ui-canvas.js:284`）。
  → 一个**未纳管**的 Xcode 仓，只要开一条 cwd 指向它的会话，就能用右栏 UI/UX 画布。
- **技能发放按模板**：`skills-provider.js:190` 只发放 catalog 里声明了该 `template` 的技能；
  v0.77.0 起 `xcode-app` 映射 `project-status` / `project-modules` / `project-ui` / `hci-design`，
  以及通用 `vibe-studio-plan` / `ship` / `docs` 与 `xcode-dev-loop`；仍不含 `project-diagnose` 与
  `vibe-studio-modules`（前者只做 dsh 诊断，后者是 JS 模块台账）。
- **纳管会带模板文件**：adopt 的 plan 会把模板所有文件列进写入清单（`plan.js:332`）；
  v0.76.0 起纳管 Xcode 仓选「Xcode App」模板；**不要**再用 `dsh-plugin` 模板，否则会往 iOS 仓加
  `package.json` / `cordis.patch.yml` 等不相关文件。
- **MCP 是「全局行 + 项目白名单」**：profile 里的 `@deepseek-ai/dsh-mcp-client` 行负责连接，
  项目内 `.vibe-studio/mcp.json` 只存可见的 `serverName` 白名单（D39）；插件不启动 MCP server。
- **非目标**：不接管命令行专属能力、不做通用脚手架、不做移动端 client 半身
  （[roadmap.md](roadmap.md) §4）；iOS 端是外部 HTTP 消费者，不是本仓的 client 半身。
- **0083 已定**：iOS 不放本仓，独立仓由用户自己的 Apple 开发流程管理
  （[0083](changes/0083-remote-mobile-gateway.md) §5，见 `:120`）。

## 2. Xcode 开发循环怎么落

### 2.1 工程形态：让 agent 尽量不碰 `project.pbxproj`

`.pbxproj` 是合并冲突与「加文件还要改工程」的主要来源。三条路，按推荐顺序：

| 方案 | 做法 | 代价 | 结论 |
|---|---|---|---|
| **A. 文件系统文件夹（推荐）** | Xcode 26.5 新建 / 转换目标目录为 **folder**（Project navigator 右键「Convert to Folder」；新建时选 Create folders）。新增 / 删除 Swift 文件只动文件系统，不动工程文件 | 需要一次在 Xcode GUI 里建工程 / 转 folder；目录与 target 的 membership 由 Xcode 管理 | **首选**；Apple 明确说明 folder 在工程文件里的表示更小、合并冲突更少、工程文件会随文件系统自动更新 |
| B. XcodeGen / Tuist | `project.yml` 生成 `.xcodeproj` | 多一个第三方工具与生成步骤；本机未装；生成物是否入库要约定 | 需要「工程完全可脚本生成」时再上 |
| C. 手改 `.pbxproj` | 直接编辑 | 易冲突、易坏；agent 很难稳定改对 | **不做** |

补充：

- **Xcode 27.2 起**有开放的 JSON 工程格式（`.xcproj`，与 `.pbxproj` 并存；Xcode 27+ 支持）。
  本机 Xcode 26.5 **没有**这个格式，别按它设计；等升级后再评估，它会让 agent 改工程配置更安全。
- 提交 **共享 scheme**（`xcshareddata/xcschemes/App.xcscheme`）与 `Package.resolved`；
  `xcuserdata/`、`DerivedData/`、`.build/` 不要入库。
- 构建设置尽量放 `.xcconfig`（纯文本、可 review）；`project.pbxproj` 只在加 target / 权限时由人改。
- 如果工程已经是一堆 group：先在 Xcode 里转 folder，再交给 agent 日常开发。

### 2.2 命令面：用脚本收口，不让 agent 每次拼长命令

在 iOS 仓放 `scripts/`，每个脚本都有固定参数与固定产物路径；`AGENTS.md` 写「先用脚本，
不要绕过」：

| 动作 | 命令（示例） | 产物 / 结论 |
|---|---|---|
| 发现 | `xcodebuild -list -json`；`xcodebuild -showdestinations -scheme App`；`xcrun simctl list devices available --json` | scheme / destination / 模拟器 UDID |
| 编译 | `xcodebuild -project App.xcodeproj -scheme App -configuration Debug -destination "platform=iOS Simulator,id=<UDID>" -derivedDataPath .build/DerivedData -resultBundlePath .build/Build.xcresult build` | 退出码 + `.build/Build.xcresult` |
| 测试 | 同上把 `build` 换 `test`，可加 `-only-testing:AppTests` / `-only-testing:AppUITests`，结果写 `.build/Test.xcresult` | `xcrun xcresulttool get test-results summary --path .build/Test.xcresult --compact` |
| 构建问题 | `xcrun xcresulttool get build-results --path .build/Build.xcresult --compact` | 警告 / 错误的结构化列表 |
| 测试附件 | `xcrun xcresulttool export attachments --path .build/Test.xcresult --output-path .build/attachments` | UI 测试截图 / JSON 附件 |
| 格式 | `xcrun swift-format lint --recursive Sources Tests`；修复用 `xcrun swift-format format --in-place --recursive Sources Tests` | 非零退出 = 有 lint 问题 |
| 静态分析 | `xcodebuild ... analyze`（可选，慢） | 额外诊断 |
| 运行 | `xcrun simctl bootstatus <UDID> -b` → `simctl install <UDID> <App.app>` → `simctl launch <UDID> <bundleId>` | 进程启动 |
| 截图 | `xcrun simctl io <UDID> screenshot --type=jpeg .build/shot.jpg` | agent 用 `read_image` 直接看 |
| 日志 | `simctl launch --console`（阻塞、适合短跑）或 `simctl spawn <UDID> log stream --predicate 'process == "App"'`（限时） | 运行时错误 / 崩溃 |

约定：

- `-resultBundlePath` 的目标目录先删再建（已存在时 `xcodebuild` 可能拒绝）；不要复用同一个路径。
- 构建日志重定向到 `.build/build.log`，只在失败时提取 `error:` / `warning:`；不要让几万行日志灌进模型上下文。
- 长构建用 bash 的后台任务 / 长超时，不要阻塞整轮；结束时用退出码 + result bundle 判断。
- 脚本是**唯一命令口径**：CI、用户、agent 都跑同一份，避免「agent 记错参数」。

### 2.3 让 agent 看得见结果

- **构建 / 测试**：退出码 + `xcresulttool` 的 JSON 是主结论；控制台只作补充。
- **截图 / 视觉**：`simctl` 截图后用 `read_image` 看；UI 测试的截图用 `export attachments` 取。
- **UI 结构**：XCUITest 遍历 `app.descendants(matching: .any)`，导出
  `identifier` / `label` / `elementType` / `frame` / `isHittable` 的 JSON（见 §3.3）。
- **不需要插件路由**：agent 的 `bash` 就是「访问编译 / 校验」的通道；这符合「不接管命令行专属能力」
  的非目标，也避免在 host 里再造一套构建状态机（INV-2 / INV-4）。

### 2.4 权限、沙箱与签名（最容易卡住的一层）

DSH 会话默认可能跑在 `workspace-write`：**只能写会话工作区**。Xcode 默认把 DerivedData 写到
`~/Library/Developer/Xcode/DerivedData`，正好在仓外。对策：

1. **所有构建产物都指到仓内**：`-derivedDataPath .build/DerivedData`、
   `-resultBundlePath .build/*.xcresult`、`-clonedSourcePackagesDirPath .build/SourcePackages`、
   `-packageCachePath .build/PackageCache`。
2. **模拟器**：`simctl` 通过 CoreSimulator 服务写设备目录；写盘通常由服务进程完成，不一定受
   bash 沙箱限制——**待实机验证**。若被拦：让用户先 boot 一次模拟器、给会话更宽的文件权限，
   或改走 MCP（MCP server 是宿主拉起的独立进程，通常不受 bash 沙箱限制；同样待验证）。
3. **签名**：模拟器构建不需要签名；真机安装需要开发团队 / 证书。**不要让 agent 拿 Apple ID、
   不要自动跑 `-allowProvisioningUpdates`**。真机 / TestFlight 由用户在 Xcode 或显式命令里完成。
4. **TCC**：把 iOS 仓放在 `~/Developer/` 这类非隐私目录，避开 Desktop / Documents / Downloads
   （Xcode 26.3 的已知问题就包括隐私目录里的工程 agent 访问被拒）。
5. **首次准备**：Xcode license、模拟器 runtime、命令行工具选择（`xcode-select -p`）由用户先跑通；
   agent 只做「已准备好之后」的循环。
6. **网络**：SPM 解析、Prefire / MCP 下载都需要网络；离线时先 `-disableAutomaticPackageResolution`
   用已解析的 `Package.resolved`，或让用户先解析。
7. **宏插件嵌套沙箱（2026-11-16 实测）**：`#Preview` 等宏在 DSH `workspace-write` 下可能报
   `sandbox-exec: sandbox_apply: Operation not permitted` / `swift-plugin-server produced malformed response`。
   这是 Xcode 的 plugin server 试图再套一层 sandbox；构建时加
   `OTHER_SWIFT_FLAGS='$(inherited) -disable-sandbox'` 已实测能让 build 通过（只关 Swift 子进程沙箱，
   不关 DSH 文件权限）。更稳的路径是让用户在 Xcode GUI 里构建。

建议第一天按这个顺序验一遍（把结果记进 iOS 仓 `AGENTS.md` 的「环境事实」）：

```
xcodebuild -version
xcodebuild -list -json
xcodebuild ... -derivedDataPath .build/DerivedData build        # 是否能在 workspace-write 下写成功
xcrun simctl bootstatus <UDID> -b
xcrun simctl io <UDID> screenshot --type=jpeg .build/probe.jpg  # 是否能截图
xcodebuild ... -resultBundlePath .build/Test.xcresult test      # 是否能跑测试
```

哪一步被沙箱 / 权限拦住，就在 `AGENTS.md` 写明「这一步需要用户授权 / 在 Xcode 里做」，
不要让 agent 反复试错。

### 2.5 MCP 接不接、接哪个

| 方案 | 提供什么 | 前提 | 优点 | 代价 / 限制 |
|---|---|---|---|---|
| **Xcode 自带 MCP**（`xcrun mcpbridge`） | Xcode 的构建 / 测试 / 预览渲染等能力（发布说明提到 `RunSomeTests`；Prefire 文档提到 Xcode 自带 `RenderPreview`；完整工具表需在 Xcode 运行时用 `tools/list` 枚举） | Xcode 26.3+；**Xcode 正在运行且打开了工程**；Intelligence 设置里允许外部 agent | 原生、无需额外工具；能拿到 Xcode 的预览 / 测试能力 | 不是 headless；连接时 Xcode 会弹权限提示；Xcode 关掉就不可用 |
| **MobileBuildMCP**（XcodeBuildMCP 的后继） | build / test / run / 模拟器 / 截图 / 日志 / UI 自动化（CLI + MCP） | Xcode 16+；Homebrew 或 Node 18+ | headless；对 agent 友好；工具面全 | 外部依赖；有遥测；版本要跟 Xcode 对齐；属于「项目工具链」而非插件运行时 |
| **Prefire** | 把 `#Preview` 渲染成 PNG + JSON；`prefire mcp` 给 agent 看图；`prefire board` 出 HTML 板 | Swift 6 / Xcode 16+；项目加 SPM 插件与 `.prefire.yml` | agent 能看见 SwiftUI 预览；不需要 Xcode Previews 常开；可 CI | 项目多一个依赖；渲染有构建成本；只覆盖 `#Preview`，不是完整 App |
| **只用 CLI / 脚本** | `xcodebuild` + `simctl` + `xcresulttool` | 无 | 透明、可 CI、零额外依赖 | 没有现成的 AX 树 / UI 自动化；要自己写脚本 |

建议：

- **默认 CLI 优先**：脚本是事实源，MCP 只补「脚本不容易做」的部分（Xcode 的预览渲染、UI 自动化）。
- 需要**边在 Xcode 里改边让 agent 动**：接 Xcode MCP，设置用「While Xcode is Open」，并盯住连接提示。
- 需要**headless 跑模拟器 / 截图 / 点按**：再评估 MobileBuildMCP；如果只是 build/test，脚本足够。
- 需要**大量 SwiftUI 预览图**：Prefire 最直接；它渲染的是预览，不是运行中的 App。
- 接法：在 profile 里加一条 MCP 行（config-only bundle，`transport: stdio`，`command: xcrun`，
  `args: ["mcpbridge"]`，或 `prefire mcp` / `mobilebuildmcp mcp`），再在项目设置里勾选可见的
  server（D39）。`mcpbridge` 在 Xcode 关闭时会启动失败，别把它设成唯一路径；需要时可设
  `failOnStartupError: false` 并让脚本兜底。

### 2.6 仓内落点

| 文件 / 目录 | 内容 |
|---|---|
| `AGENTS.md` | 构建 / 测试 / lint / 截图命令；哪些步骤需要用户授权；签名边界；UI 快照约定；禁止手改 `project.pbxproj` |
| `scripts/build.sh` / `test.sh` / `lint.sh` / `run.sh` / `snapshot.sh` | 固定参数与产物路径；CI 与 agent 共用 |
| `App.xcodeproj` + 共享 scheme + `Package.resolved` | 工程真源；文件夹组织；不要提交 `xcuserdata` / DerivedData |
| `.xcconfig` | 构建设置；agent 可安全编辑的纯文本 |
| `.vibe-studio/sketch/` | 设计稿 HTML + 生成的 SwiftUI 快照页（见 §3） |
| `.agents/skills/`（可选） | `xcode-app` 是 provider 模板，技能由插件直发；这里默认空，只在离线导出时使用 |

## 3. SwiftUI 界面怎么进 UI/UX 画布

### 3.1 画布现在能接受什么

UI/UX 画布按 [sketches.md](sketches.md) 的 `ui-html/v1` 读页面：

- 单文件 HTML，内联 `<style>`；**不执行 `<script>`**；不引外部 CSS / JS / 字体；
- 图片只能用 `data:` URI；预览 iframe 有最严 CSP（`img-src data:`，`frame-src 'none'`）；
- 单页 HTML ≤ 512 KB；可标注元素必须写唯一 kebab-case `data-vs-id`；
- 插件只读 HTML；用户点保存时只写同名 `.annotations.json`；页面 HTML 永不写。

**结论**：SwiftUI 是原生视图，不能被这个 iframe 直接「运行 / 嵌入」。要么把设计意图写成 HTML，
要么把 SwiftUI 的**渲染结果**变成「图 + 可点热点」的 HTML。没有第三条「插件直接渲染 SwiftUI」的路
（除非另开原生格式，见 §3.5）。

### 3.2 五条路径对比

| 路径 | 做法 | 保真度 | 能标注 | 插件改动 | 代价 / 限制 | 建议 |
|---|---|---|---|---|---|---|
| **A. 截图 + AX 热点 HTML** | 运行 App → 截图 → AX 帧 → 生成 `data-vs-id` 热点覆盖在图上 | **真实像素** | 是（按 AX id） | **无** | 静态；坐标要标定；AX 覆盖不全时有些元素不可点 | **现在就用** |
| **B. HTML 设计稿代理** | 先写 `sketch/<screen>.html`，实现时把 `data-vs-id` 映射成 SwiftUI id | 布局 / 视觉是设计意图，不是实现 | 是 | 无 | 两套工件会漂移；需要 id 约定与对账 | 设计阶段用，和 A 并用 |
| **C. 原生快照格式（`ui-native/v1`）** | 插件新格式：图片 + AX 树 + 旁注，不再套 HTML | 真实像素 | 是（原生层级） | **要**（host 读面 + client 画布 + 上限 / digest） | 改契约、要提案；仍需静态图或流 | 长期，若 A 的 HTML 壳成为负担 |
| **D. 实时镜像** | 把模拟器画面流 / 点击注入进画布 | 实时 | 可以 | 大 | 安全、CSP、延迟、点击注入、跨进程；v1 不做 | **不推荐** |
| **E. Xcode Previews / Prefire / RenderPreview** | 渲染 `#Preview` 成图，agent 看；也可作为 A 的图源 | 预览级 | 图本身不能标注，需转 A | 无 / 小 | 不是完整 App；Prefire 要项目依赖；Xcode MCP 要 Xcode 开 | 给 agent「看」用，A 给用户「标」用 |

### 3.3 推荐：A 的完整回路（不改插件）

```
SwiftUI App
  │  xcodebuild build / simctl install / launch
  ▼
模拟器当前屏
  ├─ simctl io screenshot --type=jpeg        → 截图（PNG/JPEG）
  └─ XCUITest: 遍历 AX 元素                   → axmap.json
        （identifier / label / type / frame / hittable）
  ▼
生成脚本：<img src="data:image/jpeg;base64,…"> + 透明热点 <div data-vs-id="…">
  ▼
.vibe-studio/sketch/<screen>--ios.html
  ▼
右栏 UI/UX 画布（会话 cwd = iOS 仓）
  选中热点 → 写提示词 → 「发送给会话」
  ▼
agent 读标注 target → 在 SwiftUI 里找 .accessibilityIdentifier(target) → 改代码
  ▼
重建 → 重新生成快照（页面 digest 变化）→ 用户「检查更新 / 重新载入」
```

关键细节：

1. **id 三处同值**：设计稿 `data-vs-id` = SwiftUI `.accessibilityIdentifier(...)` = 快照热点
   `data-vs-id`。建议统一前缀（如 `vs-`）并强制 kebab-case（≤64 字符），这样 AX 树里能过滤出
   「本 App 可标注元素」，也避免和系统元素 id 混在一起。
2. **AX 树从哪来**：XCUITest 里遍历 `app.descendants(matching: .any)`，记录
   `identifier` / `label` / `elementType` / `frame` / `isHittable`，把 JSON 作为 `XCTAttachment`
   挂到测试结果，再用 `xcresulttool export attachments` 取出；或用 `print("AXMAP …")` 打到日志
   由脚本解析（更脆，v0 可接受）。**只导出有 identifier 的元素**；装饰性视图要么加
   `.accessibilityIdentifier`，要么用 `.accessibilityElement(children: .combine)` 归组。
3. **坐标**：按 XCUITest 的坐标系取 `XCUIElement.frame`（屏幕点；最终以标定为准）；
   `simctl` 截图像素尺寸 / 屏幕点宽 = scale。页面按「点」布局（例如 393 × 852），图片以点宽显示，
   热点直接用帧的 x/y/w/h。**先做一次标定**：用同一个测试拿 `app.frame` 与截图像素尺寸，确认是否
   需要减去状态栏 / 窗口原点的偏移；把比例与偏移固化进生成脚本。若不想标定，改用 XCUITest 的
   `app.screenshot()` 截 App 窗口，frame 与图同一坐标系（代价是没有状态栏 / 系统层）。
4. **页面结构**：`html/body` 无 margin；一个固定宽度（如 393px）的 `position:relative` 容器；
   容器里一张 `width:393px` 的 `<img>`，上面绝对定位透明热点。热点只写 `data-vs-id` /
   `data-vs-hint`（用 AX label），不写可见边框；画布自己的选中高亮会显示。`<title>` 写成
   `<Screen> · SwiftUI snapshot`，和设计稿区分。
5. **体积**：截图先压到 2x、JPEG 质量 70~80，再 base64；生成脚本（Node / Swift 均可）在写盘前检查
   HTML 字节数是否 ≤ 512 * 1024，超了就降分辨率 / 拆页 / 拆分状态，不要靠调大插件上限。
6. **状态与设备**：一屏一页；空态 / 错误态 / 亮暗色 / iPhone / iPad 各一页（如
   `<screen>--ios.html`、`<screen>--ios-dark.html`、`<screen>--ipad.html`）。v1 不做长截图拼接；
   滚动内容取「当前可见屏」，或分多屏拍。
7. **刷新与旁注**：重新生成页面会改 `baseHtmlDigest`，用户保存时会撞 `SKETCH_STALE`——所以
   agent 不要在用户正在标注时重生成；生成后告诉用户「检查更新 → 重新载入」。保持 id 稳定；
   整屏重拍不等于整页重写，但 id 变了就会悬空。
8. **提交策略**：设计稿 + 设计稿旁注一起入库；**生成的快照页与截图建议 gitignore**（可重建、含运行数据），
   它的旁注要么一起忽略，要么和页面一起提交——不要出现「旁注在、页面不在」。截图里不要出现 token /
   真实用户数据；用 demo / 空数据跑。

### 3.4 B：设计稿和快照怎么分工

- 设计阶段先在 `.vibe-studio/sketch/<screen>.html` 画真实 HTML（`project-ui` 的既有回路），
  用户标注「这里要什么」；这时还没有 SwiftUI，A 的截图不存在。
- 实现阶段把设计稿的 `data-vs-id` 逐个落到 `.accessibilityIdentifier`；再用 A 生成
  `<screen>--ios.html`，让用户在**真实实现**上标注差异。
- 两页的 id 空间相同，但**页面不同、旁注不同**：设计页旁注是「意图」，快照页旁注是「实现偏差」。
  不要让 agent 把设计稿直接当实现，也不要用快照页替代设计意图页。

### 3.5 C：如果以后要原生快照格式

A 的 HTML 壳有两个长期成本：512KB / 单文件限制，以及「元素树是热点 DOM 而不是原生 AX」。
如果实际用下来这两点成为瓶颈，再提案 `ui-native/v1`：

- 页面 = 一张图 + 一份 AX JSON + 页面描述（或仍用 `.annotations.json` 的 target = AX id）；
- host 新增只读清单 / 单页读面，client 画布渲染图 + 原生层级；旁注语义不变；
- 仍然只读、只写旁注（INV-5 不动）；要改 `sketches` 契约与实现，属**功能级**、不占新座位（D38 / D47），
  但仍需提案与用户选路。**现在不做**。

### 3.6 不推荐 D 的理由

实时镜像要把模拟器画面 / 点击注入进右栏 iframe，涉及：视频流 / WebSocket、CSP 放宽、点击坐标注入、
权限与崩溃隔离。收益是「实时」，但 UI/UX 画布的定位是「边聊边看设计 / 标注」，不是「远程控制模拟器」；
这与 `ui-html/v1` 的只读、无脚本、无外链纪律冲突，v1 明确不做。

## 4. 与插件纪律的关系（哪些要提案，哪些不要）

| 事项 | 现状 | 是否要提案 |
|---|---|---|
| iOS 仓的 `scripts/` / `AGENTS.md` / `.vibe-studio/sketch` | 项目自有文件 | 否 |
| 未纳管会话用 UI/UX 画布 | 画布只跟 cwd，已支持 | 否 |
| 快照页 HTML（截图 + 热点） | 符合 `ui-html/v1` | 否（生成脚本在 iOS 仓） |
| 手写 `vibe-studio.json` 以获得 `project-ui` 技能 | 不必要：v0.76.0 起直接纳管并选 `xcode-app` | 否 |
| `xcode-app` 模板（应用侧骨架 + 通用技能映射） | v0.76.0 已落地（[0084](changes/0084-xcode-app-template.md)） | 已批准 / 已实施 |
| `xcode-dev-loop` 技能（构建 / 测试 / 快照 / id 约定，内容资产） | v0.77.0 已落地（[0085](changes/0085-xcode-dev-loop-skills.md) / D74，R-87） | 已批准 / 已实施 |
| `ui-native/v1` 快照格式 | 当前没有 | **是**（另开提案） |
| 插件直接跑构建 / 提供构建按钮 | 与「不接管命令行专属能力」冲突 | **不做** |
| Xcode MCP 作为项目技能 / 文档 | 接法在 profile + 项目白名单，插件只展示 | 文档可补；代码不改 |

约束对照：不新增 client 半身（INV-2）、不引运行时依赖（INV-4）、画布仍只读 HTML / 只写旁注
（INV-5 / D46）、不占新座位（D38 / D47）、MCP 仍走 D39 的白名单口径。iOS 仓不放进本仓
（0083 §5）。

## 5. 建议路线

**Phase 0（本周就能做，零插件改动）**

1. 新建 / 整理 iOS 仓（独立 git），Xcode 26.5 建 App 工程，目标目录用 folder；
   提交 `.xcodeproj`、共享 scheme、`Package.resolved`、`.gitignore`。
2. 落 `scripts/build.sh` / `test.sh` / `lint.sh` / `run.sh` / `screenshot.sh`，先跑通 §2.4 的探测；
   把「哪一步需要授权」写进 `AGENTS.md`。
3. 开一条 cwd = iOS 仓的 DSH 会话；先确认右栏 UI/UX 画布能看到 `.vibe-studio/sketch`（哪怕只有设计稿）。
4. 设计阶段：用 `project-ui` 契约先写 2~3 页（工作台 / 项目 / 任务详情，配对页可后补），画布标注、发送、实现。
5. 实现阶段：加 `.accessibilityIdentifier`；写一个 UI 测试导出 `axmap.json`；写生成脚本产出
   `<screen>--ios.html`；截图 + 热点进画布，走通「选元素 → 标注 → 改 SwiftUI → 重建 → 重载」。
6. 用 iPhone / iPad 各一屏验证坐标、体积、旁注；把结论回写 `AGENTS.md`。

**Phase 1（部分已落地）**

- v0.76.0 已落地 `xcode-app` 模板（[提案 0084](changes/0084-xcode-app-template.md)）：`AGENTS.md` / `README.md` /
  `.gitignore`；v0.77.0 补 `docs/` 三件骨架。**不生成 Xcode 工程本身**，也不预置 `.vibe-studio/`；通用 `project-*` +
  `hci-design` 技能按模板发放。
- v0.77.0（[提案 0085](changes/0085-xcode-dev-loop-skills.md) / D74）补 `docs/` 骨架与 `xcode-dev-loop`（构建 / 测试 /
  模拟器 / 截图 / AX 快照），`plan` / `ship` / `docs` 也挂到 `xcode-app`；项目内脚本骨架仍建议按项目需要自建。
- 注意 roadmap §4 的「不做通用脚手架平台」：Xcode App 已作为**第三个已登记模板**加入（R-86），仍不是任意语言生成器。

**Phase 2（可选）**

- 若快照页的 512KB / HTML 壳确实碍事，提案 `ui-native/v1`；否则不折腾。
- 若 Xcode MCP 的工具表稳定且能覆盖构建 / 测试 / 预览，补一份「接入 Xcode MCP」文档（profile 配置 +
  项目白名单），仍然不把 MCP 当唯一路径。

## 6. 待验证清单

- [ ] `workspace-write` 下：`xcodebuild` 写仓内 DerivedData 是否全绿；SPM 缓存指到仓内是否够。
- [ ] `simctl boot/install/launch/screenshot` 在 `workspace-write` 下是否被拦（CoreSimulator 服务写盘）。
- [ ] Xcode MCP 在 Xcode 26.5 打开工程时的 `tools/list` 实际工具名（`RunSomeTests` / `RenderPreview` 之外还有哪些）。
- [ ] XCUITest 的 `XCUIElement.frame` 与 `simctl` 截图的坐标 / 偏移，在 iPhone / iPad / 亮暗色下是否一致。
- [ ] SwiftUI 的 accessibility 分组（`children: .combine` / 容器）对可标注元素覆盖的影响。
- [ ] 2x JPEG 后的页面体积是否稳定在 512KB 内；哪些屏幕需要拆页。
- [ ] Prefire 在本项目的渲染耗时、与 `#Preview` 的兼容性（若采用）。
- [ ] 真机签名 / 本地网络权限 / ATS 在 iOS 17+ 上的实际表现（0083 的网关联调时再验）。

## 7. 参考

**Apple**

- [Giving external agents access to Xcode](https://developer.apple.com/documentation/xcode/giving-external-agents-access-to-xcode)（`xcrun mcpbridge`、Intelligence 设置、需打开工程）
- [Xcode 26.3 Release Notes](https://developer.apple.com/documentation/xcode-release-notes/xcode-26_3-release-notes)（agentic coding / MCP）
- [Xcode 26.5 Release Notes](https://developer.apple.com/documentation/xcode-release-notes/xcode-26_5-release-notes)（`RunSomeTests` MCP 修复）
- [Updating your Xcode project configuration file format](https://developer.apple.com/documentation/xcode/updating-your-xcode-project-configuration-file-format)（Xcode 27.2+ 的 `.xcproj` JSON）
- [Managing files and folders in your Xcode project](https://developer.apple.com/documentation/xcode/managing-files-and-folders-in-your-xcode-project)（folder / Convert to Folder）
- [ImageRenderer](https://developer.apple.com/documentation/swiftui/imagerenderer)（渲染 SwiftUI 为图；注意不覆盖 Core Animation 合成的视图）
- [Accessibility Inspector](https://developer.apple.com/documentation/accessibility/accessibility-inspector)（人工检查；无 CLI，agent 用 XCUITest 代替）

**工具**

- [Prefire](https://github.com/BarredEwe/Prefire) 与 [AI 指南](https://github.com/BarredEwe/Prefire/blob/main/Documentation/AI.md)（`prefire render` / `prefire mcp`，无需 Xcode 常开）
- [MobileBuildMCP](https://github.com/getsentry/MobileBuildMCP)（原 XcodeBuildMCP；CLI + MCP，build/test/run/simulator）
- [swift-snapshot-testing](https://github.com/pointfreeco/swift-snapshot-testing)（图片 / 视图快照；可配 `ImageRenderer` 或 `UIHostingController`）
- [AccessibilitySnapshot](https://github.com/cashapp/AccessibilitySnapshot)（可选的 AX 层级快照 / 回归）

**本仓**

- [sketches.md](sketches.md)（`ui-html/v1`、旁注、画布）
- [0083 局域网只读远程网关 + 原生 iOS 工作台](changes/0083-remote-mobile-gateway.md)（iOS 独立仓、R-25）
- [decisions.md](decisions.md) D39 / D46 / D47（MCP 白名单 / HTML 真源 / 右栏座位）
- [mainline.md](mainline.md)（INV-2 / INV-4 / INV-5 / INV-9）
- [roadmap.md](roadmap.md) §4（非目标）

## 8. 需要你拍板

- [ ] 确认范围：本文默认「0083 的 iOS 独立仓」；如果你指的是另一个 Xcode 工程，我再按同样的回路改文档。
- [ ] Phase 0 是否按 A + 脚本先跑一轮（推荐）；设计稿用 B 同步起。
- [x] iOS 仓怎么拿 `project-ui` 技能：v0.76.0 起用 `xcode-app` 模板纳管（provider 直发），不写副本、不手写 manifest。
- [x] `xcode-dev-loop` 技能已按 0085 / B2 落地（v0.77.0），不再另立路径 C。
- [ ] MCP 先不接 / 接 Xcode MCP / 接 Prefire / 接 MobileBuildMCP（可以后置，脚本先跑）。
