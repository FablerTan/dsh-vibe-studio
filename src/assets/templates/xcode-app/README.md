# <displayName>

Xcode App（iOS / iPadOS），由 dsh-vibe-studio 于 <createdAt> 初始化（模板 `xcode-app`，项目 id `<id>`）。

## 打开

```bash
open *.xcodeproj
```

在 Xcode 里选好 scheme 与模拟器后直接 Run。工程根就是本目录；`.xcodeproj` 与 Swift 源码都保持 Xcode 原生布局。

## 构建与测试

```bash
xcodebuild -list
xcodebuild -project App.xcodeproj -scheme App \
  -destination 'platform=iOS Simulator,name=iPhone 15 Pro' build
xcodebuild -project App.xcodeproj -scheme App \
  -destination 'platform=iOS Simulator,name=iPhone 15 Pro' \
  -resultBundlePath .build/Test.xcresult test
xcrun xcresulttool get test-results summary --path .build/Test.xcresult
```

把 `App.xcodeproj` / `App` / 模拟器名换成项目实际值。没有 `package.json` 是正常的：这是 Xcode 工程，不是 JS 插件。

## 插件工作流

- `vibe-studio.json`：dsh-vibe-studio 的项目锚点（不要删）。
- `.vibe-studio/status.json`：项目状态，由技能 `project-status` 维护。
- `.vibe-studio/modules.json`：功能台账，由技能 `project-modules` 维护。
- `.vibe-studio/sketch/*.html`：UI/UX 页面真源，由技能 `project-ui` 维护；画布读这个目录。
- `.vibe-studio/sketch/*.annotations.json`：画布旁注，只由插件写。
- `.vibe-studio/mcp.json`：按项目分配的 MCP 白名单（没有就是不限）。
- `docs/`：项目文档账本（索引 / 需求活账本 + 存档 / 提案）；计划与提案写这里，技能 `vibe-studio-plan` / `proposal` / `ship` / `docs` 按它工作。
- `AGENTS.md`：接手顺序、工作流约定、Xcode 命令与提交边界；构建 / 测试 / 截图细节用 `xcode-dev-loop`。

纳管时不会预置空的 `.vibe-studio/`；上表文件由技能 / 画布首次写入时创建。
纳管后先在 DSH 会话里跑一遍 `project-status` / `project-modules` / `project-ui`，把状态、功能图和第一张页面建立起来。
工作台会读 manifest 显示项目卡；右栏 UI/UX 画布跟随当前会话的工作目录。

## 结构

```text
.
├── App.xcodeproj/              # Xcode 工程
├── App/                        # Swift / SwiftUI 源码（按项目实际）
├── AppTests/                   # 测试（按项目实际）
├── docs/                       # 文档账本：索引 / 路线图活账本 + 存档 / 提案
├── .vibe-studio/               # 插件数据：状态 / 台账 / 页面 / 旁注 / MCP
├── vibe-studio.json            # 项目锚点（不要删）
├── AGENTS.md                   # 给 agent 的项目指令
└── README.md
```

## 约定

- 不往根目录加 DSH 插件骨架（`package.json` / `src/index.js` / `cordis.patch.yml`）。
- 优先用 Xcode 的 synchronized folder 管理文件，少手改 `project.pbxproj`。
- 提交前跑 build 与相关测试；不提交 `DerivedData/`、`.build/`、`xcuserdata/`。
- 画布页面与 SwiftUI 的对应关系用 `data-vs-id` = `.accessibilityIdentifier` 维持；细节见 `AGENTS.md`。
