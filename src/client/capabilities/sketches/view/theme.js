/**
 * dsh-vibe-studio — client View：sketches 能力专属样式块
 *
 * 只放「示意图」能力自己的分节（清单 / 编辑器三栏 / 投影画布 / 六型画面外壳 / role 视觉 /
 * 拖拽指示线 / 预览弹层 / 检查器表单 / 问题面板 / 导入对话框 / 帮助弹窗），经
 * `registerStyleBlock('sketches', …)` 追加进 kernel 那个唯一的样式标签。
 *
 * 纪律（INV-4 / D22 / D27）：
 * - 类名统一 `vibe-sk-*`；颜色 / 圆角 / 字体全部消费宿主 `--dsw-*` / `--dsh-*` 令牌并带 fallback，
 *   不写无 fallback 的写死颜色，不引第三方 CSS / 图标包；
 * - 这是深色宿主里的「画布」：用 layer-1/2/3 + border + label 令牌，不整片白底；
 * - 画布元素的视觉只用 0.5~1px 描边 + 令牌色，保持「示意图」的克制感，字号略小于面板正文；
 * - 拖动期间屏蔽文字选中：`data-sketch-drag="1"` 挂在画布根上，整棵子树 user-select:none !important
 *   （含 -webkit- 前缀），松手 / 卸载 / 切预览时由 View 清掉属性。
 */

/**
 * 样式串由 5 段拼接（shell / editor / canvas / slots / controls，按视觉区域拆文件便于维护）。
 * **拼接结果必须逐字节等于拆分前的单串**——探针里有样式断言，多一个换行都会被看出来。
 */
const SKETCHES_STYLES = [
  SKETCHES_STYLE_SHELL,
  SKETCHES_STYLE_EDITOR,
  SKETCHES_STYLE_CANVAS,
  SKETCHES_STYLE_SLOTS,
  SKETCHES_STYLE_CONTROLS,
].join('')

registerStyleBlock('sketches', SKETCHES_STYLES)
