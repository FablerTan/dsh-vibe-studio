/**
 * dsh-vibe-studio — sketches 能力 ViewModel：右栏画布的会话绑定（client，R-60 / 提案 0056）
 *
 * 另外两个纯函数（提案 0058 / R-62）在这里：「固有外框 → 竖 / 横」(`uiAspectOf`)、
 * 「竖横 + 右栏宽度 → 摆放」(uiCanvasLayoutOf)，以及预览舞台换算 `uiPreviewLayoutOf`。都是纯函数，探针直接测。
 *
 * 只负责两件与「宿主会话」有关的事，页面 / 旁注的数据与并发协议仍在 use-ui-panel.js：
 *
 *  1) 会话 → 项目：会话摘要的 `cwd` 就是工作目录（项目 = 目录），默认直接用它；
 *     不在被纳管清单里 → 画布给「未纳管」空态 + 顶栏手选（清单来自 `GET /projects`，
 *     由组合根注入 `fetchProjects`——能力之间零 import，跨能力接线只在组合根，同 D30 readTasks）。
 *  2) 「这个项目上次打开的页面」：模块级记忆，重开卡回到上次那页；不落浏览器存储。
 *
 * 不碰 React 之外的宿主服务、不读写项目文件（INV-2 / INV-5）；缺服务一律安全降级。
 */

/** 画布记忆（模块级；一次 GUI 会话内有效，切会话 / 重挂后回来还是同一页）。 */
const uiCanvasMemory = {
  lastPage: Object.create(null),
  /** 预览比例（提案 0057）：`{ width: 'fit' | 1280 | 1440, page: boolean }`，不落盘。 */
  zoom: { width: 'fit', page: false },
}

/**
 * 归一化预览比例：只认 `UI_ZOOM_WIDTH_LIST` 里的宽度档 + 布尔整页；非法值回落「自适应」（= 老行为）。
 * @param {any} value
 * @returns {{ width: string|number, page: boolean }}
 */
function uiZoomOf(value) {
  const source = uiIsObject(value) ? value : {}
  const width = UI_ZOOM_WIDTH_LIST.includes(source.width) ? source.width : 'fit'
  return { width, page: source.page === true }
}

/**
 * 预览比例（模块级记忆 + 本地状态；切页 / 重开卡仍用上次档位，不写任何文件）。
 * @returns {[{ width: string|number, page: boolean }, Function]}
 */
function useUiCanvasZoom() {
  const [zoom, setZoom] = useState(() => uiZoomOf(uiCanvasMemory.zoom))
  const update = useCallback((next) => {
    const value = uiZoomOf(next)
    uiCanvasMemory.zoom = value
    setZoom(value)
  }, [])
  return [zoom, update]
}

/**
 * 预览舞台尺寸换算（纯函数，探针直接测；不做 DOM 访问）：
 *
 *  - `fit`：宽度 = 预览舱宽，比例 1，高度 = 预览舱高 → 与 v0.45.1 完全一致（不加 transform）；
 *  - 固定宽度档：iframe 按该宽度布局（页面走桌面断点），等比缩到舱宽；高度 = 舱高 / 比例（页面内部滚动）；
 *  - `page`（整页）：iframe 高度 = 实测页面高度，比例取 min(舱宽/档宽, 舱高/页高) → 整页塞进舱内不滚动；
 *  - `fitWidth`（竖状摆放，提案 0058）：忽略档位，按页面**固有宽**渲染 + 整页缩进 → A / B 态都用它。
 *
 * @param {{ zoom?: any, boxWidth?: number, boxHeight?: number, pageHeight?: number, fitWidth?: number }} input
 * @returns {{ width: number, height: number, scale: number, scaledWidth: number, scaledHeight: number, scaled: boolean }}
 */
function uiPreviewLayoutOf(input) {
  const record = uiIsObject(input) ? input : {}
  const zoom = uiZoomOf(record.zoom)
  const boxWidth = Number(record.boxWidth) > 0 ? Number(record.boxWidth) : 0
  const boxHeight = Number(record.boxHeight) > 0 ? Number(record.boxHeight) : 0
  const pageHeight = Number(record.pageHeight) > 0 ? Number(record.pageHeight) : 0
  const fitWidth = Number(record.fitWidth) > 0 ? Math.round(Number(record.fitWidth)) : 0
  const targetWidth = fitWidth > 0 ? fitWidth : (zoom.width === 'fit' ? boxWidth : Number(zoom.width))
  if (!(targetWidth > 0)) return { width: 0, height: 0, scale: 1, scaledWidth: 0, scaledHeight: 0, scaled: false }
  const widthScale = boxWidth > 0 ? boxWidth / targetWidth : 1
  // 竖状摆放（fitWidth）恒为「按固有宽渲染 + 整页缩」；横状才看档位里的整页开关。
  const wholePage = (fitWidth > 0 || zoom.page === true) && pageHeight > 0
  const height = wholePage ? pageHeight : (boxHeight > 0 ? boxHeight / widthScale : 0)
  const scale = wholePage && height > 0 && boxHeight > 0 ? Math.min(widthScale, boxHeight / height) : widthScale
  const scaledWidth = Math.round(targetWidth * scale)
  const scaledHeight = Math.round(height * scale)
  return {
    width: Math.round(targetWidth),
    height: Math.round(height),
    scale,
    scaledWidth: scaledWidth > 0 ? scaledWidth : boxWidth,
    scaledHeight: scaledHeight > 0 ? scaledHeight : boxHeight,
    // 比例恰好 1 时不加 transform：避免无意义的栅格化差异（文字发虚）。
    scaled: Math.abs(scale - 1) > 0.001,
  }
}

/**
 * 固有外框 → 「竖状 / 横状」（提案 0058 / R-62）。纯函数：输入是 `uiIntrinsicBoxOf` 量出来的内容外框。
 *
 * 判据读 `UI_LAYOUT`：**先看宽**（超过 `intrinsicWidth` 说明是横状版心，再高也不竖着切），
 * **再看比例**（高 / 宽 ≥ `ratio`）。量不到 / 非法输入一律按横状（= 维持既有摆放，永不因为量不到就变形）。
 *
 * @param {{ width?: number, height?: number } | null | undefined} box
 * @returns {'portrait' | 'landscape'}
 */
function uiAspectOf(box) {
  const record = uiIsObject(box) ? box : {}
  const width = Number(record.width) || 0
  const height = Number(record.height) || 0
  if (!(width > 0) || !(height > 0)) return 'landscape'
  if (width > UI_LAYOUT.intrinsicWidth) return 'landscape'
  return height / width >= UI_LAYOUT.ratio ? 'portrait' : 'landscape'
}

/**
 * 摆放三态（提案 0058 / R-62）：竖状按右栏**内宽**分 A（side：预览左 + 面板右）/ B（focus：整栏预览 + 悬浮球）；
 * 横状或宽度未知 → C（stack：上预览 + 下两列 / 窄栏单列，与 v0.46.0 一致）。
 *
 * @param {{ aspect?: string, containerWidth?: number }} input containerWidth = 画布内宽（已去掉 padding）
 * @returns {'side' | 'focus' | 'stack'}
 */
function uiCanvasLayoutOf(input) {
  const record = uiIsObject(input) ? input : {}
  if (record.aspect !== 'portrait') return 'stack'
  const containerWidth = Number(record.containerWidth) || 0
  if (!(containerWidth > 0)) return 'stack'
  return containerWidth >= UI_LAYOUT.sideRail ? 'side' : 'focus'
}

/**
 * 从 sessions 服务读某个会话的工作目录。
 * @param {any} sessions `ctx.sessions`（缺服务时 undefined）
 * @param {string} sessionId
 * @returns {string} 绝对路径；缺服务 / 缺会话 / 坏字段都返回空串
 */
function uiSessionCwdOf(sessions, sessionId) {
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
    /* 宿主服务形状漂移：按「没有 cwd」处理，画布退化为手选 */
    return ''
  }
}

/** 项目展示名（清单里取 displayName / dirName，否则取路径尾段）。 */
function uiProjectNameOf(projects, projectPath) {
  const target = asString(projectPath)
  if (target === '') return ''
  for (const project of Array.isArray(projects) ? projects : []) {
    if (asString(project.path) !== target) continue
    const displayName = asString(project.displayName)
    if (displayName !== '') return displayName
    const dirName = asString(project.dirName)
    if (dirName !== '') return dirName
  }
  const parts = target.split('/').filter((part) => part !== '')
  return parts.length > 0 ? parts[parts.length - 1] : target
}

/**
 * 路径是否在被纳管清单里；清单为空（还没读到）时返回 true（当作「未知」，避免误报未纳管）。
 * @param {Array<{ path?: string }>} projects
 * @param {string} projectPath
 */
function uiProjectKnownOf(projects, projectPath) {
  const list = Array.isArray(projects) ? projects : []
  const target = asString(projectPath)
  if (target === '' || list.length === 0) return true
  return list.some((project) => asString(project.path) === target)
}

/**
 * 会话绑定：会话 cwd 作默认项目，用户可在顶栏改成清单里的其他项目。
 * @param {{ sessionId?: string, sessions?: any, fetchProjects?: Function }} input
 */
function useUiCanvasProject(input) {
  const settings = uiIsObject(input) ? input : {}
  const sessionId = uiAsString(settings.sessionId)
  const sessions = settings.sessions
  const fetchProjectsImpl = typeof settings.fetchProjects === 'function' ? settings.fetchProjects : null

  const [projects, setProjects] = useState(() => [])
  const [projectsStatus, setProjectsStatus] = useState(() => (fetchProjectsImpl === null ? 'unavailable' : 'idle'))
  const [manualProject, setManualProject] = useState('')
  const [projectsToken, setProjectsToken] = useState(0)

  // 项目清单只读一次（顶栏手选要用）；失败不影响主流程，只记错误态。
  useEffect(() => {
    if (fetchProjectsImpl === null) return undefined
    let alive = true
    setProjectsStatus('loading')
    Promise.resolve()
      .then(() => fetchProjectsImpl({}))
      .then((value) => {
        if (!alive) return
        const rows = value !== null && typeof value === 'object' && Array.isArray(value.projects) ? value.projects : []
        setProjects(rows)
        setProjectsStatus('ready')
      })
      .catch(() => {
        if (!alive) return
        setProjectsStatus('error')
      })
    return () => {
      alive = false
    }
  }, [fetchProjectsImpl, projectsToken])

  /** 会话 cwd：每次渲染读快照，便宜且幂等（会话切换时直接在下一帧生效）。 */
  const cwd = uiSessionCwdOf(sessions, sessionId)
  const projectPath = manualProject !== '' ? manualProject : cwd

  const selectProject = useCallback((path) => {
    setManualProject(asString(path))
  }, [])

  const reloadProjects = useCallback(() => {
    setProjectsToken((token) => token + 1)
  }, [])

  return {
    sessionId,
    cwd,
    projectPath,
    projectName: uiProjectNameOf(projects, projectPath),
    projects,
    projectsStatus,
    manual: manualProject !== '',
    managed: uiProjectKnownOf(projects, projectPath),
    selectProject,
    reloadProjects,
  }
}

/**
 * 记住「这个项目最近打开的那一页」，并在清单就绪后自动打开一次（重开卡回到上次那页）。
 * @param {string} projectPath
 * @param {Record<string, any>} ui useUiPanel() 的返回值
 */
function useUiCanvasPageMemory(projectPath, ui) {
  const item = ui === null || ui === undefined ? null : ui.item
  const openedRef = useRef('')
  const memory = uiCanvasMemory

  useEffect(() => {
    if (projectPath === '' || item === null || item === undefined || item.status !== 'ready') return
    const id = asString(item.page === null || item.page === undefined ? '' : item.page.id)
    if (id !== '') memory.lastPage[projectPath] = id
  }, [item, projectPath])

  useEffect(() => {
    if (projectPath === '' || ui === null || ui === undefined) return
    const list = ui.list
    if (list === null || list === undefined || list.status !== 'ready') return
    if (ui.pageId !== '') return
    if (openedRef.current === projectPath) return
    openedRef.current = projectPath
    const last = asString(memory.lastPage[projectPath])
    if (last === '') return
    const exists = (Array.isArray(list.pages) ? list.pages : []).some((entry) => asString(entry.id) === last)
    if (exists) ui.openPage(last)
  }, [projectPath, ui])
}
