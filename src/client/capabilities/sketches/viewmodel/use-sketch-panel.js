/**
 * dsh-vibe-studio — sketches 能力：面板级项目记忆与自动打开（client ViewModel，v0.39.0 / R-54）
 *
 * 从组合根下沉（提案 0050 路径 B1）：面板级「当前项目 / 上次草图」是 sketches 能力自己的会话内状态，
 * 按 D30 / D38 的纪律应留在能力内；组合根只调这两个 hook 并把结果组进 pageProps。
 *
 * 行为与 v0.37.0（R-51）完全一致：
 *  - 记忆是模块级、只在 GUI 会话内有效，不落浏览器存储（面板切换会重挂组件）；
 *  - 首次进入 / 记住的项目已不在清单 → 回落最近创建 / 纳管的项目，其次清单第一个；
 *  - 每个项目每次挂载只自动打开一次上次的草图，用户主动回清单不会被打断。
 * 不碰 React 之外的宿主服务，不读写项目文件（INV-2 / INV-5）。
 */

/** 面板记忆（模块级；与 proposal 0046 §4.1 的「切走再回来还是同一个项目 / 同一份草图」一致）。 */
const sketchPanelMemory = { projectPath: '', lastSketch: Object.create(null) }

/** 取项目展示名（清单里没有时退回路径尾段；空路径返回空串）。 */
function sketchProjectNameOf(projects, projectPath) {
  const target = asString(projectPath)
  if (target === '') return ''
  for (const project of Array.isArray(projects) ? projects : []) {
    if (asString(project.path) === target) {
      const displayName = asString(project.displayName)
      return displayName !== '' ? displayName : asString(project.dirName)
    }
  }
  const parts = target.split('/').filter((part) => part !== '')
  return parts.length > 0 ? parts[parts.length - 1] : target
}

/**
 * 面板级项目选中：初始值来自记忆；记住的项目失效时回落到最近项目 / 清单第一个。
 * @param {Array<{ path: string, displayName?: string, dirName?: string, recent?: boolean }>} projects
 */
function useSketchPanelSelection(projects) {
  const list = Array.isArray(projects) ? projects : []
  const [projectPath, setProjectPath] = useState(() => asString(sketchPanelMemory.projectPath))

  // 首次进入 / 没记住项目 / 记住的项目已经不在清单里（被移走 / 删掉）：
  // 落到最近创建 / 纳管的项目（与主页卡片同口径），其次清单第一个。
  useEffect(() => {
    if (list.length === 0) return
    const known = projectPath !== '' && list.some((project) => asString(project.path) === projectPath)
    if (known) return
    const fallback = list.find((project) => project.recent === true) || list[0]
    const target = fallback === undefined || fallback === null ? '' : asString(fallback.path)
    if (target === '' || target === projectPath) return
    sketchPanelMemory.projectPath = target
    setProjectPath(target)
  }, [projectPath, list])

  // 记住当前项目（跨面板重挂后回来还是它）。
  useEffect(() => {
    if (projectPath !== '') sketchPanelMemory.projectPath = projectPath
  }, [projectPath])

  const selectProject = useCallback((path) => {
    const target = asString(path)
    if (target === '' || target === projectPath) return
    setProjectPath(target)
  }, [projectPath])

  return { projectPath, selectProject }
}

/**
 * 记住「这个项目最近打开的那份草图」，并在每次挂载自动打开一次；用户主动回清单不打断。
 * @param {string} projectPath
 * @param {{ item: any, list: any, document: any, openSketch: Function }} editor
 */
function useSketchPanelAutoOpen(projectPath, editor) {
  useEffect(() => {
    const item = editor.item
    if (projectPath === '' || item === null || item === undefined) return
    if (item.status !== 'ready' || asString(item.id) === '') return
    sketchPanelMemory.lastSketch[projectPath] = asString(item.id)
  }, [editor.item, projectPath])

  const autoOpenedRef = useRef('')
  useEffect(() => {
    if (projectPath === '' || editor.list.status !== 'ready') return
    if (editor.document !== null) return
    if (autoOpenedRef.current === projectPath) return
    autoOpenedRef.current = projectPath
    const last = asString(sketchPanelMemory.lastSketch[projectPath])
    if (last === '') return
    const exists = (Array.isArray(editor.list.sketches) ? editor.list.sketches : []).some((entry) => asString(entry.id) === last)
    if (exists) editor.openSketch(last)
  }, [projectPath, editor.list, editor.document, editor.openSketch])
}
