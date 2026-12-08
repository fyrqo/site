import { describe, expect, test } from 'bun:test'
import { jsLabel, stripTypes } from './strip-types.ts'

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
