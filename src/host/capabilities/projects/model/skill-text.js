/**
 * dsh-vibe-studio — 技能文本解析（host projects Model 层，0090 / R-91 迁入）
 *
 * 从 kernel 的技能直发模块迁来：直发 provider 退役后，只有 projects 读写技能副本，
 * frontmatter 解析不再跨能力，放回能力目录（kernel 只留跨能力机制）。
 *
 * 极简 YAML frontmatter 解析：只取单行标量（`name` / `version` / `description` / `whenToUse`），
 * 不引 YAML 依赖（INV-4）。技能资产由本仓维护，不需要完整 YAML。
 */

/**
 * @param {string} text
 * @returns {Record<string, string>}
 */
export function parseFrontmatter(text) {
  const match = String(text ?? '').match(/^---\r?\n([\s\S]*?)\r?\n---/)
  if (match === null) return {}
  const out = {}
  for (const line of match[1].split(/\r?\n/)) {
    const at = line.indexOf(':')
    if (at <= 0) continue
    const key = line.slice(0, at).trim()
    if (key === '' || key.startsWith('-')) continue
    let value = line.slice(at + 1).trim()
    if (value.length >= 2 && ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))) {
      value = value.slice(1, -1)
    }
    out[key] = value
  }
  return out
}

/** 去掉 frontmatter，只留正文（正文才是给模型看的指令）。 */
export function stripFrontmatter(text) {
  const match = String(text ?? '').match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/)
  const raw = String(text ?? '')
  if (match === null) return raw.trim()
  return raw.slice(match[0].length).trim()
}

/**
 * 把副本的 version 行改写成项目定制标记（`<id>+<基线>`）；没有 version 行时插到 name 之后。
 * 只改 frontmatter，正文原样保留。
 * @param {string} text
 * @param {string} version
 * @returns {string}
 */
export function withVersion(text, version) {
  const raw = String(text ?? '')
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  if (match === null) return raw
  const head = match[1]
  const next = /^version:.*$/m.test(head)
    ? head.replace(/^version:.*$/m, 'version: ' + version)
    : head.replace(/^name:.*$/m, (line) => line + '\nversion: ' + version)
  return raw.slice(0, match.index) + '---\n' + next + '\n---' + raw.slice(match.index + match[0].length)
}