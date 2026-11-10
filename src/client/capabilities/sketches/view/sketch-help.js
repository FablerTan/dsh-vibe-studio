/**
 * dsh-vibe-studio — sketches 能力 View：帮助弹窗（51 个受控组件的中文名 + 用处）
 *
 * 组件库里的 chip 只有英文 role（受控词表在 `model/sketch-contract.js` 一份），新用户看不出
 * `frame` / `caption` / `kv` 是什么。这里只补一层**展示文案**：role → 中文名 + 一句用处，
 * 按 `SKETCH_ROLES` 的 7 组顺序列出；词表本身不在这里（INV-1）。
 *
 * 弹窗由页壳（`sketch-panel.js`）用 `helpOpen` 状态控制；本文件不取数、不写盘、不碰 DOM 事件，
 * 只做纯渲染（探针可直接调 `SketchHelpDialog` / `sketchHelpGroups`）。
 */

/** 51 个受控 role 的展示文案：name = 中文名，use = 一句人话的用处。 */
const SKETCH_ROLE_HELP = {
  // layout（8）
  frame: { name: '框架容器', use: '把一组元素包在一起做分组；画面根也是它' },
  sidebar: { name: '侧栏', use: '窗口左侧或右侧的竖向导航区' },
  main: { name: '主区', use: '页面主体内容的容器' },
  header: { name: '页头', use: '页面顶部区域：标题、主要操作' },
  footer: { name: '页脚', use: '页面底部区域：状态、次要操作' },
  toolbar: { name: '工具条', use: '一排按钮或筛选条件的横向容器' },
  section: { name: '区块', use: '带小标题的一段内容分组' },
  divider: { name: '分隔线', use: '分隔上下两块内容' },
  // nav（5）
  nav: { name: '导航', use: '装一组导航项的容器（侧栏或页头）' },
  'nav-item': { name: '导航项', use: '导航里的一项，通常带选中态' },
  tabs: { name: '标签组', use: '一排页签的容器' },
  tab: { name: '页签', use: '标签组里的一个页签' },
  breadcrumb: { name: '面包屑', use: '显示当前位置路径、可回上层' },
  // text（11）
  heading: { name: '大标题', use: '页面或区块的主标题' },
  text: { name: '正文', use: '一段说明文字' },
  caption: { name: '小字', use: '字段名、时间、辅助说明' },
  code: { name: '代码', use: '等宽展示的一段代码或路径' },
  link: { name: '链接', use: '点击跳转到别处的文字入口' },
  icon: { name: '图标', use: '单个图标，不承载文案' },
  badge: { name: '徽标', use: '数字或状态的小标签（如 3、「新」）' },
  avatar: { name: '头像', use: '用户 / 项目的圆形图片占位' },
  stat: { name: '指标', use: '一个关键数字加说明（如「12 个任务」）' },
  progress: { name: '进度条', use: '展示完成度或加载进度' },
  image: { name: '图片', use: '图片 / 插图的占位' },
  // data（7）
  list: { name: '列表', use: '一行一条的纵向数据' },
  table: { name: '表格', use: '带列名的多行多列数据' },
  card: { name: '卡片', use: '一块独立信息：标题 + 内容 + 操作' },
  cards: { name: '卡片组', use: '多张卡片排成的网格或横排' },
  tree: { name: '树', use: '层级结构，如文件树 / 大纲' },
  kv: { name: '键值', use: '键值对列表，展示属性与值' },
  chart: { name: '图表', use: '趋势、分布等图表的占位' },
  // form（10）
  form: { name: '表单', use: '一组字段的容器' },
  field: { name: '字段', use: '一个字段：标签 + 控件 + 错误提示' },
  input: { name: '输入框', use: '单行文本输入' },
  textarea: { name: '多行输入', use: '多行文本输入' },
  select: { name: '下拉选择', use: '从固定选项里选一个' },
  checkbox: { name: '勾选框', use: '勾选一个或多个选项' },
  radio: { name: '单选', use: '一组里只能选一个' },
  switch: { name: '开关', use: '立即生效的开 / 关' },
  search: { name: '搜索框', use: '按关键词搜索' },
  slider: { name: '滑块', use: '在数值区间里拖选' },
  // action（5）
  button: { name: '按钮', use: '触发一个主要或次要操作' },
  'icon-button': { name: '图标按钮', use: '只有图标的紧凑按钮' },
  menu: { name: '菜单', use: '装一组操作项的容器' },
  'menu-item': { name: '菜单项', use: '菜单里的一项操作' },
  dropdown: { name: '下拉菜单', use: '点开后展开一组操作或选项' },
  // feedback（5）
  'empty-state': { name: '空态', use: '没有内容时解释原因并给出下一步' },
  alert: { name: '提示条', use: '页面内的一条警示或说明' },
  toast: { name: '轻提示', use: '短时间浮现又消失的反馈' },
  tooltip: { name: '工具提示', use: '鼠标悬停时解释某个元素' },
  skeleton: { name: '骨架屏', use: '加载中的灰色占位' },
}

/**
 * 按受控词表分组整理帮助条目（组顺序 = SKETCH_ROLES 键顺序；缺文案时原样暴露 role，
 * 由探针断言「词表里的每个 role 都有中文名 + 用处」，不静默补默认文案）。
 * @returns {Array<{ group: string, label: string, entries: Array<{ role: string, name: string, use: string }> }>}
 */
function sketchHelpGroups() {
  return Object.entries(SKETCH_ROLES).map(([group, roles]) => ({
    group,
    label: asString(SKETCH_GROUP_LABELS[group]) || group,
    entries: (Array.isArray(roles) ? roles : []).map((role) => {
      const help = SKETCH_ROLE_HELP[role]
      return {
        role,
        name: help !== null && help !== undefined && typeof help.name === 'string' ? help.name : '',
        use: help !== null && help !== undefined && typeof help.use === 'string' ? help.use : '',
      }
    }),
  }))
}

/** 帮助弹窗：遮罩 + 可滚动表格；点遮罩 / 「关闭」都走 onClose（Esc 由页壳统一处理）。 */
function SketchHelpDialog(props) {
  const onClose = props !== null && props !== undefined && typeof props.onClose === 'function' ? props.onClose : sketchNoop
  const groups = sketchHelpGroups()
  const total = groups.reduce((sum, group) => sum + group.entries.length, 0)
  const stop = (event) => {
    if (event !== null && event !== undefined && typeof event.stopPropagation === 'function') event.stopPropagation()
  }
  return h('div', { className: 'vibe-sk-mask', 'data-vibe-sk-help-dialog': '', onClick: onClose },
    h('div', {
      className: 'vibe-sk-dialog vibe-sk-help',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': '组件帮助',
      onClick: stop,
    },
      h('h3', { className: 'vibe-sk-dialog-title' }, '组件帮助 · ' + String(total) + ' 个组件 / ' + String(groups.length) + ' 组'),
      h('p', { className: 'vibe-sk-dialog-body' },
        '组件库里的英文就是 JSON 里的 role；下表是每个组件的中文名和用处。拖进画布后，用右栏把 label 改成屏幕上真实看到的文案，hint 写清楚它在这里干什么。'),
      h('div', { className: 'vibe-sk-help-body', 'data-vibe-sk-help-body': '' },
        groups.map((group) => h('section', { key: group.group, className: 'vibe-sk-help-group', 'data-vibe-sk-help-group': group.group },
          h('h4', { className: 'vibe-sk-help-group-title' }, group.label + ' · ' + group.group + '（' + String(group.entries.length) + '）'),
          h('table', { className: 'vibe-sk-help-table' },
            h('thead', null,
              h('tr', null,
                h('th', null, '组件（role）'),
                h('th', null, '中文名'),
                h('th', null, '用处'),
              ),
            ),
            h('tbody', null,
              group.entries.map((entry) => h('tr', { key: entry.role, className: 'vibe-sk-help-row', 'data-vibe-sk-help-role': entry.role },
                h('td', { className: 'vibe-sk-help-role' }, entry.role),
                h('td', { className: 'vibe-sk-help-name' }, entry.name),
                h('td', { className: 'vibe-sk-help-use' }, entry.use),
              )),
            ),
          ),
        )),
      ),
      h('div', { className: 'vibe-sk-dialog-actions' },
        h('button', { type: 'button', className: buttonClass(), 'data-vibe-sk-help-close': '', onClick: onClose }, '关闭'),
      ),
    ),
  )
}
