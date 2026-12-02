/**
 * dsh-vibe-studio — client View：projects 能力专属样式块
 *
 * v0.16.0（R-22 / 路径 A1）把「样式注入器 + 基础样式块」上移到 kernel/theme.js；
 * 本文件只保留项目能力专属分节（项目卡 / 步骤指示 / 创建·纳管模式切换 / 设置卡 /
 * 计划摘要 / 候选目录 / 文件树与日志），经 registerStyleBlock('projects', CSS) 追加进同一个样式标签。
 *
 * 类名统一 `vibe-` 前缀；颜色 / 圆角 / 字体只消费 --vibe-* 主题令牌，不写 fallback（R-116），
 * 不写死颜色值、不引第三方 CSS / 图标包（INV-4 / D22）。
 *
 * v0.106.0 起按分节拆成 4 份（本文件只做汇总与注册）：卡片与表单件 / 工作台详情 / 主页与拖动态 /
 * 会话视图「项目」（R-117），拼接顺序 = 下面的数组顺序（同 id 追加，不覆盖别的能力）。
 */

const PROJECTS_STYLES = [
  PROJECTS_CARDS_STYLES,
  PROJECTS_WORKBENCH_STYLES,
  PROJECTS_HOME_STYLES,
  PROJECTS_SESSION_STYLES,
].join('\n')

registerStyleBlock('projects', PROJECTS_STYLES)
