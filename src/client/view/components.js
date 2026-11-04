/**
 * dsh-vibe-studio — client View：可复用组件（只负责画出来）
 *
 * 全部是函数组件 + React.createElement（无 JSX，未接编译链）；不取数、不发请求、不读宿主服务。
 * 文案只做展示，错误文案与提示分别来自 Model 的 errorMessageOf / errorHintOf。
 */

/** 状态徽标（项目状态 / 文件动作 / 步骤色调共用）。 */
function Badge(props) {
  const tone = TONE_STYLES[props.tone] ?? TONE_STYLES.muted
  return h('span', { style: { ...styles.badge, ...tone }, title: props.title }, props.children)
}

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

/** 一张项目卡：显示名 / 模板与 id / 绝对路径 / 状态。 */
function ProjectCard(props) {
  const project = props.project
  const meta = stateMeta(project.state)
  return h('li', { style: styles.card },
    h('div', { style: styles.cardTop },
      h('div', { style: styles.cardName, title: project.displayName }, project.displayName),
      h(Badge, { tone: meta.tone, title: '项目状态：' + meta.label }, meta.label),
    ),
    h('div', { style: styles.cardMeta },
      h('span', { style: styles.mono }, project.template === '' ? '未知模板' : project.template),
      h('span', { 'aria-hidden': 'true' }, '·'),
      h('code', { style: styles.mono }, project.id),
    ),
    h('div', { style: styles.cardPath, title: project.path }, project.path),
  )
}

/** 主页空态：没配目录 / 没有项目两种引导。 */
function EmptyState(props) {
  const kind = props.kind
  const title = kind === 'no-parent' ? '还没配置项目目录' : '还没有被管理的项目'
  const body = kind === 'no-parent'
    ? h(Fragment, null,
      '在 profile 的 ', h('code', { style: styles.code }, 'cordis.patch.yml'),
      ' 里给本插件加上 ', h('code', { style: styles.code }, 'config.projectParent'),
      '（绝对路径）；重启该 profile 的 GUI 后点「刷新」。')
    : h(Fragment, null,
      '「被管理」的唯一依据是项目里有 ', h('code', { style: styles.code }, 'vibe-studio.json'),
      '。新建项目会按模板生成骨架与锚点；纳管会把已有项目接进来，只补齐缺失文件、零覆盖。')
  return h('div', { style: styles.empty },
    h('p', { style: styles.emptyTitle }, title),
    h('p', { style: styles.emptyBody }, body),
    h('div', { style: styles.emptyActions },
      h('button', {
        type: 'button',
        style: buttonStyle('primary', false),
        title: '进入创建子页（填表 → 计划预览 → 执行日志）',
        onClick: props.onCreate,
      }, '新建项目'),
      h('button', {
        type: 'button',
        style: buttonStyle('secondary', false),
        title: '纳管向导尚未上线（R-10）',
        onClick: props.onClaim,
      }, '纳管已有项目'),
    ),
  )
}

/** 文本输入（受控；data-vibe-field 供探针定位）。 */
function Field(props) {
  const field = asString(props.field)
  return h('label', { style: styles.field },
    h('span', { style: styles.fieldLabel }, props.label),
    h('input', {
      type: 'text',
      'data-vibe-field': field,
      style: styles.input,
      value: props.value,
      placeholder: props.placeholder,
      spellCheck: false,
      autoComplete: 'off',
      onChange(event) {
        const target = event !== null && typeof event === 'object' ? event.target : undefined
        props.onChange(target !== undefined && target !== null ? target.value : event)
      },
    }),
    props.hint === undefined || props.hint === '' ? null : h('span', { style: styles.fieldHint }, props.hint),
  )
}

/** 勾选项（默认值由 Model 给，View 只报告用户的新值）。 */
function Toggle(props) {
  return h('label', { style: styles.checkRow },
    h('input', {
      type: 'checkbox',
      'data-vibe-field': asString(props.field),
      checked: props.checked === true,
      onChange(event) {
        const target = event !== null && typeof event === 'object' ? event.target : undefined
        props.onChange(target !== undefined && target !== null ? target.checked === true : event === true)
      },
    }),
    h('span', null,
      h('span', { style: styles.checkLabel }, props.label),
      props.hint === undefined || props.hint === '' ? null : h('div', { style: styles.fieldHint }, props.hint),
    ),
  )
}

/** 计划文件树（拍平行 + 缩进；目录行只有名字）。 */
function PlanFileRows(props) {
  const rows = Array.isArray(props.rows) ? props.rows : []
  if (rows.length === 0) {
    return h('div', { style: styles.tree }, h('div', { style: styles.logEmpty }, '（计划里没有文件）'))
  }
  return h('div', { style: styles.tree, role: 'list', 'data-vibe-plan-rows': String(rows.length) },
    rows.map((row) => h('div', {
      key: row.key,
      style: { ...styles.treeRow, paddingLeft: row.depth * 14 },
      role: 'listitem',
      'data-vibe-row': row.path,
    },
      h('span', { style: styles.treeName }, row.isDir ? row.name + '/' : row.name),
      row.label === '' ? null : h(Badge, { tone: row.tone, title: row.reason === '' ? row.label : row.reason }, row.label),
      row.reason === '' ? null : h('span', { style: styles.treeNote }, row.reason),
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
    style: styles.log,
    ref: boxRef,
    role: 'log',
    'aria-live': 'polite',
    'data-vibe-log': String(count),
  },
    count === 0
      ? h('div', { style: styles.logEmpty }, '（暂无日志）')
      : lines.map((line, index) => h('div', { key: 'line-' + String(index), style: styles.logLine }, line)),
  )
}

/** 蓝色提示条。 */
function NoticeBar(props) {
  const style = props.tone === 'ok' ? styles.noticeOk : styles.notice
  return h('div', { style, role: 'status', 'aria-live': 'polite' }, props.children)
}

/** 黄色警告条（host 的 warnings 原样展示）。 */
function WarningBar(props) {
  const warnings = Array.isArray(props.warnings) ? props.warnings : []
  if (warnings.length === 0) return null
  return h('div', { style: styles.warning, role: 'status' },
    warnings.map((warning, index) => h('div', { key: 'warn-' + String(index) }, '警告：' + warning)),
  )
}

/** 红色错误框：文案取 host 的 message，提示按 code 分流。 */
function ErrorBox(props) {
  const error = props.error
  const code = error !== null && typeof error === 'object' ? asString(error.code) : ''
  return h('div', { style: styles.error, role: 'alert', 'data-vibe-error': code },
    h('p', { style: styles.errorTitle }, asString(props.title) || '操作失败'),
    h('p', { style: styles.errorBody }, errorMessageOf(error, props.fallback)),
    h('p', { style: styles.errorHint }, errorHintOf(error)),
  )
}

/** 三步指示：填表 → 计划预览 → 执行日志。 */
function Stepper(props) {
  const step = typeof props.step === 'number' && props.step > 0 ? props.step : 1
  const items = ['填表', '计划预览', '执行日志']
  const nodes = []
  for (let index = 0; index < items.length; index += 1) {
    if (index > 0) nodes.push(h('span', { key: 'arrow-' + String(index), style: styles.stepArrow }, '→'))
    nodes.push(h('span', {
      key: 'step-' + String(index),
      style: index + 1 === step ? styles.stepActive : styles.step,
    }, String(index + 1) + '. ' + items[index]))
  }
  return h('div', { style: styles.stepBar, 'data-vibe-step': String(step) }, nodes)
}
