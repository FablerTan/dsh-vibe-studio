/**
 * dsh-vibe-studio — client View：创建子页（R-9）
 *
 * 三个阶段一块画：填表 / 计划预览 / 执行日志（含完成、失败、已取消的收尾态）。
 * 所有状态与动作来自 useCreateWizard（ViewModel）；本文件不取数、不发请求、不做校验规则。
 * 排版 / 颜色走 theme.js 的 `vibe-` 类名（DSH 设计令牌），组件里不写颜色值与内联样式。
 */

/** 目标位置摘要：父目录 + 目录名（没配父目录时给出填空提示）。 */
function targetPreviewOf(form, configuredParent) {
  const name = form.id === '' ? '（项目名称）' : form.id
  return asString(configuredParent) === '' ? '' : asString(configuredParent) + '/' + name
}

/** 阶段一：填表。 */
function CreateFormSection(props) {
  const wizard = props.wizard
  const form = wizard.form
  const issues = Array.isArray(wizard.issues) ? wizard.issues : []
  const parentConfigured = wizard.configuredParent !== ''
  return h('div', null,
    h('div', { className: 'vibe-form', 'data-vibe-page': 'create-form' },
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
      h(TemplateSelect, {
        templates: props.templates,
        value: form.template,
        hint: '模板内容与文件规则由引擎与资产决定（INV-1）；默认 DSH 插件，选 Obsidian 插件会生成其骨架与 docs。',
        onChange: (value) => wizard.setField('template', value),
      }),
      h(SkillPicker, {
        skills: filterSkillsForTemplate(props.skills, form.template),
        selected: form.skills,
        label: '技能（可选）',
        hint: '技能由插件直接提供（dsh-plugin 项目里不再落副本），这里的勾选只写进 manifest.skills 作为声明；Obsidian 模板仍按勾选复制真实目录 + .dsh/skills 相对链接。',
        onToggle: wizard.toggleSkill,
      }),
      parentConfigured
        ? h('div', { className: 'vibe-field' },
          h('span', { className: 'vibe-field-label' }, '目标位置'),
          h('div', { className: 'vibe-text' }, targetPreviewOf(form, wizard.configuredParent)),
          h('span', { className: 'vibe-field-hint' }, '父目录取自「插件」页里的配置（config.projectParent，保存立即生效）；目录名 = 项目名称。'),
        )
        : h(Field, {
          field: 'parent',
          label: '目标位置（父目录绝对路径）',
          value: form.parent,
          placeholder: '/Users/me/projects',
          hint: '可以在左栏「插件」页给本插件配置项目父目录；没配置时必须在这里填绝对路径（父目录必须已存在）。',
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
      : h('ul', { className: 'vibe-issues', role: 'alert' },
        issues.map((issue) => h('li', { key: issue.field }, issue.message)),
      ),
    h('div', { className: 'vibe-footer' },
      h('button', { type: 'button', className: buttonClass('primary'), onClick: wizard.submitPlan }, '生成计划'),
      h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onBack }, '取消'),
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
    h('div', { className: 'vibe-panel', 'data-vibe-page': 'create-preview' },
      h('div', { className: 'vibe-summary' },
        h('span', { className: 'vibe-summary-key' }, '目标目录'),
        h('span', { className: 'vibe-summary-value' }, plan.target),
        h('span', { className: 'vibe-summary-key' }, '模板'),
        h('span', { className: 'vibe-summary-value' }, plan.template),
        h('span', { className: 'vibe-summary-key' }, '文件'),
        h('span', { className: 'vibe-summary-value' }, '将写入 ' + String(stats.write) + ' 个，跳过 ' + String(stats.skip) + ' 个（零覆盖）'),
        h('span', { className: 'vibe-summary-key' }, '技能'),
        h('span', { className: 'vibe-summary-value' }, plan.skills.length === 0 ? '未选择' : plan.skills.join(' / ')),
        h('span', { className: 'vibe-summary-key' }, 'manifest'),
        h('span', { className: 'vibe-summary-value' }, manifestSummaryOf(plan.manifestAction)),
        h('span', { className: 'vibe-summary-key' }, 'git'),
        h('span', { className: 'vibe-summary-value' }, gitSummaryOf(plan.git)),
        h('span', { className: 'vibe-summary-key' }, '计划摘要'),
        h('span', { className: 'vibe-summary-value' }, shortDigestOf(plan.digest) + '（执行时由 host 重算比对）'),
      ),
    ),
    h('div', { className: 'vibe-section' },
      h('h3', { className: 'vibe-section-title' }, '将写入的文件树'),
      h(PlanFileRows, { rows: wizard.planRows }),
    ),
    h(WarningBar, { warnings: plan.warnings }),
    h('div', { className: 'vibe-footer' },
      h('button', { type: 'button', className: buttonClass('primary'), onClick: wizard.submitApply }, '确认执行'),
      h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onBackForm }, '返回修改'),
    ),
  )
}

/** 任务运行中：进度 + 逐行日志 + 取消。 */
function CreateRunningSection(props) {
  const wizard = props.wizard
  return h('div', null,
    h('div', { className: 'vibe-loading', role: 'status', 'aria-live': 'polite', 'data-vibe-page': 'create-running' }, props.title),
    h(LogPanel, { lines: logLinesOf(wizard) }),
    h('div', { className: 'vibe-footer' },
      h('button', { type: 'button', className: buttonClass('secondary'), onClick: wizard.cancel }, '取消任务'),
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
  const handover = wizard.handover
  const hasHandover = handover !== null && handover !== undefined && handover.delivered === true
  return h('div', null,
    h(NoticeBar, { tone: 'ok' },
      '已创建：写入 ' + String(changed) + ' 个文件，跳过 ' + String(skipped) + ' 个' +
        (degraded ? '；git 步骤已降级（宿主没有 subprocess）' : '') + '。',
    ),
    h(HandoverNotice, { handover, opened: wizard.opened }),
    target === '' ? null : h('div', { className: 'vibe-meta' }, '目标目录：' + target),
    h(LogPanel, { lines: logLinesOf(wizard) }),
    h('div', { className: 'vibe-footer' },
      hasHandover ? h('button', { type: 'button', className: buttonClass('secondary'), onClick: wizard.openHandover }, '打开交接会话') : null,
      h('button', { type: 'button', className: buttonClass('primary'), onClick: props.onHome }, '回到看板'),
      h('button', { type: 'button', className: buttonClass('secondary'), onClick: wizard.reset }, '再建一个'),
    ),
  )
}

/** 失败态：host 的 message + 按 code 的提示 + 日志。 */
function CreateFailedSection(props) {
  const wizard = props.wizard
  const handover = wizard.handover
  const hasHandover = handover !== null && handover !== undefined && handover.delivered === true
  return h('div', null,
    h(ErrorBox, { error: wizard.error, title: '创建失败', fallback: '任务失败；请返回修改后重试。' }),
    h(HandoverNotice, { handover, opened: wizard.opened }),
    h(LogPanel, { lines: logLinesOf(wizard) }),
    h('div', { className: 'vibe-footer' },
      hasHandover ? h('button', { type: 'button', className: buttonClass('secondary'), onClick: wizard.openHandover }, '打开交接会话') : null,
      h('button', { type: 'button', className: buttonClass('primary'), onClick: wizard.backToForm }, '返回修改'),
      h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onHome }, '回到看板'),
    ),
  )
}

/** 已取消：写盘已停，已写入的文件交给用户处理。 */
function CreateCancelledSection(props) {
  const wizard = props.wizard
  return h('div', null,
    h(NoticeBar, null, '已取消：不再产生新的写盘；已写入的文件保留在目标目录，可在看板里查看。'),
    h(LogPanel, { lines: logLinesOf(wizard) }),
    h('div', { className: 'vibe-footer' },
      h('button', { type: 'button', className: buttonClass('primary'), onClick: wizard.backToForm }, '返回修改'),
      h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onHome }, '回到看板'),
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
    section = h(CreateFormSection, { wizard, onBack: props.onBack, templates: props.templates, skills: props.skills })
  }

  return h('div', { className: 'vibe-root', 'data-vibe-studio-create': '' },
    h('div', { className: 'vibe-page' },
      h('div', { className: 'vibe-head' },
        h('div', { className: 'vibe-heading' },
          h('h2', { className: 'vibe-title' }, '新建项目'),
          h('p', { className: 'vibe-subtitle' }, '填表 → 计划预览（只读）→ 确认执行并逐行看日志；写盘只发生在你确认之后。'),
        ),
        h('div', { className: 'vibe-actions' },
          h(PageSwitch, { active: PAGE_CREATE, onAdopt: props.onAdopt }),
          h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onBack }, '返回看板'),
        ),
      ),
      h(Stepper, { step: wizard.step }),
      h('div', { className: 'vibe-body' }, section),
    ),
  )
}
