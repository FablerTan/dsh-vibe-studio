/**
 * dsh-vibe-studio — client Model：跨页跳转（R-94 / 提案 0093）
 *
 * 这里只做纯判定（目标在不在清单里、访问栈怎么压、这一下能不能跳），不碰 React / DOM / HTTP。
 *
 * 跳转 = 用既有读面换一页读（`GET /sketches/item`），**从不写盘**（INV-5）；
 * 不执行 `<script>`、不跟随 `<a href>`——脚本级交互预览仍留二期（提案 0093 §2.2）。
 */

/** 访问栈上限（只在内存里记最近 20 页；超了丢最老的）。 */
const UI_NAV_STACK_LIMIT = 20

/** 节点上的 data-vs-nav（DOM 走 getAttribute；纯对象读 attrs；都没有 = 空串）。 */
function uiNavOf(node) {
  if (node === null || node === undefined) return ''
  if (typeof node.getAttribute === 'function') return uiAsString(node.getAttribute('data-vs-nav'))
  return uiAsString(node.attrs?.['data-vs-nav'])
}

/**
 * 目标页：在清单里 → `{ id, title, exists: true }`；不在 / 非法 id → `exists: false`（标题回退 id）。
 * 清单是画布唯一知道的页面事实：磁盘上没有这一页就打不开，也不去猜。
 */
function uiNavTargetOf(pages, navId) {
  const id = uiAsString(navId)
  const missing = { id, title: id, exists: false }
  if (!isUiKebab(id)) return missing
  const list = Array.isArray(pages) ? pages : []
  const entry = list.find((page) => uiAsString(page?.id) === id)
  if (entry === undefined) return missing
  const title = uiAsString(entry.title)
  return { id, title: title === '' ? id : title, exists: true }
}

/** 压访问栈：丢掉空串，顶部重复不重复压，超过上限丢最老的（返回新数组）。 */
function uiNavStackPush(stack, id) {
  const next = (Array.isArray(stack) ? stack : [])
    .map((entry) => uiAsString(entry))
    .filter((entry) => entry !== '')
  const target = uiAsString(id)
  if (target === '' || next[next.length - 1] === target) return next
  next.push(target)
  return next.length > UI_NAV_STACK_LIMIT ? next.slice(next.length - UI_NAV_STACK_LIMIT) : next
}

/** 栈顶（上一页）的 id；空栈 / 全是空串 → 空串。 */
function uiNavStackTopOf(stack) {
  const list = Array.isArray(stack) ? stack : []
  for (let index = list.length - 1; index >= 0; index -= 1) {
    const id = uiAsString(list[index])
    if (id !== '') return id
  }
  return ''
}

/**
 * 这一下能不能跳（纯判定，文案由 View 按码给）：
 * NO_TARGET 元素没写 / 写了非法 id；SELF 目标就是当前页（静默忽略）；
 * LOADING 清单或页面还在载入；MISSING 目标页不在清单里；DIRTY 有未保存旁注；OK 放行。
 */
function uiNavGuardOf(input) {
  const record = uiIsObject(input) ? input : {}
  const target = uiAsString(record.target)
  if (target === '' || !isUiKebab(target)) return { ok: false, code: 'NO_TARGET' }
  if (record.same === true || uiAsString(record.current) === target) return { ok: false, code: 'SELF' }
  if (record.loading === true) return { ok: false, code: 'LOADING' }
  if (record.exists !== true) return { ok: false, code: 'MISSING' }
  if (record.dirty === true) return { ok: false, code: 'DIRTY' }
  return { ok: true, code: 'OK' }
}

/** 上一页的标题（栈顶 id → 清单 titles；空栈 / 缺标题回退 id）。 */
function uiNavPreviousTitleOf(stack, pageTitles) {
  const id = uiNavStackTopOf(stack)
  if (id === '') return ''
  const map = uiIsObject(pageTitles) ? pageTitles : {}
  const title = uiAsString(map[id])
  return title === '' ? id : title
}
