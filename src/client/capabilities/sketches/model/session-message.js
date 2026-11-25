/**
 * dsh-vibe-studio — sketches 能力 Model：标注 → 会话消息（client，R-72 / 提案 0068）
 *
 * 「发送给会话」只把**一段文本**交给宿主会话服务（`conversation.send`），这里只负责文本本身：
 * 页面绝对位置 + 待处理（open）标注摘要 + 对 AI 的修改要求。纯函数，不碰 DOM / 网络 / 宿主服务，
 * 探针直接测；消息格式只有这一份实现（INV-1）。
 *
 * 约定：
 *  - 只列 `status === open` 的条目（done 的不再让 AI 重复改）；
 *  - 占位条写「父元素 + 第几个位置 + 组件名」，提示词条写「data-vs-id + 提示词」；
 *  - 悬空条目单独提示 AI「先问用户，不要猜」（只算 `open` 的：`done` 条目目标消失是用户自己删了元素）；
 *  - 不引用旁注文件内容作为唯一事实（消息本身就是清单），并明确要求 AI 不要改旁注文件；
 *  - 修改要求**不预设「只改页面」**（v0.61.1）：默认落点是这一页的 HTML，但标注怎么写就怎么做——
 *    用户常在元素上写「把这个内容实现到正式代码里」，那种标注就得改项目的正式代码。
 */

/** 页面绝对路径（projectPath + 项目内约定目录 + id.html；项目为空时退化成相对路径）。 */
function uiSessionPagePathOf(projectPath, pageId) {
  const root = uiAsString(projectPath).replace(/\/+$/, '')
  const id = uiAsString(pageId)
  if (id === '') return ''
  return (root === '' ? '' : root + '/') + UI_STORE_DIR + '/' + id + '.html'
}

/**
 * @param {{ projectPath?: string, pageId?: string, pageTitle?: string, items?: Array<Record<string, any>>,
 *   danglingIds?: string[], scene?: { label?: string, overlayTitle?: string } | null }} [input]
 * @returns {string} 可直接投递到会话的文本；没有页面 id 时返回空串（调用方先挡）
 */
function uiSessionMessageOf(input) {
  const record = uiIsObject(input) ? input : {}
  const pageId = uiAsString(record.pageId)
  if (pageId === '') return ''
  const pagePath = uiSessionPagePathOf(record.projectPath, pageId)
  const pageTitle = uiAsString(record.pageTitle)
  const open = (Array.isArray(record.items) ? record.items : [])
    .filter((item) => uiAsString(item?.status) === UI_STATUS_OPEN)
  const openIds = new Set(open.map((item) => uiAsString(item?.id)).filter((id) => id !== ''))
  // 悬空清单只留**这次要让 AI 处理**的条目：done 条目目标消失多半是用户自己删了元素，
  // 再让 AI「先问用户，不要猜」只会绕一圈回到用户身上（v0.61.2）。
  const danglingIds = new Set(
    (Array.isArray(record.danglingIds) ? record.danglingIds : [])
      .map((id) => uiAsString(id))
      .filter((id) => id !== '' && openIds.has(id)),
  )
  // R-100：标注可能写在某个变体 / 覆盖层里；把当前场景一并告诉 AI，避免它只改默认态。
  const sceneLabel = uiAsString(record.scene?.label)
  const overlayTitle = uiAsString(record.scene?.overlayTitle)
  const sceneLines = []
  if (sceneLabel !== '' && sceneLabel !== '默认') sceneLines.push('当前场景：' + sceneLabel)
  if (overlayTitle !== '') sceneLines.push('覆盖层：' + overlayTitle + '（覆盖层是这一页里的一层，不是另一个页面）')

  const lines = []
  if (open.length === 0) {
    lines.push('请看一下这个页面，并按 UI/UX 画布的上下文给出优化建议。')
    lines.push('')
    lines.push('页面：' + pagePath + (pageTitle === '' ? '' : '（' + pageTitle + '）'))
    for (const line of sceneLines) lines.push(line)
    lines.push('（画布里没有待处理标注；如果要改，先说明你打算改什么，再动手。）')
    return lines.join('\n')
  }

  lines.push('请按 UI/UX 画布里的标注修改并优化这个页面；标注本身就是需求，按标注写的做。')
  lines.push('')
  lines.push('页面：' + pagePath + (pageTitle === '' ? '' : '（' + pageTitle + '）'))
  for (const line of sceneLines) lines.push(line)
  lines.push('待处理标注（' + String(open.length) + ' 条）：')
  for (const item of open) {
    if (uiAsString(item?.kind) === UI_KIND_INSERT) {
      const parent = uiAsString(item.parent)
      const rawIndex = Number.isInteger(item.index) && item.index >= 0 ? item.index : 0
      // 9999 = 组件库「追加到末尾」的哨兵（有树时会被归一化；没有树 / 追加时按末尾读）。
      const position = rawIndex >= 9999 ? '末尾' : '第 ' + String(rawIndex + 1) + ' 个元素前'
      const component = uiAsString(item.component)
      const label = component === '' ? '组件' : uiComponentLabelOf(component) + '（' + component + '）'
      lines.push('- [占位] 在 @' + parent + ' ' + position + '插入 ' + label + '：' + uiAsString(item.prompt))
      continue
    }
    lines.push('- [提示词] ' + uiAsString(item?.target) + '：' + uiAsString(item?.prompt))
  }
  if (danglingIds.size > 0) {
    lines.push('')
    lines.push('注意：有 ' + String(danglingIds.size) + ' 条标注的目标元素已不在页面里（'
      + [...danglingIds].join(' / ') + '）：先问用户，不要猜。')
  }
  lines.push('')
  lines.push('要求：')
  lines.push('1) 标注优先，默认落点是这一页的 HTML（ui-html/v1）：内联样式，保持 data-vs-id 稳定，新元素补 data-vs-id；'
    + '交互可以写 <script>，但只做本地交互（不联网、不落数据、不用 localStorage）；')
  lines.push('2) 某条标注若要求「把这个内容实现到正式代码 / 真正接上功能」，就按标注去改项目的正式代码，页面作为设计真源可同步更新——别把「只改页面」当成硬边界；')
  lines.push('3) 按标注逐条修改 / 优化，其余部分保持与页面现有结构与视觉一致；')
  lines.push('4) 不要改 ' + UI_STORE_DIR + '/<id>.annotations.json（标注状态由用户在画布维护）；改完用一两句话说明每条标注落在了哪里（页面 / 正式代码）。')
  return lines.join('\n')
}
