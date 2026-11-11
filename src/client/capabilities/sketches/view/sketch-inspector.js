/**
 * dsh-vibe-studio — sketches 能力 View：右栏检查器
 *
 * 三种形态：
 * - 未选中元素 → 草图字段（`setMeta`：title / name / style.density / radius / accent / reference）
 *   + 当前画面字段（`setScreenFields`：title / intent / size / popover anchor·placement / state target·state·applyTo）
 *   + 画面动作（设为 entry / 删除画面 / 新增画面）；
 * - 选中元素 → id（kebab 校验，非法就地提示）、type（原语）、variant（原语内变体）、role（可选语义标签）、
 *   screen（仅画面插槽：显示哪一屏）、
 *   label / hint / emphasis / selected、layout（size / fill；容器另有 gap / justify / align / wrap）、
 *   data（仅 type=data：fields / sample JSON）、states（default 之外四个）、
 *   actions（trigger / do / target / note，可增删）、上移下移、删除元素；
 * - 预览模式 → 只给一句「这里不编辑」。
 *
 * 写入只经 editor 的动作（`setFields` / `setSizing` / `renameNode` / `setScreenFields` / `setMeta` / …），
 * View 从不直接改 document 对象。文本类字段用 defaultValue + onBlur / Enter 提交（避免每敲一个字压一次撤销栈），
 * select / checkbox 立即提交。
 */

/**
 * 结构迁移批次 3 起本文件只留 `SketchInspector` 四态装配；字段控件 / 元素检查器 / 画面检查器
 * 分别在 `sketch-inspector-fields.js` / `sketch-inspector-element.js` / `sketch-inspector-screen.js`。
 */

/** 右栏检查器：没有打开草图 / 预览模式 / 选中元素 / 未选中（画面 + 草图字段）四态。 */
function SketchInspector(props) {
  const editor = sketchSafeEditor(props.editor)
  const [idError, setIdError] = useState('')
  const [docNameError, setDocNameError] = useState('')
  const [dataFieldsError, setDataFieldsError] = useState('')
  const [dataSampleError, setDataSampleError] = useState('')
  const [applyToError, setApplyToError] = useState('')
  const [newScreenType, setNewScreenType] = useState('window')
  const [newScreenTitle, setNewScreenTitle] = useState('')

  const ui = {
    state: { idError, docNameError, dataFieldsError, dataSampleError, applyToError, newScreenType, newScreenTitle },
    setters: {
      setIdError,
      setDocNameError,
      setDataFieldsError,
      setDataSampleError,
      setApplyToError,
      setNewScreenType,
      setNewScreenTitle,
    },
  }

  if (editor.document === null) {
    return h('div', { className: 'vibe-sk-inspector', 'data-vibe-sk-inspector': 'empty' },
      h('div', { className: 'vibe-sk-inspector-hint' }, '没有打开草图：先在清单里选一份，或新建 / 导入 JSON。'),
    )
  }
  if (editor.mode === SKETCH_MODE_PREVIEW) {
    return h('div', { className: 'vibe-sk-inspector', 'data-vibe-sk-inspector': 'preview' },
      h('div', { className: 'vibe-sk-inspector-hint' }, '预览模式：这里不编辑。切回「编辑」可以改元素语义 / 数据 / 状态 / 动作。'),
      h('div', { className: 'vibe-sk-inspector-hint' }, '预览里点带 click / submit 动作的元素会弹层或跳转；Esc 或点遮罩关层。'),
    )
  }
  const selected = sketchSelectedOf(editor)
  if (selected !== null) return sketchElementInspectorVNode(editor, selected, ui)
  return sketchScreenInspectorVNode(editor, ui)
}
