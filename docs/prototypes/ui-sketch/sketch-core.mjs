/**
 * ui-sketch 契约内核（验证原型 A1，一次性验证物，不是插件实现）
 *
 * 纯函数、零依赖、无 DOM / 无 node: 内置模块之外的东西 —— 同一份文件给三处消费：
 *   - validate.mjs（Node CLI：校验 + 压缩树 + 自测）
 *   - editor.html（浏览器：意图受限画布编辑器）
 *   - （A2 落地时）`sketches` capability 的 model 层
 *
 * 纪律：受控词表、校验规则、压缩树语法、尺寸档位映射只在这里一份（INV-1 的原型版）；
 * 像素只出现在 SIZE_TIERS，文档里永远不出现坐标。
 */

export const FORMAT = 'ui-sketch/v0';

// ---------------------------------------------------------------- 受控词表

export const ROLES = {
  layout: ['frame', 'sidebar', 'main', 'header', 'footer', 'toolbar', 'section', 'divider'],
  nav: ['nav', 'nav-item', 'tabs', 'tab', 'breadcrumb'],
  text: ['heading', 'text', 'caption', 'code', 'link', 'icon', 'badge', 'avatar', 'stat', 'progress', 'image'],
  data: ['list', 'table', 'card', 'cards', 'tree', 'kv', 'chart'],
  form: ['form', 'field', 'input', 'textarea', 'select', 'checkbox', 'radio', 'switch', 'search', 'slider'],
  action: ['button', 'icon-button', 'menu', 'menu-item', 'dropdown'],
  feedback: ['empty-state', 'alert', 'toast', 'tooltip', 'skeleton'],
};
export const ROLE_SET = new Set(Object.values(ROLES).flat());

/** 结构名类 role：label 是区域名（不渲染成文字）；其余 role 的 label 是真实文案。 */
export const STRUCTURAL_ROLES = new Set([
  'frame', 'sidebar', 'main', 'header', 'footer', 'toolbar', 'section', 'divider',
  'menu', 'nav', 'tabs', 'form', 'cards', 'list', 'table', 'kv', 'tree', 'chart',
  'progress', 'skeleton',
]);

export const DATA_ROLES = new Set(['list', 'table', 'cards', 'kv', 'tree', 'chart']);

export const EMPTY_LABEL_OK = new Set([
  'frame', 'sidebar', 'main', 'header', 'footer', 'toolbar', 'section', 'divider',
  'menu', 'nav', 'tabs', 'form', 'cards',
]);

export const SCREEN_TYPES = ['window', 'panel', 'modal', 'popover', 'page', 'state'];
export const EMPHASIS = ['primary', 'normal', 'muted'];
export const SIZES = ['xs', 'sm', 'md', 'lg', 'xl', 'fit', 'grow'];
export const FLOWS = ['row', 'column'];
export const ALIGNS = ['start', 'center', 'end', 'between'];
export const PLACES = ['header', 'footer', 'left', 'right', 'main', 'aside', 'center', 'overlay'];
export const PLACEMENTS = ['bottom-start', 'bottom-end', 'top-start', 'top-end', 'right-start', 'left-start'];
export const STATE_KEYS = ['default', 'empty', 'loading', 'error', 'disabled'];
export const TRIGGERS = ['click', 'hover', 'submit', 'change', 'escape', 'auto'];
export const DOINGS = ['open', 'navigate', 'close', 'replace'];
export const DATA_KINDS = ['list', 'table', 'cards', 'form', 'kv', 'tree', 'chart', 'text'];

/** 尺寸档位 → 像素（只属于渲染层；元素档位 / 画布档位分开）。 */
export const SIZE_TIERS = {
  xs: { el: 96, screen: 360 },
  sm: { el: 160, screen: 480 },
  md: { el: 240, screen: 640 },
  lg: { el: 360, screen: 900 },
  xl: { el: null, screen: 1100 },
};

export const KEBAB = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

export const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
export const isKebab = (v) => KEBAB.test(String(v ?? ''));

// ---------------------------------------------------------------- 布局投影（纯样式对象）

/** 元素自身在父容器里的尺寸档位 → 内联样式（不含像素坐标）。 */
export function selfSizeStyle(layout) {
  const size = (layout && layout.size) || 'fit';
  const tier = SIZE_TIERS[size];
  if (tier && tier.el) return { width: tier.el + 'px' };
  if (size === 'xl') return { width: '100%' };
  if (size === 'grow') return { flex: '1 1 auto' };
  return { flex: '0 0 auto' };
}

/** 容器的排布意图 → flex 样式。align = 主轴对齐（等价 justify-content）。 */
export function flowStyle(layout) {
  const flow = (layout && layout.flow) || 'column';
  const align = (layout && layout.align) || 'start';
  const justify = { start: 'flex-start', center: 'center', end: 'flex-end', between: 'space-between' }[align] || 'flex-start';
  return { display: 'flex', flexDirection: flow, justifyContent: justify, alignItems: 'stretch' };
}

/** 画面画布档位 → 宽度像素（0 = 自适应）。 */
export function screenWidth(screen) {
  if (screen.type === 'panel') return 340;
  if (screen.type === 'modal') return { xs: 340, sm: 420, md: 560, lg: 720 }[screen.size] || 520;
  if (screen.type === 'popover') return 0;
  return (SIZE_TIERS[screen.size] && SIZE_TIERS[screen.size].screen) || 0;
}

// ---------------------------------------------------------------- 数据便利函数

/** 数据元素的占位行：没有 sample 时按 fields / rows 生成。 */
export function sampleRows(data) {
  const d = data || {};
  if (Array.isArray(d.sample) && d.sample.length) return d.sample;
  const fields = Array.isArray(d.fields) && d.fields.length ? d.fields : ['示例'];
  const n = Math.min(d.rows || 3, 5);
  return Array.from({ length: n }, (_, i) => Object.fromEntries(fields.map((f) => [f, `${f} ${i + 1}`])));
}

/** 按 id 在元素树里找元素。 */
export function findElementById(node, id) {
  if (!node) return null;
  if (node.id === id) return node;
  for (const child of node.children || []) {
    const hit = findElementById(child, id);
    if (hit) return hit;
  }
  return null;
}

/** 调色板默认元素：拖进画布时先给一份可读的默认语义，用户再改。 */
export function defaultElement(role, id) {
  const defaults = {
    frame: { label: '', hint: '容器：把子元素分组' },
    sidebar: { label: '侧栏', hint: '侧栏容器' },
    main: { label: '主区', hint: '主内容容器' },
    header: { label: '页头', hint: '页头容器' },
    footer: { label: '页脚', hint: '页脚容器' },
    toolbar: { label: '工具条', hint: '一排操作' },
    section: { label: '区块', hint: '内容分组' },
    divider: { label: '', hint: '分隔线' },
    heading: { label: '标题', hint: '标题文案' },
    text: { label: '说明文字', hint: '一段说明' },
    caption: { label: '字段名', hint: '小标题 / 字段名' },
    button: { label: '按钮', hint: '点击后做什么' },
    'icon-button': { label: '×', hint: '图标按钮' },
    dropdown: { label: '下拉', hint: '点开后出现菜单' },
    'menu-item': { label: '菜单项', hint: '一项操作' },
    input: { label: '占位示例', hint: '文本输入' },
    textarea: { label: '多行文本', hint: '多行输入' },
    checkbox: { label: '启用', hint: '勾选框' },
    switch: { label: '开关', hint: '开关项' },
    badge: { label: '3', hint: '计数徽标' },
    list: { label: '列表', hint: '逐行数据', data: { kind: 'list', fields: ['列表', '状态'], sample: [{ 列表: '示例 A', 状态: '正常' }, { 列表: '示例 B', 状态: '暂停' }] } },
    table: { label: '表格', hint: '带列名的表格', data: { kind: 'table', fields: ['列 1', '列 2'], sample: [{ '列 1': '示例', '列 2': '值' }] } },
    kv: { label: '键值', hint: '键值对', data: { kind: 'kv', fields: ['项', '值'], sample: [{ 项: '键', 值: '值' }] } },
    tree: { label: '树', hint: '文件树 / 层级', data: { kind: 'tree', fields: ['路径'], sample: [{ 路径: 'src/index.js' }] } },
    alert: { label: '提示说明', hint: '警示 / 说明条' },
    'empty-state': { label: '还没有内容', hint: '空态说明' },
    tab: { label: '标签', hint: '一个页签' },
    'nav-item': { label: '导航项', hint: '侧栏一项' },
    link: { label: '链接 →', hint: '跳转入口' },
    image: { label: '图片', hint: '图片占位' },
  };
  const base = defaults[role] || { label: role, hint: `一个 ${role} 元素` };
  const out = { id, role, label: base.label, hint: base.hint };
  if (base.data) out.data = JSON.parse(JSON.stringify(base.data));
  return out;
}

/** 调色板分组（直接取受控词表；拖拽时展示）。 */
export function paletteGroups() {
  return Object.entries(ROLES).map(([group, roles]) => ({ group, roles }));
}

// ---------------------------------------------------------------- 校验

/**
 * 校验一份 ui-sketch 文档。
 * @returns {{ errors: Array<{where: string, message: string}>, warnings: Array<{where: string, message: string}>, stats: object }}
 */
export function validate(doc) {
  const errors = [];
  const warnings = [];
  const err = (where, message) => errors.push({ where, message });
  const warn = (where, message) => warnings.push({ where, message });

  const screens = new Map();
  const elIndex = new Map();
  const screenList = Array.isArray(doc && doc.screens) ? doc.screens : [];
  let elementCount = 0;
  let maxDepth = 0;

  if (!isObj(doc)) return { errors: [{ where: 'doc', message: '顶层必须是对象' }], warnings, stats: {} };

  // ---- 顶层
  if (doc.format !== FORMAT) err('format', `format 必须是 "${FORMAT}"（当前 ${JSON.stringify(doc.format)}）`);
  if (!doc.name || !KEBAB.test(String(doc.name))) err('name', 'name 必须是 kebab-case 语义 id');
  if (!doc.title || !String(doc.title).trim()) warn('title', '建议给 sketch 一个 title（人读的名字）');
  if (!isObj(doc.style)) {
    err('style', '缺少 style 风格锚点（density / radius / accent / reference）');
  } else {
    const st = doc.style;
    if (!['compact', 'comfortable', 'spacious'].includes(st.density)) {
      err('style.density', `density 必须属于 compact | comfortable | spacious（当前 ${JSON.stringify(st.density)}）`);
    }
    if (!['sharp', 'soft', 'round'].includes(st.radius)) {
      err('style.radius', `radius 必须属于 sharp | soft | round（当前 ${JSON.stringify(st.radius)}）`);
    }
    if (!isObj(st.accent) || !st.accent.hue) err('style.accent', 'accent 至少要有 hue（主色语义）与 usage（用在哪）');
    else if (!st.accent.usage) warn('style.accent.usage', 'accent 建议写明 usage（主色用在哪）');
    if (!st.reference || !String(st.reference).trim()) warn('style.reference', '建议写一句人话风格参考（如「参考 VS Code 侧栏」）');
  }
  if (!screenList.length) err('screens', '至少要有一个画面');

  // ---- 画面：先登记全部 id（动作 / 锚点允许前向引用）
  for (const [i, scr] of screenList.entries()) {
    const at = `screens[${i}]`;
    if (!isObj(scr)) {
      err(at, '画面必须是对象');
      continue;
    }
    const sid = scr.id;
    if (!sid || !KEBAB.test(String(sid))) err(`${at}.id`, `画面 id 必须是 kebab-case 语义 id（当前 ${JSON.stringify(sid)}）`);
    if (screens.has(sid)) err(`${at}.id`, `画面 id 重复：${sid}`);
    if (sid) screens.set(sid, scr);
  }

  const anchorChecks = [];
  const stateChecks = [];

  for (const [i, scr] of screenList.entries()) {
    const at = `screens[${i}]`;
    if (!isObj(scr)) continue;
    const sid = scr.id;
    if (!SCREEN_TYPES.includes(scr.type)) {
      err(`${at}.type`, `画面类型必须是 ${SCREEN_TYPES.join(' | ')}（当前 ${JSON.stringify(scr.type)}）`);
    }
    if (!scr.title || !String(scr.title).trim()) err(`${at}.title`, '画面标题不能为空');
    if (!scr.intent || !String(scr.intent).trim()) warn(`${at}.intent`, '建议写一句画面意图（这个画面解决什么）');
    if (scr.size != null && !SIZES.includes(scr.size)) err(`${at}.size`, `size 必须是 ${SIZES.join(' | ')}`);

    if (scr.type === 'state') {
      if (!scr.target) err(`${at}.target`, 'state 画面必须用 target 指向被变体的画面');
      else if (!screens.has(scr.target)) err(`${at}.target`, `target 指向不存在的画面：${scr.target}`);
      if (!STATE_KEYS.includes(scr.state)) err(`${at}.state`, `state 画面必须声明 state（${STATE_KEYS.join(' | ')}）`);
      if (!Array.isArray(scr.applyTo) || !scr.applyTo.length) {
        err(`${at}.applyTo`, 'state 画面必须用 applyTo 声明它作用在 target 的哪些元素上（元素 id 数组）');
      } else {
        scr.applyTo.forEach((eid, j) =>
          stateChecks.push({ at: `${at}.applyTo[${j}]`, eid, sid: scr.target, state: scr.state }),
        );
      }
      if (scr.root) walkScreen(scr, at);
    } else {
      if (!scr.root) err(`${at}.root`, '画面缺少 root（元素树根）');
      else walkScreen(scr, at);
      if (scr.type === 'popover') {
        if (!scr.anchor) err(`${at}.anchor`, 'popover 画面必须声明 anchor（形如 "workbench/btn-filter"）');
        else {
          const [asid, aeid] = String(scr.anchor).split('/');
          if (!asid || !aeid) err(`${at}.anchor`, 'anchor 必须形如 "<画面 id>/<元素 id>"');
          else anchorChecks.push({ at: `${at}.anchor`, sid: asid, eid: aeid });
        }
        if (scr.placement && !PLACEMENTS.includes(scr.placement)) {
          err(`${at}.placement`, `placement 必须是 ${PLACEMENTS.join(' | ')}`);
        }
      }
    }

    function walkScreen(screen, prefix) {
      const root = screen.root;
      if (!isObj(root)) {
        err(`${prefix}.root`, 'root 必须是元素对象');
        return;
      }
      if (!elIndex.has(sid)) elIndex.set(sid, new Map());
      walkElement(root, `${prefix}.root`, 1, sid);
    }
  }

  // 元素都登记完之后再复查锚点（允许 popover 声明在锚点画面之前）
  for (const c of anchorChecks) {
    if (!screens.has(c.sid)) err(c.at, `anchor 指向不存在的画面：${c.sid}`);
    else if (!(elIndex.get(c.sid) && elIndex.get(c.sid).has(c.eid))) {
      err(c.at, `anchor 指向的画面里没有元素：${c.sid}/${c.eid}`);
    }
  }

  // 元素都登记完之后，复查 state 画面的 applyTo 是否落在真实元素上、且元素声明了对应状态
  for (const c of stateChecks) {
    const targetEl = elIndex.get(c.sid) && elIndex.get(c.sid).get(c.eid);
    if (!targetEl) err(c.at, `applyTo 指向 target 画面里没有的元素：${c.sid}/${c.eid}`);
    else if (!(targetEl.states && targetEl.states[c.state])) {
      err(c.at, `applyTo 的元素 ${c.eid} 没有声明 states.${c.state}（state 画面与元素状态必须对应）`);
    }
  }

  function walkElement(el, at, depth, screenId) {
    if (!isObj(el)) {
      err(at, '元素必须是对象');
      return;
    }
    elementCount += 1;
    maxDepth = Math.max(maxDepth, depth);
    const eid = el.id;
    if (!eid || !KEBAB.test(String(eid))) err(`${at}.id`, `元素 id 必须是 kebab-case（当前 ${JSON.stringify(eid)}）`);
    if (eid) {
      const m = elIndex.get(screenId) || new Map();
      if (m.has(eid)) err(`${at}.id`, `画面 ${screenId} 内元素 id 重复：${eid}`);
      m.set(eid, el);
      elIndex.set(screenId, m);
    }
    if (!ROLE_SET.has(el.role)) {
      err(`${at}.role`, `role 不在受控词表内：${JSON.stringify(el.role)}（词表见 sketch-core.mjs 顶部 ROLES）`);
    }
    if (typeof el.label !== 'string') err(`${at}.label`, 'label 必须是字符串（真实文案；容器可为空串）');
    else if (!el.label.trim() && !EMPTY_LABEL_OK.has(el.role)) {
      err(`${at}.label`, `role=${el.role} 的 label 不能为空（写用户看到的真实文案）`);
    }
    if (!el.hint || !String(el.hint).trim()) err(`${at}.hint`, '每个元素都要有一句人话 hint（这个元素是干什么的）');
    if (el.emphasis != null && !EMPHASIS.includes(el.emphasis)) {
      err(`${at}.emphasis`, `emphasis 必须是 ${EMPHASIS.join(' | ')}（缺省 normal）`);
    }
    if (el.selected != null && typeof el.selected !== 'boolean') warn(`${at}.selected`, 'selected 建议用布尔值');
    if (el.elements) err(`${at}.elements`, '元素层级必须用 children 嵌套表达，禁止平铺数组');
    if (el.children != null && !Array.isArray(el.children)) err(`${at}.children`, 'children 必须是数组');

    if (el.layout != null) {
      if (!isObj(el.layout)) err(`${at}.layout`, 'layout 必须是对象');
      else {
        const l = el.layout;
        if (l.flow != null && !FLOWS.includes(l.flow)) err(`${at}.layout.flow`, `flow 必须是 ${FLOWS.join(' | ')}`);
        if (l.align != null && !ALIGNS.includes(l.align)) err(`${at}.layout.align`, `align 必须是 ${ALIGNS.join(' | ')}`);
        if (l.size != null && !SIZES.includes(l.size)) err(`${at}.layout.size`, `size 必须是 ${SIZES.join(' | ')}`);
        if (l.place != null && !PLACES.includes(l.place)) err(`${at}.layout.place`, `place 必须是 ${PLACES.join(' | ')}`);
      }
    }

    if (el.data != null) {
      if (!isObj(el.data)) err(`${at}.data`, 'data 必须是对象');
      else {
        const d = el.data;
        if (!DATA_KINDS.includes(d.kind)) err(`${at}.data.kind`, `data.kind 必须是 ${DATA_KINDS.join(' | ')}`);
        if (d.fields != null && (!Array.isArray(d.fields) || d.fields.some((f) => typeof f !== 'string' || !f))) {
          err(`${at}.data.fields`, 'data.fields 必须是非空字符串数组（列名 / 字段名）');
        }
        if (d.sample != null) {
          if (!Array.isArray(d.sample) || !d.sample.length) err(`${at}.data.sample`, 'data.sample 必须是非空数组');
          else {
            if (d.sample.length > 3) warn(`${at}.data.sample`, '示例数据建议 1~2 条，超过 3 条会稀释意图');
            if (Array.isArray(d.fields) && d.fields.length) {
              const extra = new Set();
              for (const row of d.sample) {
                if (!isObj(row)) {
                  err(`${at}.data.sample`, 'sample 的每一行必须是对象（键 = fields 里的字段名）');
                  continue;
                }
                for (const k of Object.keys(row)) if (!d.fields.includes(k)) extra.add(k);
              }
              if (extra.size) err(`${at}.data.sample`, `sample 里出现 fields 没有声明的键：${[...extra].join(', ')}`);
            }
          }
        }
        if (d.rows != null && (!Number.isInteger(d.rows) || d.rows < 1)) warn(`${at}.data.rows`, 'data.rows 建议是正整数（预期行数）');
      }
    }

    if (el.states != null) {
      if (!isObj(el.states)) err(`${at}.states`, 'states 必须是对象');
      else {
        for (const [k, v] of Object.entries(el.states)) {
          if (!STATE_KEYS.includes(k)) err(`${at}.states.${k}`, `未知状态键（预留：${STATE_KEYS.join(' | ')}）`);
          if (k !== 'default' && (!isObj(v) || typeof v.label !== 'string')) {
            err(`${at}.states.${k}`, '状态值必须是 { label, hint? } 对象');
          }
        }
      }
    }

    if (el.actions != null) {
      if (!Array.isArray(el.actions)) err(`${at}.actions`, 'actions 必须是数组（每项 {trigger, do, target?}）');
      else {
        el.actions.forEach((a, j) => {
          const aa = `${at}.actions[${j}]`;
          if (!isObj(a)) {
            err(aa, '动作必须是对象');
            return;
          }
          if (!TRIGGERS.includes(a.trigger)) err(`${aa}.trigger`, `trigger 必须是 ${TRIGGERS.join(' | ')}`);
          if (!DOINGS.includes(a.do)) err(`${aa}.do`, `do 必须是 ${DOINGS.join(' | ')}`);
          if (a.do !== 'close') {
            if (!a.target) err(`${aa}.target`, `${a.do} 动作必须指定 target 画面`);
            else if (!screens.has(a.target)) err(`${aa}.target`, `动作目标画面不存在：${a.target}`);
          } else if (a.target && !screens.has(a.target)) {
            err(`${aa}.target`, `close 的目标画面不存在：${a.target}`);
          }
        });
      }
    }

    if (DATA_ROLES.has(el.role) && !el.data) {
      warn(`${at}.data`, `role=${el.role} 是数据型元素，建议声明 data（字段名或 1~2 条示例）`);
    }
    if (depth === 1 && el.layout && el.layout.size) {
      warn(`${at}.layout.size`, 'root 不需要 layout.size（画布档位由画面的 size 声明）');
    }

    for (const child of Array.isArray(el.children) ? el.children : []) {
      walkElement(child, `${at}.children[${child && child.id ? child.id : depth}]`, depth + 1, screenId);
    }
  }

  // ---- 孤立画面（没有任何入口）
  const reachable = new Set();
  const orphanIds = [];
  const queue = [];
  if (!doc.entry) err('entry', '缺少 entry（从哪个画面开始）');
  if (doc.entry) {
    if (!screens.has(doc.entry)) err('entry', `entry 指向不存在的画面：${doc.entry}`);
    else {
      reachable.add(doc.entry);
      queue.push(doc.entry);
    }
  }
  while (queue.length) {
    const sid = queue.shift();
    const scr = screens.get(sid);
    if (!scr) continue;
    const els = elIndex.get(sid) || new Map();
    for (const el of els.values()) {
      for (const a of Array.isArray(el.actions) ? el.actions : []) {
        const t = a.target;
        if (t && screens.has(t) && !reachable.has(t)) {
          reachable.add(t);
          queue.push(t);
        }
      }
    }
  }
  for (const scr of screenList) {
    if (!scr || !scr.id) continue;
    const isStateVariant = scr.type === 'state' && scr.target && reachable.has(scr.target);
    if (scr.id === doc.entry || reachable.has(scr.id) || isStateVariant) continue;
    orphanIds.push(scr.id);
    warn(
      `screens(${scr.id})`,
      '孤立画面：没有任何入口（没有动作指向它，也不是 entry / state 变体）',
    );
  }

  const stats = {
    screens: screenList.length,
    elements: elementCount,
    maxDepth,
    actions: [...elIndex.values()].reduce(
      (n, m) => n + [...m.values()].reduce((k, el) => k + (Array.isArray(el.actions) ? el.actions.length : 0), 0),
      0,
    ),
    reachable: [...reachable],
    orphan: orphanIds,
  };
  return { errors, warnings, stats };
}

// ---------------------------------------------------------------- 压缩树

function q(s) {
  return `"${String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function elementLine(el, depth) {
  const labelKey = STRUCTURAL_ROLES.has(el.role) ? 'name' : null;
  const bits = [`${'  '.repeat(depth)}- [${el.role}#${el.id}]`, labelKey ? `${labelKey}=${q(el.label)}` : q(el.label)];
  if (el.selected) bits.push('selected');
  if (el.emphasis && el.emphasis !== 'normal') bits.push(`emphasis=${el.emphasis}`);
  if (el.layout) {
    const l = el.layout;
    const kv = [];
    if (l.flow) kv.push(`flow=${l.flow}`);
    if (l.align) kv.push(`align=${l.align}`);
    if (l.size) kv.push(`size=${l.size}`);
    if (l.place) kv.push(`place=${l.place}`);
    if (kv.length) bits.push(kv.join(' '));
  }
  if (el.data) {
    const d = el.data;
    let s = `data=${d.kind}`;
    if (d.fields && d.fields.length) s += `[${d.fields.join(',')}]`;
    if (d.sample && d.sample.length) s += `x${d.sample.length} 例:${Object.values(d.sample[0]).join('|')}`;
    bits.push(s);
  }
  if (el.states) {
    const parts = Object.entries(el.states).map(([k, v]) => `${k}:${q(v && v.label)}`);
    bits.push(`states={${parts.join(', ')}}`);
  }
  if (el.actions && el.actions.length) {
    bits.push(`act=${el.actions.map((a) => `${a.trigger}→${a.do}${a.target ? `(${a.target})` : ''}`).join('; ')}`);
  }
  bits.push(`hint=${q(el.hint)}`);
  return bits.join(' ');
}

function collectLines(el, depth, out) {
  out.push(elementLine(el, depth));
  for (const c of el.children || []) collectLines(c, depth + 1, out);
}

function screenLine(scr) {
  const bits = [`[${scr.type}]`, scr.id, q(scr.title), `size=${scr.size || 'fit'}`];
  if (scr.type === 'popover') bits.push(`anchor=${scr.anchor}`, `placement=${scr.placement || 'bottom-start'}`);
  if (scr.type === 'state') bits.push(`target=${scr.target}`, `state=${scr.state}`, `applyTo=${(scr.applyTo || []).join(',')}`);
  return bits.join(' ');
}

export function treeText(doc) {
  const st = doc.style || {};
  const accent = st.accent ? `${st.accent.hue}${st.accent.usage ? `(${st.accent.usage})` : ''}` : '未声明';
  const out = [];
  out.push(`# ui-sketch/v0 · ${doc.title || doc.name} · screens=${doc.screens.length} · entry=${doc.entry}`);
  out.push(`# style: density=${st.density || '未声明'} radius=${st.radius || '未声明'} accent=${accent} ref=${q(st.reference || '未声明')}`);
  out.push(
    '# read: 2 空格缩进 = 父子嵌套；"文案" = 屏幕上可见的真实文案，name="…" = 结构名（不渲染成文字）；flow=row|column；align=start|center|end|between（主轴对齐，等价 CSS justify-content）；size=xs|sm|md|lg|xl|fit|grow（尺寸档位）；place=大致方位注记；emphasis=primary|muted；hint=一句人话；act=触发→动作(目标画面，close 的目标 = 关闭后落到哪一屏)',
  );
  out.push(
    '# screen: [type] id "title" size=… | intent="…"；popover 额外带 anchor/placement；state 带 target/state/applyTo（root 继承 target）',
  );
  out.push('');
  for (const scr of doc.screens) {
    out.push(screenLine(scr));
    if (scr.intent) out.push(`  intent=${q(scr.intent)}`);
    if (scr.root) {
      const body = [];
      collectLines(scr.root, 1, body);
      out.push(...body);
    } else if (scr.type === 'state') {
      out.push(`  root=继承 ${scr.target}（应用 ${scr.state} 变体）`);
    }
    out.push('');
  }
  return out.join('\n').replace(/\n+$/, '\n');
}
