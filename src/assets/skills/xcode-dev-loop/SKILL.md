---
name: xcode-dev-loop
version: 1.0.0
description: 在 Xcode / SwiftUI 工程里跑开发循环：发现 scheme 与模拟器，构建、测试、读 xcresult 摘要、启动模拟器截图，并把运行界面做成可标注的 AX 热点页；失败时停在失败处报告，不猜参数。
whenToUse: 会话在一个 Xcode 工程里，需要编译 / 跑测试 / 启动模拟器 / 截图 / 生成 SwiftUI 界面快照，或构建失败需要定位时。纯文档 / 纯设计讨论不需要。
---

# Xcode 开发循环

> 只给**步骤与判断点**；scheme、模拟器、bundle id、签名与命令封装以项目 `AGENTS.md` 和脚本为准。
> 完整命令见 `references/commands.md`，快照格式见 `references/snapshot.md`。

## 0. 一句话

**先发现、再构建；先读退出码与结果包，再决定要不要看日志。** 不猜参数，不把 `DerivedData`
写到仓外，不拿用户 Apple ID 做签名。

## 1. 先读约定，再发现工程

1. 读 `AGENTS.md` 的「工作流约定」：源码目录、scheme、destination、bundle id、验证命令；
   有 `scripts/build.sh` / `test.sh` 就先跑脚本，不绕过。
2. `git status --short`：不覆盖用户未提交的改动；确认 `.build/` 等产物目录不会入库。
3. 用命令发现事实，不猜：

```bash
xcodebuild -version
xcodebuild -list -json
xcodebuild -showdestinations -scheme <Scheme> -json
xcrun simctl list devices available
```

- 从 `-list` 取 project / workspace、target 与 scheme；有多个 scheme 就让用户选，不默认第一个。
- 从 `-showdestinations` 取模拟器；优先 `platform=iOS Simulator,id=<UDID>`，名字会随 runtime 变。
- 没有共享 scheme、destination 为空、工程打不开：停在发现阶段，把命令与原始错误报告给用户。

## 2. 构建

```bash
mkdir -p .build
xcodebuild -project <App.xcodeproj> -scheme <Scheme> -configuration Debug \
  -destination 'platform=iOS Simulator,id=<UDID>' -derivedDataPath .build/DerivedData \
  -resultBundlePath .build/Build.xcresult build > .build/build.log 2>&1; echo "exit=$?"
```

- 产物关进仓内，避免写 `~/Library/Developer/Xcode/DerivedData`；`-resultBundlePath` 先删再建。
- 先看退出码；失败再 `grep -nE 'error:|warning:' .build/build.log | head -80`，不要灌整份日志。
- 成功后记下 `.app` 路径（通常在 `.build/DerivedData/Build/Products/Debug-iphonesimulator/`）。

## 3. 测试

```bash
rm -rf .build/Test.xcresult
xcodebuild -project <App.xcodeproj> -scheme <Scheme> \
  -destination 'platform=iOS Simulator,id=<UDID>' -derivedDataPath .build/DerivedData \
  -resultBundlePath .build/Test.xcresult test > .build/test.log 2>&1; echo "exit=$?"
xcrun xcresulttool get test-results summary --path .build/Test.xcresult --compact
```

- 以退出码 + 结果包摘要为主结论；失败测试按 target / case 列出来，不靠日志猜。
- 只跑相关用例用 `-only-testing:<Target>/<Case>`；不要为了快跳过整个测试 target。
- 签名 / 真机 / 权限失败：报告缺什么，让用户在 Xcode 或显式命令里补，不自动跑
  `-allowProvisioningUpdates`。

## 4. 模拟器与截图

```bash
xcrun simctl bootstatus <UDID> -b
xcrun simctl install <UDID> <path/to/App.app>
xcrun simctl launch <UDID> <bundleId>
xcrun simctl io <UDID> screenshot .build/shot.png --type=png
```

- 截图后用 `read_image` 看结果；崩溃 / 黑屏先 `simctl launch --console` 或限时 `log stream` 取原因。
- 原始截图只作素材；要进 UI/UX 画布时按 `references/snapshot.md` 生成 `data:` 内嵌页。
- 不提交 `.build/`、`DerivedData/`、`xcuserdata/` 与原始截图目录。
## 5. SwiftUI 界面快照（按需）
1. 在 UI test target 里遍历 `app.descendants(matching: .any)`，导出
   `identifier` / `label` / `elementType` / `frame` / `isHittable` 为 JSON。
2. 用截图作 `data:` 背景，按 AX frame 生成透明热点；热点 `data-vs-id` 必须等于
   SwiftUI 的 `.accessibilityIdentifier`，也等于设计页的 `data-vs-id`。
3. 页面遵守 `ui-html/v1`：内联 CSS、不写 `<script>`、图片只用 `data:`、单文件 ≤ 512 KB；
   格式契约以 `project-ui` 的 `references/format.md` 为准。
4. AX 拿不到 id / frame 时，先补 `.accessibilityIdentifier`，不要用坐标硬编码掩盖。
## 6. 失败处理（按顺序停）
| 现象 | 先做什么 | 不要做 |
|---|---|---|
| 找不到 scheme / destination | 重跑 `-list` / `-showdestinations`，让用户选 | 猜一个名字继续 |
| 构建 / 测试失败 | 读退出码、`error:` 行与结果包摘要 | 跳过失败 target、贴整份日志 |
| 模拟器起不来 | `simctl list` / `bootstatus`，让用户开 Simulator | 自动删设备 / 重置 runtime |
| 签名 / 权限失败 | 报告缺的证书 / 团队 / 权限 | 索要 Apple ID、自动登录 |
| 宏 / `#Preview` 报 `sandbox_apply` | 加 `OTHER_SWIFT_FLAGS='$(inherited) -disable-sandbox'` 重试；详见 references | 删宏掩盖、反复全量重试 |

| 截图 / AX 不可用 | 报告缺的 target / 权限，退回静态设计稿 | 伪造 id / 坐标 |
## 7. 格式化、收尾与出口
- `xcrun swift-format lint --recursive <源码目录> <测试目录>`；修复用 `format --in-place`。
- 工程文件优先用 Xcode 的 synchronized folder 加文件；必须改 `project.pbxproj` 时一次只改一件事。
- 出口：构建或测试有明确退出码与结果包；截图 / 快照落在项目约定目录；失败已停在失败处并给出
  用户可执行的下一步。不要把「命令跑过」当成「验证通过」。
## 8. 相关
- 页面格式与标注：`project-ui` · 设计判断：`hci-design`
- 计划 / 收尾 / 文档：`vibe-studio-plan` · `vibe-studio-ship` · `vibe-studio-docs`
