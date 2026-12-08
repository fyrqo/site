/**
 * Turns TypeScript/TSX examples into plain JavaScript/JSX for the docs' TSX ⇄ JSX switch.
 * Type syntax is cut out of the original text, so formatting and comments stay exactly as written.
 */
import MagicString from 'magic-string'
import { parseSync } from 'oxc-parser'

interface Node {
  type: string
  start: number
  end: number
  [key: string]: unknown
}

const isNode = (v: unknown): v is Node =>
  !!v && typeof v === 'object' && typeof (v as Node).type === 'string'

/** Node types that are entirely TypeScript and disappear. */
const DROP = new Set([
  'TSTypeAnnotation',
  'TSTypeParameterDeclaration',
  'TSTypeParameterInstantiation',
  'TSInterfaceDeclaration',
  'TSTypeAliasDeclaration',
  'TSDeclareFunction',
  'TSModuleDeclaration',
])

/**
 * Docs often show part of a file: bare JSX, or the body of a component. Those are parsed
 * inside a wrapper that is removed again afterwards.
 */
const WRAPPERS: [string, string][] = [
  ['', ''],
  ['<>\n', '\n</>'],
  ['function __snippet() {\n', '\n}'],
]

/** Removes TypeScript syntax from `code`. Throws if the input or the result does not parse. */
export function stripTypes(code: string, filename = 'example.tsx'): string {
  let first: Error | null = null
  for (const [before, after] of WRAPPERS) {
    try {
      const out = stripProgram(before + code + after, filename)
      if (!out.startsWith(before) || !out.endsWith(after)) continue
      return out.slice(before.length, out.length - after.length)
    } catch (e) {
      first ??= e as Error
    }
  }
  throw first as Error
}

function stripProgram(code: string, filename: string): string {
  const parsed = parseSync(filename, code)
  if (parsed.errors.length > 0) throw new Error(`${filename}: ${parsed.errors[0]?.message}`)
  const s = new MagicString(code)
  const removed: [number, number][] = []
  const cut = (start: number, end: number): void => {
    if (end <= start || removed.some(([a, b]) => start >= a && end <= b)) return
    s.remove(start, end)
    removed.push([start, end])
  }
  /** Removes an item from a comma-separated list, with the comma that follows (or precedes) it. */
  const cutListItem = (list: Node[], i: number): void => {
    const node = list[i] as Node
    const next = list[i + 1]
    const prev = list[i - 1]
    if (next) cut(node.start, next.start)
    else if (prev) cut(prev.end, node.end)
    else cut(node.start, node.end)
  }

  const visit = (node: Node): void => {
    if (DROP.has(node.type)) {
      cut(node.start, node.end)
      return
    }
    switch (node.type) {
      case 'ImportDeclaration': {
        if (node.importKind === 'type') {
          cut(node.start, node.end)
          return
        }
        const specs = (node.specifiers as Node[]) ?? []
        const typeOnly = specs.filter((sp) => sp.importKind === 'type')
        if (typeOnly.length > 0 && typeOnly.length === specs.length) {
          cut(node.start, node.end)
          return
        }
        for (let i = specs.length - 1; i >= 0; i--)
          if ((specs[i] as Node).importKind === 'type') cutListItem(specs, i)
        return
      }
      case 'ExportNamedDeclaration': {
        const decl = node.declaration as Node | null
        if (node.exportKind === 'type' || (decl && DROP.has(decl.type))) {
          cut(node.start, node.end)
          return
        }
        break
      }
      case 'TSAsExpression':
      case 'TSSatisfiesExpression':
      case 'TSNonNullExpression': {
        const expr = node.expression as Node
        cut(expr.end, node.end)
        visit(expr)
        return
      }
      case 'Identifier': {
        // `x?: T` → `x`: the `?` sits between the name and the annotation.
        const ann = node.typeAnnotation as Node | null
        if (node.optional && ann) {
          const q = code.lastIndexOf('?', ann.start)
          if (q >= node.start) cut(q, q + 1)
        }
        break
      }
      case 'VariableDeclarator': {
        // `let el!: T` → `let el`.
        const ann = (node.id as Node).typeAnnotation as Node | null
        if (node.definite && ann) {
          const bang = code.lastIndexOf('!', ann.start)
          if (bang >= node.start) cut(bang, bang + 1)
        }
        break
      }
      case 'TSParameterProperty':
        // `constructor(private x: T)` → `constructor(x)`.
        cut(node.start, (node.parameter as Node).start)
        {
          visit(node.parameter as Node)
          return
        }
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === 'parent') continue
      if (Array.isArray(value)) {
        for (const child of value) if (isNode(child)) visit(child)
      } else if (isNode(value)) visit(value)
    }
  }
  visit(parsed.program as unknown as Node)

  // Drop lines that only held type syntax, and squeeze the blank lines left behind.
  const out = s
    .toString()
    .split('\n')
    .filter((line, i, lines) => {
      const before = code.split('\n')[i]
      return !(
        line.trim() === '' &&
        before?.trim() !== '' &&
        lines.length === code.split('\n').length
      )
    })
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^\n+/, '')
  const jsName = filename.replace(/\.ts(x?)$/, '.js$1')
  const check = parseSync(jsName.endsWith('.js') ? jsName : `${jsName}.jsx`, out)
  if (check.errors.length > 0)
    throw new Error(`${filename}: JS output does not parse: ${check.errors[0]?.message}`)
  return out
}

/** `src/routes/+page.tsx` → `src/routes/+page.jsx`; other labels are unchanged. */
export const jsLabel = (label: string): string =>
  label.replace(/\.tsx\b/g, '.jsx').replace(/\.ts\b/g, '.js')
