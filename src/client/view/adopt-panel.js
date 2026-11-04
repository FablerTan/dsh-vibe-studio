/**
 * dsh-vibe-studio — client View：纳管子页（R-10）
 *
 * 三个阶段一块画：选目录 / 差异预览 / 补齐日志（含完成、失败、已取消的收尾态）。
 * 所有状态与动作来自 useAdoptWizard（ViewModel）；本文件不取数、不发请求、不做校验规则。
 * 与创建子页共用 LogPanel / PlanFileRows / Stepper / ErrorBox 与同一套任务轮询。
 * 排版 / 颜色走 theme.js 的 `vibe-` 类名（DSH 设计令牌），组件里不写颜色值与内联样式。
 */

/** 归属一句话：目标目录是否已被管理（判定来自 host 的 inspectProject）。 */
function ownershipTextOf(detail) {
  if (detail === null || detail === undefined) return ''
  if (detail.managed === true) return '已纳管（只补齐缺失项，已有内容零覆盖）'
  return '未纳管（补齐后将写入 vibe-studio.json）'
}

/** 阶段一：选目标目录（候选列表点选，或手填绝对路径）。 */
function AdoptFormSection(props) {
  const wizard = props.wizard
  const form = wizard.form
  const issues = Array.isArray(wizard.issues) ? wizard.issues : []
  const configuredParent = asString(props.configuredParent)
  return h('div', null,
    h('div', { className: 'vibe-form', 'data-vibe-page': 'adopt-form' },
      h('div', { className: 'vibe-field' },
        h('span', { className: 'vibe-field-label' }, '候选目录（已存在但还没被管理）'),
        h('div', { className: 'vibe-field-hint' },
          configuredParent === ''
            ? '还没配置项目父目录（config.projectParent）；可在左栏「插件」页给本插件配置，或在下面直接填写目标目录的绝对路径。'
            : '来自扫描目录 ' + configuredParent + '；点一项自动填入目标路径。',
        ),
        h(CandidateList, {
          candidates: props.candidates,
          selected: form.path,
          onSelect: wizard.selectCandidate,
        }),
        h('div', { className: 'vibe-footer' },
          h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onRescan }, '重新扫描'),
        ),
      ),
      h(Field, {
        field: 'path',
        label: '目标目录（绝对路径）',
        value: form.path,
        placeholder: '/Users/me/projects/my-plugin',
        hint: '目录必须已存在；是否存在、目录名能否当 id 由引擎判定（面板不重复实现规则）。',
        onChange: (value) => wizard.setField('path', value),
      }),
      h(Field, {
        field: 'displayName',
        label: '显示名称（可选）',
        value: form.displayName,
        placeholder: '我的插件',
        hint: '只对还没有 manifest 的目录生效，留空则用目录名；已纳管项目以 manifest 为准。',
        onChange: (value) => wizard.setField('displayName', value),
      }),
      h(TemplateSelect, {
        templates: props.templates,
        value: form.template,
        hint: '目标目录已有 manifest 时以 manifest 的模板为准；否则用这里选的模板生成补齐计划。',
        onChange: (value) => wizard.setField('template', value),
      }),
      h(SkillPicker, {
        skills: filterSkillsForTemplate(props.skills, form.template),
        selected: form.skills,
        label: '技能（可选）',
        hint: '按模板落点补齐技能文件（已有文件零覆盖）；已有 manifest 时默认不改 manifest，勾选合并才写 skills。',
        onToggle: wizard.toggleSkill,
      }),
    ),
    issues.length === 0
      ? null
      : h('ul', { className: 'vibe-issues', role: 'alert' },
        issues.map((issue) => h('li', { key: issue.field }, issue.message)),
      ),
    h('div', { className: 'vibe-footer' },
      h('button', { type: 'button', className: buttonClass('primary'), onClick: wizard.submitScan }, '生成差异预览'),
      h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onBack }, '取消'),
    ),
  )
}

/** 阶段二：差异预览（只读；确认后才会补齐，零覆盖）。 */
function AdoptPreviewSection(props) {
  const wizard = props.wizard
  const plan = wizard.plan
  if (plan === null || plan === undefined) return null
  const detail = wizard.detail
  const stats = wizard.planStats === null || wizard.planStats === undefined
    ? { write: 0, skip: 0, total: 0 }
    : wizard.planStats
  const manifestError = detail === null || detail === undefined ? '' : asString(detail.manifestError)
  return h('div', null,
    h('div', { className: 'vibe-panel', 'data-vibe-page': 'adopt-preview' },
      h('div', { className: 'vibe-summary' },
        h('span', { className: 'vibe-summary-key' }, '目标目录'),
        h('span', { className: 'vibe-summary-value' }, plan.target),
        h('span', { className: 'vibe-summary-key' }, '归属'),
        h('span', { className: 'vibe-summary-value' }, ownershipTextOf(detail)),
        h('span', { className: 'vibe-summary-key' }, '项目 id'),
        h('span', { className: 'vibe-summary-value' }, plan.id),
        h('span', { className: 'vibe-summary-key' }, '显示名称'),
        h('span', { className: 'vibe-summary-value' }, plan.displayName),
        h('span', { className: 'vibe-summary-key' }, '模板'),
        h('span', { className: 'vibe-summary-value' }, plan.template),
        h('span', { className: 'vibe-summary-key' }, '文件'),
        h('span', { className: 'vibe-summary-value' }, '将写入 ' + String(stats.write) + ' 个，跳过 ' + String(stats.skip) + ' 个（含技能与链接；零覆盖）'),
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
    detail !== null && detail !== undefined && detail.managed === true
      ? h(Toggle, {
        field: 'mergeManifest',
        label: '同时合并 manifest.skills（默认不改 manifest）',
        checked: wizard.form.mergeManifest === true,
        hint: '勾选后计划把 manifest 标成「更新」并合并 skills；模板文件仍零覆盖。切换会重新生成计划。',
        onChange: wizard.setMergeManifest,
      })
      : null,
    h('div', { className: 'vibe-section' },
      h('h3', { className: 'vibe-section-title' }, '补齐计划（只写缺失文件）'),
      h(PlanFileRows, { rows: wizard.planRows }),
    ),
    manifestError === '' ? null : h(WarningBar, { warnings: ['manifest 无法读取：' + manifestError] }),
    h(WarningBar, { warnings: plan.warnings }),
    h('div', { className: 'vibe-footer' },
      h('button', { type: 'button', className: buttonClass('primary'), onClick: wizard.submitApply }, '确认补齐'),
      h('button', { type: 'button', className: buttonClass('secondary'), onClick: wizard.backToForm }, '返回重选'),
    ),
  )
}

/** 任务运行中：进度 + 逐行日志 + 取消。 */
function AdoptRunningSection(props) {
  const wizard = props.wizard
  return h('div', null,
    h('div', { className: 'vibe-loading', role: 'status', 'aria-live': 'polite', 'data-vibe-page': 'adopt-running' }, props.title),
    h(LogPanel, { lines: logLinesOf(wizard) }),
    h('div', { className: 'vibe-footer' },
      h('button', { type: 'button', className: buttonClass('secondary'), onClick: wizard.cancel }, '取消任务'),
    ),
  )
}

/** 完成态。 */
function AdoptDoneSection(props) {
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
      '已纳管：写入 ' + String(changed) + ' 个文件，跳过 ' + String(skipped) + ' 个（零覆盖）' +
        (degraded ? '；git 步骤已降级（宿主没有 subprocess）' : '') + '。',
    ),
    h(HandoverNotice, { handover, opened: wizard.opened }),
    target === '' ? null : h('div', { className: 'vibe-meta' }, '目标目录：' + target),
    h(LogPanel, { lines: logLinesOf(wizard) }),
    h('div', { className: 'vibe-footer' },
      hasHandover ? h('button', { type: 'button', className: buttonClass('secondary'), onClick: wizard.openHandover }, '打开交接会话') : null,
      h('button', { type: 'button', className: buttonClass('primary'), onClick: props.onHome }, '回到看板'),
      h('button', { type: 'button', className: buttonClass('secondary'), onClick: wizard.reset }, '再纳管一个'),
    ),
  )
}

/** 失败态：host 的 message + 按 code 的提示 + 日志。 */
function AdoptFailedSection(props) {
  const wizard = props.wizard
  const handover = wizard.handover
  const hasHandover = handover !== null && handover !== undefined && handover.delivered === true
  return h('div', null,
    h(ErrorBox, { error: wizard.error, title: '纳管失败', fallback: '任务失败；请返回重选后重试。' }),
    h(HandoverNotice, { handover, opened: wizard.opened }),
    h(LogPanel, { lines: logLinesOf(wizard) }),
    h('div', { className: 'vibe-footer' },
      hasHandover ? h('button', { type: 'button', className: buttonClass('secondary'), onClick: wizard.openHandover }, '打开交接会话') : null,
      h('button', { type: 'button', className: buttonClass('primary'), onClick: wizard.backToForm }, '返回重选'),
      h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onHome }, '回到看板'),
    ),
  )
}

/** 已取消：补齐已停，已写入的文件交给用户处理。 */
function AdoptCancelledSection(props) {
  const wizard = props.wizard
  return h('div', null,
    h(NoticeBar, null, '已取消：不再产生新的写盘；已写入的文件保留在目标目录，可在看板里查看。'),
    h(LogPanel, { lines: logLinesOf(wizard) }),
    h('div', { className: 'vibe-footer' },
      h('button', { type: 'button', className: buttonClass('primary'), onClick: wizard.backToForm }, '返回重选'),
      h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onHome }, '回到看板'),
    ),
  )
}

/** 纳管子页：按阶段装配上面的分块。 */
function AdoptPanel(props) {
  const wizard = props.wizard
  const phase = wizard.phase

  let section
  if (phase === 'planning') {
    section = h(AdoptRunningSection, { wizard, title: '正在读取目标目录并生成补齐计划（只读，不写盘）…' })
  } else if (phase === 'preview') {
    section = h(AdoptPreviewSection, { wizard })
  } else if (phase === 'applying') {
    section = h(AdoptRunningSection, { wizard, title: '正在补齐缺失文件：逐行输出见下…' })
  } else if (phase === 'done') {
    section = h(AdoptDoneSection, { wizard, onHome: props.onBack })
  } else if (phase === 'failed') {
    section = h(AdoptFailedSection, { wizard, onHome: props.onBack })
  } else if (phase === 'cancelled') {
    section = h(AdoptCancelledSection, { wizard, onHome: props.onBack })
  } else {
    section = h(AdoptFormSection, {
      wizard,
      candidates: props.candidates,
      configuredParent: props.configuredParent,
      templates: props.templates,
      skills: props.skills,
      onRescan: props.onRescan,
      onBack: props.onBack,
    })
  }

  return h('div', { className: 'vibe-root', 'data-vibe-studio-adopt': '' },
    h('div', { className: 'vibe-page' },
      h('div', { className: 'vibe-head' },
        h('div', { className: 'vibe-heading' },
          h('h2', { className: 'vibe-title' }, '纳管已有项目'),
          h('p', { className: 'vibe-subtitle' }, '选既有目录 → 差异预览（只读）→ 确认后零覆盖补齐；只补缺失文件，不覆盖已有内容。'),
        ),
        h('div', { className: 'vibe-actions' },
          h(PageSwitch, { active: PAGE_ADOPT, onCreate: props.onCreate }),
          h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onBack }, '返回看板'),
        ),
      ),
      h(Stepper, { step: wizard.step, items: ['选目录', '差异预览', '补齐日志'] }),
      h('div', { className: 'vibe-body' }, section),
    ),
  )
}
