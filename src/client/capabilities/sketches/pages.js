/**
 * dsh-vibe-studio — sketches 能力：页面注册（client）+ 能力元数据（R-59 / 提案 0055）
 *
 * 一页：独立左栏入口「UI/UX」的唯一页面（v0.37.0 / R-51 / 提案 0046；v0.44.0 起数据形态换成
 * HTML 页面 + 旁注）。页面壳自己处理「清单 ↔ 单页」两态，本文件只做 page id → 渲染 的映射，不取数。
 * 能力 id 与 host 同名（sketches）；panel = 示意图面板（D38 模式级）。
 */
const SKETCHES_PAGES = [
  {
    id: PAGE_SKETCHES,
    render: (props) => h(UiPanel, {
      ui: props.sketchesUi,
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
