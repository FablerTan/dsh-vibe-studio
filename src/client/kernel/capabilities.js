/**
 * dsh-vibe-studio — client kernel：能力导航注册表
 *
 * 工作台只有一个面板外壳，能力把自己的导航元数据注册进来：id（与 host 能力 id 同名）、
 * label（导航按钮文案）、order（升序）、home（点导航后落到的页面）、pages（本能力拥有的页面 id）。
 * 壳按 listCapabilities() 渲染导航、按 capabilityOfPage() 给当前页找归属，加能力不再改壳的 if/else。
 *
 * 纯内存表：不碰 React / DOM / 网络；校验失败 / 重复 id 只忽略（首个生效），绝不抛到 boot（INV-3）。
 */

/** 能力 id 必须是小写 kebab-case（与 host 能力注册表同一口径）。 */
const CAPABILITY_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/

/** @type {Map<string, { id: string, label: string, order: number, panel: string, home: string, pages: string[] }>} */
const CLIENT_CAPABILITIES = new Map()

/**
 * 校验并归一化一份能力导航描述。
 * @param {any} input
 * @returns {{ id: string, label: string, order: number, panel: string, home: string, pages: string[] } | null}
 */
function normalizeCapability(input) {
  const record = asRecord(input)
  if (record === undefined) return null
  const id = asString(record.id).trim()
  const label = asString(record.label).trim()
  const home = asString(record.home).trim()
  const order = typeof record.order === 'number' && Number.isFinite(record.order) ? record.order : 100
  // 面板归属：缺省 = 工作台（保持旧能力注册向后兼容）；值域与能力 id 同一口径。
  const rawPanel = asString(record.panel).trim()
  const panel = rawPanel === '' ? PANEL_KEY : rawPanel
  const pages = []
  for (const page of Array.isArray(record.pages) ? record.pages : []) {
    const pageId = asString(page).trim()
    if (pageId !== '' && !pages.includes(pageId)) pages.push(pageId)
  }
  if (!CAPABILITY_ID_PATTERN.test(id)) return null
  if (!CAPABILITY_ID_PATTERN.test(panel)) return null
  if (label === '' || home === '' || pages.length === 0) return null
  if (!pages.includes(home)) return null
  return { id, label, order, panel, home, pages }
}

/**
 * 注册一个能力的导航元数据（纯内存；幂等由「重复 id 保留首个」保证）。
 * @param {{ id: string, label: string, order?: number, home: string, pages: string[] }} input
 * @returns {boolean} 是否真的注册成功
 */
function registerCapability(input) {
  const descriptor = normalizeCapability(input)
  if (descriptor === null) return false
  if (CLIENT_CAPABILITIES.has(descriptor.id)) return false
  CLIENT_CAPABILITIES.set(descriptor.id, descriptor)
  return true
}

/** 全部能力，按 order 升序（同 order 按 id 稳定排序）。 */
function listCapabilities() {
  return [...CLIENT_CAPABILITIES.values()].sort((left, right) => {
    if (left.order !== right.order) return left.order - right.order
    return left.id.localeCompare(right.id)
  })
}

/**
 * 某个面板拥有的能力（按 order 排序）。
 * 工作台 / 任务面板各自只挂自己的能力；单能力面板不渲染能力导航。
 * @param {string} panelKey
 * @returns {Array<{ id: string, label: string, order: number, panel: string, home: string, pages: string[] }>}
 */
function capabilitiesForPanel(panelKey) {
  const key = asString(panelKey)
  if (key === '') return []
  return listCapabilities().filter((capability) => capability.panel === key)
}

/** 当前页属于哪个能力（找不到返回 null，壳据此不点亮任何导航）。 */
function capabilityOfPage(pageId) {
  const id = asString(pageId)
  if (id === '') return null
  for (const capability of CLIENT_CAPABILITIES.values()) {
    if (capability.pages.includes(id)) return capability
  }
  return null
}
