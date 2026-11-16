/**
 * dsh-vibe-studio — 任务简报（host Model 层，R-26 / 提案 0020 §5.5）
 *
 * 派单时投递给新会话的首条消息：只从任务事实（标题 / 正文 / 优先级 / 标签 / 项目路径）拼装，
 * 固定工作约定写死在模板里；不复制任何仓库纪律正文（R-K），不改写用户正文（只截断标注）。
 * 纯函数，不碰文件系统 / 网络 / ctx。
 */

/** 简报里正文的上限：超出截断并标注，避免把 64 KiB 任务正文整段塞进会话。 */
export const TASK_BRIEF_BODY_MAX_BYTES = 8 * 1024

const PRIORITY_LABELS = {
  none: '无',
  low: '低',
  medium: '中',
  high: '高',
  urgent: '紧急',
}

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null
}

function asString(value) {
  return typeof value === 'string' ? value : ''
}

/** 项目展示名：路径最后一段（任务只存路径，不重复存项目名）。 */
function projectNameOf(path) {
  const text = asString(path)
  if (text === '') return ''
  const parts = text.split(/[\\/]+/).filter((part) => part !== '')
  return parts.length === 0 ? text : parts[parts.length - 1]
}

/** 按 UTF-8 字节截断（不切断半个字符）。 */
function truncateBytes(text, maxBytes) {
  if (Buffer.byteLength(text, 'utf8') <= maxBytes) return { text, truncated: false }
  let low = 0
  let high = text.length
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (Buffer.byteLength(text.slice(0, middle), 'utf8') <= maxBytes) low = middle
    else high = middle - 1
  }
  return { text: text.slice(0, low), truncated: true }
}

/**
 * 任务简报（新会话的首条消息）。
 * @param {any} task
 * @param {{ worktree?: { path?: string, branch?: string } | null, baseBranch?: string, integrator?: boolean }} [options]
 *  - integrator：项目是否带分支账本工具链（`scripts/integrate.mjs`），由 controller 只读探测后注入；
 *    本函数不读盘、不认识路径。
 * @returns {string}
 */
export function taskBriefTextOf(task, options) {
  const record = asRecord(task) ?? {}
  const title = asString(record.title)
  const id = asString(record.id)
  const path = asString(record.projectPath)
  const projectName = projectNameOf(path)
  const priority = asString(record.priority)
  const labels = Array.isArray(record.labels)
    ? record.labels.filter((label) => typeof label === 'string' && label !== '')
    : []
  const body = asString(record.body)
  const clipped = truncateBytes(body, TASK_BRIEF_BODY_MAX_BYTES)
  // R-88：AI 发布的跨项目待办要告诉接收方「谁发的、只改本项目」。
  const origin = asRecord(record.origin)
  const originProjectId = asString(origin?.sourceProjectId)
  const originProjectPath = asString(origin?.sourceProjectPath)
  const originSessionId = asString(origin?.sourceSessionId)
  const originTool = asString(origin?.tool)
  const originLines = origin === null || originProjectId === '' ? [] : [
    '',
    '## 来源',
    '由项目「' + (originProjectPath === '' ? originProjectId : projectNameOf(originProjectPath))
      + '」（id: ' + originProjectId + (originProjectPath === '' ? '' : '，路径：' + originProjectPath) + '）的会话'
      + (originSessionId === '' ? '' : ' ' + originSessionId)
      + ' 通过 ' + (originTool === '' ? 'agent 工具' : originTool) + ' 发布。',
    '这是跨项目转交：本任务只改本项目；不要改来源项目，也不要假定来源会话会同步你的改动。',
  ]
  const settings = options !== null && typeof options === 'object' ? options : {}
  const worktree = settings.worktree !== null && typeof settings.worktree === 'object' ? settings.worktree : null
  const worktreePath = asString(worktree?.path)
  const worktreeBranch = asString(worktree?.branch)
  const baseBranch = asString(settings.baseBranch)
  const lines = [
    '你被自动派单执行一个任务。',
    '任务：' + (title === '' ? '（未命名任务）' : title) + '（id: ' + id + '，优先级 ' + (PRIORITY_LABELS[priority] ?? priority) + '）',
    '项目：' + (projectName === '' ? '（未知）' : projectName) + '（路径：' + path + '）',
    '标签：' + (labels.length === 0 ? '（无）' : labels.join(' / ')),
    ...originLines,
    ...(worktreePath === '' ? [] : [
      '工作树：' + worktreePath + '（分支 ' + worktreeBranch + (baseBranch === '' ? '' : '，基线 ' + baseBranch) + '）',
      '这是本任务专用的检出；源检出不在这里。完成前请在这个分支提交，不要改源检出的文件。',
    ]),
    '',
    '## 任务正文',
    body.trim() === '' ? '（未填写正文；信息不足时先提问再动手。）' : clipped.text,
    clipped.truncated ? '\n（正文超长，以上为前 ' + String(TASK_BRIEF_BODY_MAX_BYTES) + ' 字节。）' : '',
    '',
    '## 工作约定',
    '- 先读该目录的 AGENTS.md / README / 现有代码，再给计划；计划里写明要改的文件与验证方式。',
    '- 按该仓库纪律判断是否需要先写提案；需要提案时先落文档，不要直接大改。',
    '- 不要越过该目录改动其他项目；不要执行 git push / 安装全局依赖这类不可逆操作。',
    ...(worktreePath === '' ? [] : [
      '- 完成前把改动提交到当前工作树分支（`git add` 任务相关文件 + `git commit`）；插件不会替你提交。',
      '- 合并由用户在任务详情手动触发；不要自己切回源检出做合并。',
    ]),
    ...(worktreePath === '' || settings.integrator !== true ? [] : [
      '- 本仓库带分支账本工具链：新提案 / 需求 / 决策号用 `node scripts/next-id.mjs --kind <proposal|requirement|decision>` 申请，不要手写序号。',
      '- 只写自己那份事实分片（提案文件、`docs/changelog/pending-<slug>.md`、`docs/modules/units/<id>.json`、主题文档）；`README` / `package.json` / `roadmap` / 各种索引 / `lib/` 产物由合并点统一收尾，别动。',
      '- 合并与集成由插件在源检出收尾：不要在任务里合并，也不要在工作树里跑 `integrate`。',
    ]),
    '- 完成后用一段话总结：改了什么、验证了什么、还剩什么；需要人类决定的地方直接说明并停下。',
  ]
  return lines.filter((line) => line !== '').join('\n')
}
