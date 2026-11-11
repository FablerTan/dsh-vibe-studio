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
  'capabilities/projects/model/project-status.js',
  'capabilities/projects/model/project-modules.js',
  'capabilities/projects/model/settings-form.js',
  'capabilities/projects/model/handover.js',
  'capabilities/projects/model/job.js',
  'capabilities/projects/viewmodel/job-tracker.js',
  'capabilities/projects/viewmodel/use-dashboard.js',
  'capabilities/projects/viewmodel/use-project-detail.js',
  'capabilities/projects/viewmodel/use-project-mcp.js',
  'capabilities/projects/viewmodel/use-create-wizard.js',
  'capabilities/projects/viewmodel/use-adopt-wizard.js',
  'capabilities/projects/view/theme.js',
  'capabilities/projects/view/components.js',
  'capabilities/projects/view/settings-card.js',
  'capabilities/projects/view/dashboard-panel.js',
  'capabilities/projects/view/mcp-section.js',
  'capabilities/projects/view/workspace-panel.js',
  'capabilities/projects/view/modules-panel.js',
  'capabilities/projects/view/create-panel.js',
  'capabilities/projects/view/adopt-panel.js',
  'capabilities/projects/pages.js',
  // tasks 能力：常量 → Model → ViewModel → View（theme 先于组件）→ 页面注册
  'capabilities/tasks/constants.js',
  'capabilities/tasks/model/task.js',
  'capabilities/tasks/model/task-api.js',
  'capabilities/tasks/viewmodel/use-tasks.js',
  'capabilities/tasks/view/theme.js',
  'capabilities/tasks/view/task-filters.js',
  'capabilities/tasks/view/task-card.js',
  'capabilities/tasks/view/task-composer.js',
  'capabilities/tasks/view/task-column.js',
  'capabilities/tasks/view/task-detail.js',
  'capabilities/tasks/view/task-board-panel.js',
  'capabilities/tasks/pages.js',
  // sketches 能力（R-40 / v0.32.0）：常量 → 原语注册表 → 契约 → 投影 → 历史 → 编辑 → 差异 → HTTP
  // → ViewModel（编辑会话）→ View（theme 先于组件）→ 页面注册
  'capabilities/sketches/constants.js',
  'capabilities/sketches/model/sketch-elements.js',
  'capabilities/sketches/model/sketch-contract.js',
  'capabilities/sketches/model/projection.js',
  'capabilities/sketches/model/history.js',
  'capabilities/sketches/model/sketch-edit.js',
  'capabilities/sketches/model/sketch-diff.js',
  'capabilities/sketches/model/sketch-api.js',
  'capabilities/sketches/viewmodel/use-sketch-editor.js',
  'capabilities/sketches/viewmodel/use-sketch-panel.js',
  'capabilities/sketches/view/theme/shell.js',
  'capabilities/sketches/view/theme/editor.js',
  'capabilities/sketches/view/theme/canvas.js',
  'capabilities/sketches/view/theme/slots.js',
  'capabilities/sketches/view/theme/controls.js',
  'capabilities/sketches/view/theme.js',
  'capabilities/sketches/view/sketch-canvas-context.js',
  'capabilities/sketches/view/sketch-canvas-faces.js',
  'capabilities/sketches/view/sketch-canvas-screens.js',
  'capabilities/sketches/view/sketch-canvas-drag.js',
  'capabilities/sketches/view/sketch-canvas.js',
  'capabilities/sketches/view/sketch-palette.js',
  'capabilities/sketches/view/sketch-screens.js',
  'capabilities/sketches/view/sketch-inspector-fields.js',
  'capabilities/sketches/view/sketch-inspector-element.js',
  'capabilities/sketches/view/sketch-inspector-screen.js',
  'capabilities/sketches/view/sketch-inspector.js',
  'capabilities/sketches/view/sketch-help.js',
  'capabilities/sketches/view/sketch-panel-catalog.js',
  'capabilities/sketches/view/sketch-panel-topbar.js',
  'capabilities/sketches/view/sketch-panel-chrome.js',
  'capabilities/sketches/view/sketch-panel.js',
  'capabilities/sketches/pages.js',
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

/** 生成产物文本（纯函数，探针与 --check 都复用它）。 */
export function renderBundle() {
  assertSourcesCovered()
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
  const chunks = []
  for (const rel of SOURCES) {
    const text = readFileSync(join(CLIENT_DIR, rel), 'utf8').replace(/\s+$/, '')
    const indented = text
      .split('\n')
      .map((line) => (line === '' ? '' : '    ' + line))
      .join('\n')
    chunks.push('    // ==== src/client/' + rel + ' ====\n' + indented)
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
