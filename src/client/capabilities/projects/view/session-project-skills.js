/**
 * dsh-vibe-studio — projects 能力 View：会话视图的技能弹窗（R-117 / 提案 0116，D104）
 *
 * 「中央库 ↔ 当前目录」的发放面：读 `GET /skills/project?path=` 的四态，按状态给动作；
 * 写面是 skills 能力的项目面（link / unlink / convert / migrate），四态与落点判定都在 host。
 *
 * 为什么是弹窗而不是独立页：这一页的主人公是「这个目录」，技能是它的一个可数集合；
 * 弹窗让用户在同一屏里看落点、看四态、点动作，还能随时退回待办（页面稿 Overlay「技能」）。
 * 行里只给名称 / id / 版本 / 状态 / 动作：链接目标（`readlink` 的 `../../..` 相对路径）不铺在行里，
 * 断链与否由状态徽标表达（v0.109.2，用户当轮收口：那一栏去掉）。
 *
 * 合成根注入的 `client` 缺一半（老宿主 / 能力被裁掉）时整段只说「技能库不可用」，不白屏（INV-3）。
 */
function SessionSkillsRow(props) {
  const row = props.row
  const meta = skillStateMetaOf(row.state)
  const actions = sessionSkillActionsOf(row.state)
  const busy = props.busy !== ''
  return h('li', { className: 'vibe-sp-skill', 'data-vibe-sp-skill': row.id, 'data-vibe-sp-skill-state': row.state },
    h('span', { className: 'vibe-sp-skill-mark', 'data-vibe-sp-skill-mark': '', 'aria-hidden': 'true' },
      h(Icon, { name: 'skill', size: 16 })),
    h('span', { className: 'vibe-sp-skill-main' },
      h('span', { className: 'vibe-sp-skill-name' },
        row.name,
        h('code', { className: 'vibe-sp-code' }, row.id),
        row.version === '' ? null : h('span', { className: 'vibe-sp-skill-version' }, 'v' + row.version),
      ),
    ),
    h(Badge, { tone: meta.tone }, meta.label),
    h('span', { className: 'vibe-sp-skill-actions' },
      actions.map((item) => {
        const confirmKey = 'sp:' + item.action + ':' + row.id
        const confirming = props.pendingKey === confirmKey
        return h('button', {
          key: item.action,
          type: 'button',
          className: buttonClass('secondary') + (item.action === 'link' ? ' vibe-sp-primary-ghost' : ''),
          disabled: props.disabled || busy,
          'data-vibe-sp-skill-action': item.action + ':' + row.id,
          onClick() {
            props.onAction(item.action, row, { confirmKey })
          },
        }, confirming ? '确认' + item.label : item.label)
      }),
    ),
  )
}

/** 迁移计划（`apply: false` 的返回）→ 一句话；有定制 / 断链时明确说要覆盖多少。 */
function sessionMigrationTextOf(plan) {
  const record = asRecord(plan) ?? {}
  const planned = typeof record.planned === 'number' ? record.planned : 0
  const needsForce = typeof record.needsForce === 'number' ? record.needsForce : 0
  const broken = Array.isArray(record.broken) ? record.broken.length : 0
  const importable = Array.isArray(record.importable) ? record.importable.length : 0
  const parts = ['可转链接 ' + String(planned) + ' 个']
  if (needsForce > 0) parts.push('有本项目定制 ' + String(needsForce) + ' 个（覆盖前先备份）')
  if (broken > 0) parts.push('断链 ' + String(broken) + ' 个')
  if (importable > 0) parts.push('需先从种子导入 ' + String(importable) + ' 个')
  return parts.join(' · ')
}

/**
 * 技能弹窗。
 *
 * props：`path`（当前会话工作目录）、`client`（组合根注入的 skills 客户端）、`onClose`。
 */
function SessionSkillsDialog(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const skills = useSessionSkills({ path: source.path, client: source.client })
  const view = skills.state.view
  const record = asRecord(view) ?? {}
  const rows = sessionSkillsRowsOf(view)
  const isEmpty = sessionSkillsLibraryEmptyOf(view)
  const error = skills.state.actionError
  const plan = skills.state.migration
  const busy = skills.state.busy
  const anyPending = busy !== ''

  const landing = h('div', { className: 'vibe-sp-landing', 'data-vibe-sp-landing': '' },
    h('span', { className: 'vibe-sp-chip vibe-sp-chip--muted', 'data-vibe-sp-managed': record.managed === true ? 'true' : 'false' },
      record.managed === true ? '被管理项目（模板落点）' : '任意目录（默认落点）'),
    h('code', { className: 'vibe-sp-code vibe-sp-landing-path', 'data-vibe-sp-skills-dir': '' },
      asString(record.skillsDir) === '' ? '（落点未知）' : asString(record.skillsDir)),
    h('span', { className: 'vibe-sp-chip vibe-sp-chip--muted' }, record.exists === true ? '目录已存在' : '目录还不存在（安装时创建）'),
  )

  let body
  if (skills.state.usable === false) {
    body = h(SessionProjectBlank, {
      kind: 'unusable',
      title: '技能库能力不可用',
      body: '这个部署没有装 skills 能力：重启该 profile 的 GUI 后再打开这一页。待办不受影响。',
    })
  } else if (skills.state.error !== null && skills.state.error !== undefined) {
    body = h(Fragment, null,
      h(ErrorBox, { error: skills.state.error, title: '读取这个目录的技能状态失败', fallback: '读取这个目录的技能状态失败。' }),
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        onClick() { skills.actions.refresh() },
      }, '重试'),
    )
  } else if (skills.state.loading && view === null) {
    body = h('p', { className: 'vibe-sp-hint', 'data-vibe-sp-skills-loading': '' }, '正在读取这个目录的技能…')
  } else if (view === null) {
    body = h('p', { className: 'vibe-sp-hint' }, '还没有读到技能状态：点右下角「刷新」。')
  } else if (isEmpty) {
    body = h(SessionProjectBlank, {
      kind: 'library-empty',
      title: '中央库里还没有技能',
      body: '这个弹窗按「中央库 ↔ 本目录」发放：库里没有技能，就没有可安装的东西。去技能页把插件内置技能导入中央库（一次），再回来安装即可。',
      actions: h(Fragment, null,
        h('button', {
          type: 'button',
          className: buttonClass('primary'),
          'data-vibe-sp-skills-library-open': '',
          onClick() { if (typeof source.onOpenSkillsPage === 'function') source.onOpenSkillsPage() },
        }, '去技能页导入'),
        h('button', {
          type: 'button',
          className: buttonClass('secondary'),
          onClick() { skills.actions.refresh() },
        }, '重新读取'),
      ),
    })
  } else {
    body = h(Fragment, null,
      h('ul', { className: 'vibe-sp-skills', 'data-vibe-sp-skills-list': '' },
        rows.map((row) => h(SessionSkillsRow, {
          key: row.id,
          row,
          busy: busy === 'refresh' ? '' : busy,
          disabled: anyPending,
          pendingKey: skills.state.pending === null ? '' : skills.state.pending.key,
          onAction: skills.actions.runSkillAction,
        })),
      ),
      skills.state.notice === '' ? null : h(NoticeBar, { tone: 'ok' }, skills.state.notice),
    )
  }

  return h(OverlayDialog, {
    kind: 'sp-skills',
    size: 'narrow',
    label: '技能（这个目录）',
    onClose: source.onClose,
  },
  h('div', { className: 'vibe-sp-dialog', 'data-vibe-sp-skills-dialog': '' },
    h('div', { className: 'vibe-sp-dialog-head' },
      h('h3', { className: 'vibe-sp-dialog-title' }, '技能 · 当前目录'),
      h(Badge, { tone: record.mode === 'link' ? 'ok' : 'muted' }, sessionSkillsModeTextOf(record.mode)),
      h('button', {
        type: 'button',
        className: buttonClass('secondary') + ' vibe-sp-ghost',
        'aria-label': '关闭',
        'data-vibe-sp-skills-close': '',
        onClick: source.onClose,
      }, '✕'),
    ),
    h('div', { className: 'vibe-sp-dialog-body' },
      landing,
      h('p', { className: 'vibe-sp-hint' },
        '链接 = 指向中央库（改一次，所有链接目录下次会话都看到）；副本 = 内容落在本目录、随仓库入库。',
        '落点从传入目录向上找 vibe-studio.json（最多 32 层，遇 git 根停）。'),
      body,
      error === null || error === undefined ? null : h(ErrorBox, { error, title: '更新技能失败', fallback: '更新这个目录的技能失败。' }),
      plan === null || plan === undefined
        ? null
        : h('div', { className: 'vibe-sp-plan', 'data-vibe-sp-migrate-plan': '' },
          h('p', { className: 'vibe-sp-hint' }, '迁移计划：' + sessionMigrationTextOf(plan)),
          h('div', { className: 'vibe-sp-plan-actions' },
            h('button', {
              type: 'button',
              className: buttonClass('primary'),
              'data-vibe-sp-migrate-apply': '',
              disabled: busy === 'migrate:apply',
              onClick() { skills.actions.applyMigration(false) },
            }, busy === 'migrate:apply' ? '转换中…' : '确认转换'),
            h('button', {
              type: 'button',
              className: buttonClass('secondary'),
              'data-vibe-sp-migrate-cancel': '',
              disabled: busy === 'migrate:apply',
              onClick() { skills.actions.clearMigration() },
            }, '取消'),
          ),
        ),
    ),
    h('div', { className: 'vibe-sp-dialog-foot' },
      h('button', {
        type: 'button',
        className: buttonClass('secondary') + ' vibe-sp-ghost',
        'data-vibe-sp-migrate': '',
        title: '把本目录的副本转成指向中央库的软链接（先计划、有定制需确认）',
        disabled: anyPending || view === null,
        onClick() { skills.actions.planMigration() },
      }, busy === 'migrate:plan' ? '生成计划…' : '批量转为链接'),
      h('span', { className: 'vibe-sp-spacer' }),
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        'data-vibe-sp-skills-refresh': '',
        disabled: anyPending,
        onClick() { skills.actions.refresh() },
      }, '刷新'),
      h('button', {
        type: 'button',
        className: buttonClass('primary'),
        'data-vibe-sp-skills-done': '',
        onClick: source.onClose,
      }, '完成'),
    ),
  ))
}
