/**
 * dsh-vibe-studio — sync 能力 View：同步页（client View 层，R-115 / 提案 0114）
 *
 * 只画页面：状态行 / 四个差异分组 / 动作条 / 进度日志 / 设置弹层。
 * 取数与写动作都在 `use-sync`（ViewModel），判定在 host（INV-7）；
 * 本文件不拼 HTTP、不判断哪些项「应该」推送或拉取。
 *
 * v0.107.1：页根改为 `.vibe-root` + `.vibe-page`（与工作台主页同一条滚动层，修「页面不能上下滚动」）；
 * 可改项（地址 / 账号 / 密码 / 测试 / 清空）全部收进设置弹窗，页面上只留一行状态事实。
 */

/** 一位冲突行的本地 / 远端摘要。 */
function syncConflictMetaOf(entry) {
  const local = entry !== null && typeof entry === 'object' ? entry.local : null
  const remote = entry !== null && typeof entry === 'object' ? entry.remote : null
  const parts = []
  if (local !== null && typeof local === 'object') parts.push('本地 ' + formatSyncBytes(local.size))
  else parts.push('本地已删')
  if (remote !== null && typeof remote === 'object') parts.push('远端 ' + formatSyncBytes(remote.size))
  else parts.push('远端已删')
  return parts.join(' · ')
}

/** 同步设置弹层（保存 / 测试 / 清空；凭据留空 = 沿用原值）。 */
function SyncSettingsDialog(props) {
  const state = props.state
  const actions = props.actions
  if (state.dialogOpen !== true) return null
  const busy = state.busy !== ''
  return h(OverlayDialog, {
    kind: 'sync-remote',
    label: '同步设置',
    size: 'narrow',
    onClose: actions.closeRemote,
  },
  h('div', { className: 'vibe-sync-dialog', 'data-vibe-sync-dialog': '' },
    h('div', { className: 'vibe-sync-dialog-head' },
      h('div', { className: 'vibe-sync-grow' },
        h('h2', null, '同步设置'),
        h('p', null, '凭据只存本机（0600），不会随同步写出去。'),
      ),
      h('button', { type: 'button', className: buttonClass('secondary'), onClick: actions.closeRemote }, '关闭'),
    ),
    h(Field, {
      field: 'sync-remote-url',
      label: 'WebDAV 集合地址',
      value: state.draft.url,
      placeholder: 'https://nas.lan:5006/vibe-studio',
      hint: '指向一个目录；不存在时首次推送会创建。推荐 HTTPS（http 为明文传输）。',
      onChange: (value) => actions.setDraftField('url', value),
    }),
    h(Field, {
      field: 'sync-remote-user',
      label: '用户名',
      value: state.draft.username,
      placeholder: 'NAS 账号',
      onChange: (value) => actions.setDraftField('username', value),
    }),
    h('label', { className: 'vibe-field' },
      h('span', { className: 'vibe-field-label' }, '应用密码'),
      h('input', {
        type: 'password',
        className: 'vibe-input',
        'data-vibe-field': 'sync-remote-secret',
        value: state.draft.secret,
        placeholder: state.page.remote.hasSecret ? '已保存（留空表示沿用原值）' : '在 NAS 上生成的应用专用密码',
        autoComplete: 'off',
        spellCheck: false,
        onChange(event) {
          const target = event !== null && typeof event === 'object' ? event.target : undefined
          actions.setDraftField('secret', target !== undefined && target !== null ? target.value : '')
        },
      }),
      h('span', { className: 'vibe-field-hint' }, '建议在 NAS 上单独生成应用专用密码，随时可吊销。'),
    ),
    h('p', { className: 'vibe-sync-dialog-note', 'data-vibe-sync-enable-hint': '' },
      '同步开关在左栏「插件」页的配置卡片里（syncEnabled）；关掉后页面不再发起任何远端请求，这里也存不了。'),
    h('div', { className: 'vibe-sync-dialog-foot' },
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        disabled: busy,
        'data-vibe-sync-remote-clear': '',
        onClick: actions.clearRemote,
      }, '清空远端配置'),
      h('span', { className: 'vibe-sync-grow' }),
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        disabled: busy,
        'data-vibe-sync-remote-test': '',
        onClick: actions.testConnection,
      }, '测试连接'),
      h('button', {
        type: 'button',
        className: buttonClass('primary'),
        disabled: busy,
        'data-vibe-sync-remote-save': '',
        onClick: actions.saveRemote,
      }, '保存'),
    ),
  ))
}

/** 一个差异分组（冲突组用单选，其余用复选）。 */
function SyncGroup(props) {
  const group = props.group
  const meta = SYNC_GROUP_META[group] ?? { label: group, hint: '' }
  const rows = props.rows
  const selection = props.state.selection
  const actions = props.actions
  if (rows.length === 0) return null
  const marks = group === 'conflicts'
    ? (selection.conflicts !== null && typeof selection.conflicts === 'object' ? selection.conflicts : {})
    : (selection[group] !== null && typeof selection[group] === 'object' ? selection[group] : {})
  const isConflict = group === 'conflicts'
  const selectedCount = isConflict
    ? rows.filter((row) => marks[row.rel] === 'local' || marks[row.rel] === 'remote').length
    : rows.filter((row) => marks[row.rel] === true).length
  return h('section', { className: 'vibe-sync-section', 'data-vibe-sync-group': group },
    h('div', { className: 'vibe-sync-section-head' },
      h('h3', null, meta.label),
      h('span', { className: 'vibe-sync-count', 'data-vibe-sync-count': group }, rows.length + ' 项'),
      isConflict ? null : h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        disabled: props.state.running,
        'data-vibe-sync-select-all': group,
        onClick: () => actions.setGroup(group, selectedCount < rows.length),
      }, selectedCount < rows.length ? '全选' : '清空'),
      h('span', { className: 'vibe-sync-section-note' }, meta.hint),
    ),
    h('ul', { className: 'vibe-sync-rows' }, rows.map((row) => h('li', {
      className: 'vibe-sync-row',
      key: group + ':' + row.rel,
      'data-vibe-sync-rel': row.rel,
    },
    isConflict ? null : h('input', {
      type: 'checkbox',
      className: 'vibe-check',
      checked: marks[row.rel] === true,
      'aria-label': '选择 ' + row.rel,
      onChange: () => actions.toggle(group, row.rel),
    }),
    h('span', { className: 'vibe-sync-row-main' },
      h('span', { className: 'vibe-sync-path' }, row.rel),
      h('span', { className: 'vibe-sync-meta' },
        isConflict
          ? (SYNC_CONFLICT_REASON[row.reason] ?? '两边都改过') + ' · ' + syncConflictMetaOf(row)
          : ((row.kind === 'add' ? '新增' : '修改') + ' · ' + formatSyncBytes(row.size))),
    ),
    isConflict
      ? h('span', { className: 'vibe-sync-side' },
        h('span', {
          className: 'vibe-sync-choose',
          role: 'radiogroup',
          'aria-label': '冲突处理：' + row.rel,
        },
        h('label', null,
          h('input', {
            type: 'radio',
            name: 'sync-conflict-' + row.rel,
            checked: marks[row.rel] === 'local',
            disabled: props.state.running,
            onChange: () => actions.choose(row.rel, 'local'),
          }),
          '用本地'),
        h('label', null,
          h('input', {
            type: 'radio',
            name: 'sync-conflict-' + row.rel,
            checked: marks[row.rel] === 'remote',
            disabled: props.state.running,
            onChange: () => actions.choose(row.rel, 'remote'),
          }),
          '用远端'),
        ))
      : null,
    ))),
  )
}

/** 状态行：一行事实（地址 / 用户 / 基线 / 上次结果），不是卡片，不多占竖向空间。 */
function SyncStatusLine(props) {
  const state = props.state
  const remote = state.page.remote
  const plan = state.plan.data
  const baseline = plan !== null ? plan.baseline : state.page.baseline
  const lastRun = state.page.lastRun
  const plaintext = remote.url.startsWith('http://')
  const facts = [remote.url === '' ? '远端还没配置' : remote.url]
  if (remote.username !== '') facts.push('用户 ' + remote.username)
  facts.push(baseline.files === 0 ? '还没有同步基线' : '基线 ' + baseline.files + ' 个文件')
  if (lastRun.syncedAt !== '') {
    facts.push('上次 ' + lastRun.syncedAt + (lastRun.failed > 0 ? '（' + lastRun.failed + ' 项失败）' : ''))
  }
  return h('div', { className: 'vibe-sync-status', 'data-vibe-sync-status': '' },
    plaintext
      ? h('span', { className: 'vibe-sync-badge vibe-sync-badge--warn', title: 'http:// 为明文传输，建议只在可信内网使用' }, '明文传输')
      : null,
    h('span', { className: 'vibe-sync-status-text', 'data-vibe-sync-facts': '' }, facts.join(' · ')),
    h('span', { className: 'vibe-sync-status-note' }, '拉取前自动快照 · 冲突不自动覆盖'),
    remote.fallback === '' ? null : h('span', { className: 'vibe-sync-badge vibe-sync-badge--warn' }, '配置读取有问题'),
  )
}

/** 同步页根组件。 */
function SyncPage() {
  const sync = useSync()
  const state = sync.state
  const actions = sync.actions
  const plan = state.plan.data
  const enabled = state.page.enabled === true
  const configured = state.page.remote.configured === true
  const blockedReason = state.unresolved.length > 0
    ? '还有 ' + state.unresolved.length + ' 个冲突没选一侧'
    : (state.running ? '正在执行，等它结束或先取消' : '')
  const planReady = enabled && configured && plan !== null

  // 页根 = 滚动层（与工作台主页同一条 `.vibe-root`）：内容高过面板时这里自己滚，
  // 不能把页根写成 height:100%——宿主 `.centerCol` 是 overflow:hidden，超出部分会被裁掉。
  return h('div', { className: 'vibe-root', 'data-vibe-sync-page': '' },
    h('div', { className: 'vibe-page' },
      h('div', { className: 'vibe-sync' },
        h('header', { className: 'vibe-sync-head' },
          h('div', { className: 'vibe-sync-head-main' },
            h('h1', { className: 'vibe-sync-title' }, '同步'),
            h('p', { className: 'vibe-sync-sub' },
              '把资源根（技能库 · 模板 · 配置会话）经 WebDAV 与 NAS 对齐：先看差异，再决定推还是拉。'),
          ),
          h('div', { className: 'vibe-sync-head-actions' },
            h('button', {
              type: 'button',
              className: buttonClass('secondary'),
              disabled: state.busy !== '' || state.running || !enabled,
              title: enabled ? '远端地址 / 账号 / 应用密码' : '先在「插件」页打开 syncEnabled',
              'data-vibe-sync-settings': '',
              onClick: actions.openRemote,
            }, '设置'),
            h('button', {
              type: 'button',
              className: buttonClass('secondary'),
              disabled: state.busy !== '' || state.running || !enabled,
              'data-vibe-sync-refresh': '',
              onClick: actions.refresh,
            }, '重新读取差异'),
          ),
        ),
        enabled && configured ? h(SyncStatusLine, { state }) : null,
        state.page.error === null ? null : h(ErrorBox, { error: state.page.error, title: '读取同步状态失败', fallback: '请稍后重试。' }),
        state.actionError === null ? null : h(ErrorBox, { error: state.actionError, title: '同步操作失败', fallback: '请稍后重试。' }),
        state.notice === '' ? null : h(NoticeBar, null, state.notice),
        !enabled
          ? h('div', { className: 'vibe-sync-empty', 'data-vibe-sync-disabled': '' },
            h('h2', null, '同步未启用'),
            h('p', null, '在左栏「插件」页打开 dsh-vibe-studio 的配置，勾选 ', h('code', { className: 'vibe-code' }, 'syncEnabled'), ' 并保存（save 之后立即生效，不用重启）。'),
            h('p', null, '关闭时插件不会向任何远端发起请求；本地内容根不受影响。'),
          )
          : null,
        enabled && !configured
          ? h('div', { className: 'vibe-sync-empty', 'data-vibe-sync-unconfigured': '' },
            h('h2', null, '还没有配置远端'),
            h('p', null, '填一个 NAS 上的 WebDAV 集合地址与应用密码，就能把资源根同步过去；另一台设备填同一个地址即可拉取。'),
            h('button', {
              type: 'button',
              className: buttonClass('primary'),
              'data-vibe-sync-configure': '',
              onClick: actions.openRemote,
            }, '配置远端'),
          )
          : null,
        planReady && state.plan.loading ? h(NoticeBar, null, '正在读取差异：逐个目录比对远端与本地清单，不写任何文件。') : null,
        planReady && state.plan.error !== null
          ? h(ErrorBox, { error: state.plan.error, title: '读取差异失败', fallback: '检查「设置」里的远端地址与凭据后重试。' })
          : null,
        planReady && plan !== null
          ? h('div', { className: 'vibe-sync-sections' },
            SYNC_GROUP_ORDER.map((group) => h(SyncGroup, {
              key: group,
              group,
              rows: Array.isArray(plan.groups[group]) ? plan.groups[group] : [],
              state,
              actions,
            })),
          )
          : null,
        planReady && plan !== null && plan.groups.push.length === 0 && plan.groups.pull.length === 0
          && plan.groups.conflicts.length === 0 && plan.groups.removeRemote.length === 0 && plan.groups.removeLocal.length === 0
          ? h('div', { className: 'vibe-sync-empty', 'data-vibe-sync-in-sync': '' },
            h('h2', null, '两边一致'),
            h('p', null, '本机与远端内容相同（' + plan.local.files + ' 个文件 · ' + formatSyncBytes(plan.local.bytes) + '）。'),
          )
          : null,
        planReady && plan !== null && Array.isArray(plan.notes) && plan.notes.length > 0
          ? h(NoticeBar, null, plan.notes.join('；'))
          : null,
        // 任务失败的原因必须显示出来：只有一句「同步失败：看错误与日志」时，日志里往往什么都没有
        // （例如远端集合建不了），用户只能干等。
        state.job.error !== null
          ? h(ErrorBox, {
            error: state.job.error,
            title: '同步失败',
            fallback: '看下方日志与「设置」里的远端配置后重试。',
          })
          : null,
        enabled && configured ? h('footer', { className: 'vibe-sync-foot', 'data-vibe-sync-foot': '' },
          h('div', { className: 'vibe-sync-log', 'data-vibe-sync-log': '', role: 'log', 'aria-live': 'polite' },
            state.job.lines.length === 0
              ? h('span', { className: 'vibe-sync-log-line' }, '（还没有执行日志）')
              : state.job.lines.map((line, index) => h('span', { className: 'vibe-sync-log-line', key: 'log-' + String(index) }, line)),
          ),
          h('div', { className: 'vibe-sync-foot-bar' },
            h('span', { className: 'vibe-sync-hint' },
              blockedReason !== ''
                ? blockedReason
                : '已选：推送 ' + state.selectionCounts.push + ' · 拉取 ' + state.selectionCounts.pull
                  + ' · 远端删除 ' + state.selectionCounts.removeRemote + ' · 本地删除 ' + state.selectionCounts.removeLocal),
            h('span', { className: 'vibe-sync-grow' }),
            state.running
              ? h('button', {
                type: 'button',
                className: buttonClass('secondary'),
                'data-vibe-sync-cancel': '',
                onClick: actions.cancel,
              }, '取消')
              : null,
            h('button', {
              type: 'button',
              className: buttonClass('secondary'),
              disabled: state.busy !== '' || state.running || blockedReason !== '' || state.pushTotal === 0,
              'data-vibe-sync-push': '',
              onClick: () => actions.run('push'),
            }, '推送选中（' + state.pushTotal + '）'),
            h('button', {
              type: 'button',
              className: buttonClass('primary'),
              disabled: state.busy !== '' || state.running || blockedReason !== '' || state.pullTotal === 0,
              'data-vibe-sync-pull': '',
              onClick: () => actions.run('pull'),
            }, '拉取选中（' + state.pullTotal + '）'),
          ),
        ) : null,
      ),
    ),
    h(SyncSettingsDialog, { state, actions }),
  )
}
