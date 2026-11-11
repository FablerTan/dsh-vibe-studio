/**
 * dsh-vibe-studio — sketches 能力 Model：ui-sketch 契约（唯一实现源）
 *
 * v3（R-47 / 提案 0042）：元素 = `type`（原语，见 model/sketch-elements.js）+ `variant` + `role`（语义标签，可空）；
 * 布局 = `sizing`（单值） / `gap` / `justify` / `align`；数据形状用 `variant`（不再有 data.kind）。
 * **不再兼容 v1 / v2**：旧格式文档直接报「旧格式」，v2 = 本文件上一版的 size + fill 双字段。
 *
 * 纪律：受控词表 / 校验规则 / 压缩树语法只在这里一份（INV-1）；编辑器、只读预览、导出、
 * host 与 client 探针都调这里。**不碰 React / DOM / 网络 / node: 内置模块**（纯函数，可单测）。
 * 像素只出现在 model/projection.js 的档位表，文档里永远不出现坐标 / 像素。
 */

/** 文档格式标识（v3 = 原语 + 变体 + 布局意图 + 单一 sizing 属性）。 */
const SKETCH_FORMAT = 'ui-sketch/v3'

// ---------------------------------------------------------------- 画面 / 状态 / 动作枚举

const SKETCH_SCREEN_TYPES = ['window', 'panel', 'modal', 'popover', 'page', 'state']
const SKETCH_EMPHASIS = ['primary', 'normal', 'muted']
const SKETCH_PLACEMENTS = ['bottom-start', 'bottom-end', 'top-start', 'top-end', 'right-start', 'left-start']
const SKETCH_STATE_KEYS = ['default', 'empty', 'loading', 'error', 'disabled']
const SKETCH_TRIGGERS = ['click', 'hover', 'submit', 'change', 'escape', 'auto']
const SKETCH_DOINGS = ['open', 'navigate', 'close', 'replace', 'switch']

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
 * 空白草图：一个 window 画面 + 根 vstack。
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
        root: { id: 'root', type: 'vstack', role: 'region', label: '', hint: '画面根容器：子元素按纵向排列' },
      },
    ],
  }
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

/** 生成画面内唯一的元素 id：`<前缀>-<两位序号>`（前缀 = 变体脸 / 原语，不拿中文 label 猜 slug）。 */
function uniqueElementId(screen, prefix) {
  const base = String(prefix || 'element').replace(/[^a-z0-9-]/g, '') || 'element'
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
 * 校验一份 ui-sketch/v2 文档。
 * @returns {{ errors: Array<{where: string, message: string}>, warnings: Array<{where: string, message: string}>, stats: object }}
 */
function validateSketch(doc) {
  const errors = []
  const warnings = []
  const err = (where, message) => errors.push({ where, message })
  const warn = (where, message) => warnings.push({ where, message })

  if (!isSketchObject(doc)) {
    return { errors: [{ where: 'doc', message: '顶层必须是对象（ui-sketch/v2 文档）' }], warnings, stats: {} }
  }
  if (doc.format !== SKETCH_FORMAT) {
    // 旧格式不做运行时兼容（v0.32.0 起硬切，v0.34.1 再硬切一次）：给一条能直接照做的错误。
    const legacy = doc.format === 'ui-sketch/v1' || doc.format === 'ui-sketch/v2'
    return {
      errors: [{
        where: 'format',
        message: legacy
          ? '旧格式 ' + String(doc.format) + ' 已不再支持（v0.34.1 起为 ui-sketch/v3：布局用单值 layout.sizing，'
            + '旧 layout.size / layout.fill 按映射表合并：size 档位原样、size:fit → auto、fill:main → grow、'
            + 'fill:cross → stretch、fill:both → fill）'
          : 'format 必须是 "' + SKETCH_FORMAT + '"（当前 ' + JSON.stringify(doc.format) + '）',
      }],
      warnings,
      stats: {},
    }
  }

  const screens = new Map()
  const elIndex = new Map()
  const screenList = Array.isArray(doc.screens) ? doc.screens : []
  let elementCount = 0
  let maxDepth = 0

  // ---- 顶层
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
  // 插槽相关的延迟校验（元素登记完才能判「into 指向的确实是插槽」）
  const slotChecks = []

  for (const [i, screen] of screenList.entries()) {
    const at = 'screens[' + String(i) + ']'
    if (!isSketchObject(screen)) continue
    const sid = screen.id
    if (!SKETCH_SCREEN_TYPES.includes(screen.type)) {
      err(at + '.type', '画面类型必须是 ' + SKETCH_SCREEN_TYPES.join(' | ') + '（当前 ' + JSON.stringify(screen.type) + '）')
    }
    if (!screen.title || !String(screen.title).trim()) err(at + '.title', '画面标题不能为空')
    if (!screen.intent || !String(screen.intent).trim()) warn(at + '.intent', '建议写一句画面意图（这个画面解决什么）')
    if (screen.size != null && !SKETCH_SCREEN_SIZES.includes(screen.size)) err(at + '.size', 'size 必须是 ' + SKETCH_SCREEN_SIZES.join(' | '))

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
      walkElement(root, prefix + '.root', 1, sid, '')
    }
  }

  // 元素都登记完之后再复查锚点（允许 popover 声明在锚点画面之前）
  for (const check of anchorChecks) {
    if (!screens.has(check.sid)) err(check.at, 'anchor 指向不存在的画面：' + check.sid)
    else if (!(elIndex.get(check.sid) && elIndex.get(check.sid).has(check.eid))) {
      err(check.at, 'anchor 指向的画面里没有元素：' + check.sid + '/' + check.eid)
    }
  }

  // 元素都登记完之后，复查 switch 的 into 是不是同画面里的插槽元素
  for (const check of slotChecks) {
    const inScreen = elIndex.get(check.sid) || new Map()
    const targetEl = inScreen.get(check.eid)
    if (!targetEl) err(check.at, 'switch 的 into 指向本画面里没有的元素：' + check.sid + '/' + check.eid)
    else if (String(targetEl.type) !== 'screen') err(check.at, 'switch 的 into 必须指向 type=screen 的插槽元素（' + check.eid + ' 是 ' + String(targetEl.type) + '）')
  }

  // 元素都登记完之后，复查 state 画面的 applyTo 是否落在真实元素上、且元素声明了对应状态
  for (const check of stateChecks) {
    const targetEl = elIndex.get(check.sid) && elIndex.get(check.sid).get(check.eid)
    if (!targetEl) err(check.at, 'applyTo 指向 target 画面里没有的元素：' + check.sid + '/' + check.eid)
    else if (!(targetEl.states && targetEl.states[check.state])) {
      err(check.at, 'applyTo 的元素 ' + check.eid + ' 没有声明 states.' + check.state + '（state 画面与元素状态必须对应）')
    }
  }

  function walkElement(el, at, depth, screenId, parentType) {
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

    // type / variant：v2 的必填判据（未知 type 给 warning + 占位渲染，不刷错误——向前兼容）
    const primitive = typeof el.type === 'string' ? sketchPrimitiveOf(el.type) : null
    if (typeof el.type !== 'string' || el.type === '') {
      err(at + '.type', '元素必须声明 type（可用原语：' + sketchPrimitiveIds().join(' | ') + '）')
    } else if (primitive === null) {
      warn(at + '.type', '未知原语 type=' + JSON.stringify(el.type) + '（按占位块渲染；新原语需在 model/sketch-elements.js 注册）')
    } else if (el.variant != null) {
      if (typeof el.variant !== 'string' || !Object.prototype.hasOwnProperty.call(primitive.variants, el.variant)) {
        warn(at + '.variant', 'type=' + el.type + ' 没有变体 ' + JSON.stringify(el.variant) + '（可用：' + Object.keys(primitive.variants).join(' | ') + '；缺省用默认变体）')
      }
    }

    // role 是可选语义标签（受控词表 24 项）；不参与渲染，不写也合法。
    if (el.role != null) {
      if (typeof el.role !== 'string' || !SKETCH_TAG_SET.has(el.role)) {
        err(at + '.role', 'role 不在受控词表内：' + JSON.stringify(el.role) + '（语义标签见 model/sketch-elements.js 顶部 SKETCH_TAG_GROUPS）')
      }
    }

    if (typeof el.label !== 'string') err(at + '.label', 'label 必须是字符串（真实文案；容器 / 占位可为空串）')
    else if (!el.label.trim() && primitive !== null && !sketchLabelOptional(el.type)) {
      err(at + '.label', 'type=' + String(el.type) + ' 的 label 不能为空（写用户看到的真实文案）')
    }
    if (!el.hint || !String(el.hint).trim()) err(at + '.hint', '每个元素都要有一句人话 hint（这个元素是干什么的）')
    if (el.emphasis != null && !SKETCH_EMPHASIS.includes(el.emphasis)) {
      err(at + '.emphasis', 'emphasis 必须是 ' + SKETCH_EMPHASIS.join(' | ') + '（缺省 normal）')
    }
    if (el.selected != null && typeof el.selected !== 'boolean') warn(at + '.selected', 'selected 建议用布尔值')
    if (el.elements) err(at + '.elements', '元素层级必须用 children 嵌套表达，禁止平铺数组')
    if (el.children != null && !Array.isArray(el.children)) err(at + '.children', 'children 必须是数组')
    if (primitive !== null && primitive.canContain !== true && Array.isArray(el.children) && el.children.length > 0) {
      err(at + '.children', 'type=' + el.type + ' 不能装 children（只有 hstack / vstack / zstack 能装）')
    }

    // 画面插槽（type=screen）：`screen` 指向另一屏；缺失只给警告（允许先放插槽再选画面）
    if (el.screen !== undefined && el.screen !== null) {
      if (typeof el.screen !== 'string' || el.screen.trim() === '') {
        err(at + '.screen', 'screen 必须是画面 id 字符串（插槽要显示哪一屏）')
      } else if (primitive !== null && el.type !== 'screen') {
        warn(at + '.screen', '只有 type=screen 的元素使用 screen 字段（当前 type=' + String(el.type) + '，该字段会被忽略）')
      } else if (!screens.has(el.screen)) {
        err(at + '.screen', '插槽指向的画面不存在：' + el.screen)
      } else {
        const target = screens.get(el.screen)
        if (isSketchObject(target) && !sketchSlotScreenAllowed(target.type)) {
          err(at + '.screen', '插槽不能显示 ' + String(target.type) + ' 画面：只支持 ' + SKETCH_SLOT_SCREEN_TYPES.join(' | ') + '（浮层请用 open 动作）')
        }
      }
    } else if (primitive !== null && el.type === 'screen') {
      warn(at + '.screen', '插槽还没选画面：右栏选一张画面，或用 switch 动作指定切到哪屏')
    }

    if (el.layout != null) {
      if (!isSketchObject(el.layout)) err(at + '.layout', 'layout 必须是对象')
      else {
        const layout = el.layout
        if (layout.size != null) err(at + '.layout.size', 'v3 已把 layout.size 合并进 layout.sizing（' + SKETCH_SIZINGS.join(' | ') + '）：size: xs|sm|md|lg 原样、fit → auto')
        if (layout.fill != null) err(at + '.layout.fill', 'v3 已把 layout.fill 合并进 layout.sizing（' + SKETCH_SIZINGS.join(' | ') + '）：main → grow、cross → stretch、both → fill、none → auto')
        if (layout.sizing != null && !SKETCH_SIZINGS.includes(layout.sizing)) err(at + '.layout.sizing', 'sizing 必须是 ' + SKETCH_SIZINGS.join(' | ') + '（元素在父容器里的尺寸 / 填充意图）')
        if (layout.sizing != null && SKETCH_SIZING_FILLS.includes(layout.sizing) && String(parentType || '') === 'zstack') {
          warn(at + '.layout.sizing', '层叠（zstack）子元素的 sizing=' + String(layout.sizing) + ' 不生效：用 zstack 的 layout.justify / align 控制位置')
        }
        if (layout.gap != null && !SKETCH_GAPS.includes(layout.gap)) err(at + '.layout.gap', 'gap 必须是 ' + SKETCH_GAPS.join(' | ') + '（容器间距档位）')
        if (layout.justify != null && !SKETCH_JUSTIFIES.includes(layout.justify)) err(at + '.layout.justify', 'justify 必须是 ' + SKETCH_JUSTIFIES.join(' | ') + '（主轴对齐）')
        if (layout.align != null && !SKETCH_CROSS_ALIGNS.includes(layout.align)) err(at + '.layout.align', 'align 必须是 ' + SKETCH_CROSS_ALIGNS.join(' | ') + '（交叉轴对齐）')
        if (layout.wrap != null && typeof layout.wrap !== 'boolean') err(at + '.layout.wrap', 'wrap 必须是布尔值（只有 hstack 有意义）')
        if (layout.flow != null) warn(at + '.layout.flow', 'v2 不再使用 layout.flow：容器方向由 type（hstack / vstack / zstack）决定')
        if (layout.place != null) warn(at + '.layout.place', 'v2 已退役 layout.place：方位由容器 + 顺序 + justify/align 表达')
      }
    }

    if (el.data != null) {
      if (primitive !== null && el.type !== 'data') {
        warn(at + '.data', '只有 type=data 的元素使用 data 字段（当前 type=' + String(el.type) + '，该字段会被忽略）')
      }
      if (!isSketchObject(el.data)) err(at + '.data', 'data 必须是对象')
      else {
        const data = el.data
        if (data.kind != null) warn(at + '.data.kind', 'v2 用 variant 表达数据形状（list / table / kv / tree / chart），data.kind 已不再使用')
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
          if (action.do === 'switch') {
            if (!action.into) err(aa + '.into', 'switch 动作必须用 into 指定被切换的插槽元素（同一画面里的 type=screen 元素 id）')
            else {
              if (action.target && screens.has(action.target)) {
                const target = screens.get(action.target)
                if (isSketchObject(target) && !sketchSlotScreenAllowed(target.type)) {
                  err(aa + '.target', 'switch 只能切到 ' + SKETCH_SLOT_SCREEN_TYPES.join(' | ') + ' 画面（当前 ' + String(target.type) + '）')
                }
              }
              slotChecks.push({ at: aa + '.into', eid: String(action.into), sid: screenId })
            }
          } else if (action.into != null) {
            warn(aa + '.into', 'into 只对 do=switch 有意义（其他动作会忽略它）')
          }
        })
      }
    }

    if (primitive !== null && el.type === 'data' && el.data == null) {
      warn(at + '.data', 'type=data 的元素建议声明 data（字段名 + 1~2 条真实示例）')
    }
    if (depth === 1 && el.layout && el.layout.sizing) {
      err(at + '.layout.sizing', 'root 不带 layout.sizing（画布档位由画面的 size 声明）')
    }

    for (const child of Array.isArray(el.children) ? el.children : []) {
      walkElement(child, at + '.children[' + String(child && child.id ? child.id : depth) + ']', depth + 1, screenId, String(el.type || ''))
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
      // 插槽引用：被嵌进本画面的那屏同样是「看得到的」
      const embedded = String(el.screen || '')
      if (embedded !== '' && screens.has(embedded) && !reachable.has(embedded)) {
        reachable.add(embedded)
        queue.push(embedded)
      }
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
    slots: [...elIndex.values()].reduce(
      (sum, inScreen) => sum + [...inScreen.values()].filter((el) => String(el.type) === 'screen').length,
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

/** 元素的短标识：`type/variant`（没有变体只写 type）。 */
function sketchTypeLabelOf(el) {
  const variantId = sketchVariantIdOf(el)
  return variantId === '' ? String(el.type || '?') : String(el.type) + '/' + variantId
}

function sketchElementLine(el, depth) {
  const primitive = sketchPrimitiveOf(el.type)
  const structural = primitive !== null && primitive.canContain === true
  const bits = ['  '.repeat(depth) + '- [' + sketchTypeLabelOf(el) + '#' + String(el.id) + ']']
  bits.push(structural ? 'name=' + quoteSketchText(el.label) : quoteSketchText(el.label))
  if (el.role) bits.push('role=' + String(el.role))
  if (el.selected) bits.push('selected')
  if (el.emphasis && el.emphasis !== 'normal') bits.push('emphasis=' + el.emphasis)
  if (isSketchObject(el.layout)) {
    const layout = el.layout
    const kv = []
    if (layout.sizing) kv.push('sizing=' + layout.sizing)
    if (layout.gap) kv.push('gap=' + layout.gap)
    if (layout.justify) kv.push('justify=' + layout.justify)
    if (layout.align) kv.push('align=' + layout.align)
    if (layout.wrap === true) kv.push('wrap=true')
    if (kv.length) bits.push('layout=' + kv.join(','))
  }
  if (isSketchObject(el.data)) {
    const data = el.data
    let text = 'data=' + sketchVariantIdOf(el)
    if (Array.isArray(data.fields) && data.fields.length) text += '[' + data.fields.join(',') + ']'
    if (Array.isArray(data.sample) && data.sample.length) text += 'x' + String(data.sample.length) + ' 例:' + Object.values(data.sample[0]).join('|')
    bits.push(text)
  }
  if (isSketchObject(el.states)) {
    const parts = Object.entries(el.states).map(([key, value]) => key + ':' + quoteSketchText(value && value.label))
    bits.push('states={' + parts.join(', ') + '}')
  }
  if (typeof el.screen === 'string' && el.screen !== '') bits.push('screen=' + el.screen)
  if (Array.isArray(el.actions) && el.actions.length) {
    bits.push('act=' + el.actions.map((action) => {
      const into = action.do === 'switch' && action.into ? ', into=' + String(action.into) : ''
      return action.trigger + '→' + action.do + (action.target ? '(' + action.target + into + ')' : '')
    }).join('; '))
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
 * 单个元素的「能贴给 AI 的一行」（写 0041 的「复制这条给 AI」，格式只有这一份实现）。
 * 形如 `main-window/btn-save · 保存 · 点了写回文档`。
 */
function sketchElementBrief(screenId, el) {
  const sid = String(screenId || '')
  const eid = el !== null && el !== undefined && typeof el === 'object' ? String(el.id || '') : ''
  const label = el !== null && el !== undefined && typeof el === 'object' && typeof el.label === 'string' ? el.label : ''
  const hint = el !== null && el !== undefined && typeof el === 'object' && typeof el.hint === 'string' ? el.hint : ''
  return sid + '/' + eid + ' · ' + (label.trim() === '' ? '（无文案）' : label) + ' · ' + (hint.trim() === '' ? '（还没有写 hint）' : hint)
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
  out.push('# read: 2 空格缩进 = 父子嵌套；[type/variant#id] 是元素原语与变体；"文案" = 屏幕上可见的真实文案，name="…" = 容器名（不渲染成文字）；role=语义标签（可空）；layout：sizing=auto|xs|sm|md|lg|grow|stretch|fill（单值：auto 按内容、xs~lg 固定宽、grow/stretch/fill 沿父容器主轴 / 交叉轴 / 两轴占满） gap=none|xs|sm|md|lg justify=start|center|end|between|around（主轴） align=start|center|end|stretch（交叉轴）；emphasis=primary|muted；hint=一句人话；act=触发→动作(目标画面；close 的目标 = 关闭后落到哪一屏；switch 额外带 into=插槽元素)；screen=<画面 id> = 该插槽显示哪一屏')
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
