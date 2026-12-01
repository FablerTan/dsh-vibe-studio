/**
 * dsh-vibe-studio — sketches 能力 ViewModel：画布的场景状态（R-100 / 提案 0099）
 *
 * `{ axes, overlay }` 只活在内存、按页面 id 记（切页 / 换项目清空，记忆表在 constants 的
 * `uiCanvasMemory.scene` 里由 `uiSetSceneMemory` / `uiSceneMemoryOf` 读写）。
 * 场景声明从页面 HTML 解析（`ui.sceneInfo`，由 use-ui-panel 算一次），这里只做归一与切换动作。
 *
 * 切换只改运行时：不重载 iframe、不写任何文件（INV-5）；覆盖层是内容控制，不做第四种视图。
 *
 * 抽出来的原因（v0.106.0）：UiCanvas 单文件 1869 行时，「场景」这段状态与动作被夹在 40 多个
 * 无关的 state / effect 中间，改一处变体逻辑要滚过整份画布；行为与抽取前逐字一致。
 *
 * @param {{ sceneInfo?: any, pageId?: string, onSwap?: Function, selectElement?: Function }} options
 *   `onSwap` = 换场景后要一起做的复位（退出聚焦 + 收起浮动标注框），由画布那一层给，保持单一来源。
 * @returns {{ sceneInfo: any, sceneNow: any, sceneKey: string, sceneSummary: any,
 *   setScene: Function, applyScene: Function, pickSceneAxis: Function, pickSceneOverlay: Function,
 *   closeSceneOverlay: Function, activateSceneFor: Function }}
 */
function useUiCanvasScene(options) {
  const source = uiIsObject(options) ? options : {}
  const pageId = uiAsString(source.pageId)
  const onSwap = typeof source.onSwap === 'function' ? source.onSwap : uiNoop
  const selectElement = typeof source.selectElement === 'function' ? source.selectElement : uiNoop
  const sceneInfo = uiIsObject(source.sceneInfo)
    ? source.sceneInfo
    : { axes: [], overlays: [], targets: {}, issues: [], hasScene: false }

  const [scene, setScene] = useState(() => ({ axes: {}, overlay: '' }))
  const sceneNow = useMemo(() => uiSceneNormalizeOf(scene, sceneInfo), [scene, sceneInfo])
  const sceneKey = uiSceneKeyOf(sceneNow)
  const sceneSummary = useMemo(() => uiSceneSummaryOf(sceneInfo, sceneNow), [sceneInfo, sceneNow])
  const sceneNowRef = useRef(sceneNow)
  sceneNowRef.current = sceneNow
  const sceneInfoRef = useRef(sceneInfo)
  sceneInfoRef.current = sceneInfo

  /**
   * 应用一个场景（只写内存 + 退出聚焦 / 收起浮动框）：归一后存记忆；覆盖层开关也走这里。
   * 场景切换不重载 iframe、不写任何文件（INV-5）。
   */
  const applyScene = useCallback((next) => {
    const normalized = uiSceneNormalizeOf(next, sceneInfoRef.current)
    uiSetSceneMemory(pageId, normalized)
    setScene(normalized)
    onSwap()
  }, [onSwap, pageId])

  /** 切某个轴的值（其它轴保持）。 */
  const pickSceneAxis = useCallback((axis, value) => {
    const axisId = uiAsString(axis)
    if (axisId === '') return
    const current = sceneNowRef.current
    applyScene({ axes: { ...current.axes, [axisId]: uiAsString(value) }, overlay: current.overlay })
  }, [applyScene])

  /** 打开 / 关闭覆盖层（空串 = 回屏幕）；覆盖层不换页、不写历史。 */
  const pickSceneOverlay = useCallback((id) => {
    const current = sceneNowRef.current
    applyScene({ axes: current.axes, overlay: uiAsString(id) })
  }, [applyScene])

  /** 原生 <dialog> 自己关了（Esc / 点遮罩）：只同步状态，且只认「关的就是当前这一层」。 */
  const closeSceneOverlay = useCallback((id) => {
    const current = sceneNowRef.current
    const target = uiAsString(id)
    if (target !== '' && current.overlay !== target) return
    applyScene({ axes: current.axes, overlay: '' })
  }, [applyScene])

  /** 标注面板「所在场景」：切到目标所在场景并选中它（只改运行时 DOM）。 */
  const activateSceneFor = useCallback((vsId) => {
    const target = uiAsString(vsId)
    const next = uiSceneForTargetOf(sceneInfoRef.current, target)
    if (next !== null) applyScene(next)
    selectElement(target)
  }, [applyScene, selectElement])

  return {
    sceneInfo,
    sceneNow,
    sceneKey,
    sceneSummary,
    setScene,
    applyScene,
    pickSceneAxis,
    pickSceneOverlay,
    closeSceneOverlay,
    activateSceneFor,
  }
}
