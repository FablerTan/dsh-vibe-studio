/**
 * dsh-vibe-studio — skills 能力 View：文件树 + 多文件编辑器（R-107 / 提案 0105）
 *
 * 只画：整目录文件树（含目录 / 二进制标记）、文本内联编辑、二进制上传 / 下载、新建文件 / 目录、
 * 重命名、删除。写动作全部经 ViewModel（`actions.*`），判定在 host（INV-1 / INV-5）。
 */

/** 新建技能的内联表单（id / 名称 / 说明）。 */
function SkillCreateInline(props) {
  const [id, setId] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const busy = props.busy !== ''
  return h('div', { className: 'vibe-skills-inline-form', 'data-vibe-skill-create-form': '' },
    h(Field, { field: 'skill-id', label: '技能 id', value: id, placeholder: '小写 kebab-case，如 demo-skill', onChange: setId }),
    h(Field, { field: 'skill-name', label: '名称', value: name, placeholder: '展示名（可空）', onChange: setName }),
    h(Field, { field: 'skill-desc', label: '说明', value: description, placeholder: '一句话说明（可空）', onChange: setDescription }),
    h('button', {
      type: 'button',
      className: buttonClass('primary'),
      disabled: busy || id.trim() === '',
      'data-vibe-skill-create-submit': '',
      onClick() {
        const created = props.onCreate({ id: id.trim(), name: name.trim(), description: description.trim() })
        if (created !== null) {
          setId('')
          setName('')
          setDescription('')
        }
      },
    }, busy ? '创建中…' : '创建'),
    h('button', { type: 'button', className: buttonClass('secondary'), disabled: busy, onClick: props.onCancel }, '取消'),
  )
}

/** 文本文件下载（data URL；探针环境没有 document 时静默跳过）。 */
function downloadSkillFile(content, rel) {
  if (typeof document === 'undefined' || document === null) return
  try {
    const base64 = asString(content)
    if (base64 === '') return
    const link = document.createElement('a')
    link.href = 'data:application/octet-stream;base64,' + base64
    link.download = skillRelLabelOf(rel)
    if (typeof link.click === 'function') link.click()
  } catch {
    /* 下载失败不影响页面 */
  }
}

/** 读上传文件为 base64（没有 FileReader 的环境返回空串）。 */
function readFileAsBase64(fileObject, onDone) {
  if (fileObject === null || fileObject === undefined) return
  if (typeof FileReader !== 'function') return
  try {
    const reader = new FileReader()
    reader.onload = () => {
      const text = asString(reader.result)
      const at = text.indexOf(',')
      onDone(at >= 0 ? text.slice(at + 1) : '')
    }
    reader.readAsDataURL(fileObject)
  } catch {
    /* 上传失败只影响本次动作 */
  }
}

/** 文件树一行（目录可折叠，文件可选中）。 */
function SkillFileRow(props) {
  const entry = props.entry
  const active = props.active
  const collapsed = props.collapsed
  const isDir = entry.type === 'dir'
  return h('button', {
    type: 'button',
    className: 'vibe-file-row',
    style: { paddingLeft: String(6 + entry.depth * 12) + 'px' },
    'data-vibe-file-row': entry.rel,
    'data-vibe-file-type': entry.type,
    'data-active': active ? 'true' : 'false',
    title: entry.rel + (entry.binary ? '（二进制）' : ''),
    onClick: () => props.onPick(entry),
  },
  h(isDir ? SkillFileChevron : 'span', isDir ? { collapsed } : { className: 'vibe-skill-file-spacer', 'aria-hidden': 'true' }),
  h(SkillFileIcon, { kind: skillFileIconKindOf(entry.rel, entry.type), collapsed }),
  h('span', { className: 'vibe-file-row-name' }, entry.name),
  entry.type === 'symlink' ? h('span', { className: 'vibe-file-row-size' }, '链接') : null,
  entry.type === 'file' && entry.size > 0 ? h('span', { className: 'vibe-file-row-size' }, bytesTextOf(entry.size)) : null,
  )
}

/** 文件面板：工具栏 + 树 + 编辑器。 */
function SkillFilesPanel(props) {
  const state = props.state
  const actions = props.actions
  const skill = props.skill
  const [newMode, setNewMode] = useState('')
  const [newRel, setNewRel] = useState('')
  const [renaming, setRenaming] = useState(false)
  const [renameTo, setRenameTo] = useState('')
  const [renamingSkill, setRenamingSkill] = useState(false)
  const [skillIdDraft, setSkillIdDraft] = useState('')
  const [pendingDelete, setPendingDelete] = useState('')
  const [collapsed, setCollapsed] = useState([])
  const busy = state.busy !== ''
  const fileData = state.file.data
  const tree = Array.isArray(skill.tree) ? skill.tree : []
  const visible = tree.filter((entry) => !collapsed.some((dir) => entry.rel.startsWith(dir + '/')))

  function pick(entry) {
    if (entry.type === 'dir') {
      setCollapsed((previous) => (previous.includes(entry.rel) ? previous.filter((item) => item !== entry.rel) : [...previous, entry.rel]))
      return
    }
    if (entry.type !== 'file') return
    setRenaming(false)
    setPendingDelete('')
    actions.openFile(entry.rel)
  }

  function submitNew() {
    const rel = newRel.trim()
    if (rel === '') return
    if (newMode === 'dir') actions.createDir(rel, state.note)
    else actions.createFile(rel, '', state.note)
    setNewRel('')
    setNewMode('')
  }

  return h('div', { className: 'vibe-skill-panel', 'data-vibe-skill-files': '' },
    h('div', { className: 'vibe-file-toolbar' },
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        disabled: !skill.editable || busy,
        'data-vibe-skill-new-file': '',
        onClick: () => { setNewMode('file'); setNewRel('') },
      }, '新建文件'),
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        disabled: !skill.editable || busy,
        'data-vibe-skill-new-dir': '',
        onClick: () => { setNewMode('dir'); setNewRel('') },
      }, '新建文件夹'),
      h('label', { className: 'vibe-btn vibe-btn--secondary', 'data-vibe-skill-upload': '', title: '上传二进制 / 文本文件（≤ 8 MB）' },
        '上传文件',
        h('input', {
          type: 'file',
          style: { display: 'none' },
          disabled: !skill.editable || busy,
          onChange(event) {
            const fileObject = event !== null && typeof event === 'object' && event.target !== null && typeof event.target === 'object'
              ? event.target.files?.[0]
              : undefined
            const rel = newRel.trim() === '' ? asString(fileObject?.name) : newRel.trim()
            if (fileObject === undefined || rel === '') return
            readFileAsBase64(fileObject, (base64) => {
              if (base64 === '') return
              actions.uploadFile(rel, base64, state.note)
            })
          },
        }),
      ),
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        disabled: !skill.editable || busy,
        title: '改技能目录名（id）：会清掉旧 id 的版本历史与模板归属条目',
        'data-vibe-skill-rename': '',
        onClick() {
          setRenamingSkill(true)
          setSkillIdDraft(skill.id)
        },
      }, '重命名技能'),
      h('span', { className: 'vibe-field-hint' }, skill.editable ? '改整个技能文件夹：正文 / 子文件 / 脚本 / 资源' : '种子只读：先「从种子导入」到中央库'),
    ),
    renamingSkill ? h('div', { className: 'vibe-skills-inline-form', 'data-vibe-skill-rename-form': '' },
      h(Field, {
        field: 'skill-rename-id',
        label: '新技能 id（小写 kebab-case）',
        value: skillIdDraft,
        placeholder: 'my-skill',
        onChange: setSkillIdDraft,
      }),
      h('button', {
        type: 'button',
        className: buttonClass('primary'),
        disabled: busy || skillIdDraft.trim() === '' || skillIdDraft.trim() === skill.id,
        'data-vibe-skill-rename-submit': '',
        onClick() {
          actions.renameSkill(skillIdDraft.trim())
          setRenamingSkill(false)
        },
      }, '确认重命名'),
      h('button', {
        type: 'button',
        className: buttonClass('secondary'),
        onClick() {
          setRenamingSkill(false)
          setSkillIdDraft('')
        },
      }, '取消'),
      h('span', { className: 'vibe-field-hint' }, '项目里的链接按 id 定位：改完要重新安装到相关项目。'),
    ) : null,
    newMode === '' ? null : h('div', { className: 'vibe-skills-inline-form', 'data-vibe-skill-new-form': newMode },
      h(Field, {
        field: 'skill-new-rel',
        label: newMode === 'dir' ? '新目录（相对技能目录）' : '新文件（相对技能目录）',
        value: newRel,
        placeholder: newMode === 'dir' ? 'references' : 'references/pitfalls.md',
        onChange: setNewRel,
      }),
      h('button', {
        type: 'button',
        className: buttonClass('primary'),
        disabled: busy || newRel.trim() === '',
        'data-vibe-skill-new-submit': '',
        onClick: submitNew,
      }, '创建'),
      h('button', { type: 'button', className: buttonClass('secondary'), onClick: () => { setNewMode(''); setNewRel('') } }, '取消'),
    ),
    h('div', { className: 'vibe-file-body' },
      h('div', { className: 'vibe-file-tree', 'data-vibe-file-tree': '' },
        visible.length === 0
          ? h('p', { className: 'vibe-field-hint' }, '技能目录是空的。')
          : visible.map((entry) => h(SkillFileRow, {
            key: entry.key,
            entry,
            active: fileData !== null && fileData.rel === entry.rel,
            collapsed: collapsed.includes(entry.rel),
            onPick: pick,
          })),
      ),
      h('div', { className: 'vibe-file-editor', 'data-vibe-file-editor': '' },
        state.file.loading ? h('p', { className: 'vibe-field-hint' }, '读取文件…') : null,
        state.file.error === null ? null : h(ErrorBox, { error: state.file.error, title: '读取文件失败', fallback: '读取文件失败。' }),
        fileData === null ? h('p', { className: 'vibe-field-hint' }, '从左侧选择一个文件；或新建 / 上传。') : (
          h(Fragment, null,
            h('div', { className: 'vibe-file-note' },
              h('span', { className: 'vibe-field-hint' }, fileData.rel + ' · ' + bytesTextOf(fileData.size) + (fileData.binary ? ' · 二进制' : '')),
            ),
            fileData.binary || !fileData.inline
              ? h('div', { className: 'vibe-file-note' },
                h('span', { className: 'vibe-field-hint' }, fileData.inline ? '二进制文件不给内联预览；可下载或上传替换。' : '文件较大，不内联预览；可下载或上传替换。'),
                h('button', {
                  type: 'button',
                  className: buttonClass('secondary'),
                  'data-vibe-file-download': '',
                  onClick: () => downloadSkillFile(fileData.content, fileData.rel),
                }, '下载'),
                h('label', { className: 'vibe-btn vibe-btn--secondary', 'data-vibe-file-replace': '' },
                  '上传替换',
                  h('input', {
                    type: 'file',
                    style: { display: 'none' },
                    disabled: busy || !skill.editable,
                    onChange(event) {
                      const fileObject = event !== null && typeof event === 'object' ? event.target?.files?.[0] : undefined
                      readFileAsBase64(fileObject, (base64) => {
                        if (base64 !== '') actions.uploadFile(fileData.rel, base64, state.note)
                      })
                    },
                  }),
                ),
              )
              : h(Fragment, null,
                h('textarea', {
                  className: 'vibe-skill-textarea',
                  'data-vibe-file-content': fileData.rel,
                  value: state.draft,
                  spellCheck: false,
                  onChange(event) {
                    actions.setDraft(eventValueOf(event))
                  },
                }),
                h('div', { className: 'vibe-file-note' },
                  h('input', {
                    className: 'vibe-input',
                    type: 'text',
                    'data-vibe-save-note': '',
                    placeholder: '保存说明（可选，进版本清单）',
                    value: state.note,
                    onChange(event) { actions.setNote(eventValueOf(event)) },
                  }),
                  h('button', {
                    type: 'button',
                    className: buttonClass('primary'),
                    disabled: busy || !skill.editable || state.draft === fileData.content,
                    'data-vibe-file-save': '',
                    onClick: () => actions.saveFile(state.draft, state.note),
                  }, busy ? '保存中…' : '保存'),
                  renaming
                    ? h(Fragment, null,
                      h('input', {
                        className: 'vibe-input',
                        type: 'text',
                        'data-vibe-rename-to': '',
                        placeholder: '新文件名 / 路径',
                        value: renameTo,
                        onChange(event) { setRenameTo(eventValueOf(event)) },
                      }),
                      h('button', {
                        type: 'button',
                        className: buttonClass('primary'),
                        disabled: busy || renameTo.trim() === '',
                        onClick() {
                          actions.renameEntry(fileData.rel, renameTo.trim(), state.note)
                          setRenaming(false)
                          setRenameTo('')
                        },
                      }, '确认重命名'),
                      h('button', { type: 'button', className: buttonClass('secondary'), onClick: () => setRenaming(false) }, '取消'),
                    )
                    : h('button', {
                      type: 'button',
                      className: buttonClass('secondary'),
                      disabled: busy || !skill.editable || fileData.rel === 'SKILL.md',
                      title: fileData.rel === 'SKILL.md' ? '`SKILL.md` 不能改名，只能改内容' : '重命名 / 移动',
                      'data-vibe-file-rename': '',
                      onClick() {
                        setRenaming(true)
                        setRenameTo(fileData.rel)
                      },
                    }, '重命名'),
                  h('button', {
                    type: 'button',
                    className: buttonClass('secondary'),
                    disabled: busy || !skill.editable || fileData.rel === 'SKILL.md',
                    title: fileData.rel === 'SKILL.md' ? '`SKILL.md` 不能删除，只能改内容' : '删除这个文件',
                    'data-vibe-file-delete': '',
                    onClick() {
                      if (pendingDelete !== fileData.rel) {
                        setPendingDelete(fileData.rel)
                        return
                      }
                      setPendingDelete('')
                      actions.deleteEntry(fileData.rel, state.note)
                    },
                  }, pendingDelete === fileData.rel ? '确认删除' : '删除'),
                ),
                renaming ? null : h('p', { className: 'vibe-field-hint' }, '保存会生成版本快照；误改可在「版本」里恢复。'),
              ),
          )
        ),
      ),
    ),
  )
}
