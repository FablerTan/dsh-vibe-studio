/**
 * dsh-vibe-studio — skills 能力 View：技能页（R-107 / 提案 0105）
 *
 * 工作台壳内的一页（不新增左栏座位）：左侧技能清单（中央库 + 种子），右侧详情四页签
 * 文件 / 项目 / 归属 / 版本。只画；取数与写动作在 use-skills（ViewModel）。
 */

/** 左侧技能清单。 */
function SkillList(props) {
  const library = props.library
  const skills = Array.isArray(library.skills) ? library.skills : []
  if (library.loading && skills.length === 0) {
    return h('div', { className: 'vibe-skill-list' }, h('p', { className: 'vibe-field-hint' }, '读取技能库…'))
  }
  if (skills.length === 0) {
    return h('div', { className: 'vibe-skill-list', 'data-vibe-skill-list-empty': '' },
      h('p', { className: 'vibe-field-hint' }, '中央库还是空的。从种子导入一个技能，或「新建技能」写第一个。'),
    )
  }
  return h('div', { className: 'vibe-skill-list', 'data-vibe-skill-list': '' },
    skills.map((skill) => {
      const meta = skillSourceMetaOf(skill.source)
      return h('button', {
        key: skill.id,
        type: 'button',
        className: 'vibe-skill-item',
        'data-vibe-skill-id': skill.id,
        'data-active': skill.id === props.selectedId ? 'true' : 'false',
        onClick() { props.onSelect(skill.id) },
      },
      h('span', { className: 'vibe-skill-item-top' },
        h('span', { className: 'vibe-skill-item-name' }, skill.name),
        h(Badge, { tone: meta.tone }, meta.label),
      ),
      h('span', { className: 'vibe-skill-item-meta' },
        skill.id + (skill.version === '' ? '' : ' · v' + skill.version) + ' · ' + String(skill.fileCount) + ' 文件'),
      h('span', { className: 'vibe-skill-item-meta' },
        skill.updatedAt === '' ? '' : '更新 ' + timeTextOf(skill.updatedAt)),
      )
    }),
  )
}

/** 详情头（名称 / 说明 / 来源 / 动作）。 */
function SkillDetailHead(props) {
  const skill = props.skill
  const meta = skillSourceMetaOf(skill.source)
  const [pendingDelete, setPendingDelete] = useState(false)
  return h('div', null,
    h('div', { className: 'vibe-skill-title-row' },
      h('h2', { className: 'vibe-skills-title', 'data-vibe-skill-title': skill.id }, skill.name),
      h(Badge, { tone: meta.tone }, meta.label),
      skill.version === '' ? null : h(Badge, { tone: 'muted' }, 'v' + skill.version),
      skill.editable ? null : h(Badge, { tone: 'warn', title: '种子只读：导入到中央库后才能编辑' }, '只读'),
      h('div', { className: 'vibe-skills-head-actions' },
        skill.editable
          ? h(Fragment, null,
            h('button', {
              type: 'button',
              className: buttonClass('secondary'),
              disabled: props.busy,
              'data-vibe-skill-delete': '',
              onClick() {
                if (!pendingDelete) {
                  setPendingDelete(true)
                  return
                }
                setPendingDelete(false)
                props.onDelete()
              },
            }, pendingDelete ? '确认删除（含全部版本）' : '删除技能'),
            pendingDelete ? h('button', { type: 'button', className: buttonClass('secondary'), onClick: () => setPendingDelete(false) }, '取消') : null,
          )
          : h('button', {
            type: 'button',
            className: buttonClass('primary'),
            disabled: props.busy,
            'data-vibe-skill-import': '',
            onClick: props.onImport,
          }, '从种子导入'),
      ),
    ),
    h('p', { className: 'vibe-skill-desc' }, skill.description === '' ? '（没有说明）' : skill.description),
    h('p', { className: 'vibe-skill-desc' },
      'id ' + skill.id + ' · ' + String(skill.fileCount) + ' 文件 · ' + bytesTextOf(skill.bytes)
        + ' · 版本 ' + String(skill.versionCount) + ' 个（' + bytesTextOf(skill.versionBytes) + '）'),
  )
}

/** Tab 条。 */
function SkillTabs(props) {
  const skill = props.skill
  const tabs = [
    { id: SKILLS_TAB_FILES, label: '文件' },
    { id: SKILLS_TAB_PROJECTS, label: '项目（' + String((skill.projects ?? []).length) + '）' },
    { id: SKILLS_TAB_ASSIGN, label: '归属' },
    { id: SKILLS_TAB_VERSIONS, label: '版本（' + String(skill.versionCount) + '）' },
  ]
  return h('nav', { className: 'vibe-tabs', 'aria-label': '技能详情', 'data-vibe-skill-tabs': '' },
    tabs.map((tab) => h('button', {
      key: tab.id,
      type: 'button',
      className: 'vibe-tab',
      'data-vibe-skill-tab': tab.id,
      'data-active': props.tab === tab.id ? 'true' : 'false',
      onClick() { props.onTab(tab.id) },
    }, tab.label)),
  )
}

/**
 * 技能页（注册为工作台壳内一页）。
 * props.templates：工作台读面里的模板清单（归属页用；缺省为空）。
 */
function SkillsPage(props) {
  const skills = useSkills()
  const state = skills.state
  const actions = skills.actions
  const [creating, setCreating] = useState(false)
  const detail = state.detail.data
  const templates = Array.isArray(props?.templates) ? props.templates : []
  const selectedSeed = detail !== null && detail.source === 'seed'

  return h('div', { className: 'vibe-skills', 'data-vibe-skills-page': '' },
    h('header', { className: 'vibe-skills-head' },
      h('h1', { className: 'vibe-skills-title' }, '技能库'),
      h('p', { className: 'vibe-skills-sub' },
        '中央库整目录管理（正文 / 子文件 / 脚本 / 资源 / 子目录）；项目通过软链接使用，agent 可回写但必须写明原因。'),
      h('div', { className: 'vibe-skills-head-actions' },
        h('button', {
          type: 'button',
          className: buttonClass('secondary'),
          disabled: state.busy !== '',
          'data-vibe-skills-refresh': '',
          onClick: actions.refresh,
        }, '刷新'),
        h('button', {
          type: 'button',
          className: buttonClass('primary'),
          'data-vibe-skills-new': '',
          onClick() { setCreating(!creating) },
        }, creating ? '取消新建' : '新建技能'),
      ),
    ),
    state.library.error === null ? null : h(ErrorBox, { error: state.library.error, title: '读取技能库失败', fallback: '读取技能库失败。' }),
    state.notice === '' ? null : h(NoticeBar, { tone: 'ok' }, state.notice),
    state.error === null ? null : h(ErrorBox, { error: state.error, title: '技能操作失败', fallback: '技能操作失败。' }),
    creating
      ? h(SkillCreateInline, {
        busy: state.busy,
        onCreate: (input) => actions.createSkill(input),
        onCancel: () => setCreating(false),
      })
      : null,
    h('div', { className: 'vibe-skills-body' },
      h(SkillList, {
        library: state.library,
        selectedId: state.selectedId,
        onSelect: actions.selectSkill,
      }),
      h('section', { className: 'vibe-skills-detail', 'data-vibe-skill-detail': state.selectedId },
        state.detail.loading ? h('p', { className: 'vibe-field-hint' }, '读取技能详情…') : null,
        state.detail.error === null ? null : h(ErrorBox, { error: state.detail.error, title: '读取技能失败', fallback: '读取技能失败。' }),
        detail === null
          ? h('p', { className: 'vibe-field-hint' }, '从左侧选择一个技能；中央库为空时先导入种子或新建。')
          : h(Fragment, null,
            h(SkillDetailHead, {
              skill: detail,
              busy: state.busy !== '',
              onDelete: actions.deleteSkill,
              onImport: () => actions.importSeed(detail.id),
            }),
            h(SkillTabs, { skill: detail, tab: state.tab, onTab: actions.setTab }),
            state.tab === SKILLS_TAB_FILES
              ? h(SkillFilesPanel, { state, actions, skill: detail })
              : null,
            state.tab === SKILLS_TAB_PROJECTS
              ? h(SkillProjectsPanel, { state, actions, skill: detail })
              : null,
            state.tab === SKILLS_TAB_ASSIGN
              ? h(SkillAssignPanel, { state, actions, skill: detail, templates })
              : null,
            state.tab === SKILLS_TAB_VERSIONS
              ? h(SkillVersionsPanel, { state, actions, skill: detail })
              : null,
            selectedSeed
              ? h('p', { className: 'vibe-field-hint', 'data-vibe-skill-seed-hint': '' },
                '这是插件种子（只读）。点「从种子导入」在中央库存一份可编辑副本；删除中央库副本即恢复种子。')
              : null,
          ),
      ),
    ),
  )
}
