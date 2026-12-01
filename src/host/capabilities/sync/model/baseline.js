/**
 * dsh-vibe-studio — 同步基线（host sync Model 层，R-115 / 提案 0114）
 *
 * 基线 = 「上次成功同步之后，两边各是什么」的那一份文件台账，是三方比较的中间一列：
 *
 *   rel → { sha256, size, etag, mtime }
 *
 *  - `sha256` / `size`：同步那一刻本地内容（拉取前 / 推送后各自校验过）；
 *  - `etag`：同步那一刻远端给的 ETag（`''` = 服务端不提供）；
 *  - `mtime`：同步那一刻本地修改时间（只做展示，不参与判定）。
 *
 * 远端地址变了 → 基线整体作废（不同集合的文件不能拿来比）。
 * 坏文件只降级成空基线并带一条 error（INV-3），不抛到路由。
 */
import { readJsonFile, writeJsonFile } from '../../../kernel/json-file.js'

/** 基线格式（升级时按它判定要不要迁移）。 */
export const BASELINE_FORMAT = 'vibe-sync-baseline/v1'

function asString(value) {
  return typeof value === 'string' ? value : ''
}

function asNumber(value) {
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 ? number : 0
}

/** 空基线。 */
export function emptyBaseline() {
  return { url: '', syncedAt: '', files: new Map() }
}

/**
 * 读基线：`files` 用 Map（rel → 条目），坏条目跳过。
 * @param {{ file: string }} input
 */
export async function readBaseline(input) {
  const { value, error } = await readJsonFile(input?.file ?? '', { format: BASELINE_FORMAT, url: '', syncedAt: '', files: {} })
  const files = new Map()
  const raw = value.files !== null && typeof value.files === 'object' && !Array.isArray(value.files) ? value.files : {}
  for (const [rel, item] of Object.entries(raw)) {
    if (typeof rel !== 'string' || rel === '' || item === null || typeof item !== 'object') continue
    files.set(rel, {
      sha256: asString(item.sha256),
      size: asNumber(item.size),
      etag: asString(item.etag),
      mtime: asString(item.mtime),
    })
  }
  return {
    baseline: { url: asString(value.url), syncedAt: asString(value.syncedAt), files },
    error,
  }
}

/** 写基线（rel 排序后落盘，便于人工 diff 与稳定快照）。 */
export async function writeBaseline(input) {
  const files = input?.files instanceof Map ? input.files : new Map()
  const out = {}
  for (const rel of [...files.keys()].sort((left, right) => left.localeCompare(right))) {
    out[rel] = files.get(rel)
  }
  await writeJsonFile(input?.file ?? '', {
    format: BASELINE_FORMAT,
    url: asString(input?.url),
    syncedAt: asString(input?.syncedAt),
    files: out,
  })
}

/** 判定一条基线条目是否还能用（换集合 / 换设备后不能比）。 */
export function baselineMatches(baseline, url) {
  return baseline !== null && typeof baseline === 'object' && asString(baseline.url) === asString(url)
}
