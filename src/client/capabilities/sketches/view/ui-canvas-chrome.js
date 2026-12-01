/**
 * dsh-vibe-studio — client View：右栏画布的状态件与底部 tab（R-63 · R-69 · R-99）
 *
 * 顶部横幅（待应用版本 / 差异，用户主动拉起的评审面）、状态提示（住在下方面板里，不占预览舱高度）、
 * 设计说明正文与抽屉、瞬时提示浮层（toast）、P 态底部三 tab。
 */

/**
 * 顶部横幅（流内）：待应用版本 / 差异。
 *
 * 保留在 `stage` 之前的流里是有意的（R-69 未搬它们）：这两条都是用户点「检查更新 / 看差异」
 * **主动拉起**的评审面，出现时用户本来就在看它，不是随页面状态自己冒出来的提示。
 */
function UiCanvasBanners(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const ui = uiIsObject(source.ui) ? source.ui : null
  if (ui === null) return null
  const pending = ui.pending
  const diff = ui.diff
  const hasAny = (pending !== null && pending !== undefined) || (diff !== null && diff !== undefined)
  if (!hasAny) return null
  return h('div', { className: 'vibe-ui-banners', 'data-vibe-ui-banners': '' },
    pending !== null && pending !== undefined
      ? h('div', { className: 'vibe-ui-banner', 'data-tone': 'warn', 'data-vibe-ui-pending': '' },
        h('span', null, '磁盘上的页面已更新（AI / 外部改动）。本地草稿不会被自动覆盖：看差异后点「重新载入」应用新版本。'),
        h('div', { className: 'vibe-ui-banner-actions' },
          h('button', { type: 'button', className: 'vibe-ui-mini', 'data-vibe-ui-show-diff': '', onClick: () => ui.checkUpdates() }, '看差异'),
          h('button', { type: 'button', className: 'vibe-ui-mini', 'data-vibe-ui-apply-pending': '', onClick: () => ui.applyPending() }, '重新载入（丢弃本地草稿）'),
        ),
      )
      : null,
    diff !== null && diff !== undefined
      ? h('div', { className: 'vibe-ui-diff', 'data-vibe-ui-diff': '' },
        h('div', { className: 'vibe-ui-meta' }, '新增 ' + String(diff.summary.add) + ' 行 · 删除 ' + String(diff.summary.del) + ' 行'),
        diff.rows.map((row, index) => h('div', {
          key: 'diff-' + String(index),
          className: 'vibe-ui-diff-row',
          'data-kind': row.kind,
        }, (row.kind === 'add' ? '+ ' : row.kind === 'del' ? '- ' : '  ') + row.text)),
      )
      : null,
  )
}

/**
 * 状态提示（**面板内**，常驻可读）：旁注错误 / 页面结构问题 / 悬空 / 页面问题。
 *
 * v0.53.0（R-69 / 提案 0065）起从 `stage` 之前搬进 `.vibe-ui-stage-below`：它们随页面状态出现 / 消失，
 * 以前占文档流，一出现就把 stage 压低，预览舱高度一变整页重新缩放——用户看到的是「元素上下弹动」。
 * 现在它们住在下方面板的 grid 首行（S / S2 / T 常驻，P 态切到面板 tab 时可见），预览舱高度与提示条数无关。
 * 悬空警告同时落在「标注」tab 的「!」角标上（见 UiCanvasTabs 的 data-warn）。
 */
function UiCanvasNotices(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const ui = uiIsObject(source.ui) ? source.ui : null
  if (ui === null) return null
  const problems = Array.isArray(ui.problems) ? ui.problems : []
  const errors = problems.filter((problem) => problem.level === 'error')
  const dangling = Array.isArray(ui.dangling) ? ui.dangling : []
  const item = ui.item
  const ready = item !== null && item !== undefined && item.status === 'ready'
  const page = ready && uiIsObject(item.page) ? item.page : null
  const annotationsError = ready && item.annotationsError !== null && item.annotationsError !== undefined ? item.annotationsError : null
  const pageInvalid = page !== null && page.invalid !== null && page.invalid !== undefined ? page.invalid : null
  const hasAny = annotationsError !== null || pageInvalid !== null || dangling.length > 0 || problems.length > 0
  if (!hasAny) return null
  return h('div', { className: 'vibe-ui-notices', 'data-vibe-ui-notices': '' },
    annotationsError !== null
      ? h('div', { className: 'vibe-ui-banner', 'data-tone': 'error', 'data-vibe-ui-annotations-error': '' },
        h('span', null, '旁注文件有问题：' + uiAsString(annotationsError.message) + '（不会整页失败；修好后点「重新载入」）'),
      )
      : null,
    pageInvalid !== null
      ? h('div', { className: 'vibe-ui-banner', 'data-tone': 'error', 'data-vibe-ui-page-invalid': '' },
        h('span', null, '页面结构问题：' + uiAsString(pageInvalid.message)),
      )
      : null,
    dangling.length > 0
      ? h('div', { className: 'vibe-ui-banner', 'data-tone': 'warn', 'data-vibe-ui-dangling': '' },
        h('span', null, String(dangling.length) + ' 条标注的目标元素已不在页面里（悬空）：原提示词保留，可重挂或删除。'),
      )
      : null,
    problems.length > 0
      ? h('div', { className: 'vibe-ui-problems', 'data-vibe-ui-problems': '', 'data-has-error': errors.length > 0 ? 'true' : 'false' },
        problems.map((problem, index) => h('span', {
          key: 'problem-' + String(index),
          className: 'vibe-ui-problem',
          'data-level': problem.level,
        }, (problem.level === 'error' ? '错误：' : '提示：') + problem.message)),
      )
      : null,
  )
}

/**
 * 设计说明正文（R-99 / 提案 0098）：只读纯文本，不注入页面 DOM。
 * 摘要 + 块 + stale / 错误横幅；没有正文时给一句空态（说明文件缺失不是错误）。
 */
function UiNotesBody(props) {
  const source = uiIsObject(props) ? props : {}
  const notes = uiIsObject(source.notes) ? source.notes : null
  const error = uiIsObject(source.error) ? source.error : null
  const stale = source.stale === true
  const nodes = []
  if (error !== null) {
    nodes.push(h('div', {
      key: 'note-error',
      className: 'vibe-ui-notes-banner',
      'data-tone': 'error',
      'data-vibe-ui-notes-error': '',
    }, UI_TEXT.notes.errorPrefix + uiAsString(error.message) + UI_TEXT.notes.errorHint))
  }
  if (stale) {
    nodes.push(h('div', {
      key: 'note-stale',
      className: 'vibe-ui-notes-banner',
      'data-tone': 'warn',
      'data-vibe-ui-notes-stale': '',
    }, UI_TEXT.notes.stale))
  }
  if (notes !== null && uiAsString(notes.summary) !== '') {
    nodes.push(h('div', { key: 'note-summary', className: 'vibe-ui-notes-summary', 'data-vibe-ui-notes-summary': '' },
      h('span', { className: 'vibe-ui-notes-label' }, UI_TEXT.notes.summaryLabel),
      h('p', { className: 'vibe-ui-notes-text' }, notes.summary),
    ))
  }
  const blocks = notes !== null && Array.isArray(notes.blocks) ? notes.blocks : []
  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index]
    if (!uiIsObject(block)) continue
    nodes.push(h('section', {
      key: 'note-block-' + String(index),
      className: 'vibe-ui-notes-block',
      'data-vibe-ui-note-block': uiAsString(block.id) === '' ? String(index) : block.id,
    },
    uiAsString(block.heading) === '' ? null : h('h3', null, block.heading),
    uiAsString(block.body) === '' ? null : h('p', { className: 'vibe-ui-notes-text' }, block.body),
    ))
  }
  if (nodes.length === 0) {
    nodes.push(h('p', { key: 'note-empty', className: 'vibe-ui-notes-empty', 'data-vibe-ui-notes-empty': '' }, UI_TEXT.notes.empty))
  }
  return h('div', { className: 'vibe-ui-notes-body', 'data-vibe-ui-notes-body': '' }, nodes)
}

/** 设计说明抽屉（R-99）：页态里的只读浮层；不改变预览几何，Esc / ✕ 收起。 */
function UiNotesPanel(props) {
  const source = uiIsObject(props) ? props : {}
  const onClose = typeof source.onClose === 'function' ? source.onClose : uiNoop
  return h('aside', {
    className: 'vibe-ui-notes-panel',
    'data-vibe-ui-notes-panel': '',
    role: 'dialog',
    'aria-label': UI_TEXT.notes.panelTitle,
  },
  h('div', { className: 'vibe-ui-notes-head' },
    h('strong', null, UI_TEXT.notes.panelTitle),
    h('span', { className: 'vibe-ui-notes-readonly' }, UI_TEXT.notes.readOnly),
    h('button', {
      type: 'button',
      className: 'vibe-ui-im-panel-close',
      'data-vibe-ui-notes-close': '',
      title: UI_TEXT.notes.close,
      'aria-label': UI_TEXT.notes.close,
      onClick: () => onClose(),
    }, '✕'),
  ),
  h(UiNotesBody, { notes: source.notes, error: source.error, stale: source.stale }),
  )
}
/** 提示停留时长（成功短、失败长：让用户读完原因；数字只在 constants.js 一份）。 */
function uiToastHoldOf(tone) {
  return uiAsString(tone) === 'error' ? UI_TOAST.holdErrorMs : UI_TOAST.holdMs
}

/**
 * 瞬时提示浮层（提案 0059 / R-63）：预览区顶部居中的一条 toast，**绝对定位、不占文档流**，
 * 所以出现与消失都不推动预览 / 面板 / 悬浮球 / 按钮（v0.48.0 之前它是流内横幅，一出现就把
 * 整个 stage 推下去，操作时目标一直在动）；挂在预览舱里也保证它不会盖住顶栏按钮。
 *
 * 计时靠 `message.seq`：同一条文案再来一次也会重挂计时器（连点两次「重新载入」照样再显示 4 秒）。
 * 气泡面 `pointer-events: none`（照宿主 Toast 的口径：提示不拦点击），只有 ✕ 接收点击；
 * 拿不到 `setTimeout`（Node 探针 / 极端降级）就不自动消失，仍可手关。
 * @param {{ message?: any, onDismiss?: Function, holdMs?: number }} props
 */
function UiCanvasToast(props) {
  const source = uiIsObject(props) ? props : {}
  const message = uiIsObject(source.message) ? source.message : null
  const seq = message !== null && Number.isInteger(message.seq) ? message.seq : 0
  const tone = message === null ? 'ok' : (uiAsString(message.tone) || 'ok')
  const text = message === null ? '' : uiAsString(message.text)
  const holdMs = Number.isFinite(source.holdMs) ? source.holdMs : uiToastHoldOf(tone)
  const dismiss = typeof source.onDismiss === 'function' ? source.onDismiss : uiNoop
  const dismissRef = useRef(dismiss)
  useEffect(() => {
    dismissRef.current = dismiss
  }, [dismiss])
  useEffect(() => {
    if (message === null || typeof setTimeout !== 'function') return undefined
    const timer = setTimeout(() => dismissRef.current(), holdMs + UI_TOAST.fadeMs)
    return () => {
      clearTimeout(timer)
    }
  }, [seq, message === null, holdMs])
  if (message === null) return null
  return h('div', { className: 'vibe-ui-toast-layer', 'data-vibe-ui-toast-layer': '' },
    h('div', {
      className: 'vibe-ui-toast',
      role: 'status',
      'aria-live': 'polite',
      'data-vibe-ui-toast': '',
      'data-tone': tone,
      // 停留时长由 JS 一处给出，样式的淡出延迟读同一个自定义属性（两处各写一份必然漂移）。
      style: { '--vibe-ui-toast-hold': String(holdMs) + 'ms' },
    },
    h('span', { className: 'vibe-ui-toast-text' }, text),
    h('button', {
      type: 'button',
      className: 'vibe-ui-toast-close',
      title: UI_TEXT.toastClose,
      'aria-label': UI_TEXT.toastClose,
      'data-vibe-ui-toast-close': '',
      onClick: () => dismiss(),
    }, '✕'),
    ),
  )
}

/**
 * P 态底部三 tab（R-95 / 提案 0094）：页面 / 元素树 / 标注。
 *
 * 只在小栏竖页（`p`）出现，CSS 按 `data-vibe-ui-layout='p'` 显示；切换只改内存态，
 * 不重载 iframe（回到「页面」时滚动位置还在）、不写任何文件。
 * @param {{ tab?: string, counts?: any, warn?: boolean, onSelect?: Function }} props
 */
function UiCanvasTabs(props) {
  const source = uiIsObject(props) ? props : {}
  const tab = uiAsString(source.tab)
  const counts = uiIsObject(source.counts) ? source.counts : { count: 0, open: 0 }
  const warn = source.warn === true
  const onSelect = typeof source.onSelect === 'function' ? source.onSelect : uiNoop
  const options = [
    { id: 'page', label: UI_TEXT.tabs.page, badge: 0 },
    { id: 'tree', label: UI_TEXT.tabs.tree, badge: 0 },
    { id: 'annotations', label: UI_TEXT.tabs.annotations, badge: counts.count },
  ]
  return h('nav', { className: 'vibe-ui-tabs', 'data-vibe-ui-tabs': '', 'aria-label': '画布内容' },
    options.map((option) => h('button', {
      key: 'tab-' + option.id,
      type: 'button',
      className: 'vibe-ui-tab',
      'data-vibe-ui-tab-button': option.id,
      'data-active': tab === option.id ? 'true' : 'false',
      'data-warn': warn && option.id === 'annotations' ? 'true' : 'false',
      'aria-selected': tab === option.id ? 'true' : 'false',
      onClick: () => onSelect(option.id),
    },
    option.label + (option.badge > 0 ? ' ' + String(option.badge) : ''),
    option.id === 'annotations' && warn
      ? h('span', {
        className: 'vibe-ui-tab-warn',
        'data-vibe-ui-tab-warn': '',
        'aria-hidden': 'true',
      }, '!')
      : null,
    )),
  )
}
