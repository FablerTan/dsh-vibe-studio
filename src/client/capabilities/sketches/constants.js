/**
 * dsh-vibe-studio — sketches 能力：常量（client，R-59 / 提案 0055 路径 A）
 *
 * 只放「页面 / 路由 / 存储约定 / 组件库 / 交互阈值」这类取值；规范判定与树投影在
 * model/ui-html.js（唯一实现源），HTTP 在 model/ui-api.js，行级差异在 model/text-diff.js。
 * v0.37.0（R-51）起本能力是 D38 的**模式级**入口：panel = 独立左栏面板「UI/UX」。
 */

/** 能力 id（与 host 能力 id / 路由前缀同名）。 */
const SKETCHES_CAPABILITY_ID = 'sketches'

/** 能力导航文案（单能力面板不渲染壳内导航；保留给能力注册表与探针）。 */
const SKETCHES_LABEL = '示意图'

/** 能力 home 页 id（示意图面板唯一页面：清单 ↔ 页面）。 */
const PAGE_SKETCHES = 'sketches'

/** canonical 路由（相对 <base>/sketches）：读面两条 + 写面一条（只写旁注）。 */
const UI_API_SUFFIX = {
  list: '',
  item: '/item',
  saveAnnotations: '/operations/annotations/save',
}

/** 项目内存储目录（相对项目根；与 host model 同一约定，INV-5 收窄例外）。 */
const UI_STORE_DIR = '.vibe-studio/sketch'

/** 上限（与 host 护栏同口径；client 侧只用于提前提示，最终以 host 判定为准）。 */
const UI_LIMITS = {
  htmlBytes: 512 * 1024,
  pages: 50,
  annotations: 500,
  prompt: 2000,
}

/** 旁注种类 / 状态（与 host 校验同值）。 */
const UI_KIND_PROMPT = 'prompt'
const UI_KIND_INSERT = 'insert'
const UI_STATUS_OPEN = 'open'
const UI_STATUS_DONE = 'done'

/** 旁注文档契约标识（与 host ANNOTATIONS_FORMAT 同值；只升一侧 = 每次保存都 400）。 */
const UI_ANNOTATIONS_FORMAT = 'ui-html-annotations/v1'

/**
 * 组件库 = 占位模板（拖到元素树 / 页面上只插一条「这里要加什么」的旁注，不伪造 HTML）。
 * 不是限制：任何合规 HTML 都能打开；新增组件只改这一份清单（INV-1）。
 */
const UI_COMPONENT_LIST = [
  { id: 'card', label: '卡片', prompt: '这里需要一张卡片：标题 / 一句摘要 / 关键状态。' },
  { id: 'list', label: '列表', prompt: '这里需要列表：每行主信息 + 右侧状态徽标。' },
  { id: 'table', label: '表格', prompt: '这里需要表格：列名写在 thead，并给 1~2 行真实示例数据。' },
  { id: 'form', label: '表单', prompt: '这里需要表单：字段 + 主按钮 + 取消。' },
  { id: 'nav', label: '导航', prompt: '这里需要导航：3~5 个项目，标出当前项。' },
  { id: 'toolbar', label: '工具条', prompt: '这里需要工具条：搜索 / 筛选 + 主操作按钮。' },
  { id: 'empty', label: '空态', prompt: '这里需要空态：一句说明 + 一个主操作。' },
  { id: 'modal', label: '弹层', prompt: '这里需要弹层：标题 + 内容 / 表单 + 底部按钮。' },
]

/** 预览 / 树 / 检查器的固定文案。 */
const UI_TEXT = {
  title: 'UI/UX',
  subtitle: '页面由 AI 直接写成单文件 HTML；选中元素写提示词、拖入占位，AI 按旁注改页面。',
  emptyList: '这个项目还没有 HTML 页面。让 AI 按 ui-html/v1 规范新建一页，再回来打开。',
  emptyNoProject: '还没有被管理的项目：先在工作台创建或纳管一个项目。',
  emptyPage: '在左侧元素树或页面上选中一个元素，再写提示词。',
  saveHint: '保存只写项目内 ' + UI_STORE_DIR + '/<id>.annotations.json（用户点保存才写；页面 HTML 永不写）。',
  missingId: '这个元素没有 data-vs-id，不能标注。让 AI 给它加一个（kebab-case，全页唯一）。',
  noPreview: '当前环境无法创建独立预览框：HTML 文本仍然可读，元素树来自页面源码。',
}

/** 能力错误码 → 用户提示（R-54 / D42：词表随能力走，kernel 只兜底）。 */
const SKETCH_ERROR_HINTS = {
  SKETCH_INVALID: '页面或旁注内容不合法：让 AI 按 ui-html/v1 规范修正后再打开。',
  SKETCH_STALE: '页面已被 AI 更新：先「检查更新」看差异，再重新载入（不会自动覆盖）。',
  SKETCH_ANNOTATIONS_STALE: '旁注已被其他窗口 / AI 修改：重新载入后再保存（不会自动覆盖）。',
  SKETCH_TOO_LARGE: '页面或旁注超过上限：拆成更小的页面 / 精简提示词。',
}

/** 统一空操作（探针 / 降级路径用）。 */
function uiNoop() {}

registerErrorHints('sketches', SKETCH_ERROR_HINTS)
