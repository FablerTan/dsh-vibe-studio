/**
 * dsh-vibe-studio — sketches 能力 ViewModel：编辑会话（唯一状态机）
 *
 * 负责：清单加载 / 打开单份（读 digest）/ 编辑会话（选中、撤销、脏标记）/ 保存（baseDigest 冲突）/
 * AI 闭环（发现外部变化 → 只读差异 → 重新载入或保留本地）/ 预览层栈 / 导出。
 * 一切写入都经 model 的纯函数（sketch-edit / history / sketch-api），本文件不碰 DOM、不拼请求。
 *
 * 降级（INV-3）：缺 projectPath / 缺 fetch / 坏文档都只置错误态，不抛、不白屏。
 */

/**
 * @param {{ projectPath?: string, fetchImpl?: Function }} [options]
 */
function useSketchEditor(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const projectPath = asString(settings.projectPath).trim()
  const fetchImpl = settings.fetchImpl

  const [list, setList] = useState({ status: 'idle', sketches: [], error: null })
  const [item, setItem] = useState({ status: 'closed', id: '', digest: '', updatedAt: '', invalid: null, error: null })
  const [doc, setDoc] = useState(null)
  const [screenId, setScreenId] = useState('')
  const [selection, setSelection] = useState(null)
  const [mode, setMode] = useState(SKETCH_MODE_EDIT)
  // 左栏页签（画面 / 元素树 / 组件库）：同一编辑会话内记住，换草图 / 重开回到默认「画面」（R-48）。
  const [leftTab, setLeftTab] = useState(SKETCH_LEFT_TAB_SCREENS)
  // 顶栏下拉（草图切换器 / 「⋯」）：同一时刻最多开一个，换草图 / 关草图时收起（R-49 / 提案 0044）。
  const [topMenu, setTopMenuState] = useState('')
  const [layers, setLayers] = useState([])
  // 预览里的插槽切换（screenId → { 插槽元素 id → 画面 id }）：只活在内存里，从不落盘（INV-5）。
  const [previewSlots, setPreviewSlots] = useState({})
  const [history, setHistory] = useState(createSketchHistory())
  const [notice, setNotice] = useState('')
  const [saveState, setSaveState] = useState({ busy: false, error: null, stale: null })
  const [external, setExternal] = useState(null)
  const [checking, setChecking] = useState(false)
  const aliveRef = useRef(true)
  // 最新文档快照（异步回调里做差异比对 / 保存时取当前值，避免闭包过期）。
  const docRef = useRef(null)
  const selectionRef = useRef(null)
  const screenRef = useRef('')
  const itemRef = useRef(null)

  docRef.current = doc
  selectionRef.current = selection
  screenRef.current = screenId
  itemRef.current = item

  useEffect(() => () => { aliveRef.current = false }, [])

  // 提示 2.6s 后自动消失（与原型一致；不打断编辑）。
  useEffect(() => {
    if (notice === '') return undefined
    const timer = setTimeout(() => { if (aliveRef.current) setNotice('') }, 2600)
    return () => clearTimeout(timer)
  }, [notice])

  const flash = useCallback((message) => {
    setNotice(asString(message))
  }, [])

  /** 顶栏下拉开合：再点同一个 = 收起，点另一个 = 换开（'' = 全收起）。 */
  const setTopMenu = useCallback((next) => {
    const target = asString(next)
    setTopMenuState((current) => (current === target ? '' : target))
  }, [])

  /** 当前选中元素（屏 + 元素）。 */
  const selected = useMemo(() => {
    if (!doc || !selection) return null
    const screen = sketchScreenOf(doc, selection.screenId)
    if (!screen || !screen.root) return null
    const el = findElementById(screen.root, selection.elId)
    return el ? { screen, el } : null
  }, [doc, selection])

  const issues = useMemo(() => (doc ? validateSketch(doc) : { errors: [], warnings: [], stats: {} }), [doc])

  /** 当前画面（预览模式下取层栈顶）。 */
  const previewScreenId = layers.length ? layers[layers.length - 1] : ''
  const activeScreenId = mode === SKETCH_MODE_PREVIEW ? previewScreenId : screenId
  const activeScreen = useMemo(() => (doc ? sketchScreenOf(doc, activeScreenId) : null), [doc, activeScreenId])

  /** 脏标记：撤销回初始快照也算干净（保存后重建撤销栈）。 */
  const historyState = sketchHistoryState(history)
  const dirty = historyState.index !== 0

  /** 快照工厂：当前文档 + 当前屏 + 当前选中。 */
  const snapshotOf = useCallback((nextDoc, nextScreenId, nextSelection) => ({
    doc: cloneSketchDoc(nextDoc),
    screenId: nextScreenId,
    selection: nextSelection === undefined ? selectionRef.current : nextSelection,
  }), [])

  /**
   * 应用一次编辑结果：patch 为空 → 只提示原因；否则压栈并替换文档。
   * @returns {boolean} 是否真的改了文档
   */
  const applyResult = useCallback((result) => {
    if (!result || result.patch === null || result.patch === undefined) {
      const reasons = {
        DROP_ON_SELF: '不能把元素放到它自己里面。',
        DROP_INTO_SELF: '不能把元素拖进它自己的子级。',
        HOST_NOT_CONTAINER: '目标不是容器（试着拖到外面一层）。',
        ELEMENT_NOT_FOUND: '元素已经不在文档里了（可能刚被删除）。',
        ID_NOT_KEBAB: 'id 必须是 kebab-case（小写字母 / 数字 / 短横线）。',
        ID_TAKEN: '这个 id 在本画面里已被占用。',
        LAST_SCREEN: '至少要保留一个画面。',
        NO_FIELDS: '没有要改的字段。',
        TYPE_NOT_ALLOWED: '这个原语不在注册表里（先在 model/sketch-elements.js 注册）。',
        PRESET_NOT_ALLOWED: '这个常用组合不存在。',
      }
      flash(reasons[result.reason] || '这次操作没有产生变化。')
      return false
    }
    const nextDoc = result.document
    setDoc(nextDoc)
    setHistory((current) => pushSketchSnapshot(current, snapshotOf(nextDoc)))
    return true
  }, [flash, snapshotOf])

  /** 打开一份文档（读面 / 导入 / 新建共用）。 */
  const openDocument = useCallback((nextDoc, meta) => {
    const record = meta !== null && typeof meta === 'object' ? meta : {}
    const screenIdOfEntry = nextDoc && nextDoc.entry && Array.isArray(nextDoc.screens)
      && nextDoc.screens.some((screen) => screen.id === nextDoc.entry)
      ? nextDoc.entry
      : (nextDoc && Array.isArray(nextDoc.screens) && nextDoc.screens[0] ? nextDoc.screens[0].id : '')
    setDoc(nextDoc)
    setScreenId(screenIdOfEntry)
    setSelection(null)
    setMode(SKETCH_MODE_EDIT)
    setLayers([])
    setPreviewSlots({})
    setHistory(createSketchHistory({ doc: cloneSketchDoc(nextDoc), screenId: screenIdOfEntry, selection: null }))
    setSaveState({ busy: false, error: null, stale: null })
    setExternal(null)
    setTopMenuState('')
    setItem({
      status: 'ready',
      id: asString(record.id) !== '' ? asString(record.id) : asString(nextDoc && nextDoc.name),
      digest: asString(record.digest),
      updatedAt: asString(record.updatedAt),
      invalid: null,
      error: null,
    })
  }, [])

  const reloadList = useCallback(() => {
    if (projectPath === '') {
      setList({ status: 'idle', sketches: [], error: null })
      return Promise.resolve([])
    }
    setList((current) => ({ status: 'loading', sketches: current.sketches, error: null }))
    return Promise.resolve(fetchSketchList({ projectPath, fetchImpl }))
      .then((value) => {
        if (!aliveRef.current) return value.sketches
        setList({ status: 'ready', sketches: value.sketches, error: null })
        return value.sketches
      })
      .catch((error) => {
        if (!aliveRef.current) return []
        setList({ status: 'error', sketches: [], error: { message: errorMessageOf(error, '读取界面示意图清单失败。'), code: asString(error && error.code) } })
        return []
      })
  }, [projectPath, fetchImpl])

  useEffect(() => {
    reloadList()
  }, [reloadList])

  /** 打开项目内某份草图（读全文 + digest）。坏 JSON → 保留清单，编辑区给提示。 */
  const openSketch = useCallback((id) => {
    const target = asString(id).trim()
    if (target === '' || projectPath === '') return Promise.resolve(false)
    setItem({ status: 'loading', id: target, digest: '', updatedAt: '', invalid: null, error: null })
    setDoc(null)
    setHistory(createSketchHistory())
    return Promise.resolve(fetchSketchItem({ projectPath, id: target, fetchImpl }))
      .then((value) => {
        if (!aliveRef.current) return false
        if (value.invalid !== null) {
          setItem({ status: 'error', id: target, digest: value.digest, updatedAt: value.updatedAt, invalid: value.invalid, error: null })
          return false
        }
        if (value.document === null) {
          setItem({ status: 'error', id: target, digest: value.digest, updatedAt: value.updatedAt, invalid: null, error: { message: '这份草图没有可用的文档内容。', code: 'SKETCH_INVALID' } })
          return false
        }
        openDocument(value.document, { id: target, digest: value.digest, updatedAt: value.updatedAt })
        return true
      })
      .catch((error) => {
        if (!aliveRef.current) return false
        setItem({ status: 'error', id: target, digest: '', updatedAt: '', invalid: null, error: { message: errorMessageOf(error, '读取界面示意图失败。'), code: asString(error && error.code) } })
        return false
      })
  }, [fetchImpl, openDocument, projectPath])

  /** 关闭当前草图（回清单）。 */
  const closeSketch = useCallback(() => {
    setDoc(null)
    setHistory(createSketchHistory())
    setSelection(null)
    setMode(SKETCH_MODE_EDIT)
    setLayers([])
    setPreviewSlots({})
    setExternal(null)
    setSaveState({ busy: false, error: null, stale: null })
    setTopMenuState('')
    setItem({ status: 'closed', id: '', digest: '', updatedAt: '', invalid: null, error: null })
  }, [])

  /** 粘贴 / 文件导入：不落盘，digest 按「期望不存在」处理（保存时才写）。 */
  const importText = useCallback((text) => {
    const parsed = parseSketchText(text)
    if (parsed.document === null) return { ok: false, error: parsed.error }
    openDocument(parsed.document, { id: asString(parsed.document.name), digest: '', updatedAt: '' })
    flash('已载入 JSON（尚未保存：点「保存」才写项目目录）')
    return { ok: true, error: '' }
  }, [flash, openDocument])

  /** 新建空白草图：名字取 kebab 的 sketch-<n>，title 先给占位（右栏可改）。 */
  const newSketch = useCallback(() => {
    const taken = new Set((Array.isArray(list.sketches) ? list.sketches : []).map((entry) => entry.id))
    let n = 1
    let name = 'sketch-' + String(n)
    while (taken.has(name)) {
      n += 1
      name = 'sketch-' + String(n)
    }
    openDocument(createEmptySketch(name, '未命名示意图'), { id: name, digest: '', updatedAt: '' })
    flash('新建空白草图：先拖组件，或在右栏改 name / title')
    return name
  }, [flash, list.sketches, openDocument])

  /** 切画面（同时清选中；预览层栈回到这一屏）。 */
  const selectScreen = useCallback((nextScreenId) => {
    const id = asString(nextScreenId)
    if (id === '') return
    setScreenId(id)
    setSelection(null)
    if (mode === SKETCH_MODE_PREVIEW) setLayers([id])
  }, [mode])

  /** 选中元素（画布 / 元素树共用）。 */
  const selectElement = useCallback((nextScreenId, elId) => {
    const sid = asString(nextScreenId)
    const id = asString(elId)
    if (sid === '' || id === '') {
      setSelection(null)
      return
    }
    setSelection({ screenId: sid, elId: id })
  }, [])

  /** 当前画面里被预览切换过的插槽（画布渲染取它；编辑态永远为空）。 */
  const slotOverrides = useMemo(() => {
    if (mode !== SKETCH_MODE_PREVIEW || previewScreenId === '') return {}
    const layer = previewSlots[previewScreenId]
    return layer !== null && layer !== undefined && typeof layer === 'object' ? layer : {}
  }, [mode, previewScreenId, previewSlots])

  const switchMode = useCallback((nextMode) => {
    const target = nextMode === SKETCH_MODE_PREVIEW ? SKETCH_MODE_PREVIEW : SKETCH_MODE_EDIT
    setMode(target)
    setPreviewSlots({})
    if (target === SKETCH_MODE_PREVIEW) setLayers([screenRef.current])
  }, [])

  const enterPreviewScreen = useCallback((nextScreenId) => {
    const id = asString(nextScreenId)
    setMode(SKETCH_MODE_PREVIEW)
    setPreviewSlots({})
    setLayers(id === '' ? [screenRef.current] : [id])
  }, [])

  /**
   * 预览里点带动作的元素：open 压栈；navigate / replace 换栈；close 退栈（或落到 target / entry）；
   * switch 只换「本画面里某个插槽」显示的画面（不动层栈，窗口外观不变）。
   * @param {object} action 动作
   * @param {string} [screenId] 动作所在画面（插槽覆盖按画面存；缺省回落层栈顶）
   */
  const runPreviewAction = useCallback((action, screenId) => {
    if (!action || typeof action !== 'object' || !doc) return
    const target = asString(action.target)
    const host = asString(screenId)
    if (action.do === 'switch') {
      const into = asString(action.into)
      if (into === '' || target === '' || !sketchScreenOf(doc, target)) {
        flash('switch 动作缺 into / target，或目标画面不存在。')
        return
      }
      const sid = host !== '' ? host : asString(layers.length > 0 ? layers[layers.length - 1] : asString(doc.entry))
      if (sid === '') return
      setPreviewSlots((current) => applySketchSlotSwitch(doc, current, sid, action))
      flash(sketchActionText(action))
      return
    }
    if (action.do === 'open') {
      if (sketchScreenOf(doc, target)) setLayers((current) => (target === '' ? current : current.concat([target])))
    } else if (action.do === 'navigate' || action.do === 'replace') {
      if (sketchScreenOf(doc, target)) setLayers([target])
    } else if (action.do === 'close') {
      setLayers((current) => {
        if (current.length > 1) return current.slice(0, -1)
        const fallback = target !== '' && sketchScreenOf(doc, target) ? target : asString(doc.entry)
        return [fallback !== '' ? fallback : current[0]]
      })
    }
    flash(sketchActionText(action))
  }, [doc, flash])

  /** 预览面包屑：点到某一层。 */
  const trimLayers = useCallback((length) => {
    setLayers((current) => {
      const n = Number.isInteger(length) ? length : current.length
      return current.slice(0, Math.max(1, Math.min(n, current.length)))
    })
  }, [])

  /** 撤销 / 重做：切换文档与选中（不额外压栈）。 */
  const undo = useCallback(() => {
    const step = undoSketch(history)
    if (step === null) return false
    const snapshot = step.snapshot
    setHistory(step.history)
    setDoc(snapshot.doc)
    setScreenId(snapshot.screenId)
    setSelection(snapshot.selection)
    setMode(SKETCH_MODE_EDIT)
    return true
  }, [history])

  const redo = useCallback(() => {
    const step = redoSketch(history)
    if (step === null) return false
    const snapshot = step.snapshot
    setHistory(step.history)
    setDoc(snapshot.doc)
    setScreenId(snapshot.screenId)
    setSelection(snapshot.selection)
    setMode(SKETCH_MODE_EDIT)
    return true
  }, [history])

  // ---------------- 编辑操作（唯一写入口；全部返回布尔）

  const moveNode = useCallback((input) => applyResult(moveSketchNode(docRef.current, input)), [applyResult])
  const insertNode = useCallback((input) => {
    const result = insertSketchNode(docRef.current, input)
    const changed = applyResult(result)
    if (changed && result.element !== null) setSelection({ screenId: String(input && input.screenId), elId: result.element.id })
    return changed
  }, [applyResult])
  const removeNode = useCallback((input) => {
    const changed = applyResult(removeSketchNode(docRef.current, input))
    if (changed) setSelection(null)
    return changed
  }, [applyResult])
  const setFields = useCallback((input) => applyResult(setSketchNodeFields(docRef.current, input)), [applyResult])
  const setSizing = useCallback((input) => applyResult(setSketchSizing(docRef.current, input)), [applyResult])
  const insertPreset = useCallback((input) => {
    const result = insertSketchPreset(docRef.current, input)
    const changed = applyResult(result)
    if (changed && result.element !== null) setSelection({ screenId: String(input && input.screenId), elId: result.element.id })
    return changed
  }, [applyResult])
  const renameNode = useCallback((input) => {
    const result = renameSketchNode(docRef.current, input)
    const changed = applyResult(result)
    if (changed) setSelection({ screenId: String(input && input.screenId), elId: result.patch.nextId })
    return changed
  }, [applyResult])
  const setScreenFields = useCallback((input) => applyResult(setSketchScreenFields(docRef.current, input)), [applyResult])
  const addScreen = useCallback((input) => {
    const result = addSketchScreen(docRef.current, input)
    const changed = applyResult(result)
    if (changed && result.screen !== null) {
      setScreenId(result.screen.id)
      setSelection(null)
      setMode(SKETCH_MODE_EDIT)
      setLeftTab(SKETCH_LEFT_TAB_SCREENS)
    }
    return changed
  }, [applyResult])
  const removeScreen = useCallback((targetScreenId) => {
    const result = removeSketchScreen(docRef.current, targetScreenId)
    const changed = applyResult(result)
    if (changed) {
      const first = docRef.current.screens[0] ? docRef.current.screens[0].id : ''
      setScreenId(first)
      setSelection(null)
    }
    return changed
  }, [applyResult])
  const setEntry = useCallback((targetScreenId) => applyResult(setSketchEntry(docRef.current, targetScreenId)), [applyResult])
  const setMeta = useCallback((fields) => applyResult(setSketchMeta(docRef.current, fields)), [applyResult])

  // ---------------- 保存（用户显式点击；INV-5 例外）

  const save = useCallback(() => {
    const current = docRef.current
    if (!current) return Promise.resolve(null)
    if (projectPath === '') {
      setSaveState({ busy: false, error: { message: '还没有选中项目：先回到项目工作台打开一个项目。', code: 'NO_PROJECT' }, stale: null })
      return Promise.resolve(null)
    }
    const id = asString(current.name)
    setSaveState({ busy: true, error: null, stale: null })
    return Promise.resolve(saveSketch({ projectPath, id, document: current, baseDigest: item.digest, fetchImpl }))
      .then((saved) => {
        if (!aliveRef.current) return saved
        setItem((previous) => ({ ...previous, status: 'ready', id: saved.id || id, digest: saved.digest, updatedAt: saved.updatedAt, invalid: null, error: null }))
        setHistory((previous) => createSketchHistory(snapshotOf(current)))
        setSaveState({ busy: false, error: null, stale: null })
        setExternal(null)
        flash('已保存 ' + (saved.id || id) + '.json（只写了项目内 ' + SKETCH_STORE_DIR + '/）')
        reloadList()
        return saved
      })
      .catch((error) => {
        if (!aliveRef.current) return null
        const code = asString(error && error.code)
        if (code === 'SKETCH_STALE') {
          setSaveState({ busy: false, error: null, stale: { message: errorMessageOf(error, '磁盘上的草图已被更新。') } })
          return null
        }
        setSaveState({ busy: false, error: { message: errorMessageOf(error, '保存界面示意图失败。'), code }, stale: null })
        return null
      })
  }, [fetchImpl, flash, item.digest, projectPath, reloadList, snapshotOf])

  // ---------------- AI 闭环：发现外部修改 → 只读差异 → 重新载入 / 保留本地

  const checkExternal = useCallback(() => {
    if (!doc || projectPath === '' || item.status !== 'ready') return Promise.resolve(false)
    const id = asString(item.id)
    setChecking(true)
    return Promise.resolve(fetchSketchItem({ projectPath, id, fetchImpl }))
      .then((value) => {
        if (!aliveRef.current) return false
        setChecking(false)
        if (value.invalid !== null) {
          setExternal({ digest: value.digest, updatedAt: value.updatedAt, diff: null, incoming: null, invalid: value.invalid })
          return true
        }
        if (value.digest === item.digest) {
          flash('磁盘内容没有变化。')
          return false
        }
        setExternal({
          digest: value.digest,
          updatedAt: value.updatedAt,
          diff: value.document === null ? null : diffSketchDocuments(docRef.current, value.document),
          incoming: value.document,
          invalid: null,
        })
        return true
      })
      .catch((error) => {
        if (!aliveRef.current) return false
        setChecking(false)
        flash(errorMessageOf(error, '检查磁盘版本失败。'))
        return false
      })
  }, [doc, fetchImpl, flash, item.digest, item.id, item.status, projectPath])

  /** 重新载入磁盘版本（丢掉本地未保存改动）。 */
  const loadExternal = useCallback(() => {
    const incoming = external && external.incoming
    if (!incoming) {
      setExternal(null)
      if (external && external.invalid) {
        flash('磁盘内容不是合法 JSON：请先修文件，或保留本地版本。')
        return false
      }
      return false
    }
    openDocument(incoming, { id: item.id, digest: external.digest, updatedAt: external.updatedAt })
    flash('已重新载入磁盘版本')
    return true
  }, [external, flash, item.id, openDocument])

  /** 保留本地版本（清掉横幅；保存时仍会因 baseDigest 过期被 host 挡住，不会静默覆盖）。 */
  const keepLocal = useCallback(() => {
    setExternal(null)
    flash('已保留本地版本：保存前记得确认磁盘上的新内容（host 会用 baseDigest 再挡一次）。')
  }, [flash])

  /** 回到「磁盘版本已经不一样」的状态后，保存前刷新 digest 允许覆盖（用户显式选择「用我的覆盖」）。 */
  const rebaseDigest = useCallback(() => {
    const digest = external && external.digest
    if (!digest) return false
    setItem((previous) => ({ ...previous, digest }))
    setSaveState((previous) => ({ ...previous, stale: null }))
    setExternal(null)
    flash('已按磁盘最新版本重新对齐：再点一次「保存」会用本地版本覆盖。')
    return true
  }, [external, flash])

  // ---------------- 导出

  const exportJson = useCallback(() => {
    const current = docRef.current
    if (!current) return false
    const name = (asString(current.name) || 'sketch') + '.json'
    return downloadText(JSON.stringify(current, null, 2) + '\n', name, 'application/json')
  }, [])

  const copyTree = useCallback(() => {
    const current = docRef.current
    if (!current) return false
    return copyText(sketchTreeText(current), (asString(current.name) || 'sketch') + '.tree.txt', 'text/plain')
  }, [])

  /**
   * 复制这份草图的文件位置（R-49）：贴进 DSH 会话，AI 就能直接打开 / 改这一份，不用自己猜路径。
   * 只拼字符串（INV-2：client 不碰文件系统）；还没落盘时说明「保存后才有这个文件」。
   */
  const copyLocation = useCallback(() => {
    const current = docRef.current
    if (!current) return false
    const record = isSketchObject(itemRef.current) ? itemRef.current : {}
    const id = asString(record.id) || asString(current.name)
    if (id === '') return false
    const relative = SKETCH_STORE_DIR + '/' + id + '.json'
    const base = projectPath.replace(/\/+$/, '')
    const target = base === '' ? relative : base + '/' + relative
    const onDisk = asString(record.digest) !== ''
    copyText(target, id + '.path.txt', 'text/plain')
    flash(onDisk
      ? '已复制草图位置：' + relative + '（贴给 AI 就能打开这份图）'
      : '已复制保存位置：' + relative + '（还没保存，点「保存」才写盘）')
    return true
  }, [flash, projectPath])

  return {
    projectPath,
    list,
    item,
    document: doc,
    screenId,
    activeScreen,
    activeScreenId,
    previewScreenId,
    selection,
    selected,
    mode,
    leftTab,
    activeLeftTab: SKETCH_LEFT_TABS.some((tab) => tab.id === leftTab) ? leftTab : SKETCH_LEFT_TAB_SCREENS,
    setLeftTab,
    topMenu,
    setTopMenu,
    layers,
    slotOverrides,
    issues,
    canUndo: historyState.canUndo,
    canRedo: historyState.canRedo,
    dirty,
    notice,
    saveState,
    external,
    checking,
    reloadList,
    openSketch,
    closeSketch,
    importText,
    newSketch,
    selectScreen,
    selectElement,
    switchMode,
    enterPreviewScreen,
    runPreviewAction,
    trimLayers,
    undo,
    redo,
    moveNode,
    insertNode,
    removeNode,
    setFields,
    setSizing,
    insertPreset,
    renameNode,
    setScreenFields,
    addScreen,
    removeScreen,
    setEntry,
    setMeta,
    save,
    checkExternal,
    loadExternal,
    keepLocal,
    rebaseDigest,
    exportJson,
    copyTree,
    copyLocation,
    flash,
  }
}

/** 触发一次文本下载（无 DOM 环境静默失败，由调用方提示）。 */
function downloadText(text, name, mime) {
  try {
    if (typeof document === 'undefined' || typeof URL === 'undefined') return false
    const blob = new Blob([text], { type: mime + ';charset=utf-8' })
    const anchor = document.createElement('a')
    anchor.href = URL.createObjectURL(blob)
    anchor.download = name
    anchor.click()
    setTimeout(() => URL.revokeObjectURL(anchor.href), 1000)
    return true
  } catch {
    return false
  }
}

/** 复制到剪贴板；拿不到剪贴板就退化成下载（探针 / 旧宿主都能降级）。 */
function copyText(text, name, mime) {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).catch(() => {})
      return true
    }
  } catch {
    /* 剪贴板不可用：退化成下载 */
  }
  return downloadText(text, name, mime)
}
