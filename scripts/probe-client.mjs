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
 * 21. 项目工作台（R-28，原 R-12 详情子页）：v0.19.1 起单页（无页内 tab）、v0.24.1 起上排两栏 =
 *     状态 + 待办（插件事实整块移入「设置」页，v0.19.2 起补齐差异也在那里）、状态库空 / 坏降级、
 *     技能补齐预填、刷新 / 转纳管、失败与计划不可用降级。
 * 22. 入口合并（R-20）：主页只剩「新建项目」，创建 / 纳管页头用模式切换互达；面板左下角「设置」占位。
 * 23. 能力导航与任务看板（R-22 / v0.16.0）：项目 / 任务导航切换、5 列分组、筛选、新建 / 移动 /
 *     冲突重拉 / 删除恢复、详情抽屉、错误码文案、model 纯函数与请求形状。
 * 24. 任务派单展示与交互（R-26 / v0.17.0）：页头 running/limit + 暂停、卡片「已派单」、
 *     抽屉会话 / 交给 DSH / 投递失败兜底、409 不重拉、未关联项目禁用、5s 轮询（可注入间隔）。
 * 25. 内容冲突提示与覆盖授权（R-31 / v0.24.0）：预览冲突区与行数（不可覆盖项 disabled）、
 *     默认不勾 / 全选切换、apply 入参 overwrite、未勾选不带字段、主按钮文案、设置页只读冲突提示。
 * 26. 项目 MCP 分配（R-34 / v0.26.0）：读面归一化 / 状态与草稿口径 / 保存请求形状 / 设置页「MCP」区块
 *     四种形态与勾选 / 保存 / 恢复不限制 / stale 与失败提示 / 页面注册表接线。
 * 27. 界面示意图（R-40 / v0.32.0 原语 + 变体 + 布局意图；R-41 / v0.33.0 画面插槽）：契约 / 校验 / 压缩树 /
 *     编辑 / 投影 / 撤销 / 差异 / HTTP / 清单 / 编辑器 / 选中 / 预览 / 横幅 / 拖动 / 帮助；插槽另有注册表 /
 *     校验（悬空 / 浮层 / switch 缺 into）/ 可达性 / 内嵌只读渲染与占位降级 / 预览切换 / 检查器。
 *      v0.37.0 / R-51（提案 0046）：示意图独立左栏入口——第三对座位 / 能力 panel / 面板装配（默认最近项目 /
 *      记住上次草图 / 打开切换器重读清单 / 下拉换项目）/ 未保存切换二次确认 / 跨面板草稿恢复 / 工作台无旧入口。
 *
 * 运行：node scripts/probe-client.mjs（已纳入 pnpm check）
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { buildClient } from './build-client.mjs'
// 跨半身一致性（v0.32.1）：host 的写面信封校验值与 client 契约的 `format` 必须同值，
// 漂移 = 编辑器每次「保存」都被 host 拒绝（400 SKETCH_INVALID），这里直接断言两个常量相等。
import { SKETCH_FORMAT as HOST_SKETCH_FORMAT } from '../src/host/capabilities/sketches/model/sketch.js'
import { PROJECT_ERROR_STATUS } from '../src/host/capabilities/projects/index.js'
import { TASK_ERROR_STATUS } from '../src/host/capabilities/tasks/index.js'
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
/** 手动触发所有未清理的 interval（探针按需模拟「轮询到点」）。 */
function runFakeIntervals() {
  for (const handle of fakeIntervals) {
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

console.log('2. 座位注册（main + sidebar.panellist）')
{
  const registered = []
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
  client.apply({ slots, logger: () => ({ warn() {} }) })

  const mains = registered.filter((item) => item.options.name === 'main')
  const entries = registered.filter((item) => item.options.name === 'sidebar.panellist')
  assert.equal(mains.length, 3, '应注册「工作台 + 任务 + UI/UX」三个 main 面板')
  assert.equal(entries.length, 3, '应注册「工作台 + 任务 + UI/UX」三个左栏入口')
  const mainByKey = new Map(mains.map((item) => [item.options.key, item]))
  const entryById = new Map(entries.map((item) => [item.options.id, item]))
  for (const key of [internals.PANEL_KEY, internals.TASKS_PANEL_KEY, internals.SKETCHES_PANEL_KEY]) {
    assert.ok(mainByKey.has(key), '缺少 main 面板：' + key)
    assert.ok(entryById.has(key), '缺少左栏入口：' + key)
    assert.equal(entryById.get(key).options.id, mainByKey.get(key).options.key)
  }
  ok('三个面板的 main.key 与 sidebar.panellist.id 一一相等（工作台 / 任务 / UI/UX）')

  const workbench = entryById.get(internals.PANEL_KEY)
  const tasksEntry = entryById.get(internals.TASKS_PANEL_KEY)
  const uxEntry = entryById.get(internals.SKETCHES_PANEL_KEY)
  assert.equal(typeof workbench.options.order, 'number')
  assert.equal(typeof tasksEntry.options.order, 'number')
  assert.equal(typeof uxEntry.options.order, 'number')
  assert.ok(tasksEntry.options.order > workbench.options.order, '任务入口应排在工作台之后')
  assert.ok(uxEntry.options.order > tasksEntry.options.order, 'UI/UX 入口应排在任务之后')
  assert.equal(typeof workbench.options.label, 'function')
  assert.equal(typeof tasksEntry.options.label, 'function')
  assert.equal(typeof uxEntry.options.label, 'function')
  assert.equal(workbench.options.label(), '工作台')
  assert.equal(tasksEntry.options.label(), '任务')
  assert.equal(uxEntry.options.label(), 'UI/UX')
  ok('左栏「工作台 / 任务 / UI/UX」三个入口：order 递增、label 是可调用 thunk')

  assert.equal(mainByKey.get(internals.PANEL_KEY).component, internals.StudioPanel)
  assert.equal(mainByKey.get(internals.TASKS_PANEL_KEY).component, internals.TasksPanel)
  assert.equal(mainByKey.get(internals.SKETCHES_PANEL_KEY).component, internals.SketchesPanel)
  assert.equal(workbench.component, internals.PanelIcon)
  assert.equal(tasksEntry.component, internals.TasksPanelIcon)
  assert.equal(uxEntry.component, internals.SketchesPanelIcon)
  assert.equal(typeof mainByKey.get(internals.PANEL_KEY).component, 'function')
  assert.equal(typeof mainByKey.get(internals.TASKS_PANEL_KEY).component, 'function')
  assert.equal(typeof mainByKey.get(internals.SKETCHES_PANEL_KEY).component, 'function')
  ok('三个 main 面板分别渲染 StudioPanel / TasksPanel / SketchesPanel，三个入口各用自己的图标')

  const fallback = []
  client.apply({
    get(name) {
      if (name !== 'slots') return undefined
      return { register: (options, component) => fallback.push({ options, component }) }
    },
  })
  assert.equal(fallback.length, 6)
  ok('没有 slots.inject 时退化为直接 register（三个面板各两处仍注册）')

  const hostile = new Proxy({}, {
    get() {
      throw new Error('service unavailable')
    },
  })
  assert.doesNotThrow(() => client.apply(hostile))
  ok('服务属性访问抛错时 apply 不抛（永不 crash boot）')
}

console.log('2.5 面板左下角设置入口（v0.14.0 占位；v0.19.2 起打开设置页）')
{
  const calls = []
  const nodes = flatten(internals.PanelSettingsButton({ onClick: () => calls.push('settings') }))
  const dock = nodes.find((node) => node.props !== undefined && node.props.className === 'vibe-settings-dock')
  assert.ok(dock !== undefined, '设置入口应渲染在一个底部左侧抓点容器里')
  const button = buttonsOf(nodes)[0]
  assert.ok(button !== undefined, '设置入口应渲染成一个按钮')
  assert.equal(button.props['data-vibe-settings'], '')
  assert.equal(button.props.className, 'vibe-settings-btn')
  assert.equal(textOf(flatten(button.children)), '设置')
  assert.equal(button.props.title, '打开设置')
  assert.equal(button.props['aria-label'], '设置')
  assert.equal(typeof button.props.onClick, 'function')
  button.props.onClick()
  assert.deepEqual(calls, ['settings'], '点设置应回调组合根（由它切到设置页）')
  // 没注入 onClick 时也不抛（缺服务降级，INV-3）。
  const bare = buttonsOf(flatten(internals.PanelSettingsButton({})))[0]
  assert.doesNotThrow(() => bare.props.onClick())
  ok('面板左下角：图标 + 「设置」按钮，点击回调切到设置页；无回调时静默不抛')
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
    { id: 'obsidian-cli', name: 'obsidian-cli', description: 'CLI 技能', whenToUse: '', templates: ['obsidian-plugin'] },
    { id: 'project-guide', name: 'project-guide', description: '结构指南', whenToUse: '', templates: ['obsidian-plugin'] },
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
    { id: 'a', name: 'a', description: '', whenToUse: '', templates: ['obsidian-plugin'] },
    { id: 'b', name: 'b', description: '', whenToUse: '', templates: [] },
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

  const tasksIcon = internals.TasksPanelIcon({ size: 16, active: true })
  assert.equal(tasksIcon.type, 'svg')
  assert.equal(tasksIcon.props.width, 16)
  assert.equal(tasksIcon.props['data-vibe-studio-tasks-icon'], '')
  assert.equal(tasksIcon.children.length, 6)
  assert.equal(internals.TasksPanelIcon({}).props.width, 18)
  assert.equal(tasksIcon.props.strokeWidth, 1)
  assert.equal(tasksIcon.props.strokeWidth, internals.TasksPanelIcon({ size: 16, active: false }).props.strokeWidth)
  ok('任务入口图标也是自绘 SVG（清单笔触，size / active 生效，笔触固定 1 不随选中加粗）')

  assert.equal(typeof internals.StudioPanel, 'function')
  assert.equal(typeof internals.TasksPanel, 'function')
  assert.equal(typeof internals.PanelShell, 'function')
  assert.equal(typeof internals.DashboardPanel, 'function')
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
  const title = nodes.find((node) => node.props !== undefined && node.props !== null && node.props.className === 'vibe-title')
  return title === undefined ? '' : textOf(flatten(title.children))
}

function buttonsOf(nodes) {
  return nodes.filter((node) => node.type === 'button')
}

function buttonLabels(nodes) {
  return buttonsOf(nodes).map((node) => textOf(flatten(node.children)))
}

function buttonByLabel(nodes, label) {
  return buttonsOf(nodes).find((node) => textOf(flatten(node.children)) === label)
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

function responseOf(value) {
  return { json: async () => ({ ok: true, value }) }
}

function failureResponse(code, message) {
  return { json: async () => ({ ok: false, error: { code, message } }) }
}

console.log('11. 渲染主页')
{
  const originalFetch = globalThis.fetch
  {
    const payload = {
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
    globalThis.fetch = async (url) => {
      if (url === LIST_URL) return responseOf(payload)
      throw new Error('未预期的请求：' + url)
    }
    const { harness, view, h, renderFn } = harnessFor()
    let tree = await settle(harness, renderFn)
    let nodes = flatten(tree)
    let text = textOf(nodes)
    assert.equal(titleOf(nodes), 'Vibe Studio', '主页标题应为「Vibe Studio」')
    assert.ok(text.includes('演示插件'))
    assert.ok(text.includes('/tmp/vibe-projects/demo'))
    assert.ok(text.includes('就绪'))
    assert.ok(text.includes('dsh-plugin'))
    assert.ok(text.includes('最近'))
    ok('卡片渲染显示名 / 模板 / 绝对路径 / 状态，最近创建的项目带「最近」标记')

    // 排除项目卡主体与左下角设置占位；v0.16.0 起壳顶的能力导航（项目 / 任务）也不属于页头按钮。
    const pageButtons = buttonsOf(nodes).filter((node) =>
      typeof node.props['data-vibe-project'] !== 'string' &&
      node.props['data-vibe-settings'] === undefined &&
      typeof node.props['data-vibe-cap'] !== 'string')
    assert.deepEqual(pageButtons.map((node) => textOf(flatten(node.children))), ['刷新', '新建项目'])
    ok('右上角按钮：刷新 / 新建项目（v0.14.0 合并后不再有单独的「纳管已有项目」按钮）')

    const settingsButton = nodes.find((node) => node.props !== undefined && node.props['data-vibe-settings'] !== undefined)
    assert.ok(settingsButton !== undefined, '主页缺少面板左下角的设置占位按钮')
    assert.equal(textOf(flatten(settingsButton.children)), '设置')
    ok('面板左下角常驻「设置」入口（内容区之外的定位层，不混进页头按钮；v0.19.2 起打开设置页）')

    const createButton = buttonByLabel(nodes, '新建项目')
    assert.equal(typeof createButton.props.onClick, 'function')
    createButton.props.onClick()
    tree = await settle(harness, renderFn)
    nodes = flatten(tree)
    text = textOf(nodes)
    assert.ok(text.includes('新建项目'))
    assert.ok(text.includes('项目名称'))
    assert.ok(text.includes('生成计划'))
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-page'] === 'create-form'))
    assert.equal(
      nodes.some((node) => node.props !== undefined && node.props['data-vibe-settings'] !== undefined),
      false,
      '子页不再保留左下角设置占位（v0.23.6：设置入口只在看板页）',
    )
    ok('点「新建项目」→ 进入创建子页（填表阶段，不写盘；子页不再有左下角设置入口）')

    const switchItems = nodes.filter((node) => node.props !== undefined && typeof node.props['data-vibe-switch'] === 'string')
    assert.deepEqual(switchItems.map((node) => node.props['data-vibe-switch']), ['create', 'adopt'])
    assert.equal(switchItems[0].props['data-active'], 'true')
    assert.equal(switchItems[1].props['data-active'], 'false')
    assert.equal(switchItems[0].props['aria-selected'], 'true')
    ok('创建子页页头提供「新建项目 / 纳管已有项目」模式切换（合并入口后纳管仍可达）')

    buttonByLabel(nodes, '纳管已有项目').props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    assert.equal(titleOf(nodes), '纳管已有项目')
    const adoptSwitchItems = nodes.filter((node) => node.props !== undefined && typeof node.props['data-vibe-switch'] === 'string')
    assert.equal(adoptSwitchItems[0].props['data-active'], 'false')
    assert.equal(adoptSwitchItems[1].props['data-active'], 'true')
    buttonByLabel(nodes, '新建项目').props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    assert.equal(titleOf(nodes), '新建项目')
    ok('模式切换可来回切页（纳管 / 新建各自独立，切页即重置对应向导）')

    const templateSelect = nodes.find((node) => node.type === 'select' && node.props !== undefined && node.props['data-vibe-field'] === 'template')
    assert.ok(templateSelect !== undefined, '创建表单缺少模板下拉')
    assert.equal(templateSelect.props.value, 'dsh-plugin')
    assert.ok(textOf(flatten(templateSelect.children)).includes('Obsidian 插件'))
    ok('创建表单渲染模板下拉：来自 projects.templates，默认第一项，文案含模板名与 id')

    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-skills'] === '0'), '默认 dsh-plugin 应显示「没有可选的技能」')
    ok('创建表单技能区：默认 dsh-plugin 下没有适用技能（按模板过滤，不写死名单）')

    const planButton = buttonByLabel(nodes, '生成计划')
    planButton.props.onClick()
    tree = await settle(harness, renderFn)
    nodes = flatten(tree)
    text = textOf(nodes)
    assert.ok(text.includes('请填写项目名称'))
    assert.ok(text.includes('请填写显示名称'))
    ok('空表单点「生成计划」→ 只提示必填项，不发请求')
  }

  globalThis.fetch = originalFetch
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
  assert.ok(text.includes('将写入 2 个，跳过 1 个（含技能与链接；零覆盖）'))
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
  assert.equal(titleOf(nodes), 'Vibe Studio')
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
  assert.ok(text.includes('将写入 2 个，跳过 1 个（含技能与链接；零覆盖）'))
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
  assert.equal(titleOf(nodes), 'Vibe Studio')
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

  // —— E：工作台设置页只读差异标出冲突（仍无写入口） ——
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
    // v0.23.6：设置入口只在看板页 —— 先返回看板再点「设置」。
    buttonByLabel(nodes, '返回看板').props.onClick()
    nodes = flatten(await settleAfter(harness, renderFn, 100))
    nodes.find((node) => node.props !== undefined && node.props['data-vibe-settings'] !== undefined).props.onClick()
    nodes = flatten(await settleAfter(harness, renderFn, 100))
    const text = textOf(nodes)
    assert.equal(titleOf(nodes), '设置')
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-detail-conflicts'] === '3'))
    assert.ok(text.includes('其中 3 个文件内容不一致；去纳管子页可逐项确认覆盖。'), '实际渲染：' + text)
    const conflictTreeRow = nodes.find((node) => node.props !== undefined && node.props['data-vibe-row'] === 'package.json')
    assert.ok(conflictTreeRow !== undefined, '设置页差异树应包含冲突文件行')
    assert.ok(textOf(flatten(conflictTreeRow.children)).includes('冲突'), '冲突行带「冲突」标记')
    assert.equal(buttonByLabel(nodes, '确认补齐') !== undefined, false, '设置页不得出现写按钮')
    assert.equal(buttonByLabel(nodes, '确认补齐（不覆盖冲突）') !== undefined, false, '设置页不得出现写按钮')
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-detail-diff'] === '1'))
    ok('设置页只读差异：标出冲突数量与去处（树里带「冲突」标记），仍无任何写入口')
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
  assert.ok(text.includes('已加入最近项目'))
  ok('创建完成回到主页：给一句「已创建 + 已加入最近项目」的确认提示')

  assert.ok(text.includes('演示插件'))
  assert.ok(text.includes('/tmp/vibe-projects/demo-plugin'))
  assert.ok(text.includes('最近'))
  assert.equal(text.includes('还没有被管理的项目'), false)
  ok('新建的项目以卡片出现在主页（带「最近」标记，不再是空态）')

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
  assert.ok(text.includes('下面是最近创建 / 纳管的项目'), '实际渲染：' + text)
  assert.ok(text.includes('1 个项目'))
  ok('没配扫描目录但缓存里有项目：meta 行说明下面是最近创建 / 纳管的项目')

  assert.ok(text.includes('最近演示'))
  assert.ok(text.includes('/tmp/elsewhere/recent-demo'))
  assert.equal(text.includes('还没配置项目目录'), false)
  ok('最近项目以卡片显示，不落回「还没配置项目目录」空态')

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

console.log('21. 项目工作台（R-28；v0.19.1 单页 + v0.19.2 差异移入设置页）')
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
    skillsState: { dir: '.agents/skills', installed, error: '' },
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
  assert.deepEqual(normalizedSkills.skillsState, { dir: '.agents/skills', installed: ['project-status'], error: '' })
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
    skillsState: { dir: '.agents/skills', installed: ['project-guide'], error: '' },
  }
  const calls = []
  let detailOk = true
  // v0.25.0（R-33）：工作台「＋ 新建待办」→ POST tasks create（backlog + 当前项目），成功后重拉详情。
  const TASK_CREATE_URL = '/dsh-vibe-studio/tasks/operations/create'
  const createdTodoCalls = []
  let todoCreateOk = true
  // v0.28.0（R-36）：行内编辑 / 转就绪要用的 tasks 读面与写面（单条任务 / update / move）。
  const TASK_ITEM_URL = '/dsh-vibe-studio/tasks/item'
  const TASK_UPDATE_URL = '/dsh-vibe-studio/tasks/operations/update'
  const TASK_MOVE_URL = '/dsh-vibe-studio/tasks/operations/move'
  const todoActionCalls = []
  let todoItemOk = true
  let todoUpdateConflict = false
  let todoMoveOk = true
  let todoMoveConflict = false
  const todoTaskRecord = { id: 't0', title: '补一版 README', body: '旧正文', statusGroup: 'backlog', revision: 3 }
  globalThis.fetch = async (url, init) => {
    calls.push({
      url,
      method: init !== undefined && typeof init.method === 'string' ? init.method : 'GET',
      body: init !== undefined && typeof init.body === 'string' ? JSON.parse(init.body) : null,
    })
    if (url === TASK_CREATE_URL) {
      const body = init !== undefined && typeof init.body === 'string' ? JSON.parse(init.body) : {}
      createdTodoCalls.push({ method: init?.method, body })
      if (!todoCreateOk) return failureResponse('INVALID_INPUT', '标题不能为空。')
      return responseOf({
        task: {
          id: 't9',
          title: body.title,
          statusGroup: 'backlog',
          projectPath: body.projectPath,
          revision: 1,
        },
        created: true,
      })
    }
    if (url.startsWith(TASK_ITEM_URL + '?')) {
      todoActionCalls.push({ kind: 'read', method: init !== undefined && typeof init.method === 'string' ? init.method : 'GET', url })
      if (!todoItemOk) return failureResponse('NOT_FOUND', '任务不存在；可能已被删除。')
      return responseOf({ task: { ...todoTaskRecord }, activity: [] })
    }
    if (url === TASK_UPDATE_URL) {
      const body = init !== undefined && typeof init.body === 'string' ? JSON.parse(init.body) : {}
      todoActionCalls.push({ kind: 'update', method: init?.method, body })
      if (todoUpdateConflict) return failureResponse('TASK_REVISION_CONFLICT', '任务已被其他窗口修改（当前 revision 9）；请刷新后重试。')
      Object.assign(todoTaskRecord, body.patch, { revision: body.revision + 1 })
      return responseOf({ task: { ...todoTaskRecord } })
    }
    if (url === TASK_MOVE_URL) {
      const body = init !== undefined && typeof init.body === 'string' ? JSON.parse(init.body) : {}
      todoActionCalls.push({ kind: 'move', method: init?.method, body })
      if (todoMoveConflict) return failureResponse('TASK_REVISION_CONFLICT', '任务已被其他窗口修改（当前 revision 9）；请刷新后重试。')
      if (!todoMoveOk) return failureResponse('STORE_UNAVAILABLE', '任务库暂时不可用。')
      todoTaskRecord.statusGroup = body.statusGroup
      return responseOf({ task: { ...todoTaskRecord, revision: body.revision + 1 } })
    }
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
  assert.equal(text.includes('/tmp/vibe-projects/demo-plugin'), false, '绝对路径属于插件事实，v0.24.1 起只在设置页展示')
  // 单页：没有任何页内 tab；v0.24.1 起上排两栏 = 状态 + 待办，插件事实整块移入设置页。
  assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-workspace-tabs'] !== undefined), false)
  assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-workspace-tab'] !== undefined), false)
  assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-workspace-status'] === 'ready'), true)
  assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-page'] === 'project-workspace'), true)
  const todoBlock = nodes.find((node) => node.props !== undefined && node.props['data-vibe-workspace-panel'] === 'todos')
  assert.ok(todoBlock !== undefined, '待办应是右栏的区块')
  const todoBlockClass = todoBlock.props !== undefined && typeof todoBlock.props.className === 'string' ? todoBlock.props.className : ''
  assert.ok(todoBlockClass.includes('vibe-ws-block'), '待办块应与状态块同排（网格里的 vibe-ws-block），实际：' + todoBlockClass)
  assert.equal(
    nodes.some((node) => node.props !== undefined && node.props['data-vibe-workspace-todos-section'] !== undefined),
    false,
    '待办不再是页面底部的整宽 section（v0.24.1）',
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
  assert.ok(text.includes('项目里还没有 project-status 技能'))
  assert.equal(calls.some((call) => call.url === PLAN_URL || call.url === APPLY_URL), false)
  assert.ok(calls.every((call) => call.method === 'GET' && call.body === null), '工作台只允许无 body 的 GET')
  ok('点项目卡 → 工作台单页：状态块 + 待办块两栏同排（无 tab；插件事实与差异都不在主页），全程零写请求')

  const todoRows = nodes.filter((node) => node.props !== undefined && node.props['data-vibe-todo'] !== undefined)
  assert.equal(todoRows.length, 2, '旧 host 多给的 decision / diff 不再画成待办行（R-35）')
  assert.deepEqual(todoRows.map((node) => node.props['data-vibe-todo']), ['task', 'task'])
  assert.ok(text.includes('补一版 README'))
  assert.ok(text.includes('在「任务」面板继续编辑或派单'), 'backlog 待办的去处提示指向任务面板')
  assert.ok(text.includes('验收工作台'))
  assert.ok(text.includes('在「任务」面板验收'))
  assert.equal(text.includes('让 DSH 决定后写回状态库'), false, '决策不再进待办（R-35）')
  assert.equal(text.includes('补齐 1 个缺失文件'), false, '差异不再进待办（R-35）')
  assert.equal(text.includes('去「设置」页看补齐差异'), false)
  // v0.27.0（R-35）副标题：交代待办的事实源是任务面板。
  assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-todos-sub'] !== undefined), '待办块应有副标题')
  assert.ok(text.includes('全部来自「任务」面板'))
  assert.ok(text.includes('决策见左侧状态块，补齐差异在设置页'))
  assert.equal(todoRows[0].props['data-vibe-todo'], 'task')
  assert.ok(text.indexOf('补一版 README') < text.indexOf('验收工作台'), '自己记的待办排在最前（v0.25.0）')
  ok('待办在右栏与状态同排：只画任务投影（待办 / 待复核 / 就绪）+ 副标题交代事实源（R-35）')

  // v0.28.0（R-36）：待办行内动作「编辑 / 转就绪」——只经组合根注入的 tasks 回调，写操作都带待办条目里的 revision。
  const todoActionNode = (key) => nodes.find((node) => node.props !== undefined && node.props[key] !== undefined)
  // a) 编辑：先读单条任务（正文不在待办投影里）→ 表单回填 → 只提交变化字段 → 重拉详情。
  let editButton = todoActionNode('data-vibe-todo-edit')
  assert.ok(editButton !== undefined, 'backlog / review 行应有「编辑」按钮')
  const readsBefore = todoActionCalls.filter((call) => call.kind === 'read').length
  editButton.props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  assert.equal(todoActionCalls.filter((call) => call.kind === 'read').length, readsBefore + 1, '编辑先读单条任务拿正文与 revision')
  assert.ok(todoActionCalls.some((call) => call.kind === 'read' && call.url.startsWith(TASK_ITEM_URL + '?id=t0')), '按 taskId 读单条任务')
  assert.equal(todoActionNode('data-vibe-todo-edit-title').props.value, '补一版 README')
  assert.equal(todoActionNode('data-vibe-todo-edit-body').props.value, '旧正文')
  todoActionNode('data-vibe-todo-edit-title').props.onChange({ target: { value: '  补一版 README（改）  ' } })
  nodes = flatten(await settle(harness, renderFn))
  const itemsBeforeSave = itemCallCount()
  todoActionNode('data-vibe-todo-save').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  const updateCalls = todoActionCalls.filter((call) => call.kind === 'update')
  assert.equal(updateCalls.length, 1, '保存发一次 update')
  assert.deepEqual(updateCalls[0].body, { id: 't0', revision: 3, patch: { title: '补一版 README（改）' } }, '只带变化字段 + 待办条目里的 revision（标题去首尾空格）')
  assert.equal(itemCallCount(), itemsBeforeSave + 1, '保存成功后重拉工作台详情')
  assert.ok(textOf(nodes).includes('已保存任务内容。'))
  assert.equal(todoActionNode('data-vibe-todo-editor'), undefined, '保存成功后编辑器收起')
  ok('待办行内编辑：读单条任务 → 只提交变化字段 + revision → 成功提示并重拉（v0.28.0 / R-36）')

  // b) 无改动 / 空标题都不发写请求；c) 409 → 提示已刷新且草稿不合并；d) 读失败只提示。
  todoActionNode('data-vibe-todo-edit').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  todoActionNode('data-vibe-todo-save').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  assert.equal(todoActionCalls.filter((call) => call.kind === 'update').length, 1, '无改动不发 update')
  assert.ok(textOf(nodes).includes('没有改动。'))
  assert.equal(todoActionNode('data-vibe-todo-editor'), undefined, '无改动直接收起')
  todoActionNode('data-vibe-todo-edit').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  todoActionNode('data-vibe-todo-edit-title').props.onChange({ target: { value: '   ' } })
  nodes = flatten(await settle(harness, renderFn))
  todoActionNode('data-vibe-todo-save').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  assert.equal(todoActionCalls.filter((call) => call.kind === 'update').length, 1, '空标题不发 update')
  assert.ok(textOf(nodes).includes('请填写任务标题。'))
  assert.ok(todoActionNode('data-vibe-todo-editor') !== undefined, '空标题时编辑区保留')
  todoActionNode('data-vibe-todo-edit-cancel').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  todoActionNode('data-vibe-todo-edit').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  todoActionNode('data-vibe-todo-edit-title').props.onChange({ target: { value: '被别处改过' } })
  nodes = flatten(await settle(harness, renderFn))
  todoUpdateConflict = true
  const beforeConflictReload = itemCallCount()
  todoActionNode('data-vibe-todo-save').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  todoUpdateConflict = false
  assert.ok(textOf(nodes).includes('该任务已被修改，已刷新。'), '409 给「已刷新」提示')
  assert.equal(itemCallCount(), beforeConflictReload + 1, '409 后重拉详情')
  assert.equal(todoActionNode('data-vibe-todo-editor'), undefined, '409 后草稿不合并（编辑器收起）')
  todoItemOk = false
  todoActionNode('data-vibe-todo-edit').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  todoItemOk = true
  assert.ok(textOf(nodes).includes('任务不存在；可能已被删除。'), '读失败原样展示 host 文案')
  assert.equal(todoActionNode('data-vibe-todo-editor'), undefined, '读失败不出编辑器')
  ok('待办行内编辑失败路径：无改动 / 空标题不发请求；409 提示已刷新且草稿不合并；读失败只提示（INV-3）')

  // e) 转就绪：二次确认（说明派单后果）→ move 到 ready（带 revision）→ 提示并重拉；取消 / 失败都不白屏。
  todoActionNode('data-vibe-todo-ready').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  assert.ok(todoActionNode('data-vibe-todo-confirm') !== undefined, '点「转就绪」先出确认条')
  assert.ok(textOf(nodes).includes('就绪列会被自动派单给 DSH'), '确认条说明派单后果')
  assert.equal(todoActionCalls.filter((call) => call.kind === 'move').length, 0, '确认前不发 move')
  const beforeMoveReload = itemCallCount()
  todoActionNode('data-vibe-todo-confirm-yes').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  const moveCalls = todoActionCalls.filter((call) => call.kind === 'move')
  assert.equal(moveCalls.length, 1)
  assert.deepEqual(moveCalls[0].body, { id: 't0', revision: 3, statusGroup: 'ready' }, 'move 带 revision + 目标就绪（不是 handoff）')
  assert.ok(textOf(nodes).includes('已转就绪。'), '成功后给提示')
  assert.equal(itemCallCount(), beforeMoveReload + 1, '成功后重拉详情')
  todoActionNode('data-vibe-todo-ready').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  todoActionNode('data-vibe-todo-confirm-cancel').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  assert.equal(todoActionCalls.filter((call) => call.kind === 'move').length, 1, '取消不发 move')
  assert.equal(todoActionNode('data-vibe-todo-confirm'), undefined)
  todoMoveOk = false
  todoActionNode('data-vibe-todo-ready').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  todoActionNode('data-vibe-todo-confirm-yes').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  todoMoveOk = true
  assert.ok(textOf(nodes).includes('任务库暂时不可用。'), 'move 失败原样展示 host 文案')
  ok('「转就绪」：二次确认说明派单后果 → move 到 ready（带 revision）→ 提示并重拉；取消 / 失败都不白屏（v0.28.0 / R-36）')

  // f) revision 缺失（旧 host / 坏读面）：转就绪在确认时被拦，不发 move。
  detailPayload.todos.items[0].revision = 0
  buttonByLabel(nodes, '刷新').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  const movesBeforeMissingRevision = todoActionCalls.filter((call) => call.kind === 'move').length
  todoActionNode('data-vibe-todo-ready').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  todoActionNode('data-vibe-todo-confirm-yes').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  assert.equal(todoActionCalls.filter((call) => call.kind === 'move').length, movesBeforeMissingRevision, 'revision 缺失不发 move')
  assert.ok(textOf(nodes).includes('读不到任务版本'), 'revision 缺失给可执行提示')
  detailPayload.todos.items[0].revision = 3
  buttonByLabel(nodes, '刷新').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  // g) move 409：与编辑同口径——提示「已刷新」+ 重拉，不猜结果。
  todoMoveConflict = true
  todoActionNode('data-vibe-todo-ready').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  const beforeMoveConflictReload = itemCallCount()
  todoActionNode('data-vibe-todo-confirm-yes').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  todoMoveConflict = false
  assert.ok(textOf(nodes).includes('该任务已被修改，已刷新。'), 'move 409 同口径提示')
  assert.equal(itemCallCount(), beforeMoveConflictReload + 1, 'move 409 后重拉详情')
  ok('「转就绪」边界：revision 缺失时拦住不发请求；409 提示已刷新并重拉（v0.28.0 / R-36）')

  // v0.25.0（R-33）：待办块「＋ 新建待办」→ 就地录标题 → 建 backlog 任务（自动绑定当前项目）→ 重拉详情。
  let addButton = nodes.find((node) => node.props !== undefined && node.props['data-vibe-todo-add'] !== undefined)
  assert.ok(addButton !== undefined, '待办块头应有「＋ 新建待办」按钮')
  assert.ok(text.includes('＋ 新建待办'))
  addButton.props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  let todoInput = nodes.find((node) => node.props !== undefined && node.props['data-vibe-todo-input'] !== undefined)
  assert.ok(todoInput !== undefined, '点「＋ 新建待办」后出现行内输入框')
  assert.equal(todoInput.props.placeholder.includes('回车保存'), true)
  const submitTodo = () => nodes.find((node) => node.props !== undefined && node.props['data-vibe-todo-submit'] !== undefined)
  // 空标题：只提示，不发请求（INV-1：只判有没有填，长度 / 合法字符交给 host）。
  submitTodo().props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  assert.equal(createdTodoCalls.length, 0, '空标题不发创建请求')
  assert.ok(textOf(nodes).includes('先填一句待办标题'))
  // 填标题 → 回车提交：POST tasks create（backlog + 当前项目 + clientToken），成功后重拉详情并收起表单。
  todoInput = nodes.find((node) => node.props !== undefined && node.props['data-vibe-todo-input'] !== undefined)
  todoInput.props.onChange({ target: { value: '  补一版 README  ' } })
  nodes = flatten(await settle(harness, renderFn))
  todoInput = nodes.find((node) => node.props !== undefined && node.props['data-vibe-todo-input'] !== undefined)
  const itemsBefore = itemCallCount()
  todoInput.props.onKeyDown({ key: 'Enter', preventDefault() {} })
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  assert.equal(createdTodoCalls.length, 1, '回车应提交一次创建请求')
  const createdTodo = createdTodoCalls[0]
  assert.equal(createdTodo.method, 'POST')
  assert.equal(createdTodo.body.title, '补一版 README', '标题去首尾空格')
  assert.equal(createdTodo.body.statusGroup, 'backlog', '新建待办落在 backlog（不会自动派单）')
  assert.equal(createdTodo.body.projectPath, project.path, '自动绑定当前项目绝对路径')
  assert.equal(typeof createdTodo.body.clientToken, 'string', '带 clientToken（创建幂等）')
  assert.equal(itemCallCount(), itemsBefore + 1, '创建成功后重拉详情')
  assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-todo-form'] !== undefined), false, '保存成功后表单收起')
  // host 拒绝：显示 host 文案、表单不收起、不白屏。
  todoCreateOk = false
  addButton = nodes.find((node) => node.props !== undefined && node.props['data-vibe-todo-add'] !== undefined)
  addButton.props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  todoInput = nodes.find((node) => node.props !== undefined && node.props['data-vibe-todo-input'] !== undefined)
  todoInput.props.onChange({ target: { value: '会失败的一条' } })
  nodes = flatten(await settle(harness, renderFn))
  submitTodo().props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  const errorText = textOf(nodes)
  assert.ok(errorText.includes('标题不能为空。'), '失败时原样展示 host 文案')
  assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-todo-form'] !== undefined), '失败后表单保留，便于修改重试')
  todoCreateOk = true
  // 超出上限：host 只画前 N 条并给 hidden，视图必须把「还有 N 条」说出来（不静默丢）。
  detailPayload.todos.hidden = 2
  buttonByLabel(nodes, '刷新').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-todo-hidden'] === '2'))
  assert.ok(textOf(nodes).includes('还有 2 条待办没展示'))
  detailPayload.todos.hidden = 0
  text = textOf(nodes)
  ok('「＋ 新建待办」：行内录标题 → POST tasks create（backlog / 当前项目 / clientToken）→ 成功重拉并收起；空标题与失败都不白屏；超出上限给「还有 N 条」')

  // v0.19.2：补齐差异整个模块搬进「设置」页，主页不再展示。
  assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-workspace-diff-section'] !== undefined), false)
  assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-workspace-diff'] !== undefined), false)
  assert.equal(text.includes('补齐差异（只读预览'), false, '主页不应再出现补齐差异模块（待办文案里的去处提示除外）')
  assert.equal(
    nodes.some((node) => node.props !== undefined && node.props['data-vibe-settings'] !== undefined),
    false,
    '项目工作台子页不应再显示「设置」入口（v0.23.6：设置只在看板页）',
  )
  ok('主页不再展示补齐差异（模块移到「设置」页）；项目工作台子页不再显示左下角「设置」')

  // —— 概览「补齐技能」→ 纳管子页预填路径 + 预选 project-status（不写盘）——
  buttonByLabel(nodes, '去纳管子页补齐技能').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  text = textOf(nodes)
  assert.equal(titleOf(nodes), '纳管已有项目')
  assert.equal(fieldByKey(nodes, 'path').props.value, project.path)
  const statusSkillBox = nodes.find((node) => node.props !== undefined && node.props['data-vibe-skill'] === 'project-status')
  assert.ok(statusSkillBox !== undefined, '纳管页应出现 project-status 技能复选框')
  assert.equal(statusSkillBox.props.checked, true)
  ok('「去纳管子页补齐技能」→ 纳管页预填路径并预选 project-status（写盘仍要确认）')

  // —— 「设置」→ 设置页（项目级补齐差异放在这里；复用同一份 detail：切页不重新请求，刷新才拉）——
  buttonByLabel(nodes, '返回看板').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  assert.equal(titleOf(nodes), 'Vibe Studio')
  nodes.find((node) => node.props !== undefined && node.props['data-vibe-project'] === project.path).props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  const beforeSettings = itemCallCount()
  // v0.23.6：设置入口只在看板页，工作台子页先返回看板再点「设置」（返回看板只重拉清单，不拉详情）。
  assert.equal(
    nodes.some((node) => node.props !== undefined && node.props['data-vibe-settings'] !== undefined),
    false,
    '工作台子页不应有设置入口',
  )
  buttonByLabel(nodes, '返回看板').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  const homeSettings = nodes.find((node) => node.props !== undefined && node.props['data-vibe-settings'] !== undefined)
  assert.ok(homeSettings !== undefined, '看板页应保留「设置」入口')
  homeSettings.props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  text = textOf(nodes)
  assert.equal(titleOf(nodes), '设置')
  assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-studio-settings'] !== undefined))
  assert.equal(itemCallCount(), beforeSettings, '进设置页复用已有 detail，不重新请求')
  // v0.24.1：插件事实整块从工作台主页移到设置页，排在「补齐差异」上方。
  const settingsFacts = nodes.find((node) => node.props !== undefined && node.props['data-vibe-settings-facts'] !== undefined)
  assert.ok(settingsFacts !== undefined, '设置页应展示插件事实块')
  assert.equal(settingsFacts.props['data-vibe-settings-facts'], 'ready')
  assert.ok(text.includes('插件事实'))
  assert.ok(text.includes('DSH 插件（dsh-plugin）'))
  assert.ok(text.includes('/tmp/vibe-projects/demo-plugin'))
  assert.ok(text.includes('project-guide'))
  assert.ok(text.includes('2026-11-04T00:00:00.000Z'))
  assert.ok(text.includes('启用（hooks: pre-commit）'))
  assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-detail-diff'] === '1'))
  assert.ok(text.includes('将补齐 1 项，已有 1 项会跳过（零覆盖）'))
  assert.ok(text.includes('AGENTS.md'))
  assert.ok(text.includes('已存在，零覆盖'))
  assert.ok(text.includes('已存在，跳过（零覆盖）'))
  assert.ok(text.includes('已有 .git + 已有 hook'))
  assert.ok(text.includes('计划摘要：digest-detai'))
  ok('「设置」→ 设置页：插件事实（v0.24.1 移入）+ 项目级只读补齐差异（统计 / 文件树 / manifest 与 git 动作），切页不重复请求')

  buttonByLabel(nodes, '刷新').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  assert.equal(itemCallCount(), beforeSettings + 1, '设置页「刷新」重新只读拉取')
  assert.equal(titleOf(nodes), '设置')
  buttonByLabel(nodes, '返回工作台').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  assert.equal(titleOf(nodes), '项目工作台')
  assert.equal(itemCallCount(), beforeSettings + 1, '返回工作台不重新请求')
  ok('设置页「刷新」重新只读拉取；「返回工作台」回到单页主页（不重复请求）')

  buttonByLabel(nodes, '返回看板').props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  nodes.find((node) => node.props !== undefined && node.props['data-vibe-settings'] !== undefined).props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  buttonByLabel(nodes, '去纳管子页补齐').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  assert.equal(titleOf(nodes), '纳管已有项目')
  assert.equal(fieldByKey(nodes, 'path').props.value, project.path)
  ok('设置页「去纳管子页补齐」→ 纳管子页预填路径（写盘仍只发生在确认补齐之后）')

  buttonByLabel(nodes, '返回看板').props.onClick()
  nodes = flatten(await settle(harness, renderFn))
  assert.equal(titleOf(nodes), 'Vibe Studio')
  const reopenBefore = itemCallCount()
  nodes.find((node) => node.props !== undefined && node.props['data-vibe-project'] === project.path).props.onClick()
  nodes = flatten(await settleAfter(harness, renderFn, 100))
  assert.equal(titleOf(nodes), '项目工作台')
  assert.equal(itemCallCount(), reopenBefore + 1, '同一项目再次打开应重新只读拉取')
  ok('返回看板 / 重新点开同一项目：重新只读拉取并回到工作台主页')

  // —— 设置页是全局入口：还没打开过项目时给「先打开项目」提示，不请求详情 ——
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
  nodesFresh.find((node) => node.props !== undefined && node.props['data-vibe-settings'] !== undefined).props.onClick()
  nodesFresh = flatten(await settle(harnessFresh, renderFresh))
  const textFresh = textOf(nodesFresh)
  assert.equal(titleOf(nodesFresh), '设置')
  assert.ok(textFresh.includes('还没有选中项目'))
  assert.ok(nodesFresh.some((node) => node.props !== undefined && node.props['data-vibe-settings-project'] === '0'))
  assert.equal(emptyCalls.some((url) => url.startsWith(ITEM_URL + '?')), false, '没选中项目时设置页不发详情请求')
  buttonByLabel(nodesFresh, '返回看板').props.onClick()
  nodesFresh = flatten(await settle(harnessFresh, renderFresh))
  assert.equal(titleOf(nodesFresh), 'Vibe Studio')
  globalThis.fetch = originalFetchInner
  ok('设置页是全局入口：没打开项目时给提示且不请求详情，「返回看板」回主页')

  // —— 渲染 B：状态库未初始化（空态 + 待办空态 + 差异 0 项）——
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
  assert.ok(textEmpty.includes('这个项目还没有任务'))
  assert.equal(nodesEmpty.some((node) => node.props !== undefined && node.props['data-vibe-workspace-todos'] !== undefined), false)
  assert.equal(nodesEmpty.some((node) => node.props !== undefined && node.props['data-vibe-workspace-diff-section'] !== undefined), false)
  assert.equal(
    nodesEmpty.some((node) => node.props !== undefined && node.props['data-vibe-settings'] !== undefined),
    false,
    '工作台子页不应显示设置入口',
  )
  buttonByLabel(nodesEmpty, '返回看板').props.onClick()
  nodesEmpty = flatten(await settleAfter(harnessEmpty, renderEmpty, 100))
  nodesEmpty.find((node) => node.props !== undefined && node.props['data-vibe-settings'] !== undefined).props.onClick()
  nodesEmpty = flatten(await settleAfter(harnessEmpty, renderEmpty, 100))
  assert.equal(titleOf(nodesEmpty), '设置')
  assert.ok(nodesEmpty.some((node) => node.props !== undefined && node.props['data-vibe-settings-facts'] === 'ready'), '状态库未初始化不影响设置页的插件事实')
  assert.ok(nodesEmpty.some((node) => node.props !== undefined && node.props['data-vibe-detail-diff'] === 'unavailable'))
  assert.ok(textOf(nodesEmpty).includes('host 暂时无法生成补齐计划'))
  ok('状态库未初始化：主页给「未初始化」空态、待办空态；设置页给「无法生成补齐计划」（不报错）')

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
  assert.ok(textBroken.includes('验收工作台'), '状态库坏了也不影响待办')
  // 插件事实虽不在主页，但在设置页照常读得出（状态库坏了不牵连 manifest 读面）。
  buttonByLabel(nodesBroken, '返回看板').props.onClick()
  nodesBroken = flatten(await settleAfter(harnessBroken, renderBroken, 100))
  nodesBroken.find((node) => node.props !== undefined && node.props['data-vibe-settings'] !== undefined).props.onClick()
  nodesBroken = flatten(await settleAfter(harnessBroken, renderBroken, 100))
  const textBrokenSettings = textOf(nodesBroken)
  assert.ok(textBrokenSettings.includes('插件事实'))
  assert.ok(textBrokenSettings.includes('DSH 插件（dsh-plugin）'), '状态库坏了也不影响插件事实')
  ok('状态库损坏：主页只显示 statusError + 重建提示，待办照常；插件事实在设置页照常（INV-3）')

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
    '工作台子页不应显示设置入口',
  )
  buttonByLabel(nodesNoPlan, '返回看板').props.onClick()
  nodesNoPlan = flatten(await settleAfter(harnessNoPlan, renderNoPlan, 100))
  nodesNoPlan.find((node) => node.props !== undefined && node.props['data-vibe-settings'] !== undefined).props.onClick()
  nodesNoPlan = flatten(await settleAfter(harnessNoPlan, renderNoPlan, 100))
  const textNoPlan = textOf(nodesNoPlan)
  assert.equal(titleOf(nodesNoPlan), '设置')
  assert.ok(textNoPlan.includes('目标位置必须在配置的项目父目录内。'))
  assert.ok(nodesNoPlan.some((node) => node.props !== undefined && node.props['data-vibe-detail-diff'] === 'unavailable'))
  assert.ok(nodesNoPlan.some((node) => node.props !== undefined && node.props['data-vibe-settings-facts'] === 'ready'), '计划不可用不影响设置页的插件事实')
  assert.ok(textNoPlan.includes('插件事实'))
  ok('计划不可用（plan=null）：主页不展示差异模块，设置页原样展示插件事实与 host warning')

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
    await settle(harness, () => harness.render(internals.renderPage(internals.PAGE_WORKSPACE, registryProps))),
  )
  const registryButton = registryNodes.find(
    (node) => node.props !== undefined && node.props['data-vibe-open-modules'] === 'ready',
  )
  assert.ok(registryButton !== undefined, '页面注册表渲染的工作台应有「功能图」入口')
  assert.equal(typeof registryButton.props.onClick, 'function', 'pages.js 必须把 onModules 传进 WorkspacePanel')
  registryButton.props.onClick()
  assert.equal(openedFromRegistry, 1, '点「功能图」应切页')

  let backFromRegistry = 0
  const modulesPageNodes = flatten(
    await settle(harness, () => harness.render(internals.renderPage(internals.PAGE_MODULES, {
      detail: sourceOf(detailOf()),
      onBackWorkspace: () => { backFromRegistry += 1 },
    }))),
  )
  buttonByLabel(modulesPageNodes, '返回工作台').props.onClick()
  assert.equal(backFromRegistry, 1, 'pages.js 必须把 onBackWorkspace 传进 ModulesPanel 的 onBack')
  ok('页面注册表中转接线：工作台入口可点（onModules）、功能图可返回（onBackWorkspace）（v0.23.4 回归）')

  // 12.5) v0.28.0（R-36）：缺注入时待办行不渲染「编辑 / 转就绪」（降级，不是点了没反应）；
  //       注入后每行都能「编辑」，但已是「就绪」的行不再给「转就绪」。
  const todoWorkspaceProps = (callbacks) => ({
    detail: sourceOf(detailOf({
      todos: {
        items: [
          { id: 'task:t0', kind: 'task', taskId: 't0', title: '一条待办', statusGroup: 'backlog', revision: 2 },
          { id: 'task:t1', kind: 'task', taskId: 't1', title: '一条就绪任务', statusGroup: 'ready', revision: 1 },
        ],
        counts: { todo: 1, review: 0, ready: 1 },
        hidden: 0,
      },
    })),
    templates: [],
    onBack: () => {},
    onAdopt: () => {},
    onModules: () => {},
    ...callbacks,
  })
  const noInjectionNodes = flatten(
    await settle(harness, () => harness.render(internals.renderPage(internals.PAGE_WORKSPACE, todoWorkspaceProps({})))),
  )
  assert.equal(
    noInjectionNodes.some((node) => node.props !== undefined && node.props['data-vibe-todo-edit'] !== undefined),
    false,
    '缺注入时不渲染「编辑」',
  )
  assert.equal(
    noInjectionNodes.some((node) => node.props !== undefined && node.props['data-vibe-todo-ready'] !== undefined),
    false,
    '缺注入时不渲染「转就绪」',
  )
  assert.ok(textOf(noInjectionNodes).includes('一条待办'), '任务本身仍然展示')
  const injectedNodes = flatten(
    await settle(harness, () => harness.render(internals.renderPage(internals.PAGE_WORKSPACE, todoWorkspaceProps({
      onReadTodo: async () => ({}),
      onSaveTodo: async () => ({}),
      onMoveTodo: async () => ({}),
    })))),
  )
  assert.deepEqual(
    injectedNodes.filter((node) => node.props !== undefined && node.props['data-vibe-todo-edit'] !== undefined).map((node) => node.props['data-vibe-todo-edit']),
    ['t0', 't1'],
    '注入后每行都能「编辑」',
  )
  assert.deepEqual(
    injectedNodes.filter((node) => node.props !== undefined && node.props['data-vibe-todo-ready'] !== undefined).map((node) => node.props['data-vibe-todo-ready']),
    ['t0'],
    '已是就绪的行不再给「转就绪」',
  )
  ok('待办行内动作渲染：缺注入不出按钮（降级）；注入后只有非就绪行才有「转就绪」（v0.28.0 / R-36）')

  // 13) v0.23.5 回归：功能图页 / 工作台的可滚内容必须落在 `.vibe-root`（外壳不滚）。
  //     v0.23.6 起功能图页根改为 `.vibe-mod-shell`（滚动层 + 底部固定详情卡两个兄弟节点），
  //     滚动容器仍在，只是不再是页面根——所以这里改成「根是 flex 壳、里面必须有 vibe-root」。
  const nodesOfPage = async (page, props) =>
    flatten(await settle(harness, () => harness.render(internals.renderPage(page, props))))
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
  const renderModules = () => harness.render(internals.renderPage(internals.PAGE_MODULES, layoutProps))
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

  assert.deepEqual([...internals.pageIds()].sort(), ['adopt', 'create', 'home', 'modules', 'settings', 'sketches', 'tasks', 'workspace'])
  ok('三个能力把八页注册进 kernel（home / create / adopt / workspace / modules / settings / tasks / sketches）')

  internals.registerPage({ id: 'probe-page', render: () => 'probe-render' })
  internals.setDefaultPage('probe-page')
  assert.equal(internals.renderPage('unknown-page', {}), 'probe-render')
  internals.setDefaultPage('home')
  ok('未知 page id 回退默认页（加能力只注册页面，不改组合根 if/else）')
}


console.log('23. 能力导航与任务看板（R-22 / v0.16.0）')
{
  // canonical 任务路由（client 只调这些；旧插件级 URL 只属于 projects alias）。
  const TASKS_LIST_URL = '/dsh-vibe-studio/tasks'
  const TASKS_ITEM_URL = '/dsh-vibe-studio/tasks/item'
  const TASK_CREATE_URL = '/dsh-vibe-studio/tasks/operations/create'
  const TASK_UPDATE_URL = '/dsh-vibe-studio/tasks/operations/update'
  const TASK_MOVE_URL = '/dsh-vibe-studio/tasks/operations/move'
  const TASK_DELETE_URL = '/dsh-vibe-studio/tasks/operations/delete'
  const TASK_RESTORE_URL = '/dsh-vibe-studio/tasks/operations/restore'

  const TASKS_PROJECTS = [{
    id: 'demo',
    path: '/tmp/vibe-projects/demo',
    dirName: 'demo',
    displayName: '演示项目',
    template: 'dsh-plugin',
    state: 'ready',
  }]

  /** 任务 fixture（只给断言需要的字段；未知字段由 normalizeTask 补齐默认值）。 */
  function taskFixture(id, statusGroup, extra) {
    return {
      id,
      title: '任务 ' + id,
      body: '正文 ' + id,
      statusGroup,
      priority: 'none',
      labels: [],
      projectPath: null,
      source: 'local',
      revision: 1,
      deletedAt: null,
      createdAt: '2026-11-05T00:00:00.000Z',
      updatedAt: '2026-11-05T00:00:00.000Z',
      ...(extra === undefined ? {} : extra),
    }
  }

  /** GET /projects 的统一响应（看板只消费它的 projects 清单）。 */
  function projectListResponse() {
    return responseOf({ parent: '/tmp/vibe-projects', projects: TASKS_PROJECTS, candidates: [], templates: [], skills: [], warnings: [] })
  }

  /** 独立的 TasksPanel 运行时（v0.18.0 / R-27：任务面板是独立 main 面板，不再在壳内切页）。 */
  function tasksHarness() {
    const harness = createRuntime()
    const view = definition.factory(() => harness.runtime)
    const h = harness.runtime.createElement
    const renderFn = () => harness.render(h(view.__internals.TasksPanel))
    return { harness, view, h, renderFn }
  }

  /** 任务面板首屏（打开左栏「任务」入口后的初始渲染）。 */
  async function openTasksPage(runtime) {
    return flatten(await settle(runtime.harness, runtime.renderFn))
  }

  /** 模拟拖拽（v0.16.2）：卡片 dragstart → 目标列 dragover（悬停高亮）→ drop。 */
  async function dragTaskTo(harness, renderFn, nodes, taskId, columnId) {
    const card = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task'] === taskId)
    assert.ok(card !== undefined, '找不到任务卡：' + taskId)
    card.props.onDragStart({ dataTransfer: { setData() {}, effectAllowed: '' } })
    let next = flatten(await settle(harness, renderFn))
    const column = next.find((node) => node.props !== undefined && node.props['data-vibe-column'] === columnId)
    assert.ok(column !== undefined, '找不到看板列：' + columnId)
    column.props.onDragOver({ preventDefault() {} })
    next = flatten(await settle(harness, renderFn))
    const hovered = next.find((node) => node.props !== undefined && node.props['data-vibe-column'] === columnId)
    assert.equal(hovered.props['data-drag-over'], 'true', '拖拽悬停时目标列应高亮')
    hovered.props.onDrop({ preventDefault() {} })
    return flatten(await settle(harness, renderFn))
  }

  // —— Model / 注册表纯函数：能力导航、任务归一化、分组 / 筛选 / 排序、表单必填、活动文案 ——
  {
    const runtime = tasksHarness()
    const model = runtime.view.__internals
    const caps = model.listCapabilities()
    assert.deepEqual(caps.map((cap) => cap.id), ['projects', 'tasks', 'sketches'])
    assert.deepEqual(caps.map((cap) => cap.label), ['项目', '任务', '示意图'])
    assert.equal(caps[0].home, 'home')
    assert.equal(caps[1].home, 'tasks')
    assert.equal(caps[2].home, 'sketches')
    assert.equal(model.capabilityOfPage('home').id, 'projects')
    assert.equal(model.capabilityOfPage('workspace').id, 'projects')
    assert.equal(model.capabilityOfPage('settings').id, 'projects')
    assert.equal(model.capabilityOfPage('tasks').id, 'tasks')
    assert.equal(model.capabilityOfPage('sketches').id, 'sketches')
    assert.equal(model.capabilityOfPage('nope'), null)
    assert.deepEqual(caps.map((cap) => cap.panel), [model.PANEL_KEY, model.TASKS_PANEL_KEY, model.SKETCHES_PANEL_KEY])
    assert.deepEqual(model.capabilitiesForPanel(model.PANEL_KEY).map((cap) => cap.id), ['projects'])
    assert.deepEqual(model.capabilitiesForPanel(model.TASKS_PANEL_KEY).map((cap) => cap.id), ['tasks'])
    assert.deepEqual(model.capabilitiesForPanel(model.SKETCHES_PANEL_KEY).map((cap) => cap.id), ['sketches'])
    assert.deepEqual(model.capabilitiesForPanel('nope'), [])
    ok('能力注册表：项目 / 任务 / 示意图按 order 排序，page → 能力归属 / panel 过滤正确')

    assert.equal(model.registerCapability({ id: 'Bad Id', label: 'x', order: 1, home: 'x', pages: ['x'] }), false)
    assert.equal(model.registerCapability({ id: 'probe-cap', label: '探针', order: 99, home: 'nope', pages: ['probe-page'] }), false)
    assert.equal(model.registerCapability({ id: 'projects', label: '覆盖', order: 1, home: 'home', pages: ['home'] }), false)
    assert.equal(model.listCapabilities().find((cap) => cap.id === 'projects').label, '项目')
    ok('能力注册校验：kebab-case / home 必须在 pages 内 / 重复 id 首个生效')

    const task = model.normalizeTask(taskFixture('t_1', 'in_progress', {
      priority: 'high',
      labels: ['ui', 'ui', ''],
      projectPath: '/tmp/vibe-projects/demo',
    }))
    assert.equal(task.statusGroup, 'in_progress')
    assert.equal(task.priority, 'high')
    assert.deepEqual(task.labels, ['ui'])
    assert.equal(task.projectPath, '/tmp/vibe-projects/demo')
    assert.equal(model.normalizeTask({ statusGroup: 'backlog' }), null)
    assert.equal(model.normalizeTask({ id: 't_x', statusGroup: 'mystery', priority: 'weird' }).statusGroup, 'backlog')
    assert.equal(model.normalizeTask({ id: 't_x', statusGroup: 'mystery', priority: 'weird' }).priority, 'none')
    assert.equal(model.normalizeTaskList({ tasks: [taskFixture('t_1', 'ready'), { nope: true }] }).tasks.length, 1)
    ok('normalizeTask / normalizeTaskList：坏条目跳过、未知枚举回落、标签去重')

    const six = [
      taskFixture('t_a', 'backlog'),
      taskFixture('t_b', 'ready'),
      taskFixture('t_c', 'in_progress'),
      taskFixture('t_d', 'review'),
      taskFixture('t_e', 'done'),
      taskFixture('t_f', 'cancelled'),
    ]
    const fiveCols = model.groupByColumn(six)
    assert.deepEqual(fiveCols.map((column) => column.id), ['backlog', 'ready', 'in_progress', 'review', 'done'])
    assert.equal(fiveCols.reduce((sum, column) => sum + column.tasks.length, 0), 5)
    assert.equal(model.groupByColumn(six, { includeCancelled: true }).length, 6)
    ok('groupByColumn：默认 5 列、cancelled 默认不出现；打开筛选后追加第 6 列')

    const sorted = model.sortTasks([
      taskFixture('t_none', 'backlog', { priority: 'none', updatedAt: '2026-11-05T03:00:00.000Z' }),
      taskFixture('t_urgent', 'backlog', { priority: 'urgent', updatedAt: '2026-11-05T01:00:00.000Z' }),
      taskFixture('t_medium', 'backlog', { priority: 'medium', updatedAt: '2026-11-05T02:00:00.000Z' }),
    ])
    assert.deepEqual(sorted.map((task) => task.id), ['t_urgent', 't_medium', 't_none'])
    const filtered = model.filterTasks([
      taskFixture('t_a', 'backlog', { title: '修复搜索', labels: ['ui'] }),
      taskFixture('t_b', 'backlog', { title: '写文档', priority: 'high', projectPath: '/tmp/vibe-projects/demo' }),
      taskFixture('t_c', 'cancelled'),
      taskFixture('t_d', 'backlog', { deletedAt: '2026-11-05T01:00:00.000Z' }),
    ], { search: 'ui' })
    assert.deepEqual(filtered.map((task) => task.id), ['t_a'])
    assert.deepEqual(model.filterTasks([taskFixture('t_b', 'backlog', { priority: 'high', projectPath: '/tmp/vibe-projects/demo' })], { priority: 'high', projectPath: '/tmp/vibe-projects/demo' }).length, 1)
    assert.equal(model.filterTasks([taskFixture('t_c', 'cancelled')], {}).length, 0)
    assert.equal(model.filterTasks([taskFixture('t_c', 'cancelled')], { includeCancelled: true }).length, 1)
    assert.equal(model.filterTasks([taskFixture('t_d', 'backlog', { deletedAt: '2026-11-05T01:00:00.000Z' })], { includeDeleted: true }).length, 1)
    ok('filterTasks：搜索标题 / 正文 / 标签，项目 / 优先级过滤，已取消 / 已删除默认排除')

    assert.equal(model.taskFormIssues({ title: '   ' }).length, 1)
    assert.equal(model.taskFormIssues({ title: '  ' })[0].field, 'title')
    const createInput = model.taskCreateInputOf({ title: '  写测试  ', body: '', statusGroup: 'review', priority: 'high', labels: 'a, b，a', projectPath: '' })
    assert.deepEqual(createInput, { title: '写测试', statusGroup: 'review', priority: 'high', labels: ['a', 'b'] })
    const stableTask = taskFixture('t_stable', 'backlog', { title: '写测试', body: '', priority: 'high', labels: ['a'], projectPath: null })
    assert.equal(model.taskPatchOf({ title: '写测试', body: '', priority: 'high', labels: 'a', projectPath: '' }, stableTask), null)
    assert.deepEqual(model.taskPatchOf({ title: '改标题', body: '', priority: 'high', labels: 'a', projectPath: '' }, stableTask), { title: '改标题' })
    assert.equal(model.projectShortNameOf('/tmp/vibe-projects/demo/'), 'demo')
    assert.ok(model.activityTextOf({ verb: 'move', from: 'backlog', to: 'done' }).includes('待办'))
    ok('表单草稿：只提示必填、空字段不传、只发变化字段、项目短名与活动文案')

    // —— 请求形状：7 条 canonical operation 的 URL / 方法 / body（假 fetch 捕获）——
    const calls = []
    const fetchImpl = async (url, init) => {
      calls.push({
        url,
        method: init !== undefined && typeof init.method === 'string' ? init.method : 'GET',
        body: init !== undefined && typeof init.body === 'string' ? JSON.parse(init.body) : null,
      })
      if (url === TASKS_LIST_URL + '?includeDeleted=1') return responseOf({ tasks: [taskFixture('t_list', 'ready')], updatedAt: '2026-11-05T00:00:00.000Z' })
      if (url === TASKS_LIST_URL) return responseOf({ tasks: [], updatedAt: '' })
      if (url.startsWith(TASKS_ITEM_URL)) return responseOf({ task: taskFixture('t_one', 'ready'), activity: [{ id: 'a_1', taskId: 't_one', verb: 'create', at: '2026-11-05T00:00:00.000Z', revision: 1 }] })
      if (url === TASK_CREATE_URL) return responseOf({ task: taskFixture('t_new', 'backlog'), created: true })
      if (url === TASK_UPDATE_URL) return responseOf({ task: taskFixture('t_one', 'ready', { revision: 2 }) })
      if (url === TASK_MOVE_URL) return responseOf({ task: taskFixture('t_one', 'done', { revision: 2 }) })
      if (url === TASK_DELETE_URL) return responseOf({ id: 't_one', deletedAt: '2026-11-05T01:00:00.000Z' })
      if (url === TASK_RESTORE_URL) return responseOf({ task: taskFixture('t_one', 'ready', { revision: 3 }) })
      throw new Error('未预期的请求：' + url)
    }
    const listed = await model.fetchTaskList({ fetchImpl, includeDeleted: true })
    assert.equal(calls[0].url, TASKS_LIST_URL + '?includeDeleted=1')
    assert.equal(calls[0].method, 'GET')
    assert.equal(listed.tasks.length, 1)
    const item = await model.fetchTaskItem({ id: 't one', fetchImpl })
    assert.equal(calls[1].url, TASKS_ITEM_URL + '?id=t%20one')
    assert.equal(item.activity.length, 1)
    const created = await model.createTask({ title: '新建' }, { fetchImpl })
    assert.equal(calls[2].url, TASK_CREATE_URL)
    assert.deepEqual(calls[2].body, { title: '新建' })
    assert.equal(created.created, true)
    await model.updateTask({ id: 't_one', revision: 1, patch: { title: '改' }, fetchImpl })
    assert.deepEqual(calls[3].body, { id: 't_one', revision: 1, patch: { title: '改' } })
    await model.moveTask({ id: 't_one', revision: 2, statusGroup: 'done', fetchImpl })
    assert.equal(calls[4].url, TASK_MOVE_URL)
    assert.deepEqual(calls[4].body, { id: 't_one', revision: 2, statusGroup: 'done' })
    await model.deleteTask({ id: 't_one', revision: 2, fetchImpl })
    assert.deepEqual(calls[5].body, { id: 't_one', revision: 2 })
    await model.restoreTask({ id: 't_one', revision: 3, fetchImpl })
    assert.deepEqual(calls[6].body, { id: 't_one', revision: 3 })
    ok('任务请求形状：list / item / create / update / move / delete / restore 全部走 canonical 路径')

    assert.ok(model.errorHintOf({ code: 'STORE_STALE' }).includes('已自动刷新'))
    assert.ok(model.errorHintOf({ code: 'STORE_UNAVAILABLE' }).includes('任务库'))
    assert.ok(model.errorHintOf({ code: 'TASK_REVISION_CONFLICT' }).includes('已自动刷新'))
    ok('STORE_STALE / STORE_UNAVAILABLE / TASK_REVISION_CONFLICT 都有可执行的下一步提示')
  }

  // —— 面板归属 + 看板：工作台无壳内导航、任务面板独立；5 列分组 / 筛选 / 刷新 ——
  {
    const originalFetch = globalThis.fetch
    const tasks = [
      taskFixture('t_backlog', 'backlog', { priority: 'low' }),
      taskFixture('t_ready', 'ready'),
      taskFixture('t_progress', 'in_progress', { priority: 'high', labels: ['ui', 'bug', 'v0.16'], projectPath: '/tmp/vibe-projects/demo' }),
      taskFixture('t_review', 'review'),
      taskFixture('t_done', 'done'),
      taskFixture('t_cancelled', 'cancelled'),
    ]
    let listCalls = 0
    globalThis.fetch = async (url) => {
      if (url === LIST_URL) return projectListResponse()
      if (url === TASKS_LIST_URL) {
        listCalls += 1
        return responseOf({ tasks, updatedAt: '2026-11-05T00:00:00.000Z' })
      }
      throw new Error('未预期的请求：' + url)
    }
    // 工作台面板：v0.37.0（R-51）起只挂 projects（示意图搬成独立入口）→ 单能力面板不渲染壳内导航。
    const shell = createRuntime()
    const shellView = definition.factory(() => shell.runtime)
    const shellH = shell.runtime.createElement
    const shellRender = () => shell.render(shellH(shellView.__internals.StudioPanel))
    const shellNodes = flatten(await settle(shell, shellRender))
    const shellNav = shellNodes.filter((node) => node.props !== undefined && typeof node.props['data-vibe-cap'] === 'string')
    assert.deepEqual(shellNav.map((node) => node.props['data-vibe-cap']), [], '单能力面板不再渲染壳内能力导航')
    assert.equal(titleOf(shellNodes), 'Vibe Studio')
    assert.equal(shellNodes.some((node) => node.props !== undefined && node.props['data-vibe-task'] !== undefined), false)
    assert.equal(shellNodes.some((node) => node.props !== undefined && node.props['data-vibe-studio-tasks'] !== undefined), false)
    assert.equal(
      shellNodes.some((node) => node.props !== undefined && node.props['data-vibe-open-sketches'] !== undefined),
      false,
      '工作台不再有「界面示意图」二级页按钮',
    )
    ok('工作台面板只挂 projects：不渲染壳内能力导航、不出现任务页 / 示意图入口（v0.37.0 / R-51）')

    // 加载态：任务面板首屏只渲染一次（不跑 effect），看到初始 loading。
    const loadingRuntime = tasksHarness()
    const loadingNodes = flatten(loadingRuntime.renderFn())
    assert.ok(textOf(loadingNodes).includes('正在读取任务'), '实际渲染：' + textOf(loadingNodes))
    ok('任务面板首屏先显示加载态（「正在读取任务…」），不白屏')

    const runtime = tasksHarness()
    const { harness, renderFn } = runtime
    let nodes = flatten(await settle(harness, renderFn))
    assert.equal(titleOf(nodes), '任务')
    assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-capnav'] !== undefined), false)
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-board'] === '5'))
    const columns = nodes.filter((node) => node.props !== undefined && typeof node.props['data-vibe-column'] === 'string')
    assert.deepEqual(columns.map((node) => node.props['data-vibe-column']), ['backlog', 'ready', 'in_progress', 'review', 'done'])
    const columnBodies = nodes.filter((node) => node.props !== undefined && typeof node.props['data-vibe-column-body'] === 'string')
    assert.deepEqual(columnBodies.map((node) => node.props['data-vibe-column-body']), ['backlog', 'ready', 'in_progress', 'review', 'done'])
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-studio-tasks'] !== undefined))
    ok('任务页根带布局锚点、每列内容区独立（v0.16.1 填满可用高度）')
    const cards = nodes.filter((node) => node.props !== undefined && typeof node.props['data-vibe-task'] === 'string')
    assert.equal(cards.length, 5)
    assert.deepEqual(cards.map((node) => node.props['data-vibe-task-column']).sort(), ['backlog', 'done', 'in_progress', 'ready', 'review'])
    assert.equal(cards.some((node) => node.props['data-vibe-task'] === 't_cancelled'), false)
    ok('任务页 5 列看板：6 个状态各一条时按列分组，cancelled 默认不出现')

    const cancelToggle = nodes.find((node) => node.props !== undefined && node.props['data-vibe-filter'] === 'cancelled')
    cancelToggle.props.onChange({ target: { checked: true } })
    nodes = flatten(await settle(harness, renderFn))
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-board'] === '6'))
    const cancelledCards = nodes.filter((node) => node.props !== undefined && node.props['data-vibe-task'] === 't_cancelled')
    assert.equal(cancelledCards.length, 1)
    ok('勾选「显示已取消」→ 出现第 6 列与 cancelled 卡片')

    cancelToggle.props.onChange({ target: { checked: false } })
    nodes = flatten(await settle(harness, renderFn))
    const projectSelect = nodes.find((node) => node.props !== undefined && node.props['data-vibe-filter'] === 'project')
    projectSelect.props.onChange({ target: { value: '/tmp/vibe-projects/demo' } })
    nodes = flatten(await settle(harness, renderFn))
    assert.deepEqual(
      nodes.filter((node) => node.props !== undefined && typeof node.props['data-vibe-task'] === 'string').map((node) => node.props['data-vibe-task']),
      ['t_progress'],
    )
    projectSelect.props.onChange({ target: { value: '' } })
    nodes = flatten(await settle(harness, renderFn))
    const searchInput = nodes.find((node) => node.props !== undefined && node.props['data-vibe-filter'] === 'search')
    searchInput.props.onChange({ target: { value: 'v0.16' } })
    nodes = flatten(await settle(harness, renderFn))
    assert.deepEqual(
      nodes.filter((node) => node.props !== undefined && typeof node.props['data-vibe-task'] === 'string').map((node) => node.props['data-vibe-task']),
      ['t_progress'],
    )
    ok('筛选栏：项目下拉与标签搜索都走 client 过滤（不额外发请求）')

    searchInput.props.onChange({ target: { value: '' } })
    nodes = flatten(await settle(harness, renderFn))
    const beforeRefresh = listCalls
    buttonByLabel(nodes, '刷新').props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    assert.equal(listCalls, beforeRefresh + 1)
    ok('筛选栏「刷新」重新只读拉取 list（无轮询，用户主动触发）')

    assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-settings'] !== undefined), false)
    ok('任务面板不显示工作台的左下角「设置」占位（设置只在工作台保留）')

    globalThis.fetch = originalFetch
  }

  // —— 空态 / 读失败 + 重试 ——
  {
    const originalFetch = globalThis.fetch
    let listOk = false
    globalThis.fetch = async (url) => {
      if (url === LIST_URL) return projectListResponse()
      if (url === TASKS_LIST_URL) {
        if (!listOk) throw new TypeError('offline')
        return responseOf({ tasks: [], updatedAt: '' })
      }
      throw new Error('未预期的请求：' + url)
    }
    const runtime = tasksHarness()
    const { harness, renderFn } = runtime
    let nodes = await openTasksPage(runtime)
    let text = textOf(nodes)
    assert.ok(text.includes('读不到任务清单'), '实际渲染：' + text)
    assert.ok(text.includes('插件 host 半身不可达'))
    assert.ok(text.includes('重试'))
    ok('读失败：错误条 + host 不可达说明 + 「重试」，不白屏')

    listOk = true
    buttonByLabel(nodes, '重试').props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    text = textOf(nodes)
    assert.ok(text.includes('还没有任务'))
    assert.equal(nodes.filter((node) => node.props !== undefined && node.props['data-vibe-column'] !== undefined).length, 5)
    assert.ok(text.includes('暂无任务'))
    ok('重试成功 → 空态说明 + 5 个空列「暂无任务」')

    globalThis.fetch = originalFetch
  }

  // —— 新建：列头「+ 新建」→ 草稿卡片 → 提交调 create（URL / body / clientToken）——
  {
    const originalFetch = globalThis.fetch
    const calls = []
    let tasks = [taskFixture('t_existing', 'backlog', { title: '已有任务' })]
    globalThis.fetch = async (url, init) => {
      calls.push({ url, method: init !== undefined ? init.method : 'GET', body: init !== undefined && typeof init.body === 'string' ? JSON.parse(init.body) : null })
      if (url === LIST_URL) return projectListResponse()
      if (url === TASKS_LIST_URL) return responseOf({ tasks, updatedAt: '' })
      if (url === TASK_CREATE_URL) {
        const body = JSON.parse(init.body)
        const task = taskFixture('t_created', body.statusGroup === undefined ? 'backlog' : body.statusGroup, {
          title: body.title,
          priority: body.priority,
          labels: body.labels,
          projectPath: body.projectPath === undefined ? null : body.projectPath,
        })
        tasks = tasks.concat([task])
        return responseOf({ task, created: true })
      }
      throw new Error('未预期的请求：' + url)
    }
    const runtime = tasksHarness()
    const { harness, renderFn } = runtime
    let nodes = await openTasksPage(runtime)
    const addButton = nodes.find((node) => node.props !== undefined && node.props['data-vibe-column-add'] === 'backlog')
    assert.ok(addButton !== undefined, '列头缺少「+ 新建」')
    addButton.props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task-draft'] === 'backlog'))
    buttonByLabel(nodes, '保存').props.onClick()
    nodes = flatten(await settle(harness, renderFn))
    assert.ok(textOf(nodes).includes('请填写任务标题'))
    assert.equal(calls.some((call) => call.url === TASK_CREATE_URL), false)
    ok('列头「+ 新建」→ 列内草稿卡；空标题只提示必填，不发请求')

    nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-draft'] === 'backlog')
      .props.onChange({ target: { value: '新任务' } })
    nodes = flatten(await settle(harness, renderFn))
    buttonByLabel(nodes, '保存').props.onClick()
    nodes = flatten(await settleAfter(harness, renderFn, 50))
    const createCall = calls.find((call) => call.url === TASK_CREATE_URL)
    assert.ok(createCall !== undefined, '缺少 create 请求')
    assert.equal(createCall.method, 'POST')
    assert.equal(createCall.body.title, '新任务')
    assert.equal(createCall.body.statusGroup, 'backlog')
    assert.equal(createCall.body.priority, 'none')
    assert.deepEqual(createCall.body.labels, [])
    assert.equal(typeof createCall.body.clientToken, 'string')
    assert.ok(createCall.body.clientToken.length > 0)
    assert.equal('body' in createCall.body, false)
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task'] === 't_created'))
    ok('提交草稿 → POST /tasks/operations/create，带 title / statusGroup / labels / clientToken；卡片出现')

    globalThis.fetch = originalFetch
  }

  // —— 移动与冲突：move 带 revision；409 自动重拉 list + 提示 ——
  {
    const originalFetch = globalThis.fetch
    const calls = []
    let moveCount = 0
    let listCalls = 0
    let current = [taskFixture('t_move', 'backlog', { title: '要移动', revision: 3 })]
    globalThis.fetch = async (url, init) => {
      calls.push({ url, body: init !== undefined && typeof init.body === 'string' ? JSON.parse(init.body) : null })
      if (url === LIST_URL) return projectListResponse()
      if (url === TASKS_LIST_URL) {
        listCalls += 1
        return responseOf({ tasks: current, updatedAt: '' })
      }
      if (url === TASK_MOVE_URL) {
        moveCount += 1
        const body = JSON.parse(init.body)
        if (moveCount === 1) {
          const updated = { ...current[0], statusGroup: 'in_progress', revision: 4, updatedAt: '2026-11-05T01:00:00.000Z' }
          current = [updated]
          return responseOf({ task: updated })
        }
        // 第二个窗口已把任务改到 done：revision 不匹配 → 409。
        current = [{ ...current[0], statusGroup: 'done', priority: 'urgent', revision: 5, updatedAt: '2026-11-05T02:00:00.000Z' }]
        return failureResponse('TASK_REVISION_CONFLICT', '任务已被其他窗口修改；请刷新后重试。')
      }
      throw new Error('未预期的请求：' + url)
    }
    const runtime = tasksHarness()
    const { harness, renderFn } = runtime
    let nodes = await openTasksPage(runtime)
    const dragCard = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task'] === 't_move')
    assert.equal(dragCard.props.draggable, true)
    assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task-move'] !== undefined), false)
    ok('任务卡整卡可拖拽、不再有状态下拉（v0.16.2）')

    nodes = await dragTaskTo(harness, renderFn, nodes, 't_move', 'in_progress')
    const firstMove = calls.find((call) => call.url === TASK_MOVE_URL)
    assert.deepEqual(firstMove.body, { id: 't_move', revision: 3, statusGroup: 'in_progress' })
    assert.equal(nodes.find((node) => node.props !== undefined && node.props['data-vibe-task'] === 't_move').props['data-vibe-task-column'], 'in_progress')
    ok('拖到「进行中」列 → move 带当前 revision，返回后用返回值换列')

    const beforeList = listCalls
    nodes = await dragTaskTo(harness, renderFn, nodes, 't_move', 'done')
    assert.ok(listCalls > beforeList, '409 后应自动重拉 list')
    assert.ok(textOf(nodes).includes('该任务已被修改，已刷新'), '实际渲染：' + textOf(nodes))
    assert.equal(nodes.find((node) => node.props !== undefined && node.props['data-vibe-task'] === 't_move').props['data-vibe-task-column'], 'done')
    ok('409 TASK_REVISION_CONFLICT → 自动重拉 list + 提示「该任务已被修改，已刷新」')

    globalThis.fetch = originalFetch
  }

  // —— 抽屉 + 删除 / 恢复：点卡片看详情（标题 / 正文 / 活动 / 项目），软删后消失 / 恢复后回来 ——
  {
    const originalFetch = globalThis.fetch
    const calls = []
    let current = [taskFixture('t_detail', 'backlog', {
      title: '抽屉任务',
      body: '任务正文内容',
      labels: ['ui'],
      projectPath: '/tmp/vibe-projects/demo',
      revision: 1,
    })]
    globalThis.fetch = async (url, init) => {
      calls.push({ url, body: init !== undefined && typeof init.body === 'string' ? JSON.parse(init.body) : null })
      if (url === LIST_URL) return projectListResponse()
      if (url === TASKS_LIST_URL) return responseOf({ tasks: current, updatedAt: '' })
      if (url.startsWith(TASKS_ITEM_URL)) {
        const task = current[0]
        return responseOf({
          task,
          activity: [{ id: 'a_1', taskId: task.id, verb: 'create', at: '2026-11-05T00:00:00.000Z', revision: task.revision }],
        })
      }
      if (url === TASK_DELETE_URL) {
        const body = JSON.parse(init.body)
        current = current.map((task) => task.id === body.id
          ? { ...task, deletedAt: '2026-11-05T01:00:00.000Z', revision: body.revision + 1 }
          : task)
        return responseOf({ id: body.id, deletedAt: '2026-11-05T01:00:00.000Z' })
      }
      if (url === TASK_RESTORE_URL) {
        const body = JSON.parse(init.body)
        current = current.map((task) => task.id === body.id
          ? { ...task, deletedAt: null, revision: body.revision + 1 }
          : task)
        return responseOf({ task: current[0] })
      }
      throw new Error('未预期的请求：' + url)
    }
    const runtime = tasksHarness()
    const { harness, renderFn } = runtime
    let nodes = await openTasksPage(runtime)
    nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-open'] === 't_detail').props.onClick()
    nodes = flatten(await settleAfter(harness, renderFn, 50))
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task-drawer'] === 't_detail'))
    const titleField = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-field'] === 'title')
    const bodyField = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-field'] === 'body')
    const projectField = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-field'] === 'project')
    assert.equal(titleField.props.value, '抽屉任务')
    assert.equal(bodyField.props.value, '任务正文内容')
    assert.equal(projectField.props.value, '/tmp/vibe-projects/demo')
    assert.equal(nodes.find((node) => node.props !== undefined && node.props['data-vibe-activity'] !== undefined).props['data-vibe-activity'], '1')
    ok('点卡片 → 详情抽屉：标题 / 正文 / 项目关联 / 活动时间线都在（GET /tasks/item）')

    nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-delete'] !== undefined).props.onClick()
    nodes = flatten(await settleAfter(harness, renderFn, 50))
    assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task'] === 't_detail'), false)
    assert.ok(textOf(nodes).includes('已删除'))
    const deleteCall = calls.find((call) => call.url === TASK_DELETE_URL)
    assert.deepEqual(deleteCall.body, { id: 't_detail', revision: 1 })
    ok('抽屉「删除」→ POST delete：卡片从默认视图消失，抽屉进入已删除态')

    nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-restore'] !== undefined).props.onClick()
    nodes = flatten(await settleAfter(harness, renderFn, 50))
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task'] === 't_detail'))
    const restoreCall = calls.find((call) => call.url === TASK_RESTORE_URL)
    assert.deepEqual(restoreCall.body, { id: 't_detail', revision: 2 })
    ok('抽屉「恢复」→ POST restore：卡片回到看板（软删除可恢复）')

    nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-close'] !== undefined).props.onClick()
    nodes = flatten(await settleAfter(harness, renderFn, 50))
    assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task-drawer'] !== undefined), false)
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-board'] !== undefined))
    ok('「关闭」抽屉 → 回到看板（不占新宿主座位）')

    globalThis.fetch = originalFetch
  }

  // —— 写失败（STORE_UNAVAILABLE）：错误条按 code 给提示，看板仍可用 ——
  {
    const originalFetch = globalThis.fetch
    globalThis.fetch = async (url, init) => {
      if (url === LIST_URL) return projectListResponse()
      if (url === TASKS_LIST_URL) return responseOf({ tasks: [taskFixture('t_hold', 'backlog', { revision: 2 })], updatedAt: '' })
      if (url === TASK_MOVE_URL) return failureResponse('STORE_UNAVAILABLE', '任务库暂时不可用；请稍后重试。')
      throw new Error('未预期的请求：' + url)
    }
    const runtime = tasksHarness()
    const { harness, renderFn } = runtime
    let nodes = await openTasksPage(runtime)
    nodes = await dragTaskTo(harness, renderFn, nodes, 't_hold', 'done')
    const text = textOf(nodes)
    assert.ok(text.includes('任务库暂时不可读写'), '实际渲染：' + text)
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-board'] !== undefined))
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task'] === 't_hold'))
    ok('写失败（STORE_UNAVAILABLE）→ 错误条 + 下一步提示，看板与卡片仍在（不白屏）')

    globalThis.fetch = originalFetch
  }
}


console.log('24. 任务派单展示与交互（R-26 / v0.17.0）')
{
  const TASKS_LIST_URL = '/dsh-vibe-studio/tasks'
  const TASKS_ITEM_URL = '/dsh-vibe-studio/tasks/item'
  const TASK_HANDOFF_URL = '/dsh-vibe-studio/tasks/operations/handoff'
  const TASK_DISPATCH_URL = '/dsh-vibe-studio/tasks/operations/dispatch'

  const TASK_PROJECTS = [{
    id: 'demo',
    path: '/tmp/vibe-projects/demo',
    dirName: 'demo',
    displayName: '演示项目',
    template: 'dsh-plugin',
    state: 'ready',
  }]

  /** 任务 fixture（与 §23 同形；只给断言需要的字段）。 */
  function taskFixture(id, statusGroup, extra) {
    return {
      id,
      title: '任务 ' + id,
      body: '正文 ' + id,
      statusGroup,
      priority: 'none',
      labels: [],
      projectPath: null,
      source: 'local',
      sessionIds: [],
      revision: 1,
      deletedAt: null,
      createdAt: '2026-11-05T00:00:00.000Z',
      updatedAt: '2026-11-05T00:00:00.000Z',
      ...(extra === undefined ? {} : extra),
    }
  }

  function projectListResponse() {
    return responseOf({ parent: '/tmp/vibe-projects', projects: TASK_PROJECTS, candidates: [], templates: [], skills: [], warnings: [] })
  }

  /** 直接渲染任务面板（不需要壳 / 能力导航）：便于注入 openSession 与 pollIntervalMs。 */
  function panelHarness(props) {
    const harness = createRuntime()
    const view = definition.factory(() => harness.runtime)
    const h = harness.runtime.createElement
    const renderFn = () => harness.render(h(view.__internals.TaskBoardPanel, props))
    return { harness, view, h, renderFn }
  }

  /** 任务面板路径（覆盖 app.js 的 TasksPanel 接线：projects 清单 + openSession 注入）。 */
  async function openTasksPanel(runtime) {
    return flatten(await settle(runtime.harness, runtime.renderFn))
  }

  // —— 派单元信息 / 派生规则 / 请求形状 / 错误码文案（纯函数 + 假 fetch） ——
  {
    const harness = createRuntime()
    const model = definition.factory(() => harness.runtime).__internals
    assert.deepEqual(model.emptyDispatch(), { enabled: false, paused: false, running: 0, limit: 0 })
    assert.deepEqual(model.normalizeDispatch(undefined), { enabled: false, paused: false, running: 0, limit: 0 })
    assert.deepEqual(model.normalizeDispatch({ enabled: true, paused: true, running: 2, limit: 3 }), { enabled: true, paused: true, running: 2, limit: 3 })
    const listed = model.normalizeTaskList({ tasks: [], dispatch: { enabled: true, paused: false, running: 1, limit: 4 } })
    assert.equal(listed.dispatch.limit, 4)
    assert.equal(model.latestSessionIdOf(taskFixture('t_s', 'in_progress', { sessionIds: ['s1', 's2'] })), 's2')
    assert.equal(model.taskDispatchedOf(taskFixture('t_s', 'in_progress', { sessionIds: ['s1'] })), true)
    assert.equal(model.taskDispatchedOf(taskFixture('t_s', 'in_progress')), false)
    assert.equal(model.taskDispatchedOf(taskFixture('t_s', 'ready', { sessionIds: ['s1'] })), false)
    assert.ok(model.activityTextOf({ verb: 'dispatch' }).includes('派单'))
    ok('派单元信息安全回落（缺省=关闭 0/0）+ 已派单派生（进行中且有会话）+ 活动文案')

    const calls = []
    const fetchImpl = async (url, init) => {
      calls.push({
        url,
        method: init !== undefined && typeof init.method === 'string' ? init.method : 'GET',
        body: init !== undefined && typeof init.body === 'string' ? JSON.parse(init.body) : null,
      })
      if (url === TASK_HANDOFF_URL) {
        return responseOf({
          task: taskFixture('t_one', 'in_progress', { revision: 2, sessionIds: ['s-new'] }),
          session: { delivered: true, sessionId: 's-new' },
        })
      }
      if (url === TASK_DISPATCH_URL) return responseOf({ dispatch: { enabled: true, paused: true, running: 1, limit: 3 } })
      throw new Error('未预期的请求：' + url)
    }
    const handoff = await model.handoffTask({ id: 't_one', revision: 1, fetchImpl })
    assert.equal(calls[0].url, TASK_HANDOFF_URL)
    assert.equal(calls[0].method, 'POST')
    assert.deepEqual(calls[0].body, { id: 't_one', revision: 1 })
    assert.equal(handoff.task.statusGroup, 'in_progress')
    assert.equal(handoff.session.delivered, true)
    assert.equal(handoff.session.sessionId, 's-new')
    const dispatch = await model.setDispatchPaused({ paused: true, fetchImpl })
    assert.equal(calls[1].url, TASK_DISPATCH_URL)
    assert.deepEqual(calls[1].body, { paused: true })
    assert.equal(dispatch.paused, true)
    ok('handoff / dispatch 请求形状：POST canonical 路径 + { id, revision } / { paused }')

    assert.ok(model.errorHintOf({ code: 'TASK_PROJECT_REQUIRED' }).includes('关联项目'))
    assert.ok(model.errorHintOf({ code: 'TASK_PROJECT_UNAVAILABLE' }).includes('项目目录'))
    assert.ok(model.errorHintOf({ code: 'TASK_ALREADY_RUNNING' }).includes('已有'))
    assert.ok(model.errorHintOf({ code: 'SESSION_UNAVAILABLE' }).includes('会话服务'))
    assert.ok(model.errorHintOf({ code: 'SESSION_CREATE_FAILED' }).includes('创建 DSH 会话失败'))
    assert.ok(model.errorHintOf({ code: 'SESSION_PROMPT_FAILED' }).includes('打开会话'))
    ok('派单错误码（PROJECT_REQUIRED / UNAVAILABLE / ALREADY_RUNNING / SESSION_*）都有下一步提示')
  }

  // —— 页头派单条 + 卡片「已派单」标记（列表 dispatch 元信息驱动） ——
  {
    const originalFetch = globalThis.fetch
    const tasks = [
      taskFixture('t_disp', 'in_progress', { projectPath: '/tmp/vibe-projects/demo', sessionIds: ['s-running-1'], revision: 2 }),
      taskFixture('t_ready', 'ready', { projectPath: '/tmp/vibe-projects/demo' }),
    ]
    globalThis.fetch = async (url) => {
      if (url === TASKS_LIST_URL) {
        return responseOf({ tasks, updatedAt: '', dispatch: { enabled: true, paused: false, running: 2, limit: 3 } })
      }
      throw new Error('未预期的请求：' + url)
    }
    const runtime = panelHarness({ projects: TASK_PROJECTS, openSession: () => {}, pollIntervalMs: 0 })
    const { harness, renderFn } = runtime
    let nodes = flatten(await settle(harness, renderFn))
    const bar = nodes.find((node) => node.props !== undefined && node.props['data-vibe-dispatch'] !== undefined)
    assert.ok(bar !== undefined, '缺少页头派单条')
    assert.ok(textOf(nodes).includes('派单 2/3'), '实际渲染：' + textOf(nodes))
    const toggle = nodes.find((node) => node.props !== undefined && node.props['data-vibe-dispatch-toggle'] !== undefined)
    assert.equal(toggle.props['aria-pressed'], 'false')
    assert.equal(textOf(flatten(toggle.children)), '暂停')
    ok('页头派单条显示「派单 2/3」+ 暂停按钮（aria-pressed=false）')

    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task-dispatch'] === 't_disp'))
    assert.equal(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task-dispatch'] === 't_ready'), false)
    assert.ok(textOf(nodes).includes('已派单'))
    ok('卡片「已派单」标记：进行中 + sessionIds 才有，就绪卡没有')

    globalThis.fetch = originalFetch
  }

  // —— 抽屉「会话」小节 + 打开会话（全壳路径，验证 app.js 注入 uiWorkspace） ——
  {
    const originalFetch = globalThis.fetch
    const opened = []
    const task = taskFixture('t_session', 'in_progress', {
      projectPath: '/tmp/vibe-projects/demo',
      sessionIds: ['s-running-9'],
      revision: 2,
    })
    globalThis.fetch = async (url) => {
      if (url === LIST_URL) return projectListResponse()
      if (url === TASKS_LIST_URL) return responseOf({ tasks: [task], updatedAt: '', dispatch: { enabled: true, paused: false, running: 1, limit: 3 } })
      if (url.startsWith(TASKS_ITEM_URL)) {
        return responseOf({ task, activity: [{ id: 'a_d', taskId: task.id, verb: 'dispatch', to: 's-running-9', at: '2026-11-05T00:00:00.000Z', revision: 2 }] })
      }
      throw new Error('未预期的请求：' + url)
    }
    const harness = createRuntime()
    const view = definition.factory(() => harness.runtime)
    // app.js 的 uiServices 是模块内单例：从探针注入打开会话的桩，验证 TasksPanel 的 openSession 接线。
    view.__internals.uiServices.openSession = (sessionId) => { opened.push(sessionId) }
    const h = harness.runtime.createElement
    const renderFn = () => harness.render(h(view.__internals.TasksPanel))
    let nodes = await openTasksPanel({ harness, view, renderFn })
    nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-open'] === 't_session').props.onClick()
    nodes = flatten(await settleAfter(harness, renderFn, 50))
    const sessions = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-sessions'] !== undefined)
    assert.ok(sessions !== undefined, '抽屉缺少「会话」小节')
    assert.equal(sessions.props['data-vibe-task-sessions'], 's-running-9')
    const openButton = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-open-session'] === 's-running-9')
    assert.ok(openButton !== undefined, '缺少「打开会话」按钮')
    assert.equal(openButton.props.disabled, false)
    openButton.props.onClick()
    assert.deepEqual(opened, ['s-running-9'])
    ok('抽屉「会话」显示最近 sessionId，「打开会话」经 app 注入的 uiWorkspace 打开')

    globalThis.fetch = originalFetch
  }

  // —— 「交给 DSH」成功：URL / body / revision → 任务换列 + 已派单标记 ——
  {
    const originalFetch = globalThis.fetch
    const calls = []
    const opened = []
    let current = [taskFixture('t_hand', 'ready', { projectPath: '/tmp/vibe-projects/demo', revision: 2 })]
    globalThis.fetch = async (url, init) => {
      calls.push({ url, body: init !== undefined && typeof init.body === 'string' ? JSON.parse(init.body) : null })
      if (url === TASKS_LIST_URL) return responseOf({ tasks: current, updatedAt: '', dispatch: { enabled: true, paused: false, running: 0, limit: 3 } })
      if (url.startsWith(TASKS_ITEM_URL)) return responseOf({ task: current[0], activity: [] })
      if (url === TASK_HANDOFF_URL) {
        const body = JSON.parse(init.body)
        const updated = { ...current[0], statusGroup: 'in_progress', sessionIds: ['s-new-1'], revision: body.revision + 1 }
        current = [updated]
        return responseOf({ task: updated, session: { delivered: true, sessionId: 's-new-1' } })
      }
      throw new Error('未预期的请求：' + url)
    }
    const runtime = panelHarness({ projects: TASK_PROJECTS, openSession: (id) => { opened.push(id) }, pollIntervalMs: 0 })
    const { harness, renderFn } = runtime
    let nodes = flatten(await settle(harness, renderFn))
    nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-open'] === 't_hand').props.onClick()
    nodes = flatten(await settleAfter(harness, renderFn, 50))
    const handoffButton = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-handoff'] === 't_hand')
    assert.ok(handoffButton !== undefined, '抽屉缺少「交给 DSH」按钮')
    assert.equal(handoffButton.props.disabled, false)
    handoffButton.props.onClick()
    nodes = flatten(await settleAfter(harness, renderFn, 50))
    const handoffCall = calls.find((call) => call.url === TASK_HANDOFF_URL)
    assert.ok(handoffCall !== undefined, '缺少 handoff 请求')
    assert.deepEqual(handoffCall.body, { id: 't_hand', revision: 2 })
    const card = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task'] === 't_hand')
    assert.equal(card.props['data-vibe-task-column'], 'in_progress')
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task-dispatch'] === 't_hand'))
    assert.ok(textOf(nodes).includes('已派单'))
    ok('「交给 DSH」→ POST handoff 带 { id, revision }；返回后任务转进行中并出现「已派单」')

    globalThis.fetch = originalFetch
  }

  // —— 投递失败（200 + delivered=false）：提示「会话已创建，简报投递失败」+ 打开会话兜底 ——
  {
    const originalFetch = globalThis.fetch
    const opened = []
    const task = taskFixture('t_prompt', 'ready', { projectPath: '/tmp/vibe-projects/demo', revision: 1 })
    globalThis.fetch = async (url) => {
      if (url === TASKS_LIST_URL) return responseOf({ tasks: [task], updatedAt: '', dispatch: { enabled: true, paused: false, running: 0, limit: 3 } })
      if (url.startsWith(TASKS_ITEM_URL)) return responseOf({ task, activity: [] })
      if (url === TASK_HANDOFF_URL) {
        return responseOf({
          task,
          session: { delivered: false, sessionId: 's-created-1', code: 'SESSION_PROMPT_FAILED', message: '简报投递超时。' },
        })
      }
      throw new Error('未预期的请求：' + url)
    }
    const runtime = panelHarness({ projects: TASK_PROJECTS, openSession: (id) => { opened.push(id) }, pollIntervalMs: 0 })
    const { harness, renderFn } = runtime
    let nodes = flatten(await settle(harness, renderFn))
    nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-open'] === 't_prompt').props.onClick()
    nodes = flatten(await settleAfter(harness, renderFn, 50))
    nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-handoff'] === 't_prompt').props.onClick()
    nodes = flatten(await settleAfter(harness, renderFn, 50))
    const text = textOf(nodes)
    assert.ok(text.includes('会话已创建，简报投递失败'), '实际渲染：' + text)
    assert.ok(text.includes('简报投递超时'))
    const failOpen = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-open-failed-session'] === 's-created-1')
    assert.ok(failOpen !== undefined, '缺少投递失败时的打开会话入口')
    failOpen.props.onClick()
    assert.deepEqual(opened, ['s-created-1'])
    ok('投递失败（200 + delivered=false）→ 提示「会话已创建，简报投递失败」且可打开已建会话')

    globalThis.fetch = originalFetch
  }

  // —— 409 TASK_ALREADY_RUNNING：显示提示、不自动重拉整页 ——
  {
    const originalFetch = globalThis.fetch
    let listCalls = 0
    const task = taskFixture('t_running', 'ready', { projectPath: '/tmp/vibe-projects/demo', revision: 1 })
    globalThis.fetch = async (url) => {
      if (url === TASKS_LIST_URL) {
        listCalls += 1
        return responseOf({ tasks: [task], updatedAt: '', dispatch: { enabled: true, paused: false, running: 3, limit: 3 } })
      }
      if (url.startsWith(TASKS_ITEM_URL)) return responseOf({ task, activity: [] })
      if (url === TASK_HANDOFF_URL) return failureResponse('TASK_ALREADY_RUNNING', '该任务已有在跑的派单会话；请等它结束。')
      throw new Error('未预期的请求：' + url)
    }
    const runtime = panelHarness({ projects: TASK_PROJECTS, openSession: () => {}, pollIntervalMs: 0 })
    const { harness, renderFn } = runtime
    let nodes = flatten(await settle(harness, renderFn))
    nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-open'] === 't_running').props.onClick()
    nodes = flatten(await settleAfter(harness, renderFn, 50))
    const before = listCalls
    nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-handoff'] === 't_running').props.onClick()
    nodes = flatten(await settleAfter(harness, renderFn, 50))
    const text = textOf(nodes)
    assert.ok(text.includes('已有在跑的派单会话'), '实际渲染：' + text)
    assert.equal(listCalls, before, 'TASK_ALREADY_RUNNING 不应重拉整页')
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task'] === 't_running'))
    ok('409 TASK_ALREADY_RUNNING → 错误条提示且不重拉整页，看板仍可用')

    globalThis.fetch = originalFetch
  }

  // —— 未关联项目：按钮禁用 + 说明，不发请求 ——
  {
    const originalFetch = globalThis.fetch
    const calls = []
    const task = taskFixture('t_noproj', 'ready', { projectPath: null, revision: 1 })
    globalThis.fetch = async (url, init) => {
      calls.push({ url, body: init !== undefined && typeof init.body === 'string' ? JSON.parse(init.body) : null })
      if (url === TASKS_LIST_URL) return responseOf({ tasks: [task], updatedAt: '' })
      if (url.startsWith(TASKS_ITEM_URL)) return responseOf({ task, activity: [] })
      throw new Error('未预期的请求：' + url)
    }
    const runtime = panelHarness({ projects: TASK_PROJECTS, openSession: () => {}, pollIntervalMs: 0 })
    const { harness, renderFn } = runtime
    let nodes = flatten(await settle(harness, renderFn))
    nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-open'] === 't_noproj').props.onClick()
    nodes = flatten(await settleAfter(harness, renderFn, 50))
    const handoffButton = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-handoff'] === 't_noproj')
    assert.equal(handoffButton.props.disabled, true)
    const hint = nodes.find((node) => node.props !== undefined && node.props['data-vibe-task-handoff-hint'] !== undefined)
    assert.ok(hint !== undefined, '缺少禁用原因说明')
    assert.ok(textOf(flatten(hint.children)).includes('关联项目'))
    assert.equal(calls.some((call) => call.url === TASK_HANDOFF_URL), false)
    ok('任务未关联项目 → 「交给 DSH」禁用并说明原因，不发请求')

    globalThis.fetch = originalFetch
  }

  // —— 暂停：POST dispatch { paused:true } → 页头更新为已暂停 ——
  {
    const originalFetch = globalThis.fetch
    const calls = []
    const task = taskFixture('t_pause', 'ready', { revision: 1 })
    globalThis.fetch = async (url, init) => {
      calls.push({ url, body: init !== undefined && typeof init.body === 'string' ? JSON.parse(init.body) : null })
      if (url === TASKS_LIST_URL) return responseOf({ tasks: [task], updatedAt: '', dispatch: { enabled: true, paused: false, running: 1, limit: 3 } })
      if (url === TASK_DISPATCH_URL) {
        return responseOf({ dispatch: { enabled: true, paused: true, running: 1, limit: 3 } })
      }
      throw new Error('未预期的请求：' + url)
    }
    const runtime = panelHarness({ projects: TASK_PROJECTS, openSession: () => {}, pollIntervalMs: 0 })
    const { harness, renderFn } = runtime
    let nodes = flatten(await settle(harness, renderFn))
    nodes.find((node) => node.props !== undefined && node.props['data-vibe-dispatch-toggle'] !== undefined).props.onClick()
    nodes = flatten(await settleAfter(harness, renderFn, 50))
    const dispatchCall = calls.find((call) => call.url === TASK_DISPATCH_URL)
    assert.ok(dispatchCall !== undefined, '缺少 dispatch 请求')
    assert.deepEqual(dispatchCall.body, { paused: true })
    const toggle = nodes.find((node) => node.props !== undefined && node.props['data-vibe-dispatch-toggle'] !== undefined)
    assert.equal(toggle.props['aria-pressed'], 'true')
    assert.ok(textOf(nodes).includes('已暂停'))
    assert.ok(textOf(nodes).includes('派单 1/3'))
    ok('点击「暂停」→ POST dispatch { paused:true }，页头显示「已暂停」且 aria-pressed=true')

    globalThis.fetch = originalFetch
  }

  // —— 轮询：注入短间隔会 quiet 重拉 list；document.hidden 时跳过；卸载清理 interval ——
  {
    const originalFetch = globalThis.fetch
    // 先清掉 §23 / §24 里挂载过但未卸载的 interval，避免手动 tick 时触发旧看板。
    for (const handle of fakeIntervals) handle.cleared = true
    let listCalls = 0
    const task = taskFixture('t_poll', 'ready', { revision: 1 })
    globalThis.fetch = async (url) => {
      if (url === TASKS_LIST_URL) {
        listCalls += 1
        return responseOf({ tasks: [task], updatedAt: '', dispatch: { enabled: true, paused: false, running: 0, limit: 3 } })
      }
      throw new Error('未预期的请求：' + url)
    }
    const runtime = panelHarness({ projects: TASK_PROJECTS, openSession: () => {}, pollIntervalMs: 20 })
    const { harness, renderFn } = runtime
    try {
      let nodes = flatten(await settle(harness, renderFn))
      const initial = listCalls
      runFakeIntervals()
      nodes = flatten(await settle(harness, renderFn))
      assert.ok(listCalls > initial, '轮询到点应重拉 list')
      assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-task'] === 't_poll'))
      ok('注入短间隔后轮询到点 quiet 重拉 list（卡片仍在，不闪屏）')

      globalThis.document = { hidden: true }
      const hiddenCalls = listCalls
      runFakeIntervals()
      nodes = flatten(await settle(harness, renderFn))
      assert.equal(listCalls, hiddenCalls)
      ok('document.hidden=true 时跳过轮询（不额外拉 list）')

      globalThis.document = { hidden: false }
      runFakeIntervals()
      nodes = flatten(await settle(harness, renderFn))
      assert.ok(listCalls > hiddenCalls)
      ok('页面恢复可见后轮询继续（document.hidden=false）')
    } finally {
      runtime.harness.unmount()
      delete globalThis.document
      globalThis.fetch = originalFetch
    }
  }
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

  // 6) 设置页接线：pages.js 必须把 mcp 透传给 WorkspaceSettingsPanel（漏传 = 区块不出现）。
  const detailSource = {
    state: { path: detail.path, phase: 'ready', detail, error: null },
    path: detail.path,
    reload() {},
  }
  const pageNodes = flatten(expand(internals.renderPage(internals.PAGE_SETTINGS, {
    detail: detailSource,
    templates: [],
    mcp: panelOf({ mcp: mcpOf({ enabled: ['devtools'] }) }),
    onAdopt() {},
    onBack() {},
    onBackWorkspace() {},
  })))
  assert.ok(attr(pageNodes, 'data-vibe-mcp', 'assigned') !== undefined, '设置页没有渲染 MCP 区块：pages.js 漏传 props.mcp')
  ok('设置页接线：pages.js 透传 props.mcp，MCP 区块随设置页渲染')
}

console.log('27. 界面示意图（R-40 / v0.32.0：原语 + 变体 + 布局意图；R-41 / v0.33.0：画面插槽）')
{
  /** 递归断言「文档里没有坐标 / 像素字段」（导出的 JSON 不存在任何坐标 / 像素字段）。 */
  function coordinatesIn(value, path, out) {
    if (value === null || typeof value !== 'object') return out
    if (Array.isArray(value)) {
      value.forEach((item, index) => coordinatesIn(item, path + '[' + String(index) + ']', out))
      return out
    }
    for (const [key, child] of Object.entries(value)) {
      if (['x', 'y', 'left', 'top', 'right', 'bottom', 'width', 'height', 'px'].includes(key)) {
        out.push(path + '.' + key)
        continue
      }
      coordinatesIn(child, path + '.' + key, out)
    }
    return out
  }
  function noCoordinates(doc, label) {
    const found = coordinatesIn(doc, '', [])
    assert.deepEqual(found, [], label + ' 里出现了坐标 / 像素字段：' + found.join(', '))
  }

  // 1) 契约：空白草图是合法 v2 文档；12 个原语 / 5 个分组 / 24 个语义标签都在 model 一处。
  const empty = internals.createEmptySketch('demo-sketch', '演示草图')
  assert.equal(empty.format, 'ui-sketch/v3')
  // 跨半身一致性：host 写面认的 format 必须就是 client 产出的这个值（否则保存永远 400）。
  assert.equal(HOST_SKETCH_FORMAT, internals.SKETCH_FORMAT, 'host / client 的 format 漂移：保存会被 host 拒绝')
  assert.equal(HOST_SKETCH_FORMAT, empty.format)
  assert.equal(empty.name, 'demo-sketch')
  assert.equal(empty.entry, 'main-window')
  assert.equal(empty.screens.length, 1)
  assert.equal(empty.screens[0].root.type, 'vstack')
  assert.equal(empty.screens[0].root.role, 'region')
  const emptyResult = internals.validateSketch(empty)
  assert.deepEqual([emptyResult.errors.length, emptyResult.warnings.length], [0, 1])
  assert.equal(emptyResult.warnings[0].where, 'style.reference')
  assert.equal(internals.sketchPrimitiveIds().length, 12, 'v3 有 12 个原语（v0.33.0 加 screen 插槽）')
  assert.equal(internals.sketchPaletteGroups().length, 5, '调色板按 5 个原语分组')
  assert.equal(internals.sketchTagOptions().flatMap((group) => group.tags).length, 24, '语义标签 24 项')
  assert.ok(internals.sketchPresetList().length >= 5, '常用组合至少 5 个')
  const defaultBtn = internals.sketchDefaultElement('control', 'button', 'btn-01')
  assert.equal(defaultBtn.label, '按钮')
  assert.equal(defaultBtn.role, 'button')
  assert.equal(defaultBtn.type, 'control')
  assert.equal(defaultBtn.variant, 'button')
  const defaultList = internals.sketchDefaultElement('data', 'list', 'list-01')
  assert.ok(defaultList.data.sample.length >= 1)
  assert.equal(internals.sketchDefaultElement('nope', '', 'x-01'), null)
  noCoordinates(empty, '空白草图')
  ok('契约：空白草图合法（v3 / 12 个原语 / 5 组 / 24 个语义标签 / single sizing），文档里没有坐标字段')

  // 2) 校验：v1 直接报「不再支持」；未知 type / 缺 type / 叶子装 children / role 词表 / root 尺寸 / sample 键 / 孤立画面。
  const legacy = internals.createEmptySketch('legacy-sketch', '旧例子')
  legacy.format = 'ui-sketch/v1'
  const legacyResult = internals.validateSketch(legacy)
  assert.equal(legacyResult.errors.length, 1, 'v1 文档只给一条能照做的错误')
  assert.ok(legacyResult.errors[0].message.includes('ui-sketch/v1'), '错误要说明 v1 不再支持')
  const legacyV2 = internals.createEmptySketch('legacy-v2', '上一版例子')
  legacyV2.format = 'ui-sketch/v2'
  legacyV2.screens[0].root.children = [{ id: 'btn-old', type: 'control', variant: 'button', label: '保存', hint: '写回', layout: { size: 'lg', fill: 'both' } }]
  const legacyV2Result = internals.validateSketch(legacyV2)
  assert.equal(legacyV2Result.errors.length, 1, 'v2 文档同样只给一条旧格式错误')
  assert.ok(legacyV2Result.errors[0].message.includes('v2') && legacyV2Result.errors[0].message.includes('layout.sizing'), 'v2 错误要指向单值 sizing 与映射')
  const bad = internals.createEmptySketch('bad-sketch', '坏例子')
  bad.screens[0].root.layout = { sizing: 'md' }
  bad.screens[0].root.children = [
    { id: 'leaf-a', type: 'control', variant: 'button', label: '', hint: '', children: [{ id: 'kid-a', type: 'text', label: 'x', hint: 'x' }] },
    { id: 'unknown-a', type: 'nope', label: '', hint: '未知原语' },
    { id: 'no-type-a', label: 'x', hint: 'x' },
    { id: 'tag-a', type: 'text', label: 'x', hint: 'x', role: 'nope' },
    { id: 'data-a', type: 'data', variant: 'list', label: '列表', hint: 'x', data: { fields: ['列'], sample: [{ 别的列: 'x' }] } },
  ]
  const badResult = internals.validateSketch(bad)
  const whereSet = badResult.errors.map((error) => error.where)
  assert.ok(whereSet.some((where) => where.endsWith('.root.layout.sizing')), 'root 带 layout.sizing 必须报错')
  // v3：旧 size / fill 两个键明确报错，并指向 sizing
  const oldKeys = internals.createEmptySketch('old-keys', '旧键')
  oldKeys.screens[0].root.children = [
    { id: 'old-size', type: 'control', variant: 'button', label: 'x', hint: 'x', layout: { size: 'lg' } },
    { id: 'old-fill', type: 'control', variant: 'button', label: 'x', hint: 'x', layout: { fill: 'both' } },
    { id: 'bad-sizing', type: 'control', variant: 'button', label: 'x', hint: 'x', layout: { sizing: '999px' } },
  ]
  const oldKeysWhere = internals.validateSketch(oldKeys).errors.map((error) => error.where)
  assert.ok(oldKeysWhere.some((where) => where.includes('old-size') && where.endsWith('.layout.size')), 'v3 里 layout.size 必须报错并指向 sizing')
  assert.ok(oldKeysWhere.some((where) => where.includes('old-fill') && where.endsWith('.layout.fill')), 'v3 里 layout.fill 必须报错并指向 sizing')
  assert.ok(oldKeysWhere.some((where) => where.includes('bad-sizing') && where.endsWith('.layout.sizing')), 'sizing 非法值必须报错')
  // zstack 子元素的沿轴占满不生效：warning，不阻断
  const zChildDoc = internals.createEmptySketch('z-child', '层叠子元素')
  zChildDoc.screens[0].root.children = [{ id: 'z-box', type: 'zstack', label: '', hint: '层叠', children: [{ id: 'z-fill', type: 'text', label: '浮层字', hint: '浮层', layout: { sizing: 'fill' } }] }]
  const zChildResult = internals.validateSketch(zChildDoc)
  assert.deepEqual(zChildResult.errors, [], '层叠子元素 sizing=fill 不报错')
  assert.ok(zChildResult.warnings.some((warning) => warning.where.includes('z-fill') && warning.where.endsWith('.layout.sizing')), '层叠子元素沿轴占满给 warning')
  assert.ok(whereSet.includes('screens[0].root.children[leaf-a].children'), '叶子装 children 必须报错')
  assert.ok(whereSet.includes('screens[0].root.children[leaf-a].label'), 'control 空 label 必须报错')
  assert.ok(whereSet.some((where) => where.includes('no-type-a') && where.endsWith('.type')), '缺 type 必须报错')
  assert.ok(whereSet.some((where) => where.includes('tag-a') && where.endsWith('.role')), 'role 不在词表必须报错')
  assert.ok(whereSet.some((where) => where.includes('data-a') && where.includes('.data.sample')), 'sample 键不在 fields 里必须报错')
  assert.ok(badResult.warnings.some((warning) => warning.where.includes('unknown-a') && warning.where.endsWith('.type')), '未知 type 只给 warning + 占位渲染')
  const orphanDoc = internals.createEmptySketch('orphan-sketch', '孤立画面')
  orphanDoc.screens.push({ id: 'lonely-screen', type: 'page', title: '没人能到', intent: '', root: { id: 'root', type: 'vstack', label: '', hint: '根' } })
  const orphanResult = internals.validateSketch(orphanDoc)
  assert.ok(orphanResult.warnings.some((warning) => warning.where === 'screens(lonely-screen)'), '固定画面没有入口必须给孤立警告')
  assert.equal(internals.validateSketch({}).errors[0].where, 'format')
  assert.equal(internals.validateSketch(null).errors.length, 1)
  ok('校验：v1 不再支持 / 未知 type / 缺 type / 叶子装 children / role 词表 / root 尺寸 / sample 键 / 孤立画面都有稳定 where')

  // 3) 压缩树：type/variant 标识、容器用 name=、role / 布局意图 / 动作 / hint；不出现坐标。
  const treeDoc = internals.createEmptySketch('tree-sketch', '树的例子')
  treeDoc.screens[0].root.children = [
    {
      id: 'head', type: 'hstack', role: 'header', label: '页头', hint: '页头容器',
      layout: { gap: 'sm', justify: 'between', align: 'center' },
      children: [
        { id: 'btn-ok', type: 'control', variant: 'button', role: 'button', label: '保存', hint: '写回文档', emphasis: 'primary', layout: { sizing: 'grow' }, actions: [{ trigger: 'click', do: 'open', target: 'detail-modal' }] },
      ],
    },
  ]
  treeDoc.screens.push({ id: 'detail-modal', type: 'modal', title: '细节', intent: '', size: 'md', root: { id: 'root', type: 'vstack', label: '', hint: '根' } })
  const treeText = internals.sketchTreeText(treeDoc)
  assert.ok(treeText.startsWith('# ui-sketch/v3 · 树的例子'))
  assert.ok(treeText.includes('[hstack#head]') && treeText.includes('name="页头"'), '容器输出 name=')
  assert.ok(treeText.includes('[control/button#btn-ok]') && treeText.includes('"保存"'), '叶子输出 type/variant 与真实文案')
  assert.ok(treeText.includes('role=header') && treeText.includes('role=button'))
  assert.ok(treeText.includes('justify=between') && treeText.includes('sizing=grow'))
  assert.ok(!treeText.includes('fill=') && !treeText.includes('size=xs'), '压缩树只出 sizing，不再出 size= / fill=')
  assert.ok(treeText.includes('act=click→open(detail-modal)'))
  assert.ok(treeText.includes('hint="写回文档"'))
  assert.ok(!treeText.includes('px'), '压缩树不允许出现像素')
  assert.equal(internals.parseSketchText('not json').document, null)
  assert.equal(internals.parseSketchText('[1]').document, null)
  assert.equal(internals.parseSketchText('{}').document.id, undefined)
  ok('压缩树：type/variant / name= / role / 布局意图 / 动作 / hint，且没有像素')

  // 4) 编辑操作：重排 / 换父 / 插入原语 / 插入组合 / 尺寸档位 / 字段 / 重命名 / 画面增删，patch 只含意图。
  const editBase = internals.createEmptySketch('edit-sketch', '编辑例子')
  editBase.screens[0].root.children = [
    {
      id: 'toolbar', type: 'hstack', role: 'toolbar', label: '工具条', hint: '一排操作',
      children: [
        { id: 'btn-a', type: 'control', variant: 'button', role: 'button', label: 'A', hint: '甲' },
        { id: 'btn-b', type: 'control', variant: 'button', role: 'button', label: 'B', hint: '乙' },
      ],
    },
    {
      id: 'body', type: 'vstack', role: 'region', label: '主区', hint: '内容',
      children: [{ id: 'text-a', type: 'text', label: '一段说明', hint: '说明' }],
    },
  ]
  const reordered = internals.moveSketchNode(editBase, { screenId: 'main-window', elId: 'btn-a', hostElId: 'toolbar', index: 2 })
  assert.equal(reordered.patch.op, 'move')
  assert.deepEqual(reordered.document.screens[0].root.children[0].children.map((el) => el.id), ['btn-b', 'btn-a'])
  assert.deepEqual(Object.keys(reordered.patch).sort(), ['elId', 'hostElId', 'index', 'op', 'screenId'])
  noCoordinates(reordered.document, '重排后的文档')
  const reparented = internals.moveSketchNode(reordered.document, { screenId: 'main-window', elId: 'btn-b', hostElId: 'body', index: 0 })
  assert.deepEqual(reparented.document.screens[0].root.children[1].children.map((el) => el.id), ['btn-b', 'text-a'])
  assert.equal(internals.moveSketchNode(editBase, { screenId: 'main-window', elId: 'toolbar', hostElId: 'btn-a', index: 0 }).reason, 'HOST_NOT_CONTAINER')
  assert.equal(internals.moveSketchNode(editBase, { screenId: 'main-window', elId: 'body', hostElId: 'body', index: 0 }).reason, 'DROP_ON_SELF')
  const inserted = internals.insertSketchNode(editBase, { screenId: 'main-window', hostElId: 'toolbar', index: 1, type: 'control', variant: 'icon-button' })
  assert.equal(inserted.patch.op, 'insert')
  assert.equal(inserted.patch.elId, 'icon-button-01')
  assert.equal(inserted.document.screens[0].root.children[0].children.length, 3)
  const insertedAgain = internals.insertSketchNode(inserted.document, { screenId: 'main-window', hostElId: 'toolbar', index: 1, type: 'control', variant: 'icon-button' })
  assert.notEqual(insertedAgain.patch.elId, inserted.patch.elId, '同 type/variant 连续插入必须生成不同 id')
  assert.equal(internals.insertSketchNode(editBase, { screenId: 'main-window', hostElId: 'body', index: 0, type: 'nope' }).reason, 'TYPE_NOT_ALLOWED')
  const preset = internals.insertSketchPreset(editBase, { screenId: 'main-window', hostElId: 'body', index: 0, preset: 'toolbar' })
  assert.equal(preset.patch.op, 'insert-preset')
  assert.equal(preset.element.type, 'hstack')
  assert.equal(preset.document.screens[0].root.children[1].children.length, 2)
  const presetIds = internals.flattenElements(preset.element).map((el) => el.id)
  assert.equal(new Set(presetIds).size, presetIds.length, '组合里的 id 必须唯一')
  assert.equal(internals.insertSketchPreset(editBase, { screenId: 'main-window', hostElId: 'body', index: 0, preset: 'nope' }).reason, 'PRESET_NOT_ALLOWED')
  const removed = internals.removeSketchNode(editBase, { screenId: 'main-window', elId: 'text-a' })
  assert.deepEqual(removed.document.screens[0].root.children[1].children, [])
  const resized = internals.setSketchSizing(editBase, { screenId: 'main-window', elId: 'btn-a', sizing: 'lg' })
  assert.equal(resized.document.screens[0].root.children[0].children[0].layout.sizing, 'lg')
  assert.equal(internals.setSketchSizing(editBase, { screenId: 'main-window', elId: 'btn-a', sizing: '999px' }).reason, 'SIZE_NOT_ALLOWED')
  const autoSizing = internals.setSketchSizing(editBase, { screenId: 'main-window', elId: 'btn-a', sizing: 'auto' })
  assert.equal(autoSizing.document.screens[0].root.children[0].children[0].layout, undefined, 'sizing=auto 不落键（等同缺省）')
  const relabeled = internals.setSketchNodeFields(editBase, { screenId: 'main-window', elId: 'text-a', fields: { label: '改过的说明', emphasis: 'muted' } })
  assert.deepEqual(relabeled.patch.fields.sort(), ['emphasis', 'label'])
  assert.equal(relabeled.document.screens[0].root.children[1].children[0].label, '改过的说明')
  assert.equal(internals.renameSketchNode(editBase, { screenId: 'main-window', elId: 'text-a', nextId: 'Bad_Id' }).reason, 'ID_NOT_KEBAB')
  assert.equal(internals.renameSketchNode(editBase, { screenId: 'main-window', elId: 'text-a', nextId: 'btn-a' }).reason, 'ID_TAKEN')
  const renamed = internals.renameSketchNode(editBase, { screenId: 'main-window', elId: 'text-a', nextId: 'text-b' })
  assert.equal(renamed.patch.nextId, 'text-b')
  const added = internals.addSketchScreen(editBase, { type: 'modal', title: '确认', target: '' })
  assert.equal(added.patch.screenId, 'screen-1')
  assert.equal(internals.addSketchScreen(added.document, { type: 'popover' }).patch.screenId, 'screen-2')
  assert.equal(internals.removeSketchScreen(internals.createEmptySketch('one-screen', '单屏'), 'main-window').reason, 'LAST_SCREEN')
  assert.equal(internals.setSketchEntry(editBase, 'nope').reason, 'SCREEN_NOT_FOUND')
  const meta = internals.setSketchMeta(editBase, { title: '改过标题', density: 'compact', reference: '参考 Linear' })
  assert.equal(meta.document.title, '改过标题')
  assert.equal(meta.document.style.density, 'compact')
  assert.equal(meta.document.style.reference, '参考 Linear')
  noCoordinates(meta.document, '改 meta 后的文档')
  ok('编辑操作：重排 / 换父 / 插入原语 / 插入组合 / 尺寸档位 / 字段 / 重命名 / 画面增删，patch 只含意图')

  // 4.5) 布局投影：HStack/VStack/ZStack、gap 档位、justify/align、fill 两种「占满空位」语义。
  const hstackStyle = internals.sketchStackStyle({ type: 'hstack', layout: { gap: 'sm', justify: 'between', align: 'center' } })
  assert.equal(hstackStyle.flexDirection, 'row')
  assert.equal(hstackStyle.justifyContent, 'space-between')
  assert.equal(hstackStyle.alignItems, 'center')
  assert.equal(hstackStyle.gap, '8px')
  const vstackStyle = internals.sketchStackStyle({ type: 'vstack', layout: { gap: 'lg', justify: 'end', align: 'start' } })
  assert.equal(vstackStyle.flexDirection, 'column')
  assert.equal(vstackStyle.justifyContent, 'flex-end')
  assert.equal(vstackStyle.alignItems, 'flex-start')
  assert.equal(vstackStyle.gap, '16px')
  const zstackStyle = internals.sketchStackStyle({ type: 'zstack', layout: { gap: 'none' } })
  assert.equal(zstackStyle.display, 'grid')
  assert.equal(zstackStyle.gridTemplateAreas, '"stack"')
  // 单值 sizing（v3 / R-47）：档位写 width、grow 吃主轴、stretch 拉交叉轴、fill 两者都要。
  const autoStyle = internals.sketchSelfSizeStyle({ type: 'control', layout: {} })
  assert.equal(autoStyle.width, undefined, 'auto：不写固定宽度')
  assert.equal(autoStyle.flex, '0 0 auto')
  assert.equal(internals.sketchSelfSizeStyle({ type: 'control', layout: { sizing: 'md' } }).width, '240px', '固定档位写 width')
  assert.equal(internals.sketchSelfSizeStyle({ type: 'control', layout: { sizing: 'xl' } }).width, undefined, 'xl 不是元素档位，回落 auto')
  assert.equal(internals.sketchSelfSizeStyle({ type: 'control', layout: { sizing: 'fill' } }).flex, '1 1 auto')
  assert.equal(internals.sketchSelfSizeStyle({ type: 'control', layout: { sizing: 'fill' } }).alignSelf, 'stretch')
  const growStyle = internals.sketchSelfSizeStyle({ type: 'control', layout: { sizing: 'grow' } })
  assert.equal(growStyle.flex, '1 1 auto', 'grow：沿主轴占满')
  assert.equal(growStyle.alignSelf, undefined, 'grow 不拉交叉轴')
  const stretchStyle = internals.sketchSelfSizeStyle({ type: 'control', layout: { sizing: 'stretch' } })
  assert.equal(stretchStyle.alignSelf, 'stretch', 'stretch：沿交叉轴拉满')
  assert.equal(stretchStyle.width, undefined, 'stretch 不写固定宽度（否则拉不动）')
  assert.equal(internals.sketchSelfSizeStyle({ type: 'spacer' }).flex, '1 1 auto')
  const zChild = internals.sketchSelfSizeStyle({ type: 'text' }, 'zstack')
  assert.equal(zChild.gridArea, 'stack')
  ok('布局投影：HStack/VStack/ZStack / gap 档位 / justify·align / 单值 sizing 八档')

  // 4.6) 画布适配缩放（R-50 / 提案 0045）：设计宽度装进可用宽度，宽了保持 1:1。
  const fitNarrow = internals.sketchCanvasFit(750, 1100)
  assert.equal(fitNarrow.neededWidth, 1100 + internals.SKETCH_CANVAS_PAD * 2, '需要宽度 = 设计宽 + 左右内边距')
  assert.ok(fitNarrow.scale > 0.65 && fitNarrow.scale < 0.66, '画布 750 装 1148 → 缩小到约 0.653')
  assert.equal(fitNarrow.designWidth, 1100)
  assert.equal(internals.sketchCanvasFit(1600, 1100).scale, 1, '画布够宽 → 1:1，不放大')
  assert.equal(internals.sketchCanvasFit(1600, 1100).neededWidth, 1148)
  assert.equal(internals.sketchCanvasFit(750, 0).scale, 1, '自适应画面（popover / 未声明档位）不缩放')
  assert.equal(internals.sketchCanvasFit(750, 0).neededWidth, 0)
  assert.equal(internals.sketchCanvasFit(0, 1100).scale, 1, '还没量到画布宽度 → 不缩放（首帧 / 旧宿主 / 探针）')
  assert.equal(internals.sketchCanvasFit(-100, 1100).scale, 1, '非法画布宽度 → 不缩放')
  assert.equal(internals.sketchCanvasFit('750', '1100').scale, 1, '非数字入参 → 不缩放')
  assert.equal(internals.sketchCanvasFit(undefined, undefined).scale, 1)
  assert.equal(internals.sketchCanvasFit(400, 360).scale, 400 / 408, 'panel 340 也一样按设计宽度装')
  ok('画布适配：设计宽度 + 内边距装进可用宽度；宽了 1:1，自适应画面 / 未量到 / 非法入参都不缩放')

  // 5) 撤销栈：快照压栈、撤销 / 重做、上限、撤销后压栈截断重做分支。
  let history = internals.createSketchHistory({ doc: 'v0', screenId: 'main-window', selection: null })
  history = internals.pushSketchSnapshot(history, { doc: 'v1', screenId: 'main-window', selection: null })
  history = internals.pushSketchSnapshot(history, { doc: 'v2', screenId: 'main-window', selection: null })
  assert.equal(internals.sketchHistoryState(history).canUndo, true)
  assert.equal(internals.sketchHistoryState(history).canRedo, false)
  const undone = internals.undoSketch(history)
  assert.equal(undone.snapshot.doc, 'v1')
  const redone = internals.redoSketch(undone.history)
  assert.equal(redone.snapshot.doc, 'v2')
  const truncated = internals.pushSketchSnapshot(undone.history, { doc: 'vX', screenId: 'main-window', selection: null })
  assert.equal(internals.sketchHistoryState(truncated).size, 3, '撤销后压栈 = 截断重做分支再追加')
  let longHistory = internals.createSketchHistory({ doc: 'seed' })
  for (let index = 0; index < 70; index += 1) longHistory = internals.pushSketchSnapshot(longHistory, { doc: 'd' + String(index) })
  assert.equal(internals.sketchHistoryState(longHistory).size, 60, '撤销栈必须封顶 60 步')
  assert.equal(internals.undoSketch(internals.createSketchHistory({ doc: 'only' })), null)
  assert.equal(internals.redoSketch(internals.createSketchHistory({ doc: 'only' })), null)
  ok('撤销栈：压栈 / 撤销 / 重做 / 截断重做分支 / 60 步上限')

  // 6) 差异：新增 / 修改 / 删除都能认出来（AI 改文件后的只读差异用）。
  const beforeDoc = JSON.parse(JSON.stringify(editBase))
  const afterDoc = JSON.parse(JSON.stringify(editBase))
  afterDoc.title = '另一版'
  afterDoc.screens[0].root.children[1].children[0].label = '改过了'
  afterDoc.screens[0].root.children[0].children.splice(1, 1)
  afterDoc.screens[0].root.children[0].children.push({ id: 'btn-c', type: 'control', variant: 'button', role: 'button', label: 'C', hint: '丙' })
  afterDoc.screens.push({ id: 'extra-modal', type: 'modal', title: '新增', intent: '', size: 'md', root: { id: 'root', type: 'vstack', label: '', hint: '根' } })
  const diff = internals.diffSketchDocuments(beforeDoc, afterDoc)
  assert.deepEqual(diff.meta, ['title'])
  assert.ok(diff.screens.some((row) => row.id === 'extra-modal' && row.change === 'added'))
  assert.ok(diff.elements.some((row) => row.elId === 'btn-c' && row.change === 'added' && row.variant === 'button'))
  assert.ok(diff.elements.some((row) => row.elId === 'btn-b' && row.change === 'removed'))
  assert.ok(diff.elements.some((row) => row.elId === 'text-a' && row.change === 'changed'))
  assert.ok(internals.sketchDiffSummary(diff).startsWith('差异：'))
  assert.ok(internals.sketchDiffRows(diff).some((row) => row.text.includes('btn-c') && row.text.includes('control/button')))
  assert.equal(internals.sketchDiffRows(internals.diffSketchDocuments(beforeDoc, beforeDoc)).length, 0)
  ok('差异：文档字段 / 画面 / 元素的新增·修改·删除都进只读差异行（含 type/variant）')

  // 7) HTTP 适配：3 条 canonical 路由的地址与请求形状（保存带 baseDigest）。
  assert.equal(internals.sketchApiPath('list'), '/sketches')
  assert.equal(internals.sketchApiPath('item'), '/sketches/item')
  assert.equal(internals.sketchApiPath('save'), '/sketches/operations/save')
  assert.equal(internals.sketchListPath('/tmp/a b'), '/sketches?projectPath=%2Ftmp%2Fa%20b')
  assert.equal(internals.sketchItemPath('/tmp/p', 'demo'), '/sketches/item?projectPath=%2Ftmp%2Fp&id=demo')
  const calls = []
  const fakeFetch = (url, init) => {
    calls.push({ url, init })
    if (url.includes('/sketches/item')) {
      return Promise.resolve({ json: async () => ({ ok: true, value: { document: beforeDoc, digest: 'd1', updatedAt: 't1' } }) })
    }
    if (url.endsWith('/sketches') || url.includes('/sketches?')) {
      return Promise.resolve({ json: async () => ({ ok: true, value: { sketches: [{ id: 'demo', title: '演示', screens: 2, digest: 'd1' }, 'bad'] } }) })
    }
    return Promise.resolve({ json: async () => ({ ok: true, value: { id: 'demo', digest: 'd2', updatedAt: 't2' } }) })
  }
  const listed = await internals.fetchSketchList({ projectPath: '/tmp/p', fetchImpl: fakeFetch })
  assert.equal(listed.sketches.length, 1)
  assert.equal(listed.sketches[0].invalid, false)
  const item = await internals.fetchSketchItem({ projectPath: '/tmp/p', id: 'demo', fetchImpl: fakeFetch })
  assert.equal(item.digest, 'd1')
  assert.equal(item.invalid, null)
  assert.equal(item.document.title, beforeDoc.title)
  const saved = await internals.saveSketch({ projectPath: '/tmp/p', id: 'demo', document: beforeDoc, baseDigest: 'd1', fetchImpl: fakeFetch })
  assert.equal(saved.digest, 'd2')
  const saveCall = calls[calls.length - 1]
  assert.equal(saveCall.url, '/dsh-vibe-studio/sketches/operations/save')
  assert.equal(saveCall.init.method, 'POST')
  assert.deepEqual(JSON.parse(saveCall.init.body), { projectPath: '/tmp/p', id: 'demo', document: beforeDoc, baseDigest: 'd1' })
  noCoordinates(JSON.parse(saveCall.init.body).document, '保存请求里的文档')
  await assert.rejects(
    () => internals.saveSketch({ projectPath: '/tmp/p', id: 'demo', document: beforeDoc, baseDigest: 'old', fetchImpl: async () => ({ json: async () => ({ ok: false, error: { code: 'SKETCH_STALE', message: 'AI 已更新' } }) }) }),
    (error) => error.code === 'SKETCH_STALE',
  )
  ok('HTTP 适配：list / item / save 走 canonical 路由，保存请求带 baseDigest 与完整文档')

  // 8) View：清单 ↔ 编辑 ↔ 预览整条渲染路径（直接调组件，不跑真实 DOM）。
  const expandView = (node) => {
    if (node === null || node === undefined) return []
    if (Array.isArray(node)) return node.flatMap(expandView)
    if (typeof node === 'object' && typeof node.type === 'function') {
      const children = node.children.length === 1 ? node.children[0] : node.children
      return expandView(node.type({ ...(node.props ?? {}), children }))
    }
    if (typeof node === 'object') return [{ ...node, children: expandView(node.children) }]
    return [node]
  }
  const viewNodes = (element) => flatten(expandView(element))
  const attrOf = (nodes, key, value) => nodes.find((node) => node.props !== undefined && node.props[key] === value)
  const attrsOf = (nodes, key) => nodes.filter((node) => node.props !== undefined && node.props[key] !== undefined)

  const viewDoc = internals.createEmptySketch('view-sketch', '视图例子')
  viewDoc.screens[0].root.children = [
    { id: 'head-01', type: 'hstack', role: 'header', label: '页头', hint: '页头', children: [{ id: 'text-01', type: 'text', label: '一句话', hint: '说明' }] },
    { id: 'btn-01', type: 'control', variant: 'button', role: 'button', label: '保存', hint: '写回', emphasis: 'primary' },
  ]
  viewDoc.screens[0].root.children.push({ id: 'slot-main', type: 'screen', variant: 'outlet', role: 'region', label: '主内容区', hint: '右区显示任务页', screen: 'tasks-page' })
  viewDoc.screens[0].root.children.push({ id: 'nav-tasks', type: 'control', variant: 'button', role: 'button', label: '任务', hint: '切右区', actions: [{ trigger: 'click', do: 'switch', target: 'tasks-page', into: 'slot-main' }] })
  viewDoc.screens.push({ id: 'tasks-page', type: 'page', title: '任务', intent: '任务列表', root: { id: 'root', type: 'vstack', label: '', hint: '根', children: [{ id: 'tasks-title', type: 'text', variant: 'title', role: 'heading', label: '任务', hint: '标题' }] } })
  viewDoc.screens.push({ id: 'detail-modal', type: 'modal', title: '确认保存', intent: '二次确认', size: 'sm', root: { id: 'root', type: 'vstack', label: '', hint: '根' } })
  viewDoc.screens.push({ id: 'view-sketch-empty', type: 'state', title: '空态', target: 'main-window', state: 'empty', applyTo: [] })
  const viewIssues = internals.validateSketch(viewDoc)

  const actions = []
  function fakeEditor(overrides) {
    const base = {
      projectPath: '/tmp/vibe-projects/demo',
      list: { status: 'ready', sketches: [{ id: 'view-sketch', title: '视图例子', screens: 3, updatedAt: '2026-11-10T00:00:00.000Z', digest: 'd1', invalid: false, invalidMessage: '' }], error: null },
      item: { status: 'ready', id: 'view-sketch', digest: 'd1', updatedAt: '2026-11-10T00:00:00.000Z', invalid: null, error: null },
      document: viewDoc,
      screenId: 'main-window',
      activeScreen: viewDoc.screens[0],
      activeScreenId: 'main-window',
      previewScreenId: '',
      selection: null,
      selected: null,
      mode: 'edit',
      leftTab: 'screens',
      setLeftTab: (tab) => actions.push(['setLeftTab', tab]),
      topMenu: '',
      setTopMenu: (name) => actions.push(['setTopMenu', name]),
      pendingSwitch: null,
      requestSwitch: (target) => { actions.push(['requestSwitch', target]); return false },
      clearPendingSwitch: () => actions.push(['clearPendingSwitch']),
      discardDraft: () => actions.push(['discardDraft']),
      layers: [],
      slotOverrides: {},
      issues: viewIssues,
      canUndo: false,
      canRedo: false,
      dirty: false,
      notice: '',
      saveState: { busy: false, error: null, stale: null },
      external: null,
      checking: false,
      reloadList: () => actions.push(['reloadList']),
      openSketch: (id) => actions.push(['openSketch', id]),
      closeSketch: () => actions.push(['closeSketch']),
      importText: (text) => { actions.push(['importText', text]); return { ok: true, error: '' } },
      newSketch: () => actions.push(['newSketch']),
      selectScreen: (id) => actions.push(['selectScreen', id]),
      selectElement: (screenId, elId) => actions.push(['selectElement', screenId, elId]),
      switchMode: (nextMode) => actions.push(['switchMode', nextMode]),
      enterPreviewScreen: (id) => actions.push(['enterPreviewScreen', id]),
      runPreviewAction: (action, screenId) => actions.push(['runPreviewAction', action, screenId]),
      trimLayers: (length) => actions.push(['trimLayers', length]),
      undo: () => actions.push(['undo']),
      redo: () => actions.push(['redo']),
      moveNode: (input) => actions.push(['moveNode', input]),
      insertNode: (input) => actions.push(['insertNode', input]),
      insertPreset: (input) => actions.push(['insertPreset', input]),
      removeNode: (input) => actions.push(['removeNode', input]),
      setFields: (input) => actions.push(['setFields', input]),
      setSizing: (input) => actions.push(['setSizing', input]),
      renameNode: (input) => actions.push(['renameNode', input]),
      setScreenFields: (input) => actions.push(['setScreenFields', input]),
      addScreen: (input) => actions.push(['addScreen', input]),
      removeScreen: (id) => actions.push(['removeScreen', id]),
      setEntry: (id) => actions.push(['setEntry', id]),
      setMeta: (fields) => actions.push(['setMeta', fields]),
      save: () => actions.push(['save']),
      checkExternal: () => actions.push(['checkExternal']),
      loadExternal: () => actions.push(['loadExternal']),
      keepLocal: () => actions.push(['keepLocal']),
      rebaseDigest: () => actions.push(['rebaseDigest']),
      exportJson: () => actions.push(['exportJson']),
      copyTree: () => actions.push(['copyTree']),
      copyLocation: () => actions.push(['copyLocation']),
      flash: (message) => actions.push(['flash', message]),
    }
    return { ...base, ...(overrides === undefined ? {} : overrides) }
  }
  // 面板级项目上下文（v0.37.0 / R-51 / 提案 0046）：切换器两级、清单页先选项目。
  const demoProjects = [
    { path: '/tmp/vibe-projects/demo', dirName: 'demo', displayName: '演示项目', stateLabel: '就绪' },
    { path: '/tmp/vibe-projects/other', dirName: 'other', displayName: '另一个项目', stateLabel: '就绪' },
  ]
  const panelOfEditor = (editor, extra) => viewNodes(internals.SketchPanel({
    editor,
    projectName: '演示项目',
    projectPath: '/tmp/vibe-projects/demo',
    projects: demoProjects,
    onSelectProject: (path) => actions.push(['selectProject', path]),
    onRefreshProjects: () => actions.push(['refreshProjects']),
    ...(extra === undefined ? {} : extra),
  }))

  // 8.1 清单视图：标题 / 行 / 动作。
  const catalogNodes = panelOfEditor(fakeEditor({ document: null, activeScreen: null, selected: null, selection: null }))
  assert.ok(catalogNodes.some((node) => node.props !== undefined && node.props['data-vibe-sketches-panel'] !== undefined), '页壳根要有 data-vibe-sketches-panel')
  assert.ok(textOf(catalogNodes).includes('界面示意图'), '清单视图要有标题「界面示意图」')
  const row = attrOf(catalogNodes, 'data-vibe-sk-list-id', 'view-sketch')
  assert.ok(row !== undefined, '清单要有 data-vibe-sk-list-id 行')
  row.props.onClick()
  assert.deepEqual(actions.pop(), ['openSketch', 'view-sketch'])
  assert.ok(attrOf(catalogNodes, 'data-vibe-sk-refresh', '') !== undefined)
  assert.ok(attrOf(catalogNodes, 'data-vibe-sk-new', '') !== undefined)
  assert.ok(attrOf(catalogNodes, 'data-vibe-sk-import', '') !== undefined)
  ok('清单视图：标题 / 行 / 刷新 / 新建 / 导入，点行调 openSketch(id)')

  const emptyCatalog = panelOfEditor(fakeEditor({ document: null, list: { status: 'ready', sketches: [], error: null }, activeScreen: null }))
  assert.ok(emptyCatalog.some((node) => node.props !== undefined && node.props['data-vibe-sk-empty'] !== undefined), '空清单要有空态')
  const noProject = panelOfEditor(fakeEditor({ projectPath: '', document: null, activeScreen: null }), { projectPath: '', projects: [] })
  assert.ok(noProject.some((node) => node.props !== undefined && node.props['data-vibe-sk-no-project'] !== undefined), '没有可选项目时要有引导')
  attrOf(noProject, 'data-vibe-sk-refresh-projects', '').props.onClick()
  assert.deepEqual(actions.pop(), ['refreshProjects'], '空态「刷新项目清单」接到 onRefreshProjects')
  const pickProject = panelOfEditor(fakeEditor({ projectPath: '', document: null, activeScreen: null }), { projectPath: '' })
  const projectRows = attrsOf(pickProject, 'data-vibe-sk-project')
  assert.deepEqual(projectRows.map((node) => node.props['data-vibe-sk-project']), ['/tmp/vibe-projects/demo', '/tmp/vibe-projects/other'], '没选项目时列出项目清单')
  projectRows[1].props.onClick()
  assert.deepEqual(actions.pop(), ['selectProject', '/tmp/vibe-projects/other'], '点项目行 = 切到那个项目')
  const brokenCatalog = panelOfEditor(fakeEditor({ document: null, list: { status: 'ready', sketches: [{ id: 'broken', title: '', screens: 0, updatedAt: '', digest: 'd0', invalid: true, invalidMessage: '坏 JSON' }], error: null }, activeScreen: null }))
  assert.ok(textOf(brokenCatalog).includes('无法解析') || textOf(brokenCatalog).includes('坏 JSON'), '坏文件行要标「无法解析」')
  const failedCatalog = panelOfEditor(fakeEditor({ document: null, activeScreen: null, list: { status: 'error', sketches: [], error: { message: '读取失败：host 不可达', code: 'NETWORK' } } }))
  assert.ok(textOf(failedCatalog).includes('读取失败：host 不可达'), '清单读失败要显示错误')
  ok('清单视图：空态 / 未选项目 / 坏文件 / 读失败都有就地提示')

  // 8.2 编辑器：三栏骨架 + 画布元素 + 12 个原语 chip + 组合 + 检查器。
  const editorNodes = panelOfEditor(fakeEditor())
  assert.equal(attrOf(editorNodes, 'data-vibe-sk-view', 'editor') === undefined, false, '有文档时进编辑器视图')
  const editorRoot = editorNodes.find((node) => node.props !== undefined && node.props['data-vibe-sketches-panel'] !== undefined)
  assert.equal(editorRoot.props['data-vibe-sk-dirty'], 'false')
  // 左栏三页签（R-48）：同一时刻只渲染一组；默认「画面」，页签带计数徽标。
  const leftTabs = attrsOf(editorNodes, 'data-vibe-sk-left-tab')
  assert.deepEqual(leftTabs.map((node) => node.props['data-vibe-sk-left-tab']), ['screens', 'tree', 'library'], '左栏要有三个页签')
  assert.equal(leftTabs[0].props['data-active'], 'true', '默认选中「画面」页签')
  assert.equal(attrOf(editorNodes, 'data-vibe-sk-left-body', 'screens') === undefined, false, '内容区要标当前页签')
  assert.equal(attrOf(editorNodes, 'data-vibe-sk-tab-count', 'screens').children[0], String(viewDoc.screens.length), '画面页签显示屏数徽标')
  leftTabs[2].props.onClick()
  assert.deepEqual(actions.pop(), ['setLeftTab', 'library'])
  assert.equal(attrsOf(editorNodes, 'data-vibe-sk-chip').length, 0, '「画面」页签下不渲染组件库（条件渲染）')
  const libraryNodes = panelOfEditor(fakeEditor({ leftTab: 'library' }))
  const paletteChips = attrsOf(libraryNodes, 'data-vibe-sk-chip')
  assert.equal(paletteChips.length, 12, '组件库要有 12 个原语 chip')
  assert.deepEqual(paletteChips.map((node) => node.props['data-vibe-sk-chip']), internals.sketchPaletteGroups().flatMap((group) => group.types))
  assert.ok(attrsOf(libraryNodes, 'data-vibe-sk-preset').length >= 5, '组件库要有常用组合')
  assert.equal(attrsOf(libraryNodes, 'data-vibe-sk-screen').length, 0, '「组件库」页签下不渲染画面列表')
  const treeNodes = panelOfEditor(fakeEditor({ leftTab: 'tree' }))
  assert.ok(attrsOf(treeNodes, 'data-vibe-sk-tree-el').length >= 3, '「元素树」页签要列出元素')
  assert.equal(attrsOf(treeNodes, 'data-vibe-sk-screen').length, 0, '「元素树」页签下不渲染画面列表')
  assert.equal(attrsOf(treeNodes, 'data-vibe-sk-chip').length, 0, '「元素树」页签下不渲染组件库')
  const screenButtons = attrsOf(editorNodes, 'data-vibe-sk-screen')
  assert.deepEqual(screenButtons.map((node) => node.props['data-vibe-sk-screen']), viewDoc.screens.map((screen) => screen.id))
  screenButtons.find((node) => node.props['data-vibe-sk-screen'] === 'detail-modal').props.onClick()
  assert.deepEqual(actions.pop(), ['selectScreen', 'detail-modal'])
  assert.ok(attrOf(editorNodes, 'data-vibe-sk-canvas', '') !== undefined, '编辑器要有画布')
  const worldNode = editorNodes.find((node) => node.props !== undefined && node.props.className === 'vibe-sk-world')
  assert.ok(worldNode !== undefined, '画布要有世界层')
  assert.equal(worldNode.props.style === undefined, true, '量不到画布宽度时世界层不加缩放（首帧 / 旧宿主 / 探针降级）')
  assert.equal(worldNode.props['data-vibe-sk-fit'], undefined, '未缩放时世界层不标 data-vibe-sk-fit')
  assert.equal(attrOf(editorNodes, 'data-vibe-sk-canvas', '').props['data-vibe-sk-fit'], undefined, '未缩放时画布不标 data-vibe-sk-fit')
  const canvasPaths = attrsOf(editorNodes, 'data-vibe-sk-path')
  const expectedPaths = new Set(['main-window/' + viewDoc.screens[0].root.id])
  for (const el of internals.flattenElements(viewDoc.screens[0].root)) expectedPaths.add('main-window/' + el.id)
  assert.deepEqual([...expectedPaths].sort(), canvasPaths.map((node) => node.props['data-vibe-sk-path']).sort(), '画布元素与契约树一致')
  assert.ok(attrOf(editorNodes, 'data-vibe-sk-inspector', '') !== undefined || editorNodes.some((node) => node.props !== undefined && node.props['data-vibe-sk-field'] === 'doc-title'), '未选中时检查器显示草图字段')
  // 8.2a 顶栏收敛（R-49 / 提案 0044）：左切换器 + 右四个动作，低频动作全在「⋯」里。
  assert.ok(attrOf(editorNodes, 'data-vibe-sk-topbar', '') !== undefined, '编辑器要有顶栏')
  const switcher = attrOf(editorNodes, 'data-vibe-sk-switcher', '')
  assert.ok(switcher !== undefined, '顶栏左边要有「项目 · 草图」切换器')
  const switcherText = textOf(flatten(switcher))
  assert.ok(switcherText.includes('演示项目') && switcherText.includes('视图例子'), '切换器标签 = 项目 · 草图标题')
  assert.ok(switcherText.includes('ui-sketch/v3'), '切换器副标题要有格式')
  assert.ok(switcherText.includes(String(viewDoc.screens.length) + ' 屏'), '切换器副标题要有屏数')
  assert.equal(switcher.props['aria-expanded'], 'false', '下拉收起时 aria-expanded=false')
  switcher.props.onClick()
  assert.deepEqual(actions.splice(-2), [['setTopMenu', 'sketch'], ['reloadList']], '点切换器要开下拉并重读清单（AI 刚写的文件立刻可见）')
  for (const attr of ['data-vibe-sk-copy-location', 'data-vibe-sk-save', 'data-vibe-sk-mode-toggle', 'data-vibe-sk-more']) {
    assert.ok(attrOf(editorNodes, attr, '') !== undefined, '顶栏四个动作要有 ' + attr)
  }
  assert.equal(attrsOf(editorNodes, 'data-vibe-sk-mode').length, 0, '编辑 / 预览分段合并为单个 toggle')
  assert.equal(attrsOf(editorNodes, 'data-vibe-sk-menu').length, 0, '默认两个下拉都收着')
  for (const attr of ['data-vibe-sk-undo', 'data-vibe-sk-redo', 'data-vibe-sk-check', 'data-vibe-sk-export-json', 'data-vibe-sk-copy-tree', 'data-vibe-sk-help']) {
    assert.equal(attrOf(editorNodes, attr, '') === undefined, true, '低频动作默认收在「⋯」里（' + attr + '）')
  }
  attrOf(editorNodes, 'data-vibe-sk-copy-location', '').props.onClick()
  assert.deepEqual(actions.pop(), ['copyLocation'], '点「复制」要复制草图位置')
  attrOf(editorNodes, 'data-vibe-sk-save', '').props.onClick()
  assert.deepEqual(actions.pop(), ['save'])
  // 预览是单个 toggle：编辑态显示「预览」、预览态显示「退出预览」并带 data-active
  const modeToggle = attrOf(editorNodes, 'data-vibe-sk-mode-toggle', '')
  assert.equal(modeToggle.props['data-active'], 'false')
  assert.equal(textOf(flatten(modeToggle)), '预览', '编辑态显示「预览」')
  modeToggle.props.onClick()
  assert.deepEqual(actions.pop(), ['switchMode', 'preview'])
  const previewModeNodes = panelOfEditor(fakeEditor({ mode: 'preview' }))
  const previewToggle = attrOf(previewModeNodes, 'data-vibe-sk-mode-toggle', '')
  assert.equal(previewToggle.props['data-active'], 'true')
  assert.equal(textOf(flatten(previewToggle)), '退出预览', '预览态显示「退出预览」')
  previewToggle.props.onClick()
  assert.deepEqual(actions.pop(), ['switchMode', 'edit'])
  // 未保存标记下沉到切换器副标题
  assert.ok(attrOf(panelOfEditor(fakeEditor({ dirty: true })), 'data-vibe-sk-unsaved', '') !== undefined, '未保存时切换器副标题要标「未保存」')
  // 切换器下拉：本项目草图行（当前那份标「当前」）+ 新建 + 回清单
  const switcherOpenNodes = panelOfEditor(fakeEditor({ topMenu: 'sketch' }))
  assert.ok(attrOf(switcherOpenNodes, 'data-vibe-sk-menu', 'sketch') !== undefined, 'topMenu=sketch 时渲染草图下拉')
  assert.equal(attrOf(switcherOpenNodes, 'data-vibe-sk-switcher', '').props['aria-expanded'], 'true')
  const sketchRows = attrsOf(switcherOpenNodes, 'data-vibe-sk-menu-item').filter((node) => String(node.props['data-vibe-sk-menu-item']).startsWith('sketch:'))
  assert.deepEqual(sketchRows.map((node) => node.props['data-vibe-sk-menu-item']), ['sketch:view-sketch'], '下拉列出本项目草图')
  assert.equal(sketchRows[0].props['data-active'], 'true', '当前那份标「当前」')
  sketchRows[0].props.onClick()
  assert.deepEqual(actions.pop(), ['setTopMenu', ''], '点当前那份只收菜单、不重开')
  const twoList = { status: 'ready', sketches: [
    { id: 'view-sketch', title: '视图例子', screens: 3, updatedAt: '', digest: 'd1', invalid: false, invalidMessage: '' },
    { id: 'other-sketch', title: '设置页', screens: 2, updatedAt: '', digest: 'd2', invalid: false, invalidMessage: '' },
  ], error: null }
  const twoNodes = panelOfEditor(fakeEditor({ topMenu: 'sketch', list: twoList }))
  const otherRow = attrOf(twoNodes, 'data-vibe-sk-menu-item', 'sketch:other-sketch')
  assert.ok(otherRow !== undefined, '同项目其他草图要出现在下拉里')
  otherRow.props.onClick()
  assert.deepEqual(actions.splice(-4), [
    ['discardDraft'],
    ['clearPendingSwitch'],
    ['setTopMenu', ''],
    ['openSketch', 'other-sketch'],
  ], '点别的草图直接换过去（不用退清单；先清草稿缓存与确认态）')
  attrOf(twoNodes, 'data-vibe-sk-menu-item', 'new').props.onClick()
  assert.deepEqual(actions.splice(-2), [['setTopMenu', ''], ['newSketch']])
  attrOf(twoNodes, 'data-vibe-sk-menu-item', 'catalog').props.onClick()
  assert.deepEqual(actions.splice(-2), [['setTopMenu', ''], ['closeSketch']], '「全部示意图」= 原来的「← 清单」')

  // 8.2b 切换器两级（R-51）：项目区 + 本项目草图区；换项目走装配层的 onSelectProject。
  const projectItem = attrOf(twoNodes, 'data-vibe-sk-menu-item', 'project:/tmp/vibe-projects/other')
  assert.ok(projectItem !== undefined, '下拉上半要列出其他项目')
  assert.equal(attrOf(twoNodes, 'data-vibe-sk-menu-item', 'project:/tmp/vibe-projects/demo').props['data-active'], 'true', '当前项目标「当前」')
  projectItem.props.onClick()
  assert.equal(actions[actions.length - 1][0], 'selectProject', '点其他项目 = 交给装配层切项目')
  assert.equal(actions[actions.length - 1][1], '/tmp/vibe-projects/other')
  actions.length = 0
  // 未保存时：先 requestSwitch，进入确认态后不直接换
  const blockedEditor = fakeEditor({ topMenu: 'sketch', dirty: true, list: twoList, requestSwitch: (target) => { actions.push(['requestSwitch', target]); return true } })
  const blockedNodes = panelOfEditor(blockedEditor)
  attrOf(blockedNodes, 'data-vibe-sk-menu-item', 'sketch:other-sketch').props.onClick()
  assert.deepEqual(actions, [['requestSwitch', { kind: 'sketch', id: 'other-sketch' }]], '有未保存修改时只进确认态，不直接切')
  // 确认态渲染：取消 / 仍然切换
  const confirmEditor = fakeEditor({ topMenu: 'sketch', dirty: true, list: twoList, pendingSwitch: { kind: 'sketch', id: 'other-sketch' } })
  const confirmNodes = panelOfEditor(confirmEditor)
  assert.ok(attrOf(confirmNodes, 'data-vibe-sk-switch-confirm', '') !== undefined, '确认态要渲染就地确认块')
  attrOf(confirmNodes, 'data-vibe-sk-switch-cancel', '').props.onClick()
  assert.deepEqual(actions.pop(), ['clearPendingSwitch'], '取消 = 清掉确认态')
  attrOf(confirmNodes, 'data-vibe-sk-switch-accept', '').props.onClick()
  assert.deepEqual(actions.splice(-4), [
    ['discardDraft'],
    ['clearPendingSwitch'],
    ['setTopMenu', ''],
    ['openSketch', 'other-sketch'],
  ], '仍然切换 = 丢草稿缓存 + 换过去')
  // 切项目确认态文案
  const confirmProjectNodes = panelOfEditor(fakeEditor({ topMenu: 'sketch', dirty: true, list: twoList, pendingSwitch: { kind: 'project', id: '/tmp/vibe-projects/other' } }))
  assert.ok(textOf(confirmProjectNodes).includes('换项目会丢掉'), '切项目的确认文案要说清换项目')
  attrOf(confirmProjectNodes, 'data-vibe-sk-switch-accept', '').props.onClick()
  assert.equal(actions[actions.length - 1][0], 'selectProject', '确认后切项目交给装配层')
  // 「⋯」菜单：六个低频动作 + 禁用态跟 canUndo / canRedo 走
  const moreNodes = panelOfEditor(fakeEditor({ topMenu: 'more' }))
  assert.ok(attrOf(moreNodes, 'data-vibe-sk-menu', 'more') !== undefined, 'topMenu=more 时渲染「⋯」菜单')
  assert.equal(attrOf(moreNodes, 'data-vibe-sk-undo', '').props.disabled, true, '没改过时「撤销」禁用')
  assert.equal(attrOf(moreNodes, 'data-vibe-sk-redo', '').props.disabled, true, '没重做过时「重做」禁用')
  for (const attr of ['data-vibe-sk-check', 'data-vibe-sk-export-json', 'data-vibe-sk-copy-tree', 'data-vibe-sk-help']) {
    assert.ok(attrOf(moreNodes, attr, '') !== undefined, '「⋯」里要有 ' + attr)
  }
  const undoReadyNodes = panelOfEditor(fakeEditor({ topMenu: 'more', canUndo: true, canRedo: true }))
  assert.equal(attrOf(undoReadyNodes, 'data-vibe-sk-undo', '').props.disabled, false)
  attrOf(undoReadyNodes, 'data-vibe-sk-undo', '').props.onClick()
  assert.deepEqual(actions.pop(), ['undo'])
  attrOf(undoReadyNodes, 'data-vibe-sk-redo', '').props.onClick()
  assert.deepEqual(actions.pop(), ['redo'])
  attrOf(undoReadyNodes, 'data-vibe-sk-check', '').props.onClick()
  assert.deepEqual(actions.pop(), ['checkExternal'])
  attrOf(undoReadyNodes, 'data-vibe-sk-export-json', '').props.onClick()
  assert.deepEqual(actions.pop(), ['exportJson'])
  attrOf(undoReadyNodes, 'data-vibe-sk-copy-tree', '').props.onClick()
  assert.deepEqual(actions.pop(), ['copyTree'])
  attrOf(undoReadyNodes, 'data-vibe-sk-help', '').props.onClick()
  assert.deepEqual(actions.pop(), ['setTopMenu', ''], '点「组件帮助」先收菜单（弹窗由页面壳打开）')
  assert.equal(attrOf(panelOfEditor(fakeEditor({ topMenu: 'more', checking: true })), 'data-vibe-sk-check', '').children[0], '检查中…', '检查中时文案变「检查中…」')
  assert.ok(attrOf(editorNodes, 'data-vibe-sk-issues', '') !== undefined, '编辑器底部要有问题面板')
  // 画布元素带识别信息：type / variant / 语义标签（角标 CSS 只在 hover / 选中显示）
  const btnCanvasNode = attrOf(editorNodes, 'data-vibe-sk-path', 'main-window/btn-01')
  assert.equal(btnCanvasNode.props['data-vibe-sk-type'], 'control')
  assert.equal(btnCanvasNode.props['data-vibe-sk-variant'], 'button')
  assert.equal(btnCanvasNode.props['data-vibe-sk-role'], 'button')
  assert.ok(String(btnCanvasNode.props['data-vibe-sk-badge']).includes('control/button'))
  ok('编辑器：三栏骨架 / 12 个原语 chip / 常用组合 / 画面列表 / 画布元素与契约树一致 / 顶栏收敛（切换器 + 四动作 + 两个下拉）')

  // 8.3 选中元素：点画布元素 = selectElement；检查器切到元素字段（type/variant/role/layout）。
  const selectedEditor = fakeEditor({ selection: { screenId: 'main-window', elId: 'btn-01' }, selected: { screen: viewDoc.screens[0], el: internals.findElementById(viewDoc.screens[0].root, 'btn-01') } })
  const selectedNodes = panelOfEditor(selectedEditor)
  const btnWrapper = attrOf(selectedNodes, 'data-vibe-sk-path', 'main-window/btn-01')
  assert.ok(btnWrapper !== undefined)
  btnWrapper.props.onClick({ stopPropagation() {}, preventDefault() {} })
  assert.deepEqual(actions.pop(), ['selectElement', 'main-window', 'btn-01'])
  assert.equal(typeof attrOf(selectedNodes, 'data-vibe-sk-canvas', '').props.onPointerDown, 'function')
  const fields = attrsOf(selectedNodes, 'data-vibe-sk-field').map((node) => node.props['data-vibe-sk-field'])
  for (const name of ['type', 'role', 'label', 'sizing']) assert.ok(fields.includes(name), '元素检查器要有 ' + name + ' 字段')
  const fieldLabel = attrsOf(selectedNodes, 'data-vibe-sk-field').find((node) => node.props['data-vibe-sk-field'] === 'label')
  assert.ok(fieldLabel !== undefined, '选中元素时检查器要有 label 字段')
  assert.equal(fieldLabel.props.defaultValue, '保存')
  fieldLabel.props.onBlur({ target: { value: '保存草稿' } })
  const fieldCall = actions.pop()
  assert.equal(fieldCall[0], 'setFields')
  assert.equal(fieldCall[1].screenId, 'main-window')
  assert.equal(fieldCall[1].elId, 'btn-01')
  assert.equal(fieldCall[1].fields.label, '保存草稿')
  // Text 不出现数据字段；data 才出现
  const textSelected = fakeEditor({ selection: { screenId: 'main-window', elId: 'text-01' }, selected: { screen: viewDoc.screens[0], el: internals.findElementById(viewDoc.screens[0].root, 'text-01') } })
  const textNodes = panelOfEditor(textSelected)
  const textFields = attrsOf(textNodes, 'data-vibe-sk-field').map((node) => node.props['data-vibe-sk-field'])
  assert.ok(!textFields.includes('variant-data'), 'Text 检查器不出现数据形状字段')
  // 尺寸 / 弹性是单值下拉（v3）：选项文案按父容器方向命名，root 禁用，层叠子元素说明不生效。
  const sizingSelectOf = (nodes) => attrsOf(nodes, 'data-vibe-sk-field').find((node) => node.props['data-vibe-sk-field'] === 'sizing')
  const optionLabelsOf = (select) => flatten(select.children)
    .filter((node) => node !== null && typeof node === 'object' && node.type === 'option')
    .map((node) => textOf(flatten(node.children)))
  const vstackSizing = sizingSelectOf(selectedNodes)
  assert.ok(vstackSizing !== undefined, '元素检查器要有 sizing 下拉')
  const vstackLabels = optionLabelsOf(vstackSizing)
  assert.deepEqual(vstackLabels.slice(0, 5), ['自动（按内容宽）', '固定 xs（小）', '固定 sm（较小）', '固定 md（中）', '固定 lg（大）'], 'sizing 前五档是 auto + 四个固定档位')
  assert.deepEqual(vstackLabels.slice(5), ['占满纵向（主轴）', '占满横向（交叉轴）', '两个方向都占满'], 'vstack 父容器：grow = 纵向、stretch = 横向')
  assert.ok(textOf(selectedNodes).includes('沿父容器纵向撑满'), 'sizing 提示按父容器方向解释（vstack = 纵向）')
  assert.equal(attrsOf(selectedNodes, 'data-vibe-sk-field').filter((node) => node.props['data-vibe-sk-field'] === 'size' || node.props['data-vibe-sk-field'] === 'fill').length, 0, 'v3 检查器不再有 size / fill 两个下拉')
  const hstackSizing = sizingSelectOf(textNodes)
  assert.ok(hstackSizing !== undefined, '嵌套元素的检查器也要有 sizing 下拉')
  assert.deepEqual(optionLabelsOf(hstackSizing).slice(5), ['占满横向（主轴）', '占满纵向（交叉轴）', '两个方向都占满'], 'hstack 父容器：grow = 横向、stretch = 纵向')
  assert.ok(textOf(textNodes).includes('沿父容器横向撑满'), 'sizing 提示按父容器方向解释（hstack = 横向）')
  // root 的 sizing 下拉禁用并指向画面 size
  const rootNodes = panelOfEditor(fakeEditor({
    document: viewDoc,
    selection: { screenId: 'main-window', elId: viewDoc.screens[0].root.id },
    selected: { screen: viewDoc.screens[0], el: viewDoc.screens[0].root },
  }))
  const rootSizing = sizingSelectOf(rootNodes)
  assert.equal(rootSizing.props.disabled, true, 'root 的 sizing 下拉禁用')
  assert.ok(textOf(rootNodes).includes('去改画面 size'), 'root 的说明指向画面档位')
  // 层叠子元素：选项文案说清不生效
  const zDoc = JSON.parse(JSON.stringify(viewDoc))
  zDoc.screens[0].root.children[1] = {
    id: 'z-box', type: 'zstack', label: '', hint: '层叠容器',
    children: [{ id: 'z-text', type: 'text', variant: 'body', label: '浮层字', hint: '浮层文字' }],
  }
  const zNodes = panelOfEditor(fakeEditor({
    document: zDoc,
    selection: { screenId: 'main-window', elId: 'z-text' },
    selected: { screen: zDoc.screens[0], el: internals.findElementById(zDoc.screens[0].root, 'z-text') },
  }))
  assert.deepEqual(optionLabelsOf(sizingSelectOf(zNodes)).slice(5), ['占满主轴（层叠里不生效）', '占满交叉轴（层叠里不生效）', '两个方向都占满（层叠里不生效）'], '层叠子元素：选项文案说明不生效')
  assert.ok(textOf(zNodes).includes('只有 auto 与固定档位有效'), '层叠子元素：提示只认 auto 与档位')
  // 检查器主入口（v0.34.2 / R-46）：hint 第一块 + 「复制这条给 AI」+ 其余字段默认折叠。
  const hintBlock = attrOf(selectedNodes, 'data-vibe-sk-hint-block', '')
  assert.ok(hintBlock !== undefined, '选中元素时检查器要有 hint 主入口块')
  const fieldOrder = attrsOf(selectedNodes, 'data-vibe-sk-field').map((node) => node.props['data-vibe-sk-field'])
  assert.equal(fieldOrder[0], 'hint', 'hint 是检查器里第一个可编辑字段')
  assert.ok(fieldOrder.indexOf('hint') < fieldOrder.indexOf('sizing'), 'hint 在尺寸 / 弹性之前')
  const hintArea = attrsOf(selectedNodes, 'data-vibe-sk-field').find((node) => node.props['data-vibe-sk-field'] === 'hint')
  assert.equal(hintArea.type, 'textarea', 'hint 是多行输入框')
  // rows 走 minHeight（18 + rows*16）：4 行 = 82px（与改动前的 2 行 = 50px 区分）
  assert.equal(hintArea.props.style.minHeight, '82px', 'hint 输入框 4 行高')
  assert.ok(textOf(selectedNodes).includes('这段话会随压缩树一起给 AI'), 'hint 块要说明它会进压缩树')
  const copyHint = attrOf(selectedNodes, 'data-vibe-sk-copy-hint', '')
  assert.ok(copyHint !== undefined, '要有「复制这条给 AI」按钮')
  assert.equal(internals.sketchElementBrief('main-window', { id: 'btn-01', label: '保存', hint: '点了写回' }), 'main-window/btn-01 · 保存 · 点了写回', '元素简报格式固定')
  assert.equal(internals.sketchElementBrief('main-window', { id: 'el-01', label: '', hint: '' }), 'main-window/el-01 · （无文案） · （还没有写 hint）', '空文案 / 空 hint 有兜底文案')
  copyHint.props.onClick()
  assert.deepEqual(actions.pop(), ['flash', '复制失败：剪贴板不可用，可手动从上面的文本框复制。'], '剪贴板不可用时复制退化为提示（不写盘、不抛）')
  // 折叠分组：默认收起、标题带字段数；字段仍挂在分组里（不是被删掉）
  const foldIds = attrsOf(selectedNodes, 'data-vibe-sk-fold').map((node) => node.props['data-vibe-sk-fold'])
  assert.deepEqual(foldIds, ['content', 'states', 'actions'], '叶子元素：内容 / 状态 / 动作三组（无容器布局、无数据）')
  assert.ok(attrsOf(selectedNodes, 'data-vibe-sk-fold').every((node) => node.props.open === undefined), '折叠组默认收起')
  assert.ok(attrsOf(selectedNodes, 'data-vibe-sk-fold-head').length === 3, '每组都有常驻标题')
  const contentFold = attrOf(selectedNodes, 'data-vibe-sk-fold', 'content')
  assert.ok(flatten(contentFold.children).some((node) => node !== null && typeof node === 'object' && node.props !== undefined && node.props['data-vibe-sk-field'] === 'label'), 'label 在「内容」组里')
  assert.ok(attrsOf(selectedNodes, 'data-vibe-sk-fold').every((node) => node.children.some((child) => child.props !== undefined && child.props['data-vibe-sk-fold-head'] !== undefined)), '每组由 summary + body 组成')
  const containerNodes = panelOfEditor(fakeEditor({
    document: viewDoc,
    selection: { screenId: 'main-window', elId: 'head-01' },
    selected: { screen: viewDoc.screens[0], el: internals.findElementById(viewDoc.screens[0].root, 'head-01') },
  }))
  assert.deepEqual(attrsOf(containerNodes, 'data-vibe-sk-fold').map((node) => node.props['data-vibe-sk-fold']), ['content', 'layout', 'states', 'actions'], '容器多一组「布局」')
  assert.ok(flatten(attrOf(containerNodes, 'data-vibe-sk-fold', 'layout').children).some((node) => node !== null && typeof node === 'object' && node.props !== undefined && node.props['data-vibe-sk-field'] === 'gap'), 'gap 在「布局」组里')
  assert.ok(attrOf(containerNodes, 'data-vibe-sk-move-up', '') !== undefined, '顺序操作常驻（不折叠）')
  ok('选中元素：画布 pointerdown 调 selectElement；检查器按原语给字段（hint 主入口 + 复制这条给 AI + 默认折叠分组；sizing 单值下拉按父容器方向命名；root 禁用、层叠子元素说明不生效）')

  // 8.4 预览：层栈 + 遮罩 + 动作分发（不请求 DOM）。
  const previewDoc = JSON.parse(JSON.stringify(viewDoc))
  previewDoc.screens[0].root.children[1].actions = [{ trigger: 'click', do: 'open', target: 'detail-modal' }]
  const previewEditor = fakeEditor({ document: previewDoc, mode: 'preview', layers: ['main-window', 'detail-modal'] })
  const previewNodes = panelOfEditor(previewEditor)
  assert.ok(attrsOf(previewNodes, 'data-vibe-sk-layer').length >= 1, '预览层栈要为打开的画面渲染一层')
  const actionNodes = attrsOf(previewNodes, 'data-vibe-sk-action')
  assert.ok(actionNodes.length >= 1, '带动作的元素要挂 data-vibe-sk-action')
  actionNodes[0].props.onClick({ stopPropagation() {}, preventDefault() {}, target: { closest: () => null } })
  const previewCall = actions.find((call) => call[0] === 'runPreviewAction')
  assert.ok(previewCall !== undefined, '点带动作的元素要调 runPreviewAction')
  ok('预览：层栈渲染 / 带动作元素可点 → runPreviewAction')

  // 8.5 横幅：保存冲突 / AI 外部更新 / 坏文件 / 提示。
  const staleNodes = panelOfEditor(fakeEditor({ saveState: { busy: false, error: null, stale: { message: '磁盘上的草图已被更新。' } } }))
  assert.ok(staleNodes.some((node) => node.props !== undefined && node.props['data-vibe-sk-stale'] !== undefined), '保存冲突要有 stale 横幅')
  assert.ok(textOf(staleNodes).includes('磁盘上的草图已被更新'), 'stale 横幅要显示 host 文案')
  const viewDiff = internals.diffSketchDocuments(viewDoc, (() => { const next = JSON.parse(JSON.stringify(viewDoc)); next.title = 'AI 改过'; return next })())
  const externalNodes = panelOfEditor(fakeEditor({ external: { digest: 'd2', updatedAt: 't2', diff: viewDiff, incoming: null, invalid: null } }))
  assert.ok(externalNodes.some((node) => node.props !== undefined && node.props['data-vibe-sk-external'] !== undefined), 'AI 外部更新要有横幅')
  assert.ok(internals.sketchDiffRows(viewDiff).length > 0)
  const invalidNodes = panelOfEditor(fakeEditor({ item: { status: 'error', id: 'broken', digest: 'd0', updatedAt: '', invalid: { message: '坏 JSON' }, error: null } }))
  assert.ok(invalidNodes.some((node) => node.props !== undefined && node.props['data-vibe-sk-invalid'] !== undefined), '坏文件要有 invalid 横幅')
  const noticeNodes = panelOfEditor(fakeEditor({ notice: '已保存 view-sketch.json' }))
  const noticeNode = noticeNodes.find((node) => node.props !== undefined && node.props['data-vibe-sk-notice'] !== undefined)
  assert.ok(noticeNode !== undefined, '操作提示要渲染出来')
  assert.equal(noticeNode.props.className, 'vibe-sk-toast', '操作提示是浮动 toast，不再是占一行的横幅')
  // 结构性断言：toast 直接挂在编辑器根上（绝对定位），不在 .vibe-sk-banners 里参与排版。
  const noticeTree = expandView(internals.SketchPanel({ editor: fakeEditor({ notice: '已保存 view-sketch.json' }), projectName: '演示项目', onBack: () => actions.push(['back']) }))
  const noticeRoot = flatten(noticeTree)
  const editorRootNode = noticeRoot.find((node) => node.props !== undefined && node.props['data-vibe-sk-view'] === 'editor')
  const noticeTreeNode = noticeRoot.find((node) => node.props !== undefined && node.props['data-vibe-sk-notice'] !== undefined)
  assert.ok(editorRootNode !== undefined && noticeTreeNode !== undefined, '编辑器根与 toast 节点都要在渲染树里')
  assert.ok(editorRootNode.children.includes(noticeTreeNode), 'toast 是编辑器根的直接子节点（绝对定位，不挤压三栏）')
  assert.equal(noticeTreeNode.props['aria-live'], 'polite', 'toast 用 aria-live=polite 播报，不抢焦点')
  ok('横幅：保存冲突 / AI 外部更新 / 坏文件都能渲染；操作提示改为底部浮动 toast（不占排版）')

  // 8.6 拖动时屏蔽文字选中（用户明确要求）：样式块必须有 data-sketch-drag 规则与 grabbing 光标。
  const sketchStyles = typeof internals.SKETCHES_STYLES === 'string' ? internals.SKETCHES_STYLES : ''
  assert.ok(sketchStyles.length > 0, 'sketches 样式块必须经 registerStyleBlock 注入')
  assert.ok(/\.vibe-sk-editor\s*\{[^}]*position:\s*relative/.test(sketchStyles), '编辑器根要作为 toast 的定位容器（position: relative）')
  assert.ok(/\.vibe-sk-toast\s*\{[^}]*position:\s*absolute/.test(sketchStyles), '操作提示 toast 用绝对定位（不进文档流、不挤压布局）')
  assert.ok(/\.vibe-sk-toast\s*\{[^}]*pointer-events:\s*none/.test(sketchStyles), '操作提示 toast 不拦截鼠标（不挡拖拽 / 点击）')
  assert.ok(sketchStyles.includes('[data-sketch-drag="1"]'), '拖动中的画布根必须有 data-sketch-drag 钩子')
  assert.ok(sketchStyles.includes('user-select: none !important'), '拖动期间必须屏蔽文字选中（user-select none !important）')
  assert.ok(sketchStyles.includes('-webkit-user-select: none !important'), '拖动期间必须屏蔽文字选中（-webkit 前缀）')
  assert.ok(/data-sketch-drag="1"[\s\S]{0,120}cursor:\s*grabbing/.test(sketchStyles), '拖动期间光标为 grabbing')
  assert.ok(sketchStyles.includes('vibe-sk-canvas'), '样式块类名前缀是 vibe-sk-*')
  // v2 识别辅助的样式：角标 + 层叠 + 容器虚线
  assert.ok(sketchStyles.includes('data-vibe-sk-badge'), 'hover / 选中角标要有样式')
  // R-50 补丁：横向滚动条根因 —— 装饰层 / 内容超过画面宽度时不该长滚动条
  assert.ok(/\.vibe-sk-screen-body\s*\{[^}]*overflow:\s*hidden auto/.test(sketchStyles), '画面内容层只纵向滚动（横向不外溢成滚动条）')
  assert.ok(/\.vibe-sk-canvas\s*\{[^}]*overflow:\s*hidden auto/.test(sketchStyles), '画布只纵向滚动（世界层自己缩放 / 铺满）')
  assert.ok(/\.vibe-sk-el\[data-vibe-sk-badge\]::after\s*\{[^}]*right:\s*0/.test(sketchStyles), '角标贴右边缘（不再向右侧扩出滚动区）')
  assert.ok(/\.vibe-sk-el\[data-vibe-sk-badge\]::after\s*\{[^}]*max-width:\s*100%/.test(sketchStyles), '角标不超出元素宽度')
  assert.ok(sketchStyles.includes('grid-template-areas'), 'ZStack 用 grid 叠放')
  ok('拖动时屏蔽文字选中：data-sketch-drag="1" 子树 user-select:none !important + grabbing 光标')

  // 8.6b 弹性空白：横向 / 纵向都占满剩余空间（v0.33.2 修 —— 容器子层之前不填满容器，纵向 spacer 长不大）。
  assert.ok(/\.vibe-sk-el--container\s*\{[^}]*display:\s*flex/.test(sketchStyles) && /\.vibe-sk-el--container\s*\{[^}]*flex-direction:\s*column/.test(sketchStyles), '容器 wrapper 要纵向 flex（剩余高度才能传进子层）')
  assert.ok(/\.vibe-sk-el--container\s*>\s*\.vibe-sk-kids\s*\{[^}]*flex:\s*1 1 auto/.test(sketchStyles), '容器子层要填满容器（否则纵向 spacer 长不大）')
  assert.ok(/\.vibe-sk-el--container\s*>\s*\.vibe-sk-kids\s*\{[^}]*min-height:\s*0/.test(sketchStyles), '容器子层 min-height:0（不撑破父级）')
  assert.ok(/\.vibe-sk-el--spacer\s*\{[^}]*display:\s*flex/.test(sketchStyles), 'spacer wrapper 用 flex 让占位块两个方向都填满')
  assert.ok(/\.vibe-sk-face-spacer\s*\{[^}]*flex:\s*1 1 auto/.test(sketchStyles) && /\.vibe-sk-face-spacer\s*\{[^}]*align-self:\s*stretch/.test(sketchStyles), '弹性空白虚线块横向 / 纵向都填满')
  assert.ok(/\.vibe-sk-slot-body\s*>\s*\.vibe-sk-el\s*\{[^}]*flex:\s*1 1 auto/.test(sketchStyles), '插槽内嵌画面同样填满（与画面根行为一致）')
  const spacerDoc = internals.createEmptySketch('spacer-demo', '弹性空白')
  spacerDoc.screens[0].root.children = [
    { id: 'top-01', type: 'text', variant: 'body', label: '上', hint: '上面的内容' },
    { id: 'spacer-mid', type: 'spacer', hint: '把下面的内容推到低' },
    { id: 'bottom-01', type: 'text', variant: 'body', label: '下', hint: '下面的内容' },
  ]
  const spacerEditor = fakeEditor({ document: spacerDoc, screenId: 'main-window', activeScreen: spacerDoc.screens[0], activeScreenId: 'main-window', issues: internals.validateSketch(spacerDoc) })
  const spacerTree = flatten(expandView(internals.SketchPanel({ editor: spacerEditor, projectName: '演示项目', onBack: () => actions.push(['back']) })))
  const spacerEl = spacerTree.find((node) => node.props !== undefined && node.props['data-vibe-sk-path'] === 'main-window/spacer-mid')
  assert.ok(spacerEl !== undefined, 'vstack 里的 spacer 要渲染出来')
  assert.equal(spacerEl.props.style.flex, '1 1 auto', 'spacer 在 flex 投影里两轴都吃剩余空间（flex:1 1 auto）')
  assert.equal(spacerEl.props.style.minHeight, '0px', 'spacer 的 min-height 不能挡住纵向拉伸')
  const containerEls = spacerTree.filter((node) => node.props !== undefined && typeof node.props.className === 'string' && node.props.className.split(' ').includes('vibe-sk-el--container'))
  assert.ok(containerEls.some((node) => flatten(node.children).some((kid) => kid.props !== undefined && kid.props.className === 'vibe-sk-kids')), 'CSS 选择器 `.vibe-sk-el--container > .vibe-sk-kids` 有对应 DOM')
  ok('弹性空白：spacer flex 两轴吃剩余空间；容器 wrapper / 子层 / 虚线块都纵向填满（横向不变）')

  // 8.7 帮助按钮：示意图页（清单 / 编辑器 / 降级）右上角都有，点开是组件帮助弹窗。
  const helpGroups = internals.sketchHelpGroups()
  assert.equal(helpGroups.length, 5, '帮助按 5 个原语组组织')
  const helpEntries = helpGroups.flatMap((group) => group.entries)
  assert.equal(helpEntries.length, 12, '帮助必须覆盖 12 个原语')
  assert.deepEqual(helpEntries.map((entry) => entry.type), internals.sketchPaletteGroups().flatMap((group) => group.types), '帮助条目顺序 = 调色板分组顺序')
  assert.ok(helpEntries.every((entry) => entry.name !== '' && entry.use !== ''), '每个原语都要有中文名与用处')
  assert.deepEqual(helpEntries.find((entry) => entry.type === 'control').variants.map((variant) => variant.id), Object.keys(internals.SKETCH_PRIMITIVES.control.variants))
  const tagGroups = internals.sketchHelpTags()
  assert.equal(tagGroups.flatMap((group) => group.entries).length, 24, '帮助必须覆盖 24 个语义标签')
  const helpButtonOf = (nodes) => attrOf(nodes, 'data-vibe-sk-help', '')
  const catalogHelp = helpButtonOf(catalogNodes)
  assert.ok(catalogHelp !== undefined, '清单视图右上角要有「帮助」按钮')
  assert.equal(textOf(flatten(catalogHelp.children)), '帮助')
  assert.equal(typeof catalogHelp.props.onClick, 'function')
  assert.equal(helpButtonOf(editorNodes) === undefined, true, '编辑器不再单独摆「帮助」按钮（收进「⋯」）')
  assert.ok(helpButtonOf(panelOfEditor(fakeEditor({ topMenu: 'more' }))) !== undefined, '「⋯」菜单里要有「组件帮助」')
  const degradedNodes = viewNodes(internals.SketchPanel({ editor: undefined, projectName: '', onBack: () => actions.push(['back']) }))
  assert.ok(helpButtonOf(degradedNodes) !== undefined, '降级提示页也要保留「帮助」入口')
  ok('帮助入口：清单与降级页有「帮助」按钮，编辑器收进「⋯」菜单')

  // 8.8 帮助弹窗：原语表 + 语义标签表、关闭按钮与遮罩都能关。
  const helpActions = []
  const helpNodes = viewNodes(internals.SketchHelpDialog({ onClose: () => helpActions.push(['close']) }))
  assert.ok(attrOf(helpNodes, 'data-vibe-sk-help-dialog', '') !== undefined, '帮助弹窗要有遮罩根（data-vibe-sk-help-dialog）')
  assert.ok(attrOf(helpNodes, 'data-vibe-sk-help-body', '') !== undefined, '帮助弹窗内容要可滚动（vibe-sk-help-body）')
  assert.equal(attrsOf(helpNodes, 'data-vibe-sk-help-group').length, 10, '帮助弹窗按 5 组原语 + 5 组标签渲染')
  assert.equal(attrsOf(helpNodes, 'data-vibe-sk-help-type').length, 12, '帮助弹窗列出 12 个原语')
  assert.equal(attrsOf(helpNodes, 'data-vibe-sk-help-role').length, 24, '帮助弹窗列出 24 个语义标签')
  const helpText = textOf(helpNodes)
  assert.ok(helpText.includes('组件帮助'), '弹窗标题要写「组件帮助」')
  assert.ok(helpText.includes('原语与变体') && helpText.includes('语义标签'), '弹窗要分原语与标签两段')
  assert.ok(helpText.includes('横向排列') && helpText.includes('vstack'), '中文名与英文 type 要同时出现')
  assert.ok(helpText.includes('按钮') && helpText.includes('触发一个主要或次要操作'), '中文名 + 用处要进表格')
  buttonByLabel(helpNodes, '关闭').props.onClick()
  assert.deepEqual(helpActions.pop(), ['close'], '点「关闭」要回调 onClose')
  attrOf(helpNodes, 'data-vibe-sk-help-dialog', '').props.onClick()
  assert.deepEqual(helpActions.pop(), ['close'], '点遮罩要回调 onClose')
  assert.ok(sketchStyles.includes('vibe-sk-help'), '帮助弹窗样式走 sketches 样式块（vibe-sk-help-*）')
  ok('帮助弹窗：原语与变体 + 语义标签两张表、「关闭」与遮罩都回调 onClose，样式走 DSH 令牌')

  // 8.9 画面插槽（R-41 / 提案 0040）：注册表 / 校验 / 可达性 / 压缩树 / 内嵌渲染 / 预览切换。
  const slotPrimitive = internals.sketchPrimitiveOf('screen')
  assert.equal(slotPrimitive.name, '画面插槽')
  assert.equal(slotPrimitive.canContain, false)
  assert.deepEqual(Object.keys(slotPrimitive.variants), ['outlet', 'tabs', 'card'])
  assert.deepEqual(internals.SKETCH_SLOT_SCREEN_TYPES, ['window', 'panel', 'page'])
  assert.equal(internals.sketchSlotScreenAllowed('page'), true)
  assert.equal(internals.sketchSlotScreenAllowed('modal'), false)
  assert.equal(internals.sketchSlotScreensOf(viewDoc).map((entry) => entry.id).join(','), 'main-window,tasks-page', '候选画面排除 state / modal')
  assert.ok(internals.sketchPaletteGroups().flatMap((group) => group.types).includes('screen'), '调色板要有画面插槽')
  const appShell = internals.sketchPresetTemplate('app-shell')
  assert.ok(appShell !== null, '要有「应用外壳」常用组合')
  assert.equal(appShell.children.filter((child) => child.type === 'screen').length, 1, '应用外壳里要有一个插槽')
  assert.equal(appShell.children.find((child) => child.type === 'screen').screen, undefined, '预设插入时插槽留空待选')
  assert.equal(internals.sketchPresetList().length, 7, '常用组合 6 → 7（加应用外壳）')
  ok('插槽注册表：第 12 个原语（outlet / tabs / card）、候选只含 window/panel/page、调色板与「应用外壳」组合')

  const slotDoc = internals.createEmptySketch('slot-sketch', '插槽例子')
  slotDoc.screens.push({ id: 'tasks', type: 'page', title: '任务', intent: '任务页', root: { id: 'root', type: 'vstack', label: '', hint: '根' } })
  slotDoc.screens[0].root.children = [{ id: 'slot-main', type: 'screen', variant: 'outlet', label: '主区', hint: '右区', screen: 'tasks' }]
  const slotBase = internals.validateSketch(slotDoc)
  assert.equal(slotBase.errors.length, 0, '合法插槽不报错：' + JSON.stringify(slotBase.errors))
  assert.equal(slotBase.stats.slots, 1, 'stats 单列插槽数')
  assert.deepEqual(slotBase.stats.orphan, [], '被插槽引用的画面不算孤立')

  const missingSlotDoc = internals.cloneSketchDoc(slotDoc)
  delete missingSlotDoc.screens[0].root.children[0].screen
  const missingSlotResult = internals.validateSketch(missingSlotDoc)
  assert.equal(missingSlotResult.errors.length, 0, '未选画面不刷错误')
  assert.ok(missingSlotResult.warnings.some((entry) => entry.where.endsWith('.screen')), '未选画面给「插槽还没选画面」警告')
  const danglingSlotDoc = internals.cloneSketchDoc(slotDoc)
  danglingSlotDoc.screens[0].root.children[0].screen = 'nope'
  assert.ok(internals.validateSketch(danglingSlotDoc).errors.some((entry) => entry.message.includes('不存在')), '悬空引用报错')
  const modalSlotDoc = internals.cloneSketchDoc(slotDoc)
  modalSlotDoc.screens.push({ id: 'confirm', type: 'modal', title: '确认', intent: 'x', size: 'sm', root: { id: 'root', type: 'vstack', label: '', hint: '根' } })
  modalSlotDoc.screens[0].root.children[0].screen = 'confirm'
  assert.ok(internals.validateSketch(modalSlotDoc).errors.some((entry) => entry.message.includes('只支持')), '插槽不能显示浮层画面')
  ok('插槽校验：缺 screen 只警告 / 悬空引用报错 / modal 目标报错（浮层改用 open 动作）/ stats.slots')

  const switchDoc = internals.cloneSketchDoc(slotDoc)
  switchDoc.screens[0].root.children.push({ id: 'nav-tasks', type: 'control', variant: 'button', label: '任务', hint: '切右区', actions: [{ trigger: 'click', do: 'switch', target: 'tasks', into: 'slot-main' }] })
  assert.equal(internals.validateSketch(switchDoc).errors.length, 0, '合法 switch 动作')
  const noIntoDoc = internals.cloneSketchDoc(switchDoc)
  delete noIntoDoc.screens[0].root.children[1].actions[0].into
  assert.ok(internals.validateSketch(noIntoDoc).errors.some((entry) => entry.where.endsWith('.actions[0].into')), 'switch 缺 into 报错')
  const badIntoDoc = internals.cloneSketchDoc(switchDoc)
  badIntoDoc.screens[0].root.children[1].actions[0].into = 'nav-tasks'
  assert.ok(internals.validateSketch(badIntoDoc).errors.some((entry) => entry.message.includes('插槽')), 'into 必须指向插槽元素')
  const ghostIntoDoc = internals.cloneSketchDoc(switchDoc)
  ghostIntoDoc.screens[0].root.children[1].actions[0].into = 'nope'
  assert.ok(internals.validateSketch(ghostIntoDoc).errors.some((entry) => entry.message.includes('没有的元素')), 'into 悬空报错')
  const noTargetDoc = internals.cloneSketchDoc(switchDoc)
  delete noTargetDoc.screens[0].root.children[1].actions[0].target
  assert.ok(internals.validateSketch(noTargetDoc).errors.some((entry) => entry.where.endsWith('.actions[0].target')), 'switch 缺 target 报错')
  const intoNoiseDoc = internals.cloneSketchDoc(switchDoc)
  intoNoiseDoc.screens[0].root.children[1].actions[0] = { trigger: 'click', do: 'open', target: 'tasks', into: 'slot-main' }
  assert.ok(internals.validateSketch(intoNoiseDoc).warnings.some((entry) => entry.message.includes('into')), '非 switch 动作的 into 只给警告')
  ok('switch 校验：缺 into / into 不是插槽 / into 悬空 / 缺 target 都报稳定错误，非 switch 的 into 只警告')

  const switchTree = internals.sketchTreeText(switchDoc)
  assert.ok(switchTree.includes('screen=tasks'), '压缩树要标插槽显示哪一屏')
  assert.ok(switchTree.includes('click→switch(tasks, into=slot-main)'), '压缩树要标 switch 的 into')
  const noSlotDoc = internals.cloneSketchDoc(slotDoc)
  noSlotDoc.screens[0].root.children = []
  assert.ok(internals.validateSketch(noSlotDoc).stats.orphan.includes('tasks'), '没有引用时该画面重新变成孤立')
  ok('压缩树：screen=<画面 id> 与 switch(…, into=…) 都写进树；去掉插槽后孤立判定恢复')

  const slotNodes = panelOfEditor(fakeEditor())
  const slotShell = attrOf(slotNodes, 'data-vibe-sk-slot', 'tasks-page')
  assert.ok(slotShell !== undefined, '画布要把目标画面的布局内嵌进插槽')
  assert.equal(slotShell.props['data-vibe-sk-slot-state'], 'ok')
  const nestedNodes = attrsOf(slotNodes, 'data-vibe-sk-nested')
  assert.ok(nestedNodes.length >= 3, '插槽里要有内嵌子树（容器 + 标题 + 包装层）')
  assert.ok(nestedNodes.every((node) => node.props['data-vibe-sk-path'] === undefined), '内嵌元素不可选中（不生成 path）')
  assert.ok(nestedNodes.every((node) => node.props['data-vibe-sk-badge'] === undefined), '内嵌元素不显示识别角标')
  assert.ok(textOf(flatten(slotShell.children)).includes('显示 任务'), '插槽角标要写「显示 <画面名>」')
  const slotTreeNodes = panelOfEditor(fakeEditor({ leftTab: 'tree' }))
  const slotTreeRow = attrOf(slotTreeNodes, 'data-vibe-sk-tree-el', 'slot-main')
  assert.equal(slotTreeRow.props['data-vibe-sk-tree-slot'], 'tasks-page', '图层树要标出插槽显示哪一屏')
  const cycleNodes = panelOfEditor(fakeEditor({ slotOverrides: { 'slot-main': 'main-window' } }))
  assert.equal(attrOf(cycleNodes, 'data-vibe-sk-slot', 'main-window').props['data-vibe-sk-slot-state'], 'cycle', '自引用画占位而不是递归')
  const deepDoc = internals.cloneSketchDoc(viewDoc)
  deepDoc.screens.push({ id: 'settings-page', type: 'page', title: '设置', intent: '设置页', root: { id: 'root', type: 'vstack', label: '', hint: '根' } })
  deepDoc.screens.find((screen) => screen.id === 'tasks-page').root.children.push({ id: 'slot-inner', type: 'screen', variant: 'outlet', label: '内层', hint: '内层插槽', screen: 'settings-page' })
  const deepNodes = panelOfEditor(fakeEditor({ document: deepDoc, activeScreen: deepDoc.screens[0], issues: internals.validateSketch(deepDoc) }))
  assert.ok(attrsOf(deepNodes, 'data-vibe-sk-slot').some((node) => node.props['data-vibe-sk-slot-state'] === 'deep'), '第 2 层插槽只画占位（A1）')
  const missingNodes = panelOfEditor(fakeEditor({ document: missingSlotDoc, issues: missingSlotResult }))
  assert.ok(attrsOf(missingNodes, 'data-vibe-sk-slot').some((node) => node.props['data-vibe-sk-slot-state'] === 'missing'), '未选画面画占位卡')
  ok('插槽渲染：内嵌子树只读（无 path / 无角标）、角标写显示哪一屏；成环 / 第 2 层 / 未选画面都降级为占位卡')

  const folded = internals.applySketchSlotSwitch(viewDoc, {}, 'main-window', { do: 'switch', target: 'tasks-page', into: 'slot-main' })
  assert.deepEqual(folded, { 'main-window': { 'slot-main': 'tasks-page' } })
  assert.deepEqual(internals.applySketchSlotSwitch(viewDoc, folded, 'main-window', { do: 'switch', target: 'nope', into: 'slot-main' }), folded, '目标画面不存在时不改预览状态')
  assert.equal(internals.sketchSlotStateOf(viewDoc, internals.findElementById(viewDoc.screens[0].root, 'slot-main'), { overrides: { 'slot-main': 'detail-modal' } }).state, 'unsupported')
  const previewEditorNodes = panelOfEditor(fakeEditor({ mode: 'preview', layers: ['main-window'], previewScreenId: 'main-window' }))
  attrOf(previewEditorNodes, 'data-vibe-sk-path', 'main-window/nav-tasks').props.onClick({ stopPropagation() {}, preventDefault() {} })
  const switchCall = actions.pop()
  assert.equal(switchCall[0], 'runPreviewAction')
  assert.equal(switchCall[1].do, 'switch')
  assert.equal(switchCall[2], 'main-window', 'switch 动作要带上插槽所在画面（预览按画面存覆盖）')
  ok('插槽切换：纯函数 applySketchSlotSwitch 只改插槽、不碰层栈；画布点 switch 带上所在画面')

  const slotSelected = panelOfEditor(fakeEditor({
    selection: { screenId: 'main-window', elId: 'slot-main' },
    selected: { screen: viewDoc.screens[0], el: internals.findElementById(viewDoc.screens[0].root, 'slot-main') },
  }))
  assert.ok(attrOf(slotSelected, 'data-vibe-sk-field', 'screen') !== undefined, '插槽检查器要有 screen 下拉')
  const slotFieldNames = attrsOf(slotSelected, 'data-vibe-sk-field').map((node) => node.props['data-vibe-sk-field'])
  assert.ok(!slotFieldNames.includes('gap') && !slotFieldNames.includes('justify'), '插槽不是容器：不出 gap / justify')
  const navSelected = panelOfEditor(fakeEditor({
    selection: { screenId: 'main-window', elId: 'nav-tasks' },
    selected: { screen: viewDoc.screens[0], el: internals.findElementById(viewDoc.screens[0].root, 'nav-tasks') },
  }))
  assert.ok(attrOf(navSelected, 'data-vibe-sk-field', 'action-into-0') !== undefined, 'switch 动作要有 into 下拉')
  assert.deepEqual(internals.sketchSlotIdsInScreen(viewDoc.screens[0]), ['slot-main'], 'into 候选 = 本画面的插槽')
  ok('插槽检查器：screen 下拉 + 只出插槽该有的字段；switch 动作出 into 下拉（候选为本画面插槽）')

  // 8.4 编辑会话：切换确认与未保存草稿恢复（v0.37.0 / R-51 / 提案 0046）
  {
    const originalFetch = globalThis.fetch
    globalThis.fetch = async (url) => {
      if (url.startsWith('/dsh-vibe-studio/sketches/item')) {
        return { json: async () => ({ ok: true, value: { document: viewDoc, digest: 'd1', updatedAt: '' } }) }
      }
      if (url.startsWith('/dsh-vibe-studio/sketches')) {
        return { json: async () => ({ ok: true, value: { sketches: [{ id: 'view-sketch', title: '视图例子', screens: 3, updatedAt: '', digest: 'd1', invalid: false }] } }) }
      }
      throw new Error('未预期的请求：' + url)
    }
    const harness = createRuntime()
    const view = definition.factory(() => harness.runtime)
    const h2 = harness.runtime.createElement
    const internals2 = view.__internals
    let latest = null
    let projectPath = '/tmp/vibe-projects/demo'
    const Holder = () => {
      latest = internals2.useSketchEditor({ projectPath })
      return null
    }
    const paint = async () => { await settle(harness, () => harness.render(h2(Holder))) }

    await paint()
    await latest.openSketch('view-sketch')
    await paint()
    assert.equal(latest.document.name, viewDoc.name)
    assert.equal(latest.dirty, false, '刚打开不脏')

    latest.setMeta({ title: '改过的标题' })
    await paint()
    assert.equal(latest.dirty, true, '改过之后标脏')
    assert.equal(latest.requestSwitch({ kind: 'sketch', id: 'other-sketch' }), true, '有未保存修改时切换要先确认')
    await paint()
    assert.deepEqual(latest.pendingSwitch, { kind: 'sketch', id: 'other-sketch' })
    latest.clearPendingSwitch()
    await paint()
    assert.equal(latest.pendingSwitch, null, '取消确认 = 清掉待切换态')
    assert.equal(latest.requestSwitch({ kind: 'nope', id: '' }), false, '非法目标不拦（走直切）')

    // 草稿缓存：同一项目同一份再打开 → 恢复草稿、标脏、给提示
    internals2.writeSketchDraft('/tmp/vibe-projects/demo', 'view-sketch', {
      doc: latest.document,
      screenId: latest.screenId,
      selection: null,
      mode: 'edit',
      leftTab: 'screens',
    })
    latest.closeSketch()
    await paint()
    await latest.openSketch('view-sketch')
    await paint()
    assert.equal(latest.document.title, '改过的标题', '再次打开同一份要恢复未保存草稿')
    assert.equal(latest.dirty, true, '恢复的草稿要标脏')
    assert.ok(latest.notice.includes('已恢复未保存的草稿'), '恢复草稿要给一句提示')
    internals2.dropSketchDraft('/tmp/vibe-projects/demo', 'view-sketch')
    assert.equal(internals2.readSketchDraft('/tmp/vibe-projects/demo', 'view-sketch'), null, '放弃草稿 = 清缓存')

    // 换项目：清掉上一项目的文档与会话（新项目的清单由 hook 重读）
    projectPath = '/tmp/vibe-projects/other'
    await paint()
    assert.equal(latest.document, null, '换项目要清掉上一项目的文档')
    assert.equal(latest.item.status, 'closed')
    globalThis.fetch = originalFetch
    ok('编辑会话：未保存切换二次确认 / 草稿跨面板恢复 / 换项目清会话（v0.37.0 / R-51）')
  }

  // 8.5 面板装配（v0.37.0 / R-51 / 提案 0046）：默认最近项目 + 记住上次草图 + 打开切换器重读清单
  {
    const originalFetch = globalThis.fetch
    const calls = []
    globalThis.fetch = async (url) => {
      calls.push(url)
      if (url === '/dsh-vibe-studio/projects') {
        return { json: async () => ({ ok: true, value: {
          parent: '/tmp/vibe-projects',
          projects: [
            { id: 'demo', path: '/tmp/vibe-projects/demo', dirName: 'demo', displayName: '演示项目', state: 'ready' },
            { id: 'other', path: '/tmp/vibe-projects/other', dirName: 'other', displayName: '另一个项目', state: 'ready', recent: true },
          ],
          candidates: [], templates: [], skills: [], warnings: [],
        } }) }
      }
      if (url.startsWith('/dsh-vibe-studio/sketches/item')) {
        return { json: async () => ({ ok: true, value: { document: viewDoc, digest: 'd1', updatedAt: '' } }) }
      }
      if (url.startsWith('/dsh-vibe-studio/sketches')) {
        return { json: async () => ({ ok: true, value: { sketches: [{ id: 'view-sketch', title: '视图例子', screens: 3, updatedAt: '', digest: 'd1', invalid: false }] } }) }
      }
      throw new Error('未预期的请求：' + url)
    }
    const harness = createRuntime()
    const view = definition.factory(() => harness.runtime)
    const h2 = harness.runtime.createElement
    const internals2 = view.__internals
    const renderFn = () => harness.render(h2(internals2.SketchesPanel))
    const paint = async () => { const tree = await settle(harness, renderFn); return flatten(tree) }

    // 记住的项目已经不在清单里（被移走 / 删掉）→ 回落到最近项目，而不是卡在 404
    internals2.sketchPanelMemory.projectPath = '/tmp/vibe-projects/gone'
    let nodes = await paint()
    assert.equal(internals2.sketchPanelMemory.projectPath, '/tmp/vibe-projects/other', '记住的项目失效时回落到最近项目（recent 优先）')
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-sketches-panel'] !== undefined), '第三对座位的主面板渲染示意图页壳')
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-sk-list-id'] === 'view-sketch'), '默认项目要读到清单')

    // 清单 → 编辑器：记住「上次打开的那份」
    nodes.find((node) => node.props !== undefined && node.props['data-vibe-sk-list-id'] === 'view-sketch').props.onClick()
    nodes = await paint()
    assert.ok(nodes.some((node) => node.props !== undefined && node.props['data-vibe-sk-view'] === 'editor'), '点清单行进入编辑器')
    assert.equal(internals2.sketchPanelMemory.lastSketch['/tmp/vibe-projects/other'], 'view-sketch', '记住上次打开的草图')

    // 打开切换器 = 重读清单（AI 刚写的文件立刻可见）
    const listCallsOf = () => calls.filter((url) => url.startsWith('/dsh-vibe-studio/sketches?')).length
    const before = listCallsOf()
    nodes.find((node) => node.props !== undefined && node.props['data-vibe-sk-switcher'] !== undefined).props.onClick()
    nodes = await paint()
    assert.ok(listCallsOf() > before, '打开切换器要重读清单')

    // 换项目：下拉里的项目行 → 装配层切项目并记住
    const projectRow = nodes.find((node) => node.props !== undefined && node.props['data-vibe-sk-menu-item'] === 'project:/tmp/vibe-projects/demo')
    assert.ok(projectRow !== undefined, '下拉里要能直接换项目')
    projectRow.props.onClick()
    nodes = await paint()
    assert.equal(internals2.sketchPanelMemory.projectPath, '/tmp/vibe-projects/demo', '切项目后记住新项目')

    globalThis.fetch = originalFetch
    ok('示意图面板装配：默认最近项目 / 记住上次草图 / 打开切换器重读清单 / 下拉换项目（v0.37.0 / R-51）')
  }

  // 8.6 桌面端窗口顶带避让（v0.37.1 / R-52）：macOS 桌面主面板顶部让出 DSH 发布的窗口顶带。
  //     左栏收起时红绿灯与「重新打开 / 新建会话」原生按钮就在这条带里，标题行不能压上去。
  {
    const baseStyles = typeof internals.BASE_STYLES === 'string' ? internals.BASE_STYLES : ''
    assert.ok(baseStyles.length > 0, 'kernel 基础样式块必须经 BASE_STYLES 暴露给探针')
    const shellRule = /html\[data-platform='darwin'\]\s+\.vibe-shell\s*\{([^}]*)\}/.exec(baseStyles)
    assert.ok(shellRule !== null, 'macOS 桌面端要有 .vibe-shell 的顶带规则（html[data-platform=\'darwin\'] 限定）')
    assert.ok(/padding-top:\s*var\(--dsh-frame-top-clearance,\s*0px\)/.test(shellRule[1]), '顶带高度取宿主发布的 --dsh-frame-top-clearance，且带 0px fallback（Web / 探针不变）')
    assert.ok(/box-sizing:\s*border-box/.test(shellRule[1]), '顶带算进外壳高度（border-box），面板不会溢出窗口')
    assert.ok(/padding-top:\s*\d+px/.test(shellRule[1]) === false, '顶带高度跟宿主变量走，不写死像素（宿主改值时不漂移）')
    const shellTree = flatten(internals.PanelShell({
      settings: false,
      children: REACT.createElement('div', { className: 'vibe-page' }, '内容'),
    }))
    const shellRoot = shellTree.find((node) => node.props !== undefined && typeof node.props.className === 'string' && node.props.className.split(' ').includes('vibe-shell'))
    assert.ok(shellRoot !== undefined, 'PanelShell 根必须有 .vibe-shell 类（避让规则挂在三个入口共用的外壳上）')
    ok('macOS 桌面端顶带避让：.vibe-shell 按 --dsh-frame-top-clearance 整体下移（v0.37.1 / R-52）')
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
  assert.deepEqual(Object.keys(snapshot).sort(), ['projects', 'tasks'], '能力提示表按能力分组注册')
  // client 独有的合成码（host 不产出）：目标目录无法生成补齐计划时由 ViewModel 造。
  const CLIENT_ONLY_PROJECT_CODES = ['PLAN_UNAVAILABLE']
  // host 有状态码、但不需要专门用户提示（走通用兜底）的项目码。
  const PROJECT_CODES_WITHOUT_HINT = ['TEMPLATE_INVALID', 'MANIFEST_INVALID', 'MANIFEST_UNREADABLE']
  const clientProjectCodes = Object.keys(snapshot.projects).filter((code) => !CLIENT_ONLY_PROJECT_CODES.includes(code)).sort()
  const hostProjectCodes = Object.keys(PROJECT_ERROR_STATUS).filter((code) => !PROJECT_CODES_WITHOUT_HINT.includes(code)).sort()
  assert.deepEqual(clientProjectCodes, hostProjectCodes, 'projects 的 client 提示码集 == host 状态码集（除白名单）')
  assert.deepEqual(Object.keys(snapshot.tasks).sort(), Object.keys(TASK_ERROR_STATUS).sort(), 'tasks 的 client 提示码集 == host 状态码集')
  const capabilityCodes = [...Object.keys(snapshot.projects), ...Object.keys(snapshot.tasks)].filter((code) => !CLIENT_ONLY_PROJECT_CODES.includes(code))
  for (const code of capabilityCodes) {
    assert.equal(GENERIC_STATUS_BY_CODE[code], undefined, code + ' 属能力词表，不应留在 kernel 通用表')
  }
  ok('跨半身同值断言：能力码只在能力自述表里，client 提示码集与 host 状态码集对齐（A3）')
}

console.log('')
console.log('✔ client probe 通过：' + passed + ' 项断言')
