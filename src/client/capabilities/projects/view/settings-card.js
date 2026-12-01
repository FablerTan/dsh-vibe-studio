/**
 * dsh-vibe-studio — client View：「插件」页里本 bundle 的「项目父目录」配置卡片
 *
 * 只负责画：当前值来自注入的配置 form 快照（ConfigForms.get），动作调用 form.mutate
 * （写 profile 配置由宿主设置服务 / 配置编辑器负责）。不取网络数据、不直接读写宿主文件；
 * 路径规则文案来自 Model（settings-form.js）。
 * 排版 / 颜色走 theme.js 的 `vibe-` 类名（DSH 设计令牌），组件里不写颜色值与内联样式。
 */

/** 设置服务传输失败 → 一句话（原样带上原因，不吞异常）。 */
function configErrorTextOf(error) {
  if (error !== null && typeof error === 'object' && typeof error.message === 'string' && error.message !== '') {
    return error.message
  }
  return '未知错误'
}

function ProjectParentCard(props) {
  const form = props.form
  const usable = form !== null && form !== undefined
    && typeof form.getSnapshot === 'function'
    && typeof form.subscribe === 'function'
    && typeof form.mutate === 'function'
  const [snapshot, setSnapshot] = useState(() => (usable ? form.getSnapshot() : null))
  useEffect(() => (usable ? form.subscribe(() => setSnapshot(form.getSnapshot())) : undefined), [form])
  const [draft, setDraft] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  // R-32：任务派单 / 工作树配置与运行时状态（工作树服务不可用时开关灰置）。
  const [taskDraft, setTaskDraft] = useState(null)
  const [taskMessage, setTaskMessage] = useState('')
  const [taskBusy, setTaskBusy] = useState(false)
  const [worktreeStatus, setWorktreeStatus] = useState(null)
  const [statusError, setStatusError] = useState('')
  // R-115（提案 0114）：资源根同步开关（第三块；远端地址 / 凭据在「同步」页里配，不进 profile）。
  const [syncDraft, setSyncDraft] = useState(null)
  const [syncBusy, setSyncBusy] = useState(false)
  const [syncMessage, setSyncMessage] = useState('')
  useEffect(() => {
    let live = true
    const run = async () => {
      try {
        const status = await fetchWorktreeStatus({})
        if (live) setWorktreeStatus(status)
      } catch (error) {
        if (live) {
          setWorktreeStatus({ enabled: false, available: false, service: false, subprocess: false, maxRunningSessions: 8, maxRunningPerProject: 3 })
          setStatusError(configErrorTextOf(error))
        }
      }
    }
    run()
    return () => { live = false }
  }, [])

  if (!usable) {
    return h('div', { className: 'vibe-field-hint', 'data-vibe-config': 'project-parent' },
      '当前页面没有拿到插件配置表单（宿主没有提供服务）；工作台其余功能不受影响。')
  }

  const status = configStatusOf(snapshot)
  const saved = configParentOf(snapshot)
  const value = draft === null ? saved : draft
  const writable = snapshot !== null && snapshot !== undefined && snapshot.writable === true
  const disabled = busy || !writable
  const effectiveTaskSettings = taskDraft === null ? worktreeSettingsOf(snapshot) : taskDraft
  const effectiveSyncSettings = syncDraft === null ? syncSettingsOf(snapshot) : syncDraft
  const worktreeReady = worktreeStatus !== null && worktreeStatus.available === true

  const finish = (accepted, shownValue) => {
    setBusy(false)
    setMessage(configMessageOf(accepted, shownValue))
    if (accepted === true) setDraft(null)
  }

  const run = (ops, shownValue) => {
    setBusy(true)
    setMessage('')
    let pending
    try {
      pending = form.mutate(ops, snapshot.revision)
    } catch (error) {
      setBusy(false)
      setMessage('保存失败：' + configErrorTextOf(error))
      return
    }
    Promise.resolve(pending)
      .then((accepted) => finish(accepted, shownValue))
      .catch((error) => {
        setBusy(false)
        setMessage('保存失败：' + configErrorTextOf(error))
      })
  }

  const save = () => {
    const checked = parentPathIssueOf(value)
    if (checked.ok !== true) {
      setMessage(checked.message)
      return
    }
    run(saveParentOpsOf(checked.value), checked.value)
  }

  const clear = () => run(clearParentOpsOf(), '')

  if (status === 'loading') {
    return h('div', { className: 'vibe-field-hint', 'data-vibe-config': 'project-parent', role: 'status' }, '正在读取插件配置…')
  }
  if (status === 'unavailable') {
    return h('div', { className: 'vibe-field-hint', 'data-vibe-config': 'project-parent' },
      '当前 DSH 没有提供本插件的配置表单（需要带插件配置能力的版本）；可在 profile 里直接写 config.projectParent。')
  }

  return h('div', { className: 'vibe-settings', 'data-vibe-config': 'project-parent' },
    h('span', { className: 'vibe-field-label' }, '项目父目录（config.projectParent）'),
    h('input', {
      type: 'text',
      'data-vibe-config-input': CONFIG_FIELD,
      className: 'vibe-input',
      value,
      disabled,
      placeholder: '/Users/me/projects',
      spellCheck: false,
      autoComplete: 'off',
      onChange(event) {
        const target = event !== null && typeof event === 'object' ? event.target : undefined
        setDraft(target !== undefined && target !== null ? asString(target.value) : asString(event))
        setMessage('')
      },
    }),
    h('span', { className: 'vibe-field-hint' },
      '保存后立即生效：主页按这个目录扫描项目，创建项目时也用它作为默认目标位置（目录必须已存在，路径规则由引擎判）。'),
    saved === '' ? h('span', { className: 'vibe-field-hint' }, '当前未配置：保存后主页就能全量列出该目录下的项目。') : null,
    h('div', { className: 'vibe-settings-actions' },
      h('button', {
        type: 'button',
        'data-vibe-config-save': CONFIG_FIELD,
        className: buttonClass('primary'),
        disabled,
        onClick: save,
      }, busy ? '保存中…' : '保存'),
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        disabled,
        onClick: clear,
      }, '清除配置'),
    ),
    message === '' ? null : h('div', { className: 'vibe-field-hint', role: 'status', 'data-vibe-config-message': '' }, message),
    h('hr', { className: 'vibe-settings-divider' }),
    h('div', { className: 'vibe-settings', 'data-vibe-config': 'tasks' },
      h('span', { className: 'vibe-field-label' }, '任务派单'),
      h('label', { className: 'vibe-settings-check' },
        h('input', {
          type: 'checkbox',
          'data-vibe-config-input': 'autoDispatch',
          checked: effectiveTaskSettings.autoDispatch,
          disabled: taskBusy || !writable,
          onChange: (event) => changeTaskSetting('autoDispatch', taskTargetOf(event).checked === true),
        }),
        h('span', null, '自动派单（就绪列自动建会话）'),
      ),
      h('div', { className: 'vibe-settings-grid' },
        taskNumberField('全局并发上限（maxRunningSessions）', 'maxRunningSessions', 1, 10, effectiveTaskSettings.maxRunningSessions),
        taskNumberField('同项目并发上限（maxRunningPerProject）', 'maxRunningPerProject', 1, 10, effectiveTaskSettings.maxRunningPerProject),
      ),
      h('span', { className: 'vibe-field-hint' },
        '工作树模式关闭时同项目仍一次只允许 1 个；打开后按上面的同项目上限并行。'),
      h('hr', { className: 'vibe-settings-divider' }),
      h('div', { className: 'vibe-settings', 'data-vibe-config': 'worktree' },
        h('div', { className: 'vibe-settings-check' },
          h('input', {
            type: 'checkbox',
            'data-vibe-config-input': 'worktreeMode',
            checked: effectiveTaskSettings.worktreeMode,
            disabled: taskBusy || !writable || (worktreeReady !== true && effectiveTaskSettings.worktreeMode !== true),
            onChange: (event) => changeTaskSetting('worktreeMode', taskTargetOf(event).checked === true),
          }),
          h('span', null, '工作树模式：一个任务一个检出，同项目多会话并行'),
        ),
        worktreeReady === true
          ? h('span', { className: 'vibe-field-hint', 'data-vibe-worktree-ready': '' },
            'DSH 工作树服务可用；打开后派单会创建独立分支与目录，合并由你在任务详情手动触发。')
          : h('div', { className: 'vibe-config-callout', 'data-vibe-worktree-prerequisite': '' },
            h('strong', null, '需要先启用 DSH 工作树'),
            h('span', null, '当前没有检测到宿主工作树服务（或 subprocess）。先到「插件」页启用「变更请求与工作树」套件，再回来打开这个开关。'),
            statusError === '' ? null : h('span', { className: 'vibe-field-hint' }, '状态读取失败：' + statusError),
          ),
        h('div', { className: 'vibe-settings-check' },
          h('input', {
            type: 'checkbox',
            'data-vibe-config-input': 'integrateCommit',
            checked: effectiveTaskSettings.integrateCommit,
            disabled: taskBusy || !writable || effectiveTaskSettings.worktreeMode !== true,
            onChange: (event) => changeTaskSetting('integrateCommit', taskTargetOf(event).checked === true),
          }),
          h('span', null, '合并成功后自动提交集成结果（R-83）'),
        ),
        h('span', { className: 'vibe-field-hint' },
          '开着：合并 → 集成 → 通过闸门后自动提交一条「chore(release): 集成 vX.Y.Z」，源检出保持干净、可以接着合并下一个任务。'
          + '关掉：只写工作区，下次合并前需要你自己提交这些集成改动。'),
        h('div', { className: 'vibe-settings-actions' },
          h('button', {
            type: 'button',
            'data-vibe-config-save': 'tasks',
            className: buttonClass('primary'),
            disabled: taskBusy || !writable,
            onClick: saveTaskSettings,
          }, taskBusy ? '保存中…' : '保存派单设置'),
        ),
        taskMessage === '' ? null : h('div', { className: 'vibe-field-hint', role: 'status', 'data-vibe-config-message': 'tasks' }, taskMessage),
      ),
    ),
    h('hr', { className: 'vibe-settings-divider' }),
    h('div', { className: 'vibe-settings', 'data-vibe-config': 'sync' },
      h('span', { className: 'vibe-field-label' }, '资源根同步（WebDAV）'),
      h('p', { className: 'vibe-field-hint' },
        '打开后工作台壳内出现「同步」页：把整个资源根（技能库 / 模板 / catalog / 配置会话）经 WebDAV 与 NAS 对齐。'
        + '远端地址、用户名与应用密码在「同步」页里填，只存本机（0600），不进 profile 配置。'),
      h(Toggle, {
        field: 'syncEnabled',
        checked: effectiveSyncSettings.enabled,
        label: '启用「同步」页',
        hint: '关闭后所有 /sync 接口回 SYNC_DISABLED，插件不发任何网络请求；本地内容根不受影响。',
        onChange: (on) => {
          setSyncMessage('')
          setSyncDraft({ enabled: on === true })
        },
      }),
      h('div', { className: 'vibe-settings-actions' },
        h('button', {
          type: 'button',
          'data-vibe-config-save': 'sync',
          className: buttonClass('primary'),
          disabled: syncBusy || !writable,
          onClick: saveSyncSettings,
        }, syncBusy ? '保存中…' : '保存同步设置'),
      ),
      syncMessage === '' ? null : h('div', { className: 'vibe-field-hint', role: 'status', 'data-vibe-config-message': 'sync' }, syncMessage),
    ),
  )

  function saveSyncSettings() {
    const next = { enabled: effectiveSyncSettings.enabled === true }
    setSyncBusy(true)
    setSyncMessage('')
    let pending
    try {
      pending = form.mutate(saveSyncOpsOf(next), snapshot.revision)
    } catch (error) {
      setSyncBusy(false)
      setSyncMessage('保存失败：' + configErrorTextOf(error))
      return
    }
    Promise.resolve(pending)
      .then((accepted) => {
        setSyncBusy(false)
        setSyncMessage(accepted === true
          ? (next.enabled ? '已开启同步：工作台壳内出现「同步」页。' : '已关闭同步：/sync 接口一律 SYNC_DISABLED（不发网络请求）。')
          : '保存未生效：配置可能刚被其他地方改过，请重试。')
        if (accepted === true) setSyncDraft(null)
      })
      .catch((error) => {
        setSyncBusy(false)
        setSyncMessage('保存失败：' + configErrorTextOf(error))
      })
  }

  function taskTargetOf(event) {
    const target = event !== null && typeof event === 'object' ? event.target : undefined
    return target !== undefined && target !== null ? target : {}
  }

  function changeTaskSetting(field, value) {
    setTaskMessage('')
    setTaskDraft((current) => ({ ...(current === null ? effectiveTaskSettings : current), [field]: value }))
  }

  function taskNumberField(label, field, min, max, value) {
    return h('label', { className: 'vibe-settings-field' },
      h('span', { className: 'vibe-field-label' }, label),
      h('input', {
        type: 'number',
        min,
        max,
        className: 'vibe-input',
        'data-vibe-config-input': field,
        value,
        disabled: taskBusy || !writable,
        onChange: (event) => {
          const parsed = Number(taskTargetOf(event).value)
          changeTaskSetting(field, Number.isInteger(parsed) ? Math.min(max, Math.max(min, parsed)) : min)
        },
      }),
    )
  }

  function saveTaskSettings() {
    const next = taskDraft === null ? effectiveTaskSettings : taskDraft
    if (next.worktreeMode === true && worktreeReady !== true) {
      setTaskMessage('工作树服务不可用：先启用 DSH 工作树，再打开这个开关。')
      return
    }
    setTaskBusy(true)
    setTaskMessage('')
    let pending
    try {
      pending = form.mutate(saveWorktreeOpsOf(next), snapshot.revision)
    } catch (error) {
      setTaskBusy(false)
      setTaskMessage('保存失败：' + configErrorTextOf(error))
      return
    }
    Promise.resolve(pending)
      .then((accepted) => {
        setTaskBusy(false)
        if (accepted === true) {
          setTaskDraft(null)
          setTaskMessage('已保存：派单并发与工作树设置立即生效。')
        } else {
          setTaskMessage('保存未生效：配置可能刚被其他地方改过，请重试。')
        }
      })
      .catch((error) => {
        setTaskBusy(false)
        setTaskMessage('保存失败：' + configErrorTextOf(error))
      })
  }
}
