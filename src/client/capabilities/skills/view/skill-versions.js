/**
 * dsh-vibe-studio — skills 能力 View：版本列表 / 差异 / 恢复（R-107 / 提案 0105）
 *
 * 只画：每次写入的时间 / 操作者 / 原因 / 文件变化；点开看与父版本的文本差异；恢复到旧版本
 * （恢复本身也生成新版本；agent 没有恢复入口，恢复只在这里）。
 */

/** 单版本差异块。 */
function SkillDiffBlock(props) {
  const file = props.file
  if (file.binary) {
    return h('div', { className: 'vibe-diff', 'data-vibe-diff': file.rel },
      h('div', { className: 'vibe-version-meta' }, file.rel + ' · 二进制（' + skillActionTextOf(file.status) + '）'),
    )
  }
  return h('div', { className: 'vibe-diff', 'data-vibe-diff': file.rel },
    h('div', { className: 'vibe-version-meta' }, file.rel + ' · +' + String(file.added) + ' / -' + String(file.removed)),
    (Array.isArray(file.lines) ? file.lines : []).map((line, index) => h('div', {
      key: 'line-' + String(index),
      className: 'vibe-diff-line',
      'data-op': line.op,
    }, line.op + ' ' + line.text)),
    file.truncated ? h('div', { className: 'vibe-version-meta' }, '差异过长，已截断。') : null,
  )
}

/** 版本面板。 */
function SkillVersionsPanel(props) {
  const state = props.state
  const actions = props.actions
  const skill = props.skill
  const [pendingRestore, setPendingRestore] = useState('')
  const versions = Array.isArray(skill.versions) ? skill.versions : []
  const detail = state.versionDetail.data
  const busy = state.busy !== ''
  return h('div', { className: 'vibe-skill-panel', 'data-vibe-skill-versions': '' },
    h('div', { className: 'vibe-file-toolbar' },
      h('span', { className: 'vibe-field-hint' },
        '共 ' + String(versions.length) + ' 个版本 · 占用 ' + bytesTextOf(skill.versionBytes) + '（每技能上限 50 MB，超出淘汰最旧）'),
    ),
    h('div', { className: 'vibe-file-body' },
      h('div', { className: 'vibe-version-list', 'data-vibe-version-list': '' },
        versions.length === 0
          ? h('p', { className: 'vibe-field-hint' }, '还没有版本：第一次写入后会生成快照。')
          : versions.map((version) => h('button', {
            key: version.version,
            type: 'button',
            className: 'vibe-version-row',
            'data-vibe-version': version.version,
            'data-active': detail !== null && detail.version === version.version ? 'true' : 'false',
            onClick: () => actions.openVersion(version.version),
          },
          h('div', { className: 'vibe-version-main' },
            h('span', { className: 'vibe-version-reason' }, version.reason === '' ? '（未写原因）' : version.reason),
            h('span', { className: 'vibe-version-meta' },
              skillActionTextOf(version.action) + ' · ' + skillOperatorTextOf(version.operator) + ' · ' + timeTextOf(version.createdAt)),
            h('span', { className: 'vibe-version-meta' },
              skillChangeTextOf(version.counts) + (version.restoredFrom === '' ? '' : ' · 恢复自 ' + version.restoredFrom)),
          ),
          h(Badge, { tone: version.operator === 'agent' ? 'warn' : 'muted' }, skillOperatorTextOf(version.operator)),
          )),
      ),
      h('div', { className: 'vibe-version-detail', 'data-vibe-version-detail': '' },
        state.versionDetail.loading ? h('p', { className: 'vibe-field-hint' }, '读取版本…') : null,
        state.versionDetail.error === null ? null : h(ErrorBox, { error: state.versionDetail.error, title: '读取版本失败', fallback: '读取版本失败。' }),
        detail === null ? h('p', { className: 'vibe-field-hint' }, '点左侧一个版本看原因与差异。') : h(Fragment, null,
          h('div', { className: 'vibe-version-reason', 'data-vibe-version-reason': '' }, detail.manifest === null ? '' : detail.manifest.reason),
          h('div', { className: 'vibe-version-meta' },
            detail.version + ' · ' + (detail.manifest === null ? '' : skillActionTextOf(detail.manifest.action))
              + ' · ' + (detail.manifest === null ? '' : skillOperatorTextOf(detail.manifest.operator))
              + ' · ' + (detail.manifest === null ? '' : timeTextOf(detail.manifest.createdAt))),
          detail.manifest !== null && detail.manifest.restoredFrom !== ''
            ? h('div', { className: 'vibe-version-meta' }, '这个版本是恢复自 ' + detail.manifest.restoredFrom + ' 的结果。')
            : null,
          h('div', { className: 'vibe-file-toolbar' },
            h('button', {
              type: 'button',
              className: buttonClass('secondary'),
              disabled: busy || !skill.editable,
              'data-vibe-version-restore': '',
              onClick() {
                if (pendingRestore !== detail.version) {
                  setPendingRestore(detail.version)
                  return
                }
                setPendingRestore('')
                actions.restoreVersion(detail.version)
              },
            }, pendingRestore === detail.version ? '确认恢复（会生成新版本）' : '恢复到这个版本'),
            pendingRestore === detail.version
              ? h('button', { type: 'button', className: buttonClass('secondary'), onClick: () => setPendingRestore('') }, '取消')
              : null,
          ),
          detail.diff.length === 0
            ? h('p', { className: 'vibe-field-hint' }, '这个版本没有文件变化（例如只新建了空目录）。')
            : detail.diff.map((file) => h(SkillDiffBlock, { key: file.rel, file })),
        ),
      ),
    ),
  )
}
