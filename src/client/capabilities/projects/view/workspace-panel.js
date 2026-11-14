/**
 * dsh-vibe-studio — client View：项目工作台（R-28；v0.19.1 起单页 + 差异子页）
 *
 * 工作台**只有一个主页**（没有页内 tab）：页头 → 项目状态（AI 维护）/ 待办（v0.24.1 起同排两栏；
 * 待办由 host 一处聚合，直接显示）。**插件事实与补齐差异都不在主页**：面板左下角「设置」按钮打开
 * **设置页**（v0.19.2 起放补齐差异、v0.24.1 起插件事实也从主页移入；只读）。两页共用同一个
 * useProjectDetail 状态，切页不重新请求。
 *
 * 全部是展示：数据来自 host 只读路由 GET /projects/item，状态库只读；写盘仍在纳管子页（INV-5 / D24）。
 * 不重算待办口径、不重新实现技能落点（INV-1）；排版 / 颜色走 theme.js 的 vibe- 类名（D22 令牌）。
 */

/** 摘要行（键 / 值两列；key 只用于 React 列表）。 */
function DetailSummaryRows(props) {
  const rows = Array.isArray(props.rows) ? props.rows : []
  return h('div', { className: 'vibe-summary' }, rows.map((row) => h(Fragment, { key: row.key },
    h('span', { className: 'vibe-summary-key' }, row.label),
    h('span', { className: 'vibe-summary-value' }, row.value),
  )))
}

/** 元信息行：有 manifest 才画 manifest 相关行；缺字段用「—」而不是猜。 */
function detailRowsOf(detail, manifest, stateMeta, templates) {
  const rows = [
    { key: 'id', label: '项目 id', value: manifest !== null && manifest.id !== '' ? manifest.id : detail.dirName || '—' },
    { key: 'displayName', label: '显示名称', value: manifest !== null && manifest.displayName !== '' ? manifest.displayName : detail.dirName || '—' },
    { key: 'template', label: '模板', value: templateTextOf(templates, manifest === null ? '' : manifest.template) },
    { key: 'path', label: '绝对路径', value: detail.path },
    { key: 'state', label: '状态', value: stateMeta.label },
  ]
  if (manifest !== null) {
    rows.push(
      { key: 'createdAt', label: '创建时间', value: manifest.createdAt === '' ? '—' : manifest.createdAt },
      { key: 'skills', label: '技能', value: manifest.skills.length === 0 ? '未选择' : manifest.skills.join(' / ') },
      { key: 'git', label: 'git', value: manifestGitTextOf(manifest) },
      { key: 'schema', label: 'manifest', value: '第 ' + String(manifest.schema) + ' 版（vibe-studio.json）' },
    )
  }
  return rows
}

/** 只读补齐差异：host 的 adopt 差异计划；plan 为 null 时展示 host 的 warning，不阻断元信息。 */
function DetailDiffSection(props) {
  const detail = props.detail
  const plan = detail.plan
  if (plan === null || plan === undefined) {
    const reason = asString(detail.warning) || 'host 暂时无法生成补齐计划。'
    return h('div', { className: 'vibe-section', 'data-vibe-detail-diff': 'unavailable' },
      h('h3', { className: 'vibe-section-title' }, '补齐差异（只读预览，不会写盘）'),
      h(WarningBar, { warnings: [reason] }),
      h('p', { className: 'vibe-field-hint' },
        '常见原因是目标目录不在配置的项目父目录内、目录名不是合法 id，或模板缺失；不影响查看项目状态与元信息。'),
    )
  }
  const stats = planStats(plan)
  return h('div', { className: 'vibe-section', 'data-vibe-detail-diff': String(stats.write) },
    h('h3', { className: 'vibe-section-title' }, '补齐差异（只读预览，不会写盘）'),
    h('p', { className: 'vibe-meta' }, stats.write === 0
      ? '当前没有缺失文件（已有 ' + String(stats.skip) + ' 项会跳过；零覆盖）。'
      : '将补齐 ' + String(stats.write) + ' 项，已有 ' + String(stats.skip) + ' 项会跳过（零覆盖）。'),
    // R-31：冲突只在这里标出数量与去处；写盘入口仍只在纳管子页（本页只读）。
    stats.conflict === 0
      ? null
      : h('p', { className: 'vibe-meta', 'data-vibe-detail-conflicts': String(stats.conflict) },
        '其中 ' + String(stats.conflict) + ' 个文件内容不一致；去纳管子页可逐项确认覆盖。'),
    h(PlanFileRows, { rows: planRows(plan) }),
    h('p', { className: 'vibe-field-hint' },
      'manifest：' + manifestSummaryOf(plan.manifestAction) + '；git：' + gitSummaryOf(plan.git) +
        '；计划摘要：' + shortDigestOf(plan.digest) + '。'),
    h(WarningBar, { warnings: plan.warnings }),
  )
}

/** 页头：标题 / 副标题 + 返回 + 刷新（工作台主页与差异子页共用）。 */
function WorkspaceHeader(props) {
  return h('div', { className: 'vibe-head' },
    h('div', { className: 'vibe-heading' },
      h('h2', { className: 'vibe-title' }, props.title),
      h('p', { className: 'vibe-subtitle' }, props.subtitle),
    ),
    h('div', { className: 'vibe-actions' },
      h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onBack }, props.backLabel),
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        disabled: props.loading === true || props.refreshing === true,
        onClick: props.onRefresh,
        title: props.refreshTitle,
      }, h(Icon, { name: 'refresh' }), props.refreshing === true ? '刷新中…' : '刷新'),
    ),
  )
}

/** 状态库的一行（键 / 值）。 */
function WorkspaceRow(props) {
  return h('div', { className: 'vibe-ws-row' },
    h('span', { className: 'vibe-ws-row-key' }, props.label),
    h('span', { className: 'vibe-ws-row-value' }, props.children),
  )
}

/** 风险等级 -> 展示（只翻译，不判断严重性）。 */
function riskMetaOf(level) {
  if (level === 'low') return { label: '低', tone: 'muted' }
  if (level === 'high') return { label: '高', tone: 'warn' }
  return { label: '中', tone: 'muted' }
}

/**
 * 项目状态块（AI 维护）：有 / 未初始化 / 读不出来三态；
 * 项目里没有 project-status 技能副本时给补齐入口（v0.23.7：按 host 扫描的安装事实，不看 manifest 声明），
 * 一切都只读。
 */
function StatusBlock(props) {
  const status = props.status
  const statusError = asString(props.statusError)
  const skillState = asString(props.skillState)
  const skillLeftovers = typeof props.skillLeftovers === 'number' && props.skillLeftovers > 0 ? props.skillLeftovers : 0
  const nodes = []
  nodes.push(h('div', { className: 'vibe-ws-block-head' },
    h('h3', { className: 'vibe-section-title' }, '项目状态'),
    h(Badge, { tone: 'muted', title: '由 AI 通过 project-status 技能维护；插件只读' }, 'AI 维护'),
  ))
  if (status !== null) {
    const updatedText = statusUpdatedText(status.updatedAt)
    nodes.push(h('div', { className: 'vibe-ws-rows' },
      h(WorkspaceRow, { label: '阶段' }, status.stage === '' ? '—' : status.stage),
      h(WorkspaceRow, { label: '健康度' }, h(Badge, { tone: status.healthTone }, status.healthLabel)),
      h(WorkspaceRow, { label: '摘要' }, status.summary),
      status.focus === '' ? null : h(WorkspaceRow, { label: '当前焦点' }, status.focus),
      status.next.length === 0 ? null : h(WorkspaceRow, { label: '下一步' },
        h('ul', { className: 'vibe-ws-list' }, status.next.map((text, index) => h('li', { key: 'next-' + String(index) }, text)))),
      status.risks.length === 0 ? null : h(WorkspaceRow, { label: '风险' },
        h('ul', { className: 'vibe-ws-list' }, status.risks.map((risk, index) => h('li', { key: 'risk-' + String(index) },
          h(Badge, { tone: riskMetaOf(risk.level).tone, title: '风险等级：' + riskMetaOf(risk.level).label }, riskMetaOf(risk.level).label),
          h('span', { className: 'vibe-ws-risk-text' }, risk.text),
        )))),
      status.decisions.length === 0 ? null : h(WorkspaceRow, { label: '决策' },
        h('ul', { className: 'vibe-ws-list' }, status.decisions.map((decision, index) => h('li', { key: 'decision-' + String(index) },
          h(Badge, { tone: decision.status === 'open' ? 'warn' : 'muted' }, decision.status === 'open' ? '待定' : '已定'),
          h('span', { className: 'vibe-ws-risk-text' }, decision.text),
        )))),
      h(WorkspaceRow, { label: '更新于' },
        status.updatedAt + (updatedText === '' ? '' : '（' + updatedText + '）') +
          (status.revision > 0 ? ' · revision ' + String(status.revision) : '')),
    ))
    if (props.stale === true) {
      nodes.push(h(NoticeBar, null, '这份状态可能不是最新的（更新时间早于项目创建，或超过 14 天没更新）；让 DSH 用 project-status 技能刷新一下。'))
    }
  } else if (statusError !== '') {
    nodes.push(h(WarningBar, { warnings: ['状态库无法读取：' + statusError] }))
    nodes.push(h('p', { className: 'vibe-field-hint' },
      '让 DSH 用 project-status 技能按契约整份重建；不影响设置页里的插件事实与「补齐差异」。'))
  } else {
    nodes.push(h('div', { className: 'vibe-ws-empty' },
      '状态库还没有初始化：让 DSH 用 project-status 技能写一份（阶段 / 摘要 / 当前焦点 / 下一步 / 风险 / 待决决策）。'))
  }
  // 0060 / R-64：技能由插件直发后，项目里残留的旧副本不会再被读到（插件版本 rank 更低、总是赢）；
  // 这里只把事实摆出来，删不删由用户决定（插件不写项目文件）。
  if (skillLeftovers > 0) {
    nodes.push(h('div', { className: 'vibe-ws-hint' },
      h('span', null, '项目里还留着 ' + String(skillLeftovers) + ' 个旧技能副本：技能已由插件直接提供，副本不会再更新，确认后可删除 `.agents/skills/` 下的对应目录。')))
  }
  if (skillState === 'missing') {
    nodes.push(h('div', { className: 'vibe-ws-hint' },
      h('span', null, '项目里还没有 project-status 技能（内容资产），状态库暂时没人维护。'),
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        onClick: () => {
          if (typeof props.onAdopt === 'function') props.onAdopt()
        },
      }, '去纳管子页补齐技能'),
    ))
  }
  return h('div', {
    className: 'vibe-ws-block',
    'data-vibe-workspace-status': status === null ? (statusError === '' ? 'empty' : 'error') : 'ready',
  }, nodes)
}

/**
 * 待办块（v0.24.1 起在右栏，与状态块同排）：host 算好的单一清单；
 * 这里只画，不重排、不增删。
 *
 * v0.25.0（R-33）：块头加「＋ 新建待办」——就地录标题 → 组合根注入的 onCreateTodo
 * 建一张 **backlog** 任务并绑定当前项目（单一台账 D27，不新增存储 / 路由）→ 成功后重拉详情。
 * 只判「有没有填」（INV-1）；标题长度等由 host 校验。backlog 不自动派单（D28 不变）。
 *
 * v0.27.0（R-35）：待办 = 任务面板的只读投影（backlog / review / ready）；块头加副标题
 * 交代事实源，状态库决策与补齐差异不再进清单（它们分别在左侧状态块与设置页，各有原位）。
 *
 * v0.28.0（R-36）：行内动作——「编辑」就地改标题 / 正文（只带变化字段，走 tasks update）；
 * 「转就绪」二次确认后走 tasks move（就绪 = 派单队列：自动派单开启时约 0.5s 后可开跑）。
 * 三个回调都由组合根注入（能力之间零 import）；revision 来自待办条目，编辑正文时再取单条任务。
 * 只判「有没有填 / 有没有改」（INV-1）；长度与枚举仍由 host 判定；409 统一「已刷新」且草稿不合并。
 */
function WorkspaceTodos(props) {
  const todos = props.todos
  const items = todos === null || todos === undefined ? [] : todos.items
  const hidden = todos !== null && todos !== undefined && typeof todos.hidden === 'number' && todos.hidden > 0
    ? todos.hidden
    : 0
  const canAdd = typeof props.onCreateTodo === 'function'
  const canEdit = typeof props.onReadTodo === 'function' && typeof props.onSaveTodo === 'function'
  const canMove = typeof props.onMoveTodo === 'function'
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  // v0.28.0（R-36）：行内编辑 / 转就绪的本地状态（都不外抛，失败只提示 + 重拉）。
  const [editingId, setEditingId] = useState('')
  const [editingTask, setEditingTask] = useState(null)
  const [draft, setDraft] = useState({ title: '', body: '' })
  const [readingId, setReadingId] = useState('')
  const [saving, setSaving] = useState(false)
  const [movingId, setMovingId] = useState('')
  const [confirmingId, setConfirmingId] = useState('')
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const reload = () => {
    if (typeof props.onCreated === 'function') props.onCreated()
  }
  const closeEditor = () => {
    setEditingId('')
    setEditingTask(null)
    setDraft({ title: '', body: '' })
  }
  /** 409 / 磁盘被外部写：只提示「已刷新」，不合并草稿（与任务面板同口径）。 */
  const conflictOf = (failure) => {
    const code = failure !== null && typeof failure === 'object' && typeof failure.code === 'string' ? failure.code : ''
    return code === 'TASK_REVISION_CONFLICT' || code === 'STORE_STALE'
  }
  const reset = () => {
    setAdding(false)
    setTitle('')
    setError('')
  }
  const submit = () => {
    const text = asString(title).trim()
    if (text === '') {
      setError('先填一句待办标题。')
      return
    }
    if (pending) return
    setPending(true)
    setError('')
    Promise.resolve(props.onCreateTodo({ title: text, path: asString(props.path) }))
      .then(() => {
        setPending(false)
        reset()
        reload()
      })
      .catch((failure) => {
        setPending(false)
        setError(errorMessageOf(failure))
      })
  }
  const startEdit = (item) => {
    if (canEdit !== true || readingId !== '' || saving) return
    setActionError('')
    setNotice('')
    setConfirmingId('')
    setReadingId(item.taskId)
    setEditingId(item.taskId)
    setEditingTask(null)
    Promise.resolve(props.onReadTodo({ taskId: item.taskId }))
      .then((task) => {
        setEditingTask(task)
        setDraft(todoDraftOf(task))
      })
      .catch((failure) => {
        closeEditor()
        setActionError(errorMessageOf(failure))
      })
      .then(() => setReadingId(''))
  }
  const saveEdit = () => {
    if (saving || editingTask === null) return
    const issues = todoFormIssues(draft)
    if (issues.length > 0) {
      setActionError(issues[0].message)
      return
    }
    const patch = todoPatchOf(draft, editingTask)
    if (patch === null) {
      closeEditor()
      setNotice('没有改动。')
      return
    }
    setSaving(true)
    setActionError('')
    Promise.resolve(props.onSaveTodo({ taskId: editingTask.id, revision: editingTask.revision, patch }))
      .then(() => {
        setSaving(false)
        closeEditor()
        setNotice('已保存任务内容。')
        reload()
      })
      .catch((failure) => {
        setSaving(false)
        if (conflictOf(failure)) {
          closeEditor()
          setNotice('该任务已被修改，已刷新。')
          reload()
          return
        }
        setActionError(errorMessageOf(failure))
      })
  }
  const askReady = (item) => {
    setActionError('')
    setNotice('')
    closeEditor()
    setConfirmingId(item.taskId)
  }
  const confirmReady = (item) => {
    if (canMove !== true || movingId !== '') return
    if (!(typeof item.revision === 'number' && item.revision > 0)) {
      setActionError('读不到任务版本（revision），请刷新工作台后重试。')
      return
    }
    setMovingId(item.taskId)
    setConfirmingId('')
    setActionError('')
    Promise.resolve(props.onMoveTodo({ taskId: item.taskId, revision: item.revision, statusGroup: 'ready' }))
      .then(() => {
        setMovingId('')
        setNotice('已转就绪。就绪列是派单队列：若没开跑，可能是并发上限已满 / 同项目已有会话 / 派单已暂停 / 任务没关联项目。')
        reload()
      })
      .catch((failure) => {
        setMovingId('')
        if (conflictOf(failure)) {
          setNotice('该任务已被修改，已刷新。')
          reload()
          return
        }
        setActionError(errorMessageOf(failure))
      })
  }
  const rowOf = (item) => {
    const meta = todoMetaOf(item)
    const editing = editingId === item.taskId
    const confirming = confirmingId === item.taskId
    const moving = movingId === item.taskId
    const showActions = canEdit === true || canMove === true
    return h('div', { key: item.id, className: 'vibe-ws-todo', 'data-vibe-todo': item.kind, 'data-vibe-todo-id': item.taskId },
      h('div', { className: 'vibe-ws-todo-line' },
        h(Badge, { tone: meta.tone }, meta.label),
        h('span', { className: 'vibe-ws-todo-text' }, todoTextOf(item)),
        meta.hint === '' ? null : h('span', { className: 'vibe-ws-todo-hint' }, meta.hint),
        showActions !== true
          ? null
          : h('div', { className: 'vibe-ws-todo-actions' },
            canEdit === true && editing !== true
              ? h('button', {
                type: 'button',
                className: buttonClass('secondary'),
                'data-vibe-todo-edit': item.taskId,
                title: '就地改标题 / 正文（更多字段去「任务」面板）',
                disabled: saving || readingId !== '',
                onClick: () => startEdit(item),
              }, '编辑')
              : null,
            canMove === true && todoCanMoveReady(item) && confirming !== true
              ? h('button', {
                type: 'button',
                className: buttonClass('secondary'),
                'data-vibe-todo-ready': item.taskId,
                title: '转到「就绪」：就绪列是派单队列，自动派单开启时 DSH 会很快开始做',
                disabled: movingId !== '',
                onClick: () => askReady(item),
              }, moving === true ? '转就绪中…' : '转就绪')
              : null,
          ),
      ),
      confirming !== true
        ? null
        : h('div', { className: 'vibe-ws-todo-confirm', 'data-vibe-todo-confirm': item.taskId },
          h('span', null, '转到就绪？就绪列会被自动派单给 DSH（受并发上限 / 同项目互斥 / 暂停约束）。'),
          h('button', {
            type: 'button',
            className: buttonClass('primary'),
            'data-vibe-todo-confirm-yes': item.taskId,
            disabled: movingId !== '',
            onClick: () => confirmReady(item),
          }, '确认转就绪'),
          h('button', {
            type: 'button',
            className: buttonClass('secondary'),
            'data-vibe-todo-confirm-cancel': item.taskId,
            onClick: () => setConfirmingId(''),
          }, '取消'),
        ),
      editing !== true
        ? null
        : h('div', { className: 'vibe-ws-todo-editor', 'data-vibe-todo-editor': item.taskId },
          readingId === item.taskId
            ? h('p', { className: 'vibe-field-hint', 'data-vibe-todo-editor-loading': '' }, '正在读取任务内容…')
            : h('div', { className: 'vibe-ws-todo-editor-fields' },
              h('input', {
                type: 'text',
                className: 'vibe-input',
                value: draft.title,
                placeholder: '任务标题',
                'data-vibe-todo-edit-title': '',
                disabled: saving,
                onChange: (event) => {
                  const value = asString(event === undefined ? '' : event.target === undefined ? '' : event.target.value)
                  setDraft((current) => ({ title: value, body: current.body }))
                },
                onKeyDown: (event) => {
                  if (event === undefined) return
                  if (event.key === 'Escape') closeEditor()
                },
              }),
              h('textarea', {
                className: 'vibe-input vibe-ws-todo-body',
                rows: 3,
                value: draft.body,
                placeholder: '任务正文（可留空）',
                'data-vibe-todo-edit-body': '',
                disabled: saving,
                onChange: (event) => {
                  const value = asString(event === undefined ? '' : event.target === undefined ? '' : event.target.value)
                  setDraft((current) => ({ title: current.title, body: value }))
                },
              }),
              h('p', { className: 'vibe-field-hint' },
                '这里只改标题 / 正文；优先级、标签、项目关联去「任务」面板的详情抽屉改。'),
              h('div', { className: 'vibe-ws-todo-editor-actions' },
                h('button', {
                  type: 'button',
                  className: buttonClass('primary'),
                  'data-vibe-todo-save': '',
                  disabled: saving || readingId !== '',
                  onClick: saveEdit,
                }, saving === true ? '保存中…' : '保存'),
                h('button', {
                  type: 'button',
                  className: buttonClass('secondary'),
                  'data-vibe-todo-edit-cancel': '',
                  disabled: saving,
                  onClick: closeEditor,
                }, '取消'),
              ),
            ),
        ),
    )
  }
  const nodes = []
  if (asString(props.todosError) !== '') nodes.push(h(NoticeBar, null, props.todosError))
  if (notice !== '') nodes.push(h(NoticeBar, { 'data-vibe-todo-notice': '' }, notice))
  if (actionError !== '') {
    nodes.push(h('p', { className: 'vibe-ws-todo-error', role: 'alert', 'data-vibe-todo-action-error': '' }, actionError))
  }
  if (items.length === 0) {
    nodes.push(h('div', { className: 'vibe-ws-empty' },
      '这个项目还没有任务：点右上「＋ 新建待办」记一条自己的；「任务」面板里本项目的待办 / 待复核 / 就绪也会出现在这里。'))
  } else {
    nodes.push(h('div', { className: 'vibe-ws-todos', 'data-vibe-workspace-todos': String(items.length) }, items.map(rowOf)))
  }
  if (hidden > 0) {
    nodes.push(h('p', { className: 'vibe-ws-todo-more', 'data-vibe-todo-hidden': String(hidden) },
      '还有 ' + String(hidden) + ' 条待办没展示，去「任务」面板看全部。'))
  }
  const total = items.length + hidden
  return h('div', { className: 'vibe-ws-block', 'data-vibe-workspace-panel': 'todos' },
    h('div', { className: 'vibe-ws-section-head' },
      h('h3', { className: 'vibe-section-title' }, '待办'),
      h('div', { className: 'vibe-ws-todos-head-actions' },
        h(Badge, {
          tone: total === 0 ? 'muted' : 'ok',
          title: '本项目任务：自己记的待办 + 待复核 + 就绪（全部来自「任务」面板）',
        }, String(total) + ' 项'),
        canAdd !== true || adding === true
          ? null
          : h('button', {
            type: 'button',
            className: buttonClass('secondary'),
            'data-vibe-todo-add': '',
            title: '新建一条待办：自动绑定当前项目，存为任务面板「待办」列（不会自动派给 DSH）',
            onClick: () => {
              setError('')
              setAdding(true)
            },
          }, '＋ 新建待办'),
      ),
    ),
    // v0.27.0（R-35）：副标题交代事实源——待办是任务面板的投影，决策 / 差异不在这里（各有原位）。
    h('p', { className: 'vibe-ws-block-sub', 'data-vibe-todos-sub': '' },
      '本项目任务：待办 / 待复核 / 就绪，全部来自「任务」面板（决策见左侧状态块，补齐差异在设置页）。'),
    adding === true
      ? h('div', { className: 'vibe-ws-todo-form', 'data-vibe-todo-form': '' },
        h('input', {
          type: 'text',
          className: 'vibe-input',
          value: title,
          placeholder: '记一条待办…（回车保存）',
          'data-vibe-todo-input': '',
          disabled: pending,
          onChange: (event) => setTitle(asString(event === undefined ? '' : event.target === undefined ? '' : event.target.value)),
          onKeyDown: (event) => {
            if (event === undefined) return
            if (event.key === 'Enter') {
              event.preventDefault()
              submit()
            } else if (event.key === 'Escape') {
              reset()
            }
          },
        }),
        h('button', {
          type: 'button',
          className: buttonClass('primary'),
          disabled: pending,
          'data-vibe-todo-submit': '',
          onClick: submit,
        }, pending === true ? '保存中…' : '保存'),
        h('button', {
          type: 'button',
          className: buttonClass('secondary'),
          disabled: pending,
          onClick: reset,
        }, '取消'),
        error === '' ? null : h('p', { className: 'vibe-ws-todo-error', role: 'alert', 'data-vibe-todo-error': '' }, error),
      )
      : null,
    nodes)
}
/**
 * 插件事实块（manifest 元信息）：v0.24.1 起从工作台主页右栏整块移入「设置」页，
 * 放在补齐差异上方。仍是只读展示，缺字段用「—」而不是猜。
 */
function WorkspaceFacts(props) {
  const detail = props.detail
  const manifest = detail.manifest
  return h('div', {
    className: 'vibe-ws-block',
    'data-vibe-settings-facts': manifest === null ? 'no-manifest' : 'ready',
  },
  h('div', { className: 'vibe-ws-block-head' },
    h('h3', { className: 'vibe-section-title' }, '插件事实'),
    h(Badge, { tone: 'muted', title: '来自项目里的 vibe-studio.json（插件只读）' }, 'manifest'),
  ),
  h(DetailSummaryRows, { rows: detailRowsOf(detail, manifest, props.stateMeta, props.templates) }),
  )
}

/** 未纳管 / manifest 坏 / 刷新失败的提示条（工作台与设置页共用）。 */
function workspaceBarsOf(detail, failure) {
  const nodes = []
  if (failure !== null && failure !== undefined) {
    nodes.push(h('div', { className: 'vibe-stale', role: 'status' },
      '刷新失败：' + errorMessageOf(failure) + '（下面是上一次的结果）'))
  }
  if (detail.manifestError !== '') {
    nodes.push(h(WarningBar, { warnings: ['manifest 无法读取：' + detail.manifestError] }))
  }
  if (detail.managed !== true && detail.manifestError === '') {
    nodes.push(h(NoticeBar, null, '该目录还没有 vibe-studio.json（未纳管）；可在纳管子页补齐后接入。'))
  }
  return nodes
}

/** 读取失败态（两个页面共用）。 */
function WorkspaceFailure(props) {
  return h('div', null,
    h(ErrorBox, { error: props.failure, title: '读不到项目工作台', fallback: '读取项目详情失败。' }),
    h('div', { className: 'vibe-footer' },
      h('button', { type: 'button', className: buttonClass('primary'), onClick: props.onRetry }, '重试'),
      h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onBack }, props.backLabel),
    ),
  )
}

/**
 * 项目工作台主页（单页）：状态 / 待办两栏（v0.24.1 起）；插件事实与补齐差异都在「设置」页。
 * 加载 / 失败态与详情页一致（可刷新 / 重试），数据全部来自同一个 useProjectDetail。
 */
function WorkspacePanel(props) {
  const detailSource = props.detail
  const state = detailSource.state
  const requestedPath = asString(detailSource.path)
  // state.path 是「这份状态对应的请求路径」：不一致说明 effect 还没跑（刚点卡）或正在换项目，
  // 此时旧项目的 detail / error 都不能冒充当前请求——先当加载中。
  const pendingPath = asString(state.path) !== requestedPath
  const detail = pendingPath ? null : state.detail
  const failure = pendingPath ? null : (state.error !== null && state.error !== undefined ? state.error : null)
  const loading = pendingPath || state.phase === 'loading' || state.phase === 'idle'
  const refreshing = state.phase === 'refreshing'
  const manifest = detail === null || detail === undefined ? null : detail.manifest
  const subtitle = detail === null || detail === undefined
    ? '读取项目状态与待办…'
    : (manifest !== null && manifest.displayName !== '' ? manifest.displayName : detail.dirName) +
      '（' + (manifest !== null && manifest.id !== '' ? manifest.id : '未纳管') + '）'

  const header = h(WorkspaceHeader, {
    title: '项目工作台',
    subtitle,
    onBack: props.onBack,
    backLabel: '返回看板',
    onRefresh: detailSource.reload,
    refreshTitle: '重新读取项目状态、待办与差异（只读）',
    loading,
    refreshing,
  })

  let body
  if (detail === null && failure !== null) {
    body = h(WorkspaceFailure, { failure, onRetry: detailSource.reload, onBack: props.onBack, backLabel: '返回看板' })
  } else if (detail === null) {
    body = h('div', { className: 'vibe-loading', role: 'status', 'aria-live': 'polite' }, '正在读取项目工作台…')
  } else {
    const modules = modulesOfDetail(detail)
    const modulesSummary = modulesSummaryOf(modules)
    body = h('div', null,
      workspaceBarsOf(detail, failure),
      h('div', { className: 'vibe-ws-actions' },
        h('button', {
          type: 'button',
          className: buttonClass('secondary'),
          onClick: props.onModules,
          'data-vibe-open-modules': modules === null ? 'empty' : 'ready',
        }, h(Icon, { name: 'graph' }), modulesSummary === '' ? '功能图（未登记）' : '功能图 · ' + modulesSummary),
        // v0.37.0（R-51 / 提案 0046）：界面示意图搬成左栏独立入口「UI/UX」，工作台不再有二级页按钮
        // （面板之间没有跳转服务，留着就是死入口）。
      ),
      // v0.24.1：上排两栏 = 左「项目状态」+ 右「待办」；插件事实整块移入「设置」页。
      h('div', { className: 'vibe-workspace-grid', 'data-vibe-workspace-panel': 'overview' },
        h(StatusBlock, {
          status: detail.status,
          statusError: detail.statusError,
          stale: statusStaleOf(detail.status, manifest),
          skillState: statusSkillStateOf(detail),
          skillLeftovers: detail !== null && detail.skillsState !== null && detail.skillsState !== undefined
            ? detail.skillsState.leftovers.length
            : 0,
          onAdopt: () => props.onAdopt(detail.path, [STATUS_SKILL_ID]),
        }),
        h(WorkspaceTodos, {
          todos: detail.todos,
          todosError: detail.todosError,
          path: detail.path,
          onCreateTodo: props.onCreateTodo,
          // v0.28.0（R-36）：行内编辑 / 转就绪的回调（组合根注入；缺注入时行上不出现动作按钮）。
          onReadTodo: props.onReadTodo,
          onSaveTodo: props.onSaveTodo,
          onMoveTodo: props.onMoveTodo,
          onCreated: detailSource.reload,
        }),
      ),
    )
  }

  return h('div', {
    className: 'vibe-root',
    'data-vibe-studio-workspace': '',
    'data-vibe-page': 'project-workspace',
  },
  h('div', { className: 'vibe-page' }, header, h('div', { className: 'vibe-body' }, body)),
  )
}

/**
 * 工作台的设置页（v0.19.2）：面板左下角「设置」按钮打开。
 *
 * 低频 / 项目级内容放这里：**插件事实**（manifest 元信息，v0.24.1 起从主页移入）+
 * **只读补齐差异**（统计 / 文件树 / manifest 与 git 动作 / 警告）+ 「去纳管子页补齐」。
 * 设置页是全局入口，没选中项目时给「先在项目卡打开项目」的提示。
 * 复用工作台同一份 detail（不额外请求）；设置页不写盘（写盘仍在纳管子页确认后）。
 */
function WorkspaceSettingsPanel(props) {
  const detailSource = props.detail
  const state = detailSource.state
  const requestedPath = asString(detailSource.path)
  const hasProject = requestedPath !== ''
  const pendingPath = asString(state.path) !== requestedPath
  const detail = pendingPath ? null : state.detail
  const failure = pendingPath ? null : (state.error !== null && state.error !== undefined ? state.error : null)
  const loading = hasProject && (pendingPath || state.phase === 'loading' || state.phase === 'idle')
  const refreshing = state.phase === 'refreshing'
  const manifest = detail === null || detail === undefined ? null : detail.manifest
  const projectLabel = manifest !== null && manifest.displayName !== '' ? manifest.displayName : (detail === null || detail === undefined ? '' : detail.dirName)
  const subtitle = hasProject
    ? (projectLabel === '' ? '项目级工具' : '项目：' + projectLabel + '（' + (manifest !== null && manifest.id !== '' ? manifest.id : '未纳管') + '）')
    : '工作台设置：项目级低频内容放在这里'

  const header = h(WorkspaceHeader, {
    title: '设置',
    subtitle,
    onBack: hasProject ? props.onBackWorkspace : props.onBackHome,
    backLabel: hasProject ? '返回工作台' : '返回看板',
    onRefresh: detailSource.reload,
    refreshTitle: '重新读取项目详情与补齐差异（只读）',
    loading,
    refreshing,
  })

  let body
  if (!hasProject) {
    body = h('div', null,
      h(NoticeBar, null, '还没有选中项目：回工作台主页点一张项目卡打开项目，设置里会显示它的插件事实与补齐差异预览。'),
      h('div', { className: 'vibe-ws-section', 'data-vibe-settings-project': '0' },
        h('div', { className: 'vibe-ws-section-head' },
          h('h3', { className: 'vibe-section-title' }, '项目级工具'),
          h(Badge, { tone: 'muted' }, '需要先打开项目'),
        ),
        h('p', { className: 'vibe-ws-diff-line' },
          '插件事实（manifest 元信息）、补齐差异（只读预览）、技能补齐等按项目生效的内容都放在这里，不会写盘。'),
      ),
    )
  } else if (detail === null && failure !== null) {
    body = h(WorkspaceFailure, { failure, onRetry: detailSource.reload, onBack: props.onBackWorkspace, backLabel: '返回工作台' })
  } else if (detail === null) {
    body = h('div', { className: 'vibe-loading', role: 'status', 'aria-live': 'polite' }, '正在读取项目详情…')
  } else {
    const canAdopt = detail.plan !== null && detail.plan !== undefined
    body = h('div', null,
      workspaceBarsOf(detail, failure),
      // v0.24.1：插件事实整块从工作台主页移到这里（补齐差异上方）。
      h('div', { className: 'vibe-ws-section', 'data-vibe-settings-facts-section': '' },
        h(WorkspaceFacts, { detail, stateMeta: detailStateOf(detail), templates: props.templates }),
      ),
      // R-34（提案 0034）：项目 MCP 分配（全局 MCP 行按项目白名单收窄；只写 .vibe-studio/mcp.json）。
      h(McpSection, { panel: props.mcp }),
      h(DetailDiffSection, { detail }),
      h('div', { className: 'vibe-footer' },
        canAdopt
          ? h('button', {
            type: 'button',
            className: buttonClass('primary'),
            onClick: () => props.onAdopt(detail.path),
            title: '带这个路径进入纳管子页：先生成差异预览，确认后才补齐',
          }, '去纳管子页补齐')
          : null,
      ),
    )
  }

  return h('div', { className: 'vibe-root', 'data-vibe-studio-settings': '' },
    h('div', { className: 'vibe-page' }, header, h('div', { className: 'vibe-body' }, body)),
  )
}
