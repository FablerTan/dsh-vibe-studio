/**
 * dsh-vibe-studio — sketches 能力：页面注册（client）+ 能力元数据
 *
 * 一页：独立左栏入口「UI/UX」的唯一页面（v0.37.0 / R-51 / 提案 0046）。页面壳自己处理
 * 「清单 ↔ 编辑 ↔ 预览」三种视图，本文件只做 page id → 渲染 的映射，不取数。
 * 能力 id 与 host 同名（sketches）；panel = 示意图面板（v0.37.0 起由 D38 功能级升模式级）。
 */
const SKETCHES_PAGES = [
  {
    id: PAGE_SKETCHES,
    render: (props) => h(SketchPanel, {
      editor: props.sketches,
      projectName: props.sketchesProjectName,
      projectPath: props.projectPath,
      projects: props.projects,
      onSelectProject: props.onSelectProject,
      onRefreshProjects: props.onRefreshProjects,
    }),
  },
]

for (const page of SKETCHES_PAGES) registerPage(page)
registerCapability({
  id: SKETCHES_CAPABILITY_ID,
  label: SKETCHES_LABEL,
  order: 30,
  panel: SKETCHES_PANEL_KEY,
  home: PAGE_SKETCHES,
  pages: [PAGE_SKETCHES],
})
