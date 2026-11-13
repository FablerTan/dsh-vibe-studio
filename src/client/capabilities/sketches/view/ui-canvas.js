/**
 * dsh-vibe-studio — client View：右栏 UI/UX 画布（R-60 / 提案 0056）
 *
 * 一个 tab body，两种宽度（纯 CSS 按容器宽度自适应，判据见 theme.js）：
 *   窄（< 560px）：顶栏 → 预览 → 分段「元素 / 标注 / 组件」→ 内容 → 底部常驻「选中元素」
 *   宽（>= 560px）：顶栏 → 预览通栏 → 下方两列：左「元素树」｜右「选中元素 + 分段内容」
 * 预览 / 元素树 / 检查器 / 组件库都是既有子组件，本文件只做「壳 + 摆放 + 动作接线」。
 *
 * 状态与协议在 viewmodel/use-ui-panel.js（页面 / 旁注 / 两个 digest）与
 * viewmodel/use-ui-canvas.js（会话 cwd → 项目 + 上次页面记忆）；本文件不取数、不校验。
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

/** 「让 AI 新建一页」的指令文本（空态复制用；不自动创建文件）。 */
function uiNewPageInstructionOf(projectPath) {
  const base = uiAsString(projectPath)
  return [
    '请在项目 ' + (base === '' ? '' : base + '/') + UI_STORE_DIR + '/<new-page>.html 新建一页，按 ui-html/v1：',
    '1) 单文件：内联 <style>，不引外部 CSS / JS / 字体，图片用 data: URI；',
    '2) 语义 HTML + 真实 CSS 布局（不要坐标 / 绝对定位 hack）；',
    '3) 每个可标注元素加 data-vs-id（小写 kebab-case，全页唯一），容器可加 data-vs-hint；',
    '4) 不写 <script>；状态页另存为 <name>--empty.html 等；',
    '5) 写完后告诉用户：在右栏 UI/UX 画布里点「刷新」→ 选这一页 → 选中元素写提示词。',
  ].join('\n')
}

/** 旁注清单文本（贴给 AI 用）：只列 open 条目。 */
function uiAnnotationsTextOf(ui) {
  const page = uiIsObject(ui) ? ui : {}
  const items = (Array.isArray(page.items) ? page.items : []).filter((item) => item.status === UI_STATUS_OPEN)
  const lines = ['页面：' + page.pathOfPage, '', '待处理标注（' + String(items.length) + '）：']
  for (const item of items) {
    if (item.kind === UI_KIND_INSERT) {
      lines.push('- [占位] 在 @' + item.parent + ' 第 ' + String(item.index + 1) + ' 个元素前插入 ' + item.component + '：' + item.prompt)
      continue
    }
    lines.push('- [提示词] ' + item.target + '：' + item.prompt)
  }
  lines.push('', '要求：保持 data-vs-id 稳定；新元素补 data-vs-id；改完把对应条目的 status 改为 done。')
  return lines.join('\n')
}

/** 清单里的单个页面卡片（右栏窄，卡片就是一行）。 */
function UiCanvasPageCard(props) {
  const page = uiIsObject(props.page) ? props.page : {}
  const counts = uiIsObject(page.annotations) ? page.annotations : {}
  return h('button', {
    type: 'button',
    className: 'vibe-ui-card',
    'data-vibe-ui-page': uiAsString(page.id),
    'data-invalid': page.invalid === true ? 'true' : 'false',
    onClick: () => props.onOpen(uiAsString(page.id)),
  },
  h('span', { className: 'vibe-ui-card-main' },
    h('span', { className: 'vibe-ui-card-title' }, uiAsString(page.title) !== '' ? page.title : page.id),
    h('span', { className: 'vibe-ui-meta' },
      h('span', null, uiAsString(page.id) + '.html'),
      h('span', null, String(Number.isInteger(counts.open) ? counts.open : 0) + ' 条待处理'),
      page.invalid === true ? h(Badge, { tone: 'warn' }, '结构问题') : null,
    ),
  ),
  )
}

/**
 * 清单态 / 空态（没选页面时占满画布主体）。
 * @param {{ ui: Record<string, any>, canvas: Record<string, any> }} props
 */
function UiCanvasList(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const ui = uiIsObject(source.ui) ? source.ui : null
  const canvas = uiIsObject(source.canvas) ? source.canvas : null
  if (ui === null || canvas === null) return null
  const projectPath = uiAsString(canvas.projectPath)
  if (projectPath === '') {
    return h('div', { className: 'vibe-ui-empty', 'data-vibe-ui-empty': 'no-project' }, UI_TEXT.emptyNoProject)
  }
  if (canvas.managed === false) {
    return h('div', { className: 'vibe-ui-empty', 'data-vibe-ui-empty': 'unmanaged' }, UI_TEXT.emptyUnmanaged)
  }
  if (ui.list.status === 'loading') return h('p', { className: 'vibe-ui-hint', 'data-vibe-ui-list-loading': '' }, '正在读取页面清单…')
  if (ui.list.status === 'error') return h(ErrorBox, { error: ui.list.error, title: '读取页面清单失败', fallback: '读取页面清单失败' })
  const pages = Array.isArray(ui.list.pages) ? ui.list.pages : []
  if (pages.length === 0) {
    return h('div', { className: 'vibe-ui-empty', 'data-vibe-ui-empty': 'no-pages' },
      h('p', null, UI_TEXT.emptyList),
      h('p', { className: 'vibe-ui-meta' }, '路径：' + projectPath + '/' + UI_STORE_DIR + '/<kebab>.html'),
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        'data-vibe-ui-copy-new': '',
        onClick: () => uiCopyText(uiNewPageInstructionOf(projectPath)),
      }, '复制「让 AI 新建一页」的指令'),
    )
  }
  return h('div', { className: 'vibe-ui-list', 'data-vibe-ui-list': '' },
    pages.map((page) => h(UiCanvasPageCard, { key: page.id, page, onOpen: ui.openPage })),
  )
}

/** 顶栏：项目（会话 cwd 默认，可手选）· 页面 · 刷新 · 检查更新 · 保存。 */
function UiCanvasHead(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const ui = uiIsObject(source.ui) ? source.ui : null
  const canvas = uiIsObject(source.canvas) ? source.canvas : null
  if (ui === null || canvas === null) return null
  const pages = ui.list.status === 'ready' && Array.isArray(ui.list.pages) ? ui.list.pages : []
  const projects = Array.isArray(canvas.projects) ? canvas.projects : []
  const counts = uiIsObject(ui.counts) ? ui.counts : { count: 0, open: 0 }
  const inPage = ui.pageId !== ''
  return h('div', { className: 'vibe-ui-canvas-head', 'data-vibe-ui-head': '' },
    h('div', { className: 'vibe-ui-canvas-head-row' },
      projects.length > 0
        ? h('select', {
          className: 'vibe-ui-select',
          'data-vibe-ui-project-select': '',
          value: uiAsString(canvas.projectPath),
          title: '项目（默认跟随当前会话目录）',
          onChange: (event) => {
            const select = typeof canvas.selectProject === 'function' ? canvas.selectProject : uiNoop
            select(event?.target?.value ?? '')
          },
        },
        projects.map((project) => h('option', { key: uiAsString(project.path), value: uiAsString(project.path) },
          uiAsString(project.displayName) !== '' ? project.displayName : (uiAsString(project.dirName) || uiAsString(project.path)),
        )),
        )
        : h('span', { className: 'vibe-ui-canvas-project', 'data-vibe-ui-project': '' },
          uiAsString(canvas.projectName) !== '' ? canvas.projectName : '（没有项目）'),
      h('select', {
        className: 'vibe-ui-select',
        'data-vibe-ui-page-select': '',
        value: ui.pageId,
        title: '页面',
        onChange: (event) => ui.openPage(event?.target?.value ?? ''),
      },
      h('option', { value: '' }, pages.length === 0 ? '（没有页面）' : '全部页面'),
      pages.map((page) => h('option', { key: page.id, value: page.id }, uiAsString(page.title) !== '' ? page.title : page.id)),
      ),
      h('button', {
        type: 'button',
        className: 'vibe-ui-mini',
        'data-vibe-ui-refresh': '',
        title: '重读页面清单（AI 刚写的页面立刻可见）',
        onClick: () => ui.reloadList(),
      }, '刷新'),
      inPage
        ? h('button', {
          type: 'button',
          className: 'vibe-ui-mini',
          'data-vibe-ui-check': '',
          title: '读磁盘版本，变了先看差异',
          onClick: () => ui.checkUpdates(),
        }, '检查更新')
        : null,
      inPage
        ? h('button', {
          type: 'button',
          className: 'vibe-ui-mini',
          'data-vibe-ui-reload': '',
          title: '丢弃本地草稿，按磁盘版本重读',
          onClick: () => ui.reloadPage(),
        }, '重新载入')
        : null,
      h('button', {
        type: 'button',
        className: buttonClass('primary'),
        'data-vibe-ui-save': '',
        disabled: ui.dirty !== true || ui.saving === true,
        title: '只写 .annotations.json（页面 HTML 永不写）',
        onClick: () => ui.save(),
      }, ui.saving === true ? '保存中…' : '保存' + (counts.open > 0 ? '（' + String(counts.open) + '）' : '')),
    ),
    ui.dirty === true
      ? h('div', { className: 'vibe-ui-canvas-dirty', 'data-vibe-ui-dirty': '' }, '有未保存的标注（只写 .annotations.json）')
      : null,
  )
}

/** 横幅区：消息 / 待应用版本 / 旁注错误 / 页面结构问题 / 悬空 / 页面问题 / 差异。 */
function UiCanvasBanners(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const ui = uiIsObject(source.ui) ? source.ui : null
  if (ui === null) return null
  const problems = Array.isArray(ui.problems) ? ui.problems : []
  const errors = problems.filter((problem) => problem.level === 'error')
  const dangling = Array.isArray(ui.dangling) ? ui.dangling : []
  const pending = ui.pending
  const diff = ui.diff
  const item = ui.item
  const hasAny = (ui.message !== null && ui.message !== undefined)
    || (pending !== null && pending !== undefined)
    || (item !== null && item !== undefined && item.status === 'ready' && item.annotationsError !== null && item.annotationsError !== undefined)
    || (item !== null && item !== undefined && item.status === 'ready' && item.page.invalid !== null && item.page.invalid !== undefined)
    || dangling.length > 0 || problems.length > 0 || (diff !== null && diff !== undefined)
  if (!hasAny) return null
  return h('div', { className: 'vibe-ui-banners', 'data-vibe-ui-banners': '' },
    ui.message !== null && ui.message !== undefined
      ? h('div', { className: 'vibe-ui-banner', 'data-tone': uiAsString(ui.message.tone) || 'ok', 'data-vibe-ui-message': '' },
        h('span', null, uiAsString(ui.message.text)),
        h('button', { type: 'button', className: 'vibe-ui-mini', onClick: () => ui.clearMessage() }, '知道了'),
      )
      : null,
    pending !== null && pending !== undefined
      ? h('div', { className: 'vibe-ui-banner', 'data-tone': 'warn', 'data-vibe-ui-pending': '' },
        h('span', null, '磁盘上的页面已更新（AI / 外部改动）。本地草稿不会被自动覆盖：看差异后点「重新载入」应用新版本。'),
        h('div', { className: 'vibe-ui-banner-actions' },
          h('button', { type: 'button', className: 'vibe-ui-mini', 'data-vibe-ui-show-diff': '', onClick: () => ui.checkUpdates() }, '看差异'),
          h('button', { type: 'button', className: 'vibe-ui-mini', 'data-vibe-ui-apply-pending': '', onClick: () => ui.applyPending() }, '重新载入（丢弃本地草稿）'),
        ),
      )
      : null,
    item !== null && item !== undefined && item.status === 'ready' && item.annotationsError !== null && item.annotationsError !== undefined
      ? h('div', { className: 'vibe-ui-banner', 'data-tone': 'error', 'data-vibe-ui-annotations-error': '' },
        h('span', null, '旁注文件有问题：' + uiAsString(item.annotationsError.message) + '（不会整页失败；修好后点「重新载入」）'),
      )
      : null,
    item !== null && item !== undefined && item.status === 'ready' && item.page.invalid !== null && item.page.invalid !== undefined
      ? h('div', { className: 'vibe-ui-banner', 'data-tone': 'error', 'data-vibe-ui-page-invalid': '' },
        h('span', null, '页面结构问题：' + uiAsString(item.page.invalid.message)),
      )
      : null,
    dangling.length > 0
      ? h('div', { className: 'vibe-ui-banner', 'data-tone': 'warn', 'data-vibe-ui-dangling': '' },
        h('span', null, String(dangling.length) + ' 条标注的目标元素已不在页面里（悬空）：原提示词保留，可重挂或删除。'),
      )
      : null,
    problems.length > 0
      ? h('div', { className: 'vibe-ui-problems', 'data-vibe-ui-problems': '', 'data-has-error': errors.length > 0 ? 'true' : 'false' },
        problems.map((problem, index) => h('span', {
          key: 'problem-' + String(index),
          className: 'vibe-ui-problem',
          'data-level': problem.level,
        }, (problem.level === 'error' ? '错误：' : '提示：') + problem.message)),
      )
      : null,
    diff !== null && diff !== undefined
      ? h('div', { className: 'vibe-ui-diff', 'data-vibe-ui-diff': '' },
        h('div', { className: 'vibe-ui-meta' }, '新增 ' + String(diff.summary.add) + ' 行 · 删除 ' + String(diff.summary.del) + ' 行'),
        diff.rows.map((row, index) => h('div', {
          key: 'diff-' + String(index),
          className: 'vibe-ui-diff-row',
          'data-kind': row.kind,
        }, (row.kind === 'add' ? '+ ' : row.kind === 'del' ? '- ' : '  ') + row.text)),
      )
      : null,
  )
}

/** 分段按钮（元素 / 标注 / 组件）。 */
function UiCanvasSegments(props) {
  const segment = uiAsString(props.segment)
  const counts = uiIsObject(props.counts) ? props.counts : { count: 0, open: 0 }
  const options = [
    { id: 'tree', label: UI_TEXT.segments.tree, badge: 0 },
    { id: 'annotations', label: UI_TEXT.segments.annotations, badge: counts.count },
    { id: 'palette', label: UI_TEXT.segments.palette, badge: 0 },
  ]
  return h('div', { className: 'vibe-ui-segments', 'data-vibe-ui-segments': '' },
    options.map((option) => h('button', {
      key: option.id,
      type: 'button',
      className: 'vibe-ui-seg',
      'data-vibe-ui-segment': option.id,
      'data-active': segment === option.id ? 'true' : 'false',
      'aria-selected': segment === option.id ? 'true' : 'false',
      onClick: () => props.onSelect(option.id),
    }, option.label + (option.badge > 0 ? ' ' + String(option.badge) : ''))),
  )
}

/**
 * 右栏画布主体（页 / tab body；项目与页面由 props 里的会话上下文驱动）。
 * @param {{ sessionId?: string, sessions?: any, fetchProjects?: Function, fetchImpl?: Function, useTabInfo?: Function }} props
 */
function UiCanvas(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const canvas = useUiCanvasProject({
    sessionId: source.sessionId,
    sessions: source.sessions,
    fetchProjects: source.fetchProjects,
  })
  const ui = useUiPanel({ projectPath: canvas.projectPath, fetchImpl: source.fetchImpl })
  useUiCanvasPageMemory(canvas.projectPath, ui)
  const [segment, setSegment] = useState('tree')

  const view = ui.pageId === '' ? 'list' : 'page'
  const counts = uiIsObject(ui.counts) ? ui.counts : { count: 0, open: 0 }
  const rows = ui.tree === null || ui.tree === undefined ? [] : ui.tree.rows

  return h('div', {
    className: 'vibe-ui-canvas',
    'data-vibe-ui-canvas': '',
    'data-vibe-ui-view': view,
    'data-segment': segment,
    'data-dirty': ui.dirty === true ? 'true' : 'false',
  },
  h(UiCanvasHead, { ui, canvas }),
  h(UiCanvasBanners, { ui }),
  view === 'list'
    ? h(UiCanvasList, { ui, canvas })
    : h('div', { className: 'vibe-ui-stage', 'data-vibe-ui-stage': '' },
      h('div', { className: 'vibe-ui-stage-preview', 'data-vibe-ui-preview-col': '' },
        h(UiPreview, {
          html: ui.html,
          selection: ui.selection,
          items: ui.items,
          onSelect: ui.selectElement,
          onTree: ui.onTreeBuilt,
          onInsert: ui.insertComponent,
        }),
      ),
      h('div', { className: 'vibe-ui-stage-below', 'data-vibe-ui-below': '' },
        h(UiCanvasSegments, { segment, counts, onSelect: setSegment }),
        h('div', { className: 'vibe-ui-tree-pane', 'data-vibe-ui-pane': 'tree' },
          h('div', { className: 'vibe-ui-pane-head' },
            h('strong', null, '元素树'),
            h('span', null, String(rows.length) + ' 个元素'),
          ),
          h(UiTree, {
            rows,
            selection: ui.selection,
            onSelect: ui.selectElement,
            onMissingId: () => ui.selectElement(''),
            onInsert: ui.insertComponent,
          }),
        ),
        h('div', { className: 'vibe-ui-side-pane', 'data-vibe-ui-side': '' },
          h('div', { className: 'vibe-ui-pane', 'data-vibe-ui-pane': 'annotations' },
            h(UiAnnotationList, { ui }),
          ),
          h('div', { className: 'vibe-ui-pane', 'data-vibe-ui-pane': 'palette' },
            h(UiPalette, { onInsert: ui.insertComponent, selection: ui.selection }),
          ),
          h('div', { className: 'vibe-ui-selection-card', 'data-vibe-ui-selection-card': '' },
            h(UiSelectionEditor, { ui }),
          ),
        ),
      ),
    ),
  )
}

/**
 * 清单态 / 空态（没选页面时占满画布主体）。
 * @param {{ ui: Record<string, any>, canvas: Record<string, any> }} props
 */
function UiCanvasList(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const ui = uiIsObject(source.ui) ? source.ui : null
  const canvas = uiIsObject(source.canvas) ? source.canvas : null
  if (ui === null || canvas === null) return null
  const projectPath = uiAsString(canvas.projectPath)
  if (projectPath === '') {
    return h('div', { className: 'vibe-ui-empty', 'data-vibe-ui-empty': 'no-project' }, UI_TEXT.emptyNoProject)
  }
  if (canvas.managed === false) {
    return h('div', { className: 'vibe-ui-empty', 'data-vibe-ui-empty': 'unmanaged' }, UI_TEXT.emptyUnmanaged)
  }
  if (ui.list.status === 'loading') return h('p', { className: 'vibe-ui-hint', 'data-vibe-ui-list-loading': '' }, '正在读取页面清单…')
  if (ui.list.status === 'error') return h(ErrorBox, { error: ui.list.error, title: '读取页面清单失败', fallback: '读取页面清单失败' })
  const pages = Array.isArray(ui.list.pages) ? ui.list.pages : []
  if (pages.length === 0) {
    return h('div', { className: 'vibe-ui-empty', 'data-vibe-ui-empty': 'no-pages' },
      h('p', null, UI_TEXT.emptyList),
      h('p', { className: 'vibe-ui-meta' }, '路径：' + projectPath + '/' + UI_STORE_DIR + '/<kebab>.html'),
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        'data-vibe-ui-copy-new': '',
        onClick: () => uiCopyText(uiNewPageInstructionOf(projectPath)),
      }, '复制「让 AI 新建一页」的指令'),
    )
  }
  return h('div', { className: 'vibe-ui-list', 'data-vibe-ui-list': '' },
    pages.map((page) => h(UiCanvasPageCard, { key: page.id, page, onOpen: ui.openPage })),
  )
}

/** 顶栏：项目（会话 cwd 默认，可手选）· 页面 · 刷新 · 检查更新 · 保存。 */
function UiCanvasHead(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const ui = uiIsObject(source.ui) ? source.ui : null
  const canvas = uiIsObject(source.canvas) ? source.canvas : null
  if (ui === null || canvas === null) return null
  const pages = ui.list.status === 'ready' && Array.isArray(ui.list.pages) ? ui.list.pages : []
  const projects = Array.isArray(canvas.projects) ? canvas.projects : []
  const counts = uiIsObject(ui.counts) ? ui.counts : { count: 0, open: 0 }
  const inPage = ui.pageId !== ''
  return h('div', { className: 'vibe-ui-canvas-head', 'data-vibe-ui-head': '' },
    h('div', { className: 'vibe-ui-canvas-head-row' },
      projects.length > 0
        ? h('select', {
          className: 'vibe-ui-select',
          'data-vibe-ui-project-select': '',
          value: uiAsString(canvas.projectPath),
          title: '项目（默认跟随当前会话目录）',
          onChange: (event) => {
            const select = typeof canvas.selectProject === 'function' ? canvas.selectProject : uiNoop
            select(event?.target?.value ?? '')
          },
        },
        projects.map((project) => h('option', { key: uiAsString(project.path), value: uiAsString(project.path) },
          uiAsString(project.displayName) !== '' ? project.displayName : (uiAsString(project.dirName) || uiAsString(project.path)),
        )),
        )
        : h('span', { className: 'vibe-ui-canvas-project', 'data-vibe-ui-project': '' },
          uiAsString(canvas.projectName) !== '' ? canvas.projectName : '（没有项目）'),
      h('select', {
        className: 'vibe-ui-select',
        'data-vibe-ui-page-select': '',
        value: ui.pageId,
        title: '页面',
        onChange: (event) => ui.openPage(event?.target?.value ?? ''),
      },
      h('option', { value: '' }, pages.length === 0 ? '（没有页面）' : '全部页面'),
      pages.map((page) => h('option', { key: page.id, value: page.id }, uiAsString(page.title) !== '' ? page.title : page.id)),
      ),
      h('button', {
        type: 'button',
        className: 'vibe-ui-mini',
        'data-vibe-ui-refresh': '',
        title: '重读页面清单（AI 刚写的页面立刻可见）',
        onClick: () => ui.reloadList(),
      }, '刷新'),
      inPage
        ? h('button', {
          type: 'button',
          className: 'vibe-ui-mini',
          'data-vibe-ui-check': '',
          title: '读磁盘版本，变了先看差异',
          onClick: () => ui.checkUpdates(),
        }, '检查更新')
        : null,
      inPage
        ? h('button', {
          type: 'button',
          className: 'vibe-ui-mini',
          'data-vibe-ui-reload': '',
          title: '丢弃本地草稿，按磁盘版本重读',
          onClick: () => ui.reloadPage(),
        }, '重新载入')
        : null,
      h('button', {
        type: 'button',
        className: buttonClass('primary'),
        'data-vibe-ui-save': '',
        disabled: ui.dirty !== true || ui.saving === true,
        title: '只写 .annotations.json（页面 HTML 永不写）',
        onClick: () => ui.save(),
      }, ui.saving === true ? '保存中…' : '保存' + (counts.open > 0 ? '（' + String(counts.open) + '）' : '')),
    ),
    ui.dirty === true
      ? h('div', { className: 'vibe-ui-canvas-dirty', 'data-vibe-ui-dirty': '' }, '有未保存的标注（只写 .annotations.json）')
      : null,
  )
}

/** 横幅区：消息 / 待应用版本 / 旁注错误 / 页面结构问题 / 悬空 / 页面问题 / 差异。 */
function UiCanvasBanners(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const ui = uiIsObject(source.ui) ? source.ui : null
  if (ui === null) return null
  const problems = Array.isArray(ui.problems) ? ui.problems : []
  const errors = problems.filter((problem) => problem.level === 'error')
  const dangling = Array.isArray(ui.dangling) ? ui.dangling : []
  const pending = ui.pending
  const diff = ui.diff
  const item = ui.item
  const hasAny = (ui.message !== null && ui.message !== undefined)
    || (pending !== null && pending !== undefined)
    || (item !== null && item !== undefined && item.status === 'ready' && item.annotationsError !== null && item.annotationsError !== undefined)
    || (item !== null && item !== undefined && item.status === 'ready' && item.page.invalid !== null && item.page.invalid !== undefined)
    || dangling.length > 0 || problems.length > 0 || (diff !== null && diff !== undefined)
  if (!hasAny) return null
  return h('div', { className: 'vibe-ui-banners', 'data-vibe-ui-banners': '' },
    ui.message !== null && ui.message !== undefined
      ? h('div', { className: 'vibe-ui-banner', 'data-tone': uiAsString(ui.message.tone) || 'ok', 'data-vibe-ui-message': '' },
        h('span', null, uiAsString(ui.message.text)),
        h('button', { type: 'button', className: 'vibe-ui-mini', onClick: () => ui.clearMessage() }, '知道了'),
      )
      : null,
    pending !== null && pending !== undefined
      ? h('div', { className: 'vibe-ui-banner', 'data-tone': 'warn', 'data-vibe-ui-pending': '' },
        h('span', null, '磁盘上的页面已更新（AI / 外部改动）。本地草稿不会被自动覆盖：看差异后点「重新载入」应用新版本。'),
        h('div', { className: 'vibe-ui-banner-actions' },
          h('button', { type: 'button', className: 'vibe-ui-mini', 'data-vibe-ui-show-diff': '', onClick: () => ui.checkUpdates() }, '看差异'),
          h('button', { type: 'button', className: 'vibe-ui-mini', 'data-vibe-ui-apply-pending': '', onClick: () => ui.applyPending() }, '重新载入（丢弃本地草稿）'),
        ),
      )
      : null,
    item !== null && item !== undefined && item.status === 'ready' && item.annotationsError !== null && item.annotationsError !== undefined
      ? h('div', { className: 'vibe-ui-banner', 'data-tone': 'error', 'data-vibe-ui-annotations-error': '' },
        h('span', null, '旁注文件有问题：' + uiAsString(item.annotationsError.message) + '（不会整页失败；修好后点「重新载入」）'),
      )
      : null,
    item !== null && item !== undefined && item.status === 'ready' && item.page.invalid !== null && item.page.invalid !== undefined
      ? h('div', { className: 'vibe-ui-banner', 'data-tone': 'error', 'data-vibe-ui-page-invalid': '' },
        h('span', null, '页面结构问题：' + uiAsString(item.page.invalid.message)),
      )
      : null,
    dangling.length > 0
      ? h('div', { className: 'vibe-ui-banner', 'data-tone': 'warn', 'data-vibe-ui-dangling': '' },
        h('span', null, String(dangling.length) + ' 条标注的目标元素已不在页面里（悬空）：原提示词保留，可重挂或删除。'),
      )
      : null,
    problems.length > 0
      ? h('div', { className: 'vibe-ui-problems', 'data-vibe-ui-problems': '', 'data-has-error': errors.length > 0 ? 'true' : 'false' },
        problems.map((problem, index) => h('span', {
          key: 'problem-' + String(index),
          className: 'vibe-ui-problem',
          'data-level': problem.level,
        }, (problem.level === 'error' ? '错误：' : '提示：') + problem.message)),
      )
      : null,
    diff !== null && diff !== undefined
      ? h('div', { className: 'vibe-ui-diff', 'data-vibe-ui-diff': '' },
        h('div', { className: 'vibe-ui-meta' }, '新增 ' + String(diff.summary.add) + ' 行 · 删除 ' + String(diff.summary.del) + ' 行'),
        diff.rows.map((row, index) => h('div', {
          key: 'diff-' + String(index),
          className: 'vibe-ui-diff-row',
          'data-kind': row.kind,
        }, (row.kind === 'add' ? '+ ' : row.kind === 'del' ? '- ' : '  ') + row.text)),
      )
      : null,
  )
}

/** 分段按钮（元素 / 标注 / 组件）。 */
function UiCanvasSegments(props) {
  const segment = uiAsString(props.segment)
  const counts = uiIsObject(props.counts) ? props.counts : { count: 0, open: 0 }
  const options = [
    { id: 'tree', label: UI_TEXT.segments.tree, badge: 0 },
    { id: 'annotations', label: UI_TEXT.segments.annotations, badge: counts.count },
    { id: 'palette', label: UI_TEXT.segments.palette, badge: 0 },
  ]
  return h('div', { className: 'vibe-ui-segments', 'data-vibe-ui-segments': '' },
    options.map((option) => h('button', {
      key: option.id,
      type: 'button',
      className: 'vibe-ui-seg',
      'data-vibe-ui-segment': option.id,
      'data-active': segment === option.id ? 'true' : 'false',
      'aria-selected': segment === option.id ? 'true' : 'false',
      onClick: () => props.onSelect(option.id),
    }, option.label + (option.badge > 0 ? ' ' + String(option.badge) : ''))),
  )
}

/**
 * 右栏画布主体（页 / tab body；项目与页面由 props 里的会话上下文驱动）。
 * @param {{ sessionId?: string, sessions?: any, fetchProjects?: Function, fetchImpl?: Function, useTabInfo?: Function }} props
 */
function UiCanvas(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const canvas = useUiCanvasProject({
    sessionId: source.sessionId,
    sessions: source.sessions,
    fetchProjects: source.fetchProjects,
  })
  const ui = useUiPanel({ projectPath: canvas.projectPath, fetchImpl: source.fetchImpl })
  useUiCanvasPageMemory(canvas.projectPath, ui)
  const [segment, setSegment] = useState('tree')

  const view = ui.pageId === '' ? 'list' : 'page'
  const counts = uiIsObject(ui.counts) ? ui.counts : { count: 0, open: 0 }
  const rows = ui.tree === null || ui.tree === undefined ? [] : ui.tree.rows

  return h('div', {
    className: 'vibe-ui-canvas',
    'data-vibe-ui-canvas': '',
    'data-vibe-ui-view': view,
    'data-segment': segment,
    'data-dirty': ui.dirty === true ? 'true' : 'false',
  },
  h(UiCanvasHead, { ui, canvas }),
  h(UiCanvasBanners, { ui }),
  view === 'list'
    ? h(UiCanvasList, { ui, canvas })
    : h('div', { className: 'vibe-ui-stage', 'data-vibe-ui-stage': '' },
      h('div', { className: 'vibe-ui-stage-preview', 'data-vibe-ui-preview-col': '' },
        h(UiPreview, {
          html: ui.html,
          selection: ui.selection,
          items: ui.items,
          onSelect: ui.selectElement,
          onTree: ui.onTreeBuilt,
          onInsert: ui.insertComponent,
        }),
      ),
      h('div', { className: 'vibe-ui-stage-below', 'data-vibe-ui-below': '' },
        h('div', { className: 'vibe-ui-stage-panes', 'data-vibe-ui-panes': '' },
          h(UiCanvasSegments, { segment, counts, onSelect: setSegment }),
          h('div', { className: 'vibe-ui-pane', 'data-vibe-ui-pane': 'tree' },
            h('div', { className: 'vibe-ui-pane-head' },
              h('strong', null, '元素树'),
              h('span', null, String(rows.length) + ' 个元素'),
            ),
            h(UiTree, {
              rows,
              selection: ui.selection,
              onSelect: ui.selectElement,
              onMissingId: () => ui.selectElement(''),
              onInsert: ui.insertComponent,
            }),
          ),
          h('div', { className: 'vibe-ui-pane', 'data-vibe-ui-pane': 'annotations' },
            h(UiAnnotationList, { ui }),
          ),
          h('div', { className: 'vibe-ui-pane', 'data-vibe-ui-pane': 'palette' },
            h(UiPalette, { onInsert: ui.insertComponent, selection: ui.selection }),
          ),
        ),
        h('div', { className: 'vibe-ui-stage-side', 'data-vibe-ui-side': '' },
          h(UiSelectionEditor, { ui }),
        ),
      ),
    ),
  )
}
