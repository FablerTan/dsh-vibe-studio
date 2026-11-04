#!/usr/bin/env node
/**
 * dsh-vibe-studio — client 半身探针（零第三方依赖、不联网、不渲染 React）
 *
 * 用假 window.__ModuleLoader__ / 假 React / 假 slots 把 src/client.js 拉起来，断言：
 *  1. 模块注册契约：id = 包名，导出 shape（name / inject / apply）；
 *  2. 座位注册：main(key) 与 sidebar.panellist(id) 两处 key/id 相等（宿主靠它联动），
 *     order 是数字、label 是可调用 thunk、组件是函数；
 *  3. 降级：缺 slots / 服务属性访问抛错时不抛异常（INV-3 永不 crash boot）；
 *  4. 数据契约：GET /dsh-vibe-studio/projects 的信封解析、错误码、网络失败、坏 JSON；
 *  5. 归一化与空态判定：坏条目跳过、状态文案、没配目录 / 没有项目的两种引导；
 *  6. 视图函数：入口图标 SVG、面板组件是函数；
 *  7. 探针开关不污染正常运行时（不设开关时导出面没有 __internals）；
 *  8. 渲染路径：假 React + 极简 hook 运行器渲染面板，断言卡片 / 按钮 / 两种空态 /
 *     错误态 / 点击「新建项目」后的说明（不装真实 React、不碰 DOM）。
 *
 * 运行：node scripts/probe-client.mjs（已纳入 pnpm check）
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'

let passed = 0
function ok(label) {
  passed += 1
  console.log('  ✓ ' + label)
}

/** 最小 React 替身：探针只验证「组件是函数 + 纯函数逻辑」，不渲染、不跑 hooks。 */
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

const clientUrl = new URL('../src/client.js', import.meta.url)
await import(clientUrl.href)

assert.ok(definition !== null, 'client.js 没有调用 window.__ModuleLoader__.load')
assert.equal(definition.id, 'dsh-vibe-studio')
ok('client.js 以 window.__ModuleLoader__.load 注册，且 id = 包名')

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
  assert.equal(internals.apiUrl('/projects'), '/dsh-vibe-studio/projects')
  ok('主面板 key 与路由前缀取自一处定义')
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

  const main = registered.find((item) => item.options.name === 'main')
  const entry = registered.find((item) => item.options.name === 'sidebar.panellist')
  assert.ok(main !== undefined, '缺少 main 座位注册')
  assert.ok(entry !== undefined, '缺少 sidebar.panellist 座位注册')
  assert.equal(main.options.key, internals.PANEL_KEY)
  assert.equal(entry.options.id, internals.PANEL_KEY)
  assert.equal(entry.options.id, main.options.key)
  ok('main.key 与 sidebar.panellist.id 相等（宿主靠它联动图标与面板）')

  assert.equal(typeof entry.options.order, 'number')
  assert.equal(typeof entry.options.label, 'function')
  const label = entry.options.label()
  assert.equal(typeof label, 'string')
  assert.ok(label.length > 0)
  ok('左栏入口 order 是数字、label 是可调用 thunk')

  assert.equal(typeof main.component, 'function')
  assert.equal(typeof entry.component, 'function')
  ok('两处注册的组件都是函数')

  // 声明感知注入不可用时仍能挂上面板（旧宿主 / 最小面）。
  const fallback = []
  client.apply({
    get(name) {
      if (name !== 'slots') return undefined
      return { register: (options, component) => fallback.push({ options, component }) }
    },
  })
  assert.equal(fallback.length, 2)
  ok('没有 slots.inject 时退化为直接 register（两处仍注册）')

  // 属性访问本身抛错的 ctx（Cordis Proxy）也不得崩。
  const hostile = new Proxy({}, {
    get() {
      throw new Error('service unavailable')
    },
  })
  assert.doesNotThrow(() => client.apply(hostile))
  ok('服务属性访问抛错时 apply 不抛（永不 crash boot）')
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
      { id: 'demo', path: '/tmp/vibe-projects/demo', dirName: 'demo', displayName: '演示插件', template: 'dsh-plugin', state: 'ready' },
      { id: 'weird', path: '/tmp/vibe-projects/weird', dirName: 'weird', displayName: '', template: '', state: 'mystery' },
      { nope: true },
      'not-an-object',
      { id: 'no-path' },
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
  assert.equal(captured.url, '/dsh-vibe-studio/projects')
  assert.equal(captured.init.method, 'GET')
  assert.equal(data.parent, '/tmp/vibe-projects')
  assert.equal(data.projects.length, 2)
  assert.equal(data.projects[0].stateLabel, '就绪')
  assert.equal(data.projects[1].displayName, 'weird')
  assert.equal(data.projects[1].stateLabel, 'mystery')
  assert.deepEqual(data.warnings, ['项目 broken 的 manifest 不合法：x'])
  ok('成功信封解析 + 坏条目跳过 + 未知状态原样显示')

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

  const fallback = internals.normalizeProjects({})
  assert.deepEqual(fallback, { parent: null, projects: [], warnings: [] })
  ok('坏输入归一化为空清单（不抛）')

  const nonArray = internals.normalizeProjects({ projects: 'oops', warnings: 'oops', parent: 42 })
  assert.deepEqual(nonArray, { parent: null, projects: [], warnings: [] })
  ok('字段类型不对时按空处理，不猜语义')
}

console.log('6. 视图函数')
{
  const icon = internals.PanelIcon({ size: 16, active: true })
  assert.equal(icon.type, 'svg')
  assert.equal(icon.props.width, 16)
  assert.equal(icon.props['data-active'], 'true')
  assert.equal(icon.children.length, 4)
  ok('入口图标是自绘 SVG（size / active 生效）')

  const idleIcon = internals.PanelIcon({})
  assert.equal(idleIcon.props.width, 18)
  ok('图标缺省尺寸 18，不读宿主服务')

  assert.equal(typeof internals.DashboardPanel, 'function')
  assert.equal(typeof internals.useDashboard, 'function')
  ok('面板组件与 VM hook 都是可注册函数')
}

console.log('7. 探针开关不污染运行时')
{
  const script = [
    'globalThis.window = { __ModuleLoader__: { load(def) { globalThis.__def = def } } }',
    'await import(' + JSON.stringify(clientUrl.href) + ')',
    'const react = { createElement() {}, Fragment: null, useCallback: (fn) => fn, useEffect() {}, useRef: () => ({ current: null }), useState: (value) => [value, () => {}] }',
    'const mod = globalThis.__def.factory(() => react)',
    'process.stdout.write(JSON.stringify({ name: mod.name, hasInternals: "__internals" in mod, inject: mod.inject }))',
  ].join('\n')
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8' })
  assert.equal(result.status, 0, '子进程加载 client.js 失败：' + (result.stderr ?? ''))
  const parsed = JSON.parse(result.stdout)
  assert.equal(parsed.name, 'dsh-vibe-studio')
  assert.equal(parsed.hasInternals, false)
  assert.deepEqual(parsed.inject, ['slots'])
  ok('不设开关时导出面只有 name / inject / apply（无 __internals）')
}

console.log('8. 渲染（假 React + hook 运行器，不装真实 React）')
{
  const originalFetch = globalThis.fetch
  /**
   * 极简 hook 运行器：只为验证面板渲染路径不炸、文案与交互正确。
   * 语义对齐真实 React 的最小面：children 进 props、setState 触发重渲染、
   * effect 在提交后按 deps 运行、ref/callback 按槽位复用。
   */
  function createRuntime() {
    const hooks = []
    let cursor = 0
    let dirty = false
    let effects = []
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
        for (const effect of pending) effect()
      },
      takeDirty() {
        const value = dirty
        dirty = false
        return value
      },
    }
  }

  /** 把渲染树拍平成 host 节点 + 文本，便于断言文案与按钮。 */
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
    return nodes.map((node) => (typeof node.text === 'string' ? node.text : '')).join('')
  }

  function buttonsOf(nodes) {
    return nodes.filter((node) => node.type === 'button')
  }

  async function mount(scenario) {
    const harness = createRuntime()
    const view = definition.factory(() => harness.runtime)
    const h = harness.runtime.createElement
    globalThis.fetch = scenario
    let tree = harness.render(h(view.__internals.DashboardPanel))
    harness.runEffects()
    await new Promise((resolve) => setTimeout(resolve, 0))
    if (harness.takeDirty()) tree = harness.render(h(view.__internals.DashboardPanel))
    harness.runEffects()
    return { harness, view, h, nodes: flatten(tree) }
  }

  const payload = {
    parent: '/tmp/vibe-projects',
    projects: [
      { id: 'demo', path: '/tmp/vibe-projects/demo', dirName: 'demo', displayName: '演示插件', template: 'dsh-plugin', state: 'ready' },
    ],
    warnings: [],
  }

  {
    const { harness, view, h, nodes } = await mount(async () => ({ json: async () => ({ ok: true, value: payload }) }))
    const text = textOf(nodes)
    assert.ok(text.includes('项目看板'))
    assert.ok(text.includes('演示插件'))
    assert.ok(text.includes('/tmp/vibe-projects/demo'))
    assert.ok(text.includes('就绪'))
    assert.ok(text.includes('dsh-plugin'))
    ok('卡片渲染显示名 / 模板 / 绝对路径 / 状态')

    const labels = buttonsOf(nodes).map((node) => textOf(flatten(node.children)))
    assert.deepEqual(labels, ['刷新', '新建项目', '纳管已有项目'])
    ok('右上角按钮：刷新 / 新建项目 / 纳管已有项目')

    const createButton = buttonsOf(nodes).find((node) => textOf(flatten(node.children)) === '新建项目')
    assert.equal(typeof createButton.props.onClick, 'function')
    createButton.props.onClick()
    assert.ok(harness.takeDirty())
    const after = flatten(harness.render(h(view.__internals.DashboardPanel)))
    harness.runEffects()
    assert.ok(textOf(after).includes('创建向导尚未上线'))
    ok('点「新建项目」→ 出现「向导尚未上线」说明（不写盘）')
  }

  {
    const { nodes } = await mount(async () => ({ json: async () => ({ ok: true, value: { parent: null, projects: [], warnings: ['未配置项目父目录（config.projectParent）。'] } }) }))
    const text = textOf(nodes)
    assert.ok(text.includes('还没配置项目目录'))
    assert.ok(text.includes('config.projectParent'))
    ok('没配扫描目录 → 空态引导配置（并展示 host 警告）')
  }

  {
    const { nodes } = await mount(async () => ({ json: async () => ({ ok: true, value: { parent: '/tmp/vibe-projects', projects: [], warnings: [] } }) }))
    const text = textOf(nodes)
    assert.ok(text.includes('还没有被管理的项目'))
    ok('目录可读但没有被管理项目 → 空态引导新建 / 纳管')
  }

  {
    const { nodes } = await mount(async () => { throw new TypeError('fetch failed') })
    const text = textOf(nodes)
    assert.ok(text.includes('读不到项目清单'))
    assert.ok(text.includes('插件 host 半身可能未激活'))
    const retry = buttonsOf(nodes).find((node) => textOf(flatten(node.children)) === '重试')
    assert.equal(typeof retry.props.onClick, 'function')
    ok('网络失败 → 错误态 + 提示 + 重试按钮（不白屏）')
  }

  globalThis.fetch = originalFetch
}
console.log('')
console.log('✔ client probe 通过：' + passed + ' 项断言')
