#!/usr/bin/env node
/**
 * dsh-vibe-studio — client 半身打包器（零第三方依赖，structure.md §6 / §7 第 3 步）
 *
 * 把 src/client/** 的分层源码按固定顺序拼装成一个 classic script：
 *   lib/client.js —— 只调用一次 window.__ModuleLoader__.load({ id, factory })，
 *   由宿主 web shell 在需要时物化（factory 里的 require 由宿主提供 react）。
 *
 * 为什么不是 Vite：本插件零运行时依赖，client 只用 React.createElement，
 * 没有 JSX / TS / npm 包的编译需求；拼接就够了，也避免为构建引入依赖树（INV-4）。
 * 产物随源码提交（插件通过 link: 从仓库目录加载，lib/ 必须自包含）。
 *
 * 拼装前先做两件事，任一不满足直接失败（v0.45.1 起）：
 *   1. 源码清单覆盖：src/client/** 有文件没登记在 SOURCES 里 = 会被静默丢掉；
 *   2. 顶层声明判重：拼进同一个 factory 作用域，重名 = 前一份被后一份静默覆盖（v0.45.1 的右栏空白就是这么来的）。
 *
 * 用法：
 *   node scripts/build-client.mjs            # 生成 lib/client.js
 *   node scripts/build-client.mjs --check    # 只校验产物是否与源码一致（CI 用）
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CLIENT_DIR = join(ROOT, 'src', 'client')
const OUT_FILE = join(ROOT, 'lib', 'client.js')

/** 拼装顺序 = 依赖方向（Model → ViewModel → View → 装配）；新增文件必须登记在这里。 */
export const SOURCES = [
  // client kernel：插件身份 / HTTP 信封 / 页面注册表 / 能力导航 / 样式注入 / 通用组件
  'kernel/constants.js',
  'kernel/api.js',
  // R-79 / v0.66.0：跨能力共用的技能条目归一化 + `/` `@` 检索（纯函数 / 状态机 / 菜单）
  // R-82 / v0.69.0：光标点量测（镜像 div + 可视裁剪盒）上移 kernel，画布与任务正文共用
  'kernel/skills.js',
  'kernel/mention.js',
  'kernel/mention-caret.js',
  'kernel/mention-anchor.js',
  'kernel/mention-field.js',
  'kernel/mention-view.js',
  'kernel/pages.js',
  'kernel/capabilities.js',
  'kernel/theme.js',
  'kernel/ui.js',
  // projects 能力：常量 → Model → ViewModel → View（theme 先于 components / 面板）→ 页面注册
  'capabilities/projects/constants.js',
  'capabilities/projects/model/projects.js',
  'capabilities/projects/model/plan-preview.js',
  'capabilities/projects/model/create-form.js',
  'capabilities/projects/model/adopt-form.js',
  'capabilities/projects/model/mcp.js',
  'capabilities/projects/model/project-detail.js',
  'capabilities/projects/model/skill-state.js',
  'capabilities/projects/model/skill-sync.js',
  'capabilities/projects/model/project-status.js',
  'capabilities/projects/model/project-modules.js',
  'capabilities/projects/model/settings-form.js',
  'capabilities/projects/model/handover.js',
  'capabilities/projects/model/job.js',
  'capabilities/projects/model/workbench.js',
  // R-106（提案 0104）：配置会话的启动动作（host operation 的 client 适配）
  'capabilities/projects/model/config-session.js',
  'capabilities/projects/viewmodel/job-tracker.js',
  'capabilities/projects/viewmodel/use-workbench.js',
  'capabilities/projects/viewmodel/use-project-detail.js',
  'capabilities/projects/viewmodel/use-project-mcp.js',
  'capabilities/projects/viewmodel/use-project-skills.js',
  'capabilities/projects/viewmodel/use-create-wizard.js',
  'capabilities/projects/viewmodel/use-adopt-wizard.js',
  // v0.106.0 起 projects 样式块按分节拆成 3 份（之子必须在 theme.js 之前：汇总靠它们各自的 const）
  'capabilities/projects/view/theme-cards.js',
  'capabilities/projects/view/theme-workbench.js',
  'capabilities/projects/view/theme-home.js',
  'capabilities/projects/view/theme.js',
  'capabilities/projects/view/components.js',
  'capabilities/projects/view/settings-card.js',
  'capabilities/projects/view/workbench-panel.js',
  'capabilities/projects/view/mcp-section.js',
  'capabilities/projects/view/skills-section.js',
  'capabilities/projects/view/workspace-panel.js',
  'capabilities/projects/view/modules-panel.js',
  'capabilities/projects/view/create-panel.js',
  'capabilities/projects/view/adopt-panel.js',
  'capabilities/projects/pages.js',
  // skills 能力（R-107 / 提案 0105）：常量 → HTTP → 归一 → ViewModel → 样式块 → 视图 → 页面注册
  'capabilities/skills/constants.js',
  'capabilities/skills/model/skill-api.js',
  'capabilities/skills/model/skill-view.js',
  'capabilities/skills/viewmodel/use-skills.js',
  'capabilities/skills/view/theme.js',
  'capabilities/skills/view/skill-icons.js',
  'capabilities/skills/view/skill-files.js',
  'capabilities/skills/view/skill-versions.js',
  'capabilities/skills/view/skill-projects.js',
  'capabilities/skills/view/skills-page.js',
  'capabilities/skills/pages.js',
  // sync 能力（R-115 / 提案 0114）：常量 → HTTP → 视图纯函数 → ViewModel → 样式块 → 视图 → 页面注册
  'capabilities/sync/constants.js',
  'capabilities/sync/model/sync-api.js',
  'capabilities/sync/model/sync-view.js',
  'capabilities/sync/viewmodel/use-sync.js',
  'capabilities/sync/view/theme.js',
  'capabilities/sync/view/sync-page.js',
  'capabilities/sync/pages.js',
  // tasks 能力：常量 → Model → ViewModel → 样式块 → 视图组件 → 看板面板
  // （R-70 起没有独立面板 / 页面；v0.55.0 / R-71 起看板由工作台「任务管理」弹层承载）
  'capabilities/tasks/constants.js',
  'capabilities/tasks/model/task.js',
  'capabilities/tasks/model/task-api.js',
  'capabilities/tasks/viewmodel/use-tasks.js',
  // v0.66.0 / R-79：任务正文按项目读技能（`/` 检索的数据源）
  'capabilities/tasks/viewmodel/use-task-skills.js',
  'capabilities/tasks/view/theme.js',
  'capabilities/tasks/view/task-card.js',
  'capabilities/tasks/view/task-column.js',
  'capabilities/tasks/view/task-composer.js',
  'capabilities/tasks/view/task-filters.js',
  // v0.66.0 / R-79：正文输入 + 共享检索菜单（TaskDetail 用它，看板抽屉 / 详情弹层共用）
  'capabilities/tasks/view/task-body-field.js',
  'capabilities/tasks/view/task-detail.js',
  'capabilities/tasks/view/task-board-panel.js',
  // R-74（v0.58.0）：主页待办行的单条详情弹层宿主（复用上两个：TaskDetail 展示 + useTasks 写面）
  'capabilities/tasks/view/task-detail-panel.js',
  // remote 能力（R-25 / 提案 0083）：常量 → Model → ViewModel → 样式块 → 弹层
  // （不注册页面 / 座位；桌面「手机访问」弹层由组合根分派）
  'capabilities/remote/constants.js',
  'capabilities/remote/model/remote-api.js',
  'capabilities/remote/viewmodel/use-remote.js',
  'capabilities/remote/view/theme.js',
  'capabilities/remote/view/remote-panel.js',
  // sketches 能力（R-60 / v0.45.0）：常量 → 规范 / 旁注 / 树 → 行级差异 → HTTP
  // → ViewModel（会话绑定 + 页面会话）→ View（theme 先于组件）→ 右栏座位装配
  'capabilities/sketches/constants.js',
  // R-100 / 提案 0099：单文件多场景（屏幕 / 变体 / 覆盖层）——纯函数先于 ui-html（树按场景投影）
  'capabilities/sketches/model/scene.js',
  'capabilities/sketches/model/ui-html.js',
  // R-92 / v0.83.0：项目级目录清单 → 页面目录树（纯函数；host 只做 envelope）
  'capabilities/sketches/model/page-tree.js',
  // R-93 / v0.84.0：页面状态投影（index.json statuses → 单页状态 / 计数 / 筛选；纯函数）
  'capabilities/sketches/model/page-status.js',
  // R-94 / v0.86.0：跨页跳转（data-vs-nav → 目标解析 / 访问栈 / 守卫；纯函数）
  'capabilities/sketches/model/page-nav.js',
  // R-77 / v0.64.0：标注输入的 `/` 技能 / `@` 页面检索（R-79 起纯函数 / 状态机 / 菜单在 kernel）
  'capabilities/sketches/model/text-diff.js',
  'capabilities/sketches/model/ui-api.js',
  'capabilities/sketches/model/session-message.js',
  'capabilities/sketches/viewmodel/use-ui-canvas.js',
  // v0.106.0：画布的场景状态 / 运行态从 UiCanvas 抽成两个 hook（行为不变，只是把正交状态分层）
  'capabilities/sketches/viewmodel/use-ui-canvas-scene.js',
  'capabilities/sketches/viewmodel/use-ui-canvas-mode.js',
  'capabilities/sketches/viewmodel/use-ui-panel.js',
  // v0.106.0 起 sketches 样式块按分节拆成 6 份（之子必须在 theme.js 之前：汇总靠它们各自的 const）
  'capabilities/sketches/view/theme-canvas.js',
  'capabilities/sketches/view/theme-immersive.js',
  'capabilities/sketches/view/theme-size.js',
  'capabilities/sketches/view/theme-home.js',
  'capabilities/sketches/view/theme-pages.js',
  'capabilities/sketches/view/theme-notices.js',
  'capabilities/sketches/view/theme.js',
  // v0.106.0：预览的运行时注入（纯 DOM）与量测口径各自成文件，ui-preview.js 只留预览框本体
  'capabilities/sketches/view/ui-preview-measure.js',
  'capabilities/sketches/view/ui-preview-doc.js',
  'capabilities/sketches/view/ui-preview.js',
  'capabilities/sketches/view/ui-tree.js',
  'capabilities/sketches/view/ui-inspector.js',
  // R-78 / v0.65.0：检索浮层（画布根绝对定位，两处输入框共用）
  'capabilities/sketches/view/ui-mention.js',
  // R-93 / v0.84.0：状态徽标 / 筛选 chip / 状态视图空态（只画，不取数）
  'capabilities/sketches/view/ui-status.js',
  // R-76 / v0.60.0：主页（项目头 + 全部页面 + 删除），ui-canvas 只留页态壳与摆放
  'capabilities/sketches/view/ui-home.js',
  // v0.106.0：画布的页态头 / 状态件 / 沉浸 chrome 各自成文件，ui-canvas.js 只留装配与摆放
  'capabilities/sketches/view/ui-canvas-head.js',
  'capabilities/sketches/view/ui-canvas-chrome.js',
  'capabilities/sketches/view/ui-canvas-immersive.js',
  'capabilities/sketches/view/ui-canvas.js',
  'capabilities/sketches/seats.js',
  // 探针契约面（测试面，非运行行为）→ 组合根：座位注册 + 面板外壳（能力导航 + 页面渲染交给注册表）
  'app-probe.js',
  'app.js',
]

/** factory 开头注入的宿主侧 require：整个 client 只有这一处 require。 */
const PREAMBLE = [
  '    const React = require("react")',
  '    const { createElement: h, Fragment, useCallback, useEffect, useMemo, useRef, useState } = React',
]

function listSourceFiles(dir) {
  const found = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      found.push(...listSourceFiles(full))
      continue
    }
    if (entry.isFile() && entry.name.endsWith('.js')) found.push(relative(CLIENT_DIR, full).split('\\').join('/'))
  }
  return found
}

/** 源码清单校验：有文件没登记（会被静默丢掉）必须失败，避免产物与源码漂移。 */
function assertSourcesCovered() {
  const actual = listSourceFiles(CLIENT_DIR).sort()
  const listed = [...SOURCES].sort()
  const missing = actual.filter((file) => !listed.includes(file))
  const extra = listed.filter((file) => !actual.includes(file))
  if (missing.length === 0 && extra.length === 0) return
  const problems = []
  if (missing.length > 0) problems.push('未登记（不会被打包）：' + missing.join(', '))
  if (extra.length > 0) problems.push('登记了但文件不存在：' + extra.join(', '))
  throw new Error('src/client 源码清单与 scripts/build-client.mjs 的 SOURCES 不一致 —— ' + problems.join('；'))
}

/**
 * 顶层声明判重：所有源码拼进**同一个 factory 作用域**，重名 = 前一份被后一份静默覆盖。
 * v0.45.1 的回归（同一个文件里两份 `UiCanvas`，后一份覆盖前一份、类名样式表里又没有）就属于这类：
 * `node --check` 与两个探针都看不见，产物照跑，最终表现成界面上一大片空白。这里直接红。
 */
function assertNoShadowedDeclarations(parts) {
  const seen = new Map()
  const clashes = []
  for (const part of parts) {
    for (const line of part.text.split('\n')) {
      const match = /^(?:function\s+([A-Za-z_$][\w$]*)\s*\(|(?:const|let|class)\s+([A-Za-z_$][\w$]*)\s*(?:=|extends|\{))/.exec(line)
      if (match === null) continue
      const name = match[1] ?? match[2]
      const previous = seen.get(name)
      if (previous !== undefined) {
        clashes.push(name + '（' + previous + ' ↔ ' + part.rel + '）')
        continue
      }
      seen.set(name, part.rel)
    }
  }
  if (clashes.length > 0) {
    throw new Error('client 源码拼成同一个作用域，顶层声明不能重名（后一份会静默覆盖前一份）：' + clashes.join('；'))
  }
}

/** 生成产物文本（纯函数，探针与 --check 都复用它）。 */
export function renderBundle() {
  assertSourcesCovered()
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
  const parts = []
  for (const rel of SOURCES) {
    parts.push({ rel, text: readFileSync(join(CLIENT_DIR, rel), 'utf8').replace(/\s+$/, '') })
  }
  assertNoShadowedDeclarations(parts)
  const chunks = []
  for (const part of parts) {
    const indented = part.text
      .split('\n')
      .map((line) => (line === '' ? '' : '    ' + line))
      .join('\n')
    chunks.push('    // ==== src/client/' + part.rel + ' ====\n' + indented)
  }
  const body = PREAMBLE.join('\n') + '\n\n' + chunks.join('\n\n')
  return [
    '/* 生成文件，请勿手改：由 scripts/build-client.mjs 从 src/client/** 拼装（零第三方依赖）。 */',
    'window.__ModuleLoader__.load({',
    '  id: ' + JSON.stringify(pkg.name) + ',',
    '  factory(require) {',
    body,
    '  },',
    '})',
    '',
  ].join('\n')
}

function sha256(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}

/** 写产物；返回 { path, bytes, changed }。 */
export function buildClient() {
  const output = renderBundle()
  const previous = existsSync(OUT_FILE) ? readFileSync(OUT_FILE, 'utf8') : null
  const changed = previous !== output
  if (changed) {
    mkdirSync(dirname(OUT_FILE), { recursive: true })
    writeFileSync(OUT_FILE, output)
  }
  return { path: OUT_FILE, bytes: Buffer.byteLength(output, 'utf8'), sha256: sha256(output), changed }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const checkOnly = process.argv.includes('--check')
  if (checkOnly) {
    const output = renderBundle()
    const previous = existsSync(OUT_FILE) ? readFileSync(OUT_FILE, 'utf8') : null
    if (previous !== output) {
      console.error('✖ lib/client.js 与源码不一致：请运行 node scripts/build-client.mjs 重新生成并提交产物。')
      process.exit(1)
    }
    console.log('✔ lib/client.js 与源码一致（' + Buffer.byteLength(output, 'utf8') + ' 字节）')
  } else {
    const result = buildClient()
    console.log(
      (result.changed ? '✔ 已生成 ' : '✔ 无需更新 ') +
        relative(ROOT, result.path) + '（' + result.bytes + ' 字节）',
    )
  }
}
