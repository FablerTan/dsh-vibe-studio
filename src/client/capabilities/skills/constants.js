/**
 * dsh-vibe-studio — skills 能力：页面 id、路由与错误提示（client，R-107 / 提案 0105）
 *
 * client 只调 canonical 路径（<base>/skills/...），不读写文件、不重算技能语义（INV-2）。
 * 错误提示表随能力走（R-54）：kernel 只留网络 / 信封 / job 这类通用码。
 */

/** 能力 id（与 host 能力 id 同名）。 */
const SKILLS_CAPABILITY_ID = 'skills'

/** 工作台面板（与 projects 同壳；壳内导航「项目 / 技能」由 kernel 能力注册表生成）。 */
const SKILLS_PAGE = 'skills'

/** 页面内 Tab。 */
const SKILLS_TAB_FILES = 'files'
const SKILLS_TAB_PROJECTS = 'projects'
const SKILLS_TAB_ASSIGN = 'assign'
const SKILLS_TAB_VERSIONS = 'versions'

/** canonical 路由（相对 ROUTE_BASE）。 */
const SKILLS_PATHS = {
  list: '/skills',
  item: '/skills/item',
  file: '/skills/file',
  version: '/skills/version',
  project: '/skills/project',
  catalog: '/skills/catalog',
  create: '/skills/operations/create',
  importSeed: '/skills/operations/import',
  save: '/skills/operations/save',
  mkdir: '/skills/operations/mkdir',
  rename: '/skills/operations/rename',
  remove: '/skills/operations/delete',
  assign: '/skills/operations/assign',
  restore: '/skills/operations/restore',
  link: '/skills/operations/link',
  unlink: '/skills/operations/unlink',
  convert: '/skills/operations/convert',
  // R-117 / 提案 0116：存量副本批量转为链接（先计划、apply 才真正写）
  migrate: '/skills/operations/migrate',
}

/** 「错误码 → 用户提示」表（含 host 技能侧码 + 通用输入码的补充）。 */
const SKILLS_ERROR_HINTS = {
  SKILL_NOT_FOUND: '技能或文件不存在：刷新后重试；如果刚改名，请从左侧重新选择。',
  SKILL_EXISTS: '同名技能 / 文件 / 目录已存在：换一个名字，或直接打开它编辑。',
  SKILL_STALE: '技能在读取后被改过：刷新详情再操作，避免覆盖别人的改动。',
  SKILL_INVALID: '技能 id 或内容不合法：id 用小写 kebab-case；文件内容按 UTF-8 或二进制上传。',
  SKILL_PATH_INVALID: '路径不合法：只允许技能目录内的相对路径（不能 .. / 绝对路径 / 符号链接）。',
  SKILL_DELETE_PROTECTED: '`SKILL.md` 与包含它的目录不能删除或改名；要改内容请直接编辑保存。',
  SKILL_FILE_TOO_LARGE: '单个文件超过上限（8 MB）：拆小，或改用「从种子导入」的资产。',
  SKILL_TOO_LARGE: '这个技能目录超过上限（64 MB）：先清理不用的二进制资源。',
  SKILL_WRITE_FAILED: '写技能失败（已回滚）：检查用户资源根权限后重试。',
  SKILL_VERSION_NOT_FOUND: '版本不存在或清单损坏：刷新版本列表后重试。',
  SKILL_PROJECT_NOT_FOUND: '这个目录不是被管理的项目：确认它有合法的 vibe-studio.json。',
  SKILL_TARGET_NOT_FOUND: '这个目录不能当技能落点：确认路径存在且是目录；可改用项目页或「任意目录」区块的绝对路径。',
  SKILL_DIR_INVALID: '模板没有声明可用的技能落点：检查模板的 skills.dir。',
  SKILL_LOCAL_CHANGED: '项目副本与中央库内容不同（可能被本项目改过）：确认覆盖前会先备份副本。',
  SKILL_NOT_LINKED: '这个技能在项目里是副本（copy），不是链接：先在「项目」页把它转为链接。',
  SKILL_REASON_REQUIRED: '写技能必须写明原因（至少 8 个字符），格式在 /operations 的 reason 字段。',
  SKILL_AGENT_DISABLED: 'agent 回写技能已关闭：在插件设置里开启 agentSkillWrite。',
  SKILL_NOT_IN_PROJECT: '当前会话不在被管理项目里，无法定位技能。',
  SKILL_SYMLINK_UNSUPPORTED: '这个文件系统 / 账号不支持符号链接：迁移已中止，技能继续按副本使用（副本模式照常可用）。',
}
registerErrorHints('skills', SKILLS_ERROR_HINTS)

/** 技能四态展示（与 host project-links 同一词表）。 */
const SKILL_PROJECT_STATE_META = {
  linked: { label: '链接', tone: 'ok' },
  copy: { label: '副本', tone: 'muted' },
  missing: { label: '未安装', tone: 'muted' },
  broken: { label: '断链', tone: 'warn' },
}

/** 技能来源展示。 */
const SKILL_SOURCE_META = {
  user: { label: '中央库', tone: 'ok' },
  seed: { label: '种子', tone: 'muted' },
}

/** 操作者展示。 */
const SKILL_OPERATOR_META = {
  user: '用户',
  agent: 'agent',
}
