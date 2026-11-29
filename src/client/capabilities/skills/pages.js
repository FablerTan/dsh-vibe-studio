/**
 * dsh-vibe-studio — skills 能力：页面注册（client，R-107 / 提案 0105）
 *
 * 技能页挂在**现有工作台面板**下（`panel: PANEL_KEY`）：不新增左栏座位，
 * 壳内能力导航由 kernel 能力注册表自动出现「项目 / 技能」两个按钮（D38 功能级工具归属面板）。
 */

const SKILL_PAGES = [
  {
    id: SKILLS_PAGE,
    render: (props) => h(SkillsPage, { templates: props.templates }),
  },
]

for (const page of SKILL_PAGES) registerPage(page)

// 能力元数据：与 projects 同面板（工作台）；order 20 让「项目」排在前面。
registerCapability({
  id: SKILLS_CAPABILITY_ID,
  label: '技能',
  order: 20,
  panel: PANEL_KEY,
  home: SKILLS_PAGE,
  pages: [SKILLS_PAGE],
})
