/**
 * dsh-vibe-studio — sync 能力：页面 id、路由与错误提示（client，R-115 / 提案 0114）
 *
 * client 只调 canonical 路径（`<base>/sync/...`），不读写文件、不重算同步语义（INV-2）。
 * 错误提示表随能力走（R-54）：kernel 只留网络 / 信封 / job 这类通用码。
 */

/** 能力 id（与 host 能力 id 同名）。 */
const SYNC_CAPABILITY_ID = 'sync'

/** 壳内页面 id（与 projects / skills 同壳，不新增左栏座位）。 */
const SYNC_PAGE = 'sync'

/** canonical 路由（相对 ROUTE_BASE）。 */
const SYNC_PATHS = {
  state: '/sync',
  plan: '/sync/plan',
  remote: '/sync/operations/remote',
  remoteClear: '/sync/operations/remote/clear',
  connect: '/sync/operations/connect',
  apply: '/sync/operations/apply',
  jobs: '/sync/jobs',
  cancel: '/sync/jobs/cancel',
}

/** 执行中轮询 job 的间隔（毫秒）。 */
const SYNC_POLL_INTERVAL_MS = 700

/** 轮询连续失败多少次才判任务状态读取失败（偶发一次不打断）。 */
const SYNC_POLL_MAX_FAILURES = 3

/** client 侧日志行数上限（防止长同步把内存撑大）。 */
const SYNC_LOG_MAX_LINES = 300

/** 差异分组顺序：冲突先看，删除最后（最危险）。 */
const SYNC_GROUP_ORDER = ['conflicts', 'push', 'pull', 'removeRemote', 'removeLocal']

/** 分组展示口径。 */
const SYNC_GROUP_META = {
  conflicts: { label: '冲突', hint: '两边都改过：逐项选一侧，不选完不能执行' },
  push: { label: '待推送', hint: '本机新改、远端未动：写入远端，本机文件不动' },
  pull: { label: '待拉取', hint: '远端新改、本机未动：写入本机，先整树快照' },
  removeRemote: { label: '远端删除', hint: '本机已删、远端未动：默认不勾选' },
  removeLocal: { label: '本地删除', hint: '远端已删、本机未动：默认不勾选，删前先快照' },
}

/** 冲突原因展示。 */
const SYNC_CONFLICT_REASON = {
  'both-changed': '两边都改过',
  'no-baseline': '还没有同步基线，无法判断谁更新',
  'delete-vs-modify': '一边删除、一边修改',
}

/** job 终态（与 host 状态机一致）。 */
const SYNC_JOB_TERMINAL = { done: true, failed: true, cancelled: true }

/** 「错误码 → 用户提示」表。 */
const SYNC_ERROR_HINTS = {
  SYNC_DISABLED: '同步关闭中：在左栏「插件」页打开 dsh-vibe-studio 的 syncEnabled，保存后立即可用。',
  SYNC_REMOTE_NOT_CONFIGURED: '还没配远端：先点页头的「设置」填 WebDAV 集合地址、用户名与应用密码。',
  SYNC_REMOTE_UNREACHABLE: '连不上 NAS：确认它在线、WebDAV 服务已启用、端口与地址一致。',
  SYNC_AUTH_FAILED: '认证被拒：检查用户名与应用密码，并确认该目录对账号可读写。',
  SYNC_REMOTE_MISSING: '远端集合不存在：首次推送会尝试创建；NAS 共享根通常建不了，先在 NAS 上建好目录，或把地址改成已存在共享下的子目录。',
  SYNC_REMOTE_UNSUPPORTED: '这个 WebDAV 服务缺少同步需要的方法（PROPFIND / PUT / MKCOL）：换服务或换目录。',
  SYNC_REMOTE_STATUS: '远端返回异常：看日志里的状态码，必要时先「测试连接」。',
  SYNC_STALE: '差异在你确认之后变了：点「重新读取差异」再选一次。',
  SYNC_CONFLICT: '还有冲突没选一侧：每项选「用本地」或「用远端」后才能执行。',
  SYNC_PATH_INVALID: '路径不合法：远端返回了集合之外的地址，已中止（检查集合地址是否指错）。',
  SYNC_FILE_TOO_LARGE: '单个文件超过 16 MB：先清理大文件再同步。',
  SYNC_TOO_LARGE: '内容根超过 256 MB：先清理旧版本快照或大文件。',
  SYNC_LOCAL_ERROR: '读本机内容根失败：检查权限与 assetsRoot 配置。',
  SYNC_WRITE_FAILED: '写本机失败：检查内容根权限；本地快照仍可在 backups 目录里找回。',
  SYNC_INVALID: '请求参数不合法：刷新页面后重试。',
}
registerErrorHints('sync', SYNC_ERROR_HINTS)
