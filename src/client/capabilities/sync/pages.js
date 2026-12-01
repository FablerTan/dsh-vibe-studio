/**
 * dsh-vibe-studio — sync 能力：页面注册（client，R-115 / 提案 0114）
 *
 * 同步页挂在**现有工作台面板**下（`panel: PANEL_KEY`）：不新增左栏座位，
 * 壳内能力导航由 kernel 能力注册表自动出现「项目 / 技能 / 同步」（D38 功能级工具归属面板）。
 */

const SYNC_PAGES = [
  {
    id: SYNC_PAGE,
    render: () => h(SyncPage, null),
  },
]

for (const page of SYNC_PAGES) registerPage(page)

// 能力元数据：与 projects / skills 同面板；order 30 让「同步」排在「技能」之后。
registerCapability({
  id: SYNC_CAPABILITY_ID,
  label: '同步',
  order: 30,
  panel: PANEL_KEY,
  home: SYNC_PAGE,
  pages: [SYNC_PAGE],
})
