/**
 * The numbers the home page shows that others measured, read from where they are kept: Lighthouse's from the scores CI
 * asks for (lighthouserc.json), the speed of each runtime from the released guide (performance.md, which the framework
 * generates from its benchmark). Neither is ever typed in a page.
 */
import { isRecord } from '../src/lib/record.ts'

export interface Score {
  /** Lighthouse's id of the category. */
  id: string
  min: number
}

const scoresOf = (assertions: unknown): Score[] =>
  Object.entries(isRecord(assertions) ? assertions : {}).flatMap(([key, value]) => {
    const options: unknown = Array.isArray(value) ? value[1] : undefined
    const min = isRecord(options) ? options.minScore : undefined
    const id = key.replace(/^categories:/, '')
    return id !== key && typeof min === 'number' ? [{ id, min: Math.round(min * 100) }] : []
  })

/**
 * What CI asks of the home page (`home`) and of the other pages it opens (`others`, the lowest in each category), and in
 * how many runs. CI takes the best of them, as Lighthouse CI does by default: a slow machine lowers a run, not the page.
 */
export function lighthouseOf(rc: unknown): {
  runs: number
  home: Score[]
  others: Score[]
  pages: string[]
} {
  const ci = isRecord(rc) && isRecord(rc.ci) ? rc.ci : {}
  const collect = isRecord(ci.collect) ? ci.collect : {}
  const matrix =
    isRecord(ci.assert) && Array.isArray(ci.assert.assertMatrix) ? ci.assert.assertMatrix : []
  const asked = (Array.isArray(collect.url) ? collect.url : []).map((url: unknown) => {
    const rules = matrix.filter(
      (m: unknown) =>
        isRecord(m) &&
        typeof m.matchingUrlPattern === 'string' &&
        new RegExp(m.matchingUrlPattern).test(String(url)),
    )
    const scores = rules.flatMap((m: unknown) => scoresOf(isRecord(m) ? m.assertions : undefined))
    if (!scores.length) throw new Error(`lighthouserc.json asks nothing of ${url}`)
    return { path: new URL(String(url)).pathname, scores }
  })
  const home = asked.find((a) => a.path === '/')
  if (!home || typeof collect.numberOfRuns !== 'number')
    throw new Error('lighthouserc.json has no home page or no numberOfRuns')
  const others = asked.filter((a) => a !== home)
  return {
    runs: collect.numberOfRuns,
    home: home.scores,
    others: home.scores.map(({ id }) => ({
      id,
      min: Math.min(
        ...others.flatMap((a) => a.scores.filter((s) => s.id === id).map((s) => s.min)),
      ),
    })),
    pages: others.map((a) => a.path),
  }
}

export interface Speed {
  /** The guide's name of the route, and what it does. */
  route: string
  does: string
  /** Requests per second, the most first. */
  hosts: { name: string; rps: number }[]
}

/** The rows of the table that begins with these columns. */
function rows(markdown: string, ...columns: string[]): string[][] {
  const lines = markdown.split('\n')
  const from = lines.findIndex((line) => line.startsWith(`| ${columns.join(' | ')} |`))
  if (from < 0)
    throw new Error(`performance.md has no table "${columns.join(', ')}": read it here anew`)
  const end = lines.findIndex((line, i) => i > from && !line.startsWith('|'))
  return lines.slice(from + 2, end < 0 ? undefined : end).map((line) =>
    line
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.trim()),
  )
}

/** The guide's comparison of the runtimes: "| Small JSON | Duoryn 157,000, Rust 139,000 | …". */
export function speedOf(markdown: string): Speed[] {
  const does = new Map(rows(markdown, 'Route', 'What it does').map(([name, text]) => [name, text]))
  return rows(markdown, 'Route', 'Requests per second, the most first').map(
    ([route = '', list = '']) => {
      const hosts = [...list.matchAll(/(\w[\w.]*) ([\d,]+)(?:, |$)/g)].map((m) => ({
        name: m[1] ?? '',
        rps: Number((m[2] ?? '').replaceAll(',', '')),
      }))
      const text = does.get(route)
      if (!text || hosts.length < 2 || hosts.some((h) => !(h.rps > 0)))
        throw new Error(`performance.md: the row "${route}" is not understood`)
      return { route, does: text, hosts }
    },
  )
}
