/**
 * dsh-vibe-studio — skills 能力 View：项目视图与模板归属（R-107 / 提案 0105）
 *
 * 项目页回答「这个技能在哪些项目里、是链接还是副本、要不要转换」；归属页只写 catalog 的模板声明。
 * 四态判定在 host（project-links.js），视图不重算。
 */

/** 一个项目行 + 对应动作。 */
function SkillProjectRow(props) {
  const use = props.use
  const meta = skillStateMetaOf(use.state)
  const pendingKey = props.pendingKey
  const busy = props.busy
  const actions = []
  if (use.state === 'missing') {
    actions.push({ action: 'link', label: '安装为链接' })
    actions.push({ action: 'copy', label: '安装为副本' })
  } else if (use.state === 'linked') {
    actions.push({ action: 'to-copy', label: '转为副本' })
    actions.push({ action: 'unlink', label: '移除' })
  } else if (use.state === 'copy') {
    actions.push({ action: 'to-link', label: '转为链接' })
    actions.push({ action: 'to-link-force', label: '覆盖转链接（先备份）' })
    actions.push({ action: 'unlink', label: '移除' })
  } else {
    actions.push({ action: 'to-link', label: '修复链接' })
    actions.push({ action: 'unlink', label: '移除' })
  }
  return h('div', { className: 'vibe-project-row', 'data-vibe-skill-project': use.path, 'data-vibe-skill-state': use.state },
    h('div', { className: 'vibe-project-main' },
      h('span', { className: 'vibe-project-name' }, use.name === '' ? use.path : use.name),
      h('span', { className: 'vibe-project-path' }, use.path),
      h('span', { className: 'vibe-version-meta' },
        use.template === '' ? '' : '模板 ' + use.template,
        use.version === '' ? '' : ' · 版本 ' + use.version,
        use.linkTarget === '' ? '' : ' · → ' + use.linkTarget),
    ),
    h(Badge, { tone: meta.tone }, meta.label),
    ...actions.map((item) => {
      const key = item.action + ':' + use.path
      const confirming = pendingKey === key
      return h('button', {
        key: item.action,
        type: 'button',
        className: buttonClass(item.action === 'unlink' ? 'secondary' : 'secondary'),
        disabled: busy,
        'data-vibe-skill-project-action': item.action + ':' + use.path,
        onClick() {
          if (item.action === 'to-link-force') {
            props.onAction('to-link', use, { force: true, confirmKey: key })
            return
          }
          props.onAction(item.action, use, { confirmKey: key })
        },
      }, confirming ? '确认' + item.label : item.label)
    }),
  )
}

/**
 * 「任意目录」区块（R-110 / 提案 0108）：把**不归本插件管理**的目录也当技能落点。
 *
 * 只做三件事：填路径查询四态、显示解析出的落点绝对路径（写盘前让用户看见会写哪）、复用项目行的动作。
 * 四态与动作都在 host（INV-7 / INV-1），视图不重算。
 */
function SkillAnyDirPanel(props) {
  const anyDir = props.anyDir
  const [path, setPath] = useState(anyDir.path)
  const view = anyDir.view
  const entry = anyDir.entry
  const busy = props.busy
  const actions = []
  if (entry !== null) {
    if (entry.state === 'missing') {
      actions.push({ action: 'link', label: '安装为链接' })
      actions.push({ action: 'copy', label: '安装为副本' })
    } else if (entry.state === 'linked') {
      actions.push({ action: 'to-copy', label: '转为副本' })
      actions.push({ action: 'unlink', label: '移除' })
    } else if (entry.state === 'copy') {
      actions.push({ action: 'to-link', label: '转为链接' })
      actions.push({ action: 'to-link-force', label: '覆盖转链接（先备份）' })
      actions.push({ action: 'unlink', label: '移除' })
    } else {
      actions.push({ action: 'to-link', label: '修复链接' })
      actions.push({ action: 'unlink', label: '移除' })
    }
  }
  const stateMeta = entry === null ? null : skillStateMetaOf(entry.state)
  return h('div', { className: 'vibe-skill-panel', 'data-vibe-skill-anydir': '' },
    h('p', { className: 'vibe-field-hint' },
      '任意目录：不归本插件管理的目录（没有 vibe-studio.json）也能当技能落点，落点默认是它的 .agents/skills；查询前不会写盘。'),
    h('div', { className: 'vibe-skills-inline-form' },
      h('label', { className: 'vibe-field' },
        h('span', { className: 'vibe-field-label' }, '目录路径'),
        h('input', {
          type: 'text',
          className: 'vibe-input',
          'data-vibe-anydir-path': '',
          placeholder: '/home/you/project',
          value: path,
          spellCheck: false,
          autoComplete: 'off',
          onChange(event) {
            setPath(event !== null && typeof event === 'object' && event.target !== null && typeof event.target === 'object'
              ? asString(event.target.value)
              : '')
          },
        }),
      ),
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        'data-vibe-anydir-query': '',
        disabled: busy || path.trim() === '',
        onClick() { props.actions.queryAnyDir(path) },
      }, anyDir.loading ? '查询中…' : '查询这个目录'),
    ),
    anyDir.error === null ? null : h(ErrorBox, { error: anyDir.error, title: '查询这个目录失败', fallback: '读取这个目录的技能状态失败。' }),
    view === null || entry === null
      ? (anyDir.loading ? h('p', { className: 'vibe-field-hint' }, '读取这个目录的技能状态…') : null)
      : h('div', { className: 'vibe-version-list', 'data-vibe-skill-anydir-result': view.path },
        h('div', { className: 'vibe-project-row', 'data-vibe-skill-anydir-state': entry.state },
          h('div', { className: 'vibe-project-main' },
            h('span', { className: 'vibe-project-name' }, view.managed ? '被管理项目（模板落点）' : '任意目录（默认落点）'),
            h('span', { className: 'vibe-project-path' }, view.skillsDir === '' ? view.dir : view.skillsDir),
            h('span', { className: 'vibe-version-meta' },
              view.exists ? '落点目录已存在' : '落点目录还不存在（安装时创建）',
              entry.linkTarget === '' ? '' : ' · → ' + entry.linkTarget,
              entry.version === '' ? '' : ' · 版本 ' + entry.version),
          ),
          h(Badge, { tone: stateMeta.tone }, stateMeta.label),
          actions.map((item) => {
            const key = 'any:' + item.action + ':' + anyDir.path
            const confirming = props.pendingKey === key
            return h('button', {
              key: item.action,
              type: 'button',
              className: buttonClass('secondary'),
              disabled: busy,
              'data-vibe-skill-anydir-action': item.action,
              onClick() {
                if (item.action === 'to-link-force') {
                  props.actions.anyDirAction('to-link', { force: true, confirmKey: key })
                  return
                }
                props.actions.anyDirAction(item.action, { confirmKey: key })
              },
            }, confirming ? '确认' + item.label : item.label)
          }),
        ),
      ),
    h('p', { className: 'vibe-field-hint' },
      '落点从传入目录向上找 vibe-studio.json（最多 32 层，遇 git 根停）；都没有就用最近的 git 根或该目录本身。'),
  )
}

/** 项目面板：这个技能在各项目里的状态 + 链接动作。 */
function SkillProjectsPanel(props) {
  const state = props.state
  const skill = props.skill
  const pending = state.pending
  const uses = Array.isArray(skill.projects) ? skill.projects : []
  const installed = uses.filter((use) => use.state === 'linked' || use.state === 'copy').length
  return h('div', { className: 'vibe-skill-panel', 'data-vibe-skill-projects': '' },
    h('div', { className: 'vibe-file-toolbar' },
      h('span', { className: 'vibe-field-hint' },
        '已发放到 ' + String(installed) + ' / ' + String(uses.length) + ' 个项目；链接模式的内容跟着中央库走。'),
    ),
    uses.length === 0
      ? h('p', { className: 'vibe-field-hint' }, '还没有被管理的项目；先在工作台创建 / 纳管项目，再来发放技能。')
      : h('div', { className: 'vibe-version-list', 'data-vibe-skill-project-list': '' },
        uses.map((use) => h(SkillProjectRow, {
          key: use.path,
          use,
          busy: state.busy !== '',
          pendingKey: pending === null ? '' : pending.key,
          onAction: props.actions.projectAction,
        })),
      ),
    h('p', { className: 'vibe-field-hint' },
      '副本（copy）是 0090 的存量口径；转链接前会校验内容摘要，有定制时必须显式确认，并先把副本备份到技能库 .history/project-backups/。'),
    h(SkillAnyDirPanel, {
      anyDir: state.anyDir,
      busy: state.busy !== '',
      pendingKey: pending === null ? '' : pending.key,
      actions: props.actions,
    }),
  )
}

/** 归属面板：勾选适用模板（写中央库 catalog.json）。 */
function SkillAssignPanel(props) {
  const skill = props.skill
  const templates = Array.isArray(props.templates) ? props.templates : []
  const selected = Array.isArray(skill.templates) ? skill.templates : []
  const busy = props.busy
  function toggle(id, checked) {
    const next = checked
      ? [...new Set([...selected, id])].sort()
      : selected.filter((item) => item !== id)
    props.actions.assignTemplates(next)
  }
  return h('div', { className: 'vibe-skill-panel', 'data-vibe-skill-assign': '' },
    h('p', { className: 'vibe-field-hint' },
      '勾选「新建 / 纳管项目时默认发放」的模板；不勾表示不限定模板（仍可手工发放）。'),
    templates.length === 0
      ? h('p', { className: 'vibe-field-hint' }, '模板清单不可用（宿主没返回模板或项目目录未配置）：先在工作台配置项目父目录。')
      : h('div', null, templates.map((template) => {
        const id = asString(template !== null && typeof template === 'object' ? template.id : template)
        const label = asString(template !== null && typeof template === 'object' ? template.label : '') || id
        if (id === '') return null
        return h('label', { key: id, className: 'vibe-assign-row', 'data-vibe-skill-assign-row': id },
          h('input', {
            type: 'checkbox',
            checked: selected.includes(id),
            disabled: busy || !skill.editable,
            onChange(event) { toggle(id, event !== null && typeof event === 'object' && event.target !== null && typeof event.target === 'object' ? event.target.checked === true : false) },
          }),
          label,
        )
      })),
    h('p', { className: 'vibe-field-hint' }, '归属只写 catalog.json（模板归属的唯一声明处），不产生技能版本。'),
  )
}
