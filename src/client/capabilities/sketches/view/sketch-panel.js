/**
 * dsh-vibe-studio — sketches 能力 View：页壳（清单 ↔ 编辑器 ↔ 预览）
 *
 * 唯一入口组件（`pages.js` 注册的示意图页渲染它），props 由组合根决定：
 *   `SketchPanel({ editor, projectName, projectPath, projects, onSelectProject, onRefreshProjects })`
 * - `editor` = useSketchEditor() 的返回值（可能 undefined → 降级提示，不白屏）；
 * - 项目上下文（v0.37.0 / R-51）：面板自己持有当前项目，选中器负责换项目 / 换草图（不再回工作台）。
 *
 * 页壳自己只做「排版 + 组织」：清单视图 / 顶栏 / 横幅 / 三栏 / 问题面板 / 导入对话框；
 * 画布、组件库、画面栏、检查器分别在 sketch-canvas / sketch-palette / sketch-screens / sketch-inspector。
 * 拖拽会话的共享 ref（调色板 ↔ 画布）由这里 `useRef` 创建并传下去。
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

/** 下拉里的分隔线（菜单小组之间）。 */
function sketchMenuSeparator(key) {
  return h('div', { key, className: 'vibe-sk-menu-sep', role: 'separator' })
}

/** 下拉里的一行按钮：attrs 里的数据属性 / disabled / title 由调用方给（key 另传，避免和属性混在一起）。 */
function sketchMenuItem(key, attrs, children, onClick) {
  const props = { key, type: 'button', className: 'vibe-sk-menu-item', onClick }
  for (const name of Object.keys(attrs)) props[name] = attrs[name]
  return h('button', props, children)
}

/** 下拉菜单外壳：挂在 .vibe-sk-menuhost 里绝对定位；点菜单内部不让事件冒到「点外面就收起」的监听上。 */
function sketchMenuVNode(name, children) {
  return h('div', {
    className: 'vibe-sk-menu',
    role: 'menu',
    'aria-label': name === SKETCH_TOP_MENU_SKETCH ? '切换草图' : '更多操作',
    'data-vibe-sk-menu': name,
    onClick: (event) => {
      if (event !== null && event !== undefined && typeof event.stopPropagation === 'function') event.stopPropagation()
    },
  }, children)
}

/** 切换器标签主行（无文档时只有项目；有文档时「项目 · 草图标题」）。 */
function sketchSwitcherLabelOf(editor, projectName) {
  const doc = editor.document
  if (doc === null) return asString(projectName) === '' ? '选择项目' : asString(projectName)
  const title = asString(doc.title) || asString(doc.name) || '未命名示意图'
  return asString(projectName) === '' ? title : asString(projectName) + ' · ' + title
}

/**
 * 切换器按钮（v0.37.0 / R-51 / 提案 0046）：编辑器顶栏与清单页头共用同一个入口。
 * 点开 = 打开下拉 + **重读清单**（AI 刚写的草图立刻可见，不必回清单点刷新）。
 */
function sketchSwitcherVNode(editor, projectName, ui) {
  const open = editor.topMenu === SKETCH_TOP_MENU_SKETCH
  const doc = editor.document
  const screens = doc !== null && Array.isArray(doc.screens) ? doc.screens.length : 0
  const sketches = Array.isArray(editor.list.sketches) ? editor.list.sketches : []
  const subtitle = doc === null
    ? String(sketches.length) + ' 份草图' + (asString(ui.projectPath) === '' ? ' · 先选项目' : '')
    : SKETCH_FORMAT + ' · ' + String(screens) + ' 屏 · ' + (editor.dirty === true ? '未保存' : '已保存')
  return h('div', { className: 'vibe-sk-menuhost vibe-sk-menuhost--switcher' },
    h('button', {
      type: 'button',
      className: 'vibe-sk-switcher',
      'data-vibe-sk-switcher': '',
      'data-active': open ? 'true' : 'false',
      'aria-haspopup': 'menu',
      'aria-expanded': open ? 'true' : 'false',
      title: '换项目 / 换草图 / 新建 / 回清单（打开即重读清单）',
      onClick: () => {
        const willOpen = editor.topMenu !== SKETCH_TOP_MENU_SKETCH
        editor.setTopMenu(SKETCH_TOP_MENU_SKETCH)
        if (willOpen) editor.reloadList()
      },
    },
      h('span', { className: 'vibe-sk-switcher-title' },
        h('span', { className: 'vibe-sk-switcher-name' }, sketchSwitcherLabelOf(editor, projectName)),
        h('span', { className: 'vibe-sk-switcher-caret', 'aria-hidden': 'true' }, '▾'),
      ),
      h('span', { className: 'vibe-sk-switcher-sub' },
        doc === null
          ? h('span', null, subtitle)
          : h('span', { key: 'format' }, SKETCH_FORMAT),
        doc === null ? null : h('span', { key: 'screens' }, String(screens) + ' 屏'),
        doc === null
          ? null
          : (editor.dirty === true
            ? h('span', { key: 'dirty', className: 'vibe-sk-unsaved', 'data-vibe-sk-unsaved': '' }, '未保存')
            : h('span', { key: 'saved' }, '已保存')),
      ),
    ),
    open ? sketchSwitcherMenuVNode(editor, projectName, ui) : null,
  )
}

/** 未保存时的就地确认块：先问一句再丢草稿（R-51 / 提案 0046）。 */
function sketchSwitchConfirmVNode(editor, ui) {
  const pending = editor.pendingSwitch
  if (pending === null || pending === undefined) return null
  const isProject = pending.kind === SKETCH_SWITCH_KIND_PROJECT
  return h('div', { key: 'confirm', className: 'vibe-sk-menu-confirm', 'data-vibe-sk-switch-confirm': '' },
    h('div', { key: 'title', className: 'vibe-sk-menu-confirm-title' }, '有未保存的修改'),
    h('div', { key: 'body', className: 'vibe-sk-menu-confirm-body' },
      isProject ? '换项目会丢掉当前草稿里未保存的修改。' : '换草图会丢掉当前草稿里未保存的修改。'),
    h('div', { key: 'actions', className: 'vibe-sk-menu-confirm-actions' },
      h('button', { key: 'cancel', type: 'button', className: 'vibe-sk-btn', 'data-vibe-sk-switch-cancel': '', onClick: () => editor.clearPendingSwitch() }, '取消'),
      h('button', { key: 'accept', type: 'button', className: 'vibe-sk-btn vibe-sk-btn--primary', 'data-vibe-sk-switch-accept': '', onClick: () => ui.onConfirmSwitch(pending) }, '仍然切换'),
    ),
  )
}

/**
 * 切换器下拉（R-49 起；v0.37.0 / 提案 0046 起两级）：上半「项目」、下半「本项目 · 示意图」，
 * 底部新建 / 回清单。换项目或换草图都直接在这里完成，不用退回清单页再进来一次。
 */
function sketchSwitcherMenuVNode(editor, projectName, ui) {
  const doc = editor.document
  const currentId = asString(editor.item !== null && editor.item !== undefined ? editor.item.id : '')
    || asString(doc !== null ? doc.name : '')
  const projectPath = asString(ui.projectPath)
  const projects = Array.isArray(ui.projects) ? ui.projects : []
  const sketches = Array.isArray(editor.list.sketches) ? editor.list.sketches : []
  const rows = []
  const confirm = sketchSwitchConfirmVNode(editor, ui)
  if (confirm !== null) rows.push(confirm)

  rows.push(h('div', { key: 'project-caption', className: 'vibe-sk-menu-caption' }, '项目'))
  if (projects.length === 0) {
    rows.push(h('div', { key: 'project-none', className: 'vibe-sk-menu-note' }, '还没有可用的项目：先去「工作台」创建 / 纳管一个'))
  }
  for (const project of projects) {
    const path = asString(project.path)
    if (path === '') continue
    const isCurrent = path === projectPath
    const name = asString(project.displayName) || asString(project.dirName) || path
    rows.push(sketchMenuItem('project-' + path, {
      'data-vibe-sk-menu-item': 'project:' + path,
      'data-active': isCurrent ? 'true' : 'false',
      'aria-current': isCurrent ? 'true' : 'false',
      title: isCurrent ? '当前项目' : '切换到 ' + path,
    }, [
      h('span', { key: 'label', className: 'vibe-sk-menu-label' }, name),
      h('span', { key: 'meta', className: 'vibe-sk-menu-meta' }, isCurrent ? '当前' : asString(project.stateLabel)),
    ], () => {
      if (isCurrent) {
        editor.setTopMenu('')
        return
      }
      ui.onSelectProject(path)
    }))
  }

  rows.push(sketchMenuSeparator('sep-projects'))
  rows.push(h('div', { key: 'caption', className: 'vibe-sk-menu-caption' },
    asString(projectName) === '' ? '本项目 · 示意图' : asString(projectName) + ' · 示意图'))
  if (sketches.length === 0) {
    rows.push(h('div', { key: 'none', className: 'vibe-sk-menu-note' }, projectPath === '' ? '先选一个项目' : '这个项目还没有示意图：下面新建一份'))
  }
  for (const summary of sketches) {
    const id = asString(summary.id)
    if (id === '') continue
    const screens = Number.isInteger(summary.screens) ? summary.screens : 0
    const isCurrent = id === currentId
    rows.push(sketchMenuItem('sketch-' + id, {
      'data-vibe-sk-menu-item': 'sketch:' + id,
      'data-active': isCurrent ? 'true' : 'false',
      'aria-current': isCurrent ? 'true' : 'false',
      title: isCurrent ? '正在编辑这一份' : '切换到 ' + id + '.json（未保存的修改会先问一句）',
    }, [
      h('span', { key: 'label', className: 'vibe-sk-menu-label' }, asString(summary.title) || (id + '.json')),
      h('span', { key: 'meta', className: 'vibe-sk-menu-meta' }, isCurrent ? '当前' : String(screens) + ' 屏'),
    ], () => {
      if (isCurrent) {
        editor.setTopMenu('')
        return
      }
      ui.onSelectSketch(id)
    }))
  }
  rows.push(sketchMenuSeparator('sep-actions'))
  rows.push(sketchMenuItem('new', { 'data-vibe-sk-menu-item': 'new' }, '＋ 新建示意图', () => {
    editor.setTopMenu('')
    editor.newSketch()
  }))
  rows.push(sketchMenuItem('catalog', { 'data-vibe-sk-menu-item': 'catalog' }, '全部示意图（回清单）', () => {
    editor.setTopMenu('')
    editor.closeSketch()
  }))
  return sketchMenuVNode(SKETCH_TOP_MENU_SKETCH, rows)
}

/** 「⋯」更多菜单（R-49）：撤销 / 重做 / 检查更新 / 导出 JSON / 复制压缩树 / 帮助。 */
function sketchMoreMenuVNode(editor, onHelp) {
  const busy = editor.saveState.busy === true
  return sketchMenuVNode(SKETCH_TOP_MENU_MORE, [
    sketchMenuItem('undo', { 'data-vibe-sk-undo': '', disabled: editor.canUndo !== true }, '撤销', () => {
      editor.setTopMenu('')
      editor.undo()
    }),
    sketchMenuItem('redo', { 'data-vibe-sk-redo': '', disabled: editor.canRedo !== true }, '重做', () => {
      editor.setTopMenu('')
      editor.redo()
    }),
    sketchMenuItem('check', {
      'data-vibe-sk-check': '',
      disabled: editor.checking === true || busy,
    }, editor.checking === true ? '检查中…' : '检查更新', () => {
      editor.setTopMenu('')
      editor.checkExternal()
    }),
    sketchMenuSeparator('sep-tools'),
    sketchMenuItem('export', { 'data-vibe-sk-export-json': '' }, '导出 JSON', () => {
      editor.setTopMenu('')
      editor.exportJson()
    }),
    sketchMenuItem('tree', { 'data-vibe-sk-copy-tree': '' }, '复制压缩树（给 AI）', () => {
      editor.setTopMenu('')
      editor.copyTree()
    }),
    sketchMenuItem('help', { 'data-vibe-sk-help': '', title: '组件帮助：每个组件的中文名与用处' }, '组件帮助', () => {
      editor.setTopMenu('')
      onHelp()
    }),
  ])
}

/**
 * 顶栏（R-49 / 提案 0044 起；v0.37.0 / R-51 起切换器升级为「项目 · 草图」两级）：
 * 左切换器，右四个动作 —— 复制位置 / 保存 / 预览 / ⋯。
 * 撤销 / 重做 / 检查更新 / 导出 / 复制树 / 帮助收进「⋯」，顶栏不再折行挤画布。
 */
function sketchTopBarVNode(editor, projectName, ui) {
  const previewing = editor.mode === SKETCH_MODE_PREVIEW
  const moreOpen = editor.topMenu === SKETCH_TOP_MENU_MORE

  return h('div', { className: 'vibe-sk-topbar', 'data-vibe-sk-topbar': '' },
    sketchSwitcherVNode(editor, projectName, ui),
    h('div', { className: 'vibe-sk-toolbar' },
      h('button', {
        key: 'copy',
        type: 'button',
        className: 'vibe-sk-btn',
        'data-vibe-sk-copy-location': '',
        title: '复制这份草图的文件位置（' + SKETCH_STORE_DIR + '/<id>.json）：贴进 DSH 会话，AI 就能直接打开 / 修改它',
        onClick: () => editor.copyLocation(),
      }, '复制'),
      h('button', {
        key: 'save',
        type: 'button',
        className: 'vibe-sk-btn vibe-sk-btn--primary',
        'data-vibe-sk-save': '',
        disabled: editor.saveState.busy === true,
        title: '写项目内 ' + SKETCH_STORE_DIR + '/<name>.json（带 baseDigest，过期会被 host 挡住）',
        onClick: () => editor.save(),
      }, editor.saveState.busy === true ? '保存中…' : '保存'),
      h('button', {
        key: 'mode',
        type: 'button',
        className: 'vibe-sk-btn',
        'data-vibe-sk-mode-toggle': '',
        'data-active': previewing ? 'true' : 'false',
        'aria-pressed': previewing ? 'true' : 'false',
        title: '在编辑 / 预览之间切换：预览下点按钮真的会跳屏、会切插槽内容，Esc 退回上一层',
        onClick: () => editor.switchMode(previewing ? SKETCH_MODE_EDIT : SKETCH_MODE_PREVIEW),
      }, previewing ? '退出预览' : '预览'),
      h('div', { key: 'more-host', className: 'vibe-sk-menuhost' },
        h('button', {
          type: 'button',
          className: 'vibe-sk-btn vibe-sk-btn--icon',
          'data-vibe-sk-more': '',
          'data-active': moreOpen ? 'true' : 'false',
          'aria-haspopup': 'menu',
          'aria-expanded': moreOpen ? 'true' : 'false',
          title: '更多：撤销 / 重做 / 检查更新 / 导出 JSON / 复制压缩树 / 帮助',
          onClick: () => editor.setTopMenu(SKETCH_TOP_MENU_MORE),
        }, '⋯'),
        moreOpen ? sketchMoreMenuVNode(editor, ui.onHelp) : null,
      ),
    ),
  )
}

/** 横幅（按优先级从上到下：保存错误 / 保存冲突 / 外差 / 坏文件）。操作提示不在这里，见编辑器底部的浮动 toast。 */
function sketchBannersVNode(editor) {
  const nodes = []
  const saveError = editor.saveState.error
  if (saveError !== null && saveError !== undefined) {
    nodes.push(h(ErrorBox, { key: 'save-error', error: saveError, title: '保存失败', fallback: '保存界面示意图失败。' }))
  }
  const stale = editor.saveState.stale
  if (stale !== null && stale !== undefined) {
    nodes.push(h('div', { key: 'stale', className: 'vibe-sk-banner', 'data-tone': 'warn', 'data-vibe-sk-stale': '' },
      h('div', { className: 'vibe-sk-banner-main' },
        h('div', { className: 'vibe-sk-banner-title' }, '磁盘上的草图已被 AI / 别人更新，未覆盖'),
        h('div', null, asString(stale.message) || '保存时发现 baseDigest 已过期：host 挡住了覆盖，先确认磁盘内容。'),
      ),
      h('div', { className: 'vibe-sk-banner-actions' },
        h('button', { type: 'button', className: 'vibe-sk-btn', onClick: () => editor.checkExternal() }, '看差异'),
        h('button', { type: 'button', className: 'vibe-sk-btn', onClick: () => editor.openSketch(asString(editor.item.id)) }, '重新载入'),
        h('button', { type: 'button', className: 'vibe-sk-btn', onClick: () => editor.keepLocal() }, '保留本地'),
      ),
    ))
  }
  const external = editor.external
  if (external !== null && external !== undefined) {
    const diffRows = sketchDiffRows(external.diff).slice(0, 8)
    const invalid = isSketchObject(external.invalid) ? asString(external.invalid.message) : ''
    const buttons = []
    if (external.incoming !== null && external.incoming !== undefined) {
      buttons.push(h('button', { key: 'load', type: 'button', className: 'vibe-sk-btn', 'data-vibe-sk-load-external': '', onClick: () => editor.loadExternal() }, '重新载入'))
    }
    buttons.push(h('button', { key: 'keep', type: 'button', className: 'vibe-sk-btn', onClick: () => editor.keepLocal() }, '保留本地'))
    buttons.push(h('button', { key: 'rebase', type: 'button', className: 'vibe-sk-btn', onClick: () => editor.rebaseDigest() }, '用我的覆盖'))
    nodes.push(h('div', { key: 'external', className: 'vibe-sk-banner', 'data-tone': 'info', 'data-vibe-sk-external': '' },
      h('div', { className: 'vibe-sk-banner-main' },
        h('div', { className: 'vibe-sk-banner-title' }, 'AI 已更新该草图'),
        h('div', null, invalid !== '' ? ('磁盘内容不是合法 JSON：' + invalid) : sketchDiffSummary(external.diff)),
        diffRows.length === 0 ? null : h('ul', { className: 'vibe-sk-diff', 'data-vibe-sk-diff': String(diffRows.length) },
          diffRows.map((row, index) => h('li', { key: 'diff-' + String(index), className: 'vibe-sk-diff-row' }, asString(row.text))),
        ),
      ),
      h('div', { className: 'vibe-sk-banner-actions' }, buttons),
    ))
  }
  const item = editor.item
  if (isSketchObject(item.invalid)) {
    nodes.push(h(ErrorBox, {
      key: 'item-invalid',
      error: { message: asString(item.invalid.message) || '这份文件不是合法 JSON。', code: 'SKETCH_INVALID' },
      title: '这份草图读不出来',
      fallback: '坏 JSON / 结构不对。',
    }))
    nodes.push(h('div', { key: 'item-invalid-hint', className: 'vibe-sk-banner', 'data-tone': 'warn', 'data-vibe-sk-invalid': '' },
      h('div', { className: 'vibe-sk-banner-main' },
        h('div', null, '这份文件不是合法 JSON / 结构不对：修好文件后点「检查更新」或「重新载入」，或回清单删掉它。'),
      ),
    ))
  } else if (item.status === 'error' && item.error !== null && item.error !== undefined) {
    nodes.push(h(ErrorBox, { key: 'item-error', error: item.error, title: '这份草图读不出来', fallback: '读取界面示意图失败。' }))
  }
  return nodes.length === 0 ? null : h('div', { className: 'vibe-sk-banners' }, nodes)
}

/** 工作条：编辑态 = 当前屏 + 选中路径；预览态 = 层栈面包屑（点某层 = trimLayers）。 */
function sketchWorkbarVNode(editor) {
  const doc = editor.document
  const crumbs = []
  if (editor.mode === SKETCH_MODE_PREVIEW) {
    const layers = editor.layers
    layers.forEach((id, index) => {
      if (index > 0) crumbs.push(h('span', { key: 'sep-' + String(index), className: 'vibe-sk-sec-hint' }, '›'))
      const screen = doc !== null ? sketchScreenOf(doc, id) : null
      crumbs.push(h('button', {
        key: 'layer-' + String(index) + '-' + id,
        type: 'button',
        className: 'vibe-sk-crumb',
        'data-vibe-sk-layer': id,
        'data-active': index === layers.length - 1 ? 'true' : 'false',
        title: '回到这一层（之后的层会被裁掉）',
        onClick: () => editor.trimLayers(index + 1),
      }, screen !== null ? (asString(screen.title) || asString(screen.id)) : id))
    })
  } else {
    const screen = sketchActiveScreenOf(editor)
    crumbs.push(h('span', {
      key: 'current',
      className: 'vibe-sk-crumb',
      'data-active': 'true',
    }, screen !== null ? (asString(screen.type) + ' · ' + (asString(screen.title) || asString(screen.id))) : '（无画面）'))
    if (editor.selection !== null && editor.selection !== undefined) {
      crumbs.push(h('span', { key: 'sel', className: 'vibe-sk-sec-hint' },
        '› ' + asString(editor.selection.screenId) + '/' + asString(editor.selection.elId)))
    }
  }
  const hint = editor.mode === SKETCH_MODE_PREVIEW
    ? '预览：点带 click / submit 动作的元素会弹层或跳转；Esc 或点遮罩关层'
    : '拖元素改顺序 / 换容器；拖右边缘改尺寸档位（吸附）；点选后右栏改语义'
  return h('div', { className: 'vibe-sk-workbar', 'data-vibe-sk-workbar': '' },
    h('div', { className: 'vibe-sk-crumbs' }, crumbs),
    h('span', { className: 'vibe-sk-workhint' }, hint),
  )
}

/** 问题面板：stats + 全部 errors / warnings；`screens[i]` 类错误可点跳到对应画面。 */
function sketchIssuesVNode(editor) {
  const doc = editor.document
  const issues = editor.issues
  const stats = issues.stats
  const reachable = Array.isArray(stats.reachable) ? stats.reachable : []
  const orphan = Array.isArray(stats.orphan) ? stats.orphan : []
  const statsText = String(stats.screens || 0) + ' 屏 / ' + String(stats.elements || 0) + ' 元素 / '
    + String(stats.actions || 0) + ' 动作 · 可达 ' + String(reachable.length) + ' 屏'
    + (orphan.length > 0 ? ' · 孤立 ' + orphan.join(', ') : '')
  const nodes = [h('div', { key: 'stats', className: 'vibe-sk-issue-stats', 'data-vibe-sk-issue-stats': '' }, statsText)]

  const jumpToScreen = (where) => {
    if (doc === null) return
    const match = /^screens\[(\d+)\]/.exec(asString(where))
    if (match === null) return
    const screens = Array.isArray(doc.screens) ? doc.screens : []
    const screen = screens[Number(match[1])]
    if (!isSketchObject(screen) || asString(screen.id) === '') return
    if (editor.mode === SKETCH_MODE_PREVIEW) editor.switchMode(SKETCH_MODE_EDIT)
    editor.selectScreen(asString(screen.id))
  }

  const errorNodes = issues.errors.map((entry, index) => {
    const where = asString(entry !== null && entry !== undefined ? entry.where : '')
    const clickable = /^screens\[\d+\]/.test(where)
    const props = {
      key: 'err-' + String(index),
      type: 'button',
      className: 'vibe-sk-issue vibe-sk-issue--error',
      'data-vibe-sk-issue': 'error',
      'data-clickable': clickable ? 'true' : 'false',
      title: clickable ? '跳到这个画面' : '',
    }
    if (clickable) props.onClick = () => jumpToScreen(where)
    return h('button', props, '✘ ' + where + ': ' + asString(entry !== null && entry !== undefined ? entry.message : ''))
  })
  const warningNodes = issues.warnings.map((entry, index) => {
    const where = asString(entry !== null && entry !== undefined ? entry.where : '')
    const clickable = /^screens\[\d+\]/.test(where)
    const props = {
      key: 'warn-' + String(index),
      type: 'button',
      className: 'vibe-sk-issue vibe-sk-issue--warning',
      'data-vibe-sk-issue': 'warning',
      'data-clickable': clickable ? 'true' : 'false',
      title: clickable ? '跳到这个画面' : '',
    }
    if (clickable) props.onClick = () => jumpToScreen(where)
    return h('button', props, '⚠ ' + where + ': ' + asString(entry !== null && entry !== undefined ? entry.message : ''))
  })

  for (const node of errorNodes) nodes.push(node)
  for (const node of warningNodes) nodes.push(node)
  if (issues.errors.length === 0 && issues.warnings.length === 0) {
    nodes.push(h('div', { key: 'ok', className: 'vibe-sk-issue vibe-sk-issue-ok', 'data-vibe-sk-issues-ok': '' }, '✔ 没有发现问题'))
  }
  return h('div', { className: 'vibe-sk-issues', 'data-vibe-sk-issues': '' }, nodes)
}

/**
 * 左栏：页签条（画面 / 元素树 / 组件库）+ 当前页签的内容（R-48 / 提案 0043）。
 * 同一时刻只渲染一组（条件渲染，不做 CSS 显隐——隐藏面板会让拖拽测量读到 0 尺寸）；
 * 页签带计数徽标，降低「内容藏在页签后」的迷失感；页签状态在编辑会话里（use-sketch-editor）。
 */
function sketchLeftRailVNode(editor, dragRef) {
  const data = sketchLeftRailData(editor)
  const active = asString(editor.activeLeftTab) || SKETCH_LEFT_TAB_SCREENS
  const counts = { screens: data.screens.length, tree: data.treeRows.length }
  const tabs = h('div', { className: 'vibe-sk-tabs', 'data-vibe-sk-left-tabs': '', role: 'tablist' },
    SKETCH_LEFT_TABS.map((tab) => h('button', {
      key: tab.id,
      type: 'button',
      role: 'tab',
      className: 'vibe-sk-tab',
      'data-vibe-sk-left-tab': tab.id,
      'data-active': tab.id === active ? 'true' : 'false',
      'aria-selected': tab.id === active ? 'true' : 'false',
      onClick: () => editor.setLeftTab(tab.id),
    },
      h('span', { className: 'vibe-sk-tab-name' }, tab.name),
      Object.prototype.hasOwnProperty.call(counts, tab.id) && counts[tab.id] > 0
        ? h('span', { className: 'vibe-sk-tab-count', 'data-vibe-sk-tab-count': tab.id }, String(counts[tab.id]))
        : null,
    )))

  let body
  if (active === SKETCH_LEFT_TAB_TREE) {
    body = h(SketchLayerTree, { editor })
  } else if (active === SKETCH_LEFT_TAB_LIBRARY) {
    body = h('div', { className: 'vibe-sk-sec', 'data-vibe-sk-palette-section': '' },
      h(SketchPalette, { editor, dragRef }),
      h('div', { className: 'vibe-sk-sec-hint' }, '拖放只生成「所属容器 + 顺序」意图，不产生坐标；单击 = 加到选中容器末尾。'),
    )
  } else {
    body = h(SketchScreenList, { editor })
  }

  return h('div', { className: 'vibe-sk-tabwrap', 'data-vibe-sk-left': active },
    tabs,
    h('div', { className: 'vibe-sk-tabbody', 'data-vibe-sk-left-body': active }, body),
  )
}

/** 编辑器：顶栏 + 横幅 + 三栏（画面栏 / 画布 / 检查器）+ 问题面板；操作提示浮在底部（不占排版）。 */
function sketchEditorVNode(editor, ui) {
  const nodes = [
    sketchTopBarVNode(editor, ui.projectName, ui),
    sketchBannersVNode(editor),
    h('div', { className: 'vibe-sk-main' },
      h('aside', { className: 'vibe-sk-col vibe-sk-col--left', 'data-vibe-sk-col': 'left' },
        sketchLeftRailVNode(editor, ui.dragRef),
      ),
      h('section', { className: 'vibe-sk-work', 'data-vibe-sk-col': 'work' },
        sketchWorkbarVNode(editor),
        h(SketchCanvas, { editor, dragRef: ui.dragRef }),
        sketchIssuesVNode(editor),
      ),
      h('aside', { className: 'vibe-sk-col vibe-sk-col--right', 'data-vibe-sk-col': 'right' },
        h(SketchInspector, { editor }),
      ),
    ),
  ]
  // 操作提示（保存结果 / 拖动结果 / 校验原因）浮在编辑器底部：绝对定位 + pointer-events:none，
  // 不参与三栏排版，也不拦截鼠标 —— 不再把画布往下挤。
  if (editor.notice !== '') {
    nodes.push(h('div', {
      key: 'notice',
      className: 'vibe-sk-toast',
      role: 'status',
      'aria-live': 'polite',
      'data-vibe-sk-notice': '',
    }, editor.notice))
  }
  return h('div', { className: 'vibe-sk-editor', 'data-vibe-sk-view': 'editor' }, nodes)
}

/**
 * 页壳：editor 缺失时降级提示；没有文档 = 清单；有文档 = 编辑器（含预览）。
 *
 * v0.37.0（R-51 / 提案 0046）起 props 多了项目上下文（面板自己持有，不再由工作台递进来）：
 *   projects / projectPath / onSelectProject / onRefreshProjects；
 * 换草图 / 换项目都先过 `editor.requestSwitch`（有未保存修改时进确认态），确认后才真正切换。
 */
function SketchPanel(props) {
  const source = props !== null && props !== undefined ? props : {}
  const rawEditor = source.editor
  const editor = sketchSafeEditor(rawEditor)
  const hasEditor = isSketchObject(rawEditor)
  const projectName = asString(source.projectName)
  const projectPath = asString(source.projectPath) || asString(editor.projectPath)
  const projects = Array.isArray(source.projects) ? source.projects : []
  const onSelectProject = typeof source.onSelectProject === 'function' ? source.onSelectProject : sketchNoop
  const onRefreshProjects = typeof source.onRefreshProjects === 'function' ? source.onRefreshProjects : undefined
  const dragRef = useRef(null)
  const editorRef = useRef(null)
  editorRef.current = editor
  const [importOpen, setImportOpen] = useState(false)
  const [importValue, setImportValue] = useState('')
  const [importError, setImportError] = useState('')
  const [helpOpen, setHelpOpen] = useState(false)
  const helpOpenRef = useRef(false)
  helpOpenRef.current = helpOpen

  // 快捷键：Ctrl / Cmd + Z 撤销、Shift 变体重做、Esc 关预览层（只在挂载期间监听，卸载时清理）
  useEffect(() => {
    if (typeof window === 'undefined' || window === null || typeof window.addEventListener !== 'function') return undefined
    const onKeyDown = (event) => {
      const current = editorRef.current
      if (current === null || current === undefined) return
      if (event === null || event === undefined || typeof event !== 'object') return
      if (event.key === 'Escape') {
        if (helpOpenRef.current === true) {
          setHelpOpen(false)
          return
        }
        // 顶栏下拉先收（R-49）：Esc 的语义是「关最近打开的那一层」
        if (asString(current.topMenu) !== '') {
          current.setTopMenu('')
          return
        }
        if (current.mode === SKETCH_MODE_PREVIEW && current.layers.length > 1) current.trimLayers(current.layers.length - 1)
        return
      }
      const key = typeof event.key === 'string' ? event.key.toLowerCase() : ''
      if (key !== 'z') return
      if (event.metaKey !== true && event.ctrlKey !== true) return
      if (typeof event.preventDefault === 'function') event.preventDefault()
      if (event.shiftKey === true) current.redo()
      else current.undo()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // 点下拉外面收起（R-49）：菜单与触发按钮都在 .vibe-sk-menuhost 里，点它之外的任何地方都关。
  useEffect(() => {
    if (typeof document === 'undefined' || document === null || typeof document.addEventListener !== 'function') return undefined
    const onPointerDown = (event) => {
      const current = editorRef.current
      if (current === null || current === undefined || asString(current.topMenu) === '') return
      const target = event !== null && event !== undefined ? event.target : null
      const closest = target !== null && target !== undefined && typeof target.closest === 'function'
        ? target.closest('.vibe-sk-menuhost')
        : null
      if (closest === null || closest === undefined) current.setTopMenu('')
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [])

  const openImport = () => {
    setHelpOpen(false)
    setImportError('')
    setImportOpen(true)
  }
  const openHelp = () => {
    setImportOpen(false)
    setImportError('')
    setHelpOpen(true)
  }
  const closeHelp = () => setHelpOpen(false)
  const closeImport = () => {
    setImportOpen(false)
    setImportValue('')
    setImportError('')
  }
  const confirmImport = () => {
    const result = editor.importText(importValue)
    const failed = result !== null && result !== undefined && result.ok !== true
    if (failed) {
      setImportError(asString(result.error) || '导入失败：JSON 不合法。')
      return
    }
    closeImport()
  }

  // 切换动作（R-51）：先问「有没有未保存修改」，确认后才真正换（换草图 = openSketch；换项目 = 交给装配层）。
  const currentSketchId = asString(editor.item !== null && editor.item !== undefined ? editor.item.id : '')
    || asString(editor.document !== null ? editor.document.name : '')
  const performSwitch = (target) => {
    const record = target !== null && typeof target === 'object' ? target : {}
    const kind = asString(record.kind)
    const id = asString(record.id)
    if (id === '') return
    editor.discardDraft()
    editor.clearPendingSwitch()
    editor.setTopMenu('')
    if (kind === SKETCH_SWITCH_KIND_PROJECT) onSelectProject(id)
    else if (id !== currentSketchId) editor.openSketch(id)
  }
  const requestSwitch = (target) => {
    const blocked = editor.requestSwitch(target) === true
    if (blocked !== true) performSwitch(target)
  }
  const ui = {
    projectName,
    projectPath,
    projects,
    onSelectProject: onSelectProject,
    onRefreshProjects,
    onSelectSketch: (id) => requestSwitch({ kind: SKETCH_SWITCH_KIND_SKETCH, id }),
    onConfirmSwitch: (pending) => performSwitch(pending),
    dragRef,
    onImport: openImport,
    onHelp: openHelp,
  }

  const view = hasEditor && editor.document !== null ? 'editor' : 'catalog'
  const rootProps = {
    className: 'vibe-root vibe-sk-root' + (view === 'editor' ? ' vibe-sk-root--editor' : ''),
    'data-vibe-sketches-panel': '',
  }
  if (view === 'editor') rootProps['data-vibe-sk-dirty'] = editor.dirty ? 'true' : 'false'

  let content
  if (!hasEditor) {
    content = h('div', { className: 'vibe-sk-view', 'data-vibe-sk-view': 'degraded' },
      h('div', { className: 'vibe-head' },
        h('div', { className: 'vibe-heading' },
          h('h2', { className: 'vibe-title' }, SKETCH_TEXT.title),
          h('p', { className: 'vibe-subtitle' }, SKETCH_TEXT.subtitle),
        ),
        h('div', { className: 'vibe-actions' },
          h('button', { type: 'button', className: buttonClass(), 'data-vibe-sk-help': '', title: '组件帮助：每个组件的中文名与用处', onClick: openHelp }, '帮助'),
        ),
      ),
      h('div', { className: 'vibe-error', 'data-vibe-sk-degraded': '' },
        h('p', { className: 'vibe-error-title' }, '界面示意图编辑器没有就绪'),
        h('p', { className: 'vibe-error-body' }, '缺少编辑会话（useSketchEditor 的返回值）：刷新面板，或重启该 profile 的 GUI 再试。'),
        h('p', { className: 'vibe-error-hint' }, '这一页只做展示与编辑；取数 / 保存都在编辑会话里，缺它时既不会白屏，也不会写任何文件。'),
      ),
    )
  } else if (view === 'catalog') {
    content = sketchCatalogVNode(editor, ui)
  } else {
    content = sketchEditorVNode(editor, ui)
  }

  const nodes = [h(Fragment, { key: 'view' }, content)]
  if (helpOpen) {
    nodes.push(h(SketchHelpDialog, { key: 'help-dialog', onClose: closeHelp }))
  }
  if (importOpen && hasEditor) {
    nodes.push(h(SketchImportDialog, {
      key: 'import-dialog',
      value: importValue,
      error: importError,
      onChange: (value) => {
        setImportValue(value)
        if (importError !== '') setImportError('')
      },
      onCancel: closeImport,
      onConfirm: confirmImport,
    }))
  }
  return h('div', rootProps, nodes)
}
