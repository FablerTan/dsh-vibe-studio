/**
 * dsh-vibe-studio — 资产根定位（host kernel）
 *
 * 内容资产固定在 src/assets/（模板 / 技能包，D12）。能力目录怎么挪都不影响这里：
 * kernel 到 src 的深度稳定，所以这是全插件唯一允许「相对本模块」计算仓库路径的点。
 * 能力里的 template.js / skills.js 一律改成 assetsRootOf()，不要各自写相对深度。
 */
import { fileURLToPath } from 'node:url'

/** 内容资产根目录（src/assets/）。 */
export function assetsRootOf() {
  return fileURLToPath(new URL('../../assets/', import.meta.url))
}
