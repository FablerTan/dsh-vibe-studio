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

  if (!usable) {
    return h('div', { className: 'vibe-field-hint', 'data-vibe-config': 'project-parent' },
      '当前页面没有拿到插件配置表单（宿主没有提供服务）；工作台其余功能不受影响。')
  }

  const status = configStatusOf(snapshot)
  const saved = configParentOf(snapshot)
  const value = draft === null ? saved : draft
  const writable = snapshot !== null && snapshot !== undefined && snapshot.writable === true
  const disabled = busy || !writable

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
  )
}
