/**
 * dsh-vibe-studio — client View：UI/UX 面板页壳（R-59 / 提案 0055 路径 A）
 *
 * 唯一入口组件（pages.js 注册）：清单 ↔ 单页两态。
 *   清单：项目内 `.vibe-studio/sketch/*.html`（只列 HTML，旧 ui-sketch JSON 不读不删）
 *   单页：元素树 | 只读 iframe 预览 | 检查器 + 组件库；顶栏保存只写旁注
 * 页壳只做排版与动作触发；数据 / 校验 / 并发协议在 viewmodel/use-ui-panel.js 与 model/。
 */

/** 把文本复制到剪贴板（浏览器环境；失败静默返回 false，不阻断面板）。 */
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
    '5) 写完后告诉用户：回 UI/UX 面板 → 刷新清单 → 打开这一页 → 选中元素写提示词。',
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

/** 清单里的单个页面卡片。 */
function UiPageCard(props) {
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
      h('span', null, String(Number.isInteger(counts.count) ? counts.count : 0) + ' 条标注'),
      page.invalid === true ? h(Badge, { tone: 'warn' }, '结构问题') : null,
    ),
  ),
  )
}

/** 页面清单视图。 */
function UiPageList(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const ui = uiIsObject(source.ui) ? source.ui : null
  if (ui === null) return null
  const projectPath = uiAsString(source.projectPath)
  if (projectPath === '') {
    return h('div', { className: 'vibe-ui-empty', 'data-vibe-ui-empty': 'no-project' }, UI_TEXT.emptyNoProject)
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
    pages.map((page) => h(UiPageCard, { key: page.id, page, onOpen: ui.openPage })),
  )
}

/** 顶栏：项目选择 + 页面选择 + 刷新。 */
function UiHead(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const ui = uiIsObject(source.ui) ? source.ui : null
  if (ui === null) return null
  const projects = Array.isArray(source.projects) ? source.projects : []
  const projectPath = uiAsString(source.projectPath)
  const pages = ui.list.status === 'ready' && Array.isArray(ui.list.pages) ? ui.list.pages : []
  return h('div', { className: 'vibe-ui-head', 'data-vibe-ui-head': '' },
    h('div', { className: 'vibe-ui-heading' },
      h('h2', { className: 'vibe-ui-title' }, UI_TEXT.title),
      h('p', { className: 'vibe-ui-subtitle' }, UI_TEXT.subtitle),
    ),
    h('div', { className: 'vibe-ui-head-actions' },
      h('select', {
        className: 'vibe-ui-select',
        'data-vibe-ui-project-select': '',
        value: projectPath,
        onChange: (event) => {
          const select = typeof source.onSelectProject === 'function' ? source.onSelectProject : uiNoop
          select(event?.target?.value ?? '')
        },
      },
      projects.length === 0 ? h('option', { value: '' }, '（没有项目）') : null,
      projects.map((project) => h('option', { key: uiAsString(project.path), value: uiAsString(project.path) },
        uiAsString(project.displayName) !== '' ? project.displayName : (uiAsString(project.dirName) || uiAsString(project.path)),
      )),
      ),
      pages.length > 0
        ? h('select', {
          className: 'vibe-ui-select',
          'data-vibe-ui-page-select': '',
          value: ui.pageId,
          onChange: (event) => ui.openPage(event?.target?.value ?? ''),
        },
        h('option', { value: '' }, '全部页面'),
        pages.map((page) => h('option', { key: page.id, value: page.id }, uiAsString(page.title) !== '' ? page.title : page.id)),
        )
        : null,
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        'data-vibe-ui-refresh': '',
        onClick: () => ui.reloadList(),
      }, '刷新清单'),
    ),
  )
}

/** 单页视图：工具栏 + 横幅 + 三栏 + 差异。 */
function UiPageView(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const ui = uiIsObject(source.ui) ? source.ui : null
  if (ui === null) return null
  const item = ui.item
  if (item === null || item === undefined) return null
  if (item.status === 'error') return h(ErrorBox, { error: item.error, title: '读取页面失败', fallback: '读取页面失败' })
  if (item.status !== 'ready') return h('p', { className: 'vibe-ui-hint' }, '正在读取页面…')

  const problems = Array.isArray(ui.problems) ? ui.problems : []
  const errors = problems.filter((problem) => problem.level === 'error')
  const dangling = Array.isArray(ui.dangling) ? ui.dangling : []
  const counts = uiIsObject(ui.counts) ? ui.counts : { count: 0, open: 0 }
  const pending = ui.pending
  const diff = ui.diff
  const pathOfPage = uiAsString(source.projectPath) + '/' + UI_STORE_DIR + '/' + ui.pageIdOfPage + '.html'

  return h(Fragment, null,
    h('div', { className: 'vibe-ui-toolbar', 'data-vibe-ui-toolbar': '' },
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        'data-vibe-ui-back': '',
        onClick: () => ui.closePage(),
      }, '返回清单'),
      h('span', { className: 'vibe-ui-toolbar-title', 'data-vibe-ui-page-title': ui.pageIdOfPage },
        uiAsString(ui.pageTitle) !== '' ? ui.pageTitle : ui.pageIdOfPage,
        h('code', null, ui.pageIdOfPage + '.html'),
      ),
      h(Badge, { tone: counts.open > 0 ? 'warn' : 'muted' }, String(counts.open) + ' / ' + String(counts.count) + ' 待处理'),
      ui.dirty === true ? h(Badge, { tone: 'warn' }, '未保存') : null,
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        'data-vibe-ui-check': '',
        onClick: () => ui.checkUpdates(),
      }, '检查更新'),
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        'data-vibe-ui-reload': '',
        onClick: () => ui.reloadPage(),
      }, '重新载入'),
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        'data-vibe-ui-copy-path': '',
        onClick: () => uiCopyText(pathOfPage),
      }, '复制路径'),
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        'data-vibe-ui-copy-annotations': '',
        onClick: () => uiCopyText(uiAnnotationsTextOf({
          items: ui.items,
          pathOfPage,
        })),
      }, '复制标注清单'),
      h('button', {
        type: 'button',
        className: buttonClass('primary'),
        'data-vibe-ui-save': '',
        disabled: ui.dirty !== true || ui.saving === true,
        onClick: () => ui.save(),
      }, ui.saving === true ? '保存中…' : '保存' + (ui.dirty === true ? '（' + String(counts.count) + '）' : '')),
    ),
    h('div', { className: 'vibe-ui-banners', 'data-vibe-ui-banners': '' },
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
      ui.item.annotationsError !== null && ui.item.annotationsError !== undefined
        ? h('div', { className: 'vibe-ui-banner', 'data-tone': 'error', 'data-vibe-ui-annotations-error': '' },
          h('span', null, '旁注文件有问题：' + uiAsString(ui.item.annotationsError.message) + '（不会整页失败；修好后点「重新载入」）'),
        )
        : null,
      ui.item.page.invalid !== null && ui.item.page.invalid !== undefined
        ? h('div', { className: 'vibe-ui-banner', 'data-tone': 'error', 'data-vibe-ui-page-invalid': '' },
          h('span', null, '页面结构问题：' + uiAsString(ui.item.page.invalid.message)),
        )
        : null,
      dangling.length > 0
        ? h('div', { className: 'vibe-ui-banner', 'data-tone': 'warn', 'data-vibe-ui-dangling': '' },
          h('span', null, String(dangling.length) + ' 条标注的目标元素已不在页面里（悬空）：原提示词保留在右栏，可重挂或删除。'),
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
    ),
    h('div', { className: 'vibe-ui-work', 'data-vibe-ui-work': '' },
      h('div', { className: 'vibe-ui-col', 'data-vibe-ui-col': 'tree' },
        h('div', { className: 'vibe-ui-colhead' }, h('strong', null, '元素树'), h('span', null, String(ui.tree === null ? 0 : ui.tree.rows.length) + ' 个元素')),
        h(UiTree, {
          rows: ui.tree === null ? [] : ui.tree.rows,
          selection: ui.selection,
          onSelect: ui.selectElement,
          onMissingId: () => ui.selectElement(''),
          onInsert: ui.insertComponent,
        }),
      ),
      h('div', { className: 'vibe-ui-col', 'data-vibe-ui-col': 'preview' },
        h('div', { className: 'vibe-ui-colhead' }, h('strong', null, '预览'), h('span', null, '只读 iframe · 不执行脚本')),
        h(UiPreview, {
          html: ui.html,
          selection: ui.selection,
          items: ui.items,
          onSelect: ui.selectElement,
          onTree: ui.onTreeBuilt,
          onInsert: ui.insertComponent,
        }),
      ),
      h('div', { className: 'vibe-ui-col', 'data-vibe-ui-col': 'inspector' },
        h('div', { className: 'vibe-ui-colhead' }, h('strong', null, '检查器'), h('span', null, '提示词 / 占位')),
        h(UiInspector, { ui }),
        h('div', { style: { padding: '0 10px 10px' } }, h(UiPalette, { onInsert: ui.insertComponent, selection: ui.selection })),
      ),
    ),
  )
}

/**
 * 面板页壳：清单 ↔ 单页；缺 host / 缺项目时降级（不白屏，INV-3）。
 * @param {{ ui: Record<string, any>, projects: Array, projectPath: string, onSelectProject?: Function }} props
 */
function UiPanel(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const ui = uiIsObject(source.ui) ? source.ui : null
  const projectPath = uiAsString(source.projectPath) || (ui === null ? '' : ui.projectPath)
  const projects = Array.isArray(source.projects) ? source.projects : []
  const view = ui === null ? 'unavailable' : ui.pageId === '' ? 'list' : 'page'
  return h('div', {
    className: 'vibe-root vibe-ui-root',
    'data-vibe-ui-panel': '',
    'data-vibe-ui-view': view,
  },
  ui === null
    ? h('div', { className: 'vibe-ui-empty', 'data-vibe-ui-empty': 'unavailable' },
      'UI/UX 面板不可用：插件 host 半身或注入服务缺失。确认本插件已装入当前 profile，并重启该 profile 的 GUI。')
    : h(Fragment, null,
      h(UiHead, { ui, projects, projectPath, onSelectProject: source.onSelectProject }),
      view === 'page' ? h(UiPageView, { ui, projectPath }) : h(UiPageList, { ui, projectPath }),
    ),
  )
}
