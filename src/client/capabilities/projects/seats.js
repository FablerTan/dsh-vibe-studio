/**
 * dsh-vibe-studio — projects 能力：会话视图「项目」的座位装配（client，R-117 / 提案 0116）
 *
 * 宿主 `conversation.view` 是 list / session 槽：注册一项就多一个 View tab，同一时刻只渲染激活的那个
 * （与自带 chat / trajectory 并列，D103）。座位自带 `sessionId`，项目由会话的工作目录推出来（R-85）。
 *
 * 装配面只有两样东西从外面来（能力之间零 import，structure.md §3）：
 *   1. `sessions` —— 宿主 client 会话服务（推 workingDirectory 投影），注册闭包捕获；
 *   2. `skillsClient` —— skills 能力的同一份客户端封装（readProject / link / unlink / convert / migrate），
 *      由**组合根**注入（`bindSessionProjectSkills`），本能力不 import 别的能力、也不复制它的 HTTP 封装。
 * 可选第三样：`openWorkbench`（组合根给的「切到左栏工作台」）。拿不到时按钮只给文字引导，不假装切了。
 *
 * 缺 `slots` / `sessions` 只 warn、不注册——绝不半注册（INV-3）。注册失败不影响工作台与画布。
 */

/** 座位句柄（tab body 与注入面共用；缺服务时全是 undefined，视图侧照常降级）。 */
const sessionProjectSeats = {
  sessions: undefined,
  skills: undefined,
  openWorkbench: undefined,
  registered: false,
}

/**
 * 组合根注入 skills 能力的客户端封装（同一份 `skill-api` + 归一函数，不复制）。
 * @param {any} client `{ readProject, link, unlink, convert, migrate }`
 */
function bindSessionProjectSkills(client) {
  sessionProjectSeats.skills = client !== null && typeof client === 'object' ? client : undefined
}

/**
 * 组合根注入「切到左栏工作台」动作（拿不到就传 undefined：视图只给文字引导）。
 * @param {(() => boolean) | undefined} open
 */
function bindSessionProjectWorkbench(open) {
  sessionProjectSeats.openWorkbench = typeof open === 'function' ? open : undefined
}

/**
 * tab body：把宿主服务与注入面接进视图（视图不认识 ctx）。
 * 宿主当前宿主版本若没有 `inject`，`props.sessionId` 仍是官方形状（注册时 inject 已声明），两边都读。
 */
function SessionProjectSeat(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  return h(SessionProjectView, {
    sessionId: source.sessionId,
    sessions: sessionProjectSeats.sessions,
    skillsClient: sessionProjectSeats.skills,
    onOpenWorkbench: sessionProjectSeats.openWorkbench,
  })
}

/**
 * 注册会话视图「项目」。
 * @param {any} ctx client 组合根 context（Cordis）
 * @param {{ warn?: (message: string, ...rest: any[]) => void }} [options]
 * @returns {boolean} 是否发起了注册（服务缺失 / 形状不对时返回 false，不抛）
 */
function registerSessionProjectView(ctx, options) {
  if (ctx === null || typeof ctx !== 'object') return false
  if (typeof ctx.inject !== 'function') return false
  const warn = options !== null && typeof options === 'object' && typeof options.warn === 'function'
    ? options.warn
    : () => {}

  const register = (scope) => {
    if (sessionProjectSeats.registered) return
    const slots = scope === null || scope === undefined ? undefined : scope.slots
    const sessions = scope === null || scope === undefined ? undefined : scope.sessions
    if (sessions === null || sessions === undefined) {
      warn('宿主没有会话服务（sessions）：会话视图「项目」未注册（降级，不致命）。')
      return
    }
    if (slots === null || slots === undefined || typeof slots.register !== 'function') {
      warn('宿主没有 slots 服务：会话视图「项目」未注册（降级，不致命）。')
      return
    }
    sessionProjectSeats.sessions = sessions
    const registerSlot = () => {
      slots.register({
        name: SESSION_PROJECT_SLOT,
        id: SESSION_PROJECT_VIEW_ID,
        order: SESSION_PROJECT_VIEW_ORDER,
        label: () => SESSION_PROJECT_VIEW_LABEL,
        // 座位自带会话身份：视图据此推项目，不需要再问「看哪条会话」。
        inject: (sessionId) => ({ sessionId }),
      }, SessionProjectSeat)
      sessionProjectSeats.registered = true
    }
    try {
      // 宿主的口径：座位由占用者声明，注册方先等槽出现（`slots.inject(name, cb)`，与 ui-chat 一致）；
      // 老宿主没有 slots.inject 时直接注册（注册失败只 warn）。
      if (typeof slots.inject === 'function') slots.inject(SESSION_PROJECT_SLOT, registerSlot)
      else registerSlot()
    } catch (error) {
      sessionProjectSeats.registered = false
      warn('注册会话视图「项目」失败（降级，不致命）:', error)
    }
  }

  try {
    // 等宿主把两个服务备齐再注册；老宿主没有 sessions → 回调永不触发（不注册、不抛）。
    ctx.inject(['slots', 'sessions'], register)
    return true
  } catch {
    return false
  }
}
