# Xcode 命令参考（按需加载）

> 目标是**可复现**：每条命令都带明确输入、产物与失败判据。项目若已有 `scripts/*.sh`，
> 以脚本为唯一命令口径；本文件只解释参数与排错。

## 0. 环境确认

```bash
xcodebuild -version
xcode-select -p
xcrun simctl list runtimes
xcrun simctl list devices available
```

- 首次使用先确认 license 已接受、模拟器 runtime 已下载；这两步由用户在 Xcode / 系统里完成。
- 沙箱会话只应写工作区：所有构建产物显式指到仓内 `.build/`。

## 0.5 DSH 沙箱下的宏插件（Xcode 26.5 实测）

DSH 会话在 `workspace-write` 下跑 `xcodebuild` 时，可能遇到：

```text
error: external macro implementation type 'PreviewsMacros.SwiftUIView' could not be found
for macro 'Preview(_:body:)'; .../swift-plugin-server produced malformed response
sandbox-exec: sandbox_apply: Operation not permitted
```

- 原因：Xcode 的 `swift-plugin-server` 会在自己的子进程沙箱里再套一层 `sandbox-exec`；
  DSH 的文件沙箱已经在外层限制，嵌套申请被拒。`#Preview`、Observation / SwiftData 等宏都可能触发。
- 已验证的重试：给 Swift 编译加 `-disable-sandbox`（只关 Swift 子进程沙箱，不关 DSH 文件权限）：

```bash
xcodebuild -project <App.xcodeproj> -scheme <Scheme> \
  -destination 'platform=iOS Simulator,id=<UDID>' \
  -derivedDataPath .build/DerivedData \
  -resultBundlePath .build/Build.xcresult \
  OTHER_SWIFT_FLAGS='$(inherited) -disable-sandbox' build
```

- 这是**沙箱内构建**的兼容开关，不是项目配置；不要把它写进 `.xcconfig` 提交。
- 若报错不是 `sandbox_apply`，不要用这个开关掩盖；先按 §7 的普通构建失败处理。
- 更稳的路径：让用户在 Xcode GUI 构建，或给该会话更宽的文件权限；agent 不自行改会话权限。

## 1. 发现 project / workspace / scheme


```bash
xcodebuild -list -json
xcodebuild -list -project App.xcodeproj -json
xcodebuild -list -workspace App.xcworkspace -json
xcodebuild -showdestinations -scheme App -json
```

- `-list` 的 `project` 含 `targets` / `schemes` / `configurations`；`workspace` 含 `schemes`。
- 有 `.xcworkspace`（CocoaPods / SPM 多工程）时优先用 `-workspace`，不要再指向单个 `.xcodeproj`。
- `-showdestinations` 里选 `platform:iOS Simulator, id:<UDID>, name:<Name>` 这一行；
  只用 name 时 runtime 升级后可能失效。

## 2. 构建

```bash
rm -rf .build/Build.xcresult
mkdir -p .build
xcodebuild \
  -project App.xcodeproj \
  -scheme App \
  -configuration Debug \
  -destination 'platform=iOS Simulator,id=<UDID>' \
  -derivedDataPath .build/DerivedData \
  -resultBundlePath .build/Build.xcresult \
  build > .build/build.log 2>&1
echo "exit=$?"
```

- `-derivedDataPath`：把中间产物与 `.app` 关进仓内；不加时默认写
  `~/Library/Developer/Xcode/DerivedData`，在 `workspace-write` 沙箱里可能被拒。
- `-resultBundlePath`：目录必须不存在；先 `rm -rf`。构建成功后可用
  `xcrun xcresulttool get build-results --path .build/Build.xcresult --compact` 取结构化结果。
- `-configuration`：Debug / Release；日常验证用 Debug，性能 / 归档另说。
- `-quiet` 会压掉大部分输出，排错时不要加；需要摘要时读 result bundle。

### 依赖解析

```bash
xcodebuild ... -clonedSourcePackagesDirPath .build/SourcePackages \
  -packageCachePath .build/PackageCache build
```

- 离线或不想自动更新依赖：加 `-disableAutomaticPackageResolution`，前提是 `Package.resolved`
  已解析且缓存可用。
- 不要把 `SourcePackages/` / `PackageCache/` 提交入库。

## 3. 测试

```bash
rm -rf .build/Test.xcresult
xcodebuild \
  -project App.xcodeproj \
  -scheme App \
  -destination 'platform=iOS Simulator,id=<UDID>' \
  -derivedDataPath .build/DerivedData \
  -resultBundlePath .build/Test.xcresult \
  test > .build/test.log 2>&1
echo "exit=$?"
xcrun xcresulttool get test-results summary --path .build/Test.xcresult --compact
```

- 只跑部分用例：
  `-only-testing:AppTests/LoginTests/testSuccess`
  `-only-testing:AppUITests`
- 跳过某个用例：`-skip-testing:AppTests/SlowTests`。
- 测试计划：`-testPlan <Name>`；有多个 plan 时先 `xcodebuild -list` 看名称。
- 失败重跑：`-test-iterations 3 -retry-tests-on-failure` 只用于排查 flaky，不代替修因。
- 结果包摘要命令在 Xcode 16+ 可用；旧版本用 `xcrun xcresulttool get --format json --path ...`
  （结构随版本变，先 `xcrun xcresulttool --help` 确认）。

### 测试附件

```bash
xcrun xcresulttool export attachments \
  --path .build/Test.xcresult \
  --output-path .build/attachments
```

- UI 测试截图、JSON、日志都在这里；附件可能很大，只取需要的文件。
- 测试里用 `XCTAttachment` 附上截图 / JSON 时，设置 `lifetime = .keepAlways`，否则成功后可能被丢弃。

## 4. 模拟器

```bash
xcrun simctl list devices available
xcrun simctl bootstatus <UDID> -b          # 已 boot 会直接返回
xcrun simctl install <UDID> <path/to/App.app>
xcrun simctl launch <UDID> <bundleId>
xcrun simctl launch --console <UDID> <bundleId>   # 前台阻塞，适合短跑
xcrun simctl terminate <UDID> <bundleId>
xcrun simctl io <UDID> screenshot .build/shot.png --type=png
```

- 截图类型：`png` / `jpeg` / `tiff` / `bmp` / `gif`；默认 png。
- `bootstatus -b` 会等到 boot 完成；比 `boot` 后立刻 `install` 稳。
- 需要看崩溃：`xcrun simctl spawn <UDID> log stream --predicate 'process == "App"'`，
  加 `timeout 20` 限时，别让日志流挂住整轮。
- 找不到已安装 App：从 `.build/DerivedData/Build/Products/Debug-iphonesimulator/` 找 `.app`；
  bundle id 用 `defaults read <App.app>/Info CFBundleIdentifier` 或工程设置确认。

## 5. 截图与 AX 快照

```bash
xcrun simctl io <UDID> screenshot .build/shot.png --type=png
```

- 生成热点页的完整步骤见 `snapshot.md`；不要在 shell 里手拼几百个绝对坐标。
- 需要整页 / 长屏时，模拟器截图只给当前视口；滚动后的页面分多张，或让 UI 测试分段截图。

## 6. 格式化 / 静态检查

```bash
xcrun swift-format lint --recursive App AppTests
xcrun swift-format format --in-place --recursive App AppTests
```

- 目录按项目实际源码 / 测试目录替换；先 lint 再 format，避免把 lint 失败当成格式问题。
- 不自动改用户未提交的文件；格式化产生的 diff 要单独提交或明确说明。

## 7. 常见失败

| 错误 / 现象 | 常见原因 | 处理 |
|---|---|---|
| `xcodebuild: error: The project ... does not contain a scheme named` | scheme 未共享 / 名字错 | `-list` 确认；在 Xcode 里勾选 Shared |
| `No signing certificate` / `requires a development team` | 真机 / 归档需要签名 | 模拟器构建；或让用户在 Xcode 配团队，不自动登录 |
| `The destination ... is not available` | runtime 未装 / UDID 过期 | `simctl list` 重取；让用户装 runtime |
| `Unable to boot device in current state: Booted` | 已启动 | 直接 `bootstatus` / `install` |
| `resultBundlePath` 已存在 | 复用了旧目录 | 先 `rm -rf` |
| 构建成功但 App 起不来 | `.app` 路径 / bundle id 错 | 查 Products 目录与 `Info.plist` |
| 日志几万行 | 没重定向 / 没过滤 | 写 `.build/*.log`，只 grep `error:` / `warning:` |
| 测试卡住 | 模拟器 / 权限弹窗 / 网络 | 限时；看 `test.log` 尾部；让用户处理系统弹窗 |

## 8. 版本差异提示

- Xcode 26.x 的 `xcresulttool` 子命令与旧版不同；脚本里不要硬编码旧 JSON 路径，
  先跑 `xcrun xcresulttool --help` / 子命令 `--help`。
- Xcode 27+ 才有的 `.xcproj` JSON 工程格式不要提前用；本机版本以 `xcodebuild -version` 为准。
- `mcpbridge` 需要 Xcode 正在运行且打开工程，不是 headless；不要把它设成唯一构建路径。
