/**
 * dsh-vibe-studio — remote 能力（client）：常量、路径与文案
 *
 * R-25（提案 0083）：桌面「手机访问」弹层——开关 / 局域网地址 / 配对码 / 设备列表 / 撤销。
 * 不占左栏座位，也不注册页面：从工作台页头点开一个弹层（D38 功能级工具的落法）。
 * 校验与状态判定都在 host（INV-1）；这里只放路径与呈现文案。
 */

/** 弹层 kind（组合根 `StudioPanel` 的状态机用它分派；与 tasks 的 OVERLAY_* 同一口径）。 */
const OVERLAY_REMOTE = 'remote'

/** 相对插件路由基址的 canonical 路径（与 host remote operation 一一对应）。 */
const REMOTE_PATHS = {
  status: '/remote',
  enable: '/remote/operations/enable',
  pairing: '/remote/operations/pairing',
  cancelPairing: '/remote/operations/pairing/cancel',
  revoke: '/remote/operations/revoke',
}

/** 弹层文案（视图不写第二份）。 */
const REMOTE_TEXT = {
  title: '手机访问',
  subtitle: '在同一个局域网里用 iPhone / iPad 只读查看工作台；不改 DSH 的绑定，也没有任何写入口。',
  switchOn: '已开启',
  switchOff: '已关闭',
  enable: '开启',
  disable: '关闭',
  enableHint: '开启后本机多监听一个局域网端口（默认 47800）；关闭即释放。',
  addressTitle: '在 App 里填这个地址',
  addressFallback: '没有找到局域网地址：确认本机已连 Wi-Fi / 有线网络。',
  noAddressHint: '只能在同一局域网访问；跨网段 / 公网不可用。',
  pairingTitle: '配对码',
  pairingIdle: '点「生成配对码」得到 6 位数字；120 秒内有效、最多试 5 次、用一次就作废。',
  pairingActive: '在 App 里输入这个码（只配对一次）：',
  pairingRemaining: '剩余 ',
  pairingExpired: '配对码已失效：重新生成。',
  pairingCancel: '取消配对码',
  pairingBusy: '正在生成…',
  devicesTitle: '已配对设备',
  devicesEmpty: '还没有设备。配对成功后这里会出现它，随时可以撤销。',
  deviceRevoked: '已撤销',
  revoke: '撤销',
  revokeConfirm: '撤销后这台设备立刻失效，需要重新配对。',
  revokeAll: '全部撤销',
  lastSeen: '最近在线',
  neverSeen: '还没连过',
  errorTitle: '网关没在监听',
  readOnly: '只读：App 里看不到任何写按钮，服务端也只放行白名单 GET。',
  refresh: '刷新',
}

/** 远程网关错误码 → 用户提示（R-54：词表随能力走，kernel 只留通用兜底）。 */
const REMOTE_ERROR_HINTS = {
  REMOTE_DISABLED: '先打开「手机访问」开关，再生成配对码。',
  REMOTE_UNAUTHORIZED: '这台设备的令牌无效或已被撤销：在 App 里删掉网关后重新配对。',
  REMOTE_FORBIDDEN: '来源不在局域网内：确认手机与电脑连的是同一个 Wi-Fi。',
  REMOTE_PATH_NOT_ALLOWED: '远程只提供只读接口；写操作请在桌面完成。',
  REMOTE_PAIR_INVALID: '配对码不对：核对桌面上的 6 位数字后重试。',
  REMOTE_PAIR_EXPIRED: '配对码过期或已用过：回桌面点「生成配对码」。',
  REMOTE_PAIR_ATTEMPTS: '尝试次数用尽：回桌面重新生成配对码。',
  REMOTE_RATE_LIMITED: '请求太频繁：等一分钟再试。',
  REMOTE_UPSTREAM_UNAVAILABLE: '网关连不上本机 DSH：确认 GUI 正在运行（或端口还没就绪，稍后再试）。',
  REMOTE_UPSTREAM_TIMEOUT: '本机 DSH 响应超时：稍后重试。',
  REMOTE_DEVICE_UNKNOWN: '设备不存在：列表已刷新，请重选。',
  REMOTE_PORT_BUSY: '端口被占用：换一个端口，或关掉占用它的程序。',
  REMOTE_STORE_UNAVAILABLE: '数据目录不可写：检查 DSH 主目录权限。',
}
registerErrorHints('remote', REMOTE_ERROR_HINTS)
