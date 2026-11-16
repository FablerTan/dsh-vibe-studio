/**
 * dsh-vibe-studio — tasks 能力 View：任务正文输入 + `/` 技能检索（v0.66.0 / R-79；v0.69.0 / R-82 贴符号弹出）
 *
 * 正文仍是普通受控 `<textarea>`（纯文本，派单后原样进任务简报）。输入 `/` 时在**光标那一行**旁展开
 * **同一份** kernel 检索菜单（`UiMentionMenu`），状态机是 kernel 的 `useMentionField`：
 * 触发判据 / 候选排序 / ↑↓ / Enter / Tab / Esc / 写回 / 光标复位都不在这里重写。
 *
 * 与 UI/UX 标注输入的区别（有意为之）：
 *  - 只开 `skill`：`@` 页面检索暂不接（用户 2026-11-16 明确），`@` 在正文里就是普通字符；
 *  - 包含块是输入框自己的壳 `[data-vibe-task-body]`（`position: relative`），浮层挂在壳里绝对定位；
 *    可视裁剪盒由 kernel 量测（视口 ∩ 抽屉等裁切祖先），所以朝上 / 朝下与限高都按「现在能看见的地方」算；
 *  - 量不出锚点（探针 / 极端环境）时不传锚点，菜单退回 CSS 兜底「输入框下方整宽」——仍是原来那种样子；
 *  - 候选来源是任务所属项目的技能（`useTaskSkills` → `GET /tasks/skills`）。
 */

/** 正文只开 `skill`（`@` 页面检索暂不接）：检索判据与 hook 都吃这一份。 */
const TASK_BODY_KINDS = ['skill']
/** 正文输入框的定位包含块：绝对定位的基准（见 tasks 样式块 `.vibe-task-body-field`）。 */
const TASK_BODY_CONTAINER = '[data-vibe-task-body]'
/** 可视裁剪盒的基准：任务详情抽屉 / 新建任务弹层里的同一个 `aside`（滚动容器，超出的部分会被裁）。 */
const TASK_BODY_BOUNDS = '[data-vibe-task-drawer]'

/**
 * 量出 `/` 在正文壳坐标系里的位置（菜单贴符号弹出）；没在检索 / 量不出来（探针没有真实 DOM）返回 null。
 *
 * 量的是**触发符**而不是光标：继续输入关键词时光标往右走，菜单不该跟着漂。
 *
 * @param {any} event input / change 事件
 * @param {string} text 输入框全文
 * @param {number} caret 光标位置
 * @returns {{ x: number, y: number, lineHeight: number, bounds: object, inset: object, container: object } | null}
 */
function taskBodyAnchorOf(event, text, caret) {
  const state = uiMentionOf(text, caret, { kinds: TASK_BODY_KINDS })
  if (state === null) return null
  const target = event !== null && event !== undefined ? event.target : null
  return uiMentionCaretOf(target, state.start, TASK_BODY_CONTAINER, TASK_BODY_BOUNDS)
}

function TaskBodyField(props) {
  const source = props !== null && typeof props === 'object' ? props : {}
  const value = asString(source.value)
  const disabled = source.disabled === true
  const onChange = typeof source.onChange === 'function' ? source.onChange : taskBodyNoop
  const skills = useTaskSkills({ projectPath: source.projectPath })
  const sources = useMemo(() => ({ skills: skills.skills }), [skills.skills])
  const mention = useMentionField({
    kinds: TASK_BODY_KINDS,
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

  const layer = mention.mention === null ? null : uiMentionLayerOf(mention.mentionAnchor)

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
        const caret = uiInputCaretOf(event, text)
        // v0.69.0：在检索里才量触发符的位置（贴 `/` 弹菜单用）；量不出来就是 null，菜单走 CSS 兜底。
        mention.mentionInput('body', '', text, caret, taskBodyAnchorOf(event, text, caret))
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
    layer === null
      ? null
      : h('div', {
        className: 'vibe-task-mention',
        'data-vibe-task-mention': '',
        // 实机一眼能看出走的是哪条分支：贴符号（above / below）还是没量到锚点的兜底。
        'data-vibe-task-mention-place': mention.mentionAnchor === null ? 'none' : layer.place,
        style: mention.mentionAnchor === null ? null : layer.style,
      },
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
