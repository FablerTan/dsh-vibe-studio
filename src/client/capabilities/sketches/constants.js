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

/** canonical 路由（相对 <base>/sketches）：读面两条 + 写面三条（旁注 / 尺寸 / 删除页面）。 */
const UI_API_SUFFIX = {
  list: '',
  item: '/item',
  saveAnnotations: '/operations/annotations/save',
  saveSize: '/operations/pages/size',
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
  notesBytes: 64 * 1024,
  sizeBytes: 4 * 1024,
  noteBlocks: 50,
  noteHeading: 120,
  noteBody: 8000,
  noteSummary: 300,
}

/** 标注输入的检索触发符（R-77 / v0.64.0；v0.66.0 / R-79 起共享实现在 kernel）。
 *  这里只留能力内别名：`/` 检索本项目技能，`@` 检索同级其他页面。 */
const UI_MENTION_TRIGGER_SKILL = MENTION_SYMBOLS.skill
const UI_MENTION_TRIGGER_PAGE = MENTION_SYMBOLS.page

/** 检索下拉最多列出的候选数（与 kernel 同一份上限）。 */
const UI_MENTION_LIMIT = MENTION_LIMIT

/**
 * 双运行时（R-98 / 提案 0097）：同一份页面 HTML，两种执行口径。
 *
 *  - 标注（annotate）= 现状：同源 iframe、剥离 <script>、CSP 禁脚本 → 父页面能遍历 contentDocument
 *    出元素树、点选高亮、挂旁注；
 *  - 演示（demo）= 真实交互：opaque iframe（不给 allow-same-origin）+ 允许内联脚本，CSP 仍禁联网 /
 *    表单 / frame → 页面脚本真执行，但父页面读不到页面 DOM（所以元素树与标注在这一态不可用）。
 *
 * 两值必须与实现同源（model/ui-html.js 的 uiRuntimeOf 只认这两个），漂移 = 两边各跑一半。
 */
const UI_RUNTIME_ANNOTATE = 'annotate'
const UI_RUNTIME_DEMO = 'demo'
const UI_RUNTIME_LIST = [
  { id: UI_RUNTIME_ANNOTATE, label: '标注', title: '标注运行时：页面脚本不执行，可点选 / 元素树 / 旁注' },
  { id: UI_RUNTIME_DEMO, label: '演示', title: '演示运行时：页面脚本真实执行，工具不可用' },
]

/**
 * 沉浸工作区左侧工具条（R-98 / 提案 0097 §4 口径 2）：元素树 / 组件库 / 标注 / 尺寸 / 聚焦
 * 从常驻面板变成**工具**——一次只开一个，右侧滑出，关掉后页面像素不变。
 */
const UI_IMMERSIVE_TOOLS = [
  { id: 'select', label: '选择', title: '点页面里的元素选中它；不占面板，选中后去「标注」写提示词' },
  { id: 'annotate', label: '标注', title: '选中元素 + 旁注列表：写提示词、标完成、保存' },
  { id: 'tree', label: '结构', title: '页面的元素树：点一行选中，双击只渲染那一块' },
  { id: 'components', label: '组件', title: '组件库：拖到页面 / 元素树上插一条「这里要加什么」的占位旁注' },
  { id: 'size', label: '尺寸', title: '页面声明的比例与当前视口像素（只读）' },
  { id: 'focus', label: '聚焦', title: '只看选中的那一块；Esc / 「← 整页」退出' },
  { id: 'notes', label: '说明', title: '这一页的设计说明（只读）：写在 <id>.notes.json，插件不写 HTML' },
]

/** 旁注种类 / 状态（与 host 校验同值）。 */
const UI_KIND_PROMPT = 'prompt'
const UI_KIND_INSERT = 'insert'
const UI_STATUS_OPEN = 'open'
const UI_STATUS_DONE = 'done'

/** 旁注文档契约标识（与 host ANNOTATIONS_FORMAT 同值；只升一侧 = 每次保存都 400）。 */
const UI_ANNOTATIONS_FORMAT = 'ui-html-annotations/v1'

/** 设计说明契约标识（R-99 / 提案 0098；与 host NOTES_FORMAT 同值）。 */
const UI_NOTES_FORMAT = 'ui-html-notes/v1'

/** 设计说明文件后缀（与 host NOTES_EXT 同值；只读，插件永不写）。 */
const UI_NOTES_EXT = '.notes.json'

/** 页面尺寸契约标识 / 文件后缀（与 host SIZE_FORMAT / SIZE_EXT 同值）。 */
const UI_SIZE_FORMAT = 'ui-html-size/v1'
const UI_SIZE_EXT = '.size.json'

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
  list: '页面',
  emptyPage: '在左侧元素树或页面上选中一个元素，再写提示词。',
  /**
   * 比例声明 / 视口读数 / 自由尺寸（R-95 / 提案 0094；v0.88.0 起主页列表也读它）：文案只在这里一份。
   *
   * v0.89.0（R-96 / 提案 0095）起「没声明」的读数改叫**自适应**（页面自己铺满画布给的视口，
   * 画布按实测外框摆放）；0094 当时叫「未声明」是为了跟**已退役的档位控件**「自适应」区分，
   * 那个档位不会再回来（docs/sketches.md 的档位退役段仍有效），所以这里可以恢复这个说法。
   * 数据里仍是 `auto`（`data-vibe-ui-ratio-chip` / `declared: false` 不变），只改给人看的字。
   */
  ratio: {
    chipTitle: '页面在 HTML 里声明的比例（data-vs-ratio）；「自适应」= 没声明，按实测外框摆放，可手动改排版',
    homeTitle: '这一页在 HTML 里声明的比例（data-vs-ratio）；打开页面可看当前视口像素',
    homeAria: '页面比例 ',
    homeAriaUndeclared: '页面比例自适应',
    undeclared: '自适应',
    undeclaredTitle: '这一页没有声明比例：画布按实测内容外框摆放；页态头的「排版」可以手动指定',
    viewportTitle: '页面 CSS 视口的真实像素；声明比例下由右栏宽度决定宽或高',
  },
  /**
   * 页面尺寸（R-101 / 提案 0100）：页态头「尺寸」chip + 浮层。
   * 声明比例页只填高（宽按当前比例推导）；自适应页填宽高；应用写本页 size.json。
   */
  size: {
    chip: '尺寸',
    chipTitle: '页面 CSS 视口的像素尺寸：点开直接填；应用后写入同目录 <id>.size.json，页面 HTML / 旁注 / index.json 不写',
    custom: '自定义',
    popTitle: '页面尺寸',
    sourceAuto: '自适应',
    customAuto: '自定义宽高',
    customDeclared: '自定义高度',
    width: '宽',
    height: '高',
    widthAuto: '宽（自动）',
    autoTag: '按比例',
    hintAuto: '宽高都可设。范围：宽 280–1920 · 高 240–1440 px。',
    hintDeclared: '只改高就够了。可设 240–1080 px。',
    saveNote: '应用后写入本页 size.json；页面 / 旁注 / index.json 不写。',
    fitNote: '放不下时等比缩小，像素值不变。',
    apply: '应用',
    cancel: '取消',
    reset: '恢复默认',
    saving: '保存中…',
    applyTitle: '应用（Enter）：写入本页 size.json',
    cancelTitle: '取消（Esc）',
    resetTitle: '清掉本页 size.json 里的尺寸：声明比例页回到按比例内接，自适应页回到按实测外框',
    closeTitle: '关闭（Esc）',
    invalidNumber: '请填整数像素。',
    invalidWidth: '宽需在 280–1920 之间。',
    invalidHeight: '高需在 240–1440 之间。',
    invalidDeclared: '高超出这一页按声明比例允许的范围。',
    saveFailed: '尺寸没保存成功：看提示里的原因，稍后再试。',
    saved: '尺寸已保存（本页 size.json；页面 HTML 未改动）。',
    resetDone: '已恢复默认尺寸（删掉本页 size.json）。',
  },
  /**
   * 手动排版（R-96 / 提案 0095）：**只对自适应页**出现，选项 = 自动 + 四态。
   * 手动值只记在 GUI 内存（与自由尺寸同口径），不写页面、不写 `index.json`。
   */
  layout: {
    chip: '排版',
    chipTitle: '自适应页的摆放是按实测外框判的，猜错时可以手动指定；只记在内存，切页记住、重开 tab 清空',
    menuTitle: '手动排版（只对这一页有效）',
    auto: '自动',
    autoTitle: '按右栏宽度 + 页面形状判，和原来的自动摆放一致',
    recommended: '推荐',
    s: '页面在左',
    sTitle: 'S：页面在左，右侧上下「元素树 / 标注」',
    t: '页面上',
    tTitle: 'T：页面上，下方左右「元素树 | 标注」',
    s2: '三段堆叠',
    s2Title: 'S2：上页面 / 中元素树 / 下标注',
    p: '铺满',
    pTitle: 'P：页面铺满，底部三 tab（页面 / 元素树 / 标注）',
  },
  /** 四态摆放（R-95）：底部 tab（只在小栏 P 态出现）。 */
  tabs: { page: '页面', tree: '元素树', annotations: '标注' },
  /**
   * 设计说明（R-99 / 提案 0098）：只读 notes.json，插件渲染在面板里；不注入页面 HTML。
   * 文案只在这里一份，View 不写第二份字面量。
   */
  notes: {
    chip: '说明',
    chipTitle: '只读设计说明：写在同目录 <id>.notes.json，插件只读渲染，不写页面 HTML',
    chipEmptyTitle: '说明文件有问题：点开看原因',
    panelTitle: '设计说明',
    close: '收起说明',
    readOnly: '只读 · 由 AI / 用户写 notes.json，插件不写',
    summaryLabel: '摘要',
    empty: '这一页还没有设计说明。需要时让 AI 在 ' + UI_STORE_DIR + '/<id>.notes.json 里补。',
    stale: '页面已改，说明可能过期（notes 里的 baseHtmlDigest 与当前页面不一致）。',
    errorPrefix: '说明文件有问题：',
    errorHint: '（页面与旁注不受影响；改好 notes.json 后点「重新载入」）',
  },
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
   * 交互态只在内存；所有失败文案在这里一份，视图不写第二份。
   * v0.90.1 起「返回上一页」的访问栈退役：退回归页态头的父级面包屑（用户当轮指定）。
   */
  nav: {
    enter: '▶ 交互',
    enterTitle: '进入交互预览：页面里的跳转元素变成可点，排版 / 尺寸 / 面板都不变，Esc 退出',
    /** 交互态里页态头那颗 chip 原位换文（R-97 / 提案 0096）：不新增行、不改头高度。 */
    exitChip: '■ 退出交互',
    exitChipTitle: '退出交互预览（Esc）：回到当前页的标注模式，排版与尺寸一直没变',
    missing: '目标缺失',
    missingTitle: '目标页面不在清单里：检查 data-vs-nav 或刷新清单',
    targetPrefix: '↗ 跳转目标：',
    open: '打开该页',
    openTitle: '在画布内打开目标页（与交互预览里点到它等价；不写任何文件）',
    treeFlagTitle: '这一块写了 data-vs-nav：交互预览里点它会换页',
    blocked: {
      DIRTY: '有未保存的标注：先点「保存」再跳转（不会自动写盘）。',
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
  /**
   * 沉浸工作区 + 双运行时（R-98 / 提案 0097）。文案只在这里一份：View 不写第二份字面量，
   * 探针按这里的值断言按钮集合与禁用原因。
   */
  /**
   * 场景栏 / 覆盖层（R-100 / 提案 0099）：一屏一文件里的变体与 <dialog> 覆盖层。
   * 文案只在这里一份；View 不写第二份字面量，探针按这里的值断言。
   */
  scene: {
    bar: '场景',
    screen: '屏幕',
    overlayPrefix: '覆盖层',
    openOverlay: '打开覆盖层',
    openOverlayTitle: '在当前页上打开这个覆盖层（原生 <dialog>，Esc / 点遮罩关闭）',
    closeOverlay: '关闭覆盖层',
    closeOverlayTitle: '回到屏幕（覆盖层只是当前页的一层，不换页、不写文件）',
    inScene: '所在场景',
    jumpTitle: '切到元素所在的场景并选中它（只改运行时 DOM）',
    demoHint: '演示运行时由页面脚本控制：场景栏不可用',
    demoDisabled: '演示中',
    demoDisabledTitle: '演示运行时读不到页面 DOM，也不注入场景隐藏属性；页面脚本自己开关 <dialog>',
    screenTitle: '回到屏幕（关闭覆盖层）',
    axisTitle: '切换变体：只改预览里的运行时属性，不写页面文件',
    empty: '这一页没有变体或覆盖层',
  },
  immersive: {
    enter: '⤢ 沉浸',
    enterTitle: '进入沉浸工作区：页面铺满整块画布，元素树 / 组件 / 标注变成左侧工具条 + 右侧滑出面板',
    exit: '退出',
    exitTitle: '退出沉浸工作区（Esc）：回到四态摆放的编辑面，页面像素按比例内接',
    fullscreen: '全屏',
    fullscreenTitle: '把右栏切到宿主全屏（与右栏自己的全屏按钮同一动作）；宿主没这个能力时只做 tab 内铺满',
    fullscreenUnavailable: '宿主没提供全屏动作：沉浸只在 tab 内铺满。',
    panelClose: '收起工具面板',
    panelTitle: '工具面板',
    demo: '▶ 演示',
    demoTitle: '进入演示运行时：页面脚本真实执行，tab / 弹层 / 表单校验等本地交互与正式前端一致；元素树与标注暂时不可用',
    demoExit: '■ 退出演示',
    demoExitTitle: '回到标注运行时：页面脚本停止执行，恢复点选 / 元素树 / 旁注',
    demoBadge: '演示中',
    demoBadgeTitle: '演示运行时是隔离帧：父页面读不到页面 DOM，所以工具不可用；退出演示即恢复',
    demoNote: '不联网 · 功能模块为占位',
    demoBlocked: '工具不可用',
    annotateNote: '页面脚本不执行 · 切「演示」看交互',
    sizeHint: '沉浸态页面视口 = 画布尺寸：真 reflow，不内接、不整体缩放；声明比例只在非沉浸的四态摆放里生效。',
    sizeUnknown: '还没量到视口：页面渲染出来后这里会显示真实像素。',
    emptySelection: '在页面里点一个元素，再来这里写提示词。',
    focusHint: '选中一个元素后点「聚焦」只看它；双击元素树的一行也能聚焦。',
    focusNone: '还没有聚焦：先在页面或元素树里选一个元素。',
    scriptNote: '页面里的 <script> 只在演示运行时执行（标注运行时会被剥离）',
    backHome: '主页',
    pages: '页面',
    dirty: '未保存',
  },
}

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
  SKETCH_SIZE_STALE: '尺寸已被其他窗口 / AI 修改：重新载入后再保存（不会自动覆盖）。',
  SKETCH_TOO_LARGE: '页面或旁注超过上限：拆成更小的页面 / 精简提示词。',
}

/** 统一空操作（探针 / 降级路径用）。 */
function uiNoop() {}

registerErrorHints('sketches', SKETCH_ERROR_HINTS)
