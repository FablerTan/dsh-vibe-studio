/**
 * dsh-vibe-studio — client View：示意图页壳 · CATALOG 段
 *
 * 清单视图：时间描述 / 列表行 / 导入对话框 / 项目行 / 草图目录。
 * 结构迁移批次 3 起从 `sketch-panel.js` 纯搬运而来（行为零变化）；段间靠同一 factory 作用域
 * （函数声明整体提升），不新增状态（拖拽共享 ref 仍由页壳创建并传下去）。
 */

/** 本地时间描述：坏值回落原串（不因为一个坏 updatedAt 让整行不可读）。 */
function sketchTimeText(value) {
  const text = asString(value)
  if (text === '') return '—'
  if (typeof Date === 'function') {
    const date = new Date(text)
    const time = typeof date.getTime === 'function' ? date.getTime() : Number.NaN
    if (!Number.isNaN(time)) {
      try {
        return date.toLocaleString()
      } catch {
        return text
      }
    }
  }
  return text
}

/** 清单行：title / id / 画面数 / updatedAt；坏文件标红「无法解析」。 */
function sketchListRowVNode(editor, summary) {
  const id = asString(summary.id)
  const bad = summary.invalid === true
  const screens = Number.isInteger(summary.screens) ? summary.screens : 0
  return h('button', {
    key: 'row-' + id,
    type: 'button',
    className: 'vibe-sk-catalog-row',
    'data-vibe-sk-list-id': id,
    'data-bad': bad ? 'true' : 'false',
    title: bad ? (asString(summary.invalidMessage) || '这份文件不是合法 JSON') : '打开 ' + id + '.json',
    onClick: () => editor.openSketch(id),
  },
    h('span', { className: 'vibe-sk-catalog-main' },
      h('span', { className: 'vibe-sk-catalog-title' }, asString(summary.title) || id),
      h('span', { className: 'vibe-sk-catalog-meta' },
        h('span', null, id + '.json'),
        h('span', null, String(screens) + ' 屏'),
        h('span', null, sketchTimeText(summary.updatedAt)),
      ),
    ),
    bad ? h('span', { className: 'vibe-sk-catalog-bad' }, '无法解析') : null,
  )
}

/** 导入 JSON 对话框（textarea + 载入；错误就地显示，不改页面上别的东西）。 */
function SketchImportDialog(props) {
  return h('div', { className: 'vibe-sk-mask', 'data-vibe-sk-import-dialog': '' },
    h('div', { className: 'vibe-sk-dialog' },
      h('h3', { className: 'vibe-sk-dialog-title' }, '导入 ui-sketch JSON'),
      h('p', { className: 'vibe-sk-dialog-body' },
        '粘贴 AI 产出的 ' + SKETCH_FORMAT + ' JSON；载入后**不会立即写盘** —— 只有点顶栏「保存」才会写项目内 ' + SKETCH_STORE_DIR + '/。'),
      h('textarea', {
        className: 'vibe-sk-textarea',
        style: { minHeight: '260px' },
        'data-vibe-sk-import-text': '',
        placeholder: '把 ui-sketch JSON 粘贴到这里…（也支持直接粘贴整份文件内容）',
        spellCheck: false,
        value: props.value,
        onChange: (event) => {
          const target = event !== null && event !== undefined ? event.target : null
          if (target !== null && target !== undefined) props.onChange(String(target.value))
        },
        onKeyDown: (event) => {
          if (event !== null && event !== undefined && event.key === 'Escape') props.onCancel()
        },
      }),
      props.error === '' ? null : h('div', { className: 'vibe-sk-field-error', 'data-vibe-sk-import-error': '' }, props.error),
      h('div', { className: 'vibe-sk-dialog-actions' },
        h('button', { type: 'button', className: buttonClass(), 'data-vibe-sk-import-cancel': '', onClick: props.onCancel }, '取消'),
        h('button', { type: 'button', className: buttonClass('primary'), 'data-vibe-sk-import-confirm': '', onClick: props.onConfirm }, '载入'),
      ),
    ),
  )
}

/** 项目行（还没选项目时）：点一行 = 选这个项目，之后进它的草图清单。 */
function sketchProjectRowVNode(project, onSelect) {
  const path = asString(project.path)
  const name = asString(project.displayName) || asString(project.dirName) || path
  return h('button', {
    key: 'project-' + path,
    type: 'button',
    className: 'vibe-sk-project-row',
    'data-vibe-sk-project': path,
    title: '打开 ' + path,
    onClick: () => onSelect(path),
  },
    h('span', { className: 'vibe-sk-project-main' },
      h('span', { className: 'vibe-sk-project-name' }, name),
      h('span', { className: 'vibe-sk-project-path' }, path),
    ),
    h('span', { className: 'vibe-sk-project-meta' }, asString(project.stateLabel)),
  )
}

/**
 * 清单视图（没有打开文档时）：页头带同一个「项目 · 草图」选中器，没选项目时先给项目列表。
 * 入口不再是「项目工作台 → 界面示意图」二级页（v0.37.0 / R-51 / 提案 0046）。
 */
function sketchCatalogVNode(editor, ui) {
  const projectPath = asString(ui.projectPath)
  const projectName = asString(ui.projectName) || projectPath
  const projects = Array.isArray(ui.projects) ? ui.projects : []
  const hasProject = projectPath !== ''
  const list = editor.list
  const sketches = Array.isArray(list.sketches) ? list.sketches : []
  const actions = []
  if (hasProject) {
    actions.push(
      h('button', { key: 'refresh', type: 'button', className: buttonClass(), 'data-vibe-sk-refresh': '', title: '重读项目内 ' + SKETCH_STORE_DIR + '/ 的清单', onClick: () => editor.reloadList() }, '刷新'),
      h('button', { key: 'new', type: 'button', className: buttonClass(), 'data-vibe-sk-new': '', title: '新建一份空白草图（只到内存；点保存才落盘）', onClick: () => editor.newSketch() }, '新建空白草图'),
      h('button', { key: 'import', type: 'button', className: buttonClass('primary'), 'data-vibe-sk-import': '', title: '粘贴 AI 产出的 ui-sketch JSON', onClick: ui.onImport }, '导入 JSON'),
    )
  }
  actions.push(
    h('button', { key: 'help', type: 'button', className: buttonClass(), 'data-vibe-sk-help': '', title: '组件帮助：每个组件的中文名与用处', onClick: ui.onHelp }, '帮助'),
  )

  const header = h('div', { className: 'vibe-head' },
    h('div', { className: 'vibe-heading' },
      h('h2', { className: 'vibe-title' }, SKETCH_TEXT.title),
      h('p', { className: 'vibe-subtitle' }, SKETCH_TEXT.subtitle),
      hasProject ? h('p', { className: 'vibe-meta' }, '项目：' + projectName + ' · ' + projectPath) : null,
    ),
    h('div', { className: 'vibe-actions' }, sketchSwitcherVNode(editor, projectName, ui), actions),
  )

  let body
  if (!hasProject) {
    if (projects.length === 0) {
      body = h('div', { className: 'vibe-empty', 'data-vibe-sk-no-project': '' },
        h('p', { className: 'vibe-empty-title' }, '先选一个项目'),
        h('p', { className: 'vibe-empty-body' },
          '界面示意图存在项目目录的 ' + SKETCH_STORE_DIR + '/ 下，所有读写都按项目路径走 host 路由；现在还没有可选的项目。'),
        typeof ui.onRefreshProjects === 'function'
          ? h('div', { className: 'vibe-empty-actions' },
            h('button', { type: 'button', className: buttonClass(), 'data-vibe-sk-refresh-projects': '', onClick: ui.onRefreshProjects }, '刷新项目清单'))
          : null,
      )
    } else {
      body = h('div', null,
        h('p', { className: 'vibe-sk-note', style: { marginBottom: '10px' } },
          '选一个项目：示意图从它的 ' + SKETCH_STORE_DIR + '/ 读取，保存也只写那里。'),
        h('div', { className: 'vibe-sk-projects', 'data-vibe-sk-projects': String(projects.length) },
          projects.map((project) => sketchProjectRowVNode(project, ui.onSelectProject)),
        ),
      )
    }
  } else if (list.status === 'loading' && sketches.length === 0) {
    body = h('div', { className: 'vibe-loading', role: 'status', 'aria-live': 'polite' }, '正在读取界面示意图…')
  } else if (list.error !== null && list.error !== undefined) {
    body = h('div', null,
      h(ErrorBox, { error: list.error, title: '读不到界面示意图清单', fallback: '读取界面示意图清单失败。' }),
      h('div', { className: 'vibe-footer' },
        h('button', { type: 'button', className: buttonClass('primary'), onClick: () => editor.reloadList() }, '重试'),
      ),
    )
  } else if (sketches.length === 0) {
    body = h('div', { className: 'vibe-empty', 'data-vibe-sk-empty': '' },
      h('p', { className: 'vibe-empty-title' }, '还没有界面示意图'),
      h('p', { className: 'vibe-empty-body' }, SKETCH_TEXT.empty),
      h('div', { className: 'vibe-empty-actions' },
        h('button', { type: 'button', className: buttonClass('primary'), 'data-vibe-sk-new': '', onClick: () => editor.newSketch() }, '新建空白草图'),
        h('button', { type: 'button', className: buttonClass(), 'data-vibe-sk-import': '', onClick: ui.onImport }, '导入 JSON'),
      ),
    )
  } else {
    body = h('div', null,
      h('ul', { className: 'vibe-sk-catalog', 'data-vibe-sk-catalog': String(sketches.length) },
        sketches.map((summary) => h('li', { key: 'li-' + asString(summary.id), style: { listStyle: 'none' } }, sketchListRowVNode(editor, summary))),
      ),
      h('p', { className: 'vibe-sk-note', style: { marginTop: '12px' } }, SKETCH_TEXT.saveHint),
    )
  }

  // 清单视图也可能承载「打开某份失败 / 正在打开」的反馈（doc 仍是 null，进不了编辑器页壳）
  const item = editor.item
  const openBanners = []
  if (isSketchObject(item.invalid)) {
    openBanners.push(h(ErrorBox, {
      key: 'open-invalid',
      error: { message: asString(item.invalid.message) || '这份文件不是合法 JSON。', code: 'SKETCH_INVALID' },
      title: '这份草图打不开',
      fallback: '坏 JSON / 结构不对。',
    }))
    openBanners.push(h('div', { key: 'open-invalid-hint', className: 'vibe-sk-banner', 'data-tone': 'warn', 'data-vibe-sk-invalid': '' },
      h('div', { className: 'vibe-sk-banner-main' },
        h('div', null, '这份文件不是合法 JSON / 结构不对：修好文件后点「刷新」重试，或把这份文件从项目里删掉。'),
      ),
    ))
  } else if (item.status === 'error' && item.error !== null && item.error !== undefined) {
    openBanners.push(h(ErrorBox, { key: 'open-error', error: item.error, title: '打开这份草图失败', fallback: '读取界面示意图失败。' }))
  } else if (item.status === 'loading') {
    openBanners.push(h('div', { key: 'opening', className: 'vibe-loading', role: 'status' }, '正在打开草图…'))
  }

  return h('div', { className: 'vibe-sk-view', 'data-vibe-sk-view': 'catalog' },
    header,
    h('div', { className: 'vibe-body' }, openBanners.length > 0 ? h('div', null, openBanners, body) : body),
  )
}
