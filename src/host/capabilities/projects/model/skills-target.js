/**
 * dsh-vibe-studio — 技能落点解析（host projects Model 层，R-110 / 提案 0108）
 *
 * 「技能落点」= 一个目录里 `.agents/skills/`（被管理项目则用模板 `skills.dir`）的宿主目录。它**不是**
 * 「被管理项目」：落点可以是任意目录，`vibe-studio.json` 只是把它从默认落点升级成模板落点（INV-10 不变）。
 *
 * 解析规则（提案 0108 §9 第 2 项）：
 *  1. 从给点目录开始**向上**找最近的 `vibe-studio.json`（有界 32 层）；
 *  2. 上溯遇到 git 根（含 `.git`）即停——再往上不属于这个仓库，技能不该装到别人的仓里；
 *  3. 都没有 → 用最近的 git 根，仍没有 → 用给点目录本身。
 *
 * 这里只读 manifest 与目录存在性，**不解析模板**：模板元数据仍由 `controller/operations.js` 的
 * `loadTemplateMeta` 读（INV-1 单一实现源），本文件不复制脚手架规则。
 */
import { stat } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { readManifest } from './manifest.js'

/** 未纳管目录的默认落点（相对目录根）：DSH 自身也会扫描 `<项目根>/.agents/skills`。 */
export const AGENTS_SKILLS_REL = '.agents/skills'

/** 上溯层数上限：防异常深目录把解析拖长，也防误认很远的祖先仓库。 */
export const MAX_SKILL_ROOT_WALK = 32

/** 目录存在且是目录（落点不存在按 false，不抛）。 */
export async function directoryExists(path) {
  try {
    const info = await stat(path)
    return info.isDirectory()
  } catch {
    return false
  }
}

/**
 * 解析技能落点根。
 *
 * @param {string} start 起始目录（绝对路径；可以是子目录）
 * @returns {Promise<{ root: string, manifest: Record<string, any> | null, managed: boolean, depth: number, gitRoot: boolean }>}
 *   `root` 是落点根（被管理项目根 / git 根 / 起始目录），`depth` 是上溯层数（0 = 起始目录就是根）。
 */
export async function resolveSkillsRoot(start) {
  const origin = resolve(start)
  let current = origin
  let fallback = ''
  let fallbackDepth = 0
  for (let depth = 0; depth < MAX_SKILL_ROOT_WALK; depth += 1) {
    let found = null
    try {
      found = await readManifest(current)
    } catch {
      // manifest 坏了不等于目录可用：继续向上找，坏 manifest 的错误留给检视面报。
      found = null
    }
    if (found !== null) {
      return { root: current, manifest: found.manifest, managed: true, depth, gitRoot: false }
    }
    if (fallback === '' && (await directoryExists(join(current, '.git')))) {
      fallback = current
      fallbackDepth = depth
      // 遇 git 根即停：再往上是别人的仓库，技能不该落到那里。
      break
    }
    const parent = dirname(current)
    if (parent === current) break
    current = parent
  }
  if (fallback !== '') {
    return { root: fallback, manifest: null, managed: false, depth: fallbackDepth, gitRoot: true }
  }
  return { root: origin, manifest: null, managed: false, depth: 0, gitRoot: false }
}
