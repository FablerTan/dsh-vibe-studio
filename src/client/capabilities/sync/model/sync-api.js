/**
 * dsh-vibe-studio — sync 能力 HTTP 适配（client Model 层，R-115）
 *
 * 一个 operation 一个函数，路径都从 `SYNC_PATHS` 取；不拼业务判断、不碰 React / DOM。
 * 信封解析与错误分类复用 kernel 的 `requestEnvelope`（INV-2）。
 */

const syncApi = {
  /** 状态：开关 + 远端（不含凭据）+ 基线 + 上次结果。 */
  async readState(options) {
    const settings = options !== null && typeof options === 'object' ? options : {}
    return requestEnvelope(SYNC_PATHS.state, {
      fetchImpl: settings.fetchImpl,
      failureMessage: '读取同步状态失败。',
    })
  },

  /** 只读差异。 */
  async readPlan(options) {
    const settings = options !== null && typeof options === 'object' ? options : {}
    return requestEnvelope(SYNC_PATHS.plan, {
      fetchImpl: settings.fetchImpl,
      failureMessage: '读取差异失败。',
    })
  },

  /** 保存远端配置（`secret` 留空 = 沿用原值）。 */
  async saveRemote(input, options) {
    const settings = options !== null && typeof options === 'object' ? options : {}
    return requestEnvelope(SYNC_PATHS.remote, {
      method: 'POST',
      body: input !== null && typeof input === 'object' ? input : {},
      fetchImpl: settings.fetchImpl,
      failureMessage: '保存远端配置失败。',
    })
  },

  /** 清空远端配置（含凭据）。 */
  async clearRemote(options) {
    const settings = options !== null && typeof options === 'object' ? options : {}
    return requestEnvelope(SYNC_PATHS.remoteClear, {
      method: 'POST',
      body: {},
      fetchImpl: settings.fetchImpl,
      failureMessage: '清空远端配置失败。',
    })
  },

  /** 测试连接（只 PROPFIND，不写盘）。 */
  async connect(options) {
    const settings = options !== null && typeof options === 'object' ? options : {}
    return requestEnvelope(SYNC_PATHS.connect, {
      method: 'POST',
      body: {},
      fetchImpl: settings.fetchImpl,
      failureMessage: '测试连接失败。',
    })
  },

  /** 执行：返回 jobId。 */
  async apply(input, options) {
    const settings = options !== null && typeof options === 'object' ? options : {}
    return requestEnvelope(SYNC_PATHS.apply, {
      method: 'POST',
      body: input !== null && typeof input === 'object' ? input : {},
      fetchImpl: settings.fetchImpl,
      failureMessage: '启动同步失败。',
    })
  },

  /** 轮询 job：`?job=<id>&since=<n>`（与 projects 同一口径）。 */
  async readJob(jobId, since, options) {
    const settings = options !== null && typeof options === 'object' ? options : {}
    const id = asString(jobId)
    if (id === '') throw apiErrorOf('缺少 jobId，无法查询进度。', 'INVALID_INPUT')
    const offset = typeof since === 'number' && since > 0 ? since : 0
    return requestEnvelope(SYNC_PATHS.jobs + '?job=' + encodeURIComponent(id) + '&since=' + String(offset), {
      fetchImpl: settings.fetchImpl,
      failureMessage: '读取同步进度失败。',
    })
  },

  /** 取消 job（幂等）。 */
  async cancelJob(jobId, options) {
    const settings = options !== null && typeof options === 'object' ? options : {}
    const id = asString(jobId)
    if (id === '') return { jobId: '', status: '' }
    return requestEnvelope(SYNC_PATHS.cancel, {
      method: 'POST',
      body: { jobId: id },
      fetchImpl: settings.fetchImpl,
      failureMessage: '取消同步失败。',
    })
  },
}
