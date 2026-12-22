/**
 * The playground's code editor: CodeMirror 6 with TypeScript and TSX, coloured with Prismora's tokens so it follows
 * the site's light and dark modes and its surfaces. Built on its own (scripts/build-playground.ts) and loaded only on
 * /playground.
 */
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { css } from '@codemirror/lang-css'
import { javascript } from '@codemirror/lang-javascript'
import { json } from '@codemirror/lang-json'
import {
  bracketMatching,
  HighlightStyle,
  indentOnInput,
  syntaxHighlighting,
} from '@codemirror/language'
import {
  Compartment,
  EditorState,
  type Extension,
  StateEffect,
  StateField,
} from '@codemirror/state'
import {
  Decoration,
  type DecorationSet,
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from '@codemirror/view'
import { tags as t } from '@lezer/highlight'

const v = (name: string, fallback: string) => `var(--pm-${name}, ${fallback})`
/** A syntax colour as Prismora's code blocks mix it: a tone's text colour, a little toward the text. */
const tone = (name: string) =>
  `color-mix(in oklab, var(--pm-color-${name}-text) 78%, var(--pm-color-fg))`

/** The editor's chrome from Prismora's code block: its well, text, accent, hover and danger tokens. */
const theme = EditorView.theme({
  '&': {
    color: v('color-fg', 'CanvasText'),
    backgroundColor: v('sf-well', 'Canvas'),
    fontSize: v('font-size-sm', '0.875rem'),
    height: '100%',
  },
  '.cm-scroller': { fontFamily: v('font-mono', 'ui-monospace, monospace'), lineHeight: '1.6' },
  '.cm-content': {
    caretColor: v('color-accent-solid', 'currentColor'),
    padding: `${v('space-3', '0.75rem')} 0`,
  },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: v('color-accent-solid', 'currentColor') },
  '&.cm-focused': { outline: 'none' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': {
    backgroundColor: v('color-accent-soft', 'Highlight'),
  },
  // Opaque: a long line scrolled sideways passes under the line numbers.
  '.cm-gutters': {
    backgroundColor: v('sf-well', 'Canvas'),
    color: v('color-fg-muted', 'GrayText'),
    border: 'none',
  },
  '.cm-activeLine': { backgroundColor: v('sf-hover', 'transparent') },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: v('color-fg', 'CanvasText') },
  '.cm-matchingBracket': {
    backgroundColor: v('color-accent-soft', 'transparent'),
    outline: 'none',
  },
  '.cm-line.pg-error-line': { backgroundColor: v('color-danger-soft', 'transparent') },
})

/** Syntax colours: the ones of Prismora's code blocks (code.css), so the editor and the docs' code look alike. */
const highlight = HighlightStyle.define([
  {
    tag: [t.keyword, t.modifier, t.controlKeyword, t.operatorKeyword, t.bool, t.null],
    color: tone('accent'),
  },
  { tag: [t.string, t.special(t.string), t.regexp], color: tone('success') },
  {
    tag: [t.number, t.function(t.variableName), t.function(t.propertyName)],
    color: tone('warning'),
  },
  { tag: [t.tagName, t.typeName, t.className], color: tone('info') },
  { tag: [t.attributeName, t.propertyName], color: tone('secondary') },
  {
    tag: [t.comment, t.lineComment, t.blockComment],
    color: v('color-fg-muted', 'GrayText'),
    fontStyle: 'italic',
  },
  { tag: [t.punctuation, t.angleBracket, t.bracket], color: v('color-fg-muted', 'GrayText') },
])

export type Language = 'tsx' | 'ts' | 'js' | 'jsx' | 'css' | 'json' | 'text'

export const languageOf = (file: string): Language => {
  const ext = /\.(\w+)$/.exec(file)?.[1] ?? ''
  return ext === 'tsx' ||
    ext === 'ts' ||
    ext === 'js' ||
    ext === 'jsx' ||
    ext === 'css' ||
    ext === 'json'
    ? ext
    : 'text'
}

const language = (lang: Language): Extension => {
  if (lang === 'css') return css()
  if (lang === 'json') return json()
  if (lang === 'text') return []
  return javascript({
    jsx: lang === 'tsx' || lang === 'jsx',
    typescript: lang === 'ts' || lang === 'tsx',
  })
}

export interface Editor {
  /** Shows another document (a file tab), its own undo history kept per file. */
  open(file: string, doc: string): void
  /** A file was renamed: its history goes with it. */
  rename(from: string, to: string): void
  /** A file was deleted, or another example opened: its history goes. */
  forget(file?: string): void
  /** Moves the caret to a line and column (1-based), and marks the line until the next edit. */
  reveal(line: number, column: number): void
  /** Lets the reader edit, or only read (code shared by someone else, until the reader runs it). */
  lock(on: boolean): void
  destroy(): void
}

/** Marks a line as the error's (a line number), or clears the mark (0). */
const markLine = StateEffect.define<number>()
const errorLine = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(marks, tr) {
    let next = tr.docChanged ? Decoration.none : marks.map(tr.changes)
    for (const e of tr.effects)
      if (e.is(markLine))
        next =
          e.value > 0
            ? Decoration.set([
                Decoration.line({ class: 'pg-error-line' }).range(tr.state.doc.line(e.value).from),
              ])
            : Decoration.none
    return next
  },
  provide: (f) => EditorView.decorations.from(f),
})

/** A CodeMirror editor in `parent`; `onChange` gets each edit of the file shown. */
export function createEditor(
  parent: HTMLElement,
  options: {
    label: string
    readOnly?: boolean
    /** The id of a hint the editor is described by (how to leave it: Escape, then Tab). */
    hint?: string
    onChange: (file: string, doc: string) => void
  },
): Editor {
  // CodeMirror adopts a constructed stylesheet in a shadow root. A document root inserts
  // inline style elements, which the site refuses. Keep the loading and error messages slotted.
  const root = parent.shadowRoot ?? parent.attachShadow({ mode: 'open' })
  if (!root.querySelector('slot')) root.append(document.createElement('slot'))
  const hint = options.hint && document.getElementById(options.hint)?.textContent?.trim()
  const lang = new Compartment()
  const readOnly = new Compartment()
  let locked = options.readOnly ?? false
  const states = new Map<string, EditorState>()
  let file = ''
  const extensions = (l: Language, name: string): Extension[] => [
    lineNumbers(),
    highlightActiveLineGutter(),
    highlightActiveLine(),
    history(),
    drawSelection(),
    indentOnInput(),
    bracketMatching(),
    syntaxHighlighting(highlight),
    keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
    lang.of(language(l)),
    theme,
    EditorState.tabSize.of(2),
    // Long lines wrap: a pane is often narrow (a phone, a split screen), and a wrapped line is still one line.
    EditorView.lineWrapping,
    // The file's name in the label: a screen reader landing here hears which file is open.
    EditorView.contentAttributes.of({
      'aria-label': name ? `${options.label}: ${name}` : options.label,
      ...(hint ? { 'aria-description': hint } : {}),
    }),
    // Read-only, still focusable: the reader can reach it by keyboard, select, copy, and land on an error's line.
    readOnly.of(EditorState.readOnly.of(locked)),
    errorLine,
    EditorView.updateListener.of((u) => {
      if (u.docChanged) options.onChange(file, u.state.doc.toString())
    }),
  ]
  const view = new EditorView({
    parent: root,
    root,
    state: EditorState.create({ doc: '', extensions: extensions('text', '') }),
  })
  return {
    open(next, doc) {
      if (file) states.set(file, view.state)
      file = next
      const kept = states.get(next)
      view.setState(
        kept && kept.doc.toString() === doc
          ? kept
          : EditorState.create({ doc, extensions: extensions(languageOf(next), next) }),
      )
      view.dispatch({
        effects: [markLine.of(0), readOnly.reconfigure(EditorState.readOnly.of(locked))],
      })
    },
    lock(on) {
      locked = on
      view.dispatch({ effects: readOnly.reconfigure(EditorState.readOnly.of(on)) })
    },
    rename(from, to) {
      const kept = states.get(from)
      states.delete(from)
      if (kept) states.set(to, kept)
      if (file === from) file = to
    },
    forget(name) {
      if (name === undefined) states.clear()
      else states.delete(name)
    },
    reveal(line, column) {
      const doc = view.state.doc
      const l = doc.line(Math.min(Math.max(1, line), doc.lines))
      const pos = Math.min(l.from + Math.max(0, column - 1), l.to)
      view.dispatch({
        selection: { anchor: pos },
        effects: [EditorView.scrollIntoView(pos, { y: 'center' }), markLine.of(l.number)],
      })
      view.focus()
    },
    destroy: () => view.destroy(),
  }
}
