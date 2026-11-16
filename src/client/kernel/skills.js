/**
 * dsh-vibe-studio — client kernel：技能条目的归一化（R-79 / 提案 0075）
 *
 * 技能清单来自 host 的只读读面（projects 的 `projectSkills`）——sketches 随 `GET /sketches/item`
 * 增量拿到，tasks 走 `GET /tasks/skills`。两边消费的是**同一个条目形状**，归一化只留这一份：
 * 缺 id 的条目跳过、缺名称回落 id，坏条目不让整份清单失败（INV-1 / INV-3）。
 *
 * 本文件不碰 React / DOM / HTTP。
 */

/**
 * @param {unknown} raw 单条技能（host 读面原样）
 * @returns {{ id: string, name: string, description: string, whenToUse: string } | null}
 */
function normalizeSkillEntry(raw) {
  const record = asRecord(raw)
  if (record === undefined) return null
  const id = asString(record.id).trim()
  if (id === '') return null
  return {
    id,
    name: asString(record.name).trim() || id,
    description: asString(record.description).trim(),
    whenToUse: asString(record.whenToUse).trim(),
  }
}

/**
 * @param {unknown} raw 技能数组
 * @returns {Array<{ id: string, name: string, description: string, whenToUse: string }>}
 */
function normalizeSkillList(raw) {
  const list = []
  for (const item of Array.isArray(raw) ? raw : []) {
    const skill = normalizeSkillEntry(item)
    if (skill !== null) list.push(skill)
  }
  return list
}
