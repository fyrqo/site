/** What the playground's page modules share: finding their elements, listening until they stop, reading events. */

/** An element by id, of the expected kind. */
export function el<T extends Element>(
  root: ParentNode,
  id: string,
  kind: { new (): T; prototype: T },
): T {
  const found = root.querySelector(`#${id}`)
  if (!(found instanceof kind)) fail(`#${id} is missing`)
  return found
}

/** Listens until `signal` aborts: one AbortController per module stops all of its listeners at once. */
export function listen(
  signal: AbortSignal,
  target: EventTarget,
  type: string,
  fn: (e: Event) => void,
  capture = false,
): void {
  target.addEventListener(type, fn, { signal, capture })
}

/** The string `value` of a custom event's detail (`pm-change` of a segmented control, a select, a tree). */
export function detailValue(e: Event): string {
  const d: unknown = e instanceof CustomEvent ? e.detail : undefined
  const v = typeof d === 'object' && d !== null ? Reflect.get(d, 'value') : undefined
  return typeof v === 'string' ? v : ''
}

/** The data of a message event. */
export const dataOf = (e: Event): unknown => (e instanceof MessageEvent ? e.data : undefined)

export function fail(message: string): never {
  throw new Error(`playground: ${message}`)
}
