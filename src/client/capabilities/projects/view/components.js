/**
 * dsh-vibe-studio — client View：projects 能力专属组件（只负责画出来）
 *
 * v0.16.0（R-22 / 路径 A1）把通用组件（Badge / Icon / PanelIcon / EmptyState / Field / Select /
 * NoticeBar / WarningBar / ErrorBox / Toggle）上移到 kernel/ui.js（v0.59.0 起 PanelSettingsButton 已退役）；
 * 本文件只留项目能力专属组件与辅助函数（项目卡 / 候选目录 / 模板下拉 / 技能多选 / 计划文件行 /
 * 日志 / 交接提示 / 步骤指示 / 模式切换）——**函数名逐字不变**，调用点无需改动。
 *
 * 全部是函数组件 + React.createElement（无 JSX，未接编译链）；不取数、不发请求、不读宿主服务。
 * 排版 / 颜色走 theme.js 的 `vibe-` 类名（DSH 设计令牌），本文件不写颜色值。
 * 文案只做展示，错误文案与提示分别来自 Model 的 errorMessageOf / errorHintOf。
 */

/**
 * 一张项目卡：显示名 / 模板与 id / 绝对路径 / 状态；最近创建或纳管的带「最近」标记。
 * 卡片本体是原生 <button>（列表语义留在外层 <li>）→ 打开项目详情子页（R-12），
 * Enter / 空格由 button 原生处理；View 只发「打开某个路径」的意图，取数与页面切换由组合根 / ViewModel 负责。
 */
function ProjectCard(props) {
  const project = props.project
  const meta = stateMeta(project.state)
  return h('li', { className: 'vibe-card-item' },
    h('button', {
      type: 'button',
      className: 'vibe-card',
      title: '查看项目详情',
      'aria-label': '查看项目详情：' + project.displayName,
      'data-vibe-project': project.path,
      onClick() {
        if (typeof props.onOpen === 'function') props.onOpen(project.path)
      },
    },
      h('div', { className: 'vibe-card-top' },
        h('div', { className: 'vibe-card-name', title: project.displayName }, project.displayName),
        project.recent === true
          ? h(Badge, { tone: 'muted', title: '最近创建或纳管（来自本机缓存；配置扫描目录后可长期列出）' }, '最近')
          : null,
        h(Badge, { tone: meta.tone, title: '项目状态：' + meta.label }, meta.label),
      ),
      h('div', { className: 'vibe-card-meta' },
        h('span', { className: 'vibe-mono' }, project.template === '' ? '未知模板' : project.template),
        h('span', { 'aria-hidden': 'true' }, '·'),
        h('code', { className: 'vibe-code' }, project.id),
      ),
      h('div', { className: 'vibe-card-path', title: project.path }, project.path),
    ),
  )
}

/**
 * 候选目录列表（host 扫出的「既有但未纳管」目录，R-10）。
 * 点某一项把它的绝对路径填进表单；判定谁是项目仍由 host/引擎负责，这里只是选择器。
 */
function CandidateList(props) {
  const candidates = Array.isArray(props.candidates) ? props.candidates : []
  const selected = asString(props.selected)
  if (candidates.length === 0) {
    return h('div', { className: 'vibe-candidate-hint', 'data-vibe-candidates': '0' },
      '扫描目录下没有可纳管的候选目录（或 profile 里没配 config.projectParent）；可在下面直接填写目标目录的绝对路径。')
  }
  return h('div', { className: 'vibe-candidates', 'data-vibe-candidates': String(candidates.length) },
    candidates.map((candidate) => h('button', {
      key: candidate.path,
      type: 'button',
      className: 'vibe-candidate',
      'data-active': candidate.path === selected ? 'true' : 'false',
      'data-vibe-candidate': candidate.path,
      title: candidate.path,
      onClick: () => props.onSelect(candidate.path),
    },
      h('span', { className: 'vibe-candidate-name' }, candidate.dirName),
      h('span', { className: 'vibe-candidate-path' }, candidate.path),
    )),
  )
}

/** 模板下拉：值空表示用引擎默认模板；templates 来自 GET /projects（只读，INV-1）。 */
function TemplateSelect(props) {
  const templates = Array.isArray(props.templates) ? props.templates : []
  if (templates.length === 0) return null
  const options = templates.map((template) => ({
    value: template.id,
    label: template.label + '（' + template.id + '）',
  }))
  const value = asString(props.value) === '' ? templates[0].id : props.value
  return h(Select, {
    field: 'template',
    label: '模板',
    value,
    options,
    hint: props.hint,
    onChange: props.onChange,
  })
}

/** 技能多选（选项来自 GET /projects 的 skills；复制与落点由引擎决定，面板只收集选择）。 */
function SkillPicker(props) {
  const skills = Array.isArray(props.skills) ? props.skills : []
  const selected = Array.isArray(props.selected) ? props.selected : []
  const label = asString(props.label) || '技能'
  if (skills.length === 0) {
    return h('div', { className: 'vibe-field', 'data-vibe-skills': '0' },
      h('span', { className: 'vibe-field-label' }, label),
      h('span', { className: 'vibe-field-hint' }, '当前模板没有可选的技能。'),
    )
  }
  return h('div', { className: 'vibe-field', 'data-vibe-skills': String(skills.length) },
    h('span', { className: 'vibe-field-label' }, label),
    skills.map((skill) => h('label', { key: skill.id, className: 'vibe-check-row' },
      h('input', {
        type: 'checkbox',
        className: 'vibe-check',
        'data-vibe-skill': skill.id,
        checked: selected.includes(skill.id),
        onChange(event) {
          const target = event !== null && typeof event === 'object' ? event.target : undefined
          props.onToggle(skill.id, target !== undefined && target !== null ? target.checked === true : event === true)
        },
      }),
      h('span', null,
        h('span', { className: 'vibe-check-label' }, skill.name),
        skill.description === '' ? null : h('div', { className: 'vibe-field-hint' }, skill.description),
      ),
    )),
    props.hint === undefined || props.hint === '' ? null : h('span', { className: 'vibe-field-hint' }, props.hint),
  )
}

/** manifest 动作 → 一句话（write / update / skip）。 */
function manifestSummaryOf(action) {
  if (action === 'update') return '更新 vibe-studio.json（合并 skills）'
  if (action === 'write') return '写入 vibe-studio.json'
  return '已存在，跳过（零覆盖）'
}

/** 计划文件树（拍平行 + 缩进；目录行只有名字）。 */
function PlanFileRows(props) {
  const rows = Array.isArray(props.rows) ? props.rows : []
  if (rows.length === 0) {
    return h('div', { className: 'vibe-tree' }, h('div', { className: 'vibe-log-empty' }, '（计划里没有文件）'))
  }
  return h('div', { className: 'vibe-tree', role: 'list', 'data-vibe-plan-rows': String(rows.length) },
    rows.map((row) => h('div', {
      key: row.key,
      className: 'vibe-tree-row',
      style: { paddingLeft: 6 + row.depth * 14 },
      role: 'listitem',
      'data-vibe-row': row.path,
    },
      h('span', { className: 'vibe-tree-name' }, row.isDir ? row.name + '/' : row.name),
      row.label === '' ? null : h(Badge, { tone: row.tone, title: row.reason === '' ? row.label : row.reason }, row.label),
      row.reason === '' ? null : h('span', { className: 'vibe-tree-note' }, row.reason),
    )),
  )
}

/** 任务日志：只读、只追加、自动滚到底；行数由 ViewModel 截断（INV-6）。 */
function LogPanel(props) {
  const lines = Array.isArray(props.lines) ? props.lines : []
  const boxRef = useRef(null)
  const count = lines.length
  useEffect(() => {
    const node = boxRef.current
    if (node !== null && node !== undefined && typeof node.scrollHeight === 'number') {
      node.scrollTop = node.scrollHeight
    }
  }, [count])
  return h('div', {
    className: 'vibe-log',
    ref: boxRef,
    role: 'log',
    'aria-live': 'polite',
    'data-vibe-log': String(count),
  },
    count === 0
      ? h('div', { className: 'vibe-log-empty' }, '（暂无日志）')
      : lines.map((line, index) => h('div', { key: 'line-' + String(index), className: 'vibe-log-line' }, line)),
  )
}

/** 会话交接提示（R-11）：成功 / 降级各一句话；「打开交接会话」按钮由子页决定放哪。 */
function HandoverNotice(props) {
  const handover = props.handover
  if (handover === null || handover === undefined) return null
  if (handover.delivered !== true) {
    return h(WarningBar, { warnings: ['未交接：' + handoverIssueOf(handover)] })
  }
  const sessionId = handoverSessionOf(handover)
  const opened = props.opened === true
  return h(NoticeBar, { tone: 'ok' },
    '已交接给会话 ' + sessionId + (opened ? '，正在打开…' : '（可在左栏会话列表打开）') + '。')
}

/** 三步指示：创建页是「填表 → 计划预览 → 执行日志」，纳管页换成同名三步。 */
function Stepper(props) {
  const step = typeof props.step === 'number' && props.step > 0 ? props.step : 1
  const items = Array.isArray(props.items) && props.items.length > 0
    ? props.items
    : ['填表', '计划预览', '执行日志']
  const nodes = []
  for (let index = 0; index < items.length; index += 1) {
    if (index > 0) nodes.push(h('span', { key: 'arrow-' + String(index), className: 'vibe-step-arrow', 'aria-hidden': 'true' }, '›'))
    nodes.push(h('span', {
      key: 'step-' + String(index),
      className: 'vibe-step',
      'data-active': index + 1 === step ? 'true' : 'false',
    }, items[index]))
  }
  return h('div', { className: 'vibe-steps', 'data-vibe-step': String(step) }, nodes)
}

/**
 * 创建 / 纳管模式切换（v0.14.0 入口合并）。
 *
 * 主页把「新建项目」「纳管已有项目」两个按钮合并成一个「新建项目」入口后，两套向导仍在同一处并列可达：
 * 创建子页 / 纳管子页各自的页头都放这个分段控件，点另一个模式只切页（重置向导由组合根负责）。
 * 当前模式那一段没有 onClick（点了不会清空已填内容）。
 */
function PageSwitch(props) {
  const active = asString(props.active)
  const item = (page, label, handler) => h('button', {
    type: 'button',
    role: 'tab',
    className: 'vibe-switch-item',
    'data-vibe-switch': page,
    'data-active': active === page ? 'true' : 'false',
    'aria-selected': active === page ? 'true' : 'false',
    onClick: active === page ? undefined : handler,
  }, label)
  return h('div', { className: 'vibe-switch', role: 'tablist', 'aria-label': '项目入口' },
    item(PAGE_CREATE, '新建项目', props.onCreate),
    item(PAGE_ADOPT, '纳管已有项目', props.onAdopt),
  )
}

/** git 动作 → 一句话（plan 里是布尔事实，这里只翻译成中文展示）。 */
function gitSummaryOf(git) {
  if (git === null || git === undefined || git.enabled !== true) return '不启用（不 init、不写 hook）'
  const parts = []
  parts.push(git.init === true ? 'git init' : '已有 .git')
  parts.push(git.hook === true ? '写提交前检查 hook' : '已有 hook')
  return parts.join(' + ')
}

/** 计划摘要里的短摘要串（只用于展示；执行时由 host 重算比对）。 */
function shortDigestOf(digest) {
  const text = asString(digest)
  return text === '' ? '（无）' : text.slice(0, 12) + '…'
}

/** 目标目录（计划缺失时给空串）。 */
function targetPathOf(plan) {
  return plan === null || plan === undefined ? '' : asString(plan.target)
}

/** 当前任务日志行（没有任务时为空数组）。 */
function logLinesOf(wizard) {
  const job = wizard.job
  return job === null || job === undefined || !Array.isArray(job.lines) ? [] : job.lines
}
