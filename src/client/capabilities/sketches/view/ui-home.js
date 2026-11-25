/**
 * dsh-vibe-studio — client View：UI/UX **项目主页**（R-76 / 提案 0072）
 *
 * 右栏 tab 打开后的落点：**项目（= 当前会话的实际工作目录）· 全部前端设计页面 · 删除**。
 * v0.60.0 之前这里是「没选页面时的兜底清单」（`UiCanvasList`），页面 / 项目各有一个顶栏下拉；
 * 现在下拉全部退役，主页自己带项目头与动作，点卡片进页态、页态用「← 主页」回来。
 *
 * 本文件只画：项目头（名字 / 计数 / 刷新 / 新建页面）+ 卡片列表 + 空态 / 加载 / 读失败 + 页脚说明。
 * 取数、**确认态**（`confirmingId`）、删除协议与清单状态都在 viewmodel/use-ui-panel.js
 * （`askDelete` → `cancelDelete` / `deletePage`，带 `htmlDigest` 乐观并发）；本文件**零 hooks**，
 * 只按 ui 状态出 DOM（视图不认识 HTTP，也不自己攒状态）。
 * 「项目从哪来」在 viewmodel/use-ui-canvas.js（会话实际工作目录，不再读 `/projects`）。
 *
 * 删除是**两个动作**：先点卡片右侧「删除」（把它变成就地确认条），再点确认条里的「删除」才发请求——
 * 右栏窄，弹层会遮住「我刚点的是哪张卡」，所以确认就地展开（提案 0072 §5）。
 */

/** 把文本复制到剪贴板（浏览器环境；失败静默返回 false，不阻断画布）。 */
function uiCopyText(text) {
  const value = uiAsString(text)
  if (value === '') return Promise.resolve(false)
  if (typeof navigator === 'undefined' || navigator === null || navigator.clipboard === undefined) return Promise.resolve(false)
  try {
    return Promise.resolve(navigator.clipboard.writeText(value)).then(() => true).catch(() => false)
  } catch {
    return Promise.resolve(false)
  }
}

/** 「让 AI 新建一页」的指令文本（主页常驻动作；不自动创建文件）。 */
function uiNewPageInstructionOf(projectPath) {
  const base = uiAsString(projectPath)
  return [
    '请在项目 ' + (base === '' ? '' : base + '/') + UI_STORE_DIR + '/ 新建页面，按 ui-html/v1：',
    '1) 入口页命名 <entry>.html；该入口下的子页 / 状态页命名 <entry>--<sub>.html（例：workbench--todos.html）；',
    '2) 单文件：内联 <style>，不引外部 CSS / JS / 字体，图片用 data: URI；',
    '3) 语义 HTML + 真实 CSS 布局（不要坐标 / 绝对定位 hack）；',
    '4) 每个可标注元素加 data-vs-id（小写 kebab-case，全页唯一），容器可加 data-vs-hint；',
    '5) 交互写在页面自己的 <script> 里，但只做本地交互（tab / 弹层 / 菜单 / 校验）：不联网、不写数据、不用 localStorage；',
    '6) 新建后在 ' + UI_STORE_DIR + '/' + UI_INDEX_FILE + '（format: ' + UI_INDEX_FORMAT + '）的 parents 里登记「子页 id: 入口 id」；入口页不登记；',
    '7) 写完后告诉用户：在右栏 UI/UX 画布主页点「刷新」→ 点这一页 → 选中元素写提示词。',
  ].join('\n')
}

/** 主页项目头的计数文案（「N 个页面 · M 条待处理标注」）；清单未就绪时给空串。 */
function uiHomeMetaOf(list) {
  const source = uiIsObject(list) ? list : {}
  if (source.status !== 'ready') return ''
  const pages = Array.isArray(source.pages) ? source.pages : []
  let open = 0
  for (const page of pages) {
    const counts = uiIsObject(page?.annotations) ? page.annotations : {}
    open += Number.isInteger(counts.open) ? counts.open : 0
  }
  return String(pages.length) + ' 个页面 · ' + String(open) + ' 条待处理标注'
}

/**
 * 单张页面卡：**紧凑一行**——标题 + 子页 / 待处理数字计数 + 状态徽标；文件名与时间不进列表。
 * 平铺状态视图额外显示「父级 › 当前页」面包屑（R-93）。
 * @param {{ page: Record<string, any>, trail?: Array<{id: string, title: string}>, confirming?: boolean,
 *   deleting?: boolean, tree?: boolean, onOpen: Function, onAskDelete: Function, onCancelDelete: Function,
 *   onConfirmDelete: Function }} props
 */
function UiHomeCard(props) {
  const source = uiIsObject(props) ? props : {}
  const page = uiIsObject(source.page) ? source.page : {}
  const id = uiAsString(page.id)
  const title = uiAsString(page.title) !== '' ? uiAsString(page.title) : id
  const counts = uiIsObject(page.annotations) ? page.annotations : {}
  const openCount = Number.isInteger(counts.open) ? counts.open : 0
  const confirming = source.confirming === true
  const deleting = source.deleting === true
  // 层级色只给目录树；平铺状态视图没有「层级」语义，不套色（v0.85.1 / 画布标注 a-6）。
  const tree = source.tree === true
  const depth = Number.isInteger(source.depth) && source.depth > 0 ? source.depth : 0
  const childCount = Number.isInteger(source.childCount) && source.childCount > 0 ? source.childCount : 0
  const collapsed = source.collapsed === true
  const onToggle = typeof source.onToggle === 'function' ? source.onToggle : null
  const status = uiPageStatusOf(page)
  const statusBadge = h(UiStatusBadge, { status })
  const depthAttr = String(depth)
  // 紧凑条目：子页数 / 待处理标注只显示数字（> 0 才占位），含义交给 title / aria-label。
  const childNode = childCount === 0
    ? null
    : h('span', {
      className: 'vibe-ui-count vibe-ui-count-child',
      'data-vibe-ui-child-count': id,
      title: String(childCount) + ' 个子页',
      'aria-label': String(childCount) + ' 个子页',
    }, String(childCount))
  const openNode = openCount === 0
    ? null
    : h('span', {
      className: 'vibe-ui-count vibe-ui-count-open',
      'data-vibe-ui-page-open': 'true',
      title: String(openCount) + ' 条待处理标注',
      'aria-label': String(openCount) + ' 条待处理标注',
    }, String(openCount))
  // 页面比例（画布标注 a-7 / R-95 读面延伸）：放在标题与子页数之间；声明值原样显示，未声明用虚线「未声明」，
  // 含义交给 title / aria-label（打开页面后页态头另给视口像素与 BAD_RATIO 提示）。
  const ratio = uiIsObject(page.ratio) ? page.ratio : {}
  const ratioDeclared = ratio.declared === true
  const ratioRaw = uiAsString(ratio.raw)
  const ratioText = ratioDeclared && ratioRaw !== '' ? ratioRaw : UI_TEXT.ratio.undeclared
  const ratioNode = h('span', {
    className: 'vibe-ui-page-ratio',
    'data-vibe-ui-page-ratio': id,
    'data-declared': ratioDeclared ? 'true' : 'false',
    title: ratioDeclared ? UI_TEXT.ratio.homeTitle : UI_TEXT.ratio.undeclaredTitle,
    'aria-label': ratioDeclared ? UI_TEXT.ratio.homeAria + ratioText : UI_TEXT.ratio.homeAriaUndeclared,
  }, ratioText)
  // 场景计数（R-100）：同一份 HTML 里的变体取值 / 覆盖层数；0 / 0 不占位（普通页与 v0.92.0 一样）。
  const scene = uiIsObject(page.scene) ? page.scene : {}
  const variantCount = Number.isInteger(scene.variants) && scene.variants > 0 ? scene.variants : 0
  const overlayCount = Number.isInteger(scene.overlays) && scene.overlays > 0 ? scene.overlays : 0
  const sceneNode = variantCount === 0 && overlayCount === 0
    ? null
    : h('span', {
      className: 'vibe-ui-page-scene',
      'data-vibe-ui-page-scene': id,
      title: String(variantCount) + ' 个变体取值 · ' + String(overlayCount) + ' 个覆盖层（都写在同一份 HTML 里，不占页数）',
      'aria-label': '变体 ' + String(variantCount) + ' 个，覆盖层 ' + String(overlayCount) + ' 个',
    }, String(variantCount) + ' 态 · ' + String(overlayCount) + ' 层')
  const titleLine = h('span', { className: 'vibe-ui-card-title-line' },
    h('span', { className: 'vibe-ui-card-title' }, title),
    ratioNode,
    sceneNode,
    page.invalid === true ? h(Badge, { tone: 'warn' }, '结构问题') : null,
    childNode,
    openNode,
    statusBadge,
  )
  const trail = (Array.isArray(source.trail) ? source.trail : [])
    .filter((node) => uiIsObject(node) && uiAsString(node.id) !== '')
    .slice(0, 8)
  const crumbParts = []
  for (const node of trail) {
    const nodeId = uiAsString(node.id)
    const label = uiAsString(node.title) !== '' ? uiAsString(node.title) : nodeId
    crumbParts.push(h('span', { key: 'crumb-' + nodeId, className: 'vibe-ui-card-crumb-part' }, label))
    crumbParts.push(h('span', { key: 'crumb-sep-' + nodeId, className: 'vibe-ui-card-crumb-sep' }, '\u203a'))
  }
  const crumbNode = crumbParts.length === 0
    ? null
    : h('span', { className: 'vibe-ui-card-crumb', 'data-vibe-ui-card-crumb': id }, ...crumbParts)
  // 折叠箭头是独立按钮：点它只折叠分组，点卡身才打开入口页（R-92）。
  const toggleNode = childCount > 0 && onToggle !== null
    ? h('button', {
      type: 'button',
      className: 'vibe-ui-group-toggle',
      'data-vibe-ui-group-toggle': id,
      'aria-expanded': collapsed ? 'false' : 'true',
      title: collapsed ? '展开子页' : '折叠子页',
      onClick: () => onToggle(id),
    }, collapsed ? '\u25b8' : '\u25be')
    : null
  if (confirming) {
    return h('div', {
      className: 'vibe-ui-card',
      'data-vibe-ui-card': id,
      'data-vibe-ui-confirm': 'true',
      'data-vibe-ui-status': status,
      'data-depth': depthAttr,
      'data-vibe-ui-tree-card': tree ? '' : undefined,
    },
    h('div', { className: 'vibe-ui-card-main vibe-ui-card-main-static' },
      titleLine,
      crumbNode,
      childCount === 0
        ? null
        : h('span', { className: 'vibe-ui-card-confirm-note' },
          '删除后其 ' + String(childCount) + ' 个子页会变成一级页。'),
      h('span', { className: 'vibe-ui-card-confirm-text', 'data-vibe-ui-confirm-text': '' },
        deleting === true ? UI_TEXT.delete.deleting : UI_TEXT.delete.confirm),
    ),
    h('div', { className: 'vibe-ui-card-confirm-actions' },
      h('button', {
        type: 'button',
        className: 'vibe-ui-mini',
        'data-vibe-ui-confirm-cancel': id,
        disabled: deleting === true,
        onClick: () => (typeof source.onCancelDelete === 'function' ? source.onCancelDelete(id) : uiNoop()),
      }, UI_TEXT.delete.cancel),
      h('button', {
        type: 'button',
        className: 'vibe-ui-mini vibe-ui-danger',
        'data-vibe-ui-confirm-delete': id,
        title: UI_TEXT.delete.confirmTitle,
        disabled: deleting === true,
        // 真实请求只在这里发（第一次点「删除」只展开确认条，不写盘也不发请求）。
        onClick: () => (typeof source.onConfirmDelete === 'function' ? source.onConfirmDelete(id) : uiNoop()),
      }, deleting === true ? UI_TEXT.delete.deleting : UI_TEXT.delete.action),
    ),
    )
  }
  return h('div', {
    className: 'vibe-ui-card',
    'data-vibe-ui-card': id,
    'data-invalid': page.invalid === true ? 'true' : 'false',
    'data-vibe-ui-status': status,
    'data-depth': depthAttr,
    'data-vibe-ui-tree-card': tree ? '' : undefined,
  },
  toggleNode,
  h('button', {
    type: 'button',
    className: 'vibe-ui-card-main',
    'data-vibe-ui-page': id,
    onClick: () => (typeof source.onOpen === 'function' ? source.onOpen(id) : uiNoop()),
  },
  titleLine,
  crumbNode,
  ),
  h('button', {
    type: 'button',
    className: 'vibe-ui-card-del',
    'data-vibe-ui-card-delete': id,
    title: UI_TEXT.delete.title,
    'aria-label': '删除页面 ' + id,
    onClick: () => (typeof source.onAskDelete === 'function' ? source.onAskDelete(id) : uiNoop()),
  }, UI_TEXT.delete.action),
  )
}

/**
 * 主页主体（tab body 里的第一屏）：项目头 + 状态筛选 + 目录树 / 状态视图。
 * @param {{ ui: Record<string, any>, projectPath?: string, projectName?: string }} props
 */
function UiHome(props) {
  const source = uiIsObject(props) ? props : {}
  const ui = uiIsObject(source.ui) ? source.ui : null
  if (ui === null) return null
  const projectPath = uiAsString(source.projectPath)
  const projectName = uiAsString(source.projectName) !== '' ? source.projectName : '（没有项目）'
  const list = uiIsObject(ui.list) ? ui.list : { status: 'idle', pages: [], parents: {}, statuses: {}, indexError: null, error: null }
  const pages = list.status === 'ready' && Array.isArray(list.pages) ? list.pages : []
  const parents = uiIsObject(list.parents) ? list.parents : {}
  const filterValue = uiAsString(ui.statusFilter)
  const statusFilter = filterValue === UI_PAGE_STATUS_ALL || filterValue === UI_PAGE_STATUS_UNSET
    || UI_PAGE_STATUS_VALUES.includes(filterValue)
    ? filterValue
    : UI_PAGE_STATUS_ALL
  const statusView = statusFilter !== UI_PAGE_STATUS_ALL
  const statusCounts = uiIsObject(ui.statusCounts) ? ui.statusCounts : uiPageStatusCountsOf(pages)
  const statusPages = Array.isArray(ui.statusPages) ? ui.statusPages : uiPageStatusPagesOf(pages, statusFilter)
  const selectStatusFilter = typeof ui.selectStatusFilter === 'function' ? ui.selectStatusFilter : uiNoop
  // 目录树由 ViewModel 派生（已失效不进主树）；测试 / 旧调用没给时用同一份纯函数兜底。
  const mainPages = uiPageMainPagesOf(pages)
  const tree = uiIsObject(ui.pageTree) ? ui.pageTree : uiPageTreeOf(mainPages, parents)
  const collapsedGroups = uiIsObject(ui.collapsedGroups) ? ui.collapsedGroups : {}
  const rows = Array.isArray(ui.pageRows) ? ui.pageRows : uiPageRowsOf(tree, collapsedGroups)
  const indexError = uiIsObject(list.indexError) ? list.indexError : null
  const toggleGroup = typeof ui.toggleGroup === 'function' ? ui.toggleGroup : null
  // 确认态住在 ViewModel（`ui.confirmingId`）：View 只把「第二次点删除」转成 ui.deletePage。
  const confirmingId = uiAsString(ui.confirmingId)
  const deletingId = uiAsString(ui.deletingId)
  const askDelete = typeof ui.askDelete === 'function' ? ui.askDelete : uiNoop
  const cancelDelete = typeof ui.cancelDelete === 'function' ? ui.cancelDelete : uiNoop
  const confirmDelete = typeof ui.deletePage === 'function' ? ui.deletePage : uiNoop
  const notify = typeof ui.notify === 'function' ? ui.notify : uiNoop
  const copyInstruction = () => {
    uiCopyText(uiNewPageInstructionOf(projectPath)).then((copied) => {
      notify(copied === true ? 'ok' : 'error', copied === true ? UI_TEXT.home.copied : UI_TEXT.home.copyFailed)
    })
  }
  const backToTree = () => selectStatusFilter(UI_PAGE_STATUS_ALL)
  const warningNode = indexError === null
    ? null
    : h('div', { className: 'vibe-ui-index-warning', 'data-vibe-ui-index-warning': '' },
      h(Badge, { tone: 'warn' }, '目录'),
      h('span', null, indexError.message),
    )

  const head = h('div', { className: 'vibe-ui-home-head', 'data-vibe-ui-home-head': '' },
    h('div', { className: 'vibe-ui-home-project' },
      h('span', { className: 'vibe-ui-home-name', 'data-vibe-ui-project': '' }, projectName),
      h('span', { className: 'vibe-ui-home-meta', 'data-vibe-ui-home-meta': '' }, uiHomeMetaOf(list)),
    ),
    h('div', { className: 'vibe-ui-home-actions' },
      h('button', {
        type: 'button',
        className: 'vibe-ui-mini',
        'data-vibe-ui-refresh': '',
        title: UI_TEXT.home.refreshTitle,
        onClick: () => ui.reloadList(),
      }, UI_TEXT.home.refresh),
      projectPath === ''
        ? null
        : h('button', {
          type: 'button',
          className: 'vibe-ui-mini vibe-ui-new-page',
          'data-vibe-ui-new-page': '',
          title: UI_TEXT.home.newPageTitle,
          onClick: copyInstruction,
        }, UI_TEXT.home.newPage),
    ),
  )

  const filterNode = list.status === 'ready' && pages.length > 0 && projectPath !== ''
    ? h(UiStatusFilter, { counts: statusCounts, value: statusFilter, onSelect: selectStatusFilter })
    : null
  const viewHead = statusView && list.status === 'ready' && pages.length > 0
    ? h('div', { className: 'vibe-ui-status-view-head', 'data-vibe-ui-status-view': statusFilter },
      h('div', { className: 'vibe-ui-status-view-title' },
        h('span', { className: 'vibe-ui-status-kicker' }, UI_TEXT.home.statusView.kicker),
        h('strong', null,
          uiPageStatusFilterLabelOf(statusFilter) + ' ',
          h('span', { className: 'vibe-ui-status-view-count', 'data-vibe-ui-status-count': String(statusPages.length) }, String(statusPages.length) + ' 页'),
        ),
      ),
      h('button', {
        type: 'button',
        className: 'vibe-ui-mini',
        'data-vibe-ui-status-back': '',
        title: '回到目录树（与「全部」等价）',
        onClick: backToTree,
      }, UI_TEXT.home.statusView.back),
    )
    : null

  let body = null
  if (projectPath === '') {
    body = h('div', { className: 'vibe-ui-empty', 'data-vibe-ui-empty': 'no-project' }, UI_TEXT.emptyNoProject)
  } else if (list.status === 'loading' || list.status === 'idle') {
    body = h('p', { className: 'vibe-ui-hint', 'data-vibe-ui-list-loading': '' }, UI_TEXT.home.loading)
  } else if (list.status === 'error') {
    body = h(ErrorBox, { error: list.error, title: '读取页面清单失败', fallback: '读取页面清单失败' })
  } else if (pages.length === 0) {
    body = h('div', { className: 'vibe-ui-empty', 'data-vibe-ui-empty': 'no-pages' },
      h('p', null, UI_TEXT.emptyList),
      h('p', { className: 'vibe-ui-meta', 'data-vibe-ui-empty-path': '' }, projectPath + '/' + UI_STORE_DIR + '/<kebab>.html'),
      h('button', {
        type: 'button',
        className: 'vibe-ui-mini vibe-ui-new-page',
        'data-vibe-ui-copy-new': '',
        onClick: copyInstruction,
      }, UI_TEXT.home.copyInstruction),
    )
  } else if (statusView) {
    const flatRows = statusPages
    body = flatRows.length === 0
      ? h(UiStatusEmpty, { status: statusFilter, onBack: backToTree })
      : h('div', { className: 'vibe-ui-home-list', 'data-vibe-ui-home-list': '', 'data-vibe-ui-status-list': statusFilter },
        warningNode,
        flatRows.map((page) => h(UiHomeCard, {
          key: uiAsString(page?.id),
          page,
          trail: uiPageTrailOf(uiAsString(page?.id), pages, parents),
          depth: 0,
          childCount: 0,
          collapsed: false,
          onToggle: null,
          confirming: uiAsString(page?.id) === confirmingId,
          deleting: uiAsString(page?.id) === deletingId,
          onOpen: ui.openPage,
          onAskDelete: askDelete,
          onCancelDelete: cancelDelete,
          onConfirmDelete: confirmDelete,
        })),
      )
  } else if (mainPages.length === 0) {
    body = h('div', { className: 'vibe-ui-empty', 'data-vibe-ui-empty': 'all-obsolete' },
      h('p', null, '全部页面都是已失效：点「已失效」查看，或让 AI 在 ' + UI_INDEX_FILE + ' 里补状态。'),
      h('button', {
        type: 'button',
        className: 'vibe-ui-mini',
        'data-vibe-ui-status-show': '',
        onClick: () => selectStatusFilter('obsolete'),
      }, '查看已失效'),
    )
  } else {
    const cardRows = rows.length > 0
      ? rows
      : mainPages.map((page) => ({ id: uiAsString(page?.id), page, depth: 0, childCount: 0, collapsed: false }))
    body = h('div', { className: 'vibe-ui-home-list', 'data-vibe-ui-home-list': '' },
      warningNode,
      cardRows.map((row) => h(UiHomeCard, {
        key: uiAsString(row?.id),
        page: row?.page,
        depth: row?.depth,
        tree: true,
        childCount: row?.childCount,
        collapsed: row?.collapsed === true,
        onToggle: toggleGroup,
        confirming: uiAsString(row?.id) === confirmingId,
        deleting: uiAsString(row?.id) === deletingId,
        onOpen: ui.openPage,
        onAskDelete: askDelete,
        onCancelDelete: cancelDelete,
        onConfirmDelete: confirmDelete,
      })),
    )
  }

  return h('div', { className: 'vibe-ui-home', 'data-vibe-ui-home': '', 'data-vibe-ui-home-count': String(pages.length) },
    head,
    filterNode,
    viewHead,
    body,
  )
}
