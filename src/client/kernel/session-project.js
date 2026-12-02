/**
 * dsh-vibe-studio — client kernel：会话 → 项目（唯一实现源，R-117 / 提案 0116）
 *
 * 「项目 = 当前会话的**实际工作目录**」（R-85）：先读 `workingDirectory` 投影（工作树派单 = 工作树检出），
 * 再读会话列表快照里的同值投影，最后回退会话摘要的 header `cwd`。
 *
 * 这段解析 v0.108.0 之前长在 `sketches/viewmodel/use-ui-canvas.js`（R-60 / 提案 0056 起）；
 * 会话视图「项目」也要同一份口径，所以上移 kernel（INV-1：两能力共用一份，不各抄一遍）。
 * 纯函数 + 一个 hook：不碰 HTTP、不读写文件、不做业务判断；缺服务一律安全降级（INV-3）。
 */

/**
 * 从 sessions 服务读某个会话的摘要 `cwd`（DSH 的 header 原始项目目录；工作树派单时仍是源检出）。
 * @param {any} sessions `ctx.sessions`（缺服务时 undefined）
 * @param {string} sessionId
 * @returns {string} 绝对路径；缺服务 / 缺会话 / 坏字段都返回空串
 */
function sessionProjectCwdOf(sessions, sessionId) {
  const id = asString(sessionId)
  if (id === '' || sessions === null || sessions === undefined) return ''
  try {
    const list = sessions.list
    if (list === null || list === undefined || typeof list.getSnapshot !== 'function') return ''
    const snapshot = list.getSnapshot()
    const byId = snapshot === null || typeof snapshot !== 'object' ? null : snapshot.byId
    if (byId === null || byId === undefined || typeof byId !== 'object') return ''
    const summary = byId[id]
    return summary === null || summary === undefined || typeof summary !== 'object' ? '' : asString(summary.cwd)
  } catch {
    /* 宿主服务形状漂移：按「没有 cwd」处理，视图给空态 */
    return ''
  }
}

/**
 * 会话当前工作目录的**实时投影**（宿主 `workingDirectory`，工作树派单时从源检出切到工作树检出）。
 *
 * 只读；`sessions.binding(id)` 是宿主 client 会话服务上的公开方法（官方 ui-chat 的 `file-path.ts` 同款用法）。
 * 缺服务 / 未 materialize / 旧宿主没有这个投影都返回 null（调用方回退 header `cwd`），绝不抛（INV-3）。
 * @param {any} sessions `ctx.sessions`（缺服务时 undefined）
 * @param {string} sessionId
 * @returns {{ getSnapshot: Function, subscribe?: Function } | null} 有 `getSnapshot` 才算可用
 */
function sessionProjectWorkingDirectoryOf(sessions, sessionId) {
  const id = asString(sessionId)
  if (id === '' || sessions === null || sessions === undefined) return null
  if (typeof sessions.binding !== 'function') return null
  let binding
  try {
    binding = sessions.binding(id)
  } catch {
    return null
  }
  const session = asRecord(binding) === undefined ? null : binding.session
  const projections = session === null || typeof session !== 'object' ? null : (asRecord(session.projections) === undefined ? null : session.projections)
  if (projections === null || typeof projections.faceOf !== 'function') return null
  let face
  try {
    face = projections.faceOf('workingDirectory')
  } catch {
    return null
  }
  return face !== null && typeof face === 'object' && typeof face.getSnapshot === 'function' ? face : null
}

/**
 * 会话列表摘要里带的 `workingDirectory` 投影值（`projectionsBySession[id].values.workingDirectory`）。
 *
 * `sessions.binding` 不可用（会话未 materialize / 旧宿主）时的第二来源：列表快照里投影值随会话更新，
 * 但读不到「写入瞬时」，只作回退；读不出来返回空串。
 * @param {any} sessions
 * @param {string} sessionId
 * @returns {string}
 */
function sessionProjectProjectedCwdOf(sessions, sessionId) {
  const id = asString(sessionId)
  if (id === '' || sessions === null || sessions === undefined) return ''
  try {
    const list = sessions.list
    if (list === null || list === undefined || typeof list.getSnapshot !== 'function') return ''
    const snapshot = list.getSnapshot()
    const bySession = snapshot === null || typeof snapshot !== 'object' ? null : snapshot.projectionsBySession
    if (bySession === null || bySession === undefined || typeof bySession !== 'object') return ''
    const entry = bySession[id]
    const values = entry === null || entry === undefined || typeof entry !== 'object' ? null : entry.values
    if (values === null || typeof values !== 'object') return ''
    return asString(values.workingDirectory)
  } catch {
    return ''
  }
}

/**
 * 项目路径 = 会话的**实际工作目录**（R-85 / 提案 0081，R-117 起上移 kernel）。
 * @param {any} sessions
 * @param {string} sessionId
 * @returns {string} 绝对路径；都读不到返回空串（视图给「没有工作目录」空态）
 */
function sessionProjectPathOf(sessions, sessionId) {
  const face = sessionProjectWorkingDirectoryOf(sessions, sessionId)
  if (face !== null) {
    try {
      const current = asString(face.getSnapshot())
      if (current !== '') return current
    } catch {
      /* 投影坏了按「没有」处理，走下一来源 */
    }
  }
  const projected = sessionProjectProjectedCwdOf(sessions, sessionId)
  if (projected !== '') return projected
  return sessionProjectCwdOf(sessions, sessionId)
}

/** 项目展示名 = 路径尾段（不读 `/projects` 清单：项目就是会话的工作目录）。 */
function sessionProjectNameOf(projectPath) {
  const target = asString(projectPath).replace(/[\\/]+$/, '')
  if (target === '') return ''
  const parts = target.split(/[\\/]/).filter((part) => part !== '')
  return parts.length > 0 ? parts[parts.length - 1] : target
}

/**
 * 会话绑定：项目 = 当前会话的实际工作目录。
 *
 * 订阅 `workingDirectory` 投影：会话被工作树服务切走 / 切回时视图自动换项目，不必关开 tab；
 * 订阅失败只退化成「不跟随」（projectPath 每次渲染仍按投影 + 回退计算，绝不抛）。
 * @param {{ sessionId?: string, sessions?: any }} input
 * @returns {{ sessionId: string, projectPath: string, projectName: string }}
 */
function useSessionProject(input) {
  const settings = input !== null && typeof input === 'object' ? input : {}
  const sessionId = asString(settings.sessionId)
  const sessions = settings.sessions
  const [projectPath, setProjectPath] = useState(() => sessionProjectPathOf(sessions, sessionId))
  useEffect(() => {
    // 首帧 state 初始化时投影可能还没同步到位：挂载后再对一次。
    setProjectPath(sessionProjectPathOf(sessions, sessionId))
    const recompute = () => {
      setProjectPath(sessionProjectPathOf(sessions, sessionId))
    }
    // 两个来源都尽量订阅：投影面（写入即推送）+ 会话列表快照（投影值随清单刷新）。
    // 没有 subscribe 的来源直接跳过；订阅失败只退化成「不跟随」，不影响首帧算出来的项目。
    const sources = [sessionProjectWorkingDirectoryOf(sessions, sessionId)]
    const list = sessions !== null && typeof sessions === 'object' ? sessions.list : undefined
    if (list !== null && list !== undefined && typeof list === 'object') sources.push(list)
    const unsubscribes = []
    for (const source of sources) {
      if (source === null || source === undefined || typeof source.subscribe !== 'function') continue
      try {
        const unsubscribe = source.subscribe(recompute)
        if (typeof unsubscribe === 'function') unsubscribes.push(unsubscribe)
      } catch {
        /* 单个来源订阅失败不影响其它来源 */
      }
    }
    if (unsubscribes.length === 0) return undefined
    return () => {
      for (const unsubscribe of unsubscribes.splice(0)) {
        try {
          unsubscribe()
        } catch {
          /* 幂等清理 */
        }
      }
    }
  }, [sessionId, sessions])
  return { sessionId, projectPath, projectName: sessionProjectNameOf(projectPath) }
}
