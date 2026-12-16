/**
 * The output side's views besides the preview: the overlay over it (a compile or runtime error, pointing at its
 * place), the Compiled view (the compiler's output for the open file, DOM or SSR) and the Islands table.
 */

import { listen } from './dom.ts'
import { createEditor, type Editor } from './editor.ts'
import { sizes } from './project.ts'
import type { CompiledModule, CompileFailure, Place } from './protocol.ts'

/** How many lines of an error the overlay shows; the terminal has the rest. */
const OVERLAY_LINES = 8

export interface OutputElements {
  overlay: HTMLElement
  overlayTitle: HTMLElement
  overlayText: HTMLElement
  place: HTMLButtonElement
  compiled: HTMLElement
  compiledNote: HTMLElement
  islands: HTMLTableSectionElement
}

export interface Output {
  /** An error over the preview, its place a button; said again to assistive tech only when it changed. */
  showError(title: string, text: string, place?: Place): void
  hideError(): void
  /** The compiler's output for `file` (or why there is none), in the DOM or SSR version. */
  showCompiled(
    file: string,
    mode: 'dom' | 'ssr',
    module?: CompiledModule,
    failure?: CompileFailure,
  ): void
  /** Moves the Compiled view's caret to a line of the compiled code. */
  revealCompiled(line: number, column: number): void
  /** The islands of the app, one row per module with its size. */
  showIslands(modules: Record<string, CompiledModule>): Promise<void>
  destroy(): void
}

export function createOutput(el: OutputElements, goTo: (place: Place) => void): Output {
  const stop = new AbortController()
  let place: Place | undefined
  let shownError = ''
  let compiled: Editor | undefined
  /** The latest Islands render: an older one that finishes later is dropped. */
  let islandsRun = 0
  listen(stop.signal, el.place, 'click', () => place && goTo(place))

  return {
    showError(title, text, at) {
      place = at
      const lines = text.split('\n').slice(0, OVERLAY_LINES).join('\n')
      // The overlay is an alert: announced when it appears or says something new, not on each failed keystroke.
      const key = `${title}\n${lines}`
      if (key !== shownError || el.overlay.hidden) {
        el.overlayTitle.textContent = title
        el.overlayText.textContent = lines
      }
      shownError = key
      el.place.hidden = !at
      el.place.textContent = at
        ? `${at.file}:${at.line}:${at.column}${at.compiled ? ` (compiled, ${at.compiled.toUpperCase()})` : ''}`
        : ''
      el.overlay.hidden = false
    },
    hideError() {
      el.overlay.hidden = true
      shownError = ''
    },
    showCompiled(file, mode, m, failure) {
      const text = failure
        ? `// ${failure.message}`
        : !m
          ? `// ${file} is not a script: nothing to compile.`
          : mode === 'dom'
            ? m.dom
            : m.ssr
      el.compiledNote.textContent =
        failure || !m
          ? ''
          : m.islands.length
            ? `Islands here: ${m.islands.join(', ')}`
            : mode === 'dom'
              ? 'No island in this file: the browser never loads it.'
              : ''
      compiled ??= createEditor(el.compiled, {
        label: 'Compiled code',
        readOnly: true,
        onChange() {},
      })
      compiled.open(`${file}.${mode}.js`, text)
    },
    revealCompiled(line, column) {
      compiled?.reveal(line, column)
    },
    async showIslands(modules) {
      const run = ++islandsRun
      const withIslands = Object.entries(modules).filter(([, m]) => m.islands.length)
      const measured = await Promise.all(withIslands.map(([, m]) => sizes(m.dom)))
      if (run !== islandsRun) return
      const rows = withIslands.map(([file, m], i) => {
        const size = measured[i] ?? { raw: 0, gzip: 0 }
        const row = document.createElement('tr')
        const cells = [
          m.islands.join(', '),
          file,
          `${(size.raw / 1024).toFixed(2)} KB`,
          `${(size.gzip / 1024).toFixed(2)} KB`,
        ]
        for (const [c, text] of cells.entries()) {
          const cell = document.createElement(c === 0 ? 'th' : 'td')
          if (c === 0) cell.scope = 'row'
          cell.textContent = text
          if (c === 1) cell.className = 'pm-font-mono'
          row.append(cell)
        }
        return row
      })
      if (!rows.length) {
        const row = document.createElement('tr')
        const cell = document.createElement('td')
        cell.colSpan = 4
        cell.className = 'pm-muted'
        cell.textContent =
          'No islands: every page of this example is HTML only, with no JavaScript.'
        row.append(cell)
        rows.push(row)
      }
      el.islands.replaceChildren(...rows)
    },
    destroy() {
      stop.abort()
      compiled?.destroy()
    },
  }
}
