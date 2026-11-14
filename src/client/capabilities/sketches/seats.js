/**
 * dsh-vibe-studio — sketches 能力：右栏座位装配（client，R-60 / 提案 0056）
 *
 * v0.44.0 之前这里是「注册一页 + 一个 client 能力描述符」，页面挂在中栏 `main` 面板；
 * v0.45.0（R-60）起改成**右栏 tab**（与当前会话同屏），两步走（宿主既有口径）：
 *
 *   1. `ctx.sidebarRightTabs.register({ id, kind, guide })` —— 声明 tab 类型 + 空右栏引导页里的入口卡；
 *   2. `ctx.slots.inject('sidebar.right.pane.tab', …register({ key: id }))` —— 注册 body（keyed/session，risk=none）。
 *
 * 另外在会话头部动作条（`conversation.session.header.actions`，list/session）加一个一键入口。
 * v0.47.0（R-62）起不再透传 `sidebarRight.float/dock`：画布按页面比例自适应摆放后，顶栏的
 * 「浮窗 / 回右栏」按钮已去掉；宿主自己「把 tab 拖出右栏」的能力不受影响。
 * 三个宿主服务（`sidebarRight` / `sidebarRightTabs` / `sessions`）都走 `ctx.inject`：
 * 缺任何一个都只记 warn、不注册——绝不 crash boot（INV-3），也绝不半注册（没有 body 的 tab 类型会开空白页）。
 *
 * 能力之间零 import：项目读面（`fetchProjects`）由组合根注入（app.js 接线，同 D30 readTasks 口径）。
 */

/** 宿主服务句柄（画布 body / 头部按钮共用；缺服务时全是 undefined，视图侧照常降级）。 */
const uiCanvasSeats = {
  sidebarRight: undefined,
  sessions: undefined,
  fetchProjects: null,
  registered: false,
}

/**
 * 把一段文本投递到指定会话（中栏）——画布「发送给会话」的唯一出口（R-72 / 提案 0068）。
 *
 * 走宿主 client 的会话作用域服务（composer 用的同一条路）：`sessions.scope(id).get('conversation').send(text)`，
 * 投递模式由 `IConversation.send` 固定为 queue（AI 正在跑时排队，不打断当前回合）。
 * 任何缺失 / 异常都收敛成 rejected promise，由 ViewModel 弹 toast——画布其余功能不受影响（INV-3）。
 *
 * @param {any} sessions `ctx.sessions`（座位注入；缺服务为 undefined）
 * @param {string} sessionId 当前右栏 tab 所属会话
 * @param {string} text 已组装好的消息文本
 * @returns {Promise<void>}
 */
function uiCanvasSendToSession(sessions, sessionId, text) {
  return Promise.resolve().then(() => {
    const id = asString(sessionId)
    const content = asString(text)
    if (id === '') throw new Error('没有可发送的会话（右栏画布没有绑定会话）。')
    if (content === '') throw new Error('没有可发送的内容。')
    if (sessions === null || sessions === undefined || typeof sessions.scope !== 'function') {
      throw new Error('宿主没有提供会话服务（sessions）。')
    }
    let scope
    try {
      scope = sessions.scope(id)
    } catch {
      scope = undefined
    }
    if (scope === null || scope === undefined || typeof scope.get !== 'function') {
      throw new Error('找不到当前会话（可能已关闭）。')
    }
    let conversation
    try {
      conversation = scope.get('conversation')
    } catch {
      conversation = undefined
    }
    if (conversation === null || conversation === undefined || typeof conversation.send !== 'function') {
      throw new Error('宿主没有提供会话发送服务（conversation）。')
    }
    return conversation.send(content)
  })
}

/** tab body 座位：把宿主服务与组合根注入的项目读面接进画布（视图不认识 ctx）。 */
function UiCanvasSeat(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  // 画布自己不再需要 tab 级信息：摆放由「页面固有比例 + 右栏宽度」决定，与浮窗态无关（v0.47.0 / R-62）。
  const sendToSession = useCallback(
    (text) => uiCanvasSendToSession(uiCanvasSeats.sessions, source.sessionId, text),
    [source.sessionId],
  )
  return h(UiCanvas, {
    sessionId: source.sessionId,
    sessions: uiCanvasSeats.sessions,
    fetchProjects: uiCanvasSeats.fetchProjects,
    sendToSession,
  })
}

/**
 * 会话头部一键入口：点它把画布开在当前会话的右栏。
 * target 从按钮自己的 DOM 位置反推（`commandTarget`），所以不需要额外知道 sessionId。
 */
function UiCanvasHeaderAction() {
  const onClick = (event) => {
    const sidebarRight = uiCanvasSeats.sidebarRight
    if (sidebarRight === undefined || sidebarRight === null) return
    try {
      const element = event?.currentTarget ?? event?.target
      const target = typeof sidebarRight.commandTarget === 'function' ? sidebarRight.commandTarget(element) : undefined
      if (target === undefined || target === null) return
      if (typeof sidebarRight.openTabFromTarget === 'function') sidebarRight.openTabFromTarget(UI_CANVAS_TAB_KIND, target)
      else if (typeof sidebarRight.openTab === 'function') sidebarRight.openTab(UI_CANVAS_TAB_KIND, {})
    } catch {
      /* 宿主服务形状漂移：按钮点了没反应，不影响会话（降级不致命） */
    }
  }
  return h('button', {
    type: 'button',
    className: 'vibe-ui-seat-action',
    'data-vibe-ui-open': '',
    title: '打开 UI/UX 画布（右栏，与当前会话同屏）',
    onClick,
  },
  h(SketchesPanelIcon, { size: 16 }),
  h('span', { className: 'vibe-ui-seat-action-label' }, UI_TEXT.title),
  )
}

/**
 * 注册右栏画布（tab 类型 + body + 会话头部入口）。
 * @param {any} ctx client 组合根 context（Cordis）
 * @param {{ fetchProjects?: Function }} [deps] 组合根注入的项目读面
 * @returns {boolean} 是否发起了注册（服务缺失 / 形状不对时返回 false，不抛）
 */
function registerUiCanvas(ctx, deps) {
  const options = deps !== null && typeof deps === 'object' ? deps : {}
  uiCanvasSeats.fetchProjects = typeof options.fetchProjects === 'function' ? options.fetchProjects : null
  if (ctx === null || typeof ctx !== 'object') return false
  if (typeof ctx.inject !== 'function') return false

  const register = (scope) => {
    if (uiCanvasSeats.registered) return
    const tabs = scope === null || scope === undefined ? undefined : scope.sidebarRightTabs
    const slots = scope === null || scope === undefined ? undefined : scope.slots
    // 半注册比不注册更糟：tab 类型有声明却没有 body → 宿主开出一张空白页。三个都要齐。
    if (tabs === null || tabs === undefined || typeof tabs.register !== 'function') return
    if (slots === null || slots === undefined || typeof slots.register !== 'function') return
    uiCanvasSeats.registered = true
    uiCanvasSeats.sidebarRight = scope.sidebarRight
    uiCanvasSeats.sessions = scope.sessions
    try {
      tabs.register({
        id: UI_CANVAS_TAB_ID,
        kind: UI_CANVAS_TAB_KIND,
        // 每个 pane 一个画布：页面用画布顶栏的下拉切；切 tab / 切会话不丢未保存提示词。
        multiple: false,
        keepMounted: true,
        title: () => UI_TEXT.title,
        guide: [{
          id: 'open',
          order: 40,
          title: () => UI_TEXT.title,
          description: () => UI_TEXT.guide,
        }],
      })
    } catch {
      /* 类型注册失败：body 也不再注册，保持「要么都在、要么都不在」 */
      uiCanvasSeats.registered = false
      return
    }

    const registerSlot = (name, optionsOf, component) => {
      const doRegister = () => slots.register(optionsOf(), component)
      try {
        if (typeof slots.inject === 'function') slots.inject(name, doRegister)
        else doRegister()
      } catch {
        /* 单个座位失败不影响另一个（降级不致命） */
      }
    }
    registerSlot(UI_CANVAS_TAB_SLOT, () => ({ name: UI_CANVAS_TAB_SLOT, key: UI_CANVAS_TAB_ID }), UiCanvasSeat)
    registerSlot(
      UI_SESSION_ACTION_SLOT,
      () => ({ name: UI_SESSION_ACTION_SLOT, id: UI_SESSION_ACTION_ID, order: 40 }),
      UiCanvasHeaderAction,
    )
  }

  try {
    // 等宿主把这些服务备齐再注册；老宿主没有 sidebarRight / sidebarRightTabs → 回调永不触发（不注册、不抛）。
    ctx.inject(['slots', 'sidebarRight', 'sidebarRightTabs', 'sessions'], register)
    return true
  } catch {
    return false
  }
}
