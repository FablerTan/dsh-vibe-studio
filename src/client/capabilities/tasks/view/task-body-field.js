/**
 * dsh-vibe-studio — tasks 能力 View：任务正文输入 + `/` 技能检索（v0.66.0 / R-79）
 *
 * 正文仍是普通受控 `<textarea>`（纯文本，派单后原样进任务简报）。输入 `/` 时在输入框下方
 * 展开**同一份** kernel 检索菜单（`UiMentionMenu`），状态机是 kernel 的 `useMentionField`：
 * 触发判据 / 候选排序 / ↑↓ / Enter / Tab / Esc / 写回 / 光标复位都不在这里重写。
 *
 * 与 UI/UX 标注输入的区别（有意为之）：
 *  - 只开 `skill`：`@` 页面检索暂不接（用户 2026-11-16 明确），`@` 在正文里就是普通字符；
 *  - 菜单挂在输入框下方（绝对定位，不占文档流），不做画布那种「贴光标行」的量测；
 *  - 候选来源是任务所属项目的技能（`useTaskSkills` → `GET /tasks/skills`）。
 */
function TaskBodyField(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const value = asString(source.value)
  const disabled = source.disabled === true
  const onChange = typeof source.onChange === 'function' ? source.onChange : taskBodyNoop
  const skills = useTaskSkills({ projectPath: source.projectPath })
  const sources = useMemo(() => ({ skills: skills.skills }), [skills.skills])
  const mention = useMentionField({
    kinds: ['skill'],
    sources,
    textOf: () => value,
    commit: (state, applied) => onChange(applied.text),
  })
  const bodyRef = useRef(null)

  // 插入记号后把光标放到空格之后（只认 body 这一格；探针没有真实 DOM 时静默跳过）。
  useEffect(() => {
    const caret = mention.mentionCaret
    if (caret.seq <= 0 || caret.field !== 'body' || !Number.isInteger(caret.at)) return
    const node = bodyRef.current
    if (node === null || node === undefined) return
    try {
      node.focus()
      node.setSelectionRange(caret.at, caret.at)
    } catch {
      /* 探针 / 没有 setSelectionRange 的环境：光标停在末尾也不影响写回 */
    }
  }, [mention.mentionCaret.seq])

  return h('div', { className: 'vibe-task-body-field', 'data-vibe-task-body': '' },
    h('textarea', {
      className: 'vibe-task-body-input',
      'data-vibe-task-field': 'body',
      ref: (node) => {
        bodyRef.current = node
      },
      value,
      disabled,
      rows: 5,
      placeholder: TASK_MENTION_TEXT.placeholder,
      onChange: (event) => {
        const text = taskEventValueOf(event)
        onChange(text)
        mention.mentionInput('body', '', text, uiInputCaretOf(event, text), null)
      },
      // 点走 / 切到别的字段时收起：菜单是这一格的临时选择，不该留在屏幕上。
      onBlur: () => mention.mentionClose(),
      onKeyDown: (event) => {
        uiMentionKeyOf(event, mention.mention, {
          index: mention.mentionIndex,
          move: mention.mentionMove,
          apply: mention.applyMention,
          close: mention.mentionClose,
        })
      },
    }),
    mention.mention === null
      ? null
      : h('div', { className: 'vibe-task-mention', 'data-vibe-task-mention': '' },
        h(UiMentionMenu, {
          kind: 'skill',
          options: mention.mentionOptions,
          index: mention.mentionIndex,
          note: skills.error,
          text: TASK_MENTION_TEXT.menu,
          onPick: (at) => mention.applyMention(at),
          onHover: (at) => mention.mentionMove(at - mention.mentionIndex),
        }),
      ),
  )
}

/** 缺省回调（组件被单独渲染时也不炸）。 */
function taskBodyNoop() {}
