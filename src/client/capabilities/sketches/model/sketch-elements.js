/**
 * dsh-vibe-studio — sketches 能力 Model：元素原语注册表（唯一实现源，R-40 / 提案 0039）
 *
 * 一个元素 = `type`（12 个原语之一）+ `variant`（原语内变体）+ `role`（语义标签，可空）。
 * 本文件是「有哪些原语 / 每个原语有哪些变体 / 默认文案 / 能不能装子元素 / 对应哪张视觉脸 /
 * 语义标签词表 / 调色板与常用组合」的唯一来源；契约校验、投影、画布、调色板、检查器、帮助
 * 全部从这里派生（INV-1），新增一个原语 = 在这里加一条描述符 + 一个渲染脸，不再改 6 处。
 *
 * 纪律：纯数据 + 纯函数，不碰 React / DOM / 网络 / node: 内置模块；不出现像素（像素只在
 * model/projection.js 的档位表里）。
 *
 * v2 起不再兼容 ui-sketch/v1：元素必须有 `type`，数据形状用 `variant` 表达（不再有 data.kind），
 * 布局用 `justify` / `align` / `gap` / `fill`（不再有 flow / place）。
 */

/** 原语分组中文名（调色板 / 帮助 / 图层树共用）。 */
const SKETCH_PRIMITIVE_GROUPS = {
  layout: '布局',
  content: '内容',
  control: '交互',
  data: '数据',
  feedback: '反馈',
}

/**
 * 12 个原语。
 * - `face`：该原语（或变体）在画布上对应的「视觉脸」，与 view/theme.js 的 `.vibe-sk-face-*` 对齐；
 *   容器类没有 face（只排 children），由投影给布局样式。
 * - `canContain`：能否装 children（拖拽落点 / 插入默认宿主都读它）。
 * - `labelOptional`：label 能否为空串（纯容器 / 空白 / 占位）。
 * - `variants`：`{ id: { name, face, defaultLabel, defaultHint, tag?, data? } }`；没有变体的原语写 `{}`。
 * - `defaultVariant`：插入时的默认变体；没有变体则不存在。
 */
const SKETCH_PRIMITIVES = {
  hstack: {
    name: '横向排列',
    group: 'layout',
    icon: '⇄',
    canContain: true,
    labelOptional: true,
    defaultHint: '把子元素横着排一排（HStack）；容器自己能设 gap / justify / align',
    variants: {},
  },
  vstack: {
    name: '纵向排列',
    group: 'layout',
    icon: '⇅',
    canContain: true,
    labelOptional: true,
    defaultHint: '把子元素竖着排（VStack）；画面根、侧栏、卡片容器通常都是它',
    variants: {},
  },
  zstack: {
    name: '层叠',
    group: 'layout',
    icon: '▣',
    canContain: true,
    labelOptional: true,
    defaultHint: '子元素叠在同一格里（ZStack）：角标、遮罩、浮层内容',
    variants: {},
  },
  spacer: {
    name: '弹性空白',
    group: 'layout',
    icon: '␣',
    canContain: false,
    labelOptional: true,
    defaultHint: '吃掉剩余空间，把相邻元素推开（Spacer）；只想两端对齐时优先用容器的 justify=between',
    face: 'spacer',
    variants: {},
  },
  text: {
    name: '文字',
    group: 'content',
    icon: 'T',
    canContain: false,
    labelOptional: false,
    defaultHint: '屏幕上看到的一段文字',
    defaultVariant: 'body',
    variants: {
      title: { name: '标题', face: 'heading', defaultLabel: '标题', defaultHint: '页面或区块的主标题', tag: 'heading' },
      body: { name: '正文', face: 'text', defaultLabel: '说明文字', defaultHint: '一段说明', tag: 'text' },
      caption: { name: '小字', face: 'caption', defaultLabel: '字段名', defaultHint: '字段名 / 时间 / 辅助说明', tag: 'caption' },
      code: { name: '代码', face: 'code', defaultLabel: '…', defaultHint: '等宽展示的一段代码或路径', tag: 'code' },
      link: { name: '链接', face: 'link', defaultLabel: '链接 →', defaultHint: '点击跳转到别处的文字入口', tag: 'link' },
      badge: { name: '徽标', face: 'badge', defaultLabel: '3', defaultHint: '数字或状态的小标签', tag: 'badge' },
    },
  },
  icon: {
    name: '图标',
    group: 'content',
    icon: '◇',
    canContain: false,
    labelOptional: true,
    defaultHint: '单个图标（label 写图标名或字形，不承载文案）',
    face: 'icon',
    variants: {},
  },
  image: {
    name: '图片',
    group: 'content',
    icon: '▧',
    canContain: false,
    labelOptional: true,
    defaultHint: '图片 / 头像的占位',
    defaultVariant: 'image',
    variants: {
      image: { name: '图片', face: 'image', defaultLabel: '图片', defaultHint: '图片 / 插图的占位' },
      avatar: { name: '头像', face: 'avatar', defaultLabel: 'A', defaultHint: '用户 / 项目的圆形占位' },
    },
  },
  control: {
    name: '控件',
    group: 'control',
    icon: '▭',
    canContain: false,
    labelOptional: false,
    defaultHint: '可交互控件（按钮 / 输入框 / 选择器）',
    defaultVariant: 'button',
    variants: {
      button: { name: '按钮', face: 'button', defaultLabel: '按钮', defaultHint: '点击后做什么', tag: 'button' },
      'icon-button': { name: '图标按钮', face: 'icon-button', defaultLabel: '×', defaultHint: '图标按钮', tag: 'button' },
      input: { name: '输入框', face: 'input', defaultLabel: '占位示例', defaultHint: '单行文本输入', tag: 'field' },
      textarea: { name: '多行输入', face: 'textarea', defaultLabel: '多行文本', defaultHint: '多行文本输入', tag: 'field' },
      select: { name: '下拉选择', face: 'select', defaultLabel: '下拉选择', defaultHint: '从固定选项里选一个', tag: 'field' },
      search: { name: '搜索框', face: 'search', defaultLabel: '搜索', defaultHint: '按关键词搜索', tag: 'field' },
      checkbox: { name: '勾选框', face: 'checkbox', defaultLabel: '启用', defaultHint: '勾选一个选项', tag: 'field' },
      radio: { name: '单选框', face: 'radio', defaultLabel: '选项', defaultHint: '一组里只能选一个', tag: 'field' },
      switch: { name: '开关', face: 'switch', defaultLabel: '开关', defaultHint: '立即生效的开 / 关', tag: 'field' },
      slider: { name: '滑块', face: 'slider', defaultLabel: '', defaultHint: '在数值区间里拖选', tag: 'field' },
      dropdown: { name: '下拉菜单', face: 'dropdown', defaultLabel: '下拉', defaultHint: '点开后出现菜单', tag: 'button' },
    },
  },
  data: {
    name: '数据块',
    group: 'data',
    icon: '▤',
    canContain: false,
    labelOptional: false,
    defaultHint: '结构化数据（列表 / 表格 / 键值 / 树 / 图表）；字段名与 1~2 条真实示例写在 data 里',
    defaultVariant: 'list',
    variants: {
      list: { name: '列表', face: 'list', defaultLabel: '列表', defaultHint: '一行一条的纵向数据' },
      table: { name: '表格', face: 'table', defaultLabel: '表格', defaultHint: '带列名的多行多列数据' },
      kv: { name: '键值', face: 'kv', defaultLabel: '键值', defaultHint: '键值对列表，展示属性与值' },
      tree: { name: '树', face: 'tree', defaultLabel: '树', defaultHint: '层级结构，如文件树 / 大纲' },
      chart: { name: '图表', face: 'chart', defaultLabel: '图表', defaultHint: '趋势、分布等图表的占位' },
    },
  },
  block: {
    name: '占位块',
    group: 'feedback',
    icon: '▢',
    canContain: false,
    labelOptional: true,
    defaultHint: '不是真实内容的占位 / 反馈块（骨架、进度、提示条、空态）',
    defaultVariant: 'placeholder',
    variants: {
      placeholder: { name: '占位块', face: 'placeholder', defaultLabel: '占位', defaultHint: '先占一块位置，之后换成真实内容' },
      skeleton: { name: '骨架屏', face: 'skeleton', defaultLabel: '', defaultHint: '加载中的骨架占位' },
      progress: { name: '进度条', face: 'progress', defaultLabel: '', defaultHint: '展示完成度或加载进度' },
      alert: { name: '提示条', face: 'alert', defaultLabel: '提示说明', defaultHint: '警示 / 说明条', tag: 'alert' },
      toast: { name: '轻提示', face: 'toast', defaultLabel: '已保存', defaultHint: '短暂出现的轻提示' },
      empty: { name: '空态', face: 'empty', defaultLabel: '还没有内容', defaultHint: '空态说明（label + hint）', tag: 'empty' },
    },
  },
  screen: {
    name: '画面插槽',
    group: 'layout',
    icon: '⧉',
    canContain: false,
    labelOptional: true,
    defaultHint: '用另一屏的布局填这块区域；由别的组件（页签 / 导航项 / 按钮）切换显示哪一屏',
    defaultVariant: 'outlet',
    variants: {
      outlet: { name: '插槽', face: 'screen-outlet', defaultLabel: '', defaultHint: '常见于「左导航 + 右主区」的右半：内容随导航切换', tag: 'region' },
      tabs: { name: '页签区', face: 'screen-tabs', defaultLabel: '', defaultHint: '带一排页签头的内容区，页签负责切换', tag: 'region' },
      card: { name: '卡片区', face: 'screen-card', defaultLabel: '', defaultHint: '嵌在卡片里的子画面（详情 / 预览）', tag: 'card' },
    },
  },
  divider: {
    name: '分隔线',
    group: 'content',
    icon: '—',
    canContain: false,
    labelOptional: true,
    defaultHint: '分隔上下 / 左右两块内容',
    face: 'divider',
    variants: {},
  },
}

/** 默认数据样例（按 data 变体给一份可画的字段与示例；用户可改）。 */
const SKETCH_DATA_PRESETS = {
  list: { fields: ['项目', '状态'], sample: [{ 项目: '示例 A', 状态: '正常' }, { 项目: '示例 B', 状态: '暂停' }] },
  table: { fields: ['列 1', '列 2'], sample: [{ '列 1': '示例', '列 2': '值' }] },
  kv: { fields: ['项', '值'], sample: [{ 项: '键', 值: '值' }] },
  tree: { fields: ['路径'], sample: [{ 路径: 'src/index.js' }] },
  chart: { fields: ['数值'], sample: [{ 数值: '1' }] },
}

/**
 * 语义标签词表（24 项 / 5 组）：只回答「这个元素是干什么的」，给 AI 读、给识别角标用，
 * **不参与渲染**（渲染只看 type/variant）。可空；新元素按变体的默认 tag 自动带一个。
 */
const SKETCH_TAG_GROUPS = {
  layout: [
    { id: 'region', name: '区域', use: '页面里的一块区域（画面根 / 主区 / 分组）' },
    { id: 'sidebar', name: '侧栏', use: '窗口左侧或右侧的竖向导航区' },
    { id: 'header', name: '页头', use: '页面顶部区域：标题、主要操作' },
    { id: 'footer', name: '页脚', use: '页面底部区域：状态、次要操作' },
    { id: 'toolbar', name: '工具条', use: '一排按钮或筛选条件的容器' },
    { id: 'section', name: '区块', use: '带小标题的一段内容分组' },
    { id: 'card', name: '卡片', use: '一块独立信息：标题 + 内容 + 操作' },
    { id: 'form', name: '表单', use: '一组字段的容器' },
  ],
  nav: [
    { id: 'nav', name: '导航', use: '装一组导航项的容器' },
    { id: 'nav-item', name: '导航项', use: '导航里的一项，通常带选中态' },
    { id: 'tab', name: '页签', use: '一排页签里的一个' },
    { id: 'breadcrumb', name: '面包屑', use: '显示当前位置路径、可回上层' },
  ],
  text: [
    { id: 'heading', name: '标题', use: '页面或区块的主标题' },
    { id: 'text', name: '正文', use: '一段说明文字' },
    { id: 'caption', name: '小字', use: '字段名、时间、辅助说明' },
    { id: 'link', name: '链接', use: '点击跳转到别处的文字入口' },
    { id: 'code', name: '代码', use: '等宽展示的一段代码或路径' },
    { id: 'badge', name: '徽标', use: '数字或状态的小标签' },
  ],
  action: [
    { id: 'button', name: '按钮', use: '触发一个主要或次要操作' },
    { id: 'field', name: '字段', use: '一个字段：标签 + 控件 + 错误提示' },
    { id: 'menu', name: '菜单', use: '装一组菜单项的容器' },
    { id: 'menu-item', name: '菜单项', use: '菜单里的一项操作' },
  ],
  feedback: [
    { id: 'empty', name: '空态', use: '还没有内容时的说明与引导' },
    { id: 'alert', name: '提示', use: '警示 / 说明条' },
  ],
}

/** 标签 id → {id,name,use}（加扁平索引，校验 / 检查器 / 帮助共用）。 */
const SKETCH_TAGS = (() => {
  const map = {}
  for (const entries of Object.values(SKETCH_TAG_GROUPS)) {
    for (const entry of entries) map[entry.id] = entry
  }
  return map
})()
const SKETCH_TAG_SET = new Set(Object.keys(SKETCH_TAGS))

// ---------------------------------------------------------------- 布局意图枚举

/** 画面档位（画布宽度；xl / fit / grow 只对画面有意义）。 */
const SKETCH_SCREEN_SIZES = ['xs', 'sm', 'md', 'lg', 'xl', 'fit', 'grow']
/**
 * 元素布局的**单一属性**（v3 / R-47）：一个元素只选一个值，size 与 fill 的冲突从结构上消失。
 * auto = 按内容；xs~lg = 固定宽度档位；grow / stretch / fill = 沿父容器主轴 / 交叉轴 / 两轴占满。
 */
const SKETCH_SIZINGS = ['auto', 'xs', 'sm', 'md', 'lg', 'grow', 'stretch', 'fill']
/** 固定宽度档位（有像素档位表的那四档）。 */
const SKETCH_SIZING_TIERS = ['xs', 'sm', 'md', 'lg']
/** 沿轴占满的三档（依赖父容器方向；zstack 子元素不生效）。 */
const SKETCH_SIZING_FILLS = ['grow', 'stretch', 'fill']
/** 容器的间距档位（像素只在投影层换算）。 */
const SKETCH_GAPS = ['none', 'xs', 'sm', 'md', 'lg']
/** 容器主轴对齐（等价 CSS justify-content；between 用来「一组贴两端」）。 */
const SKETCH_JUSTIFIES = ['start', 'center', 'end', 'between', 'around']
/** 容器交叉轴对齐（等价 CSS align-items）。 */
const SKETCH_CROSS_ALIGNS = ['start', 'center', 'end', 'stretch']

/** 能被插槽引用的画面类型（modal / popover 是浮层，用 open 动作；state 没有 root）。 */
const SKETCH_SLOT_SCREEN_TYPES = ['window', 'panel', 'page']

/** 该画面类型能否作为插槽内容（校验 / 检查器候选共用）。 */
function sketchSlotScreenAllowed(type) {
  return SKETCH_SLOT_SCREEN_TYPES.includes(String(type || ''))
}

/**
 * 可作为插槽内容的画面清单（检查器下拉 / 动作 into 候选的公共口径）。
 * @param {object} doc 文档（读 screens）
 * @returns {Array<{id: string, title: string, type: string}>}
 */
function sketchSlotScreensOf(doc) {
  const screens = doc !== null && doc !== undefined && Array.isArray(doc.screens) ? doc.screens : []
  return screens
    .filter((screen) => screen !== null && typeof screen === 'object' && sketchSlotScreenAllowed(screen.type))
    .map((screen) => ({ id: String(screen.id || ''), title: String(screen.title || screen.id || ''), type: String(screen.type || '') }))
}

/** 间距档位 → 像素（唯一出现间距像素的地方；画布 / 文档都不写数值）。 */
const SKETCH_GAP_PX = { none: 0, xs: 4, sm: 8, md: 12, lg: 16 }

// ---------------------------------------------------------------- 查询 / 默认值

/** 原语描述符（未知返回 null；校验时用来降级）。 */
function sketchPrimitiveOf(type) {
  const key = String(type || '')
  return Object.prototype.hasOwnProperty.call(SKETCH_PRIMITIVES, key) ? SKETCH_PRIMITIVES[key] : null
}

/** 元素的变体 id（缺省取原语默认变体；原语没有变体返回 ''）。 */
function sketchVariantIdOf(el) {
  if (!el || typeof el !== 'object') return ''
  const primitive = sketchPrimitiveOf(el.type)
  if (primitive === null) return ''
  const declared = typeof el.variant === 'string' ? el.variant : ''
  if (declared !== '' && Object.prototype.hasOwnProperty.call(primitive.variants, declared)) return declared
  return typeof primitive.defaultVariant === 'string' ? primitive.defaultVariant : ''
}

/** 元素的变体描述符（没有变体的原语返回 null）。 */
function sketchVariantOf(el) {
  const primitive = sketchPrimitiveOf(el && el.type)
  if (primitive === null) return null
  const id = sketchVariantIdOf(el)
  return id !== '' ? primitive.variants[id] : null
}

/** 画布「视觉脸」：变体自己的 face → 原语的 face → null（容器不画自己的内容）。 */
function sketchFaceOf(el) {
  const variant = sketchVariantOf(el)
  if (variant !== null && typeof variant.face === 'string') return variant.face
  const primitive = sketchPrimitiveOf(el && el.type)
  return primitive !== null && typeof primitive.face === 'string' ? primitive.face : null
}

/** 原语能否装 children（拖拽落点 / 插入宿主）。 */
function sketchCanContainType(type) {
  const primitive = sketchPrimitiveOf(type)
  return primitive !== null && primitive.canContain === true
}

/** label 是否允许空串（纯容器 / 空白 / 占位）。 */
function sketchLabelOptional(type) {
  const primitive = sketchPrimitiveOf(type)
  return primitive === null ? true : primitive.labelOptional === true
}

/** 变体的默认语义标签（缺省不写 role）。 */
function sketchDefaultTagOf(type, variantId) {
  const primitive = sketchPrimitiveOf(type)
  if (primitive === null) return ''
  const variants = primitive.variants
  const key = typeof variantId === 'string' && variantId !== '' ? variantId : (primitive.defaultVariant || '')
  const variant = key !== '' && Object.prototype.hasOwnProperty.call(variants, key) ? variants[key] : null
  return variant !== null && typeof variant.tag === 'string' ? variant.tag : ''
}

/** 调色板分组：组顺序 = SKETCH_PRIMITIVE_GROUPS 的键顺序；组内按原语声明顺序。 */
function sketchPaletteGroups() {
  return Object.keys(SKETCH_PRIMITIVE_GROUPS).map((group) => ({
    group,
    label: SKETCH_PRIMITIVE_GROUPS[group],
    types: Object.keys(SKETCH_PRIMITIVES).filter((type) => SKETCH_PRIMITIVES[type].group === group),
  }))
}

/** 原语 id 列表（检查器下拉 / 校验提示）。 */
function sketchPrimitiveIds() {
  return Object.keys(SKETCH_PRIMITIVES)
}

/** 某个原语的变体选项（检查器下拉）。 */
function sketchVariantOptions(type) {
  const primitive = sketchPrimitiveOf(type)
  if (primitive === null) return []
  return Object.keys(primitive.variants).map((id) => ({ value: id, name: primitive.variants[id].name }))
}

/** 语义标签选项（检查器下拉 / 帮助）。 */
function sketchTagOptions() {
  return Object.keys(SKETCH_TAG_GROUPS).map((group) => ({
    group,
    label: SKETCH_PRIMITIVE_GROUPS[group] || group,
    tags: SKETCH_TAG_GROUPS[group].map((entry) => ({ value: entry.id, name: entry.name, use: entry.use })),
  }))
}

/** 标签的中文名（未知回落到 id）。 */
function sketchTagNameOf(tag) {
  const id = String(tag || '')
  return SKETCH_TAGS[id] ? SKETCH_TAGS[id].name : id
}

/** 元素的 sizing（缺省 auto；未知值回落 auto，坏值不炸渲染）。 */
function sketchSizingOf(el) {
  const layout = el !== null && el !== undefined && typeof el === 'object' && el.layout !== null && el.layout !== undefined && typeof el.layout === 'object' ? el.layout : {}
  const value = typeof layout.sizing === 'string' ? layout.sizing : ''
  return SKETCH_SIZINGS.includes(value) ? value : 'auto'
}

/**
 * 插入一个元素时的默认对象（调色板 / 拖拽落库共用）。
 * @param {string} type 原语 id（未知返回 null）
 * @param {string} [variant] 变体 id（缺省取默认变体；非法回落到默认）
 * @param {string} id 元素 id
 * @param {string} [role] 语义标签（缺省按变体默认 tag；空串表示不带）
 */
function sketchDefaultElement(type, variant, id, role) {
  const primitive = sketchPrimitiveOf(type)
  if (primitive === null) return null
  const declared = typeof variant === 'string' ? variant : ''
  const variantId = declared !== '' && Object.prototype.hasOwnProperty.call(primitive.variants, declared)
    ? declared
    : (primitive.defaultVariant || '')
  const descriptor = variantId !== '' ? primitive.variants[variantId] : null
  const element = {
    id: String(id || 'element'),
    type,
    label: descriptor !== null ? descriptor.defaultLabel : '',
    hint: descriptor !== null ? descriptor.defaultHint : primitive.defaultHint,
  }
  if (variantId !== '') element.variant = variantId
  const tag = typeof role === 'string' ? role : sketchDefaultTagOf(type, variantId)
  if (tag !== '' && SKETCH_TAG_SET.has(tag)) element.role = tag
  if (type === 'data' && SKETCH_DATA_PRESETS[variantId]) {
    element.data = JSON.parse(JSON.stringify(SKETCH_DATA_PRESETS[variantId]))
  }
  return element
}

// ---------------------------------------------------------------- 常用组合（预设）

/**
 * 常用组合：只做「一次插入一棵小树」的快捷方式，不引入新的类型系统。
 * build() 返回模板（id 用 `@` 前缀占位，插入时由 sketch-edit 统一换成本屏唯一 id）。
 */
const SKETCH_PRESETS = [
  {
    id: 'toolbar',
    name: '页头工具条',
    use: '标题 + 弹性空白 + 主按钮（两端对齐）',
    build() {
      return {
        type: 'hstack', role: 'toolbar', label: '', hint: '页头右侧的一排操作',
        layout: { gap: 'sm', justify: 'between', align: 'center' },
        children: [
          { type: 'text', variant: 'title', label: '页面标题', hint: '当前页面的主标题' },
          { type: 'spacer', label: '', hint: '把两边推开' },
          { type: 'control', variant: 'button', role: 'button', label: '主操作', hint: '这一屏最重要的操作' },
        ],
      }
    },
  },
  {
    id: 'form-row',
    name: '表单行',
    use: '字段名 + 输入框',
    build() {
      return {
        type: 'hstack', role: 'field', label: '', hint: '一个字段：左边标签、右边控件',
        layout: { gap: 'sm', justify: 'start', align: 'center' },
        children: [
          { type: 'text', variant: 'caption', role: 'caption', label: '字段名', hint: '这个字段叫什么' },
          { type: 'control', variant: 'input', role: 'field', label: '占位示例', hint: '用户在这里输入' },
        ],
      }
    },
  },
  {
    id: 'card',
    name: '卡片',
    use: '标题 + 一段说明 + 行内操作',
    build() {
      return {
        type: 'vstack', role: 'card', label: '', hint: '一块独立信息：标题 + 内容 + 操作',
        layout: { gap: 'sm', justify: 'start', align: 'stretch' },
        children: [
          { type: 'text', variant: 'title', role: 'heading', label: '卡片标题', hint: '这张卡片讲什么' },
          { type: 'text', variant: 'body', role: 'text', label: '一句说明', hint: '补充信息' },
          { type: 'hstack', role: 'toolbar', label: '', hint: '卡片底部的操作', layout: { gap: 'sm', justify: 'end', align: 'center' }, children: [
            { type: 'control', variant: 'button', role: 'button', label: '查看', hint: '打开详情' },
          ] },
        ],
      }
    },
  },
  {
    id: 'nav-item',
    name: '导航项',
    use: '图标 + 名称（带选中态）',
    build() {
      return {
        type: 'hstack', role: 'nav-item', label: '', hint: '侧栏里的一项导航', selected: true,
        layout: { gap: 'sm', justify: 'start', align: 'center' },
        children: [
          { type: 'icon', label: '◇', hint: '导航图标' },
          { type: 'text', variant: 'body', role: 'text', label: '导航项', hint: '导航名称' },
        ],
      }
    },
  },
  {
    id: 'empty',
    name: '空态',
    use: '还没有内容 + 一句引导',
    build() {
      return {
        type: 'block', variant: 'empty', role: 'empty', label: '还没有内容', hint: '给一个新建入口或说明为什么是空的',
        layout: { sizing: 'fill' },
      }
    },
  },
  {
    id: 'app-shell',
    name: '应用外壳',
    use: '左导航 + 右主区插槽（内容随导航切换）',
    build() {
      return {
        type: 'hstack', role: 'region', label: '', hint: '左导航 + 右主区的两栏外壳',
        layout: { gap: 'none', justify: 'start', align: 'stretch', sizing: 'fill' },
        children: [
          {
            type: 'vstack', role: 'sidebar', label: '', hint: '左侧导航栏', layout: { gap: 'xs', justify: 'start', align: 'stretch', sizing: 'sm' },
            children: [
              { type: 'hstack', role: 'nav-item', label: '', hint: '导航项：点了切右区内容', selected: true, layout: { gap: 'sm', justify: 'start', align: 'center' }, children: [
                { type: 'icon', label: '▤', hint: '导航图标' },
                { type: 'text', variant: 'body', role: 'text', label: '导航项 1', hint: '导航名称' },
              ] },
              { type: 'hstack', role: 'nav-item', label: '', hint: '导航项：点了切右区内容', layout: { gap: 'sm', justify: 'start', align: 'center' }, children: [
                { type: 'icon', label: '▥', hint: '导航图标' },
                { type: 'text', variant: 'body', role: 'text', label: '导航项 2', hint: '导航名称' },
              ] },
            ],
          },
          { type: 'screen', variant: 'outlet', role: 'region', label: '主内容区', hint: '右区显示哪一屏（插入后在右栏选画面）', layout: { sizing: 'fill' } },
        ],
      }
    },
  },
  {
    id: 'list',
    name: '列表区块',
    use: '小标题 + 一条列表数据',
    build() {
      return {
        type: 'vstack', role: 'section', label: '列表', hint: '一组数据的区块', layout: { gap: 'sm', justify: 'start', align: 'stretch' },
        children: [
          { type: 'text', variant: 'caption', role: 'caption', label: '列表', hint: '区块小标题' },
          { type: 'data', variant: 'list', label: '列表', hint: '一行一条的数据', data: JSON.parse(JSON.stringify(SKETCH_DATA_PRESETS.list)) },
        ],
      }
    },
  },
]

/** 预设元信息（调色板展示）。 */
function sketchPresetList() {
  return SKETCH_PRESETS.map((preset) => ({ id: preset.id, name: preset.name, use: preset.use }))
}

/** 按 id 取预设模板（未知返回 null）。 */
function sketchPresetTemplate(id) {
  const key = String(id || '')
  const preset = SKETCH_PRESETS.find((entry) => entry.id === key)
  return preset ? preset.build() : null
}
