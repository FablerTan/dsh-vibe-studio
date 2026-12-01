/**
 * dsh-vibe-studio — client View：sketches 能力样式块（R-59 / 提案 0055；R-60 / 提案 0056 起右栏 tab）
 *
 * 只放「画布壳 / 页面清单 / 元素树 / iframe 预览 / 检查器 / 组件库 / 差异」这些分节，经
 * `registerStyleBlock('sketches', …)` 追加进 kernel 那个唯一的样式标签。
 * 宽度自适应（<560px 单列 / >=560px 上预览 + 下两列）用**容器查询**做在 `.vibe-ui-canvas` 上：
 * 判据是画布自己的宽度，不是窗口宽度、也不是 `tabInfo.sidebar.fullscreen`（宿主那个标志只看视口 <768）。
 *
 * 纪律（INV-4 / D22 / D27）：类名统一 `vibe-ui-*`；颜色 / 圆角 / 字体消费宿主令牌并带 fallback；
 * 不写无 fallback 的写死颜色，不引第三方 CSS / 图标包。iframe 内部是被预览页面自己的 CSS 世界，
 * 本样式块不穿透（高亮 / 占位样式由 View 注入到 iframe 文档里）。
 *
 * v0.106.0 起按分节拆成 6 份（本文件只做汇总与注册）：单文件 2062 行时改一处样式要滚过整份画布，
 * 切分后「壳 / 沉浸 / 尺寸 / 主页 / 元素页 / 提示」各一份，拼接顺序 = 下面的数组顺序。
 */
const SKETCHES_STYLES = [
  SKETCHES_CANVAS_STYLES,
  SKETCHES_IMMERSIVE_STYLES,
  SKETCHES_SIZE_STYLES,
  SKETCHES_HOME_STYLES,
  SKETCHES_PAGES_STYLES,
  SKETCHES_NOTICES_STYLES,
].join('\n')

registerStyleBlock('sketches', SKETCHES_STYLES)
