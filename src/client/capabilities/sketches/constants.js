/**
 * dsh-vibe-studio — sketches 能力：常量（client）
 *
 * 只放「页面 / 路由 / 存储约定 / 交互阈值」这类取值，不放规则：
 * 契约词表与校验在 model/sketch-contract.js（唯一实现源），布局投影在 model/projection.js。
 * v0.37.0（R-51 / 提案 0046）起本能力是 D38 的**模式级**入口：panel = 独立左栏面板
 * （`SKETCHES_PANEL_KEY` / 入口「UI/UX」），有自己的数据与工作流，不再挂在工作台二级页。
 */

/** 能力 id（与 host 能力 id / 路由前缀同名）。 */
const SKETCHES_CAPABILITY_ID = 'sketches'

/** 能力导航文案（单能力面板不渲染壳内导航；保留给能力注册表与探针）。 */
const SKETCHES_LABEL = '示意图'

/** 能力 home 页 id（示意图面板唯一页面：清单 ↔ 编辑 ↔ 预览）。 */
const PAGE_SKETCHES = 'sketches'

/**
 * 切草稿 / 切项目前的二次确认目标种类（v0.37.0 / R-51 / 提案 0046）：
 * 有未保存修改时先问一句，确认后才丢草稿；同在编辑会话里（`pendingSwitch`）。
 */
const SKETCH_SWITCH_KIND_SKETCH = 'sketch'
const SKETCH_SWITCH_KIND_PROJECT = 'project'

/** canonical 路由（相对 <base>/sketches）：读面两条 + 写面一条。 */
const SKETCH_API_SUFFIX = {
  list: '',
  item: '/item',
  save: '/operations/save',
}

/** 项目内存储目录（相对项目根；与 host model 同一约定，D40 / INV-5 例外）。 */
const SKETCH_STORE_DIR = '.vibe-studio/sketch'

/** 上限（与 host 护栏同口径；client 侧只用于提前提示，最终以 host 判定为准）。 */
const SKETCH_LIMITS = {
  bytes: 512 * 1024,
  sketches: 50,
  elements: 500,
}

/** 编辑 / 预览两种模式。 */
const SKETCH_MODE_EDIT = 'edit'
const SKETCH_MODE_PREVIEW = 'preview'

/** 编辑器左栏的三个页签（画面 / 元素树 / 组件库）：同一时刻只渲染一个（R-48 / 提案 0043）。 */
const SKETCH_LEFT_TAB_SCREENS = 'screens'
const SKETCH_LEFT_TAB_TREE = 'tree'
const SKETCH_LEFT_TAB_LIBRARY = 'library'
const SKETCH_LEFT_TABS = [
  { id: SKETCH_LEFT_TAB_SCREENS, name: '画面' },
  { id: SKETCH_LEFT_TAB_TREE, name: '元素树' },
  { id: SKETCH_LEFT_TAB_LIBRARY, name: '组件库' },
]

/**
 * 顶栏两个下拉菜单（R-49 / 提案 0044）：`sketch` = 「项目 · 草图」切换器，`more` = 「⋯」。
 * 同一时刻最多开一个；空串 = 都关着。放在编辑会话里，换草稿 / 关草稿时重置。
 */
const SKETCH_TOP_MENU_SKETCH = 'sketch'
const SKETCH_TOP_MENU_MORE = 'more'
const SKETCH_TOP_MENUS = [SKETCH_TOP_MENU_SKETCH, SKETCH_TOP_MENU_MORE]

/** 撤销栈上限（快照栈，超过后丢最早的）。 */
const SKETCH_HISTORY_LIMIT = 60

/** 拖动阈值：按住后移动超过这个距离才算拖拽（避免点选变成误拖）。 */
const SKETCH_DRAG_THRESHOLD = 4

/** 尺寸档位吸附阈值（宽度 / 父容器宽度）：≤16% xs、≤30% sm、≤48% md、≤72% lg、其余 xl。 */
const SKETCH_SIZE_RATIO = [
  { max: 0.16, size: 'xs' },
  { max: 0.3, size: 'sm' },
  { max: 0.48, size: 'md' },
  { max: 0.72, size: 'lg' },
]

/** 编辑器工具条 / 问题面板的固定文案。 */
const SKETCH_TEXT = {
  title: '界面示意图',
  subtitle: '数据是主体：这里改的是「意图」（所属容器 / 顺序 / 尺寸档位 / 语义），不产出坐标与样式代码。',
  empty: '这个项目还没有界面示意图。AI 产出的 ui-sketch JSON 可以直接粘贴进来，或从零新建一份空白草图。',
  saveHint: '保存只写项目内 ' + SKETCH_STORE_DIR + '/<id>.json（用户点保存才写盘）。',
}

/** state 画面的状态中文名（与契约的 STATE_KEYS 对应）。 */
const SKETCH_STATE_LABELS = {
  default: '默认',
  empty: '空态',
  loading: '加载中',
  error: '错误',
  disabled: '禁用',
}
