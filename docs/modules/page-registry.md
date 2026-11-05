# page-registry（client 页面注册表）

> 台账条目：`page-registry` · 入口 `src/client/kernel/pages.js` · 约束 [INV-3](../mainline.md) / D24
> 本文件只写**怎么用与坑**；规则以 [structure.md](../structure.md) §3 与源码为准。

## 什么时候用它

要新增 / 改**页面 id、切页、页面渲染映射**，或排查"某个子页点不进去 / 白屏"时。
"页面"是面板内的子页（home / create / adopt / workspace / settings / 任务页），**不是**左栏座位——
座位归组合根（`client-composition-root`）。

## 用法

- 页面 = `{ id, render(props) }` 注册进 kernel 页面表；`id` 在各能力的 `constants.js` 里定义。
- 切页由**组合根**注入给视图（当前是设置按钮 `onClick` 与各页动作），页面本身不自己管路由。
- 两页共用同一份数据时，**切页不要重复请求**——把 detail 留在组合根 / ViewModel（v0.19.1 起工作台与设置页这么做）。

## 三条红线

1. **页面不取数**：`render` 只拿 props 画；取数在 ViewModel / Model（INV-7 的同构约束）。
2. **未注册页面必须降级**：查不到就渲染空态，不白屏、不抛错（INV-3）。
3. **页面 id 改名前先 grep**：`constants.js` + 探针断言都会引用它（v0.19.2 就发生过 `workspace-diff` → `settings` 的改名）。

## 常见坑

- 新增页面后忘了在探针里断言 → 切页坏了没人知道。新增/改名页面**必须**同步 client 探针的对应节。
- 把页面状态塞进左栏座位 → 座位是宿主的，页面切换不该产生新座位（D29 的反面）。
