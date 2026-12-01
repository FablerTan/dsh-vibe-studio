/**
 * dsh-vibe-studio — skills 能力 View：文件树图标（R-107 / 画布标注 a-1）
 *
 * 几何逐字取自宿主官方库 @deepseek-ai/dsh-client-ui-primitives：
 *   - FileTypeIcon 的 markdown / image 图形（28 viewBox，正文 currentColor、折角与字形白色）；
 *   - IconFolderOpen / IconFolderClose / IconChevronDown / IconChevronRight（16 viewBox、1px 描边）。
 * 插件不引第三方依赖（INV-4），所以这里内联成 React 元素；颜色仍只消费宿主令牌（D22）。
 */

/** 文件类型图标：官方 FileTypeIcon 的文件正文与折角。 */
const SKILL_ICON_FILE_BODY = 'M8.48924 28H19.5108C21.6479 28 22.7165 28 23.5594 27.6509C24.6833 27.1853 25.5762 26.2924 26.0417 25.1685C26.3909 24.3256 26.3909 23.257 26.3909 21.1199V8.79443C26.3909 8.32877 26.3909 8.09593 26.3471 7.87507C26.2887 7.58058 26.173 7.30042 26.0067 7.05048C25.882 6.86303 25.7177 6.69799 25.3893 6.36792L20.0611 1.01354C19.7304 0.681235 19.5651 0.515081 19.3769 0.38885C19.126 0.220541 18.8443 0.103463 18.5481 0.0443412C18.3259 0 18.0915 0 17.6226 0H8.48924C6.35209 0 5.28351 0 4.4406 0.349145C3.31672 0.814671 2.4238 1.70759 1.95828 2.83147C1.60913 3.67438 1.60913 4.74296 1.60913 6.88011V21.1199C1.60913 23.257 1.60913 24.3256 1.95828 25.1685C2.4238 26.2924 3.31672 27.1853 4.4406 27.6509C5.28351 28 6.35209 28 8.48924 28Z'
const SKILL_ICON_FILE_FOLD = 'M26.3909 7.37445L19.0525 0V3.77445C19.0525 4.89271 19.0525 5.45184 19.2352 5.89289C19.4788 6.48096 19.946 6.94818 20.5341 7.19176C20.9751 7.37445 21.5342 7.37445 22.6525 7.37445H26.3909Z'

/** markdown 字形（官方 markdown 图形，1.22 倍）。 */
const SKILL_ICON_MARKDOWN = 'M8.7588 19.5V14.6H9.8998L11.9298 17.932H11.3278L13.3018 14.6H14.4428L14.4568 19.5H13.1828L13.1688 16.539H13.3858L11.9088 19.017H11.2928L9.7738 16.539H10.0398V19.5H8.7588ZM15.4375 19.5V14.6H17.7545C18.2958 14.6 18.7718 14.7003 19.1825 14.901C19.5932 15.1017 19.9128 15.384 20.1415 15.748C20.3748 16.112 20.4915 16.546 20.4915 17.05C20.4915 17.5493 20.3748 17.9833 20.1415 18.352C19.9128 18.716 19.5932 18.9983 19.1825 19.199C18.7718 19.3997 18.2958 19.5 17.7545 19.5H15.4375ZM16.8235 18.394H17.6985C17.9785 18.394 18.2212 18.3427 18.4265 18.24C18.6365 18.1327 18.7998 17.9787 18.9165 17.778C19.0332 17.5727 19.0915 17.33 19.0915 17.05C19.0915 16.7653 19.0332 16.5227 18.9165 16.322C18.7998 16.1213 18.6365 15.9697 18.4265 15.867C18.2212 15.7597 17.9785 15.706 17.6985 15.706H16.8235V18.394Z'

/** image 字形（官方 image 图形，1.12 倍）。 */
const SKILL_ICON_IMAGE = [
  'M10.4212 15.9204C10.5756 15.6558 10.9579 15.6558 11.1123 15.9204L13.6493 20.2696C13.8048 20.5362 13.6125 20.8711 13.3037 20.8711H8.22974C7.92102 20.8711 7.72868 20.5362 7.88423 20.2696L10.4212 15.9204Z',
  'M15.4981 13.186C15.6505 12.9117 16.0451 12.9117 16.1975 13.186L20.1368 20.2769C20.2849 20.5435 20.0922 20.8711 19.7872 20.8711H11.9084C11.6034 20.8711 11.4107 20.5435 11.5588 20.2769L15.4981 13.186Z',
  'M11.8603 11.3997C11.8603 12.286 11.1418 13.0045 10.2555 13.0045C9.36924 13.0045 8.65076 12.286 8.65076 11.3997C8.65076 10.5134 9.36924 9.79492 10.2555 9.79492C11.1418 9.79492 11.8603 10.5134 11.8603 11.3997Z',
]

/** 文件夹 / 折叠箭头（官方 16 viewBox、1px 描边）。 */
const SKILL_ICON_FOLDER_OPEN = [
  'M12.3994 13.5986H2.04956C1.49728 13.5986 1.04956 13.1509 1.04956 12.5986V3.40137C1.04956 2.84908 1.49728 2.40137 2.04956 2.40137H4.76632C5.01016 2.40137 5.24561 2.49046 5.42836 2.6519L6.94088 3.98799C7.12364 4.14943 7.35908 4.23852 7.60293 4.23852H12.3994C12.9517 4.23852 13.3994 4.68624 13.3994 5.23852V7.16991',
  'M2.55911 7.93683C2.67584 7.49906 3.07229 7.19446 3.52536 7.19446H13.6491C14.3061 7.19446 14.7846 7.81725 14.6153 8.45209L13.4411 12.856C13.3244 13.2938 12.9279 13.5984 12.4748 13.5984H2.35113C1.69411 13.5984 1.21562 12.9756 1.38489 12.3407L2.55911 7.93683Z',
]
const SKILL_ICON_FOLDER_CLOSE = [
  'M1.50439 3.11059C1.50439 2.55831 1.95211 2.1106 2.50439 2.1106H5.43389C5.67773 2.1106 5.91318 2.19969 6.09593 2.36113L7.71649 3.79265C7.89924 3.95409 8.1347 4.04319 8.3785 4.04319H13.4958C14.0481 4.04319 14.4958 4.4909 14.4958 5.04319V12.8894C14.4958 13.4417 14.0481 13.8894 13.4958 13.8894H2.50439C1.95211 13.8894 1.50439 13.4417 1.50439 12.8894V4.04319V3.11059Z',
  'M3.63501 7.66614H12.3647',
]
const SKILL_ICON_CHEVRON_DOWN = 'M4 6L7.29289 9.29289C7.68342 9.68342 8.31658 9.68342 8.70711 9.29289L12 6'
const SKILL_ICON_CHEVRON_RIGHT = 'M6 12L9.29289 8.70711C9.68342 8.31658 9.68342 7.68342 9.29289 7.29289L6 4'

/** 折角 / 字形用宿主静态白色（官方组件同款令牌；取不到时回落前景白）。 */
const SKILL_ICON_MARK_COLOR = 'var(--dsw-static-neutral-00, #f9fafb)'

/** 图片扩展名（与宿主 FileTypeIcon 的 image 分类同一组；树里只按扩展名判）。 */
const SKILL_ICON_IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'avif', 'bmp', 'ico', 'tif', 'tiff', 'heic', 'heif']

/**
 * 树条目 → 图标种类（folder / markdown / image / other）。
 * @param {unknown} rel 技能内相对路径
 * @param {unknown} type 树条目类型（dir / file / symlink）
 */
function skillFileIconKindOf(rel, type) {
  if (asString(type) === 'dir') return 'folder'
  const name = asString(rel).split('/').pop() ?? ''
  const dot = name.lastIndexOf('.')
  const ext = dot < 0 ? '' : name.slice(dot + 1).toLowerCase()
  if (ext === 'md' || ext === 'mdx' || ext === 'markdown') return 'markdown'
  if (SKILL_ICON_IMAGE_EXTENSIONS.includes(ext)) return 'image'
  return 'other'
}

/** 目录折叠箭头（展开 = 下箭头，折叠 = 右箭头）。 */
function SkillFileChevron(props) {
  const collapsed = props !== null && typeof props === 'object' && props.collapsed === true
  return h('svg', {
    className: 'vibe-skill-file-chevron',
    viewBox: '0 0 16 16',
    fill: 'none',
    'aria-hidden': 'true',
  }, h('path', {
    d: collapsed ? SKILL_ICON_CHEVRON_RIGHT : SKILL_ICON_CHEVRON_DOWN,
    stroke: 'currentColor',
    strokeWidth: 1,
  }))
}

/** 文件 / 文件夹类型图标（官方几何；当前颜色跟行，字形固定白色）。 */
function SkillFileIcon(props) {
  const record = props !== null && typeof props === 'object' ? props : {}
  const kind = asString(record.kind)
  const collapsed = record.collapsed === true
  if (kind === 'folder') {
    return h('svg', {
      className: 'vibe-skill-file-icon',
      viewBox: '0 0 16 16',
      fill: 'none',
      'aria-hidden': 'true',
    }, (collapsed ? SKILL_ICON_FOLDER_CLOSE : SKILL_ICON_FOLDER_OPEN).map((d, index) => h('path', {
      key: 'folder-' + String(index),
      d,
      stroke: 'currentColor',
      strokeWidth: 1,
    })))
  }
  const mark = kind === 'markdown' ? [SKILL_ICON_MARKDOWN] : (kind === 'image' ? SKILL_ICON_IMAGE : [])
  return h('svg', {
    className: 'vibe-skill-file-icon',
    viewBox: '0 0 28 28',
    fill: 'none',
    'aria-hidden': 'true',
  },
  h('path', { d: SKILL_ICON_FILE_BODY, fill: 'currentColor' }),
  h('path', { d: SKILL_ICON_FILE_FOLD, fill: SKILL_ICON_MARK_COLOR, fillOpacity: '.7' }),
  mark.length === 0 ? null : h('g', {
    transform: kind === 'image' ? 'translate(14 16) scale(1.12) translate(-14 -16)' : 'translate(14 16) scale(1.22) translate(-14 -16)',
    fill: SKILL_ICON_MARK_COLOR,
  }, mark.map((d, index) => h('path', { key: kind + '-' + String(index), d }))),
  )
}
