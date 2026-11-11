/**
 * dsh-vibe-studio — client View：示意图页壳 · TOPBAR 段
 *
 * 下拉菜单与顶栏：切换器（项目 · 草图）/ 更多菜单 / 横幅。
 * 结构迁移批次 3 起从 `sketch-panel.js` 纯搬运而来（行为零变化）；段间靠同一 factory 作用域
 * （函数声明整体提升），不新增状态（拖拽共享 ref 仍由页壳创建并传下去）。
 */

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
