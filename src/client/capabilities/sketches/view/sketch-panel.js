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

/**
 * 结构迁移批次 3 起本文件只留 `SketchPanel`（页壳：降级 / 清单 / 编辑器三态装配）；
 * 清单、顶栏、编辑器装饰分别在 `sketch-panel-catalog.js` / `sketch-panel-topbar.js` / `sketch-panel-chrome.js`。
 */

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
