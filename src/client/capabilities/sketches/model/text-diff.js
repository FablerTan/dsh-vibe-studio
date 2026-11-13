/**
 * dsh-vibe-studio — 行级文本差异（client Model，R-59 / 提案 0055）
 *
 * 「检查更新」只读展示 HTML 前后差异；不写盘、不合并、不自动覆盖。零依赖自写 LCS，
 * 超过行数上限时退化为「整段删除 + 整段新增」（宁可粗，也不让面板卡住）。
 */

/** 参与 diff 的最大行数（超出直接退化，避免 O(n*m) 卡 UI）。 */
const UI_DIFF_MAX_LINES = 800

function uiDiffLinesOf(text) {
  const source = typeof text === 'string' ? text.replace(/\r\n?/g, '\n') : ''
  return source.split('\n')
}

/**
 * 行级差异：返回按顺序排列的 `{ kind: 'same'|'add'|'del', text }`。
 * @param {string} before
 * @param {string} after
 * @returns {Array<{ kind: 'same'|'add'|'del', text: string }>}
 */
function uiDiffText(before, after) {
  const left = uiDiffLinesOf(before)
  const right = uiDiffLinesOf(after)
  if (left.length > UI_DIFF_MAX_LINES || right.length > UI_DIFF_MAX_LINES) {
    const rows = []
    for (const text of left) rows.push({ kind: 'del', text })
    for (const text of right) rows.push({ kind: 'add', text })
    return rows
  }
  const width = right.length + 1
  const table = new Uint32Array((left.length + 1) * width)
  for (let i = left.length - 1; i >= 0; i -= 1) {
    for (let j = right.length - 1; j >= 0; j -= 1) {
      table[i * width + j] = left[i] === right[j]
        ? table[(i + 1) * width + (j + 1)] + 1
        : Math.max(table[(i + 1) * width + j], table[i * width + (j + 1)])
    }
  }
  const rows = []
  let i = 0
  let j = 0
  while (i < left.length && j < right.length) {
    if (left[i] === right[j]) {
      rows.push({ kind: 'same', text: left[i] })
      i += 1
      j += 1
      continue
    }
    if (table[(i + 1) * width + j] >= table[i * width + (j + 1)]) {
      rows.push({ kind: 'del', text: left[i] })
      i += 1
    } else {
      rows.push({ kind: 'add', text: right[j] })
      j += 1
    }
  }
  while (i < left.length) {
    rows.push({ kind: 'del', text: left[i] })
    i += 1
  }
  while (j < right.length) {
    rows.push({ kind: 'add', text: right[j] })
    j += 1
  }
  return rows
}

/** 差异统计（面板摘要用）。 */
function uiDiffSummaryOf(rows) {
  let add = 0
  let del = 0
  for (const row of Array.isArray(rows) ? rows : []) {
    if (row.kind === 'add') add += 1
    else if (row.kind === 'del') del += 1
  }
  return { add, del, changed: add + del }
}
