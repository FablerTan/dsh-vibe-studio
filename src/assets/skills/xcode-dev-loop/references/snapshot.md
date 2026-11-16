# SwiftUI 界面快照：AX 帧 → 可标注 HTML

> 目标：把**运行中的 App** 变成 UI/UX 画布能读的 `ui-html/v1` 页面——截图作背景，
> 每个可标注元素盖一个透明热点；热点 id 与 SwiftUI 的 `.accessibilityIdentifier` 同值。
> 这是静态快照，不是实时镜像。

## 1. 产物与落点

| 文件 | 内容 | 谁写 |
|---|---|---|
| `.vibe-studio/sketch/shots/<screen>.png` | 原始截图（素材，可删） | 命令 / 脚本 |
| `.vibe-studio/sketch/<screen>.html` | 单文件页面：`data:` 背景 + 热点 | agent / 脚本 |
| `.vibe-studio/sketch/<screen>.annotations.json` | 用户旁注 | 只由画布写 |
| `.build/ax/<screen>.json` | XCUITest 导出的 AX 帧（中间产物） | UI 测试 |

- 页面真源是 HTML；`shots/` 与 `.build/` 不入库（见 `.gitignore`）。
- 页面内不引用外部图片；截图必须转成 `data:image/png;base64,...`。

## 2. AX 导出（XCUITest）

在 UI test target 里加一个只读遍历，导出 JSON：

```swift
let app = XCUIApplication()
app.launch()
let all = app.descendants(matching: .any).allElementsBoundByIndex
let items = all.compactMap { el -> [String: Any]? in
    let id = el.identifier
    guard !id.isEmpty else { return nil }
    let f = el.frame
    return [
        "id": id,
        "label": el.label,
        "type": String(describing: el.elementType),
        "x": f.origin.x, "y": f.origin.y,
        "w": f.size.width, "h": f.size.height,
        "hittable": el.isHittable
    ]
}
let data = try JSONSerialization.data(withJSONObject: items, options: [.prettyPrinted])
try data.write(to: URL(fileURLWithPath: "<绝对路径>/.build/ax/home.json"))
```

- 只导出**有 `accessibilityIdentifier`** 的元素：没有 id 的元素无法与代码 / 设计页对齐。
- 坐标是**屏幕点（pt）**，原点左上；截图是**像素（px）**。生成 HTML 时统一用截图显示尺寸
  作为坐标系，按 `截图宽 / 屏幕宽` 缩放，不要混用。
- 安全区 / 状态栏 / 键盘会改变 frame；以截图当时的 frame 为准，不跨截图复用。
- 元素重叠时保留 DOM 顺序（后写的在上），但不要给同一 id 写两个热点。

## 3. 生成 HTML

最小结构：

```html
<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>首页 · 运行快照</title>
<style>
  .screen { position: relative; width: 390px; margin: 0 auto; }
  .screen img { display: block; width: 100%; height: auto; }
  .hotspot { position: absolute; border: 1px solid transparent; background: transparent; }
  .hotspot:hover { border-color: #0a84ff; background: rgba(10,132,255,.12); }
</style>
</head>
<body>
<main class="screen" style="aspect-ratio: 390 / 844;">
  <img src="data:image/png;base64,..." alt="首页运行截图">
  <div class="hotspot" data-vs-id="home-primary-button"
       style="left:6.2%;top:78.4%;width:87.6%;height:5.9%;"
       aria-label="主按钮"></div>
</main>
</body>
</html>
```

- 热点用**百分比**定位（相对 `.screen`），不要写死 px；这样画布缩放后仍对齐。
- `data-vs-id`：kebab-case、唯一、非空；与 `.accessibilityIdentifier` **完全一致**（大小写敏感）。
- 不要给纯装饰元素造 id；只给用户能指出 / 能改的元素造热点。
- 页面不写 `<script>`、不引外部 CSS / 字体 / 图片；单文件 ≤ 512 KB。
- 背景图用 `data:`，不要写 `file://` 或相对路径（画布 iframe 读不到）。

## 4. `data-vs-id` 三处对齐

| 位置 | 值 |
|---|---|
| SwiftUI 代码 | `.accessibilityIdentifier("home-primary-button")` |
| XCUITest 导出 | `"id": "home-primary-button"` |
| HTML 热点 | `data-vs-id="home-primary-button"` |

- 改 id 要三处同改；只改一处 = 画布标注发回会话后找不到控件。
- 不要用中文、空格、`#`、`/`；不要用会变化的运行时值（如数组下标、时间戳）。
- 列表项用稳定业务 id：`order-row-<orderId>`，不要 `row-0`。

## 5. 失败与退化

| 情况 | 处理 |
|---|---|
| AX 拿不到 id | 先在 SwiftUI 补 `.accessibilityIdentifier`，重跑测试；不要用坐标硬编码代替 |
| 截图与 frame 尺寸不一致 | 以截图实际像素为准，按比例缩放 frame；记录缩放比 |
| 元素被系统弹窗 / 键盘遮挡 | 重新截图；弹窗关闭后再导出，不要合成多张 |
| 单文件超过 512 KB | 降截图分辨率 / 转 JPEG（仍用 `data:`），或按屏拆页 |
| 画布打不开 / 热点错位 | 先查 HTML 是否含 `<script>`、外部资源、重复 id；再查百分比定位的包含块 |
| UI 测试 target 不存在 | 建一个最小 UI test target，或退回静态设计稿并说明快照不可用 |

## 6. 验收

1. 页面能在右栏 UI/UX 画布打开，无脚本错误 / 外部资源请求。
2. 点热点能选中，旁注能保存到同名 `.annotations.json`。
3. 热点 `data-vs-id` 与 XCUITest JSON、SwiftUI 的 `.accessibilityIdentifier` 抽查一致。
4. 页面 ≤ 512 KB，截图已内嵌，`.build/` 与 `shots/` 未入库。
