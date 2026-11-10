/**
 * dsh-vibe-studio — sketches 能力 Model：ui-sketch 契约（唯一实现源）
 *
 * v1（提案 0037 §6.1）冻结自 A1 原型 `docs/prototypes/ui-sketch/sketch-core.mjs`，三处收紧：
 *   1. root 不带 layout.size（画布档位由画面 size 声明）—— 从警告升级为错误；
 *   2. state 画面必须给 applyTo，且 applyTo 指向的元素必须声明 states.<state>（原型已有）；
 *   3. data.sample 的键必须命中 data.fields（原型已有）。
 *
 * 纪律：受控词表 / 校验规则 / 压缩树语法只在这里一份（INV-1）；编辑器、只读预览、导出、
 * host 与 client 探针都调这里。**不碰 React / DOM / 网络 / node: 内置模块**（纯函数，可单测）。
 * 像素只出现在 model/projection.js 的 SIZE_TIERS，文档里永远不出现坐标；
 * 本文件只产出「意图」字段（重新排序 / 换容器 / 尺寸档位 / 对齐 / 语义）。
 */

/** 文档格式标识（v1 = 插件落地版本）。 */
const SKETCH_FORMAT = 'ui-sketch/v1'

// ---------------------------------------------------------------- 受控词表

/** role 受控词表（7 组 51 项；新增 role 先改这里，再改渲染映射）。 */
const SKETCH_ROLES = {
  layout: ['frame', 'sidebar', 'main', 'header', 'footer', 'toolbar', 'section', 'divider'],
  nav: ['nav', 'nav-item', 'tabs', 'tab', 'breadcrumb'],
  text: ['heading', 'text', 'caption', 'code', 'link', 'icon', 'badge', 'avatar', 'stat', 'progress', 'image'],
  data: ['list', 'table', 'card', 'cards', 'tree', 'kv', 'chart'],
  form: ['form', 'field', 'input', 'textarea', 'select', 'checkbox', 'radio', 'switch', 'search', 'slider'],
  action: ['button', 'icon-button', 'menu', 'menu-item', 'dropdown'],
  feedback: ['empty-state', 'alert', 'toast', 'tooltip', 'skeleton'],
}
const SKETCH_ROLE_SET = new Set(Object.values(SKETCH_ROLES).flat())

/** 结构名类 role：label 是区域名（不渲染成文字）；其余 role 的 label 是真实文案。 */
const SKETCH_STRUCTURAL_ROLES = new Set([
  'frame', 'sidebar', 'main', 'header', 'footer', 'toolbar', 'section', 'divider',
  'menu', 'nav', 'tabs', 'form', 'cards', 'list', 'table', 'kv', 'tree', 'chart',
  'progress', 'skeleton',
])

/** 数据型 role：建议声明 data（字段名或 1~2 条示例）。 */
const SKETCH_DATA_ROLES = new Set(['list', 'table', 'cards', 'kv', 'tree', 'chart'])

/** 允许 label 为空串的 role（纯容器 / 分隔线）。 */
const SKETCH_EMPTY_LABEL_OK = new Set([
  'frame', 'sidebar', 'main', 'header', 'footer', 'toolbar', 'section', 'divider',
  'menu', 'nav', 'tabs', 'form', 'cards',
])

const SKETCH_SCREEN_TYPES = ['window', 'panel', 'modal', 'popover', 'page', 'state']
const SKETCH_EMPHASIS = ['primary', 'normal', 'muted']
const SKETCH_SIZES = ['xs', 'sm', 'md', 'lg', 'xl', 'fit', 'grow']
const SKETCH_FLOWS = ['row', 'column']
const SKETCH_ALIGNS = ['start', 'center', 'end', 'between']
const SKETCH_PLACES = ['header', 'footer', 'left', 'right', 'main', 'aside', 'center', 'overlay']
const SKETCH_PLACEMENTS = ['bottom-start', 'bottom-end', 'top-start', 'top-end', 'right-start', 'left-start']
const SKETCH_STATE_KEYS = ['default', 'empty', 'loading', 'error', 'disabled']
const SKETCH_TRIGGERS = ['click', 'hover', 'submit', 'change', 'escape', 'auto']
const SKETCH_DOINGS = ['open', 'navigate', 'close', 'replace']
const SKETCH_DATA_KINDS = ['list', 'table', 'cards', 'form', 'kv', 'tree', 'chart', 'text']

/** 文档 / 画面 / 元素 id：kebab-case 语义 id。 */
const SKETCH_KEBAB = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/

/** 判断普通对象（数组 / null 不算）。 */
function isSketchObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** 判断 kebab-case 语义 id。 */
function isSketchKebab(value) {
  return SKETCH_KEBAB.test(String(value ?? ''))
}

/** 深拷贝一份文档（编辑器只做「整份替换」，不原地改历史快照）。 */
function cloneSketchDoc(doc) {
  return JSON.parse(JSON.stringify(doc))
}

// ---------------------------------------------------------------- 默认内容

/**
 * 空白草图：一个 window 画面 + 根 frame。
 * 编辑器「新建空白草图」用它；保存前用户要补 title / intent。
 * @param {string} name kebab-case（同时是文件名）
 * @param {string} [title] 人读标题
 */
function createEmptySketch(name, title) {
  const id = isSketchKebab(name) ? String(name) : 'untitled-sketch'
  return {
    format: SKETCH_FORMAT,
    name: id,
    title: title === undefined || title === '' ? '未命名示意图' : String(title),
    entry: 'main-window',
    style: {
      density: 'comfortable',
      radius: 'soft',
      accent: { hue: '蓝', usage: '主按钮 / 选中的导航项 / 关键数字' },
      reference: '',
    },
    screens: [
      {
        id: 'main-window',
        type: 'window',
        title: '主窗口',
        size: 'lg',
        intent: '这个画面解决什么（一句话）',
        root: { id: 'root', role: 'frame', label: '', hint: '画面根容器：子元素按纵向排列' },
      },
    ],
  }
}

/** 调色板默认元素：拖进画布时先给一份可读的默认语义，用户再改。 */
function defaultElement(role, id) {
  const defaults = {
    frame: { label: '', hint: '容器：把子元素分组' },
    sidebar: { label: '侧栏', hint: '侧栏容器' },
    main: { label: '主区', hint: '主内容容器' },
    header: { label: '页头', hint: '页头容器' },
    footer: { label: '页脚', hint: '页脚容器' },
    toolbar: { label: '工具条', hint: '一排操作' },
    section: { label: '区块', hint: '内容分组' },
    divider: { label: '', hint: '分隔线' },
    heading: { label: '标题', hint: '标题文案' },
    text: { label: '说明文字', hint: '一段说明' },
    caption: { label: '字段名', hint: '小标题 / 字段名' },
    button: { label: '按钮', hint: '点击后做什么' },
    'icon-button': { label: '×', hint: '图标按钮' },
    dropdown: { label: '下拉', hint: '点开后出现菜单' },
    'menu-item': { label: '菜单项', hint: '一项操作' },
    input: { label: '占位示例', hint: '文本输入' },
    textarea: { label: '多行文本', hint: '多行输入' },
    checkbox: { label: '启用', hint: '勾选框' },
    switch: { label: '开关', hint: '开关项' },
    badge: { label: '3', hint: '计数徽标' },
    list: { label: '列表', hint: '逐行数据', data: { kind: 'list', fields: ['列表', '状态'], sample: [{ 列表: '示例 A', 状态: '正常' }, { 列表: '示例 B', 状态: '暂停' }] } },
    table: { label: '表格', hint: '带列名的表格', data: { kind: 'table', fields: ['列 1', '列 2'], sample: [{ '列 1': '示例', '列 2': '值' }] } },
    kv: { label: '键值', hint: '键值对', data: { kind: 'kv', fields: ['项', '值'], sample: [{ 项: '键', 值: '值' }] } },
    tree: { label: '树', hint: '文件树 / 层级', data: { kind: 'tree', fields: ['路径'], sample: [{ 路径: 'src/index.js' }] } },
    alert: { label: '提示说明', hint: '警示 / 说明条' },
    'empty-state': { label: '还没有内容', hint: '空态说明' },
    tab: { label: '标签', hint: '一个页签' },
    'nav-item': { label: '导航项', hint: '侧栏一项' },
    link: { label: '链接 →', hint: '跳转入口' },
    image: { label: '图片', hint: '图片占位' },
  }
  const base = defaults[role] || { label: role, hint: '一个 ' + role + ' 元素' }
  const element = { id, role, label: base.label, hint: base.hint }
  if (base.data) element.data = JSON.parse(JSON.stringify(base.data))
  return element
}

/** 调色板分组（直接取受控词表；拖拽时展示）。 */
function sketchPaletteGroups() {
  return Object.entries(SKETCH_ROLES).map(([group, roles]) => ({ group, roles }))
}

// ---------------------------------------------------------------- 元素树工具

/** 按 id 在元素树里找元素。 */
function findElementById(node, id) {
  if (!node) return null
  if (node.id === id) return node
  for (const child of node.children || []) {
    const hit = findElementById(child, id)
    if (hit) return hit
  }
  return null
}

/** 找元素的父容器与下标（根返回 null）。 */
function findParentOf(root, elId) {
  if (!root) return null
  const kids = root.children || []
  for (let i = 0; i < kids.length; i += 1) {
    if (kids[i].id === elId) return { parent: root, index: i }
    const deeper = findParentOf(kids[i], elId)
    if (deeper) return deeper
  }
  return null
}

/** 遍历元素树（先序；返回全部节点）。 */
function flattenElements(node, out) {
  const list = out === undefined ? [] : out
  if (!node || typeof node !== 'object') return list
  list.push(node)
  for (const child of Array.isArray(node.children) ? node.children : []) flattenElements(child, list)
  return list
}

/** 画面内元素 id 是否已占用（遍历整棵画面树，不只子树）。 */
function elementIdTaken(screen, id) {
  if (!screen || !screen.root) return false
  return findElementById(screen.root, id) !== null
}

/** 生成画面内唯一的元素 id：role-<两位序号>（不拿中文 label 猜 slug）。 */
function uniqueElementId(screen, role) {
  const base = String(role || 'element').replace(/[^a-z0-9-]/g, '') || 'element'
  let n = 1
  let id = base + '-' + String(n).padStart(2, '0')
  while (elementIdTaken(screen, id)) {
    n += 1
    id = base + '-' + String(n).padStart(2, '0')
  }
  return id
}

/** 画面里所有元素 id（编辑 / 校验用；按画面归组）。 */
function sketchElementIds(doc) {
  const map = new Map()
  for (const screen of Array.isArray(doc && doc.screens) ? doc.screens : []) {
    if (!screen || !screen.id) continue
    const root = screen.type === 'state' ? null : screen.root
    map.set(screen.id, new Set(root ? flattenElements(root).map((el) => el.id) : []))
  }
  return map
}

/**
 * 元素在文档里的校验路径（与 validate() 的 where 同一口径）：
 * `screens[i].root.children[elId].children[childId]…`
 * 编辑画布用它把 errors / warnings 标到具体元素上。
 */
function elementIssuePaths(doc) {
  const map = new Map()
  const screens = Array.isArray(doc && doc.screens) ? doc.screens : []
  screens.forEach((screen, index) => {
    if (!screen || !screen.root || typeof screen.root !== 'object') return
    const walk = (el, path) => {
      if (!el || typeof el !== 'object') return
      map.set(screen.id + '/' + el.id, path)
      for (const child of Array.isArray(el.children) ? el.children : []) {
        if (!child || typeof child !== 'object') continue
        walk(child, path + '.children[' + String(child.id || '?') + ']')
      }
    }
    walk(screen.root, 'screens[' + String(index) + '].root')
  })
  return map
}

// ---------------------------------------------------------------- 校验

/**
 * 校验一份 ui-sketch v1 文档。
 * @returns {{ errors: Array<{where: string, message: string}>, warnings: Array<{where: string, message: string}>, stats: object }}
 */
function validateSketch(doc) {
  const errors = []
  const warnings = []
  const err = (where, message) => errors.push({ where, message })
  const warn = (where, message) => warnings.push({ where, message })

  if (!isSketchObject(doc)) {
    return { errors: [{ where: 'doc', message: '顶层必须是对象（ui-sketch/v1 文档）' }], warnings, stats: {} }
  }

  const screens = new Map()
  const elIndex = new Map()
  const screenList = Array.isArray(doc.screens) ? doc.screens : []
  let elementCount = 0
  let maxDepth = 0

  // ---- 顶层
  if (doc.format !== SKETCH_FORMAT) {
    err('format', 'format 必须是 "' + SKETCH_FORMAT + '"（当前 ' + JSON.stringify(doc.format) + '）；v0 原型文档需要手动升级')
  }
  if (!doc.name || !isSketchKebab(doc.name)) err('name', 'name 必须是 kebab-case 语义 id（同时是文件名）')
  if (!doc.title || !String(doc.title).trim()) warn('title', '建议给草图一个 title（人读的名字）')
  if (!isSketchObject(doc.style)) {
    err('style', '缺少 style 风格锚点（density / radius / accent / reference）')
  } else {
    const style = doc.style
    if (!['compact', 'comfortable', 'spacious'].includes(style.density)) {
      err('style.density', 'density 必须属于 compact | comfortable | spacious（当前 ' + JSON.stringify(style.density) + '）')
    }
    if (!['sharp', 'soft', 'round'].includes(style.radius)) {
      err('style.radius', 'radius 必须属于 sharp | soft | round（当前 ' + JSON.stringify(style.radius) + '）')
    }
    if (!isSketchObject(style.accent) || !style.accent.hue) {
      err('style.accent', 'accent 至少要有 hue（主色语义）与 usage（用在哪）')
    } else if (!style.accent.usage) {
      warn('style.accent.usage', 'accent 建议写明 usage（主色用在哪）')
    }
    if (!style.reference || !String(style.reference).trim()) warn('style.reference', '建议写一句人话风格参考（如「参考 VS Code 侧栏」）')
  }
  if (!screenList.length) err('screens', '至少要有一个画面')

  // ---- 画面：先登记全部 id（动作 / 锚点允许前向引用）
  for (const [i, screen] of screenList.entries()) {
    const at = 'screens[' + String(i) + ']'
    if (!isSketchObject(screen)) {
      err(at, '画面必须是对象')
      continue
    }
    const sid = screen.id
    if (!sid || !isSketchKebab(sid)) err(at + '.id', '画面 id 必须是 kebab-case 语义 id（当前 ' + JSON.stringify(sid) + '）')
    if (screens.has(sid)) err(at + '.id', '画面 id 重复：' + sid)
    if (sid) screens.set(sid, screen)
  }

  const anchorChecks = []
  const stateChecks = []

  for (const [i, screen] of screenList.entries()) {
    const at = 'screens[' + String(i) + ']'
    if (!isSketchObject(screen)) continue
    const sid = screen.id
    if (!SKETCH_SCREEN_TYPES.includes(screen.type)) {
      err(at + '.type', '画面类型必须是 ' + SKETCH_SCREEN_TYPES.join(' | ') + '（当前 ' + JSON.stringify(screen.type) + '）')
    }
    if (!screen.title || !String(screen.title).trim()) err(at + '.title', '画面标题不能为空')
    if (!screen.intent || !String(screen.intent).trim()) warn(at + '.intent', '建议写一句画面意图（这个画面解决什么）')
    if (screen.size != null && !SKETCH_SIZES.includes(screen.size)) err(at + '.size', 'size 必须是 ' + SKETCH_SIZES.join(' | '))

    if (screen.type === 'state') {
      if (!screen.target) err(at + '.target', 'state 画面必须用 target 指向被变体的画面')
      else if (!screens.has(screen.target)) err(at + '.target', 'target 指向不存在的画面：' + screen.target)
      if (!SKETCH_STATE_KEYS.includes(screen.state)) err(at + '.state', 'state 画面必须声明 state（' + SKETCH_STATE_KEYS.join(' | ') + '）')
      if (!Array.isArray(screen.applyTo) || !screen.applyTo.length) {
        err(at + '.applyTo', 'state 画面必须用 applyTo 声明它作用在 target 的哪些元素上（元素 id 数组）')
      } else {
        screen.applyTo.forEach((eid, j) => stateChecks.push({ at: at + '.applyTo[' + String(j) + ']', eid, sid: screen.target, state: screen.state }))
      }
      if (screen.root) walkScreen(screen, at)
    } else {
      if (!screen.root) err(at + '.root', '画面缺少 root（元素树根）')
      else walkScreen(screen, at)
      if (screen.type === 'popover') {
        if (!screen.anchor) err(at + '.anchor', 'popover 画面必须声明 anchor（形如 "workbench/btn-filter"）')
        else {
          const [asid, aeid] = String(screen.anchor).split('/')
          if (!asid || !aeid) err(at + '.anchor', 'anchor 必须形如 "<画面 id>/<元素 id>"')
          else anchorChecks.push({ at: at + '.anchor', sid: asid, eid: aeid })
        }
        if (screen.placement && !SKETCH_PLACEMENTS.includes(screen.placement)) {
          err(at + '.placement', 'placement 必须是 ' + SKETCH_PLACEMENTS.join(' | '))
        }
      }
    }

    function walkScreen(target, prefix) {
      const root = target.root
      if (!isSketchObject(root)) {
        err(prefix + '.root', 'root 必须是元素对象')
        return
      }
      if (!elIndex.has(sid)) elIndex.set(sid, new Map())
      walkElement(root, prefix + '.root', 1, sid)
    }
  }

  // 元素都登记完之后再复查锚点（允许 popover 声明在锚点画面之前）
  for (const check of anchorChecks) {
    if (!screens.has(check.sid)) err(check.at, 'anchor 指向不存在的画面：' + check.sid)
    else if (!(elIndex.get(check.sid) && elIndex.get(check.sid).has(check.eid))) {
      err(check.at, 'anchor 指向的画面里没有元素：' + check.sid + '/' + check.eid)
    }
  }

  // 元素都登记完之后，复查 state 画面的 applyTo 是否落在真实元素上、且元素声明了对应状态
  for (const check of stateChecks) {
    const targetEl = elIndex.get(check.sid) && elIndex.get(check.sid).get(check.eid)
    if (!targetEl) err(check.at, 'applyTo 指向 target 画面里没有的元素：' + check.sid + '/' + check.eid)
    else if (!(targetEl.states && targetEl.states[check.state])) {
      err(check.at, 'applyTo 的元素 ' + check.eid + ' 没有声明 states.' + check.state + '（state 画面与元素状态必须对应）')
    }
  }

  function walkElement(el, at, depth, screenId) {
    if (!isSketchObject(el)) {
      err(at, '元素必须是对象')
      return
    }
    elementCount += 1
    maxDepth = Math.max(maxDepth, depth)
    const eid = el.id
    if (!eid || !isSketchKebab(eid)) err(at + '.id', '元素 id 必须是 kebab-case（当前 ' + JSON.stringify(eid) + '）')
    if (eid) {
      const inScreen = elIndex.get(screenId) || new Map()
      if (inScreen.has(eid)) err(at + '.id', '画面 ' + screenId + ' 内元素 id 重复：' + eid)
      inScreen.set(eid, el)
      elIndex.set(screenId, inScreen)
    }
    if (!SKETCH_ROLE_SET.has(el.role)) {
      err(at + '.role', 'role 不在受控词表内：' + JSON.stringify(el.role) + '（词表见 model/sketch-contract.js 顶部 SKETCH_ROLES）')
    }
    if (typeof el.label !== 'string') err(at + '.label', 'label 必须是字符串（真实文案；容器可为空串）')
    else if (!el.label.trim() && !SKETCH_EMPTY_LABEL_OK.has(el.role)) {
      err(at + '.label', 'role=' + String(el.role) + ' 的 label 不能为空（写用户看到的真实文案）')
    }
    if (!el.hint || !String(el.hint).trim()) err(at + '.hint', '每个元素都要有一句人话 hint（这个元素是干什么的）')
    if (el.emphasis != null && !SKETCH_EMPHASIS.includes(el.emphasis)) {
      err(at + '.emphasis', 'emphasis 必须是 ' + SKETCH_EMPHASIS.join(' | ') + '（缺省 normal）')
    }
    if (el.selected != null && typeof el.selected !== 'boolean') warn(at + '.selected', 'selected 建议用布尔值')
    if (el.elements) err(at + '.elements', '元素层级必须用 children 嵌套表达，禁止平铺数组')
    if (el.children != null && !Array.isArray(el.children)) err(at + '.children', 'children 必须是数组')

    if (el.layout != null) {
      if (!isSketchObject(el.layout)) err(at + '.layout', 'layout 必须是对象')
      else {
        const layout = el.layout
        if (layout.flow != null && !SKETCH_FLOWS.includes(layout.flow)) err(at + '.layout.flow', 'flow 必须是 ' + SKETCH_FLOWS.join(' | '))
        if (layout.align != null && !SKETCH_ALIGNS.includes(layout.align)) err(at + '.layout.align', 'align 必须是 ' + SKETCH_ALIGNS.join(' | '))
        if (layout.size != null && !SKETCH_SIZES.includes(layout.size)) err(at + '.layout.size', 'size 必须是 ' + SKETCH_SIZES.join(' | '))
        if (layout.place != null && !SKETCH_PLACES.includes(layout.place)) err(at + '.layout.place', 'place 必须是 ' + SKETCH_PLACES.join(' | '))
      }
    }

    if (el.data != null) {
      if (!isSketchObject(el.data)) err(at + '.data', 'data 必须是对象')
      else {
        const data = el.data
        if (!SKETCH_DATA_KINDS.includes(data.kind)) err(at + '.data.kind', 'data.kind 必须是 ' + SKETCH_DATA_KINDS.join(' | '))
        if (data.fields != null && (!Array.isArray(data.fields) || data.fields.some((f) => typeof f !== 'string' || !f))) {
          err(at + '.data.fields', 'data.fields 必须是非空字符串数组（列名 / 字段名）')
        }
        if (data.sample != null) {
          if (!Array.isArray(data.sample) || !data.sample.length) err(at + '.data.sample', 'data.sample 必须是非空数组')
          else {
            if (data.sample.length > 3) warn(at + '.data.sample', '示例数据建议 1~2 条，超过 3 条会稀释意图')
            if (Array.isArray(data.fields) && data.fields.length) {
              const extra = new Set()
              for (const row of data.sample) {
                if (!isSketchObject(row)) {
                  err(at + '.data.sample', 'sample 的每一行必须是对象（键 = fields 里的字段名）')
                  continue
                }
                for (const key of Object.keys(row)) if (!data.fields.includes(key)) extra.add(key)
              }
              if (extra.size) err(at + '.data.sample', 'sample 里出现 fields 没有声明的键：' + [...extra].join(', '))
            }
          }
        }
        if (data.rows != null && (!Number.isInteger(data.rows) || data.rows < 1)) warn(at + '.data.rows', 'data.rows 建议是正整数（预期行数）')
      }
    }

    if (el.states != null) {
      if (!isSketchObject(el.states)) err(at + '.states', 'states 必须是对象')
      else {
        for (const [key, value] of Object.entries(el.states)) {
          if (!SKETCH_STATE_KEYS.includes(key)) err(at + '.states.' + key, '未知状态键（预留：' + SKETCH_STATE_KEYS.join(' | ') + '）')
          if (key !== 'default' && (!isSketchObject(value) || typeof value.label !== 'string')) {
            err(at + '.states.' + key, '状态值必须是 { label, hint? } 对象')
          }
        }
      }
    }

    if (el.actions != null) {
      if (!Array.isArray(el.actions)) err(at + '.actions', 'actions 必须是数组（每项 {trigger, do, target?}）')
      else {
        el.actions.forEach((action, j) => {
          const aa = at + '.actions[' + String(j) + ']'
          if (!isSketchObject(action)) {
            err(aa, '动作必须是对象')
            return
          }
          if (!SKETCH_TRIGGERS.includes(action.trigger)) err(aa + '.trigger', 'trigger 必须是 ' + SKETCH_TRIGGERS.join(' | '))
          if (!SKETCH_DOINGS.includes(action.do)) err(aa + '.do', 'do 必须是 ' + SKETCH_DOINGS.join(' | '))
          if (action.do !== 'close') {
            if (!action.target) err(aa + '.target', action.do + ' 动作必须指定 target 画面')
            else if (!screens.has(action.target)) err(aa + '.target', '动作目标画面不存在：' + action.target)
          } else if (action.target && !screens.has(action.target)) {
            err(aa + '.target', 'close 的目标画面不存在：' + action.target)
          }
        })
      }
    }

    if (SKETCH_DATA_ROLES.has(el.role) && !el.data) {
      warn(at + '.data', 'role=' + String(el.role) + ' 是数据型元素，建议声明 data（字段名或 1~2 条示例）')
    }
    if (depth === 1 && el.layout && el.layout.size) {
      err(at + '.layout.size', 'root 不带 layout.size（画布档位由画面的 size 声明）')
    }

    for (const child of Array.isArray(el.children) ? el.children : []) {
      walkElement(child, at + '.children[' + String(child && child.id ? child.id : depth) + ']', depth + 1, screenId)
    }
  }

  // ---- 孤立画面（没有任何入口）
  const reachable = new Set()
  const orphanIds = []
  const queue = []
  if (!doc.entry) err('entry', '缺少 entry（从哪个画面开始）')
  if (doc.entry) {
    if (!screens.has(doc.entry)) err('entry', 'entry 指向不存在的画面：' + doc.entry)
    else {
      reachable.add(doc.entry)
      queue.push(doc.entry)
    }
  }
  while (queue.length) {
    const sid = queue.shift()
    const screen = screens.get(sid)
    if (!screen) continue
    const inScreen = elIndex.get(sid) || new Map()
    for (const el of inScreen.values()) {
      for (const action of Array.isArray(el.actions) ? el.actions : []) {
        const target = action.target
        if (target && screens.has(target) && !reachable.has(target)) {
          reachable.add(target)
          queue.push(target)
        }
      }
    }
  }
  for (const screen of screenList) {
    if (!screen || !screen.id) continue
    const isStateVariant = screen.type === 'state' && screen.target && reachable.has(screen.target)
    if (screen.id === doc.entry || reachable.has(screen.id) || isStateVariant) continue
    orphanIds.push(screen.id)
    warn('screens(' + screen.id + ')', '孤立画面：没有任何入口（没有动作指向它，也不是 entry / state 变体）')
  }

  const stats = {
    screens: screenList.length,
    elements: elementCount,
    maxDepth,
    actions: [...elIndex.values()].reduce(
      (sum, inScreen) => sum + [...inScreen.values()].reduce((k, el) => k + (Array.isArray(el.actions) ? el.actions.length : 0), 0),
      0,
    ),
    reachable: [...reachable],
    orphan: orphanIds,
  }
  return { errors, warnings, stats }
}

// ---------------------------------------------------------------- 压缩树（贴给 AI 的唯一文本面）

function quoteSketchText(value) {
  return '"' + String(value ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"'
}

function sketchElementLine(el, depth) {
  const labelKey = SKETCH_STRUCTURAL_ROLES.has(el.role) ? 'name' : null
  const bits = ['  '.repeat(depth) + '- [' + el.role + '#' + el.id + ']', labelKey ? labelKey + '=' + quoteSketchText(el.label) : quoteSketchText(el.label)]
  if (el.selected) bits.push('selected')
  if (el.emphasis && el.emphasis !== 'normal') bits.push('emphasis=' + el.emphasis)
  if (el.layout) {
    const layout = el.layout
    const kv = []
    if (layout.flow) kv.push('flow=' + layout.flow)
    if (layout.align) kv.push('align=' + layout.align)
    if (layout.size) kv.push('size=' + layout.size)
    if (layout.place) kv.push('place=' + layout.place)
    if (kv.length) bits.push(kv.join(' '))
  }
  if (el.data) {
    const data = el.data
    let text = 'data=' + data.kind
    if (data.fields && data.fields.length) text += '[' + data.fields.join(',') + ']'
    if (data.sample && data.sample.length) text += 'x' + String(data.sample.length) + ' 例:' + Object.values(data.sample[0]).join('|')
    bits.push(text)
  }
  if (el.states) {
    const parts = Object.entries(el.states).map(([key, value]) => key + ':' + quoteSketchText(value && value.label))
    bits.push('states={' + parts.join(', ') + '}')
  }
  if (el.actions && el.actions.length) {
    bits.push('act=' + el.actions.map((action) => action.trigger + '→' + action.do + (action.target ? '(' + action.target + ')' : '')).join('; '))
  }
  bits.push('hint=' + quoteSketchText(el.hint))
  return bits.join(' ')
}

function collectSketchLines(el, depth, out) {
  out.push(sketchElementLine(el, depth))
  for (const child of el.children || []) collectSketchLines(child, depth + 1, out)
}

function sketchScreenLine(screen) {
  const bits = ['[' + screen.type + ']', screen.id, quoteSketchText(screen.title), 'size=' + (screen.size || 'fit')]
  if (screen.type === 'popover') bits.push('anchor=' + screen.anchor, 'placement=' + (screen.placement || 'bottom-start'))
  if (screen.type === 'state') bits.push('target=' + screen.target, 'state=' + screen.state, 'applyTo=' + (screen.applyTo || []).join(','))
  return bits.join(' ')
}

/**
 * 把整份文档压成「贴进会话就能读懂」的文本树（数据面与 JSON 一致，只是给人 / AI 看）。
 * 不反解析：树只作展示与给 AI 的参考，事实源永远是 JSON。
 */
function sketchTreeText(doc) {
  if (!isSketchObject(doc)) return ''
  const style = isSketchObject(doc.style) ? doc.style : {}
  const accent = style.accent ? style.accent.hue + (style.accent.usage ? '(' + style.accent.usage + ')' : '') : '未声明'
  const screens = Array.isArray(doc.screens) ? doc.screens : []
  const out = []
  out.push('# ' + SKETCH_FORMAT + ' · ' + (doc.title || doc.name) + ' · screens=' + String(screens.length) + ' · entry=' + String(doc.entry || ''))
  out.push('# style: density=' + (style.density || '未声明') + ' radius=' + (style.radius || '未声明') + ' accent=' + accent + ' ref=' + quoteSketchText(style.reference || '未声明'))
  out.push('# read: 2 空格缩进 = 父子嵌套；"文案" = 屏幕上可见的真实文案，name="…" = 结构名（不渲染成文字）；flow=row|column；align=start|center|end|between（主轴对齐，等价 CSS justify-content）；size=xs|sm|md|lg|xl|fit|grow（尺寸档位）；place=大致方位注记；emphasis=primary|muted；hint=一句人话；act=触发→动作(目标画面，close 的目标 = 关闭后落到哪一屏)')
  out.push('# screen: [type] id "title" size=… | intent="…"；popover 额外带 anchor/placement；state 带 target/state/applyTo（root 继承 target）')
  out.push('')
  for (const screen of screens) {
    out.push(sketchScreenLine(screen))
    if (screen.intent) out.push('  intent=' + quoteSketchText(screen.intent))
    if (screen.root) {
      const body = []
      collectSketchLines(screen.root, 1, body)
      out.push(...body)
    } else if (screen.type === 'state') {
      out.push('  root=继承 ' + String(screen.target) + '（应用 ' + String(screen.state) + ' 变体）')
    }
    out.push('')
  }
  return out.join('\n').replace(/\n+$/, '\n')
}

// ---------------------------------------------------------------- 导入

/**
 * 解析粘贴 / 导入的 JSON 文本。
 * @returns {{ document: object | null, error: string }}
 */
function parseSketchText(text) {
  const raw = typeof text === 'string' ? text.trim() : ''
  if (raw === '') return { document: null, error: '先粘贴 ui-sketch JSON 文本。' }
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch (error) {
    return { document: null, error: 'JSON 解析失败：' + (error !== null && typeof error === 'object' && error.message ? error.message : String(error)) }
  }
  if (!isSketchObject(parsed)) return { document: null, error: '顶层必须是 ui-sketch 文档对象（不是数组 / 基本类型）。' }
  return { document: parsed, error: '' }
}
