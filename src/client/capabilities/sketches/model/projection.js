/**
 * dsh-vibe-studio — sketches 能力 Model：布局投影（唯一实现源）
 *
 * 把文档里的「意图字段」翻译成只读渲染用的样式对象 / 数据占位行：
 *   type（hstack / vstack / zstack）→ flex 方向 / 网格叠放
 *   layout.justify  → justify-content（主轴，**不是** CSS align-items）
 *   layout.align    → align-items（交叉轴）
 *   layout.gap      → gap（档位 → 像素，SKETCH_GAP_PX）
 *   layout.fill     → flex-grow（main）/ align-self: stretch（cross）
 *   layout.sizing   → 单值：auto / xs~lg（档位像素）/ grow（主轴）/ stretch（交叉轴）/ fill（两轴）
 *                     （SKETCH_SIZE_TIERS 只在这里出现；文档里永远没有像素）
 *   screen.size / type → 画布档位宽度
 *   插槽（type=screen）→ 角标文字（显示哪一屏 / 未选择 / 第几层）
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

/** 主轴对齐档位 → flex 值。 */
const SKETCH_JUSTIFY_CSS = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  between: 'space-between',
  around: 'space-around',
}

/** 交叉轴对齐档位 → flex 值（拉伸是默认意图：让容器里的子元素自然铺满宽度）。 */
const SKETCH_ALIGN_CSS = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  stretch: 'stretch',
}

/**
 * 元素自身的样式（尺寸档位 + 填充意图 + 层叠落格）。
 * @param {object} el 元素（读 layout / type）
 * @param {string} [parentType] 父容器原语（zstack 子元素要落到同一格）
 */
function sketchSelfSizeStyle(el, parentType) {
  const type = el !== null && typeof el === 'object' ? String(el.type || '') : ''
  const style = {}
  if (type === 'spacer') {
    // 显式空白兄弟：两轴都吃剩余空间（与 sizing 无关）
    style.flex = '1 1 auto'
    style.minWidth = '0px'
    style.minHeight = '0px'
  } else {
    // 单值 sizing（v3 / R-47）：一个元素只有一种占位意图，两字段的冲突不再可能出现。
    const sizing = sketchSizingOf(el)
    if (SKETCH_SIZING_TIERS.includes(sizing)) {
      const tier = SKETCH_SIZE_TIERS[sizing]
      if (tier && tier.el) style.width = String(tier.el) + 'px'
      style.flex = '0 0 auto'
    } else if (sizing === 'grow') {
      style.flex = '1 1 auto'
    } else if (sizing === 'stretch') {
      style.flex = '0 0 auto'
      style.alignSelf = 'stretch'
    } else if (sizing === 'fill') {
      style.flex = '1 1 auto'
      style.alignSelf = 'stretch'
    } else {
      style.flex = '0 0 auto'
    }
  }
  if (String(parentType || '') === 'zstack') style.gridArea = 'stack'
  return style
}

/** 容器的排布意图 → flex / grid 样式（justify = 主轴；align = 交叉轴）。 */
function sketchStackStyle(el) {
  const type = el !== null && typeof el === 'object' ? String(el.type || '') : ''
  const layout = el !== null && typeof el === 'object' && el.layout !== null && typeof el.layout === 'object' ? el.layout : {}
  const gap = typeof layout.gap === 'string' && Object.prototype.hasOwnProperty.call(SKETCH_GAP_PX, layout.gap) ? SKETCH_GAP_PX[layout.gap] : SKETCH_GAP_PX.sm
  const justify = typeof layout.justify === 'string' ? layout.justify : 'start'
  const align = typeof layout.align === 'string' ? layout.align : 'stretch'
  if (type === 'zstack') {
    return {
      display: 'grid',
      gridTemplateAreas: '"stack"',
      gap: String(gap) + 'px',
      justifyItems: SKETCH_ALIGN_CSS[justify] || 'stretch',
      alignItems: SKETCH_ALIGN_CSS[align] || 'stretch',
    }
  }
  return {
    display: 'flex',
    flexDirection: type === 'hstack' ? 'row' : 'column',
    flexWrap: layout.wrap === true && type === 'hstack' ? 'wrap' : 'nowrap',
    gap: String(gap) + 'px',
    justifyContent: SKETCH_JUSTIFY_CSS[justify] || 'flex-start',
    alignItems: SKETCH_ALIGN_CSS[align] || 'stretch',
  }
}

/** 画面档位 → 画布宽度像素（0 = 自适应，交给锚点定位）。 */
function sketchScreenWidth(screen) {
  if (!screen || typeof screen !== 'object') return 0
  if (screen.type === 'panel') return 340
  if (screen.type === 'modal') return { xs: 340, sm: 420, md: 560, lg: 720 }[screen.size] || 520
  if (screen.type === 'popover') return 0
  return (SKETCH_SIZE_TIERS[screen.size] && SKETCH_SIZE_TIERS[screen.size].screen) || 0
}

/** 画布内边距（世界层 padding）：算「放下这张图需要多宽」时两侧各算一份。 */
const SKETCH_CANVAS_PAD = 24

/**
 * 画布适配（R-50 / 提案 0045）：把设计宽度装进可用宽度。
 *
 * - 画面有档位宽度（window / page / panel / modal）→ 需要「设计宽 + 左右内边距」；
 *   画布比它窄时整体等比缩小（`scale < 1`），宽了就 1:1（`scale = 1`，绝不放大）。
 * - 自适应画面（popover / 未声明档位）或还没量到画布宽度（首帧 / 旧宿主 / 探针）→ `scale = 1`，
 *   与改动前完全一致。
 *
 * 纯函数（不碰 DOM），视图与探针共用同一份口径。
 * @param {number} canvasWidth 画布可用宽度（视觉 px）
 * @param {number} screenWidth 画面设计宽度（0 = 自适应）
 */
function sketchCanvasFit(canvasWidth, screenWidth) {
  const canvas = typeof canvasWidth === 'number' && Number.isFinite(canvasWidth) && canvasWidth > 0 ? canvasWidth : 0
  const design = typeof screenWidth === 'number' && Number.isFinite(screenWidth) && screenWidth > 0 ? screenWidth : 0
  const neededWidth = design > 0 ? design + SKETCH_CANVAS_PAD * 2 : 0
  if (neededWidth === 0 || canvas === 0) return { designWidth: design, neededWidth, scale: 1 }
  const scale = canvas < neededWidth ? canvas / neededWidth : 1
  return { designWidth: design, neededWidth, scale: scale > 0 ? scale : 1 }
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

/** 动作的一行文字（给问题面板 / 画布角标 / 预览提示用）。 */
function sketchActionText(action) {
  if (!action || typeof action !== 'object') return ''
  const into = action.do === 'switch' && action.into ? ', into=' + String(action.into) : ''
  return String(action.trigger) + ' → ' + String(action.do) + (action.target ? '(' + action.target + into + ')' : '')
}

/** 画面标题（插槽角标用；未知画面回落 id）。 */
function sketchScreenTitleOf(doc, screenId) {
  const id = String(screenId || '')
  if (id === '') return ''
  const screen = sketchScreenOf(doc, id)
  const title = screen !== null && typeof screen === 'object' ? String(screen.title || '') : ''
  return title === '' ? id : title
}

/**
 * 插槽的角标文字：`<label> · 显示 <画面标题>`；未选择画面给明确的下一步提示。
 * 纯展示（画布 / 图层树 / 预览提示共用），不做校验。
 */
function sketchSlotLabelOf(doc, el, overrideId) {
  const override = String(overrideId || '')
  const wanted = override !== '' ? override : String((el && el.screen) || '')
  const label = el && typeof el.label === 'string' ? el.label : ''
  if (wanted === '') return (label !== '' ? label + ' · ' : '') + '未选择画面'
  const title = sketchScreenTitleOf(doc, wanted)
  return (label !== '' ? label + ' · ' : '') + '显示 ' + title
}

/** 数据形状的一行摘要（贴给 AI 前的人读检查）。 */
function sketchDataSummary(el) {
  const data = el && el.data
  if (!data) return ''
  let text = sketchVariantIdOf(el)
  if (Array.isArray(data.fields) && data.fields.length) text += '[' + data.fields.join(',') + ']'
  if (Array.isArray(data.sample) && data.sample.length) text += ' ×' + String(data.sample.length) + ' 条示例'
  return text
}

/**
 * 插槽解析（画布 / 探针 / 预览共用的唯一口径，INV-1）。
 * 状态：ok / missing（未选画面）/ dangling（画面不存在或没有 root）/ unsupported（浮层画面）/
 * cycle（引用成环）/ deep（A1 只内嵌一层，第 2 层只画占位）。
 * @param {object} doc 文档
 * @param {object} el 插槽元素
 * @param {{ overrides?: object, slotDepth?: number, chain?: string[] }} [options]
 *   预览里 `overrides` 覆盖元素自己的 `screen`（点 switch 换的那一屏）；`chain` 是外层已展开的画面 id。
 */
function sketchSlotStateOf(doc, el, options) {
  const settings = options !== null && options !== undefined && typeof options === 'object' ? options : {}
  const overrides = settings.overrides !== null && settings.overrides !== undefined && typeof settings.overrides === 'object' ? settings.overrides : {}
  const slotDepth = typeof settings.slotDepth === 'number' ? settings.slotDepth : 0
  const chain = Array.isArray(settings.chain) ? settings.chain : []
  const overrideId = typeof overrides[String(el && el.id)] === 'string' ? overrides[String(el && el.id)] : ''
  const wanted = overrideId !== '' ? overrideId : String((el && el.screen) || '')
  const screen = wanted === '' ? null : sketchScreenOf(doc, wanted)
  const base = { wanted, screen, overrideId }
  if (wanted === '') {
    return { ...base, state: 'missing', note: '还没选画面：右栏给它选一张，或用 switch 动作指定点谁切到哪屏' }
  }
  if (screen === null) return { ...base, state: 'dangling', note: '指向的画面不存在：' + wanted }
  if (!sketchSlotScreenAllowed(screen.type)) {
    return { ...base, state: 'unsupported', note: '插槽只能显示 window / panel / page（' + wanted + ' 是 ' + String(screen.type) + '）' }
  }
  if (!isSketchObject(screen.root)) return { ...base, state: 'dangling', note: '这屏没有元素树（root 缺失）：' + wanted }
  if (chain.indexOf(wanted) >= 0) {
    return { ...base, state: 'cycle', note: '画面引用成环：' + chain.concat([wanted]).join(' → ') }
  }
  if (slotDepth >= 1) {
    return { ...base, state: 'deep', note: '第 2 层插槽：只画占位（A1 只内嵌一层），要细看就单独切到「' + wanted + '」' }
  }
  return { ...base, state: 'ok', note: '' }
}

/**
 * 预览里的插槽切换（纯函数）：返回新的 `screenId → { 插槽元素 id → 画面 id }` 映射。
 * 无效动作（缺 into / 缺 target / 目标画面不存在）原样返回入参，不改状态。
 */
function applySketchSlotSwitch(doc, previewSlots, screenId, action) {
  const current = previewSlots !== null && previewSlots !== undefined && typeof previewSlots === 'object' ? previewSlots : {}
  const sid = String(screenId || '')
  const into = action !== null && action !== undefined && typeof action === 'object' ? String(action.into || '') : ''
  const target = action !== null && action !== undefined && typeof action === 'object' ? String(action.target || '') : ''
  if (sid === '' || into === '' || target === '' || sketchScreenOf(doc, target) === null) return current
  const out = {}
  for (const key of Object.keys(current)) out[key] = current[key]
  const layer = current[sid] !== null && current[sid] !== undefined && typeof current[sid] === 'object' ? current[sid] : {}
  const next = {}
  for (const key of Object.keys(layer)) next[key] = layer[key]
  next[into] = target
  out[sid] = next
  return out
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
