/**
 * dsh-vibe-studio — sketches 能力 Model：ui-html 规范 / 旁注模型 / 元素树投影（client，R-59 / 提案 0055）
 *
 * 这是「HTML 页面 + 旁注」的唯一实现源（INV-1）：规范问题判定、预览加固、元素树投影、
 * 旁注增删改与悬空判定都只在这里；View / ViewModel / 技能 / 文档只调它、只作投影。
 *
 * 本文件不碰 React、不碰真实 DOM：元素树投影接收「DOM 形状的对象」
 * （`{ tagName, children, textContent, getAttribute }` 或探针里的等价纯对象），
 * 所以可以在 Node 探针里直接断言，不需要 jsdom。
 */

/** 页面规范标识（文档 / 技能 / 探针用它称呼契约；HTML 文件本身不带 format 字段）。 */
const UI_HTML_FORMAT = 'ui-html/v1'

/**
 * 预览前注入的最严 CSP（**标注运行时**，与 DSH 自带 HTML 预览同口径：不跑脚本、不联网、不嵌套 frame）。
 * 演示运行时用下面的 `UI_PREVIEW_CSP_DEMO`：只把 script-src 从 'none' 放开成内联，其余一字不改。
 */
const UI_PREVIEW_CSP = [
  "default-src 'none'",
  "script-src 'none'",
  "style-src 'unsafe-inline'",
  'img-src data:',
  'font-src data:',
  'media-src data:',
  "connect-src 'none'",
  "frame-src 'none'",
  "form-action 'none'",
  "base-uri 'none'",
].join('; ')

/**
 * 演示运行时的 CSP（R-98 / 提案 0097）：页面自己的内联脚本 / 样式与 `data:` 图放行，
 * 联网（connect-src）/ 表单提交 / 嵌套 frame / `<base>` 仍然全禁；没有 `unsafe-eval`，
 * 所以 eval / new Function 也跑不了。页面脚本只能改自己的 DOM。
 */
const UI_PREVIEW_CSP_DEMO = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  'img-src data:',
  'font-src data:',
  "media-src 'none'",
  "connect-src 'none'",
  "frame-src 'none'",
  "form-action 'none'",
  "base-uri 'none'",
].join('; ')

/** 元素树里跳过的标签（不可标注、也不该出现在树里）。 */
const UI_TREE_SKIP_TAGS = ['script', 'style', 'link', 'meta', 'title', 'head', 'base', 'noscript']

/** 预览里需要移除的标签（纵深防御；CSP 之外再清一遍）。 */
const UI_PREVIEW_FORBID_TAGS = ['script', 'base']

/** 演示运行时只清 `<base>`：脚本要留着给页面自己跑（CSP 已把联网 / 表单全禁）。 */
const UI_PREVIEW_FORBID_TAGS_DEMO = ['base']

/**
 * 运行时归一（R-98）：只认 `'demo'`，其余（缺省 / 坏值）一律按**标注运行时**——
 * 老调用点不传这个参数时行为与 v0.90.2 完全一致，不需要逐个改。
 * @param {unknown} runtime
 * @returns {'annotate' | 'demo'}
 */
function uiRuntimeOf(runtime) {
  return uiAsString(runtime) === UI_RUNTIME_DEMO ? UI_RUNTIME_DEMO : UI_RUNTIME_ANNOTATE
}

/**
 * `iframe` 的 sandbox 值（R-98；纯函数，探针直接断言）。
 *
 * 两种运行时**互斥**，这是整个方案的安全边界：
 *  - 标注 = `allow-same-origin`（不给 allow-scripts）：父页面读得到 contentDocument，页面脚本跑不了；
 *  - 演示 = `allow-scripts`（不给 allow-same-origin）：脚本真跑，但帧是不透明源，读不到父页面也读不到自己以外的 DOM。
 * @param {unknown} runtime
 * @returns {string}
 */
function uiPreviewSandboxOf(runtime) {
  return uiRuntimeOf(runtime) === UI_RUNTIME_DEMO ? 'allow-scripts' : 'allow-same-origin'
}

function uiAsString(value) {
  return typeof value === 'string' ? value : ''
}

function uiIsObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** 小写 kebab-case（与服务端 PAGE_ID_PATTERN 同值；用于页面 id / data-vs-id / 旁注 id）。 */
const UI_KEBAB_PATTERN = /^[a-z0-9][a-z0-9-]*$/

function isUiKebab(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 64 && UI_KEBAB_PATTERN.test(value)
}

/** 页面标题：`<title>` 内容；缺失回退空串（由 View 回退文件名）。 */
function uiPageTitleOf(html) {
  const match = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(uiAsString(html))
  if (match === null) return ''
  return match[1].replace(/\s+/g, ' ').trim().slice(0, 200)
}

/**
 * 标记文本（R-102 / 提案 0101）：剥掉 HTML 注释与 `<script>` / `<style>` 的**内容**（标签本身留着）。
 *
 * 只给「按文本找属性」的调用方用：CSS 里的 `[data-vs-id="x"]`、脚本里的字符串、注释掉的旧元素
 * 都不是页面里的元素，不能被算成 `data-vs-id` 声明——否则一边误报重复，一边让悬空判定失效。
 * 纯字符串处理、不抛错：坏输入按空串 / 原样降级（INV-3）。
 * @param {unknown} html
 * @returns {string}
 */
function uiMarkupSourceOf(html) {
  return uiAsString(html)
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
}

/**
 * 页面里声明的全部 data-vs-id（含重复项，调用方据此报重复 / 算悬空）。
 * 只认标签 / 属性区里的声明：`<style>` / `<script>` 内容与 HTML 注释不计（R-102 / 提案 0101）。
 */
function uiElementIdsOf(html) {
  const source = uiMarkupSourceOf(html)
  const ids = []
  const pattern = /data-vs-id\s*=\s*("([^"]*)"|'([^']*)')/gi
  let match
  while ((match = pattern.exec(source)) !== null) {
    ids.push(uiAsString(match[2] !== undefined ? match[2] : match[3]))
  }
  return ids
}

/**
 * 设计说明归一化（R-99 / 提案 0098）：纯函数，坏形状降级为 null（不抛）。
 * 说明是给画布只读渲染的旁路数据：不进入页面 DOM、不参与元素树 / 悬空判定。
 * @param {unknown} raw
 * @returns {{ format: string, page: string, summary: string, blocks: Array<{id: string, heading: string, body: string}>, baseHtmlDigest: string, stale: boolean } | null}
 */
function uiNormalizeNotes(raw) {
  if (!uiIsObject(raw)) return null
  if (uiAsString(raw.format) !== UI_NOTES_FORMAT) return null
  const blocks = []
  for (const item of Array.isArray(raw.blocks) ? raw.blocks : []) {
    if (!uiIsObject(item)) continue
    const heading = uiAsString(item.heading)
    const body = uiAsString(item.body)
    if (heading.trim() === '' && body.trim() === '') continue
    blocks.push({ id: uiAsString(item.id), heading, body })
  }
  return {
    format: UI_NOTES_FORMAT,
    page: uiAsString(raw.page),
    summary: uiAsString(raw.summary),
    blocks,
    baseHtmlDigest: uiAsString(raw.baseHtmlDigest),
    stale: raw.stale === true,
  }
}

/** 说明块数（页态头 chip / 面板头用）。 */
function uiNotesCountOf(notes) {
  return uiIsObject(notes) && Array.isArray(notes.blocks) ? notes.blocks.length : 0
}

/** 说明是否与当前页面版本脱节：有 baseHtmlDigest 且与页面摘要不一致。 */
function uiNotesStaleOf(notes, pageDigest) {
  if (!uiIsObject(notes)) return false
  const base = uiAsString(notes.baseHtmlDigest)
  const digest = uiAsString(pageDigest)
  return base !== '' && digest !== '' && base !== digest
}
/** 页面比例声明的上限（宽 / 高各自的最大整数；防 999:1 这种把页面压成一条线）。 */
const UI_RATIO_MAX = 64

/**
 * 页面比例声明（R-95 / 提案 0094）：`<html data-vs-ratio="16:9">`。
 *
 * 只认 `<html>` 上的属性（body 上写了不算——页面壳的形状是整页的，不是某一块的）。
 * `auto` / 缺省 / 空串 = **未声明**（declared=false），画布回落到量测口径；写错 = declared 但 ratio=0，
 * 调用方按未声明渲染并给一条非阻断问题码（`BAD_RATIO`）。
 *
 * @param {string} html
 * @returns {{ declared: boolean, ratio: number, raw: string }} ratio = 宽 / 高（16:9 → 1.78）
 */
function uiPageRatioOf(html) {
  const tag = /<html\b([^>]*)>/i.exec(uiAsString(html))
  if (tag === null) return { declared: false, ratio: 0, raw: '' }
  const attr = /\bdata-vs-ratio\s*=\s*("([^"]*)"|'([^']*)')/i.exec(tag[1])
  if (attr === null) return { declared: false, ratio: 0, raw: '' }
  const raw = uiAsString(attr[2] !== undefined ? attr[2] : attr[3]).trim()
  if (raw === '' || raw.toLowerCase() === 'auto') return { declared: false, ratio: 0, raw }
  const match = /^(\d{1,2})\s*:\s*(\d{1,2})$/.exec(raw)
  if (match === null) return { declared: true, ratio: 0, raw }
  const width = Number(match[1])
  const height = Number(match[2])
  if (!(width >= 1 && width <= UI_RATIO_MAX) || !(height >= 1 && height <= UI_RATIO_MAX)) {
    return { declared: true, ratio: 0, raw }
  }
  return { declared: true, ratio: width / height, raw }
}

/**
 * 页面规范问题（只读、非阻断）：错误级 = 会破坏预览 / 标注；警告级 = 规范建议。
 * @param {string} html
 * @returns {Array<{ code: string, level: 'error'|'warning', message: string }>}
 */
function uiPageProblemList(html) {
  const source = uiAsString(html)
  const problems = []
  const add = (code, level, message) => problems.push({ code, level, message })
  if (source.trim() === '') return [{ code: 'EMPTY', level: 'error', message: '页面文件是空的。' }]
  if (source.length > UI_LIMITS.htmlBytes) {
    add('TOO_LARGE', 'error', '页面超过单文件上限（512 KB）：拆成更小的页面。')
  }
  if (!/^\s*<!doctype\s+html/i.test(source)) add('NO_DOCTYPE', 'warning', '缺 <!doctype html>：浏览器会按怪异模式渲染。')
  if (!/<html[\s>]/i.test(source)) add('NO_HTML', 'error', '缺 <html> 根元素：这不是一份完整 HTML 页面。')
  if (!/<head[\s>]/i.test(source)) add('NO_HEAD', 'warning', '缺 <head>：样式与标题应放在这里。')
  if (uiPageTitleOf(source) === '') add('NO_TITLE', 'warning', '缺 <title>：清单里会回退显示文件名。')
  const ratio = uiPageRatioOf(source)
  if (ratio.declared && !(ratio.ratio > 0)) {
    add('BAD_RATIO', 'warning', 'data-vs-ratio 不是合法比例（用 16:9 这类「宽:高」，或 auto）：已按未声明处理。')
  }
  // R-98 起 <script> 不是错误（提案 0097）：演示运行时真执行，标注运行时剥离 + 提示。
  // 仍是"提示级"而不是静默：作者要清楚脚本只在演示态生效，标注面看到的是没有脚本的页面。
  if (/<script[\s>]/i.test(source)) {
    add('HAS_SCRIPT', 'warning', '页面里有 <script>：只在「演示」运行时执行；标注运行时（元素树 / 旁注）会剥离它，页面照常可标注。')
  }
  for (const tag of ['base', 'iframe', 'object', 'embed']) {
    if (new RegExp('<' + tag + '[\\s>]', 'i').test(source)) {
      add('HAS_' + tag.toUpperCase(), 'error', '页面里有 <' + tag + '>：预览会拦截，也不属于 ui-html/v1 规范。')
    }
  }
  if (/(?:src|href)\s*=\s*("|')\s*(?:https?:)?\/\//i.test(source)) {
    add('HAS_EXTERNAL', 'warning', '页面引用了外部资源（http / https）：预览不联网，图片请用 data: URI。')
  }
  if (/(?:src|href)\s*=\s*("|')\s*(?:\.{0,2}\/|[a-z0-9_-]+\.(?:css|js))/i.test(source) && !/(?:src|href)\s*=\s*("|')\s*data:/i.test(source)) {
    add('HAS_RELATIVE', 'warning', '页面引用了相对路径资源：预览只认内联样式与 data: URI。')
  }
  const ids = uiElementIdsOf(source)
  if (ids.length === 0) {
    add('NO_IDS', 'warning', '页面里没有任何 data-vs-id：所有元素都无法标注。')
  }
  const seen = new Set()
  const duplicated = new Set()
  for (const id of ids) {
    if (!isUiKebab(id)) {
      add('BAD_ID', 'error', 'data-vs-id 必须是小写 kebab-case：' + (id === '' ? '(空串)' : id) + '。')
      continue
    }
    if (seen.has(id)) duplicated.add(id)
    seen.add(id)
  }
  for (const id of duplicated) add('DUPLICATE_ID', 'error', 'data-vs-id 重复：' + id + '（全页唯一才能稳定标注）。')
  // 场景（R-100 / 提案 0099）：变体 / 覆盖层的写法问题也在页面问题列表里，级别由 scene.js 判定；
  // 坏场景不阻断页面读取 / 标注（页面仍按默认场景打开）。
  for (const issue of uiSceneIssuesOf(source)) add(issue.code, issue.level, issue.message)
  return problems
}

/**
 * 预览加固（不写盘）：按运行时决定「清哪些标签 + 注哪套 CSP」，在 <head> 里注入。
 * 用字符串处理而不是 DOMParser，是为了不重排 AI 写的 HTML、也便于 Node 探针直接断言。
 *
 *  - 标注运行时（缺省）：移除 `<script>` / `<base>` + `script-src 'none'`（v0.90.2 行为不变）；
 *  - 演示运行时：只清 `<base>`，脚本留给页面跑，CSP 换成 `script-src 'unsafe-inline'`（仍禁联网 / 表单 / frame）。
 * @param {string} html
 * @param {unknown} [runtime] 'annotate'（缺省）| 'demo'
 * @returns {string}
 */
function uiPreviewHtmlOf(html, runtime) {
  const demo = uiRuntimeOf(runtime) === UI_RUNTIME_DEMO
  const csp = demo ? UI_PREVIEW_CSP_DEMO : UI_PREVIEW_CSP
  if (demo) {
    // 演示：只清 <base>（页面脚本要留着跑；CSP 已经把联网 / 表单 / frame 关掉）。
  }
  let source = uiAsString(html)
  for (const tag of demo ? UI_PREVIEW_FORBID_TAGS_DEMO : UI_PREVIEW_FORBID_TAGS) {
    source = source.replace(new RegExp('<' + tag + '\\b[^>]*>[\\s\\S]*?<\\/' + tag + '\\s*>', 'gi'), '')
    source = source.replace(new RegExp('<' + tag + '\\b[^>]*\\/?>', 'gi'), '')
  }
  const meta = '<meta http-equiv="Content-Security-Policy" content="' + csp + '">'
  if (/<head[^>]*>/i.test(source)) return source.replace(/<head[^>]*>/i, (tag) => tag + meta)
  if (/<html[^>]*>/i.test(source)) return source.replace(/<html[^>]*>/i, (tag) => tag + '<head>' + meta + '</head>')
  return '<!doctype html><head>' + meta + '</head>' + source
}

/** 旁注 id 生成：`a-` + 现有最大编号 + 1（确定性，便于探针与 git diff）。 */
function uiNextAnnotationId(items) {
  const list = Array.isArray(items) ? items : []
  let max = 0
  for (const item of list) {
    const match = /^a-(\d+)$/.exec(uiAsString(item?.id))
    if (match !== null) max = Math.max(max, Number(match[1]))
  }
  return 'a-' + String(max + 1)
}

/** 旁注计数（清单 / 页头徽标用）。 */
function uiAnnotationCountsOf(items) {
  const list = Array.isArray(items) ? items : []
  let open = 0
  for (const item of list) {
    if (uiAsString(item?.status) === UI_STATUS_OPEN) open += 1
  }
  return { count: list.length, open }
}

/**
 * 悬空判定：target / parent 指向的 data-vs-id 已不在页面里。
 * 悬空条目不删除（保留原提示词，让用户决定重挂或删掉）。
 *
 * **只判 `open` 条目**（v0.61.2）：`done` 条目的目标消失多半是用户自己把元素删了
 * （删元素前先标完成是常规操作），再报「悬空 / 先问用户」只会让用户去重挂一条早就做完的标注。
 * @param {Array<Record<string, any>>} items
 * @param {Iterable<string>} ids 页面当前全部 data-vs-id（含合成 body）
 */
function uiDanglingItems(items, ids) {
  const known = new Set(ids)
  const list = Array.isArray(items) ? items : []
  return list.filter((item) => {
    if (uiAsString(item?.status) === UI_STATUS_DONE) return false
    const key = uiAsString(item?.kind) === UI_KIND_INSERT ? uiAsString(item?.parent) : uiAsString(item?.target)
    return key !== '' && !known.has(key)
  })
}

/**
 * 单页当前用于渲染 / 判定的 html（R-69 / 提案 0065）。
 *
 * 只看有没有 `page`，**不看 `status`**：重新载入 / 切页时 ViewModel 会把上一版 `page` 留在 `item` 里，
 * 这段时间继续用它渲染预览、算悬空 / 页面问题，否则空串会让预览闪白、所有标注瞬间「悬空」、
 * 页面问题变成「页面文件是空的」——每次刷新都先弹几条假横幅再收掉。
 * @param {{ page?: { html?: string } } | null | undefined} item
 * @returns {string}
 */
function uiPageHtmlOf(item) {
  const record = uiIsObject(item) ? item : null
  const page = record === null ? null : record.page
  return page === null || page === undefined ? '' : uiAsString(page.html)
}

/** 空旁注文档（首次打开没有文件时用）。 */
function uiEmptyAnnotations(pageId, htmlDigest) {
  return {
    format: UI_ANNOTATIONS_FORMAT,
    page: pageId,
    baseHtmlDigest: uiAsString(htmlDigest),
    updatedAt: '',
    items: [],
  }
}

/**
 * 旁注文档归一化（读面已由 host 校验；这里防手工改坏 / 旧字段，失败按空文档降级）。
 * @param {unknown} raw
 * @param {string} pageId
 * @param {string} htmlDigest
 */
function uiNormalizeAnnotations(raw, pageId, htmlDigest) {
  const record = uiIsObject(raw) ? raw : null
  const items = []
  if (record !== null && Array.isArray(record.items)) {
    for (const item of record.items) {
      if (!uiIsObject(item)) continue
      const id = uiAsString(item.id)
      const kind = uiAsString(item.kind)
      if (!isUiKebab(id)) continue
      if (kind !== UI_KIND_PROMPT && kind !== UI_KIND_INSERT) continue
      const status = uiAsString(item.status) === UI_STATUS_DONE ? UI_STATUS_DONE : UI_STATUS_OPEN
      const prompt = uiAsString(item.prompt).slice(0, UI_LIMITS.prompt)
      const createdAt = uiAsString(item.createdAt)
      if (kind === UI_KIND_INSERT) {
        const parent = uiAsString(item.parent)
        if (!isUiKebab(parent)) continue
        items.push({
          id,
          kind,
          parent,
          index: Number.isInteger(item.index) && item.index >= 0 ? item.index : 0,
          component: uiAsString(item.component),
          prompt,
          status,
          createdAt,
        })
        continue
      }
      const target = uiAsString(item.target)
      if (!isUiKebab(target)) continue
      items.push({ id, kind, target, prompt, status, createdAt })
    }
  }
  return {
    format: UI_ANNOTATIONS_FORMAT,
    page: pageId,
    baseHtmlDigest: uiAsString(record?.baseHtmlDigest) || uiAsString(htmlDigest),
    updatedAt: uiAsString(record?.updatedAt),
    items,
  }
}

/** 为某个元素写 / 更新提示词（同 target 的 prompt 条只有一条；没有就新增）。 */
function uiUpsertPrompt(items, target, prompt, nowIso) {
  const list = Array.isArray(items) ? items : []
  const text = uiAsString(prompt).slice(0, UI_LIMITS.prompt)
  const index = list.findIndex((item) => item.kind === UI_KIND_PROMPT && item.target === target)
  if (index >= 0) {
    const next = list.slice()
    next[index] = { ...next[index], prompt: text }
    if (text === '') next.splice(index, 1)
    return next
  }
  if (text === '') return list.slice()
  return list.concat([{
    id: uiNextAnnotationId(list),
    kind: UI_KIND_PROMPT,
    target,
    prompt: text,
    status: UI_STATUS_OPEN,
    createdAt: uiAsString(nowIso) || new Date().toISOString(),
  }])
}

/** 插入一条占位旁注（拖组件库 / 点组件时调用）。 */
function uiAddInsert(items, input, nowIso) {
  const list = Array.isArray(items) ? items : []
  const parent = uiAsString(input?.parent)
  const component = uiAsString(input?.component)
  if (!isUiKebab(parent) || component === '') return list.slice()
  const index = Number.isInteger(input?.index) && input.index >= 0 ? input.index : 0
  return list.concat([{
    id: uiNextAnnotationId(list),
    kind: UI_KIND_INSERT,
    parent,
    index,
    component,
    prompt: uiAsString(input?.prompt).slice(0, UI_LIMITS.prompt),
    status: UI_STATUS_OPEN,
    createdAt: uiAsString(nowIso) || new Date().toISOString(),
  }])
}

/** 改单条旁注的提示词（空串 = 删除该条）。 */
function uiSetPrompt(items, id, prompt) {
  const list = Array.isArray(items) ? items : []
  const text = uiAsString(prompt).slice(0, UI_LIMITS.prompt)
  if (text === '') return list.filter((item) => item.id !== id)
  return list.map((item) => (item.id === id ? { ...item, prompt: text } : item))
}

/** 改单条旁注状态（open ↔ done）。 */
function uiSetStatus(items, id, status) {
  const next = status === UI_STATUS_DONE ? UI_STATUS_DONE : UI_STATUS_OPEN
  return (Array.isArray(items) ? items : []).map((item) => (item.id === id ? { ...item, status: next } : item))
}

/** 删除单条旁注。 */
function uiRemoveItem(items, id) {
  return (Array.isArray(items) ? items : []).filter((item) => item.id !== id)
}

/** 组件名（未知 id 原样返回，不丢用户数据）。 */
function uiComponentLabelOf(id) {
  const found = UI_COMPONENT_LIST.find((component) => component.id === id)
  return found === undefined ? uiAsString(id) : found.label
}

/** 组件默认提示词。 */
function uiComponentPromptOf(id) {
  const found = UI_COMPONENT_LIST.find((component) => component.id === id)
  return found === undefined ? '' : found.prompt
}

/** 元素节点的标签名（DOM 元素 / 纯对象都认）。 */
function uiTagOf(node) {
  const tag = uiAsString(node?.tagName) || uiAsString(node?.nodeName)
  return tag.toLowerCase()
}

/** 元素节点的 data-vs-id（DOM 走 getAttribute；纯对象读 attrs）。 */
function uiVsIdOf(node) {
  if (node === null || node === undefined) return ''
  if (typeof node.getAttribute === 'function') {
    const value = node.getAttribute('data-vs-id')
    return uiAsString(value)
  }
  return uiAsString(node.attrs?.['data-vs-id'])
}

/** 元素节点的 class（DOM 是字符串；纯对象读 className）。 */
function uiClassOf(node) {
  const value = node?.className
  return typeof value === 'string' ? value.split(/\s+/).filter(Boolean).slice(0, 2).join('.') : ''
}

/** 元素节点直接文本（只取直接子文本，避免每行都重复父节点的整段文字）。 */
function uiDirectTextOf(node) {
  const value = node?.textContent
  if (typeof value === 'string') return value.replace(/\s+/g, ' ').trim().slice(0, 60)
  return ''
}

/** 元素子节点（跳过文本节点；DOM 的 children 已经是元素集合）。 */
function uiElementChildrenOf(node) {
  const raw = node?.children
  if (raw === null || raw === undefined) return []
  const list = Array.isArray(raw) ? raw : Array.from(raw)
  return list.filter((child) => child !== null && typeof child === 'object' && (child.nodeType === undefined || child.nodeType === 1))
}

/** 纯对象 / DOM 的递归子元素搜索（真实 DOM 优先 querySelectorAll，零依赖、不拼选择器）。 */
function uiFindDialogOf(root, overlayId) {
  const target = uiAsString(overlayId)
  if (target === '' || root === null || root === undefined) return null
  const fromList = (list) => {
    let found = null
    for (const node of Array.isArray(list) ? list : Array.from(list)) {
      if (found !== null) break
      if (uiTagOf(node) === 'dialog' && uiSceneAttrOf(node, 'data-vs-overlay') === target) return node
      found = uiFindDialogOf(node, target)
    }
    return found
  }
  if (typeof root.querySelectorAll === 'function') {
    const all = root.querySelectorAll('dialog[data-vs-overlay]')
    for (const node of Array.from(all)) {
      if (uiSceneAttrOf(node, 'data-vs-overlay') === target) return node
    }
    return null
  }
  return fromList(uiElementChildrenOf(root))
}

/**
 * 元素树投影：从 document.body（或等价纯对象）递归出可渲染的行。
 * 行里保留 `element` 引用（真实 DOM 时要按 vsId 反查 / 挂高亮），探针里就是纯对象。
 * body 没有 data-vs-id 时给合成 id `body`（占位插入的 parent 用它）。
 *
 * R-100 起按场景投影：`data-vs-variant` 不匹配当前场景的子树不进树；没打开的 <dialog> 不进树；
 * 打开覆盖层时树根 = 那个 dialog（树只显示「当前场景 + 当前覆盖层」，避免看不见的节点）。
 * @param {{ body?: any } | any} documentLike
 * @param {{ scene?: { axes?: Record<string, string>, overlay?: string } | null, overlay?: string }} [options]
 * @returns {{ rows: Array<Record<string, any>>, ids: string[] }}
 */
function uiBuildPageTree(documentLike, options) {
  const rows = []
  const ids = []
  const settings = uiIsObject(options) ? options : {}
  const scene = uiIsObject(settings.scene) ? settings.scene : null
  const openOverlay = uiAsString(settings.overlay) !== '' ? uiAsString(settings.overlay) : uiAsString(scene?.overlay)
  const body = documentLike?.body ?? documentLike
  if (body === null || body === undefined || typeof body !== 'object') return { rows, ids }
  const root = openOverlay === '' ? body : uiFindDialogOf(body, openOverlay)
  if (root === null) return { rows, ids }
  const walk = (node, depth, parentVsId, indexInParent, inheritedVariant, inheritedOverlay) => {
    const tag = uiTagOf(node)
    if (tag === '' || UI_TREE_SKIP_TAGS.includes(tag)) return
    // 场景隐藏区域不进树；未打开的覆盖层也不进树（它们仍在 HTML 里，旁注悬空判定另扫全文件）。
    if (uiSceneHiddenOf(node, scene)) return
    const ownOverlay = uiSceneAttrOf(node, 'data-vs-overlay')
    if (tag === 'dialog' && ownOverlay !== '' && ownOverlay !== openOverlay) return
    if (openOverlay === '' && tag === 'dialog' && ownOverlay !== '') return
    const variantRaw = uiSceneAttrOf(node, 'data-vs-variant') || inheritedVariant
    const overlayId = ownOverlay || inheritedOverlay
    const vsId = uiVsIdOf(node) || (depth === 0 && openOverlay === '' ? 'body' : '')
    const row = {
      key: parentVsId + '/' + String(indexInParent) + ':' + tag + (vsId === '' ? '' : '#' + vsId),
      tag,
      vsId,
      parentVsId,
      index: indexInParent,
      depth,
      className: uiClassOf(node),
      text: uiDirectTextOf(node),
      // 跨页记号（R-94）：DOM 上的 data-vs-nav，树行 / 选中卡据此显示「去哪儿」。
      nav: uiNavOf(node),
      // 所在场景（R-100）：最近的变体声明与覆盖层；标注面板徽标 / 探针用。
      scene: variantRaw,
      overlay: overlayId,
      element: node,
    }
    rows.push(row)
    if (vsId !== '') ids.push(vsId)
    const children = uiElementChildrenOf(node)
    for (let index = 0; index < children.length; index += 1) {
      walk(children[index], depth + 1, vsId, index, variantRaw, overlayId)
    }
  }
  walk(root, 0, '', 0, '', '')
  return { rows, ids }
}

/** 按 data-vs-id 找树行（body 合成 id 也认）。 */
function uiRowOfVsId(rows, vsId) {
  const target = uiAsString(vsId)
  for (const row of Array.isArray(rows) ? rows : []) {
    if (row.vsId === target) return row
  }
  return null
}

/**
 * 插入位置归一：父元素内第 index 个元素之前；越界按追加。
 * @param {Array<Record<string, any>>} rows
 * @param {string} parentVsId
 * @param {number} index
 * @returns {{ parent: string, index: number }}
 */
function uiInsertPositionOf(rows, parentVsId, index) {
  const parent = uiAsString(parentVsId)
  const children = (Array.isArray(rows) ? rows : []).filter((row) => row.parentVsId === parent)
  const max = children.length
  const value = Number.isInteger(index) && index >= 0 ? Math.min(index, max) : max
  return { parent, index: value }
}

/**
 * 聚焦范围（提案 0069 / R-73）：目标元素自身 + 全部后代的 `data-vs-id`。
 *
 * 判定优先用**活的 DOM 引用**（`row.element` + `contains`）：页面里的无 id 中间容器会让
 * `parentVsId` 链断掉（子元素的 parentVsId 变成 `''`），纯链式过滤会把仍在范围内的行误判成「范围外」。
 * 没有 DOM（探针里的纯对象）才退回链式过滤。
 *
 * @param {Array<Record<string, any>>} rows `uiBuildPageTree` 的行
 * @param {string} vsId 聚焦元素的 data-vs-id（`body` 也可，调用方负责不许聚焦 body）
 * @returns {string[]} 范围内的 id（不含空 id 的行）
 */
function uiSubtreeIdsOf(rows, vsId) {
  const list = Array.isArray(rows) ? rows : []
  const target = uiAsString(vsId)
  if (target === '') return []
  const root = uiRowOfVsId(list, target)
  if (root === null) return []
  const rootElement = root.element
  const canContain = rootElement !== null && rootElement !== undefined && typeof rootElement.contains === 'function'
  const out = [target]
  if (canContain) {
    for (const row of list) {
      if (row.vsId === '' || row === root) continue
      const element = row.element
      if (element !== null && element !== undefined && rootElement.contains(element)) out.push(row.vsId)
    }
    return out
  }
  // 没有 DOM 引用（探针 / 极端降级）：按 parentVsId 链往下走（范围里始终包含目标自己）。
  const queue = [target]
  while (queue.length > 0) {
    const current = queue.shift()
    for (const row of list) {
      if (row.parentVsId !== current) continue
      if (row.vsId === '') continue
      out.push(row.vsId)
      queue.push(row.vsId)
    }
  }
  return out
}
