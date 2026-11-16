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
    '请在项目 ' + (base === '' ? '' : base + '/') + UI_STORE_DIR + '/<new-page>.html 新建一页，按 ui-html/v1：',
    '1) 单文件：内联 <style>，不引外部 CSS / JS / 字体，图片用 data: URI；',
    '2) 语义 HTML + 真实 CSS 布局（不要坐标 / 绝对定位 hack）；',
    '3) 每个可标注元素加 data-vs-id（小写 kebab-case，全页唯一），容器可加 data-vs-hint；',
    '4) 不写 <script>；状态页另存为 <name>--empty.html 等；',
    '5) 写完后告诉用户：在右栏 UI/UX 画布主页点「刷新」→ 点这一页 → 选中元素写提示词。',
  ].join('\n')
}

/** 主页项目头的计数文案（「N 个页面 · M 条待处理」）；清单未就绪时给空串。 */
function uiHomeMetaOf(list) {
  const source = uiIsObject(list) ? list : {}
  if (source.status !== 'ready') return ''
  const pages = Array.isArray(source.pages) ? source.pages : []
  let open = 0
  for (const page of pages) {
    const counts = uiIsObject(page?.annotations) ? page.annotations : {}
    open += Number.isInteger(counts.open) ? counts.open : 0
  }
  return String(pages.length) + ' 个页面 · ' + String(open) + ' 条待处理'
}

/** 清单里的时间：ISO → `MM-DD HH:mm`（拿不到就给空串，不猜）。 */
function uiShortTimeOf(value) {
  const iso = uiAsString(value)
  if (iso === '') return ''
  const match = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(iso)
  return match === null ? '' : match[2] + '-' + match[3] + ' ' + match[4] + ':' + match[5]
}

/**
 * 单张页面卡。
 * @param {{ page: Record<string, any>, confirming?: boolean, deleting?: boolean, onOpen: Function,
 *   onAskDelete: Function, onCancelDelete: Function, onConfirmDelete: Function }} props
 */
function UiHomeCard(props) {
  const source = uiIsObject(props) ? props : {}
  const page = uiIsObject(source.page) ? source.page : {}
  const id = uiAsString(page.id)
  const title = uiAsString(page.title) !== '' ? uiAsString(page.title) : id
  const counts = uiIsObject(page.annotations) ? page.annotations : {}
  const openCount = Number.isInteger(counts.open) ? counts.open : 0
  const time = uiShortTimeOf(page.updatedAt)
  const confirming = source.confirming === true
  const deleting = source.deleting === true
  const titleNode = h('span', { className: 'vibe-ui-card-title' }, title)
  const fileNode = h('span', { className: 'vibe-ui-card-file' }, id + '.html')
  if (confirming) {
    return h('div', {
      className: 'vibe-ui-card',
      'data-vibe-ui-card': id,
      'data-vibe-ui-confirm': 'true',
    },
    h('div', { className: 'vibe-ui-card-main vibe-ui-card-main-static' },
      titleNode,
      fileNode,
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
  },
  h('button', {
    type: 'button',
    className: 'vibe-ui-card-main',
    'data-vibe-ui-page': id,
    onClick: () => (typeof source.onOpen === 'function' ? source.onOpen(id) : uiNoop()),
  },
  titleNode,
  fileNode,
  page.invalid === true ? h(Badge, { tone: 'warn' }, '结构问题') : null,
  h('span', { className: 'vibe-ui-meta' },
    h('span', { 'data-vibe-ui-page-open': openCount > 0 ? 'true' : 'false' }, String(openCount) + ' 条待处理'),
    time === '' ? null : h('span', null, time),
  ),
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
 * 主页主体（tab body 里的第一屏）。
 * @param {{ ui: Record<string, any>, projectPath?: string, projectName?: string }} props
 */
function UiHome(props) {
  const source = uiIsObject(props) ? props : {}
  const ui = uiIsObject(source.ui) ? source.ui : null
  if (ui === null) return null
  const projectPath = uiAsString(source.projectPath)
  const projectName = uiAsString(source.projectName) !== '' ? source.projectName : '（没有项目）'
  const list = uiIsObject(ui.list) ? ui.list : { status: 'idle', pages: [], error: null }
  const pages = list.status === 'ready' && Array.isArray(list.pages) ? list.pages : []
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
  } else {
    body = h('div', { className: 'vibe-ui-home-list', 'data-vibe-ui-home-list': '' },
      pages.map((page) => h(UiHomeCard, {
        key: uiAsString(page.id),
        page,
        confirming: uiAsString(page.id) === confirmingId,
        deleting: uiAsString(page.id) === deletingId,
        onOpen: ui.openPage,
        onAskDelete: askDelete,
        onCancelDelete: cancelDelete,
        onConfirmDelete: confirmDelete,
      })),
    )
  }

  return h('div', { className: 'vibe-ui-home', 'data-vibe-ui-home': '', 'data-vibe-ui-home-count': String(pages.length) },
    head,
    body,
    h('p', { className: 'vibe-ui-home-foot', 'data-vibe-ui-home-foot': '' }, UI_TEXT.home.foot),
  )
}
