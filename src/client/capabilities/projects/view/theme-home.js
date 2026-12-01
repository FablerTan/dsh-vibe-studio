/**
 * dsh-vibe-studio — client View：projects 样式块 · 工作台主页与拖动态（R-70 / R-85）
 *
 * 跨项目待办 / 运行中会话 / 全部项目（稿子 vibe-studio-workbench.html 的 1280 页宽）、
 * 项目行拖到待办块的投放区与拖动中的行（稿子 vibe-studio-workbench--task-drag.html）、减少动效。
 */
const PROJECTS_HOME_STYLES = `
/* ---------- 工作台主页（R-70 / 提案 0066）：跨项目待办 + 运行中会话 + 全部项目 ---------- */
/* 稿子 .vibe-studio/sketch/vibe-studio-workbench.html 的设计宽度是 1280（标注 a-4）：
   只放宽工作台这一页，其他 .vibe-page 仍是 960，别把设置页 / 任务页一起拉宽。
   v0.62.1：这一页同时是**尺寸容器**。宿主把插件页放进宽度可调的面板里，而 @media 量的是
   整个窗口——面板被拖窄时窗口没变，原来永远不会走到「堆叠」那一步，左栏被压到几十像素、
   待办行折成两行（用户截图）。container-type 让下面的 @container 按**页面自身宽度**判断。 */
.vibe-page.vibe-wb { max-width: 1280px; container-type: inline-size; }
.vibe-wb-main {
  display: grid;
  /* v0.62.1：待办列 400 → 440（用户「稍微加宽待办的模块长度」）。440 只在放得下两栏时生效：
     容器 ≤ 900 会走下面的堆叠，那时待办吃满一列，比 440 更宽。 */
  grid-template-columns: minmax(0, 1fr) 440px;
  grid-template-areas: "rail todos";
  align-items: start;
  gap: 24px;
  margin-top: 16px;
}
.vibe-wb-col--todos { grid-area: todos; min-width: 0; }
.vibe-wb-col--rail { grid-area: rail; display: flex; flex-direction: column; gap: 24px; min-width: 0; }
@media (max-width: 1023px) {
  .vibe-wb-main { grid-template-columns: minmax(0, 1fr); grid-template-areas: "todos" "rail"; }
}
/* v0.62.1：面板窄于 900 → 待办在上（吃满一列）、正在运行 / 全部项目在下。
   两栏在 900 以下时左栏只剩几十像素（截图里左栏被裁就是这个），堆叠后两栏都是完整宽度。 */
@container (max-width: 900px) {
  .vibe-wb-main { grid-template-columns: minmax(0, 1fr); grid-template-areas: "todos" "rail"; }
}
.vibe-wb-block { min-width: 0; }
.vibe-wb-block-head { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
.vibe-wb-block-actions { margin-left: auto; display: flex; align-items: center; gap: 8px; }
.vibe-wb-count {
  color: var(--dsw-alias-label-caption, #8b8f96);
  font-size: 11px;
  line-height: 16px;
}
.vibe-wb-group { margin-top: 12px; }
.vibe-wb-group-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 4px;
  color: var(--dsw-alias-label-caption, #8b8f96);
  font-size: 11px;
  line-height: 16px;
  font-weight: 500;
}
.vibe-wb-rows {
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-md, 12px);
  background: var(--dsw-alias-bg-layer-2, #202124);
  overflow: hidden;
}
.vibe-wb-rows > li + li { border-top: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f); }
.vibe-wb-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 12px;
  /* 行内文字（尤其 .vibe-wb-row-title）不写 font-size，靠继承正文档 13/20。
     页根带 .vibe-root 才有这个基数；这里再钉一遍，宿主换了外层字号也不会把行标题放大（a-4）。 */
  font-size: 13px;
  line-height: 20px;
}
.vibe-wb-row--button {
  width: 100%;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.16s ease;
}
@media (hover: hover) {
  .vibe-wb-row--button:hover { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); }
}
.vibe-wb-row--button:active { background: var(--dsw-alias-interactive-bg-active, #ffffff24); }
.vibe-wb-row--button:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, #7aaaff);
  outline-offset: -2px;
}
/* v0.58.0（R-74 / 提案 0070）：待办行的标题区本身就是「打开任务详情」的按钮。
   行容器不再给左右内边距，改由按钮吃满（点行即开详情）；快动作按钮与它并列、不嵌套。
   v0.62.1（用户反馈「每一个待办都只显示一行，不要第二行」）：这一行**钉死一行**——
   标题（过长省略）/ 项目名 / 快动作按钮三项并排。原来 .vibe-wb-row（flex-wrap: wrap）
   和 .vibe-wb-row-main（也是 wrap）两层都会折行，400px 待办列里按钮和项目名各折一行，
   于是同一个列表里能同时看到「标题+项目名 / 按钮」和「标题 / 项目名+按钮」两种折法。 */
.vibe-wb-row--todo { padding-left: 0; padding-right: 8px; gap: 8px; flex-wrap: nowrap; }
/* 快动作按钮不参与收缩（不换行、不压字），宽度不够时让标题与项目名去省略。 */
.vibe-wb-row--todo > .vibe-btn { flex: 0 0 auto; white-space: nowrap; }
.vibe-wb-row-main {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  flex: 1 1 auto;
  flex-wrap: nowrap;
  gap: 8px;
  min-width: 0;
  padding: 8px 12px;
  border: 0;
  border-radius: var(--dsw-radius-md, 12px);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.16s ease;
}
@media (hover: hover) {
  .vibe-wb-row-main:hover { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); }
}
.vibe-wb-row-main:active { background: var(--dsw-alias-interactive-bg-active, #ffffff24); }
.vibe-wb-row-main:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, #7aaaff);
  outline-offset: -2px;
}
.vibe-wb-row--quiet { color: var(--dsw-alias-label-secondary, #b6bcc5); }
.vibe-wb-row-title {
  flex: 1 1 160px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* v0.62.1：项目名也允许被压缩 + 省略号——它和标题同处一行，空间不够时先由这两段文字让位，
   快动作按钮保持完整（窄左栏里的会话 / 项目行同样受益：名字不再顶出容器）。 */
.vibe-wb-row-project {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--dsw-alias-label-caption, #8b8f96);
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
}
.vibe-wb-row-time {
  color: var(--dsw-alias-label-caption, #8b8f96);
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
}
.vibe-wb-row-path {
  flex: 1 1 100%;
  color: var(--dsw-alias-label-caption, #8b8f96);
  font-size: 11px;
  line-height: 16px;
  overflow-wrap: anywhere;
}
.vibe-wb-go {
  margin-left: auto;
  color: var(--dsw-alias-label-secondary, #b6bcc5);
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
}
@media (hover: hover) {
  .vibe-wb-row--button:hover .vibe-wb-go { color: var(--dsw-alias-label-primary, #f1f2f4); }
}
/* v0.67.0（R-80 / 提案 0076）：行首状态点沿用 DSH 官方会话列表语义——
   ongoing 是旋转环（label-tertiary），warning / done / error / idle 是实心点；
   颜色只消费宿主令牌并带 fallback，不写死主题色（D22 / INV-4）。 */
.vibe-wb-state {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 14px;
  height: 14px;
  color: var(--dsw-alias-label-tertiary, #8b8f96);
}
.vibe-wb-state[data-state='warning'] { color: var(--dsw-alias-state-warn-primary, #f5b83d); }
.vibe-wb-state[data-state='done'] { color: var(--dsw-alias-state-success-primary, #4ed17e); }
.vibe-wb-state[data-state='error'] { color: var(--dsw-alias-state-error-primary, #f06a6a); }
.vibe-wb-state[data-state='idle'] { color: var(--dsw-alias-state-idle-primary, #8b8f96); }
.vibe-wb-state-core {
  display: block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
/* 运行中不用实心点，跟官方一样是一圈「呼吸」的旋转环。 */
.vibe-wb-state[data-state='ongoing'] .vibe-wb-state-core {
  width: 10px;
  height: 10px;
  background: transparent;
  border: 1.5px solid currentColor;
  border-right-color: transparent;
  animation: vibe-wb-state-spin 1.5s linear infinite;
}
@keyframes vibe-wb-state-spin { to { transform: rotate(360deg); } }
/* 时间线进度条：与官方 timeline 的 Progress 同款分段（done 绿 / active 蓝 / pending 底色 / blocked 斜纹），
   夹在会话名与项目名之间；没有时间线时 DOM 里根本没有这个元素（R-80）。 */
.vibe-wb-progress {
  display: flex;
  flex: 0 1 clamp(56px, 22%, 112px);
  min-width: 56px;
  height: 6px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-1, #17181a);
  overflow: hidden;
  isolation: isolate;
}
.vibe-wb-progress > span {
  display: block;
  flex: none;
  height: 100%;
  transition: width 320ms cubic-bezier(0.2, 0.8, 0.2, 1);
}
.vibe-wb-progress > [data-part='done'] { background: var(--dsw-alias-state-success-primary, #4ed17e); }
.vibe-wb-progress > [data-part='active'] {
  background: var(--dsw-alias-state-business-primary, var(--dsw-alias-link, #7aaaff));
}
.vibe-wb-progress > [data-part='pending'] { background: var(--dsw-alias-bg-base, #121316); }
.vibe-wb-progress > [data-part='blocked'] {
  background: repeating-linear-gradient(
    135deg,
    color-mix(in srgb, var(--dsw-alias-label-secondary, #b6bcc5) 22%, var(--dsw-alias-bg-base, #121316)) 0 3px,
    var(--dsw-alias-bg-base, #121316) 3px 6px
  );
}
.vibe-wb-progress-fill { background: var(--dsw-alias-link, #7aaaff); }
.vibe-wb-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  color: var(--dsw-alias-label-caption, #8b8f96);
}
.vibe-wb-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  height: 36px;
  margin-top: 12px;
  padding: 0 12px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-secondary, #b6bcc5);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease;
}
@media (hover: hover) {
  .vibe-wb-toggle:hover { background: var(--dsw-alias-interactive-bg-hover, #ffffff14); color: var(--dsw-alias-label-primary, #f1f2f4); }
}
.vibe-wb-toggle:active { background: var(--dsw-alias-interactive-bg-active, #ffffff24); }
.vibe-wb-toggle:focus-visible {
  outline: 2px solid var(--dsw-focus-ring-color, #7aaaff);
  outline-offset: 2px;
}
.vibe-wb-toggle-hint { display: inline-flex; align-items: center; gap: 4px; color: var(--dsw-alias-label-caption, #8b8f96); font-size: 11px; }
/* ---------- 拖动态（R-85 / 提案 0081，稿子 vibe-studio-workbench--task-drag.html） ----------
   ① 拖动中的项目行：整行变淡 + 虚线内框 + grabbing（行高不变，列表不抖）；
   ② 待办块在拖动期间换成居中投放区（A1「替换」）：板内容整块不渲染，投放区在流内用 min-height 撑住，
      松手取消后板原样回来。指针进入待办区 → 虚线变实线 + 底色加深。
   颜色全走宿主令牌（D22），底色用带透明度的 currentColor 近似稿子的 #ffffff05 / #7aaaff14。 */
.vibe-wb-row--project[data-dragging='true'] {
  opacity: 0.55;
  box-shadow: inset 0 0 0 1px var(--dsw-alias-link, #7aaaff);
  cursor: grabbing;
}
/* 拖动中徽标：只是提示「这一行正在被拖」，不改行高（.vibe-badge 自带 18px 高度）。 */
.vibe-wb-drag-badge {
  background: color-mix(in srgb, var(--dsw-alias-link, #7aaaff) 22%, transparent);
  color: var(--dsw-alias-link, #7aaaff);
}
.vibe-wb-dropzone {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 360px;
  margin-top: 12px;
  padding: 24px;
  border: 1px dashed var(--dsw-alias-link, #7aaaff);
  border-radius: var(--dsw-radius-l, 12px);
  background: color-mix(in srgb, var(--dsw-alias-link, #7aaaff) 6%, transparent);
  color: var(--dsw-alias-link, #7aaaff);
  text-align: center;
  transition: background 160ms ease, border-color 160ms ease;
}
.vibe-wb-dropzone[data-vibe-wb-dropzone='over'] {
  border-style: solid;
  background: color-mix(in srgb, var(--dsw-alias-link, #7aaaff) 14%, transparent);
}
.vibe-wb-dropzone-illustration { width: 96px; height: 72px; }
.vibe-wb-dropzone-title {
  margin: 0;
  color: var(--dsw-alias-label-primary, #f1f2f4);
  font-size: 15px;
  line-height: 22px;
  font-weight: 500;
}
.vibe-wb-dropzone-desc {
  margin: 0;
  color: var(--dsw-alias-label-secondary, #b6bcc5);
  font-size: 13px;
  line-height: 20px;
}
.vibe-wb-dropzone-project { color: var(--dsw-alias-label-primary, #f1f2f4); font-weight: 500; }
.vibe-wb-dropzone-hint {
  margin: 4px 0 0;
  color: var(--dsw-alias-label-caption, #8b8f96);
  font-size: 11px;
  line-height: 16px;
}
.vibe-wb-field { display: grid; gap: 4px; margin-top: 12px; }
.vibe-wb-textarea {
  height: auto;
  min-height: 96px;
  padding: 8px;
  resize: vertical;
  font: inherit;
}
.vibe-wb-dialog-foot { display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; }

/* 弹层壳（新建 / 项目详情 / 设置 / 功能图共用；状态页稿见 .vibe-studio/sketch/） */
.vibe-overlay {
  position: fixed;
  inset: 0;
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}
.vibe-overlay-scrim { position: absolute; inset: 0; background: #000000a6; }
.vibe-overlay-card {
  position: relative;
  width: 880px;
  max-width: 100%;
  max-height: 100%;
  overflow: auto;
  padding: 16px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: var(--dsw-radius-xl, 20px);
  background: var(--dsw-alias-settings-card-fill, #2c2c2e);
  color: var(--dsw-alias-label-primary, #f1f2f4);
  box-shadow: 0 24px 64px #00000080;
}
.vibe-overlay-card--narrow { width: 560px; }
.vibe-overlay-card--page { width: 960px; }
/* v0.55.0（R-71 / 提案 0067）：看板档——定宽定高，卡片自己当纵向 flex 容器，
   内容区（.vibe-root）吃满剩余高度；抽屉的绝对定位基准也是这张卡片。 */
.vibe-overlay-card--board {
  display: flex;
  flex-direction: column;
  width: min(1280px, 100%);
  height: min(86vh, 100%);
  max-height: 100%;
  overflow: hidden;
}
/* v0.58.0（R-74 / 提案 0070）：单条任务详情档——高度定死，内容区（.vibe-root）当唯一滚动容器。
   详情本体是看板抽屉那个组件（TaskDetail），复位规则在 tasks 样式块（.vibe-overlay-card--detail .vibe-task-drawer）。 */
.vibe-overlay-card--detail {
  display: flex;
  flex-direction: column;
  width: min(640px, 100%);
  height: min(86vh, 100%);
  max-height: 100%;
  overflow: hidden;
}
.vibe-overlay-head { display: flex; align-items: center; gap: 8px; }
.vibe-overlay-head .vibe-section-title { margin: 0; }
.vibe-overlay-head .vibe-btn { margin-left: auto; }
.vibe-overlay-body { margin-top: 8px; }
.vibe-toast {
  position: fixed;
  left: 50%;
  bottom: 24px;
  z-index: 60;
  transform: translateX(-50%);
  padding: 8px 16px;
  border: 0.5px solid var(--dsw-alias-border-l1, #ffffff1f);
  border-radius: 999px;
  background: rgba(32, 33, 36, 0.96);
  color: var(--dsw-alias-label-primary, #f1f2f4);
  font-size: 13px;
  line-height: 20px;
  box-shadow: 0 8px 24px #00000080;
}
@media (prefers-reduced-motion: reduce) {
  .vibe-wb-row--button, .vibe-wb-row-main, .vibe-wb-toggle { transition: none; }
  .vibe-wb-state[data-state='ongoing'] .vibe-wb-state-core { animation: none; }
  .vibe-wb-progress > span { transition: none; }
  .vibe-toast { transition: none; }
}

`
