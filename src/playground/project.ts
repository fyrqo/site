/**
 * An example's files as something to keep: a link that holds them (compressed in the address's hash), a zip, a
 * folder on disk, and the sizes the Islands tab shows. Browser APIs only (CompressionStream, Blob, the File System
 * Access API where there is one).
 */
import { STRICT_OPTIONS } from 'fyrqo-src/config/defaults.ts'
import { nameProblem } from './files.ts'
import type { Files } from './protocol.ts'

/** What a shared link holds. */
export interface Shared {
  example: string
  files: Files
  /** Folders that hold no file yet. */
  folders?: string[]
  open: string
}

type Bytes = Uint8Array<ArrayBuffer>

const toBase64Url = (bytes: Bytes): string => {
  let text = ''
  for (const b of bytes) text += String.fromCharCode(b)
  return btoa(text).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}
const fromBase64Url = (text: string): Bytes => {
  const raw = atob(text.replaceAll('-', '+').replaceAll('_', '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}
const through = async (
  bytes: Bytes,
  stream: CompressionStream | DecompressionStream,
): Promise<Bytes> =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer())

/** The most a shared link may unpack to, and the most files it may hold: past them it is refused. */
export const SHARED_MAX_BYTES = 2 * 1024 * 1024
export const SHARED_MAX_FILES = 300

/** Unpacks deflated bytes, stopping (undefined) past `limit` bytes: a small link can't unpack to a frozen tab. */
async function inflate(bytes: Bytes, limit: number): Promise<Bytes | undefined> {
  const reader = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'))
    .getReader()
  const parts: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > limit) {
      await reader.cancel()
      return undefined
    }
    parts.push(value)
  }
  const out = new Uint8Array(size)
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.byteLength
  }
  return out
}

/** Whether `path` is a relative path of the project, each segment a name a file can have. */
export function safePath(path: string): boolean {
  if (!path || path.startsWith('/') || path.includes('\\')) return false
  return path.split('/').every((segment) => nameProblem(segment, []) === '')
}

/** The `#code=` part of a link that opens these files. */
export async function encodeShared(shared: Shared): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(shared))
  return `code=${toBase64Url(await through(bytes, new CompressionStream('deflate-raw')))}`
}

/** Why a shared link could not be opened. */
export type SharedRefusal = 'damaged' | 'too large' | 'bad paths'

/**
 * The files of a `#code=` hash: undefined when it holds none, a refusal when it is damaged, unpacks past
 * SHARED_MAX_BYTES, holds more than SHARED_MAX_FILES, or names a path outside the project.
 */
export async function decodeShared(hash: string): Promise<Shared | SharedRefusal | undefined> {
  const code = new URLSearchParams(hash.replace(/^#/, '')).get('code')
  if (!code) return undefined
  let json: unknown
  try {
    const bytes = await inflate(fromBase64Url(code), SHARED_MAX_BYTES)
    if (!bytes) return 'too large'
    json = JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return 'damaged'
  }
  if (typeof json !== 'object' || json === null) return 'damaged'
  const example: unknown = Reflect.get(json, 'example')
  const open: unknown = Reflect.get(json, 'open')
  const raw: unknown = Reflect.get(json, 'files')
  if (
    typeof example !== 'string' ||
    typeof open !== 'string' ||
    typeof raw !== 'object' ||
    raw === null
  )
    return 'damaged'
  const files: Files = {}
  for (const [k, v] of Object.entries(raw)) if (typeof v === 'string') files[k] = v
  const dirs: unknown = Reflect.get(json, 'folders')
  const folders = Array.isArray(dirs) ? dirs.filter((d): d is string => typeof d === 'string') : []
  if (Object.keys(files).length + folders.length > SHARED_MAX_FILES) return 'too large'
  if (![...Object.keys(files), ...folders].every(safePath)) return 'bad paths'
  return { example, open, files, folders }
}

/** Bytes of a text, and of its gzip: what a module weighs on the wire. */
export async function sizes(text: string): Promise<{ raw: number; gzip: number }> {
  const bytes = new TextEncoder().encode(text)
  return {
    raw: bytes.byteLength,
    gzip: (await through(bytes, new CompressionStream('gzip'))).byteLength,
  }
}

/**
 * The files a downloaded example needs besides its own to install and run: a package.json, a tsconfig.json with the
 * options `fyrqo build` requires, and a fyrqo.config.ts. The examples use what only the TypeScript runtime runs
 * (stores, dates, regular expressions), so the config says the app is not portable to the Rust one: without it the
 * build refuses them.
 */
export function projectFiles(name: string, files: Files, version: string): Files {
  const out: Files = { ...files }
  // Always this one: a shared link's own package.json could carry install scripts.
  out['package.json'] = `${JSON.stringify(
    {
      name,
      private: true,
      type: 'module',
      scripts: { dev: 'fyrqo dev', build: 'fyrqo build', preview: 'fyrqo preview' },
      dependencies: { fyrqo: `^${version}` },
    },
    null,
    2,
  )}\n`
  out['tsconfig.json'] ??= `${JSON.stringify(
    {
      compilerOptions: {
        jsx: 'preserve',
        jsxImportSource: 'fyrqo',
        ...Object.fromEntries(STRICT_OPTIONS.map((o) => [o, true])),
        module: 'preserve',
        moduleResolution: 'bundler',
        allowImportingTsExtensions: true,
        noEmit: true,
      },
      include: ['src', '.fyrqo/types', '*.ts'],
    },
    null,
    2,
  )}\n`
  out['fyrqo.config.ts'] ??=
    "import { defineConfig } from 'fyrqo/config'\n\n// TypeScript runtime only: the playground's examples are not checked against the Rust runtime's subset.\nexport default defineConfig({ portable: false })\n"
  return out
}

// ---- Zip (stored, no compression: the files are small and every unzip tool reads it) ----

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff
  for (const b of bytes) c = (CRC_TABLE[(c ^ b) & 0xff] ?? 0) ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

/** A zip of the files, in one folder named `root`, with the empty `folders` as entries of their own. */
export function zip(root: string, files: Files, folders: string[] = []): Blob {
  const encoder = new TextEncoder()
  const parts: Bytes[] = []
  const central: Bytes[] = []
  let offset = 0
  const now = new Date()
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()
  const entries: [string, string][] = [
    ...Object.entries(files),
    ...folders.map((d): [string, string] => [`${d}/`, '']),
  ]
  for (const [path, text] of entries.sort(([a], [b]) => a.localeCompare(b))) {
    const name = encoder.encode(`${root}/${path}`)
    const data = encoder.encode(text)
    const crc = crc32(data)
    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, 0x04034b50, true)
    local.setUint16(4, 20, true)
    local.setUint16(6, 0x0800, true) // names are UTF-8
    local.setUint16(10, time, true)
    local.setUint16(12, date, true)
    local.setUint32(14, crc, true)
    local.setUint32(18, data.byteLength, true)
    local.setUint32(22, data.byteLength, true)
    local.setUint16(26, name.byteLength, true)
    const entry = new DataView(new ArrayBuffer(46))
    entry.setUint32(0, 0x02014b50, true)
    entry.setUint16(4, 20, true)
    entry.setUint16(6, 20, true)
    entry.setUint16(8, 0x0800, true)
    entry.setUint16(12, time, true)
    entry.setUint16(14, date, true)
    entry.setUint32(16, crc, true)
    entry.setUint32(20, data.byteLength, true)
    entry.setUint32(24, data.byteLength, true)
    entry.setUint16(28, name.byteLength, true)
    entry.setUint32(42, offset, true)
    parts.push(new Uint8Array(local.buffer), name, data)
    central.push(new Uint8Array(entry.buffer), name)
    offset += 30 + name.byteLength + data.byteLength
  }
  const size = central.reduce((n, p) => n + p.byteLength, 0)
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true)
  end.setUint16(8, central.length / 2, true)
  end.setUint16(10, central.length / 2, true)
  end.setUint32(12, size, true)
  end.setUint32(16, offset, true)
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' })
}

/** The File System Access API's folder picker, where the browser has it (Chromium). */
interface DirectoryHandle {
  getDirectoryHandle(name: string, options: { create: boolean }): Promise<DirectoryHandle>
  getFileHandle(
    name: string,
    options: { create: boolean },
  ): Promise<{
    createWritable(): Promise<{ write(data: string): Promise<void>; close(): Promise<void> }>
  }>
}
const isDirectoryHandle = (v: unknown): v is DirectoryHandle =>
  typeof v === 'object' && v !== null && 'getDirectoryHandle' in v && 'getFileHandle' in v

/** Whether the browser can write a folder (otherwise the zip is the way). */
export const canWriteFolder = (): boolean =>
  typeof Reflect.get(globalThis, 'showDirectoryPicker') === 'function'

/** Writes the files (and the empty `folders`) into a folder named `root` inside one the reader picks. False when they cancel. */
export async function writeFolder(
  root: string,
  files: Files,
  folders: string[] = [],
): Promise<boolean> {
  const pick: unknown = Reflect.get(globalThis, 'showDirectoryPicker')
  if (typeof pick !== 'function') return false
  let parent: unknown
  try {
    parent = await pick.call(globalThis, { mode: 'readwrite', id: 'fyrqo-playground' })
  } catch {
    return false
  }
  if (!isDirectoryHandle(parent)) return false
  const top = await parent.getDirectoryHandle(root, { create: true })
  for (const [path, text] of Object.entries(files)) {
    const parts = path.split('/')
    const name = parts.pop() ?? path
    let dir = top
    for (const p of parts) dir = await dir.getDirectoryHandle(p, { create: true })
    const writable = await (await dir.getFileHandle(name, { create: true })).createWritable()
    await writable.write(text)
    await writable.close()
  }
  for (const d of folders) {
    let dir = top
    for (const p of d.split('/')) dir = await dir.getDirectoryHandle(p, { create: true })
  }
  return true
}
