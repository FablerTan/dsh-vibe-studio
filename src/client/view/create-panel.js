/**
 * dsh-vibe-studio — client View：创建子页（R-9）
 *
 * 三个阶段一块画：填表 / 计划预览 / 执行日志（含完成、失败、已取消的收尾态）。
 * 所有状态与动作来自 useCreateWizard（ViewModel）；本文件不取数、不发请求、不做校验规则。
 */

/** 目标位置摘要：父目录 + 目录名（没配父目录时给出填空提示）。 */
function targetPreviewOf(form, configuredParent) {
  const name = form.id === '' ? '（项目名称）' : form.id
  return asString(configuredParent) === '' ? '' : asString(configuredParent) + '/' + name
}

/** git 动作 → 一句话（plan 里是布尔事实，这里只翻译成中文）。 */
function gitSummaryOf(git) {
  if (git === null || git === undefined || git.enabled !== true) return '不启用（不 init、不写 hook）'
  const parts = []
  parts.push(git.init === true ? 'git init' : '已有 .git')
  parts.push(git.hook === true ? '写提交前检查 hook' : '已有 hook')
  return parts.join(' + ')
}

/** 计划摘要里的短摘要串（只用于展示，执行时由 host 重算比对）。 */
function shortDigestOf(digest) {
  const text = asString(digest)
  return text === '' ? '（无）' : text.slice(0, 12) + '…'
}

function targetPathOf(plan) {
  return plan === null || plan === undefined ? '' : asString(plan.target)
}

function logLinesOf(wizard) {
  const job = wizard.job
  return job === null || job === undefined || !Array.isArray(job.lines) ? [] : job.lines
}

/** 阶段一：填表。 */
function CreateFormSection(props) {
  const wizard = props.wizard
  const form = wizard.form
  const issues = Array.isArray(wizard.issues) ? wizard.issues : []
  const parentConfigured = wizard.configuredParent !== ''
  return h('div', null,
    h('div', { style: styles.form, 'data-vibe-page': 'create-form' },
      h(Field, {
        field: 'id',
        label: '项目名称',
        value: form.id,
        placeholder: 'my-plugin',
        hint: '目录名 = 包名 = 插件 id；格式由引擎校验（小写 kebab-case），面板不重复实现规则。',
        onChange: (value) => wizard.setField('id', value),
      }),
      h(Field, {
        field: 'displayName',
        label: '显示名称',
        value: form.displayName,
        placeholder: '我的插件',
        hint: '只写进 manifest 用作卡片展示名，不污染项目元数据。',
        onChange: (value) => wizard.setField('displayName', value),
      }),
      parentConfigured
        ? h('div', { style: styles.readonlyRow },
          h('span', { style: styles.fieldLabel }, '目标位置'),
          h('div', { style: styles.mono }, targetPreviewOf(form, wizard.configuredParent)),
          h('span', { style: styles.fieldHint }, '父目录取自 profile 配置（config.projectParent）；目录名 = 项目名称。'),
        )
        : h(Field, {
          field: 'parent',
          label: '目标位置（父目录绝对路径）',
          value: form.parent,
          placeholder: '/Users/me/projects',
          hint: 'profile 里没有配置 config.projectParent 时必须填；父目录必须已存在。',
          onChange: (value) => wizard.setField('parent', value),
        }),
      h(Toggle, {
        field: 'git',
        label: '启用 git（git init + 提交前检查 hook）',
        checked: form.git,
        hint: '默认启用；hook 直接写入 .git/hooks/pre-commit，不入库。',
        onChange: wizard.setGit,
      }),
    ),
    issues.length === 0
      ? null
      : h('ul', { style: styles.issueList, role: 'alert' },
        issues.map((issue) => h('li', { key: issue.field }, issue.message)),
      ),
    h('div', { style: styles.footer },
      h('button', { type: 'button', style: buttonStyle('primary', false), onClick: wizard.submitPlan }, '生成计划'),
      h('button', { type: 'button', style: buttonStyle('secondary', false), onClick: props.onBack }, '取消'),
    ),
  )
}

/** 阶段二：计划预览（只读，确认后才允许执行）。 */
function CreatePreviewSection(props) {
  const wizard = props.wizard
  const plan = wizard.plan
  if (plan === null || plan === undefined) return null
  const stats = wizard.planStats === null || wizard.planStats === undefined
    ? { write: 0, skip: 0, total: 0 }
    : wizard.planStats
  return h('div', null,
    h('div', { style: styles.summary, 'data-vibe-page': 'create-preview' },
      h('span', { style: styles.summaryKey }, '目标目录'),
      h('span', { style: styles.summaryValue }, plan.target),
      h('span', { style: styles.summaryKey }, '模板'),
      h('span', { style: styles.summaryValue }, plan.template),
      h('span', { style: styles.summaryKey }, '文件'),
      h('span', { style: styles.summaryValue }, '将写入 ' + String(stats.write) + ' 个，跳过 ' + String(stats.skip) + ' 个（零覆盖）'),
      h('span', { style: styles.summaryKey }, 'manifest'),
      h('span', { style: styles.summaryValue }, plan.manifestAction === 'write' ? '写入 vibe-studio.json' : '已存在，跳过'),
      h('span', { style: styles.summaryKey }, 'git'),
      h('span', { style: styles.summaryValue }, gitSummaryOf(plan.git)),
      h('span', { style: styles.summaryKey }, '计划摘要'),
      h('span', { style: styles.summaryValue }, shortDigestOf(plan.digest) + '（执行时由 host 重算比对）'),
    ),
    h('div', { style: styles.section },
      h('h3', { style: styles.sectionTitle }, '将写入的文件树'),
      h(PlanFileRows, { rows: wizard.planRows }),
    ),
    h(WarningBar, { warnings: plan.warnings }),
    h('div', { style: styles.footer },
      h('button', { type: 'button', style: buttonStyle('primary', false), onClick: wizard.submitApply }, '确认执行'),
      h('button', { type: 'button', style: buttonStyle('secondary', false), onClick: props.onBackForm }, '返回修改'),
    ),
  )
}

/** 任务运行中：进度 + 逐行日志 + 取消。 */
function CreateRunningSection(props) {
  const wizard = props.wizard
  return h('div', null,
    h('div', { style: styles.loading, role: 'status', 'aria-live': 'polite', 'data-vibe-page': 'create-running' }, props.title),
    h(LogPanel, { lines: logLinesOf(wizard) }),
    h('div', { style: styles.footer },
      h('button', { type: 'button', style: buttonStyle('secondary', false), onClick: wizard.cancel }, '取消任务'),
    ),
  )
}

/** 完成态。 */
function CreateDoneSection(props) {
  const wizard = props.wizard
  const job = wizard.job
  const outcome = job === null || job === undefined ? null : job.outcome
  const changed = outcome === null ? 0 : outcome.changed
  const skipped = outcome === null ? 0 : outcome.skipped
  const degraded = job !== null && job !== undefined && job.degraded === true
  const target = targetPathOf(wizard.plan)
  return h('div', null,
    h(NoticeBar, { tone: 'ok' },
      '已创建：写入 ' + String(changed) + ' 个文件，跳过 ' + String(skipped) + ' 个' +
        (degraded ? '；git 步骤已降级（宿主没有 subprocess）' : '') + '。',
    ),
    target === '' ? null : h('div', { style: styles.metaLine }, '目标目录：' + target),
    h(LogPanel, { lines: logLinesOf(wizard) }),
    h('div', { style: styles.footer },
      h('button', { type: 'button', style: buttonStyle('primary', false), onClick: props.onHome }, '回到看板'),
      h('button', { type: 'button', style: buttonStyle('secondary', false), onClick: wizard.reset }, '再建一个'),
    ),
  )
}

/** 失败态：host 的 message + 按 code 的提示 + 日志。 */
function CreateFailedSection(props) {
  const wizard = props.wizard
  return h('div', null,
    h(ErrorBox, { error: wizard.error, title: '创建失败', fallback: '任务失败；请返回修改后重试。' }),
    h(LogPanel, { lines: logLinesOf(wizard) }),
    h('div', { style: styles.footer },
      h('button', { type: 'button', style: buttonStyle('primary', false), onClick: wizard.backToForm }, '返回修改'),
      h('button', { type: 'button', style: buttonStyle('secondary', false), onClick: props.onHome }, '回到看板'),
    ),
  )
}

/** 已取消：写盘已停，已写入的文件交给用户处理。 */
function CreateCancelledSection(props) {
  const wizard = props.wizard
  return h('div', null,
    h(NoticeBar, null, '已取消：不再产生新的写盘；已写入的文件保留在目标目录，可在看板里查看。'),
    h(LogPanel, { lines: logLinesOf(wizard) }),
    h('div', { style: styles.footer },
      h('button', { type: 'button', style: buttonStyle('primary', false), onClick: wizard.backToForm }, '返回修改'),
      h('button', { type: 'button', style: buttonStyle('secondary', false), onClick: props.onHome }, '回到看板'),
    ),
  )
}

/** 创建子页：按阶段装配上面的分块。 */
function CreatePanel(props) {
  const wizard = props.wizard
  const phase = wizard.phase

  let section
  if (phase === 'planning') {
    section = h(CreateRunningSection, { wizard, title: '正在生成计划（只读，不写盘）…' })
  } else if (phase === 'preview') {
    section = h(CreatePreviewSection, { wizard, onBackForm: wizard.backToForm })
  } else if (phase === 'applying') {
    section = h(CreateRunningSection, { wizard, title: '正在执行计划：逐行输出见下…' })
  } else if (phase === 'done') {
    section = h(CreateDoneSection, { wizard, onHome: props.onBack })
  } else if (phase === 'failed') {
    section = h(CreateFailedSection, { wizard, onHome: props.onBack })
  } else if (phase === 'cancelled') {
    section = h(CreateCancelledSection, { wizard, onHome: props.onBack })
  } else {
    section = h(CreateFormSection, { wizard, onBack: props.onBack })
  }

  return h('div', { style: styles.root, 'data-vibe-studio-create': '' },
    h('div', { style: styles.header },
      h('div', { style: styles.headerText },
        h('h2', { style: styles.title }, '新建项目'),
        h('p', { style: styles.subtitle }, '填表 → 计划预览（只读）→ 确认执行并逐行看日志；写盘只发生在你确认之后。'),
      ),
      h('div', { style: styles.actions },
        h('button', { type: 'button', style: buttonStyle('secondary', false), onClick: props.onBack }, '返回看板'),
      ),
    ),
    h(Stepper, { step: wizard.step }),
    h('div', { style: styles.body }, section),
  )
}
