/**
 * dsh-vibe-studio — client kernel：通用 UI 组件（只负责画出来）
 *
 * v0.16.0（R-22 / 路径 A1）从 projects 能力上移到 kernel：Badge / Icon / PanelIcon / EmptyState /
 * Field / Select / NoticeBar / WarningBar / ErrorBox / Toggle。
 * v0.59.0（R-75 / 提案 0071）撤掉面板外壳左下角「设置」浮动按钮（PanelSettingsButton）：设置入口
 * 搬进项目详情弹层的动作区，外壳不再挂滚动层之外的按钮。
 * **函数名逐字不变**，projects 的调用点无需改动（拼接式构建，函数在同一 factory 作用域里可见）。
 *
 * 全部是函数组件 + React.createElement（无 JSX，未接编译链）；不取数、不发请求、不读宿主服务。
 * 排版 / 颜色走 kernel theme 的 `vibe-` 类名（DSH 设计令牌），本文件不写颜色值。
 */

/** 受控输入取新值：只认字符串（其它回落空串），View 不直接读 DOM。 */
function eventValueOf(event) {
  const target = event !== null && typeof event === 'object' ? event.target : null
  return target !== null && typeof target === 'object' && typeof target.value === 'string' ? target.value : ''
}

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

/**
 * 左栏入口图标：自绘 2×2 看板方块，不引图标包、不读宿主服务。
 * 笔触固定 1（16 viewBox）：与宿主左栏图标（`dsw-icon-*-outline-regular`，同 viewBox、同为 stroke 1）
 * 等重；**选中态只由宿主改颜色，不靠加粗**（v0.25.2 用户反馈：选中的 logo 别加粗，和 DSH 其他图标一致）。
 */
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
    strokeWidth: 1,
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

/**
 * 左栏「UI/UX」入口图标（v0.37.0 / R-51 / 提案 0046）：画框 + 三个图元笔触（示意图 / 画布语义）。
 * 与 PanelIcon 同尺寸 / 同笔触（固定 1，选中态不加粗），只用 currentColor。
 */
function SketchesPanelIcon(props) {
  const size = typeof props.size === 'number' && props.size > 0 ? props.size : 18
  const active = props.active === true
  return h('svg', {
    'data-vibe-studio-sketches-icon': '',
    'data-active': active ? 'true' : 'false',
    width: size,
    height: size,
    viewBox: '0 0 16 16',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  },
    h('rect', { x: 2, y: 2.4, width: 12, height: 11.2, rx: 1.6 }),
    h('path', { d: 'M4.4 5.6h3.2' }),
    h('path', { d: 'M4.4 8h5.6' }),
    h('rect', { x: 4.4, y: 10.2, width: 3.2, height: 2.2, rx: 0.6, opacity: 0.65 }),
    h('rect', { x: 9.2, y: 10.2, width: 2.4, height: 2.2, rx: 0.6, opacity: 0.65 }),
  )
}

/**
 * 「技能」字形（v0.109.1 / 画布标注 a-3）：几何逐字取自宿主官方图标集
 * `@deepseek-ai/dsh-client-ui-primitives` 的 `skill-outline`（17 viewBox、stroke 1，
 * 正文与折线用 fill / stroke，星芒表示「能力」）。插件不引第三方依赖（INV-4），内联成 React 元素。
 */
const ICON_SKILL_DOC = 'M12.1404 1.19446C12.9442 1.19446 13.6404 1.81999 13.6404 2.64465V8.89856H12.6404V2.64465C12.6404 2.42015 12.4411 2.19446 12.1404 2.19446H3.14038C2.83968 2.19446 2.64038 2.42015 2.64038 2.64465V13.0929C2.64082 13.3172 2.84001 13.5421 3.14038 13.5421H8.88159V14.5421H3.14038C2.33675 14.5421 1.6408 13.9172 1.64038 13.0929V2.64465C1.64038 1.81999 2.33651 1.19446 3.14038 1.19446H12.1404Z'
const ICON_SKILL_SPARKLE = 'M12.0051 15.1056C12.0051 13.6395 10.8166 12.451 9.35059 12.451C10.8166 12.451 12.0051 11.2626 12.0051 9.79651C12.0051 11.2626 13.1936 12.451 14.6597 12.451C13.1936 12.451 12.0051 13.6395 12.0051 15.1056Z'

/** 小图标：加号 / 刷新 / 文件夹 / 齿轮 / 功能图 / 收起展开 / 技能（与 DSH 工具栏按钮同一笔触，避免引图标包）。 */
function Icon(props) {
  const name = asString(props.name)
  const size = typeof props.size === 'number' && props.size > 0 ? props.size : 14
  const stroke = typeof props.stroke === 'number' && props.stroke > 0 ? props.stroke : 1.5
  if (name === 'skill') {
    return h('svg', {
      width: size,
      height: size,
      viewBox: '0 0 17 17',
      fill: 'none',
      'data-vibe-studio-icon': 'skill',
      'aria-hidden': 'true',
      focusable: 'false',
    },
      h('path', { d: 'M4.57788 5.77124H10.7029', stroke: 'currentColor', strokeWidth: 1 }),
      h('path', { d: 'M4.57788 8.89819H7.91879', stroke: 'currentColor', strokeWidth: 1 }),
      h('path', { d: ICON_SKILL_DOC, fill: 'currentColor' }),
      h('path', { d: ICON_SKILL_SPARKLE, stroke: 'currentColor', strokeWidth: 1 }),
    )
  }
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
        : name === 'graph'
          ? [
            'M3.6 2.2a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8',
            'M12.4 5.2a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8',
            'M3.6 11a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8',
            'M4.9 4.3l6 2.1',
            'M4.5 5.2l.4 5.6',
          ]
          : name === 'image'
            ? [
              'M2.6 3.4h10.8v9.2H2.6z',
              'M2.6 10.2l3.2-3 2.6 2.4 2.2-2.2 3.2 3.2',
              'M10.6 5.6a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8',
            ]
            : name === 'chevron-down'
            ? ['M4 6.2l4 4 4-4']
            : name === 'chevron-up'
              ? ['M4 9.8l4-4 4 4']
              : ['M2.2 4.6a1.2 1.2 0 0 1 1.2-1.2h2.4l1.3 1.6h5.5a1.2 1.2 0 0 1 1.2 1.2v5.6a1.2 1.2 0 0 1-1.2 1.2H3.4a1.2 1.2 0 0 1-1.2-1.2z', 'M8 7.2v3.6', 'M6.2 9h3.6']
  return h('svg', {
    width: size,
    height: size,
    viewBox: '0 0 16 16',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: stroke,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  }, paths.map((d, index) => h('path', { key: 'p-' + String(index), d })))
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
        title: '打开新建项目弹层（填表 → 计划预览 → 执行日志；页头可切到纳管已有项目）',
        onClick: props.onCreate,
      }, h(Icon, { name: 'plus' }), '新建项目'),
    ),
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

