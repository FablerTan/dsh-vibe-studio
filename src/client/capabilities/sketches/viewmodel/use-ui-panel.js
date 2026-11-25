/**
 * dsh-vibe-studio — sketches 能力 ViewModel：页面 + 旁注会话（client，R-59 / 提案 0055）
 *
 * 状态机：清单（idle / loading / ready / error）→ 单页（ready / error）→ 旁注草稿（dirty / saved）。
 * 写盘只有一条路：用户点「保存」→ `saveUiAnnotations`（只写旁注文件；HTML 永不写）。
 *
 * 并发协议（两个 digest）：
 *  - 页面被 AI / 外部改过：打开时记 `page.digest`；保存时带上，host 不一致 → 409 SKETCH_STALE；
 *  - 旁注被别的窗口改过：打开时记 `annotationsDigest`；保存时带上，host 不一致 → 409 SKETCH_ANNOTATIONS_STALE。
 * 「检查更新」只把新版本放进 `pending`，不自动覆盖本地草稿；用户点「重新载入」才应用。
 *
 * 本文件不碰真实 DOM：元素树由 View 的 iframe 解析后经 `onTreeBuilt` 回传（探针跑纯函数）。
 */

/**
 * @param {{ projectPath?: string, fetchImpl?: Function, sendToSession?: Function }} [input]
 *   sendToSession：把一段文本投递到当前中栏会话（由座位装配注入；缺省 = 不能发送，动作只提示）
 */
function useUiPanel(input) {
  const settings = uiIsObject(input) ? input : {}
  const projectPath = uiAsString(settings.projectPath)
  const fetchImpl = settings.fetchImpl
  const sendToSessionImpl = typeof settings.sendToSession === 'function' ? settings.sendToSession : null

  const [list, setList] = useState(() => ({ status: 'idle', pages: [], parents: {}, statuses: {}, indexError: null, error: null }))
  const [listToken, setListToken] = useState(0)
  /** 主页状态筛选（R-93）：all = 目录树；其余切成平铺状态视图。只在当前 tab 内存。 */
  const [statusFilter, setStatusFilter] = useState(UI_PAGE_STATUS_ALL)
  /** 目录树里被折叠的分组（R-92：只在当前 tab 内存，不落盘、不记忆）。 */
  const [collapsedGroups, setCollapsedGroups] = useState(() => ({}))
  const [pageId, setPageId] = useState('')
  const [item, setItem] = useState(null)
  const [annotations, setAnnotations] = useState(() => uiEmptyAnnotations('', ''))
  const [dirty, setDirty] = useState(false)
  const [selection, setSelection] = useState('')
  const [tree, setTree] = useState(null)
  const [message, setMessage] = useState(null)
  const [pending, setPending] = useState(null)
  const [diff, setDiff] = useState(null)
  const [saving, setSaving] = useState(false)
  const [sizeSaving, setSizeSaving] = useState(false)
  const [sending, setSending] = useState(false)
  /** 正在删除的页面 id（空串 = 没有删除在跑）：主页据此把确认条切成「删除中…」并禁用。 */
  const [deletingId, setDeletingId] = useState('')
  /**
   * 等待二次确认的页面 id（空串 = 没有确认条）。删除是**两步**（R-76）：第一次点只是把卡片变成
   * 就地确认条（`askDelete`），第二次点才 `deletePage` 发请求——右栏窄，弹层会遮住「刚点的是哪张卡」。
   */
  const [confirmingId, setConfirmingId] = useState('')
  const savedAnnotationsDigestRef = useRef('')
  const projectPathRef = useRef(projectPath)
  /**
   * 瞬时提示序号（提案 0059 / R-63）：浮层按 `seq` 重挂计时器，所以同一条文案再来一次
   * （连点两次「重新载入」）也会重新显示 4 秒，而不是被上一次的计时提前收走。
   */
  const messageSeqRef = useRef(0)
  /** 发送的同步锁：按钮禁用依赖渲染后的 state，连点两次会在同一帧都读到 false（P-1 的重复提交）。 */
  const sendingRef = useRef(false)
  /**
   * 标注输入里的 `/` 技能 / `@` 页面检索（R-77 / v0.64.0；v0.66.0 / R-79 起状态机在 kernel）。
   *
   * 触发判据 / 候选 / 键盘 / 写回都在 kernel 的 `mention.js` + `mention-field.js`（与任务正文共用）；
   * 这里只提供候选来源与「写回哪一格」：`field = 'prompt'` 写选中元素的提示词，
   * `field = 'insert'` 按 `mention.id` 写对应占位旁注的提示词。
   * 菜单是**用户按键拉起**的，关掉（Esc / 选中 / 换元素 / 换页）后不再自己弹回来。
   */
  const pageSkills = useMemo(() => (item !== null && Array.isArray(item.skills) ? item.skills : []), [item])
  const mentionSources = useMemo(() => ({
    skills: pageSkills,
    pages: list.pages,
    currentPageId: pageId,
  }), [pageSkills, list.pages, pageId])
  const mentionField = useMentionField({
    sources: mentionSources,
    kinds: ['skill', 'page'],
    textOf: (state) => {
      const items = Array.isArray(annotations.items) ? annotations.items : []
      if (state.field === 'insert') {
        return uiAsString(items.find((entry) => entry?.id === state.id)?.prompt)
      }
      return uiAsString(items.find((entry) => entry?.kind === UI_KIND_PROMPT && entry?.target === selection)?.prompt)
    },
    commit: (state, applied) => {
      if (state.field === 'insert') setItemPrompt(state.id, applied.text)
      else setPrompt(applied.text)
    },
  })

  /** 弹一条瞬时提示（浮层 toast，不占文档流；`tone: 'error'` 停留更久且可手关）。 */
  const notify = useCallback((tone, text) => {
    messageSeqRef.current += 1
    setMessage({ tone, text, seq: messageSeqRef.current })
  }, [])

  // 0) 切项目：先关掉当前页面，避免拿旧页面 id 去新项目里读（清单由下面的 effect 重读）。
  useEffect(() => {
    if (projectPathRef.current === projectPath) return
    projectPathRef.current = projectPath
    setPageId('')
    setConfirmingId('')
    setCollapsedGroups({})
    setStatusFilter(UI_PAGE_STATUS_ALL)
    setMessage(null)
    setPending(null)
    setDiff(null)
  }, [projectPath])

  // 1) 项目变化 / 手动刷新 → 重读清单（读面零写入）。
  useEffect(() => {
    if (projectPath === '') {
      setList({ status: 'ready', pages: [], parents: {}, statuses: {}, indexError: null, error: null })
      return undefined
    }
    let alive = true
    setList((previous) => ({
      status: 'loading',
      pages: previous.pages,
      parents: previous.parents,
      statuses: previous.statuses,
      indexError: previous.indexError,
      error: null,
    }))
    fetchUiPageList({ projectPath, fetchImpl })
      .then((value) => {
        if (!alive) return
        setList({ status: 'ready', pages: value.pages, parents: value.parents, statuses: value.statuses, indexError: value.indexError, error: null })
      })
      .catch((error) => {
        if (!alive) return
        setList({
          status: 'error',
          pages: [],
          parents: {},
          statuses: {},
          indexError: null,
          error: { code: uiAsString(error?.code), message: errorMessageOf(error, '读取页面清单失败') },
        })
      })
    return () => {
      alive = false
    }
  }, [projectPath, listToken])

  // 2) 换页面 → 读单页（HTML + 旁注 + digest）；读取期间保留旧页面直到新页面到达，避免闪烁。
  useEffect(() => {
    if (projectPath === '' || pageId === '') {
      setItem(null)
      setAnnotations(uiEmptyAnnotations('', ''))
      setDirty(false)
      setSelection('')
      setTree(null)
      setPending(null)
      setDiff(null)
      return undefined
    }
    let alive = true
    setItem((previous) => ({ status: 'loading', id: pageId, page: previous?.page ?? null }))
    fetchUiPageItem({ projectPath, id: pageId, fetchImpl })
      .then((value) => {
        if (!alive) return
        setItem({ status: 'ready', ...value })
        setAnnotations(uiNormalizeAnnotations(value.annotations, value.page.id, value.page.digest))
        savedAnnotationsDigestRef.current = value.annotationsDigest
        setDirty(false)
        setSelection('')
        setTree(null)
        setPending(null)
        setDiff(null)
        mentionField.mentionClose()
      })
      .catch((error) => {
        if (!alive) return
        setItem({ status: 'error', id: pageId, error: { code: uiAsString(error?.code), message: errorMessageOf(error, '读取页面失败') } })
      })
    return () => {
      alive = false
    }
  }, [projectPath, pageId])

  /** 重读清单（AI 刚写的新页面立刻可见）。 */
  const reloadList = useCallback(() => {
    setConfirmingId('')
    setListToken((token) => token + 1)
  }, [])

  /** 切状态筛选（all = 目录树；unset / 五状态 = 平铺状态视图）；确认条随筛选收起。 */
  const selectStatusFilter = useCallback((next) => {
    const value = uiAsString(next)
    if (value !== UI_PAGE_STATUS_ALL && value !== UI_PAGE_STATUS_UNSET && !UI_PAGE_STATUS_VALUES.includes(value)) return
    setStatusFilter(value)
    setConfirmingId('')
  }, [])

  /** 打开一页（主页卡片 / 面包屑的「换一页」）。 */
  const openPage = useCallback((id) => {
    setPageId(uiAsString(id))
    setConfirmingId('')
    setMessage(null)
  }, [])

  /** 页面 id → 标题（跳转条 / 树行 / 选中卡共用一份；缺标题回退 id）。 */
  const pageTitles = useMemo(() => {
    const map = {}
    for (const page of Array.isArray(list.pages) ? list.pages : []) {
      const id = uiAsString(page?.id)
      if (id === '') continue
      const title = uiAsString(page?.title)
      map[id] = title === '' ? id : title
    }
    return map
  }, [list.pages])

  /**
   * 跳转守卫（R-94）：目标必须是清单里的页；自跳静默；载入中 / 未保存草稿 / 目标缺失都挡住并提示。
   * 返回 true = 真的跳了（调用方据此决定是否收起面板等）。
   */
  const canNavigateTo = useCallback((id) => {
    const target = uiNavTargetOf(list.pages, id)
    const guard = uiNavGuardOf({
      target: target.id,
      current: pageId,
      exists: target.exists,
      dirty,
      loading: list.status !== 'ready' || (item !== null && item.status === 'loading'),
    })
    if (guard.ok) return { ok: true, target }
    if (guard.code !== 'SELF' && guard.code !== 'NO_TARGET') {
      notify('error', guard.code === 'MISSING'
        ? UI_TEXT.nav.blocked.missing + target.id + UI_TEXT.nav.blocked.missingHint
        : uiAsString(UI_TEXT.nav.blocked[guard.code]))
    }
    return { ok: false, target }
  }, [dirty, item, list.pages, list.status, notify, pageId])

  /** 沿页面里的 data-vs-nav 跳一页；失败只提示，不换页、不写盘。 */
  const navigateTo = useCallback((id) => {
    const result = canNavigateTo(id)
    if (!result.ok) return false
    setPageId(result.target.id)
    setConfirmingId('')
    setMessage(null)
    return true
  }, [canNavigateTo])

  /** 回清单（「← 主页」）。 */
  const closePage = useCallback(() => {
    setPageId('')
    setConfirmingId('')
    setMessage(null)
    setListToken((token) => token + 1)
  }, [])

  /** 第一步：把卡片展开成就地确认条（不发请求、不写盘）。 */
  const askDelete = useCallback((id) => {
    const target = uiAsString(id)
    if (target === '') return
    setConfirmingId(target)
  }, [])

  /** 取消确认（回到普通卡片）。 */
  const cancelDelete = useCallback(() => setConfirmingId(''), [])

  /**
   * 保存 / 清除页面尺寸（R-101 / 提案 0100）：只有用户点「应用 / 恢复默认」才调用。
   * `size = null` = 删除本页 size.json；baseSizeDigest 来自 item，冲突由 host 回 409。
   */
  const saveSize = useCallback((size) => {
    const current = item
    if (current === null || current.status !== 'ready' || sizeSaving) return Promise.resolve(false)
    setSizeSaving(true)
    return saveUiSize({
      projectPath,
      id: current.page.id,
      size,
      baseSizeDigest: uiAsString(current.sizeDigest),
      fetchImpl,
    })
      .then((value) => {
        setSizeSaving(false)
        setItem((previous) => (previous === null || previous.status !== 'ready'
          ? previous
          : { ...previous, size: value.size, sizeDigest: value.digest, sizeUpdatedAt: value.updatedAt, sizeError: null }))
        notify('ok', size === null ? UI_TEXT.size.resetDone : UI_TEXT.size.saved)
        return true
      })
      .catch((error) => {
        setSizeSaving(false)
        const hint = errorHintOf(error)
        notify('error', errorMessageOf(error, '保存尺寸失败') + (hint === '' ? '' : ' · ' + hint))
        return false
      })
  }, [fetchImpl, item, notify, projectPath, sizeSaving])

  /**
   * 删除一页（R-76 / 提案 0072）：物理删 `<id>.html` + 同名旁注，带 `htmlDigest` 乐观并发校验。
   *
   * 只在用户**两次点击**后调用（主页卡片「删除」→ 确认条「删除」）：ViewModel 不自己弹确认。
   * digest 取自清单条目——清单是用户看到的东西，磁盘变了就 409 SKETCH_STALE，刷新后重试，
   * 不会删掉 AI 刚写的新版本。失败只 toast（画布其余功能不受影响），返回 false 让视图保留确认条。
   * @param {string} id 页面 id
   * @returns {Promise<boolean>} 是否真的删掉了
   */
  const deletePage = useCallback((id) => {
    const target = uiAsString(id)
    if (target === '') return Promise.resolve(false)
    if (deletingId !== '') return Promise.resolve(false)
    if (list.status !== 'ready') {
      notify('error', '清单还没读完：稍等一下再删。')
      return Promise.resolve(false)
    }
    const entry = (Array.isArray(list.pages) ? list.pages : []).find((page) => uiAsString(page?.id) === target)
    const digest = entry === undefined ? '' : uiAsString(entry.htmlDigest)
    if (digest === '') {
      notify('error', '清单里没有这一页的文件摘要：先点「刷新」再删。')
      return Promise.resolve(false)
    }
    setDeletingId(target)
    return deleteUiPage({ projectPath, id: target, htmlDigest: digest, fetchImpl })
      .then((value) => {
        setDeletingId('')
        setConfirmingId('')
        const deletedAnnotations = value !== null && value !== undefined && value.annotations === true
        notify('ok', UI_TEXT.delete.done + target + '.html' + (deletedAnnotations ? '（含旁注）' : '（本来没有旁注）'))
        if (pageId === target) setPageId('')
        setListToken((token) => token + 1)
        return true
      })
      .catch((error) => {
        setDeletingId('')
        const hint = errorHintOf(error)
        notify('error', errorMessageOf(error, '删除页面失败') + (hint === '' ? '' : ' · ' + hint))
        return false
      })
  }, [deletingId, fetchImpl, list.pages, list.status, notify, pageId, projectPath])

  /** 重新载入当前页（丢弃本地旁注草稿，按磁盘版本重读）。 */
  const reloadPage = useCallback(() => {
    if (pageId === '') return
    setListToken((token) => token + 1)
    setItem((previous) => ({ status: 'loading', id: pageId, page: previous?.page ?? null }))
    fetchUiPageItem({ projectPath, id: pageId, fetchImpl })
      .then((value) => {
        setItem({ status: 'ready', ...value })
        setAnnotations(uiNormalizeAnnotations(value.annotations, value.page.id, value.page.digest))
        savedAnnotationsDigestRef.current = value.annotationsDigest
        setDirty(false)
        setSelection('')
        setTree(null)
        setPending(null)
        setDiff(null)
        notify('ok', '已重新载入磁盘版本。')
      })
      .catch((error) => {
        setItem({ status: 'error', id: pageId, error: { code: uiAsString(error?.code), message: errorMessageOf(error, '读取页面失败') } })
      })
  }, [projectPath, pageId, notify])

  /** 选中元素（data-vs-id）；空串 = 取消选中。换元素时关掉检索菜单（旧候选已不属于这一格）。 */
  const selectElement = useCallback((vsId) => {
    setSelection(uiAsString(vsId))
    mentionField.mentionClose()
  }, [mentionField.mentionClose])

  /** iframe 解析出的元素树（含真实 DOM 引用，高亮 / 占位用它）。 */
  const onTreeBuilt = useCallback((rows, ids) => {
    setTree({ rows, ids })
  }, [])

  /** 选中元素当前的提示词（没写过 = 空串）。 */
  const promptOfSelection = uiAsString(
    (Array.isArray(annotations.items) ? annotations.items : [])
      .find((entry) => entry.kind === UI_KIND_PROMPT && entry.target === selection)?.prompt,
  )

  /** 写 / 清空选中元素的提示词（空串 = 删除这条提示词）。 */
  const setPrompt = useCallback((text) => {
    if (!isUiKebab(selection)) return
    setAnnotations((previous) => ({
      ...previous,
      items: uiUpsertPrompt(previous.items, selection, text, new Date().toISOString()),
    }))
    setDirty(true)
    setMessage(null)
  }, [selection])

  /** 插入占位旁注（组件库拖放 / 点击）。 */
  const insertComponent = useCallback((componentId, position) => {
    const component = uiAsString(componentId)
    if (component === '') return
    const parent = uiAsString(position?.parent) || 'body'
    const requested = Number.isInteger(position?.index) ? position.index : 0
    const normalized = tree === null
      ? { parent, index: requested }
      : uiInsertPositionOf(tree.rows, parent, requested)
    const input = {
      parent: normalized.parent,
      index: normalized.index,
      component,
      prompt: uiComponentPromptOf(component),
    }
    setAnnotations((previous) => ({ ...previous, items: uiAddInsert(previous.items, input, new Date().toISOString()) }))
    setDirty(true)
    notify('ok', '已插入占位「' + uiComponentLabelOf(component) + '」：保存后 AI 会按它补真实结构。')
  }, [tree, notify])

  const markDone = useCallback((id) => {
    setAnnotations((previous) => ({ ...previous, items: uiSetStatus(previous.items, id, UI_STATUS_DONE) }))
    setDirty(true)
  }, [])

  const reopenItem = useCallback((id) => {
    setAnnotations((previous) => ({ ...previous, items: uiSetStatus(previous.items, id, UI_STATUS_OPEN) }))
    setDirty(true)
  }, [])

  const removeItem = useCallback((id) => {
    setAnnotations((previous) => ({ ...previous, items: uiRemoveItem(previous.items, id) }))
    setDirty(true)
  }, [])

  const setItemPrompt = useCallback((id, text) => {
    setAnnotations((previous) => ({ ...previous, items: uiSetPrompt(previous.items, id, text) }))
    setDirty(true)
  }, [])

  const clearMessage = useCallback(() => setMessage(null), [])

  /** 保存旁注（唯一写盘点）。 */
  const save = useCallback(() => {
    const current = item
    if (current === null || current.status !== 'ready' || saving) return Promise.resolve(false)
    if (!dirty) {
      notify('ok', '没有需要保存的改动。')
      return Promise.resolve(false)
    }
    setSaving(true)
    const document = {
      format: UI_ANNOTATIONS_FORMAT,
      page: current.page.id,
      baseHtmlDigest: current.page.digest,
      updatedAt: '',
      items: annotations.items,
    }
    return saveUiAnnotations({
      projectPath,
      id: current.page.id,
      annotations: document,
      baseHtmlDigest: current.page.digest,
      baseAnnotationsDigest: savedAnnotationsDigestRef.current,
      fetchImpl,
    })
      .then((value) => {
        setSaving(false)
        savedAnnotationsDigestRef.current = value.digest
        setItem((previous) => (previous === null ? previous : { ...previous, annotationsDigest: value.digest, annotationsUpdatedAt: value.updatedAt }))
        setDirty(false)
        notify('ok', '旁注已保存（页面 HTML 未改动）。')
        setListToken((token) => token + 1)
        return true
      })
      .catch((error) => {
        setSaving(false)
        const code = uiAsString(error?.code)
        const hint = errorHintOf(error)
        notify('error', errorMessageOf(error, '保存注解失败') + (hint === '' ? '' : ' · ' + hint))
        if (code === 'SKETCH_STALE' || code === 'SKETCH_ANNOTATIONS_STALE') setDirty(true)
        return false
      })
  }, [annotations.items, dirty, fetchImpl, item, notify, projectPath, saving])

  /**
   * 一键把当前页面的位置 + 待处理标注发给中栏会话（R-72 / 提案 0068）。
   *
   * 有未保存草稿时先走 `save()`：否则 AI 改完页面，用户再保存就会撞 `SKETCH_STALE`，
   * 而「重新载入」会丢掉这份草稿。按钮文案由 View 按 `dirty` 显示「保存并发送」。
   * 投递只发文本，不写任何文件；失败只 toast（缺会话服务 / 服务异常都不抛穿）。
   */
  const sendAnnotations = useCallback((scene) => {
    const current = item
    if (current === null || current.status !== 'ready' || sending || saving || sendingRef.current) {
      return Promise.resolve(false)
    }
    const openItems = (Array.isArray(annotations.items) ? annotations.items : [])
      .filter((entry) => uiAsString(entry?.status) === UI_STATUS_OPEN)
    if (openItems.length === 0) {
      notify('ok', '本页没有待处理标注：先选中元素写提示词，再发送。')
      return Promise.resolve(false)
    }
    if (sendToSessionImpl === null) {
      notify('error', '发送失败：宿主没有提供会话服务（重启该 profile 的 GUI 后再试）。')
      return Promise.resolve(false)
    }
    const deliver = () => {
      const text = uiSessionMessageOf({
        projectPath,
        pageId: current.page.id,
        pageTitle: current.page.title,
        items: annotations.items,
        danglingIds: uiDanglingItems(annotations.items, uiElementIdsOf(current.page.html)).map((entry) => entry.id),
        // R-100：告诉 AI 这条标注是在哪个变体 / 覆盖层里提的（隐藏场景里的元素也能被定位）。
        scene: uiIsObject(scene) ? scene : null,
      })
      return Promise.resolve()
        .then(() => sendToSessionImpl(text))
        .then(() => {
          notify('ok', '已发送到当前会话（' + String(openItems.length) + ' 条标注）。')
          return true
        })
    }
    sendingRef.current = true
    setSending(true)
    const start = dirty === true ? save() : Promise.resolve(true)
    return start
      .then((saved) => (saved === true ? deliver() : false))
      .catch((error) => {
        notify('error', '发送失败：' + errorMessageOf(error, '会话不可用'))
        return false
      })
      .then((value) => {
        sendingRef.current = false
        setSending(false)
        return value
      })
  }, [annotations.items, dirty, item, notify, projectPath, save, sendToSessionImpl, saving, sending])

  /** 检查更新：读磁盘版本，变了就放进 pending 让用户看差异 / 重新载入（不自动覆盖草稿）。 */
  const checkUpdates = useCallback(() => {
    const current = item
    if (current === null || current.status !== 'ready') return Promise.resolve(false)
    return fetchUiPageItem({ projectPath, id: current.page.id, fetchImpl })
      .then((value) => {
        if (value.page.digest === current.page.digest) {
          notify('ok', '页面没有变化。')
          return false
        }
        const rows = uiDiffText(current.page.html, value.page.html)
        setPending(value)
        setDiff({ rows, summary: uiDiffSummaryOf(rows) })
        notify('ok', '页面已被更新：看差异后点「重新载入」应用（本地草稿不会被覆盖）。')
        return true
      })
      .catch((error) => {
        notify('error', errorMessageOf(error, '检查更新失败'))
        return false
      })
  }, [fetchImpl, item, notify, projectPath])

  /** 应用 pending 版本（丢弃本地旁注草稿；这是用户显式动作）。 */
  const applyPending = useCallback(() => {
    if (pending === null) return
    setItem({ status: 'ready', ...pending })
    setAnnotations(uiNormalizeAnnotations(pending.annotations, pending.page.id, pending.page.digest))
    savedAnnotationsDigestRef.current = pending.annotationsDigest
    setDirty(false)
    setSelection('')
    setTree(null)
    setPending(null)
    setDiff(null)
    notify('ok', '已应用磁盘上的新版本。')
  }, [pending, notify])

  const dismissDiff = useCallback(() => setDiff(null), [])

  // 重新载入 / 切页时 `item.page` 还留着上一版：加载中继续用它渲染与判定（R-69 / 提案 0065）。
  // 只认 status === 'ready' 的话，这段空窗期会让预览闪白、所有标注瞬间「悬空」、
  // 页面问题变成「页面文件是空的」——每次刷新都先弹几条假横幅再收掉。
  const page = item !== null && uiIsObject(item.page) ? item.page : null
  const html = uiPageHtmlOf(item)
  const pageDigest = page === null ? '' : uiAsString(page.digest)
  const idsOfPage = useMemo(() => uiElementIdsOf(html), [html])
  // 场景声明（R-100）：变体轴 / 覆盖层 / id → 所在场景。画布场景栏与标注面板都从这一份读，不各解析一遍。
  const sceneInfo = useMemo(() => uiSceneOf(html), [html])
  // 读失败（没有 page）不判页面问题 / 悬空：没有页面，就没有「页面是空的」这回事。
  const problems = useMemo(() => (page === null ? [] : uiPageProblemList(html)), [html, page])
  const dangling = useMemo(() => (page === null ? [] : uiDanglingItems(annotations.items, idsOfPage)), [annotations.items, idsOfPage, page])
  const counts = useMemo(() => uiAnnotationCountsOf(annotations.items), [annotations.items])
  // 目录树（R-92）+ 状态（R-93）：已失效不进主树；状态视图按当前筛选平铺。
  const mainPages = useMemo(() => uiPageMainPagesOf(list.pages), [list.pages])
  const pageTree = useMemo(() => uiPageTreeOf(mainPages, list.parents), [mainPages, list.parents])
  const pageRows = useMemo(() => uiPageRowsOf(pageTree, collapsedGroups), [collapsedGroups, pageTree])
  const pageTrail = useMemo(() => uiPageTrailOf(pageId, list.pages, list.parents), [list.pages, list.parents, pageId])
  const statusCounts = useMemo(() => uiPageStatusCountsOf(list.pages), [list.pages])
  const statusPages = useMemo(() => uiPageStatusPagesOf(list.pages, statusFilter), [list.pages, statusFilter])
  const pageStatus = useMemo(() => uiPageStatusForIdOf(list.pages, pageId), [list.pages, pageId])
  const toggleGroup = useCallback((id) => {
    const target = uiAsString(id)
    if (target === '') return
    setCollapsedGroups((previous) => {
      const next = { ...previous }
      if (next[target] === true) delete next[target]
      else next[target] = true
      return next
    })
  }, [])
  const selectedRow = useMemo(() => (tree === null ? null : uiRowOfVsId(tree.rows, selection)), [selection, tree])
  /**
   * 选中元素写的跨页记号（R-94）：树行 nav + 清单 → { id, title, exists }；
   * 没写 / 写的是非法 id 时为 null（选中卡不画那一行）。
   */
  const selectedNav = useMemo(() => {
    const navId = selectedRow === null || selectedRow === undefined ? '' : uiAsString(selectedRow.nav)
    return navId === '' ? null : uiNavTargetOf(list.pages, navId)
  }, [list.pages, selectedRow])
  const selectedAnnotation = useMemo(
    () => (Array.isArray(annotations.items) ? annotations.items : []).find(
      (entry) => entry.kind === UI_KIND_PROMPT && entry.target === selection,
    ) ?? null,
    [annotations.items, selection],
  )

  return {
    projectPath,
    list,
    listToken,
    pageTree,
    pageRows,
    pageTrail,
    collapsedGroups,
    toggleGroup,
    statusFilter,
    statusCounts,
    statusPages,
    pageStatus,
    selectStatusFilter,
    // R-94：跨页跳转（页面里写了 data-vs-nav 的元素 → 换页；退回用页态头的父级面包屑）
    pageTitles,
    selectedNav,
    navigateTo,
    pageId,
    item,
    html,
    sceneInfo,
    pageIdOfPage: item !== null && item.status === 'ready' ? item.page.id : '',
    pageTitle: item !== null && item.status === 'ready' && item.page.title !== '' ? item.page.title : pageId,
    pageDigest,
    annotations,
    items: annotations.items,
    counts,
    // R-99：设计说明（只读；有 notes 才出 chip，坏文件只给 notesError 不阻断页面）
    notes: item !== null && uiIsObject(item.notes) ? item.notes : null,
    notesError: item !== null && uiIsObject(item.notesError) ? item.notesError : null,
    notesStale: item !== null && item.notesStale === true,
    notesDigest: item !== null ? uiAsString(item.notesDigest) : '',
    // R-101：页面尺寸（有 size 才出「自定义」徽标；坏文件只给 sizeError）
    size: item !== null && uiIsObject(item.size) ? item.size : null,
    sizeDigest: item !== null ? uiAsString(item.sizeDigest) : '',
    sizeUpdatedAt: item !== null ? uiAsString(item.sizeUpdatedAt) : '',
    sizeError: item !== null && uiIsObject(item.sizeError) ? item.sizeError : null,
    sizeSaving,
    // R-77：`/` 技能 / `@` 页面检索（标注输入用）
    skills: pageSkills,
    skillsError: item !== null ? uiAsString(item.skillsError) : '',
    ...mentionField,
    dirty,
    saving,
    sending,
    deletingId,
    confirmingId,
    selection,
    selectedRow,
    selectedAnnotation,
    promptOfSelection,
    tree,
    problems,
    dangling,
    message,
    pending,
    diff,
    reloadList,
    askDelete,
    cancelDelete,
    deletePage,
    openPage,
    closePage,
    reloadPage,
    selectElement,
    onTreeBuilt,
    setPrompt,
    setItemPrompt,
    insertComponent,
    markDone,
    reopenItem,
    removeItem,
    clearMessage,
    notify,
    save,
    saveSize,
    sendAnnotations,
    checkUpdates,
    applyPending,
    dismissDiff,
  }
}
