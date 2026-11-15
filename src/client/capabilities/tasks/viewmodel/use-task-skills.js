/**
 * dsh-vibe-studio — tasks 能力 ViewModel：任务正文可引用的项目技能（v0.66.0 / R-79）
 *
 * 任务正文里的 `/` 检索要列「这个任务所属项目的技能」。数据源是 host 的只读路由
 * `GET /tasks/skills?project=<绝对路径>`（组合根把 projects 的 `projectSkills` 注入 tasks，
 * 与 sketches 的技能清单同源，不在这边重算模板 / 安装落点）。
 *
 * 降级口径（INV-3）：
 *  - 没关联项目 → 不发请求，`skills: []` + 一句「先关联项目」；
 *  - 换项目时保留上一次的 `projectPath`，渲染层按当前草稿项目决定要不要显示旧候选（避免串项目）；
 *  - 请求失败 / host 读面不可用 → 空清单 + `error`，只让检索菜单给空态，不影响任务正文与保存。
 */
function useTaskSkills(input) {
  const settings = input !== null && typeof input === 'object' ? input : {}
  const projectPath = asString(settings.projectPath).trim()
  const fetchImpl = settings.fetchImpl
  const [state, setState] = useState({ projectPath: '', skills: [], error: '' })

  useEffect(() => {
    if (projectPath === '') {
      setState({ projectPath: '', skills: [], error: '' })
      return undefined
    }
    let alive = true
    // 先清旧项目的候选：慢网下不把上一个项目的技能列到新项目里。
    setState({ projectPath, skills: [], error: '' })
    fetchTaskSkills({ projectPath, fetchImpl })
      .then((value) => {
        if (!alive) return
        setState({ projectPath, skills: value.skills, error: value.skillsError })
      })
      .catch((error) => {
        if (!alive) return
        setState({ projectPath, skills: [], error: errorMessageOf(error, '读取项目技能失败。') })
      })
    return () => {
      alive = false
    }
  }, [projectPath, fetchImpl])

  // 只在「读回来的就是当前项目」时给候选；切换项目的在途窗口里先给空。
  const ready = state.projectPath === projectPath
  return {
    projectPath,
    skills: ready ? state.skills : [],
    error: projectPath === '' ? '先给任务关联项目，才能在正文里检索技能。' : (ready ? state.error : '正在读取项目技能…'),
  }
}
