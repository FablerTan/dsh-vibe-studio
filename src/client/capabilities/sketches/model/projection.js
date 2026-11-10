/**
 * dsh-vibe-studio — sketches 能力 Model：布局投影（唯一实现源）
 *
 * 把文档里的「意图字段」翻译成只读渲染用的样式对象 / 数据占位行：
 *   layout.flow  → flex-direction（row | column）
 *   layout.align → justify-content（**主轴**对齐，不是 CSS align-items）
 *   layout.size  → 尺寸档位像素（SIZE_TIERS 只在这里出现；文档里永远没有像素）
 *   screen.size / type → 画布档位宽度
 *
 * 编辑器画布与只读预览共用这一份（提案 0037 §11 风险：两套投影漂移即缺陷）。
 * 纯函数：不碰 React / DOM / 网络。
 */

/** 元素档位 / 画布档位 → 像素（唯一允许出现像素的地方）。 */
const SKETCH_SIZE_TIERS = {
  xs: { el: 96, screen: 360 },
  sm: { el: 160, screen: 480 },
  md: { el: 240, screen: 640 },
  lg: { el: 360, screen: 900 },
  xl: { el: null, screen: 1100 },
}

/** 元素自身在父容器里的尺寸档位 → 内联样式（不含像素坐标）。 */
function sketchSelfSizeStyle(layout) {
  const size = (layout && layout.size) || 'fit'
  const tier = SKETCH_SIZE_TIERS[size]
  if (tier && tier.el) return { width: tier.el + 'px' }
  if (size === 'xl') return { width: '100%' }
  if (size === 'grow') return { flex: '1 1 auto' }
  return { flex: '0 0 auto' }
}

/** 容器的排布意图 → flex 样式。align = 主轴对齐（等价 justify-content）。 */
function sketchFlowStyle(layout) {
  const flow = (layout && layout.flow) || 'column'
  const align = (layout && layout.align) || 'start'
  const justify = { start: 'flex-start', center: 'center', end: 'flex-end', between: 'space-between' }[align] || 'flex-start'
  return { display: 'flex', flexDirection: flow, justifyContent: justify, alignItems: 'stretch' }
}

/** 画面档位 → 画布宽度像素（0 = 自适应，交给锚点定位）。 */
function sketchScreenWidth(screen) {
  if (!screen || typeof screen !== 'object') return 0
  if (screen.type === 'panel') return 340
  if (screen.type === 'modal') return { xs: 340, sm: 420, md: 560, lg: 720 }[screen.size] || 520
  if (screen.type === 'popover') return 0
  return (SKETCH_SIZE_TIERS[screen.size] && SKETCH_SIZE_TIERS[screen.size].screen) || 0
}

/** 数据元素的占位行：没有 sample 时按 fields / rows 生成（保证画得出来）。 */
function sketchSampleRows(data) {
  const value = data || {}
  if (Array.isArray(value.sample) && value.sample.length) return value.sample
  const fields = Array.isArray(value.fields) && value.fields.length ? value.fields : ['示例']
  const count = Math.min(value.rows || 3, 5)
  return Array.from({ length: count }, (_, index) => Object.fromEntries(fields.map((field) => [field, field + ' ' + String(index + 1)])))
}

/** 表格 / 键值 / 树的列名：优先 fields，其次第一行的键。 */
function sketchDataFields(el) {
  const data = (el && el.data) || {}
  if (Array.isArray(data.fields) && data.fields.length) return data.fields
  const rows = sketchSampleRows(data)
  return rows.length && rows[0] !== null && typeof rows[0] === 'object' ? Object.keys(rows[0]) : []
}

/** 动作的一行文字（给问题面板 / 画布角标用）。 */
function sketchActionText(action) {
  if (!action || typeof action !== 'object') return ''
  return String(action.trigger) + ' → ' + String(action.do) + (action.target ? '(' + action.target + ')' : '')
}

/** 数据形状的一行摘要（贴给 AI 前的人读检查）。 */
function sketchDataSummary(el) {
  const data = el && el.data
  if (!data) return ''
  let text = String(data.kind)
  if (Array.isArray(data.fields) && data.fields.length) text += '[' + data.fields.join(',') + ']'
  if (Array.isArray(data.sample) && data.sample.length) text += ' ×' + String(data.sample.length) + ' 条示例'
  return text
}

/** 画面类型的短标签（画面列表 / 预览横幅用）。 */
function sketchScreenTypeText(type) {
  return {
    window: '窗口',
    panel: '侧栏面板',
    modal: '对话框',
    popover: '浮层',
    page: '整页',
    state: '状态变体',
  }[type] || String(type || '')
}
