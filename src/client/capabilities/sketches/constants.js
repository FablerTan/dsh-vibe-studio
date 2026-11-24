/**
 * dsh-vibe-studio — sketches 能力：常量（client，R-59 / 提案 0055；R-60 / 提案 0056 起进右栏 tab）
 *
 * 只放「页面 / 路由 / 存储约定 / 组件库 / 座位身份」这类取值；规范判定与树投影在
 * model/ui-html.js（唯一实现源），HTTP 在 model/ui-api.js，行级差异在 model/text-diff.js。
 * v0.45.0（R-60）起本能力**不再占左栏座位**：界面以宿主右栏 tab 承载（`sidebar.right.pane.tab`，
 * keyed/session、risk=none，纯增量注册），与当前会话同屏；项目跟随会话的**实际工作目录**（工作树派单 = 工作树检出，R-85）。
 */

/** 能力 id（与 host 能力 id / 路由前缀同名）。client 侧不再注册能力描述符（不占座位），路由仍按它拼。 */
const SKETCHES_CAPABILITY_ID = 'sketches'

/**
 * 右栏 tab 类型身份（R-60 / 提案 0056 §4.1）。
 * 两阶段注册：`sidebarRightTabs.register({ id, kind })` 声明类型，body / title 座位以 **id** 为 key；
 * 打开时按 **kind** 调 `openTab`。两处必须同值（漂移 = 开卡空白）。
 */
const UI_CANVAS_TAB_ID = 'dsh-vibe-studio-ui'

/** 打开时用的 kind（`ctx.sidebarRight.openTab('vibe-ui')` / `openTabFromTarget('vibe-ui', target)`）。 */
const UI_CANVAS_TAB_KIND = 'vibe-ui'

/** 宿主座位名：右栏 tab body（keyed/session，key = 类型 id）。 */
const UI_CANVAS_TAB_SLOT = 'sidebar.right.pane.tab'

/** 宿主座位名：会话头部动作条（list/session）——一键打开画布。 */
const UI_SESSION_ACTION_SLOT = 'conversation.session.header.actions'

/** 会话头部按钮的注册 id。 */
const UI_SESSION_ACTION_ID = 'ui-canvas'

/** canonical 路由（相对 <base>/sketches）：读面两条 + 写面两条（跑注 / 删除页面）。 */
const UI_API_SUFFIX = {
  list: '',
  item: '/item',
  saveAnnotations: '/operations/annotations/save',
  deletePage: '/operations/pages/delete',
}

/** 项目内存储目录（相对项目根；与 host model 同一约定，INV-5 收窄例外）。 */
const UI_STORE_DIR = '.vibe-studio/sketch'

/** 项目级目录清单（R-92：AI / 用户写，插件只读；与 host `INDEX_FILE` 同名同格式）。 */
const UI_INDEX_FILE = 'index.json'
const UI_INDEX_FORMAT = 'ui-html-index/v1'

/** 上限（与 host 护栏同口径；client 侧只用于提前提示，最终以 host 判定为准）。 */
const UI_LIMITS = {
  htmlBytes: 512 * 1024,
  pages: 50,
  annotations: 500,
  prompt: 2000,
}

/** 标注输入的检索触发符（R-77 / v0.64.0；v0.66.0 / R-79 起共享实现在 kernel）。
 *  这里只留能力内别名：`/` 检索本项目技能，`@` 检索同级其他页面。 */
const UI_MENTION_TRIGGER_SKILL = MENTION_SYMBOLS.skill
const UI_MENTION_TRIGGER_PAGE = MENTION_SYMBOLS.page

/** 检索下拉最多列出的候选数（与 kernel 同一份上限）。 */
const UI_MENTION_LIMIT = MENTION_LIMIT

/** 旁注种类 / 状态（与 host 校验同值）。 */
const UI_KIND_PROMPT = 'prompt'
const UI_KIND_INSERT = 'insert'
const UI_STATUS_OPEN = 'open'
const UI_STATUS_DONE = 'done'

/** 旁注文档契约标识（与 host ANNOTATIONS_FORMAT 同值；只升一侧 = 每次保存都 400）。 */
const UI_ANNOTATIONS_FORMAT = 'ui-html-annotations/v1'

/**
 * 页面状态（R-93 / 提案 0092）：只描述单页与当前前端的关系，不向上汇总、不自动推断。
 * - 五个状态写进 index.json 的 statuses；没有键 = 未标注（不把 'unset' 写进文件）；
 * - host 的 PAGE_STATUS_VALUES 必须与 UI_PAGE_STATUS_VALUES 同值（探针断言）。
 * 筛选值额外有 'all'（目录树）与 'unset'（未标注）；展示文案只在这里一份。
 */
const UI_PAGE_STATUS_ALL = 'all'
const UI_PAGE_STATUS_UNSET = 'unset'
const UI_PAGE_STATUS_LIST = [
  { id: 'upgrade', label: '待实现', definition: '现有页面待升级：当前前端还是旧版' },
  { id: 'new', label: '待新增', definition: '当前前端还没有这一页 / 入口 / 状态页' },
  { id: 'draft', label: '草稿', definition: '方向未定，仍在讨论，先别排期' },
  { id: 'aligned', label: '已对齐', definition: '与当前前端一致，不需要再改代码' },
  { id: 'obsolete', label: '已失效', definition: '已被取代或放弃，不再实现' },
]
const UI_PAGE_STATUS_VALUES = UI_PAGE_STATUS_LIST.map((entry) => entry.id)
const UI_PAGE_STATUS_ALL_LABEL = '全部'
const UI_PAGE_STATUS_UNSET_LABEL = '未标注'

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
  guide: '显示并标注正在和 agent 对齐的 HTML 页面',
  subtitle: '页面由 AI 直接写成单文件 HTML；选中元素写提示词、拖入占位，AI 按旁注改页面。',
  emptyList: '这个项目还没有前端页面。让 AI 按 ui-html/v1 规范新建一页，再回来刷新。',
  emptyNoProject: '这个会话没有工作目录：无法定位项目。打开一个在项目目录下的会话再试。',
  /** 主页（R-76 / 提案 0072）：项目头动作 + 删除措辞（删除是两步：展开确认 → 再点删除）。 */
  home: {
    refresh: '刷新',
    refreshTitle: '重读页面清单（AI 刚写的页面立刻可见）',
    newPage: '新建页面',
    newPageTitle: '复制「让 AI 新建一页」的指令（不自动建文件）',
    copyInstruction: '复制「让 AI 新建一页」的指令',
    copied: '已复制指令：发给 AI 就会按 ui-html/v1 新建一页。',
    copyFailed: '复制失败：请手动把规范与路径发给 AI。',
    loading: '正在读取页面清单…',
    statusView: {
      kicker: '按状态查看',
      back: '回目录',
      empty: '这个状态还没有页面。',
      emptyHint: '回到目录树，或在 ' + UI_INDEX_FILE + ' 的 statuses 里补上状态。',
      obsoleteNote: '已失效页已从主目录树移出，只在这里查阅；保留是为了对照历史。',
    },
  },
  delete: {
    action: '删除',
    title: '删除这一页（HTML + 同名旁注）',
    confirm: '连同旁注一起删掉？',
    confirmTitle: '再点一次「删除」才真的删（不可撤销）',
    cancel: '取消',
    deleting: '删除中…',
    done: '已删除页面：',
  },
  /** 页态顶栏的返回入口（R-76：页面下拉退役，回主页只能靠它）。 */
  backHome: '主页',
  backHomeTitle: '回到主页（这个会话项目的全部页面）',
  segments: { tree: '元素', annotations: '标注', palette: '组件' },
  list: '页面',
  emptyPage: '在左侧元素树或页面上选中一个元素，再写提示词。',
  zoom: {
    title: '预览比例',
    fit: '自适应',
    page: '整页',
    pageTitle: '把整页高度缩进预览框（一眼看全，不滚动）',
    widthTitle: '按这个宽度渲染页面再等比缩放（让页面走桌面断点）',
  },
  /** 比例声明 / 视口读数 / 自由尺寸（R-95 / 提案 0094）：文案只在这里一份。 */
  ratio: {
    chipTitle: '页面在 HTML 里声明的比例（data-vs-ratio）；旁边是当前视口像素',
    free: '自由',
    freeTitle: '用户拖出来的视口（只在内存，切页 / 重开 tab 清空）',
    reset: '按声明',
    resetTitle: '回到声明比例（自由尺寸不落盘）',
    undeclared: '未声明',
    undeclaredTitle: '这一页没有声明比例：画布按实测内容外框摆放',
    viewportTitle: '页面 CSS 视口的真实像素：声明比例下由右栏宽度决定宽或高',
  },
  freeSize: {
    handleTitle: '拖动调整页面视口（只改渲染视口，不写任何文件）',
    readoutTitle: '视口像素 · 显示缩放比',
    overflow: '内容宽于页面框',
    overflowTitle: '页面内容比声明的框更宽：检查 min-width，或把声明换成 auto',
  },
  /** 四态摆放（R-95）：底部 tab（只在小栏 P 态出现）。 */
  tabs: { page: '页面', tree: '元素树', annotations: '标注' },
  hover: { title: '这个元素已有的标注（悬停临时显示，不写到任何文件）' },
  /** 标注输入的 `/` `@` 检索（R-77）：标题 / 空态 / 键位提示都在这，视图不写第二份文案。 */
  mention: {
    skillTitle: '本项目的技能',
    pageTitle: '同级其他页面',
    emptySkill: '没有匹配的技能：换个关键词；项目未纳管或没有可用技能时，这里会是空的。',
    emptyPage: '没有匹配的页面：本项目其他页面里没有这一页。',
    hint: '↑↓ 选择 · Enter 插入 · Esc 关闭',
    skillHint: '技能名会以 /技能id 的形式写进提示词，AI 按它取用。',
    pageHint: '页面名会以 @页面id 的形式写进提示词，方便 AI 对照同级页面。',
  },
  balls: { tree: '树', annotations: '注', palette: '＋' },
  ballTitles: { tree: '元素树', annotations: '标注', palette: '组件库' },
  sheetTitle: '元素 / 标注 / 组件',
  sheetClose: '收起抽屉',
  toastClose: '关闭提示',
  /** 未保存提示不再占一行（会把画布整体推下去），改挂在「保存」按钮上（标题 + 黄点）。 */
  dirtyHint: '有未保存的标注（只写 .annotations.json）',
  saveHint: '保存只写项目内 ' + UI_STORE_DIR + '/<id>.annotations.json（用户点保存才写；页面 HTML 永不写）。',
  missingId: '这个元素没有 data-vs-id，不能标注。让 AI 给它加一个（kebab-case，全页唯一）。',
  noPreview: '当前环境无法创建独立预览框：HTML 文本仍然可读，元素树来自页面源码。',
  /**
   * 聚焦（提案 0069 / R-73）。比例档叫「铺满 / 1:1」，**不叫「自适应」**：
   * 横状 C 态的档位控件已有「自适应」，两处同名会分不清是哪一个。
   */
  /**
   * 跨页跳转 / 交互预览（R-94 / 提案 0093）：只认页面里的 data-vs-nav，不执行脚本。
   * 交互态与访问栈都只在内存；所有失败文案在这里一份，视图不写第二份。
   */
  nav: {
    enter: '▶ 交互',
    enterTitle: '进入交互预览：点页面里的跳转元素直接换页，Esc 退出（有未保存标注时先提示保存）',
    exit: '退出',
    exitTitle: '退出交互预览（Esc）：停在当前页的标注模式，可以直接标注刚到的这一页',
    barTitle: '交互预览',
    backTitle: '回到上一页（本次交互的访问栈，不写盘）',
    backLabel: '返回',
    scaleTitle: '缩放 = 栏宽 ÷ 渲染宽度；页面按这个宽度走桌面断点，再整体缩到栏宽（长页面纵向滚动）',
    widthTitle: '按这个宽度渲染页面再等比缩到栏宽（让页面走桌面断点）',
    missing: '目标缺失',
    missingTitle: '目标页面不在清单里：检查 data-vs-nav 或刷新清单',
    targetPrefix: '↗ 跳转目标：',
    open: '打开该页',
    openTitle: '在画布内打开目标页（与交互预览里点到它等价；不写任何文件）',
    treeFlagTitle: '这一块写了 data-vs-nav：交互预览里点它会换页',
    blocked: {
      DIRTY: '有未保存的标注：先点「保存」再跳转（不会自动写盘）。',
      enterDirty: '有未保存的标注：先点「保存」再进入交互预览（不会自动写盘）。',
      LOADING: '页面还在载入：稍等一下再跳转。',
      NO_TARGET: '这个元素没有写可用的 data-vs-nav：无法跳转。',
      missing: '目标页面不存在：',
      missingHint: '（检查 data-vs-nav 拼写，或在主页刷新清单）',
    },
  },
  focus: {
    enter: '聚焦',
    exit: '退出聚焦',
    enterTitle: '只渲染这个元素，并按它的大小缩放（页面文件不变）',
    back: '整页',
    backTitle: '回到整页预览（Esc）',
    fit: '铺满',
    fitTitle: '按预览舱大小缩放这个元素（放大上限 2×）',
    actual: '1:1',
    actualTitle: '按真实像素显示这个元素（不缩放）',
    targetTitle: '现在只看这一个元素：页面 HTML 与旁注都不变',
    /**
     * 比例读数（v0.57.1 按画布标注补）：「尺寸到底按什么算」必须是能点开看的一句话，
     * 否则用户只能看到一块不知为何这样大的画面。数字与 `uiFocusStageOf` 严格同一套。
     */
    scaleTitle: '比例 = min(舱宽 ÷ 窗口宽, 舱高 ÷ 窗口高)；窗口 = 元素外框 + 两侧 12px 留白，'
      + '再夹在 20%–200% 之间：撞到 200% 说明元素本身很小（不再放大），撞到 20% 说明它很大（不再缩小）。'
      + '想按真实像素看就切「1:1」。',
    noId: '这个元素没有 data-vs-id，不能聚焦（也不能标注）：让 AI 给它加一个。',
    body: 'body 不能聚焦：先在页面里选中一块再聚焦。',
    autoExit: '已退出聚焦：选中的元素不在聚焦范围内。',
    lost: '已退出聚焦：页面里找不到这个元素（页面可能被改了）。',
    treeHint: '双击聚焦',
  },
}

/**
 * 预览宽度档（提案 0057 / R-61）：`'fit'` = 跟画布同宽（= v0.45.1 的老行为）；
 * 数字 = 按这个 CSS 宽度渲染页面再等比缩到画布宽（让页面走桌面断点）。
 * 新增档位只改这一份清单（View / 探针 / 文案共用）。
 */
const UI_ZOOM_WIDTH_LIST = ['fit', 1280, 1440]

/** 交互预览的宽度档（R-94）：交互态没有「自适应 / 整页」，只有桌面断点两档 + 缩放读数。 */
const UI_NAV_WIDTH_LIST = [1280, 1440]

/**
 * 摆放判据（提案 0058 / R-62）：先按页面**固有**比例判竖 / 横，再由右栏宽度在竖状里选 A / B。
 * 三个数字只在这里一份（ViewModel 纯函数 / 探针同值引用）：
 *
 *  - `probeViewport`：量固有尺寸时用的渲染宽度（固定 1280，与右栏实际宽度无关）；
 *  - `ratio`：固有高 / 固有宽 ≥ 该值才算竖状；
 *  - `intrinsicWidth`：固有宽 ≤ 该值才算竖状（更宽就是横状版心，摆放不该竖着切）；
 *  - `sideRail`：右栏**内宽**（已去掉画布 padding）≥ 该值走 A 态，否则 B 态。
 */
const UI_LAYOUT = {
  probeViewport: 1280,
  ratio: 1.25,
  intrinsicWidth: 720,
  sideRail: 660,
  /** 四态判据（R-95 / 提案 0094）：r = 宽 / 高；小于该值算竖页（9:16 = 0.56），否则方 / 宽页。 */
  tallRatio: 0.6,
  /** 自由尺寸（用户拖页面框）：视口像素夹在这个范围，越界按边界算。 */
  freeMinWidth: 280,
  freeMaxWidth: 1920,
  freeMinHeight: 240,
  freeMaxHeight: 1440,
}

/** 画布左右 padding 之和（`.vibe-ui-canvas` 是 8px）：「右栏内宽」判据要把它扣掉。 */
const UI_CANVAS_PADDING_X = 16

/**
 * 聚焦（提案 0069 / R-73）：选中一个元素后只渲染它，并按元素外框缩放到预览舱。
 *
 * 纯换算在 `viewmodel/use-ui-canvas.js`（`uiFocusStageOf`），裁剪与量测在 `view/ui-preview.js`。
 * 三个数字只在这里一份（View / 纯函数 / 探针同值引用）：
 *
 *  - `padding`：裁剪窗口在元素四周留的空白（阴影 / 圆角不切边）；
 *  - `maxScale`：「铺满」档的放大上限（小按钮不会被放到满屏）；
 *  - `minScale`：「铺满」档最多缩到多小（再小就不如看整页）；
 *  - `barGap`：聚焦条与预览舱之间的间距。聚焦条**在流里**（v0.57.1 起不再浮在画面上），
 *    所以它连同这圈间距要从舱高里扣掉——样式与扣减必须同一个数，否则窗口底边会被啃掉几像素。
 */
const UI_FOCUS = { padding: 12, maxScale: 2, minScale: 0.2, barGap: 6 }

/** 竖状 B 态的悬浮球（顺序即右下角从下往上；id 同时是抽屉分段 id）。 */
const UI_BALL_LIST = [
  { id: 'tree', label: UI_TEXT.balls.tree, title: UI_TEXT.ballTitles.tree },
  { id: 'annotations', label: UI_TEXT.balls.annotations, title: UI_TEXT.ballTitles.annotations },
  { id: 'palette', label: UI_TEXT.balls.palette, title: UI_TEXT.ballTitles.palette },
]

/**
 * 瞬时提示（提案 0059 / R-63）：成功 / 失败提示走**浮层 toast**，不占文档流——横幅一出现就把
 * 预览 / 面板 / 按钮整体推下去，操作时目标一直在动。
 *
 * 停留时长只在这里一份：View 把它写进 `--vibe-ui-toast-hold` 自定义属性，theme.js 的淡出延迟
 * 读同一个值（两处各写一份 = 计时与淡出必然漂移）。`fadeMs` 必须与 theme.js 的
 * `vibe-ui-toast-fade` 动画时长一致，否则会在淡出中途卸载。
 */
const UI_TOAST = { holdMs: 4000, holdErrorMs: 8000, fadeMs: 1000 }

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
