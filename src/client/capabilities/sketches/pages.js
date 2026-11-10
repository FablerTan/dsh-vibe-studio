/**
 * dsh-vibe-studio — sketches 能力：页面注册（client）+ 能力元数据
 *
 * 一页：工作台面板的二级页「界面示意图」（D38 功能级落位）。页面壳自己处理
 * 「清单 ↔ 编辑 ↔ 预览」三种视图，本文件只做 page id → 渲染 的映射，不取数。
 * 能力 id 与 host 同名（sketches）；panel = 工作台，与 projects 并列出现在壳内导航。
 */
const SKETCHES_PAGES = [
  {
    id: PAGE_SKETCHES,
    render: (props) => h(SketchPanel, {
      editor: props.sketches,
      projectName: props.sketchesProjectName,
      onBack: props.onBackWorkspace,
    }),
  },
]

for (const page of SKETCHES_PAGES) registerPage(page)
registerCapability({
  id: SKETCHES_CAPABILITY_ID,
  label: SKETCHES_LABEL,
  order: 30,
  panel: PANEL_KEY,
  home: PAGE_SKETCHES,
  pages: [PAGE_SKETCHES],
})
