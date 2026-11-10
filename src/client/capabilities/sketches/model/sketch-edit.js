/**
 * dsh-vibe-studio — sketches 能力 Model：文档编辑操作（唯一写入路径）
 *
 * 所有编辑都收敛成「改意图字段」的纯函数：深拷贝一份文档、改这一份、返回 `{ document, patch }`。
 * patch 只含意图（op + 目标 + 顺序 / 档位 / 字段名），**不含任何坐标 / 像素字段**；
 * ViewModel 把 patch 压进撤销栈，探针据此断言「拖拽只产生意图」。
 *
 * 允许的写入（提案 0037 §8.2）：
 *   - 同容器重排：children 数组下标变化；
 *   - 换容器：改父元素（不允许把节点拖进自己的子树、不允许拖到非容器 role 上）；
 *   - 尺寸档位：layout.size（xs/sm/md/lg/xl/fit/grow）；
 *   - 对齐：layout.align（start/center/end/between）；
 *   - 语义字段：label / hint / emphasis / selected / role / data / states / actions。
 * 纯函数：不碰 React / DOM / 网络。
 */

/** 可以作为容器接收子元素的 role（其余 role 的 children 不参与渲染，禁止落子）。 */
const SKETCH_CONTAINER_ROLES = new Set([
  'frame', 'sidebar', 'main', 'header', 'footer', 'toolbar', 'section',
  'menu', 'nav', 'tabs', 'form', 'cards', 'card',
])

/** 角色是否允许 children。 */
function sketchCanContain(role) {
  return SKETCH_CONTAINER_ROLES.has(role)
}

/** 按 id 取画面。 */
function sketchScreenOf(doc, screenId) {
  if (!doc || !Array.isArray(doc.screens)) return null
  return doc.screens.find((screen) => screen && screen.id === screenId) || null
}

/** 深拷贝 + 突变：所有编辑的唯一入口（保证历史快照不被原地改）。 */
function editSketchDoc(doc, mutate) {
  const next = cloneSketchDoc(doc)
  mutate(next)
  return next
}

/** 某画面里是否存在该元素。 */
function sketchHasElement(doc, screenId, elId) {
  const screen = sketchScreenOf(doc, screenId)
  if (!screen || !screen.root) return false
  return findElementById(screen.root, elId) !== null
}

/**
 * 把一个元素移到目标容器的指定下标（同容器重排 / 换父共用；只留一组落点逻辑）。
 * @returns {{ document: object, patch: object | null, reason: string }}
 */
function moveSketchNode(doc, input) {
  const settings = isSketchObject(input) ? input : {}
  const screenId = String(settings.screenId || '')
  const elId = String(settings.elId || '')
  const hostElId = String(settings.hostElId || '')
  const index = Number.isInteger(settings.index) ? settings.index : 0
  const screen = sketchScreenOf(doc, screenId)
  if (!screen || !screen.root) return { document: doc, patch: null, reason: 'SCREEN_NOT_FOUND' }
  if (elId === hostElId) return { document: doc, patch: null, reason: 'DROP_ON_SELF' }
  const from = findParentOf(screen.root, elId)
  const el = findElementById(screen.root, elId)
  if (!from || !el) return { document: doc, patch: null, reason: 'ELEMENT_NOT_FOUND' }
  const hostEl = hostElId === '' || hostElId === screen.root.id ? screen.root : findElementById(screen.root, hostElId)
  if (!hostEl) return { document: doc, patch: null, reason: 'HOST_NOT_FOUND' }
  if (!sketchCanContain(hostEl.role)) return { document: doc, patch: null, reason: 'HOST_NOT_CONTAINER' }
  // 不允许把节点拖进自己的子树（否则整棵子树从文档里消失）。
  if (hostEl.id === el.id || findElementById(el, hostEl.id) !== null) {
    return { document: doc, patch: null, reason: 'DROP_INTO_SELF' }
  }
  const document = editSketchDoc(doc, (draft) => {
    const draftScreen = sketchScreenOf(draft, screenId)
    const draftFrom = findParentOf(draftScreen.root, elId)
    const draftEl = findElementById(draftScreen.root, elId)
    const draftHost = hostElId === '' || hostElId === draftScreen.root.id
      ? draftScreen.root
      : findElementById(draftScreen.root, hostElId)
    draftHost.children = Array.isArray(draftHost.children) ? draftHost.children : []
    draftFrom.parent.children.splice(draftFrom.index, 1)
    // 同容器内：删掉原位置后，目标下标要按删前位置修正。
    let at = index
    if (draftFrom.parent === draftHost && draftFrom.index < index) at -= 1
    at = Math.max(0, Math.min(at, draftHost.children.length))
    draftHost.children.splice(at, 0, draftEl)
  })
  return {
    document,
    patch: { op: 'move', screenId, elId, hostElId: hostEl.id === screen.root.id ? '' : hostEl.id, index },
    reason: '',
  }
}

/**
 * 往容器里插入一个新元素（组件库拖入 / 点选新增）。
 * @returns {{ document: object, patch: object | null, element: object | null, reason: string }}
 */
function insertSketchNode(doc, input) {
  const settings = isSketchObject(input) ? input : {}
  const screenId = String(settings.screenId || '')
  const hostElId = String(settings.hostElId || '')
  const role = String(settings.role || '')
  const index = Number.isInteger(settings.index) ? settings.index : 0
  const screen = sketchScreenOf(doc, screenId)
  if (!screen || !screen.root) return { document: doc, patch: null, element: null, reason: 'SCREEN_NOT_FOUND' }
  if (!SKETCH_ROLE_SET.has(role)) return { document: doc, patch: null, element: null, reason: 'ROLE_NOT_ALLOWED' }
  const hostEl = hostElId === '' || hostElId === screen.root.id ? screen.root : findElementById(screen.root, hostElId)
  if (!hostEl) return { document: doc, patch: null, element: null, reason: 'HOST_NOT_FOUND' }
  if (!sketchCanContain(hostEl.role)) return { document: doc, patch: null, element: null, reason: 'HOST_NOT_CONTAINER' }
  const id = uniqueElementId(screen, role)
  const element = defaultElement(role, id)
  const document = editSketchDoc(doc, (draft) => {
    const draftScreen = sketchScreenOf(draft, screenId)
    const draftHost = hostElId === '' || hostElId === draftScreen.root.id
      ? draftScreen.root
      : findElementById(draftScreen.root, hostElId)
    draftHost.children = Array.isArray(draftHost.children) ? draftHost.children : []
    const at = Math.max(0, Math.min(index, draftHost.children.length))
    draftHost.children.splice(at, 0, element)
  })
  return {
    document,
    patch: { op: 'insert', screenId, elId: id, role, hostElId: hostEl.id === screen.root.id ? '' : hostEl.id, index },
    element,
    reason: '',
  }
}

/** 删除元素（画面 root 不可删）。 */
function removeSketchNode(doc, input) {
  const settings = isSketchObject(input) ? input : {}
  const screenId = String(settings.screenId || '')
  const elId = String(settings.elId || '')
  const screen = sketchScreenOf(doc, screenId)
  if (!screen || !screen.root) return { document: doc, patch: null, reason: 'SCREEN_NOT_FOUND' }
  const from = findParentOf(screen.root, elId)
  if (!from) return { document: doc, patch: null, reason: 'ELEMENT_NOT_FOUND' }
  const document = editSketchDoc(doc, (draft) => {
    const draftScreen = sketchScreenOf(draft, screenId)
    const draftFrom = findParentOf(draftScreen.root, elId)
    draftFrom.parent.children.splice(draftFrom.index, 1)
  })
  return { document, patch: { op: 'remove', screenId, elId }, reason: '' }
}

/**
 * 批量改元素字段（右栏 inspector 的唯一写入口）。
 * fields 只允许语义字段：label / hint / emphasis / selected / role / data / states / actions / layout。
 * @returns {{ document: object, patch: object | null, reason: string }}
 */
function setSketchNodeFields(doc, input) {
  const settings = isSketchObject(input) ? input : {}
  const screenId = String(settings.screenId || '')
  const elId = String(settings.elId || '')
  const fields = isSketchObject(settings.fields) ? settings.fields : {}
  const names = Object.keys(fields)
  if (names.length === 0) return { document: doc, patch: null, reason: 'NO_FIELDS' }
  const screen = sketchScreenOf(doc, screenId)
  if (!screen || !screen.root) return { document: doc, patch: null, reason: 'SCREEN_NOT_FOUND' }
  if (!findElementById(screen.root, elId)) return { document: doc, patch: null, reason: 'ELEMENT_NOT_FOUND' }
  const document = editSketchDoc(doc, (draft) => {
    const draftScreen = sketchScreenOf(draft, screenId)
    const el = findElementById(draftScreen.root, elId)
    for (const name of names) {
      const value = fields[name]
      if (value === undefined) delete el[name]
      else el[name] = JSON.parse(JSON.stringify(value))
    }
  })
  return { document, patch: { op: 'set', screenId, elId, fields: names }, reason: '' }
}

/** 改尺寸档位（拖右边缘松手后的唯一落库形态）。 */
function setSketchSizeTier(doc, input) {
  const settings = isSketchObject(input) ? input : {}
  const screenId = String(settings.screenId || '')
  const elId = String(settings.elId || '')
  const size = String(settings.size || '')
  if (!SKETCH_SIZES.includes(size)) return { document: doc, patch: null, reason: 'SIZE_NOT_ALLOWED' }
  const screen = sketchScreenOf(doc, screenId)
  if (!screen || !screen.root) return { document: doc, patch: null, reason: 'SCREEN_NOT_FOUND' }
  const el = findElementById(screen.root, elId)
  if (!el) return { document: doc, patch: null, reason: 'ELEMENT_NOT_FOUND' }
  const document = editSketchDoc(doc, (draft) => {
    const target = findElementById(sketchScreenOf(draft, screenId).root, elId)
    target.layout = isSketchObject(target.layout) ? target.layout : {}
    target.layout.size = size
  })
  return { document, patch: { op: 'size', screenId, elId, size }, reason: '' }
}

/** 改对齐（主轴）：右栏下拉 / 后续拖拽吸附共用。 */
function setSketchAlign(doc, input) {
  const settings = isSketchObject(input) ? input : {}
  const screenId = String(settings.screenId || '')
  const elId = String(settings.elId || '')
  const align = String(settings.align || '')
  if (!SKETCH_ALIGNS.includes(align)) return { document: doc, patch: null, reason: 'ALIGN_NOT_ALLOWED' }
  const screen = sketchScreenOf(doc, screenId)
  if (!screen || !screen.root) return { document: doc, patch: null, reason: 'SCREEN_NOT_FOUND' }
  const el = findElementById(screen.root, elId)
  if (!el) return { document: doc, patch: null, reason: 'ELEMENT_NOT_FOUND' }
  const document = editSketchDoc(doc, (draft) => {
    const target = findElementById(sketchScreenOf(draft, screenId).root, elId)
    target.layout = isSketchObject(target.layout) ? target.layout : {}
    target.layout.align = align
  })
  return { document, patch: { op: 'align', screenId, elId, align }, reason: '' }
}

/** 改元素 id（kebab 校验由调用方给提示，这里只拒绝非法值）。 */
function renameSketchNode(doc, input) {
  const settings = isSketchObject(input) ? input : {}
  const screenId = String(settings.screenId || '')
  const elId = String(settings.elId || '')
  const nextId = String(settings.nextId || '').trim()
  if (!isSketchKebab(nextId)) return { document: doc, patch: null, reason: 'ID_NOT_KEBAB' }
  const screen = sketchScreenOf(doc, screenId)
  if (!screen || !screen.root) return { document: doc, patch: null, reason: 'SCREEN_NOT_FOUND' }
  if (!findElementById(screen.root, elId)) return { document: doc, patch: null, reason: 'ELEMENT_NOT_FOUND' }
  if (nextId !== elId && findElementById(screen.root, nextId)) return { document: doc, patch: null, reason: 'ID_TAKEN' }
  const document = editSketchDoc(doc, (draft) => {
    findElementById(sketchScreenOf(draft, screenId).root, elId).id = nextId
  })
  return { document, patch: { op: 'rename', screenId, elId, nextId }, reason: '' }
}

/**
 * 改画面字段（title / intent / size / anchor / placement / target / state / applyTo）。
 * type 不在可改范围内（改类型等于换一种画面，删了重建更清楚）。
 */
function setSketchScreenFields(doc, input) {
  const settings = isSketchObject(input) ? input : {}
  const screenId = String(settings.screenId || '')
  const fields = isSketchObject(settings.fields) ? settings.fields : {}
  const names = Object.keys(fields)
  if (names.length === 0) return { document: doc, patch: null, reason: 'NO_FIELDS' }
  const screen = sketchScreenOf(doc, screenId)
  if (!screen) return { document: doc, patch: null, reason: 'SCREEN_NOT_FOUND' }
  const document = editSketchDoc(doc, (draft) => {
    const target = sketchScreenOf(draft, screenId)
    for (const name of names) {
      if (name === 'type') continue
      const value = fields[name]
      if (value === undefined) delete target[name]
      else target[name] = JSON.parse(JSON.stringify(value))
    }
  })
  return { document, patch: { op: 'screen', screenId, fields: names.filter((name) => name !== 'type') }, reason: '' }
}

/** 新增画面（停在列表末尾；不自动改 entry）。 */
function addSketchScreen(doc, input) {
  const settings = isSketchObject(input) ? input : {}
  const type = String(settings.type || 'window')
  if (!SKETCH_SCREEN_TYPES.includes(type)) return { document: doc, patch: null, screen: null, reason: 'TYPE_NOT_ALLOWED' }
  const title = String(settings.title || '').trim() || '新画面'
  const base = type === 'state' ? 'screen-state' : 'screen'
  const existing = new Set((Array.isArray(doc.screens) ? doc.screens : []).map((screen) => screen.id))
  let n = 1
  let id = base + '-' + String(n)
  while (existing.has(id)) {
    n += 1
    id = base + '-' + String(n)
  }
  const screen = {
    id,
    type,
    title,
    size: type === 'modal' ? 'sm' : type === 'popover' ? 'fit' : 'md',
    intent: '',
  }
  if (type === 'state') {
    screen.target = String(settings.target || doc.entry || '')
    screen.state = 'empty'
    screen.applyTo = []
  } else {
    screen.root = { id: 'root', role: 'frame', label: '', hint: '画面根容器：子元素按纵向排列' }
    if (type === 'popover') {
      screen.anchor = ''
      screen.placement = 'bottom-start'
    }
  }
  const document = editSketchDoc(doc, (draft) => {
    draft.screens.push(screen)
  })
  return { document, patch: { op: 'add-screen', screenId: id, type }, screen, reason: '' }
}

/** 删除画面（至少保留一个；删掉 entry 时回落到第一个画面）。 */
function removeSketchScreen(doc, screenId) {
  const screens = Array.isArray(doc.screens) ? doc.screens : []
  if (screens.length <= 1) return { document: doc, patch: null, reason: 'LAST_SCREEN' }
  const at = screens.findIndex((screen) => screen && screen.id === screenId)
  if (at < 0) return { document: doc, patch: null, reason: 'SCREEN_NOT_FOUND' }
  const document = editSketchDoc(doc, (draft) => {
    draft.screens.splice(at, 1)
    if (draft.entry === screenId) draft.entry = draft.screens[0].id
  })
  return { document, patch: { op: 'remove-screen', screenId }, reason: '' }
}

/** 改 entry 画面。 */
function setSketchEntry(doc, screenId) {
  if (!sketchScreenOf(doc, screenId)) return { document: doc, patch: null, reason: 'SCREEN_NOT_FOUND' }
  const document = editSketchDoc(doc, (draft) => {
    draft.entry = screenId
  })
  return { document, patch: { op: 'entry', screenId }, reason: '' }
}

/** 改顶层风格锚点（title / style.density / radius / accent / reference）。 */
function setSketchMeta(doc, fields) {
  const patchFields = isSketchObject(fields) ? fields : {}
  const names = Object.keys(patchFields)
  if (names.length === 0) return { document: doc, patch: null, reason: 'NO_FIELDS' }
  const document = editSketchDoc(doc, (draft) => {
    for (const name of names) {
      const value = patchFields[name]
      if (name === 'accent' || name === 'density' || name === 'radius' || name === 'reference') {
        draft.style = isSketchObject(draft.style) ? draft.style : {}
        if (value === undefined) delete draft.style[name]
        else draft.style[name] = JSON.parse(JSON.stringify(value))
        continue
      }
      if (value === undefined) delete draft[name]
      else draft[name] = JSON.parse(JSON.stringify(value))
    }
  })
  return { document, patch: { op: 'meta', fields: names }, reason: '' }
}
