/**
 * dsh-vibe-studio — client View：可复用组件（只负责画出来）
 *
 * 全部是函数组件 + React.createElement（无 JSX，未接编译链）；不取数、不发请求、不读宿主服务。
 * 排版 / 颜色走 theme.js 的 `vibe-` 类名（DSH 设计令牌），本文件不写颜色值。
 * 文案只做展示，错误文案与提示分别来自 Model 的 errorMessageOf / errorHintOf。
 */

/** 状态徽标（项目状态 / 文件动作共用；色调由 data-tone 决定）。 */
function Badge(props) {
  return h('span', {
    className: 'vibe-badge',
    'data-tone': TONE_NAMES.includes(props.tone) ? props.tone : 'muted',
    title: props.title,
  }, props.children)
}

/** 徽标允许的色调（未知色调回落 muted，不把宿主样式打散）。 */
const TONE_NAMES = ['ok', 'warn', 'muted']

/** 左栏入口图标：自绘 2×2 看板方块，不引图标包、不读宿主服务。 */
function PanelIcon(props) {
  const size = typeof props.size === 'number' && props.size > 0 ? props.size : 18
  const active = props.active === true
  return h('svg', {
    'data-vibe-studio-icon': '',
    'data-active': active ? 'true' : 'false',
    width: size,
    height: size,
    viewBox: '0 0 16 16',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: active ? 1.7 : 1.3,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  },
    h('rect', { x: 1.6, y: 1.6, width: 5.4, height: 5.4, rx: 1.4 }),
    h('rect', { x: 9, y: 1.6, width: 5.4, height: 5.4, rx: 1.4, opacity: 0.6 }),
    h('rect', { x: 1.6, y: 9, width: 5.4, height: 5.4, rx: 1.4, opacity: 0.6 }),
    h('rect', { x: 9, y: 9, width: 5.4, height: 5.4, rx: 1.4 }),
  )
}

/** 小图标：加号 / 刷新 / 文件夹 / 齿轮（与 DSH 工具栏按钮同一笔触，避免引图标包）。 */
function Icon(props) {
  const name = asString(props.name)
  const size = typeof props.size === 'number' && props.size > 0 ? props.size : 14
  const paths = name === 'plus'
    ? ['M8 3.5v9', 'M3.5 8h9']
    : name === 'refresh'
      ? ['M13.2 8a5.2 5.2 0 1 1-1.6-3.8', 'M13.6 2.6v4h-4']
      : name === 'settings'
        ? [
          'M8 5.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5',
          'M8 3.4v2.1', 'M8 10.5v2.1', 'M3.4 8h2.1', 'M10.5 8h2.1',
          'M4.8 4.8l1.5 1.5', 'M9.7 9.7l1.5 1.5', 'M4.8 11.2l1.5-1.5', 'M9.7 6.3l1.5-1.5',
        ]
        : ['M2.2 4.6a1.2 1.2 0 0 1 1.2-1.2h2.4l1.3 1.6h5.5a1.2 1.2 0 0 1 1.2 1.2v5.6a1.2 1.2 0 0 1-1.2 1.2H3.4a1.2 1.2 0 0 1-1.2-1.2z', 'M8 7.2v3.6', 'M6.2 9h3.6']
  return h('svg', {
    width: size,
    height: size,
    viewBox: '0 0 16 16',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  }, paths.map((d, index) => h('path', { key: 'p-' + String(index), d })))
}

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

/** 主页空态：没配目录 / 没有项目两种引导（v0.14.0 起只有一个「新建项目」入口）。 */
function EmptyState(props) {
  const kind = props.kind
  const title = kind === 'no-parent' ? '还没配置项目目录' : '还没有被管理的项目'
  const body = kind === 'no-parent'
    ? h(Fragment, null,
      '在左栏「插件」页打开本插件（', h('code', { className: 'vibe-code' }, 'dsh-vibe-studio'),
      '）的配置，填「项目父目录」（', h('code', { className: 'vibe-code' }, 'config.projectParent'),
      '，绝对路径）；保存后立即生效，回到这里点「刷新」。已经建好的项目可以在「新建项目」页头切到',
      '「纳管已有项目」接进来，接进来的项目会出现在「最近」里。')
    : h(Fragment, null,
      '「被管理」的唯一依据是项目里有 ', h('code', { className: 'vibe-code' }, 'vibe-studio.json'),
      '。新建项目会按模板生成骨架与锚点；在「新建项目」页头切到「纳管已有项目」可以把已有项目接进来，',
      '只补齐缺失文件、零覆盖。')
  return h('div', { className: 'vibe-empty' },
    h('p', { className: 'vibe-empty-title' }, title),
    h('p', { className: 'vibe-empty-body' }, body),
    h('div', { className: 'vibe-empty-actions' },
      h('button', {
        type: 'button',
        className: buttonClass('primary'),
        title: '进入新建项目子页（填表 → 计划预览 → 执行日志；页头可切到纳管已有项目）',
        onClick: props.onCreate,
      }, h(Icon, { name: 'plus' }), '新建项目'),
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

/** 文本输入（受控；data-vibe-field 供探针定位）。 */
function Field(props) {
  const field = asString(props.field)
  return h('label', { className: 'vibe-field' },
    h('span', { className: 'vibe-field-label' }, props.label),
    h('input', {
      type: 'text',
      'data-vibe-field': field,
      className: 'vibe-input',
      value: props.value,
      placeholder: props.placeholder,
      spellCheck: false,
      autoComplete: 'off',
      onChange(event) {
        const target = event !== null && typeof event === 'object' ? event.target : undefined
        props.onChange(target !== undefined && target !== null ? target.value : event)
      },
    }),
    props.hint === undefined || props.hint === '' ? null : h('span', { className: 'vibe-field-hint' }, props.hint),
  )
}

/** 下拉选择（受控；data-vibe-field 供探针定位）。 */
function Select(props) {
  const options = Array.isArray(props.options) ? props.options : []
  const field = asString(props.field)
  return h('label', { className: 'vibe-field' },
    h('span', { className: 'vibe-field-label' }, props.label),
    h('select', {
      'data-vibe-field': field,
      className: 'vibe-select',
      value: props.value,
      onChange(event) {
        const target = event !== null && typeof event === 'object' ? event.target : undefined
        props.onChange(target !== undefined && target !== null ? target.value : event)
      },
    }, options.map((option) => h('option', { key: option.value, value: option.value }, option.label))),
    props.hint === undefined || props.hint === '' ? null : h('span', { className: 'vibe-field-hint' }, props.hint),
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

/** 勾选项（默认值由 Model 给，View 只报告用户的新值）。 */
function Toggle(props) {
  return h('label', { className: 'vibe-check-row' },
    h('input', {
      type: 'checkbox',
      className: 'vibe-check',
      'data-vibe-field': asString(props.field),
      checked: props.checked === true,
      onChange(event) {
        const target = event !== null && typeof event === 'object' ? event.target : undefined
        props.onChange(target !== undefined && target !== null ? target.checked === true : event === true)
      },
    }),
    h('span', null,
      h('span', { className: 'vibe-check-label' }, props.label),
      props.hint === undefined || props.hint === '' ? null : h('div', { className: 'vibe-field-hint' }, props.hint),
    ),
  )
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

/** 蓝色提示条。 */
function NoticeBar(props) {
  return h('div', {
    className: props.tone === 'ok' ? 'vibe-notice vibe-notice--ok' : 'vibe-notice',
    role: 'status',
    'aria-live': 'polite',
  }, props.children)
}

/** 黄色警告条（host 的 warnings 原样展示）。 */
function WarningBar(props) {
  const warnings = Array.isArray(props.warnings) ? props.warnings : []
  if (warnings.length === 0) return null
  return h('div', { className: 'vibe-notice vibe-notice--warn', role: 'status' },
    warnings.map((warning, index) => h('div', { key: 'warn-' + String(index) }, '警告：' + warning)),
  )
}

/** 红色错误框：文案取 host 的 message，提示按 code 分流。 */
function ErrorBox(props) {
  const error = props.error
  const code = error !== null && typeof error === 'object' ? asString(error.code) : ''
  return h('div', { className: 'vibe-error', role: 'alert', 'data-vibe-error': code },
    h('p', { className: 'vibe-error-title' }, asString(props.title) || '操作失败'),
    h('p', { className: 'vibe-error-body' }, errorMessageOf(error, props.fallback)),
    h('p', { className: 'vibe-error-hint' }, errorHintOf(error)),
  )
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

/**
 * 左栏底部的「设置」入口（v0.14.0 占位）。
 *
 * 注册在 `sidebar.footer.action`（list/root，宿主只传 `wide`）：宽栏显示图标 + 文字，
 * 收起态只显示图标（title / aria-label 仍是「设置」）。**本版不打开任何内容**——
 * 用户明确「暂时只是个占位，不添加内容」，所以 click 是空操作，等后续设置子页接入。
 */
function SidebarSettingsButton(props) {
  const wide = props !== null && typeof props === 'object' && props.wide === true
  return h('button', {
    type: 'button',
    className: wide ? 'vibe-rail-action' : 'vibe-rail-action vibe-rail-action--rail',
    'data-vibe-settings': '',
    title: '设置（占位：内容后续接入）',
    'aria-label': '设置',
    onClick() {
      /* 占位：v0.14.0 不打开设置内容（用户指定「暂时只是个占位」）。 */
    },
  },
    h(Icon, { name: 'settings', size: wide ? 16 : 18 }),
    wide ? h('span', { className: 'vibe-rail-label' }, '设置') : null,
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
