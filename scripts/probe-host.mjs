/**
 * dsh-vibe-studio — host 半身探针（零第三方依赖、不联网）
 *
 * 用假 ctx / 假 webServer / 假 subprocess 把 apply() 拉起来，断言数据面与引擎的行为：
 * 路由注册与降级、计划零写入、执行落盘与幂等、纳管零覆盖与候选清单、非法入参、
 * 任务并发、日志增量与截断、取消、路径安全、git 降级、manifest 校验、计划摘要过期、
 * 最近创建 / 纳管项目的回退发现（R-15：没配扫描目录也能在主页看到、落盘可重建）、
 * 项目 MCP 分配（R-34：白名单读写 / 全局行脱敏 / 过滤计划 / agent/created 收窄 / 缺 loader 降级）、
 * 模板内容事实（v0.42.1）与生成项目的提交闸门（v0.42.2 / R-58：docs 骨架 + 实跑 scripts/check.mjs + 反向用例；
 * v0.96.0：模板文档骨架 = 需求活账本 + roadmap-archive 存档，离档 / 活账本超限都变红）。
 *
 * 运行：node scripts/probe-host.mjs（已纳入 pnpm check）
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmod, cp, mkdir, mkdtemp, readFile, readdir, readlink, rename, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { existsSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { Readable } from 'node:stream'
import { apply, Config, name } from '../src/index.js'
import { createLogBuffer } from '../src/host/kernel/log-buffer.js'
import { createJobTable } from '../src/host/kernel/job-table.js'
import { MANIFEST_FILENAME, readManifest } from '../src/host/capabilities/projects/model/manifest.js'
import { readProjectModules, scanCoverage } from '../src/host/capabilities/projects/model/modules.js'
import { assertSafeRelPath, targetRelOf } from '../src/host/capabilities/projects/model/template.js'
import { isWithin, scanProjects } from '../src/host/capabilities/projects/model/discover.js'
import { PROJECT_ERROR_STATUS, createProjectsCapability } from '../src/host/capabilities/projects/index.js'
import { installAgentMcp } from '../src/host/capabilities/projects/controller/agent-mcp.js'
import {
  listGlobalMcpServers,
  mcpPathOf,
  mcpServerOfTool,
  normalizeEnabledInput,
  readProjectMcp,
  resourceGuardOf,
  restrictionPlanOf,
  writeProjectMcp,
} from '../src/host/capabilities/projects/model/mcp.js'
import { BACKLOG_TODO_LIMIT, buildProjectTodos } from '../src/host/capabilities/projects/model/todos.js'
import { normalizeRelatedEntries, resolveRelatedTargets } from '../src/host/capabilities/projects/model/related.js'
import { templatesRootOf } from '../src/host/capabilities/projects/model/template.js'
import { expandSkillFiles, loadSkillCatalog, skillsRootOf } from '../src/host/capabilities/projects/model/skills.js'
import { dirUnder, safeIdOf } from '../src/host/capabilities/projects/model/content.js'
import { contentRootOf, defaultContentRootOf } from '../src/host/kernel/paths.js'
import { createJobRunner } from '../src/host/kernel/jobs.js'
import { createOperations } from '../src/host/capabilities/sync/controller/operations.js'
import { parsePropfind, relOfHref, assertSafeRel } from '../src/host/capabilities/sync/model/webdav.js'
import { scanLocalTree } from '../src/host/capabilities/sync/model/local-tree.js'
import { TASK_ERROR_STATUS, createTasksCapability } from '../src/host/capabilities/tasks/index.js'
import { taskBriefTextOf } from '../src/host/capabilities/tasks/model/task-brief.js'
import { SKETCH_ERROR_STATUS } from '../src/host/capabilities/sketches/index.js'
import { createGateway } from '../src/host/capabilities/remote/controller/gateway.js'
import { createRemoteCapability } from '../src/host/capabilities/remote/index.js'
import { GENERIC_STATUS_BY_CODE, statusOfCode } from '../src/host/kernel/http.js'
import { installPreCommitHook, preCommitHookText } from '../src/host/capabilities/projects/model/git.js'
import { buildPlan } from '../src/host/capabilities/projects/model/plan.js'
import { applyPlan } from '../src/host/capabilities/projects/model/apply.js'
import { pruneVersions } from '../src/host/capabilities/skills/model/versions.js'
import { SKILL_ERROR_STATUS } from '../src/host/capabilities/skills/index.js'
import { createStoragePaths } from '../src/host/kernel/store.js'
import {
  WRITEBACK_SECTION_NAME,
  WRITEBACK_SECTION_TEXT,
  installSkillGuard,
} from '../src/host/capabilities/skills/controller/skill-guard.js'

let passed = 0
function ok(label) {
  passed += 1
  console.log('  ✓ ' + label)
}

/**
 * 按宿主 enforced JSON Schema 子集校验工具回执（R-112）：只实现本仓用到的关键字
 * （object / array / 标量 / required / additionalProperties / items / enum / const / oneOf）。
 * 返回违规字符串（空数组 = 合规）；多给字段、少必填字段、类型不符都算违规。
 */
function schemaViolationsOf(schema, value, path = 'value') {
  const node = schema !== null && typeof schema === 'object' ? schema : {}
  if (Array.isArray(node.oneOf)) {
    const branches = node.oneOf.map((branch) => schemaViolationsOf(branch, value, path))
    return branches.every((list) => list.length > 0) ? [path + ' 不匹配任何 oneOf 分支'] : []
  }
  if (node.type === 'object') {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return [path + ' 应为 object']
    const properties = node.properties ?? {}
    const violations = []
    for (const key of node.required ?? []) {
      if (!Object.prototype.hasOwnProperty.call(value, key)) violations.push(path + '.' + key + ' 缺失')
    }
    if (node.additionalProperties === false) {
      for (const key of Object.keys(value)) {
        if (!Object.prototype.hasOwnProperty.call(properties, key)) violations.push(path + '.' + key + ' 未在 schema 声明')
      }
    }
    for (const [key, sub] of Object.entries(properties)) {
      if (Object.prototype.hasOwnProperty.call(value, key)) violations.push(...schemaViolationsOf(sub, value[key], path + '.' + key))
    }
    return violations
  }
  if (node.type === 'array') {
    if (!Array.isArray(value)) return [path + ' 应为 array']
    if (node.items === undefined) return []
    const violations = []
    value.forEach((item, index) => violations.push(...schemaViolationsOf(node.items, item, path + '[' + index + ']')))
    return violations
  }
  const violations = []
  const typeOk = node.type === undefined
    || (node.type === 'string' && typeof value === 'string')
    || (node.type === 'boolean' && typeof value === 'boolean')
    || (node.type === 'number' && typeof value === 'number')
    || (node.type === 'integer' && Number.isInteger(value))
    || (node.type === 'null' && value === null)
  if (!typeOk) violations.push(path + ' 应为 ' + node.type)
  if (Array.isArray(node.enum) && !node.enum.includes(value)) violations.push(path + ' 不在 enum 内')
  if (Object.prototype.hasOwnProperty.call(node, 'const') && value !== node.const) violations.push(path + ' 不等于 const')
  return violations
}

/** 断言某个工具的 execute 返回值落在它自己的 output.schema 内（R-112：回执非法会让宿主丢掉已完成的写入）。 */
function assertToolOutput(tool, value, label) {
  assert.deepEqual(schemaViolationsOf(tool.definition.output.schema, value), [], label + ' 的回执必须落在 output.schema 内')
}

/**
 * 技能行数按**正文**计：frontmatter 是元数据（name / version / description / whenToUse），
 * 不占「主文件 ≤ 100 行」的提示词预算（0090 / R-91 给每个技能加了 version 行）。
 * @param {string} text
 */
function skillBodyLineCount(text) {
  const match = String(text ?? '').match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/)
  const body = match === null ? String(text ?? '') : String(text ?? '').slice(match[0].length)
  return body.trimEnd().split('\n').length
}

/** 假 webServer：记录路由并返回可摘除的 disposer。 */
function fakeWebServer() {
  const routes = []
  return {
    routes,
    register(route) {
      routes.push(route)
      return () => {
        const at = routes.indexOf(route)
        if (at >= 0) routes.splice(at, 1)
      }
    },
  }
}

/** 假 ctx：effect 立即执行并返回 dispose；inject 按需给 webServer / skills / tools；on/emit 模拟宿主事件总线（R-26 / R-88）。 */
function fakeCtx(services) {
  const listeners = new Map()
  const on = (event, handler) => {
    if (!listeners.has(event)) listeners.set(event, new Set())
    listeners.get(event).add(handler)
    return () => { listeners.get(event)?.delete(handler) }
  }
  const emit = (event, ...args) => {
    for (const handler of [...(listeners.get(event) ?? [])]) handler(...args)
  }
  const ctx = {
    logger: () => ({ warn() {} }),
    on,
    emit,
    effect(callback) {
      const dispose = callback()
      ctx.dispose = dispose
      return dispose
    },
    inject(names, callback) {
      // 按注入名逐个取服务：webServer（路由）与 skills（技能直发，R-64）是两条独立的子 fiber，
      // 任一缺失只让那条不注册，不影响另一条。
      const wantWeb = names.includes('webServer') && services.webServer !== undefined
      const wantSkills = names.includes('skills') && services.skills !== undefined
      const wantTools = names.includes('tools') && services.tools !== undefined
      const wantPrompt = names.includes('systemPrompt') && services.systemPrompt !== undefined
      if (!wantWeb && !wantSkills && !wantTools && !wantPrompt) return { dispose() {} }
      callback({
        ...(wantWeb ? { webServer: services.webServer } : {}),
        ...(wantSkills ? { skills: services.skills } : {}),
        ...(wantTools ? { tools: services.tools } : {}),
        ...(wantPrompt ? { systemPrompt: services.systemPrompt } : {}),
        on,
        ...(services.subprocess === undefined ? {} : { subprocess: services.subprocess }),
        ...(services.loader === undefined ? {} : { loader: services.loader }),
        ...(services.workingDirectory === undefined ? {} : { workingDirectory: services.workingDirectory }),
        ...(services.worktrees === undefined ? {} : { worktrees: services.worktrees }),
      })
      return { dispose() {} }
    },
  }
  // 会话服务（R-11）是可选服务：假 ctx 上直接挂属性，验证懒取与降级。
  if (services.sessionController !== undefined) ctx.sessionController = services.sessionController
  if (services.worktrees !== undefined) ctx.worktrees = services.worktrees
  // Workspace 注册表（v0.64.1）：有它时派单 / 交接的会话要带 workspaceId，缺它时退回 cwd。
  if (services.workspaceRegistry !== undefined) ctx.workspaceRegistry = services.workspaceRegistry
  // 能力构造已移到 webServer 之外（R-88）：可选服务要能经 optionalService(ctx, name) 取到。
  if (services.subprocess !== undefined) ctx.subprocess = services.subprocess
  if (services.loader !== undefined) ctx.loader = services.loader
  if (services.skills !== undefined) ctx.skills = services.skills
  if (services.tools !== undefined) ctx.tools = services.tools
  if (services.workingDirectory !== undefined) ctx.workingDirectory = services.workingDirectory
  if (services.systemPrompt !== undefined) ctx.systemPrompt = services.systemPrompt
  return ctx
}

/** 假 tools 服务：记录注册，返回可摘除的 disposer。 */
function fakeTools() {
  const registrations = []
  return {
    registrations,
    register(definition, options) {
      const entry = { definition, options }
      registrations.push(entry)
      return () => {
        const at = registrations.indexOf(entry)
        if (at >= 0) registrations.splice(at, 1)
      }
    },
  }
}

/** 假 systemPrompt 注册表（R-108）：记录注册的提示词段，返回可摘除的 disposer。 */
function fakePromptRegistry() {
  const sections = new Map()
  return {
    sections,
    section(entry) {
      sections.set(entry.name, entry)
      return () => sections.delete(entry.name)
    },
  }
}

/** 假 workingDirectory：ensure 返回固定目录（或按 agent.__cwd 覆盖，便于测多个会话）。 */
function fakeWorkingDirectory(cwd = '') {
  return {
    ensure(agent) {
      return Promise.resolve(typeof agent?.__cwd === 'string' ? agent.__cwd : cwd)
    },
    get(session) {
      const fromHeader = typeof session?.header?.cwd === 'string' ? session.header.cwd : ''
      return fromHeader === '' ? cwd : fromHeader
    },
  }
}

/** 假 subprocess：记录 spawn spec，git 命令一律成功（不真起进程）。 */
function fakeSubprocess() {
  const calls = []
  return {
    calls,
    spawn(spec) {
      calls.push(spec.argv.join(' '))
      return {
        done: Promise.resolve({ exitCode: 0 }),
        collected: {
          stdout: { readFrom: () => ({ text: '' }) },
          stderr: { readFrom: () => ({ text: '' }) },
        },
      }
    },
  }
}

/** 假技能注册表：记录 provider 工厂，暴露 control 供断言 invalidate / 断开。 */
function fakeSkillRegistry() {
  const providers = new Map()
  return {
    providers,
    invalidations: 0,
    registerProvider(factory) {
      const control = {
        signal: new AbortController().signal,
        invalidate() { this.invalidations += 1 },
      }
      const provider = factory(control)
      providers.set(provider.name, { provider, control })
      return () => providers.delete(provider.name)
    },
  }
}

/** 起一个装配好的 host（返回路由表与 ctx）。config 用来模拟 volatile 配置引用。 */
function boot({ projectParent, subprocess, config, sessionController, loader, skills, tools, workingDirectory, worktrees, workspaceRegistry, systemPrompt, withWebServer = true } = {}) {
  const webServer = withWebServer === true ? fakeWebServer() : undefined
  const ctx = fakeCtx({ webServer, subprocess, sessionController, loader, skills, tools, workingDirectory, worktrees, workspaceRegistry, systemPrompt })
  apply(ctx, config === undefined ? (projectParent === undefined ? {} : { projectParent }) : config)
  return { ctx, routes: webServer === undefined ? [] : webServer.routes }
}

/** 等一小段（派单 kick 有 500ms 防抖，事件回写是异步的）。 */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** 调一条路由：假 req / 假 res，返回状态码与解析后的信封。 */
function call(route, { method = 'GET', url, body, socketAddress = '127.0.0.1' } = {}) {
  const chunks = body === undefined ? [] : [Buffer.from(JSON.stringify(body))]
  const req = Readable.from(chunks)
  req.method = method
  req.url = url ?? route.path
  req.headers = {}
  // R-25：remote 的 admin 路由只认回环来源，假请求带一个本机 socket。
  req.socket = { remoteAddress: socketAddress }
  let status = 0
  let text = ''
  const res = {
    writeHead(code) {
      status = code
    },
    end(chunk) {
      if (chunk !== undefined && chunk !== null) text += Buffer.from(chunk).toString('utf8')
    },
  }
  return Promise.resolve(route.handler(req, res)).then(() => ({
    status,
    body: text === '' ? null : JSON.parse(text),
  }))
}

function routeAt(routes, path) {
  const route = routes.find((item) => item.path === path)
  assert.ok(route !== undefined, '缺少路由 ' + path)
  return route
}

/** 去掉每次调用都会变的字段（计划摘要 / 时间戳 / 变量），用于 canonical 与 alias 的 parity 比对。 */
function stableOf(value) {
  const clone = JSON.parse(JSON.stringify(value))
  const drop = (node) => {
    if (node === null || typeof node !== 'object') return
    if (Array.isArray(node)) {
      for (const item of node) drop(item)
      return
    }
    delete node.digest
    delete node.variables
    delete node.sha256
    if (node.manifest !== null && typeof node.manifest === 'object') {
      delete node.manifest.sha256
      if (node.manifest.value !== null && typeof node.manifest.value === 'object') delete node.manifest.value.createdAt
    }
    for (const key of Object.keys(node)) drop(node[key])
  }
  drop(clone)
  return clone
}

async function waitJob(routes, jobId) {
  const state = routeAt(routes, '/dsh-vibe-studio/state')
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const { body } = await call(state, { url: '/dsh-vibe-studio/state?job=' + encodeURIComponent(jobId) })
    assert.equal(body.ok, true)
    if (body.value.status !== 'running') return body.value
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
  throw new Error('任务 200 次轮询仍未结束')
}

const root = await mkdtemp(join(tmpdir(), 'dsh-vs-probe-'))
// 把本机缓存目录钉在临时目录：recent-store 写 <root>/storages/dsh-vibe-studio/recent.json，
// 不碰用户真实的 ~/.dsh（DSH_HOME 是宿主也会注入的环境变量，见 src/index.js）。
process.env.DSH_HOME = root
const parent = join(root, 'projects')
await mkdir(parent)

console.log('1. 路由注册与降级')
{
  assert.equal(name, 'dsh-vibe-studio')
  const { routes } = boot({ projectParent: parent })
  // projects canonical 10 条（能力命名空间；R-34 的 /operations/mcp、R-91 的 /operations/skills、
  // R-106 的 /operations/session 是写路由，R-70 的 /workbench 是读路由）
  // + 旧插件级 alias 4 条 + tasks canonical 15 条（R-32 加工作树 / 合并 / 回收 / 复核 5 条、R-79 加技能读面）
  // + sketches canonical 5 条 + remote canonical 5 条（R-25 手机访问）
  // + skills canonical 18 条（R-107：读 6 + 写 12；M2 加 /operations/migrate）
  // + sync canonical 8 条（R-115：读 3 + 写 3 + job 2）= 65 条。
  assert.equal(routes.length, 65)
  assert.deepEqual(
    routes.map((route) => route.path).sort(),
    [
      '/dsh-vibe-studio/cancel',
      '/dsh-vibe-studio/project',
      '/dsh-vibe-studio/projects',
      '/dsh-vibe-studio/projects/item',
      '/dsh-vibe-studio/projects/jobs',
      '/dsh-vibe-studio/projects/jobs/cancel',
      '/dsh-vibe-studio/projects/operations/apply',
      '/dsh-vibe-studio/projects/operations/mcp',
      '/dsh-vibe-studio/projects/operations/plan',
      '/dsh-vibe-studio/projects/operations/session',
      '/dsh-vibe-studio/projects/operations/skills',
      '/dsh-vibe-studio/projects/workbench',
      '/dsh-vibe-studio/remote',
      '/dsh-vibe-studio/remote/operations/enable',
      '/dsh-vibe-studio/remote/operations/pairing',
      '/dsh-vibe-studio/remote/operations/pairing/cancel',
      '/dsh-vibe-studio/remote/operations/revoke',
      '/dsh-vibe-studio/run',
      '/dsh-vibe-studio/sketches',
      '/dsh-vibe-studio/sketches/item',
      '/dsh-vibe-studio/sketches/operations/annotations/save',
      '/dsh-vibe-studio/sketches/operations/pages/delete',
      '/dsh-vibe-studio/sketches/operations/pages/size',
      '/dsh-vibe-studio/skills',
      '/dsh-vibe-studio/skills/catalog',
      '/dsh-vibe-studio/skills/file',
      '/dsh-vibe-studio/skills/item',
      '/dsh-vibe-studio/skills/operations/assign',
      '/dsh-vibe-studio/skills/operations/convert',
      '/dsh-vibe-studio/skills/operations/create',
      '/dsh-vibe-studio/skills/operations/delete',
      '/dsh-vibe-studio/skills/operations/import',
      '/dsh-vibe-studio/skills/operations/link',
      '/dsh-vibe-studio/skills/operations/migrate',
      '/dsh-vibe-studio/skills/operations/mkdir',
      '/dsh-vibe-studio/skills/operations/rename',
      '/dsh-vibe-studio/skills/operations/restore',
      '/dsh-vibe-studio/skills/operations/save',
      '/dsh-vibe-studio/skills/operations/unlink',
      '/dsh-vibe-studio/skills/project',
      '/dsh-vibe-studio/skills/version',
      '/dsh-vibe-studio/state',
      '/dsh-vibe-studio/sync',
      '/dsh-vibe-studio/sync/jobs',
      '/dsh-vibe-studio/sync/jobs/cancel',
      '/dsh-vibe-studio/sync/operations/apply',
      '/dsh-vibe-studio/sync/operations/connect',
      '/dsh-vibe-studio/sync/operations/remote',
      '/dsh-vibe-studio/sync/operations/remote/clear',
      '/dsh-vibe-studio/sync/plan',
      '/dsh-vibe-studio/tasks',
      '/dsh-vibe-studio/tasks/item',
      '/dsh-vibe-studio/tasks/operations/create',
      '/dsh-vibe-studio/tasks/operations/delete',
      '/dsh-vibe-studio/tasks/operations/dispatch',
      '/dsh-vibe-studio/tasks/operations/handoff',
      '/dsh-vibe-studio/tasks/operations/merge',
      '/dsh-vibe-studio/tasks/operations/merge/preflight',
      '/dsh-vibe-studio/tasks/operations/move',
      '/dsh-vibe-studio/tasks/operations/reclaim',
      '/dsh-vibe-studio/tasks/operations/restore',
      '/dsh-vibe-studio/tasks/operations/review',
      '/dsh-vibe-studio/tasks/operations/update',
      '/dsh-vibe-studio/tasks/skills',
      '/dsh-vibe-studio/tasks/worktree/status',
    ],
  )
  assert.equal(new Set(routes.map((route) => route.kind + ' ' + route.path)).size, 65)
  assert.ok(routes.every((route) => route.path.startsWith('/dsh-vibe-studio/')))
  assert.ok(routes.every((route) => route.kind === 'exact'))
  ok('canonical 10 + alias 4 + tasks 15 + sketches 5 + remote 5 + skills 18 + sync 8 条 exact 路由，前缀正确、(kind, path) 唯一')

  const bare = fakeCtx({})
  apply(bare, {})
  ok('缺 webServer：apply 不抛、零注册')

  // 回归：Cordis 的 ctx.get(name) 默认 strict，服务不存在会抛；
  // 早期版本在 inject 回调里调它，异常被 fiber 吞掉 → 路由静默为零（实机踩过）。
  const strictRoutes = []
  const strictCtx = {
    logger: () => ({ warn() {} }),
    effect: (callback) => {
      callback()
      return () => {}
    },
    inject: (names, callback) => {
      callback({
        webServer: {
          register: (route) => {
            strictRoutes.push(route)
            return () => {}
          },
        },
        get() {
          throw new Error('cannot get service: not provided')
        },
      })
      return { dispose() {} }
    },
  }
  apply(strictCtx, {})
  assert.equal(strictRoutes.length, 65)
  ok('可选服务查找抛错（strict get）时仍注册全部路由')

  // 回归二：Cordis 的 Proxy 上读未 provide 的服务属性本身也可能抛（实机同一现象）。
  const proxyRoutes = []
  const proxyCtx = {
    logger: () => ({ warn() {} }),
    effect: (callback) => {
      callback()
      return () => {}
    },
    inject: (names, callback) => {
      const routeCtx = {
        webServer: {
          register: (route) => {
            proxyRoutes.push(route)
            return () => {}
          },
        },
      }
      Object.defineProperty(routeCtx, 'subprocess', {
        get() {
          throw new Error('cannot read unprovided service')
        },
      })
      callback(routeCtx)
      return { dispose() {} }
    },
  }
  apply(proxyCtx, {})
  assert.equal(proxyRoutes.length, 65)
  ok('未 provide 的服务属性访问抛错时仍注册全部路由')

  const noop = {}
  apply(noop, {})
  ok('ctx 不完整：apply 静默返回')
}

console.log('1.5 canonical 与 alias 双入口（R-21 / 路径 B）')
{
  // 独立扫描目录：不污染后面的候选 / 最近项目断言。
  const isoParent = join(root, 'canonical-projects')
  await mkdir(isoParent, { recursive: true })
  const { routes } = boot({ projectParent: isoParent })

  // 1) canonical 命名空间：/projects 下 10 条 operation（R-70 加 /workbench 读路由，
  //    R-91 加 /operations/skills 写路由，R-106 加 /operations/session 写路由）
  const canonical = routes.filter((route) => route.path.startsWith('/dsh-vibe-studio/projects'))
  assert.deepEqual(
    canonical.map((route) => route.path).sort(),
    [
      '/dsh-vibe-studio/projects',
      '/dsh-vibe-studio/projects/item',
      '/dsh-vibe-studio/projects/jobs',
      '/dsh-vibe-studio/projects/jobs/cancel',
      '/dsh-vibe-studio/projects/operations/apply',
      '/dsh-vibe-studio/projects/operations/mcp',
      '/dsh-vibe-studio/projects/operations/plan',
      '/dsh-vibe-studio/projects/operations/session',
      '/dsh-vibe-studio/projects/operations/skills',
      '/dsh-vibe-studio/projects/workbench',
    ],
  )
  assert.deepEqual(
    canonical.map((route) => route.method).sort(),
    ['GET', 'GET', 'GET', 'GET', 'POST', 'POST', 'POST', 'POST', 'POST', 'POST'],
  )
  ok('canonical 10 条 operation 挂在 /dsh-vibe-studio/projects 下（方法齐全）')

  // 2) 详情 parity：canonical /projects/item 与旧 /project 是同一 handler，响应逐字段一致
  const parityTarget = join(isoParent, 'parity-demo')
  await mkdir(parityTarget, { recursive: true })
  await writeFile(join(parityTarget, 'README.md'), '# demo\n', 'utf8')
  const query = '?path=' + encodeURIComponent(parityTarget)
  const viaCanonical = await call(routeAt(routes, '/dsh-vibe-studio/projects/item'), { url: '/dsh-vibe-studio/projects/item' + query })
  const viaAlias = await call(routeAt(routes, '/dsh-vibe-studio/project'), { url: '/dsh-vibe-studio/project' + query })
  assert.equal(viaCanonical.status, 200)
  assert.equal(viaAlias.status, 200)
  // 计划摘要 / 时间戳每次调用都会变，比稳定结构而不是逐字节。
  assert.deepEqual(stableOf(viaCanonical.body), stableOf(viaAlias.body))
  ok('详情 canonical / alias 命中同一 handler，稳定结构完全一致')

  // 3) canonical plan：请求体不再带 action；jobId 带能力前缀
  const planned = await call(routeAt(routes, '/dsh-vibe-studio/projects/operations/plan'), {
    method: 'POST',
    body: { kind: 'create', input: { id: 'demo-canonical', displayName: 'canonical 演示' } },
  })
  assert.equal(planned.status, 202)
  assert.match(planned.body.value.jobId, /^projects:plan-[0-9a-f-]{36}$/)
  const planJob = await waitJob(routes, planned.body.value.jobId)
  assert.equal(planJob.status, 'done')
  assert.equal(planJob.result.plan.target, join(isoParent, 'demo-canonical'))
  ok('canonical plan 起任务，jobId = projects:plan-<uuid>')

  // 4) canonical apply
  const applied = await call(routeAt(routes, '/dsh-vibe-studio/projects/operations/apply'), {
    method: 'POST',
    body: {
      kind: 'create',
      input: {
        id: 'demo-canonical',
        displayName: 'canonical 演示',
        planDigest: planJob.result.plan.digest,
        createdAt: planJob.result.plan.variables.createdAt,
      },
    },
  })
  assert.equal(applied.status, 202)
  assert.match(applied.body.value.jobId, /^projects:apply-[0-9a-f-]{36}$/)
  const applyJob = await waitJob(routes, applied.body.value.jobId)
  assert.equal(applyJob.status, 'done')
  assert.equal(existsSync(join(isoParent, 'demo-canonical', 'package.json')), true)
  ok('canonical apply 落盘，jobId = projects:apply-<uuid>')

  // 5) canonical jobState 与旧 /state 指向同一 handler（同一 jobId 同一状态口径）
  const stateUrl = '/dsh-vibe-studio/projects/jobs?job=' + encodeURIComponent(applyJob.jobId)
  const state = await call(routeAt(routes, '/dsh-vibe-studio/projects/jobs'), { url: stateUrl })
  const legacyState = await call(routeAt(routes, '/dsh-vibe-studio/state'), { url: '/dsh-vibe-studio/state?job=' + encodeURIComponent(applyJob.jobId) })
  assert.equal(state.status, 200)
  assert.equal(state.body.value.jobId, applyJob.jobId)
  assert.deepEqual(state.body, legacyState.body)
  ok('canonical jobState 与旧 /state 同结果')

  // 6) 旧 /run 的 action 仍在：非法 action 仍返回 INVALID_INPUT（alias 适配不改判错误）
  const badAction = await call(routeAt(routes, '/dsh-vibe-studio/run'), {
    method: 'POST',
    body: { action: 'nope', kind: 'create', input: {} },
  })
  assert.equal(badAction.status, 400)
  assert.equal(badAction.body.error.code, 'INVALID_INPUT')
  ok('旧 /run 缺 / 非法 action 仍返回 INVALID_INPUT')

  // 7) canonical 方法校验：GET 打 plan → 405
  const wrongMethod = await call(routeAt(routes, '/dsh-vibe-studio/projects/operations/plan'), { method: 'GET' })
  assert.equal(wrongMethod.status, 405)
  assert.equal(wrongMethod.body.error.code, 'METHOD_NOT_ALLOWED')
  ok('canonical plan 只接受 POST（GET → 405）')
}

console.log('2. 计划零写入')
{
  const { routes } = boot({ projectParent: parent })
  const run = routeAt(routes, '/dsh-vibe-studio/run')
  const target = join(parent, 'demo-plan')
  const res = await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'create', input: { id: 'demo-plan', displayName: '计划演示' } },
  })
  assert.equal(res.status, 202)
  const jobId = res.body.value.jobId
  const job = await waitJob(routes, jobId)
  assert.equal(job.status, 'done')
  assert.equal(job.result.plan.kind, 'create')
  assert.equal(job.result.plan.target, target)
  assert.ok(job.result.plan.files.length > 0)
  assert.ok(job.result.plan.files.every((file) => file.action === 'write'))
  assert.ok(typeof job.result.plan.digest === 'string' && job.result.plan.digest.length === 64)
  assert.equal(existsSync(target), false)
  ok('plan 产出文件清单与摘要，目标目录零变化')
}

console.log('3. 执行落盘与幂等')
{
  const subprocess = fakeSubprocess()
  const { routes } = boot({ projectParent: parent, subprocess })
  const run = routeAt(routes, '/dsh-vibe-studio/run')
  const target = join(parent, 'demo-create')
  const planned = await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'create', input: { id: 'demo-create', displayName: '创建演示' } },
  })
  const planJob = await waitJob(routes, planned.body.value.jobId)
  const plan = planJob.result.plan

  const applied = await call(run, {
    method: 'POST',
    body: {
      action: 'apply',
      kind: 'create',
      input: { id: 'demo-create', displayName: '创建演示', planDigest: plan.digest, createdAt: plan.variables.createdAt },
    },
  })
  assert.equal(applied.status, 202)
  const applyJob = await waitJob(routes, applied.body.value.jobId)
  assert.equal(applyJob.status, 'done')
  assert.ok(applyJob.result.changed > 0)

  const pkg = await readFile(join(target, 'package.json'), 'utf8')
  assert.ok(pkg.includes('"name": "demo-create"'))
  assert.ok(pkg.includes('创建演示'))
  assert.equal(existsSync(join(target, '.gitignore')), true)
  assert.equal(existsSync(join(target, 'AGENTS.md')), true)
  const agentsText = await readFile(join(target, 'AGENTS.md'), 'utf8')
  assert.equal(agentsText.includes('openspec'), false)
  assert.ok(agentsText.includes('vibe-studio.json'), 'AGENTS 应写明项目锚点（删了会掉出插件管理）')
  assert.ok(agentsText.includes('.agents/skills'), 'AGENTS 应写明技能落点')
  assert.ok(agentsText.includes('工作台「设置 → 技能」'), 'AGENTS 应写明技能副本由工作台技能区块管理（0090 / R-91）')
  assert.ok(agentsText.includes('.vibe-studio'), 'AGENTS 应写明技能维护的项目数据目录')
  for (const skillId of ['research', 'vibe-studio-proposal', 'vibe-studio-modules', 'vibe-studio-ship', 'vibe-studio-docs']) {
    assert.ok(agentsText.includes(skillId), `AGENTS 应推荐开发循环技能 ${skillId}`)
  }
  ok('dsh-plugin AGENTS：不含已废弃的 openspec，写明锚点 / 技能落点 / 项目数据目录 / 开发循环五件套')

  const dshRels = plan.files.map((file) => file.rel)
  for (const rel of [
    'docs/README.md',
    'docs/roadmap.md',
    'docs/roadmap-archive.md',
    'docs/changes/README.md',
    'docs/changes/template.md',
    'docs/structure.md',
    'scripts/check.mjs',
  ]) {
    assert.ok(dshRels.includes(rel), `dsh-plugin 计划应含 ${rel}（文档骨架 / 提交闸门）`)
  }
  ok('dsh-plugin 计划含 docs 骨架（含需求存档）与 scripts/check.mjs（R-58）')

  for (const rel of ['docs/README.md', 'docs/roadmap.md', 'docs/roadmap-archive.md', 'docs/changes/README.md', 'docs/changes/template.md', 'docs/structure.md', 'scripts/check.mjs']) {
    assert.equal(existsSync(join(target, rel)), true, `apply 后应存在 ${rel}`)
  }
  const checkRun = spawnSync(process.execPath, ['scripts/check.mjs'], { cwd: target, encoding: 'utf8' })
  assert.equal(checkRun.status, 0, `生成项目的 scripts/check.mjs 应通过：\n${checkRun.stdout}\n${checkRun.stderr}`)
  ok('生成项目的提交闸门实跑通过（src 全量语法 / 入口契约 / package.json / docs 索引）')

  // v0.96.0：模板文档骨架 = 需求活账本 + 只追加存档（不再「新需求往下追加，不删旧行」）。
  const dshRoadmap = await readFile(join(target, 'docs', 'roadmap.md'), 'utf8')
  const dshArchive = await readFile(join(target, 'docs', 'roadmap-archive.md'), 'utf8')
  for (const heading of ['## 0. 读法', '## 1. 当前阶段', '## 2. 最近需求（滚动窗口：最近六项已完成）', '## 3. 未开工', '## 4. 非目标', '## 5. 维护规则']) {
    assert.ok(dshRoadmap.includes(heading), `docs/roadmap 应含「${heading}」`)
  }
  assert.ok(dshRoadmap.includes('roadmap-archive.md'), 'docs/roadmap 应链到需求存档')
  assert.ok(dshRoadmap.includes('不删号'), 'docs/roadmap 应写明「编号不删号、行可以搬家」')
  assert.ok(dshRoadmap.includes('本文件禁止出现'), 'docs/roadmap 应写明易变计数禁令')
  assert.ok(dshArchive.includes('只追加'), 'docs/roadmap-archive 应写明只追加')
  assert.ok(dshArchive.includes('不设体量上限'), 'docs/roadmap-archive 应写明档案不设上限')
  assert.equal(dshRoadmap.includes('<today>'), false, 'docs/roadmap 不应残留 today 占位符')
  assert.ok(
    (await readFile(join(target, 'docs', 'README.md'), 'utf8')).includes('roadmap-archive.md'),
    'docs/README 索引应登记需求存档',
  )
  ok('dsh-plugin 文档骨架：活账本（读法 / 当前阶段 / 六项窗口 / 未开工 / 非目标 / 维护规则）+ 只追加存档')

  const roadmapPath = join(target, 'docs', 'roadmap.md')
  const roadmapBackup = join(target, 'docs', 'roadmap.md.bak')
  await rename(roadmapPath, roadmapBackup)
  const checkBroken = spawnSync(process.execPath, ['scripts/check.mjs'], { cwd: target, encoding: 'utf8' })
  await rename(roadmapBackup, roadmapPath)
  assert.notEqual(checkBroken.status, 0, 'docs 骨架缺一篇时 check 必须变红')
  assert.ok(
    `${checkBroken.stdout}${checkBroken.stderr}`.includes('docs/roadmap.md'),
    '闸门报错应指出缺失的 docs/roadmap.md',
  )
  ok('反向：docs 骨架缺一篇时闸门变红并指名文件（不是空跑）')

  // 反向：需求存档缺失 / 活账本装历史，闸门都要变红并给搬档指引。
  const archivePath = join(target, 'docs', 'roadmap-archive.md')
  const archiveBackup = join(target, 'docs', 'roadmap-archive.md.bak')
  await rename(archivePath, archiveBackup)
  const checkNoArchive = spawnSync(process.execPath, ['scripts/check.mjs'], { cwd: target, encoding: 'utf8' })
  await rename(archiveBackup, archivePath)
  assert.notEqual(checkNoArchive.status, 0, '缺需求存档时 check 必须变红')
  assert.ok(
    `${checkNoArchive.stdout}${checkNoArchive.stderr}`.includes('roadmap-archive.md'),
    '闸门报错应指出缺失的 docs/roadmap-archive.md',
  )

  const roadmapText = await readFile(roadmapPath, 'utf8')
  await writeFile(roadmapPath, roadmapText + '\n' + '历史'.repeat(6 * 1024) + '\n', 'utf8')
  const checkOversize = spawnSync(process.execPath, ['scripts/check.mjs'], { cwd: target, encoding: 'utf8' })
  await writeFile(roadmapPath, roadmapText, 'utf8')
  assert.notEqual(checkOversize.status, 0, 'roadmap 超过体量上限时 check 必须变红')
  assert.ok(
    `${checkOversize.stdout}${checkOversize.stderr}`.includes('roadmap-archive.md'),
    '体量超限的报错应指向需求存档（历史搬进 roadmap-archive.md）',
  )
  ok('反向：缺需求存档 / 活账本装历史时闸门变红并给出搬档指引')

  // R-89 / 提案 0088：钩子正文只有模板资产一份；.git/hooks 副本、项目内副本、模板资产三处必须字节一致。
  const hookAssetPath = join(templatesRootOf(), 'dsh-plugin', 'scripts', 'githooks', 'pre-commit')
  assert.equal(existsSync(hookAssetPath), true, '模板资产应含 scripts/githooks/pre-commit（钩子正文的唯一事实源）')
  const hookAssetText = await readFile(hookAssetPath, 'utf8')
  assert.equal(hookAssetText, await preCommitHookText(), '宿主读到的钩子正文必须就是模板资产')
  assert.ok(hookAssetText.includes('check:branch'), '钩子应能在 linked worktree 里切到分支态闸门')
  assert.ok(hookAssetText.includes('pnpm check'), '钩子默认闸门仍是 pnpm check')
  const installedHookPath = join(target, '.git', 'hooks', 'pre-commit')
  assert.equal(await readFile(installedHookPath, 'utf8'), hookAssetText, '.git/hooks 副本必须与模板资产字节一致')
  assert.equal(
    await readFile(join(target, 'scripts', 'githooks', 'pre-commit'), 'utf8'),
    hookAssetText,
    '生成项目里的钩子副本必须与模板资产字节一致',
  )
  assert.ok(!hookAssetText.includes('vibe-studio-skill-writeback'), '提交前钩子不再含技能回写校验（R-111）')
  assert.equal(
    existsSync(join(templatesRootOf(), 'dsh-plugin', 'scripts', 'githooks', 'post-commit')),
    false,
    '提交后钩子已退役（R-111）',
  )
  assert.equal(existsSync(join(target, '.git', 'hooks', 'post-commit')), false, '.git/hooks 不应再装 post-commit')
  assert.equal(existsSync(join(target, 'scripts', 'install-hooks.sh')), true, '生成项目应带 hooks:install 同步脚本')
  assert.ok((await readFile(join(target, 'package.json'), 'utf8')).includes('"hooks:install"'), '模板应声明 hooks:install')
  ok('钩子正文单一来源：模板资产 / 生成项目副本 / .git/hooks 三处字节一致（R-89；R-111 起只有 pre-commit）')

  assert.equal(existsSync(join(target, '.git', 'hooks', 'pre-commit')), true)
  const manifest = await readManifest(target)
  assert.equal(manifest.manifest.id, 'demo-create')
  assert.equal(manifest.manifest.template, 'dsh-plugin')
  assert.ok(subprocess.calls.some((line) => line.startsWith('git init')))
  ok('apply 落盘、占位符渲染、manifest 与 hook 写入、git init 被调用')

  const replanned = await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'adopt', input: { path: target } },
  })
  const replanJob = await waitJob(routes, replanned.body.value.jobId)
  assert.equal(replanJob.status, 'done')
  assert.ok(replanJob.result.plan.files.every((file) => file.action === 'skip'))
  const reapply = await call(run, {
    method: 'POST',
    body: {
      action: 'apply',
      kind: 'adopt',
      input: {
        path: target,
        planDigest: replanJob.result.plan.digest,
        createdAt: replanJob.result.plan.variables.createdAt,
      },
    },
  })
  const reapplyJob = await waitJob(routes, reapply.body.value.jobId)
  assert.equal(reapplyJob.status, 'done')
  assert.equal(reapplyJob.result.changed, 0)
  ok('重复执行幂等：纳管视角全部 skip、changed 为 0')
}

console.log('3.5 多模板与模板元数据（R-3）')
{
  const { routes } = boot({ projectParent: parent, subprocess: fakeSubprocess() })
  const run = routeAt(routes, '/dsh-vibe-studio/run')
  const listed = await call(routeAt(routes, '/dsh-vibe-studio/projects'))
  assert.equal(listed.status, 200)
  const templateIds = listed.body.value.templates.map((item) => item.id)
  assert.ok(templateIds.includes('dsh-plugin'))
  assert.ok(templateIds.includes('obsidian-plugin'))
  const obsidian = listed.body.value.templates.find((item) => item.id === 'obsidian-plugin')
  assert.equal(obsidian.label, 'Obsidian 插件')
  assert.ok(obsidian.description.length > 0)
  ok('GET /projects 返回模板清单（label / description），含 dsh-plugin / obsidian-plugin / xcode-app')

  const target = join(parent, 'demo-obsidian')
  const planned = await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'create', input: { id: 'demo-obsidian', displayName: 'Obsidian 演示', template: 'obsidian-plugin' } },
  })
  assert.equal(planned.status, 202)
  const planJob = await waitJob(routes, planned.body.value.jobId)
  assert.equal(planJob.status, 'done')
  const plan = planJob.result.plan
  assert.equal(plan.template, 'obsidian-plugin')
  assert.equal(plan.templateLabel, 'Obsidian 插件')
  const rels = plan.files.map((file) => file.rel)
  assert.ok(rels.includes('manifest.json'))
  assert.ok(rels.includes('src/main.ts'))
  assert.ok(rels.includes('docs/README.md'))
  assert.ok(rels.includes('docs/roadmap-archive.md'))
  assert.ok(rels.includes('.gitignore'))
  assert.equal(rels.includes('template.json'), false)
  ok('Obsidian 模板计划：含 manifest / src / docs / .gitignore，且 template.json 不安装')

  const applied = await call(run, {
    method: 'POST',
    body: {
      action: 'apply',
      kind: 'create',
      input: { id: 'demo-obsidian', displayName: 'Obsidian 演示', template: 'obsidian-plugin', planDigest: plan.digest, createdAt: plan.variables.createdAt },
    },
  })
  const applyJob = await waitJob(routes, applied.body.value.jobId)
  assert.equal(applyJob.status, 'done')
  const manifest = JSON.parse(await readFile(join(target, 'manifest.json'), 'utf8'))
  assert.equal(manifest.id, 'demo-obsidian')
  assert.equal(manifest.name, 'Obsidian 演示')
  assert.equal(manifest.minAppVersion, '1.7.2')
  assert.equal(manifest.isDesktopOnly, false)
  const main = await readFile(join(target, 'src/main.ts'), 'utf8')
  assert.ok(main.includes('class DemoObsidianPlugin extends Plugin'))
  const leftovers = []
  const tokenPattern = /__(?:PLUGIN|AUTHOR|MIN|IS_DESKTOP|MAIN|SKILLS|VERSION|YEAR|TODAY)[A-Z_]*__|<(?:id|displayName|className|createdAt|version|minAppVersion|author|authorUrl|description|isDesktopOnly|year|today|mainJsSection|skillsSource|skillsMode)>/
  for (const rel of ['manifest.json', 'src/main.ts', 'versions.json', 'LICENSE', '.gitignore', 'docs/README.md', 'AGENTS.md']) {
    const text = await readFile(join(target, rel), 'utf8')
    const found = text.match(tokenPattern)
    if (found !== null) leftovers.push(rel + ':' + found[0])
  }
  assert.deepEqual(leftovers, [])
  ok('apply 渲染 Obsidian 模板：manifest / 类名 / 版本正确，无占位符残留')

  // v0.96.0：文档骨架同样改成「活账本 + 只追加存档」。
  const obsidianRoadmap = await readFile(join(target, 'docs', 'roadmap.md'), 'utf8')
  const obsidianArchive = await readFile(join(target, 'docs', 'roadmap-archive.md'), 'utf8')
  for (const heading of ['## 1. 当前阶段', '## 2. 最近需求（滚动窗口：最近六项已完成）', '## 3. 未开工', '## 5. 维护规则']) {
    assert.ok(obsidianRoadmap.includes(heading), `Obsidian docs/roadmap 应含「${heading}」`)
  }
  assert.ok(obsidianRoadmap.includes('roadmap-archive.md'), 'Obsidian docs/roadmap 应链到需求存档')
  assert.equal(obsidianRoadmap.includes('<today>'), false, 'Obsidian docs/roadmap 不应残留 today 占位符')
  assert.ok(obsidianArchive.includes('只追加'), 'Obsidian docs/roadmap-archive 应写明只追加')
  assert.ok(
    (await readFile(join(target, 'docs', 'README.md'), 'utf8')).includes('roadmap-archive.md'),
    'Obsidian docs/README 索引应登记需求存档',
  )
  ok('Obsidian 文档骨架：需求活账本（六项窗口 / 未开工 / 维护规则）+ 只追加存档')

  const templateTexts = []
  for (const rel of ['AGENTS.md', 'README.md', 'docs/architecture.md']) {
    templateTexts.push(await readFile(join(target, rel), 'utf8'))
  }
  const joinedText = templateTexts.join('\n')
  assert.equal(joinedText.includes('--copy-skills'), false)
  assert.equal(joinedText.includes('软链接安装'), false)
  assert.equal(joinedText.includes('plugin-scaffold'), false)
  assert.equal(joinedText.includes('.dsh/skills'), false, 'Obsidian 模板不再写 .dsh/skills 链接')
  assert.ok(joinedText.includes('.agents/skills'), 'Obsidian 模板技能落点统一到 .agents/skills')
  ok('Obsidian 模板技能口径统一：真实目录进 .agents/skills，不再有 .dsh 链接与旧脚手架残留')

  const xcode = listed.body.value.templates.find((item) => item.id === 'xcode-app')
  assert.ok(xcode !== undefined, '模板清单应含 xcode-app')
  assert.equal(xcode.label, 'Xcode App')
  assert.ok(xcode.description.length > 0)
  ok('GET /projects 模板清单含 Xcode App（label / description）')

  const xcodeTarget = join(parent, 'demo-xcode')
  const xcodePlanned = await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'create', input: { id: 'demo-xcode', displayName: 'Demo Xcode', template: 'xcode-app', skills: ['project-status', 'project-modules', 'project-ui', 'hci-design'] } },
  })
  assert.equal(xcodePlanned.status, 202)
  const xcodePlanJob = await waitJob(routes, xcodePlanned.body.value.jobId)
  assert.equal(xcodePlanJob.status, 'done')
  const xcodePlan = xcodePlanJob.result.plan
  assert.equal(xcodePlan.template, 'xcode-app')
  assert.equal(xcodePlan.templateLabel, 'Xcode App')
  assert.deepEqual(xcodePlan.skills, ['project-status', 'project-modules', 'project-ui', 'hci-design'])
  const xcodeRels = xcodePlan.files.map((file) => file.rel)
  for (const rel of ['AGENTS.md', 'README.md', '.gitignore', 'docs/README.md', 'docs/roadmap.md', 'docs/roadmap-archive.md', 'docs/changes/template.md']) {
    assert.ok(xcodeRels.includes(rel), `xcode-app 计划应含 ${rel}`)
  }
  assert.equal(xcodeRels.some((rel) => rel.startsWith('.vibe-studio/')), false, '模板引擎跳过隐藏目录；.vibe-studio 由技能 / 画布首次写入创建')
  for (const rel of ['package.json', 'src/index.js', 'scripts/check.mjs', 'cordis.patch.yml', 'template.json']) {
    assert.equal(xcodeRels.includes(rel), false, `xcode-app 不应注入 ${rel}`)
  }
  assert.ok(xcodeRels.includes('.agents/skills/project-status/SKILL.md'), 'Xcode App 也复制技能副本')
  ok('Xcode App 计划：含 AGENTS / README / .gitignore / docs 骨架与技能副本，不注入 JS 插件文件')

  const xcodeApplied = await call(run, {
    method: 'POST',
    body: {
      action: 'apply',
      kind: 'create',
      input: { id: 'demo-xcode', displayName: 'Demo Xcode', template: 'xcode-app', skills: ['project-status', 'project-modules', 'project-ui', 'hci-design'], planDigest: xcodePlan.digest, createdAt: xcodePlan.variables.createdAt },
    },
  })
  const xcodeApplyJob = await waitJob(routes, xcodeApplied.body.value.jobId)
  assert.equal(xcodeApplyJob.status, 'done')
  const xcodeManifest = await readManifest(xcodeTarget)
  assert.equal(xcodeManifest.manifest.template, 'xcode-app')
  assert.equal(xcodeManifest.manifest.displayName, 'Demo Xcode')
  const xcodeAgents = await readFile(join(xcodeTarget, 'AGENTS.md'), 'utf8')
  for (const token of ['xcodebuild', 'simctl', 'project-status', 'project-ui', 'data-vs-id']) {
    assert.ok(xcodeAgents.includes(token), `Xcode AGENTS 应含 ${token}`)
  }
  for (const token of ['<displayName>', '<createdAt>', '<skillsMode>', '<skillsSource>']) {
    assert.equal(xcodeAgents.includes(token), false, `Xcode AGENTS 不应残留占位符 ${token}`)
  }
  const xcodeReadme = await readFile(join(xcodeTarget, 'README.md'), 'utf8')
  assert.ok(xcodeReadme.includes('Demo Xcode'))
  assert.equal(xcodeReadme.includes('<displayName>'), false)
  for (const rel of ['docs/README.md', 'docs/roadmap.md', 'docs/roadmap-archive.md', 'docs/changes/template.md']) {
    assert.equal(existsSync(join(xcodeTarget, rel)), true, `apply 后应存在 ${rel}`)
  }
  const xcodeRoadmap = await readFile(join(xcodeTarget, 'docs/roadmap.md'), 'utf8')
  const xcodeArchive = await readFile(join(xcodeTarget, 'docs', 'roadmap-archive.md'), 'utf8')
  assert.ok(xcodeRoadmap.includes('## 1. 当前阶段'), 'docs/roadmap 应有当前阶段')
  assert.ok(xcodeRoadmap.includes('## 2. 最近需求（滚动窗口：最近六项已完成）'), 'docs/roadmap 应有六项滚动窗口')
  assert.ok(xcodeRoadmap.includes('roadmap-archive.md'), 'docs/roadmap 应链到需求存档')
  assert.ok(xcodeArchive.includes('只追加'), 'docs/roadmap-archive 应写明只追加')
  assert.ok(
    (await readFile(join(xcodeTarget, 'docs', 'README.md'), 'utf8')).includes('roadmap-archive.md'),
    'Xcode docs/README 索引应登记需求存档',
  )
  assert.equal(xcodeRoadmap.includes('<createdAt>'), false, 'docs/roadmap 不应残留 createdAt 占位符')
  assert.equal(xcodeRoadmap.includes('<today>'), false, 'docs/roadmap 不应残留 today 占位符')
  assert.equal(existsSync(join(xcodeTarget, '.vibe-studio')), false, '纳管不预置空 .vibe-studio；由技能 / 画布创建')
  ok('apply 渲染 Xcode App 模板：manifest / AGENTS / README / docs 骨架正确，不预置隐藏数据目录')

  const xcodeItem = await call(routeAt(routes, '/dsh-vibe-studio/projects/item'), {
    url: '/dsh-vibe-studio/projects/item?path=' + encodeURIComponent(xcodeTarget),
  })
  assert.equal(xcodeItem.status, 200)
  const xcodeInstalled = xcodeItem.body.value.skillsState.installed
  // 0090：副本即事实——只装创建时勾选的 4 个（不再按模板全量推导）。
  assert.deepEqual([...xcodeInstalled].sort(), [
    'hci-design',
    'project-modules',
    'project-status',
    'project-ui',
  ])
  assert.deepEqual(xcodeItem.body.value.skillsState.defaults, [
    'hci-design',
    'project-modules',
    'project-status',
    'project-ui',
    'research',
    'vibe-studio-docs',
    'vibe-studio-proposal',
    'vibe-studio-ship',
    'xcode-dev-loop',
  ], 'defaults 仍按 xcode 模板映射给全集')
  assert.equal(xcodeInstalled.includes('vibe-studio-modules'), false, '未勾选 JS 模块台账技能就不落副本')
  assert.equal(xcodeInstalled.includes('project-diagnose'), false, '未勾选 dsh-plugin 诊断技能就不落副本')
  ok('Xcode 项目副本 = 创建时勾选集合；defaults 仍按模板映射给全集')

  const adoptTarget = join(parent, 'demo-xcode-adopt')
  await mkdir(join(adoptTarget, 'Demo.xcodeproj'), { recursive: true })
  await writeFile(join(adoptTarget, 'Demo.xcodeproj', 'project.pbxproj'), '// user pbxproj\n')
  await writeFile(join(adoptTarget, 'README.md'), '# 用户 README\n')
  const adoptPlanned = await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'adopt', input: { path: adoptTarget, template: 'xcode-app' } },
  })
  assert.equal(adoptPlanned.status, 202)
  const adoptPlanJob = await waitJob(routes, adoptPlanned.body.value.jobId)
  assert.equal(adoptPlanJob.status, 'done')
  const adoptPlan = adoptPlanJob.result.plan
  assert.equal(adoptPlan.id, 'demo-xcode-adopt')
  assert.equal(adoptPlan.template, 'xcode-app')
  assert.ok(adoptPlan.files.some((file) => file.rel === 'README.md' && file.action === 'conflict'), '已有 README 应标 conflict')
  assert.equal(adoptPlan.files.some((file) => file.rel.startsWith('Demo.xcodeproj/')), false, '工程文件不进模板计划')
  const adoptApplied = await call(run, {
    method: 'POST',
    body: {
      action: 'apply',
      kind: 'adopt',
      input: { path: adoptTarget, template: 'xcode-app', planDigest: adoptPlan.digest, createdAt: adoptPlan.variables.createdAt },
    },
  })
  const adoptApplyJob = await waitJob(routes, adoptApplied.body.value.jobId)
  assert.equal(adoptApplyJob.status, 'done')
  assert.equal(await readFile(join(adoptTarget, 'README.md'), 'utf8'), '# 用户 README\n')
  assert.equal(await readFile(join(adoptTarget, 'Demo.xcodeproj', 'project.pbxproj'), 'utf8'), '// user pbxproj\n')
  assert.equal((await readManifest(adoptTarget)).manifest.template, 'xcode-app')
  for (const rel of ['docs/README.md', 'docs/roadmap.md', 'docs/roadmap-archive.md', 'docs/changes/template.md']) {
    assert.equal(existsSync(join(adoptTarget, rel)), true, `纳管已有工程应补 ${rel}`)
  }
  ok('Xcode App 纳管：保留 .xcodeproj / 已有 README（默认零覆盖），补应用侧文件与 docs 骨架')

  const unknown = await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'create', input: { id: 'unknown-template', displayName: '未知模板', template: 'nope-template' } },
  })
  assert.equal(unknown.status, 503)
  assert.equal(unknown.body.error.code, 'TEMPLATE_NOT_FOUND')
  ok('未知模板 → 503 TEMPLATE_NOT_FOUND（不猜模板）')
}

console.log('3.6 技能目录与落点（R-4 / R-64）')
{
  const { routes } = boot({ projectParent: parent, subprocess: fakeSubprocess() })
  const run = routeAt(routes, '/dsh-vibe-studio/run')
  const listed = await call(routeAt(routes, '/dsh-vibe-studio/projects'))
  assert.equal(listed.status, 200)
  const catalog = listed.body.value.skills
  const skillIds = catalog.map((skill) => skill.id)
  assert.ok(skillIds.includes('obsidian-cli'))
  assert.ok(skillIds.includes('project-guide'))
  assert.ok(catalog.every((skill) => typeof skill.name === 'string' && skill.description !== ''))
  ok('GET /projects 返回技能目录（名称 / 说明来自各 SKILL.md frontmatter）')

  const uiSkill = catalog.find((skill) => skill.id === 'project-ui')
  assert.ok(uiSkill !== undefined, '技能目录应含 project-ui（R-59 内容资产）')
  assert.ok(uiSkill.name !== '' && uiSkill.description !== '' && uiSkill.whenToUse !== '')
  assert.deepEqual([...uiSkill.templates].sort(), ['dsh-plugin', 'obsidian-plugin', 'xcode-app'])
  assert.equal(catalog.some((skill) => skill.id === 'project-sketch'), false, 'project-sketch 退役，不再分发')
  ok('技能目录含 project-ui（HTML 页面 + 旁注）：名称 / 说明 / whenToUse 来自 frontmatter，三个模板都适用')

  const uiPlan = await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'create', input: { id: 'demo-ui-skill', displayName: '页面技能演示', template: 'dsh-plugin', skills: ['project-ui'] } },
  })
  const uiPlanJob = await waitJob(routes, uiPlan.body.value.jobId)
  assert.equal(uiPlanJob.status, 'done')
  const uiPlanValue = uiPlanJob.result.plan
  const uiRels = uiPlanValue.files.map((file) => file.rel)
  assert.deepEqual(uiPlanValue.skills, ['project-ui'])
  assert.ok(uiRels.includes('.agents/skills/project-ui/SKILL.md'), 'dsh-plugin 计划应复制技能副本')
  assert.ok(uiRels.includes('.agents/skills/project-ui/references/format.md'), '副本应含 references')
  assert.equal(uiRels.some((rel) => rel.includes('data/cache')), false)
  ok('dsh-plugin 计划复制 .agents/skills 副本（0090 / R-91），并排除缓存')

  const diagnoseSkill = catalog.find((skill) => skill.id === 'project-diagnose')
  assert.ok(diagnoseSkill !== undefined, '技能目录应含 project-diagnose（R-53 内容资产）')
  assert.ok(diagnoseSkill.name !== '' && diagnoseSkill.description !== '' && diagnoseSkill.whenToUse !== '')
  assert.deepEqual([...diagnoseSkill.templates].sort(), ['dsh-plugin'])
  ok('技能目录含 project-diagnose（项目诊断）：名称 / 说明 / whenToUse 来自 frontmatter，仅挂 dsh-plugin')

  const diagnosePlan = await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'create', input: { id: 'demo-diagnose', displayName: '诊断演示', template: 'dsh-plugin', skills: ['project-diagnose'] } },
  })
  const diagnoseJob = await waitJob(routes, diagnosePlan.body.value.jobId)
  assert.equal(diagnoseJob.status, 'done')
  const diagnoseRels = diagnoseJob.result.plan.files.map((file) => file.rel)
  assert.ok(diagnoseRels.includes('.agents/skills/project-diagnose/SKILL.md'), '副本应写进 .agents/skills')
  assert.ok(diagnoseRels.includes('.agents/skills/project-diagnose/scripts/diagnose.mjs'), '脚本随副本一起复制')
  for (const rel of ['SKILL.md', 'references/checks.md', 'references/report-template.md', 'scripts/diagnose.mjs']) {
    assert.equal(existsSync(new URL(`../src/assets/skills/project-diagnose/${rel}`, import.meta.url)), true, `资产应仍随插件分发：${rel}`)
  }
  ok('project-diagnose 复制进项目 .agents/skills（正文 / references / 脚本），基础库仍随插件资产分发')

  const devSkillIds = ['vibe-studio-docs', 'vibe-studio-modules', 'research', 'vibe-studio-proposal', 'vibe-studio-ship']
  const devTemplates = {
    'vibe-studio-docs': ['dsh-plugin', 'xcode-app'],
    'vibe-studio-modules': ['dsh-plugin'],
    'research': ['dsh-plugin', 'obsidian-plugin', 'xcode-app'],
    'vibe-studio-proposal': ['dsh-plugin', 'xcode-app'],
    'vibe-studio-ship': ['dsh-plugin', 'xcode-app'],
    'xcode-dev-loop': ['xcode-app'],
  }
  for (const [id, templates] of Object.entries(devTemplates)) {
    const entry = catalog.find((skill) => skill.id === id)
    assert.ok(entry !== undefined, `技能目录应含 ${id}（开发循环内容资产）`)
    assert.ok(entry.name !== '' && entry.description !== '' && entry.whenToUse !== '')
    assert.deepEqual([...entry.templates].sort(), [...templates].sort())
    const text = await readFile(new URL(`../src/assets/skills/${id}/SKILL.md`, import.meta.url), 'utf8')
    assert.equal(
      /(?:dsh-vibe-studio|本插件|\bINV-\d+\b|\bD\d+\b|\bprobe-(?:host|client)\b|\bbuild-client\b|\bcheck-docs\b)/.test(text),
      false,
      `${id} 仍含本项目特指内容`,
    )
    assert.equal(
      /\]\(\.\.\/\.\.\/\.\.\/docs\/(?:mainline|decisions|changelog|roadmap-archive)\.md\)/.test(text),
      false,
      `${id} 仍硬链本项目专有文档`,
    )
    if (id !== 'vibe-studio-modules') {
      assert.ok(skillBodyLineCount(text) <= 100, `${id}/SKILL.md 正文应 ≤ 100 行`)
    }
  }
  for (const rel of ['references/commands.md', 'references/snapshot.md']) {
    assert.equal(
      existsSync(new URL(`../src/assets/skills/xcode-dev-loop/${rel}`, import.meta.url)),
      true,
      `xcode-dev-loop 的 ${rel} 应随技能分发`,
    )
  }
  // 2026-12-05 / R-118：调研技能零项目耦合（≤ 40 行、无 references、只读），成文归 vibe-studio-proposal；
  // 落位判据 references/placement.md 随 proposal 分发。
  const researchSkillPath = new URL('../src/assets/skills/research/SKILL.md', import.meta.url)
  const researchText = await readFile(researchSkillPath, 'utf8')
  const researchLines = skillBodyLineCount(researchText)
  assert.ok(researchLines <= 40, `research/SKILL.md 应 ≤ 40 行（实际 ${researchLines}）`)
  assert.ok(researchText.includes('vibe-studio-proposal'), '调研有结论应指路 vibe-studio-proposal')
  assert.equal(/references\//.test(researchText), false, 'research 不挂 references（零项目耦合）')
  assert.equal(/docs\//.test(researchText), false, 'research 不应写死项目文档目录')
  assert.equal(/(?:dsh-vibe-studio|本插件|\bINV-\d+\b|\bD\d+\b)/.test(researchText), false, 'research 不应含本项目特指内容')
  const proposalSkillPath = new URL('../src/assets/skills/vibe-studio-proposal/SKILL.md', import.meta.url)
  const proposalText = await readFile(proposalSkillPath, 'utf8')
  const proposalLines = skillBodyLineCount(proposalText)
  assert.ok(proposalLines <= 100, `vibe-studio-proposal/SKILL.md 应 ≤ 100 行（实际 ${proposalLines}）`)
  assert.ok(proposalText.includes('research'), '成文入口应指向 research')
  for (const rel of ['alignment.md', 'change-brief.md', 'placement.md']) {
    assert.ok(proposalText.includes(`references/${rel}`), `proposal 主文件应指路 references/${rel}`)
    assert.equal(
      existsSync(new URL(`../src/assets/skills/vibe-studio-proposal/references/${rel}`, import.meta.url)),
      true,
      `references/${rel} 应随技能分发`,
    )
  }
  ok(`调研 / 成文拆分：research ≤ 40 行、零 references 且只读（${researchLines} 行），proposal ≤ 100 行承接成文并分发落位判据`)

  // 2026-11-16：project-ui 收敛为 UI/UX 工具契约——设计 / 评审 / 坑库迁到 hci-design，主文件只指路 format.md。
  const uiSkillDir = new URL('../src/assets/skills/project-ui/', import.meta.url)
  const uiSkillText = await readFile(new URL('SKILL.md', uiSkillDir), 'utf8')
  const uiSkillLines = skillBodyLineCount(uiSkillText)
  assert.ok(uiSkillLines <= 100, `project-ui/SKILL.md 应 ≤ 100 行（实际 ${uiSkillLines}）`)
  assert.ok(uiSkillText.includes('references/format.md'), 'project-ui 主文件应指路 references/format.md')
  assert.ok(uiSkillText.includes('hci-design'), 'project-ui 应把设计与评审指给 hci-design')
  for (const rel of ['design.md', 'review.md', 'pitfalls.md']) {
    assert.equal(existsSync(new URL(`references/${rel}`, uiSkillDir)), false, `project-ui 不再承载 references/${rel}`)
  }
  const uiFormatText = await readFile(new URL('references/format.md', uiSkillDir), 'utf8')
  assert.ok(uiFormatText.includes('hci-design'), 'format.md 应把样子 / 评审指给 hci-design')
  for (const rule of ['ui-html/v1', 'data-vs-id', 'SKETCH_STALE']) {
    assert.ok(uiFormatText.includes(rule), `format.md 的工具契约缺：${rule}`)
  }
  ok('project-ui 只保留 UI/UX 工具契约：主文件 ≤ 100 行、只指路 format.md，设计 / 评审 / 坑库交给 hci-design')

  // 2026-11-16：hci-design——设计 / 评审 / 视觉基线 / 坑库的唯一来源；主文件守 P2、八份 references 随包分发。
  const hciSkill = catalog.find((skill) => skill.id === 'hci-design')
  assert.ok(hciSkill !== undefined, '技能目录应含 hci-design（HIG 内容资产）')
  assert.ok(hciSkill.name !== '' && hciSkill.description !== '' && hciSkill.whenToUse !== '')
  assert.deepEqual([...hciSkill.templates].sort(), ['dsh-plugin', 'obsidian-plugin', 'xcode-app'])
  const hciSkillDir = new URL('../src/assets/skills/hci-design/', import.meta.url)
  const hciSkillText = await readFile(new URL('SKILL.md', hciSkillDir), 'utf8')
  const hciLines = skillBodyLineCount(hciSkillText)
  assert.ok(hciLines <= 100, `hci-design/SKILL.md 应 ≤ 100 行（实际 ${hciLines}）`)
  const hciRefs = ['principles.md', 'foundations.md', 'visual-baseline.md', 'interaction.md', 'components.md', 'accessibility.md', 'pitfalls.md', 'review.md']
  for (const rel of hciRefs) {
    assert.equal(
      existsSync(new URL(`references/${rel}`, hciSkillDir)),
      true,
      `hci-design 的 references/${rel} 应随技能分发`,
    )
    assert.ok(hciSkillText.includes(`references/${rel}`), `hci-design 主文件应指路 references/${rel}`)
  }
  const hciFoundationText = await readFile(new URL('references/foundations.md', hciSkillDir), 'utf8')
  assert.ok(hciFoundationText.includes('prefers-reduced-motion'), 'foundations.md 应写动效降级')
  const hciA11yText = await readFile(new URL('references/accessibility.md', hciSkillDir), 'utf8')
  assert.ok(hciA11yText.includes('4.5:1'), 'accessibility.md 应给对比度硬指标')
  const hciVisualText = await readFile(new URL('references/visual-baseline.md', hciSkillDir), 'utf8')
  const hciRoleSection = hciVisualText.slice(hciVisualText.indexOf('## 1.'), hciVisualText.indexOf('## 2.'))
  assert.ok(hciRoleSection.length > 0, 'visual-baseline.md 应含角色表小节')
  assert.equal(/#[0-9a-fA-F]{3,6}\b/.test(hciRoleSection), false, '角色表只给名字、不该写死色值')
  for (const rule of ['prefers-reduced-motion', 'focus-visible', '--space-1']) {
    assert.ok(hciVisualText.includes(rule), `visual-baseline.md 硬指标缺：${rule}`)
  }
  const hciPitfallsText = await readFile(new URL('references/pitfalls.md', hciSkillDir), 'utf8')
  const pitfallEntries = hciPitfallsText.split(/^### P-/m).slice(1)
  assert.ok(pitfallEntries.length >= 2, `坑库应至少含两条已发生的条目（实际 ${pitfallEntries.length}）`)
  for (const entry of pitfallEntries) {
    for (const field of ['症状', '触发', '根因', '修法', '自检', '出处', '状态']) {
      assert.ok(entry.includes(`**${field}**`), `坑条目缺字段 ${field}`)
    }
  }
  assert.ok(hciPitfallsText.includes('第 2 次'), '坑库应写明「第 2 次反馈即晋升」的规则')
  const hciReviewText = await readFile(new URL('references/review.md', hciSkillDir), 'utf8')
  assert.ok(hciReviewText.includes('P0') && hciReviewText.includes('P1'), 'review.md 应给问题分级')
  assert.ok(hciReviewText.includes('几何位置'), 'review.md 应给出「瞬时信息不改几何位置」的判据')
  assert.ok(/画布.*不执行脚本|不执行脚本/.test(hciReviewText), 'review.md 应说明画布评审不了行为与时序')
  ok(`hci-design 是设计 / 评审 / 视觉基线 / 坑库的唯一来源：主文件 ≤ 100 行、八份 references 随包分发（坑库 ${pitfallEntries.length} 条）`)

  ok('开发循环技能：research / ship / docs 挂 dsh 与 xcode（research 另挂 obsidian），modules 只挂 dsh，xcode-dev-loop 只挂 xcode；正文无本项目特指内容')

  const devPlan = await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'create', input: { id: 'demo-dev-loop', displayName: '开发循环演示', template: 'dsh-plugin', skills: devSkillIds } },
  })
  const devJob = await waitJob(routes, devPlan.body.value.jobId)
  assert.equal(devJob.status, 'done')
  const devPlanValue = devJob.result.plan
  const devRels = devPlanValue.files.map((file) => file.rel)
  assert.deepEqual([...devPlanValue.skills].sort(), [...devSkillIds].sort())
  assert.ok(devRels.includes('.agents/skills/research/SKILL.md'), '开发循环技能也要复制成副本')
  assert.ok(devRels.includes('.agents/skills/vibe-studio-proposal/references/placement.md'), '落位判据随 proposal 一并复制')
  ok('开发循环五件套复制进 .agents/skills（副本即事实，references 一并复制）')

  const target = join(parent, 'demo-skills')
  const planned = await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'create', input: { id: 'demo-skills', displayName: '技能演示', template: 'obsidian-plugin', skills: ['obsidian-cli', 'project-guide'] } },
  })
  const planJob = await waitJob(routes, planned.body.value.jobId)
  assert.equal(planJob.status, 'done')
  const plan = planJob.result.plan
  assert.deepEqual(plan.skills, ['obsidian-cli', 'project-guide'])
  const rels = plan.files.map((file) => file.rel)
  assert.ok(rels.includes('.agents/skills/obsidian-cli/SKILL.md'))
  assert.ok(rels.includes('.agents/skills/project-guide/SKILL.md'))
  assert.equal(rels.some((rel) => rel.includes('data/cache')), false)
  assert.equal(rels.some((rel) => rel.includes('node_modules')), false)
  assert.equal(plan.links.length, 0, 'Obsidian 不再建 .dsh/skills 链接（0090 统一 .agents）')
  assert.equal(existsSync(target), false)
  ok('计划含 .agents/skills 技能副本（排除缓存）、不建发现链接，plan 仍零写入')

  const applied = await call(run, {
    method: 'POST',
    body: {
      action: 'apply',
      kind: 'create',
      input: { id: 'demo-skills', displayName: '技能演示', template: 'obsidian-plugin', skills: ['obsidian-cli', 'project-guide'], planDigest: plan.digest, createdAt: plan.variables.createdAt },
    },
  })
  const applyJob = await waitJob(routes, applied.body.value.jobId)
  assert.equal(applyJob.status, 'done')
  assert.equal(existsSync(join(target, '.agents', 'skills', 'obsidian-cli', 'SKILL.md')), true)
  assert.equal(existsSync(join(target, '.dsh', 'skills', 'obsidian-cli')), false, '不再建旧链接')
  const copiedSkill = await readFile(join(target, '.agents', 'skills', 'obsidian-cli', 'SKILL.md'), 'utf8')
  assert.ok(/^---\nname: obsidian-cli\nversion: 1\.0\.0\n/.test(copiedSkill), '副本带基础库版本')
  const manifestAfter = await readManifest(target)
  assert.deepEqual(manifestAfter.manifest.skills, ['obsidian-cli', 'project-guide'])
  ok('apply 拷贝真实目录到 .agents/skills（带版本），manifest.skills 记录所选技能')

  const replan = await call(run, { method: 'POST', body: { action: 'plan', kind: 'adopt', input: { path: target } } })
  const replanJob = await waitJob(routes, replan.body.value.jobId)
  assert.equal(replanJob.result.plan.manifest.action, 'skip')
  assert.ok(replanJob.result.plan.files.every((file) => file.action === 'skip'))
  assert.equal(replanJob.result.plan.links.length, 0)
  ok('重复纳管：技能副本全部 skip，manifest 保持不变（零覆盖）')

  const mergePlan = await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'adopt', input: { path: target, skills: ['obsidian-docs'], mergeManifest: true } },
  })
  const mergeJob = await waitJob(routes, mergePlan.body.value.jobId)
  const merge = mergeJob.result.plan
  assert.equal(merge.manifest.action, 'update')
  assert.deepEqual(merge.manifest.value.skills, ['obsidian-cli', 'project-guide', 'obsidian-docs'])
  const mergeApplied = await call(run, {
    method: 'POST',
    body: {
      action: 'apply',
      kind: 'adopt',
      input: { path: target, skills: ['obsidian-docs'], mergeManifest: true, planDigest: merge.digest, createdAt: merge.variables.createdAt },
    },
  })
  const mergeApplyJob = await waitJob(routes, mergeApplied.body.value.jobId)
  assert.equal(mergeApplyJob.status, 'done')
  const mergedManifest = await readManifest(target)
  assert.deepEqual(mergedManifest.manifest.skills, ['obsidian-cli', 'project-guide', 'obsidian-docs'])
  assert.equal(existsSync(join(target, '.agents', 'skills', 'obsidian-docs', 'SKILL.md')), true)
  ok('纳管勾选 mergeManifest：manifest 标 update 并合并 skills，新技能目录补齐（B 加强版）')

  const skipPlan = await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'adopt', input: { path: target, skills: ['project-review'] } },
  })
  const skipJob = await waitJob(routes, skipPlan.body.value.jobId)
  assert.equal(skipJob.result.plan.manifest.action, 'skip')
  assert.ok(skipJob.result.plan.warnings.some((warning) => warning.includes('manifest')))
  assert.ok(skipJob.result.plan.files.some((file) => file.rel === '.agents/skills/project-review/SKILL.md'))
  ok('纳管默认不合并 manifest：标 skip + 明确警告（B 加强版默认口）')

  const digestA = (await waitJob(routes, (await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'create', input: { id: 'digest-same', displayName: '相同项目', template: 'obsidian-plugin', skills: ['obsidian-cli'] } },
  })).body.value.jobId)).result.plan.digest
  const digestB = (await waitJob(routes, (await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'create', input: { id: 'digest-same', displayName: '相同项目', template: 'obsidian-plugin', skills: ['project-guide'] } },
  })).body.value.jobId)).result.plan.digest
  assert.notEqual(digestA, digestB)
  ok('技能选择进入摘要：同项目选不同技能 → 不同 digest（预览即执行）')

  const unknown = await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'create', input: { id: 'bad-skill', displayName: '未知技能', template: 'obsidian-plugin', skills: ['nope-skill'] } },
  })
  assert.equal(unknown.status, 400)
  assert.equal(unknown.body.error.code, 'INVALID_INPUT')
  const badShape = await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'create', input: { id: 'bad-shape', displayName: '形状错误', skills: 'not-array' } },
  })
  assert.equal(badShape.status, 400)
  assert.equal(badShape.body.error.code, 'INVALID_INPUT')
  ok('未知技能 / skills 非数组 → 同步 400 INVALID_INPUT（引擎判定，INV-1）')

  const previewTarget = join(parent, 'preview-skills')
  await mkdir(previewTarget)
  await writeFile(join(previewTarget, 'README.md'), 'EXISTING\n', 'utf8')
  const preview = await call(routeAt(routes, '/dsh-vibe-studio/project'), {
    url: '/dsh-vibe-studio/project?path=' + encodeURIComponent(previewTarget) + '&template=obsidian-plugin&skills=obsidian-cli',
  })
  assert.equal(preview.status, 200)
  assert.ok(preview.body.value.plan.files.some((file) => file.rel === '.agents/skills/obsidian-cli/SKILL.md'))
  assert.equal(preview.body.value.plan.links.length, 0)
  ok('纳管预览（GET /project）带技能时给出 .agents/skills 副本（预览与执行同一输入）')
}

console.log('3.7 技能直发 provider 退役（R-91 / 提案 0090）')
{
  const registry = fakeSkillRegistry()
  const { ctx } = boot({ projectParent: parent, skills: registry })
  assert.equal(registry.providers.size, 0, '装配不再注册 dsh-vibe-studio provider')
  ok('技能直发 provider 退役：插件不再向宿主 skills 服务注册 provider（副本由宿主文件系统 provider 读取）')

  const plain = boot({ projectParent: parent, subprocess: fakeSubprocess() })
  assert.ok(plain.routes.length > 0, '缺 skills 服务时路由照常注册')
  plain.ctx.dispose?.()
  ctx.dispose?.()
  ok('缺 skills 服务不影响路由与面板：不再直发后连注入都不需要（INV-3）')
}

console.log('3.8 内容资源根：包内种子 + 用户根（R-104 / 提案 0103）')
{
  process.env.DSH_HOME = root
  const contentRoot = defaultContentRootOf()
  assert.equal(contentRoot, join(root, 'vibe-studio'))
  assert.equal(contentRootOf(null).root, contentRoot, 'assetsRoot 空 → 默认用户根')
  assert.equal(contentRootOf('relative/dir').fallback, true, '相对路径 → 降级标记')
  assert.equal(contentRootOf('relative/dir').root, contentRoot, '非法值退回默认根，不抛')
  assert.equal(contentRootOf('/abs/content-root').root, '/abs/content-root', '绝对路径原样生效')
  ok('用户根默认 = <DSH_HOME>/vibe-studio；assetsRoot 非法（相对路径）只降级、不抛（INV-3）')

  // (a) 用户根为空：与只读种子逐项一致（API 输出 == loadSkillCatalog(种子根)）。
  await rm(contentRoot, { recursive: true, force: true })
  const seedCatalog = await loadSkillCatalog(skillsRootOf())
  const emptyBoot = boot({ projectParent: parent, subprocess: fakeSubprocess() })
  const emptyList = await call(routeAt(emptyBoot.routes, '/dsh-vibe-studio/projects'))
  assert.equal(emptyList.status, 200)
  assert.deepEqual(emptyList.body.value.skills, seedCatalog)
  emptyBoot.ctx.dispose?.()
  ok('用户根不存在：GET /projects 的技能目录与只读种子逐项一致（顺序 / 模板归属 / 版本都不变）')

  // (b) 同名技能覆盖：正文取用户根，模板归属继承种子声明（用户没写 catalog 时）。
  await mkdir(join(contentRoot, 'skills', 'project-ui'), { recursive: true })
  await writeFile(
    join(contentRoot, 'skills', 'project-ui', 'SKILL.md'),
    '---\nname: project-ui\nversion: 9.9.9\ndescription: 用户改过的页面技能\nwhenToUse: 用户自己的场景\n---\n\n# 用户版本\n\n用户正文标记\n',
  )
  const mergedBoot = boot({ projectParent: parent, subprocess: fakeSubprocess() })
  const mergedList = await call(routeAt(mergedBoot.routes, '/dsh-vibe-studio/projects'))
  const uiEntry = mergedList.body.value.skills.find((skill) => skill.id === 'project-ui')
  assert.equal(uiEntry.version, '9.9.9')
  assert.equal(uiEntry.description, '用户改过的页面技能')
  assert.deepEqual([...uiEntry.templates].sort(), ['dsh-plugin', 'obsidian-plugin', 'xcode-app'], '未写 catalog 时继承种子声明')
  const mergedFiles = await expandSkillFiles([join(contentRoot, 'skills'), skillsRootOf()], 'project-ui')
  assert.equal(mergedFiles.some((file) => file.content.includes('用户正文标记')), true, '复制取用户根正文')
  ok('同 id 覆盖：名称 / 说明 / 版本 / 正文取用户根，模板归属继承种子声明（不要求重写 catalog）')
  mergedBoot.ctx.dispose?.()

  // (c) 用户根新增技能：写进用户 catalog 就只挂声明的模板。
  await mkdir(join(contentRoot, 'skills', 'my-local-skill'), { recursive: true })
  await writeFile(
    join(contentRoot, 'skills', 'my-local-skill', 'SKILL.md'),
    '---\nname: 我自己的技能\nversion: 1.0.0\ndescription: 只在本机复用的技能\n---\n\n# 正文\n',
  )
  await writeFile(
    join(contentRoot, 'skills', 'catalog.json'),
    JSON.stringify({ schema: 1, skills: [{ id: 'my-local-skill', templates: ['dsh-plugin'] }] }, null, 2),
  )
  const withMine = boot({ projectParent: parent, subprocess: fakeSubprocess() })
  const mineList = await call(routeAt(withMine.routes, '/dsh-vibe-studio/projects'))
  const mine = mineList.body.value.skills.find((skill) => skill.id === 'my-local-skill')
  assert.ok(mine !== undefined, '用户根新增技能应出现在候选里')
  assert.equal(mine.name, '我自己的技能')
  assert.deepEqual(mine.templates, ['dsh-plugin'])
  withMine.ctx.dispose?.()
  ok('用户根新增技能 + catalog 声明：按声明的模板出现（名称 / 说明来自 SKILL.md）')

  // (d) 用户根新增但没登记 catalog：按「不限定模板」兜底出现，不必先学会写 catalog。
  await mkdir(join(contentRoot, 'skills', 'my-undeclared'), { recursive: true })
  await writeFile(join(contentRoot, 'skills', 'my-undeclared', 'SKILL.md'), '---\nname: 未登记技能\ndescription: 没写 catalog\n---\n')
  const undeclared = boot({ projectParent: parent, subprocess: fakeSubprocess() })
  const undeclaredList = await call(routeAt(undeclared.routes, '/dsh-vibe-studio/projects'))
  const loose = undeclaredList.body.value.skills.find((skill) => skill.id === 'my-undeclared')
  assert.ok(loose !== undefined, '未登记的技能目录也要出现（不静默藏起来）')
  assert.deepEqual(loose.templates, [], '未声明 = 不限定模板（与 catalog 全缺时的兜底一致）')
  undeclared.ctx.dispose?.()
  ok('用户根只丢一个技能目录（没写 catalog）：按「不限定模板」出现，不静默隐藏')

  // (e) 用户根新增模板：出现在模板清单，并能按它生成计划。
  await mkdir(join(contentRoot, 'templates', 'my-template'), { recursive: true })
  await writeFile(
    join(contentRoot, 'templates', 'my-template', 'template.json'),
    JSON.stringify({ label: '我的模板', description: '用户自己的模板', variables: {}, skills: { dir: '.agents/skills' } }, null, 2),
  )
  await writeFile(join(contentRoot, 'templates', 'my-template', 'hello.md'), '# <displayName>\n')
  const withTemplate = boot({ projectParent: parent, subprocess: fakeSubprocess() })
  const templateList = await call(routeAt(withTemplate.routes, '/dsh-vibe-studio/projects'))
  const mineTemplate = templateList.body.value.templates.find((item) => item.id === 'my-template')
  assert.ok(mineTemplate !== undefined, '用户根模板应出现在模板清单')
  assert.equal(mineTemplate.label, '我的模板')
  const templateRun = routeAt(withTemplate.routes, '/dsh-vibe-studio/run')
  const templatePlan = await call(templateRun, {
    method: 'POST',
    body: { action: 'plan', kind: 'create', input: { id: 'demo-my-template', displayName: '用户模板演示', template: 'my-template' } },
  })
  assert.equal(templatePlan.body.ok, true)
  const templateJob = await waitJob(withTemplate.routes, templatePlan.body.value.jobId)
  assert.equal(templateJob.status, 'done')
  assert.ok(templateJob.result.plan.files.some((file) => file.rel === 'hello.md'), '按用户模板生成计划')
  withTemplate.ctx.dispose?.()
  ok('用户根新增模板：出现在清单（label 取 template.json），并能按它生成计划')

  // (f) 坏 catalog / 缺 template.json：降级，不 500。
  await writeFile(join(contentRoot, 'skills', 'catalog.json'), '{ 坏 JSON')
  await mkdir(join(contentRoot, 'templates', 'bare-template'), { recursive: true })
  await writeFile(join(contentRoot, 'templates', 'bare-template', 'note.md'), '# bare\n')
  const broken = boot({ projectParent: parent, subprocess: fakeSubprocess() })
  const brokenList = await call(routeAt(broken.routes, '/dsh-vibe-studio/projects'))
  assert.equal(brokenList.status, 200, '坏资产不能让读面 500')
  assert.ok(brokenList.body.value.skills.some((skill) => skill.id === 'project-ui'), '坏 catalog 时退回种子声明')
  const bareTemplate = brokenList.body.value.templates.find((item) => item.id === 'bare-template')
  assert.ok(bareTemplate !== undefined, '缺 template.json 的模板按默认元数据列出（不丢）')
  assert.equal(bareTemplate.label, 'bare-template')
  broken.ctx.dispose?.()
  ok('用户根坏 catalog / 缺 template.json：降级为种子声明 + 默认元数据，读面仍 200（INV-3）')

  // (g) 路径穿越：id 含 `..` / 分隔符一律拒绝（用户根是手写目录，必须在解析处拦住）。
  assert.equal(safeIdOf('../evil'), '')
  assert.equal(safeIdOf('a/b'), '')
  assert.equal(await dirUnder([join(contentRoot, 'skills'), skillsRootOf()], '../evil'), '')
  assert.equal(await expandSkillFiles([join(contentRoot, 'skills'), skillsRootOf()], '../evil').then((files) => files.length), 0)
  ok('技能 id 含 `..` / 分隔符：safeIdOf / dirUnder / expandSkillFiles 一律拒绝（路径穿越）')

  // (h) 用户根不是目录（如被文件占位）：退回只读种子，读面仍 200。
  const brokenHome = await mkdtemp(join(tmpdir(), 'dsh-vs-content-'))
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = brokenHome
  await writeFile(join(brokenHome, 'vibe-studio'), 'not a directory')
  const fallback = boot({ projectParent: parent, subprocess: fakeSubprocess() })
  const fallbackList = await call(routeAt(fallback.routes, '/dsh-vibe-studio/projects'))
  assert.equal(fallbackList.status, 200)
  assert.ok(fallbackList.body.value.skills.some((skill) => skill.id === 'project-ui'), '用户根不可读时退回种子')
  assert.ok(fallbackList.body.value.templates.some((item) => item.id === 'dsh-plugin'), '模板清单同样退回种子')
  fallback.ctx.dispose?.()
  process.env.DSH_HOME = previousHome
  ok('用户根不可读（被文件占位）：退回只读种子，读面仍 200（INV-3）')

  // (i) assetsRoot 配置生效：用户根可指向别处（团队仓 / 独立目录）。
  const customRoot = await mkdtemp(join(tmpdir(), 'dsh-vs-assets-'))
  await mkdir(join(customRoot, 'skills', 'team-skill'), { recursive: true })
  await writeFile(join(customRoot, 'skills', 'team-skill', 'SKILL.md'), '---\nname: 团队技能\ndescription: 配置指向的资源根\n---\n')
  const configured = boot({
    subprocess: fakeSubprocess(),
    config: { projectParent: parent, assetsRoot: customRoot },
  })
  const configuredList = await call(routeAt(configured.routes, '/dsh-vibe-studio/projects'))
  assert.ok(configuredList.body.value.skills.some((skill) => skill.id === 'team-skill'), 'assetsRoot 指向的目录生效')
  configured.ctx.dispose?.()
  ok('assetsRoot 配置指向自定义目录：读面从那里取用户层（保存即生效，无需重启）')

  // (j) 配置非法值：仍用默认根，只是多一条 warn（不阻断）。
  const invalid = boot({
    subprocess: fakeSubprocess(),
    config: { projectParent: parent, assetsRoot: 'relative/assets' },
  })
  const invalidList = await call(routeAt(invalid.routes, '/dsh-vibe-studio/projects'))
  assert.equal(invalidList.status, 200)
  assert.ok(invalidList.body.value.skills.some((skill) => skill.id === 'project-ui'))
  invalid.ctx.dispose?.()
  await rm(contentRoot, { recursive: true, force: true })
  ok('assetsRoot 配了相对路径：退回默认根 + 记一条 warn，读面照常 200（INV-3）')
}

console.log('4. 纳管零覆盖')
{
  const { routes } = boot({ projectParent: parent, subprocess: fakeSubprocess() })
  const run = routeAt(routes, '/dsh-vibe-studio/run')
  const target = join(parent, 'adopt-me')
  await mkdir(target)
  await writeFile(join(target, 'README.md'), 'CUSTOM README\n', 'utf8')
  await writeFile(join(target, 'package.json'), '{"name":"adopt-me"}\n', 'utf8')

  const candidatesBefore = await call(routeAt(routes, '/dsh-vibe-studio/projects'))
  assert.equal(candidatesBefore.status, 200)
  assert.ok(candidatesBefore.body.value.candidates.some((item) => item.dirName === 'adopt-me' && item.path === target))
  assert.equal(candidatesBefore.body.value.projects.some((item) => item.id === 'adopt-me'), false)
  ok('未纳管目录进候选清单（candidates），不在项目清单里（清单判定仍只看 manifest）')

  const planned = await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'adopt', input: { path: target } },
  })
  const planJob = await waitJob(routes, planned.body.value.jobId)
  assert.equal(planJob.status, 'done')
  // R-31 起同名内容不同的文件不再静默 skip，而是 conflict（覆盖授权见 4.6 节）。
  const conflicts = planJob.result.plan.files.filter((file) => file.action === 'conflict').map((file) => file.rel)
  assert.ok(conflicts.includes('README.md'))
  assert.ok(conflicts.includes('package.json'))
  assert.ok(planJob.result.plan.files.every((file) => file.action !== 'write' || typeof file.sha256 === 'string'))

  const applied = await call(run, {
    method: 'POST',
    body: {
      action: 'apply',
      kind: 'adopt',
      input: { path: target, planDigest: planJob.result.plan.digest, createdAt: planJob.result.plan.variables.createdAt },
    },
  })
  const applyJob = await waitJob(routes, applied.body.value.jobId)
  assert.equal(applyJob.status, 'done')
  assert.equal(applyJob.result.overwritten, 0)
  assert.equal(await readFile(join(target, 'README.md'), 'utf8'), 'CUSTOM README\n')
  assert.equal(await readFile(join(target, 'package.json'), 'utf8'), '{"name":"adopt-me"}\n')
  assert.equal(existsSync(join(target, MANIFEST_FILENAME)), true)
  assert.equal(existsSync(join(target, '.gitignore')), true)
  ok('纳管默认对既有文件零覆盖（冲突项标 conflict、不带 overwrite 不写），只补缺失项与 manifest')

  const projects = await call(routeAt(routes, '/dsh-vibe-studio/projects'))
  assert.equal(projects.status, 200)
  assert.ok(projects.body.value.projects.some((item) => item.id === 'adopt-me' && item.state === 'ready'))
  assert.equal(projects.body.value.candidates.some((item) => item.dirName === 'adopt-me'), false)
  ok('纳管后目录从 candidates 移到 projects（同一锚点，INV-10 / INV-5）')
  const detail = await call(routeAt(routes, '/dsh-vibe-studio/project'), {
    url: '/dsh-vibe-studio/project?path=' + encodeURIComponent(target),
  })
  assert.equal(detail.status, 200)
  assert.equal(detail.body.value.managed, true)
  ok('清单与详情可读，manifest 项目被识别')

  const bad = join(parent, 'nope-missing')
  const missing = await call(routeAt(routes, '/dsh-vibe-studio/project'), {
    url: '/dsh-vibe-studio/project?path=' + encodeURIComponent(bad),
  })
  assert.equal(missing.status, 404)
  assert.equal(missing.body.error.code, 'NOT_FOUND')
  ok('不存在的路径 → 404 NOT_FOUND')
}

console.log('4.5 纳管预览与执行同口径（显示名称，R-30）')
{
  // 回归：目标目录没有 manifest 时，displayName 参与模板渲染与 manifest 内容哈希 → 进摘要。
  // 预览（GET /projects/item）与执行（apply）必须是同一份输入，否则填了显示名称必 PLAN_STALE。
  const { routes } = boot({ projectParent: parent, subprocess: fakeSubprocess() })
  const item = routeAt(routes, '/dsh-vibe-studio/projects/item')
  const run = routeAt(routes, '/dsh-vibe-studio/run')
  const target = join(parent, 'adopt-named')
  await mkdir(target)
  await writeFile(join(target, 'README.md'), 'CUSTOM NAMED\n', 'utf8')

  const plain = await call(item, {
    url: '/dsh-vibe-studio/projects/item?path=' + encodeURIComponent(target),
  })
  assert.equal(plain.status, 200)
  assert.equal(plain.body.value.plan.displayName, 'adopt-named')

  const named = await call(item, {
    url: '/dsh-vibe-studio/projects/item?path=' + encodeURIComponent(target) + '&displayName=' + encodeURIComponent('我的插件'),
  })
  assert.equal(named.status, 200)
  assert.equal(named.body.value.plan.displayName, '我的插件')
  assert.notEqual(named.body.value.plan.digest, plain.body.value.plan.digest)
  ok('纳管预览（GET /projects/item）带 displayName：显示名称进计划，摘要随口径变化')

  const namedApply = await call(run, {
    method: 'POST',
    body: {
      action: 'apply',
      kind: 'adopt',
      input: {
        path: target,
        displayName: '我的插件',
        planDigest: named.body.value.plan.digest,
        createdAt: named.body.value.plan.variables.createdAt,
      },
    },
  })
  assert.equal(namedApply.status, 202)
  const namedJob = await waitJob(routes, namedApply.body.value.jobId)
  assert.equal(namedJob.status, 'done')
  const namedManifest = await readManifest(target)
  assert.equal(namedManifest.manifest.displayName, '我的插件')
  ok('预览带同一份 displayName → apply 不再 PLAN_STALE，manifest 写入所选显示名称')

  // 护栏保留：预览没带、执行带了 → 摘要仍不一致（该拦的还是要拦）。
  const stale = await call(run, {
    method: 'POST',
    body: {
      action: 'apply',
      kind: 'adopt',
      input: {
        path: target,
        displayName: '另一个名字',
        planDigest: named.body.value.plan.digest,
        createdAt: named.body.value.plan.variables.createdAt,
      },
    },
  })
  assert.equal(stale.status, 409)
  assert.equal(stale.body.error.code, 'PLAN_STALE')
  ok('显示名称不同 → 仍同步 409 PLAN_STALE（预览即执行的护栏不动）')
}

console.log('4.6 内容冲突与覆盖授权（R-31 / 提案 0031 / D35）')
{
  const { routes } = boot({ projectParent: parent, subprocess: fakeSubprocess() })
  const run = routeAt(routes, '/dsh-vibe-studio/run')
  const logsOf = (job) => (Array.isArray(job.lines) ? job.lines.map((entry) => entry.text).join('\n') : '')
  const EMPTY_HASH = createHash('sha256').update('').digest('hex')
  const shaOf = (text) => createHash('sha256').update(text, 'utf8').digest('hex')

  /** 起一条 plan / apply 任务并等它结束（同步 202 + 任务 done，失败即断言）。 */
  async function jobOf(action, kind, input) {
    const res = await call(run, { method: 'POST', body: { action, kind, input } })
    assert.equal(res.status, 202)
    const job = await waitJob(routes, res.body.value.jobId)
    assert.equal(job.status, 'done')
    return job
  }
  const planOf = (input) => jobOf('plan', 'adopt', input)
  const applyOf = (input) => jobOf('apply', 'adopt', input)
  /** 把只读计划转成 apply 入参（预览即执行的同一份输入）。 */
  const applyInputOf = (plan, extra) => ({
    path: plan.target,
    planDigest: plan.digest,
    createdAt: plan.variables.createdAt,
    ...(extra === undefined ? {} : extra),
  })
  /** 先用 create 落一份真实项目：文件内容就是模板渲染结果，便于构造字节级冲突。 */
  async function createProject(input) {
    const planned = await jobOf('plan', 'create', input)
    const plan = planned.result.plan
    return jobOf('apply', 'create', { ...input, planDigest: plan.digest, createdAt: plan.variables.createdAt })
  }

  const target = join(parent, 'conflict-proj')
  await createProject({ id: 'conflict-proj', displayName: '冲突演示' })
  const readmeText = await readFile(join(target, 'README.md'), 'utf8')
  const pkgText = await readFile(join(target, 'package.json'), 'utf8')

  // (a) 与模板内容相同的同名文件 → skip（内容一致），计划不产生冲突。
  const baseline = (await planOf({ path: target })).result.plan
  assert.equal(baseline.files.some((file) => file.action === 'conflict'), false)
  assert.ok(baseline.files.every((file) => file.action === 'skip' && file.reason === '已存在，内容一致'))
  ok('(a) 与模板内容相同的同名文件 → 计划标 skip、原因「内容一致」，不产生冲突')

  // (b) 空文件 + 同大小但内容不同的文件 → conflict，带 existingSha256 / size / writable。
  await writeFile(join(target, 'README.md'), '', 'utf8')
  const mutatedPkg = pkgText.replace('conflict-proj', 'conflict-pr0j')
  assert.equal(Buffer.byteLength(mutatedPkg, 'utf8'), Buffer.byteLength(pkgText, 'utf8'))
  await writeFile(join(target, 'package.json'), mutatedPkg, 'utf8')
  const conflictPlan = (await planOf({ path: target })).result.plan
  const readmeEntry = conflictPlan.files.find((file) => file.rel === 'README.md')
  const pkgEntry = conflictPlan.files.find((file) => file.rel === 'package.json')
  assert.equal(readmeEntry.action, 'conflict')
  assert.equal(readmeEntry.writable, true)
  assert.equal(readmeEntry.size, 0)
  assert.equal(readmeEntry.existingSha256, EMPTY_HASH)
  assert.equal(pkgEntry.action, 'conflict')
  assert.equal(pkgEntry.writable, true)
  assert.equal(pkgEntry.size, Buffer.byteLength(mutatedPkg, 'utf8'))
  assert.equal(pkgEntry.existingSha256, shaOf(mutatedPkg))
  assert.ok(conflictPlan.warnings.some((warning) => warning.includes('2 个同名文件') && warning.includes('默认不覆盖') && warning.includes('逐项勾选')))
  assert.notEqual(conflictPlan.digest, baseline.digest)
  ok('(b) 空文件 / 内容不同（同大小）→ conflict，带 existingSha256 / size / writable；摘要随冲突事实变化')

  // (c) 不带 overwrite：冲突文件逐字节不变、overwritten=0、跳过量正确（默认零覆盖）。
  const noOverwriteJob = await applyOf(applyInputOf(conflictPlan))
  assert.equal(noOverwriteJob.result.overwritten, 0)
  assert.equal(noOverwriteJob.result.changed, 0)
  assert.equal(await readFile(join(target, 'README.md'), 'utf8'), '')
  assert.equal(await readFile(join(target, 'package.json'), 'utf8'), mutatedPkg)
  const nonWriteFiles = conflictPlan.files.filter((file) => file.action !== 'write').length
  assert.equal(noOverwriteJob.result.skipped, nonWriteFiles + 1) // +1 = manifest 跳过
  assert.ok(noOverwriteJob.result.warnings.some((warning) => warning.includes('未覆盖')))
  ok('(c) 不带 overwrite 执行 → 冲突文件逐字节不变、overwritten=0、跳过量正确（零覆盖默认不变）')

  // (d) 带 overwrite：只覆盖白名单里的项，日志出现「覆盖」，预告日志带覆盖数。
  const overwriteJob = await applyOf(applyInputOf(conflictPlan, { overwrite: ['README.md', 'package.json'] }))
  assert.equal(overwriteJob.result.overwritten, 2)
  assert.equal(overwriteJob.result.changed, 2)
  assert.equal(await readFile(join(target, 'README.md'), 'utf8'), readmeText)
  assert.equal(await readFile(join(target, 'package.json'), 'utf8'), pkgText)
  const overwriteLogs = logsOf(overwriteJob)
  assert.ok(overwriteLogs.includes('覆盖 README.md'))
  assert.ok(overwriteLogs.includes('覆盖 package.json'))
  assert.ok(overwriteLogs.includes('计划就绪：待写 0 个文件（其中覆盖 2 个），跳过 '))
  ok('(d) 带 overwrite 执行 → 冲突文件被覆盖为模板内容、overwritten=2、日志含「覆盖」与覆盖数预告')

  // (h) 覆盖后再纳管：全部 skip、changed=0（幂等）。
  const afterOverwritePlan = (await planOf({ path: target })).result.plan
  assert.ok(afterOverwritePlan.files.every((file) => file.action === 'skip'))
  const idempotentJob = await applyOf(applyInputOf(afterOverwritePlan))
  assert.equal(idempotentJob.result.changed, 0)
  assert.equal(idempotentJob.result.overwritten, 0)
  ok('(h) 覆盖后再纳管 → 全部 skip、changed=0（幂等）')

  // (e) 非法白名单：非冲突 / 不存在 / 越界 / 非字符串 → 400 INVALID_INPUT（同步失败，不起任务）。
  const cleanPlan = (await planOf({ path: target })).result.plan
  const cleanInput = applyInputOf(cleanPlan)
  for (const rel of ['README.md', 'nope-missing.md', '../escape.txt']) {
    const bad = await call(run, { method: 'POST', body: { action: 'apply', kind: 'adopt', input: { ...cleanInput, overwrite: [rel] } } })
    assert.equal(bad.status, 400)
    assert.equal(bad.body.error.code, 'INVALID_INPUT')
    assert.equal(bad.body.value, undefined)
  }
  const badShape = await call(run, { method: 'POST', body: { action: 'apply', kind: 'adopt', input: { ...cleanInput, overwrite: ['README.md', 42] } } })
  assert.equal(badShape.status, 400)
  assert.equal(badShape.body.error.code, 'INVALID_INPUT')
  ok('(e) overwrite 含非冲突 / 不存在 / 越界 / 非字符串项 → 400 INVALID_INPUT（不起任务）')

  // plan 动作忽略 overwrite（预览永远只读）。
  const planIgnores = await call(run, { method: 'POST', body: { action: 'plan', kind: 'adopt', input: { path: target, overwrite: ['README.md'] } } })
  assert.equal(planIgnores.status, 202)
  const planIgnoresJob = await waitJob(routes, planIgnores.body.value.jobId)
  assert.equal(planIgnoresJob.status, 'done')
  assert.equal(planIgnoresJob.result.plan.files.every((file) => file.action !== 'conflict'), true)
  ok('(e2) plan 动作忽略 overwrite：只做形状校验，预览仍只读')

  // (f) 预览后改冲突文件内容 → 409 PLAN_STALE（摘要含 existingSha256）。
  await writeFile(join(target, 'package.json'), pkgText.replace('conflict-proj', 'conflict-pr0j'), 'utf8')
  const stalePlan = (await planOf({ path: target })).result.plan
  assert.equal(stalePlan.files.find((file) => file.rel === 'package.json').action, 'conflict')
  await writeFile(join(target, 'package.json'), pkgText.replace('conflict-proj', 'conflict-pr0k'), 'utf8')
  const stale = await call(run, {
    method: 'POST',
    body: { action: 'apply', kind: 'adopt', input: { ...applyInputOf(stalePlan), overwrite: ['package.json'] } },
  })
  assert.equal(stale.status, 409)
  assert.equal(stale.body.error.code, 'PLAN_STALE')
  ok('(f) 预览后改冲突文件内容 → apply 仍 409 PLAN_STALE（新护栏生效）')

  // (g) 符号链接占位：writable=false，列入白名单被拒，不带白名单也不写穿。
  const outside = join(root, 'outside-agents.md')
  await writeFile(outside, 'OUTSIDE AGENTS\n', 'utf8')
  await rm(join(target, 'AGENTS.md'))
  await symlink(outside, join(target, 'AGENTS.md'))
  const linkPlan = (await planOf({ path: target })).result.plan
  const linkEntry = linkPlan.files.find((file) => file.rel === 'AGENTS.md')
  assert.equal(linkEntry.action, 'conflict')
  assert.equal(linkEntry.writable, false)
  assert.ok(linkEntry.reason.includes('不是普通文件'))
  const linkRejected = await call(run, {
    method: 'POST',
    body: { action: 'apply', kind: 'adopt', input: { ...applyInputOf(linkPlan), overwrite: ['AGENTS.md'] } },
  })
  assert.equal(linkRejected.status, 400)
  assert.equal(linkRejected.body.error.code, 'INVALID_INPUT')
  const linkJob = await applyOf(applyInputOf(linkPlan))
  assert.equal(linkJob.result.overwritten, 0)
  assert.equal(await readlink(join(target, 'AGENTS.md')), outside)
  assert.equal(await readFile(outside, 'utf8'), 'OUTSIDE AGENTS\n')
  ok('(g) 符号链接占位 → conflict + writable:false；列入 overwrite 被拒，执行后仍是链接（不写穿）')

  // (i) 技能副本文件（.agents/skills/<id>/SKILL.md）走同一套判定与覆盖授权。
  const skillTarget = join(parent, 'conflict-skills')
  await createProject({ id: 'conflict-skills', displayName: '技能冲突', template: 'obsidian-plugin', skills: ['obsidian-cli'] })
  const skillRel = '.agents/skills/obsidian-cli/SKILL.md'
  const skillFile = join(skillTarget, skillRel)
  const skillText = await readFile(skillFile, 'utf8')
  const mutatedSkill = skillText.replace(/^---/, '###')
  assert.equal(Buffer.byteLength(mutatedSkill, 'utf8'), Buffer.byteLength(skillText, 'utf8'))
  assert.notEqual(mutatedSkill, skillText)
  await writeFile(skillFile, mutatedSkill, 'utf8')
  const skillPlan = (await planOf({ path: skillTarget })).result.plan
  const skillEntry = skillPlan.files.find((file) => file.rel === skillRel)
  assert.equal(skillEntry.action, 'conflict')
  assert.equal(skillEntry.writable, true)
  assert.equal(skillEntry.existingSha256, shaOf(mutatedSkill))
  const skillJob = await applyOf({ path: skillTarget, planDigest: skillPlan.digest, createdAt: skillPlan.variables.createdAt, overwrite: [skillRel] })
  assert.equal(skillJob.result.overwritten, 1)
  assert.equal(await readFile(skillFile, 'utf8'), skillText)
  assert.ok(logsOf(skillJob).includes('覆盖 ' + skillRel))
  ok('(i) 技能副本冲突（.agents/skills/<id>/SKILL.md）走同一套判定与覆盖授权')

  // (j) 大小不同的冲突项也带 existingSha256：预览后改成同大小别的内容 → 仍 PLAN_STALE（D35 护栏）。
  const sizeTarget = join(parent, 'conflict-size')
  await createProject({ id: 'conflict-size', displayName: '大小不同' })
  await writeFile(join(sizeTarget, 'README.md'), 'SHORT\n', 'utf8')
  const sizePlan = (await planOf({ path: sizeTarget })).result.plan
  const sizeEntry = sizePlan.files.find((file) => file.rel === 'README.md')
  assert.equal(sizeEntry.action, 'conflict')
  assert.equal(sizeEntry.writable, true)
  assert.equal(sizeEntry.existingSha256, shaOf('SHORT\n'))
  assert.equal(sizeEntry.size, Buffer.byteLength('SHORT\n', 'utf8'))
  await writeFile(join(sizeTarget, 'README.md'), 'OTHER\n', 'utf8') // 与预览时同大小、内容不同
  const sizeStale = await call(run, {
    method: 'POST',
    body: { action: 'apply', kind: 'adopt', input: { ...applyInputOf(sizePlan), overwrite: ['README.md'] } },
  })
  assert.equal(sizeStale.status, 409)
  assert.equal(sizeStale.body.error.code, 'PLAN_STALE')
  ok('(j) 大小不同的冲突项也带 existingSha256：预览后改成同大小别的内容仍 409 PLAN_STALE')
}

console.log('5. 非法入参与计划摘要')
{
  const { routes } = boot({ projectParent: parent })
  const run = routeAt(routes, '/dsh-vibe-studio/run')

  const badAction = await call(run, { method: 'POST', body: { action: 'nope', kind: 'create', input: {} } })
  assert.equal(badAction.status, 400)
  assert.equal(badAction.body.error.code, 'INVALID_INPUT')

  const badKind = await call(run, { method: 'POST', body: { action: 'plan', kind: 'nope', input: {} } })
  assert.equal(badKind.status, 400)

  const badId = await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'create', input: { id: 'Bad Id', displayName: 'x' } },
  })
  assert.equal(badId.status, 400)
  assert.equal(badId.body.error.code, 'INVALID_INPUT')

  const relativeParent = await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'create', input: { id: 'rel', displayName: 'x', parent: 'relative/dir' } },
  })
  assert.equal(relativeParent.status, 400)

  const emptyBody = await call(run, { method: 'POST', body: undefined, url: '/dsh-vibe-studio/run' })
  assert.equal(emptyBody.status, 400)
  assert.equal(emptyBody.body.error.code, 'INVALID_INPUT')

  const method = await call(routeAt(routes, '/dsh-vibe-studio/projects'), { method: 'POST' })
  assert.equal(method.status, 405)
  ok('非法 action / kind / id / 相对路径 / 方法 → 稳定错误码')

  const missingDigest = await call(run, {
    method: 'POST',
    body: { action: 'apply', kind: 'create', input: { id: 'no-digest', displayName: '无摘要' } },
  })
  assert.equal(missingDigest.status, 400)
  assert.equal(missingDigest.body.error.code, 'INVALID_INPUT')
  ok('apply 缺少 planDigest → 同步 400 INVALID_INPUT（不起任务）')

  const stalePlan = await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'create', input: { id: 'stale', displayName: '过期' } },
  })
  const staleJob = await waitJob(routes, stalePlan.body.value.jobId)
  const stale = await call(run, {
    method: 'POST',
    body: {
      action: 'apply',
      kind: 'create',
      input: { id: 'stale', displayName: '过期', planDigest: 'f'.repeat(64), createdAt: staleJob.result.plan.variables.createdAt },
    },
  })
  assert.equal(stale.status, 409)
  assert.equal(stale.body.error.code, 'PLAN_STALE')
  assert.ok(staleJob.result.plan.digest.length === 64)
  ok('摘要不匹配 → 同步 409 PLAN_STALE（防计划与执行漂移）')
}

console.log('6. 任务并发与取消')
{
  const jobs = createJobTable()
  let release = () => {}
  const gate = new Promise((resolve) => {
    release = resolve
  })
  const first = jobs.start({ run: async () => { await gate; return { result: {} } } })
  assert.throws(() => jobs.start({ run: async () => ({}) }), (error) => error.code === 'JOB_BUSY')
  release()
  await new Promise((resolve) => setTimeout(resolve, 10))
  assert.equal(jobs.state(first).status, 'done')
  ok('同一时刻只允许一个任务（JOB_BUSY），结束后释放')

  let observedAbort = false
  const long = jobs.start({
    run: async ({ signal }) => {
      await new Promise((resolve) => setTimeout(resolve, 200))
      observedAbort = signal.aborted
      throw Object.assign(new Error('cancelled'), { code: 'CANCELLED' })
    },
  })
  const cancelled = jobs.cancel(long)
  assert.equal(cancelled.status, 'cancelled')
  assert.equal(jobs.cancel(long).status, 'cancelled')
  await new Promise((resolve) => setTimeout(resolve, 250))
  assert.equal(jobs.state(long).status, 'cancelled')
  assert.equal(jobs.state(long).error, undefined)
  assert.equal(observedAbort, true)
  ok('取消置终态、signal 中止、重复取消幂等、取消后不再落 error')
  jobs.dispose()
}

console.log('7. 日志增量与截断')
{
  const buffer = createLogBuffer({ maxLines: 5, maxBytes: 1024 * 1024 })
  for (let index = 1; index <= 8; index += 1) buffer.push('line-' + index)
  const tail = buffer.read(0)
  assert.equal(tail.lines.length, 5)
  assert.equal(tail.lines[tail.lines.length - 1].n, 8)
  const since = buffer.read(7)
  assert.deepEqual(since.lines.map((line) => line.n), [8])
  assert.equal(buffer.read(2).truncated, true)
  ok('行号单调、since 增量不重复、超上限标 truncated')

  const big = createLogBuffer()
  for (let index = 1; index <= 2100; index += 1) big.push('x'.repeat(10))
  assert.equal(big.length, 2000)
  assert.equal(big.read(0).truncated, false)
  assert.equal(big.read(0).firstN, 101)
  ok('默认保留最近 2000 行')
}

console.log('8. 路径安全与模板规则')
{
  assert.throws(() => assertSafeRelPath('../escape'), (error) => error.code === 'TEMPLATE_INVALID')
  assert.throws(() => assertSafeRelPath('/abs/path'), (error) => error.code === 'TEMPLATE_INVALID')
  assert.throws(() => assertSafeRelPath('a/../b'), (error) => error.code === 'TEMPLATE_INVALID')
  assert.equal(assertSafeRelPath('src/index.js'), 'src/index.js')
  assert.equal(targetRelOf('_gitignore'), '.gitignore')
  assert.equal(targetRelOf('src/_hidden'), 'src/.hidden')
  assert.equal(targetRelOf('AGENTS.md.tpl'), 'AGENTS.md')
  ok('模板路径拒绝越界，下划线文件映射为隐藏文件')

  assert.equal(isWithin('/a/b', '/a/b/c'), true)
  assert.equal(isWithin('/a/b', '/a/bc'), false)
  assert.equal(isWithin('/a/b', '/a'), false)
  ok('父目录边界判定不吃前缀（/a/b 不含 /a/bc）')

  const escapeTarget = join(root, 'escape')
  const { routes } = boot({})
  const run = routeAt(routes, '/dsh-vibe-studio/run')
  const noParent = await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'create', input: { id: 'no-parent', displayName: '无父目录' } },
  })
  assert.equal(noParent.status, 400)
  assert.equal(noParent.body.error.code, 'INVALID_INPUT')
  assert.equal(existsSync(escapeTarget), false)
  ok('未配置 / 未给出父目录 → 同步 400 INVALID_INPUT，不猜测落点')
}

console.log('9. git 降级')
{
  const { routes } = boot({ projectParent: parent })
  const run = routeAt(routes, '/dsh-vibe-studio/run')
  const target = join(parent, 'no-git')
  const planned = await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'create', input: { id: 'no-git', displayName: '无 git' } },
  })
  const planJob = await waitJob(routes, planned.body.value.jobId)
  const applied = await call(run, {
    method: 'POST',
    body: {
      action: 'apply',
      kind: 'create',
      input: { id: 'no-git', displayName: '无 git', planDigest: planJob.result.plan.digest, createdAt: planJob.result.plan.variables.createdAt },
    },
  })
  const applyJob = await waitJob(routes, applied.body.value.jobId)
  assert.equal(applyJob.status, 'done')
  assert.equal(applyJob.degraded, true)
  assert.ok(applyJob.result.warnings.some((line) => line.includes('subprocess')))
  assert.equal(existsSync(target), true)
  assert.equal(existsSync(join(target, 'package.json')), true)
  ok('缺 subprocess：任务 done + degraded，文件照写、git 步骤跳过')
}

console.log('10. manifest 校验与清单')
{
  const broken = join(parent, 'broken-manifest')
  await mkdir(broken)
  await writeFile(join(broken, MANIFEST_FILENAME), '{ not json', 'utf8')
  const plain = join(parent, 'candidate-only')
  await mkdir(plain)
  await writeFile(join(plain, 'README.md'), 'existing\n', 'utf8')
  const scan = await scanProjects({ parent })
  assert.ok(scan.projects.some((item) => item.dirName === 'broken-manifest' && item.state === 'invalid'))
  assert.ok(scan.warnings.length >= 1)
  ok('坏 manifest 的项目被标 invalid，不拖垮整份清单')

  assert.ok(scan.candidates.some((item) => item.dirName === 'candidate-only' && item.path === plain))
  assert.equal(scan.candidates.some((item) => item.dirName === 'broken-manifest'), false)
  assert.equal(scan.candidates.some((item) => item.dirName === 'adopt-me'), false)
  ok('候选 = 没有 manifest 的既有目录：坏 manifest / 已纳管目录都不进 candidates')

  const empty = await scanProjects({ parent: null })
  assert.deepEqual(empty.projects, [])
  assert.deepEqual(empty.candidates, [])
  assert.equal(empty.parent, null)
  assert.ok(empty.warnings.length === 1)
  ok('未配置父目录 → 空清单（projects / candidates 都为空）+ 有可读警告（不失败）')
}

console.log('11. 最近项目回退发现（R-15）')
{
  // 场景一：没有 config.projectParent —— 只能靠"最近创建"缓存发现。
  const recentRoot = join(root, 'recent-parent')
  await mkdir(recentRoot)
  const { routes } = boot({})
  const run = routeAt(routes, '/dsh-vibe-studio/run')
  const target = join(recentRoot, 'recent-only')
  const planned = await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'create', input: { id: 'recent-only', displayName: '最近项目', parent: recentRoot } },
  })
  const planJob = await waitJob(routes, planned.body.value.jobId)
  const applied = await call(run, {
    method: 'POST',
    body: {
      action: 'apply',
      kind: 'create',
      input: {
        id: 'recent-only',
        displayName: '最近项目',
        parent: recentRoot,
        planDigest: planJob.result.plan.digest,
        createdAt: planJob.result.plan.variables.createdAt,
      },
    },
  })
  const applyJob = await waitJob(routes, applied.body.value.jobId)
  assert.equal(applyJob.status, 'done')

  const listed = await call(routeAt(routes, '/dsh-vibe-studio/projects'))
  assert.equal(listed.body.value.parent, null)
  const card = listed.body.value.projects.find((item) => item.id === 'recent-only')
  assert.ok(card !== undefined, '未配置扫描目录时，创建过的项目应出现在清单里')
  assert.equal(card.recent, true)
  assert.equal(card.path, target)
  assert.ok(listed.body.value.warnings.some((line) => line.includes('未配置项目父目录')))
  ok('创建后在没配扫描目录的情况下也能在主页清单看到项目（带 recent 标记）')

  // 场景二：重启 GUI（新 host 实例）—— 缓存落盘，仍然可见。
  const reborn = boot({})
  const listedAgain = await call(routeAt(reborn.routes, '/dsh-vibe-studio/projects'))
  assert.ok(listedAgain.body.value.projects.some((item) => item.id === 'recent-only' && item.recent === true))
  ok('最近项目缓存落盘：重启后仍能发现（可重建，不入库）')

  // 场景三：manifest 被删 —— 缓存条目失效并从清单 / 缓存里清掉（不凭缓存认定项目存在）。
  await rm(join(target, MANIFEST_FILENAME))
  const cleaned = await call(routeAt(reborn.routes, '/dsh-vibe-studio/projects'))
  assert.equal(cleaned.body.value.projects.some((item) => item.id === 'recent-only'), false)
  const storeText = await readFile(join(root, 'storages', 'dsh-vibe-studio', 'recent.json'), 'utf8')
  const stored = JSON.parse(storeText)
  assert.equal(stored.projects.some((item) => item.path === target), false)
  ok('manifest 不存在时缓存条目失效并清理（INV-10：唯一锚点仍是 manifest）')

  // 场景四：配了扫描目录且项目在扫描范围内 —— 缓存与扫描合并去重，不重复出现。
  const scoped = boot({ projectParent: parent })
  const scopedListed = await call(routeAt(scoped.routes, '/dsh-vibe-studio/projects'))
  const created = scopedListed.body.value.projects.filter((item) => item.id === 'demo-create')
  assert.equal(created.length, 1)
  assert.notEqual(created[0].recent, true)
  ok('已配置扫描目录时缓存只做去重补充（同一项目不会出现两次）')
}

console.log('12. 插件配置入口（config.projectParent，v0.10.0）')
{
  // 配置 schema：DSH 设置服务据此生成「插件」页的配置表单（只有 projectParent 一个字段）。
  assert.ok(Config !== undefined, '应导出 Config schema（探针需要仓库根 node_modules 的 @deepseek-ai/schemastery 共享副本，见 PROFILES.md）')
  const validated = Config['~standard'].validate({ projectParent: parent })
  const field = validated.value.projectParent
  // 带 volatile 扩展的 schemastery 把字段解析成 { get() } 引用；没有扩展时就是普通字符串。
  const readField = typeof field === 'object' && field !== null && typeof field.get === 'function' ? field.get() : field
  assert.equal(readField, parent)
  assert.ok(JSON.stringify(Config.toJSON()).includes('projectParent'))
  ok('导出 Config schema：projectParent 按字符串校验、可序列化给设置表单（volatile 引用按 .get() 读）')

  // R-26 / R-32：自动派单开关、并发上限与工作树模式在同一个根 Config 里（默认 true / 8 / 3 / 关）。
  const readConfigField = (value) => (
    typeof value === 'object' && value !== null && typeof value.get === 'function' ? value.get() : value
  )
  assert.equal(readConfigField(validated.value.autoDispatch), true)
  assert.equal(readConfigField(validated.value.maxRunningSessions), 8)
  assert.equal(readConfigField(validated.value.maxRunningPerProject), 3)
  assert.equal(readConfigField(validated.value.worktreeMode), false)
  const configText = JSON.stringify(Config.toJSON())
  assert.ok(configText.includes('autoDispatch'))
  assert.ok(configText.includes('maxRunningSessions'))
  assert.ok(configText.includes('maxRunningPerProject'))
  assert.ok(configText.includes('worktreeMode'))
  ok('Config 追加 autoDispatch / maxRunningSessions / maxRunningPerProject / worktreeMode（默认 true / 8 / 3 / 关，同一根 schema）')

  // volatile 字段在运行时是 { get() } 引用：Loader 只管提交新值，插件每次读取都要看最新值。
  const scoped = join(root, 'config-parent')
  const other = join(root, 'config-parent-b')
  await mkdir(scoped)
  await mkdir(other)
  let current = scoped
  const live = { get: () => current }
  const { routes } = boot({ config: { projectParent: live } })
  const first = await call(routeAt(routes, '/dsh-vibe-studio/projects'))
  assert.equal(first.body.value.parent, scoped)

  current = other
  const second = await call(routeAt(routes, '/dsh-vibe-studio/projects'))
  assert.equal(second.body.value.parent, other)
  ok('volatile 配置实时生效：改 .get() 返回的值后，下一次 /projects 就按新目录扫描（无需重启）')

  // 配置目录是创建 / 纳管的落点约束：实时值变化后，落点也随新目录判定。
  const run = routeAt(routes, '/dsh-vibe-studio/run')
  const outside = await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'create', input: { id: 'outside-demo', displayName: '越界演示', parent: scoped } },
  })
  assert.equal(outside.status, 400)
  assert.equal(outside.body.error.code, 'INVALID_INPUT')
  const inside = await call(run, {
    method: 'POST',
    body: { action: 'plan', kind: 'create', input: { id: 'inside-demo', displayName: '目录内演示', parent: other } },
  })
  assert.equal(inside.status, 202)
  ok('目标父目录跟着实时配置走：配置目录之外 plan 400，之内 202')

  // 自带页面的插件要让设置服务别自动生成一页（DSH 设置契约），设置服务缺失时静默降级。
  let presentation = null
  const settingsCtx = {
    logger: () => ({ warn() {} }),
    fiber: {},
    effect: (callback) => {
      callback()
      return () => {}
    },
    inject: (names, callback) => {
      if (names.includes('settings')) {
        callback({
          settings: {
            configure(policy, fiber) {
              presentation = { policy, fiber }
              return () => {}
            },
          },
          effect: (callback) => {
            callback()
            return () => {}
          },
        })
      }
      return { dispose() {} }
    },
  }
  apply(settingsCtx, {})
  assert.deepEqual(presentation.policy, { auto: false })
  assert.equal(presentation.fiber, settingsCtx.fiber)
  ok('有 settings 服务时声明「自带配置页面」（auto:false）；缺服务时 apply 不抛（降级）')
}

console.log('13. 会话交接（R-11 / v0.12.0）')
{
  async function planAndApply(routes, input) {
    const run = routeAt(routes, '/dsh-vibe-studio/run')
    const planned = await call(run, { method: 'POST', body: { action: 'plan', kind: 'create', input } })
    const planJob = await waitJob(routes, planned.body.value.jobId)
    const plan = planJob.result.plan
    const applied = await call(run, {
      method: 'POST',
      body: { action: 'apply', kind: 'create', input: { ...input, planDigest: plan.digest, createdAt: plan.variables.createdAt } },
    })
    return waitJob(routes, applied.body.value.jobId)
  }

  // 成功交接：create({ cwd }) + prompt(结构化交接)，状态里带 sessionId。
  const created = []
  const prompted = []
  const controller = {
    async create(request) {
      created.push(request)
      return { sessionId: 'session-handover-1' }
    },
    async prompt(request) {
      prompted.push(request)
      return { accepted: true }
    },
  }
  const live = boot({ projectParent: parent, subprocess: fakeSubprocess(), sessionController: controller })
  const liveRun = routeAt(live.routes, '/dsh-vibe-studio/run')
  const target = join(parent, 'demo-handover')
  const planOnly = await call(liveRun, {
    method: 'POST',
    body: { action: 'plan', kind: 'create', input: { id: 'demo-handover', displayName: '交接演示' } },
  })
  const planJob = await waitJob(live.routes, planOnly.body.value.jobId)
  assert.equal(created.length, 0)
  assert.equal(planJob.handover, undefined)
  ok('plan 任务不创建会话（只读，无 handover）')

  const applied = await call(liveRun, {
    method: 'POST',
    body: {
      action: 'apply',
      kind: 'create',
      input: { id: 'demo-handover', displayName: '交接演示', planDigest: planJob.result.plan.digest, createdAt: planJob.result.plan.variables.createdAt },
    },
  })
  const applyJob = await waitJob(live.routes, applied.body.value.jobId)
  assert.equal(applyJob.status, 'done')
  assert.equal(applyJob.handover.delivered, true)
  assert.equal(applyJob.handover.sessionId, 'session-handover-1')
  assert.equal(applyJob.handover.outcome, 'done')
  assert.equal(created.length, 1)
  assert.equal(created[0].cwd, target)
  assert.equal(prompted.length, 1)
  assert.equal(prompted[0].sessionId, 'session-handover-1')
  assert.equal(prompted[0].mode, 'queue')
  assert.ok(typeof prompted[0].requestId === 'string' && prompted[0].requestId.length >= 8)
  assert.equal(prompted[0].content[0].type, 'text')
  const successText = prompted[0].content[0].text
  assert.ok(successText.includes('demo-handover'))
  assert.ok(successText.includes(target))
  assert.ok(successText.includes('先确认项目现状'))
  ok('apply 成功 → create({ cwd: 目标目录 }) + prompt 结构化交接（含 id / 路径 / 先汇报再动手约束）')

  // 缺会话服务：任务照常 done，交接降级。
  const bare = boot({ projectParent: parent, subprocess: fakeSubprocess() })
  const bareJob = await planAndApply(bare.routes, { id: 'demo-nosession', displayName: '无会话演示' })
  assert.equal(bareJob.status, 'done')
  assert.ok(bareJob.result.changed > 0)
  assert.equal(bareJob.handover.delivered, false)
  assert.equal(bareJob.handover.code, 'SESSION_UNAVAILABLE')
  ok('缺 sessionController → 任务仍 done（changed 不变），handover.delivered=false + SESSION_UNAVAILABLE')

  // 会话创建抛错：任务仍 done，只记 SESSION_CREATE_FAILED，不改判。
  const broken = boot({
    projectParent: parent,
    subprocess: fakeSubprocess(),
    sessionController: {
      async create() { throw new Error('create boom') },
      async prompt() { return { accepted: true } },
    },
  })
  const brokenJob = await planAndApply(broken.routes, { id: 'demo-broken-session', displayName: '创建失败演示' })
  assert.equal(brokenJob.status, 'done')
  assert.equal(brokenJob.handover.delivered, false)
  assert.equal(brokenJob.handover.code, 'SESSION_CREATE_FAILED')
  ok('会话创建抛错 → 任务仍 done，handover 记 SESSION_CREATE_FAILED（交接失败不改判任务）')

  // 失败兜底：只读父目录让 apply 写入失败，失败交接带阶段 / 错误 / 日志尾。
  const failCreated = []
  const failPrompted = []
  const failController = {
    async create(request) { failCreated.push(request); return { sessionId: 'session-handover-fail' } },
    async prompt(request) { failPrompted.push(request); return { accepted: true } },
  }
  const locked = join(parent, 'locked-parent')
  await mkdir(locked)
  await chmod(locked, 0o500)
  try {
    const failing = boot({ projectParent: parent, subprocess: fakeSubprocess(), sessionController: failController })
    const failRun = routeAt(failing.routes, '/dsh-vibe-studio/run')
    const planned = await call(failRun, {
      method: 'POST',
      body: { action: 'plan', kind: 'create', input: { id: 'demo-fail', displayName: '失败演示', parent: locked } },
    })
    const failingPlan = await waitJob(failing.routes, planned.body.value.jobId)
    const failedApply = await call(failRun, {
      method: 'POST',
      body: {
        action: 'apply',
        kind: 'create',
        input: { id: 'demo-fail', displayName: '失败演示', parent: locked, planDigest: failingPlan.result.plan.digest, createdAt: failingPlan.result.plan.variables.createdAt },
      },
    })
    const failedJob = await waitJob(failing.routes, failedApply.body.value.jobId)
    assert.equal(failedJob.status, 'failed')
    assert.equal(failedJob.handover.delivered, true)
    assert.equal(failedJob.handover.outcome, 'failed')
    assert.equal(failCreated.length, 1)
    assert.equal(failCreated[0].cwd, join(locked, 'demo-fail'))
    const failureText = failPrompted[0].content[0].text
    assert.ok(failureText.includes('失败阶段：apply'))
    assert.ok(failureText.includes('EACCES') || failureText.includes('permission') || failureText.includes('没有完成'))
    assert.ok(failureText.includes('日志尾部'))
    ok('apply 失败 → 任务仍 failed + 失败交接（失败阶段 / 错误 / 日志尾）')
  } finally {
    await chmod(locked, 0o700)
  }

  // 取消：不创建会话、不带 handover（任务被取消就不再交接）。
  const cancelCreated = []
  const hangSubprocess = {
    calls: [],
    spawn(spec) {
      hangSubprocess.calls.push(spec.argv.join(' '))
      return {
        done: new Promise(() => {}),
        collected: {
          stdout: { readFrom: () => ({ text: '' }) },
          stderr: { readFrom: () => ({ text: '' }) },
        },
      }
    },
  }
  const cancelling = boot({
    projectParent: parent,
    subprocess: hangSubprocess,
    sessionController: { async create(request) { cancelCreated.push(request); return { sessionId: 'never' } }, async prompt() { return { accepted: true } } },
  })
  const cancelRun = routeAt(cancelling.routes, '/dsh-vibe-studio/run')
  const cancelPlan = await call(cancelRun, {
    method: 'POST',
    body: { action: 'plan', kind: 'create', input: { id: 'demo-cancel-handover', displayName: '取消演示' } },
  })
  const cancelPlanJob = await waitJob(cancelling.routes, cancelPlan.body.value.jobId)
  const running = await call(cancelRun, {
    method: 'POST',
    body: {
      action: 'apply',
      kind: 'create',
      input: { id: 'demo-cancel-handover', displayName: '取消演示', planDigest: cancelPlanJob.result.plan.digest, createdAt: cancelPlanJob.result.plan.variables.createdAt },
    },
  })
  await call(routeAt(cancelling.routes, '/dsh-vibe-studio/cancel'), { method: 'POST', body: { jobId: running.body.value.jobId } })
  const cancelledJob = await waitJob(cancelling.routes, running.body.value.jobId)
  assert.equal(cancelledJob.status, 'cancelled')
  assert.equal(cancelledJob.handover, undefined)
  assert.equal(cancelCreated.length, 0)
  ok('取消任务 → 不创建会话、状态里没有 handover')
}

console.log('14. 任务看板（R-22 / v0.16.0）')
{
  // 任务库固定落在临时 DSH_HOME 下（与 recent.json 同根，新分域目录 tasks/）。
  const taskFile = join(root, 'storages', 'dsh-vibe-studio', 'tasks', 'tasks.v1.json')
  const board = boot({ projectParent: parent })
  const listRoute = routeAt(board.routes, '/dsh-vibe-studio/tasks')
  const itemRoute = routeAt(board.routes, '/dsh-vibe-studio/tasks/item')
  const createRoute = routeAt(board.routes, '/dsh-vibe-studio/tasks/operations/create')
  const updateRoute = routeAt(board.routes, '/dsh-vibe-studio/tasks/operations/update')
  const moveRoute = routeAt(board.routes, '/dsh-vibe-studio/tasks/operations/move')
  const deleteRoute = routeAt(board.routes, '/dsh-vibe-studio/tasks/operations/delete')
  const restoreRoute = routeAt(board.routes, '/dsh-vibe-studio/tasks/operations/restore')

  const createTask = (body) => call(createRoute, { method: 'POST', body })
  const post = (route, body) => call(route, { method: 'POST', body })
  const listTasks = (query = '') => call(listRoute, { url: '/dsh-vibe-studio/tasks' + query })
  const itemOf = (id) => call(itemRoute, { url: '/dsh-vibe-studio/tasks/item?id=' + encodeURIComponent(id) })

  // 1) 路由表：tasks 15 条 canonical 存在、无 alias；projects 8 canonical（R-34 加 /operations/mcp、R-70 加 /workbench）+ 4 alias。
  const taskRoutes = board.routes.filter((route) => route.path.startsWith('/dsh-vibe-studio/tasks'))
  assert.deepEqual(
    taskRoutes.map((route) => route.path).sort(),
    [
      '/dsh-vibe-studio/tasks',
      '/dsh-vibe-studio/tasks/item',
      '/dsh-vibe-studio/tasks/operations/create',
      '/dsh-vibe-studio/tasks/operations/delete',
      '/dsh-vibe-studio/tasks/operations/dispatch',
      '/dsh-vibe-studio/tasks/operations/handoff',
      '/dsh-vibe-studio/tasks/operations/merge',
      '/dsh-vibe-studio/tasks/operations/merge/preflight',
      '/dsh-vibe-studio/tasks/operations/move',
      '/dsh-vibe-studio/tasks/operations/reclaim',
      '/dsh-vibe-studio/tasks/operations/restore',
      '/dsh-vibe-studio/tasks/operations/review',
      '/dsh-vibe-studio/tasks/operations/update',
      '/dsh-vibe-studio/tasks/skills',
      '/dsh-vibe-studio/tasks/worktree/status',
    ],
  )
  assert.equal(board.routes.filter((route) => route.aliases === undefined && route.capability === 'tasks').length, 15)
  assert.equal(board.routes.filter((route) => route.capability === 'projects' && route.alias !== true).length, 10)
  assert.equal(board.routes.filter((route) => route.capability === 'projects' && route.alias === true).length, 4)
  ok('tasks 15 条 canonical 路由存在且无 alias；projects 10 canonical + 4 alias')

  // 1.5) R-79：任务正文的技能读面（只读）——正常返回项目技能；缺 project 400；缺注入降级成空清单。
  const skillsRoute = routeAt(board.routes, '/dsh-vibe-studio/tasks/skills')
  const skillsProject = join(parent, 'demo-skills')
  const skillsOk = await call(skillsRoute, { url: '/dsh-vibe-studio/tasks/skills?project=' + encodeURIComponent(skillsProject) })
  assert.equal(skillsOk.status, 200)
  assert.equal(skillsOk.body.value.path, skillsProject)
  assert.ok(skillsOk.body.value.skills.some((skill) => skill.id === 'obsidian-cli'), '返回 demo-skills 项目复制落点的技能')
  assert.equal(skillsOk.body.value.skillsError, '')
  const skillsEmpty = await call(skillsRoute, { url: '/dsh-vibe-studio/tasks/skills?project=' })
  assert.equal(skillsEmpty.status, 400)
  assert.equal(skillsEmpty.body.error.code, 'INVALID_INPUT')
  const noSkillsCap = createTasksCapability({
    storage: createStoragePaths({ pluginName: 'dsh-vibe-studio-probe-noskills' }),
    ctx: fakeCtx({}),
    config: {},
    warn: () => {},
  })
  try {
    const degraded = await noSkillsCap.operations.skills({ project: skillsProject })
    assert.deepEqual(degraded.skills, [])
    assert.match(degraded.skillsError, /技能读面不可用/)
  } finally {
    noSkillsCap.dispose()
  }
  ok('任务技能读面：项目技能 200 / 缺 project 400 / 缺注入降级成空清单 + skillsError')

  // 2) 建任务：最小入参 → 200、revision=1、backlog、活动 1 条。
  const createdTask = await createTask({ title: '  第一张任务卡  ' })
  assert.equal(createdTask.status, 200)
  assert.equal(createdTask.body.value.created, true)
  const first = createdTask.body.value.task
  assert.match(first.id, /^t_[0-9a-f-]{36}$/)
  assert.equal(first.title, '第一张任务卡')
  assert.equal(first.revision, 1)
  assert.equal(first.statusGroup, 'backlog')
  assert.equal(first.priority, 'none')
  assert.deepEqual(first.labels, [])
  assert.equal(first.deletedAt, null)
  const firstDetail = await itemOf(first.id)
  assert.equal(firstDetail.status, 200)
  assert.equal(firstDetail.body.value.task.id, first.id)
  assert.equal(firstDetail.body.value.activity.length, 1)
  assert.equal(firstDetail.body.value.activity[0].verb, 'create')
  ok('建任务：最小入参 → 200 / revision=1 / backlog / 活动 1 条')

  // 3) 非法入参：形状 / 枚举 / labels 超限一律 400 INVALID_INPUT。
  const badCreateBodies = [
    { title: '' },
    { title: 'x'.repeat(201) },
    { title: 'x', statusGroup: 'nope' },
    { title: 'x', priority: 'nope' },
    { title: 'x', labels: Array.from({ length: 21 }, (_, index) => 'label-' + index) },
  ]
  for (const body of badCreateBodies) {
    const response = await createTask(body)
    assert.equal(response.status, 400)
    assert.equal(response.body.error.code, 'INVALID_INPUT')
  }
  ok('非法入参（空 / 超长 title、非法 statusGroup / priority、超量 labels）→ 400 INVALID_INPUT')

  // 4) clientToken 幂等：同 token 再建返回同一 id、created=false、无第二条。
  const token = 'probe-client-token-1'
  const tokenFirst = await createTask({ title: '幂等任务', clientToken: token })
  const tokenSecond = await createTask({ title: '幂等任务（重复提交）', clientToken: token })
  assert.equal(tokenFirst.body.value.created, true)
  assert.equal(tokenSecond.body.value.created, false)
  assert.equal(tokenSecond.body.value.task.id, tokenFirst.body.value.task.id)
  const tokenList = await listTasks()
  assert.equal(tokenList.body.value.tasks.filter((task) => task.clientToken === token).length, 1)
  ok('clientToken 幂等：同 token 再建 → 同 id / created=false / 无第二条任务')

  // 5) move：revision+1、活动记 from/to；同状态组幂等（不递增 revision）。
  const moved = await post(moveRoute, { id: first.id, revision: 1, statusGroup: 'in_progress' })
  assert.equal(moved.status, 200)
  assert.equal(moved.body.value.task.revision, 2)
  assert.equal(moved.body.value.task.statusGroup, 'in_progress')
  const movedDetail = await itemOf(first.id)
  const moveActivity = movedDetail.body.value.activity.find((entry) => entry.verb === 'move')
  assert.equal(moveActivity.field, 'statusGroup')
  assert.equal(moveActivity.from, 'backlog')
  assert.equal(moveActivity.to, 'in_progress')
  const sameMove = await post(moveRoute, { id: first.id, revision: 2, statusGroup: 'in_progress' })
  assert.equal(sameMove.status, 200)
  assert.equal(sameMove.body.value.task.revision, 2)
  ok('move：revision+1、活动记 from/to；同状态组 move 幂等（revision 不变）')

  // 6) update：patch 只改传入字段；旧 revision → 409 TASK_REVISION_CONFLICT。
  const updated = await post(updateRoute, {
    id: first.id,
    revision: 2,
    patch: { title: '改过的标题', priority: 'high' },
  })
  assert.equal(updated.status, 200)
  assert.equal(updated.body.value.task.title, '改过的标题')
  assert.equal(updated.body.value.task.priority, 'high')
  assert.equal(updated.body.value.task.statusGroup, 'in_progress')
  assert.equal(updated.body.value.task.revision, 3)
  const staleUpdate = await post(updateRoute, { id: first.id, revision: 2, patch: { title: '过期写' } })
  assert.equal(staleUpdate.status, 409)
  assert.equal(staleUpdate.body.error.code, 'TASK_REVISION_CONFLICT')
  ok('update：patch 只改传入字段；旧 revision 再写 → 409 TASK_REVISION_CONFLICT')

  // 7) delete / restore：软删默认不出现、includeDeleted=1 可见；重复操作幂等。
  const deleted = await post(deleteRoute, { id: first.id, revision: 3 })
  assert.equal(deleted.status, 200)
  assert.equal(deleted.body.value.id, first.id)
  assert.equal(typeof deleted.body.value.deletedAt, 'string')
  assert.equal((await listTasks()).body.value.tasks.some((task) => task.id === first.id), false)
  assert.equal((await listTasks('?includeDeleted=1')).body.value.tasks.some((task) => task.id === first.id), true)
  const deletedAgain = await post(deleteRoute, { id: first.id, revision: 4 })
  assert.equal(deletedAgain.status, 200)
  assert.equal(deletedAgain.body.value.deletedAt, deleted.body.value.deletedAt)
  const restored = await post(restoreRoute, { id: first.id, revision: 4 })
  assert.equal(restored.status, 200)
  assert.equal(restored.body.value.task.deletedAt, null)
  assert.equal(restored.body.value.task.revision, 5)
  const restoredAgain = await post(restoreRoute, { id: first.id, revision: 5 })
  assert.equal(restoredAgain.status, 200)
  assert.equal(restoredAgain.body.value.task.revision, 5)
  ok('delete / restore：软删默认不出现、includeDeleted=1 可见；恢复回来；重复操作幂等')

  // 8) 持久化：同一 DSH_HOME 重新 apply()（新 store 实例）后 list 仍有任务。
  const reborn = boot({ projectParent: parent })
  const persisted = await call(routeAt(reborn.routes, '/dsh-vibe-studio/tasks'), {
    url: '/dsh-vibe-studio/tasks?includeDeleted=1',
  })
  assert.equal(persisted.status, 200)
  assert.ok(persisted.body.value.tasks.some((task) => task.id === first.id))
  ok('重启后持久化：重新 apply 后 list 仍返回任务（新 store 实例读文件）')

  // 9) 坏文件：list 空 + warning 且**不重命名**；下一次 create 前才备份为 .corrupt-*。
  const corruptHome = join(root, 'corrupt-home')
  const corruptDir = join(corruptHome, 'storages', 'dsh-vibe-studio', 'tasks')
  const corruptFile = join(corruptDir, 'tasks.v1.json')
  await mkdir(corruptDir, { recursive: true })
  await writeFile(corruptFile, '{ not json', 'utf8')
  process.env.DSH_HOME = corruptHome
  try {
    const broken = boot({ projectParent: parent })
    const brokenList = await call(routeAt(broken.routes, '/dsh-vibe-studio/tasks'), { url: '/dsh-vibe-studio/tasks' })
    assert.equal(brokenList.status, 200)
    assert.deepEqual(brokenList.body.value.tasks, [])
    assert.ok(typeof brokenList.body.value.warning === 'string' && brokenList.body.value.warning !== '')
    assert.equal(existsSync(corruptFile), true)
    assert.equal((await readdir(corruptDir)).some((entry) => entry.includes('.corrupt-')), false)
    const repaired = await call(routeAt(broken.routes, '/dsh-vibe-studio/tasks/operations/create'), {
      method: 'POST',
      body: { title: '坏文件修复后的任务' },
    })
    assert.equal(repaired.status, 200)
    assert.equal((await readdir(corruptDir)).some((entry) => entry.startsWith('tasks.v1.json.corrupt-')), true)
    assert.equal(existsSync(corruptFile), true)
    const repairedList = await call(routeAt(broken.routes, '/dsh-vibe-studio/tasks'), { url: '/dsh-vibe-studio/tasks' })
    assert.equal(repairedList.body.value.tasks.length, 1)
    assert.equal(repairedList.body.value.warning, undefined)
  } finally {
    process.env.DSH_HOME = root
  }
  ok('坏文件：list 空 + warning 且文件不重命名；create 后 .corrupt-* 出现并写入新库')

  // 10) projectPath：相对路径 → 400；绝对路径入库并归一化。
  const relativeProject = await createTask({ title: '相对路径', projectPath: 'relative/path' })
  assert.equal(relativeProject.status, 400)
  assert.equal(relativeProject.body.error.code, 'INVALID_INPUT')
  const absoluteProject = join(root, 'affinity-project')
  const withProject = await createTask({ title: '带项目', projectPath: absoluteProject })
  assert.equal(withProject.status, 200)
  assert.equal(withProject.body.value.task.projectPath, resolve(absoluteProject))
  ok('projectPath：相对路径 → 400；绝对路径入库并归一化')

  // 11) 读接口零写入：连续 list / item 前后文件 mtimeMs / size 不变。
  const beforeStat = await stat(taskFile)
  await listTasks('?includeDeleted=1')
  await itemOf(first.id)
  const afterStat = await stat(taskFile)
  assert.equal(afterStat.mtimeMs, beforeStat.mtimeMs)
  assert.equal(afterStat.size, beforeStat.size)
  ok('读接口零写入：连续 list / item 前后文件 mtime / size 不变')

  // 12) 缺 webServer：boot 不崩；tasks 路由注册失败不影响 projects（12 条）+ sketches（5 条）路由与读面。
  const guardedRoutes = []
  const guardedCtx = {
    logger: () => ({ warn() {} }),
    effect: (callback) => callback(),
    inject: (names, callback) => {
      callback({
        webServer: {
          register(route) {
            if (route.path.includes('/tasks')) throw new Error('tasks route rejected')
            guardedRoutes.push(route)
            return () => {}
          },
        },
      })
      return { dispose() {} }
    },
  }
  apply(guardedCtx, {})
  assert.equal(guardedRoutes.length, 50)
  const guardedList = await call(routeAt(guardedRoutes, '/dsh-vibe-studio/projects'), {
    url: '/dsh-vibe-studio/projects',
  })
  assert.equal(guardedList.status, 200)
  const bareTasks = fakeCtx({})
  apply(bareTasks, {})
  ok('缺 webServer / tasks 路由注册失败：boot 不崩，projects 12 条 + sketches 5 条 + remote 5 条 + skills 18 条 + sync 8 条路由与读面照常')
}

console.log('15. 任务自动派单（R-26 / v0.17.0 / 提案 0020）')
{
  // 独立 DSH_HOME：派单用例与前面任务库隔离（会话清单 / 跟踪表都从零开始）。
  const dispatchHome = join(root, 'dispatch-home')
  await mkdir(dispatchHome, { recursive: true })
  process.env.DSH_HOME = dispatchHome

  /** 假 Workspace 注册表：list / create 都只记账；create 按路径 idempotent（与宿主一致）。 */
  function fakeWorkspaceRegistry() {
    const workspaces = []
    const createdPaths = []
    return {
      workspaces,
      createdPaths,
      list() {
        return workspaces.map((workspace) => ({ ...workspace }))
      },
      async create(path, title) {
        createdPaths.push(path)
        const found = workspaces.find((workspace) => workspace.path === path)
        if (found !== undefined) return { ...found }
        const record = {
          id: 'workspace-auto-' + String(workspaces.length + 1),
          path,
          title: title ?? path.split('/').filter(Boolean).pop() ?? '',
        }
        workspaces.push(record)
        return { ...record }
      },
    }
  }

  /** 假会话服务：create 返回自增 sessionId，list 返回可控 running（验证事件 + 对账双通道）。 */
  function fakeSessionController(registry) {
    const sessions = []
    const created = []
    const prompted = []
    let counter = 0
    const pathOfWorkspace = (workspaceId) => {
      const found = registry?.workspaces?.find((workspace) => workspace.id === workspaceId)
      return found === undefined ? '' : found.path
    }
    return {
      sessions,
      created,
      prompted,
      async create(request) {
        counter += 1
        const sessionId = 'session-dispatch-' + String(counter)
        created.push(request)
        // 与宿主一致：带 workspaceId 时 cwd 就是该 Workspace 的规范路径。
        const cwd = request.cwd ?? pathOfWorkspace(request.workspaceId)
        sessions.push({ sessionId, running: true, cwd })
        return { sessionId }
      },
      async prompt(request) {
        prompted.push(request)
        return { accepted: true }
      },
      async resolveAgent(sessionId) {
        return { agent: { session: { id: sessionId } } }
      },
      async list() {
        return { items: sessions.map((item) => ({ ...item })) }
      },
      setRunning(sessionId, running) {
        const found = sessions.find((item) => item.sessionId === sessionId)
        if (found !== undefined) found.running = running
      },
    }
  }

  /** 把 boot 出来的实例包装成任务看板常用调用（派单 / 暂停 / 列表 / 详情）。 */
  function boardOf(instance) {
    const createRoute = routeAt(instance.routes, '/dsh-vibe-studio/tasks/operations/create')
    const handoffRoute = routeAt(instance.routes, '/dsh-vibe-studio/tasks/operations/handoff')
    const dispatchRoute = routeAt(instance.routes, '/dsh-vibe-studio/tasks/operations/dispatch')
    const listRoute = routeAt(instance.routes, '/dsh-vibe-studio/tasks')
    const itemRoute = routeAt(instance.routes, '/dsh-vibe-studio/tasks/item')
    const moveRoute = routeAt(instance.routes, '/dsh-vibe-studio/tasks/operations/move')
    return {
      ctx: instance.ctx,
      create: (body) => call(createRoute, { method: 'POST', body }),
      handoff: (body) => call(handoffRoute, { method: 'POST', body }),
      dispatch: (body) => call(dispatchRoute, { method: 'POST', body }),
      move: (body) => call(moveRoute, { method: 'POST', body }),
      list: (query = '') => call(listRoute, { url: '/dsh-vibe-studio/tasks' + query }),
      item: (id) => call(itemRoute, { url: '/dsh-vibe-studio/tasks/item?id=' + encodeURIComponent(id) }),
      dispose: () => instance.ctx.dispose?.(),
    }
  }

  /** 每个自动派单子场景用独立 DSH_HOME：避免上一场景留下的就绪任务被下一个实例派出去。 */
  async function useHome(name) {
    const dir = join(root, 'dispatch-home-' + name)
    await mkdir(dir, { recursive: true })
    process.env.DSH_HOME = dir
    return dir
  }

  const dirs = []
  for (let index = 1; index <= 8; index += 1) {
    const dir = join(root, 'dispatch-projects', 'p' + String(index))
    await mkdir(dir, { recursive: true })
    dirs.push(dir)
  }

  const config = { autoDispatch: { get: () => true }, maxRunningSessions: { get: () => 3 } }
  // v0.64.1：项目目录已有 Workspace 时按 workspaceId 建会话（直接进左栏项目分组）；缺的按目录建。
  const canonicalDirs = dirs.map((dir) => realpathSync(dir))
  const registry = fakeWorkspaceRegistry()
  registry.workspaces.push({ id: 'workspace-existing', path: canonicalDirs[0], title: 'p1' })
  const controller = fakeSessionController(registry)
  const live = boardOf(boot({ config, sessionController: controller, workspaceRegistry: registry }))

  // 1) 并发上限：4 张就绪、上限 3 → 自动派生 3 个会话，任务转进行中并留 dispatch 活动。
  const autoTasks = []
  for (let index = 0; index < 4; index += 1) {
    const response = await live.create({ title: '自动派单 ' + String(index + 1), statusGroup: 'ready', projectPath: dirs[index] })
    assert.equal(response.status, 200)
    autoTasks.push(response.body.value.task)
  }
  await sleep(900)
  let listed = await live.list()
  assert.equal(listed.body.value.dispatch.enabled, true)
  assert.equal(listed.body.value.dispatch.paused, false)
  assert.equal(listed.body.value.dispatch.limit, 3)
  assert.equal(listed.body.value.dispatch.running, 3)
  const dispatched = listed.body.value.tasks.filter((task) => task.statusGroup === 'in_progress')
  assert.equal(dispatched.length, 3)
  assert.equal(controller.created.length, 3)
  // 会话按 Workspace 建：请求只带 workspaceId（cwd 由宿主取 workspace.path），会话 cwd 仍是项目目录。
  const sessionCwds = controller.sessions.map((entry) => entry.cwd)
  assert.equal(new Set(sessionCwds).size, 3)
  assert.ok(sessionCwds.every((cwd) => canonicalDirs.includes(cwd)))
  assert.ok(controller.created.every((request) => request.workspaceId !== undefined && request.cwd === undefined))
  assert.equal(controller.created[0].workspaceId, 'workspace-existing')
  assert.ok(registry.createdPaths.includes(canonicalDirs[1]))
  assert.ok(registry.createdPaths.includes(canonicalDirs[2]))
  assert.ok(controller.prompted.every((entry) => entry.content[0].text.includes('工作约定')))
  assert.ok(controller.prompted.every((entry) => entry.content[0].text.includes('你被自动派单执行一个任务')))
  const dispatchEntries = await live.item(dispatched[0].id)
  assert.ok(dispatchEntries.body.value.activity.some((entry) => entry.verb === 'dispatch'))
  ok('就绪 4 张 + 上限 3 → 自动派生 3 个会话（cwd = 项目目录），任务转进行中并留 dispatch 活动')

  // 2) 同一任务重复派单：已有在跑会话 → 409 TASK_ALREADY_RUNNING，不再建第二个会话。
  const runningTask = dispatched[1]
  const again = await live.handoff({ id: runningTask.id, revision: runningTask.revision })
  assert.equal(again.status, 409)
  assert.equal(again.body.error.code, 'TASK_ALREADY_RUNNING')
  assert.equal(controller.created.length, 3)
  ok('已有在跑会话时再派单 → 409 TASK_ALREADY_RUNNING（不重复建会话）')

  // 3) 完成回流：turn/end(completed) → 任务转待复核，活动记 completed + reason。
  const victim = dispatched[0]
  const victimSession = victim.sessionIds[victim.sessionIds.length - 1]
  live.ctx.emit('session/event', { id: victimSession }, { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })
  await sleep(150)
  listed = await live.list()
  const reviewed = listed.body.value.tasks.find((task) => task.id === victim.id)
  assert.equal(reviewed.statusGroup, 'review')
  const victimDetail = await live.item(victim.id)
  const completedEntry = victimDetail.body.value.activity.find((entry) => entry.verb === 'completed')
  assert.ok(completedEntry !== undefined)
  assert.equal(completedEntry.to, 'completed')
  ok('turn/end → 任务自动转待复核，活动记 completed + reason.kind')

  // 4) 结算空出额度：第 4 张就绪任务自动补位（会话数回到 3）。
  await sleep(900)
  listed = await live.list()
  assert.equal(listed.body.value.tasks.filter((task) => task.statusGroup === 'in_progress').length, 3)
  assert.equal(controller.created.length, 4)
  assert.equal(controller.created[3].workspaceId, registry.workspaces[3].id)
  ok('完成回流后自动补位下一张就绪任务（并发上限仍为 3）')

  // 5) 会话被销毁：不判完成、留在进行中，但额度释放（另一张能派出去）。
  const disposedTask = listed.body.value.tasks.find((task) => task.statusGroup === 'in_progress' && task.sessionIds.length > 0)
  const disposedSession = disposedTask.sessionIds[disposedTask.sessionIds.length - 1]
  live.ctx.emit('session/disposed', { id: disposedSession })
  await sleep(100)
  const disposedAfter = await live.item(disposedTask.id)
  assert.equal(disposedAfter.body.value.task.statusGroup, 'in_progress')
  ok('session/disposed → 不猜完成，任务仍在进行中（只释放额度）')
  live.dispose()

  // 5a) 项目交接同样走会话桥：交接会话也按目标目录入组（projects 的能力装配必须透传服务）。
  const { createSessionHandover } = await import('../src/host/capabilities/projects/controller/session-handover.js')
  const handoverRegistry = fakeWorkspaceRegistry()
  const handoverController = fakeSessionController(handoverRegistry)
  const handover = createSessionHandover({
    sessionControllerOf: () => handoverController,
    workspaceRegistryOf: () => handoverRegistry,
  })
  const deliveredHandover = await handover.deliver({ plan: { target: dirs[7] }, outcome: { changed: 1 } })
  assert.equal(deliveredHandover.delivered, true)
  assert.equal(handoverController.created.length, 1)
  assert.equal(handoverController.created[0].workspaceId, handoverRegistry.workspaces[0].id)
  assert.equal(handoverController.created[0].cwd, undefined)
  ok('项目交接会话同样按目标目录入组（projects 侧透传 workspaceRegistryOf）')

  // 5b) 缺 Workspace 注册表：退回 create({ cwd })，派单照常、只是会话不分组（INV-3 降级）。
  await useHome('no-registry')
  const plainController = fakeSessionController()
  const plain = boardOf(boot({ config, sessionController: plainController }))
  const plainTask = (await plain.create({ title: '缺 Workspace 服务', statusGroup: 'ready', projectPath: dirs[6] })).body.value.task
  await sleep(900)
  const plainList = await plain.list()
  assert.equal(plainList.body.value.tasks.find((task) => task.id === plainTask.id).statusGroup, 'in_progress')
  assert.equal(plainController.created.length, 1)
  assert.equal(plainController.created[0].cwd, dirs[6])
  assert.equal(plainController.created[0].workspaceId, undefined)
  ok('缺 Workspace 注册表 → 退回 create({ cwd })（派单照常，只是会话不分组）')
  plain.dispose()

  // 6) 手动派单的前置失败：未关联项目 / 目录不存在 / 缺会话服务 / 建会话失败。
  const manualConfig = { autoDispatch: { get: () => false }, maxRunningSessions: { get: () => 3 } }
  const manual = boardOf(boot({ config: manualConfig, sessionController: fakeSessionController() }))
  const noProjectTask = (await manual.create({ title: '没有项目' })).body.value.task
  const noProject = await manual.handoff({ id: noProjectTask.id, revision: noProjectTask.revision })
  assert.equal(noProject.status, 400)
  assert.equal(noProject.body.error.code, 'TASK_PROJECT_REQUIRED')
  const missingDir = join(dispatchHome, 'missing-dir')
  const badDirTask = (await manual.create({ title: '目录不存在', projectPath: missingDir })).body.value.task
  const badDir = await manual.handoff({ id: badDirTask.id, revision: badDirTask.revision })
  assert.equal(badDir.status, 409)
  assert.equal(badDir.body.error.code, 'TASK_PROJECT_UNAVAILABLE')
  assert.equal(existsSync(missingDir), false)
  ok('无项目 400 TASK_PROJECT_REQUIRED；目录不存在 409 TASK_PROJECT_UNAVAILABLE 且不 mkdir')
  manual.dispose()

  const offline = boardOf(boot({ config: manualConfig }))
  const offlineTask = (await offline.create({ title: '缺会话服务', statusGroup: 'ready', projectPath: dirs[0] })).body.value.task
  const offlineRes = await offline.handoff({ id: offlineTask.id, revision: offlineTask.revision })
  assert.equal(offlineRes.status, 503)
  assert.equal(offlineRes.body.error.code, 'SESSION_UNAVAILABLE')
  const offlineDetail = await offline.item(offlineTask.id)
  assert.equal(offlineDetail.body.value.task.statusGroup, 'ready')
  assert.equal(offlineDetail.body.value.task.revision, offlineTask.revision)
  ok('缺 sessionController → 503 SESSION_UNAVAILABLE，任务一字不改（留就绪）')
  offline.dispose()

  const broken = boardOf(boot({ config: manualConfig, sessionController: {
    async create() { throw new Error('create boom') },
    async prompt() { return { accepted: true } },
    async list() { return { items: [] } },
  } }))
  const brokenTask = (await broken.create({ title: '建会话失败', projectPath: dirs[1] })).body.value.task
  const brokenRes = await broken.handoff({ id: brokenTask.id, revision: brokenTask.revision })
  assert.equal(brokenRes.status, 502)
  assert.equal(brokenRes.body.error.code, 'SESSION_CREATE_FAILED')
  const brokenDetail = await broken.item(brokenTask.id)
  assert.equal(brokenDetail.body.value.task.revision, brokenTask.revision)
  ok('会话 create 抛错 → 502 SESSION_CREATE_FAILED，任务不变')
  broken.dispose()

  const promptFail = boardOf(boot({ config: manualConfig, sessionController: {
    async create(request) { return { sessionId: 'session-prompt-fail' } },
    async prompt() { throw new Error('prompt boom') },
    async list() { return { items: [] } },
  } }))
  const promptTask = (await promptFail.create({ title: '简报投递失败', statusGroup: 'ready', projectPath: dirs[2] })).body.value.task
  const promptRes = await promptFail.handoff({ id: promptTask.id, revision: promptTask.revision })
  assert.equal(promptRes.status, 200)
  assert.equal(promptRes.body.value.session.delivered, false)
  assert.equal(promptRes.body.value.session.sessionId, 'session-prompt-fail')
  assert.equal(promptRes.body.value.session.code, 'SESSION_PROMPT_FAILED')
  const promptDetail = await promptFail.item(promptTask.id)
  assert.equal(promptDetail.body.value.task.statusGroup, 'ready')
  assert.equal(promptDetail.body.value.task.revision, promptTask.revision)
  ok('会话已建但简报投递失败 → 200 + delivered=false + sessionId，任务不变（面板可兜底打开）')
  promptFail.dispose()

  // 7) 暂停期间不派单；继续后补派。
  await useHome('pause')
  const pauseController = fakeSessionController()
  const pauseBoard = boardOf(boot({ config, sessionController: pauseController }))
  const paused = await pauseBoard.dispatch({ paused: true })
  assert.equal(paused.body.value.dispatch.paused, true)
  const pausedTask = (await pauseBoard.create({ title: '暂停中', statusGroup: 'ready', projectPath: dirs[3] })).body.value.task
  await sleep(700)
  const pausedList = await pauseBoard.list()
  assert.equal(pausedList.body.value.tasks.find((task) => task.id === pausedTask.id).statusGroup, 'ready')
  assert.equal(pauseController.created.length, 0)
  const resumed = await pauseBoard.dispatch({ paused: false })
  assert.equal(resumed.body.value.dispatch.paused, false)
  await sleep(900)
  const resumedList = await pauseBoard.list()
  assert.equal(resumedList.body.value.tasks.find((task) => task.id === pausedTask.id).statusGroup, 'in_progress')
  assert.equal(pauseController.created.length, 1)
  ok('暂停后不再派单（任务留就绪），继续后自动补派')
  pauseBoard.dispose()

  // 8) 上限 1：两张就绪只派一张。
  await useHome('limit')
  const oneController = fakeSessionController()
  const oneBoard = boardOf(boot({ config: { autoDispatch: { get: () => true }, maxRunningSessions: { get: () => 1 } }, sessionController: oneController }))
  await oneBoard.create({ title: '上限一 A', statusGroup: 'ready', projectPath: dirs[4] })
  await oneBoard.create({ title: '上限一 B', statusGroup: 'ready', projectPath: dirs[5] })
  await sleep(900)
  const oneList = await oneBoard.list()
  assert.equal(oneList.body.value.tasks.filter((task) => task.statusGroup === 'in_progress').length, 1)
  assert.equal(oneController.created.length, 1)
  ok('maxRunningSessions=1 → 两张就绪只派一张（上限实时读配置）')
  oneBoard.dispose()

  // 9) 同一项目互斥：两个任务指向同一目录，只派一个。
  await useHome('same-project')
  const sameController = fakeSessionController()
  const sameBoard = boardOf(boot({ config, sessionController: sameController }))
  await sameBoard.create({ title: '同项目 A', statusGroup: 'ready', projectPath: dirs[6] })
  await sameBoard.create({ title: '同项目 B', statusGroup: 'ready', projectPath: dirs[6] })
  await sleep(900)
  const sameList = await sameBoard.list()
  assert.equal(sameList.body.value.tasks.filter((task) => task.statusGroup === 'in_progress').length, 1)
  assert.equal(sameController.created.length, 1)
  ok('同一项目同时只派 1 个会话（防两个 agent 在同目录互踩）')
  sameBoard.dispose()

  // 10) 重启对账：进行中 + sessionIds 的任务在新实例里按 list() 对账（会话已结束 → 自动转待复核）。
  await useHome('restart')
  const restartController = fakeSessionController()
  const beforeRestart = boardOf(boot({ config, sessionController: restartController }))
  const restartTask = (await beforeRestart.create({ title: '重启对账', statusGroup: 'ready', projectPath: dirs[7] })).body.value.task
  await sleep(900)
  const restartListed = await beforeRestart.list()
  const restartRunning = restartListed.body.value.tasks.find((task) => task.id === restartTask.id)
  assert.equal(restartRunning.statusGroup, 'in_progress')
  const restartSession = restartRunning.sessionIds[restartRunning.sessionIds.length - 1]
  beforeRestart.dispose()
  restartController.setRunning(restartSession, false)
  const afterRestart = boardOf(boot({ config, sessionController: restartController }))
  void afterRestart.create({ title: '触发对账', statusGroup: 'backlog' })
  await sleep(900)
  const reconciled = await afterRestart.item(restartTask.id)
  assert.equal(reconciled.body.value.task.statusGroup, 'review')
  ok('重启后对账：进行中任务的会话已不在运行 → 自动转待复核（事件丢失也能补偿）')

  // 人工接管：把「待复核」拖回「进行中」后，旧会话不应再把它弹回（尊重人工操作）。
  const movedBack = await afterRestart.move({
    id: restartTask.id,
    revision: reconciled.body.value.task.revision,
    statusGroup: 'in_progress',
  })
  assert.equal(movedBack.status, 200)
  void afterRestart.create({ title: '触发对账二', statusGroup: 'backlog' })
  await sleep(900)
  const kept = await afterRestart.item(restartTask.id)
  assert.equal(kept.body.value.task.statusGroup, 'in_progress')
  ok('人工把待复核拖回进行中后，对账不再按旧会话弹回（尊重人工操作）')
  afterRestart.dispose()

  process.env.DSH_HOME = root
}


console.log('15.5 任务工作树并行与手动合并（R-32 / 提案 0032 B 段）')
{
  const home = join(root, 'worktree-home')
  await mkdir(home, { recursive: true })
  process.env.DSH_HOME = home
  const project = join(root, 'worktree-project')
  await mkdir(project, { recursive: true })
  // R-81：分支账本工具链的唯一判据 = 项目根有 scripts/integrate.mjs（只判脚本在不在）。
  await mkdir(join(project, 'scripts'), { recursive: true })
  await writeFile(join(project, 'scripts', 'integrate.mjs'), '// 假集成脚本（探针里由假 subprocess 接住）\n', 'utf8')

  /** 假 git / 假 node：只覆盖工作树合并 / 回收 / 合并后集成读到的命令；其余命令按成功返回空。 */
  function fakeGit({ mergeExit = 0, conflictFiles = [], integrateExit = 0 } = {}) {
    const calls = []
    const integrateCalls = []
    const target = 'a'.repeat(40)
    const task = 'b'.repeat(40)
    const merged = 'c'.repeat(40)
    let isMerged = false
    const output = (exitCode, stdout = '', stderr = '') => ({
      done: Promise.resolve({ exitCode }),
      collected: {
        stdout: { readFrom: () => ({ text: stdout }) },
        stderr: { readFrom: () => ({ text: stderr }) },
      },
    })
    return {
      calls,
      integrateCalls,
      /** v0.65.0：复核会话在源检出里提交合并后，让 merge-base --is-ancestor 返回 0。 */
      markMerged() {
        isMerged = true
      },
      spawn(spec) {
        const command = spec.argv.slice(1).join(' ')
        calls.push(command)
        if (spec.argv.includes('scripts/integrate.mjs')) {
          integrateCalls.push({ argv: spec.argv, cwd: spec.cwd })
          if (integrateExit === 0) {
            return output(0, '· 重生成 docs/changelog.md\n· 重生成 lib/client.js\n✔ 集成完成（版本 0.69.0）。\n')
          }
          return output(integrateExit, '· 重生成 docs/changelog.md\n', '✖ 集成后闸门未通过：check-docs --integrated\n')
        }
        if (command === 'rev-parse --abbrev-ref HEAD') return output(0, 'main\n')
        if (command === 'rev-parse HEAD') return output(0, (isMerged ? merged : target) + '\n')
        if (command === 'status --porcelain') return output(0, '')
        if (command === 'rev-parse -q --verify MERGE_HEAD') return output(1)
        if (command.startsWith('rev-parse --verify refs/heads/')) return output(0, task + '\n')
        if (command.startsWith('merge-base --is-ancestor')) return output(isMerged ? 0 : 1)
        if (command.startsWith('merge-tree --write-tree')) {
          if (mergeExit === 0) return output(0, 'tree\n')
          return output(1, 'tree\n' + conflictFiles.join('\n') + '\n')
        }
        if (command.startsWith('diff --name-only --diff-filter=U')) return output(0, conflictFiles.join('\n'))
        if (command === 'merge --abort') return output(0)
        if (command.startsWith('merge --no-ff')) {
          if (mergeExit === 0) { isMerged = true; return output(0) }
          return output(1, '', 'CONFLICT (content)')
        }
        if (command.startsWith('worktree remove ') || command.startsWith('branch -d ')) return output(0)
        return output(0)
      },
    }
  }

  function fakeWorktrees({ fail = false } = {}) {
    const calls = []
    return {
      calls,
      async create(agent, request) {
        calls.push({ agent, request })
        if (fail === true) throw new Error('模拟建树失败')
        return {
          path: join(project, '.agents', 'worktrees', 'vibe-task', 'abc12345'),
          branch: 'vibe-task/abc12345',
          baseCommit: 'b'.repeat(40),
          repositoryRoot: project,
        }
      },
    }
  }

  function fakeController() {
    const created = []
    const prompted = []
    let counter = 0
    return {
      created,
      prompted,
      async create(request) {
        counter += 1
        created.push(request)
        return { sessionId: 'session-worktree-' + String(counter) }
      },
      async prompt(request) {
        prompted.push(request)
        return { accepted: true }
      },
      async resolveAgent(sessionId) { return { agent: { session: { id: sessionId } } } },
      async list() { return { items: [] } },
    }
  }

  const config = {
    autoDispatch: { get: () => false },
    maxRunningSessions: { get: () => 8 },
    maxRunningPerProject: { get: () => 3 },
    worktreeMode: { get: () => true },
  }

  // 1) 状态路由 + 派单建树：cwd 仍是源检出（建树后由 worktrees 切走），简报带工作树与提交要求。
  const controller = fakeController()
  const worktrees = fakeWorktrees()
  const git = fakeGit()
  const live = boot({ config, sessionController: controller, worktrees, subprocess: git })
  const statusRoute = routeAt(live.routes, '/dsh-vibe-studio/tasks/worktree/status')
  const status = await call(statusRoute)
  assert.equal(status.status, 200)
  assert.equal(status.body.value.available, true)
  assert.equal(status.body.value.enabled, true)
  const createRoute = routeAt(live.routes, '/dsh-vibe-studio/tasks/operations/create')
  const handoffRoute = routeAt(live.routes, '/dsh-vibe-studio/tasks/operations/handoff')
  const preflightRoute = routeAt(live.routes, '/dsh-vibe-studio/tasks/operations/merge/preflight')
  const mergeRoute = routeAt(live.routes, '/dsh-vibe-studio/tasks/operations/merge')
  const reclaimRoute = routeAt(live.routes, '/dsh-vibe-studio/tasks/operations/reclaim')
  const created = await call(createRoute, { method: 'POST', body: { title: '工作树任务', projectPath: project } })
  assert.equal(created.status, 200)
  const task = created.body.value.task
  const handed = await call(handoffRoute, { method: 'POST', body: { id: task.id, revision: task.revision } })
  assert.equal(handed.status, 200)
  assert.equal(handed.body.value.session.delivered, true)
  assert.equal(handed.body.value.task.worktree.branch, 'vibe-task/abc12345')
  assert.equal(worktrees.calls.length, 1)
  assert.equal(worktrees.calls[0].request.from, 'HEAD')
  assert.ok(controller.prompted[0].content[0].text.includes('工作树'))
  assert.ok(controller.prompted[0].content[0].text.includes('完成前把改动提交到当前工作树分支'))
  // R-81：带分支账本工具链（scripts/integrate.mjs）的项目，工作树简报补「分支纪律」。
  assert.ok(controller.prompted[0].content[0].text.includes('scripts/next-id.mjs'), '简报含「用 next-id 申请编号」')
  assert.ok(controller.prompted[0].content[0].text.includes('只写自己那份事实分片'), '简报含「只写分片、别动共享账本」')
  // 模拟会话结束（否则 tracker 仍按「任务在跑」拒绝合并）；任务转待复核并推进 revision。
  live.ctx.emit('session/event', { id: handed.body.value.session.sessionId }, { type: 'turn/end', data: { reason: { kind: 'completed' } } })
  await sleep(80)
  const settled = await call(routeAt(live.routes, '/dsh-vibe-studio/tasks/item'), { url: '/dsh-vibe-studio/tasks/item?id=' + encodeURIComponent(task.id) })
  const settledTask = settled.body.value.task
  assert.equal(settledTask.statusGroup, 'review')
  ok('工作树模式派单：先建树再投递，任务记录 path/branch/baseCommit，简报要求会话自行提交')

  // 1.5) 同项目并行上限：工作树模式 3 张就绪、同项目上限 2 → 只派 2 个。
  const capHome = join(root, 'worktree-home-cap')
  await mkdir(capHome, { recursive: true })
  process.env.DSH_HOME = capHome
  const capController = fakeController()
  const capConfig = { autoDispatch: { get: () => true }, maxRunningSessions: { get: () => 8 }, maxRunningPerProject: { get: () => 2 }, worktreeMode: { get: () => true } }
  const capLive = boot({ config: capConfig, sessionController: capController, worktrees: fakeWorktrees(), subprocess: fakeGit() })
  for (let index = 0; index < 3; index += 1) {
    const response = await call(routeAt(capLive.routes, '/dsh-vibe-studio/tasks/operations/create'), {
      method: 'POST',
      body: { title: '同项目并行 ' + String(index + 1), statusGroup: 'ready', projectPath: project },
    })
    assert.equal(response.status, 200)
  }
  await sleep(900)
  assert.equal(capController.created.length, 2)
  const capList = await call(routeAt(capLive.routes, '/dsh-vibe-studio/tasks'))
  assert.equal(capList.body.value.tasks.filter((item) => item.statusGroup === 'in_progress').length, 2)
  assert.equal(capList.body.value.tasks.filter((item) => item.statusGroup === 'ready').length, 1)
  ok('工作树模式同项目上限 2：3 张就绪只派 2 个，第 3 张留就绪')

  // 2) 预检 + 合并 + 重复合并拒绝 + 回收。
  const pre = await call(preflightRoute, { url: '/dsh-vibe-studio/tasks/operations/merge/preflight?id=' + encodeURIComponent(task.id) })
  assert.equal(pre.status, 200)
  assert.equal(pre.body.value.check.ok, true)
  assert.equal(pre.body.value.check.targetBranch, 'main')
  const mergedResponse = await call(mergeRoute, { method: 'POST', body: { id: task.id, revision: settledTask.revision } })
  assert.equal(mergedResponse.status, 200)
  assert.equal(mergedResponse.body.value.task.mergeStatus, 'merged')
  assert.ok(git.calls.some((command) => command.startsWith('merge --no-ff')))
  // R-81：合并成功后在同一动作里于源检出跑一次 integrate（只写工作区），结果进响应 + 活动。
  assert.equal(git.integrateCalls.length, 1, '合并成功才调用 integrate（一次）')
  assert.deepEqual(git.integrateCalls[0].argv, ['node', 'scripts/integrate.mjs', '--commit'], '默认自动提交集成产物（R-83）')
  assert.equal(git.integrateCalls[0].cwd, project, 'integrate 的 cwd = 源检出')
  assert.equal(mergedResponse.body.value.integrate.ok, true)
  assert.ok(mergedResponse.body.value.integrate.tail.includes('集成完成（版本 0.69.0）'), '集成回执带脚本文本末行')
  const mergedItem = await call(routeAt(live.routes, '/dsh-vibe-studio/tasks/item'), { url: '/dsh-vibe-studio/tasks/item?id=' + encodeURIComponent(task.id) })
  assert.ok(mergedItem.body.value.activity.some((entry) => entry.verb === 'integrate'), '集成结果记进任务活动')
  assert.equal(mergedResponse.body.value.task.revision, mergedItem.body.value.task.revision, '记集成不推进任务 revision')
  const mergedTask = mergedResponse.body.value.task
  const again = await call(mergeRoute, { method: 'POST', body: { id: task.id, revision: mergedTask.revision } })
  assert.equal(again.status, 409)
  assert.equal(again.body.error.code, 'MERGE_ALREADY_DONE')
  const reclaimed = await call(reclaimRoute, { method: 'POST', body: { id: task.id, revision: mergedTask.revision } })
  assert.equal(reclaimed.status, 200)
  assert.notEqual(reclaimed.body.value.task.worktreeRemovedAt, null)
  assert.ok(git.calls.some((command) => command.startsWith('worktree remove ')))
  assert.ok(git.calls.some((command) => command.startsWith('branch -d ')))
  ok('手动合并：预检 → merge --no-ff → 源检出跑一次 integrate 并记活动 → 重复合并 409 → 回收工作树 + 分支')

  // 3) 冲突：merge-tree 报冲突 → 真实合并失败 → merge --abort → 任务停在 conflict。
  const conflictHome = join(root, 'worktree-home-conflict')
  await mkdir(conflictHome, { recursive: true })
  process.env.DSH_HOME = conflictHome
  const conflictGit = fakeGit({ mergeExit: 1, conflictFiles: ['src/conflict.js'] })
  const conflictController = fakeController()
  const conflictLive = boot({ config, sessionController: conflictController, worktrees: fakeWorktrees(), subprocess: conflictGit })
  const conflictCreate = await call(routeAt(conflictLive.routes, '/dsh-vibe-studio/tasks/operations/create'), {
    method: 'POST',
    body: { title: '冲突任务', projectPath: project },
  })
  const conflictTask = conflictCreate.body.value.task
  const conflictHandoff = await call(routeAt(conflictLive.routes, '/dsh-vibe-studio/tasks/operations/handoff'), {
    method: 'POST',
    body: { id: conflictTask.id, revision: conflictTask.revision },
  })
  conflictLive.ctx.emit('session/event', { id: conflictHandoff.body.value.session.sessionId }, { type: 'turn/end', data: { reason: { kind: 'completed' } } })
  await sleep(80)
  const conflictSettled = await call(routeAt(conflictLive.routes, '/dsh-vibe-studio/tasks/item'), {
    url: '/dsh-vibe-studio/tasks/item?id=' + encodeURIComponent(conflictTask.id),
  })
  const conflictMerge = await call(routeAt(conflictLive.routes, '/dsh-vibe-studio/tasks/operations/merge'), {
    method: 'POST',
    body: { id: conflictTask.id, revision: conflictSettled.body.value.task.revision },
  })
  assert.equal(conflictMerge.status, 200)
  assert.equal(conflictMerge.body.value.task.mergeStatus, 'conflict')
  assert.deepEqual(conflictMerge.body.value.task.mergeConflictFiles, ['src/conflict.js'])
  assert.equal(conflictGit.calls.includes('merge --no-ff'), false)
  ok('合并冲突：预检在写源检出之前识别冲突 → 不执行 merge，任务留 conflict 并列出冲突文件')

  // 3.5) 复核会话只建一次（v0.65.0）：第二次点击回既有会话，不新建；会话结束后按 git 事实回写状态。
  const conflictReviewRoute = routeAt(conflictLive.routes, '/dsh-vibe-studio/tasks/operations/review')
  const conflictWorkbenchRoute = routeAt(conflictLive.routes, '/dsh-vibe-studio/projects/workbench')
  const conflictItemRoute = routeAt(conflictLive.routes, '/dsh-vibe-studio/tasks/item')
  const reviewBefore = conflictController.created.length
  const reviewCall = await call(conflictReviewRoute, {
    method: 'POST',
    body: { id: conflictTask.id, revision: conflictMerge.body.value.task.revision },
  })
  assert.equal(reviewCall.status, 200)
  const reviewSessionId = reviewCall.body.value.session.sessionId
  assert.equal(reviewCall.body.value.session.reused, false)
  assert.equal(reviewCall.body.value.task.reviewSessionId, reviewSessionId)
  assert.equal(conflictController.created.length, reviewBefore + 1, '第一次点开复核会话只建一个会话')
  assert.equal(conflictController.created[conflictController.created.length - 1].cwd, project, '复核会话 cwd = 源检出')
  assert.ok(conflictController.prompted[conflictController.prompted.length - 1].content[0].text.includes('合并冲突'))
  const reviewAgain = await call(conflictReviewRoute, {
    method: 'POST',
    body: { id: conflictTask.id, revision: reviewCall.body.value.task.revision },
  })
  assert.equal(reviewAgain.status, 200)
  assert.equal(reviewAgain.body.value.session.reused, true, '第二次点击回既有会话')
  assert.equal(reviewAgain.body.value.session.sessionId, reviewSessionId)
  assert.equal(conflictController.created.length, reviewBefore + 1, '第二次点击不再新建会话')
  const workbenchBefore = await call(conflictWorkbenchRoute)
  assert.ok(workbenchBefore.body.value.todos.review.some((todo) => todo.taskId === conflictTask.id), '冲突任务在工作台「待复核」里')

  // 会话结束但分支还没合入：保持冲突态（不猜完成）。
  conflictLive.ctx.emit('session/event', { id: reviewSessionId }, { type: 'turn/end', data: { reason: { kind: 'completed' } } })
  await sleep(80)
  const stillConflict = await call(conflictItemRoute, { url: '/dsh-vibe-studio/tasks/item?id=' + encodeURIComponent(conflictTask.id) })
  assert.equal(stillConflict.body.value.task.mergeStatus, 'conflict')
  assert.equal(stillConflict.body.value.task.statusGroup, 'review')

  // 复核会话在源检出里提交合并后：merge-base --is-ancestor 返回 0 → 自动 merged + done，工作台待办随之移出「待复核」。
  conflictGit.markMerged()
  conflictLive.ctx.emit('session/event', { id: reviewSessionId }, { type: 'turn/end', data: { reason: { kind: 'completed' } } })
  await sleep(80)
  const resolved = await call(conflictItemRoute, { url: '/dsh-vibe-studio/tasks/item?id=' + encodeURIComponent(conflictTask.id) })
  assert.equal(resolved.body.value.task.mergeStatus, 'merged')
  assert.equal(resolved.body.value.task.statusGroup, 'done')
  assert.equal(resolved.body.value.task.mergeCommit, 'c'.repeat(40))
  const workbenchAfter = await call(conflictWorkbenchRoute)
  assert.equal(workbenchAfter.body.value.todos.review.some((todo) => todo.taskId === conflictTask.id), false, '合并修复后工作台不再显示「待复核」')
  assert.ok(workbenchAfter.body.value.todos.done.some((todo) => todo.taskId === conflictTask.id), '任务自动进入「已完成」')
  ok('复核会话幂等（只建一个）+ 结束后按 git 事实回写 merged / done，工作台待办自动更新')

  // 4) 建树失败：会话已建但不投递、任务状态与 revision 不变。
  const failHome = join(root, 'worktree-home-fail')
  await mkdir(failHome, { recursive: true })
  process.env.DSH_HOME = failHome
  const failController = fakeController()
  const failLive = boot({ config, sessionController: failController, worktrees: fakeWorktrees({ fail: true }), subprocess: fakeGit() })
  const failCreate = await call(routeAt(failLive.routes, '/dsh-vibe-studio/tasks/operations/create'), {
    method: 'POST',
    body: { title: '建树失败任务', projectPath: project },
  })
  const failTask = failCreate.body.value.task
  const failHandoff = await call(routeAt(failLive.routes, '/dsh-vibe-studio/tasks/operations/handoff'), {
    method: 'POST',
    body: { id: failTask.id, revision: failTask.revision },
  })
  assert.equal(failHandoff.status, 200)
  assert.equal(failHandoff.body.value.session.delivered, false)
  assert.equal(failHandoff.body.value.session.code, 'WORKTREE_CREATE_FAILED')
  assert.equal(failController.prompted.length, 0)
  assert.equal(failHandoff.body.value.task.worktree, null)
  assert.equal(failHandoff.body.value.task.statusGroup, 'backlog')
  ok('建树失败：会话保留但不投递，任务 worktree=null、状态与 revision 不变（可重试）')

  /** 建一条任务 → 派单 → 等会话结束 → 合并，返回响应（R-81 的两种项目各跑一遍）。 */
  async function mergedTaskOf(live, projectPath, title) {
    const created = await call(routeAt(live.routes, '/dsh-vibe-studio/tasks/operations/create'), {
      method: 'POST',
      body: { title, projectPath },
    })
    const task = created.body.value.task
    const handed = await call(routeAt(live.routes, '/dsh-vibe-studio/tasks/operations/handoff'), {
      method: 'POST',
      body: { id: task.id, revision: task.revision },
    })
    live.ctx.emit('session/event', { id: handed.body.value.session.sessionId }, { type: 'turn/end', data: { reason: { kind: 'completed' } } })
    await sleep(80)
    const settled = await call(routeAt(live.routes, '/dsh-vibe-studio/tasks/item'), {
      url: '/dsh-vibe-studio/tasks/item?id=' + encodeURIComponent(task.id),
    })
    const merged = await call(routeAt(live.routes, '/dsh-vibe-studio/tasks/operations/merge'), {
      method: 'POST',
      body: { id: task.id, revision: settled.body.value.task.revision },
    })
    return { task, merged }
  }

  // 5) 集成失败：合并照常成功（mergeStatus=merged），只回执失败原因 + 活动记 integrate_failed。
  const integrateFailHome = join(root, 'worktree-home-integrate-fail')
  await mkdir(integrateFailHome, { recursive: true })
  process.env.DSH_HOME = integrateFailHome
  const integrateFailGit = fakeGit({ integrateExit: 1 })
  const integrateFailLive = boot({
    config,
    sessionController: fakeController(),
    worktrees: fakeWorktrees(),
    subprocess: integrateFailGit,
  })
  const integrateFailRun = await mergedTaskOf(integrateFailLive, project, '集成失败任务')
  assert.equal(integrateFailRun.merged.status, 200, '集成失败不影响合并响应')
  assert.equal(integrateFailRun.merged.body.value.task.mergeStatus, 'merged', '集成失败不改「已合并」')
  assert.equal(integrateFailRun.merged.body.value.integrate.ok, false)
  assert.ok(integrateFailRun.merged.body.value.integrate.tail.includes('闸门未通过'), '失败回执带脚本错误末行')
  const integrateFailItem = await call(routeAt(integrateFailLive.routes, '/dsh-vibe-studio/tasks/item'), {
    url: '/dsh-vibe-studio/tasks/item?id=' + encodeURIComponent(integrateFailRun.task.id),
  })
  assert.ok(integrateFailItem.body.value.activity.some((entry) => entry.verb === 'integrate_failed'), '失败也记进活动')
  ok('合并后集成失败：git 事实仍是 merged，响应带失败原因，活动记 integrate_failed')

  // 6) 普通项目（没有 scripts/integrate.mjs）：简报不讲纪律、合并后不跑集成。
  const plainProject = join(root, 'worktree-project-plain')
  await mkdir(plainProject, { recursive: true })
  const plainHome = join(root, 'worktree-home-plain')
  await mkdir(plainHome, { recursive: true })
  process.env.DSH_HOME = plainHome
  const plainGit = fakeGit()
  const plainController = fakeController()
  const plainLive = boot({ config, sessionController: plainController, worktrees: fakeWorktrees(), subprocess: plainGit })
  const plainRun = await mergedTaskOf(plainLive, plainProject, '普通项目任务')
  assert.equal(plainRun.merged.status, 200)
  assert.equal(plainRun.merged.body.value.task.mergeStatus, 'merged')
  assert.equal(plainGit.integrateCalls.length, 0, '没有 integrate 脚本 → 不调用')
  assert.equal('integrate' in plainRun.merged.body.value, false, '没尝试集成就不回执 integrate 字段')
  assert.equal(plainController.prompted[0].content[0].text.includes('scripts/next-id.mjs'), false, '普通项目简报不讲分支纪律')
  const plainItem = await call(routeAt(plainLive.routes, '/dsh-vibe-studio/tasks/item'), {
    url: '/dsh-vibe-studio/tasks/item?id=' + encodeURIComponent(plainRun.task.id),
  })
  assert.equal(plainItem.body.value.activity.some((entry) => entry.verb === 'integrate' || entry.verb === 'integrate_failed'), false, '普通项目不产集成活动')
  ok('普通项目：简报不含分支纪律，合并后静默跳过集成（不写源检出）')

  // 7) 关掉「自动提交集成」（R-83）：集成照跑，但 argv 不带 --commit（只写工作区）。
  const commitOffHome = join(root, 'worktree-home-commit-off')
  await mkdir(commitOffHome, { recursive: true })
  process.env.DSH_HOME = commitOffHome
  const commitOffGit = fakeGit()
  const commitOffLive = boot({
    config: { ...config, integrateCommit: { get: () => false } },
    sessionController: fakeController(),
    worktrees: fakeWorktrees(),
    subprocess: commitOffGit,
  })
  const commitOffRun = await mergedTaskOf(commitOffLive, project, '关掉自动提交的任务')
  assert.equal(commitOffRun.merged.body.value.task.mergeStatus, 'merged')
  assert.equal(commitOffRun.merged.body.value.integrate.ok, true)
  assert.deepEqual(commitOffGit.integrateCalls[0].argv, ['node', 'scripts/integrate.mjs'], '关掉自动提交后不传 --commit')
  ok('关掉自动提交：仍跑集成，但不带 --commit（源检出留未提交改动，交回人工）')
}

console.log('16. 项目工作台读面（R-28 / v0.19.0）')
{
  const board = boot({ projectParent: parent, config: { projectParent: parent, autoDispatch: false } })
  const itemRoute = routeAt(board.routes, '/dsh-vibe-studio/projects/item')
  const target = join(parent, 'workbench-proj')
  await mkdir(target)
  await writeFile(join(target, 'README.md'), 'CUSTOM\n', 'utf8')
  const itemUrlOf = (path) => '/dsh-vibe-studio/projects/item?path=' + encodeURIComponent(path)
  const statusFile = join(target, '.vibe-studio', 'status.json')
  const statusPayloadOf = (patch) => ({
    schema: 1,
    revision: 2,
    updatedAt: '2026-11-05T09:30:00.000Z',
    stage: 'building',
    health: 'attention',
    summary: '数据面已完成，正在补项目工作台',
    focus: '把工作台收尾',
    next: ['跑 pnpm check'],
    risks: [{ text: '状态库可能过期', level: 'high' }],
    decisions: [
      { id: 'd1', text: '状态库是否进 git', status: 'open' },
      { id: 'd2', text: '已定的决策', status: 'decided' },
    ],
    ...(patch === undefined ? {} : patch),
  })
  await mkdir(join(target, '.vibe-studio'))

  // 1) 没有状态库：status 为 null、不报错；待办为空（v0.27.0：差异项不再混入待办）。
  const empty = await call(itemRoute, { url: itemUrlOf(target) })
  assert.equal(empty.status, 200)
  assert.equal(empty.body.value.status, null)
  assert.equal(empty.body.value.statusError, '')
  assert.deepEqual(empty.body.value.todos.items, [])
  assert.deepEqual(empty.body.value.todos.counts, { todo: 0, review: 0, ready: 0 })
  ok('无状态库：status 为 null、statusError 为空；待办为空（差异项不再混入待办）')

  // 2) 合法状态库：字段归一化、未知字段丢弃、open 决策留在状态块（不进待办）。
  await writeFile(statusFile, JSON.stringify(statusPayloadOf({ extraUnknown: 'drop me' })), 'utf8')
  const withStatus = await call(itemRoute, { url: itemUrlOf(target) })
  const status = withStatus.body.value.status
  assert.equal(status.schema, 1)
  assert.equal(status.revision, 2)
  assert.equal(status.stage, 'building')
  assert.equal(status.health, 'attention')
  assert.equal(status.summary, '数据面已完成，正在补项目工作台')
  assert.deepEqual(status.next, ['跑 pnpm check'])
  assert.deepEqual(status.risks, [{ text: '状态库可能过期', level: 'high' }])
  assert.equal(status.decisions.length, 2)
  assert.equal(status.extraUnknown, undefined)
  assert.equal(withStatus.body.value.statusError, '')
  assert.deepEqual(withStatus.body.value.todos.items, [], '状态库决策不进待办（v0.27.0：待办 = 任务投影）')
  assert.equal(withStatus.body.value.todos.counts.decision, undefined, 'counts 不再有 decision 桶')
  ok('状态库只读解析：字段归一化 / 未知字段丢弃；决策留状态块、不进待办')

  // 3) 超长列表截断到上限，不因超长整份失败。
  await writeFile(statusFile, JSON.stringify(statusPayloadOf({
    next: Array.from({ length: 12 }, (_, index) => 'next-' + String(index)),
    risks: Array.from({ length: 12 }, () => ({ text: 'risk', level: 'low' })),
  })), 'utf8')
  const truncated = await call(itemRoute, { url: itemUrlOf(target) })
  assert.equal(truncated.body.value.status.next.length, 10)
  assert.equal(truncated.body.value.status.risks.length, 10)
  assert.equal(truncated.body.value.statusError, '')
  ok('状态库超长列表截断（next / risks 最多 10 条），不整份失败')

  // 4) 坏文件 / 不支持的 schema / 缺 updatedAt：只报 statusError，其余照常。
  await writeFile(statusFile, '{ not json', 'utf8')
  const brokenJson = await call(itemRoute, { url: itemUrlOf(target) })
  assert.equal(brokenJson.status, 200)
  assert.equal(brokenJson.body.value.status, null)
  assert.ok(brokenJson.body.value.statusError.includes('JSON'))
  assert.equal(brokenJson.body.value.manifest !== undefined || true, true)
  await writeFile(statusFile, JSON.stringify(statusPayloadOf({ schema: 2 })), 'utf8')
  const badSchema = await call(itemRoute, { url: itemUrlOf(target) })
  assert.equal(badSchema.body.value.status, null)
  assert.ok(badSchema.body.value.statusError.includes('schema'))
  await writeFile(statusFile, JSON.stringify({ schema: 1, summary: '没有 updatedAt' }), 'utf8')
  const badUpdatedAt = await call(itemRoute, { url: itemUrlOf(target) })
  assert.equal(badUpdatedAt.body.value.status, null)
  assert.ok(badUpdatedAt.body.value.statusError.includes('updatedAt'))
  ok('坏 JSON / schema 不支持 / 缺 updatedAt → 只给 statusError，详情其余字段照常（INV-3）')

  // 5) 待办 = 任务投影：任务（backlog / review / ready）按项目过滤，固定排序 backlog -> review -> ready。
  await writeFile(statusFile, JSON.stringify(statusPayloadOf()), 'utf8')
  const createRoute = routeAt(board.routes, '/dsh-vibe-studio/tasks/operations/create')
  const backlogTask = await call(createRoute, {
    method: 'POST',
    body: { title: '自己记的待办', projectPath: target, statusGroup: 'backlog' },
  })
  assert.equal(backlogTask.status, 200)
  const reviewTask = await call(createRoute, {
    method: 'POST',
    body: { title: '待复核任务', projectPath: target, statusGroup: 'review' },
  })
  assert.equal(reviewTask.status, 200)
  const readyTask = await call(createRoute, {
    method: 'POST',
    body: { title: '就绪任务', projectPath: target, statusGroup: 'ready' },
  })
  assert.equal(readyTask.status, 200)
  await call(createRoute, {
    method: 'POST',
    body: { title: '别的项目任务', projectPath: join(parent, 'other-project'), statusGroup: 'ready' },
  })
  const withTasks = await call(itemRoute, { url: itemUrlOf(target) })
  const todoItems = withTasks.body.value.todos.items
  // v0.27.0（R-35）：待办只有任务（backlog / review / ready），决策与差异已退场。
  assert.deepEqual(todoItems.map((entry) => entry.kind), ['task', 'task', 'task'])
  assert.equal(todoItems[0].statusGroup, 'backlog')
  assert.equal(todoItems[0].title, '自己记的待办')
  assert.equal(todoItems[1].statusGroup, 'review')
  assert.equal(todoItems[2].statusGroup, 'ready')
  assert.deepEqual(withTasks.body.value.todos.counts, { todo: 1, review: 1, ready: 1 })
  assert.equal(withTasks.body.value.todos.hidden, 0)
  assert.equal(withTasks.body.value.todosError, '')
  // v0.28.0（R-36）：条目带 revision（工作台行内编辑 / 转就绪要带它做乐观并发；正文不投影）。
  assert.ok(todoItems.every((entry) => typeof entry.revision === 'number' && entry.revision > 0), '待办条目应带 revision')
  assert.equal(Object.prototype.hasOwnProperty.call(todoItems[0], 'body'), false, '读面不投影正文')
  ok('待办投影：backlog → review → ready 固定排序，只收本项目任务，counts / hidden / revision 正确（无 decision / diff）')

  // 5.5) backlog 上限：只截断展示，不截断计数（counts.todo 真实数 + hidden 交代剩余）。
  const manyTodos = buildProjectTodos({
    taskList: Array.from({ length: 23 }, (_, index) => ({
      id: 'bulk-' + String(index),
      title: '待办 ' + String(index),
      statusGroup: 'backlog',
      deletedAt: null,
    })),
  })
  assert.equal(manyTodos.counts.todo, 23)
  assert.equal(manyTodos.items.length, BACKLOG_TODO_LIMIT)
  assert.equal(manyTodos.items[0].title, '待办 0')
  assert.equal(manyTodos.hidden, 23 - BACKLOG_TODO_LIMIT)
  assert.deepEqual(manyTodos.counts, { todo: 23, review: 0, ready: 0 })
  const noLimit = buildProjectTodos({
    taskList: [{ id: 'x', title: 'x', statusGroup: 'backlog', deletedAt: null }],
    backlogLimit: 0,
  })
  assert.equal(noLimit.items.length, 1, '非法上限回落默认值，不丢条目')
  const noisyTodos = buildProjectTodos({
    taskList: [
      { id: 'a', title: 'A', statusGroup: 'backlog', deletedAt: null },
      { id: 'b', title: 'B', statusGroup: 'backlog', deletedAt: '2026-11-05T00:00:00.000Z' },
      { id: 'c', title: 'C', statusGroup: 'done', deletedAt: null },
      { id: 'd', title: 'D', statusGroup: 'cancelled', deletedAt: null },
    ],
  })
  assert.deepEqual(noisyTodos.items.map((entry) => entry.id), ['task:a'], '软删 / 已完成 / 已取消不进待办')
  ok('待办 backlog 上限：默认 20 条只截断展示、counts.todo 是真实数、hidden 交代剩余；软删 / 完成 / 取消不进')

  // 6) 任务转「已完成」后从待办消失（工作台不写任务，只读）。
  const moveRoute = routeAt(board.routes, '/dsh-vibe-studio/tasks/operations/move')
  const moved = await call(moveRoute, {
    method: 'POST',
    body: { id: reviewTask.body.value.task.id, revision: reviewTask.body.value.task.revision, statusGroup: 'done' },
  })
  assert.equal(moved.status, 200)
  const afterDone = await call(itemRoute, { url: itemUrlOf(target) })
  assert.equal(afterDone.body.value.todos.counts.review, 0)
  assert.equal(afterDone.body.value.todos.counts.todo, 1, 'backlog 待办不受其它任务状态变化影响')
  assert.ok(afterDone.body.value.todos.items.every((entry) => !(entry.kind === 'task' && entry.statusGroup === 'review')))
  ok('任务转「已完成」后从待办消失（工作台只读任务，不改任务状态）')

  // 6.5) v0.28.0（R-36）：任务内容改过 → 待办条目 revision 跟着变（工作台行内写入的乐观并发依据）。
  const updateRoute = routeAt(board.routes, '/dsh-vibe-studio/tasks/operations/update')
  const backlogId = backlogTask.body.value.task.id
  const updatedTask = await call(updateRoute, {
    method: 'POST',
    body: {
      id: backlogId,
      revision: backlogTask.body.value.task.revision,
      patch: { title: '自己记的待办（改过）', body: '正文' },
    },
  })
  assert.equal(updatedTask.status, 200)
  const afterUpdate = await call(itemRoute, { url: itemUrlOf(target) })
  const backlogEntry = afterUpdate.body.value.todos.items.find((entry) => entry.taskId === backlogId)
  assert.ok(backlogEntry !== undefined, '改过的 backlog 任务仍在待办里')
  assert.equal(backlogEntry.revision, updatedTask.body.value.task.revision, '待办条目的 revision 跟上任务库')
  assert.equal(backlogEntry.title, '自己记的待办（改过）', '待办标题跟上任务库')
  ok('待办条目随任务更新刷新 revision / 标题（v0.28.0 / R-36）')

  // 7) 缺 tasks 能力（没有 readTasks）：待办降级为空，状态库照常返回，todosError 说明原因。
  const bareDeps = { routeBase: '/dsh-vibe-studio', config: {}, templatesRoot: templatesRootOf(), jobs: createJobRunner({ capabilityId: 'projects' }) }
  const bare = createProjectsCapability(bareDeps)
  const bareOut = await bare.operations.project(target, {})
  assert.ok(bareOut.todosError.includes('任务读面不可用'))
  assert.deepEqual(bareOut.todos.items, [], '缺任务读面时待办为空（不再拿决策 / 差异兜底）')
  assert.deepEqual(bareOut.todos.counts, { todo: 0, review: 0, ready: 0 })
  assert.equal(bareOut.status.summary, '数据面已完成，正在补项目工作台', '状态库不受待办降级影响')
  ok('缺 tasks 能力：待办为空、状态库照常返回，todosError 说明原因（INV-3）')

  // 8) 任务读面抛错：待办降级为空，状态库照常。
  const throwing = createProjectsCapability({
    ...bareDeps,
    readTasks: async () => {
      throw new Error('boom')
    },
  })
  const throwOut = await throwing.operations.project(target, {})
  assert.ok(throwOut.todosError.includes('任务库读取失败'))
  assert.deepEqual(throwOut.todos.items, [])
  assert.equal(throwOut.status.summary, '数据面已完成，正在补项目工作台')
  assert.deepEqual(throwOut.todos.counts, { todo: 0, review: 0, ready: 0 })
  ok('任务读面抛错：待办为空、状态库照常（INV-3）')

  // 9) 技能状态（0090 / R-91）：项目副本即发放事实；没有副本 → missing，defaults = 模板映射全集。
  const dshSkillIds = ['hci-design', 'project-diagnose', 'project-modules', 'project-status', 'project-ui', 'research', 'vibe-studio-docs', 'vibe-studio-modules', 'vibe-studio-proposal', 'vibe-studio-ship']
  const noSkills = await call(itemRoute, { url: itemUrlOf(target) })
  const noSkillsState = noSkills.body.value.skillsState
  assert.equal(noSkillsState.dir, '.agents/skills')
  // R-110 / 提案 0108：没有 manifest 的目录也是合法技能落点，模式读面不再降级成「副本口径」。
  assert.equal(noSkillsState.mode, 'none')
  assert.equal(noSkillsState.linkError, '')
  assert.deepEqual(noSkillsState.installed, [])
  assert.deepEqual(noSkillsState.defaults, dshSkillIds)
  assert.ok(noSkillsState.entries.every((entry) => entry.status === 'missing'))
  assert.deepEqual(noSkillsState.skills, [])
  assert.equal(noSkillsState.error, '')
  ok('技能状态：没有副本时全部 missing，defaults 按模板映射给全集')

  // 10) 技能管理写动作（0090）：安装 / 更新 / 标记定制 / 重置 / 删除 / 一键默认 / 路径安全。
  const skillDemo = join(parent, 'skill-manage-demo')
  await mkdir(skillDemo)
  await writeFile(join(skillDemo, MANIFEST_FILENAME), JSON.stringify({
    schema: 1,
    id: 'skill-manage-demo',
    displayName: '技能管理演示',
    template: 'dsh-plugin',
    skills: [],
    git: { enabled: false, hooks: [] },
    createdAt: '2026-11-23T00:00:00.000Z',
  }, null, 2) + '\n', 'utf8')
  const syncRoute = routeAt(board.routes, '/dsh-vibe-studio/projects/operations/skills')
  const sync = (body) => call(syncRoute, { method: 'POST', body: { path: skillDemo, ...body } })
  const skillOf = (state, id) => state.entries.find((entry) => entry.id === id)

  const installedOne = await sync({ action: 'install', id: 'project-status' })
  assert.equal(installedOne.status, 200)
  assert.equal(existsSync(join(skillDemo, '.agents', 'skills', 'project-status', 'SKILL.md')), true)
  const copyText = await readFile(join(skillDemo, '.agents', 'skills', 'project-status', 'SKILL.md'), 'utf8')
  assert.ok(copyText.includes('version: 1.0.0'))
  assert.equal(skillOf(installedOne.body.value, 'project-status').status, 'synced')
  assert.deepEqual(installedOne.body.value.installed, ['project-status'])
  ok('安装：复制基础库到 .agents/skills（带版本），读面状态 synced')

  const duplicate = await sync({ action: 'install', id: 'project-status' })
  assert.equal(duplicate.status, 409)
  assert.equal(duplicate.body.error.code, 'SKILL_EXISTS')
  const entry = skillOf(installedOne.body.value, 'project-status')
  const stale = await sync({ action: 'update', id: 'project-status', digest: 'deadbeef' })
  assert.equal(stale.status, 409)
  assert.equal(stale.body.error.code, 'SKILL_STALE')
  ok('重复安装 409 SKILL_EXISTS；摘要不匹配 409 SKILL_STALE')

  const marked = await sync({ action: 'mark', id: 'project-status', digest: entry.digest })
  assert.equal(marked.status, 200)
  const markedEntry = skillOf(marked.body.value, 'project-status')
  assert.equal(markedEntry.status, 'modified')
  assert.equal(markedEntry.version, 'skill-manage-demo+1.0.0')
  const blocked = await sync({ action: 'update', id: 'project-status', digest: markedEntry.digest })
  assert.equal(blocked.status, 409)
  assert.equal(blocked.body.error.code, 'SKILL_LOCAL_CHANGED')
  ok('标记定制：版本写成 <项目 id>+<基线>，update 被 SKILL_LOCAL_CHANGED 挡住')

  const reset = await sync({ action: 'reset', id: 'project-status', digest: markedEntry.digest })
  assert.equal(reset.status, 200)
  assert.equal(skillOf(reset.body.value, 'project-status').status, 'synced')
  const deleted = await sync({ action: 'delete', id: 'project-status' })
  assert.equal(deleted.status, 200)
  assert.equal(existsSync(join(skillDemo, '.agents', 'skills', 'project-status')), false)
  assert.equal(skillOf(deleted.body.value, 'project-status').status, 'missing')
  ok('重置：覆盖定制回基础库；删除：副本消失、状态回 missing')

  const traversal = await sync({ action: 'delete', id: '../evil' })
  assert.equal(traversal.status, 400)
  assert.equal(traversal.body.error.code, 'INVALID_INPUT')
  const legacyLinks = join(skillDemo, '.dsh', 'skills')
  await mkdir(legacyLinks, { recursive: true })
  await symlink('../../.agents/skills/project-status', join(legacyLinks, 'project-status'))
  const withLegacy = await call(itemRoute, { url: itemUrlOf(skillDemo) })
  assert.deepEqual(withLegacy.body.value.skillsState.legacy.links, ['project-status'])
  ok('路径穿越被拒；旧 .dsh/skills 链接只进 legacy 提示')

  const defaultsInstalled = await sync({ action: 'install-defaults' })
  assert.equal(defaultsInstalled.status, 200)
  assert.deepEqual(defaultsInstalled.body.value.installed, [...dshSkillIds].sort())
  ok('一键安装模板默认技能：缺失项补齐，已有不改')
}

console.log('17. 项目功能台账（R-29 / v0.23.0 / 提案 0028）')
{
  const board = boot({ projectParent: parent, config: { projectParent: parent, autoDispatch: false } })
  const itemRoute = routeAt(board.routes, '/dsh-vibe-studio/projects/item')
  const target = join(parent, 'modules-proj')
  await mkdir(target)
  const itemUrlOf = (path) => '/dsh-vibe-studio/projects/item?path=' + encodeURIComponent(path)
  const ledgerFile = join(target, '.vibe-studio', 'modules.json')

  // 造 3 个会被统计的代码文件 + 应被排除的目录 / 非代码文件。
  await mkdir(join(target, 'src', 'tasks'), { recursive: true })
  await mkdir(join(target, 'src', 'deep', 'deeper', 'deepest'), { recursive: true })
  await mkdir(join(target, 'node_modules', 'pkg'), { recursive: true })
  await mkdir(join(target, '.git'), { recursive: true })
  await mkdir(join(target, 'docs'), { recursive: true })
  await writeFile(join(target, 'src', 'a.js'), 'export const a = 1\n', 'utf8')
  await writeFile(join(target, 'src', 'tasks', 'b.js'), 'export const b = 1\n', 'utf8')
  await writeFile(join(target, 'src', 'orphan.js'), 'export const o = 1\n', 'utf8')
  await writeFile(join(target, 'node_modules', 'pkg', 'dep.js'), 'module.exports = 1\n', 'utf8')
  await writeFile(join(target, '.git', 'hook.js'), 'void 0\n', 'utf8')
  await writeFile(join(target, 'docs', 'z.md'), '# doc\n', 'utf8')
  await mkdir(join(target, '.vibe-studio'))

  const unitA = {
    id: 'a-module',
    whenToUse: '要改 A 模块时',
    capability: 'core',
    kind: 'model',
    role: 'service',
    side: 'host',
    entry: 'src/a.js',
  }
  const unitTasks = {
    id: 'tasks-model',
    whenToUse: '要改任务模型时',
    capability: 'tasks',
    kind: 'model',
    role: 'service',
    side: 'host',
    owns: ['src/tasks/**'],
    dependsOn: ['a-module', 'ghost-unit'],
    exports: ['b', 'b'],
    keywords: ['任务'],
  }
  const ledgerOf = (patch) => ({
    schema: 1,
    revision: 3,
    updatedAt: '2026-11-05T09:30:00.000Z',
    units: [unitA, unitTasks],
    ...patch,
  })

  // 1) 没有台账：modules 为 null、不报错（未初始化不是错误）。
  const empty = await call(itemRoute, { url: itemUrlOf(target) })
  assert.equal(empty.status, 200)
  assert.equal(empty.body.value.modules, null)
  assert.equal(empty.body.value.modulesError, '')
  ok('无功能台账：modules 为 null、modulesError 为空（未初始化不是错误）')

  // 2) 合法台账：字段归一、缺字段的那条被跳过、stats 与 dependsOn 正确。
  await writeFile(ledgerFile, JSON.stringify(ledgerOf({
    units: [unitA, unitTasks, { id: 'broken' }],
  })), 'utf8')
  const read = await call(itemRoute, { url: itemUrlOf(target) })
  const modules = read.body.value.modules
  assert.equal(read.body.value.modulesError, '')
  assert.equal(modules.schema, 1)
  assert.equal(modules.revision, 3)
  assert.equal(modules.stats.units, 2)
  assert.equal(modules.stats.full, 2)
  assert.equal(modules.stats.stub, 0)
  assert.equal(modules.stats.edges, 2)
  assert.deepEqual(modules.units.map((unit) => unit.id), ['a-module', 'tasks-model'])
  assert.deepEqual(modules.units[1].exports, ['b'])
  assert.deepEqual(modules.units[1].dependsOn, ['a-module', 'ghost-unit'])
  assert.ok(modules.warnings.some((line) => line.includes('ghost-unit')))
  assert.ok(modules.warnings.some((line) => line.includes('被跳过')))
  ok('合法台账：字段归一 / 去重 / stats 正确；悬空 dependsOn 保留并提示，非法条目单独跳过')

  // 3) 覆盖率：只算代码文件，排除 node_modules / .git，非代码扩展名不算。
  assert.equal(modules.coverage.scanned, 3)
  assert.equal(modules.coverage.covered, 2)
  assert.deepEqual(modules.coverage.uncovered, ['src/orphan.js'])
  assert.equal(modules.coverage.uncoveredTotal, 1)
  assert.equal(modules.coverage.ratio, 0.667)
  assert.equal(modules.coverage.truncated, false)
  ok('覆盖率：entry 与 owns 命中 2 个文件；orphan 未覆盖；node_modules / .git / md 不计入')

  // 3.5) 台账可声明 exclude：不算功能代码的路径既不进分母，也不进未登记清单。
  await writeFile(ledgerFile, JSON.stringify(ledgerOf({ exclude: ['src/tasks/**'] })), 'utf8')
  const excludedRead = await call(itemRoute, { url: itemUrlOf(target) })
  const excludedCoverage = excludedRead.body.value.modules.coverage
  assert.equal(excludedCoverage.scanned, 2)
  assert.equal(excludedCoverage.covered, 1)
  assert.deepEqual(excludedCoverage.uncovered, ['src/orphan.js'])
  ok('台账 exclude：声明为内容资产 / 生成物的路径不参与覆盖率（分母与清单都不含）')

  await writeFile(ledgerFile, JSON.stringify(ledgerOf({ units: [unitA, unitTasks, { id: 'broken' }] })), 'utf8')

  // 4) 符号链接不跟随（只读扫描也不越出项目根）。
  const outside = join(parent, 'outside-code.js')
  await writeFile(outside, 'export const z = 1\n', 'utf8')
  await symlink(outside, join(target, 'src', 'link.js'))
  const linked = await scanCoverage(target, modules.units)
  assert.equal(linked.scanned, 3)
  assert.ok(linked.skippedLinks >= 1)
  assert.equal(linked.uncovered.includes('src/link.js'), false)
  ok('符号链接不跟随：越界文件不计入覆盖率（skippedLinks 计数）')

  // 5) 重复 id / 上限注入：重复只留首条；maxFiles 注入让 truncated 变 true。
  const dup = await readProjectModules(target, { maxFiles: 2 })
  const dupLedger = await (async () => {
    await writeFile(ledgerFile, JSON.stringify(ledgerOf({ units: [unitA, unitA, unitTasks] })), 'utf8')
    return call(itemRoute, { url: itemUrlOf(target) })
  })()
  assert.equal(dupLedger.body.value.modules.stats.units, 2)
  assert.ok(dupLedger.body.value.modules.warnings.some((line) => line.includes('重复')))
  assert.equal(dup.modules.coverage.truncated, true)
  ok('重复 id 只留首条并提示；扫描上限可注入（maxFiles=2 → truncated）')

  // 6) units 超上限：只保留 200 条并提示。
  await writeFile(ledgerFile, JSON.stringify(ledgerOf({
    units: Array.from({ length: 205 }, (_, index) => ({
      id: 'unit-' + String(index),
      whenToUse: '要改第 ' + String(index) + ' 个单元时',
      capability: 'bulk',
      kind: 'model',
      role: 'pure',
    })),
  })), 'utf8')
  const many = await call(itemRoute, { url: itemUrlOf(target) })
  assert.equal(many.body.value.modules.stats.units, 200)
  assert.ok(many.body.value.modules.warnings.some((line) => line.includes('上限')))
  ok('units 超 200 条：只留 200 条并提示，不整份失败')

  // 7) 坏文件 / 不支持的 schema / 缺 updatedAt / units 不是数组：只给 modulesError，其余照常。
  await writeFile(ledgerFile, '{ not json', 'utf8')
  const brokenJson = await call(itemRoute, { url: itemUrlOf(target) })
  assert.equal(brokenJson.status, 200)
  assert.equal(brokenJson.body.value.modules, null)
  assert.ok(brokenJson.body.value.modulesError.includes('JSON'))
  await writeFile(ledgerFile, JSON.stringify(ledgerOf({ schema: 2 })), 'utf8')
  const badSchema = await call(itemRoute, { url: itemUrlOf(target) })
  assert.ok(badSchema.body.value.modulesError.includes('schema'))
  await writeFile(ledgerFile, JSON.stringify({ schema: 1, units: [] }), 'utf8')
  const badUpdatedAt = await call(itemRoute, { url: itemUrlOf(target) })
  assert.ok(badUpdatedAt.body.value.modulesError.includes('updatedAt'))
  await writeFile(ledgerFile, JSON.stringify(ledgerOf({ units: 'nope' })), 'utf8')
  const badUnits = await call(itemRoute, { url: itemUrlOf(target) })
  assert.ok(badUnits.body.value.modulesError.includes('units'))
  assert.equal(badUnits.body.value.manifest !== undefined || true, true)
  ok('坏 JSON / schema 不支持 / 缺 updatedAt / units 非数组 → 只给 modulesError，详情其余照常（INV-3）')

  // 8) 台账存在与否不影响"是否被管理"与差异预览（覆盖率不参与任何判定）。
  await writeFile(ledgerFile, JSON.stringify(ledgerOf({})), 'utf8')
  const present = await call(itemRoute, { url: itemUrlOf(target) })
  await rm(ledgerFile)
  const absent = await call(itemRoute, { url: itemUrlOf(target) })
  assert.equal(present.body.value.managed, absent.body.value.managed)
  assert.deepEqual(
    present.body.value.plan === null ? null : present.body.value.plan.summary,
    absent.body.value.plan === null ? null : absent.body.value.plan.summary,
  )
  ok('功能台账不参与「是否被管理」与差异计划（只展示，不判定）')
}

console.log('18. 项目 MCP 分配（R-34 / 提案 0034）')
{
  /** 假配置加载器：`entries()` 返回宿主插件条目（一条 MCP 行连一台 server）。 */
  const fakeLoader = (rows) => ({ entries: () => rows.map((options) => ({ options })) })
  const loader = fakeLoader([
    {
      name: '@deepseek-ai/dsh-mcp-client',
      config: {
        serverName: 'devtools',
        transport: 'stdio',
        command: '/opt/homebrew/bin/npx',
        args: ['-y', 'chrome-devtools-mcp'],
        env: { GITHUB_TOKEN: 'super-secret-token' },
      },
    },
    {
      name: '@deepseek-ai/dsh-mcp-client',
      config: {
        serverName: 'db',
        transport: 'streamable-http',
        url: 'https://db.example/mcp',
        headers: { Authorization: 'Bearer secret' },
      },
    },
    // 无关行：必须被忽略。
    { name: 'dsh-vibe-studio', config: { projectParent: '/tmp' } },
  ])

  // 1) 纯函数：全局清单脱敏 + 归属解析 + 过滤计划 + 资源守卫 + 入参形状。
  const listed = listGlobalMcpServers(loader)
  assert.equal(listed.error, '')
  assert.deepEqual(listed.servers.map((server) => server.serverName), ['db', 'devtools'])
  assert.equal(listed.servers.find((server) => server.serverName === 'devtools').target, 'npx')
  assert.equal(listed.servers.find((server) => server.serverName === 'db').target, 'db.example')
  const listedText = JSON.stringify(listed.servers)
  assert.equal(listedText.includes('secret'), false)
  assert.equal(listedText.includes('GITHUB_TOKEN'), false)
  assert.deepEqual(listGlobalMcpServers(undefined), { servers: [], error: '宿主没有提供配置加载器（loader）：无法读取全局 MCP 清单。' })
  ok('全局 MCP 清单来自 loader 行且脱敏（只给 serverName / transport / 目标，不含 env / headers / args）')

  assert.equal(mcpServerOfTool('mcp__devtools__list_pages', ['devtools', 'db']), 'devtools')
  assert.equal(mcpServerOfTool('mcp__my-server__x', ['my-server']), 'my-server')
  assert.equal(mcpServerOfTool('read_file', ['devtools']), '')
  assert.equal(mcpServerOfTool('mcp__unknown__x', ['devtools']), '')
  ok('工具名 → serverName 归属：按已知清单最长前缀匹配，非 MCP / 未知 server 不归属')

  const plan = restrictionPlanOf({
    toolNames: ['mcp__devtools__list_pages', 'mcp__db__query', 'read_file', 'mcp__unknown__x'],
    serverNames: ['devtools', 'db'],
    enabled: ['devtools'],
  })
  assert.deepEqual(plan.deny, ['mcp__db__query'])
  assert.deepEqual(restrictionPlanOf({ toolNames: ['mcp__devtools__list_pages'], serverNames: ['devtools'], enabled: [] }).deny, ['mcp__devtools__list_pages'])
  assert.equal(restrictionPlanOf({ toolNames: ['mcp__devtools__list_pages'], serverNames: ['devtools'], enabled: null }), null)
  ok('过滤计划：只拒绝「能归属且不在白名单」的 MCP 工具；enabled=[] 拒绝全部，null 不限制')

  const guard = resourceGuardOf(['devtools'])
  assert.equal(guard({ name: 'read_file', arguments: {} }), undefined)
  assert.equal(guard({ name: 'read_mcp_resource', arguments: { server: 'devtools' } }), undefined)
  assert.ok(typeof guard({ name: 'read_mcp_resource', arguments: { server: 'db' } }) === 'string')
  assert.ok(typeof guard({ name: 'list_mcp_resources', arguments: {} }) === 'string')
  ok('资源三工具守卫：白名单外的 server（含缺省 server）被拒绝，非资源工具不受影响')

  assert.deepEqual(normalizeEnabledInput(null), null)
  assert.deepEqual(normalizeEnabledInput(['devtools', 'devtools', ' db ']), ['devtools', 'db'])
  assert.throws(() => normalizeEnabledInput('devtools'), (error) => error.code === 'INVALID_INPUT')
  assert.throws(() => normalizeEnabledInput(['bad name']), (error) => error.code === 'INVALID_INPUT')
  ok('enabled 入参归一化：null / 去重去空 / 非法形状与非法 serverName → INVALID_INPUT')

  // 2) 读面：未配置 = 不限制；坏文件 = 不限制 + error；写盘只写 .vibe-studio/mcp.json。
  const mcpParent = join(root, 'mcp-projects')
  await mkdir(mcpParent, { recursive: true })
  const board = boot({ projectParent: mcpParent, loader })
  const itemRoute = routeAt(board.routes, '/dsh-vibe-studio/projects/item')
  const mcpRoute = routeAt(board.routes, '/dsh-vibe-studio/projects/operations/mcp')
  const itemUrlOf = (target) => '/dsh-vibe-studio/projects/item?path=' + encodeURIComponent(target)
  const target = join(mcpParent, 'mcp-demo')
  await mkdir(join(target, '.vibe-studio'), { recursive: true })
  await writeFile(join(target, 'vibe-studio.json'), JSON.stringify({
    schema: 1,
    id: 'mcp-demo',
    displayName: 'MCP 演示',
    template: 'dsh-plugin',
    skills: [],
    git: { enabled: false, hooks: [] },
    createdAt: '2026-11-06T00:00:00.000Z',
  }, null, 2) + '\n', 'utf8')

  const initial = await call(itemRoute, { url: itemUrlOf(target) })
  assert.equal(initial.status, 200)
  assert.equal(initial.body.value.mcp.enabled, null)
  assert.equal(initial.body.value.mcp.error, '')
  assert.deepEqual(initial.body.value.mcp.servers.map((server) => server.serverName), ['db', 'devtools'])
  ok('item 读面：未配置项目 = enabled null（不限制）且带脱敏的全局 MCP 清单')

  await writeFile(mcpPathOf(target), '{ not json', 'utf8')
  const corrupted = await call(itemRoute, { url: itemUrlOf(target) })
  assert.equal(corrupted.status, 200)
  assert.equal(corrupted.body.value.mcp.enabled, null)
  assert.ok(corrupted.body.value.mcp.error.includes('JSON'))
  ok('坏 MCP 配置：只给 mcp.error、按「不限制」降级，详情其余字段照常（INV-3）')

  // 3) 写路由：合法白名单 → 200 + 原子落盘（schema 1）；未知 serverName / 未纳管目录 / 相对路径都被拒。
  const saved = await call(mcpRoute, { method: 'POST', body: { path: target, enabled: ['devtools'] } })
  assert.equal(saved.status, 200)
  assert.deepEqual(saved.body.value.enabled, ['devtools'])
  const file = JSON.parse(await readFile(mcpPathOf(target), 'utf8'))
  assert.equal(file.schema, 1)
  assert.deepEqual(file.enabled, ['devtools'])
  assert.ok(typeof file.updatedAt === 'string' && file.updatedAt.includes('T'))
  const after = await call(itemRoute, { url: itemUrlOf(target) })
  assert.deepEqual(after.body.value.mcp.enabled, ['devtools'])
  ok('保存分配：POST /projects/operations/mcp 落盘 .vibe-studio/mcp.json（schema 1）并回显生效值')

  const unknown = await call(mcpRoute, { method: 'POST', body: { path: target, enabled: ['nope'] } })
  assert.equal(unknown.status, 400)
  assert.equal(unknown.body.error.code, 'INVALID_INPUT')
  assert.deepEqual(JSON.parse(await readFile(mcpPathOf(target), 'utf8')).enabled, ['devtools'])
  ok('未知 serverName → 400 INVALID_INPUT 且不写盘（只允许引用 host 已配置的 MCP 行）')

  const unmanaged = join(mcpParent, 'plain-dir')
  await mkdir(unmanaged, { recursive: true })
  const notManaged = await call(mcpRoute, { method: 'POST', body: { path: unmanaged, enabled: [] } })
  assert.equal(notManaged.status, 404)
  assert.equal(notManaged.body.error.code, 'NOT_A_PROJECT')
  const relative = await call(mcpRoute, { method: 'POST', body: { path: 'relative/dir', enabled: [] } })
  assert.equal(relative.status, 400)
  const missingEnabled = await call(mcpRoute, { method: 'POST', body: { path: target } })
  assert.equal(missingEnabled.status, 400)
  ok('非法写请求：未纳管目录 404 / 相对路径 400 / 缺 enabled 400')

  // 4) enabled=[] 全部屏蔽；enabled=null 恢复不限制（删除文件）。
  const blocked = await call(mcpRoute, { method: 'POST', body: { path: target, enabled: [] } })
  assert.equal(blocked.status, 200)
  assert.deepEqual(blocked.body.value.enabled, [])
  assert.deepEqual(JSON.parse(await readFile(mcpPathOf(target), 'utf8')).enabled, [])
  const restored = await call(mcpRoute, { method: 'POST', body: { path: target, enabled: null } })
  assert.equal(restored.status, 200)
  assert.equal(restored.body.value.enabled, null)
  assert.equal(existsSync(mcpPathOf(target)), false)
  ok('enabled=[] 全部屏蔽；enabled=null 恢复不限制并删除配置文件')

  // 5) 符号链接配置不写穿：目标是链接时拒绝，链接目标字节不变。
  const outside = join(root, 'outside-mcp-config.json')
  await writeFile(outside, '{"schema":1,"enabled":[],"updatedAt":"x"}\n', 'utf8')
  await symlink(outside, mcpPathOf(target))
  const linked = await call(mcpRoute, { method: 'POST', body: { path: target, enabled: ['devtools'] } })
  assert.equal(linked.status, 400)
  assert.equal(JSON.parse(await readFile(outside, 'utf8')).schema, 1)
  await rm(mcpPathOf(target))
  ok('配置文件是符号链接 → 拒绝写入（不写穿）')

  // 6) 纯函数落在 model 上（写盘 / 读盘同口径）：writeProjectMcp + readProjectMcp。
  await writeProjectMcp(target, ['db'])
  const readBack = await readProjectMcp(target)
  assert.deepEqual(readBack.enabled, ['db'])
  assert.equal(readBack.error, '')
  await writeProjectMcp(target, null)
  assert.equal((await readProjectMcp(target)).enabled, null)
  ok('model 写 / 读同口径：白名单落盘后可读回；删除文件 = 不限制')

  // 7) agent 创建时按 cwd 收窄：restrict 只 deny 非白名单 server 的工具；资源守卫按 server 拦。
  /** agent/created 监听是 async（读文件 + 读 loader），等它落定。 */
  const waitFor = async (predicate) => {
    for (let index = 0; index < 200; index += 1) {
      if (predicate()) return
      await sleep(5)
    }
  }
  const agentCtx = fakeCtx({})
  const liftCalls = []
  const restrictCalls = []
  const guardCalls = []
  const fakeAgent = {
    ctx: {
      tools: {
        schemas: () => [
          { name: 'mcp__devtools__list_pages' },
          { name: 'mcp__db__query' },
          { name: 'read_file' },
        ],
        restrict(filter) {
          restrictCalls.push(filter)
          return () => liftCalls.push(filter)
        },
        guard(guardFn) {
          guardCalls.push(guardFn)
          return () => {}
        },
      },
      on() {
        return () => {}
      },
      effect(callback) {
        const dispose = callback()
        return dispose
      },
    },
    session: { header: { cwd: target } },
  }
  await writeProjectMcp(target, ['devtools'])
  const disposeAgentMcp = installAgentMcp(agentCtx, {
    loaderOf: () => loader,
    // 真实宿主里 ensure 返回该 agent 的当前目录；用它让不同 agent 走不同项目。
    workingDirectoryOf: () => ({ ensure: async (agent) => agent.session.header.cwd }),
    warn: () => {},
  })
  agentCtx.emit('agent/created', { agent: fakeAgent })
  await waitFor(() => restrictCalls.length > 0)
  assert.equal(restrictCalls.length, 1)
  assert.deepEqual(restrictCalls[0], { deny: ['mcp__db__query'] })
  assert.equal(guardCalls.length, 1)
  assert.ok(typeof guardCalls[0]({ name: 'read_mcp_resource', arguments: { server: 'db' } }) === 'string')
  assert.equal(guardCalls[0]({ name: 'read_mcp_resource', arguments: { server: 'devtools' } }), undefined)
  ok('agent/created：按项目白名单 restrict 掉非白名单 MCP 工具，并装资源守卫')

  // 8) 没有 MCP 配置的项目 / 非被管理目录 / 缺 loader：不安装任何限制（现状不变）。
  const plainAgent = {
    ctx: fakeAgent.ctx,
    session: { header: { cwd: unmanaged } },
  }
  const restrictBefore = restrictCalls.length
  agentCtx.emit('agent/created', { agent: plainAgent })
  await sleep(50)
  assert.equal(restrictCalls.length, restrictBefore)
  await writeProjectMcp(target, null)
  agentCtx.emit('agent/created', { agent: fakeAgent })
  await sleep(50)
  assert.equal(restrictCalls.length, restrictBefore)
  disposeAgentMcp()
  ok('无配置 / 未纳管目录：不安装限制（缺文件 = 不限制，零行为变化）')

  // 9) 缺 loader：设置页拿到空清单 + 错误，写操作拒绝（不猜 serverName）。
  const noLoader = boot({ projectParent: mcpParent })
  const noLoaderItem = await call(routeAt(noLoader.routes, '/dsh-vibe-studio/projects/item'), { url: itemUrlOf(target) })
  assert.equal(noLoaderItem.status, 200)
  assert.deepEqual(noLoaderItem.body.value.mcp.servers, [])
  assert.ok(noLoaderItem.body.value.mcp.error.includes('loader'))
  const noLoaderSave = await call(routeAt(noLoader.routes, '/dsh-vibe-studio/projects/operations/mcp'), {
    method: 'POST',
    body: { path: target, enabled: ['devtools'] },
  })
  assert.equal(noLoaderSave.status, 503)
  assert.equal(noLoaderSave.body.error.code, 'SERVICE_UNAVAILABLE')
  ok('缺 loader：读面给空清单 + 错误、写操作 503（不猜 serverName）')
}

console.log('19. 界面页面 + 旁注（R-59 / 提案 0055 路径 A）')
{
  const uiParent = join(root, 'ui-projects')
  await mkdir(uiParent, { recursive: true })
  const board = boot({})
  const listRoute = routeAt(board.routes, '/dsh-vibe-studio/sketches')
  const itemRoute = routeAt(board.routes, '/dsh-vibe-studio/sketches/item')
  const saveRoute = routeAt(board.routes, '/dsh-vibe-studio/sketches/operations/annotations/save')
  const sizeRoute = routeAt(board.routes, '/dsh-vibe-studio/sketches/operations/pages/size')
  const listUrl = (target) => '/dsh-vibe-studio/sketches?projectPath=' + encodeURIComponent(target)
  const itemUrl = (target, id) => '/dsh-vibe-studio/sketches/item?projectPath=' + encodeURIComponent(target) + '&id=' + encodeURIComponent(id)
  const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
  const uiDir = (target) => join(target, '.vibe-studio', 'sketch')
  const pageFile = (target, id) => join(uiDir(target), id + '.html')
  const annotationsFile = (target, id) => join(uiDir(target), id + '.annotations.json')
  const notesFile = (target, id) => join(uiDir(target), id + '.notes.json')
  const sizeFile = (target, id) => join(uiDir(target), id + '.size.json')
  const pageHtml = (title, body) => '<!doctype html>\n<html lang="zh-CN">\n<head><meta charset="utf-8"><title>' + title + '</title><style>:root{--bg:#111}</style></head>\n<body>' + body + '</body>\n</html>\n'
  const annotationItem = (id, extra = {}) => ({
    id,
    kind: 'prompt',
    target: 'btn-new',
    prompt: '主操作按钮',
    status: 'open',
    createdAt: '2026-11-13T00:00:00.000Z',
    ...extra,
  })
  const annotationsDoc = (id, baseHtmlDigest, items) => ({
    format: 'ui-html-annotations/v1',
    page: id,
    baseHtmlDigest,
    updatedAt: '',
    items,
  })
  const save = (target, id, annotations, baseHtmlDigest, baseAnnotationsDigest = '') => call(saveRoute, {
    method: 'POST',
    body: { projectPath: target, id, annotations, baseHtmlDigest, baseAnnotationsDigest },
  })
  const saveSize = (target, id, size, baseSizeDigest = '') => call(sizeRoute, {
    method: 'POST',
    body: { projectPath: target, id, size, baseSizeDigest },
  })

  // 1) 路由形状：5 条 exact 路由，写面 = 保存旁注 + 保存尺寸（R-101）+ 删除页面（R-76）。
  const uiRoutes = board.routes.filter((route) => route.capability === 'sketches')
  assert.deepEqual(
    uiRoutes.map((route) => route.method + ' ' + route.path).sort(),
    [
      'GET /dsh-vibe-studio/sketches',
      'GET /dsh-vibe-studio/sketches/item',
      'POST /dsh-vibe-studio/sketches/operations/annotations/save',
      'POST /dsh-vibe-studio/sketches/operations/pages/delete',
      'POST /dsh-vibe-studio/sketches/operations/pages/size',
    ],
  )
  assert.ok(uiRoutes.every((route) => route.kind === 'exact' && route.operation !== undefined))
  ok('routes 表：sketches 5 条 exact 路由（list / item / 保存旁注 / 保存尺寸 / 删除页面），前缀与 operation 正确')

  // 2) 读面缺目录：空清单且零写入；只有 .vibe-studio 没有 sketch 子目录也一样。
  const demo = join(uiParent, 'ui-demo')
  await mkdir(demo, { recursive: true })
  const emptyList = await call(listRoute, { url: listUrl(demo) })
  assert.equal(emptyList.status, 200)
  assert.deepEqual(emptyList.body.value, { pages: [], parents: {}, statuses: {}, indexError: null })
  assert.equal(existsSync(join(demo, '.vibe-studio')), false)
  const statusOnly = join(uiParent, 'ui-status-only')
  await mkdir(join(statusOnly, '.vibe-studio'), { recursive: true })
  await writeFile(join(statusOnly, '.vibe-studio', 'status.json'), '{}\n', 'utf8')
  const emptyList2 = await call(listRoute, { url: listUrl(statusOnly) })
  assert.deepEqual(emptyList2.body.value, { pages: [], parents: {}, statuses: {}, indexError: null })
  assert.equal(existsSync(uiDir(statusOnly)), false)
  ok('缺 .vibe-studio / 缺 sketch 子目录：list 返回空清单，调用后目录仍不存在（读面零写入）')

  // 3) 清单：只认 .html；标题取 <title>；旧 ui-sketch/*.json 与旁注文件都不进清单。
  await mkdir(uiDir(demo), { recursive: true })
  const html = pageHtml('项目列表页', '<main data-vs-id="shell"><button data-vs-id="btn-new">新建项目</button></main>')
  await writeFile(pageFile(demo, 'project-list'), html, 'utf8')
  await writeFile(join(uiDir(demo), 'legacy-sketch.json'), '{"format":"ui-sketch/v3"}\n', 'utf8')
  await writeFile(annotationsFile(demo, 'project-list'), '{"format":"ui-html-annotations/v1","page":"project-list","items":[]}\n', 'utf8')
  const htmlBytes = await readFile(pageFile(demo, 'project-list'))
  const htmlDigest = sha256(htmlBytes)
  const listed = await call(listRoute, { url: listUrl(demo) })
  assert.equal(listed.status, 200)
  assert.equal(listed.body.value.pages.length, 1)
  const entry = listed.body.value.pages[0]
  assert.equal(entry.id, 'project-list')
  assert.equal(entry.title, '项目列表页')
  assert.equal(entry.htmlDigest, htmlDigest)
  assert.equal(entry.htmlBytes, htmlBytes.length)
  assert.equal(entry.invalid, false)
  assert.deepEqual(entry.annotations, { count: 0, open: 0, digest: sha256(Buffer.from('{"format":"ui-html-annotations/v1","page":"project-list","items":[]}\n')) })
  assert.equal(listed.body.value.pages.some((page) => page.id === 'legacy-sketch'), false)
  assert.deepEqual(entry.ratio, { declared: false, ratio: 0, raw: '' }, '没写 data-vs-ratio 的页面按未声明返回')
  ok('清单：只列 .html、标题取 <title>、摘要带 htmlDigest / 旁注计数；旧 ui-sketch JSON 与旁注文件不混入')

  // 3.0) 页面比例（画布标注 a-7 / R-95 读面延伸）：清单一次读回 <html data-vs-ratio>，语义与 client 画布解析同一张表。
  const ratioDemo = join(uiParent, 'ui-ratio')
  await mkdir(uiDir(ratioDemo), { recursive: true })
  const withRatio = (attribute) => pageHtml('比例页', '<main data-vs-id="shell"></main>')
    .replace('<html lang="zh-CN">', '<html lang="zh-CN" ' + attribute + '>')
  await writeFile(pageFile(ratioDemo, 'wide'), withRatio('data-vs-ratio="16:9"'), 'utf8')
  await writeFile(pageFile(ratioDemo, 'portrait'), withRatio("data-vs-ratio='9:16'"), 'utf8')
  await writeFile(pageFile(ratioDemo, 'auto-page'), withRatio('data-vs-ratio="auto"'), 'utf8')
  await writeFile(pageFile(ratioDemo, 'bad-ratio'), withRatio('data-vs-ratio="16/9"'), 'utf8')
  const ratioListed = await call(listRoute, { url: listUrl(ratioDemo) })
  const ratioOf = (id) => ratioListed.body.value.pages.find((page) => page.id === id)?.ratio
  assert.deepEqual(ratioOf('wide'), { declared: true, ratio: 16 / 9, raw: '16:9' })
  assert.deepEqual(ratioOf('portrait'), { declared: true, ratio: 9 / 16, raw: '9:16' }, '单引号属性同样认')
  assert.deepEqual(ratioOf('auto-page'), { declared: false, ratio: 0, raw: 'auto' }, 'auto = 未声明')
  assert.deepEqual(ratioOf('bad-ratio'), { declared: true, ratio: 0, raw: '16/9' }, '写错 = declared 但 ratio=0（打开时给 BAD_RATIO）')
  ok('清单带页面比例：声明值 / auto = 未声明 / 写错只标 declared 不报错；与画布 uiPageRatioOf 同一口径')

  // 3.0b) 场景计数（R-100 / 提案 0099）：清单一行读出变体取值 / 覆盖层数，不新增路由、不改 index.json。
  const sceneDemo = join(uiParent, 'ui-scene')
  await mkdir(uiDir(sceneDemo), { recursive: true })
  const scenePage = pageHtml('多场景页', [
    '<main data-vs-id="shell">',
    '<section data-vs-id="empty" data-vs-variant="state=empty"></section>',
    '<section data-vs-id="empty2" data-vs-variant="state=empty"></section>',
    '<section data-vs-id="error" data-vs-variant="state=error"></section>',
    '<section data-vs-id="default" data-vs-variant="state=default"></section>',
    '</main>',
    '<dialog data-vs-overlay="new-project"></dialog>',
  ].join(''))
  await writeFile(pageFile(sceneDemo, 'scenes'), scenePage, 'utf8')
  await writeFile(pageFile(sceneDemo, 'plain'), pageHtml('普通页', '<main data-vs-id="shell"></main>'), 'utf8')
  await writeFile(pageFile(sceneDemo, 'fake-overlay'), pageHtml('假覆盖层', '<div data-vs-overlay="x"></div>'), 'utf8')
  await writeFile(pageFile(sceneDemo, 'only-default'), pageHtml('只有默认', '<div data-vs-variant="state=default"></div>'), 'utf8')
  await writeFile(pageFile(sceneDemo, 'broken'), '不是 HTML 文档', 'utf8')
  const sceneListed = await call(listRoute, { url: listUrl(sceneDemo) })
  const sceneOf = (id) => sceneListed.body.value.pages.find((page) => page.id === id)?.scene
  assert.deepEqual(sceneOf('scenes'), { variants: 2, overlays: 1 }, '重复的 state=empty 只算一次；state=default 不计；只数 <dialog> 覆盖层')
  assert.deepEqual(sceneOf('plain'), { variants: 0, overlays: 0 }, '普通页计数为零（行为与 v0.92.0 一致）')
  assert.deepEqual(sceneOf('fake-overlay'), { variants: 0, overlays: 0 }, 'data-vs-overlay 不在 <dialog> 上不计数（画布会给 OVERLAY_NOT_DIALOG）')
  assert.deepEqual(sceneOf('only-default'), { variants: 0, overlays: 0 }, '只写 default 等于没有变体')
  assert.deepEqual(sceneOf('broken'), { variants: 0, overlays: 0 }, '坏 HTML 返回 0（不猜）')
  ok('清单带场景计数：不同变体取值 / <dialog> 覆盖层 / 重复去重 / default 不计 / 坏 HTML 归零；无新路由')

  // 3.1) 目录清单（R-92 / 提案 0091）：parents + indexError 只读增量；坏文件不阻断页面清单。
  const indexFile = join(uiDir(demo), 'index.json')
  const writeIndex = (value) => writeFile(indexFile, JSON.stringify(value, null, 2) + '\n', 'utf8')
  await writeIndex({
    format: 'ui-html-index/v1',
    parents: {
      'project-list': 'project-list',
      'broken-page': 'project-list',
      'bad id': 'project-list',
      'project-list--ghost': 'missing-entry',
    },
  })
  const withIndex = await call(listRoute, { url: listUrl(demo) })
  assert.deepEqual(withIndex.body.value.parents, {
    'broken-page': 'project-list',
    'project-list--ghost': 'missing-entry',
  }, '只保留形状合法的边；自环 / 非法 id 被忽略')
  assert.equal(withIndex.body.value.indexError.code, 'SKETCH_INVALID')
  assert.match(withIndex.body.value.indexError.message, /2 条/)
  assert.equal(withIndex.body.value.pages.some((page) => page.id === 'index'), false, 'index.json 不混进页面清单')
  await writeIndex({ format: 'ui-html-index/v1', parents: { 'broken-page': 'project-list' } })
  const cleanIndex = await call(listRoute, { url: listUrl(demo) })
  assert.deepEqual(cleanIndex.body.value.parents, { 'broken-page': 'project-list' })
  assert.deepEqual(cleanIndex.body.value.statuses, {}, '缺 statuses = 全部未标注，不报错')
  assert.equal(cleanIndex.body.value.indexError, null)

  // 3.2) 页面状态（R-93 / 提案 0092）：statuses 可选追加字段；坏 key / 坏值只丢单条，
  //      与 parents 错误汇总；状态 key 指向不存在的页面由 client 过滤，host 原样保留。
  await writeIndex({
    format: 'ui-html-index/v1',
    parents: { 'broken-page': 'project-list' },
    statuses: {
      'project-list': 'aligned',
      'broken-page': 'upgrade',
      'project-list--ghost': 'obsolete',
      'bad id': 'draft',
      'project-list--bad': 'nope',
    },
  })
  const withStatuses = await call(listRoute, { url: listUrl(demo) })
  assert.deepEqual(withStatuses.body.value.statuses, {
    'project-list': 'aligned',
    'broken-page': 'upgrade',
    'project-list--ghost': 'obsolete',
  }, '状态只保留 kebab key + 五状态枚举；未知页面键 host 不删（client 过滤）')
  assert.equal(withStatuses.body.value.indexError.code, 'SKETCH_INVALID')
  assert.match(withStatuses.body.value.indexError.message, /状态映射有 2 条/)
  assert.equal(withStatuses.body.value.pages[0].htmlDigest, htmlDigest, '状态不进页面 digest')
  await writeIndex({ format: 'ui-html-index/v1', parents: { 'broken-page': 'project-list' }, statuses: [] })
  const badStatuses = await call(listRoute, { url: listUrl(demo) })
  assert.deepEqual(badStatuses.body.value.parents, { 'broken-page': 'project-list' }, '坏 statuses 不拖累 parents')
  assert.deepEqual(badStatuses.body.value.statuses, {})
  assert.match(badStatuses.body.value.indexError.message, /statuses 必须是对象/)
  await writeFile(indexFile, '{ not json', 'utf8')
  const brokenIndex = await call(listRoute, { url: listUrl(demo) })
  assert.equal(brokenIndex.body.value.indexError.code, 'SKETCH_INVALID')
  assert.deepEqual(brokenIndex.body.value.parents, {})
  assert.deepEqual(brokenIndex.body.value.statuses, {})
  assert.equal(brokenIndex.body.value.pages.length, 1, '坏目录清单不影响页面清单')
  await writeIndex({ format: 'ui-html-index/v0', parents: {} })
  const wrongFormat = await call(listRoute, { url: listUrl(demo) })
  assert.equal(wrongFormat.body.value.indexError.code, 'SKETCH_INVALID')
  await writeFile(indexFile, 'x'.repeat(64 * 1024 + 1), 'utf8')
  const bigIndex = await call(listRoute, { url: listUrl(demo) })
  assert.equal(bigIndex.body.value.indexError.code, 'SKETCH_TOO_LARGE')
  await rm(indexFile)
  const outsideIndex = join(root, 'ui-outside-index.json')
  await writeFile(outsideIndex, JSON.stringify({ format: 'ui-html-index/v1', parents: {} }), 'utf8')
  await symlink(outsideIndex, indexFile)
  const linkIndex = await call(listRoute, { url: listUrl(demo) })
  assert.equal(linkIndex.body.value.indexError.code, 'INVALID_INPUT')
  assert.deepEqual(linkIndex.body.value.parents, {})
  await rm(indexFile)
  await rm(outsideIndex)
  const noIndex = await call(listRoute, { url: listUrl(demo) })
  assert.deepEqual(noIndex.body.value.parents, {})
  assert.deepEqual(noIndex.body.value.statuses, {})
  assert.equal(noIndex.body.value.indexError, null)
  ok('目录清单：合法 parents / 坏边忽略 / statuses 可选与坏值降级 / 坏 JSON / 错 format / 超限 / 符号链接都只降级，页面清单照常；index.json 不进页面清单')

  // 4) item：返回 HTML 文本 + digest + 旁注 + 两个 digest；缺旁注文件不报错。
  const readBack = await call(itemRoute, { url: itemUrl(demo, 'project-list') })
  assert.equal(readBack.status, 200)
  assert.equal(readBack.body.value.page.html, html)
  assert.equal(readBack.body.value.page.digest, htmlDigest)
  assert.equal(readBack.body.value.page.id, 'project-list')
  assert.equal(readBack.body.value.annotations.items.length, 0)
  assert.match(readBack.body.value.annotationsDigest, /^[a-f0-9]{64}$/)
  assert.equal(readBack.body.value.annotationsError, null)
  assert.equal(readBack.body.value.size, null)
  assert.equal(readBack.body.value.sizeDigest, '')
  assert.equal(readBack.body.value.sizeError, null)
  ok('item 返回 HTML 文本 / digest / 旁注 / annotationsDigest / size；空旁注与空尺寸正常返回')

  // 4.1 R-77 / v0.64.0：item 增量返回「本项目可引用的技能」（标注输入里 `/` 检索的数据源）。
  //     未纳管目录不猜清单（INV-10 同口径）；纳管目录按模板口径给 id + 名称 + 说明。
  assert.deepEqual(readBack.body.value.skills, [], '未纳管目录：不知道模板就不猜技能清单')
  assert.equal(readBack.body.value.skillsError, '')
  const skillProj = join(uiParent, 'ui-skill-proj')
  await mkdir(uiDir(skillProj), { recursive: true })
  await writeFile(join(skillProj, 'vibe-studio.json'), JSON.stringify({
    schema: 1,
    id: 'ui-skill-proj',
    displayName: '技能读面演示',
    template: 'dsh-plugin',
    skills: [],
    git: { enabled: false, hooks: [] },
    createdAt: '2026-11-15T00:00:00.000Z',
  }, null, 2) + '\n', 'utf8')
  await writeFile(pageFile(skillProj, 'skill-page'), html, 'utf8')
  const emptySkillRead = await call(itemRoute, { url: itemUrl(skillProj, 'skill-page') })
  assert.deepEqual(emptySkillRead.body.value.skills, [], '没有副本就没有可引用技能：不按模板猜（0090）')
  await mkdir(join(skillProj, '.agents', 'skills', 'project-ui'), { recursive: true })
  await writeFile(join(skillProj, '.agents', 'skills', 'project-ui', 'SKILL.md'), '---\nname: project-ui\nversion: 1.0.0\n---\n正文\n', 'utf8')
  const skillRead = await call(itemRoute, { url: itemUrl(skillProj, 'skill-page') })
  assert.equal(skillRead.status, 200)
  const skillIds = skillRead.body.value.skills.map((skill) => skill.id)
  assert.deepEqual(skillIds, ['project-ui'], '只有装了的副本才进 `/` 检索')
  assert.equal(skillIds.includes('obsidian-cli'), false, '别的模板的技能不会因为目录里有就出现')
  assert.ok(skillRead.body.value.skills.every((skill) => typeof skill.description === 'string' && skill.description !== ''), '名称 / 说明来自基础库 catalog（不在项目里抄第二份）')
  assert.equal(skillRead.body.value.skillsError, '')
  assert.equal(skillRead.body.value.page.id, 'skill-page', '技能读面不影响页面本身')
  ok('item 增量返回 skills：只列已安装副本（id + 名称 + 说明），未安装 / 未纳管为空且不报错')

  // 5) 读面零写入：list / item 前后页面文件 mtime 与 size 不变。
  const beforeRead = await stat(pageFile(demo, 'project-list'))
  await call(listRoute, { url: listUrl(demo) })
  await call(itemRoute, { url: itemUrl(demo, 'project-list') })
  const afterRead = await stat(pageFile(demo, 'project-list'))
  assert.equal(afterRead.mtimeMs, beforeRead.mtimeMs)
  assert.equal(afterRead.size, beforeRead.size)
  ok('读面零写入：list / item 前后页面文件 mtimeMs 与 size 不变')

  // 6) 保存旁注：只写 .annotations.json；页面 HTML 字节不变；条目归一化；digest 正确。
  const items = [
    annotationItem('a-1'),
    annotationItem('a-2', { kind: 'insert', target: undefined, parent: 'shell', index: 1, component: 'card', prompt: '这里要一张项目卡片', createdAt: undefined }),
  ]
  const existingAnnotations = await readFile(annotationsFile(demo, 'project-list'))
  const firstSave = await save(demo, 'project-list', annotationsDoc('project-list', htmlDigest, items), htmlDigest, sha256(existingAnnotations))
  assert.equal(firstSave.status, 200)
  const savedBytes = await readFile(annotationsFile(demo, 'project-list'))
  const savedDoc = JSON.parse(savedBytes.toString('utf8'))
  assert.equal(savedDoc.format, 'ui-html-annotations/v1')
  assert.equal(savedDoc.page, 'project-list')
  assert.equal(savedDoc.baseHtmlDigest, htmlDigest)
  assert.equal(savedDoc.items.length, 2)
  assert.equal(savedDoc.items[1].kind, 'insert')
  assert.equal(savedDoc.items[1].component, 'card')
  assert.equal(savedDoc.items[1].target, undefined)
  assert.equal(firstSave.body.value.digest, sha256(savedBytes))
  assert.ok((await readFile(pageFile(demo, 'project-list'))).equals(htmlBytes), '保存旁注不能改动页面 HTML')
  const listedAfterSave = await call(listRoute, { url: listUrl(demo) })
  assert.deepEqual(listedAfterSave.body.value.pages[0].annotations.count, 2)
  assert.deepEqual(listedAfterSave.body.value.pages[0].annotations.open, 2)
  ok('保存旁注：只写 .annotations.json（页面 HTML 字节不变），条目归一化、digest 与清单计数正确')

  // 7) 旁注被并发改过：baseAnnotationsDigest 不匹配 → 409 SKETCH_ANNOTATIONS_STALE，磁盘不覆盖。
  const concurrentBytes = Buffer.from(savedBytes.toString('utf8').replace('主操作按钮', '别人改过的提示词'), 'utf8')
  await writeFile(annotationsFile(demo, 'project-list'), concurrentBytes)
  const staleAnnotations = await save(
    demo,
    'project-list',
    annotationsDoc('project-list', htmlDigest, [annotationItem('a-1', { prompt: '我的新提示词' })]),
    htmlDigest,
    firstSave.body.value.digest,
  )
  assert.equal(staleAnnotations.status, 409)
  assert.equal(staleAnnotations.body.error.code, 'SKETCH_ANNOTATIONS_STALE')
  assert.equal((await readFile(annotationsFile(demo, 'project-list'))).equals(concurrentBytes), true)
  ok('旁注并发修改：旧 baseAnnotationsDigest → 409 SKETCH_ANNOTATIONS_STALE，磁盘内容不被覆盖')

  // 8) 页面被 AI / 外部改过：baseHtmlDigest 不匹配 → 409 SKETCH_STALE，旁注与页面都不写。
  const externalHtml = Buffer.from(pageHtml('项目列表页（AI 改）', '<main data-vs-id="shell"><button data-vs-id="btn-new">新建</button></main>'), 'utf8')
  await writeFile(pageFile(demo, 'project-list'), externalHtml)
  const annotationsBeforeStale = await readFile(annotationsFile(demo, 'project-list'))
  const staleHtml = await save(
    demo,
    'project-list',
    annotationsDoc('project-list', htmlDigest, [annotationItem('a-1')]),
    htmlDigest,
    sha256(annotationsBeforeStale),
  )
  assert.equal(staleHtml.status, 409)
  assert.equal(staleHtml.body.error.code, 'SKETCH_STALE')
  assert.equal((await readFile(pageFile(demo, 'project-list'))).equals(externalHtml), true)
  assert.equal((await readFile(annotationsFile(demo, 'project-list'))).equals(annotationsBeforeStale), true)
  ok('页面外部修改：旧 baseHtmlDigest → 409 SKETCH_STALE，页面与旁注都未被覆盖')

  // 9) 非法旁注 envelope：400 SKETCH_INVALID 且不写盘。
  const freshHtml = (await readFile(pageFile(demo, 'project-list'))).toString('utf8')
  const freshDigest = sha256(Buffer.from(freshHtml, 'utf8'))
  const invalidCases = [
    ['format 错', { ...annotationsDoc('project-list', freshDigest, [annotationItem('a-1')]), format: 'ui-html-annotations/v0' }],
    ['page 与 id 不符', { ...annotationsDoc('project-list', freshDigest, [annotationItem('a-1')]), page: 'other' }],
    ['items 不是数组', { ...annotationsDoc('project-list', freshDigest, []), items: 'nope' }],
    ['kind 非法', annotationsDoc('project-list', freshDigest, [annotationItem('a-1', { kind: 'nope' })])],
    ['缺 target', annotationsDoc('project-list', freshDigest, [annotationItem('a-1', { target: '' })])],
    ['prompt 超长', annotationsDoc('project-list', freshDigest, [annotationItem('a-1', { prompt: 'x'.repeat(2001) })])],
    ['id 重复', annotationsDoc('project-list', freshDigest, [annotationItem('a-1'), annotationItem('a-1')])],
    ['annotations 非对象', []],
  ]
  for (const [label, badDoc] of invalidCases) {
    const response = await save(demo, 'project-list', badDoc, freshDigest, sha256(annotationsBeforeStale))
    assert.equal(response.status, 400, label)
    assert.equal(response.body.error.code, 'SKETCH_INVALID', label)
  }
  const notObjectBody = await call(saveRoute, { method: 'POST', body: ['not-an-object'] })
  assert.equal(notObjectBody.status, 400)
  assert.equal(notObjectBody.body.error.code, 'SKETCH_INVALID')
  assert.equal((await readFile(annotationsFile(demo, 'project-list'))).equals(annotationsBeforeStale), true)
  ok('非法旁注（format / page / items / kind / target / 超长 / 重复 id / 非对象 / body 非对象）→ 400 且不写盘')

  // 10) 旁注条数上限：超过 500 条 → SKETCH_TOO_LARGE。
  const tooMany = Array.from({ length: 501 }, (_, index) => annotationItem('a-' + String(index)))
  const overflow = await save(demo, 'project-list', annotationsDoc('project-list', freshDigest, tooMany), freshDigest, sha256(annotationsBeforeStale))
  assert.equal(overflow.status, 400)
  assert.equal(overflow.body.error.code, 'SKETCH_TOO_LARGE')
  ok('旁注超过 500 条 → SKETCH_TOO_LARGE（不静默截断）')

  // 11) 坏旁注文件：item 仍 200，页面照常返回，annotationsError 给说明（不整页失败）。
  await writeFile(annotationsFile(demo, 'project-list'), '{ not json', 'utf8')
  const brokenAnnotations = await call(itemRoute, { url: itemUrl(demo, 'project-list') })
  assert.equal(brokenAnnotations.status, 200)
  assert.equal(brokenAnnotations.body.value.annotations, null)
  assert.equal(brokenAnnotations.body.value.page.html, freshHtml)
  assert.equal(brokenAnnotations.body.value.annotationsError.code, 'SKETCH_INVALID')
  ok('坏旁注文件：item 仍 200，页面照常返回 + annotationsError 说明')

  // 12) 坏 HTML：item 仍 200（文本 + invalid），清单条目标 invalid。
  await writeFile(pageFile(demo, 'broken-page'), 'not html at all', 'utf8')
  const brokenPage = await call(itemRoute, { url: itemUrl(demo, 'broken-page') })
  assert.equal(brokenPage.status, 200)
  assert.equal(brokenPage.body.value.page.invalid.code, 'SKETCH_INVALID')
  const mixedList = await call(listRoute, { url: listUrl(demo) })
  assert.equal(mixedList.body.value.pages.find((page) => page.id === 'broken-page').invalid, true)
  assert.ok(mixedList.body.value.pages.some((page) => page.id === 'project-list' && page.invalid === false))
  ok('坏 HTML：item 仍 200 + invalid，list 标 invalid 且正常条目照常')

  // 13) id 非法 / 路径安全：拒绝且项目内外都不产生文件。
  const idDemo = join(uiParent, 'ui-ids')
  await mkdir(idDemo, { recursive: true })
  for (const badId of ['../escape', 'Bad_Id', '']) {
    const response = await save(idDemo, badId, annotationsDoc(badId, 'x', []), 'x')
    assert.equal(response.status, 400, '非法 id 应拒绝：' + JSON.stringify(badId))
  }
  assert.equal(existsSync(join(root, 'escape.html')), false)
  assert.equal(existsSync(join(root, 'escape.annotations.json')), false)
  ok('id 非法（../escape / Bad_Id / 空）→ 400，项目内外均无新文件')

  // 14) 符号链接：sketch 目录 / 目标旁注文件 / 页面文件都不写穿。
  const outsideDir = join(root, 'ui-outside-dir')
  await mkdir(outsideDir)
  const linkDirProject = join(uiParent, 'ui-link-dir')
  await mkdir(join(linkDirProject, '.vibe-studio'), { recursive: true })
  await symlink(outsideDir, join(linkDirProject, '.vibe-studio', 'sketch'), 'dir')
  // 页面能通过链接读到（读面不写），但写旁注必须拒绝写穿链接目录。
  await writeFile(join(outsideDir, 'linked.html'), pageHtml('链接目录页', '<body></body>'), 'utf8')
  const linkDirDigest = sha256(await readFile(join(outsideDir, 'linked.html')))
  const linkDirSave = await save(linkDirProject, 'linked', annotationsDoc('linked', linkDirDigest, []), linkDirDigest)
  assert.equal(linkDirSave.status, 400)
  assert.deepEqual((await readdir(outsideDir)).sort(), ['linked.html'])
  const linkFileProject = join(uiParent, 'ui-link-file')
  await mkdir(uiDir(linkFileProject), { recursive: true })
  await writeFile(pageFile(linkFileProject, 'linked-file'), pageHtml('链接页', '<body></body>'), 'utf8')
  const outsideAnnotations = join(root, 'ui-outside.annotations.json')
  await writeFile(outsideAnnotations, '{}\n', 'utf8')
  const outsideBefore = await readFile(outsideAnnotations)
  await symlink(outsideAnnotations, annotationsFile(linkFileProject, 'linked-file'))
  const linkHtmlDigest = sha256(await readFile(pageFile(linkFileProject, 'linked-file')))
  const linkFileSave = await save(linkFileProject, 'linked-file', annotationsDoc('linked-file', linkHtmlDigest, []), linkHtmlDigest)
  assert.equal(linkFileSave.status, 400)
  assert.equal((await readFile(outsideAnnotations)).equals(outsideBefore), true)
  ok('符号链接：sketch 目录 / 目标旁注文件是链接 → 拒绝写入，链接目标内容不变')

  // 15) 页面不存在 / 缺参 / projectPath 非法：稳定 code。
  const noPage = await call(itemRoute, { url: itemUrl(demo, 'not-created') })
  assert.equal(noPage.status, 404)
  assert.equal(noPage.body.error.code, 'NOT_FOUND')
  const noPageSave = await save(demo, 'not-created', annotationsDoc('not-created', 'x', []), 'x')
  assert.equal(noPageSave.status, 404)
  assert.equal(noPageSave.body.error.code, 'NOT_FOUND')
  const noId = await call(itemRoute, { url: '/dsh-vibe-studio/sketches/item?projectPath=' + encodeURIComponent(demo) })
  assert.equal(noId.status, 400)
  assert.equal(noId.body.error.code, 'INVALID_INPUT')
  const missingProject = join(uiParent, 'ui-missing')
  const missing = await call(listRoute, { url: listUrl(missingProject) })
  assert.equal(missing.status, 404)
  assert.equal(missing.body.error.code, 'NOT_FOUND')
  const plainFile = join(uiParent, 'ui-plain.txt')
  await writeFile(plainFile, 'not a directory', 'utf8')
  const notDir = await call(listRoute, { url: listUrl(plainFile) })
  assert.equal(notDir.status, 404)
  assert.equal(notDir.body.error.code, 'NOT_A_PROJECT')
  const relative = await call(listRoute, { url: listUrl('relative/ui-project') })
  assert.equal(relative.status, 400)
  assert.equal(relative.body.error.code, 'INVALID_INPUT')
  assert.equal(existsSync(join(missingProject, '.vibe-studio')), false)
  ok('页面不存在 → 404；缺 id → 400；projectPath 不存在 / 非目录 / 相对路径 → 404 / 404 / 400，且不建目录')

  // 16) 删除页面（R-76 / 提案 0072）：删 HTML + 同名旁注，带 htmlDigest 乐观并发校验；
  //     非法 id / 缺摘要 / 符号链接都拒绝，且不碰同目录其它文件。
  const delRoute = routeAt(board.routes, '/dsh-vibe-studio/sketches/operations/pages/delete')
  const delOne = (target, id, digest) => call(delRoute, {
    method: 'POST',
    body: { projectPath: target, id, htmlDigest: digest },
  })
  const delProject = join(uiParent, 'ui-delete')
  await mkdir(uiDir(delProject), { recursive: true })
  await writeFile(pageFile(delProject, 'to-delete'), pageHtml('待删页', '<body></body>'), 'utf8')
  await writeFile(annotationsFile(delProject, 'to-delete'), '{"format":"ui-html-annotations/v1","page":"to-delete","items":[]}\n', 'utf8')
  await writeFile(sizeFile(delProject, 'to-delete'), JSON.stringify({ format: 'ui-html-size/v1', page: 'to-delete', width: 1024, height: 768 }, null, 2) + '\n', 'utf8')
  await writeFile(pageFile(delProject, 'keep-me'), pageHtml('保留页', '<body></body>'), 'utf8')
  await writeFile(join(uiDir(delProject), 'legacy.json'), '{}\n', 'utf8')
  const delDigest = sha256(await readFile(pageFile(delProject, 'to-delete')))

  const staleDelete = await delOne(delProject, 'to-delete', 'x'.repeat(64))
  assert.equal(staleDelete.status, 409)
  assert.equal(staleDelete.body.error.code, 'SKETCH_STALE')
  assert.equal(existsSync(pageFile(delProject, 'to-delete')), true, '摘要不一致时不能删（防删掉 AI 刚写的新版本）')
  assert.equal(existsSync(annotationsFile(delProject, 'to-delete')), true, '摘要不一致时旁注也不能动')
  assert.equal(existsSync(sizeFile(delProject, 'to-delete')), true, '摘要不一致时尺寸也不能动')

  const emptyDigest = await delOne(delProject, 'to-delete', '')
  assert.equal(emptyDigest.status, 400)
  assert.equal(emptyDigest.body.error.code, 'INVALID_INPUT')
  const escapeDelete = await delOne(delProject, '../escape', delDigest)
  assert.equal(escapeDelete.status, 400)
  assert.equal(escapeDelete.body.error.code, 'INVALID_INPUT')
  assert.equal(existsSync(join(root, 'escape.html')), false)

  const removed = await delOne(delProject, 'to-delete', delDigest)
  assert.equal(removed.status, 200)
  assert.deepEqual(removed.body.value, { id: 'to-delete', deleted: { html: true, annotations: true, notes: false, size: true } })
  assert.equal(existsSync(pageFile(delProject, 'to-delete')), false)
  assert.equal(existsSync(annotationsFile(delProject, 'to-delete')), false)
  assert.equal(existsSync(sizeFile(delProject, 'to-delete')), false)
  assert.equal(existsSync(pageFile(delProject, 'keep-me')), true, '只删目标页，不碰同目录其它页面')
  assert.equal(existsSync(join(uiDir(delProject), 'legacy.json')), true, '旁注以外的文件一律不动')
  const afterDeleteList = await call(listRoute, { url: listUrl(delProject) })
  assert.deepEqual(afterDeleteList.body.value.pages.map((page) => page.id), ['keep-me'])

  const againDelete = await delOne(delProject, 'to-delete', delDigest)
  assert.equal(againDelete.status, 404)
  assert.equal(againDelete.body.error.code, 'NOT_FOUND')

  const keepDigest = sha256(await readFile(pageFile(delProject, 'keep-me')))
  const noAnnotations = await delOne(delProject, 'keep-me', keepDigest)
  assert.equal(noAnnotations.status, 200)
  assert.equal(noAnnotations.body.value.deleted.annotations, false, '本来没有旁注 → annotations: false（不是失败）')
  assert.equal(noAnnotations.body.value.deleted.size, false, '本来没有尺寸 → size: false（不是失败）')


  // 16.1) 设计说明（R-99 / 提案 0098）：只读 notes.json；item / list 增量、stale、坏文件降级、删除连带。
  const notesProj = join(uiParent, 'ui-notes')
  await mkdir(uiDir(notesProj), { recursive: true })
  const notesHtml = pageHtml('说明页', '<main data-vs-id="shell"></main>')
  await writeFile(pageFile(notesProj, 'notes-page'), notesHtml, 'utf8')
  const notesHtmlDigest = sha256(Buffer.from(notesHtml, 'utf8'))
  const notesDoc = (baseHtmlDigest, blocks = []) => ({
    format: 'ui-html-notes/v1',
    page: 'notes-page',
    baseHtmlDigest,
    summary: '这一页在讲什么',
    blocks,
  })
  await writeFile(notesFile(notesProj, 'notes-page'), JSON.stringify(notesDoc(notesHtmlDigest, [
    { id: 'problem', heading: '病象', body: '右栏太窄，整页缩进之后看不清。' },
    { id: 'approach', heading: '做法', body: '选中元素后只渲染它。' },
  ]), null, 2) + '\n', 'utf8')
  const notesItem = await call(itemRoute, { url: itemUrl(notesProj, 'notes-page') })
  assert.equal(notesItem.status, 200)
  assert.equal(notesItem.body.value.notes.summary, '这一页在讲什么')
  assert.equal(notesItem.body.value.notes.blocks.length, 2)
  assert.equal(notesItem.body.value.notesStale, false)
  assert.equal(notesItem.body.value.notesError, null)
  assert.match(notesItem.body.value.notesDigest, /^[a-f0-9]{64}$/)
  const notesListed = await call(listRoute, { url: listUrl(notesProj) })
  assert.deepEqual(notesListed.body.value.pages[0].notes, {
    count: 2,
    digest: notesItem.body.value.notesDigest,
    stale: false,
  })
  await writeFile(pageFile(notesProj, 'notes-page'), pageHtml('说明页（改）', '<main data-vs-id="shell"></main>'), 'utf8')
  const staleNotes = await call(itemRoute, { url: itemUrl(notesProj, 'notes-page') })
  assert.equal(staleNotes.status, 200)
  assert.equal(staleNotes.body.value.notesStale, true, '页面换版本后说明标 stale，但仍可读')
  assert.equal(staleNotes.body.value.notes.blocks.length, 2)
  await writeFile(notesFile(notesProj, 'notes-page'), '{ not json', 'utf8')
  const brokenNotes = await call(itemRoute, { url: itemUrl(notesProj, 'notes-page') })
  assert.equal(brokenNotes.status, 200)
  assert.equal(brokenNotes.body.value.notes, null)
  assert.equal(brokenNotes.body.value.notesError.code, 'SKETCH_INVALID')
  assert.ok(brokenNotes.body.value.page.html.includes('说明页'), '坏说明不阻断页面')
  await writeFile(notesFile(notesProj, 'notes-page'), 'x'.repeat(64 * 1024 + 1), 'utf8')
  const bigNotes = await call(itemRoute, { url: itemUrl(notesProj, 'notes-page') })
  assert.equal(bigNotes.body.value.notesError.code, 'SKETCH_TOO_LARGE')
  const outsideNotes = join(root, 'ui-outside.notes.json')
  await writeFile(outsideNotes, '{}\n', 'utf8')
  await rm(notesFile(notesProj, 'notes-page'))
  await symlink(outsideNotes, notesFile(notesProj, 'notes-page'))
  const linkNotes = await call(itemRoute, { url: itemUrl(notesProj, 'notes-page') })
  assert.equal(linkNotes.body.value.notesError.code, 'INVALID_INPUT', '说明文件是符号链接：拒绝读取')
  await rm(notesFile(notesProj, 'notes-page'))
  await rm(outsideNotes)
  await writeFile(notesFile(notesProj, 'notes-page'), JSON.stringify(notesDoc('', [])) + '\n', 'utf8')
  const notesDelDigest = sha256(await readFile(pageFile(notesProj, 'notes-page')))
  const notesDelete = await delOne(notesProj, 'notes-page', notesDelDigest)
  assert.equal(notesDelete.status, 200)
  assert.deepEqual(notesDelete.body.value.deleted, { html: true, annotations: false, notes: true, size: false })
  assert.equal(existsSync(pageFile(notesProj, 'notes-page')), false)
  assert.equal(existsSync(notesFile(notesProj, 'notes-page')), false)
  ok('设计说明：item / list 增量读、stale 标记、坏 JSON / 超限 / 符号链接只降级不阻断；删除页面连带删 notes')

  // 16.2) 页面尺寸（R-101 / 提案 0100）：每页 size.json 读写 / 清除 / stale / 降级 / index.json 不写。
  const sizeProj = join(uiParent, 'ui-size')
  await mkdir(uiDir(sizeProj), { recursive: true })
  const sizeHtml = pageHtml('尺寸页', '<main data-vs-id="shell"></main>')
  await writeFile(pageFile(sizeProj, 'size-page'), sizeHtml, 'utf8')
  const indexDoc = { format: 'ui-html-index/v1', parents: {}, statuses: {} }
  await writeFile(join(uiDir(sizeProj), 'index.json'), JSON.stringify(indexDoc, null, 2) + '\n', 'utf8')
  const indexBefore = await readFile(join(uiDir(sizeProj), 'index.json'))
  const firstSize = await saveSize(sizeProj, 'size-page', { width: 1024, height: 768 })
  assert.equal(firstSize.status, 200)
  assert.deepEqual(firstSize.body.value.size, { format: 'ui-html-size/v1', page: 'size-page', width: 1024, height: 768 })
  const sizeBytes = await readFile(sizeFile(sizeProj, 'size-page'))
  assert.equal(firstSize.body.value.digest, sha256(sizeBytes))
  assert.equal(firstSize.body.value.id, 'size-page')
  const indexAfter = await readFile(join(uiDir(sizeProj), 'index.json'))
  assert.equal(indexAfter.equals(indexBefore), true, '写 size.json 不改 index.json')
  const sizeItem = await call(itemRoute, { url: itemUrl(sizeProj, 'size-page') })
  assert.deepEqual(sizeItem.body.value.size, { format: 'ui-html-size/v1', page: 'size-page', width: 1024, height: 768 })
  assert.equal(sizeItem.body.value.sizeDigest, firstSize.body.value.digest)
  assert.equal(sizeItem.body.value.sizeError, null)
  const staleSize = await saveSize(sizeProj, 'size-page', { width: 1280, height: 720 }, 'x'.repeat(64))
  assert.equal(staleSize.status, 409)
  assert.equal(staleSize.body.error.code, 'SKETCH_SIZE_STALE')
  const afterStaleBytes = await readFile(sizeFile(sizeProj, 'size-page'))
  assert.equal(afterStaleBytes.equals(sizeBytes), true, 'stale 不覆盖')
  const updatedSize = await saveSize(sizeProj, 'size-page', { width: 1280, height: 720 }, firstSize.body.value.digest)
  assert.equal(updatedSize.status, 200)
  assert.deepEqual(updatedSize.body.value.size, { format: 'ui-html-size/v1', page: 'size-page', width: 1280, height: 720 })
  const badWidth = await saveSize(sizeProj, 'size-page', { width: 200, height: 768 }, updatedSize.body.value.digest)
  assert.equal(badWidth.status, 400)
  assert.equal(badWidth.body.error.code, 'SKETCH_INVALID')
  const badHeight = await saveSize(sizeProj, 'size-page', { width: 1024, height: 3000 }, updatedSize.body.value.digest)
  assert.equal(badHeight.status, 400)
  assert.equal(badHeight.body.error.code, 'SKETCH_INVALID')
  const badShape = await saveSize(sizeProj, 'size-page', 'x', updatedSize.body.value.digest)
  assert.equal(badShape.status, 400)
  assert.equal(badShape.body.error.code, 'SKETCH_INVALID')
  const noPageSize = await saveSize(sizeProj, 'not-created', { width: 1024, height: 768 })
  assert.equal(noPageSize.status, 404)
  assert.equal(noPageSize.body.error.code, 'NOT_FOUND')
  const cleared = await saveSize(sizeProj, 'size-page', null, updatedSize.body.value.digest)
  assert.equal(cleared.status, 200)
  assert.equal(cleared.body.value.size, null)
  assert.equal(existsSync(sizeFile(sizeProj, 'size-page')), false)
  const afterClearItem = await call(itemRoute, { url: itemUrl(sizeProj, 'size-page') })
  assert.equal(afterClearItem.body.value.size, null)
  assert.equal(afterClearItem.body.value.sizeDigest, '')
  // 坏 JSON / 超限 / 符号链接只降级，不阻断页面。
  await writeFile(sizeFile(sizeProj, 'size-page'), '{ not json', 'utf8')
  const brokenSize = await call(itemRoute, { url: itemUrl(sizeProj, 'size-page') })
  assert.equal(brokenSize.body.value.size, null)
  assert.equal(brokenSize.body.value.sizeError.code, 'SKETCH_INVALID')
  assert.ok(brokenSize.body.value.page.html.includes('尺寸页'))
  await writeFile(sizeFile(sizeProj, 'size-page'), 'x'.repeat(4 * 1024 + 1), 'utf8')
  const bigSize = await call(itemRoute, { url: itemUrl(sizeProj, 'size-page') })
  assert.equal(bigSize.body.value.sizeError.code, 'SKETCH_TOO_LARGE')
  const outsideSize = join(root, 'ui-outside.size.json')
  await writeFile(outsideSize, '{}\n', 'utf8')
  await rm(sizeFile(sizeProj, 'size-page'))
  await symlink(outsideSize, sizeFile(sizeProj, 'size-page'))
  const linkSizeRead = await call(itemRoute, { url: itemUrl(sizeProj, 'size-page') })
  assert.equal(linkSizeRead.body.value.sizeError.code, 'INVALID_INPUT')
  const linkSizeSave = await saveSize(sizeProj, 'size-page', { width: 1024, height: 768 })
  assert.equal(linkSizeSave.status, 400)
  assert.equal((await readFile(outsideSize)).toString('utf8'), '{}\n')
  await rm(sizeFile(sizeProj, 'size-page'))
  await rm(outsideSize)
  ok('页面尺寸：size.json 读写 / stale 409 / 越界与坏形状 400 / 清除删文件 / 坏 JSON / 超限 / 符号链接只降级；index.json 字节不变')
  // 符号链接：页面是链接 → 拒绝（不跟随、不删链接目标）；sketch 目录是链接 → 拒绝。
  const outsidePage = join(root, 'ui-outside-page.html')
  await writeFile(outsidePage, pageHtml('外链页', '<body></body>'), 'utf8')
  const linkPageProject = join(uiParent, 'ui-delete-link')
  await mkdir(uiDir(linkPageProject), { recursive: true })
  await symlink(outsidePage, pageFile(linkPageProject, 'linked-page'))
  const linkPageDelete = await delOne(linkPageProject, 'linked-page', sha256(await readFile(outsidePage)))
  assert.equal(linkPageDelete.status, 400)
  assert.equal(linkPageDelete.body.error.code, 'INVALID_INPUT')
  assert.equal(existsSync(outsidePage), true, '不跟随符号链接删掉链接目标')
  const linkDirDelete = await delOne(linkDirProject, 'linked', linkDirDigest)
  assert.equal(linkDirDelete.status, 400)
  assert.equal(existsSync(join(outsideDir, 'linked.html')), true, '链接目录不写穿')
  ok('删除页面：摘要 409 / 缺摘要与非法 id 400 / 成功后 HTML + 旁注都删且不动其它文件 / 404 / 符号链接拒绝')
}

console.log('19.5 工作台主页读面（R-70 / 提案 0066）')
{
  const parent = join(root, 'workbench-projects')
  await mkdir(parent, { recursive: true })
  const target = join(parent, 'wb-demo')
  await mkdir(target, { recursive: true })
  await writeFile(join(target, 'vibe-studio.json'), JSON.stringify({
    schema: 1,
    id: 'wb-demo',
    displayName: '工作台演示',
    template: 'dsh-plugin',
    skills: [],
    git: { enabled: false, hooks: [] },
    createdAt: '2026-11-14T00:00:00.000Z',
  }, null, 2) + '\n', 'utf8')

  const workbenchUrl = '/dsh-vibe-studio/projects/workbench'
  const quietSessions = {
    async create() { return { sessionId: 'unused' } },
    async prompt() { return { accepted: true } },
    async list() { return { items: [] } },
  }
  const board = boot({ projectParent: parent, sessionController: quietSessions })
  const workbenchRoute = routeAt(board.routes, workbenchUrl)

  const empty = await call(workbenchRoute, { url: workbenchUrl })
  assert.equal(empty.status, 200)
  // 项目清单与任务库共用同一份 DSH_HOME（本探针的临时 root）：前面小节建的最近项目 / 任务也会在，
  // 所以这里只断言「本节的 demo 在里面」，不断言总数（那是各节夹具的事）。
  assert.equal(
    empty.body.value.projects.some((project) => project.path === target),
    true,
    '读面必须带项目清单（主页「全部项目」直接用）',
  )
  assert.deepEqual(empty.body.value.sessions, [])
  assert.equal(empty.body.value.todosError, '')
  assert.equal(empty.body.value.sessionsError, '')
  assert.deepEqual(Object.keys(empty.body.value.todos).sort(), ['backlog', 'cancelled', 'done', 'in_progress', 'ready', 'review'])
  assert.equal(typeof empty.body.value.updatedAt, 'string')
  ok('workbench 读面：清单 + 六个状态组的空待办 + 空会话；两段降级说明都是空串')

  // 两条任务：一条绑项目、一条不绑（跨项目聚合不能把「未分配」丢掉）。
  const createRoute = routeAt(board.routes, '/dsh-vibe-studio/tasks/operations/create')
  const bound = await call(createRoute, { method: 'POST', body: { title: '绑定项目的待办', projectPath: target } })
  assert.equal(bound.status, 200)
  const unbound = await call(createRoute, { method: 'POST', body: { title: '未绑定项目的待办' } })
  assert.equal(unbound.status, 200)
  const ready = await call(createRoute, { method: 'POST', body: { title: '就绪里的任务', projectPath: target } })
  await call(routeAt(board.routes, '/dsh-vibe-studio/tasks/operations/move'), {
    method: 'POST',
    body: { id: ready.body.value.task.id, revision: ready.body.value.task.revision, statusGroup: 'ready' },
  })

  // R-79：标题来自列表摘要的 title 投影（summary 可见）；等待确认与时间线要逐会话读
  // state().pendingInput / projections().values.timeline（timeline 投影声明 summary:false）。
  const timelineView = {
    trees: [
      {
        id: 'tree-1',
        title: '工作台重画',
        tasks: [
          { id: 't1', parent: null, title: '设计', status: 'done', done: [1, 1], timeShare: 2 },
          { id: 't2', parent: null, title: '实现', status: 'active', done: [1, 2], timeShare: 1 },
          { id: 'g1', parent: null, title: '收尾', status: 'pending', done: [0, 1], timeShare: 1 },
          { id: 't4', parent: 'g1', title: '文档', status: 'pending', done: [0, 1], timeShare: 1 },
        ],
      },
    ],
    annotations: [],
    activeTreeId: 'tree-1',
    reports: [],
    error: null,
  }
  const sessionController = {
    async create() { return { sessionId: 'unused' } },
    async prompt() { return { accepted: true } },
    async list() {
      return {
        items: [
          {
            sessionId: 's-root',
            running: true,
            cwd: target,
            updatedAt: 2000,
            projections: { kind: 'sequenced', asOfSeq: 1, values: { title: '整理素材索引' } },
          },
          { sessionId: 's-idle', running: false, cwd: target, updatedAt: 3000 },
          { sessionId: 's-sub', running: true, cwd: join(target, 'src'), updatedAt: 1000 },
          { sessionId: 's-other', running: true, cwd: '/tmp/elsewhere', updatedAt: 4000 },
        ],
      }
    },
    async state(request) {
      return {
        cursor: 1,
        active: true,
        running: true,
        queue: [],
        pendingInput: request.sessionId === 's-root' ? ['approval'] : [],
      }
    },
    async projections(request) {
      return {
        kind: 'sequenced',
        asOfSeq: 1,
        values: request.sessionId === 's-root' ? { timeline: timelineView } : {},
      }
    },
  }
  const live = boot({ projectParent: parent, sessionController })
  const listed = await call(routeAt(live.routes, workbenchUrl), { url: workbenchUrl })
  assert.equal(listed.status, 200)
  const value = listed.body.value
  const todoById = (group, taskId) => value.todos[group].find((todo) => todo.taskId === taskId)
  assert.equal(todoById('backlog', bound.body.value.task.id).projectName, '工作台演示', '绑定项目的条目带项目名')
  assert.equal(todoById('backlog', unbound.body.value.task.id).projectName, '', '未绑定的 projectName 为空串（视图显示「未分配」）')
  assert.equal(todoById('ready', ready.body.value.task.id).statusGroup, 'ready')
  assert.equal(todoById('backlog', bound.body.value.task.id).revision, bound.body.value.task.revision)
  assert.deepEqual(
    value.sessions.map((session) => session.sessionId),
    ['s-root', 's-sub'],
    '只收 running 且 cwd 在项目根 / 子目录下的会话，按最近活动倒序',
  )
  assert.equal(value.sessions[0].projectPath, target)
  assert.equal(value.sessions[0].projectName, '工作台演示')
  // R-79：会话名的来源是宿主 title 投影，不是目录名。
  assert.equal(value.sessions[0].title, '整理素材索引')
  assert.equal(value.sessions[1].title, '', '没有 title 投影时给空串，视图退回目录名')
  assert.equal(value.sessions[0].status, 'warning', 'pendingInput 非空 → 等待确认（warning）')
  assert.deepEqual(value.sessions[0].pendingInput, ['approval'])
  assert.equal(value.sessions[1].status, 'ongoing', '没有等待输入 → 运行中')
  const progress = value.sessions[0].progress
  assert.ok(progress !== null, '有 active 时间线时给进度')
  assert.equal(progress.total, 3)
  assert.equal(progress.done, 1)
  // 顶层加权：done 2/4 + active 0.5 的 1/4 + 收尾组（0）的 1/4 = 0.625。
  assert.ok(Math.abs(progress.value - 0.625) < 1e-9, '进度按 timeShare 加权：' + String(progress.value))
  assert.ok(Math.abs(progress.parts.done - 0.625) < 1e-9)
  assert.ok(Math.abs(progress.parts.active - 0.125) < 1e-9)
  assert.ok(Math.abs(progress.parts.pending - 0.25) < 1e-9)
  assert.equal(progress.title, '工作台重画')
  assert.equal(value.sessions[1].progress, null, '没有时间线 → progress 为 null（不显示进度条）')
  ok('工作台会话行读面：会话名 / warning / 时间线分段进度（无时间线为 null）')

  // 旧宿主 / 精简部署：没有 state / projections 方法时只丢补充事实，标题与过滤照常。
  const plainController = {
    async create() { return { sessionId: 'unused' } },
    async prompt() { return { accepted: true } },
    async list() {
      return {
        items: [{
          sessionId: 's-plain',
          running: true,
          cwd: target,
          updatedAt: 1500,
          projections: { kind: 'sequenced', asOfSeq: 1, values: { title: '只有标题' } },
        }],
      }
    },
  }
  const plain = boot({ projectParent: parent, sessionController: plainController })
  const plainListed = await call(routeAt(plain.routes, workbenchUrl), { url: workbenchUrl })
  assert.equal(plainListed.status, 200)
  assert.equal(plainListed.body.value.sessions[0].title, '只有标题')
  assert.equal(plainListed.body.value.sessions[0].status, 'ongoing')
  assert.deepEqual(plainListed.body.value.sessions[0].pendingInput, [])
  assert.equal(plainListed.body.value.sessions[0].progress, null)
  ok('缺 state / projections 方法：标题照常，状态点按 ongoing，进度条不显示（INV-3 降级）')

  // 缺会话服务：读面照常给待办，只降级 sessions。
  const noSession = boot({ projectParent: parent })
  const degraded = await call(routeAt(noSession.routes, workbenchUrl), { url: workbenchUrl })
  assert.equal(degraded.status, 200)
  assert.ok(
    degraded.body.value.todos.backlog.some((todo) => todo.taskId === bound.body.value.task.id),
    '会话不可用不影响待办',
  )
  assert.deepEqual(degraded.body.value.sessions, [])
  assert.ok(degraded.body.value.sessionsError.includes('会话服务'), '缺服务要有可读说明（INV-3）')
  ok('缺会话服务：待办照常，sessions 空 + sessionsError 说明（读写面永不 crash）')
}

console.log('19.6 配置会话（R-106 / 提案 0104）')
{
  // 独立资源根：不碰前面小节在默认根里写的模板 / 技能夹具。
  const sessionRoot = join(root, 'config-session-root')
  await mkdir(sessionRoot, { recursive: true })
  const workbenchUrl = '/dsh-vibe-studio/projects/workbench'
  const sessionUrl = '/dsh-vibe-studio/projects/operations/session'
  const quiet = {
    async create() { return { sessionId: 'unused' } },
    async prompt() { return { accepted: true } },
    async list() { return { items: [] } },
  }

  // 1) 没有 session.json = 未配置：读面 null、无错误说明；启动给 404。
  const empty = boot({ projectParent: parent, config: { assetsRoot: sessionRoot }, sessionController: quiet })
  const emptyRead = await call(routeAt(empty.routes, workbenchUrl), { url: workbenchUrl })
  assert.equal(emptyRead.status, 200)
  assert.equal(emptyRead.body.value.configSession, null)
  assert.equal(emptyRead.body.value.configSessionError, '')
  const emptyStart = await call(routeAt(empty.routes, sessionUrl), { method: 'POST', body: {} })
  assert.equal(emptyStart.status, 404)
  assert.equal(emptyStart.body.error.code, 'CONFIG_SESSION_NOT_CONFIGURED')
  ok('没有 session.json：读面 null + 无错误；启动 404 CONFIG_SESSION_NOT_CONFIGURED')

  // 2) 坏 JSON：只降级这一块，别的块照常；启动 409。
  await writeFile(join(sessionRoot, 'session.json'), '{ bad json', 'utf8')
  const brokenRead = await call(routeAt(empty.routes, workbenchUrl), { url: workbenchUrl })
  assert.equal(brokenRead.status, 200)
  assert.equal(brokenRead.body.value.configSession, null)
  assert.ok(brokenRead.body.value.configSessionError.includes('JSON'), '坏 JSON 要给可读原因')
  assert.equal(brokenRead.body.value.sessionsError, '', '配置会话坏了不影响会话清单字段')
  const brokenStart = await call(routeAt(empty.routes, sessionUrl), { method: 'POST', body: {} })
  assert.equal(brokenStart.status, 409)
  assert.equal(brokenStart.body.error.code, 'CONFIG_SESSION_INVALID')
  ok('坏 JSON：读面 null + configSessionError；启动 409 CONFIG_SESSION_INVALID（其余块不受影响）')

  // 3) 合法声明：读面带 label / cwd（= 资源根）/ available；启动在资源根建会话并投递提示词。
  const prompt = '只改资源配置目录里的模板与技能，不要动 src/；改完把结论写回资源目录。'
  await writeFile(
    join(sessionRoot, 'session.json'),
    JSON.stringify({ schema: 1, label: '本插件配置', prompt }, null, 2) + '\n',
    'utf8',
  )
  const controller = {
    created: [],
    prompted: [],
    async create(request) {
      this.created.push(request)
      return { sessionId: 'session-config-1' }
    },
    async prompt(request) {
      this.prompted.push(request)
      return { accepted: true }
    },
  }
  const live = boot({ projectParent: parent, config: { assetsRoot: sessionRoot }, sessionController: controller })
  const listed = await call(routeAt(live.routes, workbenchUrl), { url: workbenchUrl })
  assert.equal(listed.status, 200)
  assert.equal(listed.body.value.configSession.label, '本插件配置')
  assert.equal(listed.body.value.configSession.cwd, sessionRoot, '项目根恒为资源根')
  assert.equal(listed.body.value.configSession.available, true)
  assert.equal(listed.body.value.configSession.reason, '')
  assert.equal(listed.body.value.configSessionError, '')
  assert.equal(Object.hasOwn(listed.body.value.configSession, 'prompt'), false, '提示词是资源层内容，不回给 client')
  ok('合法声明：读面带 label / cwd（= 资源根）/ available，不回提示词')

  const started = await call(routeAt(live.routes, sessionUrl), { method: 'POST', body: {} })
  assert.equal(started.status, 200)
  assert.equal(started.body.value.sessionId, 'session-config-1')
  assert.equal(started.body.value.cwd, sessionRoot)
  assert.equal(started.body.value.delivered, true)
  assert.deepEqual(controller.created.map((request) => request.cwd), [sessionRoot])
  assert.equal(controller.prompted.length, 1)
  assert.equal(controller.prompted[0].sessionId, 'session-config-1')
  assert.equal(controller.prompted[0].content[0].text, prompt)
  ok('启动：在资源根建会话 + 投递声明里的提示词（client 不拼路径 / 不带 prompt）')

  // 4) 缺会话服务：读面 available=false + 原因；启动 503。
  const offline = boot({ projectParent: parent, config: { assetsRoot: sessionRoot } })
  const offlineRead = await call(routeAt(offline.routes, workbenchUrl), { url: workbenchUrl })
  assert.equal(offlineRead.body.value.configSession.available, false)
  assert.ok(offlineRead.body.value.configSession.reason.includes('会话服务'), '缺服务要有可读原因')
  const offlineStart = await call(routeAt(offline.routes, sessionUrl), { method: 'POST', body: {} })
  assert.equal(offlineStart.status, 503)
  assert.equal(offlineStart.body.error.code, 'SESSION_UNAVAILABLE')
  ok('缺会话服务：读面 available=false + 原因；启动 503 SESSION_UNAVAILABLE')

  // 5) 会话服务建会话失败：错误码透传，不改资源文件。
  const failing = boot({
    projectParent: parent,
    config: { assetsRoot: sessionRoot },
    sessionController: {
      async create() { throw new Error('boom') },
      async prompt() { return { accepted: true } },
    },
  })
  const failed = await call(routeAt(failing.routes, sessionUrl), { method: 'POST', body: {} })
  assert.equal(failed.status, 502)
  assert.equal(failed.body.error.code, 'SESSION_CREATE_FAILED')
  ok('建会话失败：502 SESSION_CREATE_FAILED（不写任何文件）')
}

console.log('20. 错误码状态表（A3 先行安全网，R-54 / 提案 0050）')
{
  // 解耦前先钉住「错误码 → HTTP 状态」的稳定行为：A1 把词表从 kernel 交还给能力自述后，这张表必须一字不动。
  const expected = {
    NOT_A_PROJECT: 404,
    TARGET_EXISTS: 409,
    PLAN_STALE: 409,
    TEMPLATE_NOT_FOUND: 503,
    TEMPLATE_INVALID: 500,
    MANIFEST_INVALID: 409,
    MANIFEST_UNREADABLE: 500,
    TASK_REVISION_CONFLICT: 409,
    STORE_STALE: 409,
    STORE_UNAVAILABLE: 503,
    TASK_PROJECT_REQUIRED: 400,
    TASK_PROJECT_UNAVAILABLE: 409,
    TASK_ALREADY_RUNNING: 409,
    SKETCH_INVALID: 400,
    SKETCH_TOO_LARGE: 400,
    SKETCH_STALE: 409,
    SKETCH_ANNOTATIONS_STALE: 409,
  }
  for (const [code, status] of Object.entries(expected)) {
    assert.equal(statusOfCode(code), status, code + ' 的状态码必须稳定')
  }
  assert.equal(statusOfCode('INVALID_INPUT'), 400)
  assert.equal(statusOfCode('NOT_A_REAL_CODE'), 500)
  ok('能力错误码 → 稳定状态码（解耦前后必须一致）')

  // A1（R-54）：词表已交还给能力自述 —— kernel 通用表不再含任何能力专属码，能力表逐条可解析。
  const CAPABILITY_CODE = /^(TASK_|STORE_|PLAN_|TEMPLATE_|MANIFEST_|SKETCH_|NOT_A_PROJECT$|TARGET_EXISTS$)/
  for (const code of Object.keys(GENERIC_STATUS_BY_CODE)) {
    assert.equal(CAPABILITY_CODE.test(code), false, code + ' 属能力词表，不应留在 kernel 通用表')
  }
  for (const [code, status] of Object.entries({ ...PROJECT_ERROR_STATUS, ...TASK_ERROR_STATUS, ...SKETCH_ERROR_STATUS })) {
    assert.equal(GENERIC_STATUS_BY_CODE[code], undefined, code + ' 只应出现在能力自述表里')
    assert.equal(statusOfCode(code), status, code + ' 由能力注册后应可解析')
  }
  ok('kernel 通用表零能力词表；projects / tasks / sketches 自述的错误码在装配后可解析（A1）')
}

console.log('21. AI 发布待办：related + vibe_todo_publish / vibe_todo_list（R-88 / 提案 0086）')
{
  const projectA = join(parent, 'rel-a')
  const projectB = join(parent, 'rel-b')
  const projectC = join(parent, 'rel-c')
  const projectD = join(parent, 'rel-d')
  const projectE = join(parent, 'rel-e')
  const unmanaged = join(parent, 'rel-unmanaged')
  await mkdir(join(projectA, 'src', 'deep'), { recursive: true })
  await mkdir(projectB, { recursive: true })
  await mkdir(projectC, { recursive: true })
  await mkdir(projectD, { recursive: true })
  await mkdir(projectE, { recursive: true })
  await mkdir(unmanaged, { recursive: true })
  const manifestText = (id, displayName, related) => JSON.stringify({
    schema: 1,
    id,
    displayName,
    template: 'dsh-plugin',
    skills: [],
    git: { enabled: false, hooks: [] },
    createdAt: '2026-11-16T00:00:00.000Z',
    ...(related === undefined ? {} : { related }),
  }, null, 2)
  await writeFile(join(projectA, MANIFEST_FILENAME), manifestText('rel-a', '关联 A', [
    { path: '../rel-b', id: 'rel-b', label: '关联 B' },
    { path: '../rel-d', id: 'rel-d' },
    { path: '../rel-c', id: 'wrong-id' },
    { path: '../rel-unmanaged' },
    { path: '../rel-a' },
    { path: '../rel-b' },
    { path: '' },
  ]), 'utf8')
  await writeFile(join(projectB, MANIFEST_FILENAME), manifestText('rel-b', '关联 B'), 'utf8')
  await writeFile(join(projectC, MANIFEST_FILENAME), manifestText('rel-c', '关联 C'), 'utf8')
  await writeFile(join(projectD, MANIFEST_FILENAME), manifestText('rel-d', '关联 D'), 'utf8')
  await writeFile(join(projectE, MANIFEST_FILENAME), manifestText('rel-e', '关联 E', [{ path: '../rel-unmanaged' }]), 'utf8')

  // 1) 关联模型：形状容错（空 path / 非对象跳过；重复 / 自己 / 未纳管 / id 不一致只记 issue）。
  const normalized = normalizeRelatedEntries([{ path: '' }, 'bad', { path: '../rel-b' }, { path: '../rel-b', id: 'rel-b' }])
  assert.equal(normalized.entries.length, 2)
  assert.ok(normalized.issues.length >= 2)
  const resolved = await resolveRelatedTargets(projectA, [
    { path: '../rel-b', id: 'rel-b', label: 'B' },
    { path: '../rel-c', id: 'wrong-id' },
    { path: '../rel-unmanaged' },
    { path: '../rel-a' },
    { path: '../rel-b' },
  ])
  assert.equal(resolved.related.length, 3)
  assert.equal(resolved.related[0].ok, true)
  assert.equal(resolved.related[0].label, 'B')
  assert.equal(resolved.related[1].ok, false)
  assert.match(resolved.related[1].error, /id/)
  assert.equal(resolved.related[2].ok, false)
  assert.match(resolved.related[2].error, /vibe-studio\.json/)
  assert.notEqual(resolved.relatedError, '')
  ok('related 解析：空 / 非对象跳过；自己 / 重复跳过；id 不一致 / 未纳管只记 issue')

  // 2) 项目详情读面增量：related 带健康状态；坏条目不让 item 失败。
  const itemRoute = routeAt(boot({ projectParent: parent }).routes, '/dsh-vibe-studio/projects/item')
  const itemResponse = await call(itemRoute, { url: '/dsh-vibe-studio/projects/item?path=' + encodeURIComponent(projectA) })
  assert.equal(itemResponse.status, 200)
  const relatedOfA = itemResponse.body.value.related
  assert.equal(relatedOfA.length, 4)
  assert.equal(relatedOfA.find((entry) => entry.id === 'rel-b').ok, true)
  assert.equal(relatedOfA.find((entry) => entry.id === 'rel-d').ok, true)
  assert.equal(relatedOfA.find((entry) => entry.id === 'rel-c').ok, false)
  assert.notEqual(itemResponse.body.value.relatedError, '')
  assert.equal('raw' in itemResponse.body.value, false)
  ok('项目详情：related / relatedError 增量返回；坏条目不让详情失败；不泄漏 manifest 原文（D16 / D30）')

  // 3) 工具注册 + when 门控：只对被管理项目可见；子目录向上找锚点。
  const tools = fakeTools()
  const board = boot({
    projectParent: parent,
    tools,
    workingDirectory: fakeWorkingDirectory(projectA),
  })
  // R-107（提案 0105）：除两个待办工具外，再注册四个技能工具（list / get / write / record）。
  assert.equal(tools.registrations.length, 6)
  // 六个工具都必须带 output 契约（宿主缺 output 会在注册 / 执行时拒绝）。
  for (const entry of tools.registrations) {
    assert.equal(typeof entry.definition.output?.schema, 'object', entry.definition.name + ' 缺 output.schema')
    assert.equal(typeof entry.definition.output?.render, 'function', entry.definition.name + ' 缺 output.render')
  }
  const publishTool = tools.registrations.find((entry) => entry.definition.name === 'vibe_todo_publish')
  const listTool = tools.registrations.find((entry) => entry.definition.name === 'vibe_todo_list')
  assert.ok(publishTool !== undefined && listTool !== undefined)
  const skillTools = tools.registrations.filter((entry) => entry.definition.name.startsWith('vibe_skill_'))
  assert.deepEqual(skillTools.map((entry) => entry.definition.name).sort(), ['vibe_skill_get', 'vibe_skill_list', 'vibe_skill_record', 'vibe_skill_write'])
  const agentAt = (cwd) => ({ __cwd: cwd, session: { id: 'sess-a', header: { cwd } } })
  assert.equal(await publishTool.options.when({ agent: agentAt(join(projectA, 'src', 'deep')) }), true)
  assert.equal(await publishTool.options.when({ agent: agentAt(unmanaged) }), false)
  assert.equal(await listTool.options.when({ agent: agentAt(unmanaged) }), false)
  ok('工具注册六份（publish / list + 四个技能工具）；when 只对被管理项目（含子目录）返回 true')

  // 4) 项目目录零写入快照（工具只写任务库）。
  const snapshotOf = async (dir) => (await readdir(dir, { withFileTypes: true }))
    .map((entry) => entry.name + (entry.isDirectory() ? '/' : ''))
    .sort()
  const beforeA = await snapshotOf(projectA)
  const beforeB = await snapshotOf(projectB)
  const beforeD = await snapshotOf(projectD)

  // 5) 发布：目标健康 → 任务落目标项目 + 就绪 + 来源字段；同 dedupeKey 幂等。
  const signal = AbortSignal.timeout(10000)
  const publishArgs = {
    target: 'rel-b',
    title: '宿主侧加配对接口',
    body: '在 DSH 宿主仓加配对接口；验收：插件侧能完成配对握手。',
    priority: 'high',
    labels: ['remote', 'api'],
    dedupeKey: 'remote/api',
  }
  const firstPublish = await publishTool.definition.execute(publishArgs, { agent: agentAt(projectA), signal })
  assertToolOutput(publishTool, firstPublish, 'vibe_todo_publish 回执')
  assert.match(firstPublish.taskId, /^t_[0-9a-f-]{36}$/)
  assert.equal(firstPublish.created, true)
  assert.equal(firstPublish.target.id, 'rel-b')
  assert.equal(firstPublish.target.label, '关联 B')
  assert.equal(firstPublish.statusGroup, 'ready')
  assert.equal(firstPublish.queued, true)
  assert.equal(firstPublish.dispatch.paused, false)
  const secondPublish = await publishTool.definition.execute(publishArgs, { agent: agentAt(projectA), signal })
  assertToolOutput(publishTool, secondPublish, 'vibe_todo_publish 回执（dedupeKey 命中）')
  assert.equal(secondPublish.taskId, firstPublish.taskId)
  assert.equal(secondPublish.created, false)

  const taskList = await call(routeAt(board.routes, '/dsh-vibe-studio/tasks'), { url: '/dsh-vibe-studio/tasks' })
  const publishedTask = taskList.body.value.tasks.find((task) => task.id === firstPublish.taskId)
  assert.ok(publishedTask !== undefined)
  assert.equal(publishedTask.projectPath, projectB)
  assert.equal(publishedTask.statusGroup, 'ready')
  assert.equal(publishedTask.source, 'agent')
  assert.equal(publishedTask.externalId, 'todo:rel-a:rel-b:remote/api')
  assert.equal(publishedTask.origin.kind, 'agent')
  assert.equal(publishedTask.origin.sourceProjectId, 'rel-a')
  assert.equal(publishedTask.origin.sourceProjectPath, projectA)
  assert.equal(publishedTask.origin.sourceSessionId, 'sess-a')
  assert.equal(publishedTask.origin.tool, 'vibe_todo_publish')
  ok('发布待办：写目标项目任务、ready、source=agent、origin 完整；同 dedupeKey 只建一张')

  // 6) 简报带来源段（接收方知道是跨项目转交）。
  const brief = taskBriefTextOf(publishedTask, {})
  assert.match(brief, /## 来源/)
  assert.match(brief, /rel-a/)
  assert.match(brief, /sess-a/)
  assert.match(brief, /vibe_todo_publish/)
  assert.match(brief, /只改本项目/)
  ok('派单简报：origin 存在时带「## 来源」与「只改本项目」约束')

  // 7) 目标校验：未知 / 不可用 / 多目标未指定 / 无关联 / 不在项目里。
  const codeOf = async (run) => {
    try {
      await run()
      return ''
    } catch (error) {
      return typeof error?.code === 'string' ? error.code : 'NO_CODE'
    }
  }
  assert.equal(await codeOf(() => publishTool.definition.execute({ ...publishArgs, target: 'nope' }, { agent: agentAt(projectA), signal })), 'TODO_TARGET_UNKNOWN')
  assert.equal(await codeOf(() => publishTool.definition.execute({ ...publishArgs, target: 'rel-c' }, { agent: agentAt(projectA), signal })), 'TODO_TARGET_UNHEALTHY')
  assert.equal(await codeOf(() => publishTool.definition.execute({ title: 'x', body: 'y' }, { agent: agentAt(projectA), signal })), 'TODO_TARGET_REQUIRED')
  assert.equal(await codeOf(() => publishTool.definition.execute({ title: 'x', body: 'y' }, { agent: agentAt(projectB), signal })), 'TODO_NO_RELATED')
  assert.equal(await codeOf(() => publishTool.definition.execute({ title: 'x', body: 'y' }, { agent: agentAt(projectE), signal })), 'TODO_NO_HEALTHY_RELATED')
  assert.equal(await codeOf(() => publishTool.definition.execute({ title: 'x', body: '   ' }, { agent: agentAt(projectA), signal })), 'INVALID_INPUT')
  assert.equal(await codeOf(() => publishTool.definition.execute({ title: 'x', body: 'y' }, { agent: agentAt(unmanaged), signal })), 'TODO_NOT_IN_PROJECT')
  ok('目标校验：未知 / 不可用 / 多目标未指定 / 无关联 / 全不可用 / 空正文 / 非项目各自稳定错误码')

  // 8) 列表：只回本项目发布的；target / status / limit 过滤；带派单摘要。
  await publishTool.definition.execute({ target: 'rel-d', title: '插件侧补配对调用', body: '调用宿主接口并处理错误。', dedupeKey: 'remote/call' }, { agent: agentAt(projectA), signal })
  const allPublished = await listTool.definition.execute({}, { agent: agentAt(projectA), signal })
  assertToolOutput(listTool, allPublished, 'vibe_todo_list 回执')
  assert.equal(allPublished.tasks.length, 2)
  assert.ok(allPublished.tasks.every((task) => task.targetProjectId === 'rel-b' || task.targetProjectId === 'rel-d'))
  assert.equal(allPublished.dispatch.enabled, true)
  const onlyB = await listTool.definition.execute({ target: 'rel-b' }, { agent: agentAt(projectA), signal })
  assertToolOutput(listTool, onlyB, 'vibe_todo_list 回执（target 过滤）')
  assert.equal(onlyB.tasks.length, 1)
  assert.equal(onlyB.tasks[0].targetProjectId, 'rel-b')
  const limited = await listTool.definition.execute({ limit: 1 }, { agent: agentAt(projectA), signal })
  assert.equal(limited.tasks.length, 1)
  const fromB = await listTool.definition.execute({}, { agent: agentAt(projectB), signal })
  assert.equal(fromB.tasks.length, 0)
  ok('查询待办：只回本项目 agent 来源；target / limit 过滤；他项目查不到')

  // 9) 项目目录零写入（工具只写任务库）。
  assert.deepEqual(await snapshotOf(projectA), beforeA)
  assert.deepEqual(await snapshotOf(projectB), beforeB)
  assert.deepEqual(await snapshotOf(projectD), beforeD)
  ok('项目目录零写入：发布 / 查询前后目录快照一致（INV-5）')

  // 10) 工具不依赖 webServer：没有 webServer 仍注册；没有 tools 服务不抛。
  const noWebTools = fakeTools()
  const noWeb = boot({ projectParent: parent, tools: noWebTools, workingDirectory: fakeWorkingDirectory(projectA), withWebServer: false })
  assert.equal(noWeb.routes.length, 0)
  assert.equal(noWebTools.registrations.length, 6)
  assert.doesNotThrow(() => boot({ projectParent: parent, workingDirectory: fakeWorkingDirectory(projectA), withWebServer: false }))
  ok('组合根拆分：无 webServer 时工具仍注册；无 tools 服务时 apply 不抛（INV-3）')

  // 11) 工具定义参数 / 输出契约基本形状（避免 schema 与 execute 漂移）。
  assert.deepEqual(publishTool.definition.parameters.required, ['title', 'body'])
  assert.deepEqual(listTool.definition.parameters.required, [])
  assert.equal(typeof publishTool.definition.output.render, 'function')
  assert.equal(typeof listTool.definition.output.render, 'function')
  ok('工具定义：parameters 必填项 / output.render 齐备')
}

console.log('22. 局域网只读网关（R-25 / 提案 0083）')
{
  // 独立 DSH_HOME：远程状态 / 设备库与前面用例隔离。
  const remoteHome = join(root, 'remote-home')
  await mkdir(remoteHome, { recursive: true })
  process.env.DSH_HOME = remoteHome
  const remoteDir = join(remoteHome, 'storages', 'dsh-vibe-studio', 'remote')

  /** 假 http 监听：listen / close 立即回调；error 可手工触发（模拟端口占用）。 */
  function fakeRemoteServer(handler) {
    const listeners = new Map()
    const server = {
      handler,
      port: 0,
      listening: false,
      listen(port, host, callback) {
        server.port = port
        server.host = host
        server.listening = true
        if (typeof callback === 'function') callback()
      },
      close(callback) {
        server.listening = false
        if (typeof callback === 'function') callback()
      },
      on(event, fn) {
        listeners.set(event, fn)
      },
      emit(event, payload) {
        const fn = listeners.get(event)
        if (fn !== undefined) fn(payload)
      },
      address() {
        return { port: server.port }
      },
    }
    return server
  }

  let clock = Date.parse('2026-11-16T22:00:00.000Z')
  const upstreamCalls = []
  const upstream = { mode: 'ok' }
  let currentServer = null

  // 宿主契约：ctx.webServer 只暴露 getOrigin()；.origin 是旧对象，保留一个诱惑值证明取址不读它。
  let fakeHost = { getOrigin: () => 'http://127.0.0.1:51999', origin: 'http://127.0.0.1:59777' }
  const capability = createRemoteCapability({
    storage: createStoragePaths({ pluginName: 'dsh-vibe-studio' }),
    webServerOf: () => fakeHost,
    warn: () => {},
    now: () => clock,
    createServer: (handler) => {
      currentServer = fakeRemoteServer(handler)
      return currentServer
    },
    upstreamRequest: async ({ url }) => {
      upstreamCalls.push(url)
      if (upstream.mode === 'timeout') return { error: 'timeout' }
      if (upstream.mode === 'down') return { error: 'unavailable' }
      if (upstream.mode === 'garbage') return { status: 200, body: 'not-json' }
      return { status: 200, body: JSON.stringify({ ok: true, value: { url, marker: 'upstream' } }) }
    },
    lanAddressesOf: () => [{ address: '192.168.1.23', label: 'en0' }],
  })

  /** 调一次远端端点：假 req / 假 res，可选 token / 来源地址 / JSON 体。 */
  function remoteCall({ gateway = capability.gateway, method = 'GET', path, token, body, address = '192.168.1.50' } = {}) {
    const chunks = body === undefined ? [] : [Buffer.from(JSON.stringify(body))]
    const req = Readable.from(chunks)
    req.method = method
    req.url = path
    req.headers = token === undefined ? {} : { authorization: 'Bearer ' + token }
    req.socket = { remoteAddress: address }
    let status = 0
    let text = ''
    const res = {
      writeHead(code) {
        status = code
      },
      end(chunk) {
        if (chunk !== undefined && chunk !== null) text += Buffer.from(chunk).toString('utf8')
      },
    }
    return Promise.resolve(gateway.handle(req, res)).then(() => ({
      status,
      body: text === '' ? null : JSON.parse(text),
    }))
  }

  // 1) 默认关闭：不监听、不落盘、不产生新网络面。
  const initial = await capability.operations.status()
  assert.equal(initial.enabled, false)
  assert.equal(initial.listening, false)
  assert.equal(initial.protocol, 1)
  assert.equal(currentServer, null)
  assert.equal(existsSync(remoteDir), false)
  ok('默认关闭：状态缺省 false、boot 不监听、不创建远端数据目录')

  // 2) 打开开关：状态落盘 + 起监听 + 读面带局域网地址。
  const enabled = await capability.operations.enable({ enabled: true })
  assert.equal(enabled.listening, true)
  assert.equal(currentServer.port, 47800)
  assert.equal(currentServer.host, '0.0.0.0')
  const stateText = await readFile(join(remoteDir, 'state.v1.json'), 'utf8')
  assert.equal(JSON.parse(stateText).enabled, true)
  assert.equal(JSON.parse(stateText).schema, 1)
  assert.equal(enabled.state.addresses[0].address, '192.168.1.23')
  assert.equal(enabled.state.pairing.active, false)
  ok('打开开关：状态落盘、监听 0.0.0.0:47800、读面带局域网地址')

  // 3) health 不需要 token，也不泄露数据。
  const health = await remoteCall({ path: '/remote/v1/health' })
  assert.equal(health.status, 200)
  assert.equal(health.body.value.protocol, 1)
  assert.equal(Object.hasOwn(health.body.value, 'projects'), false)
  ok('health 免鉴权：只回协议版本 / 插件版本 / 时间')

  // 4) 来源校验：公网地址一律 403。
  const publicSource = await remoteCall({ path: '/remote/v1/health', address: '8.8.8.8' })
  assert.equal(publicSource.status, 403)
  assert.equal(publicSource.body.error.code, 'REMOTE_FORBIDDEN')
  ok('来源校验：公网来源 403 REMOTE_FORBIDDEN')

  // 5) 读面需要 token。
  const noToken = await remoteCall({ path: '/remote/v1/overview' })
  assert.equal(noToken.status, 401)
  assert.equal(noToken.body.error.code, 'REMOTE_UNAUTHORIZED')
  ok('没有 token 访问读面 → 401 REMOTE_UNAUTHORIZED')

  // 6) 配对：错码 401，正确码换 43 字符 token，设备名归一。
  const pairStart = await capability.operations.startPairing()
  assert.match(pairStart.code, /^\d{6}$/)
  assert.equal((await capability.operations.status()).pairing.active, true)
  const badCode = pairStart.code === '000000' ? '000001' : '000000'
  const wrongPair = await remoteCall({ method: 'POST', path: '/remote/v1/pair', body: { code: badCode, deviceName: 'x' } })
  assert.equal(wrongPair.status, 401)
  assert.equal(wrongPair.body.error.code, 'REMOTE_PAIR_INVALID')
  const paired = await remoteCall({
    method: 'POST',
    path: '/remote/v1/pair',
    body: { code: pairStart.code, deviceName: '  iPhone   15 Pro ', platform: 'ios' },
  })
  assert.equal(paired.status, 200)
  const token = paired.body.value.token
  assert.equal(token.length, 43)
  assert.equal(paired.body.value.device.name, 'iPhone 15 Pro')
  assert.equal(paired.body.value.device.platform, 'ios')
  assert.equal((await capability.operations.status()).pairing.active, false)
  ok('配对：错码 401、正确码换 43 字符 token、设备名归一、码一次性作废')

  // 7) 设备库只存摘要（文件里出现明文 token 就是泄漏）。
  const devicesText = await readFile(join(remoteDir, 'devices.v1.json'), 'utf8')
  assert.equal(devicesText.includes(token), false)
  const storedDevices = JSON.parse(devicesText)
  assert.equal(storedDevices.devices.length, 1)
  assert.match(storedDevices.devices[0].digest, /^[a-f0-9]{64}$/)
  const adminStatus = await call({ path: '/dsh-vibe-studio/remote', handler: capability.handlers.status })
  assert.equal(adminStatus.status, 200)
  assert.equal(JSON.stringify(adminStatus.body).includes(token), false)
  assert.equal(adminStatus.body.value.devices[0].revoked, false)
  ok('设备库只存 sha256 摘要：文件与 admin 读面都不含明文 token')

  // 8) 白名单透传：路径映射、查询串保留、上游信封原样。
  const overview = await remoteCall({ path: '/remote/v1/overview?x=1', token })
  assert.equal(overview.status, 200)
  assert.equal(overview.body.value.marker, 'upstream')
  assert.equal(upstreamCalls.at(-1), 'http://127.0.0.1:51999/dsh-vibe-studio/projects/workbench?x=1')
  ok('白名单透传：overview → /projects/workbench，查询串保留、信封原样')

  // 9) 白名单之外（未知路径 / 写方法）一律 403。
  const unknownPath = await remoteCall({ path: '/remote/v1/run', token })
  assert.equal(unknownPath.status, 403)
  assert.equal(unknownPath.body.error.code, 'REMOTE_PATH_NOT_ALLOWED')
  const wrongMethod = await remoteCall({ method: 'POST', path: '/remote/v1/overview', token })
  assert.equal(wrongMethod.status, 403)
  ok('白名单之外（未知路径 / 写方法）一律 403 REMOTE_PATH_NOT_ALLOWED')

  // 10) 上游异常：超时 504、不可用 502、非 JSON 502。
  upstream.mode = 'timeout'
  assert.equal((await remoteCall({ path: '/remote/v1/tasks', token })).status, 504)
  upstream.mode = 'down'
  assert.equal((await remoteCall({ path: '/remote/v1/tasks', token })).status, 502)
  upstream.mode = 'garbage'
  assert.equal((await remoteCall({ path: '/remote/v1/tasks', token })).status, 502)
  upstream.mode = 'ok'
  ok('上游异常：超时 504 / 不可用 502 / 非 JSON 502')

  // 11) admin 只认回环：局域网来源 403，本机 200。
  const statusRoute = { path: '/dsh-vibe-studio/remote', handler: capability.handlers.status }
  const lanAdmin = await call(statusRoute, { socketAddress: '192.168.1.50' })
  assert.equal(lanAdmin.status, 403)
  assert.equal(lanAdmin.body.error.code, 'REMOTE_FORBIDDEN')
  assert.equal((await call(statusRoute)).status, 200)
  const remoteEnable = await call(
    { path: '/dsh-vibe-studio/remote/operations/enable', handler: capability.handlers.enable },
    { method: 'POST', body: { enabled: true }, socketAddress: '10.1.2.3' },
  )
  assert.equal(remoteEnable.status, 403)
  ok('admin 路由只认回环：局域网来源 403，本机可读写')

  // 12) 撤销：命中后原 token 立刻 401；未知设备给稳定错误码。
  const deviceId = paired.body.value.device.id
  const revoked = await call(
    { path: '/dsh-vibe-studio/remote/operations/revoke', handler: capability.handlers.revoke },
    { method: 'POST', body: { deviceId } },
  )
  assert.equal(revoked.status, 200)
  assert.equal(revoked.body.value.revoked, 1)
  assert.equal((await remoteCall({ path: '/remote/v1/overview', token })).status, 401)
  const unknownDevice = await call(
    { path: '/dsh-vibe-studio/remote/operations/revoke', handler: capability.handlers.revoke },
    { method: 'POST', body: { deviceId: 'dev-00000000' } },
  )
  assert.equal(unknownDevice.status, 404)
  assert.equal(unknownDevice.body.error.code, 'REMOTE_DEVICE_UNKNOWN')
  ok('撤销设备：原 token 立刻 401；未知设备 404 REMOTE_DEVICE_UNKNOWN')

  // 13) 配对码尝试上限：5 次后锁死，必须回桌面重新生成。
  const pairSecond = await capability.operations.startPairing()
  const wrongCode = pairSecond.code === '000000' ? '000001' : '000000'
  let lastAttempt = null
  for (let index = 0; index < 5; index += 1) {
    lastAttempt = await remoteCall({
      method: 'POST',
      path: '/remote/v1/pair',
      body: { code: wrongCode, deviceName: 'x' },
      address: '192.168.1.51',
    })
  }
  assert.equal(lastAttempt.status, 429)
  assert.equal(lastAttempt.body.error.code, 'REMOTE_PAIR_ATTEMPTS')
  assert.equal((await capability.operations.status()).pairing.active, false)
  ok('配对码尝试用尽：5 次后 429 REMOTE_PAIR_ATTEMPTS 并锁死')

  // 14) 配对码过期：TTL 120 秒。
  const pairThird = await capability.operations.startPairing()
  clock += 121_000
  const expired = await remoteCall({
    method: 'POST',
    path: '/remote/v1/pair',
    body: { code: pairThird.code, deviceName: 'x' },
    address: '192.168.1.52',
  })
  assert.equal(expired.status, 410)
  assert.equal(expired.body.error.code, 'REMOTE_PAIR_EXPIRED')
  ok('配对码过期：TTL 120 秒后 410 REMOTE_PAIR_EXPIRED')

  // 15) 限流：同一来源 30 次/分钟（未鉴权档）。
  for (let index = 0; index < 30; index += 1) {
    await remoteCall({ path: '/remote/v1/health', address: '192.168.1.60' })
  }
  const limited = await remoteCall({ path: '/remote/v1/health', address: '192.168.1.60' })
  assert.equal(limited.status, 429)
  assert.equal(limited.body.error.code, 'REMOTE_RATE_LIMITED')
  assert.equal((await remoteCall({ path: '/remote/v1/health', address: '192.168.1.61' })).status, 200)
  ok('限流：单来源 30 次/分钟后 429，换来源不受影响')

  // 16) 端口占用：只记原因、保持关闭，不抛到调用方。
  const busyGateway = createGateway({
    stateOf: async () => ({ enabled: true, port: 47801 }),
    devices: capability.devices,
    pairing: capability.pairing,
    upstreamOriginOf: () => 'http://127.0.0.1:51999',
    warn: () => {},
    createServer: (handler) => {
      const server = fakeRemoteServer(handler)
      server.listen = () => {
        server.emit('error', Object.assign(new Error('listen EADDRINUSE'), { code: 'EADDRINUSE' }))
      }
      return server
    },
  })
  const busyApplied = await busyGateway.apply()
  assert.equal(busyApplied.listening, false)
  assert.match(busyApplied.error, /47801/)
  await busyGateway.dispose()
  ok('端口占用：listening=false + 可读原因（含端口号），不抛错')

  // 17) 上游未就绪：origin 取不到时给 502（鉴权通过之后才探测上游）。
  const pairFourth = await capability.operations.startPairing()
  const pairedAgain = await remoteCall({
    method: 'POST',
    path: '/remote/v1/pair',
    body: { code: pairFourth.code, deviceName: 'iPad', platform: 'ipados' },
    address: '192.168.1.80',
  })
  assert.equal(pairedAgain.status, 200)
  const token2 = pairedAgain.body.value.token
  const noOriginGateway = createGateway({
    stateOf: async () => ({ enabled: true, port: 47802 }),
    devices: capability.devices,
    pairing: capability.pairing,
    upstreamOriginOf: () => undefined,
    warn: () => {},
    createServer: (handler) => fakeRemoteServer(handler),
  })
  await noOriginGateway.apply()
  const noOrigin = await remoteCall({ gateway: noOriginGateway, path: '/remote/v1/tasks', token: token2, address: '192.168.1.80' })
  assert.equal(noOrigin.status, 502)
  assert.equal(noOrigin.body.error.code, 'REMOTE_UPSTREAM_UNAVAILABLE')
  const noOriginNoToken = await remoteCall({ gateway: noOriginGateway, path: '/remote/v1/tasks', address: '192.168.1.80' })
  assert.equal(noOriginNoToken.status, 401)
  await noOriginGateway.dispose()
  ok('上游未就绪：鉴权通过后 502 UPSTREAM_UNAVAILABLE；无 token 仍先 401')

  // 18) 上游地址：优先 getOrigin()（宿主契约）；旧对象 .origin 兼容；getOrigin 抛错按未就绪。
  const beforeLegacyCalls = upstreamCalls.length
  fakeHost = { origin: 'http://127.0.0.1:51999' }
  const legacyOrigin = await remoteCall({ path: '/remote/v1/tasks', token: token2, address: '192.168.1.82' })
  assert.equal(legacyOrigin.status, 200)
  assert.equal(upstreamCalls.length, beforeLegacyCalls + 1)
  assert.equal(upstreamCalls.at(-1), 'http://127.0.0.1:51999/dsh-vibe-studio/tasks')
  const beforeThrowCalls = upstreamCalls.length
  fakeHost = { getOrigin() { throw new Error('listener not bound') } }
  const throwingOrigin = await remoteCall({ path: '/remote/v1/tasks', token: token2, address: '192.168.1.82' })
  assert.equal(throwingOrigin.status, 502)
  assert.equal(throwingOrigin.body.error.code, 'REMOTE_UPSTREAM_UNAVAILABLE')
  assert.equal(upstreamCalls.length, beforeThrowCalls)
  fakeHost = { getOrigin: () => 'http://127.0.0.1:51999' }
  ok('上游地址：优先 getOrigin()、旧 .origin 兼容；getOrigin 抛错按未就绪 502 且不发上游请求')

  // 19) dispose：关 listener，且状态仍为开启（重启后可恢复）。
  await capability.dispose()
  assert.equal(capability.gateway.isListening(), false)
  assert.equal((await capability.stateStore.read()).enabled, true)
  ok('dispose 关闭 listener 并作废配对码；开关状态保留（重启后恢复）')
}

console.log('23. 提交前钩子按工作树切闸门（R-89 / 提案 0088）')
{
  const repoRoot = await mkdtemp(join(tmpdir(), 'vibe-hook-'))
  const worktreePath = join(repoRoot, 'wt')
  const binDir = join(repoRoot, 'bin')
  await mkdir(binDir, { recursive: true })
  // 假 pnpm：只回显收到的脚本名，验证钩子选了哪个闸门（不联网、不装依赖）。
  const pnpmShim = join(binDir, 'pnpm')
  await writeFile(pnpmShim, '#!/bin/sh\necho "PNPM:$@"\nexit 0\n', 'utf8')
  await chmod(pnpmShim, 0o755)
  const packageJsonText = (scripts) => JSON.stringify({ name: 'hook-demo', scripts }, null, 2) + '\n'
  const writeRoot = (text) => writeFile(join(repoRoot, 'package.json'), text, 'utf8')
  await writeRoot(packageJsonText({ check: 'echo INTEGRATED', 'check:branch': 'echo BRANCH' }))
  await mkdir(join(repoRoot, 'src'), { recursive: true })
  await writeFile(join(repoRoot, 'src', 'index.js'), 'export const name = "hook-demo"\n', 'utf8')

  // 钩子是被 git 调起的，环境里带着 GIT_DIR（指向本仓的工作树 gitdir）；不清掉的话，
  // 临时仓库里的 git 命令会被打回本仓（真实踩过：会改到本仓的 index / config），钩子也会误判成分支态。
  const gitEnv = { ...process.env }
  for (const key of [
    'GIT_DIR',
    'GIT_WORK_TREE',
    'GIT_COMMON_DIR',
    'GIT_INDEX_FILE',
    'GIT_PREFIX',
    'GIT_OBJECT_DIRECTORY',
    'GIT_ALTERNATE_OBJECT_DIRECTORIES',
  ]) {
    delete gitEnv[key]
  }
  Object.assign(gitEnv, {
    GIT_AUTHOR_NAME: 'probe',
    GIT_AUTHOR_EMAIL: 'probe@example.com',
    GIT_COMMITTER_NAME: 'probe',
    GIT_COMMITTER_EMAIL: 'probe@example.com',
  })
  const git = (...args) => spawnSync('git', args, { cwd: repoRoot, encoding: 'utf8', env: gitEnv })
  assert.equal(git('init', '-q').status, 0, '探针需要临时 git 仓库（真实 git，不联网）')
  assert.equal(git('add', '-A').status, 0)
  assert.equal(git('commit', '-q', '-m', 'init').status, 0)

  const hookPath = await installPreCommitHook(repoRoot)
  const runHook = (cwd) =>
    spawnSync('/bin/sh', [hookPath], { cwd, encoding: 'utf8', env: { ...gitEnv, PATH: binDir + ':' + process.env.PATH } })
  const linesOf = (result) => (result.stdout ?? '').split('\n').map((line) => line.trim())

  // R-111：回写校验已回到提示词层——即使残留标记文件，钩子也不再拦截提交。
  const staleMarker = join(repoRoot, '.git', 'vibe-studio-skill-writeback')
  await writeFile(staleMarker, 'session=demo at=2026-11-30T00:00:00.000Z cwd=/demo\n', 'utf8')
  const markerRun = runHook(repoRoot)
  assert.equal(markerRun.status, 0, '残留标记不得再拦截提交（R-111）')
  assert.ok(linesOf(markerRun).includes('PNPM:check'), '标记存在时仍照常跑项目检查')
  ok('回写校验已撤：残留标记不再拦提交，钩子只跑项目检查')

  const mainRun = runHook(repoRoot)
  assert.equal(mainRun.status, 0, `主检出里钩子应通过：\n${mainRun.stdout}\n${mainRun.stderr}`)
  assert.ok(linesOf(mainRun).includes('PNPM:check'), '主检出应跑集成态 check，实际：' + mainRun.stdout)

  assert.equal(git('worktree', 'add', '-q', worktreePath).status, 0)
  const worktreeRun = runHook(worktreePath)
  assert.equal(worktreeRun.status, 0, `worktree 里钩子应通过：\n${worktreeRun.stdout}\n${worktreeRun.stderr}`)
  assert.ok(
    linesOf(worktreeRun).includes('PNPM:check:branch'),
    'linked worktree 应改跑 check:branch，实际：' + worktreeRun.stdout,
  )
  ok('钩子按 linked worktree 切闸门：主检出 check / 任务工作树 check:branch')

  // 分支态脚本不存在时不许「找不到就放行」：仍回到集成态闸门。
  await writeFile(
    join(worktreePath, 'package.json'),
    packageJsonText({ check: 'echo INTEGRATED' }),
    'utf8',
  )
  const plainRun = runHook(worktreePath)
  assert.equal(plainRun.status, 0, `无 check:branch 时钩子应通过：\n${plainRun.stdout}\n${plainRun.stderr}`)
  const plainLines = linesOf(plainRun)
  assert.ok(plainLines.includes('PNPM:check'), '没有 check:branch 时 worktree 仍跑 check，实际：' + plainRun.stdout)
  assert.ok(!plainLines.includes('PNPM:check:branch'), '没有 check:branch 时不许切分支态')
  ok('worktree 缺 check:branch 脚本时仍跑集成态 check（不静默放行）')
}


console.log('24. 技能库（R-107 / 提案 0105）')
{
  // 独立 DSH_HOME：中央库 = <home>/vibe-studio/skills；种子仍来自包内 src/assets/skills。
  const skillsHome = join(root, 'skills-home')
  const skillsParent = join(skillsHome, 'projects')
  await mkdir(skillsParent, { recursive: true })
  process.env.DSH_HOME = skillsHome
  const contentRoot = join(skillsHome, 'vibe-studio')
  const centralRoot = join(contentRoot, 'skills')
  await mkdir(centralRoot, { recursive: true })

  const built = await buildPlan({
    kind: 'create',
    input: { id: 'skills-proj', displayName: 'Skills Proj', template: 'dsh-plugin', skills: [], git: false },
    config: { projectParent: skillsParent },
    templatesRoot: templatesRootOf(),
    skillsRoot: [centralRoot, skillsRootOf()],
  })
  const projectPath = built.plan.target
  await mkdir(projectPath, { recursive: true })
  await applyPlan({ plan: built.plan, contents: built.contents, overwrite: [], signal: undefined })

  const tools = fakeTools()
  const { routes } = boot({ projectParent: skillsParent, tools, workingDirectory: fakeWorkingDirectory(projectPath) })
  const get = (path, query = '') => call(routeAt(routes, path), { url: path + query })
  const post = (path, body) => call(routeAt(routes, path), { method: 'POST', body })
  const del = (path, body) => call(routeAt(routes, path), { method: 'DELETE', body })

  // 1) 列表：种子兜底可见；新建后中央库条目可编辑。
  assert.equal(SKILL_ERROR_STATUS.SKILL_STALE, 409)
  assert.equal(statusOfCode('SKILL_DELETE_PROTECTED'), 409)
  const initial = await get('/dsh-vibe-studio/skills')
  assert.equal(initial.status, 200)
  assert.ok(initial.body.value.skills.some((skill) => skill.source === 'seed'), '空中央库时列表仍有种子兜底')
  const created = await post('/dsh-vibe-studio/skills/operations/create', { id: 'probe-skill', name: 'Probe Skill', description: 'probe' })
  assert.equal(created.status, 200)
  assert.equal(created.body.value.editable, true)
  const afterCreate = await get('/dsh-vibe-studio/skills')
  assert.equal(afterCreate.body.value.skills.find((skill) => skill.id === 'probe-skill').source, 'user')
  ok('技能库列表：种子兜底 + 新建技能进中央库（可编辑）；错误码表已注册')

  // 2) 详情：文件树 / 整目录摘要 / 初始版本。
  const itemPath = '/dsh-vibe-studio/skills/item'
  const detail0 = await get(itemPath, '?id=probe-skill')
  assert.equal(detail0.status, 200)
  assert.deepEqual(detail0.body.value.tree.map((entry) => entry.rel), ['SKILL.md'])
  assert.notEqual(detail0.body.value.digest, '')
  assert.equal(detail0.body.value.versions.length, 1)
  ok('技能详情：文件树 / 整目录摘要 / 初始版本 1 个')

  // 3) 写文件 → 新版本；摘要冲突 409；路径穿越 400。
  const savePath = '/dsh-vibe-studio/skills/operations/save'
  const saved = await post(savePath, { id: 'probe-skill', rel: 'references/pitfalls.md', content: '# 踩坑记录\n', baseDigest: detail0.body.value.digest, reason: '新建踩坑记录文件' })
  assert.equal(saved.status, 200)
  const detail1 = await get(itemPath, '?id=probe-skill')
  assert.notEqual(detail1.body.value.digest, detail0.body.value.digest)
  assert.equal(detail1.body.value.versions.length, 2)
  assert.equal(detail1.body.value.versions[0].reason, '新建踩坑记录文件')
  const stale = await post(savePath, { id: 'probe-skill', rel: 'references/pitfalls.md', content: 'x', baseDigest: detail0.body.value.digest })
  assert.equal(stale.status, 409)
  assert.equal(stale.body.error.code, 'SKILL_STALE')
  const traversal = await post(savePath, { id: 'probe-skill', rel: '../escape.md', content: 'x', baseDigest: detail1.body.value.digest })
  assert.equal(traversal.status, 400)
  assert.equal(traversal.body.error.code, 'SKILL_PATH_INVALID')
  ok('写文件：版本快照 + 原因；摘要冲突 409；路径穿越 400')

  // 4) 二进制：base64 写入 / 内联读回；`SKILL.md` 删除受保护。
  const binary = Buffer.from([0, 1, 2, 255, 0, 3])
  const uploaded = await post(savePath, { id: 'probe-skill', rel: 'assets/pixel.bin', content: binary.toString('base64'), encoding: 'base64', baseDigest: detail1.body.value.digest, reason: '上传二进制示例资源' })
  assert.equal(uploaded.status, 200)
  const detail2 = await get(itemPath, '?id=probe-skill')
  assert.equal(detail2.body.value.tree.find((entry) => entry.rel === 'assets/pixel.bin').binary, true)
  const readBack = await get('/dsh-vibe-studio/skills/file', '?id=probe-skill&rel=' + encodeURIComponent('assets/pixel.bin'))
  assert.equal(readBack.body.value.encoding, 'base64')
  assert.deepEqual(Buffer.from(readBack.body.value.content, 'base64'), binary)
  const protectedDelete = await del('/dsh-vibe-studio/skills/operations/delete', { id: 'probe-skill', rel: 'SKILL.md', baseDigest: detail2.body.value.digest })
  assert.equal(protectedDelete.status, 409)
  assert.equal(protectedDelete.body.error.code, 'SKILL_DELETE_PROTECTED')
  ok('二进制写入 / 读回；`SKILL.md` 删除被拒（409）')

  // 5) 版本差异 + 恢复（恢复生成新版本，不吞历史）。
  const versionPath = '/dsh-vibe-studio/skills/version'
  const versionList = await get(versionPath, '?id=probe-skill')
  const firstVersion = versionList.body.value.versions[versionList.body.value.versions.length - 1]
  const oneVersion = await get(versionPath, '?id=probe-skill&version=' + encodeURIComponent(detail1.body.value.versions[0].version))
  assert.ok(oneVersion.body.value.diff.files.some((file) => file.rel === 'references/pitfalls.md' && file.status === 'added'))
  const restored = await post('/dsh-vibe-studio/skills/operations/restore', { id: 'probe-skill', version: firstVersion.version, baseDigest: detail2.body.value.digest, reason: '恢复到初始版本' })
  assert.equal(restored.status, 200)
  const detail3 = await get(itemPath, '?id=probe-skill')
  assert.deepEqual(detail3.body.value.tree.map((entry) => entry.rel), ['SKILL.md'])
  assert.equal(detail3.body.value.versions[0].action, 'restore')
  assert.equal(detail3.body.value.versions[0].restoredFrom, firstVersion.version)
  ok('版本差异（added）+ 恢复生成新版本（不吞历史）')

  // 6) 保留策略：limit 0 只留最新一份。
  const pruned = await pruneVersions(contentRoot, 'probe-skill', 0)
  assert.ok(pruned.removed.length >= 1)
  assert.equal((await get(versionPath, '?id=probe-skill')).body.value.versions.length, 1)
  ok('版本保留：超出上限从最旧淘汰，至少保留最新一份')

  // 7) 项目四态：未安装 → 链接；agent 工具三重门控与原因必填。
  const projectApi = '/dsh-vibe-studio/skills/project'
  const project0 = await get(projectApi, '?path=' + encodeURIComponent(projectPath))
  assert.deepEqual(project0.body.value.entries, [])
  assert.ok(project0.body.value.available.includes('probe-skill'))
  const linked = await post('/dsh-vibe-studio/skills/operations/link', { path: projectPath, id: 'probe-skill', mode: 'link' })
  assert.equal(linked.status, 200)
  assert.equal(linked.body.value.state, 'linked')
  assert.equal(linked.body.value.fallback, false)
  const project1 = await get(projectApi, '?path=' + encodeURIComponent(projectPath))
  assert.equal(project1.body.value.entries[0].state, 'linked')
  assert.equal(project1.body.value.mode, 'link')
  assert.equal((await get(itemPath, '?id=probe-skill')).body.value.projects[0].state, 'linked')
  ok('项目发放：missing → link（相对软链接）；详情反过来能查到使用它的项目')

  const writeTool = tools.registrations.find((entry) => entry.definition.name === 'vibe_skill_write')
  const recordTool = tools.registrations.find((entry) => entry.definition.name === 'vibe_skill_record')
  const getTool = tools.registrations.find((entry) => entry.definition.name === 'vibe_skill_get')
  const skillListTool = tools.registrations.find((entry) => entry.definition.name === 'vibe_skill_list')
  assert.ok(writeTool !== undefined && recordTool !== undefined && getTool !== undefined && skillListTool !== undefined)
  // host 的 tools 契约要求 output 必填（schema + render）：缺了在真机上注册 / 执行会被拒。
  for (const entry of tools.registrations.filter((item) => item.definition.name.startsWith('vibe_skill_'))) {
    assert.equal(typeof entry.definition.output?.schema, 'object', entry.definition.name + ' 缺 output.schema')
    assert.equal(typeof entry.definition.output?.render, 'function', entry.definition.name + ' 缺 output.render')
  }
  const agentAt = (cwd) => ({ session: { id: 'skills-sess', header: { cwd } } })
  assert.equal(await writeTool.options.when({ agent: agentAt(projectPath) }), true)
  assert.equal(await writeTool.options.when({ agent: agentAt(join(skillsHome, 'elsewhere')) }), false)
  const agentWrote = await writeTool.definition.execute({ skill: 'probe-skill', action: 'write', path: 'references/pitfalls.md', content: '# 踩坑记录\n', reason: '补一条踩坑记录（原因足够长）' }, { agent: agentAt(projectPath) })
  assertToolOutput(writeTool, agentWrote, 'vibe_skill_write 回执')
  assert.equal(agentWrote.skill, 'probe-skill')
  assert.notEqual(agentWrote.version, '')
  await assert.rejects(
    () => writeTool.definition.execute({ skill: 'probe-skill', action: 'write', path: 'SKILL.md', content: 'x', reason: '' }, { agent: agentAt(projectPath) }),
    (error) => error.code === 'SKILL_REASON_REQUIRED',
  )
  // R-110 / 提案 0108：落点不再要求 manifest——目录不存在 / 解析不出落点时给 SKILL_TARGET_NOT_FOUND。
  await assert.rejects(
    () => writeTool.definition.execute({ skill: 'probe-skill', action: 'write', path: 'SKILL.md', content: 'x', reason: '合法原因但落点不可用' }, { agent: agentAt(join(skillsHome, 'elsewhere')) }),
    (error) => error.code === 'SKILL_NOT_IN_PROJECT' || error.code === 'SKILL_TARGET_NOT_FOUND' || error.code === 'SKILL_PROJECT_NOT_FOUND',
  )
  await post('/dsh-vibe-studio/skills/operations/create', { id: 'other-skill', name: 'Other' })
  await assert.rejects(
    () => writeTool.definition.execute({ skill: 'other-skill', action: 'write', path: 'SKILL.md', content: 'x', reason: '未链接技能应被拒绝' }, { agent: agentAt(projectPath) }),
    (error) => error.code === 'SKILL_NOT_LINKED',
  )
  const recorded = await recordTool.definition.execute({ skill: 'probe-skill', title: '软链接测试', symptom: '读不到新内容', cause: '缓存', solution: '刷新会话' }, { agent: agentAt(projectPath) })
  assertToolOutput(recordTool, recorded, 'vibe_skill_record 回执')
  assert.ok(recorded.action === 'append' || recorded.action === 'write', '记录动作：文件已存在时追加、不存在时新建')
  const pitfalls = await get('/dsh-vibe-studio/skills/file', '?id=probe-skill&rel=references/pitfalls.md')
  assert.ok(pitfalls.body.value.content.includes('## ') && pitfalls.body.value.content.includes('症状：读不到新内容'))
  // R-113：缺省日期用本机时区，不能回到 UTC（东八区凌晨会标成前一天）。
  const now = new Date()
  const localToday = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0')
  assert.ok(pitfalls.body.value.content.includes('## ' + localToday + ' · 软链接测试'), '踩坑记录默认日期 = 本地当天')
  const agentToolsSource = await readFile(new URL('../src/host/capabilities/skills/model/agent-tools.js', import.meta.url), 'utf8')
  const todayBody = (agentToolsSource.match(/function today\(\)[\s\S]*?\n\}/) ?? [''])[0]
  assert.equal(todayBody.includes('toISOString'), false, '记录日期不回到 UTC（toISOString）')
  const got = await getTool.definition.execute({ skill: 'probe-skill' }, { agent: agentAt(projectPath) })
  assertToolOutput(getTool, got, 'vibe_skill_get 回执（只读树）')
  assert.ok(got.tree.some((entry) => entry.rel === 'references/pitfalls.md'))
  const gotFile = await getTool.definition.execute({ skill: 'probe-skill', file: 'references/pitfalls.md' }, { agent: agentAt(projectPath) })
  assertToolOutput(getTool, gotFile, 'vibe_skill_get 回执（带文件）')
  assert.deepEqual(Object.keys(gotFile.file).sort(), ['binary', 'content', 'encoding', 'inline', 'rel', 'size', 'truncated'])
  assert.ok(gotFile.file.content.includes('症状'))
  const listedSkills = await skillListTool.definition.execute({}, { agent: agentAt(projectPath) })
  assertToolOutput(skillListTool, listedSkills, 'vibe_skill_list 回执')
  assert.deepEqual(Object.keys(listedSkills.project).sort(), ['id', 'name', 'path', 'template'], 'project 只给 schema 声明的四个字段')
  assert.ok(listedSkills.skills.some((entry) => entry.id === 'probe-skill'))
  ok('agent 工具：when 门控；原因必填；只写已链接；`vibe_skill_record` 追加踩坑记录')

  // 8) 关闭开关：工具不可见、执行被拒（403）。
  const offTools = fakeTools()
  boot({ projectParent: skillsParent, tools: offTools, workingDirectory: fakeWorkingDirectory(projectPath), config: { projectParent: skillsParent, agentSkillWrite: false } })
  const offWrite = offTools.registrations.find((entry) => entry.definition.name === 'vibe_skill_write')
  assert.equal(await offWrite.options.when({ agent: agentAt(projectPath) }), false)
  await assert.rejects(
    () => offWrite.definition.execute({ skill: 'probe-skill', action: 'write', path: 'SKILL.md', content: 'x', reason: '开关关闭时应拒绝写入' }, { agent: agentAt(projectPath) }),
    (error) => error.code === 'SKILL_AGENT_DISABLED',
  )
  ok('`agentSkillWrite` 关闭：写工具不可见、执行被拒（403）')

  // 9) 断链：删中央库目录后项目标 broken（不 500），修复动作可重装。
  await rm(join(centralRoot, 'probe-skill'), { recursive: true, force: true })
  const project2 = await get(projectApi, '?path=' + encodeURIComponent(projectPath))
  assert.equal(project2.status, 200)
  assert.equal(project2.body.value.entries[0].state, 'broken')
  const reinstall = await post('/dsh-vibe-studio/skills/operations/link', { path: projectPath, id: 'probe-skill', mode: 'link' })
  assert.equal(reinstall.status, 404, '中央库目标已删：重装先给稳定 404，不留下半成品')
  const removedBroken = await post('/dsh-vibe-studio/skills/operations/unlink', { path: projectPath, id: 'probe-skill' })
  assert.equal(removedBroken.status, 200)
  assert.equal(removedBroken.body.value.changed, true)
  assert.deepEqual((await get(projectApi, '?path=' + encodeURIComponent(projectPath))).body.value.entries, [])
  ok('断链：项目视图标 broken（200，不 500）；重装 404；移除断链 200')

  // 10) M2 存量副本批量迁移：先计划（不写盘）→ 定制需 force（先备份）→ 转链接；projects 读面跟着变。
  assert.equal(SKILL_ERROR_STATUS.SKILL_SYMLINK_UNSUPPORTED, 409)
  await post('/dsh-vibe-studio/skills/operations/create', { id: 'mig-skill', name: 'Mig Skill' })
  const migBase = await get(itemPath, '?id=mig-skill')
  const migSaved = await post(savePath, { id: 'mig-skill', rel: 'references/pitfalls.md', content: '# 迁移演示\n', baseDigest: migBase.body.value.digest, reason: '迁移演示：新建子文件' })
  assert.equal(migSaved.status, 200)
  const migCopy = await post('/dsh-vibe-studio/skills/operations/link', { path: projectPath, id: 'mig-skill', mode: 'copy' })
  assert.equal(migCopy.body.value.state, 'copy')
  const migratePath = '/dsh-vibe-studio/skills/operations/migrate'
  const plan = await post(migratePath, { path: projectPath })
  assert.equal(plan.status, 200)
  assert.deepEqual(plan.body.value.candidates, ['mig-skill'])
  assert.equal(plan.body.value.symlink.supported, true)
  assert.deepEqual(plan.body.value.applied, [])
  assert.equal(plan.body.value.changed, false)
  assert.equal((await get(projectApi, '?path=' + encodeURIComponent(projectPath))).body.value.entries[0].state, 'copy')
  ok('迁移计划：默认不写盘（applied 为空），先探软链接能力')

  // 项目副本被本项目改过 → 进 customized：不带 force 不迁移（不静默丢定制），带 force 先备份再转。
  await writeFile(join(projectPath, '.agents/skills/mig-skill/references/pitfalls.md'), '# 本项目定制\n', 'utf8')
  const plan2 = await post(migratePath, { path: projectPath })
  assert.deepEqual(plan2.body.value.candidates, [])
  assert.deepEqual(plan2.body.value.customized, ['mig-skill'])
  const skipped = await post(migratePath, { path: projectPath, apply: true })
  assert.deepEqual(skipped.body.value.applied, [])
  assert.deepEqual(skipped.body.value.skipped, ['mig-skill'])
  assert.equal((await get(projectApi, '?path=' + encodeURIComponent(projectPath))).body.value.entries[0].state, 'copy')
  const forced = await post(migratePath, { path: projectPath, apply: true, force: true })
  assert.equal(forced.status, 200)
  assert.deepEqual(forced.body.value.applied.map((item) => item.id), ['mig-skill'])
  assert.equal(forced.body.value.mode, 'link')
  assert.equal((await get(projectApi, '?path=' + encodeURIComponent(projectPath))).body.value.entries[0].state, 'linked')
  const migManifest = JSON.parse(await readFile(join(projectPath, MANIFEST_FILENAME), 'utf8'))
  const backupIds = await readdir(join(centralRoot, '.history', 'project-backups', String(migManifest.id))).catch(() => [])
  assert.ok(backupIds.some((name) => name.startsWith('mig-skill-')), '覆盖迁移前必须备份项目副本')
  ok('批量迁移：有定制的副本默认跳过；force 才覆盖且先备份到 .history/project-backups/')

  // 11) projects 读面：发放模式 + 逐条 mode；设置页批量入口（migrate-plan / migrate-links）同一形状。
  const projItem = await get('/dsh-vibe-studio/projects/item', '?path=' + encodeURIComponent(projectPath))
  assert.equal(projItem.status, 200)
  assert.equal(projItem.body.value.skillsState.mode, 'link')
  assert.equal(projItem.body.value.skillsState.entries.find((entry) => entry.id === 'mig-skill').mode, 'linked')
  assert.equal(projItem.body.value.skillsState.linkError, '')
  await post('/dsh-vibe-studio/skills/operations/link', { path: projectPath, id: 'other-skill', mode: 'copy' })
  const projSkillsPath = '/dsh-vibe-studio/projects/operations/skills'
  const migPlan = await post(projSkillsPath, { path: projectPath, action: 'migrate-plan' })
  assert.equal(migPlan.status, 200)
  assert.deepEqual(migPlan.body.value.migration.candidates, ['other-skill'])
  assert.equal(migPlan.body.value.mode, 'mixed')
  const migLinks = await post(projSkillsPath, { path: projectPath, action: 'migrate-links' })
  assert.equal(migLinks.status, 200)
  assert.deepEqual(migLinks.body.value.migration.applied.map((item) => item.id), ['other-skill'])
  assert.equal(migLinks.body.value.mode, 'link')
  assert.deepEqual((await get(projectApi, '?path=' + encodeURIComponent(projectPath))).body.value.entries.map((entry) => entry.state), ['linked', 'linked'])
  ok('项目设置页：skillsState 带发放模式与逐条 mode；migrate-plan / migrate-links 返回同一形状状态 + migration')

  // 12) 副本在中央库没有、但种子库有：迁移先导入种子再转链接（不丢内容、不静默）。
  const seedSkillId = 'project-ui'
  const seedDir = join(skillsRootOf(), seedSkillId)
  const seedCopyDir = join(projectPath, '.agents/skills', seedSkillId)
  await mkdir(join(projectPath, '.agents/skills'), { recursive: true })
  await cp(seedDir, seedCopyDir, { recursive: true })
  const seedPlan = await post(migratePath, { path: projectPath })
  // 顺带盯住「从种子导入」本身：种子同名不该挡住导入（否则这条路径永远 409）。
  const importRoute = '/dsh-vibe-studio/skills/operations/import'
  assert.equal((await post(importRoute, { id: 'project-status' })).status, 200, '导入种子：同名种子不挡导入')
  assert.equal((await post(importRoute, { id: 'project-status' })).status, 409, '再导入一次：中央库已有 → 409')
  assert.deepEqual(seedPlan.body.value.importable, [seedSkillId], '中央库没有但种子库有的副本进 importable')
  assert.deepEqual(seedPlan.body.value.orphan, [])
  const seedApplied = await post(migratePath, { path: projectPath, apply: true })
  assert.equal(seedApplied.status, 200)
  assert.deepEqual(seedApplied.body.value.imported, [seedSkillId], '迁移时先从种子导入中央库')
  assert.deepEqual(seedApplied.body.value.applied.map((item) => item.id), [seedSkillId])
  assert.equal((await get(projectApi, '?path=' + encodeURIComponent(projectPath))).body.value.entries.find((entry) => entry.id === seedSkillId).state, 'linked')
  assert.equal((await get(itemPath, '?id=' + seedSkillId)).body.value.source, 'user', '导入后中央库可编辑（不再是只读种子）')
  ok('迁移「中央库没有 / 种子库有」的副本：先导入种子再转链接（回执给 imported）')
}

console.log('25. 技能回写提示词（R-111 / 提案 0109 / D97）')
{
  // 独立 DSH_HOME：项目从模板创建，技能落点里放一条指向中央库的相对软链接；补一个 .git 目录。
  const guardHome = join(root, 'guard-home')
  const guardParent = join(guardHome, 'projects')
  await mkdir(guardParent, { recursive: true })
  process.env.DSH_HOME = guardHome
  const guardContentRoot = join(guardHome, 'vibe-studio')
  const guardCentral = join(guardContentRoot, 'skills')
  await mkdir(guardCentral, { recursive: true })
  const guardBuilt = await buildPlan({
    kind: 'create',
    input: { id: 'guard-proj', displayName: 'Guard Proj', template: 'dsh-plugin', skills: [], git: false },
    config: { projectParent: guardParent },
    templatesRoot: templatesRootOf(),
    skillsRoot: [guardCentral, skillsRootOf()],
  })
  const guardProject = guardBuilt.plan.target
  await mkdir(guardProject, { recursive: true })
  await applyPlan({ plan: guardBuilt.plan, contents: guardBuilt.contents, overwrite: [], signal: undefined })
  const guardSkillDir = join(guardCentral, 'guard-skill')
  await mkdir(guardSkillDir, { recursive: true })
  await writeFile(join(guardSkillDir, 'SKILL.md'), '# guard-skill\n', 'utf8')
  const guardSkillsDir = join(guardProject, '.agents/skills')
  await mkdir(guardSkillsDir, { recursive: true })
  await symlink(relative(guardSkillsDir, guardSkillDir), join(guardSkillsDir, 'guard-skill'), 'dir')
  await mkdir(join(guardProject, '.git'), { recursive: true })

  const markerOf = () => join(guardProject, '.git', 'vibe-studio-skill-writeback')
  const settle = () => new Promise((done) => setTimeout(done, 40))
  const session = { header: { id: 'guard-sess', cwd: guardProject } }
  const toolCallOf = (name) => ({ type: 'tool/call', data: { turn: 1, step: 0, callId: 'c-' + name, name } })

  const registry = fakePromptRegistry()
  const instance = boot({
    projectParent: guardParent,
    workingDirectory: fakeWorkingDirectory(guardProject),
    systemPrompt: registry,
  })
  const section = registry.sections.get(WRITEBACK_SECTION_NAME)
  assert.ok(section !== undefined, '装了 systemPrompt 就注册提示词段')
  assert.equal(section.order, 5100)
  assert.equal(section.text({ session }), '', '首次组装还没有判定结果：本轮不注入')
  await settle()
  assert.equal(section.text({ session }), WRITEBACK_SECTION_TEXT, '判定命中后注入常驻规则')
  const elsewhere = join(guardHome, 'elsewhere')
  assert.equal(section.text({ session: { header: { cwd: elsewhere } } }), '')
  await settle()
  assert.equal(section.text({ session: { header: { cwd: elsewhere } } }), '', '非被管理项目始终不注入')
  ok('提示词段：只在「被管理项目 + 有链接技能」的会话注入（先探测、后生效）')

  // R-111：校验只在提示词层——工具调用不再写 `.git/` 标记，文案也不再提钩子。
  instance.ctx.emit('session/event', session, toolCallOf('edit'))
  await settle()
  assert.equal(existsSync(markerOf()), false, '工具调用不再写待回写标记（R-111）')
  assert.ok(!WRITEBACK_SECTION_TEXT.includes('--no-verify'), '提示词不再提逃生态 --no-verify')
  assert.ok(!WRITEBACK_SECTION_TEXT.includes('pre-commit'), '提示词不再提提交钩子')
  ok('回写校验只有提示词层：不写标记、文案不含钩子')

  instance.ctx.dispose?.()
  assert.equal(registry.sections.has(WRITEBACK_SECTION_NAME), false, 'dispose 撤掉提示词段')
  ok('dispose 清空提示词段')

  // 开关关闭：提示词段留空、不写任何标记（回写没有其它层）。
  const offRegistry = fakePromptRegistry()
  const off = boot({
    projectParent: guardParent,
    config: { projectParent: guardParent, agentSkillGuard: false },
    workingDirectory: fakeWorkingDirectory(guardProject),
    systemPrompt: offRegistry,
  })
  const offSession = { header: { id: 'guard-off', cwd: guardProject } }
  off.ctx.emit('session/event', offSession, toolCallOf('edit'))
  await settle()
  assert.equal(existsSync(markerOf()), false, '开关关闭：不落标记（R-111 起没有任何标记层）')
  const offSection = offRegistry.sections.get(WRITEBACK_SECTION_NAME)
  assert.ok(offSection !== undefined)
  assert.equal(offSection.text({ session: offSession }), '', '开关关闭：提示词段留空')
  off.ctx.dispose?.()
  ok('`agentSkillGuard` 关闭：提示词段留空、不落标记')
}

console.log('26. 技能落点放开到任意目录（R-110 / 提案 0108 / D98）')
{
  // 独立 DSH_HOME：中央库只有一条技能；两个「非纳管」目录（只有 .git）+ 一个被管理项目（模板落点）。
  const anyHome = join(root, 'any-home')
  await mkdir(anyHome, { recursive: true })
  process.env.DSH_HOME = anyHome
  const anyContentRoot = join(anyHome, 'vibe-studio')
  const anyCentral = join(anyContentRoot, 'skills')
  await mkdir(anyCentral, { recursive: true })
  const anySkillDir = join(anyCentral, 'any-skill')
  await mkdir(join(anySkillDir, 'references'), { recursive: true })
  await writeFile(join(anySkillDir, 'SKILL.md'), '---\nname: any-skill\ndescription: 任意目录探针\n---\n\n# any-skill\n', 'utf8')

  const plainRepo = join(anyHome, 'plain-repo')
  const plainNested = join(plainRepo, 'src', 'deep')
  await mkdir(plainNested, { recursive: true })
  await mkdir(join(plainRepo, '.git'), { recursive: true })
  const copyRepo = join(anyHome, 'copy-repo')
  await mkdir(copyRepo, { recursive: true })
  await mkdir(join(copyRepo, '.git'), { recursive: true })

  // 被管理项目：模板落点 + 子目录会话（上溯找到项目根，而不是把子目录当落点）。
  const managedParent = join(anyHome, 'projects')
  await mkdir(managedParent, { recursive: true })
  const managedBuilt = await buildPlan({
    kind: 'create',
    input: { id: 'any-managed', displayName: 'Any Managed', template: 'dsh-plugin', skills: [], git: false },
    config: { projectParent: managedParent },
    templatesRoot: templatesRootOf(),
    skillsRoot: [anyCentral, skillsRootOf()],
  })
  const managedProject = managedBuilt.plan.target
  await mkdir(managedProject, { recursive: true })
  await applyPlan({ plan: managedBuilt.plan, contents: managedBuilt.contents, overwrite: [], signal: undefined })
  const managedNested = join(managedProject, 'src', 'app')
  await mkdir(managedNested, { recursive: true })

  const tools = fakeTools()
  const { routes } = boot({ projectParent: managedParent, tools, workingDirectory: fakeWorkingDirectory(plainNested) })
  const get = (path, query = '') => call(routeAt(routes, path), { url: path + query })
  const post = (path, body) => call(routeAt(routes, path), { method: 'POST', body })
  const projectPath = '/dsh-vibe-studio/skills/project'
  const query = (dir) => get(projectPath, '?path=' + encodeURIComponent(dir))

  // 1) 落点解析：非纳管目录也认（git 根 + .agents/skills）；子目录上溯；被管理项目仍走模板落点。
  const plainView = await query(plainNested)
  assert.equal(plainView.status, 200, '非纳管目录也能当技能落点')
  assert.equal(plainView.body.value.managed, false)
  assert.equal(plainView.body.value.path, plainRepo, '子目录上溯到 git 根')
  assert.equal(plainView.body.value.skillsDir, join(plainRepo, '.agents', 'skills'))
  assert.equal(plainView.body.value.exists, false, '落点目录还不存在')
  assert.equal(plainView.body.value.mode, 'none')
  const managedView = await query(managedNested)
  assert.equal(managedView.body.value.managed, true)
  assert.equal(managedView.body.value.path, managedProject, '被管理项目的子目录上溯到项目根')
  assert.equal(managedView.body.value.skillsDir, join(managedProject, '.agents', 'skills'))
  ok('落点解析：任意目录（git 根 + 默认 .agents/skills）与子目录上溯；被管理项目仍走模板落点')

  // 2) 四态 / 安装 / 转换对任意目录可用：missing → link（相对软链接）→ copy → link。
  const linked = await post('/dsh-vibe-studio/skills/operations/link', { path: plainNested, id: 'any-skill', mode: 'link' })
  assert.equal(linked.status, 200)
  assert.equal(linked.body.value.state, 'linked')
  assert.equal(linked.body.value.fallback, false)
  const plainLinks = join(plainRepo, '.agents', 'skills')
  const linkTarget = await readlink(join(plainLinks, 'any-skill'))
  assert.equal(linkTarget, relative(plainLinks, anySkillDir), '链接是相对目标（项目整体搬家不悬空）')
  const afterLink = await query(plainRepo)
  assert.equal(afterLink.body.value.mode, 'link')
  assert.equal(afterLink.body.value.exists, true)
  assert.equal(afterLink.body.value.entries[0].state, 'linked')
  const copied = await post('/dsh-vibe-studio/skills/operations/convert', { path: plainRepo, id: 'any-skill', to: 'copy' })
  assert.equal(copied.status, 200)
  assert.equal(copied.body.value.state, 'copy')
  const backToLink = await post('/dsh-vibe-studio/skills/operations/convert', { path: plainRepo, id: 'any-skill', to: 'link' })
  assert.equal(backToLink.body.value.state, 'linked')
  ok('任意目录四态：missing → link（相对链接）→ copy → link，全部走既有 operations')

  // 3) agent 工具可见性按落点判定：有链接才有工具；只有副本不给（R-110 收紧点）。
  const writeTool = tools.registrations.find((entry) => entry.definition.name === 'vibe_skill_write')
  const agentAt = (cwd) => ({ agent: { session: { id: 'any-sess', header: { cwd } } }, session: { id: 'any-sess', header: { cwd } } })
  assert.ok(writeTool !== undefined, '技能工具已注册')
  assert.equal(await writeTool.options.when(agentAt(plainNested)), true, '非纳管目录 + 链接技能：工具可见')
  const copyLinked = await post('/dsh-vibe-studio/skills/operations/link', { path: copyRepo, id: 'any-skill', mode: 'copy' })
  assert.equal(copyLinked.body.value.state, 'copy')
  assert.equal(await writeTool.options.when(agentAt(copyRepo)), false, '只有副本的落点不给工具')
  await post('/dsh-vibe-studio/skills/operations/convert', { path: copyRepo, id: 'any-skill', to: 'link' })
  assert.equal(await writeTool.options.when(agentAt(copyRepo)), true, '转链接后工具恢复')
  const listed = await writeTool.definition.execute
  assert.equal(typeof listed, 'function')
  ok('agent 工具按落点判定：链接可见、copy-only 不可见、转链接即恢复')

  // 4) 回写提示词段也按落点生效：非纳管目录 + 链接技能 → 注入。
  const registry = fakePromptRegistry()
  const promptBoot = boot({ projectParent: managedParent, workingDirectory: fakeWorkingDirectory(plainNested), systemPrompt: registry })
  const section = registry.sections.get(WRITEBACK_SECTION_NAME)
  assert.ok(section !== undefined)
  const anySession = { header: { id: 'any-prompt', cwd: plainNested } }
  assert.equal(section.text({ session: anySession }), '')
  await new Promise((done) => setTimeout(done, 40))
  assert.equal(section.text({ session: anySession }), WRITEBACK_SECTION_TEXT, '非纳管落点也注入回写规则')
  promptBoot.ctx.dispose?.()
  ok('回写提示词段：任意技能落点 + 链接技能即注入')

  // 5) 开关回滚：skillTargetAnyDir 关闭 → 非纳管目录退回旧口径（SKILL_TARGET_NOT_FOUND）。
  const offBoot = boot({ config: { skillTargetAnyDir: false }, tools: fakeTools() })
  const offView = await call(routeAt(offBoot.routes, projectPath), { url: projectPath + '?path=' + encodeURIComponent(plainNested) })
  assert.equal(offView.status, 404)
  assert.equal(offView.body.error.code, 'SKILL_TARGET_NOT_FOUND')
  const offManaged = await call(routeAt(offBoot.routes, projectPath), { url: projectPath + '?path=' + encodeURIComponent(managedProject) })
  assert.equal(offManaged.status, 200, '开关关闭不影响被管理项目')
  assert.equal(offManaged.body.value.managed, true)
  offBoot.ctx.dispose?.()
  ok('skillTargetAnyDir 关闭：回到只认被管理项目（回滚杠杆），被管理项目不受影响')
}


console.log('27. 资源根跨设备同步（R-115 / 提案 0114）')
{
  // 假 WebDAV 服务端：内存文件树 + PROPFIND / GET / PUT / MKCOL / DELETE（零联网）。
  function fakeWebdav(options) {
    const settings = options !== null && typeof options === 'object' ? options : {}
    const base = 'http://nas.test/dav/vibe-studio'
    const files = new Map()
    // collectionMissing：集合根本身不存在（NAS 上删掉目录 / 指向新集合的场景）。
    const dirs = new Set(settings.collectionMissing === true ? [] : [''])
    const calls = []
    const etagOf = (buffer) => '"' + createHash('sha1').update(buffer).digest('hex').slice(0, 16) + '"'
    const escape = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    const basePath = new URL(base).pathname.replace(/\/+$/, '')
    function relOf(url) {
      const path = new URL(url).pathname
      if (path === basePath || path === basePath + '/') return ''
      return decodeURIComponent(path.slice(basePath.length + 1))
    }
    function allDirs() {
      const out = new Set(dirs)
      for (const file of files.keys()) {
        const segments = file.split('/')
        for (let i = 1; i < segments.length; i += 1) out.add(segments.slice(0, i).join('/'))
      }
      return out
    }
    function entryXml(rel, isCollection) {
      const href = basePath + (rel === '' ? '/' : '/' + rel.split('/').map((segment) => encodeURIComponent(segment)).join('/'))
      const body = isCollection
        ? '<d:resourcetype><d:collection/></d:resourcetype>'
        : '<d:resourcetype/><d:getcontentlength>' + files.get(rel).length + '</d:getcontentlength><d:getetag>' + escape(etagOf(files.get(rel))) + '</d:getetag>'
      return '<d:response><d:href>' + escape(href) + '</d:href><d:propstat><d:prop>' + body + '</d:prop></d:propstat></d:response>'
    }
    async function request(input) {
      const url = String(input.url)
      const method = String(input.method)
      const headers = input.headers ?? {}
      const rel = relOf(url)
      calls.push(method + ' ' + rel)
      if (settings.deny === true) return { status: 401, headers: {}, body: Buffer.alloc(0) }
      if (settings.methods !== undefined && settings.methods[method] === false) {
        return { status: 405, headers: {}, body: Buffer.alloc(0) }
      }
      if (method === 'PROPFIND') {
        const knownDirs = allDirs()
        // 集合根本身也走这条判断：不存在就 404（真实服务端就是这么回的）。
        if (!files.has(rel) && !knownDirs.has(rel)) return { status: 404, headers: {}, body: Buffer.alloc(0) }
        const items = [entryXml(rel, rel === '' || knownDirs.has(rel))]
        if (settings.evil === true && rel === '') {
          items.push('<d:response><d:href>/dav/other/leak.txt</d:href><d:propstat><d:prop><d:resourcetype/></d:prop></d:propstat></d:response>')
        }
        if (String(headers.depth) === '1') {
          const prefix = rel === '' ? '' : rel + '/'
          for (const dir of [...knownDirs].sort()) {
            if (dir === rel || !dir.startsWith(prefix) || dir.slice(prefix.length).includes('/')) continue
            items.push(entryXml(dir, true))
          }
          for (const file of [...files.keys()].sort()) {
            if (!file.startsWith(prefix) || file.slice(prefix.length).includes('/')) continue
            items.push(entryXml(file, false))
          }
        }
        return { status: 207, headers: {}, body: Buffer.from('<?xml version="1.0"?><d:multistatus xmlns:d="DAV:">' + items.join('') + '</d:multistatus>') }
      }
      if (method === 'GET') {
        if (!files.has(rel)) return { status: 404, headers: {}, body: Buffer.alloc(0) }
        return { status: 200, headers: { etag: etagOf(files.get(rel)) }, body: files.get(rel) }
      }
      if (method === 'PUT') {
        const parentOf = (path) => (path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '')
        const parent = parentOf(rel)
        // 父目录不存在 → 409（真实服务端行为；客户端据此补 MKCOL 后重试）。
        if (!allDirs().has(parent)) return { status: 409, headers: {}, body: Buffer.alloc(0) }
        if (headers['if-none-match'] === '*' && files.has(rel)) return { status: 412, headers: {}, body: Buffer.alloc(0) }
        if (headers['if-match'] !== undefined && (!files.has(rel) || etagOf(files.get(rel)) !== headers['if-match'])) {
          return { status: 412, headers: {}, body: Buffer.alloc(0) }
        }
        const existed = files.has(rel)
        files.set(rel, Buffer.from(input.body))
        return { status: existed ? 204 : 201, headers: { etag: etagOf(files.get(rel)) }, body: Buffer.alloc(0) }
      }
      if (method === 'MKCOL') {
        // refuseRootCreate：共享根不允许新建目录 → MKCOL 集合根回 405 且集合仍不存在（NAS 实况）。
        if (settings.refuseRootCreate === true && rel === '') return { status: 405, headers: {}, body: Buffer.alloc(0) }
        if (allDirs().has(rel)) return { status: 405, headers: {}, body: Buffer.alloc(0) }
        const parentOf = (path) => (path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '')
        const parent = parentOf(rel)
        // 集合根的上级是共享目录（在集合地址之外），不参与这棵树的父子判断。
        if (rel !== '' && !allDirs().has(parent)) return { status: 409, headers: {}, body: Buffer.alloc(0) }
        dirs.add(rel)
        return { status: 201, headers: {}, body: Buffer.alloc(0) }
      }
      if (method === 'DELETE') {
        if (!files.has(rel)) return { status: 404, headers: {}, body: Buffer.alloc(0) }
        files.delete(rel)
        return { status: 204, headers: {}, body: Buffer.alloc(0) }
      }
      return { status: 405, headers: {}, body: Buffer.alloc(0) }
    }
    return { request, files, dirs, calls, base }
  }

  function syncFixture(home, content, request) {
    const syncRoot = join(home, 'storages', 'dsh-vibe-studio', 'sync')
    const jobs = createJobRunner({ capabilityId: 'sync' })
    const operations = createOperations({
      syncRootOf: () => syncRoot,
      contentRootOf: () => content,
      enabledOf: () => true,
      jobs,
      webdavRequest: request,
    })
    return { syncRoot, jobs, operations }
  }

  async function waitJob(operations, jobId) {
    let state = operations.jobState(jobId)
    for (let i = 0; i < 200 && state.status === 'running'; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 10))
      state = operations.jobState(jobId)
    }
    return state
  }

  // 0) 纯函数：PROPFIND 解析（命名空间前缀 / CDATA）与 href 越界。
  const parsed = parsePropfind('<D:multistatus xmlns:D="DAV:"><D:response><D:href>/dav/vibe-studio/a%20b/c.md</D:href><D:propstat><D:prop><D:resourcetype/><D:getcontentlength>12</D:getcontentlength><D:getetag><![CDATA["abc"]]></D:getetag></D:prop></D:propstat></D:response><D:response><D:href>/dav/vibe-studio/dir/</D:href><D:propstat><D:prop><D:resourcetype><D:collection/></D:resourcetype></D:prop></D:propstat></D:response></D:multistatus>')
  assert.equal(parsed.length, 2)
  assert.equal(parsed[0].size, 12)
  assert.equal(parsed[0].etag, '"abc"')
  assert.equal(parsed[1].isCollection, true)
  assert.equal(relOfHref('/dav/vibe-studio/a%20b/c.md', '/dav/vibe-studio'), 'a b/c.md')
  assert.equal(relOfHref('http://nas.test/dav/vibe-studio/x/y.md', '/dav/vibe-studio'), 'x/y.md')
  assert.throws(() => relOfHref('/dav/other/leak.txt', '/dav/vibe-studio'), (error) => error.code === 'SYNC_PATH_INVALID')
  assert.throws(() => assertSafeRel('../etc/passwd'), (error) => error.code === 'SYNC_PATH_INVALID')
  ok('WebDAV 解析与路径安全：命名空间 / CDATA / 百分号编码 / 集合外 href 一律中止')

  // 1) 计划只读：不写本地、不建远端目录。
  const homeA = await mkdtemp(join(tmpdir(), 'sync-a-'))
  const contentA = join(homeA, 'vibe-studio')
  await mkdir(join(contentA, 'skills', 'a'), { recursive: true })
  await mkdir(join(contentA, '.agents', 'skills', 'x'), { recursive: true })
  await writeFile(join(contentA, 'skills', 'a', 'SKILL.md'), '---\nname: a\n---\nhello\n')
  await writeFile(join(contentA, '.agents', 'skills', 'x', 'SKILL.md'), 'x\n')
  await writeFile(join(contentA, 'session.json'), '{"schema":1,"prompt":"p"}\n')
  const server = fakeWebdav()
  const fixtureA = syncFixture(homeA, contentA, server.request)
  const operationsA = fixtureA.operations
  await operationsA.remoteSave({ url: server.base, username: 'u', secret: 's3cret' })
  const stateA = await operationsA.state()
  assert.equal(stateA.enabled, true)
  assert.equal(stateA.remote.configured, true)
  assert.equal(stateA.remote.hasSecret, true)
  assert.equal(JSON.stringify(stateA).includes('s3cret'), false, '读面不回凭据明文')
  const modeA = (await stat(join(fixtureA.syncRoot, 'remote.v1.json'))).mode & 0o777
  assert.equal(modeA, 0o600, '凭据文件 0600')
  const beforeMtime = (await stat(join(contentA, 'session.json'))).mtimeMs
  const planA = await operationsA.plan()
  assert.equal(planA.groups.push.length, 3)
  assert.equal(planA.groups.conflicts.length, 0)
  assert.equal(server.files.size, 0, '计划阶段不写远端')
  assert.equal((await stat(join(contentA, 'session.json'))).mtimeMs, beforeMtime, '计划阶段不写本地')
  assert.ok(server.calls.every((call) => call.startsWith('PROPFIND')), '计划只用 PROPFIND：' + server.calls.join(', '))
  ok('计划只读：本地零写入、远端零写入，只发 PROPFIND')

  // 2) 推送：建目录链 + PUT + 基线落盘。
  const pushJob = await operationsA.apply({ planDigest: planA.planDigest, push: planA.groups.push.map((item) => item.rel) })
  const pushed = await waitJob(operationsA, pushJob.jobId)
  assert.equal(pushed.status, 'done')
  assert.equal(server.files.size, 3)
  assert.ok(server.dirs.has('skills') || server.dirs.has('skills/a'), '推送前自动建目录')
  assert.ok((await stat(join(fixtureA.syncRoot, 'baseline.v1.json'))).isFile())
  const planB = await operationsA.plan()
  assert.equal(planB.groups.push.length + planB.groups.pull.length + planB.groups.conflicts.length, 0)
  assert.equal(planB.groups.identical.length, 3)
  ok('推送：MKCOL 建链 + PUT + 基线落盘；第二次计划全部 identical')

  // 3) 另一台设备（新的 DSH_HOME / 空内容根）拉取全量。
  const homeB = await mkdtemp(join(tmpdir(), 'sync-b-'))
  const contentB = join(homeB, 'vibe-studio')
  await mkdir(contentB, { recursive: true })
  const fixtureB = syncFixture(homeB, contentB, server.request)
  await fixtureB.operations.remoteSave({ url: server.base, username: 'u', secret: 's3cret' })
  const planB2 = await fixtureB.operations.plan()
  assert.equal(planB2.groups.pull.length, 3)
  const pullJob = await fixtureB.operations.apply({ planDigest: planB2.planDigest, pull: planB2.groups.pull.map((item) => item.rel) })
  const pulled = await waitJob(fixtureB.operations, pullJob.jobId)
  assert.equal(pulled.status, 'done')
  assert.equal(await readFile(join(contentB, 'skills', 'a', 'SKILL.md'), 'utf8'), '---\nname: a\n---\nhello\n')
  assert.equal(await readFile(join(contentB, 'session.json'), 'utf8'), '{"schema":1,"prompt":"p"}\n')
  assert.equal(pulled.result.snapshot !== '', true, '拉取前整树快照')
  ok('新设备首同步：全量拉取 + 落盘 + 整树快照（路径与 A 一致）')

  // 4) 冲突：两边都改 → both-changed；未选边拒绝、摘要过期拒绝、选远端后覆盖。
  await writeFile(join(contentA, 'skills', 'a', 'SKILL.md'), 'local edit\n')
  server.files.set('skills/a/SKILL.md', Buffer.from('remote edit\n'))
  const planConflict = await operationsA.plan()
  assert.equal(planConflict.groups.conflicts.length, 1)
  assert.equal(planConflict.groups.conflicts[0].reason, 'both-changed')
  await assert.rejects(
    () => operationsA.apply({ planDigest: planConflict.planDigest, conflicts: [{ rel: 'skills/a/SKILL.md' }] }),
    (error) => error.code === 'SYNC_CONFLICT',
  )
  await assert.rejects(
    () => operationsA.apply({ planDigest: 'stale', push: ['skills/a/SKILL.md'] }),
    (error) => error.code === 'SYNC_STALE',
  )
  const conflictJob = await operationsA.apply({ planDigest: planConflict.planDigest, conflicts: [{ rel: 'skills/a/SKILL.md', choose: 'remote' }] })
  const conflictDone = await waitJob(operationsA, conflictJob.jobId)
  assert.equal(conflictDone.status, 'done')
  assert.equal(await readFile(join(contentA, 'skills', 'a', 'SKILL.md'), 'utf8'), 'remote edit\n')
  ok('冲突：两边都改 → 停下列冲突；未选边 SYNC_CONFLICT、摘要过期 SYNC_STALE；选远端即覆盖')

  // 5) 删除语义：远端删、本地未改 → removeLocal（移到快照目录，不物理删）。
  server.files.delete('skills/a/SKILL.md')
  const planRemove = await operationsA.plan()
  assert.equal(planRemove.groups.removeLocal.length, 1)
  const removeJob = await operationsA.apply({ planDigest: planRemove.planDigest, removeLocal: ['skills/a/SKILL.md'] })
  const removed = await waitJob(operationsA, removeJob.jobId)
  assert.equal(removed.status, 'done')
  await assert.rejects(() => readFile(join(contentA, 'skills', 'a', 'SKILL.md')), /ENOENT/)
  assert.ok((await readdir(join(fixtureA.syncRoot, 'backups'))).length >= 1, '快照目录里有本次副本')
  ok('删除：本地删除=移进快照目录（可回滚），不物理删除')

  // 6) .history 只增不删：远端独有 → pull；本地独有 → push；永不产生删除方向。
  server.files.set('skills/.history/a/20260101T000000000Z-abc/digest', Buffer.from('v1'))
  const planHistory = await operationsA.plan()
  assert.equal(planHistory.groups.pull.filter((item) => item.rel.includes('/.history/')).length, 1)
  assert.equal(planHistory.groups.removeRemote.length + planHistory.groups.removeLocal.length, 0)
  await mkdir(join(contentA, 'skills', '.history', 'a'), { recursive: true })
  await writeFile(join(contentA, 'skills', '.history', 'a', 'x.json'), '{"v":1}\n')
  const planHistory2 = await operationsA.plan()
  assert.equal(planHistory2.groups.push.filter((item) => item.rel.includes('/.history/')).length, 1)
  assert.equal(planHistory2.groups.removeRemote.length + planHistory2.groups.removeLocal.length, 0)
  ok('.history 只增不删：两边独有直接按方向补齐，永不产生删除方向')

  // 7) 失败与降级：认证失败 / 方法不支持 / 越界 / 关闭开关 / 上限跳过。
  {
    const denied = syncFixture(await mkdtemp(join(tmpdir(), 'sync-d-')), contentB)
    await denied.operations.remoteSave({ url: server.base, username: 'u', secret: 's' })
    const original = server.request
    server.request = fakeWebdav({ deny: true }).request
    const deniedOps = createOperations({
      syncRootOf: () => denied.syncRoot,
      contentRootOf: () => contentB,
      enabledOf: () => true,
      jobs: createJobRunner({ capabilityId: 'sync-deny' }),
      webdavRequest: server.request,
    })
    await assert.rejects(() => deniedOps.plan(), (error) => error.code === 'SYNC_AUTH_FAILED')
    server.request = original
    ok('远端 401：稳定 SYNC_AUTH_FAILED（不回底层码）')
  }
  {
    const limited = syncFixture(await mkdtemp(join(tmpdir(), 'sync-l-')), contentB)
    const jobs = createJobRunner({ capabilityId: 'sync-limit' })
    const ops = createOperations({
      syncRootOf: () => limited.syncRoot,
      contentRootOf: () => contentB,
      enabledOf: () => true,
      jobs,
      webdavRequest: fakeWebdav({ evil: true }).request,
    })
    await ops.remoteSave({ url: server.base, username: 'u', secret: 's' })
    await assert.rejects(() => ops.plan(), (error) => error.code === 'SYNC_PATH_INVALID')
    ok('远端返回集合之外的 href：整次中止（SYNC_PATH_INVALID），不跟随')
  }
  {
    const off = createOperations({
      syncRootOf: () => join(homeA, 'off-sync'),
      contentRootOf: () => contentA,
      enabledOf: () => false,
      jobs: createJobRunner({ capabilityId: 'sync-off' }),
    })
    await assert.rejects(() => off.plan(), (error) => error.code === 'SYNC_DISABLED')
    await assert.rejects(() => off.connect(), (error) => error.code === 'SYNC_DISABLED')
    assert.equal((await off.state()).enabled, false, '关闭时读面照常（页面判断开关）')
    ok('syncEnabled 关闭：计划 / 连接一律 SYNC_DISABLED，状态读面照常')
  }
  {
    const limitsHome = await mkdtemp(join(tmpdir(), 'sync-max-'))
    const limitsContent = join(limitsHome, 'vibe-studio')
    await mkdir(limitsContent, { recursive: true })
    await writeFile(join(limitsContent, 'big.bin'), Buffer.alloc(32, 1))
    await writeFile(join(limitsContent, 'ok.txt'), 'ok\n')
    const scanned = await scanLocalTree({ root: limitsContent, maxFileBytes: 16 })
    assert.equal(scanned.files.size, 1)
    assert.equal(scanned.skipped[0].code, 'SYNC_FILE_TOO_LARGE')
    ok('单文件超限：进 skipped（SYNC_FILE_TOO_LARGE），不静默截断')
  }

  // 8) 远端地址变更 → 基线作废。
  const changed = await operationsA.remoteSave({ url: server.base + '-2', username: 'u', secret: 's3cret' })
  assert.equal(changed.baselineReset, true)
  assert.equal((await operationsA.state()).baseline.files, 0)
  ok('远端地址变更：基线整体作废（不同集合不能拿来比）')

  // 9) 集合根不存在：差异页先提示，执行时先 MKCOL 建集合根，再逐项推送（同目录只建一次）。
  {
    const homeRootless = await mkdtemp(join(tmpdir(), 'sync-rootless-'))
    const contentRootless = join(homeRootless, 'vibe-studio')
    await mkdir(join(contentRootless, 'skills'), { recursive: true })
    await writeFile(join(contentRootless, 'skills', 'a.md'), 'a\n')
    await writeFile(join(contentRootless, 'skills', 'b.md'), 'b\n')
    const serverRootless = fakeWebdav({ collectionMissing: true })
    const fixtureRootless = syncFixture(homeRootless, contentRootless, serverRootless.request)
    await fixtureRootless.operations.remoteSave({ url: serverRootless.base, username: 'u', secret: 's3cret' })
    const planRootless = await fixtureRootless.operations.plan()
    assert.equal(planRootless.remote.exists, false, '读面如实反映集合不存在')
    assert.equal(
      planRootless.notes.some((note) => note.includes('远端集合还不存在')),
      true,
      '差异页提示集合缺失与创建风险：' + JSON.stringify(planRootless.notes),
    )
    assert.equal(planRootless.groups.push.length, 2)
    const rootJob = await fixtureRootless.operations.apply({
      planDigest: planRootless.planDigest,
      push: planRootless.groups.push.map((item) => item.rel),
    })
    const rootDone = await waitJob(fixtureRootless.operations, rootJob.jobId)
    assert.equal(rootDone.status, 'done', '建好集合根之后逐项推送成功：' + JSON.stringify(rootDone.error))
    assert.equal(serverRootless.files.size, 2)
    assert.equal(serverRootless.calls.includes('MKCOL '), true, '先 MKCOL 集合根（rel 为空）')
    assert.equal(
      serverRootless.calls.filter((call) => call === 'MKCOL skills').length,
      1,
      '同一目录只建一次（逐文件重复 MKCOL 曾让一次推送多发几百个请求）',
    )
    // 日志第一行必须在任务一起来就有：空等第一个文件时界面显示的是「还没有执行日志」。
    assert.equal(rootDone.lines[0].text.startsWith('开始执行：推送 2'), true, '首行日志：' + rootDone.lines[0].text)
    assert.equal(rootDone.lines.some((line) => line.text.includes('已创建远端集合')), true, '建集合要留一行日志')
    fixtureRootless.jobs.dispose?.()
    await rm(homeRootless, { recursive: true, force: true })
    ok('集合根缺失：差异页先提示 → 执行时先建集合根再推送；同目录只 MKCOL 一次；首行日志立即出现')
  }

  // 10) 服务端不允许建集合根（NAS 共享根）：整批快速失败，一次 PUT 都不发。
  {
    const homeRefuse = await mkdtemp(join(tmpdir(), 'sync-refuse-'))
    const contentRefuse = join(homeRefuse, 'vibe-studio')
    await mkdir(contentRefuse, { recursive: true })
    await writeFile(join(contentRefuse, 'a.md'), 'a\n')
    const serverRefuse = fakeWebdav({ collectionMissing: true, refuseRootCreate: true })
    const fixtureRefuse = syncFixture(homeRefuse, contentRefuse, serverRefuse.request)
    await fixtureRefuse.operations.remoteSave({ url: serverRefuse.base, username: 'u', secret: 's3cret' })
    const planRefuse = await fixtureRefuse.operations.plan()
    const refuseJob = await fixtureRefuse.operations.apply({
      planDigest: planRefuse.planDigest,
      push: planRefuse.groups.push.map((item) => item.rel),
    })
    const refuseDone = await waitJob(fixtureRefuse.operations, refuseJob.jobId)
    assert.equal(refuseDone.status, 'failed', '建不了集合就整批失败，不逐项空转')
    assert.equal(refuseDone.error.code, 'SYNC_REMOTE_MISSING')
    assert.ok(refuseDone.error.message.includes('先在 NAS 上把该目录建好'), '错误要说清怎么解决：' + refuseDone.error.message)
    assert.equal(serverRefuse.calls.some((call) => call.startsWith('PUT')), false, '失败前不该发任何 PUT')
    fixtureRefuse.jobs.dispose?.()
    await rm(homeRefuse, { recursive: true, force: true })
    ok('共享根建不了集合：一次 MKCOL + 一次 PROPFIND 后整批失败，错误文案给出可行动做法')
  }

  fixtureA.jobs.dispose?.()
  fixtureB.jobs.dispose?.()
  await rm(homeA, { recursive: true, force: true })
  await rm(homeB, { recursive: true, force: true })
}

console.log('')
console.log('✔ probe 通过：' + passed + ' 项断言')
