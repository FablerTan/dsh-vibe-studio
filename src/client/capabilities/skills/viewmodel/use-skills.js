/**
 * dsh-vibe-studio — skills 能力：页面状态机（client ViewModel 层，R-107 / 提案 0105）
 *
 * 只做三件事：取数（经 skill-api）、持有草稿 / Tab / 选中项、把写动作的成功与失败翻成页面状态。
 * 判定都在 host（INV-1）；本层不拼 HTTP、不碰 DOM。
 *
 * 数据流：
 *  库列表 ──选中──▶ 详情（文件树 / 版本 / 项目 / 归属）──点文件──▶ 文件内容 + 草稿 ──保存──▶ 刷新详情
 *  写失败：保留草稿（不丢用户输入），只把错误与下一步提示显示出来（kernel errorHintOf）。
 */

/** 空库 / 空详情的兜底形状（视图不用判 null）。 */
const SKILLS_EMPTY_LIBRARY = { loading: true, error: null, skills: [] }
const SKILLS_EMPTY_DETAIL = { loading: false, error: null, data: null }
const SKILLS_EMPTY_FILE = { loading: false, error: null, data: null }
const SKILLS_EMPTY_VERSION = { loading: false, error: null, data: null }
const SKILLS_EMPTY_ANY_DIR = { path: '', loading: false, error: null, view: null, entry: null }

/**
 * 发放动作 → API 调用（项目行与「任意目录」行共用；R-110 起 path 可以是任意目录）。
 * @param {string} action link / copy / unlink / to-link / to-copy
 * @param {string} path 落点目录绝对路径
 * @param {string} id 技能 id
 * @param {boolean} force 转链接时覆盖本项目定制（先备份）
 */
function projectSkillRequestOf(action, path, id, force) {
  if (action === 'link') return skillApi.link({ path, id, mode: 'link' })
  if (action === 'copy') return skillApi.link({ path, id, mode: 'copy' })
  if (action === 'unlink') return skillApi.unlink({ path, id })
  if (action === 'to-link') return skillApi.convert({ path, id, to: 'link', force })
  if (action === 'to-copy') return skillApi.convert({ path, id, to: 'copy' })
  throw new Error('未知的发放动作：' + action)
}

/**
 * @param {{ isHidden?: () => boolean }} [options] isHidden：面板不可见时跳过轮询 / 自动重取（当前无轮询）
 */
function useSkills(options) {
  const settings = options === null || typeof options !== 'object' ? {} : options
  const [library, setLibrary] = useState(SKILLS_EMPTY_LIBRARY)
  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState(SKILLS_EMPTY_DETAIL)
  const [tab, setTabState] = useState(SKILLS_TAB_FILES)
  const [file, setFile] = useState(SKILLS_EMPTY_FILE)
  const [draft, setDraft] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState(null)
  const [versionDetail, setVersionDetail] = useState(SKILLS_EMPTY_VERSION)
  const [pending, setPending] = useState(null)
  const [anyDir, setAnyDir] = useState(SKILLS_EMPTY_ANY_DIR)
  const selectedRef = useRef('')
  selectedRef.current = selectedId

  /** 错误 → { message, hint }（hint 来自能力自述表）。 */
  function failureOf(error, fallback) {
    return {
      message: errorMessageOf(error, fallback),
      hint: errorHintOf(error),
      code: error !== null && typeof error === 'object' ? asString(error.code) : '',
    }
  }

  async function loadLibrary(preferredId) {
    setLibrary((previous) => ({ ...previous, loading: true, error: null }))
    try {
      const value = await skillApi.readLibrary()
      const record = asRecord(value) ?? {}
      const skills = (Array.isArray(record.skills) ? record.skills : []).map(normalizeSkill).filter((item) => item !== null)
      setLibrary({ loading: false, error: asString(record.catalogError) === '' ? null : { message: asString(record.catalogError), hint: 'catalog.json 坏了：删掉或修好它会重新按目录发现技能。' }, skills })
      const current = asString(preferredId) || selectedRef.current
      if (current !== '' && skills.some((skill) => skill.id === current)) return
      setSelectedId(skills.length === 0 ? '' : skills[0].id)
      if (skills.length === 0) {
        setDetail(SKILLS_EMPTY_DETAIL)
        setFile(SKILLS_EMPTY_FILE)
        setDraft('')
      }
    } catch (error) {
      setLibrary({ loading: false, error: failureOf(error, '读取技能库失败。'), skills: [] })
    }
  }

  async function loadDetail(id) {
    if (asString(id) === '') return
    setDetail((previous) => ({ ...previous, loading: true, error: null }))
    try {
      const value = await skillApi.readSkill(id)
      const skill = normalizeSkill(value)
      const record = asRecord(value) ?? {}
      setDetail({
        loading: false,
        error: null,
        data: skill === null ? null : {
          ...skill,
          tree: normalizeTree(record.tree),
          versions: (Array.isArray(record.versions) ? record.versions : []).map(normalizeVersion).filter((item) => item !== null),
          projects: (Array.isArray(record.projects) ? record.projects : []).map(normalizeUse).filter((item) => item !== null),
        },
      })
      // 选中的文件在写入后可能被删 / 改名：不在了就清空编辑器，避免对着不存在的文件保存。
      setFile((previous) => {
        const rel = previous?.data === null || previous?.data === undefined ? '' : previous.data.rel
        if (rel !== '' && !normalizeTree(record.tree).some((entry) => entry.type === 'file' && entry.rel === rel)) {
          setDraft('')
          return SKILLS_EMPTY_FILE
        }
        return previous
      })
    } catch (error) {
      setDetail({ loading: false, error: failureOf(error, '读取技能详情失败。'), data: null })
    }
  }

  async function loadFile(id, rel) {
    if (asString(id) === '' || asString(rel) === '') return
    setFile({ loading: true, error: null, data: null })
    try {
      const value = await skillApi.readFile(id, rel)
      const content = normalizeFileContent(value)
      setFile({ loading: false, error: null, data: content })
      setDraft(content === null || content.binary || !content.inline ? '' : content.content)
    } catch (error) {
      setFile({ loading: false, error: failureOf(error, '读取文件失败。'), data: null })
      setDraft('')
    }
  }

  /** 写动作的统一收尾：成功刷新库 / 详情 /（可选）当前文件；失败保留草稿。 */
  async function afterWrite(id, message, options) {
    const settingsLocal = options === null || typeof options !== 'object' ? {} : options
    setNotice(message)
    await loadLibrary(id)
    await loadDetail(id)
    const rel = asString(settingsLocal.rel)
    if (rel !== '' && settingsLocal.reloadFile !== false) await loadFile(id, rel)
  }

  async function runAction(key, work, successText, options) {
    if (busy !== '') return
    setBusy(key)
    setActionError(null)
    setNotice('')
    setPending(null)
    try {
      const result = await work()
      const id = asString(options?.id) || selectedRef.current
      await afterWrite(id, successText, options)
      return result
    } catch (error) {
      setActionError(failureOf(error, '操作失败。'))
      return null
    } finally {
      setBusy('')
    }
  }

  useEffect(() => {
    if (settings?.isHidden?.() === true) return
    void loadLibrary()
  }, [])

  useEffect(() => {
    if (selectedId === '') return
    void loadDetail(selectedId)
    setTabState(SKILLS_TAB_FILES)
    setFile(SKILLS_EMPTY_FILE)
    setDraft('')
    setVersionDetail(SKILLS_EMPTY_VERSION)
    setActionError(null)
    // 换技能后旧的「任意目录」结果属于上一个技能：清掉，路径还在就重查。
    setAnyDir((previous) => ({ ...previous, view: null, entry: null, error: null }))
    if (asString(anyDir.path) !== '') void queryAnyDir(anyDir.path)
  }, [selectedId])

  function selectSkill(id) {
    const next = asString(id)
    if (next === selectedId) return
    setSelectedId(next)
  }

  function setTab(next) {
    setTabState(next === SKILLS_TAB_PROJECTS || next === SKILLS_TAB_ASSIGN || next === SKILLS_TAB_VERSIONS ? next : SKILLS_TAB_FILES)
    setActionError(null)
    setPending(null)
  }

  function openFile(rel) {
    const id = selectedRef.current
    if (id === '') return
    void loadFile(id, rel)
  }

  function refresh() {
    void loadLibrary(selectedRef.current)
    void loadDetail(selectedRef.current)
  }

  async function createSkill(input) {
    const record = asRecord(input) ?? {}
    const id = asString(record.id).trim()
    const result = await runAction('create', () => skillApi.create({
      id: asString(record.id).trim(),
      name: asString(record.name).trim(),
      description: asString(record.description).trim(),
      templates: Array.isArray(record.templates) ? record.templates : [],
      reason: asString(record.reason).trim(),
    }), '已新建技能。', { id })
    if (result !== null && id !== '') setSelectedId(id)
    return result
  }

  async function importSeed(id) {
    const result = await runAction('import', () => skillApi.importSeed({ id }), '已从种子导入到中央库（现在可编辑）。', { id })
    if (result !== null && asString(id) !== '') setSelectedId(asString(id))
    return result
  }

  async function saveFile(content, reason) {
    const current = detail.data
    if (current === null || file.data === null) return null
    return await runAction('save', () => skillApi.save({
      id: current.id,
      rel: file.data.rel,
      content,
      encoding: 'utf8',
      baseDigest: current.digest,
      reason,
    }), '已保存 ' + file.data.rel + '（生成新版本）。', { id: current.id, rel: file.data.rel })
  }

  async function createFile(rel, content, reason) {
    const current = detail.data
    if (current === null) return null
    return await runAction('create-file', () => skillApi.save({
      id: current.id,
      rel,
      content,
      encoding: 'utf8',
      createOnly: true,
      baseDigest: current.digest,
      reason,
    }), '已新建文件 ' + rel + '。', { id: current.id, rel })
  }

  async function uploadFile(rel, base64, reason) {
    const current = detail.data
    if (current === null) return null
    return await runAction('upload', () => skillApi.save({
      id: current.id,
      rel,
      content: base64,
      encoding: 'base64',
      baseDigest: current.digest,
      reason,
    }), '已上传 ' + rel + '。', { id: current.id, rel })
  }

  async function createDir(rel, reason) {
    const current = detail.data
    if (current === null) return null
    return await runAction('mkdir', () => skillApi.mkdir({
      id: current.id,
      rel,
      baseDigest: current.digest,
      reason,
    }), '已新建目录 ' + rel + '。', { id: current.id })
  }

  async function renameEntry(from, to, reason) {
    const current = detail.data
    if (current === null) return null
    return await runAction('rename', () => skillApi.rename({
      id: current.id,
      from,
      to,
      baseDigest: current.digest,
      reason,
    }), '已重命名 ' + (from === '' ? current.id : from) + ' → ' + to + '。', { id: current.id, reloadFile: false })
  }

  async function deleteEntry(rel, reason) {
    const current = detail.data
    if (current === null) return null
    return await runAction('delete', () => skillApi.remove({
      id: current.id,
      rel,
      baseDigest: current.digest,
      reason,
    }), rel === '' ? '已删除技能。' : '已删除 ' + rel + '。', { id: current.id, reloadFile: false })
  }

  async function deleteSkill() {
    const current = detail.data
    if (current === null) return null
    const result = await runAction('delete-skill', () => skillApi.remove({
      id: current.id,
      rel: '',
      baseDigest: current.digest,
      reason: '用户在技能页删除技能（含版本历史）',
    }), '已删除技能 ' + current.id + '。', { id: current.id, reloadFile: false })
    if (result !== null) setSelectedId('')
    return result
  }

  /** 重命名技能目录（id）：host 会清掉旧 id 的版本历史与 catalog 条目（`from: ''`）。 */
  async function renameSkill(nextId) {
    const current = detail.data
    if (current === null) return null
    const target = asString(nextId).trim()
    if (target === '' || target === current.id) return null
    const result = await runAction('rename-skill', () => skillApi.rename({
      id: current.id,
      from: '',
      to: target,
      baseDigest: current.digest,
      reason: '用户在技能页重命名技能目录（旧 id 的版本历史一并清掉）',
    }), '已重命名技能 ' + current.id + ' → ' + target + '（记得同步项目里的技能引用）。', { id: current.id, reloadFile: false })
    if (result !== null) setSelectedId(target)
    return result
  }

  async function assignTemplates(templates) {
    const current = detail.data
    if (current === null) return null
    return await runAction('assign', () => skillApi.assign({ id: current.id, templates }), '已更新模板归属。', { id: current.id })
  }

  async function openVersion(version) {
    const current = detail.data
    if (current === null) return
    setVersionDetail({ loading: true, error: null, data: null })
    setPending(null)
    try {
      const value = await skillApi.readVersion(current.id, version)
      setVersionDetail({ loading: false, error: null, data: normalizeVersionDetail(value) })
    } catch (error) {
      setVersionDetail({ loading: false, error: failureOf(error, '读取版本差异失败。'), data: null })
    }
  }

  async function restoreVersion(version) {
    const current = detail.data
    if (current === null) return null
    const result = await runAction('restore', () => skillApi.restore({
      id: current.id,
      version,
      baseDigest: current.digest,
      reason: '用户在技能页恢复到版本 ' + version,
    }), '已恢复到 ' + version + '（恢复本身也生成新版本）。', { id: current.id, reloadFile: false })
    if (result !== null) {
      setVersionDetail(SKILLS_EMPTY_VERSION)
      setFile(SKILLS_EMPTY_FILE)
      setDraft('')
    }
    return result
  }

  async function projectAction(action, project, options) {
    const current = detail.data
    if (current === null) return null
    const record = asRecord(project) ?? {}
    const path = asString(record.path)
    const key = asString(action) + ':' + path
    const settingsLocal = options === null || typeof options !== 'object' ? {} : options
    const confirmKey = asString(settingsLocal.confirmKey)
    if (confirmKey !== '' && (pending === null || pending.key !== confirmKey)) {
      setPending({ key: confirmKey, action, path })
      return null
    }
    setPending(null)
    return await runAction(
      key,
      () => projectSkillRequestOf(action, path, current.id, settingsLocal.force === true),
      '已更新项目里的技能（' + asString(record.name || path) + '）。',
      { id: current.id, reloadFile: false },
    )
  }

  /**
   * 「任意目录」查询（R-110 / 提案 0108）：拿这个技能在给定目录里的四态。
   * 目录里没有这个技能时按 missing 给行（页面直接给「安装为链接 / 副本」）。
   */
  async function queryAnyDir(path) {
    const target = asString(path).trim()
    const current = detail.data
    if (target === '' || current === null) return null
    setAnyDir({ path: target, loading: true, error: null, view: null, entry: null })
    try {
      const value = await skillApi.readProject(target)
      const view = normalizeProjectView(value)
      const found = view === null ? null : view.entries.find((entry) => entry.id === current.id)
      const entry = found !== undefined && found !== null
        ? found
        : (view === null ? null : {
          path: view.path,
          id: current.id,
          name: view.name === '' ? view.path : view.name,
          template: view.template,
          state: 'missing',
          version: '',
          linkTarget: '',
        })
      const next = { path: target, loading: false, error: null, view, entry }
      setAnyDir(next)
      return next
    } catch (error) {
      const next = { path: target, loading: false, error: failureOf(error, '读取这个目录的技能状态失败。'), view: null, entry: null }
      setAnyDir(next)
      return next
    }
  }

  /** 任意目录里的发放动作：与项目行同一组动作，成功后重查该目录（项目列表也会刷新）。 */
  async function anyDirAction(action, options) {
    const current = detail.data
    const path = asString(anyDir.path)
    if (current === null || path === '') return null
    const settingsLocal = options === null || typeof options !== 'object' ? {} : options
    const key = 'any:' + asString(action) + ':' + path
    const confirmKey = asString(settingsLocal.confirmKey)
    if (confirmKey !== '' && (pending === null || pending.key !== confirmKey)) {
      setPending({ key: confirmKey, action, path })
      return null
    }
    setPending(null)
    const result = await runAction(
      key,
      () => projectSkillRequestOf(action, path, current.id, settingsLocal.force === true),
      '已更新 ' + path + ' 里的技能（' + current.id + '）。',
      { id: current.id, reloadFile: false },
    )
    if (result !== null) await queryAnyDir(path)
    return result
  }

  return {
    state: { library, selectedId, detail, tab, file, draft, note, busy, notice, error: actionError, versionDetail, pending, anyDir },
    actions: {
      refresh,
      selectSkill,
      setTab,
      openFile,
      setDraft,
      setNote,
      createSkill,
      importSeed,
      saveFile,
      createFile,
      uploadFile,
      createDir,
      renameEntry,
      renameSkill,
      deleteEntry,
      deleteSkill,
      assignTemplates,
      openVersion,
      restoreVersion,
      projectAction,
      queryAnyDir,
      anyDirAction,
      clearNotice: () => setNotice(''),
      clearError: () => setActionError(null),
      clearPending: () => setPending(null),
    },
  }
}
