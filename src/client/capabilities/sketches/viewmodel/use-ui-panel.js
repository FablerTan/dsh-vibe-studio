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

  const [list, setList] = useState(() => ({ status: 'idle', pages: [], error: null }))
  const [listToken, setListToken] = useState(0)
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
   * 标注输入里的 `/` 技能 / `@` 页面检索（R-77 / v0.64.0）。
   *
   * `mention` = 正在检索的那一格：`{ field: 'prompt' | 'insert', id（占位旁注 id）, kind, query, start, end }`；
   * `mentionIndex` 是键盘高亮的下标；`mentionCaret` 在插入后把光标放到记号之后（渲染层按 seq 执行一次）。
   * 菜单是**用户按键拉起**的，关掉（Esc / 选中 / 换元素 / 换页）后不再自己弹回来。
   */
  const [mention, setMention] = useState(null)
  const [mentionIndex, setMentionIndex] = useState(0)
  /**
   * 浮层锚点（R-78）：渲染层在输入时量好光标位置（画布坐标系 + 画布尺寸）报进来，
   * 菜单按它贴住触发符号。VM 只存不解释，夹取 / 上下翻转在 model/mention-anchor.js。
   */
  const [mentionAnchor, setMentionAnchor] = useState(null)
  const [mentionCaret, setMentionCaret] = useState({ seq: 0, field: '', id: '', at: 0 })
  const mentionSeqRef = useRef(0)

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
    setMessage(null)
    setPending(null)
    setDiff(null)
  }, [projectPath])

  // 1) 项目变化 / 手动刷新 → 重读清单（读面零写入）。
  useEffect(() => {
    if (projectPath === '') {
      setList({ status: 'ready', pages: [], error: null })
      return undefined
    }
    let alive = true
    setList((previous) => ({ status: 'loading', pages: previous.pages, error: null }))
    fetchUiPageList({ projectPath, fetchImpl })
      .then((value) => {
        if (!alive) return
        setList({ status: 'ready', pages: value.pages, error: null })
      })
      .catch((error) => {
        if (!alive) return
        setList({ status: 'error', pages: [], error: { code: uiAsString(error?.code), message: errorMessageOf(error, '读取页面清单失败') } })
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
        setMention(null)
        setMentionAnchor(null)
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

  /** 打开一页。 */
  const openPage = useCallback((id) => {
    setPageId(uiAsString(id))
    setConfirmingId('')
    setMessage(null)
  }, [])

  /** 回清单。 */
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
    setMention(null)
    setMentionAnchor(null)
  }, [])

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

  /**
   * 项目可引用的技能：`item` 读面增量返回（R-77；缺读面 / 读失败时为空数组）。
   * 用 `useMemo` 钉住引用：否则空数组每次渲染都是新引用，带着候选列表一起抖动。
   */
  const pageSkills = useMemo(() => (item !== null && Array.isArray(item.skills) ? item.skills : []), [item])
  /** 当前检索态的候选（技能 = 本项目技能；页面 = 同级其他页面，不含当前页）。 */
  const mentionOptions = useMemo(() => uiMentionOptionsOf(mention, {
    skills: pageSkills,
    pages: list.pages,
    currentPageId: pageId,
  }), [list.pages, mention, pageId, pageSkills])

  /**
   * 输入时刷新检索态（渲染层把 textarea 的全文与光标位置给进来）。
   * 只有「`/` 或 `@` 在行首 / 空白之后」才算检索（判据在 model/mention.js，视图不自己判断）。
   */
  const mentionInput = useCallback((field, id, text, caret, anchor) => {
    const next = uiMentionOf(text, caret)
    setMention(next === null ? null : { ...next, field: uiAsString(field), id: uiAsString(id) })
    setMentionAnchor(next === null ? null : (anchor !== null && typeof anchor === 'object' ? anchor : null))
    setMentionIndex(0)
  }, [])

  /** 关掉检索菜单（Esc / 换页 / 换元素）。 */
  const mentionClose = useCallback(() => {
    setMention(null)
    setMentionAnchor(null)
    setMentionIndex(0)
  }, [])

  /** 键盘上下移动高亮项（到头回绕；没有候选时不动）。 */
  const mentionMove = useCallback((delta) => {
    const size = mentionOptions.length
    if (size === 0) return
    const step = Number.isInteger(delta) ? delta : 0
    setMentionIndex((previous) => ((previous + step) % size + size) % size)
  }, [mentionOptions.length])

  /**
   * 选中候选：把「触发符 … 光标」替换成 `/技能id` / `@页面id` 写回对应提示词，并记住新光标位置。
   * 提示词仍是普通文本（旁注契约不变）；技能 / 页面引用就是这两个记号本身。
   * @param {number} [index] 候选下标（缺省 = 当前高亮项）
   * @returns {boolean} 是否真的写回了
   */
  const applyMention = useCallback((index) => {
    const state = mention
    if (state === null) return false
    const option = mentionOptions[Number.isInteger(index) ? index : mentionIndex]
    if (option === undefined) return false
    const items = Array.isArray(annotations.items) ? annotations.items : []
    const current = state.field === 'insert'
      ? uiAsString(items.find((entry) => entry?.id === state.id)?.prompt)
      : uiAsString(items.find((entry) => entry?.kind === UI_KIND_PROMPT && entry?.target === selection)?.prompt)
    const applied = uiMentionApplyOf(current, state, option)
    if (applied === null) return false
    if (state.field === 'insert') setItemPrompt(state.id, applied.text)
    else setPrompt(applied.text)
    setMention(null)
    setMentionAnchor(null)
    setMentionIndex(0)
    mentionSeqRef.current += 1
    setMentionCaret({ seq: mentionSeqRef.current, field: state.field, id: state.id, at: applied.caret })
    return true
  }, [annotations.items, mention, mentionIndex, mentionOptions, selection, setItemPrompt, setPrompt])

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
  const sendAnnotations = useCallback(() => {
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
  // 读失败（没有 page）不判页面问题 / 悬空：没有页面，就没有「页面是空的」这回事。
  const problems = useMemo(() => (page === null ? [] : uiPageProblemList(html)), [html, page])
  const dangling = useMemo(() => (page === null ? [] : uiDanglingItems(annotations.items, idsOfPage)), [annotations.items, idsOfPage, page])
  const counts = useMemo(() => uiAnnotationCountsOf(annotations.items), [annotations.items])
  const selectedRow = useMemo(() => (tree === null ? null : uiRowOfVsId(tree.rows, selection)), [selection, tree])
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
    pageId,
    item,
    html,
    pageIdOfPage: item !== null && item.status === 'ready' ? item.page.id : '',
    pageTitle: item !== null && item.status === 'ready' && item.page.title !== '' ? item.page.title : pageId,
    pageDigest,
    annotations,
    items: annotations.items,
    counts,
    // R-77：`/` 技能 / `@` 页面检索（标注输入用）
    skills: pageSkills,
    skillsError: item !== null ? uiAsString(item.skillsError) : '',
    mention,
    mentionAnchor,
    mentionOptions,
    mentionIndex,
    mentionCaret,
    mentionInput,
    mentionMove,
    mentionClose,
    applyMention,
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
    sendAnnotations,
    checkUpdates,
    applyPending,
    dismissDiff,
  }
}
