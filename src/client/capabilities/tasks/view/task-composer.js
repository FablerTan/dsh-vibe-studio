/**
 * dsh-vibe-studio — tasks 能力 View：列内新建草稿卡
 *
 * 纯展示：草稿与校验提示由 TaskBoardPanel 持有（受控）；标题回车即存（P1 无拖拽、无富文本）。
 * 只提示必填，长度 / 枚举规则由 host 判定（INV-1）。不写颜色值。
 */

function TaskComposer(props) {
  const draft = props.draft
  const issues = Array.isArray(props.issues) ? props.issues : []
  return h('div', { className: 'vibe-task-composer', 'data-vibe-composer': props.columnId },
    h('input', {
      type: 'text',
      className: 'vibe-input',
      'data-vibe-task-draft': props.columnId,
      value: draft.title,
      placeholder: '任务标题（回车保存）',
      spellCheck: false,
      autoComplete: 'off',
      onChange: (event) => props.onChange('title', taskEventValueOf(event)),
      onKeyDown(event) {
        const key = event !== null && typeof event === 'object' ? event.key : ''
        if (key !== 'Enter') return
        if (typeof event.preventDefault === 'function') event.preventDefault()
        props.onSubmit()
      },
    }),
    h('div', { className: 'vibe-task-composer-actions' },
      h('button', { type: 'button', className: buttonClass('primary'), onClick: props.onSubmit }, '保存'),
      h('button', { type: 'button', className: buttonClass('secondary'), onClick: props.onCancel }, '取消'),
    ),
    issues.length === 0
      ? null
      : h('ul', { className: 'vibe-issues', role: 'alert' },
        issues.map((issue) => h('li', { key: issue.field }, issue.message)),
      ),
  )
}
