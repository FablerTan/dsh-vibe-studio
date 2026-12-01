/**
 * dsh-vibe-studio — 界面页面 + 旁注存储（host Model 层，R-59 / 提案 0055 路径 A）
 *
 * 项目内存储域：`<项目根>/.vibe-studio/sketch/`（沿用既有目录，旧 `ui-sketch/*.json` 不读不删）：
 *   <kebab>.html                 真源：AI / 用户写的单文件 HTML，插件**只读**
 *   <kebab>.annotations.json    旁注：用户在面板里写的提示词 / 占位，**只有用户点保存时写**
 *   <kebab>.notes.json          设计说明（R-99 / 提案 0098）：AI / 用户写的只读说明，插件只读渲染
 *   <kebab>.size.json           页面像素尺寸（R-101 / 提案 0100）：插件只在用户点应用 / 恢复默认时写
 *
 * 纪律：
 *  - **只存不解释语义**：host 只看 envelope（HTML 里有没有 <html、旁注 format / page / items 形状）
 *    与体积 / 条数上限；元素树、规范问题、悬空判定都在 client（INV-1 的 host 半边）。
 *  - 读面（列表 / 单页 / 旁注）**零写入**：缺目录 = 空清单，绝不 mkdir、不刷新 mtime。
 *  - 写面只在用户点「保存」后发生（INV-5 例外：`.annotations.json` 与 `.size.json`）：
 *    `.html` / `index.json` / notes 永不写；目录 / 目标文件是符号链接一律拒绝；临时文件 + rename 原子写。
 *  - 删除是 R-76（v0.60.0）新增的**第二个收窄例外**：用户两次点击后，删 `<id>.html` 与同名旁注，
 *    带 `htmlDigest` 乐观并发校验（清单变了就 SKETCH_STALE），不递归、不跟随符号链接。
 *  - 两个 digest 是并发协议：`baseHtmlDigest` 对不上 → SKETCH_STALE（页面被 AI 改过）；
 *    `baseAnnotationsDigest` 对不上 → SKETCH_ANNOTATIONS_STALE（旁注被别的窗口 / AI 改过）。
 *  - 可预期失败一律 modelError(code, message)；message 面向用户、不含宿主绝对路径。
 */
import { createHash } from 'node:crypto'
import { stat } from 'node:fs/promises'
import { join } from 'node:path'
import { modelError } from '../../../kernel/errors.js'
import { assertAbsolutePath } from '../../../kernel/paths.js'

/** 项目内数据目录（与 status.json / modules.json / mcp.json 同层）。 */
export const SKETCH_DIR = '.vibe-studio'

/** 页面子目录（唯一允许写入的项目内路径，INV-5 例外）。 */
export const SKETCH_SUBDIR = 'sketch'

/** 页面真源扩展名（旧 `ui-sketch/*.json` 不参与清单）。 */
export const PAGE_EXT = '.html'

/** 旁注文件后缀（与页面同名，git diff 可读）。 */
export const ANNOTATIONS_EXT = '.annotations.json'

/** 设计说明文件后缀（R-99 / 提案 0098；只读，插件永不写）。 */
export const NOTES_EXT = '.notes.json'

/** 页面尺寸文件后缀（R-101 / 提案 0100；插件只在用户点应用 / 恢复默认时写）。 */
export const SIZE_EXT = '.size.json'

/** 项目级目录清单（R-92：AI / 用户写，插件只读；只描述父子，不描述页面内容）。 */
export const INDEX_FILE = 'index.json'

/** 目录清单契约标识（与 client `model/page-tree.js` 同值）。 */
export const INDEX_FORMAT = 'ui-html-index/v1'

/** 目录清单上限（字节）：只放 parents / statuses 映射，正常远小于此值。 */
export const MAX_INDEX_BYTES = 64 * 1024

/**
 * 页面状态枚举（R-93 / 提案 0092）：与 client constants 同值（探针断言），只描述单页与前端的关系。
 * 没有键 = 未标注；不把 'unset' 写进 index.json。
 */
export const PAGE_STATUS_VALUES = ['aligned', 'upgrade', 'new', 'draft', 'obsolete']

/** 旁注契约标识（与 client 的 model/ui-html.js 同值；只升一侧 = 每次保存都 400）。 */
export const ANNOTATIONS_FORMAT = 'ui-html-annotations/v1'

/** 单页 HTML 上限（字节）。 */
export const MAX_HTML_BYTES = 512 * 1024

/** 旁注文件上限（字节）。 */
export const MAX_ANNOTATIONS_BYTES = 256 * 1024

/** 设计说明文件上限（字节）。 */
export const MAX_NOTES_BYTES = 64 * 1024

/** 设计说明块数 / 单块标题 / 单块正文 / 摘要长度上限。 */
export const MAX_NOTE_BLOCKS = 50
export const MAX_NOTE_HEADING_LENGTH = 120
export const MAX_NOTE_BODY_LENGTH = 8000
export const MAX_NOTE_SUMMARY_LENGTH = 300

/** 设计说明契约标识（与 client 的 model/ui-html.js 同值）。 */
export const NOTES_FORMAT = 'ui-html-notes/v1'

/** 页面尺寸契约标识（与 client constants 同值；只升一侧 = 每次保存都 400）。 */
export const SIZE_FORMAT = 'ui-html-size/v1'

/** 尺寸文件上限（字节）：只放 format / page / width / height。 */
export const MAX_SIZE_BYTES = 4 * 1024

/** 尺寸范围（与 client UI_LAYOUT 同值；探针断言；越界拒绝而不是静默改写）。 */
export const SIZE_MIN_WIDTH = 280
export const SIZE_MAX_WIDTH = 1920
export const SIZE_MIN_HEIGHT = 240
export const SIZE_MAX_HEIGHT = 1440

/** 项目内页面份数上限。 */
export const MAX_PAGES = 50

/** 单页旁注条数上限。 */
export const MAX_ANNOTATIONS = 500

/** 页面 / 旁注 id 契约：小写 kebab-case，防路径穿越（不接受 `/`、`..`），最长 64。 */
export const PAGE_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/

/** id 长度上限（含）。 */
export const MAX_ID_LENGTH = 64

/** 单条提示词长度上限（字符）。 */
export const MAX_PROMPT_LENGTH = 2000

/** 插入占位的序号上限（防异常大的 index）。 */
export const MAX_INSERT_INDEX = 100000

const KINDS = ['prompt', 'insert']
const STATUSES = ['open', 'done']

export function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function isEnoent(error) {
  return error !== null && typeof error === 'object' && error.code === 'ENOENT'
}

export function isKebab(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= MAX_ID_LENGTH && PAGE_ID_PATTERN.test(value)
}

/** 文件字节的 sha256（hex）：读侧 = 磁盘字节，写侧 = 写入字节，同一份实现（INV-1）。 */
export function digestOf(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

/** 页面目录绝对路径。 */
export function sketchDirOf(projectRoot) {
  return join(projectRoot, SKETCH_DIR, SKETCH_SUBDIR)
}

/** 页面文件绝对路径（id 再校验一次，防越界路径）。 */
export function pagePathOf(projectRoot, id) {
  return join(sketchDirOf(projectRoot), assertPageId(id) + PAGE_EXT)
}

/** 旁注文件绝对路径。 */
export function annotationsPathOf(projectRoot, id) {
  return join(sketchDirOf(projectRoot), assertPageId(id) + ANNOTATIONS_EXT)
}

/** 设计说明文件绝对路径。 */
export function notesPathOf(projectRoot, id) {
  return join(sketchDirOf(projectRoot), assertPageId(id) + NOTES_EXT)
}

/** 页面尺寸文件绝对路径。 */
export function sizePathOf(projectRoot, id) {
  return join(sketchDirOf(projectRoot), assertPageId(id) + SIZE_EXT)
}

/** 目录清单绝对路径（固定文件名，不接受外部路径）。 */
export function indexPathOf(projectRoot) {
  return join(sketchDirOf(projectRoot), INDEX_FILE)
}

/**
 * id 入参校验（INVALID_INPUT：请求参数形状问题，不是文档契约问题）。
 * @param {unknown} value
 * @returns {string}
 */
export function assertPageId(value) {
  const id = typeof value === 'string' ? value : ''
  if (id === '') throw modelError('INVALID_INPUT', '缺少页面 id。')
  if (!isKebab(id)) {
    throw modelError('INVALID_INPUT', '页面 id 必须是小写 kebab-case（小写字母 / 数字 / 短横线，最长 64）。')
  }
  return id
}

/**
 * projectPath 校验：绝对路径、存在且是目录（码与文案对齐既有 projects 口径）。
 * @param {unknown} value
 * @returns {Promise<string>}
 */
export async function assertProjectRoot(value) {
  const target = assertAbsolutePath(value, 'projectPath')
  let info
  try {
    info = await stat(target)
  } catch {
    throw modelError('NOT_FOUND', '目标目录不存在。')
  }
  if (!info.isDirectory()) throw modelError('NOT_A_PROJECT', '目标不是目录。')
  return target
}

/**
 * HTML 的 envelope 检查（不解析元素语义）：非空文本 + 含 `<html`。
 * @param {unknown} text
 * @returns {{ ok: true } | { ok: false, message: string }}
 */
export function inspectReadableHtml(text) {
  if (typeof text !== 'string' || text.trim() === '') {
    return { ok: false, message: '页面文件是空的。' }
  }
  if (!/<html[\s>]/i.test(text)) {
    return { ok: false, message: '页面不是 HTML 文档（缺少 <html> 根元素）。' }
  }
  return { ok: true }
}

/** 从 HTML 文本取标题（`<title>` 内容；没有则空串，由调用方回退文件名）。 */
export function titleOfHtml(text) {
  const match = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(typeof text === 'string' ? text : '')
  if (match === null) return ''
  return match[1].replace(/\s+/g, ' ').trim().slice(0, 200)
}

/**
 * 页面比例声明的上限（宽 / 高各自的最大整数）。
 * 与 client `model/ui-html.js` 的 `UI_RATIO_MAX` 同值：清单里的比例读数与画布头必须说同一件事（INV-1）。
 */
export const RATIO_MAX = 64

/**
 * 页面比例声明（画布标注 a-7 / R-95 读面延伸）：读 `<html data-vs-ratio="16:9">`，给主页列表一行读出这一页的形状。
 *
 * 只认 `<html>` 上的属性（body 上写了不算，整页形状不是某一块的）。语义与 client 的
 * `uiPageRatioOf` 完全一致：`auto` / 缺省 / 空串 = 未声明（declared=false）；写错 = declared 但 ratio=0，
 * 调用方按未声明渲染，画布打开时另给非阻断问题码 `BAD_RATIO`。
 *
 * @param {string} text HTML 文本
 * @returns {{ declared: boolean, ratio: number, raw: string }} ratio = 宽 / 高（16:9 → 1.78）
 */
export function ratioOfHtml(text) {
  const source = typeof text === 'string' ? text : ''
  const tag = /<html\b([^>]*)>/i.exec(source)
  if (tag === null) return { declared: false, ratio: 0, raw: '' }
  const attr = /\bdata-vs-ratio\s*=\s*("([^"]*)"|'([^']*)')/i.exec(tag[1])
  if (attr === null) return { declared: false, ratio: 0, raw: '' }
  const raw = (attr[2] !== undefined ? attr[2] : attr[3]).trim()
  if (raw === '' || raw.toLowerCase() === 'auto') return { declared: false, ratio: 0, raw }
  const match = /^(\d{1,2})\s*:\s*(\d{1,2})$/.exec(raw)
  if (match === null) return { declared: true, ratio: 0, raw }
  const width = Number(match[1])
  const height = Number(match[2])
  if (!(width >= 1 && width <= RATIO_MAX) || !(height >= 1 && height <= RATIO_MAX)) {
    return { declared: true, ratio: 0, raw }
  }
  return { declared: true, ratio: width / height, raw }
}

/** 从标签属性串里取一个属性值（单 / 双引号；没有 = 空串）。 */
function attributeOfTag(attrs, name) {
  const pattern = new RegExp('(?:^|\\s)' + name + '\\s*=\\s*("([^"]*)"|\'([^\']*)\')', 'i')
  const match = pattern.exec(typeof attrs === 'string' ? attrs : '')
  if (match === null) return ''
  return match[2] !== undefined ? match[2] : match[3]
}

/**
 * 页面场景计数（R-100 / 提案 0099）：只数「不同变体取值」与「覆盖层 id」，给主页卡片一行读数。
 *
 * 与 client `model/scene.js` 的口径一致但**不做完整校验**（那是画布的职责，INV-1）：
 * 这里只认 `轴=值` token、跳过 default、只数 `<dialog data-vs-overlay>`；坏 HTML 由调用方给 0。
 * 不新增路由、不改 `index.json`（D79 的 parents 只读不变）。
 *
 * @param {string} text HTML 文本
 * @returns {{ variants: number, overlays: number }}
 */
export function sceneOfHtml(text) {
  const source = typeof text === 'string' ? text : ''
  const pattern = /<([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g
  const variants = new Set()
  const overlays = new Set()
  let match
  while ((match = pattern.exec(source)) !== null) {
    const attrs = match[2]
    const variant = attributeOfTag(attrs, 'data-vs-variant').trim()
    for (const token of variant === '' ? [] : variant.split(/\s+/)) {
      const pair = /^([a-z0-9][a-z0-9-]{0,63})=([a-z0-9][a-z0-9-]{0,63})$/.exec(token)
      if (pair === null) continue
      if (pair[1] === 'default' || pair[2] === 'default') continue
      variants.add(pair[1] + '=' + pair[2])
    }
    const overlay = attributeOfTag(attrs, 'data-vs-overlay').trim()
    if (overlay !== '' && match[1].toLowerCase() === 'dialog') overlays.add(overlay)
  }
  return { variants: variants.size, overlays: overlays.size }
}

/**
 * 旁注单条的归一化 + 校验。
 * @param {unknown} raw
 * @param {number} index 用于报错定位（第几条）
 * @returns {Record<string, any>}
 */
export function normalizeAnnotation(raw, index) {
  const where = '第 ' + String(index + 1) + ' 条旁注'
  if (!isRecord(raw)) throw modelError('SKETCH_INVALID', where + '不是对象。')
  if (!isKebab(raw.id)) throw modelError('SKETCH_INVALID', where + '缺少合法 id（小写 kebab-case）。')
  const kind = typeof raw.kind === 'string' ? raw.kind : ''
  if (!KINDS.includes(kind)) throw modelError('SKETCH_INVALID', where + '的 kind 必须是 prompt / insert。')
  const status = typeof raw.status === 'string' ? raw.status : ''
  if (!STATUSES.includes(status)) throw modelError('SKETCH_INVALID', where + '的 status 必须是 open / done。')
  const prompt = typeof raw.prompt === 'string' ? raw.prompt : ''
  if (prompt.length > MAX_PROMPT_LENGTH) {
    throw modelError('SKETCH_INVALID', where + '的提示词超过上限（' + String(MAX_PROMPT_LENGTH) + ' 字符）。')
  }
  const createdAt = typeof raw.createdAt === 'string' ? raw.createdAt : ''
  if (kind === 'prompt') {
    if (!isKebab(raw.target)) throw modelError('SKETCH_INVALID', where + '缺少 target（要标注的 data-vs-id）。')
    return { id: raw.id, kind, target: raw.target, prompt, status, createdAt }
  }
  if (!isKebab(raw.parent)) throw modelError('SKETCH_INVALID', where + '缺少 parent（要插入到哪个 data-vs-id 下）。')
  const indexValue = Number.isInteger(raw.index) ? raw.index : -1
  if (indexValue < 0 || indexValue > MAX_INSERT_INDEX) {
    throw modelError('SKETCH_INVALID', where + '的 index 必须是 0..' + String(MAX_INSERT_INDEX) + ' 的整数。')
  }
  if (!isKebab(raw.component)) throw modelError('SKETCH_INVALID', where + '缺少 component（组件库 id）。')
  return { id: raw.id, kind, parent: raw.parent, index: indexValue, component: raw.component, prompt, status, createdAt }
}

/**
 * 旁注文档的 envelope 校验 + 归一化序列化（**不校验元素是否存在**——那是 client 的悬空判定）。
 * 顺序即契约：对象 → format → page → items → 条数 → 逐条 → 体积。
 * @param {string} id 已校验的页面 id
 * @param {unknown} annotations 请求里的旁注文档
 * @param {string} baseHtmlDigest 已校验 = 磁盘页面摘要
 * @returns {{ text: string, document: Record<string, any> }}
 */
export function serializeSavableAnnotations(id, annotations, baseHtmlDigest) {
  if (!isRecord(annotations)) throw modelError('SKETCH_INVALID', 'annotations 必须是 JSON 对象。')
  if (annotations.format !== ANNOTATIONS_FORMAT) {
    throw modelError('SKETCH_INVALID', '旁注 format 必须是 ' + ANNOTATIONS_FORMAT + '。')
  }
  if (annotations.page !== id) {
    throw modelError('SKETCH_INVALID', '旁注 page 必须与页面 id 一致。')
  }
  if (!Array.isArray(annotations.items)) {
    throw modelError('SKETCH_INVALID', '旁注 items 必须是数组。')
  }
  if (annotations.items.length > MAX_ANNOTATIONS) {
    throw modelError('SKETCH_TOO_LARGE', '旁注条数超过上限（' + String(MAX_ANNOTATIONS) + ' 条）；请先清理不用的标注。')
  }
  const items = annotations.items.map((item, index) => normalizeAnnotation(item, index))
  const seen = new Set()
  for (const item of items) {
    if (seen.has(item.id)) throw modelError('SKETCH_INVALID', '旁注 id 重复：' + item.id + '。')
    seen.add(item.id)
  }
  const document = {
    format: ANNOTATIONS_FORMAT,
    page: id,
    baseHtmlDigest,
    updatedAt: new Date().toISOString(),
    items,
  }
  const text = JSON.stringify(document, null, 2) + '\n'
  if (Buffer.byteLength(text, 'utf8') > MAX_ANNOTATIONS_BYTES) {
    throw modelError('SKETCH_TOO_LARGE', '旁注文件超过上限（256 KB）；请精简提示词。')
  }
  return { text, document }
}

