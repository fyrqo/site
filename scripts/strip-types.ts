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
  typeof v === 'object' &&
  v !== null &&
  typeof Reflect.get(v, 'type') === 'string' &&
  typeof Reflect.get(v, 'start') === 'number' &&
  typeof Reflect.get(v, 'end') === 'number'

/** A node's child at `key`, if it is one. */
const child = (node: Node, key: string): Node | undefined => {
  const v = node[key]
  return isNode(v) ? v : undefined
}
/** A node's children at `key` (a list). */
const children = (node: Node, key: string): Node[] => {
  const v = node[key]
  return Array.isArray(v) ? v.filter(isNode) : []
}

/** A block that is TypeScript by nature (an enum, a signature without a body): it has no JS version, by design. */
export class NoJsForm extends Error {}

/** Node types that are entirely TypeScript and disappear. */
const DROP = new Set([
  'TSTypeAnnotation',
  'TSTypeParameterDeclaration',
  'TSTypeParameterInstantiation',
  'TSInterfaceDeclaration',
  'TSTypeAliasDeclaration',
  'TSDeclareFunction',
  'TSModuleDeclaration',
  'TSAbstractMethodDefinition',
  'TSAbstractPropertyDefinition',
  'TSAbstractAccessorProperty',
  'TSIndexSignature',
])

/** Class member modifiers JavaScript doesn't have (`static` stays). */
const MEMBER_MODIFIERS = /\b(?:private|public|protected|readonly|override|declare|abstract)\s+/g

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
  let first: unknown
  for (const [before, after] of WRAPPERS) {
    try {
      const out = stripProgram(before + code + after, filename)
      if (!out.startsWith(before) || !out.endsWith(after)) continue
      return out.slice(before.length, out.length - after.length)
    } catch (e) {
      first ??= e
    }
  }
  throw first instanceof Error ? first : new NoJsForm(`${filename}: no JS form`)
}

function stripProgram(code: string, filename: string): string {
  const parsed = parseSync(filename, code)
  const error = parsed.errors[0]?.message
  // `const x: T` with no value: a signature, which TypeScript itself only accepts in a declaration.
  if (error?.startsWith('Missing initializer in const declaration'))
    throw new NoJsForm(`${filename}: a signature has no JS form`)
  if (error) throw new Error(`${filename}: ${error}`)
  const s = new MagicString(code)
  const removed: [number, number][] = []
  const cut = (start: number, end: number): void => {
    if (end <= start || removed.some(([a, b]) => start >= a && end <= b)) return
    s.remove(start, end)
    removed.push([start, end])
  }
  /** Removes an item from a comma-separated list, with the comma that follows (or precedes) it. */
  const cutListItem = (list: Node[], i: number): void => {
    const node = list[i]
    if (!node) return
    const next = list[i + 1]
    const prev = list[i - 1]
    if (next) cut(node.start, next.start)
    else if (prev) cut(prev.end, node.end)
    else cut(node.start, node.end)
  }

  /** Functions and methods with a body, by name: a signature of one of them is an overload, cut like a type. */
  const bodies = new Set<string>()
  const named = (node: Node, key: string): string | undefined => {
    const id = child(node, key)
    return typeof id?.name === 'string' ? id.name : undefined
  }
  const collect = (node: Node): void => {
    const value = child(node, 'value')
    const name =
      node.type === 'FunctionDeclaration'
        ? named(node, 'id')
        : node.type === 'MethodDefinition' && value?.type === 'FunctionExpression'
          ? named(node, 'key')
          : undefined
    if (name) bodies.add(name)
    for (const [key, v] of Object.entries(node)) {
      if (key === 'parent') continue
      if (Array.isArray(v))
        for (const c of v)
          if (isNode(c)) collect(c)
          else if (isNode(v)) collect(v)
    }
  }

  const visit = (node: Node): void => {
    // A signature without its implementation is the API's shape, not code.
    const signature =
      (node.type === 'TSDeclareFunction' && !node.declare && named(node, 'id')) ||
      (node.type === 'MethodDefinition' &&
        child(node, 'value')?.type === 'TSEmptyBodyFunctionExpression' &&
        named(node, 'key'))
    if (signature !== false && signature !== undefined) {
      if (!bodies.has(signature)) throw new NoJsForm(`${filename}: a signature has no JS form`)
      cut(node.start, node.end)
      return
    }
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
        const specs = children(node, 'specifiers')
        const typeOnly = specs.filter((sp) => sp.importKind === 'type')
        if (typeOnly.length > 0 && typeOnly.length === specs.length) {
          cut(node.start, node.end)
          return
        }
        for (let i = specs.length - 1; i >= 0; i--)
          if (specs[i]?.importKind === 'type') cutListItem(specs, i)
        return
      }
      case 'ExportNamedDeclaration': {
        const decl = child(node, 'declaration')
        if (node.exportKind === 'type' || (decl && DROP.has(decl.type))) {
          cut(node.start, node.end)
          return
        }
        break
      }
      case 'TSAsExpression':
      case 'TSSatisfiesExpression':
      case 'TSNonNullExpression': {
        const expr = child(node, 'expression')
        if (!expr) break
        cut(expr.end, node.end)
        visit(expr)
        return
      }
      case 'TSTypeAssertion': {
        // `<T>x` → `x`.
        const expr = child(node, 'expression')
        if (!expr) break
        cut(node.start, expr.start)
        visit(expr)
        return
      }
      case 'TSEnumDeclaration':
        // An enum is code, not a type: there is no JS to cut it down to.
        throw new NoJsForm(`${filename}: an enum has no JS form`)
      case 'ClassDeclaration':
      case 'ClassExpression': {
        // `abstract class` → `class`; `implements A, B` goes.
        if (node.abstract) {
          const kw = code.indexOf('class', node.start)
          if (kw > node.start) cut(node.start, kw)
        }
        const impl = children(node, 'implements')
        const firstImpl = impl[0]
        const lastImpl = impl.at(-1)
        if (firstImpl && lastImpl) {
          const kw = code.lastIndexOf('implements', firstImpl.start)
          cut(/\s/.test(code[kw - 1] ?? '') ? kw - 1 : kw, lastImpl.end)
        }
        break
      }
      case 'PropertyDefinition':
      case 'MethodDefinition':
      case 'AccessorProperty': {
        // A `declare` field is a type only.
        if (node.declare) {
          cut(node.start, node.end)
          return
        }
        const key = child(node, 'key')
        if (key) {
          // `private readonly x` → `x`, `protected override m()` → `m()`; `static` stays.
          const head = code.slice(node.start, key.start)
          for (const m of head.matchAll(MEMBER_MODIFIERS))
            cut(node.start + m.index, node.start + m.index + m[0].length)
          // `y?: T` and `x!: T` → `y`, `x`.
          const ann = child(node, 'typeAnnotation')
          if (ann && (node.optional || node.definite)) {
            const mark = code.slice(key.end, ann.start).search(/[?!]/)
            if (mark >= 0) cut(key.end + mark, key.end + mark + 1)
          }
        }
        break
      }
      case 'FunctionDeclaration':
      case 'FunctionExpression': {
        // `function f(this: Window, a)` → `function f(a)`.
        const params = children(node, 'params')
        if (params[0]?.type === 'Identifier' && params[0].name === 'this') cutListItem(params, 0)
        break
      }
      case 'Identifier': {
        // `x?: T` → `x`: the `?` sits between the name and the annotation.
        const ann = child(node, 'typeAnnotation')
        if (node.optional && ann) {
          const q = code.lastIndexOf('?', ann.start)
          if (q >= node.start) cut(q, q + 1)
        }
        break
      }
      case 'VariableDeclaration':
        // `const x: T` without a value is a signature (the API reference shows them): it has no JS version.
        if (node.kind === 'const' && children(node, 'declarations').some((d) => d.init === null))
          throw new NoJsForm(`${filename}: a signature has no JS form`)
        break
      case 'VariableDeclarator': {
        // `let el!: T` → `let el`.
        const id = child(node, 'id')
        const ann = id && child(id, 'typeAnnotation')
        if (node.definite && ann) {
          const bang = code.lastIndexOf('!', ann.start)
          if (bang >= node.start) cut(bang, bang + 1)
        }
        break
      }
      case 'TSParameterProperty': {
        // `constructor(private x: T)` → `constructor(x)`.
        const param = child(node, 'parameter')
        if (!param) break
        cut(node.start, param.start)
        visit(param)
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
  const program: unknown = parsed.program
  if (isNode(program)) {
    collect(program)
    visit(program)
  }

  // Drop lines that only held type syntax, and squeeze the blank lines left behind.
  const original = code.split('\n')
  const out = s
    .toString()
    .split('\n')
    .filter((line, i, lines) => {
      const before = original[i]
      return !(line.trim() === '' && before?.trim() !== '' && lines.length === original.length)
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

export interface GuideSource {
  file: string
  minor: string | undefined
}

/** A TypeScript snippet as JavaScript, or null when stripping its types changes nothing (or the block is TypeScript-only). */
export function javascriptOf(code: string, lang: string, guide?: GuideSource): string | null {
  try {
    // File paths in comments (`// src/routes/+page.tsx`) follow the language too.
    const js = stripTypes(code, `example.${lang}`).replace(
      /^(\s*\/\/.*?)(\S+)$/gm,
      (line, head: string, word: string) => (/\.tsx?$/.test(word) ? head + jsLabel(word) : line),
    )
    return js.trim() === code.trim() ? null : js
  } catch (e) {
    if (e instanceof NoJsForm) return null
    const detail = e instanceof Error ? e.message : String(e)
    const message = `No JS version for ${guide?.file ?? 'snippet'} (${code.split('\n', 1)[0]}…): ${detail}`
    // Older guides are immutable release snapshots. Keep their original TypeScript available.
    if (guide?.minor === undefined) throw new Error(message, { cause: e })
    console.warn(`  Archived v${guide.minor}: ${message}`)
    return null
  }
}
