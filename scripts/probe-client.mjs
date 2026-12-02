#!/usr/bin/env node
/**
 * dsh-vibe-studio — client 半身探针（零第三方依赖、不联网、不装真实 React）
 *
 * 先跑 scripts/build-client.mjs 的同一个函数确认产物与源码一致，再用假 window.__ModuleLoader__ /
 * 假 React / 假 slots 把 lib/client.js 拉起来，断言：
 *  1. 模块注册契约：id = 包名，导出 shape（name / inject / apply）；
 *  2. 座位注册：main(key) 与 sidebar.panellist(id) 两处 key/id 相等，order 是数字、label 是 thunk；
 *  3. 降级：缺 slots / 服务属性访问抛错时不抛异常（INV-3 永不 crash boot）；
 *  4. 数据契约：GET /projects 的信封解析、错误码、网络失败、坏 JSON；
 *  5. 归一化与空态判定；
 *  6. 计划预览 Model：文件树行、写入 / 跳过统计；
 *  7. 创建表单 Model：必填项、plan 入参、apply 入参（带摘要与 createdAt）；
 *  8. 任务 Model：状态归一化、增量日志上限、run / state / cancel 的请求形状；
 *  9. 视图函数：入口图标与面板组件；
 * 10. 探针开关不污染正常运行时；
 * 11. 渲染主页：卡片 / 按钮 / 空态 / 错误态，点「新建项目」进入创建子页；
 * 12. 渲染创建子页：填表 → 生成计划 → 计划预览 → 确认执行 → 完成 / 失败 / 取消；
 * 13. 渲染创建失败与取消；
 * 14. 纳管 Model：必填、apply 入参、GET /projects/item 详情读取；
 * 15. 渲染纳管子页：候选目录 → 差异预览（只读）→ 确认补齐 → 完成；
 * 16. 渲染纳管失败：计划不可用 / 计划过期（原样展示 host 文案 + 按 code 的提示）；
 * 17. 创建后在主页看到项目（R-15：完成提示 + 卡片「最近」标记）；
 * 18. 没配扫描目录时主页仍显示最近创建 / 纳管的项目（带说明，不落回空态）；
 * 19. 「插件」页配置入口（config.projectParent）；
 * 20. 会话交接（R-11）；
 * 21. 项目工作台（R-28，原 R-12 详情子页）：v0.19.1 起单页（无页内 tab）、只剩项目状态块（待办块已按
 *     用户要求移除，宿主仍返回 todos 但视图忽略；插件事实整块移入「设置」页，v0.19.2 起补齐差异也在那里）、
 *     状态库空 / 坏降级、技能补齐预填、刷新 / 转纳管、失败与计划不可用降级。
 * 22. 入口合并（R-20）：主页只剩「新建项目」，创建 / 纳管页头用模式切换互达；设置入口在项目详情动作区
 *     （v0.59.0 / R-75 起外壳不再挂左下角浮动按钮）。
 * 23. 能力导航与任务看板（R-22 / v0.16.0）：项目 / 任务导航切换、5 列分组、筛选、新建 / 移动 /
 *     冲突重拉 / 删除恢复、详情抽屉、错误码文案、model 纯函数与请求形状。
 * 24. 任务派单展示与交互（R-26 / v0.17.0）：页头 running/limit + 暂停、卡片「已派单」、
 *     抽屉会话 / 交给 DSH / 投递失败兜底、409 不重拉、未关联项目禁用、5s 轮询（可注入间隔）。
 * 25. 内容冲突提示与覆盖授权（R-31 / v0.24.0）：预览冲突区与行数（不可覆盖项 disabled）、
 *     默认不勾 / 全选切换、apply 入参 overwrite、未勾选不带字段、主按钮文案、设置弹层只读冲突提示。
 * 26. 项目 MCP 分配（R-34 / v0.26.0）：读面归一化 / 状态与草稿口径 / 保存请求形状 / 设置弹层「MCP」区块
 *     四种形态与勾选 / 保存 / 恢复不限制 / stale 与失败提示 / 页面注册表接线。
 * 27. 界面示意图（R-40 / v0.32.0 原语 + 变体 + 布局意图；R-41 / v0.33.0 画面插槽）：契约 / 校验 / 压缩树 /
 *     编辑 / 投影 / 撤销 / 差异 / HTTP / 清单 / 编辑器 / 选中 / 预览 / 横幅 / 拖动 / 帮助；插槽另有注册表 /
 *     校验（悬空 / 浮层 / switch 缺 into）/ 可达性 / 内嵌只读渲染与占位降级 / 预览切换 / 检查器。
 *      v0.37.0 / R-51（提案 0046）：示意图独立左栏入口——第三对座位 / 能力 panel / 面板装配（默认最近项目 /
 *      记住上次草图 / 打开切换器重读清单 / 下拉换项目）/ 未保存切换二次确认 / 跨面板草稿恢复 / 工作台无旧入口。
 *
 * 35. 配置会话（R-106 / 提案 0104）：读面归一（未配置 / 缺 cwd）、启动请求只发空体、
 *     按钮出现 / 禁用 / 声明坏不出现 + 点击后打开会话。
 * 36. 技能库页面（R-107 / 提案 0105）：归一 / 列表 / 文件树 / 保存 / 版本差异与恢复 /
 *     项目转链接 / 归属 / 种子导入 / 空态错误态 / 壳内「项目 / 技能」导航。
 *
 * 运行：node scripts/probe-client.mjs（已纳入 pnpm check）
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { buildClient } from './build-client.mjs'
// 跨半身一致性：host 的写面信封校验值与 client 契约的 `format` 必须同值，
// 漂移 = 每次「保存旁注」都被 host 拒绝（400 SKETCH_INVALID），这里直接断言两个常量相等。
import { ANNOTATIONS_FORMAT as HOST_ANNOTATIONS_FORMAT, SIZE_FORMAT as HOST_SIZE_FORMAT, INDEX_FILE as HOST_INDEX_FILE, INDEX_FORMAT as HOST_INDEX_FORMAT, PAGE_STATUS_VALUES as HOST_PAGE_STATUS_VALUES } from '../src/host/capabilities/sketches/model/sketch.js'
import { SKETCH_ERROR_STATUS } from '../src/host/capabilities/sketches/index.js'
import { PROJECT_ERROR_STATUS } from '../src/host/capabilities/projects/index.js'
import { TASK_ERROR_STATUS } from '../src/host/capabilities/tasks/index.js'
// v0.106.0（批次 4）：三个跨半身枚举必须同序同值 —— 两半身各写一份，漂移只在运行时表现成
// 「某一列消失 / 某个优先级排错位」，不报错。顺序也断言：视图按数组顺序铺列。
import { PRIORITIES as HOST_PRIORITIES, STATUS_GROUPS as HOST_STATUS_GROUPS } from '../src/host/capabilities/tasks/model/task.js'
import { WORKBENCH_GROUPS as HOST_WORKBENCH_GROUPS } from '../src/host/capabilities/projects/model/workbench.js'
import { REMOTE_ERROR_STATUS } from '../src/host/capabilities/remote/model/protocol.js'
import { SKILL_ERROR_STATUS } from '../src/host/capabilities/skills/index.js'
import { SYNC_ERROR_STATUS } from '../src/host/capabilities/sync/index.js'
import { GENERIC_STATUS_BY_CODE } from '../src/host/kernel/http.js'

const built = buildClient()
console.log('（产物已与源码对齐：lib/client.js ' + built.bytes + ' 字节）')

// canonical 路由（能力命名空间；client 只调这些，旧插件级 URL 只是 host 的 alias）。
const LIST_URL = '/dsh-vibe-studio/projects'
const ITEM_URL = '/dsh-vibe-studio/projects/item'
const PLAN_URL = '/dsh-vibe-studio/projects/operations/plan'
const APPLY_URL = '/dsh-vibe-studio/projects/operations/apply'
// R-34（提案 0034）：项目 MCP 分配的写路由（读面走 ITEM_URL 的 mcp 字段，不新增读路由）。
const MCP_URL = '/dsh-vibe-studio/projects/operations/mcp'
const JOBS_URL = '/dsh-vibe-studio/projects/jobs'
const CANCEL_URL = '/dsh-vibe-studio/projects/jobs/cancel'
// R-107 / M2（提案 0105）：技能发放模式与存量副本批量迁移（读面在 ITEM_URL 的 skillsState 字段）。
const SKILLS_URL = '/dsh-vibe-studio/projects/operations/skills'
// R-70（提案 0066）：主页只有一个读面（清单 + 跨项目待办 + 运行中会话）。
const WORKBENCH_URL = '/dsh-vibe-studio/projects/workbench'
// 任务库只保留数据面：主页待办的读 / 写都走这些 canonical 路由。
const TASK_ITEM_URL = '/dsh-vibe-studio/tasks/item'
const TASK_CREATE_URL = '/dsh-vibe-studio/tasks/operations/create'
const TASK_UPDATE_URL = '/dsh-vibe-studio/tasks/operations/update'
const TASK_MOVE_URL = '/dsh-vibe-studio/tasks/operations/move'
const TASK_HANDOFF_URL = '/dsh-vibe-studio/tasks/operations/handoff'
const TASK_MERGE_PREFLIGHT = '/dsh-vibe-studio/tasks/operations/merge/preflight'
const TASK_REVIEW = '/dsh-vibe-studio/tasks/operations/review'

const EMPTY_GROUPS = { backlog: [], review: [], ready: [], in_progress: [], done: [], cancelled: [] }
const ZERO_COUNTS = { backlog: 0, review: 0, ready: 0, in_progress: 0, done: 0, cancelled: 0 }

/** 工作台读面夹具：按需覆盖清单 / 待办 / 会话，其余给空值（断言只关心本节的字段）。 */
function workbenchPayloadOf(base) {
  const record = base !== null && typeof base === 'object' ? base : {}
  return {
    parent: null,
    projects: [],
    candidates: [],
    templates: [],
    skills: [],
    warnings: [],
    ...record,
    todos: record.todos === undefined ? EMPTY_GROUPS : record.todos,
    counts: record.counts === undefined ? ZERO_COUNTS : record.counts,
    hidden: record.hidden === undefined ? ZERO_COUNTS : record.hidden,
    sessions: record.sessions === undefined ? [] : record.sessions,
    sessionsHidden: record.sessionsHidden === undefined ? 0 : record.sessionsHidden,
    todosError: record.todosError === undefined ? '' : record.todosError,
    sessionsError: record.sessionsError === undefined ? '' : record.sessionsError,
  }
}

/** 当前节的工作台夹具（函数，按需返回 payload；缺省 = 空清单）。 */
let workbenchFixture = null

/** 各节通过 `globalThis.fetch = …` 装的桩（代理转发用；恢复赋值不会把它清掉）。 */
let fetchStub = null

/** 工作台读面被请求的次数（代理层直接回答这个 URL，各节自己的桩看不到它）。 */
let workbenchFetchCalls = 0

/**
 * fetch 代理：各节仍照旧替换 `globalThis.fetch`，但工作台读面统一由上面的夹具回答——
 * 主页一挂载就会拉它，逐节改桩容易漏（R-70 后绝大多数渲染都从主页开始）。
 */
async function fetchForProbe(url, init) {
  if (String(url) === WORKBENCH_URL) {
    workbenchFetchCalls += 1
    if (typeof workbenchFixture === 'function') return responseOf(workbenchPayloadOf(workbenchFixture()))
    // 没显式给夹具的节：从本节自己的清单桩推导（老断言仍只桩 /projects），推不出来就给空清单。
    if (typeof fetchStub === 'function') {
      try {
        const listed = await fetchStub(LIST_URL, { method: 'GET' })
        const body = await listed.json()
        if (body !== null && typeof body === 'object' && body.ok === true) {
          return responseOf(workbenchPayloadOf(body.value))
        }
      } catch {
        /* 本节只桩了其他路由：工作台读面按空清单回答 */
      }
    }
    return responseOf(workbenchPayloadOf({}))
  }
  if (typeof fetchStub !== 'function') throw new Error('本节没有设置 fetch 桩：' + url)
  return fetchStub(url, init)
}
Object.defineProperty(globalThis, 'fetch', {
  configurable: true,
  get: () => fetchForProbe,
  set: (value) => {
    // 各节恢复时会把「当前 fetch」（= 代理本身）赋回去，别让它递归调自己。
    if (value !== fetchForProbe) fetchStub = value
  },
})

let passed = 0
function ok(label) {
  passed += 1
  console.log('  ✓ ' + label)
}

/** 最小 React 替身：只验证「组件是函数 + 纯函数逻辑」，不渲染、不跑 hooks。 */
const REACT = {
  createElement(type, props, ...children) {
    return { type, props: props ?? {}, children }
  },
  Fragment: Symbol('Fragment'),
  useCallback(fn) {
    return fn
  },
  useEffect() {},
  useRef(value) {
    return { current: value ?? null }
  },
  useState(initial) {
    const value = typeof initial === 'function' ? initial() : initial
    return [value, () => {}]
  },
  useMemo(fn) {
    return fn()
  },
}

function requireStub(specifier) {
  if (specifier === 'react') return REACT
  throw new Error('探针未预期的 require：' + specifier)
}

// —— 假 interval（v0.17.0 任务看板轮询）：接到可控队列，不自动触发、不阻塞探针进程退出 ——
const fakeIntervals = []
globalThis.setInterval = (fn, ms) => {
  const handle = { fn, ms: typeof ms === 'number' ? ms : 0, cleared: false }
  fakeIntervals.push(handle)
  return handle
}
globalThis.clearInterval = (handle) => {
  if (handle !== null && typeof handle === 'object') handle.cleared = true
}
/** 手动触发未清理的 interval（探针按需模拟「轮询到点」；from = 只看这段之后注册的，隔离前面各节）。 */
function runFakeIntervals(from) {
  const start = typeof from === 'number' && from >= 0 ? from : 0
  for (const handle of fakeIntervals.slice(start)) {
    if (handle.cleared !== true && typeof handle.fn === 'function') handle.fn()
  }
}

// —— 假宿主：记录 __ModuleLoader__ 注册，打开探针开关后再 import ——
let definition = null
globalThis.window = {
  __ModuleLoader__: {
    load(candidate) {
      definition = candidate
    },
  },
}
globalThis.__DSH_VIBE_STUDIO_PROBE__ = true

const clientUrl = new URL('../lib/client.js', import.meta.url).href + '?sha=' + built.sha256
await import(clientUrl)

assert.ok(definition !== null, 'lib/client.js 没有调用 window.__ModuleLoader__.load')
assert.equal(definition.id, 'dsh-vibe-studio')
ok('lib/client.js 以 window.__ModuleLoader__.load 注册，且 id = 包名')

const client = definition.factory(requireStub)
const internals = client.__internals
assert.ok(internals !== undefined, '探针开关打开后应导出 __internals')

console.log('1. 模块契约')
{
  assert.equal(client.name, 'dsh-vibe-studio')
  assert.ok(Array.isArray(client.inject))
  assert.ok(client.inject.includes('slots'))
  assert.equal(typeof client.apply, 'function')
  ok('导出 name / inject（含 slots）/ apply')

  assert.equal(internals.PANEL_KEY, 'vibe-studio')
  assert.equal(typeof internals.PANEL_ORDER, 'number')
  assert.equal(internals.apiUrl('/projects'), LIST_URL)
  assert.equal(internals.PAGE_HOME, 'home')
  assert.equal(internals.PAGE_CREATE, 'create')
  ok('主面板 key、路由前缀、页面常量取自一处定义')
}

console.log('2. 座位注册（两块左栏面板 + 右栏画布 tab）')
{
  const registered = []
  const openedTabs = []
  const tabTypes = []
  const slots = {
    register(options, component) {
      registered.push({ options, component })
      return () => {}
    },
    inject(name, callback) {
      const dispose = callback()
      return () => {
        if (typeof dispose === 'function') dispose()
      }
    },
  }
  // 右栏宿主服务（形状照 ui-sidebar-right / sessions 的真实契约裁剪）：类型注册 + 会话头部开卡。
  // 宿主仍提供 float / dock（v0.47.0 起本插件不再用它们出按钮，但能力本身还在）。
  const sidebarRight = {
    commandTarget: () => ({ sessionId: 's1', paneId: 'p1' }),
    openTabFromTarget: (kind, target) => openedTabs.push({ kind, target }),
    float: () => {},
    dock: () => {},
  }
  const serviceScope = {
    slots,
    sidebarRight,
    sidebarRightTabs: { register(definition) { tabTypes.push(definition); return () => {} } },
    sessions: { list: { getSnapshot: () => ({ byId: {} }) } },
  }
  client.apply({
    slots,
    logger: () => ({ warn() {} }),
    inject(deps, callback) {
      callback(serviceScope)
    },
  })

  const mains = registered.filter((item) => item.options.name === 'main')
  const entries = registered.filter((item) => item.options.name === 'sidebar.panellist')
  // R-70（提案 0066）：任务面板并入工作台主页，左栏只剩一个入口（UI/UX 在右栏）。
  assert.equal(mains.length, 1, '应只注册工作台一个 main 面板（任务入口并入主页）')
  assert.equal(entries.length, 1, '应只注册工作台一个左栏入口')
  const mainByKey = new Map(mains.map((item) => [item.options.key, item]))
  const entryById = new Map(entries.map((item) => [item.options.id, item]))
  for (const key of [internals.PANEL_KEY]) {
    assert.ok(mainByKey.has(key), '缺少 main 面板：' + key)
    assert.ok(entryById.has(key), '缺少左栏入口：' + key)
    assert.equal(entryById.get(key).options.id, mainByKey.get(key).options.key)
  }
  assert.equal(entries.some((item) => item.options.id.includes('ux')), false, '左栏不该有 UI/UX 入口')
  assert.equal(entries.some((item) => item.options.id.includes('tasks')), false, '左栏不该再有任务入口')
  ok('唯一面板的 main.key 与 sidebar.panellist.id 相等；左栏不再有任务 / UI/UX 入口')

  const workbench = entryById.get(internals.PANEL_KEY)
  assert.equal(typeof workbench.options.label, 'function')
  assert.equal(workbench.options.label(), '工作台')
  assert.equal(mainByKey.get(internals.PANEL_KEY).component, internals.StudioPanel)
  assert.equal(workbench.component, internals.PanelIcon)
  ok('工作台 main 面板渲染 StudioPanel，label 是可调用 thunk')

  // 右栏画布：两阶段注册（类型 + body）+ 会话头部入口，三处身份必须同值。
  assert.equal(tabTypes.length, 1, '应注册一个右栏 tab 类型')
  const type = tabTypes[0]
  assert.equal(type.id, internals.UI_CANVAS_TAB_ID)
  assert.equal(type.kind, internals.UI_CANVAS_TAB_KIND)
  assert.equal(type.multiple, false, '每个 pane 一个画布（页面用下拉切）')
  assert.equal(type.keepMounted, true, '切 tab / 切会话不能丢未保存提示词')
  assert.equal(type.title(), 'UI/UX')
  assert.equal(Array.isArray(type.guide), true)
  assert.equal(type.guide[0].id, 'open')
  assert.equal(typeof type.guide[0].description(), 'string')
  const body = registered.find((item) => item.options.name === internals.UI_CANVAS_TAB_SLOT)
  assert.ok(body !== undefined, '右栏 tab 必须有 body（否则宿主开出空白页）')
  assert.equal(body.options.key, internals.UI_CANVAS_TAB_ID, 'body 座位的 key = 类型 id')
  assert.equal(body.component, internals.UiCanvasSeat)
  const action = registered.find((item) => item.options.name === internals.UI_SESSION_ACTION_SLOT)
  assert.ok(action !== undefined, '会话头部应有一键入口')
  assert.equal(action.options.id, internals.UI_SESSION_ACTION_ID)
  assert.equal(action.component, internals.UiCanvasHeaderAction)
  ok('右栏 tab：类型（id/kind/guide/keepMounted）+ body（key=id）+ 会话头部入口三处身份同值')

  // body 座位的接线：sessionId 原样透传，宿主服务（sessions）随闭包进画布。
  const seatVNode = internals.UiCanvasSeat({ sessionId: 's1' })
  assert.equal(seatVNode.type, internals.UiCanvas)
  assert.equal(seatVNode.props.sessionId, 's1', '会话 id 必须透传给画布（项目绑定的唯一来源）')
  assert.equal(seatVNode.props.sessions, serviceScope.sessions, 'sessions 服务透传')
  assert.equal(seatVNode.props.fetchProjects, undefined, '项目读面退役（R-76：项目 = 会话 cwd，与 projects 能力解耦）')
  assert.equal(typeof seatVNode.props.sendToSession, 'function', '会话投递由座位装配注入（R-72）')
  ok('body 座位接线：sessionId / sessions / sendToSession 透传给画布（不再注入项目读面）')

  // 发送接线（R-72 / 提案 0068）：走会话作用域的 conversation.send；缺服务 / 缺会话都收敛成 rejected promise。
  {
    const sent = []
    const original = internals.uiCanvasSeats.sessions
    internals.uiCanvasSeats.sessions = {
      scope: (id) => (id === 's1'
        ? {
          get: (name) => (name === 'conversation'
            ? { send: (text) => { sent.push(text); return Promise.resolve() } }
            : undefined),
        }
        : undefined),
    }
    await seatVNode.props.sendToSession('请改页面')
    assert.deepEqual(sent, ['请改页面'], '发送走 sessions.scope(id).get(conversation).send')
    internals.uiCanvasSeats.sessions = { scope: () => ({ get: () => undefined }) }
    const noService = await seatVNode.props.sendToSession('x').then(() => null).catch((error) => error)
    assert.ok(noService !== null, '缺 conversation 服务时 reject（ViewModel 收敛成 toast）')
    internals.uiCanvasSeats.sessions = { scope: () => undefined }
    const noScope = await seatVNode.props.sendToSession('x').then(() => null).catch((error) => error)
    assert.ok(noScope !== null, '找不到会话时 reject')
    internals.uiCanvasSeats.sessions = original
    ok('发送接线：作用域 conversation.send / 缺服务与缺会话都安全降级')
  }

  // v0.47.0（R-62）：摆放改由「页面固有比例 + 右栏宽度」决定，顶栏的「浮窗 / 回右栏」按钮整体下线，
  // 座位因此不再透传 float / dock / useTabInfo —— 宿主能力还在，只是本插件不再出按钮、也不再读浮窗态。
  assert.equal(seatVNode.props.floatTab, undefined, '不再透传浮窗回调（按钮已下线）')
  assert.equal(seatVNode.props.dockPane, undefined, '不再透传回右栏回调（按钮已下线）')
  assert.equal(seatVNode.props.useTabInfo, undefined, '不再读 tab 浮窗态（摆放与浮窗无关）')
  assert.equal(typeof sidebarRight.float, 'function', '宿主 float 能力仍在（只是本插件不用）')
  ok('座位契约：只透传 sessionId / sessions / sendToSession；浮窗按钮与项目读面都已移除')

  // 会话头部按钮：从自身 DOM 位置反推 target 再开卡（不需要额外知道 sessionId）。
  const actionNodes = flatten(internals.UiCanvasHeaderAction({}))
  const openButton = actionNodes.find((node) => node.props?.['data-vibe-ui-open'] !== undefined)
  assert.ok(openButton !== undefined, '头部入口应渲染成按钮')
  openButton.props.onClick({ currentTarget: { id: 'btn' } })
  assert.deepEqual(openedTabs, [{ kind: 'vibe-ui', target: { sessionId: 's1', paneId: 'p1' } }])
  ok('会话头部入口：点按钮 → commandTarget → openTabFromTarget(vibe-ui)')

  // 降级一：宿主没有 sidebarRight / sidebarRightTabs（老宿主）→ 只注册两块面板，不半注册 tab。
  const legacyRegistered = []
  const legacyTabs = []
  const legacySlots = { register: (options, component) => legacyRegistered.push({ options, component }) }
  client.apply({
    slots: legacySlots,
    logger: () => ({ warn() {} }),
    inject(deps, callback) {
      callback({ slots: legacySlots, sessions: { list: { getSnapshot: () => ({ byId: {} }) } } })
    },
  })
  assert.equal(legacyTabs.length, 0)
  assert.equal(legacyRegistered.filter((item) => item.options.name === internals.UI_CANVAS_TAB_SLOT).length, 0)
  assert.equal(legacyRegistered.filter((item) => item.options.name === internals.UI_SESSION_ACTION_SLOT).length, 0)
  assert.equal(legacyRegistered.filter((item) => item.options.name === 'main').length, 1, '面板不受影响')
  ok('缺 sidebarRightTabs：不注册 tab 类型 / body / 头部入口，两块面板照常（降级不致命）')

  // 降级二：没有 slots.inject 时退化为直接 register（只有两块面板各两处）。
  const fallback = []
  client.apply({
    get(name) {
      if (name !== 'slots') return undefined
      return { register: (options, component) => fallback.push({ options, component }) }
    },
  })
  assert.equal(fallback.length, 2)
  ok('没有 slots.inject 时退化为直接 register（工作台一对座位仍注册）')

  const hostile = new Proxy({}, {
    get() {
      throw new Error('service unavailable')
    },
  })
  assert.doesNotThrow(() => client.apply(hostile))
  ok('服务属性访问抛错时 apply 不抛（永不 crash boot）')
}

console.log('2.5 面板外壳不挂浮动设置入口（v0.59.0 / R-75 / 提案 0071）')
{
  // 设置入口搬进项目详情动作区：组件、探针导出与三段 dock 样式都要一起消失（留一段就是死代码）。
  assert.equal(internals.PanelSettingsButton, undefined, 'PanelSettingsButton 应已从组件层与探针面移除')
  const bundle = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
  assert.equal(bundle.includes('vibe-settings-dock'), false, '产物里不该再有 .vibe-settings-dock（抓点容器）')
  assert.equal(bundle.includes('vibe-settings-btn'), false, '产物里不该再有 .vibe-settings-btn（浮动按钮样式）')
  assert.equal(bundle.includes('data-vibe-settings-dock'), false, '产物里不该再有 dock 的探针属性')
  // 入口在项目详情动作区的行为由 21 节「项目详情 → 设置」点击流程覆盖。
  assert.equal(typeof internals.StudioPanel, 'function')
  ok('左下角「设置」浮动按钮退役：组件 / 探针导出 / dock 样式都已移除（入口改在项目详情动作区）')
}

console.log('3. 降级')
{
  assert.doesNotThrow(() => client.apply({}))
  assert.doesNotThrow(() => client.apply(undefined))
  assert.doesNotThrow(() => client.apply({ slots: { register: () => { throw new Error('register failed') } } }))
  ok('缺 slots / 非对象 ctx / register 抛错都不外抛（只降级）')
}

console.log('4. 数据契约（GET /projects）')
{
  const payload = {
    parent: '/tmp/vibe-projects',
    projects: [
      { id: 'demo', path: '/tmp/vibe-projects/demo', dirName: 'demo', displayName: '演示插件', template: 'dsh-plugin', state: 'ready', recent: true },
      { id: 'weird', path: '/tmp/vibe-projects/weird', dirName: 'weird', displayName: '', template: '', state: 'mystery' },
      { nope: true },
      'not-an-object',
      { id: 'no-path' },
    ],
    candidates: [
      { dirName: 'legacy', path: '/tmp/vibe-projects/legacy' },
      { path: '/tmp/vibe-projects/only-path' },
      'not-an-object',
      { dirName: 'no-path' },
    ],
    templates: [
      { id: 'dsh-plugin', label: 'DSH 插件', description: '最小骨架' },
      { id: 'obsidian-plugin', label: 'Obsidian 插件', description: '' },
      { id: '' },
      'not-an-object',
    ],
    skills: [
      { id: 'obsidian-cli', name: 'obsidian-cli', description: 'CLI 技能', templates: ['obsidian-plugin'] },
      { id: 'project-guide', name: 'project-guide', description: '结构指南', templates: ['obsidian-plugin'] },
      { id: '' },
      'not-an-object',
    ],
    warnings: ['项目 broken 的 manifest 不合法：x'],
  }
  let captured = null
  const data = await internals.fetchProjects({
    fetchImpl: async (url, init) => {
      captured = { url, init }
      return { json: async () => ({ ok: true, value: payload }) }
    },
  })
  assert.equal(captured.url, LIST_URL)
  assert.equal(captured.init.method, 'GET')
  assert.equal(data.parent, '/tmp/vibe-projects')
  assert.equal(data.projects.length, 2)
  assert.equal(data.projects[0].stateLabel, '就绪')
  assert.equal(data.projects[1].displayName, 'weird')
  assert.equal(data.projects[1].stateLabel, 'mystery')
  assert.equal(data.projects[0].recent, true)
  assert.equal(data.projects[1].recent, false)
  assert.deepEqual(data.candidates, [
    { dirName: 'legacy', path: '/tmp/vibe-projects/legacy' },
    { dirName: '/tmp/vibe-projects/only-path', path: '/tmp/vibe-projects/only-path' },
  ])
  assert.deepEqual(data.templates, [
    { id: 'dsh-plugin', label: 'DSH 插件', description: '最小骨架' },
    { id: 'obsidian-plugin', label: 'Obsidian 插件', description: '' },
  ])
  assert.deepEqual(data.skills, [
    { id: 'obsidian-cli', name: 'obsidian-cli', description: 'CLI 技能', whenToUse: '', version: '', templates: ['obsidian-plugin'] },
    { id: 'project-guide', name: 'project-guide', description: '结构指南', whenToUse: '', version: '', templates: ['obsidian-plugin'] },
  ])
  ok('skills 归一化：id 缺失 / 坏条目跳过（名称 / 说明来自 SKILL.md frontmatter）')
  assert.deepEqual(data.warnings, ['项目 broken 的 manifest 不合法：x'])
  ok('成功信封解析 + 坏条目跳过 + 未知状态原样显示')
  ok('candidates 归一化：未纳管候选目录可用（缺 dirName 时回落路径），坏条目跳过')

  await assert.rejects(
    () => internals.fetchProjects({ fetchImpl: async () => ({ json: async () => ({ ok: false, error: { code: 'INTERNAL', message: '内部错误；请稍后重试。' } }) }) }),
    (error) => error.code === 'INTERNAL' && error.message.includes('内部错误'),
  )
  ok('失败信封 → 抛带 code 的错误（文案来自 host）')

  await assert.rejects(
    () => internals.fetchProjects({ fetchImpl: async () => { throw new TypeError('fetch failed') } }),
    (error) => error.code === 'NETWORK',
  )
  assert.ok(internals.errorHintOf(Object.assign(new Error('x'), { code: 'NETWORK', name: 'StudioApiError' })).includes('profile'))
  ok('网络失败 → NETWORK，并给出「检查 profile / 重启 GUI」的提示')

  await assert.rejects(
    () => internals.fetchProjects({ fetchImpl: async () => ({ json: async () => { throw new SyntaxError('bad json') } }) }),
    (error) => error.code === 'INVALID_RESPONSE',
  )
  ok('坏 JSON → INVALID_RESPONSE（不把解析异常漏给 UI）')
}

console.log('5. 归一化与空态')
{
  assert.equal(internals.emptyKindOf({ parent: null, projects: [], warnings: ['未配置项目父目录（config.projectParent）。'] }), 'no-parent')
  assert.equal(internals.emptyKindOf({ parent: '/tmp/p', projects: [], warnings: [] }), 'no-projects')
  assert.equal(internals.emptyKindOf({ parent: null, projects: [{}], warnings: [] }), null)
  ok('空态分两类：没配目录 / 没被管理项目；有项目时为空')

  assert.deepEqual(internals.normalizeProjects({}), { parent: null, projects: [], candidates: [], templates: [], skills: [], warnings: [] })
  assert.deepEqual(internals.normalizeProjects({ projects: 'oops', candidates: 'oops', templates: 'oops', skills: 'oops', warnings: 'oops', parent: 42 }), { parent: null, projects: [], candidates: [], templates: [], skills: [], warnings: [] })
  ok('坏输入归一化为空清单（不抛，不猜语义）')
}

console.log('6. 计划预览 Model')
{
  const plan = internals.normalizePlan({
    kind: 'create',
    id: 'demo',
    displayName: '演示插件',
    template: 'dsh-plugin',
    target: '/tmp/vibe-projects/demo',
    variables: { createdAt: '2026-11-04T00:00:00.000Z' },
    digest: 'abcdef1234567890',
    files: [
      { rel: 'package.json', action: 'write', sha256: 'a' },
      { rel: 'src/index.js', action: 'write', sha256: 'b' },
      { rel: 'README.md', action: 'skip', reason: '已存在，零覆盖' },
      { rel: 'AGENTS.md', action: 'conflict', existingSha256: 'c', size: 12, writable: true, reason: '已存在，内容不一致' },
      { rel: '.git/hooks/pre-commit', action: 'conflict', existingSha256: 'd', size: 0, writable: false, reason: '已存在，但不是普通文件，不能覆盖' },
      { nope: true },
    ],
    manifest: { action: 'write' },
    git: { enabled: true, init: true, hook: true },
    warnings: ['示例警告'],
  })
  assert.equal(plan.target, '/tmp/vibe-projects/demo')
  assert.equal(plan.createdAt, '2026-11-04T00:00:00.000Z')
  assert.equal(plan.digest, 'abcdef1234567890')
  assert.equal(plan.files.length, 5)
  assert.equal(plan.files[2].label, '跳过')
  assert.equal(plan.files[3].label, '冲突')
  assert.equal(plan.files[3].tone, 'warn')
  assert.equal(plan.files[3].writable, true)
  assert.equal(plan.files[4].writable, false, 'writable=false 必须保留（不可覆盖项）')
  assert.equal(plan.files[0].writable, true, '非冲突项 writable 默认 true')
  assert.equal(internals.normalizePlan({ files: [{ rel: 'x', action: 'conflict' }] }).files[0].writable, true, '缺 writable 时默认可覆盖')
  assert.deepEqual(internals.planStats(plan), { write: 2, skip: 1, conflict: 2, total: 5 })
  assert.equal(internals.planStats(plan).skip, 1, 'skip 不再包含冲突项')
  ok('计划归一化：文件动作 / 统计（write-skip-conflict 三分）/ createdAt / digest / writable 保留 / 坏条目跳过')

  const rows = internals.planRows(plan)
  assert.ok(rows.some((row) => row.isDir === true && row.path === 'src'))
  assert.ok(rows.some((row) => row.path === 'src/index.js' && row.depth === 1))
  assert.ok(rows.some((row) => row.path === 'package.json' && row.depth === 0))
  assert.deepEqual(internals.planRows(null), [])
  assert.equal(internals.normalizePlan(null), null)
  ok('文件树按目录拍平（有缩进层级，空计划不抛）')
}

console.log('7. 创建表单 Model')
{
  const empty = internals.emptyCreateForm()
  assert.deepEqual(empty, { id: '', displayName: '', parent: '', template: '', skills: [], git: true })
  assert.equal(internals.formIssuesOf(empty, '').length, 3)
  assert.equal(internals.formIssuesOf(empty, '').every((issue) => issue.field !== undefined && issue.message !== ''), true)
  assert.equal(internals.formIssuesOf({ id: 'a', displayName: 'A' }, '/tmp/p').length, 0)
  assert.equal(internals.formIssuesOf({ id: 'a', displayName: 'A', parent: '/tmp/p' }, '').length, 0)
  ok('必填项校验：只判有没有填（格式与路径由 engine 判定，INV-1）')

  assert.deepEqual(
    internals.planInputOf({ id: ' demo ', displayName: ' 演示 ', parent: '', git: false }, '/tmp/p'),
    { id: 'demo', displayName: '演示', git: false },
  )
  assert.deepEqual(
    internals.planInputOf({ id: 'demo', displayName: '演示', parent: '/tmp/other', git: true }, '/tmp/p'),
    { id: 'demo', displayName: '演示', git: true, parent: '/tmp/other' },
  )
  ok('plan 入参：去空格；配了父目录就不重复传，显式填了别的父目录才传')

  assert.deepEqual(
    internals.planInputOf({ id: 'demo', displayName: '演示', template: 'obsidian-plugin', git: true }, '/tmp/p'),
    { id: 'demo', displayName: '演示', git: true, template: 'obsidian-plugin' },
  )
  assert.equal('template' in internals.planInputOf({ id: 'demo', displayName: '演示', git: true }, '/tmp/p'), false)
  ok('模板入参：用户选了模板才传 template；空串表示用引擎默认（不传字段）')

  assert.deepEqual(
    internals.planInputOf({ id: 'demo', displayName: '演示', template: 'obsidian-plugin', skills: ['obsidian-cli', 'project-guide'], git: true }, '/tmp/p'),
    { id: 'demo', displayName: '演示', git: true, template: 'obsidian-plugin', skills: ['obsidian-cli', 'project-guide'] },
  )
  assert.equal('skills' in internals.planInputOf({ id: 'demo', displayName: '演示', skills: [], git: true }, '/tmp/p'), false)
  ok('技能入参：选中技能才传 skills 数组；空选择不传字段')

  const catalog = [
    { id: 'a', name: 'a', description: '', whenToUse: '', version: '', templates: ['obsidian-plugin'] },
    { id: 'b', name: 'b', description: '', whenToUse: '', version: '', templates: [] },
  ]
  assert.deepEqual(internals.filterSkillsForTemplate(catalog, 'obsidian-plugin').map((skill) => skill.id), ['a', 'b'])
  assert.deepEqual(internals.filterSkillsForTemplate(catalog, '').map((skill) => skill.id), ['b'])
  ok('技能按模板过滤：模板为空按默认 dsh-plugin；templates 为空的技能视为通用')

  const plan = { digest: 'digest-1', createdAt: '2026-11-04T00:00:00.000Z' }
  const applyInput = internals.applyInputOf({ id: 'demo', displayName: '演示' }, plan, '/tmp/p')
  assert.equal(applyInput.planDigest, 'digest-1')
  assert.equal(applyInput.createdAt, '2026-11-04T00:00:00.000Z')
  ok('apply 入参带同一份计划摘要与 createdAt（INV-5 的确认同一份计划）')
}

console.log('8. 任务 Model 与请求')
{
  assert.equal(internals.isJobTerminal('done'), true)
  assert.equal(internals.isJobTerminal('failed'), true)
  assert.equal(internals.isJobTerminal('cancelled'), true)
  assert.equal(internals.isJobTerminal('running'), false)
  ok('终态判定：done / failed / cancelled 是终态，running 不是')

  const captured = []
  const started = await internals.startRun({
    action: 'plan',
    kind: 'create',
    input: { id: 'demo', displayName: '演示', git: true },
    fetchImpl: async (url, init) => {
      captured.push({ url, init })
      return { json: async () => ({ ok: true, value: { jobId: 'job-1' } }) }
    },
  })
  assert.equal(started.jobId, 'job-1')
  assert.equal(captured[0].url, PLAN_URL)
  assert.equal(captured[0].init.method, 'POST')
  assert.deepEqual(JSON.parse(captured[0].init.body), { kind: 'create', input: { id: 'demo', displayName: '演示', git: true } })
  let applyUrl = ''
  await internals.startRun({
    action: 'apply',
    kind: 'create',
    input: {},
    fetchImpl: async (url) => {
      applyUrl = url
      return { json: async () => ({ ok: true, value: { jobId: 'job-2' } }) }
    },
  })
  assert.equal(applyUrl, APPLY_URL)
  ok('起任务请求：POST /projects/operations/plan|apply + { kind, input } → jobId')

  let stateUrl = ''
  const stateJob = await internals.fetchJobState({
    jobId: 'job 1',
    since: 3,
    fetchImpl: async (url) => {
      stateUrl = url
      return {
        json: async () => ({
          ok: true,
          value: {
            jobId: 'job 1',
            status: 'done',
            next: 9,
            lines: ['计划就绪：待写 7 个文件，跳过 0 个。', 42],
            result: { plan: { target: '/tmp/p/demo', files: [{ rel: 'a.md', action: 'write' }] }, changed: 7, skipped: 0 },
          },
        }),
      }
    },
  })
  assert.equal(stateUrl, JOBS_URL + '?job=job%201&since=3')
  assert.equal(stateJob.status, 'done')
  assert.equal(stateJob.next, 9)
  assert.deepEqual(stateJob.lines, ['计划就绪：待写 7 个文件，跳过 0 个。'])
  assert.equal(stateJob.plan.target, '/tmp/p/demo')
  assert.deepEqual(stateJob.outcome, { changed: 7, skipped: 0, overwritten: 0 })
  ok('轮询 state：URL 带编码后的 job + since，坏日志行丢弃，计划与 outcome 解析')

  let cancelBody = null
  await internals.requestCancel({
    jobId: 'job-1',
    fetchImpl: async (url, init) => {
      cancelBody = { url, body: JSON.parse(init.body) }
      return { json: async () => ({ ok: true, value: { jobId: 'job-1', status: 'cancelled' } }) }
    },
  })
  assert.equal(cancelBody.url, CANCEL_URL)
  assert.deepEqual(cancelBody.body, { jobId: 'job-1' })
  ok('取消请求：POST /cancel + { jobId }')

  const long = new Array(400).fill('line')
  const merged = internals.appendLines(long, ['tail'])
  assert.equal(merged.length, 400)
  assert.equal(merged[399], 'tail')
  assert.equal(internals.appendLines(['a'], []).length, 1)
  ok('增量日志合并：滚动窗口不超过上限（INV-6 日志不无界增长）')
}

console.log('9. 视图函数')
{
  const icon = internals.PanelIcon({ size: 16, active: true })
  assert.equal(icon.type, 'svg')
  assert.equal(icon.props.width, 16)
  assert.equal(icon.props['data-active'], 'true')
  assert.equal(icon.children.length, 4)
  assert.equal(internals.PanelIcon({}).props.width, 18)
  // v0.25.2：选中态不再加粗——笔触与 DSH 左栏图标一致（固定 1），选中 / 未选中同重。
  assert.equal(icon.props.strokeWidth, 1)
  assert.equal(icon.props.strokeWidth, internals.PanelIcon({ size: 16, active: false }).props.strokeWidth)
  ok('入口图标是自绘 SVG（size / active 生效，笔触固定 1 不随选中加粗，缺省 18）')

  // R-70：任务入口已并入工作台主页，左栏不再有第二个图标。

  assert.equal(typeof internals.StudioPanel, 'function')
  assert.equal(typeof internals.OverlayDialog, 'function')
  assert.equal(typeof internals.PanelShell, 'function')
  assert.equal(typeof internals.WorkbenchPanel, 'function')
  assert.equal(typeof internals.CreatePanel, 'function')
  assert.equal(typeof internals.LogPanel, 'function')
  assert.equal(typeof internals.Field, 'function')
  assert.equal(typeof internals.Select, 'function')
  assert.equal(typeof internals.TemplateSelect, 'function')
  assert.equal(typeof internals.SkillPicker, 'function')
  assert.equal(typeof internals.manifestSummaryOf, 'function')
  assert.equal(typeof internals.filterSkillsForTemplate, 'function')
  assert.equal(internals.manifestSummaryOf('update'), '更新 vibe-studio.json（合并 skills）')
  assert.equal(typeof internals.Stepper, 'function')
  ok('面板 / 子页 / 日志 / 表单 / 步骤组件都是可注册函数')

  assert.equal(internals.wizardStepOf('form'), 1)
  assert.equal(internals.wizardStepOf('planning'), 2)
  assert.equal(internals.wizardStepOf('preview'), 2)
  assert.equal(internals.wizardStepOf('applying'), 3)
  assert.equal(internals.wizardStepOf('done'), 3)
  ok('步骤指示：填表 1 · 计划预览 2 · 执行日志 3')
}

console.log('10. 探针开关不污染运行时')
{
  const script = [
    'globalThis.window = { __ModuleLoader__: { load(def) { globalThis.__def = def } } }',
    'await import(' + JSON.stringify(new URL('../lib/client.js', import.meta.url).href) + ')',
    'const react = { createElement() {}, Fragment: null, useCallback: (fn) => fn, useEffect() {}, useRef: () => ({ current: null }), useState: (value) => [typeof value === "function" ? value() : value, () => {}] }',
    'const mod = globalThis.__def.factory(() => react)',
    'process.stdout.write(JSON.stringify({ name: mod.name, hasInternals: "__internals" in mod, inject: mod.inject }))',
  ].join('\n')
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8' })
  assert.equal(result.status, 0, '子进程加载 lib/client.js 失败：' + (result.stderr ?? ''))
  const parsed = JSON.parse(result.stdout)
  assert.equal(parsed.name, 'dsh-vibe-studio')
  assert.equal(parsed.hasInternals, false)
  assert.deepEqual(parsed.inject, ['slots'])
  ok('不设开关时导出面只有 name / inject / apply（无 __internals）')
}

/** 极简 hook 运行器：只为验证渲染路径不炸、文案与交互正确（不是 React 的完整实现）。 */
function createRuntime() {
  const hooks = []
  let cursor = 0
  let dirty = false
  let effects = []
  let cleanups = []
  const Fragment = Symbol('Fragment')
  function sameDeps(left, right) {
    if (left === undefined || right === undefined) return false
    if (left.length !== right.length) return false
    return left.every((item, index) => Object.is(item, right[index]))
  }
  const runtime = {
    Fragment,
    createElement(type, config, ...children) {
      const props = { ...(config ?? {}) }
      if (children.length === 1) props.children = children[0]
      else if (children.length > 1) props.children = children
      return { type, props }
    },
    useState(initial) {
      const index = cursor++
      if (hooks[index] === undefined) hooks[index] = { value: typeof initial === 'function' ? initial() : initial }
      const slot = hooks[index]
      return [slot.value, (updater) => {
        const next = typeof updater === 'function' ? updater(slot.value) : updater
        if (!Object.is(next, slot.value)) {
          slot.value = next
          dirty = true
        }
      }]
    },
    useRef(initial) {
      const index = cursor++
      if (hooks[index] === undefined) hooks[index] = { current: initial === undefined ? null : initial }
      return hooks[index]
    },
    useCallback(fn, deps) {
      const index = cursor++
      const slot = hooks[index]
      if (slot !== undefined && sameDeps(slot.deps, deps)) return slot.fn
      hooks[index] = { fn, deps }
      return fn
    },
    useEffect(fn, deps) {
      const index = cursor++
      const slot = hooks[index]
      if (slot === undefined) {
        hooks[index] = { fn, deps }
        effects.push(fn)
        return
      }
      if (!sameDeps(slot.deps, deps)) {
        slot.deps = deps
        slot.fn = fn
        effects.push(fn)
      }
    },
    useMemo(fn) {
      return fn()
    },
  }
  return {
    runtime,
    render(element) {
      cursor = 0
      effects = []
      function renderNode(node) {
        if (node === null || node === undefined || node === false || node === true) return null
        if (typeof node === 'string' || typeof node === 'number') return { text: String(node) }
        if (Array.isArray(node)) return node.map(renderNode).filter((entry) => entry !== null)
        const type = node.type
        if (typeof type === 'function') {
          if (type === Fragment) return renderNode(node.props.children)
          return renderNode(type(node.props))
        }
        const children = []
        const collect = (value) => {
          if (value === null || value === undefined || typeof value === 'boolean') return
          if (Array.isArray(value)) {
            value.forEach(collect)
            return
          }
          const rendered = renderNode(value)
          if (rendered !== null) children.push(rendered)
        }
        collect(node.props.children)
        return { type, props: node.props, children }
      }
      return renderNode(element)
    },
    runEffects() {
      const pending = effects
      effects = []
      for (const effect of pending) {
        const cleanup = effect()
        if (typeof cleanup === 'function') cleanups.push(cleanup)
      }
    },
    /** 模拟卸载：跑所有 effect 的 cleanup（interval / abort 等；探针只在需要时显式调用）。 */
    unmount() {
      const pending = cleanups
      cleanups = []
      for (const cleanup of pending) {
        try {
          cleanup()
        } catch {
          /* 清理失败不影响断言 */
        }
      }
    },
    takeDirty() {
      const value = dirty
      dirty = false
      return value
    },
  }
}

function flatten(node, out = []) {
  if (node === null || node === undefined) return out
  if (Array.isArray(node)) {
    for (const item of node) flatten(item, out)
    return out
  }
  if (typeof node === 'object' && 'text' in node) {
    out.push(node)
    return out
  }
  out.push(node)
  flatten(node.children, out)
  return out
}

function textOf(nodes) {
  return nodes.map((node) => {
    if (typeof node === 'string') return node
    return typeof node.text === 'string' ? node.text : ''
  }).join('')
}

/** 页面标题（`.vibe-title`）的文案——标题是固定用户文案，单独精确断言。 */
function titleOf(nodes) {
  // 弹层（R-70）打开时主页标题仍在：取最后一个 .vibe-title（弹层渲染在 children 末尾）。
  const titles = nodes.filter((node) => node.props !== undefined && node.props !== null && node.props.className === 'vibe-title')
  const title = titles.length === 0 ? undefined : titles[titles.length - 1]
  return title === undefined ? '' : textOf(flatten(title.children))
}

function buttonsOf(nodes) {
  return nodes.filter((node) => node.type === 'button')
}

/**
 * 弹层打开时主页仍在背后（R-70）：取「从弹层根到末尾」的节点，
 * 用于只应看弹层内容的断言（避免把主页的文本误算进来）。弹层渲染在 children 末尾。
 */
function nodesInOverlay(nodes, kind) {
  const index = nodes.findIndex((node) => node.props !== undefined && node.props !== null && node.props['data-vibe-overlay'] === kind)
  return index < 0 ? [] : nodes.slice(index)
}

function overlayTextOf(nodes, kind) {
  return textOf(nodesInOverlay(nodes, kind))
}

function buttonLabels(nodes) {
  return buttonsOf(nodes).map((node) => textOf(flatten(node.children)))
}

function buttonByLabel(nodes, label) {
  // 弹层打开时主页仍在背后（R-70）：取最后一个同名按钮（弹层在 children 末尾，与 titleOf 同口径）。
  const matched = buttonsOf(nodes).filter((node) => textOf(flatten(node.children)) === label)
  return matched.length === 0 ? undefined : matched[matched.length - 1]
}

/** 设置弹层的 Tab 按钮（v0.85.0 / 画布标注 settings-page）：按 tab id 取按钮。 */
function settingsTabOf(nodes, id) {
  return nodes.find((node) => node.props !== undefined && node.props !== null && node.props['data-vibe-settings-tab'] === id)
}

/**
 * 从主页进入纳管子页：v0.14.0 起主页只剩「新建项目」，
 * 先进创建子页，再点页头模式切换的「纳管已有项目」（与用户操作路径一致）。
 */
async function openAdoptFromHome(harness, renderFn) {
  let nodes = flatten(await settle(harness, renderFn))
  buttonByLabel(nodes, '新建项目').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  buttonByLabel(nodes, '纳管已有项目').props.onClick()
  return flatten(await settle(harness, renderFn))
}

function fieldsOf(nodes) {
  return nodes.filter((node) => node.type === 'input' && typeof node.props['data-vibe-field'] === 'string')
}

function fieldByKey(nodes, key) {
  return fieldsOf(nodes).find((node) => node.props['data-vibe-field'] === key)
}

async function tick(times) {
  for (let index = 0; index < (times ?? 1); index += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

/** 渲染到稳定：跑 effect → 等异步 → 有脏标记就重渲染。 */
async function settle(harness, renderFn, rounds) {
  let tree = renderFn()
  const limit = typeof rounds === 'number' ? rounds : 30
  for (let index = 0; index < limit; index += 1) {
    harness.runEffects()
    await tick(2)
    const changed = harness.takeDirty()
    if (!changed) {
      await tick(2)
      if (!harness.takeDirty()) return tree
    }
    tree = renderFn()
  }
  return tree
}

async function settleAfter(harness, renderFn, ms) {
  await new Promise((resolve) => setTimeout(resolve, ms))
  return settle(harness, renderFn)
}

function harnessFor() {
  const harness = createRuntime()
  const view = definition.factory(() => harness.runtime)
  const h = harness.runtime.createElement
  const renderFn = () => harness.render(h(view.__internals.StudioPanel))
  return { harness, view, h, renderFn }
}

/**
 * 假计时器：只接管 >= 700ms 的「轮询」计时，`settle` 的 0ms 微任务泵仍走真计时器。
 * 探针据此手动推进轮询轮次（真实等待会让「首轮没日志」这种时序在测试里不可复现）。
 */
function fakePollTimers() {
  const realSetTimeout = globalThis.setTimeout
  const realClearTimeout = globalThis.clearTimeout
  const timers = []
  globalThis.setTimeout = (fn, ms) => {
    if (typeof ms === 'number' && ms >= 700) {
      const handle = { fn, ms, cleared: false, ran: false }
      timers.push(handle)
      return handle
    }
    return realSetTimeout(fn, ms)
  }
  globalThis.clearTimeout = (handle) => {
    if (handle !== null && typeof handle === 'object' && 'cleared' in handle) {
      handle.cleared = true
      return
    }
    realClearTimeout(handle)
  }
  return {
    timers,
    /** 还没跑过的轮询计时器（下一条该推进的）。 */
    pending() {
      return timers.filter((timer) => timer.ms === 700 && timer.ran === false)
    },
    async fire() {
      const next = this.pending()[0]
      if (next === undefined) throw new Error('没有待推进的轮询计时器')
      next.ran = true
      await next.fn()
      return next
    },
    restore() {
      globalThis.setTimeout = realSetTimeout
      globalThis.clearTimeout = realClearTimeout
    },
  }
}

function responseOf(value) {
  return { json: async () => ({ ok: true, value }) }
}

function failureResponse(code, message) {
  return { json: async () => ({ ok: false, error: { code, message } }) }
}

console.log('11. 渲染主页（工作台单页：待办 + 运行中 + 全部项目）')
{
  const originalFetch = globalThis.fetch
  {
    const base = {
      parent: '/tmp/vibe-projects',
      projects: [
        { id: 'demo', path: '/tmp/vibe-projects/demo', dirName: 'demo', displayName: '演示插件', template: 'dsh-plugin', state: 'ready', recent: true },
      ],
      templates: [
        { id: 'dsh-plugin', label: 'DSH 插件', description: '' },
        { id: 'obsidian-plugin', label: 'Obsidian 插件', description: '' },
      ],
      skills: [
        { id: 'obsidian-cli', name: 'obsidian-cli', description: 'CLI 技能', templates: ['obsidian-plugin'] },
      ],
      warnings: [],
    }
    const todoOf = (taskId, title, statusGroup) => ({
      id: 'task:' + taskId,
      kind: 'task',
      taskId,
      title,
      statusGroup,
      revision: 1,
      projectPath: '/tmp/vibe-projects/demo',
      projectName: '演示插件',
      updatedAt: '2026-11-14T09:00:00.000Z',
    })
    const todos = {
      backlog: [todoOf('t1', '补齐空态文案', 'backlog')],
      review: [todoOf('t2', '复核会话跳转', 'review')],
      ready: [todoOf('t3', '多根目录扫描', 'ready')],
      in_progress: [todoOf('t4', '正在做的活', 'in_progress')],
      done: [],
      cancelled: [],
    }
    const counts = { backlog: 1, review: 1, ready: 1, in_progress: 1, done: 0, cancelled: 0 }
    // R-79：标题 / 状态 / 时间线进度都来自 host 读面；第二条会话故意没有标题与时间线。
    const sessions = [
      {
        sessionId: 'sess-1',
        title: '整理素材索引',
        status: 'warning',
        pendingInput: ['approval'],
        cwd: '/tmp/vibe-projects/demo',
        projectPath: '/tmp/vibe-projects/demo',
        projectName: '演示插件',
        updatedAt: Date.now() - 60000,
        progress: {
          value: 0.625,
          status: 'active',
          title: '工作台重画',
          done: 1,
          total: 3,
          parts: { done: 0.625, active: 0.125, pending: 0.25, blocked: 0 },
        },
      },
      {
        sessionId: 'sess-2',
        title: '',
        status: 'ongoing',
        pendingInput: [],
        cwd: '/tmp/vibe-projects/demo',
        projectPath: '/tmp/vibe-projects/demo',
        projectName: '演示插件',
        updatedAt: Date.now() - 120000,
        progress: null,
      },
    ]
    workbenchFixture = () => ({ ...base, todos, counts, sessions })

    const requests = []
    const HOME_TASK_LIST_URL = '/dsh-vibe-studio/tasks'
    // R-74：详情弹层复用看板的 useTasks，所以主页这条路径也要能答 list / item（活动时间线来自 item）。
    const homeTaskOf = (id, statusGroup, patch) => ({
      id,
      title: id === 't2' ? '复核会话跳转' : '任务' + id,
      body: id === 't2' ? '正文' : '',
      statusGroup,
      priority: id === 't2' ? 'high' : 'none',
      labels: id === 't2' ? ['ui'] : [],
      projectPath: '/tmp/vibe-projects/demo',
      revision: 1,
      deletedAt: null,
      createdAt: '2026-11-14T09:00:00.000Z',
      updatedAt: '2026-11-14T09:00:00.000Z',
      ...(patch ?? {}),
    })
    globalThis.fetch = async (url, init) => {
      requests.push({ url: String(url), body: init !== undefined && init !== null && typeof init.body === 'string' ? JSON.parse(init.body) : null })
      if (String(url) === HOME_TASK_LIST_URL) {
        return responseOf({
          tasks: [homeTaskOf('t1', 'backlog'), homeTaskOf('t2', 'review'), homeTaskOf('t3', 'ready')],
          updatedAt: '2026-11-14T10:00:00.000Z',
          warning: '',
          dispatch: { enabled: false, paused: false, running: 0, limit: 0 },
        })
      }
      if (String(url).startsWith(TASK_ITEM_URL)) {
        return responseOf({
          task: homeTaskOf('t2', 'review'),
          activity: [
            { id: 'act-1', taskId: 't2', verb: 'create', field: '', from: '', to: '', at: '2026-11-14T09:00:00.000Z', revision: 1 },
          ],
        })
      }
      if (url === TASK_CREATE_URL) {
        return responseOf({ task: { id: 't9', title: '新待办', statusGroup: 'backlog', revision: 1 }, created: true })
      }
      throw new Error('未预期的请求：' + url)
    }

    const { harness, view, h, renderFn } = harnessFor()
    const opened = []
    view.__internals.uiServices.openSession = (sessionId) => { opened.push(sessionId) }
    let nodes = flatten(await settle(harness, renderFn))
    let text = textOf(nodes)
    // v0.57.3 / 标注 a-4：页根必须带 .vibe-root —— 13px 正文档与滚动层都来自它。
    // 漏了这一层，行标题这种「靠继承」的文字就去继承宿主字号，看着比稿子大一号。
    const wbRoot = nodes.find((node) => node.props !== undefined && node.props['data-vibe-workbench'] !== undefined)
    assert.ok(wbRoot !== undefined, '工作台页根存在')
    assert.ok(String(wbRoot.props.className).split(' ').includes('vibe-root'), '工作台页根带 .vibe-root（13px 正文档来源），实际：' + String(wbRoot.props.className))
    assert.ok(nodes.some((node) => node.props !== undefined && typeof node.props.className === 'string' && node.props.className.includes('vibe-page') && node.props.className.includes('vibe-wb')), '页根里还有 .vibe-page.vibe-wb（页宽 1280 的挂点）')
    assert.equal(titleOf(nodes), '工作台', '主页标题应为「工作台」')
    assert.ok(text.includes('扫描目录：/tmp/vibe-projects'), '实际渲染：' + text)
    assert.ok(text.includes('1 个项目'))
    assert.ok(text.includes('待办 3'), 'meta 行的待办数只数待办 / 待复核 / 就绪三组')
    assert.ok(text.includes('运行中 2'))
    ok('主页标题 + meta：扫描目录 / 项目数 / 待办数 / 运行中数')

    const projectRows = nodes.filter((node) => node.props !== undefined && typeof node.props['data-vibe-wb-project'] === 'string')
    assert.equal(projectRows.length, 1)
    assert.ok(text.includes('演示插件'))
    assert.ok(text.includes('就绪'))
    assert.ok(text.includes('dsh-plugin'))
    assert.ok(text.includes('/tmp/vibe-projects/demo'))
    ok('「全部项目」整行可点：显示名 / 状态 / 模板 / 绝对路径')

    const sessionRows = nodes.filter((node) => node.props !== undefined && typeof node.props['data-vibe-wb-session'] === 'string')
    assert.equal(sessionRows.length, 2)
    // 第一条：会话名替换目录名；运行中徽标退役为官方状态点；有 active 时间线才画进度条。
    const rowOne = flatten(sessionRows[0].children)
    const rowOneText = textOf(rowOne)
    assert.ok(rowOneText.includes('整理素材索引'), '会话行优先显示会话名，实际：' + rowOneText)
    assert.equal(rowOneText.includes('demo'), false, '有会话名时不再显示 cwd 目录名')
    assert.equal(rowOneText.includes('运行中'), false, '行内不再出现「运行中」文字')
    const dotOne = rowOne.find((node) => node.props !== undefined && node.props['data-vibe-wb-status'] !== undefined)
    assert.ok(dotOne !== undefined, '行首有状态点')
    assert.equal(dotOne.props['data-vibe-wb-status'], 'warning', '等待确认 → warning 状态点')
    assert.equal(dotOne.props['data-state'], 'warning')
    assert.equal(dotOne.props['aria-label'], '等待你确认')
    const barOne = rowOne.find((node) => node.props !== undefined && node.props['data-vibe-wb-progress'] !== undefined)
    assert.ok(barOne !== undefined, '有时间的会话要画进度条')
    assert.equal(barOne.props.role, 'progressbar')
    assert.equal(barOne.props['aria-valuenow'], 63, '0.625 → 四舍五入 63')
    assert.ok(String(barOne.props['aria-label']).includes('63%'), '进度条读屏文案带百分比')
    assert.ok(String(barOne.props['aria-label']).includes('1/3 个任务'), '进度条读屏文案带叶子完成数')
    const segmentParts = rowOne
      .filter((node) => node.props !== undefined && typeof node.props['data-part'] === 'string')
      .map((node) => node.props['data-part'])
    assert.deepEqual(segmentParts, ['done', 'active', 'pending'], '按 done / active / pending 顺序画有宽度的段')
    // 第二条：没有标题退回目录名；没有时间线不渲染进度条；状态点是 ongoing。
    const rowTwo = flatten(sessionRows[1].children)
    const rowTwoText = textOf(rowTwo)
    assert.ok(rowTwoText.includes('demo'), '没有会话标题时退回 cwd 目录名，实际：' + rowTwoText)
    assert.equal(rowTwo.some((node) => node.props !== undefined && node.props['data-vibe-wb-progress'] !== undefined), false, '没有时间线时不渲染进度条')
    const dotTwo = rowTwo.find((node) => node.props !== undefined && node.props['data-vibe-wb-status'] !== undefined)
    assert.equal(dotTwo.props['data-state'], 'ongoing', '没有等待输入 → ongoing 状态点')
    assert.equal(dotTwo.props['aria-label'], '运行中')
    assert.ok(text.includes('1 分钟前'), '会话行按最近活动给相对时间')
    sessionRows[0].props.onClick()
    assert.deepEqual(opened, ['sess-1'], '点会话行 → openSession(sessionId)')
    ok('「正在运行」行：会话名 / 官方状态点 / 时间线进度条（无时间线不显示）/ 相对时间 → 打开会话')

    const actionOf = (taskId) => nodes.find((node) => node.props !== undefined && node.props['data-vibe-wb-task'] === taskId)
    const openOf = (taskId) => nodes.find((node) => node.props !== undefined && node.props['data-vibe-wb-open-task'] === taskId)
    assert.equal(textOf(flatten(actionOf('t1').children)), '转就绪')
    assert.equal(textOf(flatten(actionOf('t3').children)), '派单')
    assert.equal(actionOf('t2'), undefined, '待复核组不再有「查看」按钮（行点击取代，R-74）')
    ok('待办行内快动作：待办 → 转就绪 / 就绪 → 派单；待复核不再有第二个入口')

    // R-74 / 提案 0070：点行标题区 → 单条详情弹层（复用看板抽屉组件 TaskDetail）。
    openOf('t2').props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    const detailOverlay = nodes.find((node) => node.props !== undefined && node.props['data-vibe-overlay'] === 'task-detail')
    assert.ok(detailOverlay !== undefined, '点待办行应打开 kind=task-detail 的弹层')
    assert.equal(detailOverlay.props['data-vibe-overlay-size'], 'detail', '详情弹层走 detail 尺寸档')
    const drawer = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-drawer'] === 't2')
    assert.ok(drawer !== undefined, '弹层里复用的是看板详情组件（data-vibe-task-drawer）')
    assert.equal(drawer.props.role, 'form', '弹层里不再嵌套第二层 dialog（角色降级为 form 地标）')
    const titleInput = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-field'] === 'title')
    assert.equal(titleInput.props.value, '复核会话跳转', '标题取单条任务')
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task-field'] === 'priority'), '弹层有优先级字段（主页旧编辑器没有）')
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task-field'] === 'labels'), '弹层有标签字段')
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task-field'] === 'project'), '弹层有项目字段')
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task-body'] !== undefined), '正文走带 `/` 检索的 TaskBodyField（R-79）')
    assert.ok(textOf(nodes).includes('活动时间线'), '弹层有活动时间线')
    ok('点待办行 → 弹层 kind=task-detail + size=detail → 复用 TaskDetail（优先级 / 标签 / 项目 / 活动时间线）')

    buttonByLabel(nodes, '关闭').props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    assert.equal(
      nodes.some((node) => node.props !== undefined && node.props['data-vibe-overlay'] === 'task-detail'),
      false,
      '关掉弹层后不应残留',
    )
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-workbench'] !== undefined), '主页保留在背后')
    ok('任务详情弹层可关闭，主页保留')

    // 主页「＋ 新建任务」→ 详情弹层的新建模式（画布标注 a-6）单独成节：见 11.7。

    buttonByLabel(nodes, '新建项目').props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    text = textOf(nodes)
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-overlay'] === 'create'), '应打开新建弹层')
    assert.ok(text.includes('项目名称'))
    assert.ok(text.includes('生成计划'))
    assert.ok(text.includes('工作台'), '弹层打开时主页仍在（不是切页）')
    ok('点「新建项目」→ 弹层打开创建面板，主页保留在背后（不再切页）')

    const switchItems = nodes.filter((node) => node.props !== undefined && typeof node.props['data-vibe-switch'] === 'string')
    assert.deepEqual(switchItems.map((node) => node.props['data-vibe-switch']), ['create', 'adopt'])
    assert.equal(switchItems[0].props['data-active'], 'true')
    buttonByLabel(nodes, '纳管已有项目').props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-overlay'] === 'adopt'), '应切到纳管弹层')
    assert.equal(titleOf(nodes), '纳管已有项目')
    ok('弹层内模式切换：新建 ↔ 纳管（同一个弹层，各自独立向导）')

    buttonByLabel(nodes, '新建项目').props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    assert.equal(titleOf(nodes), '新建项目')

    const templateSelect = nodes.find((node) => node.type === 'select' && node.props !== undefined && node.props['data-vibe-field'] === 'template')
    assert.ok(templateSelect !== undefined, '创建表单缺少模板下拉')
    assert.equal(templateSelect.props.value, 'dsh-plugin')
    assert.ok(textOf(flatten(templateSelect.children)).includes('Obsidian 插件'))
    ok('创建表单渲染模板下拉：来自 projects.templates，默认第一项')

    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-skills'] === '0'), '默认 dsh-plugin 应显示「没有可选的技能」')
    ok('创建表单技能区：默认 dsh-plugin 下没有适用技能（按模板过滤）')

    buttonByLabel(nodes, '生成计划').props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    text = textOf(nodes)
    assert.ok(text.includes('请填写项目名称'))
    assert.ok(text.includes('请填写显示名称'))
    ok('空表单点「生成计划」→ 只提示必填项，不发请求')

    // 空态：扫不到被管理项目 → 给引导（同一页，不依赖项目卡）。
    workbenchFixture = () => ({ parent: '/tmp/vibe-projects', projects: [], warnings: [] })
    buttonByLabel(nodes, '取消').props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    buttonByLabel(nodes, '刷新').props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    text = textOf(nodes)
    assert.ok(text.includes('还没有被管理的项目'), '实际渲染：' + text)
    ok('空态：没有项目时给「还没有被管理的项目」引导，主页不崩')
  }

  workbenchFixture = null
  globalThis.fetch = originalFetch
}

console.log('11.5 任务管理弹层（R-71 / 提案 0067：原五列看板以弹层回归）')
{
  const originalFetch = globalThis.fetch
  const TASK_LIST_URL = '/dsh-vibe-studio/tasks'
  const TASK_ITEM = '/dsh-vibe-studio/tasks/item'
  const TASK_MOVE = '/dsh-vibe-studio/tasks/operations/move'
  const TASK_DELETE = '/dsh-vibe-studio/tasks/operations/delete'
  const TASK_HANDOFF = '/dsh-vibe-studio/tasks/operations/handoff'
  const TASK_DISPATCH = '/dsh-vibe-studio/tasks/operations/dispatch'
  const taskOf = (id, statusGroup, patch) => ({
    id,
    title: '任务' + id,
    body: '',
    statusGroup,
    priority: 'none',
    labels: [],
    projectPath: '/tmp/vibe-projects/demo',
    revision: 1,
    deletedAt: null,
    createdAt: '2026-11-14T09:00:00.000Z',
    updatedAt: '2026-11-14T09:00:00.000Z',
    ...(patch ?? {}),
  })
  const boardTasksOf = () => [
    taskOf('t_a', 'backlog'),
    taskOf('t_b', 'ready'),
    taskOf('t_c', 'in_progress', { sessionIds: ['s1'] }),
    taskOf('t_d', 'review', {
      worktree: {
        path: '/tmp/vibe-projects/demo/.agents/worktrees/vibe-task/abc12345',
        branch: 'vibe-task/abc12345',
        baseCommit: 'b'.repeat(40),
        repositoryRoot: '/tmp/vibe-projects/demo',
      },
      mergeStatus: 'conflict',
      mergeConflictFiles: ['src/a.js'],
    }),
    taskOf('t_e', 'done'),
    taskOf('t_f', 'cancelled'),
    taskOf('t_g', 'backlog', { deletedAt: '2026-11-14T10:00:00.000Z' }),
  ]
  const listPayloadOf = (tasks) => ({
    tasks,
    updatedAt: '2026-11-14T10:00:00.000Z',
    warning: '',
    dispatch: { enabled: true, paused: false, running: 1, limit: 3 },
  })
  const boardProjects = [{ path: '/tmp/vibe-projects/demo', displayName: '演示插件' }]
  const columnsOf = (nodes) => nodes.filter((node) => node.props !== undefined && typeof node.props['data-vibe-column'] === 'string')
  const cardsOf = (nodes) => nodes.filter((node) => node.props !== undefined && typeof node.props['data-vibe-task'] === 'string')

  // A) 组合根接线：待办块头「任务管理」→ 弹层 kind / 尺寸档 board → 看板渲染，主页仍在背后。
  {
    const requests = []
    globalThis.fetch = async (url, init) => {
      const target = String(url)
      const body = init !== undefined && init !== null && typeof init.body === 'string' ? JSON.parse(init.body) : null
      requests.push({ url: target, body })
      if (target.startsWith(WORKBENCH_URL)) {
        return responseOf(workbenchPayloadOf({ parent: '/tmp/vibe-projects', projects: boardProjects }))
      }
      if (target === TASK_LIST_URL) return responseOf(listPayloadOf(boardTasksOf()))
      throw new Error('未预期的请求：' + target)
    }
    const { harness, h, renderFn } = harnessFor()
    let nodes = flatten(await settle(harness, renderFn))
    const entry = nodes.find((node) => node.props !== undefined && node.props['data-vibe-wb-open-tasks'] !== undefined)
    assert.ok(entry !== undefined, '待办块头应有「任务管理」入口')
    assert.equal(textOf(flatten(entry.children)), '任务管理')
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-wb-todos'] !== undefined), '主页待办块仍保留')
    ok('待办块头新增「任务管理」按钮，主页待办块不变')

    entry.props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    const overlay = nodes.find((node) => node.props !== undefined && node.props['data-vibe-overlay'] === 'tasks')
    assert.ok(overlay !== undefined, '点「任务管理」应打开 kind=tasks 的弹层')
    assert.equal(overlay.props['data-vibe-overlay-size'], 'board', '看板弹层走 board 尺寸档')
    assert.equal(titleOf(nodes), '任务', '弹层里是任务看板（标题取最后一个 .vibe-title）')
    assert.equal(columnsOf(nodes).length, 5, '弹层里默认 5 列')
    assert.equal(cardsOf(nodes).length, 5, '已取消 / 已删除的卡片默认不出现')
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-workbench'] !== undefined), '主页仍在背后（不切页）')
    ok('弹层打开：kind=tasks + size=board + 5 列看板，主页保留在背后')

    // 点遮罩关闭（OverlayDialog 的 scrim）→ 看板卸载、入口回来。
    const scrim = nodes.find((node) => node.props !== undefined && node.props.className === 'vibe-overlay-scrim')
    assert.ok(scrim !== undefined, '弹层应有遮罩')
    scrim.props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-overlay'] === 'tasks'), false, '关闭后弹层不应残留')
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-wb-open-tasks'] !== undefined), '关闭后主页入口仍在')
    ok('点遮罩关闭弹层：看板卸载、主页与入口恢复')
  }

  // B) 看板自身：列分组 / 筛选 / 拖拽换列 / 列内新建 / 抽屉 / 派单条 / 409 重拉。
  {
    const requests = []
    let failMoveId = ''
    let listCount = 0
    globalThis.fetch = async (url, init) => {
      const target = String(url)
      const body = init !== undefined && init !== null && typeof init.body === 'string' ? JSON.parse(init.body) : null
      requests.push({ url: target, body })
      if (target === TASK_LIST_URL) {
        listCount += 1
        return responseOf(listPayloadOf(boardTasksOf()))
      }
      if (target.startsWith(TASK_ITEM + '?')) {
        return responseOf({
          task: taskOf('t_d', 'review', {
            worktree: {
              path: '/tmp/vibe-projects/demo/.agents/worktrees/vibe-task/abc12345',
              branch: 'vibe-task/abc12345',
              baseCommit: 'b'.repeat(40),
              repositoryRoot: '/tmp/vibe-projects/demo',
            },
            mergeStatus: 'conflict',
            mergeConflictFiles: ['src/a.js'],
          }),
          activity: [
            { id: 'act-1', taskId: 't_d', verb: 'create', field: '', from: '', to: '', at: '2026-11-14T09:00:00.000Z', revision: 1 },
          ],
        })
      }
      if (target === TASK_MOVE) {
        if (body.id === failMoveId) return failureResponse('TASK_REVISION_CONFLICT', '该任务已被修改')
        return responseOf({ task: taskOf(body.id, body.statusGroup) })
      }
      if (target === TASK_CREATE_URL) {
        return responseOf({ task: taskOf('t_new', 'backlog', { title: body.title }), created: true })
      }
      if (target === TASK_HANDOFF) {
        return responseOf({
          task: taskOf('t_d', 'in_progress', { sessionIds: ['s9'], revision: 2 }),
          session: { delivered: true, sessionId: 's9', code: '', message: '' },
        })
      }
      if (target.startsWith(TASK_MERGE_PREFLIGHT + '?')) {
        return responseOf({
          task: taskOf('t_d', 'review', {
            worktree: {
              path: '/tmp/vibe-projects/demo/.agents/worktrees/vibe-task/abc12345',
              branch: 'vibe-task/abc12345',
              baseCommit: 'b'.repeat(40),
              repositoryRoot: '/tmp/vibe-projects/demo',
            },
            mergeStatus: 'conflict',
            mergeConflictFiles: ['src/a.js'],
          }),
          check: { ok: false, code: 'MERGE_CONFLICT', message: '预检发现冲突', conflictFiles: ['src/a.js'], targetBranch: 'main', targetCommit: 'a'.repeat(40), taskCommit: 'b'.repeat(40) },
        })
      }
      if (target === TASK_REVIEW) {
        return responseOf({
          task: taskOf('t_d', 'review', {
            sessionIds: ['s-review'],
            reviewSessionId: 's-review',
            revision: 2,
            worktree: {
              path: '/tmp/vibe-projects/demo/.agents/worktrees/vibe-task/abc12345',
              branch: 'vibe-task/abc12345',
              baseCommit: 'b'.repeat(40),
              repositoryRoot: '/tmp/vibe-projects/demo',
            },
            mergeStatus: 'conflict',
            mergeConflictFiles: ['src/a.js'],
          }),
          session: { delivered: true, sessionId: 's-review', code: '', message: '', reused: false },
        })
      }
      if (target === TASK_DISPATCH) {
        return responseOf({ dispatch: { enabled: true, paused: body.paused === true, running: 1, limit: 3 } })
      }
      if (target === TASK_DELETE) {
        return responseOf({ id: body.id, deletedAt: '2026-11-14T11:00:00.000Z', revision: 2 })
      }
      throw new Error('未预期的请求：' + target)
    }

    const { harness, h, view } = harnessFor()
    const opened = []
    const props = { projects: boardProjects, openSession: (sessionId) => { opened.push(sessionId) } }
    const mount = () => flatten(harness.render(h(view.__internals.TaskBoardPanel, props)))
    let nodes = await settle(harness, mount)
    let text = textOf(nodes)

    assert.equal(columnsOf(nodes).map((node) => node.props['data-vibe-column']).join(','), 'backlog,ready,in_progress,review,done')
    assert.equal(cardsOf(nodes).length, 5, 'cancelled 与 deleted 默认都不进看板')
    assert.ok(text.includes('派单 1/3'), '页头派单条显示 running/limit，实际：' + text)
    assert.ok(text.includes('暂停'), '派单条有暂停按钮')
    ok('看板 5 列分组 + 派单条（1/3 暂停）：cancelled / deleted 默认不出现')

    // 派单条暂停 → POST dispatch。
    buttonByLabel(nodes, '暂停').props.onClick()
    nodes = await settle(harness, mount)
    const dispatchCall = requests.find((request) => request.url === TASK_DISPATCH)
    assert.ok(dispatchCall !== undefined, '点「暂停」应发 dispatch 请求')
    assert.equal(dispatchCall.body.paused, true)
    assert.ok(textOf(nodes).includes('已暂停'), '暂停后页头显示「已暂停」')
    ok('派单条暂停 → POST /tasks/operations/dispatch（paused=true），页头随之显示已暂停')

    // 筛选：搜索只留命中的卡；显示已取消追加第 6 列。
    const search = nodes.find((node) => node.props !== undefined && node.props['data-vibe-filter'] === 'search')
    assert.ok(search !== undefined, '筛选栏应有搜索框')
    search.props.onChange({ target: { value: '任务t_d' } })
    nodes = await settle(harness, mount)
    assert.deepEqual(cardsOf(nodes).map((node) => node.props['data-vibe-task']), ['t_d'], '搜索按标题命中')
    nodes.find((node) => node.props !== undefined && node.props['data-vibe-filter'] === 'search').props.onChange({ target: { value: '' } })
    nodes = await settle(harness, mount)
    const cancelledToggle = nodes.find((node) => node.props !== undefined && node.props['data-vibe-filter'] === 'cancelled')
    cancelledToggle.props.onChange({ target: { checked: true } })
    nodes = await settle(harness, mount)
    assert.equal(columnsOf(nodes).length, 6, '勾「显示已取消」后追加第 6 列')
    assert.ok(cardsOf(nodes).some((node) => node.props['data-vibe-task'] === 't_f'), '已取消卡片出现')
    ok('筛选：搜索命中 / 勾「显示已取消」追加第 6 列（client 侧过滤，不额外发请求）')

    // 拖拽换列：拖起 backlog 的 t_a，放到 done 列 → POST move（只改 statusGroup）。
    const dragCard = cardsOf(nodes).find((node) => node.props['data-vibe-task'] === 't_a')
    dragCard.props.onDragStart({ dataTransfer: { setData() {}, effectAllowed: '' } })
    nodes = await settle(harness, mount)
    const dragged = cardsOf(nodes).find((node) => node.props['data-vibe-task'] === 't_a')
    assert.equal(dragged.props['data-dragging'], 'true', '拖拽中的卡片有 dragging 标记')
    const doneColumn = columnsOf(nodes).find((node) => node.props['data-vibe-column'] === 'done')
    doneColumn.props.onDrop({ preventDefault() {} })
    nodes = await settle(harness, mount)
    const moveCall = requests.find((request) => request.url === TASK_MOVE && request.body.id === 't_a')
    assert.ok(moveCall !== undefined, '放下应发 move 请求')
    assert.equal(moveCall.body.statusGroup, 'done')
    assert.equal(moveCall.body.revision, 1, '带 revision 做乐观并发')
    ok('整卡拖拽换列 → POST /tasks/operations/move（statusGroup=done，带 revision）')

    // 列内新建：点「+ 新建」→ 录标题 → 回车 → POST create（statusGroup = 该列）。
    const addBtn = nodes.find((node) => node.props !== undefined && node.props['data-vibe-column-add'] === 'backlog')
    addBtn.props.onClick()
    nodes = await settle(harness, mount)
    const draftInput = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-draft'] === 'backlog')
    assert.ok(draftInput !== undefined, '列内应出现新建草稿输入')
    draftInput.props.onChange({ target: { value: '  新任务  ' } })
    nodes = await settle(harness, mount)
    nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-draft'] === 'backlog')
      .props.onKeyDown({ key: 'Enter', preventDefault() {} })
    nodes = await settle(harness, mount)
    const createCall = requests.find((request) => request.url === TASK_CREATE_URL)
    assert.ok(createCall !== undefined, '回车应发 create 请求')
    assert.equal(createCall.body.title, '新任务', '标题去首尾空白')
    assert.equal(createCall.body.statusGroup, 'backlog')
    assert.ok(createCall.body.clientToken !== undefined, '带 clientToken 做幂等')
    ok('列内「+ 新建」回车即存 → POST /tasks/operations/create（标题去空白 + clientToken）')

    // 详情抽屉：点卡片读单条 → 抽屉显示字段 / 活动时间线 / 交给 DSH / 会话。
    const openButton = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-open'] === 't_d')
    openButton.props.onClick()
    nodes = await settle(harness, mount)
    const drawer = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-drawer'] === 't_d')
    assert.ok(drawer !== undefined, '点卡片应打开详情抽屉')
    text = textOf(nodes)
    assert.ok(text.includes('活动时间线'), '抽屉有活动时间线')
    assert.ok(text.includes('创建'), '活动条目按 verb 渲染中文')
    const titleField = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-field'] === 'title')
    assert.equal(titleField.props.value, '任务t_d', '抽屉标题字段取单条任务')
    const worktreeBox = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-worktree'] === 't_d')
    assert.ok(worktreeBox !== undefined, '有工作树事实的任务显示工作树区')
    assert.ok(textOf(nodes).includes('vibe-task/abc12345'), '工作树区显示分支')
    assert.ok(textOf(nodes).includes('有冲突'), '冲突态显示徽标')
    const preflightBtn = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-preflight'] === 't_d')
    assert.ok(preflightBtn !== undefined, '冲突态有「重新预检」')
    preflightBtn.props.onClick()
    nodes = await settle(harness, mount)
    assert.ok(requests.some((request) => request.url.startsWith(TASK_MERGE_PREFLIGHT + '?')), '预检发 GET 请求')
    const reviewBtn = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-review'] === 't_d')
    assert.ok(reviewBtn !== undefined, '冲突态有「开复核会话」')
    assert.equal(reviewBtn.props.disabled, false, '没在创建时按钮可用')
    reviewBtn.props.onClick()
    nodes = await settle(harness, mount)
    const reviewCalls = requests.filter((request) => request.url === TASK_REVIEW)
    assert.equal(reviewCalls.length, 1, '开复核会话发 POST review')
    // v0.65.0：创建成功后同一个按钮换成「打开复核会话」，不再能重复创建。
    assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task-review'] === 't_d'), false, '不再渲染「开复核会话」')
    const openReviewBtn = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-open-review'] === 's-review')
    assert.ok(openReviewBtn !== undefined, '创建后按钮换成「打开复核会话」')
    assert.ok(textOf(nodes).includes('已创建复核会话'), '给出「解决并提交后自动完成」的提示')
    openReviewBtn.props.onClick()
    nodes = await settle(harness, mount)
    assert.deepEqual(opened, ['s-review'], '打开复核会话走组合根注入的 openSession')
    assert.equal(requests.filter((request) => request.url === TASK_REVIEW).length, 1, '再点也不会重复创建会话')
    ok('点卡片 → 抽屉显示工作树 / 分支 / 冲突徽标；预检 GET + 开复核 POST；创建后按钮变「打开复核会话」')

    const handoffBtn = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-handoff'] === 't_d')
    handoffBtn.props.onClick()
    nodes = await settle(harness, mount)
    const handoffCall = requests.find((request) => request.url === TASK_HANDOFF)
    assert.ok(handoffCall !== undefined, '「交给 DSH」应发 handoff 请求')
    assert.equal(handoffCall.body.id, 't_d')
    assert.ok(textOf(nodes).includes('已派单'), '派单成功给提示')
    const openSessionBtn = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-open-session'] === 's9')
    assert.ok(openSessionBtn !== undefined, '抽屉会话小节给「打开会话」')
    openSessionBtn.props.onClick()
    assert.deepEqual(opened, ['s-review', 's9'], '打开会话走组合根注入的 openSession（前面已打开过复核会话）')
    ok('抽屉「交给 DSH」→ POST handoff；成功后出现会话小节 → 打开会话（注入回调）')

    // 409：拖 t_b 到 done 时 host 回 TASK_REVISION_CONFLICT → 提示 + 自动重拉清单。
    const before = listCount
    failMoveId = 't_b'
    const cardB = cardsOf(nodes).find((node) => node.props['data-vibe-task'] === 't_b')
    cardB.props.onDragStart({ dataTransfer: { setData() {}, effectAllowed: '' } })
    nodes = await settle(harness, mount)
    columnsOf(nodes).find((node) => node.props['data-vibe-column'] === 'done').props.onDrop({ preventDefault() {} })
    nodes = await settle(harness, mount)
    assert.equal(listCount, before + 1, '409 后自动重拉一次清单')
    assert.ok(textOf(nodes).includes('该任务已被修改，已刷新。'), '冲突提示可读')
    ok('409 TASK_REVISION_CONFLICT → 自动重拉清单 + 「该任务已被修改，已刷新。」')
  }

  // C) Model 纯函数（看板复用：分组 / 筛选 / 表单必填 / 无改动不发请求）。
  {
    const tasks = boardTasksOf().map((task) => internals.normalizeTask(task))
    assert.equal(internals.groupByColumn(tasks, {}).length, 5, '默认 5 列')
    assert.equal(internals.groupByColumn(tasks, {}).find((column) => column.id === 'backlog').tasks.length, 2, '分组层不剔删除')
    const six = internals.groupByColumn(tasks, { includeCancelled: true })
    assert.equal(six.length, 6)
    assert.equal(six.find((column) => column.id === 'cancelled').tasks.length, 1)
    assert.equal(internals.filterTasks(tasks, {}).length, 5, '筛选层剔掉 deleted 与 cancelled')
    assert.deepEqual(internals.filterTasks(tasks, { search: '任务t_d' }).map((task) => task.id), ['t_d'])
    assert.equal(internals.filterTasks(tasks, { priority: 'high' }).length, 0)
    assert.equal(internals.filterTasks(tasks, { projectPath: '/tmp/vibe-projects/demo' }).length, 5)
    assert.equal(internals.taskFormIssues({ title: '   ' }).length, 1)
    assert.equal(internals.taskFormIssues({ title: '   ' })[0].field, 'title')
    // v0.58.1 回归：草稿入参可能只有待办投影的四字段（详情弹层首帧的种子任务），不能 join undefined。
    assert.deepEqual(
      internals.taskDraftOf({ id: 't_partial', title: '种子标题' }),
      { title: '种子标题', body: '', statusGroup: 'backlog', priority: 'none', labels: '', projectPath: '' },
      '缺 labels / body / projectPath 的任务也要能出草稿',
    )
    const stable = internals.normalizeTask(taskOf('t_s', 'ready'))
    assert.equal(internals.taskPatchOf(internals.taskDraftOf(stable), stable), null, '无改动不发请求')
    assert.equal(
      internals.normalizeTask(taskOf('t_r', 'review', { reviewSessionId: 's-r' })).reviewSessionId,
      's-r',
      'v0.65.0：复核会话 id 随任务归一化保留',
    )
    assert.equal(internals.normalizeHandoffSession({ delivered: true, sessionId: 's-r', reused: true }).reused, true, 'reused 透传')
    // R-81：合并后集成回执（老 host / 普通项目没有该字段 = 未尝试）+ 活动时间线文案。
    assert.deepEqual(
      internals.normalizeIntegrate({ attempted: true, ok: false, exitCode: 1, tail: '✖ 集成后闸门未通过', durationMs: 8 }),
      { attempted: true, ok: false, exitCode: 1, tail: '✖ 集成后闸门未通过', durationMs: 8 },
    )
    assert.equal(internals.normalizeIntegrate(undefined).attempted, false, '缺 integrate 字段 → 未尝试')
    assert.equal(
      internals.activityTextOf({ verb: 'integrate', field: 'integrate', to: '✔ 集成完成（版本 0.69.0）。' }),
      '合并后集成：✔ 集成完成（版本 0.69.0）。',
    )
    assert.equal(
      internals.activityTextOf({ verb: 'integrate_failed', field: 'integrate', to: '✖ 集成后闸门未通过' }),
      '合并后集成失败：✖ 集成后闸门未通过',
    )
    ok('Model 纯函数回归（R-81）：集成回执归一化（缺字段 = 未尝试）+ 活动文案「合并后集成 / 失败」')
    ok('Model 纯函数回归：groupByColumn 5/6 列 / filterTasks 搜索·项目·优先级 / 表单必填 / 无改动 null / reviewSessionId')
  }

  // D) 样式块：看板样式随能力注册，且带弹层宿主规则与 216px 列宽（R-71）。
  assert.ok(internals.TASKS_STYLES.includes('.vibe-board-col'), '看板样式块存在')
  assert.ok(internals.TASKS_STYLES.includes('216px'), '列宽按 R-71 提到 216px')
  assert.ok(internals.TASKS_STYLES.includes('.vibe-overlay-card--board .vibe-root[data-vibe-studio-tasks]'), '弹层宿主规则进样式块')
  ok('样式块：registerStyleBlock("tasks") 带回看板样式 + 弹层宿主规则 + 216px 列宽')

  globalThis.fetch = originalFetch
}

console.log('11.6 主页待办 → 任务详情弹层（R-74 / 提案 0070：复用看板抽屉组件）')
{
  const originalFetch = globalThis.fetch
  const TASK_LIST_URL = '/dsh-vibe-studio/tasks'
  const TASK_ITEM = '/dsh-vibe-studio/tasks/item'
  const TASK_UPDATE = '/dsh-vibe-studio/tasks/operations/update'
  const TASK_MOVE = '/dsh-vibe-studio/tasks/operations/move'
  const TASK_HANDOFF = '/dsh-vibe-studio/tasks/operations/handoff'
  const TASK_DELETE = '/dsh-vibe-studio/tasks/operations/delete'
  const TASK_RESTORE = '/dsh-vibe-studio/tasks/operations/restore'

  const taskOf = (id, statusGroup, patch) => ({
    id,
    title: '任务' + id,
    body: '正文' + id,
    statusGroup,
    priority: 'medium',
    labels: ['ui'],
    projectPath: '/tmp/vibe-projects/demo',
    revision: 1,
    deletedAt: null,
    sessionIds: [],
    createdAt: '2026-11-14T09:00:00.000Z',
    updatedAt: '2026-11-14T09:00:00.000Z',
    ...(patch ?? {}),
  })
  const todoOf = (taskId, title, statusGroup) => ({
    id: 'task:' + taskId,
    kind: 'task',
    taskId,
    title,
    statusGroup,
    revision: 1,
    projectPath: '/tmp/vibe-projects/demo',
    projectName: '演示插件',
    updatedAt: '2026-11-14T09:00:00.000Z',
  })
  const workbenchPayload = () => ({
    parent: '/tmp/vibe-projects',
    projects: [{ path: '/tmp/vibe-projects/demo', displayName: '演示插件', dirName: 'demo', state: 'ready', template: 'dsh-plugin', recent: true }],
    templates: [],
    skills: [],
    todos: {
      backlog: [todoOf('t1', '补齐空态文案', 'backlog')],
      review: [todoOf('t2', '复核会话跳转', 'review')],
      ready: [todoOf('t3', '多根目录扫描', 'ready')],
      in_progress: [],
      done: [],
      cancelled: [],
    },
    counts: { backlog: 1, review: 1, ready: 1, in_progress: 0, done: 0, cancelled: 0 },
    sessions: [],
    warnings: [],
  })

  // A) 行内快动作只做本组动作，不会顺带打开详情弹层。
  {
    const requests = []
    let deletedAt = ''
    let t2Title = '复核会话跳转'
    const mount = () => {}
    globalThis.fetch = async (url, init) => {
      const target = String(url)
      const body = init !== undefined && init !== null && typeof init.body === 'string' ? JSON.parse(init.body) : null
      requests.push({ url: target, body })
      if (target === TASK_LIST_URL) {
        return responseOf({
          tasks: [
            taskOf('t1', 'backlog'),
            taskOf('t2', 'review', { title: t2Title, deletedAt: deletedAt === '' ? null : deletedAt }),
            taskOf('t3', 'ready'),
          ],
          updatedAt: '2026-11-14T10:00:00.000Z',
          warning: '',
          dispatch: { enabled: true, paused: false, running: 0, limit: 3 },
        })
      }
      if (target.startsWith(TASK_ITEM + '?')) {
        return responseOf({
          task: taskOf(target.includes('t2') ? 't2' : 't1', 'review', {
            title: t2Title,
            deletedAt: deletedAt === '' ? null : deletedAt,
          }),
          activity: [
            { id: 'act-1', taskId: 't2', verb: 'create', field: '', from: '', to: '', at: '2026-11-14T09:00:00.000Z', revision: 1 },
          ],
        })
      }
      if (target === TASK_UPDATE) {
        if (body.patch !== undefined && typeof body.patch.title === 'string') t2Title = body.patch.title
        return responseOf({ task: taskOf('t2', 'review', { title: t2Title, revision: 2, deletedAt: deletedAt === '' ? null : deletedAt }) })
      }
      if (target === TASK_MOVE) {
        return responseOf({ task: taskOf(body.id, body.statusGroup, { revision: 2 }) })
      }
      if (target === TASK_HANDOFF) {
        return responseOf({
          task: taskOf('t2', 'in_progress', { title: t2Title, sessionIds: ['s9'], revision: 3 }),
          session: { delivered: true, sessionId: 's9', code: '', message: '' },
        })
      }
      if (target === TASK_DELETE) {
        deletedAt = '2026-11-14T11:00:00.000Z'
        return responseOf({ id: body.id, deletedAt, revision: 2 })
      }
      if (target === TASK_RESTORE) {
        deletedAt = ''
        return responseOf({ task: taskOf(body.id, 'review', { title: t2Title, revision: 3 }) })
      }
      throw new Error('未预期的请求：' + target)
    }

    workbenchFixture = workbenchPayload
    const intervalMark = fakeIntervals.length
    const { harness, view, renderFn } = harnessFor()
    const opened = []
    view.__internals.uiServices.openSession = (sessionId) => { opened.push(sessionId) }
    const overlayOf = (nodes) => nodes.find((node) => node.props !== undefined && node.props['data-vibe-overlay'] === 'task-detail')
    const homeTaskOf = (nodes, taskId) => nodes.find((node) => node.props !== undefined && node.props['data-vibe-wb-task'] === taskId)
    const openOf = (nodes, taskId) => nodes.find((node) => node.props !== undefined && node.props['data-vibe-wb-open-task'] === taskId)

    let nodes = flatten(await settle(harness, renderFn))
    homeTaskOf(nodes, 't1').props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    assert.equal(overlayOf(nodes), undefined, '点行内快动作不应打开详情弹层')
    assert.ok(requests.some((request) => request.url === TASK_MOVE && request.body.id === 't1' && request.body.statusGroup === 'ready'),
      '快动作仍只发本组动作（转就绪 → move）')
    ok('行内快动作与行点击互不干扰：点「转就绪」只发 move，弹层不打开')

    // B) 点行 → 弹层 → 改标题 → 保存（只提交变化字段，保存后弹层不关）。
    openOf(nodes, 't2').props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    assert.ok(overlayOf(nodes) !== undefined, '点待办行应打开任务详情弹层')
    const titleField = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-field'] === 'title')
    assert.equal(titleField.props.value, '复核会话跳转', '标题来自单条任务')
    titleField.props.onChange({ target: { value: '复核会话跳转 v2' } })
    nodes = flatten(await settle(harness, renderFn))
    nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-save'] !== undefined).props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    const updateCall = requests.find((request) => request.url === TASK_UPDATE)
    assert.ok(updateCall !== undefined, '「保存修改」应发 update 请求')
    assert.equal(updateCall.body.id, 't2')
    assert.deepEqual(updateCall.body.patch, { title: '复核会话跳转 v2' }, '只提交变化字段')
    assert.ok(overlayOf(nodes) !== undefined, '保存后弹层不关闭（留在弹层看时间线 / 会话）')
    ok('弹层里改标题 → POST update（只提交 patch.title），保存后不关弹层')

    // C) 状态下拉 → move。
    const statusSelect = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-field'] === 'status')
    statusSelect.props.onChange({ target: { value: 'ready' } })
    nodes = flatten(await settle(harness, renderFn))
    assert.ok(requests.some((request) => request.url === TASK_MOVE && request.body.id === 't2' && request.body.statusGroup === 'ready'),
      '状态下拉 → move')
    ok('弹层里改状态 → POST move（statusGroup 变化才发）')

    // D) 交给 DSH → handoff；成功后弹层里出现会话小节并可打开会话。
    nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-handoff'] === 't2').props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    assert.ok(requests.some((request) => request.url === TASK_HANDOFF && request.body.id === 't2'), '「交给 DSH」→ handoff')
    const openSessionBtn = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-open-session'] === 's9')
    assert.ok(openSessionBtn !== undefined, '派单成功后弹层出现会话小节')
    openSessionBtn.props.onClick()
    assert.deepEqual(opened, ['s9'], '打开会话走组合根注入的 openSession')
    ok('弹层「交给 DSH」→ POST handoff → 会话小节 + 打开会话（注入回调）')

    // E) 弹层打开时主页 5s 轮询让路（与看板同一口径），关掉后恢复。
    const beforeOpen = workbenchFetchCalls
    runFakeIntervals(intervalMark)
    nodes = flatten(await settle(harness, renderFn))
    assert.equal(workbenchFetchCalls, beforeOpen, '详情弹层打开时主页轮询跳过（同一任务库不双拉）')
    ok('详情弹层打开期间主页 5s 轮询跳过')

    // F) 删除 → 弹层就地切「已删除」→ 恢复；关闭后弹层消失、主页保留。
    nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-delete'] !== undefined).props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    assert.ok(requests.some((request) => request.url === TASK_DELETE && request.body.id === 't2'), '「删除」→ delete')
    assert.ok(textOf(nodes).includes('任务详情（已删除）'), '软删后弹层就地切「已删除」，实际：' + textOf(nodes))
    nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-restore'] !== undefined).props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    assert.ok(requests.some((request) => request.url === TASK_RESTORE), '「恢复」→ restore')
    ok('弹层里删除 → POST delete 并切「已删除」；恢复 → POST restore')

    buttonByLabel(nodes, '关闭').props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    assert.equal(overlayOf(nodes), undefined, '关闭后详情弹层不残留')
    const afterClose = workbenchFetchCalls
    runFakeIntervals(intervalMark)
    nodes = flatten(await settle(harness, renderFn))
    assert.ok(workbenchFetchCalls > afterClose, '关掉弹层后主页轮询恢复')
    ok('关闭弹层：弹层消失、主页轮询恢复（关闭时顺手重拉一次主页）')

    // G) 慢网首帧：清单与详情都还没回来时，只能用待办投影的种子渲染——不能抛异常
    //    （宿主 slot 错误边界会因此把整个工作台面板渲染成空 div；v0.58.1 的真实事故）。
    {
      globalThis.fetch = async (url) => {
        const target = String(url)
        if (target === TASK_LIST_URL) {
          await new Promise((resolve) => setTimeout(resolve, 5))
          return responseOf({
            tasks: [taskOf('t1', 'backlog')],
            updatedAt: '2026-11-14T10:00:00.000Z',
            warning: '',
            dispatch: { enabled: false, paused: false, running: 0, limit: 0 },
          })
        }
        if (target.startsWith(TASK_ITEM + '?')) {
          await new Promise((resolve) => setTimeout(resolve, 20))
          return responseOf({ task: taskOf('t1', 'backlog', { title: '任务t1' }), activity: [] })
        }
        throw new Error('未预期的请求：' + target)
      }
      workbenchFixture = workbenchPayload
      const slow = harnessFor()
      let slowNodes = flatten(await settle(slow.harness, slow.renderFn))
      slowNodes.find((node) => node.props !== undefined && node.props['data-vibe-wb-open-task'] === 't1').props.onClick()
      let midNodes = []
      assert.doesNotThrow(() => {
        slow.harness.render(slow.h(slow.view.__internals.StudioPanel))
        slow.harness.runEffects()
        slow.harness.render(slow.h(slow.view.__internals.StudioPanel))
        slow.harness.runEffects()
        midNodes = flatten(slow.harness.render(slow.h(slow.view.__internals.StudioPanel)))
      }, '清单 / 详情都没回来时不能抛（否则宿主的 slot 错误边界会把整块面板变空白）')
      assert.ok(
        midNodes.some((node) => node.props !== undefined && node.props['data-vibe-task-drawer'] === 't1'),
        '首帧就要用种子把详情画出来',
      )
      const midTitle = midNodes.find((node) => node.props !== undefined && node.props['data-vibe-task-field'] === 'title')
      assert.equal(midTitle.props.value, '补齐空态文案', '标题先用待办投影里的值')
      slowNodes = flatten(await settleAfter(slow.harness, slow.renderFn, 120))
      // 草稿只初始化一次（不覆盖用户输入），所以标题仍是种子值；**优先级**只有完整任务才有，
      // 用它证明详情确实回来了（种子默认 none → 任务 medium）。
      const loadedPriority = slowNodes.find((node) => node.props !== undefined && node.props['data-vibe-task-field'] === 'priority')
      assert.equal(loadedPriority.props.value, 'medium', '详情回来后字段换来完整任务的值')
      ok('慢网首帧：只用种子渲染详情不抛异常，详情回来再替换（v0.58.1 回归）')
    }

    // H) 样式块：详情弹层尺寸档、待办行按钮、弹层内抽屉复位都随能力注册（漂移即红）。
    assert.ok(internals.PROJECTS_STYLES.includes('.vibe-overlay-card--detail'), '详情弹层尺寸档进 projects 样式块')
    assert.ok(internals.PROJECTS_STYLES.includes('.vibe-wb-row-main'), '待办行标题区按钮有样式规则')
    assert.ok(internals.TASKS_STYLES.includes('.vibe-overlay-card--detail .vibe-task-drawer'), '弹层内抽屉复位规则进 tasks 样式块')
    ok('样式块：--detail 尺寸档 / 待办行按钮 / 弹层内抽屉复位')
  }

  workbenchFixture = null
  globalThis.fetch = originalFetch
}

console.log('11.7 主页「＋ 新建任务」= 任务详情弹层的新建模式（画布标注 a-6）')
{
  const originalFetch = globalThis.fetch
  const TASK_LIST_URL = '/dsh-vibe-studio/tasks'
  const TASK_CREATE_URL = '/dsh-vibe-studio/tasks/operations/create'
  const WORKBENCH_PROJECTS = [
    { id: 'demo', path: '/tmp/vibe-projects/demo', dirName: 'demo', displayName: '演示插件', template: 'dsh-plugin', state: 'ready', recent: true },
  ]
  const todoOf = (taskId, title, statusGroup) => ({
    id: 'task:' + taskId,
    kind: 'task',
    taskId,
    title,
    statusGroup,
    revision: 1,
    projectPath: '/tmp/vibe-projects/demo',
    projectName: '演示插件',
    updatedAt: '2026-11-14T09:00:00.000Z',
  })
  workbenchFixture = () => ({
    parent: '/tmp/vibe-projects',
    projects: WORKBENCH_PROJECTS,
    templates: [],
    skills: [],
    todos: {
      backlog: [todoOf('t1', '补齐空态文案', 'backlog')],
      review: [],
      ready: [],
      in_progress: [todoOf('t4', '正在做的活', 'in_progress')],
      done: [],
      cancelled: [],
    },
    counts: { backlog: 1, review: 0, ready: 0, in_progress: 1, done: 0, cancelled: 0 },
    sessions: [],
    warnings: [],
  })
  // 新建态不读单条（只有 list）；create 回显提交上来的字段，便于断言「一次填完」。
  const installFetch = () => {
    const requests = []
    globalThis.fetch = async (url, init) => {
      const target = String(url)
      const body = init !== undefined && init !== null && typeof init.body === 'string' ? JSON.parse(init.body) : null
      requests.push({ url: target, body })
      if (target === TASK_LIST_URL) {
        return responseOf({
          tasks: [],
          updatedAt: '2026-11-14T10:00:00.000Z',
          warning: '',
          dispatch: { enabled: true, paused: false, running: 0, limit: 3 },
        })
      }
      if (target === TASK_CREATE_URL) {
        return responseOf({
          task: {
            id: 't9',
            title: body.title,
            body: body.body === undefined ? '' : body.body,
            statusGroup: body.statusGroup,
            priority: body.priority,
            labels: body.labels,
            projectPath: body.projectPath === undefined ? null : body.projectPath,
            revision: 1,
            deletedAt: null,
          },
          created: true,
        })
      }
      throw new Error('未预期的请求：' + target)
    }
    return requests
  }
  const fieldOf = (nodes, name) => nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-field'] === name)

  // A) 打开：弹层 = 详情组件的新建模式；主页待办块里不再有就地输入行，取消不写盘。
  {
    const requests = installFetch()
    const { harness, renderFn } = harnessFor()
    let nodes = flatten(await settle(harness, renderFn))
    assert.equal(
      nodes.some((node) => node.props !== undefined && node.props['data-vibe-wb-composer'] !== undefined),
      false,
      '主页待办块不该再有就地新建输入行（a-6）',
    )
    const entry = nodes.find((node) => node.props !== undefined && node.props['data-vibe-wb-new-task'] !== undefined)
    assert.ok(entry !== undefined, '待办块头应有「＋ 新建任务」')
    entry.props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    const overlay = nodes.find((node) => node.props !== undefined && node.props['data-vibe-overlay'] === 'task-create')
    assert.ok(overlay !== undefined, '点「＋ 新建任务」应打开 kind=task-create 的弹层')
    assert.equal(overlay.props['data-vibe-overlay-size'], 'detail', '新建弹层复用 detail 尺寸档')
    const drawer = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-drawer'] === 'new')
    assert.ok(drawer !== undefined, '弹层里是同一个详情组件（data-vibe-task-drawer=new）')
    assert.equal(drawer.props.role, 'form', '新建弹层不嵌套第二层 dialog')
    const heading = nodes.find((node) => node.props !== undefined && node.props.className === 'vibe-task-drawer-title')
    assert.equal(textOf(flatten(heading.children)), '新建任务', '弹层标题是「新建任务」')
    for (const name of ['title', 'body', 'priority', 'status', 'labels', 'project']) {
      assert.ok(fieldOf(nodes, name) !== undefined, '新建态应给全字段：' + name)
    }
    assert.equal(fieldOf(nodes, 'title').props.value, '', '新建态标题为空')
    assert.ok(String(fieldOf(nodes, 'title').props.placeholder).includes('必填'), '标题给「必填」占位提示')
    assert.equal(fieldOf(nodes, 'status').props.value, 'backlog', '新建态默认进「待办」组')
    assert.equal(
      nodes.some((node) => node.props !== undefined && node.props['data-vibe-task-handoff'] !== undefined),
      false,
      '新建态没有「交给 DSH」（任务还不存在）',
    )
    assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task-sessions'] !== undefined), false, '新建态没有「会话」小节')
    assert.equal(textOf(nodes).includes('活动时间线'), false, '新建态没有活动时间线')
    buttonByLabel(nodes, '取消').props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    assert.equal(
      nodes.some((node) => node.props !== undefined && node.props['data-vibe-overlay'] === 'task-create'),
      false,
      '「取消」应关掉弹层',
    )
    assert.equal(requests.find((request) => request.url === TASK_CREATE_URL), undefined, '取消不应发 create 请求')
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-workbench'] !== undefined), '主页保留在背后')
    ok('「＋ 新建任务」→ 详情弹层新建模式（字段齐全、无派单 / 会话 / 活动时间线），取消不写盘')
  }

  // B) 空标题只提示；填完标题 / 优先级 / 标签 / 项目 → 一次提交并关弹层。
  {
    const requests = installFetch()
    const { harness, renderFn } = harnessFor()
    let nodes = flatten(await settle(harness, renderFn))
    buttonByLabel(nodes, '＋ 新建任务').props.onClick()
    nodes = flatten(await settle(harness, renderFn))

    buttonByLabel(nodes, '创建任务').props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    assert.ok(textOf(nodes).includes('先填标题。'), '空标题只提示「先填标题。」')
    assert.equal(requests.find((request) => request.url === TASK_CREATE_URL), undefined, '空标题不发 create 请求')
    ok('新建弹层空标题：只提示，不发请求')

    fieldOf(nodes, 'title').props.onChange({ target: { value: '  新待办  ' } })
    nodes = flatten(await settle(harness, renderFn))
    fieldOf(nodes, 'priority').props.onChange({ target: { value: 'high' } })
    nodes = flatten(await settle(harness, renderFn))
    fieldOf(nodes, 'labels').props.onChange({ target: { value: 'ui, bug' } })
    nodes = flatten(await settle(harness, renderFn))
    fieldOf(nodes, 'project').props.onChange({ target: { value: '/tmp/vibe-projects/demo' } })
    nodes = flatten(await settle(harness, renderFn))
    assert.equal(fieldOf(nodes, 'title').props.value, '  新待办  ', '输入原样留在草稿里（提交时才 trim）')
    buttonByLabel(nodes, '创建任务').props.onClick()
    nodes = flatten(await settle(harness, renderFn))

    const created = requests.find((request) => request.url === TASK_CREATE_URL)
    assert.ok(created !== undefined, '点「创建任务」应发 create 请求')
    assert.equal(created.body.title, '新待办', '标题去首尾空白')
    assert.equal(created.body.statusGroup, 'backlog', '默认进「待办」组（不自动派单）')
    assert.equal(created.body.priority, 'high', '优先级一起提交')
    assert.deepEqual(created.body.labels, ['ui', 'bug'], '标签按逗号拆分')
    assert.equal(created.body.projectPath, '/tmp/vibe-projects/demo', '项目一起提交')
    assert.equal(created.body.body, undefined, '正文留空时不提交空字段')
    assert.ok(typeof created.body.clientToken === 'string' && created.body.clientToken !== '', '带幂等 token（与看板 create 同一口径）')
    assert.equal(
      nodes.some((node) => node.props !== undefined && node.props['data-vibe-overlay'] === 'task-create'),
      false,
      '创建成功后弹层应关闭',
    )
    assert.ok(textOf(nodes).includes('已加入待办：新待办'), '主页给一句确认，实际：' + textOf(nodes))
    ok('新建弹层：标题 / 优先级 / 标签 / 项目一次提交 → 任务库「待办」并关弹层')
  }

  workbenchFixture = null
  globalThis.fetch = originalFetch
}

console.log('11.8 任务正文的 `/` 技能检索（R-79 / 提案 0075）')
{
  const originalFetch = globalThis.fetch
  try {
    const requests = []
    globalThis.fetch = async (url) => {
      const target = String(url)
      requests.push(target)
      if (target.startsWith('/dsh-vibe-studio/tasks/skills?')) {
        return responseOf({
          path: '/tmp/vibe-projects/demo',
          skills: [
            { id: 'project-ui', name: 'project-ui', description: '维护 HTML 页面' },
            { id: 'vibe-studio-plan', name: '计划模式', description: '只做讨论' },
            { nope: true },
          ],
          skillsError: '',
        })
      }
      throw new Error('未预期的请求：' + target)
    }

    // ① Model：按项目读技能（坏条目跳过、名称回落 id），空项目不发请求。
    const fetched = await internals.fetchTaskSkills({ projectPath: '/tmp/vibe-projects/demo' })
    assert.equal(fetched.skills.length, 2)
    assert.deepEqual(fetched.skills.map((skill) => skill.id), ['project-ui', 'vibe-studio-plan'])
    assert.equal(fetched.skillsError, '')
    assert.ok(requests.some((url) => url.startsWith('/dsh-vibe-studio/tasks/skills?project=')), '按项目读技能走 GET /tasks/skills')
    await assert.rejects(() => internals.fetchTaskSkills({ projectPath: '' }), /缺少项目目录/)
    ok('任务技能 Model：GET /tasks/skills 归一化坏条目；空项目先拦（不发请求）')

    // ② View：正文输入 `/` → 菜单列本项目技能 → 选中写回 `/技能id + 空格`，菜单关闭。
    const harness = createRuntime()
    const view = definition.factory(() => harness.runtime)
    const h = harness.runtime.createElement
    const changes = []
    let value = ''
    let projectPath = '/tmp/vibe-projects/demo'
    const renderFn = () => harness.render(h(view.__internals.TaskBodyField, {
      value,
      projectPath,
      onChange: (text) => {
        value = text
        changes.push(text)
      },
    }))
    const bodyOf = (nodes) => nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-field'] === 'body')
    let nodes = flatten(await settle(harness, renderFn))
    assert.ok(bodyOf(nodes) !== undefined, '正文仍是同一个受控 textarea（data-vibe-task-field=body）')
    // v0.69.0 / R-82：触发边界与 DSH 官方一致——紧贴中文的 `/` 不弹，空格 + `/` 才弹。
    bodyOf(nodes).props.onChange({ target: { value: '看/', selectionStart: 2 } })
    nodes = flatten(await settle(harness, renderFn))
    assert.equal(
      nodes.some((node) => node.props?.['data-vibe-ui-mention'] !== undefined),
      false,
      '紧贴中文的 `看/` 不弹菜单（先打一个空格）',
    )
    bodyOf(nodes).props.onChange({ target: { value: '看 /', selectionStart: 4 } })
    nodes = flatten(await settle(harness, renderFn))
    assert.ok(nodes.some((node) => node.props?.['data-vibe-ui-mention'] === 'skill'), '空格 + `/` 弹技能菜单')
    const taskMentionShell = nodes.find((node) => node.props?.['data-vibe-task-mention'] !== undefined)
    assert.equal(taskMentionShell.props['data-vibe-task-mention-place'], 'none', '探针没有真实 DOM：菜单退回「输入框下方整宽」兜底')
    assert.equal(taskMentionShell.props.style, null, '兜底分支不写内联定位（交给样式块的 top/left/right）')
    assert.deepEqual(
      nodes.filter((node) => node.props?.['data-vibe-ui-mention-option'] !== undefined).map((node) => node.props['data-vibe-ui-mention-option']),
      ['project-ui', 'vibe-studio-plan'],
      '候选来自任务所属项目的技能',
    )
    assert.equal(nodes.some((node) => node.props?.['data-vibe-ui-mention'] === 'page'), false, '任务正文不弹 @ 页面菜单')
    nodes.find((node) => node.props?.['data-vibe-ui-mention-option'] === 'project-ui').props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    assert.equal(changes[changes.length - 1], '看 /project-ui ', '选中后把触发区间换成 /技能id + 空格')
    assert.equal(nodes.some((node) => node.props?.['data-vibe-ui-mention'] !== undefined), false, '选中后关菜单')
    ok('任务正文 `/`：技能候选来自项目 → 选中插入纯文本记号 → 关菜单')

    // ③ 降级：没关联项目时不发请求，菜单给「先关联项目」说明；正文与保存不受影响。
    value = ''
    projectPath = ''
    nodes = flatten(await settle(harness, renderFn))
    bodyOf(nodes).props.onChange({ target: { value: '/', selectionStart: 1 } })
    nodes = flatten(await settle(harness, renderFn))
    assert.ok(nodes.some((node) => node.props?.['data-vibe-ui-mention-empty'] !== undefined), '没有候选时给空态，不是空框')
    const note = nodes.find((node) => node.props?.['data-vibe-ui-mention-note'] !== undefined)
    assert.ok(note !== undefined && textOf(flatten(note.children)).includes('先给任务关联项目'), '没关联项目时说明原因')
    ok('任务正文降级：没关联项目 → 空态 + 说明，不阻断输入')
  } finally {
    globalThis.fetch = originalFetch
  }
}

console.log('12. 渲染创建子页（生成计划 → 确认执行）')
{
  const originalFetch = globalThis.fetch
  const calls = []
  const plan = {
    kind: 'create',
    id: 'demo-plugin',
    displayName: '演示插件',
    template: 'dsh-plugin',
    target: '/tmp/vibe-projects/demo-plugin',
    variables: { createdAt: '2026-11-04T00:00:00.000Z' },
    digest: 'digest-abc-123456',
    files: [
      { rel: 'package.json', action: 'write', sha256: 'a' },
      { rel: 'src/index.js', action: 'write', sha256: 'b' },
      { rel: 'README.md', action: 'skip', reason: '已存在，零覆盖' },
    ],
    manifest: { action: 'write' },
    git: { enabled: true, init: true, hook: true },
    warnings: [],
  }
  const routes = {
    run: 0,
    state: 0,
    cancel: 0,
  }
  globalThis.fetch = async (url, init) => {
    calls.push({ url, body: init !== undefined && typeof init.body === 'string' ? JSON.parse(init.body) : null })
    if (url === LIST_URL) {
      return responseOf({
        parent: '/tmp/vibe-projects',
        projects: [],
        skills: [
          { id: 'project-status', name: 'project-status', description: '项目状态库', templates: ['dsh-plugin', 'obsidian-plugin'] },
        ],
        warnings: [],
      })
    }
    if (url === PLAN_URL || url === APPLY_URL) {
      routes.run += 1
      return responseOf({ jobId: url === PLAN_URL ? 'job-plan' : 'job-apply' })
    }
    if (url.startsWith(JOBS_URL)) {
      routes.state += 1
      const isPlan = url.includes('job-plan')
      if (isPlan) {
        return responseOf({
          jobId: 'job-plan',
          status: 'done',
          next: 2,
          lines: ['计划就绪：待写 2 个文件，跳过 1 个。'],
          result: { plan },
        })
      }
      return responseOf({
        jobId: 'job-apply',
        status: 'done',
        next: 4,
        lines: ['开始执行计划：/tmp/vibe-projects/demo-plugin', '完成：写入 2，跳过 1。'],
        result: { ...{ changed: 2, skipped: 1 }, plan },
      })
    }
    throw new Error('未预期的请求：' + url)
  }

  const harness = createRuntime()
  const view = definition.factory(() => harness.runtime)
  const h = harness.runtime.createElement
  const renderFn = () => harness.render(h(view.__internals.StudioPanel))
  let nodes = flatten(await settle(harness, renderFn))

  buttonByLabel(nodes, '新建项目').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  const idField = fieldByKey(nodes, 'id')
  assert.ok(idField !== undefined, '缺少项目名称输入框')
  idField.props.onChange({ target: { value: 'demo-plugin' } })
  nodes = flatten(await settle(harness, renderFn))
  fieldByKey(nodes, 'displayName').props.onChange({ target: { value: '演示插件' } })
  nodes = flatten(await settle(harness, renderFn))
  let text = textOf(nodes)
  assert.ok(text.includes('/tmp/vibe-projects/demo-plugin'))
  ok('填表：配了父目录时目标位置按「父目录 + 项目名称」预览（不重复规则）')

  const defaultStatusBox = nodes.find((node) => node.props !== undefined && node.props['data-vibe-skill'] === 'project-status')
  assert.ok(defaultStatusBox !== undefined, '创建表单应列出 project-status 技能')
  assert.equal(defaultStatusBox.props.checked, true, '新项目默认勾选 project-status（R-28）')
  ok('创建表单默认勾选 project-status（工作台状态库技能），用户可取消')

  buttonByLabel(nodes, '生成计划').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 800))
  text = textOf(nodes)
  assert.ok(text.includes('确认执行'))
  assert.ok(text.includes('将写入 2 个，跳过 1 个（零覆盖）'))
  assert.ok(text.includes('计划预览'))
  assert.ok(text.includes('digest-abc-1…'))
  ok('生成计划 → 计划预览：目标目录 / 文件统计 / 摘要 / 确认执行')

  const runPlanCall = calls.filter((call) => call.url === PLAN_URL)[0]
  assert.deepEqual(runPlanCall.body, {
    kind: 'create',
    input: { id: 'demo-plugin', displayName: '演示插件', git: true, skills: ['project-status'] },
  })
  ok('plan 请求形状：POST /projects/operations/plan { kind, input }')

  assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-plan-rows'] === '4'))
  ok('计划文件树按目录拍平渲染（4 行：3 个文件 + src/ 目录）')

  buttonByLabel(nodes, '确认执行').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 800))
  text = textOf(nodes)
  assert.ok(text.includes('已创建：写入 2 个文件，跳过 1 个'), '实际渲染：' + text)
  assert.ok(text.includes('回到看板'))
  ok('确认执行 → 完成态：写入 / 跳过统计与目标目录')

  const applyCall = calls.filter((call) => call.url === APPLY_URL)[0]
  assert.equal(applyCall.body.kind, 'create')
  assert.equal(applyCall.body.input.planDigest, 'digest-abc-123456')
  assert.equal(applyCall.body.input.createdAt, '2026-11-04T00:00:00.000Z')
  ok('apply 请求带同一份计划的摘要与 createdAt（INV-5）')

  buttonByLabel(nodes, '回到看板').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  text = textOf(nodes)
  assert.equal(titleOf(nodes), '工作台')
  assert.ok(text.includes('还没有被管理的项目'))
  ok('回到看板：重新读取项目清单（新建后能看到新项目）')

  globalThis.fetch = originalFetch
}

console.log('12.5 模板选择（R-3）')
{
  const originalFetch = globalThis.fetch
  const calls = []
  const plan = {
    kind: 'create',
    id: 'demo-obsidian',
    displayName: 'Obsidian 演示',
    template: 'obsidian-plugin',
    templateLabel: 'Obsidian 插件',
    target: '/tmp/vibe-projects/demo-obsidian',
    variables: { createdAt: '2026-11-04T00:00:00.000Z' },
    digest: 'digest-obsidian-1',
    files: [{ rel: 'manifest.json', action: 'write', sha256: 'a' }],
    links: [{ rel: '.dsh/skills/obsidian-cli', target: '../../skills/obsidian-cli', action: 'write' }],
    skills: ['obsidian-cli'],
    manifest: { action: 'write' },
    git: { enabled: true, init: true, hook: true },
    warnings: [],
  }
  globalThis.fetch = async (url, init) => {
    calls.push({ url, body: init !== undefined && typeof init.body === 'string' ? JSON.parse(init.body) : null })
    if (url === LIST_URL) {
      return responseOf({
        parent: '/tmp/vibe-projects',
        projects: [],
        templates: [
          { id: 'dsh-plugin', label: 'DSH 插件', description: '' },
          { id: 'obsidian-plugin', label: 'Obsidian 插件', description: '' },
        ],
        skills: [
          { id: 'obsidian-cli', name: 'obsidian-cli', description: 'CLI 技能', templates: ['obsidian-plugin'] },
        ],
        warnings: [],
      })
    }
    if (url === PLAN_URL) return responseOf({ jobId: 'job-plan-template' })
    if (url.startsWith(JOBS_URL)) {
      return responseOf({ jobId: 'job-plan-template', status: 'done', next: 1, lines: [], result: { plan } })
    }
    throw new Error('未预期的请求：' + url)
  }
  const harness = createRuntime()
  const view = definition.factory(() => harness.runtime)
  const h = harness.runtime.createElement
  const renderFn = () => harness.render(h(view.__internals.StudioPanel))
  let nodes = flatten(await settle(harness, renderFn))
  buttonByLabel(nodes, '新建项目').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  fieldByKey(nodes, 'id').props.onChange({ target: { value: 'demo-obsidian' } })
  nodes = flatten(await settle(harness, renderFn))
  fieldByKey(nodes, 'displayName').props.onChange({ target: { value: 'Obsidian 演示' } })
  nodes = flatten(await settle(harness, renderFn))
  const select = nodes.find((node) => node.type === 'select' && node.props !== undefined && node.props['data-vibe-field'] === 'template')
  assert.ok(select !== undefined, '缺少模板下拉')
  select.props.onChange({ target: { value: 'obsidian-plugin' } })
  nodes = flatten(await settle(harness, renderFn))
  const skillBox = nodes.find((node) => node.type === 'input' && node.props !== undefined && node.props['data-vibe-skill'] === 'obsidian-cli')
  assert.ok(skillBox !== undefined, '选 Obsidian 模板后应出现适用技能')
  skillBox.props.onChange({ target: { checked: true } })
  nodes = flatten(await settle(harness, renderFn))
  buttonByLabel(nodes, '生成计划').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 800))
  const runCall = calls.filter((call) => call.url === PLAN_URL)[0]
  assert.equal(runCall.body.input.template, 'obsidian-plugin')
  assert.deepEqual(runCall.body.input.skills, ['obsidian-cli'])
  const previewText = textOf(nodes)
  assert.ok(previewText.includes('obsidian-plugin'))
  assert.ok(previewText.includes('obsidian-cli'))
  assert.ok(previewText.includes('.dsh/skills/obsidian-cli'))
  ok('改选模板 + 勾技能 → plan 入参带 template / skills，预览显示技能与 .dsh 链接行')

  globalThis.fetch = originalFetch
}

console.log('13. 渲染创建失败与取消')
{
  const originalFetch = globalThis.fetch
  {
    const calls = []
    globalThis.fetch = async (url, init) => {
      calls.push({ url, body: init !== undefined && typeof init.body === 'string' ? JSON.parse(init.body) : null })
      if (url === LIST_URL) return responseOf({ parent: '/tmp/vibe-projects', projects: [], warnings: [] })
      if (url === PLAN_URL) {
        return failureResponse('TARGET_EXISTS', '目标目录已存在且非空；请换一个项目名，或对已有目录使用「纳管」。')
      }
      throw new Error('未预期的请求：' + url)
    }
    const harness = createRuntime()
    const view = definition.factory(() => harness.runtime)
    const h = harness.runtime.createElement
    const renderFn = () => harness.render(h(view.__internals.StudioPanel))
    let nodes = flatten(await settle(harness, renderFn))
    buttonByLabel(nodes, '新建项目').props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    fieldByKey(nodes, 'id').props.onChange({ target: { value: 'demo-plugin' } })
    nodes = flatten(await settle(harness, renderFn))
    fieldByKey(nodes, 'displayName').props.onChange({ target: { value: '演示插件' } })
    nodes = flatten(await settle(harness, renderFn))
    buttonByLabel(nodes, '生成计划').props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    const text = textOf(nodes)
    assert.ok(text.includes('创建失败'))
    assert.ok(text.includes('目标目录已存在且非空'))
    assert.ok(text.includes('换一个项目名称'))
    assert.ok(text.includes('返回修改'))
    ok('host 拒绝（TARGET_EXISTS）→ 失败态：原样展示 host 文案 + 按 code 的提示')
  }

  {
    const calls = []
    globalThis.fetch = async (url, init) => {
      calls.push({ url, body: init !== undefined && typeof init.body === 'string' ? JSON.parse(init.body) : null })
      if (url === LIST_URL) return responseOf({ parent: '/tmp/vibe-projects', projects: [], warnings: [] })
      if (url === PLAN_URL) return responseOf({ jobId: 'job-slow' })
      if (url.startsWith(JOBS_URL)) {
        return responseOf({ jobId: 'job-slow', status: 'running', next: 1, lines: ['开始执行计划：/tmp/vibe-projects/demo-plugin'] })
      }
      if (url === CANCEL_URL) {
        return responseOf({ jobId: 'job-slow', status: 'cancelled' })
      }
      throw new Error('未预期的请求：' + url)
    }
    const harness = createRuntime()
    const view = definition.factory(() => harness.runtime)
    const h = harness.runtime.createElement
    const renderFn = () => harness.render(h(view.__internals.StudioPanel))
    let nodes = flatten(await settle(harness, renderFn))
    buttonByLabel(nodes, '新建项目').props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    fieldByKey(nodes, 'id').props.onChange({ target: { value: 'demo-plugin' } })
    nodes = flatten(await settle(harness, renderFn))
    fieldByKey(nodes, 'displayName').props.onChange({ target: { value: '演示插件' } })
    nodes = flatten(await settle(harness, renderFn))
    buttonByLabel(nodes, '生成计划').props.onClick()
    nodes = flatten(await settleAfter(harness, renderFn, 900))
    let text = textOf(nodes)
    assert.ok(text.includes('正在生成计划'))
    assert.ok(text.includes('开始执行计划'))
    assert.ok(nodes.some((node) => node.props !== undefined && typeof node.props['data-vibe-log'] === 'string'))
    ok('任务运行中：状态文案 + 逐行日志 + 取消按钮')

    const cancelButton = buttonByLabel(nodes, '取消任务')
    assert.ok(cancelButton !== undefined, '运行中应提供取消按钮')
    await cancelButton.props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    text = textOf(nodes)
    assert.ok(text.includes('已取消'))
    assert.ok(calls.some((call) => call.url === CANCEL_URL && call.body.jobId === 'job-slow'))
    ok('点「取消任务」→ POST /cancel，界面进入已取消态（不再产生新写盘）')
  }

  globalThis.fetch = originalFetch
}

console.log('14. 纳管 Model（必填 / apply 入参 / 详情读取）')
{
  const empty = internals.emptyAdoptForm()
  assert.deepEqual(empty, { path: '', displayName: '', template: '', skills: [], mergeManifest: false })
  assert.equal(internals.adoptIssuesOf(empty).length, 1)
  assert.equal(internals.adoptIssuesOf({ path: '/tmp/p/demo' }).length, 0)
  ok('纳管表单只判必填：路径为空才提示（存在性与 id 规则交给引擎，INV-1）')

  assert.deepEqual(
    internals.adoptApplyInputOf(
      { path: ' /tmp/p/demo ', displayName: ' 演示 ' },
      { digest: 'digest-1', createdAt: '2026-11-04T00:00:00.000Z' },
    ),
    { path: '/tmp/p/demo', displayName: '演示', planDigest: 'digest-1', createdAt: '2026-11-04T00:00:00.000Z' },
  )
  assert.deepEqual(
    internals.adoptApplyInputOf({ path: '/tmp/p/demo' }, { digest: 'digest-1' }),
    { path: '/tmp/p/demo', planDigest: 'digest-1', createdAt: '' },
  )
  ok('apply 入参带同一份计划摘要与 createdAt；显示名称只在非空时传（INV-5）')

  const withTemplate = internals.adoptApplyInputOf({ path: '/tmp/p/demo', template: 'obsidian-plugin' }, { digest: 'digest-1' })
  assert.equal(withTemplate.template, 'obsidian-plugin')
  assert.equal('template' in internals.adoptApplyInputOf({ path: '/tmp/p/demo' }, { digest: 'digest-1' }), false)
  ok('纳管模板入参：显式选了模板才传；已有 manifest 时以 manifest 为准（host 判定）')

  const withSkills = internals.adoptApplyInputOf({ path: '/tmp/p/demo', skills: ['obsidian-cli'], mergeManifest: true }, { digest: 'digest-1' })
  assert.deepEqual(withSkills.skills, ['obsidian-cli'])
  assert.equal(withSkills.mergeManifest, true)
  assert.equal('skills' in internals.adoptApplyInputOf({ path: '/tmp/p/demo' }, { digest: 'digest-1' }), false)
  ok('纳管技能入参：skills 非空才传；mergeManifest 只在勾选时传（B 加强版默认不改 manifest）')

  // R-31：覆盖白名单是可选第三参；空 / 缺省时不带字段（向后兼容），非空时去空、去重后原样传给 host。
  const withOverwrite = internals.adoptApplyInputOf(
    { path: '/tmp/p/demo' },
    { digest: 'digest-1' },
    ['README.md', 'README.md', '', ' package.json ', 42, null],
  )
  assert.deepEqual(withOverwrite.overwrite, ['README.md', 'package.json'])
  assert.equal('overwrite' in internals.adoptApplyInputOf({ path: '/tmp/p/demo' }, { digest: 'digest-1' }, []), false)
  assert.equal('overwrite' in internals.adoptApplyInputOf({ path: '/tmp/p/demo' }, { digest: 'digest-1' }, ['  ']), false)
  assert.equal('overwrite' in internals.adoptApplyInputOf({ path: '/tmp/p/demo' }, { digest: 'digest-1' }), false)
  ok('纳管 apply 入参 overwrite（R-31）：非空才带、去重去空；缺省 / 空数组不带字段（默认零覆盖）')

  let captured = null
  const detail = await internals.fetchProjectDetail({
    path: '/tmp/vibe projects/demo',
    fetchImpl: async (url, init) => {
      captured = { url, init }
      return responseOf({
        path: '/tmp/vibe projects/demo',
        dirName: 'demo',
        managed: false,
        manifest: null,
        manifestError: '',
        plan: {
          kind: 'adopt',
          target: '/tmp/vibe projects/demo',
          digest: 'digest-detail',
          variables: { createdAt: '2026-11-04T00:00:00.000Z' },
          files: [{ rel: 'README.md', action: 'skip', reason: '已存在，零覆盖' }],
          manifest: { action: 'write' },
          git: { enabled: true, init: true, hook: true },
        },
        warning: '',
      })
    },
  })
  assert.equal(captured.url, ITEM_URL + '?path=%2Ftmp%2Fvibe%20projects%2Fdemo')
  assert.equal(captured.init.method, 'GET')
  assert.equal(detail.managed, false)
  assert.equal(detail.plan.digest, 'digest-detail')
  assert.equal(detail.plan.createdAt, '2026-11-04T00:00:00.000Z')
  assert.deepEqual(internals.planStats(detail.plan), { write: 0, skip: 1, conflict: 0, total: 1 })
  ok('详情读取：GET /project?path= 编码路径，managed / 差异计划 / createdAt 归一化')

  const unavailable = await internals.fetchProjectDetail({
    path: '/tmp/p/demo',
    fetchImpl: async () => responseOf({ managed: false, plan: null, warning: '目录名不是合法项目 id；请改名后重试。' }),
  })
  assert.equal(unavailable.plan, null)
  assert.equal(unavailable.warning, '目录名不是合法项目 id；请改名后重试。')
  await assert.rejects(
    () => internals.fetchProjectDetail({ path: '', fetchImpl: async () => responseOf({}) }),
    (error) => error.code === 'INVALID_INPUT',
  )
  assert.ok(internals.errorHintOf({ code: 'PLAN_UNAVAILABLE' }).includes('补齐计划'))
  ok('无法生成计划时 plan=null + warning；空路径同步 INVALID_INPUT；错误码有下一步提示')

  let previewUrl = ''
  await internals.fetchProjectDetail({
    path: '/tmp/p/demo',
    template: 'obsidian-plugin',
    skills: ['obsidian-cli', 'project-guide'],
    mergeManifest: true,
    displayName: ' 我的插件 ',
    fetchImpl: async (url) => {
      previewUrl = url
      return responseOf({ managed: true, plan: { digest: 'digest-preview', files: [] }, warning: '' })
    },
  })
  assert.ok(previewUrl.includes('template=obsidian-plugin'))
  assert.ok(previewUrl.includes('skills=obsidian-cli%2Cproject-guide'))
  assert.ok(previewUrl.includes('mergeManifest=1'))
  assert.ok(previewUrl.includes('displayName=' + encodeURIComponent('我的插件')))
  ok('纳管预览 URL 带模板 / 技能 / 合并标记 / 显示名称（预览与执行必须同一摘要口径）')
}

console.log('15. 渲染纳管子页（候选 → 差异预览 → 确认补齐）')
{
  const originalFetch = globalThis.fetch
  const calls = []
  const plan = {
    kind: 'adopt',
    id: 'legacy-plugin',
    displayName: 'legacy-plugin',
    template: 'dsh-plugin',
    target: '/tmp/vibe-projects/legacy-plugin',
    variables: { createdAt: '2026-11-04T00:00:00.000Z' },
    digest: 'digest-adopt-123456',
    files: [
      { rel: 'README.md', action: 'skip', reason: '已存在，零覆盖' },
      { rel: 'AGENTS.md', action: 'write', sha256: 'a' },
      { rel: '.gitignore', action: 'write', sha256: 'b' },
    ],
    manifest: { action: 'write' },
    git: { enabled: true, init: true, hook: true },
    warnings: [],
  }
  globalThis.fetch = async (url, init) => {
    calls.push({ url, body: init !== undefined && typeof init.body === 'string' ? JSON.parse(init.body) : null })
    if (url === LIST_URL) {
      return responseOf({
        parent: '/tmp/vibe-projects',
        projects: [],
        candidates: [{ dirName: 'legacy-plugin', path: '/tmp/vibe-projects/legacy-plugin' }],
        warnings: [],
      })
    }
    if (url.startsWith(ITEM_URL + '?')) {
      return responseOf({
        path: '/tmp/vibe-projects/legacy-plugin',
        dirName: 'legacy-plugin',
        managed: false,
        manifest: null,
        manifestError: '',
        plan,
        warning: '',
      })
    }
    if (url === APPLY_URL) {
      return responseOf({ jobId: 'job-adopt' })
    }
    if (url.startsWith(JOBS_URL)) {
      return responseOf({
        jobId: 'job-adopt',
        status: 'done',
        next: 3,
        lines: ['写入 AGENTS.md', '跳过 README.md（已存在，零覆盖）', '完成：写入 2，跳过 1。'],
        result: { changed: 2, skipped: 1, plan },
      })
    }
    throw new Error('未预期的请求：' + url)
  }

  const harness = createRuntime()
  const view = definition.factory(() => harness.runtime)
  const h = harness.runtime.createElement
  const renderFn = () => harness.render(h(view.__internals.StudioPanel))
  let nodes = await openAdoptFromHome(harness, renderFn)
  let text = textOf(nodes)
  assert.ok(text.includes('纳管已有项目'))
  assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-page'] === 'adopt-form'))
  assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-candidates'] === '1'))
  ok('点「纳管已有项目」→ 纳管子页；候选目录来自 /projects 的 candidates（不再只给说明）')

  buttonByLabel(nodes, '生成差异预览').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  text = textOf(nodes)
  assert.ok(text.includes('请从候选列表选择目录'))
  assert.equal(calls.some((call) => call.url.startsWith(ITEM_URL + '?')), false)
  ok('空路径点「生成差异预览」→ 只提示必填，不发请求')

  const candidate = nodes.find(
    (node) => node.props !== undefined && node.props['data-vibe-candidate'] === '/tmp/vibe-projects/legacy-plugin',
  )
  assert.ok(candidate !== undefined, '缺少候选目录按钮')
  candidate.props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  assert.equal(fieldByKey(nodes, 'path').props.value, '/tmp/vibe-projects/legacy-plugin')
  ok('点候选目录 → 目标路径自动填入（候选只是选择器，判定仍由引擎给）')

  buttonByLabel(nodes, '生成差异预览').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 150))
  text = textOf(nodes)
  assert.ok(text.includes('未纳管（补齐后将写入 vibe-studio.json）'))
  assert.ok(text.includes('将写入 2 个，跳过 1 个（零覆盖）'))
  assert.ok(text.includes('digest-adopt…'))
  assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-plan-rows'] === '3'))
  ok('生成差异预览 → 只读预览页：归属 / 文件统计 / 摘要 / 计划树')

  const detailCall = calls.find((call) => call.url.startsWith(ITEM_URL + '?'))
  assert.ok(detailCall.url.includes(encodeURIComponent('/tmp/vibe-projects/legacy-plugin')))
  assert.equal(calls.some((call) => call.url === PLAN_URL || call.url === APPLY_URL), false)
  ok('预览阶段零写请求：只 GET /projects/item，POST /projects/operations/* 尚未出现（INV-5）')

  buttonByLabel(nodes, '确认补齐').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 800))
  text = textOf(nodes)
  assert.ok(text.includes('已纳管：写入 2 个文件，跳过 1 个（零覆盖）'), '实际渲染：' + text)
  const applyCall = calls.filter((call) => call.url === APPLY_URL)[0]
  assert.equal(applyCall.body.kind, 'adopt')
  assert.deepEqual(applyCall.body.input, {
    path: '/tmp/vibe-projects/legacy-plugin',
    planDigest: 'digest-adopt-123456',
    createdAt: '2026-11-04T00:00:00.000Z',
  })
  ok('确认补齐 → POST /projects/operations/apply { kind: adopt }，带同一份摘要与 createdAt')

  buttonByLabel(nodes, '回到看板').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  assert.equal(titleOf(nodes), '工作台')
  ok('回到看板：重新读取清单（纳管成功后项目从 candidates 消失、出现在卡片里）')

  globalThis.fetch = originalFetch
}

console.log('15.5 纳管预览的技能组与合并开关（R-4）')
{
  const originalFetch = globalThis.fetch
  const urls = []
  const plan = {
    kind: 'adopt',
    id: 'managed-plugin',
    displayName: '已管理插件',
    template: 'obsidian-plugin',
    target: '/tmp/vibe-projects/managed-plugin',
    variables: { createdAt: '2026-11-04T00:00:00.000Z' },
    digest: 'digest-managed-1',
    files: [{ rel: 'README.md', action: 'skip', reason: '已存在，零覆盖' }],
    links: [{ rel: '.dsh/skills/obsidian-cli', target: '../../skills/obsidian-cli', action: 'write' }],
    skills: ['obsidian-cli'],
    manifest: { action: 'skip' },
    git: { enabled: true, init: false, hook: false },
    warnings: [],
  }
  globalThis.fetch = async (url, init) => {
    urls.push({ url, body: init !== undefined && typeof init.body === 'string' ? JSON.parse(init.body) : null })
    if (url === LIST_URL) {
      return responseOf({
        parent: '/tmp/vibe-projects',
        projects: [],
        candidates: [],
        templates: [{ id: 'obsidian-plugin', label: 'Obsidian 插件', description: '' }],
        skills: [{ id: 'obsidian-cli', name: 'obsidian-cli', description: 'CLI 技能', templates: ['obsidian-plugin'] }],
        warnings: [],
      })
    }
    if (url.startsWith(ITEM_URL + '?')) {
      return responseOf({ path: '/tmp/vibe-projects/managed-plugin', dirName: 'managed-plugin', managed: true, manifest: { id: 'managed-plugin', displayName: '已管理插件', template: 'obsidian-plugin' }, manifestError: '', plan, warning: '' })
    }
    throw new Error('未预期的请求：' + url)
  }
  const harness = createRuntime()
  const view = definition.factory(() => harness.runtime)
  const h = harness.runtime.createElement
  const renderFn = () => harness.render(h(view.__internals.StudioPanel))
  let nodes = await openAdoptFromHome(harness, renderFn)
  fieldByKey(nodes, 'path').props.onChange({ target: { value: '/tmp/vibe-projects/managed-plugin' } })
  nodes = flatten(await settle(harness, renderFn))
  buttonByLabel(nodes, '生成差异预览').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 800))
  const text = textOf(nodes)
  assert.ok(text.includes('已纳管'))
  assert.ok(text.includes('obsidian-cli'))
  assert.ok(text.includes('.dsh/skills/obsidian-cli'))
  assert.ok(text.includes('链接'))
  ok('纳管预览：归属 / 技能组 / .dsh 链接行都在计划里可见')

  const mergeToggle = nodes.find((node) => node.type === 'input' && node.props !== undefined && node.props['data-vibe-field'] === 'mergeManifest')
  assert.ok(mergeToggle !== undefined, '已管理项目应出现「同时合并 manifest.skills」开关')
  mergeToggle.props.onChange({ target: { checked: true } })
  nodes = flatten(await settleAfter(harness, renderFn, 800))
  const previewCalls = urls.filter((call) => call.url.startsWith(ITEM_URL + '?'))
  assert.ok(previewCalls.length >= 2, '切换合并开关应重新生成预览')
  assert.ok(previewCalls[previewCalls.length - 1].url.includes('mergeManifest=1'))
  ok('勾选合并 → 重新请求预览并带 mergeManifest=1（摘要随口径变化）')

  globalThis.fetch = originalFetch
}

console.log('15.6 纳管预览带上显示名称（R-30）')
{
  const originalFetch = globalThis.fetch
  const calls = []
  const plan = {
    kind: 'adopt',
    id: 'named-plugin',
    displayName: '我的插件',
    template: 'dsh-plugin',
    target: '/tmp/vibe-projects/named-plugin',
    variables: { createdAt: '2026-11-06T00:00:00.000Z' },
    digest: 'digest-named-abcdef',
    files: [{ rel: 'README.md', action: 'write', sha256: 'a' }],
    links: [],
    skills: [],
    manifest: { action: 'write' },
    git: { enabled: true, init: true, hook: true },
    warnings: [],
  }
  globalThis.fetch = async (url, init) => {
    calls.push({ url, body: init !== undefined && typeof init.body === 'string' ? JSON.parse(init.body) : null })
    if (url === LIST_URL) {
      return responseOf({
        parent: '/tmp/vibe-projects',
        projects: [],
        candidates: [{ dirName: 'named-plugin', path: '/tmp/vibe-projects/named-plugin' }],
        templates: [{ id: 'dsh-plugin', label: 'DSH 插件', description: '' }],
        skills: [],
        warnings: [],
      })
    }
    if (url.startsWith(ITEM_URL + '?')) {
      return responseOf({
        path: '/tmp/vibe-projects/named-plugin',
        dirName: 'named-plugin',
        managed: false,
        manifest: null,
        manifestError: '',
        plan,
        warning: '',
      })
    }
    if (url === APPLY_URL) return responseOf({ jobId: 'job-named' })
    if (url.startsWith(JOBS_URL)) {
      return responseOf({
        jobId: 'job-named',
        status: 'done',
        next: 1,
        lines: ['完成：写入 1，跳过 0。'],
        result: { changed: 1, skipped: 0, plan },
      })
    }
    throw new Error('未预期的请求：' + url)
  }

  const harness = createRuntime()
  const view = definition.factory(() => harness.runtime)
  const h = harness.runtime.createElement
  const renderFn = () => harness.render(h(view.__internals.StudioPanel))
  let nodes = await openAdoptFromHome(harness, renderFn)
  const candidate = nodes.find(
    (node) => node.props !== undefined && node.props['data-vibe-candidate'] === '/tmp/vibe-projects/named-plugin',
  )
  assert.ok(candidate !== undefined, '缺少候选目录按钮')
  candidate.props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  fieldByKey(nodes, 'displayName').props.onChange({ target: { value: '我的插件' } })
  nodes = flatten(await settle(harness, renderFn))

  buttonByLabel(nodes, '生成差异预览').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 150))
  const previewCall = calls.filter((call) => call.url.startsWith(ITEM_URL + '?'))[0]
  assert.ok(previewCall !== undefined, '预览阶段应请求 GET /projects/item')
  assert.ok(previewCall.url.includes('displayName=' + encodeURIComponent('我的插件')), '预览 URL：' + previewCall.url)
  ok('填显示名称 → 预览请求带 displayName（预览与执行同一份输入，R-30）')

  buttonByLabel(nodes, '确认补齐').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 800))
  const applyCall = calls.filter((call) => call.url === APPLY_URL)[0]
  assert.ok(applyCall !== undefined, '确认补齐应发 apply')
  assert.equal(applyCall.body.input.displayName, '我的插件')
  assert.equal(applyCall.body.input.planDigest, 'digest-named-abcdef')
  assert.equal(applyCall.body.input.createdAt, '2026-11-06T00:00:00.000Z')
  ok('确认补齐的 apply 带同一个显示名称 + 预览的摘要与 createdAt（不再 PLAN_STALE）')

  globalThis.fetch = originalFetch
}

console.log('15.7 纳管内容冲突与覆盖授权（R-31）')
{
  const originalFetch = globalThis.fetch
  const CONFLICT_PATH = '/tmp/vibe-projects/conflict-plugin'
  // host 给的冲突事实：同名的两个普通文件 + 一个非普通文件（writable=false，永不可覆盖）+ 一个内容一致的跳过。
  const conflictPlan = {
    kind: 'adopt',
    id: 'conflict-plugin',
    displayName: 'conflict-plugin',
    template: 'dsh-plugin',
    target: CONFLICT_PATH,
    variables: { createdAt: '2026-11-06T00:00:00.000Z' },
    digest: 'digest-conflict-123456',
    files: [
      { rel: 'package.json', action: 'conflict', existingSha256: 'aaa', size: 10, writable: true, reason: '已存在，内容不一致' },
      { rel: 'README.md', action: 'conflict', existingSha256: 'bbb', size: 20, writable: true, reason: '已存在，内容不一致' },
      { rel: '.git/hooks/pre-commit', action: 'conflict', existingSha256: 'ccc', size: 0, writable: false, reason: '已存在，但不是普通文件，不能覆盖' },
      { rel: 'CHANGELOG.md', action: 'skip', reason: '已存在，内容一致' },
      { rel: 'AGENTS.md', action: 'write', sha256: 'a' },
    ],
    links: [],
    skills: [],
    manifest: { action: 'write' },
    git: { enabled: true, init: true, hook: true },
    warnings: [],
  }

  /** 假 fetch + 渲染环境：纳管预览到冲突计划的完整链路。options.overwritten 用于模拟覆盖过的完成态。 */
  function conflictHarness(options) {
    const opts = options !== null && typeof options === 'object' ? options : {}
    const calls = []
    globalThis.fetch = async (url, init) => {
      calls.push({ url, body: init !== undefined && typeof init.body === 'string' ? JSON.parse(init.body) : null })
      if (url === LIST_URL) {
        return responseOf({
          parent: '/tmp/vibe-projects',
          projects: [],
          candidates: [{ dirName: 'conflict-plugin', path: CONFLICT_PATH }],
          warnings: [],
        })
      }
      if (url.startsWith(ITEM_URL + '?')) {
        return responseOf({
          path: CONFLICT_PATH,
          dirName: 'conflict-plugin',
          managed: false,
          manifest: null,
          manifestError: '',
          plan: conflictPlan,
          warning: '',
        })
      }
      if (url === APPLY_URL) return responseOf({ jobId: 'job-conflict' })
      if (url.startsWith(JOBS_URL)) {
        return responseOf({
          jobId: 'job-conflict',
          status: 'done',
          next: 1,
          lines: ['完成：写入 1，跳过 1。'],
          result: {
            changed: 1,
            skipped: 1,
            ...(typeof opts.overwritten === 'number' ? { overwritten: opts.overwritten } : {}),
            plan: conflictPlan,
          },
        })
      }
      throw new Error('未预期的请求：' + url)
    }
    const harness = createRuntime()
    const view = definition.factory(() => harness.runtime)
    const h = harness.runtime.createElement
    const renderFn = () => harness.render(h(view.__internals.StudioPanel))
    return { calls, harness, view, h, renderFn }
  }

  /** 从主页进纳管子页，选冲突项目候选，生成差异预览（只读）。 */
  async function openConflictPreview(env) {
    let nodes = await openAdoptFromHome(env.harness, env.renderFn)
    const candidate = nodes.find(
      (node) => node.props !== undefined && node.props['data-vibe-candidate'] === CONFLICT_PATH,
    )
    assert.ok(candidate !== undefined, '缺少冲突项目的候选目录按钮')
    candidate.props.onClick()
    nodes = flatten(await settle(env.harness, env.renderFn))
    buttonByLabel(nodes, '生成差异预览').props.onClick()
    return flatten(await settleAfter(env.harness, env.renderFn, 150))
  }

  const conflictRowsOf = (nodes) => nodes.filter(
    (node) => node.props !== undefined && typeof node.props['data-vibe-conflict'] === 'string',
  )
  const conflictRowOf = (nodes, rel) => conflictRowsOf(nodes).find((node) => node.props['data-vibe-conflict'] === rel)
  const selectAllOf = (nodes) => nodes.find(
    (node) => node.props !== undefined && Object.prototype.hasOwnProperty.call(node.props, 'data-vibe-overwrite-all'),
  )

  // —— A：预览渲染冲突区/行数（不可覆盖项 disabled）、默认不勾、统计行与主按钮文案 ——
  {
    const env = conflictHarness()
    let nodes = await openConflictPreview(env)
    const text = textOf(nodes)
    assert.ok(text.includes('将写入 1 个，跳过 1 个（其中 3 个内容不一致，需你确认是否覆盖）'), '实际渲染：' + text)
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-conflicts'] === '3'))
    assert.ok(text.includes('内容不一致（3）'))
    assert.equal(conflictRowsOf(nodes).length, 3)
    assert.deepEqual(
      conflictRowsOf(nodes).map((node) => node.props['data-vibe-conflict']),
      ['package.json', 'README.md', '.git/hooks/pre-commit'],
    )
    assert.deepEqual(
      conflictRowsOf(nodes).map((node) => node.props['data-vibe-conflict-writable']),
      ['true', 'true', 'false'],
    )
    assert.equal(conflictRowsOf(nodes).every((node) => node.props.checked === false), true, '默认全部不勾')
    assert.equal(conflictRowOf(nodes, 'package.json').props.disabled, false)
    const locked = conflictRowOf(nodes, '.git/hooks/pre-commit')
    assert.equal(locked.props.disabled, true, '不可覆盖项必须 disabled')
    assert.equal(typeof locked.props.title, 'string')
    assert.ok(locked.props.title.includes('不能覆盖'), 'disabled 项应有 title 说明')
    assert.equal(selectAllOf(nodes).props.checked, false)
    assert.ok(text.includes('已存在，内容不一致'))
    assert.ok(buttonByLabel(nodes, '确认补齐（不覆盖冲突）') !== undefined, '未勾选时主按钮文案')
    ok('冲突预览：内容不一致（3）区块 + 3 行（不可覆盖项 disabled 且带说明），默认全不勾，统计行与主按钮文案正确')
  }

  // —— B：全选只勾可覆盖项；不可覆盖项即使触发 onChange 也不进白名单 ——
  {
    const env = conflictHarness()
    let nodes = await openConflictPreview(env)
    selectAllOf(nodes).props.onChange({ target: { checked: true } })
    nodes = flatten(await settle(env.harness, env.renderFn))
    assert.equal(conflictRowOf(nodes, 'package.json').props.checked, true)
    assert.equal(conflictRowOf(nodes, 'README.md').props.checked, true)
    assert.equal(conflictRowOf(nodes, '.git/hooks/pre-commit').props.checked, false, '不可覆盖项不进全选')
    assert.ok(buttonByLabel(nodes, '确认补齐并覆盖 2 个') !== undefined)
    // 再点不可覆盖项：toggleOverwrite 应直接忽略（host 的 writable=false 是硬事实）。
    conflictRowOf(nodes, '.git/hooks/pre-commit').props.onChange({ target: { checked: true } })
    nodes = flatten(await settle(env.harness, env.renderFn))
    assert.equal(conflictRowOf(nodes, '.git/hooks/pre-commit').props.checked, false)
    assert.ok(buttonByLabel(nodes, '确认补齐并覆盖 2 个') !== undefined)
    // 取消全选 → 清空，按钮回到「不覆盖冲突」。
    selectAllOf(nodes).props.onChange({ target: { checked: false } })
    nodes = flatten(await settle(env.harness, env.renderFn))
    assert.equal(conflictRowsOf(nodes).every((node) => node.props.checked === false), true)
    assert.ok(buttonByLabel(nodes, '确认补齐（不覆盖冲突）') !== undefined)
    ok('全选 / 取消全选：只勾可覆盖项（不可覆盖项 disabled 且点击被忽略），主按钮文案随选择变化')
  }

  // —— C：勾选后确认补齐 → apply 入参 overwrite 与勾选一致；完成态显示覆盖数 ——
  {
    const env = conflictHarness({ overwritten: 1 })
    let nodes = await openConflictPreview(env)
    conflictRowOf(nodes, 'package.json').props.onChange({ target: { checked: true } })
    nodes = flatten(await settle(env.harness, env.renderFn))
    assert.equal(conflictRowOf(nodes, 'package.json').props.checked, true)
    assert.equal(conflictRowOf(nodes, 'README.md').props.checked, false)
    assert.ok(buttonByLabel(nodes, '确认补齐并覆盖 1 个') !== undefined)
    buttonByLabel(nodes, '确认补齐并覆盖 1 个').props.onClick()
    nodes = flatten(await settleAfter(env.harness, env.renderFn, 800))
    const applyCall = env.calls.filter((call) => call.url === APPLY_URL)[0]
    assert.ok(applyCall !== undefined, '勾选后确认补齐应发 apply')
    assert.deepEqual(applyCall.body.input.overwrite, ['package.json'], 'overwrite 必须与勾选一致')
    assert.equal(applyCall.body.input.planDigest, 'digest-conflict-123456')
    assert.equal(applyCall.body.input.createdAt, '2026-11-06T00:00:00.000Z')
    assert.ok(
      textOf(nodes).includes('已纳管：写入 1 个文件（其中覆盖 1 个），跳过 1 个'),
      '实际渲染：' + textOf(nodes),
    )
    ok('勾选后确认补齐：apply 入参 overwrite 与勾选一致（同一次 preview 的摘要与 createdAt），完成态显示覆盖数')
  }

  // —— D：未勾选时确认补齐 → 入参不含 overwrite（默认零覆盖、向后兼容） ——
  {
    const env = conflictHarness()
    const nodes = await openConflictPreview(env)
    buttonByLabel(nodes, '确认补齐（不覆盖冲突）').props.onClick()
    const doneNodes = flatten(await settleAfter(env.harness, env.renderFn, 800))
    const applyCall = env.calls.filter((call) => call.url === APPLY_URL)[0]
    assert.ok(applyCall !== undefined, '未勾选也能确认补齐（只补缺失项）')
    assert.equal('overwrite' in applyCall.body.input, false, '没有勾选时不得带 overwrite 字段')
    assert.ok(textOf(doneNodes).includes('（零覆盖）'), '实际渲染：' + textOf(doneNodes))
    ok('未勾选时确认补齐：apply 入参不含 overwrite（与旧行为逐字一致，零覆盖）')
  }

  // —— E：设置弹层只读差异标出冲突（仍无写入口；入口在项目详情动作区） ——
  {
    const project = {
      id: 'conflict-plugin',
      path: CONFLICT_PATH,
      dirName: 'conflict-plugin',
      displayName: 'conflict-plugin',
      template: 'dsh-plugin',
      state: 'ready',
    }
    globalThis.fetch = async (url) => {
      if (url === LIST_URL) {
        return responseOf({
          parent: '/tmp/vibe-projects',
          projects: [project],
          candidates: [],
          templates: [{ id: 'dsh-plugin', label: 'DSH 插件', description: '' }],
          skills: [],
          warnings: [],
        })
      }
      if (url.startsWith(ITEM_URL + '?')) {
        return responseOf({
          path: CONFLICT_PATH,
          dirName: 'conflict-plugin',
          managed: true,
          manifest: {
            schema: 1,
            id: 'conflict-plugin',
            displayName: 'conflict-plugin',
            template: 'dsh-plugin',
            skills: [],
            git: { enabled: true, hooks: [] },
            createdAt: '2026-11-06T00:00:00.000Z',
          },
          manifestError: '',
          plan: conflictPlan,
          warning: '',
        })
      }
      throw new Error('未预期的请求：' + url)
    }
    const harness = createRuntime()
    const view = definition.factory(() => harness.runtime)
    const h = harness.runtime.createElement
    const renderFn = () => harness.render(h(view.__internals.StudioPanel))
    let nodes = flatten(await settle(harness, renderFn))
    nodes.find((node) => node.props !== undefined && node.props['data-vibe-project'] === CONFLICT_PATH).props.onClick()
    nodes = flatten(await settleAfter(harness, renderFn, 100))
    // v0.59.0（R-75 / 提案 0071）：设置入口在项目详情动作区 —— 详情页里直接点「设置」。
    nodes.find((node) => node.props !== undefined && node.props['data-vibe-open-settings'] !== undefined).props.onClick()
    nodes = flatten(await settleAfter(harness, renderFn, 100))
    assert.equal(titleOf(nodes), '设置')
    // v0.85.0（画布标注 settings-page）：补齐差异收进单独的 tab，切过去才渲染。
    const conflictDiffTab = settingsTabOf(nodes, 'diff')
    assert.ok(conflictDiffTab !== undefined, '设置弹层应有「补齐差异」tab')
    conflictDiffTab.props.onClick()
    nodes = flatten(await settleAfter(harness, renderFn, 100))
    const text = textOf(nodes)
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-detail-conflicts'] === '3'))
    assert.ok(text.includes('其中 3 个文件内容不一致；去纳管子页可逐项确认覆盖。'), '实际渲染：' + text)
    const conflictTreeRow = nodes.find((node) => node.props !== undefined && node.props['data-vibe-row'] === 'package.json')
    assert.ok(conflictTreeRow !== undefined, '设置页差异树应包含冲突文件行')
    assert.ok(textOf(flatten(conflictTreeRow.children)).includes('冲突'), '冲突行带「冲突」标记')
    assert.equal(buttonByLabel(nodes, '确认补齐') !== undefined, false, '设置弹层不得出现写按钮')
    assert.equal(buttonByLabel(nodes, '确认补齐（不覆盖冲突）') !== undefined, false, '设置弹层不得出现写按钮')
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-detail-diff'] === '1'))
    ok('设置弹层只读差异：标出冲突数量与去处（树里带「冲突」标记），仍无任何写入口')
  }

  globalThis.fetch = originalFetch
}

console.log('16. 渲染纳管失败（计划不可用 / 计划过期）')
{
  const originalFetch = globalThis.fetch
  {
    // 目录名不是合法 id：host 详情回 plan=null + warning，面板停在失败态并原样展示说明。
    globalThis.fetch = async (url) => {
      if (url === LIST_URL) {
        return responseOf({ parent: '/tmp/vibe-projects', projects: [], candidates: [], warnings: [] })
      }
      if (url.startsWith(ITEM_URL + '?')) {
        return responseOf({
          path: '/tmp/vibe-projects/My Project',
          dirName: 'My Project',
          managed: false,
          manifest: null,
          manifestError: '',
          plan: null,
          warning: '目录名不是合法项目 id（小写 kebab-case）；请改名后重试。',
        })
      }
      throw new Error('未预期的请求：' + url)
    }
    const harness = createRuntime()
    const view = definition.factory(() => harness.runtime)
    const h = harness.runtime.createElement
    const renderFn = () => harness.render(h(view.__internals.StudioPanel))
    let nodes = await openAdoptFromHome(harness, renderFn)
    fieldByKey(nodes, 'path').props.onChange({ target: { value: '/tmp/vibe-projects/My Project' } })
    nodes = flatten(await settle(harness, renderFn))
    buttonByLabel(nodes, '生成差异预览').props.onClick()
    nodes = flatten(await settleAfter(harness, renderFn, 150))
    const text = textOf(nodes)
    assert.ok(text.includes('纳管失败'))
    assert.ok(text.includes('目录名不是合法项目 id'))
    assert.ok(text.includes('返回重选'))
    ok('计划不可用（目录名非法）→ 失败态：原样展示 host 说明 + 返回重选')
  }

  {
    // 计划过期：预览后目录被改动，host 同步 409 PLAN_STALE。
    const detailPlan = {
      kind: 'adopt',
      id: 'legacy-plugin',
      displayName: 'legacy-plugin',
      template: 'dsh-plugin',
      target: '/tmp/vibe-projects/legacy-plugin',
      variables: { createdAt: '2026-11-04T00:00:00.000Z' },
      digest: 'digest-adopt-123456',
      files: [{ rel: 'README.md', action: 'write', sha256: 'a' }],
      manifest: { action: 'write' },
      git: { enabled: true, init: true, hook: true },
      warnings: [],
    }
    globalThis.fetch = async (url) => {
      if (url === LIST_URL) {
        return responseOf({
          parent: '/tmp/vibe-projects',
          projects: [],
          candidates: [{ dirName: 'legacy-plugin', path: '/tmp/vibe-projects/legacy-plugin' }],
          warnings: [],
        })
      }
      if (url.startsWith(ITEM_URL + '?')) {
        return responseOf({
          path: '/tmp/vibe-projects/legacy-plugin',
          dirName: 'legacy-plugin',
          managed: false,
          manifest: null,
          manifestError: '',
          plan: detailPlan,
          warning: '',
        })
      }
      if (url === APPLY_URL) {
        return failureResponse('PLAN_STALE', '目标目录或模板已变化，计划已过期；请重新生成计划。')
      }
      throw new Error('未预期的请求：' + url)
    }
    const harness = createRuntime()
    const view = definition.factory(() => harness.runtime)
    const h = harness.runtime.createElement
    const renderFn = () => harness.render(h(view.__internals.StudioPanel))
    let nodes = await openAdoptFromHome(harness, renderFn)
    const candidate = nodes.find(
      (node) => node.props !== undefined && node.props['data-vibe-candidate'] === '/tmp/vibe-projects/legacy-plugin',
    )
    candidate.props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    buttonByLabel(nodes, '生成差异预览').props.onClick()
    nodes = flatten(await settleAfter(harness, renderFn, 150))
    buttonByLabel(nodes, '确认补齐').props.onClick()
    nodes = flatten(await settleAfter(harness, renderFn, 200))
    const text = textOf(nodes)
    assert.ok(text.includes('纳管失败'))
    assert.ok(text.includes('计划已过期'))
    assert.ok(text.includes('请重新生成计划再执行'))
    ok('计划过期（PLAN_STALE）→ 失败态：host 文案 + 重新生成计划的提示')
  }

  globalThis.fetch = originalFetch
}

console.log('17. 创建后在主页看到项目（R-15）')
{
  const originalFetch = globalThis.fetch
  const plan = {
    kind: 'create',
    id: 'demo-plugin',
    displayName: '演示插件',
    template: 'dsh-plugin',
    target: '/tmp/vibe-projects/demo-plugin',
    variables: { createdAt: '2026-11-04T00:00:00.000Z' },
    digest: 'digest-home-123456',
    files: [{ rel: 'package.json', action: 'write', sha256: 'a' }],
    manifest: { action: 'write' },
    git: { enabled: true, init: true, hook: true },
    warnings: [],
  }
  const project = {
    id: 'demo-plugin',
    path: '/tmp/vibe-projects/demo-plugin',
    dirName: 'demo-plugin',
    displayName: '演示插件',
    template: 'dsh-plugin',
    state: 'ready',
    recent: true,
  }
  let created = false
  globalThis.fetch = async (url, init) => {
    if (url === LIST_URL) {
      return responseOf({ parent: '/tmp/vibe-projects', projects: created ? [project] : [], candidates: [], warnings: [] })
    }
    if (url === PLAN_URL || url === APPLY_URL) {
      return responseOf({ jobId: url === PLAN_URL ? 'job-plan' : 'job-apply' })
    }
    if (url.startsWith(JOBS_URL)) {
      if (url.includes('job-plan')) {
        return responseOf({ jobId: 'job-plan', status: 'done', next: 1, lines: ['计划就绪：待写 1 个文件，跳过 0 个。'], result: { plan } })
      }
      created = true
      return responseOf({ jobId: 'job-apply', status: 'done', next: 2, lines: ['写入 package.json', '完成：写入 1，跳过 0。'], result: { changed: 1, skipped: 0, plan } })
    }
    throw new Error('未预期的请求：' + url)
  }

  const harness = createRuntime()
  const view = definition.factory(() => harness.runtime)
  const h = harness.runtime.createElement
  const renderFn = () => harness.render(h(view.__internals.StudioPanel))
  let nodes = flatten(await settle(harness, renderFn))
  buttonByLabel(nodes, '新建项目').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  fieldByKey(nodes, 'id').props.onChange({ target: { value: 'demo-plugin' } })
  nodes = flatten(await settle(harness, renderFn))
  fieldByKey(nodes, 'displayName').props.onChange({ target: { value: '演示插件' } })
  nodes = flatten(await settle(harness, renderFn))
  buttonByLabel(nodes, '生成计划').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 800))
  buttonByLabel(nodes, '确认执行').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 800))
  buttonByLabel(nodes, '回到看板').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  const text = textOf(nodes)
  assert.ok(text.includes('已创建「演示插件」'), '实际渲染：' + text)
  assert.ok(text.includes('已加入全部项目'))
  ok('创建完成回到主页：给一句「已创建 + 已加入全部项目」的确认提示')

  assert.ok(text.includes('演示插件'))
  assert.ok(text.includes('/tmp/vibe-projects/demo-plugin'))
  assert.ok(text.includes('就绪'))
  assert.equal(text.includes('还没有被管理的项目'), false)
  ok('新建的项目出现在「全部项目」里（不再是空态）')

  globalThis.fetch = originalFetch
}

console.log('18. 没配扫描目录也显示最近项目（R-15）')
{
  const originalFetch = globalThis.fetch
  globalThis.fetch = async (url) => {
    if (url === LIST_URL) {
      return responseOf({
        parent: null,
        projects: [
          {
            id: 'recent-demo',
            path: '/tmp/elsewhere/recent-demo',
            dirName: 'recent-demo',
            displayName: '最近演示',
            template: 'dsh-plugin',
            state: 'ready',
            recent: true,
          },
        ],
        candidates: [],
        warnings: ['未配置项目父目录（config.projectParent）。'],
      })
    }
    throw new Error('未预期的请求：' + url)
  }
  const harness = createRuntime()
  const view = definition.factory(() => harness.runtime)
  const h = harness.runtime.createElement
  const renderFn = () => harness.render(h(view.__internals.StudioPanel))
  const nodes = flatten(await settle(harness, renderFn))
  const text = textOf(nodes)
  assert.ok(text.includes('未配置扫描目录'), '实际渲染：' + text)
  assert.ok(text.includes('1 个项目'))
  ok('没配扫描目录但缓存里有项目：meta 行说明扫描目录未配置，仍列出项目数')

  assert.ok(text.includes('最近演示'))
  assert.ok(text.includes('/tmp/elsewhere/recent-demo'))
  assert.equal(text.includes('还没配置项目目录'), false)
  ok('最近项目出现在「全部项目」里，不落回「还没配置项目目录」空态')

  globalThis.fetch = originalFetch
}

console.log('19. 「插件」页配置入口（config.projectParent，v0.10.0）')
{
  // —— Model：取值 / 校验 / 写操作形状（只依赖设置服务契约，不碰宿主文件）——
  assert.equal(internals.CONFIG_NAMESPACE, 'dsh-vibe-studio')
  assert.equal(internals.CONFIG_SLOT, 'plugins.bundle.config')
  assert.equal(internals.CONFIG_FIELD, 'projectParent')
  assert.equal(internals.configParentOf({ status: 'ready', value: { projectParent: ' /tmp/x ' } }), '/tmp/x')
  assert.equal(internals.configParentOf(null), '')
  assert.equal(internals.configStatusOf({ status: 'unavailable' }), 'unavailable')
  assert.equal(internals.configStatusOf({ status: 'loading' }), 'loading')
  assert.equal(internals.parentPathIssueOf('rel').ok, false)
  assert.equal(internals.parentPathIssueOf('/abs').value, '/abs')
  assert.deepEqual(internals.saveParentOpsOf('/abs'), [{ op: 'set', path: ['projectParent'], value: '/abs' }])
  assert.deepEqual(internals.clearParentOpsOf(), [{ op: 'unset', path: ['projectParent'] }])
  ok('配置 Model：命名空间 / 字段 / 取值 / 绝对路径校验 / set 与 unset 写操作')

  // —— 注册：只在宿主暴露配置命名空间时进 plugins.bundle.config（key = bundle 包名）——
  const readySnapshot = { status: 'ready', value: { projectParent: '/tmp/vibe-projects' }, writable: true, revision: 7 }
  const form = {
    snapshot: readySnapshot,
    calls: [],
    getSnapshot() { return this.snapshot },
    subscribe() { return () => {} },
    mutate(ops, revision) {
      this.calls.push({ ops, revision })
      return Promise.resolve(true)
    },
  }
  // 渲染用同一套 hook 运行器：组件里的 h / hooks 必须来自 harness runtime（与前面各节一致）。
  const harness = createRuntime()
  const view = definition.factory(() => harness.runtime)
  const h = harness.runtime.createElement
  const registered = []
  const slots = {
    register(options, component) {
      registered.push({ options, component })
      return () => {}
    },
    inject(name, callback) {
      const dispose = callback()
      return typeof dispose === 'function' ? dispose : () => {}
    },
  }
  let watched = null
  const configForms = {
    get(namespace) {
      assert.equal(namespace, internals.CONFIG_NAMESPACE)
      return form
    },
    whileServed(namespaces, register) {
      watched = namespaces
      return register()
    },
  }
  view.apply({
    slots,
    logger: () => ({ warn() {} }),
    inject(names, callback) {
      if (names.includes('configForms')) {
        callback({ configForms, slots, effect: (fn) => { fn(); return () => {} } })
      }
      return { dispose() {} }
    },
  })
  assert.deepEqual(watched, ['dsh-vibe-studio'])
  const entry = registered.find((item) => item.options.name === 'plugins.bundle.config')
  assert.ok(entry !== undefined, '缺少 plugins.bundle.config 注册')
  assert.equal(entry.options.key, 'dsh-vibe-studio')
  const face = entry.options.inject()
  assert.equal(face.form, form)
  assert.equal(typeof entry.component, 'function')
  ok('注册到「插件」页 plugins.bundle.config：key = bundle 包名，注入面带设置服务的配置 form')

  // —— 渲染 + 交互：当前值 → 编辑 → 保存 → 清除（写操作交给设置服务）——
  globalThis.fetch = async (url) => {
    if (String(url).includes('/tasks/worktree/status')) {
      return responseOf({ enabled: false, available: true, service: true, subprocess: true, maxRunningSessions: 8, maxRunningPerProject: 3 })
    }
    throw new Error('未预期的请求：' + String(url))
  }
  const card = h(entry.component, { view: 'page', form })
  const renderCard = () => harness.render(card)
  let nodes = flatten(await settle(harness, renderCard))

  const inputOf = () => nodes.find((node) => node.type === 'input' && node.props['data-vibe-config-input'] === 'projectParent')
  assert.equal(inputOf().props.value, '/tmp/vibe-projects')
  assert.equal(inputOf().props.disabled, false)
  inputOf().props.onChange({ target: { value: '/tmp/new-projects' } })
  nodes = flatten(await settle(harness, renderCard))
  buttonByLabel(nodes, '保存').props.onClick()
  nodes = flatten(await settleAfter(harness, renderCard, 20))
  assert.deepEqual(form.calls[0], {
    ops: [{ op: 'set', path: ['projectParent'], value: '/tmp/new-projects' }],
    revision: 7,
  })
  assert.ok(textOf(nodes).includes('已保存：项目父目录 = /tmp/new-projects'), '实际渲染：' + textOf(nodes))
  buttonByLabel(nodes, '清除配置').props.onClick()
  nodes = flatten(await settleAfter(harness, renderCard, 20))
  assert.deepEqual(form.calls[1].ops, [{ op: 'unset', path: ['projectParent'] }])
  assert.ok(textOf(nodes).includes('已清除'))
  ok('配置卡片：显示当前值 → 保存发出 set（带 revision）→ 清除发出 unset，反馈文案可见')

  // —— R-32：任务派单 / 工作树配置（服务可用才允许打开开关）——
  assert.deepEqual(internals.worktreeSettingsOf({ value: { autoDispatch: false, maxRunningSessions: 8, maxRunningPerProject: 3, worktreeMode: true } }), {
    autoDispatch: false,
    maxRunningSessions: 8,
    maxRunningPerProject: 3,
    worktreeMode: true,
    // R-83：缺省开着自动提交（只有显式 false 才关）。
    integrateCommit: true,
  })
  assert.equal(internals.worktreeSettingsOf({ value: { integrateCommit: false } }).integrateCommit, false)
  assert.deepEqual(internals.saveWorktreeOpsOf({ autoDispatch: true, maxRunningSessions: 8, maxRunningPerProject: 3, worktreeMode: false }), [
    { op: 'set', path: ['autoDispatch'], value: true },
    { op: 'set', path: ['maxRunningSessions'], value: 8 },
    { op: 'set', path: ['maxRunningPerProject'], value: 3 },
    { op: 'set', path: ['worktreeMode'], value: false },
    { op: 'set', path: ['integrateCommit'], value: true },
  ])
  assert.equal(internals.normalizeWorktreeStatus({ available: true, enabled: true }).available, true)
  assert.equal(internals.normalizeWorktreeStatus({ available: 'yes' }).available, false)
  nodes = flatten(await settleAfter(harness, renderCard, 20))
  const worktreeToggle = nodes.find((node) => node.type === 'input' && node.props['data-vibe-config-input'] === 'worktreeMode')
  assert.ok(worktreeToggle !== undefined, '配置卡应出现工作树开关')
  assert.equal(worktreeToggle.props.disabled, false, '服务可用时开关可点')
  // R-83：自动提交只在工作树模式打开时可用。
  const commitToggleBefore = nodes.find((node) => node.type === 'input' && node.props['data-vibe-config-input'] === 'integrateCommit')
  assert.ok(commitToggleBefore !== undefined, '配置卡应出现「合并成功后自动提交集成结果」开关')
  assert.equal(commitToggleBefore.props.disabled, true, '工作树模式关着时自动提交开关不可点')
  worktreeToggle.props.onChange({ target: { checked: true } })
  nodes = flatten(await settle(harness, renderCard))
  const commitToggle = nodes.find((node) => node.type === 'input' && node.props['data-vibe-config-input'] === 'integrateCommit')
  assert.equal(commitToggle.props.disabled, false, '工作树模式打开后自动提交开关可点')
  assert.equal(commitToggle.props.checked, true, '自动提交默认开着')
  commitToggle.props.onChange({ target: { checked: false } })
  nodes = flatten(await settle(harness, renderCard))
  commitToggle.props.onChange({ target: { checked: true } })
  nodes = flatten(await settle(harness, renderCard))
  buttonByLabel(nodes, '保存派单设置').props.onClick()
  nodes = flatten(await settleAfter(harness, renderCard, 20))
  const lastCall = form.calls[form.calls.length - 1]
  assert.equal(lastCall.ops.length, 5, '保存派单设置写五项')
  assert.equal(lastCall.ops[3].value, true, '工作树开关写入 true')
  assert.equal(lastCall.ops[4].path[0], 'integrateCommit')
  assert.equal(lastCall.ops[4].value, true, '自动提交开关写入 true')
  ok('配置卡：工作树服务可用时可开开关；自动提交默认开、随工作树开关可用，保存一次写五项')

  // —— 非法输入不发写请求；loading / unavailable 有可读降级文案 ——
  const before = form.calls.length
  inputOf().props.onChange({ target: { value: 'relative/path' } })
  nodes = flatten(await settle(harness, renderCard))
  const saveButton = buttonByLabel(nodes, '保存')
  saveButton.props.onClick()
  nodes = flatten(await settle(harness, renderCard))
  assert.equal(form.calls.length, before)
  assert.ok(textOf(nodes).includes('必须是绝对路径'))
  for (const snapshot of [
    { status: 'loading', writable: false, revision: undefined, value: undefined },
    { status: 'unavailable', writable: false, revision: undefined, value: undefined },
  ]) {
    const harnessCase = createRuntime()
    const caseForm = { getSnapshot: () => snapshot, subscribe: () => () => {}, mutate: () => Promise.resolve(false) }
    const tree = await settle(harnessCase, () => harnessCase.render(harnessCase.runtime.createElement(entry.component, { view: 'page', form: caseForm })))
    assert.ok(textOf(flatten(tree)).includes(snapshot.status === 'loading' ? '正在读取插件配置' : '没有提供本插件的配置表单'))
  }
  ok('非法路径不写配置（只提示）；loading / unavailable 两态都有可读文案')

  // —— 降级：没有 configForms 服务（旧宿主）/ 没有 slots.inject 时不注册空卡片、也不抛 ——
  const fallback = []
  client.apply({
    slots: {
      register(options) {
        fallback.push(options.name)
        return () => {}
      }
    },
    logger: () => ({ warn() {} }),
  })
  assert.equal(fallback.includes('plugins.bundle.config'), false)
  assert.doesNotThrow(() => client.apply({ inject: () => { throw new Error('no configForms') } }))
  ok('缺 configForms / 注入失败：不注册空配置卡片、apply 不抛（降级不致命）')
}

console.log('20. 会话交接（R-11 / v0.12.0）')
{
  const originalFetch = globalThis.fetch
  const opened = []

  assert.equal(internals.normalizeHandover(null), null)
  assert.equal(internals.normalizeHandover(undefined), null)
  const unavailable = internals.normalizeHandover({ delivered: false, code: 'SESSION_UNAVAILABLE', message: '宿主没有提供会话服务' })
  assert.equal(unavailable.delivered, false)
  assert.equal(unavailable.code, 'SESSION_UNAVAILABLE')
  assert.ok(internals.handoverIssueOf(unavailable).includes('宿主没有提供会话服务'))
  assert.equal(internals.handoverIssueOf(internals.normalizeHandover({ delivered: true, sessionId: 's1' })), '')
  assert.equal(internals.handoverSessionOf(internals.normalizeHandover({ delivered: true, sessionId: 's1' })), 's1')
  ok('交接 Model：缺失 / 旧 host 容错，未交接带稳定 code 与原因')

  const plan = {
    kind: 'create',
    id: 'demo-plugin',
    displayName: '演示插件',
    template: 'dsh-plugin',
    target: '/tmp/vibe-projects/demo-plugin',
    variables: { createdAt: '2026-11-04T00:00:00.000Z' },
    digest: 'digest-abc-123456',
    files: [{ rel: 'package.json', action: 'write', sha256: 'a' }],
    manifest: { action: 'write' },
    git: { enabled: true, init: true, hook: true },
    warnings: [],
  }

  function fetchFor(applyState) {
    return async (url, init) => {
      if (url === LIST_URL) return responseOf({ parent: '/tmp/vibe-projects', projects: [], warnings: [] })
      if (url === PLAN_URL || url === APPLY_URL) {
        return responseOf({ jobId: url === PLAN_URL ? 'job-plan' : 'job-apply' })
      }
      if (url.startsWith(JOBS_URL)) {
        if (url.includes('job-plan')) {
          return responseOf({ jobId: 'job-plan', status: 'done', next: 2, lines: ['计划就绪'], result: { plan } })
        }
        return responseOf(applyState)
      }
      throw new Error('未预期的请求：' + url)
    }
  }

  async function runCreateFlow(fetchImpl, withService) {
    globalThis.fetch = fetchImpl
    const harness = createRuntime()
    const view = definition.factory(() => harness.runtime)
    // 每个 factory 实例有自己的 uiServices；注入打开会话的探针（缺服务分支传 false）。
    view.__internals.uiServices.openSession = withService === false
      ? undefined
      : (sessionId) => { opened.push(sessionId) }
    const h = harness.runtime.createElement
    const renderFn = () => harness.render(h(view.__internals.StudioPanel))
    let nodes = flatten(await settle(harness, renderFn))
    buttonByLabel(nodes, '新建项目').props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    fieldByKey(nodes, 'id').props.onChange({ target: { value: 'demo-plugin' } })
    nodes = flatten(await settle(harness, renderFn))
    fieldByKey(nodes, 'displayName').props.onChange({ target: { value: '演示插件' } })
    nodes = flatten(await settle(harness, renderFn))
    buttonByLabel(nodes, '生成计划').props.onClick()
    nodes = flatten(await settleAfter(harness, renderFn, 800))
    buttonByLabel(nodes, '确认执行').props.onClick()
    nodes = flatten(await settleAfter(harness, renderFn, 900))
    return { nodes, text: textOf(nodes), harness, renderFn }
  }

  const done = await runCreateFlow(fetchFor({
    jobId: 'job-apply',
    status: 'done',
    next: 4,
    lines: ['开始执行计划：/tmp/vibe-projects/demo-plugin', '完成：写入 2，跳过 1。'],
    result: { changed: 2, skipped: 1, plan },
    handover: { delivered: true, sessionId: 'session-done-1', outcome: 'done', target: plan.target },
  }))
  assert.deepEqual(opened, ['session-done-1'])
  assert.ok(done.text.includes('已交接给会话 session-done-1'))
  assert.ok(done.text.includes('回到看板'))
  ok('apply 成功 → 完成态自动打开交接会话（同一次任务只跳一次）并显示交接提示')

  opened.length = 0
  const failed = await runCreateFlow(fetchFor({
    jobId: 'job-apply',
    status: 'failed',
    next: 4,
    lines: ['开始执行计划：/tmp/vibe-projects/demo-plugin'],
    error: { code: 'EACCES', message: '写入失败' },
    handover: { delivered: true, sessionId: 'session-fail-1', outcome: 'failed', target: plan.target },
  }))
  assert.equal(opened.length, 0)
  assert.ok(failed.text.includes('创建失败'))
  assert.ok(failed.text.includes('已交接给会话 session-fail-1'))
  const openButton = buttonByLabel(failed.nodes, '打开交接会话')
  assert.ok(openButton !== undefined, '失败态应提供「打开交接会话」按钮')
  openButton.props.onClick()
  flatten(await settle(failed.harness, failed.renderFn))
  assert.deepEqual(opened, ['session-fail-1'])
  ok('apply 失败 → 不自动跳转；点「打开交接会话」才打开失败兜底会话')

  const missing = await runCreateFlow(fetchFor({
    jobId: 'job-apply',
    status: 'done',
    next: 4,
    lines: ['完成：写入 2，跳过 1。'],
    result: { changed: 2, skipped: 1, plan },
    handover: { delivered: true, sessionId: 'session-no-ui', outcome: 'done', target: plan.target },
  }), false)
  assert.ok(missing.text.includes('已交接给会话 session-no-ui'))
  assert.ok(missing.text.includes('可在左栏会话列表打开'))
  ok('缺 uiWorkspace → 完成态显示兜底文案（会话已创建，不会静默无反应）')

  globalThis.fetch = originalFetch
}

console.log('21. 项目工作台（R-28；v0.19.1 单页 + v0.19.2 差异移入设置弹层；v0.59.0 设置入口搬进详情动作区）')
{
  // —— Model：manifest / 状态库 / 待办 / 新鲜度 / 待办文案 / 技能声明判定 / 差异摘要 ——
  assert.equal(internals.PAGE_WORKSPACE, 'workspace')
  assert.equal(internals.PAGE_SETTINGS, 'settings')
  assert.equal(internals.STATUS_SKILL_ID, 'project-status')
  const manifest = internals.normalizeDetailManifest({
    schema: 1,
    id: 'demo-plugin',
    displayName: '演示插件',
    template: 'dsh-plugin',
    skills: ['project-guide'],
    git: { enabled: true, hooks: ['pre-commit'] },
    createdAt: '2026-11-04T00:00:00.000Z',
  })
  assert.deepEqual(manifest.skills, ['project-guide'])
  assert.deepEqual(manifest.git, { enabled: true, hooks: ['pre-commit'] })
  assert.equal(manifest.createdAt, '2026-11-04T00:00:00.000Z')
  assert.equal(internals.manifestGitTextOf(manifest), '启用（hooks: pre-commit）')
  assert.equal(internals.manifestGitTextOf(null), '')
  assert.equal(internals.detailStateOf(null).label, '未知')
  assert.equal(internals.detailStateOf({ managed: false }).label, '未纳管')
  assert.equal(internals.detailStateOf({ managed: true, manifestError: '' }).label, '就绪')
  assert.equal(internals.detailStateOf({ managed: true, manifestError: 'manifest 不是合法 JSON。' }).label, '需修复')
  assert.equal(internals.templateTextOf([{ id: 'dsh-plugin', label: 'DSH 插件' }], 'dsh-plugin'), 'DSH 插件（dsh-plugin）')
  assert.equal(internals.templateTextOf([], 'unknown-template'), 'unknown-template')

  const status = internals.normalizeProjectStatus({
    schema: 1,
    revision: 3,
    updatedAt: '2026-11-05T09:30:00.000Z',
    stage: 'building',
    health: 'blocked',
    summary: '摘要',
    focus: '焦点',
    next: ['下一步'],
    risks: [{ text: '风险', level: 'high' }],
    decisions: [{ id: 'd1', text: '未定', status: 'open' }, { id: 'd2', text: '已定', status: 'decided' }],
    unknownField: 'drop',
  })
  assert.equal(status.health, 'blocked')
  assert.equal(status.healthLabel, '受阻')
  assert.equal(status.healthTone, 'warn')
  assert.equal(status.summary, '摘要')
  assert.deepEqual(status.next, ['下一步'])
  assert.deepEqual(status.risks, [{ text: '风险', level: 'high' }])
  assert.equal(status.decisions.length, 2)
  assert.equal(internals.normalizeProjectStatus(null), null)
  assert.equal(internals.statusHealthMeta('nope').label, '未知')
  const t0 = Date.parse('2026-11-05T11:30:00.000Z')
  assert.equal(internals.statusUpdatedText('2026-11-05T11:29:30.000Z', t0), '刚刚')
  assert.equal(internals.statusUpdatedText('2026-11-05T09:30:00.000Z', t0), '2 小时前')
  assert.equal(internals.statusUpdatedText('2026-11-02T09:30:00.000Z', t0), '3 天前')
  assert.equal(internals.statusUpdatedText('bad-date', t0), '')
  const createdManifest = { createdAt: '2026-11-04T00:00:00.000Z' }
  assert.equal(internals.statusStaleOf({ updatedAt: '2026-11-05T00:00:00.000Z' }, createdManifest, Date.parse('2026-11-05T01:00:00.000Z')), false)
  assert.equal(internals.statusStaleOf({ updatedAt: '2026-11-03T00:00:00.000Z' }, createdManifest, Date.parse('2026-11-05T00:00:00.000Z')), true)
  assert.equal(internals.statusStaleOf({ updatedAt: '2026-10-01T00:00:00.000Z' }, createdManifest, Date.parse('2026-11-05T00:00:00.000Z')), true)
  assert.equal(internals.statusStaleOf(null, createdManifest, t0), false)
  // 任务日志行是 host 的 `{ n, text }` 形状：只认字符串会把所有行丢掉（页面永远「还没有执行日志」）。
  const objectLineJob = internals.normalizeJob({
    jobId: 'job-apply',
    status: 'running',
    next: 4,
    lines: [
      { n: 1, text: '开始执行计划：/tmp/vibe-projects/demo-plugin' },
      { n: 2, text: '写入 AGENTS.md' },
      { n: 3, text: '' },
    ],
  })
  assert.deepEqual(
    objectLineJob.lines,
    ['开始执行计划：/tmp/vibe-projects/demo-plugin', '写入 AGENTS.md'],
    '日志行取 {n,text}.text（空行丢弃）',
  )
  assert.deepEqual(
    internals.normalizeJob({ jobId: 'x', status: 'running', lines: ['纯字符串仍然兼容'] }).lines,
    ['纯字符串仍然兼容'],
    '字符串形状保留（旧 host / 探针桩）',
  )

  // v0.27.0（R-35）：待办 = 任务投影，只认 kind task；旧 host 多给的 decision / diff / 未知 kind 一律丢掉。
  const todos = internals.normalizeProjectTodos({
    items: [
      { id: 'task:t0', kind: 'task', taskId: 't0', title: '补一版 README', statusGroup: 'backlog' },
      { id: 'task:t1', kind: 'task', taskId: 't1', title: '验收工作台', statusGroup: 'review' },
      { id: 'task:t2', kind: 'task', taskId: 't2', title: '派活', statusGroup: 'ready' },
      { id: 'decision:d1', kind: 'decision', decisionId: 'd1', text: '状态库是否进 git' },
      { id: 'diff', kind: 'diff', write: 3 },
      { id: 'weird', kind: 'nope' },
    ],
    counts: { todo: 1, review: 1, ready: 1, decision: 1, diff: 1 },
    hidden: 2,
  })
  assert.equal(todos.items.length, 3, 'decision / diff / 未知 kind 不进待办（R-35）')
  assert.ok(todos.items.every((item) => item.kind === 'task'))
  // v0.25.0（R-33）：backlog 任务（自己记的待办）与 review / ready 同属 kind task，徽标走「待办」。
  assert.equal(internals.todoMetaOf(todos.items[0]).label, '待办')
  assert.equal(internals.todoMetaOf(todos.items[0]).hint, '在「任务」面板继续编辑或派单')
  assert.equal(todos.items[0].statusGroup, 'backlog')
  assert.equal(internals.todoTextOf(todos.items[0]), '补一版 README')
  assert.equal(internals.todoMetaOf(todos.items[1]).label, '待复核')
  assert.equal(internals.todoMetaOf(todos.items[2]).label, '就绪')
  assert.equal(todos.items[1].title, '验收工作台')
  assert.equal(internals.todoTextOf({ kind: 'decision', text: '状态库是否进 git' }), '', '决策不再是待办文案来源')
  assert.equal(internals.todoTextOf({ kind: 'diff', write: 3 }), '', '差异不再是待办文案来源')
  assert.equal(todos.counts.todo, 1)
  assert.equal(todos.counts.decision, undefined, 'counts 不再有 decision 桶')
  assert.equal(todos.counts.diff, undefined, 'counts 不再有 diff 桶')
  assert.equal(todos.hidden, 2, 'backlog 超过上限没画出来的条数要透传')
  assert.deepEqual(internals.normalizeProjectTodos(null).counts, { todo: 0, review: 0, ready: 0 })
  assert.equal(internals.normalizeProjectTodos(null).hidden, 0)
  // v0.28.0（R-36）：待办条目带 revision（写入用）；行内编辑只做标题 / 正文的草稿与补丁。
  const todosWithRevision = internals.normalizeProjectTodos({
    items: [{ id: 'task:t0', kind: 'task', taskId: 't0', title: 'T', statusGroup: 'backlog', revision: 4 }],
    counts: { todo: 1, review: 0, ready: 0 },
    hidden: 0,
  })
  assert.equal(todosWithRevision.items[0].revision, 4)
  assert.equal(
    internals.normalizeProjectTodos({ items: [{ kind: 'task', taskId: 't0', title: 'T', statusGroup: 'backlog' }] }).items[0].revision,
    0,
    '旧 host 没 revision → 0（视图据此禁用写入）',
  )
  const editTaskFixture = { id: 't0', title: 'T', body: 'B', revision: 3 }
  assert.deepEqual(internals.todoDraftOf(editTaskFixture), { title: 'T', body: 'B' })
  assert.equal(internals.todoPatchOf({ title: ' T ', body: 'B' }, editTaskFixture), null, '无实际变化 → null（不发空请求）')
  assert.deepEqual(internals.todoPatchOf({ title: ' T2 ', body: 'B2' }, editTaskFixture), { title: 'T2', body: 'B2' })
  assert.equal(internals.todoFormIssues({ title: '  ', body: '' }).length, 1, '空标题给必填提示')
  assert.equal(internals.todoFormIssues({ title: 'T', body: '' }).length, 0)
  assert.equal(internals.todoCanMoveReady({ statusGroup: 'backlog' }), true)
  assert.equal(internals.todoCanMoveReady({ statusGroup: 'review' }), true)
  assert.equal(internals.todoCanMoveReady({ statusGroup: 'ready' }), false, '已就绪不再给「转就绪」')
  ok('待办行内动作 Model：revision 白名单 / 草稿 / 补丁只带变化字段 / 必填提示 / 转就绪条件（v0.28.0 / R-36）')
  // v0.23.7：技能「装没装」看 host 扫描的项目落点（skillsState），不看 manifest.skills 声明。
  const detailWithSkills = (installed) => ({
    manifest: { skills: ['project-guide'] },
    skillsState: { dir: '.agents/skills', mode: 'copy', installed, leftovers: [], error: '' },
  })
  assert.equal(internals.statusSkillStateOf(detailWithSkills(['project-guide'])), 'missing')
  assert.equal(internals.statusSkillStateOf(detailWithSkills(['project-guide', 'project-status'])), 'installed')
  assert.equal(
    internals.statusSkillStateOf({ manifest: { skills: [] }, skillsState: { dir: '.agents/skills', installed: ['project-status'], error: '' } }),
    'installed',
    'manifest 未声明但副本已安装 → 视为已安装（旧口径会误报缺失）',
  )
  assert.equal(internals.statusSkillStateOf({ manifest: { skills: [] }, skillsState: null }), 'unknown')
  assert.equal(
    internals.statusSkillStateOf({ manifest: { skills: [] }, skillsState: { dir: '', installed: [], error: '技能落点目录不可读。' } }),
    'unknown',
    '扫描失败按未知降级，不显示「未安装」结论',
  )
  assert.equal(internals.statusSkillStateOf({ manifest: null, skillsState: { installed: [] } }), 'unknown')
  assert.equal(internals.statusSkillStateOf(null), 'unknown')
  const normalizedSkills = internals.normalizeProjectDetail({
    path: '/tmp/vibe-projects/demo-plugin',
    dirName: 'demo-plugin',
    managed: true,
    manifest: { schema: 1, id: 'demo-plugin', displayName: '演示插件', template: 'dsh-plugin', skills: [], git: { enabled: true, hooks: [] }, createdAt: '2026-11-04T00:00:00.000Z' },
    skillsState: { dir: '.agents/skills', installed: ['project-status'], error: '' },
  })
  assert.deepEqual(normalizedSkills.skillsState, {
    dir: '.agents/skills',
    mode: 'copy',
    linkError: '',
    installed: ['project-status'],
    entries: [],
    defaults: [],
    migration: null,
    legacy: { links: [], copies: [] },
    error: '',
  })
  // 0090 / R-91：副本条目归一化（版本 / 状态 / 摘要 / 旧口径遗留）。
  const providerSkills = internals.normalizeProjectDetail({
    path: '/tmp/vibe-projects/demo-plugin',
    dirName: 'demo-plugin',
    managed: true,
    manifest: { schema: 1, id: 'demo-plugin', displayName: '演示插件', template: 'dsh-plugin', skills: ['project-status'], git: { enabled: true, hooks: [] }, createdAt: '2026-11-04T00:00:00.000Z' },
    skillsState: {
      dir: '.agents/skills',
      mode: 'copy',
      installed: ['project-status'],
      entries: [
        { id: 'project-status', name: 'project-status', description: '状态库', version: 'demo-plugin+1.0.0', baseVersion: '1.0.0', status: 'modified', digest: 'abc', installed: true },
        { id: 'vibe-studio-plan', name: 'vibe-studio-plan', status: 'bogus' },
        { id: '' },
      ],
      defaults: ['project-status', 'vibe-studio-plan'],
      legacy: { links: ['project-status'], copies: ['project-guide'] },
      error: '',
    },
  })
  assert.equal(providerSkills.skillsState.mode, 'copy')
  assert.deepEqual(providerSkills.skillsState.installed, ['project-status'])
  assert.equal(providerSkills.skillsState.entries.length, 2, '缺 id 的条目跳过')
  assert.equal(providerSkills.skillsState.entries[0].status, 'modified')
  assert.equal(providerSkills.skillsState.entries[0].version, 'demo-plugin+1.0.0')
  assert.equal(providerSkills.skillsState.entries[1].status, 'unverified', '坏状态值按未确认降级，不猜成已同步')
  assert.deepEqual(providerSkills.skillsState.defaults, ['project-status', 'vibe-studio-plan'])
  assert.deepEqual(providerSkills.skillsState.legacy, { links: ['project-status'], copies: ['project-guide'] })

  // R-107 / M2：发放模式（host 技能库四态给）+ 迁移回执归一化 / 文案（纯函数，不联网）。
  const migratableProject = internals.normalizeProjectDetail({
    path: '/tmp/vibe-projects/demo-plugin',
    dirName: 'demo-plugin',
    managed: true,
    projection: undefined,
    manifest: { schema: 1, id: 'demo-plugin', displayName: '演示插件', template: 'dsh-plugin', skills: [], git: { enabled: true, hooks: [] }, createdAt: '2026-11-04T00:00:00.000Z' },
    skillsState: {
      dir: '.agents/skills',
      mode: 'mixed',
      linkError: '',
      installed: ['mig-skill'],
      entries: [{ id: 'mig-skill', name: 'mig-skill', status: 'synced', mode: 'linked', installed: true }],
      defaults: [],
      migration: {
        path: '/tmp/vibe-projects/demo-plugin',
        mode: 'mixed',
        candidates: ['other-skill'],
        customized: [],
        broken: [],
        orphan: [],
        skipped: [],
        applied: [],
        failed: [],
        planned: 1,
        needsForce: 0,
        changed: false,
        symlink: { supported: true, code: '', message: '' },
      },
      legacy: { links: [], copies: [] },
      error: '',
    },
  })
  assert.equal(migratableProject.skillsState.mode, 'mixed', '发放模式取 host 结论，不再写死 copy')
  assert.equal(migratableProject.skillsState.entries[0].mode, 'linked')
  assert.equal(internals.skillStatusMetaOf('synced', 'linked').label, '链接', '链接条目按模式出徽章')
  assert.equal(internals.skillStatusMetaOf('synced', 'copy').label, '已同步')
  assert.deepEqual(internals.skillActionsOf(migratableProject.skillsState.entries[0]).map((action) => action.action), ['delete'], '链接条目只留移除')
  assert.equal(internals.skillModeMetaOf('mixed').label, '混合模式')
  assert.equal(internals.skillModeMetaOf('bogus').label, '副本模式')
  assert.equal(internals.skillMigrationTextOf(migratableProject.skillsState.migration), '计划：可安全转 1 个。')
  assert.equal(
    internals.skillMigrationTextOf({
      symlink: { supported: true, code: '', message: '' },
      applied: [],
      failed: [],
      skipped: [],
      orphan: [],
      importable: ['project-ui'],
      imported: [],
      customized: [],
      planned: 2,
    }),
    '计划：可安全转 2 个（其中 1 个先从种子导入：project-ui）。',
    '中央库没有但种子库有的副本在计划里写明「先导入」',
  )
  assert.equal(
    internals.skillMigrationTextOf({
      symlink: { supported: true, code: '', message: '' },
      applied: [{ id: 'project-ui', state: 'linked', fallback: false }],
      failed: [],
      skipped: [],
      orphan: [],
      importable: [],
      imported: ['project-ui'],
      customized: [],
      planned: 1,
    }),
    '已转 1 个为链接；先从种子导入 1 个到中央库（project-ui）。',
  )
  assert.equal(
    internals.skillMigrationTextOf({
      symlink: { supported: true, code: '', message: '' },
      applied: [{ id: 'other-skill', state: 'linked', fallback: false }],
      failed: [],
      skipped: ['mine'],
      orphan: ['loose'],
      customized: ['mine'],
      planned: 1,
    }),
    '已转 1 个为链接；跳过 1 个有本项目定制的副本：mine；中央库与种子库都没有对应技能的副本 1 个（loose）：转链接会丢内容，已跳过。',
  )
  assert.equal(
    internals.skillMigrationTextOf({
      symlink: { supported: false, code: 'EPERM', message: 'x' },
      applied: [],
      failed: [],
      skipped: [],
      orphan: [],
      customized: [],
      planned: 0,
    }),
    '本机不支持符号链接（EPERM）：迁移已中止，技能继续按副本使用。',
  )

  // 0090 / R-91：状态映射 / 动作 / 版本说明 / 写请求形状（纯函数 + 假 fetch，不联网）。
  assert.equal(internals.skillStatusMetaOf('modified').label, '已定制')
  assert.equal(internals.skillStatusMetaOf('bogus').label, '未安装')
  assert.equal(internals.skillVersionTextOf({ version: 'demo+1.0.0', baseVersion: '1.0.0' }), 'demo+1.0.0（基础库 1.0.0）')
  assert.equal(internals.skillVersionTextOf({ version: '', baseVersion: '1.0.0' }), '未安装（基础库 1.0.0）')
  assert.deepEqual(internals.skillActionsOf({ status: 'missing' }).map((action) => action.action), ['install'])
  assert.deepEqual(internals.skillActionsOf({ status: 'outdated' }).map((action) => action.action), ['update', 'mark', 'delete'])
  assert.deepEqual(internals.skillActionsOf({ status: 'modified' }).map((action) => action.action), ['reset', 'delete'])
  assert.ok(internals.skillActionNoticeOf('install', 'project-status').includes('已安装'))
  let seenSkillRequest = null
  const skillFetch = async (url, init) => {
    seenSkillRequest = { url, body: JSON.parse(init.body) }
    return { json: async () => ({ ok: true, value: { dir: '.agents/skills', mode: 'copy', installed: ['project-status'], entries: [], defaults: [], legacy: { links: [], copies: [] }, error: '' } }) }
  }
  const syncedSkill = await internals.syncProjectSkill({ path: '/tmp/demo', action: 'update', id: 'project-status', digest: 'abc', fetchImpl: skillFetch })
  assert.ok(seenSkillRequest.url.endsWith('/projects/operations/skills'), '写路由用 canonical 路径')
  assert.deepEqual(seenSkillRequest.body, { path: '/tmp/demo', action: 'update', id: 'project-status', digest: 'abc' })
  assert.equal(syncedSkill.installed[0], 'project-status')
  ok('技能区块 Model：状态徽章 / 版本说明 / 动作与确认 / 写请求形状（POST /operations/skills）')
  assert.equal(internals.normalizeProjectDetail({ path: '/tmp/x', dirName: 'x', managed: true }).skillsState, null)
  ok('工作台 Model：manifest 归一化 / 状态库与待办展示口径 / 相对时间 / 新鲜度 / 技能安装状态判定')

  // —— 渲染 A：点项目卡 → 工作台主页（单页：状态 + 事实 + 待办 + 差异入口；只读 GET /projects/item）——
  const originalFetch = globalThis.fetch
  const project = {
    id: 'demo-plugin',
    path: '/tmp/vibe-projects/demo-plugin',
    dirName: 'demo-plugin',
    displayName: '演示插件',
    template: 'dsh-plugin',
    state: 'ready',
  }
  const detailPayload = {
    path: project.path,
    dirName: 'demo-plugin',
    managed: true,
    manifest: {
      schema: 1,
      id: 'demo-plugin',
      displayName: '演示插件',
      template: 'dsh-plugin',
      skills: ['project-guide'],
      git: { enabled: true, hooks: ['pre-commit'] },
      createdAt: '2026-11-04T00:00:00.000Z',
    },
    manifestError: '',
    plan: {
      kind: 'adopt',
      id: 'demo-plugin',
      displayName: '演示插件',
      template: 'dsh-plugin',
      target: project.path,
      variables: { createdAt: '2026-11-04T00:00:00.000Z' },
      digest: 'digest-detail-123456',
      files: [
        { rel: 'AGENTS.md', action: 'write', sha256: 'a' },
        { rel: 'README.md', action: 'skip', reason: '已存在，零覆盖' },
      ],
      links: [],
      skills: ['project-guide'],
      manifest: { action: 'skip' },
      git: { enabled: true, init: false, hook: false },
      warnings: [],
    },
    warning: '',
    status: {
      schema: 1,
      revision: 2,
      updatedAt: '2026-11-05T09:30:00.000Z',
      stage: 'building',
      health: 'ok',
      summary: '数据面已完成，正在补项目工作台',
      focus: '把工作台收尾',
      next: ['跑 pnpm check'],
      risks: [{ text: '宿主会话服务可能不可用', level: 'medium' }],
      decisions: [{ id: 'd1', text: '状态库是否进 git', status: 'open' }],
    },
    statusError: '',
    todos: {
      items: [
        { id: 'task:t0', kind: 'task', taskId: 't0', title: '补一版 README', statusGroup: 'backlog', revision: 3 },
        { id: 'task:t1', kind: 'task', taskId: 't1', title: '验收工作台', statusGroup: 'review', revision: 2 },
        { id: 'decision:d1', kind: 'decision', decisionId: 'd1', text: '状态库是否进 git' },
        { id: 'diff', kind: 'diff', write: 1 },
      ],
      counts: { todo: 1, review: 1, ready: 0, decision: 1, diff: 1 },
      hidden: 0,
    },
    todosError: '',
    // v0.23.7：技能副本由 host 扫描项目落点给出；manifest.skills 只是声明，不能当安装事实。
    // R-107 / M2：发放模式与逐条 mode 由技能库能力的四态给（这里给一个副本条目，走「已安装」分支）。
    skillsState: {
      dir: '.agents/skills',
      mode: 'copy',
      linkError: '',
      installed: ['project-guide'],
      entries: [{ id: 'project-guide', name: 'project-guide', description: '项目指引', version: '1.1.0', baseVersion: '1.1.0', status: 'outdated', mode: 'copy', digest: 'abc', installed: true }],
      defaults: ['project-guide'],
      legacy: { links: [], copies: [] },
      error: '',
    },
  }
  const calls = []
  let detailOk = true
  // 项目详情弹层只读：待办写回调随视图退役后，这里只保留清单 / 详情两个读面。
  globalThis.fetch = async (url, init) => {
    calls.push({
      url,
      method: init !== undefined && typeof init.method === 'string' ? init.method : 'GET',
      body: init !== undefined && typeof init.body === 'string' ? JSON.parse(init.body) : null,
    })
    if (url === LIST_URL) {
      return responseOf({
        parent: '/tmp/vibe-projects',
        projects: [project],
        candidates: [],
        templates: [{ id: 'dsh-plugin', label: 'DSH 插件', description: '' }],
        skills: [
          { id: 'project-guide', name: 'project-guide', description: '项目指引', templates: ['dsh-plugin'] },
          { id: 'project-status', name: 'project-status', description: '项目状态库', templates: ['dsh-plugin'] },
        ],
        warnings: [],
      })
    }
    if (url.startsWith(ITEM_URL + '?')) {
      assert.ok(url.includes(encodeURIComponent(project.path)), '详情请求应带编码后的绝对路径')
      if (!detailOk) throw new Error('offline')
      return responseOf(detailPayload)
    }
    if (url === SKILLS_URL) {
      const body = init !== undefined && typeof init.body === 'string' ? JSON.parse(init.body) : {}
      if (body.action === 'migrate-plan' || body.action === 'migrate-links') {
        // 真实形状：这条路由直接回整份 skillsState（含 migration），不是 { skillsState } 包一层。
        const applied = body.action === 'migrate-links' ? [{ id: 'project-guide', state: 'linked', fallback: false }] : []
        return responseOf({
          dir: '.agents/skills',
          mode: body.action === 'migrate-links' ? 'link' : 'copy',
          linkError: '',
          installed: ['project-guide'],
          entries: [{ id: 'project-guide', name: 'project-guide', description: '项目指引', version: '1.1.0', baseVersion: '1.1.0', status: 'synced', mode: body.action === 'migrate-links' ? 'linked' : 'copy', digest: 'abc', installed: true }],
          defaults: ['project-guide'],
          legacy: { links: [], copies: [] },
          migration: {
            path: project.path,
            mode: 'copy',
            candidates: ['project-guide'],
            customized: [],
            broken: [],
            orphan: [],
            skipped: [],
            applied,
            failed: [],
            planned: 1,
            needsForce: 0,
            changed: applied.length > 0,
            symlink: { supported: true, code: '', message: '' },
          },
          error: '',
        })
      }
      throw new Error('未预期的技能动作：' + String(body.action))
    }
    throw new Error('未预期的请求：' + url)
  }
  const itemCallCount = () => calls.filter((call) => call.url.startsWith(ITEM_URL + '?')).length

  const harness = createRuntime()
  const view = definition.factory(() => harness.runtime)
  const h = harness.runtime.createElement
  const renderFn = () => harness.render(h(view.__internals.StudioPanel))
  let nodes = flatten(await settle(harness, renderFn))
  const card = nodes.find((node) => node.props !== undefined && node.props['data-vibe-project'] === project.path)
  assert.ok(card !== undefined, '主页项目卡应带 data-vibe-project（可点进工作台）')
  assert.equal(card.type, 'button')
  assert.equal(typeof card.props.onClick, 'function')
  card.props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  let text = textOf(nodes)
  assert.equal(titleOf(nodes), '项目工作台')
  assert.ok(text.includes('演示插件'))
  assert.equal(
    overlayTextOf(nodes, 'workspace').includes('/tmp/vibe-projects/demo-plugin'),
    false,
    '绝对路径属于插件事实，v0.24.1 起只在设置页展示（主页「全部项目」行里的路径不算工作台）',
  )
  // 单页：没有任何页内 tab；项目详情只画状态块（用户明确「暂时不需要」待办栏，宿主仍返回 todos）。
  assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-workspace-tabs'] !== undefined), false)
  assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-workspace-tab'] !== undefined), false)
  assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-workspace-status'] === 'ready'), true)
  assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-page'] === 'project-workspace'), true)
  assert.equal(
    nodes.some((node) => node.props !== undefined && node.props['data-vibe-workspace-panel'] === 'todos'),
    false,
    '项目详情不应再渲染待办块',
  )
  assert.equal(
    nodes.some((node) => node.props !== undefined && node.props['data-vibe-todo'] !== undefined),
    false,
    '待办行随待办块一起退役（宿主的 todos 读面仍在，视图忽略）',
  )
  assert.equal(
    nodes.some((node) => node.props !== undefined && node.props['data-vibe-settings-facts'] !== undefined),
    false,
    '插件事实不在主页（v0.24.1 起移入设置页）',
  )
  assert.ok(text.includes('数据面已完成，正在补项目工作台'))
  assert.ok(text.includes('把工作台收尾'))
  assert.ok(text.includes('跑 pnpm check'))
  assert.ok(text.includes('宿主会话服务可能不可用'))
  assert.ok(text.includes('状态库是否进 git'))
  assert.ok(text.includes('2026-11-05T09:30:00.000Z'))
  assert.equal(text.includes('插件事实'), false, '主页不再有「插件事实」区块')
  assert.equal(text.includes('DSH 插件（dsh-plugin）'), false, '主页不再展示 manifest 模板事实')
  assert.equal(text.includes('启用（hooks: pre-commit）'), false, '主页不再展示 manifest git 事实')
  const workspaceText = overlayTextOf(nodes, 'workspace')
  assert.equal(workspaceText.includes('待办'), false, '项目详情不再有待办块文案（含「＋ 新建待办」/ 副标题 / 行内动作）')
  assert.ok(text.includes('项目里还没有 project-status 技能'))
  assert.equal(calls.some((call) => call.url === PLAN_URL || call.url === APPLY_URL), false)
  assert.ok(calls.every((call) => call.method === 'GET' && call.body === null), '项目详情只允许无 body 的 GET（待办写回调随视图退役）')
  ok('点项目卡 → 项目详情：只剩状态块（待办块已移除；插件事实与差异都不在主页），全程零写请求')

  // v0.19.2：补齐差异整个模块搬进「设置」页，主页不再展示。
  assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-workspace-diff-section'] !== undefined), false)
  assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-workspace-diff'] !== undefined), false)
  assert.equal(text.includes('补齐差异（只读预览'), false, '主页不应再出现补齐差异模块（入口在设置弹层）')
  assert.equal(
    nodes.some((node) => node.props !== undefined && node.props['data-vibe-settings'] !== undefined),
    false,
    '外壳不再挂左下角「设置」浮动按钮（v0.59.0 / R-75）',
  )
  assert.ok(
    nodes.some((node) => node.props !== undefined && node.props['data-vibe-open-settings'] !== undefined),
    '设置入口应在项目详情动作区',
  )
  ok('主页不再展示补齐差异（模块移到设置弹层）；外壳无浮动「设置」，入口在项目详情动作区')

  // —— 概览「去设置安装」→ 设置弹层技能区块（0090：副本管理不再跳纳管页）——
  buttonByLabel(nodes, '去「设置 → 技能」安装').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  text = textOf(nodes)
  assert.equal(titleOf(nodes), '设置')
  assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-settings-panel'] === 'skills'), '「去设置安装」应直接落到「技能」tab')
  assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-skills-section'] !== undefined), '设置弹层应有技能区块')
  ok('状态块缺技能 → 去「设置 → 技能」安装：设置弹层直接停在「技能」tab（不再跳纳管页）')
  buttonByLabel(nodes, '返回项目详情').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  assert.equal(titleOf(nodes), '项目工作台')

  // —— 项目详情动作区「设置」→ 设置弹层（项目级补齐差异放在这里；复用同一份 detail：
  //     切页不重新请求，刷新才拉）。v0.59.0（R-75 / 提案 0071）：入口从外壳左下角搬到详情动作区。 ——
  buttonByLabel(nodes, '返回看板').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  assert.equal(titleOf(nodes), '工作台')
  assert.equal(
    nodes.some((node) => node.props !== undefined && node.props['data-vibe-settings'] !== undefined),
    false,
    '看板页外壳也不该再有左下角「设置」',
  )
  nodes.find((node) => node.props !== undefined && node.props['data-vibe-project'] === project.path).props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  assert.equal(titleOf(nodes), '项目工作台')
  const beforeSettings = itemCallCount()
  const settingsEntry = nodes.find((node) => node.props !== undefined && node.props['data-vibe-open-settings'] !== undefined)
  assert.ok(settingsEntry !== undefined, '项目详情动作区应有「设置」入口')
  assert.equal(settingsEntry.type, 'button')
  settingsEntry.props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  text = textOf(nodes)
  assert.equal(titleOf(nodes), '设置')
  assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-studio-settings'] !== undefined))
  assert.equal(itemCallCount(), beforeSettings, '进设置弹层复用已有 detail，不重新请求')
  // v0.85.0（画布标注 settings-page）：设置弹层改成 Tab 分栏，默认停在「插件事实」。
  assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-settings-tabs'] !== undefined), '设置弹层应有 Tab 轨道')
  assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-settings-panel'] === 'facts'), '默认 tab 应是插件事实')
  assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-detail-diff'] !== undefined), false, '默认 tab 不应同时渲染补齐差异')
  // v0.24.1：插件事实整块从工作台主页移到设置页（现在是第一个 tab）。
  const settingsFacts = nodes.find((node) => node.props !== undefined && node.props['data-vibe-settings-facts'] !== undefined)
  assert.ok(settingsFacts !== undefined, '设置弹层应展示插件事实块')
  assert.equal(settingsFacts.props['data-vibe-settings-facts'], 'ready')
  assert.ok(text.includes('插件事实'))
  assert.ok(text.includes('DSH 插件（dsh-plugin）'))
  assert.ok(text.includes('/tmp/vibe-projects/demo-plugin'))
  assert.ok(text.includes('project-guide'))
  assert.ok(text.includes('2026-11-04T00:00:00.000Z'))
  assert.ok(text.includes('启用（hooks: pre-commit）'))
  // 切到「技能」tab：只渲染这一个模块。
  settingsTabOf(nodes, 'skills').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-settings-panel'] === 'skills'))
  assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-skills-section'] !== undefined), '技能 tab 应渲染技能区块')
  text = textOf(nodes)
  assert.ok(text.includes('发放模式：副本模式'), '技能区块应显示发放模式（不再是常量口径）')
  const migrateButton = nodes.find((node) => node.props !== undefined && node.props['data-vibe-skills-migrate-button'] !== undefined)
  assert.ok(migrateButton !== undefined && migrateButton.type === 'button', '技能区块应有「批量转为链接」入口')
  assert.equal(migrateButton.props.disabled, false)
  const beforeMigrate = calls.filter((call) => call.url === SKILLS_URL).length
  migrateButton.props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  const migrateCalls = calls.filter((call) => call.url === SKILLS_URL)
  assert.equal(migrateCalls.length, beforeMigrate + 1, '第一次点击只发计划请求')
  assert.equal(migrateCalls[migrateCalls.length - 1].method, 'POST')
  assert.equal(migrateCalls[migrateCalls.length - 1].body.action, 'migrate-plan')
  assert.equal(migrateCalls[migrateCalls.length - 1].body.force, undefined, '计划请求不带 force')
  text = textOf(nodes)
  assert.ok(text.includes('计划：可安全转 1 个'), '计划结果应回显在技能区块')
  assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-settings-facts'] !== undefined), false, '切换 tab 后不保留插件事实')
  // 切到「MCP」tab。
  settingsTabOf(nodes, 'mcp').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-settings-panel'] === 'mcp'))
  assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-mcp'] !== undefined), 'MCP tab 应渲染 MCP 区块')
  // 切到「补齐差异」tab。
  settingsTabOf(nodes, 'diff').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  text = textOf(nodes)
  assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-settings-panel'] === 'diff'))
  assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-detail-diff'] === '1'))
  assert.ok(text.includes('将补齐 1 项，已有 1 项会跳过（零覆盖）'))
  assert.ok(text.includes('AGENTS.md'))
  assert.ok(text.includes('已存在，零覆盖'))
  assert.ok(text.includes('已存在，跳过（零覆盖）'))
  assert.ok(text.includes('已有 .git + 已有 hook'))
  assert.ok(text.includes('计划摘要：digest-detai'))
  ok('项目详情「设置」→ 设置弹层：Tab 分栏（插件事实 / MCP / 技能 / 补齐差异），默认插件事实、切 tab 只渲染该模块，切页不重复请求')

  // 迁移计划那一步改了技能状态 → 组合根重拉过一次详情（+1），所以刷新前后按「点击前」的计数比。
  const itemCallsBeforeRefresh = itemCallCount()
  buttonByLabel(nodes, '刷新').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  assert.equal(itemCallCount(), itemCallsBeforeRefresh + 1, '设置弹层「刷新」重新只读拉取')
  assert.equal(titleOf(nodes), '设置')
  buttonByLabel(nodes, '返回项目详情').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  assert.equal(titleOf(nodes), '项目工作台')
  assert.equal(itemCallCount(), itemCallsBeforeRefresh + 1, '返回项目详情不重新请求')
  ok('设置弹层「刷新」重新只读拉取；「返回项目详情」回到项目详情（不重复请求）')

  nodes.find((node) => node.props !== undefined && node.props['data-vibe-open-settings'] !== undefined).props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-settings-panel'] === 'facts'), '重新打开设置应回到「插件事实」tab')
  buttonByLabel(nodes, '去纳管子页补齐').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  assert.equal(titleOf(nodes), '纳管已有项目')
  assert.equal(fieldByKey(nodes, 'path').props.value, project.path)
  ok('设置弹层「去纳管子页补齐」→ 纳管子页预填路径（写盘仍只发生在确认补齐之后）')

  buttonByLabel(nodes, '返回看板').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  assert.equal(titleOf(nodes), '工作台')
  const reopenBefore = itemCallCount()
  nodes.find((node) => node.props !== undefined && node.props['data-vibe-project'] === project.path).props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  assert.equal(titleOf(nodes), '项目工作台')
  assert.equal(itemCallCount(), reopenBefore + 1, '同一项目再次打开应重新只读拉取')
  ok('返回看板 / 重新点开同一项目：重新只读拉取并回到工作台主页')

  // —— 设置不再有「全局入口」：没打开项目时主页（与外壳）都不出现设置按钮，也不为此多发详情请求 ——
  const emptyCalls = []
  const originalFetchInner = globalThis.fetch
  globalThis.fetch = async (url, init) => {
    emptyCalls.push(url)
    return originalFetchInner(url, init)
  }
  const harnessFresh = createRuntime()
  const viewFresh = definition.factory(() => harnessFresh.runtime)
  const hFresh = harnessFresh.runtime.createElement
  const renderFresh = () => harnessFresh.render(hFresh(viewFresh.__internals.StudioPanel))
  let nodesFresh = flatten(await settle(harnessFresh, renderFresh))
  assert.equal(titleOf(nodesFresh), '工作台')
  assert.equal(
    nodesFresh.some((node) => node.props !== undefined
      && (node.props['data-vibe-settings'] !== undefined || node.props['data-vibe-open-settings'] !== undefined)),
    false,
    '没打开项目时主页不该有设置入口（入口在项目详情动作区）',
  )
  assert.equal(emptyCalls.some((url) => url.startsWith(ITEM_URL + '?')), false, '主页为设置面板多发了一次详情请求')
  globalThis.fetch = originalFetchInner
  ok('没有全局设置入口：没打开项目时主页无设置按钮，也不为此多发详情请求')

  // —— 渲染 B：状态库未初始化（空态 + 差异 0 项；待办块已移除）——
  globalThis.fetch = async (url) => {
    if (url === LIST_URL) {
      return responseOf({ parent: '/tmp/vibe-projects', projects: [project], candidates: [], templates: [], skills: [], warnings: [] })
    }
    if (url.startsWith(ITEM_URL + '?')) {
      return responseOf({
        ...detailPayload,
        plan: null,
        warning: '',
        status: null,
        statusError: '',
        todos: { items: [], counts: { todo: 0, review: 0, ready: 0 } },
        todosError: '',
        manifest: { ...detailPayload.manifest, skills: ['project-guide', 'project-status'] },
      })
    }
    throw new Error('未预期的请求：' + url)
  }
  const harnessEmpty = createRuntime()
  const viewEmpty = definition.factory(() => harnessEmpty.runtime)
  const hEmpty = harnessEmpty.runtime.createElement
  const renderEmpty = () => harnessEmpty.render(hEmpty(viewEmpty.__internals.StudioPanel))
  let nodesEmpty = flatten(await settle(harnessEmpty, renderEmpty))
  nodesEmpty.find((node) => node.props !== undefined && node.props['data-vibe-project'] === project.path).props.onClick()
  nodesEmpty = flatten(await settleAfter(harnessEmpty, renderEmpty, 100))
  const textEmpty = textOf(nodesEmpty)
  assert.ok(nodesEmpty.some((node) => node.props !== undefined && node.props['data-vibe-workspace-status'] === 'empty'))
  assert.ok(textEmpty.includes('状态库还没有初始化'))
  assert.equal(nodesEmpty.some((node) => node.props !== undefined && node.props['data-vibe-workspace-panel'] === 'todos'), false, '待办块已移除（状态库空态不再叠加待办空态）')
  assert.equal(nodesEmpty.some((node) => node.props !== undefined && node.props['data-vibe-workspace-diff-section'] !== undefined), false)
  assert.equal(
    nodesEmpty.some((node) => node.props !== undefined && node.props['data-vibe-settings'] !== undefined),
    false,
    '外壳不再挂左下角「设置」浮动按钮',
  )
  nodesEmpty.find((node) => node.props !== undefined && node.props['data-vibe-open-settings'] !== undefined).props.onClick()
  nodesEmpty = flatten(await settleAfter(harnessEmpty, renderEmpty, 100))
  assert.equal(titleOf(nodesEmpty), '设置')
  assert.ok(nodesEmpty.some((node) => node.props !== undefined && node.props['data-vibe-settings-facts'] === 'ready'), '状态库未初始化不影响设置页的插件事实')
  settingsTabOf(nodesEmpty, 'diff').props.onClick()
  nodesEmpty = flatten(await settleAfter(harnessEmpty, renderEmpty, 100))
  assert.ok(nodesEmpty.some((node) => node.props !== undefined && node.props['data-vibe-detail-diff'] === 'unavailable'))
  assert.ok(textOf(nodesEmpty).includes('host 暂时无法生成补齐计划'))
  ok('状态库未初始化：主页给「未初始化」空态（没有待办块）；设置弹层给「无法生成补齐计划」（不报错）')

  // —— 渲染 C：状态库损坏 → 只报 statusError，其余照常 ——
  globalThis.fetch = async (url) => {
    if (url === LIST_URL) {
      return responseOf({
        parent: '/tmp/vibe-projects',
        projects: [project],
        candidates: [],
        templates: [{ id: 'dsh-plugin', label: 'DSH 插件', description: '' }],
        skills: [],
        warnings: [],
      })
    }
    if (url.startsWith(ITEM_URL + '?')) {
      return responseOf({ ...detailPayload, status: null, statusError: '状态库不是合法 JSON。' })
    }
    throw new Error('未预期的请求：' + url)
  }
  const harnessBroken = createRuntime()
  const viewBroken = definition.factory(() => harnessBroken.runtime)
  const hBroken = harnessBroken.runtime.createElement
  const renderBroken = () => harnessBroken.render(hBroken(viewBroken.__internals.StudioPanel))
  let nodesBroken = flatten(await settle(harnessBroken, renderBroken))
  nodesBroken.find((node) => node.props !== undefined && node.props['data-vibe-project'] === project.path).props.onClick()
  nodesBroken = flatten(await settleAfter(harnessBroken, renderBroken, 100))
  const textBroken = textOf(nodesBroken)
  assert.ok(nodesBroken.some((node) => node.props !== undefined && node.props['data-vibe-workspace-status'] === 'error'))
  assert.ok(textBroken.includes('状态库无法读取'))
  assert.ok(textBroken.includes('状态库不是合法 JSON。'))
  assert.equal(
    nodesBroken.some((node) => node.props !== undefined && node.props['data-vibe-settings-facts'] !== undefined),
    false,
    '插件事实块不在主页（v0.24.1）',
  )
  assert.equal(textBroken.includes('验收工作台'), false, '待办块已移除，状态库坏了也不再渲染待办清单')
  // 插件事实虽不在主页，但在设置页照常读得出（状态库坏了不牵连 manifest 读面）。
  nodesBroken.find((node) => node.props !== undefined && node.props['data-vibe-open-settings'] !== undefined).props.onClick()
  nodesBroken = flatten(await settleAfter(harnessBroken, renderBroken, 100))
  const textBrokenSettings = textOf(nodesBroken)
  assert.ok(textBrokenSettings.includes('插件事实'))
  assert.ok(textBrokenSettings.includes('DSH 插件（dsh-plugin）'), '状态库坏了也不影响插件事实')
  ok('状态库损坏：主页只显示 statusError + 重建提示（没有待办块）；插件事实在设置弹层照常（INV-3）')

  // —— 渲染 D：计划不可用（plan=null）→ 差异子页原样展示 host warning ——
  globalThis.fetch = async (url) => {
    if (url === LIST_URL) {
      return responseOf({ parent: '/tmp/vibe-projects', projects: [project], candidates: [], templates: [], skills: [], warnings: [] })
    }
    if (url.startsWith(ITEM_URL + '?')) {
      return responseOf({ ...detailPayload, plan: null, warning: '目标位置必须在配置的项目父目录内。' })
    }
    throw new Error('未预期的请求：' + url)
  }
  const harnessNoPlan = createRuntime()
  const viewNoPlan = definition.factory(() => harnessNoPlan.runtime)
  const hNoPlan = harnessNoPlan.runtime.createElement
  const renderNoPlan = () => harnessNoPlan.render(hNoPlan(viewNoPlan.__internals.StudioPanel))
  let nodesNoPlan = flatten(await settle(harnessNoPlan, renderNoPlan))
  nodesNoPlan.find((node) => node.props !== undefined && node.props['data-vibe-project'] === project.path).props.onClick()
  nodesNoPlan = flatten(await settleAfter(harnessNoPlan, renderNoPlan, 100))
  assert.ok(textOf(nodesNoPlan).includes('演示插件'))
  assert.equal(nodesNoPlan.some((node) => node.props !== undefined && node.props['data-vibe-workspace-diff-section'] !== undefined), false)
  assert.equal(
    nodesNoPlan.some((node) => node.props !== undefined && node.props['data-vibe-settings'] !== undefined),
    false,
    '外壳不再挂左下角「设置」浮动按钮',
  )
  nodesNoPlan.find((node) => node.props !== undefined && node.props['data-vibe-open-settings'] !== undefined).props.onClick()
  nodesNoPlan = flatten(await settleAfter(harnessNoPlan, renderNoPlan, 100))
  const textNoPlan = textOf(nodesNoPlan)
  assert.equal(titleOf(nodesNoPlan), '设置')
  assert.ok(nodesNoPlan.some((node) => node.props !== undefined && node.props['data-vibe-settings-facts'] === 'ready'), '计划不可用不影响设置页的插件事实')
  assert.ok(textNoPlan.includes('插件事实'))
  settingsTabOf(nodesNoPlan, 'diff').props.onClick()
  nodesNoPlan = flatten(await settleAfter(harnessNoPlan, renderNoPlan, 100))
  const textNoPlanDiff = textOf(nodesNoPlan)
  assert.ok(textNoPlanDiff.includes('目标位置必须在配置的项目父目录内。'))
  assert.ok(nodesNoPlan.some((node) => node.props !== undefined && node.props['data-vibe-detail-diff'] === 'unavailable'))
  ok('计划不可用（plan=null）：主页不展示差异模块，设置弹层原样展示插件事实与 host warning')

  // —— 渲染 E：切换项目时读取失败 → 错误态 + 刷新 / 重试；重试成功后显示新项目（P1 回归）——
  const otherProject = {
    id: 'other-plugin',
    path: '/tmp/vibe-projects/other-plugin',
    dirName: 'other-plugin',
    displayName: '另一个插件',
    template: 'dsh-plugin',
    state: 'ready',
  }
  const otherDetail = {
    ...detailPayload,
    path: otherProject.path,
    dirName: 'other-plugin',
    manifest: { ...detailPayload.manifest, id: 'other-plugin', displayName: '另一个插件' },
    plan: { ...detailPayload.plan, id: 'other-plugin', displayName: '另一个插件', target: otherProject.path },
  }
  let otherOk = false
  globalThis.fetch = async (url) => {
    if (url === LIST_URL) {
      return responseOf({ parent: '/tmp/vibe-projects', projects: [project, otherProject], candidates: [], warnings: [] })
    }
    if (url.startsWith(ITEM_URL + '?')) {
      if (url.includes(encodeURIComponent(otherProject.path))) {
        if (!otherOk) throw new Error('offline')
        return responseOf(otherDetail)
      }
      return responseOf(detailPayload)
    }
    throw new Error('未预期的请求：' + url)
  }
  const harnessFail = createRuntime()
  const viewFail = definition.factory(() => harnessFail.runtime)
  const hFail = harnessFail.runtime.createElement
  const renderFail = () => harnessFail.render(hFail(viewFail.__internals.StudioPanel))
  let nodesFail = flatten(await settle(harnessFail, renderFail))
  // 先成功打开 A（让 state 里留着一份旧项目的数据），再切到读取失败的 B。
  nodesFail.find((node) => node.props !== undefined && node.props['data-vibe-project'] === project.path).props.onClick()
  nodesFail = flatten(await settleAfter(harnessFail, renderFail, 100))
  assert.equal(titleOf(nodesFail), '项目工作台')
  buttonByLabel(nodesFail, '返回看板').props.onClick()
  nodesFail = flatten(await settle(harnessFail, renderFail))
  nodesFail.find((node) => node.props !== undefined && node.props['data-vibe-project'] === otherProject.path).props.onClick()
  nodesFail = flatten(await settleAfter(harnessFail, renderFail, 100))
  let textFail = textOf(nodesFail)
  assert.ok(textFail.includes('读不到项目工作台'), '实际渲染：' + textFail)
  assert.ok(textFail.includes('插件 host 半身不可达'))
  assert.ok(textFail.includes('重试'))
  assert.equal(buttonByLabel(nodesFail, '刷新').props.disabled, false, '错误态下刷新按钮必须可用')
  otherOk = true
  buttonByLabel(nodesFail, '重试').props.onClick()
  nodesFail = flatten(await settleAfter(harnessFail, renderFail, 100))
  textFail = textOf(nodesFail)
  assert.equal(titleOf(nodesFail), '项目工作台')
  assert.ok(textFail.includes('另一个插件'))
  ok('切换到读取失败的项目 → 错误态 + 可刷新 / 重试（不会卡在 loading）；重试成功后显示新项目')

  // —— 渲染 F：技能副本已安装但 manifest 未声明 → 不误报「还没有 project-status 技能」（v0.23.7）——
  globalThis.fetch = async (url) => {
    if (url === LIST_URL) {
      return responseOf({
        parent: '/tmp/vibe-projects',
        projects: [project],
        candidates: [],
        templates: [{ id: 'dsh-plugin', label: 'DSH 插件', description: '' }],
        skills: [],
        warnings: [],
      })
    }
    if (url.startsWith(ITEM_URL + '?')) {
      return responseOf({
        ...detailPayload,
        skillsState: { dir: '.agents/skills', installed: ['project-guide', 'project-status'], error: '' },
      })
    }
    throw new Error('未预期的请求：' + url)
  }
  const harnessInstalled = createRuntime()
  const viewInstalled = definition.factory(() => harnessInstalled.runtime)
  const hInstalled = harnessInstalled.runtime.createElement
  const renderInstalled = () => harnessInstalled.render(hInstalled(viewInstalled.__internals.StudioPanel))
  let nodesInstalled = flatten(await settle(harnessInstalled, renderInstalled))
  nodesInstalled.find((node) => node.props !== undefined && node.props['data-vibe-project'] === project.path).props.onClick()
  nodesInstalled = flatten(await settleAfter(harnessInstalled, renderInstalled, 100))
  const textInstalled = textOf(nodesInstalled)
  assert.equal(nodesInstalled.some((node) => node.props !== undefined && node.props['data-vibe-workspace-status'] === 'ready'), true)
  assert.equal(textInstalled.includes('项目里还没有 project-status 技能'), false, '副本已在项目里，不应再提示技能缺失')
  assert.equal(buttonByLabel(nodesInstalled, '去纳管子页补齐技能'), undefined)
  ok('技能副本已安装（manifest 未声明）→ 工作台不再误报缺失、也不给无用的「补齐技能」入口（v0.23.7）')

  globalThis.fetch = originalFetch
}

console.log('21.5 项目功能图（R-29 段二 / v0.23.0）')
{
  const harness = createRuntime()
  const view = definition.factory(() => harness.runtime)
  const internals = view.__internals
  const h = harness.runtime.createElement

  const modulesPayloadOf = (patch) => ({
    schema: 1,
    revision: 3,
    updatedAt: '2026-11-05T09:30:00.000Z',
    units: [
      {
        id: 'kernel-contract',
        whenToUse: '要注册新能力或统一错误信封时',
        capability: 'kernel',
        kind: 'kernel',
        role: 'entry',
        level: 'full',
        side: 'host',
        exports: ['mountRoutes'],
        dependsOn: [],
        guard: '缺服务静默返回',
        constraints: ['INV-3'],
        keywords: ['路由'],
      },
      {
        id: 'task-store',
        whenToUse: '要建 / 改 / 移任务时',
        capability: 'tasks',
        kind: 'model',
        role: 'service',
        level: 'full',
        side: 'host',
        exports: ['readTasks'],
        dependsOn: ['kernel-contract'],
        guard: '坏文件下次写入前备份',
        constraints: ['INV-10'],
        keywords: ['任务库'],
      },
      {
        id: 'tasks-views',
        whenToUse: '要改任务看板界面时',
        capability: 'tasks',
        kind: 'view',
        role: 'ui',
        level: 'stub',
        side: 'client',
      },
    ],
    stats: { units: 3, full: 2, stub: 1, edges: 1 },
    coverage: { scanned: 4, covered: 2, ratio: 0.5, uncovered: ['src/orphan.js', 'src/dead.js'], uncoveredTotal: 2, truncated: false, skippedLinks: 0 },
    warnings: ['unit-x 依赖了未知单元：ghost'],
    ...patch,
  })
  const detailOf = (patch) => ({
    path: '/tmp/vibe-projects/demo-plugin',
    dirName: 'demo-plugin',
    managed: true,
    manifest: {
      schema: 1,
      id: 'demo-plugin',
      displayName: '演示插件',
      template: 'dsh-plugin',
      skills: ['project-guide'],
      git: { enabled: true, hooks: [] },
      createdAt: '2026-11-04T00:00:00.000Z',
    },
    manifestError: '',
    status: null,
    statusError: '',
    todos: { items: [], counts: { todo: 0, review: 0, ready: 0 } },
    todosError: '',
    modules: modulesPayloadOf(),
    modulesError: '',
    plan: null,
    warning: '',
    ...patch,
  })
  const sourceOf = (detail) => ({
    path: detail.path,
    state: { path: detail.path, phase: 'ready', detail, error: null },
    reload: () => {},
  })
  const mountModules = async (detail, extra = {}) => {
    const props = { detail: sourceOf(detail), onBack: extra.onBack ?? (() => {}), nowMs: extra.nowMs }
    return flatten(await settle(harness, () => harness.render(h(internals.ModulesPanel, props))))
  }

  // 1) 正常态：统计 / 覆盖率 / 新鲜度。
  // 新鲜度断言必须注入固定 nowMs：以前吃真实时钟，fixture 的 updatedAt 一旦被挂钟跨过 24h，
  // 「今天更新」就变成「1 天前」——闸门在一天里的特定时刻无故变红（探针要可判定，不跟真实时间走）。
  const MODULES_NOW = Date.parse('2026-11-05T12:00:00.000Z')
  let nodes = await mountModules(detailOf(), { nowMs: MODULES_NOW })
  let text = textOf(nodes)
  assert.equal(titleOf(nodes), '功能图')
  assert.ok(text.includes('3 个单元'), text)
  assert.ok(text.includes('依赖 1 条'))
  assert.ok(text.includes('1 个 stub'))
  assert.ok(text.includes('覆盖率 50%（2/4 文件）'))
  assert.ok(text.includes('未登记 2 个'))
  assert.ok(text.includes('今天更新'), '应有新鲜度文案：' + text)
  assert.equal(
    nodes.some((node) => node.props !== undefined && node.props['data-vibe-modules-stale'] === 'false'),
    true,
  )
  ok('功能图正常态：统计条（单元 / 依赖 / stub）+ 覆盖率（百分比 / 未登记数）+ 新鲜度')

  // 2) 分栏与能力分组：host / client 两栏，kernel / tasks 分组。
  const sides = nodes
    .filter((node) => node.props !== undefined && node.props['data-vibe-mod-side'] !== undefined)
    .map((node) => node.props['data-vibe-mod-side'])
  assert.deepEqual(sides, ['host', 'client'])
  const caps = nodes
    .filter((node) => node.props !== undefined && node.props['data-vibe-mod-cap'] !== undefined)
    .map((node) => node.props['data-vibe-mod-cap'])
  assert.deepEqual(caps, ['kernel', 'tasks', 'tasks'])
  ok('功能图分栏：按 side（host → client）分栏、栏内按 capability 分组')

  // 3) role 排序 + 卡片内容 + 被依赖计数。
  const cardIds = nodes
    .filter((node) => node.props !== undefined && node.props['data-vibe-mod'] !== undefined)
    .map((node) => node.props['data-vibe-mod'])
  assert.deepEqual(cardIds, ['kernel-contract', 'task-store', 'tasks-views'])
  assert.ok(text.includes('被依赖 1'), '被 kernel-contract 依赖一次应显示「被依赖 1」')
  assert.ok(text.includes('要注册新能力或统一错误信封时'))
  ok('功能图卡片：role 排序（entry → service → ui）、显示 whenToUse 与被依赖计数')

  // 4) 点卡片 → 选中详情（guard / 硬约束 / 导出）。
  nodes.find((node) => node.props !== undefined && node.props['data-vibe-mod'] === 'task-store').props.onClick()
  nodes = flatten(await settleAfter(harness, () => harness.render(h(internals.ModulesPanel, {
    detail: sourceOf(detailOf()),
    onBack: () => {},
  })), 0))
  text = textOf(nodes)
  assert.ok(text.includes('坏文件下次写入前备份'), '详情应显示 guard')
  assert.ok(text.includes('INV-10'))
  assert.ok(text.includes('kernel-contract'), '详情应显示依赖')
  assert.equal(
    nodes.some((node) => node.props !== undefined && node.props['data-vibe-mod'] === 'task-store' && node.props['data-active'] === 'true'),
    true,
  )
  ok('点单元卡 → 选中态 + 详情（降级边界 / 硬约束 / 依赖 / 导出）')

  // 5) 未覆盖清单与台账小问题。
  assert.ok(text.includes('src/orphan.js'))
  assert.ok(text.includes('还没归到任何功能单元的文件'))
  assert.ok(text.includes('ghost'), '应显示 dependsOn 悬空提示')
  ok('未覆盖文件清单与台账警告都渲染出来（覆盖率只提示、不判定）')

  // 6) 可能过期：updatedAt 很旧时给提示。
  const staleNodes = await mountModules(
    detailOf({ modules: modulesPayloadOf({ updatedAt: '2020-01-01T00:00:00.000Z' }) }),
  )
  const staleText = textOf(staleNodes)
  assert.ok(staleText.includes('可能过期'), staleText)
  assert.equal(
    staleNodes.some((node) => node.props !== undefined && node.props['data-vibe-modules-stale'] === 'true'),
    true,
  )
  ok('功能台账超过 14 天未更新 → 标「可能过期」（与状态库同口径）')

  // 7) 未初始化：教用户跑技能，不给错误。
  const emptyNodes = await mountModules(detailOf({ modules: null, modulesError: '' }))
  const emptyText = textOf(emptyNodes)
  assert.ok(emptyText.includes('还没有功能台账'))
  assert.ok(emptyText.includes('project-modules'))
  assert.equal(emptyNodes.some((node) => node.props !== undefined && node.props['data-vibe-modules-error'] !== undefined), false)
  ok('未初始化：显示「还没有功能台账」+ 技能名，不报错')

  // 8) 坏文件：只显示 modulesError + 修法，页面其余照常。
  const errorNodes = await mountModules(detailOf({ modules: null, modulesError: '功能台账不是合法 JSON。' }))
  const errorText = textOf(errorNodes)
  assert.ok(errorText.includes('功能台账读不出来'))
  assert.ok(errorText.includes('不是合法 JSON'))
  assert.ok(errorText.includes('刷新'))
  ok('坏功能台账：只给 modulesError 与修法，不白屏（INV-3）')

  // 9) 返回按钮接到 onBack。
  let backed = 0
  const backNodes = await mountModules(detailOf(), { onBack: () => { backed += 1 } })
  buttonByLabel(backNodes, '返回工作台').props.onClick()
  assert.equal(backed, 1)
  ok('功能图「返回工作台」接 onBack（回到工作台，不新开面板座位）')

  // 10) 工作台入口按钮两种态。
  const wsProps = (modules) => ({
    detail: sourceOf(detailOf({ modules })),
    templates: [],
    onBack: () => {},
    onAdopt: () => {},
    onModules: () => {},
  })
  let opened = 0
  const wsReady = flatten(await settle(harness, () => harness.render(h(internals.WorkspacePanel, {
    ...wsProps(modulesPayloadOf()),
    onModules: () => { opened += 1 },
  }))))
  const readyButton = wsReady.find((node) => node.props !== undefined && node.props['data-vibe-open-modules'] === 'ready')
  assert.ok(readyButton !== undefined, '有台账时工作台应有「功能图」入口')
  assert.equal(typeof readyButton.props.onClick, 'function')
  readyButton.props.onClick()
  assert.equal(opened, 1, '点「功能图」应切到功能图页')
  assert.ok(textOf(wsReady).includes('功能图 · 3 个单元'))
  // v0.37.0（R-51 / 提案 0046）：界面示意图搬成左栏独立入口，工作台不再有二级页按钮。
  assert.equal(
    wsReady.some((node) => node.props !== undefined && node.props['data-vibe-open-sketches'] !== undefined),
    false,
    '工作台不再渲染「界面示意图」按钮（左栏已有 UI/UX 入口）',
  )
  const wsEmpty = flatten(await settle(harness, () => harness.render(h(internals.WorkspacePanel, wsProps(null)))))
  const emptyButton = wsEmpty.find((node) => node.props !== undefined && node.props['data-vibe-open-modules'] === 'empty')
  assert.ok(emptyButton !== undefined)
  assert.ok(textOf(wsEmpty).includes('功能图（未登记）'))
  ok('工作台入口两种态：有台账显示「功能图 · N 个单元 · 覆盖率」，未登记显示「功能图（未登记）」')

  // 11) v0.23.3 回归：详情归一化（client Model 的字段白名单）必须把 host 的 `modules` / `modulesError`
  //     挑进 detail。上面 10) 直接喂 detail 夹具，测不到「fetch → 归一化 → 视图」这条链路；
  //     真实故障就是白名单漏挑 `modules`，工作台入口永远是「未登记」。
  const rawDetail = {
    path: '/tmp/vibe-projects/demo-plugin',
    dirName: 'demo-plugin',
    managed: true,
    manifest: {
      schema: 1,
      id: 'demo-plugin',
      displayName: '演示插件',
      template: 'dsh-plugin',
      skills: [],
      git: { enabled: true, hooks: [] },
      createdAt: '2026-11-04T00:00:00.000Z',
    },
    plan: null,
    warning: '',
    status: null,
    statusError: '',
    todos: { items: [], counts: { todo: 0, review: 0, ready: 0 } },
    todosError: '',
    modules: modulesPayloadOf(),
    modulesError: '',
  }
  const normalized = internals.normalizeProjectDetail(rawDetail)
  assert.equal(normalized.modules.units.length, 3)
  assert.equal(normalized.modules.stats.full, 2)
  assert.equal(normalized.modules.coverage.covered, 2)
  assert.deepEqual(normalized.modules.warnings, ['unit-x 依赖了未知单元：ghost'])
  assert.equal(normalized.modulesError, '')
  const normalizedNodes = flatten(await settle(harness, () => harness.render(h(internals.WorkspacePanel, {
    detail: sourceOf(normalized),
    templates: [],
    onBack: () => {},
    onAdopt: () => {},
    onModules: () => {},
  }))))
  assert.ok(
    normalizedNodes.some((node) => node.props !== undefined && node.props['data-vibe-open-modules'] === 'ready'),
    '归一化后的详情必须让工作台入口 ready；否则就是白名单又漏挑字段',
  )
  assert.ok(textOf(normalizedNodes).includes('功能图 · 3 个单元'))
  assert.equal(internals.normalizeProjectDetail({ path: '/tmp/x' }).modules, null)
  assert.equal(internals.normalizeProjectDetail({ ...rawDetail, modules: { units: 'nope' } }).modules, null)
  ok('详情归一化挑出 modules / modulesError，视图入口转 ready；缺字段 / units 非数组按未登记（v0.23.3 回归）')

  // 12) v0.23.4 回归：上面 10) / 11) 都是直接渲染 WorkspacePanel，绕过了 kernel 页面注册表
  //     （pages.js 的 props 中转）。真实故障就是这一层漏传 onModules：按钮渲染正常，onClick 是
  //     undefined，点了没反应。所以这里必须从 renderPage(PAGE_WORKSPACE) 走。
  let openedFromRegistry = 0
  const registryProps = {
    detail: sourceOf(detailOf()),
    templates: [],
    onBack: () => {},
    onBackWorkspace: () => {},
    onAdoptFor: () => {},
    onModules: () => { openedFromRegistry += 1 },
  }
  const registryNodes = flatten(
    await settle(harness, () => harness.render(h(internals.WorkspacePanel, registryProps))),
  )
  const registryButton = registryNodes.find(
    (node) => node.props !== undefined && node.props['data-vibe-open-modules'] === 'ready',
  )
  assert.ok(registryButton !== undefined, '页面注册表渲染的工作台应有「功能图」入口')
  assert.equal(typeof registryButton.props.onClick, 'function', '组合根必须把 onModules 传进 WorkspacePanel')
  registryButton.props.onClick()
  assert.equal(openedFromRegistry, 1, '点「功能图」应切到功能图弹层')

  let backFromRegistry = 0
  const modulesPageNodes = flatten(
    await settle(harness, () => harness.render(h(internals.ModulesPanel, {
      detail: sourceOf(detailOf()),
      onBack: () => { backFromRegistry += 1 },
    }))),
  )
  buttonByLabel(modulesPageNodes, '返回工作台').props.onClick()
  assert.equal(backFromRegistry, 1, 'ModulesPanel 的「返回工作台」必须走 onBack')
  ok('弹层接线：工作台入口可点（onModules）、功能图可返回（onBack）（v0.23.4 回归）')


  // 13) v0.23.5 回归：功能图页 / 工作台的可滚内容必须落在 `.vibe-root`（外壳不滚）。
  //     v0.23.6 起功能图页根改为 `.vibe-mod-shell`（滚动层 + 底部固定详情卡两个兄弟节点），
  //     滚动容器仍在，只是不再是页面根——所以这里改成「根是 flex 壳、里面必须有 vibe-root」。
  // R-70：页面注册表只剩主页，这些面板改由组合根的弹层承载；这里直接渲染组件（props 接线由 21 节的点击流程覆盖）。
  const overlayComponentOf = (page) => (
    page === internals.PAGE_MODULES ? internals.ModulesPanel
      : page === internals.PAGE_SETTINGS ? internals.WorkspaceSettingsPanel
        : internals.WorkspacePanel
  )
  const nodesOfPage = async (page, props) =>
    flatten(await settle(harness, () => harness.render(h(overlayComponentOf(page), props))))
  const classOf = (node) => (node.props !== undefined && typeof node.props.className === 'string' ? node.props.className : '')
  const modulesPage = await nodesOfPage(internals.PAGE_MODULES, {
    detail: sourceOf(detailOf()),
    onBackWorkspace: () => {},
  })
  assert.ok(
    classOf(modulesPage[0]).includes('vibe-mod-shell'),
    '功能图页根要有 flex 壳 vibe-mod-shell，实际：' + classOf(modulesPage[0]),
  )
  assert.ok(modulesPage.some((node) => classOf(node).includes('vibe-root')), '功能图页里要有滚动容器 .vibe-root')
  assert.ok(
    modulesPage.some((node) => node.props !== undefined && node.props['data-vibe-mod-dock'] !== undefined),
    '功能图页要有底部固定详情卡 .vibe-mod-dock',
  )
  assert.ok(modulesPage.some((node) => classOf(node).includes('vibe-page')), '功能图页里要有 .vibe-page 内容层')
  const workspacePage = await nodesOfPage(internals.PAGE_WORKSPACE, registryProps)
  assert.ok(classOf(workspacePage[0]).includes('vibe-root'), '工作台根要有滚动容器 vibe-root，实际：' + classOf(workspacePage[0]))
  ok('功能图页根是 flex 壳（滚动层 .vibe-root + 底部详情卡），工作台根仍是滚动容器 .vibe-root（v0.23.5 / v0.23.6 回归）')

  // 14) v0.23.6：详情卡是滚动层的兄弟节点（上下滚动时不动），右上角可收起 / 展开。
  const layoutProps = { detail: sourceOf(detailOf()), onBackWorkspace: () => {} }
  const renderModules = () => harness.render(h(internals.ModulesPanel, layoutProps))
  const topChildren = (node) => (Array.isArray(node.children) ? node.children : (node.children === undefined ? [] : [node.children]))
  let layoutTree = await settle(harness, renderModules)
  const layers = topChildren(layoutTree)
  const scrollLayer = layers.find((node) => classOf(node).includes('vibe-root'))
  const dockLayer = layers.find((node) => node.props !== undefined && node.props['data-vibe-mod-dock'] !== undefined)
  assert.ok(scrollLayer !== undefined, '功能图页第一层要有滚动层 .vibe-root')
  assert.ok(dockLayer !== undefined, '功能图页第一层要有底部详情卡 .vibe-mod-dock')
  assert.equal(
    flatten(scrollLayer).some((node) => node.props !== undefined && node.props['data-vibe-mod-detail'] !== undefined),
    false,
    '详情卡必须在滚动层之外（否则会跟着内容滚走）',
  )
  let layoutNodes = flatten(layoutTree)
  assert.equal(
    flatten(dockLayer).some((node) => node.props !== undefined && node.props['data-vibe-mod-detail'] !== undefined),
    true,
    '底部详情卡始终渲染（空态或选中态）',
  )
  layoutNodes.find((node) => node.props !== undefined && node.props['data-vibe-mod'] === 'kernel-contract').props.onClick()
  layoutTree = await settleAfter(harness, renderModules, 0)
  layoutNodes = flatten(layoutTree)
  const selectedDetail = layoutNodes.find(
    (node) => node.props !== undefined && node.props['data-vibe-mod-detail'] === 'kernel-contract',
  )
  assert.ok(selectedDetail !== undefined, '点卡后底部详情卡显示该单元')
  assert.equal(selectedDetail.props['data-collapsed'], 'false')
  let detailToggle = layoutNodes.find((node) => node.props !== undefined && node.props['data-vibe-mod-detail-toggle'] !== undefined)
  assert.ok(detailToggle !== undefined, '详情卡右上角要有收起按钮')
  assert.equal(detailToggle.props['aria-expanded'], 'true')
  assert.equal(detailToggle.props.title, '收起详情')
  detailToggle.props.onClick()
  layoutTree = await settleAfter(harness, renderModules, 0)
  layoutNodes = flatten(layoutTree)
  const collapsedDetail = layoutNodes.find(
    (node) => node.props !== undefined && node.props['data-vibe-mod-detail'] === 'kernel-contract',
  )
  assert.equal(collapsedDetail.props['data-collapsed'], 'true')
  assert.equal(textOf(layoutNodes).includes('缺服务静默返回'), false, '收起后详情行隐藏')
  assert.ok(textOf(layoutNodes).includes('kernel-contract'), '收起后仍显示单元标题')
  detailToggle = layoutNodes.find((node) => node.props !== undefined && node.props['data-vibe-mod-detail-toggle'] !== undefined)
  assert.equal(detailToggle.props['aria-expanded'], 'false')
  assert.equal(detailToggle.props.title, '展开详情')
  detailToggle.props.onClick()
  layoutTree = await settleAfter(harness, renderModules, 0)
  layoutNodes = flatten(layoutTree)
  const reExpanded = layoutNodes.find(
    (node) => node.props !== undefined && node.props['data-vibe-mod-detail'] === 'kernel-contract',
  )
  assert.equal(reExpanded.props['data-collapsed'], 'false')
  assert.ok(textOf(layoutNodes).includes('缺服务静默返回'), '再次展开后详情行回来')
  ok('v0.23.6：底部详情卡在滚动层之外（滚动不动），右上角可收起 / 展开，收起后隐藏详情行')
}

console.log('22.5 client kernel 页面注册表（R-21 / 路径 B）')
{
  const harness = createRuntime()
  const view = definition.factory(() => harness.runtime)
  const internals = view.__internals

  // R-70（提案 0066）：工作台只剩一个主页；创建 / 纳管 / 项目详情 / 功能图 / 设置改由弹层承载。
  // R-107（提案 0105）：技能页挂同一面板（壳内导航「项目 / 技能」），不新增左栏座位。
  assert.deepEqual([...internals.pageIds()].sort(), ['home', 'skills', 'sync'])
  assert.deepEqual(internals.capabilitiesForPanel(internals.PANEL_KEY).map((capability) => capability.id), ['projects', 'skills', 'sync'])
  assert.equal(internals.capabilityOfPage('skills').id, 'skills')
  assert.equal(internals.capabilityOfPage('sync').id, 'sync')
  assert.equal([...internals.pageIds()].includes('sketches'), false, 'UI/UX 搬进右栏 tab 后不再注册页面（R-60）')
  assert.equal([...internals.pageIds()].includes('tasks'), false, '任务面板并入主页后不再注册页面')
  ok('kernel 页面表 = 工作台主页（home）+ 技能页（skills）+ 同步页（sync）；壳内能力导航「项目 / 技能 / 同步」')

  internals.registerPage({ id: 'probe-page', render: () => 'probe-render' })
  internals.setDefaultPage('probe-page')
  assert.equal(internals.renderPage('unknown-page', {}), 'probe-render')
  internals.setDefaultPage('home')
  ok('未知 page id 回退默认页（加能力只注册页面，不改组合根 if/else）')
}


console.log('26. 项目 MCP 分配（R-34 / 提案 0034）')
{
  // 1) Model：读面归一化（坏条目跳过 / 坏形状按不限制 / stale 去重）。
  const full = internals.normalizeProjectMcp({
    servers: [
      { serverName: 'devtools', transport: 'stdio', target: 'npx' },
      { serverName: 'db', transport: 'streamable-http', target: 'db.example' },
      { serverName: '', transport: 'stdio' },
      'not-an-object',
    ],
    enabled: ['devtools', 'devtools'],
    stale: ['gone', 'gone'],
    updatedAt: '2026-11-06T00:00:00.000Z',
    error: '',
  })
  assert.deepEqual(full.servers.map((server) => server.serverName), ['devtools', 'db'])
  assert.deepEqual(full.enabled, ['devtools'])
  assert.deepEqual(full.stale, ['gone'])
  assert.equal(full.error, '')
  assert.equal(full.updatedAt, '2026-11-06T00:00:00.000Z')
  assert.equal(internals.normalizeProjectMcp({ servers: [], enabled: {} }).enabled, null)
  assert.equal(internals.normalizeProjectMcp(undefined), null)
  ok('normalizeProjectMcp：坏条目跳过 / enabled 坏形状按不限制 / stale 去重 / 缺字段返回 null')

  // 2) Model：状态文案与草稿口径。
  const three = internals.normalizeProjectMcp({
    servers: [
      { serverName: 'devtools', transport: 'stdio', target: 'npx' },
      { serverName: 'db', transport: 'streamable-http', target: 'db.example' },
    ],
    enabled: ['devtools', 'gone'],
    stale: ['gone'],
    error: '',
  })
  assert.equal(internals.mcpStateOf(null).id, 'unavailable')
  assert.equal(internals.mcpStateOf({ servers: [], enabled: null, stale: [], error: '读取失败' }).id, 'unreadable')
  assert.equal(internals.mcpStateOf(internals.normalizeProjectMcp({ servers: [], enabled: null })).id, 'unrestricted')
  assert.equal(internals.mcpStateOf(internals.normalizeProjectMcp({ servers: [], enabled: [] })).id, 'blocked')
  assert.equal(internals.mcpStateOf(three).id, 'assigned')
  assert.deepEqual(internals.mcpDraftOf(three), ['devtools'])
  const allServers = internals.normalizeProjectMcp({
    servers: [{ serverName: 'a' }, { serverName: 'b' }],
    enabled: null,
  })
  assert.deepEqual(internals.mcpDraftOf(allServers), ['a', 'b'])
  ok('mcpStateOf / mcpDraftOf：不限制 / 全部屏蔽 / 已分配；stale 不进草稿')

  // 3) Model：请求体与保存（POST canonical 写路由；enabled null = 恢复不限制）。
  assert.deepEqual(internals.mcpPayloadOf('/tmp/p', null), { path: '/tmp/p', enabled: null })
  assert.deepEqual(internals.mcpPayloadOf('/tmp/p', ['a', 'a', '']), { path: '/tmp/p', enabled: ['a'] })
  assert.throws(() => internals.mcpPayloadOf('', null), (error) => error.code === 'INVALID_INPUT')
  let captured = null
  const savedMcp = await internals.saveProjectMcp({
    path: '/tmp/p',
    enabled: ['devtools'],
    fetchImpl: async (url, init) => {
      captured = { url, init }
      return {
        json: async () => ({
          ok: true,
          value: { servers: [{ serverName: 'devtools', transport: 'stdio', target: 'npx' }], enabled: ['devtools'], stale: [], updatedAt: 'x', error: '' },
        }),
      }
    },
  })
  assert.equal(captured.url, MCP_URL)
  assert.equal(captured.init.method, 'POST')
  assert.deepEqual(JSON.parse(captured.init.body), { path: '/tmp/p', enabled: ['devtools'] })
  assert.deepEqual(savedMcp.enabled, ['devtools'])
  await assert.rejects(
    () => internals.saveProjectMcp({ path: '/tmp/p', enabled: [], fetchImpl: async () => ({ json: async () => ({ ok: true, value: null }) }) }),
    (error) => error.code === 'INVALID_RESPONSE',
  )
  ok('saveProjectMcp：POST /projects/operations/mcp（{ path, enabled }），坏回包 INVALID_RESPONSE')

  // 4) 详情白名单：GET /projects/item 的 mcp 字段必须被挑出来。
  const detail = internals.normalizeProjectDetail({
    path: '/tmp/mcp-demo',
    dirName: 'mcp-demo',
    managed: true,
    manifest: { schema: 1, id: 'mcp-demo', displayName: 'MCP 演示', template: 'dsh-plugin', skills: [], git: { enabled: false, hooks: [] }, createdAt: 'x' },
    plan: null,
    mcp: { servers: [{ serverName: 'devtools', transport: 'stdio', target: 'npx' }], enabled: ['devtools'], stale: [], updatedAt: 'x', error: '' },
  })
  assert.ok(detail.mcp !== null)
  assert.deepEqual(detail.mcp.enabled, ['devtools'])
  ok('normalizeProjectDetail 挑出 mcp（漏挑会让设置页区块永远显示不可用）')

  // 5) View：四种形态 + 勾选 / 保存 / 恢复 / 状态提示。
  const serverRows = [
    { serverName: 'devtools', transport: 'stdio', target: 'npx' },
    { serverName: 'db', transport: 'streamable-http', target: 'db.example' },
  ]
  const mcpOf = (overrides) => internals.normalizeProjectMcp({
    servers: serverRows,
    enabled: null,
    stale: [],
    updatedAt: 'x',
    error: '',
    ...(overrides === undefined ? {} : overrides),
  })
  const panelOf = (overrides) => ({
    mcp: mcpOf(),
    draft: null,
    busy: false,
    error: null,
    notice: '',
    start() {},
    cancel() {},
    toggle() {},
    save() {},
    restore() {},
    ...(overrides === undefined ? {} : overrides),
  })
  // 直接调用组件（不走 harness）时，子组件（McpServerRow / Badge / WarningBar…）是函数元素：
  // 先展开成原生元素再拍平，断言才能看到真正的 input / button。
  const expand = (node) => {
    if (node === null || node === undefined) return []
    if (Array.isArray(node)) return node.flatMap(expand)
    if (typeof node === 'object' && typeof node.type === 'function') {
      const children = node.children.length === 1 ? node.children[0] : node.children
      return expand(node.type({ ...(node.props ?? {}), children }))
    }
    if (typeof node === 'object') return [{ ...node, children: expand(node.children) }]
    return [node]
  }
  const render = (panel) => flatten(expand(internals.McpSection({ panel })))
  const attr = (nodes, key, value) => nodes.find((node) => node.props !== undefined && node.props[key] === value)

  const unavailable = render(panelOf({ mcp: null }))
  assert.ok(attr(unavailable, 'data-vibe-mcp', 'unavailable') !== undefined)
  ok('MCP 区块：旧 host 没有 mcp 字段 → 「不可用」降级（不报错）')

  const empty = render(panelOf({ mcp: mcpOf({ servers: [] }) }))
  assert.ok(attr(empty, 'data-vibe-mcp', 'empty') !== undefined)
  assert.ok(textOf(empty).includes('没有配置 MCP server'))
  ok('MCP 区块：profile 没有全局 MCP 行 → 空态说明，不给勾选')

  const unrestricted = render(panelOf())
  assert.ok(attr(unrestricted, 'data-vibe-mcp', 'unrestricted') !== undefined)
  const unrestrictedChecks = unrestricted.filter((node) => node.props !== undefined && node.props['data-vibe-mcp-check'] !== undefined)
  assert.equal(unrestrictedChecks.length, 2)
  assert.ok(unrestrictedChecks.every((node) => node.props.checked === true && node.props.disabled === true))
  assert.ok(buttonByLabel(unrestricted, '为本项目分配') !== undefined)
  ok('MCP 区块：未配置 = 不限制（全部勾选且只读）+ 「为本项目分配」')

  const calls = []
  const assigned = render(panelOf({
    mcp: mcpOf({ enabled: ['devtools'] }),
    start: () => calls.push('start'),
    restore: () => calls.push('restore'),
  }))
  assert.ok(attr(assigned, 'data-vibe-mcp', 'assigned') !== undefined)
  const assignedChecks = assigned.filter((node) => node.props !== undefined && node.props['data-vibe-mcp-check'] !== undefined)
  assert.deepEqual(assignedChecks.map((node) => [node.props['data-vibe-mcp-check'], node.props.checked, node.props.disabled]), [
    ['devtools', true, true],
    ['db', false, true],
  ])
  buttonByLabel(assigned, '调整分配').props.onClick()
  buttonByLabel(assigned, '恢复不限制').props.onClick()
  assert.deepEqual(calls, ['start', 'restore'])
  ok('MCP 区块：已配置 → 按白名单勾选（只读）+ 「调整分配 / 恢复不限制」')

  const toggled = []
  const editing = render(panelOf({
    mcp: mcpOf({ enabled: ['devtools'] }),
    draft: ['devtools'],
    toggle: (name, checked) => toggled.push([name, checked]),
    save: () => toggled.push(['save']),
    cancel: () => toggled.push(['cancel']),
  }))
  const editableChecks = editing.filter((node) => node.props !== undefined && node.props['data-vibe-mcp-check'] !== undefined)
  assert.ok(editableChecks.every((node) => node.props.disabled === false))
  editableChecks.find((node) => node.props['data-vibe-mcp-check'] === 'db').props.onChange({ target: { checked: true } })
  buttonByLabel(editing, '保存分配').props.onClick()
  buttonByLabel(editing, '取消').props.onClick()
  assert.deepEqual(toggled, [['db', true], ['save'], ['cancel']])
  ok('MCP 区块：编辑态 → 勾选框可点、保存 / 取消回调组合根状态')

  const blocked = render(panelOf({ mcp: mcpOf({ enabled: [] }) }))
  assert.ok(attr(blocked, 'data-vibe-mcp', 'blocked') !== undefined)
  const blockedChecks = blocked.filter((node) => node.props !== undefined && node.props['data-vibe-mcp-check'] !== undefined)
  assert.ok(blockedChecks.every((node) => node.props.checked === false))
  ok('MCP 区块：enabled=[] → 「全部屏蔽」且全部不勾选')

  const withStale = render(panelOf({ mcp: mcpOf({ enabled: ['devtools'], stale: ['gone'] }) }))
  assert.ok(textOf(withStale).includes('gone'))
  assert.ok(textOf(withStale).includes('已不存在'))
  ok('MCP 区块：白名单里有已不存在的 server → 警告列出（保存时丢弃）')

  const failed = render(panelOf({ error: { message: '保存失败：网络不可达', hint: '确认插件 host 半身已激活。' } }))
  const failedBar = attr(failed, 'data-vibe-mcp-error', '')
  assert.ok(failedBar !== undefined)
  assert.ok(textOf(failed).includes('保存失败：网络不可达'))
  const savedNotice = render(panelOf({ notice: '已保存：改动对之后新建的会话生效。' }))
  assert.ok(attr(savedNotice, 'data-vibe-mcp-notice', '') !== undefined)
  ok('MCP 区块：保存失败显示错误与下一步提示；成功显示提示')

  const busy = render(panelOf({ mcp: mcpOf({ enabled: ['devtools'] }), draft: ['devtools'], busy: true }))
  const savingButton = buttonByLabel(busy, '保存中…')
  assert.ok(savingButton !== undefined)
  assert.equal(savingButton.props.disabled, true)
  ok('MCP 区块：保存中按钮置灰并显示「保存中…」')

  // 6) 设置弹层接线：组合根必须把 mcp 透传给 WorkspaceSettingsPanel（漏传 = 区块不出现）。
  const detailSource = {
    state: { path: detail.path, phase: 'ready', detail, error: null },
    path: detail.path,
    reload() {},
  }
  const settingsProps = {
    detail: detailSource,
    templates: [],
    mcp: panelOf({ mcp: mcpOf({ enabled: ['devtools'] }) }),
    onAdopt() {},
    onBack() {},
    onBackWorkspace() {},
  }
  const factsPage = flatten(expand(internals.WorkspaceSettingsPanel(settingsProps)))
  assert.ok(attr(factsPage, 'data-vibe-settings-panel', 'facts') !== undefined, '设置弹层默认应停在「插件事实」tab')
  assert.equal(attr(factsPage, 'data-vibe-mcp', 'assigned'), undefined, '默认 tab 不应同时渲染 MCP 区块')
  const pageNodes = flatten(expand(internals.WorkspaceSettingsPanel({ ...settingsProps, tab: 'mcp' })))
  assert.ok(attr(pageNodes, 'data-vibe-settings-panel', 'mcp') !== undefined, '指定 tab=mcp 应渲染 MCP 面板')
  assert.ok(attr(pageNodes, 'data-vibe-mcp', 'assigned') !== undefined, '设置弹层没有渲染 MCP 区块：组合根漏传 props.mcp')
  let pickedTab = ''
  const tabPage = flatten(expand(internals.WorkspaceSettingsPanel({ ...settingsProps, onTab: (id) => { pickedTab = id } })))
  tabPage.find((node) => node.props !== undefined && node.props['data-vibe-settings-tab'] === 'diff').props.onClick()
  assert.equal(pickedTab, 'diff', '点 Tab 应把 tab id 交给组合根（props.onTab）')
  ok('设置弹层接线：Tab 默认插件事实 / 指定 mcp tab 渲染 MCP 区块；点 Tab 回调组合根，MCP 区块随 props.mcp 渲染')
}

console.log('27. 界面页面 + 旁注（R-59 / v0.44.0：HTML 真源 + 元素树标注）')
{
  /** 按属性名 + 值找节点（视图断言用）。 */
  function attrOf(nodes, name, value) {
    return nodes.find((node) => node.props !== undefined && node.props[name] === value)
  }
  function attrsOf(nodes, name) {
    return nodes.filter((node) => node.props !== undefined && node.props[name] !== undefined)
  }

  // 27.1 跨半身常量：host 写面信封与 client 契约必须同值。
  assert.equal(HOST_ANNOTATIONS_FORMAT, internals.UI_ANNOTATIONS_FORMAT, 'host / client 的旁注 format 漂移：保存会被 host 拒绝')
assert.equal(HOST_SIZE_FORMAT, internals.UI_SIZE_FORMAT, 'host / client 的页面尺寸 format 漂移：保存会被 host 拒绝')
  assert.equal(HOST_INDEX_FILE, internals.UI_INDEX_FILE, 'host / client 的目录文件名漂移：新建指令会指错文件')
  assert.equal(HOST_INDEX_FORMAT, internals.UI_INDEX_FORMAT, 'host / client 的目录 format 漂移：技能 / 新建指令会写错格式')
  assert.equal(internals.UI_HTML_FORMAT, 'ui-html/v1')
  ok('跨半身同值：host / client 的 ui-html-annotations/v1 / ui-html-size/v1 一致；页面规范标识 = ui-html/v1')

  // 27.2 页面规范：标题 / id 提取 / 问题判定 / 预览加固。
  const goodHtml = '<!doctype html>\n<html lang="zh-CN"><head><meta charset="utf-8"><title> 项目 列表 </title><style>:root{--bg:#111}</style></head><body><main data-vs-id="shell"><button data-vs-id="btn-new">新建</button></main></body></html>'
  assert.equal(internals.uiPageTitleOf(goodHtml), '项目 列表')
  assert.equal(internals.uiPageTitleOf('<html><body>没有标题</body></html>'), '')
  assert.deepEqual(internals.uiElementIdsOf('<i data-vs-id="a"></i><b data-vs-id=\'b\'></b><i data-vs-id="a"></i>'), ['a', 'b', 'a'])
  assert.equal(internals.isUiKebab('btn-new'), true)
  assert.equal(internals.isUiKebab('Btn_New'), false)
  assert.deepEqual(internals.uiPageProblemList(goodHtml), [], '合规页面不该有问题')
  assert.equal(internals.uiPageProblemList('<html><body><script>alert(1)</script></body></html>').some((p) => p.code === 'HAS_SCRIPT'), true)
  assert.equal(internals.uiPageProblemList('<html><body><i data-vs-id="dup"></i><i data-vs-id="dup"></i></body></html>').some((p) => p.code === 'DUPLICATE_ID'), true)
  assert.equal(internals.uiPageProblemList('<html><body><img src="https://x/y.png"></body></html>').some((p) => p.code === 'HAS_EXTERNAL'), true)
  assert.equal(internals.uiPageProblemList('<html><body><img src="./a.png"></body></html>').some((p) => p.code === 'HAS_RELATIVE'), true)
  assert.equal(internals.uiPageProblemList('<body>不是页面</body>').some((p) => p.code === 'NO_HTML' && p.level === 'error'), true)
  assert.equal(internals.uiPageProblemList('').some((p) => p.code === 'EMPTY'), true)
  ok('页面规范：标题提取、data-vs-id 提取（含重复）、问题判定（脚本 / 外链 / 重复 id / 缺 html / 空文件）')

  // 27.2b data-vs-id 采集只认真实标签（R-102 / 提案 0101）：CSS 属性选择器 / 注释 / 脚本里的同名串不算声明。
  const styleRefHtml = '<html><head><style>.chip[data-vs-id="x"]{color:red}</style></head><body><i data-vs-id="x"></i></body></html>'
  assert.deepEqual(internals.uiElementIdsOf(styleRefHtml), ['x'], 'CSS 属性选择器不该被算成 data-vs-id 声明')
  assert.equal(internals.uiPageProblemList(styleRefHtml).some((p) => p.code === 'DUPLICATE_ID'), false, '自己 CSS 里的选择器不该让页面被判重复')
  assert.deepEqual(internals.uiElementIdsOf('<html><body><!-- <i data-vs-id="old"></i> --></body></html>'), [], '注释掉的旧元素不是页面里的元素')
  assert.deepEqual(internals.uiElementIdsOf('<html><body><script>const s = \'data-vs-id="ghost"\'</script><i data-vs-id="ghost"></i></body></html>'), ['ghost'], '脚本字符串里的同名串不算声明')
  assert.equal(internals.uiPageProblemList('<html><body><i data-vs-id="dup"></i><i data-vs-id="dup"></i></body></html>').some((p) => p.code === 'DUPLICATE_ID'), true, '真重复仍要报（不能剥过头）')
  const danglingAfterDelete = internals.uiDanglingItems(
    [{ id: 'a-1', kind: 'prompt', target: 'gone', status: 'open' }],
    internals.uiElementIdsOf('<html><head><style>.chip[data-vs-id="gone"]{}</style></head><body><i data-vs-id="keep"></i></body></html>'),
  )
  assert.deepEqual(danglingAfterDelete.map((entry) => entry.target), ['gone'], '元素删了、只剩 CSS 选择器时必须判悬空')
  ok('data-vs-id 采集：CSS 属性选择器 / 注释 / 脚本里的同名串不算声明，真重复仍报，悬空判定不被残留选择器掩盖')

  const hardened = internals.uiPreviewHtmlOf('<html><head><title>t</title></head><body><script>alert(1)</script><div data-vs-id="a">x</div></body></html>')
  assert.equal(hardened.includes('<script'), false, '标注运行时预览加固必须移除 <script>（演示运行时另见 27.19）')
  assert.ok(hardened.includes("Content-Security-Policy"), '预览加固必须注入 CSP')
  assert.ok(/<head><meta http-equiv="Content-Security-Policy"/.test(hardened), 'CSP 要进 <head> 最前面')
  assert.ok(hardened.includes('data-vs-id="a"'), '加固不能吞掉页面内容')
  const noHead = internals.uiPreviewHtmlOf('<html><body><div>x</div></body></html>')
  assert.ok(noHead.includes('<head><meta http-equiv="Content-Security-Policy"'), '缺 <head> 时要在 <html> 后补一个')
  ok('预览加固：移除 script / base、注入最严 CSP（缺 head 也能补），且保留页面内容')

  // 27.3 元素树投影（纯对象，不需要 DOM）。
  const fakeNode = (tag, attrs, children, text) => ({
    tagName: tag.toUpperCase(),
    attrs: attrs ?? {},
    children: children ?? [],
    textContent: text ?? '',
  })
  const treeBody = fakeNode('body', {}, [
    fakeNode('style', {}),
    fakeNode('main', { 'data-vs-id': 'shell' }, [
      fakeNode('button', { 'data-vs-id': 'btn-new' }, [], '新建'),
    ]),
    fakeNode('div', {}),
  ])
  const built = internals.uiBuildPageTree({ body: treeBody })
  assert.deepEqual(built.rows.map((row) => row.tag), ['body', 'main', 'button', 'div'], '跳过 style，保留无 id 元素')
  assert.deepEqual(built.ids, ['body', 'shell', 'btn-new'], 'body 用合成 id；只收集声明了 data-vs-id 的元素')
  assert.equal(built.rows[0].parentVsId, '')
  assert.equal(built.rows[1].parentVsId, 'body')
  assert.equal(built.rows[1].index, 1, 'index 按父元素 DOM children 计（style 占 0）')
  assert.equal(built.rows[2].depth, 2)
  assert.equal(built.rows[3].vsId, '', '没有 data-vs-id 的行 vsId 为空')
  assert.equal(internals.uiRowOfVsId(built.rows, 'shell').tag, 'main')
  assert.deepEqual(internals.uiInsertPositionOf(built.rows, 'shell', 9), { parent: 'shell', index: 1 }, '越界按追加')
  ok('元素树投影：跳过 style / 合成 body id / 只收集 data-vs-id / parent+index / 插入位置越界归一')

  // 27.3b 场景（R-100 / 提案 0099）：一屏一份 HTML 里的变体条件区域 + 原生 <dialog> 覆盖层。
  const sceneHtml = [
    '<!doctype html><html><body>',
    '<main data-vs-id="shell">',
    '<section data-vs-id="list"><button data-vs-id="btn-new" data-vs-opens="new-project">新建</button></section>',
    '<section data-vs-id="empty" data-vs-variant="state=empty" data-vs-variant-label="空态"><button data-vs-id="empty-cta">去创建</button></section>',
    '<section data-vs-id="error" data-vs-variant="state=error">出错</section>',
    '</main>',
    '<dialog data-vs-overlay="new-project" data-vs-overlay-title="新建项目"><h2>新建项目</h2><input data-vs-id="field-name"></dialog>',
    '</body></html>',
  ].join('')
  const sceneInfo = internals.uiSceneOf(sceneHtml)
  assert.equal(sceneInfo.hasScene, true, '有变体 / 覆盖层 = hasScene')
  assert.equal(sceneInfo.axes.length, 1)
  assert.deepEqual(sceneInfo.axes[0].values.map((value) => value.value), ['default', 'empty', 'error'], '每个轴隐含 default，值按声明顺序')
  assert.equal(sceneInfo.axes[0].values.find((value) => value.value === 'empty').label, '空态', 'data-vs-variant-label 进入轴值标签')
  assert.deepEqual(sceneInfo.overlays, [{ id: 'new-project', title: '新建项目', scrim: true, esc: true }], '覆盖层缺省 scrim + esc')
  assert.equal(sceneInfo.targets['btn-new'].opens, 'new-project', '触发元素记录 data-vs-opens')
  assert.equal(sceneInfo.targets['empty-cta'].variant, 'state=empty', '变体里的子元素继承所在场景')
  assert.equal(sceneInfo.targets['field-name'].overlay, 'new-project', '覆盖层里的元素记录 overlay')
  assert.deepEqual(sceneInfo.issues, [], '合规场景没有问题码')

  const defaultScene = internals.uiSceneDefaultOf(sceneInfo)
  assert.deepEqual(defaultScene, { axes: { state: 'default' }, overlay: '' }, '初始场景 = 所有轴 default + 不打开覆盖层')
  const emptyScene = internals.uiSceneForTargetOf(sceneInfo, 'empty-cta')
  assert.deepEqual(emptyScene, { axes: { state: 'empty' }, overlay: '' }, '跳到目标所在场景')
  const overlayScene = internals.uiSceneForTargetOf(sceneInfo, 'field-name')
  assert.deepEqual(overlayScene, { axes: { state: 'default' }, overlay: 'new-project' }, '覆盖层目标 = 默认变体 + 打开覆盖层')
  assert.equal(internals.uiSceneMatchesOf('state=empty', { axes: { state: 'empty' } }), true)
  assert.equal(internals.uiSceneMatchesOf('state=empty', defaultScene), false)
  assert.equal(internals.uiSceneMatchesOf('state=empty layout=narrow', { axes: { state: 'empty' } }), false, '每一对轴都要匹配')
  assert.equal(internals.uiSceneMatchesOf('state=empty layout=narrow', { axes: { state: 'empty', layout: 'narrow' } }), true, '多轴同时匹配')
  assert.equal(internals.uiSceneMatchesOf('', defaultScene), true, '没有变体属性 = 始终显示')
  assert.equal(internals.uiSceneHiddenOf(fakeNode('section', { 'data-vs-variant': 'state=empty' }), defaultScene), true)
  assert.equal(internals.uiSceneHiddenOf(fakeNode('section', { 'data-vs-variant': 'state=empty' }), { axes: { state: 'empty' } }), false)
  assert.deepEqual(internals.uiSceneNormalizeOf({ axes: { state: 'nope', ghost: 'x' }, overlay: 'nope' }, sceneInfo), { axes: { state: 'default' }, overlay: '' }, '未知轴 / 值 / 覆盖层一律丢弃')
  assert.equal(internals.uiSceneKeyOf({ axes: { state: 'empty', layout: 'narrow' }, overlay: 'x' }), 'layout=narrow|state=empty|overlay=x', '场景键按轴排序，effect 依赖稳定')
  assert.equal(internals.uiSceneIsDefaultOf(defaultScene), true)
  assert.equal(internals.uiSceneIsDefaultOf(emptyScene), false)
  assert.equal(internals.uiSceneTargetSceneOf(sceneInfo, 'empty').label, '空态', '旁注「所在场景」用轴值标签')
  assert.equal(internals.uiSceneTargetSceneOf(sceneInfo, 'field-name').label, '覆盖层：新建项目')
  assert.deepEqual(internals.uiSceneOpensTargetOf(sceneInfo, 'btn-new'), { id: 'new-project', title: '新建项目', exists: true })
  assert.equal(internals.uiSceneOpensTargetOf(sceneInfo, 'shell'), null)
  assert.deepEqual(internals.uiSceneSummaryOf(sceneInfo, emptyScene), { label: '空态', overlayTitle: '' })
  assert.deepEqual(internals.uiSceneSummaryOf(sceneInfo, overlayScene), { label: '默认', overlayTitle: '新建项目' })
  assert.deepEqual(internals.uiSceneDismissOf('explicit'), [], 'explicit = 只能点关闭按钮')
  assert.deepEqual(internals.uiSceneDismissOf('scrim'), ['scrim'])
  assert.deepEqual(internals.uiSceneDismissOf(''), ['scrim', 'esc'])
  assert.equal(internals.uiSceneVisibleOf(sceneInfo, 'empty', defaultScene), false)
  assert.equal(internals.uiSceneVisibleOf(sceneInfo, 'empty', emptyScene), true)
  assert.equal(internals.uiSceneVisibleOf(sceneInfo, 'field-name', defaultScene), false, '覆盖层没打开时它的元素不可见')
  assert.equal(internals.uiSceneVisibleOf(sceneInfo, 'field-name', overlayScene), true)
  assert.equal(internals.uiSceneVisibleOf(sceneInfo, 'shell', overlayScene), false, '覆盖层打开时只显示覆盖层内容')
  assert.equal(internals.uiSceneVisibleOf(sceneInfo, 'unknown-id', defaultScene), true, '页面里没有的 id 不主动清选中')
  assert.equal(internals.uiSceneAxisLabelOf('state'), '状态')
  assert.deepEqual(internals.uiSceneRootAttrsOf(emptyScene), { 'data-vibe-ui-scene-state': 'empty' })

  const sceneBody = fakeNode('body', {}, [
    fakeNode('main', { 'data-vs-id': 'shell' }, [
      fakeNode('section', { 'data-vs-id': 'list' }, [fakeNode('button', { 'data-vs-id': 'btn-new', 'data-vs-opens': 'new-project' })]),
      fakeNode('section', { 'data-vs-id': 'empty', 'data-vs-variant': 'state=empty' }, [fakeNode('button', { 'data-vs-id': 'empty-cta' })]),
      fakeNode('section', { 'data-vs-id': 'error', 'data-vs-variant': 'state=error' }),
    ]),
    fakeNode('dialog', { 'data-vs-overlay': 'new-project' }, [fakeNode('input', { 'data-vs-id': 'field-name' })]),
  ])
  const defaultTree = internals.uiBuildPageTree({ body: sceneBody }, { scene: defaultScene })
  assert.deepEqual(defaultTree.ids, ['body', 'shell', 'list', 'btn-new'], '默认场景：隐藏变体与未打开的 dialog 都不进树')
  assert.equal(defaultTree.rows.find((row) => row.vsId === 'btn-new').overlay, '')
  const emptyTree = internals.uiBuildPageTree({ body: sceneBody }, { scene: emptyScene })
  assert.equal(emptyTree.ids.includes('empty-cta'), true, '空态场景：变体区域与其子元素进树')
  assert.equal(emptyTree.rows.find((row) => row.vsId === 'empty').scene, 'state=empty', '树行带所在变体')
  const overlayTree = internals.uiBuildPageTree({ body: sceneBody }, { scene: overlayScene })
  assert.deepEqual(overlayTree.ids, ['field-name'], '覆盖层打开：树只显示 dialog 子树')
  assert.equal(overlayTree.rows.find((row) => row.vsId === 'field-name').overlay, 'new-project')

  const badVariant = internals.uiSceneIssuesOf('<div data-vs-variant="state"></div><div data-vs-variant="default=empty"></div>')
  assert.equal(badVariant.filter((issue) => issue.code === 'BAD_VARIANT').length >= 2, true, '坏 token 与 default 轴名都报 BAD_VARIANT')
  assert.deepEqual(internals.uiSceneIssuesOf('<div data-vs-variant="state=default"></div>'), [], '显式 state=default 合法（基础区域，与隐含默认同义）')
  assert.equal(internals.uiSceneIssuesOf('<dialog data-vs-overlay="x"></dialog><dialog data-vs-overlay="x"></dialog>').some((issue) => issue.code === 'DUP_OVERLAY'), true)
  assert.equal(internals.uiSceneIssuesOf('<div data-vs-overlay="x"></div>').some((issue) => issue.code === 'OVERLAY_NOT_DIALOG'), true)
  assert.equal(internals.uiSceneIssuesOf('<button data-vs-opens="missing">x</button>').some((issue) => issue.code === 'ORPHAN_OPENS'), true)
  assert.equal(internals.uiSceneIssuesOf('<dialog data-vs-overlay="x"><button data-vs-opens="x">x</button></dialog>').some((issue) => issue.code === 'NESTED_OVERLAY'), true)
  assert.equal(internals.uiPageProblemList('<html><body><dialog data-vs-overlay="x"></dialog><dialog data-vs-overlay="x"></dialog></body></html>').some((p) => p.code === 'DUP_OVERLAY'), true, '场景问题码并进页面问题列表')

  const sceneBar = flatten(internals.UiSceneBar({ info: sceneInfo, scene: emptyScene }))
  assert.equal(sceneBar.filter((node) => node.props?.['data-vibe-ui-scene-value'] !== undefined).length, 3, '一个轴三个值（默认 / 空态 / 错误）')
  assert.equal(sceneBar.filter((node) => node.props?.['data-vibe-ui-overlay-option'] !== undefined).length, 2, '覆盖层入口 = 屏幕 + 新建项目')
  assert.equal(sceneBar.find((node) => node.props?.['data-vibe-ui-scene-value'] === 'empty').props['data-active'], 'true')
  assert.equal(internals.UiSceneBar({ info: { hasScene: false } }), null, '普通页不画场景栏')
  const sceneBarDemo = flatten(internals.UiSceneBar({ info: sceneInfo, scene: defaultScene, compact: true, disabled: true }))
  assert.equal(sceneBarDemo.find((node) => node.props?.['data-vibe-ui-scene-bar'] !== undefined).props['data-disabled'], 'true', '演示态场景栏禁用')

  // 预览注入（纯 DOM 形状的对象）：隐藏属性 / 根属性 / showModal / close，全部只在运行时。
  const makeSceneDoc = () => {
    const root = {
      attributes: [],
      getAttribute(name) {
        const found = this.attributes.find((attr) => attr.name === name)
        return found === undefined ? null : found.value
      },
      setAttribute(name, value) {
        const found = this.attributes.find((attr) => attr.name === name)
        if (found === undefined) this.attributes.push({ name, value })
        else found.value = value
      },
      removeAttribute(name) {
        this.attributes = this.attributes.filter((attr) => attr.name !== name)
      },
    }
    const variant = {
      attrs: { 'data-vs-variant': 'state=empty' },
      hidden: false,
      setAttribute(name) {
        if (name === internals.UI_SCENE_HIDDEN_ATTR) this.hidden = true
      },
      removeAttribute(name) {
        if (name === internals.UI_SCENE_HIDDEN_ATTR) this.hidden = false
      },
    }
    const dialog = {
      attrs: { 'data-vs-overlay': 'new-project' },
      open: false,
      showModal() { this.open = true },
      close() { this.open = false },
      getAttribute(name) { return this.attrs[name] ?? null },
    }
    const doc = {
      documentElement: root,
      querySelectorAll(selector) {
        if (selector === '[data-vs-variant]') return [variant]
        if (selector === 'dialog[data-vs-overlay]') return [dialog]
        return []
      },
    }
    return { doc, variant, dialog, root }
  }
  const injected = makeSceneDoc()
  internals.uiApplySceneToDoc(injected.doc, defaultScene)
  assert.equal(injected.variant.hidden, true, '默认场景隐藏 state=empty 区域')
  assert.equal(injected.dialog.open, false)
  internals.uiApplySceneToDoc(injected.doc, emptyScene)
  assert.equal(injected.variant.hidden, false, '切到空态后条件区域显示')
  assert.equal(injected.root.getAttribute('data-vibe-ui-scene-state'), 'empty', '根属性给页面 CSS 一个出口')
  internals.uiApplySceneToDoc(injected.doc, overlayScene)
  assert.equal(injected.dialog.open, true, '覆盖层场景调 showModal（原生 <dialog>）')
  assert.equal(injected.root.getAttribute('data-vibe-ui-scene-overlay'), 'new-project')
  internals.uiApplySceneToDoc(injected.doc, defaultScene)
  assert.equal(injected.dialog.open, false, '回屏幕关闭覆盖层')
  assert.equal(injected.root.getAttribute('data-vibe-ui-scene-overlay'), null)

  internals.uiSetSceneMemory('scene-demo', emptyScene)
  assert.deepEqual(internals.uiSceneMemoryOf('scene-demo'), emptyScene, '场景记忆只存轴 / 覆盖层')
  internals.uiClearSceneMemory('scene-demo')
  assert.deepEqual(internals.uiSceneMemoryOf('scene-demo'), { axes: {}, overlay: '' }, '切页清空场景记忆')
  assert.equal(internals.uiEscapeLayerOf({ overlay: 'new-project', immersive: true, tool: 'tree', runtime: 'annotate' }), 'overlay', 'Esc 先关覆盖层，再轮到工具')
  assert.equal(internals.uiEscapeLayerOf({ overlay: 'new-project', immersive: true, runtime: 'demo' }), 'demo', '演示层仍在覆盖层之前')
  ok('场景：轴 / 值 / 标签解析，default 归一，多轴匹配，覆盖层反查，隐藏选中，场景树过滤，页面问题码，场景栏与演示禁用，预览注入与记忆清空')

  // 27.4 旁注模型：空文档 / 归一化 / 悬空 / 增删改 / 计数。
  const emptyDoc = internals.uiEmptyAnnotations('demo', 'sha256:x')
  assert.equal(emptyDoc.format, 'ui-html-annotations/v1')
  assert.equal(emptyDoc.page, 'demo')
  assert.deepEqual(emptyDoc.items, [])
  const nowIso = '2026-11-13T00:00:00.000Z'
  const withPrompt = internals.uiUpsertPrompt([], 'btn-new', '主按钮，点了新建项目', nowIso)
  assert.equal(withPrompt.length, 1)
  assert.deepEqual(
    { kind: withPrompt[0].kind, target: withPrompt[0].target, status: withPrompt[0].status, id: withPrompt[0].id },
    { kind: 'prompt', target: 'btn-new', status: 'open', id: 'a-1' },
  )
  const edited = internals.uiUpsertPrompt(withPrompt, 'btn-new', '主按钮（改）', nowIso)
  assert.equal(edited.length, 1, '同一元素只有一条提示词')
  assert.equal(edited[0].prompt, '主按钮（改）')
  assert.equal(edited[0].id, 'a-1', '改提示词保持条 id')
  assert.deepEqual(internals.uiUpsertPrompt(edited, 'btn-new', '', nowIso), [], '清空提示词 = 删除该条')
  const withInsert = internals.uiAddInsert(withPrompt, { parent: 'bar', index: 2, component: 'card', prompt: '卡片' }, nowIso)
  assert.equal(withInsert.length, 2)
  assert.equal(withInsert[1].id, 'a-2')
  assert.deepEqual(
    { kind: withInsert[1].kind, parent: withInsert[1].parent, index: withInsert[1].index, component: withInsert[1].component },
    { kind: 'insert', parent: 'bar', index: 2, component: 'card' },
  )
  assert.deepEqual(internals.uiAddInsert(withPrompt, { parent: 'BAD PARENT', index: 0, component: 'card' }, nowIso), withPrompt, '非法 parent 不插入')
  assert.equal(internals.uiNextAnnotationId([{ id: 'a-7' }]), 'a-8')
  assert.deepEqual(internals.uiAnnotationCountsOf([{ status: 'open' }, { status: 'done' }, { status: 'open' }]), { count: 3, open: 2 })
  const dangling = internals.uiDanglingItems(withInsert.concat({
    id: 'a-3', kind: 'prompt', target: 'gone', prompt: 'x', status: 'open', createdAt: nowIso,
  }), ['shell', 'btn-new', 'body'])
  assert.deepEqual(dangling.map((item) => item.id), ['a-2', 'a-3'], '目标 / 父元素不存在 = 悬空，含 insert 的 parent')
  const danglingDone = internals.uiDanglingItems([
    { id: 'a-4', kind: 'prompt', target: 'gone-too', prompt: 'x', status: 'done' },
    { id: 'a-5', kind: 'insert', parent: 'gone-bar', index: 0, component: 'card', prompt: 'y', status: 'done' },
  ], ['body'])
  assert.deepEqual(danglingDone, [], 'done 条目不算悬空：元素被用户删掉是常规操作，不再要求重挂 / 删除')
  const danglingMixed = internals.uiDanglingItems([
    { id: 'a-6', kind: 'prompt', target: 'gone-3', prompt: 'z', status: 'open' },
    { id: 'a-7', kind: 'prompt', target: 'gone-4', prompt: 'w', status: 'done' },
  ], ['body'])
  assert.deepEqual(danglingMixed.map((item) => item.id), ['a-6'], '同一页里 open 照判、done 跳过')
  const normalized = internals.uiNormalizeAnnotations({
    format: 'ui-html-annotations/v1',
    page: 'demo',
    items: [
      { id: 'a-1', kind: 'prompt', target: 'btn', prompt: 'x', status: 'open' },
      { id: 'bad id', kind: 'prompt', target: 'btn', prompt: 'x', status: 'open' },
      { id: 'a-9', kind: 'insert', parent: '', index: 0, component: 'card' },
    ],
  }, 'demo', 'd1')
  assert.equal(normalized.items.length, 1, '归一化丢掉坏 id / 坏 parent 的条目')
  assert.equal(normalized.baseHtmlDigest, 'd1')
  ok('旁注模型：空文档 / 同元素只一条提示词 / 插入占位 / 悬空判定（含 insert parent、只算 open）/ 计数 / 归一化丢坏条目')

  // 27.4b 设计说明（R-99）：只读 notes 归一化 / 计数 / 过期判定。
  const notesModel = internals.uiNormalizeNotes({
    format: 'ui-html-notes/v1',
    page: 'demo',
    baseHtmlDigest: 'd1',
    summary: '说明',
    blocks: [
      { id: 'problem', heading: '病象', body: '看不清' },
      { id: 'empty', heading: '', body: '' },
      { id: 'body-only', body: '只有正文' },
    ],
  })
  assert.equal(notesModel.blocks.length, 2, '空块丢弃，只有正文的块保留')
  assert.equal(internals.uiNotesCountOf(notesModel), 2)
  assert.equal(internals.uiNotesStaleOf(notesModel, 'd1'), false)
  assert.equal(internals.uiNotesStaleOf(notesModel, 'd2'), true, '页面摘要变了 = 说明可能过期')
  assert.equal(internals.uiNormalizeNotes({ format: 'nope' }), null, '坏 format 降级为 null')
  assert.equal(internals.uiNormalizeNotes(null), null)
  assert.equal(internals.uiNotesCountOf(null), 0)
  assert.ok(internals.UI_IMMERSIVE_TOOLS.some((tool) => tool.id === 'notes'), '沉浸工具条含「说明」')
  ok('设计说明模型：坏形状降级 / 空块丢弃 / 计数 / 页面版本不一致判 stale / 沉浸工具有入口')

  // 27.5 行级差异。
  const diffRows = internals.uiDiffText('a\nb\nc', 'a\nB\nc\nd')
  assert.deepEqual(diffRows.map((row) => row.kind), ['same', 'del', 'add', 'same', 'add'])
  assert.deepEqual(internals.uiDiffSummaryOf(diffRows), { add: 2, del: 1, changed: 3 })
  assert.equal(internals.uiDiffSummaryOf(internals.uiDiffText('x', 'x')).changed, 0)
  ok('行级差异：same / del / add 顺序与摘要统计正确')

  // 27.6 HTTP：路径 / 归一化 / 保存请求体 / 错误码。
  assert.equal(internals.uiListPath('/tmp/p'), '/sketches?projectPath=%2Ftmp%2Fp')
  assert.equal(internals.uiItemPath('/tmp/p', 'demo'), '/sketches/item?projectPath=%2Ftmp%2Fp&id=demo')
  assert.equal(internals.uiApiPath('saveAnnotations'), '/sketches/operations/annotations/save')
  assert.equal(internals.uiApiPath('saveSize'), '/sketches/operations/pages/size')
  const pageSummary = internals.normalizeUiPageSummary({ id: 'demo', title: '演示', updatedAt: '', htmlDigest: 'd1', htmlBytes: 12, invalid: false, annotations: { count: 2, open: 1, digest: 'ad' } })
  assert.deepEqual(pageSummary, {
    id: 'demo',
    title: '演示',
    notes: { count: 0, stale: false },
    ratio: { declared: false, ratio: 0, raw: '' },
    updatedAt: '',
    htmlDigest: 'd1',
    htmlBytes: 12,
    invalid: false,
    status: '',
    annotations: { count: 2, open: 1, digest: 'ad' },
  })
  const notesSummary = internals.normalizeUiPageSummary({ id: 'n', title: '说明页', notes: { count: 2, stale: true }, annotations: {} })
  assert.deepEqual(notesSummary.notes, { count: 2, stale: true }, '清单带说明条数与过期标记')
  const ratioSummary = internals.normalizeUiPageSummary({ id: 'wide', title: '宽页', ratio: { declared: true, ratio: 16 / 9, raw: '16:9' }, annotations: {} })
  assert.deepEqual(ratioSummary.ratio, { declared: true, ratio: 16 / 9, raw: '16:9' }, '清单归一化保留页面比例声明')
  const ratioBroken = internals.normalizeUiPageSummary({ id: 'bad', ratio: { declared: true, ratio: -1, raw: 42 }, annotations: {} })
  assert.deepEqual(ratioBroken.ratio, { declared: true, ratio: 0, raw: '' }, '坏 ratio / 非字符串 raw 只降级，不抛')
  assert.deepEqual(internals.normalizeUiPageList({ pages: [{ id: 'demo' }, { nope: true }] }).pages.map((page) => page.id), ['demo'])
  const listWithTree = internals.normalizeUiPageList({
    pages: [{ id: 'entry', title: '入口' }, { id: 'child', title: '子页' }],
    parents: { child: 'entry', 'bad id': 'entry', self: 'self' },
    indexError: { code: 'SKETCH_INVALID', message: '目录坏了' },
  })
  assert.deepEqual(listWithTree.parents, { child: 'entry' }, 'parents 只收两端 kebab 且非自环的边')
  assert.equal(listWithTree.indexError.message, '目录坏了')
  assert.equal(listWithTree.pages.length, 2)
  assert.deepEqual(internals.normalizeUiPageList({}).parents, {})
  assert.equal(internals.normalizeUiPageList({}).indexError, null)

  // 27.6.1 目录树（R-92 / 提案 0091）：父子 / 未知父 / 环 / 深度 / 折叠行 / 祖先链。
  const treeRows = [
    { id: 'a', title: 'A' },
    { id: 'b', title: 'B' },
    { id: 'c', title: 'C' },
    { id: 'd', title: 'D' },
  ]
  const tree = internals.uiPageTreeOf(treeRows, { b: 'a', c: 'b', d: 'missing', ghost: 'a' })
  assert.deepEqual(tree.roots.map((node) => node.id), ['a', 'd'], '未知父 / 未知页的边被忽略，页面按一级')
  assert.deepEqual(tree.roots[0].children.map((node) => node.id), ['b'])
  assert.deepEqual(tree.roots[0].children[0].children.map((node) => node.id), ['c'])
  assert.equal(tree.roots[0].children[0].children[0].depth, 2)
  const cycle = internals.uiPageTreeOf([{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }], { a: 'b', b: 'a' })
  assert.deepEqual(cycle.roots.map((node) => node.id), ['a'], '成环只断起点那条边，不整份目录失败')
  assert.deepEqual(cycle.roots[0].children.map((node) => node.id), ['b'])
  const chain = Array.from({ length: 10 }, (_, index) => ({ id: 'p' + String(index), title: 'P' + String(index) }))
  const chainParents = {}
  for (let index = 1; index < chain.length; index += 1) chainParents['p' + String(index)] = 'p' + String(index - 1)
  const deepTree = internals.uiPageTreeOf(chain, chainParents)
  assert.ok(deepTree.roots.some((node) => node.id === 'p9'), '超过深度上限的节点自己升为一级页')
  assert.deepEqual(internals.uiPageRowsOf(tree, {}).map((row) => row.id), ['a', 'b', 'c', 'd'], '默认全展开，先序遍历')
  const collapsedRows = internals.uiPageRowsOf(tree, { a: true })
  assert.deepEqual(collapsedRows.map((row) => row.id), ['a', 'd'], '折叠入口后子页不显示')
  assert.equal(collapsedRows[0].childCount, 1)
  assert.deepEqual(internals.uiPageTrailOf('c', treeRows, { b: 'a', c: 'b' }).map((node) => node.id), ['a', 'b'])
  assert.deepEqual(internals.uiPageTrailOf('a', treeRows, { c: 'b' }), [])
  assert.deepEqual(internals.uiPageTrailOf('missing', treeRows, { c: 'b' }), [])
  assert.deepEqual(internals.uiPageTrailOf('c', treeRows, { b: 'a', c: 'b', a: 'c' }).map((node) => node.id), ['a', 'b'], '祖先链遇环即停')
  ok('目录树：parents 归一 / 父子与未知父 / 成环断边 / 深度上限 / 折叠行 / 祖先链')

  // 27.6.2 页面状态（R-93 / 提案 0092）：五状态 + 未标注、计数、筛选、主树剔除 obsolete、跨半身同值。
  assert.deepEqual(
    [...internals.UI_PAGE_STATUS_VALUES].sort(),
    [...HOST_PAGE_STATUS_VALUES].sort(),
    'host / client 的状态 id 集合必须同值（漂移 = 写入合法但客户端不认）',
  )
  const statusPages = [
    { id: 'aligned-page', title: '已对齐页', status: 'aligned' },
    { id: 'upgrade-page', title: '待实现页', status: 'upgrade' },
    { id: 'unset-page', title: '未标页', status: '' },
    { id: 'obsolete-page', title: '已失效页', status: 'obsolete' },
    { id: 'new-page', title: '待新增页', status: 'new' },
  ]
  const statusCounts = internals.uiPageStatusCountsOf(statusPages)
  assert.equal(statusCounts.all, 5)
  assert.equal(statusCounts.unset, 1)
  assert.equal(statusCounts.aligned, 1)
  assert.equal(statusCounts.upgrade, 1)
  assert.equal(statusCounts.new, 1)
  assert.equal(statusCounts.draft, 0)
  assert.equal(statusCounts.obsolete, 1)
  assert.deepEqual(internals.uiPageStatusPagesOf(statusPages, 'upgrade').map((page) => page.id), ['upgrade-page'])
  assert.deepEqual(internals.uiPageStatusPagesOf(statusPages, 'unset').map((page) => page.id), ['unset-page'])
  assert.deepEqual(internals.uiPageStatusPagesOf(statusPages, 'obsolete').map((page) => page.id), ['obsolete-page'])
  assert.deepEqual(internals.uiPageStatusPagesOf(statusPages, 'draft'), [], '没有页面 = 空清单，不报错')
  assert.deepEqual(internals.uiPageMainPagesOf(statusPages).map((page) => page.id), ['aligned-page', 'upgrade-page', 'unset-page', 'new-page'], '已失效不进主树')
  assert.equal(internals.uiPageStatusOf({ status: 'nope' }), '', '未知状态当未标注')
  assert.equal(internals.uiPageStatusForIdOf(statusPages, 'obsolete-page'), 'obsolete')
  assert.equal(internals.uiPageStatusForIdOf(statusPages, 'missing'), '')
  assert.equal(internals.uiPageStatusLabelOf(''), '未标注')
  assert.equal(internals.uiPageStatusLabelOf(internals.UI_PAGE_STATUS_UNSET), '未标注')
  assert.equal(internals.uiPageStatusLabelOf('upgrade'), '待实现')
  assert.match(internals.uiPageStatusDefinitionOf('obsolete'), /不再实现/)
  assert.equal(internals.uiPageStatusFilterLabelOf('all'), '全部')
  const listWithStatuses = internals.normalizeUiPageList({
    pages: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
    statuses: { a: 'aligned', b: 'bogus', 'bad id': 'draft', c: 'obsolete' },
  })
  assert.deepEqual(listWithStatuses.statuses, { a: 'aligned', c: 'obsolete' }, '状态只收 kebab key + 五状态')
  assert.deepEqual(listWithStatuses.pages.map((page) => page.status), ['aligned', '', 'obsolete'], '状态挂到页面；坏值 = 未标注')
  ok('页面状态：五状态 + 未标注 / 计数 / 筛选 / 主树剔除 obsolete / 未知页过滤 / host-client 同值')
  const itemValue = internals.normalizeUiPageItem({
    page: { id: 'demo', title: '演示', html: goodHtml, digest: 'd1', updatedAt: '', invalid: null },
    annotations: { format: 'ui-html-annotations/v1', page: 'demo', items: [] },
    annotationsDigest: 'ad',
    annotationsUpdatedAt: '',
    annotationsError: { code: 'SKETCH_INVALID', message: '坏旁注' },
    notes: {
      format: 'ui-html-notes/v1',
      page: 'demo',
      baseHtmlDigest: 'd1',
      summary: '这一页在讲什么',
      blocks: [{ id: 'problem', heading: '病象', body: '看不清' }],
    },
    notesDigest: 'nd',
    notesStale: false,
    notesError: { code: 'SKETCH_INVALID', message: '坏说明' },
    size: { format: 'ui-html-size/v1', page: 'demo', width: 1024, height: 768 },
    sizeDigest: 'sd',
    sizeUpdatedAt: '',
    sizeError: { code: 'SKETCH_INVALID', message: '坏尺寸' },
  })
  assert.equal(itemValue.page.html, goodHtml)
  assert.equal(itemValue.annotationsDigest, 'ad')
  assert.equal(itemValue.annotationsError.message, '坏旁注')
  assert.equal(itemValue.notes.blocks.length, 1)
  assert.equal(itemValue.notesDigest, 'nd')
  assert.equal(itemValue.notesStale, false)
  assert.equal(itemValue.notesError.message, '坏说明')
  assert.deepEqual(itemValue.size, { width: 1024, height: 768 }, 'item 归一化页面尺寸')
  assert.equal(itemValue.sizeDigest, 'sd')
  assert.equal(itemValue.sizeError.message, '坏尺寸')
  const staleItem = internals.normalizeUiPageItem({
    page: { id: 'demo', digest: 'd2', html: goodHtml, invalid: null },
    notes: { format: 'ui-html-notes/v1', page: 'demo', baseHtmlDigest: 'd1', summary: '', blocks: [] },
  })
  assert.equal(staleItem.notesStale, true, '旧 host 没回 notesStale 时按页面摘要自己算')

  const calls = []
  const respond = (value) => Promise.resolve({ json: async () => ({ ok: true, value }) })
  const fakeFetch = (url, init) => {
    calls.push({ url, init })
    if (url.startsWith('/dsh-vibe-studio/sketches/item')) {
      return respond({ page: { id: 'demo', title: '演示', html: goodHtml, digest: 'd1', updatedAt: '', invalid: null }, annotations: null, annotationsDigest: '', annotationsUpdatedAt: '', annotationsError: null })
    }
    if (url.startsWith('/dsh-vibe-studio/sketches/operations/annotations/save')) {
      return respond({ id: 'demo', digest: 'new-ad', updatedAt: '2026-11-13T00:00:00.000Z' })
    }
    if (url.startsWith('/dsh-vibe-studio/sketches/operations/pages/size')) {
      return respond({ id: 'demo', size: { format: 'ui-html-size/v1', page: 'demo', width: 1024, height: 768 }, digest: 'sd', updatedAt: '' })
    }
    return respond({ pages: [{ id: 'demo', title: '演示', annotations: { count: 0, open: 0, digest: '' } }] })
  }
  const listValue = await internals.fetchUiPageList({ projectPath: '/tmp/p', fetchImpl: fakeFetch })
  assert.equal(listValue.pages.length, 1)
  assert.equal(calls[0].url, '/dsh-vibe-studio/sketches?projectPath=%2Ftmp%2Fp')
  const itemFetched = await internals.fetchUiPageItem({ projectPath: '/tmp/p', id: 'demo', fetchImpl: fakeFetch })
  assert.equal(itemFetched.page.html, goodHtml)
  const saved = await internals.saveUiAnnotations({
    projectPath: '/tmp/p',
    id: 'demo',
    annotations: emptyDoc,
    baseHtmlDigest: 'd1',
    baseAnnotationsDigest: '',
    fetchImpl: fakeFetch,
  })
  assert.equal(saved.digest, 'new-ad')
  const saveCall = calls[calls.length - 1]
  assert.equal(saveCall.url, '/dsh-vibe-studio/sketches/operations/annotations/save')
  assert.equal(saveCall.init.method, 'POST')
  assert.deepEqual(JSON.parse(saveCall.init.body), {
    projectPath: '/tmp/p',
    id: 'demo',
    annotations: emptyDoc,
    baseHtmlDigest: 'd1',
    baseAnnotationsDigest: '',
  })
  const savedSize = await internals.saveUiSize({
    projectPath: '/tmp/p',
    id: 'demo',
    size: { width: 1024, height: 768 },
    baseSizeDigest: '',
    fetchImpl: fakeFetch,
  })
  assert.deepEqual(savedSize.size, { width: 1024, height: 768 })
  assert.equal(savedSize.digest, 'sd')
  const sizeCall = calls[calls.length - 1]
  assert.equal(sizeCall.url, '/dsh-vibe-studio/sketches/operations/pages/size')
  assert.equal(sizeCall.init.method, 'POST')
  assert.deepEqual(JSON.parse(sizeCall.init.body), {
    projectPath: '/tmp/p',
    id: 'demo',
    size: { width: 1024, height: 768 },
    baseSizeDigest: '',
  })
  let rejected = null
  await internals.fetchUiPageItem({
    projectPath: '/tmp/p',
    id: 'demo',
    fetchImpl: () => Promise.resolve({ json: async () => ({ ok: false, error: { code: 'SKETCH_STALE', message: '页面已更新' } }) }),
  }).catch((error) => {
    rejected = error
  })
  assert.equal(rejected?.code, 'SKETCH_STALE', '失败信封要原样带 code')
  ok('HTTP：清单 / 单页 / 保存旁注的路径与请求体（两个 baseDigest）、失败信封带 code')

  // 27.7 组件库与复制文本。
  assert.equal(internals.UI_COMPONENT_LIST.length, 8)
  assert.deepEqual(internals.UI_COMPONENT_LIST.map((component) => component.id), ['card', 'list', 'table', 'form', 'nav', 'toolbar', 'empty', 'modal'])
  assert.equal(internals.uiComponentLabelOf('card'), '卡片')
  assert.equal(internals.uiComponentLabelOf('unknown'), 'unknown')
  assert.ok(internals.uiComponentPromptOf('card').includes('卡片'))
  const instruction = internals.uiNewPageInstructionOf('/tmp/p')
  assert.ok(instruction.includes('/tmp/p/.vibe-studio/sketch/'))
  assert.ok(instruction.includes('data-vs-id'))
  // R-98：新建指令从「不写 <script>」改成「交互写在页面脚本里，但只做本地交互」。
  assert.ok(instruction.includes('只做本地交互'), '新建指令要写清脚本边界（只做本地交互）')
  assert.equal(instruction.includes('不写 <script>'), false, '「不写 <script>」的口径已退役')
  const annotationsText = internals.uiSessionMessageOf({
    projectPath: '/tmp/p',
    pageId: 'demo',
    pageTitle: '演示页',
    items: [
      { id: 'a-1', kind: 'prompt', target: 'btn-new', prompt: '主按钮', status: 'open' },
      { id: 'a-2', kind: 'insert', parent: 'bar', index: 1, component: 'card', prompt: '卡片', status: 'open' },
      { id: 'a-3', kind: 'prompt', target: 'done-one', prompt: '已完成', status: 'done' },
    ],
    danglingIds: ['a-2', 'a-3'],
  })
  assert.ok(annotationsText.includes('页面：/tmp/p/.vibe-studio/sketch/demo.html（演示页）'), '消息要带页面绝对位置')
  assert.ok(annotationsText.includes('[提示词] btn-new：主按钮'))
  assert.ok(annotationsText.includes('[占位] 在 @bar 第 2 个元素前插入 卡片（card）：卡片'))
  assert.equal(annotationsText.includes('已完成'), false, '发给 AI 的清单只列 open')
  assert.ok(annotationsText.includes('1 条标注的目标元素已不在页面里（a-2）'), '悬空要显式提示 AI 先问用户')
  assert.equal(annotationsText.includes('a-3'), false, 'done 条目的悬空不进消息：用户自己删了元素，不该让 AI 再问一遍')
  assert.ok(annotationsText.includes('不要改 .vibe-studio/sketch/<id>.annotations.json'), '明确不动旁注文件')
  assert.equal(annotationsText.includes('只改这一页的 HTML'), false, '不再把「只改这一页的 HTML」写成硬边界')
  assert.ok(annotationsText.includes('标注本身就是需求'), '帧住「按标注写的做」这句开场')
  assert.ok(annotationsText.includes('实现到正式代码'), '标注要求落正式代码时要照做（页面不是唯一落点）')
  assert.ok(annotationsText.includes('别把「只改页面」当成硬边界'), '明确禁止把改页面当唯一范围')
  const emptyAnnotationsText = internals.uiSessionMessageOf({ projectPath: '/tmp/p', pageId: 'demo', items: [] })
  assert.ok(emptyAnnotationsText.includes('没有待处理标注'), '没有 open 条目时给短说明而不是空消息')
  assert.equal(internals.uiSessionMessageOf({ projectPath: '/tmp/p', pageId: '' }), '', '没有页面 id 时不组装消息')
  ok('标注清单：页面绝对位置 / open 提示词与占位 / 悬空提示（只算 open）/ 不动旁注 / 空清单短说明 / 要求不预设只改页面')

  // 27.8 视图：元素树 / 组件库 / 检查器（用一份新的假 React 实例真正渲染函数组件）。
  const viewRuntime = createRuntime()
  const viewInternals = definition.factory(() => viewRuntime.runtime).__internals
  const renders = (vnode) => flatten(viewRuntime.render(vnode))
  const rows = internals.uiBuildPageTree({ body: treeBody }).rows
  const selectedIds = []
  const inserted = []
  const treeNodes = renders(viewInternals.UiTree({
    rows,
    selection: 'btn-new',
    onSelect: (id) => selectedIds.push(id),
    onMissingId: () => selectedIds.push('missing'),
    onInsert: (component, position) => inserted.push({ component, position }),
  }))
  const treeRow = treeNodes.find((node) => node.props?.['data-vibe-ui-row'] === 'btn-new')
  assert.equal(treeRow.props['data-selected'], 'true')
  treeRow.props.onClick()
  assert.deepEqual(selectedIds, ['btn-new'])
  const noIdRow = treeNodes.find((node) => node.props?.['data-no-id'] === 'true')
  noIdRow.props.onClick()
  assert.deepEqual(selectedIds, ['btn-new', 'missing'])
  const shellRow = treeNodes.find((node) => node.props?.['data-vibe-ui-row'] === 'shell')
  shellRow.props.onDrop({ preventDefault() {}, dataTransfer: { getData: () => 'card' } })
  const bodyRow = treeNodes.find((node) => node.props?.['data-vibe-ui-row'] === 'body')
  bodyRow.props.onDrop({ preventDefault() {}, dataTransfer: { getData: () => 'nav' } })
  assert.deepEqual(inserted, [
    { component: 'card', position: { parent: 'body', index: 1 } },
    { component: 'nav', position: { parent: 'body', index: 9999 } },
  ])
  ok('元素树：选中态 / 无 id 行给提示 / 拖入按「父元素 + 序号」插入（body 行按追加）')

  // 27.8.1 预览 → 树同步（v0.85.3 / 画布标注 a-1）：选中行自动滚进可视区，只动树自己的 scrollTop。
  {
    const makeBox = (top, bottom) => ({
      querySelector: (selector) => (String(selector).includes('btn-new') ? { getBoundingClientRect: () => ({ top, bottom }) } : null),
      getBoundingClientRect: () => ({ top: 100, bottom: 300 }),
      scrollTop: 100,
    })
    const below = makeBox(320, 338)
    assert.equal(viewInternals.uiRevealTreeRow(below, 'btn-new'), true, '选中的行在可视区下方 → 要滚')
    assert.equal(below.scrollTop, 142, '下边界滚到刚好露出来（再留 4px 余量）')
    const above = makeBox(60, 78)
    assert.equal(viewInternals.uiRevealTreeRow(above, 'btn-new'), true, '选中的行在可视区上方 → 要滚')
    assert.equal(above.scrollTop, 56, '上边界同理（滚动量可以为负）')
    const already = makeBox(150, 168)
    assert.equal(viewInternals.uiRevealTreeRow(already, 'btn-new'), false, '已经看得见 → 不滚（不打断用户手动滚动）')
    assert.equal(already.scrollTop, 100, '可见时 scrollTop 不动')
    const hidden = { ...makeBox(0, 0), getBoundingClientRect: () => ({ top: 0, bottom: 0 }) }
    assert.equal(viewInternals.uiRevealTreeRow(hidden, 'btn-new'), false, '树不可见（0 高）→ 不据假坐标滚')
    assert.equal(viewInternals.uiRevealTreeRow(null, 'btn-new'), false, '没有容器 → 不崩')
    assert.equal(viewInternals.uiRevealTreeRow(makeBox(320, 338), ''), false, '没选中 → 不滚')
    assert.equal(viewInternals.uiRevealTreeRow(makeBox(320, 338), 'missing'), false, '行不在树里 → 不滚')
    ok('预览 → 树同步：选中行自动滚进可视区（上下边界 + 4px 余量；已可见 / 不可见 / 无目标都不动）')
  }

  const inserts = []
  const paletteNodes = renders(viewInternals.UiPalette({ onInsert: (component, position) => inserts.push({ component, position }), selection: 'shell' }))
  const cardChip = paletteNodes.find((node) => node.props?.['data-vibe-ui-component'] === 'card')
  cardChip.props.onClick()
  paletteNodes.find((node) => node.props?.['data-vibe-ui-component'] === 'nav').props.onClick()
  const dataTransfer = { setData(kind, value) { this.payload = { kind, value } }, effectAllowed: '' }
  cardChip.props.onDragStart({ dataTransfer })
  assert.deepEqual(inserts, [
    { component: 'card', position: { parent: 'shell', index: 9999 } },
    { component: 'nav', position: { parent: 'shell', index: 9999 } },
  ])
  assert.deepEqual(dataTransfer.payload, { kind: 'application/x-vibe-ui-component', value: 'card' })
  ok('组件库：点击 / 拖动都会带组件 id 与「插入到选中元素（无选中则 body）」')

  const actions = []
  const selectionNodes = renders(viewInternals.UiSelectionEditor({
    ui: {
      selection: 'btn-new',
      selectedRow: { tag: 'button', className: '', vsId: 'btn-new' },
      promptOfSelection: '旧提示词',
      save() {},
      setPrompt: (text) => actions.push(['setPrompt', text]),
    },
  }))
  selectionNodes.find((node) => node.props?.['data-vibe-ui-prompt'] !== undefined).props.onInput({ target: { value: '新提示词' } })
  assert.deepEqual(actions, [['setPrompt', '新提示词']])
  const noSelection = renders(viewInternals.UiSelectionEditor({
    ui: { selection: '', selectedRow: null, promptOfSelection: '', save() {}, setPrompt() {} },
  }))
  assert.ok(noSelection.some((node) => node.props?.['data-vibe-ui-no-selection'] !== undefined), '没选中元素时给引导提示')
  ok('选中元素编辑器：提示词输入就地回写；未选中给引导')

  const annotationActions = []
  const annotationNodes = renders(viewInternals.UiAnnotationList({
    ui: {
      items: [
        { id: 'a-1', kind: 'prompt', target: 'btn-new', prompt: '旧提示词', status: 'open', createdAt: '' },
        { id: 'a-2', kind: 'insert', parent: 'bar', index: 2, component: 'card', prompt: '卡片', status: 'open', createdAt: '' },
      ],
      dangling: [{ id: 'a-2' }],
      selectElement: (id) => annotationActions.push(['selectElement', id]),
      setItemPrompt: (id, text) => annotationActions.push(['setItemPrompt', id, text]),
      markDone: (id) => annotationActions.push(['markDone', id]),
      reopenItem: (id) => annotationActions.push(['reopenItem', id]),
      removeItem: (id) => annotationActions.push(['removeItem', id]),
    },
  }))
  annotationNodes.find((node) => node.props?.['data-vibe-ui-annotation-prompt'] === 'a-2').props.onInput({ target: { value: '卡片（改）' } })
  annotationNodes.find((node) => node.props?.['data-vibe-ui-annotation-done'] === 'a-1').props.onClick()
  annotationNodes.find((node) => node.props?.['data-vibe-ui-annotation-remove'] === 'a-2').props.onClick()
  annotationNodes.find((node) => node.props?.['data-vibe-ui-annotation-select'] === 'a-1').props.onClick()
  assert.deepEqual(annotationActions, [
    ['setItemPrompt', 'a-2', '卡片（改）'],
    ['markDone', 'a-1'],
    ['removeItem', 'a-2'],
    ['selectElement', 'btn-new'],
  ])
  assert.equal(attrOf(annotationNodes, 'data-vibe-ui-annotation', 'a-2').props['data-dangling'], 'true', '悬空标注要标出来')
  assert.ok(renders(viewInternals.UiAnnotationList({ ui: { items: [], dangling: [] } }))
    .some((node) => node.props?.['data-vibe-ui-no-annotations'] !== undefined), '没有标注时给空态')
  ok('标注列表：改占位提示词 / 标记完成 / 删除 / 选中元素 / 悬空标记 / 空态')

  // v0.85.2 / 画布标注 a-anno-1：未完成（open）的标注卡带淡警告底色，一人一眼看出「这条还没做」；
  //                    标记完成后回中性卡（只淡出，不染色），底色 / 描边都从主题警告令牌混出来。
  assert.equal(attrOf(annotationNodes, 'data-vibe-ui-annotation', 'a-1').props['data-status'], 'open', '未完成标注带 open 状态')
  const annotationStyles = viewInternals.SKETCHES_STYLES
  assert.ok(
    /\.vibe-ui-annotation\[data-status='open'\]\s*\{[^}]*border-color:\s*color-mix\(in srgb, var\(--vibe-warn\) 55%[^}]*background:\s*color-mix\(in srgb, var\(--vibe-warn\) 12%/.test(annotationStyles),
    '未完成标注的描边与底色取自主题警告令牌',
  )
  assert.equal(
    /\.vibe-ui-annotation\[data-status='done'\][^{]*\{[^}]*background:/.test(annotationStyles),
    false,
    '已完成的标注只淡出、不染色',
  )
  assert.ok(
    /\.vibe-ui-annotation\[data-dangling='true'\]\s*\{[^}]*border-color:\s*var\(--vibe-warn\)/.test(annotationStyles),
    '悬空标注的警告描边仍在（与未完成底色叠加）',
  )
  ok('标注卡状态底色：未完成走警告令牌微染 / 完成只淡出 / 悬空描边优先')

  // 27.9 项目主页（R-76 / 提案 0072）：项目头 / 全部页面卡片 / 删除两步 / 空态与错误态。
  //      视图**零 hooks**：确认态由 ViewModel 给（ui.confirmingId + askDelete / cancelDelete / deletePage）。
  {
    const actions = []
    const pages = [{
      id: 'demo',
      title: '演示页',
      ratio: { declared: true, ratio: 16 / 9, raw: '16:9' },
      updatedAt: '2026-11-15T03:04:00.000Z',
      htmlDigest: 'd1',
      invalid: false,
      annotations: { count: 2, open: 1, digest: 'd' },
    }]
    const homeUiOf = (patch) => ({
      pageId: '',
      list: { status: 'ready', pages, parents: {}, indexError: null, error: null },
      collapsedGroups: {},
      toggleGroup: (id) => actions.push(['toggleGroup', id]),
      confirmingId: '',
      deletingId: '',
      openPage: (id) => actions.push(['openPage', id]),
      reloadList: () => actions.push(['reloadList']),
      askDelete: (id) => actions.push(['askDelete', id]),
      cancelDelete: () => actions.push(['cancelDelete']),
      deletePage: (id) => {
        actions.push(['deletePage', id])
        return Promise.resolve(true)
      },
      selectStatusFilter: (id) => actions.push(['selectStatusFilter', id]),
      notify: () => {},
      save() {},
      sendAnnotations() {},
      ...patch,
    })
    const paint = (ui, extra) => renders(viewInternals.UiHome({
      ui,
      projectPath: '/tmp/p',
      projectName: '演示项目',
      ...extra,
    }))

    let nodes = paint(homeUiOf())
    assert.equal(
      nodes.find((node) => node.props?.['data-vibe-ui-project'] !== undefined).props.children,
      '演示项目',
      '主页头显示项目名（= 会话 cwd 尾段）',
    )
    assert.ok(textOf(nodes).includes('1 个页面 · 1 条待处理标注'), '项目头带页面数与待处理标注数')
    assert.ok(nodes.every((node) => node.type !== 'select'), '主页没有任何下拉（项目 / 页面选择器退役）')
    assert.ok(nodes.every((node) => node.props?.['data-vibe-ui-save'] === undefined), '主页不画页态的保存按钮')
    assert.ok(textOf(nodes).includes('演示页'), '卡片显示页面标题')
    assert.equal(textOf(nodes).includes('demo.html'), false, '紧凑条目不再显示 HTML 文件名')
    const demoOpen = nodes.find((node) => node.props?.['data-vibe-ui-page-open'] === 'true')
    assert.equal(demoOpen?.props?.children, '1', '待处理标注只显示数字')
    assert.equal(demoOpen?.props?.['aria-label'], '1 条待处理标注', '数字的含义由 aria-label 说明')
    // 画布标注 a-7：比例芯片在标题与子页 / 待处理数字之间，声明值原样显示。
    const demoRatio = nodes.find((node) => node.props?.['data-vibe-ui-page-ratio'] === 'demo')
    assert.equal(demoRatio?.props?.children, '16:9', '主页条目显示页面声明的比例')
    assert.equal(demoRatio?.props?.['data-declared'], 'true', '声明态可被样式区分')
    assert.equal(demoRatio?.props?.['aria-label'], '页面比例 16:9', '比例含义由 aria-label 说明')
    const titleIndex = nodes.findIndex((node) => node.props?.children === '演示页')
    const ratioIndex = nodes.indexOf(demoRatio)
    assert.ok(titleIndex >= 0 && titleIndex < ratioIndex && ratioIndex < nodes.indexOf(demoOpen), '比例在标题与数字之间')
    assert.equal(
      nodes.some((node) => node.props?.['data-vibe-ui-home-foot'] !== undefined
        || node.props?.['data-vibe-ui-status-foot'] !== undefined),
      false,
      '主页不再画两段页脚说明',
    )
    const zeroPillNodes = paint(homeUiOf({
      list: {
        status: 'ready',
        pages: [{ id: 'quiet', title: '安静页', updatedAt: '', htmlDigest: 'q1', invalid: false, annotations: { count: 0, open: 0, digest: '' } }],
        parents: {},
        indexError: null,
      },
    }))
    assert.equal(
      zeroPillNodes.some((node) => node.props?.['data-vibe-ui-page-open'] !== undefined),
      false,
      '待处理为 0 时不占位',
    )
    const quietRatio = zeroPillNodes.find((node) => node.props?.['data-vibe-ui-page-ratio'] === 'quiet')
    assert.equal(quietRatio?.props?.children, '自适应', '没有 data-vs-ratio 的页面读数叫「自适应」（R-96）')
    assert.equal(quietRatio?.props?.['data-declared'], 'false', '自适应态仍用虚线区分')
    assert.equal(quietRatio?.props?.['aria-label'], '页面比例自适应', '自适应也给可读文案')
    nodes.find((node) => node.props?.['data-vibe-ui-page'] === 'demo').props.onClick()
    assert.deepEqual(actions[actions.length - 1], ['openPage', 'demo'], '点卡片进页态')
    nodes.find((node) => node.props?.['data-vibe-ui-refresh'] !== undefined).props.onClick()
    assert.deepEqual(actions[actions.length - 1], ['reloadList'], '主页头有刷新')

    // 删除是两步：第一步只把卡片变成就地确认条（askDelete），不发请求。
    nodes.find((node) => node.props?.['data-vibe-ui-card-delete'] === 'demo').props.onClick()
    assert.deepEqual(actions[actions.length - 1], ['askDelete', 'demo'], '点「删除」只请求展开确认条')
    assert.equal(actions.filter((entry) => entry[0] === 'deletePage').length, 0, '第一步不发删除请求')

    nodes = paint(homeUiOf({ confirmingId: 'demo' }))
    assert.ok(nodes.some((node) => node.props?.['data-vibe-ui-confirm'] === 'true'), '确认态：卡片展开确认条')
    assert.ok(textOf(nodes).includes(viewInternals.UI_TEXT.delete.confirm), '确认条写明「连同旁注一起删掉」')
    assert.ok(
      nodes.every((node) => node.props?.['data-vibe-ui-card-delete'] === undefined),
      '确认态下普通的「删除」条收起（避免同一个动作两个入口）',
    )
    nodes.find((node) => node.props?.['data-vibe-ui-confirm-cancel'] === 'demo').props.onClick()
    assert.deepEqual(actions[actions.length - 1], ['cancelDelete'], '取消走 ui.cancelDelete')
    const busyNodes = paint(homeUiOf({ confirmingId: 'demo', deletingId: 'demo' }))
    assert.ok(textOf(busyNodes).includes(viewInternals.UI_TEXT.delete.deleting), '删除进行中显示「删除中…」')
    assert.equal(
      busyNodes.find((node) => node.props?.['data-vibe-ui-confirm-delete'] === 'demo').props.disabled,
      true,
      '删除进行中确认按钮禁用（防连点）',
    )
    nodes = paint(homeUiOf({ confirmingId: 'demo' }))
    nodes.find((node) => node.props?.['data-vibe-ui-confirm-delete'] === 'demo').props.onClick()
    assert.deepEqual(actions.filter((entry) => entry[0] === 'deletePage'), [['deletePage', 'demo']], '第二步才发删除请求')

    // 空态 / 加载 / 读失败（三种状态共用同一块 body 切换，不整页崩）。
    nodes = paint(homeUiOf({ list: { status: 'ready', pages: [], error: null } }))
    assert.ok(nodes.some((node) => node.props?.['data-vibe-ui-empty'] === 'no-pages'), '没有页面时给空态与新建指令')
    nodes = paint(homeUiOf({ list: { status: 'ready', pages: [], error: null } }), { projectPath: '' })
    assert.ok(nodes.some((node) => node.props?.['data-vibe-ui-empty'] === 'no-project'), '会话没有 cwd 时给引导')
    assert.ok(nodes.every((node) => node.props?.['data-vibe-ui-new-page'] === undefined), '没有项目时不画「新建页面」')
    nodes = paint(homeUiOf({ list: { status: 'loading', pages: [], error: null } }))
    assert.ok(nodes.some((node) => node.props?.['data-vibe-ui-list-loading'] !== undefined), '清单加载中给提示')
    nodes = paint(homeUiOf({ list: { status: 'error', pages: [], error: { code: 'INVALID_INPUT', message: '读失败' } } }))
    assert.ok(nodes.some((node) => node.props?.['data-vibe-error'] !== undefined), '读失败给 ErrorBox（不整页崩）')

    // v0.60.1：卡片是 `.vibe-ui-home-list`（flex 列滚动容器）里的 flex 项，必须显式不收缩。
    // 卡片自身 `overflow: hidden` 会让 flex 自动最小高度退化成 0 —— 页面数超过一屏时不是列表滚动，
    // 而是每张卡被等比压扁、标题被裁掉下半截。这类「属性在、语义错」的坑只能靠样式表断言守住。
    const homeStyles = viewInternals.SKETCHES_STYLES
    assert.ok(/\.vibe-ui-home-list\s*\{[^}]*flex-direction:\s*column/.test(homeStyles), '主页列表是 flex 列容器')
    assert.ok(/\.vibe-ui-home-list\s*\{[^}]*overflow:\s*hidden auto/.test(homeStyles), '主页列表自己滚动（不用压扁卡片来腾地方）')
    assert.ok(/\.vibe-ui-card\s*\{[^}]*flex:\s*0 0 auto/.test(homeStyles), '卡片不收缩：页面再多也保持自然高度、标题不被裁')

    // R-92 / 提案 0091：目录树（入口 → 子页 / 折叠 / 子页数 / 坏目录提示 / 删入口页提示）。
    const treePages = [
      { id: 'entry', title: '入口页', updatedAt: '', htmlDigest: 'e1', invalid: false, annotations: { count: 0, open: 0, digest: '' } },
      { id: 'child', title: '子页', updatedAt: '', htmlDigest: 'c1', invalid: false, annotations: { count: 1, open: 1, digest: '' } },
      { id: 'other', title: '另一入口', updatedAt: '', htmlDigest: 'o1', invalid: false, annotations: { count: 0, open: 0, digest: '' } },
    ]
    const treeList = { status: 'ready', pages: treePages, parents: { child: 'entry' }, indexError: null }
    let treeNodes = paint(homeUiOf({ list: treeList }))
    const childPill = treeNodes.find((node) => node.props?.['data-vibe-ui-child-count'] === 'entry')
    assert.equal(childPill?.props?.children, '1', '入口卡的子页数只显示数字')
    assert.equal(childPill?.props?.['aria-label'], '1 个子页', '子页数含义由 aria-label 说明')
    assert.equal(treeNodes.find((node) => node.props?.['data-vibe-ui-card'] === 'child').props['data-depth'], '1', '子页按层级缩进')
    treeNodes.find((node) => node.props?.['data-vibe-ui-group-toggle'] === 'entry').props.onClick()
    assert.deepEqual(actions[actions.length - 1], ['toggleGroup', 'entry'], '点折叠箭头只切分组，不开页面')
    const collapsedNodes = paint(homeUiOf({ list: treeList, collapsedGroups: { entry: true } }))
    assert.equal(collapsedNodes.some((node) => node.props?.['data-vibe-ui-card'] === 'child'), false, '折叠后子页不渲染')
    const warnNodes = paint(homeUiOf({ list: { ...treeList, indexError: { code: 'SKETCH_INVALID', message: '目录坏了' } } }))
    assert.ok(warnNodes.some((node) => node.props?.['data-vibe-ui-index-warning'] !== undefined), '坏目录给非阻断提示')
    assert.ok(textOf(warnNodes).includes('目录坏了'), '提示带目录错误说明')
    const confirmTree = paint(homeUiOf({ list: treeList, confirmingId: 'entry' }))
    assert.ok(textOf(confirmTree).includes('子页会变成一级页'), '删入口页的确认条提示子页会升为一级')
    assert.ok(/\.vibe-ui-group-toggle/.test(homeStyles), '折叠箭头有样式')
    assert.ok(/\.vibe-ui-card\[data-depth='1'\]/.test(homeStyles), '子页缩进有样式')

    // R-93 / 提案 0092：状态 chip、卡片徽标、状态平铺视图、已失效不进主树。
    const statusPages = [
      { id: 'aligned-page', title: '已对齐页', updatedAt: '', htmlDigest: 'a1', invalid: false, status: 'aligned', annotations: { count: 0, open: 0, digest: '' } },
      { id: 'upgrade-page', title: '待实现页', updatedAt: '', htmlDigest: 'u1', invalid: false, status: 'upgrade', annotations: { count: 0, open: 0, digest: '' } },
      { id: 'unset-page', title: '未标页', updatedAt: '', htmlDigest: 'n1', invalid: false, status: '', annotations: { count: 0, open: 0, digest: '' } },
      { id: 'obsolete-page', title: '已失效页', updatedAt: '', htmlDigest: 'o1', invalid: false, status: 'obsolete', annotations: { count: 0, open: 0, digest: '' } },
    ]
    const statusList = {
      status: 'ready',
      pages: statusPages,
      parents: { 'upgrade-page': 'aligned-page' },
      statuses: { 'aligned-page': 'aligned', 'upgrade-page': 'upgrade', 'obsolete-page': 'obsolete' },
      indexError: null,
    }
    const statusUi = {
      list: statusList,
      statusFilter: 'all',
      statusCounts: viewInternals.uiPageStatusCountsOf(statusPages),
      statusPages: viewInternals.uiPageStatusPagesOf(statusPages, 'all'),
    }
    let statusNodes = paint(homeUiOf(statusUi))
    assert.ok(statusNodes.some((node) => node.props?.['data-vibe-ui-status-chip'] === 'all'), '主页有「全部」chip')
    assert.ok(statusNodes.some((node) => node.props?.['data-vibe-ui-status-chip'] === 'obsolete'), '主页有「已失效」chip（0 页也保留）')
    assert.equal(
      statusNodes.some((node) => node.props?.['data-vibe-ui-card'] === 'obsolete-page'),
      false,
      '已失效页不进主目录树',
    )
    const upgradeCard = statusNodes.find((node) => node.props?.['data-vibe-ui-card'] === 'upgrade-page')
    assert.equal(upgradeCard.props['data-vibe-ui-status'], 'upgrade', '卡片带状态属性')
    assert.ok(textOf(statusNodes).includes('待实现'), '卡片标题行显示状态徽标')
    statusNodes.find((node) => node.props?.['data-vibe-ui-status-chip'] === 'upgrade').props.onClick()
    assert.deepEqual(actions[actions.length - 1], ['selectStatusFilter', 'upgrade'], '点状态 chip 切筛选')

    const flatUi = {
      list: statusList,
      statusFilter: 'upgrade',
      statusCounts: viewInternals.uiPageStatusCountsOf(statusPages),
      statusPages: viewInternals.uiPageStatusPagesOf(statusPages, 'upgrade'),
    }
    const flatNodes = paint(homeUiOf(flatUi))
    assert.ok(flatNodes.some((node) => node.props?.['data-vibe-ui-status-view'] === 'upgrade'), '状态视图带当前状态')
    assert.ok(textOf(flatNodes).includes('待实现 1 页'), '状态视图标题带数量')
    assert.ok(flatNodes.some((node) => node.props?.['data-vibe-ui-card-crumb'] === 'upgrade-page'), '平铺卡片带父级面包屑')
    assert.ok(textOf(flatNodes).includes('已对齐页'), '面包屑显示父级标题')
    const emptyStatusNodes = paint(homeUiOf({
      list: statusList,
      statusFilter: 'draft',
      statusCounts: viewInternals.uiPageStatusCountsOf(statusPages),
      statusPages: viewInternals.uiPageStatusPagesOf(statusPages, 'draft'),
    }))
    assert.ok(emptyStatusNodes.some((node) => node.props?.['data-vibe-ui-status-empty'] === 'draft'), '0 页状态给空态')
    assert.ok(/\.vibe-ui-status-chip/.test(homeStyles), '状态 chip 有样式')
    assert.ok(/\.vibe-ui-status\[data-vibe-ui-status='obsolete'\]/.test(homeStyles), '已失效徽标有样式')
    assert.ok(/\.vibe-ui-count\b/.test(homeStyles), '数字计数有样式')
    assert.ok(/\.vibe-ui-page-ratio\b/.test(homeStyles), '主页条目比例胶囊有样式')
    assert.ok(/\.vibe-ui-page-ratio\[data-declared='false'\]/.test(homeStyles), '未声明比例用虚线区分')
    assert.equal(/\.vibe-ui-card-file\b/.test(homeStyles), false, '卡片不再有文件名样式')
    assert.equal(/\.vibe-ui-home-foot\b/.test(homeStyles), false, '页脚样式随页脚一起退役')

    // v0.85.1 / 画布标注 a-6：目录树卡片按层级着色（平铺状态视图不套色）。
    assert.equal(
      treeNodes.find((node) => node.props?.['data-vibe-ui-card'] === 'child').props['data-vibe-ui-tree-card'],
      '',
      '树卡片带层级色标记',
    )
    assert.equal(
      flatNodes.some((node) => node.props?.['data-vibe-ui-card'] !== undefined && node.props['data-vibe-ui-tree-card'] !== undefined),
      false,
      '平铺状态卡不套层级色',
    )
    assert.ok(
      /\.vibe-ui-card\[data-vibe-ui-tree-card\]\s*\{[^}]*--vibe-ui-depth-line:\s*var\(--vibe-accent\)[^}]*background:\s*color-mix\(in srgb, var\(--vibe-ui-depth-line\) 7%/.test(homeStyles),
      '树卡默认层级色与微染底色都走主题令牌',
    )
    assert.ok(
      /\[data-depth='1'\][^{]*\{[^}]*--vibe-ui-depth-line:\s*color-mix\(in srgb, var\(--vibe-accent\) 40%, var\(--vibe-success\) 60%\)/.test(homeStyles),
      '子页层级色 = 业务蓝与成功绿混出的青',
    )
    assert.ok(
      /\[data-depth='2'\][^{]*\{[^}]*--vibe-ui-depth-line:\s*var\(--vibe-done\)/.test(homeStyles),
      '孙页层级色 = 完成紫',
    )
    assert.ok(
      /\[data-vibe-ui-tree-card\]::before\s*\{[^}]*background:\s*var\(--vibe-ui-depth-line\)/.test(homeStyles),
      '层级色落在左侧 3px 色条',
    )
    assert.equal(/\.vibe-ui-card\[data-depth='1'\]::before/.test(homeStyles), false, '旧的统一灰条退役')
    ok('主页：项目头 / 卡片进页 / 删除两步（先确认再发请求）/ 单行数字计数（0 不占位）/ 无下拉 / 卡片不收缩 / 空态加载错误态 / 目录树折叠与坏目录提示 / 状态 chip 与平铺视图')
    ok('目录树层级色：树卡带标记 / 平铺不套色 / 三档色相取自主题令牌 / 左侧色条与微染底色 / 旧统一灰条退役')
  }

  // 27.9.1 发送给会话按钮（R-72 / 提案 0068）：页态才有，文案随 dirty / 数量变，禁用态可判定。
  {
    const sendActions = []
    const backActions = []
    const pageUi = {
      pageId: 'demo',
      pageTitle: '演示页',
      list: { status: 'ready', pages: [{ id: 'demo', title: '演示页' }] },
      counts: { count: 2, open: 1 },
      dirty: false,
      saving: false,
      sending: false,
      openPage() {},
      reloadList() {},
      checkUpdates() {},
      reloadPage() {},
      save() {},
      sendAnnotations: () => sendActions.push('send'),
      closePage: () => backActions.push('back'),
    }
    const headOf = (patch) => renders(viewInternals.UiPageHead({ ui: { ...pageUi, ...patch } }))
    const sendButton = (nodes) => nodes.find((node) => node.props?.['data-vibe-ui-send'] !== undefined)
    const clean = sendButton(headOf({}))
    assert.ok(clean !== undefined, '页态顶栏要有「发送给会话」按钮')
    assert.equal(clean.props.disabled, false)
    assert.ok(String(clean.props.children).includes('发送给会话（1）'), '没草稿时文案 = 发送给会话（N）')
    clean.props.onClick()
    assert.deepEqual(sendActions, ['send'], '点击调用 ui.sendAnnotations')
    const dirtyButton = sendButton(headOf({ dirty: true }))
    assert.ok(String(dirtyButton.props.children).includes('保存并发送'), '有草稿时提示先保存（保存并发送）')
    assert.equal(sendButton(headOf({ counts: { count: 0, open: 0 } })).props.disabled, true, '没有待处理标注时禁用')
    assert.equal(sendButton(headOf({ sending: true })).props.disabled, true, '发送中禁用（防连点）')
    assert.equal(sendButton(headOf({ saving: true })).props.disabled, true, '保存中禁用（保存与发送共用一把锁）')
    const backButton = headOf({}).find((node) => node.props?.['data-vibe-ui-home-link'] !== undefined)
    assert.ok(backButton !== undefined, '页态顶栏有「← 主页」返回入口（页面下拉退役后的唯一回法）')
    assert.ok(String(backButton.props.children).includes(viewInternals.UI_TEXT.backHome), '返回入口的文案来自 UI_TEXT.backHome')
    backButton.props.onClick()
    assert.deepEqual(backActions, ['back'], '点「← 主页」调用 ui.closePage')
    const titleNode = headOf({}).find((node) => node.props?.['data-vibe-ui-page-title'] !== undefined)
    assert.equal(titleNode.props.children, '演示页', '页态顶栏显示当前页面标题（ui.pageTitle）')

    // R-93：页态标题旁的状态徽标（未标注不画）。
    const statusHead = headOf({ pageStatus: 'obsolete' })
    assert.ok(statusHead.some((node) => node.props?.['data-vibe-ui-page-status'] === 'obsolete'), '页态标题行带状态属性')
    assert.ok(textOf(statusHead).includes('已失效'), '页态标题旁显示状态徽标')
    assert.equal(
      headOf({}).some((node) => node.props?.['data-vibe-ui-page-status'] !== undefined),
      false,
      '未标注不画状态徽标',
    )

    // R-99：设计说明 chip（有说明或坏说明才出现；点开回调到画布）。
    const notesCalls = []
    const notesHead = renders(viewInternals.UiPageHead({
      ui: {
        ...pageUi,
        notes: { format: 'ui-html-notes/v1', page: 'demo', summary: '', blocks: [{ id: 'a', heading: '病象', body: 'x' }] },
        notesError: null,
        notesStale: false,
      },
      notesOpen: false,
      onToggleNotes: () => notesCalls.push('toggle'),
    }))
    const notesChip = notesHead.find((node) => node.props?.['data-vibe-ui-notes-chip'] !== undefined)
    assert.ok(notesChip !== undefined, '有说明时页态头出现「说明」chip')
    assert.equal(notesChip.props['data-vibe-ui-notes-chip'], '1')
    assert.equal(notesChip.props['data-open'], 'false')
    notesChip.props.onClick()
    assert.deepEqual(notesCalls, ['toggle'], '点 chip 切换说明面板')
    const errorHead = headOf({ notes: null, notesError: { code: 'SKETCH_INVALID', message: '坏 JSON' }, notesStale: false })
    assert.ok(errorHead.some((node) => node.props?.['data-vibe-ui-notes-chip'] === 'error'), '坏说明仍出 chip 并标 warn')
    assert.equal(headOf({}).some((node) => node.props?.['data-vibe-ui-notes-chip'] !== undefined), false, '没说明不画 chip')
    ok('设计说明 chip：有说明 / 坏说明才出现，计数与开关接线正确')

    // R-99：只读说明面板渲染（stale / 错误横幅 / 块 / 关闭）。
    const notesBody = renders(viewInternals.UiNotesBody({
      notes: { format: 'ui-html-notes/v1', summary: '摘要', blocks: [{ id: 'p', heading: '病象', body: '看不清' }] },
      error: null,
      stale: true,
    }))
    assert.ok(notesBody.some((node) => node.props?.['data-vibe-ui-notes-stale'] !== undefined), 'stale 时给黄条')
    assert.ok(textOf(notesBody).includes('病象') && textOf(notesBody).includes('看不清'), '块标题与正文都渲染')
    const notesErrorBody = renders(viewInternals.UiNotesBody({ notes: null, error: { message: '坏 JSON' }, stale: false }))
    assert.ok(textOf(notesErrorBody).includes('坏 JSON'), '坏说明给错误横幅')
    const closeCalls = []
    const panel = renders(viewInternals.UiNotesPanel({
      notes: { format: 'ui-html-notes/v1', summary: '摘要', blocks: [] },
      error: null,
      stale: false,
      onClose: () => closeCalls.push('close'),
    }))
    panel.find((node) => node.props?.['data-vibe-ui-notes-close'] !== undefined).props.onClick()
    assert.deepEqual(closeCalls, ['close'], '✕ 关闭接线')
    ok('设计说明面板：stale / 错误横幅 / 块渲染 / 关闭按钮')

    // R-92：有父级时标题变成「父级 / 当前页」，父级可点回。
    const trailActions = []
    const crumbHead = headOf({
      pageTrail: [{ id: 'entry', title: '入口页' }],
      openPage: (id) => trailActions.push(id),
    })
    const crumb = crumbHead.find((node) => node.props?.['data-vibe-ui-crumb'] === 'entry')
    assert.ok(crumb !== undefined, '有父级时画面包屑')
    crumb.props.onClick()
    assert.deepEqual(trailActions, ['entry'], '点父级打开父页')
    assert.equal(
      crumbHead.find((node) => node.props?.['data-vibe-ui-page-title'] !== undefined).props.children,
      '演示页',
      '面包屑仍保留当前页标题',
    )
    assert.ok(headOf({}).every((node) => node.props?.['data-vibe-ui-crumb'] === undefined), '无父级时不画面包屑')
    assert.ok(/\.vibe-ui-breadcrumb/.test(viewInternals.SKETCHES_STYLES), '面包屑有样式')
    ok('发送按钮：页态才有 / 文案随草稿与数量变 / 无标注与发送中禁用 / 点击接线 / ← 主页返回 / 标题 / 面包屑')
  }

  // 27.10 画布装配（hooks）：会话 cwd → 项目 / 读清单 / 点卡片进页 / 记住上次页面。
  {
    const urls = []
    const sentMessages = []
    const viewDoc = {
      page: { id: 'view-page', title: '视图页', html: goodHtml, digest: 'd1', updatedAt: '', invalid: null },
      annotations: {
        format: 'ui-html-annotations/v1',
        page: 'view-page',
        baseHtmlDigest: 'd1',
        updatedAt: '',
        items: [{ id: 'a-1', kind: 'prompt', target: 'btn-new', prompt: '按钮改成主色', status: 'open', createdAt: '' }],
      },
      annotationsDigest: 'ann-1',
      annotationsUpdatedAt: '',
      annotationsError: null,
    }
    const fetchImpl = async (url) => {
      urls.push(url)
      if (url.startsWith('/dsh-vibe-studio/sketches/item')) {
        return { json: async () => ({ ok: true, value: viewDoc }) }
      }
      if (url.startsWith('/dsh-vibe-studio/sketches/operations/annotations/save')) {
        return { json: async () => ({ ok: true, value: { id: 'view-page', digest: 'd2', updatedAt: '' } }) }
      }
      if (url.startsWith('/dsh-vibe-studio/sketches/operations/pages/delete')) {
        return { json: async () => ({ ok: true, value: { id: 'view-page', deleted: { html: true, annotations: true } } }) }
      }
      if (url.startsWith('/dsh-vibe-studio/sketches')) {
        return { json: async () => ({ ok: true, value: { pages: [{ id: 'view-page', title: '视图页', updatedAt: '', htmlDigest: 'd1', htmlBytes: 10, invalid: false, annotations: { count: 0, open: 0, digest: '' } }] } }) }
      }
      throw new Error('未预期的请求：' + url)
    }
    const sessionsFor = (cwd) => ({ list: { getSnapshot: () => ({ byId: { s1: cwd === '' ? { id: 's1' } : { id: 's1', cwd } } }) } })
    const harness = createRuntime()
    const view = definition.factory(() => harness.runtime)
    const h2 = harness.runtime.createElement
    const internals2 = view.__internals
    const renderCanvas = (sessions) => harness.render(h2(internals2.UiCanvas, {
      sessionId: 's1',
      sessions,
      fetchImpl,
      sendToSession: (text) => {
        sentMessages.push(text)
        return Promise.resolve()
      },
    }))
    const paint = async (sessions) => flatten(await settle(harness, () => renderCanvas(sessions)))

    let nodes = await paint(sessionsFor('/tmp/vibe-projects/demo'))
    const canvasHome = nodes.find((node) => node.props !== undefined && node.props['data-vibe-ui-canvas'] !== undefined)
    assert.equal(canvasHome.props['data-vibe-ui-view'], 'home', 'tab 打开即主页（不再自动进上次那页）')
    assert.ok(nodes.some((node) => node.props?.['data-vibe-ui-home'] !== undefined), '主页要渲染出来')
    assert.ok(
      nodes.every((node) => node.props?.['data-vibe-ui-project-select'] === undefined),
      '项目下拉退役：项目只跟会话 cwd',
    )
    assert.deepEqual(urls.filter((url) => url.startsWith('/dsh-vibe-studio/projects')), [], '不再读 /projects 清单（与 projects 能力解耦）')
    assert.equal(
      nodes.find((node) => node.props?.['data-vibe-ui-project'] !== undefined).props.children,
      'demo',
      '主页项目名 = 会话 cwd 的尾段',
    )
    const pageCard = nodes.find((node) => node.props !== undefined && node.props['data-vibe-ui-page'] === 'view-page')
    assert.ok(pageCard !== undefined, '要读到页面清单')

    pageCard.props.onClick()
    nodes = await paint(sessionsFor('/tmp/vibe-projects/demo'))
    const canvasNode = nodes.find((node) => node.props !== undefined && node.props['data-vibe-ui-canvas'] !== undefined)
    assert.equal(canvasNode.props['data-vibe-ui-view'], 'page', '点卡片进入画布页态')
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-ui-stage'] !== undefined), '页态要有上预览 + 下方分区')
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-ui-tabs'] !== undefined), 'P 态底部三 tab（页面 / 元素树 / 标注）在 DOM 里，CSS 按摆放显示')
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-ui-no-preview'] !== undefined), '探针环境没有 DOM：预览降级提示而不是崩溃')
    assert.ok(urls.some((url) => url.startsWith('/dsh-vibe-studio/sketches/item')), '打开页面要读单页')

    // tab 切换（R-95）落成 data-vibe-ui-tab，纯 CSS 据此换内容；默认「页面」。
    const tabAnnotations = nodes.find((node) => node.props !== undefined && node.props['data-vibe-ui-tab-button'] === 'annotations')
    assert.ok(tabAnnotations !== undefined, '三个 tab 都可点')
    tabAnnotations.props.onClick()
    nodes = await paint(sessionsFor('/tmp/vibe-projects/demo'))
    assert.equal(
      nodes.find((node) => node.props !== undefined && node.props['data-vibe-ui-canvas'] !== undefined).props['data-vibe-ui-tab'],
      'annotations',
      '点「标注」→ 画布 tab 切换',
    )

    // 27.10.1b 沉浸工作区（R-98 / 提案 0097）：页态头「⤢ 沉浸」→ 页面铺满 + 工具条；演示态收进状态条。
    {
      const rootOf = () => nodes.find((node) => node.props?.['data-vibe-ui-canvas'] !== undefined)
      const immersiveEntry = nodes.find((node) => node.props?.['data-vibe-ui-immersive-enter'] !== undefined)
      assert.ok(immersiveEntry !== undefined, '页态头要有「⤢ 沉浸」入口')
      immersiveEntry.props.onClick()
      nodes = await paint(sessionsFor('/tmp/vibe-projects/demo'))
      assert.equal(rootOf().props['data-vibe-ui-view'], 'immersive', '沉浸 = 第三种视图')
      assert.equal(rootOf().props['data-vibe-ui-runtime'], 'annotate', '沉浸默认标注运行时')
      assert.equal(rootOf().props['data-vibe-ui-im-tool'], 'select', '默认工具 = 选择（不开面板）')
      assert.ok(!nodes.some((node) => node.props?.['data-vibe-ui-head'] !== undefined), '沉浸态不画页态顶栏（页面铺满）')
      assert.ok(nodes.some((node) => node.props?.['data-vibe-ui-im-rail'] !== undefined), '标注态画左侧工具条')
      assert.ok(nodes.some((node) => node.props?.['data-vibe-ui-im-screen'] !== undefined), '页面 iframe 独占整块画布')
      assert.ok(!nodes.some((node) => node.props?.['data-vibe-ui-im-panel'] !== undefined), '没选工具时不画面板')

      nodes.find((node) => node.props?.['data-vibe-ui-im-tool'] === 'tree').props.onClick()
      nodes = await paint(sessionsFor('/tmp/vibe-projects/demo'))
      assert.equal(rootOf().props['data-vibe-ui-im-tool'], 'tree')
      assert.ok(nodes.some((node) => node.props?.['data-vibe-ui-im-panel'] === 'tree'), '选「结构」→ 右侧面板打开')

      nodes.find((node) => node.props?.['data-vibe-ui-im-demo'] !== undefined).props.onClick()
      nodes = await paint(sessionsFor('/tmp/vibe-projects/demo'))
      assert.equal(rootOf().props['data-vibe-ui-runtime'], 'demo', '点「▶ 演示」切演示运行时')
      assert.ok(!nodes.some((node) => node.props?.['data-vibe-ui-im-rail'] !== undefined), '演示态不画工具条（工具不可用）')
      assert.ok(!nodes.some((node) => node.props?.['data-vibe-ui-im-panel'] !== undefined), '演示态不画面板')
      assert.ok(nodes.some((node) => node.props?.['data-vibe-ui-im-demo-badge'] !== undefined), '演示态顶部零浮层，标识在底部状态条')

      nodes.find((node) => node.props?.['data-vibe-ui-im-demo-exit'] !== undefined).props.onClick()
      nodes = await paint(sessionsFor('/tmp/vibe-projects/demo'))
      assert.equal(rootOf().props['data-vibe-ui-runtime'], 'annotate', '「■ 退出演示」回标注运行时')
      assert.ok(nodes.some((node) => node.props?.['data-vibe-ui-im-rail'] !== undefined), '回标注态工具条回来')

      nodes.find((node) => node.props?.['data-vibe-ui-im-exit'] !== undefined).props.onClick()
      nodes = await paint(sessionsFor('/tmp/vibe-projects/demo'))
      assert.equal(rootOf().props['data-vibe-ui-view'], 'page', '退出沉浸回四态编辑面')
      ok('沉浸画布装配：入口进沉浸 / 工具开面板 / 演示态只剩状态条 / 退出演示与退出沉浸')
    }

    // 27.10.1 一键发送（R-72 / 提案 0068）：已有 open 标注 + 再从组件库插一个占位（草稿）
    // → 点发送 → 先保存旁注，再把页面位置与最新标注投递到当前会话。
    const paletteChip = nodes.find((node) => node.props?.['data-vibe-ui-component'] === 'card')
    assert.ok(paletteChip !== undefined, '组件库应渲染占位模板')
    paletteChip.props.onClick()
    nodes = await paint(sessionsFor('/tmp/vibe-projects/demo'))
    const sendNode = nodes.find((node) => node.props?.['data-vibe-ui-send'] !== undefined)
    assert.equal(sendNode.props.disabled, false, '有待处理标注时可发送')
    assert.ok(String(sendNode.props.children).includes('保存并发送'), '有未保存草稿时文案为「保存并发送」')
    assert.ok(String(sendNode.props.children).includes('（2）'), '角标 = 待处理标注数（已有 1 + 新插 1）')
    sendNode.props.onClick()
    nodes = await paint(sessionsFor('/tmp/vibe-projects/demo'))
    assert.ok(urls.some((url) => url.startsWith('/dsh-vibe-studio/sketches/operations/annotations/save')), '发送前先保存旁注（避免 AI 改页面后草稿撞 409）')
    assert.equal(sentMessages.length, 1, '只投递一条消息')
    assert.ok(sentMessages[0].includes('/tmp/vibe-projects/demo/.vibe-studio/sketch/view-page.html'), '消息带页面绝对位置')
    assert.ok(sentMessages[0].includes('[提示词] btn-new：按钮改成主色'), '消息带已保存的 open 标注')
    assert.ok(sentMessages[0].includes('[占位] 在 @body 末尾插入 卡片（card）：这里需要一张卡片'), '消息带刚插入的占位草稿')
    assert.ok(sentMessages[0].includes('按标注逐条修改'), '消息明确要求 AI 按标注改页面')
    ok('一键发送：已有标注 + 新占位草稿 → 先保存 → 投递页面位置与标注到当前会话')

    // 27.10.2 返回主页 + 删除（R-76 / 提案 0072）：页态「← 主页」回主页；删除两步后 POST 到
    //          /operations/pages/delete（带清单里的 htmlDigest），成功后重读清单。
    nodes.find((node) => node.props?.['data-vibe-ui-home-link'] !== undefined).props.onClick()
    nodes = await paint(sessionsFor('/tmp/vibe-projects/demo'))
    assert.equal(
      nodes.find((node) => node.props?.['data-vibe-ui-canvas'] !== undefined).props['data-vibe-ui-view'],
      'home',
      '「← 主页」回到主页',
    )
    assert.ok(nodes.some((node) => node.props?.['data-vibe-ui-preview-col'] === undefined), '主页不画页态预览舱')
    const listBefore = urls.filter((url) => url.startsWith('/dsh-vibe-studio/sketches?')).length
    nodes.find((node) => node.props?.['data-vibe-ui-card-delete'] === 'view-page').props.onClick()
    nodes = await paint(sessionsFor('/tmp/vibe-projects/demo'))
    assert.equal(urls.some((url) => url.includes('/operations/pages/delete')), false, '第一次点「删除」只展开确认条')
    nodes.find((node) => node.props?.['data-vibe-ui-confirm-delete'] === 'view-page').props.onClick()
    nodes = await paint(sessionsFor('/tmp/vibe-projects/demo'))
    assert.ok(urls.some((url) => url.startsWith('/dsh-vibe-studio/sketches/operations/pages/delete')), '确认后发删除请求')
    assert.ok(
      urls.filter((url) => url.startsWith('/dsh-vibe-studio/sketches?')).length > listBefore,
      '删除成功后重读清单',
    )
    ok('主页 ↔ 页态：← 主页返回 / 删除两步后走 POST /operations/pages/delete 并刷新清单')

    // 27.11 布局自洽（v0.45.1）：预览舱要装得下 iframe、视图类名要有样式规则 —— 这两条以前只能靠肉眼。
    {
      // 上一节（删除）把画面留在了主页：回到页态再查布局，断言的对象才是「页态那一份 DOM」。
      nodes.find((node) => node.props?.['data-vibe-ui-page'] === 'view-page').props.onClick()
      nodes = await paint(sessionsFor('/tmp/vibe-projects/demo'))
      const styles = viewInternals.SKETCHES_STYLES
      assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-ui-preview-col'] !== undefined), '页态要有预览舱')
      const paneIds = nodes.filter((node) => node.props?.['data-vibe-ui-pane'] !== undefined).map((node) => node.props['data-vibe-ui-pane'])
      assert.deepEqual(paneIds.slice().sort(), ['annotations', 'tree'], '面板只剩两个 pane：元素树 / 标注（组件库与选中卡内嵌）')
      assert.ok(nodes.some((node) => node.props?.['data-vibe-ui-palette'] !== undefined), '组件库压进元素树面板（P 态才不画）')
      assert.ok(!nodes.some((node) => typeof node.props?.className === 'string' && /vibe-ui-stage-(panes|side)/.test(node.props.className)), '不再出现没有样式规则的旧类名（stage-panes / stage-side）')

      // 预览舱必须是 flex 容器，iframe 靠 cross-axis stretch 撑满；写死 height:100% 在高度不确定的链上会退回 300x150，
      // 右栏中间就留出一大片空白（v0.45.1 修的正是这个）。
      assert.ok(/\.vibe-ui-stage-preview\s*\{[^}]*display:\s*flex/.test(styles), '预览舱是 flex 容器：内部预览与 iframe 才能撑满')
      assert.ok(/\.vibe-ui-preview\s*\{[^}]*display:\s*flex/.test(styles), '预览框自身也是 flex 容器（iframe 的父级）')
      // R-61 起 iframe 的尺寸由缩放舞台算出来（uiPreviewLayoutOf），iframe 只负责填满舞台。
      assert.ok(/\.vibe-ui-frame\s*\{[^}]*width:\s*100%/.test(styles) && /\.vibe-ui-frame\s*\{[^}]*height:\s*100%/.test(styles), 'iframe 填满舞台（尺寸由缩放换算决定）')
      assert.ok(/\.vibe-ui-zoom-stage\s*\{[^}]*overflow:\s*hidden/.test(styles), '缩放舞台裁剪到换算后的尺寸（transform 不参与布局）')
      assert.ok(/\.vibe-ui-zoom-center\s*\{[^}]*flex:\s*0 0 auto/.test(styles), '缩放后的真实占位由外层撑开并居中')

      // R-95：四态摆放都必须真的有样式（只落 data 属性而没规则 = 静默不生效，与 v0.45.1 同类坑）。
      assert.ok(/\.vibe-ui-canvas\[data-vibe-ui-layout='s'\]\s+\.vibe-ui-stage\s*\{[^}]*flex-direction:\s*row/.test(styles), 'S 态：预览与面板左右排')
      assert.ok(/\.vibe-ui-canvas\[data-vibe-ui-layout='t'\]\s+\.vibe-ui-stage\s*\{[^}]*flex-direction:\s*column/.test(styles), 'T 态：页面上、面板下')
      assert.ok(/\.vibe-ui-canvas\[data-vibe-ui-layout='t'\]\s+\.vibe-ui-stage-below\s*\{[^}]*grid-template-areas:\s*'notices notices' 'tree annotations'/.test(styles), 'T 态：下方左右两列（提示通栏）')
      assert.ok(/\.vibe-ui-canvas\[data-vibe-ui-layout='s2'\]\s+\.vibe-ui-stage\s*\{[^}]*flex-direction:\s*column/.test(styles), 'S2 态：上页面 / 中树 / 下标注')
      assert.ok(/\.vibe-ui-canvas\[data-vibe-ui-layout='p'\]\s+\.vibe-ui-tabs\s*\{[^}]*display:\s*flex/.test(styles), 'P 态才显示底部三 tab')
      assert.ok(!/\.vibe-ui-grip/.test(styles), '拖柄样式已删除（R-101：尺寸改浮层输入）')
      assert.ok(/\.vibe-ui-size-chip\s*\{/.test(styles), '尺寸 chip 有样式')
      assert.ok(/\.vibe-ui-size-pop\s*\{/.test(styles), '尺寸浮层有样式')
      assert.ok(/\.vibe-ui-probe-frame\s*\{/.test(styles), '量测帧要有样式（整类名都要在样式表里，零散内联样式不算）')

      // 视图里出现的每个 vibe-ui-* 类名都要在本能力样式块里有规则：类名漂移 = 静默丢样式（v0.45.1 的另一半根因）。
      const bundle = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
      const used = new Set()
      for (const match of bundle.matchAll(/'((?:vibe-ui-[a-z0-9]+(?:-[a-z0-9]+)*)(?:\s+vibe-ui-[a-z0-9]+(?:-[a-z0-9]+)*)*)'/g)) {
        for (const token of match[1].split(/\s+/)) used.add(token)
      }
      // v0.66.0 / R-79：检索菜单与通用组件在 kernel 基础块，画布只留浮层定位；合起来查类名。
      const styleSurface = viewInternals.BASE_STYLES + '\n' + styles
      const missing = [...used].filter((token) => !new RegExp('\\.' + token + '(?![a-z0-9-])').test(styleSurface))
      assert.deepEqual(missing, [], '视图类名必须在样式块里有规则，缺：' + missing.join(', '))
      ok('画布布局自洽：预览舱 flex 撑满 / iframe stretch / 分段舱不重复 / 视图类名都有样式规则')
    }

    // 会话没有 cwd → 空态，不炸；未纳管目录照样能看（R-76 起不再拦：项目 = 会话目录）。
    nodes = await paint(sessionsFor(''))
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-ui-empty'] === 'no-project'))
    nodes = await paint(sessionsFor('/tmp/not-managed'))
    assert.ok(nodes.every((node) => node.props?.['data-vibe-ui-empty'] !== 'unmanaged'), '「未纳管」拦截退役（只看会话目录）')
    assert.ok(nodes.some((node) => node.props?.['data-vibe-ui-page'] === 'view-page'), '未纳管目录也能列出页面')
    ok('画布装配：会话 cwd → 项目 / 主页 → 点卡片进页 / 段切换 / 无 cwd 空态 / 未纳管不再拦截')

  // 27.12 页面框与页态头读数（R-95 / R-101）：比例 chip / 尺寸 chip + 浮层；拖柄与旧视口 chip 退役。
  {
    assert.equal(typeof viewInternals.UiZoomToolbar, 'undefined', '预览比例档控件已退役')
    assert.equal(typeof viewInternals.useUiCanvasZoom, 'undefined', '预览比例记忆已退役')

    const headUi = {
      pageId: 'demo',
      pageTitle: '演示页',
      pageTrail: [],
      pageStatus: '',
      counts: { count: 1, open: 1 },
      dirty: false,
      saving: false,
      sending: false,
      reloadList() {},
      checkUpdates() {},
      reloadPage() {},
      sendAnnotations() {},
      save() {},
      closePage() {},
    }
    const declaredHead = renders(viewInternals.UiPageHead({
      ui: headUi,
      ratio: { declared: true, ratio: 16 / 9, raw: '16:9' },
      size: null,
      viewport: { width: 684, height: 385, scale: 1 },
    }))
    assert.equal(
      declaredHead.find((node) => node.props?.['data-vibe-ui-ratio-chip'] !== undefined).props['data-vibe-ui-ratio-chip'],
      '16:9',
      '页态头显示声明的比例',
    )
    const declaredSizeChip = declaredHead.find((node) => node.props?.['data-vibe-ui-size-chip'] !== undefined)
    assert.equal(declaredSizeChip.props['data-vibe-ui-size-chip'], 'auto', '没存尺寸 → chip 标 auto')
    assert.ok(textOf(flatten(declaredSizeChip.children)).includes('尺寸 684 × 385'), '尺寸 chip 显示当前视口像素')
    assert.ok(declaredHead.every((node) => node.props?.['data-vibe-ui-free-chip'] === undefined), '自由 chip 退役')
    assert.ok(declaredHead.every((node) => node.props?.['data-vibe-ui-viewport'] === undefined), '只读视口 chip 合并进尺寸 chip')
    assert.ok(declaredHead.every((node) => node.props?.['data-vibe-ui-size-pop'] === undefined), '浮层默认关闭')

    let toggles = 0
    let resets = 0
    let applies = 0
    let closes = 0
    const customHead = renders(viewInternals.UiPageHead({
      ui: headUi,
      ratio: { declared: true, ratio: 9 / 16, raw: '9:16' },
      size: { width: 900, height: 560 },
      viewport: { width: 900, height: 560, scale: 0.69 },
      sizeOpen: true,
      sizeDraft: { width: '900', height: '560' },
      sizeFormError: '',
      sizeSaving: false,
      sizeError: null,
      onToggleSize: () => { toggles += 1 },
      onSizeDraft: () => {},
      onApplySize: () => { applies += 1 },
      onResetSize: () => { resets += 1 },
      onCloseSize: () => { closes += 1 },
    }))
    const customSizeChip = customHead.find((node) => node.props?.['data-vibe-ui-size-chip'] !== undefined)
    assert.equal(customSizeChip.props['data-vibe-ui-size-chip'], 'custom', '存过尺寸 → chip 标 custom')
    assert.ok(textOf(flatten(customSizeChip.children)).includes('尺寸 900 × 560'), '自定义 chip 显示当前视口')
    customSizeChip.props.onClick()
    assert.equal(toggles, 1, '点「尺寸」chip 开合浮层')
    const pop = customHead.find((node) => node.props?.['data-vibe-ui-size-pop'] !== undefined)
    assert.ok(pop !== undefined, 'sizeOpen 时画浮层')
    assert.ok(customHead.find((node) => node.props?.['data-vibe-ui-size-input'] === 'height') !== undefined, '声明页有高输入')
    assert.ok(customHead.every((node) => node.props?.['data-vibe-ui-size-input'] !== 'width'), '声明页不画宽输入（宽自动推导）')
    assert.ok(customHead.find((node) => node.props?.['data-vibe-ui-size-derived'] !== undefined) !== undefined, '声明页有只读宽推导')
    assert.ok(textOf(flatten(pop.children)).includes('只改高就够了'), '声明页提示只填高')
    customHead.find((node) => node.props?.['data-vibe-ui-size-reset'] !== undefined).props.onClick()
    assert.equal(resets, 1, '恢复默认只调用画布回调')
    customHead.find((node) => node.props?.['data-vibe-ui-size-apply'] !== undefined).props.onClick()
    assert.equal(applies, 1, '应用只调用画布回调')
    customHead.find((node) => node.props?.['data-vibe-ui-size-close'] !== undefined).props.onClick()
    assert.equal(closes, 1, '关闭只调用画布回调')

    const errorHead = renders(viewInternals.UiPageHead({
      ui: headUi,
      ratio: { declared: true, ratio: 16 / 9, raw: '16:9' },
      size: { width: 1280, height: 720 },
      sizeOpen: true,
      sizeDraft: { width: '1280', height: '720' },
      sizeFormError: '高超出这一页按声明比例允许的范围。',
      sizeSaving: true,
      sizeError: null,
      onToggleSize: () => {},
      onSizeDraft: () => {},
      onApplySize: () => {},
      onResetSize: () => {},
      onCloseSize: () => {},
    }))
    assert.ok(textOf(flatten(errorHead)).includes('高超出这一页按声明比例允许的范围。'), '本地校验错误显示在浮层')
    assert.equal(errorHead.find((node) => node.props?.['data-vibe-ui-size-apply'] !== undefined).props.disabled, true, '保存中禁用应用')

    const autoHead = renders(viewInternals.UiPageHead({
      ui: headUi,
      ratio: { declared: false, ratio: 0, raw: '' },
      size: null,
      sizeOpen: true,
      sizeDraft: { width: '1024', height: '768' },
      sizeFormError: '',
      sizeSaving: false,
      sizeError: null,
      onToggleSize: () => {},
      onSizeDraft: () => {},
      onApplySize: () => {},
      onResetSize: () => {},
      onCloseSize: () => {},
    }))
    assert.ok(autoHead.find((node) => node.props?.['data-vibe-ui-size-input'] === 'width') !== undefined, '自适应页有宽输入')
    assert.ok(autoHead.find((node) => node.props?.['data-vibe-ui-size-input'] === 'height') !== undefined, '自适应页有高输入')
    assert.ok(textOf(flatten(autoHead)).includes('宽高都可设'), '自适应页提示宽高都可设')
    const autoChip = autoHead.find((node) => node.props?.['data-vibe-ui-ratio-chip'] !== undefined)
    assert.equal(autoChip.props['data-vibe-ui-ratio-chip'], 'auto', '没声明 → chip 的 data 仍是 auto')
    assert.equal(autoChip.props.children, '自适应', '读数叫「自适应」（R-96 / 提案 0095）')
    assert.ok(autoHead.every((node) => node.props?.['data-vibe-ui-layout-chip'] === undefined), '没给 layoutAllowed 就不画「排版」入口')
    assert.ok(declaredHead.every((node) => node.props?.['data-vibe-ui-layout-chip'] === undefined), '声明了比例的页没有「排版」入口（形状是设计意图）')

    // 手动排版（R-96）：chip = 当前态；菜单五项 + 自动判出来的那项标「推荐」；点一行回调带值。
    const picked = []
    const layoutHead = renders(viewInternals.UiPageHead({
      ui: headUi,
      ratio: { declared: false, ratio: 0, raw: '' },
      layoutAllowed: true,
      layout: 's2',
      layoutManual: '',
      layoutAuto: 's2',
      layoutMenu: true,
      onPickLayout: (id) => picked.push(id),
    }))
    const layoutChip = layoutHead.find((node) => node.props?.['data-vibe-ui-layout-chip'] !== undefined)
    assert.equal(layoutChip.props['data-vibe-ui-layout-chip'], 'auto', '没手动选过 → chip 标 auto')
    assert.equal(layoutChip.props['data-open'], 'true', '菜单开着时 chip 有展开态')
    assert.ok(textOf(flatten(layoutChip.children)).includes('排版：三段堆叠'), 'chip 读出当前摆放')
    const layoutOptions = layoutHead.filter((node) => node.props?.['data-vibe-ui-layout-option'] !== undefined)
    assert.deepEqual(
      layoutOptions.map((node) => node.props['data-vibe-ui-layout-option']),
      ['auto', 's', 't', 's2', 'p'],
      '菜单 = 自动 + 四态',
    )
    const recommended = layoutHead.find((node) => node.props?.['data-vibe-ui-layout-recommended'] !== undefined)
    assert.equal(recommended.props['data-vibe-ui-layout-recommended'], 's2', '自动判出来的那项标「推荐」')
    assert.equal(layoutOptions[0].props['data-active'], 'false', '手动没选 → 「自动」不算选中')
    layoutOptions[4].props.onClick()
    layoutOptions[0].props.onClick()
    assert.deepEqual(picked, ['p', ''], '点一行把值交给画布（空串 = 自动）')

    assert.ok(declaredHead.every((node) => node.props?.['data-vibe-ui-float'] === undefined), '顶栏不再有「浮窗」按钮')
    assert.ok(declaredHead.every((node) => node.props?.['data-vibe-ui-dock'] === undefined), '顶栏不再有「回右栏」按钮')
    const legacyHead = renders(viewInternals.UiPageHead({ ui: headUi, onFloat: () => {}, onDock: () => {} }))
    assert.ok(legacyHead.every((node) => node.props?.['data-vibe-ui-float'] === undefined), '塞了旧回调也不画（已下线）')
    assert.ok(declaredHead.every((node) => node.type !== 'select'), '页态顶栏也没有任何下拉')
    ok('页面框读数：比例 chip / 尺寸 chip + 浮层（声明只填高、自适应填宽高）；拖柄与只读视口 chip 退役')
  }

  // 27.12.1 UI/UX 项目跟随会话的**实际工作目录**（R-85 / 提案 0081）：
  //   工作树模式派单的会话 header cwd 仍是源检出（DSH 会话 header 不可变），宿主工作树服务只改
  //   `workingDirectory` 投影；画布读这个投影，页面清单与「发送给会话」才会落在工作树。
  {
    const urls = []
    const sent = []
    const doc = {
      page: { id: 'view-page', title: '视图页', html: goodHtml, digest: 'd1', updatedAt: '', invalid: null },
      annotations: {
        format: 'ui-html-annotations/v1',
        page: 'view-page',
        baseHtmlDigest: 'd1',
        updatedAt: '',
        items: [{ id: 'a-1', kind: 'prompt', target: 'btn-new', prompt: '按钮改成主色', status: 'open', createdAt: '' }],
      },
      annotationsDigest: 'ann-1',
      annotationsUpdatedAt: '',
      annotationsError: null,
    }
    const fetchImpl = async (url) => {
      urls.push(url)
      if (url.startsWith('/dsh-vibe-studio/sketches/item')) return { json: async () => ({ ok: true, value: doc }) }
      if (url.startsWith('/dsh-vibe-studio/sketches/operations/annotations/save')) {
        return { json: async () => ({ ok: true, value: { id: 'view-page', digest: 'd2', updatedAt: '' } }) }
      }
      if (url.startsWith('/dsh-vibe-studio/sketches')) {
        return {
          json: async () => ({
            ok: true,
            value: {
              pages: [{
                id: 'view-page', title: '视图页', updatedAt: '', htmlDigest: 'd1', htmlBytes: 10, invalid: false,
                annotations: { count: 1, open: 1, digest: 'ann-1' },
              }],
            },
          }),
        }
      }
      throw new Error('未预期的请求：' + url)
    }
    /** 假 workingDirectory 投影（宿主 `faceOf(key)` 的 ObservableSnapshot 形状 + 手动 emit）。 */
    const faceOf = (initial) => {
      const listeners = new Set()
      let value = initial
      return {
        getSnapshot: () => value,
        subscribe: (fn) => {
          listeners.add(fn)
          return () => listeners.delete(fn)
        },
        emit(next) {
          value = next
          for (const fn of [...listeners]) fn(next)
        },
        listeners,
      }
    }
    const worktreePath = '/tmp/proj/.agents/worktrees/vibe-task/t1'
    const face = faceOf(worktreePath)
    const listListeners = new Set()
    const sessions = {
      list: {
        getSnapshot: () => ({ byId: { s1: { id: 's1', cwd: '/tmp/proj' } }, projectionsBySession: {} }),
        subscribe: (fn) => {
          listListeners.add(fn)
          return () => listListeners.delete(fn)
        },
      },
      binding: (id) => (id === 's1'
        ? { session: { projections: { faceOf: (key) => (key === 'workingDirectory' ? face : undefined) } } }
        : undefined),
    }
    const pureOnly = { list: sessions.list }
    assert.equal(internals.sessionProjectPathOf(sessions, 's1'), worktreePath, '项目 = 工作目录投影（工作树），不是 header cwd（源检出）')
    assert.equal(internals.sessionProjectPathOf(pureOnly, 's1'), '/tmp/proj', '旧宿主没有 binding → 回退 header cwd（与 v0.60.0 一致）')
    assert.equal(
      internals.sessionProjectPathOf({
        list: {
          getSnapshot: () => ({
            byId: { s1: { id: 's1', cwd: '/tmp/proj' } },
            projectionsBySession: { s1: { values: { workingDirectory: worktreePath } } },
          }),
        },
      }, 's1'),
      worktreePath,
      '没有 binding 时从列表快照的 workingDirectory 投影拿到工作树（第二来源）',
    )
    assert.equal(
      internals.sessionProjectProjectedCwdOf({
        list: { getSnapshot: () => ({ byId: {}, projectionsBySession: { s1: { values: { workingDirectory: '/w' } } } }) },
      }, 's1'),
      '/w',
      '列表快照里的投影值可读',
    )
    assert.equal(
      internals.sessionProjectPathOf({
        list: sessions.list,
        binding: () => ({ session: { projections: { faceOf: () => ({ getSnapshot: () => null }) } } }),
      }, 's1'),
      '/tmp/proj',
      '投影为空（还没同步 / 读坏）也回退 header cwd',
    )
    assert.equal(
      internals.sessionProjectPathOf({ list: sessions.list, binding: () => { throw new Error('boom') } }, 's1'),
      '/tmp/proj',
      'binding 抛错只降级、不炸',
    )

    const harness = createRuntime()
    const view = definition.factory(() => harness.runtime)
    const h2 = harness.runtime.createElement
    const renderCanvas = () => harness.render(h2(view.__internals.UiCanvas, {
      sessionId: 's1',
      sessions,
      fetchImpl,
      sendToSession: (text) => {
        sent.push(text)
        return Promise.resolve()
      },
    }))
    const paint = async () => flatten(await settle(harness, renderCanvas))
    let nodes = await paint()
    assert.ok(
      urls.some((url) => url.startsWith('/dsh-vibe-studio/sketches?') && url.includes('projectPath=' + encodeURIComponent(worktreePath))),
      '清单请求的 projectPath = 工作树（会话实际工作目录）',
    )
    assert.equal(
      nodes.find((node) => node.props?.['data-vibe-ui-project'] !== undefined).props.children,
      't1',
      '主页项目名 = 工作树目录名',
    )

    nodes.find((node) => node.props?.['data-vibe-ui-page'] === 'view-page').props.onClick()
    nodes = await paint()
    nodes.find((node) => node.props?.['data-vibe-ui-send'] !== undefined).props.onClick()
    nodes = await paint()
    assert.equal(sent.length, 1, '只投递一条标注消息')
    assert.ok(
      sent[0].includes(worktreePath + '/.vibe-studio/sketch/view-page.html'),
      '标注消息的页面绝对路径 = 工作树页面（不能指回源检出）',
    )

    // 会话切回源检出（工作树回收 / 手动切目录）：画布自动跟回去，不用关开 tab。
    face.emit('/tmp/proj')
    nodes = await paint()
    assert.ok(
      urls.some((url) => url.includes('projectPath=' + encodeURIComponent('/tmp/proj'))),
      '投影变化后按源检出重读清单',
    )
    assert.equal(
      nodes.find((node) => node.props?.['data-vibe-ui-project'] !== undefined).props.children,
      'proj',
      '主页项目名跟回源检出目录名',
    )
    harness.unmount()
    assert.equal(face.listeners.size, 0, '卸载后取消 workingDirectory 投影订阅（不留监听）')
    assert.equal(listListeners.size, 0, '卸载后取消会话列表订阅（不留监听）')
    ok('UI/UX 项目跟随会话实际工作目录：投影优先 / 旧宿主回退 header cwd / 订阅后自动换项目 / 标注消息落在工作树')
  }

  // 27.13 摆放跟随页面比例（提案 0058 / R-62）：固有外框量测 / 竖横判据 / 三态选择 / 球与抽屉。
  {
    /** 假 document：只有 uiIntrinsicBoxOf 会用到的那几个形状（body.children + getComputedStyle）。 */
    const fakeDoc = (rects) => ({
      body: {
        children: rects.map((rect) => ({
          tagName: rect.tag ?? 'DIV',
          getBoundingClientRect: () => ({
            width: rect.width,
            height: rect.height,
            left: rect.left ?? 0,
            top: rect.top ?? 0,
          }),
        })),
      },
      defaultView: {
        getComputedStyle: () => ({
          paddingLeft: '20px',
          paddingRight: '20px',
          paddingTop: '20px',
          paddingBottom: '20px',
        }),
      },
    })

    // ① 固有外框 = 正文内容外框的并集 + body padding（不是视口宽度）。
    const centered = internals.uiIntrinsicBoxOf(fakeDoc([
      { width: 404, height: 640, left: 438, top: 20 },
      { width: 404, height: 20, left: 438, top: 660 },
      { width: 0, height: 0, tag: 'SCRIPT' },
    ]))
    assert.deepEqual(centered, { width: 444, height: 700 }, '居中窄版心：内容外框并集 + padding（不是 1280 视口）')
    const fullBleed = internals.uiIntrinsicBoxOf(fakeDoc([{ width: 1240, height: 860, tag: 'MAIN' }]))
    assert.deepEqual(fullBleed, { width: 1280, height: 900 }, '满宽页面：固有宽 = 视口内容宽')
    assert.equal(internals.uiIntrinsicBoxOf(null), null, '没有文档 → null')
    assert.equal(internals.uiIntrinsicBoxOf(fakeDoc([])), null, '没有可见子元素 → null（画布退回横状摆放）')
    assert.equal(internals.uiIntrinsicBoxOf({ body: null }), null, '没有 body → null')

    // ② 竖 / 横判据：先看宽（超过阈值就是横状版心），再看比例；量不到一律横状。
    assert.equal(internals.uiAspectOf(centered), 'portrait', '444×700 → 竖状（1.58 ≥ 1.25）')
    assert.equal(internals.uiAspectOf({ width: 444, height: 500 }), 'landscape', '比例不足 → 横状')
    assert.equal(internals.uiAspectOf({ width: 900, height: 1600 }), 'landscape', '固有宽超过 720 → 横状（再高也不竖着切）')
    assert.equal(internals.uiAspectOf(fullBleed), 'landscape', '满宽页面 → 横状')
    assert.equal(internals.uiAspectOf(null), 'landscape', '量不到 → 横状（维持既有摆放）')
    assert.equal(internals.uiAspectOf({ width: 444, height: 'x' }), 'landscape', '坏高度 → 横状')

    // ③ 阈值只有一份：四态判据直接读常量（改一处不会两边漂）。
    assert.equal(internals.UI_LAYOUT.ratio, 1.25, '未声明页的旧比例阈值')
    assert.equal(internals.UI_LAYOUT.intrinsicWidth, 720, '未声明页的固有宽阈值')
    assert.equal(internals.UI_LAYOUT.sideRail, 660, '四态的宽 / 窄分界')
    assert.equal(internals.UI_LAYOUT.probeViewport, 1280, '量测视口宽度')
    assert.equal(internals.UI_LAYOUT.tallRatio, 0.6, '声明页的竖页阈值')
    assert.equal(internals.UI_CANVAS_PADDING_X, 16, '画布左右 padding 之和（内宽判据要扣掉）')

    // ④2 页面比例声明 + 四态判据（R-95 / 提案 0094）：声明解析 / 坏值降级 / 形状阈值 / 四态 / 页面框。
    {
      const declared = internals.uiPageRatioOf('<!doctype html><html lang="zh-CN" data-vs-ratio="16:9"><head></head><body></body></html>')
      assert.deepEqual(declared, { declared: true, ratio: 16 / 9, raw: '16:9' }, '解析 <html data-vs-ratio>')
      assert.equal(internals.uiPageRatioOf("<html data-vs-ratio='9:16'>").ratio, 9 / 16, '单引号同样认')
      assert.equal(internals.uiPageRatioOf('<html data-vs-ratio="auto">').declared, false, 'auto = 未声明')
      assert.equal(internals.uiPageRatioOf('<html data-vs-ratio="  ">').declared, false, '空串 = 未声明')
      assert.equal(internals.uiPageRatioOf('<html>').declared, false, '缺属性 = 未声明')
      assert.equal(internals.uiPageRatioOf('<body data-vs-ratio="16:9">').declared, false, '只认 <html> 上的声明')
      assert.equal(internals.uiPageRatioOf('<html data-vs-ratio="16/9">').ratio, 0, '只认「宽:高」')
      assert.equal(internals.uiPageRatioOf('<html data-vs-ratio="0:9">').ratio, 0, '0 不合法')
      assert.equal(internals.uiPageRatioOf('<html data-vs-ratio="999:9">').ratio, 0, '超上限不合法')
      assert.equal(internals.uiPageRatioOf(null).declared, false, '坏输入不抛')

      const bad = internals.uiPageProblemList(
        '<!doctype html><html data-vs-ratio="nope"><head><title>x</title></head><body><div data-vs-id="a"></div></body></html>',
      )
      assert.ok(bad.some((problem) => problem.code === 'BAD_RATIO'), '坏比例给一条问题码')
      assert.ok(bad.every((problem) => problem.level !== 'error'), '坏比例不阻断（只警告）')

      assert.equal(internals.uiShapeOf(9 / 16), 'tall', '9:16 → 竖页')
      assert.equal(internals.uiShapeOf(0.59), 'tall', '小于 0.6 → 竖页')
      assert.equal(internals.uiShapeOf(0.6), 'wide', '0.6 归到方 / 宽页')
      assert.equal(internals.uiShapeOf(16 / 9), 'wide', '16:9 → 宽页')
      assert.equal(internals.uiShapeOf(0), '', '非法比例 → 空串（不猜）')
      assert.equal(internals.uiShapeOf('x'), '', '坏输入 → 空串')

      const four = internals.uiCanvasLayoutOfFour
      assert.equal(four({ shape: 'tall', containerWidth: 660 }), 's', '宽 + 竖 → S')
      assert.equal(four({ shape: 'wide', containerWidth: 660 }), 't', '宽 + 方 / 宽 → T')
      assert.equal(four({ shape: 'tall', containerWidth: 659 }), 'p', '窄 + 竖 → P')
      assert.equal(four({ shape: 'wide', containerWidth: 659 }), 's2', '窄 + 方 / 宽 → S2')
      assert.equal(four({ shape: '', containerWidth: 900 }), 's2', '形状未知 → 三段堆叠')
      assert.equal(four({ shape: 'tall', containerWidth: 0 }), 's2', '宽度未量到 → 三段堆叠')
      assert.equal(four(null), 's2', '缺输入 → 三段堆叠')
      assert.equal(internals.UI_LAYOUT.tallRatio, 0.6, '竖页阈值只有一份')

      assert.deepEqual(internals.uiClampViewportSize({ width: 100, height: 100 }), { width: 280, height: 240 }, '页面尺寸夹到下限')
      assert.deepEqual(internals.uiClampViewportSize({ width: 5000, height: 5000 }), { width: 1920, height: 1440 }, '页面尺寸夹到上限')
      assert.equal(internals.uiClampViewportSize({ width: 0, height: 100 }), null, '任一非法 → null')

      const declaredFrame = internals.uiFrameOf({ ratio: 16 / 9, boxWidth: 700, boxHeight: 300 })
      assert.equal(declaredFrame.mode, 'declared')
      assert.equal(declaredFrame.width, 533, '宽绑：min(框宽, 框高 × r)')
      assert.equal(declaredFrame.height, 300, '高度用宽度反推')
      assert.equal(declaredFrame.scale, 1, '声明页不套整体缩放')
      const tallFrame = internals.uiFrameOf({ ratio: 9 / 16, boxWidth: 400, boxHeight: 700 })
      assert.equal(tallFrame.width, 394, '竖页：高绑 → 宽 = 框高 × r')
      assert.equal(tallFrame.height, 700)
      assert.equal(internals.uiFrameOf({ ratio: 0, boxWidth: 400, boxHeight: 700 }).width, 0, '没有比例 → 不画')
      assert.equal(internals.uiFrameOf({ ratio: 16 / 9, boxWidth: 0, boxHeight: 300 }).width, 0, '页面区未量到 → 不画')

      const freeFrame = internals.uiFrameOf({ mode: 'free', viewportWidth: 900, viewportHeight: 560, boxWidth: 684, boxHeight: 385 })
      assert.equal(freeFrame.mode, 'free')
      assert.equal(freeFrame.width, 900, '自定义尺寸的视口就是 size.json 的像素')
      assert.equal(freeFrame.scale, 385 / 560, '超出页面区按高缩')
      assert.equal(freeFrame.scaledWidth, 619)
      assert.equal(freeFrame.scaledHeight, 385)
      const measuredFrame = internals.uiFrameOf({ mode: 'measured', viewportWidth: 444, viewportHeight: 700, boxWidth: 400, boxHeight: 800 })
      assert.equal(measuredFrame.scale, 400 / 444, '量测回落：按固有宽缩，不重排')
      assert.equal(measuredFrame.scaledWidth, 400)

      assert.equal(internals.uiSizeViewportOf({ size: null }), null, '没尺寸 → 回落声明 / 量测')
      assert.deepEqual(internals.uiSizeViewportOf({ size: { width: 900, height: 560 } }), { width: 900, height: 560 }, '自适应页宽高都用')
      assert.deepEqual(internals.uiSizeViewportOf({ size: { width: 1024, height: 768 }, ratio: 16 / 9 }), { width: 1365, height: 768 }, '声明页只取高、宽按比例推导')
      assert.deepEqual(internals.uiSizeViewportOf({ size: { width: 900, height: 560 }, ratio: 9 / 16 }), { width: 315, height: 560 }, '竖页宽按高推导')
      assert.deepEqual(internals.uiSizeViewportOf({ size: { width: 1920, height: 1440 }, ratio: 16 / 9 }), { width: 1920, height: 1080 }, '宽上限反过来压高')

      // ④3 手动排版 + 双击收口（R-96 / 提案 0095）
      assert.equal(internals.uiManualLayoutValueOf('p'), 'p', '四态值合法')
      assert.equal(internals.uiManualLayoutValueOf('auto'), '', 'auto / 空 = 自动')
      assert.equal(internals.uiManualLayoutValueOf('xx'), '', '非法值 → 自动（不猜）')
      assert.equal(internals.uiManualLayoutOf(''), '', '没有页面 id → 自动')
      internals.uiSetManualLayout('probe-layout-page', 't')
      assert.equal(internals.uiManualLayoutOf('probe-layout-page'), 't', '手动值按页面记内存')
      internals.uiSetManualLayout('probe-layout-page', 'auto')
      assert.equal(internals.uiManualLayoutOf('probe-layout-page'), '', '选「自动」= 清掉这条记忆')
      assert.equal(internals.uiQuickAnnotateOf('p'), true, '双击浮出只认 P')
      assert.equal(internals.uiQuickAnnotateOf('s'), false, 'S 态不浮出')
      assert.equal(internals.uiQuickAnnotateOf('s2'), false, 'S2 态不浮出')
      assert.equal(internals.uiQuickAnnotateOf(''), false, '形状未知也不浮出')
    }

    // ⑤ 画布默认（还没量到固有尺寸）：先按三段堆叠渲染，不猜左右；tab 在 DOM 里、由 CSS 按摆放显示。
    let portraitNodes = await paint(sessionsFor('/tmp/vibe-projects/demo'))
    // tab 打开即主页（R-76）：先点一张卡进页态，再查页态 DOM。
    portraitNodes.find((node) => node.props?.['data-vibe-ui-page'] !== undefined).props.onClick()
    portraitNodes = await paint(sessionsFor('/tmp/vibe-projects/demo'))
    const canvasRoot = portraitNodes.find((node) => node.props !== undefined && node.props['data-vibe-ui-canvas'] !== undefined)
    assert.equal(canvasRoot.props['data-vibe-ui-layout'], 's2', '量不到比例时走三段堆叠（不猜左右分栏）')
    assert.equal(canvasRoot.props['data-vibe-ui-aspect'], 'wide')
    assert.equal(canvasRoot.props['data-vibe-ui-tab'], 'page', 'P 态默认「页面」')
    const tabButtons = portraitNodes.filter((node) => node.props?.['data-vibe-ui-tab-button'] !== undefined)
    assert.deepEqual(
      tabButtons.map((node) => node.props['data-vibe-ui-tab-button']),
      ['page', 'tree', 'annotations'],
      '三个 tab：页面 / 元素树 / 标注',
    )
    assert.ok(
      portraitNodes.every((node) => node.props?.['data-vibe-ui-ball'] === undefined),
      '悬浮球退役（P 态改成底部三 tab）',
    )

    // ⑥ 手动排版 + 双击收口（R-96 / 提案 0095）：自适应页才有「排版」入口；手动值覆盖自动判据；
    //    双击浮出只在 P 态开（预览根上的 data-vibe-ui-quick-annotate 与浮动框挂载同一口径）。
    {
      const rootOf = (nodes) => nodes.find((node) => node.props?.['data-vibe-ui-canvas'] !== undefined)
      const chipOf = (nodes) => nodes.find((node) => node.props?.['data-vibe-ui-layout-chip'] !== undefined)

      assert.equal(rootOf(portraitNodes).props['data-vibe-ui-layout-manual'], 'auto', '没选过 → 手动排版是 auto')
      assert.equal(rootOf(portraitNodes).props['data-vibe-ui-quick-annotate'], 'false', '非 P 态不挂双击浮出')
      assert.ok(chipOf(portraitNodes) !== undefined, '自适应页页态头有「排版」入口')

      chipOf(portraitNodes).props.onClick()
      portraitNodes = await paint(sessionsFor('/tmp/vibe-projects/demo'))
      const menu = portraitNodes.find((node) => node.props?.['data-vibe-ui-layout-menu'] !== undefined)
      assert.ok(menu !== undefined, '点「排版」弹出菜单')
      assert.deepEqual(
        portraitNodes.filter((node) => node.props?.['data-vibe-ui-layout-option'] !== undefined)
          .map((node) => node.props['data-vibe-ui-layout-option']),
        ['auto', 's', 't', 's2', 'p'],
        '菜单 = 自动 + 四态',
      )
      const recommended = portraitNodes.find((node) => node.props?.['data-vibe-ui-layout-recommended'] !== undefined)
      assert.equal(recommended.props['data-vibe-ui-layout-recommended'], 's2', '推荐标记跟着自动判据')

      portraitNodes.find((node) => node.props?.['data-vibe-ui-layout-option'] === 'p').props.onClick()
      portraitNodes = await paint(sessionsFor('/tmp/vibe-projects/demo'))
      assert.equal(rootOf(portraitNodes).props['data-vibe-ui-layout'], 'p', '手动值覆盖自动判据')
      assert.equal(rootOf(portraitNodes).props['data-vibe-ui-layout-manual'], 'p')
      assert.equal(rootOf(portraitNodes).props['data-vibe-ui-quick-annotate'], 'true', 'P 态才开双击浮出')
      assert.ok(portraitNodes.every((node) => node.props?.['data-vibe-ui-quick'] === undefined), '没双击就不挂浮动框')

      chipOf(portraitNodes).props.onClick()
      portraitNodes = await paint(sessionsFor('/tmp/vibe-projects/demo'))
      portraitNodes.find((node) => node.props?.['data-vibe-ui-layout-option'] === 'auto').props.onClick()
      portraitNodes = await paint(sessionsFor('/tmp/vibe-projects/demo'))
      assert.equal(rootOf(portraitNodes).props['data-vibe-ui-layout'], 's2', '选「自动」回判据')
      assert.equal(internals.uiManualLayoutOf('view-page'), '', '回自动会清掉本页记忆')
    }
    ok('画布摆放：固有外框量测 / 竖横判据 / 四态选择（660 边界）/ 阈值单一来源 / tab 在 DOM、悬浮球退役')
    ok('手动排版：菜单五项 + 推荐标记 / 覆盖自动判据 / 选自动清记忆 / 双击浮出只认 P')
  }
  }

  // 27.14 瞬时提示浮层（提案 0059 / R-63）：瞬时消息离开文档流 / toast 结构 / 计时与重启 / 未保存黄点 / 样式同源。
  {
    const toastRuntime = createRuntime()
    const toastInternals = definition.factory(() => toastRuntime.runtime).__internals
    const toastElement = (props) => toastRuntime.render(toastRuntime.runtime.createElement(toastInternals.UiCanvasToast, props))
    const styles = toastInternals.SKETCHES_STYLES

    // ① 停留时长只有一份：View 写进 --vibe-ui-toast-hold，CSS 的淡出延迟读同一个值。
    assert.deepEqual(toastInternals.UI_TOAST, { holdMs: 4000, holdErrorMs: 8000, fadeMs: 1000 }, '停留 / 淡出时长常量')
    assert.equal(toastInternals.uiToastHoldOf('error'), 8000, '失败提示停留更久（读同一份常量）')
    assert.equal(toastInternals.uiToastHoldOf('ok'), 4000)
    assert.equal(toastInternals.uiToastHoldOf(undefined), 4000, '缺 tone 按成功处理')

    // ② 没有消息 → 浮层根本不存在（不占位、不占文档流）。
    assert.equal(toastElement({ message: null, onDismiss() {} }), null, '没有消息时不渲染浮层')

    // ③ 有消息 → 顶部浮层 + 原文案 + ✕；停留时长通过自定义属性交给 CSS。
    const dismisses = []
    const okNodes = flatten(toastElement({
      message: { tone: 'ok', text: '已重新载入磁盘版本。', seq: 1 },
      onDismiss: () => dismisses.push('dismiss'),
      holdMs: 1,
    }))
    const toastNode = okNodes.find((node) => node.props?.['data-vibe-ui-toast'] !== undefined)
    assert.ok(toastNode !== undefined, '瞬时消息渲染成浮层 toast')
    assert.ok(okNodes.some((node) => node.props?.['data-vibe-ui-toast-layer'] !== undefined), '浮层有一层不拦点击的定位层')
    assert.equal(toastNode.props.role, 'status', 'toast 用 role=status 朗读')
    assert.equal(toastNode.props['data-tone'], 'ok')
    assert.equal(toastNode.props.style['--vibe-ui-toast-hold'], '1ms', '停留时长写成自定义属性（CSS 读它算淡出延迟）')
    assert.ok(textOf(okNodes).includes('已重新载入磁盘版本。'), '文案原样显示（不再走流内横幅）')
    const closeButton = okNodes.find((node) => node.props?.['data-vibe-ui-toast-close'] !== undefined)
    assert.equal(textOf(flatten(closeButton)), '✕', '✕ 关闭提示')
    closeButton.props.onClick()
    assert.deepEqual(dismisses, ['dismiss'], '✕ 调 clearMessage（不是只把 DOM 藏起来）')

    // ④ 失败提示同一套结构，只换色调。
    const errorNode = flatten(toastElement({
      message: { tone: 'error', text: '保存注解失败', seq: 2 },
      onDismiss() {},
      holdMs: 1,
    })).find((node) => node.props?.['data-vibe-ui-toast'] !== undefined)
    assert.equal(errorNode.props['data-tone'], 'error', '失败提示换色调、不换结构')

    // ⑤ 瞬时消息不再出现在流内横幅区（列表 / 状态类横幅的行为不变）。
    const bannerNodes = flatten(toastRuntime.render(toastRuntime.runtime.createElement(toastInternals.UiCanvasBanners, {
      ui: { message: { tone: 'ok', text: '已重新载入磁盘版本。', seq: 1 }, problems: [], dangling: [], pending: null, diff: null, item: null },
    })))
    assert.equal(bannerNodes.length, 0, '只有瞬时消息时横幅区整块不渲染（不占文档流）')
    const pendingNodes = flatten(toastRuntime.render(toastRuntime.runtime.createElement(toastInternals.UiCanvasBanners, {
      ui: {
        message: null,
        problems: [],
        dangling: [],
        pending: { page: { id: 'demo', title: '演示页', html: 'x', digest: 'd2' }, annotations: null, annotationsDigest: '', annotationsUpdatedAt: '', annotationsError: null },
        diff: null,
        item: null,
      },
    })))
    assert.ok(pendingNodes.some((node) => node.props?.['data-vibe-ui-pending'] !== undefined), '状态类横幅（待应用版本）仍留在流内')

    // ⑥ 计时：到点自动关（停留 + 淡出，淡出中途不卸载）；seq 变了就重挂（同一条文案连点两次也要再显示）。
    const realSetTimeout = globalThis.setTimeout
    const realClearTimeout = globalThis.clearTimeout
    const timers = []
    globalThis.setTimeout = (fn, ms) => {
      const handle = { fn, ms, cleared: false }
      timers.push(handle)
      return handle
    }
    globalThis.clearTimeout = (handle) => {
      if (handle !== null && typeof handle === 'object') handle.cleared = true
    }
    const autoDismisses = []
    try {
      const show = (seq) => toastRuntime.render(toastRuntime.runtime.createElement(toastInternals.UiCanvasToast, {
        message: { tone: 'ok', text: '页面没有变化。', seq },
        onDismiss: () => autoDismisses.push(seq),
        holdMs: 5,
      }))
      show(1)
      toastRuntime.runEffects()
      show(2)
      toastRuntime.runEffects()
      // 卸载放在桩区间里：cleanup 用的是被替换的 clearTimeout（还原后再调用等于没清）。
      toastRuntime.unmount()
    } finally {
      globalThis.setTimeout = realSetTimeout
      globalThis.clearTimeout = realClearTimeout
    }
    assert.equal(timers.length, 2, 'seq 变一次就重挂一次计时器（同一条文案再来一次也会重新显示）')
    assert.equal(timers[1].ms, 5 + toastInternals.UI_TOAST.fadeMs, '到点 = 停留 + 淡出（不在淡出中途卸载）')
    timers[1].fn()
    assert.deepEqual(autoDismisses, [2], '计时到点自动关闭（调最新一次的 onDismiss）')
    assert.equal(timers[0].cleared, true, '卸载时清掉计时器（不在卸载后回调）')

    // ⑦ 「未保存」不再占一行：挂到「保存」按钮上（黄点 + title），写提示词时布局零位移。
    const headOf = (dirty) => flatten(toastRuntime.render(toastRuntime.runtime.createElement(toastInternals.UiPageHead, {
      ui: {
        pageId: 'demo', pageTitle: '演示页', list: { status: 'ready', pages: [] }, counts: { count: 1, open: 1 }, dirty, saving: false,
        reloadList() {}, openPage() {}, closePage() {}, checkUpdates() {}, reloadPage() {}, save() {},
      },
    })))
    const dirtyHead = headOf(true)
    const saveButton = dirtyHead.find((node) => node.props?.['data-vibe-ui-save'] !== undefined)
    assert.equal(saveButton.props['data-vibe-ui-dirty'], 'true', '未保存状态落在保存按钮上')
    assert.ok(saveButton.props.title.includes('有未保存的标注'), '未保存说明进 title（不占一行）')
    assert.ok(flatten(saveButton).some((node) => node.props?.['data-vibe-ui-save-dot'] !== undefined), '保存按钮上有黄点')
    assert.ok(dirtyHead.every((node) => node.props?.className !== 'vibe-ui-canvas-dirty'), '旧的流内「有未保存的标注」行下线')
    assert.ok(flatten(headOf(false)).every((node) => node.props?.['data-vibe-ui-save-dot'] === undefined), '没有未保存改动时不画黄点')

    // ⑧ 样式同源：浮层绝对定位 / 不拦点击 / 只有 ✕ 接收点击 / 淡出延迟读同一个属性。
    assert.ok(/\.vibe-ui-toast-layer\s*\{[^}]*position:\s*absolute/.test(styles), '浮层绝对定位（不参与排版）')
    assert.ok(/\.vibe-ui-toast-layer\s*\{[^}]*pointer-events:\s*none/.test(styles), '浮层默认不拦点击')
    assert.ok(/\.vibe-ui-toast\s*\{[^}]*animation:[^;]*var\(--vibe-ui-toast-hold/.test(styles), '淡出延迟读 JS 写的自定义属性（两处不会漂）')
    assert.ok(/@keyframes vibe-ui-toast-fade\s*\{/.test(styles), '淡出动画存在')
    assert.ok(/\.vibe-ui-toast-close\s*\{[^}]*pointer-events:\s*auto/.test(styles), '只有 ✕ 接收点击')
    assert.ok(/\.vibe-ui-save-dot\s*\{/.test(styles), '未保存黄点有样式规则')
    assert.ok(/\.vibe-ui-stage-preview\s*\{[^}]*position:\s*relative/.test(styles), '浮层的定位上下文是预览舱（不盖顶栏按钮、不撑出画布高度）')
    assert.equal(/vibe-ui-canvas-dirty/.test(styles), false, '旧类名的样式规则也一起下线')
    ok('瞬时提示浮层：不占文档流 / role=status / ✕ 关闭 / 停留+淡出计时与重启 / 未保存黄点 / 样式同源')
  }

  // 27.15 状态提示移入面板 + 加载中不误报（提案 0065 / R-69）。
  {
    const noticeRuntime = createRuntime()
    const noticeInternals = definition.factory(() => noticeRuntime.runtime).__internals
    const styles = noticeInternals.SKETCHES_STYLES
    const noticesOf = (ui) => flatten(noticeRuntime.render(noticeRuntime.runtime.createElement(noticeInternals.UiCanvasNotices, { ui })))

    // ① 没有状态 → 面板里不留空壳；四条状态都画在同一个容器里，定位属性沿用既有 data-vibe-ui-*。
    assert.equal(
      noticeRuntime.render(noticeRuntime.runtime.createElement(noticeInternals.UiCanvasNotices, { ui: { problems: [], dangling: [], item: null } })),
      null,
      '没有状态提示时不渲染空面板',
    )
    const danglingNodes = noticesOf({ problems: [], dangling: [{ id: 'a-1' }], item: null })
    assert.ok(danglingNodes.some((node) => node.props?.['data-vibe-ui-notices'] !== undefined), '状态提示有独立容器（面板内）')
    assert.ok(danglingNodes.some((node) => node.props?.['data-vibe-ui-dangling'] !== undefined), '悬空提示')
    assert.ok(textOf(danglingNodes).includes('1 条标注的目标元素已不在页面里'), '悬空文案不变')
    const invalidNodes = noticesOf({ problems: [], dangling: [], item: { status: 'ready', page: { invalid: { message: '缺 <html>' } }, annotationsError: null } })
    assert.ok(invalidNodes.some((node) => node.props?.['data-vibe-ui-page-invalid'] !== undefined), '页面结构问题')
    const annotationsErrorNodes = noticesOf({ problems: [], dangling: [], item: { status: 'ready', page: { invalid: null }, annotationsError: { message: '坏 JSON' } } })
    assert.ok(annotationsErrorNodes.some((node) => node.props?.['data-vibe-ui-annotations-error'] !== undefined), '旁注文件问题')
    const problemNodes = noticesOf({ problems: [{ code: 'NO_TITLE', level: 'warning', message: '缺 <title>' }], dangling: [], item: null })
    assert.ok(problemNodes.some((node) => node.props?.['data-vibe-ui-problems'] !== undefined), '页面问题清单')
    assert.equal(
      noticeRuntime.render(noticeRuntime.runtime.createElement(noticeInternals.UiCanvasBanners, {
        ui: { problems: [{ code: 'NO_TITLE', level: 'warning', message: 'x' }], dangling: [{ id: 'a-1' }], item: { status: 'ready', page: { invalid: { message: 'x' } }, annotationsError: null }, pending: null, diff: null },
      })),
      null,
      '四条状态提示不再走顶部流内横幅（只剩待应用 / 差异）',
    )

    // ② 加载中保留上一版：`uiPageHtmlOf` 不看 status，页面在就能续渲染 / 续判定。
    assert.equal(noticeInternals.uiPageHtmlOf(null), '', '没有 item → 空串')
    assert.equal(noticeInternals.uiPageHtmlOf({ status: 'ready', page: { html: '<p>x</p>' } }), '<p>x</p>')
    assert.equal(noticeInternals.uiPageHtmlOf({ status: 'loading', page: { html: '<p>x</p>' } }), '<p>x</p>', '加载中仍返回上一版（预览不白闪、悬空判定不误报）')
    assert.equal(noticeInternals.uiPageHtmlOf({ status: 'error' }), '', '读失败没有页面 → 空串')

    // ③ 装配：悬空提示落进下方面板（不在预览之前），球与分段带警告态。
    {
      const runtime = createRuntime()
      const view = definition.factory(() => runtime.runtime)
      const hh = runtime.runtime.createElement
      const inner = view.__internals
      const itemDoc = {
        page: { id: 'notice-page', title: '提示页', html: goodHtml, digest: 'd1', updatedAt: '', invalid: null },
        annotations: {
          format: inner.UI_ANNOTATIONS_FORMAT,
          page: 'notice-page',
          baseHtmlDigest: 'd1',
          updatedAt: '',
          items: [{ id: 'a-1', kind: 'prompt', target: 'gone', prompt: '悬空的一条', status: 'open', createdAt: '' }],
        },
        annotationsDigest: '',
        annotationsUpdatedAt: '',
        annotationsError: null,
      }
      const fetchImpl = async (url) => {
        if (url.startsWith('/dsh-vibe-studio/sketches/item')) return responseOf(itemDoc)
        if (url.startsWith('/dsh-vibe-studio/sketches')) {
          return responseOf({ pages: [{ id: 'notice-page', title: '提示页', updatedAt: '', htmlDigest: 'd1', htmlBytes: 10, invalid: false, annotations: { count: 1, open: 1, digest: '' } }] })
        }
        throw new Error('未预期请求：' + url)
      }
      const sessions = { list: { getSnapshot: () => ({ byId: { s1: { id: 's1', cwd: '/tmp/vibe-projects/demo' } } }) } }
      const paint = async () => flatten(await settle(runtime, () => runtime.render(hh(inner.UiCanvas, { sessionId: 's1', sessions, fetchImpl }))))

      let nodes = await paint()
      nodes.find((node) => node.props?.['data-vibe-ui-page'] === 'notice-page').props.onClick()
      nodes = await paint()
      const below = nodes.find((node) => node.props?.['data-vibe-ui-below'] !== undefined)
      assert.ok(below !== undefined, '页态要有下方面板')
      const noticeNode = nodes.find((node) => node.props?.['data-vibe-ui-notices'] !== undefined)
      assert.ok(noticeNode !== undefined, '悬空提示要画出来')
      assert.ok(flatten(below).includes(noticeNode), '状态提示在下方面板里（预览舱高度与提示条数无关）')
      assert.equal(nodes.filter((node) => node.props?.['data-vibe-ui-dangling'] !== undefined).length, 1, '悬空提示只出现一次')
      assert.equal(nodes.some((node) => node.props?.['data-vibe-ui-banners'] !== undefined), false, '没有待应用 / 差异时顶部不留横幅')
      const warnTab = nodes.find((node) => node.props?.['data-vibe-ui-tab-button'] === 'annotations')
      assert.equal(warnTab.props['data-warn'], 'true', '标注 tab 带警告态')
      assert.ok(flatten(warnTab).some((node) => node.props?.['data-vibe-ui-tab-warn'] !== undefined), '警告态有「!」角标（不只靠颜色）')
      assert.ok(flatten(warnTab).some((node) => node.props?.['data-vibe-ui-tab-warn'] !== undefined), '警告态可见')

      // ④ 重新载入（fetch 挂起）：加载中把上一版页面继续当页面，不得误报「全部悬空 / 页面是空的」。
      //    用另一份「目标存在」的旁注：修好前后唯一的差别就是加载中会不会凭空冒出悬空 / 空页面提示。
      const loadingDoc = {
        ...itemDoc,
        annotations: { ...itemDoc.annotations, items: [{ id: 'a-2', kind: 'prompt', target: 'shell', prompt: '有效的一条', status: 'open', createdAt: '' }] },
      }
      const validRuntime = createRuntime()
      const validView = definition.factory(() => validRuntime.runtime)
      const hv = validRuntime.runtime.createElement
      const validInner = validView.__internals
      let validDeferred = false
      const validFetch = async (url) => {
        if (url.startsWith('/dsh-vibe-studio/sketches/item')) return validDeferred ? new Promise(() => {}) : responseOf(loadingDoc)
        if (url.startsWith('/dsh-vibe-studio/sketches')) {
          return responseOf({ pages: [{ id: 'notice-page', title: '提示页', updatedAt: '', htmlDigest: 'd1', htmlBytes: 10, invalid: false, annotations: { count: 1, open: 1, digest: '' } }] })
        }
        throw new Error('未预期请求：' + url)
      }
      const validPaint = async () => flatten(await settle(validRuntime, () => validRuntime.render(hv(validInner.UiCanvas, { sessionId: 's1', sessions, fetchImpl: validFetch }))))
      let validNodes = await validPaint()
      validNodes.find((node) => node.props?.['data-vibe-ui-page'] === 'notice-page').props.onClick()
      validNodes = await validPaint()
      assert.equal(validNodes.some((node) => node.props?.['data-vibe-ui-dangling'] !== undefined), false, '目标存在时没有悬空提示')
      assert.equal(validNodes.find((node) => node.props?.['data-vibe-ui-tab-button'] === 'annotations').props['data-warn'], 'false', '没悬空时标注 tab 不带警告态')
      validDeferred = true
      validNodes.find((node) => node.props?.['data-vibe-ui-reload'] !== undefined).props.onClick()
      validNodes = flatten(validRuntime.render(hv(validInner.UiCanvas, { sessionId: 's1', sessions, fetchImpl: validFetch })))
      assert.equal(validNodes.some((node) => node.props?.['data-vibe-ui-dangling'] !== undefined), false, '加载中不把有效标注误判成悬空')
      assert.equal(validNodes.some((node) => node.props?.['data-vibe-ui-problems'] !== undefined), false, '加载中不把上一版页面误判成「页面文件是空的」')
      assert.equal(validNodes.some((node) => node.props?.['data-vibe-ui-page-invalid'] !== undefined), false, '加载中不报页面结构问题')
      assert.ok(validNodes.some((node) => node.props?.['data-vibe-ui-preview-col'] !== undefined), '加载中预览舱还在（不闪白 / 不换摆放）')
    }

    // ⑤ 样式：提示区在面板内限高滚动；宽栏落右列顶部；球 / 分段有警告配色。
    assert.ok(/\.vibe-ui-notices\s*\{[^}]*max-height:/.test(styles), '状态提示区限高（提示再多也不把面板挤空）')
    assert.ok(/\.vibe-ui-notices\s*\{[^}]*overflow:\s*hidden auto/.test(styles), '超出部分在提示区内部滚动')
    assert.ok(/\.vibe-ui-notices\s*\{[^}]*grid-area:\s*notices/.test(styles), '提示格在下方 grid 顶部（T 态通栏）')
    assert.ok(/\.vibe-ui-tab\[data-warn='true'\]\s*\{/.test(styles), '标注 tab 有警告配色')
    assert.ok(/\.vibe-ui-tab-warn\s*\{/.test(styles), '警告态有「!」角标样式（不只靠颜色）')
    ok('状态提示进面板：容器与四条状态 / 不在顶部流内 / 装配位置在 panel / 标注 tab 警告态 / 加载中不误报 / 样式')
  }

  // 27.16 画布聚焦（提案 0069 / R-73）：换算三边界 / 子树投影 / 聚焦条 / 双击与淡化 / 不可聚焦态。
  {
    const focusRuntime = createRuntime()
    const focusInternals = definition.factory(() => focusRuntime.runtime).__internals
    const hf = focusRuntime.runtime.createElement
    const renders = (vnode) => flatten(focusRuntime.render(vnode))
    const styles = focusInternals.SKETCHES_STYLES

    // ① 四个数字只有一份常量（View / 纯函数 / 探针同值引用）。
    assert.deepEqual(focusInternals.UI_FOCUS, { padding: 12, maxScale: 2, minScale: 0.2, barGap: 6 }, '聚焦常量：留白 / 放大上限 / 缩小下限 / 条子间距')

    // ② 裁剪换算：小元素放大到上限、大元素缩进舱内、1:1 恒为 1、量不到退回整页。
    const small = focusInternals.uiFocusStageOf({ focusBox: { left: 40, top: 60, width: 120, height: 40 }, paneWidth: 400, paneHeight: 300 })
    assert.equal(small.clipped, true, '有名有姓的外框 → 可聚焦')
    assert.deepEqual([small.width, small.height], [144, 64], '裁剪窗口 = 元素外框 + 两侧 padding')
    assert.equal(small.scale, 2, '小元素放大到上限 2×（不放到满屏）')
    assert.deepEqual([small.offsetX, small.offsetY], [-28, -48], 'iframe 平移 = padding - 元素左上角')
    assert.deepEqual([small.scaledWidth, small.scaledHeight], [288, 128], '缩放后的真实占位（外层按它撑开）')
    assert.equal(small.scaled, true, '比例不为 1 才加 transform')

    const big = focusInternals.uiFocusStageOf({ focusBox: { left: 0, top: 0, width: 900, height: 600 }, paneWidth: 400, paneHeight: 300 })
    assert.equal(Math.round(big.scale * 1000), 433, '大元素按预览舱缩（400 / 924）')
    assert.deepEqual([big.offsetX, big.offsetY], [12, 12], '贴着页首的元素：平移量就是 padding')

    const tiny = focusInternals.uiFocusStageOf({ focusBox: { left: 0, top: 0, width: 4000, height: 3000 }, paneWidth: 200, paneHeight: 200 })
    assert.equal(tiny.scale, 0.2, '超大元素最多缩到 0.2×（再小不如看整页）')

    const actual = focusInternals.uiFocusStageOf({ focusBox: { left: 10, top: 10, width: 120, height: 40 }, paneWidth: 400, paneHeight: 300, mode: 'actual' })
    assert.equal(actual.mode, 'actual')
    assert.equal(actual.scale, 1, '「1:1」恒为 1（看真实像素）')
    assert.deepEqual([actual.scaledWidth, actual.scaledHeight], [144, 64], '1:1 下窗口就是原始尺寸')

    for (const broken of [
      undefined,
      {},
      { focusBox: { width: 0, height: 0 }, paneWidth: 400, paneHeight: 300 },
      { focusBox: { left: 0, top: 0, width: 100, height: 40 } },
      { focusBox: { left: 0, top: 0, width: 100, height: 40 }, paneWidth: 0, paneHeight: 300 },
    ]) {
      const value = focusInternals.uiFocusStageOf(broken)
      assert.equal(value.clipped, false, '量不到 / 尺寸为 0 → clipped:false（退回整页，不猜）')
    }

    // ③ 自动退出规则（选中范围外的元素 → 退出聚焦）。
    assert.equal(focusInternals.uiFocusAfterSelect({ focus: '', focusScope: [], selection: 'a' }), '', '没聚焦时不会凭空造出聚焦')
    assert.equal(focusInternals.uiFocusAfterSelect({ focus: 'card', focusScope: ['card', 'btn'], selection: 'btn' }), 'card', '选中聚焦范围内的子元素 → 保持聚焦')
    assert.equal(focusInternals.uiFocusAfterSelect({ focus: 'card', focusScope: ['card'], selection: 'other' }), '', '选中聚焦范围外的元素 → 退出聚焦')
    assert.equal(focusInternals.uiFocusAfterSelect({ focus: 'card', focusScope: ['card'], selection: '' }), 'card', '取消选中（空串）不退出聚焦')
    assert.equal(focusInternals.uiFocusAfterSelect({ focus: 'card', focusScope: [], selection: 'card' }), 'card', '选中就是聚焦目标本身 → 保持')

    // ④ 子树投影：有 DOM 引用按 contains（无 id 的中间容器不会切断范围）；没有就按 parentVsId 链。
    const domRows = [
      { vsId: 'shell', parentVsId: 'body', element: { contains: (node) => node !== undefined && node.inside === true } },
      { vsId: 'card', parentVsId: 'shell', element: { inside: true } },
      { vsId: '', parentVsId: 'shell', element: { inside: true } },
      { vsId: 'other', parentVsId: 'body', element: { inside: false } },
    ]
    assert.deepEqual(focusInternals.uiSubtreeIdsOf(domRows, 'shell'), ['shell', 'card'], '含自身 + 后代，无 id 行不参与，范围外不掺进来')
    assert.deepEqual(focusInternals.uiSubtreeIdsOf(domRows, 'nope'), [], '找不到目标 → 空范围')
    assert.deepEqual(focusInternals.uiSubtreeIdsOf(domRows, ''), [], '空 id → 空范围')
    const plainRows = [{ vsId: 'a', parentVsId: 'body' }, { vsId: 'b', parentVsId: 'a' }, { vsId: 'c', parentVsId: 'body' }]
    assert.deepEqual(focusInternals.uiSubtreeIdsOf(plainRows, 'a'), ['a', 'b'], '没有 DOM 引用时退化成 parentVsId 链（仍含目标自己）')

    // ⑤ 聚焦条：退出 + 目标 + 尺寸 + 比例读数 + 比例档（叫「铺满 / 1:1」，不叫「自适应」）。
    const barCalls = []
    const barNodes = renders(hf(focusInternals.UiFocusBar, {
      focus: 'card', tag: 'div', width: 404, height: 132, ratio: 0.86,
      onExit: () => barCalls.push('exit'), onZoom: (mode) => barCalls.push(mode),
    }))
    const barText = textOf(barNodes)
    assert.ok(barText.includes('整页') && barText.includes('#card') && barText.includes('<div>') && barText.includes('404×132'), '聚焦条：出口 / 目标 / 标签 / 尺寸：' + barText)
    assert.ok(!barText.includes('自适应'), '聚焦条不叫「自适应」（与 C 态档位控件区分）')
    // 比例读数（v0.57.1）：尺寸怎么定的要能一眼看到 —— 86% 就是换算出来的那一个数。
    const scaleChip = barNodes.find((node) => node.props?.['data-vibe-ui-focus-scale'] !== undefined)
    assert.ok(scaleChip !== undefined, '聚焦条有比例读数')
    assert.equal(scaleChip.props['data-vibe-ui-focus-scale'], '86', '读数与换算同源（0.86 → 86）')
    assert.ok(barText.includes('86%'), '读数画得出来：' + barText)
    assert.ok(String(scaleChip.props.title).includes('min(舱宽 ÷ 窗口宽'), '算式挂在 title 上（不靠猜）：' + scaleChip.props.title)
    const unknownBar = renders(hf(focusInternals.UiFocusBar, { focus: 'card', tag: 'div', width: 404, height: 132 }))
    assert.ok(unknownBar.every((node) => node.props?.['data-vibe-ui-focus-scale'] === undefined), '没量到比例时先不画读数（不闪一个假的 100%）')
    assert.deepEqual(
      barNodes.filter((node) => node.props?.['data-vibe-ui-focus-zoom'] !== undefined).map((node) => node.props?.['data-vibe-ui-focus-zoom']),
      ['fit', 'actual'],
      '两个比例档：铺满 / 1:1',
    )
    assert.equal(barNodes.find((node) => node.props?.['data-vibe-ui-focus-zoom'] === 'fit').props['data-active'], 'true', '默认铺满')
    barNodes.find((node) => node.props?.['data-vibe-ui-focus-exit'] !== undefined).props.onClick()
    barNodes.filter((node) => node.props?.['data-vibe-ui-focus-zoom'] !== undefined)[1].props.onClick()
    assert.deepEqual(barCalls, ['exit', 'actual'], '退出与切档都回给画布（聚焦条不自己留状态）')

    // ⑥ 元素树：双击 = 聚焦；聚焦期间范围外的行淡化（data-in-focus），没 id 的行仍走「补 id」提示。
    const treeRows = [
      { key: 'r0', vsId: '', tag: 'div', parentVsId: '', index: 0, depth: 0, className: '', text: '' },
      { key: 'r1', vsId: 'shell', tag: 'main', parentVsId: '', index: 0, depth: 1, className: 'app', text: '' },
      { key: 'r2', vsId: 'card', tag: 'div', parentVsId: 'shell', index: 0, depth: 2, className: 'card', text: '' },
      { key: 'r3', vsId: 'other', tag: 'div', parentVsId: '', index: 1, depth: 1, className: '', text: '' },
    ]
    const treeCalls = []
    const treeNodes = renders(hf(focusInternals.UiTree, {
      rows: treeRows,
      selection: 'card',
      focusScope: ['shell', 'card'],
      onFocus: (id) => treeCalls.push(['focus', id]),
      onSelect: (id) => treeCalls.push(['select', id]),
      onMissingId: () => treeCalls.push(['missing', '']),
    }))
    const rowOf = (id) => treeNodes.find((node) => node.props?.['data-vibe-ui-row'] === id)
    assert.equal(rowOf('card').props['data-in-focus'], 'true', '范围内：不淡化')
    assert.equal(rowOf('shell').props['data-in-focus'], 'true', '祖先也在范围内（聚焦块自己也是可选的）')
    assert.equal(rowOf('other').props['data-in-focus'], 'false', '范围外：淡化')
    rowOf('other').props.onDoubleClick()
    rowOf('card').props.onDoubleClick()
    assert.deepEqual(treeCalls, [['focus', 'other'], ['focus', 'card']], '双击一行 = 聚焦这一行')
    const noIdRow = treeNodes.find((node) => node.props?.['data-no-id'] === 'true')
    noIdRow.props.onDoubleClick()
    assert.deepEqual(treeCalls[treeCalls.length - 1], ['missing', ''], '没 id 的行双击仍给「让 AI 补 id」提示（不假装能聚焦）')
    const plainTree = renders(hf(focusInternals.UiTree, { rows: treeRows, selection: '', onSelect: () => {} }))
    assert.ok(plainTree.every((node) => node.props?.['data-in-focus'] === undefined), '没有聚焦时树行不带淡化属性（不加大面积样式噪音）')

    // ⑦ 选中卡：聚焦 / 退出聚焦；不可聚焦（没选中 / body / 元素不在树里）按钮置灰并给原因。
    const selectionUi = (selection, row) => ({
      selection,
      selectedRow: row,
      promptOfSelection: '',
      setPrompt() {},
      save() {},
    })
    const selectionCalls = []
    const cardRow = { key: 'r2', vsId: 'card', tag: 'div', parentVsId: 'shell', index: 0, depth: 2, className: 'card', text: '' }
    const cardNodes = renders(hf(focusInternals.UiSelectionEditor, {
      ui: selectionUi('card', cardRow), focus: '', onFocus: (id) => selectionCalls.push(['focus', id]), onExitFocus: () => selectionCalls.push(['exit', '']),
    }))
    const enterButton = cardNodes.find((node) => node.props?.['data-vibe-ui-focus-enter'] !== undefined)
    assert.ok(enterButton !== undefined, '选中卡有「聚焦」按钮')
    assert.equal(enterButton.props.disabled, false, '选中了可聚焦的元素 → 按钮可用')
    enterButton.props.onClick()
    assert.deepEqual(selectionCalls, [['focus', 'card']], '点聚焦把选中元素交给画布')
    const focusedNodes = renders(hf(focusInternals.UiSelectionEditor, {
      ui: selectionUi('card', cardRow), focus: 'card', onExitFocus: () => selectionCalls.push(['exit', '']),
    }))
    const exitButton = focusedNodes.find((node) => node.props?.['data-vibe-ui-focus-exit'] !== undefined)
    assert.ok(exitButton !== undefined, '聚焦中按钮变「退出聚焦」')
    assert.ok(textOf(focusedNodes).includes('退出聚焦'))
    exitButton.props.onClick()
    assert.deepEqual(selectionCalls[selectionCalls.length - 1], ['exit', ''], '再点一次退出聚焦')
    const bodyButton = renders(hf(focusInternals.UiSelectionEditor, {
      ui: selectionUi('body', { key: 'r0', vsId: 'body', tag: 'body', parentVsId: '', index: 0, depth: 0, className: '', text: '' }), focus: '',
    })).find((node) => node.props?.['data-vibe-ui-focus-enter'] !== undefined)
    assert.equal(bodyButton.props.disabled, true, '选中 body → 置灰（整页就是它，聚焦它等于没聚焦）')
    assert.ok(String(bodyButton.props.title).includes('body 不能聚焦'), '置灰要说原因：' + bodyButton.props.title)
    const missingButton = renders(hf(focusInternals.UiSelectionEditor, {
      ui: selectionUi('card', null), focus: '',
    })).find((node) => node.props?.['data-vibe-ui-focus-enter'] !== undefined)
    assert.equal(missingButton.props.disabled, true, '元素不在树里（没有 data-vs-id）→ 置灰')
    assert.ok(String(missingButton.props.title).includes('data-vs-id'), '提示怎么修：' + missingButton.props.title)

    // ⑧ 样式：聚焦条 / 舱的竖排与居中 / 主题底色 / 淡化 / 聚焦按钮各有规则（类名与 View 同源，不靠肉眼）。
    // v0.57.1：条子**不再浮在画面上**（会压住正在看的渲染），所以这里断言的是「不 absolute + 竖排 + 居中 + 跟主题」。
    assert.ok(!/\.vibe-ui-focus-bar\s*\{[^}]*position:\s*absolute/.test(styles), '聚焦条进流：不再浮在预览舱上压住画面')
    assert.ok(/\.vibe-ui-focus-bar\s*\{[^}]*flex:\s*0 0 auto/.test(styles), '聚焦条是舱里的第一行（flex 项）')
    assert.ok(/\.vibe-ui-preview\[data-vibe-ui-focusing='true'\]\s*\{[^}]*flex-direction:\s*column/.test(styles), '聚焦舱竖排：条在上、舞台在下')
    assert.ok(/\.vibe-ui-preview\[data-vibe-ui-focusing='true'\]\s*\{[^}]*overflow:\s*hidden/.test(styles), '聚焦舱不滚动（居中靠空白，不靠滚动）')
    assert.ok(/\.vibe-ui-preview\[data-vibe-ui-focusing='true'\]\s*\{[^}]*background:\s*var\(--vibe-surface-canvas\)/.test(styles), '窗户外底色跟主题（夜间近黑 / 白天白）')
    assert.ok(/\.vibe-ui-preview\[data-vibe-ui-focusing='true'\] \.vibe-ui-zoom-center\s*\{[^}]*margin:\s*auto/.test(styles), '窗口在舱里上下左右居中')
    assert.ok(/\.vibe-ui-focus-scale\s*\{/.test(styles), '比例读数有样式')
    assert.ok(/\.vibe-ui-focus-ratio-btn\[data-active='true'\]/.test(styles), '比例档有选中态样式')
    assert.ok(/\.vibe-ui-row\[data-in-focus='false'\]\s*\{[^}]*opacity:/.test(styles), '范围外的树行淡化')
    assert.ok(/\.vibe-ui-focus-btn\[data-state='on'\]/.test(styles), '聚焦中按钮有强调态')

    // ⑨ 装配：画布根节点带上聚焦属性（默认整页），树头给一句「双击聚焦」小字。
    {
      const canvasRuntime = createRuntime()
      const canvasView = definition.factory(() => canvasRuntime.runtime)
      const hc = canvasRuntime.runtime.createElement
      const canvasInner = canvasView.__internals
      const pageDoc = {
        page: { id: 'focus-page', title: '聚焦页', html: goodHtml, digest: 'd1', updatedAt: '', invalid: null },
        annotations: { format: canvasInner.UI_ANNOTATIONS_FORMAT, page: 'focus-page', baseHtmlDigest: 'd1', updatedAt: '', items: [] },
        annotationsDigest: '',
        annotationsUpdatedAt: '',
        annotationsError: null,
      }
      const fetchImpl = async (url) => {
        if (url.startsWith('/dsh-vibe-studio/sketches/item')) return responseOf(pageDoc)
        if (url.startsWith('/dsh-vibe-studio/sketches')) {
          return responseOf({ pages: [{ id: 'focus-page', title: '聚焦页', updatedAt: '', htmlDigest: 'd1', htmlBytes: 10, invalid: false, annotations: { count: 0, open: 0, digest: '' } }] })
        }
        throw new Error('未预期请求：' + url)
      }
      const sessions = { list: { getSnapshot: () => ({ byId: { s1: { id: 's1', cwd: '/tmp/vibe-projects/demo' } } }) } }
      const paint = async () => flatten(await settle(canvasRuntime, () => canvasRuntime.render(hc(canvasInner.UiCanvas, { sessionId: 's1', sessions, fetchImpl }))))
      let nodes = await paint()
      const root = nodes.find((node) => node.props?.['data-vibe-ui-canvas'] !== undefined)
      assert.equal(root.props['data-vibe-ui-focus'], '', '默认不聚焦（整页）')
      assert.equal(root.props['data-vibe-ui-focus-zoom'], 'fit', '比例档默认铺满')
      nodes.find((node) => node.props?.['data-vibe-ui-page'] === 'focus-page').props.onClick()
      nodes = await paint()
      assert.ok(nodes.some((node) => node.props?.['data-vibe-ui-preview-col'] !== undefined), '页态有预览舱')
      assert.ok(nodes.some((node) => node.props?.['data-vibe-ui-focus-hint'] !== undefined), '树头有「双击聚焦」小字（入口要能被发现）')
      assert.ok(textOf(nodes).includes('双击聚焦'))
      // 「双击聚焦」这句小字只有一个来源（constants 的 UI_TEXT.focus.treeHint）。
      assert.equal(canvasInner.UI_TEXT.focus.treeHint, '双击聚焦', '树头提示的文案来源唯一')
    }

    ok('画布聚焦：换算三边界 / 自动退出规则 / 子树投影 / 聚焦条 / 双击与淡化 / 不可聚焦态 / 样式与装配')
  }

  // 27.17 模块卡面（v0.61.0 / 画布标注 `a-1`）：每个模块一块面，分界线一眼可见。
  {
    const cardRuntime = createRuntime()
    const cardInternals = definition.factory(() => cardRuntime.runtime).__internals
    const styles = cardInternals.SKETCHES_STYLES

    // ① 令牌只有一份来源：组件令牌由主题令牌派生，组件不写 fallback（R-116）。
    assert.ok(
      styles.includes('--vibe-ui-card-bg: var(--vibe-surface-1)'),
      '卡面底色令牌由 --vibe-surface-1 派生',
    )
    assert.ok(
      styles.includes('--vibe-ui-card-line: var(--vibe-border-strong)'),
      '卡面外框令牌由 --vibe-border-strong 派生',
    )
    assert.ok(
      styles.includes('--vibe-ui-card-radius: var(--vibe-radius-md)'),
      '卡面圆角令牌由 --vibe-radius-md 派生',
    )

    // ② 三块各一组外框规则（顶栏 / 预览 / 下方面板各块）—— 少一组就退回「只靠间距分块」。
    const frameRules = (styles.match(/border:\s*0\.5px solid var\(--vibe-ui-card-line\)/g) || []).length
    assert.ok(frameRules >= 3, '顶栏 / 预览 / 下方面板各块都带外框线，实际 ' + String(frameRules) + ' 条')
    assert.ok(
      /\.vibe-ui-stage-below\s*>\s*\.vibe-ui-pane,\s*\.vibe-ui-stage-below\s*>\s*\.vibe-ui-selection-card\s*\{/.test(styles),
      '元素树 / 分段内容 / 选中卡共用一条卡面规则（直接子元素选择器）',
    )

    // ③ 卡面把内容挤成「一条空框」的边界：pane 保底 96px；下方面板不撑破画布，超出的由各 pane 自己滚。
    assert.ok(
      /\.vibe-ui-pane\s*\{[^}]*min-height:\s*96px/.test(styles),
      '面板保底 96px（选中卡再高也不把标注压成空框）',
    )
    assert.ok(
      /\.vibe-ui-stage-below\s*\{[^}]*overflow:\s*hidden/.test(styles),
      '下方面板不撑破画布（超出的由各 pane 自己滚）',
    )
    assert.ok(
      /\.vibe-ui-canvas\[data-vibe-ui-layout='t'\]\s+\.vibe-ui-stage-below\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\) minmax\(0, 1fr\)/.test(styles),
      'T 态：下方左右两列（树 | 标注）',
    )
    ok('模块卡面：组件令牌由主题令牌派生 / 四块外框 / pane 保底高度 / 下方面板不撑破')
  }

  // 27.18 标注输入检索（R-77 / v0.64.0）：`/` 技能 / `@` 页面 —— 触发判据 / 候选 / 写回 / 视图 / VM。
  {
    // ① 触发判据（R-82 起 `/` = DSH 官方 composer 的 word-boundary）：`/` 只在行首 / 空白 / 标点之后触发，
    //    左侧是字母 / 数字 / 下划线（含中文）时不触发；`@` 口径不变（仍是上一版的 ASCII 记号集）。
    assert.deepEqual(internals.uiMentionOf('/pro', 4), { kind: 'skill', query: 'pro', start: 0, end: 4 }, '行首的 / 触发')
    assert.deepEqual(internals.uiMentionOf('看 /', 3), { kind: 'skill', query: '', start: 2, end: 3 }, '空格 + / 触发（用户点名的那条）')
    assert.deepEqual(internals.uiMentionOf('看\n/pro', 6), { kind: 'skill', query: 'pro', start: 2, end: 6 }, '换行之后同样触发')
    assert.deepEqual(internals.uiMentionOf('看　/pro', 6), { kind: 'skill', query: 'pro', start: 2, end: 6 }, '全角空格之后同样触发')
    assert.deepEqual(internals.uiMentionOf('看 @dash', 7), { kind: 'page', query: 'dash', start: 2, end: 7 })
    assert.equal(internals.uiMentionOf('用/pro', 5), null, '贴着中文的 / 不再触发（v0.69.0 收紧：先打一个空格）')
    assert.equal(internals.uiMentionOf('steps 1/2', 9), null, '数字后不触发（分数 / 序号）')
    assert.equal(internals.uiMentionOf('a_/pro', 6), null, '下划线后不触发')
    assert.deepEqual(internals.uiMentionOf('看（/pro', 6), { kind: 'skill', query: 'pro', start: 2, end: 6 }, '中文标点后面同样触发（与官方一致）')
    assert.equal(internals.uiMentionOf('a/b', 3), null, '路径 / 分数里的斜杠不是检索')
    assert.equal(internals.uiMentionOf('a:/pro', 6), null, '紧跟非空白 : 的斜杠是协议分隔符，不触发')
    assert.deepEqual(internals.uiMentionOf('看 :/pro', 7), { kind: 'skill', query: 'pro', start: 3, end: 7 }, '空白之后的 :/ 仍算一次检索')
    assert.deepEqual(internals.uiMentionOf('看（/美', 4), { kind: 'skill', query: '美', start: 2, end: 4 }, '标点后的中文关键词也认')
    assert.deepEqual(internals.uiMentionOf('看@dash', 6), { kind: 'page', query: 'dash', start: 1, end: 6 }, '@ 口径不变：中文正文后面直接写 @ 仍然触发')
    assert.equal(internals.uiMentionOf('user@host', 9), null, '邮箱里的 @ 不是检索')
    assert.equal(internals.uiMentionOf('a.b@c', 5), null, '点号后的 @ 仍按记号字符处理（邮箱 / 域名）')
    assert.equal(internals.uiMentionOf('https://x', 8), null, 'URL 里的斜杠不是检索')
    assert.equal(internals.uiMentionOf('看 https://x/pro', 15), null, 'URL 尾巴上的 /pro 也不触发（两个 URL 特例都挡住）')
    assert.equal(internals.uiMentionOf('@dash 后面', 8), null, '打完空格就退出检索')
    assert.equal(internals.uiMentionOf('', 0), null)
    assert.deepEqual(internals.uiMentionOf('/技能', 3), { kind: 'skill', query: '技能', start: 0, end: 3 }, '中文关键词也认')
    assert.deepEqual(internals.uiMentionOf('/pro 后面', 4), { kind: 'skill', query: 'pro', start: 0, end: 4 }, '光标在词中间时按光标截断')
    assert.equal(internals.UI_MENTION_TRIGGER_SKILL, '/')
    assert.equal(internals.UI_MENTION_TRIGGER_PAGE, '@')
    ok('检索触发：`/` 只在行首 / 空白 / 标点之后开菜单（中文与词字符后不弹）；`@` 口径不变；路径 / 邮箱 / URL 不触发')
    // R-79：任务正文只开 `skill`，`@` 在那里就是普通字符。
    assert.deepEqual(internals.uiMentionOf('/pro', 4, { kinds: ['skill'] }), { kind: 'skill', query: 'pro', start: 0, end: 4 })
    assert.equal(internals.uiMentionOf('@dash', 5, { kinds: ['skill'] }), null, '只开 skill 时 @ 不触发检索')
    assert.deepEqual(internals.uiMentionOf('@ 后面的 /pro', 10, { kinds: ['skill'] }), { kind: 'skill', query: 'pro', start: 6, end: 10 }, '未开启的符号不挡后面的 skill')
    assert.equal(internals.uiMentionOf('a/b', 3, { kinds: ['skill'] }), null)
    ok('触发种类收窄：任务正文只开 `/` 时 `@` 不弹，路径仍不误触')


    // ② 候选：技能按 id / 名称 / 说明匹配并排序；页面只看同级「其他页面」。
    const mentionSkills = [
      { id: 'project-ui', name: 'project-ui', description: '维护 HTML 页面', whenToUse: '' },
      { id: 'vibe-studio-plan', name: '计划模式', description: '只做讨论', whenToUse: '' },
      { id: 'project-status', name: '状态库', description: '写项目状态', whenToUse: '' },
    ]
    const mentionPages = [
      { id: 'dashboard', title: '看板' },
      { id: 'settings', title: '设置' },
      { id: 'demo', title: '当前页' },
    ]
    assert.deepEqual(
      internals.uiMentionOptionsOf({ kind: 'skill', query: 'pro' }, { skills: mentionSkills }).map((option) => option.id),
      ['project-ui', 'project-status'],
      'id 前缀命中的排在前面（原有顺序稳定）',
    )
    assert.deepEqual(
      internals.uiMentionOptionsOf({ kind: 'skill', query: '计划' }, { skills: mentionSkills }).map((option) => option.id),
      ['vibe-studio-plan'],
      '名称也能检索（中文）',
    )
    assert.deepEqual(
      internals.uiMentionOptionsOf({ kind: 'skill', query: 'HTML' }, { skills: mentionSkills }).map((option) => option.id),
      ['project-ui'],
      '说明也参与匹配（记不住名字时按内容找）',
    )
    assert.deepEqual(
      internals.uiMentionOptionsOf({ kind: 'page', query: '' }, { pages: mentionPages, currentPageId: 'demo' }).map((option) => option.id),
      ['dashboard', 'settings'],
      '同级「其他页面」不含当前页',
    )
    assert.deepEqual(
      internals.uiMentionOptionsOf({ kind: 'page', query: '设置' }, { pages: mentionPages, currentPageId: 'demo' }).map((option) => option.label),
      ['设置'],
      '页面按标题检索',
    )
    const manySkills = Array.from({ length: 12 }, (_, index) => ({ id: 'skill-' + String(index), name: '技能' + String(index), description: '' }))
    assert.equal(internals.uiMentionOptionsOf({ kind: 'skill', query: '' }, { skills: manySkills }).length, internals.UI_MENTION_LIMIT, '候选截断到上限')
    assert.deepEqual(internals.uiMentionOptionsOf(null, { skills: mentionSkills }), [], '没在检索时没有候选')
    ok('候选：技能按 id / 名称 / 说明匹配并排序、页面排除当前页、按标题检索、截断到上限')

    // ③ 写回：只替换「触发符 … 光标」这一段，插入纯文本记号 + 空格。
    assert.equal(internals.uiMentionTokenOf('skill', 'project-ui'), '/project-ui')
    assert.equal(internals.uiMentionTokenOf('page', 'dashboard'), '@dashboard')
    const applied = internals.uiMentionApplyOf('看 /pro', { kind: 'skill', start: 2, end: 6 }, { id: 'project-ui' })
    assert.deepEqual(applied, { text: '看 /project-ui ', caret: 14 }, '插入 /技能id + 空格，光标落在空格之后')
    assert.equal(internals.uiMentionApplyOf('/x', null, { id: 'a' }), null, '没有检索态就不写')
    assert.equal(internals.uiMentionApplyOf('/x', { kind: 'skill', start: 0, end: 2 }, null), null, '没有候选就不写')
    ok('写回：把触发区间换成纯文本 /技能id 或 @页面id，并给出新光标位置')

    // ④ 读面：item 增量返回的技能被归一化（缺 id 的条目跳过，缺名称回落 id）。
    const itemWithSkills = internals.normalizeUiPageItem({
      page: { id: 'demo', html: goodHtml, digest: 'd1' },
      skills: [{ id: 'project-ui', name: '', description: '维护页面' }, { nope: true }],
      skillsError: '技能清单读取失败',
    })
    assert.deepEqual(itemWithSkills.skills, [{ id: 'project-ui', name: 'project-ui', description: '维护页面', whenToUse: '' }])
    assert.equal(itemWithSkills.skillsError, '技能清单读取失败')
    assert.equal(internals.normalizeUiSkill({ id: '' }), null, '缺 id 的技能条目直接跳过')
    ok('读面：item 的 skills / skillsError 被归一化（坏条目跳过，页面读取不受影响）')

    // ⑤ 浮层坐标（R-78）：贴着触发符号，下方放不下就翻上去、横向夹在画布内。
    const mentionRuntime = createRuntime()
    const mentionInternals = definition.factory(() => mentionRuntime.runtime).__internals
    const renders2 = (vnode) => flatten(mentionRuntime.render(vnode))
    const mentionCalls = []
    // v0.65.1：默认朝上——输入框住在画布下半区，往上给的高度更多，一屏能看全更多候选。
    const upper = mentionInternals.uiMentionPlacementOf({ caret: { x: 120, y: 320, lineHeight: 18 }, bounds: { width: 640, height: 480 } })
    assert.deepEqual(
      upper,
      { left: 120, width: 320, maxHeight: 240, placement: 'above', top: null, bottom: 166 },
      '两侧都放得下时朝上：只给 bottom（底边钉在光标上一行，菜单比上限矮也不留缝）',
    )
    const tall = mentionInternals.uiMentionPlacementOf({ caret: { x: 120, y: 160, lineHeight: 18 }, bounds: { width: 640, height: 480 } })
    assert.equal(tall.placement, 'above', '上方够判据高度就朝上（不必等到快贴顶）')
    assert.equal(tall.maxHeight, Math.min(240, 160 - 6 - 8), '朝上时高度取上方剩余空间')
    assert.equal(tall.bottom, 480 - (160 - 6), '底边仍钉在光标上一行上')
    const placementAnchor = { x: 120, y: 80, lineHeight: 18, bounds: { width: 640, height: 480 } }
    assert.deepEqual(
      mentionInternals.uiMentionPlacementOf({ caret: placementAnchor, bounds: placementAnchor.bounds }),
      { left: 120, top: 104, width: 320, maxHeight: 240, placement: 'below', bottom: null },
      '上方放不下（只剩 66px）时翻到光标下方：top = y + 行高 + 间距',
    )
    assert.deepEqual(
      mentionInternals.uiMentionPlacementOf({ caret: { x: 600, y: 80, lineHeight: 18 }, bounds: { width: 640, height: 480 } }),
      { left: 312, top: 104, width: 320, maxHeight: 240, placement: 'below', bottom: null },
      '靠右时横向夹回画布内（不溢出）',
    )
    assert.equal(mentionInternals.uiMentionPlacementOf({ caret: { x: 10, y: 10, lineHeight: 18 }, bounds: { width: 220, height: 300 } }).width, 204, '画布很窄时宽度跟可用宽度收（220 - 两侧 8）')
    assert.equal(mentionInternals.uiMentionPlacementOf({ caret: { x: 10, y: 10, lineHeight: 18 }, bounds: { width: 220, height: 300 } }).left, 8)
    assert.equal(mentionInternals.UI_MENTION_WIDTH, 320)
    assert.equal(mentionInternals.UI_MENTION_MAX_HEIGHT, 240)
    ok('浮层坐标：默认朝上（上方放不下才翻到下方）、靠右夹回画布、窄画布用最小宽度')

    // v0.69.0 / R-82：落位算式多了「可视裁剪盒（inset）」与「包含块尺寸（container）」——
    // 任务正文的菜单挂在输入框壳里，但要按抽屉（裁剪盒）算朝上 / 朝下与限高。
    assert.deepEqual(
      mentionInternals.uiMentionPlacementOf({
        caret: { x: 50, y: 60, lineHeight: 18 },
        bounds: { width: 400, height: 500 },
        inset: { left: 10, top: -40 },
        container: { width: 400, height: 120 },
      }),
      { left: 50, width: 320, maxHeight: 240, placement: 'below', top: 84, bottom: null },
      '裁剪盒可以比包含块更大 / 更靠上（inset 为负）：横向按裁剪盒夹取，纵向按裁剪盒算空间',
    )
    assert.deepEqual(
      mentionInternals.uiMentionPlacementOf({
        caret: { x: 40, y: 300, lineHeight: 18 },
        bounds: { width: 400, height: 500 },
        inset: { left: 0, top: -200 },
        container: { width: 400, height: 400 },
      }),
      { left: 40, width: 320, maxHeight: 240, placement: 'above', top: null, bottom: 106 },
      '朝上的 bottom 从包含块底边算（与裁剪盒无关），底边仍钉在光标上一行',
    )
    assert.equal(
      mentionInternals.uiMentionPlacementOf({
        caret: { x: 0, y: 40, lineHeight: 18 },
        bounds: { width: 300, height: 200 },
        inset: { left: 20, top: 0 },
      }).left,
      28,
      '横向夹取按裁剪盒左边界 + 内边距（不是包含块的 0）',
    )
    const layered = mentionInternals.uiMentionLayerOf({ x: 120, y: 320, lineHeight: 18, bounds: { width: 640, height: 480 } })
    assert.equal(layered.place, 'above', 'uiMentionLayerOf：朝上')
    assert.deepEqual(Object.keys(layered.style).sort(), ['bottom', 'left', 'maxHeight', 'width'], '朝上钉 bottom，不给 top')
    const layeredBelow = mentionInternals.uiMentionLayerOf({ x: 120, y: 80, lineHeight: 18, bounds: { width: 640, height: 480 } })
    assert.deepEqual(Object.keys(layeredBelow.style).sort(), ['left', 'maxHeight', 'top', 'width'], '朝下钉 top，不给 bottom')
    const layeredNull = mentionInternals.uiMentionLayerOf(null)
    assert.equal(typeof layeredNull.style.width, 'number', '没有锚点也不炸（调用方自己决定要不要渲染）')
    assert.equal(typeof layeredNull.style.maxHeight, 'number')
    assert.equal(internals.uiMentionCaretOf(null, 0, '[data-vibe-ui-canvas]'), null, '没有节点 = 量不出锚点（探针 / 非浏览器）')
    assert.equal(internals.uiMentionCaretOf({}, 0, '[data-vibe-ui-canvas]'), null, '节点缺 closest / 矩形时同样返回 null，不抛')
    assert.equal(internals.uiMentionCaretOf({ getBoundingClientRect: () => ({}) }, 0, ''), null, '选择器为空时不量测')
    ok('浮层落位：裁剪盒（inset / container）参与夹取与限高；uiMentionLayerOf 朝上钉 bottom / 朝下钉 top；无 DOM 时返回 null')

    // ⑥ 视图：两处输入框只知道「在检索」并把键盘 / 输入交给 VM；菜单本体是画布根上的浮层。
    const promptUi = {
      selection: 'btn-new',
      selectedRow: { tag: 'button', className: '', vsId: 'btn-new' },
      promptOfSelection: '看 /',
      setPrompt: (text) => mentionCalls.push(['setPrompt', text]),
      save() {},
      mention: { field: 'prompt', id: '', kind: 'skill', query: '', start: 2, end: 3 },
      mentionOptions: [
        { id: 'project-ui', label: 'project-ui', hint: '维护页面' },
        { id: 'vibe-studio-plan', label: '计划模式', hint: '' },
      ],
      mentionIndex: 0,
      mentionInput: (field, id, text, caret, anchor) => mentionCalls.push(['mentionInput', field, id, text, caret, anchor]),
      mentionMove: (delta) => mentionCalls.push(['mentionMove', delta]),
      mentionClose: () => mentionCalls.push(['mentionClose']),
      applyMention: (at) => mentionCalls.push(['applyMention', at]),
    }
    let mentionNodes = renders2(mentionInternals.UiSelectionEditor({ ui: promptUi }))
    assert.equal(
      mentionNodes.some((node) => node.props?.['data-vibe-ui-mention'] !== undefined),
      false,
      '编辑器里不再排流内菜单（v0.64.0 会顶掉下面内容，v0.65.0 起浮层挂在画布根）',
    )
    const prevented = []
    const promptNode = mentionNodes.find((node) => node.props?.['data-vibe-ui-prompt'] !== undefined)
    promptNode.props.onKeyDown({ key: 'ArrowDown', preventDefault: () => prevented.push('down') })
    promptNode.props.onKeyDown({ key: 'Enter', preventDefault: () => prevented.push('enter') })
    promptNode.props.onKeyDown({ key: 'Escape', preventDefault: () => prevented.push('escape') })
    assert.deepEqual(mentionCalls, [['mentionMove', 1], ['applyMention', 0], ['mentionClose']], '↑↓ 移动 / Enter 插入 / Esc 关闭')
    assert.deepEqual(prevented, ['down', 'enter', 'escape'], '菜单吃掉这四个键（不落到输入框的换行 / 保存）')
    promptNode.props.onInput({ target: { value: '看 /pr' } })
    assert.deepEqual(
      mentionCalls.slice(-2),
      [['setPrompt', '看 /pr'], ['mentionInput', 'prompt', '', '看 /pr', 5, null]],
      '输入时把全文、光标与锚点（探针没有 DOM → null）一起报给 VM',
    )
    const swallowed = []
    const emptyKeyHandled = mentionInternals.uiMentionKeyOf(
      { key: 'Tab', preventDefault: () => swallowed.push('tab') },
      { kind: 'skill' },
      { index: 0, move: () => {}, apply: () => false, close: () => {} },
    )
    assert.equal(emptyKeyHandled, false, '没有候选时 Enter / Tab 不算被菜单处理')
    assert.deepEqual(swallowed, [], '没有候选时不吞 Tab（焦点能挪走）')
    assert.equal(mentionInternals.uiMentionAnchorOf(null, 0), null, '没有节点就没有锚点（浮层退回画布左上，不挡输入）')
    ok('选中元素编辑器：浮层不再占文档流，键盘 / 输入交给 VM；空候选不吞 Tab；量测失败不给锚点')

    // ⑥.2 浮层本身：画布根绝对定位、listbox、候选可点、空态与降级说明都在这一个组件里。
    const layerOf = (ui) => {
      const nodes = renders2(mentionInternals.UiMentionLayer({ ui }))
      return { nodes, layer: nodes.find((node) => node.props?.['data-vibe-ui-mention-layer'] !== undefined) }
    }
    const skillLayer = layerOf({
      ...promptUi,
      mentionAnchor: { x: 120, y: 80, lineHeight: 18, bounds: { width: 640, height: 480 } },
    })
    assert.ok(skillLayer.layer !== undefined, '有检索态时画布根渲染浮层')
    assert.equal(skillLayer.layer.props['data-vibe-ui-mention-layer'], 'below')
    assert.deepEqual(skillLayer.layer.props.style, { left: 120, top: 104, width: 320, maxHeight: 240 }, '浮层位置 / 宽度 / 限高都来自 model 的算式')
    const skillMenu = skillLayer.nodes.find((node) => node.props?.['data-vibe-ui-mention'] === 'skill')
    assert.ok(skillMenu !== undefined, '在 `/` 后面要弹出技能菜单')
    assert.equal(skillMenu.props.role, 'listbox')
    assert.deepEqual(
      skillLayer.nodes.filter((node) => node.props?.['data-vibe-ui-mention-option'] !== undefined).map((node) => node.props['data-vibe-ui-mention-option']),
      ['project-ui', 'vibe-studio-plan'],
      '候选按顺序渲染成可点行',
    )
    assert.equal(skillLayer.nodes.find((node) => node.props?.['data-vibe-ui-mention-option'] === 'project-ui').props['aria-selected'], 'true', '高亮项随 mentionIndex')
    skillLayer.nodes.find((node) => node.props?.['data-vibe-ui-mention-option'] === 'project-ui').props.onClick()
    assert.deepEqual(mentionCalls.slice(-1), [['applyMention', 0]], '点候选 → 同一个 applyMention（插入逻辑只在 VM）')
    const aboveLayer = layerOf({
      ...promptUi,
      mentionAnchor: { x: 120, y: 460, lineHeight: 18, bounds: { width: 640, height: 480 } },
    }).layer
    assert.equal(aboveLayer.props['data-vibe-ui-mention-layer'], 'above', '默认朝上（属性值给样式与探针共用）')
    assert.deepEqual(
      aboveLayer.props.style,
      { left: 120, bottom: 26, width: 320, maxHeight: 240 },
      '朝上用 bottom 钉住底边（内容比上限矮时也不留缝），不用 top',
    )
    const emptyPromptUi = {
      ...promptUi,
      mentionOptions: [],
      skillsError: '技能清单读取失败：`/` 检索暂时不可用。',
      mentionAnchor: { x: 120, y: 80, lineHeight: 18, bounds: { width: 640, height: 480 } },
    }
    const emptyLayer = layerOf(emptyPromptUi)
    assert.ok(emptyLayer.nodes.some((node) => node.props?.['data-vibe-ui-mention-empty'] !== undefined), '没有候选时给空态文案，不是空框')
    assert.ok(emptyLayer.nodes.some((node) => node.props?.['data-vibe-ui-mention-note'] !== undefined), '技能读面降级说明（skillsError）在 `/` 菜单里可见')
    const pageEmptyLayer = layerOf({ ...emptyPromptUi, mention: { ...promptUi.mention, kind: 'page' } })
    assert.equal(pageEmptyLayer.nodes.some((node) => node.props?.['data-vibe-ui-mention-note'] !== undefined), false, '`@` 菜单不显示技能读面错误（各管各的降级）')
    assert.equal(mentionInternals.UiMentionLayer({ ui: { ...promptUi, mention: null } }), null, '没有检索态时浮层不渲染')
    const mentionStyles = mentionInternals.SKETCHES_STYLES
    assert.ok(/\.vibe-ui-mention-layer\s*\{[^}]*position:\s*absolute/.test(mentionStyles), '浮层绝对定位：不进文档流、不顶掉输入框下面的内容')
    assert.ok(/\.vibe-ui-mention-layer\s*\{[^}]*z-index:\s*\d+/.test(mentionStyles), '浮层有层级（不被预览舱盖住）')
    assert.ok(!/\.vibe-ui-mention\s*\{[^}]*margin-top/.test(mentionStyles), '菜单本体不再留流内外边距（否则浮层会偏一行）')
    ok('检索浮层：画布根绝对定位（贴触发符号 / 上方翻转）、listbox + 高亮、空态与降级说明可读')

    const insertUi = {
      items: [{ id: 'a-2', kind: 'insert', parent: 'bar', index: 1, component: 'card', prompt: '@', status: 'open', createdAt: '' }],
      dangling: [],
      mention: { field: 'insert', id: 'a-2', kind: 'page', query: '', start: 0, end: 1 },
      mentionOptions: [{ id: 'dashboard', label: '看板', hint: 'dashboard' }],
      mentionIndex: 0,
      mentionInput: (...args) => mentionCalls.push(['mentionInput', ...args]),
      mentionMove: () => {},
      mentionClose: () => {},
      applyMention: (at) => mentionCalls.push(['applyMention', at]),
      setItemPrompt: (id, text) => mentionCalls.push(['setItemPrompt', id, text]),
      selectElement: () => {},
      markDone: () => {},
      reopenItem: () => {},
      removeItem: () => {},
    }
    const insertNodes = renders2(mentionInternals.UiAnnotationList({ ui: insertUi }))
    assert.equal(
      insertNodes.some((node) => node.props?.['data-vibe-ui-mention'] !== undefined),
      false,
      '占位输入框也不排流内菜单：两处输入框共用画布根那一个浮层',
    )
    const insertPrompt = insertNodes.find((node) => node.props?.['data-vibe-ui-annotation-prompt'] === 'a-2')
    insertPrompt.props.onInput({ target: { value: '@dash' } })
    assert.deepEqual(
      mentionCalls.slice(-2),
      [['setItemPrompt', 'a-2', '@dash'], ['mentionInput', 'insert', 'a-2', '@dash', 5, null]],
      '占位输入框同样把锚点报给 VM（探针没有 DOM → null）',
    )
    const pageLayer = layerOf({
      ...insertUi,
      mentionAnchor: { x: 40, y: 60, lineHeight: 18, bounds: { width: 640, height: 480 } },
    })
    assert.ok(pageLayer.nodes.some((node) => node.props?.['data-vibe-ui-mention'] === 'page'), '浮层按检索种类画页面菜单')
    pageLayer.nodes.find((node) => node.props?.['data-vibe-ui-mention-option'] === 'dashboard').props.onClick()
    assert.deepEqual(mentionCalls.slice(-1), [['applyMention', 0]], '占位输入框的候选同样走 applyMention')
    ok('占位输入框：`@` 列同级页面，浮层与选中动作和选中元素编辑器同一份')

    // ⑥ VM：技能来自 item 读面、页面来自清单；插入后提示词变成记号文本并关掉菜单。
    {
      const harness = createRuntime()
      const vmFactory = definition.factory(() => harness.runtime)
      const h3 = harness.runtime.createElement
      const mentionDoc = {
        page: { id: 'demo', title: '演示', html: goodHtml, digest: 'd1', updatedAt: '', invalid: null },
        annotations: {
          format: 'ui-html-annotations/v1',
          page: 'demo',
          baseHtmlDigest: 'd1',
          updatedAt: '',
          items: [{ id: 'a-1', kind: 'prompt', target: 'btn-new', prompt: '', status: 'open', createdAt: '' }],
        },
        annotationsDigest: 'ad',
        annotationsUpdatedAt: '',
        annotationsError: null,
        skills: [{ id: 'project-ui', name: 'project-ui', description: '维护页面', whenToUse: '' }],
        skillsError: '',
      }
      const urls = []
      const fetchImpl = async (url) => {
        urls.push(url)
        if (url.startsWith('/dsh-vibe-studio/sketches/item')) return { json: async () => ({ ok: true, value: mentionDoc }) }
        return {
          json: async () => ({
            ok: true,
            value: { pages: [{ id: 'demo', title: '演示' }, { id: 'other', title: '另一页' }] },
          }),
        }
      }
      let panel = null
      const MentionProbe = () => {
        panel = vmFactory.__internals.useUiPanel({ projectPath: '/tmp/p', fetchImpl })
        return null
      }
      const paint = async () => {
        await settle(harness, () => harness.render(h3(MentionProbe)))
      }
      await paint()
      panel.openPage('demo')
      await paint()
      assert.deepEqual(panel.skills.map((skill) => skill.id), ['project-ui'], '技能来自 item 读面（不多发一次请求）')
      assert.deepEqual(urls.filter((url) => url.startsWith('/dsh-vibe-studio/sketches/item')).length, 1)
      panel.selectElement('btn-new')
      await paint()
      // 与实机同序：输入事件先写提示词，再把全文 + 光标报给检索（VM 插入时读的是提示词本身的文本）。
      const mentionAnchor = { x: 18, y: 42, lineHeight: 18, bounds: { width: 600, height: 400 } }
      panel.setPrompt('看 /project')
      panel.mentionInput('prompt', '', '看 /project', 10, mentionAnchor)
      await paint()
      assert.deepEqual(panel.mentionOptions.map((option) => option.id), ['project-ui'])
      assert.deepEqual(panel.mentionAnchor, mentionAnchor, '锚点（光标 + 画布尺寸）跟着输入上报，浮层据此贴符号')
      panel.applyMention(0)
      await paint()
      assert.equal(panel.promptOfSelection, '看 /project-ui ', '插入后提示词 = 记号文本（旁注契约不变）')
      assert.equal(panel.mention, null, '插入后关掉菜单')
      assert.equal(panel.mentionAnchor, null, '菜单关掉后不留旧锚点（下次不会在错误位置闪一下）')
      panel.setPrompt('对照 @')
      panel.mentionInput('prompt', '', '对照 @', 4, null)
      await paint()
      assert.equal(panel.mentionAnchor, null, '量测失败（锚点 null）也不影响检索本身')
      assert.deepEqual(panel.mentionOptions.map((option) => option.id), ['other'], '`@` 只列同级其他页面')
      panel.applyMention(0)
      await paint()
      assert.equal(panel.promptOfSelection, '对照 @other ')
      assert.equal(panel.applyMention(0), false, '菜单关掉后再点候选不写盘')
      ok('标注 VM：`/` 列本项目技能、`@` 列同级其他页面；插入后提示词变成记号文本并关掉菜单')
    }
  }

  // 27.19 沉浸工作区 + 双运行时（R-98 / 提案 0097）：运行时归一 / 两套 CSP 与 sandbox / 工具集合 /
  //       状态条两态 / Esc 分层 / 铺满口径。
  {
    // 运行时归一：只认 'demo'，其余（缺省 / 坏值）按标注运行时 —— 老调用点不传参数就是现状。
    assert.equal(viewInternals.uiRuntimeOf('demo'), 'demo')
    assert.equal(viewInternals.uiRuntimeOf('annotate'), 'annotate')
    assert.equal(viewInternals.uiRuntimeOf(''), 'annotate')
    assert.equal(viewInternals.uiRuntimeOf('DEMO'), 'annotate', '大小写 / 坏值按标注运行时（不猜）')
    // 沙箱互斥：绝不叠加 allow-scripts + allow-same-origin（叠加 = 页面脚本能碰父窗口）。
    assert.equal(viewInternals.uiPreviewSandboxOf('demo'), 'allow-scripts')
    assert.equal(viewInternals.uiPreviewSandboxOf('annotate'), 'allow-same-origin')
    assert.equal(viewInternals.uiPreviewSandboxOf(undefined), 'allow-same-origin', '缺省 = 标注运行时')

    const scriptHtml = '<!doctype html><html><head><title>t</title></head><body><button data-vs-id="b">x</button>'
      + '<script>document.title="x"</script></body></html>'
    const demoHtml = viewInternals.uiPreviewHtmlOf(scriptHtml, 'demo')
    assert.ok(demoHtml.includes('<script>'), '演示运行时保留脚本（页面要真执行）')
    assert.ok(demoHtml.includes("script-src 'unsafe-inline'"), '演示 CSP 放行内联脚本')
    assert.ok(demoHtml.includes("connect-src 'none'"), '演示 CSP 禁联网')
    assert.ok(demoHtml.includes("form-action 'none'"), '演示 CSP 禁表单提交')
    assert.ok(demoHtml.includes("media-src 'none'"), '演示 CSP 不放音视频')
    assert.ok(!demoHtml.includes('unsafe-eval'), '演示 CSP 不给 eval（new Function 也跑不了）')
    const annotateHtml = viewInternals.uiPreviewHtmlOf(scriptHtml, 'annotate')
    assert.ok(!annotateHtml.includes('<script'), '标注运行时照旧剥离脚本')
    assert.ok(annotateHtml.includes("script-src 'none'"), '标注 CSP 仍禁脚本')
    const scriptProblem = viewInternals.uiPageProblemList(scriptHtml).find((problem) => problem.code === 'HAS_SCRIPT')
    assert.equal(scriptProblem.level, 'warning', 'HAS_SCRIPT 从错误降为提示（脚本只在演示态执行）')
    assert.ok(scriptProblem.message.includes('演示'), '提示要说清脚本只在演示态跑')

    // 铺满口径：沉浸页面视口 = 舱尺寸（真 reflow，不内接、不整体缩放）。
    assert.deepEqual(
      viewInternals.uiFrameOf({ mode: 'fill', boxWidth: 900, boxHeight: 500 }),
      { mode: 'fill', width: 900, height: 500, scale: 1, scaledWidth: 900, scaledHeight: 500 },
      '沉浸态页面框 = 舱（不按比例内接）',
    )

    // Esc 分层：一次只退一层；顺序 演示 → 工具 → 沉浸 → 交互 → 排版菜单 → 浮动框 → 聚焦。
    assert.equal(viewInternals.uiEscapeLayerOf({ immersive: true, runtime: 'demo' }), 'demo')
    assert.equal(viewInternals.uiEscapeLayerOf({ immersive: true, runtime: 'annotate', tool: 'tree' }), 'tool')
    assert.equal(viewInternals.uiEscapeLayerOf({ immersive: true, runtime: 'annotate', tool: 'select' }), 'immersive')
    assert.equal(viewInternals.uiEscapeLayerOf({ interactive: true }), 'interactive')
    assert.equal(viewInternals.uiEscapeLayerOf({ layoutMenu: true }), 'layoutMenu')
assert.equal(viewInternals.uiEscapeLayerOf({ size: true, layoutMenu: true }), 'size', '尺寸浮层在排版菜单之前收')
    assert.equal(viewInternals.uiEscapeLayerOf({ layoutMenu: true, notes: true }), 'layoutMenu', '排版菜单先收')
    assert.equal(viewInternals.uiEscapeLayerOf({ notes: true }), 'notes')
    assert.equal(viewInternals.uiEscapeLayerOf({ notes: true, quick: true }), 'notes', '说明抽屉在浮动标注框之前收')
    assert.equal(viewInternals.uiEscapeLayerOf({ quick: true }), 'quick')
    assert.equal(viewInternals.uiEscapeLayerOf({ focus: 'btn-new' }), 'focus')
    assert.equal(viewInternals.uiEscapeLayerOf({}), '', '没有可退的层就不拦 Esc')
    ok('双运行时：sandbox 互斥 / 两套 CSP / HAS_SCRIPT 降为提示 / 沉浸视口 = 舱 / Esc 分层顺序')

    // 工具条：按钮顺序 = 常量；当前工具高亮；分隔后的全屏 / 退出各自接线。
    const pickedTools = []
    let railExited = 0
    let fullscreenCalls = 0
    const railNodes = renders(viewInternals.UiImmersiveRail({
      tool: 'tree',
      onPick: (id) => pickedTools.push(id),
      onExit: () => { railExited += 1 },
      onFullscreen: () => { fullscreenCalls += 1 },
    }))
    const toolButtons = railNodes.filter((node) => node.props?.['data-vibe-ui-im-tool'] !== undefined)
    assert.deepEqual(
      toolButtons.map((node) => node.props['data-vibe-ui-im-tool']),
      viewInternals.UI_IMMERSIVE_TOOLS.map((entry) => entry.id),
      '工具条按钮集合与顺序只跟常量走',
    )
    assert.equal(toolButtons.find((node) => node.props['data-vibe-ui-im-tool'] === 'tree').props['data-active'], 'true')
    assert.equal(toolButtons.find((node) => node.props['data-vibe-ui-im-tool'] === 'annotate').props['data-active'], 'false')
    toolButtons[0].props.onClick()
    railNodes.find((node) => node.props?.['data-vibe-ui-im-exit'] !== undefined).props.onClick()
    railNodes.find((node) => node.props?.['data-vibe-ui-im-fullscreen'] !== undefined).props.onClick({ currentTarget: null })
    assert.deepEqual(pickedTools, ['select'], '点工具把 id 交给画布')
    assert.equal(railExited, 1, '工具条也有退出沉浸')
    assert.equal(fullscreenCalls, 1, '全屏动作按宿主能力探测调用')
    ok('沉浸工具条：六个工具 + 分隔后的全屏 / 退出；当前工具高亮；退出与全屏都接线')

    // 面板：一次只开一个；「选择」= 收起（不渲染，零像素）。
    assert.equal(renders(viewInternals.UiImmersivePanel({ ui: { counts: { count: 0, open: 0 } }, tool: 'select' })).length, 0,
      '选择工具不开面板')
    const treePanel = renders(viewInternals.UiImmersivePanel({
      ui: { counts: { count: 0, open: 0 }, selection: '', tree: { rows } },
      tool: 'tree',
      rows: [],
      onClose: () => {},
    }))
    assert.ok(treePanel.some((node) => node.props?.['data-vibe-ui-im-panel'] === 'tree'), '选「结构」→ 右侧面板画出元素树')
    assert.ok(treePanel.some((node) => node.props?.['data-vibe-ui-im-panel-close'] !== undefined), '面板可收起')
    ok('沉浸面板：一次一个工具 / 选择即收起 / 关闭按钮在头部')

    // 状态条两态：标注 = 待处理 + 保存 + 演示；演示 = 演示中 + 不联网 + 工具不可用 + 退出演示。
    let saveCalls = 0
    const statusUi = {
      pageTitle: '演示页',
      counts: { count: 2, open: 1 },
      dirty: true,
      saving: false,
      save: () => { saveCalls += 1 },
    }
    const annotateStatus = renders(viewInternals.UiImmersiveStatus({
      ui: statusUi,
      runtime: 'annotate',
      viewport: { width: 1280, height: 720, scale: 1 },
      onExit: () => {},
      onToggleDemo: () => {},
      onFullscreen: () => {},
    }))
    assert.equal(annotateStatus.find((node) => node.props?.['data-vibe-ui-im-viewport'] !== undefined).props['data-vibe-ui-im-viewport'], '1280x720')
    assert.equal(annotateStatus.find((node) => node.props?.['data-vibe-ui-im-count'] !== undefined).props['data-vibe-ui-im-count'], '1')
    assert.ok(annotateStatus.some((node) => node.props?.['data-vibe-ui-im-demo'] !== undefined), '标注态给「▶ 演示」入口')
    assert.equal(annotateStatus.find((node) => node.props?.['data-vibe-ui-im-save'] !== undefined).props.disabled, false)
    annotateStatus.find((node) => node.props?.['data-vibe-ui-im-save'] !== undefined).props.onClick()
    assert.equal(saveCalls, 1, '状态条里的保存走同一条保存动作')
    const demoStatus = renders(viewInternals.UiImmersiveStatus({
      ui: statusUi,
      runtime: 'demo',
      viewport: { width: 1280, height: 720, scale: 1 },
      onExit: () => {},
      onToggleDemo: () => {},
      onFullscreen: () => {},
    }))
    assert.ok(demoStatus.some((node) => node.props?.['data-vibe-ui-im-demo-badge'] !== undefined), '演示态常驻「演示中」徽标')
    assert.ok(demoStatus.some((node) => node.props?.['data-vibe-ui-im-demo-note'] !== undefined), '演示态常驻「不联网 · 功能模块为占位」')
    assert.ok(demoStatus.some((node) => node.props?.['data-vibe-ui-im-blocked'] !== undefined), '演示态说清工具不可用（顶部没有浮层）')
    assert.ok(demoStatus.some((node) => node.props?.['data-vibe-ui-im-demo-exit'] !== undefined), '演示态有「■ 退出演示」')
    assert.ok(demoStatus.every((node) => node.props?.['data-vibe-ui-im-save'] === undefined), '演示态不画保存（工具不可用）')
    ok('沉浸状态条：标注态（视口 / 待处理 / 保存 / 演示）/ 演示态（演示中 / 不联网 / 工具不可用 / 退出演示）')
  }

}

console.log('28. 错误码文案契约（A3 先行安全网，R-54 / 提案 0050）')
{
  // A1 把「码 → 用户文案」从 kernel 交还给能力后，这些提示必须原样保留（行为零变化）。
  const expected = {
    PLAN_STALE: '预览后发生变化',
    TARGET_EXISTS: '已存在且非空',
    NOT_A_PROJECT: '不是目录',
    TEMPLATE_NOT_FOUND: '模板缺失',
    PLAN_UNAVAILABLE: '无法生成补齐计划',
    TASK_REVISION_CONFLICT: '已被修改',
    STORE_STALE: '已自动刷新',
    STORE_UNAVAILABLE: '任务库',
    TASK_PROJECT_REQUIRED: '关联项目',
    TASK_PROJECT_UNAVAILABLE: '项目目录',
    TASK_ALREADY_RUNNING: '已有',
  }
  for (const [code, needle] of Object.entries(expected)) {
    const hint = internals.errorHintOf({ code })
    assert.ok(hint.includes(needle), code + ' 的用户提示应包含「' + needle + '」，实际：' + hint)
  }
  ok('能力错误码 → 稳定用户提示（解耦前后必须一致）')

  // A3（R-54）：跨半身同值断言 —— client 能力自述的提示码集必须与 host 能力自述的状态码集对得上，
  // 且任何能力码都不许再出现在 kernel 通用表里。加码只改一侧 → 这里直接红。
  const snapshot = internals.errorHintsSnapshot()
  assert.deepEqual(Object.keys(snapshot).sort(), ['projects', 'remote', 'sketches', 'skills', 'sync', 'tasks'], '能力提示表按能力分组注册')
  // client 独有的合成码（host 不产出）：目标目录无法生成补齐计划时由 ViewModel 造。
  const CLIENT_ONLY_PROJECT_CODES = ['PLAN_UNAVAILABLE']
  // host 有状态码、但不需要专门用户提示（走通用兜底）的项目码。
  const PROJECT_CODES_WITHOUT_HINT = ['TEMPLATE_INVALID', 'MANIFEST_INVALID', 'MANIFEST_UNREADABLE']
  const clientProjectCodes = Object.keys(snapshot.projects).filter((code) => !CLIENT_ONLY_PROJECT_CODES.includes(code)).sort()
  const hostProjectCodes = Object.keys(PROJECT_ERROR_STATUS).filter((code) => !PROJECT_CODES_WITHOUT_HINT.includes(code)).sort()
  assert.deepEqual(clientProjectCodes, hostProjectCodes, 'projects 的 client 提示码集 == host 状态码集（除白名单）')
  assert.deepEqual(Object.keys(snapshot.tasks).sort(), Object.keys(TASK_ERROR_STATUS).sort(), 'tasks 的 client 提示码集 == host 状态码集')
  assert.deepEqual(Object.keys(snapshot.sketches).sort(), Object.keys(SKETCH_ERROR_STATUS).sort(), 'sketches 的 client 提示码集 == host 状态码集')
  assert.deepEqual(Object.keys(snapshot.remote).sort(), Object.keys(REMOTE_ERROR_STATUS).sort(), 'remote 的 client 提示码集 == host 状态码集（R-25）')
  assert.deepEqual(Object.keys(snapshot.skills).sort(), Object.keys(SKILL_ERROR_STATUS).sort(), 'skills 的 client 提示码集 == host 状态码集（R-107）')
  assert.deepEqual(Object.keys(snapshot.sync).sort(), Object.keys(SYNC_ERROR_STATUS).sort(), 'sync 的 client 提示码集 == host 状态码集（R-115）')
  const capabilityCodes = [...Object.keys(snapshot.projects), ...Object.keys(snapshot.tasks), ...Object.keys(snapshot.sketches), ...Object.keys(snapshot.remote), ...Object.keys(snapshot.skills), ...Object.keys(snapshot.sync)].filter((code) => !CLIENT_ONLY_PROJECT_CODES.includes(code))
  for (const code of capabilityCodes) {
    assert.equal(GENERIC_STATUS_BY_CODE[code], undefined, code + ' 属能力词表，不应留在 kernel 通用表')
  }
  ok('跨半身同值断言：能力码只在能力自述表里，client 提示码集与 host 状态码集对齐（A3）')

  // 28.5 跨半身枚举同值（v0.106.0 / 0112 批次 4）：两侧各有一份字面量，谁都可能只改一边。
  // 与 A3 的区别：A3 比的是「码集」，这里比的是**取值 + 顺序**——视图直接按数组顺序铺列 / 排序。
  assert.deepEqual(HOST_STATUS_GROUPS, internals.TASK_STATUS_GROUPS, '任务状态组：host STATUS_GROUPS 与 client TASK_STATUS_GROUPS 必须同序同值（漂移 = 看板少一列 / 待办归错组）')
  assert.deepEqual(HOST_PRIORITIES, internals.TASK_PRIORITIES, '优先级：host PRIORITIES 与 client TASK_PRIORITIES 必须同序同值（漂移 = 下拉少一项 / 排序错位）')
  assert.deepEqual(HOST_WORKBENCH_GROUPS, internals.WORKBENCH_GROUPS, '工作台状态组：host WORKBENCH_GROUPS 与 client WORKBENCH_GROUPS 必须同序同值（漂移 = 主页少一组待办）')
  ok('跨半身枚举同值：状态组 / 优先级 / 工作台状态的取值与顺序两侧一致')
}

console.log('29. 字号基线：稿子 vibe-studio-workbench 的四档字号（标注 a-4）')
{
  // 设计稿与实机对齐同一条基线：caption 11 / body 13 / title 15 / display 20。
  // 稿子（.vibe-studio/sketch/vibe-studio-workbench.html）按这四档画，实机 kernel 主题块跟着归位；
  // 谁把 meta 写回 12px、小节标题写回 14px → 这节直接红。
  const ruleOf = (css, selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const match = String(css).match(new RegExp(escaped + ' \\{([^}]*)\\}'))
    return match === null ? '' : match[1]
  }
  const meta = ruleOf(internals.BASE_STYLES, '.vibe-meta')
  assert.ok(meta.includes('font-size: 11px'), 'meta 行回 caption 档 11px，实际：' + meta.trim())
  assert.ok(meta.includes('line-height: 16px'), 'meta 行行高 16px，实际：' + meta.trim())
  const sectionTitle = ruleOf(internals.BASE_STYLES, '.vibe-section-title')
  assert.ok(sectionTitle.includes('font-size: 15px'), '小节标题回 title 档 15px，实际：' + sectionTitle.trim())
  const fieldHint = ruleOf(internals.BASE_STYLES, '.vibe-field-hint')
  assert.ok(fieldHint.includes('font-size: 11px'), '空态 / 提示文案回 caption 档 11px，实际：' + fieldHint.trim())
  // 稿子设计宽度 1280 只放宽工作台这一页，其他 .vibe-page（设置 / 任务 / 创建）仍是 960。
  const wbPage = ruleOf(internals.PROJECTS_STYLES, '.vibe-page.vibe-wb')
  assert.ok(wbPage.includes('max-width: 1280px'), '工作台页宽 1280px（其他页不动），实际：' + wbPage.trim())
  assert.ok(internals.BASE_STYLES.includes('font-size: 13px'), '正文档 13px 仍在（根块 / 按钮）')
  const wbRow = ruleOf(internals.PROJECTS_STYLES, '.vibe-wb-row')
  assert.ok(wbRow.includes('font-size: 13px'), '待办 / 项目行钉住 13px（行标题靠继承，a-4），实际：' + wbRow.trim())
  assert.ok(wbRow.includes('line-height: 20px'), '待办 / 项目行行高 20px，实际：' + wbRow.trim())
  ok('字号基线：meta 11/16 · 小节标题 15 · 提示 11/16 · 工作台页宽 1280')
}

console.log('30. 工作台待办行单行显示（v0.62.1：待办列 440 / 不折行 / 标题与项目名省略 / 窄面板堆叠）')
{
  // 用户反馈「每一个待办都只显示一行，不要第二行」：400px 待办列里 .vibe-wb-row 与
  // .vibe-wb-row-main 两层 flex-wrap 各折一行，同一个列表里能同时看到
  // 「标题+项目名 / 按钮」和「标题 / 项目名+按钮」两种折法。下面锁修法的四条 CSS 事实。
  const ruleOf = (css, selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const match = String(css).match(new RegExp(escaped + ' \\{([^}]*)\\}'))
    return match === null ? '' : match[1]
  }
  const styles = internals.PROJECTS_STYLES
  const todoRow = ruleOf(styles, '.vibe-wb-row--todo')
  assert.ok(todoRow.includes('flex-wrap: nowrap'), '待办行不折行，实际：' + todoRow.trim())
  const rowMain = ruleOf(styles, '.vibe-wb-row-main')
  assert.ok(rowMain.includes('flex-wrap: nowrap'), '标题区（标题 + 项目名）不折行，实际：' + rowMain.trim())
  const todoAction = ruleOf(styles, '.vibe-wb-row--todo > .vibe-btn')
  assert.ok(todoAction.includes('flex: 0 0 auto'), '快动作按钮不收缩（空间不够让文字去省略），实际：' + todoAction.trim())
  const rowProject = ruleOf(styles, '.vibe-wb-row-project')
  assert.ok(rowProject.includes('text-overflow: ellipsis'), '项目名过长省略，实际：' + rowProject.trim())
  assert.ok(rowProject.includes('min-width: 0'), '项目名可被压缩（min-width: 0），实际：' + rowProject.trim())
  ok('待办行：行与标题区两层都不折行 + 按钮不收缩 + 项目名可收缩省略')

  const main = ruleOf(styles, '.vibe-wb-main')
  assert.ok(main.includes('440px'), '待办列 400 → 440（用户「稍微加宽」），实际：' + main.trim())
  const wbPageRule = ruleOf(styles, '.vibe-page.vibe-wb')
  assert.ok(wbPageRule.includes('container-type: inline-size'), '工作台页是尺寸容器（否则窄面板触发不了堆叠），实际：' + wbPageRule.trim())
  const stacked = String(styles).match(/@container \(max-width: 900px\) \{([\s\S]*?)\n\s*\}/)
  assert.ok(stacked !== null, '面板断点用 @container（@media 量的是窗口，面板变窄不会触发）')
  assert.ok(stacked[1].includes('grid-template-areas: "todos" "rail"'), '窄面板堆叠：待办在上、会话 / 项目在下，实际：' + String(stacked[1]).trim())
  ok('待办列 440 + 面板窄于 900 自动堆叠（按页面自身宽度，不按窗口）')

  // 提示条是 position: fixed；尺寸容器带 contain: layout，会把 fixed 改成相对页卡定位。
  // 所以它必须住在页容器外——这里先点一次快动作让提示出现，再锁「在页容器外 + 没被删掉」。
  const { harness, view, h } = harnessFor()
  const wbProps = {
    workbench: {
      state: {
        data: {
          parent: '/tmp/vibe-projects',
          projects: [],
          warnings: [],
          todos: {
            backlog: [{ taskId: 't1', title: '补齐空态文案', revision: 1, statusGroup: 'backlog', projectName: '演示插件' }],
            review: [],
            ready: [],
            in_progress: [],
            done: [],
            cancelled: [],
          },
          counts: { backlog: 1, review: 0, ready: 0, in_progress: 0, done: 0, cancelled: 0 },
          hidden: { backlog: 0, review: 0, ready: 0 },
          sessions: [],
          sessionsHidden: 0,
          sessionsError: '',
          todosError: '',
        },
        phase: 'ready',
        error: null,
      },
      reload: async () => {},
    },
    notice: '',
    onNew() {},
    onOpenProject() {},
    onOpenSession() {},
    onOpenTasks() {},
    onNewTask() {},
    onOpenTaskDetail() {},
    onMoveTodo: async () => {},
    onHandoffTodo: async () => {},
  }
  const renderFn = () => harness.render(h(view.__internals.WorkbenchPanel, wbProps))
  const findNode = (node, hit) => {
    if (node === null || node === undefined) return null
    if (Array.isArray(node)) {
      for (const item of node) {
        const found = findNode(item, hit)
        if (found !== null) return found
      }
      return null
    }
    if (typeof node !== 'object') return null
    if (hit(node)) return node
    return findNode(node.children, hit)
  }
  const initial = flatten(await settle(harness, renderFn))
  const moveButton = initial.find((node) => node.props !== undefined && node.props['data-vibe-wb-todo-action'] === 'backlog')
  assert.ok(moveButton !== undefined, '待办行仍有快动作按钮')
  await moveButton.props.onClick()
  const afterAction = flatten(await settle(harness, renderFn))
  const pages = afterAction.find((node) => typeof node.props?.className === 'string' &&
    node.props.className.split(' ').includes('vibe-page') && node.props.className.split(' ').includes('vibe-wb'))
  assert.ok(pages !== undefined, '工作台页容器（.vibe-page.vibe-wb）仍存在')
  const toast = afterAction.find((node) => node.props?.['data-vibe-wb-notice'] !== undefined)
  assert.ok(toast !== undefined, '快动作后有瞬时提示')
  const toastInsidePage = findNode(pages.children, (node) => node.props?.['data-vibe-wb-notice'] !== undefined)
  assert.equal(toastInsidePage, null, '提示条不在尺寸容器里（contain: layout 会让 fixed 落到底部而不是视口底部）')
  ok('瞬时提示挪到页容器外：fixed 定位不被 contain: layout 改变')
}

console.log('31. `/` 检索菜单的预选与定位（v0.69.0 / R-82）')
{
  // 用户反馈三条：触发太宽、菜单不贴 `/`、预选看不出选中。触发与落位在上面 27.18 / 11.8 断言，
  // 这里锁「样式面」的最后两条：预选一眼可辨（品牌色底 + 左侧指示条），任务正文只留定位壳，
  // 没有锚点时靠 data-vibe-task-mention-place="none" 退回「输入框下方整宽」。
  const ruleOf = (css, selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const match = String(css).match(new RegExp(escaped + ' \\{([^}]*)\\}'))
    return match === null ? '' : match[1]
  }
  const active = ruleOf(internals.BASE_STYLES, ".vibe-ui-mention-option[data-active='true']")
  assert.ok(active.includes('color-mix'), '预选行给品牌色混色底（不再只换 bg-layer-3，深色主题里看不出来），实际：' + active.trim())
  assert.ok(active.includes('var(--vibe-accent)'), '预选配色走主题令牌（不写死颜色），实际：' + active.trim())
  assert.ok(active.includes('box-shadow') && active.includes('inset'), '预选行带左侧指示条（inset 阴影），实际：' + active.trim())
  const shell = ruleOf(internals.TASKS_STYLES, '.vibe-task-mention')
  assert.equal(shell.includes('top:'), false, '定位壳不再钉死 top（位置由 kernel 量测后写内联样式），实际：' + shell.trim())
  assert.ok(shell.includes('position: absolute'), '仍是绝对定位（不占文档流、不顶动表单）')
  const fallback = ruleOf(internals.TASKS_STYLES, ".vibe-task-mention[data-vibe-task-mention-place='none']")
  assert.ok(fallback.includes('top: calc(100% + 4px)'), '量不到锚点时退回输入框下方，实际：' + fallback.trim())
  assert.ok(fallback.includes('left: 0') && fallback.includes('right: 0'), '兜底分支仍是整宽展开')
  assert.ok(internals.TASKS_STYLES.includes(".vibe-task-mention[data-vibe-task-mention-place='none']"), '兜底分支挂在属性上（有锚点时不吃这些规则）')
  ok('菜单预选：品牌色底 + 左侧指示条；任务正文只留定位壳，量不到锚点时按属性退回输入框下方')
}

console.log('32. 合并工作树只做合并，成功后按钮才变「跳转会话」（R-84）')
{
  const originalFetch = globalThis.fetch
  const TASK_LIST_URL = '/dsh-vibe-studio/tasks'
  const TASK_ITEM = '/dsh-vibe-studio/tasks/item'
  const TASK_MERGE = '/dsh-vibe-studio/tasks/operations/merge'
  const worktreeOf = () => ({
    path: '/tmp/vibe-projects/demo/.agents/worktrees/vibe-task/abc12345',
    branch: 'vibe-task/abc12345',
    baseCommit: 'b'.repeat(40),
    repositoryRoot: '/tmp/vibe-projects/demo',
  })
  const taskOf = (patch) => ({
    id: 't_m',
    title: '待合并任务',
    body: '',
    statusGroup: 'review',
    priority: 'none',
    labels: [],
    projectPath: '/tmp/vibe-projects/demo',
    revision: 1,
    deletedAt: null,
    sessionIds: ['s-work'],
    createdAt: '2026-11-14T09:00:00.000Z',
    updatedAt: '2026-11-14T09:00:00.000Z',
    ...(patch ?? {}),
  })
  const pendingTaskOf = () => taskOf({ worktree: worktreeOf(), mergeStatus: 'none' })
  const mergedTaskOf = (patch) => taskOf({
    worktree: worktreeOf(),
    mergeStatus: 'merged',
    mergeCommit: 'c'.repeat(40),
    mergedAt: '2026-11-14T10:00:00.000Z',
    revision: 2,
    ...(patch ?? {}),
  })
  /** 装一份假 host：list / item 给 before，merge 回 merged；都记录请求。 */
  const installFetch = (before, after) => {
    const requests = []
    globalThis.fetch = async (url, init) => {
      const target = String(url)
      const body = init !== undefined && init !== null && typeof init.body === 'string' ? JSON.parse(init.body) : null
      requests.push({ url: target, body })
      if (target === TASK_LIST_URL) {
        return responseOf({
          tasks: [before],
          updatedAt: '2026-11-14T10:00:00.000Z',
          warning: '',
          dispatch: { enabled: true, paused: false, running: 0, limit: 3 },
        })
      }
      if (target.startsWith(TASK_ITEM + '?')) return responseOf({ task: before, activity: [] })
      if (target === TASK_MERGE) {
        return responseOf({
          task: after,
          check: {
            ok: true,
            code: '',
            message: '',
            conflictFiles: [],
            targetBranch: 'main',
            targetCommit: 'a'.repeat(40),
            taskCommit: 'b'.repeat(40),
          },
          integrate: { attempted: false, ok: null, exitCode: null, tail: '', durationMs: 0 },
        })
      }
      throw new Error('未预期的请求：' + target)
    }
    return requests
  }
  const detailProps = (openSession) => ({
    taskId: 't_m',
    revision: 1,
    statusGroup: 'review',
    title: '待合并任务',
    projects: [{ path: '/tmp/vibe-projects/demo', displayName: '演示插件' }],
    pollIntervalMs: 0,
    onClose: () => {},
    ...(openSession === undefined ? {} : { openSession }),
  })
  const mountOf = (harness, h, view, props) => () => flatten(harness.render(h(view.__internals.TaskDetailPanel, props)))
  const buttonOf = (nodes, attr) => nodes.find((node) => node.props !== undefined && typeof node.props[attr] === 'string')

  // A) 合并按钮只合并：点它发 POST merge，不打开任何会话；成功后同一位置换成「跳转会话」。
  {
    const requests = installFetch(pendingTaskOf(), mergedTaskOf())
    const { harness, h, view } = harnessFor()
    const opened = []
    const mount = mountOf(harness, h, view, detailProps((sessionId) => { opened.push(sessionId) }))
    let nodes = await settle(harness, mount)
    const mergeBtn = buttonOf(nodes, 'data-vibe-task-merge')
    assert.ok(mergeBtn !== undefined, '未合并的任务应给「合并到当前分支」')
    assert.equal(textOf(flatten(mergeBtn.children)), '合并到当前分支', '主按钮文案还是合并')
    assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task-open-merged-session'] !== undefined), false,
      '还没合并时不该有「跳转会话」')
    mergeBtn.props.onClick()
    nodes = await settle(harness, mount)
    const mergeCall = requests.find((request) => request.url === TASK_MERGE)
    assert.ok(mergeCall !== undefined, '点「合并到当前分支」应发 POST merge')
    assert.equal(mergeCall.body.id, 't_m')
    assert.deepEqual(opened, [], '合并这一下不打开会话（R-84：不再合并完就跳走）')
    const jumpBtn = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-open-merged-session'] === 's-work')
    assert.ok(jumpBtn !== undefined, '合并成功后应出现「跳转会话」')
    assert.equal(textOf(flatten(jumpBtn.children)), '跳转会话', '第二次点的按钮文案是「跳转会话」')
    assert.equal(jumpBtn.props.disabled, false, '宿主提供会话服务时按钮可点')
    assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task-merge'] !== undefined), false,
      '合并完成后「合并」主按钮退场（不会重复合并）')
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task-reclaim'] !== undefined),
      '合并后仍保留「回收工作树 / 分支」')
    jumpBtn.props.onClick()
    nodes = await settle(harness, mount)
    assert.deepEqual(opened, ['s-work'], '第二次点才打开这条任务的会话（取最近一次派单会话）')
    ok('第一次点只合并（POST merge、不跳会话）；成功后按钮变「跳转会话」，第二次点才 openSession')
  }

  // B) 合并完成但没有会话 id → 不给「跳转会话」（不渲染死按钮），回收照旧。
  {
    installFetch(mergedTaskOf({ sessionIds: [] }), mergedTaskOf({ sessionIds: [] }))
    const { harness, h, view } = harnessFor()
    const mount = mountOf(harness, h, view, detailProps(() => {}))
    const nodes = await settle(harness, mount)
    assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task-open-merged-session'] !== undefined), false,
      '没有会话 id 时不渲染「跳转会话」')
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task-reclaim'] !== undefined), '回收按钮仍在')
    ok('合并后任务没有会话 id：不渲染「跳转会话」，只留回收')
  }

  // C) 宿主没有会话服务 → 「跳转会话」禁用并说明（与其他会话按钮同口径）。
  {
    installFetch(mergedTaskOf(), mergedTaskOf())
    const { harness, h, view } = harnessFor()
    const mount = mountOf(harness, h, view, detailProps(undefined))
    const nodes = await settle(harness, mount)
    const jumpBtn = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-open-merged-session'] === 's-work')
    assert.ok(jumpBtn !== undefined, '没有会话服务时按钮仍在（说明为什么点不了）')
    assert.equal(jumpBtn.props.disabled, true, '没有会话服务时禁用')
    assert.equal(jumpBtn.props.onClick, undefined, '禁用时不给回调')
    assert.ok(String(jumpBtn.props.title).includes('会话服务'), '标题说明宿主机没有会话服务，实际：' + jumpBtn.props.title)
    ok('宿主没有会话服务：「跳转会话」禁用并说明原因')
  }

  globalThis.fetch = originalFetch
}

console.log('')
console.log('33. 项目卡拖到待办创建任务（R-85 / 提案 0081）')
{
  const originalFetch = globalThis.fetch
  const TASK_LIST_URL = '/dsh-vibe-studio/tasks'
  const TASK_CREATE_URL = '/dsh-vibe-studio/tasks/operations/create'
  // MIME 字面量钉在这里：源（项目行）与落点（待办块）漂移就红。
  const DRAG_MIME = 'application/x-vibe-studio-project'
  const PROJECT_PATH = '/tmp/vibe-projects/demo'
  const PROJECT_NAME = '演示插件'
  const OTHER_PATH = '/tmp/vibe-projects/notes'
  workbenchFixture = () => ({
    parent: '/tmp/vibe-projects',
    projects: [
      { id: 'demo', path: PROJECT_PATH, dirName: 'demo', displayName: PROJECT_NAME, template: 'dsh-plugin', state: 'ready', recent: true },
      { id: 'notes', path: OTHER_PATH, dirName: 'notes', displayName: '素材整理', template: '', state: 'ready', recent: false },
    ],
    templates: [],
    skills: [],
    todos: {
      backlog: [{
        id: 'task:t1', kind: 'task', taskId: 't1', title: '补齐空态文案', statusGroup: 'backlog', revision: 1,
        projectPath: PROJECT_PATH, projectName: PROJECT_NAME, updatedAt: '2026-11-16T09:00:00.000Z',
      }],
      review: [],
      ready: [],
      in_progress: [],
      done: [],
      cancelled: [],
    },
    counts: { backlog: 1, review: 0, ready: 0, in_progress: 0, done: 0, cancelled: 0 },
    sessions: [],
    warnings: [],
  })
  const installFetch = () => {
    const requests = []
    globalThis.fetch = async (url, init) => {
      const target = String(url)
      const body = init !== undefined && init !== null && typeof init.body === 'string' ? JSON.parse(init.body) : null
      requests.push({ url: target, body })
      if (target === TASK_LIST_URL) {
        return responseOf({
          tasks: [],
          updatedAt: '2026-11-16T10:00:00.000Z',
          warning: '',
          dispatch: { enabled: true, paused: false, running: 0, limit: 3 },
        })
      }
      if (target === TASK_CREATE_URL) {
        return responseOf({
          task: {
            id: 't9', title: body.title, body: body.body, statusGroup: body.statusGroup,
            priority: body.priority, labels: body.labels, projectPath: body.projectPath ?? null, revision: 1, deletedAt: null,
          },
          created: true,
        })
      }
      throw new Error('未预期的请求：' + target)
    }
    return requests
  }
  const transferOf = () => ({
    data: {},
    dropEffect: 'none',
    effectAllowed: 'none',
    setData(type, value) { this.data[type] = value },
  })
  const rowOf = (nodes) => nodes.find((node) => node.props !== undefined && node.props['data-vibe-wb-project'] === PROJECT_PATH)
  const todosOf = (nodes) => nodes.find((node) => node.props !== undefined && node.props['data-vibe-wb-todos'] !== undefined)
  const zoneOf = (nodes) => nodes.find((node) => node.props !== undefined && node.props['data-vibe-wb-dropzone'] !== undefined)
  const hasOverlay = (nodes) => nodes.some((node) => node.props !== undefined && node.props['data-vibe-overlay'] === 'task-create')

  // A) 拖动源 + 拖动态：板内容退场（A1 替换），投放区写明将关联的项目；拖动本身零请求。
  {
    const requests = installFetch()
    const { harness, renderFn } = harnessFor()
    let nodes = flatten(await settle(harness, renderFn))
    assert.equal(rowOf(nodes).props.draggable, true, '「全部项目」的行可拖')
    assert.equal(rowOf(nodes).props['data-dragging'], 'false', '没在拖动时行不是拖动态')
    const transfer = transferOf()
    rowOf(nodes).props.onDragStart({ dataTransfer: transfer })
    nodes = flatten(await settle(harness, renderFn))
    assert.equal(transfer.data[DRAG_MIME], PROJECT_PATH, '起拖把项目路径写进自定义 MIME')
    assert.equal(transfer.effectAllowed, 'copy', '起拖声明 copy 语义（不是移动项目）')
    assert.equal(rowOf(nodes).props['data-dragging'], 'true', '拖动中的行标拖动态')
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-wb-dragging'] !== undefined), '拖动中的行有「拖动中」徽标')
    assert.ok(zoneOf(nodes) !== undefined, '拖动期间待办块渲染投放区')
    assert.equal(zoneOf(nodes).props['data-vibe-wb-dropzone'], 'ready', '指针还没进待办区 = ready')
    assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-wb-group'] !== undefined), false, '拖动期间板内容退场（A1 替换）')
    const zoneText = textOf(flatten(zoneOf(nodes).children))
    assert.ok(zoneText.includes('拖到这里创建新待办'), '投放区主文案，实际：' + zoneText)
    assert.ok(zoneText.includes(PROJECT_NAME), '投放区写明将关联的项目名，实际：' + zoneText)
    assert.ok(zoneText.includes('Esc'), '投放区说明取消方式，实际：' + zoneText)
    assert.equal(nodes.find((node) => node.props !== undefined && node.props['data-vibe-wb-new-task'] !== undefined).props.disabled, true, '拖动中块头「＋ 新建任务」禁用')
    assert.equal(requests.length, 0, '拖动本身零请求（INV-5）')
    ok('拖动态：项目行可拖 + 待办板换成居中投放区（写明项目名与取消方式），零请求')
  }

  // B) 高亮 → 落点：松手打开同一个新建弹层，项目预选 + 来源说明；改选别的项目后说明收起。
  {
    const requests = installFetch()
    const { harness, renderFn } = harnessFor()
    let nodes = flatten(await settle(harness, renderFn))
    const transfer = transferOf()
    rowOf(nodes).props.onDragStart({ dataTransfer: transfer })
    nodes = flatten(await settle(harness, renderFn))
    assert.equal(todosOf(nodes).props['data-vibe-wb-drop'], 'ready', '拖动中待办块是 ready 落点')
    let prevented = 0
    todosOf(nodes).props.onDragOver({ dataTransfer: transfer, preventDefault() { prevented += 1 } })
    nodes = flatten(await settle(harness, renderFn))
    assert.equal(prevented, 1, '待办块接受项目拖动（preventDefault）')
    assert.equal(todosOf(nodes).props['data-vibe-wb-drop'], 'over', '指针进入待办区 = over')
    assert.equal(zoneOf(nodes).props['data-vibe-wb-dropzone'], 'over', '投放区跟着变成高亮态')
    assert.equal(transfer.dropEffect, 'copy', '落点声明 copy 光标')
    todosOf(nodes).props.onDragLeave({ currentTarget: { contains: () => false }, relatedTarget: null })
    nodes = flatten(await settle(harness, renderFn))
    assert.equal(todosOf(nodes).props['data-vibe-wb-drop'], 'ready', '指针离开待办区 → 回到 ready')

    todosOf(nodes).props.onDrop({ dataTransfer: transfer, preventDefault() {} })
    nodes = flatten(await settle(harness, renderFn))
    assert.ok(hasOverlay(nodes), '松手在待办区 = 打开新建任务弹层')
    assert.equal(zoneOf(nodes), undefined, '弹层打开后拖动态收起')
    const projectField = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-field'] === 'project')
    assert.equal(projectField.props.value, PROJECT_PATH, '项目字段预选为被拖的项目')
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task-project-seeded'] !== undefined), '项目字段下写明来源')
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task-seeded'] !== undefined), '标题旁有「来自项目卡拖动」徽标')
    assert.ok(overlayTextOf(nodes, 'task-create').includes('已按拖动自动关联'), '来源说明是给人话看的，不是只有属性')
    const statusField = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-field'] === 'status')
    assert.equal(statusField.props.value, 'backlog', '落点固定进「待办」组（不按分组预设状态）')
    projectField.props.onChange({ target: { value: OTHER_PATH } })
    nodes = flatten(await settle(harness, renderFn))
    assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task-project-seeded'] !== undefined), false, '改选别的项目后来源说明收起')
    assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task-seeded'] !== undefined), false, '改选别的项目后徽标也收起')
    assert.equal(requests.find((request) => request.url === TASK_CREATE_URL), undefined, '打开弹层 / 改字段都不发创建请求')
    ok('落点：松手打开同一个新建弹层（项目已预选 + 来源说明 + 固定进待办组），改选项目后说明收起、零写请求')
  }

  // C) 取消：dragend（= 松手在别处 / 拖回原处）与 Esc；都不弹层、不写盘，板内容原样回来。
  {
    const requests = installFetch()
    const { harness, renderFn } = harnessFor()
    let nodes = flatten(await settle(harness, renderFn))
    rowOf(nodes).props.onDragStart({ dataTransfer: transferOf() })
    nodes = flatten(await settle(harness, renderFn))
    assert.ok(zoneOf(nodes) !== undefined, '先进入拖动态')
    rowOf(nodes).props.onDragEnd()
    nodes = flatten(await settle(harness, renderFn))
    assert.equal(zoneOf(nodes), undefined, 'dragend 收起投放区')
    assert.equal(hasOverlay(nodes), false, 'dragend 不弹层（松手在别处 = 取消）')
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-wb-group'] !== undefined), '取消后板内容原样回来')
    assert.equal(requests.length, 0, '取消路径零请求')

    // Esc：实现只在拖动期间挂 keydown，探针给一个只记监听器的假 document 才断言得到。
    const originalDocument = globalThis.document
    const listeners = new Map()
    globalThis.document = {
      hidden: false,
      addEventListener(type, handler) { listeners.set(type, handler) },
      removeEventListener(type, handler) { if (listeners.get(type) === handler) listeners.delete(type) },
    }
    try {
      rowOf(nodes).props.onDragStart({ dataTransfer: transferOf() })
      nodes = flatten(await settle(harness, renderFn))
      assert.ok(zoneOf(nodes) !== undefined, '再进入拖动态')
      const onKey = listeners.get('keydown')
      assert.equal(typeof onKey, 'function', '拖动期间挂 Esc 监听')
      onKey({ key: 'Escape' })
      nodes = flatten(await settle(harness, renderFn))
      assert.equal(zoneOf(nodes), undefined, 'Esc 取消拖动态')
      assert.equal(hasOverlay(nodes), false, 'Esc 不弹层')
      assert.equal(requests.length, 0, 'Esc 取消零请求')
      // 这套假 hook 运行器只在 unmount 时跑 cleanup（真 React 在依赖变化时也跑），
      // 所以「监听会摘掉、不常驻」按卸载验：cleanup 必须真的 removeEventListener。
      harness.unmount()
      assert.equal(listeners.has('keydown'), false, '拖动结束后把 Esc 监听摘掉（不常驻）')
    } finally {
      if (originalDocument === undefined) delete globalThis.document
      else globalThis.document = originalDocument
    }
    ok('取消三条路（dragend / Esc）：投放区收起、板内容回来、不弹层、零请求')
  }

  // D) 外来拖动（例如从桌面拖文件）不激活投放区，也不吞掉默认行为。
  {
    installFetch()
    const { harness, renderFn } = harnessFor()
    let nodes = flatten(await settle(harness, renderFn))
    assert.equal(todosOf(nodes).props['data-vibe-wb-drop'], 'off', '没拖项目卡时待办块是 off')
    let prevented = 0
    todosOf(nodes).props.onDragOver({ dataTransfer: { types: ['Files'] }, preventDefault() { prevented += 1 } })
    nodes = flatten(await settle(harness, renderFn))
    assert.equal(prevented, 0, '外来拖动不 preventDefault（不误认为能收文件）')
    assert.equal(zoneOf(nodes), undefined, '外来拖动不出现投放区')
    ok('外来拖动（桌面文件）不激活投放区，待办块保持 off')
  }

  // E) 降级与旧路径回归：没有 dataTransfer 不炸；点「＋ 新建任务」进来的仍是「不关联项目」且没有拖动痕迹。
  {
    installFetch()
    const { harness, renderFn } = harnessFor()
    let nodes = flatten(await settle(harness, renderFn))
    let threw = false
    try {
      rowOf(nodes).props.onDragStart()
    } catch {
      threw = true
    }
    assert.equal(threw, false, '事件对象缺 dataTransfer 时不抛错（探针 / 老浏览器）')
    nodes = flatten(await settle(harness, renderFn))
    assert.ok(zoneOf(nodes) !== undefined, '拿不到 dataTransfer 也能进拖动态（源行自己知道拖的是哪个项目）')
    rowOf(nodes).props.onDragEnd()
    nodes = flatten(await settle(harness, renderFn))
    buttonByLabel(nodes, '＋ 新建任务').props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    const projectField = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-field'] === 'project')
    assert.equal(projectField.props.value, '', '点按钮进来的新建态仍是不关联项目')
    assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task-project-seeded'] !== undefined), false, '旧路径没有来源说明')
    assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task-seeded'] !== undefined), false, '旧路径没有拖动徽标')
    ok('降级与回归：缺 dataTransfer 不炸；「＋ 新建任务」旧路径行为不变')
  }

  // F) 样式块随能力注册（漂移即红）。
  assert.ok(internals.PROJECTS_STYLES.includes('.vibe-wb-dropzone'), '投放区样式进 projects 样式块')
  assert.ok(internals.PROJECTS_STYLES.includes(".vibe-wb-row--project[data-dragging='true']"), '拖动中的项目行有样式规则')
  assert.ok(internals.TASKS_STYLES.includes('.vibe-task-seeded-note'), '预选项目的来源说明进 tasks 样式块')
  ok('样式块：投放区 / 拖动中的行 / 来源说明都随能力注册')

  workbenchFixture = null
  globalThis.fetch = originalFetch
}

console.log('34. 手机访问弹层（R-25 / 提案 0083）')
{
  // 34.0 Model 纯函数：地址 / 倒计时 / 状态归一化。
  assert.equal(
    internals.remoteUrlOf({ addresses: [{ address: '192.168.1.23' }], port: 47800, listeningPort: 47800 }),
    'http://192.168.1.23:47800',
    '地址取第一条局域网地址 + 真实监听端口',
  )
  assert.equal(internals.remoteUrlOf({ addresses: [], port: 47800, listeningPort: 0 }), '', '没有局域网地址时给空串（视图据此显示引导）')
  const expiresAt = '2026-11-16T22:02:00.000Z'
  assert.equal(internals.pairingCountdownOf(expiresAt, Date.parse('2026-11-16T22:00:30.000Z')), '1:30')
  assert.equal(internals.pairingCountdownOf(expiresAt, Date.parse('2026-11-16T22:02:00.000Z')), '', '到点即空（过期不显示负倒计时）')
  assert.equal(internals.pairingCountdownOf('', Date.now()), '', '没有 expiresAt 给空串')
  const normalized = internals.normalizeRemoteStatus({
    enabled: true,
    port: 47800,
    listening: true,
    addresses: [{ address: '192.168.1.23', label: 'en0' }, { address: '  ' }],
    pairing: { active: true, expiresAt, remainingMs: 90000, attemptsLeft: 5 },
    devices: [
      { id: 'dev-aaaaaaaa', name: 'iPhone 15 Pro', platform: 'ios', revoked: false },
      { name: '没有 id 的设备' },
    ],
  })
  assert.equal(normalized.addresses.length, 1, '坏地址条目跳过')
  assert.equal(normalized.devices.length, 1, '没有 id 的设备跳过（没法撤销）')
  assert.equal(normalized.devices[0].name, 'iPhone 15 Pro')
  assert.equal(normalized.pairing.active, true)
  assert.equal(normalized.pairing.remainingMs, 90000)
  assert.equal(internals.normalizeRemoteStatus({ pairing: { active: true } }).pairing.active, false, '没有 expiresAt 视为没有活动码')
  ok('Model：地址 / 倒计时 / 读面归一（坏条目跳过、缺 expiresAt 不算活动码）')

  assert.equal(internals.REMOTE_STYLES.includes('.vibe-remote-url'), true)
  assert.equal(internals.REMOTE_STYLES.includes('.vibe-remote-code-value'), true)
  assert.equal(internals.REMOTE_TEXT.pairingIdle.includes('120 秒'), true, '文案写明有效期（与 host TTL 同口径）')
  ok('样式块与文案随能力注册（地址 / 配对码 / 设备行都有规则）')

  // 34.1 渲染与交互：主页入口 → 弹层 → 开启 → 生成配对码 → 撤销设备。
  const REMOTE_URL = '/dsh-vibe-studio/remote'
  const REMOTE_ENABLE_URL = '/dsh-vibe-studio/remote/operations/enable'
  const REMOTE_PAIRING_URL = '/dsh-vibe-studio/remote/operations/pairing'
  const REMOTE_REVOKE_URL = '/dsh-vibe-studio/remote/operations/revoke'
  const device = {
    id: 'dev-1234abcd',
    name: 'iPhone 15 Pro',
    platform: 'ios',
    createdAt: '2026-11-16T12:20:00.000Z',
    lastSeenAt: '',
    revoked: false,
    revokedAt: '',
  }
  const statusPayload = (patch) => ({
    protocol: 1,
    enabled: false,
    port: 47800,
    defaultPort: 47800,
    listening: false,
    listeningPort: 0,
    addresses: [{ address: '192.168.1.23', label: 'en0' }],
    pairing: { active: false, expiresAt: '', remainingMs: 0, attemptsLeft: 5 },
    devices: [device],
    error: '',
    stateError: '',
    devicesError: '',
    ...(patch !== null && typeof patch === 'object' ? patch : {}),
  })
  const enableBodies = []
  const revokeBodies = []
  let pairingCalls = 0
  fetchStub = async (url, init) => {
    const method = init === undefined || init === null ? 'GET' : (init.method ?? 'GET')
    if (url === REMOTE_URL) return responseOf(statusPayload())
    if (url === REMOTE_ENABLE_URL && method === 'POST') {
      const body = JSON.parse(init.body)
      enableBodies.push(body)
      return responseOf({
        enabled: body.enabled === true,
        listening: body.enabled === true,
        port: 47800,
        error: '',
        state: statusPayload({ enabled: body.enabled === true, listening: body.enabled === true, listeningPort: body.enabled === true ? 47800 : 0 }),
      })
    }
    if (url === REMOTE_PAIRING_URL && method === 'POST') {
      pairingCalls += 1
      return responseOf({ code: '123456', expiresAt: new Date(Date.now() + 120000).toISOString(), ttlMs: 120000 })
    }
    if (url === REMOTE_REVOKE_URL && method === 'POST') {
      const body = JSON.parse(init.body)
      revokeBodies.push(body)
      return responseOf({ revoked: 1, all: false, devices: [{ ...device, revoked: true, revokedAt: new Date().toISOString() }] })
    }
    throw new Error('未预期请求：' + method + ' ' + url)
  }
  workbenchFixture = () => ({})
  const { harness, renderFn } = harnessFor()
  let nodes = flatten(await settle(harness, renderFn))
  assert.ok(nodes.some((node) => node.props !== undefined && node.props !== null && node.props['data-vibe-wb-remote'] !== undefined), '主页页头有「手机访问」入口')
  buttonByLabel(nodes, '手机访问').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  const overlay = nodesInOverlay(nodes, 'remote')
  assert.ok(overlay.length > 0, '点入口应打开手机访问弹层')
  let text = textOf(overlay)
  assert.ok(text.includes('已关闭'), '默认关闭态可读：' + text)
  assert.ok(text.includes('http://192.168.1.23:47800'), '弹层显示 App 要填的地址')
  assert.ok(text.includes('iPhone 15 Pro'), '已配对设备出现在列表')
  assert.ok(text.includes('只读'), '弹层写明只读边界')
  const generateButton = buttonByLabel(nodes, '生成配对码')
  assert.equal(generateButton.props.disabled, true, '网关没开时「生成配对码」禁用')
  ok('弹层渲染：默认关闭 + 局域网地址 + 设备列表 + 只读说明，未开启时不能生成码')

  // 开启：写请求只发一次，状态换成已开启。
  buttonByLabel(nodes, '开启').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  assert.deepEqual(enableBodies, [{ enabled: true }], '开启只发 { enabled: true }')
  text = textOf(nodesInOverlay(nodes, 'remote'))
  assert.ok(text.includes('已开启'), '开启后状态文案跟着变：' + text)
  assert.equal(buttonByLabel(nodes, '生成配对码').props.disabled, false, '开启且监听后可以生成配对码')
  ok('开关：点「开启」只发一次 enable 写请求，状态与按钮跟着变')

  // 生成配对码：显示 6 位码 + 倒计时。
  buttonByLabel(nodes, '生成配对码').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  assert.equal(pairingCalls, 1)
  text = textOf(nodesInOverlay(nodes, 'remote'))
  assert.ok(text.includes('123456'), '弹层显示 6 位配对码：' + text)
  assert.ok(text.includes('剩余'), '配对码带倒计时')
  ok('生成配对码：显示 6 位码与倒计时（TTL 由 1s tick 展示）')

  // 撤销设备：写请求带 deviceId，行变已撤销。
  buttonByLabel(nodes, '撤销').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  assert.deepEqual(revokeBodies, [{ deviceId: 'dev-1234abcd' }], '撤销写请求带 deviceId')
  text = textOf(nodesInOverlay(nodes, 'remote'))
  assert.ok(text.includes('已撤销'), '撤销后行上有「已撤销」标记：' + text)
  assert.equal(buttonByLabel(nodes, '撤销'), undefined, '已撤销的行不再有撤销按钮')
  ok('撤销设备：只发 { deviceId }，成功后行标「已撤销」且按钮消失')

  harness.unmount()
  workbenchFixture = null
  fetchStub = null
}

// 35. 画布跨页跳转（R-94 / 提案 0093）：目标解析 / 访问栈 / 守卫 / 交互条 / 入口 / 选中卡 / 树标记。
{
  const pages = [
    { id: 'view-page', title: '视图页' },
    { id: 'view-child', title: '子页' },
    { id: 'bare-page', title: '' },
  ]
  assert.deepEqual(internals.uiNavTargetOf(pages, 'view-child'), { id: 'view-child', title: '子页', exists: true })
  assert.equal(internals.uiNavTargetOf(pages, 'bare-page').title, 'bare-page', '标题为空回退 id')
  assert.equal(internals.uiNavTargetOf(pages, 'missing-page').exists, false)
  assert.equal(internals.uiNavTargetOf(pages, 'Bad Id').exists, false, '非法 id 不算目标')
  assert.equal(internals.uiNavTargetOf(pages, '').exists, false)
  assert.equal(internals.uiNavTargetOf(null, 'view-page').exists, false)
  ok('目标解析：清单存在 / 标题回退 id / 缺失 / 非法 / 空清单')

  assert.equal(internals.uiNavOf({ getAttribute: (name) => (name === 'data-vs-nav' ? 'view-child' : null) }), 'view-child')
  assert.equal(internals.uiNavOf({ attrs: { 'data-vs-nav': 'view-child' } }), 'view-child')
  assert.equal(internals.uiNavOf(null), '')
  assert.equal(internals.uiNavOf({}), '')
  const navTree = internals.uiBuildPageTree({ body: { tagName: 'MAIN', attrs: { 'data-vs-id': 'shell' }, children: [
    { tagName: 'BUTTON', attrs: { 'data-vs-id': 'btn-go', 'data-vs-nav': 'view-child' }, children: [] },
  ] } })
  assert.equal(navTree.rows.find((row) => row.vsId === 'btn-go').nav, 'view-child', '元素树行带上跳转目标')
  assert.equal(navTree.rows[0].nav, '', '没写 data-vs-nav 的行是空串')
  ok('元素树投影带上 data-vs-nav（DOM / 纯对象同口径），没写的行留空串')

  assert.equal(internals.uiNavStackPush, undefined, '访问栈退役（v0.90.1：退回归页态头的父级面包屑）')
  assert.equal(internals.uiNavStackTopOf, undefined, '栈顶查询一并退役')
  assert.equal(internals.uiNavPreviousTitleOf, undefined, '上一页标题一并退役')
  assert.equal(internals.UI_NAV_STACK_LIMIT, undefined, '上限常量一并退役')
  assert.equal(internals.UI_NAV_WIDTH_LIST, undefined, '交互条宽度档退役（R-95：视口由页面比例与右栏宽度决定）')
  ok('访问栈整体退役：只剩跳转判定（目标解析 / 守卫），返回走父级面包屑')

  const navGuard = internals.uiNavGuardOf
  assert.deepEqual(navGuard({ target: 'view-child', current: 'view-page', exists: true }), { ok: true, code: 'OK' })
  assert.equal(navGuard({ target: '', current: 'view-page' }).code, 'NO_TARGET')
  assert.equal(navGuard({ target: 'Bad Id', current: 'view-page' }).code, 'NO_TARGET')
  assert.equal(navGuard({ target: 'view-page', current: 'view-page', exists: true }).code, 'SELF', '自跳静默')
  assert.equal(navGuard({ target: 'view-child', exists: true, loading: true }).code, 'LOADING')
  assert.equal(navGuard({ target: 'view-child', exists: false }).code, 'MISSING')
  assert.equal(navGuard({ target: 'view-child', exists: true, dirty: true }).code, 'DIRTY', '未保存草稿优先挡住')
  ok('守卫：NO_TARGET / SELF / LOADING / MISSING / DIRTY / OK 六码齐全')

  const makeNode = (attrs) => {
    const map = new Map(Object.entries(attrs))
    return {
      getAttribute: (name) => (map.has(name) ? map.get(name) : null),
      setAttribute: (name, value) => map.set(name, String(value)),
      removeAttribute: (name) => map.delete(name),
      read: (name) => (map.has(name) ? map.get(name) : null),
    }
  }
  const okNode = makeNode({ 'data-vs-nav': 'view-child', title: '原提示' })
  const missingNode = makeNode({ 'data-vs-nav': 'gone-page' })
  const plainNode = makeNode({ 'data-vs-id': 'x' })
  const navFakeDoc = { querySelectorAll: () => [okNode, missingNode, plainNode] }
  internals.uiApplyNavHints(navFakeDoc, true, { 'view-child': '子页' })
  assert.equal(okNode.read('data-vibe-ui-nav'), 'ok', '可跳元素标 ok')
  assert.ok(String(okNode.read('title')).includes('子页'), '悬停提示带目标标题')
  assert.equal(missingNode.read('data-vibe-ui-nav'), 'missing', '目标不在清单里标 missing')
  assert.equal(plainNode.read('data-vibe-ui-nav'), null, '没有 data-vs-nav 的元素不碰')
  internals.uiApplyNavHints(navFakeDoc, false, {})
  assert.equal(okNode.read('data-vibe-ui-nav'), null, '退出交互态清掉标记')
  assert.equal(okNode.read('title'), '原提示', '退出时还原页面自己的 title')
  ok('跳转提示：可跳 / 缺失 / 不碰无关元素 / 退出还原原 title')

  const harness = createRuntime()
  const view = definition.factory(() => harness.runtime)
  const I = view.__internals
  const h2 = harness.runtime.createElement
  const renders = (vnode) => flatten(harness.render(vnode))
  assert.equal(I.UiNavOverlay, undefined, '交互导航浮层退役（v0.90.1：退回归父级面包屑）')
  assert.ok(!/\.vibe-ui-nav-overlay/.test(I.SKETCHES_STYLES), '浮层样式也一并退役（不留死规则）')
  ok('交互态不挂画布内 chrome：浮层与缩放读数退役，退出只剩页态头 chip / Esc')

  const enterCalls = []
  const headNodes = renders(h2(I.UiPageHead, { ui: { pageTitle: '视图页', counts: { count: 0, open: 0 } }, onEnterInteractive: () => enterCalls.push('enter') }))
  const enterNode = headNodes.find((node) => node.props?.['data-vibe-ui-interactive-enter'] !== undefined)
  assert.ok(enterNode !== undefined, '页态头有「▶ 交互」入口')
  assert.ok(String(textOf(flatten(enterNode))).includes('交互'), '入口文案是「▶ 交互」')
  enterNode.props.onClick()
  assert.deepEqual(enterCalls, ['enter'], '点入口走 onEnterInteractive（守卫在画布）')
  assert.ok(headNodes.every((node) => node.props?.['data-vibe-ui-nav-exit'] === undefined), '标注模式不画退出')
  const exitHead = renders(h2(I.UiPageHead, {
    ui: { pageTitle: '视图页', counts: { count: 0, open: 0 } },
    interactive: true,
    onEnterInteractive: () => enterCalls.push('enter'),
    onExitInteractive: () => enterCalls.push('exit'),
  }))
  const exitNode = exitHead.find((node) => node.props?.['data-vibe-ui-nav-exit'] !== undefined)
  assert.ok(exitNode !== undefined && String(textOf(flatten(exitNode))).includes('退出'), '交互态同一颗 chip 换文「■ 退出交互」')
  assert.ok(exitHead.every((node) => node.props?.['data-vibe-ui-interactive-enter'] === undefined), '交互态不再画「▶ 交互」')
  exitNode.props.onClick()
  assert.deepEqual(enterCalls, ['enter', 'exit'], '点退出走 onExitInteractive')
  ok('页态头：交互态同一颗 chip 原地切「■ 退出交互」，点击接线')

  const styles = view.__internals.SKETCHES_STYLES
  assert.ok(!/\.vibe-ui-canvas\[data-vibe-ui-interactive='true'\]\s+\.vibe-ui-stage\s*\{/.test(styles), '交互态不再改舞台方向（R-97：摆放不动）')
  assert.ok(!/\.vibe-ui-canvas\[data-vibe-ui-interactive='true'\]\s+\.vibe-ui-stage-preview\s*\{/.test(styles), '交互态不再改预览 flex（页面框像素不动）')
  assert.ok(!/\.vibe-ui-canvas\[data-vibe-ui-interactive='true'\]\s+\.vibe-ui-stage-below/.test(styles), '交互态不再隐藏下方面板')
  assert.ok(!/\.vibe-ui-canvas\[data-vibe-ui-interactive='true'\]\s+\.vibe-ui-tabs/.test(styles), '交互态不再隐藏底部 tab')
  assert.ok(!/\.vibe-ui-nav-(overlay|back|crumb|scale)/.test(styles), '交互导航浮层的样式已退役（不留死规则）')
  ok('交互态样式：零布局覆盖（不改摆放 / 不改像素 / 面板与 tab 照画），画布内无额外 chrome')

  const navCalls = []
  const cardUi = {
    selection: 'btn-go',
    selectedRow: { vsId: 'btn-go', tag: 'button', className: 'btn' },
    selectedNav: { id: 'view-child', title: '子页', exists: true },
    promptOfSelection: '',
    navigateTo: (id) => navCalls.push(id),
    setPrompt: () => {},
    save: () => {},
    mentionClose: () => {},
  }
  const cardNodes = renders(h2(I.UiSelectionEditor, { ui: cardUi }))
  const targetLine = cardNodes.find((node) => node.props?.['data-vibe-ui-nav-target'] === 'view-child')
  assert.ok(targetLine !== undefined, '选中卡显示跳转目标')
  assert.equal(targetLine.props['data-missing'], 'false')
  const openNode = cardNodes.find((node) => node.props?.['data-vibe-ui-nav-open'] === 'view-child')
  assert.equal(openNode.props.disabled, false)
  openNode.props.onClick()
  assert.deepEqual(navCalls, ['view-child'], '「打开该页」走 navigateTo（同一套守卫）')
  const missingCard = renders(h2(I.UiSelectionEditor, { ui: { ...cardUi, selectedNav: { id: 'gone', title: 'gone', exists: false } } }))
  assert.equal(missingCard.find((node) => node.props?.['data-vibe-ui-nav-target'] === 'gone').props['data-missing'], 'true')
  assert.equal(missingCard.find((node) => node.props?.['data-vibe-ui-nav-open'] === 'gone').props.disabled, true, '目标缺失时按钮置灰')
  assert.ok(renders(h2(I.UiSelectionEditor, { ui: { ...cardUi, selectedNav: null } })).every((node) => node.props?.['data-vibe-ui-nav-target'] === undefined), '没有跳转目标时不占位')
  ok('选中卡：有跳转目标时给「打开该页」，缺失置灰，没有时不占位')

  const treeNodes = renders(h2(I.UiTree, {
    rows: [
      { key: 'k1', vsId: 'btn-go', tag: 'button', className: '', text: '', depth: 1, parentVsId: '', index: 0, nav: 'view-child' },
      { key: 'k2', vsId: 'btn-plain', tag: 'button', className: '', text: '', depth: 1, parentVsId: '', index: 1, nav: '' },
    ],
    selection: '',
    navTitles: { 'view-child': '子页' },
  }))
  const navFlag = treeNodes.find((node) => node.props?.['data-vibe-ui-row-nav'] === 'view-child')
  assert.ok(navFlag !== undefined, '带跳转的树行有标记')
  assert.ok(textOf(flatten(navFlag)).includes('子页'), '标记用目标标题')
  assert.ok(treeNodes.every((node) => node.props?.['data-vibe-ui-row-nav'] === undefined || node.props['data-vibe-ui-row-nav'] === 'view-child'), '没有跳转的行不加标记')
  ok('元素树：带 data-vs-nav 的行尾标目标标题（只读）')

  const navUrls = []
  const navDoc = (id) => ({
    page: {
      id,
      title: id === 'view-page' ? '视图页' : '子页',
      html: '<!doctype html><html><head><title>' + id + '</title></head><body><main data-vs-id="shell"><button data-vs-id="btn-go" data-vs-nav="view-child">走</button></main></body></html>',
      digest: 'd-' + id,
      updatedAt: '',
      invalid: null,
    },
    annotations: {
      format: 'ui-html-annotations/v1',
      page: id,
      baseHtmlDigest: 'd-' + id,
      updatedAt: '',
      items: id === 'view-page' ? [{ id: 'a-1', kind: 'prompt', target: 'btn-go', prompt: '按钮改成主色', status: 'open', createdAt: '' }] : [],
    },
    annotationsDigest: 'ann-' + id,
    annotationsUpdatedAt: '',
    annotationsError: null,
  })
  const navFetch = async (url) => {
    navUrls.push(url)
    if (url.startsWith('/dsh-vibe-studio/sketches/item')) {
      const matched = /[?&]id=([^&]+)/.exec(url)
      const id = matched === null ? 'view-page' : decodeURIComponent(matched[1])
      return { json: async () => ({ ok: true, value: navDoc(id) }) }
    }
    if (url.startsWith('/dsh-vibe-studio/sketches')) {
      return {
        json: async () => ({
          ok: true,
          value: {
            pages: [
              { id: 'view-page', title: '视图页', updatedAt: '', htmlDigest: 'd-1', htmlBytes: 10, invalid: false, annotations: { count: 1, open: 1, digest: 'ann-1' } },
              { id: 'view-child', title: '子页', updatedAt: '', htmlDigest: 'd-2', htmlBytes: 10, invalid: false, annotations: { count: 0, open: 0, digest: '' } },
            ],
            parents: { 'view-child': 'view-page' },
          },
        }),
      }
    }
    throw new Error('未预期的请求：' + url)
  }
  const canvasHarness = createRuntime()
  const canvasView = definition.factory(() => canvasHarness.runtime)
  const CI = canvasView.__internals
  const ch = canvasHarness.runtime.createElement
  const canvasSessions = { list: { getSnapshot: () => ({ byId: { s1: { id: 's1', cwd: '/tmp/vibe-nav-demo' } } }) } }
  const paintCanvas = async () => flatten(await settle(canvasHarness, () => canvasHarness.render(ch(CI.UiCanvas, { sessionId: 's1', sessions: canvasSessions, fetchImpl: navFetch }))))
  let canvasNodes = await paintCanvas()
  canvasNodes.find((node) => node.props?.['data-vibe-ui-page'] === 'view-page').props.onClick()
  canvasNodes = await paintCanvas()
  const canvasRootOf = (nodes) => nodes.find((node) => node.props?.['data-vibe-ui-canvas'] !== undefined)
  const beforeProps = canvasRootOf(canvasNodes).props
  assert.equal(beforeProps['data-vibe-ui-interactive'], 'false', '默认是标注模式')
  const beforeLayout = beforeProps['data-vibe-ui-layout']
  const beforeTab = beforeProps['data-vibe-ui-tab']
  assert.ok(canvasNodes.some((node) => node.props?.['data-vibe-ui-below'] !== undefined), '标注态有下方面板')
  canvasNodes.find((node) => node.props?.['data-vibe-ui-interactive-enter'] !== undefined).props.onClick()
  canvasNodes = await paintCanvas()
  const afterProps = canvasRootOf(canvasNodes).props
  assert.equal(afterProps['data-vibe-ui-interactive'], 'true', '点「▶ 交互」进入交互预览')
  assert.equal(afterProps['data-vibe-ui-layout'], beforeLayout, '交互态不改四态摆放（R-97：排版不动）')
  assert.equal(afterProps['data-vibe-ui-tab'], beforeTab, '交互态不改底部 tab')
  assert.ok(
    canvasNodes.every((node) => node.props?.['data-vibe-ui-nav-overlay'] === undefined
      && node.props?.['data-vibe-ui-nav-back'] === undefined
      && node.props?.['data-vibe-ui-nav-scale'] === undefined),
    '交互态不挂画布内导航（v0.90.1：退回归父级面包屑）',
  )
  assert.ok(canvasNodes.some((node) => node.props?.['data-vibe-ui-below'] !== undefined), '交互态不收起下方面板（元素树 / 标注照旧）')
  assert.ok(canvasNodes.some((node) => node.props?.['data-vibe-ui-tabs'] !== undefined), '交互态不隐藏底部 tab')
  assert.ok(canvasNodes.some((node) => node.props?.['data-vibe-ui-head'] !== undefined), '交互态页态头仍在（只换 chip 文案）')
  assert.ok(
    canvasNodes.every((node) => node.props?.['data-vibe-ui-nav-width'] === undefined),
    '交互导航没有宽度档（R-95 退役：视口由页面比例与右栏宽度决定）',
  )
  const exitChip = canvasNodes.find((node) => node.props?.['data-vibe-ui-nav-exit'] !== undefined)
  assert.ok(exitChip !== undefined, '交互态页态头有「■ 退出交互」')
  exitChip.props.onClick()
  canvasNodes = await paintCanvas()
  assert.equal(canvasRootOf(canvasNodes).props['data-vibe-ui-interactive'], 'false', '退出回到标注模式')
  ok('画布交互态就地切换：摆放 / 面板 / tab 与页态头全不动，只 chip 变退出（无画布内导航）')

  const draftSelect = canvasNodes.find((node) => node.props?.['data-vibe-ui-annotation-select'] !== undefined)
  draftSelect.props.onClick()
  canvasNodes = await paintCanvas()
  const draftPrompt = canvasNodes.find((node) => node.props?.['data-vibe-ui-prompt'] !== undefined)
  draftPrompt.props.onInput({ target: { value: '改成主色', selectionStart: 4 } })
  canvasNodes = await paintCanvas()
  assert.equal(canvasNodes.find((node) => node.props?.['data-vibe-ui-canvas'] !== undefined).props['data-dirty'], 'true', '写提示词后是未保存状态')
  const writeCount = navUrls.filter((url) => url.includes('/operations/')).length
  canvasNodes.find((node) => node.props?.['data-vibe-ui-interactive-enter'] !== undefined).props.onClick()
  canvasNodes = await paintCanvas()
  assert.equal(canvasRootOf(canvasNodes).props['data-vibe-ui-interactive'], 'true', '有未保存标注也能进交互（R-97：进入只读，不再拦）')
  assert.equal(navUrls.filter((url) => url.includes('/operations/')).length, writeCount, '进入交互零写请求')
  assert.equal(
    internals.uiNavGuardOf({ target: 'view-child', current: 'view-page', exists: true, dirty: true }).code,
    'DIRTY',
    '跳转仍被草稿守卫挡住（进入放开不等于跳转放开）',
  )
  ok('草稿保护：进入交互不再拦（进入只读），跳转仍按 DIRTY 挡住、零写盘')

  canvasHarness.unmount()
}

console.log('')
console.log('35. 配置会话（R-106 / 提案 0104）')
{
  // Model：读面归一。
  assert.equal(internals.normalizeConfigSession(undefined), null, '没有声明 = null（按钮不出现）')
  assert.equal(internals.normalizeConfigSession({ label: '缺目录' }), null, '缺 cwd 视为不可用')
  const normalized = internals.normalizeConfigSession({ label: '  ', cwd: '/root/.dsh/vibe-studio', available: true, reason: '' })
  assert.equal(normalized.label, '配置会话', 'label 缺省回退')
  assert.equal(normalized.cwd, '/root/.dsh/vibe-studio')
  assert.equal(normalized.available, true)
  assert.equal(
    internals.normalizeConfigSession({ cwd: '/x', available: false, reason: '宿主没有提供会话服务。' }).reason,
    '宿主没有提供会话服务。',
    '不可用原因原样带出',
  )
  const normalizedBoard = internals.normalizeWorkbench({
    configSession: { cwd: '/x', available: false, reason: '宿主没有提供会话服务。' },
    configSessionError: 'session.json 不是合法 JSON。',
  })
  assert.equal(normalizedBoard.configSession.available, false)
  assert.equal(normalizedBoard.configSessionError, 'session.json 不是合法 JSON。')
  ok('读面归一：未配置 / 缺 cwd / label 回退 / 可用性与错误说明')

  // Model：启动动作只发一次 POST 空体；回执只取 sessionId / cwd / delivered。
  const calls = []
  const started = await internals.startConfigSession({
    fetchImpl: async (url, init) => {
      calls.push({ url: String(url), method: init.method, body: init.body })
      return responseOf({ sessionId: 's-1', cwd: '/root/.dsh/vibe-studio', delivered: true })
    },
  })
  assert.equal(calls.length, 1)
  assert.ok(String(calls[0].url).endsWith('/dsh-vibe-studio/projects/operations/session'))
  assert.equal(calls[0].method, 'POST')
  assert.equal(calls[0].body, '{}', 'client 不带目录 / 提示词（都在 host 资源声明里）')
  assert.equal(started.sessionId, 's-1')
  assert.equal(started.delivered, true)
  await assert.rejects(
    internals.startConfigSession({ fetchImpl: async () => failureResponse('CONFIG_SESSION_NOT_CONFIGURED', '还没有配置会话。') }),
    /还没有配置会话/,
  )
  ok('启动动作：POST 空体 + 回执归一；错误信封按 code 透出')

  // View：按钮出现条件 / 禁用 / 点击启动并打开会话 / 声明坏的告警行。
  const { harness, view, h } = harnessFor()
  const boardOf = (session, extra) => ({
    workbench: {
      state: {
        data: {
          parent: null,
          projects: [],
          candidates: [],
          templates: [],
          skills: [],
          warnings: [],
          todos: { backlog: [], review: [], ready: [], in_progress: [], done: [], cancelled: [] },
          counts: { backlog: 0, review: 0, ready: 0, in_progress: 0, done: 0, cancelled: 0 },
          hidden: { backlog: 0, review: 0, ready: 0 },
          sessions: [],
          sessionsHidden: 0,
          sessionsError: '',
          todosError: '',
          configSession: session,
          configSessionError: '',
          ...(extra ?? {}),
        },
        phase: 'ready',
        error: null,
      },
      reload: async () => {},
    },
    notice: '',
    onNew() {},
    onOpenProject() {},
    onOpenSession() {},
    onOpenTasks() {},
    onNewTask() {},
    onOpenTaskDetail() {},
    onMoveTodo: async () => {},
    onHandoffTodo: async () => {},
  })
  const configButtonOf = (nodes) => nodes.find((node) => node.props?.['data-vibe-wb-config-session'] !== undefined)

  let nodes = flatten(await settle(harness, () => harness.render(h(view.__internals.WorkbenchPanel, boardOf(null)))))
  assert.equal(configButtonOf(nodes), undefined, '没有声明：动作区不出现「配置会话」')

  const opened = []
  let startCalls = 0
  const props = {
    ...boardOf({ label: '本插件配置', cwd: '/root/.dsh/vibe-studio', available: true, reason: '' }),
    onOpenSession: (sessionId) => opened.push(sessionId),
    onStartConfigSession: async () => {
      startCalls += 1
      return { sessionId: 's-9', cwd: '/root/.dsh/vibe-studio', delivered: true }
    },
  }
  const renderFn = () => harness.render(h(view.__internals.WorkbenchPanel, props))
  nodes = flatten(await settle(harness, renderFn))
  const button = configButtonOf(nodes)
  assert.ok(button !== undefined, '有声明：动作区出现「配置会话」')
  assert.equal(String(button.props.title).includes('/root/.dsh/vibe-studio'), true, '悬停说明配置目录')
  await button.props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  assert.equal(startCalls, 1, '点一次只启动一次')
  assert.deepEqual(opened, ['s-9'], '启动成功自动打开返回的会话')
  ok('按钮：有声明才出现、点击启动并打开会话')

  nodes = flatten(await settle(harness, () =>
    harness.render(h(view.__internals.WorkbenchPanel, boardOf({ label: '本插件配置', cwd: '/root/.dsh/vibe-studio', available: false, reason: '宿主没有提供会话服务。' })))))
  const disabled = configButtonOf(nodes)
  assert.equal(disabled.props.disabled, true, '不可用 / 缺会话服务时禁用')
  assert.equal(String(disabled.props.title).includes('宿主没有提供会话服务'), true, '禁用原因写在 title')

  nodes = flatten(await settle(harness, () => harness.render(h(view.__internals.WorkbenchPanel, boardOf(null, { configSessionError: 'session.json 不是合法 JSON。' })))))
  assert.equal(configButtonOf(nodes), undefined, '声明坏了不出现按钮')
  assert.equal(textOf(nodes).includes('session.json 不是合法 JSON'), true, '声明坏时给一行可读告警')
  ok('不可用：按钮禁用 + 原因；声明坏：不出现按钮 + 告警行')
}


console.log('36. 技能库页面（R-107 / 提案 0105）')
{
  const { harness, view, h } = harnessFor()
  const I = view.__internals

  // 1) Model：归一与文案（坏值降级不抛）。
  assert.equal(I.normalizeSkill(null), null)
  assert.equal(I.normalizeSkill({ name: '缺 id' }), null)
  const seedEntry = I.normalizeSkill({ id: 's1', name: 'S1', source: 'seed', editable: false, templates: ['t', '', 1] })
  assert.equal(seedEntry.source, 'seed')
  assert.equal(seedEntry.editable, false)
  assert.deepEqual(seedEntry.templates, ['t'])
  assert.equal(I.bytesTextOf(0), '0 B')
  assert.equal(I.bytesTextOf(2048), '2.0 KB')
  assert.equal(I.bytesTextOf(3 * 1024 * 1024), '3.0 MB')
  const tree = I.normalizeTree([{ rel: 'a/b.md', type: 'file', size: 3 }, { rel: '', type: 'file' }, { rel: 'dir', type: 'dir' }])
  assert.deepEqual(tree.map((entry) => entry.rel), ['a/b.md', 'dir'])
  assert.equal(tree[0].depth, 1)
  assert.equal(tree[1].type, 'dir')
  const changes = I.normalizeVersion({ version: 'v1', operator: 'agent', reason: 'r', counts: { added: 2, modified: 1, deleted: 1 } })
  assert.equal(I.skillChangeTextOf(changes.counts), '+2 ~1 -1')
  assert.equal(I.skillOperatorTextOf('agent'), 'agent')
  assert.equal(I.skillActionTextOf('restore'), '恢复版本')
  assert.equal(I.skillStateMetaOf('broken').label, '断链')
  assert.equal(I.skillStateMetaOf('unknown-state').label, '未安装')
  const projectView = I.normalizeProjectView({ path: '/p', mode: 'mixed', entries: [{ path: '/p', state: 'linked' }, { path: '/p', state: 'weird' }], available: ['a', '', 1] })
  assert.equal(projectView.mode, 'mixed')
  assert.deepEqual(projectView.available, ['a'])
  assert.deepEqual(projectView.entries.map((entry) => entry.state), ['linked', 'missing'])
  const versionDetail = I.normalizeVersionDetail({
    version: 'v2',
    manifest: { version: 'v2', operator: 'agent', reason: '补踩坑', action: 'append', counts: { added: 1 }, files: [{ rel: 'references/pitfalls.md', status: 'added', size: 3 }] },
    diff: { files: [{ rel: 'references/pitfalls.md', status: 'added', added: 2, removed: 0, lines: [{ op: '+', text: 'x' }, { op: '?', text: 'y' }] }] },
    file: null,
  })
  assert.equal(versionDetail.manifest.reason, '补踩坑')
  assert.deepEqual(versionDetail.diff[0].lines.map((line) => line.op), ['+', ' '])
  assert.equal(versionDetail.diff[0].rel, 'references/pitfalls.md')
  ok('Model：技能 / 文件树 / 版本 / 项目视图归一与文案（未知状态回落「未安装」）')

  // 2) View：列表 → 详情 → 文件 → 保存（POST 写路由）。
  const SKILLS_URL = '/dsh-vibe-studio/skills'
  const listPayload = {
    catalogError: '',
    skills: [
      {
        id: 'alpha', name: 'Alpha', description: '演示技能', version: '1.0.0', source: 'user', editable: true,
        templates: ['dsh-plugin'], fileCount: 2, bytes: 120, digest: 'digest-a', versionCount: 2, versionBytes: 100,
        updatedAt: '2026-11-29T08:00:00.000Z',
      },
      { id: 'seed-one', name: 'Seed One', source: 'seed', editable: false, fileCount: 1, digest: 'digest-s', versionCount: 0, versionBytes: 0 },
    ],
  }
  const alphaDetail = {
    ...listPayload.skills[0],
    tree: [
      { rel: 'SKILL.md', type: 'file', size: 60, binary: false },
      { rel: 'references', type: 'dir' },
      { rel: 'references/pitfalls.md', type: 'file', size: 20, binary: false },
    ],
    versions: [
      { version: '20261129T100000000Z-aaaaaa', createdAt: '2026-11-29T10:00:00.000Z', operator: 'agent', reason: '补一条踩坑记录', action: 'append', counts: { added: 1, modified: 0, deleted: 0, total: 2 }, bytes: 80, snapshotBytes: 90, fileCount: 2, parent: '', restoredFrom: '' },
      { version: '20261129T090000000Z-bbbbbb', createdAt: '2026-11-29T09:00:00.000Z', operator: 'user', reason: '新建技能', action: 'create', counts: { added: 1, modified: 0, deleted: 0, total: 1 }, bytes: 60, snapshotBytes: 70, fileCount: 1, parent: '', restoredFrom: '' },
    ],
    projects: [{ path: '/tmp/p1', id: 'p1', name: 'P1', template: 'dsh-plugin', state: 'copy', version: '1.0.0', linkTarget: '' }],
  }
  const seedDetail = { ...listPayload.skills[1], tree: [{ rel: 'SKILL.md', type: 'file', size: 5, binary: false }], versions: [], projects: [] }
  const calls = []
  const skillStub = async (url, init) => {
    const parsed = new URL(String(url), 'http://localhost')
    const query = Object.fromEntries(parsed.searchParams)
    calls.push({ path: parsed.pathname, query, method: (init ?? {}).method ?? 'GET', body: (init ?? {}).body })
    if (parsed.pathname === SKILLS_URL) return responseOf(listPayload)
    if (parsed.pathname === SKILLS_URL + '/item') return responseOf(query.id === 'seed-one' ? seedDetail : alphaDetail)
    if (parsed.pathname === SKILLS_URL + '/project') {
      // R-110 / 提案 0108：任意目录读面（落点绝对路径 + 是否纳管 + 目录是否存在 + 四态）。
      if (query.path === '/tmp/broken-repo') return failureResponse('SKILL_TARGET_NOT_FOUND', '这个目录不能当技能落点。')
      const path = String(query.path ?? '')
      return responseOf({
        path,
        id: '',
        name: path.split('/').filter((part) => part !== '').pop() ?? '',
        template: '',
        dir: '.agents/skills',
        skillsDir: path + '/.agents/skills',
        managed: false,
        exists: false,
        mode: 'none',
        entries: [],
        available: ['alpha'],
        error: '',
      })
    }
    if (parsed.pathname === SKILLS_URL + '/file') {
      return responseOf({ rel: query.rel, size: 20, binary: false, digest: 'digest-a', fileDigest: 'fd', inline: true, encoding: 'utf8', content: '# 踩坑记录\n', truncated: false })
    }
    if (parsed.pathname === SKILLS_URL + '/version') {
      return responseOf({
        version: query.version,
        versions: alphaDetail.versions,
        manifest: { version: query.version, createdAt: '2026-11-29T10:00:00.000Z', operator: 'agent', reason: '补一条踩坑记录', action: 'append', counts: { added: 1 }, files: [{ rel: 'references/pitfalls.md', status: 'added', size: 20 }] },
        diff: { files: [{ rel: 'references/pitfalls.md', status: 'added', added: 1, removed: 0, lines: [{ op: '+', text: '# 踩坑记录' }] }], truncated: false },
        file: null,
      })
    }
    if (parsed.pathname.includes('/operations/')) return responseOf({ ok: true })
    return failureResponse('NOT_FOUND', '未桩的路由：' + parsed.pathname)
  }
  const originalFetch = globalThis.fetch
  globalThis.fetch = skillStub
  const templates = [{ id: 'dsh-plugin', label: 'DSH 插件' }]
  const renderSkills = () => harness.render(h(I.SkillsPage, { templates }))
  let nodes = flatten(await settle(harness, renderSkills))
  const listRows = nodes.filter((node) => node.props?.['data-vibe-skill-id'] !== undefined)
  assert.deepEqual(listRows.map((node) => node.props['data-vibe-skill-id']), ['alpha', 'seed-one'])
  assert.ok(nodes.some((node) => node.props?.['data-vibe-skill-title'] === 'alpha'), '默认选中第一个技能并装载详情')
  const fileRows = nodes.filter((node) => node.props?.['data-vibe-file-row'] !== undefined)
  assert.deepEqual(fileRows.map((node) => node.props['data-vibe-file-row']), ['SKILL.md', 'references', 'references/pitfalls.md'])
  ok('技能页：列表两行 + 默认选中 + 文件树（目录 / 文件）')

  // 画布标注 a-1 / a-2：文件树图标改用官方库几何，页边距不再贴边。
  const fileIcons = nodes.filter((node) => node.props?.className === 'vibe-skill-file-icon')
  assert.equal(fileIcons.length, fileRows.length, '文件树每行都有类型图标')
  assert.deepEqual(fileIcons.map((node) => node.props.viewBox), ['0 0 28 28', '0 0 16 16', '0 0 28 28'])
  const fileChevrons = nodes.filter((node) => node.props?.className === 'vibe-skill-file-chevron')
  assert.equal(fileChevrons.length, 1, '目录行有折叠箭头')
  assert.equal(I.skillFileIconKindOf('references/pitfalls.md', 'file'), 'markdown')
  assert.equal(I.skillFileIconKindOf('assets/example.PNG', 'file'), 'image')
  assert.equal(I.skillFileIconKindOf('references', 'dir'), 'folder')
  assert.equal(I.skillFileIconKindOf('scripts/run.sh', 'file'), 'other')
  assert.equal(I.SkillFileIcon({ kind: 'folder', collapsed: true }).props.viewBox, '0 0 16 16')
  assert.equal(I.SkillFileIcon({ kind: 'markdown' }).props.viewBox, '0 0 28 28')
  assert.ok(I.SKILLS_STYLES.includes('.vibe-skill-file-icon'), '图标样式随技能样式块注册')
  assert.ok(I.SKILLS_STYLES.includes('padding: 28px 20px 24px'), '技能页页边距不再贴边')
  ok('技能页图标与页边距（标注 a-1 / a-2）：markdown / 图片 / 文件夹 / 箭头 + 20px 左右内边距')

  // R-107 / M2：技能根重命名（host renameEntry 的 `from: ''` 分支终于在页面上有入口）。
  const renameSkillEntry = nodes.find((node) => node.props?.['data-vibe-skill-rename'] !== undefined)
  assert.ok(renameSkillEntry !== undefined && renameSkillEntry.type === 'button', '文件工具栏应有「重命名技能」')
  renameSkillEntry.props.onClick()
  nodes = flatten(await settle(harness, renderSkills))
  const skillIdField = nodes.find((node) => node.props?.['data-vibe-field'] === 'skill-rename-id')
  assert.ok(skillIdField !== undefined, '重命名技能出现 id 输入框')
  assert.equal(skillIdField.props.value, 'alpha', '预填当前技能 id')
  skillIdField.props.onChange({ target: { value: 'alpha-two' } })
  nodes = flatten(await settle(harness, renderSkills))
  const renameSubmit = nodes.find((node) => node.props?.['data-vibe-skill-rename-submit'] !== undefined)
  assert.ok(renameSubmit !== undefined && renameSubmit.props.disabled === false)
  await renameSubmit.props.onClick()
  nodes = flatten(await settle(harness, renderSkills))
  const renameCalls = calls.filter((call) => call.path === SKILLS_URL + '/operations/rename')
  assert.equal(renameCalls.length, 1, '重命名只发一条 rename 请求')
  const renameBody = JSON.parse(renameCalls[0].body)
  assert.equal(renameBody.from, '', '技能根重命名用 from: 空串')
  assert.equal(renameBody.to, 'alpha-two')
  assert.ok(renameBody.baseDigest !== '', '重命名带整目录摘要（防覆盖别人的改动）')
  ok('技能页：技能根重命名（from 空串 + id 输入 + 摘要守卫）')

  // 点文件 → 取内容 → 编辑器显示草稿。
  const pitfallsRow = nodes.find((node) => node.props?.['data-vibe-file-row'] === 'references/pitfalls.md')
  await pitfallsRow.props.onClick()
  nodes = flatten(await settle(harness, renderSkills))
  const editor = nodes.find((node) => node.props?.['data-vibe-file-content'] !== undefined)
  assert.ok(editor !== undefined, '文本文件出现内联编辑器')
  assert.equal(editor.props.value, '# 踩坑记录\n')
  assert.equal(editor.props['data-vibe-file-content'], 'references/pitfalls.md')
  ok('点文件：GET /skills/file 内容进编辑器（文本内联）')

  // 改草稿 → 保存：POST /skills/operations/save（rel / content / baseDigest / reason）。
  editor.props.onChange({ target: { value: '# 踩坑记录\n\n- 新的一条\n' } })
  nodes = flatten(await settle(harness, renderSkills))
  const noteInput = nodes.find((node) => node.props?.['data-vibe-save-note'] !== undefined)
  noteInput.props.onChange({ target: { value: '补一条踩坑记录（页面）' } })
  nodes = flatten(await settle(harness, renderSkills))
  const saveButton = nodes.find((node) => node.props?.['data-vibe-file-save'] !== undefined)
  assert.equal(saveButton.props.disabled, false, '草稿变化后可保存')
  await saveButton.props.onClick()
  nodes = flatten(await settle(harness, renderSkills))
  const saveCall = calls.filter((entry) => entry.path === SKILLS_URL + '/operations/save').pop()
  assert.ok(saveCall !== undefined, '保存走 canonical 写路由')
  assert.equal(saveCall.method, 'POST')
  const saveBody = JSON.parse(String(saveCall.body))
  assert.equal(saveBody.id, 'alpha')
  assert.equal(saveBody.rel, 'references/pitfalls.md')
  assert.equal(saveBody.content, '# 踩坑记录\n\n- 新的一条\n')
  assert.equal(saveBody.baseDigest, 'digest-a')
  assert.equal(saveBody.reason, '补一条踩坑记录（页面）')
  assert.ok(nodes.some((node) => String(node.text ?? '').includes('已保存')), '保存成功给确认')
  ok('保存：POST 写路由带 id / rel / 内容 / 摘要 / 原因；成功后有确认')

  // 3) 版本：列表 → 单版本 diff；恢复需二次确认。
  const versionsTab = nodes.find((node) => node.props?.['data-vibe-skill-tab'] === 'versions')
  versionsTab.props.onClick()
  nodes = flatten(await settle(harness, renderSkills))
  const versionRows = nodes.filter((node) => node.props?.['data-vibe-version'] !== undefined)
  assert.equal(versionRows.length, 2)
  assert.ok(nodes.some((node) => String(node.text ?? '').includes('补一条踩坑记录')), '版本行显示原因')
  await versionRows[0].props.onClick()
  nodes = flatten(await settle(harness, renderSkills))
  const diffLines = nodes.filter((node) => node.props?.['data-op'] !== undefined)
  assert.ok(diffLines.length >= 1, '单版本显示差异行')
  assert.equal(diffLines[0].props['data-op'], '+')
  const restoreButton = nodes.find((node) => node.props?.['data-vibe-version-restore'] !== undefined)
  assert.ok(restoreButton !== undefined, '版本详情给「恢复」按钮')
  restoreButton.props.onClick()
  nodes = flatten(await settle(harness, renderSkills))
  const confirmRestore = nodes.find((node) => node.props?.['data-vibe-version-restore'] !== undefined)
  await confirmRestore.props.onClick()
  nodes = flatten(await settle(harness, renderSkills))
  const restoreCall = calls.filter((entry) => entry.path === SKILLS_URL + '/operations/restore').pop()
  assert.ok(restoreCall !== undefined, '二次点击才发恢复请求')
  assert.equal(JSON.parse(String(restoreCall.body)).version, '20261129T100000000Z-aaaaaa')
  ok('版本页：原因 / 差异行 / 恢复二次确认后 POST restore')

  // 4) 项目页：副本 → 转换为链接（二次确认）；归属页：勾选写 catalog。
  const projectsTab = nodes.find((node) => node.props?.['data-vibe-skill-tab'] === 'projects')
  projectsTab.props.onClick()
  nodes = flatten(await settle(harness, renderSkills))
  const projectRow = nodes.find((node) => node.props?.['data-vibe-skill-project'] === '/tmp/p1')
  assert.ok(projectRow !== undefined, '项目行按路径定位')
  assert.equal(projectRow.props['data-vibe-skill-state'], 'copy')
  const convertButton = nodes.find((node) => node.props?.['data-vibe-skill-project-action'] === 'to-link:/tmp/p1')
  assert.ok(convertButton !== undefined, '副本给「转为链接」动作')
  convertButton.props.onClick()
  nodes = flatten(await settle(harness, renderSkills))
  const confirmConvert = nodes.find((node) => node.props?.['data-vibe-skill-project-action'] === 'to-link:/tmp/p1')
  await confirmConvert.props.onClick()
  nodes = flatten(await settle(harness, renderSkills))
  const convertCall = calls.filter((entry) => entry.path === SKILLS_URL + '/operations/convert').pop()
  assert.equal(JSON.parse(String(convertCall.body)).to, 'link')
  assert.equal(JSON.parse(String(convertCall.body)).path, '/tmp/p1')
  ok('项目页：copy 行 → 二次确认 → POST convert（to=link）')

  // R-110 / 提案 0108：任意目录区块——填路径查询四态（第一次 GET /skills/project）→ 安装为链接（二次确认）。
  const anyDirInput = nodes.find((node) => node.props?.['data-vibe-anydir-path'] !== undefined)
  assert.ok(anyDirInput !== undefined, '项目页给「任意目录」路径输入')
  anyDirInput.props.onChange({ target: { value: '/tmp/plain-repo' } })
  nodes = flatten(await settle(harness, renderSkills))
  const anyDirQueryButton = nodes.find((node) => node.props?.['data-vibe-anydir-query'] !== undefined)
  assert.ok(anyDirQueryButton !== undefined && anyDirQueryButton.props.disabled === false, '填了路径就能查询')
  await anyDirQueryButton.props.onClick()
  nodes = flatten(await settle(harness, renderSkills))
  const anyDirCall = calls.filter((entry) => entry.path === SKILLS_URL + '/project').pop()
  assert.equal(anyDirCall.query.path, '/tmp/plain-repo', '查询走 GET /skills/project（path 入参）')
  const anyDirResult = nodes.find((node) => node.props?.['data-vibe-skill-anydir-result'] !== undefined)
  assert.equal(anyDirResult.props['data-vibe-skill-anydir-result'], '/tmp/plain-repo', '结果给解析出的落点根')
  const anyDirRow = nodes.find((node) => node.props?.['data-vibe-skill-anydir-state'] !== undefined)
  assert.equal(anyDirRow.props['data-vibe-skill-anydir-state'], 'missing', '没装过 → missing')
  assert.ok(nodes.some((node) => String(node.text ?? '').includes('/tmp/plain-repo/.agents/skills')), '显示落点绝对路径（写盘前可见）')
  const anyDirInstall = nodes.filter((node) => node.props?.['data-vibe-skill-anydir-action'] === 'link').pop()
  assert.ok(anyDirInstall !== undefined, 'missing 给「安装为链接」')
  await anyDirInstall.props.onClick()
  nodes = flatten(await settle(harness, renderSkills))
  const anyDirConfirm = nodes.filter((node) => node.props?.['data-vibe-skill-anydir-action'] === 'link').pop()
  assert.equal(calls.filter((entry) => entry.path === SKILLS_URL + '/operations/link').length, 0, '第一次点击只要求确认，不发请求')
  await anyDirConfirm.props.onClick()
  nodes = flatten(await settle(harness, renderSkills))
  const anyDirLinkCall = calls.filter((entry) => entry.path === SKILLS_URL + '/operations/link').pop()
  assert.equal(JSON.parse(String(anyDirLinkCall.body)).path, '/tmp/plain-repo', '安装走既有 link 路由（path = 任意目录）')
  assert.equal(JSON.parse(String(anyDirLinkCall.body)).mode, 'link')
  assert.equal(JSON.parse(String(anyDirLinkCall.body)).id, 'alpha')
  ok('任意目录：查询四态 + 显示落点绝对路径 + 安装为链接（复用 link 路由，二次确认）')

  // 任意目录失败态：落点不可用时给错误框（code 进 data 属性）。
  const brokenInput = nodes.find((node) => node.props?.['data-vibe-anydir-path'] !== undefined)
  brokenInput.props.onChange({ target: { value: '/tmp/broken-repo' } })
  nodes = flatten(await settle(harness, renderSkills))
  await nodes.find((node) => node.props?.['data-vibe-anydir-query'] !== undefined).props.onClick()
  nodes = flatten(await settle(harness, renderSkills))
  const anyDirError = nodes.find((node) => node.props?.['data-vibe-error'] === 'SKILL_TARGET_NOT_FOUND')
  assert.ok(anyDirError !== undefined, '落点不可用给错误框（SKILL_TARGET_NOT_FOUND）')
  ok('任意目录：失败态按 code 显示错误框')

  const assignTab = nodes.find((node) => node.props?.['data-vibe-skill-tab'] === 'assign')
  assignTab.props.onClick()
  nodes = flatten(await settle(harness, renderSkills))
  const checkboxRow = nodes.find((node) => node.props?.['data-vibe-skill-assign-row'] === 'dsh-plugin')
  assert.ok(checkboxRow !== undefined, '归属页按模板渲染')
  const checkbox = checkboxRow.children[0]
  assert.equal(checkbox.props.checked, true, '已归属的模板默认勾选')
  checkbox.props.onChange({ target: { checked: false } })
  nodes = flatten(await settle(harness, renderSkills))
  const assignCall = calls.filter((entry) => entry.path === SKILLS_URL + '/operations/assign').pop()
  assert.deepEqual(JSON.parse(String(assignCall.body)).templates, [])
  ok('归属页：勾选变化 → POST assign（写 catalog，不产生技能版本）')

  // 5) 种子技能：只读提示 + 从种子导入。
  const seedRow = nodes.find((node) => node.props?.['data-vibe-skill-id'] === 'seed-one')
  seedRow.props.onClick()
  nodes = flatten(await settle(harness, renderSkills))
  assert.ok(nodes.some((node) => node.props?.['data-vibe-skill-seed-hint'] !== undefined), '种子显示只读提示')
  const importButton = nodes.find((node) => node.props?.['data-vibe-skill-import'] !== undefined)
  assert.ok(importButton !== undefined, '种子给「从种子导入」')
  await importButton.props.onClick()
  nodes = flatten(await settle(harness, renderSkills))
  const importCall = calls.filter((entry) => entry.path === SKILLS_URL + '/operations/import').pop()
  assert.equal(JSON.parse(String(importCall.body)).id, 'seed-one')
  ok('种子技能：只读提示 + POST import 导入中央库')

  // 6) 空库 / 读失败：空态与错误框。
  {
    const emptyHarness = harnessFor()
    globalThis.fetch = async (url) => {
      const parsed = new URL(String(url), 'http://localhost')
      if (parsed.pathname === SKILLS_URL) return responseOf({ skills: [], catalogError: '' })
      return responseOf({})
    }
    const emptyNodes = flatten(await settle(emptyHarness.harness, () => emptyHarness.harness.render(emptyHarness.h(emptyHarness.view.__internals.SkillsPage, { templates: [] }))))
    assert.ok(emptyNodes.some((node) => node.props?.['data-vibe-skill-list-empty'] !== undefined), '空库给导入 / 新建提示')
    ok('空态：中央库为空时提示导入种子或新建')
  }
  {
    const errorHarness = harnessFor()
    globalThis.fetch = async (url) => {
      const parsed = new URL(String(url), 'http://localhost')
      if (parsed.pathname === SKILLS_URL) return failureResponse('SKILL_STALE', '技能在读取后发生了变化。')
      return responseOf({})
    }
    const errorNodes = flatten(await settle(errorHarness.harness, () => errorHarness.harness.render(errorHarness.h(errorHarness.view.__internals.SkillsPage, { templates: [] }))))
    const errorBox = errorNodes.find((node) => node.props?.['data-vibe-error'] !== undefined)
    assert.ok(errorBox !== undefined, '读失败给错误框')
    ok('错误态：失败信封按 code 显示错误框')
  }
  globalThis.fetch = originalFetch

  // 7) 页面注册表：技能页可被壳按 page id 渲染（切页由组合根持有，不改左栏座位）。
  {
    globalThis.fetch = skillStub
    const pageHarness = harnessFor()
    const rendered = await settle(pageHarness.harness, () => pageHarness.harness.render(pageHarness.view.__internals.renderPage('skills', { templates })))
    const pageNodes = flatten(rendered)
    assert.ok(pageNodes.some((node) => node.props?.['data-vibe-skills-page'] !== undefined), 'renderPage("skills") 渲染技能页')
    assert.equal(pageHarness.view.__internals.capabilityOfPage('skills').id, 'skills')
    assert.deepEqual(pageHarness.view.__internals.capabilitiesForPanel(pageHarness.view.__internals.PANEL_KEY).map((capability) => capability.id), ['projects', 'skills', 'sync'])
    ok('页面注册表：技能页按 page id 渲染；同面板能力「项目 / 技能」顺序稳定')
  }
}


console.log('31. 资源根跨设备同步（R-115 / 提案 0114）')
{
  // 1) 纯函数：差异归一 / 默认选择 / 冲突未选完 / 提交信封按方向拆分。
  const planPayload = {
    format: 'vibe-sync-plan/v1',
    planDigest: 'digest-plan-1',
    checkedAt: '2026-12-02T00:00:00.000Z',
    remote: { url: 'https://nas.lan:5006/vibe-studio', username: 'fabler', exists: true },
    local: { files: 3, bytes: 2048, dirs: 1 },
    baseline: { files: 3, syncedAt: '2026-12-01T10:00:00.000Z', stale: false },
    groups: {
      push: [{ rel: 'skills/a/SKILL.md', kind: 'update', size: 100 }],
      pull: [{ rel: 'skills/b/SKILL.md', kind: 'add', size: 200 }],
      removeRemote: [{ rel: 'templates/old/template.json', size: 10 }],
      removeLocal: [{ rel: 'skills/c/SKILL.md', size: 10 }],
      conflicts: [{ rel: 'skills/d/SKILL.md', reason: 'both-changed', local: { size: 11 }, remote: { size: 22 } }],
      identical: [{ rel: 'skills/e/SKILL.md', size: 1 }],
    },
    summary: { push: 1, pull: 1, removeRemote: 1, removeLocal: 1, conflicts: 1, identical: 1 },
    notes: ['.history 只增不删：1 个版本文件按并集直接补齐'],
    skipped: [],
    baselineError: '',
  }
  const normalizedPlan = internals.normalizeSyncPlan(planPayload)
  assert.equal(normalizedPlan.data.planDigest, 'digest-plan-1')
  assert.equal(normalizedPlan.data.groups.conflicts[0].reason, 'both-changed')
  assert.equal(normalizedPlan.data.notes.length, 1)
  const initial = internals.initialSyncSelectionOf(normalizedPlan.data)
  assert.equal(initial.push['skills/a/SKILL.md'], true, '新增 / 修改默认勾选')
  assert.equal(initial.pull['skills/b/SKILL.md'], true)
  assert.equal(initial.removeRemote['templates/old/template.json'] === undefined, true, '删除默认不勾选')
  assert.equal(initial.removeLocal['skills/c/SKILL.md'] === undefined, true)
  assert.equal(initial.conflicts['skills/d/SKILL.md'], '', '冲突没有默认侧')
  assert.deepEqual(internals.unresolvedSyncConflictsOf(normalizedPlan, initial), ['skills/d/SKILL.md'])
  const pushBlocked = internals.syncApplyPayloadOf(normalizedPlan, initial, 'push')
  const pullBlocked = internals.syncApplyPayloadOf(normalizedPlan, initial, 'pull')
  assert.equal(pushBlocked.conflicts.length, 0)
  assert.equal(pushBlocked.total, 1, '推送方向 = 已勾选的 push（删除默认不勾、冲突未选侧不算）')
  assert.equal(pullBlocked.total, 1, '拉取方向 = 已勾选的 pull（本地删除默认不勾）')
  const chosen = internals.chooseSyncConflict(initial, 'skills/d/SKILL.md', 'remote')
  assert.deepEqual(internals.unresolvedSyncConflictsOf(normalizedPlan, chosen), [])
  const pullPayload = internals.syncApplyPayloadOf(normalizedPlan, chosen, 'pull')
  assert.deepEqual(pullPayload.conflicts, [{ rel: 'skills/d/SKILL.md', choose: 'remote' }])
  assert.equal(pullPayload.total, 2, '拉取方向把「用远端」的冲突算进来')
  const pushPayload = internals.syncApplyPayloadOf(normalizedPlan, internals.chooseSyncConflict(initial, 'skills/d/SKILL.md', 'local'), 'push')
  assert.deepEqual(pushPayload.conflicts, [{ rel: 'skills/d/SKILL.md', choose: 'local' }])
  assert.equal(internals.formatSyncBytes(0), '0 B')
  assert.equal(internals.formatSyncBytes(2048), '2.0 KB')
  assert.equal(internals.formatSyncBytes(4.6 * 1024 * 1024), '4.6 MB')
  // 状态读面归一：未知字段（例如 secret 若被误传）不进入视图状态。
  const normalizedState = internals.normalizeSyncState({
    enabled: true,
    remote: { url: 'https://nas.lan/x', username: 'u', hasSecret: true, configured: true, secret: 'SHOULD-NOT-APPEAR' },
    baseline: { files: 3, syncedAt: '2026-12-01T10:00:00.000Z', stale: false },
    lastRun: { syncedAt: '', counts: null, failed: 0 },
    backupsRoot: '/tmp/backups',
  })
  assert.equal(JSON.stringify(normalizedState).includes('SHOULD-NOT-APPEAR'), false, '状态归一不携带凭据')
  assert.equal(normalizedState.remote.hasSecret, true)
  // host 的日志行是 `{ n, text }`：只认字符串会让面板一直「（还没有执行日志）」，即使任务早有日志。
  const objectLineSyncJob = internals.normalizeSyncJob({
    jobId: 'sync:apply-1',
    status: 'running',
    next: 4,
    lines: [
      { n: 1, text: '开始执行：推送 2 · 拉取 0 · 远端删除 0 · 本地删除 0' },
      { n: 2, text: '推送 skills/a/SKILL.md' },
    ],
  })
  assert.deepEqual(objectLineSyncJob.lines, [
    '开始执行：推送 2 · 拉取 0 · 远端删除 0 · 本地删除 0',
    '推送 skills/a/SKILL.md',
  ], '同步日志行取 {n,text}.text')
  // 配置卡片第三块：syncEnabled 的取值与写操作（R-115）
  assert.deepEqual(internals.syncSettingsOf({ value: { syncEnabled: true } }), { enabled: true })
  assert.deepEqual(internals.syncSettingsOf({ value: {} }), { enabled: false })
  assert.deepEqual(internals.saveSyncOpsOf({ enabled: true }), [{ op: 'set', path: ['syncEnabled'], value: true }])
  assert.deepEqual(internals.saveSyncOpsOf({}), [{ op: 'set', path: ['syncEnabled'], value: false }])
  ok('配置卡片：syncEnabled 取值与写操作形状（只写开关；远端地址 / 凭据不进 profile）')

  ok('同步视图纯函数：默认选择 / 冲突未选完 / 按方向拆信封 / 归一不带凭据')

  // 2) 页面：状态 + 差异渲染；冲突未选完时动作按钮禁用；选完之后 POST 按方向带 conflicts。
  const syncCalls = []
  const syncStub = async (url, init) => {
    const parsed = new URL(String(url), 'http://localhost')
    const method = (init ?? {}).method ?? 'GET'
    syncCalls.push({ path: parsed.pathname, method, body: (init ?? {}).body })
    if (parsed.pathname === '/dsh-vibe-studio/sync') {
      return responseOf({
        enabled: true,
        remote: { url: 'https://nas.lan:5006/vibe-studio', username: 'fabler', hasSecret: true, configured: true, updatedAt: '', fallback: '' },
        baseline: { files: 3, syncedAt: '2026-12-01T10:00:00.000Z', stale: false },
        lastRun: { syncedAt: '', counts: null, failed: 0 },
        backupsRoot: '/tmp/backups',
      })
    }
    if (parsed.pathname === '/dsh-vibe-studio/sync/plan') return responseOf(planPayload)
    if (parsed.pathname === '/dsh-vibe-studio/sync/operations/apply') return responseOf({ jobId: 'sync:apply-1' })
    if (parsed.pathname === '/dsh-vibe-studio/sync/operations/remote') {
      return responseOf({ remote: { url: 'https://nas.lan:5006/vibe-studio-2', username: 'fabler', hasSecret: true, configured: true }, baselineReset: true })
    }
    if (parsed.pathname === '/dsh-vibe-studio/sync/jobs') {
      return responseOf({ jobId: 'sync:apply-1', status: 'done', next: 1, lines: ['拉取 skills/b/SKILL.md'], result: { counts: { pull: 1 }, failed: [], snapshot: '/tmp/backups/1' } })
    }
    return failureResponse('NOT_FOUND', '未桩的路由：' + parsed.pathname)
  }
  const originalFetchSync = globalThis.fetch
  globalThis.fetch = syncStub
  const harness = createRuntime()
  const view = definition.factory(() => harness.runtime)
  const h = harness.runtime.createElement
  const renderSync = () => harness.render(h(view.__internals.SyncPage))
  let nodes = flatten(await settle(harness, renderSync))
  const syncPageRoot = nodes.find((node) => node.props?.['data-vibe-sync-page'] !== undefined)
  assert.ok(syncPageRoot !== undefined, '渲染同步页')
  // 滚动层的回归守卫：页根必须是 `.vibe-root`（工作台同一条滚动层）。写成 height:100% 的普通块时，
  // 宿主 `.centerCol` 的 overflow:hidden 会把超出面板的内容直接裁掉——页面滚不动。
  assert.equal(syncPageRoot.props.className, 'vibe-root', '页根是滚动层 .vibe-root')
  assert.ok(nodes.some((node) => node.props?.['data-vibe-sync-status'] !== undefined), '远端状态行')
  const settingsButton = nodes.find((node) => node.props?.['data-vibe-sync-settings'] !== undefined)
  assert.ok(settingsButton !== undefined, '页面提供「设置」入口')
  assert.equal(settingsButton.props.disabled, false, '开启且已配置时「设置」可用')
  const conflictRow = nodes.find((node) => node.props?.['data-vibe-sync-rel'] === 'skills/d/SKILL.md')
  assert.ok(conflictRow !== undefined, '冲突行按 rel 渲染')
  const pushButton = nodes.find((node) => node.props?.['data-vibe-sync-push'] !== undefined)
  const pullButton = nodes.find((node) => node.props?.['data-vibe-sync-pull'] !== undefined)
  assert.equal(pushButton.props.disabled, true, '冲突未选完：推送按钮禁用')
  assert.equal(pullButton.props.disabled, true, '冲突未选完：拉取按钮禁用')
  assert.ok(textOf(nodes).includes('还有 1 个冲突没选一侧'), '按钮禁用时给出原因')
  ok('同步页：滚动层 + 状态行 + 设置入口 + 差异 + 冲突行；冲突未选完时两个动作按钮禁用并给原因')

  // 2b) 设置收进弹窗：点「设置」只开弹层，字段与保存动作都在弹层里（页面上不再有远端卡片表单）。
  settingsButton.props.onClick()
  nodes = flatten(await settle(harness, renderSync))
  assert.ok(nodes.some((node) => node.props?.['data-vibe-sync-dialog'] !== undefined), '点「设置」打开弹窗')
  assert.equal(nodes.some((node) => node.props?.['data-vibe-sync-status'] !== undefined), true, '弹窗打开时页面状态行仍在（弹层不换页）')
  const urlField = nodes.find((node) => node.props?.['data-vibe-field'] === 'sync-remote-url')
  const userField = nodes.find((node) => node.props?.['data-vibe-field'] === 'sync-remote-user')
  const secretField = nodes.find((node) => node.props?.['data-vibe-field'] === 'sync-remote-secret')
  assert.ok(urlField !== undefined && userField !== undefined && secretField !== undefined, '弹窗有地址 / 用户 / 密码三个字段')
  assert.equal(secretField.props.value, '', '密码框不回填已保存的凭据')
  urlField.props.onChange({ target: { value: 'https://nas.lan:5006/vibe-studio-2' } })
  // 改完字段要重新渲染再点保存：saveRemote 闭包里的 draft 属于上一次渲染。
  nodes = flatten(await settle(harness, renderSync))
  const saveButton = nodes.find((node) => node.props?.['data-vibe-sync-remote-save'] !== undefined)
  saveButton.props.onClick()
  await settle(harness, renderSync)
  const saveCall = syncCalls.find((call) => call.path === '/dsh-vibe-studio/sync/operations/remote')
  assert.ok(saveCall !== undefined, '点保存会 POST /sync/operations/remote')
  const saveBody = JSON.parse(String(saveCall.body))
  assert.equal(saveBody.url, 'https://nas.lan:5006/vibe-studio-2', '保存带上弹窗里改过的地址')
  assert.equal(saveBody.username, 'fabler')
  assert.equal(saveBody.secret, '')
  nodes = flatten(await settle(harness, renderSync))
  assert.equal(nodes.some((node) => node.props?.['data-vibe-sync-dialog'] !== undefined), false, '保存成功后弹窗关闭')
  ok('同步设置弹窗：设置入口 / 三字段 / 保存请求 / 保存后关闭；凭据不回填')

  // 3) 选「用远端」→ 按钮可用 → 点拉取 → POST 信封带 planDigest + 勾选的 pull + 冲突选择。
  const radios = nodes.filter((node) => node.props?.type === 'radio' && node.props?.name === 'sync-conflict-skills/d/SKILL.md')
  assert.equal(radios.length, 2, '冲突行有「用本地 / 用远端」两个单选')
  radios[1].props.onChange()
  nodes = flatten(await settle(harness, renderSync))
  const pullAfter = nodes.find((node) => node.props?.['data-vibe-sync-pull'] !== undefined)
  assert.equal(pullAfter.props.disabled, false, '选完一侧后拉取按钮可用')
  const pushAfter = nodes.find((node) => node.props?.['data-vibe-sync-push'] !== undefined)
  assert.equal(pushAfter.props.disabled, false, '「用远端」只影响拉取方向；推送方向仍有默认勾选的 push 条目 → 可用')
  pullAfter.props.onClick()
  await settle(harness, renderSync)
  const applyCall = syncCalls.find((call) => call.path === '/dsh-vibe-studio/sync/operations/apply')
  assert.ok(applyCall !== undefined, '点拉取会 POST apply')
  const applyBody = JSON.parse(String(applyCall.body))
  assert.equal(applyBody.planDigest, 'digest-plan-1')
  assert.deepEqual(applyBody.conflicts, [{ rel: 'skills/d/SKILL.md', choose: 'remote' }])
  assert.deepEqual(applyBody.push, [], '拉取方向不带推送条目')
  assert.equal(Array.isArray(applyBody.pull), true)
  ok('同步页动作：选边后按钮可用；POST apply 带 planDigest + 冲突选择 + 该方向的条目')

  const pollPlan = {
    format: 'vibe-sync-plan/v1',
    remote: { url: 'https://nas.lan:5006/vibe-studio', username: 'fabler', exists: true, reachable: true },
    baseline: { files: 0, syncedAt: '', stale: false },
    local: { files: 1, bytes: 4, dirs: 0 },
    groups: {
      push: [{ rel: 'skills/a/SKILL.md', size: 4 }],
      pull: [],
      removeRemote: [],
      removeLocal: [],
      conflicts: [],
      identical: [],
    },
    summary: { push: 1, pull: 0, removeRemote: 0, removeLocal: 0, conflicts: 0, identical: 0 },
    notes: [],
    skipped: [],
    baselineError: '',
    planDigest: 'digest-poll',
  }
  // 3b) 轮询必须自驱：首轮没有新日志（任务还在跑）时也要续下一轮。
  // 旧写法把 setTimeout 只排一次、依赖 [job.id, job.status, job.lines.length]：
  // 首轮恰好没有新行时依赖不变，effect 不重跑，计时器不再续期 —— 界面永久停在「（还没有执行日志）」。
  {
    const clock = fakePollTimers()
    let pollRounds = 0
    globalThis.fetch = async (url, init) => {
      const parsed = new URL(String(url), 'http://localhost')
      const method = (init ?? {}).method ?? 'GET'
      syncCalls.push({ path: parsed.pathname, method, body: (init ?? {}).body })
      if (parsed.pathname === '/dsh-vibe-studio/sync') {
        return responseOf({
          enabled: true,
          remote: { url: 'https://nas.lan:5006/vibe-studio', username: 'fabler', hasSecret: true, configured: true, updatedAt: '', fallback: '' },
          baseline: { files: 0, syncedAt: '', stale: false },
          lastRun: { syncedAt: '', counts: null, failed: 0 },
          backupsRoot: '',
        })
      }
      if (parsed.pathname === '/dsh-vibe-studio/sync/plan') return responseOf(pollPlan)
      if (parsed.pathname === '/dsh-vibe-studio/sync/operations/apply') return responseOf({ jobId: 'sync:apply-poll' })
      if (parsed.pathname === '/dsh-vibe-studio/sync/jobs') {
        pollRounds += 1
        // 第一轮：任务刚开始，一行日志都还没有（这正是旧代码停摆的那一刻）。
        if (pollRounds === 1) {
          return responseOf({ jobId: 'sync:apply-poll', status: 'running', next: 1, lines: [] })
        }
        return responseOf({
          jobId: 'sync:apply-poll',
          status: 'done',
          next: 3,
          lines: [{ n: 2, text: '推送 skills/a/SKILL.md' }, { n: 3, text: '完成：推送 1。' }],
          result: { counts: { push: 1 }, failed: [], snapshot: '' },
        })
      }
      return failureResponse('NOT_FOUND', '未桩的路由：' + parsed.pathname)
    }
    const pollHarness = createRuntime()
    const pollView = definition.factory(() => pollHarness.runtime)
    const renderPoll = () => pollHarness.render(pollHarness.runtime.createElement(pollView.__internals.SyncPage))
    let pollNodes = flatten(await settle(pollHarness, renderPoll))
    pollNodes.find((node) => node.props?.['data-vibe-sync-push'] !== undefined).props.onClick()
    pollNodes = flatten(await settle(pollHarness, renderPoll))
    assert.equal(textOf(pollNodes).includes('（还没有执行日志）'), true, '起任务但还没有日志时显示占位文案')
    assert.equal(clock.pending().length, 1, '起任务后挂上第一次轮询')
    await clock.fire()
    pollNodes = flatten(await settle(pollHarness, renderPoll))
    assert.equal(pollRounds, 1, '第一次轮询已发出')
    assert.equal(clock.pending().length, 1, '首轮没有新日志仍要续下一轮（旧写法在这里永久停摆）')
    await clock.fire()
    pollNodes = flatten(await settle(pollHarness, renderPoll))
    assert.equal(pollRounds, 2, '第二轮轮询发出并拿到终态')
    assert.ok(textOf(pollNodes).includes('推送 skills/a/SKILL.md'), '终态日志行渲染出来（{n,text} 已转文本）')
    assert.ok(textOf(pollNodes).includes('同步完成'), '终态给结论：' + textOf(pollNodes).slice(0, 80))
    assert.equal(clock.pending().length, 0, '终态之后不再续期（不空转）')
    pollHarness.unmount()
    clock.restore()
    globalThis.fetch = syncStub
    harness.unmount()
    ok('轮询自驱：首轮空日志继续轮 → 第二轮拿到终态与日志行；终态停轮；卸载清计时器')
  }

  // 3c) 任务失败要把 host 的错误码与提示显示出来（否则只剩一句「同步失败：看错误与日志」）。
  {
    const clock = fakePollTimers()
    const failMessage = '远端集合不存在，而这个 WebDAV 不允许直接新建它（MKCOL 405）：先在 NAS 上把该目录建好（共享根通常不能在 WebDAV 里新建），或把地址改成已存在共享下的子目录。'
    globalThis.fetch = async (url, init) => {
      const parsed = new URL(String(url), 'http://localhost')
      const method = (init ?? {}).method ?? 'GET'
      syncCalls.push({ path: parsed.pathname, method, body: (init ?? {}).body })
      if (parsed.pathname === '/dsh-vibe-studio/sync') {
        return responseOf({
          enabled: true,
          remote: { url: 'http://nas:5005/vibe-studio', username: 'fabler', hasSecret: true, configured: true, updatedAt: '', fallback: '' },
          baseline: { files: 0, syncedAt: '', stale: false },
          lastRun: { syncedAt: '', counts: null, failed: 0 },
          backupsRoot: '',
        })
      }
      if (parsed.pathname === '/dsh-vibe-studio/sync/plan') return responseOf(pollPlan)
      if (parsed.pathname === '/dsh-vibe-studio/sync/operations/apply') return responseOf({ jobId: 'sync:apply-fail' })
      if (parsed.pathname === '/dsh-vibe-studio/sync/jobs') {
        return responseOf({
          jobId: 'sync:apply-fail',
          status: 'failed',
          next: 2,
          lines: [{ n: 1, text: '开始执行：推送 1 · 拉取 0 · 远端删除 0 · 本地删除 0' }],
          error: { code: 'SYNC_REMOTE_MISSING', message: failMessage },
        })
      }
      return failureResponse('NOT_FOUND', '未桩的路由：' + parsed.pathname)
    }
    const failHarness = createRuntime()
    const failView = definition.factory(() => failHarness.runtime)
    const renderFail = () => failHarness.render(failHarness.runtime.createElement(failView.__internals.SyncPage))
    let failNodes = flatten(await settle(failHarness, renderFail))
    failNodes.find((node) => node.props?.['data-vibe-sync-push'] !== undefined).props.onClick()
    failNodes = flatten(await settle(failHarness, renderFail))
    await clock.fire()
    failNodes = flatten(await settle(failHarness, renderFail))
    const errorBox = failNodes.find((node) => node.props?.['data-vibe-error'] === 'SYNC_REMOTE_MISSING')
    assert.ok(errorBox !== undefined, '失败任务显示错误框（data-vibe-error = 错误码）')
    assert.ok(textOf(failNodes).includes('先在 NAS 上把该目录建好'), '错误框显示 host 的具体原因')
    assert.ok(textOf(failNodes).includes('先在 NAS 上建好目录'), '错误框显示该错误码的处理提示')
    assert.equal(clock.pending().length, 0, '失败终态不再轮询')
    failHarness.unmount()
    assert.equal(clock.timers.every((timer) => timer.cleared === true), true, '卸载时清掉计时器（不留悬挂轮询）')
    clock.restore()
    globalThis.fetch = syncStub
    ok('任务失败：错误码 + 原因 + 处理提示显示出来，终态停止轮询')
  }

  // 4) 关闭 / 未配置两种空态；未配置时不发计划请求。
  {
    globalThis.fetch = async (url, init) => {
      const parsed = new URL(String(url), 'http://localhost')
      syncCalls.push({ path: parsed.pathname, method: (init ?? {}).method ?? 'GET', body: (init ?? {}).body })
      return responseOf({
        enabled: false,
        remote: { url: '', username: '', hasSecret: false, configured: false, updatedAt: '', fallback: '' },
        baseline: { files: 0, syncedAt: '', stale: false },
        lastRun: { syncedAt: '', counts: null, failed: 0 },
        backupsRoot: '',
      })
    }
    const disabledCalls = syncCalls.length
    const disabledHarness = createRuntime()
    const disabledView = definition.factory(() => disabledHarness.runtime)
    const renderDisabled = () => disabledHarness.render(disabledHarness.runtime.createElement(disabledView.__internals.SyncPage))
    const disabledNodes = flatten(await settle(disabledHarness, renderDisabled))
    assert.ok(disabledNodes.some((node) => node.props?.['data-vibe-sync-disabled'] !== undefined), '关闭态给出说明')
    const disabledSettings = disabledNodes.find((node) => node.props?.['data-vibe-sync-settings'] !== undefined)
    assert.equal(disabledSettings.props.disabled, true, '关闭态「设置」禁用（operation 会回 SYNC_DISABLED）')
    assert.equal(syncCalls.slice(disabledCalls).some((call) => call.path === '/dsh-vibe-studio/sync/plan'), false, '关闭态不读差异')
    ok('同步页关闭态：说明 + 不读差异（回滚杠杆）')
  }
  {
    globalThis.fetch = async (url) => {
      const parsed = new URL(String(url), 'http://localhost')
      syncCalls.push({ path: parsed.pathname, method: 'GET', body: undefined })
      return responseOf({
        enabled: true,
        remote: { url: '', username: '', hasSecret: false, configured: false, updatedAt: '', fallback: '' },
        baseline: { files: 0, syncedAt: '', stale: false },
        lastRun: { syncedAt: '', counts: null, failed: 0 },
        backupsRoot: '',
      })
    }
    const unconfiguredHarness = createRuntime()
    const unconfiguredView = definition.factory(() => unconfiguredHarness.runtime)
    const renderUnconfigured = () => unconfiguredHarness.render(unconfiguredHarness.runtime.createElement(unconfiguredView.__internals.SyncPage))
    const nodesUnconfigured = flatten(await settle(unconfiguredHarness, renderUnconfigured))
    assert.ok(nodesUnconfigured.some((node) => node.props?.['data-vibe-sync-unconfigured'] !== undefined), '未配置态给配置入口')
    const configureButton = nodesUnconfigured.find((node) => node.props?.['data-vibe-sync-configure'] !== undefined)
    assert.ok(configureButton !== undefined)
    configureButton.props.onClick()
    const openedNodes = flatten(await settle(unconfiguredHarness, renderUnconfigured))
    assert.ok(openedNodes.some((node) => node.props?.['data-vibe-sync-dialog'] !== undefined), '「配置远端」打开同一个设置弹窗')
    ok('同步页未配置态：给「配置远端」入口')
  }
  globalThis.fetch = originalFetchSync
}

console.log('37. 主题令牌与注册表（R-116 / 提案 0115）')
{
  const css = internals.themeCssText()
  assert.ok(css.startsWith('body {'), '默认令牌块必须挂在 body 上，实际开头：' + css.slice(0, 40))
  assert.equal(css.includes(':root'), false, '令牌块不能写到 :root（宿主令牌在 body，变量只向下继承）')
  assert.equal(css.includes('html {'), false, '令牌块不能写到 html')
  for (const name of internals.VIBE_THEME_TOKEN_NAMES) {
    assert.ok(css.includes(name + ':'), '主题 CSS 缺少契约令牌：' + name)
  }
  assert.ok(internals.VIBE_THEME_TOKEN_NAMES.length >= 60, '令牌契约至少覆盖 60 个语义值')
  ok('themeCssText：默认块用 body 选择器，包含全部 ' + internals.VIBE_THEME_TOKEN_NAMES.length + ' 个契约令牌')

  const styleFaces = {
    BASE_STYLES: internals.BASE_STYLES,
    PROJECTS_STYLES: internals.PROJECTS_STYLES,
    TASKS_STYLES: internals.TASKS_STYLES,
    SKILLS_STYLES: internals.SKILLS_STYLES,
    SYNC_STYLES: internals.SYNC_STYLES,
    REMOTE_STYLES: internals.REMOTE_STYLES,
    SKETCHES_STYLES: internals.SKETCHES_STYLES,
  }
  for (const [name, css] of Object.entries(styleFaces)) {
    const text = String(css)
    assert.equal(text.includes('var(--dsw-'), false, name + ' 仍直接消费宿主 --dsw-*')
    assert.equal(text.includes('var(--dsh-'), false, name + ' 仍直接消费宿主 --dsh-*')
    assert.equal(
      /var\(--vibe-(?!ui-)[a-z0-9-]+\s*,/.test(text),
      false,
      name + ' 仍给 --vibe-* 写 fallback',
    )
    assert.equal(
      /(?:#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\()/.test(text),
      false,
      name + ' 仍有裸色值',
    )
  }
  ok('全部样式面：不直引宿主令牌 / 主题令牌不写 fallback / 无裸色值')

  const initialThemes = internals.listThemes()
  assert.equal(initialThemes[0].id, 'dsh')
  assert.equal(initialThemes[0].label, '跟随 DSH')
  assert.equal(typeof initialThemes[0].description, 'string')
  ok('listThemes：默认主题 dsh 永远在第一位')

  assert.equal(
    internals.registerTheme({
      id: 'probe',
      label: '探针主题',
      description: '只用于 client 探针',
      tokens: { '--vibe-accent': 'rgb(1 2 3)', '--vibe-nope': 'red', '--vibe-danger': 'red; }' },
    }),
    true,
  )
  const themeCss = internals.themeCssText()
  const probeBlock = themeCss.slice(themeCss.indexOf("body[data-vibe-theme='probe']"))
  assert.ok(probeBlock.includes('--vibe-accent: rgb(1 2 3);'), '主题覆盖块应包含覆盖值')
  assert.equal(probeBlock.includes('--vibe-nope'), false, '未知令牌键必须被忽略')
  assert.equal(probeBlock.includes('--vibe-danger'), false, '非法令牌值必须被忽略')
  assert.equal(probeBlock.includes('--vibe-surface-1:'), false, '主题只生成覆盖项，不重复整份契约')
  assert.ok(internals.listThemes().some((theme) => theme.id === 'probe' && theme.label === '探针主题'))
  ok('registerTheme：合法覆盖生成 body[data-vibe-theme] 块，未知键 / 非法值被忽略')

  assert.equal(internals.registerTheme({ id: 'Bad_ID', tokens: {} }), false)
  assert.equal(internals.registerTheme({ id: 'dsh', tokens: {} }), false)
  assert.equal(internals.registerTheme(null), false)
  assert.equal(
    internals.registerTheme({ id: 'probe-bad', label: '坏的', tokens: { '--vibe-danger': 'rgb(1 2 3)' } }),
    true,
  )
  assert.ok(internals.themeCssText().includes("body[data-vibe-theme='probe-bad']"))
  ok('registerTheme：非法 id / 保留 id dsh / 非对象被拒，空覆盖主题也不报错')

  const realDocument = globalThis.document
  const realGetComputedStyle = globalThis.getComputedStyle
  const realLocalStorage = globalThis.localStorage
  const body = { dataset: {} }
  globalThis.document = { body }
  globalThis.getComputedStyle = () => ({
    getPropertyValue(name) {
      return name === '--vibe-accent' ? 'rgb(1, 2, 3)' : ''
    },
  })
  const storage = {
    value: '',
    getItem() { return this.value },
    setItem(key, next) { this.value = key + '=' + next },
  }
  globalThis.localStorage = storage

  assert.equal(internals.applyTheme('nope'), 'dsh', '未知 id 回退 dsh')
  assert.equal(body.dataset.vibeTheme, 'dsh')
  assert.equal(internals.applyTheme('probe'), 'probe')
  assert.equal(body.dataset.vibeTheme, 'probe')
  assert.equal(internals.activeThemeId(), 'probe')
  assert.equal(internals.resolvedTokenOf('--vibe-accent'), 'rgb(1, 2, 3)')
  assert.equal(internals.resolvedTokenOf('--vibe-unknown'), '')
  assert.equal(storage.value, '', '默认 persist=false 不写 localStorage')
  internals.applyTheme('probe', { persist: true })
  assert.equal(storage.value, 'dsh-vibe-studio/theme=probe', 'persist=true 才写持久化键')
  ok('applyTheme / activeThemeId / resolvedTokenOf：只改 body.dataset，未知 id 回退，持久化显式开启')

  globalThis.document = realDocument
  globalThis.getComputedStyle = realGetComputedStyle
  globalThis.localStorage = realLocalStorage
  if (realDocument === undefined) delete globalThis.document
  if (realGetComputedStyle === undefined) delete globalThis.getComputedStyle
  if (realLocalStorage === undefined) delete globalThis.localStorage
  assert.equal(internals.resolvedTokenOf('--vibe-accent'), '', '没有 document 时返回空串（调用方只丢高亮）')
  internals.applyTheme('dsh')
  ok('resolvedTokenOf：没有 document 时返回空串，不抛')
}


// —— 会话视图「项目」（R-117 / 提案 0116）——
console.log('会话视图「项目」：座位 / 场景 / 待办 / 技能动作 / 渲染')
{
  const deepEqual = (left, right, message) => assert.deepEqual(left, right, message)
  assert.equal(internals.SESSION_PROJECT_SLOT, 'conversation.view', '座位 = 宿主 conversation.view')
  assert.equal(internals.SESSION_PROJECT_VIEW_ID, 'vibe-project')
  assert.equal(internals.SESSION_PROJECT_VIEW_ORDER, 50)
  assert.equal(internals.SESSION_PROJECT_VIEW_LABEL, '项目', '标签固定两字（88px tab 单元）')
  assert.equal(internals.SESSION_TODO_LIMIT, 6, '待办一屏 6 条（用户拍板）')
  assert.equal(internals.sessionProjectNameOf('/tmp/a/b/'), 'b', '项目名 = 路径尾段')
  assert.equal(internals.sessionProjectNameOf(''), '')
  deepEqual(internals.SESSION_PROJECT_STATES, ['no-cwd', 'loading', 'unavailable', 'unmanaged', 'default'])
  ok('常量：座位身份 / 标签 / 一屏条数 / 项目名尾段')

  assert.equal(internals.sessionProjectStateOf({ path: '', phase: 'idle', detail: null }), 'no-cwd', '没有 cwd → 空态')
  assert.equal(internals.sessionProjectStateOf({ path: '/p', phase: 'loading', detail: null }), 'loading')
  assert.equal(internals.sessionProjectStateOf({ path: '/p', phase: 'error', detail: null }), 'unavailable')
  assert.equal(internals.sessionProjectStateOf({ path: '/p', phase: 'ready', detail: null }), 'unavailable', 'ready 但没详情 = 读面不可用')
  assert.equal(internals.sessionProjectStateOf({ path: '/p', phase: 'ready', detail: { managed: true } }), 'default')
  assert.equal(internals.sessionProjectStateOf({ path: '/p', phase: 'ready', detail: { managed: false } }), 'unmanaged', '任意目录只影响待办区')
  assert.equal(internals.sessionProjectStateOf({ path: '/p', phase: 'refreshing', detail: { managed: true } }), 'default', '刷新时保留旧数据可见')
  ok('场景判定：no-cwd / loading / unavailable / unmanaged / default 五态')

  const items = []
  for (let index = 0; index < 10; index += 1) {
    items.push({ id: 'task:' + String(index), kind: 'task', taskId: String(index), title: 'T' + String(index), statusGroup: index < 4 ? 'backlog' : (index < 7 ? 'review' : 'ready'), revision: 1 })
  }
  const todos = internals.sessionTodoRowsOf({ items, counts: { todo: 4, review: 3, ready: 3 }, hidden: 0 }, internals.SESSION_TODO_LIMIT)
  assert.equal(todos.rows.length, 6, '一屏只画 6 条（host 已排好序，前端只截断）')
  assert.equal(todos.rows[0].title, 'T0', '顺序原样保留：待办 → 待复核 → 就绪')
  assert.equal(todos.hidden, 4, '被截断的条数进 hidden（去工作台看全部）')
  deepEqual(todos.counts, { todo: 4, review: 3, ready: 3 })
  assert.equal(internals.sessionTodoRowsOf({ items, counts: { todo: 4 }, hidden: 2 }, 6).hidden, 6, 'host 的 hidden 与前端截断合并计数')
  assert.equal(internals.sessionTodoRowsOf(null, 6).rows.length, 0, '没有待办字段 → 空列表（不 throw）')
  assert.equal(internals.sessionStatusTextOf('review'), '待复核')
  assert.equal(internals.sessionStatusTextOf('weird'), 'weird')
  ok('待办：截断到 6 条 / hidden 合并 / 空形状安全 / 状态组文案')

  deepEqual(internals.sessionSkillActionsOf('linked').map((item) => item.action), ['to-copy', 'unlink'])
  deepEqual(internals.sessionSkillActionsOf('copy').map((item) => item.action), ['to-link', 'to-link-force', 'unlink'])
  deepEqual(internals.sessionSkillActionsOf('broken').map((item) => item.action), ['to-link', 'unlink'])
  deepEqual(internals.sessionSkillActionsOf('missing').map((item) => item.action), ['link', 'copy'])
  assert.equal(internals.sessionSkillActionsOf('copy')[1].label, '覆盖转链接（先备份）', '覆盖要显式说出来')
  assert.equal(internals.sessionSkillsModeTextOf('link'), '链接模式')
  assert.equal(internals.sessionSkillsModeTextOf('mixed'), '混合模式')
  assert.equal(internals.sessionSkillsModeTextOf(''), '还没装技能')
  ok('技能动作集：四态各一组（与技能页「项目」区块同口径）')

  deepEqual(internals.sessionSkillRequestOf('link', '/p', 'x'), { kind: 'link', body: { path: '/p', id: 'x', mode: 'link' } })
  deepEqual(internals.sessionSkillRequestOf('copy', '/p', 'x'), { kind: 'link', body: { path: '/p', id: 'x', mode: 'copy' } })
  deepEqual(internals.sessionSkillRequestOf('unlink', '/p', 'x'), { kind: 'unlink', body: { path: '/p', id: 'x' } })
  deepEqual(internals.sessionSkillRequestOf('to-link', '/p', 'x'), { kind: 'convert', body: { path: '/p', id: 'x', to: 'link', force: false } })
  deepEqual(internals.sessionSkillRequestOf('to-link-force', '/p', 'x'), { kind: 'convert', body: { path: '/p', id: 'x', to: 'link', force: true } }, '覆盖转链接带 force')
  deepEqual(internals.sessionSkillRequestOf('to-copy', '/p', 'x'), { kind: 'convert', body: { path: '/p', id: 'x', to: 'copy' } })
  assert.equal(internals.sessionSkillRequestOf('nope', '/p', 'x'), null)
  assert.equal(internals.sessionSkillRequestOf('link', '', 'x'), null, '缺路径不发请求')
  ok('动作 → 请求体：link / unlink / convert 三种 kind（HTTP 由注入的客户端发）')

  const view = {
    path: '/p',
    managed: true,
    skillsDir: '/p/.agents/skills',
    exists: true,
    mode: 'mixed',
    entries: [
      { id: 'a', name: 'A', state: 'linked', version: '1.0.0', linkTarget: '/lib/a' },
      { id: 'b', name: 'B', state: 'copy', version: '2', linkTarget: '' },
    ],
    available: ['b', 'c'],
  }
  const rows = internals.sessionSkillsRowsOf(view)
  deepEqual(rows.map((row) => row.id), ['a', 'b', 'c'], '已装在前、可装补后、同 id 不重复')
  assert.equal(rows[2].state, 'missing', '中央库有、本目录没装 → missing')
  assert.equal(internals.sessionSkillsRowsOf(null).length, 0, '空视图给空列表')
  assert.equal(internals.sessionSkillsLibraryEmptyOf({ entries: [], available: [] }), true, '库里没技能')
  assert.equal(internals.sessionSkillsLibraryEmptyOf({ entries: [{ state: 'linked' }], available: [] }), false, '有链接就不是空库')
  assert.equal(internals.sessionSkillsLibraryEmptyOf({ entries: [], available: ['x'] }), false, '有可装条目就不是空库')
  assert.equal(internals.sessionSkillsLibraryEmptyOf(null), false, 'null 视图不当空库（走别的降级分支）')
  ok('技能行与库空判定：四态行 / available 补齐 / 库空只在真没有可装时出现')

  // —— 座位注册契约 ——
  const registrations = []
  const services = []
  const makeCtx = (scope) => ({
    inject(list, callback) {
      services.push(list)
      callback(scope)
    },
  })
  internals.sessionProjectSeats.registered = false
  let warned = ''
  assert.equal(internals.registerSessionProjectView(makeCtx({ slots: { register: (options, component) => registrations.push({ options, component }) }, sessions: { list: {} } }), { warn: (message) => { warned = message } }), true)
  deepEqual(services[0], ['slots', 'sessions'], '只等这两个宿主服务')
  assert.equal(registrations.length, 1)
  assert.equal(registrations[0].options.name, 'conversation.view')
  assert.equal(registrations[0].options.id, 'vibe-project')
  assert.equal(registrations[0].options.order, 50)
  assert.equal(registrations[0].options.label(), '项目')
  assert.equal(registrations[0].options.inject('s1').sessionId, 's1', '座位自带会话身份')
  assert.equal(typeof registrations[0].component, 'function')
  assert.equal(internals.sessionProjectSeats.registered, true)

  internals.sessionProjectSeats.registered = false
  assert.equal(internals.registerSessionProjectView({ inject: (list, callback) => callback({ slots: { register: () => { throw new Error('不该注册') } } }) }, { warn: (message) => { warned = message } }), true)
  assert.equal(internals.sessionProjectSeats.registered, false, '没有 sessions 不注册（绝不半注册）')
  assert.ok(warned.includes('sessions'), '缺会话服务只 warn')
  // 宿主口径：先等槽出现（slots.inject），槽到了才 register
  const deferred = []
  let deferredRegistrations = 0
  internals.sessionProjectSeats.registered = false
  internals.registerSessionProjectView({
    inject: (list, callback) => callback({
      slots: {
        register: () => { deferredRegistrations += 1 },
        inject: (name, cb) => { deferred.push({ name, cb }) },
      },
      sessions: { list: {} },
    }),
  }, {})
  assert.equal(deferredRegistrations, 0, '先等 conversation.view 槽出现，不抢注册')
  assert.equal(deferred[0].name, 'conversation.view')
  deferred[0].cb()
  assert.equal(deferredRegistrations, 1, '槽出现后注册 body')
  assert.equal(internals.registerSessionProjectView({}, {}), false, '老宿主没有 inject → 返回 false，不抛')
  assert.equal(internals.registerSessionProjectView(null, {}), false)
  ok('座位注册：name/id/order/两字标签/inject 会话；缺 sessions 只 warn 不注册；缺服务不抛')

  // —— 渲染：三态 + 技能弹窗 ——
  const runtime = createRuntime()
  const viewDefinition = definition.factory(() => runtime.runtime)
  const vInternals = viewDefinition.__internals
  const h = runtime.runtime.createElement
  const byAttr = (tree, attr) => flatten(tree).filter((node) => node.props !== undefined && node.props !== null && node.props[attr] !== undefined)
  const firstByAttr = (tree, attr) => byAttr(tree, attr)[0]
  const sessions = {
    list: { getSnapshot: () => ({ byId: { s1: { id: 's1', cwd: '/tmp/proj' } }, projectionsBySession: {} }) },
    binding: () => undefined,
  }
  const savedStub = fetchStub
  let itemPayload = {
    path: '/tmp/proj',
    dirName: 'proj',
    managed: true,
    todos: {
      items: [
        { id: 'task:1', kind: 'task', taskId: '1', title: '写提案', statusGroup: 'review', revision: 1 },
        { id: 'task:2', kind: 'task', taskId: '2', title: '接技能弹窗', statusGroup: 'ready', revision: 1 },
      ],
      counts: { todo: 0, review: 1, ready: 1 },
      hidden: 0,
    },
    skillsState: {
      mode: 'mixed',
      entries: [{ id: 'project-ui', mode: 'linked' }, { id: 'project-status', mode: 'linked' }, { id: 'project-modules', mode: 'copy' }],
      installed: ['project-ui'],
    },
  }
  let itemFails = false
  const skillCalls = []
  let skillView = {
    path: '/tmp/proj',
    managed: true,
    skillsDir: '/tmp/proj/.agents/skills',
    exists: true,
    mode: 'link',
    entries: [{ id: 'project-ui', name: 'project-ui', state: 'linked', version: '1.4.0', linkTarget: '/lib/project-ui' }],
    available: ['vibe-studio-ship'],
  }
  const skillsClient = {
    readProject: (path) => {
      skillCalls.push({ kind: 'read', path })
      return Promise.resolve(skillView)
    },
    link: (body) => {
      skillCalls.push({ kind: 'link', body })
      return Promise.resolve({})
    },
    unlink: (body) => {
      skillCalls.push({ kind: 'unlink', body })
      return Promise.resolve({})
    },
    convert: (body) => {
      skillCalls.push({ kind: 'convert', body })
      return Promise.resolve({})
    },
    migrate: (body) => {
      skillCalls.push({ kind: 'migrate', body })
      return Promise.resolve(body.apply === true
        ? { applied: [{ id: 'project-modules' }], failed: [], changed: true }
        : { planned: 1, needsForce: 0, broken: [], importable: [], customized: [] })
    },
  }
  fetchStub = async (url) => {
    if (String(url).includes(ITEM_URL)) {
      if (itemFails) return failureResponse('NETWORK', 'host 不可达')
      return responseOf(itemPayload)
    }
    throw new Error('会话视图不该请求：' + url)
  }
  let opened = 0
  vInternals.bindSessionProjectSkills(skillsClient)
  vInternals.bindSessionProjectWorkbench(() => { opened += 1; return false })
  vInternals.sessionProjectSeats.sessions = sessions

  const renderSeat = () => runtime.render(h(vInternals.SessionProjectSeat, { sessionId: 's1' }))
  let tree = await settle(runtime, renderSeat)
  const root = firstByAttr(tree, 'data-vibe-sp-view')
  assert.equal(root.props['data-vibe-sp-state'], 'default', '被管理项目 → default')
  assert.ok(textOf(flatten(tree)).includes('待办 0'), '工具条给分组计数')
  assert.ok(textOf(flatten(tree)).includes('写提案'), '待办行来自 /projects/item 的 todos')
  assert.equal(byAttr(tree, 'data-vibe-sp-todo').length, 2)
  assert.ok(textOf(flatten(tree)).includes('链接 2'), '技能按钮带已链接条数')
  ok('渲染 default：分组计数 / 待办行 / 技能入口带链接条数')

  // 打开技能弹窗
  const openButton = firstByAttr(tree, 'data-vibe-sp-skills-open')
  assert.ok(openButton !== undefined, '工具条有技能按钮')
  openButton.props.onClick({})
  tree = await settle(runtime, renderSeat)
  assert.ok(firstByAttr(tree, 'data-vibe-sp-skills-dialog') !== undefined, '点了技能按钮 → 弹窗出现（同页覆盖层）')
  assert.equal(byAttr(tree, 'data-vibe-sp-skill').length, 2, '一行已装 + 一行可装')
  const rowMarks = byAttr(tree, 'data-vibe-sp-skill-mark')
  assert.equal(rowMarks.length, 2, '每行前面都有一个图标槽')
  const skillGlyph = flatten(rowMarks[0]).find((node) => node.props !== undefined && node.props !== null && node.props['data-vibe-studio-icon'] === 'skill')
  assert.ok(skillGlyph !== undefined, '行首用官方 skill-outline 字形（a-3）')
  assert.equal(skillGlyph.props.viewBox, '0 0 17 17', '几何按官方 17 viewBox')
  assert.ok(internals.PROJECTS_SESSION_STYLES.includes('.vibe-sp-skill-mark svg'), '图标槽有 svg 尺寸规则')
  assert.ok(internals.PROJECTS_SESSION_STYLES.includes('[data-vibe-sp-skill-state="broken"] .vibe-sp-skill-mark'), '断链行图标转警告色')
  assert.ok(!textOf(flatten(tree)).includes('/lib/project-ui'), '行里不再铺链接目标路径（v0.109.2）')
  ok('技能行只给名称 / id / 版本 / 状态 / 动作：相对链接路径不再铺在行里')
  ok('技能行图标：官方 skill-outline 字形（17 viewBox），断链 / 未安装按状态着色')
  assert.ok(textOf(flatten(tree)).includes('/tmp/proj/.agents/skills'), '落点行显示将写入的绝对路径（写盘前可见）')
  const installButton = flatten(tree).find((node) => node.props !== undefined && node.props !== null && node.props['data-vibe-sp-skill-action'] === 'link:vibe-studio-ship')
  assert.ok(installButton !== undefined, '可装行给「安装为链接」')
  installButton.props.onClick({})
  tree = await settle(runtime, renderSeat)
  const linkCall = skillCalls.find((call) => call.kind === 'link')
  assert.ok(linkCall !== undefined, '安装为链接 → 注入的 client.link')
  assert.equal(linkCall.body.path, '/tmp/proj')
  assert.equal(linkCall.body.mode, 'link')
  ok('技能弹窗：打开即读 /skills/project、显示落点、动作接到注入的客户端')

  const migrateButton = firstByAttr(tree, 'data-vibe-sp-migrate')
  migrateButton.props.onClick({})
  tree = await settle(runtime, renderSeat)
  const planCall = skillCalls.find((call) => call.kind === 'migrate' && call.body.apply !== true)
  assert.ok(planCall !== undefined, '批量转为链接先要计划（apply=false，不写盘）')
  assert.ok(firstByAttr(tree, 'data-vibe-sp-migrate-plan') !== undefined, '计划摊在弹窗里等确认')
  const applyButton = firstByAttr(tree, 'data-vibe-sp-migrate-apply')
  assert.ok(applyButton !== undefined)
  applyButton.props.onClick({})
  tree = await settle(runtime, renderSeat)
  const applyCall = skillCalls.filter((call) => call.kind === 'migrate' && call.body.apply === true)
  assert.equal(applyCall.length, 1, '确认后 apply=true 真正写盘')
  ok('批量迁移：先计划（apply=false）→ 确认 → apply=true')

  // 库空分支：中央库没有可装条目
  skillView = { path: '/tmp/proj', managed: true, skillsDir: '/tmp/proj/.agents/skills', exists: true, mode: 'none', entries: [], available: [] }
  const emptyHarness = createRuntime()
  const emptyDefinition = definition.factory(() => emptyHarness.runtime)
  const emptyH = emptyHarness.runtime.createElement
  let skillsPageOpened = 0
  const emptyTree = await settle(emptyHarness, () => emptyHarness.render(emptyH(emptyDefinition.__internals.SessionSkillsDialog, {
    path: '/tmp/proj',
    client: skillsClient,
    onOpenSkillsPage() { skillsPageOpened += 1 },
    onClose() {},
  })))
  assert.ok(textOf(flatten(emptyTree)).includes('中央库里还没有技能'), '库空时给一句引导，不列空行')
  const libraryButton = flatten(emptyTree).find((node) => node.props !== undefined && node.props !== null && node.props['data-vibe-sp-skills-library-open'] !== undefined)
  assert.ok(libraryButton !== undefined)
  libraryButton.props.onClick({})
  assert.equal(skillsPageOpened, 1, '「去技能页导入」接到组合根给的跳转')
  ok('库空分支：中央库里没有技能时只给「去技能页导入」引导')

  // —— 渲染：未纳管 / 读面失败 / 没有 cwd ——
  // 每个场景一个独立 factory 实例：模块作用域里的 hooks / 座位句柄属于各自的 harness。
  const sceneOf = () => {
    const harness = createRuntime()
    const sceneDefinition = definition.factory(() => harness.runtime)
    return { harness, sceneInternals: sceneDefinition.__internals, h: harness.runtime.createElement }
  }
  itemPayload = { path: '/tmp/proj', dirName: 'proj', managed: false, todos: { items: [], counts: {}, hidden: 0 }, skillsState: { mode: 'link', entries: [], installed: [] } }

  const unmanagedScene = sceneOf()
  const renderUnmanaged = () => unmanagedScene.harness.render(unmanagedScene.h(unmanagedScene.sceneInternals.SessionProjectView, { sessionId: 's1', sessions, skillsClient, onOpenWorkbench: () => { opened += 1; return false } }))
  const unmanagedTree = await settle(unmanagedScene.harness, renderUnmanaged)
  assert.equal(firstByAttr(unmanagedTree, 'data-vibe-sp-view').props['data-vibe-sp-state'], 'unmanaged', '没有 manifest → unmanaged（只影响待办区）')
  assert.ok(textOf(flatten(unmanagedTree)).includes('未纳管 · 非被管理项目'))
  const adoptButton = firstByAttr(unmanagedTree, 'data-vibe-sp-adopt')
  assert.ok(adoptButton !== undefined, '未纳管给「去纳管这个目录」')
  adoptButton.props.onClick({})
  const afterAdopt = await settle(unmanagedScene.harness, renderUnmanaged)
  assert.equal(opened, 1, '点了去纳管 → 走组合根注入的「切主页」动作')
  assert.ok(textOf(flatten(afterAdopt)).includes('工作台面板暂时打不开'), '切不过去时说清楚，不假装切了')
  ok('渲染 unmanaged：待办区说明 + 去纳管（切主页 / 拿不到就文字引导）')

  itemFails = true
  const failScene = sceneOf()
  const renderFail = () => failScene.harness.render(failScene.h(failScene.sceneInternals.SessionProjectView, { sessionId: 's1', sessions, skillsClient, onOpenWorkbench: () => false }))
  const failTree = await settle(failScene.harness, renderFail)
  assert.equal(firstByAttr(failTree, 'data-vibe-sp-view').props['data-vibe-sp-state'], 'unavailable', '读面失败 → unavailable')
  assert.ok(flatten(failTree).some((node) => node.props !== undefined && node.props !== null && node.props['data-vibe-error'] !== undefined), '错误框带 code（NETWORK）')
  ok('渲染 unavailable：读面失败给错误框 + 重试，聊天不受影响')

  const noCwdSessions = { list: { getSnapshot: () => ({ byId: {}, projectionsBySession: {} }) }, binding: () => undefined }
  const noCwdScene = sceneOf()
  const renderNoCwd = () => noCwdScene.harness.render(noCwdScene.h(noCwdScene.sceneInternals.SessionProjectView, { sessionId: 's1', sessions: noCwdSessions, skillsClient, onOpenWorkbench: () => false }))
  const noCwdTree = await settle(noCwdScene.harness, renderNoCwd)
  assert.equal(firstByAttr(noCwdTree, 'data-vibe-sp-view').props['data-vibe-sp-state'], 'no-cwd')
  assert.ok(textOf(flatten(noCwdTree)).includes('这个会话还没有工作目录'))
  ok('渲染 no-cwd：没有工作目录给空态，不白屏、不抛')

  fetchStub = savedStub
}

console.log('✔ client probe 通过：' + passed + ' 项断言')
