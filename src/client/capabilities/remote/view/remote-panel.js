/**
 * dsh-vibe-studio — remote 能力 View：手机访问弹层（R-25 / 提案 0083）
 *
 * 只读呈现 + 三类写动作（开关 / 生成配对码 / 撤销设备），全部来自用户点击（INV-5）。
 * 不发请求、不做校验：动作与状态都在 ViewModel（useRemote），文案在 constants。
 */

/** ISO 时间 → 本地短时间（只做展示；解析失败给空串）。 */
function remoteTimeOf(iso) {
  const stamp = Date.parse(asString(iso))
  if (!Number.isFinite(stamp)) return ''
  const date = new Date(stamp)
  const pad = (value) => String(value).padStart(2, '0')
  return String(date.getMonth() + 1) + '-' + pad(date.getDate()) + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes())
}

/** 一台已配对设备：名称 / 平台 / 时间 / 撤销按钮。 */
function RemoteDeviceRow(props) {
  const device = props.device
  const remote = props.remote
  const busy = remote.state.busy !== ''
  const created = remoteTimeOf(device.createdAt)
  const seen = device.lastSeenAt === '' ? REMOTE_TEXT.neverSeen : REMOTE_TEXT.lastSeen + ' ' + remoteTimeOf(device.lastSeenAt)
  const meta = [device.platform, created === '' ? '' : '配对于 ' + created, seen].filter((item) => item !== '').join(' · ')
  return h('div', {
    className: 'vibe-remote-device',
    'data-vibe-remote-device': device.id,
    'data-revoked': device.revoked === true ? 'true' : 'false',
  },
  h('div', { className: 'vibe-remote-device-main' },
    h('span', { className: 'vibe-remote-device-name' },
      device.name,
      device.revoked === true ? h(Badge, { tone: 'muted' }, REMOTE_TEXT.deviceRevoked) : null,
    ),
    h('span', { className: 'vibe-remote-device-meta' }, meta),
  ),
  device.revoked === true
    ? null
    : h('button', {
      type: 'button',
      className: buttonClass('secondary'),
      disabled: busy,
      title: REMOTE_TEXT.revokeConfirm,
      onClick: () => void remote.revoke({ deviceId: device.id }),
    }, REMOTE_TEXT.revoke),
  )
}

/** 弹层主体：开关 / 地址 / 配对码 / 设备列表 / 只读说明。 */
function RemotePanel(props) {
  const remote = props.remote
  const state = remote.state
  const status = remote.status
  const busy = state.busy !== ''
  const loading = state.phase === 'loading'
  const enabled = status !== null && status.enabled === true
  const listening = status !== null && status.listening === true
  const devices = status === null ? [] : status.devices
  const liveDevices = devices.filter((device) => device.revoked !== true)
  const warnings = []
  if (status !== null && status.error !== '') warnings.push(status.error)
  if (status !== null && status.stateError !== '') warnings.push(status.stateError)
  if (status !== null && status.devicesError !== '') warnings.push(status.devicesError)

  return h('div', { className: 'vibe-remote', 'data-vibe-remote': '' },
    h('p', { className: 'vibe-remote-sub' }, REMOTE_TEXT.subtitle),
    state.error === null ? null : h(ErrorBox, {
      title: '读取手机访问状态失败',
      error: state.error,
      fallback: '读取手机访问状态失败。',
    }),
    state.actionError === null ? null : h(ErrorBox, {
      title: '操作失败',
      error: state.actionError,
      fallback: '操作失败；请重试。',
    }),
    state.notice === '' ? null : h(NoticeBar, { tone: 'ok' }, state.notice),

    h('section', { className: 'vibe-remote-section', 'data-vibe-remote-switch': '' },
      h('div', { className: 'vibe-remote-row' },
        h('div', { className: 'vibe-remote-row-main' },
          h('span', { className: 'vibe-remote-label' }, enabled ? REMOTE_TEXT.switchOn : REMOTE_TEXT.switchOff),
          h('span', { className: 'vibe-remote-hint' }, REMOTE_TEXT.enableHint),
        ),
        h('button', {
          type: 'button',
          className: buttonClass(enabled ? 'secondary' : 'primary'),
          'data-vibe-remote-toggle': enabled ? 'on' : 'off',
          disabled: busy || loading,
          onClick: () => void remote.toggle(enabled !== true),
        }, busy && state.busy === 'toggle'
          ? '保存中…'
          : (enabled ? REMOTE_TEXT.disable : REMOTE_TEXT.enable)),
      ),
      h(WarningBar, { warnings }),
    ),

    h('section', { className: 'vibe-remote-section', 'data-vibe-remote-address': '' },
      h('h3', { className: 'vibe-remote-title' }, REMOTE_TEXT.addressTitle),
      remote.url === ''
        ? h('p', { className: 'vibe-remote-hint' }, REMOTE_TEXT.addressFallback)
        : h('code', { className: 'vibe-remote-url', 'data-vibe-remote-url': '' }, remote.url),
      h('p', { className: 'vibe-remote-hint' }, REMOTE_TEXT.noAddressHint),
    ),

    h('section', { className: 'vibe-remote-section', 'data-vibe-remote-pairing': '' },
      h('h3', { className: 'vibe-remote-title' }, REMOTE_TEXT.pairingTitle),
      remote.code !== ''
        ? h('div', { className: 'vibe-remote-code' },
          h('code', { className: 'vibe-remote-code-value', 'data-vibe-remote-code': '' }, remote.code),
          h('span', { className: 'vibe-remote-code-remaining' },
            remote.countdown === ''
              ? REMOTE_TEXT.pairingExpired
              : REMOTE_TEXT.pairingRemaining + remote.countdown),
        )
        : h('p', { className: 'vibe-remote-hint' },
          remote.pairingActive && remote.countdown !== ''
            ? '已有一个配对码（生成新的会作废它）：' + REMOTE_TEXT.pairingRemaining + remote.countdown
            : REMOTE_TEXT.pairingIdle),
      h('div', { className: 'vibe-remote-actions' },
        h('button', {
          type: 'button',
          className: buttonClass('primary'),
          'data-vibe-remote-generate': '',
          disabled: busy || loading || enabled !== true || listening !== true,
          title: enabled === true ? '' : '先开启手机访问',
          onClick: () => void remote.generate(),
        }, state.busy === 'pairing' ? REMOTE_TEXT.pairingBusy : '生成配对码'),
        remote.pairingActive
          ? h('button', {
            type: 'button',
            className: buttonClass('secondary'),
            disabled: busy,
            onClick: () => void remote.cancelPairing(),
          }, REMOTE_TEXT.pairingCancel)
          : null,
      ),
    ),

    h('section', { className: 'vibe-remote-section', 'data-vibe-remote-devices': '' },
      h('div', { className: 'vibe-remote-row' },
        h('div', { className: 'vibe-remote-row-main' },
          h('h3', { className: 'vibe-remote-title' }, REMOTE_TEXT.devicesTitle),
          h('span', { className: 'vibe-remote-hint' }, String(liveDevices.length) + ' 台在用的设备'),
        ),
        liveDevices.length > 1
          ? h('button', {
            type: 'button',
            className: buttonClass('secondary'),
            disabled: busy,
            onClick: () => void remote.revoke({ all: true }),
          }, REMOTE_TEXT.revokeAll)
          : null,
      ),
      devices.length === 0
        ? h('p', { className: 'vibe-remote-hint' }, REMOTE_TEXT.devicesEmpty)
        : h('div', null, devices.map((device) => h(RemoteDeviceRow, { key: device.id, device, remote }))),
    ),

    h('p', { className: 'vibe-remote-foot' }, REMOTE_TEXT.readOnly),
  )
}

/** 弹层宿主：自己拿 ViewModel（弹层开关在组合根，数据在这里，避免把钩子提到组合根顶部）。 */
function RemoteOverlay() {
  const remote = useRemote({})
  return h(RemotePanel, { remote })
}
