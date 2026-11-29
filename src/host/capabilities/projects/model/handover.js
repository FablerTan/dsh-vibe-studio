/**
 * dsh-vibe-studio — 会话交接内容（host Model 层，R-11）
 *
 * 交接 = 执行结束后交给新会话的一条**结构化任务消息**（D11：程序打底 + 会话收尾）。
 * 本文件只做纯函数：从**已产出的计划 / 执行结果 / 失败信息**里取出事实拼成文本，
 * 不重新推导规则（INV-1）、不碰 ctx / 文件系统 / 网络。
 *
 * 两条路径各一份：
 *  - 成功：项目 / 模板 / skills / 写入与跳过统计 / git 与 hook / manifest / 警告 / 下一步；
 *  - 失败：失败阶段 / 错误码与消息 / 原始 stderr（有则带）/ 日志尾部 / 「先定位再改」约束。
 */

function asString(value) {
  return typeof value === 'string' ? value : ''
}

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

/** 项目展示名（缺 displayName 时退回 id）。 */
function displayNameOf(plan) {
  const displayName = asString(plan.displayName)
  if (displayName !== '') return displayName
  const id = asString(plan.id)
  return id === '' ? '项目' : id
}

/** 技能清单 → 一句话。 */
function skillTextOf(skills) {
  const list = Array.isArray(skills) ? skills.filter((item) => typeof item === 'string' && item !== '') : []
  return list.length === 0 ? '未选择' : list.join(' / ')
}

/** git 动作 → 一句话（结果优先取执行结果里的实际状态）。 */
function gitTextOf(plan, outcome) {
  const git = asRecord(plan.git)
  if (git.enabled !== true) return '未启用'
  const result = asRecord(outcome)
  const run = asRecord(result.git)
  const degraded = result.degraded === true
  const initialized = run.initialized === true
  const initText = initialized
    ? '已初始化'
    : (git.init === true ? (degraded ? '未完成（降级）' : '未完成') : '已有仓库')
  const hookWritten = run.hookWritten === true
  const hookText = hookWritten ? '已写入' : (git.hook === true ? '未写入' : '已有')
  const postHookWritten = run.postHookWritten === true
  const postHookText = postHookWritten ? '已写入' : (git.postHook === true ? '未写入' : '已有')
  return initText + '，提交前 hook：' + hookText + '，提交后 hook：' + postHookText
}

/** manifest 动作 → 一句话。 */
function manifestTextOf(plan) {
  const manifest = asRecord(plan.manifest)
  const action = asString(manifest.action)
  if (action === 'update') return '更新（合并 skills）'
  if (action === 'write') return '写入'
  return '已存在，跳过（零覆盖）'
}

/** 警告清单 → 多行（无警告时给一句明确的「无」）。 */
function warningLinesOf(outcome) {
  const warnings = asRecord(outcome).warnings
  const list = Array.isArray(warnings) ? warnings.filter((item) => typeof item === 'string' && item !== '') : []
  if (list.length === 0) return ['警告：无。']
  const lines = ['警告：']
  for (const warning of list) lines.push('- ' + warning)
  return lines
}

/** 日志尾部（防止把整份日志塞进会话消息；只留最近一段）。 */
function logTailLinesOf(logTail, limit) {
  const list = Array.isArray(logTail) ? logTail.filter((item) => typeof item === 'string') : []
  const max = typeof limit === 'number' && limit > 0 ? limit : 40
  const tail = list.length > max ? list.slice(list.length - max) : list
  if (tail.length === 0) return []
  const lines = ['日志尾部（最近 ' + String(tail.length) + ' 行）：']
  for (const line of tail) lines.push('  ' + line)
  return lines
}

/** 诊断（原始 stderr / 退出码）→ 多行；没有诊断时返回空数组。 */
function diagnosticLinesOf(diagnostics) {
  const list = Array.isArray(diagnostics) ? diagnostics : []
  const lines = []
  for (const item of list) {
    const record = asRecord(item)
    const step = asString(record.step) === '' ? 'apply' : asString(record.step)
    const exitCode = typeof record.exitCode === 'number' ? record.exitCode : null
    const stderr = asString(record.stderr).trim()
    const message = asString(record.message).trim()
    const detail = stderr !== '' ? stderr : message
    if (detail === '') continue
    const head = exitCode === null ? '诊断（' + step + '）：' : '诊断（' + step + '，exitCode ' + String(exitCode) + '）：'
    lines.push(head + detail.slice(0, 4000))
  }
  return lines
}

/** 成功交接的长文本（新会话的首条消息）。 */
export function successHandoverTextOf(input) {
  const settings = asRecord(input)
  const plan = asRecord(settings.plan)
  const outcome = asRecord(settings.outcome)
  const target = asString(plan.target)
  const id = asString(plan.id)
  const template = asString(plan.templateLabel) !== '' ? asString(plan.templateLabel) : asString(plan.template)
  const changed = typeof outcome.changed === 'number' ? outcome.changed : 0
  const skipped = typeof outcome.skipped === 'number' ? outcome.skipped : 0
  const overwritten = typeof outcome.overwritten === 'number' ? outcome.overwritten : 0
  // 覆盖数只在真的覆盖过时出现（R-31 / D35）：默认零覆盖的交接文案保持原样。
  const overwrittenText = overwritten > 0 ? '（其中覆盖 ' + String(overwritten) + ' 个）' : ''
  const lines = [
    '你已接手项目「' + displayNameOf(plan) + '」（id: ' + id + '，路径: ' + target + '）。',
    '初始化已完成：模板 ' + template + '；技能 ' + skillTextOf(plan.skills) + '；写入 ' + String(changed) + ' 个文件' + overwrittenText + '，跳过 ' + String(skipped) + ' 个（零覆盖）；git：' + gitTextOf(plan, outcome) + '；manifest：' + manifestTextOf(plan) + '。',
    ...warningLinesOf(outcome),
    '',
    '请先确认项目现状（读 vibe-studio.json、AGENTS.md、README，必要时看 git status），用一两句话汇报你看到的项目状态与建议的下一步；在我明确确认前不要做大规模改动，也不要重写已存在的文件。',
  ]
  return lines.join('\n')
}

/** 失败交接的长文本（失败兜底会话的首条消息）。 */
export function failureHandoverTextOf(input) {
  const settings = asRecord(input)
  const plan = asRecord(settings.plan)
  const error = asRecord(settings.error)
  const target = asString(plan.target)
  const id = asString(plan.id)
  const stage = asString(settings.stage) === '' ? 'apply' : asString(settings.stage)
  const code = asString(error.code) === '' ? 'INTERNAL' : asString(error.code)
  const message = asString(error.message) === '' ? '未知错误' : asString(error.message)
  const lines = [
    '项目「' + displayNameOf(plan) + '」（id: ' + id + '，路径: ' + target + '）的初始化没有完成。',
    '失败阶段：' + stage + '；错误：' + code + ' — ' + message,
  ]
  for (const line of diagnosticLinesOf(settings.diagnostics)) lines.push(line)
  for (const line of logTailLinesOf(settings.logTail, 40)) lines.push(line)
  lines.push('')
  lines.push('请先定位失败原因并给出最小修复建议；在我明确确认前不要改动磁盘（不要删除或重写目标目录里的文件）。')
  return lines.join('\n')
}

/** 统一入口：有 error 走失败交接，否则走成功交接。 */
export function handoverTextOf(input) {
  const settings = asRecord(input)
  return settings.error === undefined || settings.error === null
    ? successHandoverTextOf(settings)
    : failureHandoverTextOf(settings)
}
