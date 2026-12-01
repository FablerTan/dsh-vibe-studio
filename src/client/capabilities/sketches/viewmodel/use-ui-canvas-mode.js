/**
 * dsh-vibe-studio — sketches 能力 ViewModel：画布的运行态（交互预览 / 沉浸工作区 / 演示运行时）
 *
 * 三者都是**只活在内存**的画布运行态（不落盘、不记忆、不跨 tab）：
 *
 * - 交互预览（R-94 / R-97）：只切预览里页面的点击语义，页态头 / 四态摆放 / 页面框像素 / 面板全都不动；
 * - 沉浸工作区（R-98 / 提案 0097）：页面铺满整块画布，工具条 / 滑出面板 / 状态条浮在上面；
 * - 演示运行时（R-98）：那一态页面脚本真执行，但工具不可用（父页面读不到页面 DOM）。
 *
 * 三者互斥的边界只有一个：进沉浸退出交互，进交互 / 进沉浸都收起浮动框（`onCollapse`，由画布给），
 * 退出沉浸回标注运行时。**进入本身只读**，所以这里不拦未保存草稿——真正跳转时由
 * `uiNavGuardOf` 的 DIRTY 挡住。
 *
 * 抽出来的原因（v0.106.0）：UiCanvas 单文件 1869 行时，「运行态迁移」与「场景」「聚焦」「尺寸」
 * 这些正交状态挤在同一层作用域里；行为与抽取前逐字一致（探针 283 条断言覆盖）。
 *
 * @param {{ source?: any, notify?: Function, collapseFloats?: Function }} options
 *   `source` = 画布自己的 props（`onToggleHostFullscreen` 从这里取）；`notify` = 瞬时提示；
 *   `collapseFloats` = 收起聚焦 / 浮动标注框 / 排版菜单 / 尺寸浮层 / 设计说明（画布那一层给，单一来源）。
 * @returns {{ interactive: boolean, immersive: boolean, runtime: string, imTool: string,
 *   setInteractive: Function, setImmersive: Function, setRuntime: Function, setImTool: Function,
 *   enterInteractive: Function, exitInteractive: Function, enterImmersive: Function,
 *   exitImmersive: Function, toggleDemo: Function, pickImTool: Function, onToggleHostFullscreen: Function }}
 */
function useUiCanvasModes(options) {
  const source = uiIsObject(options) ? options : {}
  const props = uiIsObject(source.source) ? source.source : {}
  const notify = typeof source.notify === 'function' ? source.notify : uiNoop
  const collapseFloats = typeof source.collapseFloats === 'function' ? source.collapseFloats : uiNoop

  const [interactive, setInteractive] = useState(false)
  const [immersive, setImmersive] = useState(false)
  const [runtime, setRuntime] = useState(UI_RUNTIME_ANNOTATE)
  /** 当前工具（左条高亮 + 右侧面板内容）：'select' = 不开面板。 */
  const [imTool, setImTool] = useState('select')

  /**
   * 进入交互（R-97 / 提案 0096）：**不再拦未保存草稿**——进入本身只读、也不改布局，
   * 拦在这里只会让「面板就在眼前却先进不去」；真正跳转时仍由 `uiNavGuardOf` 的 DIRTY 挡住。
   */
  const enterInteractive = useCallback(() => {
    // 只清「预览的渲染范围 / 浮层」，**不动选中**：面板还在、还能继续标注，选中的上下文不该丢。
    collapseFloats()
    setInteractive(true)
  }, [collapseFloats])

  const exitInteractive = useCallback(() => {
    setInteractive(false)
  }, [])

  /**
   * 进沉浸（R-98）：页面铺满整块画布，工具条 / 滑出面板 / 状态条全部浮在上面（不占 iframe 像素）。
   * 交互预览与浮层都收起：沉浸的「真交互」由演示运行时负责，不留两套点击语义。
   */
  const enterImmersive = useCallback(() => {
    setInteractive(false)
    collapseFloats()
    setRuntime(UI_RUNTIME_ANNOTATE)
    setImTool('select')
    setImmersive(true)
  }, [collapseFloats])

  /** 退沉浸：回四态摆放的编辑面，演示运行时一并退出（下次进来从标注态开始）。 */
  const exitImmersive = useCallback(() => {
    setImmersive(false)
    setRuntime(UI_RUNTIME_ANNOTATE)
    setImTool('select')
  }, [])

  /**
   * 切运行时（R-98）：切换即重载 iframe——演示里滚动 / 输入状态不保留（首版进契约之外的取舍）。
   * 进演示时收面板：那一态父页面读不到页面 DOM，工具本来就没有对象。
   */
  const toggleDemo = useCallback(() => {
    setRuntime((current) => (current === UI_RUNTIME_DEMO ? UI_RUNTIME_ANNOTATE : UI_RUNTIME_DEMO))
    setImTool('select')
  }, [])

  /** 点工具：同一颗再点一次就收起（不占像素）；「选择」永远是「收起面板」。 */
  const pickImTool = useCallback((id) => {
    const next = uiAsString(id)
    const known = UI_IMMERSIVE_TOOLS.some((entry) => entry.id === next)
    if (!known) return
    setImTool((current) => (current === next || next === 'select' ? 'select' : next))
  }, [])

  /** 宿主全屏（探测式）：拿不到 sidebarRight 的 commandTarget / toggleFullscreen 就只做 tab 内沉浸。 */
  const onToggleHostFullscreen = useCallback((event) => {
    const toggle = typeof props.onToggleHostFullscreen === 'function' ? props.onToggleHostFullscreen : null
    const element = event?.currentTarget ?? event?.target ?? null
    let done = false
    if (toggle !== null) {
      try {
        done = toggle(element) === true
      } catch {
        done = false
      }
    }
    if (done !== true) notify('ok', UI_TEXT.immersive.fullscreenUnavailable)
  }, [props.onToggleHostFullscreen, notify])

  return {
    interactive,
    immersive,
    runtime,
    imTool,
    setInteractive,
    setImmersive,
    setRuntime,
    setImTool,
    enterInteractive,
    exitInteractive,
    enterImmersive,
    exitImmersive,
    toggleDemo,
    pickImTool,
    onToggleHostFullscreen,
  }
}
