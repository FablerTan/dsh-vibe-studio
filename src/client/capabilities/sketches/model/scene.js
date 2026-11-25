/**
 * dsh-vibe-studio — sketches 能力 Model：页面场景（屏幕 / 变体 / 覆盖层）纯函数（client，R-100 / 提案 0099）
 *
 * 这是「一屏一文件」场景语义的**唯一实现源**（INV-1）：解析 `data-vs-variant` / `data-vs-overlay` /
 * `data-vs-opens`，匹配当前场景、归集轴 / 值、反查 id 所在场景、给出页面问题码。
 * View 只拿结果改运行时 DOM，ViewModel 只存「当前场景」，host 只做计数（不 import 本文件）。
 *
 * 本文件不碰 React、不碰真实 DOM：属性读取兼容「真 DOM（getAttribute）」与探针里的纯对象（attrs），
 * 解析走字符串扫描，所以 Node 探针能直接断言，不需要 jsdom。
 *
 * 场景 = `{ axes: { state: 'empty', ... }, overlay: 'new-project' }`；缺省值恒为 `default`。
 * 没有新属性的页面场景恒为默认，行为与 v0.92.0 完全一致（INV-3）。
 */

/** 场景默认值（保留字；不能当轴名 / 值名）。 */
const UI_SCENE_DEFAULT = 'default'

/** v1 上限：轴数 / 每轴值数；超过只报页面问题码，按已识别部分工作。 */
const UI_SCENE_AXIS_MAX = 3
const UI_SCENE_VALUES_MAX = 12

/** 页面属性（格式契约，文档 / 技能 / 探针同值）。 */
const UI_SCENE_VARIANT_ATTR = 'data-vs-variant'
const UI_SCENE_VARIANT_LABEL_ATTR = 'data-vs-variant-label'
const UI_SCENE_OVERLAY_ATTR = 'data-vs-overlay'
const UI_SCENE_OVERLAY_TITLE_ATTR = 'data-vs-overlay-title'
const UI_SCENE_OPENS_ATTR = 'data-vs-opens'
const UI_SCENE_DISMISS_ATTR = 'data-vs-overlay-dismiss'

/** 运行时属性（只注入 iframe DOM，永不写回文件）：隐藏不匹配区域 + 根上的当前场景。 */
const UI_SCENE_HIDDEN_ATTR = 'data-vibe-ui-scene-hidden'
const UI_SCENE_ROOT_ATTR_PREFIX = 'data-vibe-ui-scene-'

/** 缺省关闭方式：点遮罩 + Esc（`explicit` = 只能点关闭按钮）。 */
const UI_SCENE_DISMISS_DEFAULT = ['scrim', 'esc']

/** 不需要闭合的标签：扫描器不把它们压栈（避免 `</br>` 之类把祖先关系搞乱）。 */
const UI_SCENE_VOID_TAGS = ['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']

/** 元素上的属性（DOM 走 getAttribute；纯对象读 attrs；都没有 = 空串）。 */
function uiSceneAttrOf(node, name) {
  if (node === null || node === undefined) return ''
  if (typeof node.getAttribute === 'function') return uiAsString(node.getAttribute(name))
  return uiAsString(node?.attrs?.[name])
}

/** 单个元素上的 data-vs-variant（不解析，只取原文）。 */
function uiSceneVariantRawOf(node) {
  return uiSceneAttrOf(node, UI_SCENE_VARIANT_ATTR)
}

/**
 * 解析 `data-vs-variant` 的「轴=值」列表。坏 token 不抛：返回 bad 让调用方报 `BAD_VARIANT`。
 * @param {unknown} raw
 * @returns {{ pairs: Array<{axis: string, value: string}>, bad: string[] }}
 */
function uiScenePairsOf(raw) {
  const text = uiAsString(raw).trim()
  if (text === '') return { pairs: [], bad: [] }
  const pairs = []
  const bad = []
  for (const token of text.split(/\s+/)) {
    if (token === '') continue
    const match = /^([a-z0-9][a-z0-9-]{0,63})=([a-z0-9][a-z0-9-]{0,63})$/.exec(token)
    if (match === null) {
      bad.push(token)
      continue
    }
    if (pairs.some((pair) => pair.axis === match[1] && pair.value === match[2])) continue
    pairs.push({ axis: match[1], value: match[2] })
  }
  return { pairs, bad }
}

/** 从标签的属性串里取一个属性值（支持单 / 双引号与无值属性）。 */
function uiSceneAttrInTagOf(attrs, name) {
  const source = uiAsString(attrs)
  const pattern = new RegExp('(?:^|\\s)' + name + '\\s*=\\s*("([^"]*)"|\'([^\']*)\')', 'i')
  const match = pattern.exec(source)
  if (match === null) return ''
  return uiAsString(match[2] !== undefined ? match[2] : match[3])
}

/** 关闭方式：缺省 `scrim esc`；含 `explicit` = 两个都不给（只能点关闭按钮）。 */
function uiSceneDismissOf(raw) {
  const text = uiAsString(raw).trim()
  if (text === '') return UI_SCENE_DISMISS_DEFAULT.slice()
  const tokens = text.split(/\s+/).filter((token) => token === 'scrim' || token === 'esc' || token === 'explicit')
  if (tokens.includes('explicit')) return []
  if (tokens.length === 0) return UI_SCENE_DISMISS_DEFAULT.slice()
  return [...new Set(tokens)]
}

/** 覆盖层标题兜底：`data-vs-overlay-title` → `aria-label` → 第一个标题 → id（View 不猜第二套）。 */
function uiSceneOverlayTitleOf(html, attrs, id) {
  const explicit = uiSceneAttrInTagOf(attrs, UI_SCENE_OVERLAY_TITLE_ATTR)
  if (explicit.trim() !== '') return explicit.trim().slice(0, 120)
  const aria = uiSceneAttrInTagOf(attrs, 'aria-label')
  if (aria.trim() !== '') return aria.trim().slice(0, 120)
  const source = uiAsString(html)
  let at = -1
  for (const quote of ['"', "'"]) {
    const mark = UI_SCENE_OVERLAY_ATTR + '=' + quote + id + quote
    const index = source.indexOf(mark)
    if (index >= 0 && (at < 0 || index < at)) at = index
  }
  if (at >= 0) {
    const close = source.indexOf('</dialog>', at)
    const inner = close < 0 ? source.slice(at) : source.slice(at, close)
    const heading = /<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/i.exec(inner)
    if (heading !== null) {
      const text = heading[1].replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
      if (text !== '') return text.slice(0, 120)
    }
  }
  return id
}

/** 扫描完整 HTML 的标签流（只给本文件用：属性解析与祖先栈都靠它）。 */
function uiSceneScanTagsOf(html, visit) {
  const source = uiAsString(html)
  const pattern = /<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g
  let match
  while ((match = pattern.exec(source)) !== null) {
    visit({
      closing: match[1] === '/',
      tag: match[2].toLowerCase(),
      attrs: match[3],
    })
  }
}

/**
 * 页面场景声明（只读）：轴 / 值、覆盖层、id → 所在场景、问题码。
 *
 * @param {string} html
 * @returns {{
 *   axes: Array<{ axis: string, values: Array<{ value: string, label: string }> }>,
 *   overlays: Array<{ id: string, title: string, scrim: boolean, esc: boolean }>,
 *   targets: Record<string, { variant: string, label: string, overlay: string, opens: string }>,
 *   issues: Array<{ code: string, level: 'error'|'warning', message: string }>,
 *   hasScene: boolean,
 * }}
 */
function uiSceneOf(html) {
  const source = uiAsString(html)
  const axisMap = {}
  const axisOrder = []
  const overlays = []
  const overlayIds = new Set()
  const targets = {}
  const issues = []
  let opensTargets = []
  const stack = []
  let dialogDepth = 0
  const addIssue = (code, level, message) => issues.push({ code, level, message })

  const registerValue = (axis, value, label) => {
    let entry = axisMap[axis]
    if (entry === undefined) {
      entry = { axis, values: [{ value: UI_SCENE_DEFAULT, label: '默认' }] }
      axisMap[axis] = entry
      axisOrder.push(axis)
    }
    const existing = entry.values.find((item) => item.value === value)
    if (existing !== undefined) {
      if (existing.label === '' && label !== '') existing.label = label
      return
    }
    if (entry.values.length >= UI_SCENE_VALUES_MAX) {
      addIssue('BAD_VARIANT', 'warning', 'data-vs-variant 的轴「' + axis + '」超过 ' + String(UI_SCENE_VALUES_MAX) + ' 个值：多余值已忽略。')
      return
    }
    entry.values.push({ value, label })
  }

  uiSceneScanTagsOf(source, (tag) => {
    if (tag.closing) {
      for (let index = stack.length - 1; index >= 0; index -= 1) {
        if (stack[index].tag !== tag.tag) continue
        while (stack.length > index) {
          const popped = stack.pop()
          if (popped.tag === 'dialog') dialogDepth = Math.max(0, dialogDepth - 1)
        }
        return
      }
      return
    }
    const selfClosing = /\/\s*$/.test(tag.attrs)
    const frame = stack.length > 0 ? stack[stack.length - 1] : null
    const variantRaw = uiSceneAttrInTagOf(tag.attrs, UI_SCENE_VARIANT_ATTR).trim()
    const variantLabel = uiSceneAttrInTagOf(tag.attrs, UI_SCENE_VARIANT_LABEL_ATTR).trim()
    const parsed = variantRaw === '' ? { pairs: [], bad: [] } : uiScenePairsOf(variantRaw)
    for (const token of parsed.bad) {
      addIssue('BAD_VARIANT', 'warning', 'data-vs-variant 含坏项「' + token + '」（应为「轴=值」，小写 kebab-case）：这一项已忽略。')
    }
    if (parsed.pairs.length > UI_SCENE_AXIS_MAX) {
      addIssue('BAD_VARIANT', 'warning', 'data-vs-variant 超过 ' + String(UI_SCENE_AXIS_MAX) + ' 个轴：多余轴已忽略。')
      parsed.pairs = parsed.pairs.slice(0, UI_SCENE_AXIS_MAX)
    }
    for (const pair of parsed.pairs) {
      // 轴名不能叫 default；值可以显式写 default（= 基础区域，与隐含默认同义，场景栏不另起一项）。
      if (pair.axis === UI_SCENE_DEFAULT) {
        addIssue('BAD_VARIANT', 'warning', '「default」是保留字：不能作为 data-vs-variant 的轴名。')
      }
      if (pair.axis === UI_SCENE_DEFAULT || pair.value === UI_SCENE_DEFAULT) continue
      registerValue(pair.axis, pair.value, parsed.pairs.length === 1 ? variantLabel : '')
    }
    const ownOverlay = uiSceneAttrInTagOf(tag.attrs, UI_SCENE_OVERLAY_ATTR).trim()
    let ownOverlayId = ''
    if (ownOverlay !== '') {
      if (tag.tag !== 'dialog') {
        addIssue('OVERLAY_NOT_DIALOG', 'error', 'data-vs-overlay 只能写在 <dialog> 上：「' + ownOverlay + '」不会打开。')
      } else {
        ownOverlayId = ownOverlay
        if (overlayIds.has(ownOverlay)) {
          addIssue('DUP_OVERLAY', 'error', '覆盖层 id 重复：' + ownOverlay + '（页面内唯一才能打开）。')
        } else {
          overlayIds.add(ownOverlay)
          const all = uiSceneDismissOf(uiSceneAttrInTagOf(tag.attrs, UI_SCENE_DISMISS_ATTR))
          overlays.push({
            id: ownOverlay,
            title: uiSceneOverlayTitleOf(source, tag.attrs, ownOverlay),
            scrim: all.includes('scrim'),
            esc: all.includes('esc'),
          })
        }
      }
    }
    const opens = uiSceneAttrInTagOf(tag.attrs, UI_SCENE_OPENS_ATTR).trim()
    if (opens !== '') {
      if (dialogDepth > 0 || (ownOverlayId !== '' && stack.some((entry) => entry.tag === 'dialog'))) {
        addIssue('NESTED_OVERLAY', 'warning', '覆盖层里又写了 data-vs-opens：v1 只支持一层覆盖层，这一项不会打开。')
      } else {
        opensTargets.push(opens)
      }
    }
    const vsId = uiSceneAttrInTagOf(tag.attrs, 'data-vs-id').trim()
    if (vsId !== '') {
      const nearestVariant = frame !== null ? frame.variantRaw : ''
      const nearestLabel = frame !== null ? frame.variantLabel : ''
      const nearestOverlay = frame !== null ? frame.overlayId : ''
      const ownVariant = variantRaw !== '' ? variantRaw : nearestVariant
      const ownLabel = variantRaw !== '' ? variantLabel : nearestLabel
      const sceneOverlay = ownOverlayId !== '' ? ownOverlayId : nearestOverlay
      targets[vsId] = {
        variant: ownVariant,
        label: ownLabel,
        overlay: sceneOverlay,
        opens: '',
      }
    }
    // 记录触发关系（只对带 data-vs-id 的触发元素有意义；没有 id 也没法在选中卡里给按钮）。
    if (opens !== '' && vsId !== '' && targets[vsId] !== undefined && !(dialogDepth > 0)) {
      targets[vsId] = { ...targets[vsId], opens }
    }
    if (UI_SCENE_VOID_TAGS.includes(tag.tag) || selfClosing) return
    stack.push({
      tag: tag.tag,
      variantRaw: variantRaw !== '' ? variantRaw : (frame !== null ? frame.variantRaw : ''),
      variantLabel: variantRaw !== '' ? variantLabel : (frame !== null ? frame.variantLabel : ''),
      overlayId: ownOverlayId !== '' ? ownOverlayId : (frame !== null ? frame.overlayId : ''),
    })
    if (tag.tag === 'dialog') dialogDepth += 1
  })

  // 触发关系校验：data-vs-opens 必须指向本页存在的覆盖层（不阻断页面）。
  for (const opensId of opensTargets) {
    if (overlayIds.has(opensId)) continue
    addIssue('ORPHAN_OPENS', 'warning', 'data-vs-opens="' + opensId + '" 指向不存在的覆盖层：这一项不会打开。')
  }

  const axes = axisOrder.map((axis) => axisMap[axis])
  return {
    axes,
    overlays,
    targets,
    issues,
    hasScene: axes.length > 0 || overlays.length > 0,
  }
}

/** 页面场景问题码（ui-html 的页面问题列表直接并进去；不阻断保存）。 */
function uiSceneIssuesOf(html) {
  return uiSceneOf(html).issues
}

/**
 * 「这个元素在当前场景里显不显示」：元素自己的 data-vs-variant 每一对都要与当前场景一致。
 * 没有属性 = 显示；场景缺某轴 = 该轴取 default。
 * @param {unknown} rawVariant
 * @param {{ axes?: Record<string, string> } | null | undefined} scene
 * @returns {boolean}
 */
function uiSceneMatchesOf(rawVariant, scene) {
  const parsed = uiScenePairsOf(rawVariant)
  if (parsed.pairs.length === 0) return true
  const axes = uiIsObject(scene) && uiIsObject(scene.axes) ? scene.axes : {}
  return parsed.pairs.every((pair) => (uiAsString(axes[pair.axis]) || UI_SCENE_DEFAULT) === pair.value)
}

/** DOM / 纯对象版本：当前场景下这个元素该不该隐藏（true = 隐藏）。 */
function uiSceneHiddenOf(node, scene) {
  const raw = uiSceneVariantRawOf(node)
  if (raw === '') return false
  return !uiSceneMatchesOf(raw, scene)
}

/** 初始场景 = 所有轴 default、不打开覆盖层。 */
function uiSceneDefaultOf(info) {
  const axes = {}
  const list = uiIsObject(info) && Array.isArray(info.axes) ? info.axes : []
  for (const entry of list) {
    if (uiIsObject(entry) && uiAsString(entry.axis) !== '') axes[uiAsString(entry.axis)] = UI_SCENE_DEFAULT
  }
  return { axes, overlay: '' }
}

/**
 * 把「内存里的场景」归一到页面当前声明：未知轴 / 未知值 / 已不存在的覆盖层一律丢弃（不猜）。
 * @param {unknown} scene
 * @param {ReturnType<typeof uiSceneOf>} info
 * @returns {{ axes: Record<string, string>, overlay: string }}
 */
function uiSceneNormalizeOf(scene, info) {
  const record = uiIsObject(scene) ? scene : {}
  const source = uiIsObject(record.axes) ? record.axes : {}
  const axes = {}
  const list = uiIsObject(info) && Array.isArray(info.axes) ? info.axes : []
  const overlays = uiIsObject(info) && Array.isArray(info.overlays) ? info.overlays : []
  for (const entry of list) {
    const axis = uiAsString(entry.axis)
    if (axis === '') continue
    const requested = uiAsString(source[axis])
    const known = Array.isArray(entry.values) && entry.values.some((value) => uiAsString(value.value) === requested)
    axes[axis] = known ? requested : UI_SCENE_DEFAULT
  }
  const overlayValue = uiAsString(record.overlay)
  const overlay = overlays.some((entry) => uiAsString(entry.id) === overlayValue) ? overlayValue : ''
  return { axes, overlay }
}

/** 场景可比较的键（effect 依赖 / 探针断言用；轴按字母排序，避免键序漂移）。 */
function uiSceneKeyOf(scene) {
  const record = uiIsObject(scene) ? scene : {}
  const axes = uiIsObject(record.axes) ? record.axes : {}
  const parts = Object.keys(axes).sort().map((axis) => axis + '=' + uiAsString(axes[axis]))
  return parts.join('|') + '|overlay=' + uiAsString(record.overlay)
}

/** 场景是否等于「默认 + 屏幕」（没有任何切换）。 */
function uiSceneIsDefaultOf(scene) {
  const record = uiIsObject(scene) ? scene : {}
  const axes = uiIsObject(record.axes) ? record.axes : {}
  if (uiAsString(record.overlay) !== '') return false
  return Object.keys(axes).every((axis) => uiAsString(axes[axis]) === UI_SCENE_DEFAULT)
}

/** 轴值在场景栏里的显示名：声明的 label → 值原文；default → 默认。 */
function uiSceneValueLabelOf(info, axis, value) {
  const id = uiAsString(value)
  if (id === UI_SCENE_DEFAULT) return '默认'
  const list = uiIsObject(info) && Array.isArray(info.axes) ? info.axes : []
  const entry = list.find((item) => uiAsString(item.axis) === uiAsString(axis))
  const found = entry !== undefined && Array.isArray(entry.values)
    ? entry.values.find((item) => uiAsString(item.value) === id)
    : undefined
  const label = found === undefined ? '' : uiAsString(found.label)
  return label === '' ? id : label
}

/**
 * 场景摘要（页态头的面包屑 / 发送给会话的文本用）：变体取非默认值的中文名，覆盖层取标题。
 * @param {ReturnType<typeof uiSceneOf>} info
 * @param {{ axes?: Record<string, string>, overlay?: string } | null | undefined} scene
 * @returns {{ label: string, overlayTitle: string }}
 */
function uiSceneSummaryOf(info, scene) {
  const record = uiIsObject(scene) ? scene : {}
  const axes = uiIsObject(record.axes) ? record.axes : {}
  const parts = []
  const list = uiIsObject(info) && Array.isArray(info.axes) ? info.axes : []
  for (const entry of list) {
    const axis = uiAsString(entry.axis)
    const value = uiAsString(axes[axis]) || UI_SCENE_DEFAULT
    if (value === UI_SCENE_DEFAULT) continue
    parts.push(uiSceneValueLabelOf(info, axis, value))
  }
  const overlay = uiSceneOverlayOf(info, record.overlay)
  return {
    label: parts.length === 0 ? '默认' : parts.join(' · '),
    overlayTitle: overlay === null ? '' : uiAsString(overlay.title),
  }
}

/** 覆盖层声明（按 id；没有 = null）。 */
function uiSceneOverlayOf(info, id) {
  const target = uiAsString(id)
  const list = uiIsObject(info) && Array.isArray(info.overlays) ? info.overlays : []
  if (target === '') return null
  return list.find((entry) => uiAsString(entry.id) === target) ?? null
}

/**
 * 某个 data-vs-id 的所在场景（标注面板「所在场景」徽标 / 一键切过去用）。
 * @returns {{ variant: string, overlay: string, label: string, overlayTitle: string }}
 */
function uiSceneTargetSceneOf(info, vsId) {
  const record = uiIsObject(info) && uiIsObject(info.targets) ? info.targets : {}
  const target = record[uiAsString(vsId)]
  if (target === undefined) return { variant: '', overlay: '', label: '', overlayTitle: '' }
  const overlay = uiAsString(target.overlay)
  const overlayEntry = uiSceneOverlayOf(info, overlay)
  const parts = []
  for (const pair of uiScenePairsOf(target.variant).pairs) {
    parts.push(uiSceneValueLabelOf(info, pair.axis, pair.value))
  }
  if (overlay !== '') parts.push('覆盖层：' + (overlayEntry === null ? overlay : uiAsString(overlayEntry.title)))
  return {
    variant: uiAsString(target.variant),
    overlay,
    label: parts.join(' · '),
    overlayTitle: overlayEntry === null ? overlay : uiAsString(overlayEntry.title),
  }
}

/** 「跳到这个元素所在的场景」：返回归一后的场景（元素不在页面里 → null）。 */
function uiSceneForTargetOf(info, vsId) {
  const record = uiIsObject(info) && uiIsObject(info.targets) ? info.targets : {}
  const target = record[uiAsString(vsId)]
  if (target === undefined) return null
  const scene = uiSceneDefaultOf(info)
  for (const pair of uiScenePairsOf(target.variant).pairs) {
    scene.axes[pair.axis] = pair.value
  }
  scene.overlay = uiAsString(target.overlay)
  return uiSceneNormalizeOf(scene, info)
}

/**
 * 当前场景下这个 id 是否可见（元素树 / 选中是否保留用）：
 *  - 未在页面声明里出现 → true（未知不主动清，避免清单 / 页面短暂不同步时把选中打掉）；
 *  - 覆盖层里的元素：只有该覆盖层打开时可见；
 *  - 屏幕里的元素：覆盖层打开时不可见（树只显示覆盖层）；
 *  - 其余按 data-vs-variant 匹配。
 */
function uiSceneVisibleOf(info, vsId, scene) {
  const record = uiIsObject(info) && uiIsObject(info.targets) ? info.targets : {}
  const target = record[uiAsString(vsId)]
  if (target === undefined) return true
  const overlay = uiAsString(scene?.overlay)
  const targetOverlay = uiAsString(target.overlay)
  if (targetOverlay !== '') return overlay === targetOverlay
  if (overlay !== '') return false
  return uiSceneMatchesOf(uiAsString(target.variant), scene)
}

/** 选中卡 / 场景栏：这个元素声明了要打开哪个覆盖层（没有 / 指向不存在 = null）。 */
function uiSceneOpensTargetOf(info, vsId) {
  const record = uiIsObject(info) && uiIsObject(info.targets) ? info.targets : {}
  const target = record[uiAsString(vsId)]
  const opens = target === undefined ? '' : uiAsString(target.opens)
  if (opens === '') return null
  const overlay = uiSceneOverlayOf(info, opens)
  return overlay === null ? { id: opens, title: opens, exists: false } : { id: opens, title: uiAsString(overlay.title), exists: true }
}

/** 场景栏用的轴标题（state / layout / view 有中国话；其它轴原样显示）。 */
function uiSceneAxisLabelOf(axis) {
  const id = uiAsString(axis)
  if (id === 'state') return '状态'
  if (id === 'layout') return '布局'
  if (id === 'view') return '视图'
  return id
}

/** 场景根上的运行时属性（页面 CSS 可选用；不写也不影响切换）。 */
function uiSceneRootAttrsOf(scene) {
  const record = uiIsObject(scene) ? scene : {}
  const axes = uiIsObject(record.axes) ? record.axes : {}
  const attrs = {}
  for (const axis of Object.keys(axes)) {
    if (!/^[a-z0-9-]+$/.test(axis)) continue
    attrs[UI_SCENE_ROOT_ATTR_PREFIX + axis] = uiAsString(axes[axis]) || UI_SCENE_DEFAULT
  }
  const overlay = uiAsString(record.overlay)
  if (overlay !== '') attrs[UI_SCENE_ROOT_ATTR_PREFIX + 'overlay'] = overlay
  return attrs
}
