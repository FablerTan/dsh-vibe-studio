/**
 * dsh-vibe-studio — agent 技能工具（host Controller 层，R-107 / 提案 0105）
 *
 * 四个工具（全局注册，`vibe_` 前缀）：
 *  - `vibe_skill_list`：列出当前项目**已链接**的技能（id / 名称 / 版本 / 摘要）；
 *  - `vibe_skill_get`：读一个技能的目录树 + 指定文件内容（定位踩坑记录 / 正文）；
 *  - `vibe_skill_write`：写技能目录内**任意文件**（写 / 追加 / 新建 / 删除 / 重命名；文本或 base64）；
 *  - `vibe_skill_record`：语法糖——向 `references/pitfalls.md` 追加一条踩坑记录。
 *
 * 边界（三重门控）：
 *  - `agentSkillWrite` 开关（默认开，可在插件设置关闭）；
 *  - 会话 cwd 必须落在被管理项目里；
 *  - 只能写**已链接**（`linked`）的技能；副本（`copy`）拒绝，避免改了一个项目却以为改了全部。
 * 写技能必须带 `reason`（≥ 8 字符）：只进版本清单，不写进技能正文。agent 不做恢复（恢复只在页面）。
 */
import { modelError } from '../../../kernel/errors.js'

export const SKILL_TOOL_NAMES = {
  list: 'vibe_skill_list',
  get: 'vibe_skill_get',
  write: 'vibe_skill_write',
  record: 'vibe_skill_record',
}

/** 踩坑记录默认落点（提案 0105 §4.1 约定；页面按普通文本文件管理）。 */
export const PITFALLS_REL = 'references/pitfalls.md'

function asRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function asString(value) {
  return typeof value === 'string' ? value : ''
}

/**
 * 今天（`YYYY-MM-DD`，记录用）。按**本机时区**取：记录日期是给人检索时间线用的，
 * `toISOString()` 是 UTC，东八区 00:00–08:00 写记录会标成前一天（R-113）。
 */
function today() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return now.getFullYear() + '-' + month + '-' + day
}

/** 踩坑记录段落（提案 0105 §4.1 的形状；缺字段的行省略）。 */
function pitfallBlockOf(args) {
  const lines = ['## ' + args.date + ' · ' + args.title, '']
  const fields = [
    ['症状', args.symptom],
    ['原因', args.cause],
    ['解决', args.solution],
    ['验证', args.verify],
    ['关联', args.related],
  ]
  for (const [label, value] of fields) {
    const text = asString(value).trim()
    if (text === '') continue
    lines.push('- ' + label + '：' + text)
  }
  lines.push('')
  return lines.join('\n')
}

/** 写回执文字（工具 output.render）。 */
function renderWriteText(value) {
  const lines = [
    '已写入技能 `' + value.skill + '`：' + value.action + ' `' + value.rel + '`',
    '版本：' + (value.version === '' ? '（无）' : value.version) + '（技能页「版本」可看原因与差异并恢复）',
    '原因：' + value.reason,
  ]
  if (asString(value.note) !== '') lines.push(value.note)
  return lines.join('\n')
}

/** 项目身份（多个工具共用）。 */
const PROJECT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: { path: { type: 'string' }, id: { type: 'string' }, name: { type: 'string' }, template: { type: 'string' } },
  required: ['path', 'id', 'name', 'template'],
}

/** 回执里的项目身份：只给 schema 声明的四个字段（内部视图另带 `managed` / `dir`，不外露）。 */
function projectIn(value) {
  const record = asRecord(value)
  return {
    path: asString(record.path),
    id: asString(record.id),
    name: asString(record.name),
    template: asString(record.template),
  }
}

/** host 的 output 是必填契约且 `additionalProperties: false`：回执一律按 schema 裁剪（R-112）。 */
function narrowProject(value) {
  if (value === null || typeof value !== 'object') return value
  value.project = projectIn(value.project)
  return value
}

/** 写 / 记录工具的规范输出（host 要求 output 必填）。 */
const WRITE_OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    project: PROJECT_SCHEMA,
    skill: { type: 'string' },
    action: { type: 'string' },
    rel: { type: 'string' },
    version: { type: 'string' },
    digest: { type: 'string' },
    reason: { type: 'string' },
    note: { type: 'string' },
  },
  required: ['project', 'skill', 'action', 'rel', 'version', 'digest', 'reason', 'note'],
}

/** 读工具的规范输出（`file` 缺省 = 只读树）。 */
const GET_OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    project: PROJECT_SCHEMA,
    skill: {
      type: 'object',
      additionalProperties: false,
      properties: { id: { type: 'string' }, name: { type: 'string' }, version: { type: 'string' }, digest: { type: 'string' } },
      required: ['id', 'name', 'version', 'digest'],
    },
    tree: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          rel: { type: 'string' },
          type: { type: 'string' },
          size: { type: 'number' },
          binary: { type: 'boolean' },
        },
        required: ['rel', 'type', 'size', 'binary'],
      },
    },
    file: {
      type: 'object',
      additionalProperties: false,
      properties: {
        rel: { type: 'string' },
        size: { type: 'number' },
        binary: { type: 'boolean' },
        encoding: { type: 'string' },
        content: { type: 'string' },
        inline: { type: 'boolean' },
        truncated: { type: 'boolean' },
      },
      required: ['rel', 'size', 'binary', 'encoding', 'content'],
    },
  },
  required: ['project', 'skill', 'tree'],
}

/**
 * @param {{ operations: Record<string, Function> }} deps
 */
export function createSkillTools(deps) {
  const operations = asRecord(deps).operations
  if (operations === null || operations === undefined) return []
  if (typeof operations.agentList !== 'function' || typeof operations.agentWrite !== 'function') return []

  /** 可见性：开关 + 被管理项目（不抛）。 */
  async function when(context) {
    try {
      return (await operations.agentVisible(context)) === true
    } catch {
      return false
    }
  }

  async function executeList(rawArgs, exec) {
    return narrowProject(await operations.agentList(exec))
  }

  async function executeGet(rawArgs, exec) {
    const args = asRecord(rawArgs)
    const value = await operations.agentGet({ id: args.skill, rel: args.file }, exec)
    if (value === null || typeof value !== 'object') return value
    // host 的 output 是必填契约且 additionalProperties:false：只给声明的字段。
    if (value.file === null || value.file === undefined) delete value.file
    else {
      const file = asRecord(value.file)
      value.file = {
        rel: asString(file.rel),
        size: Number.isInteger(file.size) ? file.size : 0,
        binary: file.binary === true,
        encoding: asString(file.encoding) || (file.binary === true ? 'base64' : 'utf8'),
        content: asString(file.content),
        ...(file.inline === false ? { inline: false, truncated: true } : { inline: true, truncated: false }),
      }
    }
    return narrowProject(value)
  }

  async function executeWrite(rawArgs, exec) {
    const args = asRecord(rawArgs)
    return narrowProject(await operations.agentWrite({
      id: args.skill,
      rel: args.path,
      action: args.action,
      content: args.content,
      encoding: args.encoding,
      to: args.to,
      reason: args.reason,
      baseDigest: args.baseDigest,
    }, exec))
  }

  async function executeRecord(rawArgs, exec) {
    const args = asRecord(rawArgs)
    const skill = asString(args.skill).trim()
    if (skill === '') throw modelError('INVALID_INPUT', '缺少技能 id（skill）。')
    const title = asString(args.title).trim()
    if (title === '') throw modelError('INVALID_INPUT', '缺少一句话标题（title）。')
    // 先读技能摘要与现有文件（不存在则新建；摘要用于并发校验）。
    const got = await operations.agentGet({ id: skill }, exec)
    const baseDigest = asString(got !== null && typeof got === 'object' && got.skill !== null && typeof got.skill === 'object' ? got.skill.digest : '')
    let existing = ''
    try {
      const fileGot = await operations.agentGet({ id: skill, rel: PITFALLS_REL }, exec)
      existing = fileGot !== null && typeof fileGot === 'object' && fileGot.file !== null && typeof fileGot.file === 'object'
        ? asString(fileGot.file.content)
        : ''
    } catch (error) {
      const code = error !== null && typeof error === 'object' ? asString(error.code) : ''
      if (code !== 'SKILL_NOT_FOUND') throw error
    }
    const block = pitfallBlockOf({
      date: asString(args.date).trim() || today(),
      title,
      symptom: args.symptom,
      cause: args.cause,
      solution: args.solution,
      verify: args.verify,
      related: args.related,
    })
    const first = existing === ''
    const content = first
      ? '# 踩坑记录\n\n' + block
      : (existing.endsWith('\n') ? '\n' : '\n\n') + block
    return narrowProject(await operations.agentWrite({
      id: skill,
      rel: PITFALLS_REL,
      action: first ? 'write' : 'append',
      content,
      reason: '踩坑记录：' + title,
      baseDigest,
    }, exec))
  }

  const listDefinition = {
    name: SKILL_TOOL_NAMES.list,
    description: '列出当前项目**已链接**的技能（id / 名称 / 版本 / 内容摘要）。'
      + '只读；用于确认哪些技能可以被 vibe_skill_write 回写。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {},
      required: [],
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          project: {
            type: 'object',
            additionalProperties: false,
            properties: { path: { type: 'string' }, id: { type: 'string' }, name: { type: 'string' }, template: { type: 'string' } },
            required: ['path', 'id', 'name', 'template'],
          },
          skills: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              properties: { id: { type: 'string' }, name: { type: 'string' }, version: { type: 'string' }, digest: { type: 'string' } },
              required: ['id', 'name', 'version', 'digest'],
            },
          },
          note: { type: 'string' },
        },
        required: ['project', 'skills', 'note'],
      },
      render(args, value) {
        const items = Array.isArray(value.skills) ? value.skills : []
        const lines = items.length === 0
          ? ['当前项目没有已链接的技能。' + (asString(value.note) === '' ? '' : value.note)]
          : items.map((item) => '- ' + item.id + '（' + (item.version === '' ? '无版本' : item.version) + '）：' + item.name)
        return [{ type: 'text', text: lines.join('\n') }]
      },
    },
    async execute(rawArgs, exec) {
      return await executeList(rawArgs, exec)
    },
  }

  const getDefinition = {
    name: SKILL_TOOL_NAMES.get,
    description: '读当前项目里一个已链接技能的文件树；给出 `file` 时同时返回该文件内容（文本；二进制给 base64）。'
      + '用于写回前确认现状，避免重复记录。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        skill: { type: 'string', description: '技能 id（小写 kebab-case）。' },
        file: { type: 'string', description: '可选：技能目录内的相对路径，如 references/pitfalls.md。' },
      },
      required: ['skill'],
    },
    output: {
      schema: GET_OUTPUT_SCHEMA,
      render(args, value) {
        const lines = [
          '技能 `' + value.skill.id + '`（' + (value.skill.version === '' ? '无版本' : value.skill.version) + '）',
          '文件（' + String(Array.isArray(value.tree) ? value.tree.length : 0) + '）：',
        ]
        for (const entry of Array.isArray(value.tree) ? value.tree : []) {
          lines.push('- ' + entry.rel + (entry.type === 'dir' ? '/' : '') + (entry.binary ? '（二进制）' : ''))
        }
        if (value.file !== undefined && value.file !== null) {
          lines.push('', '文件 ' + value.file.rel + '：', asString(value.file.content))
        }
        return [{ type: 'text', text: lines.join('\n') }]
      },
    },
    async execute(rawArgs, exec) {
      return await executeGet(rawArgs, exec)
    },
  }

  const writeDefinition = {
    name: SKILL_TOOL_NAMES.write,
    description: '写当前项目里一个已链接技能目录内的任意文件：write / append / create / delete / rename。'
      + '文本用 utf8，二进制用 base64（encoding="base64"）。**必须写明 reason（至少 8 个字符）**：为什么改。'
      + '每次写入生成版本快照（原因 / 文件 / diff），用户可在技能页「版本」里恢复；'
      + '不能写技能目录之外，不能删除 / 重命名技能根或 SKILL.md。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        skill: { type: 'string', description: '技能 id（小写 kebab-case）。' },
        action: {
          type: 'string',
          enum: ['write', 'append', 'create', 'delete', 'rename'],
          description: 'write = 覆盖保存（不存在则新建）；append = 追加；create = 新建（已存在报错）；delete / rename 需要 path。',
        },
        path: { type: 'string', description: '技能目录内的相对路径（如 SKILL.md / references/pitfalls.md）。delete 时可为空 = 删除整个技能（不推荐）。' },
        content: { type: 'string', description: '写入内容（write / append / create）。' },
        encoding: { type: 'string', enum: ['utf8', 'base64'], description: '文本默认 utf8；二进制用 base64。' },
        to: { type: 'string', description: 'rename 的新路径。' },
        reason: { type: 'string', description: '必填：为什么改（至少 8 个字符）。只进版本清单，不写进技能正文。' },
        baseDigest: { type: 'string', description: '可选：技能目录摘要（来自 vibe_skill_get），用于并发校验；不符会 409。' },
      },
      required: ['skill', 'action', 'reason'],
    },
    output: {
      schema: WRITE_OUTPUT_SCHEMA,
      render(args, value) {
        return [{ type: 'text', text: renderWriteText(value) }]
      },
    },
    async execute(rawArgs, exec) {
      return await executeWrite(rawArgs, exec)
    },
  }

  const recordDefinition = {
    name: SKILL_TOOL_NAMES.record,
    description: '向已链接技能的 references/pitfalls.md 追加一条踩坑记录（不存在则创建）。'
      + '症状 / 原因 / 解决 / 验证 / 关联逐条写；这次写入同样生成版本快照，原因取「踩坑记录：<标题>」。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        skill: { type: 'string', description: '技能 id（小写 kebab-case）。' },
        title: { type: 'string', description: '一句话标题（如「软链接在 Windows 上创建失败」）。' },
        symptom: { type: 'string', description: '症状：看到什么现象 / 报错。' },
        cause: { type: 'string', description: '原因：根因是什么。' },
        solution: { type: 'string', description: '解决：怎么改的。' },
        verify: { type: 'string', description: '验证：怎么确认修好了。' },
        related: { type: 'string', description: '可选：关联项目 / 会话 / 错误码。' },
        date: { type: 'string', description: '可选：日期 YYYY-MM-DD，默认今天。' },
      },
      required: ['skill', 'title', 'symptom', 'cause', 'solution'],
    },
    output: {
      schema: WRITE_OUTPUT_SCHEMA,
      render(args, value) {
        return [{ type: 'text', text: renderWriteText(value) }]
      },
    },
    async execute(rawArgs, exec) {
      return await executeRecord(rawArgs, exec)
    },
  }

  return [
    { definition: listDefinition, options: { when } },
    { definition: getDefinition, options: { when } },
    { definition: writeDefinition, options: { when } },
    { definition: recordDefinition, options: { when } },
  ]
}
