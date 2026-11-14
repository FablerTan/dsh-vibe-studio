/**
 * dsh-vibe-studio — client View：纳管子页（R-10）
 *
 * 三个阶段一块画：选目录 / 差异预览 / 补齐日志（含完成、失败、已取消的收尾态）。
 * 所有状态与动作来自 useAdoptWizard（ViewModel）；本文件不取数、不发请求、不做校验规则。
 * 与创建子页共用 LogPanel / PlanFileRows / Stepper / ErrorBox 与同一套任务轮询。
 * R-31（v0.24.0）：预览里多一块「内容不一致」逐项勾选（默认不勾、不可覆盖项禁用）；
 * 只有用户勾选并确认后，apply 才带 overwrite 白名单。
 * 排版 / 颜色走 theme.js 的 `vibe-` 类名（DSH 设计令牌），组件里不写颜色值与内联样式。
 */

/** 归属一句话：目标目录是否已被管理（判定来自 host 的 inspectProject）。 */
function ownershipTextOf(detail) {
  if (detail === null || detail === undefined) return ''
  if (detail.managed === true) return '已纳管（默认只补缺失项，已有内容零覆盖）'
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
        hint: '技能由插件直接提供（dsh-plugin 不再补齐副本），勾选只更新 manifest 的声明；已有 manifest 时默认不改 manifest，勾选合并才写 skills。',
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

/**
 * 内容不一致（冲突）区块（R-31）：同名但内容不同的文件逐项勾选是否覆盖。
 * 默认不勾（零覆盖）；不可覆盖项（host 给 writable === false：符号链接 / 目录等）禁用并说明原因。
 * 这里只收集用户选择，是否真覆盖由 host 在 apply 时按白名单 + 摘要复核（INV-1 / INV-5）。
 */
function AdoptConflictSection(props) {
  const conflicts = Array.isArray(props.conflicts) ? props.conflicts : []
  if (conflicts.length === 0) return null
  const selected = Array.isArray(props.selected) ? props.selected : []
  const writable = conflicts.filter((item) => item.writable === true)
  const selectedCount = writable.filter((item) => selected.includes(item.rel)).length
  const allSelected = writable.length > 0 && selectedCount === writable.length
  return h('div', {
    className: 'vibe-section',
    'data-vibe-conflicts': String(conflicts.length),
  },
    h('h3', { className: 'vibe-section-title' }, '内容不一致（' + String(conflicts.length) + '）'),
    h('p', { className: 'vibe-field-hint' },
      '这些同名文件已经存在且内容与模板不同；默认不覆盖。勾选后点「确认补齐」才会用模板内容替换（不可恢复，建议先提交或备份）。',
    ),
    h('label', { className: 'vibe-check-row' },
      h('input', {
        type: 'checkbox',
        className: 'vibe-check',
        checked: allSelected,
        disabled: writable.length === 0,
        'data-vibe-overwrite-all': '',
        onChange(event) {
          const target = event !== null && typeof event === 'object' ? event.target : undefined
          if (typeof props.onToggleAll !== 'function') return
          props.onToggleAll(target !== undefined && target !== null ? target.checked === true : event === true)
        },
      }),
      h('span', null,
        h('span', { className: 'vibe-check-label' }, '全选可覆盖的冲突项'),
        h('div', { className: 'vibe-field-hint' },
          writable.length === 0
            ? '没有可覆盖的冲突项（都不是普通文件）；请手动处理。'
            : '已选 ' + String(selectedCount) + ' / ' + String(writable.length) + ' 项',
        ),
      ),
    ),
    h('div', null, conflicts.map((item) => {
      const writableItem = item.writable === true
      return h('label', { key: item.rel, className: 'vibe-check-row' },
        h('input', {
          type: 'checkbox',
          className: 'vibe-check',
          checked: selected.includes(item.rel),
          disabled: writableItem !== true,
          title: writableItem
            ? '勾选后确认补齐将用模板内容覆盖 ' + item.rel
            : '不是普通文件（符号链接 / 目录等），不能覆盖；请手动处理',
          'data-vibe-conflict': item.rel,
          'data-vibe-conflict-writable': writableItem ? 'true' : 'false',
          onChange() {
            if (typeof props.onToggle === 'function') props.onToggle(item.rel)
          },
        }),
        h('span', null,
          h('span', { className: 'vibe-check-label' }, item.rel),
          item.reason === '' ? null : h('div', { className: 'vibe-field-hint' }, item.reason),
        ),
      )
    })),
  )
}

/** 阶段二：差异预览（只读；默认零覆盖，冲突项需逐项勾选后才会被覆盖）。 */
function AdoptPreviewSection(props) {
  const wizard = props.wizard
  const plan = wizard.plan
  if (plan === null || plan === undefined) return null
  const detail = wizard.detail
  const stats = wizard.planStats === null || wizard.planStats === undefined
    ? { write: 0, skip: 0, conflict: 0, total: 0 }
    : wizard.planStats
  const conflicts = Array.isArray(wizard.conflicts) ? wizard.conflicts : []
  const overwrite = Array.isArray(wizard.overwrite) ? wizard.overwrite : []
  const conflictCount = stats.conflict > 0 ? stats.conflict : 0
  const overwriteCount = conflicts.filter((item) => item.writable === true && overwrite.includes(item.rel)).length
  const applyLabel = conflictCount === 0
    ? '确认补齐'
    : (overwriteCount > 0 ? '确认补齐并覆盖 ' + String(overwriteCount) + ' 个' : '确认补齐（不覆盖冲突）')
  const statsText = '将写入 ' + String(stats.write) + ' 个，跳过 ' + String(stats.skip) + ' 个' +
    (conflictCount > 0
      ? '（其中 ' + String(conflictCount) + ' 个内容不一致，需你确认是否覆盖）'
      : '（零覆盖）')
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
        h('span', { className: 'vibe-summary-value' }, statsText),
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
    h(AdoptConflictSection, {
      conflicts,
      selected: overwrite,
      onToggle: wizard.toggleOverwrite,
      onToggleAll: wizard.setAllOverwrite,
    }),
    h('div', { className: 'vibe-section' },
      h('h3', { className: 'vibe-section-title' }, '补齐计划（只写缺失文件）'),
      h(PlanFileRows, { rows: wizard.planRows }),
    ),
    manifestError === '' ? null : h(WarningBar, { warnings: ['manifest 无法读取：' + manifestError] }),
    h(WarningBar, { warnings: plan.warnings }),
    h('div', { className: 'vibe-footer' },
      h('button', { type: 'button', className: buttonClass('primary'), onClick: wizard.submitApply }, applyLabel),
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
  // 覆盖数（R-31）：>0 时完成态写「其中覆盖 K 个」；否则保持原来的「（零覆盖）」文案。
  const overwritten = outcome === null || typeof outcome.overwritten !== 'number' ? 0 : outcome.overwritten
  const degraded = job !== null && job !== undefined && job.degraded === true
  const target = targetPathOf(wizard.plan)
  const handover = wizard.handover
  const hasHandover = handover !== null && handover !== undefined && handover.delivered === true
  return h('div', null,
    h(NoticeBar, { tone: 'ok' },
      '已纳管：写入 ' + String(changed) + ' 个文件' +
        (overwritten > 0 ? '（其中覆盖 ' + String(overwritten) + ' 个）' : '') +
        '，跳过 ' + String(skipped) + ' 个' + (overwritten > 0 ? '' : '（零覆盖）') +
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
          h('p', { className: 'vibe-subtitle' }, '选既有目录 → 差异预览（只读）→ 确认后补齐；默认只补缺失文件，冲突项需逐项勾选才会覆盖。'),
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
