/**
 * dsh-vibe-studio — remote 能力 ViewModel：手机访问弹层状态与动作（R-25 / 提案 0083）
 *
 * 只经 Model 发请求（remote-api），不直接 fetch、不碰 DOM（structure.md §3）。
 * 数据流：
 *  - 弹层挂载时读一次状态（只读）；动作成功后用回包替换本地状态，不整页重拉；
 *  - 配对码倒计时由 1s tick 驱动，过期后自动隐藏（host 的 TTL 才是判定方，这里只做展示）；
 *  - 所有写动作（开关 / 生成码 / 撤销）都来自用户点击（INV-5）。
 */

function useRemote(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const fetchImpl = settings.fetchImpl
  const [state, setState] = useState({
    phase: 'loading',
    status: null,
    error: null,
    actionError: null,
    notice: '',
    busy: '',
    code: '',
    codeExpiresAt: '',
    tick: Date.now(),
  })

  const load = useCallback(async () => {
    setState((current) => ({ ...current, phase: current.status === null ? 'loading' : 'refreshing', error: null }))
    try {
      const status = await fetchRemoteStatus({ fetchImpl })
      setState((current) => ({ ...current, phase: 'ready', status, error: null }))
      return status
    } catch (error) {
      setState((current) => ({ ...current, phase: 'ready', error, status: current.status }))
      return null
    }
  }, [fetchImpl])

  useEffect(() => {
    void load()
  }, [load])

  // 配对码倒计时：只在有码时起 1s tick（弹层关掉就随组件卸载清理）。
  const pairingActive = state.status !== null
    && state.status.pairing !== undefined
    && (state.status.pairing.active === true || state.code !== '')
  useEffect(() => {
    if (pairingActive !== true) return undefined
    const timer = setInterval(() => {
      setState((current) => ({ ...current, tick: Date.now() }))
    }, 1000)
    return () => clearInterval(timer)
  }, [pairingActive])

  /** 开关：写状态 + 起停监听都由 host 做；失败回滚成可读提示。 */
  const toggle = useCallback(async (nextEnabled) => {
    setState((current) => ({ ...current, busy: 'toggle', actionError: null, notice: '' }))
    try {
      const result = await setRemoteEnabled({ enabled: nextEnabled === true, fetchImpl })
      setState((current) => ({
        ...current,
        busy: '',
        status: result.status,
        notice: result.enabled === true
          ? (result.listening === true ? '已开启手机访问。' : '开关已保存，但网关没有在监听：' + (result.error === '' ? '检查端口后重试。' : result.error))
          : '已关闭手机访问：局域网端口已释放。',
      }))
      return result
    } catch (error) {
      setState((current) => ({ ...current, busy: '', actionError: error }))
      return null
    }
  }, [fetchImpl])

  const generate = useCallback(async () => {
    setState((current) => ({ ...current, busy: 'pairing', actionError: null, notice: '' }))
    try {
      const result = await startRemotePairing({ fetchImpl })
      setState((current) => ({
        ...current,
        busy: '',
        code: result.code,
        codeExpiresAt: result.expiresAt,
        notice: '',
        status: current.status === null
          ? current.status
          : {
            ...current.status,
            pairing: { active: true, expiresAt: result.expiresAt, remainingMs: result.ttlMs, attemptsLeft: 5 },
          },
      }))
      return result
    } catch (error) {
      setState((current) => ({ ...current, busy: '', actionError: error }))
      return null
    }
  }, [fetchImpl])

  const cancelPairing = useCallback(async () => {
    setState((current) => ({ ...current, busy: 'pairing', actionError: null }))
    try {
      await cancelRemotePairing({ fetchImpl })
      setState((current) => ({
        ...current,
        busy: '',
        code: '',
        codeExpiresAt: '',
        notice: '已作废当前的配对码。',
        status: current.status === null
          ? current.status
          : { ...current.status, pairing: { active: false, expiresAt: '', remainingMs: 0, attemptsLeft: 5 } },
      }))
      return true
    } catch (error) {
      setState((current) => ({ ...current, busy: '', actionError: error }))
      return false
    }
  }, [fetchImpl])

  const revoke = useCallback(async (input) => {
    const record = input !== null && typeof input === 'object' ? input : {}
    setState((current) => ({ ...current, busy: 'revoke', actionError: null, notice: '' }))
    try {
      const result = await revokeRemoteDevice({
        deviceId: record.deviceId,
        all: record.all === true,
        fetchImpl,
      })
      setState((current) => ({
        ...current,
        busy: '',
        notice: result.all === true
          ? '已撤销全部设备：它们需要重新配对。'
          : '已撤销这台设备：它的令牌立刻失效。',
        status: current.status === null ? current.status : { ...current.status, devices: result.devices },
      }))
      return result
    } catch (error) {
      setState((current) => ({ ...current, busy: '', actionError: error }))
      return null
    }
  }, [fetchImpl])

  const status = state.status
  const expiresAt = state.codeExpiresAt !== '' ? state.codeExpiresAt : (status === null ? '' : status.pairing.expiresAt)
  const countdown = pairingCountdownOf(expiresAt, state.tick)
  return {
    state,
    status,
    url: status === null ? '' : remoteUrlOf(status),
    code: state.code,
    countdown,
    pairingActive: status !== null && (status.pairing.active === true || state.code !== ''),
    reload: load,
    toggle,
    generate,
    cancelPairing,
    revoke,
  }
}
