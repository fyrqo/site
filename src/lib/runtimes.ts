/**
 * The runtimes a Fyrqo server can be built for: an entry for every value of `backend.runtime`, and nothing else that
 * lists them. The home page's headings, cards, drawing, FAQ and link preview and the project's description
 * (tagline.ts) take their names and number from here. A runtime the installed Fyrqo has and this record lacks is a
 * type error; scripts/home.test.ts compares it with the released docs.
 */
import type { Runtime } from 'fyrqo/config'
import { listOf, oneOf } from './words.ts'

export interface RuntimeInfo {
  name: string
  /** Its name where only a few letters fit: the switch in the runtimes' feature card. */
  short: string
  /** The guide page that says more, by id. */
  doc: string
  /** What builds an app for it. */
  build: string
  /** Whether runtimes.md calls it experimental. */
  experimental: boolean
}

export const RUNTIMES: Record<Runtime, RuntimeInfo> = {
  ts: {
    name: 'TypeScript',
    short: 'TS',
    doc: 'runtimes',
    build: 'fyrqo build',
    experimental: false,
  },
  rust: {
    name: 'Rust',
    short: 'RUST',
    doc: 'rust-backend',
    build: 'fyrqo build --runtime rust',
    experimental: true,
  },
  duoryn: {
    name: 'Duoryn',
    short: 'DUO',
    doc: 'duoryn',
    build: 'fyrqo build --runtime duoryn',
    experimental: true,
  },
}

const ALL = Object.values(RUNTIMES)
const names = (list: readonly RuntimeInfo[]): string[] => list.map((r) => r.name)

/** "TypeScript, Rust or Duoryn": what a server can be built as. */
export const ANY_RUNTIME = oneOf(names(ALL))
/** The runtimes that make a native program. */
export const NATIVE = ALL.filter((r) => r !== RUNTIMES.ts)
/** "Rust or Duoryn": one of them. */
export const ANY_NATIVE = oneOf(names(NATIVE))
/** "The Rust and Duoryn runtimes are experimental": the guide's own words (runtimes.md). */
export const EXPERIMENTAL = `The ${listOf(names(ALL.filter((r) => r.experimental)))} runtimes are experimental`
