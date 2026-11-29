/**
 * dsh-vibe-studio — 技能文件与文本原语（host kernel，R-107 / 提案 0105）
 *
 * 技能的**读取机制**跨两个能力共用：projects 管项目副本，skills 管中央库与版本。
 * 摘要口径、目录遍历、frontmatter 解析只能有一份（INV-1），所以放在 kernel：
 *   - `parseFrontmatter` / `stripFrontmatter` / `withVersion`：极简 YAML frontmatter（不引依赖，INV-4）；
 *   - `digestOfSkillFiles`：整目录摘要（相对路径 + 内容，乐观并发用；文本与二进制同一口径）；
 *   - `listSkillFiles`：目录遍历 → 相对路径 + Buffer + 大小 + 文本 / 二进制标记。
 *
 * 纪律：只读、不建目录、不写盘；隐藏文件（`.` 开头，含 `.history`）与缓存 / 依赖一律排除；
 * 不跟随符号链接（避免把技能目录之外的内容读进摘要）。
 */
import { createHash } from 'node:crypto'
import { lstat, readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'

/** 遍历时跳过的目录名（缓存 / 依赖，可再生）。 */
export const EXCLUDED_SEGMENTS = ['node_modules']

/** 遍历时跳过的相对路径（缓存）。 */
export const EXCLUDED_PATHS = ['data/cache']

/** 文本扩展名（其余按内容嗅探；`.svg` / `.json` 这类也按文本展示）。 */
export const TEXT_EXTENSIONS = new Set([
  'md', 'markdown', 'txt', 'text', 'json', 'yaml', 'yml', 'toml', 'ini', 'cfg', 'conf',
  'js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx', 'py', 'rb', 'go', 'rs', 'java', 'kt', 'swift',
  'c', 'h', 'cc', 'cpp', 'hpp', 'cs', 'sh', 'bash', 'zsh', 'fish', 'ps1',
  'html', 'htm', 'css', 'scss', 'less', 'svg', 'xml', 'csv', 'tsv', 'sql', 'gd',
  'gitignore', 'npmrc', 'editorconfig', 'env', 'lock', 'map',
])

/** 明确按二进制处理的扩展名（即使内容是 ASCII 也不当文本编辑器打开）。 */
export const BINARY_EXTENSIONS = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'ico', 'bmp', 'tiff', 'pdf', 'zip', 'gz', 'tar',
  '7z', 'rar', 'woff', 'woff2', 'ttf', 'otf', 'mp3', 'wav', 'ogg', 'mp4', 'webm', 'mov',
  'wasm', 'exe', 'dll', 'so', 'dylib', 'bin', 'dat', 'db', 'sqlite', 'psd', 'sketch',
])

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
 * 把 `SKILL.md` 的 version 行改写成给定值（没有 version 行时插到 name 之后）。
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

/**
 * 整目录摘要：按相对路径排序后对 `rel\0content\0` 取 sha256。
 * content 是 string 或 Buffer（文本与二进制同一口径，INV-1）。
 * @param {Array<{ rel: string, content: string | Buffer }>} files
 * @returns {string}
 */
export function digestOfSkillFiles(files) {
  const hash = createHash('sha256')
  const ordered = [...(Array.isArray(files) ? files : [])].sort((left, right) => left.rel.localeCompare(right.rel))
  for (const file of ordered) {
    hash.update(file.rel)
    hash.update('\0')
    hash.update(file.content)
    hash.update('\0')
  }
  return hash.digest('hex')
}

/** 单文件 sha256（版本清单用）。 */
export function digestOfContent(content) {
  return createHash('sha256').update(content).digest('hex')
}

/** 扩展名（小写，不含点）。 */
export function extensionOf(rel) {
  const name = String(rel ?? '').split('/').pop()
  const at = name.lastIndexOf('.')
  if (at <= 0) return name.toLowerCase() === 'dockerfile' ? '' : ''
  return name.slice(at + 1).toLowerCase()
}

/**
 * 文本 / 二进制判定：已知文本扩展名优先；已知二进制扩展名直接判二进制；
 * 其余按内容嗅探（含 NUL → 二进制；UTF-8 往返不一致 → 二进制）。
 * @param {string} rel
 * @param {Buffer} buffer
 */
export function isBinaryFile(rel, buffer) {
  const ext = extensionOf(rel)
  if (TEXT_EXTENSIONS.has(ext)) return false
  if (BINARY_EXTENSIONS.has(ext)) return true
  const size = Math.min(buffer.length, 8192)
  for (let index = 0; index < size; index += 1) {
    if (buffer[index] === 0) return true
  }
  const slice = buffer.subarray(0, size)
  return Buffer.from(slice.toString('utf8'), 'utf8').compare(slice) !== 0
}

/** lstat 包装：不存在返回 null，其它错误原样抛。 */
export async function pathInfo(path) {
  try {
    return await lstat(path)
  } catch (error) {
    if (error !== null && typeof error === 'object' && error.code === 'ENOENT') return null
    throw error
  }
}

/**
 * 列一个技能目录的全部文件（不跟随符号链接；隐藏文件 / 缓存 / 依赖排除）。
 * @param {string} dir 技能目录绝对路径
 * @returns {Promise<Array<{ rel: string, content: Buffer, size: number, binary: boolean }>>}
 */
export async function listSkillFiles(dir) {
  const out = []
  async function walk(current, prefix) {
    let entries
    try {
      entries = await readdir(current, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.') || entry.name === '.DS_Store') continue
      if (EXCLUDED_SEGMENTS.includes(entry.name)) continue
      const rel = prefix === '' ? entry.name : prefix + '/' + entry.name
      if (EXCLUDED_PATHS.includes(rel)) continue
      if (entry.isSymbolicLink()) continue
      const full = join(current, entry.name)
      if (entry.isDirectory()) {
        await walk(full, rel)
        continue
      }
      if (!entry.isFile()) continue
      let content
      try {
        content = await readFile(full)
      } catch {
        continue
      }
      out.push({ rel, content, size: content.length, binary: isBinaryFile(rel, content) })
    }
  }
  await walk(dir, '')
  out.sort((left, right) => left.rel.localeCompare(right.rel))
  return out
}

/**
 * 列目录树（含空目录；符号链接只在页面上标记，不下钻）。
 * @param {string} dir
 * @returns {Promise<{ tree: Array<Record<string, any>>, files: Array<{ rel: string, content: Buffer, size: number, binary: boolean }> }>}
 */
export async function readSkillTree(dir) {
  const tree = []
  const files = []
  async function walk(current, prefix) {
    let entries
    try {
      entries = await readdir(current, { withFileTypes: true })
    } catch {
      return
    }
    entries.sort((left, right) => left.name.localeCompare(right.name))
    for (const entry of entries) {
      if (entry.name.startsWith('.') || entry.name === '.DS_Store') continue
      if (EXCLUDED_SEGMENTS.includes(entry.name)) continue
      const rel = prefix === '' ? entry.name : prefix + '/' + entry.name
      if (EXCLUDED_PATHS.includes(rel)) continue
      const full = join(current, entry.name)
      if (entry.isSymbolicLink()) {
        tree.push({ rel, type: 'symlink', size: 0, binary: false })
        continue
      }
      if (entry.isDirectory()) {
        tree.push({ rel, type: 'dir', size: 0, binary: false })
        await walk(full, rel)
        continue
      }
      if (!entry.isFile()) continue
      let content
      try {
        content = await readFile(full)
      } catch {
        continue
      }
      const binary = isBinaryFile(rel, content)
      tree.push({ rel, type: 'file', size: content.length, binary })
      files.push({ rel, content, size: content.length, binary })
    }
  }
  await walk(dir, '')
  return { tree, files }
}
