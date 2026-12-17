import { describe, expect, test } from 'bun:test'
import { javascriptOf, jsLabel, NoJsForm, stripTypes } from './strip-types.ts'

describe('stripTypes', () => {
  test('removes annotations, generics, assertions and type-only declarations, keeping layout', () => {
    const tsx = `import type { PageProps } from 'fyrqo'
import { signal, type Signal } from 'fyrqo'

interface Props {
  start?: number
}

// Starts somewhere
export function Counter(props: Props): JSX.Element {
  const count = signal<number>(props.start ?? 0)
  const el = document.querySelector('x')! as HTMLElement
  return <button onClick={() => count.value++}>{count.value}</button>
}

export type Shape = { a: number }
export const config = { a: 1 } satisfies Record<string, number>
const g = <T,>(z?: T) => z
`
    expect(stripTypes(tsx, 'Counter.tsx')).toBe(`import { signal } from 'fyrqo'

// Starts somewhere
export function Counter(props) {
  const count = signal(props.start ?? 0)
  const el = document.querySelector('x')
  return <button onClick={() => count.value++}>{count.value}</button>
}

export const config = { a: 1 }
const g = (z) => z
`)
  })

  test('handles class parameter properties and plain TS', () => {
    expect(stripTypes('class A {\n  constructor(private x: number) {}\n}\n', 'a.ts')).toBe(
      'class A {\n  constructor(x) {}\n}\n',
    )
    expect(stripTypes('const n: number = 1\n', 'a.ts')).toBe('const n = 1\n')
  })

  test('partial snippets: bare JSX, component bodies, definite assignment', () => {
    expect(stripTypes('<A client:idle />\n<B />\n')).toBe('<A client:idle />\n<B />\n')
    expect(stripTypes('const x = f<number>()\nreturn <p>{x}</p>\n')).toBe(
      'const x = f()\nreturn <p>{x}</p>\n',
    )
    expect(stripTypes('let el!: HTMLElement\n', 'a.ts')).toBe('let el\n')
  })

  test('classes: member modifiers, optional and definite fields, implements, abstract, this parameters', () => {
    const ts = `export abstract class Store<T> extends Base implements Readable, Disposable {
  private readonly items: T[] = []
  public static count?: number
  declare ready: boolean
  value!: T
  protected override load(this: Store<T>, id: string): void {}
  abstract save(): void
  [key: string]: unknown
}
function on(this: Window, e: Event) {}
const n = <number>value
`
    expect(stripTypes(ts, 'a.ts')).toBe(`export class Store extends Base {
  items = []
  static count
  value
  load(id) {}
}
function on(e) {}
const n = value
`)
  })

  test('an enum or a signature has no JS form: the block stays TypeScript only', () => {
    expect(() => stripTypes('enum E { A }\n', 'a.ts')).toThrow(NoJsForm)
    expect(() => stripTypes('function f(a: string): void\n', 'a.ts')).toThrow(NoJsForm)
    expect(() => stripTypes('const x: number\n', 'a.ts')).toThrow(NoJsForm)
    expect(() => stripTypes('class A {\n  m(): void\n}\n', 'a.ts')).toThrow(NoJsForm)
    // Overloads, beside their implementation, are cut like types.
    expect(stripTypes('function f(a: string): void\nfunction f(a: unknown) {}\n', 'a.ts')).toBe(
      'function f(a) {}\n',
    )
  })

  test('code without types is unchanged; broken code throws', () => {
    expect(stripTypes('export const a = <p>hi</p>\n')).toBe('export const a = <p>hi</p>\n')
    expect(() => stripTypes('const = ;', 'bad.ts')).toThrow('bad.ts')
  })

  test('labels', () => {
    expect(jsLabel('src/routes/+page.tsx')).toBe('src/routes/+page.jsx')
    expect(jsLabel('src/stores/cart.ts')).toBe('src/stores/cart.js')
    expect(jsLabel('Terminal')).toBe('Terminal')
  })
})

test('current guides reject malformed examples while previous versions retain the TypeScript', () => {
  const guide = { file: 'actions.md', minor: undefined }
  expect(() => javascriptOf('const = ;', 'ts', guide)).toThrow('actions.md')
  expect(javascriptOf('const = ;', 'ts', { ...guide, minor: '0.10' })).toBeNull()
  expect(javascriptOf('function f(a: string): void\n', 'ts', guide)).toBeNull()
  expect(javascriptOf('const n: number = 2', 'ts', guide)).toBe('const n = 2')
})
